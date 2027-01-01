import Phaser from 'phaser'
import { WalkScene } from './scene.js'
import { pathBeside } from './path.js'
import world from './world.js'

// Canvas nội bộ làm tròn lên để không hở mép, phần thừa dưới 1 pixel game bị .lop-game cắt.
const measure = parent => {
  const { clientWidth: w, clientHeight: h } = parent
  const zoom = Math.min(Math.max(Math.floor(Math.min(w, h) / 120), 2), 4)
  return { zoom, width: Math.ceil(w / zoom), height: Math.ceil(h / zoom) }
}

export function startGame(parent, { guest, progress, ui }) {
  return new Promise((resolve, reject) => {
    const { zoom, width, height } = measure(parent)
    let observer

    const destroy = () => {
      observer?.disconnect()
      scene.save()
      if (import.meta.env.DEV) delete window.__game
      game.destroy(true)
    }
    const onError = err => {
      game.destroy(true)
      reject(err)
    }
    const onReady = () => {
      observer = new ResizeObserver(() => {
        if (!parent.clientWidth || !parent.clientHeight) return
        const next = measure(parent)
        if (next.zoom === game.scale.zoom && next.width === game.scale.width && next.height === game.scale.height) return
        game.scale.setZoom(next.zoom)
        game.scale.resize(next.width, next.height)
      })
      observer.observe(parent)
      if (import.meta.env.DEV) exposeForTests(game, scene)
      resolve({ destroy })
    }

    const scene = new WalkScene({ guest, progress, ui, onReady, onError })
    const game = new Phaser.Game({
      type: Phaser.WEBGL,
      parent,
      width,
      height,
      backgroundColor: '#141C2E',
      banner: false,
      autoFocus: false, // Zalo, Messenger nhúng trang trong iframe, đừng giật focus khỏi HTML
      audio: { noAudio: true },
      render: { pixelArt: true },
      scale: { mode: Phaser.Scale.NONE, zoom },
      loader: { timeout: 20000 },
      input: {
        // capture phải tắt: chặn touch thì mất click, hộp thoại "chạm vào đâu cũng sang câu" chết, pinch zoom cũng chết.
        touch: { capture: false },
        mouse: { preventDefaultDown: false, preventDefaultUp: false, preventDefaultMove: false },
        windowEvents: false, // không nghe trên window nên chạm vào HTML không tới được game
      },
      scene,
    })
  })
}

function exposeForTests(game, scene) {
  window.__game = {
    teleport(name) {
      const spot = world.spots[name]
      scene.setPath([], null)
      scene.next = scene.grid.blocked(spot.x, spot.y) ? pathBeside(scene.grid, spot, spot).at(-1) : spot
      scene.stepT = 1
    },
    state: () => ({
      x: scene.tile.x,
      y: scene.tile.y,
      px: scene.hero.x,
      py: scene.hero.y,
      dir: scene.dir,
      frame: scene.hero.frame.name,
      moving: Boolean(scene.next),
      locked: scene.locked,
      zone: scene.zone.id,
      tint: scene.tint,
      found: [...scene.found],
      letter: scene.letter,
      door: world.hallDoor.isOpen,
      pickups: scene.pickups.size,
      flying: scene.children.list.filter(o => o.frame?.name?.startsWith('trang-bay')).length,
      npcs: scene.npcs.size,
      zoom: game.scale.zoom,
      width: game.scale.width,
      height: game.scale.height,
      scrollX: scene.cameras.main.scrollX,
      scrollY: scene.cameras.main.scrollY,
    }),
  }
}
