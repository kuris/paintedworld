import { OBJECT_LIBRARY } from '../library/registry'
import type { ArtworkAnalysisResult, ReasoningResult } from './types'

/**
 * Reasoning stage: interprets Perception (ArtworkAnalysisResult) to determine
 * required generators, rendering style, architectural/natural priorities, and capability gaps.
 */
export function reasonAboutArtwork(analysis: ArtworkAnalysisResult): ReasoningResult {
  const rationale: string[] = []
  const requiredGenerators: string[] = ['terrain', 'sky']
  const capabilityGaps: string[] = []

  const isGarden = analysis.strategy === 'GardenStrategy'
  const isVillage = analysis.strategy === 'VillageStrategy'
  const isSeascape = analysis.strategy === 'SeascapeStrategy'
  const isInterior = analysis.strategy === 'InteriorStrategy'

  if (isGarden) {
    requiredGenerators.push('willow', 'pond', 'bridge', 'water-lilies', 'flowers')
    rationale.push('수면·식생 비중이 높아 GardenStrategy와 정원 생성기를 우선 선택했습니다.')
  } else if (isVillage) {
    requiredGenerators.push('cottage', 'church', 'cypress', 'olive', 'lantern')
    rationale.push('건축물과 언덕 구도가 중심이므로 VillageStrategy를 선택했습니다.')
  } else if (isSeascape) {
    requiredGenerators.push('water', 'rocks')
    capabilityGaps.push('ocean-wave-generator (고파도 해안 생성기 미등록)')
    rationale.push('바다·해안 공간으로 판단되었으나 전용 파도 생성기가 부족합니다.')
  } else if (isInterior) {
    capabilityGaps.push('interior-room-generator (실내 가구/벽체 생성기 미등록)')
    rationale.push('실내 공간으로 판단되었으나 전용 실내 생성기가 아직 등록되지 않았습니다.')
  } else {
    requiredGenerators.push('oak', 'shrub', 'flowers')
    rationale.push(`${analysis.strategy} 기반으로 일반 자연환경 생성기를 조합합니다.`)
  }

  if (analysis.composition.skyRatio < 0.2) {
    rationale.push(
      `하늘 비중(${Math.round(analysis.composition.skyRatio * 100)}%)이 낮아 원거리 수목 배경으로 지평선을 감쌉니다.`
    )
  }

  // Check library coverage for primary motifs
  const libKinds = new Set(OBJECT_LIBRARY.map((o) => o.kind))
  for (const m of analysis.motifs.primary) {
    if (m.includes('boat') || m.includes('ship')) {
      capabilityGaps.push(`boat-mesh (${m} 전용 선박 생성기 미등록)`)
    } else if (m.includes('person') || m.includes('figure')) {
      capabilityGaps.push(`npc-crowd (${m} 다수 인물 생성기 미등록)`)
    } else if (m.includes('windmill') && !libKinds.has('windmill')) {
      capabilityGaps.push(`windmill-mesh (${m} 풍차 생성기 미등록)`)
    }
  }

  const recommendedRenderStyle =
    analysis.styleProfile.texture === 'matte-gouache'
      ? 'storybook'
      : analysis.styleProfile.texture === 'heavy-impasto' || analysis.styleProfile.texture === 'light-impasto'
        ? 'impasto'
        : 'oil'

  return {
    artworkId: analysis.artworkId,
    primaryElements: analysis.motifs.primary.length > 0 ? analysis.motifs.primary : ['terrain', 'sky'],
    requiredElements: requiredGenerators,
    optionalElements: analysis.motifs.secondary,
    spaceType: analysis.spaceType,
    recommendedStrategy: analysis.strategy,
    requiredGenerators,
    recommendedMaterial: isGarden ? 'hybrid-alpha' : 'impasto',
    recommendedRenderStyle,
    estimatedDifficulty: capabilityGaps.length > 0 ? 'high' : isGarden ? 'medium' : 'low',
    capabilityGaps,
    rationale,
  }
}
