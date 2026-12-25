#!/usr/bin/env python3
"""자료실 자가 면역 점검 — 죽은 링크 · 마감 경과 · 기준연도 노후를 주기적으로 찾아 수리 큐에 적재한다.

  python3 ops/scripts/immune_check.py                 # 정적(네트워크 0) — 데이터 점검 + 마지막 URL 점검 결과로 리포트·큐
  python3 ops/scripts/immune_check.py --live          # 실제 URL 생존 점검(네트워크) + 리포트·큐·캐시
  python3 ops/scripts/immune_check.py --live --apply  # + 수리 상태 장부(state.json)·ops/TODO.md 요약 줄 갱신
  python3 ops/scripts/immune_check.py --self-test     # 판정 규칙 자기시험(네트워크 0)

하는 일
  ① URL 생존 점검 — 섹터 자료에 박힌 외부 주소(안내판·법령·고시·제도 원문)를 병렬로 열어 본다.
     결과는 ok / moved / blocked(봇 차단·허용표) / dead(404·410·DNS) / error(시간 초과·5xx·TLS) 로 나눈다.
  ② 마감일 점검 — 채용 공고·제도 신청기간의 마감일을 읽어 지난 것(closed)·곧 닫히는 것(expiring)을 가른다.
     원본 수집 파일은 고치지 않는다(브리핑 수집과 같은 파일을 두 곳에서 쓰지 않기 위해).
     「마감」 표시는 ops/immune/state.json 장부에 남기고, closable=true 인 원천만 대상이다.
  ③ 기준연도·신선도 점검 — 최저임금·내일배움카드처럼 해마다 바뀌는 규정의 기준연도(year)가 올해보다
     뒤처졌는지, 자료의 기준일(updated_at 등)이 오래됐는지 본다. 파일 이름에 박힌 연도(rules-2026)도 본다.
  ④ 수리 큐 — ops/immune/report.json(기계용) + ops/immune/queue.md(사람용, 우선순위순)로 적재한다.
     --apply 는 상태 장부와 ops/TODO.md 의 「🛡️ 자가 면역」 칸을 갱신한다.

판정 기준은 ops/immune/config.json 한 곳에 있다. CI(static-checks)에서는 이 스크립트를 네트워크 없이
「자기시험 + 저장된 리포트 정합성」으로만 돌린다 — 외부 사이트 응답에 머지가 흔들리지 않게 하기 위해서다.
실제 생존 점검은 .github/workflows/immune-weekly.yml 주 1회와 손 실행이 맡는다.

종료 코드 0 = 점검 완료(발견은 큐로), 1 = 점검 자체 실패(설정·파일 읽기 오류), 2 = --self-test 실패.
"""
from __future__ import annotations

import argparse
import glob
import html as html_lib
import json
import os
import re
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))
_CURL = shutil.which("curl")
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CONFIG_PATH = os.path.join("ops", "immune", "config.json")
REPORT_PATH = os.path.join("ops", "immune", "report.json")
QUEUE_PATH = os.path.join("ops", "immune", "queue.md")
CACHE_PATH = os.path.join("ops", "immune", "cache", "http.json")
STATE_PATH = os.path.join("ops", "immune", "state.json")
TODO_PATH = os.path.join("ops", "TODO.md")

SCHEMA_REPORT = "jobcounsel.immune.report.v1"
SCHEMA_CACHE = "jobcounsel.immune.http.v1"
SCHEMA_STATE = "jobcounsel.immune.state.v1"
SCHEMA_CONFIG = "jobcounsel.immune.config.v1"

TODO_BEGIN = "<!-- immune:begin (자동 생성 — ops/scripts/immune_check.py --apply) -->"
TODO_END = "<!-- immune:end -->"

# 우선순위 — 큐의 순서이자 「얼마나 급한가」
PRIORITY = {
    "dead_link": 0,
    "link_error": 1,
    "link_timeout": 2,
    "deadline_expiring": 1,
    "link_blocked": 2,
    "year_stale": 2,
    "year_expiring": 3,
    "deadline_closed": 3,
    "deadline_feed": 4,
    "freshness_stale": 3,
    "freshness_warn": 4,
    "link_moved": 4,
}
PRIORITY_LABEL = {0: "P0", 1: "P1", 2: "P2", 3: "P3", 4: "P4"}
PRIORITY_TITLE = {
    0: "죽은 링크 — 지금 고친다",
    1: "응답 실패·곧 마감 — 오늘 안에 확인",
    2: "봇 차단·기준연도 — 사람이 확인",
    3: "마감·노후 — 자동 표시/다음 수집 때",
    4: "참고 — 고칠 것이 아님",
}

DATE_PATTERNS = [
    re.compile(r"^(\d{4})-(\d{2})-(\d{2})"),
    re.compile(r"^(\d{4})\.(\d{2})\.(\d{2})"),
    re.compile(r"^(\d{4})/(\d{2})/(\d{2})"),
    re.compile(r"^(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일"),
    re.compile(r"^(\d{4})(\d{2})(\d{2})$"),
]
PERIOD_DATE = re.compile(r"(20\d{2})[.\-/년]\s?(\d{1,2})[.\-/월]\s?(\d{1,2})")


# ---------------------------------------------------------------- 기본 도우미
def rel_root(path):
    return os.path.relpath(path, ROOT)


def load_json(path, default=None):
    full = path if os.path.isabs(path) else os.path.join(ROOT, path)
    try:
        with open(full, encoding="utf-8") as fh:
            return json.load(fh)
    except (OSError, ValueError):
        return default


def dump_json(path, data):
    full = path if os.path.isabs(path) else os.path.join(ROOT, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=1, sort_keys=False)
        fh.write("\n")


def parse_date(value):
    """「2026-11-30」·「20261130」·「2026.11.30」·「2026년 11월 30일」 → date. 못 읽으면 None."""
    if not isinstance(value, str):
        return None
    text = value.strip()
    for pattern in DATE_PATTERNS:
        match = pattern.match(text)
        if match:
            try:
                return date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
            except ValueError:
                return None
    return None


def period_end(value):
    """「2026.11.19 ~ 2026.12.04」 같은 기간 글에서 끝 날짜. 날짜가 없으면 None."""
    if not isinstance(value, str):
        return None
    found = []
    for match in PERIOD_DATE.finditer(value):
        try:
            found.append(date(int(match.group(1)), int(match.group(2)), int(match.group(3))))
        except ValueError:
            continue
    return max(found) if found else None


def parse_year(value):
    if isinstance(value, dict):          # 「{value: 2026, unit: 년}」 같은 칸
        return parse_year(value.get("value"))
    if isinstance(value, int) and 1900 <= value <= 2200:
        return value
    if isinstance(value, str):
        stamp = parse_date(value)        # 「2026-01-01」 시행일 → 그 해
        if stamp:
            return stamp.year
        match = re.search(r"(19|20|21)\d{2}", value)
        if match:
            return int(match.group(0))
    return None


def tidy_title(text, parts):
    """기관명이 제목 안에 두 번 들어오는 원천이 있다 — 첫 번째만 남긴다(출처를 지어내지 않고 줄이기만)."""
    variants = set()
    for part in parts:
        part = (part or "").strip()
        if not part:
            continue
        variants.add(part)
        core = re.sub(r"^\([^)]*\)\s*", "", part).strip()   # 「(재)우체국물류지원단」 → 「우체국물류지원단」
        if core and len(core) >= 2:
            variants.add(core)
    for part in sorted(variants, key=len, reverse=True):
        while text.count(part) > 1:
            first = text.find(part)
            head, tail = text[:first + len(part)], text[first + len(part):]
            tail = tail.replace(part, "", 1)
            text = head + tail
    return re.sub(r"\s{2,}", " ", text).strip()


def dotted_get(obj, path):
    cur = obj
    for part in path.split("."):
        if isinstance(cur, dict) and part in cur:
            cur = cur[part]
        elif isinstance(cur, list) and part.isdigit() and int(part) < len(cur):
            cur = cur[int(part)]
        else:
            return None
    return cur


def iter_json_files(roots, exclude_dirs=()):
    """roots(파일 또는 폴더) 아래의 .json — exclude_dirs 는 경로 조각으로 본다."""
    seen = set()
    for root in roots:
        full = os.path.join(ROOT, root)
        if os.path.isfile(full):
            candidates = [full]
        elif os.path.isdir(full):
            candidates = []
            for dirpath, dirnames, filenames in os.walk(full):
                if any(part in dirpath.replace(os.sep, "/") for part in exclude_dirs):
                    dirnames[:] = []
                    continue
                for name in filenames:
                    if name.endswith(".json"):
                        candidates.append(os.path.join(dirpath, name))
        else:
            continue
        for path in sorted(candidates):
            key = os.path.normpath(path)
            if key in seen:
                continue
            seen.add(key)
            yield path


# ---------------------------------------------------------------- ① URL 수집
def collect_urls(config):
    """자료에 박힌 외부 주소 — 링크 자리에 있는 것만, 호스트마다 상한을 두고, 결정적인 순서로."""
    scan = config["url_scan"]
    key_re = re.compile(scan["key_pattern"], re.I)
    roots = scan["roots"]
    exclude = scan.get("exclude_dirs", [])
    per_host = int(scan.get("per_host_limit", 30))
    max_urls = int(scan.get("max_urls", 600))
    # 「일부러 넣지 않은 곳」 기록(예: meta.verification.excluded)은 살아 있는 링크가 아니므로
    # 점검 대상에서 뺀다 — 키 경로가 이어서 같으면 그 아래는 통째로 건너뛴다.
    skip_paths = tuple(tuple(part) for part in scan.get("skip_paths", []))

    def skipped(path):
        for skip in skip_paths:
            if not skip:
                continue
            for start in range(len(path) - len(skip) + 1):
                if path[start:start + len(skip)] == skip:
                    return True
        return False

    found = []   # (root_order, url, source)
    for order, root in enumerate(roots):
        for path in iter_json_files([root], exclude):
            data = load_json(path)
            if data is None:
                continue
            stack = [(data, ())]
            while stack:
                node, where = stack.pop()
                if isinstance(node, dict):
                    for key, value in node.items():
                        child = where + (key,)
                        if skipped(child):
                            continue
                        if isinstance(value, str):
                            if key_re.match(key) and value.startswith(("http://", "https://")):
                                found.append((order, value.strip(), rel_root(path)))
                        elif isinstance(value, (dict, list)):
                            stack.append((value, child))
                elif isinstance(node, list):
                    stack.extend((item, where) for item in node)

    found.sort(key=lambda row: (row[0], row[1], row[2]))
    urls, hosts, per = [], {}, {}
    for order, url, source in found:
        if url in hosts:
            continue
        host = host_of(url)
        if not host or host in ("localhost", "127.0.0.1"):
            continue
        if per.get(host, 0) >= per_host:
            continue
        per[host] = per.get(host, 0) + 1
        hosts[url] = True
        urls.append({"url": url, "host": host, "source": source})
        if len(urls) >= max_urls:
            break
    return urls


def host_of(url):
    match = re.match(r"^https?://([^/:?#]+)", url, re.I)
    return match.group(1).lower() if match else ""


# ---------------------------------------------------------------- ② URL 생존 점검
class _LimitedRedirect(urllib.request.HTTPRedirectHandler):
    def __init__(self, max_redirects):
        self.max_redirections = max_redirects

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def same_page(a, b):
    """주소 끝 슬래시만 다른 것은 같은 자리 — 넘김(moved)으로 세지 않는다.

    기관 누리집 상당수가 `https://www.example.go.kr` → `https://www.example.go.kr/` 로
    슬래시만 붙여 넘긴다. 그것을 「넘김」으로 적으면 저장 주소를 슬래시 붙은 모양으로
    바꾸는 일만 수십 건 생긴다(2026-12-09 실측: 넘김 45곳 중 27곳이 이 경우).
    """
    if not a or not b:
        return False
    return a.rstrip("/") == b.rstrip("/")


# ---------------------------------------------------------------- ②-a 점검·일시중단 안내 페이지 탐지
# 2026-12-25 실측: www.ncs.go.kr 이 HTTP 200 이지만 「국가직무능력표준 서비스 일시 중단 안내」
# 정적 안내 HTML(3.6KB)을 돌려줬다. HTTP 200 만 보면 살아 있는 링크로 잘못 분류된다.
# 오탐(뉴스 기사·정상 페이지)을 막으려고 «작은 HTML + 적은 글자·링크 + 제목/머리말의 핵심 문구»를
# 모두 만족할 때만 점검 안내 페이지로 본다.
MAINTENANCE_FETCH_BYTES = 65536    # curl 이 본문을 받는 최대 크기(--max-filesize) — 이보다 크면 안내 페이지가 아니다
MAINTENANCE_MAX_BYTES = 40000      # 점검 안내 HTML 원문 크기 상한(≈40KB) — 보통 페이지는 더 크다
MAINTENANCE_MAX_TEXT = 800         # 화면에 보이는 글자 수 상한 — 기사·메뉴 페이지를 거른다
MAINTENANCE_MAX_LINKS = 6          # 링크(<a>) 수 상한 — 메뉴·기사 페이지에는 링크가 많다
MAINTENANCE_LEAD_CHARS = 300       # 화면 글자 첫머리에서 핵심 문구가 드러나야 한다
MAINTENANCE_STRONG = [
    # (근거 이름, 정규식) — 제목이나 화면 글자 첫머리에 있어야 한다
    ("일시 중단", r"일시\s*중단"),
    ("서비스 중단", r"서비스\s*중단"),
    ("운영 중단", r"운영\s*중단"),
    ("점검 중", r"점검\s*중(?:입니다|이오|이며|이|으로|$|[\s.,!])"),
    ("점검 안내", r"(?:시스템|서비스|정기|긴급)?\s*점검\s*안내"),
    ("maintenance", r"under\s+maintenance|maintenance\s+(?:notice|in\s+progress)|site\s+maintenance"),
    ("temporarily unavailable", r"temporarily\s+unavailable"),
    ("service unavailable", r"service\s+(?:is\s+)?unavailable"),
]


def decode_html_bytes(raw, content_type=""):
    """HTML 바이트 → 글자. 머리글·meta charset 을 따르고, 없으면 UTF-8 → CP949 순으로 시도한다."""
    if not raw:
        return ""
    charset = ""
    match = re.search(r"charset=([\w-]+)", content_type or "", re.I)
    if match:
        charset = match.group(1)
    if not charset:
        head = raw[:4096].decode("ascii", "ignore")
        match = re.search(r"charset\s*=\s*[\"']?([\w-]+)", head, re.I)
        if match:
            charset = match.group(1)
    order = ([charset] if charset else []) + ["utf-8", "cp949"]
    for encoding in order:
        try:
            return raw.decode(encoding)
        except (LookupError, UnicodeDecodeError):
            continue
    return raw.decode("utf-8", "replace")


def _html_to_text(html_text):
    """태그를 걷어 내고 보이는 글자만 — img 의 alt(그림 대신 보이는 글자)도 포함한다.

    2026-12-26 실측: www.50plus.or.kr 이 307로 /503.html 로 넘겨 주는데 글이 그림(wait.png) 안에 있고
    alt 에 「정보시스템 점검 중입니다.」가 있었다. 알림 페이지는 이렇게 그림 한 장만 두는 곳이 있다.
    """
    text = re.sub(r"<img\b[^>]*?\balt\s*=\s*([\"'])(.*?)\1[^>]*>", r" \2 ", html_text or "", flags=re.I | re.S)
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", html_lib.unescape(text)).strip()


def detect_maintenance_page(raw, content_type=""):
    """HTTP 2xx 로 열렸는데 본문이 «짧은 점검·일시중단 안내» 정적 HTML 인가.

    맞으면 근거 문구(예: 「일시 중단」)를, 아니면 None 을 돌려준다.
    오탐을 막기 위해 아래를 모두 본다:
      ① HTML 이고 원문이 작다(≤ 40KB) — 보통 페이지·기사는 더 크다
      ② 화면 글자가 짧고(≤ 800자) 링크가 적다(≤ 6개) — 메뉴·기사 페이지를 거른다
      ③ 점검·중단을 뜻하는 핵심 문구가 <title> 이나 화면 글자 첫머리(첫 300자)에 있다
      ④ 기사 본문 표시(<article>·og:type=article)가 없다
    """
    if not raw or len(raw) > MAINTENANCE_MAX_BYTES:
        return None
    if content_type and "html" not in content_type.lower() and "xml" not in content_type.lower():
        return None
    head = raw[:4096].lower()
    if not any(marker in head for marker in (b"<html", b"<!doctype html", b"<body", b"<meta", b"<title")):
        return None
    html_text = decode_html_bytes(raw, content_type)
    if re.search(r"<article\b|og:type[\"'][^>]*content=[\"']article", html_text, re.I):
        return None
    title_match = re.search(r"<title[^>]*>(.*?)</title>", html_text, re.I | re.S)
    title = _html_to_text(title_match.group(1)) if title_match else ""
    stripped = re.sub(r"<script\b.*?</script>|<style\b.*?</style>|<noscript\b.*?</noscript>|<!--.*?-->", " ",
                      html_text, flags=re.I | re.S)
    if len(re.findall(r"<a\b", stripped, re.I)) > MAINTENANCE_MAX_LINKS:
        return None
    text = _html_to_text(stripped)
    if not text or len(text) > MAINTENANCE_MAX_TEXT:
        return None
    lead = text[:MAINTENANCE_LEAD_CHARS]
    for label, pattern in MAINTENANCE_STRONG:
        if re.search(pattern, title, re.I) or re.search(pattern, lead, re.I):
            return label
    return None


def mark_maintenance(row, body, content_type=""):
    """2xx(ok·moved)로 열렸어도 본문이 점검·일시중단 안내 페이지면 maintenance 로 바꾼다."""
    if row.get("verdict") not in ("ok", "moved"):
        return row
    label = detect_maintenance_page(body, content_type)
    if not label:
        return row
    row["verdict"] = "maintenance"
    row["error"] = f"점검·일시중단 안내 페이지(HTTP 200) — 「{label}」 문구, 정상 서비스 아님"
    return row


def classify_http(url, code, final, error, config):
    """HTTP 결과 하나를 판정으로. 죽은 링크와 봇 차단과 일시 오류를 섞지 않는다."""
    verdicts = config["url_verdicts"]
    allow = {row["host"] for row in config.get("allowlist_hosts", [])}
    host = host_of(url)
    if error:
        low = error.lower()
        if "address family" in low:
            return "unverified", "이 점검 환경에서 IPv6 미지원"
        if "name or service not known" in low or "nodename nor servname" in low or "getaddrinfo" in low:
            return "dead", "도메인 없음(DNS)"
        if host in allow:
            # 허용표는 사람이 직접 확인해 「고칠 것이 아님」으로 둔 곳 — 시간 초과·끊김·구형 TLS 도 큐로 올리지 않는다.
            # (도메인이 사라진 것만은 허용표도 덮지 않는다 — 바로 위에서 dead 로 끝난다.)
            if "timed out" in low or "timeout" in low:
                label = "시간 초과"
            elif "certificate" in low or "ssl" in low:
                label = "TLS 인증서 오류"
            elif "refused" in low or "reset" in low or "unreachable" in low:
                label = "연결 거부·끊김"
            elif "redirect" in low:
                label = "넘김 반복"
            else:
                label = error[:60]
            return "blocked_allowlisted", f"{label} (허용표 — 조치 없음)"
        if "timed out" in low or "timeout" in low:
            return "timeout", "시간 초과"
        if "certificate" in low or "ssl" in low:
            return "error", "TLS 인증서 오류"
        if "redirect" in low:
            return "error", "넘김 반복"
        if "refused" in low or "reset" in low or "unreachable" in low:
            return "error", "연결 거부·끊김"
        return "error", error[:80]
    if code is None:
        return "error", "응답 없음"
    if 200 <= code < 300:
        return ("moved" if final and final != url and not same_page(final, url) else "ok"), ""
    if host in allow:
        # 허용표는 사람이 직접 확인해 「고칠 것이 아님」으로 둔 곳 — 어떤 응답이든 수리 큐로 올리지 않는다.
        return "blocked_allowlisted", f"HTTP {code} (허용표 — 조치 없음)"
    if code in verdicts["dead_codes"]:
        return "dead", f"HTTP {code}"
    if code in verdicts["blocked_codes"]:
        return ("blocked_allowlisted" if host in allow else "blocked"), f"HTTP {code}"
    if code in verdicts["server_codes"]:
        return "error", f"HTTP {code}"
    if 300 <= code < 400:
        return "moved", ""
    return "error", f"HTTP {code}"


def check_one(entry, config):
    """curl이 있으면 curl로(연결 끊김에 강하다), 없으면 urllib으로 연다."""
    if _CURL and config["http"].get("transport", "curl") == "curl":
        return check_one_curl(entry, config)
    return check_one_urllib(entry, config)


def curl_request(url, http, insecure=False, capture=None, body_limit=None):
    """curl 한 번 — 머리글은 설정에서, `insecure` 면 인증서 확인을 끈다(-k).

    `capture` 는 응답 본문을 담을 파일 경로(없으면 /dev/null). `body_limit` 를 주면
    그 크기를 넘는 본문은 받다가 멈춘다(--max-filesize) — 점검기는 짧은 점검·중단 안내
    페이지만 보므로 큰 본문은 끝까지 받지 않는다(exit 63, HTTP 코드는 그대로 읽힌다).
    돌려주는 값: (HTTP 코드, 최종 주소, 오류 문구, curl 종료 코드, TLS 검증 결과, Content-Type)
    """
    command = [
        _CURL, "-sS", "-L", "-o", capture or os.devnull,
        "--max-time", str(http["timeout_s"]),
        "--max-redirs", str(http["max_redirects"]),
        "-A", http["user_agent"],
    ]
    if body_limit:
        command += ["--max-filesize", str(int(body_limit))]
    for name, value in (http.get("headers") or {}).items():
        command += ["-H", f"{name}: {value}"]
    if insecure:
        command.append("-k")
    command += ["-w", "%{http_code}\t%{time_total}\t%{url_effective}\t%{errormsg}\t%{ssl_verify_result}\t%{content_type}", url]
    try:
        done = subprocess.run(command, capture_output=True, text=True, timeout=float(http["timeout_s"]) + 8)
        parts = (done.stdout or "").split("\t")
        code_text = parts[0].strip() if parts else "0"
        final = parts[2].strip() if len(parts) > 2 else ""
        errormsg = parts[3].strip() if len(parts) > 3 else ""
        ssl_result = parts[4].strip() if len(parts) > 4 else ""
        content_type = parts[5].strip() if len(parts) > 5 else ""
        code = int(code_text) if code_text.isdigit() and int(code_text) > 0 else None
        return code, final, errormsg, done.returncode, ssl_result, content_type
    except subprocess.TimeoutExpired:
        return None, "", "시간 초과", 28, "", ""


def tls_chain_applies(exit_code, ssl_result, error):
    """인증서 «체인 불완전»(중간 인증서 누락)만 — 만료·호스트명 불일치는 사이트가 고칠 문제다.

    curl 은 중간 인증서를 스스로 받아 오지 못해 신뢰에 실패하지만(exit 60, X509 20),
    브라우저는 AIA 로 받아 연다. 그래서 -k 로 한 번 더 열어 «서버가 살아 있는지»만 가른다.
    """
    low = (error or "").lower()
    chain_message = "unable to get local issuer" in low
    if exit_code != 60 and not chain_message:
        return False
    return str(ssl_result) == "20" or chain_message


def check_one_curl(entry, config):
    http = config["http"]
    url = entry["url"]
    started = time.time()
    allow = {row.get("host") for row in config.get("allowlist_hosts", [])}
    # 점검 안내 페이지 탐지를 위해 2xx 본문을 잠깐 받아 둔다 — 허용표 호스트는 조치 없음이라 보지 않는다.
    body_path = None
    if entry["host"] not in allow:
        try:
            handle, body_path = tempfile.mkstemp(prefix="immune-body-", suffix=".html")
            os.close(handle)
        except OSError:
            body_path = None
    try:
        code, final, errormsg, exit_code, ssl_result, content_type = curl_request(
            url, http, capture=body_path, body_limit=MAINTENANCE_FETCH_BYTES if body_path else None)

        error = None
        if code is None:
            mapping = {
                6: "Name or service not known",     # DNS
                7: "connection refused",
                28: "timed out",
                35: "certificate verify failed",
                47: "redirect error",
                52: "Remote end closed connection without response",
                56: "connection reset",
                60: "certificate verify failed",
            }
            error = mapping.get(exit_code, errormsg or f"curl exit {exit_code}")
        elif code >= 400 and code not in config["url_verdicts"]["dead_codes"] + config["url_verdicts"]["blocked_codes"] + config["url_verdicts"]["server_codes"]:
            error = f"HTTP {code}"
        verdict, why = classify_http(url, code, final or None, error, config)
        row = {
            "url": url,
            "host": entry["host"],
            "source": entry["source"],
            "verdict": verdict,
            "http": code,
            "final": final if final and final != url and not same_page(final, url) else None,
            "error": why or None,
            "ms": int((time.time() - started) * 1000),
        }
        # HTTP 200 이어도 본문이 짧은 점검·일시중단 안내 페이지면 ok 가 아니다.
        if body_path and verdict in ("ok", "moved") and code is not None and 200 <= code < 300:
            try:
                if os.path.getsize(body_path) <= MAINTENANCE_MAX_BYTES:
                    with open(body_path, "rb") as fh:
                        mark_maintenance(row, fh.read(MAINTENANCE_MAX_BYTES + 1), content_type)
            except OSError:
                pass
        # 체인만 불완전한 곳은 «죽은 링크»가 아니다 — -k 로 열어 실제 응답을 본다.
        if verdict == "error" and tls_chain_applies(exit_code, ssl_result, error):
            chain_code, chain_final, _, _, _, _ = curl_request(url, http, insecure=True)
            if chain_code is not None:
                chain_verdict, chain_why = classify_http(url, chain_code, chain_final or None, None, config)
                if chain_verdict in ("ok", "moved"):
                    row.update({
                        "verdict": "tls_chain",
                        "error": "TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)",
                        "http": chain_code,
                        "final": chain_final if chain_final and chain_final != url else None,
                    })
                else:
                    # -k 로도 404·403 이면 그 응답이 사실에 가깝다
                    row.update({"verdict": chain_verdict, "error": chain_why or row["error"], "http": chain_code})
        return row
    finally:
        if body_path:
            try:
                os.unlink(body_path)
            except OSError:
                pass


def check_one_urllib(entry, config):
    http = config["http"]
    url = entry["url"]
    # 한글 경로(법령 이름)는 그대로 보내면 ascii 오류가 난다 — 퍼센트 인코딩으로 보낸다
    request_url = urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~-._")
    started = time.time()
    request = urllib.request.Request(
        request_url,
        headers={
            "User-Agent": http["user_agent"],
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "ko,en;q=0.8",
        },
    )
    opener = urllib.request.build_opener(_LimitedRedirect(int(http["max_redirects"])))
    allow = {row.get("host") for row in config.get("allowlist_hosts", [])}
    code, final, error = None, None, None
    body, content_type = None, ""
    tries = int(http.get("retries", 1)) + 1
    for attempt in range(tries):
        try:
            with opener.open(request, timeout=float(http["timeout_s"])) as response:
                body = response.read(MAINTENANCE_FETCH_BYTES + 1)   # 점검 안내 페이지인지 보려면 본문이 필요하다
                content_type = response.headers.get("Content-Type", "")
                code, final = response.status, response.geturl()
            error = None
            break
        except urllib.error.HTTPError as exc:
            code, final = exc.code, getattr(exc, "url", None)
            error = None
            if exc.code in config["url_verdicts"]["server_codes"] and attempt < tries - 1:
                time.sleep(0.8 * (attempt + 1))
                continue
            break
        except (ssl.SSLError, ssl.CertificateError) as exc:
            code, error = None, f"SSL: {exc}"
            break
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError) as exc:
            reason = getattr(exc, "reason", exc)
            error = str(reason)[:120]
            if attempt < tries - 1:
                time.sleep(0.8 * (attempt + 1))
                continue
        except ValueError as exc:              # 잘못된 주소
            code, error = None, f"주소 오류: {exc}"
            break
    verdict, why = classify_http(url, code, final, error, config)
    row = {
        "url": url,
        "host": entry["host"],
        "source": entry["source"],
        "verdict": verdict,
        "http": code,
        "final": final if final and final != url and not same_page(final, url) else None,
        "error": why or None,
        "ms": int((time.time() - started) * 1000),
    }
    if entry["host"] not in allow and verdict in ("ok", "moved") and code is not None and 200 <= code < 300:
        mark_maintenance(row, body or b"", content_type)
    return row


def check_urls_live(entries, config):
    """병렬 점검 — 호스트마다 동시 요청 수를 따로 묶어 상대 서버를 두들기지 않는다."""
    http = config["http"]
    per_host = int(http.get("per_host_workers", 2))
    locks = {}
    semaphores = {}
    guard = threading.Lock()

    def one(entry):
        host = entry["host"]
        with guard:
            sem = semaphores.get(host)
            if sem is None:
                sem = threading.Semaphore(per_host)
                semaphores[host] = sem
            lock = locks.setdefault(host, threading.Lock())
        with sem:
            return check_one(entry, config)

    results = []
    with ThreadPoolExecutor(max_workers=int(http.get("workers", 12))) as pool:
        for row in pool.map(one, entries):
            results.append(row)

    # 한꺼번에 여러 곳을 열면 상대 서버·이 경로의 연결 한도 때문에 «끊김»으로 잘못 잡히는 수가 있다.
    # 실패로 남은 곳만 동시 2로 한 번 더 열어, 두 번째에도 실패한 것만 실패로 확정한다.
    # 연결이 끊긴 것은 대개 한꺼번에 열다 생긴 일시 현상이다 — 그런 것만 한 번 더 열어 본다(시간 초과는 그대로 둔다).
    transient = ("연결 거부", "끊김", "Remote end closed")
    retry = [entry for entry in entries if any(r["url"] == entry["url"] and r["verdict"] == "error" and any(word in (r.get("error") or "") for word in transient) for r in results)][:40]
    if retry:
        by_url = {row["url"]: row for row in results}
        with ThreadPoolExecutor(max_workers=2) as pool:
            for row in pool.map(one, retry):
                previous = by_url[row["url"]]
                if row["verdict"] != "error":
                    row["retried"] = True
                    by_url[row["url"]] = row
                else:
                    previous["retried"] = True
        results = list(by_url.values())

    # 403·429(봇 차단)와 «끊김»은 «죽은 링크»가 아닌 경우가 많다 — 진짜 브라우저와 같은
    # UA·머리글(Accept-Language·Sec-Fetch 등)로 다시 열어 가른다. 머리글 없이 UA만 보내면
    # 정상 사이트도 403을 돌려주는 곳이 있다(2026-12-02 실측: bls.gov·kind.krx·gjf.or.kr).
    browser_like = ("blocked", "error")
    retest = [entry for entry in entries if any(
        r["url"] == entry["url"] and (r["verdict"] == "blocked" or (
            r["verdict"] == "error" and any(word in (r.get("error") or "") for word in transient)))
        for r in results)]
    if retest:
        browser = json.loads(json.dumps(config))
        browser["http"]["user_agent"] = browser["http"].get("browser_user_agent", browser["http"]["user_agent"])
        browser["http"]["headers"] = browser["http"].get("browser_headers") or {}
        browser["http"]["workers"] = 4
        by_url = {row["url"]: row for row in results}
        with ThreadPoolExecutor(max_workers=4) as pool:
            for row in pool.map(lambda entry: check_one(entry, browser), retest):
                if row["verdict"] in ("ok", "moved"):
                    row["verdict"] = "blocked_browser"
                    row["error"] = "봇 차단 — 브라우저로는 열린다"
                    by_url[row["url"]] = row
        results = list(by_url.values())
    results.sort(key=lambda row: row["url"])
    return results


# ---------------------------------------------------------------- ③ 마감일 점검
def deadline_state(end, today, expiring_days):
    if end is None:
        return "unknown"
    left = (end - today).days
    if left < 0:
        return "closed"
    if left <= expiring_days:
        return "expiring"
    return "open"


def scan_configured_deadlines(config, today):
    """수집 파일의 마감일 — 원본은 고치지 않고 상태만 판정한다."""
    rows = []
    expiring_days = int(config["thresholds"]["expiring_days"])
    for source in config["deadline_sources"]:
        data = load_json(source["path"])
        if data is None:
            rows.append({
                "kind": "deadline", "source": source["path"], "item_id": source["id"],
                "title": source.get("note", ""), "end": None, "start": None,
                "state": "unknown", "days_left": None, "closable": False, "schedule": False, "auto_refresh": True,
                "note": "파일을 읽지 못했다",
            })
            continue
        items = dotted_get(data, source.get("list", "")) or []
        if not isinstance(items, list):
            items = []
        for item in items:
            if not isinstance(item, dict):
                continue
            end = None
            for field in source.get("end_fields", []):
                parsed = parse_date(item.get(field)) or period_end(item.get(field))
                if parsed and (end is None or parsed > end):
                    end = parsed
            start = None
            for field in source.get("start_fields", []):
                parsed = parse_date(item.get(field))
                if parsed and (start is None or parsed < start):
                    start = parsed
            ident = "-".join(str(item.get(field)) for field in source.get("id_fields", []) if item.get(field))
            # 기관명이 공고 제목 안에 또 들어 있는 경우가 많다 — 같은 말을 두 번 적지 않는다
            title = ""
            for field in source.get("title_fields", []):
                part = str(item.get(field) or "").strip()
                if not part:
                    continue
                if not title:
                    title = part
                elif part in title:
                    continue
                elif title in part:
                    title = part
                else:
                    title = f"{title} {part}"
            title = tidy_title(title, [str(item.get(field) or "") for field in source.get("title_fields", [])])
            state = deadline_state(end, today, expiring_days)
            rows.append({
                "kind": "deadline",
                "source": source["path"],
                "source_id": source["id"],
                "item_id": ident or title[:40],
                "title": title[:120],
                "start": start.isoformat() if start else None,
                "end": end.isoformat() if end else None,
                "state": state,
                "days_left": (end - today).days if end else None,
                "closable": bool(source.get("closable")),
                "schedule": source.get("kind") == "schedule",
                "auto_refresh": bool(source.get("auto_refresh")),
            })
    return rows


def scan_keyed_deadlines(config, today):
    """제도 신청기간처럼 자료 안에 직접 적힌 마감 칸(deadline·apply_end …)."""
    keys = {key.lower() for key in config.get("deadline_keys", [])}
    expiring_days = int(config["thresholds"]["expiring_days"])
    rows, seen = [], set()
    for path in iter_json_files(config.get("deadline_root", []), ["archive"]):
        data = load_json(path)
        if data is None:
            continue
        stack = [(data, "")]
        while stack:
            node, where = stack.pop()
            if isinstance(node, dict):
                ident = node.get("id") or node.get("slug") or node.get("name") or node.get("title")
                for key, value in node.items():
                    if key.lower() in keys and isinstance(value, str):
                        end = parse_date(value) or period_end(value)
                        if end is None:
                            continue
                        label = f"{key}={value}"
                        fingerprint = (rel_root(path), where, label)
                        if fingerprint in seen:
                            continue
                        seen.add(fingerprint)
                        rows.append({
                            "kind": "deadline",
                            "source": rel_root(path),
                            "source_id": "keyed",
                            "item_id": str(ident) if ident else where or key,
                            "title": str(ident)[:120] if ident else label,
                            "start": None,
                            "end": end.isoformat(),
                            "state": deadline_state(end, today, expiring_days),
                            "days_left": (end - today).days,
                            "closable": True,
                            "schedule": False,
                        })
                    elif isinstance(value, (dict, list)):
                        stack.append((value, f"{where}.{key}"))
            elif isinstance(node, list):
                for index, value in enumerate(node):
                    if isinstance(value, (dict, list)):
                        stack.append((value, f"{where}[{index}]"))
    return rows


# ---------------------------------------------------------------- ④ 기준연도·신선도
def scan_years(config, today):
    rows = []
    current = today.year
    year_end = date(current, 12, 31)
    warn_days = int(config["thresholds"]["year_end_warn_days"])

    for source in config.get("year_sources", []):
        data = load_json(source["path"])
        if data is None:
            rows.append({
                "source": source["path"], "label": source.get("label", source["id"]),
                "field": ", ".join(source.get("fields", [])), "year": None,
                "state": "missing", "note": "파일을 읽지 못했다",
            })
            continue
        for field in source.get("fields", []):
            year = parse_year(dotted_get(data, field))
            state = "unknown"
            note = ""
            if year is None:
                state = "missing"
                note = "기준연도를 읽지 못했다"
            elif year < current:
                state = "stale"
                note = f"{year}년 기준 — {current}년 판으로 갱신 필요"
            elif year > current:
                state = "future"
                note = f"{year}년 판(다음 해 계획) — 정상"
            else:
                state = "ok"
                if (year_end - today).days <= warn_days:
                    state = "expiring"
                    note = "올해 판 — 해가 바뀌기 전에 다음 해 판을 받아야 한다"
            rows.append({
                "source": source["path"], "label": source.get("label", source["id"]),
                "field": field, "year": year, "state": state, "note": note,
            })

    for root in config.get("year_filename_roots", []):
        for dirpath, dirnames, filenames in os.walk(os.path.join(ROOT, root)):
            for name in sorted(filenames):
                if not name.endswith(".json"):
                    continue
                for pattern in config.get("year_filename_patterns", []):
                    match = re.search(pattern, name)
                    if not match:
                        continue
                    year = int(match.group(1))
                    if year < current:
                        state, note = "stale", f"이름에 {year}년이 박힌 자료 — {current}년 판 필요"
                    elif year == current and (year_end - today).days <= warn_days:
                        state, note = "expiring", "올해 판 — 다음 해 판 준비"
                    else:
                        state, note = "ok", ""
                    rows.append({
                        "source": rel_root(os.path.join(dirpath, name)),
                        "label": name, "field": "filename", "year": year,
                        "state": state, "note": note,
                    })
    return rows


def scan_freshness(config, today):
    fresh = config["freshness"]
    keys = fresh.get("keys", [])
    warn_days, stale_days = int(fresh["warn_days"]), int(fresh["stale_days"])
    rows = []
    for path in iter_json_files(fresh["roots"], fresh.get("exclude_dirs", [])):
        data = load_json(path)
        if not isinstance(data, dict):
            continue
        for key in keys:
            value = data.get(key)
            if not isinstance(value, str):
                continue
            stamp = parse_date(value)
            if stamp is None:
                continue
            days = (today - stamp).days
            if days > stale_days:
                state = "stale"
            elif days > warn_days:
                state = "warn"
            else:
                break
            rows.append({
                "source": rel_root(path), "field": key, "date": stamp.isoformat(),
                "days": days, "state": state,
            })
            break
    return rows


# ---------------------------------------------------------------- ⑤ 큐 · 리포트
def queue_policy(config):
    """수리 큐에 넣지 않고 「확인함 — 조치 없음」 칸에만 남길 종류. config.json queue_policy."""
    policy = config.get("queue_policy") or {}
    kinds = policy.get("notice_kinds") if isinstance(policy, dict) else None
    return kinds if isinstance(kinds, dict) else {}


def feed_age_days(path, today):
    """자동 갱신 수집(feed) 파일이 마지막으로 갱신된 날로부터 며칠 지났는가. 못 읽으면 None."""
    data = load_json(path)
    stamps = []
    if isinstance(data, dict):
        for key in ("fetched_at", "collected_at", "updated_at", "generated_at", "as_of"):
            stamp = parse_date(data.get(key))
            if stamp:
                stamps.append(stamp)
    if not stamps:
        full = path if os.path.isabs(path) else os.path.join(ROOT, path)
        try:
            stamps.append(datetime.fromtimestamp(os.path.getmtime(full), KST).date())
        except OSError:
            return None
    return (today - max(stamps)).days


def build_queue(config, urls_report, deadlines, years, freshness, today):
    """수리 큐(queue)와 「확인함 — 조치 없음」(notices)을 가른다.

    큐는 「지금 고칠 것이 있는 줄」만 담는다. 해 말 알림(year_expiring)처럼 아직 때가 아닌 것,
    자동 갱신이 살아 있는 수집(deadline_feed)처럼 지난 줄이 섞이는 것이 정상인 것은
    config.json queue_policy.notice_kinds 에 근거를 적어 큐에서 빼고 notices 로 보낸다.
    """
    queue = []
    notices = []
    moved_count = 0
    stuck_moved = {row.get("host"): row for row in config.get("moved_stay_hosts", []) if isinstance(row, dict)}
    feed_max_age = int((config.get("queue_policy") or {}).get("deadline_feed_max_age_days", 3))
    for row in urls_report:
        verdict = row["verdict"]
        if verdict == "dead":
            queue.append({
                "kind": "dead_link", "target": row["url"], "source": row["source"],
                "evidence": row["error"] or f"HTTP {row['http']}",
                "action": "주소를 고치거나 폐지된 자료면 그 링크를 자료에서 뺀다(출처는 남긴다)",
            })
        elif verdict == "error":
            queue.append({
                "kind": "link_error", "target": row["url"], "source": row["source"],
                "evidence": row["error"] or "응답 없음",
                "action": "다시 열어 보고 계속 실패하면 대체 주소로 바꾼다(일시 장애일 수 있음)",
            })
        elif verdict == "timeout":
            queue.append({
                "kind": "link_timeout", "target": row["url"], "source": row["source"],
                "evidence": row["error"] or "응답 없음",
                "action": "이 점검 환경에서 시간 안에 응답하지 않았다 — 브라우저로 한 번 열어 보고, 지역·기관 차단이면 허용표에 올린다",
            })
        elif verdict == "blocked":
            queue.append({
                "kind": "link_blocked", "target": row["url"], "source": row["source"],
                "evidence": row["error"] or f"HTTP {row['http']}",
                "action": "봇 차단이면 config.json allowlist_hosts 에 이유와 함께 올리고, 폐지면 주소를 바꾼다",
            })
        elif verdict == "maintenance":
            # HTTP 200 이어도 짧은 점검·일시중단 안내 페이지만 온 경우 — 2026-12-25 NCS 맹점.
            # 종류는 기존 link_error(P1)로 둔다(validate_repo IMMUNE_KINDS 유지), 근거·할 일은 점검 안내에 맞게 적는다.
            queue.append({
                "kind": "link_error", "target": row["url"], "source": row["source"],
                "evidence": row["error"] or "점검·일시중단 안내 페이지(HTTP 200)",
                "action": "HTTP 200 이지만 점검·일시중단 안내 페이지만 온다 — 서비스 재개 뒤 다시 점검하고, 계속되면 운영기관 공지·대체 주소를 확인한다(복구 전까지 링크는 그대로 둔다)",
            })
        elif verdict == "moved":
            stay = stuck_moved.get(row["host"])
            if stay:
                notices.append({
                    "kind": "link_moved", "target": row["url"], "source": row["source"],
                    "evidence": f"지금도 열리지만 최종 주소를 그대로 저장할 수 없다 — {stay.get('reason', '')}",
                    "action": "그대로 둔다", "reason": stay.get("reason", ""),
                })
            else:
                moved_count += 1

    # 날마다 자동 갱신되는 수집(feed)은 지난 공고가 섞여 있는 것이 정상이다 —
    # 개별 줄을 큐에 쏟으면(293건) 큐가 못 쓰게 되므로 원천마다 요약 한 줄로만 알린다.
    feed_seen = {}
    for row in deadlines:
        if row.get("schedule") or not row.get("auto_refresh"):
            continue
        bucket = feed_seen.setdefault(row["source"], {"closed": 0, "expiring": 0, "open": 0})
        key = row["state"] if row["state"] in ("closed", "expiring", "open") else "open"
        bucket[key] += 1
    for source, feed in sorted(feed_seen.items()):
        if feed["closed"] or feed["expiring"]:
            age = feed_age_days(source, today)
            item = {
                "kind": "deadline_feed", "target": source, "source": source,
                "evidence": f"마감 {feed['closed']}건 · 7일 안 마감 {feed['expiring']}건 · 열림 {feed['open']}건",
                "action": "자동 갱신 수집이라 개별 마감은 상태 장부(state.json)에만 적는다 — 수집이 살아 있으면 저절로 정리된다",
            }
            if age is not None and age > feed_max_age:
                # 수집이 멈춘 것은 고칠 것이 있다 — 큐에 올린다
                item["force_queue"] = True
                item["evidence"] += f" · 수집 {age}일 멈춤(기준 {feed_max_age}일)"
            elif age is not None:
                item["evidence"] += f" · 수집 정상({age}일 전 갱신)"
            else:
                # 기준일을 읽지 못했다 — 살아 있는지 알 수 없으니 큐에 남긴다
                item["force_queue"] = True
                item["evidence"] += " · 수집 기준일을 읽지 못했다"
            queue.append(item)

    for row in deadlines:
        if row.get("schedule") or row.get("auto_refresh"):
            continue
        if row["state"] == "closed" and row.get("closable"):
            queue.append({
                "kind": "deadline_closed", "target": f"{row['source']}#{row['item_id']}",
                "source": row["source"],
                "evidence": f"마감 {row['end']} · {row['title']}"[:160],
                "action": "「마감」으로 분류됨 — 원본을 고치지 않고 상태 장부에만 적는다(다시 열리면 자동 해제)",
            })
        elif row["state"] == "expiring":
            queue.append({
                "kind": "deadline_expiring", "target": f"{row['source']}#{row['item_id']}",
                "source": row["source"],
                "evidence": f"마감 {row['end']} (D-{row['days_left']}) · {row['title']}"[:160],
                "action": "곧 닫힌다 — 화면·브리핑에 반영할지 확인",
            })

    for row in years:
        if row["state"] == "stale":
            queue.append({
                "kind": "year_stale", "target": f"{row['source']} · {row['field']}",
                "source": row["source"], "evidence": row.get("note") or f"{row['year']}년",
                "action": "올해 기준 값으로 갱신(값은 공식 출처에서 다시 확인)",
            })
        elif row["state"] == "missing":
            queue.append({
                "kind": "year_stale", "target": f"{row['source']} · {row['field']}",
                "source": row["source"], "evidence": row.get("note") or "기준연도 없음",
                "action": "기준연도 칸을 채우거나 원천을 확인",
            })

    # 해가 바뀌기 전 «다음 해 판» 알림은 원천마다 한 줄씩 쌓으면 해 말에 6~7줄이 된다 — 한 줄로 묶는다.
    expiring = [row for row in years if row["state"] == "expiring"]
    if expiring:
        sources = sorted({row["source"] for row in expiring})
        queue.append({
            "kind": "year_expiring",
            "target": f"기준연도 {len(sources)}곳 — {today.year}년 판",
            "source": ", ".join(sources)[:200],
            "evidence": "해가 바뀌기 전에 다음 해 판을 받아야 한다: " + " · ".join(sources)[:200],
            "action": "공식 고시·공고가 나오면 올해 판을 다음 해 판으로 바꾼다(지금은 정상)",
        })

    for row in freshness:
        queue.append({
            "kind": "freshness_stale" if row["state"] == "stale" else "freshness_warn",
            "target": f"{row['source']} · {row['field']}",
            "source": row["source"],
            "evidence": f"기준일 {row['date']} — {row['days']}일 지남",
            "action": "수집·갱신 주기를 확인하고 다시 받는다" if row["state"] == "stale" else "참고 — 아직 급하지 않다",
        })

    # 넘겨서 열리는 주소는 지금도 열린다 — 주소만 바꿔 두면 되는 일이라 한 줄로 묶는다.
    if moved_count:
        queue.append({
            "kind": "link_moved", "target": f"넘김 주소 {moved_count}곳",
            "source": "ops/immune/report.json (urls 중 verdict=moved)",
            "evidence": "지금도 열리지만 다른 주소로 넘겨 준다",
            "action": "저장된 주소를 최종 주소로 바꿔 둘지 판단(급하지 않음)",
        })

    # 해 말 알림·살아 있는 수집처럼 「지금 고칠 것이 없는 줄」은 큐에서 빼 notices 로
    policy = queue_policy(config)
    kept = []
    for item in queue:
        reason = policy.get(item["kind"])
        if reason and not item.get("force_queue"):
            item = {key: value for key, value in item.items() if key != "force_queue"}
            item["reason"] = reason
            notices.append(item)
        else:
            kept.append({key: value for key, value in item.items() if key != "force_queue"})
    queue = kept
    queue.sort(key=lambda item: (PRIORITY.get(item["kind"], 9), item["kind"], item["target"]))
    notices.sort(key=lambda item: (PRIORITY.get(item["kind"], 9), item["kind"], item["target"]))
    return queue, notices


def summarize(config, files_scanned, deadlines, years, freshness, urls_report, queue, mode):
    counts = {"ok": 0, "moved": 0, "blocked": 0, "blocked_allowlisted": 0, "blocked_browser": 0, "tls_chain": 0, "maintenance": 0, "dead": 0, "error": 0, "timeout": 0, "unverified": 0, "unchecked": 0}
    for row in urls_report:
        counts[row["verdict"]] = counts.get(row["verdict"], 0) + 1
    active = [row for row in deadlines if not row.get("schedule")]
    return {
        "mode": mode,
        "url_checked_at": None,
        "files_scanned": files_scanned,
        "urls_total": len(urls_report),
        "urls_ok": counts["ok"],
        "urls_moved": counts["moved"],
        "urls_blocked": counts["blocked"],
        "urls_blocked_allowlisted": counts["blocked_allowlisted"],
        "urls_blocked_browser": counts["blocked_browser"],
        "urls_tls_chain": counts["tls_chain"],
        "urls_maintenance": counts["maintenance"],
        "urls_dead": counts["dead"] if mode == "live" else 0,
        "urls_error": counts["error"],
        "urls_timeout": counts["timeout"],
        "urls_unverified": counts["unverified"] + counts["unchecked"],
        "deadlines_scanned": len(active),
        "deadlines_open": sum(1 for row in active if row["state"] == "open"),
        "deadlines_expiring": sum(1 for row in active if row["state"] == "expiring"),
        "deadlines_closed": sum(1 for row in active if row["state"] == "closed"),
        "years_scanned": len(years),
        "years_stale": sum(1 for row in years if row["state"] == "stale"),
        "years_expiring": sum(1 for row in years if row["state"] == "expiring"),
        "freshness_scanned": len(freshness),
        "freshness_stale": sum(1 for row in freshness if row["state"] == "stale"),
        "freshness_warn": sum(1 for row in freshness if row["state"] == "warn"),
        "queue_items": len(queue),
        "queue_p0": sum(1 for item in queue if PRIORITY.get(item["kind"]) == 0),
        "queue_p1": sum(1 for item in queue if PRIORITY.get(item["kind"]) == 1),
        "queue_p2": sum(1 for item in queue if PRIORITY.get(item["kind"]) == 2),
        "queue_p3": sum(1 for item in queue if PRIORITY.get(item["kind"]) == 3),
        "queue_p4": sum(1 for item in queue if PRIORITY.get(item["kind"]) == 4),
    }


def build_report(config, today, mode, urls_report, deadlines, years, freshness, files_scanned, now):
    queue, notices = build_queue(config, urls_report, deadlines, years, freshness, today)
    summary = summarize(config, files_scanned, deadlines, years, freshness, urls_report, queue, mode)
    summary["notices_total"] = len(notices)
    # 날마다 갱신되는 수집(feed)의 «열린» 항목은 리포트에 다 싣지 않는다 — 578줄 중 대부분이 열림이라
    # 매주 커밋이 무거워지고 읽을 값도 없다. 원천마다 센 수(deadline_feeds)와 마감·임박 줄만 남긴다.
    feeds = {}
    for row in deadlines:
        if not row.get("auto_refresh") or row.get("schedule"):
            continue
        bucket = feeds.setdefault(row["source"], {"source": row["source"], "scanned": 0, "open": 0, "expiring": 0, "closed": 0})
        bucket["scanned"] += 1
        bucket[row["state"] if row["state"] in ("open", "expiring", "closed") else "open"] += 1
    kept = [row for row in deadlines if not row.get("schedule") and (not row.get("auto_refresh") or row["state"] != "open")]
    return {
        "schema": SCHEMA_REPORT,
        "config_version": config["version"],
        "generated_at": now.isoformat(timespec="seconds"),
        "today": today.isoformat(),
        "summary": summary,
        "urls": urls_report,
        "deadlines": kept,
        "deadline_feeds": [feeds[key] for key in sorted(feeds)],
        "years": years,
        "freshness": freshness,
        "queue": queue,
        "notices": notices,
    }


def queue_markdown(report, config):
    summary = report["summary"]
    now = report["generated_at"]
    lines = [
        "# 🛡️ 자가 면역 수리 큐",
        "",
        f"> {now} · **{summary['mode']}** · 자료 {summary['files_scanned']}개 파일 · "
        f"URL {summary['urls_total']}곳(정상 {summary['urls_ok']} · 넘김 {summary['urls_moved']} · 죽음 {summary['urls_dead']} · 실패 {summary['urls_error']} · 점검안내 {summary.get('urls_maintenance', 0)} · 느림 {summary['urls_timeout']} · 차단 {summary['urls_blocked']} · 봇차단(열림) {summary['urls_blocked_browser']} · TLS체인 {summary['urls_tls_chain']} · 미확인 {summary['urls_unverified']}) · "
        f"마감 {summary['deadlines_scanned']}건(열림 {summary['deadlines_open']} · 임박 {summary['deadlines_expiring']} · 마감 {summary['deadlines_closed']}) · "
        f"기준연도 {summary['years_scanned']}곳(노후 {summary['years_stale']}) · 수리 큐 {summary['queue_items']}건"
        f" · 확인함(조치 없음) {summary.get('notices_total', 0)}건",
        ">",
        "> 이 파일은 `python3 ops/scripts/immune_check.py --live --apply` 가 만든다. 손으로 고치지 말고 원천을 고친 뒤 다시 돌린다.",
        "> 「마감」 표시는 `ops/immune/state.json` 에 남는다(원본 수집 파일은 건드리지 않는다 — 매일 갱신되는 수집과 충돌하지 않게).",
        "",
    ]
    if report["summary"]["mode"] != "live":
        lines += [
            "> ⚠️ 이 리포트는 **정적 모드**다 — URL 생존 점검은 마지막 실제 점검 결과(`ops/immune/cache/http.json`)를 그대로 쓴다. "
            "실제 확인은 `--live` 로 돌린다.",
            "",
        ]
    buckets = {}
    for item in report["queue"]:
        buckets.setdefault(PRIORITY.get(item["kind"], 9), []).append(item)
    if not report["queue"]:
        lines.append("**수리 큐가 비었다** — 지금 죽은 링크·마감 경과·노후 자료가 없다.\n")
    for priority in sorted(buckets):
        items = buckets[priority]
        lines.append(f"## {PRIORITY_LABEL[priority]} — {PRIORITY_TITLE[priority]} ({len(items)}건)")
        lines.append("")
        for item in items:
            lines.append(f"- [ ] `{item['target']}` — {item['evidence']}  ")
            lines.append(f"      출처 `{item['source']}` · {item['action']}")
        lines.append("")

    notices = report.get("notices") or []
    if notices:
        lines.append(f"## 확인함 — 조치 없음 (알림, {len(notices)}건)")
        lines.append("")
        lines.append("> 수리 큐 건수에서 뺀 줄이다 — 확인 결과 지금 고칠 것이 없거나, 아직 때가 아니거나, "
                     "그대로 저장하면 오히려 해가 되는 곳이다. 판단 근거는 `ops/immune/config.json` 의 `queue_policy`·`moved_stay_hosts` 에 있다.")
        lines.append("")
        for item in notices:
            lines.append(f"- `{item['target']}` — {item['evidence']}  ")
            lines.append(f"      출처 `{item['source']}` · {item.get('reason') or item['action']}")
        lines.append("")

    blocked_allow = [row for row in report["urls"] if row["verdict"] == "blocked_allowlisted"]
    if blocked_allow:
        lines.append("## 허용표에 올려 둔 차단 (조치 없음)")
        lines.append("")
        for row in blocked_allow:
            lines.append(f"- `{row['url']}` — {row['error']} (config.json allowlist_hosts)")
        lines.append("")
    tls_chain = [row for row in report["urls"] if row["verdict"] == "tls_chain"]
    if tls_chain:
        lines.append("## TLS 중간 인증서 누락 (조치 없음)")
        lines.append("")
        lines.append("> 서버는 정상 응답하는데 인증서 «체인»이 불완전해 점검기의 curl 이 신뢰하지 못한다 — "
                     "브라우저는 중간 인증서를 스스로 받아 연다. 사이트 담당자가 체인을 고치면 이 줄이 사라진다.")
        for row in tls_chain:
            lines.append(f"- `{row['url']}` — {row['error']}")
        lines.append("")
    return "\n".join(lines)


# ---------------------------------------------------------------- ⑥ 상태 장부 · TODO
def apply_state(report, today, now, scanned=None):
    """상태 장부 — 지금 열리지 않는 주소의 첫 발견일·마지막 발견일을 남긴다.

    `scanned`(이번에 자료에서 걷은 주소)를 주면, 자료에서 빠진 주소의 옛 기록은 지운다
    (부분 점검에는 넘기지 않는다 — 점검하지 않은 주소를 지우면 안 되기 때문).
    """
    previous = load_json(STATE_PATH, {}) or {}
    links = previous.get("links", {}) if isinstance(previous.get("links"), dict) else {}
    closed = previous.get("closed", {}) if isinstance(previous.get("closed"), dict) else {}

    new_links = {}
    for row in report["urls"]:
        if row["verdict"] in ("ok", "moved", "blocked_allowlisted", "blocked_browser", "tls_chain"):
            links.pop(row["url"], None)
            continue
        old = links.get(row["url"], {})
        new_links[row["url"]] = {
            "verdict": row["verdict"],
            "http": row["http"],
            "error": row["error"],
            "source": row["source"],
            "first_seen": old.get("first_seen", today.isoformat()),
            "last_seen": today.isoformat(),
        }
    # 점검하지 않은(캐시에 없는) 주소는 이전 기록을 그대로 둔다 — 단 자료에서 빠진 주소는 지운다.
    for url, row in links.items():
        if url in new_links or url in {item["url"] for item in report["urls"]}:
            continue
        if scanned is not None and url not in scanned:
            continue
        new_links[url] = row

    new_closed = {}
    for row in report["deadlines"]:
        if row["state"] == "closed" and row.get("closable"):
            key = f"{row['source']}#{row['item_id']}"
            old = closed.get(key, {})
            new_closed[key] = {
                "end": row["end"],
                "title": row["title"],
                "marked": old.get("marked", today.isoformat()),
                "last_seen": today.isoformat(),
            }
    state = {
        "schema": SCHEMA_STATE,
        "updated_at": now.isoformat(timespec="seconds"),
        "today": today.isoformat(),
        "links": dict(sorted(new_links.items())),
        "closed": dict(sorted(new_closed.items())),
        "summary": report["summary"],
    }
    dump_json(STATE_PATH, state)
    return state


def todo_block(report):
    summary = report["summary"]
    stamp = report["generated_at"].replace("T", " ")[:16]
    lines = [
        TODO_BEGIN,
        f"### 🛡️ 자가 면역 점검 — {stamp} KST ({summary['mode']})",
        f"- 점검: 파일 {summary['files_scanned']}개 · URL {summary['urls_total']}곳(정상 {summary['urls_ok']} · "
        f"죽음 {summary['urls_dead']} · 실패 {summary['urls_error']} · 점검안내 {summary.get('urls_maintenance', 0)} · 차단 {summary['urls_blocked']} · TLS체인 {summary['urls_tls_chain']}) · "
        f"마감 {summary['deadlines_scanned']}건(임박 {summary['deadlines_expiring']} · 마감 {summary['deadlines_closed']}) · "
        f"기준연도 {summary['years_scanned']}곳(노후 {summary['years_stale']}) · 수리 큐 {summary['queue_items']}건",
        f"- 수리 큐 **{summary['queue_items']}건** — P0 {summary['queue_p0']} · P1 {summary['queue_p1']} · "
        f"P2 {summary['queue_p2']} · P3 {summary['queue_p3']} · P4 {summary['queue_p4']} · "
        f"확인함(조치 없음) {summary.get('notices_total', 0)}건",
        "- 큐 전문 `ops/immune/queue.md` · 기계용 `ops/immune/report.json` · 판정 기준 `ops/immune/config.json`",
        TODO_END,
    ]
    return "\n".join(lines)


def update_todo(report):
    path = os.path.join(ROOT, TODO_PATH)
    try:
        with open(path, encoding="utf-8") as fh:
            text = fh.read()
    except OSError:
        return False
    block = todo_block(report)
    if TODO_BEGIN in text and TODO_END in text:
        start = text.index(TODO_BEGIN)
        end = text.index(TODO_END) + len(TODO_END)
        text = text[:start] + block + text[end:]
    else:
        marker = "\n## 1. 태화님 지시사항"
        if marker in text:
            text = text.replace(marker, "\n" + block + "\n" + marker, 1)
        else:
            text = text + "\n" + block + "\n"
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(text)
    return True


# ---------------------------------------------------------------- ⑦ 자기시험
def self_test():
    """판정 규칙이 실제로 「죽은 것」과 「막힌 것」과 「늦은 것」을 가르는지 — 네트워크 없이."""
    failures = []
    config = {
        "version": "test",
        "thresholds": {"expiring_days": 7, "year_end_warn_days": 45},
        "url_verdicts": {"dead_codes": [404, 410, 451], "blocked_codes": [403, 429], "server_codes": [500, 502]},
        "allowlist_hosts": [{"host": "blocked.example"}],
    }

    def expect(label, got, want):
        if got != want:
            failures.append(f"{label}: {got!r} ≠ {want!r}")

    expect("404", classify_http("https://a.example/p", 404, None, None, config), ("dead", "HTTP 404"))
    expect("410", classify_http("https://a.example/p", 410, None, None, config)[0], "dead")
    expect("403", classify_http("https://a.example/p", 403, None, None, config)[0], "blocked")
    expect("403 허용표", classify_http("https://blocked.example/", 403, None, None, config)[0], "blocked_allowlisted")
    expect("허용표 시간 초과", classify_http("https://blocked.example/", None, None, "timed out", config)[0], "blocked_allowlisted")
    expect("허용표 끊김", classify_http("https://blocked.example/", None, None, "connection reset", config)[0], "blocked_allowlisted")
    expect("허용표라도 DNS 소멸은 죽음", classify_http("https://blocked.example/", None, None, "Name or service not known", config)[0], "dead")
    expect("500", classify_http("https://a.example/p", 500, None, None, config)[0], "error")
    expect("200", classify_http("https://a.example/p", 200, None, None, config), ("ok", ""))
    expect("넘김", classify_http("https://a.example/p", 200, "https://a.example/q", None, config)[0], "moved")
    expect("끝 슬래시만 다른 것은 넘김 아님", classify_http("https://a.example/p", 200, "https://a.example/p/", None, config)[0], "ok")
    expect("http→https 는 넘김", classify_http("http://a.example/p", 200, "https://a.example/p", None, config)[0], "moved")
    expect("DNS", classify_http("https://gone.example/", None, None, "Name or service not known", config), ("dead", "도메인 없음(DNS)"))
    expect("시간 초과", classify_http("https://slow.example/", None, None, "timed out", config)[0], "timeout")
    expect("TLS", classify_http("https://bad.example/", None, None, "certificate verify failed", config)[0], "error")
    expect("TLS 체인", tls_chain_applies(60, "20", "SSL certificate problem: unable to get local issuer certificate"), True)
    expect("TLS 만료는 체인 아님", tls_chain_applies(60, "10", "SSL certificate problem: certificate has expired"), False)
    expect("TLS 호스트명 불일치도 체인 아님", tls_chain_applies(60, "1", "SSL: no alternative certificate subject name matches target hostname"), False)

    expect("날짜 ISO", parse_date("2026-11-30"), date(2026, 11, 30))
    expect("날짜 8자리", parse_date("20261130"), date(2026, 11, 30))
    expect("날짜 점", parse_date("2026.11.30"), date(2026, 11, 30))
    expect("날짜 한글", parse_date("2026년 11월 3일"), date(2026, 11, 3))
    expect("날짜 아님", parse_date("2026-13-01"), None)
    expect("기간 끝", period_end("2026.11.19 ~ 2026.12.04"), date(2026, 12, 4))

    today = date(2026, 11, 30)
    expect("마감됨", deadline_state(date(2026, 11, 29), today, 7), "closed")
    expect("마감 당일", deadline_state(date(2026, 11, 30), today, 7), "expiring")
    expect("임박", deadline_state(date(2026, 12, 5), today, 7), "expiring")
    expect("여유", deadline_state(date(2027, 1, 5), today, 7), "open")

    # 큐 — 마감된 채용 공고는 P3, 죽은 링크는 P0, 시험일정 기록은 큐에 넣지 않는다
    deadlines = [
        {"source": "a.json", "item_id": "1", "title": "closed", "state": "closed", "end": "2026-11-01", "days_left": -29, "closable": True, "schedule": False},
        {"source": "a.json", "item_id": "2", "title": "schedule", "state": "closed", "end": "2026-11-01", "days_left": -29, "closable": False, "schedule": True},
        {"source": "a.json", "item_id": "3", "title": "soon", "state": "expiring", "end": "2026-12-02", "days_left": 2, "closable": True, "schedule": False},
    ]
    urls = [{"url": "https://dead.example/", "host": "dead.example", "source": "x.json", "verdict": "dead", "http": 404, "final": None, "error": "HTTP 404", "ms": 10}]
    queue, notices = build_queue(config, urls, deadlines, [], [], today)
    kinds = [item["kind"] for item in queue]
    if kinds[0] != "dead_link":
        failures.append("큐: 죽은 링크가 P0 로 맨 앞에 오지 않는다 — " + ", ".join(kinds))
    if "deadline_closed" not in kinds or "deadline_expiring" not in kinds:
        failures.append("큐: 마감·임박이 들어가지 않았다 — " + ", ".join(kinds))
    if any(item["target"].endswith("#2") for item in queue):
        failures.append("큐: 시험일정 기록(기록 보존)이 수리 큐에 들어갔다")

    # 정책 알림 — 해 말 알림·살아 있는 수집은 큐가 아니라 「확인함」으로 간다
    policy_config = {**config, "queue_policy": {"notice_kinds": {"year_expiring": "해 말 알림(시험)"}}}
    expiring_years = [{"source": "y.json", "label": "Y", "field": "year", "year": 2026, "state": "expiring", "note": ""}]
    policy_queue, policy_notices = build_queue(policy_config, [], [], expiring_years, [], today)
    if policy_queue:
        failures.append("정책 알림: year_expiring 이 큐에 남았다")
    if [item["kind"] for item in policy_notices] != ["year_expiring"] or policy_notices[0].get("reason") != "해 말 알림(시험)":
        failures.append("정책 알림: year_expiring 이 이유와 함께 notices 로 가지 않았다")

    # 수집이 살아 있는 feed 는 큐가 아니라 알림 — 멈춘 feed 만 강제로 큐에 올린다
    feed_config = {"queue_policy": {"notice_kinds": {"deadline_feed": "자동 갱신 수집(시험)"}, "deadline_feed_max_age_days": 3}}
    feed_rows = [{"source": "no/such/feed.json", "item_id": "1", "title": "x", "state": "closed", "end": "2026-11-01", "days_left": -29, "closable": True, "auto_refresh": True, "schedule": False}]
    feed_queue, feed_notices = build_queue(feed_config, [], feed_rows, [], [], today)
    if [item["kind"] for item in feed_queue] != ["deadline_feed"] or feed_notices:
        failures.append("feed: 기준일을 읽을 수 없으면 큐에 남겨야 한다")

    # 리포트·큐 정합 — 요약 숫자가 실제 목록 길이와 같아야 한다
    report = build_report(config, today, "live", urls, deadlines, [], [], 3, datetime(2026, 11, 30, 7, 0, tzinfo=KST))
    summary = report["summary"]
    expect("요약 URL", summary["urls_total"], len(report["urls"]))
    expect("요약 큐", summary["queue_items"], len(report["queue"]))
    expect("요약 마감", summary["deadlines_scanned"], 2)
    expect("죽음 수", summary["urls_dead"], 1)

    # 체인만 불완전한 곳(TLS체인)은 «조치 없음» — 수리 큐에 올리지 않고 수만 센다.
    chain_rows = [{"url": "https://chain.example/", "host": "chain.example", "source": "x.json",
                   "verdict": "tls_chain", "http": 200, "final": None,
                   "error": "TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)", "ms": 10}]
    chain_report = build_report(config, today, "live", chain_rows, [], [], [], 1, datetime(2026, 11, 30, 7, 0, tzinfo=KST))
    expect("TLS체인 수", chain_report["summary"]["urls_tls_chain"], 1)
    expect("TLS체인은 큐에 안 올림", chain_report["summary"]["queue_items"], 0)

    # 점검·일시중단 안내 페이지(HTTP 200) — 짧은 정적 안내만 잡고 정상 페이지·기사 본문은 놓친다
    notice_html = ("<html><head><title>국가직무능력표준 서비스 안내</title></head><body>"
                   "<h1>국가직무능력표준 서비스 일시 중단 안내</h1>"
                   "<p>서비스 품질 향상을 위해 시스템 점검을 진행하고 있습니다.</p></body></html>").encode("utf-8")
    normal_html = ("<html><head><title>정부24</title></head><body>" + "<p>메뉴</p>" * 20 + "</body></html>").encode("utf-8")
    article_html = ("<html><head><title>서비스 일시 중단 안내</title></head><body><article>"
                    + "기사 본문 " * 200 + "</article></body></html>").encode("utf-8")
    expect("점검 안내 페이지", detect_maintenance_page(notice_html, "text/html; charset=utf-8"), "일시 중단")
    expect("정상 페이지는 점검 아님", detect_maintenance_page(normal_html, "text/html"), None)
    expect("기사 본문은 점검 아님", detect_maintenance_page(article_html, "text/html"), None)
    notice_row = {"url": "https://ncs.example/", "host": "ncs.example", "source": "x.json",
                  "verdict": "ok", "http": 200, "final": None, "error": None, "ms": 5}
    mark_maintenance(notice_row, notice_html, "text/html; charset=utf-8")
    expect("점검 안내 → maintenance", notice_row["verdict"], "maintenance")
    notice_queue, _ = build_queue(config, [notice_row], [], [], [], today)
    expect("점검 안내는 수리 큐로", [item["kind"] for item in notice_queue], ["link_error"])
    notice_report = build_report(config, today, "live", [notice_row], [], [], [], 1, datetime(2026, 11, 30, 7, 0, tzinfo=KST))
    expect("점검안내 수", notice_report["summary"]["urls_maintenance"], 1)
    expect("점검안내는 정상으로 안 셈", notice_report["summary"]["urls_ok"], 0)

    if failures:
        print("✗ 자가 면역 자기시험 실패")
        for line in failures:
            print("   - " + line)
        return 2
    print("✓ 자가 면역 자기시험 통과 — 판정 19 · 날짜 6 · 마감 4 · 큐 6 · 점검안내 7")
    return 0


# ---------------------------------------------------------------- ⑧ 실행
def run(args):
    config = load_json(CONFIG_PATH)
    if not isinstance(config, dict):
        print(f"✗ 설정을 읽지 못했다: {CONFIG_PATH}", file=sys.stderr)
        return 1
    if config.get("schema") != SCHEMA_CONFIG:
        print(f"✗ 설정 schema 가 다르다: {config.get('schema')!r}", file=sys.stderr)
        return 1

    now = datetime.now(KST)
    today = date.fromisoformat(args.today) if args.today else now.date()

    if args.recheck:
        cached = load_json(CACHE_PATH, {}) or {}
        rows = [row for row in cached.get("results", []) if isinstance(row, dict) and row.get("verdict") in ("error", "timeout")]
        rows = rows[args.offset:]
        if args.limit:
            rows = rows[: args.limit]
        slow = json.loads(json.dumps(config))
        slow["http"]["timeout_s"] = min(10.0, float(config["http"]["timeout_s"]) * 1.5)
        slow["http"]["workers"] = 3
        slow["http"]["retries"] = 0
        print(f"· 실패·시간 초과 {len(rows)}곳을 천천히 다시 연다 (한 번에 3곳 · {slow['http']['timeout_s']:.0f}초)", flush=True)
        checked = check_urls_live([{"url": row["url"], "host": row["host"], "source": row["source"]} for row in rows], slow)
        merged = {row["url"]: row for row in cached.get("results", []) if isinstance(row, dict)}
        improved = 0
        for row in checked:
            if merged.get(row["url"], {}).get("verdict") in ("error", "timeout") and row["verdict"] not in ("error", "timeout"):
                improved += 1
            merged[row["url"]] = row
        dump_json(CACHE_PATH, {**cached, "checked_at": now.isoformat(timespec="seconds"), "results": [merged[key] for key in sorted(merged)]})
        print(f"· 다시 열기 — 실패·시간 초과 {sum(1 for r in checked if r['verdict'] in ('error','timeout'))}곳 유지 · {improved}곳이 열림으로 바뀜")
        return 0

    entries = collect_urls(config)
    scanned_urls = {entry["url"] for entry in entries}
    if args.offset:
        entries = entries[args.offset:]
    if args.limit:
        entries = entries[: args.limit]

    if args.live:
        print(f"· URL 생존 점검 — {len(entries)}곳 (동시 {config['http']['workers']})", flush=True)
        urls_report = check_urls_live(entries, config)
        previous = load_json(CACHE_PATH, {}) or {}
        merged = {row["url"]: row for row in previous.get("results", []) if isinstance(row, dict)}
        for row in urls_report:
            merged[row["url"]] = row
        dump_json(CACHE_PATH, {
            "schema": SCHEMA_CACHE,
            "checked_at": now.isoformat(timespec="seconds"),
            "timeout_s": config["http"]["timeout_s"],
            "results": [merged[key] for key in sorted(merged)],
        })
    else:
        cached = load_json(CACHE_PATH, {}) or {}
        rows = {row["url"]: row for row in cached.get("results", []) if isinstance(row, dict)}
        urls_report = []
        for entry in entries:
            row = rows.get(entry["url"])
            if row:
                urls_report.append({**row, "source": entry["source"]})
            else:
                urls_report.append({
                    "url": entry["url"], "host": entry["host"], "source": entry["source"],
                    "verdict": "unchecked", "http": None, "final": None,
                    "error": "아직 실제 점검 전", "ms": None,
                })

    deadlines = scan_configured_deadlines(config, today) + scan_keyed_deadlines(config, today)
    years = scan_years(config, today)
    freshness = scan_freshness(config, today)
    fresh = config["freshness"]
    fresh_files = len(list(iter_json_files(fresh["roots"], fresh.get("exclude_dirs", []))))
    keyed_files = len(list(iter_json_files(config.get("deadline_root", []), ["archive"])))
    files_scanned = (len({row["source"] for row in urls_report})
                     + len({source["path"] for source in config["deadline_sources"]})
                     + len({source["path"] for source in config["year_sources"]})
                     + fresh_files + keyed_files)

    partial = bool(args.limit or args.offset) and not args.emit
    cache_checked = (load_json(CACHE_PATH, {}) or {}).get("checked_at", "")
    live_today = bool(cache_checked) and str(cache_checked)[:10] == today.isoformat()
    report = build_report(config, today, "live" if (args.live or live_today) else "static", urls_report, deadlines, years, freshness, files_scanned, now)
    report["url_checked_at"] = cache_checked or None
    report["summary"]["url_checked_at"] = cache_checked or None

    summary = report["summary"]
    print(
        f"· 파일 {summary['files_scanned']} · URL {summary['urls_total']} "
        f"(정상 {summary['urls_ok']} · 넘김 {summary['urls_moved']} · 차단 {summary['urls_blocked']}+{summary['urls_blocked_allowlisted']} · 봇차단(열림) {summary['urls_blocked_browser']} · TLS체인 {summary['urls_tls_chain']} · "
        f"죽음 {summary['urls_dead']} · 실패 {summary['urls_error']} · 점검안내 {summary.get('urls_maintenance', 0)} · 느림 {summary['urls_timeout']} · 미확인 {summary['urls_unverified']})"
        f" · 마감 {summary['deadlines_scanned']}(열림 {summary['deadlines_open']} · 임박 {summary['deadlines_expiring']} · 마감 {summary['deadlines_closed']})"
        f" · 기준연도 {summary['years_scanned']}(노후 {summary['years_stale']})"
        f" · 큐 {summary['queue_items']}(P0 {summary['queue_p0']} · P1 {summary['queue_p1']} · P2 {summary['queue_p2']} · P3 {summary['queue_p3']} · P4 {summary['queue_p4']})"
    )

    if args.dry or partial:
        if args.summary_file and not partial:
            write_summary(args.summary_file, report)
        if partial:
            print("· 조각 점검 — 캐시만 갱신했다(리포트는 전체를 점검한 뒤에 만든다)")
        return 0

    dump_json(REPORT_PATH, report)
    with open(os.path.join(ROOT, QUEUE_PATH), "w", encoding="utf-8") as fh:
        fh.write(queue_markdown(report, config) + "\n")
    print(f"· 리포트 {REPORT_PATH} · 큐 {QUEUE_PATH}")

    if args.summary_file:
        write_summary(args.summary_file, report)

    if args.apply:
        state = apply_state(report, today, now, scanned_urls)
        update_todo(report)
        print(f"· 상태 장부 {STATE_PATH} — 죽은·막힌 링크 {len(state['links'])} · 마감 표시 {len(state['closed'])} · TODO 요약 줄 갱신")
    return 0


def write_summary(path, report):
    """GitHub Actions Job Summary — 숫자와 급한 줄만."""
    summary = report["summary"]
    lines = [
        "## 🛡️ 자가 면역 점검",
        "",
        f"- 모드 **{summary['mode']}** · 점검 {report['generated_at']} · 파일 {summary['files_scanned']}개",
        f"- URL **{summary['urls_total']}**곳 — 정상 {summary['urls_ok']} · 넘김 {summary['urls_moved']} · "
        f"**죽음 {summary['urls_dead']}** · 실패 {summary['urls_error']} · 점검안내 {summary.get('urls_maintenance', 0)} · 느림 {summary['urls_timeout']} · 차단 {summary['urls_blocked']} · TLS체인 {summary['urls_tls_chain']}",
        f"- 마감 **{summary['deadlines_scanned']}**건 — 열림 {summary['deadlines_open']} · 임박 {summary['deadlines_expiring']} · 마감 {summary['deadlines_closed']}",
        f"- 기준연도 {summary['years_scanned']}곳(노후 {summary['years_stale']}) · 기준일 지난 자료 {summary['freshness_scanned']}곳(365일 초과 {summary['freshness_stale']} · 120일 초과 {summary['freshness_warn']})",
        "",
        f"### 수리 큐 **{summary['queue_items']}건** — P0 {summary['queue_p0']} · P1 {summary['queue_p1']} · P2 {summary['queue_p2']} · P3 {summary['queue_p3']} · P4 {summary['queue_p4']}",
        "",
        "`ops/immune/queue.md` · `ops/immune/report.json`",
        "",
    ]
    urgent = [item for item in report["queue"] if PRIORITY.get(item["kind"], 9) <= 1][:12]
    for item in urgent:
        lines.append(f"- `{item['target']}` — {item['evidence']}")
    with open(path, "a", encoding="utf-8") as fh:
        fh.write("\n".join(lines) + "\n")


def main():
    parser = argparse.ArgumentParser(description="자료실 자가 면역 점검(죽은 링크·마감·노후)")
    parser.add_argument("--live", action="store_true", help="실제 URL 생존 점검(네트워크). 없으면 저장된 점검 결과를 쓴다")
    parser.add_argument("--apply", action="store_true", help="상태 장부(state.json)·ops/TODO.md 요약 줄 갱신")
    parser.add_argument("--dry", action="store_true", help="파일을 쓰지 않고 요약만 출력")
    parser.add_argument("--limit", type=int, default=0, help="URL 점검을 앞에서 N곳만(조각 실행·시험용)")
    parser.add_argument("--offset", type=int, default=0, help="URL 점검을 N번째부터(조각 실행용)")
    parser.add_argument("--emit", action="store_true", help="조각 실행에서도 리포트를 쓴다(전체를 점검했을 때)")
    parser.add_argument("--today", help="오늘로 삼을 날짜 YYYY-MM-DD(시험·재현용)")
    parser.add_argument("--recheck", action="store_true", help="캐시의 실패·시간 초과 주소를 천천히 다시 연다")
    parser.add_argument("--summary-file", help="GitHub Actions Job Summary 파일 경로")
    parser.add_argument("--self-test", action="store_true", help="판정 규칙 자기시험(네트워크 0)")
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    try:
        return run(args)
    except KeyboardInterrupt:
        return 1


if __name__ == "__main__":
    sys.exit(main())
