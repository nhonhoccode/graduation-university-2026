// Tìm đường trên lưới nhỏ vẽ tay, rồi chạy thử trên map thật.
import test from 'node:test'
import assert from 'node:assert/strict'
import { findPath, pathBeside, pathToward } from '../src/game/path.js'
import { hallDoor, height, solid, spots, width } from '../src/game/world.js'

// # là ô chắn, chữ cái khác là ô trống.
const grid = (...rows) => ({
  width: rows[0].length,
  height: rows.length,
  blocked: (x, y) => rows[y]?.[x] !== '.',
})
const walkable = (g, from, path) => {
  let at = from
  for (const step of path) {
    assert.equal(Math.abs(step.x - at.x) + Math.abs(step.y - at.y), 1, 'mỗi bước một ô, không đi chéo')
    assert.ok(!g.blocked(step.x, step.y), `đi vào ô chắn ${step.x},${step.y}`)
    at = step
  }
  return at
}

const OPEN = grid(
  '.....',
  '.###.',
  '.#.#.',
  '.###.',
  '.....',
)

test('có đường: ngắn nhất, không gồm ô đứng, gồm ô đích', () => {
  const path = findPath(OPEN, { x: 0, y: 0 }, { x: 4, y: 4 })
  assert.equal(path.length, 8)
  assert.deepEqual(walkable(OPEN, { x: 0, y: 0 }, path), { x: 4, y: 4 })
})

test('đã đứng ở đích thì không phải đi', () => {
  assert.deepEqual(findPath(OPEN, { x: 0, y: 0 }, { x: 0, y: 0 }), [])
  assert.deepEqual(pathToward(OPEN, { x: 0, y: 0 }, { x: 0, y: 0 }), [])
})

test('không có đường trả về null', () => {
  assert.equal(findPath(OPEN, { x: 0, y: 0 }, { x: 2, y: 2 }), null, 'ô kín giữa vòng tường')
  assert.equal(findPath(OPEN, { x: 0, y: 0 }, { x: 1, y: 1 }), null, 'đích là ô chắn')
})

test('chạm ô chắn thì tới ô đi được gần nhất', () => {
  const g = grid(
    '.....',
    '.....',
    '#####',
    '.....',
  )
  const end = walkable(g, { x: 0, y: 0 }, pathToward(g, { x: 0, y: 0 }, { x: 3, y: 2 }))
  assert.deepEqual(end, { x: 3, y: 1 })
})

test('chạm ô kín hoặc ngoài map cũng tới được chỗ gần nhất, không lỗi', () => {
  const from = { x: 0, y: 0 }
  const end = walkable(OPEN, from, pathToward(OPEN, from, { x: 2, y: 2 }))
  assert.equal(Math.abs(end.x - 2) + Math.abs(end.y - 2), 2)
  assert.deepEqual(walkable(OPEN, from, pathToward(OPEN, from, { x: 2, y: 99 })).y, 4)
  assert.deepEqual(walkable(OPEN, from, pathToward(OPEN, from, { x: -5, y: 0 })), from)
})

test('hoà khoảng cách thì chọn ô ít bước hơn', () => {
  const g = grid(
    '..#..',
    '.....',
  )
  // (1,0), (3,0), (2,1) đều cách ô chắn 1, ô đầu chỉ mất một bước.
  assert.deepEqual(pathToward(g, { x: 0, y: 0 }, { x: 2, y: 0 }), [{ x: 1, y: 0 }])
})

test('chạm NPC thì dừng cạnh NPC', () => {
  const g = grid(
    '.....',
    '..#..',
    '.....',
  )
  const npc = { x: 2, y: 1 }
  const end = walkable(g, { x: 0, y: 0 }, pathBeside(g, { x: 0, y: 0 }, npc))
  assert.equal(Math.abs(end.x - npc.x) + Math.abs(end.y - npc.y), 1)
})

test('đã đứng cạnh NPC thì không đi nữa, không có ô cạnh tới được thì null', () => {
  const g = grid(
    '..#.',
    '.##.',
  )
  assert.deepEqual(pathBeside(g, { x: 1, y: 0 }, { x: 2, y: 0 }), [])
  assert.equal(pathBeside(g, { x: 0, y: 0 }, { x: 3, y: 1 }), null)
})

test('map thật: từ cổng đi được tới mọi spot ngoài hội trường, cửa khoá thì dừng trước cửa', () => {
  hallDoor.close()
  const map = { width, height, blocked: solid }
  const from = spots['xuat-phat']
  for (const [name, spot] of Object.entries(spots)) {
    if (name === 'san-khau') continue
    assert.ok(findPath(map, from, spot), name)
  }
  assert.equal(findPath(map, from, spots['san-khau']), null)
  const end = pathToward(map, from, { x: hallDoor.x, y: hallDoor.y }).at(-1)
  assert.deepEqual([end.x, end.y], [hallDoor.x, hallDoor.y + hallDoor.h])
})
