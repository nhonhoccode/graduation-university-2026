import { h } from '../ui/dom.js'
import { createTrafficChart } from './traffic-chart.js'

const $ = id => document.getElementById(id)
const names = { invitation: 'Thiệp mời', guestbook: 'Lưu bút', games: 'Trò chơi', e4: 'Hội trường E4', book: 'Cuốn sổ ký ức', map: 'Map khám phá' }
const format = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
const date = seconds => format.format(new Date(seconds * 1000))
const brief = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
const briefDate = seconds => { const parts = Object.fromEntries(brief.formatToParts(new Date(seconds*1000)).map(part=>[part.type,part.value]));return `${parts.hour}:${parts.minute} · ${parts.day}/${parts.month}` }
const clock = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' })
const duration = ms => { const seconds = Math.floor(ms / 1000); return seconds < 60 ? `${seconds} giây` : `${Math.floor(seconds / 60)} phút${seconds % 60 ? ` ${seconds % 60} giây` : ''}` }
const eventName = row => ({ enter: 'Mở trang', screen: `Xem ${names[row.screen] || row.screen}`, ceremony: 'Xem xong trao bằng', page: `Kẹp trang ký ức ${row.page}/14`, hidden: 'Chuyển tab / ẩn trang', visible: 'Quay lại trang', leave: 'Rời trang', ip: 'Thay đổi IP kết nối' })[row.kind] || row.kind

export function createVisitManager({ api }) {
  const list = $('visit-list'), status = $('visit-status'), more = $('visit-more'), refresh = $('visit-refresh'), search = $('visit-search'), days = $('visit-days')
  const chart = createTrafficChart($('visit-chart'), $('visit-chart-detail'))
  let rows = [], cursor = null, now = 0, busy = false, active = false, generation = 0, expandedPages = false, debounce
  const label = row => row.guest_name ? `${row.guest_call || ''} ${row.guest_name}`.trim() : 'Khách vãng lai'
  function state(row) {
    if (row.state === 'ended') return ['Đã rời trang', 'ended']
    if (row.last_seen < now - 90) return ['Không còn kết nối', 'stale']
    return row.state === 'visible' ? ['Đang xem', 'online'] : ['Tạm rời màn hình', 'away']
  }
  function render() {
    list.replaceChildren()
    if (!rows.length) {
      const filtered = Boolean(search.value.trim())
      list.append(h('div', { class: 'visit-empty' },
        h('h4', null, filtered ? 'Chưa tìm thấy lượt ghé phù hợp' : 'Chưa có lượt ghé thăm trong khoảng này'),
        h('p', null, filtered ? 'Anh thử tên, IP hoặc khoảng thời gian khác nhé.' : 'Khi có người mở thiệp, tên và giờ ghé thăm sẽ xuất hiện ở đây.'),
        !filtered && h('a', { href: '/', target: '_blank', rel: 'noopener noreferrer' }, 'Mở thiệp mời')))
      return
    }
    for (const row of rows) {
      const [word, tone] = state(row)
      const events = h('ol', { class: 'visit-events' })
      const details = h('details', { class: 'visit-details' }, h('summary', null, 'Xem chi tiết'),
        h('div', { class: 'visit-expanded' },
          h('dl', { class: 'visit-facts' },
            h('div', null, h('dt', null, 'Vào lúc'), h('dd', null, date(row.started_at))),
            h('div', null, h('dt', null, row.ended_at ? 'Rời lúc' : 'Hoạt động cuối'), h('dd', null, date(row.ended_at || row.last_seen))),
            h('div', null, h('dt', null, 'Thời gian xem'), h('dd', null, duration(row.active_ms))),
            h('div', null, h('dt', null, 'Nguồn truy cập'), h('dd', null, row.referrer || 'Mở link trực tiếp'))),
          h('dl', { class: 'visit-ip-facts' },
            h('div', null, h('dt', null, 'IP lúc vào'), h('dd', null, h('code', null, row.entry_ip || 'Chưa ghi nhận'))),
            h('div', null, h('dt', null, 'IP gần nhất'), h('dd', null, h('code', null, row.last_ip || 'Chưa ghi nhận'))),
            h('div', null, h('dt', null, 'IP lúc rời'), h('dd', null, h('code', null, row.exit_ip || 'Chưa có tín hiệu rời')))),
          h('h4', { class: 'visit-events-heading' }, 'Hành trình xem thiệp'), events))
      let loaded = false
      details.addEventListener('toggle', async () => {
        if (!details.open || loaded) return
        loaded = true
        events.replaceChildren(h('li', null, 'Đang tải hành trình…'))
        try {
          const data = await api('GET', undefined, `/api/admin/visits?session=${encodeURIComponent(row.session_id)}`)
          if (!details.isConnected) return
          events.replaceChildren(...data.events.map(event => h('li', null, h('time', { datetime: new Date(event.created_at * 1000).toISOString() }, date(event.created_at)), h('span', null, eventName(event)), h('code', { class: 'visit-ip' }, event.ip_address || 'Chưa có IP'))))
          if (!data.events.length) events.append(h('li', null, 'Chưa có sự kiện chi tiết.'))
        } catch (error) { events.replaceChildren(h('li', null, error.message)); loaded = false }
      })
      list.append(h('article', { class: 'card visit-card' },
        h('div', { class: 'visit-row-summary' },
          h('div', { class: 'visit-person' }, h('h3', null, label(row)), h('p', null, `${row.device} · ${row.browser}`)),
          h('div', { class: 'visit-row-time' }, h('span', null, 'Vào lúc'), h('time', { datetime: new Date(row.started_at*1000).toISOString() }, briefDate(row.started_at)), row.ended_at && h('small', null, `Rời ${briefDate(row.ended_at)}`)),
          h('div', { class: 'visit-row-location' }, h('span', null, names[row.screen] || row.screen), h('code', null, row.last_ip || row.entry_ip || 'Chưa ghi nhận IP')),
          h('span', { class: `visit-state visit-state-${tone}` }, word)), details))
    }
  }
  function renderLive(data) {
    const live = $('visit-live-list')
    live.replaceChildren()
    $('visit-live-count').textContent = data.summary.online ? `${data.summary.online} lượt đang mở` : ''
    if (!data.online.length) { live.append(h('p', { class: 'visit-live-empty' }, search.value.trim() ? 'Chưa có khách đang xem phù hợp với tên hoặc IP này.' : 'Hiện chưa có ai đang xem.')); return }
    for (const row of data.online) {
      const seconds = Math.max(0, now-row.last_seen)
      live.append(h('article', { class: 'visit-live-person' },
        h('div', null, h('h4', null, label(row)), h('p', null, `Đang xem ${names[row.screen] || row.screen}`)),
        h('div', { class: 'visit-live-connection' }, h('code', null, row.last_ip || row.entry_ip || 'Chưa có IP'), h('span', null, seconds < 5 ? 'Vừa hoạt động' : `${seconds} giây trước`))))
    }
    if (data.summary.online > data.online.length) live.append(h('p', { class: 'visit-live-overflow' }, `Đang hiển thị ${data.online.length} lượt hoạt động gần nhất.`))
  }
  function renderDashboard(data) {
    for (const [id, value] of Object.entries({ 'visit-total': data.summary.total, 'visit-invited': data.summary.invited, 'visit-ips': data.summary.ips, 'visit-visitors': data.summary.visitors, 'visit-online': data.summary.online, 'visit-exits': data.summary.exits, 'visit-duration': duration(data.summary.averageMs) })) $(id).textContent = typeof value === 'number' ? value.toLocaleString('vi-VN') : value
    $('visit-manager').classList.toggle('has-viewers',data.summary.online>0)
    $('visit-period-label').textContent = days.value === 'all' ? 'Từ khi bắt đầu ghi nhận' : `Trong ${days.selectedOptions[0].textContent.toLowerCase()}`
    $('visit-updated').textContent = `Cập nhật ${clock.format(new Date(now*1000))} · Tự làm mới mỗi 30 giây`
    renderLive(data)
    chart.render(data.traffic.points)
    $('visit-chart-period').textContent = `${data.traffic.days} ngày · giờ Việt Nam`
    const entryTotal = data.traffic.points.reduce((sum,point) => sum+point.entries,0), exitTotal = data.traffic.points.reduce((sum,point) => sum+point.exits,0)
    $('visit-chart-total').textContent = `${entryTotal.toLocaleString('vi-VN')} lượt vào · ${exitTotal.toLocaleString('vi-VN')} lượt rời đã báo`
    const ips = $('visit-ip-list')
    ips.replaceChildren()
    for (const row of data.ips) {
      const filter = h('button', { type: 'button', class: 'ip-filter', 'aria-label': `Tìm lịch sử IP ${row.ip}` }, h('code', null, row.ip))
      filter.onclick = () => { search.value = row.ip; generation++; busy = false; load() }
      ips.append(h('tr', null, h('td', null, filter), h('td', { class: 'numeric' }, row.entries.toLocaleString('vi-VN')), h('td', { class: 'numeric' }, row.exits.toLocaleString('vi-VN')), h('td', null, date(row.last_seen))))
    }
    if (!data.ips.length) ips.append(h('tr', null, h('td', { colspan: '4', class: 'dashboard-empty' }, 'Chưa có IP được ghi nhận trong khoảng này.')))
  }
  async function load(append = false, preserveHistory = false) {
    if (busy) return
    active = true; busy = true
    const version = generation
    refresh.disabled = more.disabled = true
    const query = new URLSearchParams({ days: days.value, q: search.value.trim() })
    if (append && cursor) query.set('before', cursor)
    try {
      const data = await api('GET', undefined, `/api/admin/visits?${query}`)
      if (version !== generation) return
      now = data.now
      if(!preserveHistory){rows = append ? [...rows, ...data.visits] : data.visits;expandedPages = append; cursor = data.nextCursor;render();more.hidden = !cursor}
      renderDashboard(data)
      status.textContent = ''
    } catch (error) { if (version === generation) status.textContent = `${error.message}${now ? ` · Dữ liệu lúc ${date(now)}` : ''}` }
    finally { if (version === generation) { busy = false; refresh.disabled = more.disabled = false } }
  }
  // Xoá lịch sử: hỏi lại một lần vì không lấy lại được, rồi nạp lại bảng cho khớp thực tế.
  const purge = $('visit-purge'), purgeDays = $('visit-purge-days')
  purge.onclick = async () => {
    const olderThanDays = Number(purgeDays.value)
    const what = olderThanDays > 0 ? `lượt xem cũ hơn ${olderThanDays} ngày` : 'toàn bộ lịch sử ghé thăm'
    if (!confirm(`Xoá ${what}? Dữ liệu này không lấy lại được.`)) return
    purge.disabled = true
    try {
      const data = await api('POST', { action: 'purge', olderThanDays }, '/api/admin/visits')
      generation++; busy = false
      await load()
      status.textContent = `Đã xoá ${(data.deleted ?? 0).toLocaleString('vi-VN')} lượt xem. Hạn lưu tự động: ${data.retentionDays} ngày.`
    } catch (error) {
      status.textContent = error.message
    } finally { purge.disabled = false }
  }
  refresh.onclick = () => load()
  more.onclick = () => load(true)
  days.onchange = () => { generation++; busy = false; load() }
  search.oninput = () => { clearTimeout(debounce); debounce = setTimeout(() => { generation++; busy = false; load() }, 350) }
  setInterval(() => { if (active && !document.hidden && !$('visit-manager').hidden) load(false,expandedPages || Boolean(list.querySelector('details[open]'))) }, 30000)
  return { load, clear() {
    generation++; active = false; busy = false; rows = []; cursor = null; expandedPages = false
    clearTimeout(debounce); list.replaceChildren(); status.textContent = ''; more.hidden = true
    $('visit-live-list').replaceChildren();$('visit-live-count').textContent='';$('visit-updated').textContent='';$('visit-manager').classList.remove('has-viewers')
    chart.clear(); $('visit-ip-list').replaceChildren(); $('visit-chart-period').textContent=''; $('visit-chart-total').textContent=''
    refresh.disabled = more.disabled = purge.disabled = false
    for (const id of ['visit-total','visit-invited','visit-ips','visit-visitors','visit-online','visit-exits','visit-duration']) $(id).textContent = '—'
  } }
}
