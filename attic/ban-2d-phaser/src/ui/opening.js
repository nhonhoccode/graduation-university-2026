import { readJson, writeJson } from '../progress.js'
import { reducedMotion } from './dom.js'

const KEY = 'da-mo-thiep'
const DURATION = 1400
const FONT_WAIT = 400

// Thiệp mở sẵn trong HTML, JS chỉ thêm class phủ nếp gấp, nên JS hỏng thì vẫn đọc được.
// Trả về hàm kết thúc ngay, để rời trang giữa chừng không kẹt nếp gấp.
export function openCard(card, { tap, openBtn, name }) {
  if (reducedMotion() || readJson(KEY)) return () => {}

  let done = false
  let timer
  const finish = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    card.classList.remove('gap', 'dang-mo')
    card.removeEventListener('pointerdown', finish)
    openBtn.hidden = true
    writeJson(KEY, true)
  }
  const run = () => {
    if (done) return
    card.scrollIntoView({ block: 'nearest' }) // bông phượng và con dấu nằm cuối thiệp, thường dưới mép màn
    openBtn.hidden = true
    card.classList.add('dang-mo')
    card.addEventListener('pointerdown', finish)
    timer = setTimeout(finish, DURATION)
  }

  card.classList.add('gap')
  if (tap) {
    openBtn.hidden = false
    openBtn.addEventListener('click', run, { once: true })
    openBtn.focus({ preventScroll: true })
  } else {
    const fonts = document.fonts?.load?.('400 64px "Be Vietnam Pro"', name)
    Promise.race([fonts, new Promise((r) => setTimeout(r, FONT_WAIT))]).catch(() => {}).then(run)
  }
  return finish
}
