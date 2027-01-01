// Map phải đi được từ cổng tới sân khấu, cửa hội trường khoá thật, và chỉ dùng tile, frame có thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import world, { width, height, ground, above, props, solid, spots, tileSize, zones, hallDoor } from '../src/game/world.js'
import { findPath } from '../src/game/path.js'
import { zones as story, ending } from '../src/content/story.js'

const json = p => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url)))
const { tiles } = json('src/game/tiles.json')
const { frames } = json('public/art/sprites.json')

const ZONE_SPOTS = {
  'nam-1': ['n1-san-co', 'n1-bang-tin', 'n1-ghe-da', 'n1-bao-ve', 'n1-ban', 'xuat-phat', 'ghe-da'],
  'nam-2': ['n2-quan-tra', 'n2-ky-tuc', 'n2-san-phoi', 'n2-tra-da', 'n2-ban', 'quan-tra', 'ky-tuc'],
  'nam-3': ['n3-thu-vien', 'n3-giang-duong', 'n3-hanh-lang', 'n3-thu-thu', 'n3-thay', 'thu-vien'],
  'nam-4': ['n4-loi-cau', 'n4-phong-do-an', 'n4-bac-thang', 'n4-ghe-da', 'n4-san-truoc', 'n4-co-giao', 'n4-ban', 'loi-cau', 'gac-cua'],
}
const key = (x, y) => y * width + x
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const bfs = (start, free = (x, y) => !solid(x, y)) => {
  const seen = new Set([key(start.x, start.y)]), queue = [start]
  while (queue.length) {
    const { x, y } = queue.pop()
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen.has(key(nx, ny)) || !free(nx, ny)) continue
      seen.add(key(nx, ny))
      queue.push({ x: nx, y: ny })
    }
  }
  return seen
}
const withDoor = (open, fn) => {
  open ? hallDoor.open() : hallDoor.close()
  try { return fn() } finally { hallDoor.close() }
}

test('kích thước map và lớp tile đúng cỡ', () => {
  assert.equal(world.tileSize, 16)
  assert.ok(width >= 24 && width <= 30, 'rộng')
  assert.ok(height >= 90 && height <= 110, 'cao')
  for (const layer of [ground, above]) {
    assert.equal(layer.length, height)
    for (const row of layer) assert.equal(row.length, width)
  }
})

test('mọi tile tồn tại, ground luôn đục', () => {
  const dong = ground.flat(), mo = withDoor(true, () => ground.flat())
  for (const name of [...dong, ...mo]) {
    assert.ok(tiles[name], `tile ${name}`)
    assert.ok(!tiles[name].alpha, `${name} có alpha, không đặt ở ground`)
  }
  for (const name of above.flat()) if (name !== null) assert.ok(tiles[name], `tile ${name}`)
})

test('mọi prop có frame thật và nằm trong map', () => {
  for (const { frame, x, y } of props) {
    assert.ok(frames[frame], `frame ${frame}`)
    assert.ok(x >= 0 && x <= width * 16 && y > 0 && y <= height * 16, `${frame} ${x},${y}`)
  }
})

test('đủ spot của mỗi khu, đúng khu, không trùng ô', () => {
  const zoneOf = y => zones.filter(z => y >= z.y0 && y < z.y1)
  for (const [id, names] of Object.entries(ZONE_SPOTS)) for (const name of names) {
    assert.ok(spots[name], `thiếu spot ${name}`)
    assert.deepEqual(zoneOf(spots[name].y).map(z => z.id), [id], name)
  }
  const cells = Object.values(spots).map(s => key(s.x, s.y))
  assert.equal(new Set(cells).size, cells.length, 'hai spot trùng ô')
})

test('mọi spot, item, sprite story.js gọi đều có trong map và atlas', () => {
  for (const { memories, npcs } of story) {
    for (const { spot, item } of memories) { assert.ok(spots[spot], spot); assert.ok(frames[item], item) }
    for (const { spot, sprite } of npcs) { assert.ok(spots[spot], spot); assert.ok(frames[sprite], sprite) }
  }
  assert.ok(spots[ending.gate.spot])
})

test('không có ô đi được nào bị cô lập', () => withDoor(true, () => {
  const seen = bfs(spots['xuat-phat']), lost = []
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!solid(x, y) && !seen.has(key(x, y))) lost.push(`${x},${y}`)
  assert.deepEqual(lost, [])
}))

test('zones phủ kín map, không chồng nhau, đúng màu DESIGN.md', () => {
  const sorted = [...zones].sort((a, b) => a.y0 - b.y0)
  assert.equal(sorted[0].y0, 0)
  assert.equal(sorted.at(-1).y1, height)
  sorted.slice(1).forEach((z, i) => assert.equal(z.y0, sorted[i].y1, z.id))
  assert.deepEqual(zones.map(z => [z.id, z.tint, z.shadow]), [
    ['nam-1', 0xFFFFFF, 1], ['nam-2', 0xFFEFC9, 2], ['nam-3', 0xFFD49A, 3], ['nam-4', 0xE9A06B, 4], ['hoi-truong', 0xFFEFC9, 0],
  ])
})

test('mọi spot không nằm trên ô solid, kể cả khi cửa khoá', () => {
  for (const [name, { x, y }] of Object.entries(spots)) assert.ok(!solid(x, y), name)
})

test('cửa mở: từ xuat-phat tới được mọi spot', () => withDoor(true, () => {
  const seen = bfs(spots['xuat-phat'])
  for (const [name, { x, y }] of Object.entries(spots)) assert.ok(seen.has(key(x, y)), name)
}))

test('NPC đứng ở spot không chặn đường của ai', () => withDoor(true, () => {
  const npcs = new Set([...story.flatMap(z => z.npcs), ending.gate].map(n => key(spots[n.spot].x, spots[n.spot].y)))
  assert.ok(npcs.size >= 9)
  const seen = bfs(spots['xuat-phat'], (x, y) => !solid(x, y) && !npcs.has(key(x, y)))
  for (const [name, { x, y }] of Object.entries(spots)) {
    if (npcs.has(key(x, y))) assert.ok(DIRS.some(([dx, dy]) => seen.has(key(x + dx, y + dy))), `không tới cạnh được ${name}`)
    else assert.ok(seen.has(key(x, y)), name)
  }
}))

test('cửa khoá: không vào được bên trong, ngoài sân vẫn đi hết', () => withDoor(false, () => {
  assert.ok(solid(hallDoor.x, hallDoor.y))
  const seen = bfs(spots['xuat-phat'])
  assert.ok(!seen.has(key(spots['san-khau'].x, spots['san-khau'].y)), 'lọt vào hội trường khi khoá')
  for (const [name, { x, y }] of Object.entries(spots)) if (name !== 'san-khau') assert.ok(seen.has(key(x, y)), name)
  // không có ô nào của vùng trong nhà lọt vào phần đi được
  for (const k of seen) assert.ok(k / width >= zones.find(z => z.id === 'hoi-truong').y1, `ô ${k % width},${Math.floor(k / width)}`)
}))

test('open() trả về đúng các ô đổi, close() trả lại trạng thái cũ', () => {
  const before = ground.flat().join()
  const cells = hallDoor.open()
  assert.equal(cells.length, hallDoor.w * hallDoor.h)
  for (const { x, y, tile } of cells) { assert.equal(ground[y][x], tile); assert.ok(!solid(x, y)) }
  assert.equal(hallDoor.isOpen, true)
  hallDoor.close()
  assert.equal(hallDoor.isOpen, false)
  assert.equal(ground.flat().join(), before)
})

test('đường chính từ cổng tới cửa và từ cửa tới sân khấu rộng ít nhất 3 ô', () => withDoor(true, () => {
  // Ô (x, y) đi được khi cả khối 3×3 quanh nó trống: tồn tại đường nghĩa là lối đi đủ 3 ô.
  const wide = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (solid(x + i, y + j)) return false; return true }
  const yard = bfs({ x: spots['xuat-phat'].x, y: spots['xuat-phat'].y }, wide)
  assert.ok(yard.has(key(hallDoor.x, hallDoor.y + hallDoor.h + 1)), 'nghẽn trên đường tới cửa')
  const hall = bfs({ x: hallDoor.x, y: 13 }, wide)
  assert.ok(hall.has(key(spots['san-khau'].x, spots['san-khau'].y)), 'nghẽn trong hội trường')
}))

test('không đồ vật nào đứng cùng hàng đè lên trang sổ, trông như một vật có cánh', () => {
  const pages = story.flatMap(z => z.memories).map(m => spots[m.spot])
  for (const { frame, x, y } of props) {
    const half = frames[frame].sourceSize.w / 2
    for (const p of pages) {
      const hit = Math.floor((y - 1) / tileSize) === p.y && (p.x + 1) * tileSize > x - half && p.x * tileSize < x + half
      assert.ok(!hit, `${frame} ở (${x}, ${y}) đè trang sổ tại (${p.x}, ${p.y})`)
    }
  }
})

test('đi tự nhiên trong năm 3 gặp đúng thứ tự trang 7, 8, 9', () => {
  const grid = { width, height, blocked: solid }
  const steps = (a, b) => findPath(grid, spots[a], spots[b]).length
  assert.ok(steps('n3-thu-vien', 'n3-giang-duong') < steps('n3-thu-vien', 'n3-hanh-lang'))
})
