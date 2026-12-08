import type { ArtworkAnalysisResult, ReasoningResult } from '../analysis/types'
import type { DiagnosisIssue, EvaluationScores, ImageStats } from './types'

/**
 * Diagnoses structural, stylistic, compositional, or capability gaps
 * directly from evaluation sub-scores and image statistics.
 */
export function diagnoseWorld(
  scores: EvaluationScores,
  origStats: ImageStats,
  renStats: ImageStats,
  analysis?: ArtworkAnalysisResult,
  reasoning?: ReasoningResult
): DiagnosisIssue[] {
  const issues: DiagnosisIssue[] = []

  if (renStats.skyBright > origStats.skyBright + 0.12 && (analysis?.composition.skyRatio ?? 0.5) < 0.25) {
    issues.push({
      id: 'diag-sky-ratio',
      type: 'sky-ratio-too-high',
      region: 'sky-upper',
      currentState: `상단 밝기 ${renStats.skyBright.toFixed(2)}`,
      targetState: `원본 상단 ${origStats.skyBright.toFixed(2)} 이하`,
      scoreImpact: 12,
      confidence: 0.85,
      fixable: true,
      recommendedAction: '카메라 시선을 낮추고 배경 안개·수관 색상을 어둡고 차분하게 조정',
      expectedPerfImpact: 'none',
    })
  }

  if (renStats.edgeDensity < origStats.edgeDensity * 0.82 || scores.objectDensity < 76) {
    issues.push({
      id: 'diag-veg-density',
      type: 'vegetation-density-low',
      region: 'midground-center',
      currentState: `디테일 밀도 ${renStats.edgeDensity.toFixed(3)}`,
      targetState: `목표 밀도 ${origStats.edgeDensity.toFixed(3)}`,
      scoreImpact: 14,
      confidence: 0.82,
      fixable: true,
      recommendedAction: '식생(풀·꽃) 밀도 상향 및 임파스토 붓결 강도 강화',
      expectedPerfImpact: 'low',
    })
  }

  if (renStats.avgBright < origStats.avgBright - 0.08) {
    issues.push({
      id: 'diag-too-dark',
      type: 'lighting-too-dark',
      region: 'global',
      currentState: `평균 명도 ${renStats.avgBright.toFixed(2)}`,
      targetState: `원본 명도 ${origStats.avgBright.toFixed(2)}`,
      scoreImpact: 9,
      confidence: 0.88,
      fixable: true,
      recommendedAction: '환경광(ambient/hemisphere) 및 달/햇빛 조명 강도 상향',
      expectedPerfImpact: 'none',
    })
  } else if (renStats.avgBright > origStats.avgBright + 0.1) {
    issues.push({
      id: 'diag-too-bright',
      type: 'lighting-too-bright',
      region: 'global',
      currentState: `평균 명도 ${renStats.avgBright.toFixed(2)}`,
      targetState: `원본 명도 ${origStats.avgBright.toFixed(2)}`,
      scoreImpact: 9,
      confidence: 0.88,
      fixable: true,
      recommendedAction: '과도한 환경광 및 안개 밝기 하향 조정',
      expectedPerfImpact: 'none',
    })
  }

  if (Math.abs(origStats.warmRatio - renStats.warmRatio) > 0.12 || scores.colorSimilarity < 76) {
    issues.push({
      id: 'diag-color-warmth',
      type: 'color-warmth-mismatch',
      region: 'global',
      currentState: `따뜻한 색 비중 ${Math.round(renStats.warmRatio * 100)}%`,
      targetState: `원본 ${Math.round(origStats.warmRatio * 100)}%`,
      scoreImpact: 11,
      confidence: 0.8,
      fixable: true,
      recommendedAction: '원본 팔레트 기반으로 안개·조명 색온도 및 채도 보정',
      expectedPerfImpact: 'none',
    })
  }

  if (scores.painterlyStyle < 78) {
    issues.push({
      id: 'diag-painterly',
      type: 'painterly-texture-weak',
      region: 'global',
      currentState: `화풍 점수 ${scores.painterlyStyle}점`,
      targetState: '80점 이상',
      scoreImpact: 10,
      confidence: 0.78,
      fixable: true,
      recommendedAction: '회화 렌더링 강도(Impasto/Oil) 및 대비 조정',
      expectedPerfImpact: 'none',
    })
  }

  if (reasoning?.capabilityGaps.length) {
    for (const gap of reasoning.capabilityGaps) {
      issues.push({
        id: `diag-gap-${gap.slice(0, 12)}`,
        type: 'capability-gap',
        region: 'architecture',
        currentState: '라이브러리 미등록',
        targetState: gap,
        scoreImpact: 15,
        confidence: 0.9,
        fixable: false,
        recommendedAction: `신규 생성기 필요: ${gap}`,
        expectedPerfImpact: 'low',
      })
    }
  }

  return issues.sort((a, b) => b.scoreImpact - a.scoreImpact)
}
