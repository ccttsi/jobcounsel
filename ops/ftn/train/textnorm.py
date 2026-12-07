#!/usr/bin/env python3
"""FTN-4 v22 — 답 글자의 «비표준 공백»을 정리한다(추론·서빙 후처리, 학습 답 정리).

왜 필요한가(FTN4_COMPARISON.md §15-4·§16-1):
  v21 은 «법정 수치» 4문에서 졌는데 그중 3문(`NUM-002`·`FW-003`·`CTX-007`)은 **값은 맞고 표기가
  깨진** 자리였습니다 — 모델이 숫자 사이에 좁은 줄바꿈없는공백(U+202F)을 넣어 `2,156, 880원` 처럼
  썼고, 검사기(`answer-check.js`)의 문자열 대조가 그 글자를 숫자로 읽지 못했습니다.
  v21 답 248문 가운데 48문(20문은 숫자 안)에 이 문자가 있었고, v20 은 13문(3문)이었습니다.

  원인은 데이터에 있습니다 — 학습 답 490건 중 **63건(492자)** 이 U+202F 를 «띄어쓰기» 로 쓰고
  있었습니다(사람이 쓴 초안을 복사해 온 자국). 모델은 그 글자를 그대로 배웠습니다.

무엇을 하나(두 규칙):
  ① **비표준 공백 → 보통 공백** — U+00A0(줄바꿈없는공백)·U+202F(좁은 줄바꿈없는공백)·U+2000~200A
     (en/em/thin space 등)·U+205F·U+1680·U+3000(전각)을 ` ` 로 바꾼다. 화면·복사에서 보이지 않는
     글자가 답에 섞여 들어가는 것을 막는다.
  ② **숫자 사이에 낀 공백 제거** — `2,156, 880` → `2,156,880`, `10 320` → `10320`.
     한국어 답에서 «숫자-공백-숫자» 는 한 숫자를 잘못 띄어 쓴 자리뿐이다(단위 `원`·조사·연산자
     `×`·`=` 는 숫자 사이가 아니므로 건드리지 않는다). 천 단위 쉼표 뒤의 공백은 쉼표 하나가
     사라진 자리라 여기서 붙인다.

지키는 선:
  · **숫자를 고치지 않는다** — 없는 자릿수를 만들거나 계산을 다시 하지 않는다. 공백만 걷어낸다.
  · **검사기 규칙을 바꾸지 않는다** — `answer-check.js`·`check-data.js`·성적표 러너는 그대로다.
    이 파일은 «답을 만든 쪽»(추론 노트북·서빙 스페이스·학습 답 조립)에서만 쓰인다.
  · 문장·낱말·줄바꿈은 건드리지 않는다(공백 글자와 숫자 사이 공백만).

한 벌만 쓴다:
  · 학습 답 조립 — `sft_format.build_messages()`
  · 추론 노트북 — `ops/ftn/eval/build_ftn4_notebook.py` 가 이 파일 본문을 그대로 실어 만든다
  · 서빙 — `ops/serve/zerogpu/space/app.py` (같은 함수, `test_train_scripts.py` 가 글자까지 대조)
"""
import re

NON_STANDARD = "\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u202f\u205f\u3000"
SPACE_CLASS = " \t" + NON_STANDARD
# 천 단위 쉼표 뒤에 낀 공백 — `2,156, 880` (쉼표 하나가 공백으로 바뀐 자리)
GAP_AFTER_COMMA = re.compile(r"(?<=\d,)[" + SPACE_CLASS + r"]+(?=\d{3}(?!\d))")
# 숫자와 숫자 사이에 낀 공백 — `10 320` · `68 100` · `2,156 880`
GAP_BETWEEN_DIGITS = re.compile(r"(?<=\d)[" + SPACE_CLASS + r"]+(?=\d)")


def normalize(text):
    """답 글자 → (정리한 글, 무엇을 했는지). 글자가 없으면 그대로 돌려준다."""
    raw = "" if text is None else str(text)
    info = {"chars": len(raw), "spaces": 0, "gaps": 0, "changed": False}
    if not raw:
        return raw, info
    info["spaces"] = sum(raw.count(ch) for ch in NON_STANDARD)
    out = raw.translate({ord(ch): " " for ch in NON_STANDARD}) if info["spaces"] else raw
    info["gaps"] = len(GAP_AFTER_COMMA.findall(out)) + len(GAP_BETWEEN_DIGITS.findall(out))
    if info["gaps"]:
        out = GAP_BETWEEN_DIGITS.sub("", GAP_AFTER_COMMA.sub("", out))
    info["changed"] = out != raw
    return out, info


def stats(infos):
    """여러 답의 정리 결과 — 리포트·`run.json` 에 남길 값."""
    infos = list(infos)
    return {"answers": len(infos), "changed": sum(1 for i in infos if i.get("changed")),
            "spaces": sum(int(i.get("spaces") or 0) for i in infos),
            "gaps": sum(int(i.get("gaps") or 0) for i in infos)}
