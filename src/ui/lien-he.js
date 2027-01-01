// Chỗ liên hệ sau lễ: hiện thay cho ô trả lời "sẽ tới / bận", vì sau lễ câu đó hết nghĩa.
//
// GỬI QUA ĐƯỜNG LƯU BÚT SẴN CÓ (/api/feedback), không dựng bảng mới. Đường đó đã có đủ những thứ
// một form liên hệ công khai cần mà viết lại sẽ thiếu: trần 5 lần/giờ theo IP, khoá IP khi bị dội,
// chốt chặn tên miền lạ, ô mồi nhử chống spam, và báo Telegram ngay khi có người gửi. Thêm một
// bảng nữa nghĩa là thêm một migration và chép lại toàn bộ mấy chốt đó — nhiều việc, dễ sót.
//
// Phân biệt bằng tiền tố "[Liên hệ · <lý do>]" ở đầu lời nhắn, nên mở /quan-ly-thiep là thấy ngay
// cái nào là lưu bút, cái nào là người muốn liên hệ và liên hệ về việc gì.
import { ending, daTotNghiep } from '../content/story.js'
import { fill } from '../content/fill.js'
import { ApiError, postJson } from './api.js'
import { h, isBusy, setBusy, setIdle } from './dom.js'
import { contactLinks } from './closing-letter.js'
import { fullName } from './guest.js'

const MAX = 2000
const uuid = () => crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')

// Mục này dựng được HAI lần trên cùng một trang: một bản trong popup bật lúc vào, một bản nằm
// trong thiệp. Trùng id thì <label for> trỏ nhầm — bấm nhãn ở popup lại nhảy focus xuống ô trong
// thiệp, mà trình duyệt không báo gì cả. Vì vậy mỗi bản tự đánh một số.
let lan = 0

export function lienHeSection(guest) {
  const t = value => fill(value, guest)
  const c = ending.lienHe
  const n = ++lan
  const id = ten => `lien-he-${ten}-${n}`
  let submissionId = uuid()

  // Mục đầu được chọn sẵn, khách chỉ cần gõ lời nhắn là gửi được — không bắt ai phải chọn trước.
  const lyDo = h('select', { id: id('ly-do'), class: 'lien-he-ly-do', 'aria-label': 'Liên hệ về việc gì' },
    ...c.lyDo.map((v, i) => h('option', i === 0 ? { value: v, selected: true } : { value: v }, v)))
  const noiDung = h('textarea', { id: id('noi-dung'), class: 'lien-he-noi-dung', rows: 4, maxlength: MAX, placeholder: t(c.goiY), 'aria-label': t('Lời nhắn cho {minh}') })
  const ten = h('input', { id: id('ten'), class: 'lien-he-ten', type: 'text', maxlength: 80, autocomplete: 'name', placeholder: 'Tên của bạn', 'aria-label': 'Tên của bạn' })
  // Mồi nhử: tên trường phải vô nghĩa với tính năng tự điền, xem functions/api/feedback.js.
  const bay = h('input', { type: 'text', name: 'ghi-chu-them', tabindex: -1, autocomplete: 'off' })
  const nut = h('button', { class: 'lien-he-gui', type: 'submit' }, t(c.nut))
  const loi = h('p', { class: 'lien-he-loi', role: 'alert', hidden: true })
  const xong = h('p', { class: 'lien-he-xong', role: 'status', hidden: true })

  if (guest?.name) ten.value = fullName(guest)

  async function gui(event) {
    event.preventDefault()
    if (isBusy(nut)) return
    if (!noiDung.value.trim()) {
      loi.textContent = t('{Ban} viết vài dòng rồi gửi nha.')
      loi.hidden = false; noiDung.setAttribute('aria-invalid', 'true'); noiDung.focus()
      return
    }
    loi.hidden = true; xong.hidden = true
    noiDung.removeAttribute('aria-invalid')
    setBusy(nut, 'Đang gửi…'); nut.disabled = true
    try {
      const ket = await postJson('/api/feedback', {
        token: guest?.token ?? undefined,
        name: ten.value.trim() || undefined,
        message: `[Liên hệ · ${lyDo.value}] ${noiDung.value.trim()}`,
        isPublic: false,
        submissionId,
        'ghi-chu-them': bay.value,
      })
      // Dính mồi nhử thì máy chủ trả {ok:true} không kèm id, và KHÔNG lưu gì. Báo "đã gửi" lúc đó
      // là nói dối: khách tưởng xong, còn Nhơn thì không bao giờ nhận được.
      if (ket?.id === undefined) throw new ApiError('Không gửi được', 0)
      xong.textContent = t(c.xong); xong.hidden = false
      noiDung.value = ''; submissionId = uuid()
      setIdle(nut, t(c.nut))
    } catch (err) {
      setIdle(nut, 'Gửi lại')
      if (err instanceof ApiError && err.status === 409) submissionId = uuid()
      loi.textContent = err instanceof ApiError && err.status === 429
        ? t('Hộp thư vừa nhận nhiều lời nhắn từ thiết bị này. {Ban} quay lại sau một tiếng nhé.')
        : t('Chưa gửi được. Nội dung vẫn còn, {ban} thử lại nhé — hoặc nhắn thẳng Zalo ở trên.')
      loi.hidden = false
    } finally { nut.disabled = false }
  }

  const kenh = contactLinks()
  return h('section', { id: id('muc'), class: 'lien-he', 'aria-labelledby': id('tieu-de') },
    h('h2', { id: id('tieu-de'), class: 'lien-he-tieu-de', tabindex: -1 }, t(c.heading)),
    // Link đặt TRƯỚC form: ai chỉ cần số Zalo thì thấy ngay, khỏi đọc hết cái form rồi mới thấy.
    kenh.length > 0 && h('div', { class: 'closing-channels lien-he-kenh' }, ...kenh),
    // KHÔNG có nhãn nhìn thấy và KHÔNG có câu dẫn: mỗi ô tự nói nó là gì qua chữ mờ bên trong,
    // thêm một dòng chữ nữa chỉ lặp lại điều đã rõ. Tên cho trình đọc màn hình vẫn đủ nhờ
    // aria-label — bỏ nhãn mà không bù aria-label thì người dùng trình đọc nghe thấy "ô nhập",
    // không biết nhập gì.
    h('form', { class: 'lien-he-form', novalidate: true, onsubmit: gui },
      lyDo, noiDung, ten,
      h('div', { class: 'o-bay', 'aria-hidden': 'true' }, h('label', null, 'Ghi chú thêm', bay)),
      nut, loi, xong))
}

// Popup bật ngay khi vào trang, chỉ MỘT LẦN mỗi phiên. Bật lại mỗi lần chuyển trang thì thành
// thứ phải đóng chứ không phải thứ để đọc — mà sổ này khách lật qua lại nhiều lần.
// Ai đóng rồi vẫn tìm lại được: mục liên hệ nằm nguyên trong thiệp.
const KHOA = 'iuh-lien-he-popup-v1'

export function lienHePopup(guest) {
  if (!daTotNghiep()) return Promise.resolve()
  try { if (sessionStorage.getItem(KHOA) === 'da-xem') return Promise.resolve() } catch {}

  const dong = h('button', { class: 'lien-he-dong', type: 'button', 'aria-label': 'Đóng' },
    h('span', { 'aria-hidden': 'true' }, '×'))
  const dlg = h('dialog', { class: 'lien-he-popup' }, dong, lienHeSection(guest))

  dong.onclick = () => dlg.close()
  const xongRoi = new Promise(xong => {
    dlg.addEventListener('close', () => {
      try { sessionStorage.setItem(KHOA, 'da-xem') } catch {}
      dlg.remove()
      xong()
    }, { once: true })
  })
  document.body.append(dlg)
  dlg.showModal()
  // Focus vào tiêu đề chứ không vào ô nhập: bàn phím ảo bật lên ngay khi mở trang thì màn hình
  // điện thoại còn lại một nửa, khách chưa kịp đọc đã thấy trang nhảy.
  dlg.querySelector('.lien-he-tieu-de')?.focus({ preventScroll: true })
  return xongRoi
}
