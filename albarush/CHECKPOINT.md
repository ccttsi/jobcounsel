# ALBARUSH (알바러시) — 개발 체크포인트 기록

## Checkpoint 1 — 완료 (`main` 머지 & `witw` 연결)
- **품질 기준 문서 3종 확정**: `ART_STYLE.md`(2025–2027 Hi-Bit · Resurrect 64 32색 · 0px CLS), `GAME_FEEL.md`(0.06s 히트스톱 · 트라우마 셰이크 · 0.08s 점멸 · 16비트 WAV ±10% 피치), `NARRATIVE_BIBLE.md`(Trade-off & 1~2줄 압축 대사).
- **튜토리얼 화면 리뉴얼**: `html { scrollbar-gutter: stable; }` + 고정 2컬럼 코지 브리핑 캐비닛(`0.0px` 좌우·상하 흔들림), 진행 램프·출근 체크보드·카운터 소품·단축키(`Space`/`1~4`).
- **커스터마이징 & 출근 화면 리뉴얼**: 바운스 바닥선 돌파 버그 수정(0px 침범), Hi-Bit `24×32` 캐릭터·사장님 스프라이트, `#secOpening` 2컬럼 라이브 미리보기 타임카드 캐비닛.
- **6개 매장 고유 평면도 & 테마 미니게임**: 6개 매장별 고유 공간 동선·건축·24종 통합 워크스테이션, 시그니처 미니게임 우선 덱, 매장 테마 도트 미니게임 아레나, Game Feel(히트스톱·트라우마 셰이크·흰색 점멸·스쿼시&스트레치), 정전 스포트라이트 버그 수정.
- **UI & 선명도 정비**: 상단 바 버튼 높이 `40px` 통일, 분류/게이지 미니게임 한글 HTML 카드 분리, 전 캔버스 `2×` 백킹 해상도.
- **16비트 WAV 오디오 전면 교체**: `16bits-audio` MCP로 BGM 5종 + SFX 10종 16비트 PCM WAV 생성(`assets/audio/`) 및 Web Audio `AudioBufferSourceNode` + ±10% 피치 랜덤화 엔진 교체.
- **`witw` 대문 연결**: `index.html` `#sisterDock` 4번째 자매 서비스로 알바러시(`https://albarush.pages.dev/`) 연결.

## Checkpoint 2 — 완료 (2025–2027 Hi-Bit 실시간 번화가 & 스카이 토글)
- **실시간 시계 연동 4단계 하늘 (`getSkyPhase`)**: 새벽(`dawn`, 05~08시) · 낮(`day`, 08~17시) · 노을(`sunset`, 17~20시) · 심야(`night`, 20~05시) Bayer 디더링 스카이 + 구름/별/달 + `#skyModeBtn` 실시간/미리보기 전환 버튼.
- **리얼 한국 번화가 파노라마 (`drawDowntownStreet`, `960×480` @ `2px` 도트 그리드)**: 서울 스카이라인 & 남산타워, 전봇대·늘어진 전선, 골목·자판기·가로수·자전거 거치대·가로등으로 분리된 6개 한국 상점 입면, 점자블록 인도, 횡단보도 & 보행신호등, 주행 배달 스쿠터·택시(야간 헤드라이트), 보행자 4명, 노을/심야 물웅덩이 네온 반사광, 호버/선택 골든 레티클.

---

## 다음 업데이트 큐 (Follow-up Checkpoints)
- **Checkpoint 3**: 시프트 피버 게이지(0~100%) + 6개 가게별 고유 필살기(Rush Skill, `[E]`) + `32×32` Hi-Bit 사장님 초상화 고도화.
- **Checkpoint 4**: `NARRATIVE_BIBLE.md` 기준 워밍업·6개 매장 대사 1~2줄 압축 및 모든 선택지 Gain/Cost Trade-off 리라이트.
