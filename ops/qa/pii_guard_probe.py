#!/usr/bin/env python3
"""pii_guard_probe.py — 지면 공용 개인정보 안내 실증 (2026-12-01).

  python3 ops/qa/pii_guard_probe.py                     # 저장소를 로컬 서버로 띄워 모든 사례
  python3 ops/qa/pii_guard_probe.py --base https://witw.pages.dev/
  python3 ops/qa/pii_guard_probe.py --only postit-note
  python3 ops/qa/pii_guard_probe.py --widths 390
  python3 ops/qa/pii_guard_probe.py --no-sweep          # 적어 보는 사례만(빠르게)
  python3 ops/qa/pii_guard_probe.py --summary-file "$GITHUB_STEP_SUMMARY"

무엇을 재나 (사례 장부는 ops/qa/pii_guard_cases.json)
  적어 보기 — 자유 입력칸에 이름·전화번호를 적으면 칸 아래 한 줄(.jp-pii)이 뜨는가.
    · 계정으로 올라가는 칸(포스트잇 글)은 「… 계정에 올릴 때 [이름]·[전화번호]로 가려서 저장해요」
    · 이 기기에만 남는 칸은 「… 이 칸은 이 브라우저에만 남아요」
    · 적은 값은 그대로인가(안내가 사용자의 글을 바꾸지 않는다) · 비우면 사라지는가
    · 숫자·날짜·금액만 적으면 아무 말도 하지 않는가(오탐 0)
    · 안내 줄에 누를 것이 생기지 않았는가(44px 손가락 규격 대상이 아니다)
  지면 쓸기(sweep) — 자유 입력칸이 있는 지면 + 대문에서 390·1280 콘솔 오류 0 · 가로 넘침 0 ·
    44px 미달 0. 재는 규칙은 ops/qa/audit.js 와 같다(글 안의 인라인 링크·도구함은 뺀다).

종료 코드 0 = 통과, 1 = 실패.
"""
import argparse
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CASES_PATH = os.path.join(ROOT, "ops", "qa", "pii_guard_cases.json")

HINT_JS = r"""
(sel) => {
  const el = document.querySelector(sel);
  if (!el) return {ok: false, why: '칸이 없다'};
  const host = el.closest('label') || el;
  let hint = host.nextElementSibling;
  if (!hint || !hint.classList.contains('jp-pii')) {
    hint = null;
    document.querySelectorAll('.jp-pii').forEach((h) => { if (!hint && h.previousElementSibling === host) hint = h; });
  }
  if (!hint) return {ok: false, why: '안내 줄이 없다'};
  const cs = getComputedStyle(hint);
  const box = hint.getBoundingClientRect();
  return {
    ok: true,
    text: (hint.textContent || '').trim(),
    shown: cs.display !== 'none' && box.height > 0,
    value: el.value,
    interactive: hint.querySelectorAll('a,button,input,select,textarea,[role=button]').length
  };
}
"""

NOTE_JS = r"""
() => {
  const host = document.querySelector('#jc-marker-notes');
  if (!host || !host.shadowRoot) return {ok: false, why: '포스트잇 층이 없다'};
  const ta = host.shadowRoot.querySelector('.pn textarea');
  if (!ta) return {ok: false, why: '포스트잇 입력칸이 없다'};
  const hint = host.shadowRoot.querySelector('.pn .jp-pii');
  if (!hint) return {ok: false, why: '안내 줄이 없다', value: ta.value};
  return {ok: true, text: (hint.textContent || '').trim(), shown: getComputedStyle(hint).display !== 'none',
          value: ta.value, interactive: hint.querySelectorAll('a,button,input,select,textarea').length};
}
"""

# audit.js 와 같은 규칙 — 콘솔은 외부 글꼴 CDN 차단을 뺀다, 44px 은 글 안 인라인 링크·도구함·라벨 감싼 체크박스를 뺀다
MEASURE_JS = r"""
() => {
  const small = [];
  document.querySelectorAll('a,button,select,input,summary,[role=button],[role=tab]').forEach(el => {
    if (el.closest('#jc-marker-ui,#jc-imm-dock')) return;
    const q = el.getBoundingClientRect(); if (!q.width || !q.height) return;
    const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    const lab = el.tagName === 'INPUT' && /^(checkbox|radio)$/.test(el.type) && el.closest('label');
    if (lab) { const lq = lab.getBoundingClientRect(); if (lq.width >= 43.5 && lq.height >= 43.5) return; }
    if (!inline && (q.width < 43.5 || q.height < 43.5)) small.push((el.id || String(el.className).split(' ')[0] || el.tagName) + ' ' + Math.round(q.width) + 'x' + Math.round(q.height));
  });
  return { overflow: document.documentElement.scrollWidth - innerWidth, small: small.slice(0, 6), smallCount: small.length };
}
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


def load_doc(path=CASES_PATH):
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


def open_page(browser, base, rel, width):
    ctx = browser.new_context(viewport={"width": width, "height": 900}, device_scale_factor=1)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e).split("\n")[0][:140]))
    page.on(
        "console",
        lambda m: errors.append(m.text()[:140])
        if m.type == "error" and not any(k in (m.location or {}).get("url", "") for k in ("jsdelivr", "unpkg", "fonts.g"))
        else None,
    )
    url = base.rstrip("/") + "/" + rel.strip("/") + ("/" if rel.strip("/") else "")
    page.goto(url, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_function("() => !!(window.JCPiiGuard && window.JCPiiGuard.ready)", timeout=8000)
    page.wait_for_timeout(400)
    return ctx, page, errors


def check_hint(got, case, out):
    want = case.get("mode")
    if not got.get("ok"):
        out["problems"].append(got.get("why", "안내 줄을 찾지 못했다"))
        return
    out["hint"] = got.get("text")
    out["shown"] = got.get("shown")
    if want == "none":
        if got.get("shown"):
            out["problems"].append(f"가릴 것이 없는데 안내가 떴다 «{got.get('text')}»")
        return
    if not got.get("shown"):
        out["problems"].append("안내가 뜨지 않았다")
    if want == "account" and "계정에 올릴 때" not in got.get("text", ""):
        out["problems"].append("계정 칸인데 «계정에 올릴 때» 문구가 아니다")
    if want == "local" and "이 브라우저에만" not in got.get("text", ""):
        out["problems"].append("이 기기 칸인데 «이 브라우저에만» 문구가 아니다")


def run_field(browser, base, case, width):
    out = {"id": case["id"], "width": width, "problems": []}
    ctx, page, errors = open_page(browser, base, case["page"], width)
    try:
        if case.get("prep"):
            page.evaluate(case["prep"])
            page.wait_for_timeout(300)
        sel = case["sel"]
        page.fill(sel, "", timeout=8000)
        page.wait_for_timeout(150)
        page.fill(sel, case["text"], timeout=8000)
        page.wait_for_timeout(450)
        got = page.evaluate(HINT_JS, sel)
        check_hint(got, case, out)
        if got.get("ok") and got.get("value") != case["text"]:
            out["problems"].append("적은 값이 안내 때문에 바뀌었다")
        if got.get("interactive"):
            out["problems"].append("안내 줄에 누를 것이 생겼다(손가락 규격 대상)")
        if case.get("mode") != "none":
            page.fill(sel, "", timeout=8000)
            page.wait_for_timeout(450)
            after = page.evaluate(HINT_JS, sel)
            if after.get("ok") and after.get("shown"):
                out["problems"].append("칸을 비웠는데 안내가 남아 있다")
        m = page.evaluate(MEASURE_JS)
        out["overflow"] = m["overflow"]
        if m["overflow"] > 0:
            out["problems"].append(f"가로 넘침 {m['overflow']}px")
        if errors:
            out["problems"].append(f"콘솔 오류 {len(errors)}건 — {errors[0]}")
    except Exception as exc:  # noqa: BLE001 — 실측 실패는 사유를 남긴다
        out["problems"].append(f"실측 실패 — {type(exc).__name__}: {str(exc).splitlines()[0][:140]}")
    finally:
        ctx.close()
    return out


def run_note(browser, base, case, width):
    out = {"id": case["id"], "width": width, "problems": []}
    ctx, page, errors = open_page(browser, base, case["page"], width)
    try:
        page.evaluate("() => document.querySelector('#jc-marker-ui').shadowRoot.querySelector('.fab').click()")
        page.wait_for_timeout(300)
        page.evaluate("() => document.querySelector('#jc-marker-ui').shadowRoot.querySelector('[data-act=note]').click()")
        page.wait_for_timeout(300)
        spot = page.evaluate(
            """() => {
              const els = [...document.querySelectorAll('p,h3')].filter((e) => {
                const r = e.getBoundingClientRect();
                return r.top > 120 && r.top < 420 && r.width > 100;
              });
              if (!els.length) return null;
              const r = els[0].getBoundingClientRect();
              return [r.x + 20, r.y + 8];
            }"""
        )
        if not spot:
            out["problems"].append("포스트잇을 붙일 글을 찾지 못했다")
        else:
            page.mouse.click(spot[0], spot[1])
            page.wait_for_timeout(900)
            page.fill("#jc-marker-notes textarea", case["text"], timeout=8000)
            page.wait_for_timeout(500)
            got = page.evaluate(NOTE_JS)
            check_hint(got, case, out)
            if got.get("ok") and got.get("value") != case["text"]:
                out["problems"].append("적은 값이 안내 때문에 바뀌었다")
        m = page.evaluate(MEASURE_JS)
        out["overflow"] = m["overflow"]
        if m["overflow"] > 0:
            out["problems"].append(f"가로 넘침 {m['overflow']}px")
        if errors:
            out["problems"].append(f"콘솔 오류 {len(errors)}건 — {errors[0]}")
    except Exception as exc:  # noqa: BLE001
        out["problems"].append(f"실측 실패 — {type(exc).__name__}: {str(exc).splitlines()[0][:140]}")
    finally:
        ctx.close()
    return out


def run_sweep(browser, base, rel, width):
    out = {"id": "sweep:" + (rel or "대문"), "width": width, "problems": []}
    ctx, page, errors = open_page(browser, base, rel, width)
    try:
        page.wait_for_timeout(600)
        m = page.evaluate(MEASURE_JS)
        out["overflow"] = m["overflow"]
        out["small"] = m["small"]
        if m["overflow"] > 0:
            out["problems"].append(f"가로 넘침 {m['overflow']}px")
        if m["smallCount"]:
            out["problems"].append(f"44px 미달 {m['smallCount']}개 — " + " | ".join(m["small"][:3]))
        if errors:
            out["problems"].append(f"콘솔 오류 {len(errors)}건 — {errors[0]}")
        out["hint_nodes"] = page.evaluate("() => document.querySelectorAll('.jp-pii').length")
    except Exception as exc:  # noqa: BLE001
        out["problems"].append(f"실측 실패 — {type(exc).__name__}: {str(exc).splitlines()[0][:140]}")
    finally:
        ctx.close()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="")
    ap.add_argument("--only", default="")
    ap.add_argument("--summary-file", default="")
    ap.add_argument("--widths", default="390,1280")
    ap.add_argument("--no-sweep", action="store_true")
    args = ap.parse_args()

    widths = [int(w) for w in args.widths.split(",") if w.strip()]
    doc = load_doc()
    cases = doc.get("cases", [])
    if args.only:
        cases = [c for c in cases if c["id"] == args.only]
        if not cases:
            print(f"그런 사례가 없다: {args.only}")
            return 2
    sweep = [] if (args.no_sweep or args.only) else doc.get("sweep", [])

    httpd = None
    base = args.base
    if not base:
        httpd, base = serve()

    from playwright.sync_api import sync_playwright

    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            for case in cases:
                for w in widths:
                    r = run_note(browser, base, case, w) if case.get("kind") == "note" else run_field(browser, base, case, w)
                    results.append(r)
                    print(("✓ " if not r["problems"] else "✗ ") + f"{r['id']} @{w} — {r.get('hint') or '(안내 없음)'}" +
                          ("" if not r["problems"] else " · " + " · ".join(r["problems"])))
            for rel in sweep:
                for w in widths:
                    r = run_sweep(browser, base, rel, w)
                    results.append(r)
                    print(("✓ " if not r["problems"] else "✗ ") + f"{r['id']} @{w} — 넘침 {r.get('overflow')} · 안내 줄 {r.get('hint_nodes')}" +
                          ("" if not r["problems"] else " · " + " · ".join(r["problems"])))
        finally:
            browser.close()
    if httpd:
        httpd.shutdown()

    bad = [r for r in results if r["problems"]]
    print("-" * 72)
    print(f"실측 {len(results)}건 · 통과 {len(results) - len(bad)} · 실패 {len(bad)}")
    if args.summary_file:
        with open(args.summary_file, "a", encoding="utf-8") as fh:
            fh.write(f"\n### 개인정보 안내 실측 — {len(results)}건 · 실패 {len(bad)}\n")
            for r in bad:
                fh.write(f"- {r['id']} @{r['width']} — {' · '.join(r['problems'])}\n")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
