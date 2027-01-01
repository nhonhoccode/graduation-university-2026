import * as THREE from '../so3d/three.module.min.js'
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from './vendor/utils/SkeletonUtils.js'

// Ngày đầu lên Sài Gòn, ba chở Nhơn bằng chiếc xe số mượn của chị họ tới trường làm thủ tục nhập học
// (trang 3 trong src/content/story.js). Cảnh này chạy ở phần mở đầu, trước khi vào khuôn viên.
//
// Tuyến đường: city.js có một con đường chạy dọc x = 0 thẳng tới cổng ở (0, ·, 34), và cố ý không
// dựng nhà trong khoảng z = 38…85 để "giữ khoảng nhìn từ đường vào cổng trường". Xe chạy đúng tuyến đó.
const START_Z = 86, END_Z = 41.5, ROAD_Y = -2.68

export function createArrivalRide(scene, { reduced = false } = {}) {
  const group = new THREE.Group()
  group.visible = false
  scene.add(group)

  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .72, ...extra })
  const m = {
    body: mat('#c2443f'), dark: mat('#2d3038'), chrome: mat('#b9c0c7', { roughness: .35, metalness: .25 }),
    seat: mat('#23262c'), tyre: mat('#1f2126'), lamp: mat('#ffe9b8', { emissive: '#ffcf79', emissiveIntensity: .55 }),
    plate: mat('#f2f0e6'),
  }
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const box = (parent, material, x, y, z, w, h, d) => {
    const o = new THREE.Mesh(cube, material)
    o.position.set(x, y, z); o.scale.set(w, h, d); o.castShadow = true
    parent.add(o); return o
  }
  // Bánh xe quay quanh trục x nên hình trụ phải nằm ngang.
  const wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 18)
  wheelGeo.rotateZ(Math.PI / 2)

  const bike = new THREE.Group()
  bike.scale.setScalar(1.18) // nhìn từ góc máy bám theo, cỡ gốc hơi nhỏ để nhận ra là xe máy
  group.add(bike)

  function wheel(z, r) {
    const w = new THREE.Group(); w.position.set(0, r, z); bike.add(w)
    const tyre = new THREE.Mesh(wheelGeo, m.tyre)
    tyre.scale.set(.17, r * 2, r * 2); tyre.castShadow = true; w.add(tyre)
    const rim = new THREE.Mesh(wheelGeo, m.chrome)
    rim.scale.set(.19, r * 1.05, r * 1.05); w.add(rim)
    for (const a of [0, Math.PI / 3, Math.PI * 2 / 3]) {
      const spoke = box(w, m.chrome, 0, 0, 0, .07, r * 1.85, .07)
      spoke.rotation.x = a
    }
    return w
  }
  const rear = wheel(-.62, .34), front = wheel(.78, .34)

  // Thân xe số: sàn để chân thấp, yên dài, dè trước sau, tay lái và đèn.
  box(bike, m.body, 0, .52, .1, .46, .26, 1.5)
  box(bike, m.dark, 0, .33, -.04, .52, .14, 1.18)
  box(bike, m.seat, 0, .74, -.3, .44, .14, .86)
  box(bike, m.body, 0, .72, .52, .4, .3, .5)
  box(bike, m.dark, 0, .36, -.66, .42, .1, .5)
  box(bike, m.body, 0, .78, -.74, .4, .2, .26)
  box(bike, m.plate, 0, .5, -.92, .3, .18, .04)
  for (const s of [-1, 1]) {
    box(bike, m.chrome, s * .19, .62, .7, .07, .07, .5).rotation.x = -.38
    box(bike, m.dark, s * .26, .4, -.2, .1, .08, .34)
  }
  box(bike, m.chrome, 0, 1.0, .64, .76, .07, .07)
  for (const s of [-1, 1]) box(bike, m.dark, s * .36, 1.0, .62, .12, .08, .16)
  box(bike, m.lamp, 0, .92, .78, .28, .22, .1)
  box(bike, m.chrome, 0, 1.06, .5, .3, .2, .05)

  // Hai người ngồi: ba cầm lái phía trước, Nhơn ngồi sau ôm ba lô.
  const loader = new GLTFLoader()
  let riders = []
  const ready = Promise.all([
    loader.loadAsync('/models/people/kenney/character-male-c.glb'),
    loader.loadAsync('/models/people/kenney/character-male-d.glb'),
  ]).then(([dad, son]) => {
    const seat = (gltf, z, height) => {
      const model = cloneSkeleton(gltf.scene)
      model.updateMatrixWorld(true)
      const b = new THREE.Box3().setFromObject(model)
      const size = b.getSize(new THREE.Vector3()), center = b.getCenter(new THREE.Vector3())
      const s = height / size.y
      model.scale.setScalar(s)
      model.position.set(-center.x * s, -b.min.y * s, -center.z * s)
      model.traverse(n => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false } })
      // Không xoay thêm π ở đây: nhóm `bike` đã quay π để đầu xe hướng về cổng, cộng thêm nữa
      // thành 2π tức là ngồi quay lưng lại hướng chạy, nhìn như đang nằm ngửa trên xe.
      const root = new THREE.Group(); root.position.set(0, .78, z)
      root.add(model); bike.add(root)
      const mixer = new THREE.AnimationMixer(model)
      const clip = gltf.animations.find(a => /^sit$/i.test(a.name)) || gltf.animations.find(a => /^idle$/i.test(a.name))
      if (clip) mixer.clipAction(clip).play()
      mixer.update(.2)
      return { root, mixer }
    }
    riders = [seat(dad, .18, 1.62), seat(son, -.44, 1.46)]
    // Mũ bảo hiểm cho cả hai: chi tiết nhỏ nhưng thiếu thì nhìn sai hẳn đường phố Việt Nam.
    for (const [i, r] of riders.entries()) {
      const helmet = new THREE.Group(); helmet.position.y = i ? 1.3 : 1.45; r.root.add(helmet)
      box(helmet, i ? m.body : m.dark, 0, 0, 0, .46, .36, .5)
      box(helmet, m.chrome, 0, -.03, -.22, .36, .16, .08)
    }
    return riders
  }).catch(() => { riders = [] })

  const from = new THREE.Vector3(0, ROAD_Y, START_Z), to = new THREE.Vector3(0, ROAD_Y, END_Z)
  const position = new THREE.Vector3()
  let spin = 0

  return {
    group,
    ready,
    // Vị trí xe trên quãng đường, p = 0 ở xa nhất, p = 1 là dừng trước lối vào cổng.
    setProgress(p, dt = 0) {
      const t = THREE.MathUtils.clamp(p, 0, 1)
      position.copy(from).lerp(to, t)
      bike.position.copy(position)
      bike.rotation.y = Math.PI // chạy theo chiều z giảm dần, đầu xe hướng về cổng
      if (!reduced) {
        // Bánh quay theo quãng đường thật và xe hơi nhún khi chạy.
        const travelled = from.distanceTo(to) * t
        spin = -travelled / .34
        rear.rotation.x = front.rotation.x = spin
        bike.position.y += Math.sin(travelled * 1.7) * .012
        bike.rotation.z = Math.sin(travelled * .55) * .018
      }
      for (const r of riders) r.mixer?.update(dt)
      return position
    },
    setVisible(flag) { group.visible = flag },
    dispose() {
      group.removeFromParent()
      wheelGeo.dispose(); cube.dispose()
      for (const material of Object.values(m)) material.dispose()
    },
  }
}
