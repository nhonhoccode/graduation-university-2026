import { fail, guestExists, hashIp, isToken, post } from '../_lib.js'
import { isVisitId, purgeOldVisits, visitBrowser, visitDevice, visitIp, visitKinds, visitReferrer, visitScreens } from '../_visits.js'

// The endpoint accepts bounded lifecycle events, never an arbitrary guest name.
export const onRequest = () => fail(405, 'Chỉ nhận POST', { Allow: 'POST' })
export const onRequestPost = post(async (data, env, request) => {
  const origin = new URL(request.url).origin
  if (request.headers.get('origin') && request.headers.get('origin') !== origin) throw fail(403, 'Chỉ ghi nhận từ trang thiệp')
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw fail(403, 'Chỉ ghi nhận từ trang thiệp')
  if (!env.DB || !env.IP_SALT) throw fail(503, 'Chưa cấu hình thống kê')
  if (!isVisitId(data.sessionId) || !isVisitId(data.visitorId)) throw fail(400, 'Mã lượt xem không hợp lệ')
  if (data.token != null && !isToken(data.token)) throw fail(400, 'Mã thiệp không hợp lệ')
  // Trần 100000 cũ là hư danh: heartbeat không chèn visit_events nên không bị trần 240 sự kiện,
  // chỉ chạy UPDATE — tức một phiên ghi được 100k dòng D1, cạn hạn mức ghi cả ngày trong một phút
  // và kéo lưu bút chết theo. Một lượt xem hai tiếng với nhịp 30 giây mới tới ~240.
  if (!Number.isSafeInteger(data.sequence) || data.sequence < 0 || data.sequence > 2000) throw fail(400, 'Thứ tự không hợp lệ')
  if (!Number.isSafeInteger(data.activeMs) || data.activeMs < 0 || data.activeMs > 604800000) throw fail(400, 'Thời gian không hợp lệ')
  if (!['visible','hidden','ended'].includes(data.state) || !visitScreens.includes(data.screen) || !visitKinds.includes(data.kind)) throw fail(400, 'Sự kiện không hợp lệ')
  if (data.kind === 'leave' && data.state !== 'ended' || data.kind === 'hidden' && data.state !== 'hidden' || data.kind === 'visible' && data.state !== 'visible') throw fail(400, 'Trạng thái không hợp lệ')
  if (data.kind === 'page' && (!Number.isInteger(data.page) || data.page < 1 || data.page > 14)) throw fail(400, 'Trang không hợp lệ')

  const ip = visitIp(request)
  let row = await env.DB.prepare('SELECT visitor_id,token,last_ip,sequence FROM visit_sessions WHERE session_id=?1').bind(data.sessionId).first()
  if (row && (row.visitor_id !== data.visitorId || row.token !== (data.token ?? null))) throw fail(409, 'Lượt xem không khớp')
  if (!row) {
    const ipHash = await hashIp(ip || '', env.IP_SALT)
    const limited = await env.DB.prepare('SELECT COUNT(*) AS n FROM visit_sessions WHERE ip_hash=?1 AND started_at>unixepoch()-3600').bind(ipHash).first()
    if (limited.n >= 60) throw fail(429, 'Đã ghi nhận đủ lượt trong giờ này')
    const guest = data.token ? await guestExists(env, data.token, request.url) : null
    if (data.token && !guest) throw fail(404, 'Không tìm thấy thiệp')
    const agent = (request.headers.get('user-agent') || '').slice(0, 500)
    await env.DB.prepare(`INSERT OR IGNORE INTO visit_sessions(session_id,visitor_id,token,guest_name,guest_call,ip_hash,state,screen,device,browser,country,referrer,entry_ip,last_ip)
      SELECT ?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?13
      WHERE (SELECT COUNT(*) FROM visit_sessions WHERE ip_hash=?6 AND started_at>unixepoch()-3600)<60
        AND (SELECT COUNT(*) FROM visit_sessions WHERE started_at>unixepoch()-3600)<2000`)
      .bind(data.sessionId,data.visitorId,data.token ?? null,guest?.name || null,guest?.call || null,ipHash,data.state,data.screen,visitDevice(agent),visitBrowser(agent),String(request.cf?.country || '').slice(0,2),visitReferrer(data.referrer, origin),ip).run()
    row = await env.DB.prepare('SELECT visitor_id,token,last_ip,sequence FROM visit_sessions WHERE session_id=?1').bind(data.sessionId).first()
    if (!row) throw fail(429, 'Đã ghi nhận đủ lượt trong giờ này')
    if (row.visitor_id !== data.visitorId || row.token !== (data.token ?? null)) throw fail(409, 'Lượt xem không khớp')
    await purgeOldVisits(env)
  }
  const update = env.DB.prepare(`UPDATE visit_sessions SET
      last_seen=unixepoch(),
      active_ms=MAX(active_ms,MIN(?2,MAX(0,unixepoch()-started_at+5)*1000)),
      state=?3, screen=?4, ended_at=CASE WHEN ?3='ended' THEN unixepoch() ELSE NULL END, sequence=?5,
      last_ip=COALESCE(?6,last_ip), exit_ip=CASE WHEN ?3='ended' THEN ?6 ELSE NULL END
    WHERE session_id=?1 AND sequence<?5`)
    .bind(data.sessionId,data.activeMs,data.state,data.screen,data.sequence,ip)
  const statements = [update]
  // Heartbeats update the session without adding 30-second rows to the history.
  const kind = data.kind === 'heartbeat' && ip && row.last_ip && ip !== row.last_ip && data.sequence > row.sequence ? 'ip' : data.kind
  if (kind !== 'heartbeat') statements.push(env.DB.prepare(`INSERT OR IGNORE INTO visit_events(session_id,sequence,kind,screen,page,ip_address)
    SELECT ?1,?2,?3,?4,?5,?6 WHERE (SELECT COUNT(*) FROM visit_events WHERE session_id=?1)<240`)
    .bind(data.sessionId,data.sequence,kind,data.screen,data.kind === 'page' ? data.page : null,ip))
  await env.DB.batch(statements)
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
})
