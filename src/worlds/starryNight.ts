import type { PaintingWorldConfig } from '../engine/types'

/**
 * Van Gogh's "The Starry Night" (1889) spatial world configuration.
 * Layout is composed so standing on the western cypress overlook reveals
 * the iconic painting composition: tall swaying cypress in the foreground left,
 * glowing Saint-Rémy village & church steeple in the valley, Alpilles hills
 * on the horizon, and the swirling cobalt night sky with crescent moon above.
 */
export function starryNightHeightAt(x: number, z: number): number {
  // Gentle rolling Saint-Rémy countryside
  const gentleRoll =
    1.15 * Math.sin(x * 0.055) * Math.cos(z * 0.048) +
    0.65 * Math.cos((x - z) * 0.04)

  // Western foreground hill (cypress overlook)
  const westHill = 7.8 * Math.exp(-((x + 30) ** 2 + (z - 22) ** 2) / 520)

  // Eastern & northern Alpilles mountain ridge (horizon backdrop)
  const northRidge = 11.5 * Math.exp(-((z + 58) ** 2) / 340) * (0.75 + 0.25 * Math.sin(x * 0.08))
  const eastHill = 6.2 * Math.exp(-((x - 44) ** 2 + (z + 24) ** 2) / 600)

  // Gentle flattened valley bowl for the village so cottages sit naturally
  const villageBowl = 2.4 * Math.exp(-((x - 4) ** 2 + (z + 8) ** 2) / 480)

  return gentleRoll + westHill + northRidge + eastHill - villageBowl
}

export const STARRY_NIGHT_WORLD: PaintingWorldConfig = {
  id: 'starry-night',
  title: '별이 빛나는 밤',
  artist: '빈센트 반 고흐',
  year: '1889',
  originalImageUrl: '/assets/paintings/starry_night_1889.jpg',
  description:
    '1889년 생레미의 밤, 창밖으로 바라본 소용돌이치는 코발트빛 하늘과 황금빛 별, 어둠을 가르는 사이프러스 나무, 그리고 고요한 마을의 불빛 속을 직접 걸어 다니며 머무는 동화 같은 공간입니다.',
  palette: {
    skyDeep: '#112b6e',
    skyMid: '#1d4b9c',
    skySwirl: '#4d8fe0',
    starGold: '#ffe57a',
    moonGold: '#ffcb47',
    hillDark: '#1e3d6e',
    hillMid: '#25586b',
    hillLight: '#3c786c',
    pathEarth: '#9a8466',
    cypressDark: '#123b34',
    cypressMid: '#1f5948',
    oliveLeaf: '#457359',
    cottageWall: '#8b99b5',
    cottageRoof: '#263d6b',
    windowWarm: '#ffd566',
    churchWall: '#9aa8c4',
    churchRoof: '#223663',
    fogColor: '#1d3c7a',
  },
  terrain: {
    size: 170,
    segments: 140,
    heightAt: starryNightHeightAt,
    // Winding dirt path from the cypress overlook down through the village to the church & bench
    pathPoints: [
      [-26, 20],
      [-19, 14],
      [-12, 8],
      [-5, 2],
      [2, -3],
      [9, -7],
      [16, -12],
      [22, -18],
      [14, -24],
      [3, -20],
    ],
    pathWidth: 3.1,
  },
  sky: {
    swirlSpeed: 0.16,
    moonPosition: [44, 34, -68],
    starCount: 380,
    cloudCount: 16,
  },
  lighting: {
    ambientColor: '#6c93db',
    ambientIntensity: 1.05,
    hemiSky: '#5a8ee8',
    hemiGround: '#344d7a',
    hemiIntensity: 1.0,
    moonColor: '#ffe49e',
    moonIntensity: 1.35,
    fogDensity: 0.0072,
  },
  weather: {
    windSpeed: 1.0,
    fireflyCount: 95,
    moteCount: 180,
    mistCount: 14,
  },
  buildings: [
    // Iconic Church with tall steeple
    {
      id: 'church',
      kind: 'church',
      x: 15,
      z: -19,
      rotationY: -0.35,
      scale: 1.15,
      wallColor: '#7e8da3',
      roofColor: '#1a2742',
      collisionRadius: 4.3,
    },
    // Cozy European cottages with warm glowing windows
    { id: 'cottage-1', kind: 'cottage', x: -3, z: -11, rotationY: 0.4, scale: 1.05, wallColor: '#738299', roofColor: '#253554', collisionRadius: 2.9 },
    { id: 'cottage-2', kind: 'cottage', x: 6, z: -13, rotationY: -0.2, scale: 0.95, wallColor: '#877f70', roofColor: '#2a3752', collisionRadius: 2.7 },
    { id: 'cottage-3', kind: 'cottage', x: -10, z: -4, rotationY: 0.8, scale: 1.0, wallColor: '#697891', roofColor: '#1f2e4a', collisionRadius: 2.8 },
    { id: 'cottage-4', kind: 'cottage', x: 11, z: -2, rotationY: -0.7, scale: 1.08, wallColor: '#7e8b9c', roofColor: '#243454', collisionRadius: 2.9 },
    { id: 'cottage-5', kind: 'cottage', x: 24, z: -8, rotationY: -1.1, scale: 0.96, wallColor: '#837b6d', roofColor: '#212e47', collisionRadius: 2.7 },
    { id: 'cottage-6', kind: 'cottage', x: 2, z: -24, rotationY: 0.15, scale: 1.02, wallColor: '#6d7c94', roofColor: '#1c2942', collisionRadius: 2.8 },
    { id: 'cottage-7', kind: 'cottage', x: -14, z: -18, rotationY: 0.55, scale: 0.92, wallColor: '#7b879c', roofColor: '#263654', collisionRadius: 2.6 },
    { id: 'cottage-8', kind: 'cottage', x: 26, z: -22, rotationY: -0.6, scale: 1.0, wallColor: '#728096', roofColor: '#1f2c47', collisionRadius: 2.8 },
    // Stargazing benches
    { id: 'bench-overlook', kind: 'bench', x: -24, z: 18, rotationY: 0.65, scale: 1.0, collisionRadius: 1.1 },
    { id: 'bench-village', kind: 'bench', x: 3, z: -6, rotationY: -0.1, scale: 1.0, collisionRadius: 1.1 },
    // Warm path lanterns
    { id: 'lantern-1', kind: 'lantern', x: -19.2, z: 10.5, rotationY: 0, collisionRadius: 0.45 },
    { id: 'lantern-2', kind: 'lantern', x: -7, z: 4, rotationY: 0, collisionRadius: 0.45 },
    { id: 'lantern-3', kind: 'lantern', x: 4, z: -4, rotationY: 0, collisionRadius: 0.45 },
    { id: 'lantern-4', kind: 'lantern', x: 14, z: -13, rotationY: 0, collisionRadius: 0.45 },
    { id: 'lantern-5', kind: 'lantern', x: 19, z: -20, rotationY: 0, collisionRadius: 0.45 },
  ],
  cypresses: [
    // Iconic foreground flame-like cypresses on the western hill
    { x: -29, z: 15, height: 15.5, radius: 1.8, leanX: 0.3, leanZ: -0.2, hero: true },
    { x: -32, z: 18, height: 11.2, radius: 1.4, leanX: -0.2, leanZ: 0.1, hero: true },
    { x: -26, z: 12, height: 8.8, radius: 1.1, leanX: 0.15, leanZ: -0.1, hero: true },
    // Secondary cypresses framing the valley
    { x: -19, z: -24, height: 9.5, radius: 1.2 },
    { x: 32, z: -15, height: 10.2, radius: 1.3 },
    { x: 35, z: -26, height: 8.6, radius: 1.1 },
    { x: -36, z: -4, height: 9.8, radius: 1.25 },
  ],
  oliveTrees: [
    { x: -14, z: 18, scale: 1.1 },
    { x: -8, z: 14, scale: 0.95 },
    { x: 8, z: 8, scale: 1.15 },
    { x: 16, z: 4, scale: 1.0 },
    { x: -21, z: -9, scale: 1.2 },
    { x: -4, z: -27, scale: 1.05 },
    { x: 29, z: -4, scale: 1.1 },
    { x: 38, z: -19, scale: 1.25 },
    { x: -27, z: -18, scale: 1.15 },
    { x: 12, z: -32, scale: 1.0 },
  ],
  grassCount: 6500,
  audio: {
    musicUrl: '/assets/audio/village.ogg',
    windUrl: '/assets/audio/wind.ogg',
    footstepUrl: '/assets/audio/footsteps.ogg',
    ambienceUrl: '/assets/audio/night_ambience.ogg',
    chimeUrl: '/assets/audio/star_restore.ogg',
  },
  interactions: [
    {
      id: 'bench-overlook',
      kind: 'bench',
      title: '언덕 위 별빛 벤치',
      subtitle: '잠시 앉아 소용돌이치는 밤하늘을 바라보세요',
      body: '발아래 마을의 따뜻한 창문 불빛과 춤추듯 흔들리는 사이프러스 너머로, 고흐가 바라보았던 거대한 달과 별의 강물이 천천히 흐르고 있습니다.',
      x: -24,
      z: 18,
      radius: 3.4,
      seatPos: [-24, 0, 18],
      seatYaw: -0.62,
      lookAt: [12, 16, -24],
    },
    {
      id: 'viewpoint-classic',
      kind: 'viewpoint',
      title: '원본 명화의 구도',
      subtitle: '1889년 《별이 빛나는 밤》과 같은 시선',
      body: '왼쪽의 검은 사이프러스 나무, 언덕 아래 평화로운 마을과 뾰족한 교회 첨탑, 그리고 밤하늘을 가로지르는 11개의 별과 초승달이 한 폭의 그림처럼 겹쳐집니다.',
      x: -26,
      z: 22,
      radius: 4.0,
      lookAt: [6, 11, -18],
    },
    {
      id: 'story-cypress',
      kind: 'story',
      title: '하늘로 뻗은 사이프러스',
      subtitle: '고흐의 편지 속 이야기',
      body: '고흐는 동생 테오에게 보낸 편지에서 "사이프러스는 늘 내 마음을 사로잡는다. 그것은 마치 이집트의 오벨리스크처럼 아름다운 선과 비율을 지니고 있다"고 적었습니다.',
      x: -27.5,
      z: 14.5,
      radius: 4.2,
    },
    {
      id: 'church-bell',
      kind: 'church',
      title: '생레미의 작은 교회',
      subtitle: '은은하게 울려 퍼지는 밤의 종소리',
      body: '고흐가 고향 네덜란드의 기억을 떠올리며 그려 넣은 뾰족한 첨탑의 교회입니다. 가까이 다가가면 고요한 밤공기를 가르는 맑은 종소리가 들려옵니다.',
      x: 15,
      z: -19,
      radius: 6.8,
    },
    {
      id: 'bench-village',
      kind: 'bench',
      title: '마을 광장의 쉼터',
      subtitle: '따뜻한 창문 불빛과 반딧불이 곁에서',
      body: '어둠이 내려앉은 마을 집집마다 황금빛 등불이 켜졌습니다. 골목을 지나는 바람 소리와 풀벌레 소리에 귀를 기울이며 잠시 쉬어가세요.',
      x: 3,
      z: -6,
      radius: 3.4,
      seatPos: [3, 0, -6],
      seatYaw: -0.25,
      lookAt: [15, 7, -19],
    },
  ],
  initialPlayer: {
    x: -14.5,
    z: 9.5,
    yaw: -0.58,
  },
  classicView: {
    x: -25.5,
    y: 7.4,
    z: 22.8,
    yaw: -0.54,
    pitch: 0.14,
  },
}
