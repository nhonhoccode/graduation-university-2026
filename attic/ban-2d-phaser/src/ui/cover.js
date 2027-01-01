import { fill } from '../content/fill.js'
import { site } from '../content/story.js'
import { h } from './dom.js'
import { shortName } from './guest.js'

export function coverView({ guest, onStart }) {
  const title = fill(site.intro.title, guest)
  const to = shortName(guest)
  const start = h('button', { class: 'nut', type: 'button', onclick: () => onStart(start) }, 'Bắt đầu chơi')

  return h('section', { class: 'bia' },
    h('div', { class: 'bia-anh' },
      h('img', { class: 'px', src: '/art/cong-truong.png', alt: '', width: 130, height: 100 })),
    h('div', { class: 'bia-chu' },
      h('div', { class: 'bia-noi' },
        h('div', { class: 'nhan-vo' },
          h('p', null, `Sổ lưu bút của ${fill(site.owner.name, guest)}`),
          h('div', { class: 'nhan-gui' },
            h('p', null, 'Gửi:'),
            h('p', { class: 'nhan-ten' }, to))),
        h('h1', { class: `tieu-de${title.length > 26 ? ' dai' : ''}`, tabindex: -1 }, title),
        h('p', { class: 'bia-cau' }, fill(site.intro.lines[0], guest))),
      h('div', { class: 'bia-nut' },
        start,
        h('p', { class: 'bia-link' },
          h('a', { class: 'lien-ket', href: '#thiep' }, 'Xem thiệp ngay'),
          h('a', { class: 'lien-ket', href: '#cau-chuyen' }, 'Đọc câu chuyện')))),
  )
}
