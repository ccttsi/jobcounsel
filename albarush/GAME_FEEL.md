# GAME_FEEL.md — ALBARUSH (알바러시) 타격감 & 16비트 오디오 절대 기준

> 이 문서는 **ALBARUSH (알바러시)**의 조작감, 시각 피드백(Juice), 사운드 파이프라인에 적용되는 절대 원칙이다.
> 모든 엔진(`core/engine.js`), 렌더러(`art/pixel-renderer.js`), 미니게임(`app.js`), 오디오(`audio/`) 수정은 본 규격을 따른다.

---

## 1. 핵심 타격감 3대 필수 규칙 (Combat & Action Juice)

### 1) 히트스톱 (Hitstop) — `0.06초 (60ms)`
- 모든 주요 타격·충돌 이벤트 발생 시 게임 월드·애니메이션·물리 스텝을 **`0.06s` (60ms) 동안 일시 정지**해 임팩트를 각인한다 (`hitstopTimer = 0.06`).
- **적용 대상**:
  - 미니게임 성공 판정(정확한 캐치·타이밍 히트·분류 확정)
  - 콤보 4연속 달성 및 피버 돌입 순간
  - 실수/오답/타임아웃 패널티 충돌 순간
  - 정산 보스전 반격 카드 적중 순간
- 히트스톱 중에도 화면 흔들림(Screen Shake)과 흰색 점멸(Hit-Flash)은 유지되어 정지된 프레임에 타격 에너지를 집중시킨다.

### 2) 화면 흔들림 (Screen Shake) — 트라우마 기반 감쇠 & 정수 픽셀 스냅
- 단순 고정 시간 랜덤 떨림 대신 **트라우마(`trauma`, 0.0 ~ 1.0)** 변수를 두고 `shake = trauma * trauma * maxOffset`의 비선형 감쇠 곡선으로 흔들림을 계산한다.
- 매 프레임 `trauma = Math.max(0, trauma - decayRate * dt)`로 감쇠한다 (`decayRate ≈ 2.8`).
- **강도 기준**:
  - 가벼운 성공 / 콤보: `trauma +0.25`, `maxOffset = 2~3px`
  - 실수 / 경고 / 패널티: `trauma +0.55`, `maxOffset = 4~6px`
  - 보스전 반격 / 타임아웃: `trauma +0.80`, `maxOffset = 6~8px`
- 캔버스 변환 오프셋은 반드시 **`Math.round()` 정수 픽셀**로 스냅해 도트 뭉개짐(서브픽셀 블러)을 방지한다.

### 3) 피격/충돌 흰색 점멸 (Hit-Flash) — `0.08초 (80ms)`
- 플레이어 실수·타임아웃·보스 피격·미니게임 오브젝트 충돌 시 대상 스프라이트를 **`0.08s` (80ms) 동안 순백(`#ffffff`) 실루엣으로 점멸**시킨다 (`flashTimer = 0.08`).
- 구현 방식: 오프스크린 캔버스에 스프라이트를 그린 뒤 `globalCompositeOperation = 'source-in'`으로 `#ffffff`를 채워 본 캔버스에 정수배 합성한다.

---

## 2. 비선형 모션 & 애니메이션 곡선 (No Linear Motion)

**모든 이동·팝업·파티클·게이지·낙하 오브젝트에서 선형(등속) 이동을 금지한다.**

1. **캐릭터 구역 이동 (`pixel-renderer.js`)**:
   - 단순 `pos += (target - pos) * dt * 8` 지수 보간이나 등속 이동 대신, 진행률 `t (0→1)` 기반의 **`easeOutCubic(t)` 또는 `easeInOutQuad(t)`** 가속·감속 곡선을 사용한다.
   - **스쿼시 & 스트레치 (Squash & Stretch)**:
     - 이동 출발 순간: 수평 스트레치 (`scaleX: 1.15, scaleY: 0.85`)
     - 구역 도착·점프 착지 순간: 착지 스쿼시 (`scaleX: 1.18, scaleY: 0.82`) 후 `easeOutBack`으로 복원
2. **파티클 & `+₩` 점수 팝업**:
   - 초기 상향 임펄스(`vy < 0`) + 중력 가속(`vy += gravity * dt`) + 수평 감속 드래그(`vx *= 0.94`)를 적용해 포물선 탄성을 준다.
3. **미니게임 오브젝트 (`app.js` `mgCanvas`)**:
   - 낙하 캐치(`reaction_catch`), 압력 게이지(`multi_gauge`), 균형(`physics_balance`), 궤도 타이밍(`rhythm_combo`) 모두 가속/감속 곡선과 충돌 시 바운스 반발력을 적용한다.
4. **UI 버튼 & 카드 피드백**:
   - 클릭/터치 시 즉각적인 눌림(`translateY(2px)`)과 해제 반동, GPU 친화 속성(`transform`, `opacity`)만 사용한다.

---

## 3. 16비트 오디오 파이프라인 (`16bits-audio` MCP 의무 사용)

- 기존의 Web Audio `OscillatorNode` 기반 밋밋한 8비트 코드 비프음(`audio/chiptune.js`의 단순 `square`/`triangle` + `setInterval` 루프)을 폐기한다.
- 모든 BGM과 SFX는 **`16bits-audio` MCP**를 직접 호출해 **16비트 PCM `.wav` (44100Hz)** 에셋으로 생성·저장하고, Web Audio API `AudioBufferSourceNode`로 디코딩해 지연 없이 재생한다.

### BGM 5종 (`albarush/assets/audio/bgm/`) — `bgm_compose` MCP 생성
| 파일명 | 사용 장면 | 권장 MCP 스타일 / 성격 |
|---|---|---|
| `bgm_street.wav` | 번화가 가게 선택 / 로비 | `style: "town"` 또는 `"shop"`, 경쾌한 미드템포 루프 |
| `bgm_work.wav` | 매장 일반 시프트 (90초 러시) | `style: "adventure"` 또는 `"shop"`, 리드미컬한 업템포 루프 |
| `bgm_fever.wav` | 4콤보 피버 2배 모드 | `style: "battle"`, 고BPM 퍼커션 강화 루프 |
| `bgm_boss.wav` | 정산 보스전 (3턴 반격) | `style: "boss"`, 긴장감 있는 마이너/하모닉 마이너 루프 |
| `bgm_receipt.wav` | 시프트 종료 정산 영수증 | `style: "menu"`, 따뜻한 해소감의 루프 |

### SFX 10종 (`albarush/assets/audio/sfx/`) — `se_gen` / `jingle_gen` MCP 생성
| 파일명 | 이벤트 | MCP 툴 / `type` |
|---|---|---|
| `sfx_tap.wav` | 버튼·선택지 클릭 | `se_gen` (`menu_select`) |
| `sfx_cancel.wav` | 닫기·취소·스킵 | `se_gen` (`menu_cancel`) |
| `sfx_coin.wav` | 시급 적립·팁 획득 | `se_gen` (`coin`) |
| `sfx_combo.wav` | 콤보 상승·피버 돌입 | `se_gen` (`powerup`) |
| `sfx_hit.wav` | 미니게임 성공 타격·보스전 반격 | `se_gen` (`hit`) |
| `sfx_penalty.wav` | 오답·실수·타임아웃 감액 | `se_gen` (`error`) |
| `sfx_alert.wav` | 새 위기 이벤트 등장 | `se_gen` (`switch`) |
| `sfx_step.wav` | 캐릭터 구역 이동·착지 | `se_gen` (`footstep`) |
| `sfx_clear.wav` | 시프트 클리어·보스전 승리 | `jingle_gen` (승리 징글) |
| `sfx_easter.wav` | 히든 업적 해금 | `se_gen` (`warp`) 또는 `jingle_gen` |

### 피치 ±10% 랜덤화 강제
- 모든 일반 효과음(`sfx_tap`, `sfx_coin`, `sfx_hit`, `sfx_step`, `sfx_alert`, `sfx_penalty`, `sfx_cancel`)은 재생 시마다 아래 범위의 랜덤 피치를 강제 적용한다:
  ```js
  source.playbackRate.value = 0.90 + Math.random() * 0.20; // ±10%
  ```
- 콤보 효과음(`sfx_combo`)은 연속 콤보 수에 따라 반음씩 상승(`1.0 + Math.min(combo, 8) * 0.05`) + ±3% 미세 흔들림을 허용한다.
- 멜로디 징글(`sfx_clear`, `sfx_easter`)은 음정 왜곡 방지를 위해 ±3% 이내로 제한한다.
