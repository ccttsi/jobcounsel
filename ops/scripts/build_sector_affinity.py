#!/usr/bin/env python3
"""섹터 연관 지도 만들기 — 「다음에 열 자료」를 미리 알기 위한 정적 상관관계 (결정론적 · 지어낸 값 0)

  python3 ops/scripts/build_sector_affinity.py            # data/sector-affinity.json 을 다시 만든다
  python3 ops/scripts/build_sector_affinity.py --check    # 지금 파일이 원본들과 맞는지 본다(다르면 1)

무엇으로 만드나 (모두 저장소 안의 실제 자료다)
  · assets/tools.js ................ 섹터 id·번호·제목·경로·검색어(tags), 그리고 자료실이 직접 적은 연결 짝(JC_LINKS)
  · flow/data/graph.json ........... 두 섹터가 함께 쓰는 말·연결 짝으로 매긴 시너지 무게(w) — build_flow_graph.py 산출물
  · assistant/data/graph.json ...... 제도·법령 지식 그래프 — 섹터↔섹터 엣지, 같은 제도/조건을 함께 거느린 두 섹터
  · <섹터>/index.html .............. 그 지면이 실제로 읽는 JSON(작은 것 하나만)과 파일 크기

무엇을 만드나 (data/sector-affinity.json — 화면이 읽는 공개 자료)
  sectors{}  섹터마다  제목(t) · 경로(p) · 지면 크기(b) · 대표 검색어(g) · 함께 받을 작은 자료(e)
             이어질 섹터 줄(n) — 연관도 0~1000 과 근거(link·pair·graph·graph2·tags). 방향이 없어
             두 섹터의 줄에 같은 점수로 두 번 실린다(한쪽에만 보이는 일이 없다 — JC_LINKS와 같은 규칙).
  stats{}    섹터·짝 수, 근거별 기여, 가장 센 짝

왜 정적으로 굽나
  브라우저가 지면을 열 때마다 41개 섹터를 서로 견주면 무겁다. 연관도는 자료가 바뀔 때만 바뀌므로
  저장소에서 한 번 구워 두고, 화면은 «지금 보는 섹터의 줄»만 읽는다. 사용 기록(이 기기 안)은 화면이 더한다.

원칙
  · 근거가 없는 짝은 싣지 않는다. 숫자는 위 자료에서 나온 것만 쓴다(지어낸 가중치로 순위를 만들지 않는다).
  · 같은 원본이면 언제 돌려도 같은 파일이 나온다(정렬·반올림·시각 없음). 그래서 --check 로 대조할 수 있다.
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCRIPTS = os.path.join(ROOT, "ops", "scripts")
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)

import build_flow_graph as F  # noqa: E402  (섹터 장부 파서를 그대로 쓴다 — 두 곳에서 따로 읽지 않는다)

TOOLS = os.path.join(ROOT, "assets", "tools.js")
FLOW = os.path.join(ROOT, "flow", "data", "graph.json")
GRAPH = os.path.join(ROOT, "assistant", "data", "graph.json")
OUT = os.path.join(ROOT, "data", "sector-affinity.json")

# 근거마다의 최대 기여(합 134) — 한 짝이 모든 근거에서 최고일 때 1000이 된다.
W_LINK = 40          # 자료실이 직접 적은 연결 짝(JC_LINKS)
W_PAIR = 30          # 플로우 시너지 무게(w 0~8)
W_GRAPH = 24         # 제도 지식 그래프의 섹터↔섹터 엣지
W_GRAPH2 = 18        # 같은 제도·조건을 함께 거느린 두 섹터(2-hop)
W_TAGS = 22          # 검색어가 겹치는 정도(코사인)
W_MAX = W_LINK + W_PAIR + W_GRAPH + W_GRAPH2 + W_TAGS

# 화면이 함께 받아 둘 작은 자료의 상한 — 넘으면 지면만 받는다(데이터 절약)
ENTRY_JSON_CAP = 120 * 1024
# 한 섹터에 싣는 대표 검색어 수
TOP_TAGS = 8
# 한 섹터의 줄에 «자기 기준»으로 남기는 짝 수. 다른 쪽이 자기 1~8위로 꼽은 짝은 8을 넘어도 남긴다 —
# 잘라 버리면 한쪽 화면에만 보이는 짝이 생긴다(JC_LINKS가 한쪽에만 보이지 않게 한 것과 같은 약속).
TOP_PAIRS = 8
# 이보다 약한 짝은 싣지 않는다(0~1000)
MIN_PAIR = 80


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def digest():
    h = hashlib.sha256()
    for path in (TOOLS, FLOW, GRAPH):
        h.update(read(path).encode("utf-8"))
    return h.hexdigest()[:16]


def tag_tokens(tags):
    """검색어 하나를 견주기 좋게 — 소문자·공백 제거(flow 그래프와 같은 규칙)."""
    out = set()
    for word in tags or []:
        w = F.norm(word)
        if 2 <= len(w) <= 24:
            out.add(w)
    return out


def entry_resources(sector_id, path):
    """그 지면이 실제로 읽는 JSON 가운데 작은 것 하나 + 지면 파일 크기.

    index.html 안에 적힌 「…json」 글자를 그대로 따라가되, 저장소에 실제로 있는 파일만 쓴다.
    크기 상한(ENTRY_JSON_CAP)을 넘는 자료는 넣지 않는다 — 미리 받다가 데이터를 태우지 않게.
    """
    page = os.path.join(ROOT, path.strip("./").rstrip("/"), "index.html")
    if not os.path.isfile(page):
        return None, []
    size = os.path.getsize(page)
    text = read(page)
    seen = []
    for ref in re.findall(r"[\"']([^\"'<>\s]+\.json)[\"']", text):
        if ref.startswith("http") or ref.startswith("//"):
            continue
        local = os.path.normpath(os.path.join(os.path.dirname(page), ref))
        if not os.path.isfile(local) or local in seen:
            continue
        seen.append(local)
    picked = []
    for local in seen:
        b = os.path.getsize(local)
        if b <= ENTRY_JSON_CAP:
            rel = os.path.relpath(local, ROOT).replace(os.sep, "/")
            picked.append([rel, b])
            break
    return size, picked


def build():
    tools, links = F.parse_tools()
    if not tools:
        raise SystemExit("✗ assets/tools.js 에서 섹터를 읽지 못했다")
    by_id = {t["id"]: t for t in tools}
    ids = [t["id"] for t in sorted(tools, key=lambda x: (x["no"] or "99"))]

    flow = json.loads(read(FLOW))
    graph = json.loads(read(GRAPH))

    # ---------- 근거 ① 자료실이 적은 연결 짝 ----------
    link_set = set()
    for a, b in links:
        if a in by_id and b in by_id and a != b:
            link_set.add(tuple(sorted((a, b))))

    # ---------- 근거 ② 플로우 시너지 무게 ----------
    pair_w = {}
    for p in flow.get("pairs", []):
        a, b = p.get("a"), p.get("b")
        if a in by_id and b in by_id and a != b:
            pair_w[tuple(sorted((a, b)))] = int(p.get("w") or 0)

    # ---------- 근거 ③④ 제도 지식 그래프 ----------
    sector_nodes = {n["id"].split(":", 1)[1] for n in graph.get("nodes", []) if n.get("type") == "sector"}
    edge_n, hop_n = {}, {}
    hub = {}
    for e in graph.get("edges", []):
        a, b = e.get("from", ""), e.get("to", "")
        sa = a.split(":", 1)[1] if a.startswith("sector:") else None
        sb = b.split(":", 1)[1] if b.startswith("sector:") else None
        if sa and sb and sa != sb and sa in by_id and sb in by_id:
            k = tuple(sorted((sa, sb)))
            edge_n[k] = edge_n.get(k, 0) + 1
        elif sa and not sb:
            hub.setdefault(b, set()).add(sa)
        elif sb and not sa:
            hub.setdefault(a, set()).add(sb)
    for node, owners in hub.items():
        owners = sorted(o for o in owners if o in by_id)
        for i, a in enumerate(owners):
            for b in owners[i + 1:]:
                k = tuple(sorted((a, b)))
                hop_n[k] = hop_n.get(k, 0) + 1

    # ---------- 근거 ⑤ 검색어가 겹치는 정도 ----------
    tags_of = {t["id"]: tag_tokens(t.get("tags")) for t in tools}
    # 여러 섹터가 함께 쓰는 흔한 말(「AI」)은 대표 검색어에서 뺀다 — 어디에나 있어 «그 섹터다움»이 아니다.
    df = {}
    for t in tags_of.values():
        for w in t:
            df[w] = df.get(w, 0) + 1

    def shared_tags(a, b):
        A, B = tags_of[a], tags_of[b]
        if not A or not B:
            return 0.0
        return len(A & B) / math.sqrt(len(A) * len(B))

    # ---------- 짝마다의 점수 ----------
    all_pairs = set(link_set) | set(pair_w) | set(edge_n) | set(hop_n)
    rows = []
    for a, b in sorted(all_pairs):
        if a not in by_id or b not in by_id:
            continue
        if shared_tags(a, b) <= 0 and (a, b) not in link_set and (a, b) not in pair_w \
                and (a, b) not in edge_n and (a, b) not in hop_n:
            continue
        raw = 0.0
        why = []
        if (a, b) in link_set:
            raw += W_LINK
            why.append("link")
        w = pair_w.get((a, b), 0)
        if w:
            raw += W_PAIR * min(w, 8) / 8.0
            why.append("pair")
        n = edge_n.get((a, b), 0)
        if n:
            raw += W_GRAPH * min(n, 4) / 4.0
            why.append("graph")
        h = hop_n.get((a, b), 0)
        if h:
            raw += W_GRAPH2 * min(h, 2) / 2.0
            why.append("graph2")
        cos = shared_tags(a, b)
        if cos > 0:
            raw += W_TAGS * cos
            why.append("tags")
        score = int(round(1000.0 * raw / W_MAX))
        if score < MIN_PAIR:
            continue
        rows.append([a, b, score, "+".join(why)])

    # ---------- 섹터마다의 줄(짝 상위) ----------
    # 두 섹터의 줄은 «방향 없는 짝»이다 — 한쪽이 자기 1~8위로 꼽은 짝은 다른 쪽 줄에도 같은 점수로 실린다.
    score_of = {}
    for a, b, score, why in rows:
        score_of[(a, b)] = (score, why)
    rank_of = {i: [] for i in ids}
    for a, b, score, why in rows:
        rank_of[a].append((score, b))
        rank_of[b].append((score, a))
    keep = set()
    for i in ids:
        for score, j in sorted(rank_of[i], key=lambda x: (-x[0], by_id[x[1]]['no']))[:TOP_PAIRS]:
            keep.add(tuple(sorted((i, j))))
    per = {i: [] for i in ids}
    for a, b in keep:
        score, why = score_of[(a, b)]
        per[a].append((score, b, why))
        per[b].append((score, a, why))
    for i in per:
        per[i] = [{'to': b, 's': score, 'why': why} for score, b, why in
                  sorted(per[i], key=lambda x: (-x[0], by_id[x[1]]['no']))]

    # ---------- 섹터 정보 ----------
    sectors = {}
    for i in ids:
        t = by_id[i]
        size, entries = entry_resources(i, t["path"])
        own = sorted((w for w in tags_of[i] if df.get(w, 0) <= 12),
                     key=lambda w: (len(w), w))[:TOP_TAGS]
        if len(own) < 3:   # 흔한 말밖에 없으면 그나마 구체적인 것부터 채운다
            own = sorted(tags_of[i], key=lambda w: (df.get(w, 0), len(w), w))[:TOP_TAGS]
        sectors[i] = {
            "t": t["title"],
            "p": t["path"].strip("./").rstrip("/"),
            "b": size or 0,
            "g": own,
            "n": per[i],
        }
        if entries:
            sectors[i]["e"] = entries

    strongest = sorted(rows, key=lambda r: (-r[2], r[0], r[1]))[:5]
    stats = {
        "sectors": len(ids),
        "pairs": len(rows),
        "with_links": sum(1 for r in rows if "link" in r[3]),
        "by_basis": {k: sum(1 for r in rows if k in r[3].split("+"))
                     for k in ("link", "pair", "graph", "graph2", "tags")},
        "strongest": [[r[0], r[1], r[2]] for r in strongest],
        "isolated": sorted(i for i in ids if not sectors[i]["n"] and i != "flow"),
    }

    data = {
        "v": 1,
        "generator": "ops/scripts/build_sector_affinity.py",
        "sources": {"tools": "assets/tools.js", "flow": "flow/data/graph.json", "graph": "assistant/data/graph.json"},
        "digest": digest(),
        "weights": {"link": W_LINK, "pair": W_PAIR, "graph": W_GRAPH, "graph2": W_GRAPH2, "tags": W_TAGS},
        "notice": "연관도는 자료실이 직접 적은 연결 짝·플로우 시너지·제도 지식 그래프·섹터 검색어가 겹치는 정도만으로 셉니다. 사용 기록은 이 기기 안에서만 더해집니다.",
        "stats": stats,
        "sectors": sectors,
    }
    return data


def main():
    parser = argparse.ArgumentParser(description="섹터 연관 지도(정적 상관관계) 생성")
    parser.add_argument("--check", action="store_true", help="지금 파일과 다시 만든 것이 같은지 본다")
    args = parser.parse_args()

    data = build()
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"

    if args.check:
        try:
            current = read(OUT)
        except OSError:
            print("✗ data/sector-affinity.json 이 없다 — build_sector_affinity.py 를 먼저 돌린다")
            return 1
        if current != text:
            print("✗ data/sector-affinity.json 이 원본과 다르다 — build_sector_affinity.py 로 다시 만든다")
            return 1
        print(f"✓ data/sector-affinity.json 이 원본과 같다 (섹터 {data['stats']['sectors']} · 짝 {data['stats']['pairs']})")
        return 0

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(text)
    st = data["stats"]
    print(f"✓ 섹터 {st['sectors']}개 · 짝 {st['pairs']}개 → data/sector-affinity.json ({len(text.encode('utf-8')):,}바이트)")
    for k, v in st["by_basis"].items():
        print(f"  근거 {k}: {v}짝")
    if st["isolated"]:
        print(f"  이어진 짝이 없는 섹터: {', '.join(st['isolated'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
