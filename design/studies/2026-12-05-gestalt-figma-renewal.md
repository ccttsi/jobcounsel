# 2026-12-05 — 일다리 · 두루모두 · 랜도파이 Figma 연동 및 Gestalt 리뉴얼 연구 노트

## 참고한 레퍼런스와 멈춘 지점 (§0-4)
- **Contra Labs Frontier Design Benchmark** (`contralabs.com/frontierdesign` — Variant **Gestalt** · Golden Gallery · Slop Detector): AI slop(대칭 3열 카드, 의미 없는 eyebrow 라벨, 반복 화살표, 기본 남색/보라 그라데이션)을 배제하는 원리와 시각 위계 기준만 추상화했다. 특정 브리프 화면이나 코드를 복제하지 않았다.
- **Minimal Gallery / Siteinspire / Mobbin / GOV.UK Design System / Godly / Codrops**: 인쇄물 타이포 대비(`Noto Serif KR` + `IBM Plex Sans KR` + `JetBrains Mono`), 1px 헤어라인 구획, 관보형 더블 룰, 하드웨어 콘솔 배색의 원리만 차용하고 모든 토큰·레이아웃·모션은 저장소 기준(`DESIGN.md` §−2, §2)으로 직접 설계했다.
- **Figma 시안 파일**: `https://www.figma.com/design/fNmZ49tkgU9LFsIj8tLrvd` (3개 전용 페이지: `01 · 일다리 (ILDARI)`, `02 · 두루모두 (DURUMODU)`, `03 · 랜도파이 (LANDOFY)`).

## 사이트별 물성 분리 및 주요 변경
1. **일다리 (`desk/`) — Editorial Workbench**:
   - 따뜻한 아카이브 종이(`#f6f3ec`) + 리넨 작업면(`#fcfbf7`) + 딥 파인(`#14534a`) 단일 강조.
   - `Noto Serif KR` 에디토리얼 헤드라인, `:focus-within` `scaleX` 언더라인 커맨드 시트, 알약 배지를 폐기한 `01~04` 헤어라인 빠른 상담 인덱스, 좌측 3px 파인 라인 트랜스크립트, `1.6fr : 1fr` 비대칭 분할.
2. **두루모두 (`durumodu/`) — Executive Statutory Gazette & Ledger**:
   - 관보 에디션 띠(`제2026-1205호`), 2줄 대형 `Noto Serif KR` 900 헤드라인 베이스라인 리빌, 한국형 2칸 임원실 결재란(`적법성 지수` | `최종 결재` 이중 테두리 주홍 낙관 도장 + 충격파 링 `dmStampRing`).
   - GPU `transform` 기반 스프링 슬라이딩 탭 잉크 레일(`#dm-tab-ink`), 데스크톱 세로 칼럼 룰 분할, 위반 항목 좌측 주홍 커튼(`scaleY`) 호버·터치 물리 분리.
3. **랜도파이 (`landofy/`) — Kinetic Analog Studio Console**:
   - 아노다이징 차콜(`#101214`) + 밀드 패널(`#16191d`) + 리세스 입력 베이(`#0b0d0f`) + 시그널 라임(`#c6ff33`) 단일 포인트(네온 글로우 0).
   - 상단 스튜디오 텔레메트리 + 3바 미니 GPU 이퀄라이저(`.lf-eq`), 클릭 임펄스 턴테이블 조그 휠(`.lf-vinyl-wrap.nudge`), 메커니컬 키캡 샘플 스위치(`.lf-preset-btn`), 3D 원근 틸트 호버(`.lf-tool-card`).

## 모션 안무 (GPU 합성 속성 전용 · `prefers-reduced-motion` 존중)
- **대형 타이포그래피·시차 등장**: 일다리(`.desk-title` 베이스라인 마스크 리빌 + 잉크 룰 `scaleX` 드로우 + `01~04` 빠른 상담 4단 스태거), 두루모두(`.dm-masthead::after` 중앙 전개 룰 → `.dm-doc-h1` 베이스라인 리빌 → 리드/메타 시차 등장 → `.dm-stamp` 낙관 착지), 랜도파이(`.lf-entry-hero .lf-card-title` 마스크 리빌).
- **절제된 앰비언트 호흡(3사이트 고유 물성·실루엣·모션 축 완전 분리 · 순수 CSS GPU 전용, 상시 JS 루프 0)**:
  - **일다리 (`desk/`) — 해상도별 이중 디테일 실물 시트 + 폴리리듬 라이브 차트**: 데스크탑(`>=768px`)에서는 `clamp(210px, 24vw, 316px)`의 넉넉한 중심 오브젝트로 `640×448` 가독성 시트(`sheet-*.png` · 축 라벨 `현실·탐구·예술·사회·진취` / 범례 캡션 인쇄)를 표시하고, `<768px` 모바일에서는 `<picture>`로 간결 텍스트바 모형(`sheet-*-sm.png`)으로 자동 전환해 답답함을 제거. 전 요소 음수 지연·서로소 주기(`2.3s~5.3s`) 라이브 차트 4종 18s 순환.
  - **두루모두 (`durumodu/`) — 와이드 오픈 법령 검수 스테이지 & 해상도별 이중 디테일**: 데스크탑(`>=1120px`)에서는 `308×204px` 오픈 스테이지에 `132×164px` 가독성 법령 문서(`doc-*.png` · `표준 근로계약서 제1조~제4조` 등 실제 한국어 조문 인쇄)가 블루 광학 레이저로 스캔된 뒤 가운데 빈 초록 원(`○`, `74px`, 우상단 `102px` 퇴장) / 투명 빨간 엑스(`✕`, 좌하단 `102px` 퇴장)로 이동하며, `<768px` 모바일에서는 `<picture>`로 간결 텍스트바 모형(`doc-*-sm.png`)과 축약 트레이 라벨로 자동 전환.
  - **랜도파이 (`landofy/`) — 회전 아날로그 스튜디오 콘솔**: 상단 3바 미니 GPU EQ(`.lf-eq`) + 턴테이블 원형 LP 바이닐(`.lf-vinyl` 24s 저속 회전 + 클릭 조그 휠 너지).
- **호버 vs 클릭/터치 물리 분리**: `@media (hover: hover)`에서는 상단/좌측 헤어라인 드로우(`.dm-folder-tab::before`, `.dm-issue::before`, `.qchip::after`)·부유(`translate3d(0, -1.5px/-2px, 0)`)·글라이드(`translate3d(4~5px, 0, 0)`), `:active`에서는 즉각적 물리 눌림(`translate3d(0, 1.5~2px, 0) scale(0.96~0.98)`, 75ms) 후 탄력 복귀.

