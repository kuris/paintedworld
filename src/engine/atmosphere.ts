import * as THREE from 'three'
import type { PaintingWorldConfig } from './types'

export interface AtmosphereSystem {
  group: THREE.Group
  update: (time: number, dt: number) => void
}

function createSoftDotTexture(rgbaInner: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30)
  grad.addColorStop(0, rgbaInner)
  grad.addColorStop(0.4, rgbaInner.replace(/[\d.]+\)$/, '0.35)'))
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export function buildAtmosphere(config: PaintingWorldConfig): AtmosphereSystem {
  const group = new THREE.Group()
  const { weather, terrain } = config

  // 1. Fireflies gently dancing around the village and trees
  const fireflyCount = weather.fireflyCount
  const ffPos = new Float32Array(fireflyCount * 3)
  const ffBase: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = []
  for (let i = 0; i < fireflyCount; i++) {
    const x = (Math.random() - 0.5) * 85
    const z = (Math.random() - 0.5) * 85
    const y = terrain.heightAt(x, z) + 0.7 + Math.random() * 3.2
    ffPos[i * 3 + 0] = x
    ffPos[i * 3 + 1] = y
    ffPos[i * 3 + 2] = z
    ffBase.push({ x, y, z, phase: Math.random() * Math.PI * 2, speed: 0.6 + Math.random() * 0.9 })
  }
  const ffGeo = new THREE.BufferGeometry()
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3))
  const ffMat = new THREE.PointsMaterial({
    map: createSoftDotTexture('rgba(255, 236, 130, 1.0)'),
    size: 0.75,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const fireflies = new THREE.Points(ffGeo, ffMat)
  group.add(fireflies)

  // 2. Floating starlight motes
  const moteCount = weather.moteCount
  const motePos = new Float32Array(moteCount * 3)
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3 + 0] = (Math.random() - 0.5) * 110
    motePos[i * 3 + 1] = 3 + Math.random() * 22
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 110
  }
  const moteGeo = new THREE.BufferGeometry()
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3))
  const moteMat = new THREE.PointsMaterial({
    map: createSoftDotTexture('rgba(195, 225, 255, 0.85)'),
    size: 0.45,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const motes = new THREE.Points(moteGeo, moteMat)
  group.add(motes)

  // 3. Soft valley mist drifting over low hills
  const mistSprites: Array<{ sprite: THREE.Sprite; baseX: number; speed: number; phase: number }> = []
  const mistTex = createSoftDotTexture('rgba(95, 140, 210, 0.16)')
  for (let i = 0; i < weather.mistCount; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: mistTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.35,
      })
    )
    const x = (Math.random() - 0.5) * 75
    const z = -15 + (Math.random() - 0.5) * 50
    const y = terrain.heightAt(x, z) + 1.4
    sp.position.set(x, y, z)
    sp.scale.set(16 + Math.random() * 10, 4.5, 1)
    group.add(sp)
    mistSprites.push({ sprite: sp, baseX: x, speed: 0.25 + Math.random() * 0.25, phase: Math.random() * 6.28 })
  }

  // 4. Butterflies for sunlit garden worlds
  const bfCount = weather.butterflyCount ?? 0
  const bfBase: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = []
  const bfPos = new Float32Array(Math.max(1, bfCount) * 3)
  const bfColors = new Float32Array(Math.max(1, bfCount) * 3)
  const bfPal = [new THREE.Color('#ffe082'), new THREE.Color('#ffb3c6'), new THREE.Color('#a3d5ff')]
  for (let i = 0; i < bfCount; i++) {
    const x = (Math.random() - 0.5) * 44
    const z = (Math.random() - 0.5) * 44
    const y = Math.max(0.8, terrain.heightAt(x, z)) + 1.0 + Math.random() * 2.2
    bfPos[i * 3 + 0] = x
    bfPos[i * 3 + 1] = y
    bfPos[i * 3 + 2] = z
    const c = bfPal[i % bfPal.length]
    bfColors[i * 3 + 0] = c.r
    bfColors[i * 3 + 1] = c.g
    bfColors[i * 3 + 2] = c.b
    bfBase.push({ x, y, z, phase: Math.random() * 6.28, speed: 1.5 + Math.random() * 1.2 })
  }
  const bfGeo = new THREE.BufferGeometry()
  bfGeo.setAttribute('position', new THREE.BufferAttribute(bfPos, 3))
  bfGeo.setAttribute('color', new THREE.BufferAttribute(bfColors, 3))
  const bfPoints = new THREE.Points(
    bfGeo,
    new THREE.PointsMaterial({
      map: createSoftDotTexture('rgba(255, 255, 255, 0.95)'),
      size: 0.65,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    })
  )
  bfPoints.visible = bfCount > 0
  group.add(bfPoints)

  return {
    group,
    update(time: number, dt: number) {
      const posAttr = ffGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < fireflyCount; i++) {
        const b = ffBase[i]
        posAttr.setXYZ(
          i,
          b.x + Math.sin(time * b.speed + b.phase) * 1.1,
          b.y + Math.sin(time * (b.speed * 1.3) + b.phase * 1.7) * 0.55,
          b.z + Math.cos(time * b.speed + b.phase) * 1.1
        )
      }
      posAttr.needsUpdate = true
      ffMat.opacity = 0.65 + 0.3 * Math.sin(time * 2.4)

      if (bfCount > 0) {
        const bp = bfGeo.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < bfCount; i++) {
          const b = bfBase[i]
          bp.setXYZ(
            i,
            b.x + Math.sin(time * b.speed + b.phase) * 2.2,
            b.y + Math.abs(Math.sin(time * 4.5 + b.phase)) * 0.65,
            b.z + Math.cos(time * b.speed * 0.8 + b.phase) * 2.2
          )
        }
        bp.needsUpdate = true
      }

      motes.rotation.y += dt * 0.008
      for (const m of mistSprites) {
        m.sprite.position.x = m.baseX + Math.sin(time * m.speed * 0.25 + m.phase) * 6.0
      }
    },
  }
}
