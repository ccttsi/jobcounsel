#!/usr/bin/env python3
"""공공데이터 Open API 주기 동기화 — 공통 모듈

이 모듈은 `sync_openapi_daily.py`·`sync_openapi_weekly.py`·`sync_openapi_monthly.py`가
함께 쓰는 인증키·호출·파싱·저장 도구다. 표준 라이브러리만 쓴다(러너에 pip 설치 없음).

지재권 원칙
-----------
대상 API는 모두 공공데이터포털에서 **이용허락범위 제한 없음**으로 승인받았거나
(금융위원회·한국산업인력공단·재정경제부·국세청·한국산업인력공단 Q-net),
**공공누리 제1유형**(법제처 국가법령정보·커리어넷) / **OpenDART 공식 OpenAPI**다.
커리어넷은 공공데이터포털 「교육부_커리어넷 직업정보」(`15056641`)의 이용허락범위가
**제3자 권리 포함(저작권 표시)·공공저작물 출처표시(제1유형)**이고, 커리어넷 이용약관 제22조 4항이
서비스로 얻은 정보의 복사·변경·전송을 사전 승낙 없이 금지하므로, 서술문(하는 일·적성 등)은
저장하지 않고 **직업명·분류·연봉구간·전망 같은 사실 필드와 공식 원문 주소만** 저장한다.
응답 값은 가공하지 않고 API가 준 그대로 저장하며, 값이 없으면 빈 문자열·null로 두고
지어내지 않는다. 각 산출물의 `source`에 서비스 ID·공식 URL·이용허락범위를 함께 남긴다.

비밀키
------
`DATA_GO_KR_API_KEY`·`OPENDART_API_KEY`·`CAREERNET_API_KEY` 환경변수를 먼저 읽고, 없으면
저장소 밖 `.secrets/` 파일을 읽는다(로컬 드라이런용). 키는 어떤 산출물·로그에도 쓰지 않는다
(저장하는 값은 응답 내용뿐이고, 요청 주소에 붙은 키는 남기지 않는다).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from collect_gate import check_document, check_items  # noqa: E402  — 수집 사전 검증 게이트

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT / "data" / "openapi"
SECRETS_DIR = ROOT.parent / ".secrets"
KST = timezone(timedelta(hours=9))

SCHEMA = "jobcounsel.openapi.v1"
USER_AGENT = "jobcounsel-openapi-sync/1.0 (+https://witw.pages.dev)"

# 커리어넷(진로정보망) Open API — 한 주소에 svcCode·gubun으로 서비스를 고른다(2026-11-23 연결).
# 공식 안내: https://www.career.go.kr/cnet/front/openapi/openApiMainCenter.do
CAREERNET_URL = "https://www.career.go.kr/cnet/openapi/getOpenApi"
CAREERNET_NOTE = (
    "공공데이터포털 15056641 「교육부_커리어넷 직업정보」 이용허락범위 = 제3자 권리 포함(저작권 표시)·"
    "공공저작물 출처표시(제1유형). 커리어넷 사이트 하단은 ⓒ KRIVET ALL RIGHTS RESERVED이고 "
    "이용약관 제22조 4항은 서비스로 얻은 정보의 복사·변경·전송을 사전 승낙 없이 금지한다 — "
    "그래서 서술문(하는 일·적성·취업현황 등)은 저장하지 않고 사실·수치 필드와 공식 원문 주소만 저장한다."
)

# 공공데이터포털 서비스 메타데이터(공식 페이지 기준). 이용허락범위는 신청 화면과 같은 값이다.
SOURCES = {
    "alio_recruitment": {
        "name": "재정경제부_공공기관 채용정보 조회서비스",
        "provider": "재정경제부",
        "service_id": "15125273",
        "endpoint": "https://apis.data.go.kr/1051000/recruitment/list",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15125273/openapi.do",
        "update_cycle": "실시간",
        "tier": "daily",
        "path": "alio/recruitment.json",
    },
    "qual_exam_schedule": {
        "name": "한국산업인력공단_국가자격 시험일정 조회 서비스",
        "provider": "한국산업인력공단",
        "service_id": "15074408",
        "endpoint": "https://apis.data.go.kr/B490007/qualExamSchd/getQualExamSchdList",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15074408/openapi.do",
        "update_cycle": "실시간",
        "tier": "daily",
        "path": "qnet/exam-schedule.json",
    },
    "ncs_training": {
        "name": "한국산업인력공단_NCS 훈련과정 정보",
        "provider": "한국산업인력공단",
        "service_id": "15086447",
        "endpoint": "https://apis.data.go.kr/B490007/ncsTrainingCource/openapi18",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15086447/openapi.do",
        "update_cycle": "실시간",
        "tier": "weekly",
        "path": "ncs/training-courses.json",
    },
    "fsc_corp_basic": {
        "name": "금융위원회_기업기본정보",
        "provider": "금융위원회",
        "service_id": "15043184",
        "endpoint": "https://apis.data.go.kr/1160100/service/GetCorpBasicInfoService_V2/getCorpOutline_V2",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15043184/openapi.do",
        "update_cycle": "월 1회(공시 반영)",
        "tier": "monthly",
        "path": "fsc/corp-basic.json",
    },
    "fsc_fin_stat": {
        "name": "금융위원회_기업 재무정보",
        "provider": "금융위원회",
        "service_id": "15043459",
        "endpoint": "https://apis.data.go.kr/1160100/service/GetFinaStatInfoService_V2/getSummFinaStat_V2",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15043459/openapi.do",
        "update_cycle": "월 1회(공시 반영)",
        "tier": "monthly",
        "path": "fsc/fin-stat.json",
    },
    "qnet_pass_rate": {
        "name": "한국산업인력공단_연도별 회별 국가기술자격 합격률",
        "provider": "한국산업인력공단",
        "service_id": "15089380",
        "endpoint": "http://openapi.q-net.or.kr/api/service/rest/InquiryQualPassRateSVC/getList",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15089380/openapi.do",
        "update_cycle": "연 1회(회차 발표)",
        "tier": "monthly",
        "path": "qnet/pass-rate.json",
    },
    "qnet_stats": {
        "name": "한국산업인력공단_산업인력 국가기술자격 통계 정보",
        "provider": "한국산업인력공단",
        "service_id": "15025329",
        "endpoint": "http://openapi.q-net.or.kr/api/service/rest/InquiryStatSVC/getTotExamList",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15025329/openapi.do",
        "update_cycle": "연 1회(통계 발표)",
        "tier": "monthly",
        "path": "qnet/stats.json",
    },
    "dart_corp_map": {
        "name": "OpenDART 기업 고유번호",
        "provider": "금융감독원 전자공시시스템",
        "service_id": "OpenDART corpCode.xml",
        "endpoint": "https://opendart.fss.or.kr/api/corpCode.xml",
        "license": "OpenDART 공식 OpenAPI(이용약관)",
        "official_url": "https://opendart.fss.or.kr/",
        "update_cycle": "월 1회",
        "tier": "monthly",
        "path": "dart/corp-map.json",
    },
    "dart_disclosures": {
        "name": "OpenDART 공시목록",
        "provider": "금융감독원 전자공시시스템",
        "service_id": "OpenDART list.json",
        "endpoint": "https://opendart.fss.or.kr/api/list.json",
        "license": "OpenDART 공식 OpenAPI(이용약관)",
        "official_url": "https://opendart.fss.or.kr/",
        "update_cycle": "월 1회",
        "tier": "monthly",
        "path": "dart/disclosures.json",
    },
    "law_revision": {
        "name": "법제처_국가법령정보 공유서비스",
        "provider": "법제처",
        "service_id": "15000115",
        "endpoint": "https://apis.data.go.kr/1170000/law/lawSearchList.do",
        "license": "공공누리 제1유형",
        "official_url": "https://www.data.go.kr/data/15000115/openapi.do",
        "update_cycle": "수시(공포·시행)",
        "tier": "monthly",
        "path": "law/revisions.json",
    },
    "nts_business_status": {
        "name": "국세청_사업자등록정보 진위확인 및 상태조회 서비스",
        "provider": "국세청",
        "service_id": "15081808",
        "endpoint": "https://api.odcloud.kr/api/nts-businessman/v1/status",
        "license": "이용허락범위 제한 없음",
        "official_url": "https://www.data.go.kr/data/15081808/openapi.do",
        "update_cycle": "실시간(30분 주기)",
        "tier": "monthly",
        "path": "nts/status.json",
    },
    # ---------------------------------------------------------------- 커리어넷(한국직업능력연구원·교육부)
    # 직업정보(JOB)는 커리어넷 공지에 따라 2023년 8월 개편 이후 제공 중단이 예고된 서비스다.
    # 그래도 2026-11-23 현재 응답하며, 개편 전 직업사전 454건을 준다(개편 뒤 직업백과와 항목 수가 다르다).
    "careernet_jobs": {
        "name": "커리어넷 직업정보(직업사전)",
        "provider": "한국직업능력연구원(교육부 지원) 커리어넷",
        "service_id": "커리어넷 OpenAPI · svcCode=JOB",
        "endpoint": CAREERNET_URL,
        "license": "공공누리 제1유형(출처 표시)",
        "license_note": CAREERNET_NOTE,
        "official_url": "https://www.career.go.kr/cnet/front/openapi/openApiJobCenter.do",
        "update_cycle": "수시(2023년 8월 개편 이후 제공 중단 예고)",
        "tier": "monthly",
        "path": "careernet/jobs.json",
    },
    "careernet_job_types": {
        "name": "커리어넷 직업분류(37개 직군)",
        "provider": "한국직업능력연구원(교육부 지원) 커리어넷",
        "service_id": "커리어넷 OpenAPI · svcCode=JOB_TYPE",
        "endpoint": CAREERNET_URL,
        "license": "공공누리 제1유형(출처 표시)",
        "license_note": CAREERNET_NOTE,
        "official_url": "https://www.career.go.kr/cnet/front/openapi/openApiJobCenter.do",
        "update_cycle": "수시",
        "tier": "monthly",
        "path": "careernet/job-types.json",
    },
    "careernet_majors": {
        "name": "커리어넷 학과정보(대학교)",
        "provider": "한국직업능력연구원(교육부 지원) 커리어넷",
        "service_id": "커리어넷 OpenAPI · svcCode=MAJOR",
        "endpoint": CAREERNET_URL,
        "license": "공공누리 제1유형(출처 표시)",
        "license_note": CAREERNET_NOTE,
        "official_url": "https://www.career.go.kr/cnet/front/openapi/openApiMajorCenter.do",
        "update_cycle": "수시",
        "tier": "monthly",
        "path": "careernet/majors.json",
    },
    "careernet_high_majors": {
        "name": "커리어넷 학과정보(고등학교)",
        "provider": "한국직업능력연구원(교육부 지원) 커리어넷",
        "service_id": "커리어넷 OpenAPI · svcCode=MAJOR",
        "endpoint": CAREERNET_URL,
        "license": "공공누리 제1유형(출처 표시)",
        "license_note": CAREERNET_NOTE,
        "official_url": "https://www.career.go.kr/cnet/front/openapi/openApiMajorCenter.do",
        "update_cycle": "수시",
        "tier": "monthly",
        "path": "careernet/high-majors.json",
    },
}


# 커리어넷 산출물의 쓰임 범위·확인 근거·알림 — 네 소스가 같은 문장을 쓴다(파일에 함께 남긴다).
for _careernet_key in ("careernet_jobs", "careernet_job_types", "careernet_majors", "careernet_high_majors"):
    SOURCES[_careernet_key]["usage_scope"] = (
        "사실·수치 필드(이름·분류·연봉구간·전망·관련학과명 등)와 공식 원문 주소만 저장한다. "
        "하는 일·적성 및 흥미 같은 서술문은 저장하지 않고 원문 페이지로 넘긴다."
    )
    SOURCES[_careernet_key]["check_basis"] = (
        "공공데이터포털 15056641 이용허락범위(제3자 권리 포함·공공저작물 출처표시 제1유형, "
        "2025-05-27 수정본)를 2026-11-23 직접 확인"
    )
SOURCES["careernet_jobs"]["notice"] = (
    "커리어넷 직업정보 API는 개편에 따라 2023년 8월까지만 제공이 예고된 서비스다. "
    "2026-11-23 현재 응답하며 개편 전 직업사전 454건을 준다 — 커리어넷 새 직업백과의 전체 항목과 수가 다를 수 있다."
)


class AuthPending(RuntimeError):
    """인증 반영 대기(401/403·등록되지 않은 키·인증키 실패). 실패로 몰지 않고 '대기'로 보고한다."""


class SourceError(RuntimeError):
    """그 밖의 호출·파싱 실패."""


class QuotaExceeded(SourceError):
    """일일 호출 한도 초과(429 LIMITED_NUMBER_OF_SERVICE_REQUESTS).

    초당 제한과 달리 **재시도로 풀리지 않는다**(한도는 00:00 KST에 다시 찬다). 다시 부르면
    남은 한도와 실행 시간만 축내므로, 이 오류를 만나면 그 소스는 곧바로 접고 나머지 소스를
    받아 커밋한다(2026-12-01 금융위 429 사고 — 재시도 3회가 다른 소스의 커밋까지 막았다).
    """


def quota_exhausted(body: bytes) -> bool:
    """429 본문이 «일일 한도»인가. 초당 제한(잠깐 쉬면 풀림)과 가른다."""
    text = body.decode("utf-8", errors="replace")
    return (
        "LIMITED_NUMBER_OF_SERVICE_REQUESTS" in text
        or "일일 서비스 요청한도" in text
        or ("returnReasonCode" in text and '"22"' in text)
    )


def notice(level: str, title: str, message: str) -> None:
    """GitHub Actions 주석(::warning/::error) 또는 사람이 읽는 한 줄.

    요약 표(Step Summary)는 실행이 끝나야 보이지만, 주석은 실행 중 화면과 PR 검사 목록에
    바로 뜬다 — 부분 성공을 «초록»으로 넘기면서도 눈에 띄게 남기려고 함께 쓴다.
    """
    line = " ".join(str(message).split())
    if os.environ.get("GITHUB_ACTIONS") == "true":
        print(f"::{level} title={title}::{line}")
    else:
        print(f"[{level}] {title}: {line}")

# ------------------------------------------------------------------ 기본 도우미
def kst_now() -> datetime:
    return datetime.now(KST).replace(microsecond=0)


def load_key(env_name: str, file_name: str) -> str:
    value = os.environ.get(env_name, "").strip()
    if value:
        return value
    path = SECRETS_DIR / file_name
    if path.exists():
        return path.read_text(encoding="utf-8").strip()
    raise SystemExit(
        f"{env_name} 인증키가 없다. GitHub Actions에서는 Secrets로, 로컬에서는 "
        f"{path} 파일로 넣어라."
    )


def _quote(params: dict) -> str:
    return urllib.parse.urlencode(params, safe="", doseq=True)


def _open(req: urllib.request.Request, timeout: int):
    with urllib.request.urlopen(req, timeout=timeout) as res:
        raw = res.read()
        if res.headers.get("Content-Encoding") == "gzip":
            import gzip

            raw = gzip.decompress(raw)
        return res.status, raw


def request_raw(
    url: str,
    params: dict | None = None,
    *,
    data: bytes | None = None,
    headers: dict | None = None,
    timeout: int = 60,
    retries: int = 3,
) -> bytes:
    """GET/POST 한 번 — 429·5xx는 잠깐 쉬었다 다시, 401·403은 AuthPending."""
    full = url + ("&" if "?" in url else "?") + _quote(params) if params else url
    hdrs = {"User-Agent": USER_AGENT, "Accept-Encoding": "gzip", "Accept": "*/*"}
    if headers:
        hdrs.update(headers)
    last = None
    for attempt in range(retries + 1):
        try:
            status, raw = _open(urllib.request.Request(full, data=data, headers=hdrs), timeout)
            return raw
        except urllib.error.HTTPError as exc:
            body = exc.read()[:500]
            if exc.code in (401, 403):
                raise AuthPending(f"HTTP {exc.code}: {body[:200]!r}") from exc
            if exc.code == 429 and quota_exhausted(body):
                # 일일 한도 — 재시도하지 않는다(불러도 같은 답이고, 남은 시간만 버린다).
                raise QuotaExceeded(f"HTTP 429 일일 한도 초과: {body[:200]!r}") from exc
            if exc.code in (429, 500, 502, 503, 504) and attempt < retries:
                last = exc
                time.sleep(1.5 * (attempt + 1))
                continue
            raise SourceError(f"HTTP {exc.code}: {body[:300]!r}") from exc
        except (urllib.error.URLError, TimeoutError, ConnectionError) as exc:
            if attempt < retries:
                last = exc
                time.sleep(1.5 * (attempt + 1))
                continue
            raise SourceError(f"연결 실패: {exc}") from exc
    raise SourceError(f"재시도 끝에 실패: {last}")


def get_json(url: str, params: dict, **kwargs):
    raw = request_raw(url, params, **kwargs)
    text = raw.decode("utf-8", errors="replace").lstrip("\ufeff").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise SourceError(f"JSON이 아니다: {text[:200]}") from exc


def post_json(url: str, params: dict, payload: dict, **kwargs):
    raw = request_raw(
        url,
        params,
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        **kwargs,
    )
    text = raw.decode("utf-8", errors="replace").lstrip("\ufeff").strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as exc:
        raise SourceError(f"JSON이 아니다: {text[:200]}") from exc


def parse_xml(raw: bytes):
    """XML → dict. 같은 이름이 여러 번 나오면 list. CDATA는 ElementTree가 text로 준다."""
    try:
        root = ET.fromstring(raw)
    except ET.ParseError as exc:
        raise SourceError(f"XML 파싱 실패: {exc} — {raw[:200]!r}") from exc
    return {root.tag.split("}")[-1]: _element(root)}


def _element(node):
    children = list(node)
    if not children:
        return (node.text or "").strip()
    out = {}
    for child in children:
        key = child.tag.split("}")[-1]
        value = _element(child)
        if key in out:
            if not isinstance(out[key], list):
                out[key] = [out[key]]
            out[key].append(value)
        else:
            out[key] = value
    return out


def as_list(value) -> list:
    if value is None or value == "":
        return []
    return value if isinstance(value, list) else [value]


def body_items(body) -> list:
    """공공데이터포털 응답의 `body.items`가 list인 경우와 `{item: [...]}`인 경우를 모두 받는다."""
    if not isinstance(body, dict):
        return []
    items = body.get("items")
    if isinstance(items, list):
        return items
    if isinstance(items, dict):
        return as_list(items.get("item"))
    return []


def gateway_code(payload: dict) -> tuple[str, str]:
    """공공데이터포털 공통 응답의 결과코드·메시지를 꺼낸다(모양이 여러 가지다).

    **`OpenAPI_ServiceResponse.cmmMsgHeader` 도 본다**(2026-12-02). 이 모양을 못 보면 오류 응답이
    «코드도 메시지도 없는 정상 응답»으로 지나가 **0건 성공**으로 둔갑하고, 기존 파일을 빈 파일로
    덮어썼다 — 국가자격 시험일정이 12-02 이렇게 160건 → 0건이 됐다(`returnReasonCode 04` · «HTTP 에러»).
    """
    if not isinstance(payload, dict):
        return "", ""
    service = payload.get("OpenAPI_ServiceResponse")
    if isinstance(service, dict):
        header = service.get("cmmMsgHeader")
        header = header if isinstance(header, dict) else service
        code = header.get("returnReasonCode") or header.get("resultCode") or ""
        msg = header.get("returnAuthMsg") or header.get("errMsg") or header.get("resultMsg") or ""
        if code or msg:
            return str(code), str(msg)
    for key in ("header", "dataInfo", "response"):
        node = payload.get(key)
        if isinstance(node, dict):
            code = node.get("resultCode") or node.get("code") or ""
            msg = node.get("resultMsg") or node.get("message") or ""
            if code or msg:
                return str(code), str(msg)
    return str(payload.get("resultCode", "")), str(payload.get("resultMsg", ""))


AUTH_HINTS = ("인증", "SERVICE_KEY", "등록되지 않은", "활용신청", "권한")
QUOTA_CODES = ("22",)   # returnReasonCode 22 — 일일 서비스 요청한도 초과
AUTH_CODES = ("20", "30", "31", "32")


def ensure_ok(payload: dict, ok_codes=("00", "000", "0", "200")) -> None:
    code, msg = gateway_code(payload)
    if code in ok_codes or (not code and not msg):
        return
    if code in QUOTA_CODES:
        raise QuotaExceeded(f"결과코드 {code}: {msg}")
    if any(hint in msg for hint in AUTH_HINTS) or code in AUTH_CODES:
        raise AuthPending(f"결과코드 {code}: {msg}")
    raise SourceError(f"결과코드 {code}: {msg}")


# ------------------------------------------------------------------ 저장
def _canonical(items) -> str:
    return json.dumps(items, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def envelope(key: str, items: list, fetched_at: str, extra: dict | None = None) -> dict:
    meta = SOURCES[key]
    out = {
        "schema": SCHEMA,
        "source": {
            "key": key,
            "name": meta["name"],
            "provider": meta["provider"],
            "service_id": meta["service_id"],
            "endpoint": meta["endpoint"],
            "license": meta["license"],
            "license_note": meta.get("license_note")
            or "공공데이터포털 이용허락범위 제한 없음 / 공공누리 제1유형 / OpenDART 공식 OpenAPI",
            "checked_at": fetched_at,
            "official_url": meta["official_url"],
            "update_cycle": meta["update_cycle"],
        },
        "fetched_at": fetched_at,
        "count": len(items),
        "items": items,
    }
    for extra_key in ("usage_scope", "check_basis", "notice"):
        value = meta.get(extra_key)
        if value:
            out["source"][extra_key] = value
    if extra:
        out.update(extra)
    return out


def _gate(key: str, items: list) -> None:
    """**쓰기 직전** 관문 — 라이선스 표기·미래 시행일·출처·기준일을 본다(`collect_gate.py`).

    막히면 파일을 쓰지 않고 그 소스를 실패로 보고한다. 잘못된 자료가 저장소에 한 번도
    들어오지 않게 하는 것이 목적이라, 저장된 뒤에 훑는 CI 검사(`validate_repo.py`)보다 앞선다.
    """
    meta = SOURCES[key]
    report = check_items(
        items,
        license=meta["license"],
        source_url=meta["official_url"],
        fetched_at=kst_now().isoformat(),
        source_name=meta["name"],
    )
    if report.ok:
        if report.noted:
            print(f"  · 수집 게이트 참고 {len(report.noted)}건 — {report.noted[0]}")
        return
    shown = " | ".join(report.blocked[:3])
    rest = len(report.blocked) - 3
    raise SourceError(
        f"수집 게이트 차단 {len(report.blocked)}건 — {shown}"
        + (f" …외 {rest}건" if rest > 0 else "")
        + " (파일을 쓰지 않았다)"
    )


ALLOW_EMPTY = False


def set_allow_empty(value: bool) -> None:
    """응답 0건으로 기존 자료를 지우는 것을 허락할지(`--allow-empty`)."""
    global ALLOW_EMPTY
    ALLOW_EMPTY = bool(value)


def write_source(key: str, items: list, *, dry_run: bool = False, extra: dict | None = None) -> bool:
    """바뀐 것이 있을 때만 쓴다. 반환값 = 파일을 새로 썼는지.

    **빈 응답은 기존 자료를 지우지 않는다**(2026-12-02). 원천이 오류 봉투를 주는데 코드를 못 읽거나
    잠시 0건을 주면 «0건 정상»으로 보이고, 그대로 쓰면 멀쩡하던 자료가 빈 파일이 된다
    (국가자격 시험일정 160 → 0건). 정말로 비었으면 `--allow-empty`로 한 번만 허락한다.
    """
    meta = SOURCES[key]
    path = DATA_DIR / meta["path"]
    old = None
    if path.exists():
        try:
            old = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            old = None
    if not items and old and old.get("items") and not ALLOW_EMPTY:
        have = len(old["items"])
        notice("warning", "Open API 빈 응답 — 기존 자료를 지우지 않았다", f"{key}: 응답 0건 (기존 {have:,}건 유지)")
        raise SourceError(
            f"응답이 0건인데 기존 파일에 {have:,}건이 있다 — 지우지 않았다. "
            "원천 오류나 일시 장애일 수 있으니 확인하고, 정말로 비었으면 `--allow-empty`로 다시 돌린다"
        )
    if old and _canonical(old.get("items")) == _canonical(items):
        print(f"  = {key}: 변경 없음 ({len(items):,}건)")
        return False
    _gate(key, items)
    if dry_run:
        print(f"  * {key}: {len(items):,}건 (드라이런 — 쓰지 않음)")
        return True
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = envelope(key, items, kst_now().isoformat(), extra)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(f"  + {key}: {len(items):,}건 → {path.relative_to(ROOT)}")
    return True


def careernet_page(
    key: str,
    svc_code: str,
    *,
    gubun: str = "",
    this_page: int = 1,
    per_page: int = 100,
    extra: dict | None = None,
) -> tuple[list, int | None]:
    """커리어넷 Open API 한 쪽. (행 목록, 전체 건수)를 준다.

    실패는 HTTP 오류가 아니라 **200 + `result.content[0].code` 음수**로 온다
    (`-1` 인증키 실패 · `-2` 인증키 없음). 인증 문제는 `AuthPending`, 그 밖은 `SourceError`로 올린다.
    """
    params = {"apiKey": key, "svcType": "api", "contentType": "json", "svcCode": svc_code}
    if gubun:
        params["gubun"] = gubun
    params["thisPage"] = this_page
    params["perPage"] = per_page
    if extra:
        params.update(extra)
    payload = get_json(CAREERNET_URL, params, timeout=90)
    if not isinstance(payload, dict):
        raise SourceError(f"커리어넷 응답이 객체가 아니다: {str(payload)[:200]}")
    error_node = payload.get("result")
    if isinstance(error_node, dict):
        rows = as_list(error_node.get("content"))
        head = rows[0] if rows else {}
        code = str(head.get("code") or "")
        message = str(head.get("message") or "")
        if code.startswith("-") or "인증키" in message:
            raise AuthPending(f"커리어넷 결과코드 {code}: {message}")
        raise SourceError(f"커리어넷 결과코드 {code}: {message}")
    content = (payload.get("dataSearch") or {}).get("content")
    rows = as_list(content)
    total = None
    for row in rows:
        if isinstance(row, dict) and str(row.get("totalCount") or "").isdigit():
            total = int(row["totalCount"])
            break
    return rows, total


def careernet_all(key: str, svc_code: str, *, gubun: str = "", page_size: int = 100, limit: int = 0) -> list:
    """커리어넷 목록을 끝까지 받는다 — `totalCount`가 응답마다 들어 있어 그 수에 닿을 때까지 넘긴다."""
    rows, total = careernet_page(key, svc_code, gubun=gubun, this_page=1, per_page=page_size)
    if not total or len(rows) >= total:
        return rows[:limit] if limit else rows
    page = 2
    while page <= 60 and len(rows) < total:
        more, _ = careernet_page(key, svc_code, gubun=gubun, this_page=page, per_page=page_size)
        if not more:
            break
        rows.extend(more)
        page += 1
    if limit:
        return rows[:limit]
    if total and len(rows) < total:
        print(f"  ! 커리어넷 {svc_code}{('/' + gubun) if gubun else ''}: {len(rows):,}/{total:,}건만 받았다")
    return rows


def validate_outputs(secret_values: tuple[str, ...] = ()) -> None:
    """산출물이 JSON으로 읽히고 count가 맞는지, 인증키가 섮여 있지 않은지 마지막으로 확인한다."""
    problems = []
    for key, meta in SOURCES.items():
        path = DATA_DIR / meta["path"]
        if not path.exists():
            continue
        raw = path.read_text(encoding="utf-8")
        try:
            doc = json.loads(raw)
        except json.JSONDecodeError as exc:
            problems.append(f"{key}: JSON 구문 오류 {exc}")
            continue
        if doc.get("count") != len(doc.get("items", [])):
            problems.append(f"{key}: count({doc.get('count')})와 items({len(doc.get('items', []))})가 다르다")
        report = check_document(doc, kind="openapi")
        if not report.ok:
            problems.extend(f"{key}: 수집 게이트 — {line}" for line in report.blocked[:3])
        for secret in secret_values:
            if secret and len(secret) > 8 and secret in raw:
                problems.append(f"{key}: 인증키 값이 산출물에 들어 있다")
    if problems:
        for problem in problems:
            print(f"  ! 산출물 검사: {problem}")
        raise SystemExit(2)
    print("산출물 검사 통과 — JSON·count·수집 게이트(라이선스·시행일·출처)·인증키 노출 없음")


MANIFEST_REL = "data/openapi/MANIFEST.json"
MANIFEST_PATH = DATA_DIR / "MANIFEST.json"


def _manifest_row(key: str, meta: dict) -> dict | None:
    """한 소스의 매니페스트 줄 — 파일이 없으면 None."""
    path = DATA_DIR / meta["path"]
    if not path.exists():
        return None
    raw = path.read_bytes()
    try:
        doc = json.loads(raw.decode("utf-8"))
        count, fetched_at = doc.get("count"), doc.get("fetched_at")
    except (json.JSONDecodeError, UnicodeDecodeError):
        count, fetched_at = None, None
    return {
        "key": key,
        "name": meta["name"],
        "service_id": meta["service_id"],
        "tier": meta["tier"],
        "path": f"data/openapi/{meta['path']}",
        "count": count,
        "fetched_at": fetched_at,
        "bytes": len(raw),
        "sha256": hashlib.sha256(raw).hexdigest(),
        "license": meta["license"],
        "official_url": meta["official_url"],
    }


def manifest_document(tiers: list[str] | None = None, *, preserve_missing: bool = True) -> dict:
    """`data/openapi/` 아래 산출물을 훑어 매니페스트를 **통째로 다시 만든다**.

    주기별(daily·weekly·monthly) 파일을 한꺼번에 보므로, 월간 동기화가 다시 만들어도
    일일·주간 항목이 사라지지 않는다(「기존 daily 영역 보존」은 이 «전수 재계산»이 보장한다).
    디스크에 사라진 파일은 **이전 매니페스트의 줄을 그대로 둔다**(preserve_missing) — 리베이스
    층돌을 풀어 가는 중처럼 파일이 잠시 없는 순간에 그 소스의 이력이 지워지지 않게 한다.
    """
    rows = []
    total_bytes = 0
    seen_paths = set()
    for key, meta in SOURCES.items():
        if tiers and meta["tier"] not in tiers:
            continue
        row = _manifest_row(key, meta)
        if row is None:
            continue
        seen_paths.add(row["path"])
        total_bytes += row["bytes"]
        rows.append(row)
    kept = []
    if preserve_missing and MANIFEST_PATH.exists():
        try:
            old = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
            kept = [r for r in old.get("sources") or [] if r.get("path") not in seen_paths]
        except (json.JSONDecodeError, UnicodeDecodeError):
            kept = []  # 층돌 표시(<<<<<<<)가 남은 매니페스트는 이전 줄을 읽을 수 없다 — 버리고 새로 만든다.
    rows.extend(sorted(kept, key=lambda r: str(r.get("path"))))
    total_bytes += sum(int(r.get("bytes") or 0) for r in kept)
    return {
        "schema": SCHEMA,
        "kind": "manifest",
        "generated_at": kst_now().isoformat(),
        "tiers": {tier: sorted({r["key"] for r in rows if r.get("tier") == tier}) for tier in ("daily", "weekly", "monthly")},
        "total_bytes": total_bytes,
        "sources": rows,
        "note": "값은 공식 Open API 응답 그대로다. 확인되지 않은 값은 지어내지 않고 빈 문자열/null로 둔다.",
    }


def _without_time(document: dict) -> dict:
    """바뀜없음 비교용 — 생성 시각만 다른 것을 커밋으로 만들지 않는다."""
    fixed = dict(document)
    fixed.pop("generated_at", None)
    return fixed


def update_manifest(tiers: list[str] | None = None, *, force: bool = False) -> bool:
    """매니페스트를 다시 만들고, 바뀐 것이 있을 때만 쓴다(반환값 = 썼는지).

    force=True는 파일이 있든 없든 다시 쓰는 길 — 리베이스 층돌을 풀면서
    읽은 내용과 상관없이 «지금 디스크의 사실»로 덮어쓸 때 쓴다.
    """
    manifest = manifest_document(tiers)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not force and MANIFEST_PATH.exists():
        try:
            if _without_time(json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))) == _without_time(manifest):
                return False
        except (json.JSONDecodeError, UnicodeDecodeError):
            pass
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return True


# ------------------------------------------------------------------ 커밋·푸시 (GitHub Actions)
#   까닭(2026-12-02 실장애): 일일·주간·월간 세 워크플로가 같은 `data/openapi/MANIFEST.json`을
#   각자 다시 만든다. 한쪽이 먼저 푸시하면 다른 쪽은 `git pull --rebase` 에서 **그 한 파일**로
#   층돌하고 push 가 거절된다(12-01 attempt 2: 수집·검사까지 통과하고도 커밋이 사라졌다).
#   매니페스트는 «디스크의 자료에서 언제든 다시 만들 수 있는 색인»이므로, 층돌이 나면 그 파일만
#   지금 자료로 다시 만들어 리베이스를 이어 가면 맞는 결과가 나온다. «다시 만들기»를 하려면
#   git 을 우리 손에 두어야 해서 커밋·푸시를 여기서 한다 — 워크플로의 커밋 단계는 그대로 두어도
#   «변경 없음»으로 조용히 지나간다(GitHub App 에 workflows 권한이 없어 그 단계는 우리가 고칠 수 없다).


class GitError(RuntimeError):
    """커밋·리베이스·푸시 실패 — 자료는 디스크에 남아 있고 다음 실행이 다시 받는다."""


BOT_NAME = "jobcounsel-openapi[bot]"
BOT_EMAIL = "openapi-sync@users.noreply.github.com"
_GIT_ENV: dict | None = None


def _git_env() -> dict:
    """git 명령 환경 — 편집기를 열지 않게 하고, 저장소에 신분이 없으면 봇 신분을 넣는다.

    Actions 러너는 git 신분이 비어 있다. 워크플로의 «바뀐 자료 커밋» 단계가 `git config`를 하는데,
    이제 커밋을 스크립트가 먼저 하므로 그 단계는 "변경 없음"으로 지나간다 — 신분을 여기서 챙긴다
    (없으면 `git rebase --continue` 가 "Committer identity unknown" 으로 멈춘다).
    """
    global _GIT_ENV
    if _GIT_ENV is None:
        env = os.environ.copy()
        env["GIT_EDITOR"] = "true"          # rebase --continue 가 편집기를 열지 않게
        env["GIT_TERMINAL_PROMPT"] = "0"     # 비번을 물으면 멈추지 않고 실패하게
        who = subprocess.run(
            ["git", "config", "user.email"], cwd=str(ROOT), text=True, capture_output=True
        ).stdout.strip()
        if not who:
            env.update(
                {
                    "GIT_AUTHOR_NAME": BOT_NAME,
                    "GIT_AUTHOR_EMAIL": BOT_EMAIL,
                    "GIT_COMMITTER_NAME": BOT_NAME,
                    "GIT_COMMITTER_EMAIL": BOT_EMAIL,
                }
            )
        _GIT_ENV = env
    return dict(_GIT_ENV)


def _git(*args: str, check: bool = True, timeout: int = 240) -> subprocess.CompletedProcess:
    proc = subprocess.run(
        ["git", *args], cwd=str(ROOT), text=True, capture_output=True, env=_git_env(), timeout=timeout
    )
    if check and proc.returncode != 0:
        detail = (proc.stderr or proc.stdout).strip().replace("\n", " ")[:400]
        raise GitError(f"git {' '.join(args)} 실패({proc.returncode}) — {detail}")
    return proc


def _git_dir() -> Path:
    return Path(_git("rev-parse", "--absolute-git-dir").stdout.strip())


def _rebase_in_progress() -> bool:
    base = _git_dir()
    return (base / "rebase-merge").exists() or (base / "rebase-apply").exists()


def _current_ref() -> str:
    """푸시할 브랜치 이름.

    Actions 의 PR 검사에서는 `GITHUB_REF_NAME` 이 `667/merge` 처럼 **브랜치가 아닌** 참조다.
    그대로 쓰면 없는 브랜치로 푸시하려다 실패한다(2026-12-02 CI 에서 그렇게 걸렸다).
    로컬 브랜치 → `origin/<ref>` 가 있는 `GITHUB_REF_NAME` → `main` 순서로 고른다.
    """
    local = _git("symbolic-ref", "--short", "HEAD", check=False).stdout.strip()
    if local:
        return local
    ref = os.environ.get("GITHUB_REF_NAME", "").strip()
    if ref and _git("rev-parse", "--verify", "--quiet", f"refs/remotes/origin/{ref}", check=False).returncode == 0:
        return ref
    return "main"


def _conflicted_paths() -> list[str]:
    out = _git("diff", "--name-only", "--diff-filter=U", check=False).stdout
    return [line.strip() for line in out.splitlines() if line.strip()]


def _take_our_version(path: str) -> None:
    """리베이스 도중 «우리가 방금 받은 자료»는 --theirs 다(기준 --ours 는 원격 쪽)."""
    _git("checkout", "--theirs", "--", path, check=False)
    _git("add", "--", path, check=False)


def repair_rebase() -> bool:
    """data/openapi 층돌을 풀고 리베이스를 이어 간다. 풀었으면 True.

    · 매니페스트가 아닌 자료 파일: **우리 수집본**을 남긴다(방금 받은 값이 더 새롭다).
    · `MANIFEST.json`: 어느 쪽을 받아 두든 상관없이 **지금 디스크의 자료로 다시 만든다**.
    · data/openapi 밖이 층돌했으면 우리 일이 아니므로 리베이스를 되돌리고 알린다.
    """
    conflicts = _conflicted_paths()
    if not conflicts:
        return False
    outside = [path for path in conflicts if not path.startswith("data/openapi/")]
    if outside:
        _git("rebase", "--abort", check=False)
        notice("error", "Open API 커밋 층돌", f"data/openapi 밖 파일이 층돌해 자동으로 풀지 않았다: {', '.join(outside[:5])}")
        return False
    for path in conflicts:
        if path == MANIFEST_REL:
            continue
        _take_our_version(path)
        print(f"  · 층돌 해소(우리 수집본) {path}")
    _git("checkout", "--theirs", "--", MANIFEST_REL, check=False)
    update_manifest(force=True)
    _git("add", "--", MANIFEST_REL)
    print(f"  · 층돌 해소(매니페스트 재생성) {MANIFEST_REL}")
    cont = _git("rebase", "--continue", check=False)
    if cont.returncode != 0 or _rebase_in_progress():
        _git("rebase", "--abort", check=False)
        detail = (cont.stderr or cont.stdout).strip().replace("\n", " ")[:300]
        notice("error", "Open API 커밋 층돌", f"리베이스를 이어 가지 못했다: {detail}")
        return False
    return True


def _pull_rebase(ref: str) -> bool:
    """원격을 당겨 리베이스한다. 층돌하면 `repair_rebase()` 로 푼다."""
    pull = _git("pull", "--rebase", "origin", ref, check=False)
    if pull.returncode == 0:
        return True
    if _rebase_in_progress():
        return repair_rebase()
    detail = (pull.stderr or pull.stdout).strip().replace("\n", " ")[:300]
    print(f"  ! pull --rebase 실패: {detail}")
    return False


def _append_summary(path: str, text: str) -> None:
    if not path:
        return
    try:
        with Path(path).open("a", encoding="utf-8") as fh:
            fh.write(text.rstrip() + "\n")
    except OSError as exc:  # 요약을 못 써도 커밋은 계속한다
        print(f"  ! 요약 파일에 쓰지 못했다: {exc}")


def _validate_before_commit() -> None:
    """커밋 전에 저장소 검사를 돌린다 — 워크플로의 «저장소 검사» 단계보다 앞에 두어,
    검사를 통과하지 못한 자료가 푸시되지 않게 한다(예전 순서를 그대로 지킨다)."""
    script = Path(__file__).resolve().parent / "validate_repo.py"
    if not script.exists():
        print("  · validate_repo.py 가 없어 커밋 전 검사를 건너뛴다")
        return
    proc = subprocess.run(
        [sys.executable, str(script), "--only", "json,license,js"],
        cwd=str(ROOT), text=True, capture_output=True, timeout=900,
    )
    if proc.returncode != 0:
        tail = " ".join((proc.stdout or proc.stderr or "").strip().splitlines()[-3:])[:500]
        raise GitError(f"커밋 전 저장소 검사(json·license·js) 실패 — 커밋하지 않았다: {tail}")
    print("  · 커밋 전 저장소 검사 통과(json·license·js)")


def commit_data(
    title: str,
    *,
    failed_keys: tuple[str, ...] = (),
    summary_file: str = "",
    ref: str = "",
    attempts: int = 3,
    validate: bool = True,
) -> bool:
    """`data/openapi` 바뀐 자료를 커밋하고, 층돌을 스스로 풀면서 푸시한다.

    반환값 = 커밋·푸시했는지(바뀐 것이 없으면 False). 푸시까지 못 하면 GitError.
    `attempts` 번 안에 끝나지 않으면 커밋은 로컬에 남기고 실패로 알린다 — 반쯤 올린 채로 조용히 끝나지 않는다.
    """
    update_manifest()  # 들어온 자료와 색인이 어긋난 채 커밋되지 않게(부르는 쪽이 이미 했어도 무방하다)
    _git("add", "--", "data/openapi")
    if _git("diff", "--cached", "--quiet", check=False).returncode == 0:
        print("변경 없음 — 이번에는 새 자료가 없다.")
        _append_summary(summary_file, "변경 없음 — 이번에는 새 자료가 없다.")
        return False
    stat = _git("diff", "--cached", "--stat").stdout.strip()
    _append_summary(summary_file, "### 바뀐 파일\n```\n" + stat + "\n```")
    if validate:
        _validate_before_commit()
    message = title
    if failed_keys:
        message += "\n\n실패 소스: " + ", ".join(failed_keys) + " — 다음 실행에서 그 소스만 다시 받는다."
    _git(
        "-c", f"user.name={BOT_NAME}",
        "-c", f"user.email={BOT_EMAIL}",
        "commit", "-m", message,
    )
    target = ref or _current_ref()
    for attempt in range(1, attempts + 1):
        if not _pull_rebase(target):
            time.sleep(2 * attempt)
            continue
        push = _git("push", "origin", f"HEAD:{target}", check=False)
        if push.returncode == 0:
            summary_line = stat.splitlines()[-1].strip() if stat else ""
            print(f"  ↑ 푸시 완료 — {target} ({summary_line})")
            _append_summary(summary_file, f"커밋·푸시 완료 — `{target}`")
            return True
        detail = (push.stderr or push.stdout).strip().replace("\n", " ")[:300]
        print(f"  ! push 실패({attempt}/{attempts}): {detail}")
        time.sleep(2 * attempt)
    raise GitError(
        f"{attempts}번 시도에도 푸시하지 못했다 — 커밋은 로컬에 남아 있다(다음 실행이 그대로 다시 받는다). "
        f"대상 브랜치 `{target}`."
    )


# ------------------------------------------------------------------ 실행 틀
def make_parser(description: str, tier: str) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--dry-run", action="store_true", help="호출만 하고 파일은 쓰지 않는다")
    parser.add_argument("--only", default="", help="쉼표로 고른 소스 키만 실행")
    parser.add_argument("--workers", type=int, default=6, help="동시 호출 수(기본 6)")
    parser.add_argument("--limit", type=int, default=0, help="소스별 최대 건수(시험용, 0=전체)")
    parser.add_argument("--offset", type=int, default=0, help="앞에서 몇 건을 건너뛸지(긴 작업을 나눠 돌릴 때)")
    parser.add_argument("--dart-budget", type=int, default=2000, help="OpenDART에서 한 번에 새로 검증할 최대 기업 수(기본 2,000)")
    parser.add_argument("--summary-file", default="", help="GitHub Step Summary 경로")
    parser.add_argument("--max-age-days", type=int, default=0, help="주기 갱신 창(일)")
    parser.add_argument(
        "--commit",
        action=argparse.BooleanOptionalAction,
        default=None,
        help="바뀐 자료를 커밋·푸시한다(기본: GitHub Actions에서만 켜지고, --no-commit으로 끈다)",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="한 소스라도 실패하면 종료코드 1(예전 동작 — 커밋이 막힌다)",
    )
    parser.add_argument(
        "--allow-empty",
        action="store_true",
        help="응답 0건으로 기존 자료를 지우는 것을 이번 한 번만 허락한다(기본: 지우지 않고 실패로 보고)",
    )
    return parser


def commit_requested(args) -> bool:
    """커밋할 것인가 — 드라이런은 안 하고, 지정이 없으면 Actions에서만 커밋한다."""
    if getattr(args, "dry_run", False):
        return False
    if getattr(args, "commit", None) is not None:
        return bool(args.commit)
    return os.environ.get("GITHUB_ACTIONS") == "true"


def selected(only: str, tier: str) -> list[str]:
    wanted = [part.strip() for part in only.split(",") if part.strip()]
    keys = [k for k, v in SOURCES.items() if v["tier"] == tier]
    if wanted:
        unknown = [w for w in wanted if w not in SOURCES]
        if unknown:
            raise SystemExit(f"모르는 소스 키: {', '.join(unknown)}")
        keys = [k for k in keys if k in wanted]
    return keys


def write_summary(path: str, title: str, rows: list[dict], notes: list[str]) -> None:
    lines = [f"## {title}", "", "| 소스 | 서비스 | 건수 | 상태 |", "|---|---|---:|---|"]
    for row in rows:
        lines.append(
            f"| {row['name']} | `{row['service_id']}` | {row.get('count', '-'):,} | {row['status']} |"
            if isinstance(row.get("count"), int)
            else f"| {row['name']} | `{row['service_id']}` | - | {row['status']} |"
        )
    if notes:
        lines += ["", *[f"- {n}" for n in notes]]
    text = "\n".join(lines) + "\n"
    print("\n" + text)
    if path:
        Path(path).write_text(text, encoding="utf-8")


# 마지막 실행 결과(소스 키) — 커밋 본문·보고에 «어느 소스가 실패했는지»를 남기려고 둔다.
LAST_RUN: dict = {"ok": [], "failed": [], "waiting": [], "quota": []}


def last_run() -> dict:
    return {key: list(value) for key, value in LAST_RUN.items()}


def run_sources(keys: list[str], funcs: dict, summary_title: str, summary_file: str, *, strict: bool = False) -> int:
    """소스별로 실행하고, **통과한 소스는 그대로 저장해 둔다**(저장은 각 소스 함수가 이미 마쳤다).

    종료코드 — 2026-12-02 개편(부분 성공 허용)
      0 = 전부 정상, 또는 **일부만 실패했지만 한 소스라도 받았다** (실패는 경고 주석·요약·커밋 본문에 남긴다)
      1 = 한 소스도 받지 못했다(전부 실패) 또는 strict=True 에서 하나라도 실패

    까닭: 12-01 에 금융위 2종이 429(일일 한도)로 실패하자 종료코드 1 때문에 워크플로가 멈춰
    **나머지 10개 소스(국세청 7,452·OpenDART 9,232·법제처 7 등)의 커밋까지 사라졌다**. 한 소스의
    실패가 그 달의 자료 전체를 잃게 해서는 안 된다 — 실패한 소스만 다음 실행에서 다시 받는다.
    """
    rows, notes = [], []
    ok_keys, failed_keys, waiting_keys, quota_keys = [], [], [], []
    LAST_RUN.update({"ok": ok_keys, "failed": failed_keys, "waiting": waiting_keys, "quota": quota_keys})
    for key in keys:
        meta = SOURCES[key]
        started = time.time()
        try:
            count = funcs[key]()
            ok_keys.append(key)
            rows.append({"name": meta["name"], "service_id": meta["service_id"], "count": count, "status": "정상"})
            print(f"완료 {key}: {count:,}건 · {time.time() - started:.1f}s")
        except AuthPending as exc:
            waiting_keys.append(key)
            rows.append({"name": meta["name"], "service_id": meta["service_id"], "status": "인증 대기"})
            notes.append(f"{key}: 인증 반영 대기 — {exc}")
            print(f"인증 대기 {key}: {exc}")
        except QuotaExceeded as exc:
            failed_keys.append(key)
            quota_keys.append(key)
            rows.append({"name": meta["name"], "service_id": meta["service_id"], "status": "한도 초과"})
            notes.append(f"{key}: 일일 호출 한도 초과 — 00:00 KST 이후 다시 부른다 — {exc}")
            print(f"한도 초과 {key}: {exc}")
        except (SourceError, Exception) as exc:  # noqa: BLE001 — 한 소스 실패가 나머지를 막지 않게
            failed_keys.append(key)
            rows.append({"name": meta["name"], "service_id": meta["service_id"], "status": "실패"})
            notes.append(f"{key}: {type(exc).__name__} — {exc}")
            print(f"실패 {key}: {type(exc).__name__} — {exc}")

    if failed_keys:
        tier = SOURCES[keys[0]]["tier"] if keys else ""
        notes.append(
            f"실패 {len(failed_keys)}/{len(keys)}개 — 통과한 {len(ok_keys)}개는 그대로 저장·커밋한다. "
            f"다시 받기: `python3 ops/scripts/sync_openapi_{tier}.py --only {','.join(failed_keys)}` "
            "(Actions 면 같은 워크플로를 Run workflow → only 칸에 이 목록)"
        )
        notice(
            "warning",
            "Open API 일부 소스 실패",
            f"{', '.join(failed_keys)} — 나머지 {len(ok_keys)}개 소스는 정상 저장됐다",
        )
    write_summary(summary_file, summary_title, rows, notes)
    if failed_keys and (strict or not ok_keys):
        return 1
    return 0


def paginate(fetch_page, *, label: str, page_size: int = 100, max_pages: int = 1000, limit: int = 0):
    """pageNo/numOfRows 방식 공통 페이지 루프. fetch_page(page, size) → (rows, total)."""
    page, out, total = 1, [], None
    while page <= max_pages:
        rows, total = fetch_page(page, page_size)
        out.extend(rows)
        if limit and len(out) >= limit:
            return out[:limit]
        if not rows:
            break
        if total is not None and len(out) >= total:
            break
        if len(rows) < page_size:
            break
        page += 1
    if total is not None and len(out) < total:
        print(f"  ! {label}: {len(out):,}/{total:,}건만 받았다(페이지 상한 {max_pages})")
    return out


def companies() -> list[dict]:
    path = ROOT / "company" / "data" / "companies.json"
    doc = json.loads(path.read_text(encoding="utf-8"))
    return doc["companies"]


def normalize_name(name: str) -> str:
    text = re.sub(r"\(주\)|㈜|\(유\)|\(사\)|주식회사|유한회사", "", name or "")
    return re.sub(r"[\s\-_.·,]", "", text).lower()


def parse_yyyymmdd(value: str):
    value = (value or "").replace("-", "").replace(".", "").strip()
    if len(value) != 8 or not value.isdigit():
        return None
    try:
        return date(int(value[:4]), int(value[4:6]), int(value[6:]))
    except ValueError:
        return None


def month_window(today: date | None = None, days: int = 0) -> tuple[str, str]:
    """월간 공시 창 — 오늘이 1일이면 지난달 1일~말일, 아니면 최근 days일."""
    today = today or kst_now().date()
    if today.day == 1 and not days:
        end = today - timedelta(days=1)
        start = end.replace(day=1)
    else:
        end = today
        start = end - timedelta(days=days or 30)
    return start.strftime("%Y%m%d"), end.strftime("%Y%m%d")


def parallel_map(func, items, workers: int, label: str, fail_ratio: float = 0.1):
    """동시 호출 — 실패가 fail_ratio를 넘으면 멈춘다(한도·장애를 조용히 넘기지 않게).

    단 «일일 한도(QuotaExceeded)» 는 한 건이라도 만나면 곳바로 접는다 — 더 부르면 다른 소스에
    쓸 한도와 시간을 축내기만 하고, 결국 이 소스는 이번 달 자료를 못 받는다(나머지 소스는 받아야 한다).
    """
    results, errors = [], []
    total = len(items)
    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        futures = {pool.submit(func, item): item for item in items}
        for idx, future in enumerate(as_completed(futures), 1):
            try:
                results.append(future.result())
            except QuotaExceeded as exc:
                for f in futures:
                    f.cancel()
                raise QuotaExceeded(
                    f"{label}: 일일 한도 초과로 중단 — {label} {idx:,}/{total:,}번째에서 멈췄다 — {exc}"
                ) from exc
            except Exception as exc:  # noqa: BLE001
                errors.append((futures[future], exc))
                if len(errors) > total * fail_ratio:
                    for f in futures:
                        f.cancel()
                    raise SourceError(f"{label}: {len(errors)}건 실패로 중단 — {errors[-1][1]}")
            if idx % 250 == 0 or idx == total:
                print(f"  … {label} {idx:,}/{total:,}")
    if errors:
        print(f"  ! {label}: {len(errors)}건 실패(허용 범위) — 예: {errors[0][1]}")
    return [r for r in results if r is not None]
