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

export function buildTerrain(config: PaintingWorldConfig): THREE.Group {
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

  return group
}
