import React from 'react'
import type { PaintingWorldConfig } from '../engine/types'

interface Props {
  worlds: PaintingWorldConfig[]
  activeWorldId: string
  onSelectWorld: (world: PaintingWorldConfig) => void
  onClose: () => void
  onOpenEditor: (world: PaintingWorldConfig) => void
}

export const WorldGallery: React.FC<Props> = ({
  worlds,
  activeWorldId,
  onSelectWorld,
  onClose,
  onOpenEditor,
}) => {
  return (
    <div className="gallery-backdrop" role="dialog" aria-label="PaintedWorld 작품 갤러리">
      <div className="gallery-container">
        <header className="gallery-header">
          <div>
            <span className="story-eyebrow">PAINTEDWORLD MUSEUM GALLERY</span>
            <h2>명화 속 세계 선택</h2>
            <p>하나의 회화 엔진으로 구현된 살아 움직이는 명화들을 거닐어 보세요.</p>
          </div>
          <button className="pill-btn active" onClick={onClose}>
            현재 작품으로 돌아가기
          </button>
        </header>

        <div className="gallery-grid">
          {worlds.map((w) => {
            const isCurrent = w.id === activeWorldId
            return (
              <article key={w.id} className={`gallery-card ${isCurrent ? 'current' : ''}`}>
                <div className="gallery-thumb-wrap">
                  <img src={w.thumbnailImageUrl} alt={`${w.title} 썸네일`} className="gallery-thumb" />
                  <span className="gallery-badge">
                    {w.rendering.preset.toUpperCase()} · {Math.round(w.rendering.intensity * 100)}%
                  </span>
                </div>
                <div className="gallery-body">
                  <h3>{w.title}</h3>
                  <p className="gallery-meta">
                    {w.artist} · {w.year}
                  </p>
                  <p className="gallery-desc">{w.description}</p>
                  <div className="gallery-actions">
                    <button
                      className="pill-btn active"
                      onClick={() => onSelectWorld(w)}
                    >
                      {isCurrent ? '감상 계속하기' : '세계 입장'}
                    </button>
                    <button
                      className="pill-btn"
                      onClick={() => onOpenEditor(w)}
                    >
                      World Maker
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </div>
  )
}
