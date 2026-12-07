export type SpaceType =
  | 'village-hill'
  | 'garden-pond'
  | 'interior'
  | 'cafe-street'
  | 'seascape'
  | 'mountain-sky'
  | 'park'
  | 'forest-path'
  | 'harbor'
  | 'bedroom'

export type GenerationStrategy =
  | 'VillageStrategy'
  | 'GardenStrategy'
  | 'InteriorStrategy'
  | 'SeascapeStrategy'
  | 'MountainStrategy'
  | 'StreetStrategy'
  | 'FantasyStorybookStrategy'

export type DensityLevel = 'low' | 'medium' | 'high'

export interface ArtworkAnalysisResult {
  artworkId: string
  metadata: {
    title: string
    artist: string
    year: number
    aspectRatio: number
    keywords: string[]
  }
  colorProfile: {
    primaryPalette: string[]
    secondaryPalette: string[]
    warmRatio: number
    coolRatio: number
    avgBrightness: number
    avgSaturation: number
    contrastStrength: 'low' | 'medium' | 'high'
    shadowTone: string
    accentColor: string
  }
  styleProfile: {
    brushStroke: 'bold-directional' | 'short-soft' | 'smooth' | 'fine-detailed'
    texture: 'heavy-impasto' | 'light-impasto' | 'matte-gouache' | 'watercolor-wash'
    contrast: 'low-medium' | 'medium' | 'high'
    colorMixing: 'subtle' | 'layered' | 'vivid-contrast'
    edgeContour: 'soft' | 'medium' | 'strong'
  }
  composition: {
    horizon: 'low' | 'mid' | 'high'
    skyRatio: number
    groundRatio: number
    waterRatio: number
    symmetry: 'symmetric' | 'asymmetric'
    focalObjects: string[]
    layering: string[]
    viewElevation: 'eye-level' | 'slightly-elevated' | 'overlook'
  }
  spaceType: SpaceType
  strategy: GenerationStrategy
  motifs: {
    primary: string[]
    secondary: string[]
  }
  densityProfile: {
    vegetation: DensityLevel
    architecture: DensityLevel
    water: DensityLevel
    openSpace: DensityLevel
  }
  depthProfile: {
    perspectiveDepth: 'flat' | 'moderate' | 'deep'
    layerCount: number
    cameraDistance: 'close' | 'medium' | 'far'
  }
}
