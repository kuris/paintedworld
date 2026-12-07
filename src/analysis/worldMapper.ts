import type { PaintingWorldConfig } from '../engine/types'
import type { ArtworkAnalysisResult } from './types'

/**
 * Translates structured ArtworkAnalysisResult rules directly into
 * 3D world generation parameters (density, sky ratio, rendering preset, camera).
 */
export function applyAnalysisToWorld(
  world: PaintingWorldConfig,
  analysis: ArtworkAnalysisResult
): PaintingWorldConfig {
  const next: PaintingWorldConfig = {
    ...world,
    analysis,
    palette: { ...world.palette },
    rendering: { ...world.rendering, regions: { ...world.rendering.regions } },
    sky: { ...world.sky },
    classicView: { ...world.classicView },
  }

  // 1. Style profile -> Rendering preset & brush behavior
  if (analysis.styleProfile.texture === 'heavy-impasto') {
    next.rendering.preset = 'impasto'
    next.rendering.impastoDepth = 0.85
  } else if (analysis.styleProfile.texture === 'light-impasto') {
    next.rendering.preset = 'impasto'
    next.rendering.impastoDepth = 0.65
  } else if (analysis.styleProfile.texture === 'matte-gouache') {
    next.rendering.preset = 'storybook'
  }

  // 2. Density profile -> Vegetation & open space rules
  const vegMult =
    analysis.densityProfile.vegetation === 'high'
      ? 1.25
      : analysis.densityProfile.vegetation === 'low'
        ? 0.65
        : 1.0
  next.grassCount = Math.round(Math.min(12000, Math.max(3000, world.grassCount * vegMult)))

  // 3. Composition skyRatio -> Camera pitch & sky style
  if (analysis.strategy === 'GardenStrategy') {
    next.sky.style = 'impressionist-day'
    if (analysis.composition.skyRatio < 0.2) {
      next.classicView.pitch = Math.min(next.classicView.pitch, -0.02)
    }
  } else if (analysis.strategy === 'VillageStrategy') {
    next.sky.style = 'painterly-swirling'
  }

  return next
}
