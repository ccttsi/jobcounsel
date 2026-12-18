# ALBARUSH (알바러시) — Original IP Manifest

- **작품명**: ALBARUSH (알바러시)
- **버전**: v1.0 (2026-12-05)
- **성격**: 100% 오리지널 8비트 도트 하이브리드 타이쿤 웹게임 · 비공식 직업흥미·역량 체험 콘텐츠
- **저작권·지재권 선언 (CONSTITUTION.md 제1조)**:
  - 외부 유료·저작권 제한 에셋 복제 0건 (하단 §4 원장의 검증된 CC0 1.0 / SIL OFL 1.1 에셋만 사용).
  - 워크넷(고용24), 홀랜드 SDS/VPI, Strong, MBTI 등 기존 표준화 심리검사 문항의 복사·번안 0건.
  - 모든 텍스트, 6개 매장 세계관, 90개 상황·미니게임 이벤트, 3초 워밍업 문항, 8비트 칩튠 신디사이저 악보, 16×16 프로시저럴 캐릭터·사장님 스프라이트, 24×24 도트 로고 3안은 알바러시(ALBARUSH)를 위해 순수 창작되었다.

## 1. 오리지널 도트 로고 시안 3종 (24×24 Pixel Grid SVG)

| 시안 | 파일 | 콘셉트 | 구성 요소 |
|---|---|---|---|
| **A안 (기본 주력)** | `albarush/logo-mark.svg` | 번개 타임카드 (A-Bolt) | 픽셀 타임카드 프레임 + 번개형 도트 'A' + 우상단 코인 반짝임 |
| **B안** | `albarush/logo-concept-b.svg` | 러시 호출벨 (Rush Bell) | 카운터 호출벨 돔 + 초침 바늘 + 좌측 3줄 스피드 잔상 |
| **C안** | `albarush/logo-concept-c.svg` | 번화가 가게 간판 (Pixel Shopfront) | 줄무늬 픽셀 차양 지붕 + 24H LED 전광판 + 코인 슬롯 |

- 4단계 스플래시 인트로(`albarush/launch.js`)는 GPU `transform`·`opacity` 전용 스냅 애니메이션으로 A/B/C 3종 모두 즉시 재생 가능하다.

## 2. 오리지널 코드·데이터 자산 목록

| 계층 | 파일 | 창작 내용 |
|---|---|---|
| 계약·이벤트버스 | `albarush/core/contracts.js` | FSM 상태·데이터 스키마·EventBus |
| 60fps 엔진 | `albarush/core/engine.js` | 90초 러시 페이싱·12종 아케이드 메커닉·정산 보스전·스냅샷 복구 |
| 도트 렌더러 | `albarush/art/pixel-renderer.js` | 16×16 커스텀 존/제인·6인 사장님·6개 매장 인테리어·오실로스코프 |
| 8비트 오디오 | `albarush/audio/chiptune.js` | 순수 Web Audio API 절차적 합성 (BGM 5종 + SFX 8종) |
| 매장·워밍업 데이터 | `albarush/data/stores/store-1~6.json`, `tutorial-gen.json` | 6개 매장 × 15개 이벤트(총 90개) + 3초 적응형 워밍업 트리 |
| 채점·필터 | `albarush/core/profiler.js`, `functions/api/albarush-score.js` | 복합 RIASEC/KSA 산출 + 4층 어뷰징 필터 + 2026 최저시급(10,320원) 비교 |

## 3. 비공식 체험 고지 및 법정 수치 출처

- 2026년 대한민국 법정 최저시급 `10,320원`(고용노동부 고시 기준)은 공공 사실정보(저작권법 제7조 비보호)로서 정산 비교 기준에 사용된다.
- 영수증 하단에 비공식 체험 리포트 고지 문구를 상시 노출한다.


## 최종 로고 확정 및 상업적 오리지널 도트 에셋 선언 (2026-12-05)
- **공식 확정 로고**: **B안 «러시 호출벨 (Rush Bell)»** (`albarush/logo-mark.svg`, `24×24` 오리지널 도트 SVG + 정수배 최근접 이웃 렌더링 PNG `albarush-icon-48/96/192/512.png`). 로딩 스플래시(`albarush/launch.js`)와 헤더 호버 애니메이션(`arBellRing`)의 기본 자산으로 확정.
- **상업적 수익창출 가능 100% 오리지널 도트 에셋 라이브러리 (`albarush/art/pixel-assets.js`)**: 외부 이미지·스프라이트·타일셋·유료/CC-BY 에셋 0건. 6인 사장님 `24×24` 대화 초상화, 탈의실 대기실 배경, 6개 매장별 고유 인테리어 및 24종 구역별 픽셀 가구/소품, `960×440` 도트 번화가 6개 상점 외관, 비주얼 노벨 대화 스테이지를 모두 순수 Canvas 2D 절차적 코드로 창작하여 저작권·지적재산권 침해 없이 추후 자유로운 상업화·수익창출이 가능하다.

---

## 4. 외부 레퍼런스 · 폰트 · 팔레트 라이선스 원장 (도트마스터 기준, 2026-12-07 검증)

| 에셋/폰트/라이브러리 | 버전·파일 | 원본 URL | 라이선스 | 가공 여부 |
|---|---|---|---|---|
| **Resurrect 64 (팔레트)** | 28색 부분집합 (`albarush/art/palette.json`, `palette.js`) | https://lospec.com/palette-list/resurrect-64 | 저자 Kerrie Lake 상업 사용 명시 허용 | 28색 부분집합 선별 · 70/30 채도 규칙 적용 |
| **Galmuri11 / Galmuri14** | `galmuri.css` (jsDelivr CDN) | https://github.com/quiple/galmuri | SIL OFL 1.1 (`albarush/fonts/OFL-NOTICE.txt`) | 미수정 (정수 px 렌더) |
| **Press Start 2P** | Google Fonts CDN | https://fonts.google.com/specimen/Press+Start+2P | SIL OFL 1.1 (`albarush/fonts/OFL-NOTICE.txt`) | 미수정 (예약 폰트명 보존) |
| **Silkscreen** | Google Fonts CDN | https://fonts.google.com/specimen/Silkscreen | SIL OFL 1.1 (`albarush/fonts/OFL-NOTICE.txt`) | 미수정 |
| **자체 오디오 엔진** | `albarush/audio/chiptune.js` + `assets/audio/bgm/*.wav` | 순수 Web Audio API + 16-bit 절차적 합성 | 100% 자체 창작 (외부 원음 0건) | 6매장 라이트모티프·크로스페이드·보이스 블립 자체 제작 |
| **Kenney RPG Urban Pack** | `albarush/assets/kenney/rpg_urban.png` (16×16, 17KB) | https://kenney.nl/assets/rpg-urban-pack | CC0 1.0 Universal (`assets/kenney/LICENSE-CC0.txt`) | 번화가 아스팔트·가로수·가로등·벤치·행인·매장 입구 문·도심 손님 12종(6종×좌우) 활용 |
| **Kenney Tiny Town** | `albarush/assets/kenney/tiny_town.png` (16×16, 5KB) | https://kenney.nl/assets/tiny-town | CC0 1.0 Universal (`assets/kenney/LICENSE-CC0.txt`) | 매장 출입문·코너 화분·외곽 소품 활용 |

### 제외 항목 확인 (0건 사용)
- ⚠️ 라이선스 미표기 Lospec 팔레트(`Endesga 32`, `Sweetie 16`, `PICO-8` 상표): **사용 0건**
- ⛔ `easings.net` 소스코드(GPL-3.0): **복사 0건** (표준 수학 이징 수식 직접 작성)
- ⛔ Liberated Pixel Cup(CC BY-SA 3.0 + GPL 3.0) 및 Freesound NC 음원: **사용 0건**
- ℹ️ Kenney Roguelike Characters (CC0): 실화면 QA 결과 중세 판타지(방패·갑옷) 화풍이 현대 도심 알바 콘셉트와 어긋나 제외하고 자체 제작 현대 도트 주인공·6인 사장님 스프라이트 유지


## 2026-12-17 — Hi-Bit 16/32-bit Pixel Art Overhaul (`/albarush/assets/pixel/*.png`)
- **자산 목록 (22개 PNG · 총 ~380.5 KB)**:
  - 플레이어 스프라이트(2): `player_male.png`, `player_female.png` (`64×84` RGBA, 64색 양자화)
  - 사장님 개별 스프라이트(6) & 초상화(6): `boss_r/i/a/s/e/c.png` (`64×84` RGBA), `portrait_boss_r/i/a/s/e/c.png` (`64×64` RGBA)
  - 배경·디오라마(8): `locker_bg.png` (`240×240`), `street_diorama.png` (`480×240`), `interior_store_1~6.png` (`400×212`, 96색 인덱스 PNG — 4번 가게 동네 북&펫라운지 포함 전 6매장 완성)
- **출처·권리**: 100% 자체 생성(Antigravity 내장 Nano Banana `image-generator` 16종 개별 원화 + Python Pillow 코너 플러드필 크로마키·마젠타 프린지 제거·정밀 픽셀 양자화, 폴백 0건). 제3자 저작물·캐릭터·로고·트레이싱 0건, 상업적 이용 가능.
- **2026-12-18 보강 에셋**: 정산 영수증 도트 등급 인장 4종(`albarush/assets/pixel/stamp_s/a/b/c.png`, `64×64` RGBA, 내장 나노바나나 자체 생성) 및 전용 도트 공유 카드(`albarush/assets/og-card.png`, `1200×630`).
