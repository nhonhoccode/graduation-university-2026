// Map trường: dữ liệu thuần, chạy được trong Node, không phụ thuộc Phaser.
// Quy ước đơn vị:
//   width, height, spots, solid(x, y), hallDoor, zones: tính bằng Ô. zones phủ hàng y0 <= y < y1.
//   props: tính bằng PIXEL, (x, y) là điểm giữa chân sprite, tức origin (0.5, 1). Vẽ theo thứ tự y.
//   ground: [hàng][cột] tên tile, luôn đục. above: cùng cỡ, null là trống, vẽ đè lên nhân vật.
// Thứ tự vẽ: ground, props + nhân vật (y-sort), above.
// Xem bố cục: `node tools/render-map.mjs`, thêm --debug để thấy ô solid và toạ độ.
import data from './tiles.json' with { type: 'json' }

const { tiles, mix, pairs, groups } = data

export const width = 28
export const height = 110
export const tileSize = 16

const grid = v => Array.from({ length: height }, () => Array(width).fill(v))
export const ground = grid('san-xi-mang')
export const above = grid(null)
export const props = []
const blocked = grid(false)

const hash = (x, y) => {
  const h = Math.imul(Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663), 0x9E3779B1)
  return (h ^ (h >>> 15)) >>> 0
}
const pick = (list, x, y) => list[hash(x, y) % list.length]
const each = (x, y, w, h, f) => { for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) f(c, r) }
const paint = (x, y, w, h, names) => each(x, y, w, h, (c, r) => { ground[r][c] = typeof names === 'string' ? names : pick(names, c, r) })
const block = (x, y, w = 1, h = 1) => each(x, y, w, h, (c, r) => { blocked[r][c] = true })

const GACH = ['gach-la-nem', 'gach-la-nem', 'gach-la-nem-2']

// Sân xi măng bốc từ mix.san, thỉnh thoảng một vết nứt đặt theo cặp ô.
const san = (x, y, w, h) => {
  paint(x, y, w, h, mix.san)
  each(x, y, w - 1, h - 1, (c, r) => {
    if (hash(c, r) % 53 === 0) [ground[r][c], ground[r][c + 1]] = pairs.ngang
    else if (hash(r, c) % 59 === 0) [ground[r][c], ground[r + 1][c]] = pairs.doc
  })
}
// Vùng có viền: bồn cỏ, bể cảnh. Viền vẽ trên nền xi măng nên đặt trên sân.
const patch = (prefix, x, y, w, h, inner) => each(x, y, w, h, (c, r) => {
  const ns = r === y ? 'n' : r === y + h - 1 ? 's' : '', ew = c === x ? 'w' : c === x + w - 1 ? 'e' : ''
  ground[r][c] = ns && ew ? `${prefix}-goc-${ns}${ew}` : ns || ew ? `${prefix}-vien-${ns || ew}` : pick(inner, c, r)
})
const bon = (x, y, w, h) => patch('co', x, y, w, h, mix.co)

// Mái ngói nhìn từ nam: nóc, thân, mép. Đầu mái chạm mép map thì không có gờ.
const roof = (x, y, w, h = 4) => each(x, y, w, h, (c, r) => {
  const band = r === y ? 'noc' : r === y + h - 1 ? 'mep' : ''
  const side = c === x && x > 0 ? 'trai' : c === x + w - 1 && x + w < width ? 'phai' : ''
  ground[r][c] = side ? ['mai-ngoi', band, side].filter(Boolean).join('-') : pick(band === 'noc' ? mix.maiNoc : band === 'mep' ? mix.maiMep : mix.mai, c, r)
})
// Tường 3 hàng: hai hàng cửa, một hàng chân ẩm. kind là cặp tile cửa, at là các cột đặt cửa, mặc định cách 3 ô.
const wall = (x, y, w, { kind = 'cua-chop', at } = {}) => each(x, y, w, 3, (c, r) => {
  const line = r - y, win = at ? at.includes(c) : (c - x) % 3 === 1
  ground[r][c] = line === 2 ? pick(mix.chan, c, r) : win ? `${kind}-${line ? 'duoi' : 'tren'}` : pick(mix.tuong, c, r)
})
const house = (x, y, w, opts) => { roof(x, y, w); wall(x, y + 4, w, opts) }
// Vách chạy dọc: nhìn thấy đỉnh tường, ô cuối là chân ẩm.
const vach = (x, y, h) => each(x, y, 1, h, (c, r) => { ground[r][c] = pick(r === y + h - 1 ? mix.chan : mix.tuong, c, r) })
// Hiên, hành lang: nền trơn, dải gạch bông giữa. Phủ kín gạch bông thì rối mắt.
const hien = (x, y, w) => { paint(x, y, w, 3, 'nen-ky-tuc'); paint(x, y + 1, w, 1, 'gach-hoa') }

// Tile có alpha không được nằm ở ground vì dưới nó không còn gì, nên đưa lên above.
const overlay = (name, c, r) => {
  if (tiles[name].alpha) above[r][c] = name
  else ground[r][c] = name
  if (tiles[name].solid) blocked[r][c] = true
}
const group = (name, x, y) => each(x, y, groups[name].cols, groups[name].rows, (c, r) => overlay(`${name}_${c - x}_${r - y}`, c, r))
// Đồ nội thất có alpha nằm ở above nên người đứng ngay dưới sẽ bị che đầu, chặn luôn hàng đó.
const bed = (x, y) => { group('giuong-tang', x, y); block(x, y + 3, 2, 1) }
const desk = (x, y) => { group('may-tinh', x, y); block(x, y + 2, 2, 1) }

// Dấu chân chắn đường [rộng, cao] tính bằng ô, căn từ ô chân trái dưới. Frame không có ở đây thì không chắn.
const FOOT = {
  'cay-bang': [1, 1], 'cay-bang-2': [1, 1], 'cay-xa-cu': [1, 1], 'cay-phuong': [1, 1], 'cay-bang-lang': [1, 1], 'cay-cau': [1, 1],
  'cot-co': [2, 1], 'ghe-da': [2, 1], 'ke-xe': [3, 2], 'xe-so': [2, 1], 'xe-dap': [2, 1], 'bot-bao-ve': [3, 2], 'bang-tin': [2, 1],
  'bon-hoa': [2, 1], 'hoa-giay': [2, 1], 'du-lon': [1, 1], 'ban-nhua': [2, 1], 'ghe-nhua': [1, 1], 'am-tra': [1, 1], 'binh-da': [1, 1],
  'xe-banh-mi': [2, 1], 'quan-photo': [3, 1], 'day-phoi': [3, 1], 'bon-inox': [2, 1], 'xo-nhua': [1, 1], 'dep-to-ong': [1, 1],
  'trong-truong': [2, 1], 'chau-nuoc': [2, 1], 'ban-ghe-go': [2, 1], 'rem-do': [2, 1], 'chau-cuc': [1, 1], 'hang-ghe': [3, 1],
}
const prop = (frame, tx, ty) => {
  const [w, h] = FOOT[frame] ?? [0, 0]
  props.push({ frame, x: (tx + (w || 1) / 2) * tileSize, y: (ty + 1) * tileSize })
  block(tx, ty - h + 1, w, h)
}
const row = (frame, xs, y) => xs.forEach(x => prop(frame, x, y))

// ---------------------------------------------------------------- nền
san(0, 0, width, height)

// ---------------------------------------------------------------- năm 1: sân rộng, thoáng, đối xứng quanh trục cổng
paint(0, 108, width, 2, 'san-be-tong')
block(0, 108, width, 2) // đã vào trường rồi, không đi ngược ra đường
each(0, 106, width, 2, (c, r) => { if (c < 10 || c > 17) overlay(`cong-truong_${c < 10 ? 0 : 7}_${r - 104}`, c, r) })
group('cong-truong', 10, 104)
paint(12, 98, 4, 10, GACH)
paint(1, 90, 26, 2, GACH)
vach(0, 90, 16)
vach(27, 90, 16)

// nhà xe mái tôn
paint(1, 96, 9, 2, 'mai-ton')
paint(1, 98, 9, 1, 'mai-ton-mep')
paint(1, 99, 9, 2, 'san-be-tong')
row('ke-xe', [1, 4, 7], 100)
block(1, 96, 9, 3)
prop('xe-so', 8, 102)
prop('xe-dap', 2, 102)

// bồn cây bàng
bon(2, 92, 6, 4)
prop('cay-bang', 4, 94)
bon(19, 92, 7, 4)
prop('cay-bang-2', 22, 94)
prop('ghe-da', 20, 97)
prop('la-bang', 3, 95)
prop('la-bang', 17, 93)
prop('la-bang', 23, 97)

prop('cot-co', 13, 95)
row('bon-hoa', [10, 16], 100)
prop('bang-tin', 9, 91)
prop('bot-bao-ve', 18, 103)

// ngách sau bốt: ghế đá, mèo nằm
bon(21, 100, 6, 4)
prop('cay-bang', 24, 101)
prop('hoa-giay', 19, 100)
prop('ghe-da', 22, 104)
props.push({ frame: 'npc-meo', x: 23 * tileSize, y: 105 * tileSize + 1 }) // nằm trên ghế nên phải vẽ sau ghế

house(0, 83, 12, { at: [1, 5, 9] })
house(16, 83, 12, { at: [18, 22, 26] })
prop('bang-ron', 7, 87)
prop('bang-ron', 20, 87)
prop('day-dien', 13.5, 85)

// ---------------------------------------------------------------- năm 2: hẻm gấp khúc chữ Z, chật, nhiều đồ
// dãy nhà trọ bên trái, khép hẻm
paint(0, 62, 3, 9, 'mai-ton')
paint(0, 71, 3, 1, 'mai-ton-mep')
wall(0, 72, 3)

// khối nhà giữa, buộc lối đi vòng qua
paint(8, 66, 7, 2, 'mai-ton')
paint(8, 68, 7, 1, 'mai-ton-mep')
wall(8, 69, 7, { at: [9, 13] })
prop('quan-photo', 10, 71)
// đồ dân dụng dựng sát tường, hẻm vẫn còn 3 ô trống
prop('cay-xa-cu', 3, 62)
prop('hoa-giay', 5, 62)
prop('cay-xa-cu', 8, 62)
prop('xe-dap', 10, 62)
prop('xe-so', 3, 68)
prop('xe-dap', 3, 70)
prop('xe-banh-mi', 8, 72)
prop('bon-hoa', 12, 72)

// quán trà đá dưới gốc xà cừ
paint(0, 75, 12, 8, 'dat-kho')
vach(0, 75, 8)
prop('cay-xa-cu', 2, 78)
prop('cay-xa-cu', 11, 81)
prop('du-lon', 6, 79)
prop('ban-nhua', 5, 80)
row('ghe-nhua', [4, 7], 80)
prop('ban-nhua', 8, 77)
prop('ghe-nhua', 10, 77)
prop('ghe-nhua', 9, 76)
prop('binh-da', 1, 81)
prop('am-tra', 2, 80)

// ký túc: mái phía sau, hai phòng không mái, hiên chạy dọc
roof(15, 62, 13)
paint(15, 66, 13, 6, 'nen-ky-tuc')
paint(15, 66, 13, 2, 'tuong-lop')
paint(15, 68, 13, 1, 'tuong-lop-chan')
vach(15, 66, 6)
vach(21, 66, 6)
vach(27, 66, 6)
hien(15, 72, 13)
bed(16, 66)
bed(19, 66)
bed(22, 66)
row('dep-to-ong', [16], 70)
row('xo-nhua', [20], 70)
prop('ban-ghe-go', 25, 69)

// sân phơi: ngách cụt sau ký túc
paint(16, 75, 12, 1, 'lan-can')
paint(20, 75, 4, 1, mix.san)
vach(16, 76, 7)
vach(27, 76, 7)
row('day-phoi', [18, 22], 78)
prop('day-phoi', 21, 81)
prop('bon-inox', 25, 80)
prop('xo-nhua', 18, 81)
prop('xo-nhua', 26, 77)

// ---------------------------------------------------------------- năm 3: khuôn viên khép kín, sân trong giữa hai phòng
paint(0, 61, 12, 1, mix.chan)
paint(16, 61, 12, 1, mix.chan)
house(0, 41, 12, { kind: 'cua-so' })
house(16, 41, 12, { kind: 'cua-so' })
paint(12, 41, 4, 7, 'nen-ky-tuc')
hien(0, 48, 28)
paint(0, 51, 9, 1, 'lan-can')
paint(19, 51, 9, 1, 'lan-can')

// thư viện
paint(0, 52, 9, 9, 'nen-phong-hoc')
paint(0, 52, 9, 2, 'ke-sach')
paint(0, 54, 9, 1, 'tuong-lop-chan')
vach(0, 52, 9)
vach(8, 52, 4)
vach(8, 59, 2)
paint(2, 56, 3, 1, 'ke-sach')
paint(2, 58, 3, 1, 'ke-sach')
prop('ban-ghe-go', 5, 57)

// giảng đường
paint(19, 52, 9, 9, 'nen-phong-hoc')
paint(19, 52, 9, 2, 'tuong-lop')
paint(19, 54, 9, 1, 'tuong-lop-chan')
vach(27, 52, 9)
vach(19, 52, 4)
vach(19, 59, 2)
group('bang-xanh', 22, 52)
row('ban-ghe-go', [21, 24], 57)
row('ban-ghe-go', [21, 24], 59)

// sân trong: trục giữa là bồn phượng rồi bể cảnh, người đi vòng hai bên
bon(12, 52, 4, 3)
prop('cay-phuong', 12, 53)
prop('cay-phuong', 15, 53)
patch('ho', 12, 55, 4, 3, mix.nuoc)
prop('trong-truong', 1, 50)
prop('chau-nuoc', 25, 50)
prop('cay-phuong', 10, 56)
prop('ghe-da', 10, 60)
prop('quat-tran', 6, 48)
prop('quat-tran', 21, 48)

// ---------------------------------------------------------------- năm 4: một đường thẳng dài giữa hai hàng cau
paint(12, 29, 4, 12, 'san-be-tong')
bon(9, 29, 3, 12)
bon(16, 29, 3, 12)
for (const y of [31, 34, 37, 40]) { prop('cay-cau', 10, y); prop('cay-cau', 17, y) }
paint(10, 26, 8, 3, 'cau-thang')
paint(0, 26, 10, 1, 'go-trang')
paint(18, 26, 10, 1, 'go-trang')
each(0, 27, 10, 2, (c, r) => { ground[r][c] = r === 27 ? pick(mix.tuong, c, r) : pick(mix.chan, c, r) })
each(18, 27, 10, 2, (c, r) => { ground[r][c] = r === 27 ? pick(mix.tuong, c, r) : pick(mix.chan, c, r) })

// phòng đồ án
paint(0, 30, 9, 9, 'nen-phong-hoc')
paint(0, 30, 9, 2, 'tuong-lop')
paint(0, 32, 9, 1, 'tuong-lop-chan')
vach(0, 30, 10)
vach(8, 30, 4)
vach(8, 37, 3)
paint(0, 39, 9, 1, mix.chan)
desk(2, 33)
desk(5, 33)
prop('ban-ghe-go', 2, 37)
prop('ban-ghe-go', 5, 37)

// vườn nhỏ bên phải: rặng cau thưa, ghế đá khuất
bon(19, 30, 8, 9)
for (const [x, y] of [[20, 32], [23, 31], [26, 33], [20, 37], [25, 38]]) prop('cay-cau', x, y)
prop('ghe-da', 22, 35)
prop('bon-hoa', 22, 37)

// sân trước
paint(11, 19, 6, 7, GACH)
paint(0, 19, width, 2, GACH)
bon(2, 21, 7, 4)
bon(19, 21, 7, 4)
row('cay-bang-lang', [3, 7], 23)
row('cay-bang-lang', [20, 24], 23)
row('chau-cuc', [11, 16], 19)

// ---------------------------------------------------------------- hội trường
paint(0, 0, width, 15, mix.mai)
paint(3, 0, 22, 4, 'tuong-do')
paint(3, 4, 22, 3, 'san-khau')
paint(3, 7, 22, 1, 'san-khau-mep')
paint(12, 7, 4, 1, 'san-khau-bac')
paint(3, 8, 22, 7, mix.go)
group('phong-le', 11, 0)
row('rem-do', [6, 20], 3)
row('chau-cuc', [4, 7, 10, 17, 20, 23], 6)
for (const y of [9, 11, 13]) row('hang-ghe', [5, 8, 17, 20], y)

// mặt tiền: hai ô mái qua cửa nằm ở above để người đi lọt dưới mái
roof(0, 15, width, 2)
each(13, 15, 2, 2, (c, r) => { above[r][c] = ground[r][c] })
paint(13, 15, 2, 2, mix.go)
each(0, 17, width, 2, (c, r) => {
  const win = [2, 5, 22, 25].includes(c)
  ground[r][c] = r === 18 ? (win ? 'cua-so-duoi' : pick(mix.chan, c, r)) : win ? 'cua-so-tren' : pick(mix.tuong, c, r)
})
// sảnh lõm: hai cột vôi kẹp cửa
paint(11, 17, 6, 1, 'hanh-lang-tren')
paint(11, 18, 6, 1, 'hanh-lang')
for (const c of [11, 16]) { ground[17][c] = 'cot-hanh-lang-tren'; ground[18][c] = 'cot-hanh-lang' }
prop('bang-ron', 8, 17)
prop('bang-ron', 19, 17)

// ---------------------------------------------------------------- cửa hội trường
// open()/close() đổi tile trong ground rồi trả về các ô vừa đổi [{x, y, tile}] để game vẽ lại.
// solid() đọc cờ của tile nên tự đúng. Trạng thái sống theo module: game gọi lại open() hoặc close() mỗi lần khởi động.
const setDoor = open => {
  hallDoor.isOpen = open
  const cells = []
  each(hallDoor.x, hallDoor.y, hallDoor.w, hallDoor.h, (c, r) => {
    ground[r][c] = `cua-hoi-truong-${open ? 'mo' : 'dong'}_${c - hallDoor.x}_${r - hallDoor.y}`
    cells.push({ x: c, y: r, tile: ground[r][c] })
  })
  return cells
}
export const hallDoor = { x: 13, y: 17, w: 2, h: 2, isOpen: false, open: () => setDoor(true), close: () => setDoor(false) }
hallDoor.close()

// ---------------------------------------------------------------- tra cứu
export const solid = (x, y) => x < 0 || y < 0 || x >= width || y >= height || blocked[y][x] || tiles[ground[y][x]].solid

export const spots = {
  'xuat-phat': { x: 13, y: 103 },
  'n1-san-co': { x: 16, y: 96 },
  'n1-bang-tin': { x: 9, y: 92 },
  'n1-ghe-da': { x: 21, y: 98 },
  'n1-bao-ve': { x: 17, y: 103 },
  'n1-ban': { x: 11, y: 94 },
  'ghe-da': { x: 23, y: 105 },
  'n2-quan-tra': { x: 4, y: 79 },
  'n2-ky-tuc': { x: 18, y: 70 },
  'n2-san-phoi': { x: 20, y: 80 },
  'n2-tra-da': { x: 3, y: 81 },
  'n2-ban': { x: 5, y: 64 },
  'quan-tra': { x: 8, y: 79 },
  'ky-tuc': { x: 24, y: 71 },
  'n3-thu-vien': { x: 6, y: 59 },
  'n3-giang-duong': { x: 25, y: 58 },
  'n3-hanh-lang': { x: 22, y: 49 }, // sau giảng đường: từ thư viện đi thẳng sang trang 8 phải gần hơn sang trang 9
  'n3-thu-thu': { x: 7, y: 55 },
  'n3-thay': { x: 22, y: 55 },
  'thu-vien': { x: 1, y: 57 },
  'n4-loi-cau': { x: 13, y: 36 },
  'n4-phong-do-an': { x: 4, y: 37 },
  'n4-bac-thang': { x: 12, y: 27 },
  'n4-co-giao': { x: 15, y: 30 },
  'n4-ban': { x: 22, y: 36 },
  'n4-ghe-da': { x: 24, y: 34 }, // cạnh ghế đá khuất trong vườn cau: trang người yêu
  'n4-san-truoc': { x: 5, y: 22 }, // bồn bằng lăng sân trước hội trường: trang gia đình
  'loi-cau': { x: 25, y: 33 },
  'gac-cua': { x: 15, y: 19 },
  'san-khau': { x: 13, y: 5 },
}

export const zones = [
  { id: 'nam-1', y0: 86, y1: 110, tint: 0xFFFFFF, shadow: 1 },
  { id: 'nam-2', y0: 62, y1: 86, tint: 0xFFEFC9, shadow: 2 },
  { id: 'nam-3', y0: 44, y1: 62, tint: 0xFFD49A, shadow: 3 },
  { id: 'nam-4', y0: 17, y1: 44, tint: 0xE9A06B, shadow: 4 },
  { id: 'hoi-truong', y0: 0, y1: 17, tint: 0xFFEFC9, shadow: 0 },
]

export default { width, height, tileSize, ground, above, props, solid, spots, zones, hallDoor }
