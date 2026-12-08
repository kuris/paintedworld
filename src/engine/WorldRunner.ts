import * as THREE from 'three'
import { buildAtmosphere } from './atmosphere'
import { WorldAudio } from './audio'
import { buildStorybookCharacter } from './character'
import { resolveCollisions } from './collision'
import { buildSky } from './sky'
import { buildTerrain } from './terrain'
import type { CameraMode, InteractionSpot, PaintingWorldConfig, QualityPreset, RenderStyle } from './types'
import { buildVegetation } from './vegetation'
import { buildVillage } from './village'
import { impastoUniforms } from './impastoShader'
import { PainterlyPostProcessor } from './painterlyPost'

export interface WorldCallbacks {
  onNearbyInteraction: (spot: InteractionSpot | null) => void
  onTelemetry: (fps: number) => void
}

export class WorldRunner {
  private config: PaintingWorldConfig
  private container: HTMLElement
  private renderer: THREE.WebGLRenderer
  private postProcessor: PainterlyPostProcessor
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private audio: WorldAudio
  private elapsedTime = 0

  private cameraMode: CameraMode = 'third'
  private renderStyle: RenderStyle = 'oil'
  private intensity01 = 0.85
  private autoWalk = false
  private isSitting = false
  private activeBench: InteractionSpot | null = null
  private touchVec = { x: 0, y: 0 }

  private playerPos: THREE.Vector3
  private playerYaw: number
  private camYaw: number
  private camPitch = 0.18
  private smoothCamPos = new THREE.Vector3()
  private smoothCamLook = new THREE.Vector3()

  private keys = new Set<string>()
  private dragging = false
  private lastMouse = { x: 0, y: 0 }
  private rafId = 0
  private autoWalkIndex = 0
  private disposed = false
  private lastFps = 60
  private colliderCount = 0
  private characterGroupRef: THREE.Group | null = null

  constructor(container: HTMLElement, config: PaintingWorldConfig, callbacks: WorldCallbacks) {
    this.container = container
    this.config = config

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.08
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.appendChild(this.renderer.domElement)
    this.postProcessor = new PainterlyPostProcessor(
      this.renderer,
      container.clientWidth,
      container.clientHeight
    )

    this.scene = new THREE.Scene()
    this.scene.background = new THREE.Color(config.palette.skyDeep)
    this.scene.fog = new THREE.FogExp2(config.palette.fogColor, config.lighting.fogDensity)

    this.camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / container.clientHeight,
      0.1,
      220
    )

    // Lighting
    this.scene.add(
      new THREE.AmbientLight(config.lighting.ambientColor, config.lighting.ambientIntensity)
    )
    this.scene.add(
      new THREE.HemisphereLight(
        config.lighting.hemiSky,
        config.lighting.hemiGround,
        config.lighting.hemiIntensity
      )
    )
    const moonLight = new THREE.DirectionalLight(
      config.lighting.moonColor,
      config.lighting.moonIntensity
    )
    moonLight.position.set(...config.sky.moonPosition)
    moonLight.castShadow = true
    moonLight.shadow.mapSize.set(1024, 1024)
    moonLight.shadow.camera.near = 10
    moonLight.shadow.camera.far = 160
    const d = 55
    moonLight.shadow.camera.left = -d
    moonLight.shadow.camera.right = d
    moonLight.shadow.camera.top = d
    moonLight.shadow.camera.bottom = -d
    this.scene.add(moonLight)

    // World Systems
    const sky = buildSky(config)
    const terrain = buildTerrain(config)
    const village = buildVillage(config)
    const vegetation = buildVegetation(config)
    const atmosphere = buildAtmosphere(config)
    const character = buildStorybookCharacter(config.character)

    this.scene.add(sky.group, terrain.group, village.group, vegetation.group, atmosphere.group, character.group)

    this.renderStyle = config.rendering.preset
    this.intensity01 = config.rendering.intensity
    this.postProcessor.setStyle(this.renderStyle)
    this.postProcessor.setIntensity(this.intensity01)
    impastoUniforms.u_impasto.value = this.renderStyle === 'impasto' ? this.intensity01 : 0.0
    impastoUniforms.u_paintStyle.value = config.sky.style === 'impressionist-day' ? 1.0 : 0.0
    this.cameraMode = config.player.defaultCamera

    const colliders = [...village.colliders, ...vegetation.colliders]
    this.colliderCount = colliders.length
    this.characterGroupRef = character.group
    this.audio = new WorldAudio(config)

    // Initial player placement
    const { x, z, yaw } = config.initialPlayer
    this.playerPos = new THREE.Vector3(x, config.terrain.heightAt(x, z), z)
    this.playerYaw = yaw
    this.camYaw = yaw
    this.smoothCamPos.set(x - Math.sin(yaw) * 6, this.playerPos.y + 3.2, z - Math.cos(yaw) * 6)
    this.smoothCamLook.set(x, this.playerPos.y + 1.5, z)

    // Input listeners
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('resize', this.onResize)
    const dom = this.renderer.domElement
    dom.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)

    let lastTime = performance.now()
    let elapsed = 0
    let frames = 0
    let fpsAccum = 0
    let lastNearbyId: string | null = null

    const tick = (now: number) => {
      if (this.disposed) return
      this.rafId = requestAnimationFrame(tick)

      const dt = Math.min(0.05, (now - lastTime) / 1000)
      lastTime = now
      elapsed += dt

      frames++
      fpsAccum += dt
      if (fpsAccum >= 0.5) {
        this.lastFps = Math.round(frames / fpsAccum)
        callbacks.onTelemetry(this.lastFps)
        frames = 0
        fpsAccum = 0
      }

      // Movement input
      let moveX = this.touchVec.x
      let moveY = this.touchVec.y
      if (this.keys.has('w') || this.keys.has('arrowup')) moveY += 1
      if (this.keys.has('s') || this.keys.has('arrowdown')) moveY -= 1
      if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1
      if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1

      const isRunning = this.keys.has('shift')
      let speed = 0

      if (this.isSitting && (Math.abs(moveX) > 0.1 || Math.abs(moveY) > 0.1)) {
        this.isSitting = false
        this.activeBench = null
      }

      if (!this.isSitting) {
        if (Math.abs(moveX) > 0.05 || Math.abs(moveY) > 0.05) {
          const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw))
          const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw))
          const dir = new THREE.Vector3()
            .addScaledVector(forward, moveY)
            .addScaledVector(right, moveX)
            .normalize()
          speed = isRunning ? config.player.runSpeed : config.player.walkSpeed
          this.playerPos.x += dir.x * speed * dt
          this.playerPos.z += dir.z * speed * dt
          const targetYaw = Math.atan2(dir.x, dir.z)
          let diff = targetYaw - this.playerYaw
          while (diff > Math.PI) diff -= Math.PI * 2
          while (diff < -Math.PI) diff += Math.PI * 2
          this.playerYaw += diff * Math.min(1, dt * 10)
        } else if (this.autoWalk) {
          const pts = config.terrain.pathPoints
          const [tx, tz] = pts[this.autoWalkIndex]
          const dx = tx - this.playerPos.x
          const dz = tz - this.playerPos.z
          const dist = Math.hypot(dx, dz)
          if (dist < 1.8) {
            this.autoWalkIndex = (this.autoWalkIndex + 1) % pts.length
          } else {
            speed = 3.2
            this.playerPos.x += (dx / dist) * speed * dt
            this.playerPos.z += (dz / dist) * speed * dt
            const targetYaw = Math.atan2(dx, dz)
            this.playerYaw += (targetYaw - this.playerYaw) * Math.min(1, dt * 4)
            this.camYaw += (targetYaw + Math.PI - this.camYaw) * Math.min(1, dt * 1.4)
          }
        }

        resolveCollisions(this.playerPos, 0.55, colliders, config.terrain.size * 0.5)
        let groundY = config.terrain.heightAt(this.playerPos.x, this.playerPos.z)
        let onBridge = false

        // Walk smoothly over arched bridges (and stay inside bridge handrails)
        for (const b of config.buildings) {
          if (b.kind === 'bridge') {
            const cosR = Math.cos(-b.rotationY)
            const sinR = Math.sin(-b.rotationY)
            const lx = (this.playerPos.x - b.x) * cosR - (this.playerPos.z - b.z) * sinR
            const lz = (this.playerPos.x - b.x) * sinR + (this.playerPos.z - b.z) * cosR
            const sc = b.scale ?? 1.0
            const halfSpan = 8.35 * sc
            const halfW = 1.25 * sc
            if (Math.abs(lx) <= halfSpan && Math.abs(lz) <= halfW + 0.35) {
              onBridge = true
              const clampedLz = Math.max(-halfW, Math.min(halfW, lz))
              if (clampedLz !== lz) {
                const invCos = Math.cos(b.rotationY)
                const invSin = Math.sin(b.rotationY)
                this.playerPos.x = b.x + lx * invCos - clampedLz * invSin
                this.playerPos.z = b.z + lx * invSin + clampedLz * invCos
              }
              const t = lx / (16.5 * sc)
              const bridgeY = config.terrain.heightAt(b.x, b.z) + Math.cos(t * Math.PI) * 1.95 * sc + 0.1
              if (bridgeY > groundY) groundY = bridgeY
            }
          }
        }

        // Prevent walking into pond water when not on the bridge
        const w = config.terrain.water
        if (!onBridge && w?.enabled && groundY < w.level + 0.08) {
          const dx = this.playerPos.x - w.centerX
          const dz = this.playerPos.z - w.centerZ
          const normR = Math.hypot(dx / w.radiusX, dz / w.radiusZ) || 0.01
          const pushScale = 0.88 / Math.min(normR, 0.87)
          this.playerPos.x = w.centerX + dx * pushScale
          this.playerPos.z = w.centerZ + dz * pushScale
          groundY = Math.max(w.level + 0.1, config.terrain.heightAt(this.playerPos.x, this.playerPos.z))
        }

        this.playerPos.y += (groundY - this.playerPos.y) * Math.min(1, dt * 14)

        if (speed > 0.5) {
          this.audio.playFootstep(elapsed, isRunning)
        }
      }

      // Character transform & animation
      character.group.visible = this.cameraMode === 'third'
      character.group.position.copy(this.playerPos)
      character.group.rotation.y = this.playerYaw
      character.update(elapsed, speed, isRunning, this.isSitting)

      // Smooth camera positioning
      const targetCamPos = new THREE.Vector3()
      const targetLook = new THREE.Vector3()

      if (this.isSitting && this.activeBench?.lookAt) {
        targetCamPos.set(this.playerPos.x, this.playerPos.y + 1.45, this.playerPos.z)
        targetLook.set(...this.activeBench.lookAt)
      } else if (this.cameraMode === 'first') {
        targetCamPos.set(this.playerPos.x, this.playerPos.y + 1.65, this.playerPos.z)
        targetLook.set(
          targetCamPos.x - Math.sin(this.camYaw) * Math.cos(this.camPitch) * 10,
          targetCamPos.y + Math.sin(this.camPitch) * 10,
          targetCamPos.z - Math.cos(this.camYaw) * Math.cos(this.camPitch) * 10
        )
      } else {
        const dist = this.cameraMode === 'scenic' ? 1.5 : 5.8
        const height = this.cameraMode === 'scenic' ? 2.4 : 2.9
        targetCamPos.set(
          this.playerPos.x + Math.sin(this.camYaw) * dist,
          Math.max(
            config.terrain.heightAt(
              this.playerPos.x + Math.sin(this.camYaw) * dist,
              this.playerPos.z + Math.cos(this.camYaw) * dist
            ) + 1.1,
            this.playerPos.y + height - Math.sin(this.camPitch) * 2.2
          ),
          this.playerPos.z + Math.cos(this.camYaw) * dist
        )
        targetLook.set(
          this.playerPos.x - Math.sin(this.camYaw) * 4,
          this.playerPos.y + 1.4 + Math.sin(this.camPitch) * 3.5,
          this.playerPos.z - Math.cos(this.camYaw) * 4
        )
      }

      const camLerp = Math.min(1, dt * 7.5)
      this.smoothCamPos.lerp(targetCamPos, camLerp)
      this.smoothCamLook.lerp(targetLook, camLerp)
      this.camera.position.copy(this.smoothCamPos)
      this.camera.lookAt(this.smoothCamLook)

      // Nearby interaction spot check + church bell proximity
      let nearest: InteractionSpot | null = null
      let nearestDist = Infinity
      for (const spot of config.interactions) {
        const dSpot = Math.hypot(this.playerPos.x - spot.x, this.playerPos.z - spot.z)
        if (dSpot < spot.radius && dSpot < nearestDist) {
          nearest = spot
          nearestDist = dSpot
        }
        if (spot.kind === 'church' && dSpot < 13) {
          this.audio.playChurchBell(elapsed)
        }
      }
      if ((nearest?.id ?? null) !== lastNearbyId) {
        lastNearbyId = nearest?.id ?? null
        callbacks.onNearbyInteraction(nearest)
      }

      // Animate living painting world
      this.elapsedTime = elapsed
      sky.update(elapsed, dt)
      terrain.update(elapsed)
      village.update(elapsed, this.playerPos)
      vegetation.update(elapsed)
      atmosphere.update(elapsed, dt)

      this.postProcessor.render(this.scene, this.camera, elapsed)
    }

    this.rafId = requestAnimationFrame(tick)
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode
  }

  setAutoWalk(on: boolean): void {
    this.autoWalk = on
    if (on) this.isSitting = false
  }

  setAudioEnabled(on: boolean): void {
    this.audio.setEnabled(on)
  }

  setTouchInput(x: number, y: number): void {
    this.touchVec = { x, y }
  }

  sitOnBench(spot: InteractionSpot): void {
    if (!spot.seatPos) return
    this.autoWalk = false
    this.isSitting = true
    this.activeBench = spot
    this.playerPos.set(
      spot.seatPos[0],
      this.config.terrain.heightAt(spot.seatPos[0], spot.seatPos[2]),
      spot.seatPos[2]
    )
    if (spot.seatYaw !== undefined) {
      this.playerYaw = spot.seatYaw
      this.camYaw = spot.seatYaw + Math.PI
    }
  }

  goToClassicViewpoint(): void {
    const cv = this.config.classicView
    this.autoWalk = false
    this.isSitting = false
    this.playerPos.set(cv.x, this.config.terrain.heightAt(cv.x, cv.z), cv.z)
    this.playerYaw = cv.yaw + Math.PI
    this.camYaw = cv.yaw
    this.camPitch = cv.pitch
  }

  setRenderStyle(style: RenderStyle): void {
    this.renderStyle = style
    this.postProcessor.setStyle(style)
    impastoUniforms.u_impasto.value = style === 'impasto' ? this.intensity01 : 0.0
  }

  setPainterlyIntensity(percent: number): void {
    this.intensity01 = Math.max(0, Math.min(1, percent / 100))
    this.postProcessor.setIntensity(this.intensity01)
    impastoUniforms.u_impasto.value = this.renderStyle === 'impasto' ? this.intensity01 : 0.0
  }

  setQualityPreset(quality: QualityPreset): void {
    const dpr =
      quality === 'low' ? 0.75 : quality === 'medium' ? 1.0 : quality === 'high' ? Math.min(window.devicePixelRatio, 1.5) : Math.min(window.devicePixelRatio, 2.0)
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight)
    this.postProcessor.setSize(this.container.clientWidth, this.container.clientHeight)
  }

  capturePostcard(): string {
    this.postProcessor.render(this.scene, this.camera, this.elapsedTime)
    return this.renderer.domElement.toDataURL('image/png')
  }

  /**
   * Captures a clean, UI-less reference screenshot from the world's classic viewpoint
   * (used by the Autonomous Evaluation Engine).
   */
  captureReferenceView(): string {
    const prevPos = this.camera.position.clone()
    const prevQuat = this.camera.quaternion.clone()
    const prevCharVis = this.characterGroupRef?.visible ?? true

    const cv = this.config.classicView
    if (this.characterGroupRef) this.characterGroupRef.visible = false
    this.camera.position.set(cv.x, cv.y, cv.z)
    const lookTarget = new THREE.Vector3(
      cv.x - Math.sin(cv.yaw) * Math.cos(cv.pitch) * 18,
      cv.y + Math.sin(cv.pitch) * 18,
      cv.z - Math.cos(cv.yaw) * Math.cos(cv.pitch) * 18
    )
    this.camera.lookAt(lookTarget)
    this.postProcessor.render(this.scene, this.camera, this.elapsedTime)
    const dataUrl = this.renderer.domElement.toDataURL('image/png')

    if (this.characterGroupRef) this.characterGroupRef.visible = prevCharVis
    this.camera.position.copy(prevPos)
    this.camera.quaternion.copy(prevQuat)
    return dataUrl
  }

  getQualityTelemetry(): { fps: number; colliderCount: number; hasPath: boolean; worldSize: number } {
    return {
      fps: this.lastFps,
      colliderCount: this.colliderCount,
      hasPath: this.config.terrain.pathPoints.length >= 2,
      worldSize: this.config.terrain.size,
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.key.toLowerCase())
  }

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase())
  }

  private onPointerDown = (e: PointerEvent) => {
    this.dragging = true
    this.lastMouse = { x: e.clientX, y: e.clientY }
  }

  private onPointerMove = (e: PointerEvent) => {
    if (!this.dragging) return
    const dx = e.clientX - this.lastMouse.x
    const dy = e.clientY - this.lastMouse.y
    this.lastMouse = { x: e.clientX, y: e.clientY }
    this.camYaw -= dx * 0.0045
    this.camPitch = Math.max(-0.55, Math.min(0.85, this.camPitch - dy * 0.004))
  }

  private onPointerUp = () => {
    this.dragging = false
  }

  private onResize = () => {
    if (!this.container) return
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight)
    this.postProcessor.setSize(this.container.clientWidth, this.container.clientHeight)
  }

  dispose(): void {
    this.disposed = true
    cancelAnimationFrame(this.rafId)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('resize', this.onResize)
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    this.audio.dispose()
    this.postProcessor.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
