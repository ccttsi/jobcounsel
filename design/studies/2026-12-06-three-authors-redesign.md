# 2026-12-06 — 일다리 · 두루모두 · 랜도파이 3인 3색 독립 물성 리디자인 연구 노트

## 배경 및 문제 진단
- 기존 리뉴얼에서 `desk/`(일다리)와 `durumodu/`(두루모두)가 동일한 따뜻한 베이지 바탕(`#f5f1e8` vs `#f4f1ea`), 동일한 `Noto Serif KR + IBM Plex Sans KR + JetBrains Mono` 폰트 조합, 동일한 1단 3슬롯 마스트헤드와 2~3px 평면 헤어라인을 공유해 «쌍둥이 페이지 · AI 템플릿» 인상을 주었다.
- `landofy/`(랜도파이) 역시 같은 폰트 축과 평면 헤더·입력창 문법을 공유해 개성이 충분히 갈라지지 않았다.

## 참고한 디자인 계보와 멈춘 지점 (§0-4)
- **일다리 (`desk/`) — Nordic / Seoul Daylight Workspace App**: 현대 생산성 앱(부유형 순백 시트, 쿨 미스트 바탕, 라운드 세그먼트 필, 100% 산세리프)의 공간 비례와 명도 계층 원리만 추상화했다. 특정 앱의 화면·아이콘·코드는 복제하지 않았다.
- **두루모두 (`durumodu/`) — Korean Statutory Broadsheet & Print Press**: 전통 활판 관보·GOV.UK 행정 인쇄물의 2단 제호판(상단 콜로폰 띠 + 중앙 제호판), `0px` 직각 조판, 그림자 0, 2중 먹선 원리만 차용했다.
- **랜도파이 (`landofy/`) — Industrial Audio Hardware Rack**: Dieter Rams / Braun 및 현대 신시사이저 하드웨어 콘솔의 리세스 OLED 창, 물리 키캡 베벨(`border-bottom: 3px`), 톤암 포함 턴테이블 랙 모듈 원리만 추상화했다.

## 3사이트 완전 분리 대조표 (공유 시각 DNA 0%)

| 축 | 일다리 (`desk/`) | 두루모두 (`durumodu/`) | 랜도파이 (`landofy/`) |
|---|---|---|---|
| **기본 테마·바탕** | 라이트 · 쿨 미스트 `#eff3f8` + 순백 `#ffffff` | 라이트 · 관보지 `#f6f0e4` + 원장지 `#fdfaf3` | 다크 · 아노다이징 `#0a0b0d` (라이트: 브라운 그레이 `#ddded9`) |
| **강조색** | 브릿지 코발트 `#1e56c5` | 먹색 `#181410` + 주홍 낙관 `#b3261e` | 볼트 라임 `#c8ff2e` + 코랄 LED `#ff5c38` |
| **타이포그래피** | `Plus Jakarta Sans` + `Noto Sans KR` + `Fira Code` (세리프 0) | `Hahmlet` + `Nanum Gothic` + `IBM Plex Mono` | `Space Grotesk` + `Gothic A1` + `Space Mono` |
| **모서리·표면** | 소프트 라운드 `10~20px` + 필 `999px` + 은은한 부유 그림자 | 엄격한 직각 `0px` + 그림자 0 + 3px/이중 먹선 | 머신드 `6~12px` + 리세스 OLED 우물 + 물리 키캡 베벨 |
| **상단 크롬** | 64px 순백 부유형 앱 바 + 라운드 필 신호 | 2단 관보 마스트헤드(상단 콜로폰 띠 + 중앙 제호판) | 풀와이드 하드웨어 트랜스포트 레일 + 리세스 OLED EQ |
| **매크로 레이아웃** | 좌 순백 부유 워크스페이스 시트 : 우 쿨 미스트 칩 드로어 | 중앙 1200px 관보 브로드시트 + 폴더 인덱스 탭 + 2단 원장 | 좌 독립 턴테이블·시퀀서 랙(336px) : 우 하드웨어 입력·패드 베이 |
| **앰비언트 시그니처** | 쿨 화이트 4종 라이브 차트 시트(`sheet-*.png` 재렌더) | 무테두리 블루 레이저 스캐너 + 빈 초록 원 `○` / 빨간 `✕` | 대형 회전 LP 플래터 + 톤암 SVG + OLED 3바 EQ |

## 실측 검증 결과
- `validate_repo.py --only css,js,motion,anchor,shell,text,expose`: `desk/*`, `durumodu/*`, `landofy/*` **오류 0건** (기존 `main`의 `albarush/` 제외).
- Playwright 실화면(`1280×800` · `390×844` × 라이트/다크): 3사이트 모두 콘솔 오류 `0`, 가로 넘침 `0px`, `desk` `d4` 라벨 겹침 `0px`, 기능 스모크(`desk` 탭 전환, `durumodu` 샘플 7건 검출·탭 전환, `landofy` 샘플 1클릭·트랙 2 이동) 전부 정상 통과.
