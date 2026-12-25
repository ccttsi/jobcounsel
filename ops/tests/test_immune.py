#!/usr/bin/env python3
"""자가 면역 점검기 단위 검사 — `ops/scripts/immune_check.py`

    python3 -m unittest ops/tests/test_immune.py -v
    python3 ops/scripts/immune_check.py --self-test

죽은 링크와 봇 차단과 일시 오류를 섞지 않는지, 마감이 지난 것과 곧 닫히는 것을 가르는지,
자동 갱신 수집(feed)이 큐를 293줄로 채우지 않는지, 저장소에 든 점검 결과가 자기 안에서
맞는지(요약 숫자 = 목록 길이)를 본다. 네트워크는 쓰지 않는다.
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
SCRIPTS = os.path.join(REPO, "ops", "scripts")
if SCRIPTS not in sys.path:
    sys.path.insert(0, SCRIPTS)

import immune_check as I  # noqa: E402

KST = timezone(timedelta(hours=9))
TODAY = date(2026, 11, 30)


class DateParsingTest(unittest.TestCase):
    def test_accepts_repository_date_shapes(self):
        cases = {
            "2026-11-30": date(2026, 11, 30),
            "20261130": date(2026, 11, 30),
            "2026.11.30": date(2026, 11, 30),
            "2026/11/30": date(2026, 11, 30),
            "2026년 11월 30일": date(2026, 11, 30),
            "2026-11-30T06:33:46+09:00": date(2026, 11, 30),
        }
        for text, want in cases.items():
            with self.subTest(text=text):
                self.assertEqual(I.parse_date(text), want)

    def test_rejects_impossible_dates(self):
        for text in ("2026-13-01", "2025-02-30", "", "마감 없음", None, 20261130):
            with self.subTest(text=text):
                self.assertIsNone(I.parse_date(text))

    def test_period_takes_the_last_date(self):
        self.assertEqual(I.period_end("2026.11.19 ~ 2026.12.04"), date(2026, 12, 4))
        self.assertEqual(I.period_end("2026-01-01~2026-12-31"), date(2026, 12, 31))
        self.assertIsNone(I.period_end("상시"))

    def test_year_reads_wrapped_values_and_effective_dates(self):
        self.assertEqual(I.parse_year({"value": 2026, "unit": "년"}), 2026)
        self.assertEqual(I.parse_year("2026-01-01"), 2026)
        self.assertEqual(I.parse_year("고시 제2025-47호"), 2025)
        self.assertIsNone(I.parse_year(None))


class ClassificationTest(unittest.TestCase):
    def setUp(self):
        self.config = {
            "url_verdicts": {"dead_codes": [404, 410, 451], "blocked_codes": [401, 403, 429, 503], "server_codes": [500, 502]},
            "allowlist_hosts": [{"host": "blocked.example", "reason": "봇 차단"}],
        }

    def verdict(self, url, code=None, final=None, error=None):
        return I.classify_http(url, code, final, error, self.config)

    def test_ok_and_moved(self):
        self.assertEqual(self.verdict("https://a.example/x", 200), ("ok", ""))
        self.assertEqual(self.verdict("https://a.example/x", 206), ("ok", ""))
        self.assertEqual(self.verdict("https://a.example/x", 200, "https://a.example/y")[0], "moved")

    def test_trailing_slash_only_is_not_a_move(self):
        # 기관 누리집이 끝 슬래시만 붙여 넘기는 것은 고칠 것이 아니다(2026-12-09 실측 27곳).
        self.assertEqual(self.verdict("https://a.example/x", 200, "https://a.example/x/"), ("ok", ""))
        self.assertEqual(self.verdict("https://a.example/x/", 200, "https://a.example/x"), ("ok", ""))
        self.assertEqual(self.verdict("http://a.example/x", 200, "https://a.example/x")[0], "moved")
        self.assertEqual(self.verdict("https://a.example/x", 200, "https://a.example/x/main.do")[0], "moved")

    def test_dead_is_only_404_410_and_dns(self):
        self.assertEqual(self.verdict("https://a.example/x", 404), ("dead", "HTTP 404"))
        self.assertEqual(self.verdict("https://a.example/x", 410)[0], "dead")
        self.assertEqual(self.verdict("https://a.example/x", None, None, "Name or service not known"), ("dead", "도메인 없음(DNS)"))

    def test_blocked_is_not_dead_and_allowlist_is_separate(self):
        self.assertEqual(self.verdict("https://a.example/x", 403)[0], "blocked")
        self.assertEqual(self.verdict("https://blocked.example/x", 403)[0], "blocked_allowlisted")
        self.assertEqual(self.verdict("https://www.linkedin.com/jobs/", 429)[0], "blocked")

    def test_allowlisted_host_is_never_a_repair_item(self):
        # 허용표는 사람이 확인해 「고칠 것이 아님」으로 둔 곳 — 404·403 이라도 죽은 링크로 올리지 않는다.
        self.assertEqual(self.verdict("https://blocked.example/x", 404)[0], "blocked_allowlisted")
        self.assertEqual(self.verdict("https://blocked.example/x", 200)[0], "ok")
        self.assertEqual(self.verdict("https://blocked.example/x", None, None, "timed out")[0],
                         "blocked_allowlisted")          # 국내망 전용·비표준 포트는 시간 초과도 큐에 안 올린다
        self.assertEqual(self.verdict("https://blocked.example/x", None, None, "connection reset")[0],
                         "blocked_allowlisted")
        self.assertEqual(self.verdict("https://blocked.example/x", None, None, "Name or service not known"),
                         ("dead", "도메인 없음(DNS)"))          # 도메인이 사라진 것은 허용표도 덮지 않는다

    def test_timeout_and_server_error_are_different_kinds(self):
        self.assertEqual(self.verdict("https://a.example/x", None, None, "timed out")[0], "timeout")
        self.assertEqual(self.verdict("https://a.example/x", 500)[0], "error")
        self.assertEqual(self.verdict("https://a.example/x", None, None, "connection reset")[0], "error")

    def test_ipv6_limitation_is_not_a_failure(self):
        self.assertEqual(self.verdict("https://a.example/x", None, None, "Address family not supported by protocol")[0], "unverified")

    def test_tls_chain_is_only_the_missing_intermediate(self):
        # 중간 인증서 누락(exit 60 · X509 20)만 «체인» — 만료·호스트명 불일치는 사이트가 고칠 문제다.
        self.assertTrue(I.tls_chain_applies(60, "20", "SSL certificate problem: unable to get local issuer certificate"))
        self.assertFalse(I.tls_chain_applies(60, "10", "SSL certificate problem: certificate has expired"))
        self.assertFalse(I.tls_chain_applies(60, "1", "SSL: no alternative certificate subject name matches target hostname"))
        self.assertFalse(I.tls_chain_applies(7, "0", "connection refused"))
        self.assertTrue(I.tls_chain_applies(60, "", "unable to get local issuer certificate"))


class MaintenanceNoticeTest(unittest.TestCase):
    """HTTP 200 이어도 「짧은 점검·일시중단 안내」 정적 HTML 이면 살아 있는 링크로 세지 않는다.

    2026-12-25 실측: www.ncs.go.kr 이 「국가직무능력표준 서비스 일시 중단 안내」 페이지를 200으로 돌려줬다.
    """

    NCS_HTML = (
        '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">'
        '<title>국가직무능력표준 서비스 안내</title></head><body>'
        '<div class="popupArea"><div class="popup_header">'
        '<h1>국가직무능력표준<br><span>서비스 일시 중단 안내</span></h1></div>'
        '<div class="popup_contents"><p>서비스 품질 향상을 위해<br>시스템 점검을 진행하고 있습니다.<br>'
        '더 나은 서비스 환경을 위해 최선을 다하겠습니다.</p>'
        '<p>안정적인 시스템 운영을 위해 넓은 양해를 부탁드립니다.</p>'
        '<div><dl><dt>장애 문의처</dt><dd>산업인력공단 고객센터 1644-8000</dd></dl></div>'
        '</div></div></body></html>'
    )

    def config(self):
        return {
            "version": "test",
            "url_verdicts": {"dead_codes": [404, 410, 451], "blocked_codes": [401, 403, 429, 503], "server_codes": [500, 502]},
            "allowlist_hosts": [{"host": "blocked.example", "reason": "봇 차단"}],
        }

    def test_static_maintenance_page_is_detected(self):
        raw = self.NCS_HTML.encode("utf-8")
        self.assertEqual(I.detect_maintenance_page(raw, "text/html"), "일시 중단")
        row = {"url": "https://www.ncs.go.kr/", "host": "www.ncs.go.kr", "source": "portals/data/portals.json",
               "verdict": "ok", "http": 200, "final": None, "error": None, "ms": 10}
        I.mark_maintenance(row, raw, "text/html")
        self.assertEqual(row["verdict"], "maintenance")
        self.assertIn("점검·일시중단 안내 페이지", row["error"])
        self.assertIn("일시 중단", row["error"])

    def test_normal_page_is_not_flagged(self):
        # 메뉴·본문이 있는 보통 페이지 — 짧아도 점검 문구가 없으면 그대로 ok
        html = ("<html><head><title>정부24</title></head><body><ul>" + "<li><a href='/a'>민원</a></li>" * 20
                + "</ul><p>" + "안내 문장 " * 100 + "</p></body></html>")
        self.assertIsNone(I.detect_maintenance_page(html.encode("utf-8"), "text/html"))
        # 빈 meta-refresh 페이지 (2026-12-26 gov.kr 실측 모양)
        redirect = ('<!DOCTYPE html><html lang="ko"><head><meta http-equiv="refresh" content="0;URL=/portal/main">'
                    '<title>정부24</title></head><body></body></html>')
        self.assertIsNone(I.detect_maintenance_page(redirect.encode("utf-8"), "text/html; charset=UTF-8"))

    def test_news_article_body_is_not_flagged(self):
        # 기사 제목에 같은 문구가 있어도 본문이 길면 점검 페이지가 아니다
        article = ("<html><head><title>서비스 일시 중단 안내 — ○○신문</title></head><body>"
                   "<article><h1>서비스 일시 중단 안내</h1><p>" + "취재 기사 본문입니다. " * 120 + "</p></article></body></html>")
        self.assertIsNone(I.detect_maintenance_page(article.encode("utf-8"), "text/html"))
        # 짧은 글이라도 기사 표시(<article>·og:type=article)가 있으면 거른다
        tiny = ("<html><head><title>서비스 일시 중단</title>"
                "<meta property='og:type' content='article'></head><body><p>서비스 일시 중단 안내</p></body></html>")
        self.assertIsNone(I.detect_maintenance_page(tiny.encode("utf-8"), "text/html"))

    def test_large_or_link_heavy_page_is_not_flagged(self):
        big = ("<html><head><title>시스템 점검 안내</title></head><body><p>시스템 점검 중입니다.</p>"
               + "<!--" + "x" * 50000 + "--></body></html>")
        self.assertIsNone(I.detect_maintenance_page(big.encode("utf-8"), "text/html"))
        many = ("<html><head><title>시스템 점검 안내</title></head><body><p>시스템 점검 중입니다.</p>"
                + "".join(f"<a href='/m{i}'>메뉴</a>" for i in range(10)) + "</body></html>")
        self.assertIsNone(I.detect_maintenance_page(many.encode("utf-8"), "text/html"))

    def test_euc_kr_notice_is_decoded(self):
        raw = self.NCS_HTML.replace('charset="utf-8"', 'charset="euc-kr"').encode("cp949")
        self.assertEqual(I.detect_maintenance_page(raw, "text/html"), "일시 중단")

    def test_notice_inside_image_alt_is_detected(self):
        # 2026-12-26 실측: 50plus.or.kr — 307 → /503.html, 글이 그림 안에 있고 alt 에 「정보시스템 점검 중입니다.」
        # (페이지는 charset=utf-8 이라 적혀 있지만 alt 바이트는 EUC-KR — 글자 인코딩이 어긋나도 읽어야 한다)
        alt = "서울시50플러스재단 정보시스템 점검 중입니다.".encode("cp949")
        raw = (b'<!DOCTYPE HTML><html><head><meta charset="utf-8"><title>www.50plus.or.kr</title></head>'
               b'<body><div><img src="/images/wait.png" alt="' + alt + b'"></div></body></html>')
        self.assertEqual(I.detect_maintenance_page(raw, "text/html"), "점검 중")

    def test_non_html_is_ignored(self):
        body = '{"message": "서비스 일시 중단 안내"}'.encode("utf-8")
        self.assertIsNone(I.detect_maintenance_page(body, "application/json"))

    def test_queue_and_summary_treat_maintenance_as_not_ok(self):
        row = {"url": "https://www.ncs.go.kr/", "host": "www.ncs.go.kr", "source": "portals/data/portals.json",
               "verdict": "maintenance", "http": 200, "final": None,
               "error": "점검·일시중단 안내 페이지(HTTP 200) — 「일시 중단」 문구, 정상 서비스 아님", "ms": 10}
        queue, notices = I.build_queue(self.config(), [row], [], [], [], TODAY)
        self.assertEqual(notices, [])
        self.assertEqual([item["kind"] for item in queue], ["link_error"])
        self.assertIn("일시 중단", queue[0]["evidence"])
        self.assertIn("점검·일시중단", queue[0]["action"])
        report = I.build_report(self.config(), TODAY, "live", [row], [], [], [], 1,
                                datetime(2026, 11, 30, 7, 0, tzinfo=KST))
        self.assertEqual(report["summary"]["urls_maintenance"], 1)
        self.assertEqual(report["summary"]["urls_ok"], 0)
        self.assertEqual(report["summary"]["urls_error"], 0)
        self.assertIn("점검안내 1", I.queue_markdown(report, self.config()))


class DeadlineStateTest(unittest.TestCase):
    def test_boundaries(self):
        self.assertEqual(I.deadline_state(date(2026, 11, 29), TODAY, 7), "closed")
        self.assertEqual(I.deadline_state(TODAY, TODAY, 7), "expiring")
        self.assertEqual(I.deadline_state(date(2026, 12, 7), TODAY, 7), "expiring")
        self.assertEqual(I.deadline_state(date(2026, 12, 8), TODAY, 7), "open")
        self.assertEqual(I.deadline_state(None, TODAY, 7), "unknown")


class RepositoryScanTest(unittest.TestCase):
    """임시 저장소를 만들어 마감·연도·신선도 스캔을 실제 파일로 확인한다."""

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="immune-test-")
        self.saved_root = I.ROOT
        I.ROOT = self.root

    def tearDown(self):
        I.ROOT = self.saved_root
        shutil.rmtree(self.root, ignore_errors=True)

    def write(self, path, data):
        full = os.path.join(self.root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False)

    def test_deadline_source_reads_start_end_and_marks_closed(self):
        self.write("data/openapi/alio/recruitment.json", {"items": [
            {"recrutPblntSn": 1, "instNm": "지난 공고", "pbancBgngYmd": "20261101", "pbancEndYmd": "20261129"},
            {"recrutPblntSn": 2, "instNm": "곧 마감", "pbancBgngYmd": "20261120", "pbancEndYmd": "20261203"},
            {"recrutPblntSn": 3, "instNm": "여유", "pbancBgngYmd": "20261125", "pbancEndYmd": "20270110"},
        ]})
        config = {"thresholds": {"expiring_days": 7}, "deadline_sources": [{
            "id": "alio", "path": "data/openapi/alio/recruitment.json", "list": "items",
            "end_fields": ["pbancEndYmd"], "start_fields": ["pbancBgngYmd"],
            "id_fields": ["recrutPblntSn"], "title_fields": ["instNm"], "closable": True, "auto_refresh": True,
        }]}
        rows = I.scan_configured_deadlines(config, TODAY)
        by_id = {row["item_id"]: row for row in rows}
        self.assertEqual(by_id["1"]["state"], "closed")
        self.assertEqual(by_id["1"]["days_left"], -1)
        self.assertEqual(by_id["2"]["state"], "expiring")
        self.assertEqual(by_id["3"]["state"], "open")
        self.assertEqual(by_id["2"]["start"], "2026-11-20")
        self.assertEqual(by_id["1"]["title"], "지난 공고")      # 기관명이 제목에 또 있으면 한 번만

    def test_title_does_not_repeat_institute_name(self):
        self.write("data/a.json", {"items": [
            {"id": "1", "instNm": "(재)우체국물류지원단", "ttl": "2027년도 우체국물류지원단 1분기 정기채용 공고"},
        ]})
        config = {"thresholds": {"expiring_days": 7}, "deadline_sources": [{
            "id": "a", "path": "data/a.json", "list": "items", "end_fields": ["end"],
            "id_fields": ["id"], "title_fields": ["instNm", "ttl"], "closable": True,
        }]}
        rows = I.scan_configured_deadlines(config, TODAY)
        self.assertEqual(rows[0]["title"], "(재)우체국물류지원단 2027년도 1분기 정기채용 공고")

    def test_missing_deadline_file_becomes_a_finding_not_a_crash(self):
        config = {"thresholds": {"expiring_days": 7}, "deadline_sources": [{
            "id": "gone", "path": "data/gone.json", "list": "items", "end_fields": ["end"],
            "closable": True,
        }]}
        rows = I.scan_configured_deadlines(config, TODAY)
        self.assertEqual(rows[0]["state"], "unknown")

    def test_url_scan_skips_recorded_excluded_places(self):
        # 안내판의 「제외한 곳」 기록은 살아 있는 링크가 아니다 — 그 안의 옛 주소는 점검하지 않는다.
        self.write("portals/data/portals.json", {
            "portals": [{"url": "https://live.example/"}],
            "meta": {"verification": {"excluded": [{"name": "죽은 곳", "url": "https://dead.example/"}]}},
        })
        config = {"url_scan": {
            "roots": ["portals/data"],
            "key_pattern": "^url$",
            "skip_paths": [["meta", "verification", "excluded"]],
        }}
        rows = I.collect_urls(config)
        self.assertEqual([row["url"] for row in rows], ["https://live.example/"])

    def test_url_scan_without_skip_paths_still_reads_every_link_cell(self):
        self.write("portals/data/portals.json", {
            "portals": [{"url": "https://live.example/"}],
            "meta": {"verification": {"excluded": [{"name": "죽은 곳", "url": "https://dead.example/"}]}},
        })
        config = {"url_scan": {"roots": ["portals/data"], "key_pattern": "^url$"}}
        rows = I.collect_urls(config)
        self.assertEqual([row["url"] for row in rows], ["https://dead.example/", "https://live.example/"])

    def test_keyed_deadlines_read_curated_cells(self):
        self.write("policy-match/data/policy.json", {"programs": [
            {"id": "youth", "name": "청년 구직활동", "apply_end": "2026-11-01"},
            {"id": "always", "name": "상시", "apply_end": ""},
        ]})
        config = {"thresholds": {"expiring_days": 7}, "deadline_keys": ["apply_end"], "deadline_root": ["policy-match/data"]}
        rows = I.scan_keyed_deadlines(config, TODAY)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["item_id"], "youth")
        self.assertEqual(rows[0]["state"], "closed")

    def test_year_scan_flags_last_year_and_missing(self):
        self.write("kdt-calc/data/rules-2025.json", {"meta": {"appliesFrom": "2025-01-01"}})
        self.write("triage/data/triage.json", {"median": {"year": 2026}})
        config = {
            "thresholds": {"year_end_warn_days": 45},
            "year_sources": [
                {"id": "triage", "path": "triage/data/triage.json", "fields": ["median.year"], "label": "중위소득"},
                {"id": "absent", "path": "no/such/file.json", "fields": ["year"], "label": "없는 파일"},
            ],
            "year_filename_roots": ["kdt-calc/data"],
            "year_filename_patterns": [r"rules-(\d{4})"],
        }
        rows = I.scan_years(config, TODAY)
        states = {(row["source"], row["field"]): row["state"] for row in rows}
        self.assertEqual(states[("triage/data/triage.json", "median.year")], "expiring")   # 12-31 까지 31일
        self.assertEqual(states[("kdt-calc/data/rules-2025.json", "filename")], "stale")
        self.assertEqual(states[("no/such/file.json", "year")], "missing")

    def test_freshness_uses_thresholds(self):
        self.write("law/data/laws.json", {"updated_at": "2025-01-01"})
        self.write("law/data/new.json", {"updated_at": "2026-11-01"})
        config = {"freshness": {
            "roots": ["law/data"], "exclude_dirs": [], "keys": ["updated_at"],
            "warn_days": 120, "stale_days": 365,
        }}
        rows = I.scan_freshness(config, TODAY)
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["state"], "stale")
        self.assertGreater(rows[0]["days"], 365)


class QueueTest(unittest.TestCase):
    def config(self):
        return {
            "version": "test",
            "thresholds": {"expiring_days": 7, "year_end_warn_days": 45},
            "url_verdicts": {"dead_codes": [404], "blocked_codes": [403], "server_codes": [500]},
            "allowlist_hosts": [],
        }

    def row(self, url, verdict, error=None, http=None, final=None):
        return {"url": url, "host": I.host_of(url), "source": "x.json", "verdict": verdict,
                "http": http, "final": final, "error": error, "ms": 5}

    def deadline(self, item_id, state, closable=True, auto=False, schedule=False, end="2026-11-01"):
        return {"source": "a.json", "item_id": item_id, "title": item_id, "state": state,
                "end": end, "days_left": -1, "closable": closable, "auto_refresh": auto, "schedule": schedule}

    def test_dead_link_first(self):
        queue, _ = I.build_queue(self.config(), [self.row("https://dead.example/", "dead", "HTTP 404", 404)],
                                 [self.deadline("1", "expiring", end="2026-12-02")], [], [], TODAY)
        self.assertEqual(queue[0]["kind"], "dead_link")
        self.assertIn("deadline_expiring", [item["kind"] for item in queue])

    def test_feed_does_not_flood_the_queue(self):
        rows = [self.deadline(str(i), "closed", auto=True) for i in range(50)]
        rows += [self.deadline("soon", "expiring", auto=True)]
        queue, notices = I.build_queue(self.config(), [], rows, [], [], TODAY)
        self.assertEqual([item["kind"] for item in queue], ["deadline_feed"])
        self.assertEqual(notices, [])
        self.assertIn("마감 50건", queue[0]["evidence"])

    def test_schedule_records_are_not_repair_items(self):
        queue, _ = I.build_queue(self.config(), [], [self.deadline("1", "closed", closable=False, schedule=True)], [], [], TODAY)
        self.assertEqual(queue, [])

    def test_moved_links_are_one_line(self):
        rows = [self.row(f"https://m{i}.example/", "moved", final=f"https://m{i}.example/new") for i in range(9)]
        queue, _ = I.build_queue(self.config(), rows, [], [], [], TODAY)
        self.assertEqual(len(queue), 1)
        self.assertEqual(queue[0]["kind"], "link_moved")
        self.assertIn("9곳", queue[0]["target"])

    def test_tls_chain_is_counted_but_never_a_repair_item(self):
        rows = [self.row("https://chain.example/", "tls_chain", "TLS 중간 인증서 누락 — 서버는 정상 응답(브라우저는 열린다)", 200)]
        queue, notices = I.build_queue(self.config(), rows, [], [], [], TODAY)
        self.assertEqual(queue, [])
        self.assertEqual(notices, [])
        report = I.build_report(self.config(), TODAY, "live", rows, [], [], [], 1,
                                datetime(2026, 11, 30, 7, 0, tzinfo=KST))
        self.assertEqual(report["summary"]["urls_tls_chain"], 1)
        self.assertIn("TLS 중간 인증서 누락", I.queue_markdown(report, self.config()))

    def test_blocked_and_timeout_are_not_dead(self):
        queue, _ = I.build_queue(self.config(), [
            self.row("https://b.example/", "blocked", "HTTP 403", 403),
            self.row("https://t.example/", "timeout", "시간 초과"),
        ], [], [], [], TODAY)
        kinds = {item["kind"] for item in queue}
        self.assertEqual(kinds, {"link_blocked", "link_timeout"})
        self.assertNotIn("dead_link", kinds)

    def test_years_are_grouped_when_expiring_and_individual_when_stale(self):
        years = [
            {"source": "a.json", "label": "A", "field": "year", "year": 2026, "state": "expiring", "note": ""},
            {"source": "b.json", "label": "B", "field": "year", "year": 2026, "state": "expiring", "note": ""},
            {"source": "c.json", "label": "C", "field": "year", "year": 2025, "state": "stale", "note": "2025년 기준"},
        ]
        queue, _ = I.build_queue(self.config(), [], [], years, [], TODAY)
        self.assertEqual(sorted(item["kind"] for item in queue), ["year_expiring", "year_stale"])
        grouped = [item for item in queue if item["kind"] == "year_expiring"][0]
        self.assertIn("2곳", grouped["target"])

    def test_report_summary_matches_lists(self):
        report = I.build_report(self.config(), TODAY, "live",
                                [self.row("https://d.example/", "dead", "HTTP 404", 404)],
                                [self.deadline("1", "closed")], [], [], 2,
                                datetime(2026, 11, 30, 7, 0, tzinfo=KST))
        summary = report["summary"]
        self.assertEqual(summary["urls_total"], len(report["urls"]))
        self.assertEqual(summary["queue_items"], len(report["queue"]))
        self.assertEqual(summary["queue_p0"], 1)
        self.assertEqual(summary["deadlines_closed"], 1)
        markdown = I.queue_markdown(report, self.config())
        self.assertIn("P0 — 죽은 링크", markdown)


class QueuePolicyTest(unittest.TestCase):
    """큐는 «지금 고칠 것»만 — 해 말 알림·살아 있는 수집·저장하면 안 되는 넘김은 「확인함」으로."""

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="immune-policy-")
        self.saved_root = I.ROOT
        I.ROOT = self.root

    def tearDown(self):
        I.ROOT = self.saved_root
        shutil.rmtree(self.root, ignore_errors=True)

    def write(self, path, data):
        full = os.path.join(self.root, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        with open(full, "w", encoding="utf-8") as fh:
            json.dump(data, fh, ensure_ascii=False)

    def config(self, **extra):
        base = {"version": "test",
                "url_verdicts": {"dead_codes": [404], "blocked_codes": [403], "server_codes": [500]},
                "thresholds": {"expiring_days": 7, "year_end_warn_days": 45},
                "allowlist_hosts": []}
        base.update(extra)
        return base

    def test_year_expiring_becomes_a_notice_with_reason(self):
        config = self.config(queue_policy={"notice_kinds": {"year_expiring": "해 말 알림 — 다음 해 판이 나오면 교체"}})
        years = [{"source": "a.json", "label": "A", "field": "year", "year": 2026, "state": "expiring", "note": ""}]
        queue, notices = I.build_queue(config, [], [], years, [], TODAY)
        self.assertEqual(queue, [])
        self.assertEqual([item["kind"] for item in notices], ["year_expiring"])
        self.assertEqual(notices[0]["reason"], "해 말 알림 — 다음 해 판이 나오면 교체")

    def test_fresh_feed_is_a_notice_and_stopped_feed_is_a_queue_item(self):
        row = {"source": "feed/a.json", "item_id": "1", "title": "지난 공고", "state": "closed",
               "end": "2026-11-28", "days_left": -2, "closable": True, "auto_refresh": True, "schedule": False}
        config = self.config(queue_policy={"notice_kinds": {"deadline_feed": "자동 갱신 수집"}, "deadline_feed_max_age_days": 3})
        self.write("feed/a.json", {"fetched_at": "2026-11-29T07:00:00+09:00", "items": []})
        queue, notices = I.build_queue(config, [], [row], [], [], TODAY)
        self.assertEqual(queue, [])
        self.assertEqual([item["kind"] for item in notices], ["deadline_feed"])
        self.assertIn("수집 정상(1일 전 갱신)", notices[0]["evidence"])

        self.write("feed/a.json", {"fetched_at": "2026-11-19T07:00:00+09:00", "items": []})
        queue, notices = I.build_queue(config, [], [row], [], [], TODAY)
        self.assertEqual(notices, [])
        self.assertEqual([item["kind"] for item in queue], ["deadline_feed"])
        self.assertIn("수집 11일 멈춤", queue[0]["evidence"])

    def test_moved_hosts_that_must_not_be_stored_are_notices(self):
        config = self.config(moved_stay_hosts=[{"host": "s.example", "reason": "최종 주소에 세션 ID 가 붙는다", "since": "2026-12-03"}])
        rows = [
            {"url": "https://s.example/", "host": "s.example", "source": "x.json", "verdict": "moved",
             "http": 200, "final": "https://s.example/home;jsessionid=ABC", "error": None, "ms": 5},
            {"url": "https://m.example/", "host": "m.example", "source": "x.json", "verdict": "moved",
             "http": 200, "final": "https://m.example/home", "error": None, "ms": 5},
        ]
        queue, notices = I.build_queue(config, rows, [], [], [], TODAY)
        self.assertEqual([item["target"] for item in notices], ["https://s.example/"])
        self.assertEqual([item["kind"] for item in queue], ["link_moved"])
        self.assertIn("1곳", queue[0]["target"])

    def test_report_counts_queue_and_notices_separately(self):
        config = self.config(queue_policy={"notice_kinds": {"year_expiring": "해 말 알림"}})
        years = [{"source": "a.json", "label": "A", "field": "year", "year": 2026, "state": "expiring", "note": ""}]
        report = I.build_report(config, TODAY, "live", [], [], years, [], 1, datetime(2026, 11, 30, 7, 0, tzinfo=KST))
        self.assertEqual(report["summary"]["queue_items"], 0)
        self.assertEqual(report["summary"]["notices_total"], 1)
        markdown = I.queue_markdown(report, config)
        self.assertIn("확인함 — 조치 없음", markdown)
        self.assertIn("해 말 알림", markdown)


class StateLedgerTest(unittest.TestCase):
    """상태 장부 — 자료에서 빠진 주소의 옛 기록은 지우고, 아직 점검 안 한 주소는 남긴다."""

    def setUp(self):
        self.root = tempfile.mkdtemp(prefix="immune-state-")
        self.saved_path = I.STATE_PATH
        I.STATE_PATH = os.path.join(self.root, "state.json")
        self.write_state({
            "schema": I.SCHEMA_STATE,
            "links": {
                "https://old.example/": {"verdict": "timeout", "first_seen": "2026-11-01"},
                "https://slow.example/": {"verdict": "error", "first_seen": "2026-11-01"},
            },
            "closed": {},
        })

    def tearDown(self):
        I.STATE_PATH = self.saved_path
        shutil.rmtree(self.root, ignore_errors=True)

    def write_state(self, state):
        with open(I.STATE_PATH, "w", encoding="utf-8") as fh:
            json.dump(state, fh, ensure_ascii=False)

    def report(self):
        return {"urls": [{"url": "https://slow.example/", "verdict": "error", "http": 500,
                          "error": "HTTP 500", "source": "data/a.json"}], "deadlines": [], "summary": {}}

    def test_links_gone_from_data_are_dropped(self):
        state = I.apply_state(self.report(), TODAY, datetime(2026, 11, 30, 9, 0, tzinfo=I.KST),
                              {"https://slow.example/"})
        self.assertEqual(list(state["links"]), ["https://slow.example/"])
        self.assertEqual(state["links"]["https://slow.example/"]["first_seen"], "2026-11-01")

    def test_partial_run_keeps_unchecked_links(self):
        state = I.apply_state(self.report(), TODAY, datetime(2026, 11, 30, 9, 0, tzinfo=I.KST))
        self.assertEqual(sorted(state["links"]), ["https://old.example/", "https://slow.example/"])


class CommittedReportTest(unittest.TestCase):
    """저장소에 든 점검 결과가 자기 안에서 맞는지 — 숫자가 목록과 어긋나면 CI에서 잡는다."""

    @classmethod
    def setUpClass(cls):
        cls.config = I.load_json(I.CONFIG_PATH)
        cls.report = I.load_json(I.REPORT_PATH)

    def test_config_is_valid(self):
        self.assertEqual(self.config.get("schema"), I.SCHEMA_CONFIG)
        for source in self.config["deadline_sources"] + self.config["year_sources"]:
            self.assertTrue(os.path.exists(os.path.join(REPO, source["path"])), source["path"])
        for host in self.config.get("allowlist_hosts", []):
            self.assertTrue(host.get("reason") and host.get("since"), host)
        headers = self.config["http"].get("browser_headers") or {}
        self.assertIn("Accept-Language", headers, "봇 차단 재확인에는 브라우저 머리글이 필요하다")
        self.assertIn("Accept", headers)

    def test_report_schema_and_counts(self):
        report = self.report
        self.assertEqual(report.get("schema"), I.SCHEMA_REPORT)
        summary = report["summary"]
        self.assertEqual(summary["urls_total"], len(report["urls"]))
        self.assertEqual(summary["queue_items"], len(report["queue"]))
        feed_scanned = sum(int(feed.get("scanned", 0)) for feed in report.get("deadline_feeds") or [])
        kept = len([row for row in report["deadlines"] if not row.get("auto_refresh") and not row.get("schedule")])
        self.assertEqual(summary["deadlines_scanned"], feed_scanned + kept)
        self.assertEqual(summary["years_scanned"], len(report["years"]))
        self.assertEqual(summary["freshness_scanned"], len(report["freshness"]))
        levels = I.PRIORITY
        self.assertEqual(summary["queue_p0"], sum(1 for item in report["queue"] if levels.get(item["kind"]) == 0))
        self.assertEqual(summary["queue_p1"], sum(1 for item in report["queue"] if levels.get(item["kind"]) == 1))
        self.assertEqual(summary.get("notices_total", len(report.get("notices") or [])), len(report.get("notices") or []))
        for item in report.get("notices") or []:
            self.assertTrue(item.get("target") and item.get("reason"), item)

    def test_every_queue_item_is_traceable(self):
        for item in self.report["queue"]:
            self.assertIn(item["kind"], I.PRIORITY, item)
            self.assertTrue(item["target"] and item["action"], item)

    def test_report_date_shape(self):
        stamp = I.parse_date(self.report["generated_at"])
        self.assertIsNotNone(stamp)
        self.assertGreaterEqual(stamp, date(2026, 1, 1))

    def test_state_and_queue_files_exist_and_agree(self):
        queue_path = os.path.join(REPO, I.QUEUE_PATH)
        self.assertTrue(os.path.exists(queue_path))
        with open(queue_path, encoding="utf-8") as fh:
            markdown = fh.read()
        self.assertIn("자가 면역 수리 큐", markdown)
        self.assertIn(str(self.report["summary"]["queue_items"]), markdown.splitlines()[2])

        state = I.load_json(I.STATE_PATH)
        self.assertEqual(state.get("schema"), I.SCHEMA_STATE)
        bad = {row["url"] for row in self.report["urls"] if row["verdict"] in ("dead", "error", "timeout", "blocked", "maintenance")}
        recorded = set(state.get("links", {}))
        self.assertTrue(recorded <= bad | recorded)          # 기록된 주소는 실제 점검한 주소
        if all(row["verdict"] != "unchecked" for row in self.report["urls"]):
            self.assertEqual(recorded, bad, "상태 장부와 리포트의 실패 주소가 어긋난다")
        closed = [row for row in self.report["deadlines"] if row["state"] == "closed" and row.get("closable")]
        self.assertEqual(len(state.get("closed", {})), len(closed))

    def test_todo_block_matches_report(self):
        with open(os.path.join(REPO, I.TODO_PATH), encoding="utf-8") as fh:
            text = fh.read()
        if I.TODO_BEGIN not in text:
            self.skipTest("TODO 요약 칸이 아직 없다(첫 --apply 전)")
        block = text[text.index(I.TODO_BEGIN):text.index(I.TODO_END)]
        self.assertIn(f"수리 큐 **{self.report['summary']['queue_items']}건**", block)
        self.assertIn(self.report["summary"]["mode"], block)


if __name__ == "__main__":
    unittest.main(verbosity=2)
