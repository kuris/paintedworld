import type { PaintingWorldConfig } from './types'

export class WorldAudio {
  private music: HTMLAudioElement
  private wind: HTMLAudioElement
  private ambience: HTMLAudioElement
  private footsteps: HTMLAudioElement
  private chime: HTMLAudioElement
  private enabled = false
  private lastStepTime = 0
  private lastBellTime = 0
  private ctx: AudioContext | null = null

  constructor(config: PaintingWorldConfig) {
    this.music = new Audio(config.audio.musicUrl)
    this.music.loop = true
    this.music.volume = 0.34

    this.wind = new Audio(config.audio.windUrl)
    this.wind.loop = true
    this.wind.volume = 0.18

    this.ambience = new Audio(config.audio.ambienceUrl)
    this.ambience.loop = true
    this.ambience.volume = 0.22

    this.footsteps = new Audio(config.audio.footstepUrl)
    this.footsteps.volume = 0.24

    this.chime = new Audio(config.audio.chimeUrl)
    this.chime.volume = 0.28
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    if (on) {
      void this.music.play().catch(() => {})
      void this.wind.play().catch(() => {})
      void this.ambience.play().catch(() => {})
      if (!this.ctx && typeof AudioContext !== 'undefined') {
        this.ctx = new AudioContext()
      } else if (this.ctx?.state === 'suspended') {
        void this.ctx.resume().catch(() => {})
      }
    } else {
      this.music.pause()
      this.wind.pause()
      this.ambience.pause()
    }
  }

  playFootstep(nowSec: number, isRunning: boolean): void {
    if (!this.enabled) return
    const interval = isRunning ? 0.3 : 0.46
    if (nowSec - this.lastStepTime < interval) return
    this.lastStepTime = nowSec
    this.footsteps.currentTime = 0
    void this.footsteps.play().catch(() => {})
  }

  playChurchBell(nowSec: number): void {
    if (!this.enabled) return
    if (nowSec - this.lastBellTime < 6.5) return
    this.lastBellTime = nowSec

    if (this.ctx) {
      // Soft harmonic church bell chime
      const freqs = [293.66, 440.0, 587.33]
      const t0 = this.ctx.currentTime
      freqs.forEach((f, idx) => {
        if (!this.ctx) return
        const osc = this.ctx.createOscillator()
        const gain = this.ctx.createGain()
        osc.type = 'sine'
        osc.frequency.setValueAtTime(f, t0)
        gain.gain.setValueAtTime(0.0001, t0)
        gain.gain.exponentialRampToValueAtTime(0.045 / (idx + 1), t0 + 0.04)
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2)
        osc.connect(gain).connect(this.ctx.destination)
        osc.start(t0)
        osc.stop(t0 + 3.3)
      })
    } else {
      this.chime.currentTime = 0
      void this.chime.play().catch(() => {})
    }
  }

  dispose(): void {
    this.music.pause()
    this.wind.pause()
    this.ambience.pause()
    void this.ctx?.close().catch(() => {})
  }
}
