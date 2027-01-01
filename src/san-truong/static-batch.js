import * as THREE from '../so3d/three.module.min.js'

const PRIMITIVES = new Set(['BoxGeometry', 'IcosahedronGeometry'])

/**
 * Combine only the known static parts of the outdoor scene. Call after creating
 * the garden/city, before adding people:
 * optimizeStaticScene(scene, { garden: garden.world, city: city.city })
 *
 * Moving palms/boat/ripples, sprites and model replacement slots stay untouched.
 * Source geometry/materials are shared, so they must not be disposed here.
 */
export function optimizeStaticScene(scene, { garden, city, hall, cellSize = 32 } = {}) {
  const result = { sourceMeshes: 0, batches: 0, removedDrawObjects: 0 }
  if (!(cellSize > 0)) cellSize = 32

  function batch(root, candidates) {
    if (!root || root.userData.staticBatchComplete) return
    root.updateWorldMatrix(true, true)
    const inverse = root.matrixWorld.clone().invert(), matrix = new THREE.Matrix4()
    const groups = new Map()
    for (const source of candidates) {
      const material = source.material, geometry = source.geometry
      if (!source.visible || !source.isMesh || source.isSkinnedMesh || source.isInstancedMesh || source.children.length) continue
      if (!geometry || !material || Array.isArray(material) || material.transparent || source.customDepthMaterial || source.customDistanceMaterial) continue
      if (geometry.attributes.skinIndex || Object.values(geometry.morphAttributes).some(values => values.length)) continue
      matrix.multiplyMatrices(inverse, source.matrixWorld)
      // Small spatial buckets keep distant decorations independently culled.
      const x = Math.floor((matrix.elements[12] + cellSize / 2) / cellSize)
      const z = Math.floor((matrix.elements[14] + cellSize / 2) / cellSize)
      const key = `${geometry.uuid}:${material.uuid}:${Number(source.castShadow)}:${Number(source.receiveShadow)}:${source.layers.mask}:${source.renderOrder}:${x}:${z}`
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push({ source, matrix: matrix.clone() })
    }
    for (const entries of groups.values()) {
      if (entries.length < 2) continue
      const first = entries[0].source
      const instances = new THREE.InstancedMesh(first.geometry, first.material, entries.length)
      instances.name = 'static-map-details'
      instances.castShadow = first.castShadow
      instances.receiveShadow = first.receiveShadow
      instances.layers.mask = first.layers.mask
      instances.renderOrder = first.renderOrder
      instances.instanceMatrix.setUsage(THREE.StaticDrawUsage)
      for (let i = 0; i < entries.length; i++) instances.setMatrixAt(i, entries[i].matrix)
      instances.instanceMatrix.needsUpdate = true
      instances.computeBoundingBox()
      instances.computeBoundingSphere()
      root.add(instances)
      for (const { source } of entries) source.removeFromParent()
      result.sourceMeshes += entries.length
      result.batches++
      result.removedDrawObjects += entries.length - 1
    }
    root.userData.staticBatchComplete = true
  }

  if (garden && garden.parent === scene) {
    // The garden's only animation is a separate Points object in scene, so its
    // opaque descendants can all be combined. Its transparent compass is skipped.
    const candidates = []
    garden.traverse(object => { if (object.isMesh) candidates.push(object) })
    batch(garden, candidates)
  }
  if (hall) {
    // Hội trường: mọi thứ đứng yên đã nằm sẵn trong nhóm `statics`, kể cả các nhóm ghế.
    // Nhân vật là SkinnedMesh trong Group riêng ngoài nhóm này nên không chạm tới.
    const candidates = []
    hall.traverse(object => { if (object.isMesh && PRIMITIVES.has(object.geometry?.type)) candidates.push(object) })
    batch(hall, candidates)
  }
  if (city && city.parent === scene) {
    const candidates = []
    for (const object of city.children) {
      // Direct boxes and orbs are static roads, flowers, buildings and furniture.
      // Dynamic water toruses and the pre-existing InstancedMeshes are excluded.
      if (object.isMesh && PRIMITIVES.has(object.geometry?.type)) candidates.push(object)
      // Each school building has a direct label sprite. Only its primitive mesh
      // children are static; the sprite itself retains normal label visibility.
      if (object.isGroup && object.children.some(child => child.isSprite)) {
        for (const child of object.children) {
          if (child.isMesh && PRIMITIVES.has(child.geometry?.type)) candidates.push(child)
        }
      }
    }
    batch(city, candidates)
  }
  return result
}
