import * as THREE from 'three'
import { makeGouacheMaterial } from '../../engine/gouache'
import { isOnPath } from '../../engine/terrain'
import type { PaintingWorldConfig } from '../../engine/types'
import { getFoliageClusterTexture, loadArtworkTexture } from '../materials/artworkTextures'

/**
 * Builds shoreline reeds/sedges & ferns around water edges and shaded trees.
 */
export function buildShorelineReedsAndFerns(
  config: PaintingWorldConfig,
  rand: () => number
): THREE.Group {
  const group = new THREE.Group()
  const { heightAt, water } = config.terrain
  if (!water?.enabled) return group

  const reedGeo = new THREE.CylinderGeometry(0.02, 0.04, 1.35, 5)
  reedGeo.translate(0, 0.67, 0)
  const reedMat = makeGouacheMaterial('#4a8255', '#6ea366', 'foliage', {
    shadowBounceHex: '#2c5466',
    shadowBounceIntensity: 0.28,
  })

  const maxReeds = 420
  const reeds = new THREE.InstancedMesh(reedGeo, reedMat, maxReeds)
  const dummy = new THREE.Object3D()
  let placed = 0

  for (let i = 0; i < maxReeds * 2 && placed < maxReeds; i++) {
    const a = rand() * Math.PI * 2
    const rScale = 0.9 + rand() * 0.22
    const x = water.centerX + Math.cos(a) * water.radiusX * rScale
    const z = water.centerZ + Math.sin(a) * water.radiusZ * rScale
    if (isOnPath(x, z, config)) continue
    const y = heightAt(x, z)
    if (y < water.level - 0.35 || y > water.level + 0.65) continue

    dummy.position.set(x, y - 0.05, z)
    dummy.rotation.set((rand() - 0.5) * 0.28, rand() * 6.28, (rand() - 0.5) * 0.28)
    const sc = 0.7 + rand() * 0.75
    dummy.scale.set(sc, 0.7 + rand() * 0.85, sc)
    dummy.updateMatrix()
    reeds.setMatrixAt(placed++, dummy.matrix)
  }

  reeds.count = placed
  reeds.instanceMatrix.needsUpdate = true
  group.add(reeds)
  return group
}

/**
 * Builds a lush, multi-layered Impressionist foliage wall framing the rear & sides
 * of the garden using artwork-derived textures + alpha-cutout foliage cards
 * (eliminates barren horizon & reduces open sky ratio to match Monet 1899).
 */
export function buildGardenBackdropFoliage(
  config: PaintingWorldConfig,
  rand: () => number
): THREE.Group {
  const group = new THREE.Group()
  const { heightAt, water } = config.terrain
  const cx = water?.centerX ?? 0
  const cz = water?.centerZ ?? -6

  const artFoliage = loadArtworkTexture('/assets/textures/monet/monet_foliage_patch.jpg')
  const alphaMask = getFoliageClusterTexture('#677858', '#8ea162', '#3d5c4a')

  const matArtwork = new THREE.MeshStandardMaterial({
    map: artFoliage,
    alphaMap: alphaMask,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.95,
    emissive: new THREE.Color('#2d4234'),
    emissiveIntensity: 0.35,
  })
  const matCluster = new THREE.MeshStandardMaterial({
    map: getFoliageClusterTexture('#546a52', '#7d8761', '#314a40'),
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.95,
    emissive: new THREE.Color('#283d33'),
    emissiveIntensity: 0.32,
  })

  // Dense semicircular layered canopy backdrop behind the bridge & flanking banks
  const cardGeo = new THREE.PlaneGeometry(11.5, 10.5)
  const cards = 28
  for (let i = 0; i < cards; i++) {
    const angle = Math.PI * 0.92 + (i / (cards - 1)) * Math.PI * 1.16 // rear & side arc
    const dist = 20 + (i % 3) * 4.5 + rand() * 3.0
    const x = cx + Math.cos(angle) * dist
    const z = cz + Math.sin(angle) * dist
    const y = heightAt(x, z) + 3.6 + (i % 2) * 1.8

    const mesh = new THREE.Mesh(cardGeo, i % 2 === 0 ? matArtwork : matCluster)
    mesh.position.set(x, y, z)
    mesh.lookAt(cx, y - 0.5, cz + 12)
    mesh.scale.set(0.95 + rand() * 0.45, 0.9 + rand() * 0.45, 1)
    group.add(mesh)
  }

  return group
}
