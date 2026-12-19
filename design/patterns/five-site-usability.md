# 다섯 사이트 디자인 시스템 — 정체성 분리 · 사용성 규격 통합

> **정본 위치**: `design/patterns/five-site-usability.md` · 공용 스타일시트: [`assets/family-usability.css`](../../assets/family-usability.css)
> **원칙(네온작업 #7)**: 다섯 사이트의 색·서체·물성(정체성)은 절대 하나로 합치지 않는다. 공통화는 오직 **사용성 규격**에만 둔다.

## 1. 다섯 사이트 고유 물성 (절대 보존)

| 사이트 | 주소 | 고유 물성·톤 | 대표 색·서체 |
|---|---|---|---|
| **위트 (WITW)** | `witw.pages.dev` | 도록·자기 흰빛 · 편집 저널 | 자기 `#fbfbf9` · 잉크 남색 · 황동 · Noto Serif KR |
| **일다리 (ILDARI)** | `ildari.pages.dev` | Nordic Daylight 실무 데스크 | 쿨 미스트 `#eff3f8` · 브릿지 코발트 `#1e56c5` · Plus Jakarta Sans |
| **랜도파이 (LANDOFY)** | `landofy.pages.dev` | 옵시디언 합격 스튜디오 | 옵시디언 `#0a0b0d` · 볼트 라임 `#c8ff2e` · Space Grotesk / Mono |
| **두루모두 (DURUMODU)** | `durumodu.pages.dev` | 대표자 인사·노무 법령 관보 | 한지 크림 `#f6f0e4` · 주홍 인장 `#b3261e` · Hahmlet / IBM Plex Mono |
| **알바러시 (ALBARUSH)** | `albarush.pages.dev` | 8비트 도트 하이브리드 타이쿤 | 크림 `#fffdf7` · 민트 `#18a999` · 골드 `#f4b829` · 둥근모 / Galmuri |

## 2. 공통 사용성 규격 (`@layer jc-usability`)

`assets/family-usability.css`는 CSS Cascade Layer(`@layer jc-usability`)로 선언되어, 각 사이트의 비계층(unlayered) 정체성 스타일이 언제나 우선한다.

1. **샘플·체험 배지 (`.jc-sample-badge`)**: 샘플 데이터·체험 모드를 명확히 고지하되 사이트 강조색(`--acc`·`--lime`·`--seal`)을 그대로 상속한다.
2. **하단 가림 방지 (`.jc-safe-bottom` · `--jc-bottom-safe`)**: `calc(76px + env(safe-area-inset-bottom, 0px))`로 플로팅 버튼·다이얼 뒤 콘텐츠 가림을 차단한다.
3. **모바일 줄바꿈·44px 터치 (`.jc-tap` · `.jc-wrap-safe` · `.jc-num`)**: 인터랙티브 요소 최소 `44×44px`, `word-break: keep-all; overflow-wrap: anywhere;`, 숫자 칸 `tabular-nums`·`nowrap`.
4. **빈·로딩·오류 상태 (`.jc-state[data-kind="empty|loading|error"]`)**: 로딩은 GPU `opacity` 펄스만 사용하며 `prefers-reduced-motion: reduce`에서 정지한다.
5. **가로 넘침·포커스 안전망 (`.jc-clip-x` · `:focus-visible`)**: 390px·1280px 기준 `overflowX <= 0`, 키보드 초점 링 유지.
