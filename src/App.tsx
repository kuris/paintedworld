import React, { useCallback, useEffect, useRef, useState } from 'react'
import { StorybookUI } from './components/StorybookUI'
import { WorldRunner } from './engine/WorldRunner'
import type { CameraMode, InteractionSpot, RenderStyle } from './engine/types'
import { STARRY_NIGHT_WORLD } from './worlds/starryNight'

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null)
  const runnerRef = useRef<WorldRunner | null>(null)

  const [fps, setFps] = useState(60)
  const [audioOn, setAudioOn] = useState(false)
  const [cameraMode, setCameraMode] = useState<CameraMode>('third')
  const [renderStyle, setRenderStyle] = useState<RenderStyle>('oil')
  const [painterlyIntensity, setPainterlyIntensity] = useState(85)
  const [autoWalk, setAutoWalk] = useState(false)
  const [nearbySpot, setNearbySpot] = useState<InteractionSpot | null>(null)
  const [activeStory, setActiveStory] = useState<InteractionSpot | null>(null)
  const [showOriginal, setShowOriginal] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const [postcardSaved, setPostcardSaved] = useState(false)

  useEffect(() => {
    const el = mountRef.current
    if (!el) return
    const runner = new WorldRunner(el, STARRY_NIGHT_WORLD, {
      onNearbyInteraction: setNearbySpot,
      onTelemetry: setFps,
    })
    runnerRef.current = runner
    return () => {
      runner.dispose()
      runnerRef.current = null
    }
  }, [])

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
    link.download = `painted-world-${STARRY_NIGHT_WORLD.id}.png`
    link.click()
    setPostcardSaved(true)
    window.setTimeout(() => setPostcardSaved(false), 2200)
  }, [])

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

  return (
    <main className="painted-world-shell">
      <div ref={mountRef} className="world-canvas-mount" />
      <StorybookUI
        world={STARRY_NIGHT_WORLD}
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
        onInteract={handleInteract}
        onCloseStory={() => setActiveStory(null)}
        onJoystick={handleJoystick}
      />
    </main>
  )
}
