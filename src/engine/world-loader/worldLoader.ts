/// <reference types="vite/client" />
import type { ArtworkAnalysisResult } from '../../analysis/types'
import type { PaintingWorldConfig, TerrainFeature } from '../types'

interface RawTerrainJson {
  size: number
  segments: number
  pathWidth: number
  roll?: { amp1: number; freq1X: number; freq1Z: number; amp2: number; freq2: number }
  features?: TerrainFeature[]
  pathPoints: Array<[number, number]>
  water?: {
    enabled: boolean
    level: number
    centerX: number
    centerZ: number
    radiusX: number
    radiusZ: number
  }
}

export function createTerrainHeightFn(raw: RawTerrainJson): (x: number, z: number) => number {
  const roll = raw.roll ?? { amp1: 1.0, freq1X: 0.05, freq1Z: 0.05, amp2: 0.5, freq2: 0.04 }
  const features = raw.features ?? []

  return (x: number, z: number) => {
    let y =
      roll.amp1 * Math.sin(x * roll.freq1X) * Math.cos(z * roll.freq1Z) +
      roll.amp2 * Math.cos((x - z) * roll.freq2)

    for (const f of features) {
      if (f.type === 'hill') {
        const dx = x - (f.x ?? 0)
        const dz = z - f.z
        y += f.amp * Math.exp(-(dx * dx + dz * dz) / f.spread)
      } else if (f.type === 'ridge') {
        const dz = z - f.z
        const wave = 1 - (f.waveAmp ?? 0) + (f.waveAmp ?? 0) * Math.sin(x * (f.waveFreq ?? 0.08))
        y += f.amp * Math.exp(-(dz * dz) / f.spread) * wave
      } else if (f.type === 'basin') {
        const dx = x - (f.x ?? 0)
        const dz = z - f.z
        y -= f.amp * Math.exp(-(dx * dx + dz * dz) / f.spread)
      }
    }
    return y
  }
}

// Auto-discover all world packages under /worlds/<id>/*.json
const worldFiles = import.meta.glob('../../../worlds/*/*.json', { eager: true }) as Record<
  string,
  { default?: unknown } | unknown
>

function unwrapJson<T>(mod: unknown): T {
  if (mod && typeof mod === 'object' && 'default' in mod) {
    return (mod as { default: T }).default
  }
  return mod as T
}

export function loadAllWorlds(): PaintingWorldConfig[] {
  const grouped = new Map<string, Record<string, unknown>>()

  for (const [path, mod] of Object.entries(worldFiles)) {
    const match = path.match(/worlds\/([^/]+)\/([^/]+)\.json$/)
    if (!match) continue
    const [, worldId, fileName] = match
    if (!grouped.has(worldId)) grouped.set(worldId, {})
    grouped.get(worldId)![fileName] = unwrapJson(mod)
  }

  const list: PaintingWorldConfig[] = []
  for (const [worldId, files] of grouped.entries()) {
    const w = files['world'] as Record<string, unknown> | undefined
    const palette = files['palette'] as PaintingWorldConfig['palette'] | undefined
    const terrainRaw = files['terrain'] as RawTerrainJson | undefined
    const layout = files['layout'] as Record<string, unknown> | undefined
    const atmosphere = files['atmosphere'] as Record<string, unknown> | undefined
    const rendering = files['rendering'] as PaintingWorldConfig['rendering'] | undefined
    const lighting = files['lighting'] as PaintingWorldConfig['lighting'] | undefined
    const characters = files['characters'] as PaintingWorldConfig['character'] | undefined
    const interactions = files['interactions'] as PaintingWorldConfig['interactions'] | undefined
    const audio = files['audio'] as PaintingWorldConfig['audio'] | undefined
    const analysis = files['analysis'] as ArtworkAnalysisResult | undefined

    if (!w || !palette || !terrainRaw || !layout || !atmosphere || !rendering || !lighting) {
      console.warn(`[PaintedWorld] Skipping incomplete world package: ${worldId}`)
      continue
    }

    const env = (w.environment ?? {}) as Record<string, unknown>
    const player = (w.player ?? {}) as Record<string, unknown>
    const initial = (player.initial ?? { x: 0, z: 10, yaw: 0 }) as PaintingWorldConfig['initialPlayer']
    const classicView = (player.classicView ?? {
      x: 0,
      y: 6,
      z: 18,
      yaw: 0,
      pitch: 0.1,
    }) as PaintingWorldConfig['classicView']

    list.push({
      schemaVersion: String(w.schemaVersion ?? '1.0'),
      id: String(w.id ?? worldId),
      title: String(w.title ?? worldId),
      artist: String(w.artist ?? 'Unknown'),
      year: String(w.year ?? ''),
      seed: Number(w.seed ?? 1889),
      originalImageUrl: String(w.artworkImage ?? '/assets/paintings/starry_night_1889.jpg'),
      thumbnailImageUrl: String(w.thumbnailImage ?? w.artworkImage ?? '/assets/paintings/starry_night_1889.jpg'),
      description: String(w.description ?? ''),
      analysis,
      palette,
      rendering,
      terrain: {
        size: terrainRaw.size,
        segments: terrainRaw.segments,
        heightAt: createTerrainHeightFn(terrainRaw),
        pathPoints: terrainRaw.pathPoints ?? [],
        pathWidth: terrainRaw.pathWidth ?? 3.0,
        water: terrainRaw.water,
      },
      sky: {
        style: (env.sky as 'painterly-swirling' | 'impressionist-day') ?? 'painterly-swirling',
        swirlSpeed: Number(atmosphere.swirlSpeed ?? 0.16),
        moonPosition: (atmosphere.moonPosition as [number, number, number]) ?? [44, 34, -68],
        starCount: Number(atmosphere.starCount ?? 300),
        cloudCount: Number(atmosphere.cloudCount ?? 14),
      },
      lighting,
      weather: {
        windSpeed: Number(atmosphere.windSpeed ?? 1.0),
        fireflyCount: Number(atmosphere.fireflyCount ?? 0),
        moteCount: Number(atmosphere.moteCount ?? 100),
        mistCount: Number(atmosphere.mistCount ?? 8),
        butterflyCount: Number(atmosphere.butterflyCount ?? 0),
      },
      buildings: (layout.buildings as PaintingWorldConfig['buildings']) ?? [],
      cypresses: (layout.cypresses as PaintingWorldConfig['cypresses']) ?? [],
      oliveTrees: (layout.oliveTrees as PaintingWorldConfig['oliveTrees']) ?? [],
      willows: (layout.willows as PaintingWorldConfig['willows']) ?? [],
      bushes: (layout.bushes as PaintingWorldConfig['bushes']) ?? [],
      waterLilies: (layout.waterLilies as PaintingWorldConfig['waterLilies']) ?? [],
      grassCount: Number(layout.grassCount ?? 6000),
      character: characters ?? {
        playerModel: 'storybook-traveler',
        cloakColor: '#2d588a',
        cloakAccent: '#1d3c66',
        scarfColor: '#edc05c',
        hatColor: '#233a63',
        hasLantern: true,
        scale: 1.0,
      },
      audio: audio ?? {
        musicUrl: '/assets/audio/village.ogg',
        windUrl: '/assets/audio/wind.ogg',
        footstepUrl: '/assets/audio/footsteps.ogg',
        ambienceUrl: '/assets/audio/night_ambience.ogg',
        chimeUrl: '/assets/audio/star_restore.ogg',
        musicVolume: 0.34,
        sfxVolume: 0.24,
      },
      interactions: interactions ?? [],
      player: {
        defaultCamera: (player.defaultCamera as PaintingWorldConfig['player']['defaultCamera']) ?? 'third',
        walkSpeed: Number(player.walkSpeed ?? 4.6),
        runSpeed: Number(player.runSpeed ?? 8.2),
      },
      initialPlayer: initial,
      classicView,
    })
  }

  // Keep Starry Night first as flagship world
  return list.sort((a, b) => (a.id === 'starry-night' ? -1 : b.id === 'starry-night' ? 1 : a.id.localeCompare(b.id)))
}
