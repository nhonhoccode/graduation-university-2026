#!/usr/bin/env node
// Ghép toàn map thành PNG, không cần trình duyệt: node tools/render-map.mjs [--debug] [--rows a-b] [--scale n] [--out file]
// --debug tô đỏ ô solid, tô tím spot, đánh số hàng mỗi 10 ô để đối chiếu toạ độ trong world.js.
import { readFileSync, writeFileSync } from 'node:fs'
import { inflateSync, deflateSync, crc32 } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import * as world from '../src/game/world.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1] }
const debug = process.argv.includes('--debug')
const [rowA, rowB] = arg('rows', `0-${world.height}`).split('-').map(Number)
const scale = Number(arg('scale', 1))
const out = arg('out', `${root}docs/map-preview.png`)

// shortcut: chỉ đọc PNG bảng màu 8-bit filter 0 đúng như make-art ghi, make-art đổi định dạng thì mở rộng ở đây.
const readPNG = rel => {
  const b = readFileSync(root + rel), idat = []
  let o = 8, w, h, plte, trns = []
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len)
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 3) throw new Error(`${rel}: không phải PNG bảng màu 8-bit`) }
    if (type === 'PLTE') plte = d
    if (type === 'tRNS') trns = d
    if (type === 'IDAT') idat.push(d)
    o += len + 12
  }
  const raw = inflateSync(Buffer.concat(idat)), px = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    if (raw[y * (w + 1)] !== 0) throw new Error(`${rel}: filter khác 0`)
    for (let x = 0; x < w; x++) {
      const i = raw[y * (w + 1) + 1 + x]
      px.set([plte[i * 3], plte[i * 3 + 1], plte[i * 3 + 2], i < trns.length ? trns[i] : 255], (y * w + x) * 4)
    }
  }
  return { w, h, px }
}
const chunk = (type, data) => {
  const t = Buffer.from(type, 'latin1'), len = Buffer.alloc(4), crc = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
}
const writePNG = (path, { w, h, px }) => {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) raw[y * (w * 3 + 1) + 1 + x * 3 + k] = px[(y * w + x) * 4 + k]
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
}

const tiles = JSON.parse(readFileSync(root + 'src/game/tiles.json'))
const atlas = JSON.parse(readFileSync(root + 'public/art/sprites.json')).frames
const tilePNG = readPNG('public/art/tiles.png'), spritePNG = readPNG('public/art/sprites.png')
const T = world.tileSize, W = world.width * T, H = (rowB - rowA) * T, top = rowA * T
const canvas = { w: W, h: H, px: new Uint8Array(W * H * 4) }

const blit = (src, sx, sy, w, h, dx, dy) => {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = dx + x, Y = dy + y - top
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue
    const s = ((sy + y) * src.w + sx + x) * 4
    if (src.px[s + 3]) canvas.px.set(src.px.subarray(s, s + 3), (Y * W + X) * 4), canvas.px[(Y * W + X) * 4 + 3] = 255
  }
}
const drawTile = (name, cx, cy) => {
  const i = tiles.tiles[name].index
  blit(tilePNG, (i % tiles.columns) * T, Math.floor(i / tiles.columns) * T, T, T, cx * T, cy * T)
}
const drawLayer = layer => layer.forEach((row, cy) => row.forEach((name, cx) => { if (name) drawTile(name, cx, cy) }))

drawLayer(world.ground)
for (const { frame, x, y } of [...world.props].sort((a, b) => a.y - b.y)) {
  const f = atlas[frame].frame
  blit(spritePNG, f.x, f.y, f.w, f.h, Math.round(x - f.w / 2), y - f.h)
}
drawLayer(world.above)

// Ánh chiều theo khu, nhân màu như lớp MULTIPLY trong game.
for (const { y0, y1, tint } of world.zones) {
  const m = [tint >> 16, (tint >> 8) & 255, tint & 255]
  for (let y = Math.max(0, y0 * T - top); y < Math.min(H, y1 * T - top); y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) {
    const i = (y * W + x) * 4 + k
    canvas.px[i] = canvas.px[i] * m[k] / 255
  }
}

if (debug) {
  const mark = (cx, cy, rgb, keep) => {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const Y = cy * T + y - top
      if (Y < 0 || Y >= H) continue
      const i = (Y * W + cx * T + x) * 4
      for (let k = 0; k < 3; k++) canvas.px[i + k] = canvas.px[i + k] * keep + rgb[k] * (1 - keep)
    }
  }
  for (let cy = 0; cy < world.height; cy++) for (let cx = 0; cx < world.width; cx++) if (world.solid(cx, cy)) mark(cx, cy, [255, 0, 0], 0.65)
  for (const { x, y } of Object.values(world.spots)) mark(x, y, [255, 0, 255], 0.3)
  // Vạch mỗi 5 ô, vạch dài mỗi 10 ô: đếm vạch để ra toạ độ, khỏi cần vẽ chữ số.
  for (let i = 0; i < world.width; i += 5) for (let y = 0; y < (i % 10 ? 4 : 8); y++) canvas.px.set([0, 255, 255], (y * W + i * T) * 4)
  for (let i = 0; i < world.height; i += 5) for (let x = 0; x < (i % 10 ? 4 : 8); x++) { const Y = i * T - top; if (Y >= 0 && Y < H) canvas.px.set([0, 255, 255], (Y * W + x) * 4) }
}

const scaled = { w: W * scale, h: H * scale, px: new Uint8Array(W * H * 4 * scale * scale) }
for (let y = 0; y < scaled.h; y++) for (let x = 0; x < scaled.w; x++) {
  const s = (Math.floor(y / scale) * W + Math.floor(x / scale)) * 4
  scaled.px.set(canvas.px.subarray(s, s + 4), (y * scaled.w + x) * 4)
}
writePNG(out, scaled)
console.log(`${out} ${scaled.w}×${scaled.h}`)
