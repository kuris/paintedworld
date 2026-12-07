export type CameraMode = 'third' | 'first' | 'scenic'
export type RenderStyle = 'classic' | 'storybook' | 'oil' | 'impasto'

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
}

export interface BuildingSpec {
  id: string
  kind: 'cottage' | 'church' | 'bench' | 'lantern'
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

export interface PaintingWorldConfig {
  id: string
  title: string
  artist: string
  year: string
  originalImageUrl: string
  description: string
  palette: WorldPalette
  terrain: {
    size: number
    segments: number
    heightAt: (x: number, z: number) => number
    pathPoints: Array<[number, number]>
    pathWidth: number
  }
  sky: {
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
  }
  buildings: BuildingSpec[]
  cypresses: CypressSpec[]
  oliveTrees: OliveTreeSpec[]
  grassCount: number
  audio: {
    musicUrl: string
    windUrl: string
    footstepUrl: string
    ambienceUrl: string
    chimeUrl: string
  }
  interactions: InteractionSpot[]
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
