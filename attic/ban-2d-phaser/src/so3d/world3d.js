// Bên trong cuốn sổ: cả sân trường của bản 2D (src/game/world.js) dựng thành một thế giới sách pop-up liền mạch,
// từ cổng trường năm nhất lên tới hội trường. Nền là các ô gạch vẽ phẳng trên trang; cây cối, nhà, người là hình
// cắt giấy dựng đứng. Nhơn đi theo ô (tìm đường bằng src/game/path.js), trang rơi nằm đúng chỗ NPC chỉ.
import * as THREE from './three.module.min.js'
import world from '../game/world.js'
import tileData from '../game/tiles.json' with { type: 'json' }
import { findPath, pathBeside, pathToward } from '../game/path.js'

const T = 16 // pixel mỗi ô
const S = 0.3 // đơn vị cảnh mỗi ô
const STEP = 0.2 // giây mỗi ô
const WALK = [1, 0, 2, 0]
const SKIP = new Set(['day-dien', 'quat-tran']) // đồ treo trên đầu, dựng đứng trông kỳ
const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] }
const COLS = world.width, ROWS = world.height
const X = x => (x - COLS / 2) * S, Z = y => (y - ROWS / 2) * S
const door = world.hallDoor
const onDoor = ({ x, y }) => x >= door.x && x < door.x + door.w && y >= door.y && y < door.y + door.h

const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src })

// npcs: [{ id, spot, sprite, name, lines, dan }]; talk(npc) trả về câu NPC nói lần này.
export async function createWorld({ scene, npcs: people, tween, ease, reduce }) {
  const [sheet, tilesImg, atlas] = await Promise.all([
    loadImg('/art/sprites.png'), loadImg('/art/tiles.png'), fetch('/art/sprites.json').then(r => r.json()),
  ])
  const has = name => !!atlas.frames[name]
  const cache = new Map()
  const pixTex = c => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false
    return t
  }
  function frameTex(name) {
    if (!cache.has(name)) {
      const { x, y, w, h } = atlas.frames[name].frame
      const c = document.createElement('canvas'); c.width = w; c.height = h
      c.getContext('2d').drawImage(sheet, x, y, w, h, 0, 0, w, h)
      cache.set(name, pixTex(c))
    }
    return cache.get(name)
  }
  // Hình cắt giấy: gốc ở chân, xoay quanh chân để "bật" lên khỏi trang
  function cutout(name, scale = 1) {
    const { w, h } = atlas.frames[name].frame
    const g = new THREE.PlaneGeometry(w / T * S * scale, h / T * S * scale)
    g.translate(0, h / T * S * scale / 2, 0)
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: frameTex(name), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }))
    m.castShadow = true
    return m
  }

  const root = new THREE.Group(); root.visible = false; scene.add(root)
  const under = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 1 }))
  under.rotation.x = -Math.PI / 2; under.position.y = -0.01; under.receiveShadow = true
  root.add(under)

  // ---------- nền: cả map vẽ phẳng lên một tấm canvas ----------
  const gc = document.createElement('canvas'); gc.width = COLS * T; gc.height = ROWS * T
  const gx = gc.getContext('2d'); gx.imageSmoothingEnabled = false
  const gateArt = n => /^cong-truong/.test(n ?? '')
  const drawCell = (x, y) => {
    for (const layer of [world.ground, world.above]) {
      const name = layer[y][x]
      if (!name || (layer === world.above && gateArt(name))) continue
      const i = tileData.tiles[name].index
      gx.drawImage(tilesImg, (i % tileData.columns) * T, Math.floor(i / tileData.columns) * T, T, T, x * T, y * T, T, T)
    }
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawCell(x, y)
  const groundTex = pixTex(gc)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(COLS * S, ROWS * S), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }))
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true
  root.add(ground)

  // ---------- nhà, tường: ô gạch phẳng của bản 2D dựng thành khối ----------
  // Bản 2D vẽ nhà nhìn từ trên: mái ở sau, ngay trước là 2-3 hàng mặt tiền nằm trên đất. Ở đây mái nâng lên thành
  // nóc khối, còn mấy hàng mặt tiền được dựng đứng thành mặt trước của khối, xếp đúng thứ tự từ trên xuống.
  const blocks = new THREE.Group(); root.add(blocks)
  {
    const kind = n => {
      if (!n) return null
      if (/^mai-/.test(n)) return 'mai'
      if (/^lan-can/.test(n)) return 'thap'
      if (/^(tuong|cua-so|cua-chop|cot-hanh-lang|hanh-lang-tren|ke-sach|go-trang)/.test(n)) return 'tuong'
      return null
    }
    const H = 3 * S // nhà cao 3 ô; người cao 1,5 ô
    const pos = [], uv = [], idx = []
    const tw = tilesImg.width, th = tilesImg.height
    const rect = n => { const i = tileData.tiles[n].index, x = (i % tileData.columns) * T, y = Math.floor(i / tileData.columns) * T; return [x / tw, 1 - (y + T) / th, (x + T) / tw, 1 - y / th] }
    // một mặt tứ giác: 4 góc a b c d (ngược chiều kim đồng hồ khi nhìn từ ngoài), ảnh ô n
    const quad = (a, b, c, d, n) => {
      const o = pos.length / 3, [u0, v0, u1, v1] = rect(n)
      pos.push(...a, ...b, ...c, ...d); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    // khối ô (x, y0..y1), cao h: nóc ảnh top, mặt trước xếp ảnh front từ trên xuống, hai bên + sau ảnh side
    const box = (x, y0, y1, h, top, front, side) => {
      const xa = X(x), xb = X(x + 1), za = Z(y0), zb = Z(y1 + 1)
      quad([xa, h, zb], [xb, h, zb], [xb, h, za], [xa, h, za], top)
      front.forEach((n, i) => { const t = h - h * i / front.length, b = h - h * (i + 1) / front.length; quad([xa, b, zb], [xb, b, zb], [xb, t, zb], [xa, t, zb], n) })
      quad([xb, 0, za], [xa, 0, za], [xa, h, za], [xb, h, za], side)
      quad([xa, 0, za], [xa, 0, zb], [xa, h, zb], [xa, h, za], side)
      quad([xb, 0, zb], [xb, 0, za], [xb, h, za], [xb, h, zb], side)
    }
    const g = (x, y) => world.ground[y][x], isDoor = (x, y) => onDoor({ x, y })
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const n = g(x, y), k = isDoor(x, y) ? null : kind(n)
        if (!k) continue
        if (k === 'mai') { box(x, y, y, H, n, [n], n); continue }
        if (k === 'thap') { box(x, y, y, S * 0.6, n, [n], n); continue }
        // một cột tường liền: ngắn (mặt tiền) thì dựng đứng xếp chồng, dài (vách) thì mỗi ô một khối thấp hơn
        let y1 = y
        while (y1 + 1 < ROWS && !isDoor(x, y1 + 1) && kind(g(x, y1 + 1)) === 'tuong') y1++
        const run = []; for (let r = y; r <= y1; r++) run.push(g(x, r))
        if (run.length <= 4) box(x, y, y1, H, /^mai-/.test(g(x, Math.max(0, y - 1))) ? g(x, y - 1) : run[0], run, run[0])
        else for (let r = y; r <= y1; r++) box(x, r, r, S * 2, g(x, r), [g(x, r)], g(x, r))
        y = y1
      }
    }
    // tường bao hai bên cổng (lớp trên, hai hàng): khối cao 2 ô
    for (let x = 0; x < COLS; x++) {
      const a = world.above[106][x], b = world.above[107][x]
      if (gateArt(a) && gateArt(b) && world.solid(x, 106) && (x < 10 || x > 17)) box(x, 106, 107, S * 2, a, [a, b], a)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx); geo.computeVertexNormals()
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: pixTex(tilesImg), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 }))
    m.castShadow = m.receiveShadow = true
    blocks.add(m)
  }

  // ---------- đồ vật, người ----------
  const pops = []
  for (const p of world.props) {
    if (SKIP.has(p.frame) || !has(p.frame)) continue
    const m = cutout(p.frame)
    m.position.set(X(p.x / T), 0, Z(p.y / T - 0.15))
    root.add(m); pops.push(m)
  }
  {
    const gx0 = 10, gy0 = 104, gw = 8, gh = 4
    const c = document.createElement('canvas'); c.width = gw * T; c.height = gh * T
    const ctx = c.getContext('2d')
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const n = world.above[gy0 + y][gx0 + x]
      if (!gateArt(n)) continue
      const i = tileData.tiles[n].index
      ctx.drawImage(tilesImg, (i % tileData.columns) * T, Math.floor(i / tileData.columns) * T, T, T, x * T, y * T, T, T)
    }
    const g = new THREE.PlaneGeometry(gw * S, gh * S); g.translate(0, gh * S / 2, 0)
    const gate = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: pixTex(c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }))
    gate.castShadow = true; gate.position.set(X(gx0 + gw / 2), 0, Z(gy0 + gh)); root.add(gate); pops.push(gate)
  }
  const blockedNpc = new Set()
  const npcs = people.map(n => {
    const at = world.spots[n.spot]
    const m = cutout(has(`${n.sprite}-down-0`) ? `${n.sprite}-down-0` : 'npc-khach-down-0')
    m.position.set(X(at.x + 0.5), 0, Z(at.y + 0.85))
    root.add(m); pops.push(m); blockedNpc.add(at.y * COLS + at.x)
    return { ...n, at, m }
  })
  const grid = { width: COLS, height: ROWS, blocked: (x, y) => world.solid(x, y) || blockedNpc.has(y * COLS + x) }

  // Nhơn: một tấm canvas 16×24 vẽ lại khung hình khi đổi hướng, đổi bước
  const heroC = document.createElement('canvas'); heroC.width = 16; heroC.height = 24
  const heroCtx = heroC.getContext('2d'), heroTex = pixTex(heroC)
  const heroG = new THREE.PlaneGeometry(S, S * 1.5); heroG.translate(0, S * 0.75, 0)
  const hero = new THREE.Mesh(heroG, new THREE.MeshStandardMaterial({ map: heroTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }))
  hero.castShadow = true; root.add(hero)
  let heroFrame = ''
  const drawHero = name => {
    if (name === heroFrame) return
    heroFrame = name
    const { x, y, w, h } = atlas.frames[name].frame
    heroCtx.clearRect(0, 0, 16, 24); heroCtx.drawImage(sheet, x, y, w, h, 0, 0, w, h); heroTex.needsUpdate = true
  }

  // ---------- trang kế tiếp: đồ vật lấp lánh nằm đúng chỗ trong lời NPC ----------
  // Chỉ hiện một trang, trang kế theo thứ tự truyện, để chuyện đi đúng mạch từ năm nhất tới năm tư.
  let pages = []
  function placePages(memories, shown) {
    for (const p of pages) root.remove(p.mesh, p.ring)
    pages = memories.filter(({ k }) => !shown(k)).slice(0, 1).map(({ m, k }) => {
      const at = world.spots[m.spot]
      const mesh = cutout(`${m.item}-0`, 1.7)
      mesh.position.set(X(at.x + 0.5), 0.05, Z(at.y + 0.6))
      const ring = new THREE.Mesh(new THREE.RingGeometry(S * 0.45, S * 0.62, 24), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.8 }))
      ring.rotation.x = -Math.PI / 2; ring.position.set(mesh.position.x, 0.012, mesh.position.z)
      root.add(mesh, ring)
      return { m, k, at, mesh, ring }
    })
  }
  // Cửa hội trường mở: vẽ lại mấy ô cửa trên nền, ô cửa thành đi được
  function openDoor() {
    if (door.isOpen) return
    for (const { x, y } of door.open()) drawCell(x, y)
    groundTex.needsUpdate = true
  }
  const doorMark = new THREE.Object3D(); doorMark.position.set(X(door.x + door.w / 2), 0, Z(door.y + door.h)); root.add(doorMark)

  // ---------- đi lại ----------
  let tile = { ...world.spots['xuat-phat'] }, dir = 'up', path = [], from = null, prog = 0, clock = 0, onArrive = null
  let hooks = {}
  const place = () => {
    const a = from ?? tile, b = tile, t = from ? Math.min(1, prog) : 1
    hero.position.set(X(a.x + 0.5 + (b.x - a.x) * t), 0, Z(a.y + 0.85 + (b.y - a.y) * t))
  }
  function walk(p, then) {
    if (!p) return false
    path = p.slice(); onArrive = then
    if (!path.length && !from) { onArrive?.(); onArrive = null }
    return true
  }
  const stop = () => { path = []; onArrive = null }
  const pageAt = ({ x, y }) => pages.find(p => p.at.x === x && p.at.y === y)
  const pageNear = ({ x, y }) => pages.find(p => Math.abs(p.at.x - x) + Math.abs(p.at.y - y) <= 1)

  function pick(p) {
    pages = pages.filter(q => q !== p); root.remove(p.mesh, p.ring); stop()
    hooks.pick?.(p.k, p.mesh.getWorldPosition(new THREE.Vector3()))
  }

  let paused = false, heldDir = null, heldAt = null
  function keepWalking() {
    if (paused || from || path.length) return
    if (heldDir) return stepDir(heldDir)
    if (!heldAt) return
    const { x, y, camera } = heldAt
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    if (!ray.ray.intersectPlane(plane, hit)) return
    const p = pathToward(grid, tile, { x: Math.floor(hit.x / S + COLS / 2), y: Math.floor(hit.z / S + ROWS / 2) })
    if (p.length) walk([p[0]]) // từng ô một, ngón tay đổi hướng thì đổi theo
  }
  function update(dt, now) {
    if (!root.visible) return
    keepWalking()
    if (!paused && !from && path.length) { from = tile; tile = path.shift(); prog = 0; dir = tile.x > from.x ? 'right' : tile.x < from.x ? 'left' : tile.y > from.y ? 'down' : 'up' }
    if (from) {
      prog += dt / STEP; clock += dt
      if (prog >= 1) {
        from = null
        const p = pageAt(tile)
        if (onDoor(tile)) { stop(); hooks.door?.() } // bước qua cửa hội trường
        else if (p) pick(p) // giẫm trúng trang thì nhặt luôn
        else if (!path.length) { const f = onArrive; onArrive = null; f?.() }
      }
    }
    place()
    drawHero(`hero-${dir}-${from || path.length ? WALK[Math.floor(clock / 0.1) % 4] : 0}`)
    for (const p of pages) {
      if (!reduce) p.mesh.position.y = 0.05 + Math.abs(Math.sin(now / 350 + p.k)) * 0.12
      p.ring.material.opacity = 0.5 + Math.sin(now / 260 + p.k) * 0.3
      p.ring.scale.setScalar(1 + Math.sin(now / 500 + p.k) * 0.12)
    }
  }

  // ---------- chạm ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = new THREE.Vector3()
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const goPage = p => walk(findPath(grid, tile, p.at) ?? pathBeside(grid, tile, p.at), () => pick(p))
  function tap(x, y, camera) {
    ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const o = ray.intersectObjects([...pages.map(p => p.mesh), ...npcs.map(n => n.m)])[0]?.object
    const page = pages.find(p => p.mesh === o)
    if (page) return goPage(page)
    const npc = npcs.find(n => n.m === o)
    if (npc) return walk(pathBeside(grid, tile, npc.at), () => hooks.talk?.(npc))
    if (!ray.ray.intersectPlane(plane, hit)) return
    const to = { x: Math.floor(hit.x / S + COLS / 2), y: Math.floor(hit.z / S + ROWS / 2) } // ngược của X(), Z()
    const near = pageNear(to)
    if (near) return goPage(near)
    walk(pathToward(grid, tile, to))
  }
  // phím mũi tên: đi một ô
  function stepDir(d) {
    if (from || path.length) return
    const [dx, dy] = DIRS[d], to = { x: tile.x + dx, y: tile.y + dy }
    if (grid.blocked(to.x, to.y)) { dir = d; return }
    walk([to])
  }
  // nút "Đi tới trang tiếp theo": tự đi tới trang kế rồi nhặt; hết trang thì đi tới cửa hội trường
  function help() {
    let best = null
    for (const p of pages) {
      const r = findPath(grid, tile, p.at) ?? pathBeside(grid, tile, p.at)
      if (r && (!best || r.length < best.r.length)) best = { p, r }
    }
    if (best) return walk(best.r, () => pick(best.p))
    if (door.isOpen) walk(findPath(grid, tile, { x: door.x, y: door.y + door.h - 1 }))
  }

  // ---------- vào / ra ----------
  let first = true
  async function enter(memories, shown, h) {
    hooks = h
    placePages(memories, shown)
    stop(); from = null; place()
    root.visible = true
    if (!first) return
    first = false
    // bật dựng từ gần ra xa quanh Nhơn, như mở trang sách pop-up
    const d = m => m.position.distanceTo(hero.position)
    const near = pops.filter(m => d(m) < 6), reach = 6
    for (const m of pops) m.rotation.x = -Math.PI / 2
    blocks.scale.y = 0.01
    tween(900, p => { blocks.scale.y = Math.max(0.01, ease(p)) })
    tween(1100, p => { for (const m of near) m.rotation.x = -Math.PI / 2 * (1 - ease(Math.min(1, Math.max(0, p * 1.8 - d(m) / reach * 0.8)))) })
      .then(() => { for (const m of pops) m.rotation.x = 0 })
  }
  const leave = () => { root.visible = false; stop(); heldDir = heldAt = null }

  return {
    enter, leave, update, tap, stepDir, help, openDoor, setPages: placePages,
    hold: d => { heldDir = d; if (d) stop() }, // giữ phím / nút hướng
    holdAt: (pt, camera) => { heldAt = pt && { ...pt, camera }; if (pt) stop() }, // giữ ngón tay trên màn hình
    pause: v => { paused = v },
    get left() { return pages.length },
    heroPos: () => hero.position,
    edgeZ: ROWS / 2 * S,
    // Mũi tên và kịch bản kiểm thử: toạ độ màn hình của trang còn lại (hết trang thì cửa hội trường) và NPC
    targets(camera) {
      const v = new THREE.Vector3(), scr = o => { o.getWorldPosition(v); v.y += 0.15; v.project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] }
      return { pages: pages.length ? pages.map(p => scr(p.mesh)) : door.isOpen ? [scr(doorMark)] : [], npcs: npcs.map(n => scr(n.m)) }
    },
  }
}
