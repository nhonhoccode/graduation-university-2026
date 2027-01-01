// npm run quan-ly → mở http://127.0.0.1:5199 để sửa danh sách khách bằng giao diện.
// Chỉ chạy trên máy anh (127.0.0.1): danh sách khách nằm trong private/, không bao giờ lên mạng.
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const GUESTS = 'private/guests.json'
const PORT = 5199
const GROUPS = ['friend', 'teacher', 'family']

const load = () => (existsSync(GUESTS) ? JSON.parse(readFileSync(GUESTS, 'utf8')) : [])

// Kiểm phần trang này sửa được; phần còn lại (thư riêng, ảnh, npc) build-guests kiểm tiếp.
export function check(list) {
  if (!Array.isArray(list)) return 'Dữ liệu phải là danh sách'
  const ids = new Set()
  for (const g of list) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) return 'Mỗi khách phải là một khối'
    if (typeof g.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(g.id)) return `Mã khách "${g.id}" chỉ được chữ thường không dấu, số, gạch nối`
    if (ids.has(g.id)) return `Trùng mã khách: ${g.id}`
    ids.add(g.id)
    if (typeof g.name !== 'string' || !g.name.trim()) return `Khách ${g.id} chưa có tên`
    for (const f of ['call', 'self', 'note']) if (g[f] !== undefined && typeof g[f] !== 'string') return `${g.id}: ${f} phải là chữ`
    if (g.group !== undefined && !GROUPS.includes(g.group)) return `${g.id}: nhóm phải là ${GROUPS.join(', ')}`
  }
  return null
}

function save(list) {
  if (existsSync(GUESTS)) copyFileSync(GUESTS, `${GUESTS}.bak`) // lưu nhầm thì lấy lại bản trước
  const tmp = `${GUESTS}.${process.pid}.tmp`
  writeFileSync(tmp, `${JSON.stringify(list, null, 2)}\n`, { mode: 0o600 })
  renameSync(tmp, GUESTS)
}

const build = () => new Promise(res => {
  const p = spawn('npm', ['run', 'build'], { env: process.env })
  let log = ''
  p.stdout.on('data', d => { log += d }); p.stderr.on('data', d => { log += d })
  p.on('close', code => res({ ok: code === 0, log: log.slice(-4000) }))
})

const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' })
  res.end(typeof body === 'string' ? body : JSON.stringify(body))
}

function serve() {
  const page = readFileSync(new URL('./quan-ly.html', import.meta.url), 'utf8')
  createServer(async (req, res) => {
    // Chặn trang web lạ đang mở trong trình duyệt gọi ngầm vào đây.
    // Kiểm Host trước: request GET cùng origin thì trình duyệt KHÔNG gửi Origin, nên nếu chỉ kiểm
    // Origin thì một trang lạ dùng DNS rebinding (tên miền trỏ về 127.0.0.1) đọc được /api/khach —
    // tức toàn bộ private/guests.json: tên, lời nhắn riêng, thư riêng và mọi token.
    const host = req.headers.host
    if (host !== `127.0.0.1:${PORT}` && host !== `localhost:${PORT}`) return send(res, 403, { error: 'Không cho phép' })
    const origin = req.headers.origin
    if (origin && origin !== `http://127.0.0.1:${PORT}` && origin !== `http://localhost:${PORT}`) return send(res, 403, { error: 'Không cho phép' })
    try {
      if (req.method === 'GET' && req.url === '/') return send(res, 200, page, 'text/html; charset=utf-8')
      if (req.method === 'GET' && req.url === '/api/khach') return send(res, 200, { list: load(), site: process.env.SITE_URL ?? '' })
      if (req.method === 'POST' && req.url === '/api/khach') {
        let raw = ''
        for await (const c of req) { raw += c; if (raw.length > 1e6) return send(res, 413, { error: 'Quá lớn' }) }
        const list = JSON.parse(raw)
        const err = check(list)
        if (err) return send(res, 400, { error: err })
        save(list)
        return send(res, 200, { ok: true })
      }
      if (req.method === 'POST' && req.url === '/api/build') return send(res, 200, await build())
      send(res, 404, { error: 'Không có' })
    } catch (e) {
      send(res, 500, { error: e.message })
    }
  }).listen(PORT, '127.0.0.1', () => console.log(`Trang quản lý khách: http://127.0.0.1:${PORT}  (Ctrl+C để tắt)`))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) serve()
