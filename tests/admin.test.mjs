// Giới hạn dò mã quản lý và hạn lưu dữ liệu thống kê. Gọi thẳng hàm thật với env giả.
import test from 'node:test'
import assert from 'node:assert/strict'
import { makeDb, rowsOf } from './d1-mock.mjs'
import { authorize } from '../functions/_admin.js'
import { purgeOldVisits, visitRetentionDays } from '../functions/_visits.js'

const KEY = 'ma-quan-ly-that'
const req = (key, ip = '1.2.3.4') => new Request('https://x.test/api/admin/visits', {
  headers: { ...(key === null ? {} : { authorization: `Bearer ${key}` }), 'CF-Connecting-IP': ip },
})
const env = (over = {}) => ({ DB: makeDb(), INVITATION_ADMIN_TOKEN: KEY, IP_SALT: 'muoi', ...over })

const status = async promise => {
  try { await promise; return 200 } catch (e) {
    if (e instanceof Response) return e.status
    throw e
  }
}

test('mã đúng thì vào được, mã sai thì 401', async () => {
  const e = env()
  assert.equal(await status(authorize(req(KEY), e)), 200)
  assert.equal(await status(authorize(req('sai'), e)), 401)
  assert.equal(await status(authorize(req(null), e)), 401)
  assert.equal(await status(authorize(req(''), e)), 401)
})

test('thiếu cấu hình trả 503 và log nói rõ thiếu gì', async t => {
  const logged = []
  t.mock.method(console, 'error', message => logged.push(String(message)))
  assert.equal(await status(authorize(req(KEY), env({ INVITATION_ADMIN_TOKEN: undefined }))), 503)
  assert.ok(logged.some(line => line.includes('INVITATION_ADMIN_TOKEN')), logged.join(' | '))
  assert.equal(await status(authorize(req(KEY), env({ DB: undefined }))), 503)
  assert.ok(logged.some(line => line.includes('DB')), logged.join(' | '))
})

test('sai 10 lần thì khoá 15 phút, IP khác không bị ảnh hưởng', async () => {
  const e = env()
  for (let i = 0; i < 10; i++) assert.equal(await status(authorize(req('sai', '9.9.9.9'), e)), 401)
  // Lần thứ 11 bị chặn trước khi so mã, nên mã đúng cũng không vào được từ IP đó.
  assert.equal(await status(authorize(req('sai', '9.9.9.9'), e)), 429)
  assert.equal(await status(authorize(req(KEY), e)), 200, 'IP khác vẫn vào được')
})

test('đăng nhập đúng xoá sạch số lần sai của chính IP đó', async () => {
  const e = env()
  for (let i = 0; i < 9; i++) await status(authorize(req('sai', '8.8.8.8'), e))
  assert.equal(rowsOf(e.DB, 'admin_attempts').length, 9)
  assert.equal(await status(authorize(req(KEY, '8.8.8.8'), e)), 200)
  assert.equal(rowsOf(e.DB, 'admin_attempts').length, 0)
})

test('không lưu IP thô của người dò mã, chỉ lưu bản băm', async () => {
  const e = env()
  await status(authorize(req('sai', '203.0.113.7'), e))
  const [row] = rowsOf(e.DB, 'admin_attempts')
  assert.match(row.ip_hash, /^[a-f\d]{64}$/)
  assert.ok(!JSON.stringify(row).includes('203.0.113.7'))
})

test('thiếu IP_SALT thì không khoá trang quản lý của chính mình', async t => {
  t.mock.method(console, 'warn', () => {})
  const e = env({ IP_SALT: undefined })
  for (let i = 0; i < 15; i++) assert.equal(await status(authorize(req('sai'), e)), 401)
  assert.equal(await status(authorize(req(KEY), e)), 200)
})

test('hạn lưu mặc định 90 ngày, đổi được bằng biến môi trường, chặn giá trị rác', () => {
  assert.equal(visitRetentionDays({}), 90)
  assert.equal(visitRetentionDays({ VISIT_RETENTION_DAYS: '30' }), 30)
  assert.equal(visitRetentionDays({ VISIT_RETENTION_DAYS: '0' }), 90)
  assert.equal(visitRetentionDays({ VISIT_RETENTION_DAYS: '-5' }), 90)
  assert.equal(visitRetentionDays({ VISIT_RETENTION_DAYS: 'nhiều' }), 90)
  assert.equal(visitRetentionDays({ VISIT_RETENTION_DAYS: '99999' }), 3650)
})

test('dọn lượt xem cũ: xoá cả sự kiện kèm theo, giữ lượt còn trong hạn', async () => {
  const e = env({ VISIT_RETENTION_DAYS: '30' })
  const add = (id, daysAgo) => {
    e.DB.sqlite.prepare(`INSERT INTO visit_sessions(session_id,visitor_id,ip_hash,state,screen,device,browser,started_at,last_seen)
      VALUES (?,'v','h','ended','invitation','Điện thoại','Zalo',unixepoch()-?*86400,unixepoch()-?*86400)`).run(id, daysAgo, daysAgo)
    e.DB.sqlite.prepare("INSERT INTO visit_events(session_id,sequence,kind,screen) VALUES (?,0,'enter','invitation')").run(id)
  }
  add('cu', 60)
  add('moi', 5)
  await purgeOldVisits(e)
  assert.deepEqual(rowsOf(e.DB, 'visit_sessions').map(r => r.session_id), ['moi'])
  assert.deepEqual(rowsOf(e.DB, 'visit_events').map(r => r.session_id), ['moi'], 'sự kiện của lượt cũ phải bị xoá theo')
})

test('dọn mỗi lần tối đa `limit` dòng, không quét hết bảng', async () => {
  const e = env({ VISIT_RETENTION_DAYS: '30' })
  for (let i = 0; i < 5; i++) {
    e.DB.sqlite.prepare(`INSERT INTO visit_sessions(session_id,visitor_id,ip_hash,state,screen,device,browser,started_at,last_seen)
      VALUES (?,'v','h','ended','invitation','Điện thoại','Zalo',unixepoch()-99*86400,unixepoch()-99*86400)`).run(`cu-${i}`)
  }
  await purgeOldVisits(e, 2)
  assert.equal(rowsOf(e.DB, 'visit_sessions').length, 3)
})

test('DB cũ chưa áp migration vẫn không làm sập việc ghi nhận', async t => {
  t.mock.method(console, 'warn', () => {})
  const broken = { DB: { batch: async () => { throw new Error('no such table') }, prepare: () => ({ bind: () => ({}) }) } }
  await purgeOldVisits(broken) // không được ném ra ngoài
})
