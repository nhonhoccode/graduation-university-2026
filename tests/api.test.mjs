// Gọi thẳng handler với env giả. DB là SQLite thật chạy migration thật, nên câu SQL được kiểm chứ không bị giả lập.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeDb } from './d1-mock.mjs'
import * as rsvp from '../functions/api/rsvp.js'
import * as feedback from '../functions/api/feedback.js'
import { ipBucket } from '../functions/_lib.js'
import { report } from '../tools/responses.mjs'

const TOKEN = 'abcdefgh23'
const page = token => `<html><head><script type="application/json" id="guest-data">{"token":"${token}"}</script></head></html>`

// Mặc định giống Pages khi không có 404.html: đường dẫn lạ vẫn trả index.html với 200.
function makeEnv(overrides = {}) {
  const calls = []
  const ASSETS = {
    calls,
    fetch: async url => {
      const { pathname } = new URL(url)
      calls.push(pathname)
      if (pathname === `/m/${TOKEN}/`) return new Response(page(TOKEN))
      return new Response('<html><head></head></html>')
    },
  }
  return { DB: makeDb(), ASSETS, IP_SALT: 'muoi', ...overrides }
}

const req = (path, body, { type = 'application/json', ip = '1.2.3.4', method = 'POST' } = {}) =>
  new Request(`https://x.test${path}`, {
    method,
    headers: { ...(type && { 'content-type': type }), ...(ip && { 'cf-connecting-ip': ip }) },
    body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })

const postRsvp = (env, body, opts) => rsvp.onRequestPost({ request: req('/api/rsvp', body, opts), env })
const postFeedback = (env, body, opts) => feedback.onRequestPost({ request: req('/api/feedback', body, opts), env })
const rows = (env, table) => env.DB.sqlite.prepare(`SELECT * FROM ${table}`).all()

const expectError = async (res, status) => {
  assert.equal(res.status, status)
  const body = await res.json()
  assert.equal(typeof body.error, 'string')
  assert.ok(!/at .*:\d+|Error:|SQLITE/.test(body.error), body.error)
}

test('rsvp hợp lệ được lưu, gửi lại chỉ giữ câu trả lời mới nhất', async () => {
  const env = makeEnv()
  const res = await postRsvp(env, { token: TOKEN, attending: true, guests: 2, note: 'Hẹn nhé' })
  assert.equal(res.status, 200)
  assert.deepEqual(await res.json(), { ok: true })
  assert.equal((await postRsvp(env, { token: TOKEN, attending: false, guests: 3, note: 'Bận mất' })).status, 200)
  const all = rows(env, 'rsvp')
  assert.equal(all.length, 1)
  assert.equal(all[0].attending, 0)
  assert.equal(all[0].guests, 0, 'không đi thì không tính người đi cùng')
  assert.equal(all[0].note, 'Bận mất')
})

test('rsvp không chọn ô vẫn gửi được lời nhắn, nhưng không được trống trơn', async () => {
  const env = makeEnv()
  assert.equal((await postRsvp(env, { token: TOKEN, attending: null, guests: 0, note: 'Chúc mừng nha' })).status, 200)
  assert.equal(rows(env, 'rsvp')[0].attending, null)
  assert.equal(rows(env, 'rsvp')[0].note, 'Chúc mừng nha')
  await expectError(await postRsvp(env, { token: TOKEN, attending: null, guests: 0, note: '   ' }), 400)
})

test('rsvp chặn gửi dồn từ một IP, IP khác vẫn gửi được', async () => {
  const env = makeEnv()
  const body = { token: TOKEN, attending: true, guests: 0, note: 'spam' }
  for (let i = 0; i < 20; i++) assert.equal((await postRsvp(env, body)).status, 200, `lần ${i + 1} phải qua`)
  await expectError(await postRsvp(env, body), 429)
  // Trần tính theo IP đã băm, không phải theo token: máy khác vẫn trả lời được bình thường.
  assert.equal((await postRsvp(env, body, { ip: '5.6.7.8' })).status, 200)
  assert.equal(rows(env, 'rsvp').length, 1, 'vẫn chỉ một dòng vì cùng token')
})

test('rsvp từ chối lời gọi từ trang khác', async () => {
  const env = makeEnv()
  const body = { token: TOKEN, attending: true, guests: 0, note: '' }
  const cross = new Request('https://x.test/api/rsvp', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '1.2.3.4', origin: 'https://ke-xau.test' },
    body: JSON.stringify(body),
  })
  await expectError(await rsvp.onRequestPost({ request: cross, env }), 403)
  assert.equal(rows(env, 'rsvp').length, 0)
})

test('rsvp từ chối dữ liệu sai kiểu', async () => {
  const env = makeEnv()
  const good = { token: TOKEN, attending: true, guests: 1, note: '' }
  for (const bad of [
    { token: 'ABCDEFGH23' },
    { token: 'abcdefgh2' },
    { token: 'abcdefgh231' },
    { token: 'abcdefgh18' },
    { token: `${TOKEN}\n` },
    { token: [TOKEN] },
    { token: 1234567890 },
    { token: undefined },
    { attending: 'true' },
    { attending: 1 },
    { attending: undefined },
    { guests: 6 },
    { guests: -1 },
    { guests: 1.5 },
    { guests: '2' },
    { note: 123 },
    { note: { a: 1 } },
    { note: 'a'.repeat(2001) },
  ]) await expectError(await postRsvp(env, { ...good, ...bad }), 400)
  assert.equal(rows(env, 'rsvp').length, 0)
})

test('token sai định dạng không chạm tới ASSETS', async () => {
  const env = makeEnv()
  await postRsvp(env, { token: '../../etc/x', attending: true, guests: 0 })
  assert.deepEqual(env.ASSETS.calls, [])
})

test('token đúng định dạng nhưng không có trang: SPA fallback 200 không được coi là hợp lệ', async () => {
  const env = makeEnv()
  await expectError(await postRsvp(env, { token: 'zzzzzzzz22', attending: true, guests: 0 }), 404)
  assert.equal(rows(env, 'rsvp').length, 0)
})

test('ASSETS trả 404 thì từ chối, 500 thì báo lỗi máy chủ', async t => {
  t.mock.method(console, 'error', () => {})
  const body = { token: TOKEN, attending: true, guests: 0 }
  await expectError(await postRsvp(makeEnv({ ASSETS: { fetch: async () => new Response('', { status: 404 }) } }), body), 404)
  await expectError(await postRsvp(makeEnv({ ASSETS: { fetch: async () => new Response('', { status: 503 }) } }), body), 500)
})

test('redirect 308 giữa /m/x và /m/x/ không làm token thật bị từ chối', async () => {
  for (const [slashed, location] of [['/m/abcdefgh23', '/m/abcdefgh23'], ['/m/abcdefgh23', 'https://x.test/m/abcdefgh23']]) {
    const env = makeEnv({
      ASSETS: {
        fetch: async url =>
          new URL(url).pathname === slashed
            ? new Response(page(TOKEN))
            : new Response(null, { status: 308, headers: { location } }),
      },
    })
    assert.equal((await postRsvp(env, { token: TOKEN, attending: true, guests: 0 })).status, 200)
  }
})

test('redirect ra ngoài thư mục của token hoặc lặp vô hạn thì từ chối', async () => {
  const body = { token: TOKEN, attending: true, guests: 0 }
  const to = location => ({ fetch: async () => new Response(page(TOKEN), { status: 308, headers: { location } }) })
  await expectError(await postRsvp(makeEnv({ ASSETS: to('/') }), body), 404)
  await expectError(await postRsvp(makeEnv({ ASSETS: to(`/m/${TOKEN}/`) }), body), 404)
})

test('ranh giới HTTP: content-type, kích thước, JSON hỏng', async () => {
  const env = makeEnv()
  const body = { token: TOKEN, attending: true, guests: 0 }
  await expectError(await postRsvp(env, body, { type: 'text/plain' }), 415)
  await expectError(await postRsvp(env, body, { type: 'application/jsonp' }), 415)
  await expectError(await postRsvp(env, body, { type: null }), 415)
  assert.equal((await postRsvp(env, body, { type: 'Application/JSON; charset=utf-8' })).status, 200)
  await expectError(await postRsvp(env, '{hỏng'), 400)
  await expectError(await postRsvp(env, ''), 400)
  for (const json of ['[]', 'null', '1', '"x"']) await expectError(await postRsvp(env, json), 400)
})

test('8 KB đo bằng byte thật, không tin Content-Length', async () => {
  const env = makeEnv()
  const pad = n => JSON.stringify({ message: 'x', pad: 'a'.repeat(n) })
  const size = pad(0).length
  assert.equal((await postFeedback(env, pad(8192 - size))).status, 200, 'đúng 8192 byte vẫn nhận')
  await expectError(await postFeedback(env, pad(8193 - size)), 413)

  // Ký tự 3 byte: dưới 8192 ký tự nhưng trên 8192 byte.
  await expectError(await postFeedback(env, JSON.stringify({ message: 'x', pad: 'ệ'.repeat(3000) })), 413)

  const lying = new Request('https://x.test/api/feedback', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': '10' },
    duplex: 'half',
    body: new ReadableStream({
      pull(controller) {
        controller.enqueue(new TextEncoder().encode('a'.repeat(4096)))
      },
    }),
  })
  await expectError(await feedback.onRequestPost({ request: lying, env }), 413)
})

test('UTF-8 hỏng trả 400', async () => {
  const request = new Request('https://x.test/api/rsvp', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: new Uint8Array([0x7b, 0xff, 0x7d]),
  })
  await expectError(await rsvp.onRequestPost({ request, env: makeEnv() }), 400)
})

test('method khác POST trả 405 JSON', async () => {
  for (const mod of [rsvp, feedback]) {
    const res = await mod.onRequest({ request: req('/x', null, { method: 'GET' }), env: makeEnv() })
    await expectError(res, 405)
  }
})

test('lỗi DB trả 500 chung, không lộ chi tiết', async t => {
  t.mock.method(console, 'error', () => {})
  const DB = { prepare: () => { throw new Error('SQLITE_ERROR: no such table: rsvp') } }
  await expectError(await postRsvp(makeEnv({ DB }), { token: TOKEN, attending: true, guests: 0 }), 500)
})

test('feedback hợp lệ: chỉ lưu hash của IP, chuỗi được chuẩn hoá', async () => {
  const env = makeEnv()
  const res = await postFeedback(env, { token: TOKEN, name: ' Hương ', message: 'Chúc mừng\u0000\n', website: '' })
  assert.equal(res.status, 200)
  const [row] = rows(env, 'feedback')
  assert.equal(row.name, 'Hương')
  assert.equal(row.message, 'Chúc mừng')
  assert.match(row.ip_hash, /^[0-9a-f]{64}$/)
  assert.ok(!JSON.stringify(row).includes('1.2.3.4'))
})

test('feedback vãng lai chấp nhận token null hoặc bỏ trống', async () => {
  const env = makeEnv()
  assert.equal((await postFeedback(env, { token: null, name: null, message: 'a', website: '' })).status, 200)
  assert.equal((await postFeedback(env, { message: 'b' })).status, 200)
  assert.deepEqual(rows(env, 'feedback').map(r => [r.token, r.name]), [[null, null], [null, null]])
})

test('feedback từ chối dữ liệu sai', async () => {
  const env = makeEnv()
  for (const bad of [
    { message: '' },
    { message: '   ' },
    { message: undefined },
    { message: null },
    { message: 1 },
    { message: ['a'] },
    { message: 'a'.repeat(2001) },
    { message: 'a', name: 'a'.repeat(81) },
    { message: 'a', name: 5 },
    { message: 'a', token: 'SAI' },
    { message: 'a', token: ['abcdefgh23'] },
  ]) await expectError(await postFeedback(env, bad), 400)
  assert.equal(rows(env, 'feedback').length, 0)
})

test('độ dài đếm theo ký tự, không theo byte hay UTF-16', async () => {
  const env = makeEnv()
  assert.equal((await postFeedback(env, { message: 'ệ'.repeat(2000) })).status, 200)
  assert.equal((await postFeedback(env, { message: '😀'.repeat(2000) })).status, 200)
  assert.equal((await postFeedback(env, { message: 'x', name: 'Hương'.repeat(13) })).status, 200, 'NFD 91 đơn vị nhưng 65 ký tự')
})

// Tên ô bẫy đổi từ "website" sang "ghi-chu-them": tên cũ bị Chrome và trình quản lý mật khẩu tự
// điền, khách thật bị tính là bot và mất lời chúc. Giữ nguyên luật "có giá trị là chặn", kể cả
// giá trị rỗng-nhưng-khác-rỗng như 0 hay false.
test('ô bẫy ghi-chu-them có giá trị: trả 200, không ghi, kể cả dữ liệu rác và thiếu IP_SALT', async () => {
  const env = makeEnv({ IP_SALT: undefined })
  for (const bay of ['http://spam', 'x', 1, 0, true, ['a']]) {
    const res = await postFeedback(env, { message: 'mua thuốc', 'ghi-chu-them': bay })
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { ok: true })
  }
  assert.equal((await postFeedback(env, { 'ghi-chu-them': 'x' })).status, 200)
  assert.equal(rows(env, 'feedback').length, 0)
  // Tên cũ KHÔNG còn là bẫy nữa — gửi kèm "website" phải đi tiếp như thường.
  assert.equal((await postFeedback(makeEnv(), { message: 'chúc mừng', website: 'http://x' })).status, 200)
})

// Chủ dự án chốt: lưu bút là riêng tư, khách gửi được nhưng không ai đọc được của ai.
// Chặn ở trình duyệt thôi là chưa đủ — một yêu cầu tự chế vẫn đẩy được lời chúc lên khối công khai,
// nên máy chủ phải ép. Mở lại thì sửa cả phép kiểm này.
test('lời chúc luôn riêng tư, kể cả khi yêu cầu đòi công khai', async () => {
  const env = makeEnv()
  const res = await postFeedback(env, { message: 'chúc mừng nha', isPublic: true })
  assert.equal(res.status, 200)
  assert.equal((await res.json()).isPublic, false)
  assert.deepEqual(rows(env, 'feedback').map(r => r.is_public), [0])
})

test('giới hạn 5 lần/giờ theo IP, hết giờ gửi lại được, IP khác không ảnh hưởng', async () => {
  const env = makeEnv()
  for (let i = 0; i < 5; i++) assert.equal((await postFeedback(env, { message: `m${i}` })).status, 200)
  await expectError(await postFeedback(env, { message: 'quá' }), 429)
  assert.equal((await postFeedback(env, { message: 'ip khác' }, { ip: '5.6.7.8' })).status, 200)
  assert.equal(rows(env, 'feedback').length, 6)

  env.DB.sqlite.exec(`UPDATE feedback SET created_at = datetime('now', '-61 minutes')`)
  assert.equal((await postFeedback(env, { message: 'lại được' })).status, 200)
})

test('thiếu CF-Connecting-IP vẫn bị giới hạn, không đọc X-Forwarded-For', async () => {
  const env = makeEnv()
  const send = forwarded =>
    feedback.onRequestPost({
      request: new Request('https://x.test/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': forwarded },
        body: JSON.stringify({ message: 'x' }),
      }),
      env,
    })
  for (let i = 0; i < 5; i++) assert.equal((await send(`9.9.9.${i}`)).status, 200)
  await expectError(await send('9.9.9.99'), 429)
})

test('hash đổi theo IP_SALT', async () => {
  const hash = async salt => {
    const env = makeEnv({ IP_SALT: salt })
    await postFeedback(env, { message: 'x' })
    return rows(env, 'feedback')[0].ip_hash
  }
  assert.notEqual(await hash('a'), await hash('b'))
})

// Khách không cần biết tên secret, nên lỗi trả về là 503 chung; chỗ nói rõ thiếu gì là log của server.
test('thiếu IP_SALT trả 503, log nói rõ thiếu gì, không ghi gì', async t => {
  const logged = []
  t.mock.method(console, 'error', message => logged.push(String(message)))
  const env = makeEnv({ IP_SALT: undefined })
  const res = await postFeedback(env, { message: 'x' })
  assert.equal(res.status, 503)
  assert.doesNotMatch((await res.json()).error, /IP_SALT/)
  assert.ok(logged.some(line => line.includes('IP_SALT')), logged.join(' | '))
  assert.equal(rows(env, 'feedback').length, 0)
})

test('SQL injection chỉ là dữ liệu', async () => {
  const env = makeEnv()
  const evil = `'); DROP TABLE feedback; --`
  assert.equal((await postFeedback(env, { name: evil, message: evil })).status, 200)
  assert.equal(rows(env, 'feedback')[0].message, evil)
})

test('responses ghép tên khách, tính tổng người dự kiến, gỡ escape code', () => {
  const guests = [{ token: TOKEN, name: 'Hương', call: 'bạn' }, { token: 'bbbbbbbbbb', name: 'Hùng', call: 'thầy' }, { id: 'chua-co-token', name: 'X' }]
  const r = report(
    [
      { token: TOKEN, attending: 1, guests: 2, note: 'dòng 1\ndòng 2', updated_at: 't' },
      { token: 'bbbbbbbbbb', attending: 0, guests: 0, note: '', updated_at: 't' },
      { token: 'cccccccccc', attending: 1, guests: 0, note: '\u001b[2Jxoá màn', updated_at: 't' },
    ],
    [{ token: null, name: 'Lạ', message: 'chào\u009b31m', created_at: 't' }, { token: TOKEN, name: null, message: 'hi', created_at: 't' }],
    guests,
  )
  assert.equal(r.expected, 4, '(1+2) + (1+0), người không đi không tính')
  assert.equal(r.attending, 2)
  assert.equal(r.declined, 1)
  assert.equal(r.rsvp[0]['Khách'], 'bạn Hương')
  assert.equal(r.rsvp[0]['Lời nhắn'], 'dòng 1 dòng 2')
  assert.equal(r.rsvp[1]['Trả lời'], 'không')
  assert.equal(r.rsvp[2]['Khách'], '(không rõ) cccccccccc')
  assert.ok(!/[\u0000-\u001F\u007F-\u009F]/.test(JSON.stringify(r).replace(/\\[nu]/g, '')))
  assert.equal(r.feedback[0]['Khách'], 'vãng lai')
  assert.equal(r.feedback[1]['Khách'], 'bạn Hương')
})

test('ipBucket: IPv6 gộp theo /64, mọi cách viết cùng địa chỉ ra một ô, IPv4 giữ nguyên', () => {
  const bucket = '2001:db8:dead:beef::/64'
  for (const ip of ['2001:db8:dead:beef::1', '2001:0DB8:dead:beef:1:2:3:4', '2001:db8:dead:beef::', '2001:db8:dead:beef:0:0:0:ffff']) {
    assert.equal(ipBucket(ip.toLowerCase()), bucket, ip)
  }
  assert.equal(ipBucket('2001:0DB8:DEAD:BEEF::1'), bucket)
  assert.equal(ipBucket('2001:db8::1'), '2001:db8:0:0::/64')
  assert.equal(ipBucket('::1'), '0:0:0:0::/64')
  assert.equal(ipBucket('::'), '0:0:0:0::/64')
  assert.equal(ipBucket('1.2.3.4'), '1.2.3.4')
  assert.equal(ipBucket('::ffff:1.2.3.4'), '::ffff:1.2.3.4', 'IPv4 dạng mapped không được gộp làm một')
  assert.equal(ipBucket(''), '')
})

test('xoay địa chỉ trong một /64 vẫn dính giới hạn 5 lần, /64 khác thì không', async () => {
  const env = makeEnv()
  const statuses = []
  for (let i = 1; i <= 8; i++) statuses.push((await postFeedback(env, { message: 'x' }, { ip: `2001:db8:dead:beef::${i.toString(16)}` })).status)
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429, 429, 429])
  assert.equal((await postFeedback(env, { message: 'x' }, { ip: '2001:db8:dead:cafe::1' })).status, 200)
})

test('trần chung 200 dòng/giờ cho cả site, hết giờ lại nhận', async () => {
  const env = makeEnv()
  const send = async i => (await postFeedback(env, { message: 'x' }, { ip: `10.0.${i >> 8}.${i & 255}` })).status
  const statuses = []
  for (let i = 0; i < 205; i++) statuses.push(await send(i))
  assert.equal(statuses.filter(s => s === 200).length, 200)
  assert.deepEqual(statuses.slice(200), [429, 429, 429, 429, 429])
  assert.equal(rows(env, 'feedback').length, 200)
  env.DB.sqlite.exec(`UPDATE feedback SET created_at = datetime('now', '-61 minutes')`)
  assert.equal(await send(500), 200)
})

test('telegram: có cấu hình thì báo tên khách và câu trả lời, Telegram lỗi vẫn lưu được', async () => {
  const sent = []
  const realFetch = globalThis.fetch
  globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 500 }) }
  try {
    const env = makeEnv({ TELEGRAM_BOT_TOKEN: 'abc', TELEGRAM_CHAT_ID: '42' })
    env.ASSETS.fetch = async () => new Response(`<script type="application/json" id="guest-data">{"token":"${TOKEN}","name":"Hùng","call":"thầy"}</script>`)
    const res = await postRsvp(env, { token: TOKEN, attending: true, guests: 1, note: 'Hẹn em' })
    assert.equal(res.status, 200)
    assert.equal(rows(env, 'rsvp').length, 1)
    assert.equal(sent.length, 1)
    assert.match(sent[0].url, /\/botabc\/sendMessage$/)
    assert.equal(sent[0].body.chat_id, '42')
    assert.match(sent[0].body.text, /thầy Hùng.*SẼ ĐI \(\+1.*\n.*Hẹn em/s)

    // Khách mở link riêng mà không gõ tên: tên phải suy ra từ token, không được thành "Một người bạn".
    const fb = await postFeedback(env, { token: TOKEN, message: 'Chúc mừng' })
    assert.equal(fb.status, 200)
    assert.match(sent[1].body.text, /Từ: thầy Hùng\n/)
    assert.doesNotMatch(sent[1].body.text, /Một người bạn/)
    assert.match(sent[1].body.text, /Chúc mừng/)
    // Khách vãng lai tự gõ tên thì dùng đúng tên đó.
    assert.equal((await postFeedback(env, { message: 'Chúc Nhơn', name: 'Lan' })).status, 200)
    assert.match(sent[2].body.text, /Từ: Lan\n/)
    assert.match(sent[2].body.text, /Chúc Nhơn/)
    // Gõ tên khác tên trên link thì báo cả hai, để anh biết ai thật sự gửi.
    assert.equal((await postFeedback(env, { token: TOKEN, message: 'Chúc nữa', name: 'Lan' })).status, 200)
    assert.match(sent[3].body.text, /Từ: Lan \(link của thầy Hùng\)\n/)
  } finally {
    globalThis.fetch = realFetch
  }
})

test('telegram: thiếu cấu hình thì không gọi ra ngoài', async () => {
  const realFetch = globalThis.fetch
  let called = false
  globalThis.fetch = async () => { called = true; return new Response('{}') }
  try {
    const env = makeEnv()
    assert.equal((await postRsvp(env, { token: TOKEN, attending: false })).status, 200)
    assert.equal(called, false)
  } finally {
    globalThis.fetch = realFetch
  }
})

// ── Cấm tạm IP khi có người cố tình dò hệ thống ──────────────────────────────
// Gửi hỏng quá 20 lần trong 10 phút thì khoá IP một giờ, hết hạn tự mở.
// Chỉ đếm 400/401/403/404 — những mã mà khách thật gần như không bao giờ gặp.

const hong = (env, ip) => postRsvp(env, { token: TOKEN, attending: 'khong-phai-boolean' }, { ip })
const soLan = async (env, ip, n) => { for (let i = 0; i < n; i++) await hong(env, ip) }

test('gửi hỏng quá nhiều lần thì bị khoá, IP khác không ảnh hưởng', async () => {
  const env = makeEnv()
  await soLan(env, '9.9.9.1', 19)
  assert.equal(rows(env, 'ip_bans').length, 0, 'chưa chạm trần thì chưa khoá')
  // Vẫn là 400 (lỗi gốc) chứ không phải 429: lần thứ 20 mới dựng khoá, áp dụng từ lần sau.
  assert.equal((await hong(env, '9.9.9.1')).status, 400)
  assert.equal(rows(env, 'ip_bans').length, 1, 'lần thứ 20 thì dựng khoá')

  const sau = await hong(env, '9.9.9.1')
  assert.equal(sau.status, 429)
  assert.match(await sau.clone().json().then(x => x.error), /tạm khoá/)
  assert.ok(Number(sau.headers.get('Retry-After')) > 3000, 'phải nói còn bao lâu, cỡ 1 giờ')

  // Người khác đang gửi lưu bút bình thường thì không dính gì.
  const khac = await postFeedback(env, { name: 'Lan', message: 'Chúc mừng nhé', isPublic: true }, { ip: '8.8.8.8' })
  assert.equal(khac.status, 200)
})

test('khoá hết hạn thì tự mở, không cần gỡ tay', async () => {
  const env = makeEnv()
  await soLan(env, '9.9.9.2', 20)
  assert.equal((await hong(env, '9.9.9.2')).status, 429)
  // Lùi hạn về quá khứ: đúng như khi đã trôi qua một giờ.
  env.DB.sqlite.prepare('UPDATE ip_bans SET until = unixepoch() - 1').run()
  assert.equal((await hong(env, '9.9.9.2')).status, 400, 'hết hạn thì trả lại lỗi gốc, không còn 429')
})

test('đếm theo cửa sổ 10 phút: lỗi cũ không cộng dồn mãi', async () => {
  const env = makeEnv()
  await soLan(env, '9.9.9.3', 19)
  // Đẩy 19 vạch cũ ra ngoài cửa sổ.
  env.DB.sqlite.prepare('UPDATE abuse_strikes SET created_at = unixepoch() - 1200').run()
  await soLan(env, '9.9.9.3', 5)
  assert.equal(rows(env, 'ip_bans').length, 0, 'lỗi quá cũ thì không tính nữa')
})

test('429 của trần sẵn có KHÔNG tính là vạch, nên anh gõ sai mã quản lý không tự khoá mình', async () => {
  const env = makeEnv()
  const guiThat = () => postFeedback(env, { name: 'A', message: 'xin chao', isPublic: true }, { ip: '9.9.9.4' })
  // Trần lưu bút là 5/giờ; từ lần thứ 6 trở đi là 429.
  for (let i = 0; i < 12; i++) await guiThat()
  assert.equal(rows(env, 'abuse_strikes').length, 0, '429 không để lại vạch nào')
  assert.equal(rows(env, 'ip_bans').length, 0)
})

test('chưa áp migration 0009 thì vẫn chạy bình thường, không khoá được ai', async () => {
  const env = makeEnv()
  env.DB.sqlite.prepare('DROP TABLE ip_bans').run()
  env.DB.sqlite.prepare('DROP TABLE abuse_strikes').run()
  assert.equal((await hong(env, '9.9.9.5')).status, 400, 'thiếu bảng thì trả lỗi gốc, không ném 500')
  const ok = await postFeedback(env, { name: 'B', message: 'van gui duoc', isPublic: true }, { ip: '9.9.9.5' })
  assert.equal(ok.status, 200)
})
