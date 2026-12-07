import React, { useState } from 'react'
import type { BuildingSpec, PaintingWorldConfig, QualityPreset, RenderStyle } from '../engine/types'

interface Props {
  world: PaintingWorldConfig
  onApply: (updated: PaintingWorldConfig) => void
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

export const WorldMaker: React.FC<Props> = ({ world, onApply, onClose }) => {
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

  const handleExtract = async () => {
    const colors = await extractPaletteFromUrl(draft.originalImageUrl)
    setExtracted(colors)
  }

  const handleAddCottage = () => {
    const idx = draft.buildings.length + 1
    const newB: BuildingSpec = {
      id: `custom-${idx}`,
      kind: 'cottage',
      x: Math.round((Math.random() - 0.5) * 20),
      z: Math.round((Math.random() - 0.5) * 20),
      rotationY: 0,
      scale: 1.0,
      collisionRadius: 2.8,
    }
    setDraft((d) => ({ ...d, buildings: [...d.buildings, newB] }))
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

      <div className="wm-scroll">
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
          <div className="wm-row">
            <strong>오브젝트 ({draft.buildings.length})</strong>
            <button className="pill-btn" onClick={handleAddCottage}>
              + 집 추가
            </button>
          </div>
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
