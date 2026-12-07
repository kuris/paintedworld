import * as THREE from 'three'

const cache = new Map<string, THREE.CanvasTexture>()
const fileTexCache = new Map<string, THREE.Texture>()

const texLoader = new THREE.TextureLoader()

export function loadArtworkTexture(url: string): THREE.Texture {
  const existing = fileTexCache.get(url)
  if (existing) return existing
  const tex = texLoader.load(url)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  fileTexCache.set(url, tex)
  return tex
}

/**
 * Generates an Alpha-Cutout Painterly Foliage Cluster texture
 * composed of overlapping Monet-style short curved leaf dabs.
 */
export function getFoliageClusterTexture(
  primaryHex: string,
  highlightHex: string,
  shadowHex: string
): THREE.CanvasTexture {
  const key = `cluster|${primaryHex}|${highlightHex}|${shadowHex}`
  const hit = cache.get(key)
  if (hit) return hit

  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, size, size)

  let s = 3191
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  const colors = [shadowHex, primaryHex, primaryHex, highlightHex]
  // Organic irregular silhouette of ~160 painted leaf dabs
  for (let i = 0; i < 165; i++) {
    const angle = rand() * Math.PI * 2
    const r = Math.pow(rand(), 0.65) * 96
    const x = 128 + Math.cos(angle) * r
    const y = 128 + Math.sin(angle) * r * 0.88
    const len = 14 + rand() * 20
    const wid = 7 + rand() * 10
    const rot = (rand() - 0.5) * 1.4

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    // Upper dabs tend toward sunlit highlight; lower toward shadow
    const colIdx = y < 105 ? (rand() > 0.35 ? 3 : 1) : y > 155 ? 0 : Math.floor(rand() * 3)
    ctx.fillStyle = colors[colIdx]
    ctx.globalAlpha = 0.88 + rand() * 0.12
    ctx.beginPath()
    ctx.ellipse(0, 0, len * 0.5, wid * 0.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.globalAlpha = 1
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  cache.set(key, tex)
  return tex
}

/**
 * Generates an Alpha-Cutout Drooping Willow Spray texture
 * (organic hanging painterly leaf twigs — replaces straight geometric ribbons).
 */
export function getWillowSprayTexture(): THREE.CanvasTexture {
  const key = 'willow-spray'
  const hit = cache.get(key)
  if (hit) return hit

  const w = 256
  const h = 384
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, w, h)

  let s = 8821
  const rand = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  const leafColors = ['#3d5c4a', '#546a52', '#677858', '#7d8761', '#959c6c']
  const strands = 9
  for (let st = 0; st < strands; st++) {
    const startX = 48 + (st / (strands - 1)) * 160 + (rand() - 0.5) * 12
    const sway = (rand() - 0.5) * 28
    const len = 240 + rand() * 120

    // Slender drooping twig
    ctx.strokeStyle = '#4c6348'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(startX, 14)
    ctx.quadraticCurveTo(startX + sway * 0.6, len * 0.5, startX + sway, 14 + len)
    ctx.stroke()

    // Irregular short Impressionist leaf dabs along the curved twig
    const leaves = 26
    for (let l = 0; l < leaves; l++) {
      const t = l / leaves
      const cx = startX + sway * t * t + (rand() - 0.5) * 10
      const cy = 18 + t * len
      const side = l % 2 === 0 ? 1 : -1

      ctx.save()
      ctx.translate(cx + side * (4 + rand() * 5), cy)
      ctx.rotate(side * (0.25 + rand() * 0.45))
      ctx.fillStyle = leafColors[Math.floor(rand() * leafColors.length)]
      ctx.globalAlpha = 0.92
      ctx.beginPath()
      ctx.ellipse(0, 0, 4.5 + rand() * 3.5, 11 + rand() * 7, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  ctx.globalAlpha = 1
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  cache.set(key, tex)
  return tex
}
