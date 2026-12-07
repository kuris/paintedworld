import * as THREE from 'three'
import { getGouacheTexture, makeGouacheMaterial } from './gouache'
import { applyImpastoShader } from './impastoShader'
import type { PaintingWorldConfig } from './types'

function distToPath(x: number, z: number, points: Array<[number, number]>): number {
  let minD = Infinity
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i]
    const [bx, bz] = points[i + 1]
    const dx = bx - ax
    const dz = bz - az
    const lenSq = dx * dx + dz * dz || 1
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq))
    const px = ax + t * dx
    const pz = az + t * dz
    const d = Math.hypot(x - px, z - pz)
    if (d < minD) minD = d
  }
  return minD
}

export function isOnPath(x: number, z: number, config: PaintingWorldConfig): boolean {
  return distToPath(x, z, config.terrain.pathPoints) < config.terrain.pathWidth * 0.65
}

export interface TerrainSystem {
  group: THREE.Group
  update: (time: number) => void
}

const WATER_VERT = `
uniform float u_time;
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec3 p = position;
  p.y += sin(p.x * 0.45 + u_time * 1.3) * 0.035 + cos(p.z * 0.55 - u_time * 1.1) * 0.035;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const WATER_FRAG = `
uniform float u_time;
uniform vec3 u_waterSurface;
uniform vec3 u_waterDeep;
uniform vec3 u_skyReflect;
varying vec2 vUv;
varying vec3 vWorldPos;

float wHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float wNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
    mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float wFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * wNoise(p);
    p = p * 2.07 + vec2(3.1, 7.4);
    a *= 0.5;
  }
  return v;
}

void main() {
  // Elliptical normalized distance from pond center (0 = deep center, 1 = shallow bank)
  float dist = length(vUv - 0.5) * 2.0;

  // Domain-warped organic Impressionist brushstroke field (zero mechanical stripes)
  vec2 wp = vWorldPos.xz;
  vec2 warp = vec2(
    wFbm(wp * 0.25 + vec2(u_time * 0.06, 0.0)),
    wFbm(wp * 0.25 + vec2(4.2, -u_time * 0.05))
  );

  // Short horizontal lily/sky dabs + soft vertical tree reflections (like Monet 1899)
  float hDab = wFbm(vec2(wp.x * 0.85 + warp.x * 1.8, wp.y * 2.1 + warp.y * 1.4) + vec2(u_time * 0.08, 0.0));
  float vReflect = wFbm(vec2(wp.x * 2.4 + warp.x * 1.1, wp.y * 0.55 + warp.y * 0.9) - vec2(0.0, u_time * 0.05));

  // Depth-based teal-to-olive pond base
  vec3 shallowMoss = mix(u_waterSurface, vec3(0.42, 0.58, 0.44), 0.5);
  vec3 col = mix(u_waterDeep, shallowMoss, smoothstep(0.22, 0.88, dist));

  // Vertical willow & bridge reflections in emerald & olive-gold
  float treeRefMask = smoothstep(0.32, 0.78, vReflect) * (0.45 + 0.55 * smoothstep(0.35, 0.9, dist));
  col = mix(col, vec3(0.29, 0.46, 0.35), treeRefMask * 0.55);

  // Lavender-blue & soft rose-pink Impressionist sky/blossom dabs
  vec3 lavenderWater = mix(u_skyReflect, vec3(0.56, 0.63, 0.82), 0.55);
  vec3 roseReflect = vec3(0.84, 0.65, 0.72);
  col = mix(col, lavenderWater, smoothstep(0.46, 0.82, hDab) * 0.48);
  col = mix(col, roseReflect, smoothstep(0.68, 0.92, hDab * vReflect * 1.4) * 0.35);

  // Soft sunlit yellow-green dabs
  col += vec3(0.82, 0.84, 0.58) * smoothstep(0.66, 0.92, vReflect * hDab * 1.35) * 0.24;

  // Soft painterly shoreline alpha fade
  float alpha = smoothstep(1.0, 0.78, dist) * 0.94;
  gl_FragColor = vec4(col, alpha);
}
`

export function buildTerrain(config: PaintingWorldConfig): TerrainSystem {
  const group = new THREE.Group()
  const { size, segments, heightAt, pathPoints, pathWidth } = config.terrain
  const { palette } = config

  const geo = new THREE.PlaneGeometry(size, size, segments, segments)
  geo.rotateX(-Math.PI / 2)

  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)

  const cDark = new THREE.Color(palette.hillDark)
  const cMid = new THREE.Color(palette.hillMid)
  const cLight = new THREE.Color(palette.hillLight)
  const cPath = new THREE.Color(palette.pathEarth)
  const tmp = new THREE.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = heightAt(x, z)
    pos.setY(i, y)

    // Painted brushstroke variation + elevation blending
    const brush = 0.08 * Math.sin(x * 0.35 + z * 0.2) * Math.cos(z * 0.3 - x * 0.15)
    const patch = 0.14 * Math.sin(x * 0.09 - z * 0.07) * Math.cos(x * 0.06 + z * 0.11)
    const hNorm = Math.max(0, Math.min(1, (y + 2.0) / 11.0 + brush + patch))

    if (hNorm < 0.5) {
      tmp.lerpColors(cDark, cMid, hNorm * 2.0)
    } else {
      tmp.lerpColors(cMid, cLight, (hNorm - 0.5) * 2.0)
    }

    // Blend warm ochre-earth path
    const dPath = distToPath(x, z, pathPoints)
    if (dPath < pathWidth) {
      const pathBlend = 1.0 - Math.max(0, Math.min(1, (dPath - pathWidth * 0.38) / (pathWidth * 0.62)))
      tmp.lerp(cPath, pathBlend * 0.85)
    }

    colors[i * 3 + 0] = tmp.r
    colors[i * 3 + 1] = tmp.g
    colors[i * 3 + 2] = tmp.b
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()

  const paperMap = getGouacheTexture('#ffffff', '#d6e4ff', 'paper', 22)
  const mat = applyImpastoShader(
    new THREE.MeshStandardMaterial({
      map: paperMap,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      emissive: new THREE.Color('#192e66'),
      emissiveIntensity: 0.24,
    }),
    { silhouetteAmp: 0.06 }
  )
  const terrainMesh = new THREE.Mesh(geo, mat)
  terrainMesh.receiveShadow = true
  group.add(terrainMesh)

  // Soft stepping-stone / trail accents along the path
  const stoneGeo = new THREE.CylinderGeometry(0.42, 0.5, 0.08, 7)
  const stoneMat = makeGouacheMaterial('#8c8276', '#696057', 'stone', {
    shadowBounceHex: '#233669',
    shadowBounceIntensity: 0.28,
  })
  const stoneCount = 42
  const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount)
  const dummy = new THREE.Object3D()
  let idx = 0
  for (let i = 0; i < pathPoints.length - 1 && idx < stoneCount; i++) {
    const [ax, az] = pathPoints[i]
    const [bx, bz] = pathPoints[i + 1]
    const steps = 4
    for (let s = 0; s < steps && idx < stoneCount; s++) {
      const t = s / steps
      const jitterX = Math.sin(idx * 12.9898) * 0.45
      const jitterZ = Math.cos(idx * 78.233) * 0.45
      const sx = ax + (bx - ax) * t + jitterX
      const sz = az + (bz - az) * t + jitterZ
      const sy = heightAt(sx, sz)
      dummy.position.set(sx, sy + 0.02, sz)
      dummy.rotation.set(0, idx * 0.8, 0)
      const sc = 0.75 + (idx % 3) * 0.18
      dummy.scale.set(sc, 1, sc * 0.85)
      dummy.updateMatrix()
      stones.setMatrixAt(idx++, dummy.matrix)
    }
  }
  stones.count = idx
  stones.receiveShadow = true
  group.add(stones)

  // Optional Impressionist Water Pond
  let waterUniforms: { u_time: { value: number } } | null = null
  if (config.terrain.water?.enabled) {
    const w = config.terrain.water
    const waterGeo = new THREE.PlaneGeometry(w.radiusX * 2, w.radiusZ * 2, 48, 48)
    waterGeo.rotateX(-Math.PI / 2)
    waterUniforms = { u_time: { value: 0 } }
    const waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: {
        u_time: waterUniforms.u_time,
        u_waterSurface: { value: new THREE.Color(palette.waterSurface ?? '#5b9ea6') },
        u_waterDeep: { value: new THREE.Color(palette.waterDeep ?? '#2b5968') },
        u_skyReflect: { value: new THREE.Color(palette.skySwirl) },
      },
      transparent: true,
      depthWrite: false,
    })
    const waterMesh = new THREE.Mesh(waterGeo, waterMat)
    waterMesh.position.set(w.centerX, w.level, w.centerZ)
    group.add(waterMesh)
  }

  return {
    group,
    update(time: number) {
      if (waterUniforms) waterUniforms.u_time.value = time
    },
  }
}
