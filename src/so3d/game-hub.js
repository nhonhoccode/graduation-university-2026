import { h } from '../ui/dom.js'
import { createArcadeGame } from './arcade-game.js'
import { createSnakeGame } from './snake-game.js'
import { createMemoryGame } from './memory-game.js'

let hubNumber = 0

export function createGameHub() {
  const id = ++hubNumber
  const star = createArcadeGame()
  // Bắt sao vốn là một <details> riêng. Trong arcade, thanh chọn trò thay phần tóm tắt đó.
  star.element.open = true
  const modes = [
    { name: 'Rắn săn mồi', type: 'Điều khiển', icon: '▰', game: createSnakeGame() },
    { name: 'Bắt sao', type: 'Phản xạ', icon: '★', game: star },
    { name: 'Lật cặp', type: 'Trí nhớ', icon: '◆', game: createMemoryGame() },
  ]
  let active = 0
  const panels = modes.map((mode, index) =>
    h('section', {
      class: 'game-hub-panel', id: `game-hub-panel-${id}-${index}`,
      'aria-label': `Trò ${mode.name}`, hidden: index !== active,
    }, mode.game.element))
  const buttons = modes.map((mode, index) => {
    const button = h('button', {
      class: 'game-hub-mode', type: 'button',
      'aria-pressed': index === active ? 'true' : 'false',
      'aria-controls': panels[index].id,
    },
    h('span', { class: 'game-hub-mode-icon', 'aria-hidden': 'true' }, mode.icon),
    h('strong', null, mode.name),
    h('small', null, mode.type))
    button.addEventListener('click', () => select(index))
    return button
  })
  const element = h('section', { class: 'game-hub', 'aria-labelledby': `game-hub-title-${id}` },
    h('div', { class: 'game-hub-head' },
      h('p', { class: 'game-hub-kicker' }, 'MINI ARCADE · 3 TRÒ'),
      h('h2', { id: `game-hub-title-${id}` }, 'Chơi gì hôm nay?'),
      h('p', { class: 'game-hub-intro' }, 'Ba kiểu chơi khác nhau. Chọn một trò, thử vượt kỷ lục rồi đổi trò bất cứ lúc nào.')),
    h('div', { class: 'game-hub-modes', role: 'group', 'aria-label': 'Chọn trò chơi' }, ...buttons),
    ...panels)

  function select(index) {
    if (index === active) return
    modes[active].game.pause?.('hidden')
    panels[active].hidden = true
    buttons[active].setAttribute('aria-pressed', 'false')
    active = index
    panels[active].hidden = false
    buttons[active].setAttribute('aria-pressed', 'true')
  }

  function open() {
    requestAnimationFrame(() => {
      element.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
      buttons[active].focus({ preventScroll: true })
    })
  }

  function pause() { modes[active].game.pause?.('hidden') }

  return { element, open, pause }
}
