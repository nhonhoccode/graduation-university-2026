// Đẩy private/guests.json lên bảng invitations của D1, GIỮ NGUYÊN MÃ CŨ.
//
//   node tools/dong-bo-thiep.mjs            # xem trước, không ghi gì
//   node tools/dong-bo-thiep.mjs --that     # ghi lên cơ sở dữ liệu thật
//   node tools/dong-bo-thiep.mjs --that --may   # ghi lên bản D1 ở máy (chạy Docker)
//
// VÌ SAO CẦN: dự án có hai nơi quản lý khách, không nối với nhau.
//   1. private/guests.json  → `npm run quan-ly` → sinh trang tĩnh /m/<mã>/ lúc build.
//   2. bảng invitations     → trang /quan-ly-thiep trên web, kèm thống kê ai mở, ai trả lời.
// Khách tạo ở (1) không hiện ở (2), nên chủ dự án mở trang quản lý thấy "0 thiệp" dù đã mời 9 người.
//
// Script này chép (1) sang (2) bằng cùng một mã, nên:
//   - link /m/<mã>/ đã gửi vẫn sống y nguyên, không ai phải nhận link mới;
//   - thống kê lượt mở tự khớp, vì visit_sessions ghi theo mã.
//
// CHỈ THÊM VÀ CẬP NHẬT, KHÔNG BAO GIỜ XOÁ. Thiệp tạo thẳng trên trang web không có trong
// guests.json; script mà xoá theo thì mất trắng những thiệp đó.
//
// Sau khi sửa tên hay lời nhắn ở `npm run quan-ly`, chạy lại cả `npm run deploy` (để trang tĩnh
// /m/<mã>/ đổi theo) lẫn script này (để trang quản lý đổi theo). Thiếu một trong hai là hai nơi
// nói hai chuyện khác nhau.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const GUESTS = 'private/guests.json'
const NHOM = new Set(['friend', 'teacher', 'family'])   // khớp ràng buộc CHECK của bảng
const that = process.argv.includes('--that')
const oMay = process.argv.includes('--may')

if (!existsSync(GUESTS)) {
  console.error(`dong-bo-thiep: không có ${GUESTS} — chưa tạo khách nào ở máy, không có gì để đồng bộ.`)
  process.exit(1)
}

const khach = JSON.parse(readFileSync(GUESTS, 'utf8'))
if (!Array.isArray(khach) || !khach.length) {
  console.error(`dong-bo-thiep: ${GUESTS} rỗng.`)
  process.exit(1)
}

// Nháy đơn trong SQLite thoát bằng cách gấp đôi. Tên khách có dấu nháy ("Nguyễn Thị D'Angelo")
// mà không thoát là vừa hỏng câu lệnh vừa mở đường chèn SQL.
const chuoi = v => `'${String(v ?? '').replaceAll("'", "''")}'`

const loi = []
const dong = khach.map((g, i) => {
  const vt = `khách thứ ${i + 1}`
  if (!/^[a-z2-7]{10}$/.test(g.token ?? '')) loi.push(`${vt}: mã không hợp lệ`)
  if (!String(g.name ?? '').trim()) loi.push(`${vt}: thiếu tên`)
  const nhom = NHOM.has(g.group) ? g.group : 'friend'
  if (!NHOM.has(g.group)) console.warn(`  ! ${vt}: nhóm "${g.group}" không hợp lệ, dùng "friend"`)
  return `INSERT INTO invitations (token,name,call,self,guest_group,note,letter,fast_invite) VALUES (` +
    [chuoi(g.token), chuoi(g.name), chuoi(g.call || 'bạn'), chuoi(g.self || 'mình'), chuoi(nhom),
     chuoi(g.note || ''), chuoi(g.letter || ''), g.letterSpot ? 1 : 0].join(',') +
    `) ON CONFLICT(token) DO UPDATE SET name=excluded.name,call=excluded.call,self=excluded.self,` +
    `guest_group=excluded.guest_group,note=excluded.note,letter=excluded.letter,` +
    `fast_invite=excluded.fast_invite,updated_at=datetime('now');`
})

if (loi.length) {
  console.error('dong-bo-thiep: dừng, dữ liệu có vấn đề:')
  for (const l of loi) console.error('  ' + l)
  process.exit(1)
}

// In ra số lượng và mã rút gọn thôi: tên khách là dữ liệu riêng, không nên nằm trong log.
console.log(`dong-bo-thiep: ${khach.length} thiệp từ ${GUESTS}`)
for (const g of khach) console.log(`  ${g.token.slice(0, 3)}…${g.token.slice(-2)}  ${String(g.name).slice(0, 1)}***  (${g.group})`)

if (!that) {
  console.log('\nĐây mới là xem trước, chưa ghi gì. Ghi thật thì chạy lại kèm --that')
  process.exit(0)
}

const sql = join(tmpdir(), `dong-bo-thiep-${process.pid}.sql`)
writeFileSync(sql, dong.join('\n') + '\n', { mode: 0o600 })
try {
  const args = ['wrangler', 'd1', 'execute', 'duanbimat', oMay ? '--local' : '--remote', '--file', sql, '-y']
  const ket = spawnSync('npx', args, { stdio: 'inherit' })
  if (ket.status !== 0) {
    console.error('dong-bo-thiep: wrangler báo lỗi, chưa chắc đã ghi được.')
    process.exit(ket.status ?? 1)
  }
} finally {
  try { unlinkSync(sql) } catch {}
}
console.log(`\n✓ đã đồng bộ ${khach.length} thiệp. Mở /quan-ly-thiep để xem — mã cũ giữ nguyên, link đã gửi vẫn sống.`)
