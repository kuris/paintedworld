import type { PaintingWorldConfig } from '../engine/types'
import type { DiagnosisIssue } from './types'

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v))
}

export interface RefinementOutcome {
  nextWorld: PaintingWorldConfig
  changedParams: string[]
  reason: string
}

/**
 * Applies targeted, bounded parameter refinements based on the highest-impact
 * fixable diagnosis issue (never randomizes parameters).
 */
export function proposeAndApplyRefinement(
  world: PaintingWorldConfig,
  issues: DiagnosisIssue[],
  iteration: number
): RefinementOutcome | null {
  const fixable = issues.filter((i) => i.fixable)
  if (fixable.length === 0) return null

  // Cycle through top fixable issues across iterations so we don't repeat identical edits
  const issue = fixable[iteration % fixable.length]

  const next: PaintingWorldConfig = {
    ...world,
    palette: { ...world.palette },
    lighting: { ...world.lighting },
    rendering: { ...world.rendering, regions: { ...world.rendering.regions } },
    classicView: { ...world.classicView },
    sky: { ...world.sky },
  }
  const changedParams: string[] = []

  switch (issue.type) {
    case 'sky-ratio-too-high': {
      next.classicView.pitch = clamp(next.classicView.pitch - 0.04, -0.25, 0.25)
      next.classicView.y = clamp(next.classicView.y - 0.25, 1.5, 12.0)
      changedParams.push(`classicView.pitch=${next.classicView.pitch.toFixed(2)}`, `classicView.y=${next.classicView.y.toFixed(2)}`)
      break
    }
    case 'vegetation-density-low': {
      next.grassCount = clamp(Math.round(next.grassCount + 1200), 2500, 12000)
      next.rendering.intensity = clamp(next.rendering.intensity + 0.05, 0.4, 1.0)
      changedParams.push(`grassCount=${next.grassCount}`, `rendering.intensity=${next.rendering.intensity.toFixed(2)}`)
      break
    }
    case 'lighting-too-dark': {
      next.lighting.ambientIntensity = clamp(next.lighting.ambientIntensity + 0.14, 0.5, 1.8)
      next.lighting.moonIntensity = clamp(next.lighting.moonIntensity + 0.14, 0.6, 2.2)
      changedParams.push(`lighting.ambientIntensity=${next.lighting.ambientIntensity.toFixed(2)}`)
      break
    }
    case 'lighting-too-bright': {
      next.lighting.ambientIntensity = clamp(next.lighting.ambientIntensity - 0.14, 0.5, 1.8)
      next.lighting.fogDensity = clamp(next.lighting.fogDensity + 0.0012, 0.003, 0.015)
      changedParams.push(`lighting.ambientIntensity=${next.lighting.ambientIntensity.toFixed(2)}`, `lighting.fogDensity=${next.lighting.fogDensity.toFixed(4)}`)
      break
    }
    case 'color-warmth-mismatch': {
      next.rendering.saturation = clamp(next.rendering.saturation + 0.06, 0.8, 1.35)
      next.lighting.fogDensity = clamp(next.lighting.fogDensity * 0.92, 0.003, 0.015)
      changedParams.push(`rendering.saturation=${next.rendering.saturation.toFixed(2)}`)
      break
    }
    case 'painterly-texture-weak': {
      next.rendering.intensity = clamp(next.rendering.intensity + 0.07, 0.4, 1.0)
      next.rendering.impastoDepth = clamp(next.rendering.impastoDepth + 0.08, 0.3, 1.0)
      changedParams.push(`rendering.intensity=${next.rendering.intensity.toFixed(2)}`)
      break
    }
    default:
      return null
  }

  return {
    nextWorld: next,
    changedParams,
    reason: `${issue.type}: ${issue.recommendedAction}`,
  }
}
