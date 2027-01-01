// Chặn deploy khi chưa sẵn sàng gửi cho khách: story.js còn dữ liệu mẫu, hoặc thiếu SITE_URL thì Zalo/Messenger không hiện ảnh xem trước.
//
// --chi-noi-dung: chỉ soát [MẪU], bỏ qua SITE_URL và database_id. Dành cho đường Docker
// (docs/chay-docker.md): ở đó D1 là bản local nên không cần database_id, và với ống nhanh thì
// URL đổi mỗi lần khởi động nên không chốt được SITE_URL. Nhưng [MẪU] thì vẫn phải chặn:
// ba ô trong ending.contact lọt ra là khách thấy ngay link zalo.me/0900000000 và một domain không có thật.
import { readFileSync } from 'node:fs'

const chiNoiDung = process.argv.includes('--chi-noi-dung')
const FILE = 'src/content/story.js'
let story
try {
  story = readFileSync(FILE, 'utf8')
} catch {
  console.error(`check-content: không đọc được ${FILE}`)
  process.exit(1)
}

// new URL('https:///x') tự sửa thành https://x/ nên phải kiểm cả chuỗi gốc.
const isHttps = raw => {
  try {
    return /^https:\/\/[^/\s]/i.test(raw) && Boolean(new URL(raw).hostname)
  } catch {
    return false
  }
}

let ok = true
// NFC vì dấu [MẪU] gõ trên máy Mac có thể là dạng tách dấu.
const count = story.normalize('NFC').split('[MẪU]').length - 1
if (count) {
  console.error(`check-content: ${FILE} còn ${count} chỗ [MẪU], thay bằng nội dung thật rồi deploy lại`)
  ok = false
}
if (!chiNoiDung) {
  if (!isHttps(process.env.SITE_URL?.trim() ?? '')) {
    console.error('check-content: SITE_URL phải là địa chỉ https tuyệt đối của site.')
    console.error('  Chạy lại kèm biến môi trường: SITE_URL=https://ten-mien-cua-ban npm run deploy')
    ok = false
  }

  // Chưa điền database_id thì `wrangler d1 migrations apply` mới chết, sau khi build xong và mất vài phút.
  // Kiểm trước cho nhanh, và nói đúng lệnh cần chạy.
  const D1 = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
  try {
    const toml = readFileSync('wrangler.toml', 'utf8')
    const id = toml.match(/^\s*database_id\s*=\s*["']([^"']*)["']/m)?.[1]?.trim() ?? ''
    if (!D1.test(id)) {
      console.error(`check-content: wrangler.toml chưa có database_id thật (đang là "${id || 'trống'}").`)
      console.error('  Chạy: npx wrangler d1 create duanbimat, rồi chép database_id vào wrangler.toml.')
      ok = false
    }
  } catch {
    console.error('check-content: không đọc được wrangler.toml')
    ok = false
  }
}

if (!ok) process.exit(1)
console.log(chiNoiDung
  ? `check-content: ${FILE} không còn [MẪU] (bỏ qua SITE_URL và database_id theo --chi-noi-dung)`
  : `check-content: ${FILE} không còn [MẪU], SITE_URL và database_id hợp lệ`)
