import React, { useState } from 'react'
import { analyzeArtworkImage, recommendStrategy } from '../analysis/analyzer'
import type { ArtworkAnalysisResult, DensityLevel, GenerationStrategy, SpaceType } from '../analysis/types'
import { applyAnalysisToWorld } from '../analysis/worldMapper'
import type { QualityTelemetryInput } from '../autonomous/evaluator'
import type { BuildingSpec, PaintingWorldConfig, QualityPreset, RenderStyle } from '../engine/types'
import { OBJECT_LIBRARY } from '../library/registry'
import { AutonomousPanel } from './AutonomousPanel'

interface Props {
  world: PaintingWorldConfig
  onApply: (updated: PaintingWorldConfig) => void
  onRegisterWorld: (w: PaintingWorldConfig) => void
  onCaptureReference: () => { imageUrl: string; telemetry: QualityTelemetryInput } | null
  onClose: () => void
}

async function extractPaletteFromUrl(url: string): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 48
      c.height = 48
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0, 48, 48)
      const data = ctx.getImageData(0, 0, 48, 48).data
      const buckets: Record<string, { r: number; g: number; b: number; count: number }> = {}
      for (let i = 0; i < data.length; i += 16) {
        const r = Math.round(data[i] / 40) * 40
        const g = Math.round(data[i + 1] / 40) * 40
        const b = Math.round(data[i + 2] / 40) * 40
        const key = `${r},${g},${b}`
        if (!buckets[key]) buckets[key] = { r: data[i], g: data[i + 1], b: data[i + 2], count: 0 }
        buckets[key].count++
      }
      const top = Object.values(buckets)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6)
        .map(
          (c) =>
            '#' +
            [c.r, c.g, c.b]
              .map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0'))
              .join('')
        )
      resolve(top)
    }
    img.onerror = () => resolve([])
    img.src = url
  })
}

export const WorldMaker: React.FC<Props> = ({
  world,
  onApply,
  onRegisterWorld,
  onCaptureReference,
  onClose,
}) => {
  const [draft, setDraft] = useState<PaintingWorldConfig>(() => ({
    ...world,
    palette: { ...world.palette },
    rendering: { ...world.rendering, regions: { ...world.rendering.regions } },
    lighting: { ...world.lighting },
    sky: { ...world.sky },
    buildings: world.buildings.map((b) => ({ ...b })),
  }))
  const [extracted, setExtracted] = useState<string[]>([])
  const [showRef, setShowRef] = useState(true)
  const [selectedLibId, setSelectedLibId] = useState(OBJECT_LIBRARY[0].id)
  const [tab, setTab] = useState<'edit' | 'analysis' | 'auto'>('edit')
  const [analysis, setAnalysis] = useState<ArtworkAnalysisResult | null>(world.analysis ?? null)
  const [analyzing, setAnalyzing] = useState(false)

  const handleRunAnalysis = async () => {
    setAnalyzing(true)
    const res = await analyzeArtworkImage(draft.originalImageUrl, {
      id: draft.id,
      title: draft.title,
      artist: draft.artist,
      year: Number(draft.year) || 1900,
      spaceTypeHint: analysis?.spaceType,
      motifsHint: analysis?.motifs.primary,
    })
    setAnalysis(res)
    setAnalyzing(false)
  }

  const handleApplyAnalysis = () => {
    if (!analysis) return
    const updated = applyAnalysisToWorld(draft, analysis)
    setDraft(updated)
    onApply(updated)
  }

  const handleDownloadAnalysis = () => {
    if (!analysis) return
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${draft.id}-analysis.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleExtract = async () => {
    const colors = await extractPaletteFromUrl(draft.originalImageUrl)
    setExtracted(colors)
  }

  const handleAddFromLibrary = (cluster = false) => {
    const entry = OBJECT_LIBRARY.find((o) => o.id === selectedLibId) ?? OBJECT_LIBRARY[0]
    const count = cluster ? 4 : 1
    if (entry.category === 'architecture') {
      const idx = draft.buildings.length + 1
      const newB: BuildingSpec = {
        id: `${entry.kind}-${idx}`,
        kind: entry.kind as BuildingSpec['kind'],
        x: Math.round((Math.random() - 0.5) * 20),
        z: Math.round((Math.random() - 0.5) * 20),
        rotationY: 0,
        scale: entry.defaultScale,
        collisionRadius: entry.defaultCollisionRadius,
      }
      setDraft((d) => ({ ...d, buildings: [...d.buildings, newB] }))
    } else if (entry.kind === 'willow') {
      const cx = Math.round((Math.random() - 0.5) * 22)
      const cz = Math.round((Math.random() - 0.5) * 22)
      const added = Array.from({ length: count }, (_, i) => ({
        x: cx + (i === 0 ? 0 : Math.round((Math.random() - 0.5) * 8)),
        z: cz + (i === 0 ? 0 : Math.round((Math.random() - 0.5) * 8)),
        height: 9.5,
        radius: 3.4,
      }))
      setDraft((d) => ({ ...d, willows: [...d.willows, ...added] }))
    } else if (entry.kind === 'shrub') {
      const cx = Math.round((Math.random() - 0.5) * 22)
      const cz = Math.round((Math.random() - 0.5) * 22)
      const added = Array.from({ length: count }, () => ({
        x: cx + Math.round((Math.random() - 0.5) * 6),
        z: cz + Math.round((Math.random() - 0.5) * 6),
        scale: 1.1,
      }))
      setDraft((d) => ({ ...d, bushes: [...d.bushes, ...added] }))
    } else {
      const cx = Math.round((Math.random() - 0.5) * 22)
      const cz = Math.round((Math.random() - 0.5) * 22)
      const added = Array.from({ length: count }, () => ({
        x: cx + Math.round((Math.random() - 0.5) * 7),
        z: cz + Math.round((Math.random() - 0.5) * 7),
        scale: entry.defaultScale,
      }))
      setDraft((d) => ({ ...d, oliveTrees: [...d.oliveTrees, ...added] }))
    }
  }

  const handleRemoveBuilding = (id: string) => {
    setDraft((d) => ({ ...d, buildings: d.buildings.filter((b) => b.id !== id) }))
  }

  const handleExportJson = () => {
    const payload = {
      world: {
        schemaVersion: draft.schemaVersion,
        id: draft.id,
        title: draft.title,
        artist: draft.artist,
        year: Number(draft.year),
        seed: draft.seed,
        rendering: {
          preset: draft.rendering.preset,
          intensity: draft.rendering.intensity,
          quality: draft.rendering.quality,
        },
      },
      palette: draft.palette,
      lighting: draft.lighting,
      buildings: draft.buildings,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${draft.id}-world-export.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <aside className="world-maker-drawer" aria-label="World Maker 개발자 편집기">
      <div className="wm-header">
        <div>
          <span className="story-eyebrow">WORLD MAKER · DEV EDITOR</span>
          <h3>{draft.title}</h3>
        </div>
        <button className="pill-btn" onClick={onClose}>
          닫기
        </button>
      </div>

      <div className="wm-row" style={{ marginBottom: '10px' }}>
        <button
          className={`pill-btn ${tab === 'edit' ? 'active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => setTab('edit')}
        >
          월드 편집
        </button>
        <button
          className={`pill-btn ${tab === 'analysis' ? 'active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => setTab('analysis')}
        >
          그림 분석
        </button>
        <button
          className={`pill-btn ${tab === 'auto' ? 'active' : ''}`}
          style={{ flex: 1 }}
          onClick={() => setTab('auto')}
        >
          자율 생성 (Auto)
        </button>
      </div>

      <div className="wm-scroll">
        {tab === 'auto' ? (
          <AutonomousPanel
            world={draft}
            onApplyWorld={(w) => {
              setDraft(w)
              onApply(w)
            }}
            onRegisterWorld={onRegisterWorld}
            onCaptureReference={onCaptureReference}
          />
        ) : tab === 'analysis' ? (
          <>
            <div className="wm-section">
              <div className="wm-row">
                <strong>동적 그림 분석 파이프라인</strong>
                <button className="pill-btn active" onClick={handleRunAnalysis} disabled={analyzing}>
                  {analyzing ? '분석 중...' : '자동 분석 실행'}
                </button>
              </div>
              {analysis && (
                <>
                  <div className="wm-swatches">
                    {analysis.colorProfile.primaryPalette.map((hex) => (
                      <span key={hex} title={hex} className="wm-swatch" style={{ background: hex }} />
                    ))}
                  </div>
                  <div className="wm-grid-2">
                    <label className="wm-field">
                      <span>공간 유형</span>
                      <select
                        value={analysis.spaceType}
                        onChange={(e) => {
                          const st = e.target.value as SpaceType
                          setAnalysis({ ...analysis, spaceType: st, strategy: recommendStrategy(st) })
                        }}
                      >
                        <option value="garden-pond">garden-pond (정원/연못)</option>
                        <option value="village-hill">village-hill (마을/언덕)</option>
                        <option value="interior">interior (실내)</option>
                        <option value="cafe-street">cafe-street (거리/카페)</option>
                        <option value="seascape">seascape (바다)</option>
                        <option value="mountain-sky">mountain-sky (산과 하늘)</option>
                      </select>
                    </label>
                    <label className="wm-field">
                      <span>생성 전략</span>
                      <select
                        value={analysis.strategy}
                        onChange={(e) =>
                          setAnalysis({ ...analysis, strategy: e.target.value as GenerationStrategy })
                        }
                      >
                        <option value="GardenStrategy">GardenStrategy</option>
                        <option value="VillageStrategy">VillageStrategy</option>
                        <option value="InteriorStrategy">InteriorStrategy</option>
                        <option value="SeascapeStrategy">SeascapeStrategy</option>
                        <option value="MountainStrategy">MountainStrategy</option>
                        <option value="StreetStrategy">StreetStrategy</option>
                      </select>
                    </label>
                  </div>
                  <div className="wm-grid-2">
                    <label className="wm-field">
                      <span>붓 터치</span>
                      <select
                        value={analysis.styleProfile.brushStroke}
                        onChange={(e) =>
                          setAnalysis({
                            ...analysis,
                            styleProfile: {
                              ...analysis.styleProfile,
                              brushStroke: e.target.value as ArtworkAnalysisResult['styleProfile']['brushStroke'],
                            },
                          })
                        }
                      >
                        <option value="short-soft">short-soft (모네)</option>
                        <option value="bold-directional">bold-directional (고흐)</option>
                        <option value="smooth">smooth</option>
                      </select>
                    </label>
                    <label className="wm-field">
                      <span>식생 밀도</span>
                      <select
                        value={analysis.densityProfile.vegetation}
                        onChange={(e) =>
                          setAnalysis({
                            ...analysis,
                            densityProfile: {
                              ...analysis.densityProfile,
                              vegetation: e.target.value as DensityLevel,
                            },
                          })
                        }
                      >
                        <option value="low">low</option>
                        <option value="medium">medium</option>
                        <option value="high">high</option>
                      </select>
                    </label>
                  </div>
                  <label className="wm-field">
                    <span>핵심 모티프 (쉼표 구분)</span>
                    <input
                      value={analysis.motifs.primary.join(', ')}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          motifs: {
                            ...analysis.motifs,
                            primary: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          },
                        })
                      }
                    />
                  </label>
                  <div className="wm-obj-row">
                    <span>
                      하늘 {Math.round(analysis.composition.skyRatio * 100)}% · 수면{' '}
                      {Math.round(analysis.composition.waterRatio * 100)}% · 지면{' '}
                      {Math.round(analysis.composition.groundRatio * 100)}%
                    </span>
                  </div>
                  <div className="wm-row">
                    <button className="pill-btn active" onClick={handleApplyAnalysis}>
                      분석 규칙 → 3D 반영
                    </button>
                    <button className="pill-btn" onClick={handleDownloadAnalysis}>
                      analysis.json 저장
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <>
        <div className="wm-section">
          <div className="wm-row">
            <strong>원본 명화 비교</strong>
            <button className="pill-btn" onClick={() => setShowRef((v) => !v)}>
              {showRef ? '숨기기' : '보이기'}
            </button>
          </div>
          {showRef && (
            <img src={draft.originalImageUrl} alt={draft.title} className="wm-ref-img" />
          )}
        </div>

        <div className="wm-section">
          <label className="wm-field">
            <span>작품명</span>
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </label>
          <div className="wm-grid-2">
            <label className="wm-field">
              <span>화가</span>
              <input
                value={draft.artist}
                onChange={(e) => setDraft({ ...draft, artist: e.target.value })}
              />
            </label>
            <label className="wm-field">
              <span>제작 연도</span>
              <input
                value={draft.year}
                onChange={(e) => setDraft({ ...draft, year: e.target.value })}
              />
            </label>
          </div>
        </div>

        <div className="wm-section">
          <div className="wm-row">
            <strong>색상 팔레트</strong>
            <button className="pill-btn" onClick={handleExtract}>
              원본 색상 추출
            </button>
          </div>
          {extracted.length > 0 && (
            <div className="wm-swatches">
              {extracted.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="wm-swatch"
                  style={{ background: hex }}
                />
              ))}
            </div>
          )}
          <div className="wm-grid-3">
            {(['skyDeep', 'skyMid', 'skySwirl', 'hillMid', 'pathEarth', 'windowWarm'] as const).map(
              (k) => (
                <label key={k} className="wm-color-item">
                  <span>{k}</span>
                  <input
                    type="color"
                    value={draft.palette[k]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        palette: { ...draft.palette, [k]: e.target.value },
                      })
                    }
                  />
                </label>
              )
            )}
          </div>
        </div>

        <div className="wm-section">
          <strong>렌더링 및 품질</strong>
          <div className="wm-grid-2">
            <label className="wm-field">
              <span>프리셋</span>
              <select
                value={draft.rendering.preset}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rendering: { ...draft.rendering, preset: e.target.value as RenderStyle },
                  })
                }
              >
                <option value="classic">Classic</option>
                <option value="storybook">Storybook</option>
                <option value="oil">Oil Painting</option>
                <option value="impasto">Impasto</option>
              </select>
            </label>
            <label className="wm-field">
              <span>그래픽 품질</span>
              <select
                value={draft.rendering.quality}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rendering: { ...draft.rendering, quality: e.target.value as QualityPreset },
                  })
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="ultra">Ultra</option>
              </select>
            </label>
          </div>
          <label className="wm-field">
            <span>회화 효과 강도 ({Math.round(draft.rendering.intensity * 100)}%)</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(draft.rendering.intensity * 100)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  rendering: { ...draft.rendering, intensity: Number(e.target.value) / 100 },
                })
              }
            />
          </label>
        </div>

        <div className="wm-section">
          <strong>공통 오브젝트 라이브러리 ({draft.buildings.length} 건물 · {draft.willows.length} 버드나무)</strong>
          <div className="wm-row">
            <select
              value={selectedLibId}
              onChange={(e) => setSelectedLibId(e.target.value)}
              style={{ flex: 1, background: 'rgba(7,15,36,0.8)', color: '#f4efe6', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '8px', padding: '5px 8px', fontSize: '12px' }}
            >
              {OBJECT_LIBRARY.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            <button className="pill-btn" onClick={() => handleAddFromLibrary(false)}>
              + 배치
            </button>
            <button className="pill-btn" onClick={() => handleAddFromLibrary(true)}>
              + 군락
            </button>
          </div>
          <label className="wm-field">
            <span>식생 밀도 ({draft.grassCount} 풀)</span>
            <input
              type="range"
              min={2000}
              max={12000}
              step={500}
              value={draft.grassCount}
              onChange={(e) => setDraft({ ...draft, grassCount: Number(e.target.value) })}
            />
          </label>
          <div className="wm-obj-list">
            {draft.buildings.slice(0, 8).map((b) => (
              <div key={b.id} className="wm-obj-row">
                <span>
                  {b.id} ({b.kind}) [{b.x}, {b.z}]
                </span>
                <button className="wm-del" onClick={() => handleRemoveBuilding(b.id)}>
                  삭제
                </button>
              </div>
            ))}
          </div>
        </div>
          </>
        )}
      </div>

      <div className="wm-footer">
        <button className="pill-btn active" onClick={() => onApply(draft)}>
          3D 세계에 즉시 반영
        </button>
        <button className="pill-btn" onClick={handleExportJson}>
          JSON 내보내기
        </button>
      </div>
    </aside>
  )
}
