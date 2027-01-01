import { ending, site } from '../content/story.js'
import { fill } from '../content/fill.js'
import { dismissDialog, h } from './dom.js'

// Trang cuối không còn là bảng cảm ơn gạch đầu dòng mà là một lá thư ngỏ, kèm chỗ liên hệ để
// người đọc còn tìm được Nhơn sau khi gấp sổ. Dùng chung cho cả bản bản đồ lẫn bản sổ 3D.

// Mỗi mục tự dựng link từ một chuỗi trong ending.contact; thiếu chuỗi nào thì bỏ hẳn mục đó.
const CHANNELS = [
  {
    key: 'portfolio', label: 'Portfolio',
    href: v => (/^https?:\/\//i.test(v) ? v : `https://${v}`),
    show: v => v.replace(/^https?:\/\//i, '').replace(/\/+$/, ''),
  },
  {
    key: 'zalo', label: 'Zalo',
    // zalo.me cần số trần, nhưng vẫn hiện đúng cách anh gõ để dễ đọc và dễ lưu danh bạ.
    href: v => `https://zalo.me/${v.replace(/\D/g, '')}`,
    show: v => v,
    ok: v => v.replace(/\D/g, '').length >= 9,
  },
  {
    key: 'email', label: 'Email',
    href: v => `mailto:${v}`,
    show: v => v,
    ok: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  },
]

// Mỗi kênh chỉ còn NHÃN và GIÁ TRỊ. Trước đây có thêm một dòng chú thích ("Nhắn cho nhanh",
// "Thư dài cũng được") — chữ cho vui chứ không giúp ai quyết định gì, mà lại làm mỗi hàng cao
// gấp rưỡi. Đừng thêm lại: chủ dự án đã chọn giao diện gọn.
export function contactLinks() {
  return CHANNELS.flatMap(channel => {
    // Cắt giống fill.js và tools/check-content.mjs: chuẩn hoá NFC trước (dấu Ẫ gõ trên máy Mac có
    // thể ở dạng tách dấu) và cho phép khoảng trắng đứng trước. Cắt trượt là marker lọt vào href.
    const raw = (ending.contact?.[channel.key] ?? '').normalize('NFC').replace(/^\s*\[MẪU\]\s*/u, '').trim()
    if (!raw || (channel.ok && !channel.ok(raw))) return []
    const url = channel.href(raw)
    const external = /^https?:\/\//i.test(url)
    return [h('a', {
      class: 'closing-channel', href: url,
      ...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
    },
    h('span', { class: 'closing-channel-label' }, channel.label),
    h('span', { class: 'closing-channel-value' }, channel.show(raw)),
    h('span', { class: 'closing-channel-go', 'aria-hidden': 'true' }, external ? '↗' : '✉'))]
  })
}

// label: chữ trên nút chính. extra: câu dẫn riêng của từng bản, in ngay trên nút.
export function closingLetter(guest, { label = 'Xem lại thiệp', extra = null } = {}) {
  const text = value => fill(value, guest)
  const letter = ending.letter
  const go = h('button', { class: 'nut closing-go', type: 'button' }, label)
  const channels = contactLinks()
  const heading = h('h2', { id: 'closing-letter-title', tabindex: '-1' }, text(letter.heading))
  const dlg = h('dialog', { class: 'closing-letter', 'aria-labelledby': 'closing-letter-title' },
    h('article', { class: 'closing-paper' },
      h('p', { class: 'closing-eyebrow' }, text(letter.eyebrow)),
      heading,
      h('p', { class: 'closing-greeting' }, text(letter.greeting)),
      h('div', { class: 'closing-body' }, ...letter.body.map(line => h('p', null, text(line)))),
      h('p', { class: 'closing-sign' }, text(letter.signOff), h('strong', null, site.owner.name)),
      channels.length > 0 && h('section', { class: 'closing-contact', 'aria-label': 'Cách liên hệ' },
        h('p', { class: 'closing-contact-lead' }, text(ending.contact.lead)),
        h('div', { class: 'closing-channels' }, ...channels)),
      extra && h('p', { class: 'closing-extra' }, text(extra)),
      go))
  document.body.append(dlg)
  dlg.showModal(); heading.focus({ preventScroll: true })
  return new Promise(resolve => {
    const end = () => { dismissDialog(dlg); resolve() }
    go.onclick = end
    dlg.addEventListener('cancel', event => { event.preventDefault(); end() })
  })
}
