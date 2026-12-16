# 2026-12-17 — 알바러시(ALBARUSH) Hi-Bit 도트 전면 리빌드 기록

## 1. 목적
- 기존 절차적 JS 사각형(`fillRect`) 렌더링의 평면적 밀도 한계를 해소하고, 16-bit/32-bit JRPG 캐릭터 스프라이트(셀아웃 외곽선·4단계 색조 시프트 음영)와 촘촘한 디오라마 매장 밀도로 전면 개편한다.

## 2. 파이프라인 & 아키텍처
- **원천 제작**: Antigravity 내장 Nano Banana(`image-generator`)로 100% 오리지널 픽셀 원화 11종 생성(`player_male`, `player_female`, `bosses_sheet_a/b`, `locker_bg`, `street_diorama`, `interior_store_1/2/3/5/6`). `interior_store_4`(동네 북&펫라운지)는 내장 할당량(429) 도달로 임시 핸드크래프트 320×170 픽셀로 구성(추후 나노바나나3/Gemini API로 1장 교체 가능).
- **정밀 픽셀화(Python Pillow)**: 코너 플러드필 크로마키 + 2회 마젠타 프린지 제거 + 정수 픽셀 BOX 다운샘플 + 48~64색 팔레트 양자화로 총 22개 PNG를 **212.8 KB**로 압축.
- **엔진 연동(`albarush/art/`)**:
  - `sprite-loader.js`: 22개 Hi-Bit PNG 프리로딩, `imageSmoothingEnabled = false` 정수 좌표 렌더링, 캐시된 오프스크린 휘도 보존 리컬러링(`getRecoloredPlayerCanvas`)으로 기존 의상·헤어·하의 커스터마이징 100% 유지.
  - `pixel-renderer.js` · `pixel-assets.js`: 캐릭터·사장님·초상화·탈의실·2×3 번화가 디오라마·6개 매장 내부에 Hi-Bit PNG 패스트패스 적용(로딩 중 폴백 보존, 60fps 유지).
