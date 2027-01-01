// Tìm đường 4 hướng trên lưới, không phụ thuộc Phaser. grid = { width, height, blocked(x, y) }.
// Mọi hàm trả về danh sách ô phải đi, không gồm ô đứng, [] là đang ở đích, null là không có đường.
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]

// BFS từ from. order xếp theo khoảng cách tăng dần nên ô đầu tiên khớp luôn là ô gần nhất theo số bước.
function flood({ width, height, blocked }, from) {
  const prev = new Int32Array(width * height).fill(-1)
  const start = from.y * width + from.x
  const order = [start]
  prev[start] = start
  for (let i = 0; i < order.length; i++) {
    const x = order[i] % width, y = (order[i] - x) / width
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const at = ny * width + nx
      if (prev[at] !== -1 || blocked(nx, ny)) continue
      prev[at] = order[i]
      order.push(at)
    }
  }
  return { order, prev, width }
}

function trace({ prev, width }, end) {
  const path = []
  for (let at = end; prev[at] !== at; at = prev[at]) path.push({ x: at % width, y: Math.floor(at / width) })
  return path.reverse()
}

const dist = ({ width }, at, to) => Math.abs((at % width) - to.x) + Math.abs(Math.floor(at / width) - to.y)

export function findPath(grid, from, to) {
  if (grid.blocked(to.x, to.y)) return null
  const reach = flood(grid, from)
  const end = to.y * grid.width + to.x
  return reach.prev[end] === -1 ? null : trace(reach, end)
}

// Chạm vào ô không tới được thì đi tới ô tới được gần chỗ chạm nhất, hoà thì chọn ô ít bước hơn.
export function pathToward(grid, from, to) {
  const reach = flood(grid, from)
  let best = reach.order[0], bestDist = Infinity
  for (const at of reach.order) {
    const d = dist(reach, at, to)
    if (d < bestDist) [best, bestDist] = [at, d]
  }
  return trace(reach, best)
}

// Dừng ở một ô cạnh `to`, ví dụ để nói chuyện với NPC đang chiếm ô đó.
export function pathBeside(grid, from, to) {
  if (dist({ width: grid.width }, from.y * grid.width + from.x, to) === 1) return []
  const reach = flood(grid, from)
  const end = reach.order.find(at => dist(reach, at, to) === 1)
  return end === undefined ? null : trace(reach, end)
}
