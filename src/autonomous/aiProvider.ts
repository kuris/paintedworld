import type { ArtworkAnalysisResult } from '../analysis/types'

/**
 * Optional External Multimodal AI Provider interface.
 * Disabled by default; API keys are never embedded in browser code.
 */
export interface ExternalAiProvider {
  name: string
  analyzeArtwork?: (imageDataUrl: string) => Promise<Partial<ArtworkAnalysisResult>>
}

export interface AiUsageTracker {
  enabled: boolean
  calls: number
  estimatedCostUsd: number
}

export function createAiUsageTracker(enabled = false): AiUsageTracker {
  return { enabled, calls: 0, estimatedCostUsd: 0 }
}
