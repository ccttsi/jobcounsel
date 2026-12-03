#!/usr/bin/env python3
"""위트(WITW) 섹터 장부 ↔ 일다리(ILDARI) 파트판 동기화

  python3 ops/scripts/sync_ildari.py            # 장부의 «desk 명찰»을 읽어 board.json 을 맞춘다
  python3 ops/scripts/sync_ildari.py --check    # 쓰지 않고 어긋난 곳만 알린다(어긋나면 종료 1)
  python3 ops/scripts/sync_ildari.py --check -v # 맞은 줄까지 함께 본다

명찰 — assets/tools.js 의 섹터 한 칸에 한 줄로 단다.
  desk:false                                            읽는 자료(이론·원전·서재·브리핑…) — 일다리 파트판에 넣지 않는다
  desk:{kind:'판정',when:'…',parts:['kuk','crisis']}     실무 도구 — 일다리 파트판에 넣는다
    kind   도구 종류 표지(계산·법령·판정·검사·서류·면접·탐색·제도·점검·접수·용어·통계·대화)
    when   «이럴 때» 한 줄 — 파트판에서 그 도구를 언제 꺼내는지
    parts  이 도구를 꺼내는 파트 id (desk/data/board.json 의 parts[].id). 한 도구가 여러 파트에 들어가도 된다.

무엇을 맞추나 — desk/data/board.json 의 세 칸만.
  tools[id] = when · kinds[id] = kind · parts[].tools 구성원(들어갈 곳에 없으면 맨 뒤에 붙이고, 명찰에 없는 파트에서는 뺀다)
  파트의 label·lead·asks·band·group 과 파트 안 도구 «순서» 는 사람이 고르는 값이라 건드리지 않는다
  (새 도구는 그 파트의 맨 뒤에 붙는다 — 사람이 순서를 바꾸고 싶으면 board.json 에서 옮기면 되고, 다음 동기화가 순서를 되돌리지 않는다).
  파트 안 도구마다 «이럴 때»를 덮어쓰는 {id, when} 모양도 그대로 보존한다.

이 검사가 잡는 것 — 위트에 새 섹터를 넣으면서 일다리 편입 여부를 빠뜨린 경우.
  · 명찰이 없다 (desk: 도 한 줄 없다)                     → 실패
  · desk:{…} 인데 kind·when·parts 가 비었거나 파트 id 가 board.json 에 없다 → 실패
  · desk:false 인데 board.json 에 남아 있다                → 실패
  · board.json 에만 있고 장부에 없는 도구 id               → 실패
  · 명찰과 board.json 의 tools·kinds·parts 가 어긋난다      → 실패 (--check) / --check 없이 돌리면 맞춘다

CI — ops/scripts/validate_repo.py 의 `ildari` 검사가 이 파일을 `--check` 로 부른다(static-checks).
"""
import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOOLS = os.path.join(ROOT, "assets", "tools.js")
BOARD = os.path.join(ROOT, "desk", "data", "board.json")
KINDS = ("계산", "법령", "판정", "검사", "서류", "면접", "탐색", "제도", "점검", "접수", "용어", "통계", "대화")

problems = []   # (섹터 id, 메시지)
notes = []


def fail(sec, msg):
    problems.append((sec, msg))


def load_board():
    with open(BOARD, encoding="utf-8") as fh:
        return json.load(fh)


def save_board(board):
    text = json.dumps(board, ensure_ascii=False, indent=2) + "\n"
    with open(BOARD, "w", encoding="utf-8") as fh:
        fh.write(text)


def read_sectors():
    """assets/tools.js 의 JC_TOOLS 한 칸씩 — id 와 desk 명찰만 읽는다."""
    raw = open(TOOLS, encoding="utf-8").read()
    start = raw.find("window.JC_TOOLS")
    end = raw.find("window.JC_LINKS")
    if start < 0 or end < 0:
        fail("-", "assets/tools.js 에서 JC_TOOLS·JC_LINKS 자리를 찾지 못했다")
        return []
    body = raw[start:end]
    blocks = re.split(r"\n\s*\{(?=id:')", body)[1:]
    out = []
    for block in blocks:
        m = re.search(r"id:'([^']+)'", block)
        if not m:
            fail("-", "섹터 한 칸에서 id 를 읽지 못했다")
            continue
        sid = m.group(1)
        labels = re.findall(r"^\s*desk\s*:", block, re.M)
        if not labels:
            forecast = "desk:{kind:'…',when:'…',parts:['…']} 또는 desk:false"
            fail(sid, "desk 명찰이 없다 — " + forecast)
            out.append((sid, None))
            continue
        if len(labels) > 1:
            fail(sid, "desk 명찰이 두 번 이상 있다(한 줄만 단다)")
            out.append((sid, None))
            continue
        if re.search(r"^\s*desk\s*:\s*false\s*\}?\s*,?\s*$", block, re.M):
            out.append((sid, False))
            continue
        m = re.search(r"^\s*desk\s*:\s*\{(.*?)\}\s*\}?\s*,?\s*$", block, re.M)
        if not m:
            fail(sid, "desk 명찰이 desk:false 도 desk:{…} 도 아니다")
            out.append((sid, None))
            continue
        inside = m.group(1)
        k = re.search(r"kind\s*:\s*'([^']*)'", inside)
        w = re.search(r"when\s*:\s*'([^']*)'", inside)
        p = re.search(r"parts\s*:\s*\[([^\]]*)\]", inside)
        kind = (k.group(1).strip() if k else "")
        when = (w.group(1).strip() if w else "")
        parts = re.findall(r"'([^']+)'", p.group(1)) if p else []
        if not kind:
            fail(sid, "desk 명찰에 kind(도구 종류)가 없다")
        elif kind not in KINDS:
            fail(sid, "desk 명찰의 kind '%s' 가 정해진 종류(%s) 밖이다" % (kind, "·".join(KINDS)))
        if not when:
            fail(sid, "desk 명찰에 when(«이럴 때» 한 줄)이 없다")
        if not parts:
            fail(sid, "desk 명찰에 parts(들어갈 파트 id)가 하나도 없다 — 실무 도구가 아니면 desk:false 로 둔다")
        seen = set()
        clean = []
        for pid in parts:
            if pid in seen:
                fail(sid, "desk 명찰의 parts 에 같은 파트가 두 번 있다: %s" % pid)
                continue
            seen.add(pid)
            clean.append(pid)
        out.append((sid, {"kind": kind, "when": when, "parts": clean}))
    return out


def part_member(x):
    return x if isinstance(x, str) else (x or {}).get("id", "")


def plan(sectors, board):
    """명찰과 파트판을 견주어 (고칠 것, 문제) 를 돌려준다. board 는 읽기만 한다."""
    tools_now = dict(board.get("tools") or {})
    kinds_now = dict(board.get("kinds") or {})
    parts_now = board.get("parts") or []
    part_ids = [p.get("id", "") for p in parts_now]
    desk = {}
    for sid, label in sectors:
        desk[sid] = label
    for sid, label in sectors:
        if label and isinstance(label, dict):
            for pid in label["parts"]:
                if pid not in part_ids:
                    fail(sid, "desk 명찰이 board.json 에 없는 파트를 가리킨다: %s (있는 파트: %s)"
                         % (pid, "·".join(part_ids)))
    # 장부에 없는 board 도구 / desk:false 인데 남아 있는 도구
    for tid in tools_now:
        if tid not in desk:
            fail(tid, "board.json 의 tools·kinds·parts 에 있는데 assets/tools.js 장부에 그 섹터가 없다")
        elif desk[tid] is False:
            fail(tid, "desk:false(읽는 자료)인데 board.json 에 남아 있다 — 파트판에서 뺀다")
    for pid in part_ids:
        p = next((x for x in parts_now if x.get("id") == pid), {})
        for x in p.get("tools") or []:
            tid = part_member(x)
            if tid and tid not in desk:
                fail(tid, "파트 '%s' 가 장부에 없는 도구를 쓰고 있다" % pid)
            elif tid and desk[tid] is False:
                fail(tid, "파트 '%s' 가 desk:false(읽는 자료) 도구를 쓰고 있다" % pid)
            # desk:{…} 인데 명찰 parts 에 이 파트가 없는 경우는 «어긋남»이라 --check 가 알리고,
            # --check 없이 돌리면 이 파트에서 뺀다(자동 편입의 반대쪽 — 뺀 것도 장부를 따른다).

    # 새 board 모양 만들기 — 칸 순서(v·about·groups·tools·kinds·parts·asks)와
    # tools·kinds 의 지금 줄 순서는 그대로 두고, 새 도구만 장부 순서대로 뒤에 붙인다(사람이 읽는 순서를 흔들지 않는다).
    labelled = [(sid, lab) for sid, lab in sectors if isinstance(lab, dict)]
    ordered = {}
    for tid in tools_now:
        lab = desk.get(tid)
        if isinstance(lab, dict):
            ordered[tid] = lab["when"]
    for sid, lab in labelled:
        ordered.setdefault(sid, lab["when"])
    new_kinds = {}
    for tid in kinds_now:
        lab = desk.get(tid)
        if isinstance(lab, dict):
            new_kinds[tid] = lab["kind"]
    for sid, lab in labelled:
        new_kinds.setdefault(sid, lab["kind"])
    new_parts = []
    for p in parts_now:
        pid = p.get("id", "")
        keep = []
        present = set()
        for x in p.get("tools") or []:
            tid = part_member(x)
            if not tid:
                continue
            if tid in present:
                fail(tid, "파트 '%s' 에 같은 도구가 두 번 들어 있다" % pid)
                continue
            label = desk.get(tid)
            if isinstance(label, dict) and pid in label["parts"]:
                keep.append(x)          # 순서·{id,when} 덮어쓰기는 사람이 고른 값이다 — 그대로 둔다
                present.add(tid)
        for sid, label in sectors:      # 새로 들어온 도구는 맨 뒤에 장부 순서대로
            if isinstance(label, dict) and pid in label["parts"] and sid not in present:
                keep.append(sid)
                present.add(sid)
        if not keep:
            fail(pid, "파트에 도구가 하나도 없다 — 명찰 parts 에 이 파트를 단 섹터가 있는지 본다")
        np = dict(p)
        np["tools"] = keep
        new_parts.append(np)

    new_board = dict(board)
    new_board["tools"] = ordered
    new_board["kinds"] = new_kinds
    new_board["parts"] = new_parts
    return new_board


def diff_lines(now, new):
    lines = []
    for key, label in (("tools", "«이럴 때»"), ("kinds", "종류")):
        a, b = now.get(key) or {}, new.get(key) or {}
        for tid in b:
            if tid not in a:
                lines.append("%s %s — board.json 에 없다" % (tid, key))
            elif a[tid] != b[tid]:
                lines.append("%s %s — board.json 「%s」 ≠ 장부 「%s」" % (tid, label, a[tid], b[tid]))
        for tid in a:
            if tid not in b:
                lines.append("%s %s — 장부에 없는데 board.json 에 있다" % (tid, key))
    a_parts = {p.get("id"): [part_member(x) for x in (p.get("tools") or [])] for p in now.get("parts") or []}
    b_parts = {p.get("id"): [part_member(x) for x in (p.get("tools") or [])] for p in new.get("parts") or []}
    for pid in b_parts:
        if pid not in a_parts:
            lines.append("파트 %s — board.json 에 없다" % pid)
            continue
        add = [t for t in b_parts[pid] if t not in a_parts[pid]]
        drop = [t for t in a_parts[pid] if t not in b_parts[pid]]
        if add:
            lines.append("파트 %s — 넣을 도구: %s" % (pid, "·".join(add)))
        if drop:
            lines.append("파트 %s — 뺄 도구: %s" % (pid, "·".join(drop)))
    for pid in a_parts:
        if pid not in b_parts:
            lines.append("파트 %s — 장부에 없다" % pid)
    return lines


def main():
    ap = argparse.ArgumentParser(description="위트 섹터 장부 ↔ 일다리 파트판 동기화")
    ap.add_argument("--check", action="store_true", help="쓰지 않고 어긋난 곳만 검사한다(어긋나면 종료 1)")
    ap.add_argument("-v", "--verbose", action="store_true", help="맞은 줄까지 함께 보여 준다")
    args = ap.parse_args()

    board = load_board()
    sectors = read_sectors()
    new_board = plan(sectors, board)
    changes = diff_lines(board, new_board)
    desk_n = sum(1 for _s, l in sectors if isinstance(l, dict))
    no_n = sum(1 for _s, l in sectors if l is False)

    if args.check:
        if problems:
            print("✗ 일다리 파트판 검사 — %d건" % len(problems))
            for sid, msg in problems[:80]:
                print("    - %s: %s" % (sid, msg))
            if len(problems) > 80:
                print("    … 그 밖 %d건" % (len(problems) - 80))
        if changes:
            print("✗ 일다리 파트판이 장부와 어긋난다 — %d건 (고치려면 --check 없이 실행)" % len(changes))
            for line in changes[:60]:
                print("    - " + line)
            if len(changes) > 60:
                print("    … 그 밖 %d건" % (len(changes) - 60))
        if problems or changes:
            return 1
        note = "일다리 파트판 ∥ 섹터 장부 — %d섹터(실무 %d · 읽는 자료 %d) · 도구 %d · 파트 %d 일치" % (
            len(sectors), desk_n, no_n, len(new_board.get("tools") or {}), len(new_board.get("parts") or []))
        print("✓ " + note)
        return 0

    if problems:
        print("✗ 일다리 파트판을 맞추지 못했다 — 명찰부터 고친다(%d건)" % len(problems))
        for sid, msg in problems[:80]:
            print("    - %s: %s" % (sid, msg))
        return 1
    if not changes:
        print("· 일다리 파트판은 이미 장부와 같다 — %d섹터(실무 %d · 읽는 자료 %d) · 도구 %d · 파트 %d" % (
            len(sectors), desk_n, no_n, len(new_board.get("tools") or {}), len(new_board.get("parts") or [])))
        return 0
    save_board(new_board)
    print("✓ 일다리 파트판을 장부에 맞췄다 — %d건" % len(changes))
    for line in changes[:80]:
        print("    - " + line)
    if len(changes) > 80:
        print("    … 그 밖 %d건" % (len(changes) - 80))
    return 0


if __name__ == "__main__":
    sys.exit(main())
