// Thiệp mở trước; khách vào E4 dự lễ rồi tùy chọn khám phá các trang trong cuốn sổ 3D.
// three.js nặng khoảng 640 KB nên không import tĩnh ở đây: khách chỉ mở thiệp thì không phải tải cả engine 3D.
// Gán trong main() bằng import động, ngay trước lúc dựng renderer. Mọi chỗ dùng THREE đều nằm trong thân hàm.
let THREE
import { site, zones, ending, daTotNghiep } from '../content/story.js'
import { fill } from '../content/fill.js'
import { parseGuest, fullName, shortName } from '../ui/guest.js'
import { guestbookSection } from '../ui/guestbook.js'
import { h, paragraphs } from '../ui/dom.js'
import { stuckPhoto } from '../ui/paper.js'
// Thẻ "Trang cuối" giờ là lá thư ngỏ dùng chung với bản bản đồ. Phần đọc trang và minigame chạy
// trong sân trường, xem src/san-truong/journey.js — nó import gameFor/play/readPage từ games.js.
import { closingLetter } from '../ui/closing-letter.js'
import { createGameHub } from './game-hub.js'
import { invitationRsvp } from '../ui/invitation-rsvp.js'
import { lienHeSection, lienHePopup } from '../ui/lien-he.js'
import { personalCardDownload } from '../ui/personal-card.js'
import { showRecipientWelcome } from '../ui/recipient-welcome.js'
import { startVisitTracking } from '../ui/visit-tracker.js'
import { createCeremonyAudio } from '../ui/ceremony-audio.js'

const $ = id => document.getElementById(id)
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

// Kích thước sổ (đơn vị cảnh): trang rộng W, cao D, khối giấy dày T
const W = 3, D = 4, T = 0.16, BOARD = 0.04, BASE = BOARD + T, EPS = 0.008
const PW = 1024, PH = 1365
const INK = '#172e4b', GREEN = '#743c53', PAPER = '#fafbfc'

// Trang khách /m/<token>/ do build-guests nhúng sẵn dữ liệu khách vào #guest-data

const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src })

function wrap(ctx, text, maxW) {
  const out = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const w of para.split(/\s+/)) {
      const t = line ? `${line} ${w}` : w
      if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w } else line = t
    }
    out.push(line)
  }
  return out
}

// Cuốn sổ giữ 14 mặt trang cùng lúc. Ở 1024×1365 thì riêng khối canvas đã khoảng 78 MB, cộng chừng
// đó nữa cho texture trên GPU — nặng nhất với browser nhúng trong Zalo/Messenger trên máy phổ thông.
// Trang trên điện thoại chỉ chiếm cỡ 780×1040 pixel thật, nên thu backing store lại là không thấy khác.
// Mọi lệnh vẽ vẫn tính theo hệ 1024×1365: ctx.scale() bù lại, khỏi phải sửa toạ độ trong drawMemory.
const PAGE_SCALE = matchMedia('(pointer: coarse)').matches ? 0.75 : 1

function canvas(w = PW, h = PH) {
  const c = document.createElement('canvas')
  c.width = Math.round(w * PAGE_SCALE); c.height = Math.round(h * PAGE_SCALE)
  const ctx = c.getContext('2d')
  if (PAGE_SCALE !== 1) ctx.scale(PAGE_SCALE, PAGE_SCALE)
  return [c, ctx]
}

// Giấy vở kẻ ngang, lề đỏ: dòng cách 64px để chữ thân ngồi đúng dòng kẻ
function paper(ctx, w = PW, h = PH, top = 192) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(60,100,170,.2)'; ctx.lineWidth = 2
  for (let y = top; y < h - 40; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke() }
  ctx.strokeStyle = 'rgba(200,60,60,.35)'
  ctx.beginPath(); ctx.moveTo(104, 0); ctx.lineTo(104, h); ctx.stroke()
}

function texture(c, mirror = false, rotate = false) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (mirror) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1 }
  if (rotate) { t.center.set(0.5, 0.5); t.rotation = Math.PI }
  return t
}

// DESIGN.md mục 10: ảnh pixel phải phóng theo số nguyên, không được làm mờ. h tính theo hệ 1024×1365,
// nhưng canvas có thể đang thu nhỏ, nên chọn hệ số nguyên trong pixel thật rồi quy ngược về hệ vẽ.
function pixel(ctx, img, x, y, h) {
  if (!img) return
  const times = Math.max(1, Math.round(h * PAGE_SCALE / img.height))
  const drawH = times * img.height / PAGE_SCALE
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, x, y, img.width * drawH / img.height, drawH)
  ctx.imageSmoothingEnabled = true
}

const CARD = '/thiep.jpg'
const cardAlt = () => `Thiệp mời lễ tốt nghiệp của ${site.owner.name}: ${site.ceremony.time}, ${site.ceremony.dateText}, ${site.ceremony.place}`

const icsEscape = value => String(value).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
const icsEncoder = new TextEncoder()
const foldIcs = lines => lines.map(line => {
  const chunks = []
  let chunk = '', bytes = 0
  for (const char of line) {
    const size = icsEncoder.encode(char).length
    if (bytes + size > 75) { chunks.push(chunk); chunk = ` ${char}`; bytes = size + 1 }
    else { chunk += char; bytes += size }
  }
  chunks.push(chunk)
  return chunks.join('\r\n')
}).join('\r\n')

// repeatInvite: trang thiệp chính đã có lời mời ở hero rồi, khối này chỉ cần làm đúng việc của nó
// là thông tin ngày/giờ/địa điểm. Riêng plainInvite() (máy không chạy được 3D) không có hero,
// nên ở đó vẫn phải in lời mời.
function invitationDetails(guest, { repeatInvite = true } = {}) {
  const c = site.ceremony
  const f = text => fill(text, guest)
  const [year, month, day] = c.isoDate.split('-')
  const nextDay = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + 1)).toISOString().slice(0, 10).replace(/-/g, '')
  const status = h('p', { class: 'thiep-trang-thai', role: 'status', 'aria-live': 'polite' })
  const inviteText = `${guest.name ? `Mời ${fullName(guest)}\n` : ''}${f(ending.invite.body)}\n${c.dateText}, ${c.time}.\n${c.place}, ${c.address}.`

  const saveDate = () => {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nhon//Thiep moi tot nghiep//VI', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', `UID:graduation-${year}${month}${day}-nhon@calendar.nhon.invalid`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${year}${month}${day}`, `DTEND;VALUE=DATE:${nextDay}`,
      `SUMMARY:${icsEscape(`Lễ tốt nghiệp của ${site.owner.name}`)}`,
      `DESCRIPTION:${icsEscape(`Lễ bắt đầu lúc ${c.time}. ${c.place}, ${c.address}.`)}`,
      `LOCATION:${icsEscape(`${c.place}, ${c.address}`)}`, `URL:${c.mapUrl}`, 'TRANSP:TRANSPARENT',
      'END:VEVENT', 'END:VCALENDAR', ''
    ]
    const blob = new Blob([foldIcs(lines)], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = h('a', { href: url, download: `le-tot-nghiep-${site.owner.name}.ics` })
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    status.textContent = 'Đã tải ngày lễ về máy. Mở tệp để thêm vào lịch nha.'
  }

  const share = async () => {
    const data = { title: `Thiệp mời tốt nghiệp của ${site.owner.name}`, text: inviteText, url: location.href }
    if (navigator.share) {
      try {
        await navigator.share(data)
        status.textContent = 'Đã mở bảng chia sẻ thiệp.'
        return
      } catch (error) {
        if (error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${inviteText}\n${location.href}`)
      status.textContent = 'Đã sao chép lời mời và đường dẫn thiệp.'
    } catch {
      status.textContent = 'Trình duyệt chưa hỗ trợ chia sẻ tự động. Hãy sao chép đường dẫn trên thanh địa chỉ.'
    }
  }

  return h('section', { class: 'thiep-chi-tiet', 'aria-label': 'Thông tin lễ tốt nghiệp' },
    h('div', { class: 'thiep-ngay-dau' },
      h('span', { class: 'thiep-ngay-nhan' }, 'HẸN NGÀY'),
      h('strong', { class: 'thiep-ngay-so', 'aria-label': c.dateText }, `${day}.${month}`),
      h('span', { class: 'thiep-ngay-nam' }, `${year} · ${c.time}`)),
    h('div', { class: 'thiep-chi-tiet-than' },
      h('p', { class: 'thiep-loai' }, repeatInvite ? ending.invite.heading : 'Thông tin buổi lễ'),
      repeatInvite && h('h2', null, guest.name ? `Mời ${fullName(guest)}` : 'Hẹn gặp ở ngày tốt nghiệp nha!'),
      repeatInvite && h('p', { class: 'thiep-loi-moi' }, f(ending.invite.body)),
      guest.note && h('p', { class: 'thiep-loi-rieng' }, f(guest.note)),
      h('dl', { class: 'thiep-thong-tin' },
        h('div', null, h('dt', null, 'Ngày'), h('dd', null, f(c.dateText))),
        h('div', null, h('dt', null, 'Giờ'), h('dd', null, f(c.time))),
        h('div', null, h('dt', null, 'Địa điểm'), h('dd', null, f(c.place))),
        h('div', null, h('dt', null, 'Địa chỉ'), h('dd', null, f(c.address)))),
      h('div', { class: 'thiep-hanh-dong' },
        h('button', { class: 'thiep-action thiep-action-chinh', type: 'button', onclick: saveDate }, 'Lưu ngày vào lịch'),
        h('button', { class: 'thiep-action', type: 'button', onclick: share }, 'Chia sẻ thiệp'),
        h('a', { class: 'thiep-action thiep-action-link', href: c.mapUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Mở bản đồ')),
      status))
}

// Tấm giấy phủ lên sổ: thiệp phóng to, thư riêng (nếu có), lưu bút. Một link chung cho mọi người nên không còn phiếu trả lời.
function setupSheet(guest,{canClose=()=>false,onSection=()=>{}}={}) {
  const tam = $('tam')
  let built = false
  const arcade = createGameHub()
  const header=tam.querySelector('.tam-dau')
  const [year,month,day]=site.ceremony.isoDate.split('-')
  $('header-owner').textContent=`${site.owner.name}.`
  // Dòng này nằm cứng trong index.html nên không tự đổi theo trạng thái — phải sửa ở đây, không
  // thì thanh trên cùng vẫn hẹn gặp trong khi cả trang đã nói lễ xong rồi.
  if(daTotNghiep()){
    const note=tam.querySelector('.tam-brand-note')
    if(note)note.textContent='Đã tốt nghiệp.'
  }
  $('ve-thiep').setAttribute('aria-label',`Mở thiệp mời của ${site.owner.name}`)
  $('header-date').dateTime=site.ceremony.isoDate
  $('header-day').textContent=`${day}.${month}`
  $('header-time').textContent=`${year} · ${site.ceremony.time}`
  $('header-mobile-date').textContent=`${day}.${month}.${year} · IUH`
  const navItems=[['invite',$('mo-thiep')],['games',$('mo-game')],['guestbook',$('mo-luu-but')]]
  let navFrame=0
  function selectNav(name){for(const [key,button]of navItems){if(key===name)button.setAttribute('aria-current','location');else button.removeAttribute('aria-current')}onSection(name==='invite'?'invitation':name)}
  function updateNav(){
    navFrame=0;if(!tam.open||!built)return
    const edge=header.getBoundingClientRect().bottom+32
    const guestbook=tam.querySelector('#so-luu-but')
    selectNav(guestbook?.getBoundingClientRect().top<=edge?'guestbook':arcade.element.getBoundingClientRect().top<=edge?'games':'invite')
  }
  function queueNav(){if(!navFrame)navFrame=requestAnimationFrame(updateNav)}
  tam.addEventListener('scroll',queueNav,{passive:true})
  const measureHeader=()=>{tam.style.setProperty('--tam-header-height',`${header.offsetHeight}px`);queueNav()}
  if('ResizeObserver' in window)new ResizeObserver(measureHeader).observe(header)
  else window.addEventListener('resize',measureHeader,{passive:true})
  const letter = guest.letter && h('section', { id: 'thu-rieng', class: 'trang-kep doan-kep', 'aria-labelledby': 'thu-rieng-ten' },
    h('h2', { id: 'thu-rieng-ten', class: 'tieu-trang', tabindex: -1 }, fill(`Một trang kẹp riêng cho ${shortName(guest)}`, guest)),
    paragraphs(fill(guest.letter, guest), 'chu-doc'),
    (guest.photos ?? []).map(photo => stuckPhoto({ photo, caption: '' })))
  // Sau lễ thì chữ trên TRANG đổi sang thì quá khứ, nhưng chữ trên TẤM THIỆP TẢI VỀ thì không:
  // thiệp là vật kỷ niệm, đổi chữ làm bản người tải hôm trước khác bản tải hôm sau.
  const xong=daTotNghiep()
  const attend=h('button',{id:'hero-attend',class:'invite-hero-attend',type:'button',disabled:true,onclick:()=>$('du-le').click()},xong?'Xem lại lễ tốt nghiệp':'Vào hội trường E4')
  const card = h('section', { id: 'thiep-anh', class: 'thiep-anh', 'aria-labelledby': 'invite-hero-title' },
    h('div',{class:'invite-hero'},
      h('div',{class:'invite-hero-copy'},
        h('p',{class:'invite-hero-to'},guest.name?`Gửi ${fullName(guest)},`:xong?'Gửi bạn một lời cảm ơn,':'Gửi bạn một lời mời,'),
        h('h1',{id:'invite-hero-title',tabindex:-1},'Ngày tốt nghiệp',h('br'),`của ${site.owner.name}.`),
        h('p',{class:'invite-hero-note'},fill(xong?ending.invite.introSau:ending.invite.intro,guest)),
        h('p',{class:'invite-hero-date'},xong?'Đã diễn ra':site.ceremony.dateText,h('br'),xong?`${site.ceremony.dateText} · ${site.ceremony.time}`:`${site.ceremony.time} tại hội trường E4`),attend),
      h('figure',{class:'invite-hero-art'},h('img', { src: CARD, alt: cardAlt(), width: 1086, height: 1448 }),personalCardDownload(guest))),
    invitationDetails(guest, { repeatInvite: false }),
    xong?lienHeSection(guest):invitationRsvp(guest),
    arcade.element)
  const open = id => {
    if (!built) {
      built = true
      $('tam-noi').append(...[card, letter, guestbookSection(guest)].filter(Boolean))
    }
    if(!tam.open)tam.showModal()
    measureHeader()
    const target = tam.querySelector(id)
    if(id==='#thiep-anh')tam.scrollTop=0
    else target?.scrollIntoView({ block: 'start' })
    target?.querySelector('h1,h2')?.focus({ preventScroll: true })
    queueNav()
  }
  $('nut-chinh').onclick = () => open('#thiep-anh')
  $('nut-hai').onclick = () => open('#so-luu-but')
  $('ve-thiep').onclick=$('mo-thiep').onclick=()=>open('#thiep-anh')
  $('mo-game').onclick = () => {selectNav('games');arcade.open()}
  $('mo-luu-but').onclick=()=>open('#so-luu-but')
  tam.addEventListener('close', () => arcade.pause?.())
  tam.addEventListener('cancel',event=>{if(!canClose())event.preventDefault()})
  $('chi-duong').href = site.ceremony.mapUrl
  return open
}

// Máy không chạy được 3D (hoặc mất WebGL giữa chừng) vẫn phải đọc được thiệp và trả lời được
function plainInvite(guest) {
  if (!$('thuong').hidden) return
  $('du-le').hidden=true
  if($('hero-attend'))$('hero-attend').hidden=true
  for (const id of ['canh', 'mo', 'duoi', 'goi-y']) $(id).hidden = true
  $('thuong').replaceChildren(
    h('img', { class: 'thuong-anh', src: CARD, alt: cardAlt(), width: 1086, height: 1448 }),
    h('p', { class: 'thuong-loai' }, ending.invite.heading),
    h('h1', { class: 'mo-ten' }, `Mời ${fullName(guest)}`),
    invitationDetails(guest))
  $('thuong').hidden = false
  $('cuoi').hidden = false
  $('doc-lai').hidden = true
  $('dem').textContent = ''
}

async function main() {
  const cv = $('canh')
  let guest = parseGuest($('guest-data')?.textContent)
  const personalToken = new URL(location.href).searchParams.get('thiep')
  if(personalToken !== null){
    const robots=document.createElement('meta');robots.name='robots';robots.content='noindex,nofollow';document.head.append(robots)
    try{
      const response=await fetch(`/api/invitation?token=${encodeURIComponent(personalToken)}`,{cache:'no-store'})
      if(!response.ok)throw new Error('Không tìm thấy thiệp')
      guest=parseGuest(JSON.stringify(await response.json()))
      document.title=`Thiệp mời ${fullName(guest)}`
    }catch{
      $('thu-gui').textContent='Chưa mở được thiệp riêng'
      $('mo-cau').textContent='Anh kiểm tra lại đường dẫn hoặc thử mở lại khi có mạng nhé.'
      $('nut-mo').textContent='Chưa mở được thiệp';$('mo-map-3d').hidden=true;$('bo-qua').hidden=true
      return
    }
  }
  function rememberMapContext(){
    try{
      const returnPath=location.pathname+location.search+location.hash
      const previous=JSON.parse(sessionStorage.getItem('iuh-map-context')||'null')
      if(previous?.returnPath?.split('#')[0]!==returnPath.split('#')[0]){sessionStorage.removeItem('iuh-map-journey-v1');sessionStorage.removeItem('iuh-map-ceremony-v1')}
      sessionStorage.setItem('iuh-map-context',JSON.stringify({returnPath,guest:{token:guest.token,name:guest.name,call:guest.call,self:guest.self,group:guest.group,note:guest.note,letter:guest.letter}}))
    }catch{}
  }
  $('mo-map-3d').addEventListener('click',rememberMapContext)
  const f = s => fill(s, guest)
  const [year, month, day] = site.ceremony.isoDate.split('-')
  const coverDate = `${day}.${month}.${year}`
  let mapOpen=false,ceremonyComplete=false,storyTransition=false
  const ceremonyAudio=createCeremonyAudio()
  let ceremonySoundState
  const publishCeremonySound=()=>{if(mapOpen)$('book-map-frame').contentWindow?.postMessage({type:'iuh-ceremony-audio-state',...ceremonySoundState},location.origin)}
  ceremonyAudio.subscribe(state=>{ceremonySoundState=state;publishCeremonySound()})
  const visit = startVisitTracking(guest)
  const openSheet = setupSheet(guest,{canClose:()=>ceremonyComplete,onSection:section=>visit.screen(section)})
  rememberMapContext()
  // Lưu bút giờ là riêng tư, khối "#lich-su-luu-but" không còn được dựng nữa. Hai đường dẫn cũ
  // (kể cả link xem thử "-mau") phải rơi về trang viết lưu bút, không thì mở ra một tấm trống.
  openSheet(['#so-luu-but','#lich-su-luu-but','#lich-su-luu-but-mau'].includes(location.hash)?'#so-luu-but':'#thiep-anh')
  let returningToBook = false
  try { returningToBook = sessionStorage.getItem('iuh-book-entry-v1') === 'pending' } catch {}
  // Xếp hàng chứ không bật cùng lúc: khách có link riêng sẽ thấy lời chào trước, đóng xong mới
  // tới chỗ liên hệ. Hai hộp thoại mở chồng nhau thì cái sau che cái trước, khách bấm hụt.
  // Quay từ map về sổ thì không bật lại cái nào — lúc đó khách đang đi tiếp, không phải mới vào.
  if (!returningToBook) showRecipientWelcome(guest).then(() => lienHePopup(guest))
  $('thu-gui').textContent = `Gửi ${shortName(guest)},`
  $('mo-cau').textContent = f('Cảm ơn {ban} đã ghé ngày tốt nghiệp của {minh}. {Ban} vào hội trường E4 dự lễ cùng {minh} trước nhé. Xong rồi mình đi dạo, nhặt lại 14 trang ký ức trong cuốn sổ này.')
  $('thu-ky').textContent = site.owner.name
  let renderer
  // Tới đây thiệp đã hiện và bấm được rồi, giờ mới nạp engine 3D cho cuốn sổ.
  // Mạng yếu làm hỏng bước này thì vẫn còn thiệp phẳng để đọc, đúng luật 1 của docs/hop-dong.md.
  try { THREE = await import('./three.module.min.js') } catch { plainInvite(guest); return }
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }) } catch { plainInvite(guest); return }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); plainInvite(guest) })
  await Promise.all(['400 60px "Be Vietnam Pro"', '400 40px "Be Vietnam Pro"', '600 40px "Be Vietnam Pro"', '700 50px "Be Vietnam Pro"']
    .map(font => document.fonts.load(font, 'Mười trang sổ').catch(() => {})))
  const names = [...new Set(zones.flatMap(z => z.memories.map(m => m.item)))]
  const items = Object.fromEntries(await Promise.all(names.map(async n => [n, await loadImg(`/art/vat/${n}.png`)])))
  const [gate, hall, card, coverArt] = await Promise.all([loadImg('/art/cong-truong.png'), loadImg('/art/hoi-truong.png'), loadImg(CARD), loadImg('/bia-so.jpg')])
  // Cùng quy ước với src/ui/paper.js: tên file trần nằm trong /media/
  const photoUrl = src => (/^(https?:)?\//.test(src) ? src : `/media/${src}`)

  const mems = zones.flatMap(z => z.memories.map((m, i) => ({ ...m, zone: z, first: i === 0 })))
  const N = mems.length
  // Hình minh hoạ tải khi cần (sắp tới trang đó), không bắt khách chờ khoảng 2MB lúc mở web
  const photos = []
  const preload = k => { if (k >= 0 && mems[k]?.photo && photos[k] === undefined) photos[k] = loadImg(photoUrl(mems[k].photo)) }

  // ---------- vẽ từng mặt giấy ----------
  function drawMemory(c, ctx, k, shown) {
    const m = mems[k]
    paper(ctx)
    ctx.textBaseline = 'alphabetic'
    if (!shown) {
      ctx.setLineDash([18, 14]); ctx.strokeStyle = 'rgba(43,38,34,.35)'; ctx.lineWidth = 4
      ctx.strokeRect(150, 300, PW - 250, PH - 520); ctx.setLineDash([])
      ctx.fillStyle = 'rgba(43,38,34,.55)'; ctx.font = '600 44px "Be Vietnam Pro"'; ctx.textAlign = 'center'
      ctx.fillText(`Trang ${k + 1} còn đang bay…`, PW / 2 + 50, PH / 2)
      ctx.textAlign = 'left'
      return
    }
    ctx.fillStyle = GREEN; ctx.font = '600 34px "Be Vietnam Pro"'
    ctx.fillText(`${m.zone.title.toUpperCase()} · ${m.zone.subtitle}`, 140, 110)
    ctx.fillStyle = 'rgba(43,38,34,.6)'; ctx.textAlign = 'right'
    ctx.fillText(`${k + 1}/${N}`, PW - 56, 110); ctx.textAlign = 'left'
    pixel(ctx, items[m.item], PW - 230, 150, 160)
    ctx.fillStyle = INK
    let titleLines,titleSize=64
    do{ctx.font=`600 ${titleSize}px "Be Vietnam Pro"`;titleLines=wrap(ctx,f(m.title),PW-140-260);if(titleLines.length<=2)break;titleSize-=4}while(titleSize>=40)
    let y = 236
    for (const l of titleLines) { ctx.fillText(l, 140, y); y += titleSize*1.4 }
    y = Math.max(y + 20, 380)
    y = Math.ceil((y - 192) / 64) * 64 + 192 - 14
    // Chữ dài thì thu nhỏ dần cho vừa trang, vẫn giữ khoảng 64px để ngồi đúng dòng kẻ
    let body, cap, size
    for (size of [46, 44, 42, 40, 38, 36, 34]) {
      ctx.font = `400 ${size}px "Be Vietnam Pro"`; body = wrap(ctx, f(m.text), PW - 190)
      ctx.font = `700 ${size + 6}px "Be Vietnam Pro"`; cap = wrap(ctx, f(m.caption), PW - 220)
      if (y + body.length * 64 + 40 + cap.length * 70 <= PH - 60) break
    }
    if (y + body.length * 64 + 40 + cap.length * 70 > PH - 60) console.error(`Trang ${m.id} tràn giấy, cần rút ngắn chữ`)
    ctx.font = `400 ${size}px "Be Vietnam Pro"`
    for (const l of body) { ctx.fillText(l, 140, y); y += 64 }
    ctx.fillStyle = '#1b3f8b'; ctx.font = `700 ${size + 6}px "Be Vietnam Pro"`
    y += 40
    for (const l of cap) { ctx.fillText(l, 150, y); y += 70 }
    if (photos[k] instanceof Image) taped(ctx, photos[k], y + 10, PH - 70)
  }

  // Ảnh thật dán băng keo ở phần giấy còn trống, cắt kiểu cover cho vừa khung
  function taped(ctx, img, top, bottom) {
    const hMax = Math.min(560, bottom - top - 40)
    if (!img || hMax < 220) return
    const w = Math.min(PW - 260, hMax * 4 / 3), h = w * 3 / 4
    const cx = PW / 2 + 40, cy = top + 20 + h / 2
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.03)
    ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32)
    const r = Math.max(w / img.width, h / img.height), sw = w / r, sh = h / r
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, -w / 2, -h / 2, w, h)
    ctx.fillStyle = 'rgba(243,220,142,.75)'; ctx.rotate(0.06); ctx.fillRect(-90, -h / 2 - 40, 180, 50)
    ctx.restore()
  }

  function drawIntro(ctx) {
    paper(ctx)
    ctx.fillStyle = INK; ctx.font = '600 64px "Be Vietnam Pro"'
    let y = 240
    for (const l of wrap(ctx, f(site.intro.title), PW - 210)) { ctx.fillText(l, 140, y); y += 100 }
    ctx.font = '400 46px "Be Vietnam Pro"'
    y = Math.ceil((y + 30 - 192) / 64) * 64 + 192 - 14 // xuống dòng kẻ kế tiếp
    for (const line of site.intro.lines) {
      for (const l of wrap(ctx, f(line), PW - 210)) { ctx.fillText(l, 140, y); y += 64 }
      y += 64
    }
    ctx.fillStyle = '#1b3f8b'; ctx.font = '700 56px "Be Vietnam Pro"'
    ctx.fillText(`— ${site.owner.name}`, 520, y + 20)
  }

  function drawInvite(ctx) {
    if (card) { ctx.drawImage(card, 0, 0, PW, PH); return } // thiệp thật cùng tỉ lệ 3:4 với trang sổ
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, PW, PH)
    ctx.strokeStyle = GREEN; ctx.lineWidth = 6; ctx.strokeRect(48, 48, PW - 96, PH - 96)
    ctx.lineWidth = 2; ctx.strokeRect(64, 64, PW - 128, PH - 128)
    const x = 120, mw = PW - 240
    ctx.fillStyle = GREEN; ctx.font = '600 34px "Be Vietnam Pro"'
    ctx.fillText(ending.invite.heading.toUpperCase(), x, 170)
    ctx.fillStyle = INK
    const name = `Mời ${fullName(guest)}`
    let size = 150
    ctx.font = `400 ${size}px "Be Vietnam Pro"`
    while (ctx.measureText(name).width > mw && size > 70) { size -= 6; ctx.font = `400 ${size}px "Be Vietnam Pro"` }
    ctx.fillText(name, x, 170 + size)
    let y = 170 + size + 110
    ctx.fillStyle = GREEN; ctx.font = '400 96px "Be Vietnam Pro"'
    const [, mo, d] = site.ceremony.isoDate.split('-')
    ctx.fillText(`${d}.${mo} · ${site.ceremony.time}`, x, y)
    ctx.fillStyle = INK; ctx.font = '600 42px "Be Vietnam Pro"'
    y += 74; ctx.fillText(site.ceremony.dateText, x, y)
    ctx.font = '400 40px "Be Vietnam Pro"'
    y += 70
    for (const l of wrap(ctx, `${site.ceremony.place}, ${site.ceremony.address}`, mw)) { ctx.fillText(l, x, y); y += 56 }
    y += 36
    ctx.font = '400 44px "Be Vietnam Pro"'
    for (const l of wrap(ctx, f(ending.invite.body), mw)) { ctx.fillText(l, x, y); y += 62 }
    if (guest.note) {
      ctx.fillStyle = '#1b3f8b'; ctx.font = '700 50px "Be Vietnam Pro"'; y += 24
      for (const l of wrap(ctx, guest.note, mw)) { ctx.fillText(l, x, y); y += 64 }
    }
    // ảnh hội trường luôn nằm dưới chữ cuối cùng
    const ih = Math.min(300, PH - 110 - (y + 16))
    if (ih > 120) pixel(ctx, hall, PW - 120 - ih * 1.3, PH - 110 - ih, ih)
  }

  function drawCover(ctx) {
    if (coverArt) { // bìa vẽ sẵn (public/bia-so.jpg), cùng tỉ lệ 3:4 với trang sổ
      ctx.drawImage(coverArt, 0, 0, PW, PH)
      const to = shortName(guest)
      if (to === 'bạn') return // bìa đã ghi sẵn "Gửi: bạn"
      // phủ chữ "bạn" bằng phần nhãn trống ngay bên phải nó, rồi viết tên khách
      ctx.drawImage(coverArt, 560, 1060, 230, 52, 372, 1060, 420, 52)
      ctx.fillStyle = '#1b2f6b'; let sz = 52; ctx.font = `700 ${sz}px "Be Vietnam Pro"`
      while (ctx.measureText(to).width > 400 && sz > 32) { sz -= 4; ctx.font = `700 ${sz}px "Be Vietnam Pro"` }
      ctx.fillText(to, 378, 1103)
      return
    }
    ctx.fillStyle = '#1f4f46'; ctx.fillRect(0, 0, PW, PH)
    for (let i = 0; i < 9000; i++) { // vải bìa
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`
      ctx.fillRect(Math.random() * PW, Math.random() * PH, 2, 2)
    }
    ctx.fillStyle = '#f3ead6'; ctx.font = '400 120px "Be Vietnam Pro"'; ctx.textAlign = 'center'
    ctx.fillText('SỔ LƯU BÚT', PW / 2, 200); ctx.textAlign = 'left'
    // ảnh in trên bìa
    ctx.fillStyle = '#f3ead6'; ctx.fillRect(PW / 2 - 404, 260, 808, 628)
    pixel(ctx, gate, PW / 2 - 390, 274, 600)
    // nhãn vở
    const lx = 150, ly = 960, lw = PW - 300, lh = 300
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 28); ctx.fill()
    ctx.strokeStyle = '#2a5db0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(lx + 14, ly + 14, lw - 28, lh - 28, 18); ctx.stroke()
    const row = (label, value, y) => {
      ctx.fillStyle = '#2a5db0'; ctx.font = '600 34px "Be Vietnam Pro"'; ctx.fillText(label, lx + 48, y)
      const vx = lx + 48 + ctx.measureText(label).width + 16
      ctx.setLineDash([4, 8]); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(vx, y + 10); ctx.lineTo(lx + lw - 48, y + 10); ctx.stroke(); ctx.setLineDash([])
      ctx.fillStyle = '#1b2f6b'; let s = 64; ctx.font = `700 ${s}px "Be Vietnam Pro"`
      while (ctx.measureText(value).width > lx + lw - 60 - vx && s > 36) { s -= 4; ctx.font = `700 ${s}px "Be Vietnam Pro"` }
      ctx.fillText(value, vx, y)
    }
    row('Của:', site.owner.name, ly + 104)
    row('Gửi:', shortName(guest), ly + 184)
    row('Ngày:', '25 · 11 · 2026', ly + 264)
  }

  function drawLoose(ctx) {
    paper(ctx, 256, 333, 70)
    ctx.strokeStyle = 'rgba(43,38,34,.4)'; ctx.lineWidth = 5
    for (let i = 0; i < 4; i++) { // nét chữ nguệch ngoạc
      ctx.beginPath(); let x = 46; const y = 98 + i * 32 + 16
      ctx.moveTo(x, y)
      while (x < 200 - (i === 3) * 60) { x += 14; ctx.lineTo(x, y + Math.sin(x * 0.3 + i) * 5) }
      ctx.stroke()
    }
  }

  // ---------- cảnh ----------
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#1c1815')
  scene.fog = new THREE.Fog('#1c1815', 16, 34)
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)

  scene.add(new THREE.HemisphereLight('#fff3e0', '#3a2a1e', 0.9))
  const lamp = new THREE.SpotLight('#ffe2b8', 260, 40, Math.PI / 4.2, 0.65, 1.6)
  lamp.position.set(-4, 11, 3); lamp.target.position.set(0.5, 0, 0)
  lamp.castShadow = true; lamp.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 4
  scene.add(lamp, lamp.target)
  const lampHome = lamp.position.clone(), lampOff = lamp.position.clone().sub(lamp.target.position), lampAim = lamp.target.position.clone()

  // mặt bàn gỗ
  const [wc, wx] = canvas(1024, 1024)
  wx.fillStyle = '#6b4a32'; wx.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * 1024
    wx.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,24,14' : '150,110,75'},${0.08 + Math.random() * 0.12})`
    wx.lineWidth = 1 + Math.random() * 3
    wx.beginPath(); wx.moveTo(0, y)
    for (let x = 0; x <= 1024; x += 64) wx.lineTo(x, y + Math.sin(x / 140 + i) * 6)
    wx.stroke()
  }
  const wood = texture(wc); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(3, 3)
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.75 }))
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true
  scene.add(desk)

  const book = new THREE.Group(); scene.add(book)
  const green = new THREE.MeshStandardMaterial({ color: '#2a4d34', roughness: 0.85 }) // màu da bìa public/bia-so.jpg
  const edge = new THREE.MeshStandardMaterial({ color: '#eee6d2', roughness: 0.95 })

  const board = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, BOARD, D + 0.16), green)
  board.position.set(W / 2 + 0.02, BOARD / 2, 0)
  const block = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), edge)
  block.position.set(W / 2, BOARD + T / 2, 0)
  const leftSide = new THREE.Group()
  const lBoard = board.clone(); lBoard.position.x = -lBoard.position.x
  const lBlock = block.clone(); lBlock.position.x = -lBlock.position.x
  leftSide.add(lBoard, lBlock); leftSide.scale.y = 0.001; leftSide.visible = false
  for (const o of [board, block, lBoard, lBlock]) { o.castShadow = o.receiveShadow = true }
  book.add(board, block, leftSide)

  // trang thiệp nằm trên cùng khối giấy bên phải, dưới mọi tờ
  const [ic, ix] = canvas(); drawInvite(ix)
  const invite = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: texture(ic), roughness: 0.9 }))
  invite.rotation.x = -Math.PI / 2; invite.position.set(W / 2, BASE + 0.002, 0); invite.receiveShadow = true
  book.add(invite)

  // bìa trước: hộp cứng xoay quanh gáy
  const [cc, cx] = canvas(); drawCover(cx)
  const [nc, nx] = canvas(); drawIntro(nx)
  const coverPivot = new THREE.Group()
  const coverBox = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.035, D + 0.16), [
    green, green,
    new THREE.MeshStandardMaterial({ map: texture(cc), roughness: 0.8 }),
    new THREE.MeshStandardMaterial({ map: texture(nc, false, true), roughness: 0.9 }),
    green, green,
  ])
  coverBox.position.x = (W + 0.08) / 2; coverBox.castShadow = coverBox.receiveShadow = true
  coverPivot.add(coverBox); book.add(coverPivot)

  // tờ giấy mềm: lưới uốn cong theo tiến độ lật
  const SEG = 28
  function leafGeo() {
    const pos = [], uv = [], idx = []
    for (let i = 0; i <= SEG; i++) for (let j = 0; j < 2; j++) {
      pos.push(W * i / SEG, 0, j ? D / 2 : -D / 2); uv.push(i / SEG, j ? 0 : 1)
    }
    for (let i = 0; i < SEG; i++) {
      const a = i * 2, b = a + 2, c = a + 1, d = a + 3
      idx.push(a, c, b, b, c, d)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  function bend(g, t) {
    const p = g.attributes.position, a = Math.PI * t, curl = 0.9 * Math.sin(Math.PI * t)
    let x = 0, y = 0
    for (let i = 0; i <= SEG; i++) {
      if (i) {
        const phi = a - curl * ((i - 0.5) / SEG) ** 1.3 * (t < 0.5 ? 1 : 0.7)
        x += Math.cos(phi) * W / SEG; y += Math.sin(phi) * W / SEG
      }
      for (let j = 0; j < 2; j++) { p.setX(i * 2 + j, x); p.setY(i * 2 + j, y) }
    }
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere()
  }

  const leaves = []
  const pages = [] // mỗi trang kỷ niệm: canvas + texture để vẽ lại khi trang bay về
  for (let j = 0; j < N / 2; j++) {
    const g = leafGeo()
    const sides = [0, 1].map(s => {
      const k = j * 2 + s
      const [c, ctx] = canvas(); drawMemory(c, ctx, k, false)
      const tex = texture(c, s === 1)
      pages[k] = { c, ctx, tex, shown: false, leaf: j, side: s }
      const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, side: s ? THREE.BackSide : THREE.FrontSide }))
      mesh.castShadow = true; mesh.receiveShadow = true
      return mesh
    })
    const pivot = new THREE.Group(); pivot.add(...sides); book.add(pivot)
    const leaf = { g, pivot, t: 0, j }
    leaves.push(leaf); setLeaf(leaf, 0)
  }
  function setLeaf(leaf, t) {
    leaf.t = t
    bend(leaf.g, t)
    const yR = BASE + (N / 2 - leaf.j) * EPS, yL = BASE + (leaf.j + 1) * EPS + 0.02
    leaf.pivot.position.y = yR + (yL - yR) * t
  }
  let coverT = 0
  function setCover(t) {
    coverT = t
    coverPivot.rotation.z = Math.PI * t
    const yR = BASE + (N / 2 + 1) * EPS, yL = BASE
    coverPivot.position.y = yR + (yL - yR) * t + Math.sin(Math.PI * t) * 0.05
    book.position.x = -W / 2 * (1 - t)
    leftSide.visible = t > 0.02
    leftSide.scale.y = Math.max(0.001, Math.min(1, (t - 0.55) / 0.4))
  }

  setCover(0)

  // các trang kỷ niệm rơi vãi quanh sổ
  const loose = []
  for (let k = 0; k < N; k++) {
    const [c, ctx] = canvas(256, 333); drawLoose(ctx)
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.3), new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.9, side: THREE.DoubleSide }))
    // chừa góc dưới bên trái (chỗ tiêu đề trên máy tính)
    const ang = 3.5 + (k / (N - 1)) * 4.1, r = 4.4 + (k % 3) * 0.55
    const home = new THREE.Vector3(Math.cos(ang) * r * 1.25, 0.02 + k * 0.002, Math.sin(ang) * r * 0.95)
    m.position.copy(home); m.rotation.set(-Math.PI / 2, 0, ang * 1.7 + k)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    loose.push({ m, home, phase: k * 1.3, taken: false })
  }
  const left = () => loose.filter(l => !l.taken)

  // ---------- chuyển động ----------
  function ease(p) { return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2 }
  const tweens = []
  // Nhịp chung cho mọi chuyển cảnh của cuốn sổ: lật trang, mở bìa, các cú bay máy quay.
  // Các con số bên dưới là nhịp gốc; đổi PACE là đổi tốc độ toàn bộ một lượt, khỏi sửa từng chỗ.
  // 1 là nhịp gốc, lớn hơn 1 là chậm lại.
  const PACE = 1.45
  // Khi máy bật "giảm chuyển động": vẫn lật bìa, vẫn quay trang, chỉ gọn lại còn 55% thời lượng.
  // Bản cũ rút mọi tween xuống 1ms nên cuốn sổ nhảy phụp từ trạng thái này sang trạng thái kia,
  // không còn hiệu ứng nào. Lật bìa là phản hồi trực tiếp cho cú bấm của chính người xem và nằm gọn
  // trong khung hình đứng yên — thứ mà quy tắc này nhắm tới là máy quay đảo, và flyTo() vẫn bỏ qua.
  const REDUCED_PACE = .55
  const tween = (ms, fn) => new Promise(res => tweens.push({ t0: performance.now(), ms: ms * (reduce ? REDUCED_PACE : PACE), fn, res }))

  async function flipLeaf(leaf, to, ms = 900) {
    const from = leaf.t
    if (from === to) return
    await tween(ms, p => setLeaf(leaf, from + (to - from) * ease(p)))
  }
  async function flipCover(to, ms = 1300) {
    const from = coverT
    if (from === to) return
    await tween(ms, p => setCover(from + (to - from) * ease(p)))
  }
  async function flipStack(stack, to, fast) {
    if (!fast) {
      for (const leaf of stack) await flipLeaf(leaf, to, 900)
      return
    }
    // Khi khách xin xem thiệp trước, các trang lật thành một nhịp ngắn có độ so le.
    const stagger = reduce ? 0 : 34
    await Promise.all(stack.map((leaf, i) => new Promise(resolve => setTimeout(resolve, i * stagger))
      .then(() => flipLeaf(leaf, to, 260))))
  }

  function reveal(k) {
    const pg = pages[k]
    if (pg.shown) return
    pg.shown = true; drawMemory(pg.c, pg.ctx, k, true); pg.tex.needsUpdate = true
    // có hình thì dán lên trang sổ khi tải xong
    preload(k)
    Promise.resolve(photos[k]).then(img => { if (img) { photos[k] = img; if(pg.shown){drawMemory(pg.c, pg.ctx, k, true); pg.tex.needsUpdate = true} } })
  }
  let toastTimer
  function toast(text, invite = false) {
    const el = $('loa')
    el.textContent = text; el.hidden = false
    el.classList.toggle('tren-thiep', invite)
    el.classList.remove('bat'); void el.offsetWidth; el.classList.add('bat')
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true }, 2600)
  }

  // ---------- máy quay ----------
  const camPos = new THREE.Vector3(0, 14, 9), camLook = new THREE.Vector3()
  const wantPos = camPos.clone(), wantLook = new THREE.Vector3()
  // `inner` và `inside` là vết tích của bản "đi bộ ngay trong sổ" (src/so3d/world3d.js, nay ở attic/).
  // Phần đi dạo đã chuyển sang iframe /san-truong.html, nên `inner` luôn null và `inside` luôn false:
  // mọi nhánh `inside ? ... : ...` bên dưới chỉ chạy nhánh sau. Giữ lại vì các nhánh đó vô hại và việc
  // bỏ hẳn phải sửa cả ui() lẫn mấy handler đang chạy. Đừng viết thêm code mới dựa vào hai biến này.
  let focus = 'desk', inner = null, viewHalf = 0
  const offset = new THREE.Vector3()
  // Bám theo Nhơn nhưng dừng ở mép bản đồ, để màn hình không trống một nửa
  function follow() {
    const h = inner.heroPos(), e = inner.edgeZ
    wantLook.set(h.x, 0, e > viewHalf ? Math.max(-e + viewHalf, Math.min(e - viewHalf, h.z)) : 0)
  }
  function aim() {
    const aspect = innerWidth / innerHeight
    const narrow = aspect < 1.05
    const page = focus === 'left' || focus === 'right'
    const mobilePage = narrow && page
    const elev = THREE.MathUtils.degToRad(focus === 'desk' ? 58 : mobilePage ? 76 : focus === 'world' ? 38 : focus === 'dive' ? 84 : 66)
    let cx = 0, w = 6.6, h = 4.6
    if (focus === 'world') { w = narrow ? 3.6 : 6.6; h = 0 } // khoảng 12 ô trên điện thoại, 22 ô trên máy tính
    else if (focus === 'dive') { w = 0.5; h = 0; cx = W / 2 } // sát mặt trang phải
    else if (focus === 'desk') { w = narrow ? 6.5 : 9.5; h = 7.5; cx = narrow ? 0 : -1.6 }
    else if (focus === 'closed') { w = 3.6; h = 4.6 }
    else if (page) { w = mobilePage ? 3.05 : 3.5; h = mobilePage ? 4.1 : 4.4; cx = focus === 'left' ? -W / 2 : W / 2 }
    const ui = narrow ? 1.28 : 1.18 // chừa chỗ cho thanh nút
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), th = tv * aspect
    const dist = Math.max((w / 2) / th * (mobilePage ? 1 : ui), (h * Math.sin(elev) / 2) / tv * ui)
    // Màn đầu trên điện thoại: đẩy sổ lên nửa trên, chừa nửa dưới cho mảnh giấy viết tay
    wantLook.set(cx, 0, mobilePage ? 0.55 : page ? 0.22 : focus === 'desk' && narrow ? 2.2 : 0.3)
    if (focus === 'world') { viewHalf = dist * tv / Math.sin(elev) * (narrow ? 0.4 : 0.6); follow() } // chừa chỗ cho thanh nút dưới
    offset.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist)
    wantPos.copy(wantLook).add(offset)
  }
  // Mỗi cảnh có hai khung: toàn cuốn sổ để thấy trang lật, rồi tiến vào trang cần đọc.
  // Lưu đích thành bản sao để aim() vẫn có thể theo nhân vật ở cảnh bên trong.
  function shot(scale = 1) {
    const look = wantLook.clone()
    return { pos: look.clone().add(wantPos.clone().sub(look).multiplyScalar(scale)), look, scale }
  }
  let cameraFlight = null
  async function flyTo(target, ms, easing = ease) {
    if (reduce) { camPos.copy(target.pos); camLook.copy(target.look); return }
    const fromPos = camPos.clone(), fromLook = camLook.clone()
    cameraFlight = target
    try {
      await tween(ms, p => {
        const t = easing(p)
        camPos.copy(fromPos).lerp(target.pos, t)
        camLook.copy(fromLook).lerp(target.look, t)
      })
    } finally { cameraFlight = null }
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); aim()
    if (cameraFlight) {
      const target = shot(cameraFlight.scale)
      cameraFlight.pos.copy(target.pos); cameraFlight.look.copy(target.look)
    }
  }
  addEventListener('resize', resize); resize()
  camPos.copy(wantPos); if (!reduce) camPos.add(new THREE.Vector3(0, 4, 4))
  camLook.copy(wantLook)

  try{const context=JSON.parse(sessionStorage.getItem('iuh-map-context')||'null');ceremonyComplete=context?.returnPath?.split('#')[0]===location.pathname+location.search&&sessionStorage.getItem('iuh-map-ceremony-v1')==='done'}catch{}
  let last = performance.now()
  renderer.setAnimationLoop(now => {
    const real = Math.min(0.25, (now - last) / 1000), dt = Math.min(0.05, real); last = now
    if(mapOpen||document.hidden||$('tam').open)return
    for (let i = tweens.length - 1; i >= 0; i--) {
      // Cộng dồn theo `real` (đã chặn trần 0,25s mỗi khung) thay vì lấy hiệu đồng hồ thật: một cú
      // treo dài — như khung đầu nặng sau khi đóng thiệp — sẽ chỉ ăn mất 0,25s của hoạt ảnh thay vì
      // đẩy nó thẳng tới cuối. Máy chạy đều thì hai cách cho kết quả như nhau.
      const tw = tweens[i]
      tw.elapsed = (tw.elapsed ?? 0) + real * 1000
      const p = Math.min(1, tw.elapsed / tw.ms)
      tw.fn(p)
      if (p >= 1) { tweens.splice(i, 1); tw.res() }
    }
    if (!reduce) for (const l of loose) if (!l.taken) { // gió lay nhẹ
      l.m.position.y = l.home.y + Math.max(0, Math.sin(now / 900 + l.phase)) * 0.06
      l.m.rotation.x = -Math.PI / 2 + Math.sin(now / 1100 + l.phase) * 0.04
    }
    inner?.update(real, now) // đi bộ theo thời gian thật: máy chậm vẫn đi đều 5 ô/giây
    if (focus === 'world') { // đèn đi theo Nhơn, bản đồ dài hơn vùng sáng của đèn bàn nhiều
      follow(); wantPos.copy(wantLook).add(offset)
      lamp.target.position.copy(camLook); lamp.position.copy(camLook).add(lampOff)
    }
    if (petals.visible) dropPetals(dt, now)
    if (reduce) { camPos.copy(wantPos); camLook.copy(wantLook) }
    else if (!cameraFlight) {
      const k = 1 - Math.exp(-dt * 3.2)
      camPos.lerp(wantPos, k); camLook.lerp(wantLook, k)
    }
    camera.position.copy(camPos); camera.lookAt(camLook)
    // Sương mù đi cùng vị trí thực của máy quay, không biến cảnh thành màu nền giữa cú zoom.
    const distance = camPos.distanceTo(camLook)
    scene.fog.near = distance * 1.1; scene.fog.far = distance * 2.4
    renderer.render(scene, camera)
  })

  // cánh phượng rơi quanh sổ khi mở tới thiệp
  const petals = new THREE.Group(); petals.visible = false; scene.add(petals)
  const petalGeo = new THREE.CircleGeometry(0.09, 7); petalGeo.scale(1, 0.62, 1)
  const petalMats = ['#d6362a', '#e5533a', '#b8261f'].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide }))
  // Chỉ rơi quanh viền sổ và thấp, để không bao giờ đè lên chữ thiệp hay sát máy quay
  const spawn = (m, y) => {
    const side = Math.random() < 0.6
    const x = side ? (3.4 + Math.random() * 2.5) * (Math.random() < 0.5 ? -1 : 1) : (Math.random() - 0.5) * 7
    const z = side ? (Math.random() - 0.5) * 5 : (2.4 + Math.random() * 1.2) * (Math.random() < 0.3 ? -1 : 1)
    m.position.set(x, y, z)
  }
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(petalGeo, petalMats[i % 3])
    spawn(m, 0.3 + Math.random() * 2.7)
    m.userData = { v: 0.35 + Math.random() * 0.4, s: Math.random() * 6, spin: 0.6 + Math.random() * 1.6 }
    petals.add(m)
  }
  function dropPetals(dt, now) {
    for (const m of petals.children) {
      const u = m.userData
      m.position.y -= u.v * dt
      m.position.x += Math.sin(now / 700 + u.s) * 0.12 * dt
      m.rotation.set(now / 1000 * u.spin + u.s, now / 1300 * u.spin, u.s)
      if (m.position.y < 0.25) spawn(m, 2.6 + Math.random() * 0.6)
    }
  }

  // ---------- các bước ----------
  // 0 = sổ gập; 1 = trang mở đầu; 2..N+1 = các trang kỷ niệm; N+2 = thiệp
  const LAST = N + 2
  let step = 0, busy = false, inside = false
  let endingShown = false
  const spreadOf = s => (s <= 1 ? 0 : s === LAST ? N / 2 : Math.floor((s - 1) / 2))
  const sideOf = s => (s === 1 ? 'left' : s === LAST ? 'right' : (s - 1) % 2 ? 'right' : 'left')

  async function go(to, fast = false) {
    if (busy || inside || to < 0 || to > LAST || to === step) return
    busy = true
    $('goi-y').hidden = true
    if (step === 0 && to > 0) {
      const note = $('mo')
      note.classList.add('roi')
      if (reduce) note.hidden = true
      else setTimeout(() => { if (busy && step === 0) note.hidden = true }, 260)
    }
    try {
      if (to === 0) {
        focus = 'spread'; aim()
        const pullback = flyTo(shot(1.12), 420)
        for (const l of [...leaves].reverse()) await flipLeaf(l, 0, 380)
        await pullback
        focus = 'desk'; aim()
        await Promise.all([flipCover(0), flyTo(shot(), 1150)])
      } else {
        if (to === LAST && !fast && !endingShown) {
          endingShown = true
          await closingLetter(guest, { label: 'Lật trang cuối', extra: `Đủ ${N} trang rồi. Lật trang cuối nha, thiệp mời đang chờ {ban} ở đó.` })
        }
        focus = 'spread'; aim()
        const wide = shot(1.12)
        const opening = coverT < 1
        // Lùi máy quay khi mở bìa hoặc bắt đầu lật giấy, để thấy cả chuyển động của cuốn sổ.
        const pullback = flyTo(wide, opening ? (fast ? 440 : 950) : (fast ? 360 : 430))
        if (opening) await flipCover(1, fast ? 440 : 1300)
        const sp = spreadOf(to)
        await flipStack(leaves.filter(l => l.j < sp && l.t !== 1), 1, fast)
        await flipStack([...leaves].reverse().filter(l => l.j >= sp && l.t !== 0), 0, fast)
        await pullback
        focus = sideOf(to); aim()
        await flyTo(shot(), fast ? 650 : 700)
      }
      step = to
      if (to === LAST) setTimeout(() => toast('Vé vào lễ: 0 đồng, rẻ hơn chuyến xe ôm 100 nghìn', true), 900)
    } finally { busy = false; $('mo').classList.remove('roi'); ui() }
  }

  const touch = matchMedia('(pointer: coarse)').matches
  const allFound = () => pages.every(p => p.shown)
  // tách câu, giữ dấu ngoặc kép đóng đi liền câu: “Mấy bạn ở đâu vậy?” là một câu
  // Còn trang chưa nhặt thì đi tiếp nghĩa là nhảy (lại) vào sổ; trang đã nhặt vẫn lật lại bằng nút ‹
  const needDive = () => step >= 1 && step <= N + 1 && !allFound()
  function ui() {
    document.body.classList.toggle('trong-so', inside)
    const got = pages.filter(p => p.shown).length
    $('goi-y').hidden = !inside && step !== 1 && step !== 2
    $('goi-y').textContent = inside ? (allFound() ? 'Cửa hội trường mở rồi! Đi theo mũi tên lên hội trường' : touch ? 'Giữ nút mũi tên hoặc giữ ngón tay để đi, chạm vào người để hỏi đường' : 'Giữ phím mũi tên (hoặc W A S D) hay bấm mặt đất để đi, bấm vào người để hỏi đường')
      : step === 1 ? `Đọc xong thì ${touch ? 'chạm' : 'bấm'} vào sổ để nhảy vào trong`
      : touch ? 'Chạm vào sổ hoặc vuốt sang trái để đi tiếp' : 'Bấm vào sổ hoặc phím → để đi tiếp'
    petals.visible = step === LAST && !reduce && !inside
    $('mo').hidden = step !== 0
    $('duoi').hidden = !inside && (step === 0 || step === LAST)
    $('cuoi').hidden = inside || step !== LAST
    // Nhặt đủ 14 trang rồi thì needDive() tắt, nút "Vào lại sổ" biến mất và bấm vào cuốn sổ chỉ còn
    // lật trang — hết lối quay lại sân trường. Hai link này là cửa đó, chỉ mở sau khi đã dự lễ xong.
    const canExplore = ceremonyComplete && !inside
    $('vao-san').hidden = !canExplore
    $('vao-san-cuoi').hidden = !canExplore
    $('mo-map-3d').textContent = ceremonyComplete ? 'Vào lại sân trường' : 'Khám phá 14 trang ký ức'
    $('nut-lui').setAttribute('aria-label', inside ? 'Ra khỏi sổ' : 'Trang trước')
    $('phim').hidden = !inside || !touch
    $('nut-tiep').textContent = inside ? (allFound() ? 'Tới hội trường' : 'Đi tới trang tiếp theo') : step === N + 1 && allFound() ? 'Mở thiệp' : needDive() ? (got ? 'Vào lại sổ' : 'Nhảy vào sổ') : 'Lật tiếp'
    $('dem').textContent = inside || (got > 0 && step >= 1 && step <= N + 1) ? `Đã nhặt ${got}/${N} trang`
      : step === LAST ? 'Thiệp mời' : step === 0 ? coverDate : ''
  }
  ui()

  const veil = $('loe')
  const fade = on => new Promise(res => { veil.classList.toggle('bat', on); setTimeout(res, reduce ? 0 : 380 * PACE) })
  const mapLayer=$('book-map-layer'),mapFrame=$('book-map-frame'),mapLoading=$('book-map-loading')
  function syncMapPages(count){
    for(let k=0;k<N;k++){
      const pg=pages[k],shown=k<count
      if(shown&&!pg.shown)reveal(k)
      else if(!shown&&pg.shown){pg.shown=false;drawMemory(pg.c,pg.ctx,k,false);pg.tex.needsUpdate=true}
      loose[k].taken=shown;loose[k].m.visible=!shown
    }
    ui()
  }
  try{
    const context=JSON.parse(sessionStorage.getItem('iuh-map-context')||'null')
    const saved=Number.parseInt(sessionStorage.getItem('iuh-map-journey-v1'),10)
    if(context?.returnPath?.split('#')[0]===location.pathname+location.search&&Number.isInteger(saved)&&saved>=0&&saved<=N)syncMapPages(saved)
  }catch{}
  async function returnFromMap(openInvite=false){
    if(!mapOpen)return
    ceremonyAudio.stop()
    mapOpen=false;mapLayer.hidden=true;mapLayer.classList.remove('ready');mapFrame.src='about:blank'
    focus=sideOf(step);aim();camPos.copy(wantPos);camLook.copy(wantLook);ui()
    if(ceremonyComplete&&allFound()){
      await go(LAST,true)
    }else $('nut-tiep').focus({preventScroll:true})
    if(openInvite||!ceremonyComplete)openSheet('#thiep-anh')
  }
  $('book-map-cancel').addEventListener('click',()=>returnFromMap())
  addEventListener('message',event=>{
    if(!mapOpen||event.origin!==location.origin||event.source!==mapFrame.contentWindow||!event.data||typeof event.data!=='object')return
    if(event.data.type==='iuh-map-ready'){mapLayer.classList.add('ready');mapLoading.hidden=true;mapFrame.focus()}
    else if(event.data.type==='iuh-map-error')$('book-map-message').textContent='Chưa mở được cảnh này. Bạn quay lại rồi thử lần nữa nhé.'
    else if(event.data.type==='iuh-journey-progress'&&Number.isInteger(event.data.index)&&event.data.index>=0&&event.data.index<=N){
      const previous=pages.filter(page=>page.shown).length
      syncMapPages(event.data.index)
      if(event.data.index>previous)visit.record('page',{page:event.data.index})
    }
    else if(event.data.type==='iuh-ceremony-complete'){ceremonyComplete=true;visit.record('ceremony')}
    else if(event.data.type==='iuh-ceremony-audio'){
      const {action,name,requestId}=event.data
      if(action==='start'&&typeof name==='string'&&name.trim()&&typeof requestId==='string'&&requestId.length<=80){
        const source=event.source
        ceremonyAudio.start(name.trim().slice(0,80)).then(playback=>{
          if(mapOpen&&mapFrame.contentWindow===source)source.postMessage({type:'iuh-ceremony-audio-started',requestId,playback},location.origin)
        })
      }
      else if(action==='celebrate'&&typeof name==='string'&&name.trim())ceremonyAudio.celebrate(name.trim().slice(0,80))
      else if(['prepare','stop','toggle'].includes(action))ceremonyAudio[action]()
      publishCeremonySound()
    }
    else if(event.data.type==='iuh-open-memory-book')beginBookJourney()
    else if(event.data.type==='iuh-return-to-book')returnFromMap(event.data.openInvite===true)
  })
  // Nhảy vào sổ: camera lao xuống trang phải, loá màu giấy, mở ra cả sân trường bên trong
  function launchMap(mode='ceremony'){
    if(mapOpen)return
    if(mode==='explore'&&!ceremonyComplete)mode='ceremony'
    if(mode==='ceremony')ceremonyAudio.prepare()
    else ceremonyAudio.stop()
    visit.screen(mode==='ceremony'?'e4':'map')
    $('tam').close();rememberMapContext()
    mapLayer.hidden=false;mapLayer.classList.remove('ready');mapLoading.hidden=false
    $('book-map-message').textContent=mode==='ceremony'?'Đang đưa bạn đến hội trường E4…':'Đang mở sân trường và những trang ký ức…'
    $('book-map-cancel').textContent=mode==='ceremony'?'Về thiệp mời':'Về cuốn sổ'
    mapOpen=true;mapFrame.src=`/san-truong.html?trong-so=1&bat-dau=${mode}`
  }
  // "Mở cuốn sổ ký ức" sau lễ: đưa khách về đúng cảnh cuốn sổ nằm trên bàn, có tấm thiệp "Gửi bạn,"
  // và ba lối đi. Bản cũ ẩn luôn tấm thiệp, lật bìa rồi lao thẳng trở lại bản đồ, nên không ai kịp
  // thấy cuốn sổ. Muốn vào hành trình thì bấm "Khám phá 14 trang ký ức" ngay trên màn này.
  let introDone = false
  // Hạ máy quay từ trên cao xuống mặt bàn. Giảm chuyển động thì đặt thẳng vào vị trí cuối:
  // đây là máy quay đảo, chính là thứ quy tắc đó muốn tránh.
  async function descendToDesk(){
    const target = shot()
    if (reduce) { camPos.copy(target.pos); camLook.copy(target.look); return }
    // Lùi ra xa gấp đôi dọc theo chính trục máy quay rồi tiến vào: như vậy cuốn sổ to dần lên trong
    // khung, tức là zoom thật. Bản trước chỉ nhấc máy quay lên cao rồi hạ xuống nên khoảng cách
    // gần như không đổi, nhìn ra "hạ xuống" chứ không ra "tiến lại gần".
    // Cộng thêm chiều cao để cú vào vẫn chếch từ trên xuống.
    camPos.copy(shot(2.05).pos); camPos.y += 4.5
    camLook.copy(target.look)
    camera.position.copy(camPos); camera.lookAt(camLook)
    // Khung hình đầu sau khi đóng thiệp rất nặng (biên dịch shader, nạp texture) và có thể treo hơn
    // một giây. Tween tính theo đồng hồ thật, nên nếu bắt đầu ngay thì lúc luồng chạy lại nó đã "hết
    // giờ" và nhảy thẳng tới cuối — nhìn ra như không có cú zoom nào. Chờ vẽ xong vài khung ở tư thế
    // xuất phát rồi mới bay.
    for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r))
    // Dùng đường cong mềm hai đầu (ease mặc định của flyTo) chứ không phải ease-out: ease-out bật
    // rất nhanh ngay từ khung đầu rồi hãm lại, nên gần hết quãng đường trôi qua trong khoảng 30%
    // thời gian — nhìn ra giật chứ không ra trôi. 3,2 giây cũng cho máy yếu đủ khung để vẽ mượt.
    // Cú mở sổ chỉ chạy một lần trong cả lượt xem nên để chậm hẳn; lật trang thì lặp 14 lần,
    // chậm quá sẽ mệt, nên chỉ theo PACE. 3100 × PACE ≈ 4,5 giây.
    await flyTo(target, 3100)
  }

  async function beginBookJourney(){
    if(storyTransition)return
    ceremonyAudio.stop()
    visit.screen('book')
    storyTransition=true;busy=true
    $('tam').close();mapOpen=false;mapLayer.hidden=true;mapLayer.classList.remove('ready');mapFrame.src='about:blank'
    try{
      step=0;focus='desk';aim()
      await descendToDesk()
    }finally{busy=false;storyTransition=false;introDone=true;ui()}
  }
  async function dive() {
    if (busy || inside) return
    busy = true
    $('goi-y').hidden = true
    try {
      if (coverT < 1) { focus = 'spread'; aim(); await flipCover(1) }
      focus = 'dive'; aim()
      const approach = flyTo(shot(), 940, p => p * p * p)
      await new Promise(r => setTimeout(r, reduce ? 0 : 560 * PACE))
      await Promise.all([approach, fade(true)])
      launchMap('explore')
      await fade(false)
    } finally { busy = false }
  }

  // Ra khỏi sổ, giữ chỗ Nhơn đang đứng để vào lại đi tiếp
  async function surface() {
    if (!inside || busy) return
    busy = true
    $('goi-y').hidden = true
    try {
      inner.pause(true); inner.hold(null); inner.holdAt(null); held.length = 0
      focus = 'world'; aim()
      await Promise.all([fade(true), flyTo(shot(1.28), 470)])
      inner.leave(); inside = false; $('huong').hidden = true
      inner.pause(false)
      lamp.position.copy(lampHome); lamp.target.position.copy(lampAim)
      book.visible = desk.visible = true
      for (const l of loose) l.m.visible = !l.taken
      scene.background.set('#1c1815'); scene.fog.color.set('#1c1815')
      focus = 'dive'; aim(); camPos.copy(wantPos); camLook.copy(wantLook)
      focus = sideOf(step); aim()
      ui()
      await Promise.all([fade(false), flyTo(shot(), 950)])
    } finally { busy = false }
  }

  const next = () => (inside ? inner.help() : needDive() ? dive() : go(step + 1))
  const prev = () => (inside ? surface() : go(step - 1))

  $('nut-mo').onclick = ()=>launchMap('ceremony')
  $('du-le').onclick=()=>launchMap('ceremony')
  $('du-le-label').textContent='Vào hội trường E4';$('du-le').disabled=false
  $('hero-attend').disabled=false
  // Trước đây sau lễ link này gọi beginBookJourney(), tức là hạ máy quay xuống bàn rồi đứng im —
  // đúng chỗ khách đang đứng sẵn, nên bấm như không có gì xảy ra. Giờ nó mở thẳng sân trường.
  const exploreCampus = event => { event.preventDefault(); launchMap('explore') }
  $('mo-map-3d').addEventListener('click',event=>{event.preventDefault();launchMap(ceremonyComplete?'explore':'ceremony')})
  $('vao-san').onclick = exploreCampus
  $('vao-san-cuoi').onclick = exploreCampus
  $('nut-tiep').onclick = next
  $('nut-lui').onclick = prev
  for (const id of ['bo-qua', 'toi-thiep']) $(id).onclick = e => { e.preventDefault(); openSheet('#thiep-anh') }
  $('doc-lai').onclick = e => { e.preventDefault(); go(0) }
  $('nut-mo').textContent = 'Vào hội trường E4'
  $('nut-mo').disabled = false

  // chạm vào cảnh = lật tiếp, vuốt trái/phải = tới/lui
  let down = null, holdTimer = 0, holding = false
  cv.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY }
    // trong sổ: giữ ngón tay quá 250ms thì Nhơn đi theo ngón tay
    if (inside) holdTimer = setTimeout(() => { if (!busy) { holding = true; inner.holdAt(down, camera) } }, 250)
  })
  cv.addEventListener('pointermove', e => { if (holding) inner.holdAt({ x: e.clientX, y: e.clientY }, camera) })
  const release = () => { clearTimeout(holdTimer); if (holding) { holding = false; inner.holdAt(null) } }
  cv.addEventListener('pointercancel', () => { release(); down = null })
  cv.addEventListener('pointerup', e => {
    if (!down) return
    const dx = e.clientX - down.x, dy = e.clientY - down.y, held = holding; down = null
    release()
    if (inside) { if (!held && Math.hypot(dx, dy) < 10 && !busy) inner.tap(e.clientX, e.clientY, camera); return }
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? next() : prev()
    if (Math.hypot(dx, dy) >= 10) return
    step < LAST ? next() : openSheet('#thiep-anh')
  })
  // Phím đi: mũi tên hoặc WASD, giữ là đi liên tục, buông là dừng. Đang đứng trên nút cũng phải ăn.
  const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' }
  const held = []
  const holdKey = () => inner?.hold(held[held.length - 1] ?? null)
  addEventListener('keyup', e => { const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; const i = held.indexOf(d); if (i >= 0) { held.splice(i, 1); holdKey() } })
  addEventListener('blur', () => { held.length = 0; holdKey() })
  addEventListener('keydown', e => {
    if (mapOpen) return
    if (document.querySelector('dialog[open]')) return
    if (inside) {
      const d = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]
      if (d) { e.preventDefault(); if (!held.includes(d)) { held.push(d); holdKey() } }
      if (e.key === 'Escape') surface()
      return
    }
    if (e.target.closest?.('a, button')) return
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (step < LAST) next() }
    if (e.key === 'ArrowLeft') prev()
  })

  focus = 'desk'; aim()

  // Mở cuốn sổ ra: máy quay hạ từ trên cao xuống mặt bàn. Chạy đúng một lần, vào lúc khách đóng
  // tấm thiệp để lộ cuốn sổ — lúc tải trang thiệp đang che kín nên chạy ở đó thì không ai thấy.
  // Giảm chuyển động thì bỏ hẳn: đây là máy quay đảo, chính là thứ quy tắc đó muốn tránh.
  async function introDescend() {
    if (introDone || reduce || busy || inside || step !== 0) return
    introDone = true
    await descendToDesk()
  }
  $('tam').addEventListener('close', introDescend)

  window.__so = { go, next, get step() { return step }, get busy() { return busy }, get inside() { return inside },
    get camY(){return +camPos.y.toFixed(2)}, get camDist(){return +camPos.distanceTo(camLook).toFixed(2)}, get introDone(){return introDone}, openBook: () => beginBookJourney(),
    targets: () => inner?.targets(camera), hero: () => inner?.heroPos().toArray() } // cho kịch bản kiểm thử
  try{if(sessionStorage.getItem('iuh-book-entry-v1')==='pending'&&ceremonyComplete){sessionStorage.removeItem('iuh-book-entry-v1');beginBookJourney()}}catch{}
}

main()
