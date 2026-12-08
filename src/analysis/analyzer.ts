import type { ArtworkAnalysisResult, GenerationStrategy, ImageRegionAnalysis, SpaceType } from './types'

const analysisCache = new Map<string, ArtworkAnalysisResult>()

export function clearAnalysisCache(): void {
  analysisCache.clear()
}

export function computePixelHash(data: Uint8ClampedArray): string {
  let h = 2166136261
  for (let i = 0; i < data.length; i += 16) {
    h ^= data[i]
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

export interface AnalysisHints {
  id: string
  title: string
  artist: string
  year: number
  keywords?: string[]
  spaceTypeHint?: SpaceType
  motifsHint?: string[]
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
  )
}

export function recommendStrategy(spaceType: SpaceType): GenerationStrategy {
  switch (spaceType) {
    case 'garden-pond':
    case 'park':
    case 'forest-path':
      return 'GardenStrategy'
    case 'interior':
    case 'bedroom':
      return 'InteriorStrategy'
    case 'seascape':
    case 'harbor':
      return 'SeascapeStrategy'
    case 'mountain-sky':
      return 'MountainStrategy'
    case 'cafe-street':
      return 'StreetStrategy'
    case 'village-hill':
    default:
      return 'VillageStrategy'
  }
}

/**
 * Dynamically analyzes a local artwork image on an offscreen canvas
 * to extract color, composition, brush energy, sky/water ratios, and space strategy.
 */
export async function analyzeArtworkImage(
  imageUrl: string,
  hints: AnalysisHints
): Promise<ArtworkAnalysisResult> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'

    img.onload = () => {
      const w = 96
      const h = 96
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, w, h)
      const data = ctx.getImageData(0, 0, w, h).data
      const imageHash = `${hints.id}:${computePixelHash(data)}`
      const cached = analysisCache.get(imageHash)
      if (cached) {
        resolve(cached)
        return
      }

      let warmCount = 0
      let coolCount = 0
      let sumBright = 0
      let sumSat = 0
      let upperBlueSky = 0
      let lowerWater = 0
      let edgeEnergy = 0
      const buckets: Record<string, { r: number; g: number; b: number; count: number }> = {}

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]

          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const bright = (r * 0.299 + g * 0.587 + b * 0.114) / 255
          const sat = max === 0 ? 0 : (max - min) / max
          sumBright += bright
          sumSat += sat

          if (r > b + 12) warmCount++
          else coolCount++

          // Estimate sky in top 30% (high brightness or strong blue dominance)
          if (y < h * 0.3 && ((b > r + 15 && b > g) || bright > 0.72)) {
            upperBlueSky++
          }
          // Estimate water/pond reflections in lower 50% (cool teal/blue/olive shimmer)
          if (y > h * 0.45 && b >= r * 0.9 && g >= r * 0.85) {
            lowerWater++
          }

          if (x < w - 1 && y < h - 1) {
            const ir = (y * w + (x + 1)) * 4
            const id = ((y + 1) * w + x) * 4
            edgeEnergy +=
              (Math.abs(r - data[ir]) + Math.abs(g - data[ir + 1]) + Math.abs(b - data[ir + 2])) /
                765 +
              (Math.abs(r - data[id]) + Math.abs(g - data[id + 1]) + Math.abs(b - data[id + 2])) /
                765
          }

          const qr = Math.round(r / 36) * 36
          const qg = Math.round(g / 36) * 36
          const qb = Math.round(b / 36) * 36
          const key = `${qr},${qg},${qb}`
          if (!buckets[key]) buckets[key] = { r: 0, g: 0, b: 0, count: 0 }
          buckets[key].r += r
          buckets[key].g += g
          buckets[key].b += b
          buckets[key].count++
        }
      }

      const total = w * h
      const sorted = Object.values(buckets)
        .sort((a, b) => b.count - a.count)
        .map((c) => rgbToHex(c.r / c.count, c.g / c.count, c.b / c.count))

      const avgBright = Number((sumBright / total).toFixed(2))
      const avgSat = Number((sumSat / total).toFixed(2))
      const avgEdge = edgeEnergy / total
      const skyRatio = Number(Math.min(0.65, (upperBlueSky / (total * 0.3)) * 0.45).toFixed(2))
      const waterRatio = Number(Math.min(0.6, (lowerWater / (total * 0.55)) * 0.45).toFixed(2))
      const groundRatio = Number(Math.max(0.15, 1 - skyRatio - waterRatio).toFixed(2))

      const spaceType: SpaceType =
        hints.spaceTypeHint ?? (waterRatio > 0.24 ? 'garden-pond' : 'village-hill')
      const strategy = recommendStrategy(spaceType)

      // Regional segmentation analysis across 5 semantic canvas zones
      const regionDefs: Array<{
        id: ImageRegionAnalysis['id']
        label: string
        bounds: { x: number; y: number; w: number; h: number }
        depth: ImageRegionAnalysis['depthEstimate']
        imp: number
      }> = [
        { id: 'sky-upper', label: '상단 하늘/수관', bounds: { x: 0, y: 0, w: 1, h: 0.3 }, depth: 'far', imp: 0.9 },
        { id: 'midground-center', label: '중경 핵심 영역', bounds: { x: 0.2, y: 0.28, w: 0.6, h: 0.35 }, depth: 'mid', imp: 1.0 },
        { id: 'foliage-sides', label: '좌우 프레임 식생', bounds: { x: 0, y: 0.15, w: 0.25, h: 0.65 }, depth: 'near', imp: 0.78 },
        { id: 'water-lower', label: '하단 수면/반사', bounds: { x: 0.1, y: 0.52, w: 0.8, h: 0.3 }, depth: 'mid', imp: 0.85 },
        { id: 'foreground-lower', label: '전경 지면/꽃', bounds: { x: 0, y: 0.78, w: 1, h: 0.22 }, depth: 'near', imp: 0.82 },
      ]

      const regions: ImageRegionAnalysis[] = regionDefs.map((rd) => {
        let rr = 0, rg = 0, rb = 0, rCnt = 0, rEdge = 0, rBright = 0
        const x0 = Math.floor(rd.bounds.x * w)
        const y0 = Math.floor(rd.bounds.y * h)
        const x1 = Math.min(w - 1, Math.floor((rd.bounds.x + rd.bounds.w) * w))
        const y1 = Math.min(h - 1, Math.floor((rd.bounds.y + rd.bounds.h) * h))
        for (let yy = y0; yy < y1; yy++) {
          for (let xx = x0; xx < x1; xx++) {
            const idx = (yy * w + xx) * 4
            const pr = data[idx], pg = data[idx + 1], pb = data[idx + 2]
            rr += pr; rg += pg; rb += pb
            rBright += (pr * 0.299 + pg * 0.587 + pb * 0.114) / 255
            const idxR = (yy * w + Math.min(w - 1, xx + 1)) * 4
            rEdge += (Math.abs(pr - data[idxR]) + Math.abs(pg - data[idxR + 1]) + Math.abs(pb - data[idxR + 2])) / 765
            rCnt++
          }
        }
        const n = Math.max(1, rCnt)
        const regEdge = rEdge / n
        return {
          id: rd.id,
          label: rd.label,
          bounds: rd.bounds,
          dominantColor: rgbToHex(rr / n, rg / n, rb / n),
          avgBrightness: Number((rBright / n).toFixed(2)),
          density: regEdge > 0.14 ? 'high' : regEdge > 0.08 ? 'medium' : 'low',
          orientation: rd.id === 'water-lower' ? 'horizontal' : rd.id === 'foliage-sides' ? 'vertical' : 'mixed',
          depthEstimate: rd.depth,
          importance: rd.imp,
          confidence: Number(Math.min(0.95, 0.65 + regEdge * 1.4).toFixed(2)),
        }
      })

      const result: ArtworkAnalysisResult = {
        artworkId: hints.id,
        imageHash,
        regions,
        metadata: {
          title: hints.title,
          artist: hints.artist,
          year: hints.year,
          aspectRatio: Number((img.naturalWidth / Math.max(1, img.naturalHeight)).toFixed(2)),
          keywords: hints.keywords ?? [spaceType, hints.artist],
        },
        colorProfile: {
          primaryPalette: sorted.slice(0, 4),
          secondaryPalette: sorted.slice(4, 8),
          warmRatio: Number((warmCount / total).toFixed(2)),
          coolRatio: Number((coolCount / total).toFixed(2)),
          avgBrightness: avgBright,
          avgSaturation: avgSat,
          contrastStrength: avgEdge > 0.19 ? 'high' : avgEdge > 0.11 ? 'medium' : 'low',
          shadowTone: sorted[sorted.length - 1] ?? '#1b2e63',
          accentColor: sorted[2] ?? '#ffe36e',
        },
        styleProfile: {
          brushStroke: avgEdge > 0.16 ? 'bold-directional' : 'short-soft',
          texture: avgEdge > 0.16 ? 'heavy-impasto' : 'light-impasto',
          contrast: avgEdge > 0.18 ? 'high' : 'low-medium',
          colorMixing: avgEdge > 0.16 ? 'vivid-contrast' : 'subtle',
          edgeContour: 'soft',
        },
        composition: {
          horizon: skyRatio < 0.2 ? 'high' : 'mid',
          skyRatio,
          groundRatio,
          waterRatio,
          symmetry: 'asymmetric',
          focalObjects: hints.motifsHint ?? ['focal-landmark'],
          layering: ['foreground flora', 'midground landmark', 'background canopy'],
          viewElevation: skyRatio < 0.2 ? 'eye-level' : 'overlook',
        },
        spaceType,
        strategy,
        motifs: {
          primary: hints.motifsHint ?? [],
          secondary: ['path', 'flowers', 'foliage'],
        },
        densityProfile: {
          vegetation: spaceType === 'garden-pond' ? 'high' : 'medium',
          architecture: spaceType === 'village-hill' ? 'high' : 'low',
          water: waterRatio > 0.2 ? 'high' : 'low',
          openSpace: spaceType === 'garden-pond' ? 'low' : 'medium',
        },
        depthProfile: {
          perspectiveDepth: 'moderate',
          layerCount: 4,
          cameraDistance: spaceType === 'garden-pond' ? 'medium' : 'far',
        },
      }
      analysisCache.set(imageHash, result)
      resolve(result)
    }

    img.onerror = () => {
      const spaceType = hints.spaceTypeHint ?? 'village-hill'
      resolve({
        artworkId: hints.id,
        metadata: {
          title: hints.title,
          artist: hints.artist,
          year: hints.year,
          aspectRatio: 1.25,
          keywords: hints.keywords ?? [],
        },
        colorProfile: {
          primaryPalette: ['#1d4b9c', '#4d8fe0', '#ffe57a', '#123b34'],
          secondaryPalette: ['#546a52', '#7d8761', '#9c9477', '#314a40'],
          warmRatio: 0.35,
          coolRatio: 0.65,
          avgBrightness: 0.45,
          avgSaturation: 0.55,
          contrastStrength: 'medium',
          shadowTone: '#1b2e63',
          accentColor: '#ffe57a',
        },
        styleProfile: {
          brushStroke: 'short-soft',
          texture: 'light-impasto',
          contrast: 'low-medium',
          colorMixing: 'subtle',
          edgeContour: 'soft',
        },
        composition: {
          horizon: 'mid',
          skyRatio: 0.25,
          groundRatio: 0.5,
          waterRatio: 0.25,
          symmetry: 'asymmetric',
          focalObjects: hints.motifsHint ?? [],
          layering: ['foreground', 'midground', 'background'],
          viewElevation: 'eye-level',
        },
        spaceType,
        strategy: recommendStrategy(spaceType),
        motifs: { primary: hints.motifsHint ?? [], secondary: [] },
        densityProfile: { vegetation: 'high', architecture: 'low', water: 'medium', openSpace: 'low' },
        depthProfile: { perspectiveDepth: 'moderate', layerCount: 4, cameraDistance: 'medium' },
      })
    }

    img.src = imageUrl
  })
}
