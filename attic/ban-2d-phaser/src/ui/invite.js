import { fill } from '../content/fill.js'
import { ending, site, zones } from '../content/story.js'
import { h, paragraphs, reducedMotion, safeHttp, setKids } from './dom.js'
import { fullName, shortName } from './guest.js'
import { guestbookSection } from './guestbook.js'
import { openCard } from './opening.js'
import { stamp, stuckPhoto } from './paper.js'
import { rsvpSection } from './rsvp.js'

// Ảnh trường năm 2011 trên Wikimedia Commons, ghi nguồn ở chân thiệp.
const CREDITS = [
  { what: 'Cổng trường', by: 'Thuy Ho', licence: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/w/index.php?curid=26898193' },
  { what: 'Toàn cảnh trường', by: 'Thuy Ho', licence: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:To%C3%A0n_c%E1%BA%A3nh_Tr%C6%B0%E1%BB%9Dng_%C4%90HCN_TP._HCM_(2011).jpg' },
  { what: 'Khu nhà E', by: 'Phạm Thuỷ Hồ', licence: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Nh%C3%A0_E_v%C4%83n_ph%C3%B2ng_Hi%E1%BB%87u_b%E1%BB%99_(2004_-_2011)_-_%C4%90%E1%BA%A1i_h%E1%BB%8Dc_c%C3%B4ng_nghi%E1%BB%87p_TP_HCM.jpg' },
]

// Đi tới một phần của thiệp mà không đổi hash: hash là đường đi giữa các màn.
function goTo(id) {
  const target = document.getElementById(id)
  if (!target) return
  target.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
  target.querySelector('h2')?.focus({ preventScroll: true })
}

function letterSection(guest) {
  return h('section', { id: 'thu-rieng', class: 'trang-kep doan-kep', 'aria-labelledby': 'thu-rieng-ten' },
    h('h2', { id: 'thu-rieng-ten', class: 'tieu-trang', tabindex: -1, 'data-vao': '' }, fill(`Một trang kẹp riêng cho ${shortName(guest)}`, guest)),
    paragraphs(fill(guest.letter, guest), 'chu-doc'),
    (guest.photos ?? []).map((photo) => stuckPhoto({ photo, caption: '' })))
}

// Mười hai trang sổ thành một danh sách; trang nào đang xem thì đồ vật của trang đó hiện trong khung.
function yearsSection(guest, againBtn) {
  const f = (text) => fill(text, guest)
  const pages = zones.flatMap((zone) => zone.memories.map((memory) => ({ ...memory, year: zone.title })))
  const pics = pages.map((page, i) => h('img', { class: `px${i ? '' : ' hien'}`, src: `/art/vat/${page.item}.png`, alt: '', width: 128, height: 128 }))
  let active = 0

  // Câu chốt hiện sẵn dưới mỗi trang; rê chuột hay cuộn tới dòng nào thì khung bên trái đổi theo dòng đó.
  const rows = pages.map((page, i) => h('li', { class: `nam-muc${i ? '' : ' dang-xem'}`, 'data-i': i, onmouseenter: () => show(i) },
    // trên điện thoại không có khung lớn: đồ vật đứng ngay đầu dòng
    h('img', { class: 'px nam-anh-nho', src: `/art/vat/${page.item}.png`, alt: '', width: 48, height: 48, loading: 'lazy' }),
    h('div', { class: 'nam-chu' },
      h('p', { class: 'nam-dong' }, h('span', { class: 'nam-ten' }, f(page.title)), h('span', { class: 'nam-so' }, f(page.year))),
      h('p', { class: 'nam-mo-ta' }, f(page.caption)))))

  function show(i) {
    if (i === active) return
    rows[active].classList.remove('dang-xem')
    pics[active].classList.remove('hien')
    active = i
    rows[i].classList.add('dang-xem')
    pics[i].classList.add('hien')
  }

  // Tiêu đề đứng trước khung ảnh: trên điện thoại khung dính đầu màn, đứng sau thì khung che mất tiêu đề.
  const section = h('section', { id: 'bon-nam', class: 'bon-nam', 'aria-labelledby': 'bon-nam-ten' },
    h('h2', { id: 'bon-nam-ten', class: 'tieu-phieu', tabindex: -1, 'data-vao': '' }, 'Bốn năm, mười hai trang'),
    h('div', { class: 'nam-trai' }, h('div', { class: 'nam-khung', 'data-vao': '' }, pics)),
    h('ol', { class: 'nam-ds' }, rows),
    h('p', { class: 'nam-cuoi', 'data-vao': '' },
      `${pages.length} trang trong sổ. `,
      h('a', { class: 'lien-ket', href: '#cau-chuyen' }, 'Đọc cả câu chuyện'),
      againBtn))

  // Cuộn tới đâu, dòng ở giữa màn hình (dưới khung ảnh trên điện thoại) thành dòng đang xem.
  const watch = () => {
    if (!('IntersectionObserver' in window)) return () => {}
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) show(Number(e.target.dataset.i))
    }, { rootMargin: '-45% 0px -50% 0px' })
    rows.forEach((row) => io.observe(row))
    return () => io.disconnect()
  }
  return { section, watch }
}

// Phần nào lướt tới thì hiện lên lần lượt: tiêu đề, chữ, ảnh. JS hỏng thì mọi thứ vẫn hiện sẵn.
function entrances(root) {
  if (reducedMotion() || !('IntersectionObserver' in window)) return () => {}
  const items = [...root.querySelectorAll('[data-vao]')]
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      e.target.classList.add('vao-roi')
      io.unobserve(e.target)
    }
  }, { rootMargin: '0px 0px -6% 0px' })
  for (const el of items) {
    const group = [...el.closest('section, article').querySelectorAll('[data-vao]')]
    el.style.setProperty('--tre', `${Math.min(group.indexOf(el), 5) * 80}ms`)
    el.classList.add('vao-cho')
    io.observe(el)
  }
  return () => {
    io.disconnect()
    for (const el of items) el.classList.remove('vao-cho', 'vao-roi')
  }
}

export function inviteView({ guest, onWalk }) {
  const { ceremony, owner } = site
  const f = (text) => fill(text, guest)
  const to = fullName(guest)
  const mapUrl = safeHttp(f(ceremony.mapUrl))
  const seal = stamp('Hẹn 25.11')
  const setSeal = (text) => setKids(seal.firstChild, text)
  const letters = [...to].length

  const openBtn = h('button', { class: 'mo-thiep', type: 'button', hidden: true },
    h('span', { class: 'mo-gui' }, `Gửi ${shortName(guest)}`),
    h('span', { class: 'mo-goi' }, 'Chạm để mở'))
  const heading = h('h1', { id: 'thiep-ten', class: 'thiep-moi', tabindex: -1, style: `--so-chu: ${letters}` },
    h('span', { class: 'moi' }, 'Mời'), ' ',
    h('span', { class: 'ten' }, h('span', { class: 'ten-chu', style: `--so-chu: ${letters}` }, to)))

  // Thứ tự từ sau ra trước: bìa cuối cùng là tấm vé đang mở.
  const parts = [
    { id: 'bon-nam', label: 'Bốn năm' }, // không trùng link "Câu chuyện" trên đầu, link đó mở trang đọc
    { id: 'so-luu-but', label: 'Lưu bút' },
    guest.letter && { id: 'thu-rieng', label: 'Thư riêng' },
    guest.token && { id: 'tra-loi', label: 'Trả lời thiệp' },
  ].filter(Boolean)
  const folders = h('nav', { class: 'ho-so', 'aria-label': 'Các phần của thiệp' },
    parts.map(({ id, label }) => h('button', { class: 'la', type: 'button', 'data-phan': id, onclick: () => goTo(id) },
      h('span', { class: 'tab' }, label))))

  const row = (label, value) => h('div', { class: 've-dong' }, h('dt', null, label), h('dd', null, value))
  const reply = guest.token
    ? h('button', { class: 'nut nut-xanh', type: 'button', onclick: () => goTo('tra-loi') }, 'Trả lời thiệp')
    : mapUrl && h('a', { class: 'nut nut-xanh', href: mapUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Chỉ đường')
  const mapLink = guest.token && mapUrl && h('a', { class: 'lien-ket', href: mapUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Chỉ đường')
  const walkBtn = guest.fastInvite && h('button', { class: 'nut nut-phu', type: 'button', onclick: () => onWalk(walkBtn) }, f('Chơi game 4 năm của {minh}'))

  const [, month, day] = ceremony.isoDate.split('-')
  const ticket = h('div', { class: 've' },
    h('span', { class: 'tab tab-mo', 'aria-hidden': 'true' }), // bìa đang mở: tab trống, tấm vé tự nói nó là gì
    h('div', { class: 've-than' },
      // Dòng to để đọc lướt; ngày đầy đủ nằm ở dòng Ngày bên dưới, nên trình đọc màn hình bỏ qua dòng này.
      // Con dấu đứng cạnh ngày: lúc mở thiệp nó đóng xuống ngay trong màn đầu, kể cả trên điện thoại thấp.
      h('div', { class: 've-dau' },
        h('p', { class: 've-ngay-to', 'aria-hidden': 'true' }, `${day}.${month} · `, h('span', { class: 'lien' }, f(ceremony.time))),
        seal),
      h('div', { class: 've-nut' }, reply, mapLink, walkBtn),
      h('dl', { class: 've-chi-tiet', 'data-vao': '' },
        row('Ngày', h('p', { class: 'thiep-ngay' }, f(ceremony.dateText))),
        row('Giờ', h('p', { class: 'thiep-gio' }, f(ceremony.time))),
        row('Nơi', h('p', { class: 'thiep-noi' }, f(ceremony.place), h('br'), f(ceremony.address)))),
      h('figure', { class: 've-anh', 'data-vao': '' },
        h('img', { src: '/anh/cong-truong-2011.jpg', alt: 'Cổng trường Đại học Công nghiệp TP.HCM ở 12 Nguyễn Văn Bảo', width: 1200, height: 918 }),
        h('figcaption', null, 'Cổng trường, 12 Nguyễn Văn Bảo. Ảnh chụp năm 2011.')),
      h('div', { class: 've-loi', 'data-vao': '' },
        h('p', null, f(ending.invite.body)),
        guest.note && h('p', { class: 'thiep-nhan' }, f(guest.note)))),
    h('div', { class: 've-cuong thiep-goc' },
      h('img', { class: 'px hoa-ep', src: '/art/phuong-ep.png', alt: '', width: 96, height: 96 })))

  const card = h('article', { class: 'thiep', 'aria-labelledby': 'thiep-ten' },
    h('header', { class: 'thiep-tren' },
      h('p', { class: 'thiep-ky' }, f(owner.name)),
      h('a', { class: 'lien-ket', href: '#cau-chuyen' }, 'Câu chuyện')),
    heading,
    h('p', { class: 'thiep-loai', 'data-vao': '' }, `${f(ending.invite.heading)} của ${f(owner.name)}, ngành ${f(owner.major)}.`),
    folders,
    ticket,
    h('div', { class: 'nep', 'aria-hidden': 'true' },
      h('div', { class: 'nep-tren' }),
      h('div', { class: 'nep-duoi' }),
      h('div', { class: 'nep-keo' })),
    openBtn)

  const againBtn = h('button', { class: 'lien-ket', type: 'button', onclick: () => onWalk(againBtn) }, 'Vào game')
  const years = yearsSection(guest, againBtn)

  const backside = h('footer', { class: 'mat-sau' },
    h('div', { class: 'mat-sau-the' },
      h('div', { class: 'mat-sau-trai', 'data-vao': '' },
        h('h2', { class: 'tieu-phieu' }, 'Hẹn gặp ở E4'),
        h('p', null, f('Cảm ơn {ban} đã mở thiệp của {minh}.')),
        h('p', null, `${f(owner.name)}, ${f(owner.major)}, ${f(owner.school)}.`)),
      h('div', { class: 'mat-sau-phai', 'data-vao': '' },
        mapUrl && h('a', { class: 'lien-ket', href: mapUrl, target: '_blank', rel: 'noopener noreferrer' }, f(ceremony.place)),
        mapUrl && h('a', { class: 'lien-ket', href: mapUrl, target: '_blank', rel: 'noopener noreferrer' }, f(ceremony.address)),
        h('a', { class: 'lien-ket', href: '#cau-chuyen' }, 'Đọc câu chuyện')),
      h('figure', { class: 'tem' }, h('img', { src: '/anh/nha-e-2011.jpg', alt: 'Khu nhà E của trường năm 2011', width: 700, height: 525, loading: 'lazy' })),
      h('div', { class: 'an-ban' },
        h('p', null, 'Ảnh trường năm 2011 trên Wikimedia Commons:'),
        h('ul', null, CREDITS.map((c) => h('li', null,
          h('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer' }, `${c.what}, ${c.by}, ${c.licence}`)))))))

  const el = h('section', { class: 'trang-thiep' },
    card,
    guest.token && rsvpSection(guest, setSeal),
    guest.letter && letterSection(guest),
    guestbookSection(guest),
    years.section,
    backside)

  let finish = () => {}
  let stop = []
  return Object.assign(el, {
    enter: ({ tap }) => {
      finish = openCard(card, { tap, openBtn, name: to })
      stop = [entrances(el), years.watch()]
    },
    leave: () => {
      finish()
      for (const s of stop) s()
      stop = []
    },
  })
}
