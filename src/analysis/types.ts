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

export interface ImageRegionAnalysis {
  id: 'sky-upper' | 'midground-center' | 'water-lower' | 'foreground-lower' | 'foliage-sides'
  label: string
  bounds: { x: number; y: number; w: number; h: number } // normalized 0..1
  dominantColor: string
  avgBrightness: number
  density: DensityLevel
  orientation: 'horizontal' | 'vertical' | 'diagonal' | 'mixed'
  depthEstimate: 'near' | 'mid' | 'far'
  importance: number // 0..1
  confidence: number // 0..1
}

export interface ArtworkAnalysisResult {
  artworkId: string
  imageHash?: string
  regions?: ImageRegionAnalysis[]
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

export interface ReasoningResult {
  artworkId: string
  primaryElements: string[]
  requiredElements: string[]
  optionalElements: string[]
  spaceType: SpaceType
  recommendedStrategy: GenerationStrategy
  requiredGenerators: string[]
  recommendedMaterial: 'gouache' | 'impasto' | 'hybrid-alpha'
  recommendedRenderStyle: 'classic' | 'storybook' | 'oil' | 'impasto'
  estimatedDifficulty: 'low' | 'medium' | 'high'
  capabilityGaps: string[]
  rationale: string[]
}

export interface WorldGenerationPlan {
  worldId: string
  representationMode:
    | 'procedural-mesh'
    | 'textured-mesh'
    | 'painterly-billboard'
    | 'layered-vegetation'
    | 'artwork-texture'
    | 'hybrid-3d'
  skyStyle: 'painterly-swirling' | 'impressionist-day'
  paintStyle: 'van-gogh' | 'monet'
  hasWater: boolean
  waterRatio: number
  skyRatio: number
  vegetationDensity: DensityLevel
  architectureDensity: DensityLevel
  grassCount: number
  expectedCostScore: 'low' | 'medium' | 'high'
}
