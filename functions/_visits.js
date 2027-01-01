// Lịch sử lượt xem có IP thô, là dữ liệu cá nhân của khách, nên không giữ vô hạn.
// Mặc định 90 ngày, đổi bằng biến môi trường VISIT_RETENTION_DAYS.
export const visitRetentionDays = env => {
  const value = Number(env.VISIT_RETENTION_DAYS)
  return Number.isFinite(value) && value > 0 ? Math.min(3650, Math.floor(value)) : 90
}

// Dọn dần: chỉ gọi lúc mở lượt mới (không phải mỗi nhịp heartbeat) và tối đa `limit` dòng mỗi lần,
// để việc dọn không đốt hạn mức ghi D1 mà RSVP và lưu bút cùng dùng.
export async function purgeOldVisits(env, limit = 200) {
  const days = visitRetentionDays(env)
  const stale = 'SELECT session_id FROM visit_sessions WHERE last_seen<unixepoch()-?1*86400 ORDER BY last_seen LIMIT ?2'
  try {
    // Xoá sự kiện trước rồi mới xoá phiên: D1 không bảo đảm ON DELETE CASCADE được bật.
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM visit_events WHERE session_id IN (${stale})`).bind(days, limit),
      env.DB.prepare(`DELETE FROM visit_sessions WHERE session_id IN (${stale})`).bind(days, limit),
    ])
  } catch (error) {
    console.warn('Chưa dọn được lượt xem cũ', error?.message)
  }
}

export const visitScreens = ['invitation','guestbook','games','e4','book','map']
export const visitKinds = ['enter','screen','ceremony','page','visible','hidden','leave','heartbeat']
export const isVisitId = value => typeof value === 'string' && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(value)

function normalizeIp(value) {
  if (!value || value.length > 45) return null
  const ip = value.trim()
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip) && ip.split('.').every(part => Number(part) <= 255 && (part === '0' || !part.startsWith('0')))) return ip
  if (ip.includes(':') && /^[a-f\d:.]+$/i.test(ip)) {
    try { return new URL(`http://[${ip}]/`).hostname.slice(1, -1) } catch {}
  }
  return null
}

// Cloudflare owns this header on edge requests. Never take an IP from JSON or
// an arbitrary X-Forwarded-For chain. Local requests may have no client IP.
export function visitIp(request) {
  const primary = normalizeIp(request.headers.get('CF-Connecting-IP'))
  if (primary && /^\d+\./.test(primary) && Number(primary.split('.')[0]) >= 240) {
    const original = normalizeIp(request.headers.get('CF-Connecting-IPv6'))
    if (original?.includes(':')) return original
  }
  return primary
}

export function visitDevice(agent) {
  return /iPad|Tablet|Android(?!.*Mobile)/i.test(agent) ? 'Máy tính bảng' : /Mobi|iPhone|iPod/i.test(agent) ? 'Điện thoại' : 'Máy tính'
}
export function visitBrowser(agent) {
  for (const [pattern, label] of [[/Zalo/i,'Zalo'],[/FBAN|FBAV/i,'Facebook'],[/Instagram/i,'Instagram'],[/Edg\//i,'Edge'],[/OPR\//i,'Opera'],[/Firefox|FxiOS/i,'Firefox'],[/Chrome|CriOS/i,'Chrome'],[/Safari/i,'Safari']]) {
    if (pattern.test(agent)) return label
  }
  return 'Trình duyệt khác'
}
export function visitReferrer(value, origin) {
  try { const url = new URL(value); return /^https?:$/.test(url.protocol) && url.origin !== origin ? url.hostname.slice(0, 120) : '' } catch { return '' }
}
