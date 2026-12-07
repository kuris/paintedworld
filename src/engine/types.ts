import type { ArtworkAnalysisResult } from '../analysis/types'

export type CameraMode = 'third' | 'first' | 'scenic'
export type RenderStyle = 'classic' | 'storybook' | 'oil' | 'impasto'
export type QualityPreset = 'low' | 'medium' | 'high' | 'ultra'

/** Extensible style interface for future painterly mediums (not yet implemented in renderer). */
export type FutureRenderStyle =
  | 'watercolor'
  | 'pastel'
  | 'pencil'
  | 'vector'
  | 'papercraft'
  | 'ink'
  | 'pointillism'

export interface RegionRenderingSetting {
  intensity: number
}

export interface RenderingConfig {
  preset: RenderStyle
  intensity: number
  quality: QualityPreset
  brushSize: number
  brushDirection: number
  brushDensity: number
  paintRoughness: number
  impastoDepth: number
  canvasTexture: number
  colorMixing: number
  silhouetteSoftness: number
  shadowTint: string
  bloomStrength: number
  saturation: number
  brightness: number
  contrast: number
  noiseStrength: number
  regions: {
    sky: RegionRenderingSetting
    terrain: RegionRenderingSetting
    buildings: RegionRenderingSetting
    trees: RegionRenderingSetting
    flora: RegionRenderingSetting
    water: RegionRenderingSetting
    character: RegionRenderingSetting
    other: RegionRenderingSetting
  }
}

export interface WorldPalette {
  skyDeep: string
  skyMid: string
  skySwirl: string
  starGold: string
  moonGold: string
  hillDark: string
  hillMid: string
  hillLight: string
  pathEarth: string
  cypressDark: string
  cypressMid: string
  oliveLeaf: string
  cottageWall: string
  cottageRoof: string
  windowWarm: string
  churchWall: string
  churchRoof: string
  fogColor: string
  waterSurface?: string
  waterDeep?: string
  bridgeGreen?: string
}

export interface BuildingSpec {
  id: string
  kind: 'cottage' | 'church' | 'bench' | 'lantern' | 'bridge'
  x: number
  z: number
  rotationY: number
  scale?: number
  wallColor?: string
  roofColor?: string
  collisionRadius: number
}

export interface CypressSpec {
  x: number
  z: number
  height: number
  radius: number
  leanX?: number
  leanZ?: number
  hero?: boolean
}

export interface OliveTreeSpec {
  x: number
  z: number
  scale: number
}

export interface WillowSpec {
  x: number
  z: number
  height: number
  radius: number
}

export interface BushSpec {
  x: number
  z: number
  scale: number
  color?: string
}

export interface WaterLilySpec {
  x: number
  z: number
  scale: number
  flowerColor?: string
}

export interface TerrainFeature {
  type: 'hill' | 'ridge' | 'basin'
  x?: number
  z: number
  amp: number
  spread: number
  waveAmp?: number
  waveFreq?: number
}

export interface TerrainSpec {
  size: number
  segments: number
  heightAt: (x: number, z: number) => number
  pathPoints: Array<[number, number]>
  pathWidth: number
  water?: {
    enabled: boolean
    level: number
    centerX: number
    centerZ: number
    radiusX: number
    radiusZ: number
  }
}

export interface InteractionSpot {
  id: string
  kind: 'bench' | 'story' | 'church' | 'viewpoint'
  title: string
  subtitle: string
  body: string
  x: number
  z: number
  radius: number
  lookAt?: [number, number, number]
  seatPos?: [number, number, number]
  seatYaw?: number
}

export interface CircleCollider {
  id: string
  x: number
  z: number
  radius: number
}

export interface CharacterConfig {
  playerModel: string
  cloakColor: string
  cloakAccent: string
  scarfColor: string
  hatColor: string
  hasLantern: boolean
  scale: number
}

export interface PaintingWorldConfig {
  schemaVersion: string
  id: string
  title: string
  artist: string
  year: string
  seed: number
  originalImageUrl: string
  thumbnailImageUrl: string
  description: string
  analysis?: ArtworkAnalysisResult
  palette: WorldPalette
  rendering: RenderingConfig
  terrain: TerrainSpec
  sky: {
    style: 'painterly-swirling' | 'impressionist-day'
    swirlSpeed: number
    moonPosition: [number, number, number]
    starCount: number
    cloudCount: number
  }
  lighting: {
    ambientColor: string
    ambientIntensity: number
    hemiSky: string
    hemiGround: string
    hemiIntensity: number
    moonColor: string
    moonIntensity: number
    fogDensity: number
  }
  weather: {
    windSpeed: number
    fireflyCount: number
    moteCount: number
    mistCount: number
    butterflyCount: number
  }
  buildings: BuildingSpec[]
  cypresses: CypressSpec[]
  oliveTrees: OliveTreeSpec[]
  willows: WillowSpec[]
  bushes: BushSpec[]
  waterLilies: WaterLilySpec[]
  grassCount: number
  character: CharacterConfig
  audio: {
    musicUrl: string
    windUrl: string
    footstepUrl: string
    ambienceUrl: string
    chimeUrl: string
    musicVolume: number
    sfxVolume: number
  }
  interactions: InteractionSpot[]
  player: {
    defaultCamera: CameraMode
    walkSpeed: number
    runSpeed: number
  }
  initialPlayer: {
    x: number
    z: number
    yaw: number
  }
  classicView: {
    x: number
    y: number
    z: number
    yaw: number
    pitch: number
  }
}
