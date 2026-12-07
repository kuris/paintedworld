import * as THREE from 'three'
import { makeGouacheMaterial } from './gouache'
import type { CharacterConfig } from './types'

export interface StorybookCharacter {
  group: THREE.Group
  update: (time: number, speed: number, isRunning: boolean, isSitting: boolean) => void
}

/**
 * Cozy storybook traveler with customizable gouache outfit and optional hand lantern.
 */
export function buildStorybookCharacter(cfg?: CharacterConfig): StorybookCharacter {
  const group = new THREE.Group()

  const cloakMat = makeGouacheMaterial(cfg?.cloakColor ?? '#2d588a', cfg?.cloakAccent ?? '#1d3c66', 'paper', {
    shadowBounceHex: '#20366e',
    shadowBounceIntensity: 0.32,
  })
  const scarfMat = makeGouacheMaterial(cfg?.scarfColor ?? '#edc05c', '#c79332', 'paper', {
    shadowBounceHex: '#3b375c',
    shadowBounceIntensity: 0.25,
  })
  const skinMat = makeGouacheMaterial('#f5d9ba', '#deb995', 'paper', {
    shadowBounceHex: '#323e6b',
    shadowBounceIntensity: 0.25,
  })
  const hatMat = makeGouacheMaterial(cfg?.hatColor ?? '#233a63', '#162747', 'paper', {
    shadowBounceHex: '#1c2f5e',
    shadowBounceIntensity: 0.3,
  })
  const bootMat = makeGouacheMaterial('#4f382d', '#33231b', 'paper', {
    shadowBounceHex: '#1f2d59',
    shadowBounceIntensity: 0.25,
  })

  const bodyGroup = new THREE.Group()
  group.add(bodyGroup)

  // Boots
  const bootGeo = new THREE.CapsuleGeometry(0.1, 0.16, 4, 8)
  const leftLeg = new THREE.Mesh(bootGeo, bootMat)
  leftLeg.position.set(-0.14, 0.18, 0)
  group.add(leftLeg)

  const rightLeg = new THREE.Mesh(bootGeo, bootMat)
  rightLeg.position.set(0.14, 0.18, 0)
  group.add(rightLeg)

  // Cloak / Coat
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.92, 12), cloakMat)
  cloak.position.y = 0.72
  cloak.castShadow = true
  bodyGroup.add(cloak)

  // Warm Scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 16), scarfMat)
  scarf.rotation.x = Math.PI * 0.5
  scarf.position.y = 1.15
  bodyGroup.add(scarf)

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat)
  head.position.y = 1.38
  head.castShadow = true
  bodyGroup.add(head)

  // Storybook Hat
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 14), hatMat)
  brim.position.y = 1.54
  bodyGroup.add(brim)
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), hatMat)
  crown.scale.set(1, 0.85, 1)
  crown.position.y = 1.62
  bodyGroup.add(crown)

  // Tiny warm lantern carried on the right side (when enabled)
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ffd975' })
  )
  lanternBulb.position.set(0.36, 0.72, 0.22)
  const hasLantern = cfg?.hasLantern ?? true
  lanternBulb.visible = hasLantern
  bodyGroup.add(lanternBulb)

  if (hasLantern) {
    const lanternLight = new THREE.PointLight('#ffcf66', 0.9, 6.5, 1.8)
    lanternLight.position.set(0.36, 0.72, 0.22)
    bodyGroup.add(lanternLight)
  }

  if (cfg?.scale) group.scale.setScalar(cfg.scale)

  return {
    group,
    update(time: number, speed: number, isRunning: boolean, isSitting: boolean) {
      if (isSitting) {
        bodyGroup.position.y = -0.28 + Math.sin(time * 1.5) * 0.015
        leftLeg.rotation.x = -Math.PI * 0.45
        rightLeg.rotation.x = -Math.PI * 0.45
        leftLeg.position.y = 0.22
        rightLeg.position.y = 0.22
        return
      }
      const moving = speed > 0.15
      const freq = isRunning ? 12.0 : 7.5
      const amp = moving ? (isRunning ? 0.45 : 0.28) : 0
      leftLeg.rotation.x = Math.sin(time * freq) * amp
      rightLeg.rotation.x = -Math.sin(time * freq) * amp
      leftLeg.position.y = 0.18 + Math.max(0, Math.sin(time * freq)) * (moving ? 0.06 : 0)
      rightLeg.position.y = 0.18 + Math.max(0, -Math.sin(time * freq)) * (moving ? 0.06 : 0)
      bodyGroup.position.y = moving ? Math.abs(Math.sin(time * freq)) * 0.055 : Math.sin(time * 1.8) * 0.015
      lanternBulb.scale.setScalar(1.0 + Math.sin(time * 4.2) * 0.08)
    },
  }
}
