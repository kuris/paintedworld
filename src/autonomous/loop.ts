import type { ArtworkAnalysisResult, ReasoningResult } from '../analysis/types'
import type { PaintingWorldConfig } from '../engine/types'
import { diagnoseWorld } from './diagnoser'
import { evaluateImagePair, type PixelBuffer, type QualityTelemetryInput } from './evaluator'
import { proposeAndApplyRefinement } from './refiner'
import type {
  AutonomousConfig,
  DiagnosisIssue,
  IterationRecord,
  TerminationReason,
} from './types'

export interface RefinementSessionState {
  bestWorld: PaintingWorldConfig
  bestScore: number
  currentWorld: PaintingWorldConfig
  history: IterationRecord[]
  issues: DiagnosisIssue[]
  stallCount: number
  termination: TerminationReason
}

/**
 * Pure closed-loop refinement step evaluator & rollback manager.
 * Can run in browser (with live WebGL capture) or headless unit tests.
 */
export function evaluateAndAdvanceLoop(
  state: RefinementSessionState,
  originalBuf: PixelBuffer,
  renderedBuf: PixelBuffer,
  referenceImage: string,
  telemetry: QualityTelemetryInput,
  config: AutonomousConfig,
  changedParams: string[],
  reason: string,
  durationMs: number,
  analysis?: ArtworkAnalysisResult,
  reasoning?: ReasoningResult
): RefinementSessionState {
  const iterNum = state.history.length
  const { scores, origStats, renStats } = evaluateImagePair(originalBuf, renderedBuf, telemetry, analysis)
  const issues = diagnoseWorld(scores, origStats, renStats, analysis, reasoning)

  const prevScore = state.bestScore
  const valid3d = scores.quality3d >= 60 && telemetry.fps >= config.minFps

  let status: IterationRecord['status'] = 'accepted'
  let bestWorld = state.bestWorld
  let bestScore = state.bestScore
  let currentWorld = state.currentWorld
  let stallCount = state.stallCount

  if (iterNum === 0) {
    status = 'baseline'
    bestScore = scores.totalSimilarity
    bestWorld = state.currentWorld
  } else if (valid3d && scores.totalSimilarity >= state.bestScore + config.minImprovement) {
    status = 'accepted'
    bestScore = scores.totalSimilarity
    bestWorld = state.currentWorld
    stallCount = 0
  } else {
    // Auto-rollback to previous best world
    status = 'rolled-back'
    currentWorld = state.bestWorld
    stallCount += 1
  }

  const record: IterationRecord = {
    iteration: iterNum,
    timestamp: new Date().toISOString(),
    prevScore,
    newScore: scores.totalSimilarity,
    scores,
    changedParams,
    reason,
    referenceImage,
    fps: telemetry.fps,
    confidence: scores.confidence,
    status,
    durationMs,
  }

  let termination: TerminationReason = 'running'
  if (bestScore >= config.targetScore) {
    termination = 'target-reached'
  } else if (iterNum >= config.maxIterations) {
    termination = 'max-iterations'
  } else if (stallCount >= config.maxStallCount) {
    termination = 'stalled'
  } else if (!valid3d && iterNum > 0 && telemetry.fps < config.minFps) {
    termination = 'perf-violation'
  }

  return {
    bestWorld,
    bestScore,
    currentWorld,
    history: [...state.history, record],
    issues,
    stallCount,
    termination,
  }
}

export function prepareNextIterationWorld(
  state: RefinementSessionState
): { nextWorld: PaintingWorldConfig; changedParams: string[]; reason: string } | null {
  return proposeAndApplyRefinement(state.bestWorld, state.issues, state.history.length)
}
