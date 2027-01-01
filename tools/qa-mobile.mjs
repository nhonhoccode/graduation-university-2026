// Đo giao diện ở cỡ điện thoại thật, trên Chromium thật có bật chế độ cảm ứng.
//
// Vì sao phải có script riêng: khách chính của cuốn sổ mở link trong trình duyệt nhúng của Zalo và
// Messenger — gần như 100% là điện thoại dọc, nhiều máy còn là Android tầm thấp. Mấy lỗi nặng nhất
// ở cỡ đó (tràn ngang, nút bé hơn đầu ngón tay, chữ 10px) KHÔNG hiện ra khi xem trên laptop, và
// cũng không hiện ra khi chỉ đọc CSS: chúng là kết quả của layout thật sau khi font đã nạp.
//
//   node tools/qa-mobile.mjs                    # cần một server đang chạy ở 8788
//   node tools/qa-mobile.mjs --url http://127.0.0.1:8795
//   node tools/qa-mobile.mjs --anh              # chụp màn hình ra private/qa-mobile/
//
// Ba cỡ máy, chọn theo máy khách thật chứ không theo cỡ tròn:
//   360×640  Android tầm thấp, vẫn còn rất nhiều ở Việt Nam — cỡ CHẬT NHẤT phải chịu được
//   390×844  iPhone 12…16 (cỡ phổ biến nhất hiện nay)
//   414×896  iPhone Plus/Max đời cũ, và phần lớn Android màn lớn
import { launch } from './browser.mjs'
import { mkdirSync } from 'node:fs'

const dolArg = (ten, mac) => {
  const i = process.argv.indexOf(ten)
  return i > -1 ? process.argv[i + 1] : mac
}
const GOC = dolArg('--url', 'http://127.0.0.1:8788').replace(/\/+$/, '')
const chupAnh = process.argv.includes('--anh')

const MAY = [
  { ten: 'Android 360', viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 },
  { ten: 'iPhone 390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 },
  { ten: 'Android 414', viewport: { width: 414, height: 896 }, deviceScaleFactor: 2.6 },
]

// 24px là ngưỡng BẮT BUỘC của WCAG 2.2 mục 2.5.8; 44px là mức Apple khuyên và là cỡ đầu ngón tay
// thật. Dưới 24 tính là lỗi, từ 24 đến 44 chỉ nhắc.
const PHAI = 24
const NEN = 44
// Dưới 12px thì chữ tiếng Việt mất dấu khi màn hình bẩn hoặc người đọc hơi lớn tuổi.
const CHU_MIN = 12

let soLoi = 0, soNhac = 0
const bao = (dat, chu) => { if (!dat) soLoi++; console.log(`  ${dat ? '✓' : '✗ LỖI'}  ${chu}`) }
const nhac = chu => { soNhac++; console.log(`  ·  nhắc: ${chu}`) }

// Chạy TRONG trang: đo sau khi layout đã xong, nên bắt được cả thứ do JS dựng ra.
function doTrangTrongBrowser() {
  const nhinThay = el => {
    const s = getComputedStyle(el)
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return false
    // Bẫy spam (`.o-bay`) và mọi thứ aria-hidden được đặt ở left:-9999px: vẫn có kích thước thật
    // nên getBoundingClientRect đo ra bình thường, nhưng khách không bao giờ thấy. Không lọc thì
    // probe báo oan đúng hai "ô nhập liệu quá nhỏ" mỗi lần chạy.
    if (r.right < 0 || r.bottom < 0) return false
    if (el.closest('[aria-hidden=true]')) return false
    return true
  }

  // WCAG 2.5.8 miễn ngưỡng 24px cho link nằm GIỮA một câu ("inline target"): không thể nới một từ
  // trong đoạn văn mà không phá cách chữ chảy. Mấy link ghi nguồn giấy phép thuộc loại này, nên
  // tính chúng là lỗi là tính sai luật.
  const trongCau = el => {
    if (el.tagName !== 'A') return false
    const cha = el.parentElement
    if (!cha) return false
    if (!/^(P|SPAN|LI|SMALL|FIGCAPTION|DD|DT|TD)$/.test(cha.tagName)) return false
    // Có chữ khác cùng dòng với nó thì đúng là nằm trong câu.
    return [...cha.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
  }

  // Tràn ngang: so chiều rộng nội dung với khung nhìn. documentElement mới là thước đúng —
  // body có thể bị cắt bởi overflow:hidden mà vẫn còn phần tử chọc ra ngoài.
  const rongKhung = document.documentElement.clientWidth
  const tranNgang = Math.max(
    document.documentElement.scrollWidth,
    document.body?.scrollWidth ?? 0,
  ) - rongKhung

  // Phần tử nào chọc ra khỏi lề phải. Bỏ qua thứ được cố ý đặt ngoài màn (trang sổ chờ lật, menu
  // trượt): dấu hiệu là nó nằm trong một khối có overflow ẩn.
  const trongKhoiCat = el => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.overflowX === 'hidden' || s.overflowX === 'clip' || s.overflow === 'hidden') return true
    }
    return false
  }
  const choc = []
  for (const el of document.querySelectorAll('body *')) {
    if (!nhinThay(el) || trongKhoiCat(el)) continue
    const r = el.getBoundingClientRect()
    if (r.right > rongKhung + 1 || r.left < -1) {
      choc.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 40),
        left: Math.round(r.left), right: Math.round(r.right),
      })
    }
  }

  // Đường dẫn ngắn tới phần tử, để báo cáo chỉ thẳng được chỗ phải sửa.
  const loi = el => {
    const bit = []
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      bit.unshift(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') +
        (e.className ? '.' + e.className.toString().trim().split(/\s+/)[0] : ''))
    }
    return bit.slice(-3).join(' > ')
  }

  // Nút và link bấm được: đo cả vùng bấm thật (có thể nở ra bằng padding của phần tử con).
  const beNho = [], hoiNho = []
  const BAM = 'button, a[href], [role=button], input, select, summary, [tabindex]:not([tabindex="-1"])'
  for (const el of document.querySelectorAll(BAM)) {
    if (!nhinThay(el) || el.disabled || trongCau(el)) continue
    const r = el.getBoundingClientRect()
    const nho = Math.min(r.width, r.height)
    const ten = `${el.tagName.toLowerCase()}${el.className ? '.' + el.className.toString().trim().split(/\s+/)[0] : ''}`
    const muc = { ten, loi: loi(el), w: Math.round(r.width), h: Math.round(r.height), chu: (el.textContent || '').trim().slice(0, 24) }
    if (nho < 24) beNho.push(muc)
    else if (nho < 44) hoiNho.push(muc)
  }

  // Ba chỗ CỐ Ý giữ 11px. Khai ra ở đây thay vì hạ ngưỡng xuống 11px cho cả trang: hạ ngưỡng là
  // mất luôn khả năng bắt một nhãn 11px mới lọt vào sau này.
  //
  //  .tam-brand-date     chỉ 11px ở đúng màn ≤360px, và chỉ để thanh đầu trang không tràn. Đây là
  //                      ngày lễ, đã in to ở nhiều chỗ khác trong thiệp.
  //  .snake-game-stat    "ĐIỂM · KỶ LỤC · CẤP" — nhãn in hoa đứng cạnh con số to; người chơi đọc
  //                      con số, nhãn chỉ để biết cột nào là cột nào.
  //  .quality-eyebrow    "Trước khi vào" — dòng mồi phía trên tiêu đề hộp thoại, không mang tin.
  const MIEN = ['.tam-brand-date', '.snake-game-stat', '.quality-eyebrow']

  // Chữ quá nhỏ. Chỉ tính phần tử CÓ chữ thật, không tính khối bọc.
  const chuNho = []
  for (const el of document.querySelectorAll('body *')) {
    if (!nhinThay(el)) continue
    const tuMinh = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())
    if (!tuMinh) continue
    if (MIEN.some(m => el.closest(m))) continue
    const px = parseFloat(getComputedStyle(el).fontSize)
    if (px && px < 12) {
      chuNho.push({ px: +px.toFixed(1), loi: loi(el), chu: el.textContent.trim().slice(0, 30) })
    }
  }

  // Các khối nổi trên sân trường đều position:absolute và neo theo góc, nên KHÔNG có layout nào
   // đẩy chúng ra khi một khối phình to. Nới cỡ chữ một nhãn là nó lặng lẽ trùm lên nút bên cạnh —
   // đã xảy ra đúng một lần với .hall-status đè nút "Âm thanh" (ghi trong experience-map.css).
  // Vì vậy phải đo đè nhau bằng toạ độ thật, không tin vào mắt nhìn ảnh chụp.
  const NOI = '.stage-top,.scene-label,.controls,.corner-note,.replay-flight,.walk-toggle,' +
    '.graduation-action,.story-launch,.flyover,.hall-status,.hall-continue,.move-pad,.gesture,.walk-panel,' +
    '.explore-tools,.walking-tip,.explore-feedback,.page-action'
  const khoi = [...document.querySelectorAll(NOI)].filter(nhinThay)
  const deNhau = []
  for (let i = 0; i < khoi.length; i++) for (let j = i + 1; j < khoi.length; j++) {
    const a = khoi[i], b = khoi[j]
    if (a.contains(b) || b.contains(a)) continue
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    const ngang = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left)
    const doc = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
    // Chừa 2px: viền và bóng đổ chạm nhẹ nhau không phải lỗi.
    if (ngang > 2 && doc > 2) {
      deNhau.push({ a: loi(a), b: loi(b), ngang: Math.round(ngang), doc: Math.round(doc) })
    }
  }

  return { rongKhung, tranNgang, choc: choc.slice(0, 8), beNho, hoiNho: hoiNho.slice(0, 12),
    chuNho: chuNho.slice(0, 14), deNhau: deNhau.slice(0, 8) }
}

const browser = await launch()
if (chupAnh) mkdirSync('private/qa-mobile', { recursive: true })

for (const may of MAY) {
  console.log(`\n━━ ${may.ten}  (${may.viewport.width}×${may.viewport.height}, dpr ${may.deviceScaleFactor}) ━━`)
  const ctx = await browser.newContext({
    ...may,
    isMobile: true,       // bật meta viewport như máy thật
    hasTouch: true,       // để matchMedia('(pointer: coarse)') đúng — gate chất lượng dựa vào nó
    locale: 'vi-VN',
    userAgent: 'Mozilla/5.0 (Linux; Android 11; SM-A125F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36',
  })

  for (const [ten, duong, cho] of [
    ['bìa + cuốn sổ', '/', 1800],
    ['sân trường', '/san-truong', 4000],
    ['trang quản lý', '/quan-ly-thiep', 1200],
  ]) {
    const page = await ctx.newPage()
    const loiConsole = []
    page.on('console', m => { if (m.type() === 'error') loiConsole.push(m.text().slice(0, 120)) })
    page.on('pageerror', e => loiConsole.push('pageerror: ' + String(e).slice(0, 120)))

    await page.goto(GOC + duong, { waitUntil: 'load' })
    await page.waitForTimeout(cho)

    console.log(`\n  ${ten}  ${duong}`)
    const d = await page.evaluate(doTrangTrongBrowser)

    bao(d.rongKhung === may.viewport.width,
      `khung nhìn đúng ${may.viewport.width}px (đo được ${d.rongKhung})`)
    bao(d.tranNgang <= 1, `không tràn ngang${d.tranNgang > 1 ? ` — thừa ${d.tranNgang}px` : ''}`)
    for (const c of d.choc) console.log(`        chọc ra: <${c.tag} class="${c.cls}"> left ${c.left} right ${c.right}`)

    bao(d.beNho.length === 0, `mọi nút ≥ ${PHAI}px (ngưỡng bắt buộc WCAG 2.5.8)`)
    for (const b of d.beNho) console.log(`        ${b.w}×${b.h}  "${b.chu}"  ${b.loi}`)
    if (d.hoiNho.length) {
      nhac(`${d.hoiNho.length} nút trong khoảng ${PHAI}–${NEN}px (bấm được nhưng chưa thoải mái)`)
      for (const b of d.hoiNho) console.log(`        ${b.w}×${b.h}  "${b.chu}"  ${b.loi}`)
    }

    bao(d.chuNho.length === 0, `không có chữ dưới ${CHU_MIN}px`)
    for (const c of d.chuNho) console.log(`        ${c.px}px  "${c.chu}"  ${c.loi}`)

    bao(d.deNhau.length === 0, 'không khối nổi nào đè lên nhau')
    for (const o of d.deNhau) console.log(`        đè ${o.ngang}×${o.doc}px:  ${o.a}\n                  ↕  ${o.b}`)

    bao(loiConsole.length === 0, `console sạch${loiConsole.length ? ' — ' + loiConsole[0] : ''}`)

    // Riêng sân trường: kiểm nó có tự vào mức nhẹ trên máy cảm ứng, và đo khung hình.
    if (duong === '/san-truong') {
      const thang = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
      bao(thang, 'trang nhận ra đây là máy cảm ứng (pointer: coarse)')
      const map = await page.evaluate(() => typeof window.__map === 'object' && window.__map !== null)
      if (map) {
        const fps = await page.evaluate(() => new Promise(ok => {
          let n = 0; const t0 = performance.now()
          const d = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(d) : ok(+(n / ((performance.now() - t0) / 1000)).toFixed(1)) }
          requestAnimationFrame(d)
        }))
        const tri = await page.evaluate(() => window.__map.sceneStats?.tri ?? null)
        console.log(`        ${fps} fps, ${tri ? (tri / 1000).toFixed(0) + 'k tam giác' : 'chưa đọc được số tam giác'} (SwiftShader — máy thật có GPU sẽ cao hơn)`)

        // PHẢI vào tận chế độ đi dạo mới đo được. Bảng điều khiển, nút di chuyển, khối "đã tìm
        // thấy", dòng mách nước — tất cả chỉ dựng ra sau khi bấm "Đi dạo trong trường", nên đo ở
        // trạng thái vừa mở trang là bỏ sót đúng cái phần khách bấm nhiều nhất.
        await page.evaluate(() => window.__map.enterWalk?.())
        await page.waitForTimeout(2500)
        const w = await page.evaluate(doTrangTrongBrowser)
        console.log(`\n  sân trường · đang đi dạo`)
        bao(w.tranNgang <= 1, `không tràn ngang${w.tranNgang > 1 ? ` — thừa ${w.tranNgang}px` : ''}`)
        bao(w.beNho.length === 0, `mọi nút ≥ ${PHAI}px`)
        for (const b of w.beNho) console.log(`        ${b.w}×${b.h}  "${b.chu}"  ${b.loi}`)
        if (w.hoiNho.length) {
          nhac(`${w.hoiNho.length} nút trong khoảng ${PHAI}–${NEN}px`)
          for (const b of w.hoiNho) console.log(`        ${b.w}×${b.h}  "${b.chu}"  ${b.loi}`)
        }
        bao(w.chuNho.length === 0, `không có chữ dưới ${CHU_MIN}px`)
        for (const c of w.chuNho) console.log(`        ${c.px}px  "${c.chu}"  ${c.loi}`)
        bao(w.deNhau.length === 0, 'không khối nổi nào đè lên nhau')
        for (const o of w.deNhau) console.log(`        đè ${o.ngang}×${o.doc}px:  ${o.a}\n                  ↕  ${o.b}`)
      }
    }

    if (chupAnh) {
      const ten2 = `${may.viewport.width}-${duong.replace(/\W+/g, '') || 'bia'}.png`
      await page.screenshot({ path: `private/qa-mobile/${ten2}`, fullPage: false })
    }
    await page.close()
  }
  await ctx.close()
}

await browser.close()
console.log(`\n━━ ${soLoi === 0 ? 'KHÔNG CÓ LỖI' : soLoi + ' LỖI'}, ${soNhac} chỗ đáng nhắc ━━`)
process.exit(soLoi === 0 ? 0 : 1)
