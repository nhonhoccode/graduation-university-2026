// Chốt public/_headers. Mấy chỉ thị này dễ bị gỡ nhầm khi sửa cache hay thêm trang mới,
// mà gỡ xong thì không có dấu hiệu gì — trang vẫn chạy, chỉ là hết được bảo vệ.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const raw = readFileSync('public/_headers', 'utf8')
// Tách thành từng khối đường dẫn → danh sách header.
const khoi = new Map()
let hienTai = null
for (const dong of raw.split('\n')) {
  if (/^\s*#/.test(dong) || !dong.trim()) continue
  if (!/^\s/.test(dong)) { hienTai = dong.trim(); khoi.set(hienTai, []); continue }
  if (hienTai) khoi.get(hienTai).push(dong.trim())
}
const header = (duong, ten) =>
  (khoi.get(duong) ?? []).find(h => h.toLowerCase().startsWith(ten.toLowerCase() + ':'))?.split(/:\s*/s).slice(1).join(': ') ?? ''

test('CSP toàn site chặn script lạ, eval, và thẻ base bị chiếm', () => {
  const csp = header('/*', 'Content-Security-Policy')
  assert.match(csp, /default-src 'self'/)
  assert.match(csp, /script-src 'self'/)
  assert.doesNotMatch(csp, /unsafe-eval/, "đừng bao giờ mở unsafe-eval")
  assert.doesNotMatch(csp, /script-src[^;]*unsafe-inline/, 'script-src không được có unsafe-inline')
  assert.match(csp, /base-uri 'none'/)
  assert.match(csp, /object-src 'none'/)
  // Ba chỗ BẮT BUỘC chừa, gỡ là vỡ tính năng chứ không phải tăng bảo mật.
  assert.match(csp, /img-src[^;]*data:/, 'GLTFLoader đọc ảnh data:')
  assert.match(csp, /img-src[^;]*blob:/, 'thiệp cá nhân dùng createObjectURL')
  assert.match(csp, /style-src[^;]*'unsafe-inline'/, 'vài chỗ đặt style bằng JS')
})

test('trang quản lý không cho nhúng iframe, map thì cho cùng origin', () => {
  assert.match(header('/quan-ly-thiep*', 'Content-Security-Policy'), /frame-ancestors 'none'/)
  assert.equal(header('/quan-ly-thiep*', 'X-Frame-Options'), 'DENY')
  assert.match(header('/san-truong*', 'Content-Security-Policy'), /frame-ancestors 'self'/,
    'cuốn sổ nhúng sân trường bằng iframe cùng origin — đặt none là vỡ hành trình 14 trang')
  // Trang thiệp CỐ Ý không chặn, để Zalo/Messenger mở được trong khung app.
  assert.doesNotMatch(header('/*', 'Content-Security-Policy'), /frame-ancestors/)
})

test('không khoá nhầm quyền mà dự án đang dùng', () => {
  const pp = header('/*', 'Permissions-Policy')
  assert.match(pp, /camera=\(\)/)
  assert.match(pp, /microphone=\(\)/)
  assert.match(pp, /geolocation=\(\)/)
  assert.doesNotMatch(pp, /clipboard/, 'nút sao chép link cần clipboard-write')
})

test('trang quản lý và API quản lý không được lưu đệm', () => {
  assert.match(header('/quan-ly-thiep*', 'Cache-Control'), /no-store/)
  assert.match(header('/api/admin/*', 'Cache-Control'), /no-store/)
  assert.match(header('/quan-ly-thiep*', 'Referrer-Policy'), /no-referrer/)
})

test('tài sản băm tên mới được giữ vĩnh viễn; thứ tự tay thì không', () => {
  assert.match(header('/assets/*', 'Cache-Control'), /immutable/, 'Vite băm tên nên an toàn')
  assert.doesNotMatch(header('/art/*', 'Cache-Control'), /immutable/,
    'ảnh tự quản: thay cùng tên mà immutable thì khách cũ ôm bản cũ cả năm')
  assert.doesNotMatch(header('/nv/*', 'Cache-Control'), /immutable/)
})
