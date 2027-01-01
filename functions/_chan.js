import { fail, hashIp, notify } from './_lib.js'

// Cấm tạm IP của người cố tình dò hệ thống.
//
// Luật: gửi hỏng quá TRAN lần trong CUA_SO giây thì cấm CAM giây. Hết hạn tự mở, không cần gỡ tay —
// cố ý thế, vì người bị cấm oan mà phải chờ chủ sổ gỡ thì coi như mất khách.
//
// Chỉ đếm 400/401/403/404. KHÔNG đếm 429: những trần sẵn có (lưu bút 5/giờ, RSVP 20/giờ, mã quản
// lý 10 lần sai/15 phút) đã trả 429 rồi, đếm thêm là phạt chồng. Quan trọng hơn: chính anh gõ sai
// mã quản lý sẽ ăn 10 lần 401 rồi sang 429 — dừng ở 10, chưa chạm trần 20, nên không tự khoá mình.
// KHÔNG đếm 409 và 5xx: 409 là lưu bút gửi lại trùng (khách thật gặp), 5xx là lỗi của mình.
const CUA_SO = 600       // 10 phút
const TRAN = 20          // 20 lần hỏng
const CAM = 3600         // cấm 1 giờ
const DEM = new Set([400, 401, 403, 404])

const bam = (env, request) =>
  env.IP_SALT ? hashIp(request.headers.get('CF-Connecting-IP') ?? '', env.IP_SALT) : null

// Thiếu IP_SALT hoặc chưa áp migration 0009 thì MỞ, không chặn: hỏng cấu hình mà khoá cả site
// thì tệ hơn nhiều so với việc tạm thời không cấm được ai.
export async function dangBiCam(env, request) {
  if (!env.DB) return 0
  const ipHash = await bam(env, request)
  if (!ipHash) return 0
  try {
    const row = await env.DB.prepare('SELECT until FROM ip_bans WHERE ip_hash=?1 AND until>unixepoch()')
      .bind(ipHash).first()
    return row ? Math.max(1, row.until - Math.floor(Date.now() / 1000)) : 0
  } catch { return 0 }
}

export function chan(conLai) {
  const phut = Math.ceil(conLai / 60)
  return fail(429, `Hệ thống tạm khoá địa chỉ này vì có quá nhiều yêu cầu hỏng. Thử lại sau ${phut} phút.`,
    { 'Retry-After': String(conLai) })
}

// Ghi một lần gửi hỏng. Trả về true nếu lần này làm họ bị cấm (để bên gọi báo Telegram).
export async function ghiPhamLoi(env, request, status, context) {
  if (!DEM.has(status) || !env.DB) return false
  const ipHash = await bam(env, request)
  if (!ipHash) return false
  const duong = new URL(request.url).pathname
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO abuse_strikes (ip_hash, kind) VALUES (?1, ?2)').bind(ipHash, `${duong} ${status}`),
      // Dọn luôn ở đây thay vì dựng cron riêng: bảng này chỉ lớn lên khi có người quậy.
      env.DB.prepare('DELETE FROM abuse_strikes WHERE created_at<unixepoch()-86400'),
      env.DB.prepare('DELETE FROM ip_bans WHERE until<unixepoch()-86400'),
    ])
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM abuse_strikes WHERE ip_hash=?1 AND created_at>unixepoch()-?2')
      .bind(ipHash, CUA_SO).first()
    if ((row?.n ?? 0) < TRAN) return false

    // Đếm lần bị cấm thứ mấy để báo cho anh biết là khách lỡ tay hay người quậy dai.
    const cu = await env.DB.prepare('SELECT so_lan FROM ip_bans WHERE ip_hash=?1').bind(ipHash).first()
    const lan = (cu?.so_lan ?? 0) + 1
    await env.DB.prepare(`INSERT INTO ip_bans (ip_hash, until, ly_do, so_lan)
        VALUES (?1, unixepoch()+?2, ?3, ?4)
        ON CONFLICT (ip_hash) DO UPDATE SET until=excluded.until, ly_do=excluded.ly_do, so_lan=excluded.so_lan`)
      .bind(ipHash, CAM, `${row.n} lần hỏng trong ${CUA_SO / 60} phút, gần nhất ${duong} ${status}`, lan).run()
    // Xoá vạch cũ: hết hạn cấm là bắt đầu lại từ đầu, không cộng dồn mãi.
    await env.DB.prepare('DELETE FROM abuse_strikes WHERE ip_hash=?1').bind(ipHash).run()

    const tin = `🚫 Đã tạm khoá một địa chỉ IP\n`
      + `Lý do: ${row.n} yêu cầu hỏng trong ${CUA_SO / 60} phút\n`
      + `Gần nhất: ${duong} → ${status}\n`
      + `Khoá ${CAM / 3600} giờ, tự mở. Đây là lần thứ ${lan}.\n`
      + `Dấu IP: ${ipHash.slice(0, 12)}…`
    const gui = notify(env, tin).catch(() => {})
    if (context?.waitUntil) context.waitUntil(gui)
    return true
  } catch {
    // Chưa áp migration 0009 thì bỏ qua, request vẫn trả lỗi gốc như thường.
    return false
  }
}
