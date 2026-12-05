# ALBARUSH (알바러시) — Original IP Manifest

- **작품명**: ALBARUSH (알바러시)
- **버전**: v1.0 (2026-12-05)
- **성격**: 100% 오리지널 8비트 도트 하이브리드 타이쿤 웹게임 · 비공식 직업흥미·역량 체험 콘텐츠
- **저작권·지재권 선언 (CONSTITUTION.md 제1조)**:
  - 외부 유료·무료 에셋(이미지·스프라이트·오디오·폰트 파일) 복제 0건.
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
