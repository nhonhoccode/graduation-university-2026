// fill() và các giới hạn nội dung của story.js: tên frame, tên spot, độ dài câu, dấu [MẪU].
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fill } from '../src/content/fill.js'
import { site, zones, ending } from '../src/content/story.js'

const BAN = { call: 'bạn', self: 'mình' }
const THAY = { call: 'thầy', self: 'em' }
const BO = { call: 'bố', self: 'con' }
const STRANGER = { token: null, name: null, call: 'bạn', self: 'mình', group: 'stranger' }

test('thay biến xưng hô, kể cả viết hoa', () => {
  assert.equal(fill('{Ban} đi cùng {minh} nhé', THAY), 'Thầy đi cùng em nhé')
  assert.equal(fill('Cảm ơn {ban}. {Minh} đợi {ban}.', BO), 'Cảm ơn bố. Con đợi bố.')
  assert.equal(fill('Gửi {ten}', { name: 'Hương' }), 'Gửi Hương')
})

test('bỏ [MẪU] đầu chuỗi, chỉ ở đầu chuỗi', () => {
  assert.equal(fill('[MẪU] Chào {ban}', BAN), 'Chào bạn')
  assert.equal(fill('[MẪU] {Ban} ơi', BO), 'Bố ơi')
  assert.equal(fill('Dấu [MẪU] ở giữa', BAN), 'Dấu [MẪU] ở giữa')
  assert.equal(fill('[MẪU] Chào'.normalize('NFD'), BAN), 'Chào')
})

test('NFC cho cả chuỗi lẫn tên dán từ máy Mac', () => {
  const name = 'Hương'.normalize('NFD')
  assert.notEqual(name, 'Hương')
  assert.equal(fill('Gửi {ten}', { name }), 'Gửi Hương')
  assert.equal(fill('thầy'.normalize('NFD')), 'Thầy')
})

test('{ten} rỗng rơi về {ban}', () => {
  for (const name of ['', '   ', null, undefined]) assert.equal(fill('Gửi {ten}', { ...THAY, name }), 'Gửi thầy')
  assert.equal(fill('Gửi {ten}', STRANGER), 'Gửi bạn')
  assert.equal(fill('{ten} ơi', BO), 'Bố ơi')
})

test('viết hoa đầu chuỗi đúng tiếng Việt', () => {
  assert.equal(fill('đi thôi'), 'Đi thôi')
  assert.equal(fill('ơi'), 'Ơi')
  assert.equal(fill('ắt hẳn'.normalize('NFD')), 'Ắt hẳn')
  assert.equal(fill('{ban} ơi', { call: 'đồng chí' }), 'Đồng chí ơi')
  assert.equal(fill('{Ban}', { call: 'ông ấy' }), 'Ông ấy')
  assert.equal(fill('{Minh}', { self: 'ếch' }), 'Ếch')
  assert.equal(fill('“{ban} ơi”', BAN), '“Bạn ơi”')
  assert.equal(fill('…ừ', BAN), '…Ừ')
  assert.equal(fill('25/11 đi nhé', BAN), '25/11 đi nhé')
})

test('không viết hoa link và đường dẫn', () => {
  assert.equal(fill('[MẪU] https://www.google.com/maps'), 'https://www.google.com/maps')
  assert.equal(fill('/media/trang-1.jpg'), '/media/trang-1.jpg')
})

test('không chết khi guest thiếu trường', () => {
  for (const guest of [undefined, null, {}, { call: null, self: undefined }, { call: '', self: ' ' }]) {
    assert.equal(fill('{Ban} và {minh}, {ten}', guest), 'Bạn và mình, bạn')
  }
  assert.equal(fill(undefined), '')
  assert.equal(fill(null, BAN), '')
  assert.equal(fill('{ten}', { name: 42 }), '42')
})

test('giá trị khách không bị diễn giải lại', () => {
  assert.equal(fill('Gửi {ten}', { name: '$& {ban}', call: 'thầy' }), 'Gửi $& {ban}')
  assert.equal(fill('Còn {thieu} trang', BAN), 'Còn {thieu} trang')
})

// Câu thoại tính theo chữ khách thật nhìn thấy, sau khi đã thay biến.
const SPOTS = [
  ['n1-san-co', 'n1-bang-tin', 'n1-ghe-da'], ['n1-bao-ve', 'n1-ban'],
  ['n2-quan-tra', 'n2-ky-tuc', 'n2-san-phoi'], ['n2-tra-da', 'n2-ban'],
  ['n3-thu-vien', 'n3-giang-duong', 'n3-hanh-lang'], ['n3-thu-thu', 'n3-thay'],
  ['n4-loi-cau', 'n4-phong-do-an', 'n4-bac-thang', 'n4-ghe-da', 'n4-san-truoc'], ['n4-co-giao', 'n4-ban'],
]
const sentences = s => s.split(/(?<=[.!?…][”"]?)\s+/)
const lines = [
  ...site.intro.lines, ...site.intro.dan, ...ending.gate.lines, ...ending.gate.locked,
  ending.invite.body, ending.letter.greeting, ending.contact.lead,
  ...zones.flatMap(z => [z.intro, z.bridge, ...(z.dan ?? []), ...z.npcs.flatMap(n => [...n.lines, ...n.dan])]),
]
const pages = zones.flatMap(z => z.memories)

test('story.js đúng khung hợp đồng, spot và frame có thật', () => {
  const { frames } = JSON.parse(readFileSync(new URL('../public/art/sprites.json', import.meta.url)))
  assert.deepEqual(zones.map(z => [z.id, z.year]), [['nam-1', 1], ['nam-2', 2], ['nam-3', 3], ['nam-4', 4]])
  zones.forEach((z, i) => {
    assert.deepEqual(z.memories.map(m => m.spot), SPOTS[i * 2])
    assert.deepEqual(z.npcs.map(n => n.spot), SPOTS[i * 2 + 1])
    assert.ok(z.title && z.subtitle && z.intro && z.bridge, z.id)
  })
  assert.equal(ending.gate.spot, 'gac-cua')
  assert.equal(new Set(pages.map(m => m.id)).size, 14)
  // mảnh giấy mở đầu ghi số trang bằng chữ số, phải khớp số trang thật
  assert.match(site.intro.note, new RegExp(`mất ${pages.length} trang`))
  for (const m of pages) {
    assert.ok(/^item-/.test(m.item) && frames[m.item], m.item)
    assert.ok(m.title && m.text && m.caption, m.id)
    // ảnh minh hoạ nằm trong public/media, hoặc null thì trang chỉ có chữ
    assert.ok(m.photo === null || existsSync(new URL(`../public/media/${m.photo}`, import.meta.url)), m.id)
  }
  assert.equal(new Set(pages.map(m => m.item)).size, 9)
  for (const n of [...zones.flatMap(z => z.npcs), ending.gate]) assert.ok(/^npc-/.test(n.sprite) && frames[n.sprite], n.sprite)
  assert.equal(site.ceremony.isoDate, '2026-11-25')
  assert.equal(site.ceremony.dateText, 'Thứ Tư, 25 tháng 11 năm 2026')
})

test('mọi chuỗi là NFC, dấu [MẪU] chỉ đứng đầu chuỗi để fill() bỏ được', () => {
  const walk = v => {
    if (typeof v === 'string') {
      assert.equal(v, v.normalize('NFC'), v)
      if (v.includes('[MẪU]')) assert.ok(v.startsWith('[MẪU] '), v)
    } else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk({ site, zones, ending })
})
test('đọc được ở cả 3 kiểu xưng hô, trong giới hạn DESIGN.md', () => {
  for (const guest of [BAN, THAY, BO]) {
    for (const l of lines) {
      const s = fill(l, guest)
      assert.ok(s.length <= 110, `${s.length}: ${s}`)
      assert.ok(!/[{}]/.test(s) || l.includes('{thieu}'), s)
    }
    // Câu hỏi lưu bút nằm trên giấy chứ không trong hộp thoại, nên giới hạn theo câu như trang sổ.
    // Thư cuối sổ nằm trong thẻ rộng như trang kỷ niệm, không phải dòng thoại, nên đo theo câu như trang sổ.
    for (const [id, text] of [...pages.map(m => [m.id, m.text]), ['prompt', ending.feedback.prompt],
      ...ending.letter.body.map((line, i) => [`letter-${i + 1}`, line])]) {
      const s = sentences(fill(text, guest))
      // Bản 3D tự thu chữ cho vừa trang (main.js báo lỗi nếu vẫn tràn), nên cho phép đoạn dài hơn bản 2D cũ.
      assert.ok(s.length <= 5, `${id}: ${s.length} câu`)
      for (const c of s) assert.ok(c.length <= 130, `${c.length}: ${c}`)
    }
  }
  // Đầu câu giữa chuỗi fill() không tự viết hoa, phải dùng {Ban}, {Minh}.
  for (const s of [...lines, ending.feedback.prompt, ...ending.letter.body, ...pages.map(m => m.text)]) assert.ok(!/[.!?…]”?\s+\{(ban|minh)\}/.test(s), s)
})

test('lời mở đầu nói rõ phải bấm để đi và bấm vào người để hỏi đường', () => {
  const guide = site.intro.dan.join(' ')
  assert.match(guide, /bấm vào đâu/)
  assert.match(guide, /bấm vào người/)
})

test('câu nối và lời NPC tách câu chỉ đường: trang đọc không được chứa lời dẫn đường', () => {
  const printed = [...site.intro.lines, ...zones.flatMap(z => [z.intro, z.bridge, ...z.npcs.flatMap(n => n.lines)])].join(' ')
  for (const word of ['bay về phía', 'hàng cau', 'Nhặt được trang', 'Cứ đi thẳng', 'người gác cửa', 'dây phơi', 'bậc thang', 'bấm vào']) assert.ok(!printed.includes(word), word)
})

test('câu nối năm 1 đứng được một mình, người đi vội có thể chưa đọc trang 3', () => {
  assert.doesNotMatch(zones[0].bridge, /Người đó/)
})

test('{ten} không xuất hiện trong story.js, gọi tên trống không là vô lễ với thầy, bố', () => {
  assert.ok(!JSON.stringify({ site, zones, ending }).includes('{ten}'))
})

test('câu đầu và câu cuối cùng gọi lại hình ảnh cổng trường', () => {
  assert.match(site.intro.lines[0], /cổng/)
  assert.match(ending.letter.body.at(-1), /cổng/)
})
