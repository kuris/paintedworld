#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'

const root = new URL('..', import.meta.url).pathname
const [cmd, rawId] = process.argv.slice(2)
const worldId = rawId?.replace(/[^a-z0-9-]/g, '')

function printHelp() {
  console.log(`PaintedWorld CLI
Usage:
  npm run world:create -- <world-id>
  npm run world:validate -- <world-id>
  npm run world:preview -- <world-id>
  npm run world:build -- <world-id>`)
}

if (!cmd) {
  printHelp()
  process.exit(1)
}

if (cmd === 'create') {
  if (!worldId) {
    console.error('Error: Please provide a valid kebab-case world-id (e.g. monet-garden)')
    process.exit(1)
  }
  const dir = join(root, 'worlds', worldId)
  if (existsSync(dir)) {
    console.error(`Error: World "${worldId}" already exists at ${dir}`)
    process.exit(1)
  }
  mkdirSync(join(dir, 'assets', 'thumbnails'), { recursive: true })
  const templates = {
    'world.json': {
      schemaVersion: '1.0',
      id: worldId,
      title: worldId,
      artist: 'Artist Name',
      year: 1900,
      seed: 1900,
      theme: 'storybook',
      description: `${worldId} 3D Painted World`,
      artworkImage: '/assets/paintings/starry_night_1889.jpg',
      thumbnailImage: '/assets/paintings/starry_night_1889.jpg',
      rendering: { preset: 'impasto', intensity: 0.79, quality: 'high' },
      environment: { time: 'day', weather: 'clear', sky: 'impressionist-day', wind: 0.8 },
      player: {
        defaultCamera: 'third',
        walkSpeed: 4.6,
        runSpeed: 8.2,
        initial: { x: 0, z: 12, yaw: 0 },
        classicView: { x: 0, y: 5, z: 18, yaw: 0, pitch: 0.08 },
      },
      features: { autoWalk: true, artworkViewer: true, storyViewer: true, postcard: true, paintingMode: false },
    },
    'palette.json': {
      skyDeep: '#5b8fd4',
      skyMid: '#7cb5e8',
      skySwirl: '#cbe6e0',
      starGold: '#ffe994',
      moonGold: '#fff0a8',
      hillDark: '#3f6e52',
      hillMid: '#588c61',
      hillLight: '#7ab072',
      pathEarth: '#c2b08e',
      cypressDark: '#2c5942',
      cypressMid: '#3f7859',
      oliveLeaf: '#5c9467',
      cottageWall: '#d6ccb8',
      cottageRoof: '#576f8f',
      windowWarm: '#ffe082',
      churchWall: '#d9d2c5',
      churchRoof: '#4a6080',
      fogColor: '#b5d6d9',
    },
    'terrain.json': { size: 160, segments: 120, pathWidth: 3.0, pathPoints: [[-10, 10], [0, 0], [10, -10]], features: [] },
    'layout.json': { buildings: [], cypresses: [], oliveTrees: [], willows: [], bushes: [], waterLilies: [], grassCount: 4000 },
    'atmosphere.json': { swirlSpeed: 0.1, moonPosition: [30, 35, -60], starCount: 0, cloudCount: 12, windSpeed: 0.8, fireflyCount: 0, moteCount: 80, mistCount: 6, butterflyCount: 24 },
    'rendering.json': { preset: 'impasto', intensity: 0.79, quality: 'high', brushSize: 1, brushDirection: 0, brushDensity: 1, paintRoughness: 0.96, impastoDepth: 0.8, canvasTexture: 0.5, colorMixing: 0.7, silhouetteSoftness: 0.6, shadowTint: '#2b4a78', bloomStrength: 0.5, saturation: 1.08, brightness: 1.0, contrast: 1.02, noiseStrength: 0.2, regions: { sky: { intensity: 0.8 }, terrain: { intensity: 0.8 }, buildings: { intensity: 0.8 }, trees: { intensity: 0.8 }, flora: { intensity: 0.75 }, water: { intensity: 0.8 }, character: { intensity: 0.75 }, other: { intensity: 0.75 } } },
    'lighting.json': { ambientColor: '#a8c8f0', ambientIntensity: 1.15, hemiSky: '#9ed2ff', hemiGround: '#4a7054', hemiIntensity: 1.0, moonColor: '#fff4cf', moonIntensity: 1.4, fogDensity: 0.0055 },
    'characters.json': { playerModel: 'storybook-traveler', cloakColor: '#5c84b5', cloakAccent: '#3d618f', scarfColor: '#f2c879', hatColor: '#48688f', hasLantern: false, scale: 1.0 },
    'interactions.json': [],
    'story.json': { introTitle: worldId, introText: '', chapters: [] },
    'audio.json': { musicUrl: '/assets/audio/village.ogg', windUrl: '/assets/audio/wind.ogg', footstepUrl: '/assets/audio/footsteps.ogg', ambienceUrl: '/assets/audio/night_ambience.ogg', chimeUrl: '/assets/audio/star_restore.ogg', musicVolume: 0.34, sfxVolume: 0.24 },
    'credits.json': { artworkSource: 'Public Domain', copyrightStatus: 'Public Domain', audioLicense: 'Local OGG assets', engineLibraries: ['three (MIT)', 'react (MIT)', 'vite (MIT)'] },
  }
  for (const [name, data] of Object.entries(templates)) {
    writeFileSync(join(dir, name), JSON.stringify(data, null, 2) + '\n')
  }
  console.log(`Created world package at worlds/${worldId}`)
  process.exit(0)
}

if (cmd === 'validate' || cmd === 'build') {
  if (!worldId) {
    console.error('Error: Please provide a world-id')
    process.exit(1)
  }
  const dir = join(root, 'worlds', worldId)
  const requiredFiles = [
    'world.json', 'palette.json', 'terrain.json', 'layout.json',
    'atmosphere.json', 'rendering.json', 'lighting.json', 'characters.json',
    'interactions.json', 'story.json', 'audio.json', 'credits.json',
  ]
  for (const f of requiredFiles) {
    const p = join(dir, f)
    if (!existsSync(p)) {
      console.error(`Validation failed: missing ${f} in worlds/${worldId}`)
      process.exit(1)
    }
    JSON.parse(readFileSync(p, 'utf8'))
  }
  const w = JSON.parse(readFileSync(join(dir, 'world.json'), 'utf8'))
  if (w.schemaVersion !== '1.0') {
    console.error(`Validation failed: schemaVersion must be "1.0"`)
    process.exit(1)
  }
  if (!['classic', 'storybook', 'oil', 'impasto'].includes(w.rendering?.preset)) {
    console.error(`Validation failed: invalid rendering.preset "${w.rendering?.preset}"`)
    process.exit(1)
  }
  console.log(`✔ World "${worldId}" validated cleanly (schemaVersion ${w.schemaVersion}, preset ${w.rendering.preset} @ ${Math.round(w.rendering.intensity * 100)}%)`)
  if (cmd === 'build') {
    const res = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' })
    process.exit(res.status ?? 1)
  }
  process.exit(0)
}

if (cmd === 'preview') {
  console.log(`Starting PaintedWorld preview (open /?world=${worldId ?? 'starry-night'})...`)
  const res = spawnSync('npm', ['run', 'dev'], { cwd: root, stdio: 'inherit' })
  process.exit(res.status ?? 1)
}

printHelp()
process.exit(1)
