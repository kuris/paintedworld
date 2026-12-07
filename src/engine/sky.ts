import * as THREE from 'three'
import type { PaintingWorldConfig } from './types'

const SKY_VERT = `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const SKY_FRAG = `
uniform float u_time;
uniform float u_swirlSpeed;
uniform vec3 u_skyDeep;
uniform vec3 u_skyMid;
uniform vec3 u_skySwirl;
uniform vec3 u_starGold;
varying vec3 vWorldDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, -0.1, 1.0);

  // Rich ultramarine to cobalt gradient (no pitch-black zenith)
  vec3 col = mix(u_skyMid, u_skyDeep, smoothstep(0.0, 0.78, h));

  // Seamless spherical coordinates for irregular, sweeping Van Gogh brush currents
  vec2 skyUV = vec2(atan(dir.x, -dir.z) * 1.4, h * 3.6);
  float t = u_time * u_swirlSpeed * 0.45;

  // Domain-warped organic flow (replaces mechanical spiral rings)
  vec2 warp1 = vec2(
    fbm(skyUV * 1.6 + vec2(t * 0.25, 0.0)),
    fbm(skyUV * 1.6 + vec2(5.2, -t * 0.18))
  );
  vec2 warp2 = vec2(
    fbm(skyUV * 2.8 + warp1 * 1.6 + vec2(-t * 0.2, 2.1)),
    fbm(skyUV * 2.8 + warp1 * 1.6 + vec2(3.7, t * 0.15))
  );

  // Irregular sweeping painted ribbons & dashed gouache strokes
  float bandA = sin((skyUV.y + warp1.y * 1.35 + warp2.x * 0.7) * 9.5 + sin(skyUV.x * 2.4 + warp1.x * 3.0) * 1.8);
  float bandB = cos((skyUV.x * 0.85 + warp2.y * 1.4) * 7.0 - skyUV.y * 5.2 + warp1.x * 2.5);
  float strokeMask = smoothstep(0.15, 0.85, 0.5 + 0.5 * bandA) * smoothstep(-0.2, 0.7, bandB);

  // Fine broken brushstroke texture along the flow
  float dash = fbm(vec2(skyUV.x * 16.0 + warp2.x * 6.0 - t * 0.9, skyUV.y * 22.0 + warp1.y * 5.0));
  float painterly = clamp(strokeMask * (0.55 + 0.75 * dash), 0.0, 1.0);

  // Layer cerulean, pale turquoise-blue, and subtle golden sky currents
  vec3 tealBrush = mix(u_skySwirl, vec3(0.42, 0.76, 0.88), 0.42);
  col = mix(col, u_skySwirl, painterly * 0.52 * smoothstep(-0.04, 0.22, h));
  col = mix(col, tealBrush, smoothstep(0.45, 0.95, dash * strokeMask) * 0.36);
  col += u_starGold * pow(painterly, 3.2) * 0.12;

  // Soft luminous horizon wash
  col = mix(col, mix(u_skySwirl, vec3(0.48, 0.74, 0.92), 0.35), exp(-abs(h) * 6.5) * 0.42);

  gl_FragColor = vec4(col, 1.0);
}
`

function createGlowTexture(innerColor: string, outerColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  grad.addColorStop(0, innerColor)
  grad.addColorStop(0.35, outerColor)
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Multi-layered golden & cream circular gouache brushstroke star texture.
 */
function createPainterlyStarTexture(seedOffset = 0): THREE.CanvasTexture {
  const size = 192
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2

  // Warm soft outer glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90)
  glow.addColorStop(0, 'rgba(255, 246, 200, 0.95)')
  glow.addColorStop(0.35, 'rgba(255, 214, 98, 0.42)')
  glow.addColorStop(0.75, 'rgba(130, 185, 255, 0.12)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)

  // Concentric broken circular gouache brush strokes
  const rings = [
    { r: 58, dashes: 10, color: 'rgba(247, 210, 110, 0.42)', width: 5.5 },
    { r: 42, dashes: 8, color: 'rgba(255, 232, 145, 0.65)', width: 6.0 },
    { r: 27, dashes: 7, color: 'rgba(255, 244, 198, 0.85)', width: 6.5 },
  ]
  rings.forEach((ring, rIdx) => {
    ctx.strokeStyle = ring.color
    ctx.lineWidth = ring.width
    ctx.lineCap = 'round'
    for (let i = 0; i < ring.dashes; i++) {
      const a0 = (i / ring.dashes) * Math.PI * 2 + rIdx * 0.4 + seedOffset
      const span = (Math.PI * 2) / ring.dashes * 0.58
      ctx.beginPath()
      ctx.arc(cx, cy, ring.r + Math.sin(i * 2.1 + rIdx) * 2.2, a0, a0 + span)
      ctx.stroke()
    }
  })

  // Cream-gold hand-painted core
  ctx.fillStyle = '#fff9df'
  ctx.beginPath()
  ctx.arc(cx, cy, 14, 0, Math.PI * 2)
  ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createCrescentMoonTexture(moonGold: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!

  // Soft outer golden paint rim
  ctx.fillStyle = moonGold
  ctx.beginPath()
  ctx.arc(128, 128, 86, 0, Math.PI * 2)
  ctx.fill()

  // Warm cream inner highlight
  ctx.fillStyle = '#fff3b8'
  ctx.beginPath()
  ctx.arc(134, 134, 72, 0, Math.PI * 2)
  ctx.fill()

  ctx.globalCompositeOperation = 'destination-out'
  ctx.beginPath()
  ctx.arc(96, 102, 74, 0, Math.PI * 2)
  ctx.fill()
  ctx.globalCompositeOperation = 'source-over'

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export interface SkySystem {
  group: THREE.Group
  update: (time: number, dt: number) => void
}

export function buildSky(config: PaintingWorldConfig): SkySystem {
  const group = new THREE.Group()
  const { palette, sky } = config

  // 1. Painterly Van Gogh Sky Dome
  const skyUniforms = {
    u_time: { value: 0 },
    u_swirlSpeed: { value: sky.swirlSpeed },
    u_skyDeep: { value: new THREE.Color(palette.skyDeep) },
    u_skyMid: { value: new THREE.Color(palette.skyMid) },
    u_skySwirl: { value: new THREE.Color(palette.skySwirl) },
    u_starGold: { value: new THREE.Color(palette.starGold) },
  }
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(125, 48, 32),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  )
  group.add(dome)

  // 2. Luminous Crescent Moon + Concentric Painterly Halo
  const moonGroup = new THREE.Group()
  const [mx, my, mz] = sky.moonPosition
  moonGroup.position.set(mx, my, mz)

  const moonGlowTex = createPainterlyStarTexture(0.7)
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: moonGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.85,
    })
  )
  moonHalo.scale.set(28, 28, 1)
  moonGroup.add(moonHalo)

  const crescentTex = createCrescentMoonTexture(palette.moonGold)
  const moonSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: crescentTex,
      transparent: true,
      depthWrite: false,
      fog: false,
    })
  )
  moonSprite.scale.set(12.2, 12.2, 1)
  moonGroup.add(moonSprite)
  group.add(moonGroup)

  // 3. 11 Hero Starry Night Stars (multi-layered golden/cream circular brush halos)
  const starTexA = createPainterlyStarTexture(0.2)
  const starTexB = createPainterlyStarTexture(1.5)
  const heroStarCoords: Array<[number, number, number, number]> = [
    [-46, 31, -62, 10.5],
    [-28, 40, -66, 12.2],
    [-12, 26, -70, 9.0],
    [6, 37, -68, 13.0],
    [22, 29, -70, 9.8],
    [-58, 24, -44, 9.6],
    [-38, 48, -48, 10.4],
    [14, 48, -55, 9.2],
    [55, 28, -46, 9.0],
    [-18, 52, -38, 10.8],
    [32, 44, -42, 9.4],
  ]
  const heroSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = []
  heroStarCoords.forEach(([sx, sy, sz, size], idx) => {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: idx % 2 === 0 ? starTexA : starTexB,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    )
    sp.position.set(sx, sy, sz)
    sp.scale.set(size, size, 1)
    group.add(sp)
    heroSprites.push({ sprite: sp, baseScale: size, phase: idx * 0.9 })
  })

  // 4. Soft Painterly Secondary Stars (using circular gouache texture, no square dots!)
  const smallStarTex = createGlowTexture('rgba(255, 244, 194, 0.95)', 'rgba(247, 208, 90, 0.25)')
  const starPos = new Float32Array(sky.starCount * 3)
  const starColors = new Float32Array(sky.starCount * 3)
  const cStarA = new THREE.Color('#fff5c4')
  const cStarB = new THREE.Color('#ffe082')
  const cTmp = new THREE.Color()
  for (let i = 0; i < sky.starCount; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(0.16 + Math.random() * 0.84)
    const r = 104 + Math.random() * 10
    starPos[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta)
    starPos[i * 3 + 1] = r * Math.cos(phi)
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    cTmp.lerpColors(cStarA, cStarB, Math.random() * 0.7)
    starColors[i * 3 + 0] = cTmp.r
    starColors[i * 3 + 1] = cTmp.g
    starColors[i * 3 + 2] = cTmp.b
  }
  const starGeo = new THREE.BufferGeometry()
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3))
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3))
  const starMat = new THREE.PointsMaterial({
    map: smallStarTex,
    size: 2.3,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
  const starPoints = new THREE.Points(starGeo, starMat)
  group.add(starPoints)

  // 5. Soft Gouache Cloud Wisps
  const cloudTex = createGlowTexture('rgba(88, 148, 224, 0.28)', 'rgba(42, 92, 178, 0.1)')
  const clouds: Array<{ sprite: THREE.Sprite; speed: number; baseY: number; phase: number; radius: number }> = []
  for (let i = 0; i < sky.cloudCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        opacity: 0.7,
      })
    )
    const angle = (i / sky.cloudCount) * Math.PI * 2
    const rad = 66 + (i % 4) * 9
    const baseY = 18 + (i % 5) * 4.2
    sp.position.set(Math.cos(angle) * rad, baseY, Math.sin(angle) * rad)
    sp.scale.set(22 + (i % 3) * 6, 7.5, 1)
    group.add(sp)
    clouds.push({ sprite: sp, speed: 0.01 + (i % 3) * 0.004, baseY, phase: angle, radius: rad })
  }

  return {
    group,
    update(time: number, dt: number) {
      skyUniforms.u_time.value = time
      starPoints.rotation.y += dt * 0.003
      for (const h of heroSprites) {
        const pulse = 1.0 + 0.1 * Math.sin(time * 1.9 + h.phase)
        h.sprite.scale.set(h.baseScale * pulse, h.baseScale * pulse, 1)
      }
      moonHalo.scale.setScalar(28 + Math.sin(time * 1.2) * 1.2)
      for (const c of clouds) {
        c.phase += dt * c.speed
        c.sprite.position.x = Math.cos(c.phase) * c.radius
        c.sprite.position.z = Math.sin(c.phase) * c.radius
        c.sprite.position.y = c.baseY + Math.sin(time * 0.35 + c.phase) * 0.55
      }
    },
  }
}
