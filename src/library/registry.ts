export type HybridRepresentation =
  | 'procedural-mesh'
  | 'textured-mesh'
  | 'painterly-billboard'
  | 'layered-vegetation'
  | 'artwork-texture'
  | 'hybrid-3d'

export interface LibraryObjectEntry {
  id: string
  label: string
  category: 'architecture' | 'vegetation' | 'water'
  kind: string
  representation: HybridRepresentation
  defaultScale: number
  defaultCollisionRadius: number
}

/**
 * Shared Procedural & Hybrid Object Library registry used by both WorldRunner and WorldMaker.
 */
export const OBJECT_LIBRARY: LibraryObjectEntry[] = [
  { id: 'cottage', label: '유럽풍 집', category: 'architecture', kind: 'cottage', representation: 'procedural-mesh', defaultScale: 1.0, defaultCollisionRadius: 2.8 },
  { id: 'church', label: '교회와 첨탑', category: 'architecture', kind: 'church', representation: 'procedural-mesh', defaultScale: 1.15, defaultCollisionRadius: 4.3 },
  { id: 'bridge', label: '일본식 아치 다리', category: 'architecture', kind: 'bridge', representation: 'textured-mesh', defaultScale: 1.15, defaultCollisionRadius: 0 },
  { id: 'bench', label: '정원 벤치', category: 'architecture', kind: 'bench', representation: 'procedural-mesh', defaultScale: 1.0, defaultCollisionRadius: 1.1 },
  { id: 'lantern', label: '산책로 가로등', category: 'architecture', kind: 'lantern', representation: 'procedural-mesh', defaultScale: 1.0, defaultCollisionRadius: 0.45 },
  { id: 'willow', label: '버드나무 (Hybrid 3D)', category: 'vegetation', kind: 'willow', representation: 'hybrid-3d', defaultScale: 1.0, defaultCollisionRadius: 0.85 },
  { id: 'cypress', label: '사이프러스', category: 'vegetation', kind: 'cypress', representation: 'procedural-mesh', defaultScale: 1.0, defaultCollisionRadius: 1.1 },
  { id: 'oak', label: '참나무 (Layered)', category: 'vegetation', kind: 'oak', representation: 'layered-vegetation', defaultScale: 1.1, defaultCollisionRadius: 0.7 },
  { id: 'birch', label: '자작나무 (Layered)', category: 'vegetation', kind: 'birch', representation: 'layered-vegetation', defaultScale: 1.0, defaultCollisionRadius: 0.6 },
  { id: 'cherry', label: '벚나무 (Layered)', category: 'vegetation', kind: 'cherry', representation: 'layered-vegetation', defaultScale: 1.05, defaultCollisionRadius: 0.7 },
  { id: 'maple', label: '단풍나무 (Layered)', category: 'vegetation', kind: 'maple', representation: 'layered-vegetation', defaultScale: 1.05, defaultCollisionRadius: 0.7 },
  { id: 'shrub', label: '정원 수풀/관목', category: 'vegetation', kind: 'shrub', representation: 'layered-vegetation', defaultScale: 1.0, defaultCollisionRadius: 0.5 },
]
