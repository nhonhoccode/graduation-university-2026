import { fill } from '../content/fill.js'
import { h, paragraphs, reducedMotion, setKids } from './dom.js'
import { shortName } from './guest.js'
import { pageText, stuckPhoto } from './paper.js'

const GATE = 8 // đủ từng này trang thì cửa hội trường mở, mảnh giấy đổi màu
const TITLE_MS = 1500
// Cú chạm mở hộp thoại kéo theo một click ngay sau đó, không được tính là sang câu.
const TAP_GUARD_MS = 250

let guest
let onEnding = () => {}
let cleanup = null // gỡ hộp thoại hoặc trang sổ đang mở
let titleTimer

const host = h('div', { class: 'man', 'aria-hidden': 'true' })
const pageLabel = h('div', { class: 'hud-giay', 'data-ui': true, role: 'img', 'aria-label': 'Đã nhặt 0 trên 12 trang' }, 'Trang 0/12')
const zoneTitle = h('div', { class: 'ten-khu', 'data-ui': true, role: 'status' })
const speaker = h('p', { class: 'nguoi-noi' })
const line = h('p', { class: 'cau-noi' })
const nextBtn = h('button', { class: 'nut nut-phu nut-44', type: 'button' }, 'Tiếp')
const sheet = h('section', { class: 'hoi-thoai', hidden: true },
  h('div', { class: 'hoi-thoai-cuon' }, speaker, line, h('p', { class: 'hoi-thoai-nut' }, nextBtn)))
const page = h('section', { class: 'trang-so', 'data-ui': true, role: 'dialog', 'aria-labelledby': 'trang-so-ten', hidden: true })

// Tab đi qua "Xem thiệp ngay" trước, rồi tới hộp thoại hoặc trang sổ.
export const gameLayer = h('div', { class: 'lop-game' },
  host,
  h('a', { class: 'nut nut-44 hud-thiep', 'data-ui': true, href: '#thiep' }, 'Xem thiệp ngay'),
  pageLabel,
  zoneTitle,
  h('div', { 'aria-live': 'polite', 'data-ui': true }, sheet),
  page)

export const gameHost = host

export function setupUi(options) {
  guest = options.guest
  onEnding = options.onEnding
}

// Gọi khi game bị huỷ giữa chừng. Không resolve Promise đang chờ, vì game đã chết sẽ chạy tiếp trên scene đã huỷ.
export function resetGameUi() {
  cleanup?.()
  cleanup = null
  clearTimeout(titleTimer)
  zoneTitle.textContent = ''
  zoneTitle.classList.remove('hien')
}

function showDialogue({ speaker: name, lines }) {
  const queue = (lines ?? []).map((text) => fill(text, guest))
  if (!queue.length) return Promise.resolve()

  return new Promise((resolve) => {
    let index = 0
    const openedAt = performance.now()
    speaker.textContent = name ? fill(name, guest) : ''
    speaker.hidden = !name
    line.textContent = queue[0]
    sheet.hidden = false

    const close = () => {
      sheet.hidden = true
      nextBtn.removeEventListener('click', onNext)
      document.removeEventListener('click', onTap)
      document.removeEventListener('keydown', onKey)
    }
    const advance = () => {
      if (++index < queue.length) {
        line.textContent = queue[index]
        return
      }
      close()
      cleanup = null
      resolve()
    }
    const onNext = (e) => {
      e.stopPropagation()
      advance()
    }
    const onTap = (e) => {
      if (performance.now() - openedAt < TAP_GUARD_MS || e.target.closest('a, button')) return
      advance()
    }
    const onKey = (e) => {
      if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || e.target.closest?.('a, button, input, textarea')) return
      e.preventDefault()
      advance()
    }
    nextBtn.addEventListener('click', onNext)
    document.addEventListener('click', onTap)
    document.addEventListener('keydown', onKey)
    cleanup = close
  })
}

function showMemory(memory) {
  const letter = memory.kind === 'letter'
  const photo = memory.photo ?? (letter ? guest.photos?.[0] : null)
  const caption = memory.caption && fill(memory.caption, guest)
  const title = h('h1', { id: 'trang-so-ten', class: 'tieu-trang', tabindex: -1 },
    fill(memory.title ?? `Một trang kẹp riêng cho ${shortName(guest)}`, guest))
  const close = h('button', { class: 'nut', type: 'button' }, 'Kẹp vào sổ')

  page.classList.toggle('trang-kep', letter)
  setKids(page,
    h('div', { class: 'trang-so-chu' },
      stuckPhoto({ photo: photo && fill(photo, guest), caption, item: memory.item }),
      title,
      pageText({ photo, caption, body: paragraphs(fill(memory.text ?? guest.letter, guest), letter ? 'chu-doc' : null) })),
    h('div', { class: 'trang-so-nut' }, close))
  page.hidden = false
  page.scrollTop = 0
  title.focus({ preventScroll: true })

  return new Promise((resolve) => {
    const hide = () => {
      page.hidden = true
      document.removeEventListener('keydown', onKey)
    }
    const done = () => {
      hide()
      cleanup = null
      document.activeElement?.blur() // trả focus về body để phím di chuyển chạy lại
      resolve()
    }
    const onKey = (e) => {
      if (e.key === 'Escape') done()
    }
    close.addEventListener('click', done)
    document.addEventListener('keydown', onKey)
    cleanup = hide
  })
}

function showZoneTitle(zone) {
  clearTimeout(titleTimer)
  zoneTitle.classList.remove('hien')
  void zoneTitle.offsetWidth // cho animation chạy lại khi đổi khu liên tiếp
  zoneTitle.classList.add('hien')
  zoneTitle.textContent = fill(zone.title, guest) // role=status phải đang hiện thì mới được đọc
  titleTimer = setTimeout(() => {
    zoneTitle.classList.remove('hien')
    zoneTitle.textContent = ''
  }, TITLE_MS)
}

function setProgress(found, total) {
  pageLabel.textContent = `Trang ${found}/${total}`
  pageLabel.setAttribute('aria-label', `Đã nhặt ${found} trên ${total} trang`)
  pageLabel.classList.toggle('du', found >= GATE)
}

function openEnding() {
  if (reducedMotion()) return onEnding()
  const flash = h('div', { class: 'flash', 'aria-hidden': 'true' })
  document.body.append(flash)
  // đèn flash đúng 2 khung
  requestAnimationFrame(() => requestAnimationFrame(() => {
    flash.remove()
    onEnding()
  }))
}

export const ui = { showDialogue, showMemory, showZoneTitle, setProgress, openEnding }
