import * as THREE from '../so3d/three.module.min.js'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
import { boLuongTu } from './bo-luong-tu.js'

// Lớp Noel phủ lên sân trường: tuyết rơi, cây thông, người tuyết, quà, đèn nháy.
//
// Cố ý làm thành một THREE.Group riêng chứ không nhồi vào city.js. Ba lý do:
//  1. Bật/tắt là đổi một thuộc tính `visible`, không dựng lại cảnh.
//  2. Tắt thì không tốn gì: InstancedMesh ẩn không vào lượt vẽ.
//  3. city.js gọi makeModelInstances() ngay trong createCity(), nên không còn chỗ để chen vào sau.
//
// Mẫu từ Holiday Kit by Kenney, CC0 1.0 — xem docs/nguon-mo-hinh-map.md. Bộ này có
// Textures/colormap.png RIÊNG, khác City Kit, nên để riêng thư mục /models/noel/. Gộp chung là
// lấy nhầm bảng màu, y như lần taxi ra xanh thay vì vàng.

// Cao độ mặt đất của ba vùng, lấy đúng theo city.js.
const SAN = -1.1   // khuôn viên trường
const CONG_VIEN = -2.4 // công viên ven kênh
const PHO = -2.6   // nền đô thị

// Mẫu dây đèn (lights-colored) tỉ lệ cố định 1,01 × 0,32 × 0,06 và co ĐỀU, nên kéo dài 6,2 đơn vị
// là cao 1,96: dây võng sâu hoắm, bóng đèn phình to bằng chậu hoa. Co không đều thì bóng bẹp.
// Cách đúng: giữ mỗi đoạn ngắn cho bóng tròn đúng cỡ, rồi nối nhiều đoạn mới thành dải dài.
const TI_LE_DEN = 0.32 / 1.01
// Độ dài đoạn là một cuộc đánh đổi, không có con số đúng duy nhất:
//   ngắn  → bóng đèn tròn đúng cỡ, dây võng nông, NHƯNG mỗi đoạn vẫn tốn trọn 760 tam giác
//   dài   → rẻ, nhưng co đều nên bóng phình to và dây võng sâu hoắm
// Nên chọn theo KHOẢNG CÁCH NHÌN: chỗ nào máy quay tới sát thì đoạn ngắn, chỗ nhìn từ xa thì dài.
// Chia đều 1,8 cho tất cả làm cảnh phình từ 462k lên 530k tam giác và mất 26% fps.
const DAI_DOAN = 1.8

// `dinh` là cao độ chỗ MẮC dây (hai đầu đoạn), thân dây võng xuống dưới — gốc toạ độ của mẫu sau
// khi nướng nằm ở đáy, nên phải trừ đi chiều cao võng.
// Trục dây là +X của mẫu; xoay quanh Y một góc rotY thì +X thành (cos rotY, 0, -sin rotY).
function dayDen(x, z, dinh, rotY, rong, daiDoan = DAI_DOAN) {
  const soDoan = Math.max(1, Math.round(rong / daiDoan))
  const dai = rong / soDoan
  const y = dinh - dai * TI_LE_DEN
  const ra = []
  for (let i = 0; i < soDoan; i++) {
    const t = (i + 0.5) / soDoan - 0.5
    ra.push([x + Math.cos(rotY) * t * rong, z - Math.sin(rotY) * t * rong, y, rotY, dai])
  }
  return ra
}

// Mỗi dòng: [x, z, cao-độ-đất, xoay?, hệ-số-cỡ?]
// Toạ độ chọn quanh 14 mốc khách đi qua (journey.js: x từ -21 tới 20, z từ -11 tới 24) và lối vào
// cổng (cổng ở z = 34), vì đó là chỗ máy quay thật sự tới gần.
const DECOR = [
  {
    // Cây Noel chính: lệch khỏi trục giữa để không chắn đường từ cổng vào sân.
    model: 'tree-decorated', span: 7.4, shadow: true,
    at: [[7.5, 28, SAN], [-8.5, 28.5, SAN, 0.6]],
  },
  {
    // Cây Noel nhỏ hơn rải trong sân, cạnh mấy mốc kỷ niệm.
    model: 'tree-decorated', span: 4.2, shadow: true, key: 'tree-decorated-nho',
    at: [[-17.5, 20, SAN, 0.9], [17, 13.5, SAN, 2.1], [-11, -14, SAN, 1.4], [16.5, -8.5, SAN, 3.4]],
  },
  {
    // Tùng tuyết: viền sân và mép công viên. Dùng nhiều nhất nên lấy mẫu nhẹ nhất (378 tam giác).
    model: 'tree-snow-a', span: 5.1, shadow: true,
    at: [
      [-26, 17, SAN, 0.3], [-26, 6, SAN, 1.7], [-26, -5, SAN, 2.9], [-27, -17, SAN, 0.8],
      [26, 17, SAN, 2.2], [27, 6, SAN, 0.5], [26, -5, SAN, 3.8], [27, -17, SAN, 1.2],
      [-31, 28, SAN, 1.9], [31, 28, SAN, 0.4],
      [72, -44, CONG_VIEN, 1.1], [74, -27, CONG_VIEN, 2.6], [72, -6, CONG_VIEN, 0.2],
      [74, 14, CONG_VIEN, 3.1], [72, 31, CONG_VIEN, 1.5], [74, 45, CONG_VIEN, 2.3],
    ],
  },
  {
    model: 'tree-snow-b', span: 4.4, shadow: true,
    at: [
      [-22, 27, SAN, 2.5], [22, 27, SAN, 0.7], [-29, 11, SAN, 1.3], [29, 11, SAN, 3.3],
      [-29, -11, SAN, 0.6], [29, -11, SAN, 2.0],
      [69, -36, CONG_VIEN, 1.8], [76, -16, CONG_VIEN, 0.9], [69, 4, CONG_VIEN, 2.7], [76, 24, CONG_VIEN, 1.4],
    ],
  },
  {
    // Người tuyết đứng ở mấy chỗ khách dừng đọc kỷ niệm. Cao 1,7 — xấp xỉ nhân vật (~1,75), đứng
    // cạnh nhau vừa mắt. Mẫu gốc rộng 1,1 cao 1,06 nên ép theo chiều cao là ra người tuyết mập.
    model: 'snowman', span: 1.7, shadow: true,
    at: [[-4.5, 19.5, SAN, 3.0], [-18, 7, SAN, 2.2], [3.5, -8.5, SAN, 0.4], [12, 18, SAN, 4.3], [-16, -8, SAN, 1.6]],
  },
  {
    // Quà xếp dưới hai cây chính. Mẫu gốc dẹt (0,45 × 0,3 × 0,45) nên đo theo bề ngang:
    // span là CẠNH hộp quà, 0,7 đơn vị — vừa tay bên cạnh người tuyết cao 1,7.
    model: 'present-a-cube', span: 0.7, axis: 'wide', shadow: true,
    at: [
      [5.6, 26.4, SAN, 0.5], [9.4, 26.2, SAN, 2.1], [8.2, 30.1, SAN, 1.2],
      [-10.4, 27, SAN, 0.8], [-6.7, 26.9, SAN, 2.6], [-9.1, 30.6, SAN, 1.9],
    ],
  },
  {
    model: 'present-b-round', span: 0.78, axis: 'wide', shadow: true,
    at: [
      [6.4, 29.8, SAN, 1.6], [10.1, 28.6, SAN, 0.3],
      [-7.3, 29.9, SAN, 2.9], [-11.2, 28.8, SAN, 1.1],
      [-17.9, 22.2, SAN, 0.6], [16.4, 11.4, SAN, 2.4],
    ],
  },
  {
    // Gậy kẹo viền lối vào từ cổng (z = 34) xuống sân. Cao 1,3 — thấp hơn vai nhân vật (~1,75) nên
    // đọc ra là vật trang trí ven lối chứ không phải cổng chào. Đẩy ra ±5,2 để không chen vào lối đi.
    model: 'candy-cane-red', span: 1.3, shadow: false,
    at: [
      [-5.2, 33, SAN], [5.2, 33, SAN], [-5.2, 30.5, SAN], [5.2, 30.5, SAN],
      [-5.2, 28, SAN], [5.2, 28, SAN], [-5.2, 25.5, SAN], [5.2, 25.5, SAN],
      [-5.2, 23, SAN], [5.2, 23, SAN],
    ],
  },
  {
    // Vòng nguyệt quế treo trên hai trụ cổng. Cổng ở (0, -1.04, 34), hai trụ cách tâm ±4,2.
    // Mẫu gốc 0,67 × 0,76 × 0,26 — đã dựng đứng sẵn, nên vẫn đo theo chiều cao.
    model: 'wreath-decorated', span: 1.8, shadow: false,
    at: [[-4.2, 32.85, SAN + 4.2], [4.2, 32.85, SAN + 4.2]],
  },
  {
    // Đèn nháy mắc vắt trên hai trụ cổng. Đoạn dài 5,2 (không phải 1,8 như trong nhà): cổng cao
    // 7 đơn vị nên cần swag sâu mới cân, và ở ngoài trời nhìn từ xa thì bóng to lại hoá đúng.
    //
    // Bản trước còn hai dây chạy dọc mép sân ở x = ±20 — đã bỏ: giữa bãi cỏ không có cột nào để
    // mắc, nhìn ra dây đèn treo lơ lửng giữa không trung.
    model: 'lights-colored', span: 1, axis: 'wide', shadow: false,
    at: dayDen(0, 33.2, SAN + 8.1, 0, 20.8, 5.2),
  },
  {
    // Đống tuyết gom ở chân nhà và ven đường, để mặt đất không phẳng lì.
    // Mẫu gốc dẹt (0,99 × 0,2 × 1,11) — đo theo bề ngang, span 3,2 là đường kính đống tuyết.
    model: 'snow-pile', span: 3.2, axis: 'wide', shadow: false,
    at: [
      [-13, 23, SAN, 0.4], [11, 22.5, SAN, 2.2], [-19, 14, SAN, 1.1], [19, 3, SAN, 3.0],
      [-8, -13, SAN, 0.7], [9, -13, SAN, 2.5], [-23, 1, SAN, 1.8], [23, 20, SAN, 0.2],
      [-15, 29, SAN, 2.7], [14, 30, SAN, 1.4],
      [66, -40, CONG_VIEN, 0.9], [78, -20, CONG_VIEN, 2.3], [66, 10, CONG_VIEN, 1.6], [78, 36, CONG_VIEN, 0.5],
    ],
  },
  {
    // Xe trượt và tuần lộc: hai điểm nhấn kể chuyện, đặt chỗ dễ thấy chứ không rải.
    // Xe trượt cũng nằm ngang (0,63 × 0,38 × 1) — span 2,2 là chiều dài xe.
    model: 'sled', span: 2.2, axis: 'wide', shadow: true,
    at: [[-12.5, 25.5, SAN, 2.4]],
  },
  {
    // Tuần lộc cao 2,2 — cao hơn người một cái đầu, đúng cỡ con tuần lộc thật.
    model: 'reindeer', span: 2.2, shadow: true,
    at: [[-15.5, 26.8, SAN, 1.9], [13.5, 24.5, SAN, 4.1]],
  },
  {
    // Đèn lồng dọc lối đi, bù ánh sáng cho tông trời lạnh.
    model: 'lantern', span: 1.8, shadow: false,
    at: [
      [-6, 22, SAN], [6, 22, SAN], [-6, 15, SAN], [6, 15, SAN],
      [-6, -6, SAN], [6, -6, SAN], [-22, 22, SAN], [22, 22, SAN],
    ],
  },
]



// ── Phần dùng chung cho cả ngoài sân lẫn trong hội trường ──────────────────────
const khung = new THREE.Object3D()
const loader = new GLTFLoader()

// Nướng mẫu về gốc toạ độ tâm-đáy rồi dựng InstancedMesh, đúng cách city.js làm: khi đặt chỉ cần
// toạ độ mặt đất, không phải bù chiều cao từng mẫu.
function nuong(gltf) {
  const parts = []
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse(node => {
    if (!node.isMesh) return
    const geometry = boLuongTu(node.geometry.clone()).applyMatrix4(node.matrixWorld)
    const material = node.material.clone()
    material.roughness = Math.min(material.roughness ?? 1, 0.9)
    parts.push({ geometry, material })
  })
  if (!parts.length) return null
  const bounds = new THREE.Box3()
  for (const part of parts) { part.geometry.computeBoundingBox(); bounds.union(part.geometry.boundingBox) }
  const size = bounds.getSize(new THREE.Vector3())
  for (const part of parts) {
    part.geometry.translate(-(bounds.min.x + bounds.max.x) / 2, -bounds.min.y, -(bounds.min.z + bounds.max.z) / 2)
  }
  return { parts, size }
}

// Dựng một danh sách trang trí vào `group`. Mỗi mục: [x, z, y, rotY?, hệ-số-cỡ?].
function dungTrangTri(group, danhSach) {
  let soMau = 0, soTamGiac = 0
  const ready = Promise.all(danhSach.map(nhom => new Promise(done => {
    const at = nhom.at
    if (!at.length) { done(); return }
    loader.load(`/models/noel/${nhom.model}.glb`, gltf => {
      const baked = nuong(gltf)
      if (!baked) { done(); return }
      // `axis` quyết định con số `span` đo chiều nào. Mặc định 'height' (span = chiều cao thật).
      // Mẫu NẰM NGANG phải khai 'wide', nếu không chia cho một chiều cao bé xíu là ra hệ số khổng lồ:
      // snow-pile dày 0,2 đơn vị, span 2,8 cho hệ số 14 — một đống tuyết rộng 15 đơn vị, to hơn nhà.
      const matrices = at.map(([x, z, y, rotY = 0, co = 1]) => {
        const base = nhom.axis === 'wide' ? Math.max(baked.size.x, baked.size.z) : baked.size.y
        const scale = (nhom.span * co) / Math.max(base, 0.001)
        khung.position.set(x, y, z)
        khung.rotation.set(nhom.rotX || 0, rotY, 0)
        khung.scale.setScalar(scale)
        khung.updateMatrix()
        return khung.matrix.clone()
      })
      for (const part of baked.parts) {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, at.length)
        mesh.name = `noel:${nhom.key ?? nhom.model}`
        mesh.castShadow = nhom.shadow !== false
        mesh.receiveShadow = true
        mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingSphere()
        group.add(mesh)
        soTamGiac += (part.geometry.index ? part.geometry.index.count / 3 : part.geometry.attributes.position.count / 3) * at.length
      }
      soMau++
      done()
    }, undefined, error => { console.warn(`Không tải được mẫu Noel ${nhom.model}`, error); done() })
  }))).then(() => ({ models: soMau, triangles: Math.round(soTamGiac) }))
  return { ready, stats: ready }
}

export function createNoel(scene, { reduced = false } = {}) {
  const group = new THREE.Group()
  group.visible = false
  scene.add(group)
  let seed = 25122026
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

  // ── Tuyết rơi ────────────────────────────────────────────────────────────────
  // InstancedMesh một tấm phẳng nhỏ: hai tam giác một bông, nghìn bông vẫn chỉ một lượt vẽ.
  // Hộp tuyết đi theo máy quay nên nhìn từ trên cao hay đứng dưới sân đều thấy.
  // THREE.Points chứ không phải tấm phẳng InstancedMesh. Tấm phẳng phải tự xoay mặt về máy quay,
  // không xoay thì nhìn nghiêng ra hình chữ nhật trắng — trông như mẩu giấy rơi chứ không ra tuyết.
  // Points luôn quay mặt về máy quay sẵn, lại rẻ hơn: một đỉnh một bông thay vì hai tam giác.
  const compact = matchMedia('(pointer: coarse)').matches
  // Hộp cỡ chuẩn, đo cho tầm mắt người đi bộ. Lúc chạy nó được nở ra theo khoảng cách máy quay
  // (xem `he` trong update): giữ nguyên một cỡ thì đứng dưới sân tuyết dày đặc, mà bay lên nhìn
  // toàn thành phố là chỉ còn vài chấm trắng lạc lõng.
  const HOP = { w: 42, h: 26, d: 42 }
  // Hai lớp cỡ khác nhau tạo chiều sâu: PointsMaterial chỉ có một cỡ cho cả đám.
  const LOPS = [
    { size: 0.19, opacity: 1, phan: 0.66 },
    { size: 0.36, opacity: 0.8, phan: 0.34 },
  ]
  // Số bông CẤP PHÁT. Mức đồ hoạ thấp không dựng lại đàn tuyết mà chỉ thu drawRange (xem
  // setDensity): đổi mức giữa chừng là có hiệu lực ngay, không phải tải lại cảnh.
  // Chỉ thưa tuyết chứ không thưa trang trí: 31k tam giác đồ Noel là 8% cảnh, trong khi hàng nghìn
  // điểm trong suốt thì ăn thẳng vào khâu tô điểm ảnh — đúng chỗ máy yếu nghẽn.
  const tong = reduced ? 600 : compact ? 1300 : 2400

  // Hạt tròn mềm vẽ bằng canvas: không thêm file ảnh nào vào dự án.
  const giay = document.createElement('canvas'); giay.width = giay.height = 32
  const but = giay.getContext('2d'), toa = but.createRadialGradient(16, 16, 0, 16, 16, 16)
  toa.addColorStop(0, 'rgba(255,255,255,1)')
  toa.addColorStop(0.35, 'rgba(255,255,255,.92)')
  toa.addColorStop(0.72, 'rgba(255,255,255,.28)')
  toa.addColorStop(1, 'rgba(255,255,255,0)')
  but.fillStyle = toa; but.fillRect(0, 0, 32, 32)
  const hatTexture = new THREE.CanvasTexture(giay)

  const bong = []
  const lopData = LOPS.map(lop => {
    const count = Math.max(1, Math.round(tong * lop.phan))
    const positions = new Float32Array(count * 3)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage))
    // Không cắt theo khung nhìn: hộp tuyết bám máy quay nên bao hình tính sẵn luôn sai.
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: hatTexture, color: '#ffffff', size: lop.size, sizeAttenuation: true,
      transparent: true, opacity: lop.opacity, depthWrite: false, toneMapped: false,
    }))
    points.frustumCulled = false
    points.name = 'noel:tuyet'
    group.add(points)
    const from = bong.length
    for (let i = 0; i < count; i++) {
      bong.push({
        x: (rnd() - 0.5) * HOP.w, y: rnd() * HOP.h, z: (rnd() - 0.5) * HOP.d,
        roi: 1.4 + rnd() * 2.4,   // tốc độ rơi
        lech: 0.4 + rnd() * 1.3,  // biên độ lắc ngang
        nhip: 0.5 + rnd() * 1.0,  // tần số lắc
        pha: rnd() * Math.PI * 2,
      })
    }
    return { positions, geometry, points, from, count }
  })

  const tam = new THREE.Vector3()
  let gio = 0

  // Hệ số nở: 1 khi đứng dưới sân, tới 7 khi bay cao nhìn cả thành phố. Nở hộp và phóng to bông
  // cùng một hệ số nên mật độ tuyết NHÌN TRÊN MÀN HÌNH gần như không đổi ở mọi tầm máy.
  let he = 1
  function veTuyet() {
    for (const lop of lopData) {
      for (let i = 0; i < lop.count; i++) {
        const b = bong[lop.from + i], o = i * 3
        // Lặp vòng quanh tâm nhìn: bông nào rơi quá đáy hộp thì nhấc lại lên đỉnh.
        const y = HOP.h - (((HOP.h - b.y) + gio * b.roi) % HOP.h)
        lop.positions[o] = tam.x + (b.x + Math.sin(gio * b.nhip + b.pha) * b.lech) * he
        // Lệch xuống chỉ 0,18 chiều cao hộp: neo vào tầm mắt mà trừ nửa hộp thì quá nửa số bông
        // nằm dưới mặt đất, phí trắng một nửa đàn tuyết.
        lop.positions[o + 1] = tam.y + (y - HOP.h * 0.18) * he
        lop.positions[o + 2] = tam.z + (b.z + Math.cos(gio * b.nhip * 0.8 + b.pha) * b.lech * 0.7) * he
      }
      lop.geometry.attributes.position.needsUpdate = true
    }
  }
  function doHe(camera, target) {
    if (!camera) return
    const xa = target ? camera.position.distanceTo(target) : 22
    const moi = Math.min(7, Math.max(1, xa / 22))
    if (Math.abs(moi - he) < 0.02) return
    he = moi
    // Bông phóng to theo: cỡ điểm là đơn vị thế giới, không nhân lên thì bay cao nhìn xuống chỉ
    // còn những chấm nhỏ hơn một điểm ảnh.
    lopData.forEach((lop, i) => { lop.points.material.size = LOPS[i].size * he })
  }

  // ── Trang trí ────────────────────────────────────────────────────────────────
  const { ready, stats: thongKeMau } = dungTrangTri(group, DECOR)
  let soNha = 0

  veTuyet()

  return {
    group,
    ready,
    // city.js chỉ biết chiều cao mái sau khi tải xong mẫu, nên phần nhà phố gắn vào sau.
    trangTriNha(danhSachNha) {
      const { ready: r, count } = decorateHouses(group, danhSachNha)
      soNha += count
      return r
    },
    // Mười hai khối nhà trong trường — dữ liệu có sẵn ngay, không phải đợi tải mẫu.
    trangTriTruong(buildings) {
      const { ready: r, count } = decorateCampus(group, buildings)
      soNha += count
      return r
    },
    get houseCount() { return soNha },
    get visible() { return group.visible },
    setVisible(on) {
      group.visible = !!on
      if (on) veTuyet()
    },
    // Thu/nở đàn tuyết theo mức đồ hoạ. drawRange chỉ đổi số đỉnh được vẽ, không cấp phát lại gì.
    setDensity(d) {
      const k = Math.min(1, Math.max(0.15, d))
      for (const lop of lopData) lop.geometry.setDrawRange(0, Math.max(1, Math.round(lop.count * k)))
    },
    // Gọi mỗi khung hình. `target` là điểm máy quay đang nhìn: neo hộp tuyết vào ĐÓ chứ không vào
    // vị trí máy quay, nên tuyết rơi đúng chỗ người xem đang nhìn, không rơi sau lưng.
    update(dt, camera, target) {
      if (!group.visible) return
      doHe(camera, target)
      if (target) tam.copy(target)
      else if (camera) camera.getWorldPosition(tam)
      // prefers-reduced-motion: tuyết vẫn hiện nhưng đứng im. Đúng luật của dự án — bỏ chuyển động
      // nền, chỉ giữ chuyển động do người dùng gây ra.
      if (reduced) { veTuyet(); return }
      gio += dt
      veTuyet()
    },
    // Cho kịch bản kiểm thử. `sizes` là chiều cao THẬT ngoài cảnh của từng mẫu (đơn vị thế giới),
    // đo từ ma trận instance chứ không phải từ con số đặt trong DECOR — để bắt được đúng cái lỗi
    // "nhìn thì thấy to mà trong bảng lại ghi nhỏ".
    stats() {
      let meshes = 0, instances = 0
      const sizes = {}
      const matrix = new THREE.Matrix4(), box = new THREE.Box3()
      group.traverse(node => {
        if (!node.isInstancedMesh || !node.name.startsWith('noel:')) return
        meshes++; instances += node.count
        node.geometry.computeBoundingBox()
        node.getMatrixAt(0, matrix)
        box.copy(node.geometry.boundingBox).applyMatrix4(matrix)
        // Báo cả ba chiều: mẫu nằm ngang mà chỉ nhìn chiều cao là bỏ lọt đúng cái lỗi phình bề ngang.
        sizes[node.name.slice(5)] = [box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z]
          .map(v => +v.toFixed(2))
      })
      const flakes = lopData.reduce((sum, lop) => sum + Math.min(lop.count, lop.geometry.drawRange.count ?? lop.count), 0)
      return { meshes, instances, flakes, sizes }
    },
  }
}

// ── Hội trường E4 ─────────────────────────────────────────────────────────────
// Hội trường là một THREE.Scene RIÊNG (hall-e4.js), nên tuyết ngoài sân không lọt vào — đúng ý,
// trong nhà thì không có tuyết rơi. Ở đây chỉ có đồ trang trí, và giữ nguyên tông ấm của hội
// trường: cây thông đỏ-vàng trên nền kem ấm mới ra không khí lễ, hạ tông lạnh vào là mất.
//
// Toạ độ theo hall-e4.js: sàn mặt y = 0, sân khấu cao 0,84 (z từ -10,9 tới -4,7), màn hình rộng
// x ±7,6, rèm đỏ ở x ±8,8, ghế ở x ±2,1 / ±4,2 / ±6,3 và z 0,4 / 3,1 / 5,8, thảm đỏ rộng x ±1,2.
const HALL_DECOR = [
  {
    // Hai cây thông đứng trên sân khấu, ở x ±8,5 — NGOÀI mép màn hình (±7,6) nên không che chữ.
    model: 'tree-decorated', span: 3.1, shadow: true,
    at: [[-8.5, -6.8, 0.84, 0.4], [8.5, -6.8, 0.84, -0.4]],
  },
  {
    // Chú lính bạch dương gác hai bên bậc lên sân khấu (bậc rộng x ±2,3).
    model: 'nutcracker', span: 1.55, shadow: true,
    at: [[-2.95, -4.25, 0, 0.25], [2.95, -4.25, 0, -0.25]],
  },
  {
    // Vòng nguyệt quế treo giữa tám ô tường hai bên. Mẫu dựng đứng sẵn trong mặt phẳng XY hướng +Z,
    // nên xoay quanh Y ±90° là quay mặt vào trong phòng.
    model: 'wreath-decorated', span: 1.45, shadow: false,
    at: [
      [-10.45, -8, 4.0, Math.PI / 2], [-10.45, -3, 4.0, Math.PI / 2],
      [-10.45, 2, 4.0, Math.PI / 2], [-10.45, 7, 4.0, Math.PI / 2],
      [10.45, -8, 4.0, -Math.PI / 2], [10.45, -3, 4.0, -Math.PI / 2],
      [10.45, 2, 4.0, -Math.PI / 2], [10.45, 7, 4.0, -Math.PI / 2],
    ],
  },
  {
    // Dây đèn rủ xuống MẶT ĐỨNG của sân khấu: mắc ở mép sân khấu (y = 0,84) rồi võng xuống phía
    // dưới. Bản trước đặt y = 0,9 nên dây nằm NGANG TẦM chậu hoa và xuyên qua chúng.
    // Đoạn ngắn 1,5 cho bóng nhỏ, vừa mặt đứng sân khấu chỉ cao 0,84.
    model: 'lights-colored', span: 1, axis: 'wide', shadow: false,
    at: dayDen(0, -4.74, 0.84, 0, 18, 1.5),
  },
  {
    // Vắt trên khung màn hình, mắc ở dải vàng y = 7,95.
    model: 'lights-colored', span: 1, axis: 'wide', shadow: false, key: 'lights-man-hinh',
    at: dayDen(0, -10.78, 8.1, 0, 15.2, 2.4),
  },
  {
    // Quà xếp dưới hai gốc thông.
    model: 'present-a-cube', span: 0.62, axis: 'wide', shadow: true,
    at: [[-9.1, -6.0, 0.84, 0.5], [-7.8, -6.3, 0.84, 2.1], [9.1, -6.0, 0.84, 1.2], [7.8, -6.3, 0.84, 2.8]],
  },
  {
    model: 'present-b-round', span: 0.7, axis: 'wide', shadow: true,
    at: [[-8.6, -5.6, 0.84, 1.6], [8.6, -5.6, 0.84, 0.3]],
  },
  {
    // Gậy kẹo viền lối đi giữa. Thảm rộng x ±1,2, ghế bắt đầu từ x 1,35 — đặt ở ±1,3 là vừa khe.
    // Cao 1,05, thấp hơn đầu người ngồi (0,88 + 1,45) nên không che ai.
    model: 'candy-cane-red', span: 1.05, shadow: false,
    at: [[-1.3, 1.8, 0], [1.3, 1.8, 0], [-1.3, 4.5, 0], [1.3, 4.5, 0], [-1.3, 7.2, 0], [1.3, 7.2, 0]],
  },
]

export function createHallNoel(scene) {
  const group = new THREE.Group()
  group.visible = false
  scene.add(group)
  const { ready } = dungTrangTri(group, HALL_DECOR)
  return {
    group,
    ready,
    setVisible(on) { group.visible = !!on },
    stats() {
      let meshes = 0, instances = 0
      group.traverse(node => { if (node.isInstancedMesh) { meshes++; instances += node.count } })
      return { meshes, instances }
    },
  }
}

// ── Trang phục ────────────────────────────────────────────────────────────────
// Dựng bằng hình khối chứ không tải mẫu: Holiday Kit không có mũ Santa, và cách này đi đúng lối
// mũ tốt nghiệp sẵn có (people.js và hall-e4.js đều ghép mũ từ box/cylinder).
// Vật liệu chia sẻ cho mọi chiếc mũ: trăm nhân vật vẫn chỉ hai material.
const VAI_DO = new THREE.MeshStandardMaterial({ color: '#b03039', roughness: 0.88 })
const VAI_TRANG = new THREE.MeshStandardMaterial({ color: '#fbf5ec', roughness: 0.92 })
const CHOP_GEO = new THREE.ConeGeometry(0.3, 0.58, 12)
const VANH_GEO = new THREE.CylinderGeometry(0.345, 0.385, 0.14, 16)
const BONG_GEO = new THREE.IcosahedronGeometry(0.115, 1)
// Vòng khăn rộng 0,34 — đo từ xương thật: nhân vật Kenney đầu to, xương đầu nằm ở 48% chiều cao
// và đầu rộng cỡ bán kính 0,37 (theo mũ cử nhân). Vòng hẹp hơn thế là khăn lọt hẳn vào trong đầu,
// đúng lỗi của bản đầu tiên.
const KHAN_GEO = new THREE.TorusGeometry(0.34, 0.08, 6, 18)
const DUOI_GEO = new THREE.BoxGeometry(0.18, 0.4, 0.08)

// Mũ Noel. Số đo dựng cho nhân vật cao 1,8 — đúng cỡ `addCap` của hall-e4.js — rồi co theo
// chiều cao thật. Đỉnh mũ nghiêng và quả bông lệch sang một bên cho ra dáng mũ vải mềm.
export function muNoel(height = 1.8) {
  const g = new THREE.Group()
  const vanh = new THREE.Mesh(VANH_GEO, VAI_TRANG); vanh.position.y = 0.05
  const chop = new THREE.Mesh(CHOP_GEO, VAI_DO)
  chop.position.set(0.05, 0.36, 0); chop.rotation.z = -0.3
  // Đỉnh nón sau khi nghiêng rơi vào (-0.04, 0.64) — đặt quả bông đúng đó, không thì nó lơ lửng.
  const bong = new THREE.Mesh(BONG_GEO, VAI_TRANG); bong.position.set(-0.04, 0.65, 0)
  g.add(vanh, chop, bong)
  g.scale.setScalar(height / 1.8)
  g.position.y = height - 0.07
  g.traverse(node => { if (node.isMesh) { node.castShadow = false; node.receiveShadow = true } })
  return g
}

// Khăn quàng đỏ, cho nhân vật đã đội mũ tốt nghiệp — không thể chồng thêm mũ Noel lên mũ cử nhân,
// mà ngày lễ của mình thì cái mũ cử nhân phải giữ.
export function khanNoel(height = 1.8) {
  const g = new THREE.Group()
  const vong = new THREE.Mesh(KHAN_GEO, VAI_DO); vong.rotation.x = Math.PI / 2; vong.scale.y = 0.75
  const duoi = new THREE.Mesh(DUOI_GEO, VAI_DO); duoi.position.set(0.09, -0.24, 0.3); duoi.rotation.z = 0.16
  const tua = new THREE.Mesh(DUOI_GEO, VAI_TRANG); tua.scale.set(1, 0.16, 1); tua.position.set(0.1, -0.45, 0.31)
  g.add(vong, duoi, tua)
  g.scale.setScalar(height / 1.8)
  // 0,43 chiều cao = ngang vai, NGAY DƯỚI đầu. Bản trước đặt 0,745 (tưởng là cổ) nên khăn nằm
  // giữa đầu, không ai thấy. Xương vai đo được ở 0,40 chiều cao.
  g.position.y = height * 0.43
  g.traverse(node => { if (node.isMesh) { node.castShadow = false; node.receiveShadow = true } })
  return g
}

// ── Nhà phố ───────────────────────────────────────────────────────────────────
// Treo đèn lên mặt tiền và phủ tuyết lên nóc nhà phố quanh trường.
//
// Toạ độ nóc đến từ city.js (`nhaSanSang`), KHÔNG tính sẵn được: chiều cao thật của một căn chỉ
// biết sau khi mẫu GLB tải xong, vì nó là baked.size.y nhân tỉ lệ. Đoán bừa là đèn treo lửng lơ
// giữa trời hoặc chìm trong tường.
//
// Mỗi dây đèn 760 tam giác. Thành phố có hàng trăm căn trong vành đai chi tiết, trang trí hết là
// cộng thêm vài trăm nghìn tam giác — bằng cả cảnh hiện tại. Nên chỉ lấy khu quanh trường và cổng,
// đúng chỗ máy quay thật sự tới gần, rồi còn thưa tiếp theo `BUOC_NHA`.
const VUNG_NHA = (x, z) => (Math.abs(x) < 62 && Math.abs(z) < 62) || (Math.abs(x) < 34 && z > 30 && z < 96)
const BUOC_NHA = 3 // trang trí một căn, bỏ hai căn

export function decorateHouses(group, danhSachNha) {
  // Sắp theo toạ độ TRƯỚC khi lọc. Danh sách từ city.js xếp theo thứ tự mẫu GLB tải xong, mà thứ
  // tự đó phụ thuộc mạng — không sắp lại thì mỗi lần mở trang lại trang trí một bộ nhà khác nhau,
  // và số lượng cũng nhảy (đo được 128 rồi 130 giữa hai lần chạy).
  const chon = [...danhSachNha]
    .sort((a, b) => a.x - b.x || a.z - b.z)
    .filter((nha, i) => i % BUOC_NHA === 0 && VUNG_NHA(nha.x, nha.z))
  if (!chon.length) return { ready: Promise.resolve({ models: 0, triangles: 0 }), count: 0 }

  // Mặt tiền quay theo rotY: rotY = 0 nhìn về +Z, rotY = π nhìn về -Z. Đẩy đồ trang trí ra trước
  // mặt tiền nửa bề ngang, không thì chúng nằm lọt trong tường.
  const truoc = (nha, xa) => [nha.x + Math.sin(nha.rotY) * xa, nha.z + Math.cos(nha.rotY) * xa]

  const den = [], tuyet = [], vong = []
  chon.forEach((nha, i) => {
    const [lx, lz] = truoc(nha, nha.matTien * 0.52)
    // Mái dốc thì diềm mái thấp hơn đỉnh nóc khá nhiều; tháp đỉnh phẳng thì sát nóc.
    // Nhà phố nhìn từ xa nhất trong ba nhóm — một đoạn trọn mặt tiền là đủ, và đây là nhóm đông
    // nhất nên cắt ở đây tiết kiệm nhất.
    const rong = nha.matTien * 0.94
    den.push(...dayDen(lx, lz, nha.noc - (nha.thap ? 0.35 : 1.3), nha.rotY, rong, rong))
    // Chỉ tháp đỉnh phẳng mới đội được mảng tuyết. Đặt lên mái dốc là một tấm trắng lơ lửng.
    if (nha.thap) tuyet.push([nha.x, nha.z, nha.noc - 0.05, nha.rotY, 1])
    // Vòng nguyệt quế thưa hơn nữa: cứ ba căn một chiếc, treo ngang tầm cửa.
    if (i % 3 === 0) {
      const [wx, wz] = truoc(nha, nha.matTien * 0.54)
      vong.push([wx, wz, -2.6 + 1.95, nha.rotY])
    }
  })

  const { ready } = dungTrangTri(group, [
    { model: 'lights-colored', span: 1, axis: 'wide', shadow: false, key: 'den-nha', at: den },
    { model: 'snow-flat', span: 3.5, axis: 'wide', shadow: false, key: 'tuyet-noc', at: tuyet },
    { model: 'wreath-decorated', span: 1.25, shadow: false, key: 'vong-nha', at: vong },
  ].filter(nhom => nhom.at.length))
  return { ready, count: den.length + tuyet.length + vong.length }
}

// ── Khối nhà trong trường ─────────────────────────────────────────────────────
// Mười hai toà NHÀ A…G dựng bằng hình khối ngay trong city.js, KHÔNG phải mẫu Kenney, nên chúng
// không nằm trong danh sách nóc nhà phố ở trên. Đây mới là mấy toà khách nhìn thấy gần nhất.
//
// Toạ độ lấy thẳng từ mảng `buildings` của city.js: gốc nhóm đặt ở y = -1,04, nhà cao `h`, mặt
// tiền (chỗ gắn biển NHÀ X) luôn quay về +Z ở z + d/2.
const CAMPUS_Y = -1.04

export function decorateCampus(group, buildings) {
  const den = [], vong = [], tuyet = [], thong = []
  buildings.forEach((b, i) => {
    const matTien = b.z + b.d / 2 + 0.32
    // Dây đèn mắc ngay dưới dải trang trí ở h - 0,22, trên biển tên ở h - 0,85.
    den.push(...dayDen(b.x, matTien, CAMPUS_Y + b.h - 1.1, 0, b.w * 0.92, 2.8))
    // Vòng nguyệt quế lệch sang một bên cửa, ngang tầm mắt.
    vong.push([b.x + b.w * 0.33, matTien, CAMPUS_Y + 2.35, 0, 1.3])
    // `classic` là nhà mái ngói dốc — không đặt được mảng tuyết phẳng lên. Nhà mái bằng (có vườn
    // trên mái ở h + 0,35) thì đội được.
    if (!b.classic) tuyet.push([b.x, b.z, CAMPUS_Y + b.h + 0.52, 0, Math.min(b.w, b.d) * 0.72])
    // Cây thông nhỏ cạnh cửa, cách một toà đặt một cây cho khỏi rậm.
    if (i % 2 === 0) thong.push([b.x - b.w * 0.44, b.z + b.d / 2 + 1.5, -1.1, 0.5, 2.6])
  })
  const { ready } = dungTrangTri(group, [
    { model: 'lights-colored', span: 1, axis: 'wide', shadow: false, key: 'den-truong', at: den },
    { model: 'wreath-decorated', span: 1, shadow: false, key: 'vong-truong', at: vong },
    { model: 'snow-flat', span: 1, axis: 'wide', shadow: false, key: 'tuyet-truong', at: tuyet },
    { model: 'tree-decorated', span: 1, shadow: true, key: 'thong-truong', at: thong },
  ].filter(nhom => nhom.at.length))
  return { ready, count: den.length + vong.length + tuyet.length + thong.length }
}
