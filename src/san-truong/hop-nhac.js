// Hộp nhạc tổng hợp: chơi "Jingle Bells" bằng Web Audio, KHÔNG tải tệp nào.
//
// Đây là ĐƯỜNG LÙI của nhac-nen.js: khi bản thu /audio/nhac-noel.m4a tải lỗi (mạng yếu, trình
// duyệt không giải mã được AAC) thì khách vẫn có nhạc thay vì im lặng. Nặng 0 byte nên luôn chạy được.
//
// DỰNG BẰNG WEB AUDIO, KHÔNG TẢI TỆP. Ba lý do:
//  1. Bản quyền sạch tuyệt đối. Giai điệu đã thuộc phạm vi công cộng, còn âm thanh thì do chính
//     mã này sinh ra — không mượn bản thu của ai.
//  2. Nặng 0 byte. Trang sân trường đã cắt từ 6,3 xuống 3,1 MB, thêm một tệp nhạc 2–3 MB là đi lùi.
//  3. Chỉnh được đúng chất muốn có: tốc độ, độ vang, độ thưa đều nằm trong tầm tay.
//
// Tiếng hộp nhạc hợp cảnh tuyết: gõ ngắn rồi ngân dài, không có nhịp trống nào thúc. Tiếng lục lạc
// dựng từ nhiễu lọc dải cao — chính nó làm cảnh ra chất "đi nhận quà" chứ không phải giai điệu.

// Tần số theo bình quân luật, A4 = 440 Hz.
const CAO_DO = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
}

// "Jingle Bells" (James Lord Pierpont, 1857 — phạm vi công cộng), giọng Đô trưởng, nhịp 4/4.
// Đây là đoạn điệp khúc, phần ai cũng nhận ra. Mỗi mục: [tên nốt, số phách]. null = lặng.
const JINGLE_BELLS = [
  ['E5', 1], ['E5', 1], ['E5', 2],                                 // Jin-gle bells
  ['E5', 1], ['E5', 1], ['E5', 2],                                 // jin-gle bells
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],                  // jin-gle all the
  ['E5', 4],                                                        // way
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],                  // Oh what fun it
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],       // is to ride in a
  ['D5', 1], ['D5', 1], ['E5', 1], ['D5', 1],                      // one-horse o-pen
  ['G5', 4],                                                        // sleigh — vọt lên G5, dẫn về đầu
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],                      // one-horse o-pen
  ['C5', 4],                                                        // sleigh — về chủ âm, kết thật
]

// "Silent Night" (Franz Gruber, 1818 — phạm vi công cộng), giọng Đô trưởng, nhịp 3/4.
// Giữ lại vì dự án không có git: xoá đi là mất hẳn. Muốn hai bài luân phiên thì thêm BAI_RU
// vào DANH_SACH bên dưới; muốn quay về bản cũ thì đổi DANH_SACH thành [BAI_RU].
const SILENT_NIGHT = [
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3],
  ['D5', 2], ['D5', 1], ['B4', 3],
  ['C5', 2], ['C5', 1], ['G4', 3],
  ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3],
  ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1],
  ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3],
  ['D5', 2], ['D5', 1], ['F5', 1.5], ['D5', 0.5], ['B4', 1],
  ['C5', 3], ['E5', 3],
  ['C5', 2], ['G4', 1], ['E4', 1.5], ['G4', 0.5], ['F4', 0.5], ['D4', 0.5],
  ['C4', 3], [null, 3],
]

// Một bài gồm: giai điệu, nốt gốc mỗi ô nhịp, và cách chơi. Hợp âm nền ngắn hơn giai điệu thì lặp.
const BAI_VUI = {
  ten: 'Jingle Bells',
  giaiDieu: JINGLE_BELLS,
  nen: ['C4', 'C4', 'C4', 'C4', 'F4', 'C4', 'G4', 'G4', 'C4', 'C4', 'C4', 'C4', 'F4', 'C4', 'G4', 'C4'],
  phach: 0.5,        // giây mỗi phách — 120 nhịp/phút, đi được chứ không chạy
  phachMoiO: 4,      // nhịp 4/4
  nga: 1.25,         // ngân ngắn hơn bài ru: nốt móc đơn ở 120 nhịp mà ngân 2,6 giây thì thành bùn
  uot: 0.3,          // ít vang hơn, cho rõ tiếng
  lac: true,         // có lục lạc
  nghi: 8,           // giây lặng giữa hai lượt
}

const BAI_RU = {
  ten: 'Silent Night',
  giaiDieu: SILENT_NIGHT,
  nen: ['C4', 'C4', 'G4', 'C4', 'F4', 'C4', 'F4', 'C4', 'G4', 'C4', 'G4', 'C4'],
  phach: 0.82,
  phachMoiO: 3,
  nga: 2.6,
  uot: 0.5,
  lac: false,
  nghi: 9,
}

// Thứ tự phát, lặp vòng. Một bài thì nghe mãi một bài; thêm BAI_RU vào là hai bài xen kẽ.
const DANH_SACH = [BAI_VUI]

const AM_LUONG = 0.14   // rất nhỏ: đây là nền, không phải thứ để nghe
const KHOA = 'iuh-map-nhac-v1'

export function createHopNhac() {
  let bat = true
  try { bat = sessionStorage.getItem(KHOA) !== 'off' } catch {}
  let ctx = null, master = null, uot = null, lacBuf = null
  let hen = null, dangChay = false, nhoSau = 1, luot = 0

  // Tiếng vang dựng từ nhiễu tắt dần — không cần tệp mẫu nào.
  function dungVang() {
    const dai = Math.floor(ctx.sampleRate * 2.4)
    const buf = ctx.createBuffer(2, dai, ctx.sampleRate)
    for (let k = 0; k < 2; k++) {
      const d = buf.getChannelData(k)
      for (let i = 0; i < dai; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dai, 2.6)
    }
    const conv = ctx.createConvolver(); conv.buffer = buf
    return conv
  }

  // Nhiễu tắt rất nhanh, dùng lại cho mọi tiếng lục lạc. Mũ 7 cho đuôi cụt — lục lạc là tiếng
  // "xoà" chứ không phải tiếng chuông ngân.
  function dungLac() {
    const dai = Math.floor(ctx.sampleRate * 0.3)
    const buf = ctx.createBuffer(1, dai, ctx.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < dai; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dai, 7)
    return buf
  }

  // Một tiếng hộp nhạc: vài bội âm lệch nhau, gõ nhanh rồi ngân dài.
  // Bội âm KHÔNG phải số nguyên — thanh kim loại rung lệch hoà âm, đó là thứ làm nó ra tiếng
  // hộp nhạc chứ không phải tiếng sáo.
  function go(tan, luc, khi, ngaGoc) {
    const boi = [[1, 1], [2.0, 0.42], [3.01, 0.2], [4.97, 0.09]]
    for (const [he, manh] of boi) {
      const osc = ctx.createOscillator(), g = ctx.createGain()
      osc.type = 'sine'; osc.frequency.value = tan * he
      const dinh = luc * manh
      const nga = ngaGoc / Math.sqrt(he)   // bội âm cao tắt nhanh hơn, đúng như thật
      g.gain.setValueAtTime(0.0001, khi)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, dinh), khi + 0.006)
      g.gain.exponentialRampToValueAtTime(0.0001, khi + nga)
      osc.connect(g).connect(master)
      osc.start(khi); osc.stop(khi + nga + 0.1)
    }
  }

  // Lục lạc: nhiễu qua lọc dải quanh 3,4 kHz. Thấp hơn thì ra tiếng xóc đá, cao hơn ra tiếng xì.
  function lac(khi, manh) {
    const src = ctx.createBufferSource(); src.buffer = lacBuf
    const dai = ctx.createBiquadFilter()
    dai.type = 'bandpass'; dai.frequency.value = 3400; dai.Q.value = 0.9
    const cao = ctx.createBiquadFilter()
    cao.type = 'highpass'; cao.frequency.value = 1800
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, khi)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, manh), khi + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, khi + 0.2)
    src.connect(dai).connect(cao).connect(g).connect(master)
    src.start(khi); src.stop(khi + 0.32)
  }

  // Nền: hai sóng tam giác lệch nhau chút cho dày, lọc bớt cao cho êm.
  // Bao âm tính theo độ dài ô nhịp, vì nhịp 4/4 ở 120 dài khác nhịp 3/4 ở 73.
  function nen(tan, khi, dai) {
    const loc = ctx.createBiquadFilter()
    loc.type = 'lowpass'; loc.frequency.value = 520
    const len = Math.min(1.2, dai * 0.35)
    const tat = Math.min(1.1, dai * 0.35)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, khi)
    g.gain.exponentialRampToValueAtTime(0.055, khi + len)
    g.gain.setValueAtTime(0.055, khi + dai - tat)
    g.gain.exponentialRampToValueAtTime(0.0001, khi + dai)
    for (const lech of [-3, 3]) {
      const osc = ctx.createOscillator()
      osc.type = 'triangle'; osc.frequency.value = tan / 2; osc.detune.value = lech
      osc.connect(loc); osc.start(khi); osc.stop(khi + dai + 0.1)
    }
    loc.connect(g).connect(master)
  }

  function chayMotLuot() {
    if (!ctx || ctx.state !== 'running') return
    const bai = DANH_SACH[luot % DANH_SACH.length]
    luot++
    if (uot) uot.gain.value = bai.uot

    const batDauLuc = ctx.currentTime + 0.3
    let t = batDauLuc, oNhip = 0, phachTrongO = 0, tongPhach = 0, phachNotCuoi = 0
    for (const [ten, phach] of bai.giaiDieu) {
      if (ten) { go(CAO_DO[ten], 0.26, t, bai.nga); phachNotCuoi = tongPhach }
      phachTrongO += phach
      while (phachTrongO >= bai.phachMoiO) {
        phachTrongO -= bai.phachMoiO
        nen(CAO_DO[bai.nen[oNhip % bai.nen.length]], t, bai.phachMoiO * bai.phach)
        oNhip++
      }
      t += phach * bai.phach
      tongPhach += phach
    }

    // Lục lạc rải đều theo móc đơn, dừng NGAY TRƯỚC nốt kết để câu cuối ngân một mình.
    // Mốc phải là lúc nốt cuối *bắt đầu*, không phải cuối bài: nốt kết là nốt tròn dài 4 phách,
    // lấy nhầm mốc thì lục lạc còn kêu lố một nhịp rưỡi sau khi giai điệu đã dứt.
    if (bai.lac) {
      for (let p = 0; p < phachNotCuoi; p += 0.5) {
        lac(batDauLuc + p * bai.phach, p % 1 === 0 ? 0.05 : 0.028)
      }
    }

    const conLai = (t - ctx.currentTime + bai.nghi) * 1000
    hen = setTimeout(() => { if (dangChay) chayMotLuot() }, conLai)
  }

  function moContext() {
    if (ctx) return true
    const May = window.AudioContext || window.webkitAudioContext
    if (!May) return false
    try { ctx = new May() } catch { return false }
    master = ctx.createGain()
    master.gain.value = 0
    lacBuf = dungLac()
    const vang = dungVang(), kho = ctx.createGain()
    kho.gain.value = 0.72            // phần khô
    uot = ctx.createGain(); uot.gain.value = DANH_SACH[0].uot
    master.connect(kho).connect(ctx.destination)
    master.connect(uot).connect(vang).connect(ctx.destination)
    return true
  }

  function amLuong(dich, giay = 1.4) {
    if (!master || !ctx) return
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime)
    master.gain.linearRampToValueAtTime(dich, ctx.currentTime + giay)
  }

  return {
    // Gọi sau một cú chạm/bấm bất kỳ: trình duyệt chặn phát nhạc trước khi khách tương tác.
    batDau() {
      if (!bat || dangChay || !moContext()) return
      const chay = () => {
        if (ctx.state !== 'running') return
        dangChay = true
        amLuong(AM_LUONG * nhoSau, 2.2)
        chayMotLuot()
      }
      ctx.state === 'running' ? chay() : ctx.resume().then(chay).catch(() => {})
    },
    datBat(on) {
      bat = !!on
      try { sessionStorage.setItem(KHOA, bat ? 'on' : 'off') } catch {}
      if (bat) { this.batDau(); amLuong(AM_LUONG * nhoSau) }
      else { amLuong(0, 0.8); clearTimeout(hen); dangChay = false }
      return bat
    },
    // Vào hội trường thì hạ xuống gần như im: ở đó có giọng đọc và tiếng vỗ tay.
    nhuong(co) {
      nhoSau = co ? 0.12 : 1
      if (dangChay) amLuong(AM_LUONG * nhoSau, 1)
    },
    get dangBat() { return bat },
    get dangPhat() { return dangChay && ctx?.state === 'running' },
  }
}
