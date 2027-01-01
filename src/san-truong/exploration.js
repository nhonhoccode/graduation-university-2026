import * as THREE from '../so3d/three.module.min.js'

// Những cuộc gặp bên đường là lựa chọn của khách, độc lập với 14 trang truyện.
const places = [
  {
    id: 'guard', title: 'Một lời chào ở cổng', speaker: 'Bác bảo vệ', icon: 'chat',
    x: -11.5, z: 30.5, approach: [-9, 28.7],
    line: 'Vào trường thì dắt xe giúp bác nhé. Đi thẳng qua sân là tới Nhà E; cứ thong thả, hôm nay là ngày vui mà!',
    action: 'Chào bác bảo vệ', stamp: 'Lời chào đầu ngày',
  },
  {
    id: 'friends', title: 'Đi cùng nhau một đoạn', speaker: 'Hai người bạn trên sân', icon: 'chat',
    x: -11.8, z: 21, approach: [-12, 22.3],
    line: 'Nhớ hồi mới vào trường cứ phải hỏi đường hoài không? Nay đi qua đâu cũng có chuyện để kể. Lát chụp với nhau một tấm nha!',
    action: 'Ghé chào hai bạn', stamp: 'Bạn cùng đường',
  },
  {
    id: 'elevator', title: 'Chờ nhau trước thang máy', speaker: 'Nhóm bạn ở Nhà V', icon: 'chat',
    x: -17, z: -22.4, approach: [-17, -21.2],
    line: 'Cậu tới rồi! Tụi mình đang đợi bạn còn lại. Mấy phút chờ thang máy ngày trước toàn để hỏi nhau bài tập với chuyện ăn trưa.',
    action: 'Đứng lại trò chuyện', stamp: 'Một cuộc hẹn nhỏ',
  },
  {
    id: 'library', title: 'Góc thư viện quen', speaker: 'Trước Nhà A · Thư viện', icon: 'book',
    x: -23, z: 18, approach: [-22, 18],
    line: 'Có những buổi vào đây chỉ để tìm một cuốn sách, rồi ở lại đến chiều cùng bạn bè. Một góc yên tĩnh để nhớ những ngày còn đi học.',
    action: 'Ghé góc thư viện', stamp: 'Chiều ở thư viện',
  },
  {
    id: 'garden', title: 'Một khoảng thảnh thơi', speaker: 'Ghế bên vườn ký ức', icon: 'leaf',
    x: -4, z: -2.4, approach: [-3.6, -.5],
    line: 'Dừng chân một chút nhé. Từ chiếc ghế này có thể nhìn ra vườn và những lối đi vừa qua. Chưa cần vội đến trang tiếp theo đâu.',
    action: 'Dừng lại ngắm vườn', stamp: 'Một phút bình yên',
  },
]

function markerTexture(icon, checked) {
  const canvas = document.createElement('canvas')
  canvas.width = 128; canvas.height = 152
  const c = canvas.getContext('2d')
  const ink = checked ? '#496d57' : '#6f4b22'
  c.fillStyle = checked ? '#eef2e5' : '#fff1c8'
  c.strokeStyle = ink; c.lineWidth = 5; c.lineCap = 'round'; c.lineJoin = 'round'
  c.beginPath(); c.arc(64, 59, 46, 0, Math.PI * 2); c.fill(); c.stroke()
  c.beginPath(); c.moveTo(54, 103); c.lineTo(64, 118); c.lineTo(74, 103); c.fill()
  if (checked) {
    c.beginPath(); c.moveTo(43, 59); c.lineTo(57, 73); c.lineTo(85, 44); c.stroke()
  } else if (icon === 'book') {
    c.beginPath(); c.moveTo(64, 81); c.lineTo(64, 43)
    c.bezierCurveTo(53, 35, 42, 36, 34, 38); c.lineTo(34, 74)
    c.bezierCurveTo(44, 72, 54, 73, 64, 81)
    c.bezierCurveTo(74, 73, 84, 72, 94, 74); c.lineTo(94, 38)
    c.bezierCurveTo(84, 36, 74, 35, 64, 43); c.stroke()
  } else if (icon === 'leaf') {
    c.beginPath(); c.moveTo(43, 82); c.bezierCurveTo(28, 53, 48, 34, 89, 35)
    c.bezierCurveTo(91, 68, 74, 87, 43, 82); c.stroke()
    c.beginPath(); c.moveTo(39, 88); c.lineTo(74, 52); c.stroke()
  } else {
    c.beginPath(); c.roundRect(34, 35, 60, 41, 12); c.stroke()
    c.beginPath(); c.moveTo(43, 76); c.lineTo(43, 86); c.lineTo(57, 76); c.stroke()
    for (const x of [49, 64, 79]) { c.beginPath(); c.arc(x, 55, 2.4, 0, Math.PI * 2); c.fillStyle = ink; c.fill() }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Optional encounters; callbacks let the page show a small, nonmodal caption.
 * pick(raycaster) returns metadata for a visible marker. navigate(id) walks to
 * its safe approach point and opens the encounter on arrival. interact() opens
 * the nearest encounter on foot. update() is only needed while walking outside.
 */
export function createExploration(scene, people, {
  reduced = false, onDiscover = () => {}, onNearby = () => {},
  storageKey = 'iuh-map-exploration-v1',
} = {}) {
  const group = new THREE.Group(); group.name = 'Optional campus encounters'; scene.add(group)
  const known = new Set()
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
    if (Array.isArray(saved)) for (const id of saved) if (places.some(place => place.id === id)) known.add(id)
  } catch { /* A visit still works when browser storage is unavailable. */ }

  const textures = new Map()
  const textureFor = (icon, checked) => {
    const key = checked ? 'checked' : icon
    if (!textures.has(key)) textures.set(key, markerTexture(icon, checked))
    return textures.get(key)
  }
  const entries = places.map(place => {
    const material = new THREE.SpriteMaterial({ map: textureFor(place.icon, known.has(place.id)), transparent: true, depthWrite: false, toneMapped: false })
    const sprite = new THREE.Sprite(material)
    sprite.position.set(place.x, people.floor(place.x, place.z) + 3.25, place.z)
    sprite.scale.set(1.3, 1.54, 1)
    sprite.userData.encounterId = place.id
    sprite.visible = false; group.add(sprite)
    return { place, sprite, baseY: sprite.position.y }
  })
  let nearby = null, lastCheck = -Infinity, disposed = false, enabled = false
  const info = place => ({ ...place, discovered: known.has(place.id), found: known.size, total: places.length })
  const distance = place => Math.hypot(people.player.position.x - place.approach[0], people.player.position.z - place.approach[1])

  function discover(place) {
    if (disposed) return false
    people.stop()
    const firstVisit = !known.has(place.id)
    known.add(place.id)
    try { sessionStorage.setItem(storageKey, JSON.stringify([...known])) } catch { /* Keep the session usable without persistence. */ }
    entries.find(entry => entry.place.id === place.id).sprite.material.map = textureFor(place.icon, true)
    onDiscover({ ...info(place), firstVisit })
    nearby = place; onNearby(info(place))
    return true
  }

  return {
    update(now) {
      if (disposed||!enabled) return
      // Distances and DOM callbacks need not run at the renderer's frame rate.
      if (now - lastCheck > 130) {
        lastCheck = now
        let candidate = null, nearest = 4.3
        for (const entry of entries) {
          const d = distance(entry.place)
          entry.sprite.visible = d < 18
          if (d < nearest) { nearest = d; candidate = entry.place }
        }
        if (candidate?.id !== nearby?.id) { nearby = candidate; onNearby(nearby ? info(nearby) : null) }
      }
      if (!reduced) for (const entry of entries) if (entry.sprite.visible) entry.sprite.position.y = entry.baseY + Math.sin(now / 1100 + entry.place.x) * .045
    },
    pick(raycaster) {
      if (disposed) return null
      const hit = raycaster.intersectObjects(entries.filter(entry => entry.sprite.visible).map(entry => entry.sprite), false)[0]
      const place = hit && places.find(place => place.id === hit.object.userData.encounterId)
      return place ? info(place) : null
    },
    navigate(id) {
      const place = places.find(place => place.id === id)
      if (!place || disposed) return false
      if (distance(place) < 3.2) return discover(place)
      return people.goTo(...place.approach, () => discover(place))
    },
    interact() {
      if (nearby && distance(nearby) < 4.3) return discover(nearby)
      return false
    },
    get places() { return places.map(info) },
    setVisible(value){
      enabled=value;group.visible=value;lastCheck=-Infinity
      if(!value){nearby=null;onNearby(null)}
    },
    get discoveries() { return [...known] },
    get total() { return places.length },
    dispose() {
      disposed = true; scene.remove(group); onNearby(null)
      for (const entry of entries) entry.sprite.material.dispose()
      for (const texture of textures.values()) texture.dispose()
    },
  }
}
