import type { CircleCollider } from './types'

export function resolveCollisions(
  pos: { x: number; z: number },
  playerRadius: number,
  colliders: CircleCollider[],
  worldHalfSize: number
): void {
  // World boundary clamp (keep player within the scenic valley)
  const limit = worldHalfSize - 12
  if (pos.x < -limit) pos.x = -limit
  if (pos.x > limit) pos.x = limit
  if (pos.z < -limit) pos.z = -limit
  if (pos.z > limit) pos.z = limit

  for (const c of colliders) {
    const dx = pos.x - c.x
    const dz = pos.z - c.z
    const minDist = playerRadius + c.radius
    const distSq = dx * dx + dz * dz
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.001
      const push = minDist - dist
      pos.x += (dx / dist) * push
      pos.z += (dz / dist) * push
    }
  }
}
