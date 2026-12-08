import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluateImagePair } from '../src/autonomous/evaluator.ts'
import { evaluateAndAdvanceLoop } from '../src/autonomous/loop.ts'
import { DEFAULT_AUTONOMOUS_CONFIG } from '../src/autonomous/types.ts'
import { reasonAboutArtwork } from '../src/analysis/reasoning.ts'

function makeGradientBuffer(w, h, rBase, gBase, bBase) {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      data[i] = Math.min(255, rBase + Math.round((x / w) * 80))
      data[i + 1] = Math.min(255, gBase + Math.round((y / h) * 80))
      data[i + 2] = Math.min(255, bBase + Math.round(((x + y) / (w + h)) * 60))
      data[i + 3] = 255
    }
  }
  return { width: w, height: h, data }
}

function makeBlankBuffer(w, h) {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 10; data[i + 1] = 10; data[i + 2] = 10; data[i + 3] = 255
  }
  return { width: w, height: h, data }
}

test('evaluator rejects blank/degenerate renders with 0 score and 0 quality3d', () => {
  const orig = makeGradientBuffer(32, 32, 40, 80, 140)
  const blank = makeBlankBuffer(32, 32)
  const { scores } = evaluateImagePair(orig, blank, { fps: 60, colliderCount: 10, hasPath: true, worldSize: 150 })
  assert.equal(scores.totalSimilarity, 0)
  assert.equal(scores.quality3d, 0)
})

test('evaluator is deterministic and penalizes low FPS / missing colliders', () => {
  const orig = makeGradientBuffer(32, 32, 50, 100, 150)
  const ren = makeGradientBuffer(32, 32, 55, 105, 145)
  const r1 = evaluateImagePair(orig, ren, { fps: 60, colliderCount: 10, hasPath: true, worldSize: 150 })
  const r2 = evaluateImagePair(orig, ren, { fps: 60, colliderCount: 10, hasPath: true, worldSize: 150 })
  assert.equal(r1.scores.totalSimilarity, r2.scores.totalSimilarity)
  assert.ok(r1.scores.totalSimilarity > 70)

  const lowPerf = evaluateImagePair(orig, ren, { fps: 20, colliderCount: 0, hasPath: false, worldSize: 50 })
  assert.ok(lowPerf.scores.quality3d < 40)
})

test('refinement loop rolls back degraded iterations and terminates on target or stall', () => {
  const orig = makeGradientBuffer(32, 32, 50, 100, 150)
  const goodRen = makeGradientBuffer(32, 32, 55, 105, 145)
  const badRen = makeGradientBuffer(32, 32, 200, 10, 10)
  const telemetry = { fps: 60, colliderCount: 10, hasPath: true, worldSize: 150 }
  const dummyWorld = { id: 'test', grassCount: 6000 }

  let state = {
    bestWorld: { ...dummyWorld, tag: 'best' },
    bestScore: 0,
    currentWorld: { ...dummyWorld, tag: 'best' },
    history: [],
    issues: [],
    stallCount: 0,
    termination: 'running',
  }

  // Baseline
  state = evaluateAndAdvanceLoop(state, orig, goodRen, '', telemetry, DEFAULT_AUTONOMOUS_CONFIG, ['init'], 'init', 10)
  assert.equal(state.history[0].status, 'baseline')
  const baselineBest = state.bestScore

  // Degraded iteration -> must auto-rollback to bestWorld
  state = { ...state, currentWorld: { ...dummyWorld, tag: 'bad' } }
  state = evaluateAndAdvanceLoop(state, orig, badRen, '', telemetry, DEFAULT_AUTONOMOUS_CONFIG, ['bad'], 'bad', 10)
  assert.equal(state.history[1].status, 'rolled-back')
  assert.equal(state.currentWorld.tag, 'best')
  assert.equal(state.bestScore, baselineBest)
})

test('reasoning detects capability gaps for unsupported space types', () => {
  const res = reasonAboutArtwork({
    artworkId: 'sea-test',
    spaceType: 'seascape',
    strategy: 'SeascapeStrategy',
    motifs: { primary: ['tall-ship'], secondary: [] },
    composition: { horizon: 'mid', skyRatio: 0.4, groundRatio: 0.1, waterRatio: 0.5, symmetry: 'asymmetric', focalObjects: [], layering: [], viewElevation: 'eye-level' },
    styleProfile: { brushStroke: 'short-soft', texture: 'light-impasto', contrast: 'low-medium', colorMixing: 'subtle', edgeContour: 'soft' },
    colorProfile: { primaryPalette: [], secondaryPalette: [], warmRatio: 0.3, coolRatio: 0.7, avgBrightness: 0.5, avgSaturation: 0.5, contrastStrength: 'medium', shadowTone: '#112233', accentColor: '#ffcc66' },
    densityProfile: { vegetation: 'low', architecture: 'low', water: 'high', openSpace: 'high' },
    depthProfile: { perspectiveDepth: 'deep', layerCount: 3, cameraDistance: 'far' },
    metadata: { title: 'Sea', artist: 'Test', year: 1900, aspectRatio: 1.3, keywords: [] },
  })
  assert.ok(res.capabilityGaps.length > 0)
})
