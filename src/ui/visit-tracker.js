const screens = new Set(['invitation','guestbook','games','e4','book','map'])
const noop = { screen() {}, record() {} }
const newId = () => {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = bytes[6] & 15 | 64; bytes[8] = bytes[8] & 63 | 128
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
}

// One visit per top-level document. The embedded map reports to its parent and
// must not start a second heartbeat or inflate the visitor count.
export function startVisitTracking(guest) {
  if (window.parent !== window || !globalThis.crypto?.getRandomValues) return noop
  const sessionId = newId()
  let visitorId
  try {
    visitorId = localStorage.getItem('iuh-visitor-v1')
    if (!/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(visitorId || '')) {
      visitorId = newId()
      localStorage.setItem('iuh-visitor-v1', visitorId)
    }
  } catch { visitorId = newId() }
  let referrer = ''
  try { referrer = new URL(document.referrer).origin } catch {}
  let screen = 'invitation', sequence = 0, activeMs = 0, tick = performance.now(), visible = !document.hidden, ended = false
  function send(kind, extra = {}) {
    if (ended) return
    const now = performance.now()
    if (visible && !ended) activeMs += Math.max(0, now - tick)
    tick = now
    const data = { sessionId, visitorId, token: guest?.token || null, sequence: sequence++, activeMs: Math.min(604800000, Math.round(activeMs)), state: kind === 'leave' ? 'ended' : document.hidden ? 'hidden' : 'visible', screen, kind, referrer, ...extra }
    const body = JSON.stringify(data)
    try {
      if (navigator.sendBeacon?.('/api/visits', new Blob([body], { type: 'application/json' }))) return
    } catch {}
    fetch('/api/visits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
  }
  send('enter')
  setInterval(() => { if (!document.hidden && !ended) send('heartbeat') }, 30000)
  document.addEventListener('visibilitychange', () => {
    if (ended) return
    send(document.hidden ? 'hidden' : 'visible')
    visible = !document.hidden
  })
  addEventListener('pagehide', () => { send('leave'); ended = true; visible = false })
  addEventListener('pageshow', event => {
    if (!event.persisted) return
    tick = performance.now(); ended = false; visible = !document.hidden; send('visible')
  })
  return {
    screen(value) { if (screens.has(value) && value !== screen) { screen = value; send('screen') } },
    record(kind, extra) { if (kind === 'ceremony' || kind === 'page') send(kind, extra) },
  }
}
