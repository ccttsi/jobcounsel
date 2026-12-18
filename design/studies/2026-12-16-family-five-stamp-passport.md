# 2026-12-16 — WITW 패밀리 «5종 정복 스탬프 여권» 설계 기록

## 1. 목적 (네온작업 #8)
- 위트(WITW)·일다리(ILDARI)·랜도파이(LANDOFY)·두루모두(DURUMODU)·알바러시(ALBARUSH) 다섯 사이트를 하나의 가족 여정으로 연결해, 로그인이나 서버 저장 없이 5종 방문 스탬프를 모으고 5/5 완주 시 정복 인증서(PNG)와 공유 문구를 발급한다.

## 2. 기술·사용성 설계
- **무서버 크로스 도메인 동기화**: 각 사이트가 별도 `*.pages.dev` 출처로 배포되므로 `localStorage(jc_family_stamps_v1)`와 아웃바운드 여권 링크의 5비트 마스크(`?jst=0..31`)를 병합하고 도착 즉시 `history.replaceState`로 URL을 정리한다.
- **비침해 배치**: 플로팅 트리거(`.jfs-fab`)를 좌하단(`14px`)에 두어 위트 우하단 형광펜·비서 FAB와 충돌하지 않으며, 위트 좌하단 «상담 플로우» 단추(`.jcf-launch`)가 있는 페이지에서는 그 위(`bottom: calc(14px + 56px + 8px)`)로 올려 두 단추가 겹치지 않게 한다(`.jfs-has-deckfab`, 2026-12-19 검수 수리). 집중 보기(`data-jc-imm`)·모드 시트(`data-jc-modeov`)·둘러보기(`data-jc-tour`)·알바러시 근무 화면(`#secWork`/`#secOpen`/`#secTutorial`)에서는 자동 숨김 처리한다.
- **접근성·모션**: 모든 버튼·링크 최소 `44×44px`, `role="dialog"` + `Escape` 닫기, GPU `transform`/`opacity` 전용 및 `prefers-reduced-motion` 준수.
