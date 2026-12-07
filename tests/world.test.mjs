import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname

test('reused audio and painting assets exist and are non-empty', () => {
  const required = [
    'public/assets/paintings/starry_night_1889.jpg',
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
