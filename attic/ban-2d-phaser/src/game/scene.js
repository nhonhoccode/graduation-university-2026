import Phaser from 'phaser'
import { ending, site, zones as story } from '../content/story.js'
import { saveProgress } from '../progress.js'
import { reducedMotion } from '../ui/dom.js'
import { findPath, pathBeside, pathToward } from './path.js'
import data from './tiles.json'
import world from './world.js'

const { tileSize: T, hallDoor, spots } = world
const GATE = 8 // đủ từng này trang thì cửa hội trường mở
const STEP_MS = 200 // 5 ô/giây
const WALK_MS = 100
const WALK = [1, 0, 2, 0]
const TINT_STEPS = 4
const TINT_MS = 1200
const SHADOW_ALPHA = 0.22
const FLY_MS = 1500
const BOB_MS = 500
const DEPTH = { ground: -2, shadow: -1, above: 9000, fly: 9500, tint: 10000 }

const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' }
const GUEST_SPOTS = ['ghe-da', 'quan-tra', 'ky-tuc', 'thu-vien', 'loi-cau']
// Đồ treo trên cao, người đi dưới nó ở hàng nào cũng phải bị che.
const OVERHEAD = new Set(['day-dien', 'quat-tran'])
const CASTS_SHADOW = /^(cay-|cot-co|bot-bao-ve|du-lon)/

const memories = story.flatMap((zone, index) => zone.memories.map(memory => ({ memory, index })))
const px = x => (x + 0.5) * T
const py = y => (y + 1) * T
const zoneAt = y => world.zones.find(z => y >= z.y0 && y < z.y1)
const key = (x, y) => y * world.width + x
const dirBetween = (a, b) => (b.x > a.x ? 'right' : b.x < a.x ? 'left' : b.y > a.y ? 'down' : 'up')
const walkFrames = base => Object.fromEntries(Object.keys(DIRS).map(d => [d, [0, 1, 2].map(n => `${base}-${d}-${n}`)]))
const blend = (a, b, t) => [16, 8, 0].reduce((c, s) => c | Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s, 0)
const onDoor = ({ x, y }) => x >= hallDoor.x && x < hallDoor.x + hallDoor.w && y >= hallDoor.y && y < hallDoor.y + hallDoor.h
const yearOf = zone => story.findIndex(z => z.id === zone.id) // -1 là hội trường

export class WalkScene extends Phaser.Scene {
  constructor({ guest, progress, ui, onReady, onError }) {
    super('walk')
    Object.assign(this, { guest, ui, onReady, onError })
    this.fresh = progress.x == null && !progress.found.length
    this.intro = this.fresh // chưa đọc xong lời mở đầu thì chưa lưu, rời giữa chừng lần sau đọc lại từ đầu
    this.saved = progress
    // Trang đã đổi id sau khi sửa story.js thì không được tính điểm.
    this.found = new Set(progress.found.filter(id => memories.some(m => m.memory.id === id)))
    this.letter = progress.letter
    // shortcut: không lưu vào tiến độ, tải lại rồi quay lui qua ranh giới thì nghe lại một lần, phiền thì thêm vào saveProgress.
    this.bridged = new Set()
    this.npcs = new Map()
    this.pickups = new Map()
    this.path = []
    this.pathAt = 0
    this.goal = null // việc làm khi đi hết đường
    this.next = null
    this.stepT = 0
    this.clock = 0
    this.dir = 'up'
    this.moving = false
    this.locked = false
    this.ending = false
    this.unlockedAt = 0
    this.grid = { width: world.width, height: world.height, blocked: (x, y) => world.solid(x, y) || this.npcs.has(key(x, y)) }
  }

  preload() {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, file => this.onError(new Error(`Không nạp được ${file.src}`)))
    this.load.image('tiles', '/art/tiles.png')
    this.load.atlas('sprites', '/art/sprites.png', '/art/sprites.json')
  }

  create() {
    try {
      // JSON hỏng không phát lỗi nạp file, Phaser chỉ ném ngoài luồng rồi vẫn gọi create với ảnh thiếu.
      if (!this.textures.exists('sprites') || !this.textures.exists('tiles')) throw new Error('Thiếu ảnh game')
      hallDoor[this.found.size >= GATE ? 'open' : 'close']()
      this.buildMap()
      this.buildProps()
      this.buildPeople()
      this.buildPickups()
      this.buildHero()
      this.buildInput()
      this.tintRect = this.add.rectangle(0, 0, 1, 1, 0xFFFFFF).setOrigin(0).setScrollFactor(0).setDepth(DEPTH.tint).setBlendMode(Phaser.BlendModes.MULTIPLY)
      this.setTint(this.zone.tint)
      this.layout()
      this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this)
      // loop.pause() của Phaser 4 chỉ ghi giờ, không dừng update. Lưu luôn vì máy ẩn tab có thể giết trang.
      this.game.events.on(Phaser.Core.Events.HIDDEN, () => {
        this.save()
        this.scene.pause()
      })
      this.game.events.on(Phaser.Core.Events.VISIBLE, () => this.scene.resume())
      if (!reducedMotion()) this.time.addEvent({ delay: BOB_MS, loop: true, callback: this.bob, callbackScope: this })
      this.ui.setProgress(this.found.size, memories.length)
    } catch (err) {
      this.onError(err)
      return
    }
    this.onReady()
    this.begin()
  }

  buildMap() {
    const layer = (rows, depth) => {
      const map = this.make.tilemap({ data: rows.map(row => row.map(name => (name ? data.tiles[name].index : -1))), tileWidth: T, tileHeight: T })
      return map.createLayer(0, map.addTilesetImage('tiles', 'tiles', T, T, 0, 0), 0, 0).setDepth(depth)
    }
    this.ground = layer(world.ground, DEPTH.ground)
    layer(world.above, DEPTH.above)
  }

  buildProps() {
    for (const { frame, x, y } of world.props) {
      this.add.image(x, y, 'sprites', frame).setOrigin(0.5, 1).setDepth(OVERHEAD.has(frame) ? DEPTH.above : y)
      const { shadow } = zoneAt(Math.floor((y - 1) / T))
      if (shadow && CASTS_SHADOW.test(frame)) this.shadow('bong-tan', x - 8, y - 6, shadow)
    }
  }

  // Bóng đổ sang phải, dài theo giờ trong truyện nên gốc đặt ở mép trái.
  shadow(frame, x, y, length) {
    return this.add.image(x, y, 'sprites', frame).setOrigin(0).setScale(Math.max(length, 1), 1).setAlpha(SHADOW_ALPHA).setDepth(DEPTH.shadow)
  }

  addNpc(npc, tile) {
    const has = name => this.textures.get('sprites').has(name)
    const base = has(`${npc.sprite}-down-0`) ? npc.sprite : 'npc-khach'
    const { x, y } = tile
    const entry = { ...npc, base, x, y, image: this.add.image(px(x), py(y), 'sprites', `${base}-down-0`).setOrigin(0.5, 1).setDepth(py(y)) }
    const { shadow } = zoneAt(y)
    if (shadow) this.shadow('bong-nv', px(x) - 6, py(y) - 4, shadow)
    this.npcs.set(key(x, y), entry)
    return entry
  }

  buildPeople() {
    for (const npc of story.flatMap(zone => zone.npcs)) this.addNpc(npc, spots[npc.spot])
    this.gate = this.addNpc(ending.gate, spots[ending.gate.spot])
  }

  guestSpot(name) {
    return spots[GUEST_SPOTS.includes(name) ? name : 'ghe-da']
  }

  addPickup(spot, frame, fields) {
    const frames = [`${frame}-0`, `${frame}-1`]
    const image = this.add.image(px(spot.x), py(spot.y), 'sprites', frames[0]).setOrigin(0.5, 1).setDepth(py(spot.y))
    this.pickups.set(key(spot.x, spot.y), { image, frames, ...fields })
  }

  buildPickups() {
    for (const { memory, index } of memories) {
      if (!this.found.has(memory.id)) this.addPickup(spots[memory.spot], memory.item, { memory, index })
    }
    const { guest } = this
    if (!guest.token) return // khách vãng lai không có thư riêng, không có NPC riêng
    const letterAt = this.guestSpot(guest.letterSpot)
    if (guest.letter && !this.letter) this.addPickup(letterAt, 'trang-kep', { letter: true })
    if (guest.npc?.lines?.length) {
      const spot = this.guestSpot(guest.npc.spot)
      // Thiếu cả hai tên thì cùng rơi về ghe-da, NPC đứng đè lên thư thì không nhặt được.
      const tile = guest.letter && spot === letterAt ? pathBeside(this.grid, spot, spot).slice(-1)[0] : spot
      this.addNpc({ id: 'khach', sprite: guest.npc.sprite, name: guest.npc.name, lines: [].concat(guest.npc.lines) }, tile)
    }
  }

  startTile() {
    const { x, y } = this.saved
    const start = spots['xuat-phat']
    // Không tới được từ cổng nghĩa là map hoặc nội dung đã đổi, đứng lại đó thì kẹt luôn.
    return Number.isInteger(x) && Number.isInteger(y) && findPath(this.grid, start, { x, y }) ? { x, y } : start
  }

  buildHero() {
    this.tile = this.startTile()
    this.zone = zoneAt(this.tile.y)
    this.skin = walkFrames('hero')
    this.heroShadow = this.shadow('bong-nv', 0, 0, this.zone.shadow).setVisible(this.zone.shadow > 0)
    this.hero = this.add.image(px(this.tile.x), py(this.tile.y), 'sprites', this.skin.up[0]).setOrigin(0.5, 1).setDepth(py(this.tile.y))
    this.heroShadow.setPosition(this.hero.x - 6, this.hero.y - 4)
    this.cameras.main.startFollow(this.hero, true)
  }

  buildInput() {
    const { keyboard } = this.input
    // false: không chặn mặc định của phím, Tab, Enter trên "Xem thiệp ngay" vẫn phải chạy.
    const pair = (a, b) => [keyboard.addKey(a, false), keyboard.addKey(b, false)]
    this.held = Object.entries({ up: pair('UP', 'W'), down: pair('DOWN', 'S'), left: pair('LEFT', 'A'), right: pair('RIGHT', 'D') })
    keyboard.on('keydown-ENTER', this.onAct, this)
    keyboard.on('keydown-SPACE', this.onAct, this)
    this.input.on('pointerup', this.onTap, this)
  }

  layout() {
    const { width, height } = this.scale.gameSize
    const mapW = world.width * T, mapH = world.height * T
    // Màn rộng hơn map thì căn giữa, phần dư là nền --man.
    this.cameras.main.setBounds(Math.min(0, Math.floor((mapW - width) / 2)), Math.min(0, Math.floor((mapH - height) / 2)), Math.max(mapW, width), Math.max(mapH, height))
    this.tintRect.setSize(width, height)
  }

  async begin() {
    const title = story.find(z => z.id === this.zone.id)
    if (!this.fresh) {
      if (title) this.ui.showZoneTitle(title)
      // Rời giữa trang sổ thì trang chưa được tính và nhân vật còn đứng đúng ô đó: mở lại trang.
      const pickup = this.pickups.get(key(this.tile.x, this.tile.y))
      if (pickup) this.take(pickup)
      return
    }
    await this.lock(async () => {
      await this.ui.showDialogue({ speaker: site.owner.name, lines: [...site.intro.lines, ...site.intro.dan] })
      this.ui.showZoneTitle(title)
      this.fly(0)
    })
    this.intro = false
    this.save()
  }

  update(_time, delta) {
    if (!this.next && !this.chooseStep()) return this.place()
    this.stepT += delta / STEP_MS
    this.clock += delta
    while (this.stepT >= 1) {
      this.stepT -= 1
      this.arrive()
      if (!this.chooseStep()) {
        this.stepT = 0
        break
      }
    }
    this.place()
  }

  heldDir() {
    for (const [dir, keys] of this.held) if (keys[0].isDown || keys[1].isDown) return dir
    return null
  }

  chooseStep() {
    const held = this.locked ? null : this.heldDir()
    if (held) {
      this.path = []
      this.pathAt = 0
      this.goal = null
      this.dir = held
      const x = this.tile.x + DIRS[held][0], y = this.tile.y + DIRS[held][1]
      if (this.grid.blocked(x, y)) return this.settle()
      this.next = { x, y }
    } else if (this.pathAt < this.path.length) {
      this.next = this.path[this.pathAt++]
      this.dir = dirBetween(this.tile, this.next)
    } else {
      return this.settle()
    }
    this.moving = true
    return true
  }

  settle() {
    const { goal, moving } = this
    this.moving = false
    this.goal = null
    if (goal) goal()
    else if (moving) this.save()
    return false
  }

  arrive() {
    this.tile = this.next
    this.next = null
    const zone = zoneAt(this.tile.y)
    const from = yearOf(this.zone)
    if (zone !== this.zone) this.enterZone(zone)
    if (zone.id === 'hoi-truong') return this.ending || this.enterHall()
    const pickup = this.pickups.get(key(this.tile.x, this.tile.y))
    if (pickup) return this.take(pickup)
    if (from >= 0 && yearOf(zone) === from + 1 && this.owesBridge(from)) return this.lock(() => this.tellBridge(from))
    // Năm 4 không có năm sau: người đi vội nghe câu nối ngay ở cửa, nghe xong đi tiếp vào hội trường.
    const last = story.length - 1
    if (onDoor(this.tile) && this.owesBridge(last)) {
      const rest = this.path.slice(this.pathAt), { goal } = this
      this.lock(async () => {
        await this.tellBridge(last)
        this.setPath(rest, goal)
      })
    }
  }

  // Đủ 3 trang thì câu nối đã nghe lúc đóng trang cuối, người đi vội thì nghe khi bước sang năm sau.
  owesBridge(index) {
    return !this.bridged.has(index) && !story[index].memories.every(m => this.found.has(m.id))
  }

  // Vị trí lấy số nguyên để nhân vật và camera không lệch nhau một pixel khi đi.
  place() {
    const { tile, next, hero } = this
    const x = Math.round(px(tile.x) + (next ? (next.x - tile.x) * T * this.stepT : 0))
    const y = Math.round(py(tile.y) + (next ? (next.y - tile.y) * T * this.stepT : 0))
    if (x !== hero.x || y !== hero.y) {
      hero.setPosition(x, y).setDepth(y)
      this.heroShadow.setPosition(x - 6, y - 4)
    }
    const frame = this.skin[this.dir][next ? WALK[Math.floor(this.clock / WALK_MS) % WALK.length] : 0]
    if (hero.frame.name !== frame) hero.setFrame(frame)
  }

  enterZone(zone) {
    this.zone = zone
    this.heroShadow.setVisible(zone.shadow > 0).setScale(Math.max(zone.shadow, 1), 1)
    this.shiftTint(zone.tint)
    const title = story.find(z => z.id === zone.id)
    if (title) this.ui.showZoneTitle(title)
  }

  setTint(color) {
    this.tint = color
    this.tintRect.setFillStyle(color)
  }

  shiftTint(to) {
    this.tintEvent?.remove()
    if (reducedMotion()) return this.setTint(to)
    const from = this.tint
    let step = 0
    this.tintEvent = this.time.addEvent({
      delay: TINT_MS / TINT_STEPS,
      repeat: TINT_STEPS - 1,
      callback: () => this.setTint(blend(from, to, ++step / TINT_STEPS)),
    })
  }

  bob() {
    this.bobFrame = this.bobFrame ? 0 : 1
    for (const { image, frames } of this.pickups.values()) image.setFrame(frames[this.bobFrame])
  }

  // Mọi việc chờ Promise của ui đều đi qua đây: nhân vật đứng yên tới khi xong.
  async lock(task) {
    this.locked = true
    this.path = []
    this.pathAt = 0
    this.goal = null
    await task()
    this.locked = false
    this.unlockedAt = performance.now() // phím vừa đóng hộp thoại không được mở lại hộp thoại
  }

  setPath(path, goal) {
    this.path = path
    this.pathAt = 0
    this.goal = goal
  }

  onTap(pointer) {
    if (this.locked) return
    const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y)
    const tile = { x: Math.floor(x / T), y: Math.floor(y / T) }
    const from = this.next ?? this.tile
    // Nhân vật cao hơn ô đứng, chạm vào đầu cũng phải tính là chạm người.
    let npc = null
    for (const n of this.npcs.values()) if (Math.abs(x - n.image.x) <= 10 && y <= n.image.y && y >= n.image.y - 24) npc = n
    if (!npc && !hallDoor.isOpen && onDoor(tile)) npc = this.gate
    if (npc) this.setPath(pathBeside(this.grid, from, npc) ?? pathToward(this.grid, from, npc), () => this.talk(npc))
    else this.setPath(pathToward(this.grid, from, tile), null)
  }

  onAct(event) {
    // Enter đang ở nút hay link thuộc về nút đó. Sự kiện phím của Phaser xử lý trễ một khung nên phải so thời điểm.
    if (this.locked || this.next || event.repeat || event.target !== document.body || event.timeStamp < this.unlockedAt) return
    const { x, y } = this.tile
    const near = ([dx, dy]) => this.npcs.get(key(x + dx, y + dy)) ?? (!hallDoor.isOpen && onDoor({ x: x + dx, y: y + dy }) ? this.gate : null)
    const npc = near(DIRS[this.dir]) ?? Object.values(DIRS).map(near).find(Boolean)
    if (npc) this.talk(npc)
  }

  talk(npc) {
    this.dir = dirBetween(this.tile, npc)
    npc.image.setFrame(`${npc.base}-${OPPOSITE[this.dir]}-0`)
    this.place()
    return this.lock(async () => {
      if (npc !== this.gate) return this.ui.showDialogue({ speaker: npc.name, lines: [...npc.lines, ...(npc.dan ?? [])] })
      const missing = GATE - this.found.size
      if (missing <= 0) return this.ui.showDialogue({ speaker: npc.name, lines: npc.lines })
      await this.ui.showDialogue({ speaker: npc.name, lines: npc.locked.map(line => line.replace(/\{thieu\}/g, missing)) })
      this.fly(0)
    })
  }

  take(pickup) {
    this.pickups.delete(key(this.tile.x, this.tile.y))
    pickup.image.destroy()
    if (pickup.letter) {
      this.letter = true
      this.save()
      return this.lock(async () => {
        await this.ui.showMemory({ kind: 'letter', item: 'trang-kep' })
        this.fly(0)
      })
    }
    const { memory, index } = pickup
    return this.lock(async () => {
      await this.ui.showMemory(memory)
      this.found.add(memory.id)
      this.save()
      if (this.found.size >= GATE && !hallDoor.isOpen) {
        for (const { x, y, tile } of hallDoor.open()) this.ground.putTileAt(data.tiles[tile].index, x, y)
      }
      this.ui.setProgress(this.found.size, memories.length)
      const { memories: pages } = story[index]
      if (this.bridged.has(index) || !pages.every(m => this.found.has(m.id))) return this.fly(index)
      await this.tellBridge(index)
    })
  }

  async tellBridge(index) {
    this.bridged.add(index)
    const { bridge, dan = [] } = story[index]
    await this.ui.showDialogue({ speaker: site.owner.name, lines: [bridge, ...dan] })
    if (!onDoor(this.tile)) this.fly(index + 1)
  }

  // Trang sổ bay từ chỗ nhân vật về phía trang còn thiếu của các năm sau, hết thì về cửa hội trường.
  fly(fromZone) {
    if (reducedMotion()) return
    const nextPage = story.slice(fromZone).flatMap(zone => zone.memories).find(m => !this.found.has(m.id))
    const target = spots[nextPage?.spot ?? ending.gate.spot]
    const { width, height } = this.scale.gameSize
    const cam = this.cameras.main
    const angle = Math.atan2(py(target.y) - this.hero.y, px(target.x) - this.hero.x)
    const reach = Math.hypot(width, height)
    const x = this.hero.x - cam.scrollX, y = this.hero.y - 12 - cam.scrollY
    const page = this.add.image(x, y, 'sprites', 'trang-bay-0').setScrollFactor(0).setDepth(DEPTH.fly)
    this.tweens.add({
      targets: page,
      x: x + Math.cos(angle) * reach,
      y: y + Math.sin(angle) * reach,
      duration: FLY_MS,
      onUpdate: tween => page.setFrame(`trang-bay-${Math.floor(tween.progress * 12) % 4}`),
      onComplete: () => page.destroy(),
    })
  }

  // Vào hội trường là một chiều: thay áo, tự đi lên sân khấu, nói nốt rồi sang thiệp.
  enterHall() {
    this.save(this.tile.x, hallDoor.y) // quay lại thì đứng ở cửa, bước vào lần nữa vẫn chạy được cảnh này
    this.ending = true
    this.locked = true
    this.skin = walkFrames('hero-cn')
    this.setPath(pathToward(this.grid, this.tile, spots['san-khau']), async () => {
      this.dir = 'down'
      this.place()
      await this.ui.showDialogue({ speaker: site.owner.name, lines: ending.hallLines })
      this.ui.openEnding() // đèn flash 2 khung và giảm chuyển động do ui lo
    })
  }

  save(x = this.tile.x, y = this.tile.y) {
    if (this.ending || this.intro) return
    saveProgress(this.guest.token, { found: [...this.found], letter: this.letter, x, y })
  }
}
