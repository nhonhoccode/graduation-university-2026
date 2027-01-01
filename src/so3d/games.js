// Trò chơi nhỏ nằm giữa một số trang sổ: đọc phần mở chuyện, chơi, rồi đọc câu chốt.
// Lối chơi lấy từ bản game thử Nhơn gửi (nhons_journey_mvp): xếp vali kiểu Tetris, đừng tắt đèn,
// cứu điểm model, TOEIC.
import { fill } from '../content/fill.js'
import { dismissDialog, h } from '../ui/dom.js'

// setup: số câu đầu của trang sổ đọc TRƯỚC trò chơi (mở chuyện); phần còn lại cùng câu chốt đọc SAU.
// Câu đố là "đoán xem chuyện gì xảy ra tiếp", đoán được từ phần vừa đọc, không đố kiến thức về Nhơn.
const GAMES = {
  'trang-1': { kind: 'vali', setup: 2 },
  // Bản cũ bắt khách đoán đúng số tiền — không ai có cơ sở nào để đoán, nên chỉ là may rủi.
  // Đổi thành đoán phản ứng của hai cha con: suy ra được từ hai câu vừa đọc, và dẫn thẳng vào
  // câu chốt của trang. Con số 100 nghìn để dành làm cú chốt trong lời giải.
  'trang-2': { kind: 'quiz', setup: 2, title: 'Đoán thử nè', intro: 'Tới nơi, bác xe ôm quay lại báo giá. Hai cha con nhìn nhau…', questions: [
    { q: 'Đoán xem hai cha con làm gì tiếp?', opts: ['Trả giá lại cho bớt', 'Lặng lẽ móc tiền ra trả', 'Gọi chị họ ra nói giúp'], a: 1,
      ex: 'Lỡ đi rồi nên đành trả. Giá là 100 nghìn — ngày đầu lên Sài Gòn đã đóng học phí.' },
  ] },
  // setup 3: trang này giờ có thêm một câu mở về lớp đại trà, nên phải đọc tới đoạn đứng ở tòa H
  // rồi mới hỏi, kẻo câu đố nhắc tòa H trước khi khách biết chuyện xảy ra ở đó.
  'trang-4': { kind: 'quiz', setup: 3, title: 'Đoán thử nè', intro: 'Nhìn quanh tòa H hoài mà không thấy ai quen…', questions: [
    { q: 'Đoán xem cả nhóm đang ở đâu?', opts: ['Đi nhầm sang tòa khác', 'Đứng ngay gần đó', 'Chưa ai tới hết'], a: 1, ex: 'Đứng ngay gần đó luôn! Chỉ là chưa gặp mặt bao giờ nên nhìn không ra.' },
  ] },
  'trang-5': { kind: 'quiz', setup: 2, title: 'Đoán thử nè', intro: 'Ba đứa khác ngành, khác cả hệ học…', questions: [
    { q: 'Đoán xem ba đứa hợp nhau ở chỗ nào?', opts: ['Cùng dậy sớm chạy bộ', 'Cùng mê cơm bụi, hủ tiếu gõ, game với phim', 'Cùng vô một câu lạc bộ'], a: 1, ex: 'Đúng rồi, cùng một “hệ” hết!' },
  ] },
  'trang-6': { kind: 'den', setup: 4 },
  'trang-7': { kind: 'model', setup: 2 },
  'trang-12': { kind: 'quiz', setup: 2, title: 'Trùm cuối: TOEIC', intro: 'Thử làm ba câu giống {minh} hồi đó nha. Sai vẫn đi tiếp được!', questions: [
    { q: 'She ___ to the office every morning.', opts: ['go', 'goes', 'going'], a: 1, ex: '“She goes”: chủ ngữ she thì động từ thêm -s.' },
    { q: 'Từ nào nghĩa là “cuộc họp”?', opts: ['meeting', 'kitchen', 'ticket'], a: 0, ex: 'Meeting nghĩa là cuộc họp.' },
    { q: 'Please send the report ___ Friday.', opts: ['by', 'onwards', 'beside'], a: 0, ex: '“By Friday”: không trễ hơn thứ Sáu.' },
  ] },
}

export const gameFor = id => GAMES[id]

// Khung chung: tiêu đề, lời dẫn, vùng chơi, nút bỏ qua. Trả về promise xong khi thắng, bỏ qua hoặc đóng.
function shell(title, intro, finish) {
  const dlg = h('dialog', { class: 'choi', 'aria-labelledby': 'choi-ten' })
  const body = h('div', { class: 'choi-than' })
  const skip = h('button', { class: 'lien choi-bo', type: 'button' }, 'Bỏ qua, kể tiếp luôn')
  dlg.append(h('h2', { id: 'choi-ten', class: 'choi-ten' }, title), h('p', { class: 'choi-dan' }, intro), body, skip)
  document.body.append(dlg)
  let ended = false
  const done = new Promise(res => {
    const end = won => {
      if (ended) return
      ended = true; finish?.()
      dismissDialog(dlg); res(won)
    }
    skip.onclick = () => end(false)
    dlg.addEventListener('cancel', e => { e.preventDefault(); end(false) }) // Esc = bỏ qua
    dlg.end = end
  })
  dlg.showModal()
  return { dlg, body, done, end: won => dlg.end(won) }
}

// Màn thắng: một câu chốt rồi nút mở trang
function win(s, text) {
  const go = h('button', { class: 'nut', type: 'button', onclick: () => s.end(true) }, 'Kể tiếp')
  s.body.replaceChildren(h('p', { class: 'choi-thang', role: 'status' }, text), go)
  go.focus()
}

export function play(game, guest) {
  const f = s => fill(s, guest)
  if (game.kind === 'quiz') return quiz(game, f)
  if (game.kind === 'vali') return vali(f)
  if (game.kind === 'den') return den(f)
  return model(f)
}

function quiz(game, f) {
  const s = shell(f(game.title), f(game.intro))
  let i = 0, right = 0
  const ask = () => {
    const q = game.questions[i]
    const stat = game.questions.length > 1 ? h('p', { class: 'choi-dem' }, `Câu ${i + 1}/${game.questions.length} · Đúng ${right}`) : null
    const opts = q.opts.map((o, j) => h('button', { class: 'choi-chon', type: 'button', onclick: () => answer(j, opts) }, o))
    s.body.replaceChildren(...[stat, h('p', { class: 'choi-hoi' }, f(q.q)), h('div', { class: 'choi-ds' }, ...opts)].filter(Boolean))
    opts[0].focus()
  }
  const answer = (j, opts) => {
    const q = game.questions[i], ok = j === q.a
    if (ok) right++
    opts.forEach((b, k) => { b.disabled = true; if (k === q.a) b.classList.add('dung'); else if (k === j) b.classList.add('sai') })
    const last = i === game.questions.length - 1
    const next = h('button', { class: 'nut', type: 'button', onclick: () => { i++; last ? win(s, game.questions.length > 1 ? `Đúng ${right}/${game.questions.length}. Giờ tới lúc chờ điểm…` : 'Đọc tiếp nha!') : ask() } }, last ? 'Tiếp' : 'Câu tiếp')
    s.body.append(h('p', { class: ok ? 'choi-dung' : 'choi-sai', role: 'status' }, `${ok ? 'Đúng rồi! ' : 'Hụt rồi! '}${f(q.ex)}`), next)
    next.focus()
  }
  ask()
  return s.done
}

// ---------- Xếp vali: Tetris thu nhỏ ----------
const SHAPES = [
  [[0, 0], [1, 0], [2, 0], [3, 0]], // I
  [[0, 0], [1, 0], [0, 1], [1, 1]], // O
  [[0, 0], [1, 0], [2, 0], [1, 1]], // T
  [[0, 0], [0, 1], [1, 1], [2, 1]], // J
  [[2, 0], [0, 1], [1, 1], [2, 1]], // L
  [[1, 0], [2, 0], [0, 1], [1, 1]], // S
  [[0, 0], [1, 0], [1, 1], [2, 1]], // Z
]
const COLORS = ['#2a5db0', '#d6362a', '#0f7d45', '#e5a12b', '#7a4fb0', '#1f8fa6', '#b8261f']
const GOAL = 2

function vali(f) {
  const COLS = 8, ROWS = 11
  let timer
  const s = shell('Xếp đồ lên Sài Gòn', f(`Sắp xa nhà rồi, xếp đồ vào vali giúp {minh}! Xếp kín ${GOAL} hàng là đóng được vali.`), () => clearInterval(timer))
  const cell = Math.floor(Math.min(30, (Math.min(innerWidth, 480) - 72) / COLS, (innerHeight - 330) / ROWS))
  const cv = h('canvas', { class: 'vali', width: COLS * cell, height: ROWS * cell, role: 'img', 'aria-label': 'Vali đang xếp đồ' })
  const ctx = cv.getContext('2d')
  const stat = h('p', { class: 'choi-dem', 'aria-live': 'polite' })
  const btn = (label, aria, fn) => h('button', { class: 'nut nut-phu choi-phim', type: 'button', 'aria-label': aria, onclick: () => { fn(); draw() } }, label)
  s.body.replaceChildren(stat, cv, h('div', { class: 'choi-phims' },
    btn('◀', 'Sang trái', () => move(-1)), btn('⟳', 'Xoay', rotate), btn('▶', 'Sang phải', () => move(1)), btn('⤓', 'Thả xuống', drop)),
    h('p', { class: 'choi-meo' }, 'Mẹo: vuốt trên vali để dời, chạm để xoay, vuốt xuống để thả.'))

  let board, piece, lines
  // Đáy vali có sẵn ít đồ chừa khe, để hàng đầu tiên kín nhanh
  function reset() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(null))
    const g = Math.floor(Math.random() * (COLS - 1))
    for (let x = 0; x < COLS; x++) {
      if (x !== g) board[ROWS - 1][x] = '#a08670'
      if (x !== g && x !== g + 1 && x % 3) board[ROWS - 2][x] = '#a08670'
    }
    lines = 0; spawn()
  }
  function spawn() {
    const k = Math.floor(Math.random() * SHAPES.length)
    piece = { cells: SHAPES[k].map(c => [...c]), x: 2, y: 0, color: COLORS[k] }
    if (hits(piece.cells, piece.x, piece.y)) { stat.textContent = 'Vali đầy mất rồi! Xếp lại nha.'; reset() }
  }
  const hits = (cells, px, py) => cells.some(([cx, cy]) => {
    const x = px + cx, y = py + cy
    return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x])
  })
  const move = dx => { if (!hits(piece.cells, piece.x + dx, piece.y)) piece.x += dx }
  function rotate() {
    const r = piece.cells.map(([x, y]) => [-y, x]), mx = Math.min(...r.map(c => c[0])), my = Math.min(...r.map(c => c[1]))
    const n = r.map(([x, y]) => [x - mx, y - my])
    for (const kick of [0, -1, 1, -2]) if (!hits(n, piece.x + kick, piece.y)) { piece.cells = n; piece.x += kick; return }
  }
  function fall() {
    if (!hits(piece.cells, piece.x, piece.y + 1)) { piece.y++; return true }
    for (const [cx, cy] of piece.cells) if (piece.y + cy >= 0) board[piece.y + cy][piece.x + cx] = piece.color
    const kept = board.filter(row => row.some(c => !c))
    const cleared = ROWS - kept.length
    if (cleared) {
      lines += cleared
      board = [...Array.from({ length: cleared }, () => Array(COLS).fill(null)), ...kept]
      navigator.vibrate?.(20)
    }
    if (lines >= GOAL) { clearInterval(timer); win(s, 'Vali gọn gàng rồi! Lên đường thôi.'); return false }
    spawn(); return false
  }
  function drop() { while (fall()); }
  function draw() {
    if (lines >= GOAL) return
    stat.textContent = `Hàng đã kín: ${lines}/${GOAL}`
    ctx.fillStyle = '#3b2f27'; ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.strokeStyle = 'rgba(255,255,255,.06)'
    for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(x * cell, 0); ctx.lineTo(x * cell, cv.height); ctx.stroke() }
    const box = (x, y, c) => {
      ctx.fillStyle = c; ctx.fillRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2)
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, 4)
    }
    board.forEach((row, y) => row.forEach((c, x) => c && box(x, y, c)))
    for (const [cx, cy] of piece.cells) if (piece.y + cy >= 0) box(piece.x + cx, piece.y + cy, piece.color)
  }

  // vuốt: ngang dời theo từng ô, xuống thả, chạm xoay
  let p0 = null
  cv.addEventListener('pointerdown', e => { p0 = { x: e.clientX, y: e.clientY, moved: 0 }; cv.setPointerCapture(e.pointerId) })
  cv.addEventListener('pointermove', e => {
    if (!p0) return
    const steps = Math.trunc((e.clientX - p0.x) / cell) - p0.moved
    for (let i = 0; i < Math.abs(steps); i++) move(Math.sign(steps))
    p0.moved += steps; draw()
  })
  cv.addEventListener('pointerup', e => {
    if (!p0) return
    const dx = e.clientX - p0.x, dy = e.clientY - p0.y
    if (dy > cell * 2 && dy > Math.abs(dx)) drop()
    else if (Math.hypot(dx, dy) < 8) rotate()
    p0 = null; draw()
  })
  s.dlg.addEventListener('keydown', e => {
    const act = { ArrowLeft: () => move(-1), ArrowRight: () => move(1), ArrowUp: rotate, ArrowDown: () => fall(), ' ': drop }[e.key]
    if (!act) return
    // Trước đây chỉ chạy khi e.target === cv, mà canvas lại không được focus lúc mở trò,
    // nên phải bấm chuột vào vali rồi phím mũi tên mới ăn. Giờ nhận phím ở bất cứ đâu trong hộp.
    // Riêng phím cách thì nhường lại khi đang đứng trên một cái nút, để nút vẫn bấm được như thường.
    if (e.key === ' ' && e.target.closest?.('button')) return
    e.preventDefault(); act(); draw()
  })
  cv.tabIndex = 0

  reset(); draw()
  // Focus thẳng vào vali để chơi được bằng bàn phím ngay, khỏi phải bấm chuột một phát trước.
  cv.focus({ preventScroll: true })
  timer = setInterval(() => { fall(); draw() }, 650)
  return s.done
}

// ---------- Đừng tắt đèn ----------
function den(f) {
  const NEED = 5
  let t, on = true, saved = 0
  const s = shell('Đừng tắt đèn!', f('Kể chuyện ma xong ai cũng sợ, mà đèn cứ chập chờn. Chạm bật lại ngay để giữ bình yên cho cả phòng!'), () => clearTimeout(t))
  const room = h('div', { class: 'phong' })
  const lamp = h('button', { class: 'den', type: 'button', 'aria-label': 'Bật đèn', onclick: tap })
  const stat = h('p', { class: 'choi-dem', 'aria-live': 'polite' })
  const say = h('p', { class: 'den-noi', 'aria-live': 'polite' }, 'Đèn đang sáng…')
  room.append(lamp, say)
  s.body.replaceChildren(stat, room)
  const scream = ['Á á á! Ai tắt đèn vậy?', 'Có cái gì sau rèm kìa!', 'Đừng kể nữa mà!', 'Bật đèn lên lẹ!']
  const show = () => {
    stat.textContent = `Đã cứu cả phòng: ${saved}/${NEED} lần`
    room.classList.toggle('toi', !on); lamp.setAttribute('aria-pressed', String(on))
  }
  const schedule = () => { t = setTimeout(() => { on = false; say.textContent = scream[saved % scream.length]; navigator.vibrate?.(30); show() }, 700 + Math.random() * 1300) }
  function tap() {
    if (on) { say.textContent = 'Đèn còn sáng mà, chờ nó tắt đã!'; return }
    on = true; saved++
    say.textContent = 'Phù… sáng lại rồi.'
    show()
    if (saved >= NEED) { clearTimeout(t); win(s, 'Phù… giữ được đèn rồi!'); return }
    schedule()
  }
  show(); schedule(); lamp.focus()
  return s.done
}

// ---------- Cứu điểm model (mô phỏng cho vui, không phải điểm thật) ----------
function model(f) {
  const ROUNDS = [
    ['Đọc tài liệu tìm hướng mới', 'Soát lại dữ liệu', 'Đổi mô hình khác'],
    ['Cải thiện từng chút một', 'Chia lại tập kiểm tra', 'Chạy thêm thử nghiệm'],
    ['Cả nhóm ngồi gỡ lỗi', 'Ghép các mô hình lại', 'Chạy lại lần cuối'],
  ]
  const TARGET = 0.6
  let score = 0.42, round = 0
  const s = shell('Cứu điểm model', f('Điểm của nhóm đang thấp. Chọn cách gỡ lại qua ba lượt! (Điểm mô phỏng cho vui, không phải điểm thật.)'))
  const bar = h('span')
  const ask = msg => {
    const opts = ROUNDS[round].map(o => h('button', { class: 'choi-chon', type: 'button', onclick: () => pick() }, o))
    s.body.replaceChildren(
      h('p', { class: 'choi-dem' }, `Lượt ${round + 1}/${ROUNDS.length} · Điểm: ${score.toFixed(2)} / mục tiêu ${TARGET.toFixed(2)}`),
      h('div', { class: 'thanh-diem' }, bar),
      ...(msg ? [h('p', { class: 'choi-dung', role: 'status' }, msg)] : []),
      h('div', { class: 'choi-ds' }, ...opts))
    bar.style.width = `${score / 0.8 * 100}%`
    opts[0].focus()
  }
  function pick() {
    const gain = round === ROUNDS.length - 1 ? Math.max(0.05, TARGET + 0.02 - score) : 0.05 + Math.random() * 0.04
    score += gain; round++
    if (round === ROUNDS.length) { win(s, `Điểm lên ${score.toFixed(2)}, vượt mục tiêu rồi!`); return }
    ask(`+${gain.toFixed(2)}! Có tiến bộ rồi.`)
  }
  ask()
  return s.done
}

// Thẻ chương giữa các năm và trước trang cuối: tiêu đề, vài câu, một nút đi tiếp.
export function interlude(title, lines, label, img, wide = false) {
  const dlg = h('dialog', { class: 'choi chuong', 'aria-labelledby': 'chuong-ten' })
  const go = h('button', { class: 'nut', type: 'button' }, label)
  // img: hình chibi Nhơn trang trí, trình đọc màn hình bỏ qua.
  // Mọi ảnh trong /nv/ đều 560×560; khai kích thước để chữ bên dưới không bị đẩy khi ảnh tải xong.
  if (img) dlg.append(h('img', wide
    ? { class: 'doc-anh', src: img, alt: '' }
    : { class: 'chuong-nv', src: img, alt: '', width: 560, height: 560 }))
  dlg.append(h('h2', { id: 'chuong-ten', class: 'choi-ten' }, title), ...lines.map(l => h('p', { class: 'chuong-cau' }, l)), go)
  document.body.append(dlg)
  dlg.showModal(); go.focus()
  return new Promise(res => {
    const end = () => { dismissDialog(dlg); res() }
    go.onclick = end
    dlg.addEventListener('cancel', e => { e.preventDefault(); end() })
  })
}

// Thẻ đọc trang kỷ niệm vừa nhặt: chữ to, đọc trên điện thoại dễ hơn chữ in trên trang sổ 3D.
export function readPage(label, title, text, caption, button = 'Kẹp vào sổ', img = null, memory = null) {
  const dlg = h('dialog', { class: `choi chuong doc-trang${memory ? ' memory-page' : ''}`, 'aria-labelledby': 'doc-ten' })
  const go = h('button', { class: 'nut', type: 'button' }, button)
  if (memory) {
    const number = String(memory.index).padStart(2, '0')
    const heading = h('h2', { id: 'doc-ten', class: 'choi-ten', tabindex: '-1' }, title)
    const visual = h('figure', { class: `memory-page-visual ${img ? 'is-photo' : memory.preview ? 'is-preview' : 'is-object'}` },
      h('img', { src: img || memory.preview || `/art/vat/${memory.item}.png`, alt: img ? `Hình minh họa: ${title}` : '' }),
      !img && h('span', { class: 'memory-page-cover', 'aria-hidden': 'true' }, `Kỷ vật ${number}`),
      h('figcaption', null, img ? 'Một tấm hình của ngày ấy' : 'Một kỷ vật của ngày ấy'))
    const copy = h('div', { class: 'memory-page-copy' },
      h('p', { class: 'memory-page-folio' }, `${memory.chapter} · ${number} / ${memory.total}`),
      heading,
      text && h('p', { class: 'doc-than' }, text),
      caption && h('p', { class: 'chuong-cau' }, caption),
      go)
    dlg.append(visual, copy)
    document.body.append(dlg)
    dlg.showModal(); heading.focus({ preventScroll: true })
  } else {
    dlg.append(...[img && h('img', { class: 'doc-anh', src: img, alt: `Hình minh hoạ: ${title}` }), h('p', { class: 'doc-nhan' }, label), h('h2', { id: 'doc-ten', class: 'choi-ten' }, title), text && h('p', { class: 'doc-than' }, text), caption && h('p', { class: 'chuong-cau' }, caption), go].filter(Boolean))
    document.body.append(dlg)
    dlg.showModal(); go.focus()
  }
  return new Promise(res => {
    const end = () => { dismissDialog(dlg); res() }
    go.onclick = end
    dlg.addEventListener('cancel', e => { e.preventDefault(); end() })
  })
}
