import * as THREE from 'three'
import { makeGouacheMaterial } from '../../engine/gouache'
import type { WorldPalette } from '../../engine/types'
import { getFoliageClusterTexture, getWillowSprayTexture } from '../materials/artworkTextures'

export type TreeSpecies =
  | 'willow'
  | 'oak'
  | 'birch'
  | 'maple'
  | 'fruit'
  | 'cherry'
  | 'olive'
  | 'shrub'

export interface TreeBuildResult {
  group: THREE.Group
  swayTarget?: THREE.Group
  colliderRadius: number
}

/**
 * Helper to create an organic 3-plane crossed foliage cluster using Alpha-Cutout
 * painterly brushstroke textures (eliminates rigid sphere/cone geometry).
 */
function createCrossedFoliageCluster(
  size: number,
  mat: THREE.MeshStandardMaterial
): THREE.Group {
  const cg = new THREE.Group()
  const geo = new THREE.PlaneGeometry(size, size)
  for (let i = 0; i < 3; i++) {
    const plane = new THREE.Mesh(geo, mat)
    plane.rotation.y = (i / 3) * Math.PI
    plane.rotation.x = (i === 2 ? 0.28 : -0.14)
    plane.castShadow = true
    cg.add(plane)
  }
  return cg
}

/**
 * Builds a Hybrid 3D Weeping Willow:
 * - Curved 3D trunk + arching branches (CatmullRomCurve3 + TubeGeometry)
 * - Alpha-cutout painterly drooping willow spray cross-planes
 * - Sun-dappled Impressionist upper canopy leaf cards
 */
export function buildWeepingWillow(
  height: number,
  radius: number,
  seed: number,
  _palette: WorldPalette
): TreeBuildResult {
  const g = new THREE.Group()
  let s = (seed + 1) * 7919
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  const barkMat = makeGouacheMaterial('#5c4738', '#3d2e24', 'paper', {
    shadowBounceHex: '#2f4b66',
    shadowBounceIntensity: 0.25,
  })

  const sprayTex = getWillowSprayTexture()
  const sprayMat = new THREE.MeshStandardMaterial({
    map: sprayTex,
    alphaTest: 0.28,
    side: THREE.DoubleSide,
    roughness: 0.94,
    emissive: new THREE.Color('#273d36'),
    emissiveIntensity: 0.35,
  })

  const crownTex = getFoliageClusterTexture('#647d56', '#8ea162', '#395745')
  const crownMat = new THREE.MeshStandardMaterial({
    map: crownTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.94,
    emissive: new THREE.Color('#2a4239'),
    emissiveIntensity: 0.32,
  })

  // Curved organic trunk
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3((rand() - 0.5) * 0.45, height * 0.28, (rand() - 0.5) * 0.45),
    new THREE.Vector3((rand() - 0.5) * 0.6, height * 0.54, (rand() - 0.5) * 0.6),
  ])
  const trunk = new THREE.Mesh(
    new THREE.TubeGeometry(trunkCurve, 10, radius * 0.12, 8, false),
    barkMat
  )
  trunk.castShadow = true
  trunk.receiveShadow = true
  g.add(trunk)

  const crown = new THREE.Group()
  crown.position.copy(trunkCurve.getPoint(1))
  g.add(crown)

  // Curved spray plane geometry so hanging twigs arch outward organically
  const sprayH = height * 0.58
  const sprayW = radius * 0.95
  const sprayGeo = new THREE.PlaneGeometry(sprayW, sprayH, 1, 4)
  const spPos = sprayGeo.attributes.position
  for (let i = 0; i < spPos.count; i++) {
    const t = 0.5 - spPos.getY(i) / sprayH
    spPos.setZ(i, Math.sin(t * Math.PI * 0.8) * 0.42)
  }
  sprayGeo.translate(0, -sprayH * 0.46, 0)
  sprayGeo.computeVertexNormals()

  const branchCount = 6
  for (let b = 0; b < branchCount; b++) {
    const angle = (b / branchCount) * Math.PI * 2 + rand() * 0.4
    const bLen = radius * (0.85 + rand() * 0.32)
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.2, 0),
      new THREE.Vector3(Math.cos(angle) * bLen * 0.5, height * 0.16, Math.sin(angle) * bLen * 0.5),
      new THREE.Vector3(Math.cos(angle) * bLen, -height * 0.05, Math.sin(angle) * bLen),
    ])
    const branchMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bCurve, 8, 0.1, 6, false),
      barkMat
    )
    branchMesh.castShadow = true
    crown.add(branchMesh)

    // Drape crossed alpha-cutout willow spray planes along outer branch
    for (let c = 0; c < 3; c++) {
      const pt = bCurve.getPoint(0.45 + c * 0.25)
      for (let r = 0; r < 2; r++) {
        const spray = new THREE.Mesh(sprayGeo, sprayMat)
        spray.position.set(
          pt.x + (rand() - 0.5) * 0.5,
          pt.y + 0.15,
          pt.z + (rand() - 0.5) * 0.5
        )
        spray.rotation.y = angle + r * 1.35 + (rand() - 0.5) * 0.4
        const sc = 0.78 + rand() * 0.42
        spray.scale.set(sc, 0.8 + rand() * 0.38, sc)
        spray.castShadow = true
        crown.add(spray)
      }
    }

    // Layered Impressionist leaf clusters over the upper branch crown
    const midPt = bCurve.getPoint(0.55)
    const cluster = createCrossedFoliageCluster(radius * 0.95, crownMat)
    cluster.position.set(midPt.x, midPt.y + 0.55, midPt.z)
    crown.add(cluster)
  }

  const topCluster = createCrossedFoliageCluster(radius * 1.15, crownMat)
  topCluster.position.set(0, height * 0.18, 0)
  crown.add(topCluster)

  return { group: g, swayTarget: crown, colliderRadius: 0.85 }
}

/**
 * Builds Hybrid 3D / Layered-Vegetation stylized trees across 7 species:
 * oak, birch, maple, fruit, cherry, olive, shrub.
 */
export function buildStylizedTree(
  species: Exclude<TreeSpecies, 'willow'>,
  scale: number,
  seed: number,
  palette: WorldPalette
): TreeBuildResult {
  const g = new THREE.Group()
  let s = (seed + 11) * 48271
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  const isBirch = species === 'birch'
  const isCherry = species === 'cherry'
  const isMaple = species === 'maple'
  const isShrub = species === 'shrub'

  const trunkMat = makeGouacheMaterial(
    isBirch ? '#e6dfd3' : '#523e31',
    isBirch ? '#787066' : '#36281f',
    'paper',
    { shadowBounceHex: '#283f66', shadowBounceIntensity: 0.25 }
  )

  const leafPrimary = isCherry
    ? '#f0b6c9'
    : isMaple
      ? '#d48753'
      : isBirch
        ? '#779e65'
        : species === 'fruit'
          ? '#5e8c5a'
          : palette.oliveLeaf

  const leafHighlight = isCherry
    ? '#ffe3ed'
    : isMaple
      ? '#ebb96a'
      : isBirch
        ? '#9db874'
        : '#889e64'

  const leafShadow = isCherry ? '#a36884' : isMaple ? '#874c34' : '#365242'

  const foliageTex = getFoliageClusterTexture(leafPrimary, leafHighlight, leafShadow)
  const foliageMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.94,
    emissive: new THREE.Color('#284038'),
    emissiveIntensity: 0.32,
  })

  if (!isShrub) {
    const trunkH = isBirch ? 3.2 : 2.3
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(isBirch ? 0.13 : 0.19, isBirch ? 0.2 : 0.32, trunkH, 8),
      trunkMat
    )
    trunk.position.y = trunkH * 0.5
    trunk.rotation.z = (rand() - 0.5) * 0.08
    trunk.castShadow = true
    g.add(trunk)
  }

  const clusters = isShrub ? 3 : 4
  const baseY = isShrub ? 0.72 : isBirch ? 3.4 : 2.75
  for (let i = 0; i < clusters; i++) {
    const a = (i / clusters) * Math.PI * 2 + rand() * 0.5
    const sz = isShrub ? 1.55 + rand() * 0.45 : 2.4 + rand() * 0.7
    const dist = i === 0 ? 0 : isShrub ? 0.45 : 0.85
    const cl = createCrossedFoliageCluster(sz, foliageMat)
    cl.position.set(
      Math.cos(a) * dist,
      baseY + (i === 0 ? 0.45 : (rand() - 0.5) * 0.45),
      Math.sin(a) * dist
    )
    g.add(cl)
  }

  g.scale.setScalar(scale)
  return {
    group: g,
    colliderRadius: isShrub ? 0.5 * scale : 0.65 * scale,
  }
}
