// Hộp nhạc tổng hợp (đường lùi khi bản thu tải lỗi) dựng bằng Web Audio nên không có tệp nào để nghe thử. Thay vào đó dựng một
// AudioContext giả, cho nhạc "chạy", rồi soi đúng những thứ đã hỏng thật trong lúc làm:
//   - gõ sai tên nốt → CAO_DO[ten] là undefined → frequency = NaN → trình duyệt ném lỗi hoặc im
//   - đổi nhịp 3/4 sang 4/4 mà quên sửa chỗ đếm ô nhịp → hợp âm nền lệch khỏi giai điệu
//   - lục lạc rải quá nốt cuối → nghe như còn một tiếng lẻ sau khi nhạc đã dứt
import test from 'node:test'
import assert from 'node:assert/strict'

const thamSo = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} })

function dungContextGia() {
  const song = []   // mỗi dao động: tần số + lúc bắt đầu
  const lac = []    // mỗi tiếng lục lạc: lúc bắt đầu
  const noi = n => { n.connect = d => d; return n }
  const ctx = {
    currentTime: 0,
    sampleRate: 48000,
    state: 'running',
    destination: noi({}),
    createGain: () => noi({ gain: thamSo() }),
    createBiquadFilter: () => noi({ type: '', frequency: thamSo(), Q: thamSo() }),
    createConvolver: () => noi({ buffer: null }),
    createBuffer: (kenh, dai) => ({ getChannelData: () => new Float32Array(dai) }),
    createOscillator: () => noi({
      type: '', frequency: thamSo(), detune: thamSo(),
      start(khi) { song.push({ tan: this.frequency.value, khi }) }, stop() {},
    }),
    createBufferSource: () => noi({
      buffer: null,
      start(khi) { lac.push(khi) }, stop() {},
    }),
    resume: () => Promise.resolve(),
  }
  return { ctx, song, lac }
}

// Cho nhạc chạy đúng một lượt rồi chặn lại: setTimeout thật sẽ giữ tiến trình test không thoát.
async function chayMotLuot() {
  const { ctx, song, lac } = dungContextGia()
  const timeoutThat = globalThis.setTimeout
  const kho = new Map()
  globalThis.window = { AudioContext: function () { return ctx } }
  globalThis.sessionStorage = { getItem: k => kho.get(k) ?? null, setItem: (k, v) => kho.set(k, v) }
  let hen = null
  globalThis.setTimeout = (fn, ms) => { hen = ms; return 0 }
  globalThis.clearTimeout = () => {}
  try {
    const { createHopNhac } = await import('../src/san-truong/hop-nhac.js')
    createHopNhac().batDau()
  } finally {
    globalThis.setTimeout = timeoutThat
    delete globalThis.window
    delete globalThis.sessionStorage
  }
  return { song, lac, hen }
}

const { song, lac, hen } = await chayMotLuot()

test('không nốt nào sai tên — tần số đều là số dương', () => {
  assert.ok(song.length > 0, 'không có dao động nào được hẹn, nhạc im')
  const hong = song.filter(s => !Number.isFinite(s.tan) || s.tan <= 0)
  assert.deepEqual(hong, [], 'có nốt gõ sai tên trong CAO_DO')
})

test('mọi nốt nằm trong tầm nghe được của hộp nhạc', () => {
  // Bội âm cao nhất là 4,97 lần nốt gốc. G5 × 4,97 ≈ 3,9 kHz — còn xa trần 20 kHz.
  const cao = song.filter(s => s.tan > 8000)
  assert.deepEqual(cao, [], 'có bội âm vượt quá vùng dễ chịu')
  const thap = song.filter(s => s.tan < 100)
  assert.deepEqual(thap, [], 'có nốt nền tụt quá thấp, loa điện thoại không kêu')
})

test('lục lạc rải đều và dứt trước khi nhạc hết', () => {
  assert.ok(lac.length > 50, `chỉ có ${lac.length} tiếng lục lạc, chưa thành nhịp`)
  const khoangCach = lac.slice(1).map((v, i) => +(v - lac[i]).toFixed(4))
  assert.deepEqual([...new Set(khoangCach)], [0.25], 'lục lạc không đều theo móc đơn')
  const hetNhac = Math.max(...song.map(s => s.khi))
  assert.ok(Math.max(...lac) < hetNhac, 'còn tiếng lục lạc lẻ sau nốt cuối')
})

test('hợp âm nền khớp ô nhịp, không lệch', () => {
  // Nốt nền chơi ở quãng tám dưới (tan / 2) nên tách được khỏi giai điệu bằng ngưỡng tần số.
  const soONhip = song.filter(s => s.tan < 220).length / 2   // mỗi ô nhịp hai sóng tam giác
  assert.equal(soONhip, 16, `đếm được ${soONhip} ô nhịp, "Jingle Bells" phải đúng 16`)
})

// Giai điệu viết theo trí nhớ thì sai lúc nào không biết — lần đầu dựng bài này đã thừa hẳn một
// nốt E ở câu "one-horse open sleigh". Chuỗi dưới đây chép từ các bản dạy đàn phổ thông
// (piano-keyboard-guide, tonestro, hoffmanacademy), giọng Đô trưởng, hai lượt điệp khúc.
const DIEP_KHUC = (
  'E E E  E E E  E G C D  E  F F F F  F E E E E  D D E D  G ' +
  'E E E  E E E  E G C D  E  F F F F  F E E E E  G G F D  C'
).split(/\s+/).join(' ')

test('giai điệu khớp bản "Jingle Bells" phổ thông', () => {
  // Giai điệu nằm trọn quãng tám 5 (523–784 Hz). Bội âm đều ≥ 1046 Hz, nốt nền ≤ 196 Hz,
  // nên lọc theo dải tần là tách được đúng nốt gốc của giai điệu, không lẫn thứ gì.
  const TEN = { 523.25: 'C', 587.33: 'D', 659.25: 'E', 698.46: 'F', 783.99: 'G' }
  const choi = song
    .filter(s => s.tan > 500 && s.tan < 800)
    .sort((a, b) => a.khi - b.khi)
    .map(s => TEN[s.tan])
  assert.ok(!choi.includes(undefined), 'có nốt giai điệu lạ tần số')
  assert.equal(choi.join(' '), DIEP_KHUC)
})

test('một lượt dài khoảng nửa phút rồi nghỉ', () => {
  const dai = Math.max(...song.map(s => s.khi))
  assert.ok(dai > 25 && dai < 40, `một lượt dài ${dai.toFixed(1)} giây, lệch khỏi dự tính`)
  assert.ok(hen > dai * 1000, 'hẹn lượt sau trước khi lượt này kết thúc — hai lượt sẽ chồng nhau')
})
