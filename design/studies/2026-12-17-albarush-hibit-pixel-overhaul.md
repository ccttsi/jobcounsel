# 2026-12-17 — 알바러시(ALBARUSH) Hi-Bit 도트 전면 리빌드 기록

## 1. 목적
- 기존 절차적 JS 사각형(`fillRect`) 렌더링의 평면적 밀도 한계를 해소하고, 16-bit/32-bit JRPG 캐릭터 스프라이트(셀아웃 외곽선·4단계 색조 시프트 음영)와 촘촘한 디오라마 매장 밀도로 전면 개편한다.

## 2. 파이프라인 & 아키텍처
- **원천 제작**: Antigravity 내장 Nano Banana(`image-generator`)로 **전 16종 100% 오리지널 픽셀 원화** 개별 생성(플레이어 남/여 2종, 사장님 6인 전원 개별 원화 `boss_r/i/a/s/e/c`, 탈의실 `locker_bg`, 2×3 번화가 `street_diorama`, 4번 가게 동네 북&펫라운지 `interior_store_4` 포함 전 6개 매장 내부 — 임시 폴백 0건).
- **정밀 픽셀화(Python Pillow)**: 코너 샘플링 플러드필 크로마키 + 2회 외곽 마젠타 프린지 제거 + 정수 픽셀 BOX 다운샘플 + 64~96색 팔레트 양자화로 고밀도 업그레이드(`64×84` 캐릭터·`64×64` 초상화·`240×240` 탈의실·`480×240` 번화가·`400×212` 매장 6종), 총 22개 PNG **380.5 KB**로 압축.
- **엔진 연동(`albarush/art/`)**:
  - `sprite-loader.js`: 22개 Hi-Bit PNG 프리로딩, `imageSmoothingEnabled = false` 정수 좌표 렌더링, 캐시된 오프스크린 휘도 보존 리컬러링(`getRecoloredPlayerCanvas`)으로 기존 의상·헤어·하의 커스터마이징 100% 유지.
  - `pixel-renderer.js` · `pixel-assets.js`: 캐릭터·사장님·초상화·탈의실·2×3 번화가 디오라마·6개 매장 내부에 Hi-Bit PNG 패스트패스 적용(로딩 중 폴백 보존, 60fps 유지).
