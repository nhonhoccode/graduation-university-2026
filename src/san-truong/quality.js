import { dismissDialog, h, setKids } from '../ui/dom.js'

// Khách mở cuốn sổ bằng đủ thứ máy: điện thoại cũ trong trình duyệt Zalo, laptop văn phòng, máy có
// card rời. Trước đây chỉ có một nút bật/tắt "Tiết kiệm máy" và máy tự đoán, nên ai cũng phải chịu
// mức mà máy đoán hộ. Giờ cho chọn thẳng độ phân giải, đúng kiểu cài đặt đồ hoạ của game.
//
// `height` là chiều cao khung hình thật mà GPU phải vẽ. Số điểm ảnh tăng theo bình phương, nên
// 1080p nặng gấp hơn 5 lần 480p — đây mới là thứ quyết định mượt hay giật, không phải bóng đổ.
export const LEVELS = [
  { id: '480', name: 'Mượt nhất', res: '480p', height: 480, shadows: false, crowdRows: 1,
    note: 'Điện thoại đời cũ hoặc máy hay nóng. Hình hơi rỗ, bù lại chạy êm.' },
  { id: '720', name: 'Cân bằng', res: '720p', height: 720, shadows: true, crowdRows: 2,
    note: 'Hợp với đa số máy. Nếu không rõ nên chọn gì thì chọn mức này.' },
  { id: '1080', name: 'Đẹp nhất', res: '1080p', height: 1080, shadows: true, crowdRows: 3,
    note: 'Máy khoẻ, có card rời. Nét nhất, bóng đổ và khán giả đông đủ.' },
]
export const AUTO = { id: 'auto', name: 'Tự động', res: 'máy tự chỉnh', height: 720, shadows: true, crowdRows: 2,
  note: 'Bắt đầu ở mức vừa rồi tự hạ xuống nếu thấy giật.' }

const ALL = [...LEVELS, AUTO]
export const levelOf = id => ALL.find(level => level.id === id) ?? AUTO
const STORAGE = 'iuh-map-quality-v2'

export function savedQuality() {
  try {
    const saved = sessionStorage.getItem(STORAGE)
    if (ALL.some(level => level.id === saved)) return saved
    // Bản cũ chỉ lưu 'light' | 'full'; chuyển sang mức tương đương để khách không bị hỏi lại.
    const old = sessionStorage.getItem('iuh-map-quality')
    if (old === 'light') return '480'
    if (old === 'full') return '1080'
  } catch { /* Trình duyệt chặn storage thì coi như chưa chọn. */ }
  return null
}

export function rememberQuality(id) {
  try { sessionStorage.setItem(STORAGE, id) } catch { /* Không lưu được vẫn chơi được. */ }
}

// Chế độ "Tự động" bắt đầu ở đâu. Máy cảm ứng phần lớn là điện thoại mở qua Zalo nên vào thẳng
// mức thấp, khỏi phải giật vài giây rồi mới tự hạ.
export function autoLadder() {
  if (matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency ?? 4) <= 4) return ['720', '480']
  return ['1080', '720', '480']
}

// Tỉ lệ điểm ảnh để khung hình thật cao đúng `height`, nhưng không vượt quá màn hình thật.
export function pixelRatioFor(level, cssHeight) {
  if (!cssHeight) return 1
  const wanted = level.height / cssHeight
  // Sàn cũ .6 phá chính lời hứa của mức: màn cao 1200 thì "480p" vẫn vẽ buffer cao 720. Hạ sàn
  // xuống .25 để con số trên thẻ là thật; khung vẽ không chứa chữ nên mờ cũng không khó đọc.
  return Math.max(.25, Math.min(wanted, devicePixelRatio || 1))
}

// Hộp chọn trước khi vào sân trường. Trả về id mức đã chọn.
export function askQuality({ current = null, canSkip = true } = {}) {
  // Chưa chọn lần nào thì để sẵn "Tự động": mức đó tự dò theo máy, an toàn hơn là đoán hộ một con số.
  const chosen = current ?? AUTO.id
  const dlg = h('dialog', { class: 'quality-gate', 'aria-labelledby': 'quality-gate-title' })
  const title = h('h2', { id: 'quality-gate-title', tabindex: '-1' }, 'Chọn mức đồ hoạ')
  let picked = chosen
  const cards = []
  const render = () => {
    for (const { card, id } of cards) {
      const on = id === picked
      card.setAttribute('aria-checked', String(on))
      card.classList.toggle('is-on', on)
      // Roving tabindex: cả nhóm chỉ một điểm dừng Tab, đúng khuôn mẫu radiogroup của ARIA.
      card.tabIndex = on ? 0 : -1
    }
  }
  for (const level of ALL) {
    const card = h('button', { type: 'button', class: 'quality-card', role: 'radio', 'aria-checked': 'false', tabindex: '-1',
      onclick: () => { picked = level.id; render() } },
      h('span', { class: 'quality-card-res' }, level.res),
      h('span', { class: 'quality-card-name' }, level.name),
      h('span', { class: 'quality-card-note' }, level.note))
    cards.push({ card, id: level.id })
  }
  const group = h('div', { class: 'quality-cards', role: 'radiogroup', 'aria-label': 'Mức đồ hoạ' }, ...cards.map(c => c.card))
  const go = h('button', { class: 'quality-go', type: 'button' }, 'Vào sân trường')
  setKids(dlg,
    h('div', { class: 'quality-paper' },
      h('p', { class: 'quality-eyebrow' }, 'Trước khi vào'),
      title,
      h('p', { class: 'quality-lead' }, 'Sân trường là cảnh 3D thật nên khá nặng. Chọn mức hợp với máy của bạn, đổi lại được bất cứ lúc nào ở nút “Đồ hoạ” góc dưới.'),
      group,
      go))
  document.body.append(dlg)
  render()
  dlg.showModal(); title.focus({ preventScroll: true })
  return new Promise(resolve => {
    const end = () => { dismissDialog(dlg); resolve(picked) }
    go.onclick = end
    // Bỏ qua bằng Escape thì lấy mức đang chọn sẵn, không bắt khách phải quyết.
    dlg.addEventListener('cancel', event => { event.preventDefault(); if (canSkip) end() })
    // Chỉ bắt mũi tên khi con trỏ đang ở trong nhóm thẻ. Bắt trên cả hộp thoại thì trên điện thoại
    // — nơi hộp là tấm trượt có cuộn — khách bấm xuống để đọc tiếp lại thành đổi mức đồ hoạ.
    group.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
      if (!step) return
      event.preventDefault()
      const at = ALL.findIndex(level => level.id === picked)
      picked = ALL[(at + step + ALL.length) % ALL.length].id
      render()
      cards.find(c => c.id === picked)?.card.focus({ preventScroll: true })
    })
  })
}
