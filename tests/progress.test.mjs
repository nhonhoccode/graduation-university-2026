import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { loadProgress, readJson, saveProgress, writeJson } from '../src/progress.js'
import { fullName, parseGuest, shortName } from '../src/ui/guest.js'
import { answerLabels } from '../src/ui/rsvp.js'

function fakeStorage(seed = {}) {
  const data = new Map(Object.entries(seed))
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  }
}

function setStorage(value) {
  Object.defineProperty(globalThis, 'localStorage', { value, configurable: true, writable: true })
}

afterEach(() => setStorage(undefined))

test('lưu rồi nạp lại đúng tiến độ, tách riêng theo token', () => {
  setStorage(fakeStorage())
  const data = { found: ['trang-1', 'trang-2'], letter: true, x: 120, y: 340 }
  assert.equal(saveProgress('abc', data), true)
  assert.deepEqual(loadProgress('abc'), data)
  assert.deepEqual(loadProgress(null), { found: [], letter: false, x: null, y: null })
})

test('khách vãng lai dùng khoá riêng', () => {
  setStorage(fakeStorage())
  saveProgress(null, { found: ['trang-3'], letter: false, x: 1, y: 2 })
  assert.deepEqual(loadProgress(null).found, ['trang-3'])
  assert.deepEqual(loadProgress('abc').found, [])
})

test('localStorage không có, hoặc ném lỗi: trang vẫn chạy', () => {
  setStorage(undefined)
  assert.deepEqual(loadProgress('abc').found, [])
  assert.equal(saveProgress('abc', { found: [] }), false)

  const denied = () => { throw new Error('SecurityError') }
  setStorage({ getItem: denied, setItem: denied })
  assert.equal(readJson('x'), null)
  assert.equal(writeJson('x', 1), false)
  assert.deepEqual(loadProgress('abc'), { found: [], letter: false, x: null, y: null })
})

test('dữ liệu hỏng hoặc sai kiểu không lọt ra', () => {
  setStorage(fakeStorage({ 'tien-do:a': '{hỏng', 'tien-do:b': '{"found":"x","letter":"có","x":"1","y":null}' }))
  assert.deepEqual(loadProgress('a'), { found: [], letter: false, x: null, y: null })
  assert.deepEqual(loadProgress('b'), { found: [], letter: false, x: null, y: null })
})

test('found bỏ phần tử rác và trùng', () => {
  setStorage(fakeStorage({ 'tien-do:a': '{"found":["trang-1",3,null,"trang-1"],"letter":true,"x":0,"y":5}' }))
  assert.deepEqual(loadProgress('a'), { found: ['trang-1'], letter: true, x: 0, y: 5 })
})

test('guest-data thiếu, hỏng, sai kiểu thì thành khách vãng lai', () => {
  for (const text of [undefined, null, '', 'null', '{hỏng', '[1]', '"x"', '42']) {
    const guest = parseGuest(text)
    assert.equal(guest.token, null, String(text))
    assert.equal(guest.group, 'stranger')
    assert.equal(guest.call, 'bạn')
  }
})

test('guest-data đúng thì giữ dữ liệu, thiếu thì lấy mặc định', () => {
  const guest = parseGuest('{"token":"abcdefghij","name":"Hương","call":"","note":null}')
  assert.equal(guest.name, 'Hương')
  assert.equal(guest.call, 'bạn')
  assert.equal(guest.self, 'mình')
  assert.equal(guest.group, 'friend')
  assert.equal('note' in guest, false)
})

test('tên hiển thị không ra "bạn bạn", không gọi trống không người lớn', () => {
  const stranger = parseGuest(null)
  assert.equal(fullName(stranger), 'bạn')
  assert.equal(shortName(stranger), 'bạn')
  const friend = parseGuest('{"name":"Hương","group":"friend"}')
  assert.equal(fullName(friend), 'bạn Hương')
  assert.equal(shortName(friend), 'Hương')
  const teacher = parseGuest('{"name":"Minh","call":"thầy","group":"teacher"}')
  assert.equal(shortName(teacher), 'thầy Minh')
  assert.equal(fullName(parseGuest('{"name":"Hu\\u0301ng"}')), 'bạn Húng')
})

test('người nhà chỉ gọi theo vai, không ghép tên', () => {
  const bo = name => parseGuest(JSON.stringify({ name, call: 'bố', self: 'con', group: 'family' }))
  for (const name of ['Bố', 'Tuấn']) {
    assert.equal(fullName(bo(name)), 'bố')
    assert.equal(shortName(bo(name)), 'bố')
  }
})

test('ô RSVP theo vai: bạn bè tự xưng mình, người lớn tự xưng theo vai', () => {
  const labels = fields => answerLabels(parseGuest(JSON.stringify({ name: 'X', ...fields })))
  assert.deepEqual(labels({ call: 'cô', self: 'em', group: 'teacher' }), { yes: 'Cô sẽ tới', no: 'Tiếc quá, cô bận' })
  assert.deepEqual(labels({ call: 'bố', self: 'con', group: 'family' }), { yes: 'Bố sẽ tới', no: 'Tiếc quá, bố bận' })
  assert.deepEqual(labels({ call: 'cậu', self: 'tớ', group: 'friend' }), { yes: 'Mình sẽ tới', no: 'Tiếc quá, mình bận' })
  assert.deepEqual(labels({}), { yes: 'Mình sẽ tới', no: 'Tiếc quá, mình bận' })
})
