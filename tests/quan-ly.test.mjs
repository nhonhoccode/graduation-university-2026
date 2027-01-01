import test from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../tools/quan-ly.mjs'

test('quản lý khách: chặn mã trùng, tên rỗng, nhóm lạ; giữ được trường khác', () => {
  assert.equal(check([{ id: 'huong', name: 'Hương', group: 'friend', letter: 'thư', photos: ['a.webp'] }]), null)
  assert.match(check([{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }]), /Trùng/)
  assert.match(check([{ id: 'a', name: ' ' }]), /chưa có tên/)
  assert.match(check([{ id: 'A b', name: 'x' }]), /chữ thường/)
  assert.match(check([{ id: 'a', name: 'x', group: 'boss' }]), /nhóm/)
  assert.match(check({}), /danh sách/)
})
