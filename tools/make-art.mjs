#!/usr/bin/env node
// Vẽ toàn bộ pixel art của game bằng code, không dependency. Chạy: npm run art
// Quy ước: nguồn sáng trên trái, tile không viền, nhân vật và đồ vật viền #141C2E (DESIGN.md mục 2 và 10).
// Tên: `<nhân vật>-<down|up|left|right>-<0..2>` (0 đứng, 1 và 2 bước chân; tên ngắn `npc-thay` = down-0),
// `item-x-<0|1>` (2 khung nhún), đồ lớn cắt tile `ten_cột_hàng` (groups trong tiles.json cho biết số ô),
// viền bồn `co-|ho-` + `vien-n/s/e/w` (cạnh), `goc-*` (góc lồi), `lom-*` (góc lõm).
// tiles.json có thêm `mix` (bốc ngẫu nhiên từng ô, trùng lặp là trọng số) và `pairs` (vết nứt: [ô trái, ô phải] hoặc [ô trên, ô dưới]).
import { deflateSync, crc32 } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

// ---------------------------------------------------------------- bảng màu
// 32 màu của DESIGN.md, mỗi màu một chữ cái để vẽ bằng chuỗi ASCII.
const PAL = {
  K: 0x141C2E, N: 0x1B2F6B, L: 0x3C4A6B, G: 0x6F7C93, // viền, bóng
  a: 0xA7A294, b: 0xC9C3B2, c: 0xD5DAD6, W: 0xFBFBF7, // bê tông, vôi trắng
  y: 0xF3DC8E, Y: 0xE8C35A, u: 0xBF9238, U: 0x8C6A2F, // tường vôi vàng
  r: 0xD9694A, R: 0xA8432B, e: 0x6E2A1F, n: 0x9A6E4A, // ngói, gạch, đất
  t: 0x3E8E7E, T: 0x2A6F60, d: 0x1F4F46,              // cửa chớp, bảng xanh
  g: 0x8FBF4D, f: 0x4E8A3C, F: 0x2F6236,              // lá
  o: 0xF2764F, x: 0xE0352B, X: 0xB4231C,              // ghế nhựa, băng rôn
  p: 0xC93A6E, P: 0x8F2450,                           // hoa giấy
  B: 0x2F6FC4, v: 0x5E9BB8,                           // xe máy, mái tôn
  s: 0xF0C29A, S: 0xC98F66, h: 0x2B2230,              // da, tóc
}
const PAL_SET = new Set(Object.values(PAL))
const col = c => (typeof c === 'number' ? c : c === '.' ? -1 : PAL[c] ?? fail(`màu lạ: ${c}`))
const fail = m => { throw new Error(m) }

// Bóng đổ phải nằm trong bảng màu nên không nhân alpha, mà đổi mỗi màu sang màu tối hơn cùng họ.
const DARK_LETTER = {
  K: 'K', N: 'K', L: 'K', G: 'L', a: 'G', b: 'a', c: 'b', W: 'c',
  y: 'Y', Y: 'u', u: 'U', U: 'e', r: 'R', R: 'e', e: 'h', n: 'U',
  t: 'T', T: 'd', d: 'K', g: 'f', f: 'F', F: 'd', o: 'r', x: 'X', X: 'e',
  p: 'P', P: 'h', B: 'N', v: 'B', s: 'S', S: 'n', h: 'K',
}
const DARK = new Map(Object.entries(DARK_LETTER).map(([k, v]) => [PAL[k], PAL[v]]))

// ---------------------------------------------------------------- ảnh
class Img {
  constructor(w, h, fill = '.') {
    this.w = w; this.h = h
    this.px = new Int32Array(w * h).fill(col(fill))
  }
  get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.px[y * this.w + x] }
  set(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y * this.w + x] = col(c); return this }
  wrap(x, y, c) { return this.set(((x % this.w) + this.w) % this.w, ((y % this.h) + this.h) % this.h, c) }
  rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this }
  hline(x, y, w, c) { return this.rect(x, y, w, 1, c) }
  vline(x, y, h, c) { return this.rect(x, y, 1, h, c) }
  line(x0, y0, x1, y1, c) {
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
    for (let e = dx + dy; ;) {
      this.set(x0, y0, c)
      if (x0 === x1 && y0 === y1) return this
      const e2 = 2 * e
      if (e2 >= dy) { e += dy; x0 += sx }
      if (e2 <= dx) { e += dx; y0 += sy }
    }
  }
  disc(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      if (((x - cx) / (rx + 0.3)) ** 2 + ((y - cy) / (ry + 0.3)) ** 2 <= 1) this.set(x, y, c)
    }
    return this
  }
  blit(src, dx = 0, dy = 0, flip = false) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const c = src.px[y * src.w + (flip ? src.w - 1 - x : x)]
      if (c >= 0) this.set(dx + x, dy + y, c)
    }
    return this
  }
  crop(x, y, w, h) {
    const o = new Img(w, h)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) o.px[j * w + i] = this.get(x + i, y + j)
    return o
  }
  clone() { const o = new Img(this.w, this.h); o.px.set(this.px); return o }
  flip() { return new Img(this.w, this.h).blit(this, 0, 0, true) }
  scale(k) {
    const o = new Img(this.w * k, this.h * k)
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.px[y * o.w + x] = this.px[Math.floor(y / k) * this.w + Math.floor(x / k)]
    return o
  }
  // Đổ bóng trong bảng màu lên các pixel thoả test.
  shade(test = () => true) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = y * this.w + x
      if (this.px[i] >= 0 && test(x, y)) this.px[i] = DARK.get(this.px[i]) ?? this.px[i]
    }
    return this
  }
  // Thêm một lớp viền mực quanh hình (4 hướng). Hình cần chừa sẵn 1px ở mép.
  outline(c = 'K') {
    const o = this.clone(), v = col(c)
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y) >= 0) continue
      if (this.get(x - 1, y) >= 0 || this.get(x + 1, y) >= 0 || this.get(x, y - 1) >= 0 || this.get(x, y + 1) >= 0) o.px[y * this.w + x] = v
    }
    return o
  }
  // Bỏ pixel lẻ loi: pixel không trùng màu với ô nào cạnh nó thì lấy màu phổ biến nhất xung quanh.
  despeckle(wrapped = false) {
    const at = (x, y) => (wrapped ? this.get((x + this.w) % this.w, (y + this.h) % this.h) : this.get(x, y))
    const o = this.clone()
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = at(x, y)
      if (v < 0) continue
      const ns = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)]
      if (ns.includes(v)) continue
      const opaque = ns.filter(n => n >= 0)
      if (!opaque.length) continue
      const best = opaque.sort((p, q) => opaque.filter(n => n === q).length - opaque.filter(n => n === p).length)[0]
      o.px[y * this.w + x] = best
    }
    this.px.set(o.px)
    return this
  }
}

// Chuỗi ASCII thành ảnh: mỗi ký tự là một màu trong PAL, '.' là trong suốt.
const art = (s, map = {}) => {
  const rows = s.trim().split('\n').map(r => r.trim())
  const o = new Img(Math.max(...rows.map(r => r.length)), rows.length)
  rows.forEach((r, y) => [...r].forEach((ch, x) => o.set(x, y, map[ch] ?? ch)))
  return o
}

const hash = s => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261)
const variant = (names, c, r) => names[hash(`${c},${r}`) % names.length]
// mulberry32: cùng tên thì cùng hình, thêm tile mới không làm đổi tile cũ.
const rng = seed => {
  const next = () => {
    seed = (seed + 0x6D2B79F5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next.int = n => Math.floor(next() * n)
  return next
}

// Cụm pixel đi ngẫu nhiên, luôn từ 2 pixel trở lên nên không tạo pixel lẻ.
const blob = (t, r, x, y, n, c) => {
  for (let i = 0; i < n; i++) {
    t.wrap(x, y, c)
    if (r() < 0.5) x += r() < 0.5 ? 1 : -1
    else y += r() < 0.5 ? 1 : -1
  }
  t.wrap(x + 1, y, c)
}

// Mảng loang bầu dục, vắt qua mép ô để tile lặp không lộ đường ghép.
const mottle = (t, r, c, n, rx, ry) => {
  for (let i = 0; i < n; i++) {
    const cx = r.int(16), cy = r.int(16)
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) {
      if ((x / (rx + 0.3)) ** 2 + (y / (ry + 0.3)) ** 2 <= 1) t.wrap(cx + x, cy + y, c)
    }
  }
}

// Mảng loang rìa vỡ vụn, vắt qua mép ô. Mỗi nhát rộng 2px nên không để lại pixel lẻ.
const flake = (t, r, x, y, rx, ry, c) => {
  for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
    if (r() < 1.2 - 1.4 * ((i / (rx + 0.5)) ** 2 + (j / (ry + 0.5)) ** 2)) t.wrap(x + i, y + j, c).wrap(x + i + 1, y + j, c)
  }
}

// ---------------------------------------------------------------- PNG
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length)
  out.writeUInt32BE(data.length, 0)
  out.write(type, 4, 'latin1')
  data.copy(out, 8)
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length)
  return out
}
// PNG dùng bảng màu khi đủ 256 màu, không thì RGB/RGBA. Alpha chỉ 0 hoặc 255.
const encodePNG = img => {
  const { w, h, px } = img
  const colors = new Map()
  for (const v of px) if (!colors.has(v) && colors.size <= 256) colors.set(v, colors.size)
  const indexed = colors.size <= 256
  const alpha = colors.has(-1) || (!indexed && px.includes(-1))
  const bpp = indexed ? 1 : alpha ? 4 : 3
  const raw = Buffer.alloc((w * bpp + 1) * h)
  let o = 0
  for (let y = 0; y < h; y++) {
    o++ // filter 0
    for (let x = 0; x < w; x++) {
      const v = px[y * w + x]
      if (indexed) { raw[o++] = colors.get(v); continue }
      raw[o++] = v < 0 ? 0 : v >> 16; raw[o++] = v < 0 ? 0 : (v >> 8) & 255; raw[o++] = v < 0 ? 0 : v & 255
      if (alpha) raw[o++] = v < 0 ? 0 : 255
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = indexed ? 3 : alpha ? 6 : 2
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr)]
  if (indexed) {
    const entries = [...colors.keys()]
    parts.push(chunk('PLTE', Buffer.from(entries.flatMap(v => (v < 0 ? [0, 0, 0] : [v >> 16, (v >> 8) & 255, v & 255])))))
    if (alpha) parts.push(chunk('tRNS', Buffer.from(entries.map(v => (v < 0 ? 0 : 255)))))
  }
  parts.push(chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(parts)
}
const save = (rel, img) => {
  const p = resolve(ROOT, rel)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, encodePNG(img))
}

// ---------------------------------------------------------------- tile 16×16
const TILES = []
const BY = new Map()
const GROUPS = {}
const tile = (name, solid, draw) => {
  if (BY.has(name)) fail(`trùng tile ${name}`)
  const t = new Img(16, 16)
  draw(t, rng(hash(name)))
  TILES.push({ name, solid, img: t })
  BY.set(name, t)
  return t
}
const TT = name => BY.get(name) ?? fail(`thiếu tile ${name}`)

// Đồ lớn cắt thành lưới tile, tên theo quy luật ten_cột_hàng. solid(c, r) quyết định ô nào chặn đường.
const gridTiles = (name, img, solid = () => true) => {
  const cols = Math.ceil(img.w / 16), rows = Math.ceil(img.h / 16)
  // căn đáy, căn giữa ngang để đế đồ vật nằm đúng mép ô
  const full = new Img(cols * 16, rows * 16).blit(img, (cols * 16 - img.w) >> 1, rows * 16 - img.h)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = `${name}_${c}_${r}`
    const cell = full.crop(c * 16, r * 16, 16, 16)
    TILES.push({ name: n, solid: !!solid(c, r, cols, rows), img: cell })
    BY.set(n, cell)
  }
  GROUPS[name] = { cols, rows }
}

// ---- nền
// Nền phẳng, chỉ vài cụm 2 pixel. `used` dùng chung nên không hai biến thể nào trùng toạ độ, sân không lộ nhịp 16px.
const specks = (() => {
  const r = rng(hash('dom-san')), used = new Set(), cells = []
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) cells.push([x, y])
  for (let i = cells.length - 1; i > 0; i--) { const j = r.int(i + 1); [cells[i], cells[j]] = [cells[j], cells[i]] }
  return (t, count) => {
    const placed = []
    for (const [x, y] of cells) {
      if (placed.length === count) break
      const flat = (x + y) % 3 > 0, x1 = (x + (flat ? 1 : 0)) % 16, y1 = (y + (flat ? 0 : 1)) % 16
      if (used.has(x * 16 + y) || used.has(x1 * 16 + y1)) continue
      if (placed.some(([a, b]) => Math.min(Math.abs(a - x), 16 - Math.abs(a - x)) + Math.min(Math.abs(b - y), 16 - Math.abs(b - y)) < 7)) continue
      const c = placed.length % 2 ? 'c' : 'a'
      t.set(x, y, c).set(x1, y1, c)
      used.add(x * 16 + y).add(x1 * 16 + y1)
      placed.push([x, y])
    }
  }
})()
const concrete = (t, count) => { t.rect(0, 0, 16, 16, 'b'); specks(t, count) }
const SAN_DOM = ['san-xi-mang-2', 'san-xi-mang-3', 'san-xi-mang-4', 'san-xi-mang-5', 'san-xi-mang-6', 'san-xi-mang-7']
tile('san-xi-mang', false, t => concrete(t, 0)) // bản trơn, phải chiếm đa số
SAN_DOM.forEach((n, i) => tile(n, false, t => concrete(t, [3, 2, 3, 2, 3, 2][i])))
// Vết nứt nét 1px gãy khúc, chạy qua mép sang ô kế bên nên đi theo cặp (xem `pairs` trong tiles.json).
const crack = (t, pts, c = 'a') => {
  pts.forEach(([x, y], i) => { if (i) t.line(pts[i - 1][0], pts[i - 1][1], x, y, c) })
  return t
}
tile('san-xi-mang-nut', false, t => { concrete(t, 0); crack(t, [[3, 3], [5, 6], [4, 8], [9, 9], [11, 13], [15, 12]]) })
tile('san-xi-mang-nut-2', false, t => { concrete(t, 0); crack(t, [[0, 12], [3, 11], [6, 13], [7, 10], [12, 9]]) })
tile('san-xi-mang-nut-3', false, t => { concrete(t, 0); crack(t, [[6, 2], [8, 5], [7, 8], [10, 10], [9, 13], [11, 15]]).line(8, 5, 12, 5, 'a') })
tile('san-xi-mang-nut-4', false, t => { concrete(t, 0); crack(t, [[11, 0], [12, 3], [9, 5], [10, 8], [8, 11]]) })
tile('san-xi-mang-vet', false, t => { // vệt ố bậc thang
  concrete(t, 0)
  t.hline(2, 6, 3, 'a').hline(4, 7, 4, 'a').hline(7, 8, 3, 'a').hline(9, 9, 3, 'a').hline(5, 5, 2, 'c').hline(10, 7, 2, 'c')
})
tile('san-be-tong', false, (t, r) => {
  t.rect(0, 0, 16, 16, 'a')
  for (let i = 0; i < 6; i++) blob(t, r, r.int(16), r.int(16), 3 + r.int(4), 'b')
  t.hline(0, 15, 16, 'G').vline(15, 0, 16, 'G').hline(0, 0, 15, 'c').vline(0, 0, 15, 'c')
})
const laNem = (t, r, worn) => {
  t.rect(0, 0, 16, 16, 'n')
  for (const [x, y] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
    t.rect(x, y, 7, 7, 'r')
    t.hline(x, y, 6, 'o').vline(x, y, 6, 'o')
    t.hline(x + 1, y + 6, 6, 'R').vline(x + 6, y + 1, 6, 'R')
  }
  if (worn) {
    t.rect(9, 1, 5, 4, 'R'); t.rect(1, 10, 4, 3, 'R').line(10, 9, 13, 13, 'R')
  }
}
tile('gach-la-nem', false, (t, r) => laNem(t, r, false))
tile('gach-la-nem-2', false, (t, r) => laNem(t, r, true))
tile('gach-hoa', false, t => {
  t.blit(art(`
    yyyyyyyy
    yYYyyyTT
    yYRRyTTt
    yyRoRTty
    yyyRYRyy
    yyTtRoRy
    yTTtyRRY
    yTtyyyYY`, { R: 'r', o: 'y', T: 't', t: 'Y' }))
  const q = t.crop(0, 0, 8, 8)
  t.blit(q.flip(), 8, 0)
  const half = t.crop(0, 0, 16, 8)
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) t.set(x, 15 - y, half.get(x, y))
})

// ---- cỏ trong bồn
const grass = (t, r, n = 13) => {
  t.rect(0, 0, 16, 16, 'f')
  for (let i = 0; i < 4; i++) blob(t, r, r.int(16), r.int(16), 5 + r.int(5), 'F')
  for (let i = 0; i < n; i++) {
    const x = r.int(16), y = r.int(16), c = r() < 0.55 ? 'g' : 'F', lean = r() < 0.5 ? 1 : -1
    t.wrap(x, y, c).wrap(x + lean, y - 1, c)
  }
  t.despeckle(true)
}
tile('co-bon', false, grass)
tile('co-bon-2', false, (t, r) => grass(t, r, 10))
tile('co-bon-3', false, (t, r) => grass(t, r, 6))
tile('co-bon-4', false, (t, r) => {
  grass(t, r, 9)
  t.rect(11, 9, 2, 2, 'y').set(11, 9, 'W')
})
tile('dat-kho', false, (t, r) => {
  t.rect(0, 0, 16, 16, 'n')
  for (let i = 0; i < 5; i++) blob(t, r, r.int(16), r.int(16), 3 + r.int(3), 'U')
  for (let i = 0; i < 3; i++) blob(t, r, r.int(16), r.int(16), 2, 'u')
})

// Viền giữa một vùng trong (cỏ, nước) và nền ngoài. Biên ở x,y = 5 và 10 nên 12 ô ghép khít nhau.
const EDGE_LO = 5, EDGE_HI = 10
const EDGE_SHAPES = {
  'vien-n': (x, y) => y - EDGE_LO, 'vien-s': (x, y) => EDGE_HI - y,
  'vien-w': (x, y) => x - EDGE_LO, 'vien-e': (x, y) => EDGE_HI - x,
  'goc-nw': (x, y) => Math.min(x - EDGE_LO, y - EDGE_LO), 'goc-ne': (x, y) => Math.min(EDGE_HI - x, y - EDGE_LO),
  'goc-sw': (x, y) => Math.min(x - EDGE_LO, EDGE_HI - y), 'goc-se': (x, y) => Math.min(EDGE_HI - x, EDGE_HI - y),
  'lom-nw': (x, y) => Math.max(x - EDGE_LO, y - EDGE_LO), 'lom-ne': (x, y) => Math.max(EDGE_HI - x, y - EDGE_LO),
  'lom-sw': (x, y) => Math.max(x - EDGE_LO, EDGE_HI - y), 'lom-se': (x, y) => Math.max(EDGE_HI - x, EDGE_HI - y),
}
const edgeSet = (prefix, solid, inner, outer, { innerShadow = false, stain = false, curb = ['c', 'W', 'a', 'c'] } = {}) => {
  for (const [key, d] of Object.entries(EDGE_SHAPES)) {
    tile(`${prefix}-${key}`, solid, t => {
      t.blit(outer)
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const v = d(x, y)
        if (v < 0) continue
        if (v >= 2) { t.set(x, y, inner.get(x, y)); continue }
        const facesAway = d(x + 1, y) < v || d(x, y + 1) < v || d(x + 1, y) < 0 || d(x, y + 1) < 0
        t.set(x, y, (facesAway ? curb.slice(2) : curb)[v])
        if (stain && v && hash(`${prefix}${key}${(x + y) >> 2}`) % 3 === 0) t.set(x, y, facesAway ? 'G' : 'a') // ố chỉ ở vòng trong của thành
      }
      // bóng thành bồn đổ sang phải và xuống dưới
      t.shade((x, y) => d(x, y) < 0 && (d(x - 1, y) >= 0 || d(x - 2, y) >= 0 || d(x, y - 1) >= 0))
      if (innerShadow) t.shade((x, y) => d(x, y) >= 2 && (d(x, y - 2) < 2 || d(x - 2, y) < 2))
    })
  }
}
edgeSet('co', false, TT('co-bon'), TT('san-xi-mang'))

// ---- bể cảnh xi măng: nước xanh rêu sẫm, không làm hồ sạch kiểu bể bơi
const water = (t, r, phase) => {
  t.rect(0, 0, 16, 16, 'T')
  for (let i = 0; i < 2; i++) blob(t, r, r.int(16), r.int(16), 5, 'd')
  for (let i = 0; i < 2; i++) {
    const x = r.int(16), y = 3 + i * 7 + r.int(3), w = 3 + r.int(3)
    for (let k = 0; k < w; k++) t.wrap(x + phase + k, y, 'd')
  }
  const x = r.int(16), y = 4 + r.int(8)
  for (let k = 0; k < 3; k++) t.wrap(x - phase + k, y, 't')
  blob(t, r, r.int(16), r.int(16), 3, 'F') // rêu nổi
}
tile('nuoc-ho', true, (t, r) => water(t, r, 0))
tile('nuoc-ho-2', true, (t, r) => water(t, r, 3))
tile('nuoc-ho-3', true, (t, r) => water(t, r, 6))
edgeSet('ho', true, TT('nuoc-ho'), TT('san-xi-mang'), { innerShadow: true, stain: true, curb: ['W', 'c', 'a', 'a'] })

// ---- tường vôi vàng
// Vệt quét vôi: vài nhát ngang so le, dài ngắn khác nhau, lệch đúng một bậc màu, vắt qua mép ô.
// Bản trơn chiếm hơn nửa `mix` nên mật độ không đều, ghép dài không thành cột, không thành con dấu.
const scrape = (t, r, x, y, rows, len = 7) => {
  for (let j = 0; j < rows; j++) {
    const n = 3 + r.int(len), x0 = x + r.int(5) - 2
    for (let k = 0; k < n; k++) t.wrap(x0 + k, y + j, 'y')
    t.wrap(x0 + r.int(n - 1), y + j + 1, 'y').wrap(x0 + 1 + r.int(n - 2), y + j + 1, 'y') // rìa vỡ
  }
}
const wall = (t, r, streak = 0, spots) => {
  t.rect(0, 0, 16, 16, 'Y')
  spots ??= r() < 0.5 ? [[r.int(16), r.int(16), 1 + r.int(2)]] : []
  for (const [x, y, rows, len] of spots) scrape(t, r, x, y, rows, len)
  for (let i = 0; i < streak; i++) t.vline(3 + r.int(10), 3 + r.int(5), 3 + r.int(3), 'u')
  t.despeckle(true)
}
const WALLS = [...Array(7).fill('tuong-voi'), 'tuong-voi-2', 'tuong-voi-3', 'tuong-voi-4', 'tuong-voi-5', 'tuong-voi-6']
tile('tuong-voi', true, (t, r) => wall(t, r, 0, []))
tile('tuong-voi-2', true, (t, r) => wall(t, r, 0, [[2, 9, 2]]))
tile('tuong-voi-3', true, (t, r) => wall(t, r, 1, []))
tile('tuong-voi-4', true, (t, r) => wall(t, r, 0, [[12, 4, 3, 9]]))
tile('tuong-voi-5', true, (t, r) => wall(t, r, 0, [[9, 12, 2], [1, 3, 1]]))
tile('tuong-voi-6', true, (t, r) => wall(t, r, 0, [[5, 6, 1, 10]]))
tile('tuong-voi-giay', true, (t, r) => { // giấy dán dở, không có chữ
  wall(t, r)
  t.rect(3, 3, 8, 8, 'c').rect(3, 3, 7, 7, 'W').hline(3, 11, 8, 'u').vline(11, 4, 8, 'u')
  t.set(9, 9, 'Y').rect(8, 8, 2, 2, 'Y').set(3, 3, 'Y')
  t.hline(5, 5, 4, 'G').hline(5, 7, 3, 'c')
})
tile('tuong-voi-bong', true, (t, r) => { wall(t, r); t.shade((x, y) => y < 4) })
// Vệt ẩm: đỉnh nhấp nhô quanh mức 5px, hai mép ô đúng 5px nên ghép liền mà không lộ gò theo nhịp ô. Rêu là mảng thấp sát chân.
const damp = (t, r, mossy) => {
  wall(t, r, 0, [])
  const bump = Array.from({ length: 6 }, () => r.int(6) - 2)
  for (let x = 0; x < 16; x++) {
    const reach = Math.min(x, 15 - x), h = 5 + Math.max(-reach, Math.min(reach, bump[Math.floor(x / 3)]))
    t.rect(x, 16 - h, 1, h, 'u').rect(x, 18 - h, 1, h - 2, 'U')
  }
  if (mossy) { const x = 3 + r.int(10); flake(t, r, x, 13, 3, 0, 'F'); flake(t, r, x - 1, 12, 1, 0, 'f') }
  t.hline(0, 14, 16, 'U').hline(0, 15, 16, 'e')
}
const WALL_FOOT = ['tuong-voi-am-2', 'tuong-voi-am-3', 'tuong-voi-am-2', 'tuong-voi-am-3', 'tuong-voi-am']
tile('tuong-voi-am', true, (t, r) => damp(t, r, true))
tile('tuong-voi-am-2', true, (t, r) => damp(t, r, false))
tile('tuong-voi-am-3', true, (t, r) => damp(t, r, false))
tile('go-trang', true, (t, r) => {
  wall(t, r)
  t.hline(0, 4, 16, 'W').rect(0, 5, 16, 2, 'W').hline(0, 7, 16, 'c').hline(0, 8, 16, 'a').hline(0, 9, 16, 'u')
  blob(t, r, 5, 7, 2, 'a')
})

// Cửa chớp 2 cánh, ghép 2 ô cao.
const shutterRows = (t, y0, y1) => {
  for (let y = y0; y <= y1; y++) {
    const row = ['t', 'T', 'd'][(y + 16) % 3]
    t.hline(3, y, 4, row).hline(9, y, 4, row)
  }
  t.vline(2, y0, y1 - y0 + 1, 't').vline(7, y0, y1 - y0 + 1, 'T').vline(8, y0, y1 - y0 + 1, 't').vline(13, y0, y1 - y0 + 1, 'T')
  t.vline(1, y0, y1 - y0 + 1, 'n').vline(14, y0, y1 - y0 + 1, 'U')
}
tile('cua-chop-tren', true, (t, r) => {
  wall(t, r)
  t.rect(0, 0, 16, 1, 'c').hline(1, 2, 14, 'U').hline(1, 1, 14, 'n')
  shutterRows(t, 3, 15)
})
tile('cua-chop-duoi', true, (t, r) => {
  wall(t, r)
  shutterRows(t, 0, 10)
  t.hline(1, 11, 14, 'U').rect(0, 12, 16, 1, 'W').hline(0, 13, 16, 'c').hline(1, 14, 15, 'u')
})
const glassRows = (t, y0, y1) => {
  t.rect(2, y0, 12, y1 - y0 + 1, 'v')
  for (let y = y0; y <= y1; y++) for (let x = 2; x < 14; x++) if ((x + y) % 11 < 3) t.set(x, y, 'c')
  for (let y = y0; y <= y1; y++) for (let x = 11; x < 14; x++) t.set(x, y, 'B')
  t.vline(1, y0, y1 - y0 + 1, 't').vline(14, y0, y1 - y0 + 1, 'd').vline(7, y0, y1 - y0 + 1, 't').vline(8, y0, y1 - y0 + 1, 'T')
}
tile('cua-so-tren', true, (t, r) => {
  wall(t, r)
  t.hline(1, 1, 14, 't').hline(1, 2, 14, 'd')
  glassRows(t, 3, 15)
  t.hline(2, 9, 12, 'T')
})
tile('cua-so-duoi', true, (t, r) => {
  wall(t, r)
  glassRows(t, 0, 10)
  t.hline(1, 11, 14, 'd').rect(0, 12, 16, 1, 'W').hline(0, 13, 16, 'c').hline(1, 14, 15, 'u')
})
tile('cua-go-tren', true, (t, r) => {
  wall(t, r)
  t.rect(2, 1, 12, 15, 'n').rect(1, 1, 1, 15, 'c').rect(14, 1, 1, 15, 'a').hline(1, 0, 14, 'W')
  t.rect(3, 3, 4, 13, 'U').rect(9, 3, 4, 13, 'U')
  t.hline(3, 3, 4, 'e').hline(9, 3, 4, 'e').vline(7, 1, 15, 'e')
  t.vline(4, 5, 11, 'n').vline(10, 5, 11, 'n')
})
tile('cua-go', true, (t, r) => {
  wall(t, r)
  t.rect(2, 0, 12, 15, 'n').rect(1, 0, 1, 15, 'c').rect(14, 0, 1, 15, 'a')
  t.rect(3, 0, 4, 6, 'U').rect(9, 0, 4, 6, 'U').rect(3, 8, 4, 6, 'U').rect(9, 8, 4, 6, 'U')
  t.vline(4, 0, 5, 'n').vline(10, 0, 5, 'n').hline(3, 8, 4, 'e').hline(9, 8, 4, 'e').vline(7, 0, 15, 'e')
  t.rect(8, 7, 2, 2, 'Y').set(9, 8, 'u')
  t.hline(0, 15, 16, 'a')
})
tile('hoa-gio', true, t => { // gạch thông gió: lỗ chữ thập tối, cạnh dưới phải trong lỗ bắt nắng
  const hole = (x, y) => { const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5); return (dx < 2 && dy < 6) || (dy < 2 && dx < 6) }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    t.set(x, y, hole(x, y) ? (hole(x + 1, y) && hole(x, y + 1) ? 'e' : 'U') : x === 15 || y === 15 ? 'u' : x === 0 || y === 0 ? 'W' : 'y')
  }
})
tile('lan-can', true, t => {
  t.rect(0, 0, 16, 16, 'U')
  t.hline(0, 1, 16, 'W').hline(0, 2, 16, 'c').hline(0, 3, 16, 'a')
  for (let x = 0; x < 16; x += 4) {
    t.rect(x + 1, 4, 2, 9, 'c').set(x + 1, 4, 'b').set(x + 2, 4, 'b')
    t.rect(x, 7, 4, 3, 'W').vline(x + 3, 7, 3, 'a').vline(x + 1, 11, 2, 'W').vline(x + 2, 11, 2, 'a')
    t.vline(x + 1, 5, 2, 'W')
  }
  t.hline(0, 13, 16, 'W').hline(0, 14, 16, 'c').hline(0, 15, 16, 'a')
})
const column = (t, y0, y1) => {
  t.rect(4, y0, 8, y1 - y0 + 1, 'Y').rect(4, y0, 2, y1 - y0 + 1, 'y').rect(10, y0, 2, y1 - y0 + 1, 'u')
}
tile('hanh-lang', true, (t, r) => {
  t.rect(0, 0, 16, 16, 'U')
  mottle(t, r, 'n', 1, 2, 1)
})
tile('hanh-lang-tren', true, t => { t.blit(TT('hanh-lang')).rect(0, 0, 16, 3, 'e') })
tile('cot-hanh-lang-tren', true, t => {
  t.rect(0, 0, 16, 16, 'U')
  column(t, 0, 15)
  t.rect(3, 0, 10, 2, 'W').hline(3, 2, 10, 'a')
})
tile('cot-hanh-lang', true, t => {
  t.rect(0, 0, 16, 16, 'U').rect(0, 13, 16, 3, 'a').hline(0, 13, 16, 'G')
  column(t, 0, 11)
  t.rect(3, 12, 10, 2, 'u').rect(3, 14, 10, 2, 'U').hline(3, 12, 10, 'U')
})
tile('cau-thang', false, t => {
  for (let y = 0; y < 16; y += 4) t.hline(0, y, 16, 'c').hline(0, y + 1, 16, 'c').hline(0, y + 2, 16, 'b').hline(0, y + 3, 16, 'a')
  for (const [x, y] of [[3, 2], [11, 6], [6, 10]]) t.hline(x, y, 3, 'a')
  t.vline(0, 0, 16, 'a').vline(15, 0, 16, 'G')
})

// ---- mái ngói vảy: mỗi viên 4×4, hàng so le 2px
const SCALE = art(`
  rrrR
  orrR
  rrRe
  ReRR`)
const roof = (t, r) => {
  for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) {
    const dx = (y / 4) % 2 ? 2 : 0
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) t.wrap(x + i + dx, y + j, SCALE.get(i, j))
  }
  for (let i = 0; i < 2; i++) { // viên sậm màu để mái không đều tăm tắp
    const x = r.int(4) * 4, y = r.int(4) * 4, dx = (y / 4) % 2 ? 2 : 0
    for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) t.wrap(x + k + dx, y + j, 'R')
  }
}
// Rêu ngói: mỗi bản một dáng, lõi sẫm pha xanh sáng.
const moss = (t, r, spots) => {
  for (const [x, y, rx, ry] of spots) {
    flake(t, r, x, y, rx, ry, 'F')
    flake(t, r, x - 1, y - 1, Math.max(rx - 1, 0), Math.max(ry - 1, 0), 'f')
  }
}
const eave = t => t.hline(0, 12, 16, 'R').hline(0, 13, 16, 'e').hline(0, 14, 16, 'h').hline(0, 15, 16, 'K')
tile('mai-ngoi', true, roof)
tile('mai-ngoi-2', true, roof)
tile('mai-ngoi-reu', true, (t, r) => { roof(t, r); moss(t, r, [[3, 8, 1, 4], [10, 3, 2, 1]]) })
tile('mai-ngoi-reu-2', true, (t, r) => { roof(t, r); moss(t, r, [[11, 6, 4, 2]]) })
tile('mai-ngoi-reu-3', true, (t, r) => { roof(t, r); moss(t, r, [[2, 3, 2, 2], [13, 12, 2, 1]]) })
tile('mai-ngoi-reu-4', true, (t, r) => { roof(t, r); moss(t, r, [[7, 12, 5, 1], [6, 9, 1, 1]]) })
tile('mai-ngoi-mep', true, (t, r) => { roof(t, r); eave(t) })
tile('mai-ngoi-mep-reu', true, (t, r) => { roof(t, r); moss(t, r, [[5, 11, 3, 0], [13, 10, 1, 0]]); eave(t) })
tile('mai-ngoi-mep-reu-2', true, (t, r) => { roof(t, r); moss(t, r, [[10, 11, 4, 0]]); eave(t) })
const ridge = (t, r) => {
  roof(t, r)
  t.rect(0, 0, 16, 4, 'r').hline(0, 0, 16, 'o').hline(0, 4, 16, 'R').hline(0, 5, 16, 'e')
  for (let x = 0; x < 16; x += 8) t.rect(x, 1, 2, 3, 'R').vline(x + 2, 1, 3, 'o')
}
tile('mai-ngoi-noc', true, ridge)
tile('mai-ngoi-noc-reu', true, (t, r) => { ridge(t, r); moss(t, r, [[4, 7, 3, 1], [12, 8, 2, 1]]) })
const verge = (t, side) => {
  const x = side === 'trai' ? 0 : 14
  t.rect(x, 0, 2, 16, 'c').vline(side === 'trai' ? 0 : 14, 0, 16, 'W').vline(side === 'trai' ? 2 : 13, 0, 16, 'e')
}
for (const side of ['trai', 'phai']) {
  tile(`mai-ngoi-${side}`, true, (t, r) => { roof(t, r); verge(t, side) })
  tile(`mai-ngoi-noc-${side}`, true, (t, r) => { ridge(t, r); verge(t, side) })
  tile(`mai-ngoi-mep-${side}`, true, (t, r) => {
    roof(t, r); verge(t, side); eave(t)
  })
}
tile('mai-ton', true, (t, r) => {
  for (let x = 0; x < 16; x++) t.vline(x, 0, 16, ['v', 'v', 'B', 'B'][x % 4])
  blob(t, r, 5, 3, 3, 'n'); blob(t, r, 10, 11, 4, 'U')
})
tile('mai-ton-mep', true, (t, r) => {
  t.blit(TT('mai-ton'))
  t.rect(0, 12, 16, 2, 'L').hline(0, 14, 16, 'K').hline(0, 15, 16, 'K')
})
tile('rao-sat', true, t => {
  for (let x = 0; x < 16; x += 4) {
    t.vline(x + 1, 2, 11, 'L').vline(x + 2, 2, 11, 'G').rect(x + 1, 0, 2, 2, 'K')
  }
  t.hline(0, 3, 16, 'L').hline(0, 9, 16, 'L')
  t.rect(0, 12, 16, 4, 'c').hline(0, 12, 16, 'W').rect(0, 14, 16, 2, 'a').hline(0, 15, 16, 'G')
})
const gateLeaf = t => {
  for (let x = 1; x < 16; x += 3) t.vline(x, 2, 13, 'L').vline(x + 1, 2, 13, 'G').rect(x, 0, 2, 2, 'K')
  t.hline(0, 3, 16, 'L').hline(0, 4, 16, 'K').hline(0, 12, 16, 'L').hline(0, 13, 16, 'K')
}
tile('cong-sat-phai', true, gateLeaf)
tile('cong-sat-trai', true, t => t.blit(TT('cong-sat-phai'), 0, 0, true))

// ---- trong nhà
// joints: hàng ván nào có mối nối trong ô này. Hai bản san-go nối so le thành ván dài 2 ô.
const wood = (t, r, base, seam, grain, joints = [0, 1, 2, 3], streaks = 4) => {
  t.rect(0, 0, 16, 16, base)
  for (let y = 3; y < 16; y += 4) t.hline(0, y, 16, seam)
  for (const row of joints) t.vline((row * 7 + 3) % 16, row * 4, 3, seam)
  for (let i = 0; i < streaks; i++) {
    const x = r.int(16), y = i * 4 + 1
    for (let k = 0; k < 5; k++) t.wrap(x + k, y, grain)
  }
}
tile('san-go', false, (t, r) => wood(t, r, 'n', 'U', 'U', [0, 2], 1))
tile('san-go-2', false, (t, r) => wood(t, r, 'n', 'U', 'U', [1, 3], 2))
tile('san-khau', false, (t, r) => wood(t, r, 'u', 'U', 'Y'))
tile('san-khau-mep', true, (t, r) => {
  wood(t, r, 'u', 'U', 'Y')
  t.hline(0, 5, 16, 'y').rect(0, 6, 16, 2, 'e').rect(0, 8, 16, 8, 'X')
  for (let x = 1; x < 16; x += 4) t.rect(x, 8, 2, 8, 'x').vline(x + 2, 8, 8, 'e')
})
tile('san-khau-bac', false, t => {
  for (let y = 0; y < 16; y += 5) t.rect(0, y, 16, 3, 'u').hline(0, y, 16, 'Y').rect(0, y + 3, 16, 2, 'U')
  t.vline(0, 0, 16, 'U').vline(15, 0, 16, 'e')
})
tile('tuong-do', true, t => {
  for (let x = 0; x < 16; x++) t.vline(x, 0, 16, ['x', 'X', 'X', 'e', 'X', 'x', 'x', 'X'][x % 8])
})
tile('nen-phong-hoc', false, (t, r) => { // đá mài
  t.rect(0, 0, 16, 16, 'c')
  for (let i = 0; i < 7; i++) blob(t, r, r.int(16), r.int(16), 1, 'b')
  for (let i = 0; i < 3; i++) blob(t, r, r.int(16), r.int(16), 1, 'a')
  blob(t, r, r.int(16), r.int(16), 1, 'G')
  t.hline(0, 15, 16, 'b').vline(15, 0, 16, 'b')
})
tile('nen-ky-tuc', false, (t, r) => {
  t.rect(0, 0, 8, 8, 'c').rect(8, 8, 8, 8, 'c').rect(8, 0, 8, 8, 'b').rect(0, 8, 8, 8, 'b')
  t.hline(0, 7, 16, 'a').hline(0, 15, 16, 'a').vline(7, 0, 16, 'a').vline(15, 0, 16, 'a')
  t.hline(1, 1, 3, 'W').hline(9, 9, 3, 'W')
})
tile('tuong-lop', true, (t, r) => {
  t.rect(0, 0, 16, 16, 'y')
  for (let i = 0; i < 3; i++) blob(t, r, r.int(16), r.int(16), 4, 'W')
  blob(t, r, r.int(16), r.int(16), 2, 'Y')
})
tile('tuong-lop-chan', true, (t, r) => {
  t.blit(TT('tuong-lop'))
  t.hline(0, 5, 16, 'T').rect(0, 6, 16, 9, 't').hline(0, 15, 16, 'T')
  blob(t, r, 4, 9, 3, 'T'); blob(t, r, 11, 12, 2, 'T')
  t.rect(0, 6, 16, 1, 'c')
})
tile('ke-sach', true, (t, r) => {
  t.rect(0, 0, 16, 16, 'e').rect(0, 0, 1, 16, 'n').rect(15, 0, 1, 16, 'U').hline(0, 0, 16, 'n')
  for (const y0 of [1, 9]) {
    let x = 1
    while (x < 15) {
      const w = 1 + r.int(2), h = 4 + r.int(3), c = 'tTXxBvYurcW'[r.int(11)]
      if (r() > 0.12) t.rect(x, y0 + 6 - h, w, h, c).vline(x + w - 1, y0 + 6 - h + 1, h - 1, DARK_LETTER[c])
      x += w
    }
    t.hline(1, y0 + 6, 14, 'n').hline(1, y0 + 7, 14, 'U')
  }
})

// ---------------------------------------------------------------- nhân vật 16×24
// Mọi nhân vật dựng từ cùng một bộ khung nên tỉ lệ, viền và ánh sáng nhất quán. Viền do outline() thêm ở cuối.
const HAIR = {
  ngan: {
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HH.HHH.HHH...
      ...H........H...
      ...H........H...`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ....HHHHHHHH....`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHH.....
      ...HHHHH........
      ...HHHH.........
      ...HHHH.........
      ....HH..........`,
  },
  dung: { // tóc dựng, nhuộm nâu
    down: `
      ................
      ....H..HH..H....
      ...HHHHHHHHHH...
      ...HlllHHHHHH...
      ..HHlHHHHHHHHH..
      ...HH.H.HH.HH...
      ...H........H...`,
    up: `
      ................
      ....H..HH..H....
      ...HHHHHHHHHH...
      ...HlllHHHHHH...
      ..HHlHHHHHHHHH..
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ....HHHHHHHH....`,
    side: `
      ................
      ....H..HH.H.....
      ...HHHHHHHHHH...
      ...HlllHHHHHH...
      ..HHlHHHHHHHHH..
      ..HHHHHHHHH.....
      ...HHHHH........
      ...HHHH.........
      ....HHH.........`,
  },
  duoi: { // tóc dài buộc đuôi ngựa
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHH.HHHHH...
      ..HHH......HHH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..
      ...H........H...`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHppHHHH...
      ...HHHHHHHHHH...
      ....HHHHHHHH....
      ......HHHH......
      ......HHHH......
      ......HHHH......
      .......HH.......`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHH.....
      ..HHHHHH........
      .HHHppH.........
      .HHHHHH.........
      .HHH.HH.........
      .HHH............
      .HHH............
      ..HH............`,
  },
  bui: { // búi tròn nhô rõ sau gáy
    down: `
      ................
      .....HHllHH.....
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HH.HHHH.HH...
      ...H........H...
      ...H........H...`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHKKKKHHH...
      ...HHKllHHKHH...
      ...HHKlHHHKHH...
      ....HHKKKKHH....`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHH.....
      .HHKHHHH........
      .HlHKHH.........
      .HHHKHH.........
      ..HH..HH........`,
  },
  hui: { // húi cao: chỉ một lớp mỏng trên đỉnh, hai bên sát da, trán rộng
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...h........h...
      ...h........h...`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HHHHHHHHHH...
      ...hhhhhhhhhh...
      ...hhhhhhhhhh...
      ....ssssssss....`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...hHHHHHHH.....
      ...hhhh.........
      ...hhh..........`,
  },
  mai: { // rẽ ngôi giữa, dài phủ tai
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HlHHHHHlHH...
      ..HHlHH..HHlHH..
      ..HHH......HHH..
      ..HH........HH..
      ..HH........HH..
      ..H..........H..`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ..HHllHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ...HHHHHHHHHH...`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ..HHllHHHHHHH...
      ..HHHHHHHHH.....
      ..HHHHHHH.......
      ..HHHHHH........
      ..HHHHH.........
      ...HH...........`,
  },
  ngoi: { // tóc rẽ ngôi của người lớn
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HHlllHHHHH...
      ...HlHHHHHHHH...
      ...H....HHHHH...
      ...H........H...
      ...H........H...`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ....HHHHHHHH....`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ...HllHHHHHHH...
      ...HHHHHHH......
      ...HHHHH........
      ...HHHH.........
      ...HHHH.........
      ....HH..........`,
  },
  bob: { // tóc ngang vai
    down: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ..HHllHHHHHHHH..
      ..HHH.HHHH.HHH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..
      ..HH........HH..`,
    up: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ..HHllHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..
      ..HHHHHHHHHHHH..`,
    side: `
      ................
      ................
      ....HHHHHHHH....
      ...HlllHHHHHH...
      ..HHllHHHHHHH...
      ..HHHHHHHHH.....
      ..HHHHHHH.......
      ..HHHHHH........
      ..HHHHHH........
      ..HHHHHH........
      ...HHHH.........`,
  },
}
const HAT = {
  kepi: {
    down: `
      ................
      ...FFFFFFFFFF...
      ..FgfFFFFFFFFF..
      ..FfFFFYYFFFFF..
      ...dddddddddd...
      ...hhhhhhhhhh...
      ...G........G...
      ...G........G...`,
    up: `
      ................
      ...FFFFFFFFFF...
      ..FgfFFFFFFFFF..
      ..FfFFFFFFFFFF..
      ...dddddddddd...
      ...GGGGGGGGGG...
      ...GGGGGGGGGG...
      ...GGGGGGGGGG...
      ...GGGGGGGGGG...
      ....GGGGGGGG....`,
    side: `
      ................
      ...FFFFFFFFF....
      ..FgfFFFFFFFF...
      ..FfFFFFFFFYF...
      ...ddddddddddd..
      ...GGGGG....hhh.
      ...GGGGG........
      ...GGGG.........
      ...GGGG.........
      ....GG..........`,
  },
  non: { // nón lá, che hết tóc, vòng nan nhạt dần xuống
    down: `
      ................
      .......Yu.......
      .....yyYuuu.....
      ....yyYYYuuu....
      ...yyuuuuuuuu...
      ..yyYYYYYYYYuu..
      .yyYYYYYYYYYYuu.
      ..uUUUUUUUUUUU..`,
    up: `
      ................
      .......Yu.......
      .....yyYuuu.....
      ....yyYYYuuu....
      ...yyuuuuuuuu...
      ..yyYYYYYYYYuu..
      .yyYYYYYYYYYYuu.
      ..uUUUUUUUUUUU..
      ...hhhhhhhhhh...
      ...hhhhhhhhhh...
      ....hhhhhhhh....`,
    side: `
      ................
      .......Yu.......
      .....yyYuuu.....
      ....yyYYYuuu....
      ...yyuuuuuuuu...
      ..yyYYYYYYYYuu..
      .yyYYYYYYYYYYuu.
      ..uUUUUUUUUUUU..
      ...hhhh.........
      ...hhh..........
      ....hh..........`,
  },
  'mu-bao-hiem': { // vỏ tròn cao hơn đầu, vành sáng ngang trán, quai vẽ ở `after`
    down: `
      ................
      .....xxxxxx.....
      ....xooxxxxX....
      ...xooxxxxxxX...
      ...xoxxxxxxxX...
      ...xoxxxxxxXX...
      ...cWWcccccca...`,
    up: `
      ................
      .....xxxxxx.....
      ....xooxxxxX....
      ...xooxxxxxxX...
      ...xoxxxxxxxX...
      ...xoxxxxxxXX...
      ...XXXXXXXXXX...
      ...hhhhhhhhhh...
      ...hhhhhhhhhh...
      ....hhhhhhhh....`,
    side: `
      ................
      .....xxxxxx.....
      ....xooxxxxX....
      ...xooxxxxxxX...
      ...xoxxxxxxxX...
      ...xoxxxxxxXX...
      ...XXXXXcWWWWc..
      ...hhhh.........
      ...hhh..........
      ....hh..........`,
  },
  'mu-cu-nhan': { // mặt mũ sáng hơn áo, 1px mực tách mũ với tóc
    down: `
      ................
      ......LGGL......
      ...LLLLLLLLLL...
      .LLLLLLLLLLLLYY.
      ...hhhhhhhhhhY..
      ...KKKKKKKKKKY..
      ...H........HY..
      ...H........H...`,
    up: `
      ................
      ......LGGL......
      ...LLLLLLLLLL...
      .LLLLLLLLLLLLYY.
      ...hhhhhhhhhhY..
      ...KKKKKKKKKKY..
      ...HHHHHHHHHHY..
      ...HHHHHHHHHH...
      ...HHHHHHHHHH...
      ....HHHHHHHH....`,
    side: `
      ................
      ......LGGL......
      ...LLLLLLLLLL...
      .YLLLLLLLLLLLLL.
      .Y.hhhhhhhhhh...
      .Y.KKKKKKKK.....
      ...HHHHHH.......
      ...HHHHH........
      ...HHHH.........
      ....HH..........`,
  },
}

// f: 0 đứng, 1 và 2 hai bước chân. Bước chân hạ thân 1px cho có nhịp.
const human = (o, view, f) => {
  const g = new Img(16, 24)
  const bob = f ? 1 : 0, ty = 11 + bob, hy = 2 + bob
  const top = o.top, topS = o.topS ?? DARK_LETTER[top], topL = o.topL ?? top
  const bot = o.bot, botS = o.botS ?? DARK_LETTER[bot], shoe = o.shoe ?? 'h'
  const skin = o.skin ?? 's', skinS = o.skinS ?? 'S'
  const hem = o.hem ?? 16

  // chân
  if (view === 'side') {
    const leg = (x, c, s, foot) => {
      g.rect(x, 17, 3, 4, c).vline(x + 2, 17, 4, s)
      g.rect(x, 21, 3, 2, foot).set(x + 3, 22, foot)
      if (o.sandal) g.hline(x, 21, 3, skin) // chân trần trên dép
    }
    if (f === 0) leg(6, bot, botS, shoe)
    if (f === 1) { leg(4, botS, botS, DARK_LETTER[shoe]); leg(8, bot, botS, shoe) }
    if (f === 2) { leg(8, botS, botS, DARK_LETTER[shoe]); leg(4, bot, botS, shoe) }
  } else {
    const leg = (x, end) => {
      g.rect(x, 17, 3, end - 17, bot).vline(x + 2, 17, end - 17, botS)
      g.rect(x, end, 3, 2, shoe)
      if (o.sandal) g.hline(x, end, 3, skin)
    }
    leg(5, f === 2 ? 19 : 21); leg(8, f === 1 ? 19 : 21)
  }

  // thân
  const hemY = hem + (hem > 16 ? 0 : bob)
  if (view === 'side') {
    g.rect(5, ty, 6, hemY - ty + 1, top).vline(5, ty, hemY - ty + 1, topL).rect(9, ty, 2, hemY - ty + 1, topS)
    if (hem > 16) { // vạt dài xoè nhẹ theo bước chân
      const back = f === 1 ? 3 : 4, front = f === 1 ? 12 : 11
      for (let y = 16; y <= hemY; y++) {
        const k = (y - 16) / (hemY - 16 || 1)
        const a = Math.round(5 + (back - 5) * k), b = Math.round(10 + (front - 10) * k)
        g.hline(a, y, b - a + 1, top).set(a, y, topL).set(b, y, topS)
      }
    }
    const dx = f === 1 ? 2 : f === 2 ? -2 : 0, armEnd = ty + 4
    g.rect(7, ty + 1, 2, 2, topS)
    g.rect(7 + Math.sign(dx), ty + 3, 2, armEnd - ty - 3, o.sleeve === 'long' ? topS : skin)
    g.rect(7 + dx, armEnd, 2, 2, skin).vline(8 + dx, armEnd, 2, skinS)
    if (o.sleeve !== 'long') g.rect(7 + Math.sign(dx), ty + 3, 2, 1, topS)
  } else {
    g.rect(5, ty, 6, hemY - ty + 1, top)
    if (hem > 16) {
      for (let y = 16; y <= hemY; y++) {
        const k = Math.round((y - 16) / (hemY - 16 || 1) * 1.6)
        g.hline(5 - k, y, 6 + 2 * k, top).set(5 - k, y, topL).set(10 + k, y, topS)
      }
      if (f) g.hline(f === 1 ? 7 : 5, hemY, 4, topS)
    }
    g.vline(5, ty, hem > 16 ? 5 : hemY - ty + 1, topL).vline(10, ty, hemY - ty + 1, topS)
    if (hem <= 16) g.hline(5, hemY, 6, topS)
    const arm = (x, swing, shade) => {
      const end = ty + 3 + swing
      g.rect(x, ty, 2, 3, top).vline(x + (shade ? 1 : 0), ty, 3, shade ? topS : topL)
      g.rect(x, ty + 3, 2, Math.max(swing + 1, 0), o.sleeve === 'long' ? top : skin)
      g.rect(x, end + 1, 2, 2, skin).vline(x + 1, end + 1, 2, skinS)
      if (o.sleeve === 'long') g.vline(x + (shade ? 1 : 0), ty + 3, Math.max(swing + 1, 0), shade ? topS : topL)
    }
    arm(3, f === 1 ? -1 : f === 2 ? 1 : 0, false)
    arm(11, f === 1 ? 1 : f === 2 ? -1 : 0, true)
  }
  o.body?.(g, view, f, ty)

  // đầu
  g.rect(3, hy + 1, 10, 7, skin).rect(4, hy, 8, 9, skin)
  g.vline(12, hy + 1, 7, skinS).hline(5, hy + 8, 7, skinS)
  const dy = o.eyeDy ?? 0
  if (view === 'down') {
    g.vline(5, hy + 4 + dy, 2, 'h').vline(10, hy + 4 + dy, 2, 'h')
    g.hline(7, hy + 7, 2, o.smile ? 'e' : 'S')
    if (o.smile && !dy) g.set(6, hy + 6, 'S').set(9, hy + 6, 'S')
    if (o.blush) g.set(4, hy + 6, o.blush).set(11, hy + 6, o.blush)
    if (o.glasses) g.rect(4, hy + 4, 3, 2, 'c').rect(9, hy + 4, 3, 2, 'c').hline(4, hy + 3, 3, 'L').hline(9, hy + 3, 3, 'L').hline(7, hy + 4, 2, 'L').vline(5, hy + 4, 2, 'h').vline(10, hy + 4, 2, 'h')
  }
  if (view === 'side') {
    // mắt cách tóc 1px da; miệng 1px, lùi khỏi mép mặt. Mắt bị nón đẩy xuống thì chỉ cao 1px để không chạm miệng.
    g.vline(11, hy + 4 + dy, dy ? 1 : 2, 'h').set(dy > 1 ? 10 : 11, hy + 7 + (dy > 1 ? 1 : 0), o.smile ? 'e' : 'S')
    g.vline(7, hy + 4, 2, skinS)
    g.vline(13, hy + 5, 2, skin) // sống mũi
    if (o.blush) g.set(9, hy + 6, o.blush)
    if (o.glasses) g.rect(10, hy + 4, 3, 2, 'c').hline(10, hy + 3, 3, 'L').hline(6, hy + 4, 4, 'L').vline(11, hy + 4, 2, 'h')
  }
  if (o.headCut) g.rect(0, 0, 16, o.headCut + bob, '.') // nón che hết đỉnh đầu
  const hairSet = o.hat ? HAT[o.hat] : HAIR[o.hair]
  g.blit(art(hairSet[view], { H: o.hairC ?? 'h', l: o.hairL ?? 'L' }), 0, bob)
  o.after?.(g, view, f, ty, hy)
  return g.outline()
}

// Phụ kiện vẽ thêm lên thân
const backpack = (g, view, f, ty) => {
  if (view === 'down') g.rect(5, ty, 1, 4, 't').rect(10, ty, 1, 4, 'T')
  if (view === 'up') {
    g.rect(4, ty, 8, 6, 't').hline(4, ty, 8, 't').vline(4, ty, 6, 'c').rect(10, ty, 2, 6, 'T').hline(4, ty + 5, 8, 'T')
    g.rect(6, ty + 3, 4, 2, 'T').hline(6, ty + 3, 4, 'd')
  }
  if (view === 'side') g.rect(2, ty, 3, 5, 't').vline(2, ty, 5, 'c').hline(2, ty + 4, 3, 'T').vline(5, ty, 2, 'T').vline(9, ty, 3, 'T')
}
const collar = c => (g, view, f, ty) => {
  if (view === 'down') g.set(6, ty, c).set(9, ty, c).hline(7, ty + 1, 2, c)
  if (view === 'side') g.hline(8, ty, 3, c)
}
const buttons = c => (g, view, f, ty) => {
  if (view === 'down') for (let y = ty + 1; y < ty + 5; y += 2) g.rect(7, y, 2, 1, c)
}
const lanyard = (g, view, f, ty) => { // dây chữ V rộng, thẻ nằm ngang ngực để không đọc thành cà vạt
  if (view === 'down') { g.line(5, ty, 7, ty + 3, 'B').line(10, ty, 8, ty + 3, 'B'); g.rect(6, ty + 3, 4, 2, 'Y').hline(7, ty + 4, 2, 'U') }
  if (view === 'side') { g.line(9, ty, 9, ty + 3, 'B'); g.rect(9, ty + 3, 2, 2, 'Y') }
}
const belt = c => (g, view, f, ty) => { g.hline(5, ty + 5, 6, c) }
// Áo dài: tà trước và tà sau xẻ từ hông tới gần mắt cá, khe hở lộ quần trắng.
const aoDai = (g, view, f, ty) => {
  const hip = ty + 5, sway = f === 1 ? 1 : f === 2 ? -1 : 0, end = 21
  if (view === 'side') {
    const back = f ? 3 : 4, front = f ? 10 : 9
    g.rect(back, hip, 2, end - hip, 'N').vline(back, hip, end - hip, 'B')
    g.rect(front, hip, 2, end - hip, 'B').vline(front + 1, hip, end - hip, 'N')
    return
  }
  // tà phía sau thò ra hai bên, tà phía trước phủ giữa, chân lộ ở hai khe
  g.vline(4, hip + 1, end - hip - 1, 'N').vline(11, hip + 1, end - hip - 1, 'N')
  for (let y = hip; y < end; y++) {
    const d = y >= hip + 3 ? sway : 0
    g.hline(6 + d, y, 4, 'B').set(6 + d, y, 'v').set(9 + d, y, 'N')
  }
}
const all = (...fns) => (...a) => fns.forEach(fn => fn(...a))
const hand = (art0, dxDown, dxSide) => (g, view, f, ty) => { // đồ cầm tay phải, đung đưa theo bước
  const y = ty + 5 + (f === 1 ? 1 : 0)
  if (view === 'down') g.blit(art0, dxDown, y)
  if (view === 'side') g.blit(art0, dxSide + (f === 1 ? 2 : f === 2 ? -2 : 0), y)
}
const CAP = art(`
  .nn.
  nnnU
  nnYU
  UUUU`)

// [MẪU] hero theo DESIGN.md: đổi màu ở đây cho giống chủ dự án.
const CAST = {
  hero: { hair: 'ngan', top: 'W', topS: 'c', bot: 'N', botS: 'K', shoe: 'c', body: backpack },
  'hero-cn': {
    hair: 'ngan', hat: 'mu-cu-nhan', hairC: 'h', top: 'h', topS: 'K', topL: 'L', bot: 'N', botS: 'K', shoe: 'K', hem: 21, sleeve: 'long', smile: true,
    body: (g, view, f, ty) => {
      if (view === 'down') g.vline(6, ty, 6, 'x').vline(9, ty, 6, 'x').vline(7, ty, 4, 'W').vline(8, ty, 4, 'c').hline(6, ty + 5, 4, 'X').vline(7, ty + 6, 3, 'L')
      if (view === 'side') g.vline(9, ty, 6, 'x').vline(10, ty, 6, 'X').vline(6, ty + 3, 20 - ty - 3, 'L') // nếp áo
      if (view === 'up') { // cổ trắng và dải đỏ dài xuống lưng
        g.hline(6, ty, 4, 'W').rect(5, ty + 1, 6, 2, 'x').rect(6, ty + 3, 4, 2, 'x').rect(7, ty + 5, 2, 2, 'X')
        g.vline(5, ty + 4, 16 - ty, 'L').vline(10, ty + 4, 16 - ty, 'L')
      }
    },
  },
  'npc-bao-ve': {
    hair: 'ngan', hat: 'kepi', top: 'F', topL: 'f', topS: 'd', bot: 'F', botS: 'd', sleeve: 'long', smile: true,
    body: all(belt('h'), (g, view, f, ty) => {
      if (view === 'down') g.hline(3, ty, 2, 'Y').hline(11, ty, 2, 'Y').rect(6, ty + 1, 1, 2, 'd').rect(7, ty + 2, 2, 1, 'Y')
    }),
    after: (g, view, f, ty, hy) => { if (view === 'down') g.hline(6, hy + 6, 4, 'G') }, // ria
  },
  'npc-gac-cua': { hair: 'hui', hairC: 'L', hairL: 'G', top: 'W', topS: 'c', bot: 'h', botS: 'K', shoe: 'K', sleeve: 'long', body: all(belt('L'), lanyard) },
  'npc-co-giao': {
    hair: 'bui', top: 'B', topS: 'N', topL: 'v', bot: 'W', botS: 'c', shoe: 'n', sandal: true, sleeve: 'long', blush: 'o', hairL: 'L', smile: true,
    body: aoDai,
    after: (g, view, f, ty, hy) => { // cổ đứng
      if (view === 'down') g.hline(6, hy + 8, 4, 'v').set(9, hy + 8, 'N').hline(7, ty, 2, 'v')
      if (view === 'up') g.hline(6, hy + 9, 4, 'N')
      if (view === 'side') g.hline(7, hy + 8, 3, 'v').set(9, hy + 8, 'N')
    },
  },
  'npc-tra-da': {
    hat: 'non', top: 'y', topS: 'Y', topL: 'W', bot: 'h', botS: 'K', shoe: 'n', sandal: true, eyeDy: 2, sleeve: 'long', hem: 17, headCut: 5, blush: 'o', smile: true,
    body: (g, view, f, ty) => {
      const wide = (x, w, top) => g.rect(x, top, w, 21 - top, 'h') // quần ống rộng
      if (view !== 'side') {
        if (f !== 2) wide(4, 4, 18)
        if (f !== 1) wide(8, 4, 18)
      } else if (!f) wide(5, 5, 18)
      if (view === 'down') { // cổ tròn, hai túi ở vạt dưới
        g.hline(6, ty, 4, 's').hline(7, ty + 1, 2, 's').set(6, ty + 1, 'u').set(9, ty + 1, 'u').hline(7, ty + 2, 2, 'u')
        g.hline(5, ty + 4, 2, 'Y').hline(9, ty + 4, 2, 'Y')
      }
      if (view === 'side') g.hline(9, ty, 2, 's').hline(6, ty + 4, 2, 'Y')
    },
    after: (g, view, f, ty, hy) => { // tóc đen thò dưới nón
      if (view === 'down') g.vline(3, hy + 6, 3, 'h').vline(12, hy + 6, 3, 'h').rect(3, hy + 9, 2, 2, 'h').rect(11, hy + 9, 2, 2, 'h')
      if (view === 'side') g.rect(3, hy + 8, 3, 3, 'h')
      if (view === 'up') g.rect(5, hy + 9, 6, 2, 'h')
    },
  },
  'npc-ban-nam': { hair: 'dung', hairC: 'h', hairL: 'L', top: 'o', topS: 'R', topL: 'o', bot: 'B', botS: 'N', shoe: 'W', smile: true, body: collar('R') },
  'npc-ban-nu': { hair: 'duoi', hairC: 'h', top: 'p', topS: 'P', topL: 'p', bot: 'v', botS: 'B', shoe: 'W', blush: 'o', smile: true, body: collar('P') },
  'npc-ban-mu': {
    hair: 'ngan', hat: 'mu-bao-hiem', top: 'T', topS: 'd', topL: 't', bot: 'n', botS: 'U', shoe: 'L', eyeDy: 1,
    body: all(collar('d'), hand(CAP, 11, 9)),
    after: (g, view, f, ty, hy) => { // quai từ thành mũ xuống cằm
      if (view === 'down') g.vline(3, hy + 5, 3, 'L').vline(12, hy + 5, 3, 'L').set(4, hy + 7, 'L').set(11, hy + 7, 'L').hline(5, hy + 8, 6, 'L')
      if (view === 'side') g.vline(8, hy + 5, 4, 'L')
    },
  },
  'npc-thay': {
    hair: 'ngoi', hairC: 'G', hairL: 'a', top: 'c', topS: 'a', topL: 'W', bot: 'L', botS: 'N', shoe: 'e', sleeve: 'long', glasses: true,
    body: all(collar('b'), belt('e'), (g, view, f, ty) => { if (view === 'down') g.vline(7, ty + 1, 4, 'B').vline(8, ty + 1, 4, 'N') }, hand(CAP, 11, 9)),
  },
  'npc-thu-thu': {
    hair: 'bob', hairC: 'G', hairL: 'a', top: 't', topS: 'T', topL: 't', bot: 'U', botS: 'e', shoe: 'h', sleeve: 'long', glasses: true, hem: 18,
    body: (g, view, f, ty) => { if (view === 'down') g.hline(7, ty, 2, 'W').vline(7, ty + 1, 5, 'T') },
  },
  'npc-khach': { hair: 'mai', top: 'v', topS: 'B', topL: 'c', bot: 'L', botS: 'N', shoe: 'c', sleeve: 'long', body: collar('B') },
}

const FRAMES = new Map() // tên frame → Img
const ALIAS = new Map()  // tên ngắn → frame
for (const [id, o] of Object.entries(CAST)) {
  for (const f of [0, 1, 2]) {
    FRAMES.set(`${id}-down-${f}`, human(o, 'down', f))
    FRAMES.set(`${id}-up-${f}`, human(o, 'up', f))
    const side = human(o, 'side', f)
    FRAMES.set(`${id}-right-${f}`, side)
    FRAMES.set(`${id}-left-${f}`, side.flip())
  }
  ALIAS.set(id, `${id}-down-0`) // story.js dùng npc-bao-ve làm sprite đứng yên
}
FRAMES.set('npc-meo', new Img(16, 11).blit(art(`
  .Y..Y.........
  .YYYY.......YY
  YYYYYY.......Y
  YhYYhY.......Y
  YYssYYuYYuYYYY
  .YYYYYuYYuYYYu
  .YYYYYYYYYYYYu
  ..ss.ss.ss.ss.`), 1, 1).outline())

// ---------------------------------------------------------------- vật phẩm 16×16
const poly = (g, pts, c) => {
  const ys = pts.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys)
  for (let y = lo; y <= hi; y++) {
    const xs = []
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]
      if ((p[1] <= y && q[1] > y) || (q[1] <= y && p[1] > y)) xs.push(p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0]))
    })
    xs.sort((m, n) => m - n)
    for (let k = 0; k + 1 < xs.length; k += 2) g.hline(Math.round(xs[k]), y, Math.round(xs[k + 1]) - Math.round(xs[k]) + 1, c)
  }
  return g
}

// Tờ giấy lót lệch xuống phải, chỉ lộ một góc dưới phải có tam giác lật. Frame 1 gió lật cao hơn.
const pageUnder = lifted => {
  const g = new Img(16, 16), f = lifted ? 5 : 3
  poly(g, [[4, 4], [14, 4], [14, 14 - f], [14 - f, 14], [4, 14]], 'W')
  poly(g, [[14 - f, 14 - f], [14, 14 - f], [14 - f, 14]], 'b')
  g.hline(14 - f, 14 - f, f + 1, 'a').vline(14 - f, 14 - f, f + 1, 'a')
  return g.outline()
}
const ITEMS = {
  'item-anh': art(`
    WWWWWWWWWc
    WvvvvvvvWc
    WvhvvhhvWc
    WvsvvssvWc
    WxxxvBBvWc
    WxxxvBBvWc
    WfffgfffWc
    WFFFFFFFWc
    WWWWWWWWWc
    WWWWWWWWWc
    ccccccccca`),
  'item-thu': art(`
    xxBBxxBBxxBB
    xWaWWWWWWaWB
    BWWaWWWWaWWx
    BWWWaWWaWWWx
    xWWWWaaWWWWB
    xWWWWWWWWWWB
    BWWWWWWWxxWx
    BBxxBBxxBBxx`),
  'item-the-sv': art(`
    tttttttttttt
    TTTTTTTTTTTT
    WWWWWWWWWWWW
    WvvvvWGGGGGW
    WvhhvWWWWWWW
    WvssvWGGGGWW
    WvBBvWWWWWWW
    WvBBvWLLLWWW
    WWWWWWWWWWWW`),
  'item-sach': art(`
    BBNWWWWWWc
    BvNWccccWc
    BvNWWWWWWc
    BvNWGGGGWc
    BvNWWWWWWc
    BvNWGGGWWc
    BvNWWWWWWc
    BvNWGGGGWc
    BvNWWWWWWc
    BBNWWWWWWc
    NNNcccccca`),
  'item-tra-da': art(`
    ......xx.
    .....xx..
    ....xX...
    WWWWxWWWW
    WcWxWWcWa
    WWcxWcWWa
    cWYXuuWca
    cYYXuuuua
    .YuXuuuU.
    .YuuXuuU.
    .YuuuuuU.
    ..YuuuU..
    ..ccaaa..`),
  'item-ve-xe': art(`
    yyyyyyyy
    yxxxxxxy
    yxxxxxxy
    yyyyyyyy
    yGGGGGyy
    yyyyyyyy
    yGGGGyyy
    yyyyyyyy
    yyyLLyyy
    yyyyyyyy
    yGyGGyGy`),
  'item-usb': art(`
    vvvvvvvv.....
    BBBBBBBNWWWWc
    BvvBBBBNWLWLa
    BBBBBBBNWWWWa
    NNNNNNNN.....`),
  'item-mu-cu-nhan': art(`
    .....LL.....
    ...LLhhLL...
    .LLhhhhhhhh.
    Lhhhhhhhhhhh
    .hhhhYYhhhY.
    ...hhhhhh.Y.
    ...hhhhhh.Y.
    ...KhhhhK.Y.
    ...KKKKKKYY.`),
  'item-bo-hoa': art(`
    ..xxo..YY.x.
    .xoox.yYYxxo
    .xxox.YuYxox
    ..xxfgfYgxx.
    .yYgfgxxfgf.
    .YufgxoxgF..
    ..fFgxxfgF..
    ...uunnU....
    ...uuunU....
    ....unnU....
    ....uuU.....
    ....unU.....`),
}
const itemFrame = (a, lifted) => {
  const pad = new Img(a.w + 2, a.h + 2).blit(a, 1, 1).outline()
  const y = Math.max(0, (11 - pad.h) >> 1) // vật cao sát đỉnh thì chỉ góc giấy động, vật thấp nhún thêm 1px
  return new Img(16, 16).blit(pageUnder(lifted)).blit(pad, 0, lifted && y ? y - 1 : y)
}
for (const [name, a] of Object.entries(ITEMS)) {
  FRAMES.set(`${name}-0`, itemFrame(a, false))
  FRAMES.set(`${name}-1`, itemFrame(a, true))
  ALIAS.set(name, `${name}-0`)
}

const flying = [
  [[2, 4], [13, 2], [14, 12], [3, 14]],
  [[1, 7], [11, 2], [14, 9], [5, 14]],
  [[1, 9], [14, 5], [14, 7], [2, 11]],
  [[3, 3], [14, 6], [12, 13], [1, 10]],
]
flying.forEach((pts, i) => {
  const g = new Img(16, 16)
  poly(g, pts, 'W')
  const [p, q, s, t] = pts
  for (const k of [0.3, 0.6]) {
    const ax = p[0] + (t[0] - p[0]) * k, ay = p[1] + (t[1] - p[1]) * k, bx = q[0] + (s[0] - q[0]) * k, by = q[1] + (s[1] - q[1]) * k
    if (i !== 2) g.line(Math.round(ax) + 1, Math.round(ay), Math.round(bx) - 1, Math.round(by), 'c')
  }
  FRAMES.set(`trang-bay-${i}`, g.outline())
})
const pageKep = lifted => { // chỉ đỏ khâu thẳng dọc gáy trái, thắt nơ ở góc dưới
  const g = new Img(16, 16), y0 = lifted ? 1 : 2
  g.rect(2, y0, 12, 13, 'y').rect(3, y0 + 1, 10, 11, 'W')
  for (const k of [3, 6, 9]) g.hline(6, y0 + k, 6, 'c')
  g.vline(4, y0, 11, 'x')
  g.blit(art(`
    x.x
    .X.
    x.x`), 3, y0 + 10)
  return g.outline()
}
FRAMES.set('trang-kep-0', pageKep(false))
FRAMES.set('trang-kep-1', pageKep(true))
ALIAS.set('trang-kep', 'trang-kep-0')

// ---------------------------------------------------------------- cây
// Tán lá = nhiều cụm nhỏ, cụm phía trên trái sáng, dưới phải tối, nên đọc được khối mà không phẳng.
const canopy = (g, r, lobes, { dark = 'F', mid = 'f', light = 'g', spike = 0 } = {}) => {
  for (const [cx, cy, rx, ry] of lobes) {
    g.disc(cx, cy, rx, ry, dark)
    const n = Math.round((rx + ry) * 2.2)
    for (let i = 0; i < n; i++) { // mép lá
      const a = (i / n) * Math.PI * 2 + r()
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry
      if (spike) g.line(Math.round(x), Math.round(y), Math.round(x + Math.cos(a) * spike), Math.round(y + Math.sin(a) * spike + 1), dark)
      else g.disc(x, y, 1.4, 1.2, dark)
    }
  }
  for (const [cx, cy, rx, ry] of lobes) {
    const clumps = []
    const n = Math.round(rx * ry * 0.42)
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r())
      const x = cx + Math.cos(a) * d * rx * 0.86, y = cy + Math.sin(a) * d * ry * 0.86
      clumps.push({ x, y, tone: ((x - cx) / rx) * 0.55 + (y - cy) / ry })
    }
    clumps.sort((p, q) => p.y - q.y)
    for (const { x, y, tone } of clumps) {
      if (tone > 0.5) continue
      g.disc(x, y, 1.8, 1.3, mid)
      if (tone < -0.15) g.disc(x - 0.6, y - 0.6, 1.1, 0.6, light)
    }
  }
  return g.despeckle()
}
const trunk = (g, x, y, w, h, { base = 8, lit = 'n', mid = 'U', dark = 'e' } = {}) => {
  g.rect(x, y, w, h, mid).vline(x, y, h, lit).vline(x + w - 1, y, h, dark)
  if (w > 3) g.vline(x + w - 2, y, h, dark)
  // gốc loe, quét vôi trắng, mép vôi lệch 1px giữa thân
  const bot = y + h - 1, top = bot - base + 1
  for (let j = top; j <= bot; j++) {
    const k = j === bot ? 2 : j >= bot - 2 ? 1 : 0
    g.hline(x - k, j, w + 2 * k, 'W').rect(x + w + k - 2, j, 2, 1, 'c')
  }
  g.rect(x + (w >> 1), top, w - (w >> 1), 1, mid).hline(x, top, w >> 1, 'c')
  return g
}

// Lá xoè tới sát khung thì cắt bớt, chừa chỗ 1px cho viền.
const inset = g => g.rect(0, 0, g.w, 1, '.').rect(0, 0, 1, g.h, '.').rect(g.w - 1, 0, 1, g.h, '.')
// Một tầng tán: dày, mép dưới phẳng, mép trên lởm chởm, lá đỏ rải từng cụm 1-2 pixel.
const tierBang = (g, r, top, bottom, x0, x1) => {
  const t = new Img(g.w, g.h), cx = (x0 + x1) / 2, half = (x1 - x0) / 2, h = bottom - top
  canopy(t, r, [[cx - half * 0.5, bottom - h * 0.4, half * 0.5, h * 0.42], [cx + half * 0.08, bottom - h * 0.56, half * 0.62, h * 0.46], [cx + half * 0.52, bottom - h * 0.36, half * 0.46, h * 0.36]], { spike: 2 })
  for (let i = 0; i < 9; i++) {
    const x = x0 + 2 + r.int(x1 - x0 - 4), y = top + 2 + r.int(h - 3), c = 'Rro'[r.int(3)]
    if (t.get(x, y) < 0 || t.get(x + 1, y) < 0) continue
    t.set(x, y, c)
    if (r() < 0.6) t.set(x + 1, y, r() < 0.5 ? c : 'R')
  }
  return g.blit(t.rect(0, bottom + 1, g.w, g.h, '.'))
}
// tiers: [đỉnh, đáy, trái, phải]. Các tầng lệch nhau, khe không đều, lá chùm nối hai tầng để không rời thành khay.
const cayBang = (seed, tiers, bridges) => {
  const r = rng(hash(seed)), g = new Img(48, 64)
  trunk(g, 21, 8, 6, 54, { base: 9 })
  for (const [top, bottom, x0, x1] of tiers) { // cành xoè, chạc ló vào tán
    const y = bottom - 2
    g.line(23, y + 3, x0 + 4, y, 'U').line(23, y + 4, x0 + 5, y + 1, 'e').line(24, y + 3, x1 - 4, y, 'U').line(24, y + 4, x1 - 5, y + 1, 'e')
  }
  for (const [x, y, rx, ry] of bridges) canopy(g, r, [[x, y, rx, ry]])
  for (const tier of tiers) tierBang(g, r, ...tier)
  return inset(g).outline()
}
const cayXaCu = () => {
  const r = rng(hash('cay-xa-cu')), g = new Img(48, 64)
  trunk(g, 19, 22, 10, 40, { base: 9 })
  for (let y = 26; y < 52; y += 4) { g.hline(21 + (y % 3), y, 3, 'e'); g.hline(24 - (y % 2), y + 2, 2, 'n') }
  g.line(23, 34, 12, 26, 'U').line(24, 32, 37, 24, 'U')
  canopy(g, r, [[23, 15, 20, 12], [11, 20, 9, 7], [36, 20, 9, 7], [24, 8, 13, 6]])
  return g.outline()
}
const cayPhuong = () => { // tán dù xoè rộng và dẹt, mép dưới gần phẳng, vài quả dẹt treo thưa dưới tán
  const r = rng(hash('cay-phuong')), c = new Img(48, 64), g = new Img(48, 64)
  canopy(c, r, [[24, 14, 21, 7], [10, 17, 8, 4], [37, 17, 8, 4], [20, 8, 12, 3], [31, 9, 9, 3]], { spike: 2.5 })
  for (let x = 0; x < 48; x++) c.rect(x, 22 + (hash(`phuong${x >> 2}`) % 2), 1, 42, '.')
  trunk(g, 21, 18, 6, 44, { base: 7, lit: 'U', mid: 'U', dark: 'e' })
  g.line(22, 30, 12, 21, 'U').line(23, 31, 13, 21, 'e').line(26, 30, 36, 21, 'U').line(25, 31, 35, 21, 'e')
  const pods = [[6, 26, 6, 1], [15, 29, 7, -1], [29, 27, 5, 1], [36, 30, 7, -1], [42, 26, 6, -1]]
  for (const [x, y, len, tilt] of pods) { // quả dẹt 2px, hơi nghiêng, treo so le và cách hẳn mép tán
    for (let k = 0; k < len; k++) {
      const px = x + Math.round((k / len) * 2 * tilt)
      g.rect(px, y + k, 2, 1, k < 2 ? 'n' : 'U').set(px + 1, y + k, 'e')
    }
  }
  const o = g.blit(inset(c)).outline()
  for (const [x, y] of pods) o.vline(x, 22, y - 22, 'K') // cuống 1px vẽ sau viền, để không thành rễ phụ
  return o
}
const cayBangLang = () => {
  const r = rng(hash('cay-bang-lang')), g = new Img(40, 64)
  g.rect(18, 28, 5, 34, 'a').vline(18, 28, 34, 'c').vline(22, 28, 34, 'G').vline(21, 34, 9, 'G').vline(20, 47, 7, 'G') // thân xám nhẵn
  g.rect(17, 60, 7, 2, 'a').set(17, 60, 'c').hline(16, 61, 9, 'a').set(16, 61, 'c').rect(23, 60, 2, 2, 'G')
  g.line(19, 40, 13, 30, 'a').line(21, 39, 26, 30, 'G') // chạc nhánh ló vào tán
  canopy(g, r, [[20, 19, 15, 15], [20, 10, 10, 7], [11, 26, 7, 6], [29, 26, 7, 6]])
  for (let i = 0; i < 8; i++) { // chùm quả khô
    const x = 8 + r.int(24), y = 6 + r.int(26)
    if (g.get(x, y) >= 0) g.rect(x, y, 2, 2, 'U').set(x, y, 'n')
  }
  return g.outline()
}
const cayCau = () => {
  const g = new Img(40, 64), C = 20
  g.rect(C - 2, 20, 4, 42, 'c').vline(C - 2, 20, 42, 'W').rect(C, 20, 2, 42, 'a').vline(C + 1, 20, 42, 'G')
  for (let y = 24; y < 62; y += 5) g.hline(C - 2, y, 4, 'a')
  g.rect(C - 2, 13, 4, 8, 'f').vline(C - 2, 13, 8, 'g').vline(C + 1, 13, 8, 'F')
  // tàu lá cong: vươn lên rồi tủa ra, tua lá rủ theo chiều dài
  const frond = (dir, reach, rise, droop) => {
    for (let i = 0; i <= 20; i++) {
      const t = i / 20
      const x = Math.round(C + dir * t * reach), y = Math.round(14 - rise * Math.sin(t * 2.4) + droop * t * t)
      g.rect(x, y, 2, 1, 'f').set(x, y - 1, 'g')
      if (i % 2 === 0) g.vline(x, y + 1, 1 + Math.round(t * 3), 'F')
    }
  }
  frond(-1, 16, 3, 9); frond(-1, 17, 8, 5); frond(-1, 11, 11, 0)
  frond(1, 17, 5, 8); frond(1, 14, 10, 3); frond(1, 7, 11, 1)
  g.rect(C - 1, 1, 2, 12, 'g').vline(C, 3, 10, 'f').rect(C - 1, 2, 1, 1, 'g') // búp nhọn giữa
  return g.outline()
}

// ---------------------------------------------------------------- đạo cụ
const prop = (w, h, draw) => { const g = new Img(w, h); draw(g, rng(w * 131 + h)); return g.outline() }

const benchGhe = () => prop(32, 16, g => { // đá mài xám có đốm, vệt đỏ khoá tặng khắc mảnh ở thành trước
  g.rect(2, 5, 28, 5, 'b').hline(2, 5, 28, 'c').hline(2, 10, 28, 'a').rect(28, 6, 2, 4, 'a')
  for (const [x, y] of [[5, 6], [11, 7], [17, 6], [23, 7], [8, 8], [20, 8], [26, 6]]) g.rect(x, y, 2, 1, 'a')
  g.rect(10, 8, 8, 1, 'R').rect(12, 9, 8, 1, 'R')
  g.rect(5, 11, 4, 3, 'b').vline(8, 11, 3, 'a').rect(23, 11, 4, 3, 'b').vline(26, 11, 3, 'a')
})
const moto = (body = 'B', bodyD = 'N', helmet = true) => prop(36, 26, g => {
  const wheel = (cx, cy) => g.disc(cx, cy, 5, 5, 'h').disc(cx, cy, 3, 3, 'a').disc(cx, cy, 2, 2, 'c').rect(cx, cy, 1, 1, 'G').rect(cx - 1, cy, 2, 2, 'G')
  wheel(7, 19); wheel(28, 19)
  g.line(2, 18, 15, 19, 'c').line(2, 17, 14, 18, 'a') // ống xả
  g.rect(12, 15, 7, 6, 'G').rect(13, 15, 5, 3, 'a').hline(12, 20, 7, 'L') // máy
  poly(g, [[4, 12], [17, 12], [20, 16], [11, 17], [7, 16]], body) // thân sau
  g.hline(5, 13, 10, 'v')
  poly(g, [[17, 15], [24, 5], [27, 7], [21, 16]], body) // ống yếm
  g.line(18, 15, 24, 6, 'v')
  g.rect(5, 9, 13, 3, 'h').hline(6, 9, 11, 'L') // yên
  g.rect(3, 11, 3, 2, 'x').rect(3, 13, 3, 1, 'X') // đèn hậu
  g.line(25, 6, 29, 18, 'c').line(26, 6, 30, 18, 'a') // phuộc
  g.rect(26, 4, 5, 4, bodyD).rect(29, 5, 2, 2, 'y') // đầu đèn
  g.line(25, 3, 21, 2, 'h').rect(19, 1, 3, 2, 'h') // tay lái
  g.rect(27, 1, 1, 3, 'L')
  if (helmet) { // mũ bảo hiểm treo gương
    g.disc(23, 8, 3, 3, 'x').hline(20, 8, 7, 'X').hline(21, 9, 5, 'X').rect(21, 6, 2, 1, 'o')
  }
  g.rect(24, 14, 6, 2, bodyD) // chắn bùn trước
})
const bike = () => {
  const g = new Img(34, 23)
  const wheel = (cx, cy) => {
    g.disc(cx, cy, 6, 6, 'h').disc(cx, cy, 5, 5, '.')
    g.line(cx - 4, cy, cx + 4, cy, 'a').line(cx, cy - 4, cx, cy + 4, 'a').rect(cx - 1, cy - 1, 2, 2, 'G')
  }
  wheel(7, 15); wheel(26, 15)
  g.line(7, 15, 12, 7, 'h').line(12, 7, 22, 7, 'h').line(12, 7, 15, 15, 'h').line(15, 15, 22, 7, 'h').line(7, 15, 15, 15, 'h')
  g.line(22, 5, 26, 15, 'L').line(22, 5, 20, 3, 'h').rect(17, 2, 4, 1, 'h')
  g.rect(9, 5, 5, 2, 'e').rect(11, 7, 1, 2, 'L')
  g.rect(4, 8, 7, 1, 'G').line(4, 8, 7, 12, 'G') // yên sau
  g.rect(23, 2, 6, 3, 'n').hline(23, 2, 6, 'u').vline(28, 2, 3, 'U') // giỏ
  g.rect(13, 14, 3, 2, 'h')
  return g
}

const duLon = () => prop(48, 48, g => {
  g.rect(23, 16, 2, 30, 'a').vline(23, 16, 30, 'c')
  g.rect(19, 44, 10, 3, 'G').hline(19, 44, 10, 'a')
  for (let y = 2; y < 18; y++) {
    const half = Math.round(Math.sqrt(1 - ((18 - y) / 17) ** 2) * 22)
    for (let x = -half; x <= half; x++) {
      const k = Math.floor(((x / (half + 1)) + 1) * 3)
      const c = k % 2 ? 'B' : 'W'
      g.set(24 + x, y, c)
      if (x > half * 0.55) g.set(24 + x, y, DARK_LETTER[c])
    }
  }
  for (let x = 3; x < 46; x++) g.set(x, 18, Math.floor((x - 3) / 7.2) % 2 ? 'N' : 'c')
  for (let x = 3; x < 45; x += 7) g.rect(x + 1, 19, 5, 1, Math.floor((x - 3) / 7) % 2 ? 'N' : 'c')
  g.rect(23, 1, 2, 1, 'a')
})
const gheNhua = () => prop(14, 14, g => {
  g.rect(3, 3, 8, 3, 'x').hline(3, 3, 7, 'o').hline(3, 5, 8, 'X')
  g.rect(3, 6, 2, 6, 'X').rect(9, 6, 2, 6, 'X').set(3, 6, 'x').rect(5, 7, 4, 1, 'X')
})
const banNhua = () => prop(26, 18, g => {
  g.rect(2, 3, 22, 5, 'B').hline(2, 3, 21, 'v').hline(2, 7, 22, 'N')
  g.rect(4, 8, 2, 7, 'N').rect(20, 8, 2, 7, 'N').rect(12, 8, 2, 5, 'N')
})
const amTra = () => prop(16, 16, g => { // ấm tích: thân tròn có đai, vòi ngắn, quai tre cong qua nắp
  g.disc(7, 10, 4, 4, 'c').disc(6, 9, 2, 2, 'W').rect(9, 8, 2, 5, 'a').hline(4, 14, 7, 'a')
  g.hline(3, 10, 9, 'U').hline(3, 11, 9, 'n')
  g.line(11, 9, 14, 6, 'c').set(14, 5, 'c')
  g.rect(5, 5, 5, 1, 'W').rect(6, 4, 3, 1, 'a')
  g.line(3, 7, 3, 3, 'U').line(3, 3, 5, 1, 'U').hline(5, 1, 5, 'n').line(10, 1, 12, 3, 'U').line(12, 3, 12, 7, 'U')
})
const binhDa = () => prop(16, 24, g => {
  g.rect(3, 3, 10, 16, 'B').vline(3, 3, 16, 'v').rect(11, 3, 2, 16, 'N').hline(3, 18, 10, 'N')
  g.rect(3, 2, 10, 2, 'W').hline(3, 3, 10, 'c').rect(6, 1, 4, 1, 'a')
  g.rect(6, 10, 4, 3, 'W').hline(6, 12, 4, 'c').rect(4, 19, 2, 3, 'L').rect(10, 19, 2, 3, 'L')
})
const cotCo = () => prop(40, 64, g => {
  g.rect(19, 2, 2, 52, 'c').vline(19, 2, 52, 'W').vline(20, 2, 52, 'G').rect(18, 1, 4, 2, 'Y').hline(18, 1, 3, 'y')
  // cờ đỏ sao vàng
  g.rect(21, 4, 16, 11, 'x').rect(21, 12, 16, 3, 'X').rect(33, 4, 4, 11, 'X').rect(30, 4, 3, 2, 'X')
  for (let i = 0; i < 3; i++) g.rect(21 + i * 6, 4 + (i % 2) * 10, 3, 1, 'X')
  poly(g, [[28, 6], [29, 9], [32, 9], [29, 10], [30, 13], [28, 11], [26, 13], [27, 10], [24, 9], [27, 9]], 'Y')
  g.rect(9, 54, 22, 3, 'W').hline(9, 54, 21, 'W').rect(9, 56, 22, 1, 'a').rect(5, 57, 30, 5, 'c').hline(5, 57, 30, 'W').rect(5, 60, 30, 2, 'a').vline(34, 57, 5, 'G')
})
const bangRon = () => prop(48, 18, g => {
  g.rect(2, 3, 44, 11, 'x').hline(2, 3, 44, 'o').hline(2, 13, 44, 'X').rect(2, 3, 2, 11, 'X').rect(44, 3, 2, 11, 'X')
  for (let i = 0; i < 6; i++) { const x = 7 + i * 6; g.rect(x, 6, 4, 2, 'Y'); g.rect(x + (i % 2), 9, 3, 2, 'Y') }
  g.vline(3, 1, 2, 'L').vline(44, 1, 2, 'L').vline(3, 14, 2, 'L').vline(44, 14, 2, 'L')
})
const bonHoa = () => prop(28, 22, (g, r) => { // bồn xi măng tròn nhìn chéo, thành có vệt ẩm
  g.disc(13.5, 14, 11, 5, 'c')
  g.rect(3, 9, 22, 6, 'c')
  for (let y = 9; y < 20; y++) for (let x = 2; x < 26; x++) {
    if (g.get(x, y) < 0) continue
    if (x > 20) g.set(x, y, x > 23 ? 'G' : 'a')
    else if (x < 6) g.set(x, y, 'W')
  }
  for (const [x, y, h] of [[8, 13, 5], [13, 14, 5], [18, 13, 4]]) g.rect(x, y, 2, h, 'a') // vệt ẩm
  g.disc(13.5, 9, 11, 4, 'W').disc(13.5, 9, 9, 3, 'U') // miệng bồn, đất
  canopy(g, r, [[13, 7, 8, 3]])
  for (const [x, y] of [[7, 5], [13, 3], [18, 6], [10, 8], [16, 4]]) g.rect(x, y, 2, 2, 'x').set(x, y, 'o')
})
const hoaGiay = () => prop(32, 34, (g, r) => {
  for (let x = 3; x < 30; x += 6) { g.vline(x, 8, 24, 'L').vline(x + 1, 8, 24, 'G') }
  g.hline(1, 24, 30, 'L')
  canopy(g, r, [[9, 11, 6, 7], [18, 10, 7, 6], [23, 16, 4, 6], [11, 19, 6, 5]], { dark: 'F', mid: 'f', light: 'f' })
  for (let i = 0; i < 26; i++) {
    const x = 3 + r.int(26), y = 3 + r.int(20)
    if (g.get(x, y) >= 0) { g.rect(x, y, 2, 2, 'p').set(x + 1, y + 1, 'P').set(x, y, r() < 0.3 ? 'o' : 'p') }
  }
})
const bangTin = () => prop(36, 34, (g, r) => {
  g.rect(3, 22, 2, 10, 'L').rect(31, 22, 2, 10, 'L')
  g.rect(2, 2, 32, 2, 'n').hline(2, 2, 32, 'u').rect(3, 4, 30, 20, 'd').rect(2, 4, 1, 20, 'n').rect(33, 4, 1, 20, 'U').hline(2, 24, 32, 'U')
  for (const [x, y, w, h, c] of [[5, 6, 8, 9, 'W'], [15, 5, 7, 7, 'y'], [24, 6, 7, 11, 'c'], [6, 16, 7, 6, 'o'], [15, 13, 8, 9, 'W'], [25, 18, 6, 4, 'v']]) {
    g.rect(x, y, w, h, c).hline(x, y + h, w, 'K').vline(x + w, y + 1, h, 'K')
    for (let k = 2; k < h - 1; k += 2) g.hline(x + 1, y + k, w - 3 - (k % 3), c === 'o' ? 'R' : 'G')
    g.rect(x + (w >> 1), y, 2, 1, 'x')
  }
})
const keXe = () => prop(48, 26, g => { // ba đuôi xe cách đều: yên, thân sáng, đèn hậu đỏ, biển trắng không chữ
  const tail = (x, dy, c, s, hi) => g.blit(art(`
    .L..........L.
    LLL........LLL
    ...hhhhhhhh...
    ..LhhhhhhhhL..
    .cccccccccccs.
    .cHHHHHHHHHss.
    .cxxxxxxxxxxs.
    .cXXXXXXXXXXs.
    ..cWWWWWWWWs..
    ..cWWWWWWWWs..
    ...ssssssss...
    .....hLLh.....
    .....hLLh.....
    .....hhhh.....
    .....hhhh.....`, { c, s, H: hi }), x, 6 + dy)
  tail(1, 1, 'B', 'N', 'v'); tail(17, 0, 'G', 'L', 'a'); tail(33, 1, 'R', 'e', 'r')
})
const xoNhua = () => prop(14, 16, g => {
  g.rect(3, 4, 8, 10, 'x').vline(3, 4, 10, 'o').rect(9, 4, 2, 10, 'X').hline(2, 3, 10, 'x').hline(2, 4, 10, 'X').set(2, 3, 'o')
  g.line(3, 3, 6, 1, 'L').line(10, 3, 7, 1, 'L').rect(6, 1, 2, 1, 'L')
})
const depToOng = () => prop(18, 16, g => { // đế rộng ở mũi, bo gót, quai chữ V ngược giữa bàn chân, mặt đế lỗ chấm
  const dep = art(`
    ..vvv..
    .vvvvv.
    vBvvvBv
    vvvNvvv
    vBNvNBv
    vNvvvNv
    Nvvvvv.
    .vBvBv.
    .vvvvv.
    .vBvBv.
    .vvvvv.
    ..vvv..`)
  g.blit(dep, 2, 1).blit(dep.flip(), 9, 3)
})
const luoiBanCong = () => {
  const g = new Img(32, 32)
  for (let i = -32; i < 32; i += 6) { g.line(i, 0, i + 31, 31, 'L'); g.line(i, 31, i + 31, 0, 'G') }
  g.rect(0, 0, 32, 2, 'L').hline(0, 0, 32, 'G').rect(0, 30, 32, 2, 'L').vline(0, 0, 32, 'L').vline(31, 0, 32, 'K')
  return g
}
const dayPhoi = () => prop(48, 26, g => {
  g.line(1, 3, 46, 3, 'L').rect(0, 2, 2, 22, 'G').rect(46, 2, 2, 22, 'G')
  const shirt = (x, c, s) => {
    g.rect(x + 2, 4, 6, 12, c).rect(x, 4, 2, 5, c).rect(x + 8, 4, 2, 5, s).vline(x + 7, 5, 11, s).rect(x + 4, 4, 2, 2, s)
  }
  const pants = (x, c, s) => { g.rect(x, 4, 8, 6, c).rect(x, 10, 3, 10, c).rect(x + 5, 10, 3, 10, s).vline(x + 7, 4, 6, s) }
  shirt(3, 'W', 'c'); pants(15, 'N', 'K'); shirt(25, 'o', 'R'); shirt(36, 'v', 'B')
})
const bonInox = () => prop(36, 36, g => {
  g.rect(5, 7, 24, 14, 'c').vline(5, 7, 14, 'W').vline(6, 7, 14, 'W').rect(24, 7, 5, 14, 'a').vline(28, 7, 14, 'G')
  g.disc(17, 7, 12, 4, 'W').disc(17, 7, 9, 2, 'c').rect(15, 2, 5, 2, 'a')
  g.disc(17, 21, 12, 3, 'a').rect(5, 18, 24, 3, 'c').rect(24, 18, 5, 3, 'a').vline(28, 18, 3, 'G').vline(5, 18, 3, 'W')
  g.hline(5, 11, 24, 'a').hline(5, 16, 24, 'a').hline(5, 12, 19, 'W')
  g.rect(8, 23, 2, 9, 'L').rect(24, 23, 2, 9, 'L').rect(6, 31, 22, 2, 'G').line(8, 24, 25, 30, 'L')
  g.rect(29, 16, 4, 2, 'a').vline(32, 16, 12, 'G')
})
const xeBanhMi = () => prop(36, 38, g => {
  g.rect(4, 3, 28, 2, 'x').hline(4, 3, 28, 'o').rect(5, 5, 2, 12, 'L').rect(29, 5, 2, 12, 'L')
  g.rect(7, 5, 22, 12, 'v').hline(7, 5, 22, 'c')
  g.rect(9, 11, 18, 5, 'u')
  for (let x = 10; x < 26; x += 6) g.rect(x, 12, 5, 3, 'Y').hline(x, 12, 5, 'y').hline(x, 14, 5, 'U')
  g.rect(3, 17, 30, 3, 'W').hline(3, 19, 30, 'a')
  g.rect(4, 20, 28, 9, 'x').hline(4, 20, 28, 'o').rect(4, 28, 28, 1, 'X')
  g.rect(8, 23, 20, 2, 'Y').rect(10, 26, 16, 1, 'Y')
  g.disc(9, 32, 3, 3, 'h').disc(9, 32, 1, 1, 'a').disc(27, 32, 3, 3, 'h').disc(27, 32, 1, 1, 'a')
})
const quanPhoto = () => prop(48, 48, g => {
  g.rect(2, 12, 44, 34, 'y').rect(2, 12, 3, 34, 'W').rect(42, 12, 4, 34, 'u')
  g.rect(1, 3, 46, 11, 'B').hline(1, 3, 46, 'v').hline(1, 13, 46, 'N')
  for (let i = 0; i < 5; i++) g.rect(6 + i * 8, 6, 6, 2, 'W').rect(6 + i * 8, 9, 4 + (i % 2) * 2, 2, 'W')
  g.rect(7, 18, 34, 26, 'h').rect(8, 19, 32, 25, 'U').hline(8, 19, 32, 'e')
  g.rect(17, 28, 15, 12, 'c').vline(17, 28, 12, 'W').hline(17, 39, 15, 'a').rect(16, 25, 17, 3, 'a').hline(16, 25, 17, 'c').rect(21, 31, 7, 2, 'L').rect(19, 35, 5, 1, 'B')
  g.rect(9, 21, 6, 6, 'W').hline(9, 26, 6, 'c').rect(33, 21, 6, 6, 'W').hline(33, 26, 6, 'c')
  g.rect(36, 30, 4, 14, 'n').hline(36, 34, 4, 'U').hline(36, 38, 4, 'U')
})
const trongTruong = () => prop(36, 38, g => {
  g.rect(3, 2, 3, 34, 'n').vline(5, 2, 34, 'U').rect(30, 2, 3, 34, 'n').vline(32, 2, 34, 'U').rect(3, 2, 30, 3, 'n').hline(3, 2, 30, 'u').hline(3, 4, 30, 'U')
  g.vline(12, 5, 5, 'L').vline(24, 5, 5, 'L')
  g.disc(18, 19, 11, 10, 'R').vline(7, 12, 14, 'n').rect(26, 13, 4, 13, 'e').disc(15, 15, 5, 3, 'r')
  g.rect(9, 10, 18, 2, 'y').rect(9, 26, 18, 2, 'y').hline(9, 11, 18, 'Y').hline(9, 27, 18, 'u')
  for (let x = 10; x < 27; x += 3) { g.set(x, 13, 'Y').set(x, 25, 'Y') }
  g.rect(4, 30, 28, 2, 'U').hline(4, 30, 28, 'n')
})
const quatTran = () => prop(32, 14, g => {
  g.rect(15, 1, 2, 4, 'L').disc(16, 7, 3, 2, 'c').set(15, 6, 'W').set(16, 6, 'W')
  poly(g, [[13, 6], [2, 4], [2, 6], [13, 8]], 'W').hline(2, 6, 11, 'a')
  poly(g, [[19, 6], [30, 4], [30, 6], [19, 8]], 'c').hline(19, 7, 11, 'a')
  poly(g, [[15, 9], [17, 9], [17, 12], [15, 12]], 'a')
})
const banGheGo = () => prop(32, 26, g => {
  g.rect(3, 3, 26, 3, 'n').hline(3, 3, 26, 'u').hline(3, 5, 26, 'U')
  g.rect(3, 6, 26, 4, 'U').hline(3, 9, 26, 'e').rect(5, 10, 2, 8, 'e').rect(25, 10, 2, 8, 'e')
  g.rect(3, 15, 26, 3, 'n').hline(3, 15, 26, 'u').hline(3, 17, 26, 'U').rect(5, 18, 2, 6, 'e').rect(25, 18, 2, 6, 'e')
})
const chauNuoc = () => prop(40, 26, g => {
  g.rect(2, 8, 36, 6, 'c').hline(2, 8, 36, 'W').rect(5, 9, 30, 3, 'G').hline(5, 9, 30, 'v').rect(2, 14, 36, 2, 'a')
  g.rect(4, 16, 4, 8, 'b').vline(7, 16, 8, 'a').rect(32, 16, 4, 8, 'b').vline(35, 16, 8, 'a')
  for (const x of [10, 20, 30]) g.rect(x, 3, 2, 6, 'a').vline(x, 3, 6, 'c').rect(x - 2, 3, 2, 2, 'a').rect(x - 2, 2, 5, 1, 'x')
})
const dayDien = () => {
  const g = new Img(48, 16)
  for (const [y0, sag, c] of [[3, 3, 'K'], [6, 4, 'h'], [2, 6, 'L']]) {
    for (let x = 0; x < 48; x++) g.set(x, Math.round(y0 + sag * (1 - ((x - 24) / 24) ** 2)), c)
  }
  return g
}
const remDo = () => prop(34, 50, g => {
  for (let x = 2; x < 32; x++) {
    const c = ['x', 'x', 'X', 'e', 'X'][x % 5]
    const end = 46 - Math.round(((x - 2) / 29) ** 2 * 14)
    g.vline(x, 2, end, c)
  }
  g.rect(1, 1, 32, 4, 'X').hline(1, 1, 32, 'x')
  for (let x = 2; x < 32; x += 4) g.rect(x, 5, 2, 2, 'Y')
  g.line(28, 28, 32, 25, 'Y').line(28, 29, 32, 26, 'u')
})
const phongDo = () => prop(48, 34, g => {
  for (let x = 2; x < 46; x++) g.vline(x, 2, 30, ['x', 'x', 'X', 'X', 'e', 'X'][x % 6])
  g.rect(2, 2, 44, 3, 'Y').hline(2, 2, 44, 'y').hline(2, 4, 44, 'u').rect(2, 29, 44, 3, 'Y').hline(2, 31, 44, 'u')
  for (let i = 0; i < 5; i++) g.rect(8 + i * 7, 10, 5, 3, 'Y').hline(8 + i * 7, 12, 5, 'u')
  for (let i = 0; i < 4; i++) g.rect(11 + i * 7, 18, 4, 2, 'y')
})
const chauCuc = () => prop(18, 24, (g, r) => {
  canopy(g, r, [[9, 8, 6, 5]], { mid: 'f', light: 'f' })
  for (const [x, y] of [[5, 5], [9, 3], [12, 6], [7, 8], [10, 9], [4, 9]]) g.rect(x, y, 3, 3, 'Y').rect(x, y, 2, 2, 'y').set(x + 1, y + 1, 'u')
  poly(g, [[4, 13], [13, 13], [12, 21], [5, 21]], 'R').hline(3, 12, 12, 'r').hline(3, 13, 12, 'R').vline(5, 14, 7, 'r').vline(11, 14, 7, 'e')
})
const hangGhe = () => prop(48, 18, g => {
  for (let x = 2; x < 44; x += 11) {
    g.rect(x, 2, 9, 6, 'n').hline(x, 2, 9, 'u').vline(x + 8, 3, 5, 'U').rect(x, 8, 9, 3, 'e').rect(x, 11, 9, 1, 'h')
    g.rect(x + 1, 12, 2, 4, 'e').rect(x + 6, 12, 2, 4, 'e')
  }
  g.hline(2, 9, 44, 'U')
})
const bongTan = () => { const g = new Img(32, 12); poly(g, [[0, 6], [16, 0], [31, 6], [16, 11]], 'K'); return g }
const bongNv = () => new Img(14, 5).disc(6.5, 2, 6, 2, 'K')
const laBang = () => { // lá thuôn nằm xiên rải rộng, không viền mực vì quá nhỏ, gân sẫm thay viền
  const g = new Img(30, 18)
  const leaf = (x, y, c, flip) => {
    const a = art(`
      ...cc
      .ccec
      ccec.
      ce...`, { c, e: 'e' })
    g.blit(flip ? a.flip() : a, x, y)
  }
  leaf(1, 2, 'x'); leaf(14, 1, 'n', true); leaf(23, 7, 'R'); leaf(6, 12, 'R', true); leaf(17, 13, 'x')
  return g
}
const botBaoVe = () => prop(40, 44, g => {
  g.rect(5, 12, 30, 30, 'y').rect(5, 12, 3, 30, 'W').rect(31, 12, 4, 30, 'u').rect(5, 37, 30, 5, 'c').hline(5, 37, 30, 'a').hline(5, 41, 30, 'a')
  g.rect(2, 2, 36, 8, 'v')
  for (let x = 4; x < 38; x += 4) g.rect(x, 2, 2, 8, 'B')
  g.hline(2, 10, 36, 'L').hline(4, 11, 32, 'u')
  g.rect(9, 16, 22, 11, 'U').rect(10, 17, 20, 9, 'v').line(11, 25, 17, 18, 'c').line(13, 25, 19, 18, 'W').vline(20, 17, 9, 'U').rect(10, 25, 20, 1, 'B')
  g.rect(8, 27, 24, 2, 'W').hline(8, 28, 24, 'a')
  g.rect(14, 32, 12, 2, 'a')
})

// Đạo cụ vào atlas, tên theo DESIGN.md
const PROPS = {
  'cay-bang': cayBang('cay-bang', [[2, 15, 6, 38], [18, 31, 12, 46], [36, 48, 2, 36]], [[34, 15, 5, 3], [12, 32, 5, 3]]),
  'cay-bang-2': cayBang('cay-bang-2', [[3, 16, 13, 45], [20, 33, 2, 34], [37, 49, 11, 46]], [[15, 18, 5, 3], [33, 34, 5, 3]]),
  'cay-xa-cu': cayXaCu(), 'cay-phuong': cayPhuong(), 'cay-bang-lang': cayBangLang(), 'cay-cau': cayCau(),
  'la-bang': laBang(), 'bot-bao-ve': botBaoVe(), 'cot-co': cotCo(), 'bang-ron': bangRon(), 'ghe-da': benchGhe(), 'bon-hoa': bonHoa(),
  'hoa-giay': hoaGiay(), 'bang-tin': bangTin(), 'xe-so': moto(), 'xe-dap': bike(), 'ke-xe': keXe(),
  'ghe-nhua': gheNhua(), 'ban-nhua': banNhua(), 'am-tra': amTra(), 'binh-da': binhDa(), 'du-lon': duLon(),
  'xe-banh-mi': xeBanhMi(), 'quan-photo': quanPhoto(), 'day-phoi': dayPhoi(), 'bon-inox': bonInox(), 'xo-nhua': xoNhua(),
  'dep-to-ong': depToOng(), 'luoi-ban-cong': luoiBanCong(), 'trong-truong': trongTruong(), 'quat-tran': quatTran(),
  'ban-ghe-go': banGheGo(), 'chau-nuoc': chauNuoc(), 'day-dien': dayDien(), 'rem-do': remDo(), 'phong-do': phongDo(),
  'chau-cuc': chauCuc(), 'hang-ghe': hangGhe(), 'bong-tan': bongTan(), 'bong-nv': bongNv(),
}
for (const [k, v] of Object.entries(PROPS)) FRAMES.set(k, v)

// ---------------------------------------------------------------- đồ lớn ghép nhiều ô
// Trong hội trường nhìn qua cửa mở: phông đỏ dải vàng, rèm vén hai bên, sân khấu, vệt đèn trên sàn.
const hallInside = (g, x, y, w, h) => {
  const stage = y + Math.round(h * 0.6), drape = Math.max(3, w >> 2)
  for (let i = 0; i < w; i++) g.vline(x + i, y, stage - y, 'XXXeX'[i % 5])
  g.rect(x, y, w, 2, 'e')
  const bx = x + drape + 1, bw = w - 2 * drape - 2
  g.rect(bx, y + 3, bw, 2, 'Y').hline(bx, y + 4, bw, 'u').rect(bx + 1, y + 7, bw - 2, 1, 'y')
  for (let i = 0; i < drape; i++) {
    const c = 'xXxe'[i % 4], fall = stage - y - Math.round(((drape - i) / drape) ** 2 * 3)
    g.vline(x + i, y, fall, c).vline(x + w - 1 - i, y, fall, c)
  }
  g.rect(x, stage, w, 2, 'Y').hline(x, stage + 1, w, 'u').rect(x, stage + 2, w, 2, 'e')
  g.rect(x, stage + 4, w, y + h - stage - 4, 'U').rect(x + (w >> 2), stage + 4, w >> 1, y + h - stage - 4, 'u')
}
const hallDoor = open => {
  const g = new Img(32, 32)
  for (let y = 0; y < 32; y += 16) for (let x = 0; x < 32; x += 16) g.blit(TT(variant(WALLS, x >> 4, y >> 4)), x, y)
  g.rect(2, 1, 28, 31, 'W').rect(3, 2, 26, 30, 'c').vline(29, 1, 31, 'a').hline(2, 1, 28, 'W')
  if (open) {
    hallInside(g, 4, 3, 24, 29)
    g.rect(4, 3, 3, 29, 'n').vline(6, 3, 29, 'U').rect(25, 3, 3, 29, 'U').vline(25, 3, 29, 'e')
  } else {
    g.rect(4, 3, 24, 29, 'n').hline(4, 3, 24, 'u').vline(15, 3, 29, 'e').vline(16, 3, 29, 'U')
    for (const x of [6, 18]) {
      g.rect(x, 6, 8, 10, 'U').rect(x + 1, 7, 6, 8, 'e').hline(x + 1, 7, 6, 'U').rect(x, 18, 8, 10, 'U').rect(x + 1, 19, 6, 8, 'e').hline(x + 1, 19, 6, 'U')
    }
    g.rect(13, 16, 2, 3, 'Y').rect(17, 16, 2, 3, 'Y').set(13, 16, 'y').set(17, 16, 'y').set(14, 18, 'u').set(18, 18, 'u')
    g.hline(4, 31, 24, 'e')
  }
  return g
}
// Cổng ngang 8 ô: hai đoạn tường thấp, hai trụ, khe 4 ô. Cánh sắt mở vào trong, vẽ sau viền để nan không dính nhau.
const GATE_W = 128, GATE_H = 64, GATE_PILLAR = [[18, 14], [96, 14]]
const gateOpen = () => {
  const g = new Img(GATE_W, GATE_H)
  const wallSeg = (x, w) => {
    for (let px = x; px < x + w; px += 16) for (let py = 40; py < 64; py += 16) g.blit(TT(variant(WALLS, px >> 4, py >> 4)).crop(0, 0, Math.min(16, x + w - px), Math.min(16, 64 - py)), px, py)
    g.rect(x, 38, w, 3, 'W').hline(x, 40, w, 'a').rect(x, 60, w, 4, 'a').hline(x, 60, w, 'G')
    g.rect(x, 55, w, 5, 'u').hline(x, 55, w, 'Y')
  }
  wallSeg(0, 16); wallSeg(112, 16)
  for (const [x, w] of GATE_PILLAR) {
    g.rect(x, 18, w, 46, 'Y').rect(x, 18, 3, 46, 'y').rect(x + w - 3, 18, 3, 46, 'u')
    g.rect(x - 1, 54, w + 2, 10, 'c').rect(x - 1, 54, w + 2, 1, 'W').rect(x + w - 2, 55, 3, 9, 'a')
    for (let y = 26; y < 54; y += 8) g.hline(x, y, w, 'u')
    g.rect(x - 1, 14, w + 2, 4, 'c').hline(x - 1, 14, w + 2, 'W').hline(x - 1, 17, w + 2, 'a')
  }
  // biển ngang chỉ có vạch giả chữ
  g.rect(18, 4, 92, 1, 'W').rect(18, 5, 92, 8, 'T').hline(18, 5, 92, 't').hline(18, 12, 92, 'd').rect(18, 13, 92, 1, 'a')
  for (let i = 0; i < 12; i++) g.rect(29 + i * 6, 7, 4, 2, 'y').rect(29 + i * 6, 10, 3 + (i % 2), 1, 'y')
  const o = g.outline()
  for (const [x0, dir] of [[32, 1], [95, -1]]) {
    for (let i = 0; i <= 15; i++) {
      const x = x0 + dir * i, top = 20 + Math.round(i * 0.4), bot = 62 - Math.round(i * 0.5)
      if (i % 3 === 0) o.vline(x, top, bot - top + 1, i % 2 ? 'L' : 'K')
      const mid = Math.round((top + bot) / 2)
      for (const y of [top, top + 1, mid, bot - 1, bot]) o.set(x, y, 'K')
      o.set(x, top + 1, 'L').set(x, mid, 'L')
    }
  }
  return o
}
const banGiangDuong = () => prop(32, 28, g => {
  g.rect(1, 2, 30, 8, 'n').hline(1, 2, 30, 'u').hline(1, 3, 30, 'u').hline(1, 9, 30, 'U').vline(30, 2, 8, 'U')
  g.rect(1, 10, 30, 5, 'U').hline(1, 14, 30, 'e').rect(3, 15, 2, 4, 'e').rect(27, 15, 2, 4, 'e')
  g.rect(5, 5, 7, 3, 'W').hline(5, 7, 7, 'c').rect(19, 4, 5, 4, 'B').hline(19, 7, 5, 'N') // vở, sách
  g.rect(1, 19, 30, 4, 'n').hline(1, 19, 30, 'u').hline(1, 22, 30, 'U').rect(3, 23, 2, 3, 'e').rect(27, 23, 2, 3, 'e')
})
const mayTinh = () => prop(32, 32, g => {
  g.rect(1, 12, 30, 8, 'n').hline(1, 12, 30, 'u').hline(1, 19, 30, 'U').rect(1, 20, 30, 2, 'e')
  g.rect(3, 22, 2, 8, 'e').rect(27, 22, 2, 8, 'e')
  g.rect(6, 2, 16, 11, 'c').vline(6, 2, 11, 'W').hline(6, 2, 16, 'W').rect(20, 3, 2, 10, 'a').hline(6, 12, 16, 'a') // màn CRT
  g.rect(8, 4, 12, 7, 'd').rect(9, 5, 7, 2, 't').rect(9, 8, 4, 1, 'g').rect(14, 8, 3, 1, 't')
  g.rect(11, 13, 6, 1, 'a')
  g.rect(8, 15, 13, 3, 'c').hline(8, 15, 13, 'W').hline(8, 17, 13, 'a')
  for (let x = 9; x < 20; x += 2) g.set(x, 16, 'G')
  g.rect(23, 5, 6, 8, 'c').vline(28, 5, 8, 'a').rect(24, 7, 3, 1, 'L').rect(24, 10, 1, 1, 'g').set(26, 10, 'x')
  g.rect(22, 15, 4, 3, 'L').hline(22, 15, 4, 'G') // chuột
})
const giuongTang = () => prop(32, 48, g => {
  const bunk = (y, blanket, blanketD) => {
    g.rect(2, y + 5, 28, 3, 'L').hline(2, y + 5, 28, 'G') // khung
    g.rect(2, y, 28, 5, 'W').hline(2, y + 4, 28, 'c').rect(21, y, 9, 5, blanket).rect(21, y + 3, 9, 2, blanketD)
    for (let x = 22; x < 30; x += 3) g.vline(x, y, 3, blanketD)
    g.rect(3, y - 2, 8, 4, 'c').rect(3, y - 2, 7, 3, 'W').hline(3, y + 1, 8, 'a')
  }
  bunk(9, 't', 'T'); bunk(31, 'o', 'R')
  g.rect(1, 2, 2, 44, 'G').vline(1, 2, 44, 'c').rect(29, 2, 2, 44, 'L').vline(29, 2, 44, 'G')
  g.rect(3, 19, 26, 12, 'U').rect(3, 19, 26, 1, 'e')
  g.rect(3, 41, 26, 3, 'e')
  for (let y = 21; y < 40; y += 4) g.hline(26, y, 3, 'c') // thang
  g.vline(26, 19, 22, 'a').vline(28, 19, 22, 'a')
})
const bangXanh = () => prop(48, 32, g => {
  g.rect(1, 2, 46, 26, 'n').hline(1, 2, 46, 'u').rect(46, 3, 1, 25, 'U')
  g.rect(3, 4, 42, 22, 'd').rect(3, 4, 42, 1, 'T')
  for (const [x, y, w] of [[7, 8, 14], [24, 7, 16], [9, 13, 10], [26, 12, 8], [12, 19, 22]]) g.rect(x, y, w, 2, 'T').rect(x + 2, y, w - 6, 1, 't')
  g.rect(8, 22, 6, 2, 'c').hline(8, 23, 6, 'a') // vệt phấn trắng
  g.rect(1, 27, 46, 2, 'U').rect(32, 26, 5, 2, 'W').rect(38, 26, 3, 1, 'y').rect(38, 27, 3, 1, 'Y')
})
const phongLe = () => prop(96, 48, g => {
  for (let x = 2; x < 94; x++) g.vline(x, 3, 43, ['x', 'x', 'X', 'X', 'e', 'X'][x % 6])
  g.rect(2, 3, 92, 4, 'Y').hline(2, 3, 92, 'y').hline(2, 6, 92, 'u')
  for (let x = 4; x < 94; x += 8) g.rect(x, 7, 4, 3, 'Y').hline(x, 9, 4, 'u')
  g.rect(16, 15, 64, 16, 'X').hline(16, 15, 64, 'Y').hline(16, 30, 64, 'Y')
  for (let i = 0; i < 9; i++) g.rect(21 + i * 6, 18, 4, 3, 'Y').hline(21 + i * 6, 20, 4, 'u')
  for (let i = 0; i < 7; i++) g.rect(27 + i * 6, 24, 4, 2, 'y')
  g.rect(2, 42, 92, 4, 'e')
})
const quanTraDa = () => {
  const g = new Img(64, 48)
  g.blit(PROPS['binh-da'], 0, 22).blit(PROPS['du-lon'], 8, 0)
  g.blit(PROPS['ban-nhua'], 22, 30).blit(PROPS['am-tra'], 24, 18)
  g.blit(PROPS['ghe-nhua'], 10, 34).blit(PROPS['ghe-nhua'], 48, 34).blit(PROPS['xo-nhua'], 50, 20)
  return g
}
gridTiles('cua-hoi-truong-dong', hallDoor(false))
gridTiles('cua-hoi-truong-mo', hallDoor(true), () => false)
gridTiles('cong-truong', gateOpen(), (c, r) => (c < 2 || c > 5) && r >= 2)
gridTiles('bang', PROPS['cay-bang'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('bang-2', PROPS['cay-bang-2'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('xa-cu', PROPS['cay-xa-cu'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('phuong', PROPS['cay-phuong'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('bang-lang', PROPS['cay-bang-lang'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('cau', PROPS['cay-cau'], (c, r, cs, rs) => c === 1 && r === rs - 1)
gridTiles('cot-co', PROPS['cot-co'], (c, r, cs, rs) => r === rs - 1)
gridTiles('ghe-da', PROPS['ghe-da'])
gridTiles('xe-may', PROPS['xe-so'], (c, r, cs, rs) => r === rs - 1)
gridTiles('xe-dap', PROPS['xe-dap'], (c, r, cs, rs) => r === rs - 1)
gridTiles('quan-tra-da', quanTraDa(), (c, r, cs, rs) => r === rs - 1)
gridTiles('ban-giang-duong', banGiangDuong())
gridTiles('may-tinh', mayTinh())
gridTiles('giuong-tang', giuongTang())
gridTiles('bang-xanh', bangXanh())
gridTiles('phong-le', phongLe())

// ---------------------------------------------------------------- dựng cảnh từ tile thật
const tint = (img, hex) => {
  const o = img.clone(), m = [hex >> 16, (hex >> 8) & 255, hex & 255]
  o.px.forEach((v, i) => { if (v >= 0) o.px[i] = (((v >> 16) * m[0] / 255) << 16) | ((((v >> 8) & 255) * m[1] / 255) << 8) | ((v & 255) * m[2] / 255) })
  return o
}
const fillTiles = (g, x0, y0, cols, rows, pick) => {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const n = pick(c, r)
    if (n) g.blit(TT(n), x0 + c * 16, y0 + r * 16)
  }
}
// Bóng đổ về bên phải và hơi xuống, nghiêng theo len. Mỗi điểm chỉ tối một lần.
const castShadow = (g, img, x, y, len, drop = 0.12) => {
  const seen = new Set(), base = y + img.h - 1
  for (let py = 0; py < img.h; py++) for (let px = 0; px < img.w; px++) {
    if (img.get(px, py) < 0) continue
    const up = img.h - 1 - py
    const sx = Math.round(x + px + up * len), sy = Math.round(base + up * len * drop)
    for (let dy = -2; dy <= 1; dy++) {
      const k = `${sx},${sy + dy}`
      if (seen.has(k)) continue
      seen.add(k)
      if (g.get(sx, sy + dy) >= 0) g.shade((a, b) => a === sx && b === sy + dy)
    }
  }
}
const place = (g, img, x, base, len = 0.3, drop) => {
  const y = base - img.h + 1
  if (len) castShadow(g, img, x, y, len, drop)
  g.blit(img, x, y)
}
// Bản trơn chiếm khoảng 2/3 để sân không thành vải chấm bi. Game bốc ngẫu nhiên từ `mix` trong tiles.json.
const GROUND = [...Array(14).fill('san-xi-mang'), ...SAN_DOM, 'san-xi-mang-vet']
const GRASS = ['co-bon', 'co-bon-2', 'co-bon-3', 'co-bon', 'co-bon-2', 'co-bon-3', 'co-bon-4']
const CRACKS = { ngang: ['san-xi-mang-nut', 'san-xi-mang-nut-2'], doc: ['san-xi-mang-nut-3', 'san-xi-mang-nut-4'] }
// Vết nứt đi theo cặp ô kề nhau, thưa để không thành hoạ tiết.
const groundAt = (c, r) => {
  const start = (a, b, m) => hash(`nut${a},${b}`) % m === 0
  if (start(c, r, 29)) return CRACKS.ngang[0]
  if (start(c - 1, r, 29)) return CRACKS.ngang[1]
  if (start(c, r, 31)) return CRACKS.doc[0]
  if (start(c, r - 1, 31)) return CRACKS.doc[1]
  return variant(GROUND, c, r)
}

// Rêu gom ở nóc và mép mái, giữa mái chỉ khoảng 1/8 số ô.
const ROOFS = [...Array(7).fill('mai-ngoi'), ...Array(7).fill('mai-ngoi-2'), 'mai-ngoi-reu-2', 'mai-ngoi-reu-3']
const RIDGE = ['mai-ngoi-noc', 'mai-ngoi-noc', 'mai-ngoi-noc', 'mai-ngoi-noc-reu']
const EAVES = [...Array(8).fill('mai-ngoi-mep'), 'mai-ngoi-mep-reu', 'mai-ngoi-mep-reu-2']
const roofRows = (g, x, y, cols) => {
  const pick = (kind, c) => (c === 0 ? `${kind}-trai` : c === cols - 1 ? `${kind}-phai` : kind)
  fillTiles(g, x, y, cols, 1, c => (c === 0 || c === cols - 1 ? pick('mai-ngoi-noc', c) : variant(RIDGE, c, 0)))
  fillTiles(g, x, y + 16, cols, 2, (c, r) => (c === 0 || c === cols - 1 ? pick('mai-ngoi', c) : variant(ROOFS, c, r + 1)))
  fillTiles(g, x, y + 48, cols, 1, c => (c === 0 || c === cols - 1 ? pick('mai-ngoi-mep', c) : variant(EAVES, c, 3)))
}

// Tường rào thấp cùng kiểu với phần tường trong gateOpen()
const fenceSeg = (g, x, y, w) => {
  for (let px = x; px < x + w; px += 16) for (let py = y + 40; py < y + 64; py += 16) g.blit(TT(variant(WALLS, px, py)), px, py)
  g.hline(x, y + 37, w, 'K').rect(x, y + 38, w, 3, 'W').hline(x, y + 40, w, 'a').rect(x, y + 60, w, 4, 'a').hline(x, y + 60, w, 'G')
  g.rect(x, y + 55, w, 5, 'u').hline(x, y + 55, w, 'Y')
}
const repeatTile = (name, x, y) => TT(name).get(((x % 16) + 16) % 16, ((y % 16) + 16) % 16)
// Cổng trường: trời ở trên, nhà và sân sâu dần qua khe cổng, cây trọn tán hai bên, đường phía trước.
const gateScene = (W, H, len, evening = false) => {
  const g = new Img(W, H, evening ? 'W' : 'c')
  const street = H - 24, gy = street - GATE_H, gx = (W - GATE_W) >> 1, cols = Math.ceil(W / 16) + 2
  // chiều không vẽ mây: trời đã sáng nhất bảng màu nên mây chỉ thành vệt bẩn sau khi nhân màu
  if (!evening) {
    g.rect(0, 0, W, 5, 'v').rect(0, 5, W, 3, 'c')
    for (const [x, y, rx] of [[W * 0.2, 7, 12], [W * 0.56, 4, 15], [W * 0.84, 9, 10]]) g.disc(Math.round(x), y, rx, 2, 'W')
  }
  // nhà xa chỉ rộng hơn khe cổng một chút, phần còn lại là trời để cây nổi lên
  const hx = gx + 24, hcols = 5, roofY = gy + 12, wallY = gy + 28, yardY = gy + 44
  fillTiles(g, -8, yardY - 8, cols, 4, (c, r) => groundAt(c, r + 4))
  const end = (kind, c) => (c === 0 ? `${kind}-trai` : c === hcols - 1 ? `${kind}-phai` : kind)
  fillTiles(g, hx, roofY, hcols, 1, c => end('mai-ngoi-mep', c))
  fillTiles(g, hx, roofY - 16, hcols, 1, c => end('mai-ngoi-noc', c))
  fillTiles(g, hx, wallY, hcols, 1, c => (c === 2 ? 'cua-go' : c === 1 || c === 3 ? 'cua-chop-duoi' : variant(WALL_FOOT, c, 0))) // cửa gỗ cuối lối là điểm dừng mắt
  g.shade((x, y) => y >= yardY && y < yardY + 3 && x >= hx && x < hx + hcols * 16) // bóng chân nhà
  // lối gạch thu hẹp về phía nhà, cỏ hai bên cho sân có chiều sâu
  const cx = W >> 1
  for (let y = yardY; y < street; y++) {
    const k = (y - yardY) / (street - yardY), half = Math.round(14 + k * 16), grass = half + Math.round(8 + k * 8)
    for (let x = cx - grass; x <= cx + grass; x++) {
      const d = Math.abs(x - cx)
      if (d < half) g.set(x, y, repeatTile('gach-la-nem', x, y + (y >> 3)))
      else if (d === half) g.set(x, y, 'c')
      else if (y > yardY + 3) g.set(x, y, repeatTile('co-bon-2', x, y))
    }
  }
  // cây trọn tán, đứng sau tường
  const treeY = street - 15, trees = W > 150 ? [[PROPS['cay-bang'], gx - 30], [PROPS['cay-bang-2'], gx + GATE_W - 18]] : [[PROPS['cay-bang'], -20]]
  for (const [tree, x] of trees) place(g, tree, x, treeY, 0)
  for (const [x, w] of [[0, gx], [gx + GATE_W, W - gx - GATE_W]]) if (w > 0) fenceSeg(g, x, gy, w)
  // đường trước cổng và bóng nối liền chân vật
  fillTiles(g, 0, street, cols, 2, (c, r) => groundAt(c, r + 20))
  g.hline(0, street, W, 'c').hline(0, street + 1, W, 'a')
  const mask = new Img(W, H), pillars = GATE_PILLAR.map(([x, w]) => [gx + x - 1, w + 2, 46])
  for (const [x, w, h] of [[0, gx + 18, 24], [gx + 110, W - gx - 110, 24], ...pillars]) {
    const dx = Math.round(h * len), dy = Math.round(h * len * 0.32)
    poly(mask, [[x, street], [x + w, street], [x + w + dx, street + dy], [x + dx, street + dy]], 'K')
  }
  g.shade((x, y) => y >= street && mask.get(x, y) >= 0)
  g.blit(gateOpen(), gx, gy)
  // xe số dựng sát trụ phải, trong vùng giữa khổ vuông
  place(g, PROPS['xe-so'], gx + 72, H - 5, evening ? len : 0.12, 0.3)
  return g
}
const hallScene = () => {
  const g = new Img(130, 100, 'b')
  fillTiles(g, 0, 0, 9, 7, (c, r) => variant(['gach-la-nem', 'gach-la-nem', 'gach-la-nem-2'], c, r))
  roofRows(g, -11, -44, 11)
  fillTiles(g, -11, 20, 11, 3, (c, r) => (r === 2 ? variant(WALL_FOOT, c, r) : variant(WALLS, c, r)))
  g.shade((x, y) => y >= 20 && y < 24) // bóng mái
  for (const c of [1, 8]) { g.blit(TT('cot-hanh-lang-tren'), -11 + c * 16, 36); g.blit(TT('cot-hanh-lang'), -11 + c * 16, 52) }
  // cửa gỗ lớn rộng gần 4 ô, hai cánh mở bật ra ngoài, sau cửa là rèm và phông đỏ
  const dx = 37, dy = 34, dw = 56, dh = 34
  g.rect(dx - 2, dy - 2, dw + 4, dh + 2, 'W').rect(dx - 1, dy - 1, dw + 2, dh + 1, 'c').vline(dx + dw + 1, dy - 2, dh + 2, 'a')
  hallInside(g, dx, dy, dw, dh)
  for (const [x0, x1] of [[dx - 2, dx - 14], [dx + dw + 1, dx + dw + 13]]) {
    const pts = [[x0, dy - 2], [x1, dy - 4], [x1, dy + dh + 2], [x0, dy + dh - 1]], lo = Math.min(x0, x1)
    poly(g, pts, 'n')
    for (let i = 0; i <= 12; i += 12) g.vline(lo + i, dy - 3, dh + 4, 'U')
    g.rect(lo + 3, dy + 3, 7, 10, 'U').rect(lo + 3, dy + 17, 7, 10, 'U').rect(lo + 4, dy + 4, 5, 8, 'e').rect(lo + 4, dy + 18, 5, 8, 'e')
    g.hline(lo, dy - 3, 13, 'K').hline(lo, dy + dh + 1, 13, 'K').vline(x1, dy - 4, dh + 6, 'K')
  }
  place(g, PROPS['bang-ron'], 41, 32, 0)
  // bậc xi măng trước cửa
  for (const [x, y, w] of [[35, 68, 60], [33, 73, 64], [31, 78, 68]]) g.rect(x, y, w, 3, 'c').hline(x, y, w, 'W').rect(x, y + 3, w, 2, 'a').vline(x + w - 1, y, 5, 'G').hline(x, y + 4, w, 'G')
  place(g, PROPS['chau-cuc'], 12, 86, 0.5)
  place(g, PROPS['chau-cuc'], 100, 86, 0.5)
  place(g, PROPS['cay-cau'], -18, 96, 0.8)
  place(g, PROPS['cay-cau'], 110, 96, 0.8)
  return g
}

// Vùng cỏ hoặc nước có viền, c0..c1 và r0..r1 tính bằng ô.
const patch = (g, prefix, x, y, cols, rows, inner) => {
  fillTiles(g, x, y, cols, rows, (c, r) => {
    const n = r === 0, s = r === rows - 1, w = c === 0, e = c === cols - 1
    if (n && w) return `${prefix}-goc-nw`
    if (n && e) return `${prefix}-goc-ne`
    if (s && w) return `${prefix}-goc-sw`
    if (s && e) return `${prefix}-goc-se`
    if (n) return `${prefix}-vien-n`
    if (s) return `${prefix}-vien-s`
    if (w) return `${prefix}-vien-w`
    if (e) return `${prefix}-vien-e`
    return variant(inner, c, r)
  })
}
const person = (g, name, x, base) => {
  const f = FRAMES.get(name) ?? fail(`thiếu frame ${name}`), sh = PROPS['bong-nv'], sy = base - 3
  for (let j = 0; j < sh.h; j++) for (let i = 0; i < sh.w; i++) if (sh.get(i, j) >= 0) g.shade((a, b) => a === x + 2 + i && b === sy + j)
  g.blit(f, x, base - f.h + 1)
}
const campusScene = () => {
  const COLS = 26, g = new Img(COLS * 16, 21 * 16, 'b')
  const brick = (c, r) => variant(['gach-la-nem', 'gach-la-nem', 'gach-la-nem-2'], c, r)
  fillTiles(g, 0, 0, COLS, 21, groundAt)
  fillTiles(g, 32, 144, 20, 2, brick)
  fillTiles(g, 192, 176, 3, 10, brick) // lối gạch từ hành lang xuống sân
  // nhà hai tầng
  roofRows(g, 32, 0, 20)
  fillTiles(g, 32, 64, 20, 1, c => (c % 3 === 1 ? 'cua-chop-tren' : variant(WALLS, c, 1)))
  fillTiles(g, 32, 80, 20, 1, c => (c % 3 === 1 ? 'cua-chop-duoi' : c === 9 ? 'tuong-voi-giay' : variant(WALLS, c, 2)))
  fillTiles(g, 32, 96, 20, 1, () => 'go-trang')
  fillTiles(g, 32, 112, 20, 1, c => (c >= 6 && c <= 13 ? (c % 2 ? 'hanh-lang-tren' : 'cot-hanh-lang-tren') : c % 3 === 1 ? 'cua-so-tren' : c === 3 ? 'cua-go-tren' : variant(WALLS, c, 3)))
  fillTiles(g, 32, 128, 20, 1, c => (c >= 6 && c <= 13 ? (c % 2 ? 'hanh-lang' : 'cot-hanh-lang') : c % 3 === 1 ? 'cua-so-duoi' : c === 3 ? 'cua-go' : variant(WALL_FOOT, c, 5)))
  g.shade((x, y) => y >= 64 && y < 69 && x >= 32 && x < 352) // bóng mái trên tường
  g.shade((x, y) => y >= 144 && y < 150 && x >= 32 && x < 352) // bóng chân nhà
  // bồn cỏ 3 ô quanh gốc cây, bể cảnh nhỏ, nhà xe mái tôn
  for (const [x, y] of [[8, 224], [72, 256], [96, 192], [272, 192], [344, 200]]) patch(g, 'co', x, y, 3, 3, GRASS)
  patch(g, 'ho', 280, 256, 4, 3, ['nuoc-ho', 'nuoc-ho-2', 'nuoc-ho-3'])
  fillTiles(g, 8, 268, 4, 1, () => 'mai-ton')
  fillTiles(g, 8, 284, 4, 1, () => 'mai-ton-mep')
  g.rect(9, 300, 2, 36, 'L').rect(69, 300, 2, 36, 'L')
  place(g, PROPS['ke-xe'], 16, 335, 0)
  place(g, PROPS['cay-bang'], 8, 254, 0.4)
  place(g, PROPS['cay-bang-2'], 72, 286, 0.4)
  place(g, PROPS['cay-xa-cu'], 96, 222, 0.4)
  place(g, PROPS['cay-phuong'], 272, 222, 0.4)
  place(g, PROPS['cay-bang-lang'], 348, 230, 0.4)
  place(g, PROPS['cay-cau'], 156, 330, 0.4)
  place(g, PROPS['cay-cau'], 244, 330, 0.4)
  place(g, PROPS['cot-co'], 150, 240, 0.35)
  place(g, PROPS['ghe-da'], 232, 252, 0.2)
  place(g, PROPS['bon-hoa'], 148, 170, 0.3)
  place(g, PROPS['xe-so'], 120, 322, 0.2)
  place(g, PROPS['bang-tin'], 362, 158, 0.2)
  place(g, PROPS['hoa-giay'], 0, 150, 0.2)
  person(g, 'hero-down-1', 200, 262)
  person(g, 'npc-ban-nam-right-0', 228, 214)
  person(g, 'npc-ban-nu-left-0', 250, 214)
  person(g, 'npc-bao-ve-down-0', 110, 306)
  person(g, 'npc-co-giao-down-0', 234, 170)
  person(g, 'npc-thay-left-0', 214, 170)
  person(g, 'npc-tra-da-down-0', 180, 216)
  g.blit(FRAMES.get('item-tra-da-0'), 176, 244).blit(FRAMES.get('trang-bay-1'), 150, 190).blit(PROPS['la-bang'], 60, 180)
  return g
}

// ---------------------------------------------------------------- ảnh rời cho lớp HTML
const phuongEp = () => { // ép khô: 5 cánh thìa méo không đều, đỏ sậm, mép sẫm, một cánh gập, cánh trên có đốm rời
  const g = new Img(32, 32), cx = 15.5, cy = 16.5
  const petal = (deg, len, wl, wr, c, edge, ripple = 0) => {
    const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a)
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const dx = x - cx, dy = y - cy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca
      if (u < 0 || u > len) continue
      const blade = Math.sin(Math.PI * Math.min(1, (u / len) ** 2.4)) // cuống hẹp, phình ở đầu
      const half = (v < 0 ? wl : wr) * blade * (1 + ripple * Math.sin(u * 1.5 + deg)) + 0.5
      if (Math.abs(v) > half) continue
      g.set(x, y, Math.abs(v) > half - 1 || u > len - 1 ? edge : c)
    }
    for (let u = 2; u < len - 3; u++) if (u % 3) g.set(Math.round(cx + u * ca), Math.round(cy + u * sa), edge) // gân
  }
  petal(18, 14, 4, 5.5, 'X', 'e', 0.16)
  petal(90, 13, 5.5, 4, 'X', 'e', 0.2)
  petal(160, 14, 4.5, 5, 'X', 'e', 0.14)
  petal(228, 10, 3.5, 3, 'R', 'e', 0.1) // cánh gập nên ngắn, sẫm
  g.line(7, 11, 11, 7, 'x').line(8, 12, 12, 8, 'e')
  g.rect(24, 18, 3, 2, 'x').rect(11, 25, 2, 2, 'x').rect(6, 18, 3, 2, 'x') // chút đỏ tươi còn lại ở đầu cánh
  petal(-72, 15, 5.5, 5, 'W', 'x', 0.12) // cánh cờ nằm trên cùng
  for (const [x, y] of [[19, 11], [22, 8], [19, 6], [23, 11], [21, 5], [18, 9], [24, 7]]) g.set(x, y, 'X') // đốm đỏ rời
  g.disc(cx, cy, 1.4, 1.4, 'U').set(16, 17, 'e')
  const o = g.outline('e')
  // cuống khô mảnh, vẽ sau viền để giữ đúng 1px
  o.line(15, 18, 14, 22, 'U').line(14, 22, 16, 27, 'U').line(16, 27, 15, 30, 'n')
  return o
}
const placeholder = () => {
  const g = new Img(60, 45, 'b')
  poly(g, [[6, 4], [53, 4], [53, 32], [42, 41], [6, 41]], 'W')
  for (let y = 9; y < 40; y += 4) g.hline(7, y, 46, 'c')
  g.vline(12, 4, 37, 'o').rect(6, 41, 37, 1, 'a').vline(53, 4, 28, 'a')
  poly(g, [[53, 32], [53, 41], [42, 41]], 'b') // góc gấp lộ nền
  poly(g, [[42, 32], [53, 32], [42, 41]], 'c').line(42, 32, 53, 32, 'a').line(42, 32, 42, 41, 'a').line(53, 32, 42, 41, 'G')
  return g.scale(4)
}
const paperLine = () => { // màu giấy kẻ nằm ngoài bảng pixel theo DESIGN.md
  const g = new Img(960, 28)
  g.hline(0, 27, 960, 0xC4D2E4).rect(32, 0, 2, 28, 0xE3A6A0)
  return g
}
const torn = () => {
  const h = [2, 3, 1, 2, 4, 3, 2, 1, 3, 2, 4, 2, 1, 3, 2, 3], g = new Img(32, 6)
  for (let x = 0; x < 32; x++) g.rect(x, h[(x >> 1) & 15], 1, 6, 'W')
  return g
}
const tape = () => {
  const g = new Img(48, 16, 0xE9D98F)
  for (let y = 0; y < 16; y++) {
    const k = [0, 1, 2, 1][y % 4]
    g.rect(0, y, k, 1, '.').rect(48 - k, y, k, 1, '.')
  }
  g.rect(4, 3, 40, 2, 'y')
  return g
}

// ---------------------------------------------------------------- xuất file
const packAtlas = () => {
  const WIDTH = 512, GAP = 1
  const walk = /-(down|up|left|right)-\d$/
  const names = [...FRAMES.keys()]
  const order = [...names.filter(n => walk.test(n)), ...names.filter(n => !walk.test(n)).sort((p, q) => FRAMES.get(q).h - FRAMES.get(p).h)]
  let x = GAP, y = GAP, shelf = 0
  const placed = new Map()
  for (const n of order) {
    const f = FRAMES.get(n)
    if (x + f.w + GAP > WIDTH) { x = GAP; y += shelf + GAP; shelf = 0 }
    placed.set(n, { x, y, w: f.w, h: f.h })
    x += f.w + GAP
    shelf = Math.max(shelf, f.h)
  }
  const sheet = new Img(WIDTH, y + shelf + GAP)
  for (const [n, p] of placed) sheet.blit(FRAMES.get(n), p.x, p.y)
  const frames = {}
  const entry = p => ({ frame: p, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: p.w, h: p.h }, sourceSize: { w: p.w, h: p.h } })
  for (const [n, p] of placed) frames[n] = entry(p)
  for (const [a, n] of ALIAS) frames[a] = entry(placed.get(n))
  return { sheet, json: { frames, meta: { image: 'sprites.png', format: 'RGBA8888', size: { w: sheet.w, h: sheet.h }, scale: '1' } } }
}

const TILE_COLS = 16
const tileSheet = (gap = 0, bg = '.') => {
  const rows = Math.ceil(TILES.length / TILE_COLS), step = 16 + gap
  const g = new Img(TILE_COLS * step, rows * step, bg)
  TILES.forEach((t, i) => g.blit(t.img, (i % TILE_COLS) * step, Math.floor(i / TILE_COLS) * step))
  return g
}

// Tự kiểm: sai là dừng, không sinh ra art hỏng.
const checks = () => {
  const inPalette = (img, name) => { for (const v of img.px) if (v >= 0 && !PAL_SET.has(v)) fail(`${name}: màu ngoài bảng 32 màu #${v.toString(16)}`) }
  for (const t of TILES) {
    inPalette(t.img, t.name)
    if (t.img.w !== 16 || t.img.h !== 16) fail(`${t.name}: sai cỡ`)
  }
  const orphans = []
  for (const [n, f] of FRAMES) {
    inPalette(f, n)
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      if (f.get(x, y) < 0) continue
      let alone = true
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && f.get(x + i, y + j) >= 0) alone = false
      if (alone) orphans.push(`${n}@${x},${y}`)
    }
  }
  if (orphans.length) fail(`pixel lẻ loi: ${orphans.join(' ')}`)
  for (const id of Object.keys(CAST)) {
    for (const d of ['down', 'up', 'left', 'right']) for (const f of [0, 1, 2]) {
      const fr = FRAMES.get(`${id}-${d}-${f}`)
      if (fr?.w !== 16 || fr?.h !== 24) fail(`${id}-${d}-${f}: phải là 16×24`)
    }
  }
  for (const n of Object.keys(ITEMS)) if (FRAMES.get(`${n}-0`)?.w !== 16) fail(`${n}: phải là 16×16`)
}

checks()
mkdirSync(join(ROOT, 'src/game'), { recursive: true })
const { sheet, json } = packAtlas()
save('public/art/sprites.png', sheet)
writeFileSync(join(ROOT, 'public/art/sprites.json'), JSON.stringify(json, null, 1))
save('public/art/tiles.png', tileSheet())
const tileMap = {}
TILES.forEach((t, i) => {
  tileMap[t.name] = { index: i, solid: t.solid }
  if (t.img.px.includes(-1)) tileMap[t.name].alpha = true // ô có phần trong suốt: đặt ở lớp trên nền
})
writeFileSync(join(ROOT, 'src/game/tiles.json'), JSON.stringify({
  tileSize: 16, columns: TILE_COLS, count: TILES.length, tiles: tileMap, groups: GROUPS,
  mix: {
    san: GROUND, co: GRASS, tuong: WALLS, chan: WALL_FOOT, mai: ROOFS, maiNoc: RIDGE, maiMep: EAVES,
    nuoc: ['nuoc-ho', 'nuoc-ho-2', 'nuoc-ho-3'], go: ['san-go', 'san-go-2'],
  },
  pairs: CRACKS,
}, null, 1))

for (const n of [...Object.keys(ITEMS), 'trang-kep']) save(`public/art/vat/${n}.png`, FRAMES.get(`${n}-0`))
const cover = gateScene(130, 100, 0.3)
save('public/art/cong-truong.png', cover)
save('public/art/cong-truong-chieu.png', tint(gateScene(130, 100, 1.3, true), 0xE9A06B))
save('public/art/hoi-truong.png', tint(hallScene(), 0xFFD49A))
const flower = phuongEp()
save('public/art/phuong-ep.png', flower)
save('public/favicon.png', flower)
save('public/art/giay-ke.png', paperLine())
save('public/art/rach.png', torn())
save('public/art/keo.png', tape())
save('public/art/cham.png', new Img(6, 2).rect(0, 0, 2, 2, 'G'))
save('public/media/placeholder.png', placeholder())
save('public/og.png', tint(gateScene(200, 105, 1.3, true), 0xE9A06B).scale(6))

// Ảnh xem tổng thể cho người, không vào sản phẩm
const scene = campusScene()
const stack = (imgs, bg) => {
  const w = Math.max(...imgs.map(i => i.w)), h = imgs.reduce((s, i) => s + i.h + 4, 4)
  const g = new Img(w + 8, h, bg)
  let y = 4
  for (const i of imgs) { g.blit(i, 4, y); y += i.h + 4 }
  return g
}
const nonWalk = [...FRAMES.keys()].filter(n => !/-(down|up|left|right)-\d$/.test(n))
const shelfSheet = (names, W) => {
  let x = 2, y = 2, row = 0
  const pos = names.map(n => {
    const f = FRAMES.get(n)
    if (x + f.w + 2 > W) { x = 2; y += row + 2; row = 0 }
    const p = [n, x, y]
    x += f.w + 2; row = Math.max(row, f.h)
    return p
  })
  const g = new Img(W, y + row + 2, 'b')
  for (const [n, a, b] of pos) g.blit(FRAMES.get(n), a, b)
  return g
}
const groupSheet = () => {
  let x = 2, y = 2, row = 0
  const pos = Object.entries(GROUPS).map(([name, { cols, rows }]) => {
    if (x + cols * 16 + 4 > scene.w) { x = 2; y += row + 4; row = 0 }
    const p = [name, cols, rows, x, y]
    x += cols * 16 + 4; row = Math.max(row, rows * 16)
    return p
  })
  const g = new Img(scene.w, y + row + 2, 'b')
  for (const [name, cols, rows, px, py] of pos) fillTiles(g, px, py, cols, rows, (c, r) => `${name}_${c}_${r}`)
  return g
}
save('docs/art-preview.png', stack([scene, groupSheet(), tileSheet(2, 'G'), shelfSheet(nonWalk, scene.w)], 'G').scale(3))
const ids = Object.keys(CAST)
const chars = new Img(12 * 18 + 2, ids.length * 26 + 2, 'b')
ids.forEach((id, r) => {
  let c = 0
  for (const d of ['down', 'up', 'left', 'right']) for (const f of [0, 1, 2]) chars.blit(FRAMES.get(`${id}-${d}-${f}`), 2 + c++ * 18, 2 + r * 26)
})
save('docs/art-preview-characters.png', chars.scale(3))

const walkCount = [...FRAMES.keys()].filter(n => /-(down|up|left|right)-\d$/.test(n)).length
console.log(`tile: ${TILES.length}, frame: ${FRAMES.size} (đi bộ ${walkCount}), bí danh: ${ALIAS.size}, atlas ${sheet.w}×${sheet.h}`)
