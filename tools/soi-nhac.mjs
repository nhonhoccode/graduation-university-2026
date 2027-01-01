// Soi một tệp âm thanh: dài bao lâu, to cỡ nào, có lặng thừa ở đầu/cuối không.
//
//   node tools/soi-nhac.mjs public/audio/nhac-noel.m4a
//
// Dùng để làm ba việc, đều là thứ nghe tai không đo được chắc:
//  1. ĐẶT ÂM LƯỢNG CHO ĐÚNG. Mỗi bản thu một mức to khác nhau. Biết trung bình (RMS) bao nhiêu
//     dBFS mới tính được hệ số phát cho ra mức nền mong muốn, thay vì chỉnh mò.
//  2. BẮT LẶNG THỪA Ở CUỐI. Bản tải về của nhạc nền có 1,84 giây lặng cuối tệp — cứ mỗi vòng lặp
//     là hụt mất một nhịp rưỡi, nghe như máy bị đơ.
//  3. XÁC NHẬN TRÌNH DUYỆT GIẢI MÃ ĐƯỢC. Tệp mã hoá hỏng vẫn mở được bằng trình phát trên máy
//     nhưng decodeAudioData thì ném lỗi; ở đây giải mã bằng chính trình duyệt nên sát thực tế.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'
import { launch } from './browser.mjs'

const tep = resolve(process.argv[2] || 'public/audio/nhac-noel.m4a')
const KIEU = { '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg' }

const may = createServer(async (req, res) => {
  if (req.url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>soi</title>')
  if (req.url === '/favicon.ico') return res.writeHead(204).end()
  try { res.writeHead(200, { 'content-type': KIEU[extname(tep)] || 'application/octet-stream' }).end(await readFile(tep)) }
  catch (e) { res.writeHead(404).end(String(e)) }
})
await new Promise(ok => may.listen(0, '127.0.0.1', ok))
const cong = may.address().port

const trinhDuyet = await launch()
const trang = await trinhDuyet.newPage()
let ket
try {
  await trang.goto(`http://127.0.0.1:${cong}/`)
  ket = await trang.evaluate(async url => {
    let buf
    try { buf = await new AudioContext().decodeAudioData(await (await fetch(url)).arrayBuffer()) }
    catch (e) { return { loi: String(e && e.message || e) } }
    const sr = buf.sampleRate
    let dinh = 0, tong = 0
    const kenh = []
    for (let k = 0; k < buf.numberOfChannels; k++) kenh.push(buf.getChannelData(k))
    const to = i => { let m = 0; for (const d of kenh) { const v = Math.abs(d[i]); if (v > m) m = v } return m }
    for (let i = 0; i < kenh[0].length; i++) {
      const v = to(i)
      if (v > dinh) dinh = v
      tong += v * v
    }
    const nguong = dinh * 0.01   // −40 dB so với đỉnh
    let dau = 0; while (dau < kenh[0].length && to(dau) < nguong) dau++
    let cuoi = kenh[0].length - 1; while (cuoi > 0 && to(cuoi) < nguong) cuoi--
    return {
      giay: buf.duration, sr, soKenh: buf.numberOfChannels, dinh,
      rms: Math.sqrt(tong / kenh[0].length),
      langDau: dau / sr, langCuoi: (kenh[0].length - 1 - cuoi) / sr,
    }
  }, `http://127.0.0.1:${cong}/am-thanh`)
} finally {
  await trinhDuyet.close()
  may.close()
}

if (ket.loi) {
  console.error(`soi-nhac: trình duyệt KHÔNG giải mã được ${basename(tep)} — ${ket.loi}`)
  process.exit(1)
}

const dB = v => (v > 0 ? (20 * Math.log10(v)).toFixed(1) : '-∞')
console.log(`${basename(tep)}: ${ket.giay.toFixed(2)}s  ${ket.sr} Hz  ${ket.soKenh} kênh`)
console.log(`  đỉnh ${dB(ket.dinh)} dBFS   trung bình ${dB(ket.rms)} dBFS`)
console.log(`  lặng đầu ${ket.langDau.toFixed(2)}s   lặng cuối ${ket.langCuoi.toFixed(2)}s`)
if (ket.langCuoi > 0.5) console.error(`  CẢNH BÁO: lặng cuối ${ket.langCuoi.toFixed(2)}s — mỗi vòng lặp sẽ hụt chừng đó`)
if (ket.dinh >= 0.999) console.error('  CẢNH BÁO: đỉnh chạm trần, có thể đã vỡ tiếng từ khâu mã hoá')
