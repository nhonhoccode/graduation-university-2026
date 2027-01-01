import * as THREE from '../so3d/three.module.min.js'

const bounds = { left: -42, right: 42, top: -35, bottom: 32 }
const placeNames = {
  guard: 'Bác bảo vệ', friends: 'Nhóm bạn', elevator: 'Sảnh Nhà V',
  library: 'Thư viện Nhà A', garden: 'Ghế trong vườn',
}

// Sơ đồ nhỏ và nét dẫn đường cùng dùng vị trí thật trong cảnh, không điều khiển camera.
export function createNavigation(scene, people, buildings, journey, exploration) {
  const canvas = document.querySelector('#campus-minimap'), ctx = canvas.getContext('2d')
  const panel = document.querySelector('#campus-map'), toggle = document.querySelector('#map-overview')
  const close = document.querySelector('#map-close'), choices = document.querySelector('#discovery-places')
  const count = document.querySelector('#discovery-count'), places = exploration.places
  const status = document.querySelector('#walk-status')
  const scale = Math.min((canvas.width - 40) / (bounds.right - bounds.left), (canvas.height - 40) / (bounds.bottom - bounds.top))
  const marginX = (canvas.width - (bounds.right - bounds.left) * scale) / 2
  const marginY = (canvas.height - (bounds.bottom - bounds.top) * scale) / 2
  const mapPoint = (x, z) => ({ x: marginX + (x - bounds.left) * scale, y: marginY + (z - bounds.top) * scale })
  let walking = false, opened = false, lastUpdate = -Infinity, knownKey = '', lastRouteKey = '', lastMapKey = ''
  let heading = 0, previousX = people.player.position.x, previousZ = people.player.position.z

  // Nội dung tĩnh chỉ vẽ một lần; khi mở bản đồ chỉ cập nhật các chấm và lộ trình.
  const backdrop = document.createElement('canvas'); backdrop.width = canvas.width; backdrop.height = canvas.height
  const b = backdrop.getContext('2d')
  b.fillStyle = '#f4efdf'; b.fillRect(0, 0, backdrop.width, backdrop.height)
  b.fillStyle = '#e6e5d2'; b.strokeStyle = '#c9cbbb'; b.lineWidth = 1.5
  b.beginPath(); b.roundRect(marginX, marginY, 84 * scale, 67 * scale, 10); b.fill(); b.stroke()
  b.strokeStyle = '#fbf7ea'; b.lineWidth = 4 * scale; b.lineCap = 'round'
  for (const [[x1, z1], [x2, z2]] of [
    [[0, 30], [0, -12]], [[-22, 24], [20, 24]], [[-22, -11], [19, -11]],
    [[-21, 25], [-21, -22]], [[18, 24], [18, -21]],
  ]) {
    const from = mapPoint(x1, z1), to = mapPoint(x2, z2)
    b.beginPath(); b.moveTo(from.x, from.y); b.lineTo(to.x, to.y); b.stroke()
  }
  const garden = mapPoint(0, 6)
  b.fillStyle = '#d2ddc6'; b.strokeStyle = '#b1c4a6'; b.lineWidth = 1.5
  b.beginPath(); b.arc(garden.x, garden.y, 14.45 * scale, 0, Math.PI * 2); b.fill(); b.stroke()
  b.strokeStyle = '#f7f1df'; b.lineWidth = 1.5 * scale
  b.beginPath(); b.moveTo(garden.x, garden.y - 14 * scale); b.lineTo(garden.x, garden.y + 14 * scale); b.stroke()
  b.beginPath(); b.moveTo(garden.x - 14 * scale, garden.y); b.lineTo(garden.x + 14 * scale, garden.y); b.stroke()
  const lake = mapPoint(-7.7, 12.4)
  b.fillStyle = '#79b4a7'; b.strokeStyle = '#629e92'; b.lineWidth = 1.5
  b.beginPath(); b.ellipse(lake.x, lake.y, 4.45 * scale, 3.15 * scale, 0, 0, Math.PI * 2); b.fill(); b.stroke()
  b.textAlign = 'center'; b.textBaseline = 'middle'; b.font = '700 13px "Be Vietnam Pro", sans-serif'
  for (const building of buildings) {
    const center = mapPoint(building.x, building.z), width = building.w * scale, depth = building.d * scale
    b.fillStyle = building.code === 'E' ? '#8e5965' : '#a4aba2'
    b.strokeStyle = building.code === 'E' ? '#77434f' : '#88978d'; b.lineWidth = 1.5
    b.beginPath(); b.roundRect(center.x - width / 2, center.y - depth / 2, width, depth, 3); b.fill(); b.stroke()
    b.fillStyle = '#fffdf2'; b.fillText(building.code === 'E' ? 'E · E4' : building.code, center.x, center.y)
  }
  b.fillStyle = '#68766b'; b.font = '600 11px "Be Vietnam Pro", sans-serif'
  const gate = mapPoint(0, 30.5); b.fillText('CỔNG TRƯỜNG', gate.x, gate.y)
  b.fillStyle = '#5b6d61'; b.fillText('BẮC ↑', canvas.width - 48, 11)

  const capacity = 2048, coordinates = new Float32Array(capacity * 3), distances = new Float32Array(capacity)
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(coordinates, 3).setUsage(THREE.DynamicDrawUsage)
  const lineDistance = new THREE.BufferAttribute(distances, 1).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position); geometry.setAttribute('lineDistance', lineDistance); geometry.setDrawRange(0, 0)
  const material = new THREE.LineDashedMaterial({ color: '#b96575', dashSize: .75, gapSize: .34, transparent: true, opacity: .9, depthWrite: false, toneMapped: false })
  const routeLine = new THREE.Line(geometry, material)
  routeLine.name = 'Walking route'; routeLine.visible = false; routeLine.frustumCulled = false
  routeLine.raycast = () => {}; scene.add(routeLine)

  const buttons = places.map(place => {
    const button = document.createElement('button'); button.type = 'button'
    button.textContent = placeNames[place.id] || place.title
    const go = () => {
      if (!walking) return
      if (exploration.navigate(place.id)) open(false)
      else if(status) status.textContent = 'Mình chưa tìm được lối đến đó. Bạn thử một đoạn sân gần hơn nhé.'
    }
    button.addEventListener('click', go); choices.append(button)
    return { place, button, go }
  })

  function updateDiscoveries() {
    const known = new Set(exploration.discoveries), key = [...known].sort().join('|')
    if (key === knownKey && count.dataset.ready) return known
    knownKey = key; count.dataset.ready = 'true'
    count.textContent = `Góc đã ghé ${known.size} / ${places.length}`
    for (const { place, button } of buttons) {
      const visited = known.has(place.id), name = placeNames[place.id] || place.title
      button.classList.toggle('visited', visited)
      button.dataset.visited=String(visited)
      button.textContent = `${visited ? '✓ ' : ''}${name}`
      button.setAttribute('aria-label', `${name}${visited ? ' · Đã ghé' : ''}`)
    }
    return known
  }

  function drawMap(known = new Set(exploration.discoveries)) {
    if (!opened) return
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(backdrop, 0, 0)
    const route = people.route || [], player = people.player.position, start = mapPoint(player.x, player.z)
    if (route.length) {
      ctx.strokeStyle = '#ad5e70'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(start.x, start.y)
      for (const point of route) { const p = mapPoint(point.x, point.z); ctx.lineTo(p.x, p.y) }
      ctx.stroke(); ctx.setLineDash([])
    }
    for (const place of places) {
      const p = mapPoint(...place.approach)
      ctx.fillStyle = known.has(place.id) ? '#648366' : '#d69c45'; ctx.strokeStyle = '#fff9e9'; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    if (journey.target) {
      const p = mapPoint(journey.target.x, journey.target.z)
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-.13)
      ctx.fillStyle = '#fffdf0'; ctx.strokeStyle = '#ac5868'; ctx.lineWidth = 2
      ctx.fillRect(-5, -7, 10, 14); ctx.strokeRect(-5, -7, 10, 14)
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.lineTo(2, -2); ctx.moveTo(-2, 2); ctx.lineTo(2, 2); ctx.stroke(); ctx.restore()
    }
    ctx.save(); ctx.translate(start.x, start.y); ctx.rotate(-heading)
    ctx.fillStyle = '#2e6656'; ctx.strokeStyle = '#fffdf1'; ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(-6, -5); ctx.lineTo(0, -2); ctx.lineTo(6, -5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore()
  }

  function updateRoute() {
    const route = people.route || [], player = people.player.position
    if (!walking || !route.length) { routeLine.visible = false; lastRouteKey = ''; return }
    const key = `${player.x.toFixed(2)},${player.z.toFixed(2)}:${route.map(p => `${p.x},${p.z}`).join(';')}`
    if (key === lastRouteKey) return
    lastRouteKey = key
    let written = 0, distance = 0, previous = null
    const append = (x, z) => {
      if (written >= capacity) return
      const y = people.floor(x, z) + .13, offset = written * 3
      coordinates[offset] = x; coordinates[offset + 1] = y; coordinates[offset + 2] = z
      if (previous) distance += Math.hypot(x - previous.x, z - previous.z)
      distances[written] = distance; previous = { x, z }; written++
    }
    append(player.x, player.z)
    let from = { x: player.x, z: player.z }
    for (const point of route) {
      const subdivisions = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.z - from.z) / .55))
      for (let i = 1; i <= subdivisions && written < capacity; i++) {
        const t = i / subdivisions; append(from.x + (point.x - from.x) * t, from.z + (point.z - from.z) * t)
      }
      from = point
      if (written >= capacity) break
    }
    geometry.setDrawRange(0, written)
    position.clearUpdateRanges(); position.addUpdateRange(0, written * 3); position.needsUpdate = true
    lineDistance.clearUpdateRanges(); lineDistance.addUpdateRange(0, written); lineDistance.needsUpdate = true
    routeLine.visible = written > 1
  }

  function open(value, restoreFocus = false) {
    opened = walking && value; panel.hidden = !opened; toggle.setAttribute('aria-expanded', String(opened))
    if (opened) { drawMap(); lastMapKey = ''; people.clearKeys() }
    else if (restoreFocus) toggle.focus({ preventScroll: true })
  }
  const onToggle = () => open(!opened)
  const onClose = () => open(false, true)
  const onMapKey = event => {
    if (event.key === 'Escape') { event.preventDefault(); open(false, true) }
    // Chọn địa điểm bằng bàn phím không đồng thời điều khiển nhân vật phía sau.
    event.stopPropagation()
  }
  const onClick = event => {
    if (!walking || !opened) return
    const rect = canvas.getBoundingClientRect(), px = (event.clientX - rect.left) * canvas.width / rect.width, py = (event.clientY - rect.top) * canvas.height / rect.height
    const x = (px - marginX) / scale + bounds.left, z = (py - marginY) / scale + bounds.top
    const place = places.find(place => Math.hypot(x - place.approach[0], z - place.approach[1]) < 1.8)
    let moved = false
    if (place) moved = exploration.navigate(place.id)
    else if (journey.target && Math.hypot(x - journey.target.x, z - journey.target.z) < 2) moved = journey.navigate()
    else if (people.allowed(x, z)) moved = people.goTo(x, z)
    if (moved) open(false)
    else if(status) status.textContent = 'Chọn một đoạn lối đi cạnh tòa nhà để mình đi tới nhé.'
    updateRoute(); drawMap()
  }
  toggle.addEventListener('click', onToggle); close.addEventListener('click', onClose)
  panel.addEventListener('keydown', onMapKey); canvas.addEventListener('click', onClick)
  updateDiscoveries()

  return {
    update(now) {
      if (!walking || now - lastUpdate < 125) return
      lastUpdate = now
      const player = people.player.position, dx = player.x - previousX, dz = player.z - previousZ
      if (Math.hypot(dx, dz) > .01) heading = Math.atan2(dx, dz)
      if (Number.isFinite(people.heading)) heading = people.heading
      previousX = player.x; previousZ = player.z
      const known = updateDiscoveries(); updateRoute()
      if (opened) {
        const target = journey.target, key = `${lastRouteKey}|${player.x.toFixed(2)},${player.z.toFixed(2)},${heading.toFixed(2)}|${target?.x},${target?.z}|${knownKey}`
        if (key !== lastMapKey) { lastMapKey = key; drawMap(known) }
      }
    },
    setVisible(value) {
      walking = value
      if (!walking) { open(false); routeLine.visible = false }
      else { lastUpdate = -Infinity; lastRouteKey = ''; lastMapKey = '' }
    },
    dispose() {
      toggle.removeEventListener('click', onToggle); close.removeEventListener('click', onClose)
      panel.removeEventListener('keydown', onMapKey); canvas.removeEventListener('click', onClick)
      for (const { button, go } of buttons) { button.removeEventListener('click', go); button.remove() }
      scene.remove(routeLine); geometry.dispose(); material.dispose()
    },
  }
}
