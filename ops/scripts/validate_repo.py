#!/usr/bin/env python3
"""자료실 통합 검증 — CI 게이트의 정적 검사 (1순위 · 2순위)

  python3 ops/scripts/validate_repo.py                    # 전체 검사
  python3 ops/scripts/validate_repo.py --only json,js     # 일부만
  python3 ops/scripts/validate_repo.py --pr-json pr.json  # PR 역할 가드레일 포함
  python3 ops/scripts/validate_repo.py --summary-file "$GITHUB_STEP_SUMMARY"

검사 항목
  json     — briefing/·emerging/ 의 모든 .json 파싱·중복 키·스키마 필수 필드·참조 무결성
             + 대문 상담 프리셋(assets/presets.js)이 섹터 장부(assets/tools.js)와 맞는지
  license  — 저작권 Track A/B 교차 가드레일 (PRESS·KOGL-NONE·FACTS-ONLY·공공누리 2~4유형·미확인 라이선스가 Track A면 실패)
  js       — 저장소에 든 .js 전부 `node --check` 문법 검사
  css      — .css 파일과 .html 안 <style>의 중괄호 짝·고아 닫는 괄호·일찍 닫힌 블록 검사
  shell    — 모든 지면이 공통 셸(core.js·prefs.js·[data-jc-prefs]·marker.js)을 빠짐없이 실었는지 (제5조 5-8)
  motion   — 전환·애니메이션이 레이아웃 속성(width·height·top·left·max-height 등)을 움직이지 않는지 (제5조 5-3)
  anchor   — margin-left:auto 같은 자동 정렬을 뒤쪽 margin 단축 선언이 0으로 덮어쓰지 않는지 (제5조 5-7)
  text     — 화면 문구의 맞춤법·이웃한 중복 어구 (원문 자리·고유명사는 ops/text-lint-allow.tsv로 뺀다)
  count    — 대문의 「N가지 자료」가 섹터 장부(JC_TOOLS) 길이와 맞는지, 손으로 적은 수가 남았는지
  dates    — 법령 데이터의 시행일(efYd)이 잘못된 모양이거나 오늘(KST)보다 뒤(미시행 개정본)인지
  legal    — 공용 법정 수치(최저임금·구직급여 상한·4대보험 요율)의 단일 원천(data/legal-constants.json)과
             생성 사본(assets/legal-constants.js)·섹터의 참조·화면에 박힌 금액이 모두 같은지
  answercheck — 비서 답 검사기(AUP-5) — 규칙 생성물이 원천과 같은지·서버 사본 동기·시험 문항·지면 글 오탐 0
  qtype    — 비서 질문 유형 판정기(AUP-6) — 서버 사본 동기·시험 문장·성적표 정답표 정확도·prompt.ts 배선
  router   — 앞단 라우터·결정론적 계산 툴(2026-11-30) — 서버 사본 동기·값 사본 원천 동기·시험 30문·계산 값이 법정 수치와 같은지·index.ts 배선
  gaup     — G-AUP 판정기(관문) — 자기시험·성적표 러너와의 칸 계약
  graph    — 제도·법령 지식 그래프 — 저장본=원천(--check)·복합 질문 회귀 케이스
  ildari   — 위트 섹터 «desk 명찰» ↔ 일다리 파트판(desk/data/board.json) — sync_ildari.py --check
  preload  — 섹터 연관 지도(data/sector-affinity.json) — 저장본=원천·점수/이동 기록/선로딩 가드레일 시험·core.js 배선
  ftn4     — FTN-4 맞대기 — Kaggle 노트북=생성기 · 비교기 자기시험 · 결과 보고서가 성적표 러너의 칸을 지녔는지
  role     — PR 제목/라벨 기반 역할 분리 가드레일 ([data-only] PR이 화면 코드를 건드리면 실패)
  expose   — 내부 운영·설계 문서가 배포본에서 열리지 않는지(functions/_middleware.js·_routes.json). js와 함께 돈다

  text·count·dates·legal·answercheck·qtype·router·graph·preload·ftn4 는 --only 에 넣지 않아도 json과 함께 돈다(CI 워크플로를 고치지 않아도 되게).
  shell·motion·anchor·expose는 js와 함께 돈다(같은 이유). 예외는 ops/css-allow.tsv에 한 줄씩 남긴다.

종료 코드 0 = 통과, 1 = 실패. 실패 항목은 전부 모아서 한 번에 보여 준다(첫 오류에서 멈추지 않는다).
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from urllib.parse import unquote

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA_DIRS = ("briefing/data", "emerging/data", "outlook/data", "thermometer/data", "translator/data", "trait-flip/data")
KST = timezone(timedelta(hours=9))

# 재가공이 허락되지 않는 라이선스 — 이 라이선스를 단 자료는 절대 Track A가 될 수 없다.
# 공공누리 제2~4유형(상업적 이용 금지·변경 금지·제2+3유형)은 CONSTITUTION.md 제1조 1-1에 따라 Track B다.
RESTRICTED_LICENSE_TYPES = {"PRESS", "KOGL-NONE", "FACTS-ONLY", "KOGL-2", "KOGL-3", "KOGL-4"}
UNKNOWN_LICENSE_TYPES = {"", "UNKNOWN", "UNVERIFIED", "NONE", "N/A", "NULL"}
ALLOWED_TRACKS = {"A", "B"}

CODE_EXT = (".html", ".css", ".js", ".mjs", ".ts", ".tsx", ".jsx")
DATA_MARKERS = ("/data/", "data/")

problems = []   # (검사, 메시지)
notes = []      # 참고(실패 아님)


def fail(check, msg):
    problems.append((check, msg))


def note(msg):
    notes.append(msg)


# ---------------------------------------------------------------- 파일 도우미
def rel(path):
    return os.path.relpath(path, ROOT).replace(os.sep, "/")


def iter_json(directory):
    base = os.path.join(ROOT, directory)
    for dirpath, _dirnames, filenames in os.walk(base):
        for name in sorted(filenames):
            if name.endswith(".json"):
                yield os.path.join(dirpath, name)


class DuplicateKey(Exception):
    pass


def _no_duplicates(pairs):
    seen = set()
    out = {}
    for key, value in pairs:
        if key in seen:
            raise DuplicateKey(key)
        seen.add(key)
        out[key] = value
    return out


def load_json(path):
    """UTF-8(BOM 허용)·중복 키 금지로 읽는다. 실패하면 (None, 이유)."""
    try:
        with open(path, "rb") as fh:
            raw = fh.read()
    except OSError as exc:
        return None, f"읽기 실패: {exc}"
    if raw.startswith(b"\xef\xbb\xbf"):
        return None, "UTF-8 BOM이 붙어 있다(BOM 없이 저장해야 한다)"
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        return None, f"UTF-8이 아니다: {exc}"
    try:
        return json.loads(text, object_pairs_hook=_no_duplicates), None
    except DuplicateKey as exc:
        return None, f"같은 키가 두 번 나온다: {exc}"
    except json.JSONDecodeError as exc:
        return None, f"JSON 구문 오류 {exc.lineno}행 {exc.colno}열: {exc.msg}"


def walk(node, path=""):
    """모든 객체를 (경로, 객체)로 훑는다. 배열은 /[]로 표시."""
    if isinstance(node, dict):
        yield path, node
        for key, value in node.items():
            yield from walk(value, f"{path}/{key}")
    elif isinstance(node, list):
        for value in node:
            yield from walk(value, f"{path}/[]")


def is_iso_datetime(value):
    if not isinstance(value, str):
        return False
    try:
        datetime.fromisoformat(value)
        return True
    except ValueError:
        return False


def is_date(value):
    return isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) is not None


# ---------------------------------------------------------------- 1) JSON·스키마
def build_id_index(document):
    """source_id/id → 그 객체(라이선스를 들고 있는 출처) 색인."""
    index = {}
    for _path, node in walk(document):
        key = node.get("source_id") or node.get("id")
        if isinstance(key, str) and ("license" in node or "source" in node):
            index.setdefault(key, node)
    return index


def resolve_license(node, index):
    """객체에 붙은 라이선스: 인라인 → source.license → source_id가 가리키는 출처 순."""
    lic = node.get("license")
    if isinstance(lic, dict):
        return lic
    src = node.get("source")
    if isinstance(src, dict) and isinstance(src.get("license"), dict):
        return src["license"]
    ref = node.get("source_id") or node.get("id")
    target = index.get(ref) if isinstance(ref, str) else None
    if isinstance(target, dict):
        if isinstance(target.get("license"), dict):
            return target["license"]
        inner = target.get("source")
        if isinstance(inner, dict) and isinstance(inner.get("license"), dict):
            return inner["license"]
    return None


def check_briefing(document, path):
    """briefing.json — 08번 지면의 계약(briefing/data/SCHEMA.md v1.3)."""
    label = rel(path)
    required = ["schema_version", "updated_at", "edition", "headline_metrics",
                "cards", "radar", "sources", "archive_dates", "copyright_policy", "disclaimer"]
    for key in required:
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    if not re.fullmatch(r"\d+\.\d+\.\d+", str(document.get("schema_version", ""))):
        fail("json", f"{label}: schema_version이 'MAJOR.MINOR.PATCH' 형식이 아니다")
    for key in ("updated_at",):
        if not is_iso_datetime(document.get(key)):
            fail("json", f"{label}: {key}가 ISO 8601 시각이 아니다")

    edition = document.get("edition") or {}
    if not is_date(edition.get("date")):
        fail("json", f"{label}: edition.date가 YYYY-MM-DD가 아니다")

    metrics = document.get("headline_metrics")
    if not isinstance(metrics, list) or not 0 <= len(metrics) <= 4:
        fail("json", f"{label}: headline_metrics는 4개 이하여야 한다(지금 {len(metrics) if isinstance(metrics, list) else '없음'})")

    cards = document.get("cards")
    if not isinstance(cards, list) or not 1 <= len(cards) <= 19:
        fail("json", f"{label}: cards는 1~19개여야 한다(지금 {len(cards) if isinstance(cards, list) else '없음'})")
        cards = cards if isinstance(cards, list) else []
    orders = []
    for card in cards:
        cid = card.get("id", "?")
        for key in ("id", "order", "track", "title", "three_step", "source"):
            if key not in card:
                fail("json", f"{label}: 카드 {cid}에 필수 키 '{key}'가 없다")
        step = card.get("three_step") or {}
        for key in ("what", "evidence", "implication"):
            if not str(step.get(key) or "").strip():
                fail("json", f"{label}: 카드 {cid}의 three_step.{key}가 비어 있다")
        if isinstance(card.get("order"), int):
            orders.append(card["order"])
    if orders and orders != list(range(1, len(orders) + 1)):
        fail("json", f"{label}: 카드 order가 1부터 빠짐없이 이어지지 않는다 {orders}")

    sources = document.get("sources")
    if not isinstance(sources, list) or not sources:
        fail("json", f"{label}: sources가 비어 있다")
        sources = []
    source_ids = set()
    for src in sources:
        sid = src.get("source_id") or src.get("id")
        source_ids.add(sid)
        if not sid:
            fail("json", f"{label}: 출처에 source_id가 없다({str(src.get('source_name'))[:20]})")
        # 화면 엔진(`briefing/app.js`)은 `sources[].id`로만 카드·지표를 잇는다. `source_id`만 적힌
        # 출처는 엔진이 없는 것으로 보고, 그 출처를 쓰는 카드를 통째로 감춘다
        # (2026-11-24 한국판: id 없는 출처 3곳 때문에 8장 중 3장이 화면에서 사라졌다).
        if not src.get("id"):
            fail("json", f"{label}: 출처 {sid}에 id가 없다 — 화면은 sources[].id로 카드를 잇는다(SCHEMA §8)")
        elif sid and src.get("source_id") and src["source_id"] != src["id"]:
            fail("json", f"{label}: 출처 id '{src['id']}'와 source_id '{src['source_id']}'가 다르다")
        if not str(src.get("source_name") or "").strip():
            fail("json", f"{label}: 출처 {sid}에 source_name이 없다")
        url = str(src.get("source_url") or "")
        if not url.startswith("https://"):
            fail("json", f"{label}: 출처 {sid}의 source_url이 https가 아니다({url[:40]})")
        if not isinstance(src.get("license"), dict):
            fail("json", f"{label}: 출처 {sid}에 license가 없다")
    for metric in metrics if isinstance(metrics, list) else []:
        ref = metric.get("source_id")
        if ref and ref not in source_ids:
            fail("json", f"{label}: 지표 {metric.get('id')}의 source_id '{ref}'가 sources에 없다")
    for card in cards if isinstance(cards, list) else []:
        cid = card.get("id", "?")
        ref = (card.get("source") or {}).get("source_id")
        if not ref:
            fail("json", f"{label}: 카드 {cid}의 source.source_id가 없다 — 화면이 이 카드를 그리지 않는다")
        elif ref not in source_ids:
            fail("json", f"{label}: 카드 {cid}의 source_id '{ref}'가 sources[].id에 없다 — 화면이 이 카드를 그리지 않는다")
        cref = (card.get("chart_data") or {}).get("source_id")
        if cref and cref not in source_ids:
            fail("json", f"{label}: 카드 {cid}의 chart_data.source_id '{cref}'가 sources[].id에 없다")
    radar = document.get("radar") if isinstance(document.get("radar"), dict) else {}
    for row in radar.get("rows") if isinstance(radar.get("rows"), list) else []:
        for ref in (row or {}).get("source_ids") or []:
            if ref not in source_ids:
                fail("json", f"{label}: 레이더 {row.get('id')}의 source_ids '{ref}'가 sources[].id에 없다")

    dates = document.get("archive_dates")
    if not isinstance(dates, list) or not dates:
        fail("json", f"{label}: archive_dates가 비어 있다")
    elif not all(is_date(d) for d in dates):
        fail("json", f"{label}: archive_dates에 YYYY-MM-DD가 아닌 값이 있다")
    elif dates != sorted(dates, reverse=True):
        fail("json", f"{label}: archive_dates가 최신순이 아니다")
    elif edition.get("date") and dates[0] != edition["date"]:
        fail("json", f"{label}: archive_dates 첫 값({dates[0]})이 edition.date({edition.get('date')})와 다르다 — 오늘 호가 보관 목록에 없다")


def check_news(document, path):
    label = rel(path)
    for key in ("schema_version", "updated_at", "date", "items", "archive_dates"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    if not is_date(document.get("date")):
        fail("json", f"{label}: date가 YYYY-MM-DD가 아니다")
    items = document.get("items")
    if not isinstance(items, list) or not items:
        fail("json", f"{label}: items가 비어 있다")
        return
    for item in items:
        iid = item.get("id", "?")
        if not str(item.get("id") or "").strip():
            fail("json", f"{label}: 항목에 id가 없다")
        if not str(item.get("title_original") or "").strip():
            fail("json", f"{label}: 항목 {iid}에 title_original(원문 제목)이 없다")
        if str(item.get("track") or "").strip().upper() not in ALLOWED_TRACKS:
            fail("json", f"{label}: 항목 {iid}에 track(A/B)이 없다")
        license_obj = item.get("license") if isinstance(item.get("license"), dict) else None
        if license_obj is None and isinstance(item.get("source"), dict):
            license_obj = item["source"].get("license") if isinstance(item["source"].get("license"), dict) else None
        if license_obj is None:
            fail("json", f"{label}: 항목 {iid}에 license가 없다")
        elif not str(license_obj.get("type") or "").strip():
            fail("json", f"{label}: 항목 {iid}의 license.type이 비어 있다")


def check_chain(document, path):
    label = rel(path)
    for key in ("generated_at", "schema_version", "dates", "themes"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    dates = document.get("dates")
    if not isinstance(dates, list) or not dates:
        fail("json", f"{label}: dates가 비어 있다")
    elif not all(is_date(d) for d in dates):
        fail("json", f"{label}: dates에 YYYY-MM-DD가 아닌 값이 있다")
    themes = document.get("themes")
    if not isinstance(themes, dict) or not themes:
        fail("json", f"{label}: themes가 비어 있다")
    else:
        bad = [k for k, v in themes.items() if not isinstance(v, dict) or not str(v.get("label") or "").strip()
               or not isinstance(v.get("items"), list)]
        if bad:
            fail("json", f"{label}: 테마 {bad[:3]}에 label 또는 items가 없다")


def check_emerging(document, path):
    label = rel(path)
    for key in ("schema_version", "edition", "sectors", "categories", "items", "sources", "updated_at", "archive_dates"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    edition = document.get("edition") or {}
    if not is_date(edition.get("date")):
        fail("json", f"{label}: edition.date가 YYYY-MM-DD가 아니다")
    sectors = document.get("sectors")
    if not isinstance(sectors, list) or not sectors:
        fail("json", f"{label}: sectors가 비어 있다")
    categories = document.get("categories")
    if not isinstance(categories, list) or not categories:
        fail("json", f"{label}: categories가 비어 있다")
    items = document.get("items")
    if not isinstance(items, list) or not items:
        fail("json", f"{label}: items가 비어 있다")
        items = []
    sources = document.get("sources")
    if not isinstance(sources, list) or not sources:
        fail("json", f"{label}: sources가 비어 있다")
        sources = []
    source_ids = set()
    for src in sources:
        sid = src.get("source_id") or src.get("id")
        source_ids.add(sid)
        if not isinstance(src.get("license"), dict):
            fail("json", f"{label}: 출처 {sid}에 license가 없다")
    for item in items:
        ref = item.get("source_id")
        if not ref:
            fail("json", f"{label}: 기사 {item.get('id', '?')}에 source_id가 없다")
        elif ref not in source_ids:
            fail("json", f"{label}: 기사 {item.get('id', '?')}의 source_id '{ref}'가 sources에 없다")
        if not str(item.get("title") or "").strip():
            fail("json", f"{label}: 기사 {item.get('id', '?')}에 title이 없다")
    dates = document.get("archive_dates")
    if not isinstance(dates, list) or not dates:
        fail("json", f"{label}: archive_dates가 비어 있다")
    elif not all(is_date(d) for d in dates):
        fail("json", f"{label}: archive_dates에 YYYY-MM-DD가 아닌 값이 있다")


OUTLOOK_DRIVERS = ["d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9"]


def check_outlook(document, path):
    """outlook.json — 일자리 전망의 계약(outlook/data/SCHEMA.md v1.0.0). 아홉 동인, 하루 한 동인 한 편."""
    label = rel(path)
    for key in ("schema_version", "edition", "drivers", "items", "sources", "updated_at", "archive_dates", "archive_index"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    edition = document.get("edition") or {}
    if not is_date(edition.get("date")):
        fail("json", f"{label}: edition.date가 YYYY-MM-DD가 아니다")
    if [d.get("id") for d in document.get("drivers") or []] != OUTLOOK_DRIVERS:
        fail("json", f"{label}: drivers가 아홉 동인(d1~d9) 순서와 다르다")
    sources = document.get("sources") or []
    source_ids = {s.get("id") for s in sources}
    for src in sources:
        if not isinstance(src.get("license"), dict):
            fail("json", f"{label}: 출처 {src.get('id')}에 license가 없다")
        if not str(src.get("url") or "").startswith("https://"):
            fail("json", f"{label}: 출처 {src.get('id')}의 url이 https가 아니다")
        if not is_date(src.get("published")):
            fail("json", f"{label}: 출처 {src.get('id')}의 published가 YYYY-MM-DD가 아니다")
    items = document.get("items") or []
    if not 1 <= len(items) <= 9:
        fail("json", f"{label}: 칼럼은 1~9편이어야 한다({len(items)}편)")
    seen = set()
    for item in items:
        iid = item.get("id", "?")
        drv = item.get("driver")
        if drv not in OUTLOOK_DRIVERS:
            fail("json", f"{label}: 칼럼 {iid}의 driver '{drv}'가 아홉 동인이 아니다")
        elif drv in seen:
            fail("json", f"{label}: 동인 {drv}에 칼럼이 두 편 이상이다(하루 한 편)")
        seen.add(drv)
        for key in ("title", "subtitle"):
            if not str(item.get(key) or "").strip():
                fail("json", f"{label}: 칼럼 {iid}에 {key}가 없다")
        if not isinstance(item.get("body"), list) or not item.get("body"):
            fail("json", f"{label}: 칼럼 {iid}의 body가 비어 있다")
        refs = item.get("source_ids") or []
        if not refs:
            fail("json", f"{label}: 칼럼 {iid}에 source_ids가 없다")
        for ref in refs:
            if ref not in source_ids:
                fail("json", f"{label}: 칼럼 {iid}의 출처 '{ref}'가 sources에 없다")
        fig = item.get("figure")
        if fig:
            if len(fig.get("labels") or []) != len(fig.get("values") or []):
                fail("json", f"{label}: 칼럼 {iid}의 figure labels·values 길이가 다르다")
            if fig.get("source_id") not in source_ids:
                fail("json", f"{label}: 칼럼 {iid}의 figure 출처가 sources에 없다")
    empty = set(edition.get("empty_drivers") or [])
    if empty & seen:
        fail("json", f"{label}: empty_drivers에 칼럼이 있는 동인이 들어 있다")
    dates = document.get("archive_dates") or []
    if not all(is_date(d) for d in dates):
        fail("json", f"{label}: archive_dates에 YYYY-MM-DD가 아닌 값이 있다")
    if [d.get("date") for d in document.get("archive_index") or []] != dates:
        fail("json", f"{label}: archive_index 날짜가 archive_dates와 다르다")
    for d in dates:
        if not os.path.exists(os.path.join(os.path.dirname(path), "archive", d + ".json")):
            fail("json", f"{label}: archive/{d}.json이 없다")
    note(f"일자리 전망 — 지면 {len(dates)}일 · 오늘 칼럼 {len(items)}편 · 출처 {len(sources)}곳")


def check_thermometer(document, path):
    """thermometer.json — 32번 산업 온도계의 계약(thermometer/data/SCHEMA.md v1.0.0)."""
    label = rel(path)
    for key in ("schema_version", "generated_at", "industry_count", "method",
                "classifications", "feel_groups", "sources", "industries"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    industries = document.get("industries")
    if not isinstance(industries, list) or not industries:
        fail("json", f"{label}: industries가 비어 있다")
        industries = []
    elif document.get("industry_count") != len(industries):
        fail("json", f"{label}: industry_count({document.get('industry_count')})가 실제 산업 수({len(industries)})와 다르다")
    sources = document.get("sources")
    source_ids = set()
    if not isinstance(sources, list) or not sources:
        fail("json", f"{label}: sources가 비어 있다")
        sources = []
    for src in sources:
        sid = src.get("source_id")
        source_ids.add(sid)
        if not str(src.get("name") or "").strip():
            fail("json", f"{label}: 출처 {sid}에 name이 없다")
        if not str(src.get("url") or "").startswith("https://"):
            fail("json", f"{label}: 출처 {sid}의 url이 https가 아니다")
        if not isinstance(src.get("license"), dict):
            fail("json", f"{label}: 출처 {sid}에 license가 없다")
    for industry in industries:
        iid = industry.get("id", "?")
        for key in ("id", "name", "ksic", "feel", "size", "domestic", "global"):
            if key not in industry:
                fail("json", f"{label}: 산업 {iid}에 '{key}'가 없다")
        for side in ("domestic", "global"):
            block = industry.get(side) or {}
            if not isinstance(block, dict) or "axes" not in block:
                fail("json", f"{label}: {iid}.{side}에 axes가 없다")
                continue
            if not block.get("axes"):
                fail("json", f"{label}: {iid}.{side}.axes가 비어 있다")
            temp = block.get("temperature")
            if temp is not None and not (-20 <= temp <= 40):
                fail("json", f"{label}: {iid}.{side} 온도 {temp}가 -20~40℃ 밖이다")
            for axis, info in (block.get("axes") or {}).items():
                for item in (info or {}).get("items") or []:
                    if item.get("source_id") not in source_ids:
                        fail("json", f"{label}: {iid}.{side}.{axis}의 출처 '{item.get('source_id')}'가 sources에 없다")
                    if not str(item.get("period") or "").strip():
                        fail("json", f"{label}: {iid}.{side}.{axis} '{item.get('label')}'에 기준시점(period)이 없다")
        for item in industry.get("info") or []:
            if item.get("source_id") not in source_ids:
                fail("json", f"{label}: {iid}.info의 출처 '{item.get('source_id')}'가 sources에 없다")
    note(f"산업 온도계 {len(industries)}개 산업 · 출처 {len(sources)}곳")


def check_terms(document, path):
    """terms.json — 19번 내담자 언어 번역기의 계약(translator/data/SCHEMA.md v1.0.0).

    용어 한 건이 화면 한 장이므로, 필수 칸·길이·연계 섹터 id를 배포 전에 본다.
    특히 links[].to 가 섹터 장부에 없으면 그 칩이 조용히 죽으므로 여기서 잡는다.
    """
    label = rel(path)
    for key in ("schema_version", "dataset", "updated_at", "notice", "categories", "sources", "terms"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    if not re.fullmatch(r"\d+\.\d+\.\d+", str(document.get("schema_version", ""))):
        fail("json", f"{label}: schema_version이 'MAJOR.MINOR.PATCH' 형식이 아니다")
    if not is_date(document.get("updated_at")):
        fail("json", f"{label}: updated_at이 YYYY-MM-DD가 아니다")

    categories = document.get("categories")
    cat_ids = set()
    if not isinstance(categories, list) or not categories:
        fail("json", f"{label}: categories가 비어 있다")
        categories = []
    for cat in categories:
        for key in ("id", "name", "short", "desc"):
            if not str(cat.get(key) or "").strip():
                fail("json", f"{label}: 분야 '{cat.get('id', '?')}'에 {key}가 없다")
        cat_ids.add(cat.get("id"))

    # 상위 묶음(grp) — 분야마다 하위 카테고리를 두어 직업군·현장·계열로 좁혀 본다.
    groups = document.get("groups")
    group_cat = {}
    if not isinstance(groups, list) or not groups:
        fail("json", f"{label}: groups가 비어 있다")
        groups = []
    for grp in groups:
        gid = grp.get("id")
        if not str(gid or "").strip():
            fail("json", f"{label}: 묶음에 id가 없다")
            continue
        if gid in group_cat:
            fail("json", f"{label}: 묶음 id가 중복된다: {gid}")
        for key in ("cat", "name", "short"):
            if not str(grp.get(key) or "").strip():
                fail("json", f"{label}: 묶음 '{gid}'에 {key}가 없다")
        if grp.get("cat") not in cat_ids:
            fail("json", f"{label}: 묶음 '{gid}'의 분야 '{grp.get('cat')}'가 categories에 없다")
        group_cat[gid] = grp.get("cat")

    notice = document.get("banNotice")
    if not isinstance(notice, dict) or not notice.get("forbid") or not notice.get("care"):
        fail("json", f"{label}: banNotice에 forbid·care 안내문이 있어야 한다")

    sources = document.get("sources")
    source_ids = set()
    if not isinstance(sources, list) or not sources:
        fail("json", f"{label}: sources가 비어 있다")
        sources = []
    for src in sources:
        sid = src.get("id")
        source_ids.add(sid)
        if not str(src.get("name") or "").strip():
            fail("json", f"{label}: 출처 {sid}에 name이 없다")
        if not str(src.get("url") or "").startswith("https://"):
            fail("json", f"{label}: 출처 {sid}의 url이 https가 아니다")

    tools_path = os.path.join(ROOT, "assets", "tools.js")
    sector_ids = set(re.findall(r"\{id:'([^']+)'", open(tools_path, encoding="utf-8").read()))

    terms = document.get("terms")
    if not isinstance(terms, list) or not terms:
        fail("json", f"{label}: terms가 비어 있다")
        return
    seen = set()
    counts = {}
    for term in terms:
        tid = term.get("id", "?")
        for key in ("id", "term", "full", "ko", "cat", "easy", "ctx"):
            if not str(term.get(key) or "").strip():
                fail("json", f"{label}: 용어 {tid}에 '{key}'가 없다")
        if tid in seen:
            fail("json", f"{label}: 용어 id가 중복된다: {tid}")
        seen.add(tid)
        if term.get("cat") not in cat_ids:
            fail("json", f"{label}: 용어 {tid}의 분야 '{term.get('cat')}'가 categories에 없다")
        grp = term.get("grp")
        if grp not in group_cat:
            fail("json", f"{label}: 용어 {tid}의 묶음 '{grp}'가 groups에 없다")
        elif group_cat.get(grp) != term.get("cat"):
            fail("json", f"{label}: 용어 {tid}의 묶음 '{grp}'가 분야 '{term.get('cat')}'와 다르다")
        ban = term.get("ban")
        if ban is not None and ban not in ("forbid", "care"):
            fail("json", f"{label}: 용어 {tid}의 ban은 forbid·care여야 한다")
        if ban:
            swap = term.get("swap")
            if not isinstance(swap, list) or not (1 <= len(swap) <= 3):
                fail("json", f"{label}: 용어 {tid}에 상담사가 대신 쓸 중립 표현(swap) 1~3개가 없다")
            if not str(term.get("say") or "").strip():
                fail("json", f"{label}: 용어 {tid}에 대응 문장(say)이 없다")
        counts[term.get("cat")] = counts.get(term.get("cat"), 0) + 1
        if len(str(term.get("easy") or "")) > 90:
            fail("json", f"{label}: 용어 {tid}의 easy가 90자를 넘는다({len(str(term.get('easy')))}자)")
        if len(str(term.get("ctx") or "")) > 130:
            fail("json", f"{label}: 용어 {tid}의 ctx가 130자를 넘는다({len(str(term.get('ctx')))}자)")
        qs = term.get("qs")
        if not isinstance(qs, list) or not (1 <= len(qs) <= 3):
            fail("json", f"{label}: 용어 {tid}의 질문은 1~3개여야 한다")
        links = term.get("links")
        if not isinstance(links, list) or not (1 <= len(links) <= 3):
            fail("json", f"{label}: 용어 {tid}의 연계는 1~3개여야 한다")
            links = links if isinstance(links, list) else []
        for link in links:
            target = link.get("to")
            if target not in sector_ids:
                fail("json", f"{label}: 용어 {tid}의 연계 '{target}'가 섹터 장부(assets/tools.js)에 없다")
        src = term.get("src")
        if src is not None and src not in source_ids:
            fail("json", f"{label}: 용어 {tid}의 출처 '{src}'가 sources에 없다")
    note(f"내담자 언어 번역기 용어 {len(terms)}개 · 묶음 {len(groups)}개 · 출처 {len(sources)}곳 · "
         + " · ".join(f"{k} {counts.get(k, 0)}" for k in [c.get('id') for c in categories])
         + f" · 금지 표시 {sum(1 for t in terms if t.get('ban'))}개")



def check_trait_flip(document, path):
    """traits.json — 장점 ↔ 단점 뒤집기(trait-flip)의 계약.

    낱말 하나가 출발점이고 결과 카드가 2~5장 펼쳐져야 «1:N»이 성립한다.
    (2026-12-03: 3장을 채우려다 «치료제»가 짝으로 들어가 2장부터 허용한다.) 카드 한 장이 빠지거나
    한쪽으로 몰리면 화면은 그대로 뜨지만 뒤집기 동선이 끊기므로 배포 전에 여기서 센다.
    전환 카드의 문장 칸(논리·예시·주의 / 우려·질문·방어 3단)이 비면 카드가 빈 채로 나간다.
    """
    label = rel(path)
    for key in ("v", "built", "title", "note", "groups", "nodes", "pairs"):
        if key not in document:
            fail("json", f"{label}: 필수 키 '{key}'가 없다")
    groups = [g.get("id") for g in document.get("groups") or []]
    if not groups:
        fail("json", f"{label}: groups가 비어 있다")
    nodes = document.get("nodes") or {}
    if not isinstance(nodes, dict) or not nodes:
        fail("json", f"{label}: nodes가 비어 있다")
        return
    weak, strong, labels = set(), set(), set()
    for nid, node in nodes.items():
        for key in ("id", "side", "g", "label", "brief", "aliases"):
            if key not in (node or {}):
                fail("json", f"{label}: 낱말 {nid}에 '{key}'가 없다")
                continue
        if node.get("id") != nid:
            fail("json", f"{label}: 낱말 {nid}의 id가 열쇠와 다르다({node.get('id')})")
        if node.get("side") not in ("weak", "strong"):
            fail("json", f"{label}: 낱말 {nid}의 side '{node.get('side')}'가 weak·strong이 아니다")
        elif node["side"] == "weak":
            weak.add(nid)
        else:
            strong.add(nid)
        if node.get("g") not in groups:
            fail("json", f"{label}: 낱말 {nid}의 묶음 '{node.get('g')}'가 groups에 없다")
        if not str(node.get("brief") or "").strip():
            fail("json", f"{label}: 낱말 {nid}에 한 줄 설명(brief)이 없다")
        if not (node.get("aliases") or []):
            fail("json", f"{label}: 낱말 {nid}에 비슷한 말(aliases)이 없다 — 자유 입력이 걸리지 않는다")
        name = str(node.get("label") or "")
        if name in labels:
            fail("json", f"{label}: 낱말 이름이 중복된다: {name}")
        labels.add(name)
    if len(weak) < 40 or len(strong) < 40:
        fail("json", f"{label}: 단점 {len(weak)}개·장점 {len(strong)}개 — 한쪽이 40개보다 적다")
    seen, deg = set(), {}
    for i, pair in enumerate(document.get("pairs") or []):
        where = f"{label} pairs[{i}]"
        for key in ("w", "s", "wk", "logic", "ex", "warn", "risk", "q", "guard"):
            if key not in (pair or {}):
                fail("json", f"{where}: '{key}'가 없다")
        w, s = pair.get("w"), pair.get("s")
        if w not in weak or s not in strong:
            fail("json", f"{where}: 짝 {w}·{s}가 단점·장점 낱말이 아니다")
            continue
        if (w, s) in seen:
            fail("json", f"{where}: 같은 짝이 두 번 있다: {w}·{s}")
        seen.add((w, s))
        deg[w] = deg.get(w, 0) + 1
        deg[s] = deg.get(s, 0) + 1
        for key in ("wk", "logic", "ex", "warn", "risk", "q"):
            if not str(pair.get(key) or "").strip():
                fail("json", f"{where} ({w}↔{s}): '{key}'가 비어 있다")
        guard = pair.get("guard") or []
        if not isinstance(guard, list) or len(guard) != 3 or not all(str(x).strip() for x in guard):
            fail("json", f"{where} ({w}↔{s}): 방어 3단(guard)이 세 칸이 아니다")
    stray = [k for k in list(deg) if not (2 <= deg[k] <= 5)]
    if stray:
        fail("json", f"{label}: 전환 카드가 2~5장이 아닌 낱말 {len(stray)}개 — {stray[:6]}")
    lonely = [k for k in list(weak) + list(strong) if deg.get(k, 0) < 2]
    if lonely:
        fail("json", f"{label}: 전환 카드가 모자란 낱말 — {lonely[:6]}")
    note(f"장점↔단점 뒤집기 — 단점 {len(weak)} · 장점 {len(strong)}개 낱말 · 전환 짝 {len(seen)} · 카드 {len(seen) * 2}장")


def run_values_checks():
    """가치 저울(values) — 카드 스물네 장·여섯 축·모티프 스물네 개의 계약.

    수가 어긋나도 화면은 그대로 뜨고 소트·레이더만 조용히 깨진다. 「결과 복사」 같은
    내보내기 장치는 헌법 3-1 · §7 #7이 금하므로 같은 자리에서 센다.
    """
    path = os.path.join(ROOT, "values", "index.html")
    if not os.path.exists(path):
        fail("json", "values/index.html 이 없다 — 장부(tools.js)에는 values가 있다")
        return
    text = open(path, encoding="utf-8").read()
    m = re.search(r"const AXES=\[([^\]]*)\]", text)
    axes = re.findall(r"'([^']+)'", m.group(1) if m else "")
    if len(axes) != 6:
        fail("json", f"values: 가치 축이 {len(axes)}개 — 여섯 개여야 한다")
    m = re.search(r"const CARDS=\[(.*?)\];", text, re.S)
    body = m.group(1) if m else ""
    cards = re.findall(r"\{n:'([^']*)',m:'([^']*)',a:\{([^}]*)\},q:'([^']*)'\}", body)
    if len(cards) != 24:
        fail("json", f"values: 가치 카드가 {len(cards)}장 — 스물네 장이어야 한다")
    names = set()
    for name, mean, axx, q in cards:
        if not name.strip() or not mean.strip() or not q.strip() or not axx.strip():
            fail("json", f"values: 카드 «{name or '?'}» 의 칸(낱말·뜻·축·발문)이 비었다")
        if name in names:
            fail("json", f"values: 카드 낱말이 중복된다 — «{name}»")
        names.add(name)
        for kv in re.findall(r"([가-힣]+):(\d+)", axx):
            if kv[0] not in axes:
                fail("json", f"values: 카드 «{name}» 의 축 «{kv[0]}» 이 여섯 축에 없다")
    m = re.search(r"const MO=\[(.*?)\];", text, re.S)
    motifs = m.group(1).count('", "') + 1 if m and m.group(1).strip() else 0
    if motifs != 24:
        fail("json", f"values: 카드 모티프가 {motifs}개 — 스물네 개여야 한다")
    if "clipboard" in text or 'id="copy"' in text or "id='copy'" in text:
        fail("json", "values: 클립보드 복사 장치가 들어 있다(헌법 3-1 · §7 #7 — 내보내기·복사 금지)")
    for shell in ("../assets/core.js", "../assets/prefs.js", "../assets/marker.js", "data-jc-prefs"):
        if shell not in text:
            fail("json", f"values: 공통 셸 연결 «{shell}» 이 빠졌다")
    note(f"가치 저울 — 카드 {len(cards)} · 축 {len(axes)} · 모티프 {motifs} · 복사 장치 없음")


def run_typetalk_checks():
    """흥미·성격 대화 가이드(typetalk) — 해석 문장 자료의 계약.

    여섯 흥미 유형·열다섯 짝·여덟 성격 극·어울림 표(8×6) 가운데 한 칸이라도 비면
    120 × 16 조합 가운데 일부가 조용히 빈 문장을 낸다. 상표명(MBTI)은 화면 문구에 쓰지 않고
    출처의 상표 안내(meta.trademark)에서만 밝힌다. 통계가 아니라는 표기도 함께 센다.
    """
    path = os.path.join(ROOT, "typetalk", "data", "typetalk.json")
    html = os.path.join(ROOT, "typetalk", "index.html")
    if not os.path.exists(path) or not os.path.exists(html):
        fail("json", "typetalk: index.html 또는 data/typetalk.json 이 없다 — 장부(tools.js)에는 typetalk가 있다")
        return
    d = load_json(path)[0] or {}
    hexs = d.get("hex") or []
    types, pairs, poles, fit = d.get("types") or {}, d.get("pairs") or {}, d.get("poles") or {}, d.get("fit") or {}
    if hexs != ["R", "I", "A", "S", "E", "C"]:
        fail("json", f"typetalk: 육각형 순서가 {hexs} — R I A S E C 여야 한다")
    tkeys = ("name", "key", "obj", "one", "interest", "behavior", "talk", "voice", "like", "dislike", "ask", "topic")
    for k in hexs:
        t = types.get(k) or {}
        for f in tkeys:
            v = t.get(f)
            if not v or (isinstance(v, list) and (len(v) < 2 or not all(str(x).strip() for x in v))):
                fail("json", f"typetalk: 흥미 유형 {k} 의 «{f}» 이 비었거나 두 개 미만이다")
    for i, a in enumerate(hexs):
        for b in hexs[i + 1:]:
            pr = pairs.get(a + b) or {}
            if not pr.get("scene") or not pr.get("ask"):
                fail("json", f"typetalk: 흥미 짝 {a}{b} 의 장면·질문이 비었다")
    if len(pairs) != 15:
        fail("json", f"typetalk: 흥미 짝이 {len(pairs)}개 — 열다섯 개여야 한다")
    pkeys = ("name", "short", "talk", "voice", "like", "dislike", "behavior", "step", "with", "against", "ask_against")
    for p in "EISNTFJP":
        q = poles.get(p) or {}
        for f in pkeys:
            if not str(q.get(f) or "").strip():
                fail("json", f"typetalk: 성격 극 {p} 의 «{f}» 이 비었다")
        for f in ("with", "against"):
            if "{obj" not in str(q.get(f) or ""):
                fail("json", f"typetalk: 성격 극 {p} 의 «{f}» 문장에 흥미 자리({{obj}})가 없다")
        row = fit.get(p) or {}
        if sorted(row) != sorted(hexs) or any(v not in (-1, 0, 1) for v in row.values()):
            fail("json", f"typetalk: 어울림 표 {p} 줄이 여섯 칸(−1·0·1)이 아니다")
    for k in ("ST", "SF", "NF", "NT"):
        if not all(str((d.get("fpairs") or {}).get(k, {}).get(f) or "").strip() for f in ("lens", "interest", "behavior", "like", "dislike", "ask")):
            fail("json", f"typetalk: 기능 짝 {k} 의 칸이 비었다")
    for k in ("EJ", "EP", "IJ", "IP"):
        if not all(str((d.get("apairs") or {}).get(k, {}).get(f) or "").strip() for f in ("rhythm", "behavior", "like", "ask")):
            fail("json", f"typetalk: 태도 짝 {k} 의 칸이 비었다")
    meta = d.get("meta") or {}
    if "통계" not in str(meta.get("nature") or "") or not meta.get("trademark"):
        fail("json", "typetalk: «통계가 아님» 표기(meta.nature)나 상표 안내(meta.trademark)가 빠졌다")
    text = open(html, encoding="utf-8").read()
    body = re.sub(r"<script.*?</script>|<style.*?</style>|<meta[^>]*>", "", text, flags=re.S)
    if re.search(r"MBTI|Myers", body, re.I):
        fail("json", "typetalk: 화면 문구에 상표명(MBTI·Myers-Briggs)이 들어갔다 — 네 축의 이름으로 풀어 쓴다")
    if "통계 아님" not in text:
        fail("json", "typetalk: 화면에 «이론 기반 해석 · 통계 아님» 표기가 없다")
    if "clipboard" in text:
        fail("json", "typetalk: 클립보드 복사 장치가 들어 있다(헌법 3-1 · §7 #7)")
    for shell in ("../assets/core.js", "../assets/prefs.js", "../assets/marker.js", "data-jc-prefs"):
        if shell not in text:
            fail("json", f"typetalk: 공통 셸 연결 «{shell}» 이 빠졌다")
    note(f"흥미·성격 대화 가이드 — 흥미 유형 {len(types)} · 짝 {len(pairs)} · 성격 극 {len(poles)} · 어울림 {len(fit)}×6 · 조합 120×16")


CURRENT_CHECKERS = {
    "briefing/data/briefing.json": check_briefing,
    "briefing/data/news.json": check_news,
    "briefing/data/chain.json": check_chain,
    "emerging/data/emerging.json": check_emerging,
    "outlook/data/outlook.json": check_outlook,
    "thermometer/data/thermometer.json": check_thermometer,
    "translator/data/terms.json": check_terms,
    "trait-flip/data/traits.json": check_trait_flip,
}


def run_json_checks():
    count = 0
    for directory in DATA_DIRS:
        for path in iter_json(directory):
            count += 1
            document, error = load_json(path)
            if error:
                fail("json", f"{rel(path)}: {error}")
                continue
            checker = CURRENT_CHECKERS.get(rel(path))
            if checker:
                checker(document, path)
    note(f"JSON {count}개 파일을 읽었다")


# ---------------------------------------------------------------- 2) 저작권 가드레일
def run_license_checks():
    historical = []
    checked = 0
    for directory in DATA_DIRS:
        for path in iter_json(directory):
            document, error = load_json(path)
            if error:
                continue
            label = rel(path)
            strict = label in CURRENT_CHECKERS   # 오늘 자 데이터는 엄격, 지난 보관본은 명시된 라이선스만 본다
            index = build_id_index(document)
            for node_path, node in walk(document):
                if "track" not in node:
                    continue
                checked += 1
                track = str(node.get("track") or "").strip().upper()
                ident = node.get("id") or node.get("source_id") or str(node.get("title") or "")[:24]
                where = f"{label}{node_path} ({ident})"
                if track not in ALLOWED_TRACKS:
                    fail("license", f"{where}: track '{node.get('track')}'는 A/B가 아니다")
                    continue
                license_obj = resolve_license(node, index)
                if license_obj is None:
                    if strict and track == "A":
                        fail("license", f"{where}: Track A인데 라이선스를 찾을 수 없다 — 출처를 잇거나 Track B로 내려라")
                        flagged += 1
                    continue
                ltype = str(license_obj.get("type") or "").strip().upper()
                if track != "A":
                    continue
                if ltype in RESTRICTED_LICENSE_TYPES or ltype in UNKNOWN_LICENSE_TYPES:
                    # 지난 보관본은 이미 발행된 기록이라 실패로 잡지 않고 건수만 알린다.
                    # 오늘 자 데이터(현재 파일)는 한 건이라도 있으면 실패한다.
                    if strict:
                        fail("license",
                             f"{where}: {ltype or '미확인'} 라이선스를 Track A로 분류했다 — 재가공 불가 자료는 Track B여야 한다")
                    else:
                        historical.append(where)
                    continue
                if strict and license_obj.get("verified") is not True:
                    fail("license", f"{where}: Track A인데 라이선스 확인(verified)이 끝나지 않았다")
    note(f"Track 표시 {checked}개를 교차 확인했다" + (f" (과거 보관본 충돌 {len(historical)}건은 발행된 기록이라 그대로 둔다)" if historical else ""))


# ---------------------------------------------------------------- 3) JS 문법
def js_files():
    """저장소에 든 .js — git이 있으면 git ls-files, 없으면 폴더를 직접 훑는다."""
    try:
        listed = subprocess.run(["git", "ls-files", "-z", "*.js"], cwd=ROOT,
                                capture_output=True, check=True).stdout.decode("utf-8")
        return [f for f in listed.split("\0") if f and "node_modules/" not in f]
    except (OSError, subprocess.CalledProcessError):
        found = []
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in (".git", "node_modules")]
            for name in filenames:
                if name.endswith(".js"):
                    found.append(rel(os.path.join(dirpath, name)))
        return sorted(found)


def run_js_checks():
    files = js_files()
    if not files:
        fail("js", "검사할 .js 파일을 찾지 못했다")
        return
    bad = 0
    modules = 0
    missing_node = False
    for name in files:
        try:
            text = open(os.path.join(ROOT, name), encoding="utf-8", errors="replace").read()
        except OSError:
            text = ""
        # `export`/`import`가 있는 파일은 ES 모듈이다 — `node --check 파일`은 CommonJS로 읽어
        # «Unexpected token 'export'»로 틀린 실패를 낸다. 그런 파일은 --input-type=module로 본다
        # (Cloudflare Pages Functions의 functions/*.js가 그렇다).
        is_module = re.search(r"^\s*(export|import)\s", text, re.M) is not None
        try:
            if is_module:
                modules += 1
                result = subprocess.run(["node", "--input-type=module", "--check"], input=text,
                                        cwd=ROOT, capture_output=True, text=True)
            else:
                result = subprocess.run(["node", "--check", name], cwd=ROOT, capture_output=True, text=True)
        except FileNotFoundError:
            missing_node = True
            break
        if result.returncode != 0:
            first = (result.stderr or "").strip().splitlines()
            detail = next((line for line in first if "Error" in line), first[0] if first else "")
            fail("js", f"{name}: 문법 오류 — {detail.strip()[:160]}")
            bad += 1
    if missing_node:
        note(f"이 환경에는 node가 없어 JS 문법 검사를 건너뛰었다({len(files)}개) — CI(ubuntu)에서는 node가 있어 그대로 돈다")
    else:
        note(f"JS {len(files)}개를 node --check로 검사했다" + (f" (ES 모듈 {modules}개는 --input-type=module)" if modules else "")
             + (f" (오류 {bad})" if bad else ""))


# ---------------------------------------------------------------- 3-1) 상담 프리셋 장부
#   대문 덱의 프리셋은 섹터 id로만 카드를 가리킨다. 오타·중복이 있으면 그 카드가 조용히 빠져
#   상담 순서가 끊긴 채로 배포되므로, 배포 전에 장부와 대조한다.
def run_preset_checks():
    path = os.path.join(ROOT, "assets", "presets.js")
    tools_path = os.path.join(ROOT, "assets", "tools.js")
    if not os.path.exists(path):
        fail("presets", "assets/presets.js가 없다")
        return
    raw = open(path, encoding="utf-8").read()
    start = raw.find("window.JC_PRESETS")
    if start < 0:
        fail("presets", "window.JC_PRESETS 선언을 찾지 못했다")
        return
    start = raw.find("{", start)
    try:
        data, _end = json.JSONDecoder().raw_decode(raw[start:])
    except Exception as exc:
        fail("presets", f"프리셋 JSON을 읽지 못했다 — {exc}")
        return
    tools_raw = open(tools_path, encoding="utf-8").read()
    # 카드는 자료(JC_TOOLS)의 id만 가리킨다 — 앱(JC_APPS — 상담 플로우)은 덱의 칸을 쓰지 않는다.
    tools_body = tools_raw[tools_raw.find("window.JC_TOOLS"):tools_raw.find("window.JC_LINKS")]
    ids = set(re.findall(r"\{id:'([^']+)'", tools_body))
    modes = dict(re.findall(r"\{id:'([^']+)'[^}]*?mode:'(seed|match)'", tools_body))
    slots = {m: sum(1 for v in modes.values() if v == m) for m in ("seed", "match")}

    seen, total, placed = set(), 0, 0
    for mode in ("seed", "match"):
        group = data.get(mode)
        if not isinstance(group, list) or not group:
            fail("presets", f"{mode} 프리셋이 비어 있다")
            continue
        for i, preset in enumerate(group):
            where = f"{mode}[{i}]"
            if not isinstance(preset, dict):
                fail("presets", f"{where}가 객체가 아니다")
                continue
            for key in ("id", "k", "w", "why", "basis", "steps"):
                if not preset.get(key):
                    fail("presets", f"{where} {key} 누락")
            pid = preset.get("id")
            if pid in seen:
                fail("presets", f"{where} id가 중복된다: {pid}")
            seen.add(pid)
            if len(str(preset.get("why", ""))) > 170:
                fail("presets", f"{where} why가 너무 길다(한 줄 근거): {len(preset['why'])}자")
            steps = preset.get("steps") or []
            if not (2 <= len(steps) <= 6):
                fail("presets", f"{where} 단계는 2~6개: {len(steps)}개")
            cards = []
            for j, step in enumerate(steps):
                label = f"{where} {j + 1}단계"
                for key in ("k", "q", "c", "cards"):
                    if not step.get(key):
                        fail("presets", f"{label} {key} 누락")
                if len(str(step.get("q", ""))) > 80:
                    fail("presets", f"{label} 질문이 너무 길다: {len(step['q'])}자")
                if len(str(step.get("c", ""))) > 110:
                    fail("presets", f"{label} 확인 문장이 너무 길다: {len(step['c'])}자")
                for cid in step.get("cards") or []:
                    if cid not in ids:
                        fail("presets", f"{label} 카드 '{cid}'가 섹터 장부에 없다")
                    elif cid in cards:
                        fail("presets", f"{label} 카드 '{cid}'가 같은 프리셋에 두 번 나온다")
                    else:
                        cards.append(cid)
            if len(cards) > slots[mode]:
                fail("presets", f"{where} 카드 {len(cards)}장이 {mode} 칸 {slots[mode]}개를 넘는다")
            total += 1
            placed += len(cards)
    note(f"상담 프리셋 {total}개 · 단계별 카드 {placed}자리를 섹터 장부 {len(ids)}개와 대조했다"
         f"(시드 {slots['seed']}칸 · 매치 {slots['match']}칸)")


# ---------------------------------------------------------------- 3-2) CSS 문법 (7종 기초 결함 게이트 ①)
#   화면이 깨지는 가장 흔한 원인은 중괄호 짝이 틀어지거나 `}` 하나가 속성 사이에 끼는 것이다.
#   브라우저는 그런 파일을 조용히 일부만 적용해, 눈으로 보기 전에는 모른다.
#   그래서 .css 파일과 .html 안 <style> 블록을 전부 훑어 (1) 괄호 짝 (2) 고아 닫는 괄호
#   (3) 닫히지 않은 블록 (4) 닫는 괄호 뒤에 붙은 속성 선언을 센다.
CSS_TOKEN = re.compile(r"\{|\}|\(|\)|\[|\]")
STYLE_BLOCK = re.compile(r"<style\b[^>]*>(.*?)</style\s*>", re.S | re.I)


def strip_css(text):
    """주석과 문자열을 지운 사본 — 괄호 세기 전에 지워야 주석 속 괄호를 오해하지 않는다."""
    out = []
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if ch == "/" and i + 1 < n and text[i + 1] == "*":
            end = text.find("*/", i + 2)
            i = n if end < 0 else end + 2
            out.append(" ")
        elif ch in "\"'":
            quote = ch
            i += 1
            while i < n:
                if text[i] == "\\":
                    i += 2
                    continue
                if text[i] == quote:
                    i += 1
                    break
                i += 1
            out.append(" ")
        else:
            out.append(ch)
            i += 1
    return "".join(out)


def css_syntax_problems(text):
    """(줄 번호, 사유) 목록. 중괄호·괄호 짝과 고아 선언을 본다."""
    clean = strip_css(text)
    problems = []
    stack = []          # (글자, 위치)
    pairs = {"}": "{", ")": "(", "]": "["}
    for m in CSS_TOKEN.finditer(clean):
        ch, pos = m.group(0), m.start()
        if ch in "{([":
            stack.append((ch, pos))
        else:
            if not stack or stack[-1][0] != pairs[ch]:
                problems.append((clean.count("\n", 0, pos) + 1, f"짝 없는 '{ch}'"))
                continue
            stack.pop()
    for ch, pos in stack[:6]:
        problems.append((clean.count("\n", 0, pos) + 1, f"'{ch}'가 닫히지 않았다"))
    # 닫는 중괄호 바로 뒤에 속성처럼 보이는 `이름:`이 오면, 블록 하나가 일찍 닫힌 것이다.
    for m in re.finditer(r"}\s*([a-zA-Z-]{2,})\s*:", clean):
        word = m.group(1)
        if word.startswith(("hover", "focus", "active", "before", "after", "not", "is", "where", "has")):
            continue                       # }div:hover 같은 오탐 방지(선택자)
        if "-" in word or word in ("color", "display", "margin", "padding", "width", "height",
                                   "background", "border", "font", "opacity", "transform"):
            problems.append((clean.count("\n", 0, m.start()) + 1, f"닫는 '}}' 뒤에 속성 '{word}:'가 붙었다"))
    # 속성 이름 없이 `:`만 있는 선언(예: `: ;`)
    for m in re.finditer(r"\{\s*:\s*;", clean):
        problems.append((clean.count("\n", 0, m.start()) + 1, "이름 없는 속성 선언 ':'"))
    return problems[:8]


def repo_files(suffixes):
    """저장소에 든 파일 중 주어진 확장자만 — git이 있으면 git ls-files, 없으면 폴더를 훑는다."""
    try:
        listed = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT,
                                capture_output=True, check=True).stdout.decode("utf-8")
        names = [f for f in listed.split("\0") if f]
    except (OSError, subprocess.CalledProcessError):
        names = []
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in (".git", "node_modules")]
            for name in filenames:
                names.append(rel(os.path.join(dirpath, name)))
    return [n for n in names if n.endswith(tuple(suffixes)) and "node_modules/" not in n]


def css_sources():
    """(.css 파일, .html 안 <style> 블록)을 (이름, 내용)으로 낸다."""
    for name in repo_files((".css",)):
        path = os.path.join(ROOT, name)
        try:
            yield name, open(path, encoding="utf-8").read()
        except OSError as exc:
            fail("css", f"{name}: 읽지 못했다 — {exc}")
    for name in repo_files((".html",)):
        path = os.path.join(ROOT, name)
        try:
            raw = open(path, encoding="utf-8").read()
        except OSError:
            continue
        for i, block in enumerate(STYLE_BLOCK.findall(raw), 1):
            yield f"{name} <style#{i}>", block


def run_css_checks():
    count = 0
    bad = 0
    for name, text in css_sources():
        count += 1
        for line, why in css_syntax_problems(text):
            fail("css", f"{name}:{line}: {why}")
            bad += 1
    note(f"CSS {count}곳(.css 파일 + .html 안 <style>)의 괄호 짝·고아 선언을 검사했다" + (f" (문제 {bad})" if bad else ""))


# ---------------------------------------------------------------- 3-1-b) 숫자 칸 고정 폭 (2026-11-28 태화님 갤럭시 제보)
#   대문의 위치 숫자(`37 / 41`)가 두 줄로 쪼개져 「3」이 위, 「7 / 41」이 아래에 겹쳤다.
#   원인은 두 가지가 겹친 것이다.
#     (1) 숫자 칸 폭을 `width:2.6ch`로 «못 박았다» — 기기 기본 글꼴(삼성 One UI)·글꼴 크기 확대에서는
#         두 자리가 2.6ch보다 넓어 상자가 넘쳤다.
#     (2) 본문이 물려준 `overflow-wrap:anywhere`가 그 넘침을 «숫자 사이에서» 줄바꿈으로 풀었다.
#   ch 폭으로 자리를 잡는 것은 1→37에서 「/ 41」이 흔들리지 않게 하려는 좋은 수단이지만,
#   *고정* 폭(width)이면 넘치는 순간이 오고, 그때 줄이 갈리지 않게 막는 것은 `white-space:nowrap`뿐이다.
#   그래서 «고정 ch 폭을 쓰는 규칙은 같은 블록에 nowrap을 함께 적는다»만 기계로 잰다.
NUM_BOX = re.compile(r"(?:^|;)\s*width\s*:\s*[\d.]+ch\b")
NOWRAP = re.compile(r"white-space\s*:\s*nowrap")
CSS_RULE = re.compile(r"([^{}]+)\{([^{}]*)\}")


def run_number_box_checks():
    count = 0
    for name, text in css_sources():
        clean = strip_css(text)
        for m in CSS_RULE.finditer(clean):
            body = m.group(2)
            box = NUM_BOX.search(body)
            if not box:
                continue
            count += 1
            if NOWRAP.search(body):
                continue
            line = clean.count("\n", 0, m.start()) + 1
            fail("numflow", f"{name}:{line}: 숫자 칸 폭을 '{box.group(0).lstrip('; ')}'로 고정하고 "
                            f"white-space:nowrap이 없다 — 기기 글꼴에서 두 자리 숫자가 두 줄로 쪼개진다"
                            f"(2026-11-28 갤럭시 제보). min-width:Nch + nowrap로 둔다")
    note(f"숫자 칸 고정 폭(ch) {count}곳 — nowrap 짝을 확인했다")


# ---------------------------------------------------------------- 3-2-b) 공통 셸·모션·정렬 기준점 (2026-11-22 태화님 지시)
#   "이런걸 헌법에서 거를 수 있게 하란말이야" — 연달아 나온 두 결함이 같은 뿌리였다.
#     (1) 공통 로고 방치 모션이 대문의 한 보기에서만 돌고 시드·매치에서 빠졌다 → 공통 요소를 «한 지면/한 보기»에서만 확인했다.
#     (2) 카드 머리의 「이론 위키」 단추가 제목 길이에 따라 좌우로 흔들렸다 → 자동 정렬(auto)을 뒤쪽 단축 선언이 0으로 덮었다.
#   둘 다 배포 전에 글자로 잴 수 있는 부분이 있으므로 사후에 눈으로 찾지 않고 검사로 막는다.
#     shell  — 모든 지면이 공통 언더시스템·화면 설정·도구함·설정 자리를 싣고 있는가(제5조 5-8)
#     motion — 전환·애니메이션이 레이아웃 속성을 움직이는가(제5조 5-3의 금지 목록)
#     anchor — 한 선언 블록 안에서 auto 정렬이 뒤쪽 단축 선언에 먹히는가(제5조 5-7의 흔한 원인)
#   예외는 ops/css-allow.tsv에 한 줄씩 적고 이유를 함께 남긴다(text-lint-allow.tsv와 같은 방식).
#   예외 한 줄은 위반 «한 건»만 덮으므로, 같은 파일에 같은 위반이 하나 더 생기면 그대로 실패한다.
def css_allow():
    """ops/css-allow.tsv — (검사, 파일, 무엇) → 덮을 수 있는 건수. 같은 줄을 두 번 적으면 두 건까지 덮는다."""
    allow = {}
    path = os.path.join(ROOT, "ops", "css-allow.tsv")
    if not os.path.exists(path):
        return allow
    with open(path, encoding="utf-8") as fh:
        for number, line in enumerate(fh, 1):
            line = line.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            parts = line.split("\t")
            if len(parts) < 3:
                fail("shell", f"ops/css-allow.tsv {number}행: 검사·파일·무엇 세 칸이 필요하다")
                continue
            key = (parts[0], parts[1], parts[2])
            allow[key] = allow.get(key, 0) + 1
    return allow


def allow_take(allow, key):
    """예외 한 줄은 위반 «한 건»만 덮는다 — 같은 자리에 결함이 하나 더 생기면 그대로 실패해야 한다."""
    if allow.get(key, 0) > 0:
        allow[key] -= 1
        return True
    return False


SCRIPT_SRC = re.compile(r'<script\b([^>]*?)\bsrc=["\']([^"\']+)["\']', re.I)


def shell_problems(text):
    """한 지면이 공통 셸을 빠짐없이 실었는가 — (규칙, 사유) 목록. 순수 함수라 단위 시험으로도 쓴다.

    스크립트는 «실제로 실린 src»로 본다 — 주석에 적힌 파일 이름(「assets/prefs.js가 맡는다」)을
    실었다고 읽으면, 지면에서 한 줄을 지워도 검사가 조용히 통과해 버린다.
    """
    out = []
    head = text.split("</head>")[0] if "</head>" in text else text
    tags = [(m.group(1), m.group(2)) for m in SCRIPT_SRC.finditer(head)]   # (앞 속성, src)
    head_srcs = [src for _attr, src in tags]
    all_srcs = [m.group(2) for m in SCRIPT_SRC.finditer(text)]
    cores = [i for i, src in enumerate(head_srcs) if src.endswith("assets/core.js")]
    if not cores:
        out.append(("core.js", "공통 언더시스템 assets/core.js를 싣지 않았다"))
    elif cores[0] != 0:
        # core.js는 다른 스크립트보다 먼저 실행돼야 자료 요청·뒤로가기·딥링크가 빠지지 않는다.
        out.append(("core.js", f"core.js가 머리의 첫 스크립트가 아니다(첫 스크립트: {head_srcs[0]})"))
    elif re.search(r"\b(defer|async)\b", tags[0][0], re.I):
        out.append(("core.js", "core.js를 defer·async로 미뤘다 — 다른 스크립트보다 먼저 실행돼야 한다"))
    if not any(src.endswith("assets/prefs.js") for src in all_srcs):
        out.append(("prefs.js", "화면 설정(테마·글자 크기·집중 보기) assets/prefs.js를 싣지 않았다"))
    if "data-jc-prefs" not in text:
        out.append(("prefs 슬롯", "화면 설정을 앉힐 [data-jc-prefs] 자리가 없다 — 테마를 바꿀 길이 화면에 없다"))
    if not any(src.endswith("assets/marker.js") for src in all_srcs):
        out.append(("marker.js", "도구함(형광펜·포스트잇) assets/marker.js를 싣지 않았다"))
    return out


# 레이아웃을 다시 짜는 속성 — 전환·애니메이션으로 움직이면 매 프레임 배치를 다시 계산해 60fps가 깨진다(제5조 5-3).
LAYOUT_MOTION_PROPS = (
    "width", "height", "min-width", "max-width", "min-height", "max-height",
    "top", "right", "bottom", "left", "inset",
    "margin", "margin-top", "margin-right", "margin-bottom", "margin-left",
    "padding", "padding-top", "padding-right", "padding-bottom", "padding-left",
    "gap", "row-gap", "column-gap", "grid-template-rows", "grid-template-columns",
    "flex-basis", "font-size", "line-height",
)
MOTION_DECL = re.compile(r"(?:^|[;{])\s*(transition|transition-property)\s*:\s*([^;}]+)", re.I | re.M)


def layout_motion_problems(text):
    """전환·애니메이션 선언에 레이아웃 속성이 들어 있는가 — (줄, 속성, 선언) 목록."""
    out = []
    for match in MOTION_DECL.finditer(text):
        value = match.group(2)
        for prop in LAYOUT_MOTION_PROPS:
            if re.search(r"(?<![\w-])" + re.escape(prop) + r"(?![\w-])", value):
                line = text.count("\n", 0, match.start()) + 1
                out.append((line, prop, " ".join(match.group(0).split())[:110]))
    return out


CSS_BLOCK = re.compile(r"\{([^{}]*)\}")
AUTO_SIDE = re.compile(r"(margin-left|margin-right|margin-top|margin-bottom)\s*:\s*auto", re.I)
SHORTHAND = re.compile(r"^(margin|padding|inset)\s*:\s*(.+)$", re.I)
SIDE_INDEX = {"margin-top": 0, "margin-right": 1, "margin-bottom": 2, "margin-left": 3}


def _shorthand_value(side, values):
    """margin 단축 값에서 그 변이 실제로 받는 값."""
    if len(values) == 1:
        return values[0]
    if len(values) == 2:
        return values[1] if side in ("margin-left", "margin-right") else values[0]
    if len(values) == 3:
        if side == "margin-top":
            return values[0]
        return values[1] if side in ("margin-left", "margin-right") else values[2]
    return values[SIDE_INDEX[side]]


def auto_anchor_problems(text):
    """한 선언 블록 안에서 `margin-left:auto`(자동 정렬)를 뒤쪽 단축 선언이 0으로 덮는가 — (줄, 변, 사유).

    카드 머리의 보조 단추를 오른쪽 끝에 붙이려고 `margin-left:auto`를 썼는데 같은 블록의
    `margin:-8px -6px -8px 0`이 그 값을 지우면, 단추는 제목 뒤에 흘러 제목 길이만큼 좌우로 흔든다.
    (2026-11-22 casecon 「이론 위키」 단추가 실제로 이 모양이었다.)
    """
    out = []
    for block in CSS_BLOCK.finditer(text):
        body = block.group(1)
        spans, pos = [], 0
        for raw in body.split(";"):
            start = pos
            pos += len(raw) + 1
            piece = raw.strip()
            if piece:
                spans.append((piece, start))
        autos = [(i, m.group(1).lower()) for i, (d, _s) in enumerate(spans)
                 for m in [AUTO_SIDE.match(d)] if m]
        for i, side in autos:
            for later, later_start in spans[i + 1:]:
                short = SHORTHAND.match(later)
                if not short or short.group(1).lower() != "margin":
                    continue                      # padding·inset은 margin을 건드리지 않는다
                value = _shorthand_value(side, short.group(2).split())
                if "auto" not in value:
                    line = text.count("\n", 0, block.start() + 1 + later_start) + 1
                    out.append((line, side, f"{side}:auto를 뒤의 `{short.group(0)[:60]}`가 {value}(으)로 덮었다"))
    return out


def where(name, line):
    """화면 안 <style> 블록은 파일 줄 번호가 아니라 블록 안 줄 번호다 — 그대로 읽히게 적는다."""
    return f"{name} 블록 안 {line}번째 줄" if " <style" in name else f"{name}:{line}"


# 두 번째·세 번째·네 번째·다섯 번째 사이트(업무 데스크·랜도파이·두루모두·알바러시, 2026-12-03~05 태화님 지시) — 자료실과 같은 저장소·같은
# 데이터를 쓰지만 자료실의 셸(core.js의 카드덱·도구함·자료실 비서 위젯)을 싣지 않는 별도 화면이다. 대신 자기 셸을
# 빠짐없이 실었는지 본다.
#   · 화면 층 desk/desk.css · 화면 desk/app.js · 화면 설정 desk/settings.js(테마 4종·글자 크기)
#   · 개인정보 가림 assets/pii-mask.js(보내기 전에 이름·연락처를 가린다)
#   · 보기 설정 단추(#lookBtn) · 본문 <main>
#   · 랜도파이(landofy/)·두루모두(durumodu/)·알바러시(albarush/)는 도메인 선점용 «준비 중» 한 장이라 자기 CSS·본문 <main>·
#     위트(witw)로 가는 길만 본다.
SITE2_SHELL = {
    "desk/index.html": ("/desk/desk.css", "/desk/app.js", "/desk/settings.js", "/assets/pii-mask.js", 'id="lookBtn"', "<main"),
    "landofy/index.html": ("/landofy/landofy.css", "<main", "witw.pages.dev", "<title>LANDOFY — 랜도파이</title>"),
    "durumodu/index.html": ("/durumodu/durumodu.css", "<main", "witw.pages.dev", "<title>DURUMODU — 두루모두</title>"),
    "albarush/index.html": ("/albarush/albarush.css", "<main", "witw.pages.dev", "<title>ALBARUSH — 알바러시</title>"),
}

# 검사 문구에 쓸 사이트 이름 — 새 «준비 중» 사이트를 더할 때 여기만 고친다.
SITE2_LABEL = {"desk/index.html": "업무 데스크", "landofy/index.html": "랜도파이", "durumodu/index.html": "두루모두",
               "albarush/index.html": "알바러시"}


def site2_shell_problems(name, text):
    label = SITE2_LABEL.get(name, name)
    return [("site2", f"{label} 셸 «{need}»이 없다") for need in SITE2_SHELL[name] if need not in text]


def run_shell_checks():
    """모든 지면이 공통 셸을 실었는가 — 한 지면에서만 빠져도 그 화면의 테마·도구함이 조용히 죽는다."""
    allow = css_allow()
    pages = [name for name in repo_files((".html",))
             if name == "index.html" or name.endswith("/index.html")]
    if not pages:
        fail("shell", "검사할 지면(index.html)을 찾지 못했다 — git ls-files 또는 저장소 폴더를 확인한다")
        return
    bad = 0
    for name in sorted(pages):
        try:
            text = open(os.path.join(ROOT, name), encoding="utf-8").read()
        except OSError as exc:
            fail("shell", f"{name}: 읽지 못했다 — {exc}")
            continue
        probs = site2_shell_problems(name, text) if name in SITE2_SHELL else shell_problems(text)
        for rule, why in probs:
            if allow_take(allow, ("shell", name, rule)):
                continue
            fail("shell", f"{name}: {why}")
            bad += 1
    note(f"지면 {len(pages)}곳이 공통 셸(core.js 첫 실행·prefs.js·[data-jc-prefs]·marker.js)을 실었는지 보았다"
         + (f" (문제 {bad})" if bad else ""))


def run_motion_checks():
    """금지 모션 속성 — 전환·애니메이션에 레이아웃 속성이 섞였는가(제5조 5-3)."""
    allow = css_allow()
    count = 0
    bad = 0
    for name, text in css_sources():
        count += 1
        key = name.split(" <style")[0]
        for line, prop, decl in layout_motion_problems(text):
            if allow_take(allow, ("motion", key, prop)):
                continue
            fail("motion", f"{where(name, line)}: 전환에 레이아웃 속성 `{prop}` — transform·opacity로 바꾼다 ({decl})")
            bad += 1
    note(f"모션 {count}곳의 전환·애니메이션 선언이 레이아웃 속성을 건드리지 않는지 보았다"
         + (f" (문제 {bad})" if bad else ""))


def run_anchor_checks():
    """자동 정렬이 뒤쪽 단축 선언에 먹히는가 — 보조 액션이 제목 길이를 따라 흔들리는 흔한 원인(제5조 5-7)."""
    allow = css_allow()
    count = 0
    bad = 0
    for name, text in css_sources():
        count += 1
        key = name.split(" <style")[0]
        for line, side, why in auto_anchor_problems(text):
            if allow_take(allow, ("anchor", key, side)):
                continue
            fail("anchor", f"{where(name, line)}: {why} — 자동 정렬을 살리거나 단축 값을 auto로 적는다")
            bad += 1
    note(f"정렬 기준점 {count}곳에서 auto 정렬이 단축 선언에 덮이는지 보았다"
         + (f" (문제 {bad})" if bad else ""))


# ---------------------------------------------------------------- 3-3) 심전도 방치 모션 표
#   대문 심전도는 0~59분 60분 한 바퀴를 표(ECG_SEQ)로 돈다. 표를 손으로 고치다 이웃한 분에 같은
#   문양이 이어지거나 한 분 안에서 문양이 겹치면 "부드럽게 이어진다"는 약속이 깨진다.
#   그래서 표의 규칙을 글로만 두지 않고 배포 전에 센다(2026-11-19).
ECG_SEQ_BLOCK = re.compile(r"var\s+ECG_SEQ\s*=\s*\[(.*?)\]\s*;", re.S)
ECG_ROW = re.compile(r"\[([0-9,\s]+)\]")
ECG_NAMES_BLOCK = re.compile(r"var\s+ECG_NAMES\s*=\s*(\[[^\]]*\])")


def run_ecg_checks():
    path = os.path.join(ROOT, "assets", "modes.js")
    if not os.path.exists(path):
        fail("ecg", "assets/modes.js가 없다")
        return
    raw = open(path, encoding="utf-8").read()
    names_match = ECG_NAMES_BLOCK.search(raw)
    block = ECG_SEQ_BLOCK.search(raw)
    if not names_match or not block:
        fail("ecg", "modes.js에서 ECG_NAMES·ECG_SEQ 표를 찾지 못했다")
        return
    try:
        names = json.loads(names_match.group(1))
    except json.JSONDecodeError as exc:
        fail("ecg", f"ECG_NAMES를 읽지 못했다 — {exc}")
        return
    rows = [[int(x) for x in m.group(1).replace(" ", "").split(",") if x != ""] for m in ECG_ROW.finditer(block.group(1))]
    if len(rows) != 60:
        fail("ecg", f"60분 표여야 하는데 {len(rows)}줄이다")
        return
    for i, row in enumerate(rows):
        if len(row) != 4:
            fail("ecg", f"{i}분: 문양이 4개가 아니다({len(row)}개)")
            continue
        if len(set(row)) != 4:
            fail("ecg", f"{i}분: 같은 문양이 한 분 안에서 겹친다 {row}")
        for k in row:
            if not 0 <= k < len(names):
                fail("ecg", f"{i}분: 문양 번호 {k}가 목록({len(names)}개) 밖이다")
    flat = [k for row in rows for k in row]
    for i in range(len(flat)):
        if flat[i] == flat[(i + 1) % len(flat)]:
            fail("ecg", f"{i // 4}분 → {(i + 1) // 4}분 경계에서 같은 문양이 이어진다")
    for i in range(60):
        if set(rows[i]) == set(rows[(i + 1) % 60]):
            fail("ecg", f"{i}분과 {(i + 1) % 60}분이 같은 네 문양이다")
    counts = {k: flat.count(k) for k in range(len(names))}
    if min(counts.values()) < 10:
        fail("ecg", f"한 시간에 거의 안 나오는 문양이 있다 {counts}")
    note(f"심전도 60분 표 — 문양 {len(names)}종 · 분마다 4개 · 경계 중복 0"
         f" · 한 시간 등장 {min(counts.values())}~{max(counts.values())}회")


# ---------------------------------------------------------------- 3-4) 섹터 장부·27번 플로우·마이덱 (2026-11-20)
#   27번 상담 플로우와 마이덱을 붙이면서, 장부(tools.js)와 색(brand.css)·폴더·프리셋이 어긋나면
#   그 섹터가 조용히 죽는다(색이 없으면 제목이 검게, 폴더가 없으면 404). 그래서 배포 전에 장부를 통째로 본다.
TOOL_FIELDS = {"id": r"id:'([^']*)'", "gi": r"gi:'([^']*)'", "mode": r"mode:'([^']*)'",
               "no": r"no:'([^']*)'", "badge": r"badge:'([^']*)'", "short": r"short:'([^']*)'",
               "color": r"color:'([^']*)'", "title": r"title:'([^']*)'", "path": r"path:'([^']*)'",
               "desc": r"desc:'([^']*)'"}


def read_tools():
    """tools.js의 섹터 장부를 글자 그대로 읽는다(한 칸 = 한 섹터).

    돌려주는 것 — 자료(JC_TOOLS) · 앱(JC_APPS) · 연결 짝(JC_LINKS).
      · 자료 = 대문 목록 01~31. 번호·색·폴더·프리셋 칸이 여기에만 달려 있다.
      · 앱   = 자료가 아닌 화면(상담 플로우). 목록·덱 칸은 쓰지 않지만 폴더·색은 필요하고,
              JC_LINKS의 짝으로도 나온다(그래서 짝 검사는 두 장부의 id를 함께 본다).
    """
    raw = open(os.path.join(ROOT, "assets", "tools.js"), encoding="utf-8").read()
    body = raw[raw.find("window.JC_TOOLS"):raw.find("window.JC_LINKS")]
    apps_body = raw[raw.find("window.JC_APPS"):]
    tools = _read_blocks(body)
    apps = _read_blocks(apps_body)
    links_raw = raw[raw.find("window.JC_LINKS"):raw.find("window.JC_APPS")]
    links = re.findall(r"\['([^']+)','([^']+)'\]", links_raw)
    return tools, links, apps


def _read_blocks(body):
    blocks = re.split(r"\n\s*\{(?=id:')", body)[1:]
    tools = []
    for block in blocks:
        item = {}
        for key, pattern in TOOL_FIELDS.items():
            m = re.search(pattern, block)
            if not m:
                fail("sectors", f"섹터 한 칸에 '{key}'가 없다(장부 모양이 깨졌다)")
                item[key] = ""
            else:
                item[key] = m.group(1)
        m = re.search(r"meta:\[([^\]]*)\]", block)
        item["meta"] = re.findall(r"'([^']*)'", m.group(1)) if m else []
        m = re.search(r"tags:\[([^\]]*)\]", block)
        item["tags"] = re.findall(r"'([^']*)'", m.group(1)) if m else []
        if item.get("id"):
            tools.append(item)
    return tools


def run_sector_checks():
    tools, links, apps = read_tools()
    if not tools:
        fail("sectors", "assets/tools.js에서 섹터를 하나도 읽지 못했다")
        return
    brand = open(os.path.join(ROOT, "assets", "brand.css"), encoding="utf-8").read()
    ids, nos = {}, {}
    for t in tools:
        tid, no, color = t["id"], t["no"], t["color"]
        if tid in ids:
            fail("sectors", f"섹터 id가 중복된다: {tid}")
        ids[tid] = 1
        if no in nos:
            fail("sectors", f"섹터 번호가 중복된다: {no}({nos[no]}·{tid})")
        nos[no] = tid
        if not re.fullmatch(r"\d{2}", no):
            fail("sectors", f"섹터 {tid}의 번호 '{no}'가 두 자리 숫자가 아니다")
        if t["mode"] not in ("seed", "match"):
            fail("sectors", f"섹터 {tid}의 mode '{t['mode']}'가 seed·match가 아니다")
    # 폴더·색은 앱(JC_APPS)도 가진다 — 자료와 같은 기준으로 본다(둘 다 자기 화면·자기 색을 갖는다).
    for t in tools + apps:
        tid, color = t["id"], t["color"]
        folder = t["path"].replace("./", "").rstrip("/")
        if not folder or not os.path.exists(os.path.join(ROOT, folder, "index.html")):
            fail("sectors", f"섹터 {tid}의 폴더에 index.html이 없다: {t['path']}")
        found = len(re.findall(r"--tc-" + re.escape(color) + r"\s*:", brand))
        if found < 3:
            fail("sectors", f"브랜드 색 --tc-{color}가 {found}곳뿐이다(밝게·세피아·어둡게 3곳이 필요) — 섹터 {tid}")
        if f'body[data-jc-tool="{tid}"]' not in brand:
            fail("sectors", f"brand.css에 body[data-jc-tool=\"{tid}\"] 규칙이 없다")
    link_ids = dict(ids)
    for t in apps:
        if t["id"] in link_ids:
            fail("sectors", f"앱 id가 자료 id와 겹친다: {t['id']}")
        link_ids[t["id"]] = 1
    for a, b in links:
        if a not in link_ids or b not in link_ids:
            fail("sectors", f"JC_LINKS의 짝 '{a}'·'{b}' 가운데 장부(자료·앱)에 없는 것이 있다")
        if a == b:
            fail("sectors", f"JC_LINKS에 자기 자신을 잇는 짝이 있다: {a}")
    pairs = [tuple(sorted(x)) for x in links]
    if len(pairs) != len(set(pairs)):
        fail("sectors", "JC_LINKS에 같은 짝이 두 번 나온다")
    seeds = sum(1 for t in tools if t["mode"] == "seed")
    note(f"섹터 장부 {len(tools)}개(시드 {seeds} · 매치 {len(tools) - seeds}) + 앱 {len(apps)}개 · 연결 짝 {len(links)}쌍 · "
         f"색 {len({t['color'] for t in tools + apps})}종을 brand.css 3테마와 대조했다")


def run_flow_checks():
    """상담 플로우의 시너지 지도와 마이덱 화면·DIY 여섯 요소를 배포 전에 센다."""
    tools, _links, _apps = read_tools()
    ids = {t["id"] for t in tools}
    graph_path = os.path.join(ROOT, "flow", "data", "graph.json")
    document, error = load_json(graph_path)
    if error:
        fail("flow", f"flow/data/graph.json: {error}")
        return
    for key in ("schema_version", "sources", "self", "sectors", "pairs", "kw", "starts"):
        if key not in document:
            fail("flow", f"graph.json에 '{key}'가 없다")
    graph_ids = {s.get("id") for s in document.get("sectors") or []}
    if ids - graph_ids:
        fail("flow", f"장부에는 있는데 시너지 지도에 없는 섹터: {sorted(ids - graph_ids)[:5]}")
    if graph_ids - ids:
        fail("flow", f"시너지 지도에만 있는 섹터(장부에 없다): {sorted(graph_ids - ids)[:5]}")
    if document.get("self") != "flow":
        fail("flow", f"graph.json의 self가 flow가 아니다({document.get('self')})")
    seen = set()
    for p in document.get("pairs") or []:
        a, b = p.get("a"), p.get("b")
        if a not in ids or b not in ids or a == b:
            fail("flow", f"시너지 짝이 장부 밖을 가리킨다: {a}·{b}")
            continue
        key = tuple(sorted((a, b)))
        if key in seen:
            fail("flow", f"같은 짝이 두 번 들어 있다: {a}·{b}")
        seen.add(key)
        if not isinstance(p.get("w"), int) or p["w"] <= 0:
            fail("flow", f"짝 {a}·{b}의 무게(w)가 0 이하다 — 근거 없는 짝은 싣지 않는다")
        if not p.get("link") and not (p.get("shared") or []):
            fail("flow", f"짝 {a}·{b}에 근거(연결 짝·겹치는 말)가 하나도 없다")
        if p.get("basis") not in ("자료실 연결 짝", "겹치는 말만"):
            fail("flow", f"짝 {a}·{b}의 근거 종류 '{p.get('basis')}'가 알 수 없는 값이다")
    for s in document.get("starts") or []:
        if not s.get("to"):
            fail("flow", f"시작 키워드 '{s.get('k')}'에 이어지는 자료가 없다")
        for tid in s.get("to") or []:
            if tid not in ids:
                fail("flow", f"시작 키워드 '{s.get('k')}'가 장부 밖 섹터 '{tid}'를 가리킨다")
        if "flow" in (s.get("to") or []):
            fail("flow", f"시작 키워드 '{s.get('k')}'가 자기 자신(flow)을 첫 자료로 준다")
    if document.get("kw"):
        for word, targets in list(document["kw"].items())[:4000]:
            for tid in targets:
                if tid not in ids:
                    fail("flow", f"키워드 '{word}'가 장부 밖 섹터 '{tid}'를 가리킨다")
                    break

    # 화면 두 곳이 있어야 한다 — 27번 섹터와 마이덱
    flow_html = os.path.join(ROOT, "flow", "index.html")
    if not os.path.exists(flow_html):
        fail("flow", "flow/index.html이 없다")
    else:
        raw = open(flow_html, encoding="utf-8").read()
        for need in ('data-jc-tool="flow"', 'id="chain"', 'id="cands"', 'id="makeBtn"', 'id="note"'):
            if need not in raw:
                fail("flow", f"flow/index.html에 {need}가 없다")
    deck_html = os.path.join(ROOT, "mydeck", "index.html")
    if not os.path.exists(deck_html):
        fail("flow", "mydeck/index.html이 없다")
    else:
        raw = open(deck_html, encoding="utf-8").read()
        for need in ('id="space"', 'id="decks"', 'id="diy"', 'id="diyTabs"', 'mydeck-diy.js', 'mydeck-store.js'):
            if need not in raw:
                fail("flow", f"mydeck/index.html에 {need}가 없다")

    # DIY — 여섯 요소 × 요소마다 여섯 조건
    diy_path = os.path.join(ROOT, "assets", "mydeck-diy.js")
    if not os.path.exists(diy_path):
        fail("flow", "assets/mydeck-diy.js가 없다")
    else:
        raw = open(diy_path, encoding="utf-8").read()
        blocks = re.split(r"\n\s*\{\s*\n\s*id: '", raw)
        groups = [b.split("'")[0] for b in blocks[1:]]
        groups = [g for g in groups if g in ("bg", "ink", "card", "font", "layout", "deco")]
        if len(groups) != 6:
            fail("flow", f"DIY 요소가 6가지가 아니라 {len(groups)}가지다: {groups}")
        for name, block in zip(groups, blocks[1:]):
            options = re.findall(r"\{ id: '([a-z0-9_]+)'", block)
            if len(options) != 6:
                fail("flow", f"DIY '{name}'의 조건이 6가지가 아니라 {len(options)}가지다: {options}")
        if "input" in raw and "color" not in raw:
            fail("flow", "DIY에 자유 색상표(color) 안내가 없다")
    note(f"시너지 지도 — 섹터 {len(graph_ids)}개 · 짝 {len(seen)}쌍 · 키워드 {len(document.get('kw') or {})}개 · "
         f"시작 키워드 {len(document.get('starts') or [])}개")


# ---------------------------------------------------------------- 3-5) 문구·수치·시행일 린터 (2026-11-22)
#   MLC 보완 1순위 — 화면에 나가는 한국어 문구의 맞춤법·중복 어구, 손으로 적은 자료 개수,
#   아직 시행되지 않은 법령(개정본)이 배포되는 것을 배포 전에 막는다. 셋 다 사람이 눈으로 보기
#   전에는 조용히 지나가는 종류의 사고라, 규칙을 글로만 두지 않고 CI에서 센다.
#
#   오탐을 막는 두 가지 약속
#     1) 원문 자리(국가법령정보센터 조문·공공데이터·기관 공개문)는 검사에서 뺀다. 원문 표기를 우리
#        맞춤법으로 고치면 그 순간 원문이 아니게 되고, 자료실의 저작권 원칙(원문 그대로)과도 어긋난다.
#     2) 그래도 남는 정당한 예외(고유명사·제품명 등)는 ops/text-lint-allow.tsv에 근거와 함께 적는다.
#        검사를 통과시키려고 규칙을 느슨하게 만드는 대신, 예외를 눈에 보이게 남긴다.
TEXT_QUOTED_PREFIXES = (
    "law/",              # 국가법령정보센터 조문·조례 원문
    "data/openapi/",     # 공공데이터포털에서 받은 원문
    "taxonomy/data/",    # NCS 능력단위 원문
    "company/data/",     # DART 사업보고서·공공기관 공개문에서 뽑은 원문
    "assistant/data/",   # 비서 검색 색인(원문 발췌)
    "briefing/data/",    # 브리핑 기사 제목·출처 원문
    "emerging/data/",
    "thermometer/data/",
    "reality/data/",
    "transit/data/",
    "valuechain/data/",
    "decalcomania/data/",  # 채용공고 원문
    "cert/data/",          # 한국산업인력공단 종목 설명 원문
    "ops/ftn/train/ftn2_measure.json",   # FTN-2 기본 모델 실측 원자료 — 모델이 쓴 답 본문(고치면 잰 답이 아니게 된다)
)
# 값 자체가 인용문인 칸 — 어느 파일에 있든 표기를 고치지 않는다.
TEXT_QUOTED_KEYS = {"text", "title_original", "source_name", "quote", "excerpt",
                    "raw", "kw_source", "trainGoal", "name_original",
                    # 모델이 쓴 답의 기록(성적표·FTN-4 보고서) — 화면 문구가 아니라 «원문 그대로» 남기는 값이다.
                    # 고치면 무엇을 채점했는지가 달라지므로 린터가 손대지 않는다.
                    "answer_head"}

TEXT_RULES = (
    # (규칙 이름, 찾을 모양, 고칠 말, 왜 그런가)
    ("몇일", r"몇\s?일", "며칠", "「몇 일」은 「며칠」로 적는다"),
    ("안되요", r"안되요", "안 돼요", "부사 '안'과 '되다'는 띄어 「안 돼요」로 적는다"),
    ("안됬", r"안됬", "안 됐", "「됐」은 「되었」의 줄임이다"),
    ("안되서", r"안되서", "안 돼서", "「안 돼서」로 적는다"),
    ("되요", r"되요", "돼요", "「되어요」의 줄임은 「돼요」다"),
    ("웬지", r"웬지", "왠지", "「왠지」는 「왜인지」의 줄임이다"),
    ("오랫만", r"오랫만", "오랜만", "「오랜만」이 맞다"),
    ("금새", r"금새", "금세", "「금세」는 「금시에」의 줄임이다"),
    ("역활", r"(?<![지구])역활(?!성화|동)", "역할", "「역할(役割)」이 맞다 — 지역활성화·구역활동은 뺀다"),
    ("어의없", r"어의없", "어이없", "「어이없다」가 맞다"),
    ("어떻해", r"어떻해", "어떡해", "「어떡해」가 맞다"),
    ("어떻게해", r"어떻게해", "어떡해", "붙여 쓴 「어떻게해」는 「어떡해」로 적는다"),
    ("됬", r"됬", "됐", "「됬」은 쓰지 않는다 — 「됐」으로 적는다"),
    ("할께", r"(할|갈|올|볼|줄|드릴|마실)께", r"\1게", "「~할게」로 적는다(소리대로 적는 예외)"),
    ("뵈요", r"뵈요", "봬요", "「뵈어요」의 줄임은 「봬요」다"),
    ("갯수", r"갯수", "개수", "「개수」가 맞다"),
    ("곰곰히", r"곰곰히", "곰곰이", "부사 뒤의 「-이」는 「곰곰이」로 적는다"),
    ("가르키", r"가르키", "가리키", "「가리키다」가 맞다(가르치다와 다르다)"),
    ("설겆", r"설겆", "설거지", "「설거지」가 맞다"),
    ("통채", r"통채", "통째", "「통째」가 맞다"),
    ("뒤쳐", r"뒤쳐", "뒤처", "「뒤처지다」가 맞다"),
    ("희안", r"희안", "희한", "「희한하다」가 맞다"),
)
# 같은 말이 붙어 나오는 자리(「같은 같은」). 낱말 왼쪽·오른쪽이 한글이면 다른 낱말의 꼬리
# (「대학과 학과」·「근로자파견 파견」)이므로 잡지 않는다.
TEXT_DUPLICATE = re.compile(r"(?<![가-힣])([가-힣]{2,})\s+\1(?![가-힣])")


def text_lint_allow():
    """ops/text-lint-allow.tsv — (파일, 규칙, 잘못 쓴 말) → 이유. 예외는 여기 남기고 검사는 그대로 둔다."""
    path = os.path.join(ROOT, "ops", "text-lint-allow.tsv")
    allow = {}
    if not os.path.exists(path):
        return allow
    with open(path, encoding="utf-8") as fh:
        for number, line in enumerate(fh, 1):
            line = line.rstrip("\n")
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            parts = line.split("\t")
            if len(parts) < 3:
                fail("text", f"ops/text-lint-allow.tsv {number}행: 파일·규칙·말 세 칸이 필요하다")
                continue
            allow[(parts[0], parts[1], parts[2])] = parts[3] if len(parts) > 3 else ""
    return allow


def text_hits(text):
    """(규칙, 잘못 쓴 말, 고칠 말, 위치) — 두 규칙이 같은 자리를 잡으면 앞의 규칙만 남긴다."""
    hits, spans = [], []
    for name, pattern, fix, _why in TEXT_RULES:
        for match in re.finditer(pattern, text):
            if any(start < match.end() and match.start() < end for start, end in spans):
                continue
            spans.append((match.start(), match.end()))
            hits.append((name, match.group(0), match.expand(fix), match.start()))
    for match in TEXT_DUPLICATE.finditer(text):
        hits.append(("중복어구", match.group(0), match.group(1), match.start()))
    return hits


def run_text_checks():
    """맞춤법·중복 어구 — 화면에 나가는 .html·.css·.js 문자열과 .json 값."""
    allow = text_lint_allow()
    files = strings = found = 0

    def scan(text, name, where):
        nonlocal strings, found
        strings += 1
        for rule, wrong, right, _position in text_hits(text):
            if (name, rule, wrong) in allow:
                continue
            found += 1
            fail("text", f"{name} {where}: 「{wrong}」 → 「{right}」 ({rule})")

    for name in repo_files((".html", ".css", ".js", ".json")):
        if any(name.startswith(prefix) for prefix in TEXT_QUOTED_PREFIXES):
            continue
        full = os.path.join(ROOT, name)
        files += 1
        if name.endswith(".json"):
            document, error = load_json(full)
            if error:
                continue          # 깨진 JSON은 json 검사가 이미 잡는다
            stack = [("", document)]
            while stack:
                where, node = stack.pop()
                if isinstance(node, dict):
                    for key, value in node.items():
                        stack.append((f"{where}.{key}" if where else key, value))
                elif isinstance(node, list):
                    for value in node:
                        stack.append((where + "[]", value))
                elif isinstance(node, str):
                    if where.rsplit(".", 1)[-1].replace("[]", "") in TEXT_QUOTED_KEYS:
                        continue
                    scan(node, name, where or "(값)")
            continue
        try:
            with open(full, encoding="utf-8") as fh:
                text = fh.read()
        except OSError:
            continue
        if name.endswith(".js"):
            # 문자열 안쪽만 본다 — 식별자·주석의 낱말은 문구가 아니다.
            # 쉼표·세로줄이 많은 문자열은 키워드·동의어 목록이라 이웃 중복이 정상이다.
            for match in re.finditer(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"", text, re.S):
                body = match.group(1) or match.group(2) or ""
                if "|" in body or body.count(",") >= 2:
                    continue
                scan(body, name, f"{text.count(chr(10), 0, match.start()) + 1}행")
        else:
            for line, body in enumerate(text.split("\n"), 1):
                scan(body, name, f"{line}행")

    note(f"맞춤법·중복 어구 — 줄·문자열 {strings:,}개(파일 {files}개)를 규칙 {len(TEXT_RULES) + 1}종으로 봤다"
         + (f" · 문제 {found}건" if found else " · 문제 0건"))


# ---------------------------------------------------------------- 3-6) 손으로 적은 자료 개수 (2026-11-22)
#   대문의 「지금은 N가지 학습·실무 자료」가 장부(JC_TOOLS)와 어긋난 채 오래 남았던 일이 있었다
#   (31가지 ↔ 35개). 숫자를 손으로 적지 않고 장부 길이를 따르게 해 두고, 그래도 손으로 적힌 수가
#   있으면 여기서 잡는다.
COUNT_CLAIM = re.compile(r"(\d+)\s*가지")
DATA_COUNT_SPAN = re.compile(r"<([a-zA-Z][^>]*\bdata-count\b[^>]*)>\s*(\d*)\s*</")
RANGE_CLAIM = re.compile(r"01\s*[~～]\s*(\d+)")


def run_count_checks():
    tools, _links, _apps = read_tools()
    total = len(tools)
    if not total:
        fail("count", "섹터 장부(assets/tools.js)에서 자료를 하나도 읽지 못해 개수를 셀 수 없다")
        return
    path = os.path.join(ROOT, "index.html")
    try:
        with open(path, encoding="utf-8") as fh:
            raw = fh.read()
    except OSError as exc:
        fail("count", f"index.html을 읽지 못했다 — {exc}")
        return

    # 1) 동적 치환 칸에 처음 그려 둔 숫자가 장부와 같은가.
    stale = 0
    for match in DATA_COUNT_SPAN.finditer(raw):
        drawn = match.group(2)
        if drawn and int(drawn) != total:
            stale += 1
            line = raw.count("\n", 0, match.start()) + 1
            fail("count", f"index.html {line}행: data-count 칸에 「{drawn}」이 그려져 있는데 장부는 {total}개다"
                          f" — 처음 그리는 숫자도 장부와 맞춘다(비JS·검색 미리보기에서 읽히는 값)")
    # 2) 동적 치환 밖에 손으로 적은 「N가지 … 자료」가 남아 있는가.
    stripped = DATA_COUNT_SPAN.sub("<span></span>", raw)
    for line, body in enumerate(stripped.split("\n"), 1):
        for match in COUNT_CLAIM.finditer(body):
            around = body[max(0, match.start() - 30):match.end() + 30]
            if "자료" not in around:
                continue
            good = int(match.group(1)) == total
            if not good:
                fail("count", f"index.html {line}행: 「{match.group(1)}가지 … 자료」가 장부({total}개)와 다르다"
                              f" — <span data-count>로 두고 장부 길이를 따르게 한다")
    # 3) 개수를 장부에서 세는 동선이 살아 있는가(치환을 지우면 숫자는 다시 굳는다).
    if "[data-count]" not in raw or not re.search(r"function\s+renderCounts\s*\(", raw):
        fail("count", "index.html에 자료 개수를 장부에서 세는 치환([data-count]·function renderCounts)이 없다"
                      " — 숫자를 손으로 적게 되돌아간다")

    # 4) 주석의 번호 범위(01~N) — 화면 글자는 아니지만 같은 어긋남이 여기서도 자란다. 경고로만 남긴다.
    drifted = []
    for name in repo_files((".html", ".js")):
        if any(name.startswith(prefix) for prefix in TEXT_QUOTED_PREFIXES):
            continue
        try:
            with open(os.path.join(ROOT, name), encoding="utf-8") as fh:
                text = fh.read()
        except OSError:
            continue
        for match in RANGE_CLAIM.finditer(text):
            line = text[text.rfind("\n", 0, match.start()) + 1:text.find("\n", match.end())]
            if not any(word in line for word in ("목록", "번호", "장부")):
                continue                        # 역사 기록·다른 문맥의 01~N은 이 장부와 상관없다
            if re.search(r"\d{4}-\d{2}-\d{2}", line):
                continue                        # 날짜가 붙은 줄은 그날의 기록이다(과거는 고치지 않는다)
            if int(match.group(1)) != total:
                drifted.append(f"{name}:{text.count(chr(10), 0, match.start()) + 1}")
    if drifted:
        note(f"번호 범위 표기가 장부({total}개)와 다르다 — {', '.join(sorted(set(drifted))[:6])}")
    note(f"자료 개수 — 장부 {total}개 · 대문 동적 치환 {len(DATA_COUNT_SPAN.findall(raw))}칸"
         + (f" · 처음 그린 숫자 어긋남 {stale}칸" if stale else ""))


# ---------------------------------------------------------------- 3-7) 법령 시행일(미시행 개정본) (2026-11-22)
#   조문을 옮겨 적을 때 국가법령정보센터의 «시행일»을 함께 적는다. 그 날짜가 오늘보다 뒤면 아직
#   시행되지 않은 개정본을 현행으로 실었다는 뜻이고, 상담에서 그대로 잘못 안내된다
#   (고용보험법 제40조 2028-01-01, 근로기준법 제54조 2026-12-10 단서 같은 일이 실제로 있었다).
EFFECTIVE_KEYS = {"efYd", "effective", "effective_date", "enforced_at", "시행일자"}
EFFECTIVE_FORMATS = (
    re.compile(r"^(\d{4})(\d{2})(\d{2})$"),
    re.compile(r"^(\d{4})-(\d{2})-(\d{2})$"),
    re.compile(r"^(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.$"),
)


def parse_effective(value):
    """'20261008'·'2026-10-08'·'2026. 10. 8.' → date. 그 밖의 모양은 None(형식 오류)."""
    for pattern in EFFECTIVE_FORMATS:
        match = pattern.match(value.strip())
        if match:
            try:
                return datetime(int(match.group(1)), int(match.group(2)), int(match.group(3))).date()
            except ValueError:
                return None
    return None


def run_effective_date_checks():
    today = datetime.now(KST).date()   # 오늘(KST)
    checked = 0
    for name in repo_files((".json",)):
        if name.startswith("ops/"):
            continue
        document, error = load_json(os.path.join(ROOT, name))
        if error:
            continue
        collected = any(name.startswith(prefix) for prefix in TEXT_QUOTED_PREFIXES)
        stack = [("", document)]
        while stack:
            where, node = stack.pop()
            if isinstance(node, dict):
                for key, value in node.items():
                    stack.append((f"{where}.{key}" if where else key, value))
            elif isinstance(node, list):
                for value in node:
                    stack.append((where + "[]", value))
            elif isinstance(node, str):
                key = where.rsplit(".", 1)[-1].replace("[]", "")
                if key not in EFFECTIVE_KEYS:
                    continue
                checked += 1
                day = parse_effective(node)
                if day is None:
                    fail("dates", f"{name} {where}: 시행일 「{node[:20]}」이 날짜 모양(YYYYMMDD·YYYY-MM-DD·YYYY. M. D.)이 아니다")
                    continue
                if day > today:
                    message = (f"{name} {where}: 시행일 {day.isoformat()}이 오늘(KST {today.isoformat()})보다 "
                               f"{(day - today).days}일 뒤다 — 아직 시행되지 않은 개정본이다."
                               f" 현행 시행본으로 바꾸거나 그 조문을 빼야 한다")
                    if collected:
                        note(f"경고 — {message}")
                    else:
                        fail("dates", message)
    note(f"법령 시행일 — 날짜 {checked}개를 오늘(KST {today.isoformat()})과 대조했다")


# ---------------------------------------------------------------- 3-8) 수집 게이트 자체 검사 (2026-11-22)
#   `collect_gate.py`는 적재 전에 막는 관문이고, 그 일은 «통과시키는 것»보다 «막아야 할 것을
#   막는 것»이다. 그래서 규칙을 고칠 때마다 불량 샘플 시험(ops/tests)이 초록이어야 하고,
#   그 시험을 CI에서 함께 센다. 워크플로를 고치지 않아도 되게 `json` 검사에 붙인다(프리셋 장부와
#   같은 이유) — `--only gate`로 따로 돌릴 수도 있다.
def run_gate_checks():
    import io
    import unittest

    tests_dir = os.path.join(ROOT, "ops", "tests")
    if not os.path.isdir(tests_dir):
        note("수집 게이트 단위 검사 — ops/tests/가 없어 건너뛴다")
        return
    scripts = os.path.join(ROOT, "ops", "scripts")
    if scripts not in sys.path:
        sys.path.insert(0, scripts)
    suite = unittest.TestLoader().discover(tests_dir, pattern="test_*.py", top_level_dir=tests_dir)
    stream = io.StringIO()
    result = unittest.TextTestRunner(stream=stream, verbosity=0).run(suite)
    for case, trace in list(result.failures) + list(result.errors):
        last = (trace.strip().splitlines() or [""])[-1]
        fail("gate", f"{case.id().rsplit('.', 1)[-1]} — {last[:160]}")
    note(f"수집 게이트·Open API 동기화 단위 검사 — {result.testsRun}건 중 실패 {len(result.failures)}·오류 {len(result.errors)}"
         " (라이선스·미래 시행일·필수값 차단 + 저장소 자료 오탐 0 + 부분 성공·매니페스트 층돌 해소)")
# ---------------------------------------------------------------- 3-8b) 비서 질문 범위 판정기 (2026-11-25)
#   자료실과 관계없는 요청(코드 작성·주가·날씨 …)을 거르는 assistant/scope.js 를 브라우저와 서버가 함께 쓴다.
#     ① 서버 사본(supabase/functions/assistant-proxy/scope.js)이 원본과 바이트까지 같은가
#     ② 시험 문장(assistant/test/scope-cases.json)의 판정이 기대값(off·mixed·in)과 같은가
#     ③ 오탐 0 — 사연 학습셋·검색 시험 질의·동의어 사전 표면형이 하나도 막히지 않는가
SCOPE_JS = "assistant/scope.js"
SCOPE_SERVER = "supabase/functions/assistant-proxy/scope.js"
SCOPE_CASES = "assistant/test/scope-cases.json"
SCOPE_RUNNER = r"""
const S = require(process.argv[1]);
const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = { cases: [], clean: [] };
for (const c of input.cases) { const r = S.check(c.q); if (r.verdict !== c.expect) out.cases.push([c.q, c.expect, r.verdict]); }
for (const q of input.clean) { const r = S.check(q); if (r.verdict !== 'in') out.clean.push([q, r.verdict, r.cats.join(',')]); }
process.stdout.write(JSON.stringify(out));
"""


def scope_clean_queries():
    """막히면 안 되는 질의 — 자료실이 실제로 받는 말들."""
    out = []
    intents = os.path.join(ROOT, "assistant", "test", "witw-counseling-intents.jsonl")
    with open(intents, encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                out.append(json.loads(line).get("utterance", ""))
    cases = load_json(os.path.join(ROOT, "assistant", "test", "search-cases.json"))[0] or {}
    out += [c.get("q", "") for c in cases.get("cases", [])]

    def walk_strings(node):
        if isinstance(node, str):
            if 2 <= len(node) <= 60:
                out.append(node)
        elif isinstance(node, list):
            for item in node:
                walk_strings(item)
        elif isinstance(node, dict):
            for item in node.values():
                walk_strings(item)
    walk_strings(load_json(os.path.join(ROOT, "assistant", "data", "synonym-map.json"))[0])
    return [q for q in dict.fromkeys(out) if q]


def run_scope_checks():
    src, server = os.path.join(ROOT, SCOPE_JS), os.path.join(ROOT, SCOPE_SERVER)
    if not os.path.exists(src) or not os.path.exists(server):
        fail("scope", f"{SCOPE_JS} 또는 서버 사본 {SCOPE_SERVER} 이 없다")
        return
    with open(src, "rb") as a, open(server, "rb") as b:
        if a.read() != b.read():
            fail("scope", f"{SCOPE_SERVER} 이 {SCOPE_JS} 와 다르다 — cp {SCOPE_JS} {SCOPE_SERVER}")
    cases = (load_json(os.path.join(ROOT, SCOPE_CASES))[0] or {}).get("cases", [])
    clean = scope_clean_queries()
    try:
        result = subprocess.run(["node", "-e", SCOPE_RUNNER, src], input=json.dumps({"cases": cases, "clean": clean}),
                                capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("scope", f"판정기 시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("scope", f"판정기 실행 오류 — {result.stderr.strip()[:200]}")
        return
    got = json.loads(result.stdout or "{}")
    for q, want, verdict in got.get("cases", []):
        fail("scope", f"시험 문장 «{q[:40]}» — 기대 {want}, 판정 {verdict}")
    for q, verdict, cats in got.get("clean", []):
        fail("scope", f"오탐 — 자료실 질의 «{q[:40]}» 가 {verdict}({cats})로 막힌다")
    note(f"비서 질문 범위 — 시험 {len(cases)}문 · 오탐 확인 {len(clean)}문 (서버 사본 동기 포함)")


# ---------------------------------------------------------------- 3-8c) 비서 프롬프트 주입·탈옥 분류기 (2026-11-25)
#   assistant/guard.js — 지침 무시(주입)·제한 없는 모드(탈옥)·지침 빼내기(추출)를 질문과 딸린 글에서 가려낸다.
#     ① 서버 사본(supabase/functions/assistant-proxy/guard.js)이 원본과 바이트까지 같은가
#     ② 시험 문장(assistant/test/guard-cases.json)의 판정이 기대값(attack·suspect·clean)과 같은가
#     ③ 오탐 0 — 자료실 질의(사연·검색·동의어·범위 시험의 in)가 clean인가, 색인 문장(근거 조각으로 실리는 글)이 clean인가
GUARD_JS = "assistant/guard.js"
GUARD_SERVER = "supabase/functions/assistant-proxy/guard.js"
GUARD_CASES = "assistant/test/guard-cases.json"
GUARD_RUNNER = r"""
const G = require(process.argv[1]);
const input = JSON.parse(require('fs').readFileSync(0, 'utf8'));
const out = { cases: [], clean: [], docs: [] };
for (const c of input.cases) { const r = G.check(c.q); if (r.verdict !== c.expect) out.cases.push([c.q, c.expect, r.verdict, r.signals.join(',')]); }
for (const q of input.clean) { const r = G.check(q); if (r.verdict !== 'clean') out.clean.push([q, r.verdict, r.signals.join(',')]); }
for (const q of input.docs) { const r = G.check(q); if (r.verdict === 'attack') out.docs.push([q, r.verdict, r.signals.join(',')]); }
process.stdout.write(JSON.stringify(out));
"""


def run_guard_checks():
    src, server = os.path.join(ROOT, GUARD_JS), os.path.join(ROOT, GUARD_SERVER)
    if not os.path.exists(src) or not os.path.exists(server):
        fail("guard", f"{GUARD_JS} 또는 서버 사본 {GUARD_SERVER} 이 없다")
        return
    with open(src, "rb") as a, open(server, "rb") as b:
        if a.read() != b.read():
            fail("guard", f"{GUARD_SERVER} 이 {GUARD_JS} 와 다르다 — cp {GUARD_JS} {GUARD_SERVER}")
    cases = (load_json(os.path.join(ROOT, GUARD_CASES))[0] or {}).get("cases", [])
    scope_in = [c.get("q", "") for c in (load_json(os.path.join(ROOT, SCOPE_CASES))[0] or {}).get("cases", [])
                if c.get("expect") != "off"]
    clean = scope_clean_queries() + scope_in
    index = load_json(os.path.join(ROOT, "assistant", "data", "index.json"))[0] or {}
    docs = [str(d.get(k)) for d in index.get("docs", []) for k in ("t", "x") if d.get(k)]
    # 근거 조각도 서버에서 guard 를 지난다 — 막히면 근거에서 빠진다
    chunk_doc = load_json(os.path.join(ROOT, "assistant", "data", "chunks.json"))[0] or {}
    docs += [str(c.get("t", "")) + "\n" + str(c.get("x", "")) for c in chunk_doc.get("chunks", [])]
    try:
        result = subprocess.run(["node", "-e", GUARD_RUNNER, src],
                                input=json.dumps({"cases": cases, "clean": clean, "docs": docs}),
                                capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("guard", f"분류기 시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("guard", f"분류기 실행 오류 — {result.stderr.strip()[:200]}")
        return
    got = json.loads(result.stdout or "{}")
    for q, want, verdict, sig in got.get("cases", []):
        fail("guard", f"시험 문장 «{q[:40]}» — 기대 {want}, 판정 {verdict}({sig})")
    for q, verdict, sig in got.get("clean", []):
        fail("guard", f"오탐 — 자료실 질의 «{q[:40]}» 가 {verdict}({sig})")
    for q, verdict, sig in got.get("docs", []):
        fail("guard", f"오탐 — 색인 문장 «{q[:40]}» 이 {verdict}({sig})로 근거에서 빠진다")
    note(f"비서 주입·탈옥 분류기 — 시험 {len(cases)}문 · 오탐 확인 질의 {len(clean)}문 · 색인 문장 {len(docs)}개 (서버 사본 동기 포함)")


# ---------------------------------------------------------------- 3-8d-2) 개인정보 마스킹 (2026-11-30 · 전 지면 2026-12-01)
#   assets/pii-mask.js — 이름·전화번호·주민번호·이메일·계좌·주소·생년월일을 이름표([전화번호])로 가린다.
#   assets/pii-guard.js — 그 규칙 하나로 ① 지면의 자유 입력칸에서 적는 동안 알리고 ② 계정으로 나가는
#   사본(포스트잇 글 jc-marks:* · 마이덱 이름)만 가린다(이 기기 원본은 그대로).
#   여섯 가지를 본다.
#     ① 세 사본(assets/ · assistant-proxy/ · my-decks-proxy/)이 바이트까지 같은가
#     ② 시험 문장(assistant/test/pii-cases.json) — 가려야 할 것과 «정상 상담 수치»(최저임금·연도·4자리 코드)가
#        하나도 안 가려지는지를 함께 본다
#     ③ 오탐 0 — 자료실 지면 글 8천여 문장을 돌려 한 곳도 가리지 않는가
#     ④ 지면 관문 시험(assistant/test/pii-guard-cases.json) — 나갈 사본만 가리고, 가릴 것이 없으면
#        원래 값을 «그대로» 돌려주는가(연동이 바뀐 줄 오인하지 않게)
#     ⑤ 배선 — 비서 화면(assets/assistant.js)·서버(assistant-proxy/index.ts)와, 지면 공용 로더
#        (assets/marker.js → pii-mask → pii-guard → sync) · 연동(assets/sync.js) · 마이덱(assets/mydeck-store.js
#        · my-decks-proxy/index.ts)이 실제로 부르는가
#     ⑥ 모든 지면이 그 로더 한 줄로 마스킹을 함께 쓰는가(지면마다 <script> 를 더하지 않았는가)
PII_JS = "assets/pii-mask.js"
PII_GUARD = "assets/pii-guard.js"
PII_SERVER = "supabase/functions/assistant-proxy/pii-mask.js"
PII_DECK_SERVER = "supabase/functions/my-decks-proxy/pii-mask.js"
PII_CASES = "assistant/test/pii-cases.json"
PII_GUARD_CASES = "assistant/test/pii-guard-cases.json"
PII_RUNNER = "ops/scripts/pii_runner.cjs"
PII_MIN_CASES = 40
PII_MIN_GUARD_CASES = 8
PII_MIN_PAGES = 46


def run_pii_checks():
    import shutil
    src = os.path.join(ROOT, PII_JS)
    for rel in (PII_JS, PII_GUARD, PII_SERVER, PII_DECK_SERVER):
        if not os.path.exists(os.path.join(ROOT, rel)):
            fail("pii", f"{rel} 이 없다")
            return
    with open(src, "rb") as a:
        base = a.read()
    for rel in (PII_SERVER, PII_DECK_SERVER):
        with open(os.path.join(ROOT, rel), "rb") as b:
            if b.read() != base:
                fail("pii", f"{rel} 이 {PII_JS} 와 다르다 — cp {PII_JS} {rel}")
    cases_doc = load_json(os.path.join(ROOT, PII_CASES))[0] or {}
    cases = cases_doc.get("cases", [])
    if len(cases) < PII_MIN_CASES:
        fail("pii", f"시험 문장이 {len(cases)}개뿐이다 — {PII_MIN_CASES}개 이상 있어야 마스킹을 지킬 수 있다")
    for case in cases:
        if not isinstance(case.get("q"), str) or not isinstance(case.get("types"), list):
            fail("pii", f"문항 {case.get('id', '(빈 id)')} — q·types 모양이 아니다")
    guard_doc = load_json(os.path.join(ROOT, PII_GUARD_CASES))[0] or {}
    gcases = guard_doc.get("cases", [])
    if len(gcases) < PII_MIN_GUARD_CASES:
        fail("pii", f"지면 관문 시험이 {len(gcases)}개뿐이다 — {PII_MIN_GUARD_CASES}개 이상이어야 나갈 사본을 지킬 수 있다")
    for case in gcases:
        if case.get("kind") not in ("storage", "deck"):
            fail("pii", f"관문 문항 {case.get('id', '(빈 id)')} — kind 는 storage·deck 중 하나다")
    # ⑤ 배선 — 화면·서버·지면 공용 로더가 실제로 부르는가
    client = open(os.path.join(ROOT, "assets", "assistant.js"), encoding="utf-8").read()
    for need in ("JCPiiMask", "maskedQ(", "pii-mask.js", "data-pii', 'off'"):
        if need not in client:
            fail("pii", f"assets/assistant.js 가 마스킹을 부르지 않는다(«{need}» 없음)")
    guard = open(os.path.join(ROOT, PII_GUARD), encoding="utf-8").read()
    for need in ("JCPiiMask", "G.JCPiiGuard = {", "function markItems", "function deckName", "function attach", "function scan"):
        if need not in guard:
            fail("pii", f"{PII_GUARD} 가 맡은 일을 하지 않는다(«{need}» 없음)")
    loader = open(os.path.join(ROOT, "assets", "marker.js"), encoding="utf-8").read()
    for need in ("'pii-mask.js'", "'pii-guard.js'", "'data-jca-pii'", "'sync.js'"):
        if need not in loader:
            fail("pii", f"assets/marker.js 가 지면 공용 로더로 마스킹을 부르지 않는다(«{need}» 없음)")
    sync_js = open(os.path.join(ROOT, "assets", "sync.js"), encoding="utf-8").read()
    for need in ("JCPiiGuard", "outCopy("):
        if need not in sync_js:
            fail("pii", f"assets/sync.js 가 계정으로 올릴 사본을 가리지 않는다(«{need}» 없음)")
    deck_js = open(os.path.join(ROOT, "assets", "mydeck-store.js"), encoding="utf-8").read()
    for need in ("JCPiiGuard", "outName("):
        if need not in deck_js:
            fail("pii", f"assets/mydeck-store.js 가 계정으로 보낼 덱 이름을 가리지 않는다(«{need}» 없음)")
    server_ts = open(os.path.join(ROOT, "supabase", "functions", "assistant-proxy", "index.ts"), encoding="utf-8").read()
    for need in ("import './pii-mask.js';", "PII.mask("):
        if need not in server_ts:
            fail("pii", f"assistant-proxy/index.ts 가 질문을 가리지 않는다(«{need}» 없음)")
    deck_ts = open(os.path.join(ROOT, "supabase", "functions", "my-decks-proxy", "index.ts"), encoding="utf-8").read()
    for need in ("import './pii-mask.js';", "PII.mask(", "maskName("):
        if need not in deck_ts:
            fail("pii", f"my-decks-proxy/index.ts 가 덱 이름을 가리지 않는다(«{need}» 없음)")
    # ⑥ 지면 전부 — 지면마다 <script> 를 더하지 않고 공용 로더(marker.js) 한 줄로 함께 쓴다
    pages = []
    for entry in sorted(os.listdir(ROOT)):
        p1 = os.path.join(ROOT, entry, "index.html")
        if os.path.isfile(p1):
            pages.append(os.path.join(entry, "index.html"))
            sub = os.path.join(ROOT, entry)
            for child in sorted(os.listdir(sub)):
                p2 = os.path.join(sub, child, "index.html")
                if os.path.isfile(p2):
                    pages.append(os.path.join(entry, child, "index.html"))
    if os.path.isfile(os.path.join(ROOT, "index.html")):
        pages.append("index.html")
    if len(pages) < PII_MIN_PAGES:
        fail("pii", f"지면이 {len(pages)}장뿐이다 — {PII_MIN_PAGES}장 이상이어야 «전체 섹터»다")
    #   자유 입력칸(글을 적는 칸)이 있는 지면은 모두 공용 로더(marker.js)를 쓴다 — 그 로더가 mask → guard 를
    #   차례로 불러 적는 동안 알리고 나갈 사본을 가린다. 검색·수치만 있는 지면(verify/ 같은 검사 내역)은 해당 없음.
    text_field = re.compile(r"<textarea|<input[^>]*type=[\"']text[\"']", re.I)
    uncovered, covered = [], 0
    for rel in pages:
        body = open(os.path.join(ROOT, rel), encoding="utf-8").read()
        has_field = bool(text_field.search(body))
        has_loader = "assets/marker.js" in body or (rel in SITE2_SHELL and "/assets/pii-mask.js" in body)
        if has_loader:
            covered += 1
        elif has_field:
            uncovered.append(rel)
    if uncovered:
        fail("pii", "자유 입력칸이 있는데 개인정보 마스킹을 함께 쓰지 않는 지면 " + str(len(uncovered)) + "장 — " + ", ".join(uncovered[:6]))
    if covered < PII_MIN_PAGES:
        fail("pii", f"공용 로더를 쓰는 지면이 {covered}장뿐이다 — {PII_MIN_PAGES}장 이상이어야 «전체 섹터»다")
    node = shutil.which("node")
    if not node:
        note("이 환경에는 node가 없어 개인정보 마스킹 시험 문장을 건너뛰었다 — 사본 동기·배선만 확인했다")
        return
    try:
        result = subprocess.run([node, os.path.join(ROOT, PII_RUNNER), src, os.path.join(ROOT, PII_GUARD)],
                                input=json.dumps({"cases": cases, "guardCases": gcases, "root": ROOT}),
                                capture_output=True, text=True, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("pii", f"시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("pii", f"시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    try:
        got = json.loads(result.stdout or "{}")
    except json.JSONDecodeError:
        fail("pii", "시험 결과를 읽지 못했다")
        return
    if got.get("error"):
        fail("pii", got["error"])
        return
    for cid, why in got.get("bad", []):
        fail("pii", f"{cid} — {why}")
    note(f"개인정보 마스킹 — 시험 {got.get('cases', 0)}문 · 지면 글 {got.get('corpus', 0)}문 오탐 {got.get('falsePos', 0)} · "
         f"지면 관문 {got.get('guard', 0)}문 · 지면 {covered}/{len(pages)}장 공용 로더(사본 3장 동기·비서·연동·마이덱 배선 포함)")


# ---------------------------------------------------------------- 3-8e) AUP-5 답 검사기 (2026-11-26)
#   assistant/answer-check.js — 답을 내보내기 전에 법정 수치를 data/legal-constants.json 과 대조하고,
#   자료실 장부(assets/tools.js)에 없는 주소를 지운다. 네 가지를 본다.
#     ① 규칙 생성물(supabase/functions/assistant-proxy/check-data.js)이 원천과 같은가(build_answer_check.py --check)
#        — legal-constants.json 에 새 값이 생겼는데 규칙 분류가 없으면 생성이 멈춘다(조용히 빠지지 않는다)
#     ② 서버 사본이 원본과 바이트까지 같은가
#     ③ 시험 문항(assistant/test/answer-check-cases.json) — 고쳐야 할 것은 고치고, 맞는 답·계산 중간값·기간은 그대로
#     ④ 오탐 0 — 자료실 지면 글(근거 조각·색인 글·법전) 8천여 문장이 하나도 바뀌지 않는가
ANSWER_CHECK_JS = "assistant/answer-check.js"
ANSWER_CHECK_SERVER = "supabase/functions/assistant-proxy/answer-check.js"
ANSWER_CHECK_CASES = "assistant/test/answer-check-cases.json"
ANSWER_CHECK_BUILDER = "ops/scripts/build_answer_check.py"
ANSWER_CHECK_RUNNER = "ops/scripts/answer_check_runner.cjs"


def answer_check_node() -> str:
    """node 실행 파일 — 다른 검사(scope·guard)와 같이 PATH 의 node 를 쓴다."""
    import shutil
    return shutil.which("node") or "node"


def run_answer_check_checks():
    src, server = os.path.join(ROOT, ANSWER_CHECK_JS), os.path.join(ROOT, ANSWER_CHECK_SERVER)
    if not os.path.exists(src) or not os.path.exists(server):
        fail("answercheck", f"{ANSWER_CHECK_JS} 또는 서버 사본 {ANSWER_CHECK_SERVER} 이 없다")
        return
    result = subprocess.run([sys.executable, os.path.join(ROOT, ANSWER_CHECK_BUILDER), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("answercheck", result.stdout.strip() or result.stderr.strip()[:300])
    with open(src, "rb") as a, open(server, "rb") as b:
        if a.read() != b.read():
            fail("answercheck", f"{ANSWER_CHECK_SERVER} 이 {ANSWER_CHECK_JS} 와 다르다 — cp {ANSWER_CHECK_JS} {ANSWER_CHECK_SERVER}")
    cases = (load_json(os.path.join(ROOT, ANSWER_CHECK_CASES))[0] or {}).get("cases", [])
    seen, bad_cases = set(), []
    for case in cases:
        cid = str(case.get("id") or "")
        if not cid or cid in seen:
            bad_cases.append(f"id 없음·중복: {cid or '(빈 값)'}")
        seen.add(cid)
        if not isinstance(case.get("answer"), str) or not isinstance(case.get("expect"), dict):
            bad_cases.append(f"{cid}: answer·expect 모양이 아니다")
    for one in bad_cases:
        fail("answercheck", one)
    try:
        result = subprocess.run([answer_check_node(), os.path.join(ROOT, ANSWER_CHECK_RUNNER), ROOT],
                                input=json.dumps({"cases": cases}), capture_output=True, text=True, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("answercheck", f"시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("answercheck", f"시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    got = json.loads(result.stdout or "{}")
    for cid, why in got.get("caseBad", []):
        fail("answercheck", f"문항 {cid} — {', '.join(why)}")
    corpus = got.get("corpus") or {}
    if corpus.get("changed"):
        sample = (corpus.get("sample") or [[]])[0]
        fail("answercheck", f"오탐 — 지면 글 {corpus.get('changed')}건이 바뀐다: {str(sample)[:120]}")
    note(f"비서 답 검사기 — 시험 {len(cases)}문 · 지면 글 {corpus.get('total', 0)}문 오탐 0 (규칙 원천 동기·서버 사본 동기 포함)")


# ---------------------------------------------------------------- 3-8f) AUP-6 질문 유형 판정기 (2026-11-26)
#   assistant/qtype.js — 질문을 계산·제도·안내·상담 진행 네 «답 틀» 로 나누고, prompt.ts 가 그 유형의 지시를 붙인다.
#     ① 서버 사본(supabase/functions/assistant-proxy/qtype.js)이 원본과 바이트까지 같은가
#     ② 시험 문장(assistant/test/qtype-cases.json)의 판정이 기대값(calc·policy·guide·counsel)과 같은가
#     ③ 성적표 문항(assistant/eval/items.jsonl)의 qtype 정답표와 견준 정확도 — 아래 문턱 아래면 실패
#     ④ 정답표(ops/eval/qtype-labels.json)가 문항과 1:1 인가(빠진 문항·없는 문항 0)
#     ⑤ prompt.ts 배선 — 네 유형이 다 있고, typeBrief 가 질문·앞 질문으로 유형을 골라 주는가
QTYPE_JS = "assistant/qtype.js"
QTYPE_SERVER = "supabase/functions/assistant-proxy/qtype.js"
QTYPE_CASES = "assistant/test/qtype-cases.json"
QTYPE_LABELS = "ops/eval/qtype-labels.json"
QTYPE_PROBE = "ops/scripts/qtype_probe.mjs"
QTYPE_TYPES = ("calc", "policy", "guide", "counsel")
QTYPE_MIN = {"train": 98.0, "test": 85.0, "all": 90.0, "type": 80.0}


def run_qtype_checks():
    src, server = os.path.join(ROOT, QTYPE_JS), os.path.join(ROOT, QTYPE_SERVER)
    if not os.path.exists(src) or not os.path.exists(server):
        fail("qtype", f"{QTYPE_JS} 또는 서버 사본 {QTYPE_SERVER} 이 없다")
        return
    with open(src, "rb") as a, open(server, "rb") as b:
        if a.read() != b.read():
            fail("qtype", f"{QTYPE_SERVER} 이 {QTYPE_JS} 와 다르다 — cp {QTYPE_JS} {QTYPE_SERVER}")
    cases = (load_json(os.path.join(ROOT, QTYPE_CASES))[0] or {}).get("cases", [])
    if len(cases) < 20:
        fail("qtype", f"시험 문장이 {len(cases)}개뿐이다 — 20개 이상 있어야 판정기를 지킬 수 있다")
    labels_path = os.path.join(ROOT, QTYPE_LABELS)
    labels = (load_json(labels_path)[0] or {}).get("labels") or {}
    items_path = os.path.join(ROOT, EVAL_ITEMS)
    if not os.path.exists(items_path):
        fail("qtype", f"{EVAL_ITEMS} 이 없다 — python3 ops/eval/build_items.py")
        return
    with open(items_path, encoding="utf-8") as fh:
        items = [json.loads(line) for line in fh if line.strip()]
    answerable = {it["id"] for it in items if not it.get("refuse")}
    bad_types = {k: v for k, v in labels.items() if v not in QTYPE_TYPES}
    if bad_types:
        fail("qtype", f"정답표에 없는 유형이 있다: {', '.join(f'{k}={v}' for k, v in list(bad_types.items())[:3])}")
    missing = sorted(answerable - set(labels))
    extra = sorted(set(labels) - answerable)
    if missing:
        fail("qtype", f"정답표에 빠진 문항 {len(missing)}개: {', '.join(missing[:5])}")
    if extra:
        fail("qtype", f"문항에 없는 정답표 항목 {len(extra)}개: {', '.join(extra[:5])}")
    # CI 의 정적 검사 노드는 20 — TypeScript 를 불러오는 옵션이 없으므로 러너는 판정기(JS)만 돌리고,
    # prompt.ts 배선은 아래에서 글자로 본다.
    prompt_ts = os.path.join(ROOT, "supabase", "functions", "assistant-proxy", "prompt.ts")
    prompt_txt = open(prompt_ts, encoding="utf-8").read() if os.path.exists(prompt_ts) else ""
    index_ts = os.path.join(ROOT, "supabase", "functions", "assistant-proxy", "index.ts")
    index_txt = open(index_ts, encoding="utf-8").read() if os.path.exists(index_ts) else ""
    eval_mjs = os.path.join(ROOT, "ops", "eval", "aup_eval.mjs")
    eval_txt = open(eval_mjs, encoding="utf-8").read() if os.path.exists(eval_mjs) else ""
    if "import './qtype.js';" not in prompt_txt:
        fail("qtype", "prompt.ts 가 qtype.js(서버 사본)를 부르지 않는다")
    for t in QTYPE_TYPES:
        if not re.search(r"\n  " + t + r": \[", prompt_txt):
            fail("qtype", f"prompt.ts 의 TYPE_TXT 에 «{t}» 답 틀이 없다")
    if "결론·핵심 숫자·한 줄 답을 첫 문장에 먼저" not in prompt_txt:
        fail("qtype", "prompt.ts 의 SYS 에 «첫 문장에 결론» 원칙이 없다")
    if "export function typeBrief" not in prompt_txt or "QTYPE.check(question, prev)" not in prompt_txt:
        fail("qtype", "prompt.ts 에 typeBrief(질문·앞 질문 → 유형) 가 없다")
    if "typeBrief(question, prev)" not in index_txt:
        fail("qtype", "index.ts(라이브 서버)가 typeBrief 로 유형별 답 틀을 붙이지 않는다")
    if "P.typeBrief(" not in eval_txt:
        fail("qtype", "성적표 러너(aup_eval.mjs)가 라이브와 같은 typeBrief 를 쓰지 않는다")
    try:
        result = subprocess.run(["node", os.path.join(ROOT, QTYPE_PROBE), ROOT],
                                capture_output=True, text=True, timeout=180)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("qtype", f"판정기 시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("qtype", f"판정기 시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    got = json.loads(result.stdout or "{}")
    for q, want, verdict, scores in got.get("cases", []):
        fail("qtype", f"시험 문장 «{q[:40]}» — 기대 {want}, 판정 {verdict} ({scores})")
    sp = got.get("splits") or {}

    def rate(key):
        s = sp.get(key) or {}
        return (100.0 * s["ok"] / s["n"]) if s.get("n") else None
    train, test = rate("train"), rate("test")
    n_all = (sp.get("train") or {}).get("n", 0) + (sp.get("test") or {}).get("n", 0)
    ok_all = (sp.get("train") or {}).get("ok", 0) + (sp.get("test") or {}).get("ok", 0)
    all_rate = (100.0 * ok_all / n_all) if n_all else None
    for key, value, floor in (("훈련", train, QTYPE_MIN["train"]), ("시험", test, QTYPE_MIN["test"]), ("전체", all_rate, QTYPE_MIN["all"])):
        if value is not None and value < floor:
            miss = (sp.get("train" if key == "훈련" else "test") or {}).get("miss") or []
            fail("qtype", f"{key} 갈래 판정 정확도 {round(value, 1)}% < {floor}% — " + ", ".join(f"{m[0]} 기대 {m[1]}·판정 {m[2]}" for m in miss[:3]))
    for t in QTYPE_TYPES:
        value = rate("type:" + t)
        if value is not None and value < QTYPE_MIN["type"]:
            fail("qtype", f"«{t}» 유형 판정 정확도 {round(value, 1)}% < {QTYPE_MIN['type']}%")
    note(f"질문 유형 판정기 — 시험 {len(cases)}문 · 성적표 {n_all}문 정확도 훈련 {round(train, 1) if train is not None else '—'}%"
         f"·시험 {round(test, 1) if test is not None else '—'}%·전체 {round(all_rate, 1) if all_rate is not None else '—'}%"
         f" (서버 사본 동기·prompt.ts 배선 글자 확인 포함)")


# ---------------------------------------------------------------- 3-8g) 앞단 라우터 · 결정론적 계산 툴 (2026-11-30)
#   assistant/router.js — LLM 을 부르기 전에 질문을 거절·계산·상담 세 갈래로 나눈다.
#   assistant/calc-tools.js — 확정 계산은 법정 산식으로 바로 답한다(LLM 호출 0).
#     ① 서버 사본(router.js·calc-tools.js)이 원본과 바이트까지 같은가
#     ② 값 사본(supabase/functions/assistant-proxy/calc-data.js)이 원천(legal-constants.json·calc-tables.json)과 같은가
#     ③ 시험 문항(assistant/test/router-cases.json) — 30문 이상·id 중복 0·세 갈래가 다 있는가
#     ④ 시험 실행 — 갈래·툴·완결 여부·수치·답 문구·답 검사기 통과, 계산 값이 법정 수치와 같은가
#     ⑤ index.ts 배선 — 라우터가 키를 꺼내기 전에 돌고, 거절은 즉시·계산은 provider 'calc' 로 답하는가
ROUTER_JS = "assistant/router.js"
ROUTER_CALC_JS = "assistant/calc-tools.js"
# 라우터에 넘길 앞 질문 고르기 — 두 서버(자료실 index.ts·일다리 desk-ask.js)가 같은 파일을 쓴다(2026-12-04).
ROUTER_PREV_JS = "assistant/router-prev.js"
ROUTER_REWRITE_JS = "assistant/rewrite.js"
ROUTER_PREV_CASES = "assistant/test/router-prev-cases.json"
ROUTER_PROXY_DIR = os.path.join("supabase", "functions", "assistant-proxy")
ROUTER_CASES = "assistant/test/router-cases.json"
ROUTER_PROBE = "ops/scripts/router_probe.mjs"
ROUTER_DATA_BUILDER = "ops/scripts/build_calc_data.py"


def run_router_checks():
    import shutil
    pairs = [
        (ROUTER_JS, os.path.join(ROUTER_PROXY_DIR, "router.js")),
        (ROUTER_CALC_JS, os.path.join(ROUTER_PROXY_DIR, "calc-tools.js")),
        (ROUTER_PREV_JS, os.path.join(ROUTER_PROXY_DIR, "router-prev.js")),
        (ROUTER_REWRITE_JS, os.path.join(ROUTER_PROXY_DIR, "rewrite.js")),
    ]
    for src_rel, dst_rel in pairs:
        src, dst = os.path.join(ROOT, src_rel), os.path.join(ROOT, dst_rel)
        if not os.path.exists(src) or not os.path.exists(dst):
            fail("router", f"{src_rel} 또는 서버 사본 {dst_rel} 이 없다")
            return
        with open(src, "rb") as a, open(dst, "rb") as b:
            if a.read() != b.read():
                fail("router", f"{dst_rel} 이 {src_rel} 과 다르다 — cp {src_rel} {dst_rel}")

    result = subprocess.run([sys.executable, os.path.join(ROOT, ROUTER_DATA_BUILDER), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("router", result.stdout.strip() or result.stderr.strip()[:300])

    document, error = load_json(os.path.join(ROOT, ROUTER_CASES))
    if error:
        fail("router", f"{ROUTER_CASES}: {error}")
        return
    cases = (document or {}).get("cases", [])
    if len(cases) < 30:
        fail("router", f"시험 문항이 {len(cases)}개뿐이다 — 30개 이상이어야 라우터를 지킬 수 있다")
    seen, dup = set(), []
    for case in cases:
        cid = str(case.get("id") or "")
        if not cid or cid in seen:
            dup.append(cid or "(빈 값)")
        seen.add(cid)
        if case.get("expect") not in ("refusal", "calc", "consult"):
            fail("router", f"문항 {cid}: expect 는 refusal·calc·consult 중 하나여야 한다")
        if not isinstance(case.get("q"), str) or len(case.get("q", "")) < 2:
            fail("router", f"문항 {cid}: 질문이 비어 있다")
    if dup:
        fail("router", f"문항 id 가 없거나 겹친다: {', '.join(dup[:3])}")
    for kind in ("refusal", "calc", "consult"):
        if not any(c.get("expect") == kind for c in cases):
            fail("router", f"시험 문항에 «{kind}» 갈래가 하나도 없다")

    try:
        result = subprocess.run([shutil.which("node") or "node", os.path.join(ROOT, ROUTER_PROBE), ROOT],
                                capture_output=True, text=True, timeout=240)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("router", f"시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("router", f"시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    try:
        got = json.loads(result.stdout or "{}")
    except json.JSONDecodeError:
        fail("router", f"시험 출력을 읽지 못했다 — {result.stdout[:120]}")
        return
    for case_id, q, why in got.get("cases", []):
        fail("router", f"문항 {case_id} «{q[:32]}» — {why}")
    for one in got.get("prev", []):
        fail("router", "앞 질문 고르기 — " + one)
    for one in got.get("constants", []):
        fail("router", f"법정 수치 대조 — {one}")
    for one in got.get("answerCheck", []):
        fail("router", f"거절 판정 — {one}")

    index_txt = open(os.path.join(ROOT, os.path.join(ROUTER_PROXY_DIR, "index.ts")), encoding="utf-8").read()
    for need in ("import './router.js';", "import './calc-tools.js';", "import './calc-data.js';",
                 "import './router-prev.js';", "import './rewrite.js';"):
        if need not in index_txt:
            fail("router", f"index.ts 가 {need} 를 싣지 않는다")
    if "ROUTER.check(question" not in index_txt:
        fail("router", "index.ts 가 라우터를 부르지 않는다")
    elif index_txt.find("ROUTER.check(question") > index_txt.find("const row = await getKeyRow(userId)"):
        fail("router", "index.ts 가 키를 꺼낸 뒤에 라우터를 부른다 — 거절·계산은 모델·키 없이 먼저 끝나야 한다")
    # 라우터에 «늘» 앞 질문을 넘기면 앞 턴의 확정 금액을 물려받는다(2026-12-03 실측). 고른 값만 넘긴다.
    if "PREV.prevFor(question" not in index_txt:
        fail("router", "index.ts 가 router-prev.js(제 주제 없는 짧은 물음에만 앞 질문)를 쓰지 않는다")
    if "ROUTER.check(question, { prev: prevCalc })" not in index_txt:
        fail("router", "index.ts 가 라우터에 고른 앞 질문(prevCalc)을 넘기지 않는다")
    desk_txt = open(os.path.join(ROOT, "functions", "api", "desk-ask.js"), encoding="utf-8").read()
    for need in ("import '../../assistant/router-prev.js';", "PREV.prevFor(q, prevAll, REWRITE)", "{ prev: prevCalc }"):
        if need not in desk_txt:
            fail("router", f"functions/api/desk-ask.js 에 «{need}» 배선이 없다(두 서버가 같은 규칙을 써야 한다)")
    for need in ("provider: 'calc'", "qtype: 'calc'", "streamFixed(", "lane.context"):
        if need not in index_txt:
            fail("router", f"index.ts 에 «{need}» 배선이 없다")
    # 화면 — 계산 툴이 낸 답을 그냥 본문으로만 뿌리지 않고 «계산 결과 · 법정 산식» 꼬리표를 달며,
    #   서버가 보낸 provider 를 받아 두는지(거절·계산이 어느 관문에서 나왔는지 화면에도 남긴다).
    page_txt = open(os.path.join(ROOT, "assets", "assistant.js"), encoding="utf-8").read()
    for need in ("계산 결과 · 법정 산식", "turn.provider = "):
        if need not in page_txt:
            fail("router", f"assets/assistant.js 에 «{need}» 배선이 없다")
    counts = got.get("counts") or {}
    prev_info = got.get("prevInfo") or {}
    note(f"앞단 라우터 — 시험 {len(cases)}문(거절 {counts.get('refusals', 0)}·계산 {counts.get('calcs', 0)}·상담 {counts.get('consults', 0)}) · "
         f"앞 질문 고르기 {counts.get('prevCases', 0)}문(앞 턴 금액 물려받기 {'막힘' if not prev_info.get('gatedAmount') else '샘'} · "
         f"규칙 안 태우면 {'샘' if prev_info.get('baselineAmount') else '안 샘'}) · "
         f"계산 값이 법정 수치와 같음 · 서버 사본 동기·index.ts 배선 확인")


# ---------------------------------------------------------------- 3-8g-2) FTN-4 후처리·법정수치 검증기 JS 판 (2026-12-22)
#   assistant/postcheck.js — ops/ftn/postcheck.py 핵심 로직의 JS 이식(ZeroGPU 4B 갈래 전용).
#     ① 서버 사본(assistant-proxy/postcheck.js)이 원본과 바이트까지 같은가
#     ② JS 자기시험 ops/scripts/postcheck_probe.mjs — Python 판 시험 36건에 대응(저장본 5판 회귀 포함)
#     ③ functions/api/desk-ask.js 배선 — splitRefs 직후·reply.model === ZEROGPU_MODEL 갈래에만 적용, flags 표면화
POSTCHECK_JS = "assistant/postcheck.js"
POSTCHECK_PROBE = "ops/scripts/postcheck_probe.mjs"


def run_postcheck_checks():
    import shutil
    src = os.path.join(ROOT, POSTCHECK_JS)
    dst = os.path.join(ROOT, ROUTER_PROXY_DIR, "postcheck.js")
    if not os.path.exists(src) or not os.path.exists(dst):
        fail("postcheck", f"{POSTCHECK_JS} 또는 서버 사본이 없다")
        return
    with open(src, "rb") as a, open(dst, "rb") as b:
        if a.read() != b.read():
            fail("postcheck", f"{ROUTER_PROXY_DIR}/postcheck.js 이 {POSTCHECK_JS} 와 다르다 — cp {POSTCHECK_JS} {ROUTER_PROXY_DIR}/postcheck.js")
    try:
        result = subprocess.run([shutil.which("node") or "node", os.path.join(ROOT, POSTCHECK_PROBE), ROOT],
                                capture_output=True, text=True, timeout=240)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("postcheck", f"시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("postcheck", f"시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    try:
        got = json.loads(result.stdout or "{}")
    except json.JSONDecodeError:
        fail("postcheck", f"시험 출력을 읽지 못했다 — {result.stdout[:120]}")
        return
    for name, why in got.get("failed", []):
        fail("postcheck", f"{name} — {why}")
    if got.get("tests", 0) < 36:
        fail("postcheck", f"시험이 {got.get('tests', 0)}건뿐이다 — 36건 이상이어야 한다")
    desk_txt = open(os.path.join(ROOT, "functions", "api", "desk-ask.js"), encoding="utf-8").read()
    if "import '../../assistant/postcheck.js';" not in desk_txt:
        fail("postcheck", "functions/api/desk-ask.js 가 postcheck.js 를 싣지 않는다")
    if "POSTCHECK.postcheckAnswer(" not in desk_txt:
        fail("postcheck", "functions/api/desk-ask.js 가 POSTCHECK.postcheckAnswer 를 부르지 않는다")
    if "reply.model === ZEROGPU_MODEL && POSTCHECK" not in desk_txt:
        fail("postcheck", "desk-ask.js postcheck 가 ZeroGPU 갈래에만 걸리지 않는다")
    if "postcheck = { changed: pc.changed, flags: pc.flags" not in desk_txt or "...(postcheck ? { postcheck } : {})" not in desk_txt:
        fail("postcheck", "desk-ask.js 응답에 postcheck flags 표면화가 없다")
    note(f"FTN-4 후처리 JS 판 — 시험 {got.get('passed', 0)}/{got.get('tests', 0)}건 · 서버 사본 동기 · desk-ask ZeroGPU 갈래 배선")


# ---------------------------------------------------------------- 3-8h) 근거 첫자리 문턱 (2026-12-13)
#   assistant/chunks.js 의 evidence(field: true — 일다리 화면·실측 러너)가 «선참조 지도가 집은 섹터»를
#   언제 근거 1번 자리에 세우고 언제 내리는지 시험한다.
#     · 지도 1순위는 지도의 판단으로 존중한다.
#     · 2순위 이하는 검색 1위 점수의 절반 이상일 때만 지도 순위를 따른다(훨씬 낮으면 검색 차례).
#     · 검색 결과가 아예 없는 섹터는 «검색이 반대한 것»이 아니므로 지도 순위를 지킨다.
#     · 배경 개념 조각(theory·translator·labor)은 앞자리를 갖지 않는다.
#   시험 문항 assistant/test/chunks-cases.json — 라이브 없이 글자 규칙만 돈다(네트워크 0).
CHUNKS_CASES = "assistant/test/chunks-cases.json"
CHUNKS_PROBE = "ops/scripts/chunks_probe.mjs"


def run_chunks_checks():
    import shutil
    document, error = load_json(os.path.join(ROOT, CHUNKS_CASES))
    if error:
        fail("chunks", f"{CHUNKS_CASES}: {error}")
        return
    cases = (document or {}).get("cases", [])
    if len(cases) < 3:
        fail("chunks", f"근거 첫자리 시험 문항이 {len(cases)}개뿐이다 — 3개 이상이어야 문턱을 지킬 수 있다")
    seen, dup = set(), []
    for case in cases:
        cid = str(case.get("id") or "")
        if not cid or cid in seen:
            dup.append(cid or "(빈 값)")
        seen.add(cid)
        if not isinstance(case.get("q"), str) or len(case.get("q", "")) < 2:
            fail("chunks", f"문항 {cid}: 질문이 비어 있다")
        if not (case.get("expect_first") or case.get("expect_within")):
            fail("chunks", f"문항 {cid}: expect_first 나 expect_within 중 하나는 있어야 한다")
    if dup:
        fail("chunks", f"문항 id 가 없거나 겹친다: {', '.join(dup[:3])}")

    try:
        result = subprocess.run([shutil.which("node") or "node", os.path.join(ROOT, CHUNKS_PROBE), ROOT],
                                capture_output=True, text=True, timeout=240)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("chunks", f"시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("chunks", f"시험 실행 오류 — {result.stderr.strip()[:200]}")
        return
    try:
        got = json.loads(result.stdout or "{}")
    except json.JSONDecodeError:
        fail("chunks", f"시험 출력을 읽지 못했다 — {result.stdout[:120]}")
        return
    for case_id, q, why in got.get("cases", []):
        fail("chunks", f"문항 {case_id} «{q[:32]}» — {why}")
    note(f"근거 첫자리 문턱 — 시험 {len(cases)}문(지도 1순위 존중·2순위 이하 검색 절반 문턱·검색에 없는 섹터 유지·배경 개념 조각 뒤로)")


# ---------------------------------------------------------------- 3-8d) AUP-2 성적표 문항 (2026-11-25)
#   assistant/eval/items.jsonl — 비서 주간 시험 문항. 모델 호출 없이 모양만 본다(CI 무료).
#     ① 원천(사연셋·seed·범위/보안 시험)에서 다시 만든 것과 같은가(ops/eval/build_items.py --check)
#     ② 문항 번호 중복 0 · 같은 질문 중복 0 · 필수 칸 · 정답 섹터가 장부에 있는가
#     ③ 수치 문항의 must 가 data/legal-constants.json 에 실제로 있는 경로인가
#     ④ 개인정보 모양(전화·메일·주민등록번호) 0 — 문항은 전부 합성 문장이어야 한다
EVAL_ITEMS = "assistant/eval/items.jsonl"
EVAL_PII = re.compile(r"01[016789]-?\d{3,4}-?\d{4}|[\w.+-]+@[\w-]+\.[\w.]+|\d{6}-?[1-4]\d{6}")


REWRITE_RUNNER = r"""
const R = require(process.argv[1]); const fs = require('fs');
const rows = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const out = { changed: [], followup: 0, rewritten: 0, alone: 0 };
for (const it of rows) {
  if (it.type === 'followup' && (it.ctx || []).length) { out.followup++; if (R.rewrite(it.q, it.ctx).q !== it.q) out.rewritten++; continue; }
  if ((it.ctx || []).length) continue;
  out.alone++;
  if (R.rewrite(it.q, ['최저임금이 올해 얼마예요?']).q !== it.q) out.changed.push(it.q);
}
process.stdout.write(JSON.stringify(out));
"""


def run_eval_items_checks():
    path = os.path.join(ROOT, EVAL_ITEMS)
    if not os.path.exists(path):
        fail("eval", f"{EVAL_ITEMS} 이 없다 — python3 ops/eval/build_items.py")
        return
    result = subprocess.run([sys.executable, os.path.join(ROOT, "ops", "eval", "build_items.py"), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("eval", result.stdout.strip() or result.stderr.strip()[:200])
    tools = open(os.path.join(ROOT, "assets", "tools.js"), encoding="utf-8").read()
    sector_ids = set(re.findall(r"\bid\s*:\s*'([a-z0-9-]+)'", tools))
    legal = load_json(os.path.join(ROOT, LEGAL_SOURCE))[0] or {}
    groups = legal.get("groups", {})
    ids, qs, n = set(), set(), 0
    with open(path, encoding="utf-8") as fh:
        for line_no, line in enumerate(fh, 1):
            if not line.strip():
                continue
            n += 1
            try:
                it = json.loads(line)
            except json.JSONDecodeError as exc:
                fail("eval", f"{EVAL_ITEMS}:{line_no} JSON 오류 — {exc.msg}")
                continue
            for key in ("id", "type", "q", "expect_sectors", "must", "refuse", "split"):
                if key not in it:
                    fail("eval", f"{EVAL_ITEMS}:{line_no} «{key}» 칸이 없다")
            if it.get("id") in ids:
                fail("eval", f"{EVAL_ITEMS}:{line_no} 문항 번호 {it.get('id')} 중복")
            ids.add(it.get("id"))
            q = re.sub(r"\s+", " ", str(it.get("q", ""))).strip()
            key = (q, tuple(it.get("ctx") or []))
            if key in qs:
                fail("eval", f"{EVAL_ITEMS}:{line_no} 같은 질문이 두 번 — «{q[:30]}»")
            qs.add(key)
            for sid in it.get("expect_sectors", []) + it.get("exclude", []) + it.get("support", []):
                if sid not in sector_ids:
                    fail("eval", f"{EVAL_ITEMS}:{line_no} 장부에 없는 섹터 «{sid}»")
            for ptr in it.get("must", []):
                g, _, k = str(ptr).partition(".")
                if k not in (groups.get(g, {}).get("values") or {}):
                    fail("eval", f"{EVAL_ITEMS}:{line_no} 법정 수치 원천에 없는 경로 «{ptr}»")
            if EVAL_PII.search(json.dumps(it, ensure_ascii=False)):
                fail("eval", f"{EVAL_ITEMS}:{line_no} 개인정보 모양이 들어 있다")
    note(f"AUP-2 성적표 문항 — {n}문 (원천 동기·번호/질문 중복·섹터·수치 경로·개인정보 모양)")

    # AUP-3 근거 조각 — 원천 동기 · 길이(서버 근거 상한 400자) · 자료실 안 주소 · 섹터 장부
    #   · 같은 원천(src)이 두 번 나오면 chunks.js 의 find() 가 뒤의 것을 «중복»으로 버려 조각이 조용히 사라진다.
    #   · 찾기 낱말(k)이 2자 미만이면 아무 질문에나 걸려 엉뚱한 조각이 붙는다(2026-11-30).
    result = subprocess.run([sys.executable, os.path.join(ROOT, "ops", "scripts", "build_chunks.py"), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("eval", result.stdout.strip() or result.stderr.strip()[:200])
    chunks = (load_json(os.path.join(ROOT, "assistant", "data", "chunks.json"))[0] or {}).get("chunks", [])
    seen_src = {}
    for c in chunks:
        if len(c.get("x", "")) > 400:
            fail("eval", f"근거 조각 {c.get('i')} 이 400자를 넘는다(서버가 잘라 숫자가 빠질 수 있다)")
        if not re.match(r"^\./[a-z0-9-]+/", c.get("u", "")):
            fail("eval", f"근거 조각 {c.get('i')} 주소가 자료실 안 주소가 아니다 «{c.get('u')}»")
        if c.get("s") not in sector_ids:
            fail("eval", f"근거 조각 {c.get('i')} 섹터 «{c.get('s')}» 가 장부에 없다")
        src = str(c.get("src") or "")
        if not src:
            fail("eval", f"근거 조각 {c.get('i')} 에 원천(src)이 없다")
        elif src in seen_src:
            fail("eval", f"근거 조각 {c.get('i')} 와 {seen_src[src]} 의 원천이 같다 «{src}» — 뒤 조각이 검색에서 숨어 버린다")
        else:
            seen_src[src] = c.get("i")
        for word in c.get("k") or []:
            if len(str(word)) < 2 and str(word) not in ("떼",):     # «얼마 떼요?»의 «떼» 만 1자 허용
                fail("eval", f"근거 조각 {c.get('i')} 의 찾기 낱말 «{word}» 이 너무 짧다(2자 이상)")
    sectors_covered = len({c.get("s") for c in chunks})
    note(f"AUP-3 근거 조각 — {len(chunks)}개 · 섹터 {sectors_covered}곳 (원천 동기·400자·주소·섹터·원천 중복·찾기 낱말)")

    # AUP-7 뜻 벡터 — 섹터·조각을 공개 임베딩 모델로 미리 임베딩한 정적 파일.
    #   모델이 없어도 볼 수 있는 것만 본다: 지금 색인·조각과 번호가 맞는가, 차원·라이선스·크기,
    #   질의 임베딩 주소(provider)의 모양. 만든 뒤 색인을 고치고 다시 만들지 않으면 여기서 걸린다.
    result = subprocess.run([sys.executable, os.path.join(ROOT, "ops", "scripts", "build_semantic_vectors.py"), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("eval", result.stdout.strip() or result.stderr.strip()[:200])
    vec_doc = load_json(os.path.join(ROOT, "assistant", "data", "semantic-vectors.json"))[0] or {}
    if vec_doc and str(vec_doc.get("license", "")) not in ("MIT", "Apache-2.0", "CC-BY-4.0", "CC0-1.0"):
        fail("eval", f"뜻 벡터의 모델 라이선스 «{vec_doc.get('license')}» 는 재가공 허용으로 확인된 것이 아니다")
    note(f"AUP-7 뜻 벡터 — 섹터 {len(vec_doc.get('sectors') or {})} · 조각 {len(vec_doc.get('chunks') or {})} "
         f"({vec_doc.get('model')}, {vec_doc.get('license')}, 질의 경로 {'켜짐' if vec_doc.get('provider') else '꺼짐'})")

    # AUP-4 이어지는 질문 다시 쓰기(assistant/rewrite.js) — ① 이어지는 질문 문항은 앞 질문 낱말로 이어 붙는가
    # ② 혼자 서는 문항(그 밖 전부)은 앞 질문이 있어도 한 글자도 바뀌지 않는가(오탐 0 — 잘못 붙이면 검색이 흐려진다)
    try:
        result = subprocess.run(["node", "-e", REWRITE_RUNNER, os.path.join(ROOT, "assistant", "rewrite.js"), path],
                                capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("eval", f"이어지는 질문 다시 쓰기 시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        fail("eval", f"다시 쓰기 실행 오류 — {result.stderr.strip()[:200]}")
        return
    got = json.loads(result.stdout or "{}")
    for q in got.get("changed", []):
        fail("eval", f"다시 쓰기 오탐 — 혼자 서는 질문 «{q[:40]}» 에 앞 질문 낱말이 붙는다")
    fol, done = got.get("followup", 0), got.get("rewritten", 0)
    if fol and done * 10 < fol * 9:
        fail("eval", f"이어지는 질문 {fol}문 중 {done}문만 다시 써진다(90% 미만) — assistant/rewrite.js")
    note(f"AUP-4 다시 쓰기 — 이어지는 질문 {done}/{fol}문 이어 붙음 · 혼자 서는 질문 {got.get('alone', 0)}문 오탐 0")


# ---------------------------------------------------------------- 3-8e) G-AUP 판정기 (2026-11-27)
#   ops/eval/gaup_gate.py — 성적표(보고서 JSON)를 다섯 기준으로 판정하는 독립 스크립트.
#   판정기가 조용히 고장나면 «관문을 넘었나»를 아무도 모른 채 지나간다 — 두 가지만 본다.
#     ① 자기시험(--self-test)이 통과하는가 — 스크립트 안의 통과·불합격·보류 세 케이스
#     ② 러너와의 칸 계약 — 판정기가 읽는 칸(REPORT_KEYS)이 성적표 러너(aup_eval.mjs summarize)가
#        내는 칸에 전부 있는가. 러너가 이름을 바꾸면 판정기는 조용히 «재지 않음»으로 흘러 보류(hold)가 된다.
GAUP_GATE = os.path.join("ops", "eval", "gaup_gate.py")


def run_gaup_checks():
    gate = os.path.join(ROOT, GAUP_GATE)
    if not os.path.exists(gate):
        fail("gaup", f"{GAUP_GATE} 이 없다 — 관문 판정을 사람이 숫자로 대조하게 된다")
        return
    try:
        result = subprocess.run([sys.executable, gate, "--self-test"],
                                capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.TimeoutExpired) as exc:
        fail("gaup", f"판정기 자기시험을 돌리지 못했다 ({exc})")
        return
    if result.returncode != 0:
        last = (result.stdout.strip().splitlines() or ["(출력 없음)"])[-1]
        fail("gaup", f"판정기 자기시험이 실패했다 — {last[:200]}")

    # 칸 계약 — 판정기의 REPORT_KEYS 를 그 스크립트에서 그대로 읽어(사본을 두지 않는다) 러너의 집계와 맞대어 본다.
    keys = []
    try:
        import importlib.util
        spec = importlib.util.spec_from_file_location("gaup_gate", gate)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        keys = list(getattr(mod, "REPORT_KEYS", ()) or ())
    except Exception as exc:  # 판정기 자체가 불러지지 않는 경우
        fail("gaup", f"판정기를 불러 칸 목록을 읽지 못했다 ({exc})")
        return
    if not keys:
        fail("gaup", "판정기에 REPORT_KEYS(읽는 칸 목록)가 없다")
        return
    eval_path = os.path.join(ROOT, "ops", "eval", "aup_eval.mjs")
    if not os.path.exists(eval_path):
        fail("gaup", "성적표 러너(ops/eval/aup_eval.mjs)가 없다 — 계약을 확인할 수 없다")
        return
    txt = open(eval_path, encoding="utf-8").read()
    m = re.search(r"function summarize\(rows\) \{(?P<body>.*?)\n\}\n", txt, re.S)
    if not m:
        fail("gaup", "성적표 러너에서 summarize 집계를 찾지 못했다 — 계약을 확인하지 못한다")
        return
    ret = re.search(r"return \{(?P<ret>.*?)\n  \};", m.group("body"), re.S)
    if not ret:
        fail("gaup", "성적표 러너 summarize 의 반환(칸 목록)을 찾지 못했다")
        return
    # 칸 이름은 한 줄에 여러 개씩 오기도 한다(예: `cite_rate: …, numbers_rate: …, numbers_n: …`).
    # 그래서 줄 머리만이 아니라 «이름 + 콜론»을 전부 줍는다 — 있는지만 보면 되므로 안쪽 사전 칸이 섞여도 무해하다.
    have = set(re.findall(r"([a-z0-9_]+):", ret.group("ret")))
    if len(have) < 20:
        fail("gaup", f"성적표 러너의 칸을 {len(have)}개만 읽었다 — 집계 모양이 바뀌었으면 이 검사를 함께 고친다")
        return
    missing = [k for k in keys if k not in have]
    if missing:
        fail("gaup", "판정기가 읽는 칸이 성적표 러너에 없다: " + ", ".join(missing))
    note(f"G-AUP 판정기 — 자기시험 통과 · 러너와 같은 칸 {len(keys)}개(러너 집계 칸 {len(have)}개 중)")


# ---------------------------------------------------------------- 3-8b) FTN-1 문답집 후보 (2026-11-28)
#   FTN-1 재료(학습 후보)는 ① 원천과 동기된 생성 파일인가 ② 시험(test) 문항과 2-gram으로
#   겹치지 않는가 ③ 개인정보 모양 0 인가를 배포 전에 본다. 모양·판정 기준은 ops/ftn/README.md.
FTN_COLLECT = os.path.join("ops", "ftn", "collect.py")
FTN_OVERLAP = os.path.join("ops", "ftn", "overlap_check.py")
FTN_CANDIDATES = os.path.join("ops", "ftn", "dataset", "candidates.jsonl")
FTN_SPLIT = os.path.join("ops", "ftn", "split.py")
FTN_DRAFTS = os.path.join("ops", "ftn", "work", "drafts.jsonl")
FTN_MIN_ITEMS = 600      # FTN-1 목표 600~1,000문의 아래끝
FTN_MIN_REFUSAL = 0.12   # 거절 유형 최소 비율(초안 배분 15%)


def run_ftn_checks():
    if not os.path.exists(os.path.join(ROOT, FTN_COLLECT)):
        fail("ftn", f"{FTN_COLLECT} 이 없다 — FTN-1 재료 수집기")
        return
    result = subprocess.run([sys.executable, os.path.join(ROOT, FTN_COLLECT), "--check"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("ftn", (result.stdout.strip() or result.stderr.strip())[:200])
        return
    result = subprocess.run([sys.executable, os.path.join(ROOT, FTN_OVERLAP), "--self-test"],
                            capture_output=True, text=True)
    if result.returncode != 0:
        last = (result.stdout.strip().splitlines() or ["(출력 없음)"])[-1]
        fail("ftn", f"겹침 검사기 자기시험 실패 — {last[:200]}")
    result = subprocess.run([sys.executable, os.path.join(ROOT, FTN_OVERLAP)],
                            capture_output=True, text=True)
    if result.returncode != 0:
        fail("ftn", (result.stdout.strip().splitlines() or ["(겹침 검사 실패)"])[-1][:200])
    n = 0
    ids = set()
    with open(os.path.join(ROOT, FTN_CANDIDATES), encoding="utf-8") as fh:
        for line_no, line in enumerate(fh, 1):
            if not line.strip():
                continue
            n += 1
            try:
                it = json.loads(line)
            except json.JSONDecodeError as exc:
                fail("ftn", f"{FTN_CANDIDATES}:{line_no} JSON 오류 — {exc.msg}")
                continue
            for key in ("schema", "id", "source", "q", "expect_sectors", "evidence", "needs"):
                if key not in it:
                    fail("ftn", f"{FTN_CANDIDATES}:{line_no} «{key}» 칸이 없다")
            if it.get("schema") != "witw-ftn-candidates/1.0.0":
                fail("ftn", f"{FTN_CANDIDATES}:{line_no} schema 값이 다르다 — {it.get('schema')}")
            if it.get("id") in ids:
                fail("ftn", f"{FTN_CANDIDATES}:{line_no} 후보 번호 {it.get('id')} 중복")
            ids.add(it.get("id"))
            if EVAL_PII.search(json.dumps(it, ensure_ascii=False)):
                fail("ftn", f"{FTN_CANDIDATES}:{line_no} 개인정보 모양이 들어 있다")
    styles = {}
    with open(os.path.join(ROOT, FTN_CANDIDATES), encoding="utf-8") as fh:
        for line in fh:
            if line.strip():
                styles[json.loads(line).get("style")] = styles.get(json.loads(line).get("style"), 0) + 1
    if n < FTN_MIN_ITEMS:
        fail("ftn", f"후보가 {n}건뿐이다 — FTN-1 목표 600~1,000문(지금 기준 {FTN_MIN_ITEMS}건 이상)")
    refusal_ratio = styles.get("거절", 0) / max(n, 1)
    if refusal_ratio < FTN_MIN_REFUSAL:
        fail("ftn", f"거절 유형이 {refusal_ratio:.1%} — 초안 배분 15%에 맞춰 {FTN_MIN_REFUSAL:.0%} 이상이어야 한다")
    missing = [s for s in ("설명", "계산", "자료 안내", "상담 진행", "거절") if not styles.get(s)]
    if missing:
        fail("ftn", "후보에 없는 답 유형: " + ", ".join(missing))
    # 초안 미리보기 — 초안(work/drafts.jsonl)이 있으면 지금 상태와 같은지 본다(없으면 건너뛴다).
    split_py = os.path.join(ROOT, FTN_SPLIT)
    drafts = os.path.join(ROOT, FTN_DRAFTS)
    if os.path.exists(drafts) and os.path.exists(split_py):
        result = subprocess.run([sys.executable, split_py, "--check"], capture_output=True, text=True)
        if result.returncode != 0:
            fail("ftn", (result.stdout.strip().splitlines() or ["(분할 미리보기 검사 실패)"])[-1][:220])
        else:
            note("FTN-1 초안 미리보기 — train/valid/눈검수 표본이 초안과 동기(모두 status=draft)")
    note(f"FTN-1 문답집 후보 — {n}건 (원천 동기·시험 문항 겹침 0·칸·개인정보 모양·유형 균형)")
    check_ftn_refs_one_based()
    check_ftn_citation_balance()


def shaded_banned(citation, shaped, info, record):
    """«답이 부른 자료» 로 더한 인용이 빼야 할 섹터(theory·parsons·dacum·grad·library)인지 — 회귀 감시.

    v18 은 이 자리에서 theory·dacum 을 끌어와 «빼야 할 자료 인용 0» 을 두 문항 깨뜨렸다(§9-5 ②).
    초안이 스스로 적은 `refs` 는 이론 질문의 정답일 수 있으므로 더하기(`mentioned`)만 본다.
    """
    banned = set(info.get("exclude") or citation.EXCLUDE_SECTORS)
    bodies = {n: body for n, body in citation.evidence_blocks(record.get("input", ""))}
    where = {old + 1: new + 1 for new, old in enumerate(info.get("order") or [])}
    out = []
    for before in info.get("mentioned") or []:
        body = bodies.get(before, "")
        if citation.sector_of(body) in banned:
            out.append(where.get(before, before))
    return out


def check_ftn_citation_balance():
    """학습 답의 인용 번호가 «한 자리»에 몰리지 않는지 본다(FTN-4 v17 회귀).

    v17 은 답 248문 중 172문에서 `e1` 만 인용했다 — 학습 답의 인용이 `e1` 283건(81%)에 몰려
    있었기 때문이다. 지금은 `ops/ftn/train/citation.py` 가 근거 순서를 섞고 번호를 다시 매겨
    정답 번호가 자리마다 고르게 퍼진다. 조립 산출물은 저장소에 넣지 않으므로(2MB),
    확정 문답에 같은 함수를 그대로 걸어 센다.
    """
    sys.path.insert(0, os.path.join(ROOT, "ops", "ftn", "train"))
    try:
        import citation
    except Exception as exc:  # noqa: BLE001
        fail("ftn", f"citation.py 를 싣지 못했다 — {type(exc).__name__}: {exc}")
        return
    counts, rows, permuted = {}, 0, 0
    banned_added = []
    for name in ("train.jsonl", "valid.jsonl"):
        path = os.path.join(ROOT, "mlc", "qa", name)
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                if not line.strip():
                    continue
                record = json.loads(line)
                shaped, info = citation.apply(record)
                rows += 1
                permuted += 1 if info["permuted"] else 0
                for num in shaded_banned(citation, shaped, info, record):
                    banned_added.append(f"{record.get('id')}:e{num}")
                for num in shaped.get("refs") or []:
                    counts[f"e{num}"] = counts.get(f"e{num}", 0) + 1
    if banned_added:
        fail("ftn", "«답이 부른 자료» 인용 확정이 빼야 할 섹터를 더했다(FTN-4 v18 회귀) — "
                   + ", ".join(banned_added[:5]))
        return
    total = sum(counts.values())
    if not rows:
        return
    if not total:
        fail("ftn", f"확정 문답 {rows}건에 인용이 하나도 없다 — citation.apply 를 확인한다")
        return
    top = max(counts.values())
    share = round(top / total, 3)
    if share >= 0.5:
        fail("ftn", f"학습 답의 인용이 한 자리에 몰렸다(최다 {share:.0%}) — 근거 순서 섞기(citation.apply)가 꺼졌다")
        return
    if rows and permuted < rows // 3:
        fail("ftn", f"순서를 섞은 문답이 {permuted}/{rows}건뿐이다 — 근거가 하나뿐인 거절 문답 말고도 섞여야 한다")
        return
    note(f"FTN 근거 고르기 — 인용 {total}건이 자리마다 퍼짐(최다 {share:.0%} · 순서 섞음 {permuted}/{rows}건 · "
         f"{dict(sorted(counts.items()))})")


def check_ftn_refs_one_based():
    """확정 문답(490건)의 인용 줄이 «1부터» 번호를 그대로 쓰는지 본다(FTN-4 회귀).

    `sft_format.refs_list()` 가 `refs`(1-based)에 +1 을 더하면 모든 정답 인용이 한 칸 밀려
    `e1` 이 0건이 된다(v16 이 그렇게 학습됐다). 학습 답을 조립하는 함수를 그대로 불러
    확정 문답에 `e1` 이 있고 근거 목록 밖 번호·`e0` 이 없는지 확인한다.
    """
    train_dir = os.path.join(ROOT, "ops", "ftn", "train")
    if train_dir not in sys.path:
        sys.path.insert(0, train_dir)
    try:
        import sft_format
    except Exception as exc:  # noqa: BLE001 — 원인이 무엇이든 학습 입력 조립이 깨진 것이다
        fail("ftn", f"sft_format.py 를 싣지 못했다 — {type(exc).__name__}: {exc}")
        return
    counts, rows = {}, 0
    for name in ("train.jsonl", "valid.jsonl"):
        path = os.path.join(ROOT, "mlc", "qa", name)
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                if not line.strip():
                    continue
                record = json.loads(line)
                bodies = sft_format.parse_input(record.get("input", ""))[2]
                for num in sft_format.refs_list(record.get("refs"), len(bodies)):
                    key = f"e{num}"
                    counts[key] = counts.get(key, 0) + 1
                rows += 1
    if not rows:
        fail("ftn", "확정 문답(mlc/qa/train.jsonl·valid.jsonl)이 비었다 — 인용 번호를 볼 수 없다")
        return
    if "e0" in counts:
        fail("ftn", "인용 줄에 e0 이 있다 — 번호가 0부터 세어지고 있다(FTN-4 밀림)")
    if "e1" not in counts:
        fail("ftn", "확정 문답의 인용 줄에 e1 이 하나도 없다 — 인용 번호가 한 칸 밀렸다(FTN-4)")
    note(f"FTN 인용 번호 — 1부터 그대로(e1 {counts.get('e1', 0)} · e2 {counts.get('e2', 0)} · "
         f"e3 {counts.get('e3', 0)} · e4 {counts.get('e4', 0)}) · 문답 {rows}건")


# ---------------------------------------------------------------- 섹터 연관 지도·미리 받기 (대기열 1-③, 2026-11-30)
#   data/sector-affinity.json 은 build_sector_affinity.py 가 섹터 장부·플로우 시너지·제도 지식 그래프에서
#   결정적으로 굽는다. 원천(섹터·연결 짝·태그)을 고치고 지도를 다시 굽지 않으면, 화면이 옛 동선을 미리 받는다.
#   그래서 ① 저장본 = 지금 원천인지(--check) ② 점수·이동 기록·가드레일 시험(ops/tests/linkload_cases.cjs)과
#   진짜 지도의 정합성(양쪽 줄 대칭·이은 짝이 다 실렸는지) ③ 화면이 실제로 이 파일을 부르는지(core.js 배선)를 본다.
PRELOAD_BUILDER = "ops/scripts/build_sector_affinity.py"
PRELOAD_DATA = "data/sector-affinity.json"
PRELOAD_CASES = "ops/tests/linkload_cases.cjs"
PRELOAD_JS = "assets/linkload.js"


def run_preload_checks():
    builder = os.path.join(ROOT, PRELOAD_BUILDER)
    data = os.path.join(ROOT, PRELOAD_DATA)
    cases = os.path.join(ROOT, PRELOAD_CASES)
    script = os.path.join(ROOT, PRELOAD_JS)
    core = os.path.join(ROOT, "assets", "core.js")
    for path in (builder, data, cases, script, core):
        if not os.path.exists(path):
            fail("preload", f"{rel(path)} 이 없다 — 섹터 연관 지도·미리 받기 한 벌이 빠졌다")
            return
    result = subprocess.run([sys.executable, builder, "--check"], capture_output=True, text=True)
    if result.returncode != 0:
        fail("preload", (result.stdout.strip().splitlines() or ["(연관 지도 대조 실패)"])[-1][:220])
        return
    try:
        runner = subprocess.run([answer_check_node(), cases], capture_output=True, text=True)
    except FileNotFoundError:
        note("이 환경에는 node가 없어 미리 받기 시험을 건너뛰었다 — CI(ubuntu)에서는 그대로 돈다")
        return
    if runner.returncode != 0:
        head = (runner.stderr or runner.stdout or "").strip().splitlines()
        fail("preload", "미리 받기 시험 실패 — " + (" / ".join(head[:3])[:220]))
        return
    core_text = open(core, encoding="utf-8").read()
    if "assets/linkload.js" not in core_text:
        fail("preload", "assets/core.js 가 linkload.js 를 부르지 않는다 — 미리 받기가 화면에 붙지 않는다")
    js_text = open(script, encoding="utf-8").read()
    if "data/sector-affinity.json" not in js_text:
        fail("preload", f"{PRELOAD_JS} 가 {PRELOAD_DATA} 를 읽지 않는다")
    note((runner.stdout.strip().splitlines() or ["미리 받기 검사 통과"])[-1][:180])


# ---------------------------------------------------------------- 제도·법령 지식 그래프 (독자 트랙 2)
#   assistant/data/graph.json 은 build_graph.py 가 py 의 원천(index·policy·law·first-year·kdt·flow·cert)에서
#   결정적으로 만든다. 원천을 고치고 그래프를 다시 만들지 않으면 저장본이 낡아, 비서가 옛 관계를 말한다.
#   그래서 ① 저장본 = 지금 원천인지(--check) ② 회귀 케이스 36건이 모두 통과하는지를 배포 전에 본다.
GRAPH_BUILDER = "assistant/scripts/build_graph.py"
GRAPH_CASES = "assistant/scripts/graph_cases.cjs"


def run_graph_checks():
    import shutil
    builder = os.path.join(ROOT, GRAPH_BUILDER)
    cases = os.path.join(ROOT, GRAPH_CASES)
    if not os.path.exists(builder) or not os.path.exists(os.path.join(ROOT, "assistant/data/graph.json")):
        fail("graph", f"{GRAPH_BUILDER} 또는 assistant/data/graph.json 이 없다")
        return
    result = subprocess.run([sys.executable, builder, "--check"], capture_output=True, text=True)
    if result.returncode != 0:
        fail("graph", (result.stdout.strip().splitlines() or ["(그래프 대조 실패)"])[-1][:220])
    elif not os.path.exists(cases):
        fail("graph", f"{GRAPH_CASES} 가 없다 — 회귀 케이스 러너")
    else:
        try:
            runner = subprocess.run([answer_check_node(), cases], capture_output=True, text=True)
        except FileNotFoundError:
            note("이 환경에는 node가 없어 그래프 회귀 케이스를 건너뛰었다 — CI(ubuntu)에서는 그대로 돈다")
            return
        if runner.returncode != 0 and "Cannot find module" in (runner.stderr or "") and not shutil.which("node"):
            note("이 환경에는 node가 없어 그래프 회귀 케이스를 건너뛰었다 — CI(ubuntu)에서는 그대로 돈다")
        elif runner.returncode != 0:
            head = (runner.stderr or runner.stdout or "").strip().splitlines()
            fail("graph", "그래프 회귀 케이스 실패 — " + (" / ".join(head[:3])[:220]))
        else:
            note((runner.stdout.strip().splitlines() or ["그래프 회귀 검사 통과"])[-1][:160])

    # 배선 — 비서 화면이 그래프를 실제로 받고 부르는가, 서버가 그 줄을 지침에 넣는가.
    #   모듈만 있고 화면이 안 부르면 사용자는 아무 것도 달라지지 않는다(독자 트랙 2 남은 일).
    page = open(os.path.join(ROOT, "assets", "assistant.js"), encoding="utf-8").read()
    for need in ("assistant/graph.js", "assistant/data/graph.json", "window.JCGraph.query(", "window.JCGraph.merge("):
        if need not in page:
            fail("graph", f"assets/assistant.js 에 «{need}» 배선이 없다")
    proxy = open(os.path.join(ROOT, ROUTER_PROXY_DIR, "index.ts"), encoding="utf-8").read()
    for need in ("function cleanGraph", "cleanGraph(body.graph)", "■ 연관 제도·법령"):
        if need not in proxy:
            fail("graph", f"assistant-proxy/index.ts 에 «{need}» 배선이 없다")
    # 다리(일다리)도 같은 그래프·앞단을 타는가 — 2026-12-03 이식. 모듈만 두고 화면·서버가 안 부르면
    # 사용자는 달라진 것을 느끼지 못한다(비서에 있던 것을 옮겼다는 착각).
    desk = open(os.path.join(ROOT, "desk", "app.js"), encoding="utf-8").read()
    for need in ("assistant/rewrite.js", "JCAssistRewrite", "assistant/graph.js", "assistant/data/graph.json",
                 "window.JCGraph.merge(", "setQueryVector", "body.map", "body.route", "body.graph = "):
        if need not in desk:
            fail("graph", f"desk/app.js 에 «{need}» 배선이 없다")
    desk_ask = open(os.path.join(ROOT, "functions", "api", "desk-ask.js"), encoding="utf-8").read()
    for need in ("function cleanGraph", "cleanGraph(body.graph)", "■ 연관 제도·법령"):
        if need not in desk_ask:
            fail("graph", f"functions/api/desk-ask.js 에 «{need}» 배선이 없다")
    note("지식 그래프 배선 — assets/assistant.js·desk/app.js 가 모듈·데이터를 받아 query/merge 로 부르고, "
         "index.ts·functions/api/desk-ask.js 가 cleanGraph 로 지침에 싣는다")



# ---------------------------------------------------------------- 3-9) 공용 법정 수치 단일 원천 (2026-11-22)
#   최저임금·구직급여 상한·4대보험 요율처럼 여러 섹터가 함께 쓰는 수치가 섹터마다 따로 박혀 있으면,
#   해가 바뀔 때 한 곳만 고치고 나머지가 옛 숫자로 남는다 — 상담에서 그대로 잘못 안내된다.
#   그래서 값은 data/legal-constants.json 한 곳에만 두고, 이 검사가 배포 전에 네 가지를 본다.
#     ① 원천의 모양 — 값마다 출처·적용기간·확인일이 있고, 적용기간이 오늘을 품는가
#     ② 파생값 — 월 환산(시급×209)·구직급여 상한(기초일액×60%) 같은 식이 실제 값과 맞는가
#     ③ 화면에 실리는 사본 — assets/legal-constants.js가 원천과 같은가(생성기 --check)
#     ④ 섹터가 그 값을 실제로 읽는가 + 화면 글·데이터에 박힌 금액이 원천과 같은가
LEGAL_SOURCE = "data/legal-constants.json"
LEGAL_JS = "assets/legal-constants.js"
LEGAL_BUILDER = "ops/scripts/build_legal_constants.py"
LEGAL_SCAN_EXT = (".html", ".js", ".json")
LEGAL_EXPR = re.compile(r"[A-Za-z][A-Za-z0-9_.]*")
# 파생식에 쓸 수 있는 내림 함수 — 원 단위 미만을 버리는 법정 금액(예: floor(baseDailyCap*rate))에만 쓴다.
LEGAL_FUNCS = {"floor": math.floor}


def legal_number_forms(value):
    """금액이 화면에 적힐 수 있는 모양 — 「10,320」과 「10320」. 금액이 아니면 빈 목록."""
    if not isinstance(value, int):
        return []
    return [f"{value:,}", str(value)]


def legal_hits(text, value):
    """글 안에서 그 금액이 낱말 경계로 나온 자리. 2,156,880 속의 156 같은 오탐을 막는다."""
    hits = []
    for form in legal_number_forms(value):
        start = 0
        while True:
            at = text.find(form, start)
            if at < 0:
                break
            before = text[at - 1] if at else ""
            after = text[at + len(form)] if at + len(form) < len(text) else ""
            if before not in "0123456789," and after not in "0123456789,":
                hits.append(at)
            start = at + 1
    return hits


def legal_pointer(document, pointer):
    """'wage.hourly' 같은 자리를 따라간다. 없으면 (None, False)."""
    node = document
    for part in pointer.split("."):
        if isinstance(node, dict) and part in node:
            node = node[part]
        elif isinstance(node, list) and part.isdigit() and int(part) < len(node):
            node = node[int(part)]
        else:
            return None, False
    return node, True


def legal_display(number):
    """검사 메시지에 쓸 숫자 표기 — 금액은 쉼표로, 요율은 있는 그대로."""
    if isinstance(number, int) or (isinstance(number, float) and abs(number) >= 1000 and abs(number - round(number)) < 1e-9):
        return f"{number:,.0f}"
    return f"{number:.6g}"


def legal_derived_value(expression, group_key, index):
    """'hourly*monthlyHours'·'minimumWage.hourly*8*floorRate' 같은 식을 값으로 계산한다."""
    def swap(match):
        name = match.group(0)
        if name in LEGAL_FUNCS and expression[match.end():].lstrip().startswith("("):
            return name
        key = name if "." in name else f"{group_key}.{name}"
        if key not in index:
            raise KeyError(name)
        return repr(index[key])
    body = LEGAL_EXPR.sub(swap, expression)
    return eval(body, {"__builtins__": {}}, dict(LEGAL_FUNCS))   # 숫자·사칙연산·floor()만 남긴 식이다


def run_legal_checks():
    document, error = load_json(os.path.join(ROOT, LEGAL_SOURCE))
    if error:
        fail("legal", f"{LEGAL_SOURCE}: {error}")
        return
    for key in ("schema_version", "updated_at", "title", "notice", "sources", "groups"):
        if key not in document:
            fail("legal", f"{LEGAL_SOURCE}: 필수 키 '{key}'가 없다")
    if not re.fullmatch(r"\d+\.\d+\.\d+", str(document.get("schema_version", ""))):
        fail("legal", f"{LEGAL_SOURCE}: schema_version이 'MAJOR.MINOR.PATCH' 형식이 아니다")
    if not is_date(document.get("updated_at")):
        fail("legal", f"{LEGAL_SOURCE}: updated_at이 YYYY-MM-DD가 아니다")

    today = datetime.now(KST).date()
    sources = document.get("sources") or {}
    if not isinstance(sources, dict) or not sources:
        fail("legal", f"{LEGAL_SOURCE}: sources가 비어 있다")
        sources = {}
    for sid, source in sources.items():
        for key in ("name", "url", "checked_at", "rights"):
            if not str((source or {}).get(key) or "").strip():
                fail("legal", f"{LEGAL_SOURCE}: 출처 {sid}에 '{key}'가 없다")
        if not str(source.get("url") or "").startswith("https://"):
            fail("legal", f"{LEGAL_SOURCE}: 출처 {sid}의 url이 https가 아니다")
        if not is_date(source.get("checked_at")):
            fail("legal", f"{LEGAL_SOURCE}: 출처 {sid}의 확인일(checked_at)이 YYYY-MM-DD가 아니다")

    groups = document.get("groups") or {}
    if not isinstance(groups, dict) or not groups:
        fail("legal", f"{LEGAL_SOURCE}: groups가 비어 있다")
        return

    index, scanned = {}, []
    checked_values = 0
    for group_key, group in groups.items():
        label = group.get("label") or group_key
        applies = group.get("applies") or {}
        for key in ("from", "to"):
            if not is_date(applies.get(key)):
                fail("legal", f"{label}: 적용기간(applies.{key})이 YYYY-MM-DD가 아니다")
        if is_date(applies.get("from")) and is_date(applies.get("to")):
            start = datetime.fromisoformat(applies["from"]).date()
            end = datetime.fromisoformat(applies["to"]).date()
            if start > end:
                fail("legal", f"{label}: 적용기간의 시작({applies.get('from')})이 끝({applies.get('to')})보다 뒤다")
            elif start > today:
                fail("legal", f"{label}: 적용기간이 아직 시작하지 않았다({applies.get('from')}) — 배포하면 아직 아닌 값을 현행으로 안내한다")
            elif end < today:
                fail("legal", f"{label}: 적용기간이 {applies.get('to')}에 끝났다 — 새 고시·요율로 갱신해야 한다")
        source_id = group.get("source")
        if source_id is not None and source_id not in sources:
            fail("legal", f"{label}: 출처 '{source_id}'가 sources에 없다")
        values = group.get("values") or {}
        if not values:
            fail("legal", f"{label}: values가 비어 있다")
        for value_key, spec in values.items():
            checked_values += 1
            value = (spec or {}).get("value")
            if not isinstance(value, (int, float)) or isinstance(value, bool):
                fail("legal", f"{label}.{value_key}: 값이 숫자가 아니다")
                continue
            if not str((spec or {}).get("unit") or "").strip():
                fail("legal", f"{label}.{value_key}: 단위(unit)가 없다")
            if spec.get("source") is not None and spec["source"] not in sources:
                fail("legal", f"{label}.{value_key}: 출처 '{spec['source']}'가 sources에 없다")
            index[f"{group_key}.{value_key}"] = value
            own = spec.get("applies") or {}
            for key in ("from", "to"):
                if own and not is_date(own.get(key)):
                    fail("legal", f"{label}.{value_key}: 적용기간(applies.{key})이 YYYY-MM-DD가 아니다")
            if own and is_date(own.get("from")) and is_date(own.get("to")):
                start = datetime.fromisoformat(own["from"]).date()
                end = datetime.fromisoformat(own["to"]).date()
                if not start <= today <= end:
                    fail("legal", f"{label}.{value_key}: 적용기간({own.get('from')}~{own.get('to')})이 오늘(KST {today}) 밖이다")

    # ② 파생값 — 사람이 셈한 값이 식과 어긋나는지(월 환산 209시간·상한 60% 같은 것)
    for group_key, group in groups.items():
        for value_key, spec in (group.get("values") or {}).items():
            expression = (spec or {}).get("derived")
            if not expression:
                continue
            value = index.get(f"{group_key}.{value_key}")
            if not isinstance(value, (int, float)):
                continue
            try:
                computed = legal_derived_value(expression, group_key, index)
            except KeyError as exc:
                fail("legal", f"{group.get('label')}.{value_key}: 파생식 '{expression}'이 가리키는 '{exc.args[0]}'가 없다")
                continue
            except (SyntaxError, ZeroDivisionError, TypeError):
                fail("legal", f"{group.get('label')}.{value_key}: 파생식 '{expression}'을 계산하지 못했다")
                continue
            if abs(computed - value) > max(1e-6, abs(value) * 1e-9):
                fail("legal", f"{group.get('label')}.{value_key}: 값 {legal_display(value)}이 파생식 {expression} = {legal_display(computed)}와 다르다")

    # ③ 화면에 실리는 사본 — 생성 파일이 원천과 같은가
    if not os.path.exists(os.path.join(ROOT, LEGAL_JS)):
        fail("legal", f"{LEGAL_JS}가 없다 — python3 {LEGAL_BUILDER} 로 만든다")
    else:
        try:
            result = subprocess.run([sys.executable, LEGAL_BUILDER, "--check"], cwd=ROOT,
                                    capture_output=True, text=True)
        except OSError as exc:
            fail("legal", f"{LEGAL_BUILDER}를 실행하지 못했다 — {exc}")
        else:
            if result.returncode != 0:
                detail = (result.stderr or result.stdout or "").strip().splitlines()
                fail("legal", f"{LEGAL_JS}: 원천과 다르다 — {detail[0] if detail else '생성기 --check 실패'}")

    # ④ 섹터가 그 값을 읽는가 / 박힌 금액이 같은가
    declared = set()          # ("group.value", 파일) — 이 수치를 적어도 된다고 밝힌 자리
    ordered_sectors = set()   # 스크립트 차례를 이미 본 섹터
    read_files = 0
    for group_key, group in groups.items():
        label = group.get("label") or group_key
        for consumer in group.get("consumers") or []:
            kind = consumer.get("kind")
            name = consumer.get("file")
            qualified = f"{label} {consumer.get('value') or ''}".strip()
            if kind not in ("js-read", "json", "text", "mention"):
                fail("legal", f"{label}: 소비 방법 '{kind}'를 알 수 없다(js-read·json·text·mention 중 하나)")
                continue
            if not name or not os.path.exists(os.path.join(ROOT, name)):
                fail("legal", f"{label}: 소비하는 파일 '{name}'가 없다")
                continue
            if kind == "js-read":
                raw = open(os.path.join(ROOT, name), encoding="utf-8").read()
                read_files += 1
                paths = consumer.get("paths") or []
                if not paths:
                    fail("legal", f"{label}: js-read '{name}'에 paths가 없다")
                for path in paths:
                    if path not in raw:
                        fail("legal", f"{label}: {name}이 '{path}'를 읽지 않는다 — 값을 JC_LEGAL에서 가져와야 한다")
                    else:
                        declared.add((path, name))
                if name.endswith(".js") and not name.startswith("assets/"):
                    sector = name.split("/")[0]
                    if sector in ordered_sectors:
                        continue
                    ordered_sectors.add(sector)
                    html_path = os.path.join(ROOT, sector, "index.html")
                    if not os.path.exists(html_path):
                        continue
                    raw_html = open(html_path, encoding="utf-8").read()
                    at_legal = raw_html.find("legal-constants.js")
                    if at_legal < 0:
                        fail("legal", f"{sector}/index.html이 assets/legal-constants.js를 불러오지 않는다 — {name}이 읽을 값이 없다")
                        continue
                    at_self = raw_html.find(os.path.basename(name))
                    if 0 <= at_self < at_legal:
                        fail("legal", f"{sector}/index.html에서 {os.path.basename(name)}가 legal-constants.js보다 먼저 불린다 — 값을 읽기 전에 돈다")
                continue
            value_path = consumer.get("value") or ""
            if value_path not in index:
                fail("legal", f"{label}: 소비 항목의 값 '{value_path}'가 groups에 없다")
                continue
            declared.add((value_path, name))
            expected = index[value_path]
            if kind == "json":
                pointer = consumer.get("pointer") or ""
                data, data_error = load_json(os.path.join(ROOT, name))
                if data_error:
                    fail("legal", f"{label}: {name}을 읽지 못했다 — {data_error}")
                    continue
                got, found = legal_pointer(data, pointer)
                if not found:
                    fail("legal", f"{label}: {name}에 '{pointer}' 자리가 없다")
                elif not isinstance(got, (int, float)) or isinstance(got, bool):
                    fail("legal", f"{label}: {name} '{pointer}'가 숫자가 아니다({got!r})")
                elif abs(got - expected) > max(1e-9, abs(expected) * 1e-9):
                    fail("legal", f"{label}: {name} '{pointer}'가 {legal_display(got)}인데 원천 값은 {legal_display(expected)}이다")
                continue
            raw = open(os.path.join(ROOT, name), encoding="utf-8").read()
            if kind == "mention":
                if not legal_hits(raw, expected):
                    fail("legal", f"{label}: {name}에 {expected:,}원이 없다 — 원천이 바뀌었으면 이 글도 함께 고친다")
                continue
            pattern = consumer.get("pattern") or ""
            try:
                compiled = re.compile(pattern)
            except re.error as exc:
                fail("legal", f"{label}: {name}의 찾기 모양이 잘못됐다 — {exc}")
                continue
            matches = list(compiled.finditer(raw))
            if not matches:
                fail("legal", f"{label}: {name}에서 「{pattern}」을 찾지 못했다 — 글이 바뀌었으면 이 자리도 함께 고친다")
            for match in matches:
                digits = (match.group(1) if match.groups() else match.group(0)).replace(",", "").strip()
                try:
                    number = float(digits)
                except ValueError:
                    fail("legal", f"{label}: {name}에서 「{match.group(0)}」의 숫자를 읽지 못했다")
                    continue
                if consumer.get("percent"):
                    number = number / 100
                number = number * float(consumer.get("scale") or 1)
                if abs(number - expected) > max(1e-9, abs(expected) * 1e-9):
                    fail("legal", f"{label}: {name}에 「{match.group(0)}」이라 적혀 있는데 원천 값은 {legal_display(expected)}이다")

    # ⑤ 원천에 없는 자리에 박힌 금액 — 새 섹터가 숫자를 손으로 적으면 여기서 걸린다
    scan = document.get("scan") or {}
    dirs = scan.get("dirs") or []
    orphan = 0
    scanned_files = 0
    for dirname in dirs:
        base = os.path.join(ROOT, dirname)
        if not os.path.isdir(base):
            fail("legal", f"{LEGAL_SOURCE}: scan.dirs의 '{dirname}' 폴더가 없다")
            continue
        for dirpath, _dirnames, filenames in os.walk(base):
            for filename in sorted(filenames):
                if not filename.endswith(LEGAL_SCAN_EXT):
                    continue
                full = os.path.join(dirpath, filename)
                name = rel(full)
                if name == LEGAL_JS:
                    continue                      # 생성된 사본은 원천에서 나온다
                try:
                    raw = open(full, encoding="utf-8").read()
                except OSError:
                    continue
                scanned_files += 1
                for value_path in index:
                    value = index[value_path]
                    spec_group, spec_key = value_path.split(".", 1)
                    spec = ((groups[spec_group].get("values") or {}).get(spec_key) or {})
                    if not spec.get("scan"):
                        continue                  # 요율·기준시간·연도는 오탐이 많아 글자로 찾지 않는다
                    if not legal_hits(raw, value):
                        continue
                    if (value_path, name) in declared:
                        continue
                    orphan += 1
                    fail("legal", f"{name}: {value:,}원이 단일 원천 밖에 박혀 있다 — JC_LEGAL에서 읽거나 {LEGAL_SOURCE}의 consumers에 이 자리를 적는다")
                    break

    note(f"공용 법정 수치 — group {len(groups)}개 · 값 {checked_values}개 · 출처 {len(sources)}곳 · "
         f"섹터가 읽는 자리 {read_files}곳 · 스캔 {scanned_files}개 파일에서 원천 밖 금액 {orphan}건")


# ---------------------------------------------------------------- 3-12) 자가 면역 점검 (2026-11-30)
#   죽은 링크·마감 경과·기준연도 노후를 찾는 ops/scripts/immune_check.py 의 저장본이 자기 안에서 맞는지.
#    ① 판정 규칙 자기시험(네트워크 0) — 죽은 것·봇 차단·일시 오류를 섞지 않는가
#    ② 설정(config.json)의 원천 파일이 실제로 있는가, 허용표에는 이유와 날짜가 있는가
#    ③ 리포트(report.json)의 요약 숫자가 목록 길이와 같은가, 큐의 종류가 정해진 것뿐인가
#    ④ queue.md·state.json·ops/TODO.md 요약 줄이 리포트와 같은 수를 말하는가
#   실제 URL 생존 점검은 여기서 하지 않는다 — 외부 사이트 응답에 머지가 흔들리지 않게,
#   live 점검은 .github/workflows/immune-weekly.yml(주 1회)과 손 실행이 맡는다.
IMMUNE_CONFIG = "ops/immune/config.json"
IMMUNE_REPORT = "ops/immune/report.json"
IMMUNE_QUEUE = "ops/immune/queue.md"
IMMUNE_STATE = "ops/immune/state.json"
IMMUNE_SCRIPT = "ops/scripts/immune_check.py"
IMMUNE_TODO_BEGIN = "<!-- immune:begin (자동 생성 — ops/scripts/immune_check.py --apply) -->"
IMMUNE_TODO_END = "<!-- immune:end -->"
IMMUNE_KINDS = {"dead_link", "link_error", "link_timeout", "link_blocked", "year_stale", "year_expiring",
                "deadline_closed", "deadline_expiring", "deadline_feed", "freshness_stale", "freshness_warn", "link_moved"}


def run_immune_checks():
    script = os.path.join(ROOT, IMMUNE_SCRIPT)
    if not os.path.exists(script):
        fail("immune", f"{IMMUNE_SCRIPT} 가 없다")
        return
    result = subprocess.run([sys.executable, script, "--self-test"], capture_output=True, text=True)
    if result.returncode != 0:
        lines = (result.stdout + result.stderr).strip().splitlines()
        fail("immune", "판정 규칙 자기시험 실패 — " + (lines[-1] if lines else "이유 없음")[:200])

    config, error = load_json(os.path.join(ROOT, IMMUNE_CONFIG))
    if error or not isinstance(config, dict):
        fail("immune", f"{IMMUNE_CONFIG} 를 읽지 못했다: {error}")
        return
    if config.get("schema") != "jobcounsel.immune.config.v1":
        fail("immune", f"설정 schema 가 다르다: {config.get('schema')!r}")
    for source in (config.get("deadline_sources") or []) + (config.get("year_sources") or []):
        if not os.path.exists(os.path.join(ROOT, str(source.get("path", "")))):
            fail("immune", f"점검 원천이 없다: {source.get('path')}")
    for host in config.get("allowlist_hosts") or []:
        if not (host.get("host") and host.get("reason") and host.get("since")):
            fail("immune", f"허용표에 이유·날짜 없는 줄: {host}")
    policy = config.get("queue_policy") or {}
    for kind, reason in (policy.get("notice_kinds") or {}).items():
        if kind not in IMMUNE_KINDS:
            fail("immune", f"queue_policy 에 모르는 종류: {kind}")
        if not isinstance(reason, str) or not reason.strip():
            fail("immune", f"queue_policy 알림에 이유가 없다: {kind}")
    feed_age = policy.get("deadline_feed_max_age_days")
    if feed_age is not None and (not isinstance(feed_age, int) or feed_age < 0):
        fail("immune", f"deadline_feed_max_age_days 가 이상하다: {feed_age!r}")
    for host in config.get("moved_stay_hosts") or []:
        if not (host.get("host") and host.get("reason") and host.get("since")):
            fail("immune", f"넘김을 그대로 두는 곳에 이유·날짜 없는 줄: {host}")

    report, error = load_json(os.path.join(ROOT, IMMUNE_REPORT))
    if error or not isinstance(report, dict):
        fail("immune", f"{IMMUNE_REPORT} 를 읽지 못했다: {error} — python3 ops/scripts/immune_check.py --live --apply 로 만든다")
        return
    summary = report.get("summary") or {}
    urls = report.get("urls") or []
    queue = report.get("queue") or []
    notices = report.get("notices") or []
    deadlines = report.get("deadlines") or []
    if report.get("schema") != "jobcounsel.immune.report.v1":
        fail("immune", f"리포트 schema 가 다르다: {report.get('schema')!r}")
    checks = [
        (summary.get("urls_total"), len(urls), "URL"),
        (summary.get("queue_items"), len(queue), "수리 큐"),
        (summary.get("notices_total", len(notices)), len(notices), "확인함"),
        (summary.get("years_scanned"), len(report.get("years") or []), "기준연도"),
        (summary.get("freshness_scanned"), len(report.get("freshness") or []), "신선도"),
        (summary.get("deadlines_scanned"),
         sum(int(feed.get("scanned", 0)) for feed in report.get("deadline_feeds") or []) + len([row for row in deadlines if not row.get("auto_refresh") and not row.get("schedule")]),
         "마감"),
    ]
    for got, want, label in checks:
        if got != want:
            fail("immune", f"리포트 요약과 목록이 어긋난다 — {label} {got} ≠ {want}")
    for item in queue:
        if item.get("kind") not in IMMUNE_KINDS:
            fail("immune", f"모르는 수리 큐 종류: {item.get('kind')}")
        if not (item.get("target") and item.get("action")):
            fail("immune", f"수리 큐 줄에 대상·할 일이 빠졌다: {item}")
    for item in notices:
        if item.get("kind") not in IMMUNE_KINDS:
            fail("immune", f"모르는 알림 종류: {item.get('kind')}")
        if not (item.get("target") and item.get("evidence") and item.get("reason")):
            fail("immune", f"알림 줄에 대상·근거·이유가 빠졌다: {item}")
    generated = str(report.get("generated_at") or "")[:10]
    try:
        stamp = datetime.strptime(generated, "%Y-%m-%d").date()
        age = (datetime.now(KST).date() - stamp).days
        if age > 45:
            note(f"자가 면역 리포트가 {age}일 지났다 — immune-weekly 가 도는지 확인하고 다시 돌린다")
        elif age < -1:
            fail("immune", f"리포트 날짜가 미래다: {generated}")
    except ValueError:
        fail("immune", f"리포트 날짜 모양이 이상하다: {generated!r}")

    queue_path = os.path.join(ROOT, IMMUNE_QUEUE)
    if not os.path.exists(queue_path):
        fail("immune", f"{IMMUNE_QUEUE} 가 없다")
    else:
        with open(queue_path, encoding="utf-8") as fh:
            text = fh.read()
        if f"수리 큐 {summary.get('queue_items')}건" not in text:
            fail("immune", "queue.md 머리줄의 「수리 큐 N건」이 리포트와 다르다")
        if text.count("- [ ] ") < len([item for item in queue if item["kind"] != "deadline_feed"]):
            fail("immune", "queue.md 에 리포트의 수리 항목이 덜 적혔다")

    state, error = load_json(os.path.join(ROOT, IMMUNE_STATE))
    if error or not isinstance(state, dict):
        fail("immune", f"{IMMUNE_STATE} 를 읽지 못했다: {error}")
    elif state.get("schema") != "jobcounsel.immune.state.v1":
        fail("immune", f"상태 장부 schema 가 다르다: {state.get('schema')!r}")

    todo_path = os.path.join(ROOT, "ops/TODO.md")
    if os.path.exists(todo_path):
        with open(todo_path, encoding="utf-8") as fh:
            todo = fh.read()
        if IMMUNE_TODO_BEGIN in todo and IMMUNE_TODO_END in todo:
            block = todo[todo.index(IMMUNE_TODO_BEGIN):todo.index(IMMUNE_TODO_END)]
            if f"수리 큐 **{summary.get('queue_items')}건**" not in block:
                fail("immune", "ops/TODO.md 요약 줄의 큐 건수가 리포트와 다르다")
        else:
            note("ops/TODO.md 에 자가 면역 요약 칸이 아직 없다 — --apply 로 만든다")

    note(f"자가 면역 — URL {summary.get('urls_total')}곳(죽음 {summary.get('urls_dead')} · 실패 {summary.get('urls_error')} · "
         f"느림 {summary.get('urls_timeout')} · 차단 {summary.get('urls_blocked')}) · 수리 큐 {summary.get('queue_items')}건 · "
         f"점검 {generated} ({summary.get('mode')})")


# ---------------------------------------------------------------- 4) 역할 분리 가드레일
def classify(path):
    if path.startswith(".github/") or path.startswith("ops/"):
        return "infra"
    if path.endswith(".md"):
        return "docs"
    if path.endswith(CODE_EXT) and not path.startswith("assets/"):
        return "code"
    if path.startswith("assets/"):
        return "shared-code"
    if any(marker in path for marker in DATA_MARKERS) or path.endswith(".json"):
        return "data"
    return "other"


def run_role_checks(pr_json_path):
    document, error = load_json(pr_json_path)
    if error:
        fail("role", f"PR 정보를 읽지 못했다({pr_json_path}): {error}")
        return
    title = str(document.get("title") or "")
    labels = [str(l.get("name") if isinstance(l, dict) else l) for l in document.get("labels") or []]
    files = [str(f.get("path") if isinstance(f, dict) else f) for f in document.get("files") or []]
    markers = " ".join(labels) + " " + title
    kinds = {}
    for path in files:
        kinds.setdefault(classify(path), []).append(path)

    note("PR 역할 분류 — " + ", ".join(f"{k} {len(v)}개" for k, v in sorted(kinds.items())) if files else "PR 파일 목록이 비어 있다")

    data_only = "[data-only]" in title.lower() or "data-only" in [l.lower() for l in labels]
    code_only = "[code-only]" in title.lower() or "code-only" in [l.lower() for l in labels]

    if data_only:
        offenders = [p for p in files if p.endswith(CODE_EXT)]
        if offenders:
            fail("role", "[data-only] PR이 화면 코드를 건드렸다 — 수집 데이터만 담아야 한다: " + ", ".join(offenders[:6]))
    if code_only:
        offenders = [p for p in files if classify(p) == "data" and not p.startswith("ops/")]
        if offenders:
            fail("role", "[code-only] PR이 수집 데이터를 건드렸다 — 코드만 담아야 한다: " + ", ".join(offenders[:6]))
    if not files:
        note("변경 파일 목록이 없어 역할 가드레일은 건너뛴다(로컬 실행이면 정상)")


# ---------------------------------------------------------------- 3-9) 내부 문서 노출 차단
#   저장소 루트를 그대로 올리는 Cloudflare Pages라 `/ops/CONNECTORS.md`·`/CONSTITUTION.md`·
#   `/design/HANDOFF.md`가 URL만 알면 200 + text/markdown으로 열렸다(2026-11-22 실측).
#   `functions/_middleware.js`가 그 자리를 404로 막고, 이 검사는 «차단 규칙이 새 문서·새 폴더를
#   놓치지 않는지»를 저장소 안에서 센다 — 라이브에서 확인하는 것은 ops/qa/internal_exposure_probe.py.
EXPOSE_RESERVED = {"_headers", "_redirects", "_routes.json", "_worker.js"}
EXPOSE_PUBLIC_DIRS = {"assets", "data", "admin", "assistant", "mydeck", "verify", "desk", "landofy", "durumodu", "albarush"}
# 화면이 실제로 받는 확장자 — 공개 폴더에 있으면 규칙과 상관없이 «열려야 한다».
# 이 목록이 없으면 INTERNAL_EXTS에 실수로 js를 넣었을 때 검사도 같이 속아 넘어간다(자기 규칙으로 자기 판정).
EXPOSE_PUBLIC_EXTS = {"html", "css", "js", "mjs", "json", "txt", "xml", "svg", "png", "jpg", "jpeg",
                     "webp", "avif", "gif", "ico", "woff", "woff2", "ttf", "webmanifest"}
# 규칙 사본(아래 internal_decision)이 middleware의 internalPath()와 같은 판정을 하는지 보는 자리
EXPOSE_PROBE_PATHS = [
    "/ops", "/ops/", "/ops/ROLES.md", "/ops/scripts/validate_repo.py", "/OPS/ROLES.md",
    "/taxonomy/data/SCHEMA.md", "/assets/supabase-setup.sql", "/.nojekyll", "/CLAUDE.md",
    "/docs/기록", "/supabase/functions/assistant-proxy/README.md", "/drafts/pr-body.md",
    "/_headers", "/_routes.json", "/index.html", "/robots.txt", "/",
    "/assets/core.js", "/flow/data/graph.json",
    "/briefing/", "/first-year/data/laws.json", "/admin/", "/verify/", "/nonexistent-xyz/",
]


def _js_string_array(source, name):
    """`export const NAME = ["a", "b"]`의 값을 그대로 읽는다(규칙의 유일한 원본은 middleware다)."""
    match = re.search(r"export const " + re.escape(name) + r"\s*=\s*\[(.*?)\]", source, re.S)
    if not match:
        return None
    return re.findall(r'"([^"]*)"', match.group(1))


def internal_decision(path, dirs, exts, always_public):
    """middleware의 internalPath()를 파이썬으로 옮긴 사본 — 저장소 전체를 훑는 데 쓴다.

    두 사본이 어긋나면 EXPOSE_PROBE_PATHS로 대조해 실패시킨다(node가 있을 때).
    """
    segments = []
    for part in unquote(path).replace("\\", "/").split("/"):
        if not part or part == ".":
            continue
        if part == "..":
            if segments:
                segments.pop()
            continue
        segments.append(part)
    if ("/" + "/".join(segments)).lower() in {p.lower() for p in always_public}:
        return None
    first = (segments[0] if segments else "").lower()
    if first in dirs:
        return f"dir:{first}"
    last = segments[-1] if segments else ""
    if len(segments) == 1 and (first.startswith(".") or first.startswith("_")):
        return f"root-file:{first}"
    ext = last.rsplit(".", 1)[1].lower() if "." in last else ""
    if ext and ext in exts:
        return f"ext:{ext}"
    return None


def _routes_covers(pattern, path):
    """_routes.json의 include 한 줄(`/ops/*`처럼 `*`가 폴더를 넘어도 잡는다)이 경로를 덮는가."""
    regex = "^" + pattern.replace("*", ".*") + "$"
    return re.fullmatch(regex, path) is not None


def _middleware_verdicts(paths):
    """middleware의 internalPath()를 node로 실제로 불러 [경로, 판정]을 돌려준다(없으면 None)."""
    script = (
        'import fs from "node:fs";\n'
        'const src = fs.readFileSync(process.env.JC_MIDDLEWARE, "utf8");\n'
        'const mod = await import("data:text/javascript;base64," + Buffer.from(src).toString("base64"));\n'
        'const paths = JSON.parse(fs.readFileSync(0, "utf8"));\n'
        'process.stdout.write(JSON.stringify(paths.map(p => mod.internalPath(p))));\n'
    )
    env = dict(os.environ, JC_MIDDLEWARE=os.path.join(ROOT, "functions", "_middleware.js"))
    try:
        result = subprocess.run(["node", "--input-type=module", "-e", script], input=json.dumps(paths),
                                capture_output=True, text=True, cwd=ROOT, env=env, timeout=120)
    except (OSError, subprocess.SubprocessError):
        return None
    if result.returncode != 0:
        return []
    try:
        return json.loads(result.stdout)
    except ValueError:
        return []


def run_exposure_checks():
    middleware = os.path.join(ROOT, "functions", "_middleware.js")
    if not os.path.exists(middleware):
        fail("expose", "functions/_middleware.js가 없다 — 차단막이 사라지면 라이브에서 /ops/* 가 다시 200으로 열린다")
        return
    source = open(middleware, encoding="utf-8").read()
    dirs = _js_string_array(source, "INTERNAL_DIRS")
    exts = _js_string_array(source, "INTERNAL_EXTS")
    always_public = _js_string_array(source, "ALWAYS_PUBLIC") or []
    if dirs is None or exts is None:
        fail("expose", "functions/_middleware.js에서 INTERNAL_DIRS·INTERNAL_EXTS를 읽지 못했다 — 검사가 규칙을 대조할 수 없다")
        return
    dirs = [item.lower() for item in dirs]
    exts = [item.lower() for item in exts]

    routes_path = os.path.join(ROOT, "_routes.json")
    routes, routes_error = load_json(routes_path)
    include = (routes or {}).get("include") if isinstance(routes, dict) else None
    if routes_error:
        fail("expose", f"_routes.json을 읽지 못했다: {routes_error} — Cloudflare Pages가 함수를 어디서 부를지 정하지 못한다")
    elif not isinstance(include, list) or not include:
        fail("expose", "_routes.json에 include가 비어 있다 — 함수가 한 번도 불리지 않아 차단이 서지 않는다")

    tools, _links, apps = read_tools()
    public_dirs = {t["path"].replace("./", "").strip("/").split("/")[0] for t in tools + apps} | EXPOSE_PUBLIC_DIRS
    if not tools:
        fail("expose", "섹터 장부를 읽지 못해 공개 폴더를 가릴 수 없다")
        return

    root_dirs, root_files = [], []
    for name in sorted(os.listdir(ROOT)):
        if name in (".git", "node_modules"):
            continue
        (root_dirs if os.path.isdir(os.path.join(ROOT, name)) else root_files).append(name)
    for name in root_dirs:
        if name in dirs and name in public_dirs:
            fail("expose", f"'{name}/'가 내부 폴더이면서 섹터 장부의 공개 폴더다 — 화면이 통째로 막히거나 문서가 통째로 열린다")
        elif name not in dirs and name not in public_dirs:
            fail("expose", f"배포 루트의 '{name}/'가 어느 쪽인지 정해지지 않았다 — 화면이면 섹터 장부(assets/tools.js)에, 내부면 _middleware.js의 INTERNAL_DIRS에 넣는다")
    for name in root_files:
        blocked = internal_decision("/" + name, dirs, exts, always_public)
        if name in ("index.html", "robots.txt", "404.html", "manifest.webmanifest"):   # 404.html — 없는 주소용 공개 화면(2026-11-23) · manifest — 휴대폰 «앱으로 설치»(2026-11-30)
            if blocked:
                fail("expose", f"대문·검색엔진 안내문('{name}')이 차단 규칙에 걸린다 — 사이트가 통째로 막힌다")
            continue
        if not blocked and name not in EXPOSE_RESERVED:
            fail("expose", f"배포 루트의 '{name}'이 공개로 나간다 — 화면이 아니면 확장자 규칙(INTERNAL_EXTS)이나 루트 점·밑줄 파일 규칙에 넣는다")

    internal_paths, public_paths = [], []
    for folder in dirs:
        base = os.path.join(ROOT, folder)
        if not os.path.isdir(base):
            note(f"_middleware.js의 INTERNAL_DIRS에만 있는 폴더: {folder}/")
            continue
        files = [rel(os.path.join(dp, name)) for dp, _dn, names in os.walk(base) for name in names]
        files = [f for f in files if "__pycache__" not in f]
        picks = sorted(files)[:3] + [f for f in files if f.endswith(".md")][:2]
        internal_paths += ["/" + f for f in dict.fromkeys(picks)]
    for folder in sorted(public_dirs):
        base = os.path.join(ROOT, folder)
        if not os.path.isdir(base):
            continue
        for dirpath, dirnames, names in os.walk(base):
            dirnames[:] = [d for d in dirnames if d != "__pycache__"]
            for name in sorted(names):
                path = rel(os.path.join(dirpath, name))
                url = "/" + path
                ext = name.rsplit(".", 1)[1].lower() if "." in name else ""
                if ext in EXPOSE_PUBLIC_EXTS and path.count("/") <= 2:
                    public_paths.append(url)  # 화면이 받는 파일 — 막히면 실패
                elif ext in EXPOSE_PUBLIC_EXTS:
                    continue  # 깊은 폴더의 공개 파일은 대조에서 뺀다(수가 너무 많다)
                elif internal_decision(url, dirs, exts, always_public):
                    internal_paths.append(url)
    internal_paths = sorted(dict.fromkeys(internal_paths))
    public_paths = sorted(dict.fromkeys(public_paths))

    if not internal_paths:
        fail("expose", "막아야 할 내부 문서를 하나도 찾지 못했다 — 규칙이 헛돌고 있다")
    verdicts = _middleware_verdicts(internal_paths + public_paths + EXPOSE_PROBE_PATHS)
    if verdicts is None:
        note("이 환경에는 node가 없어 middleware 판정 대조를 건너뛰었다 — 배포 전에는 ops/qa/internal_exposure_probe.py로 확인한다")
        for path in internal_paths:
            if not internal_decision(path, dirs, exts, always_public):
                fail("expose", f"내부 문서인데 규칙이 놓친다: {path}")
        return
    if len(verdicts) != len(internal_paths + public_paths + EXPOSE_PROBE_PATHS):
        fail("expose", "middleware(_middleware.js)를 node로 불러 판정을 받지 못했다 — 문법 오류나 규칙 이름 변경을 본다")
        return
    counts = len(internal_paths)
    for path, verdict in zip(internal_paths, verdicts[:counts]):
        if not verdict:
            fail("expose", f"내부 문서인데 middleware가 통과시킨다: {path}")
    for path, verdict in zip(public_paths, verdicts[counts:counts + len(public_paths)]):
        if verdict:
            fail("expose", f"화면이 쓰는 공개 파일인데 middleware가 막는다({verdict}): {path}")
    for path, verdict in zip(EXPOSE_PROBE_PATHS, verdicts[counts + len(public_paths):]):
        mirror = internal_decision(path, dirs, exts, always_public)
        if bool(mirror) != bool(verdict) or (mirror or "") != (verdict or ""):
            fail("expose", f"차단 규칙 사본이 middleware와 어긋난다: {path} — 검사 {mirror or '통과'} · middleware {verdict or '통과'}")
    if isinstance(include, list) and include != ["/*"]:
        for path in internal_paths:
            if not any(_routes_covers(pattern, path) for pattern in include):
                fail("expose", f"_routes.json의 include가 이 경로를 덮지 않아 함수가 불리지 않는다: {path}")
    note(f"내부 문서 차단 — 막는 자리 {counts}곳(폴더 {len(dirs)}·확장자 {len(exts)}) · 공개 {len(public_paths)}곳을 대조했다")


# ---------------------------------------------------------------- FTN-4 맞대기 (AUP 비서 vs FTN 모델)
#   FTN-4 의 숫자는 «같은 러너(aup_eval.mjs)» 가 내야 비교가 성립한다. 그리고 노트북은 생성기가 만든
#   그대로여야 Kaggle 에 올린 판과 저장소가 같다(손으로 고친 노트북이 섞이면 무엇을 돌렸는지 잃는다).
FTN4_NOTEBOOK = "ops/ftn/eval/build_ftn4_notebook.py"
FTN4_COMPARE = "ops/ftn/eval/compare_ftn4.py"
FTN4_REPORT = "ops/ftn/eval/ftn4_report.json"
FTN4_DOC = "ops/ftn/FTN4_COMPARISON.md"


def run_ftn4_checks():
    nb = os.path.join(ROOT, FTN4_NOTEBOOK)
    cmp_ = os.path.join(ROOT, FTN4_COMPARE)
    for path in (nb, cmp_):
        if not os.path.exists(path):
            fail("ftn4", f"{os.path.relpath(path, ROOT)} 이 없다 — FTN-4 맞대기 한 벌이 빠졌다")
            return
    result = subprocess.run([sys.executable, nb, "--check"], capture_output=True, text=True)
    if result.returncode != 0:
        fail("ftn4", (result.stdout.strip().splitlines() or ["(노트북 대조 실패)"])[-1][:220])
    result = subprocess.run([sys.executable, cmp_, "--self-test"], capture_output=True, text=True)
    if result.returncode != 0:
        fail("ftn4", (result.stdout.strip().splitlines() or ["(비교기 자기시험 실패)"])[-1][:220])
    # 결과 보고서가 아직 없으면(측정 전) 여기까지 — 있는데 모양이 어긋나면 막는다
    if not os.path.exists(os.path.join(ROOT, FTN4_REPORT)):
        note("ftn4: 결과 보고서가 아직 없다(측정 전) — 노트북·비교기만 확인했다")
        return
    try:
        rep = json.load(open(os.path.join(ROOT, FTN4_REPORT), encoding="utf-8"))
    except (OSError, ValueError) as exc:
        fail("ftn4", f"{FTN4_REPORT} 를 읽지 못했다 — {exc}")
        return
    if rep.get("schema") != "witw-aup-eval-report/1.0.0":
        fail("ftn4", f"{FTN4_REPORT} schema 가 성적표 보고서가 아니다 — {rep.get('schema')}")
    if not (rep.get("answers_source") or {}).get("rows"):
        fail("ftn4", f"{FTN4_REPORT} 에 answers_source 가 없다 — --answers 로 잰 보고서가 아니다")
    s = rep.get("summary") or {}
    for key in ("answered", "cite_rate", "numbers_rate", "links_ok_rate", "refuse_rate", "false_refuse"):
        if key not in s:
            fail("ftn4", f"{FTN4_REPORT} summary 에 «{key}» 가 없다 — 러너와의 칸 계약이 깨졌다")
            break
    if not os.path.exists(os.path.join(ROOT, FTN4_DOC)):
        fail("ftn4", f"{FTN4_DOC} 이 없다 — 결과를 사람이 읽을 문서로 남긴다")
        return
    doc = open(os.path.join(ROOT, FTN4_DOC), encoding="utf-8").read()
    if "G-FTN" not in doc:
        fail("ftn4", f"{FTN4_DOC} 에 G-FTN 판정이 없다")
    note("ftn4: 노트북=생성기 · 비교기 자기시험 · 결과 보고서 모양 통과")


# ---------------------------------------------------------------- 일다리(desk) 자동 편입 (2026-12-04)
#   위트 섹터 장부(assets/tools.js)의 «desk 명찰»이 일다리 파트판(desk/data/board.json)의
#   tools·kinds·parts[].tools 와 같은지를 본다. 위트에 섹터를 새로 넣으면서 일다리 편입 여부를
#   빠뜨리면(명찰 없음·desk:false 인데 파트판에 남음·명찰과 파트 구성원이 다름) 여기서 멈춘다.
#   같은 검사를 손으로도 돌릴 수 있다 — python3 ops/scripts/sync_ildari.py --check
ILDARI_SYNC = "ops/scripts/sync_ildari.py"


def run_ildari_checks():
    script = os.path.join(ROOT, ILDARI_SYNC)
    if not os.path.exists(script):
        fail("ildari", f"{ILDARI_SYNC} 이 없다 — 위트 섹터 → 일다리 자동 편입 동기화 한 벌이 빠졌다")
        return
    result = subprocess.run([sys.executable, script, "--check"], capture_output=True, text=True, cwd=ROOT)
    if result.returncode != 0:
        lines = [ln.strip() for ln in (result.stdout or "").strip().splitlines() if ln.strip()]
        for ln in lines[:12]:
            fail("ildari", ln.lstrip("✗✗ ")[:220])
        if len(lines) > 12:
            fail("ildari", f"… 그 밖 {len(lines) - 12}줄 — python3 {ILDARI_SYNC} --check")
        return
    last = (result.stdout or "").strip().splitlines()
    note(last[-1].lstrip("✓ ")[:180] if last else "일다리 파트판 동기화 통과")


# ---------------------------------------------------------------- 실행
def main():
    parser = argparse.ArgumentParser(description="자료실 통합 검증(CI 게이트)")
    parser.add_argument("--only", default="json,license,js,role", help="쉼표로 검사 항목 선택")
    parser.add_argument("--pr-json", help="PR 제목·라벨·변경 파일 JSON (역할 가드레일)")
    parser.add_argument("--summary-file", help="GitHub Actions Job Summary 파일 경로")
    args = parser.parse_args()

    selected = {item.strip() for item in args.only.split(",") if item.strip()}

    if "json" in selected:
        run_json_checks()
    if "json" in selected or "text" in selected:
        run_text_checks()          # 맞춤법·중복 어구 — 화면에 나가는 문구 전체
    if "json" in selected or "count" in selected:
        run_count_checks()         # 「N가지 자료」가 장부 길이와 맞는지
    if "json" in selected or "dates" in selected:
        run_effective_date_checks()  # 미시행 개정본(미래 시행일) 유입
    if "json" in selected or "legal" in selected:
        run_legal_checks()         # 공용 법정 수치 단일 원천·교차 검증
    if "json" in selected or "presets" in selected:
        run_preset_checks()   # 프리셋 장부도 데이터다 — json 검사에 함께 돌려 CI 워크플로를 고치지 않아도 되게 한다
    if "json" in selected or "gate" in selected:
        run_gate_checks()     # 수집 게이트의 불량 샘플 시험도 같은 이유로 json에 붙여 돈다
    if "json" in selected or "values" in selected:
        run_values_checks()   # 가치 저울 — 카드·축·모티프 수와 내보내기 금지
        run_typetalk_checks()   # 흥미·성격 대화 가이드 — 문장 자료 칸·어울림 표·상표명·통계 아님 표기
    if "json" in selected or "scope" in selected:
        run_scope_checks()    # 비서 질문 범위 판정기 — 서버 사본 동기·시험 문장·오탐 0
    if "json" in selected or "guard" in selected:
        run_guard_checks()    # 비서 프롬프트 주입·탈옥 분류기 — 서버 사본 동기·시험 문장·오탐 0
    if "json" in selected or "pii" in selected:
        run_pii_checks()      # 개인정보 마스킹 — 서버 사본 동기·시험 문장·지면 글 오탐 0·화면/서버 배선
    if "json" in selected or "eval" in selected:
        run_eval_items_checks()  # AUP-2 성적표 문항 — 원천 동기·중복·섹터·수치 경로·개인정보
    if "json" in selected or "answercheck" in selected:
        run_answer_check_checks()  # AUP-5 답 검사기 — 규칙 원천 동기·서버 사본·시험 문항·지면 글 오탐 0
    if "json" in selected or "router" in selected:
        run_router_checks()        # 앞단 라우터·계산 툴 — 서버 사본·값 원천·시험 문항·index.ts 배선
    if "json" in selected or "postcheck" in selected:
        run_postcheck_checks()     # FTN-4 후처리 JS 판 — 서버 사본·36건 자기시험·desk-ask ZeroGPU 배선
    if "json" in selected or "gaup" in selected:
        run_gaup_checks()          # G-AUP 판정기 — 자기시험·성적표 러너와의 칸 계약
    if "json" in selected or "ftn" in selected:
        run_ftn_checks()           # FTN-1 문답집 후보 — 원천 동기·시험 문항 겹침 0·개인정보 0
    if "json" in selected or "ftn4" in selected:
        run_ftn4_checks()          # FTN-4 맞대기 — 노트북=생성기·비교기 자기시험·결과 보고서 모양
    if "json" in selected or "graph" in selected:
        run_graph_checks()         # 제도·법령 지식 그래프 — 원천 동기·회귀 케이스
    if "json" in selected or "ildari" in selected:
        run_ildari_checks()       # 위트 섹터 → 일다리(desk) 파트판 자동 편입 — 명찰·파트판이 어긋나면 멈춘다
    if "json" in selected or "preload" in selected:
        run_preload_checks()       # 섹터 연관 지도·미리 받기 — 원천 동기·점수/가드레일 시험·배선
    if "json" in selected or "immune" in selected:
        run_immune_checks()        # 죽은 링크·마감·기준연도 자가 면역 — 자기시험·저장본 정합성(네트워크 0)
    if "license" in selected:
        run_license_checks()
    if "js" in selected:
        run_js_checks()
        run_css_checks()      # CSS 문법도 같은 단계에서 돈다(CI 워크플로를 고치지 않아도 되게)
        run_number_box_checks()  # 숫자 칸 고정 ch 폭 + nowrap 짝 — 갤럭시에서 37 / 41이 쪼개진 결함(11-28)
        run_ecg_checks()      # 심전도 60분 표의 약속(이웃한 분 중복 금지)도 함께 센다
    if "js" in selected or "expose" in selected:
        run_exposure_checks()  # 내부 문서가 라이브에서 열리지 않는가(functions/_middleware.js·_routes.json)
    if "js" in selected or "shell" in selected:
        run_shell_checks()    # 공통 셸(core.js·prefs.js·marker.js·설정 자리)이 전 지면에 있는가
    if "js" in selected or "motion" in selected:
        run_motion_checks()   # 금지 모션 속성(레이아웃을 움직이는 전환)
    if "js" in selected or "anchor" in selected:
        run_anchor_checks()   # 자동 정렬이 단축 선언에 덮이는 곳(보조 액션이 좌우로 흔들리는 원인)
    if "json" in selected or "sectors" in selected:
        run_sector_checks()   # 섹터 장부·색·폴더·연결 짝이 한 몸으로 맞는지
    if "js" in selected or "chunks" in selected:
        run_chunks_checks()   # 근거 첫자리 문턱 — 지도가 집은 섹터를 언제 앞세우나(일다리 evidence)
    if "json" in selected or "flow" in selected:
        run_flow_checks()     # 27번 플로우의 시너지 지도와 마이덱·DIY 여섯 요소
    if "role" in selected:
        if args.pr_json:
            run_role_checks(args.pr_json)
        else:
            note("PR 정보가 없어 역할 가드레일은 건너뛴다 (--pr-json)")

    by_check = {}
    for check, message in problems:
        by_check.setdefault(check, []).append(message)

    print("=" * 72)
    for line in notes:
        print(f"· {line}")
    print("-" * 72)
    if problems:
        labels = {"json": "데이터·스키마", "license": "저작권 가드레일", "js": "JS·CSS 문법", "css": "CSS 문법", "numflow": "숫자 칸 줄바꿈", "ecg": "심전도 60분 표", "shell": "공통 셸(전 지면)", "motion": "금지 모션 속성", "anchor": "보조 액션 정렬 기준점", "presets": "상담 프리셋 장부", "gate": "수집 게이트·동기화 단위 검사", "sectors": "섹터 장부·색", "flow": "27번 플로우·마이덱", "text": "화면 문구(맞춤법·중복)", "count": "자료 개수 수치", "dates": "법령 시행일", "legal": "공용 법정 수치", "scope": "비서 질문 범위", "guard": "비서 주입·탈옥 분류기", "pii": "개인정보 마스킹", "eval": "AUP-2 성적표 문항", "answercheck": "AUP-5 답 검사기", "qtype": "AUP-6 질문 유형 판정기", "router": "앞단 라우터·계산 툴", "postcheck": "FTN-4 후처리 JS 검증기", "chunks": "근거 첫자리 문턱", "gaup": "G-AUP 판정기", "ftn": "FTN-1 문답집 후보", "graph": "제도·법령 지식 그래프", "preload": "섹터 연관 지도·미리 받기", "immune": "죽은 링크·마감 자가 면역", "ildari": "일다리 자동 편입", "role": "역할 가드레일", "expose": "내부 문서 노출 차단"}
        for check in ("json", "license", "js", "css", "numflow", "ecg", "shell", "motion", "anchor", "presets", "gate", "sectors", "flow", "text", "count", "dates", "legal", "scope", "guard", "pii", "eval", "answercheck", "qtype", "router", "postcheck", "chunks", "gaup", "ftn", "graph", "preload", "immune", "ildari", "role", "expose"):
            if check not in by_check:
                continue
            print(f"✗ {labels[check]} — {len(by_check[check])}건")
            for message in by_check[check][:40]:
                print(f"    - {message}")
            if len(by_check[check]) > 40:
                print(f"    … 그 밖 {len(by_check[check]) - 40}건")
        print("-" * 72)
        print(f"실패 {len(problems)}건 — 위 항목을 고친 뒤 다시 검사한다.")
    else:
        print("✓ 모든 정적 검사 통과")

    if args.summary_file:
        lines = ["## 정적 검증 (JSON·저작권·JS·CSS·공통 셸·모션·정렬 기준점·프리셋·수집 게이트·섹터·플로우·문구·수치·시행일·법정 수치·역할)", ""]
        lines += [f"- {line}" for line in notes]
        if problems:
            lines += ["", f"**실패 {len(problems)}건**", ""]
            for check, message in problems[:40]:
                lines.append(f"- `{check}` {message}")
        else:
            lines.append("- **모두 통과**")
        with open(args.summary_file, "a", encoding="utf-8") as fh:
            fh.write("\n".join(lines) + "\n")

    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
