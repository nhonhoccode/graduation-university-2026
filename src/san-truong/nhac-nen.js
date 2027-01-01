// Nhạc nền sân trường: bản thu "Jingle Bells" 120 nhịp/phút, chuông gõ + celesta + piano.
//
// Nguồn: Kevin MacLeod (incompetech.com), giấy phép Creative Commons Attribution 3.0.
// Giấy phép này BẮT BUỘC ghi công — chỗ ghi nằm ở khối "Nguồn mô hình 3D và nhạc" trong
// san-truong.html. Đổi bài khác thì phải sửa chỗ đó theo, không thì dùng sai giấy phép.
// Cách tải và chuyển mã chép lại ở docs/nhac-nen.md để sau này làm lại được y hệt.
//
// VÌ SAO LẠI DÙNG TỆP, trong khi DESIGN.md từng chốt "0 byte":
// chủ dự án muốn nhạc vui và nhanh, mà hộp nhạc tổng hợp thì không giả được tiếng dàn nhạc thật.
// Đổi lại là 1,0 MB. Ba cách giữ cho nó không đắt:
//   1. preload='none' — không tải một byte nào cho tới khi khách chạm lần đầu, nên cảnh 3D vẫn
//      được ưu tiên băng thông lúc mới vào.
//   2. Tắt nhạc thì không tải nữa (nhớ qua sessionStorage), khách không ưa chỉ trả giá một lần.
//   3. Tải lỗi thì tự quay về hộp nhạc tổng hợp 0 byte, không ai gặp im lặng.
import { createHopNhac } from './hop-nhac.js'

const TEP = '/audio/nhac-noel.m4a'

// Bản thu rất to (đỉnh −0,1 dBFS, trung bình −14,2 dBFS — đo bằng `node tools/soi-nhac.mjs`).
// 0,3 kéo xuống còn khoảng −25 dBFS: nghe rõ là có nhạc, nhưng vẫn ở sau lưng cảnh.
// ĐỪNG nâng quá 0,5. Khách mở bằng trình duyệt trong Zalo, không ai chờ sẵn tay ở nút âm lượng.
const AM_LUONG = 0.3
const NGHI = 5000       // ms lặng giữa hai lượt — bài dài 100 giây, chạy liền mạch thì chóng chán
const KHOA = 'iuh-map-nhac-v1'

export function createNhacNen() {
  let bat = true
  try { bat = sessionStorage.getItem(KHOA) !== 'off' } catch {}
  let el = null, duPhong = null, dangChay = false, nhoSau = 1, hen = null, buoc = null

  // Volume của <audio> không có ramp sẵn như GainNode, phải tự bước tay. Nhảy thẳng một phát
  // nghe rõ là bị giật, nhất là lúc vào hội trường.
  function amLuong(dich, giay = 1.4) {
    if (!el) return
    clearInterval(buoc)
    const dau = el.volume
    const nhip = 40, soNhip = Math.max(1, Math.round((giay * 1000) / nhip))
    let i = 0
    buoc = setInterval(() => {
      i++
      el.volume = Math.max(0, Math.min(1, dau + (dich - dau) * (i / soNhip)))
      if (i >= soNhip) clearInterval(buoc)
    }, nhip)
  }

  // Chuyển hẳn sang hộp nhạc tổng hợp và không quay lại: tệp đã hỏng thì thử lại cũng hỏng.
  function lui() {
    if (duPhong) return
    try { el?.pause() } catch {}
    clearTimeout(hen); clearInterval(buoc)
    duPhong = createHopNhac()
    if (bat) { duPhong.batDau(); if (nhoSau !== 1) duPhong.nhuong(true) }
  }

  function taoEl() {
    if (el) return el
    el = new Audio()
    el.preload = 'none'      // chưa chạm thì chưa tốn một byte nào
    el.loop = false          // cần khoảng nghỉ giữa hai lượt nên không dùng loop sẵn
    el.volume = 0
    el.src = TEP
    el.addEventListener('ended', () => {
      hen = setTimeout(() => { if (dangChay) el.play().catch(() => {}) }, NGHI)
    })
    el.addEventListener('error', lui, { once: true })
    return el
  }

  return {
    // Gọi sau một cú chạm/bấm bất kỳ: trình duyệt chặn phát nhạc trước khi khách tương tác.
    batDau() {
      if (!bat || dangChay) return
      if (duPhong) return duPhong.batDau()
      taoEl()
      // play() bị từ chối vì chưa có tương tác thì KHÔNG lùi: đó là chính sách trình duyệt,
      // không phải tệp hỏng. Lần chạm sau sẽ gọi lại và chạy được.
      el.play().then(() => {
        dangChay = true
        amLuong(AM_LUONG * nhoSau, 2.2)
      }).catch(() => {})
    },
    datBat(on) {
      bat = !!on
      try { sessionStorage.setItem(KHOA, bat ? 'on' : 'off') } catch {}
      if (duPhong) { duPhong.datBat(bat); return bat }
      if (bat) { this.batDau(); amLuong(AM_LUONG * nhoSau) }
      else {
        amLuong(0, 0.8)
        clearTimeout(hen)
        setTimeout(() => { if (!bat) try { el?.pause() } catch {} }, 850)
        dangChay = false
      }
      return bat
    },
    // Vào hội trường thì hạ xuống gần như im: ở đó có giọng đọc và tiếng vỗ tay.
    nhuong(co) {
      nhoSau = co ? 0.12 : 1
      if (duPhong) return duPhong.nhuong(co)
      if (dangChay) amLuong(AM_LUONG * nhoSau, 1)
    },
    get dangBat() { return bat },
    get dangPhat() { return duPhong ? duPhong.dangPhat : dangChay && !!el && !el.paused },
  }
}
