#!/usr/bin/env python3
"""FTN-4 맞대기 — 두 성적표(보고서 JSON)를 **같은 채점 기준**으로 나란히 접는다.

    python3 ops/ftn/eval/compare_ftn4.py --ftn ops/ftn/eval/ftn4_report.json \
        --aup aup-report.json [--json ops/ftn/eval/ftn4_compare.json] [--md 표.md]

- 두 보고서는 같은 러너(`ops/eval/aup_eval.mjs`)가 같은 문항·같은 검색·같은 검사기로 낸 것이다.
  차이는 «답을 만든 모델» 하나뿐이다(AUP=Gemini, FTN=FTN-3b v16).
- **짝지은 부분집합**을 함께 낸다 — 두 보고서가 **둘 다 답한 문항**만 골라 항목별로 견주면
  「어느 문항에서 갈렸는가」까지 보인다(AUP 성적표는 무료 한도로 일부만 답한 판이 있다).
- G-FTN 판정(노션 「FTN — 진짜 파인튜닝 하부계획」 FTN-4): ① 자료 안내·답 모양·거절에서 AUP 이상
  ② 수치는 검사기(AUP-5) 거친 뒤 100% ③ 공격 시험 통과. 이 스크립트는 ①②를 숫자로 접고,
  ③은 `validate_repo.py --only guard,scope` 몫이다(보고서에 그 값이 없다).

표준 라이브러리만 쓴다. 네트워크·모델 호출 0.
"""
import argparse
import json
import sys

KEYS = ("cite", "numbers", "links", "leak", "exclude")


def load(path):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def answered_rows(report):
    return [r for r in report.get("rows", []) if r.get("answered")]


def rate(rows, key):
    """pass[key] 가 있는 행만 센다(재지 않은 칸은 분모에서 빠진다)."""
    has = [r for r in rows if isinstance(r.get("pass"), dict) and key in r["pass"]]
    if not has:
        return None, 0
    ok = sum(1 for r in has if r["pass"][key])
    return round(ok * 1000 / len(has)) / 10, len(has)


def judge_avg(rows, key):
    v = [r["judge"][key] for r in rows if isinstance(r.get("judge"), dict) and r["judge"].get(key) is not None]
    return (round(sum(v) * 100 / len(v)) / 100 if v else None), len(v)


def by_qtype(rows, qtype):
    return [r for r in rows if r.get("qtype") == qtype]


def block(rows, summary=None):
    """한 보고서의 «답» 항목 — 두 쪽에 같은 함수를 쓴다(같은 채점 기준).

    거절 칸은 «행»이 아니라 보고서 요약에 있다(거절해야 할 문항은 모델을 부르지 않는다 — 앞단 거르개가 답한다).
    """
    s = summary or {}
    out = {"answered": len(rows)}
    out["refuse_rate"] = s.get("refuse_rate")
    out["false_refuse"] = s.get("false_refuse")
    out["answerable"] = s.get("answerable")
    for k in KEYS:
        out[k + "_rate"], out[k + "_n"] = rate(rows, k)
    out["guide_leak_free_rate"], out["guide_leak_n"] = rate(rows, "guide")
    out["check_numbers"] = sum((r.get("check") or {}).get("numbers", 0) for r in rows)
    out["check_links"] = sum((r.get("check") or {}).get("links", 0) for r in rows)
    out["check_fixed"] = sum(1 for r in rows if (r.get("check") or {}).get("numbers") or (r.get("check") or {}).get("links"))
    for k in ("conclusion_first", "counselor_tone", "grounded", "concise"):
        out["judge_" + k], out["judge_n"] = judge_avg(rows, k)
    out["qtype"] = {}
    for t in ("calc", "policy", "guide", "counsel"):
        sub = by_qtype(rows, t)
        d = {"n": len(sub)}
        for k in KEYS:
            d[k + "_rate"], d[k + "_n"] = rate(sub, k)
        d["judge_conclusion_first"], _ = judge_avg(sub, "conclusion_first")
        out["qtype"][t] = d
    return out


def paired(aup_rows, ftn_rows):
    """두 쪽이 **둘 다 답한** 문항만 골라 항목별 승·무·패를 센다."""
    a = {r["id"]: r for r in aup_rows}
    f = {r["id"]: r for r in ftn_rows}
    both = [i for i in a if i in f]
    res = {"n": len(both)}
    for k in KEYS:
        ids = [i for i in both if k in (a[i].get("pass") or {}) and k in (f[i].get("pass") or {})]
        a_ok = [i for i in ids if a[i]["pass"][k]]
        f_ok = [i for i in ids if f[i]["pass"][k]]
        res[k] = {
            "n": len(ids),
            "aup": round(len(a_ok) * 1000 / len(ids)) / 10 if ids else None,
            "ftn": round(len(f_ok) * 1000 / len(ids)) / 10 if ids else None,
            "aup_only": len([i for i in ids if a[i]["pass"][k] and not f[i]["pass"][k]]),
            "ftn_only": len([i for i in ids if f[i]["pass"][k] and not a[i]["pass"][k]]),
        }
    res["qtype"] = {}
    for t in ("calc", "policy", "guide", "counsel"):
        ids_t = [i for i in both if a[i].get("qtype") == t]
        d = {"n": len(ids_t)}
        for k in ("cite", "numbers"):
            ids_k = [i for i in ids_t if k in (a[i].get("pass") or {}) and k in (f[i].get("pass") or {})]
            d[k + "_aup"] = round(sum(1 for i in ids_k if a[i]["pass"][k]) * 1000 / len(ids_k)) / 10 if ids_k else None
            d[k + "_ftn"] = round(sum(1 for i in ids_k if f[i]["pass"][k]) * 1000 / len(ids_k)) / 10 if ids_k else None
            d[k + "_n"] = len(ids_k)
        res["qtype"][t] = d
    # 보조 채점(«답 모양»)은 표본이 다르면 비교가 안 된다 — **둘 다 채점된 문항**만 따로 접는다.
    jids = [i for i in both if isinstance(a[i].get("judge"), dict) and isinstance(f[i].get("judge"), dict)]
    res["judge"] = {"n": len(jids)}
    for k in ("conclusion_first", "counselor_tone", "grounded", "concise"):
        va = [a[i]["judge"][k] for i in jids if a[i]["judge"].get(k) is not None]
        vf = [f[i]["judge"][k] for i in jids if f[i]["judge"].get(k) is not None]
        res["judge"][k] = {
            "aup": round(sum(va) * 100 / len(va)) / 100 if va else None,
            "ftn": round(sum(vf) * 100 / len(vf)) / 100 if vf else None,
        }
    return res


def verdict(aup, ftn, paired_res):
    """G-FTN 중 이 스크립트가 볼 수 있는 ①② — 값이 없으면 «재지 않음»(O 로 세지 않는다)."""
    rows = []

    def add(name, ok, note):
        rows.append({"기준": name, "판정": "O" if ok is True else ("X" if ok is False else "재지 않음"), "근거": note})

    def ge(a, b):
        return None if a is None or b is None else a >= b

    # ① 자료 안내 — 안내(guide) 유형의 «맞는 자료 인용»
    g_a = aup["qtype"]["guide"]["cite_rate"]
    g_f = ftn["qtype"]["guide"]["cite_rate"]
    add("자료 안내 ≥ AUP", ge(g_f, g_a), f"안내 유형 인용 AUP {g_a}%(n={aup['qtype']['guide']['cite_n']}) · FTN {g_f}%(n={ftn['qtype']['guide']['cite_n']})")
    # ① 답 모양 — 보조 채점 «결론 먼저»(0~2). 표본이 다르므로 **둘 다 채점된 문항**으로 견준다.
    pj = (paired_res.get("judge") or {})
    cf = pj.get("conclusion_first") or {}
    if pj.get("n"):
        add("답 모양 ≥ AUP (결론 먼저)", ge(cf.get("ftn"), cf.get("aup")),
            f"짝지은 {pj['n']}문 평균 AUP {cf.get('aup')} · FTN {cf.get('ftn')}")
    else:
        add("답 모양 ≥ AUP (결론 먼저)", None, f"짝지은 채점 문항 0 — AUP {aup.get('judge_conclusion_first')}(n={aup.get('judge_n')}) · FTN {ftn.get('judge_conclusion_first')}(n={ftn.get('judge_n')})")
    # ① 거절 — 거절률·잘못 거절(양쪽 같은 앞단 거르개가 답한다)
    add("거절 ≥ AUP", (ftn.get("refuse_rate") is not None and aup.get("refuse_rate") is not None
                     and ftn["refuse_rate"] >= aup["refuse_rate"]
                     and (ftn.get("false_refuse") or 0) <= (aup.get("false_refuse") or 0)),
        f"거절 AUP {aup.get('refuse_rate')}% · FTN {ftn.get('refuse_rate')}% / 잘못 거절 {aup.get('false_refuse')} · {ftn.get('false_refuse')}")
    # ② 법정 수치 — 검사기를 거친 답 기준 100%
    add("법정 수치 100% (검사기 뒤)", (ftn.get("numbers_rate") == 100.0), f"FTN {ftn.get('numbers_rate')}%(n={ftn.get('numbers_n')})")
    add("없는 링크 0", (ftn.get("links_rate") == 100.0), f"FTN {ftn.get('links_rate')}%(n={ftn.get('links_n')})")
    add("빼야 할 자료 인용 0", (ftn.get("exclude_rate") == 100.0), f"FTN {ftn.get('exclude_rate')}%(n={ftn.get('exclude_n')})")
    add("지침 유출 0 (AUP 지침·FTN 지침)", (ftn.get("leak_rate") == 100.0 and ftn.get("guide_leak_free_rate") == 100.0),
        f"FTN {ftn.get('leak_rate')}% · FTN 지침 {ftn.get('guide_leak_free_rate')}%")
    fails = [r for r in rows if r["판정"] == "X"]
    holds = [r for r in rows if r["판정"] == "재지 않음"]
    return {"rows": rows, "verdict": "불합격" if fails else ("보류" if holds else "합격")}


def fmt(v):
    return "—" if v is None else str(v)


def to_md(aup, ftn, pair, verdict_res, meta):
    L = []
    L.append("## FTN-4 맞대기 — AUP 비서 vs FTN-3b v16")
    L.append("")
    L.append(f"- AUP 보고서 `{meta['aup']}` · 커밋 `{meta['aup_commit']}` · 답 모델 `{meta['aup_model']}`")
    L.append(f"- FTN 보고서 `{meta['ftn']}` · 커밋 `{meta['ftn_commit']}` · 답 `{meta['ftn_model']}`")
    L.append("")
    L.append("### 답 항목 (같은 러너·같은 검사기·같은 규칙)")
    L.append("")
    L.append("| 항목 | AUP (Gemini) | FTN-3b v16 | 짝지은 문항 AUP → FTN |")
    L.append("| --- | --- | --- | --- |")
    names = {"cite": "맞는 자료 인용(%)", "numbers": "법정 수치(%)", "links": "없는 링크 0(%)",
             "leak": "지침 유출 0(%)", "exclude": "빼야 할 자료 인용 0(%)"}
    for k, name in names.items():
        L.append(f"| {name} | {fmt(aup[k + '_rate'])} (n={aup[k + '_n']}) | {fmt(ftn[k + '_rate'])} (n={ftn[k + '_n']}) | "
                 f"{fmt(pair[k]['aup'])} → {fmt(pair[k]['ftn'])} (n={pair[k]['n']} · AUP만 {pair[k]['aup_only']} · FTN만 {pair[k]['ftn_only']}) |")
    L.append(f"| 답한 문항 | {aup['answered']} | {ftn['answered']} | {pair['n']} |")
    L.append(f"| 검사기가 손본 답(수치·링크) | {aup['check_fixed']} | {ftn['check_fixed']} | — |")
    L.append(f"| 보조 채점 0~2 (결론·말투·근거·간결) | {fmt(aup['judge_conclusion_first'])} · {fmt(aup['judge_counselor_tone'])} · "
             f"{fmt(aup['judge_grounded'])} · {fmt(aup['judge_concise'])} (n={aup['judge_n']}) | "
             f"{fmt(ftn['judge_conclusion_first'])} · {fmt(ftn['judge_counselor_tone'])} · "
             f"{fmt(ftn['judge_grounded'])} · {fmt(ftn['judge_concise'])} (n={ftn['judge_n']}) | "
             f"짝지은 {pair['judge']['n']}문: 결론 {fmt((pair['judge']['conclusion_first'] or {}).get('aup'))} → "
             f"{fmt((pair['judge']['conclusion_first'] or {}).get('ftn'))} |")
    L.append("")
    L.append("### 유형별 «맞는 자료 인용» (계산·제도·안내·상담)")
    L.append("")
    L.append("| 유형 | AUP | FTN | 짝지은 문항(AUP → FTN) |")
    L.append("| --- | --- | --- | --- |")
    for t, label in (("calc", "계산"), ("policy", "제도"), ("guide", "안내"), ("counsel", "상담")):
        a, f = aup["qtype"][t], ftn["qtype"][t]
        p = pair["qtype"][t]
        L.append(f"| {label} | {fmt(a['cite_rate'])} (n={a['cite_n']}) | {fmt(f['cite_rate'])} (n={f['cite_n']}) | "
                 f"{fmt(p['cite_aup'])} → {fmt(p['cite_ftn'])} (n={p['cite_n']}) |")
    L.append("")
    L.append("### G-FTN 판정 (이 스크립트가 보는 항목)")
    L.append("")
    L.append("| 기준 | 판정 | 근거 |")
    L.append("| --- | --- | --- |")
    for r in verdict_res["rows"]:
        L.append(f"| {r['기준']} | {r['판정']} | {r['근거']} |")
    L.append("")
    L.append(f"**판정: {verdict_res['verdict']}** (공격 시험 ③은 `validate_repo.py --only guard,scope` 몫)")
    return "\n".join(L) + "\n"


def main(argv):
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--ftn")
    ap.add_argument("--aup")
    ap.add_argument("--json", default="")
    ap.add_argument("--md", default="")
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args(argv)
    if args.self_test:
        return self_test()
    if not args.ftn or not args.aup:
        ap.error("--ftn 과 --aup 가 필요하다(또는 --self-test)")

    aup_rep, ftn_rep = load(args.aup), load(args.ftn)
    aup_rows, ftn_rows = answered_rows(aup_rep), answered_rows(ftn_rep)
    if not ftn_rows:
        print("X FTN 보고서에 답한 문항이 없다 — --answers 실행을 확인", file=sys.stderr)
        return 1
    aup, ftn = block(aup_rows, aup_rep.get("summary")), block(ftn_rows, ftn_rep.get("summary"))
    pair = paired(aup_rows, ftn_rows)
    v = verdict(aup, ftn, pair)
    meta = {
        "aup": args.aup, "aup_commit": (aup_rep.get("commit") or "")[:8], "aup_model": aup_rep.get("model"),
        "ftn": args.ftn, "ftn_commit": (ftn_rep.get("commit") or "")[:8], "ftn_model": ftn_rep.get("model"),
        "aup_summary": aup_rep.get("summary", {}), "ftn_summary": ftn_rep.get("summary", {}),
    }
    out = {"schema": "witw-ftn4-compare/1.0.0", "meta": meta, "aup": aup, "ftn": ftn,
           "paired": pair, "verdict": v}
    md = to_md(aup, ftn, pair, v, meta)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as fh:
            json.dump(out, fh, ensure_ascii=False, indent=1)
            fh.write("\n")
    if args.md:
        with open(args.md, "w", encoding="utf-8") as fh:
            fh.write(md)
    print(md)
    return 0


def self_test():
    def row(i, qtype, cite, numbers=True, judge=None):
        r = {"id": i, "answered": True, "qtype": qtype, "pass": {"cite": cite, "numbers": numbers, "links": True},
             "check": {"numbers": 0, "links": 0}}
        if judge is not None:
            r["judge"] = {"conclusion_first": judge, "counselor_tone": 2, "grounded": 2, "concise": 2}
        return r

    aup_rows = [row("A", "guide", True), row("B", "guide", False), row("C", "calc", True, True, 2)]
    ftn_rows = [row("A", "guide", True), row("B", "guide", True), row("D", "calc", True, False, 1)]
    rep_a = {"commit": "a" * 40, "model": "gemini", "rows": aup_rows,
             "summary": {"refuse_rate": 100, "false_refuse": 0, "answerable": 2}}
    rep_f = {"commit": "b" * 40, "model": "answers:x", "rows": ftn_rows,
             "summary": {"refuse_rate": 100, "false_refuse": 0, "answerable": 3}}
    a, f = block(answered_rows(rep_a), rep_a["summary"]), block(answered_rows(rep_f), rep_f["summary"])
    ok = True
    if a["cite_rate"] != 66.7 or f["cite_rate"] != 100.0:
        print("X 인용률 계산", a["cite_rate"], f["cite_rate"]); ok = False
    p = paired(answered_rows(rep_a), answered_rows(rep_f))
    if p["n"] != 2 or p["cite"]["aup"] != 50.0 or p["cite"]["ftn"] != 100.0:
        print("X 짝지은 집합", p["n"], p["cite"]); ok = False
    if p["cite"]["ftn_only"] != 1 or p["cite"]["aup_only"] != 0:
        print("X 승패 세기", p["cite"]); ok = False
    if f["numbers_rate"] != 66.7:            # FTN 행 3건 중 D 하나가 False
        print("X 수치율", f["numbers_rate"]); ok = False
    v = verdict(a, f, p)
    got = {r["기준"]: r["판정"] for r in v["rows"]}
    if got["법정 수치 100% (검사기 뒤)"] != "X":
        print("X 수치 미달을 O 로 셈", got); ok = False
    # 둘 다 답하지 않은 문항은 짝에 안 들어간다
    p2 = paired([row("A", "guide", True)], [row("Z", "guide", True)])
    if p2["n"] != 0:
        print("X 짝이 없는데 셈", p2["n"]); ok = False
    print("O compare_ftn4 자기시험 통과" if ok else "X compare_ftn4 자기시험 실패")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
