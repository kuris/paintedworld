import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StorybookUI } from './components/StorybookUI'
import { WorldMaker } from './editor/WorldMaker'
import { WorldRunner } from './engine/WorldRunner'
import type { CameraMode, InteractionSpot, PaintingWorldConfig, RenderStyle } from './engine/types'
import { loadAllWorlds } from './engine/world-loader/worldLoader'
import { WorldGallery } from './gallery/WorldGallery'

export const App: React.FC = () => {
  const initialWorlds = useMemo(() => loadAllWorlds(), [])
  const [worlds, setWorlds] = useState<PaintingWorldConfig[]>(initialWorlds)

  const requestedId = new URLSearchParams(window.location.search).get('world')
  const [activeWorld, setActiveWorld] = useState<PaintingWorldConfig>(
    () => initialWorlds.find((w) => w.id === requestedId) ?? initialWorlds[0]
  )

  const mountRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<WorldRunner | null>(null)

  const [fps, setFps] = useState(60)
  const [audioOn, setAudioOn] = useState(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>(activeWorld.player.defaultCamera)
  const [renderStyle, setRenderStyle] = useState<RenderStyle>(activeWorld.rendering.preset)
  const [painterlyIntensity, setPainterlyIntensity] = useState(
    Math.round(activeWorld.rendering.intensity * 100)
  )
  const [autoWalk, setAutoWalk] = useState(false)
  const [nearbySpot, setNearbySpot] = useState<InteractionSpot | null>(null)
  const [activeStory, setActiveStory] = useState<InteractionSpot | null>(null)
  const [showOriginal, setShowOriginal] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const [showGallery, setShowGallery] = useState(false)
  const [showEditor, setShowEditor] = useState(false)
  const [postcardSaved, setPostcardSaved] = useState(false)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    setCameraMode(activeWorld.player.defaultCamera)
    setRenderStyle(activeWorld.rendering.preset)
    setPainterlyIntensity(Math.round(activeWorld.rendering.intensity * 100))
    setAutoWalk(false)
    setNearbySpot(null)
    setActiveStory(null)

    const runner = new WorldRunner(el, activeWorld, {
      onNearbyInteraction: setNearbySpot,
      onTelemetry: setFps,
    })
    runner.setQualityPreset(activeWorld.rendering.quality)
    runner.setAudioEnabled(audioOn)
    runnerRef.current = runner

    return () => {
      runner.dispose()
      runnerRef.current = null
    }
    // Re-create runner only when activeWorld changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWorld])

  const handleToggleAudio = useCallback(() => {
    setAudioOn((prev) => {
      const next = !prev
      runnerRef.current?.setAudioEnabled(next)
      return next
    })
  }, [])

  const handleChangeCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode)
    runnerRef.current?.setCameraMode(mode)
  }, [])

  const handleChangeStyle = useCallback((style: RenderStyle) => {
    setRenderStyle(style)
    runnerRef.current?.setRenderStyle(style)
  }, [])

  const handleIntensityChange = useCallback((val: number) => {
    setPainterlyIntensity(val)
    runnerRef.current?.setPainterlyIntensity(val)
  }, [])

  const handleToggleAutoWalk = useCallback(() => {
    setAutoWalk((prev) => {
      const next = !prev
      runnerRef.current?.setAutoWalk(next)
      return next
    })
  }, [])

  const handleClassicView = useCallback(() => {
    setAutoWalk(false)
    runnerRef.current?.goToClassicViewpoint()
  }, [])

  const handleSavePostcard = useCallback(() => {
    const dataUrl = runnerRef.current?.capturePostcard()
    if (!dataUrl) return
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = `painted-world-${activeWorld.id}.png`
    link.click()
    setPostcardSaved(true)
    window.setTimeout(() => setPostcardSaved(false), 2200)
  }, [activeWorld.id])

  const handleInteract = useCallback((spot: InteractionSpot) => {
    if (spot.kind === 'bench') {
      setAutoWalk(false)
      runnerRef.current?.sitOnBench(spot)
    }
    setActiveStory(spot)
  }, [])

  const handleJoystick = useCallback((x: number, y: number) => {
    runnerRef.current?.setTouchInput(x, y)
  }, [])

  const handleSelectWorld = useCallback((world: PaintingWorldConfig) => {
    setActiveWorld(world)
    setShowGallery(false)
  }, [])

  const handleApplyEditor = useCallback((updated: PaintingWorldConfig) => {
    setWorlds((prev) => prev.map((w) => (w.id === updated.id ? updated : w)))
    setActiveWorld(updated)
  }, [])

  const handleRegisterWorld = useCallback((newWorld: PaintingWorldConfig) => {
    setWorlds((prev) =>
      prev.some((w) => w.id === newWorld.id)
        ? prev.map((w) => (w.id === newWorld.id ? newWorld : w))
        : [...prev, newWorld]
    )
    setActiveWorld(newWorld)
  }, [])

  const handleCaptureReference = useCallback(() => {
    const r = runnerRef.current
    if (!r) return null
    return {
      imageUrl: r.captureReferenceView(),
      telemetry: r.getQualityTelemetry(),
    }
  }, [])

  return (
    <main className="painted-world-shell">
      <div ref={mountRef} className="world-canvas-mount" />
      <StorybookUI
        world={activeWorld}
        fps={fps}
        audioOn={audioOn}
        cameraMode={cameraMode}
        renderStyle={renderStyle}
        painterlyIntensity={painterlyIntensity}
        autoWalk={autoWalk}
        nearbySpot={nearbySpot}
        activeStory={activeStory}
        showOriginal={showOriginal}
        showAbout={showAbout}
        postcardSaved={postcardSaved}
        onToggleAudio={handleToggleAudio}
        onChangeCamera={handleChangeCamera}
        onChangeStyle={handleChangeStyle}
        onChangeIntensity={handleIntensityChange}
        onToggleAutoWalk={handleToggleAutoWalk}
        onClassicView={handleClassicView}
        onSavePostcard={handleSavePostcard}
        onToggleOriginal={() => setShowOriginal((v) => !v)}
        onToggleAbout={() => setShowAbout((v) => !v)}
        onOpenGallery={() => setShowGallery(true)}
        onOpenEditor={() => setShowEditor((v) => !v)}
        onInteract={handleInteract}
        onCloseStory={() => setActiveStory(null)}
        onJoystick={handleJoystick}
      />

      {showGallery && (
        <WorldGallery
          worlds={worlds}
          activeWorldId={activeWorld.id}
          onSelectWorld={handleSelectWorld}
          onClose={() => setShowGallery(false)}
          onOpenEditor={(w) => {
            setActiveWorld(w)
            setShowGallery(false)
            setShowEditor(true)
          }}
        />
      )}

      {showEditor && (
        <WorldMaker
          world={activeWorld}
          onApply={handleApplyEditor}
          onRegisterWorld={handleRegisterWorld}
          onCaptureReference={handleCaptureReference}
          onClose={() => setShowEditor(false)}
        />
      )}
    </main>
  )
}
