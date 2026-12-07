import * as THREE from 'three'
import { buildFlowerClusters } from '../library/vegetation/flowers'
import { buildGardenBackdropFoliage, buildShorelineReedsAndFerns } from '../library/vegetation/grass'
import { buildStylizedTree, buildWeepingWillow } from '../library/vegetation/trees'
import { makeGouacheMaterial } from './gouache'
import { isOnPath } from './terrain'
import type { CircleCollider, PaintingWorldConfig } from './types'

export interface VegetationSystem {
  group: THREE.Group
  colliders: CircleCollider[]
  update: (time: number) => void
}

function makeSeededRandom(seed = 1889) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * Builds an organic flame-shaped cypress geometry with undulating Van Gogh curves.
 */
function createFlameCypressGeometry(height: number, radius: number, seedOffset: number): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = []
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Flame silhouette: narrow stem -> full lower belly -> tapering S-curved tip
    const r =
      t < 0.08
        ? radius * (0.22 + t * 2.0)
        : radius * Math.sin(Math.pow(t, 0.72) * Math.PI) * (1.12 - t * 0.35)
    pts.push(new THREE.Vector2(Math.max(0.03, r), t * height))
  }
  const geo = new THREE.LatheGeometry(pts, 14)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = y / height
    const angle = Math.atan2(z, x)
    // Organic flame-lick ridges & gentle S-curve sweep
    const ripple = 1.0 + 0.16 * Math.sin(angle * 3.0 + t * 7.5 + seedOffset)
    const curveX = Math.sin(t * Math.PI * 1.6 + seedOffset) * radius * 0.32 * t
    const curveZ = Math.cos(t * Math.PI * 1.4 + seedOffset) * radius * 0.22 * t
    pos.setXYZ(i, x * ripple + curveX, y, z * ripple + curveZ)
  }
  geo.computeVertexNormals()
  return geo
}

/**
 * Builds a multi-segment curved botanical grass tuft geometry
 * (replaces straight triangular blades with arching painted ribbons).
 */
function createGrassTuftGeometry(): THREE.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const blades = 4
  const segs = 3
  let vOffset = 0

  for (let b = 0; b < blades; b++) {
    const angle = (b / blades) * Math.PI * 2 + 0.35
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const baseW = 0.085
    const h = 0.42 + (b % 3) * 0.11
    const arch = 0.16 + (b % 2) * 0.08

    for (let s = 0; s <= segs; s++) {
      const t = s / segs
      const y = h * t
      const bend = arch * t * t
      const w = baseW * (1.0 - t * 0.88)
      const ox = bend * cos
      const oz = bend * sin

      positions.push(ox - w * sin, y, oz + w * cos)
      positions.push(ox + w * sin, y, oz - w * cos)
      normals.push(0, 1, 0, 0, 1, 0)
      uvs.push(0, t, 1, t)
    }

    for (let s = 0; s < segs; s++) {
      const row = vOffset + s * 2
      indices.push(row, row + 1, row + 2, row + 1, row + 3, row + 2)
    }
    vOffset += (segs + 1) * 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  return geo
}

export function buildVegetation(config: PaintingWorldConfig): VegetationSystem {
  const group = new THREE.Group()
  const colliders: CircleCollider[] = []
  const { heightAt, size, water } = config.terrain
  const { palette } = config
  const rand = makeSeededRandom(config.seed ?? 1889)

  // 1. Organic Flame-Curve Van Gogh Cypress Trees
  const cypressGroups: Array<{ mesh: THREE.Group; baseRotZ: number; phase: number; swayAmp: number }> = []
  const matDark = makeGouacheMaterial(palette.cypressDark, palette.cypressMid, 'foliage', {
    repeat: 2,
    shadowBounceHex: '#18335e',
    shadowBounceIntensity: 0.34,
  })
  const matMid = makeGouacheMaterial(palette.cypressMid, '#2d7559', 'foliage', {
    repeat: 2,
    shadowBounceHex: '#1c3b6b',
    shadowBounceIntensity: 0.32,
  })
  const trunkMat = makeGouacheMaterial('#45342b', '#2b201b', 'paper', {
    shadowBounceHex: '#20315e',
    shadowBounceIntensity: 0.25,
  })

  config.cypresses.forEach((spec, idx) => {
    const cy = new THREE.Group()
    const baseY = heightAt(spec.x, spec.z)
    cy.position.set(spec.x, baseY - 0.15, spec.z)

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.radius * 0.18, spec.radius * 0.28, spec.height * 0.22, 8),
      trunkMat
    )
    trunk.position.y = spec.height * 0.11
    cy.add(trunk)

    // Main sculpted flame body + outer curling flame tongue
    const flameMain = new THREE.Mesh(
      createFlameCypressGeometry(spec.height * 0.92, spec.radius, idx * 1.7),
      idx % 2 === 0 ? matDark : matMid
    )
    flameMain.position.y = spec.height * 0.08
    flameMain.castShadow = true
    cy.add(flameMain)

    const flameAccent = new THREE.Mesh(
      createFlameCypressGeometry(spec.height * 0.68, spec.radius * 0.65, idx * 2.9 + 1.1),
      matMid
    )
    flameAccent.position.set(spec.radius * 0.22, spec.height * 0.18, -spec.radius * 0.12)
    flameAccent.rotation.y = 1.1
    cy.add(flameAccent)

    group.add(cy)
    cypressGroups.push({
      mesh: cy,
      baseRotZ: (spec.leanX ?? 0) * 0.04,
      phase: idx * 1.1,
      swayAmp: spec.hero ? 0.028 : 0.02,
    })
    colliders.push({
      id: `cypress-${idx}`,
      x: spec.x,
      z: spec.z,
      radius: spec.radius * 0.55,
    })
  })

  // 2. Hand-Painted Olive & Storybook Countryside Trees
  const oliveMat = makeGouacheMaterial(palette.oliveLeaf, '#62946d', 'foliage', {
    shadowBounceHex: '#1f3b69',
    shadowBounceIntensity: 0.34,
  })
  config.oliveTrees.forEach((spec, idx) => {
    const tree = new THREE.Group()
    const baseY = heightAt(spec.x, spec.z)
    tree.position.set(spec.x, baseY - 0.1, spec.z)

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 2.2, 8), trunkMat)
    trunk.position.y = 1.1
    tree.add(trunk)

    const crownPositions: Array<[number, number, number, number]> = [
      [0, 2.75, 0, 1.5],
      [-0.9, 2.35, 0.45, 1.1],
      [0.9, 2.45, -0.35, 1.15],
      [0.1, 3.35, 0.25, 1.0],
    ]
    for (const [cx, cy, cz, cr] of crownPositions) {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 10), oliveMat)
      crown.position.set(cx, cy, cz)
      crown.scale.y = 0.8
      crown.castShadow = true
      tree.add(crown)
    }

    tree.scale.setScalar(spec.scale)
    group.add(tree)
    colliders.push({
      id: `olive-${idx}`,
      x: spec.x,
      z: spec.z,
      radius: 0.6 * spec.scale,
    })
  })

  // 2b. Weeping Willow Trees (curved branches + cascading swaying foliage curtains)
  const willowCurtains: Array<{ mesh: THREE.Group; phase: number }> = []
  ;(config.willows ?? []).forEach((spec, idx) => {
    const res = buildWeepingWillow(spec.height, spec.radius, config.seed + idx * 31, palette)
    const baseY = heightAt(spec.x, spec.z)
    res.group.position.set(spec.x, baseY - 0.12, spec.z)
    group.add(res.group)
    if (res.swayTarget) willowCurtains.push({ mesh: res.swayTarget, phase: idx * 1.3 })
    colliders.push({ id: `willow-${idx}`, x: spec.x, z: spec.z, radius: res.colliderRadius })
  })

  // 2c. Garden Shrubs, Stylized Species Trees & Water Lilies
  ;(config.bushes ?? []).forEach((b, idx) => {
    const res = buildStylizedTree('shrub', b.scale, config.seed + idx * 17, palette)
    res.group.position.set(b.x, heightAt(b.x, b.z) - 0.05, b.z)
    group.add(res.group)
  })

  // Additional birch/cherry/oak trees in Monet's Garden when sky is impressionist-day
  if (config.sky.style === 'impressionist-day') {
    const extraTrees: Array<{ species: 'cherry' | 'birch' | 'oak'; x: number; z: number; scale: number }> = [
      { species: 'cherry', x: -18, z: 12, scale: 1.1 },
      { species: 'birch', x: 19, z: 12, scale: 1.15 },
      { species: 'cherry', x: 20, z: -12, scale: 1.05 },
      { species: 'birch', x: -20, z: -10, scale: 1.1 },
      { species: 'oak', x: 0, z: -26, scale: 1.25 },
      { species: 'oak', x: -14, z: -24, scale: 1.15 },
      { species: 'cherry', x: 14, z: -25, scale: 1.1 },
    ]
    extraTrees.forEach((et, idx) => {
      const res = buildStylizedTree(et.species, et.scale, config.seed + idx * 53, palette)
      res.group.position.set(et.x, heightAt(et.x, et.z) - 0.1, et.z)
      group.add(res.group)
      colliders.push({ id: `garden-tree-${idx}`, x: et.x, z: et.z, radius: res.colliderRadius })
    })
  }

  const lilyGroup = new THREE.Group()
  const padMat = makeGouacheMaterial('#3e7854', '#28573b', 'foliage', {
    shadowBounceHex: '#2c5466',
    shadowBounceIntensity: 0.25,
  })
  const padLightMat = makeGouacheMaterial('#4f8f62', '#376b48', 'foliage', {
    shadowBounceHex: '#2c5466',
    shadowBounceIntensity: 0.25,
  })
  const waterLevel = water?.enabled ? water.level + 0.04 : 0
  ;(config.waterLilies ?? []).forEach((wl, idx) => {
    const lg = new THREE.Group()
    lg.position.set(wl.x, waterLevel, wl.z)
    // Notched lily pad
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.48, 0.035, 14, 1, false, 0, Math.PI * 1.82),
      idx % 2 === 0 ? padMat : padLightMat
    )
    pad.rotation.y = idx * 1.1
    lg.add(pad)
    if (wl.flowerColor) {
      const flMat = new THREE.MeshStandardMaterial({
        color: wl.flowerColor,
        emissive: new THREE.Color(wl.flowerColor),
        emissiveIntensity: 0.18,
        roughness: 0.78,
      })
      // Multi-petal lotus blossom
      for (let p = 0; p < 6; p++) {
        const a = (p / 6) * Math.PI * 2
        const petal = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), flMat)
        petal.scale.set(0.7, 0.5, 1.45)
        petal.position.set(Math.cos(a) * 0.1, 0.07, Math.sin(a) * 0.1)
        petal.rotation.y = -a
        lg.add(petal)
      }
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 6, 5),
        new THREE.MeshBasicMaterial({ color: '#ffe57f' })
      )
      core.position.y = 0.09
      lg.add(core)
    }
    lg.scale.setScalar(wl.scale)
    lilyGroup.add(lg)
  })
  group.add(lilyGroup)

  // Dense instanced water lily clusters across the pond (Monet 1899 signature)
  if (water?.enabled && config.sky.style === 'impressionist-day') {
    const instPadGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.03, 12, 1, false, 0, Math.PI * 1.84)
    const instBloomGeo = new THREE.DodecahedronGeometry(0.14, 0)
    instBloomGeo.scale(1.2, 0.55, 1.2)
    const instBloomMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#5c4854'),
      emissiveIntensity: 0.2,
      roughness: 0.82,
    })

    const maxLilies = 135
    const instPads = new THREE.InstancedMesh(instPadGeo, padMat, maxLilies)
    const instBlooms = new THREE.InstancedMesh(instBloomGeo, instBloomMat, maxLilies)
    const lilyColors = [
      new THREE.Color('#f7a8be'),
      new THREE.Color('#fff4db'),
      new THREE.Color('#ffd1dc'),
      new THREE.Color('#ffe8a3'),
      new THREE.Color('#e6b8d9'),
    ]
    const lDummy = new THREE.Object3D()
    let lPlaced = 0
    let bPlaced = 0

    // 14 organic lily clusters across the pond
    for (let cl = 0; cl < 14 && lPlaced < maxLilies; cl++) {
      const ca = rand() * Math.PI * 2
      const cr = 0.15 + rand() * 0.65
      const clX = water.centerX + Math.cos(ca) * water.radiusX * cr
      const clZ = water.centerZ + Math.sin(ca) * water.radiusZ * cr
      for (let k = 0; k < 10 && lPlaced < maxLilies; k++) {
        const px = clX + (rand() - 0.5) * 4.5
        const pz = clZ + (rand() - 0.5) * 3.2
        const normD = Math.hypot((px - water.centerX) / water.radiusX, (pz - water.centerZ) / water.radiusZ)
        if (normD > 0.84) continue

        const sc = 0.65 + rand() * 0.75
        lDummy.position.set(px, waterLevel, pz)
        lDummy.rotation.set(0, rand() * 6.28, 0)
        lDummy.scale.set(sc, 1, sc * (0.85 + rand() * 0.3))
        lDummy.updateMatrix()
        instPads.setMatrixAt(lPlaced++, lDummy.matrix)

        if (rand() > 0.38) {
          lDummy.position.set(px, waterLevel + 0.06, pz)
          lDummy.scale.setScalar(sc * 0.9)
          lDummy.updateMatrix()
          instBlooms.setMatrixAt(bPlaced, lDummy.matrix)
          instBlooms.setColorAt(bPlaced, lilyColors[bPlaced % lilyColors.length])
          bPlaced++
        }
      }
    }
    instPads.count = lPlaced
    instBlooms.count = bPlaced
    instPads.instanceMatrix.needsUpdate = true
    instBlooms.instanceMatrix.needsUpdate = true
    if (instBlooms.instanceColor) instBlooms.instanceColor.needsUpdate = true
    lilyGroup.add(instPads, instBlooms)
  }

  if (config.sky.style === 'impressionist-day') {
    group.add(buildShorelineReedsAndFerns(config, rand))
    group.add(buildFlowerClusters(config, rand))
    group.add(buildGardenBackdropFoliage(config, rand))
  }

  // 3. Instanced Wind-Swaying Grass Tufts
  const grassGeo = createGrassTuftGeometry()
  const grassUniforms = { u_time: { value: 0 }, u_wind: { value: config.weather.windSpeed } }
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#467a63',
    emissive: new THREE.Color('#1d3d5c'),
    emissiveIntensity: 0.38,
    roughness: 0.96,
    side: THREE.DoubleSide,
  })
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.u_time = grassUniforms.u_time
    shader.uniforms.u_wind = grassUniforms.u_wind
    shader.vertexShader =
      `uniform float u_time;\nuniform float u_wind;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float sway = sin(u_time * 1.9 * u_wind + instanceMatrix[3][0] * 0.22 + instanceMatrix[3][2] * 0.18) * 0.2;
        transformed.x += sway * (position.y * position.y);`
      )
  }

  const grassCount = Math.max(config.grassCount, 8500)
  const grass = new THREE.InstancedMesh(grassGeo, grassMat, grassCount)
  const dummy = new THREE.Object3D()
  const colorA = new THREE.Color('#285952')
  const colorB = new THREE.Color('#3f7a64')
  const colorC = new THREE.Color('#66966e')
  const cTmp = new THREE.Color()

  let placed = 0
  let attempts = 0
  const half = size * 0.44
  while (placed < grassCount && attempts < grassCount * 4) {
    attempts++
    const x = (rand() - 0.5) * 2 * half
    const z = (rand() - 0.5) * 2 * half
    if (isOnPath(x, z, config)) continue

    let nearBuilding = false
    for (const b of config.buildings) {
      if (Math.hypot(x - b.x, z - b.z) < b.collisionRadius + 0.55) {
        nearBuilding = true
        break
      }
    }
    if (nearBuilding) continue

    const y = heightAt(x, z)
    if (water?.enabled && y < water.level + 0.15) continue
    dummy.position.set(x, y - 0.03, z)
    dummy.rotation.set(0, rand() * Math.PI * 2, 0)
    const sc = 0.7 + rand() * 0.95
    dummy.scale.set(sc, 0.7 + rand() * 1.05, sc)
    dummy.updateMatrix()
    grass.setMatrixAt(placed, dummy.matrix)

    const r = rand()
    if (r < 0.5) cTmp.lerpColors(colorA, colorB, r * 2)
    else cTmp.lerpColors(colorB, colorC, (r - 0.5) * 2)
    grass.setColorAt(placed, cTmp)
    placed++
  }
  grass.count = placed
  grass.instanceMatrix.needsUpdate = true
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true
  group.add(grass)

  // 4. Scattered Storybook Wildflowers (gold, cream, periwinkle)
  const flowerCount = 650
  const flowerGeo = new THREE.DodecahedronGeometry(0.11, 0)
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: new THREE.Color('#364c80'),
    emissiveIntensity: 0.45,
    roughness: 0.9,
  })
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount)
  const flowerPalette = [new THREE.Color('#ffe169'), new THREE.Color('#fff3cc'), new THREE.Color('#8cb5ff')]
  let fPlaced = 0
  for (let i = 0; i < flowerCount * 2 && fPlaced < flowerCount; i++) {
    const x = (rand() - 0.5) * 2 * (half * 0.85)
    const z = (rand() - 0.5) * 2 * (half * 0.85)
    if (isOnPath(x, z, config)) continue
    const y = heightAt(x, z)
    if (water?.enabled && y < water.level + 0.2) continue
    dummy.position.set(x, y + 0.24 + rand() * 0.15, z)
    dummy.rotation.set(0, rand() * 6.28, 0)
    dummy.scale.setScalar(0.75 + rand() * 0.75)
    dummy.updateMatrix()
    flowers.setMatrixAt(fPlaced, dummy.matrix)
    flowers.setColorAt(fPlaced, flowerPalette[fPlaced % flowerPalette.length])
    fPlaced++
  }
  flowers.count = fPlaced
  flowers.instanceMatrix.needsUpdate = true
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true
  group.add(flowers)

  // 5. Small Mossy Field Stones
  const fieldStoneCount = 120
  const fieldStoneGeo = new THREE.DodecahedronGeometry(0.45, 1)
  const fieldStoneMat = makeGouacheMaterial('#6f82a1', '#4d6180', 'stone', {
    shadowBounceHex: '#22366b',
    shadowBounceIntensity: 0.3,
  })
  const fieldStones = new THREE.InstancedMesh(fieldStoneGeo, fieldStoneMat, fieldStoneCount)
  let sPlaced = 0
  for (let i = 0; i < fieldStoneCount * 2 && sPlaced < fieldStoneCount; i++) {
    const x = (rand() - 0.5) * 2 * (half * 0.85)
    const z = (rand() - 0.5) * 2 * (half * 0.85)
    if (isOnPath(x, z, config)) continue
    const y = heightAt(x, z)
    dummy.position.set(x, y - 0.08, z)
    dummy.rotation.set(rand() * 0.5, rand() * 6.28, rand() * 0.5)
    dummy.scale.set(0.7 + rand() * 1.1, 0.45 + rand() * 0.4, 0.7 + rand() * 1.1)
    dummy.updateMatrix()
    fieldStones.setMatrixAt(sPlaced, dummy.matrix)
    sPlaced++
  }
  fieldStones.count = sPlaced
  fieldStones.instanceMatrix.needsUpdate = true
  group.add(fieldStones)

  return {
    group,
    colliders,
    update(time: number) {
      grassUniforms.u_time.value = time
      for (const c of cypressGroups) {
        c.mesh.rotation.z = c.baseRotZ + Math.sin(time * 1.15 + c.phase) * c.swayAmp
        c.mesh.rotation.x = Math.cos(time * 0.85 + c.phase) * c.swayAmp * 0.6
      }
      for (const w of willowCurtains) {
        w.mesh.rotation.z = Math.sin(time * 0.9 + w.phase) * 0.035
      }
      lilyGroup.position.y = Math.sin(time * 1.4) * 0.02
    },
  }
}
