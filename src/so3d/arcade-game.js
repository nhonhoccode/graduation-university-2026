import { h } from '../ui/dom.js'

const ROUND_MS = 30_000
const BEST_KEY = 'duan-bat-sao-best-v1'
let gameNumber = 0

function savedBest() {
  try {
    return Math.max(0, Number.parseInt(localStorage.getItem(BEST_KEY), 10) || 0)
  } catch {
    return 0
  }
}

function saveBest(value) {
  try { localStorage.setItem(BEST_KEY, String(value)) } catch { /* Bộ nhớ có thể bị chặn. */ }
}

export function createArcadeGame() {
  const id = ++gameNumber
  const scoreValue = h('output', { class: 'arcade-game-value', 'aria-live': 'off' }, '0')
  const comboValue = h('output', { class: 'arcade-game-value', 'aria-live': 'off' }, '0×')
  const timeValue = h('output', { class: 'arcade-game-value', 'aria-live': 'off' }, '30')
  const bestValue = h('output', { class: 'arcade-game-best-value', 'aria-live': 'off' }, String(savedBest()))
  const message = h('p', { class: 'arcade-game-message', role: 'status', 'aria-live': 'polite' }, 'Sẵn sàng chưa? Bắt sao vàng và tránh bom đỏ nhé.')
  const result = h('p', { class: 'arcade-game-result', hidden: true })
  const control = h('button', { class: 'arcade-game-control', type: 'button' }, 'Bắt đầu chơi')
  const cells = Array.from({ length: 9 }, (_, index) => {
    const key = h('span', { class: 'arcade-game-key', 'aria-hidden': 'true' }, String(index + 1))
    const token = h('span', { class: 'arcade-game-token', 'aria-hidden': 'true' })
    const cell = h('button', {
      class: 'arcade-game-cell', type: 'button',
      'aria-label': `Ô ${index + 1}, trống`, 'aria-keyshortcuts': String(index + 1),
    }, key, token)
    cell.addEventListener('click', () => activate(index))
    return cell
  })

  const summary = h('summary', { class: 'arcade-game-summary' },
    h('span', { class: 'arcade-game-summary-icon', 'aria-hidden': 'true' }, '★'),
    h('span', { class: 'arcade-game-summary-copy' },
      h('strong', null, 'Bắt sao!'),
      h('small', null, 'Trò phản xạ 30 giây · bắt sao, né bom, phá kỷ lục')),
    h('span', { class: 'arcade-game-chevron', 'aria-hidden': 'true' }, '⌄'))

  const element = h('details', { class: 'arcade-game' },
    summary,
    h('div', { class: 'arcade-game-body' },
      h('div', { class: 'arcade-game-heading' },
        h('div', null,
          h('p', { class: 'arcade-game-eyebrow' }, 'MINI ARCADE / 30 GIÂY'),
          h('h2', { id: `arcade-game-title-${id}`, tabindex: -1 }, 'BẮT SAO!')),
        h('p', { class: 'arcade-game-best' }, 'Kỷ lục ', bestValue)),
      h('p', { class: 'arcade-game-instructions' },
        'Chạm sao vàng để ghi điểm và nối combo. Bom đỏ trừ 15 điểm. Chạm ô trống hoặc để sao biến mất sẽ mất combo. Dùng phím 1–9 nếu chơi bằng bàn phím.'),
      h('div', { class: 'arcade-game-console' },
        h('div', { class: 'arcade-game-stats' },
          h('div', { class: 'arcade-game-stat' }, h('span', null, 'ĐIỂM'), scoreValue),
          h('div', { class: 'arcade-game-stat' }, h('span', null, 'COMBO'), comboValue),
          h('div', { class: 'arcade-game-stat arcade-game-timer' }, h('span', null, 'GIÂY'), timeValue)),
        control,
        h('div', { class: 'arcade-game-board', role: 'group', 'aria-label': 'Bàn chơi chín ô, từ trái sang phải và từ trên xuống dưới' }, ...cells),
        h('div', { class: 'arcade-game-bottom' }, message, result)),
      h('p', { class: 'arcade-game-footnote' }, 'Một lượt chỉ 30 giây. Chơi lại bao nhiêu lần cũng được.')))

  let phase = 'idle'
  let score = 0
  let combo = 0
  let best = savedBest()
  let remainingMs = ROUND_MS
  let target = null
  let lastCell = -1
  let spawnCount = 0
  let nextSpawnAt = 0
  let lastTick = 0
  let frame = 0
  let dialog = null

  function updateStats() {
    scoreValue.textContent = String(score)
    comboValue.textContent = `${combo}×`
    timeValue.textContent = String(Math.ceil(remainingMs / 1000)).padStart(2, '0')
    timeValue.parentElement.classList.toggle('is-urgent', remainingMs <= 5_000 && phase === 'running')
  }

  function clearTarget() {
    if (!target) return
    const cell = cells[target.index]
    cell.classList.remove('is-star', 'is-bomb')
    cell.querySelector('.arcade-game-token').textContent = ''
    cell.setAttribute('aria-label', `Ô ${target.index + 1}, trống`)
    target = null
  }

  function spawnTarget(now) {
    let index = Math.floor(Math.random() * 9)
    if (index === lastCell) index = (index + 1 + Math.floor(Math.random() * 8)) % 9
    const kind = spawnCount > 1 && Math.random() < 0.19 ? 'bomb' : 'star'
    const elapsed = ROUND_MS - remainingMs
    const lifetime = Math.max(610, 1_100 - Math.round(elapsed / ROUND_MS * 490))
    target = { index, kind, expiresAt: now + lifetime }
    lastCell = index
    spawnCount++
    const cell = cells[index]
    cell.classList.add(kind === 'star' ? 'is-star' : 'is-bomb')
    cell.querySelector('.arcade-game-token').textContent = kind === 'star' ? '★' : ''
    cell.setAttribute('aria-label', kind === 'star'
      ? `Ô ${index + 1}, sao vàng, bấm để ghi điểm`
      : `Ô ${index + 1}, bom đỏ, tránh bấm`)
  }

  function flash(cell, style) {
    cell.classList.remove('was-hit', 'was-bomb', 'was-miss')
    void cell.offsetWidth
    cell.classList.add(style)
    setTimeout(() => cell.classList.remove(style), 260)
  }

  function activate(index) {
    if (phase !== 'running') return
    const cell = cells[index]
    if (target?.index === index) {
      if (target.kind === 'star') {
        const points = 10 + Math.min(combo, 5) * 2
        score += points
        combo++
        flash(cell, 'was-hit')
        message.textContent = `+${points} điểm! Combo ${combo}×.`
      } else {
        score = Math.max(0, score - 15)
        combo = 0
        flash(cell, 'was-bomb')
        message.textContent = 'Úi, bom đỏ! Trừ 15 điểm và mất combo.'
      }
      clearTarget()
      nextSpawnAt = performance.now() + 110
    } else {
      combo = 0
      flash(cell, 'was-miss')
      message.textContent = 'Ô trống rồi! Combo về 0.'
    }
    updateStats()
  }

  function finish() {
    phase = 'over'
    remainingMs = 0
    cancelAnimationFrame(frame)
    clearTarget()
    const newBest = score > best
    if (newBest) {
      best = score
      bestValue.textContent = String(best)
      saveBest(best)
    }
    updateStats()
    control.textContent = 'Chơi lại'
    message.textContent = 'Hết giờ!'
    result.hidden = false
    result.textContent = newBest
      ? `Bạn được ${score} điểm — kỷ lục mới!`
      : `Bạn được ${score} điểm. Kỷ lục đang là ${best} điểm; thử phá kỷ lục nhé!`
  }

  function tick(now) {
    if (phase !== 'running') return
    remainingMs = Math.max(0, remainingMs - Math.max(0, now - lastTick))
    lastTick = now
    if (remainingMs === 0) { finish(); return }
    if (target && now >= target.expiresAt) {
      if (target.kind === 'star' && combo > 0) {
        combo = 0
        message.textContent = 'Sao vụt mất! Combo về 0.'
      }
      clearTarget()
      nextSpawnAt = now + 140
    }
    if (!target && now >= nextSpawnAt) spawnTarget(now)
    updateStats()
    frame = requestAnimationFrame(tick)
  }

  function pause(reason = 'manual') {
    if (phase !== 'running') return
    const now = performance.now()
    remainingMs = Math.max(0, remainingMs - Math.max(0, now - lastTick))
    cancelAnimationFrame(frame)
    if (remainingMs === 0) { finish(); return }
    clearTarget()
    phase = 'paused'
    control.textContent = 'Tiếp tục chơi'
    message.textContent = reason === 'manual'
      ? 'Đã tạm dừng. Bấm Tiếp tục chơi khi sẵn sàng.'
      : 'Trò chơi tự tạm dừng. Mở lại và bấm Tiếp tục chơi nhé.'
    updateStats()
  }

  function resume() {
    if (phase !== 'paused' || document.hidden) return
    phase = 'running'
    lastTick = performance.now()
    nextSpawnAt = lastTick + 120
    control.textContent = 'Tạm dừng'
    message.textContent = 'Tiếp tục nào! Bắt sao vàng, né bom đỏ.'
    updateStats()
    frame = requestAnimationFrame(tick)
  }

  function start() {
    if (phase === 'running') { pause(); return }
    if (phase === 'paused') { resume(); return }
    if (document.hidden) return
    score = 0
    combo = 0
    remainingMs = ROUND_MS
    spawnCount = 0
    lastCell = -1
    clearTarget()
    result.hidden = true
    phase = 'running'
    control.textContent = 'Tạm dừng'
    message.textContent = 'Bắt đầu! Bắt sao vàng, né bom đỏ.'
    lastTick = performance.now()
    spawnTarget(lastTick)
    updateStats()
    frame = requestAnimationFrame(tick)
  }

  function bindDialog() {
    const closest = element.closest('dialog')
    if (closest && closest !== dialog) {
      dialog = closest
      dialog.addEventListener('close', () => pause('hidden'))
    }
  }

  function open() {
    bindDialog()
    element.open = true
    requestAnimationFrame(() => {
      element.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      control.focus({ preventScroll: true })
    })
  }

  control.addEventListener('click', start)
  element.addEventListener('toggle', () => {
    if (!element.open) pause('hidden')
    else bindDialog()
  })
  element.addEventListener('keydown', event => {
    if (phase !== 'running' || !element.open || event.altKey || event.ctrlKey || event.metaKey) return
    if (!/^[1-9]$/.test(event.key)) return
    if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return
    event.preventDefault()
    activate(Number(event.key) - 1)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause('hidden')
  })

  return { element, open, pause }
}
