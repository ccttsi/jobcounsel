#!/usr/bin/env python3
"""미리 받기(linkload.js) 실화면 검증 — 저장소를 로컬 서버로 띄워 Chromium으로 잰다.

  python3 ops/qa/linkload_probe.py                    # 390·1280 두 폭 + 가드레일 두 가지
  python3 ops/qa/linkload_probe.py --base https://witw.pages.dev/   # 배포본을 잰다
  python3 ops/qa/linkload_probe.py --only 390

무엇을 보나 (글자로는 잴 수 없는 것)
  ① 콘솔 오류 0 — 미리 받기가 화면을 깨뜨리지 않았는가
  ② 화면이 다 그려진 뒤 실제로 연관 섹터 주소를 요청하는가 (네트워크 요청으로 확인)
  ③ 그 주소가 «지금 섹터의 연관 지도»에 있는 곳인가 · 2곳을 넘지 않는가
  ④ 데이터 절약 모드(Save-Data)·2g에서는 한 곳도 요청하지 않는가
  ⑤ 미리 받기가 첫 화면을 늦추지 않는가 — load 이후에만 요청이 시작되는가

종료 코드 0 = 통과, 1 = 실패.
"""
import argparse
import http.server
import json
import os
import socketserver
import sys
import threading
import time
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SECTOR = "pay-calc"


def serve():
    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=ROOT, **kw)

        def log_message(self, *a):
            pass

    httpd = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f"http://127.0.0.1:{httpd.server_address[1]}/"


def affinity():
    with open(os.path.join(ROOT, "data", "sector-affinity.json"), encoding="utf-8") as fh:
        return json.load(fh)


def probe(base, width, mode="normal", wait=4.0):
    """한 번 열어 보고 결과를 돌려준다. mode: normal | save-data | 2g"""
    from playwright.sync_api import sync_playwright

    url = urllib.parse.urljoin(base, SECTOR + "/")
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": width, "height": 860})
        if mode != "normal":
            conn = {"effectiveType": mode, "saveData": mode == "save-data"}
            ctx.add_init_script(
                "Object.defineProperty(navigator,'connection',{configurable:true,get:function(){return %s;}});"
                % json.dumps(conn)
            )
        page = ctx.new_page()
        errors, reqs, loaded_at = [], [], {"t": 0}

        def on_console(msg):
            if msg.type == "error":
                errors.append(msg.text)

        def on_request(req):
            u = urllib.parse.urlparse(req.url)
            if u.path.startswith("/" + SECTOR + "/"):
                return
            reqs.append((time.time(), u.path, req.resource_type))

        page.on("console", on_console)
        page.on("request", on_request)
        page.on("load", lambda: loaded_at.update(t=time.time()))
        page.goto(url, wait_until="load", timeout=60000)
        time.sleep(wait)
        state = page.evaluate("window.JCLinkLoad && window.JCLinkLoad.state ? window.JCLinkLoad.state() : null")
        title = page.title()
        ctx.close()
        browser.close()
    return {"width": width, "mode": mode, "url": url, "title": title, "errors": errors,
            "requests": reqs, "state": state, "loaded_at": loaded_at["t"]}


def main():
    ap = argparse.ArgumentParser(description="미리 받기 실화면 검증")
    ap.add_argument("--base", help="이미 도는 서버 주소(없으면 저장소를 로컬로 띄운다)")
    ap.add_argument("--only", help="폭 하나만(390·1280)")
    args = ap.parse_args()

    httpd = None
    base = args.base
    if not base:
        httpd, base = serve()
    D = affinity()
    mine = {p["to"] for p in D["sectors"][SECTOR]["n"]}
    widths = [int(args.only)] if args.only else [390, 1280]
    fails = []

    for width in widths:
        r = probe(base, width)
        state = r["state"] or {}
        picked = list(state.get("picked") or [])
        later = [x for x in r["requests"] if r["loaded_at"] and x[0] >= r["loaded_at"] - 0.05]
        print(f"\n[{width}px · 기본] {r['title'][:36]}")
        print(f"  콘솔 오류 {len(r['errors'])} · 미리 받은 곳 {picked} · 상태 {state.get('reason')}")
        if r["errors"]:
            fails.append(f"{width}: 콘솔 오류 {r['errors'][:2]}")
        if state.get("reason") in ("no-data", None):
            fails.append(f"{width}: 미리 받기가 돌지 않았다 (상태 {state.get('reason')})")
        if not picked:
            fails.append(f"{width}: 미리 받은 주소가 없다")
        got = sorted({u.strip("/").split("/")[0] for u in picked})
        if len(got) > 2:
            fails.append(f"{width}: 두 곳을 넘게 받았다 ({len(got)}: {got})")
        for u in picked:
            sid = u.strip("/").split("/")[0]
            if sid not in mine:
                fails.append(f"{width}: 연관 지도에 없는 곳을 받았다 ({u})")
            if not any(x[1].startswith("/" + sid + "/") for x in later if x[0] >= r["loaded_at"] - 0.05):
                fails.append(f"{width}: {u} 를 실제로 요청한 흔적이 없다(load 뒤)")
        print(f"  load 뒤 요청 {len(later)}건 → {[x[1] for x in later][:6]}")

    for mode, label in (("save-data", "데이터 절약 모드"), ("2g", "2g 회선")):
        r = probe(base, 390, mode=mode)
        st = r["state"] or {}
        print(f"\n[390px · {label}] 미리 받은 곳 {st.get('picked')} · 상태 {st.get('reason')}")
        if st.get("picked"):
            fails.append(f"{label}: 미리 받으면 안 되는데 받았다 {st.get('picked')}")
        if st.get("reason") not in ("save-data", "slow-network"):
            fails.append(f"{label}: 멈춘 이유가 다르다 ({st.get('reason')})")

    if httpd:
        httpd.shutdown()
    if fails:
        print("\n✗ 실패")
        for f in fails:
            print("  -", f)
        return 1
    print("\n✓ 미리 받기 실화면 검증 통과")
    return 0


if __name__ == "__main__":
    sys.exit(main())
