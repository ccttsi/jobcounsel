# 위트 대문 «오늘의 상담 숫자 카드» & «브리핑 드럼 연동» 설계 기록 (2026-12-16)

- **트리거**: `네온작업` #2(위트 오늘의 상담 숫자 카드) · #3(위트 브리핑 드럼 연동) (노션 `43814d0e-f550-81ce-941d-f7e02ba46148`)
- **대상**: `assets/hub-live.css`, `assets/hub-live.js`, `assets/brieftick.js`, `index.html` (데이터 폴더 `*/data/`·`data/legal-constants.json` 미수정)

## 1. 구현 구조
- **단일 네트워크 이벤트 공유**: 기존 `assets/brieftick.js`가 불러오는 `./briefing/data/briefing.json` 응답을 `jc-briefing-ready` 커스텀 이벤트로 공유해 중복 호출 없이 대문 드럼과 상담 숫자 카드를 동시에 갱신한다.
- **오늘의 상담 숫자 카드 (`#counselNums`)**:
  - 모든 수치·출처·시행 예정일은 저장소 내 검증된 브리핑 JSON(`briefing/data/archive/2026-07-15.json` · `2026-03-13.json` · `briefing/data/briefing.json`)에서 동적으로 읽어 `assets/`에 법정 금액을 중복 하드코딩하지 않는다(헌법 제2조·`validate_repo --only legal` 준수).
  - 1번 카드(2027년 최저임금 10,700원)는 KST 기준 `2027-01-01`까지 실시간 D-day를 계산해 표시하고, 시행일 이후에는 자동으로 «2027년 시행 중»으로 전환된다.
  - 고정 높이 스왑 영역(`min-height: 112px`)으로 카드가 바뀌어도 아래 «오늘의 직업상담 통찰» 카드가 0px 흔들리지 않는다.
- **브리핑 드럼 연동 (`JC_NAV.syncBriefing` · `JC_NAV.goTo`)**:
  - `TOOLS.length` 개수를 건드리지 않고 기존 `briefing` 드럼 칸을 오늘 브리핑 날짜·헤드라인으로 실시간 갱신하며, 카드의 «드럼 브리핑» 단추로 드럼을 브리핑 칸으로 즉시 회전시킬 수 있다.

## 2. 디자인·모션 가드레일 (DESIGN §-2 · §2)
- 대문의 자기 흰빛 + 잉크 남색 + 황동 톤을 그대로 따르며, 네온·흐림(`backdrop-filter`)·이모지·관성 화살표·대문자 eyebrow 0건.
- 전환·애니메이션은 `transform`·`opacity` 전용(GPU 합성 60fps+), 모든 버튼 44×44px 터치 규격 충족, 정지·집중 보기(`data-jc-imm`)·모드 시트(`data-jc-modeov`)·OS 모션 줄이기 시 자동 회전 즉시 정지.
