import * as THREE from 'three'
import { applyImpastoShader } from './impastoShader'

const texCache = new Map<string, THREE.CanvasTexture>()

export type GouacheStyle = 'paper' | 'plaster' | 'roof' | 'foliage' | 'stone'

/**
 * Generates a tileable matte gouache & paper-grain CanvasTexture
 * with subtle hand-painted brushstrokes so every 3D surface feels illustrated.
 */
export function getGouacheTexture(
  baseHex: string,
  accentHex: string,
  style: GouacheStyle = 'paper',
  repeat = 1
): THREE.CanvasTexture {
  const key = `${baseHex}|${accentHex}|${style}|${repeat}`
  const existing = texCache.get(key)
  if (existing) return existing

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = baseHex
  ctx.fillRect(0, 0, size, size)

  // Deterministic pseudo-random for consistent handcrafted look
  let seed = 4217
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  // Soft gouache pigment washes
  for (let i = 0; i < 45; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = 18 + rand() * 44
    ctx.globalAlpha = 0.06 + rand() * 0.08
    ctx.fillStyle = i % 2 === 0 ? accentHex : '#ffffff'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Directional painterly brushstrokes
  const strokes = style === 'roof' ? 140 : style === 'foliage' ? 180 : 110
  for (let i = 0; i < strokes; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = style === 'foliage' ? 12 + rand() * 20 : 16 + rand() * 34
    const thick = style === 'roof' ? 4 + rand() * 5 : 3 + rand() * 7
    const angle =
      style === 'roof'
        ? Math.PI * 0.5 + (rand() - 0.5) * 0.25
        : style === 'foliage'
          ? -Math.PI * 0.45 + (rand() - 0.5) * 0.5
          : (rand() - 0.5) * 0.45

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.globalAlpha = 0.08 + rand() * 0.12
    ctx.fillStyle = i % 3 === 0 ? '#dce8ff' : accentHex
    ctx.beginPath()
    ctx.roundRect(-len * 0.5, -thick * 0.5, len, thick, thick * 0.45)
    ctx.fill()
    ctx.restore()
  }

  // Subtle cold-press watercolor paper tooth
  for (let i = 0; i < 900; i++) {
    const x = rand() * size
    const y = rand() * size
    ctx.globalAlpha = 0.045
    ctx.fillStyle = i % 2 === 0 ? '#eef4ff' : '#182b5c'
    ctx.fillRect(x, y, 2, 2)
  }

  ctx.globalAlpha = 1
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  if (repeat !== 1) tex.repeat.set(repeat, repeat)
  texCache.set(key, tex)
  return tex
}

/**
 * Helper to create a matte gouache material with blue-violet shadow bounce
 * (never pitch black in shadow).
 */
export function makeGouacheMaterial(
  baseHex: string,
  accentHex: string,
  style: GouacheStyle = 'paper',
  options?: { repeat?: number; shadowBounceHex?: string; shadowBounceIntensity?: number; silhouetteAmp?: number }
): THREE.MeshStandardMaterial {
  const map = getGouacheTexture(baseHex, accentHex, style, options?.repeat ?? 1)
  const mat = new THREE.MeshStandardMaterial({
    map,
    roughness: 0.96,
    metalness: 0.0,
    emissive: new THREE.Color(options?.shadowBounceHex ?? '#1b2e63'),
    emissiveIntensity: options?.shadowBounceIntensity ?? 0.24,
  })
  return applyImpastoShader(mat, {
    silhouetteAmp: options?.silhouetteAmp ?? (style === 'foliage' ? 0.14 : style === 'roof' ? 0.06 : 0.04),
  })
}
