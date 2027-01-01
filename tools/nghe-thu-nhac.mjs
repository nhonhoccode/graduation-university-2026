// Kết xuất HỘP NHẠC TỔNG HỢP (đường lùi) ra tệp WAV để nghe thử. Nhạc chính là bản thu sẵn
// public/audio/nhac-noel.m4a — mở thẳng tệp đó mà nghe, không cần script này.
//
// Nhạc dựng bằng Web Audio nên không có tệp nào sẵn để nghe. Script này chạy đúng mã thật của
// src/san-truong/hop-nhac.js trong trình duyệt, nhưng thay AudioContext bằng OfflineAudioContext
// — tức dựng ra sóng âm y hệt lúc khách nghe, chỉ khác là ghi ra tệp thay vì ra loa.
//
//   node tools/nghe-thu-nhac.mjs [đường/dẫn/ra.wav]
//
// Mặc định ghi vào /tmp/nhac-nen-thu.wav. ĐỪNG ghi vào thư mục dự án: tệp này chỉ để nghe thử,
// lọt vào dist là khách phải tải thêm vài MB cho thứ không ai mở.
import { writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { launch } from './browser.mjs'

const RA = process.argv[2] || '/tmp/nhac-nen-thu.wav'
const GIAY = 40
const TAN_SO = 44100
const KIEU = { '.js': 'text/javascript', '.html': 'text/html' }

// Máy chủ tí hon: trình duyệt không import được ES module qua file:// (bị CORS chặn).
const goc = process.cwd()
const may = createServer(async (req, res) => {
  const duong = normalize(decodeURIComponent(req.url.split('?')[0]))
  if (duong.includes('..')) { res.writeHead(403).end(); return }
  if (duong === '/') { res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>thu</title>'); return }
  if (duong === '/favicon.ico') { res.writeHead(204).end(); return }   // không chặn thì console đỏ một dòng vô nghĩa
  try {
    const noi = await readFile(join(goc, duong))
    res.writeHead(200, { 'content-type': KIEU[extname(duong)] || 'application/octet-stream' }).end(noi)
  } catch { res.writeHead(404).end() }
})
await new Promise(ok => may.listen(0, '127.0.0.1', ok))
const cong = may.address().port

const trinhDuyet = await launch()
const trang = await trinhDuyet.newPage()
trang.on('console', m => m.type() === 'error' && console.error('  trình duyệt:', m.text()))

const ket = await trang.goto(`http://127.0.0.1:${cong}/`).then(() => trang.evaluate(async ({ giay, tanSo }) => {
  const { createHopNhac } = await import('/src/san-truong/hop-nhac.js')
  const off = new OfflineAudioContext(2, tanSo * giay, tanSo)

  // nhac-nen.js chỉ chạy khi ctx.state === 'running', mà OfflineAudioContext luôn báo 'suspended'.
  // Không bọc lại được bằng Object.create: phương thức gốc đòi đúng receiver thật.
  const gia = {
    state: 'running',
    get currentTime() { return off.currentTime },
    get sampleRate() { return off.sampleRate },
    get destination() { return off.destination },
    createGain: () => off.createGain(),
    createOscillator: () => off.createOscillator(),
    createBiquadFilter: () => off.createBiquadFilter(),
    createConvolver: () => off.createConvolver(),
    createBuffer: (a, b, c) => off.createBuffer(a, b, c),
    createBufferSource: () => off.createBufferSource(),
    resume: () => Promise.resolve(),
  }
  window.AudioContext = function () { return gia }

  createHopNhac().batDau()
  const buf = await off.startRendering()
  const trai = buf.getChannelData(0), phai = buf.getChannelData(1)

  let dinh = 0, tong = 0
  for (let i = 0; i < trai.length; i++) {
    const t = Math.abs(trai[i]), p = Math.abs(phai[i])
    if (t > dinh) dinh = t
    if (p > dinh) dinh = p
    tong += trai[i] * trai[i] + phai[i] * phai[i]
  }

  // WAV 16-bit PCM, hai kênh xen kẽ.
  const n = trai.length
  const mang = new ArrayBuffer(44 + n * 4)
  const dv = new DataView(mang)
  const chu = (vt, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(vt + i, s.charCodeAt(i)) }
  chu(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); chu(8, 'WAVEfmt ')
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true)
  dv.setUint32(24, tanSo, true); dv.setUint32(28, tanSo * 4, true)
  dv.setUint16(32, 4, true); dv.setUint16(34, 16, true)
  chu(36, 'data'); dv.setUint32(40, n * 4, true)
  for (let i = 0; i < n; i++) {
    dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, trai[i])) * 32767, true)
    dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, phai[i])) * 32767, true)
  }

  let nhiPhan = ''
  const byte = new Uint8Array(mang)
  for (let i = 0; i < byte.length; i += 8192) nhiPhan += String.fromCharCode(...byte.subarray(i, i + 8192))
  return { wav: btoa(nhiPhan), dinh, rms: Math.sqrt(tong / (n * 2)) }
}, { giay: GIAY, tanSo: TAN_SO }))

await trinhDuyet.close()
may.close()

writeFileSync(RA, Buffer.from(ket.wav, 'base64'))

const dB = v => (v > 0 ? (20 * Math.log10(v)).toFixed(1) : '-∞')
console.log(`nghe-thu-nhac: ${RA}  (${GIAY}s, ${TAN_SO} Hz, 2 kênh)`)
console.log(`  đỉnh ${dB(ket.dinh)} dBFS   trung bình ${dB(ket.rms)} dBFS`)
if (ket.dinh >= 1) console.error('  CẢNH BÁO: vỡ tiếng, đỉnh chạm trần 0 dBFS')
else if (ket.dinh < 0.002) console.error('  CẢNH BÁO: gần như im lặng, kiểm lại giai điệu')
