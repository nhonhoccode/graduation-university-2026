import * as THREE from '../so3d/three.module.min.js'

// Mẫu .glb của dự án được lượng tử hoá bằng `KHR_mesh_quantization` (xem tools/toi-uu-model.mjs):
// toạ độ lưu dạng SỐ NGUYÊN CHUẨN HOÁ (Int16 + cờ `normalized`) chứ không phải số thực.
//
// three.js dựng đúng vì nó giải chuẩn hoá ở khâu tô bóng. Nhưng `BufferGeometry.applyMatrix4()`
// ghi THẲNG kết quả số thực vào mảng Int16 — tràn số và làm méo mô hình. Triệu chứng đo được:
// người tuyết rộng 1,03 thay vì 1,9 đơn vị, cây thông bẹp dí, nhà phố đổi tỉ lệ.
//
// Hai chỗ nướng hình học bằng ma trận cần gọi hàm này trước: `bakeModel` (city.js) và `nuong`
// (noel.js). Chúng gộp mẫu thành InstancedMesh nên buộc phải áp ma trận vào chính hình học.
// Các chỗ khác dùng `fitted()` — chỉ đặt `model.scale`, không đụng tới thuộc tính — thì không sao.

// applyMatrix4 chỉ biến đổi ba thuộc tính này. UV, trọng số, chỉ số khớp giữ nguyên dạng nén:
// chúng không bị áp ma trận, và three.js vẫn đọc đúng khi vẽ.
const CAN_SO_THUC = ['position', 'normal', 'tangent']

export function boLuongTu(geometry) {
  for (const ten of CAN_SO_THUC) {
    const a = geometry.attributes[ten]
    if (!a || (a.array instanceof Float32Array && !a.normalized)) continue
    const ra = new Float32Array(a.count * a.itemSize)
    for (let i = 0; i < a.count; i++) {
      // getComponent() tự giải chuẩn hoá theo kiểu mảng, khỏi phải tự chia 32767 hay 127.
      for (let j = 0; j < a.itemSize; j++) ra[i * a.itemSize + j] = a.getComponent(i, j)
    }
    geometry.setAttribute(ten, new THREE.BufferAttribute(ra, a.itemSize))
  }
  return geometry
}
