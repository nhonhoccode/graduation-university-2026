import { h } from './dom.js'

export const errorView = () =>
  h('section', { class: 'trang-nen' },
    h('div', { class: 'cot-giay trang-loi' },
      h('h1', { class: 'tieu-de', tabindex: -1 }, 'Máy này chưa mở được game.'),
      h('p', null, 'Thiệp và câu chuyện vẫn đọc được đầy đủ ở đây.'),
      h('a', { class: 'nut', href: '#thiep' }, 'Xem thiệp ngay'),
      h('a', { class: 'nut nut-phu', href: '#cau-chuyen' }, 'Đọc câu chuyện')))
