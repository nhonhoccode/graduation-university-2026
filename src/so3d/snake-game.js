import { h } from '../ui/dom.js'

const SIZE = 15
const CELL = 30
const BEST_KEY = 'duan-ran-san-moi-best-v1'
const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

let gameCount = 0

function savedBest() {
  try { return Math.max(0, Number.parseInt(localStorage.getItem(BEST_KEY), 10) || 0) }
  catch { return 0 }
}

function saveBest(value) {
  try { localStorage.setItem(BEST_KEY, String(value)) }
  catch { /* Trò chơi vẫn chạy khi trình duyệt chặn bộ nhớ. */ }
}

export function createSnakeGame() {
  const id = ++gameCount
  const scoreValue = h('output', { class: 'snake-game-value', 'aria-live': 'off' }, '0')
  const bestValue = h('output', { class: 'snake-game-value', 'aria-live': 'off' }, String(savedBest()))
  const levelValue = h('output', { class: 'snake-game-value', 'aria-live': 'off' }, '1')
  const message = h('p', { class: 'snake-game-message', role: 'status', 'aria-live': 'polite' }, 'Ăn mồi, tránh tường và đừng cắn vào đuôi mình!')
  const control = h('button', { class: 'snake-game-control', type: 'button' }, 'Bắt đầu chơi')
  const canvas = h('canvas', {
    class: 'snake-game-canvas', width: SIZE * CELL, height: SIZE * CELL,
    tabindex: '0', role: 'img',
    'aria-label': 'Bàn chơi Rắn săn mồi 15 nhân 15. Dùng phím mũi tên, W A S D, vuốt hoặc bốn nút điều hướng.',
  })
  const overlayTitle = h('strong', { class: 'snake-game-overlay-title' }, 'RẮN SĂN MỒI')
  const overlayText = h('span', { class: 'snake-game-overlay-text' }, 'Chạm để bắt đầu chơi.')
  const overlay = h('button', { class: 'snake-game-overlay', type: 'button' }, overlayTitle, overlayText)

  const directions = [
    ['up', '↑', 'Lên'], ['left', '←', 'Trái'],
    ['down', '↓', 'Xuống'], ['right', '→', 'Phải'],
  ]
  const directionButtons = directions.map(([direction, symbol, label]) => {
    const button = h('button', {
      class: `snake-game-direction is-${direction}`,
      type: 'button', 'aria-label': `Rẽ ${label.toLowerCase()}`,
    }, symbol)
    button.addEventListener('click', () => turn(direction))
    return button
  })

  const element = h('section', { class: 'snake-game', 'aria-labelledby': `snake-game-title-${id}` },
    h('div', { class: 'snake-game-heading' },
      h('div', null,
        h('p', { class: 'snake-game-eyebrow' }, 'MINI ARCADE / SINH TỒN'),
        h('h2', { id: `snake-game-title-${id}` }, 'RẮN SĂN MỒI')),
      h('span', { class: 'snake-game-badge' }, 'VÔ HẠN LƯỢT')),
    h('p', { class: 'snake-game-instructions' },
      'Ăn táo đỏ để dài ra. Sao vàng hiếm được 3 điểm. Càng nhiều điểm, rắn càng nhanh. Vuốt trên bàn chơi, dùng các nút bên dưới hoặc phím mũi tên / W A S D.'),
    h('div', { class: 'snake-game-console' },
      h('div', { class: 'snake-game-stats' },
        h('div', { class: 'snake-game-stat' }, h('span', null, 'ĐIỂM'), scoreValue),
        h('div', { class: 'snake-game-stat' }, h('span', null, 'KỶ LỤC'), bestValue),
        h('div', { class: 'snake-game-stat' }, h('span', null, 'CẤP'), levelValue)),
      h('div', { class: 'snake-game-board' }, canvas, overlay),
      h('div', { class: 'snake-game-footer' },
        h('div', { class: 'snake-game-pad', role: 'group', 'aria-label': 'Điều khiển hướng di chuyển' }, ...directionButtons),
        h('div', { class: 'snake-game-actions' }, message, control))),
    h('p', { class: 'snake-game-footnote' }, 'Mỗi lượt chơi đến khi rắn đụng tường hoặc đụng chính mình.'))

  const context = canvas.getContext('2d')
  let phase = 'idle'
  let snake = []
  let direction = DIRECTIONS.right
  let nextDirection = direction
  let food = null
  let score = 0
  let best = savedBest()
  let recordAtStart = best
  let timer = 0
  let pointerStart = null
  let dialog = null

  function level() { return Math.min(8, 1 + Math.floor(score / 5)) }
  function delay() { return Math.max(95, 235 - (level() - 1) * 20) }

  function updateStats() {
    scoreValue.textContent = String(score)
    bestValue.textContent = String(best)
    levelValue.textContent = String(level())
  }

  function showOverlay(title, detail) {
    overlayTitle.textContent = title
    overlayText.textContent = detail
    overlay.hidden = false
  }

  function cell(x, y, color, inset = 2) {
    context.fillStyle = color
    context.fillRect(x * CELL + inset, y * CELL + inset, CELL - inset * 2, CELL - inset * 2)
  }

  function draw() {
    if (!context) return
    context.fillStyle = '#10315d'
    context.fillRect(0, 0, canvas.width, canvas.height)
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        if ((x + y) % 2 === 0) cell(x, y, '#173a69', 0)
      }
    }

    if (food) {
      const cx = food.x * CELL + CELL / 2
      const cy = food.y * CELL + CELL / 2
      if (food.golden) {
        context.fillStyle = '#ffc948'
        context.beginPath()
        for (let i = 0; i < 10; i++) {
          const angle = -Math.PI / 2 + i * Math.PI / 5
          const radius = i % 2 === 0 ? 12 : 5.4
          const x = cx + Math.cos(angle) * radius
          const y = cy + Math.sin(angle) * radius
          if (i === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.closePath()
        context.fill()
      } else {
        context.fillStyle = '#f4716d'
        context.beginPath()
        context.arc(cx, cy + 2, 10.5, 0, Math.PI * 2)
        context.fill()
        context.fillStyle = '#a8df88'
        context.fillRect(cx + 1, cy - 13, 7, 4)
      }
    }

    snake.forEach((part, index) => {
      cell(part.x, part.y, index === 0 ? '#f8db78' : index % 2 ? '#7bd8ae' : '#5ec69f', index === 0 ? 1 : 2)
      if (index === 0) {
        context.fillStyle = '#15345d'
        const x = part.x * CELL
        const y = part.y * CELL
        if (direction.x !== 0) {
          const eyeX = x + (direction.x > 0 ? 21 : 6)
          context.fillRect(eyeX, y + 6, 4, 4)
          context.fillRect(eyeX, y + 20, 4, 4)
        } else {
          const eyeY = y + (direction.y > 0 ? 21 : 6)
          context.fillRect(x + 6, eyeY, 4, 4)
          context.fillRect(x + 20, eyeY, 4, 4)
        }
      }
    })
  }

  function spawnFood() {
    const occupied = new Set(snake.map(part => part.y * SIZE + part.x))
    const free = []
    for (let index = 0; index < SIZE * SIZE; index++) {
      if (!occupied.has(index)) free.push(index)
    }
    if (!free.length) { food = null; return false }
    const position = free[Math.floor(Math.random() * free.length)]
    food = { x: position % SIZE, y: Math.floor(position / SIZE), golden: score > 0 && Math.random() < 0.18 }
    return true
  }

  function finish(won = false) {
    clearTimeout(timer)
    phase = 'over'
    control.textContent = 'Chơi lại'
    showOverlay(won ? 'XUẤT SẮC!' : 'HẾT LƯỢT!', won ? 'Bạn đã lấp đầy cả bàn cờ. Chạm để chơi lại.' : `${score} điểm · Chạm để chơi lại.`)
    message.textContent = won
      ? `Quá đỉnh! Bạn đạt ${score} điểm.`
      : score > recordAtStart ? `Kỷ lục mới: ${score} điểm!` : `Bạn được ${score} điểm. Thử lại để vượt kỷ lục nhé!`
  }

  function step() {
    if (phase !== 'running') return
    direction = nextDirection
    const head = { x: snake[0].x + direction.x, y: snake[0].y + direction.y }
    const eating = food && head.x === food.x && head.y === food.y
    const body = eating ? snake : snake.slice(0, -1)
    if (head.x < 0 || head.x >= SIZE || head.y < 0 || head.y >= SIZE ||
      body.some(part => part.x === head.x && part.y === head.y)) {
      finish()
      return
    }

    snake.unshift(head)
    if (eating) {
      const points = food.golden ? 3 : 1
      score += points
      if (score > best) { best = score; saveBest(best) }
      if (!spawnFood()) { updateStats(); draw(); finish(true); return }
      message.textContent = points === 3 ? 'Sao vàng! +3 điểm.' : 'Ăn táo! +1 điểm.'
      updateStats()
    } else {
      snake.pop()
    }
    draw()
    timer = setTimeout(step, delay())
  }

  function turn(name) {
    if (phase !== 'running') return
    const candidate = DIRECTIONS[name]
    if (!candidate || (candidate.x === -direction.x && candidate.y === -direction.y)) return
    // Chỉ nhận một lần rẽ trong mỗi nhịp để hai lần bấm nhanh không tạo cú quay đầu 180°.
    if (nextDirection !== direction) return
    nextDirection = candidate
  }

  function pause(reason = 'manual') {
    if (phase !== 'running') return
    clearTimeout(timer)
    phase = 'paused'
    control.textContent = 'Tiếp tục chơi'
    showOverlay('TẠM DỪNG', reason === 'manual' ? 'Chạm để tiếp tục khi sẵn sàng.' : 'Chạm để tiếp tục chơi.')
    message.textContent = reason === 'manual'
      ? 'Đã tạm dừng. Rắn sẽ đứng yên cho đến khi bạn tiếp tục.'
      : 'Trò chơi đã tạm dừng vì bạn rời màn hình.'
  }

  function resume() {
    if (phase !== 'paused' || document.hidden) return
    phase = 'running'
    overlay.hidden = true
    control.textContent = 'Tạm dừng'
    message.textContent = 'Tiếp tục nào! Ăn mồi và tránh va chạm.'
    timer = setTimeout(step, delay())
  }

  function start() {
    if (phase === 'running') { pause(); return }
    if (phase === 'paused') { resume(); return }
    if (document.hidden) return
    bindDialog()
    snake = [{ x: 3, y: 7 }, { x: 2, y: 7 }, { x: 1, y: 7 }]
    direction = DIRECTIONS.right
    nextDirection = direction
    score = 0
    recordAtStart = best
    spawnFood()
    phase = 'running'
    overlay.hidden = true
    control.textContent = 'Tạm dừng'
    message.textContent = 'Rắn đã chạy! Vuốt, bấm nút hoặc dùng phím để rẽ.'
    updateStats()
    draw()
    timer = setTimeout(step, 500)
  }

  function bindDialog() {
    const closest = element.closest('dialog')
    if (closest && closest !== dialog) {
      dialog = closest
      dialog.addEventListener('close', () => pause('hidden'))
    }
  }

  control.addEventListener('click', start)
  overlay.addEventListener('click', start)
  element.addEventListener('keydown', event => {
    if (phase !== 'running' || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
    const key = event.key.toLowerCase()
    const name = {
      arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down',
      arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
    }[key]
    if (!name) return
    event.preventDefault()
    turn(name)
  })
  canvas.addEventListener('pointerdown', event => {
    pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId }
    canvas.setPointerCapture?.(event.pointerId)
  })
  canvas.addEventListener('pointerup', event => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return
    const dx = event.clientX - pointerStart.x
    const dy = event.clientY - pointerStart.y
    pointerStart = null
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  })
  canvas.addEventListener('pointercancel', () => { pointerStart = null })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause('hidden') })

  snake = [{ x: 3, y: 7 }, { x: 2, y: 7 }, { x: 1, y: 7 }]
  spawnFood()
  draw()
  return { element, pause }
}
