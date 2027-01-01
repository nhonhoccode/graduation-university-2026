import { chan, dangBiCam, ghiPhamLoi } from './_chan.js'
import { sendTelegram } from './_telegram.js'
// Không export tên onRequest* ở đây: Pages sẽ biến file này thành route.
const MAX_BODY = 8 * 1024
const TOKEN = /^[a-z2-7]{10}$/
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

export const fail = (status, error, headers) => Response.json({ error }, { status, headers })
export const ok = () => Response.json({ ok: true })
export const methodNotAllowed = () => fail(405, 'Chỉ nhận POST', { Allow: 'POST' })

// typeof trước: RegExp.test ép kiểu nên ["abcdefghij"] cũng lọt.
export const isToken = value => typeof value === 'string' && TOKEN.test(value)

async function readJson(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') throw fail(415, 'Chỉ nhận application/json')

  // Đếm byte thật trên stream, Content-Length do người gửi tự khai.
  const reader = request.body?.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let raw = ''
  try {
    for (let part = await reader?.read(); part && !part.done; part = await reader.read()) {
      size += part.value.byteLength
      if (size > MAX_BODY) {
        reader.cancel().catch(() => {})
        throw fail(413, 'Dữ liệu quá lớn')
      }
      raw += decoder.decode(part.value, { stream: true })
    }
    raw += decoder.decode()
    const data = JSON.parse(raw)
    if (data !== null && typeof data === 'object' && !Array.isArray(data)) return data
  } catch (e) {
    if (e instanceof Response) throw e
  }
  throw fail(400, 'JSON không hợp lệ')
}

// Bọc handler: mọi lỗi ra ngoài đều là JSON { error }, không lộ stack.
// Vòng lặp import có chủ ý: _chan.js lấy hashIp/notify/fail từ đây, còn đây lấy ba hàm chặn của
// nó. An toàn vì KHÔNG bên nào gọi hàm của bên kia ở cấp mô-đun — chỉ gọi lúc có request.
async function bocChan(context, chay) {
  const { request, env } = context
  const conLai = await dangBiCam(env, request)
  if (conLai) return chan(conLai)
  let ra
  try {
    ra = await chay()
  } catch (e) {
    if (!(e instanceof Response)) { console.error(e); return fail(500, 'Máy chủ gặp lỗi, thử lại sau') }
    ra = e
  }
  // Ghi vạch sau khi đã có câu trả lời, và KHÔNG chờ nó: người gửi hỏng không đáng để khách thật
  // phải đợi thêm một vòng ghi cơ sở dữ liệu.
  if (ra.status >= 400) {
    const ghi = ghiPhamLoi(env, request, ra.status, context).catch(() => {})
    // Không có waitUntil (test, hoặc runtime khác) thì phải ĐỢI: thả trôi là vạch ghi không kịp,
    // người dò gửi liên tiếp sẽ không bao giờ chạm trần. Cùng khuôn với notify() ở rsvp.js.
    if (context?.waitUntil) context.waitUntil(ghi); else await ghi
  }
  return ra
}

export const post = handler => context =>
  bocChan(context, async () => handler(await readJson(context.request), context.env, context.request, context))

// Cùng lớp chặn cho các đường GET (tra thiệp, lịch sử lưu bút): dò mã thiệp cũng là dò hệ thống.
export const get = handler => context => bocChan(context, () => handler(context))

// Bỏ trống (undefined, null) thành ''. Đếm theo code point sau NFC: chữ dán từ máy Mac tách dấu không bị tính dài gấp đôi.
export function text(value, max, field) {
  if (value === undefined || value === null) return ''
  if (typeof value !== 'string') throw fail(400, `${field} phải là chuỗi`)
  const clean = value.normalize('NFC').toWellFormed().replace(CONTROL, '').trim()
  if ([...clean].length > max) throw fail(400, `${field} tối đa ${max} ký tự`)
  return clean
}

export async function guestExists(env, token, requestUrl) {
  // Thiệp tạo bằng trang quản lý nằm trong D1; thiệp build cũ vẫn hoạt động.
  if (env.DB) {
    try {
      const guest = await env.DB.prepare('SELECT token,name,call FROM invitations WHERE token=?1').bind(token).first()
      if (guest) return guest
    } catch (error) {
      // Cơ sở dữ liệu cũ có thể chưa áp dụng migration invitations.
      console.warn('Không tra được danh sách thiệp trong D1', error?.message)
    }
  }
  if (!env.ASSETS) return false
  let url = new URL(`/m/${token}/`, requestUrl)
  for (let hop = 0; hop < 3; hop++) {
    const res = await env.ASSETS.fetch(url.href, { redirect: 'manual' })
    if (res.status >= 500) throw new Error(`ASSETS trả ${res.status}`)
    if (res.status >= 300 && res.status < 400) {
      // Pages đổi qua lại /m/x và /m/x/. Redirect ra chỗ khác nghĩa là không có trang này.
      const next = new URL(res.headers.get('location') ?? '', url)
      if (next.pathname !== `/m/${token}` && next.pathname !== `/m/${token}/`) return false
      url = next
      continue
    }
    if (res.status !== 200) return false
    // Không có 404.html thì Pages coi là SPA, trả index.html với 200 cho mọi đường dẫn, nên 200 chưa đủ.
    const html = await res.text()
    if (!html.includes(`"token":"${token}"`)) return false
    try {
      return JSON.parse(html.match(/<script type="application\/json" id="guest-data">([\s\S]*?)<\/script>/)[1])
    } catch {
      return { token }
    }
  }
  return false
}

// Một máy IPv6 thường nắm cả dải /64, đếm theo từng địa chỉ thì xoay địa chỉ là qua được giới hạn.
// IPv4 và dạng ::ffff:1.2.3.4 giữ nguyên: cắt /64 sẽ gộp mọi IPv4 làm một.
export function ipBucket(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail = ''] = ip.split('::').map(part => (part ? part.split(':') : []))
  const groups = [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail]
  return `${groups.slice(0, 4).map(g => parseInt(g, 16).toString(16)).join(':')}::/64`
}

export async function hashIp(ip, salt) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ipBucket(ip)}`))
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')
}

// Tên hiển thị của khách lấy từ chính trang /m/<token>/, nên server không cần giữ danh sách khách.
export const guestLabel = guest => (guest?.name ? `${guest.call ?? ''} ${guest.name}`.trim() : 'khách vãng lai')

// Báo về Telegram. Thiếu cấu hình hoặc Telegram lỗi thì bỏ qua: câu trả lời đã lưu D1 rồi, không được làm khách thấy lỗi.
export async function notify(env, message) {
  const result=await sendTelegram(env,message)
  return result.ok
}
