import { h } from './dom.js'

const PLACEHOLDER = '/media/placeholder.png'

// Trang khách nằm ở /m/<token>/ nên đường dẫn tương đối phải quy về gốc.
const photoUrl = (src) => (/^(https?:)?\//.test(src) ? src : `/media/${src}`)

// Ảnh dán: có ảnh thì 4:3 và băng keo, không có thì vật phẩm pixel ×8.
export function stuckPhoto({ photo, caption, item }) {
  const itemUrl = item && `/art/vat/${item}.png`
  if (!photo) return itemUrl ? h('div', { class: 'vat-to' }, h('img', { class: 'px', src: itemUrl, alt: '', width: 128, height: 128 })) : null
  return h('figure', { class: 'anh-dan' },
    h('img', {
      src: photoUrl(photo),
      alt: caption ?? '',
      loading: 'lazy',
      onerror: (e) => {
        if (e.target.src.endsWith(PLACEHOLDER)) return
        e.target.classList.add('px')
        e.target.src = PLACEHOLDER
      },
    }),
    itemUrl && h('img', { class: 'px vat-goc', src: itemUrl, alt: '', width: 64, height: 64 }),
  )
}

// Không có ảnh thì chú thích không còn là lời ảnh mà là câu chốt của trang, nên đứng sau thân bài.
export function pageText({ photo, caption, body }) {
  const note = caption && h('p', { class: 'chu-thich' }, caption)
  return photo ? [note, ...body] : [...body, note]
}

export const stamp = (text) => h('div', { class: 'dau', 'aria-hidden': 'true' }, h('span', null, text))

// Ảnh pixel 130×100 phóng ×3 trong khung hẹp hơn: cắt hai bên, không co ảnh.
export const pixelScene = (src, cls = '') =>
  h('div', { class: `canh ${cls}` }, h('img', { class: 'px', src, alt: '', width: 390, height: 300 }))
