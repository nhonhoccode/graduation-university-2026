import { site, ending, daTotNghiep } from '../content/story.js'
import { fill } from '../content/fill.js'
import { h } from './dom.js'

// Use the resolved invitation, including static /m/<token>/ pages. Never read a
// recipient name from an unrelated query string or the previous map context.
// Trả về Promise, giải quyết khi popup đóng — hoặc ngay lập tức nếu không có gì để hiện.
// Nhờ vậy chỗ gọi xếp được popup kế tiếp mà không phải đoán bằng setTimeout; đoán sai thì hai
// hộp thoại chồng lên nhau, khách thấy một cái nửa vời nằm sau cái kia.
export function showRecipientWelcome(guest) {
  const name = typeof guest?.name === 'string' ? guest.name.trim().normalize('NFC') : ''
  if (!name) return Promise.resolve()
  const storageKey = `iuh-recipient-welcome-v1:${guest.token || location.pathname + location.search}:${name}`
  try { if (sessionStorage.getItem(storageKey) === 'seen') return Promise.resolve() } catch {}

  const [year, month, day] = site.ceremony.isoDate.split('-')
  const open = h('button', { class: 'recipient-welcome-open', type: 'button', autofocus: true }, 'Mở thiệp mời')
  const close = h('button', { class: 'recipient-welcome-close', type: 'button', 'aria-label': 'Đóng lời chào và xem thiệp' },
    h('span', { 'aria-hidden': 'true' }, '×'))
  const dialog = h('dialog', {
    class: 'recipient-welcome',
    'aria-labelledby': 'recipient-welcome-name',
    'aria-describedby': 'recipient-welcome-note',
  },
  h('header', { class: 'recipient-welcome-header' }, h('p', null, `Một lời mời từ ${site.owner.name}`), close),
  h('div', { class: 'recipient-welcome-body' },
    h('p', { class: 'recipient-welcome-salutation' }, fill('Thân mời {ban},', guest)),
    h('h2', { id: 'recipient-welcome-name' }, name),
    h('p', { id: 'recipient-welcome-note', class: 'recipient-welcome-note' }, fill(daTotNghiep() ? ending.invite.introSau : ending.invite.intro, guest)),
    h('div', { class: 'recipient-welcome-event' },
      h('time', { datetime: site.ceremony.isoDate }, `${day}.${month}.${year} · ${site.ceremony.time}`),
      h('p', null, site.ceremony.place)),
    open))

  open.onclick = close.onclick = () => dialog.close()
  const dong = new Promise(xong => {
    dialog.addEventListener('close', () => {
      try { sessionStorage.setItem(storageKey, 'seen') } catch {}
      dialog.remove()
      xong()
    }, { once: true })
  })
  document.body.append(dialog)
  dialog.showModal()
  return dong
}
