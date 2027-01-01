import { fail, hashIp } from './_lib.js'

// Mã quản lý phải là chuỗi dài, ngẫu nhiên (xem docs/quan-ly-thiep.md). Dù vậy vẫn cần trần dò mã:
// không có thì ai cũng thử liên tục được.
// Đếm theo IP đã băm (không lưu IP thô, giống /api/feedback), cửa sổ 15 phút.
const WINDOW = 900
const MAX_FAILS = 10

const bucket = async (env, request) =>
  env.IP_SALT ? hashIp(request.headers.get('CF-Connecting-IP') ?? '', env.IP_SALT) : null

async function tooManyFails(env, ipHash) {
  if (!ipHash) return false
  try {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM admin_attempts WHERE ip_hash=?1 AND created_at>unixepoch()-?2')
      .bind(ipHash, WINDOW).first()
    return (row?.n ?? 0) >= MAX_FAILS
  } catch {
    // DB cũ chưa áp migration 0007: thà cho vào còn hơn khoá trang quản lý của chính anh.
    return false
  }
}

export async function authorize(request, env) {
  if (!env.INVITATION_ADMIN_TOKEN || !env.DB) {
    console.error(`Quản lý thiếu cấu hình: ${[!env.DB && 'binding DB', !env.INVITATION_ADMIN_TOKEN && 'secret INVITATION_ADMIN_TOKEN'].filter(Boolean).join(', ')}`)
    throw fail(503, 'Chưa cấu hình quản lý')
  }
  if (!env.IP_SALT) console.warn('Thiếu IP_SALT nên chưa giới hạn được số lần nhập sai mã quản lý')

  const ipHash = await bucket(env, request)
  if (await tooManyFails(env, ipHash)) throw fail(429, 'Nhập sai nhiều lần, thử lại sau 15 phút')

  const supplied = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || ''
  const encode = new TextEncoder()
  const hashes = await Promise.all([supplied, env.INVITATION_ADMIN_TOKEN].map(value => crypto.subtle.digest('SHA-256', encode.encode(value))))
  const a = new Uint8Array(hashes[0]), b = new Uint8Array(hashes[1])
  let difference = 0
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i]

  if (difference || !supplied) {
    if (ipHash) {
      try {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO admin_attempts (ip_hash) VALUES (?1)').bind(ipHash),
          env.DB.prepare('DELETE FROM admin_attempts WHERE created_at<unixepoch()-86400'),
        ])
      } catch {/* chưa áp migration 0007 thì bỏ qua, vẫn phải trả 401 */}
    }
    throw fail(401, 'Mã quản lý không đúng')
  }

  if (ipHash) {
    try { await env.DB.prepare('DELETE FROM admin_attempts WHERE ip_hash=?1').bind(ipHash).run() } catch {}
  }
}
