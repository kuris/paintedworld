import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname

test('reused audio and painting assets exist and are non-empty', () => {
  const required = [
    'public/assets/paintings/starry_night_1889.jpg',
    'public/assets/paintings/monet_garden_1899.jpg',
    'public/assets/audio/village.ogg',
    'public/assets/audio/wind.ogg',
    'public/assets/audio/footsteps.ogg',
    'public/assets/audio/night_ambience.ogg',
    'public/assets/audio/star_restore.ogg',
  ]
  for (const rel of required) {
    const p = join(root, rel)
    assert.ok(existsSync(p), `Missing ${rel}`)
    assert.ok(statSync(p).size > 100, `Empty ${rel}`)
  }
})

test('starry-night and monet-garden world packages satisfy schema 1.0', () => {
  for (const id of ['starry-night', 'monet-garden']) {
    const worldJson = JSON.parse(readFileSync(join(root, 'worlds', id, 'world.json'), 'utf8'))
    assert.equal(worldJson.schemaVersion, '1.0')
    assert.equal(worldJson.id, id)
    assert.ok(['classic', 'storybook', 'oil', 'impasto'].includes(worldJson.rendering.preset))
    assert.ok(worldJson.rendering.intensity >= 0 && worldJson.rendering.intensity <= 1)
  }

  const starry = JSON.parse(readFileSync(join(root, 'worlds', 'starry-night', 'world.json'), 'utf8'))
  assert.equal(starry.rendering.preset, 'impasto')
  assert.equal(starry.rendering.intensity, 0.79)

  const starryAnalysis = JSON.parse(readFileSync(join(root, 'worlds', 'starry-night', 'analysis.json'), 'utf8'))
  const monetAnalysis = JSON.parse(readFileSync(join(root, 'worlds', 'monet-garden', 'analysis.json'), 'utf8'))
  assert.equal(starryAnalysis.strategy, 'VillageStrategy')
  assert.equal(monetAnalysis.strategy, 'GardenStrategy')
})
