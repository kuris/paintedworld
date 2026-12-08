import React, { useRef, useState } from 'react'
import { analyzeArtworkImage } from '../analysis/analyzer'
import { buildWorldFromPlan, createWorldPlan } from '../analysis/planner'
import { reasonAboutArtwork } from '../analysis/reasoning'
import type { ArtworkAnalysisResult, ReasoningResult } from '../analysis/types'
import { loadImageDataFromUrl, type QualityTelemetryInput } from '../autonomous/evaluator'
import {
  evaluateAndAdvanceLoop,
  prepareNextIterationWorld,
  type RefinementSessionState,
} from '../autonomous/loop'
import { DEFAULT_AUTONOMOUS_CONFIG } from '../autonomous/types'
import type { PaintingWorldConfig } from '../engine/types'

interface Props {
  world: PaintingWorldConfig
  onApplyWorld: (w: PaintingWorldConfig) => void
  onRegisterWorld: (w: PaintingWorldConfig) => void
  onCaptureReference: () => { imageUrl: string; telemetry: QualityTelemetryInput } | null
}

function waitMs(ms: number) {
  return new Promise((r) => setTimeout(r, ms))
}

export const AutonomousPanel: React.FC<Props> = ({
  world,
  onApplyWorld,
  onRegisterWorld,
  onCaptureReference,
}) => {
  const [imageUrl, setImageUrl] = useState(world.originalImageUrl)
  const [customTitle, setCustomTitle] = useState(world.title)
  const [customArtist, setCustomArtist] = useState(world.artist)
  const [customYear] = useState(Number(world.year) || 1899)
  const [targetScore, setTargetScore] = useState(DEFAULT_AUTONOMOUS_CONFIG.targetScore)
  const [maxIterations, setMaxIterations] = useState(6)

  const [analysis, setAnalysis] = useState<ArtworkAnalysisResult | null>(world.analysis ?? null)
  const [reasoning, setReasoning] = useState<ReasoningResult | null>(
    world.analysis ? reasonAboutArtwork(world.analysis) : null
  )
  const [session, setSession] = useState<RefinementSessionState | null>(null)
  const [running, setRunning] = useState(false)
  const [showOverlay, setShowOverlay] = useState(true)
  const abortRef = useRef(false)

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result)
        setCustomTitle(file.name.replace(/\.[^.]+$/, ''))
        setCustomArtist('Unknown Artist')
      }
    }
    reader.readAsDataURL(file)
  }

  const runAutonomousPipeline = async () => {
    abortRef.current = false
    setRunning(true)

    const t0 = performance.now()
    const worldId =
      imageUrl === world.originalImageUrl
        ? world.id
        : `auto-${customTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'artwork'}`

    // 1. Perception -> Reasoning -> Planning
    const perc = await analyzeArtworkImage(imageUrl, {
      id: worldId,
      title: customTitle,
      artist: customArtist,
      year: customYear,
      spaceTypeHint: imageUrl === world.originalImageUrl ? world.analysis?.spaceType : undefined,
      motifsHint: imageUrl === world.originalImageUrl ? world.analysis?.motifs.primary : undefined,
    })
    const reas = reasonAboutArtwork(perc)
    const plan = createWorldPlan(perc, reas)
    setAnalysis(perc)
    setReasoning(reas)

    // Use existing world as base if testing an existing world, or build brand-new world from plan
    const initialWorld =
      imageUrl === world.originalImageUrl
        ? { ...world, analysis: perc }
        : buildWorldFromPlan(perc, plan, imageUrl)

    onApplyWorld(initialWorld)
    await waitMs(650)

    const origBuf = await loadImageDataFromUrl(imageUrl, 64)
    const cap0 = onCaptureReference()
    if (!cap0) {
      setRunning(false)
      return
    }
    const renBuf0 = await loadImageDataFromUrl(cap0.imageUrl, 64)

    let state: RefinementSessionState = {
      bestWorld: initialWorld,
      bestScore: 0,
      currentWorld: initialWorld,
      history: [],
      issues: [],
      stallCount: 0,
      termination: 'running',
    }

    const autoCfg = {
      ...DEFAULT_AUTONOMOUS_CONFIG,
      targetScore,
      maxIterations,
    }

    state = evaluateAndAdvanceLoop(
      state,
      origBuf,
      renBuf0,
      cap0.imageUrl,
      cap0.telemetry,
      autoCfg,
      ['initial-generation'],
      `${reas.recommendedStrategy} 기반 초기 3D 세계 생성`,
      Math.round(performance.now() - t0),
      perc,
      reas
    )
    setSession(state)

    // Closed-loop self-refinement iterations
    while (state.termination === 'running' && !abortRef.current) {
      const proposal = prepareNextIterationWorld(state)
      if (!proposal) {
        state = { ...state, termination: 'capability-gap' }
        setSession(state)
        break
      }

      const iterStart = performance.now()
      state = { ...state, currentWorld: proposal.nextWorld }
      onApplyWorld(proposal.nextWorld)
      await waitMs(550)

      const cap = onCaptureReference()
      if (!cap) break
      const renBuf = await loadImageDataFromUrl(cap.imageUrl, 64)

      state = evaluateAndAdvanceLoop(
        state,
        origBuf,
        renBuf,
        cap.imageUrl,
        cap.telemetry,
        autoCfg,
        proposal.changedParams,
        proposal.reason,
        Math.round(performance.now() - iterStart),
        perc,
        reas
      )
      setSession(state)

      if (state.history[state.history.length - 1]?.status === 'rolled-back') {
        onApplyWorld(state.bestWorld)
        await waitMs(250)
      }
    }

    if (abortRef.current) {
      state = { ...state, termination: 'user-aborted' }
      setSession(state)
    }

    // Restore verified best world
    onApplyWorld(state.bestWorld)
    setRunning(false)
  }

  const latest = session?.history[session.history.length - 1]

  return (
    <div className="wm-auto-wrap">
      <div className="wm-section">
        <strong>1. 이미지 입력 (로컬 파일 또는 현재 명화)</strong>
        <input type="file" accept="image/*" onChange={handleFileUpload} style={{ fontSize: '11px' }} />
        <div className="wm-grid-2">
          <label className="wm-field">
            <span>작품명</span>
            <input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} />
          </label>
          <label className="wm-field">
            <span>화가</span>
            <input value={customArtist} onChange={(e) => setCustomArtist(e.target.value)} />
          </label>
        </div>
        <div className="wm-row">
          <span>영역 분할 오버레이</span>
          <button className="pill-btn" onClick={() => setShowOverlay((v) => !v)}>
            {showOverlay ? '숨기기' : '보이기'}
          </button>
        </div>
        <div className="wm-overlay-box">
          <img src={imageUrl} alt={customTitle} className="wm-ref-img" />
          {showOverlay &&
            analysis?.regions?.map((r) => (
              <div
                key={r.id}
                className="wm-region-rect"
                title={`${r.label} (${r.dominantColor}, conf ${r.confidence})`}
                style={{
                  left: `${r.bounds.x * 100}%`,
                  top: `${r.bounds.y * 100}%`,
                  width: `${r.bounds.w * 100}%`,
                  height: `${r.bounds.h * 100}%`,
                  borderColor: r.dominantColor,
                }}
              >
                <span>{r.label}</span>
              </div>
            ))}
        </div>
      </div>

      <div className="wm-section">
        <strong>2. 자율 개선 설정 및 실행</strong>
        <div className="wm-grid-2">
          <label className="wm-field">
            <span>목표 점수 ({targetScore})</span>
            <input
              type="number"
              min={50}
              max={98}
              value={targetScore}
              onChange={(e) => setTargetScore(Number(e.target.value))}
            />
          </label>
          <label className="wm-field">
            <span>최대 반복 ({maxIterations}회)</span>
            <input
              type="number"
              min={1}
              max={12}
              value={maxIterations}
              onChange={(e) => setMaxIterations(Number(e.target.value))}
            />
          </label>
        </div>
        <div className="wm-row">
          <button
            className="pill-btn active"
            disabled={running}
            onClick={() => void runAutonomousPipeline()}
          >
            {running ? '자율 개선 중...' : '자율 생성·개선 시작'}
          </button>
          {running && (
            <button
              className="pill-btn"
              onClick={() => {
                abortRef.current = true
              }}
            >
              중단
            </button>
          )}
        </div>
      </div>

      {reasoning && (
        <div className="wm-section">
          <strong>3. 추론 결과 ({reasoning.recommendedStrategy})</strong>
          <div className="wm-obj-row">
            <span>
              공간: {reasoning.spaceType} · 난이도: {reasoning.estimatedDifficulty}
            </span>
          </div>
          {reasoning.capabilityGaps.length > 0 && (
            <div className="wm-gap-box">
              부족한 생성기: {reasoning.capabilityGaps.join(', ')}
            </div>
          )}
        </div>
      )}

      {session && latest && (
        <div className="wm-section">
          <div className="wm-row">
            <strong>4. 평가 & 반복 기록</strong>
            <span className="story-eyebrow">
              최고 {session.bestScore}점 ({session.termination})
            </span>
          </div>

          {/* Side-by-side Original vs 3D Reference */}
          <div className="wm-grid-2">
            <div>
              <span style={{ fontSize: '10px', opacity: 0.75 }}>원본 명화</span>
              <img src={imageUrl} alt="original" className="wm-mini-img" />
            </div>
            <div>
              <span style={{ fontSize: '10px', opacity: 0.75 }}>3D 기준 뷰</span>
              <img src={latest.referenceImage} alt="3d render" className="wm-mini-img" />
            </div>
          </div>

          <div className="wm-obj-row">
            <span>
              유사도 {latest.newScore}점 · 3D품질 {latest.scores.quality3d}점 · {latest.fps} FPS
            </span>
          </div>

          {/* 7-axis sub-scores */}
          <div className="wm-subscores">
            <span>구도 {latest.scores.composition}</span>
            <span>오브젝트 {latest.scores.focalObjects}</span>
            <span>화풍 {latest.scores.painterlyStyle}</span>
            <span>색상 {latest.scores.colorSimilarity}</span>
            <span>밀도 {latest.scores.objectDensity}</span>
            <span>실루엣 {latest.scores.silhouette}</span>
            <span>조명 {latest.scores.lightingMood}</span>
          </div>

          {/* Real Iteration History Chart */}
          <div className="wm-chart">
            {session.history.map((h) => (
              <div key={h.iteration} className="wm-bar-row">
                <span>#{h.iteration}</span>
                <div className="wm-bar-track">
                  <div
                    className={`wm-bar-fill ${h.status}`}
                    style={{ width: `${Math.min(100, h.newScore)}%` }}
                  />
                </div>
                <span>
                  {h.newScore} ({h.status === 'rolled-back' ? '롤백' : h.status === 'baseline' ? '기준' : '채택'})
                </span>
              </div>
            ))}
          </div>

          <div className="wm-row">
            <button className="pill-btn" onClick={() => onApplyWorld(session.bestWorld)}>
              최고 버전 복원
            </button>
            <button className="pill-btn active" onClick={() => onRegisterWorld(session.bestWorld)}>
              갤러리 등록
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
