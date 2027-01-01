// Sinh trang riêng cho từng khách từ dist/index.html. Chạy sau vite build, từ thư mục gốc dự án.
import { randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fullName } from '../src/ui/guest.js'

const DIST = 'dist'
const GUEST_DIR = join(DIST, 'm')
const INDEX = join(DIST, 'index.html')
const GUESTS = 'private/guests.json'
const LINKS = 'private/links.csv'
const STORY = 'src/content/story.js'
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567'
const TOKEN = /^[a-z2-7]{10}$/
const IMAGE = /\.(webp|jpe?g|png|gif|avif)$/i
const SAFE_PHOTO = /^[\p{L}\p{N}][\p{L}\p{N}\p{M}._ -]*$/u
const TEXT_FIELDS = ['call', 'self', 'group', 'letter', 'letterSpot', 'note']
const ELDERS = ['thầy', 'cô', 'ba', 'bố', 'mẹ', 'má']
const MAX_PHOTO_BYTES = 500_000

const warn = msg => console.warn(`build-guests: CẢNH BÁO: ${msg}`)
const fatal = msg => {
  console.error(`build-guests: LỖI: ${msg}`)
  process.exit(1)
}

function writeAtomic(file, data, mode) {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, data, { mode })
  renameSync(tmp, file)
}

// 256 chia hết cho 32 nên & 31 không lệch phân phối.
const newToken = () => Array.from(randomBytes(10), b => ALPHABET[b & 31]).join('')

const escapeAttr = value =>
  value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

// Thoát < nên không đóng được </script> hay mở <!--. U+2028/2029 hợp lệ trong JSON nhưng phá JS cũ.
const jsonForScript = value =>
  JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, c => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)

// Dùng callback ở mọi replace: tên khách chứa $& không bị hiểu là mẫu thay thế.
function setMeta(html, attr, key, value) {
  const tag = `<meta ${attr}="${key}" content="${escapeAttr(value)}">`
  const wanted = new RegExp(`\\s${attr}\\s*=\\s*["']?${key}["']?[\\s/>]`, 'i')
  let found = false
  const next = html.replace(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi, m => {
    if (!wanted.test(m)) return m
    if (found) return ''
    found = true
    return tag
  })
  return found ? next : next.replace(/<\/head>/i, () => `${tag}\n</head>`)
}

function siteUrl() {
  const raw = process.env.SITE_URL?.trim()
  if (!raw) {
    warn('thiếu SITE_URL, og:image không phải URL tuyệt đối nên Zalo/Messenger sẽ không hiện ảnh')
    return null
  }
  let url
  try {
    url = new URL(raw)
  } catch {
    fatal(`SITE_URL không phải URL: ${raw}`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') fatal(`SITE_URL phải là http(s): ${raw}`)
  return url.href.replace(/\/+$/, '')
}

function validate(list) {
  if (!Array.isArray(list)) fatal(`${GUESTS} phải là một mảng`)
  const ids = new Set()
  const tokens = new Set()
  for (const [i, g] of list.entries()) {
    const at = `khách thứ ${i + 1}`
    if (g === null || typeof g !== 'object') fatal(`${at} không phải object`)
    // id là tên thư mục ảnh, phải chặn traversal như tên ảnh.
    if (typeof g.id !== 'string' || !/^[\w-]+$/.test(g.id)) fatal(`${at}: id phải gồm chữ, số, _ hoặc -`)
    if (ids.has(g.id)) fatal(`id trùng: ${g.id}`)
    ids.add(g.id)
    if (typeof g.name !== 'string' || !g.name.trim()) fatal(`${g.id}: thiếu name`)
    if (g.token !== undefined) {
      if (typeof g.token !== 'string' || !TOKEN.test(g.token)) fatal(`${g.id}: token sai định dạng`)
      if (tokens.has(g.token)) fatal(`token trùng: ${g.token}`)
      tokens.add(g.token)
    }
    for (const f of TEXT_FIELDS) if (g[f] !== undefined && typeof g[f] !== 'string') fatal(`${g.id}: ${f} phải là chuỗi`)
    if (g.fastInvite !== undefined && typeof g.fastInvite !== 'boolean') fatal(`${g.id}: fastInvite phải là true/false`)
    if (ELDERS.includes(g.call?.normalize('NFC').trim().toLowerCase()) && (!g.group || g.group === 'friend')) {
      warn(`${g.id}: gọi là "${g.call}" mà group chưa đặt, bìa sẽ gọi tên trống không. Đặt group là "teacher" hoặc "family"`)
    }
    if (g.npc !== undefined && !(Array.isArray(g.npc?.lines) && g.npc.lines.every(l => typeof l === 'string'))) {
      fatal(`${g.id}: npc.lines phải là mảng chuỗi`)
    }
    for (const f of ['spot', 'sprite']) if (g.npc?.[f] !== undefined && typeof g.npc[f] !== 'string') fatal(`${g.id}: npc.${f} phải là chuỗi`)
    if (g.photos !== undefined && !Array.isArray(g.photos)) fatal(`${g.id}: photos phải là mảng`)
    for (const p of g.photos ?? []) {
      if (typeof p !== 'string' || !SAFE_PHOTO.test(p) || !IMAGE.test(p)) fatal(`${g.id}: tên ảnh không hợp lệ: ${String(p)}`)
    }
  }
  return list
}

function loadGuests() {
  if (!existsSync(GUESTS)) {
    console.log(`build-guests: chưa có ${GUESTS}, chỉ có trang vãng lai. Xem mẫu ở private/guests.example.json`)
    return []
  }
  let list
  try {
    list = JSON.parse(readFileSync(GUESTS, 'utf8'))
  } catch (e) {
    fatal(`${GUESTS} không phải JSON hợp lệ: ${e.message}`)
  }
  validate(list)

  const missing = list.filter(g => !g.token)
  if (missing.length) {
    const used = new Set(list.map(g => g.token))
    for (const g of missing) {
      do g.token = newToken()
      while (used.has(g.token))
      used.add(g.token)
    }
    // Ghi token trước khi sinh trang: chết giữa chừng cũng không mất link đã cấp.
    writeAtomic(GUESTS, `${JSON.stringify(list, null, 2)}\n`, statSync(GUESTS).mode)
  }
  return list
}

// Chỉ copy file ảnh thường: index.html lạc vào sẽ đè trang khách, symlink có thể trỏ ra ngoài private/.
function copyPhotos(g, outDir) {
  const from = join('private/photos', g.id)
  const copied = new Set()
  if (existsSync(from)) {
    for (const e of readdirSync(from, { withFileTypes: true })) {
      if (!e.isFile() || e.name.startsWith('.') || !IMAGE.test(e.name)) continue
      copyFileSync(join(from, e.name), join(outDir, e.name))
      copied.add(e.name)
      if (statSync(join(from, e.name)).size > MAX_PHOTO_BYTES) warn(`${g.id}: ${e.name} nặng hơn 500 KB, nên nén xuống rộng 1200px`)
    }
  }
  const photos = (g.photos ?? []).filter(p => copied.has(p))
  for (const p of g.photos ?? []) if (!copied.has(p)) warn(`${g.id}: không thấy ảnh ${join(from, p)}`)
  return photos
}

// Chỉ field UI cần. Không có id, field khách tự thêm vào guests.json không bao giờ lọt ra trang.
function payload(g, photos) {
  return {
    token: g.token,
    name: g.name.normalize('NFC').trim(),
    call: g.call || 'bạn',
    self: g.self || 'mình',
    group: g.group || 'friend',
    letter: g.letter,
    letterSpot: g.letterSpot,
    npc: g.npc && { spot: g.npc.spot, lines: g.npc.lines, sprite: g.npc.sprite || 'npc-khach' },
    photos: photos.map(p => `/m/${g.token}/${encodeURIComponent(p)}`),
    note: g.note,
    fastInvite: g.fastInvite === true,
  }
}

function guestPage(template, guest, site) {
  const title = `Thiệp mời ${fullName(guest)}`
  let html = setMeta(template, 'property', 'og:title', title)
  html = setMeta(html, 'property', 'og:description', 'Lễ tốt nghiệp Thứ Tư, 25/11/2026. Mở sổ để xem thiệp và đi dạo một vòng trong trường.')
  html = setMeta(html, 'name', 'robots', 'noindex')
  if (site) html = setMeta(html, 'property', 'og:url', `${site}/m/${guest.token}/`)
  return html.replace(/<\/head>/i, () => `<script type="application/json" id="guest-data">${jsonForScript(guest)}</script>\n</head>`)
}

function writeLinks(guests, site) {
  const cell = value => `"${value.replaceAll('"', '""')}"`
  const rows = guests.map(g => `${cell(g.name)},${cell(`${site ?? ''}/m/${g.token}/`)}`)
  // BOM để Excel đọc đúng tiếng Việt.
  writeAtomic(LINKS, `﻿ten,link\n${rows.join('\n')}\n`, 0o600)
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name)
    if (e.isDirectory()) yield* walk(path)
    else yield path
  }
}

const nameIn = name => {
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Tên dạng ASCII như "An" trùng biến đã minify trong Phaser, chỉ tính khi đứng riêng trong dấu nháy.
  return /^[A-Za-z_$][\w$]*$/.test(name)
    ? new RegExp(`["'\`]${safe}["'\`]`)
    : new RegExp(`(?<![\\p{L}\\p{N}_$])${safe}(?![\\p{L}\\p{N}_$])`, 'u')
}

function storyText() {
  return existsSync(STORY) ? readFileSync(STORY, 'utf8').normalize('NFC') : ''
}

function checkDist(guests, story) {
  const problems = []
  const files = [...walk(DIST)]
  if (existsSync(join(DIST, 'private')) || files.some(f => /(^|[\\/])(guests(\.example)?\.json|links\.csv)$/.test(f))) {
    problems.push('dist chứa dữ liệu của private/')
  }
  const shared = files.filter(f => !f.startsWith(GUEST_DIR + sep) && /\.(m?js|map|html|css|json|txt|csv|svg)$/.test(f))
  for (const f of shared) {
    const text = readFileSync(f, 'utf8').normalize('NFC')
    for (const g of guests) {
      const name = g.name.normalize('NFC').trim()
      if (text.includes(g.token)) problems.push(`${f} chứa token của ${g.id}`)
      if (!nameIn(name).test(text)) continue
      // Tên trùng một chữ trong story.js là nội dung công khai, không phải danh sách khách bị lộ.
      if (story.includes(name)) warn(`${f} có chữ "${name}" trùng tên khách ${g.id}, chữ này cũng có trong story.js`)
      else problems.push(`${f} chứa tên khách ${g.id}`)
    }
  }
  if (problems.length) fatal(problems.join('\n  '))
}

if (!existsSync(INDEX)) fatal(`thiếu ${INDEX}, chạy vite build trước`)
let template = readFileSync(INDEX, 'utf8')
if (!/<\/head>/i.test(template)) fatal(`${INDEX} không có </head>`)

const site = siteUrl()
if (site) {
  template = setMeta(template, 'property', 'og:image', `${site}/og.png`)
  writeFileSync(INDEX, template)
}

const guests = loadGuests()
rmSync(GUEST_DIR, { recursive: true, force: true }) // khách đã xoá khỏi danh sách thì link phải chết
for (const g of guests) {
  const outDir = join(GUEST_DIR, g.token)
  mkdirSync(outDir, { recursive: true })
  const photos = copyPhotos(g, outDir)
  writeFileSync(join(outDir, 'index.html'), guestPage(template, payload(g, photos), site))
}
if (guests.length) {
  writeLinks(guests, site)
  console.log(`build-guests: đã sinh ${guests.length} trang khách, link ở ${LINKS}`)
}

const story = storyText()
const samples = story.split('[MẪU]').length - 1
if (samples) warn(`${STORY} còn ${samples} chỗ [MẪU], chưa được deploy`)

checkDist(guests, story)
