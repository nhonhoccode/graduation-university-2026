import { fail, guestExists, guestLabel, hashIp, isToken, methodNotAllowed, notify, ok, post, text } from '../_lib.js'

// Trần chống lạm dụng, theo đúng khuôn của /api/feedback. Trước đây endpoint này không có gì cả:
// không trần, không kiểm origin, và gọi Telegram đồng bộ ngay trong đường request.
const WINDOW = 3600, MAX_PER_IP = 20, MAX_TOTAL = 600

const UPSERT = `
  INSERT INTO rsvp (token, attending, guests, note) VALUES (?1, ?2, ?3, ?4)
  ON CONFLICT (token) DO UPDATE SET
    attending = excluded.attending,
    guests = excluded.guests,
    note = excluded.note,
    updated_at = datetime('now')`

export const onRequest = methodNotAllowed

export const onRequestPost = post(async (data, env, request, context) => {
  const origin = new URL(request.url).origin
  if (request.headers.get('origin') && request.headers.get('origin') !== origin) throw fail(403, 'Chỉ nhận trả lời từ trang thiệp')
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw fail(403, 'Chỉ nhận trả lời từ trang thiệp')
  const { token, guests = 0 } = data
  const attending = data.attending ?? null // null = không chọn ô, chỉ để lại lời nhắn
  if (!isToken(token)) throw fail(400, 'token không hợp lệ')
  if (attending !== null && typeof attending !== 'boolean') throw fail(400, 'attending phải là true, false hoặc null')
  if (!Number.isInteger(guests) || guests < 0 || guests > 5) throw fail(400, 'guests phải là số nguyên 0-5')
  const note = text(data.note, 2000, 'note')
  if (attending === null && !note) throw fail(400, 'Chưa chọn ô thì cần có lời nhắn')

  const guest = await guestExists(env, token, request.url)
  if (!guest) throw fail(404, 'Không tìm thấy thiệp')

  // Thiếu IP_SALT thì không băm được IP; vẫn cho trả lời (khách thật không bị chặn vì cấu hình
  // thiếu), nhưng khi đó chỉ còn trần toàn cục làm chốt.
  const ipHash = env.IP_SALT ? await hashIp(request.headers.get('CF-Connecting-IP') ?? '', env.IP_SALT) : null
  try {
    const row = await env.DB.prepare(`SELECT
        (SELECT COUNT(*) FROM rsvp_attempts WHERE ip_hash=?1 AND created_at>unixepoch()-?2) AS mine,
        (SELECT COUNT(*) FROM rsvp_attempts WHERE created_at>unixepoch()-?2) AS total`)
      .bind(ipHash ?? '', WINDOW).first()
    if (ipHash && (row?.mine ?? 0) >= MAX_PER_IP) throw fail(429, 'Bạn vừa gửi nhiều lần quá, thử lại sau một lát nhé')
    if ((row?.total ?? 0) >= MAX_TOTAL) throw fail(429, 'Thiệp đang nhận nhiều trả lời quá, bạn thử lại sau một lát nhé')
    await env.DB.prepare('INSERT INTO rsvp_attempts (ip_hash) VALUES (?1)').bind(ipHash ?? '').run()
  } catch (e) {
    // Cơ sở dữ liệu cũ chưa áp migration 0008 thì thà cho trả lời còn hơn chặn khách thật.
    if (e instanceof Response) throw e
  }

  await env.DB.prepare(UPSERT).bind(token, attending === null ? null : attending ? 1 : 0, attending ? guests : 0, note).run()
  const answer = attending === null ? '💬 chưa chọn đi hay không, chỉ nhắn' : attending ? `✅ SẼ ĐI${guests ? ` (+${guests} người đi cùng)` : ''}` : '❌ không đi được'
  // Gửi Telegram ngoài đường request: khách không phải chờ, và một đợt gửi dồn không giữ request mở.
  const message = `💌 ${guestLabel(guest)} trả lời thiệp: ${answer}${note ? `\nNhắn: ${note}` : ''}`
  const sending = notify(env, message).catch(() => {})
  if (context?.waitUntil) context.waitUntil(sending); else await sending
  return ok()
})
