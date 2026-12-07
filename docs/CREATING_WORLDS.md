# 신규 명화 월드 제작 가이드

## 1. CLI로 기본 월드 생성

```bash
npm run world:create -- cafe-terrace
```

생성된 `worlds/cafe-terrace/` 폴더에는 12개의 JSON 설정 파일이 포함됩니다.

- `world.json`: 작품 메타데이터, 기본 렌더링 프리셋(`impasto` 등), 초기 카메라/명화 구도
- `palette.json`: 하늘, 언덕, 길, 건물, 물, 다리 등 작품 고유 색상 팔레트
- `terrain.json`: 지형 높이 특징(`hill`, `ridge`, `basin`), 산책로(`pathPoints`), 연못(`water`)
- `layout.json`: 건물(`cottage`, `church`, `bridge`, `bench`, `lantern`), 나무(`cypresses`, `oliveTrees`, `willows`), 수풀/수련 배치
- `atmosphere.json`: 소용돌이 속도, 달/해 위치, 구름, 반딧불이, 나비 수
- `rendering.json`: 회화 효과 세부 파라미터 및 영역별 강도
- `lighting.json`, `characters.json`, `interactions.json`, `story.json`, `audio.json`, `credits.json`

## 2. 검증 및 미리보기

```bash
npm run world:validate -- cafe-terrace
npm run world:preview -- cafe-terrace
```

브라우저에서 `/?world=cafe-terrace` 또는 상단 **갤러리** / **World Maker**를 열어 팔레트 추출, 오브젝트 배치, 렌더링 프리셋을 실시간으로 조율하고 JSON으로 내보낼 수 있습니다.
