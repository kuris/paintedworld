export interface EvaluationWeights {
  composition: number
  focalObjects: number
  painterlyStyle: number
  colorSimilarity: number
  objectDensity: number
  silhouette: number
  lightingMood: number
}

export interface EvaluationScores {
  composition: number
  focalObjects: number
  painterlyStyle: number
  colorSimilarity: number
  objectDensity: number
  silhouette: number
  lightingMood: number
  totalSimilarity: number
  quality3d: number
  confidence: number
  weights: EvaluationWeights
}

export interface ImageStats {
  avgBright: number
  warmRatio: number
  skyBright: number
  edgeDensity: number
  detailDensity: number
}

export interface DiagnosisIssue {
  id: string
  type:
    | 'sky-ratio-too-high'
    | 'vegetation-density-low'
    | 'color-warmth-mismatch'
    | 'lighting-too-dark'
    | 'lighting-too-bright'
    | 'painterly-texture-weak'
    | 'water-reflection-weak'
    | 'capability-gap'
  region: string
  currentState: string
  targetState: string
  scoreImpact: number
  confidence: number
  fixable: boolean
  recommendedAction: string
  expectedPerfImpact: 'none' | 'low' | 'medium'
}

export interface IterationRecord {
  iteration: number
  timestamp: string
  prevScore: number
  newScore: number
  scores: EvaluationScores
  changedParams: string[]
  reason: string
  referenceImage: string
  fps: number
  confidence: number
  status: 'baseline' | 'accepted' | 'rolled-back'
  durationMs: number
}

export type TerminationReason =
  | 'running'
  | 'paused'
  | 'target-reached'
  | 'max-iterations'
  | 'stalled'
  | 'perf-violation'
  | 'user-aborted'
  | 'capability-gap'

export interface AutonomousConfig {
  targetScore: number
  maxIterations: number
  minImprovement: number
  maxStallCount: number
  minFps: number
  externalAiEnabled: boolean
}

export const DEFAULT_AUTONOMOUS_CONFIG: AutonomousConfig = {
  targetScore: 85,
  maxIterations: 10,
  minImprovement: 1.0,
  maxStallCount: 3,
  minFps: 45,
  externalAiEnabled: false,
}
