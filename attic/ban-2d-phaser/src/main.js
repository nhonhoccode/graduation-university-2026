import { coverView } from './ui/cover.js'
import { h, setBusy, setIdle, setKids } from './ui/dom.js'
import { errorView } from './ui/error.js'
import { parseGuest } from './ui/guest.js'
import { gameHost, gameLayer, resetGameUi, setupUi, ui } from './ui/index.js'
import { inviteView } from './ui/invite.js'
import { readingView } from './ui/reading.js'
import { loadProgress } from './progress.js'

// glob thay cho import() trực tiếp: file game chưa có thì vẫn build được, có thì vẫn tách chunk và chỉ tải khi gọi.
const loadGame = import.meta.glob('./game/index.js')['./game/index.js']
const TOTAL_PAGES = 12
const RESTORE_MS = 3000 // máy khoá màn hay trả WebGL trong tầm này, quá thì coi như mất hẳn

const app = document.getElementById('app')
const guest = parseGuest(document.getElementById('guest-data')?.textContent)
const scroll = {}

let current = null
let game = null
let walking = false // chỉ bật sau khi bấm, tải lại trang thì về bìa chứ không tự nạp Phaser
let starting = false
let left = false // walk() còn đang chờ mà người dùng đã đi nơi khác: tuyệt đối không kéo họ quay lại
let endingTap = false
let contextLost = false
let lostTimer

const screens = {
  bia: () => coverView({ guest, onStart: walk }),
  thiep: () => inviteView({ guest, onWalk: walk }),
  'cau-chuyen': () => readingView({ guest }),
  loi: errorView,
  game: () => gameLayer,
}
const built = {}

function show(name) {
  if (name === current) return
  built[current]?.leave?.()
  scroll[current] = scrollY
  current = name
  if (!built[name]) app.append((built[name] = screens[name]()))
  for (const [key, el] of Object.entries(built)) el.hidden = key !== name
  scrollTo(0, scroll[name] ?? 0)
  built[name].querySelector('h1')?.focus({ preventScroll: true })
  built[name].enter?.({ tap: endingTap })
  endingTap = false
}

function stopGame() {
  contextLost = false
  clearTimeout(lostTimer)
  if (!game) return
  try {
    game.destroy()
  } catch (err) {
    console.error(err)
  }
  game = null
  resetGameUi()
  setKids(gameHost)
}

function hasWebGL() {
  const canvas = h('canvas')
  return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'))
}

// Đi dạo có mục lịch sử riêng, để Back từ game về bìa, Back từ thiệp về game.
const pushWalkEntry = () => {
  if (!history.state?.walk) history.pushState({ walk: true }, '', location.pathname + location.search)
}

function failWalk(err) {
  console.error(err)
  walking = false
  stopGame()
  setKids(gameHost)
  if (left) return
  pushWalkEntry()
  show('loi')
}

async function walk(button) {
  if (starting) return
  starting = true
  left = false
  const label = button?.textContent
  if (button) setBusy(button, 'Đang mở sổ…')
  try {
    if (!hasWebGL()) throw new Error('Máy không có WebGL')
    if (!loadGame) throw new Error('Chưa có src/game/index.js')
    const { startGame } = await loadGame()
    if (left) return
    walking = true
    pushWalkEntry()
    show('game')
    const progress = loadProgress(guest.token)
    ui.setProgress(progress.found.length, TOTAL_PAGES)
    const started = await startGame(gameHost, { guest, progress, ui })
    game = started
    if (left) stopGame()
  } catch (err) {
    failWalk(err)
  } finally {
    starting = false
    if (button) setIdle(button, label)
  }
}

// Đang ẩn app thì chưa đếm, dựng lại trong nền chỉ để mất tiếp.
function watchContext() {
  clearTimeout(lostTimer)
  if (!contextLost || document.hidden) return
  lostTimer = setTimeout(() => {
    if (current !== 'game') return // tuyệt đối không kéo người đang đọc thiệp về game
    stopGame()
    walk()
  }, RESTORE_MS)
}

function route() {
  const name = location.hash.slice(1)
  left = true
  if (name === 'thiep' || name === 'cau-chuyen') {
    stopGame()
    show(name)
  } else if (walking && history.state?.walk) {
    left = false
    show('game') // game còn đang khởi động thì walk() bên dưới không chạy lại, màn phải tự đổi
    if (!game) walk()
  } else {
    stopGame()
    show('bia')
  }
}

setupUi({
  guest,
  onEnding: () => {
    endingTap = true
    location.hash = 'thiep'
  },
})
history.scrollRestoration = 'manual'
if (guest.fastInvite && !location.hash) history.replaceState(null, '', '#thiep')
// popstate bắt Back giữa hai mục cùng URL, hashchange bắt trình duyệt cũ. route chạy hai lần không sao.
addEventListener('popstate', route)
addEventListener('hashchange', route)
// Sự kiện nổ trên canvas của Phaser và không nổi bọt, phải bắt ở pha capture.
gameHost.addEventListener('webglcontextlost', () => {
  contextLost = true
  watchContext()
}, true)
gameHost.addEventListener('webglcontextrestored', () => {
  contextLost = false
  watchContext()
}, true)
document.addEventListener('visibilitychange', watchContext)
app.textContent = '' // bỏ chữ chờ trong index.html
route()
