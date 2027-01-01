// Art do `npm run art` sinh ra phải khớp hợp đồng: game và nội dung gọi frame, tile theo tên.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const json = p => JSON.parse(readFileSync(new URL(p, root)))
const pngSize = p => {
  const b = readFileSync(new URL(p, root))
  assert.equal(b.toString('latin1', 1, 4), 'PNG', p)
  return [b.readUInt32BE(16), b.readUInt32BE(20)]
}

test('cỡ ảnh đúng DESIGN.md', () => {
  assert.deepEqual(pngSize('public/og.png'), [1200, 630])
  assert.deepEqual(pngSize('public/favicon.png'), [32, 32])
  assert.deepEqual(pngSize('public/media/placeholder.png'), [240, 180])
  assert.deepEqual(pngSize('public/art/cong-truong.png'), [130, 100])
  assert.deepEqual(pngSize('public/art/giay-ke.png'), [960, 28])
})

test('atlas đủ nhân vật 4 hướng 3 khung, frame nằm trong ảnh', () => {
  const { frames, meta } = json('public/art/sprites.json')
  assert.deepEqual(pngSize('public/art/sprites.png'), [meta.size.w, meta.size.h])
  for (const { frame: f } of Object.values(frames)) assert.ok(f.x + f.w <= meta.size.w && f.y + f.h <= meta.size.h)
  for (const id of ['hero', 'hero-cn', 'npc-ban-nam', 'npc-ban-nu', 'npc-thay', 'npc-co-giao', 'npc-bao-ve', 'npc-tra-da', 'npc-gac-cua', 'npc-khach']) {
    assert.ok(frames[id], id) // story.js dùng tên ngắn làm sprite
    for (const d of ['down', 'up', 'left', 'right']) for (const n of [0, 1, 2]) {
      const f = frames[`${id}-${d}-${n}`]?.frame
      assert.deepEqual([f?.w, f?.h], [16, 24], `${id}-${d}-${n}`)
    }
  }
  for (const n of ['anh', 'thu', 'the-sv', 'sach', 'tra-da', 've-xe', 'usb', 'mu-cu-nhan', 'bo-hoa']) {
    assert.ok(frames[`item-${n}`] && frames[`item-${n}-1`], n)
  }
  for (const n of ['trang-bay-0', 'trang-bay-3', 'trang-kep', 'bong-tan', 'cay-bang', 'cay-bang-2', 'cay-cau', 'cay-phuong', 'cay-xa-cu']) assert.ok(frames[n], n)
})

test('tile đúng lưới 16×16, đồ ghép đủ ô', () => {
  const { tileSize, columns, tiles, groups } = json('src/game/tiles.json')
  const [w, h] = pngSize('public/art/tiles.png')
  assert.equal(tileSize, 16)
  assert.equal(w, columns * 16)
  assert.equal(h % 16, 0)
  const indexes = Object.values(tiles).map(t => t.index)
  assert.equal(new Set(indexes).size, indexes.length)
  assert.ok(Math.max(...indexes) < columns * (h / 16))
  for (const [name, { cols, rows }] of Object.entries(groups)) {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) assert.ok(tiles[`${name}_${c}_${r}`], `${name}_${c}_${r}`)
  }
  for (const n of ['san-xi-mang', 'gach-la-nem', 'co-bon', 'co-vien-n', 'co-lom-se', 'nuoc-ho', 'ho-goc-nw', 'tuong-voi', 'mai-ngoi-mep', 'san-go']) assert.ok(tiles[n], n)
  assert.equal(tiles['tuong-voi'].solid, true)
  assert.equal(tiles['san-xi-mang'].solid, false)
})

// make-art ghi PNG bảng màu hoặc RGBA, filter 0, nên giải mã vài dòng là đủ. Trả [r, g, b, a] của một pixel.
const decodePNG = p => {
  const b = readFileSync(new URL(p, root)), idat = []
  let o = 8, palette, alpha, w, h, type
  while (o < b.length) {
    const n = b.readUInt32BE(o), tag = b.toString('latin1', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + n)
    if (tag === 'IHDR') [w, h, type] = [d.readUInt32BE(0), d.readUInt32BE(4), d[9]]
    if (tag === 'PLTE') palette = d
    if (tag === 'tRNS') alpha = d
    if (tag === 'IDAT') idat.push(d)
    o += 12 + n
  }
  assert.ok(type === 3 || type === 6, `${p}: kiểu PNG ${type}`)
  const raw = inflateSync(Buffer.concat(idat)), bpp = type === 3 ? 1 : 4
  return (x, y) => {
    const i = y * (w * bpp + 1) + 1 + x * bpp
    if (type === 6) return [...raw.subarray(i, i + 4)]
    const v = raw[i]
    return [palette[v * 3], palette[v * 3 + 1], palette[v * 3 + 2], alpha ? alpha[v] : 255]
  }
}

test('mép frame chỉ là trong suốt hoặc viền, không có hình bị cụt', () => {
  const { frames } = json('public/art/sprites.json')
  const at = decodePNG('public/art/sprites.png')
  const cocY = new Set(['luoi-ban-cong', 'day-phoi', 'day-dien']) // cố ý chạm mép để nối tiếp nhau
  const ink = '20,28,46' // viền #141C2E, bóng bong-* cũng là màu này
  const bad = []
  for (const [name, { frame: f }] of Object.entries(frames)) {
    if (cocY.has(name)) continue
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      if (x && y && x < f.w - 1 && y < f.h - 1) continue
      const [r, g, b, a] = at(f.x + x, f.y + y)
      if (a && `${r},${g},${b}` !== ink) bad.push(`${name}@${x},${y}`)
    }
  }
  assert.deepEqual(bad, [])
})

test('mix và pairs chỉ gọi tile có thật, sân đa số là bản trơn', () => {
  const { tiles, mix, pairs } = json('src/game/tiles.json')
  for (const n of [...Object.values(mix).flat(), ...Object.values(pairs).flat()]) assert.ok(tiles[n], n)
  assert.ok(mix.san.filter(n => n === 'san-xi-mang').length / mix.san.length >= 0.6)
  // tường và mái lặp thành con dấu nếu bản có hoa văn chiếm đa số
  assert.ok(mix.tuong.filter(n => n === 'tuong-voi').length / mix.tuong.length >= 0.5)
  assert.ok(mix.mai.filter(n => n.includes('reu')).length / mix.mai.length <= 1 / 8)
  assert.deepEqual(mix.nuoc, ['nuoc-ho', 'nuoc-ho-2', 'nuoc-ho-3'])
})
