import type { ArtworkAnalysisResult } from '../analysis/types'
import type { EvaluationScores, EvaluationWeights, ImageStats } from './types'

export const DEFAULT_WEIGHTS: EvaluationWeights = {
  composition: 0.2,
  focalObjects: 0.2,
  painterlyStyle: 0.2,
  colorSimilarity: 0.15,
  objectDensity: 0.1,
  silhouette: 0.1,
  lightingMood: 0.05,
}

export function selectWeightsForAnalysis(analysis?: ArtworkAnalysisResult): EvaluationWeights {
  if (!analysis) return DEFAULT_WEIGHTS
  if (analysis.strategy === 'GardenStrategy') {
    return {
      composition: 0.2,
      focalObjects: 0.18,
      painterlyStyle: 0.2,
      colorSimilarity: 0.15,
      objectDensity: 0.14,
      silhouette: 0.08,
      lightingMood: 0.05,
    }
  }
  return DEFAULT_WEIGHTS
}

export interface PixelBuffer {
  width: number
  height: number
  data: Uint8ClampedArray
}

export function loadImageDataFromUrl(url: string, size = 64): Promise<PixelBuffer> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = size
      c.height = size
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, size, size)
      const imgData = ctx.getImageData(0, 0, size, size)
      resolve({ width: size, height: size, data: imgData.data })
    }
    img.onerror = () => reject(new Error(`Failed to load image for evaluation: ${url}`))
    img.src = url
  })
}

function computeStatsAndFeatures(buf: PixelBuffer) {
  const { width: w, height: h, data } = buf
  const hist = new Float32Array(64) // 4x4x4 RGB histogram
  const gridLuma = new Float32Array(16) // 4x4 spatial luminance
  const gridWarm = new Float32Array(16) // 4x4 spatial warmth
  const orientHist = new Float32Array(8) // 8-bin gradient orientation histogram
  const edgeMap = new Float32Array(w * h)

  let sumBright = 0
  let sumSqBright = 0
  let warmCount = 0
  let skyBright = 0
  let skyCnt = 0
  let edgeSum = 0
  let focalEdge = 0
  let focalCnt = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255

      sumBright += luma
      sumSqBright += luma * luma
      if (r > b + 8) warmCount++
      if (y < h * 0.28) {
        skyBright += luma
        skyCnt++
      }

      // 4x4x4 color histogram
      const bin = ((r >> 6) << 4) | ((g >> 6) << 2) | (b >> 6)
      hist[bin] += 1

      // 4x4 spatial cell
      const gx = Math.min(3, Math.floor((x / w) * 4))
      const gy = Math.min(3, Math.floor((y / h) * 4))
      const cell = gy * 4 + gx
      gridLuma[cell] += luma
      gridWarm[cell] += (r - b) / 255

      // Sobel-like gradient for edge & orientation
      if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
        const il = (y * w + (x - 1)) * 4
        const ir = (y * w + (x + 1)) * 4
        const it = ((y - 1) * w + x) * 4
        const ib = ((y + 1) * w + x) * 4
        const dx = (data[ir] + data[ir + 1] + data[ir + 2] - (data[il] + data[il + 1] + data[il + 2])) / 765
        const dy = (data[ib] + data[ib + 1] + data[ib + 2] - (data[it] + data[it + 1] + data[it + 2])) / 765
        const mag = Math.hypot(dx, dy)
        edgeMap[y * w + x] = mag
        edgeSum += mag

        if (mag > 0.04) {
          const ang = Math.atan2(dy, dx) + Math.PI // 0..2PI
          const oBin = Math.min(7, Math.floor((ang / (Math.PI * 2)) * 8))
          orientHist[oBin] += mag
        }

        if (x > w * 0.25 && x < w * 0.75 && y > h * 0.25 && y < h * 0.75) {
          focalEdge += mag
          focalCnt++
        }
      }
    }
  }

  const total = w * h
  for (let k = 0; k < 64; k++) hist[k] /= total
  const cellArea = total / 16
  for (let k = 0; k < 16; k++) {
    gridLuma[k] /= cellArea
    gridWarm[k] /= cellArea
  }
  const orientTotal = orientHist.reduce((a, b) => a + b, 0) || 1
  for (let k = 0; k < 8; k++) orientHist[k] /= orientTotal

  const avgBright = sumBright / total
  const variance = Math.max(0, sumSqBright / total - avgBright * avgBright)

  const stats: ImageStats = {
    avgBright,
    warmRatio: warmCount / total,
    skyBright: skyBright / Math.max(1, skyCnt),
    edgeDensity: edgeSum / total,
    detailDensity: focalEdge / Math.max(1, focalCnt),
  }

  return { hist, gridLuma, gridWarm, orientHist, edgeMap, variance, stats }
}

function cosineSim(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na > 0 && nb > 0 ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0
}

function histIntersection(a: Float32Array, b: Float32Array): number {
  let s = 0
  for (let i = 0; i < a.length; i++) s += Math.min(a[i], b[i])
  return s
}

export interface QualityTelemetryInput {
  fps: number
  colliderCount: number
  hasPath: boolean
  worldSize: number
}

/**
 * Evaluates perceptual, compositional, stylistic, and 3D exploration quality
 * between an original artwork and a rendered 3D reference view.
 */
export function evaluateImagePair(
  original: PixelBuffer,
  rendered: PixelBuffer,
  telemetry: QualityTelemetryInput,
  analysis?: ArtworkAnalysisResult
): {
  scores: EvaluationScores
  origStats: ImageStats
  renStats: ImageStats
} {
  const fOrig = computeStatsAndFeatures(original)
  const fRen = computeStatsAndFeatures(rendered)
  const weights = selectWeightsForAnalysis(analysis)

  // Guard against blank or completely degenerate renders
  const isDegenerate = fRen.variance < 0.0005

  // 1. Color Similarity (histogram intersection + warmth match)
  const colorRaw = histIntersection(fOrig.hist, fRen.hist)
  const warmMatch = 1 - Math.abs(fOrig.stats.warmRatio - fRen.stats.warmRatio)
  const colorSimilarity = isDegenerate ? 0 : Math.min(100, (colorRaw * 0.7 + warmMatch * 0.3) * 112)

  // 2. Composition (4x4 spatial luminance & warmth correlation)
  const lumaCos = cosineSim(fOrig.gridLuma, fRen.gridLuma)
  let gridDiff = 0
  for (let i = 0; i < 16; i++) gridDiff += Math.abs(fOrig.gridLuma[i] - fRen.gridLuma[i])
  const compRaw = Math.max(0, lumaCos * 0.65 + (1 - gridDiff / 16) * 0.35)
  const composition = isDegenerate ? 0 : Math.min(100, compRaw * 105)

  // 3. Painterly Style & Brush Orientation Histogram
  const orientCos = cosineSim(fOrig.orientHist, fRen.orientHist)
  const edgeRatio =
    1 - Math.min(1, Math.abs(fOrig.stats.edgeDensity - fRen.stats.edgeDensity) / Math.max(0.05, fOrig.stats.edgeDensity))
  const painterlyStyle = isDegenerate ? 0 : Math.min(100, (orientCos * 0.65 + edgeRatio * 0.35) * 106)

  // 4. Silhouette & Edge Map Correspondence
  const silhouetteCos = cosineSim(fOrig.edgeMap, fRen.edgeMap)
  const silhouette = isDegenerate ? 0 : Math.min(100, (silhouetteCos * 0.7 + edgeRatio * 0.3) * 110)

  // 5. Focal Objects Match (center 50% detail + warmth match)
  const focalRatio =
    1 - Math.min(1, Math.abs(fOrig.stats.detailDensity - fRen.stats.detailDensity) / Math.max(0.05, fOrig.stats.detailDensity))
  const focalObjects = isDegenerate ? 0 : Math.min(100, (focalRatio * 0.6 + silhouetteCos * 0.4) * 108)

  // 6. Object Density Match
  const objectDensity = isDegenerate ? 0 : Math.min(100, (edgeRatio * 0.55 + focalRatio * 0.45) * 106)

  // 7. Lighting & Mood
  const brightMatch = 1 - Math.abs(fOrig.stats.avgBright - fRen.stats.avgBright)
  const lightingMood = isDegenerate ? 0 : Math.min(100, (brightMatch * 0.6 + warmMatch * 0.4) * 105)

  const totalSimilarity = Number(
    (
      composition * weights.composition +
      focalObjects * weights.focalObjects +
      painterlyStyle * weights.painterlyStyle +
      colorSimilarity * weights.colorSimilarity +
      objectDensity * weights.objectDensity +
      silhouette * weights.silhouette +
      lightingMood * weights.lightingMood
    ).toFixed(1)
  )

  // Separate 3D Exploration Quality Score (0..100)
  let quality3d = 100
  if (telemetry.fps < 30) quality3d -= 35
  else if (telemetry.fps < 45) quality3d -= 15
  if (telemetry.colliderCount < 2) quality3d -= 25
  if (!telemetry.hasPath) quality3d -= 15
  if (telemetry.worldSize < 80) quality3d -= 20
  if (isDegenerate) quality3d = 0

  return {
    scores: {
      composition: Math.round(composition),
      focalObjects: Math.round(focalObjects),
      painterlyStyle: Math.round(painterlyStyle),
      colorSimilarity: Math.round(colorSimilarity),
      objectDensity: Math.round(objectDensity),
      silhouette: Math.round(silhouette),
      lightingMood: Math.round(lightingMood),
      totalSimilarity,
      quality3d: Math.max(0, Math.min(100, quality3d)),
      confidence: isDegenerate ? 0.1 : Number(Math.min(0.95, 0.65 + orientCos * 0.3).toFixed(2)),
      weights,
    },
    origStats: fOrig.stats,
    renStats: fRen.stats,
  }
}
