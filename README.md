# PaintedWorld Framework 1.0

명화를 보는 것에서 **명화 속을 여행하는 경험**으로 — 하나의 Three.js 회화 엔진과 데이터 기반 월드 패키지로 여러 명화·동화 속 3D 세계를 제작·탐험하는 프레임워크입니다.

## 수록 작품
1. **별이 빛나는 밤** (`worlds/starry-night`) — 빈센트 반 고흐, 1889 (기본 프리셋: `impasto` 79%)
2. **모네의 정원 — 수련 연못** (`worlds/monet-garden`) — 클로드 모네, 1899 (일본식 다리, 수련 연못, 버드나무, 나비)

## 주요 기능
- **4가지 회화 렌더링 스타일**: `Classic` / `Storybook` / `Oil Painting` (Anisotropic Kuwahara + 임파스토) / `Impasto` (월드 좌표 기반 3D 붓결 & 범프 노멀) + 실시간 강도 조절(0~100%)
- **탐험 & 카메라**: 3인칭 동화책 캐릭터 / 1인칭 / 풍경 모드, WASD + Shift 달리기, 마우스 드래그, 모바일 가상 조이스틱, 자동 산책, 다리·지형·건물 충돌 처리
- **작품 갤러리 & World Maker**: 미술관 스타일 작품 선택, 실시간 3D 편집기 및 원본 명화 팔레트 추출

## 실행 및 CLI 명령어

```bash
# 로컬 개발 서버 실행
npm run dev

# 테스트 및 프로덕션 빌드
npm test
npm run build

# 신규 월드 패키지 CLI
npm run world:create -- <world-id>
npm run world:validate -- <world-id>
npm run world:preview -- <world-id>
npm run world:build -- <world-id>
```

자세한 신규 작품 제작 가이드는 [docs/CREATING_WORLDS.md](docs/CREATING_WORLDS.md)를 참고하세요.
