import * as THREE from '../so3d/three.module.min.js'

// Một hòn đảo tròn như mặt đồng hồ: bốn lối đi tỏa ra bốn góc của ký ức.
export function createGarden(scene) {
  const world = new THREE.Group(); scene.add(world)
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: .82, ...extra })
  const m = {
    night: material('#17213d'), ink: material('#10172a'), blue: material('#4e7784'), sky: material('#91b7a2'),
    ground: material('#e4d9c7'), pale: material('#f5ecdb'), white: material('#fffafa'),
    pink: material('#dc8298'), rose: material('#b96f7e'), lilac: material('#c3919f'),
    water: material('#4ca798', { roughness: .3, metalness: .12 }),
    glow: material('#fff4f7', { emissive: '#f3b7d7', emissiveIntensity: .35 }),
    glass: material('#91bbb0', { roughness: .35, metalness: .08 }),
    // Hai cái dốc lên vườn. Trước đây mỗi cái tự tạo một MeshStandardMaterial inline cùng màu
    // #f5ecdb, nên chúng đứng ngoài mọi bảng màu — lớp Noel phủ tuyết cả sân mà hai cái dốc vẫn
    // vàng kem, hiện ra một mảng be rất lộ. Gom về đây để dùng chung và ăn theo setWinter.
    ramp: material('#f5ecdb', { roughness: .9, side: THREE.DoubleSide }),
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1), sphereGeo = new THREE.IcosahedronGeometry(1, 1)
  const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 16)
  function box(parent, material, x, y, z, w, h, d, cast = true) {
    const mesh = new THREE.Mesh(boxGeo, material); mesh.position.set(x, y, z); mesh.scale.set(w, h, d)
    mesh.castShadow = cast; mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  function sphere(parent, material, x, y, z, sx, sy = sx, sz = sx) {
    const mesh = new THREE.Mesh(sphereGeo, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz)
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  function cylinder(parent, material, x, y, z, radius, height, segments = 16) {
    const mesh = new THREE.Mesh(segments === 16 ? cylinderGeo : new THREE.CylinderGeometry(1, 1, 1, segments), material)
    mesh.position.set(x, y, z); mesh.scale.set(radius, height, radius)
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  function ring(parent, material, x, y, z, radius, tube, horizontal = true) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 72), material)
    mesh.position.set(x, y, z); if (horizontal) mesh.rotation.x = Math.PI / 2
    mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh
  }
  function sign(text, sub = '') {
    const c = document.createElement('canvas'); c.width = 768; c.height = 240
    const ctx = c.getContext('2d'); ctx.fillStyle = '#1b2c4b'; ctx.fillRect(0, 0, c.width, c.height)
    ctx.strokeStyle = '#f2c5dd'; ctx.lineWidth = 5; ctx.strokeRect(9, 9, c.width - 18, c.height - 18)
    ctx.fillStyle = '#fff8fa'; ctx.textAlign = 'center'; ctx.font = '700 68px "Be Vietnam Pro", serif'; ctx.fillText(text, 384, sub ? 102 : 145)
    if (sub) { ctx.font = '600 29px "Be Vietnam Pro", sans-serif'; ctx.fillStyle = '#efc2dc'; ctx.fillText(sub, 384, 164) }
    const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4
    return new THREE.MeshStandardMaterial({ map: texture, roughness: .9 })
  }
  function signPlane(parent, text, sub, x, y, z, w, h) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sign(text, sub)); mesh.position.set(x, y, z); parent.add(mesh)
  }
  let seed = 25112026
  function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

  // Đảo tròn, viền như một mặt đồng hồ nổi giữa mây.
  cylinder(world, m.night, 0, -.68, 0, 14.8, .96, 96)
  cylinder(world, m.white, 0, -.16, 0, 14.7, .13, 96)
  cylinder(world, m.ground, 0, -.055, 0, 14.48, .1, 96)
  ring(world, m.pink, 0, -.63, 0, 14.81, .035)
  ring(world, m.pale, 0, .005, 0, 13.95, .055)
  // Two real, sloping entrances connect the raised garden with the campus floor.
  // Their dimensions match people.floor(), so feet no longer jump through a ledge.
  for(const direction of [-1,1]){
    const near=14.4*direction,far=17.4*direction
    const vertices=new Float32Array([-2.7,.05,near,2.7,.05,near,-2.7,-1.04,far,2.7,-1.04,far])
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(vertices,3));geometry.setIndex([0,2,1,1,2,3]);geometry.computeVertexNormals()
    const ramp=new THREE.Mesh(geometry,m.ramp);ramp.receiveShadow=true;world.add(ramp)
  }
  for (let i = 0; i < 20; i++) {
    const a = i * Math.PI * 2 / 20, x = Math.sin(a) * 14.5, z = Math.cos(a) * 14.5
    box(world, i % 5 ? m.pale : m.pink, x, .03, z, .2, .035, i % 5 ? .35 : .6, false).rotation.y = a
  }

  // Dải đường uốn cong theo bốn hướng, không có một trục chính duy nhất.
  function path(points, width) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, .09, z)))
    const vertices = [], indices = [], divisions = 56
    for (let i = 0; i <= divisions; i++) {
      const t = i / divisions, p = curve.getPoint(t), tangent = curve.getTangent(t), nx = -tangent.z, nz = tangent.x
      vertices.push(p.x + nx * width / 2, p.y, p.z + nz * width / 2, p.x - nx * width / 2, p.y, p.z - nz * width / 2)
      if (i < divisions) { const j = i * 2; indices.push(j, j + 2, j + 1, j + 1, j + 2, j + 3) }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3)); geo.setIndex(indices); geo.computeVertexNormals()
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#f6f4f7', roughness: .95, side: THREE.DoubleSide })); mesh.receiveShadow = true; world.add(mesh)
    for (let i = 1; i <= 9; i++) {
      const p = curve.getPoint(i / 10), tangent = curve.getTangent(i / 10)
      const mark = box(world, i % 2 ? m.pale : m.pink, p.x, .105, p.z, .1, .02, .24, false)
      mark.rotation.y = Math.atan2(tangent.x, tangent.z)
    }
  }
  path([[-1.5,-1.3],[-3.4,-3.9],[-5.1,-4.4],[-7.7,-6.5]], 1.55)
  path([[1.5,-1.3],[3.7,-3.2],[5.2,-4.7],[7.4,-5.4]], 1.55)
  path([[-1.5,1.5],[-3.8,3.4],[-5.5,3.8],[-7.5,5.5]], 1.55)
  path([[1.6,1.4],[3.7,2.8],[5.2,4.9],[7.2,6.2]], 1.55)

  // Quảng trường trung tâm là một chiếc la bàn ghi dấu bốn năm.
  cylinder(world, m.night, 0, .10, 0, 3.75, .22, 72)
  cylinder(world, m.white, 0, .24, 0, 3.58, .1, 72)
  cylinder(world, m.blue, 0, .31, 0, 3.21, .05, 72)
  cylinder(world, m.pale, 0, .35, 0, 3.03, .04, 72)
  ring(world, m.pink, 0, .39, 0, 2.64, .038)
  ring(world, m.blue, 0, .39, 0, 2.15, .025)
  const compassCanvas = document.createElement('canvas'); compassCanvas.width = compassCanvas.height = 512
  const cx = compassCanvas.getContext('2d'); cx.clearRect(0, 0, 512, 512)
  cx.fillStyle = '#334f7c'; cx.beginPath()
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 28 : i % 4 ? 80 : 135; const x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r; i ? cx.lineTo(x, y) : cx.moveTo(x, y) }
  cx.closePath(); cx.fill(); cx.fillStyle = '#efb6d4'; cx.beginPath(); cx.arc(256, 256, 20, 0, Math.PI * 2); cx.fill()
  cx.font = '600 29px "Be Vietnam Pro"'; cx.textAlign = 'center'; cx.fillStyle = '#334f7c'
  ;[['2022',256,53],['2023',458,266],['2024',256,475],['2025',54,266]].forEach(([t,x,y]) => cx.fillText(t,x,y))
  const compassTexture = new THREE.CanvasTexture(compassCanvas); compassTexture.colorSpace = THREE.SRGBColorSpace
  const compass = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3), new THREE.MeshStandardMaterial({ map: compassTexture, transparent: true, depthWrite: false }))
  compass.rotation.x = -Math.PI / 2; compass.position.y = .405; world.add(compass)

  // Mỗi hướng có một cuốn sổ nhỏ phát sáng, như bốn cột mốc của hành trình.
  for (const [index, x, z] of [[1,-4.8,-2.2],[2,4.8,-2.2],[3,-4.8,2.2],[4,4.8,2.2]]) {
    const marker = new THREE.Group(); marker.position.set(x, 0, z); marker.rotation.y = index % 2 ? .2 : -.2; world.add(marker)
    cylinder(marker, m.night, 0, .12, 0, .47, .24, 16)
    cylinder(marker, m.white, 0, .29, 0, .38, .1, 16)
    box(marker, m.blue, 0, .84, 0, .7, 1.02, .15)
    box(marker, m.white, 0, .84, .09, .59, .9, .05)
    box(marker, m.pink, -.16, .84, .13, .08, .72, .025)
    for (let line = 0; line < index; line++) box(marker, m.blue, .06, .56 + line * .14, .13, .23, .035, .025)
    sphere(marker, m.glow, 0, 1.48, 0, .12)
  }

  // Đài trăng: một tác phẩm điêu khắc có thể nhận ra từ mọi góc.
  const moon = new THREE.Group(); moon.position.set(-8.1, 0, -6.8); world.add(moon)
  cylinder(moon, m.night, 0, .15, 0, 3.05, .3, 56)
  cylinder(moon, m.white, 0, .34, 0, 2.85, .11, 56)
  cylinder(moon, m.lilac, 0, .42, 0, 2.52, .08, 56)
  ring(moon, m.pink, 0, .48, 0, 2.18, .055)
  const crescent = new THREE.Shape(); crescent.moveTo(.5, 2.35)
  crescent.bezierCurveTo(-2.9, 2.15, -3.15, -1.8, .5, -2.35)
  crescent.bezierCurveTo(-1.12, -1.55, -1.24, 1.55, .5, 2.35)
  const crescentMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(crescent, { depth: .3, bevelEnabled: true, bevelThickness: .07, bevelSize: .07, bevelSegments: 2, curveSegments: 32 }), m.white)
  crescentMesh.position.set(.38, 2.8, -.3); crescentMesh.castShadow = true; moon.add(crescentMesh)
  ring(moon, m.blue, 0, 2.82, -.55, 2.55, .05, false)
  sphere(moon, m.pink, 1.6, 4.6, -.25, .22)
  cylinder(moon, m.blue, 0, .65, 0, .9, .25, 32)

  // Thư viện mây: những cuốn sách lớn xếp thành một căn nhà nhỏ.
  const library = new THREE.Group(); library.position.set(7.9, 0, -6.3); library.rotation.y = -.15; world.add(library)
  cylinder(library, m.pale, 0, .12, 0, 3.25, .24, 56)
  box(library, m.night, 0, .38, 0, 4.8, .28, 3.5)
  box(library, m.white, 0, .95, 0, 4.45, .85, 3.15)
  box(library, m.blue, 0, 1.45, 0, 4.9, .18, 3.5)
  box(library, m.pink, -.1, 1.6, .05, 4.65, .12, 3.35)
  box(library, m.night, 0, 2.55, -.55, 4.2, 1.85, 1.9)
  box(library, m.glass, 0, 2.55, .43, 3.85, 1.5, .08)
  for (const x of [-1.3, -.65, 0, .65, 1.3]) {
    box(library, [m.white, m.pink, m.blue, m.lilac][Math.round((x + 1.3) * 5) % 4], x, 2.42, .5, .38, .82 + random() * .25, .1)
  }
  box(library, m.white, 0, 3.55, -.55, 4.55, .17, 2.1)
  box(library, m.blue, 0, 3.69, -.55, 4.75, .12, 2.25)
  signPlane(library, 'NHÀ KÝ ỨC', 'BỐN NĂM TRONG MỘT CUỐN SỔ', 0, 3.05, .54, 3.35, .7)
  for (const x of [-1.4, -.7, 0, .7, 1.4]) {
    const book = box(library, [m.pink, m.white, m.lilac, m.blue, m.white][Math.round((x + 1.4) / .7)], x, 4.1, -.55, .5, .7 + random() * .25, 1.05)
    book.rotation.z = (random() - .5) * .15
  }
  sphere(library, m.glow, 2.1, 3.95, -.55, .22)
  for (const [x, z] of [[-2.65,.6],[2.55,.2]]) {
    box(library, m.white, x, .3, z, .8, .6, .8)
    box(library, m.pink, x, .64, z, .7, .08, .7)
    for (let i = 0; i < 3; i++) box(library, [m.blue,m.lilac,m.white][i], x - .2 + i * .2, .92, z, .15, .5 + random() * .3, .38)
  }

  // Hồ mây với thuyền giấy và các viên đá tròn để ngồi ngắm trời.
  const lake = new THREE.Group(); lake.position.set(-7.7, 0, 6.4); lake.rotation.y = -.35; world.add(lake)
  const edge = cylinder(lake, m.white, 0, .1, 0, 1, .16, 64); edge.scale.set(4.1, .16, 2.85)
  const water = cylinder(lake, m.water, 0, .2, 0, 1, .06, 64); water.scale.set(3.85, .06, 2.6)
  for (const [x,z,r] of [[-1.6,-.6,.4],[1.1,1.2,.55],[2,-.9,.3]]) { const ripple = ring(lake, m.pale, x, .235, z, r, .025); ripple.scale.z = .65 }
  for (let i = 0; i < 6; i++) cylinder(lake, i % 2 ? m.pink : m.white, -3.1 + i * .95, .28, 1.05 + Math.sin(i * .7) * .2, .32, .16, 10)
  const boat = new THREE.Group(); boat.position.set(.1, .4, -.45); boat.rotation.y = .3; lake.add(boat)
  const hull = new THREE.Mesh(new THREE.ConeGeometry(.6, .75, 3), m.white); hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.scale.set(.55, 1.1, 1); boat.add(hull)
  const sail = new THREE.Mesh(new THREE.ConeGeometry(.42, .9, 3), m.pink); sail.position.y = .48; sail.rotation.y = Math.PI / 2; boat.add(sail)
  for (const [x,z] of [[-2.7,-1.6],[2.9,1.6],[3.6,-.5]]) {
    for (let i = 0; i < 3; i++) {
      const reed = box(lake, i % 2 ? m.blue : m.lilac, x + i * .12, .45 + i * .06, z, .04, .55 + i * .12, .04)
      reed.rotation.z = (i - 1) * .18
    }
  }

  // Góc vườn yên tĩnh; lễ trao bằng diễn ra trong không gian Nhà E riêng.
  const terrace = new THREE.Group(); terrace.position.set(7.7, 0, 6.5); world.add(terrace)
  cylinder(terrace, m.night, 0, .12, 0, 3.05, .24, 56)
  cylinder(terrace, m.white, 0, .28, 0, 2.9, .1, 56)
  cylinder(terrace, m.ground, 0, .35, 0, 2.7, .08, 56)
  ring(terrace, m.pink, 0, .4, 0, 2.4, .04)
  signPlane(terrace, 'VƯỜN KÝ ỨC', 'MỘT KHOẢNG DỪNG CHÂN', 0, 1.45, -.7, 2.7, .75)

  // Tán lá hình giọt nước cùng những bụi vườn bố trí thành cụm tự do.
  function tree(x, z, size, color = m.blue) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(size); world.add(g)
    cylinder(g, m.night, 0, 1.0, 0, .1, 2)
    const left = cylinder(g, m.night, -.27, 1.55, 0, .055, 1); left.rotation.z = -.55
    const right = cylinder(g, m.night, .27, 1.65, 0, .055, 1); right.rotation.z = .55
    sphere(g, color, 0, 2.5, -.06, .48, 1.05, .42)
    const leafLeft = sphere(g, m.sky, -.55, 2.02, .02, .42, .83, .38); leafLeft.rotation.z = .5
    const leafRight = sphere(g, color, .55, 2.1, .04, .42, .83, .38); leafRight.rotation.z = -.5
    sphere(g, m.pink, .2, 3.17, .05, .1)
  }
  ;[[-12,-3,.95],[-12,1,.75],[-11,10,.75],[-4,-11,.82],[1,-12,.7],[12,-2,.9],[12,2,.72],[10,11,.8],[1,12,.9],[-3,12,.7]].forEach(([x,z,s],i) => tree(x,z,s,i % 3 ? m.blue : m.lilac))
  function bench(x, z, rotation) {
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = rotation; world.add(b)
    for (const xx of [-.55,.55]) box(b, m.night, xx, .25, 0, .08, .5, .42)
    box(b, m.white, 0, .52, 0, 1.5, .11, .52); box(b, m.pink, 0, .9, -.22, 1.5, .44, .1)
  }
  bench(-4, -8.4, -.5); bench(3.5, 9.5, .7); bench(-11, 3.5, -1)
  function lantern(x,z) {
    cylinder(world, m.night, x,.7,z,.055,1.4); cylinder(world,m.white,x,1.43,z,.12,.12)
    sphere(world,m.glow,x,1.65,z,.19,.24,.19)
  }
  ;[[-3.7,-2],[-2,-3.7],[3.6,-2],[2,-3.7],[-3.5,2.4],[-2,3.7],[3.5,2.4],[2,3.7],[-6,-8],[5,-9],[5,8]].forEach(([x,z]) => lantern(x,z))
  // Những luống hoa thấp và cụm cỏ có sắc xanh, hồng, trắng dọc mép đảo.
  for (const [x,z,scale] of [[-10,-9,1],[-12,5,.85],[-5,-12,1],[2,-12,.85],[12,-9,1],[12,3,.95],[11,10,1],[4,12,.85],[-4,12,1],[-10,10,.85],[-1,-8,.7],[.2,8,.8]]) {
    const bed = cylinder(world, m.sky, x, .07, z, 1, .1, 20); bed.scale.set(1.2 * scale, .1, .7 * scale)
    for (let i = 0; i < 7; i++) {
      const dx = (random() - .5) * 1.7 * scale, dz = (random() - .5) * .9 * scale, height = .2 + random() * .25
      cylinder(world, m.blue, x + dx, .15 + height / 2, z + dz, .025, height)
      sphere(world, [m.pink,m.white,m.lilac][i % 3], x + dx, .2 + height, z + dz, .1 + random() * .06)
    }
  }
  for (let i = 0; i < 95; i++) {
    const a = random() * Math.PI * 2, r = 10 + random() * 3.8, x = Math.cos(a) * r, z = Math.sin(a) * r
    sphere(world, i % 3 ? m.pink : m.white, x, .12, z, .05 + random() * .08)
  }
  // Mây trôi ngay dưới mép đảo tạo cảm giác đảo đang lơ lửng.
  const cloudGroup = new THREE.Group(); world.add(cloudGroup)
  for (const [a, spread] of [[.18,1.1],[1.36,.85],[2.7,1],[4.15,.9],[5.2,1.1]]) {
    const x = Math.sin(a) * 14.8, z = Math.cos(a) * 14.8
    for (let j = -2; j <= 2; j++) sphere(cloudGroup, j % 2 ? m.pale : m.white, x + Math.cos(a) * j * .55 * spread, -.7 + Math.abs(j) * .04, z - Math.sin(a) * j * .55 * spread, .62 + (2 - Math.abs(j)) * .15, .35, .58)
  }

  const particleGeo = new THREE.BufferGeometry(), positions = new Float32Array(75 * 3)
  for (let i = 0; i < 75; i++) { positions[i * 3] = (random() - .5) * 32; positions[i * 3 + 1] = 1 + random() * 11; positions[i * 3 + 2] = (random() - .5) * 32 }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const particles = new THREE.Points(particleGeo, new THREE.PointsMaterial({ color: '#fff1fa', size: .12, transparent: true, opacity: .8, depthWrite: false })); scene.add(particles)
  // Vườn mây là một đĩa nổi riêng với bảng màu riêng, nên lớp Noel của city.js không chạm tới.
  // Không phủ tuyết ở đây thì giữa sân trắng xoá hiện một mảng be tròn, nhìn như thiếu kết cấu.
  const SNOW_TINTS = new Map([
    [m.ground, '#d2dde3'], [m.pale, '#e7eef2'], [m.sky, '#aec8c1'], [m.blue, '#6f90a0'],
    [m.water, '#8fb5ad'], [m.ramp, '#dfe8ed'],
  ])
  const SNOW_BACKUP = new Map([...SNOW_TINTS.keys()].map(mat => [mat, mat.color.clone()]))
  let wintering = false
  function setWinter(on) {
    const want = !!on
    if (want === wintering) return
    wintering = want
    for (const [mat, snow] of SNOW_TINTS) {
      if (wintering) mat.color.set(snow); else mat.color.copy(SNOW_BACKUP.get(mat))
    }
  }

  return { world, particles, setWinter, animate(now) { particles.position.y = Math.sin(now / 3000) * .35; particles.rotation.y = Math.sin(now / 12000) * .02 } }
}
