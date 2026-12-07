import * as THREE from 'three'
import { impastoUniforms } from './impastoShader'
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
uniform float u_impasto;
uniform float u_isDay;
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
    p = p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Directional short Van Gogh brushstroke field
float brushDabs(vec2 uv, vec2 flow, float scale) {
  vec2 p = uv * scale;
  vec2 rot = vec2(p.x * flow.x + p.y * flow.y, -p.x * flow.y + p.y * flow.x);
  vec2 cell = floor(vec2(rot.x * 0.45, rot.y * 1.9));
  float rnd = hash(cell);
  vec2 local = fract(vec2(rot.x * 0.45, rot.y * 1.9)) - 0.5;
  float len = 0.25 + rnd * 0.22;
  float thick = 0.12 + hash(cell + 17.3) * 0.22;
  float mask = smoothstep(len, len * 0.35, abs(local.x)) * smoothstep(thick, thick * 0.25, abs(local.y));
  return mask * (0.4 + 0.6 * hash(cell + 41.9));
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = clamp(dir.y, -0.1, 1.0);

  vec3 col = mix(u_skyMid, u_skyDeep, smoothstep(0.0, 0.82, h));

  vec2 skyUV = vec2(atan(dir.x, -dir.z) * 1.35, h * 3.5);
  float t = u_time * u_swirlSpeed * 0.38;

  // Giant swirling Van Gogh cloud currents (domain-warped organic flow)
  vec2 warp1 = vec2(
    fbm(skyUV * 1.35 + vec2(t * 0.22, 0.0)),
    fbm(skyUV * 1.35 + vec2(4.7, -t * 0.16))
  );
  vec2 warp2 = vec2(
    fbm(skyUV * 2.4 + warp1 * 1.9 + vec2(-t * 0.18, 2.3)),
    fbm(skyUV * 2.4 + warp1 * 1.9 + vec2(3.1, t * 0.14))
  );

  // Local flow tangent vector for directional brush dabs
  vec2 flow = normalize(vec2(1.0, (warp2.y - 0.5) * 1.65) + vec2(0.001));

  // Sweeping giant cloud wave
  float cloudWave = fbm(skyUV * 1.8 + warp2 * 1.5 - vec2(t * 0.28, 0.0));
  float skyMask = smoothstep(-0.04, 0.22, h);

  // Layer directional brushstrokes in cobalt, cerulean & turquoise
  float dabs1 = brushDabs(skyUV + warp1 * 0.22 - vec2(t * 0.12, 0.0), flow, mix(24.0, 12.0, u_impasto));
  float dabs2 = brushDabs(skyUV + warp2 * 0.18 + vec2(t * 0.08, 0.0), flow, mix(38.0, 18.0, u_impasto));

  vec3 turquoise = vec3(0.24, 0.64, 0.76);
  vec3 brightCobalt = mix(u_skySwirl, vec3(0.45, 0.76, 0.96), 0.35);

  col = mix(col, u_skySwirl, smoothstep(0.30, 0.75, cloudWave) * (0.58 + 0.18 * u_impasto) * skyMask);
  col = mix(col, turquoise, dabs1 * smoothstep(0.36, 0.82, cloudWave) * (0.45 + 0.22 * u_impasto) * skyMask);
  col = mix(col, brightCobalt, dabs2 * smoothstep(0.44, 0.88, cloudWave) * (0.48 + 0.22 * u_impasto) * skyMask);
  col += u_starGold * pow(cloudWave * dabs1, 2.0) * (0.16 + 0.16 * u_impasto) * skyMask;

  // Soft horizon glow
  col = mix(col, mix(u_skySwirl, turquoise, 0.35), exp(-abs(h) * 6.0) * 0.42);

  if (u_isDay > 0.5) {
    // Soft sunlit Impressionist sky for Monet's Garden (no dark swirls)
    vec3 dayBase = mix(u_skyMid, u_skyDeep, smoothstep(0.0, 0.85, h));
    float softCloud = fbm(skyUV * 1.4 + vec2(t * 0.15, 0.0));
    float dabsDay = brushDabs(skyUV + warp1 * 0.12, vec2(1.0, 0.1), 16.0);
    dayBase = mix(dayBase, u_skySwirl, smoothstep(0.42, 0.82, softCloud) * 0.52 * skyMask);
    dayBase = mix(dayBase, vec3(0.96, 0.94, 0.86), dabsDay * smoothstep(0.55, 0.9, softCloud) * 0.28 * skyMask);
    dayBase = mix(dayBase, vec3(0.88, 0.93, 0.84), exp(-abs(h) * 5.0) * 0.48);
    col = dayBase;
  }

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
 * Irregular, overlapping golden, cream, and yellow painterly brushstroke starlight
 * (replaces regular geometric dashed rings).
 */
function createIrregularPainterlyStarTexture(seedVal = 17): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const cx = size / 2
  const cy = size / 2

  let s = seedVal * 997
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  // Soft golden-amber radial aura
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118)
  glow.addColorStop(0, 'rgba(255, 248, 210, 0.96)')
  glow.addColorStop(0.26, 'rgba(255, 216, 94, 0.55)')
  glow.addColorStop(0.62, 'rgba(245, 185, 66, 0.18)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, size, size)

  // Irregular hand-painted golden, cream & warm yellow brush dabs swirling loosely
  const colors = ['rgba(255, 245, 198, 0.82)', 'rgba(255, 219, 98, 0.68)', 'rgba(247, 187, 62, 0.52)']
  for (let i = 0; i < 34; i++) {
    const angle = rand() * Math.PI * 2
    const radius = 16 + rand() * 76
    const px = cx + Math.cos(angle) * radius
    const py = cy + Math.sin(angle) * radius
    const dabLen = 10 + rand() * 24
    const dabWidth = 4 + rand() * 8

    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(angle + Math.PI * 0.5 + (rand() - 0.5) * 0.45)
    ctx.fillStyle = colors[i % colors.length]
    ctx.beginPath()
    ctx.roundRect(-dabLen * 0.5, -dabWidth * 0.5, dabLen, dabWidth, dabWidth * 0.48)
    ctx.fill()
    ctx.restore()
  }

  // Softly irregular cream-gold core
  ctx.fillStyle = '#fff9de'
  ctx.beginPath()
  ctx.arc(cx, cy, 15, 0, Math.PI * 2)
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

  ctx.fillStyle = moonGold
  ctx.beginPath()
  ctx.arc(128, 128, 86, 0, Math.PI * 2)
  ctx.fill()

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
    u_impasto: impastoUniforms.u_impasto,
    u_isDay: { value: sky.style === 'impressionist-day' ? 1.0 : 0.0 },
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

  // 2. Moon / Sun depending on sky style
  const isDay = sky.style === 'impressionist-day'
  const moonGroup = new THREE.Group()
  const [mx, my, mz] = sky.moonPosition
  moonGroup.position.set(mx, my, mz)

  const moonGlowTex = createIrregularPainterlyStarTexture(11)
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: moonGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: isDay ? 0.65 : 0.9,
    })
  )
  moonHalo.scale.set(isDay ? 22 : 27, isDay ? 22 : 27, 1)
  moonGroup.add(moonHalo)

  let moonSprite: THREE.Sprite | null = null
  if (!isDay) {
    const crescentTex = createCrescentMoonTexture(palette.moonGold)
    moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: crescentTex,
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    )
    moonSprite.scale.set(12.2, 12.2, 1)
    moonGroup.add(moonSprite)
  }
  group.add(moonGroup)

  // 3. 11 Hero Starry Night Stars (irregular overlapping golden/cream/yellow brush dabs)
  const starTexA = createIrregularPainterlyStarTexture(3)
  const starTexB = createIrregularPainterlyStarTexture(7)
  const starTexC = createIrregularPainterlyStarTexture(13)
  const starTexs = [starTexA, starTexB, starTexC]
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
  if (!isDay) {
    heroStarCoords.forEach(([sx, sy, sz, size], idx) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: starTexs[idx % starTexs.length],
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
  }

  // 4. Soft Painterly Secondary Stars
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
    size: 2.4,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  })
  const starPoints = new THREE.Points(starGeo, starMat)
  starPoints.visible = !isDay && sky.starCount > 0
  group.add(starPoints)

  // 5. Soft Gouache Cloud Wisps
  const cloudTex = createGlowTexture('rgba(88, 148, 224, 0.26)', 'rgba(42, 92, 178, 0.1)')
  const clouds: Array<{ sprite: THREE.Sprite; speed: number; baseY: number; phase: number; radius: number }> = []
  for (let i = 0; i < sky.cloudCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTex,
        transparent: true,
        depthWrite: false,
        fog: false,
        opacity: 0.65,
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
      const isImpasto = impastoUniforms.u_impasto.value > 0.35
      for (const h of heroSprites) {
        const pulse = 1.0 + 0.08 * Math.sin(time * 1.8 + h.phase)
        h.sprite.scale.set(h.baseScale * pulse, h.baseScale * pulse, 1)
        const mat = h.sprite.material as THREE.SpriteMaterial
        mat.blending = isImpasto ? THREE.NormalBlending : THREE.AdditiveBlending
      }
      moonHalo.scale.setScalar(27 + Math.sin(time * 1.2) * 1.1)
      ;(moonHalo.material as THREE.SpriteMaterial).blending = isImpasto
        ? THREE.NormalBlending
        : THREE.AdditiveBlending
      for (const c of clouds) {
        c.phase += dt * c.speed
        c.sprite.position.x = Math.cos(c.phase) * c.radius
        c.sprite.position.z = Math.sin(c.phase) * c.radius
        c.sprite.position.y = c.baseY + Math.sin(time * 0.35 + c.phase) * 0.55
      }
    },
  }
}
