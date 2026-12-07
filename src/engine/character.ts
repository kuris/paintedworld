import * as THREE from 'three'

export interface StorybookCharacter {
  group: THREE.Group
  update: (time: number, speed: number, isRunning: boolean, isSitting: boolean) => void
}

/**
 * Cozy storybook traveler with a cobalt cloak, ochre scarf, rounded hat,
 * and a tiny warm hand lantern.
 */
export function buildStorybookCharacter(): StorybookCharacter {
  const group = new THREE.Group()

  const cloakMat = new THREE.MeshStandardMaterial({ color: '#274c77', roughness: 0.85 })
  const scarfMat = new THREE.MeshStandardMaterial({ color: '#e5b24c', roughness: 0.8 })
  const skinMat = new THREE.MeshStandardMaterial({ color: '#f3d5b5', roughness: 0.75 })
  const hatMat = new THREE.MeshStandardMaterial({ color: '#1b2c48', roughness: 0.85 })
  const bootMat = new THREE.MeshStandardMaterial({ color: '#3b2920', roughness: 0.9 })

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

  // Tiny warm lantern carried on the right side
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshBasicMaterial({ color: '#ffd975' })
  )
  lanternBulb.position.set(0.36, 0.72, 0.22)
  bodyGroup.add(lanternBulb)

  const lanternLight = new THREE.PointLight('#ffcf66', 0.9, 6.5, 1.8)
  lanternLight.position.set(0.36, 0.72, 0.22)
  bodyGroup.add(lanternLight)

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
