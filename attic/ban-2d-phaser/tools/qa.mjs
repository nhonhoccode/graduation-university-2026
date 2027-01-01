// QA chạy thật trên bản build qua `wrangler pages dev` (D1 local), phần đi nhanh chạy trên vite dev vì chỉ ở đó có window.__game.
// Chạy: node tools/qa.mjs [s1 s2 ...]. Tự build, tự bật và tắt server, ảnh vào docs/qa/qa-*.png.
// private/guests.json chỉ tạo khi chưa có, và tự xoá khi xong. Đã có thì dùng nguyên, cần 1 khách có thư và 1 khách fastInvite.
import { execFileSync, spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { launch } from './browser.mjs'
import { fill } from '../src/content/fill.js'
import { ending, site, zones } from '../src/content/story.js'
import { findPath, pathBeside } from '../src/game/path.js'
import world from '../src/game/world.js'

const ROOT = new URL('..', import.meta.url).pathname
const SHOTS = join(ROOT, 'docs/qa')
const GUESTS = join(ROOT, 'private/guests.json')
const LINKS = join(ROOT, 'private/links.csv')
const PHOTOS = join(ROOT, 'private/photos')
const API_PORT = 8799
const DEV_PORT = 5199
const BASE = `http://127.0.0.1:${API_PORT}`
const DEV = `http://127.0.0.1:${DEV_PORT}`
const wrangler = join(ROOT, 'node_modules/.bin/wrangler')
const vite = join(ROOT, 'node_modules/.bin/vite')
const PHONE = { name: '390x800', width: 390, height: 800, touch: true }
const DESK = { name: '1440x900', width: 1440, height: 900, touch: false }
const LANDSCAPE = { name: '844x390', width: 844, height: 390, touch: true }
const SMALL = { name: '320x520', width: 320, height: 520, touch: true }
const SAMPLE_GUESTS = [
  {
    id: 'qa-huong', name: 'Quỳnh Hương Zê', call: 'bạn', self: 'mình', group: 'friend',
    letter: 'Đoạn thư QA thứ nhất.\n\nĐoạn thư QA thứ hai.', letterSpot: 'ghe-da',
    npc: { spot: 'ghe-da', lines: ['Câu thoại riêng QA'] }, note: 'Dòng nhắn riêng QA', photos: ['qa-1.png'],
  },
  { id: 'qa-co-lan', name: 'Lan Xuyến Zê', call: 'cô', self: 'em', group: 'teacher', note: 'Em mời cô tới dự', fastInvite: true },
  { id: 'qa-tiem', name: 'Công Tằng Tôn Nữ Phương Thảo Zê', letter: 'Thư </script><img src=x onerror="window.__xss=1"> hết.', letterSpot: 'sai-ten' },
]

const wait = ms => new Promise(r => setTimeout(r, ms))
const only = process.argv.slice(2)
const results = []
const memories = zones.flatMap(z => z.memories)
const metrics = {}
let tmp, guests, friend, teacher, tricky
const procs = []

// ------------------------------------------------------------------ server
const run = (cmd, args, env) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })

function serve(cmd, args) {
  const child = spawn(cmd, args, { cwd: ROOT, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', BROWSER: 'none' } })
  child.log = ''
  child.stdout.on('data', d => { child.log += d })
  child.stderr.on('data', d => { child.log += d })
  procs.push(child)
  return child
}

async function waitHttp(url, child) {
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null) throw new Error(`server chết:\n${child.log}`)
    try {
      await fetch(url)
      return
    } catch {
      await wait(250)
    }
  }
  throw new Error(`hết giờ chờ ${url}:\n${child.log}`)
}

function stopServers() {
  for (const child of procs) {
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {}
  }
}

function cleanup(createdGuests) {
  stopServers()
  if (createdGuests) {
    rmSync(GUESTS, { force: true })
    rmSync(LINKS, { force: true })
    rmSync(join(PHOTOS, 'qa-huong'), { recursive: true, force: true })
    try {
      rmdirSync(PHOTOS) // chỉ xoá được khi rỗng, ảnh thật của chủ dự án không bị đụng
    } catch {}
    rmSync(join(ROOT, 'dist/m'), { recursive: true, force: true }) // không để khách giả lọt vào dist
  }
  if (tmp) rmSync(tmp, { recursive: true, force: true })
  // Bản QA mang SITE_URL giả trong og:image, không được để lại cho người deploy thẳng dist.
  try {
    run('npm', ['run', 'build'])
  } catch (err) {
    console.error(`build dọn dẹp lỗi, dist còn SITE_URL giả: ${err.message}`)
  }
}

const d1Args = () => ['d1', 'execute', 'duanbimat', '--local', `--persist-to=${tmp}/state`, '--json']
const d1 = sql => JSON.parse(run(wrangler, [...d1Args(), `--command=${sql}`]))[0].results

// ------------------------------------------------------------------ mô hình map và camera, trùng với game để chạm thật trên bản build không có hook
const T = world.tileSize
const npcTiles = new Set([...zones.flatMap(z => z.npcs), ending.gate].map(n => world.spots[n.spot]).map(s => s.y * world.width + s.x))
const baseGrid = { width: world.width, height: world.height, blocked: (x, y) => world.solid(x, y) || npcTiles.has(y * world.width + x) }
const same = (a, b) => a?.x === b?.x && a?.y === b?.y
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi)

function camera(view, hero) {
  const zoom = clamp(Math.floor(Math.min(view.width, view.height) / 120), 2, 4)
  const w = Math.ceil(view.width / zoom), h = Math.ceil(view.height / zoom)
  const mapW = world.width * T, mapH = world.height * T
  const x0 = Math.min(0, Math.floor((mapW - w) / 2)), y0 = Math.min(0, Math.floor((mapH - h) / 2))
  return {
    zoom,
    x: clamp((hero.x + 0.5) * T - w / 2, x0, x0 + Math.max(mapW, w) - w),
    y: clamp((hero.y + 1) * T - h / 2, y0, y0 + Math.max(mapH, h) - h),
  }
}

const toScreen = (view, hero, tile, cam = camera(view, hero)) => ({ x: ((tile.x + 0.5) * T - cam.x) * cam.zoom, y: ((tile.y + 0.5) * T - cam.y) * cam.zoom })
const inSafeArea = (view, p) => p.x > 24 && p.x < view.width - 24 && p.y > 112 && p.y < view.height - 24
// Chạm ô này sẽ trúng người vì hộp chạm NPC cao hơn ô đứng.
const hitsNpc = t => [...npcTiles].some(at => t.x === at % world.width && [0, 1].includes(Math.floor(at / world.width) - t.y))

// ------------------------------------------------------------------ trình duyệt
const initScript = () => {
  window.__saved = {}
  window.__anim = 0
  window.__flash = 0
  const set = Storage.prototype.setItem
  Storage.prototype.setItem = function (k, v) {
    window.__saved[k] = v
    if (window.__breakStorage) throw new DOMException('hết chỗ', 'QuotaExceededError')
    return set.call(this, k, v)
  }
  document.addEventListener('animationstart', () => window.__anim++, true)
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('flash')) window.__flash++
  }).observe(document, { childList: true, subtree: true })
}

const breakStorageThrow = () => {
  window.__breakStorage = true
  const fail = () => { throw new DOMException('bị chặn', 'SecurityError') }
  Storage.prototype.getItem = fail
  Storage.prototype.removeItem = fail
}
const breakStorageGetter = () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bị chặn', 'SecurityError') } })
const breakWebgl = () => {
  const get = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/.test(type) ? null : get.call(this, type, ...rest)
  }
}
// Phép thử trong main.js qua được, nhưng Phaser xin context thì hỏng: gặp ở máy có GPU trong danh sách đen.
const breakWebglLater = () => {
  const get = HTMLCanvasElement.prototype.getContext
  let calls = 0
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    return /webgl/.test(type) && ++calls > 1 ? null : get.call(this, type, ...rest)
  }
}

class Checks {
  constructor() {
    this.fails = []
    this.notes = []
  }
  ok(cond, label) {
    if (!cond) this.fails.push(label)
    return cond
  }
  eq(actual, want, label) {
    return this.ok(actual === want, `${label}: thực tế ${JSON.stringify(actual)}, mong đợi ${JSON.stringify(want)}`)
  }
  note(text) {
    this.notes.push(text)
  }
}

async function openPage(browser, view, { init = [], reducedMotion, allow = [] } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    hasTouch: view.touch,
    isMobile: view.touch,
    deviceScaleFactor: view.scale ?? 1,
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
  })
  await ctx.addInitScript(initScript)
  for (const script of init) await ctx.addInitScript(script)
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  const log = { errors: [], requests: [], bytes: [] }
  // Lỗi cố ý gây ra ở s6, s8: in hết ra cuối bản báo cáo để người đọc tự thấy đã bỏ qua những gì.
  const allowed = text => {
    const hit = allow.some(re => re.test(text))
    if (hit) expectedErrors.add(text.slice(0, 120))
    return hit
  }
  page.on('console', m => {
    if (m.type() === 'error' && !allowed(m.text())) log.errors.push(`console: ${m.text()} @${m.location().url}`)
  })
  page.on('pageerror', e => {
    if (!allowed(e.message)) log.errors.push(`uncaught: ${e.message}`)
  })
  page.on('request', r => log.requests.push(r.url()))
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Network.enable')
  const urls = new Map()
  cdp.on('Network.responseReceived', e => urls.set(e.requestId, e.response.url))
  cdp.on('Network.loadingFinished', e => {
    if (/^http/.test(urls.get(e.requestId) ?? '') && e.encodedDataLength) log.bytes.push({ url: urls.get(e.requestId), size: e.encodedDataLength })
  })
  return { page, log, ctx, view }
}

// Chờ hết animation vào 120ms của hộp thoại, trang sổ, kẻo ảnh chụp đúng lúc còn mờ.
const shot = async (page, name, full = false) => {
  await wait(200)
  await page.screenshot({ path: join(SHOTS, `qa-${name}.png`), fullPage: full })
}
const phaserRequested = log => log.requests.some(u => /\/assets\/game-|phaser/i.test(u))
const act = (view, locator) => (view.touch ? locator.tap() : locator.click())
const button = (page, name) => page.getByRole('button', { name, exact: true })
const link = (page, name) => page.locator('a:visible', { hasText: name })
const progressKey = token => `tien-do:${token ?? 'vang-lai'}`

function tapXY(page, view, { x, y }) {
  return view.touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
}

const readSaved = (page, key) => page.evaluate(k => {
  let raw = window.__saved?.[k]
  try {
    raw ??= localStorage.getItem(k)
  } catch {}
  return raw ? JSON.parse(raw) : null
}, key)

const tileOf = async (page, key) => {
  const saved = await readSaved(page, key)
  return Number.isInteger(saved?.x) ? { x: saved.x, y: saved.y } : world.spots['xuat-phat']
}

async function waitArrive(page, key, tile, timeout = 15000) {
  await page.waitForFunction(([k, t]) => {
    const raw = window.__saved?.[k]
    const data = raw ? JSON.parse(raw) : null
    return data?.x === t.x && data?.y === t.y
  }, [key, tile], { timeout, polling: 50 })
}

// Đi bằng chạm thật: mỗi chặng chạm ô xa nhất còn thấy trên màn, vị trí đọc từ tiến độ game tự lưu khi dừng.
async function walkTo(page, view, target, { key, grid = baseGrid, from, collect = false } = {}) {
  let cur = from ?? await tileOf(page, key)
  for (let hop = 0; hop < 30; hop++) {
    if (same(cur, target)) return cur
    const path = findPath(grid, cur, target)
    if (!path) throw new Error(`không có đường từ ${JSON.stringify(cur)} tới ${JSON.stringify(target)}`)
    const cam = camera(view, cur)
    const stop = path.filter(t => same(t, target) || !hitsNpc(t)).filter(t => inSafeArea(view, toScreen(view, cur, t, cam))).at(-1)
    if (!stop) throw new Error(`chặng từ ${JSON.stringify(cur)} không có ô nào trên màn`)
    await tapXY(page, view, toScreen(view, cur, stop, cam))
    if (collect) {
      await page.waitForFunction(([k, t]) => {
        const data = JSON.parse(window.__saved?.[k] ?? 'null')
        return (data?.x === t.x && data?.y === t.y) || !document.querySelector('.trang-so').hidden || !document.querySelector('.hoi-thoai').hidden
      }, [key, stop], { polling: 50 })
      await closeAll(page, view)
      cur = await tileOf(page, key)
    } else {
      await waitArrive(page, key, stop)
      cur = stop
    }
  }
  throw new Error('quá nhiều chặng')
}

// Mỗi lần giữ phím đi đúng một ô.
async function stepKeys(page, target, { key, grid = baseGrid, from } = {}) {
  const names = { '0,-1': 'ArrowUp', '0,1': 'ArrowDown', '-1,0': 'ArrowLeft', '1,0': 'ArrowRight' }
  let cur = from ?? await tileOf(page, key)
  for (const tile of findPath(grid, cur, target)) {
    const name = names[`${tile.x - cur.x},${tile.y - cur.y}`]
    for (let i = 0; ; i++) {
      if (i === 5) throw new Error(`phím ${name} không đưa nhân vật tới ${JSON.stringify(tile)}`)
      await page.keyboard.down(name)
      await wait(70)
      await page.keyboard.up(name)
      try {
        await waitArrive(page, key, tile, 1500)
        break
      } catch {}
    }
    cur = tile
  }
}

async function readDialogue(page, view) {
  const sheet = page.locator('.hoi-thoai')
  await sheet.waitFor()
  const lines = []
  while (await sheet.isVisible()) {
    lines.push(await page.locator('.cau-noi').textContent())
    await act(view, button(page, 'Tiếp'))
    await wait(40)
  }
  return lines
}

async function closeAll(page, view) {
  for (let idle = 0; idle < 6;) {
    if (await page.locator('.trang-so').isVisible()) await act(view, button(page, 'Kẹp vào sổ'))
    else if (await page.locator('.hoi-thoai').isVisible()) await act(view, button(page, 'Tiếp'))
    else {
      idle++
      await wait(50)
      continue
    }
    idle = 0
  }
}

async function startGame(page, view, label = 'Bắt đầu chơi') {
  await act(view, button(page, label))
  await page.locator('canvas').waitFor()
}

const hudText = page => page.locator('.hud-giay').textContent()

async function assertOpenCard(page) {
  await page.locator('.thiep').waitFor()
  await page.waitForFunction(() => !document.querySelector('.thiep.gap'))
}

// Ảnh lỗi thì tự đổi sang placeholder, nên phải so cả đường dẫn chứ naturalWidth > 0 chưa đủ.
async function assertGuestPhoto(page, selector, token, t) {
  const img = page.locator(selector).first()
  await img.scrollIntoViewIfNeeded() // loading=lazy
  await page.waitForFunction(sel => document.querySelector(sel)?.complete, selector)
  const { src, width } = await img.evaluate(el => ({ src: el.currentSrc, width: el.naturalWidth }))
  t.ok(src.includes(`/m/${token}/`) && width > 0, `ảnh riêng ${selector}: ${src}, rộng ${width}`)
}

async function finish(t, entry, label = '') {
  t.ok(!entry.log.errors.length, `lỗi console ${label}: ${entry.log.errors.join(' | ')}`)
  allErrors.push(...entry.log.errors.map(e => `${label} ${e}`))
  await entry.ctx.close()
}
const allErrors = []
const expectedErrors = new Set()

// ------------------------------------------------------------------ đi nhanh trên dev server
const devState = page => page.evaluate(() => window.__game.state())

async function devSettle(page, view) {
  for (let i = 0; i < 400; i++) {
    const s = await devState(page)
    if (await page.locator('.trang-so').isVisible()) await act(view, button(page, 'Kẹp vào sổ'))
    else if (await page.locator('.hoi-thoai').isVisible()) await act(view, button(page, 'Tiếp'))
    else if (!s.locked && !s.moving) return s
    else await wait(30)
  }
  throw new Error('game không mở khoá')
}

async function devGo(page, view, name) {
  await page.evaluate(n => window.__game.teleport(n), name)
  await page.waitForFunction(() => !window.__game.state().moving || window.__game.state().locked)
  await wait(30)
  return devSettle(page, view)
}

async function devStart(page, view) {
  await page.goto(`${DEV}/`)
  await startGame(page, view)
  await page.waitForFunction(() => window.__game)
  await readDialogue(page, view)
  return devSettle(page, view)
}

async function tapTileDev(page, view, tile) {
  const s = await devState(page)
  const p = { x: ((tile.x + 0.5) * T - s.scrollX) * s.zoom, y: ((tile.y + 0.5) * T - s.scrollY) * s.zoom }
  await tapXY(page, view, p)
}

// Đang đủ trang, đứng cạnh người gác: chạm người gác cho mở cửa, chạm vào trong hội trường, đọc hết rồi sang thiệp.
async function devEnter(page, view, t) {
  await devGo(page, view, 'gac-cua')
  await tapTileDev(page, view, world.spots['gac-cua'])
  await page.locator('.hoi-thoai').waitFor()
  t.eq((await page.locator('.cau-noi').textContent()), fill(ending.gate.lines[0], {}), 'lời người gác khi đủ trang')
  await readDialogue(page, view)
  await devSettle(page, view)
  t.ok((await devState(page)).door, 'cửa hội trường phải mở sau khi nói chuyện đủ 8 trang')
  await tapTileDev(page, view, { x: 13, y: 15 })
  // Chưa nhặt trang nào năm 4 nên nghe câu nối ở cửa, nghe xong tự đi tiếp.
  await page.locator('.hoi-thoai').waitFor()
  t.eq(await page.locator('.cau-noi').textContent(), fill(zones[3].bridge, {}), 'câu nối năm 4 ở cửa hội trường')
  await readDialogue(page, view)
  await page.waitForFunction(() => window.__game.state().zone === 'hoi-truong', null, { timeout: 15000 })
  await page.waitForFunction(() => window.__game.state().frame.startsWith('hero-cn'))
  await shot(page, `s2-hoi-truong-${view.name}`)
  const lines = await readDialogue(page, view)
  t.eq(lines.length, ending.hallLines.length, 'số câu trong hội trường')
  await page.waitForURL(/#thiep$/)
  await page.locator('.thiep').waitFor()
}

// ------------------------------------------------------------------ kịch bản
const scenarios = {
  async s1(browser, t) {
    d1('DELETE FROM feedback')
    for (const view of [PHONE, DESK]) {
      const e = await openPage(browser, view)
      const { page, log } = e
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await page.waitForLoadState('networkidle')
      await wait(300)
      if (view === PHONE) metrics.cover = log.bytes.slice()
      await shot(page, `s1-bia-${view.name}`)
      t.eq(await page.locator('.nhan-ten').textContent(), 'bạn', 'nhãn vở vãng lai')
      t.ok(!phaserRequested(log), 'bìa không được tải Phaser')
      t.eq(await page.locator('canvas').count(), 0, 'bìa không có canvas')

      await act(view, link(page, 'Xem thiệp ngay'))
      await page.waitForURL(/#thiep$/)
      await assertOpenCard(page)
      t.ok((await page.evaluate(() => window.__anim)) > 0, 'mở thiệp thường phải có animation')
      const card = await page.locator('.thiep').innerText()
      for (const part of [site.ceremony.dateText, site.ceremony.time, site.ceremony.place, site.ceremony.address]) {
        t.ok(card.includes(fill(part, {})), `thiệp thiếu: ${fill(part, {})}`)
      }
      t.ok(!/\[MẪU\]|\{ban\}|\{minh\}|undefined|null/.test(await page.locator('body').innerText()), 'thiệp lộ biến hoặc dấu mẫu')
      t.ok(!/bạn bạn/i.test(card), 'tiêu đề thiệp bị "bạn bạn"')
      t.eq(await page.locator('.rsvp, input[type=radio]').count(), 0, 'vãng lai không có RSVP')
      t.eq(await page.locator('.doan-kep').count(), 0, 'vãng lai không có thư riêng')
      await shot(page, `s1-thiep-${view.name}`, true)

      const message = `Feedback QA ${view.name} ${Date.now()}`
      await page.locator('#luu-but').fill(message)
      await page.locator('#ky-ten').fill('Người thử')
      await act(view, button(page, 'Gửi lời nhắn'))
      await page.getByText('Đã gửi. Cảm ơn').waitFor()
      const rows = d1(`SELECT token, name, message, ip_hash FROM feedback WHERE message = '${message}'`)
      t.eq(rows.length, 1, 'dòng feedback trong D1')
      t.eq(rows[0]?.token, null, 'feedback vãng lai không có token')
      t.eq(rows[0]?.name, 'Người thử', 'tên trong D1')
      t.ok(/^[0-9a-f]{64}$/.test(rows[0]?.ip_hash ?? ''), 'ip_hash phải là SHA-256, không phải IP thô')
      await page.goBack()
      await page.locator('.bia h1').waitFor()
      t.ok(!phaserRequested(log), 'cả lượt vãng lai không tải Phaser')
      await finish(t, e, `s1/${view.name}`)
    }
    t.note('2 viewport: thấy bìa, không tải Phaser, thiệp đủ ngày giờ địa điểm, không RSVP, D1 có đúng 1 dòng mỗi lượt')
  },

  // Chơi thật trên bản build rồi tải lại giữa chừng, kịch bản 3 dùng chung phiên này nên gộp.
  async s2(browser, t) {
    for (const view of [PHONE, DESK]) {
      const e = await openPage(browser, view)
      const { page, log } = e
      const key = progressKey(null)
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await page.waitForLoadState('networkidle')
      const before = log.bytes.length
      await startGame(page, view)
      t.ok(phaserRequested(log), 'bấm Bắt đầu phải tải Phaser')
      await page.locator('.hoi-thoai').waitFor()
      if (view === PHONE) {
        await page.waitForLoadState('networkidle')
        metrics.game = log.bytes.slice(before)
      }
      t.eq(await hudText(page), 'Trang 0/12', 'HUD lúc đầu')
      t.eq(await page.locator('.cau-noi').textContent(), fill(site.intro.lines[0], {}), 'câu mở game')
      await wait(300)
      await tapXY(page, view, { x: view.width / 2, y: view.height / 2 })
      await wait(120)
      t.eq(await page.locator('.cau-noi').textContent(), fill(site.intro.lines[1], {}), 'chạm canvas phải sang câu')
      await readDialogue(page, view)
      await wait(100)
      await shot(page, `s2-bat-dau-${view.name}`)

      // 1. chạm ô trống, nhân vật dừng đúng ô đó
      const start = world.spots['xuat-phat']
      const spot = { x: 13, y: 99 }
      await tapXY(page, view, toScreen(view, start, spot))
      await waitArrive(page, key, spot)
      t.note(`${view.name}: chạm ô (13,99) từ xuất phát, game lưu vị trí đúng ô đó`)

      // 2. chạm NPC, đi tới cạnh rồi nói
      const guard = zones[0].npcs.find(n => n.id === 'n1-ban')
      const guardTile = world.spots[guard.spot]
      const beside = pathBeside(baseGrid, spot, guardTile).at(-1) ?? spot
      await tapXY(page, view, toScreen(view, spot, guardTile))
      await page.locator('.hoi-thoai').waitFor()
      t.eq(await page.locator('.nguoi-noi').textContent(), fill(guard.name, {}), 'tên NPC')
      await shot(page, `s2-npc-${view.name}`)
      t.eq((await readDialogue(page, view)).length, guard.lines.length + guard.dan.length, 'số câu NPC')
      await wait(100)

      // 3. nhặt trang bằng đi bộ, thoát khỏi chỗ đứng sau NPC trước để game lưu vị trí
      const memory = memories[0]
      const target = world.spots[memory.spot]
      await walkTo(page, view, target, { key, from: beside })
      await page.locator('.trang-so').waitFor()
      t.eq(await page.locator('#trang-so-ten').textContent(), fill(memory.title, {}), 'tiêu đề trang sổ')
      await shot(page, `s2-trang-so-${view.name}`)
      await act(view, button(page, 'Kẹp vào sổ'))
      await page.waitForFunction(() => document.querySelector('.trang-so').hidden)
      t.eq(await hudText(page), 'Trang 1/12', 'HUD sau khi nhặt 1 trang bằng đi bộ')

      // s3: tải lại, tiến độ còn
      await wait(100)
      await page.reload()
      await page.locator('.bia h1').waitFor()
      await startGame(page, view)
      await page.waitForFunction(() => document.querySelector('.hud-giay')?.textContent === 'Trang 1/12')
      await wait(600)
      t.ok(!(await page.locator('.hoi-thoai').isVisible()), 's3: tải lại không được chạy lại lời mở đầu')
      const saved = await readSaved(page, key)
      t.eq(saved?.found?.length, 1, 's3: tiến độ đã lưu')
      t.ok(same(saved, target), 's3: vị trí đã lưu còn nguyên')
      // Chứng minh game đứng đúng chỗ cũ: đi tiếp từ chỗ cũ tới trang thứ hai
      const second = world.spots[memories[1].spot]
      await walkTo(page, view, second, { key })
      await page.locator('.trang-so').waitFor()
      await act(view, button(page, 'Kẹp vào sổ'))
      await wait(50)
      t.eq(await hudText(page), 'Trang 2/12', 's3: nhặt tiếp sau khi tải lại')
      await finish(t, e, `s2-build/${view.name}`)
    }

    for (const view of [PHONE, DESK]) {
      const e = await openPage(browser, view)
      const { page } = e
      await devStart(page, view)
      for (const [i, memory] of memories.slice(0, 7).entries()) {
        await devGo(page, view, memory.spot)
        t.eq(await hudText(page), `Trang ${i + 1}/12`, `HUD sau trang ${i + 1}`)
        if (i === 4) {
          // s3 trên dev: so toạ độ thật
          const s = await devState(page)
          await page.reload()
          await startGame(page, view)
          await page.waitForFunction(() => window.__game)
          await wait(200)
          const after = await devState(page)
          t.eq(after.found.length, 5, 's3: số trang sau tải lại')
          t.eq(after.pickups, 7, 's3: trang đã nhặt không hiện lại')
          t.ok(same(after, s), `s3: nhân vật đứng lại chỗ cũ ${JSON.stringify([s.x, s.y])} / ${JSON.stringify([after.x, after.y])}`)
        }
      }
      await devGo(page, view, 'gac-cua')
      await tapTileDev(page, view, world.spots['gac-cua'])
      await page.locator('.hoi-thoai').waitFor()
      t.ok((await page.locator('.cau-noi').textContent()).includes('thiếu 1 trang'), 'gác cửa phải báo thiếu 1 trang ở 7/12')
      await readDialogue(page, view)
      const closed = await devSettle(page, view)
      t.ok(!closed.door, 'chưa đủ thì cửa đóng')
      await devGo(page, view, memories[7].spot)
      t.eq(await hudText(page), 'Trang 8/12', 'HUD đủ 8')
      t.ok(await page.locator('.hud-giay.du').count(), 'mảnh giấy đổi màu khi đủ 8')
      await devEnter(page, view, t)
      await shot(page, `s2-cho-mo-thiep-${view.name}`)
      await act(view, page.locator('.mo-thiep'))
      await assertOpenCard(page)
      await shot(page, `s2-thiep-${view.name}`)
      t.eq(await page.locator('canvas').count(), 0, 'kết thúc game phải huỷ canvas')

      await act(view, button(page, 'Vào game'))
      await page.locator('canvas').waitFor()
      await page.waitForFunction(() => window.__game?.state().door !== undefined)
      await wait(200)
      const again = await devState(page)
      t.eq(await hudText(page), 'Trang 8/12', 'Đi dạo trong trường: HUD')
      t.ok(again.door, 'Đi dạo trong trường: cửa vẫn mở')
      t.eq(again.y, world.hallDoor.y, 'Đi dạo trong trường: đứng ở cửa hội trường')
      await tapTileDev(page, view, { x: again.x, y: 15 })
      await page.waitForFunction(() => window.__game.state().frame.startsWith('hero-cn'))
      await readDialogue(page, view)
      await page.waitForURL(/#thiep$/)
      await assertOpenCard(page)
      await finish(t, e, `s2-dev/${view.name}`)
    }
    t.note('build: chạm canvas tới ô, NPC, nhặt trang đi bộ, tải lại còn tiến độ, nhặt tiếp. dev: 8 trang, gác cửa 7 và 8, áo cử nhân, thiệp')
  },

  async s4(browser, t) {
    const token = friend.token
    const url = `${BASE}/m/${token}/`
    const html = await (await fetch(url)).text()
    t.ok(html.includes(`<meta property="og:title" content="Thiệp mời ${friend.call} ${friend.name}">`), 'OG title riêng trong HTML')
    t.ok(/<meta name="robots" content="noindex">/.test(html), 'noindex')
    t.ok(/id="guest-data"/.test(html), 'có guest-data')
    t.ok(!html.includes(teacher.name) && !html.includes(tricky.token), 'trang khách không chứa khách khác')
    t.ok(html.includes('<meta property="og:image" content="https://qa.invalid/og.png">'), 'og:image tuyệt đối')
    const noSlash = await fetch(`${BASE}/m/${token}`)
    t.ok(noSlash.ok && (await noSlash.text()).includes('id="guest-data"'), '/m/<token> không có gạch chéo vẫn tới trang khách')
    const root = await (await fetch(`${BASE}/`)).text()
    t.ok(!/noindex|guest-data/.test(root), 'trang / không có noindex, guest-data')

    for (const view of [PHONE, DESK]) {
      d1('DELETE FROM feedback')
      const e = await openPage(browser, view)
      const { page, log } = e
      const key = progressKey(token)
      const grid = guestGrid()
      await page.goto(url)
      await page.locator('.bia h1').waitFor()
      t.eq(await page.locator('.nhan-ten').textContent(), friend.name, 'tên trên nhãn vở')
      t.ok(!phaserRequested(log), 'trang khách chưa tải Phaser')
      await shot(page, `s4-bia-${view.name}`)
      await startGame(page, view)
      await readDialogue(page, view)
      await wait(100)

      // thư riêng
      const letterTile = world.spots['ghe-da']
      await walkTo(page, view, letterTile, { key, grid })
      await page.locator('.trang-so.trang-kep').waitFor()
      t.eq(await page.locator('#trang-so-ten').textContent(), `Một trang kẹp riêng cho ${friend.name}`, 'tiêu đề thư riêng')
      t.ok((await page.locator('.trang-so').innerText()).includes('Đoạn thư QA thứ hai.'), 'thư có đủ đoạn')
      if (friend.photos?.length) await assertGuestPhoto(page, '.trang-so .anh-dan img', token, t)
      await shot(page, `s4-thu-rieng-${view.name}`)
      await act(view, button(page, 'Kẹp vào sổ'))
      await wait(100)
      t.eq(await hudText(page), 'Trang 0/12', 'thư riêng không tính điểm')
      const saved = await readSaved(page, key)
      t.ok(saved?.letter === true && saved.found.length === 0, 'tiến độ có letter=true, found rỗng')

      // NPC riêng
      await tapXY(page, view, toScreen(view, letterTile, guestNpcTile()))
      await page.locator('.hoi-thoai').waitFor()
      t.eq((await readDialogue(page, view))[0], 'Câu thoại riêng QA', 'thoại riêng của khách')

      await act(view, link(page, 'Xem thiệp ngay'))
      await page.waitForURL(/#thiep$/)
      await assertOpenCard(page)
      const card = await page.locator('.thiep').innerText()
      t.ok(card.includes(`${friend.call} ${friend.name}`), 'tên trên thiệp')
      t.ok(card.includes(friend.note), 'dòng nhắn riêng')
      t.ok((await page.locator('.doan-kep').innerText()).includes('Đoạn thư QA thứ nhất.'), 'thư riêng đọc được trên trang thiệp')
      if (friend.photos?.length) await assertGuestPhoto(page, '.doan-kep .anh-dan img', token, t)

      // RSVP lần đầu
      await act(view, page.locator('label.o-chon', { hasText: 'Mình sẽ tới' }))
      await act(view, page.getByRole('button', { name: 'Thêm một người' }))
      await act(view, page.getByRole('button', { name: 'Thêm một người' }))
      await page.locator('#rsvp-nhan').fill(`Tới nhé ${view.name}`)
      await act(view, button(page, 'Gửi câu trả lời'))
      await page.locator('.rsvp-xong').waitFor()
      let row = d1(`SELECT * FROM rsvp WHERE token = '${token}'`)
      t.eq(row.length, 1, 'một dòng RSVP')
      t.eq(row[0]?.attending, 1, 'attending')
      t.eq(row[0]?.guests, 2, 'guests')
      t.eq(row[0]?.note, `Tới nhé ${view.name}`, 'note')
      t.ok((await page.locator('.dau').first().textContent()).includes('Đã nhận'), 'con dấu Đã nhận')
      await shot(page, `s4-rsvp-${view.name}`, true)

      // ghi đè
      await act(view, button(page, 'Sửa lại'))
      await act(view, page.locator('label.o-chon', { hasText: 'Tiếc quá, mình bận' }))
      await act(view, button(page, 'Gửi câu trả lời'))
      await page.locator('.rsvp-xong').waitFor()
      row = d1(`SELECT * FROM rsvp WHERE token = '${token}'`)
      t.eq(row.length, 1, 'ghi đè vẫn một dòng')
      t.eq(row[0]?.attending, 0, 'attending sau ghi đè')
      t.eq(row[0]?.guests, 0, 'guests sau ghi đè')
      t.eq(row[0]?.note, '', 'note sau ghi đè')

      // feedback của khách có token
      const message = `Feedback khách ${view.name} ${Date.now()}`
      await page.locator('#luu-but').fill(message)
      await act(view, page.locator('.luu-but').getByRole('button', { name: 'Gửi lời nhắn' }))
      await page.getByText('Đã gửi. Cảm ơn').waitFor()
      t.eq(d1(`SELECT token FROM feedback WHERE message = '${message}'`)[0]?.token, token, 'feedback có token')

      // nháp lưu bút và câu trả lời còn sau tải lại
      await page.locator('.luu-but').getByRole('button', { name: 'Viết thêm' }).click()
      await page.locator('#luu-but').fill('Nháp chưa gửi')
      await page.reload()
      await page.locator('.rsvp-xong').waitFor()
      t.ok(await button(page, 'Đổi câu trả lời').isVisible(), 'tải lại hiện Đổi câu trả lời')
      t.eq(await page.locator('#luu-but').inputValue(), 'Nháp chưa gửi', 'nháp lưu bút còn sau tải lại')

      await act(view, page.locator('a:visible', { hasText: 'Đọc câu chuyện' }).first())
      await page.waitForURL(/#cau-chuyen$/)
      await wait(100)
      const reading = await page.locator('body').innerText()
      t.ok(!/\[MẪU\]|\{ban\}|\{minh\}|\{Ban\}|\{Minh\}|\{ten\}/.test(reading), 'trang đọc lộ biến')
      await finish(t, e, `s4/${view.name}`)
    }

    // Dữ liệu độc hại trong tên, thư; letterSpot sai rơi về ghe-da.
    const e = await openPage(browser, PHONE)
    const { page } = e
    await page.goto(`${BASE}/m/${tricky.token}/#thiep`)
    await assertOpenCard(page)
    t.eq(await page.evaluate(() => window.__xss), undefined, 'thư chứa thẻ không được chạy')
    t.ok((await page.locator('.doan-kep').innerText()).includes('</script>'), 'thư hiện nguyên văn')
    await finish(t, e, 's4/tiem')

    // Không lộ
    const shared = walkFiles(join(tmp, 'dist')).filter(f => !f.includes('/dist/m/'))
    for (const g of guests) {
      for (const f of shared) {
        if (!/\.(js|html|css|json|csv|txt)$/.test(f)) continue
        const text = readFileSync(f, 'utf8').normalize('NFC')
        t.ok(!text.includes(g.name) && !text.includes(g.token) && !(g.letter && text.includes(g.letter)), `${f} chứa dữ liệu của ${g.id}`)
      }
    }
    for (const path of ['/private/guests.json', '/private/links.csv', '/private/', '/guests.json', '/links.csv', '/m/']) {
      const res = await fetch(BASE + path)
      const body = await res.text()
      t.ok(!guests.some(g => body.includes(g.name) || body.includes(g.token)), `${path} lộ dữ liệu khách`)
      t.note(`${path}: HTTP ${res.status}`)
    }
    t.ok(!existsSync(join(tmp, 'dist/private')), 'dist không được có private/')
    t.note('dữ liệu giả có guest NPC đè đúng ô thư: đã nhặt thư, nói chuyện được')
  },

  async s5(browser, t) {
    for (const view of [PHONE, DESK]) {
      const e = await openPage(browser, view)
      const { page, log } = e
      await page.goto(`${BASE}/m/${teacher.token}/`)
      await page.waitForURL(/#thiep$/)
      await assertOpenCard(page)
      await page.waitForLoadState('networkidle')
      t.ok(!phaserRequested(log), 'fastInvite không tải Phaser')
      t.eq(await page.locator('canvas').count(), 0, 'fastInvite không có canvas')
      const heading = await page.locator('h1.thiep-moi').innerText()
      t.ok(heading.includes(`${teacher.call} ${teacher.name}`), `tiêu đề có cô + tên: ${heading}`)
      t.ok((await page.locator('.thiep').innerText()).includes(fill(ending.invite.body, teacher)), 'xưng em, gọi cô trong thiệp')
      await shot(page, `s5-${view.name}`)
      const walk = button(page, 'Chơi game 4 năm của em')
      t.ok(await walk.isVisible(), 'có nút đi dạo')
      await act(view, walk)
      await page.locator('canvas').waitFor()
      t.ok(phaserRequested(log), 'bấm đi dạo mới tải Phaser')
      await page.locator('.hoi-thoai').waitFor()
      t.eq(await page.locator('.cau-noi').textContent(), fill(site.intro.lines[0], teacher), 'lời mở game xưng đúng với cô')
      await finish(t, e, `s5/${view.name}`)
    }
    t.note('fastInvite mở thẳng #thiep, không tải Phaser tới khi bấm nút')
  },

  async s6(browser, t) {
    const netErrors = [/Failed to load resource/, /net::ERR/, /dynamically imported module/, /Máy không có WebGL/, /Không nạp được/, /WebGL/i, /importing a module script failed/i]
    const variants = [
      { name: 'getContext-null', init: [breakWebgl] },
      { name: 'chan-file-phaser', route: ['**/assets/game-*', r => r.abort()] },
      { name: 'art-404', route: ['**/art/sprites.png', r => r.fulfill({ status: 404, body: 'x' })] },
      { name: 'webgl-hong-sau-phep-thu', init: [breakWebglLater] },
    ]
    for (const view of [PHONE, DESK]) {
      for (const v of variants) {
        const e = await openPage(browser, view, { init: v.init, allow: netErrors })
        const { page, log } = e
        if (v.route) await page.route(...v.route)
        await page.goto(`${BASE}/`)
        await page.locator('.bia h1').waitFor()
        await act(view, button(page, 'Bắt đầu chơi'))
        const heading = page.getByRole('heading', { name: 'Máy này chưa mở được game.' })
        try {
          await heading.waitFor({ timeout: 10000 })
        } catch {
          await shot(page, `s6-${v.name}-KHONG-CO-MAN-LOI-${view.name}`)
          t.ok(false, `${v.name}/${view.name}: 10 giây không hiện màn lỗi, chữ nút: ${await page.locator('button:visible, a:visible').allInnerTexts()}, lỗi: ${log.errors.join(' | ')}`)
          await act(view, link(page, 'Xem thiệp ngay'))
          await page.waitForURL(/#thiep$/)
          await assertOpenCard(page)
          t.note(`${v.name}/${view.name}: không có màn lỗi nhưng nút Xem thiệp ngay vẫn dùng được`)
          await finish(t, e, `s6/${v.name}/${view.name}`)
          continue
        }
        await shot(page, `s6-${v.name}-${view.name}`)
        await act(view, link(page, 'Xem thiệp ngay'))
        await page.waitForURL(/#thiep$/)
        await assertOpenCard(page)
        t.ok(await page.locator('.thiep-ngay').isVisible(), `${v.name}: thiệp hiện`)
        await page.goBack()
        await link(page, 'Đọc câu chuyện').waitFor() // Back về bìa hoặc màn lỗi đều có đường đọc tiếp
        t.note(`${v.name}/${view.name}: Back từ thiệp về ${await page.locator('.bia:visible').count() ? 'bìa' : 'màn lỗi'}`)
        await act(view, link(page, 'Đọc câu chuyện'))
        await page.waitForURL(/#cau-chuyen$/)
        const text = await page.locator('body').innerText()
        for (const m of memories) t.ok(text.includes(fill(m.title, {})), `${v.name}: trang đọc thiếu ${m.id}`)
        await finish(t, e, `s6/${v.name}/${view.name}`)
      }
    }
  },

  async s7(browser, t) {
    d1('DELETE FROM feedback')
    for (const view of [PHONE, DESK]) {
      // Storage ném lỗi: chơi được, feedback được, chỉ quên tiến độ
      let e = await openPage(browser, view, { init: [breakStorageThrow] })
      let { page } = e
      const key = progressKey(null)
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await startGame(page, view)
      await readDialogue(page, view)
      await wait(100)
      await walkTo(page, view, world.spots[memories[0].spot], { key })
      await page.locator('.trang-so').waitFor()
      await act(view, button(page, 'Kẹp vào sổ'))
      await wait(100)
      t.eq(await hudText(page), 'Trang 1/12', 'nhặt trang khi storage hỏng')
      await act(view, link(page, 'Xem thiệp ngay'))
      await assertOpenCard(page)
      await page.locator('#luu-but').fill(`Storage hỏng ${view.name}`)
      await act(view, button(page, 'Gửi lời nhắn'))
      await page.getByText('Đã gửi. Cảm ơn').waitFor()
      await act(view, link(page, 'Đọc câu chuyện'))
      await page.waitForURL(/#cau-chuyen$/)
      await page.reload()
      await page.locator('h1').first().waitFor()
      await finish(t, e, `s7-throw/${view.name}`)

      // Truy cập localStorage là ném lỗi luôn, trên trang khách để có cả RSVP
      e = await openPage(browser, view, { init: [breakStorageGetter] })
      page = e.page
      await page.goto(`${BASE}/m/${friend.token}/`)
      await page.locator('.bia h1').waitFor()
      await startGame(page, view)
      await page.locator('.hoi-thoai').waitFor()
      await act(view, link(page, 'Xem thiệp ngay'))
      await assertOpenCard(page)
      await act(view, page.locator('label.o-chon', { hasText: 'Mình sẽ tới' }))
      await act(view, button(page, 'Gửi câu trả lời'))
      await page.locator('.rsvp-xong').waitFor()
      t.eq(d1(`SELECT attending FROM rsvp WHERE token = '${friend.token}'`)[0]?.attending, 1, 'RSVP khi không có localStorage')
      await finish(t, e, `s7-getter/${view.name}`)
    }
    t.note('2 kiểu hỏng: setItem/getItem ném lỗi, và bản thân window.localStorage ném lỗi')
  },

  async s8(browser, t) {
    d1('DELETE FROM feedback')
    const allow = [/Failed to load resource/, /net::ERR/]
    for (const view of [PHONE, DESK]) {
      for (const [mode, handler] of [['500', r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' })], ['mat-mang', r => r.abort()]]) {
        const e = await openPage(browser, view, { allow })
        const { page } = e
        await page.goto(`${BASE}/m/${friend.token}/#thiep`)
        await assertOpenCard(page)

        const message = `Giữ chữ ${mode} ${view.name} ${Date.now()}`
        await page.route('**/api/feedback', handler)
        await page.locator('#luu-but').fill(message)
        await act(view, page.locator('.luu-but').getByRole('button', { name: 'Gửi lời nhắn' }))
        const retry = page.locator('.luu-but').getByRole('button', { name: 'Gửi lại' })
        await retry.waitFor()
        t.eq(await page.locator('#luu-but').inputValue(), message, 'giữ chữ feedback')
        t.ok(await page.getByText('Chưa gửi được').first().isVisible(), 'báo lỗi rõ')
        t.eq(d1(`SELECT COUNT(*) AS n FROM feedback WHERE message = '${message}'`)[0].n, 0, 'lỗi thì chưa ghi D1')
        await shot(page, `s8-feedback-${mode}-${view.name}`)
        await page.unroute('**/api/feedback')
        await act(view, retry)
        await page.getByText('Đã gửi. Cảm ơn').waitFor()
        t.eq(d1(`SELECT COUNT(*) AS n FROM feedback WHERE message = '${message}'`)[0].n, 1, 'gửi lại ghi đúng 1 dòng')

        const note = `Lời nhắn ${mode} ${view.name}`
        await page.route('**/api/rsvp', handler)
        await act(view, page.locator('label.o-chon', { hasText: 'Mình sẽ tới' }))
        await page.locator('#rsvp-nhan').fill(note)
        await act(view, button(page, 'Gửi câu trả lời'))
        const retryRsvp = page.locator('.rsvp').getByRole('button', { name: 'Gửi lại' })
        await retryRsvp.waitFor()
        t.eq(await page.locator('#rsvp-nhan').inputValue(), note, 'giữ chữ RSVP')
        await page.unroute('**/api/rsvp')
        await act(view, retryRsvp)
        await page.locator('.rsvp-xong').waitFor()
        t.eq(d1(`SELECT note FROM rsvp WHERE token = '${friend.token}'`)[0]?.note, note, 'RSVP gửi lại vào D1')
        await finish(t, e, `s8/${mode}/${view.name}`)
      }
    }
    t.note('2 kiểu lỗi cho cả feedback và RSVP: HTTP 500 và mất mạng')
  },

  async s9(browser, t) {
    const view = DESK
    const e = await openPage(browser, view)
    const { page } = e
    const key = progressKey(null)
    const focused = () => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.tagName)
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await page.keyboard.press('Tab')
    t.eq(await focused(), 'Bắt đầu chơi', 'Tab đầu tiên trên bìa')
    await page.keyboard.press('Enter')
    await page.locator('canvas').waitFor()
    await page.locator('.hoi-thoai').waitFor()

    await page.keyboard.press('Tab')
    t.eq(await focused(), 'Xem thiệp ngay', 'Tab đầu trong game tới Xem thiệp ngay')
    await shot(page, 's9-focus-xem-thiep')
    await page.keyboard.press('Tab')
    t.eq(await focused(), 'Tiếp', 'Tab kế tới Tiếp')
    // Lời mở đầu dài bao nhiêu câu cũng được: Enter trên Tiếp, Enter trên body, rồi Space tới hết.
    const intro = [...site.intro.lines, ...site.intro.dan].map(l => fill(l, {}))
    await page.keyboard.press('Enter')
    t.eq(await page.locator('.cau-noi').textContent(), intro[1], 'Enter trên Tiếp sang câu')
    await page.evaluate(() => document.activeElement.blur())
    await page.keyboard.press('Enter')
    t.eq(await page.locator('.cau-noi').textContent(), intro[2], 'Enter trên body sang câu')
    for (let i = 3; i < intro.length; i++) {
      await page.keyboard.press('Space')
      t.eq(await page.locator('.cau-noi').textContent(), intro[i], 'Space sang câu')
    }
    await page.keyboard.press('Space')
    await wait(150)
    t.ok(!(await page.locator('.hoi-thoai').isVisible()), 'Space đóng câu cuối')
    await page.waitForFunction(k => window.__saved[k], key)

    // mũi tên, Enter nói chuyện
    const guard = zones[0].npcs.find(n => n.id === 'n1-bao-ve')
    const npc = world.spots[guard.spot]
    const beside = { x: npc.x - 1, y: npc.y }
    await stepKeys(page, beside, { key })
    t.note(`mũi tên đưa nhân vật tới (${beside.x},${beside.y}), game lưu đúng ô`)
    await page.keyboard.press('Enter')
    await page.locator('.hoi-thoai').waitFor()
    t.eq(await page.locator('.nguoi-noi').textContent(), fill(guard.name, {}), 'Enter nói chuyện với NPC bên cạnh')
    for (let i = 0; i < guard.lines.length + guard.dan.length; i++) await page.keyboard.press('Enter')
    await wait(300)
    t.ok(!(await page.locator('.hoi-thoai').isVisible()), 'Enter câu cuối đóng hội thoại và không mở lại')

    // trang sổ: focus, Esc
    await stepKeys(page, world.spots[memories[0].spot], { key, from: beside })
    await page.locator('.trang-so').waitFor()
    t.eq(await page.evaluate(() => document.activeElement?.id), 'trang-so-ten', 'mở trang sổ focus vào tiêu đề')
    await page.keyboard.press('Tab')
    t.eq(await focused(), 'Kẹp vào sổ', 'Tab tới nút đóng trang sổ')
    await page.keyboard.press('Shift+Tab')
    t.eq(await focused(), 'Xem thiệp ngay', 'Shift+Tab ra được Xem thiệp ngay, không bẫy focus')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.querySelector('.trang-so').hidden)
    await wait(50)
    t.eq(await page.evaluate(() => document.activeElement?.tagName), 'BODY', 'đóng trang sổ trả focus về body')
    t.eq(await hudText(page), 'Trang 1/12', 'HUD sau Esc')
    const before = await tileOf(page, key)
    await page.keyboard.down('ArrowDown')
    await wait(70)
    await page.keyboard.up('ArrowDown')
    await page.waitForFunction(([k, y]) => JSON.parse(window.__saved[k]).y !== y, [key, before.y], { timeout: 3000 })
    t.note('sau Esc phím di chuyển vẫn chạy')

    // Trình duyệt thật có thể cần thêm một Tab đi qua thanh địa chỉ rồi mới vòng lại đầu trang.
    let tabs = 0
    for (; tabs < 3; ) {
      tabs++
      await page.keyboard.press('Tab')
      if ((await focused()) === 'Xem thiệp ngay') break
    }
    t.eq(await focused(), 'Xem thiệp ngay', 'Tab sau khi đóng trang tới Xem thiệp ngay')
    t.note(`đóng trang sổ xong cần ${tabs} lần Tab để tới Xem thiệp ngay`)
    await page.keyboard.press('Enter')
    await page.waitForURL(/#thiep$/)
    await assertOpenCard(page)
    await finish(t, e, 's9')
  },

  async s10(browser, t) {
    for (const view of [PHONE, DESK]) {
      const e = await openPage(browser, view, { reducedMotion: true })
      const { page } = e
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await act(view, link(page, 'Xem thiệp ngay'))
      await page.waitForURL(/#thiep$/)
      // đọc ngay, không chờ: thiệp phải hiện sẵn
      t.eq(await page.locator('.thiep.gap, .thiep.dang-mo').count(), 0, 'không gấp thiệp')
      t.ok(await page.locator('.thiep-moi').isVisible(), 'thiệp hiện ngay')
      await shot(page, `s10-thiep-${view.name}`)
      t.eq(await page.evaluate(() => document.getAnimations().length), 0, 'không có animation đang chạy trên thiệp')
      t.eq(await page.evaluate(() => window.__anim), 0, 'không có animationstart')
      await finish(t, e, `s10-build/${view.name}`)

      const c = await openPage(browser, view)
      await devStart(c.page, view)
      const moving = await c.page.screenshot()
      await wait(800)
      t.ok(!moving.equals(await c.page.screenshot()), 'đối chứng: không giảm chuyển động thì canvas phải đổi pixel')
      await finish(t, c, `s10-doi-chung/${view.name}`)

      const d = await openPage(browser, view, { reducedMotion: true })
      const p = d.page
      await devStart(p, view)
      // Trang bay và vật phẩm nhún đều đổi pixel canvas, đứng yên thì hai ảnh phải giống hệt.
      const a = await p.screenshot()
      await wait(800)
      const b = await p.screenshot()
      t.ok(a.equals(b), 'canvas phải đứng yên khi không di chuyển')
      await p.evaluate(n => window.__game.teleport(n), memories[3].spot)
      await p.locator('.trang-so').waitFor()
      t.eq((await devState(p)).tint, 0xFFEFC9, 'đổi nắng ngay, không chuyển dần')
      await devSettle(p, view)
      for (const m of [...memories.slice(0, 3), ...memories.slice(4, 8)]) await devGo(p, view, m.spot)
      await devEnter(p, view, t)
      t.eq(await p.evaluate(() => window.__flash), 0, 'không có flash cuối game')
      t.eq(await p.locator('.mo-thiep:visible').count(), 0, 'thiệp hiện sẵn, không bắt chạm mở')
      t.ok(await p.locator('.thiep-moi').isVisible(), 'thiệp hiện ngay sau game')
      t.eq(await p.evaluate(() => window.__anim), 0, 'cả lượt không có animation CSS')
      await finish(t, d, `s10-dev/${view.name}`)
    }
    t.note('đối chứng: lượt thường ở s1 có animation, canvas lượt thường đổi pixel, lượt giảm chuyển động đứng yên')
  },

  async s11(browser, t) {
    const inView = (box, view) => box && box.x >= -1 && box.y >= -1 && box.x + box.width <= view.width + 1 && box.y + box.height <= view.height + 1
    const reachable = async (page, locator, label, view) => {
      await locator.scrollIntoViewIfNeeded()
      const box = await locator.boundingBox()
      t.ok(inView(box, view), `${view.name}: ${label} ra ngoài màn ${JSON.stringify(box)}`)
      if (!box) return
      const hit = await locator.evaluate((el, [x, y]) => {
        const top = document.elementFromPoint(x, y)
        return el === top || el.contains(top) || top?.contains(el) ? null : `${top?.tagName}.${top?.className}`
      }, [box.x + box.width / 2, box.y + box.height / 2])
      t.ok(!hit, `${view.name}: ${label} bị ${hit} che`)
    }
    const noOverflow = async (page, label, view) => {
      const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, b: document.body.scrollWidth }))
      t.ok(o.sw <= o.cw && o.b <= o.cw, `${view.name}: ${label} tràn ngang ${JSON.stringify(o)}`)
    }

    const sizes = async (page, label, view) => {
      const { small, tiny } = await page.evaluate(() => {
        const small = new Set(), tiny = new Set()
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
          const n = walker.currentNode, el = n.parentElement
          if (!n.textContent.trim() || el.closest('noscript, script, style, [aria-hidden=true]') || !el.checkVisibility()) continue
          const size = parseFloat(getComputedStyle(el).fontSize)
          if (size < 16) small.add(`${size}px "${n.textContent.trim().slice(0, 24)}"`)
        }
        for (const el of document.querySelectorAll('a, button, label.o-chon, input:not([type=radio]), textarea')) {
          if (el.closest('[aria-hidden=true]') || !el.checkVisibility()) continue
          const r = el.getBoundingClientRect()
          if (r.width < 44 || r.height < 44) tiny.add(`${el.tagName} "${el.textContent.trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`)
        }
        return { small: [...small], tiny: [...tiny] }
      })
      t.ok(!small.length, `${view.name}: ${label} có chữ dưới 16px: ${small.join(', ')}`)
      t.ok(!tiny.length, `${view.name}: ${label} có vùng chạm dưới 44px: ${tiny.join(', ')}`)
    }

    for (const view of [LANDSCAPE, SMALL, PHONE, DESK]) {
      const e = await openPage(browser, view)
      const { page } = e
      const key = progressKey(null)
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await noOverflow(page, 'bìa', view)
      await sizes(page, 'bìa', view)
      await shot(page, `s11-bia-${view.name}`)
      await reachable(page, button(page, 'Bắt đầu chơi'), 'Bắt đầu', view)
      await reachable(page, link(page, 'Xem thiệp ngay'), 'Xem thiệp trên bìa', view)
      await reachable(page, link(page, 'Đọc câu chuyện'), 'Đọc câu chuyện trên bìa', view)

      await act(view, link(page, 'Xem thiệp ngay'))
      await assertOpenCard(page)
      await noOverflow(page, 'thiệp', view)
      await sizes(page, 'thiệp', view)
      await shot(page, `s11-thiep-${view.name}`, true)
      await reachable(page, page.locator('.luu-but').getByRole('button', { name: 'Gửi lời nhắn' }), 'Gửi lưu bút', view)
      await page.goBack()
      await page.locator('.bia h1').waitFor()

      await act(view, link(page, 'Đọc câu chuyện'))
      await page.waitForURL(/#cau-chuyen$/)
      await wait(100)
      await noOverflow(page, 'trang đọc', view)
      await sizes(page, 'trang đọc', view)
      const bar = await page.locator('.doc-thanh').boundingBox()
      t.ok(bar.height <= 64, `${view.name}: thanh năm phải giữ một hàng, cao ${bar.height}`)
      await shot(page, `s11-cau-chuyen-${view.name}`)
      await reachable(page, link(page, 'Xem thiệp ngay'), 'Xem thiệp trên trang đọc', view)
      await page.goBack()
      await page.locator('.bia h1').waitFor()

      await startGame(page, view)
      await page.locator('.hoi-thoai').waitFor()
      await wait(200)
      await noOverflow(page, 'game', view)
      await sizes(page, 'hội thoại', view)
      await shot(page, `s11-hoi-thoai-${view.name}`)
      await reachable(page, button(page, 'Tiếp'), 'Tiếp', view)
      await reachable(page, link(page, 'Xem thiệp ngay'), 'Xem thiệp trong game', view)
      const hud = await page.locator('.hud-giay').boundingBox()
      const go = await link(page, 'Xem thiệp ngay').boundingBox()
      t.ok(hud.x + hud.width <= go.x, `${view.name}: HUD đè nút thiệp`)
      const sheet = await page.locator('.hoi-thoai').boundingBox()
      t.ok(sheet.y >= go.y + go.height, `${view.name}: hộp thoại đè lên HUD ${JSON.stringify(sheet)}`)
      await readDialogue(page, view)
      await wait(100)
      const title = await page.locator('.ten-khu').boundingBox()
      if (title) t.ok(inView(title, view), `${view.name}: tên khu tràn màn ${JSON.stringify(title)}`)

      await walkTo(page, view, world.spots[memories[0].spot], { key })
      await page.locator('.trang-so').waitFor()
      await wait(200)
      await shot(page, `s11-trang-so-${view.name}`)
      await reachable(page, button(page, 'Kẹp vào sổ'), 'Kẹp vào sổ', view)
      await reachable(page, link(page, 'Xem thiệp ngay'), 'Xem thiệp khi mở trang sổ', view)
      await sizes(page, 'trang sổ', view)

      // Màn thấp thì chữ bị thanh nút cắt: phải cuộn thật tới được dòng cuối, bằng ngón tay lẫn bàn phím.
      const scrollInfo = () => page.evaluate(() => {
        const box = document.querySelector('.trang-so'), last = box.querySelector('.trang-so-chu p:last-of-type'), bar = document.querySelector('.trang-so-nut')
        return { top: box.scrollTop, room: box.scrollHeight - box.clientHeight, gap: bar.getBoundingClientRect().top - last.getBoundingClientRect().bottom }
      })
      const before = await scrollInfo()
      if (before.room > 0) {
        await page.keyboard.press('ArrowDown')
        await wait(250)
        t.ok((await scrollInfo()).top > 0, `${view.name}: mũi tên không cuộn được trang sổ`)
        await page.evaluate(() => { document.querySelector('.trang-so').scrollTop = 0 })
        const box = await page.locator('.trang-so').boundingBox()
        const x = box.x + box.width / 2, from = box.y + box.height * 0.6
        if (view.touch) {
          // synthesizeScrollGesture không cuộn được ở bản Chromium này, phải gửi từng bước chạm.
          const cdp = await e.ctx.newCDPSession(page)
          const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
          await touch('touchStart', from)
          for (let y = from - 10; y > box.y + 10; y -= 10) {
            await touch('touchMove', y)
            await wait(16)
          }
          await touch('touchEnd')
        } else {
          await page.mouse.move(x, from)
          await page.mouse.wheel(0, 2000)
        }
        await wait(400)
        const after = await scrollInfo()
        if (t.ok(after.gap >= -1, `${view.name}: vuốt hết vẫn không đọc được dòng cuối ${JSON.stringify({ before, after })}`)) {
          t.note(`${view.name}: trang sổ cần cuộn ${Math.round(before.room)}px, mũi tên và vuốt đều tới được dòng cuối`)
        }
        await shot(page, `s11-trang-so-cuoi-${view.name}`)
      } else {
        t.ok(before.gap >= -1, `${view.name}: trang sổ không cuộn mà chữ bị che ${JSON.stringify(before)}`)
      }
      await finish(t, e, `s11/${view.name}`)
    }

    // 375 là iPhone mini, từng làm thanh năm rớt hai hàng. 280 là máy gập.
    for (const width of [280, 375]) {
      const view = { name: `${width}x667`, width, height: 667, touch: true }
      const e = await openPage(browser, view)
      await e.page.goto(`${BASE}/#cau-chuyen`)
      await e.page.locator('.doc-thanh').waitFor()
      await wait(100)
      await noOverflow(e.page, 'trang đọc', view)
      await sizes(e.page, 'trang đọc', view)
      const bar = await e.page.locator('.doc-thanh').boundingBox()
      t.ok(bar.height <= 64, `${view.name}: thanh năm phải giữ một hàng, cao ${bar.height}`)
      await finish(t, e, `s11/thanh-nam/${view.name}`)
    }

    // Tên rất dài trên trang khách
    for (const view of [SMALL, LANDSCAPE]) {
      const e = await openPage(browser, view)
      const { page } = e
      await page.goto(`${BASE}/m/${tricky.token}/`)
      await page.locator('.bia h1').waitFor()
      await noOverflow(page, 'bìa tên dài', view)
      // Nút ghim đáy đè chữ là được miễn cuộn tới hết còn đọc được câu cuối.
      const cover = await page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight)
        return { text: document.querySelector('.bia-cau').getBoundingClientRect().bottom, bar: document.querySelector('.bia-nut').getBoundingClientRect().top }
      })
      t.ok(cover.text <= cover.bar + 1, `${view.name}: cuộn hết vẫn không đọc được câu trên bìa ${JSON.stringify(cover)}`)
      await reachable(page, button(page, 'Bắt đầu chơi'), 'Bắt đầu với tên dài', view)
      await shot(page, `s11-ten-dai-bia-${view.name}`)
      await act(view, link(page, 'Xem thiệp ngay'))
      await assertOpenCard(page)
      await noOverflow(page, 'thiệp tên dài', view)
      const name = await page.locator('.ten-chu').evaluate(el => {
        const r = el.getBoundingClientRect(), c = el.closest('.thiep').getBoundingClientRect()
        return { right: r.right, cardRight: c.right, left: r.left, cardLeft: c.left }
      })
      t.ok(name.right <= name.cardRight && name.left >= name.cardLeft, `${view.name}: tên dài tràn thiệp ${JSON.stringify(name)}`)
      await shot(page, `s11-ten-dai-thiep-${view.name}`)
      await finish(t, e, `s11/ten-dai/${view.name}`)
    }

    // Xoay máy giữa lúc chơi
    const view = PHONE
    const e = await openPage(browser, view)
    const { page } = e
    const key = progressKey(null)
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await page.locator('.hoi-thoai').waitFor()
    await page.setViewportSize({ width: 844, height: 390 })
    await wait(400)
    await noOverflow(page, 'sau xoay ngang', LANDSCAPE)
    await reachable(page, button(page, 'Tiếp'), 'Tiếp sau xoay', LANDSCAPE)
    const box = await page.locator('canvas').boundingBox()
    t.ok(box.width >= 844 && box.height >= 390, `canvas phải phủ màn sau xoay: ${JSON.stringify(box)}`)
    await shot(page, 's11-xoay-844x390')
    await readDialogue(page, LANDSCAPE)
    await wait(100)
    await walkTo(page, LANDSCAPE, { x: 13, y: 101 }, { key })
    t.note('xoay ngang giữa hội thoại, chạm vẫn đi đúng ô theo camera mới')
    await page.setViewportSize({ width: 390, height: 800 })
    await wait(400)
    const back = await page.locator('canvas').boundingBox()
    t.ok(back.width >= 390 && back.height >= 800, `canvas sau xoay về: ${JSON.stringify(back)}`)
    await walkTo(page, PHONE, { x: 13, y: 99 }, { key })
    await finish(t, e, 's11/xoay')
  },

  // Ngoài danh sách được giao: Back, rời đi lúc đang nạp, ẩn tab, mất WebGL giữa chừng.
  async s14(browser, t) {
    const view = PHONE
    let e = await openPage(browser, view)
    let { page } = e
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    await wait(100)
    await act(view, link(page, 'Xem thiệp ngay'))
    await page.waitForURL(/#thiep$/)
    await assertOpenCard(page)
    t.eq(await page.locator('canvas').count(), 0, 'sang thiệp thì huỷ canvas')
    await page.goBack()
    await page.locator('canvas').waitFor()
    await wait(500)
    t.eq(await page.locator('canvas').count(), 1, 'Back từ thiệp về game có đúng 1 canvas')
    t.ok(!(await page.locator('.hoi-thoai').isVisible()), 'Back về game không chạy lại lời mở đầu')
    await page.goBack()
    await page.locator('.bia h1').waitFor()
    t.eq(await page.locator('canvas').count(), 0, 'Back về bìa thì huỷ canvas')
    await startGame(page, view)
    await wait(500)
    t.eq(await page.locator('canvas').count(), 1, 'chơi lại có đúng 1 canvas')

    // Ẩn tab rồi quay lại, kiểu chuyển app trên Zalo
    const hidden = v => page.evaluate(h => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h })
      document.dispatchEvent(new Event('visibilitychange'))
    }, v)
    const key = progressKey(null)
    const here = await tileOf(page, key)
    await hidden(true)
    await wait(200)
    await hidden(false)
    await wait(200)
    await walkTo(page, view, { x: here.x, y: here.y - 2 }, { key })
    t.note('ẩn tab rồi hiện lại, chạm vẫn đi được')

    // Mất context WebGL rồi lấy lại, gặp khi khoá máy
    const lost = await page.evaluate(async () => {
      const canvas = document.querySelector('canvas')
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
      const ext = gl?.getExtension('WEBGL_lose_context')
      if (!ext) return 'không có extension'
      ext.loseContext()
      await new Promise(r => setTimeout(r, 400))
      ext.restoreContext()
      await new Promise(r => setTimeout(r, 800))
      return gl.isContextLost() ? 'vẫn mất' : 'đã lấy lại'
    })
    t.note(`WEBGL_lose_context: ${lost}`)
    await shot(page, 's14-sau-mat-webgl')
    await walkTo(page, view, { x: here.x, y: here.y }, { key })
    t.note('sau mất WebGL, nhân vật vẫn đi được')
    await finish(t, e, 's14/back')

    // Mất WebGL mà máy không trả lại: sau 3 giây game tự dựng lại, không kéo người đã rời màn game quay về.
    const lose = p => p.evaluate(() => {
      const canvas = document.querySelector('canvas')
      const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl')
      gl.getExtension('WEBGL_lose_context').loseContext()
    })
    const lostLog = /WebGL Context lost|context.*lost/i
    e = await openPage(browser, view, { allow: [lostLog] })
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    await wait(100)
    const spot = await tileOf(page, key)
    const oldCanvas = await page.locator('canvas').elementHandle()
    await lose(page)
    await wait(1000)
    t.eq(await oldCanvas.evaluate(el => el.isConnected), true, 'chưa hết 3 giây thì còn chờ máy trả context')
    await page.waitForFunction(el => !el.isConnected, oldCanvas, { timeout: 5000 })
    await page.locator('canvas').waitFor()
    await wait(600)
    t.eq(await page.locator('canvas').count(), 1, 'dựng lại đúng 1 canvas')
    t.ok(await page.evaluate(() => { const c = document.querySelector('canvas'); return !(c.getContext('webgl2') ?? c.getContext('webgl')).isContextLost() }), 'canvas mới có context sống')
    await walkTo(page, view, { x: spot.x, y: spot.y - 2 }, { key })
    t.note('mất hẳn WebGL: 3 giây sau tự dựng lại, chạm vẫn đi được')
    await shot(page, 's14-mat-han-webgl')
    await finish(t, e, 's14/mat-han')

    e = await openPage(browser, view, { allow: [lostLog] })
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    await lose(page)
    await act(view, link(page, 'Xem thiệp ngay'))
    await page.waitForURL(/#thiep$/)
    await wait(3600)
    t.ok(/#thiep$/.test(page.url()) && await page.locator('.thiep').isVisible(), 'mất WebGL rồi sang thiệp thì ở lại thiệp')
    t.eq(await page.locator('canvas').count(), 0, 'không dựng game ngầm dưới thiệp')
    await finish(t, e, 's14/mat-han-roi-di')

    e = await openPage(browser, view, { allow: [lostLog] })
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    const hide = v => page.evaluate(h => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h })
      document.dispatchEvent(new Event('visibilitychange'))
    }, v)
    await hide(true)
    const hiddenCanvas = await page.locator('canvas').elementHandle()
    await lose(page)
    await wait(3600)
    t.ok(await hiddenCanvas.evaluate(el => el.isConnected), 'đang ẩn app thì không dựng lại trong nền')
    await hide(false)
    await wait(1000)
    t.ok(await hiddenCanvas.evaluate(el => el.isConnected), 'hiện lại thì đếm lại từ đầu')
    await page.waitForFunction(el => !el.isConnected, hiddenCanvas, { timeout: 5000 })
    await page.locator('canvas').waitFor()
    await finish(t, e, 's14/mat-han-luc-an')

    // Bấm Xem thiệp lúc Phaser còn đang tải: mạng chậm, người vội. Phải ở lại thiệp.
    e = await openPage(browser, view)
    page = e.page
    const slowly = (route, then = 'continue') => wait(1500).then(() => route[then]())
    await page.route('**/assets/game-*', route => slowly(route))
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await act(view, button(page, 'Bắt đầu chơi'))
    await act(view, link(page, 'Xem thiệp ngay'))
    await page.waitForURL(/#thiep$/)
    await assertOpenCard(page)
    await wait(3000)
    t.ok(/#thiep$/.test(page.url()), `đang tải game mà sang thiệp thì phải ở lại thiệp, URL: ${page.url()}`)
    t.ok(await page.locator('.thiep').isVisible(), 'thiệp còn hiện sau khi game tải xong')
    t.eq(await page.locator('canvas').count(), 0, 'không được có canvas chạy ngầm dưới thiệp')
    await shot(page, 's14-roi-di-luc-tai')
    await finish(t, e, 's14/roi-di')

    // Sang trang đọc lúc đang tải cũng vậy, rồi quay lại bìa bấm lại vẫn vào được game.
    e = await openPage(browser, view)
    page = e.page
    await page.route('**/assets/game-*', route => slowly(route))
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await act(view, button(page, 'Bắt đầu chơi'))
    await act(view, link(page, 'Đọc câu chuyện'))
    await page.waitForURL(/#cau-chuyen$/)
    await wait(3000)
    t.ok(/#cau-chuyen$/.test(page.url()), `đang tải game mà sang trang đọc thì phải ở lại, URL: ${page.url()}`)
    t.eq(await page.locator('canvas').count(), 0, 'không có canvas dưới trang đọc')
    await page.goBack()
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await finish(t, e, 's14/roi-di-doc')

    // Tải hỏng khi đã ở thiệp: không được đẩy người đọc sang màn lỗi.
    e = await openPage(browser, view, { allow: [/Failed to load resource/, /net::ERR/, /dynamically imported module/, /importing a module script failed/i] })
    page = e.page
    await page.route('**/assets/game-*', route => slowly(route, 'abort'))
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await act(view, button(page, 'Bắt đầu chơi'))
    await act(view, link(page, 'Xem thiệp ngay'))
    await assertOpenCard(page)
    await wait(3000)
    t.ok(/#thiep$/.test(page.url()), `tải hỏng lúc ở thiệp phải ở lại thiệp, URL: ${page.url()}`)
    t.ok(await page.locator('.thiep').isVisible(), 'tải hỏng lúc ở thiệp: thiệp còn hiện')
    await finish(t, e, 's14/hong-luc-o-thiep')

    // Rời đi khi Phaser đang dựng game (đã có canvas, art còn chậm): ở lại thiệp thì game bị huỷ, Back ngay thì về đúng game.
    for (const back of [false, true]) {
      e = await openPage(browser, view)
      page = e.page
      await page.route('**/art/sprites.png', route => slowly(route))
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      await startGame(page, view)
      await act(view, link(page, 'Xem thiệp ngay'))
      await assertOpenCard(page)
      if (back) await page.goBack()
      await wait(3000)
      t.eq(await page.locator('canvas').count(), back ? 1 : 0, `dựng game xong, ${back ? 'đã Back' : 'ở lại thiệp'}: số canvas`)
      t.eq(await page.locator('.thiep').isVisible(), !back, `dựng game xong, ${back ? 'đã Back' : 'ở lại thiệp'}: thiệp`)
      await finish(t, e, `s14/roi-di-luc-dung/${back ? 'back' : 'o-lai'}`)
    }
  },

  // Đi trọn map bằng chạm thật trên bản build, không hook.
  async s15(browser, t) {
    const view = PHONE
    const e = await openPage(browser, view)
    const { page } = e
    const key = progressKey(null)
    const started = Date.now()
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    await wait(100)
    for (const [i, m] of memories.entries()) {
      if (!(await readSaved(page, key))?.found.includes(m.id)) await walkTo(page, view, world.spots[m.spot], { key, collect: true })
      await closeAll(page, view)
      if (i % 3 === 2) await shot(page, `s15-het-nam-${(i + 1) / 3}`)
    }
    t.eq(await hudText(page), 'Trang 12/12', 'đi bộ nhặt đủ 12 trang')
    const gate = world.spots['gac-cua']
    const cur = await tileOf(page, key)
    const beside = pathBeside(baseGrid, cur, gate).at(-1) ?? cur
    await walkTo(page, view, beside, { key, from: cur })
    await tapXY(page, view, toScreen(view, beside, gate))
    await page.locator('.hoi-thoai').waitFor()
    await readDialogue(page, view)
    await wait(200)
    await tapXY(page, view, toScreen(view, beside, { x: 13, y: 15 }))
    await page.locator('.hoi-thoai').waitFor({ timeout: 20000 })
    await shot(page, 's15-san-khau')
    t.eq((await readDialogue(page, view)).length, ending.hallLines.length, 'số câu hội trường')
    await page.waitForURL(/#thiep$/)
    await act(view, page.locator('.mo-thiep'))
    await assertOpenCard(page)
    t.note(`đi trọn 12 trang tới thiệp bằng chạm thật hết ${Math.round((Date.now() - started) / 1000)} giây (máy test bấm liền tay)`)
    await finish(t, e, 's15')
  },

  // Ngoài danh sách được giao: máy DPR 3, chạm đóng hội thoại, gửi đúp, ô trống, trần số người.
  async s16(browser, t) {
    const hi = { ...PHONE, name: '390x800@3x', scale: 3 }
    let e = await openPage(browser, hi)
    let { page } = e
    const key = progressKey(null)
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, hi)
    await readDialogue(page, hi)
    await wait(100)
    const spot = { x: 13, y: 99 }
    await tapXY(page, hi, toScreen(hi, world.spots['xuat-phat'], spot))
    await waitArrive(page, key, spot)
    t.note('DPR 3: chạm vẫn đúng ô (13,99)')
    const doc = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, c: document.documentElement.clientHeight }))
    t.ok(doc.h <= doc.c, `game không được cuộn dọc: ${JSON.stringify(doc)}`)
    await finish(t, e, 's16/dpr3')

    // Cú chạm đóng hội thoại không được kéo nhân vật đi theo.
    e = await openPage(browser, PHONE)
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, PHONE)
    await page.locator('.hoi-thoai').waitFor()
    await wait(300)
    for (let i = 0; i < site.intro.lines.length + site.intro.dan.length; i++) {
      await tapXY(page, PHONE, { x: PHONE.width / 2, y: PHONE.height / 2 })
      await wait(320)
    }
    t.ok(!(await page.locator('.hoi-thoai').isVisible()), 'chạm canvas đọc hết lời mở đầu')
    await wait(1500)
    const pos = await readSaved(page, key)
    t.ok(same(pos, world.spots['xuat-phat']), `chạm đóng hội thoại kéo nhân vật tới ${JSON.stringify(pos)}`)
    await finish(t, e, 's16/cham-dong')

    // Feedback: ô trống không gửi, bấm đúp chỉ gửi một lần. RSVP: trần 5 người.
    d1('DELETE FROM feedback')
    e = await openPage(browser, PHONE)
    page = e.page
    let sent = 0
    await page.route('**/api/feedback', async route => {
      sent++
      await wait(400)
      await route.continue()
    })
    await page.goto(`${BASE}/m/${friend.token}/#thiep`)
    await assertOpenCard(page)
    const submit = page.locator('.luu-but').getByRole('button', { name: 'Gửi lời nhắn' })
    await page.locator('#luu-but').fill('    ')
    await act(PHONE, submit)
    await page.locator('#luu-but-loi').waitFor()
    t.eq(sent, 0, 'chỉ có dấu cách thì không gửi')
    const message = `Bấm đúp ${Date.now()}`
    await page.locator('#luu-but').fill(message)
    await submit.evaluate(btn => {
      btn.click()
      btn.click()
    })
    await page.getByText('Đã gửi. Cảm ơn').waitFor()
    t.eq(sent, 1, 'bấm đúp chỉ một request')
    t.eq(d1(`SELECT COUNT(*) AS n FROM feedback WHERE message = '${message}'`)[0].n, 1, 'bấm đúp chỉ một dòng D1')

    await act(PHONE, page.locator('label.o-chon', { hasText: 'Mình sẽ tới' }))
    const plus = page.getByRole('button', { name: 'Thêm một người' })
    for (let i = 0; i < 5; i++) await act(PHONE, plus)
    t.ok(await plus.isDisabled(), 'tới 5 người thì nút cộng phải tắt')
    t.eq(await page.locator('.dem-so').textContent(), '5', 'số hiển thị')
    await act(PHONE, button(page, 'Gửi câu trả lời'))
    await page.locator('.rsvp-xong').waitFor()
    t.eq(d1(`SELECT guests FROM rsvp WHERE token = '${friend.token}'`)[0]?.guests, 5, 'D1 lưu 5 người')
    await finish(t, e, 's16/form')
  },

  // Những lỗi tìm được khi soát: chạy trên bản build thật.
  async s17(browser, t) {
    const view = PHONE
    let e = await openPage(browser, view)
    let { page } = e

    // Bản nháp lưu bút không được sang trang khách khác trên cùng máy.
    await page.goto(`${BASE}/m/${friend.token}/#thiep`)
    await page.locator('#luu-but').fill('Tâm sự riêng của A')
    await page.locator('#ky-ten').fill('Khách A')
    for (const path of [`/m/${teacher.token}/#thiep`, '/#thiep']) {
      const other = await e.ctx.newPage()
      await other.goto(BASE + path)
      await other.locator('#luu-but').waitFor()
      t.eq(await other.locator('#luu-but').inputValue(), '', `nháp không sang ${path}`)
      t.eq(await other.locator('#ky-ten').inputValue(), '', `tên không sang ${path}`)
      await other.close()
    }
    await page.reload()
    t.eq(await page.locator('#luu-but').inputValue(), 'Tâm sự riêng của A', 'nháp của chính khách vẫn còn')
    await finish(t, e, 's17/nhap')

    // Ô RSVP theo vai, thiệp có tên người mời, lỗi lưu bút được cuộn tới.
    e = await openPage(browser, view, { allow: [/ERR_FAILED/] })
    page = e.page
    await page.goto(`${BASE}/m/${teacher.token}/#thiep`)
    await assertOpenCard(page)
    const labels = await page.locator('label.o-chon').allInnerTexts()
    t.eq(labels.join('|'), `${fill('{Ban} sẽ tới', teacher)}|${fill('Tiếc quá, {ban} bận', teacher)}`, 'ô RSVP của thầy cô')
    t.ok((await page.locator('.thiep-ky').innerText()) === fill(site.owner.name, teacher), 'thiệp có tên chủ sổ')
    await page.route('**/api/feedback', route => route.abort())
    await page.locator('#luu-but').fill('Lời chúc')
    await page.evaluate(() => {
      const btn = document.querySelector('.luu-but .nut:not(.dem-nut)')
      scrollTo(0, btn.getBoundingClientRect().bottom + scrollY - innerHeight + 4) // nút sát đáy màn, dòng lỗi rơi xuống dưới
    })
    await act(view, button(page, 'Gửi lời nhắn'))
    const failed = page.locator('.luu-but [role=alert]')
    await failed.waitFor()
    await wait(100)
    const box = await failed.boundingBox()
    t.ok(box.y >= 0 && box.y + box.height <= view.height + 1, `dòng lỗi lưu bút nằm trong khung: ${JSON.stringify(box)}`)
    await finish(t, e, 's17/thiep')

    // Trang đọc: không có câu chỉ đường, chú thích đứng sau thân bài khi không có ảnh.
    e = await openPage(browser, view)
    page = e.page
    await page.goto(`${BASE}/m/${teacher.token}/#cau-chuyen`)
    await page.locator('.doc-trang').first().waitFor()
    const read = await page.locator('.doc-cot').innerText()
    const allDan = [...site.intro.dan, ...zones.flatMap(z => [...(z.dan ?? []), ...z.npcs.flatMap(n => n.dan)])]
    for (const line of allDan) t.ok(!read.includes(fill(line, teacher)), `trang đọc in câu chỉ đường: ${line}`)
    t.ok(await page.locator('.doc-trang').evaluateAll(list => list.every(a => a.lastElementChild.className === 'chu-thich')), 'chú thích cuối trang khi không có ảnh')
    await finish(t, e, 's17/doc')

    // Rời giữa lời mở đầu: không lưu gì, quay lại đọc lại từ đầu.
    e = await openPage(browser, view)
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await page.locator('.hoi-thoai').waitFor()
    await act(view, link(page, 'Xem thiệp ngay'))
    await page.waitForURL(/#thiep$/)
    await page.locator('.thiep').waitFor()
    t.eq(await page.evaluate(k => localStorage.getItem(k), progressKey(null)), null, 'chưa đọc xong lời mở đầu thì chưa lưu tiến độ')
    await page.goBack()
    await page.locator('.hoi-thoai').waitFor()
    t.eq(await page.locator('.cau-noi').textContent(), fill(site.intro.lines[0], {}), 'quay lại đọc lại lời mở đầu')
    const said = await readDialogue(page, view)
    t.eq(said.length, site.intro.lines.length + site.intro.dan.length, 'đủ câu lời mở đầu')
    await page.waitForFunction(k => window.__saved[k], progressKey(null))
    await finish(t, e, 's17/mo-dau')

    // Kéo ngón tay trên map: game phải nhận được cú thả, không bị trình duyệt giành cử chỉ.
    e = await openPage(browser, view)
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    await wait(100)
    await page.evaluate(() => {
      window.__pointer = []
      const canvas = document.querySelector('canvas')
      for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => window.__pointer.push(type))
    })
    const cdp = await e.ctx.newCDPSession(page)
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', 195, 500)
    for (const y of [480, 440, 400, 350]) {
      await touch('touchMove', 195, y)
      await wait(16)
    }
    await touch('touchEnd')
    await wait(100)
    t.eq((await page.evaluate(() => window.__pointer)).join(), 'pointerup', 'kéo 150px trên map vẫn ra pointerup')
    t.eq(await page.evaluate(() => getComputedStyle(document.querySelector('.man')).touchAction), 'pinch-zoom', 'touch-action của map')
    await finish(t, e, 's17/keo')

    // Khi JS chính không chạy được vẫn có chữ đọc được; chạy được thì chữ chờ biến mất.
    e = await openPage(browser, view)
    page = e.page
    await page.route('**/assets/index-*.js', route => route.abort())
    await page.goto(`${BASE}/m/${friend.token}/`, { waitUntil: 'domcontentloaded' })
    const waiting = page.locator('#app .khong-js').first()
    t.ok((await waiting.innerText()).includes('25/11/2026'), 'chữ chờ có ngày lễ')
    t.eq(await waiting.evaluate(el => getComputedStyle(el).color), 'rgb(251, 251, 247)', 'chữ chờ màu --nhan trên nền --bia')
    await e.ctx.close()
    e = await openPage(browser, view)
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    t.eq(await page.locator('#app .khong-js').count(), 0, 'JS chạy thì bỏ chữ chờ')
    await finish(t, e, 's17/cho')

    // Header trang khách.
    const res = await fetch(`${BASE}/m/${friend.token}/`)
    t.eq(res.headers.get('x-robots-tag'), 'noindex, nofollow', 'X-Robots-Tag trang khách')
    t.eq(res.headers.get('referrer-policy'), 'no-referrer', 'Referrer-Policy trang khách')
    t.eq(res.headers.get('x-frame-options'), null, 'không có X-Frame-Options, Zalo/Messenger có thể nhúng iframe')

    // Bìa tràn viền, nút sát đáy, dấu thiệp trong khung lúc mở.
    for (const [width, height] of [[390, 664], [412, 732], [412, 915], [430, 932], [600, 900], [768, 1024]]) {
      const size = { name: `${width}x${height}`, width, height, touch: true }
      e = await openPage(browser, size)
      page = e.page
      await page.goto(`${BASE}/`)
      await page.locator('.bia h1').waitFor()
      const m = await page.evaluate(() => ({
        left: document.querySelector('.bia-anh img').getBoundingClientRect().left,
        gap: innerHeight - [...document.querySelectorAll('.bia-link a')].at(-1).getBoundingClientRect().bottom,
        over: document.documentElement.scrollWidth - innerWidth,
      }))
      t.ok(m.left <= 0, `${size.name}: ảnh bìa phủ kín, lệch ${m.left}`)
      t.eq(m.over, 0, `${size.name}: không cuộn ngang`)
      t.ok(m.gap < 12, `${size.name}: link đáy cách mép ${m.gap}px`)
      await e.ctx.close()
    }
    const short = { name: '390x664', width: 390, height: 664, touch: true }
    e = await openPage(browser, short)
    page = e.page
    await page.goto(`${BASE}/#thiep`)
    await page.locator('.thiep.dang-mo').waitFor()
    await assertOpenCard(page) // đo sau khi dấu hết phóng to 1,6 lần
    const seal = await page.locator('.thiep .dau').boundingBox()
    t.ok(seal.y >= 0 && seal.y + seal.height <= short.height, `con dấu trong khung lúc mở thiệp: ${JSON.stringify(seal)}`)
    await finish(t, e, 's17/mo-thiep')

    // Không còn dải tối vì canvas inline.
    e = await openPage(browser, view)
    page = e.page
    await page.goto(`${BASE}/`)
    await page.locator('.bia h1').waitFor()
    await startGame(page, view)
    await readDialogue(page, view)
    // Canvas làm tròn lên nên có thể dư 1-2px, phần đó bị cắt chứ không cuộn được.
    const layer = await page.evaluate(() => {
      const el = document.querySelector('.lop-game')
      el.scrollTop = 50
      return { over: el.scrollHeight - el.clientHeight, top: el.scrollTop }
    })
    t.ok(layer.over < 3, `canvas không còn dư dải inline: ${layer.over}px`)
    t.eq(layer.top, 0, '.lop-game không cuộn được')
    await finish(t, e, 's17/canvas')
    t.note('nháp theo token, ô RSVP theo vai, cuộn tới lỗi, trang đọc, rời lời mở đầu, kéo trên map, chữ chờ, header, bìa, dấu thiệp')
  },

  // Người đi vội, rời giữa trang, cửa hội trường: cần hook của vite dev.
  async s18(browser, t) {
    const view = PHONE
    const e = await openPage(browser, view)
    const { page } = e
    await devStart(page, view)
    const listen = () => page.evaluate(() => {
      window.__said = []
      const line = document.querySelector('.cau-noi')
      new MutationObserver(() => window.__said.push(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true })
    })
    await listen()
    const said = () => page.evaluate(() => window.__said)
    const told = async i => (await said()).filter(s => s === fill(zones[i].bridge, {})).length
    const flying = () => page.waitForFunction(() => window.__game.state().flying > 0, null, { timeout: 1500 }).then(() => true, () => false)
    const take = name => devGo(page, view, name)

    // Đóng trang chưa hết năm: có trang bay, chưa có câu nối.
    await page.evaluate(n => window.__game.teleport(n), 'n1-san-co')
    await page.locator('.trang-so').waitFor()
    await act(view, button(page, 'Kẹp vào sổ'))
    t.ok(await flying(), 'đóng trang 1 phải có trang bay chỉ đường')
    await take('n1-bang-tin')
    t.eq(await told(0), 0, 'chưa sang năm 2 thì chưa có câu nối')

    // Sang năm kế tiếp mà thiếu trang: nghe câu nối đúng một lần.
    await take('n2-tra-da')
    t.eq(await told(0), 1, 'người đi vội vẫn nghe câu nối năm 1')
    await take('n1-ban')
    await take('n2-tra-da')
    t.eq(await told(0), 1, 'qua lại ranh giới không nghe lại')
    // Quay lại nhặt nốt: đã nghe rồi thì chỉ có trang bay.
    await page.evaluate(n => window.__game.teleport(n), 'n1-ghe-da')
    await page.locator('.trang-so').waitFor()
    await act(view, button(page, 'Kẹp vào sổ'))
    t.ok(await flying(), 'đóng trang cuối năm đã nghe câu nối: có trang bay')
    await devSettle(page, view)
    t.eq(await told(0), 1, 'đóng trang cuối năm không nghe lại câu nối')

    for (const name of ['n2-quan-tra', 'n2-ky-tuc', 'n3-thu-thu']) await take(name)
    t.eq(await told(1), 1, 'câu nối năm 2')
    t.ok((await said()).includes(fill(zones[1].dan[0], {})), 'câu nối đọc kèm câu chỉ đường')

    // Rời giữa trang: trang chưa tính, quay lại mở lại đúng trang, đóng thì mới tính.
    const before = (await devState(page)).found.length
    await page.evaluate(n => window.__game.teleport(n), 'n3-thu-vien')
    await page.locator('.trang-so').waitFor()
    t.eq((await readSaved(page, progressKey(null))).found.length, before, 'trang đang đọc chưa được tính')
    await act(view, link(page, 'Xem thiệp ngay'))
    await page.waitForURL(/#thiep$/)
    await page.goBack()
    await page.locator('.trang-so').waitFor()
    await page.waitForFunction(() => window.__game)
    t.eq(await page.locator('#trang-so-ten').textContent(), fill(zones[2].memories[0].title, {}), 'quay lại mở lại đúng trang')
    t.eq((await devState(page)).found.length, before, 'mở lại vẫn chưa tính')
    await act(view, button(page, 'Kẹp vào sổ'))
    await wait(50)
    t.eq((await devState(page)).found.length, before + 1, 'đóng trang mới tính')
    await devSettle(page, view)

    // Rời giữa trang rồi tải lại, kiểu app bị hệ thống giết.
    await page.evaluate(n => window.__game.teleport(n), 'n3-giang-duong')
    await page.locator('.trang-so').waitFor()
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await wait(100)
    await page.reload()
    await startGame(page, view)
    await page.locator('.trang-so').waitFor()
    t.eq(await page.locator('#trang-so-ten').textContent(), fill(zones[2].memories[1].title, {}), 'bị giết app giữa trang: mở lại đúng trang')
    await act(view, button(page, 'Kẹp vào sổ'))
    await page.waitForFunction(() => window.__game)
    await devSettle(page, view)
    t.eq((await devState(page)).found.length, before + 2, 'đóng trang sau khi tải lại được tính')
    await listen()

    // Năm 4, gác cửa khi thiếu trang chỉ đường bằng trang bay.
    await take('n4-co-giao')
    t.eq(await told(2), 1, 'câu nối năm 3 khi sang năm 4 mà thiếu trang')
    await devGo(page, view, 'gac-cua')
    await tapTileDev(page, view, world.spots['gac-cua'])
    await page.locator('.hoi-thoai').waitFor()
    t.ok((await page.locator('.cau-noi').textContent()).includes('thiếu 1 trang'), 'gác cửa báo thiếu đúng số')
    await readDialogue(page, view)
    t.ok(await flying(), 'gác cửa nói xong có trang bay chỉ về trang còn thiếu')
    await devSettle(page, view)

    // Trang thứ 8: cửa mở ngay, đi thẳng bằng phím qua cửa vào hội trường.
    t.ok(!(await devState(page)).door, 'bảy trang thì cửa còn đóng')
    await take('n4-loi-cau')
    t.ok((await devState(page)).door, 'đóng trang thứ 8 thì cửa mở ngay')
    await devGo(page, view, 'gac-cua')
    await tapTileDev(page, view, { x: 14, y: 19 })
    await page.waitForFunction(() => { const s = window.__game.state(); return s.x === 14 && s.y === 19 && !s.moving })
    await page.keyboard.down('ArrowUp')

    // Năm 4 không có năm sau: người đi vội nghe câu nối đúng ở cửa, chưa vào hội trường, chưa thay áo.
    await page.locator('.hoi-thoai').waitFor()
    await page.keyboard.up('ArrowUp')
    t.eq(await page.locator('.cau-noi').textContent(), fill(zones[3].bridge, {}), 'câu nối năm 4 ở cửa khi thiếu trang')
    const atDoor = await devState(page)
    t.ok(atDoor.y === world.hallDoor.y + 1 && atDoor.zone !== 'hoi-truong' && !atDoor.frame.startsWith('hero-cn'), 'nghe câu nối khi còn đứng ở cửa')
    await shot(page, 's18-cau-noi-nam-4')
    await page.waitForFunction(() => window.__game.state().flying === 0, null, { timeout: 3000 }) // trang bay của trang 8 chưa hết
    await readDialogue(page, view)
    t.ok(!(await flying()), 'ở cửa không có trang bay chỉ ngược ra ngoài')
    await page.keyboard.down('ArrowUp')
    await page.waitForFunction(() => window.__game.state().zone === 'hoi-truong', null, { timeout: 5000 })
    await page.keyboard.up('ArrowUp')
    await page.locator('.hoi-thoai').waitFor({ timeout: 8000 })
    t.eq(await page.locator('.cau-noi').textContent(), fill(ending.hallLines[0], {}), 'không nghe lại câu nối, lên sân khấu')
    await finish(t, e, 's18')
  },

  async s13(browser, t) {
    d1('DELETE FROM feedback')
    const post = (path, body, headers = { 'Content-Type': 'application/json' }) => fetch(BASE + path, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) })
    t.eq((await post('/api/rsvp', { token: 'aaaaaaaaaa', attending: true, guests: 0 })).status, 404, 'token đúng dạng, không có trang')
    t.eq((await post('/api/rsvp', { token: friend.token, attending: true, guests: 6 })).status, 400, 'guests 6')
    t.eq((await post('/api/rsvp', { token: 'X', attending: true })).status, 400, 'token sai dạng')
    t.eq((await post('/api/feedback', { message: 'x' }, { 'Content-Type': 'text/plain' })).status, 415, 'không phải JSON')
    t.eq((await post('/api/feedback', { message: 'x'.repeat(9000) })).status, 413, 'quá 8 KB')
    t.eq((await post('/api/feedback', { message: 'bot', website: 'http://spam' })).status, 200, 'bẫy bot trả 200')
    t.eq(d1(`SELECT COUNT(*) AS n FROM feedback WHERE message = 'bot'`)[0].n, 0, 'bẫy bot không ghi')
    const codes = []
    for (let i = 0; i < 6; i++) codes.push((await post('/api/feedback', { message: `rate ${i}` })).status)
    t.eq(codes.join(), '200,200,200,200,200,429', 'giới hạn 5 lần/giờ')
    t.eq((await fetch(`${BASE}/api/feedback`)).status, 405, 'GET bị từ chối')
    t.note(`mã trả về rate limit: ${codes.join()}`)
  },
}

function guestNpcTile() {
  // Cùng công thức với scene: thư và NPC trùng ô thì NPC đứng sang ô kế bên.
  return pathBeside(baseGrid, world.spots['ghe-da'], world.spots['ghe-da']).at(-1)
}

function guestGrid() {
  const npc = guestNpcTile()
  return { ...baseGrid, blocked: (x, y) => baseGrid.blocked(x, y) || (x === npc.x && y === npc.y) }
}

function walkFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walkFiles(join(dir, e.name)) : [join(dir, e.name)]))
}

function sizeReport() {
  const sum = list => list.reduce((n, x) => n + x.size, 0)
  const gz = file => gzipSync(readFileSync(file)).length
  const dist = join(tmp, 'dist')
  const assets = readdirSync(join(dist, 'assets')).map(f => join(dist, 'assets', f))
  const row = list => list.map(x => `${new URL(x.url).pathname} ${(x.size / 1024).toFixed(1)}KB`).join(', ')
  const out = {
    biaKB: +(sum(metrics.cover ?? []) / 1024).toFixed(1),
    biaTep: row(metrics.cover ?? []),
    gameThemKB: +(sum(metrics.game ?? []) / 1024).toFixed(1),
    gameTep: row(metrics.game ?? []),
    gzipAssetsKB: Object.fromEntries(assets.map(f => [f.split('/').at(-1), +(gz(f) / 1024).toFixed(1)])),
  }
  return out
}

// ------------------------------------------------------------------ chạy
async function main() {
  const createdGuests = !existsSync(GUESTS)
  let browser
  const onSignal = () => {
    cleanup(createdGuests)
    process.exit(130)
  }
  process.on('SIGINT', onSignal)
  process.on('SIGTERM', onSignal)
  try {
    if (createdGuests) {
      writeFileSync(GUESTS, JSON.stringify(SAMPLE_GUESTS, null, 2))
      mkdirSync(join(PHOTOS, 'qa-huong'), { recursive: true })
      cpSync(join(ROOT, 'public/og.png'), join(PHOTOS, 'qa-huong/qa-1.png'))
    }
    run('npm', ['run', 'build'], { SITE_URL: 'https://qa.invalid' })
    guests = JSON.parse(readFileSync(GUESTS, 'utf8'))
    friend = guests.find(g => g.letter && !g.fastInvite)
    teacher = guests.find(g => g.fastInvite)
    tricky = guests.find(g => g.id === 'qa-tiem') ?? friend
    if (!friend || !teacher) throw new Error('guests.json cần 1 khách có thư và 1 khách fastInvite')

    // Bản sao riêng: agent khác build lại dist cũng không đổi thứ đang test.
    tmp = mkdtempSync(join(tmpdir(), 'qa-duanbimat-'))
    cpSync(join(ROOT, 'dist'), join(tmp, 'dist'), { recursive: true })
    run(wrangler, ['d1', 'migrations', 'apply', 'duanbimat', '--local', `--persist-to=${tmp}/state`])
    const api = serve(wrangler, ['pages', 'dev', join(tmp, 'dist'), `--port=${API_PORT}`, '--ip=127.0.0.1', `--persist-to=${tmp}/state`, '--binding=IP_SALT=qa-salt', '--inspector-port=9339'])
    await waitHttp(`${BASE}/`, api)
    const dev = serve(vite, ['--port', String(DEV_PORT), '--strictPort', '--host', '127.0.0.1'])
    await waitHttp(`${DEV}/`, dev)

    mkdirSync(SHOTS, { recursive: true })
    for (const f of readdirSync(SHOTS)) if (f.startsWith('qa-FAIL-')) rmSync(join(SHOTS, f))
    browser = await launch()
    const names = Object.keys(scenarios).filter(n => !only.length || only.includes(n))
    for (const name of names) {
      const t = new Checks()
      const started = Date.now()
      try {
        await scenarios[name](browser, t)
      } catch (err) {
        t.fails.push(`dừng giữa chừng: ${err.message.split('\n').slice(0, 4).join(' ')}`)
        for (const ctx of browser.contexts()) {
          for (const page of ctx.pages()) await page.screenshot({ path: join(SHOTS, `qa-FAIL-${name}.png`) }).catch(() => {})
          await ctx.close().catch(() => {})
        }
      }
      const pass = !t.fails.length
      results.push({ name, pass, ms: Date.now() - started, fails: t.fails, notes: t.notes })
      console.log(`${pass ? 'PASS' : 'FAIL'} ${name} (${((Date.now() - started) / 1000).toFixed(0)}s)`)
      for (const f of t.fails) console.log(`  x ${f}`)
      for (const n of t.notes) console.log(`  - ${n}`)
    }
    console.log(`\nLỗi console/uncaught trên mọi kịch bản: ${allErrors.length}`)
    for (const line of allErrors) console.log(`  ${line}`)
    console.log(`Lỗi cố ý gây ra, đã bỏ qua: ${expectedErrors.size} loại`)
    for (const line of expectedErrors) console.log(`  ${line}`)
    if (metrics.cover || metrics.game) console.log(`\nDung lượng: ${JSON.stringify(sizeReport(), null, 2)}`)
  } finally {
    await browser?.close().catch(() => {})
    cleanup(createdGuests)
  }
  process.exit(results.every(r => r.pass) ? 0 : 1)
}

await main()
