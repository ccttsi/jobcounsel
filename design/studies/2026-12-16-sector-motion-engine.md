# 세 섹터 기법 템플릿 엔진 설계 기록 (2026-12-16)

- **트리거**: `네온작업` #1 (노션 `43814d0e-f550-81ce-941d-f7e02ba46148`)
- **대상**: `assets/sector-motion.css`, `assets/sector-motion.js`, `briefing/`, `outlook/`, `emerging/` (데이터 폴더 `*/data/` 미수정)

## 1. 목적과 분업 구조
데일리브리핑·잡아웃룩·이머징 인더스트리 세 섹터는 하루 최대 2회 갱신되므로, 자료마다 연출 코드를 손으로 쓰지 않고 **자료 칸(제목·숫자·한 줄 설명·출처)만 채우면 기존 섹터 정체성을 유지한 채 기법이 자동 적용**되는 공용 템플릿 엔진(`window.JCSectorMotion`)을 구축한다.

| 섹터 | 기본 정체성(유지) | 자동 적용 기법 | 숫자·연도 없는 자료 예비 연출 |
|---|---|---|---|
| **데일리브리핑** (`briefing/`) | 조간 1면 (UnifrakturMaguntia · 3단 카드) | **타이포 슬램 (Typo Slam)** — 핵심 수치 팝·카운트업(360ms rAF) + 헤드라인 슬램 + 먹선 드로우 | `data-sm-fallback="editorial-reveal"` — 빈 수치 칸 없이 활판 헤드라인 리빌 + 먹선 드로우 |
| **잡아웃룩** (`outlook/`) | 항해 해도 (Young Serif · 나침도) | **연도 데이터 스크럽 (Year Data Scrub)** — 원문에서 검증된 연도만 추출(지어내기 0)해 44px 연도 노드·진행 바(`scaleX`)·문장 하이라이트 제공 | `data-sm-fallback="horizon-track"` — «지금 → 앞으로» 스크롤 연동 전망 흐름 바 |
| **이머징 인더스트리** (`emerging/`) | 특허 도면 시트 (Old Standard TT · 제도선) | **키네틱 마퀴 + 광학 스포트라이트** — `translate3d` 연속 마퀴(호버·포커스 시 정지) + 수치 칸 광학 강조(네온·흐림 0) | `data-sm-fallback="keyword-marquee"` — 산업 분류·주요 기관·신직무 키워드 마퀴 |

## 2. 디자인 지재권(DESIGN §0) 및 모션 가드레일(DESIGN §2)
- **지재권 경계**: 특정 매체·서비스의 시그니처 화면이나 클래스 체계를 복제하지 않고, 물리 감속(`cubic-bezier(.2, .9, .3, 1)`), 1px 헤어라인 구획, `tabular-nums` 대비 같은 일반 원리만 적용했다.
- **GPU 합성 전용**: `transform`과 `opacity`만 애니메이션한다(`width`·`height`·`inset`·`box-shadow`·`backdrop-filter` 0건).
- **정지 모드·접근성**: 44×44px `모션 정지`/`연출 켜기` 토글(`localStorage['jc-sector-motion']` 3섹터 동기화), `prefers-reduced-motion: reduce`, 집중 보기(`html[data-jc-imm]`), 백그라운드 탭(`document.hidden`)에서 모든 모션과 rAF를 즉시 정지한다.
- **모바일 390px · 하단 가림 방지**: `overflow-x: clip`과 모바일 `.wrap` 하단 `max(88px, calc(72px + env(safe-area-inset-bottom)))` 여백을 보장한다.
