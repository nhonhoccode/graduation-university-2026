import { authorize } from '../../_admin.js'
import { fail } from '../../_lib.js'
import { isVisitId, visitRetentionDays } from '../../_visits.js'

// Xoá lịch sử lượt xem ngay, không chờ hạn lưu tự động của /api/visits.
// olderThanDays = 0 (mặc định) là xoá sạch; truyền số ngày để chỉ xoá phần cũ hơn mốc đó.
export async function onRequestPost({ request, env }) {
  try {
    await authorize(request, env)
    if (!request.headers.get('content-type')?.startsWith('application/json')) throw fail(415, 'Chỉ nhận JSON')
    const data = await request.json().catch(() => null)
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw fail(400, 'Dữ liệu không hợp lệ')
    if (data.action !== 'purge') throw fail(400, 'Hành động không hợp lệ')
    const asked = Number(data.olderThanDays)
    const cutoff = Number.isFinite(asked) && asked > 0 ? Math.min(3650, Math.floor(asked)) : 0
    const stale = 'SELECT session_id FROM visit_sessions WHERE last_seen<unixepoch()-?1*86400'
    const [, sessions] = await env.DB.batch([
      env.DB.prepare(`DELETE FROM visit_events WHERE session_id IN (${stale})`).bind(cutoff),
      env.DB.prepare('DELETE FROM visit_sessions WHERE last_seen<unixepoch()-?1*86400').bind(cutoff),
    ])
    return Response.json(
      { ok: true, deleted: sessions.meta?.changes ?? 0, olderThanDays: cutoff, retentionDays: visitRetentionDays(env) },
      { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Response) return error
    console.error('Không xoá được lịch sử lượt xem', error)
    return fail(500, 'Chưa xoá được lịch sử lượt xem')
  }
}

export async function onRequestGet({ request, env }) {
  try {
    await authorize(request, env)
    const query = new URL(request.url).searchParams
    const session = query.get('session')
    if (session !== null) {
      if (!isVisitId(session)) throw fail(400, 'Mã lượt xem không hợp lệ')
      const { results } = await env.DB.prepare('SELECT kind,screen,page,created_at,ip_address FROM visit_events WHERE session_id=?1 ORDER BY sequence,id').bind(session).all()
      return Response.json({ events: results }, { headers: { 'Cache-Control': 'no-store' } })
    }
    const days = query.get('days') || '7', search = (query.get('q') || '').trim().normalize('NFC')
    const before = query.get('before')
    if (!['7','30','all'].includes(days) || [...search].length > 80 || before !== null && !/^[1-9]\d{0,14}$/.test(before)) throw fail(400, 'Bộ lọc không hợp lệ')
    const now = Math.floor(Date.now()/1000), today = Math.floor((now+25200)/86400)*86400-25200
    const chartDays = days === '7' ? 7 : 30
    const since = days === 'all' ? 0 : today - (Number(days)-1)*86400
    const chartSince = today - (chartDays-1)*86400
    const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`
    const scope = "(?2='' OR COALESCE(s.guest_name,'Khách vãng lai') LIKE ?3 ESCAPE '\\' OR COALESCE(s.guest_call,'') LIKE ?3 ESCAPE '\\' OR s.entry_ip LIKE ?3 ESCAPE '\\' OR s.last_ip LIKE ?3 ESCAPE '\\' OR s.exit_ip LIKE ?3 ESCAPE '\\' OR EXISTS(SELECT 1 FROM visit_events ve WHERE ve.session_id=s.session_id AND ve.ip_address LIKE ?3 ESCAPE '\\'))"
    const where = `s.started_at>=?1 AND ${scope}`
    const statements = [
      env.DB.prepare(`SELECT COUNT(*) AS total,COUNT(DISTINCT visitor_id) AS visitors,COUNT(DISTINCT entry_ip) AS ips,
        COUNT(DISTINCT token) AS invited,
        COALESCE(ROUND(AVG(active_ms)),0) AS averageMs FROM visit_sessions s WHERE ${where}`).bind(since,search,pattern),
      env.DB.prepare(`SELECT s.id,s.session_id,s.token,s.guest_name,s.guest_call,s.started_at,s.last_seen,s.ended_at,s.active_ms,s.state,s.screen,s.device,s.browser,s.country,s.referrer,s.entry_ip,s.last_ip,s.exit_ip
        FROM visit_sessions s WHERE s.last_seen>=?1 AND ${scope} AND (?4 IS NULL OR s.id<?4) ORDER BY s.id DESC LIMIT 21`).bind(since,search,pattern,before ? Number(before) : null),
      env.DB.prepare(`SELECT COUNT(*) AS exits FROM visit_events e JOIN visit_sessions s ON s.session_id=e.session_id
        WHERE e.kind='leave' AND e.created_at>=?1 AND ${scope}`).bind(since,search,pattern),
      env.DB.prepare(`SELECT day,SUM(entries) AS entries,SUM(exits) AS exits FROM (
        SELECT date(s.started_at,'unixepoch','+7 hours') AS day,COUNT(*) AS entries,0 AS exits FROM visit_sessions s
          WHERE ${where} GROUP BY day
        UNION ALL
        SELECT date(e.created_at,'unixepoch','+7 hours') AS day,0 AS entries,COUNT(*) AS exits FROM visit_events e JOIN visit_sessions s ON s.session_id=e.session_id
          WHERE e.kind='leave' AND e.created_at>=?1 AND ${scope} GROUP BY day
        ) GROUP BY day ORDER BY day`).bind(chartSince,search,pattern),
      env.DB.prepare(`SELECT ip,SUM(entries) AS entries,SUM(exits) AS exits,MAX(seen) AS last_seen FROM (
        SELECT s.entry_ip AS ip,1 AS entries,0 AS exits,s.started_at AS seen FROM visit_sessions s WHERE ${where} AND s.entry_ip IS NOT NULL
        UNION ALL
        SELECT e.ip_address AS ip,0 AS entries,1 AS exits,e.created_at AS seen FROM visit_events e JOIN visit_sessions s ON s.session_id=e.session_id
          WHERE e.kind='leave' AND e.created_at>=?1 AND ${scope} AND e.ip_address IS NOT NULL
        ) GROUP BY ip ORDER BY (SUM(entries)+SUM(exits)) DESC,MAX(seen) DESC,ip LIMIT 8`).bind(since,search,pattern),
      env.DB.prepare(`SELECT s.id,s.session_id,s.guest_name,s.guest_call,s.last_seen,s.screen,s.device,s.browser,s.last_ip,s.entry_ip,COUNT(*) OVER() AS online_total
        FROM visit_sessions s WHERE s.state='visible' AND s.last_seen>=?1 AND ${scope}
        ORDER BY s.last_seen DESC,s.id DESC LIMIT 8`).bind(now-90,search,pattern),
    ]
    const [stats, history, departures, daily, ips, live] = await env.DB.batch(statements)
    const summary = { ...stats.results[0], exits: departures.results[0].exits, online: live.results[0]?.online_total || 0 }
    const counts = new Map(daily.results.map(row => [row.day, row]))
    const points = Array.from({ length: chartDays }, (_, index) => {
      const day = new Date((chartSince+index*86400+25200)*1000).toISOString().slice(0,10)
      return counts.get(day) || { day, entries: 0, exits: 0 }
    })
    const results = history.results
    return Response.json({ summary, visits: results.slice(0,20), nextCursor: results.length > 20 ? results[19].id : null,
      traffic: { days: chartDays, points }, ips: ips.results, online: live.results, now }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    if (error instanceof Response) return error
    console.error('Không tải được thống kê lượt xem', error)
    return fail(500, 'Chưa tải được lượt xem; kiểm tra migration thống kê đã được áp dụng')
  }
}

// Pages không có onRequestHead; thiếu chốt này thì HEAD rơi xuống trình phục vụ tệp tĩnh
// và trả 200 trong khi GET trả 401 — route quản lý không được phép trả 200 cho phương thức nào cả.
export const onRequest = () => fail(405, 'Chỉ nhận GET, POST', { Allow: 'GET, POST' })
