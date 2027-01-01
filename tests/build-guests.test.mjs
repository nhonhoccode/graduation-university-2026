// Chạy script thật trong thư mục tạm, kiểm cả mã thoát và file sinh ra.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const TOOLS = fileURLToPath(new URL('../tools/', import.meta.url))
const TEMPLATE = `<!doctype html><html lang="vi"><head>
<title>Sổ lưu bút</title>
<meta property="og:title" content="Chung">
<meta content="Mô tả > chung" property='og:description'>
<meta property="og:image" content="/og.png">
<script type="module" crossorigin src="/assets/index-abc.js"></script>
</head><body><div id="app"></div></body></html>`

function project(t, { guests, files = {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'build-guests-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const write = (p, text) => {
    mkdirSync(dirname(join(dir, p)), { recursive: true })
    writeFileSync(join(dir, p), text)
  }
  write('dist/index.html', TEMPLATE)
  write('dist/assets/index-abc.js', 'console.log("app")')
  // Dự án thật luôn có wrangler.toml với database_id hợp lệ; check-content kiểm nó trước khi deploy.
  write('wrangler.toml', 'name = "duanbimat"\ndatabase_id = "0f9a1c3d-2b4e-4a6f-8c1d-5e7a9b0c2d4f"\n')
  if (guests) write('private/guests.json', JSON.stringify(guests, null, 2))
  for (const [p, text] of Object.entries(files)) write(p, text)
  const run = (tool = 'build-guests.mjs', env = { SITE_URL: 'https://thiep.example/' }) => {
    const { SITE_URL: _, ...base } = process.env
    const r = spawnSync(process.execPath, [join(TOOLS, tool)], { cwd: dir, env: { ...base, ...env }, encoding: 'utf8' })
    return { code: r.status, out: r.stdout + r.stderr }
  }
  return {
    dir, run, write,
    read: p => readFileSync(join(dir, p), 'utf8'),
    has: p => existsSync(join(dir, p)),
    list: () => JSON.parse(readFileSync(join(dir, 'private/guests.json'), 'utf8')),
  }
}

const guestData = html => JSON.parse(/<script type="application\/json" id="guest-data">(.*?)<\/script>/s.exec(html)[1])
const attr = (html, key) => new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)">`).exec(html)?.[1]

test('thiếu guests.json: build vẫn xong, chỉ có trang vãng lai, có nhắc', t => {
  const p = project(t)
  const r = p.run()
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /chưa có private\/guests\.json/)
  assert.ok(!p.has('dist/m'))
  assert.ok(!p.read('dist/index.html').includes('guest-data'))
})

test('sinh token đúng định dạng, chạy lại không đổi token, không đổi file', t => {
  const p = project(t, { guests: [{ id: 'huong', name: 'Hương' }, { id: 'an', name: 'An' }] })
  assert.equal(p.run().code, 0)
  const first = p.list()
  for (const g of first) assert.match(g.token, /^[a-z2-7]{10}$/)
  assert.notEqual(first[0].token, first[1].token)
  const before = p.read('private/guests.json')
  const page = p.read(`dist/m/${first[0].token}/index.html`)
  const mtime = statSync(join(p.dir, 'private/guests.json')).mtimeMs

  const again = p.run()
  assert.equal(again.code, 0, again.out)
  assert.equal(p.read('private/guests.json'), before)
  assert.equal(statSync(join(p.dir, 'private/guests.json')).mtimeMs, mtime, 'không ghi lại khi không có gì mới')
  assert.equal(p.read(`dist/m/${first[0].token}/index.html`), page)
  assert.deepEqual(readdirSync(join(p.dir, 'private')).sort(), ['guests.json', 'links.csv'], 'không để sót file tạm')
})

test('thêm khách mới giữ token cũ, xoá khách thì trang biến mất', t => {
  const p = project(t, { guests: [{ id: 'a', name: 'Ánh' }] })
  p.run()
  const [{ token }] = p.list()
  p.write('private/guests.json', JSON.stringify([...p.list(), { id: 'b', name: 'Bình' }]))
  assert.equal(p.run().code, 0)
  const [a, b] = p.list()
  assert.equal(a.token, token)
  p.write('private/guests.json', JSON.stringify([b]))
  assert.equal(p.run().code, 0)
  assert.ok(!p.has(`dist/m/${token}/index.html`))
})

test('dữ liệu nhúng chỉ gồm field UI cần, có mặc định', t => {
  const p = project(t, {
    guests: [{ id: 'bi-mat-noi-bo', name: 'Hương', phone: '0909', internal: 'xyz', npc: { spot: 'thu-vien', lines: ['Chào'], extra: 'lộ' } }],
  })
  assert.equal(p.run().code, 0)
  const [g] = p.list()
  const html = p.read(`dist/m/${g.token}/index.html`)
  assert.deepEqual(guestData(html), {
    token: g.token,
    name: 'Hương',
    call: 'bạn',
    self: 'mình',
    group: 'friend',
    npc: { spot: 'thu-vien', lines: ['Chào'], sprite: 'npc-khach' },
    photos: [],
    fastInvite: false,
  })
  for (const leak of ['bi-mat-noi-bo', '0909', 'xyz', 'lộ']) assert.ok(!html.includes(leak), leak)
})

test('tên và thư độc hại không phá HTML, không chèn được script', t => {
  const name = `A"><script>alert(1)</script>$&$\`'`
  const letter = `</script><script>alert(2)</script><!-- \u2028 \u2029 &`
  const p = project(t, { guests: [{ id: 'x', name, letter, note: '</SCRIPT >' }] })
  const r = p.run()
  assert.equal(r.code, 0, r.out)
  const html = p.read(`dist/m/${p.list()[0].token}/index.html`)
  assert.equal(html.match(/<script/gi).length, 2, 'chỉ có script gốc và guest-data')
  assert.ok(!html.includes('\u2028') && !html.includes('\u2029'))
  const data = guestData(html)
  assert.equal(data.name, name)
  assert.equal(data.letter, letter)
  assert.equal(data.note, '</SCRIPT >')
  assert.equal(attr(html, 'og:title'), `Thiệp mời bạn A&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;$&amp;$\`&#39;`)
})

test('meta: thay og cũ, thêm noindex, og:image tuyệt đối, không trùng thẻ', t => {
  const p = project(t, { guests: [{ id: 'h', name: 'Hùng', call: 'thầy' }] })
  assert.equal(p.run().code, 0)
  const { token } = p.list()[0]
  const html = p.read(`dist/m/${token}/index.html`)
  assert.equal(attr(html, 'og:title'), 'Thiệp mời thầy Hùng')
  assert.match(attr(html, 'og:description'), /25\/11\/2026/)
  assert.equal(attr(html, 'og:image'), 'https://thiep.example/og.png')
  assert.equal(attr(html, 'og:url'), `https://thiep.example/m/${token}/`)
  assert.equal(attr(html, 'robots'), 'noindex')
  for (const key of ['og:title', 'og:description', 'og:image']) assert.equal(html.split(key).length, 2, key)
  const root = p.read('dist/index.html')
  assert.equal(attr(root, 'og:image'), 'https://thiep.example/og.png')
  assert.ok(!root.includes('noindex'))
  assert.ok(html.indexOf('guest-data') < html.indexOf('</head>'))
})

test('thiếu SITE_URL thì cảnh báo, SITE_URL sai thì dừng', t => {
  const p = project(t, { guests: [{ id: 'h', name: 'Hùng' }] })
  const r = p.run('build-guests.mjs', {})
  assert.equal(r.code, 0)
  assert.match(r.out, /thiếu SITE_URL/)
  assert.match(p.read('private/links.csv'), /"\/m\/[a-z2-7]{10}\/"/)
  assert.equal(p.run('build-guests.mjs', { SITE_URL: 'thiep.example' }).code, 1)
})

test('ảnh: copy đúng chỗ, đổi thành URL, không copy thứ không phải ảnh, thiếu ảnh thì cảnh báo', t => {
  const p = project(t, {
    guests: [{ id: 'huong', name: 'Hương', photos: ['huong 1.webp', 'mat-tich.jpg'] }],
    files: {
      'private/photos/huong/huong 1.webp': 'anh',
      'private/photos/huong/index.html': 'đè trang',
      'private/photos/huong/.DS_Store': 'rác',
      'secret.webp': 'bí mật',
    },
  })
  symlinkSync(join(p.dir, 'secret.webp'), join(p.dir, 'private/photos/huong/link.webp'))
  const r = p.run()
  assert.equal(r.code, 0, r.out)
  assert.match(r.out, /không thấy ảnh/)
  const { token } = p.list()[0]
  const dir = `dist/m/${token}`
  assert.equal(p.read(`${dir}/huong 1.webp`), 'anh')
  assert.deepEqual(readdirSync(join(p.dir, dir)).sort(), ['huong 1.webp', 'index.html'])
  assert.deepEqual(guestData(p.read(`${dir}/index.html`)).photos, [`/m/${token}/huong%201.webp`])
})

test('tên ảnh và id chống path traversal, không ghi gì khi lỗi', t => {
  for (const guest of [
    { id: 'a', name: 'A', photos: ['../../guests.json'] },
    { id: 'a', name: 'A', photos: ['..\\x.webp'] },
    { id: 'a', name: 'A', photos: ['/etc/passwd'] },
    { id: 'a', name: 'A', photos: ['.an.webp'] },
    { id: 'a', name: 'A', photos: ['x/../y.webp'] },
    { id: 'a', name: 'A', photos: ['index.html'] },
    { id: 'a', name: 'A', photos: [1] },
    { id: '../..', name: 'A' },
    { id: 'a/b', name: 'A' },
  ]) {
    const p = project(t, { guests: [guest] })
    const before = p.read('private/guests.json')
    const r = p.run()
    assert.equal(r.code, 1, JSON.stringify(guest))
    assert.equal(p.read('private/guests.json'), before)
    assert.ok(!p.has('dist/m'))
  }
})

test('id trùng, token sai, thiếu field bắt buộc, sai kiểu, JSON hỏng thì dừng', t => {
  const token = 'abcdefgh23'
  for (const [guests, msg] of [
    [[{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }], /id trùng: a/],
    [[{ id: 'a', name: 'A', token: 'SAI' }], /token sai/],
    [[{ id: 'a', name: 'A', token }, { id: 'b', name: 'B', token }], /token trùng/],
    [[{ id: 'a' }], /thiếu name/],
    [[{ name: 'A' }], /id/],
    [[{ id: 'a', name: '   ' }], /thiếu name/],
    [[{ id: 'a', name: 'A', call: 1 }], /call/],
    [[{ id: 'a', name: 'A', fastInvite: 'yes' }], /fastInvite/],
    [[{ id: 'a', name: 'A', npc: { lines: 'x' } }], /npc/],
    [{ id: 'a' }, /mảng/],
  ]) {
    const p = project(t, { guests })
    const r = p.run()
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, msg)
  }
  const p = project(t, { files: { 'private/guests.json': '{ hỏng' } })
  assert.equal(p.run().code, 1)
  assert.equal(p.read('private/guests.json'), '{ hỏng', 'không ghi đè file người dùng đang sửa dở')
})

test('links.csv: tên có nháy kép, link đầy đủ, chỉ chủ máy đọc được', t => {
  const p = project(t, { guests: [{ id: 'a', name: 'Anh "Tư", 7' }] })
  assert.equal(p.run().code, 0)
  const csv = p.read('private/links.csv')
  assert.ok(csv.includes(`"Anh ""Tư"", 7","https://thiep.example/m/${p.list()[0].token}/"`), csv)
  assert.equal(statSync(join(p.dir, 'private/links.csv')).mode & 0o777, 0o600)
})

test('thiếu dist/index.html thì dừng', t => {
  const p = project(t)
  rmSync(join(p.dir, 'dist/index.html'))
  assert.equal(p.run().code, 1)
})

test('dist chứa private/ thì dừng', t => {
  const p = project(t, { files: { 'dist/private/guests.json': '[]' } })
  assert.equal(p.run().code, 1)
  const q = project(t, { files: { 'dist/assets/links.csv': 'x' } })
  assert.equal(q.run().code, 1)
})

test('bundle chứa tên khách hoặc token thì dừng', t => {
  const name = project(t, { guests: [{ id: 'h', name: 'Hương' }], files: { 'dist/assets/chunk.js': 'const g={name:"Hương"}' } })
  const r = name.run()
  assert.equal(r.code, 1)
  assert.match(r.out, /chunk\.js chứa tên khách h/)

  const token = project(t, { guests: [{ id: 'h', name: 'Hương', token: 'abcdefgh23' }], files: { 'dist/assets/chunk.js': 'x="abcdefgh23"' } })
  assert.equal(token.run().code, 1)

  const root = project(t, { guests: [{ id: 'h', name: 'Tuyết Mai' }], files: { 'dist/index.html': TEMPLATE.replace('Sổ lưu bút', 'Tuyết Mai') } })
  assert.equal(root.run().code, 1)
})

test('không báo động giả: tên ngắn trùng biến minify, tên nằm trong chữ khác, tên trùng nội dung story', t => {
  const p = project(t, {
    guests: [{ id: 'a', name: 'An' }, { id: 'b', name: 'Hà' }, { id: 'c', name: 'Minh' }],
    files: {
      'dist/assets/index-abc.js': 'var An=1;const Hàng="x";const s="{Minh} đi cùng";',
      'src/content/story.js': 'export const x = "{Minh} đi cùng"',
    },
  })
  const r = p.run()
  assert.equal(r.code, 0, r.out)
})

test('build cảnh báo [MẪU], check-content chặn deploy', t => {
  const p = project(t, { files: { 'src/content/story.js': `const a = '[MẪU] x', b = '[MẪU] y'` } })
  const build = p.run()
  assert.equal(build.code, 0)
  assert.match(build.out, /còn 2 chỗ \[MẪU\]/)
  const check = p.run('check-content.mjs')
  assert.equal(check.code, 1)
  assert.match(check.out, /còn 2 chỗ \[MẪU\]/)

  p.write('src/content/story.js', `const a = 'thật'`)
  assert.equal(p.run('check-content.mjs').code, 0)
  rmSync(join(p.dir, 'src/content/story.js'))
  assert.equal(p.run('check-content.mjs').code, 1, 'không có story.js thì không được coi là sạch')
})

test('check-content từ chối deploy khi SITE_URL không phải https tuyệt đối, và chỉ cách đặt', t => {
  const p = project(t, { files: { 'src/content/story.js': 'sach' } })
  for (const url of [undefined, '', '   ', 'thiep.example', 'http://thiep.example', '//thiep.example', 'https://', 'https:///x', 'https:thiep.example']) {
    const check = p.run('check-content.mjs', url === undefined ? {} : { SITE_URL: url })
    assert.equal(check.code, 1, String(url))
    assert.match(check.out, /SITE_URL=https:/, String(url))
  }
  assert.equal(p.run('check-content.mjs', { SITE_URL: 'https://thiep.example' }).code, 0)
  assert.equal(p.run('check-content.mjs', { SITE_URL: 'https://x.pages.dev/' }).code, 0)
})

// Chưa điền database_id thì `wrangler d1 migrations apply` mới chết, sau khi đã build xong.
// Chặn sớm cho nhanh và nói đúng lệnh cần chạy.
test('check-content từ chối deploy khi wrangler.toml chưa có database_id thật', t => {
  const p = project(t, { files: { 'src/content/story.js': 'sach' } })
  for (const id of ['THAY-BANG-D1-DATABASE-ID-THAT', '', 'khong-phai-uuid', '0f9a1c3d-2b4e-4a6f-8c1d']) {
    p.write('wrangler.toml', `name = "duanbimat"\ndatabase_id = "${id}"\n`)
    const check = p.run('check-content.mjs')
    assert.equal(check.code, 1, id)
    assert.match(check.out, /wrangler d1 create duanbimat/, id)
  }
  rmSync(join(p.dir, 'wrangler.toml'))
  assert.equal(p.run('check-content.mjs').code, 1, 'thiếu hẳn wrangler.toml cũng phải chặn')

  p.write('wrangler.toml', 'name = "duanbimat"\ndatabase_id = "0F9A1C3D-2B4E-4A6F-8C1D-5E7A9B0C2D4F"\n')
  assert.equal(p.run('check-content.mjs').code, 0, 'UUID viết hoa vẫn hợp lệ')
})

test('check-content báo cùng lúc [MẪU] và SITE_URL, không bắt sửa từng lần', t => {
  const p = project(t, { files: { 'src/content/story.js': "'[MẪU] x'" } })
  const check = p.run('check-content.mjs', {})
  assert.equal(check.code, 1)
  assert.match(check.out, /\[MẪU\]/)
  assert.match(check.out, /SITE_URL/)
})

test('npm run deploy có migration trước khi đẩy trang, build ép target cũ', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
  const steps = scripts.deploy.split(' && ')
  assert.equal(steps[0], 'node tools/check-content.mjs')
  assert.ok(steps.indexOf('wrangler d1 migrations apply duanbimat --remote') > 0)
  assert.ok(steps.indexOf('wrangler d1 migrations apply duanbimat --remote') < steps.findIndex(s => s.startsWith('wrangler pages deploy')))
  assert.match(scripts.build, /--target es2018/)
})

test('người nhà: og:title chỉ có vai, không ghép tên', t => {
  const p = project(t, { guests: [{ id: 'bo', name: 'Tuấn', call: 'bố', self: 'con', group: 'family' }] })
  assert.equal(p.run().code, 0)
  const [{ token }] = p.list()
  assert.equal(attr(p.read(`dist/m/${token}/index.html`), 'og:title'), 'Thiệp mời bố')
})

test('cảnh báo khi gọi thầy, cô, ba, mẹ mà quên group', t => {
  const p = project(t, {
    guests: [
      { id: 'thay', name: 'Hùng', call: 'thầy' },
      { id: 'me', name: 'Mẹ', call: 'Mẹ', group: 'friend' },
      { id: 'ba', name: 'Ba', call: 'ba' },
      { id: 'co', name: 'Lan', call: 'cô', group: 'teacher' },
      { id: 'ban', name: 'An' },
    ],
  })
  const { code, out } = p.run()
  assert.equal(code, 0)
  assert.match(out, /thay: gọi là "thầy"/)
  assert.match(out, /me: gọi là "Mẹ"/)
  assert.match(out, /ba: gọi là "ba"/)
  assert.doesNotMatch(out, /co: gọi là/)
  assert.doesNotMatch(out, /ban: gọi là/)
})

test('ảnh khách quá 500 KB thì cảnh báo, vẫn copy', t => {
  const p = project(t, {
    guests: [{ id: 'an', name: 'An', photos: ['to.jpg', 'vua.jpg'] }],
    files: { 'private/photos/an/to.jpg': 'x'.repeat(500_001), 'private/photos/an/vua.jpg': 'x'.repeat(500_000) },
  })
  const { code, out } = p.run()
  assert.equal(code, 0)
  assert.match(out, /an: to\.jpg nặng hơn 500 KB/)
  assert.doesNotMatch(out, /vua\.jpg nặng/)
  assert.equal(statSync(join(p.dir, `dist/m/${p.list()[0].token}/to.jpg`)).size, 500_001)
})
