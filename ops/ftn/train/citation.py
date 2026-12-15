#!/usr/bin/env python3
"""FTN-4 «근거 고르기» 다듬기 — 학습 답의 인용을 **위치가 아니라 내용**으로 고르게 만든다.

왜 필요한가(FTN4_COMPARISON.md §7):
  v16 은 답 248문 중 208문에서 `e2` 만, v17 은 172문에서 `e1` 만 인용했습니다. 번호 밀림을 고치자
  습관이 `e2` 에서 `e1` 로 옮겨 갔을 뿐입니다 — 모델은 «질문에 맞는 근거»가 아니라 «목록의 첫 번째»
  를 골랐습니다. 학습 답의 인용이 `e1` 283건(전체 350 인용 중 81%)에 몰려 있었으니, 데이터가
  «첫째를 골라라»고 가르친 셈입니다. 서빙에서는 검색 1순위가 정답인 비율이 83.5%(248문)라
  첫째를 고르는 습관만으로도 80%가 나오지만, 안내 유형에서 AUP(93.8%)를 넘으려면 **1순위가
  틀린 17%에서 2~5순위 중 맞는 것을 내용으로 골라야** 합니다.

두 가지를 한다(둘 다 학습 입력 조립 단계 — 서빙·채점·검색은 건드리지 않는다):
  ① **위치 지름길 끊기** — 근거 목록(`e1…eN`)의 순서를 레코드마다 결정론적으로 섞고, 정답
     `refs` 번호를 새 위치로 다시 매긴다. 같은 질문·같은 근거·같은 답인데 정답 번호만 달라지므로,
     «첫째라서» 맞히는 길이 막히고 «제목·본문이 질문에 맞아서» 고르는 길만 남는다.
     씨앗은 레코드 id 의 sha256 → 같은 입력이면 언제 돌려도 같은 순서(지문이 흔들리지 않는다).
  ② **답에 쓴 근거 확정** — 답 본문이 근거의 자료 이름(`【…】`)을 그대로 부르는데 `refs` 에 빠져
     있으면 그 번호를 더한다. 지침 10(«인용은 답에 실제로 쓴 근거만»)과 안내 틀(«추천 자료
     2~3개»)을 학습 답이 지키게 하는 것이고, 새 인용을 지어내는 것과는 다르다 — 답에 적힌 이름만 본다.
     다만 **«배경으로 곁들인 자료» 는 더하지 않는다** — 자료실 의도 정답표가 «빼야 할 섹터» 로 두는
     다섯 곳(theory·parsons·dacum·grad·library)의 근거는 답이 이름을 불렀더라도 인용으로 확정하지 않는다.
     FTN-4 v18 은 이 더하기가 theory·dacum 을 끌어와 «빼야 할 자료 인용 0» 을 두 문항 깨뜨렸다(§9-5 ②).
     레코드에 `exclude` 칸이 있으면 그 목록이 이긴다(문항마다 다를 수 있으므로).
  ③ **안내 답의 2번째 인용 채우기(FTN-4 v20)** — 지침 10번이 «빼는» 쪽으로만 학습되어 v19 답의 인용이
     406 → 399건·두 개 이상 인용 128 → 111문으로 줄었다(§11-4). 안내 틀은 «추천 자료 2~3개»인데
     학습 답은 92%가 인용 1개만 달았다(자료 안내 122건 중 102건) — 데이터가 «하나만 붙여라»를 가르친 셈이다.
     그래서 **자료 안내 문답**은 답이 안내하는 기대 섹터(`expect_sectors`)의 근거를 2개까지 채운다(v20).
     채우는 근거는 질문의 정답 섹터 안에서만 고르므로 «빼야 할 자료 인용 0» 을 건드리지 않는다.
     다른 유형은 손대지 않는다 — 제도·계산·상담 답은 근거 하나로 서는 경우가 많다.
     **v26 보강** — v20~v25 는 «이미 단 인용 수» 로 자리를 셈했다. 그래서 초안이 배경·이웃 도구 인용을
     둘 달아 둔 안내 문답(`FTN1-CS-0227` 의 `parsons`·`library`)에는 기대 센터를 하나도 못 채웠고,
     기대 센터가 둘인 안내 문답 21건 가운데 **12건이 한 센터만** 인용한 채 학습됐다. 그 하나가
     «확인 화면» 이고 빠진 것이 답을 가진 센터인 자리(`FW-031` portals+kdt-calc · `FW-034` decalcomania+univ ·
     `INT-CB-014` taxonomy+work-filter · `INT-CB-015` reality+labor)가 서빙에서 «화면 한 조각 빠짐» 으로
     되돌아온 자리다(FTN4 §23-6). 이제 **기대 센터 인용끼리** 세고, 서로 다른 기대 센터를 2개까지 함께 단다.
     **v28 보강** — 이 자리를 안내에서 **제도**로 넓혔다(`COVERAGE_QTYPES`). v27 제도 78.9 의 두 실패
     (`FW-025`·`INT-MID-017`)가 모두 «기대 센터를 비운» 자리였고, 학습 제도 문답 33건 중 기대 센터를
     둘 다 인용한 것은 1건뿐이었다(FTN4 §28-1 ②).
  ④ **«서로 다른 센터 두 개»(FTN-4 v29 → v30 좁힘)** — 인용이 **같은 센터를 두 번** 가리키면 뒤엣것을 뺀다
     (`collapse_same_sector`). v28 의 제도 실패 `INT-MID-017` 은 `policy-match` 를 **두 번** 인용한 모양이고,
     학습 490건 가운데 **46건**이 같은 센터(`law`+`law` · `pay-calc`+`pay-calc` · `talk`+`talk`)를 두 번
     가리키고 있었다 — 데이터가 «같은 센터를 두 번 달아도 된다»를 가르친 셈이다(FTN4 §30-1 ②).
     답이 그 조각의 자료 이름을 부르면(근거와 답이 어긋나므로) 그 자리는 건너뛴다.
     **v30 — 범위를 제도(정책) 답으로 좁혔다**(`COLLAPSE_QTYPES`). v29 는 모든 유형에 걸었고, 표본의
     «두 번째 인용» 이 167 → 82건으로 줄어 서빙에서 두 번째 인용 **일반**이 줄었다(인용 88.3 → 81.5 ·
     안내 96.3 → 86.4 — FTN4 §31-1). 규칙이 겨눈 실패도 학습에서 이 모양이 문제였던 자리도 제도 답 하나
     였으므로, 자료 안내·계산·상담 답의 두 번째 인용은 그대로 둔다(§32-2 ①).

지키는 선:
  · 근거 본문·질문·답 글자는 한 글자도 고치지 않는다(번호표와 순서만 다시 쓴다).
  · 인용은 최대 `MAX_REFS`개 — 답 한 편이 근거를 5개씩 달고 다니면 «빼야 할 자료 인용 0» 이 깨진다.
  · 거절 문답(근거 0)은 손대지 않는다.
  · 초안이 스스로 적은 `refs` 는 건드리지 않는다 — 이론 질문처럼 그 섹터가 정답인 문답이 있어,
    빼는 것은 «더하기» 자리에서만 한다.
"""
import hashlib
import random
import re

EVIDENCE_BLOCK = re.compile(r'<evidence id="e(\d+)">\s*(.*?)\s*</evidence>', re.S)
TITLE = re.compile(r"^\s*【(.+?)】")
TITLE_CUT = re.compile(r"\s+[—–-]\s+")
# 근거 블록이 가리키는 자료실 섹터 — 초안 근거 본문은 끝에 `(화면: ./vpi/?…)` 로 화면 주소를 적는다.
SCREEN = re.compile(r"\(화면:\s*(?:\.{0,2}/)+([a-z0-9-]+)")
MAX_REFS = 3
MIN_TITLE = 3            # 자료 이름이 2자 이하면 우연히 본문에 나온다(「공고」·「법전」)
# FTN-4 v30 — «같은 센터 두 번 끊기»(④)의 범위를 **제도(policy) 답**으로 좁힌다(FTN4 §31-6 · §32-2 ①).
#   v29 는 이 규칙을 모든 유형에 걸었고, 표본에서 «두 번째 인용» 이 167 → 82건으로 줄어 서빙에서도
#   두 번째 인용 **일반**이 줄었습니다(인용 88.3 → 81.5 · 안내 96.3 → 86.4 · AUP 아래).
#   그 규칙이 겨눈 실패는 **제도 문항 하나**(`INT-MID-017` — 기대 `hud`·`manual` 을 비우고
#   `policy-match` 를 두 번 인용)였고, 학습 표본에서 «같은 센터 두 번» 이 문제였던 자리도 제도 답뿐입니다.
#   자료 안내(guide) 답의 두 번째 추천은 **다른 자료**이고(지침 10 «안내 답은 추천한 자료마다 그 번호»,
#   안내 틀 «추천 자료 1~3개»), 같은 센터의 다른 조각(같은 디지털 서재의 다른 권 등)이 정답인 자리가 많습니다.
#   계산·상담 답도 근거가 한 센터에 몰린 자리에서 두 조각을 함께 쓰는 것이 정상입니다.
#   그래서 v30 은 **제도 답에만** «같은 센터 두 번째는 뺀다» 를 남깁니다 — 정밀도 이득은 제도에서 지키고,
#   두 번째 인용 밀도는 되돌린다(§32-3 의 표).
COLLAPSE_QTYPES = ("policy",)
GUIDE_STYLE = "자료 안내"      # 안내 답 — 2번째 인용을 채우는 유형(§10-3·v20)
GUIDE_REFS = 2               # 안내 답이 달 인용 수(지침 10번 «1~2개»)
# v28 — «기대 센터 인용 채우기»(③)를 안내에서 **제도**로 넓힌다(FTN4 §28-1 ②).
#   v27 제도 78.9(−1.4)의 실패 둘(`FW-025` 기대 `policy-match`+`kdt-calc` 인데 `transit` 만 ·
#   `INT-MID-017` 기대 `hud`+`manual` 인데 `policy-match` 만)이 모두 **기대 센터를 비운** 자리였고,
#   학습 제도 문답 33건(기대 센터 둘 이상) 가운데 기대 센터를 둘 다 인용한 것이 **1건**뿐이었습니다
#   (31건이 한 센터만). 상담은 여기 넣지 않습니다 — 상담은 §28-1 ①(«정답 센터가 없으면 인용 비우기»)과
#   방향이 반대라, 한 유형에서 두 레버를 함께 움직이지 않습니다.
COVERAGE_QTYPES = ("guide", "policy")
# 「빼야 할 섹터」 — 자료실 의도 정답표(assistant/test/witw-counseling-intents.jsonl)와 성적표 문항
# (assistant/eval/items.jsonl)이 168문에서 같은 다섯 섹터를 쓴다. 답의 근거로 삼기보다 배경·원전·학습용인 곳이다.
EXCLUDE_SECTORS = ("dacum", "grad", "library", "parsons", "theory")


def evidence_blocks(text):
    """`<evidence id="eN">…</evidence>` → [(n, 본문)] (번호 순)."""
    blocks = [(int(n), body.strip()) for n, body in EVIDENCE_BLOCK.findall(text or "")]
    blocks.sort(key=lambda pair: pair[0])
    return blocks


def title_name(body):
    """근거 본문 첫머리의 자료 이름 — `【커리어넷 — 직업 사전】` → `커리어넷`."""
    match = TITLE.match(body or "")
    if not match:
        return ""
    return TITLE_CUT.split(match.group(1).strip())[0].strip()


def sector_of(body):
    """근거 본문이 가리키는 섹터 — `(화면: ./vpi/?q=…)` → `vpi`. 주소가 없으면 빈 값."""
    match = SCREEN.search(body or "")
    return match.group(1) if match else ""


def mentioned_refs(answer, blocks, skip=(), limit=MAX_REFS, exclude=(), blocked=()):
    """답 본문이 이름으로 부른 자료의 번호 — `skip`(이미 인용한 번호)은 빼고, `limit`까지만.

    `exclude`(빼야 할 섹터)에 드는 근거는 답이 이름을 불렀어도 더하지 않는다.
    `blocked`(v23 — 잡음으로 끼운 자리)도 더하지 않는다. «다른 도구» 조각처럼 섹터는 실제여도
    답이 쓰지 않은 함정이 있기 때문이다.
    """
    text = re.sub(r"\[\[REFS:[^\]]*\]\]", " ", answer or "")
    out = []
    if limit <= 0:
        return out
    banned = {str(s) for s in (exclude or ())}
    blocked = {int(n) for n in (blocked or ())}
    for num, body in blocks:
        if len(out) >= limit:
            break
        if num in skip or num in out or num in blocked:
            continue
        if banned and sector_of(body) in banned:
            continue
        name = title_name(body)
        if len(name) < MIN_TITLE or name not in text:
            continue
        out.append(num)
    return out


def expected_sectors(record, blocks):
    """근거 블록 하나하나의 섹터 — `record['evidence'][k]['s']` 가 블록 순서와 같으면 그 값을,
    아니면 본문의 `(화면: ./섹터/…)` 주소를 쓴다(둘은 863조각에서 한 글자도 어긋나지 않았다)."""
    listed = record.get("evidence") or []
    if len(listed) == len(blocks):
        return [str((listed[k] or {}).get("s") or "") for k in range(len(blocks))]
    return [sector_of(body) for _n, body in blocks]


def coverage_refs(record, blocks, refs, banned, target=GUIDE_REFS, blocked=()):
    """자료 안내 답이 «추천한 자료»의 근거를 2개까지 달도록 채운다(FTN-4 v20, `apply()` ③).

    대상은 `expect_sectors`(질문의 정답 섹터)에 드는 근거뿐이다 — 답이 안내하는 자료이고,
    빼야 할 섹터(`banned`)는 애초에 들어오지 않는다. `blocked`(v23 — 잡음으로 끼운 자리)는 빼고 고른다.

    v26 — 자리를 셀 때 **기대 센터 인용만** 센다. 초안이 이미 단 배경·이웃 도구 인용이 두 칸을
    차지해도, 근거에 기대 센터 조각이 있으면 그 자리를 채운다(§24-2 ①). 같은 센터는 한 조각이면
    충분하므로 서로 다른 기대 센터를 모은다 — «정답 센터 + 확인 화면» 을 함께 다는 자리다.
    """
    want = {str(s) for s in (record.get("expect_sectors") or [])}
    if not want:
        return []
    sectors = expected_sectors(record, blocks)
    have = list(refs)
    blocked = {int(n) for n in (blocked or [])}

    def sector_at(num):
        return sectors[num - 1] if 1 <= num <= len(sectors) else ""

    taken = {sector_at(num) for num in have} & want
    ceiling = min(int(target), len(want))
    added = []

    def _add(num, sector):
        added.append(num)
        taken.add(sector)

    # ① v26 — 서로 다른 기대 센터를 `target` 개까지 함께 단다(«정답 센터 + 확인 화면»).
    for idx, (num, _body) in enumerate(blocks):
        if len(taken) >= ceiling or len(have) + len(added) >= MAX_REFS:
            break
        if num in have or num in added or num in blocked:
            continue
        sector = sectors[idx] if idx < len(sectors) else ""
        if sector not in want or sector in banned or sector in taken:
            continue
        _add(num, sector)
    # ② v20 그대로 — 기대 센터가 하나뿐인 안내 문답은 전체 인용을 2개까지 채운다.
    for idx, (num, _body) in enumerate(blocks):
        if len(have) + len(added) >= target or len(have) + len(added) >= MAX_REFS:
            break
        if num in have or num in added or num in blocked:
            continue
        sector = sectors[idx] if idx < len(sectors) else ""
        if sector not in want or sector in banned:
            continue
        _add(num, sector)
    return added


def collapse_same_sector(record, blocks, refs, sectors=None):
    """같은 센터를 두 번 가리키는 인용에서 **뒤엣것을 뺀다** — FTN-4 v29(§30-1 ②).

    v28 은 제도 답에 «기대 센터 채우기» 를 넣었지만(`COVERAGE_QTYPES`), 학습 표본 490건 중 **46건**이
    `law`+`law`·`pay-calc`+`pay-calc` 처럼 같은 센터를 두 조각 인용하고 있었습니다. 서빙 `INT-MID-017` 이
    기대 센터(`hud`·`manual`)를 비우고 `policy-match` 를 **두 번** 고른 모양은 바로 이 표본에서 배운 것입니다.

    규칙
      · 인용 순서대로 보며 센터를 하나씩만 남긴다(센터가 빈 조각은 세지 않는다 — 화면 주소가 없는 근거).
      · 답이 뺄 조각의 **자료 이름을 부르고 있으면** 그 자리는 건너뛴다(근거와 답이 어긋난다).
      · 남는 인용이 하나도 없게 되는 경우는 없다(첫 조각은 언제나 남는다).

    돌려주는 값 — (남길 번호들, 뺀 번호들).
    """
    if len(refs) < 2:
        return list(refs), []
    sectors = sectors if sectors is not None else expected_sectors(record, blocks)
    bodies = {num: body for num, body in blocks}
    answer = record.get("answer") or ""
    kept, dropped, seen = [], [], set()
    for num in refs:
        sector = sectors[num - 1] if 1 <= num <= len(sectors) else ""
        if not sector or sector not in seen:
            kept.append(num)
            if sector:
                seen.add(sector)
            continue
        name = title_name(bodies.get(num, ""))
        if len(name) >= MIN_TITLE and name in answer:      # 답이 이 자료를 부른다 — 빼면 근거와 어긋난다
            kept.append(num)
            continue
        dropped.append(num)
    return kept, dropped


def plan_order(ident, n, refs=()):
    """레코드마다 정해지는 근거 순서 — `order[i]` 는 새 i번째 자리에 올 **옛 0-based 자리**.

    인용 번호가 그대로 남는 순서(=제자리)는 고르지 않는다. 그래야 학습 답의 번호가 실제로 움직이고,
    «첫째를 고르면 맞는다»는 지름길이 데이터에서 사라진다(같은 순서가 나오면 다시 뽑고, 끝내
    안 되면 한 칸씩 돌린다).
    """
    if n < 2:
        return list(range(n))
    seed = int(hashlib.sha256(str(ident).encode("utf-8")).hexdigest()[:16], 16)
    rng = random.Random(seed)
    identity = list(range(n))
    old_refs = sorted(int(r) - 1 for r in refs if 1 <= int(r) <= n)

    def same_numbers(order):
        moved = sorted(order.index(old) + 1 for old in old_refs)
        return moved == sorted(int(r) for r in refs if 1 <= int(r) <= n)

    for _ in range(12):
        order = rng.sample(identity, n)
        if order == identity:
            continue
        if old_refs and same_numbers(order):
            continue
        return order
    shift = 1 + (seed % (n - 1))
    return identity[shift:] + identity[:shift]


def apply(record, max_refs=MAX_REFS, exclude=None):
    """한 레코드에 ①·②를 적용한 사본과 «무엇을 했는지»를 돌려준다.

    돌려주는 사본의 `input` 은 근거 블록의 순서·번호만 바뀌고(본문은 그대로), `refs` 는 새 번호다.
    근거가 1개 이하거나 거절 문답이면 그대로 돌려준다(했음 = False).
    `exclude` 를 주지 않으면 레코드의 `exclude` 칸을 쓰고, 그도 없으면 `EXCLUDE_SECTORS` 다.
    """
    text = record.get("input", "") or ""
    blocks = evidence_blocks(text)
    banned = record.get("exclude") if exclude is None else exclude
    if banned is None:
        banned = EXCLUDE_SECTORS
    banned = {str(s) for s in (banned or ())}
    info = {"permuted": False, "refs_before": list(record.get("refs") or []), "mentioned": [],
            "coverage": [], "collapse": [], "skipped": [], "order": [], "exclude": sorted(banned)}
    if len(blocks) < 2:
        return dict(record), info

    bodies = {num: body for num, body in blocks}
    # v23 — 잡음으로 끼운 자리(배경·다른 도구)는 인용으로 확정하지 않는다. 레코드의 `evidence` 칸에
    # `distract: True` 로 표시되어 있다(블록 수와 같을 때만 — 다르면 화면 주소로 판정한다).
    listed = record.get("evidence") or []
    blocked = set()
    if len(listed) == len(blocks):
        blocked = {num for (num, _body), entry in zip(blocks, listed)
                   if isinstance(entry, dict) and entry.get("distract")}
    refs, seen = [], set()
    for ref in record.get("refs") or []:
        try:
            num = int(ref)
        except (TypeError, ValueError):
            continue
        if 1 <= num <= len(blocks) and num not in seen:
            seen.add(num)
            refs.append(num)
    extra = mentioned_refs(record.get("answer") or "", blocks, skip=seen, limit=max_refs - len(refs),
                           exclude=banned, blocked=blocked)
    if len(refs) < max_refs:
        refs.extend(extra)
    info["mentioned"] = extra
    # ③ 자료 안내·제도 답 — 기대 센터의 근거를 2개까지 채운다(v20 안내 · v28 제도).
    #    초안이 단 인용은 그대로 둔다.
    coverage = []
    if record.get("style") == GUIDE_STYLE or record.get("qtype") in COVERAGE_QTYPES:
        coverage = coverage_refs(record, blocks, refs, banned, blocked=blocked)
        refs.extend(coverage)
    info["coverage"] = coverage
    info["skipped"] = [num for num, body in blocks if sector_of(body) in banned]
    # ④ v29 — «서로 다른 센터 두 개»: 같은 센터를 두 번 가리키면 뒤엣것을 뺀다(§30-1 ②).
    #    안내·제도 채우기(③)가 끝난 뒤에 본다 — 채우기가 «서로 다른 센터» 를 고르는 규칙은 그대로다.
    #    v30 — 범위를 **제도 답**으로 좁힌다(`COLLAPSE_QTYPES`). 다른 유형은 두 번째 인용을 그대로 둔다(§32-2 ①).
    if record.get("qtype") in COLLAPSE_QTYPES:
        refs, collapsed = collapse_same_sector(record, blocks, refs)
    else:
        collapsed = []
    info["collapse"] = collapsed


    order = plan_order(record.get("id", "?"), len(blocks), refs)
    info["order"] = order
    info["permuted"] = order != list(range(len(blocks)))

    # 새 번호 = 새 자리 + 1. 인용은 새 번호 순으로 다시 적는다.
    where = {old + 1: new + 1 for new, old in enumerate(order)}
    new_refs = sorted(where[num] for num in refs)

    rebuilt = "\n".join(f'<evidence id="e{new + 1}">{bodies[old + 1]}</evidence>' for new, old in enumerate(order))
    first = EVIDENCE_BLOCK.search(text)
    span_end = 0
    for match in EVIDENCE_BLOCK.finditer(text):
        span_end = match.end()
    out = text[: first.start()] + rebuilt + text[span_end:]

    shaped = dict(record)
    shaped["input"] = out
    shaped["refs"] = new_refs
    return shaped, info


def stats(rows):
    """조립된 학습 입력의 인용 분포 — 한 자리에 몰렸는지 한눈에 보려고."""
    by_position, none, multi = {}, 0, 0
    for row in rows:
        nums = (row.get("meta") or {}).get("refs") or []
        if not nums:
            none += 1
        if len(nums) > 1:
            multi += 1
        for num in nums:
            by_position[f"e{num}"] = by_position.get(f"e{num}", 0) + 1
    total = sum(by_position.values()) or 1
    top = max(by_position.values()) if by_position else 0
    return {"e_number": dict(sorted(by_position.items())), "none": none, "two_or_more": multi,
            "top_share": round(top / total, 3)}
