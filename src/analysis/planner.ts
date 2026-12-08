import type { PaintingWorldConfig } from '../engine/types'
import { createTerrainHeightFn } from '../engine/world-loader/worldLoader'
import type { ArtworkAnalysisResult, ReasoningResult, WorldGenerationPlan } from './types'

/**
 * Planning stage: converts Perception + Reasoning into a concrete WorldGenerationPlan.
 */
export function createWorldPlan(
  analysis: ArtworkAnalysisResult,
  reasoning: ReasoningResult
): WorldGenerationPlan {
  const isGarden = reasoning.recommendedStrategy === 'GardenStrategy'
  const hasWater = analysis.composition.waterRatio >= 0.18 || isGarden
  const vegDensity = analysis.densityProfile.vegetation

  return {
    worldId: analysis.artworkId,
    representationMode: isGarden ? 'hybrid-3d' : 'procedural-mesh',
    skyStyle:
      analysis.colorProfile.avgBrightness < 0.42 && analysis.colorProfile.coolRatio > 0.65
        ? 'painterly-swirling'
        : 'impressionist-day',
    paintStyle: analysis.styleProfile.brushStroke === 'bold-directional' ? 'van-gogh' : 'monet',
    hasWater,
    waterRatio: analysis.composition.waterRatio,
    skyRatio: analysis.composition.skyRatio,
    vegetationDensity: vegDensity,
    architectureDensity: analysis.densityProfile.architecture,
    grassCount: vegDensity === 'high' ? 8500 : vegDensity === 'medium' ? 6000 : 3500,
    expectedCostScore: vegDensity === 'high' ? 'medium' : 'low',
  }
}

/**
 * Generates a complete, explorable PaintingWorldConfig from an unseen artwork's
 * Perception + Reasoning + Plan using only shared generators and extracted palette.
 */
export function buildWorldFromPlan(
  analysis: ArtworkAnalysisResult,
  plan: WorldGenerationPlan,
  artworkDataUrl: string
): PaintingWorldConfig {
  const p = analysis.colorProfile.primaryPalette
  const s = analysis.colorProfile.secondaryPalette
  const skyDeep = p[0] ?? '#2a4d8f'
  const skyMid = p[1] ?? '#5a88bf'
  const skySwirl = p[2] ?? '#a6c7d9'
  const hillDark = s[0] ?? '#2b4d3e'
  const hillMid = s[1] ?? p[1] ?? '#487055'
  const hillLight = p[2] ?? '#759668'
  const accent = analysis.colorProfile.accentColor ?? '#ffe27a'
  const isNight = plan.skyStyle === 'painterly-swirling'

  const terrainSpec = {
    size: 150,
    segments: 120,
    pathWidth: 3.0,
    roll: { amp1: 0.9, freq1X: 0.05, freq1Z: 0.05, amp2: 0.55, freq2: 0.04 },
    features: plan.hasWater
      ? [
          { type: 'basin' as const, x: 0, z: -6, amp: 3.4, spread: 210 },
          { type: 'hill' as const, x: -26, z: -22, amp: 4.5, spread: 420 },
          { type: 'hill' as const, x: 28, z: -20, amp: 4.8, spread: 440 },
        ]
      : [
          { type: 'hill' as const, x: -26, z: 18, amp: 5.5, spread: 480 },
          { type: 'ridge' as const, z: -50, amp: 9.5, spread: 360, waveAmp: 0.22, waveFreq: 0.07 },
        ],
    water: plan.hasWater
      ? { enabled: true, level: -1.1, centerX: 0, centerZ: -6, radiusX: 16, radiusZ: 11.5 }
      : undefined,
    pathPoints: [
      [-14, 14] as [number, number],
      [-9, 2] as [number, number],
      [0, -6] as [number, number],
      [10, -8] as [number, number],
      [12, -18] as [number, number],
    ],
  }

  const buildings: PaintingWorldConfig['buildings'] = plan.hasWater
    ? [
        { id: 'bridge-1', kind: 'bridge', x: 0, z: -6, rotationY: 0.05, scale: 1.15, collisionRadius: 0 },
        { id: 'bench-1', kind: 'bench', x: -10, z: 9, rotationY: 0.5, scale: 1.0, collisionRadius: 1.1 },
      ]
    : [
        { id: 'cottage-1', kind: 'cottage', x: -6, z: -10, rotationY: 0.4, scale: 1.05, collisionRadius: 2.8 },
        { id: 'cottage-2', kind: 'cottage', x: 8, z: -12, rotationY: -0.35, scale: 1.0, collisionRadius: 2.8 },
        { id: 'bench-1', kind: 'bench', x: -12, z: 10, rotationY: 0.45, scale: 1.0, collisionRadius: 1.1 },
      ]

  const cypresses: PaintingWorldConfig['cypresses'] = isNight
    ? [
        { x: -24, z: 12, height: 13.5, radius: 1.6, hero: true },
        { x: 26, z: -16, height: 10.2, radius: 1.3 },
      ]
    : []

  const willows: PaintingWorldConfig['willows'] = plan.hasWater
    ? [
        { x: -15, z: -2, height: 9.8, radius: 3.5 },
        { x: 15, z: -2, height: 10.2, radius: 3.6 },
        { x: -6, z: -19, height: 10.5, radius: 3.7 },
        { x: 6, z: -19, height: 10.5, radius: 3.7 },
      ]
    : []

  return {
    schemaVersion: '1.0',
    id: analysis.artworkId,
    title: analysis.metadata.title,
    artist: analysis.metadata.artist,
    year: String(analysis.metadata.year),
    seed: Math.abs(analysis.metadata.year) || 1900,
    originalImageUrl: artworkDataUrl,
    thumbnailImageUrl: artworkDataUrl,
    description: `${analysis.metadata.artist} (${analysis.metadata.year}) 원작 기반 자율 생성 세계 (${analysis.strategy})`,
    analysis,
    palette: {
      skyDeep,
      skyMid,
      skySwirl,
      starGold: accent,
      moonGold: accent,
      hillDark,
      hillMid,
      hillLight,
      pathEarth: '#9c9076',
      cypressDark: hillDark,
      cypressMid: hillMid,
      oliveLeaf: hillLight,
      cottageWall: '#b8c0cf',
      cottageRoof: skyDeep,
      windowWarm: '#ffd56b',
      churchWall: '#c2cad9',
      churchRoof: skyDeep,
      fogColor: skyMid,
      waterSurface: skyMid,
      waterDeep: skyDeep,
      bridgeGreen: hillMid,
    },
    rendering: {
      preset: 'impasto',
      intensity: 0.78,
      quality: 'high',
      brushSize: 1.0,
      brushDirection: 0,
      brushDensity: 1.0,
      paintRoughness: 0.96,
      impastoDepth: 0.8,
      canvasTexture: 0.5,
      colorMixing: 0.7,
      silhouetteSoftness: 0.6,
      shadowTint: analysis.colorProfile.shadowTone,
      bloomStrength: isNight ? 0.65 : 0.35,
      saturation: 1.08,
      brightness: 1.0,
      contrast: 1.04,
      noiseStrength: 0.2,
      regions: {
        sky: { intensity: 0.8 },
        terrain: { intensity: 0.8 },
        buildings: { intensity: 0.8 },
        trees: { intensity: 0.85 },
        flora: { intensity: 0.75 },
        water: { intensity: 0.8 },
        character: { intensity: 0.75 },
        other: { intensity: 0.75 },
      },
    },
    terrain: {
      size: terrainSpec.size,
      segments: terrainSpec.segments,
      heightAt: createTerrainHeightFn(terrainSpec),
      pathPoints: terrainSpec.pathPoints,
      pathWidth: terrainSpec.pathWidth,
      water: terrainSpec.water,
    },
    sky: {
      style: plan.skyStyle,
      swirlSpeed: isNight ? 0.15 : 0.08,
      moonPosition: [36, 36, -64],
      starCount: isNight ? 320 : 0,
      cloudCount: 14,
    },
    lighting: {
      ambientColor: isNight ? '#688fd6' : '#b8d7f5',
      ambientIntensity: isNight ? 1.02 : 1.22,
      hemiSky: skyMid,
      hemiGround: hillDark,
      hemiIntensity: 1.0,
      moonColor: '#ffe8b5',
      moonIntensity: 1.38,
      fogDensity: isNight ? 0.0072 : 0.0052,
    },
    weather: {
      windSpeed: 0.9,
      fireflyCount: isNight ? 75 : 0,
      moteCount: 100,
      mistCount: 8,
      butterflyCount: isNight ? 0 : 28,
    },
    buildings,
    cypresses,
    oliveTrees: [
      { x: -20, z: 6, scale: 1.15 },
      { x: 20, z: 8, scale: 1.15 },
      { x: -18, z: -18, scale: 1.2 },
      { x: 18, z: -18, scale: 1.2 },
    ],
    willows,
    bushes: [
      { x: -9, z: 12, scale: 1.1 },
      { x: 9, z: 11, scale: 1.15 },
      { x: -16, z: 4, scale: 1.1 },
      { x: 16, z: 4, scale: 1.1 },
    ],
    waterLilies: [],
    grassCount: plan.grassCount,
    character: {
      playerModel: 'storybook-traveler',
      cloakColor: '#3f6ca1',
      cloakAccent: '#294973',
      scarfColor: '#edc05c',
      hatColor: '#2c4469',
      hasLantern: isNight,
      scale: 1.0,
    },
    audio: {
      musicUrl: '/assets/audio/village.ogg',
      windUrl: '/assets/audio/wind.ogg',
      footstepUrl: '/assets/audio/footsteps.ogg',
      ambienceUrl: '/assets/audio/night_ambience.ogg',
      chimeUrl: '/assets/audio/star_restore.ogg',
      musicVolume: 0.34,
      sfxVolume: 0.24,
    },
    interactions: [],
    player: { defaultCamera: 'third', walkSpeed: 4.6, runSpeed: 8.2 },
    initialPlayer: { x: -10, z: 11, yaw: -0.55 },
    classicView: {
      x: 0,
      y: plan.hasWater ? 2.4 : 5.5,
      z: plan.hasWater ? 12.2 : 18.0,
      yaw: 0,
      pitch: plan.skyRatio < 0.22 ? -0.02 : 0.1,
    },
  }
}
