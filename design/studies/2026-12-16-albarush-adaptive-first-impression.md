# 2026-12-16 — 알바러시 «적응형 첫인상(스플래시 · 캐릭터 설정 · 번화가 도트맵)» 개편 기록

## 1. 목적 (네온작업 #5)
- 데스크톱에서 모바일 전용 문구(«화면을 탭하면 바로 입장합니다»)가 그대로 노출되던 스플래시와 첫인상 안내를 입력 장치(`pointer: coarse` vs `pointer: fine`)에 맞게 적응형으로 재설계한다.

## 2. 주요 변경
- **스플래시(`albarush/launch.js`)**: 로고 캐비닛 확대(`clamp(132px, 20vw, 168px)`), 기기별 입장 문구 분기(데스크톱 `클릭하거나 Space · Enter로 바로 출근` / 터치 `화면을 탭해 바로 출근`), `Space`/`Enter`/`Escape` 키보드 즉시 입장, `44px` 접근성 버튼, GPU `transform`/`opacity` 전용 모션 및 `prefers-reduced-motion` 준수.
- **첫 화면 & 번화가(`albarush/index.html`, `albarush/albarush.css`, `albarush/app.js`)**: 입력 모드 배지(`#inputModePill`), 첫인상 1줄 안내(`.ar-hero-sub`), 번화가 도트맵 적응형 안내(`#streetGuideHint`)를 추가하고 기존 0-스크롤 캐비닛 및 체크포인트 22~23 Kenney 도트·매대 확대를 그대로 보존.
