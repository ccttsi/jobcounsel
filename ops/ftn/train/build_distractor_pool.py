#!/usr/bin/env python3
"""`distractors.jsonl` 의 «다른 도구» 조각(FTN-4 v23)을 자료실 색인에서 다시 만든다.

    python3 ops/ftn/train/build_distractor_pool.py          # 파일을 다시 쓴다
    python3 ops/ftn/train/build_distractor_pool.py --check   # 지금 파일과 같은지(시험)

무엇을 만드나
  · **배경 조각**(theory·dacum·parsons·grad·library)은 v22 파일의 줄을 **그대로 둔다** — 손으로 고른
    «화면 이름처럼 보이는 이론 조각» 이라 색인에서 다시 만들면 결이 달라진다.
  · **«다른 도구» 조각**(`kind: "tool"`)은 `assistant/data/index.json` 의 섹터 문서(45개)에서 만든다 —
    제목·한 줄 설명·화면 주소·태그를 그대로 쓴다. 배경 다섯 섹터와 화면이 없는 섹터(preset·flow)는 뺀다.

왜 만드나(FTN4_COMPARISON.md §17-4·§18-2)
  v22 답이 자료 안내 3문(`FW-031`·`INT-CB-015`·`INT-TR-007`)에서 «질문 낱말과 제목이 겹치는 다른 도구» 를
  골랐다 — 내일배움카드 잔액을 물었는데 제도 설명(policy-match)을, 건설→물류 전환을 물었는데 건설 자격
  (cert)을 인용했다. 그런데 학습 490건의 안내 근거에는 **기대 섹터 밖의 실제 자료가 0건**이었다(정답일 때만
  들어 있다). 모델은 «목록에 있는 자료 가운데 제목이 질문과 겹치는 것» 을 고르는 법만 배운 셈이다.
  그래서 학습 근거에도 «낱말은 겹치지만 답이 아닌 다른 도구» 조각을 섞어, 고르는 기준을 «내용» 으로 옮긴다.

지키는 선
  · 저장소 안 자체 자료(색인 요약)에서만 만든다 — 원문 저작물·개인정보 0.
  · 같은 입력이면 같은 파일(정렬 고정, 난수 없음).
"""
import argparse
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
POOL = os.path.join(HERE, "distractors.jsonl")
INDEX = os.path.join(ROOT, "assistant", "data", "index.json")

BACKGROUND = ("dacum", "grad", "library", "parsons", "theory")
SKIP_SECTORS = set(BACKGROUND) | {"preset", "flow"}      # 화면 주소가 없는 섹터는 뺀다
MAX_DESC = 90


def short_desc(text):
    """색인 한 줄 설명 → 첫 문장, `MAX_DESC` 자까지(낱말을 자르지 않는다)."""
    text = " ".join((text or "").split())
    cut = text.find(". ")
    head = text if cut < 0 else text[:cut + 1]
    if len(head) <= MAX_DESC:
        return head
    body = head[:MAX_DESC]
    space = body.rfind(" ")
    return (body[:space] if space > 20 else body).rstrip(" ,·") + "…"


def tool_rows(index_path=INDEX):
    """색인 섹터 문서 → «다른 도구» 조각 목록(섹터 이름 순)."""
    with open(index_path, encoding="utf-8") as fh:
        index = json.load(fh)
    sectors = {row["id"]: row for row in index.get("sectors") or [] if row.get("id")}
    rows = []
    for ident in sorted(sectors):
        if ident in SKIP_SECTORS:
            continue
        sector = sectors[ident]
        title = (sector.get("title") or "").strip()
        url = (sector.get("url") or "").strip()
        desc = short_desc(sector.get("desc"))
        if not title or not url:
            continue
        keys = [str(tag).strip() for tag in (sector.get("tags") or []) if str(tag).strip()]
        rows.append({
            "body": f"【{title}】 {desc} (화면: {url})".replace("  ", " ").strip(),
            "from": f"assistant/data/index.json#sector:{ident}",
            "keys": keys,
            "kind": "tool",
            "sector": ident,
            "title": title,
        })
    return rows


def existing_background(path=POOL):
    """지금 파일의 배경 조각 줄 — 그대로 둔다."""
    rows = []
    if not os.path.exists(path):
        return rows
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            if row.get("sector") not in BACKGROUND:
                continue
            row.setdefault("kind", "background")
            rows.append(row)
    return rows


def build(path=POOL):
    rows = existing_background(path) + tool_rows()
    rows.sort(key=lambda row: (row.get("kind", "background"), row["sector"], row["title"]))
    body = "".join(json.dumps(row, ensure_ascii=False, sort_keys=True) + "\n" for row in rows)
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(body)
    return rows


def main(argv=None):
    ap = argparse.ArgumentParser(description="distractors.jsonl 다시 만들기(다른 도구 조각)")
    ap.add_argument("--check", action="store_true", help="지금 파일이 생성 결과와 같은지")
    args = ap.parse_args(argv)
    if args.check:
        with open(POOL, encoding="utf-8") as fh:
            now = [json.loads(line) for line in fh if line.strip()]
        want = existing_background() + tool_rows()
        want.sort(key=lambda row: (row.get("kind", "background"), row["sector"], row["title"]))
        if now != want:
            print("실패: distractors.jsonl 이 생성 결과와 다르다 — build_distractor_pool.py 를 다시 돌린다")
            return 1
        print(f"OK — {len(now)}조각(배경 {sum(1 for r in now if r.get('kind') != 'tool')} · "
              f"다른 도구 {sum(1 for r in now if r.get('kind') == 'tool')})")
        return 0
    rows = build()
    print(f"저장: {POOL} — {len(rows)}조각"
          f"(배경 {sum(1 for r in rows if r.get('kind') != 'tool')} · "
          f"다른 도구 {sum(1 for r in rows if r.get('kind') == 'tool')})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
