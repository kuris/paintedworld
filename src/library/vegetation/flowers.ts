import * as THREE from 'three'
import { makeGouacheMaterial } from '../../engine/gouache'
import { isOnPath } from '../../engine/terrain'
import type { PaintingWorldConfig } from '../../engine/types'

export type FlowerKind =
  | 'waterlily'
  | 'rose'
  | 'iris'
  | 'poppy'
  | 'daisy'
  | 'lavender'
  | 'hydrangea'
  | 'wildflower'

const GARDEN_PALETTE = [
  '#f7a8c4', // rose pink
  '#c4a8f0', // iris lavender
  '#fff3d6', // daisy cream
  '#ffe169', // buttercup yellow
  '#f28b82', // poppy coral
  '#9ec5ff', // hydrangea periwinkle
]

/**
 * Builds clustered multi-part flowers (stem + leaves, multi-petal blossom, center)
 * using InstancedMesh for 60FPS performance.
 */
export function buildFlowerClusters(
  config: PaintingWorldConfig,
  rand: () => number
): THREE.Group {
  const group = new THREE.Group()
  const { heightAt, size, water } = config.terrain
  const half = size * 0.42
  const isDayGarden = config.sky.style === 'impressionist-day'
  const clusterCount = isDayGarden ? 48 : 24
  const flowersPerCluster = isDayGarden ? 22 : 16
  const maxCount = clusterCount * flowersPerCluster

  // 1. Stem + basal leaves geometry
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.024, 0.36, 5)
  stemGeo.translate(0, 0.18, 0)
  const stemMat = makeGouacheMaterial('#3e7850', '#2b593a', 'foliage', {
    shadowBounceHex: '#254a66',
    shadowBounceIntensity: 0.3,
  })

  // 2. Multi-petal blossom geometry (5-lobed stylized bloom)
  const petalGeo = new THREE.DodecahedronGeometry(0.12, 0)
  petalGeo.scale(1.15, 0.55, 1.15)
  const petalMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color(isDayGarden ? '#4a5c78' : '#364c80'),
    emissiveIntensity: isDayGarden ? 0.25 : 0.42,
    roughness: 0.88,
  })

  // 3. Warm golden blossom center
  const centerGeo = new THREE.SphereGeometry(0.05, 6, 5)
  const centerMat = new THREE.MeshStandardMaterial({
    color: '#ffe066',
    emissive: new THREE.Color('#cfa32b'),
    emissiveIntensity: 0.35,
    roughness: 0.7,
  })

  const stems = new THREE.InstancedMesh(stemGeo, stemMat, maxCount)
  const petals = new THREE.InstancedMesh(petalGeo, petalMat, maxCount)
  const centers = new THREE.InstancedMesh(centerGeo, centerMat, maxCount)

  const dummy = new THREE.Object3D()
  const cTmp = new THREE.Color()
  let placed = 0

  for (let c = 0; c < clusterCount && placed < maxCount; c++) {
    // Bias garden flower clusters near paths & pond banks in Monet's Garden
    let cx = (rand() - 0.5) * 2 * half * 0.82
    let cz = (rand() - 0.5) * 2 * half * 0.82
    if (isDayGarden && water?.enabled && c < 30) {
      const a = rand() * Math.PI * 2
      const rX = water.radiusX + 1.2 + rand() * 9.0
      const rZ = water.radiusZ + 1.2 + rand() * 8.0
      cx = water.centerX + Math.cos(a) * rX
      cz = water.centerZ + Math.sin(a) * rZ
    }

    const clusterColor = new THREE.Color(GARDEN_PALETTE[c % GARDEN_PALETTE.length])

    for (let f = 0; f < flowersPerCluster && placed < maxCount; f++) {
      const ang = rand() * Math.PI * 2
      const dist = rand() * 2.4
      const x = cx + Math.cos(ang) * dist
      const z = cz + Math.sin(ang) * dist
      if (isOnPath(x, z, config)) continue

      const y = heightAt(x, z)
      if (water?.enabled && y < water.level + 0.18) continue

      const sc = 0.75 + rand() * 0.85
      const hScale = 0.8 + rand() * 0.9

      dummy.position.set(x, y - 0.02, z)
      dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2)
      dummy.scale.set(sc, hScale, sc)
      dummy.updateMatrix()
      stems.setMatrixAt(placed, dummy.matrix)

      dummy.position.set(x, y + 0.34 * hScale, z)
      dummy.scale.set(sc, sc, sc)
      dummy.updateMatrix()
      petals.setMatrixAt(placed, dummy.matrix)

      cTmp.copy(clusterColor).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08)
      petals.setColorAt(placed, cTmp)

      dummy.position.set(x, y + 0.39 * hScale, z)
      dummy.updateMatrix()
      centers.setMatrixAt(placed, dummy.matrix)

      placed++
    }
  }

  stems.count = placed
  petals.count = placed
  centers.count = placed
  stems.instanceMatrix.needsUpdate = true
  petals.instanceMatrix.needsUpdate = true
  centers.instanceMatrix.needsUpdate = true
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true

  group.add(stems, petals, centers)
  return group
}
