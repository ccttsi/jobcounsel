#!/usr/bin/env python3
"""FTN-4 — 학습 근거에 «쓰지 않는 조각»을 섞는다(v21 시작 → v22 세기 조정 → v23 다른 도구 → v24 유형별 상한).

왜 필요한가(FTN4_COMPARISON.md §14-1·§15-4·§16-2·§18-2):
  v20 까지 학습 490건의 근거 목록에는 «빼야 할 섹터»(theory·dacum·parsons·grad·library)가
  **그 섹터가 정답인 문답일 때만** 들어 있었고, 잡음으로 섞인 경우가 **0건**이었습니다.
  그래서 모델은 «근거 목록의 모든 조각은 답에 쓸 자료»라고 배웠고, 서빙에서 처음 섞여 온
  배경 조각의 제목을 그대로 추천·인용했습니다 — «빼야 할 자료 인용» 3문이 그 자리입니다.

  **v23 이 더 본 자리(자료 안내 91.4%)** — 안내 답 3문(`FW-031`·`INT-CB-015`·`INT-TR-007`)은 배경이
  아니라 **다른 실제 도구** 를 골랐습니다. 내일배움카드 잔액을 물었는데 제도 설명(`policy-match`)을,
  건설→물류 전환을 물었는데 건설 자격(`cert`)을 인용했습니다. 그런데 학습 안내 122건의 근거에는
  **기대 섹터 밖의 실제 자료가 0건**이었습니다(§18-1). 모델은 «근거 목록에서 제목이 질문 낱말과 겹치는
  것» 을 고르는 법만 배운 셈입니다. 그래서 v23 은 **«낱말은 겹치지만 답이 아닌 다른 도구» 조각**을
  안내 근거에 섞는다(`kind: "tool"`, `build_distractor_pool.py` 가 색인에서 만든다).

무엇을 하나(v28):
  · **정답이 배경인 문답에 «실제 다른 도구» 함정을 물린다** — `CONFUSABLE` 에 배경 다섯 센터(理論·서재·데이컴·
    대학원·파슨스)의 이웃을 더하고 그런 문답에만 `BG_TOOL_RATE`(0.75)로 도구 조각을 넣는다. v27 이 그 자리에
    넣은 것은 배경 잡음뿐이었고 도구 함정은 0건이었다 — theory 정답 `FW-040` 의 서밍 근거(theory 셋 + casecon +
    transit)와 다른 모양이라 `transit` 만 인용하는 습관을 못 고쳤다(§27-4 ③).
  · **나머지 레버는 v27 그대로** — 안내 도구 함정 35% · 안내 배경 30% · 상담 배경 50% · 상담 도구 15% ·
    배경 무게 6:8:8:5:3 · 상담 배경 1조각. 이번 판에서 잡음 수를 또 바꾸면 함정 효과를 가를 수 없다.

무엇을 하나(v27):
  · **«다른 도구» 함정을 되돌린다** — 안내 주입 50% → **35%**(74 → 약 63건). v26 은 «인용 자리 세는 규칙»과
    «함정 수»를 **함께** 늘려 어느 쪽이 안내 90.1(91.4 → 90.1)을 만들었는지 가를 수 없었습니다(§25-6).
    v27 은 함정만 v25 수준으로 되돌려, v26 의 «기대 센터 인용 채우기» 규칙 하나만 남기고 잰다.
  · **상담에 «배경 금지»를 더 세게** — 상담 배경 주입 35% → **50%**(v24 수준으로 복귀). v26 은 상담을 35% 로
    낮췄는데 상담이 80.0 → **72.0** 으로 내려앉았고, 실패 넷이 모두 «상담 밖 근거로 채운» 자리였습니다
    (`INT-YTH-008`·`INT-YTH-020`·`INT-CB-020`·`INT-DC-003`, §25-6 ④). 배경이 근거에 있어도 인용하지 않는
    표본을 상담에서 다시 늘린다(`INT-YTH-016`·`INT-CR-003` 모양).
  · **상담에 «상담 밖 도구» 함정은 그대로** — 상담 «다른 도구» 주입 15%(v25 그대로). 상담이 `surgery`·`company`·
    `law` 를 고른 자리(§25-2)는 **배경을 보여 주지 않아서** 생긴 것으로 보고, 배경 주입(v24 수준 50%)으로
    먼저 되돌린다. «함정 수» 와 «배경 주입» 을 같이 올리면 v26 처럼 어느 쪽 효과인지 가를 수 없다.
  · **정답이 배경 섹터인 문답도 이제 잡음을 본다** — v25~v26 은 `expect_sectors` 에 배경이 있으면 주입을
    통째로 건너뛰었다. 그 결과 «배경 조각 여럿 중 정답 theory 고르기» 를 배울 표본이 0건이었고,
    theory 정답 `FW-040` 이 `transit` 만 인용하며 theory 를 잃었다(§25-4 ③). 이제 **정답 센터가 아닌**
    배경·도구 조각만 곁들여, 정답 theory 인용은 그대로 두고 «옆 조각을 고르지 않기» 를 가르친다.

무엇을 하나(v25):
  · **안내 배경 주입을 줄인다** — v24 안내 91.4(7문) 가운데 `INT-TR-002` 는 안내 답에서 `taxonomy`(정답)와
    함께 배경 `dacum` 을 인용한 자리였습니다(§21-4). 안내는 배경 셋까지 보여 주면 «배경도 골라도 된다»를
    배우므로, 배경 주입 비율을 55% → **35%**, 조각 수 상한을 3 → **2** 로 낮춥니다(안내의 실제 약점은
    «다른 도구 고르기» 이고 그 잡음은 `tool` 쪽이 맡습니다).
  · **정답이 배경 섹터인 문답은 건드리지 않는다** — `expect_sectors` 에 theory·dacum·library·grad·parsons 가
    있으면(예: `INT-CS-003`·`FW-038`) 배경 조각을 더 넣지 않습니다. 그 문답에서는 배경이 «빼야 할 자료»가 아니라
    정답이므로, 잡음으로 넣으면 배우는 것이 뒤집힙니다.

무엇을 하나(v24):
  · 배경 조각 — 유형별 비율(안내 55% · 상담 55% · 제도 10% · 계산 5%)은 v23 그대로 두고,
    **조각 수에 유형별 상한**을 건다: 안내·계산 3 · 제도 2 · **상담 1**. v23 은 상담에도 배경을
    셋까지 보여 주었는데, 상담에서 theory 를 인용한 두 문항(`INT-CR-003`·`INT-YTH-016`)이 그 자리에서
    나왔다(§19-6 «상담은 배경 자체를 줄이기»). 상담은 «배경 하나를 보고도 인용하지 않는다»만 배우게 한다.

무엇을 하나(v23):
  · 배경 조각 — 유형별 비율(안내 55% · 상담 55% · 제도 10% · 계산 5%)로 **1~3조각** 을 넣는다.
    조각 수는 서빙의 실제 분포를 따른다(배경이 섞여 온 29문: 1조각 12 · 2조각 9 · 3조각 7 · 5조각 1).
    v22 는 1~2조각(1/3 이 2조각)이었고, v23 은 «배경 셋»(`INT-CR-003` 모양)까지 보여 준다.
  · 다른 도구 조각 — 안내 35% · 상담 15% · 제도 10% · 계산 5% 로 **1조각**. 질문의 낱말과
    제목·태그가 실제로 겹치는 조각만 고른다(겹침 점수 2 이상). 겹치지 않으면 넣지 않는다 —
    «낱말이 겹치는 함정» 이 목적이므로 아무 조각이나 넣으면 배우는 것이 흐려진다.
  · 주입 조각은 `evidence` 칸에 `distract: True` 로 표시한다 — `citation.py` 가 이 자리를 인용으로
    확정하지 않는다(답이 그 이름을 불러도).

무엇을 하나(v22, 그대로):
  · 주입 레코드의 1/3 은 배경 조각 2개 — 서빙에서 2개가 섞여 오는 자리를 그대로 흉내 낸다.
  · `distractors.jsonl` 풀에 화면 이름처럼 보이는 이론 조각 4개(직무특성모형·직무분석·직업정보 활용·
    진로의사결정 발달이론·진로의사결정 어려움 분류)를 더했다 — 평가 문항의 근거 글을 옮긴 것이 아니라,
    검색이 실제로 물어 오는 «그럴듯한 제목의 배경 조각» 을 학습 쪽에도 세워 두는 것이다(하드 네거티브).

지키는 선:
  · 조각은 저장소 안 자체 자료(합성 문답의 근거·색인 요약)에서만 고른다 — 원문 저작물·개인정보 0.
  · 새 답을 만들지 않는다(모델 호출 0). 답이 이미 «그 조각을 안 쓴» 상태를 그대로 쓴다.
  · 정답·질문·본문 글자는 건드리지 않는다. 인용은 원래 가리키던 조각을 그대로 가리킨다.
  · 배경 섹터가 이미 근거에 있는 레코드(그 섹터가 정답인 문답)는 건드리지 않는다.
  · 기대 섹터(`expect_sectors`)의 자료는 절대 넣지 않는다 — 정답을 잡음으로 넣으면 배우는 것이 뒤집힌다.
  · 같은 입력이면 언제 돌려도 같은 결과(레코드 id·조각 제목의 sha256).
"""
import hashlib
import json
import os

import citation

HERE = os.path.dirname(os.path.abspath(__file__))
POOL_PATH = os.path.join(HERE, "distractors.jsonl")

BACKGROUND = tuple(citation.EXCLUDE_SECTORS)
# 유형별 주입 비율 — 서빙에서 배경 조각이 섞여 오는 비율(안내 21%·상담 18%·제도 3%·계산 2%)의 2~3배.
# v25 — 안내 55% → 35%(안내 답이 배경을 함께 인용한 `INT-TR-002` — §21-4·§21-6).
RATE = {"guide": 0.30, "counsel": 0.50, "policy": 0.10, "calc": 0.05}
DEFAULT_RATE = 0.05
# v27 — «정답이 배경 섹터인 문답»(43건 — 이론·원전·서재·대학원·데이컴)에 주는 잡음 비율. v25~v26 은
#   이 자리를 통째로 건너뛰어 «배경 조각 여럿 중 정답 조각 고르기» 를 배울 표본이 0건이었고, theory 정답
#   `FW-040` 이 theory 를 잃었다(§25-4 ③). 정답 섹터는 후보에서 제외하므로 이 잡음은 «정답이 아닌 조각» 이다.
BG_ANSWER_RATE = 0.60
# 조각 수 분포(v23) — 서빙 29문: 1조각 12 · 2조각 9 · 3조각 7 · 5조각 1.
COUNT_WEIGHTS = {1: 0.55, 2: 0.30, 3: 0.15}
# 유형별 조각 수 상한(v24 → v25) — 상담은 1조각만(§19-6), 안내는 2조각(v25 — 배경도 골라도 된다를 줄인다).
COUNT_CAP = {"guide": 2, "calc": 2, "policy": 2, "counsel": 1}
DEFAULT_CAP = 1
# «다른 도구» 조각 주입 비율 — 안내가 가장 자주 틀린 자리라 안내에 가장 많이 보여 준다.
# v26 — 안내 35% → 50%: 안내 실패 7문이 모두 «정답 센터가 아닌 확인 화면·이웃 도구» 를 골랐고(§23-4),
#   학습 안내 122건의 근거에는 기대 센터 밖 실제 자료가 드물게만 섞여 있었다 —— 단어 함정 표본을 늘린다.
TOOL_RATE = {"guide": 0.35, "counsel": 0.15, "policy": 0.10, "calc": 0.05}
# v27 — 안내 50% → 35%(v25 값). 74건짜리 함정과 «기대 센터 인용 채우기» 를 동시에 바꾼 v26 이 안내를
#   91.4 → 90.1 로 내렸으니(§25-6), 함정만 v25 수준으로 되돌려 규칙 하나만 남기고 잰다.
TOOL_DEFAULT_RATE = 0.05
# v28 — «정답이 배경 섹터인 문답»(43건)에는 **실제 다른 도구** 함정을 따로 물린다(FTN4 §28-1 ③).
#   v27 은 그 자리에 배경 잡음만 넣었고(`BG_ANSWER_RATE`), 도구 함정은 `CONFUSABLE` 에 배경 센터 항목이
#   없어 **0건**이었습니다. theory 정답 `FW-040` 의 서빙 근거는 theory 셋 + `casecon` + `transit` 인데
#   모델이 `transit` 만 인용한 자리라, «정답 theory 옆 에 실제 다른 도구가 있는» 표본을 처음 만듭니다.
#   (기본 `TOOL_RATE` 는 그대로 — 안내 함정 수가 안내 점수를 흔드는 자리라 안내는 건드리지 않습니다.)
BG_TOOL_RATE = 0.75
# «낱말은 겹치지만 답이 아닌 이웃 도구» — 섹터마다 헷갈리는 이웃을 적어 둔다(v23).
#   v22 안내 3문의 모양을 그대로 따른다: 제도 매칭(policy-match) ↔ 고용24 안내판(portals) · 자격증 도감(cert) ↔
#   환승노선도(transit) · 통계(reality) ↔ 노동시장 산책(labor). 자료실 색인(assistant/data/index.json)의
#   섹터 목록에서 «내담자가 같은 낱말로 헷갈리는» 짝만 골랐다.
CONFUSABLE = {
    "policy-match": ["portals", "kdt-calc", "transit"],
    "portals": ["policy-match", "kdt-calc", "cert"],
    "cert": ["transit", "portals", "kdt-calc"],
    "transit": ["cert", "policy-match", "kdt-calc"],
    "kdt-calc": ["policy-match", "cert", "portals"],
    "pay-calc": ["manual", "posting", "first-year"],
    "first-year": ["pay-calc", "posting", "law"],
    "law": ["posting", "manual", "first-year"],
    "posting": ["law", "pay-calc", "first-year"],
    "manual": ["law", "hud", "policy-match"],
    "hud": ["manual", "policy-match", "triage"],
    "triage": ["policy-match", "intake", "hud"],
    "intake": ["triage", "talk", "policy-match"],
    "talk": ["translator", "intake", "typetalk"],
    "translator": ["talk", "typetalk", "casecon"],
    "reality": ["labor", "thermometer", "briefing"],
    "labor": ["reality", "thermometer", "outlook"],
    "vpi": ["typetalk", "values", "talk"],
    "typetalk": ["vpi", "talk", "values"],
    "values": ["vpi", "typetalk", "trait-flip"],
    "work-filter": ["valuechain", "reality", "taxonomy"],
    "valuechain": ["work-filter", "thermometer", "taxonomy"],
    "thermometer": ["labor", "outlook", "reality"],
    "outlook": ["thermometer", "briefing", "labor"],
    "emerging": ["outlook", "briefing", "valuechain"],
    "briefing": ["outlook", "emerging", "thermometer"],
    "company": ["fin-lab", "valuechain", "taxonomy"],
    "fin-lab": ["company", "valuechain", "outlook"],
    "univ": ["careernet", "decalcomania", "cert"],
    "decalcomania": ["careernet", "univ", "taxonomy"],
    "careernet": ["decalcomania", "taxonomy", "univ"],
    "taxonomy": ["careernet", "work-filter", "valuechain"],
    "interview": ["surgery", "portfolio", "trait-flip"],
    "surgery": ["interview", "portfolio", "posting"],
    "portfolio": ["interview", "surgery", "trait-flip"],
    "trait-flip": ["interview", "surgery", "values"],
    "layer-merge": ["surgery", "interview", "posting"],
    # v28 — 정답이 배경 섹터인 문답용 이웃(§28-1 ③). 배경이 정답일 때 모델이 고른 자리는 «질문 낱말과 겹치는
    #   실제 도구» 였다(`FW-040` theory + `transit` · 사례개념화 `casecon`). 그 자리를 학습 근거에 세워 둔다.
    "theory": ["transit", "casecon", "talk"],
    "library": ["transit", "portals", "labor"],
    "dacum": ["transit", "portals", "hud"],
    "grad": ["univ", "careernet", "transit"],
    "parsons": ["taxonomy", "careernet", "transit"],
}
# 섹터 고르는 무게 — v20 서빙 입력 29문에 섞여 온 배경 조각 수(theory 11 · dacum 6 · library 6 · grad 4 · parsons 1).
SECTOR_WEIGHT = {"theory": 6, "dacum": 8, "library": 8, "grad": 5, "parsons": 3}
# v26 — theory 11 → 6(비중 39% → 20%): 주입 128조각 중 theory 가 52조각이었고, 「뻐야 할 자료」 세 문 중
#   둘이 배경 theory 인용이었다(§23-6). 다른 넷을 올려 합은 30 으로 맞춘다(배경은 계속 보여 준다 — 부재가 아니다).
# v27 — 그대로(6). 다만 «정답이 theory 인 문답» 에도 잡음이 들어가므로(위 v27 ③) 이 무게가 그 표본에서
#   «정답이 아닌 조각» 으로만 쓰인다 — theory 정답을 잃지 않게 하는 자리다.
SALT = "ftn4-v23-distract"      # v24 에서도 같은 소금 — 같은 레코드는 같은 자리·같은 조각(v23 과 조각 차이만 남긴다)
TOOL_SALT = "ftn4-v23-tool"


def pool(path=POOL_PATH):
    """`distractors.jsonl` → [{sector,title,body,from,kind}] (파일 순).

    v23 — 배경 조각(`sector` ∈ BACKGROUND)과 «다른 도구» 조각(`kind: "tool"`)을 함께 읽는다.
    """
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            if not row.get("body"):
                continue
            kind = row.get("kind") or ("background" if row.get("sector") in BACKGROUND else "tool")
            if kind == "background" and row.get("sector") not in BACKGROUND:
                continue
            row["kind"] = kind
            rows.append(row)
    return rows


def background_pool(path=POOL_PATH):
    return [row for row in pool(path) if row["kind"] == "background"]


def tool_pool(path=POOL_PATH):
    return [row for row in pool(path) if row["kind"] == "tool"]


def should_inject(ident, qtype, rate=None):
    """이 레코드에 잡음을 넣을지 — id 해시로 결정론적으로 정한다(난수 없음)."""
    rate = RATE.get(qtype, DEFAULT_RATE) if rate is None else rate
    if rate <= 0:
        return False
    digest = hashlib.sha256((str(ident) + "|" + SALT).encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % 1000 < int(round(rate * 1000))


def should_inject_tool(ident, qtype, rate=None):
    """«다른 도구» 조각을 넣을지 — 배경 잡음과 다른 소금으로 따로 정한다(한 레코드에 둘 다 가능)."""
    rate = TOOL_RATE.get(qtype, TOOL_DEFAULT_RATE) if rate is None else rate
    if rate <= 0:
        return False
    digest = hashlib.sha256((str(ident) + "|" + TOOL_SALT).encode("utf-8")).hexdigest()
    return int(digest[:8], 16) % 1000 < int(round(rate * 1000))


def pieces_for(ident, rate=None, salt=SALT, cap=None):
    """주입할 배경 조각 수(1~3) — 레코드마다 결정론적, `COUNT_WEIGHTS` 분포를 따른다(v23).

    v22 까지는 1 또는 2 였다(`DOUBLE_SHARE`). v23 은 서빙의 29문 분포(1·2·3·5)를 따라 셋까지 보여 준다.
    v24 — `cap`(유형별 상한, `COUNT_CAP`)을 넘지 않는다. 상담은 1조각만 넣는다.
    """
    digest = hashlib.sha256((str(ident) + "|count|" + salt).encode("utf-8")).hexdigest()
    point = int(digest[:8], 16) % 1000
    edge = 0
    for count in sorted(COUNT_WEIGHTS):
        edge += int(round(COUNT_WEIGHTS[count] * 1000))
        if point < edge:
            return min(count, cap) if cap else count
    ceiling = max(COUNT_WEIGHTS)
    return min(ceiling, cap) if cap else ceiling


def block_sectors(record, blocks):
    """근거 블록별 섹터 — `citation.expected_sectors()` 와 같은 규칙(기록 → 화면 주소)."""
    return citation.expected_sectors(record, blocks)


def _pick(candidates, seed):
    """후보에서 섹터 무게대로 하나 고른다 — 결정론적(난수 없음)."""
    grouped = {}
    for row in candidates:
        grouped.setdefault(row["sector"], []).append(row)
    ordered = [s for s in SECTOR_WEIGHT if s in grouped]
    if not ordered:
        return None
    total = sum(SECTOR_WEIGHT[s] for s in ordered) or 1
    point = seed % total
    chosen_sector = ordered[-1]
    for sector in ordered:
        if point < SECTOR_WEIGHT[sector]:
            chosen_sector = sector
            break
        point -= SECTOR_WEIGHT[sector]
    bucket = grouped[chosen_sector]
    return bucket[(seed >> 16) % len(bucket)]


def _rebuild_sequence(bodies, inserts):
    """근거 본문 목록에 `inserts`([(슬롯, 본문)])를 끼운 새 목록과 «옛 자리 → 새 번호» 표.

    슬롯은 0(맨 앞)부터 len(bodies)(맨 뒤)까지이고, 같은 슬롯이 겹치면 뒤 번호부터 밀어 넣는다.
    """
    by_slot = {}
    for slot, body in inserts:
        by_slot.setdefault(slot, []).append(body)
    sequence, where = [], {}
    for slot in range(len(bodies) + 1):
        for body in by_slot.get(slot, []):
            sequence.append((True, body))
        if slot < len(bodies):
            where[slot + 1] = len(sequence) + 1
            sequence.append((False, bodies[slot]))
    return sequence, where


def overlap_score(row, question):
    """질문 ↔ 조각 제목·태그 겹침 — «낱말 함정» 인지 세는 점수(2자 이상 태그만).

    v23 — 모델이 고른 자리는 늘 «질문 낱말과 제목이 겹치는 다른 도구» 였다(`FW-031` 내일배움카드 → 제도,
    `INT-TR-007` 자격 → cert). 그래서 학습에서도 «겹치지만 답이 아닌» 조각을 세우고, 고르는 기준을
    내용으로 옮긴다.
    """
    text = question or ""
    keys = [str(k) for k in (row.get("keys") or []) if len(str(k)) >= 2]
    keys.append(str(row.get("title") or ""))
    return sum(1 for key in keys if key and key in text)


def pick_tool(record, blocks, expect, seed):
    """«낱말은 겹치지만 답이 아닌 이웃 도구» 조각 하나 — 섹터 짝(`CONFUSABLE`)으로 고른다(v23).

    · 기대 섹터(`expect`)의 이웃(`CONFUSABLE`) 중에서, 근거에 이미 있지 않고 답이 이름을 부르지 않은
      섹터를 후보로 둔다.
    · 같은 후보가 여려 개면 질묻 낱말이 제목·태그와 많이 겹치는 것 → 해시 순으로 고른다.
    · 고를 것이 없으면 넣지 않는다.
    """
    _guide, _page, _bodies, question = _question_of(record)
    have = {str(s) for s in block_sectors(record, blocks)}
    answer = record.get("answer") or ""
    wanted = []
    for sector in sorted(expect):
        wanted.extend(CONFUSABLE.get(sector, []))
    ranks = []
    for row in tool_pool():
        sector = row["sector"]
        if sector not in wanted or sector in expect or sector in have or sector in BACKGROUND:
            continue
        if citation.title_name(row["body"]) in answer:
            continue
        score = overlap_score(row, question)
        tie = int(hashlib.sha256((str(record.get("id", "?")) + sector + row["title"])
                            .encode("utf-8")).hexdigest()[:8], 16)
        ranks.append((-score, tie, row))
    if not ranks:
        return None
    ranks.sort(key=lambda item: (item[0], item[1]))
    return ranks[0][2]


def _question_of(record):
    """기록 → (지침, 앞 화면, 근거 본문들, 질문) — `sft_format.parse_input` 과 같은 규칙(순환 import 없이)."""
    try:
        import sft_format
        return sft_format.parse_input(record.get("input", "") or "")
    except Exception:
        return "", "", [], ""


def inject(record, rate=None, salt=SALT, count=None, tool_rate=None, with_tool=True):
    """한 레코드에 «쓰지 않는 조각»을 끼워 넣은 사본과 «무엇을 했는지»를 돌려준다.

    `rate`·`count` 는 배경 조각(시험은 1.0·1), `tool_rate`·`with_tool` 은 «다른 도구» 조각(v23).
    `salt` 는 시험에서 자리를 바꿀 때만.
    """
    text = record.get("input", "") or ""
    blocks = citation.evidence_blocks(text)
    qtype = record.get("qtype", "")
    info = {"injected": False, "sector": "", "title": "", "position": 0, "count": 0, "qtype": qtype,
            "rate": RATE.get(qtype, DEFAULT_RATE) if rate is None else rate,
            "tool": {}, "tool_injected": False,
            "bg_answer": bool({str(s) for s in (record.get("expect_sectors") or [])} & set(BACKGROUND))}
    if len(blocks) < 1:
        return dict(record), info

    sectors = block_sectors(record, blocks)
    expect = {str(s) for s in (record.get("expect_sectors") or [])}
    # v27 — «정답이 배경 섹터인 문답» 은 이제 건너뛰지 않는다(아래 ①). 정답이 아닌 배경 조각이 이미
    #   섞여 있는 문답만 그대로 둔다(같은 잡음을 두 번 넣을 이유가 없다).
    if any(sector in BACKGROUND and sector not in expect for sector in sectors):
        info["skip"] = "이미 배경 섹터가 근거에 있다"
        return dict(record), info

    ident = str(record.get("id", "?"))
    digest = hashlib.sha256((ident + "|" + salt).encode("utf-8")).hexdigest()
    seed = int(digest[:16], 16)

    # ① 배경 조각(v21~v22 그대로 + v23 은 1~3조각 + v25 는 안내 상한 2)
    #    v27 — 정답이 배경 섹터인 문답은 `BG_ANSWER_RATE` 로 따로 잰다(아래 ①).
    rate_here = rate if rate is not None else (BG_ANSWER_RATE if expect & set(BACKGROUND)
                                             else RATE.get(qtype, DEFAULT_RATE))
    info["rate"] = round(rate_here, 2)
    chosen = []
    if should_inject(ident, qtype, rate_here):
        if count is None:
            want = pieces_for(ident, salt=salt, cap=COUNT_CAP.get(qtype, DEFAULT_CAP))
        else:
            want = int(count)
        # 넣을 조각은 «배경 섹터» 가운데 이 문답의 정답 섹터가 아닌 것 — 정답 섹터를 잡음으로
        # 넣으면 배우는 것이 뒤집힌다. 레코드의 `exclude`(빼야 할 섹터)는 여기서 거르는 기준이 아니다
        # (그 목록이 바로 배경 섹터라서, 그것으로 거르면 넣을 조각이 하나도 남지 않는다).
        answer = record.get("answer") or ""
        candidates = [row for row in background_pool()
                      if row["sector"] not in expect and citation.title_name(row["body"]) not in answer]
        used, tries = set(), 0
        while candidates and len(chosen) < min(want, len(candidates)) and tries < 12:
            row = _pick([c for c in candidates if c["title"] not in used], seed + tries * 7919)
            tries += 1
            if row is None:
                break
            used.add(row["title"])
            chosen.append(row)

    # ② «다른 도구» 조각(v23) — 낱말이 겹치는 것 하나. v28 — 정답이 배경인 문답은 `BG_TOOL_RATE`
    tool_row = None
    rate_tool = tool_rate
    if rate_tool is None:
        rate_tool = BG_TOOL_RATE if expect & set(BACKGROUND) else TOOL_RATE.get(qtype, TOOL_DEFAULT_RATE)
    if with_tool and should_inject_tool(ident, qtype, rate_tool):
        tool_row = pick_tool(record, blocks, expect, seed)
    info["tool"] = {"rate": round(rate_tool, 2),
                    "picked": bool(tool_row),
                    "sector": tool_row["sector"] if tool_row else "",
                    "title": tool_row["title"] if tool_row else ""}
    if not chosen and tool_row is None:
        info["skip"] = info.get("skip") or "넣을 조각이 없다"
        return dict(record), info

    # 자리 — 조각마다 서로 다른 슬롯(0 = 맨 앞, len(blocks) = 맨 뒤). 결정론적.
    inserts, stamps, placed = [], [], []
    slots = list(range(len(blocks) + 1))
    for index, row in enumerate(chosen + ([tool_row] if tool_row else [])):
        slot = slots[(seed >> (8 * (index + 1))) % len(slots)]
        inserts.append((slot, " ".join(row["body"].split())))
        stamps.append({"s": row["sector"], "distract": True, "kind": row.get("kind", "background")})
        placed.append((slot, row))
        slots = [s for s in slots if s != slot] or slots

    bodies = [body for _n, body in blocks]
    sequence, where = _rebuild_sequence(bodies, inserts)
    shifted = []
    for ref in record.get("refs") or []:
        try:
            num = int(ref)
        except (TypeError, ValueError):
            continue
        if num in where:
            shifted.append(where[num])

    shaped = dict(record)
    shaped["input"] = _rewrite(text, sequence)
    shaped["refs"] = sorted(shifted)
    # 근거 목록(`evidence` 칸)이 블록 수와 같으면 거기에도 끼워 넣는다 — `citation.expected_sectors()` 가
    # «기록의 섹터» 를 그대로 쓰게 해, 화면 주소가 없는 조각이 섞여도 정답 섹터 판정이 흔들리지 않는다.
    listed = record.get("evidence")
    if isinstance(listed, list) and len(listed) == len(blocks):
        marked = _rebuild_sequence(listed, [(slot, stamp) for (slot, _body), stamp in zip(inserts, stamps)])
        shaped["evidence"] = [entry for _distract, entry in marked[0]]
    info.update({"injected": bool(chosen), "cap": COUNT_CAP.get(qtype, DEFAULT_CAP),
                 "sector": ",".join(row["sector"] for row in chosen),
                 "title": " + ".join(row["title"] for row in chosen),
                 "count": len(chosen), "sectors": [row["sector"] for row in chosen],
                 "titles": [row["title"] for row in chosen],
                 "position": sorted(slot for slot, _row in placed),
                 "refs_before": list(record.get("refs") or []), "refs_after": sorted(shifted),
                 "tool_injected": bool(tool_row),
                 "tool_piece": ({**{"sector": tool_row["sector"], "title": tool_row["title"]}}
                                if tool_row else {}),
                 "all_titles": [row["title"] for _slot, row in placed]})
    return shaped, info


def _rewrite(text, sequence):
    """근거 블록들을 `sequence`([(잡음인가, 본문)] …) 순서로 다시 쓴 입력 — 본문 글자는 그대로."""
    first = citation.EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in citation.EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    rebuilt = "\n".join(f'<evidence id="e{n}">{body}</evidence>'
                        for n, (_distract, body) in enumerate(sequence, 1))
    return text[: first.start()] + rebuilt + text[span_end:]


def stats(infos):
    """주입 결과 집계 — 리포트에 남길 값."""
    injected = [i for i in infos if i.get("injected")]
    tools = [i for i in infos if i.get("tool_injected")]
    by_sector, by_qtype, by_tool_sector, by_count = {}, {}, {}, {}
    for i in injected:
        for sector in i.get("sectors") or ([i["sector"]] if i.get("sector") else []):
            by_sector[sector] = by_sector.get(sector, 0) + 1
        by_qtype[i.get("qtype", "")] = by_qtype.get(i.get("qtype", ""), 0) + 1
        count = int(i.get("count") or 0)
        by_count[str(count)] = by_count.get(str(count), 0) + 1
    for i in tools:
        sector = (i.get("tool_piece") or {}).get("sector", "")
        by_tool_sector[sector] = by_tool_sector.get(sector, 0) + 1
    return {"injected": len(injected), "pieces": sum(int(i.get("count") or 0) for i in injected),
            "multi": sum(1 for i in injected if int(i.get("count") or 0) > 1),
            "by_count": dict(sorted(by_count.items())),
            "by_sector": dict(sorted(by_sector.items())),
            "by_qtype": dict(sorted(by_qtype.items())), "eligible": len(infos), "rate": dict(RATE),
            "cap": dict(COUNT_CAP), "multi_by_qtype": {q: sum(1 for i in injected
                                                               if i.get("qtype") == q and int(i.get("count") or 0) > 1)
                                                        for q in sorted({i.get("qtype", "") for i in injected})},
            "tool": {"injected": len(tools), "by_sector": dict(sorted(by_tool_sector.items())),
                     "on_background_answer": sum(1 for i in tools if i.get("bg_answer")),
                     "bg_rate": BG_TOOL_RATE,
                     "rate": dict(TOOL_RATE)}}
