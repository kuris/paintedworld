import React from 'react'
import type { CameraMode, InteractionSpot, PaintingWorldConfig, RenderStyle } from '../engine/types'
import { VirtualJoystick } from './VirtualJoystick'

interface Props {
  world: PaintingWorldConfig
  fps: number
  audioOn: boolean
  cameraMode: CameraMode
  renderStyle: RenderStyle
  painterlyIntensity: number
  autoWalk: boolean
  nearbySpot: InteractionSpot | null
  activeStory: InteractionSpot | null
  showOriginal: boolean
  showAbout: boolean
  postcardSaved: boolean
  onToggleAudio: () => void
  onChangeCamera: (mode: CameraMode) => void
  onChangeStyle: (style: RenderStyle) => void
  onChangeIntensity: (value: number) => void
  onToggleAutoWalk: () => void
  onClassicView: () => void
  onSavePostcard: () => void
  onToggleOriginal: () => void
  onToggleAbout: () => void
  onOpenGallery: () => void
  onOpenEditor: () => void
  onInteract: (spot: InteractionSpot) => void
  onCloseStory: () => void
  onJoystick: (x: number, y: number) => void
}

const CAMERA_LABELS: Array<{ id: CameraMode; label: string }> = [
  { id: 'third', label: '3인칭' },
  { id: 'first', label: '1인칭' },
  { id: 'scenic', label: '풍경' },
]

const STYLE_LABELS: Array<{ id: RenderStyle; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'storybook', label: 'Storybook' },
  { id: 'oil', label: 'Oil Painting' },
  { id: 'impasto', label: 'Impasto' },
]

export const StorybookUI: React.FC<Props> = ({
  world,
  fps,
  audioOn,
  cameraMode,
  renderStyle,
  painterlyIntensity,
  autoWalk,
  nearbySpot,
  activeStory,
  showOriginal,
  showAbout,
  postcardSaved,
  onToggleAudio,
  onChangeCamera,
  onChangeStyle,
  onChangeIntensity,
  onToggleAutoWalk,
  onClassicView,
  onSavePostcard,
  onToggleOriginal,
  onToggleAbout,
  onOpenGallery,
  onOpenEditor,
  onInteract,
  onCloseStory,
  onJoystick,
}) => {
  return (
    <>
      {/* Top Storybook Header */}
      <header className="story-header">
        <div className="story-title-card">
          <span className="story-eyebrow">PAINTED WORLD</span>
          <h1>{world.title}</h1>
          <p>
            {world.artist} · {world.year}
          </p>
        </div>

        <nav className="story-controls" aria-label="탐험 도구">
          <div className="cam-group" role="group" aria-label="화풍 스타일">
            {STYLE_LABELS.map((s) => (
              <button
                key={s.id}
                className={`pill-btn ${renderStyle === s.id ? 'active' : ''}`}
                onClick={() => onChangeStyle(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {renderStyle !== 'classic' && (
            <label className="intensity-pill" aria-label="유화 효과 강도">
              <span>강도 {painterlyIntensity}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={painterlyIntensity}
                onChange={(e) => onChangeIntensity(Number(e.target.value))}
              />
            </label>
          )}

          <div className="cam-group" role="group" aria-label="카메라 시점">
            {CAMERA_LABELS.map((c) => (
              <button
                key={c.id}
                className={`pill-btn ${cameraMode === c.id ? 'active' : ''}`}
                onClick={() => onChangeCamera(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <button
            className={`pill-btn ${autoWalk ? 'active' : ''}`}
            onClick={onToggleAutoWalk}
          >
            {autoWalk ? '산책 중' : '자동 산책'}
          </button>

          <button className="pill-btn" onClick={onOpenGallery}>
            갤러리
          </button>

          <button className="pill-btn" onClick={onOpenEditor}>
            World Maker
          </button>

          <button className="pill-btn" onClick={onClassicView}>
            명화 구도
          </button>

          <button className="pill-btn" onClick={onToggleOriginal}>
            원본 명화
          </button>

          <button className="pill-btn" onClick={onToggleAbout}>
            작품 설명
          </button>

          <button className="pill-btn" onClick={onSavePostcard}>
            {postcardSaved ? '엽서 저장됨 ✓' : '엽서 저장'}
          </button>

          <button
            className={`pill-btn ${audioOn ? 'active' : ''}`}
            onClick={onToggleAudio}
            aria-label={audioOn ? '음악 끄기' : '음악 켜기'}
          >
            {audioOn ? '🔊 음악 켜짐' : '🔇 음악 끄기'}
          </button>
        </nav>
      </header>

      {/* Nearby Gentle Interaction Prompt */}
      {nearbySpot && !activeStory && (
        <div className="interaction-toast">
          <div>
            <strong>{nearbySpot.title}</strong>
            <span>{nearbySpot.subtitle}</span>
          </div>
          <button className="pill-btn active" onClick={() => onInteract(nearbySpot)}>
            {nearbySpot.kind === 'bench' ? '앉아서 감상하기' : '이야기 읽기'}
          </button>
        </div>
      )}

      {/* Minimal Bottom Hint + Touch Joystick */}
      <footer className="story-footer">
        <div className="gentle-hint">
          WASD 이동 · Shift 달리기 · 드래그 시점 회전 · {fps} FPS
        </div>
        <VirtualJoystick onChange={onJoystick} />
      </footer>

      {/* Story Modal */}
      {activeStory && (
        <div className="storybook-modal-backdrop" onClick={onCloseStory}>
          <article className="storybook-modal" onClick={(e) => e.stopPropagation()}>
            <span className="story-eyebrow">{activeStory.subtitle}</span>
            <h2>{activeStory.title}</h2>
            <p className="story-body">{activeStory.body}</p>
            <button className="pill-btn active" onClick={onCloseStory}>
              계속 거닐기
            </button>
          </article>
        </div>
      )}

      {/* Original Painting Modal */}
      {showOriginal && (
        <div className="storybook-modal-backdrop" onClick={onToggleOriginal}>
          <article className="storybook-modal wide" onClick={(e) => e.stopPropagation()}>
            <span className="story-eyebrow">ORIGINAL PAINTING</span>
            <h2>
              {world.title} ({world.artist}, {world.year})
            </h2>
            <img
              src={world.originalImageUrl}
              alt={`${world.title} 원본 명화`}
              className="original-painting-img"
            />
            <button className="pill-btn active" onClick={onToggleOriginal}>
              그림 속으로 돌아가기
            </button>
          </article>
        </div>
      )}

      {/* Artwork Description Modal */}
      {showAbout && (
        <div className="storybook-modal-backdrop" onClick={onToggleAbout}>
          <article className="storybook-modal" onClick={(e) => e.stopPropagation()}>
            <span className="story-eyebrow">ABOUT THIS WORLD</span>
            <h2>{world.title}</h2>
            <p className="story-body">{world.description}</p>
            <p className="story-tip">
              언덕 위 벤치에 앉아 밤하늘을 올려다보거나, 마을 집 앞과 교회 첨탑 곁을 천천히 걸어보세요.
            </p>
            <button className="pill-btn active" onClick={onToggleAbout}>
              닫기
            </button>
          </article>
        </div>
      )}
    </>
  )
}
