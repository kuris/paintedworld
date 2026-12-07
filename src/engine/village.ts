import * as THREE from 'three'
import { makeGouacheMaterial } from './gouache'
import type { BuildingSpec, CircleCollider, PaintingWorldConfig } from './types'

export interface VillageSystem {
  group: THREE.Group
  colliders: CircleCollider[]
  update: (time: number, playerPos: THREE.Vector3) => void
}

interface DynamicCottage {
  x: number
  z: number
  windowMat: THREE.MeshStandardMaterial
  glowLight: THREE.PointLight
}

const COTTAGE_THEMES = [
  { wall: '#9aa8c7', wallAccent: '#6f82ad', roof: '#274378', roofAccent: '#1a2f59', shutter: '#395e75' },
  { wall: '#b8a990', wallAccent: '#8f7d62', roof: '#254a5c', roofAccent: '#193545', shutter: '#4f6d5a' },
  { wall: '#89a3ad', wallAccent: '#5f7e8c', roof: '#34356b', roofAccent: '#23244f', shutter: '#7a5c46' },
  { wall: '#9f99ba', wallAccent: '#746d94', roof: '#233c6b', roofAccent: '#182b52', shutter: '#4b688a' },
]

function makeGableRoof(width: number, depth: number, height: number, mat: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape()
  shape.moveTo(-width * 0.5, 0)
  shape.lineTo(0, height)
  shape.lineTo(width * 0.5, 0)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -depth * 0.5)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

function makeFramedWindow(
  w: number,
  h: number,
  winMat: THREE.Material,
  frameMat: THREE.Material,
  shutterMat?: THREE.Material
): THREE.Group {
  const wg = new THREE.Group()
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), winMat)
  wg.add(pane)

  // Window sill & cross mullion
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, 0.08, 0.18), frameMat)
  sill.position.y = -h * 0.5 - 0.02
  wg.add(sill)

  const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, h, 0.13), frameMat)
  const hBar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.13), frameMat)
  wg.add(vBar, hBar)

  if (shutterMat) {
    for (const side of [-1, 1]) {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h * 0.96, 0.07), shutterMat)
      shutter.position.set(side * (w * 0.5 + w * 0.2), 0, 0.02)
      wg.add(shutter)
    }
  }
  return wg
}

function makeCottage(
  spec: BuildingSpec,
  index: number,
  config: PaintingWorldConfig
): { mesh: THREE.Group; windowMat: THREE.MeshStandardMaterial; glowLight: THREE.PointLight } {
  const g = new THREE.Group()
  const scale = spec.scale ?? 1.0
  const theme = COTTAGE_THEMES[index % COTTAGE_THEMES.length]
  const variant = index % 3 // 0: gable, 1: tall townhouse, 2: cozy wide with porch

  const wallMat = makeGouacheMaterial(theme.wall, theme.wallAccent, 'plaster', {
    shadowBounceHex: '#253c78',
    shadowBounceIntensity: 0.3,
  })
  const roofMat = makeGouacheMaterial(theme.roof, theme.roofAccent, 'roof', {
    shadowBounceHex: '#1b2e63',
    shadowBounceIntensity: 0.28,
  })
  const trimMat = makeGouacheMaterial('#594436', '#3d2d23', 'paper', {
    shadowBounceHex: '#212e59',
    shadowBounceIntensity: 0.22,
  })
  const shutterMat = makeGouacheMaterial(theme.shutter, '#263a52', 'paper', {
    shadowBounceHex: '#1c2f61',
    shadowBounceIntensity: 0.25,
  })
  const stoneMat = makeGouacheMaterial('#687794', '#4a5773', 'stone', {
    shadowBounceHex: '#22356b',
    shadowBounceIntensity: 0.28,
  })
  const windowMat = new THREE.MeshStandardMaterial({
    color: config.palette.windowWarm,
    emissive: new THREE.Color(config.palette.windowWarm),
    emissiveIntensity: 1.25,
    roughness: 0.45,
  })

  const bodyW = variant === 1 ? 2.9 : variant === 2 ? 4.1 : 3.5
  const bodyH = variant === 1 ? 3.2 : variant === 2 ? 2.3 : 2.55
  const bodyD = variant === 1 ? 2.8 : 3.1

  // Stone plinth foundation
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(bodyW + 0.18, 0.35, bodyD + 0.18), stoneMat)
  plinth.position.y = 0.17
  g.add(plinth)

  // Main plaster body
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), wallMat)
  body.position.y = 0.3 + bodyH * 0.5
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)

  // Varied storybook roof
  const roofY = 0.3 + bodyH - 0.05
  if (variant === 0 || variant === 2) {
    const roof = makeGableRoof(bodyW + 0.65, bodyD + 0.55, variant === 2 ? 1.75 : 2.05, roofMat)
    roof.position.y = roofY
    if (variant === 2) roof.rotation.y = Math.PI * 0.5
    g.add(roof)
  } else {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 2.3, 4), roofMat)
    roof.position.y = roofY + 1.1
    roof.rotation.y = Math.PI * 0.25
    roof.castShadow = true
    g.add(roof)
  }

  // Cozy slightly tilted stone chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.45, 0.46), stoneMat)
  chimney.position.set(bodyW * 0.28, roofY + 0.95, -bodyD * 0.18)
  chimney.rotation.z = -0.04
  g.add(chimney)
  const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.12, 0.58), stoneMat)
  chimneyCap.position.set(bodyW * 0.3, roofY + 1.68, -bodyD * 0.18)
  g.add(chimneyCap)

  // Arched wooden front door + small awning
  const doorX = variant === 2 ? -0.65 : 0
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.42, 0.14), trimMat)
  door.position.set(doorX, 0.98, bodyD * 0.5 + 0.03)
  g.add(door)

  if (variant === 2) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.85), roofMat)
    awning.position.set(doorX, 1.85, bodyD * 0.5 + 0.38)
    awning.rotation.x = 0.22
    g.add(awning)
  }

  // Framed windows with shutters
  const frontWin1 = makeFramedWindow(0.62, 0.68, windowMat, trimMat, shutterMat)
  frontWin1.position.set(variant === 2 ? 0.85 : -1.0, 1.55, bodyD * 0.5 + 0.03)
  g.add(frontWin1)

  if (variant === 1) {
    const upperWin = makeFramedWindow(0.56, 0.62, windowMat, trimMat, shutterMat)
    upperWin.position.set(0, 2.75, bodyD * 0.5 + 0.03)
    g.add(upperWin)
  } else if (variant === 0) {
    const frontWin2 = makeFramedWindow(0.62, 0.68, windowMat, trimMat, shutterMat)
    frontWin2.position.set(1.0, 1.55, bodyD * 0.5 + 0.03)
    g.add(frontWin2)
  }

  // Side windows
  for (const sx of [-1, 1]) {
    const sw = makeFramedWindow(0.58, 0.64, windowMat, trimMat)
    sw.position.set(sx * (bodyW * 0.5 + 0.03), 1.55, 0)
    sw.rotation.y = sx * Math.PI * 0.5
    g.add(sw)
  }

  // Warm window light spill
  const glowLight = new THREE.PointLight(config.palette.windowWarm, 1.55, 13, 1.6)
  glowLight.position.set(0, 1.65, bodyD * 0.5 + 1.1)
  g.add(glowLight)

  g.scale.setScalar(scale)
  return { mesh: g, windowMat, glowLight }
}

function makeChurch(spec: BuildingSpec): THREE.Group {
  const g = new THREE.Group()
  const scale = spec.scale ?? 1.15
  const wallMat = makeGouacheMaterial('#a6b4cf', '#7b8cb0', 'plaster', {
    shadowBounceHex: '#253c78',
    shadowBounceIntensity: 0.32,
  })
  const stoneMat = makeGouacheMaterial('#7686a8', '#526285', 'stone', {
    shadowBounceHex: '#213469',
    shadowBounceIntensity: 0.3,
  })
  const roofMat = makeGouacheMaterial('#243b6b', '#18294f', 'roof', {
    shadowBounceHex: '#1a2b5c',
    shadowBounceIntensity: 0.28,
  })
  const winMat = new THREE.MeshStandardMaterial({
    color: '#ffe58f',
    emissive: new THREE.Color('#ffc452'),
    emissiveIntensity: 1.45,
    roughness: 0.35,
  })

  // Stone base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 7.0), stoneMat)
  base.position.y = 0.22
  g.add(base)

  // Nave
  const nave = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.4, 6.6), wallMat)
  nave.position.set(0, 2.0, 0)
  nave.castShadow = true
  nave.receiveShadow = true
  g.add(nave)

  const naveRoof = makeGableRoof(5.0, 7.0, 2.3, roofMat)
  naveRoof.position.set(0, 3.65, 0)
  g.add(naveRoof)

  // Side stone buttresses
  for (const sx of [-2.28, 2.28]) {
    for (const sz of [-2.0, 0.0, 2.0]) {
      const but = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.8, 0.42), stoneMat)
      but.position.set(sx, 1.4, sz)
      g.add(but)
    }
  }

  // Bell tower + octagonal belfry + tall slender Van Gogh steeple
  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.5, 2.4), wallMat)
  tower.position.set(0, 3.25, 2.6)
  tower.castShadow = true
  g.add(tower)

  const belfry = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 1.2, 8), stoneMat)
  belfry.position.set(0, 6.9, 2.6)
  g.add(belfry)

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.48, 7.2, 8), roofMat)
  spire.position.set(0, 11.0, 2.6)
  spire.castShadow = true
  g.add(spire)

  // Golden finial star/cross
  const finial = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: '#ffe57a' })
  )
  finial.position.set(0, 14.75, 2.6)
  g.add(finial)

  // Rose window & arched stained-glass side windows
  const roseWin = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 18), winMat)
  roseWin.rotation.x = Math.PI * 0.5
  roseWin.position.set(0, 4.4, 3.82)
  g.add(roseWin)

  const sideWinGeo = new THREE.BoxGeometry(0.14, 1.45, 0.62)
  for (const sx of [-2.22, 2.22]) {
    for (const sz of [-1.2, 0.6]) {
      const sw = new THREE.Mesh(sideWinGeo, winMat)
      sw.position.set(sx, 2.05, sz)
      g.add(sw)
    }
  }

  const bellLight = new THREE.PointLight('#ffd675', 2.0, 18, 1.5)
  bellLight.position.set(0, 3.2, 4.8)
  g.add(bellLight)

  g.scale.setScalar(scale)
  return g
}

function makeBench(): THREE.Group {
  const g = new THREE.Group()
  const wood = makeGouacheMaterial('#7d5940', '#593d2a', 'paper', {
    shadowBounceHex: '#25386b',
    shadowBounceIntensity: 0.25,
  })
  const iron = makeGouacheMaterial('#324466', '#212d47', 'stone', {
    shadowBounceHex: '#1c2c59',
    shadowBounceIntensity: 0.25,
  })

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 0.66), wood)
  seat.position.y = 0.52
  g.add(seat)

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 0.1), wood)
  back.position.set(0, 0.88, -0.28)
  back.rotation.x = -0.15
  g.add(back)

  for (const lx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.6), iron)
    leg.position.set(lx, 0.26, 0)
    g.add(leg)
  }
  return g
}

function makeLantern(glowColor: string): { mesh: THREE.Group; bulbMat: THREE.MeshStandardMaterial } {
  const g = new THREE.Group()
  const postMat = makeGouacheMaterial('#2f4166', '#1e2c4a', 'stone', {
    shadowBounceHex: '#1b2d5c',
    shadowBounceIntensity: 0.25,
  })
  const bulbMat = new THREE.MeshStandardMaterial({
    color: glowColor,
    emissive: new THREE.Color(glowColor),
    emissiveIntensity: 1.75,
    roughness: 0.25,
  })

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 2.25, 8), postMat)
  post.position.y = 1.12
  g.add(post)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), bulbMat)
  head.position.y = 2.35
  g.add(head)

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 8), postMat)
  cap.position.y = 2.62
  g.add(cap)

  const light = new THREE.PointLight(glowColor, 1.4, 12, 1.7)
  light.position.y = 2.35
  g.add(light)

  return { mesh: g, bulbMat }
}

function makeJapaneseBridge(spec: BuildingSpec, config: PaintingWorldConfig): THREE.Group {
  const g = new THREE.Group()
  const bridgeColor = config.palette.bridgeGreen ?? '#4c8c6c'
  const woodMat = makeGouacheMaterial(bridgeColor, '#33664d', 'paper', {
    shadowBounceHex: '#2c4f6b',
    shadowBounceIntensity: 0.25,
  })
  const deckMat = makeGouacheMaterial('#7ca382', '#52785b', 'paper', {
    shadowBounceHex: '#2c4f6b',
    shadowBounceIntensity: 0.25,
  })
  const vineMat = makeGouacheMaterial('#3e784f', '#5c9664', 'foliage', {
    shadowBounceHex: '#2c4f6b',
    shadowBounceIntensity: 0.28,
  })

  const span = 16.5
  const width = 2.7
  const archH = 1.95
  const planks = 22
  for (let i = 0; i < planks; i++) {
    const t = i / (planks - 1) - 0.5
    const x = t * span
    const archY = Math.cos(t * Math.PI) * archH
    const slope = -Math.sin(t * Math.PI) * (archH * Math.PI / span)

    const plank = new THREE.Mesh(new THREE.BoxGeometry((span / planks) * 0.9, 0.16, width), deckMat)
    plank.position.set(x, archY, 0)
    plank.rotation.z = slope
    plank.castShadow = true
    plank.receiveShadow = true
    g.add(plank)

    // Vertical railing posts every 3 planks + end posts
    if (i % 3 === 0 || i === planks - 1) {
      for (const rz of [-width * 0.46, width * 0.46]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), woodMat)
        post.position.set(x, archY + 0.54, rz)
        post.castShadow = true
        g.add(post)

        if (i === 0 || i === planks - 1) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), woodMat)
          cap.position.set(x, archY + 1.12, rz)
          g.add(cap)
        }
      }
    }
  }

  // Curved double handrails on both sides
  for (const rz of [-width * 0.46, width * 0.46]) {
    for (const railOffset of [0.54, 1.02]) {
      const curvePts: THREE.Vector3[] = []
      for (let i = 0; i <= 18; i++) {
        const t = i / 18 - 0.5
        curvePts.push(new THREE.Vector3(t * span, Math.cos(t * Math.PI) * archH + railOffset, rz))
      }
      const railCurve = new THREE.CatmullRomCurve3(curvePts)
      const railGeo = new THREE.TubeGeometry(railCurve, 22, railOffset > 0.8 ? 0.08 : 0.048, 6, false)
      const railMesh = new THREE.Mesh(railGeo, woodMat)
      railMesh.castShadow = true
      g.add(railMesh)
    }
  }

  // Subtle climbing vine & moss accents near bridge ends
  for (const [vx, vz] of [[-span * 0.42, width * 0.48], [span * 0.38, -width * 0.48]]) {
    const t = vx / span
    const vy = Math.cos(t * Math.PI) * archH + 0.45
    const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), vineMat)
    vine.position.set(vx, vy, vz)
    g.add(vine)
  }

  g.scale.setScalar(spec.scale ?? 1.0)
  return g
}

export function buildVillage(config: PaintingWorldConfig): VillageSystem {
  const group = new THREE.Group()
  const colliders: CircleCollider[] = []
  const cottages: DynamicCottage[] = []
  const lanterns: THREE.MeshStandardMaterial[] = []
  const { heightAt } = config.terrain

  let cottageIdx = 0
  for (const spec of config.buildings) {
    const y = heightAt(spec.x, spec.z)
    let obj: THREE.Group

    if (spec.kind === 'church') {
      obj = makeChurch(spec)
    } else if (spec.kind === 'bridge') {
      obj = makeJapaneseBridge(spec, config)
    } else if (spec.kind === 'cottage') {
      const c = makeCottage(spec, cottageIdx++, config)
      obj = c.mesh
      cottages.push({ x: spec.x, z: spec.z, windowMat: c.windowMat, glowLight: c.glowLight })
    } else if (spec.kind === 'bench') {
      obj = makeBench()
    } else {
      const l = makeLantern(config.palette.windowWarm)
      obj = l.mesh
      lanterns.push(l.bulbMat)
    }

    obj.position.set(spec.x, spec.kind === 'bridge' ? y : y - 0.1, spec.z)
    obj.rotation.y = spec.rotationY
    group.add(obj)

    if (spec.collisionRadius > 0) {
      colliders.push({
        id: spec.id,
        x: spec.x,
        z: spec.z,
        radius: spec.collisionRadius,
      })
    }
  }

  return {
    group,
    colliders,
    update(time: number, playerPos: THREE.Vector3) {
      for (let i = 0; i < cottages.length; i++) {
        const c = cottages[i]
        const dist = Math.hypot(playerPos.x - c.x, playerPos.z - c.z)
        const nearBoost = Math.max(0, 1.0 - dist / 14.0)
        const flicker = 0.08 * Math.sin(time * 2.3 + i * 1.7)
        c.windowMat.emissiveIntensity = 1.15 + nearBoost * 1.45 + flicker
        c.glowLight.intensity = 1.35 + nearBoost * 2.1 + flicker
      }
      for (let i = 0; i < lanterns.length; i++) {
        lanterns[i].emissiveIntensity = 1.65 + 0.18 * Math.sin(time * 3.1 + i * 2.1)
      }
    },
  }
}
