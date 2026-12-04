#!/usr/bin/env python3
"""자료실 제도·법령 지식 그래프 빌더 (독자 트랙 2)

  python3 assistant/scripts/build_graph.py            # 그래프를 계산해 데이터와 대조만 한다(쓰지 않음)
  python3 assistant/scripts/build_graph.py --write    # assistant/data/graph.json 을 다시 쓴다
  python3 assistant/scripts/build_graph.py --check    # 저장본이 지금 원천과 같은지 본다(다르면 종료 1)

무엇을 만드나
  자료실 43개 섹터의 「제도 ↔ 요건/예외 ↔ 연관 섹터」 관계망을 노드·엣지 JSON 한 장으로 만든다.
  벡터 검색(bge-m3)과 병렬로 도는 «정적 두뇌»다 — 질문에 제도 이름이 하나 걸리면, 그 제도가
  무엇을 요구하고(REQUIRES) 무엇과 함께 쓸 수 없고(EXCLUDES) 어디가 예외이며(EXCEPTION)
  어느 섹터로 이어지는지(CONNECTS_TO)를 근거와 함께 끌어올린다.

어디서 읽나 (전부 저장소 안의 실제 정적 데이터)
  assistant/data/index.json            — 섹터 43개(번호·제목·주소·찾기 낱말)
  policy-match/data/policy.json        — 제도 8개 요건·주의문 + 21쌍 중복/병행 판정(matrix, state 그대로)
  law/data/laws.json                   — 법령 8건·조문 50개 + 상담 상황 9개(terms·laws·articles)
  first-year/data/first-year.json      — 재직 첫해 근로조건 8단계 23규칙(근거 refs) + laws.json 조문
  kdt-calc/data/rules-2026.json        — 훈련 과정 6종·계좌 한도·장려금·특별훈련수당·자부담 규칙
  manual/index.html 안 DATA.S          — 구직자취업촉진법 실무 6장 단계(그중 25개를 골라 노드로)
  flow/data/graph.json                 — 섹터끼리 잇는 짝 120쌍(assets/tools.js JC_LINKS 근거만)
  cert/data/certifications.json        — 직업상담사 2급·1급

결정적 빌드
  입력 파일과 아래 CURATED(관계를 적어 둔 표)만으로 결과가 정해진다. 시각·난수·네트워크를 쓰지 않는다.
  같은 원천이면 같은 바이트가 나오고, `--check` 가 저장본과 대조해 다르면 1로 끝난다.

근거
  모든 엣지는 src(원천 파일#위치)를 갖는다. build 는 src파일이 실제로 있는지, 엣지 양끝 노드가
  있는지, 법령 노드에 적은 조문이 그 법령 데이터에 실제로 있는지를 검사한다.
  문장은 사실만 새로 썼다(제도 안내문·보고서 문장을 그대로 옮기지 않는다). 법령 조문은 저작권법 제7조.
"""
import argparse
import datetime
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assistant", "data", "graph.json")
KST = datetime.timezone(datetime.timedelta(hours=9))

RIGHTS = (
    "법령·고시 조문과 사실 수치는 저작권법 제7조에 따라 옮겨 적었고, 설명 문장은 자료실이 새로 썼습니다. "
    "제도의 최종 판단은 고용센터·새일센터·중장년내일센터·노동위원회 등 기관의 몫입니다."
)


# ---------------------------------------------------------------- 원천 읽기
def read_json(relpath):
    with open(os.path.join(ROOT, relpath), "r", encoding="utf-8") as fh:
        return json.load(fh)


MANUAL_STEP_RE = re.compile(r"const DATA=(\{.*?\});\n", re.S)


def read_manual_steps():
    """manual/index.html 의 DATA.S — [장, 단계, 제목, 세 줄 해설, 실무 체크포인트, 근거]."""
    with open(os.path.join(ROOT, "manual", "index.html"), "r", encoding="utf-8") as fh:
        html = fh.read()
    m = MANUAL_STEP_RE.search(html)
    if not m:
        raise SystemExit("manual/index.html 에서 DATA 를 찾지 못했다")
    data = json.loads(m.group(1))
    out = {}
    for row in data["S"]:
        out[(row[0], row[1])] = {
            "ch": row[0], "st": row[1], "title": row[2],
            "lead": row[3][0], "check": row[4], "cite": row[5],
        }
    return out


# ---------------------------------------------------------------- 노드
class Graph:
    def __init__(self):
        self.nodes = {}
        self.edges = []
        self.problems = []
        self._keys = set()
        self.merged = 0

    def node(self, nid, typ, label, **kw):
        if nid in self.nodes:
            raise SystemExit(f"노드 id가 겹친다: {nid}")
        n = {"id": nid, "type": typ, "label": label}
        for key in ("short", "sector", "url", "kind", "articles", "note", "aliases", "src"):
            val = kw.get(key)
            if val not in (None, "", []):
                n[key] = val
        self.nodes[nid] = n
        return n

    def edge(self, a, rel, b, why, src, **kw):
        e = {"from": a, "rel": rel, "to": b, "why": why, "src": src}
        for key in ("state", "art", "weight"):
            val = kw.get(key)
            if val not in (None, ""):
                e[key] = val
        # 같은 (출발·관계·도착·조문)은 한 번만 — 앞서 적은 설명이 이긴다(더 구체적인 것을 먼저 넣는다).
        key = (a, rel, b, e.get("art"))
        if key in self._keys:
            self.merged += 1
            return False
        self._keys.add(key)
        self.edges.append(e)
        return True


def add_sectors(g, index):
    for s in index["sectors"]:
        aliases = [s["title"]] + [t for t in s.get("tags", [])]
        g.node("sector:" + s["id"], "sector", s["title"], short=s.get("short") or s["id"],
               url=s.get("url"), aliases=aliases, note=s.get("desc", "")[:120],
               src="assistant/data/index.json#sectors")
    return len(index["sectors"])


LAW_EXTRA = {
    "minimum-wage-decree": ("최저임금법 시행령", "대통령령"),
    "fixed-term": ("기간제 및 단시간근로자 보호 등에 관한 법률", "법률"),
    "retirement": ("근로자퇴직급여 보장법", "법률"),
    "industrial-accident": ("산업재해보상보험법", "법률"),
}


def add_laws(g, lawdata, fylaws):
    for law in lawdata["laws"]:
        arts = [a["no"] for a in law.get("articles", [])]
        g.node("law:" + law["id"], "law", law["name"], short=law.get("short") or law["name"],
               kind=law.get("kind"), articles=arts, sector="law", aliases=[law.get("short") or law["name"]],
               note=law.get("one_line", ""), src="law/data/laws.json#laws")
    extra = {}
    for key, rec in fylaws.items():
        lid, art = key.split("#")
        extra.setdefault(lid, []).append(art)
    for lid, arts in extra.items():
        if "law:" + lid in g.nodes:
            have = set(g.nodes["law:" + lid].get("articles", []))
            g.nodes["law:" + lid]["articles"] = sorted(have | set(arts),
                                                       key=lambda no: (len(no), no))
            continue
        name, kind = LAW_EXTRA[lid]
        g.node("law:" + lid, "law", name, short=name, kind=kind, sector="law", articles=sorted(set(arts)),
               note="재직 첫해 시간축이 인용하는 조문만 이 그래프에 실었다",
               src="first-year/data/laws.json")


SYSTEMS = [
    # (id, label, short, sector, aliases, kind)
    ("ui", "실업급여(구직급여)", "실업급여", "pay-calc", ["실업급여", "구직급여", "실급", "실업수당"], "고용보험"),
    ("kuk1", "국민취업지원제도 Ⅰ유형", "국취 Ⅰ", "manual", ["국민취업지원제도", "국취", "국취1", "국취Ⅰ", "국취 1유형", "국취1유형", "Ⅰ유형", "1유형", "구직촉진수당"], "고용서비스"),
    ("kuk2", "국민취업지원제도 Ⅱ유형", "국취 Ⅱ", "manual", ["국취2", "국취Ⅱ", "국취 2유형", "국취2유형", "Ⅱ유형", "2유형", "취업활동비용", "참여수당"], "고용서비스"),
    ("card", "국민내일배움카드", "내일배움카드", "kdt-calc", ["내일배움카드", "내배카", "훈련카드", "국민내일배움카드"], "직업훈련"),
    ("exp", "미래내일 일경험", "일경험", "transit", ["일경험", "미래내일", "미래내일일경험"], "일경험"),
    ("youth", "청년도전지원사업", "청년도전", "transit", ["청년도전", "청년도전지원사업", "구직단념청년"], "고용서비스"),
    ("mid", "중장년 경력지원제", "경력지원제", "transit", ["경력지원제", "중장년경력지원제", "중장년내일센터"], "일경험"),
    ("saeil", "새일여성인턴", "새일인턴", "transit", ["새일여성인턴", "새일인턴", "새일센터"], "일경험"),
    ("early", "조기재취업수당", "조기재취업수당", "pay-calc", ["조기재취업수당", "조기재취업"], "고용보험"),
    ("binjari", "청년 빈일자리 취업지원수당", "빈일자리", "manual", ["빈일자리", "빈일자리수당"], "고용서비스"),
    ("minwage", "최저임금", "최저임금", "first-year", ["최저임금", "최저시급", "최저임금법"], "근로조건"),
    ("weekly", "주휴수당", "주휴수당", "pay-calc", ["주휴수당", "주휴"], "근로조건"),
    ("annual", "연차 유급휴가", "연차", "first-year", ["연차", "연차휴가", "유급휴가"], "근로조건"),
    ("severance", "퇴직급여(퇴직금)", "퇴직금", "pay-calc", ["퇴직금", "퇴직급여", "퇴직연금"], "근로조건"),
    ("notice", "해고 예고·서면통지", "해고", "first-year", ["해고예고", "해고", "부당해고", "해고통지", "권고사직"], "근로조건"),
    ("parental", "육아휴직", "육아휴직", "first-year", ["육아휴직", "육휴"], "일·가정"),
    ("birth", "배우자 출산전후휴가", "배우자출산휴가", "first-year", ["배우자출산휴가", "출산휴가", "배우자출산"], "일·가정"),
    ("insure", "4대보험·실수령액", "4대보험", "pay-calc", ["4대보험", "사대보험", "실수령액", "국민연금", "건강보험", "고용보험료"], "근로조건"),
    ("kdt", "K-디지털 트레이닝", "KDT", "kdt-calc", ["KDT", "K-디지털트레이닝", "케이디티", "디지털트레이닝"], "직업훈련"),
    ("natltrain", "국가기간·전략산업직종훈련", "국기훈련", "kdt-calc", ["국기훈련", "국가기간전략산업직종훈련", "국가기간"], "직업훈련"),
    ("sandae", "산업구조변화대응 등 특화훈련", "산대특", "kdt-calc", ["산대특", "산업구조변화대응", "특화훈련"], "직업훈련"),
    ("gentrain", "일반계좌제 등 일반직종 훈련", "일반과정", "kdt-calc", ["일반과정", "계좌제"], "직업훈련"),
]


def add_systems(g):
    for sid, label, short, sector, aliases, kind in SYSTEMS:
        g.node("sys:" + sid, "system", label, short=short, sector=sector, kind=kind,
               aliases=aliases, src="policy-match/data/policy.json#systems" if sid in
               ("ui", "kuk1", "kuk2", "card", "exp", "youth", "mid", "saeil") else "kdt-calc/data/rules-2026.json#processes")


# 신청·지원 6제도 — policy.json support(2026-12-04에 더한 제대군인·법무보호·청년도약·고용유지·고용촉진).
# 지면·별칭·종류는 사람이 정한다. support 에 새 제도가 들어오면 이 표에 명찰을 넣어야 빌드가 지나간다.
SUPPORT_META = {
    # id: (sector, aliases, kind)
    "vet-pay": ("transit", ["제대군인 전직지원금", "전직지원금", "제대군인지원금", "제대군인"], "고용서비스"),
    "vet-train": ("kdt-calc", ["제대군인 직업교육", "제대군인 직업교육훈련", "제대군인지원센터 직업교육", "제대군인 교육비", "제대군인 위탁교육", "제대군인 직업능력개발"], "직업훈련"),
    "hug": ("triage", ["법무보호 취업지원", "허그일자리", "법무보호대상자", "법무보호", "출소자 취업지원"], "고용서비스"),
    "leap": ("transit", ["청년일자리도약장려금", "청년일자리도약", "도약장려금", "일자리도약장려금"], "고용서비스"),
    "retain": ("labor", ["고용유지지원금", "고용유지지원", "고용유지"], "고용보험"),
    "promote": ("posting", ["고용촉진장려금", "고용촉진", "촉진장려금"], "고용서비스"),
}


def add_support(g, policy):
    """policy.json support — 2026-12-04에 더한 6제도. 표에 없는 제도가 오면 멈춘다(조용히 빠지지 않게)."""
    items = policy.get("support", [])
    for s in items:
        if s["id"] not in SUPPORT_META:
            raise SystemExit(
                f"policy.json support 의 제도 {s['id']} 가 build_graph.py SUPPORT_META 에 없다 — 지면·별칭을 정해 넣는다")
        sector, aliases, kind = SUPPORT_META[s["id"]]
        g.node("sys:" + s["id"], "system", s["name"], short=s.get("short"), sector=sector,
               kind=kind, aliases=aliases, note=s.get("one", ""),
               src="policy-match/data/policy.json#support")
    missing = sorted(set(SUPPORT_META) - {s["id"] for s in items})
    if missing:
        raise SystemExit(f"SUPPORT_META 에만 있고 policy.json support 에 없는 제도: {', '.join(missing)}")


# 제도 요건·예외 — policy.json systems 의 age/who/caveat 에서 뽑은 사실을 한 줄로 새로 썼다.
CONDITIONS = [
    # (id, type, label, sector, aliases, src)
    ("cond:ui-180", "condition", "이직 전 18개월 중 피보험 단위기간 180일 이상", "pay-calc",
     ["180일", "피보험 단위기간", "피보험단위기간"], "policy-match/data/policy.json#systems[ui].age"),
    ("cond:ui-involuntary", "condition", "비자발적 이직(근로 의사·능력 있음)", "pay-calc",
     ["비자발적", "권고사직", "계약만료", "정리해고"], "policy-match/data/policy.json#systems[ui].who"),
    ("exc:ui-voluntary", "exception", "자발적 퇴사는 원칙 불가 — 임금체불·도산·최저임금 미달 등 정당한 사유는 예외", "law",
     ["자발적 퇴사", "자발적퇴사", "자진퇴사", "임금체불", "체불", "도산", "최저임금 미달", "정당한 사유"],
     "policy-match/data/policy.json#systems[ui].caveat"),
    ("cond:ui-window", "condition", "신청은 이직일 다음 날부터 12개월 안, 첫 7일은 대기기간", "pay-calc",
     ["12개월", "대기기간", "대기기간 7일", "7일"], "policy-match/data/policy.json#systems[ui].caveat"),
    ("cond:kuk1-income", "condition", "가구·본인 소득 기준 중위 60% 이하(청년 120% 이하)", "manual",
     ["중위소득", "중위 60", "소득요건", "기준 중위소득"], "policy-match/data/policy.json#systems[kuk1].who"),
    ("cond:kuk1-asset", "condition", "재산 4억원(청년 5억원) 이하", "manual",
     ["재산", "4억", "5억", "재산요건"], "policy-match/data/policy.json#systems[kuk1].who"),
    ("cond:kuk1-work", "condition", "최근 2년 취업 100일 또는 800시간 이상", "manual",
     ["100일", "800시간", "취업경험", "요건심사형", "선발형"], "policy-match/data/policy.json#systems[kuk1].who"),
    ("cond:kuk-age", "condition", "만 15~69세(청년은 병역기간 가산 최대 37세)", "manual",
     ["15세", "69세", "청년", "병역"], "policy-match/data/policy.json#systems[kuk1].age"),
    ("cond:kuk2-income", "condition", "가구 소득 중위 100% 이하, 청년·특정계층은 소득·재산 무관", "manual",
     ["중위 100", "Ⅱ유형", "특정계층"], "policy-match/data/policy.json#systems[kuk2].who"),
    ("exc:kuk2-youth", "exception", "Ⅱ유형 청년·특정계층은 소득·재산 요건을 따지지 않는다", "manual",
     ["청년층", "소득 무관"], "policy-match/data/policy.json#systems[kuk2].who"),
    ("cond:card-age", "condition", "만 75세 미만(실업자·재직자·자영업자)", "kdt-calc",
     ["75세", "재직자", "자영업자"], "policy-match/data/policy.json#systems[card].age"),
    ("cond:card-limit", "condition", "발급 후 5년 300만원 + 200만원 한도", "kdt-calc",
     ["계좌한도", "내일배움카드 한도", "카드 한도"], "policy-match/data/policy.json#systems[card].one"),
    ("cond:card-allowance", "condition", "훈련장려금은 총 140시간 이상·출석률 80% 이상", "kdt-calc",
     ["훈련장려금", "장려금", "140시간", "출석률", "출석 80"], "policy-match/data/policy.json#systems[card].caveat"),
    ("exc:card-excl", "exception", "생계급여 수급자 등 지원 제외 대상은 카드를 발급받을 수 없다", "kdt-calc",
     ["생계급여", "발급 제외", "지원 제외"], "policy-match/data/policy.json#systems[card].who"),
    ("exc:card-conditional", "exception", "조건부수급자·조건 부과 유예자는 카드 발급 제외에서 빠진다(운영규정 제4조제2항제9호 단서)", "kdt-calc",
     ["조건부수급자", "조건부과 유예", "조건부 수급"], "policy-match/data/policy.json#sources[law-card]"),
    ("cond:exp-age", "condition", "만 15~34세 미취업 청년(군필자는 최대 39세)", "transit",
     ["34세", "39세", "미취업 청년"], "policy-match/data/policy.json#systems[exp].age"),
    ("cond:exp-unemp", "condition", "취업·사업자등록 중이면 제외, 주 30시간 미만은 미취업으로 본다", "transit",
     ["주 30시간", "30시간", "사업자등록"], "policy-match/data/policy.json#systems[exp].who"),
    ("cond:exp-twice", "condition", "같은 사업기간에 최대 2회 참여", "transit",
     ["2회", "두 번"], "policy-match/data/policy.json#systems[exp].caveat"),
    ("cond:youth-age", "condition", "만 18~34세(지역특화 청년은 35~39세)", "transit",
     ["18세", "지역특화"], "policy-match/data/policy.json#systems[youth].age"),
    ("cond:youth-6m", "condition", "최근 6개월 취업·교육·훈련 이력 없음 + 구직단념 문답 21점 이상", "transit",
     ["구직단념", "6개월", "문답표", "21점"], "policy-match/data/policy.json#systems[youth].who"),
    ("cond:mid-age", "condition", "만 50~65세(2026년 기준 1976~1961년생)", "transit",
     ["50세", "65세", "중장년"], "policy-match/data/policy.json#systems[mid].age"),
    ("cond:mid-who", "condition", "퇴직 미취업 중장년 — 자격·훈련 이수 뒤 그 직무 경험 1년 미만", "transit",
     ["직무 경험", "1년 미만", "자격 취득"], "policy-match/data/policy.json#systems[mid].who"),
    ("cond:mid-twice", "condition", "경력지원제는 2회까지만 참여", "transit",
     ["경력지원제 2회"], "policy-match/data/policy.json#systems[mid].caveat"),
    ("cond:saeil-who", "condition", "새일센터 구직 등록 미취업 경력보유여성, 전일제 주 35시간 이상(결혼이민 30시간)", "transit",
     ["경력보유여성", "주 35시간", "35시간", "결혼이민"], "policy-match/data/policy.json#systems[saeil].who"),
    ("exc:saeil-other", "exception", "다른 정부지원사업 수혜 중이면 인턴 참여가 제한될 수 있어 센터 확인이 필요", "transit",
     ["정부지원", "수혜"], "policy-match/data/policy.json#systems[saeil].caveat"),
    ("cond:minwage-probation", "condition", "수습 감액은 1년 이상 계약 + 수습 시작 3개월 이내, 최저임금의 90%까지", "first-year",
     ["수습", "수습기간", "수습 3개월", "감액", "90%"], "first-year/data/first-year.json#stages[01].rules[1]"),
    ("exc:minwage-simple", "exception", "단순노무 고시 직종은 수습 감액 자체가 안 된다", "first-year",
     ["단순노무", "고시 직종"], "law/data/laws.json#minimum-wage 제5조② 단서"),
    ("exc:minwage-excluded", "exception", "정신·신체장애로 근로능력이 현저히 낮은 사람 등은 최저임금 적용 제외", "law",
     ["적용 제외", "근로능력"], "law/data/laws.json#minimum-wage 제7조"),
    ("cond:weekly-15", "condition", "주 15시간 이상이면 주휴수당 대상(주 40시간 기준 8시간분)", "pay-calc",
     ["15시간", "주 15시간", "주휴"], "pay-calc/app.js#netSheet(holH)"),
    ("cond:annual-15", "condition", "1년 80% 이상 출근이면 연차 15일, 1년 미만은 한 달 개근에 1일", "first-year",
     ["연차 15일", "월차", "개근"], "first-year/data/first-year.json#stages[05].rules[0]"),
    ("cond:severance-1y", "condition", "1년 이상 근로하면 퇴직급여제도를 두고, 1년에 30일분 이상 평균임금", "first-year",
     ["1년 이상", "1년 넘", "30일분", "평균임금"], "first-year/data/first-year.json#stages[06].rules[1]"),
    ("cond:notice-30d", "condition", "해고는 30일 전 예고 또는 예고수당, 사유·시기는 서면 통지", "first-year",
     ["30일 전", "예고수당", "서면 통지"], "first-year/data/first-year.json#stages[07].rules[1]"),
    ("exc:notice-3m", "exception", "계속 근로 3개월 미만이면 해고 예고(30일) 의무가 없다", "first-year",
     ["3개월 미만", "수습 해고"], "first-year/data/first-year.json#stages[03].rules[1]"),
    ("cond:pay-clear-14d", "condition", "퇴직하면 14일 안에 임금·보상금 등 모든 금품을 지급", "first-year",
     ["14일", "금품 청산", "퇴직금 지급"], "first-year/data/first-year.json#stages[07].rules[0]"),
    ("cond:parental-8y", "condition", "만 8세 이하 또는 초등학교 2학년 이하 자녀를 둔 근로자의 육아휴직", "first-year",
     ["8세", "초등학교 2학년", "초2"], "first-year/data/laws.json#gender-equality#제19조"),
    ("cond:kdt-selfpay", "condition", "특별과정은 지원율 90% 이상, 자부담 최대 60만원(훈련비 구간별)", "kdt-calc",
     ["자부담", "자기부담", "자부담금"], "kdt-calc/data/rules-2026.json#special"),
    ("cond:kdt-special", "condition", "특별훈련수당은 350시간 이상 과정, KDT는 지방·인구감소지역 가산", "kdt-calc",
     ["특별훈련수당", "350시간"], "kdt-calc/data/rules-2026.json#specialAllowance"),
    ("cond:kdt-cardcap", "condition", "과정 유형별 계좌 차감 한도(KDT 300만·국기 200만·단기 100~150만원)", "kdt-calc",
     ["계좌 차감", "카드 차감"], "kdt-calc/data/rules-2026.json#processes"),
    ("cond:alba-report", "condition", "실업인정대상기간 중 취업(알바)하면 실업인정신청서에 그 사실을 신고", "pay-calc",
     ["알바 신고", "취업 신고", "실업인정", "실업인정일"], "law/data/laws.json#employment-insurance 제47조"),
    ("cond:kc-unemployed", "condition", "불완전 취업자도 참여 가능 — 주 30시간 미만, 노무·사업소득 월 250만원 미만", "manual",
     ["불완전 취업", "250만원"], "manual/index.html#S(2,1)"),
    ("exc:kc-parental", "exception", "육아휴직자·산재 휴업급여 수급자는 구직의사가 없는 것으로 보아 참여가 제한된다", "manual",
     ["육아휴직자", "휴업급여"], "manual/index.html#S(2,2)"),
    ("exc:kc-student", "exception", "재학생·군 복무자·진학 준비 수강생은 참여 제한(졸업·전역 예정자는 시기 예외)", "manual",
     ["재학생", "대학생", "군 복무", "졸업예정", "전역"], "manual/index.html#S(2,2)"),
    ("exc:kc-early-not-ui", "exception", "조기재취업수당 같은 취업촉진수당은 구직급여가 아니어서 참여 제한 사유가 아니다", "manual",
     ["조기재취업수당"], "manual/index.html#S(2,4)"),
    ("cond:kc-similar-allowance", "condition", "유사 구직수당은 세 요건(구직활동 의무·이행 조건 지급·월 50만원 또는 총 300만원 이상)을 모두 채울 때만 제한", "manual",
     ["유사 수당", "구직활동 수당", "유사 구직수당"], "manual/index.html#S(2,4)"),
    ("cond:kc-rejoin-3y", "condition", "국취는 종료일부터 3년이 지나야 다시 참여(취·창업은 1~2년, 부정수급은 5년)", "manual",
     ["재참여", "3년", "재신청"], "manual/index.html#S(3,19)"),
    ("exc:kc-direct-linked", "exception", "국취 연계 직접일자리 사업을 중도탈락 없이 마치면 6개월 대기 없이 Ⅰ유형 참여", "manual",
     ["연계 직접일자리", "중도탈락"], "manual/index.html#S(2,7)"),
    ("cond:kc-defer", "condition", "임신·출산·질병·간병·의무복무 등이면 통지일부터 2년 범위에서 유예", "manual",
     ["유예", "출산", "간병", "의무복무"], "manual/index.html#S(3,12)"),
    ("cond:kc-allowance", "condition", "구직촉진수당 월 60만원 × 6회 + 부양가족 1인당 10만원(최대 40만원)", "hud",
     ["구직촉진수당", "60만원", "가족수당"], "manual/index.html#S(4,2)"),
    ("cond:kc-activity", "condition", "지급주기마다 구직활동 2개 이상, 절반 이상 이행 50%·미만 0원", "hud",
     ["구직활동 2개", "절반", "50%"], "manual/index.html#S(4,4)"),
    ("cond:kc-stop", "condition", "정당한 사유 없이 계획을 따르지 않으면 회차 지급 중단, 3회면 수급권 소멸", "manual",
     ["지급 중단", "중단 3회", "수급권"], "manual/index.html#S(4,6)"),
    ("exc:kc-just-cause", "exception", "7일 이상 입원·재해·가족 사망·부적합한 일자리 소개는 정당한 사유", "manual",
     ["입원", "재해", "가족 사망", "부적합"], "manual/index.html#S(4,6)"),
    ("cond:kc-income-cap", "condition", "신고소득이 기준금액(월 지급액 2배와 1인가구 중위 60% 중 큰 값)을 넘으면 지급 정지", "hud",
     ["기준금액", "소득 신고", "소득 발생", "소득이 생기", "감액", "지급 정지"], "manual/index.html#S(4,8)"),
    ("exc:kc-stop3", "exception", "프로그램 수당 때문에 기준금액을 넘은 경우는 0원 지급이지 정지가 아니다", "manual",
     ["프로그램 수당"], "manual/index.html#S(4,8)"),
    ("cond:kc-success", "condition", "취업성공수당은 주 30시간 이상·고용보험 가입 6개월 50만원, 12개월 100만원", "manual",
     ["취업성공수당", "6개월 50만", "12개월 100만"], "manual/index.html#S(4,12)"),
    ("exc:kc-switch-3m", "exception", "첫 취업 후 3개월 내 이직하고 1개월 내 재취업하면 새 사업장 기준으로 본다", "manual",
     ["이직", "재취업"], "manual/index.html#S(4,13)"),
    ("exc:kc-2026-abolished", "exception", "Ⅱ유형 훈련참여지원수당은 2026년 신청자부터 폐지(2025년 신청자까지만)", "manual",
     ["훈련참여지원수당", "폐지"], "manual/index.html#S(4,11)"),
    ("cond:kc-clawback", "condition", "부정수급은 반환명령 + 구직촉진수당은 같은 금액 추가징수(1배)", "manual",
     ["부정수급", "추가징수", "반환명령"], "manual/index.html#S(5,8)"),
    ("exc:kc-voluntary", "exception", "조사 착수 전 자진신고는 추가징수를 감면할 수 있으나 지급제한·반환은 남는다", "manual",
     ["자진신고"], "manual/index.html#S(5,10)"),
    ("cond:kc-ban5y", "condition", "부정수급 처분일부터 5년간 신청 제한, 반환명령은 3년 소멸시효", "manual",
     ["5년 제한", "소멸시효"], "manual/index.html#S(5,7)"),
    ("cond:binjari", "condition", "Ⅱ유형 청년이 1개월 이상 훈련을 수료하고 빈일자리 업종에 주 30시간 이상 6개월 근속", "manual",
     ["빈일자리 요건"], "manual/index.html#S(6,6)"),
    # 2026-12-04 policy.json support 6제도의 요건·제외·예외 — support 의 age/who/give/caveat 문장에서 읽은 사실만.
    ("cond:vet-pay-service", "condition", "5년 이상 19년 6개월 미만 복무(중·장기복무)이고 군인연금 대상이 아니다", "transit",
     ["중·장기복무", "중장기복무", "19년 6개월", "군인연금"], "policy-match/data/policy.json#support[vet-pay].age"),
    ("cond:vet-pay-apply6m", "condition", "전역 후 6개월 이내에 신청하고 매월 구직활동을 증명해야 한다", "transit",
     ["전역 후 6개월", "구직활동 증명"], "policy-match/data/policy.json#support[vet-pay].caveat"),
    ("exc:vet-pay-excluded", "exception", "입사가 확정됐거나 군인연금(퇴역연금 등)을 받는 사람은 전직지원금에서 빠진다", "transit",
     ["입사 확정", "퇴역연금"], "policy-match/data/policy.json#support[vet-pay].who"),
    ("exc:vet-pay-stop", "exception", "질병·부상·임신·출산·천재지변은 지급중단의 예외다", "transit",
     ["지급중단 예외"], "policy-match/data/policy.json#support[vet-pay].caveat"),
    ("cond:vet-train-who", "condition", "5년 이상 복무한 제대군인·전역예정자(직업능력개발 교육비는 전역 후 3년 이내)", "kdt-calc",
     ["전역예정자", "전역 예정", "제대군인 교육"], "policy-match/data/policy.json#support[vet-train].age"),
    ("cond:vet-train-refund", "condition", "교육비를 먼저 내고 수료한 뒤 90%·80%를 환급받는다(10%·20% 본인부담)", "kdt-calc",
     ["교육비 환급", "수료 후 환급", "10% 본인부담"], "policy-match/data/policy.json#support[vet-train].give"),
    ("cond:hug-who", "condition", "형사처분·보호처분을 받은 법무보호대상자(출소예정자·보호관찰 대상자 등)", "triage",
     ["법무보호대상자", "출소예정자", "보호관찰"], "policy-match/data/policy.json#support[hug].age"),
    ("exc:hug-excluded", "exception", "허그일자리는 실업급여 수급자·정부지원 일자리 참여자·취업자·사업자·학생·재참여자를 제외한다", "triage",
     ["허그일자리 제외"], "policy-match/data/policy.json#support[hug].who"),
    ("exc:hug-allowance", "exception", "생활관 거주자·출소예정자는 참여수당이, 실업급여 수급자는 훈련수당이 지급되지 않는다", "triage",
     ["참여수당 미지급"], "policy-match/data/policy.json#support[hug].caveat"),
    ("cond:leap-target", "condition", "만 15~34세 취업애로청년을 정규직으로 채용하고 6개월 이상 고용을 유지해야 한다", "transit",
     ["취업애로청년", "4개월 이상 실업"], "policy-match/data/policy.json#support[leap].who"),
    ("cond:leap-before", "condition", "청년을 채용하기 전에 참여 신청·승인을 받아야 한다(채용 뒤 신청은 안 된다)", "transit",
     ["채용 전 신청", "사전 신청"], "policy-match/data/policy.json#support[leap].caveat"),
    ("exc:leap-dup", "exception", "같은 청년에 중앙부처·지자체 인건비 지원을 받으면 중복 지원하지 않는다", "transit",
     ["인건비 중복"], "policy-match/data/policy.json#support[leap].caveat"),
    ("cond:retain-who", "condition", "매출 15% 이상 감소 등으로 소정근로시간을 20% 이상 줄이거나 30일 이상 무급휴업·휴직해야 한다", "labor",
     ["소정근로시간 20", "무급휴업", "무급휴직", "매출 15"], "policy-match/data/policy.json#support[retain].who"),
    ("cond:retain-limit", "condition", "1일 68,100원 한도, 유급은 보험연도 180일·무급은 근로계약기간 중 180일", "labor",
     ["1일 68,100원", "보험연도 180일"], "policy-match/data/policy.json#support[retain].give"),
    ("exc:retain-fire", "exception", "고용유지조치 기간과 그 뒤 1개월 안에 고용조정으로 이직시키면 지원받을 수 없다", "labor",
     ["고용조정 이직", "1개월 안에 이직"], "policy-match/data/policy.json#support[retain].caveat"),
    ("cond:promote-who", "condition", "구직등록한 취업취약계층을 기간의 정함이 없는 근로계약으로 고용해 6개월 이상 유지해야 한다", "posting",
     ["취업취약계층", "기간의 정함이 없는"], "policy-match/data/policy.json#support[promote].who"),
    ("cond:promote-cap", "condition", "우선지원대상기업·중견기업 연 720만원, 대규모기업 연 360만원, 인원 한도 30%", "posting",
     ["연 720만원", "인원 한도 30"], "policy-match/data/policy.json#support[promote].give"),
    ("exc:promote-paycap", "exception", "사업주가 그 근로자에게 부담한 보수를 넘는 금액은 지급하지 않는다", "posting",
     ["보수 초과"], "policy-match/data/policy.json#support[promote].caveat"),
]


def add_conditions(g):
    for cid, typ, label, sector, aliases, src in CONDITIONS:
        g.node(cid, typ, label, sector=sector, aliases=aliases, src=src)


SITUATIONS = [
    ("s-probation", "수습 해고", "first-year", ["수습", "수습기간", "수습생", "정규직 전환"]),
    ("s-family", "면접에서 가족·혼인 질문", "posting", ["면접", "가족", "부모", "형제", "자매", "혼인"]),
    ("s-fee", "직업소개소 소개비", "law", ["소개비", "소개요금", "인력사무소", "수수료"]),
    ("s-alba", "실업급여 수급 중 알바", "pay-calc", ["알바", "아르바이트", "단기 알바", "취업신고"]),
    ("s-wage", "임금체불", "law", ["임금", "월급", "체급", "체불", "밀린", "못 받"]),
    ("s-kukchwi", "국민취업지원제도 상담", "manual", ["국취 상담", "수당 상담"]),
    ("s-parental", "육아휴직·복직", "first-year", ["복직", "경력단절", "출산휴가"]),
    ("s-harass", "직장 내 성희롱", "law", ["성희롱", "성추행", "징계", "불이익"]),
    ("s-seoul", "서울시 청년 채용 지원", "law", ["서울시", "면접 정장", "구직비용"]),
]


def add_situations(g, lawdata):
    law_ids = {l["id"] for l in lawdata["laws"]}
    for sid, label, sector, aliases in SITUATIONS:
        src = lawdata["situations"]
        sit = next((s for s in src if s["id"] == sid), None)
        if not sit:
            raise SystemExit(f"상담 상황 {sid} 가 law/data/laws.json 에 없다")
        arts = []
        for ref in sit["laws"]:
            if ref["id"] not in law_ids:
                raise SystemExit(f"상담 상황 {sid} 가 없는 법령 {ref['id']} 를 가리킨다")
            arts.extend(ref["articles"])
        g.node("situation:" + sid, "condition", label, sector=sector,
               aliases=[label] + list(sit["terms"]) + aliases, articles=sorted(set(arts)),
               note="법전의 상담 상황 사전(terms·조문)에서 온 노드",
               src="law/data/laws.json#situations")
        for ref in sit["laws"]:
            for art in ref["articles"]:
                g.edge("situation:" + sid, "GOVERNED_BY", "law:" + ref["id"],
                       f"{label} — 근거로 여는 조문은 {art}이다.", "law/data/laws.json#situations",
                       art=art)


FIRST_YEAR_EVERY = [
    # (stage no, rule index, sector, aliases)
    ("01", 0, "first-year", ["계약서", "근로계약서", "서면"]),
    ("02", 0, "first-year", ["8시간", "주 40시간", "소정근로시간"]),
    ("02", 1, "first-year", ["휴게", "점심시간", "30분"]),
    ("02", 2, "first-year", ["유급휴일", "주휴일"]),
    ("03", 2, "first-year", ["최저임금 미달"]),
    ("08", 1, "first-year", ["산재", "업무상 재해"]),
    ("01", 2, "first-year", ["계약직", "2년", "기간제"]),
]


def add_first_year(g, fy, fylaws):
    stages = {s["no"]: s for s in fy["stages"]}
    for sid, idx, sector, aliases in FIRST_YEAR_EVERY:
        rule = stages[sid]["rules"][idx]
        nid = f"cond:fy-{sid}-{idx}"
        g.node(nid, "condition", rule["t"], sector=sector, aliases=aliases,
               src=f"first-year/data/first-year.json#stages[{sid}].rules[{idx}]")
        for ref in rule.get("refs", []):
            if ref not in fylaws:
                raise SystemExit(f"first-year {nid} 의 ref {ref} 조문이 first-year/data/laws.json 에 없다")
            lid = ref.split("#")[0]
            g.edge(nid, "GOVERNED_BY", "law:" + lid,
                   f"{rule['t']} — 근거 조문 {ref.split('#')[1]}", "first-year/data/first-year.json#refs",
                   art=ref.split("#")[1])


THEORIES = [
    ("parsons", "파슨스 특성-요인 이론", ["특성요인", "특성-요인", "파슨스"]),
    ("holland", "홀랜드 흥미 유형(RIASEC)", ["홀랜드", "RIASEC", "흥미유형", "흥미 유형"]),
    ("super", "수퍼 생애발달 이론", ["수퍼", "슈퍼", "생애발달", "생애 주기"]),
    ("ginzberg", "긴즈버그 발달 이론", ["긴즈버그", "발달이론"]),
    ("krumboltz", "크럼볼츠 학습·우연 이론", ["크럼볼츠", "우연", "학습이론"]),
    ("savickas", "사비카스 경력구성·적응성 이론", ["사비카스", "경력구성", "적응성"]),
    ("scct", "사회인지진로이론(SCCT)", ["SCCT", "사회인지진로", "자기효능감"]),
    ("cip", "결정 정보처리 이론(CIP)", ["CIP", "결정정보처리", "정보처리"]),
    ("rogers", "로저스 내담자중심 상담", ["로저스", "내담자중심", "무조건적 긍정적 존중"]),
    ("ellis", "엘리스 합리정서행동치료(REBT)", ["엘리스", "REBT", "합리정서"]),
    ("schein", "샤인 경력닻 이론", ["샤인", "경력닻", "경력닻이론"]),
    ("schlossberg", "슐로스버그 전환 이론", ["슐로스버그", "전환이론"]),
    ("gottfredson", "갓프레드슨 제한과 타협 이론", ["갓프레드슨", "제한과 타협"]),
    ("tiedeman", "타이드만·오하라 진로결정 이론", ["타이드만", "오하라"]),
]


def add_theories(g):
    for key, label, aliases in THEORIES:
        g.node("theory:" + key, "theory", label, sector="theory", aliases=aliases,
               src="theory/index.html#KO")


CERTS = [
    ("jc2", "직업상담사 2급", ["직업상담사", "직업상담사2급", "직업상담사 2급"]),
    ("jc1", "직업상담사 1급", ["직업상담사1급", "직업상담사 1급"]),
]


def add_certs(g):
    for key, label, aliases in CERTS:
        g.node("cert:" + key, "cert", label, sector="cert", aliases=aliases,
               note="국가기술자격 · 한국산업인력공단 시행",
               src="cert/data/certifications.json#items")


# ---------------------------------------------------------------- 엣지
POLICY_SRC = "policy-match/data/policy.json#matrix"
POLICY_WHY = {
    ("ui", "kuk"): "실업급여를 받는 동안에는 국민취업지원제도 Ⅰ·Ⅱ유형 어느 쪽에도 참여할 수 없다. Ⅰ유형 구직촉진수당은 구직급여를 마지막으로 받은 날 다음 날부터 6개월이 지나야 인정되고, 국취 참여 중 구직급여 수급자격을 인정받으면 취업지원이 끝난다.",
    ("ui", "card"): "실업급여 수급 중에도 내일배움카드로 훈련을 받을 수 있고 집체훈련 출석은 재취업활동으로 인정된다. 다만 수급 기간과 겹치는 동안에는 훈련장려금이 지급되지 않는다.",
    ("ui", "exp"): "실업급여 수급자도 일경험에 참여할 수 있지만 수급 기간에는 미래내일 일경험의 청년지원금을 받을 수 없다(프로젝트형 팀 단위 지원금은 예외).",
    ("ui", "youth"): "구직급여를 받고 있거나 지급이 끝난 날부터 6개월이 지나지 않은 사람은 청년도전지원사업 참여가 제한된다.",
    ("ui", "mid"): "중장년 경력지원제는 실업급여 수급자를 제외 사유로 따로 적지 않아, 수급 중 참여 가능 여부가 문서만으로 갈리지 않는다 — 두 기관에 먼저 확인한다.",
    ("ui", "saeil"): "새일여성인턴은 근로계약이라 시작하면 실업급여가 종료된다. 남은 소정급여일수는 조기재취업수당 요건(1/2 이상 남김 + 12개월 근속)을 채워야 절반만 받는다.",
    ("kuk", "card"): "국취 참여자도 내일배움카드로 훈련을 받고 자부담을 면제·경감받는다. 다만 Ⅰ유형은 구직촉진수당 기간과 훈련 기간이 겹치면 훈련장려금·특별훈련수당이 지급되지 않는다.",
    ("kuk", "exp"): "국취에 참여하면서 일경험에도 참여할 수 있지만 두 사업의 참여수당은 한쪽만 고를 수 있다.",
    ("kuk", "youth"): "국취 참여 중에는 청년도전지원사업 참여가 제한된다. 국취 취업활동계획에서 단기과정을 연계한 경우만 예외다.",
    ("kuk", "mid"): "중장년 경력지원제는 국취 취업활동계획을 세우고 자격·훈련을 이수한 사람을 대상으로 적고 있어 참여 경로는 열려 있다. 두 제도의 수당을 같은 기간에 함께 받을 수 있는지는 문서에 없다.",
    ("kuk", "saeil"): "국취 취업활동계획에 직무경험형 인턴 사업을 포함하면 연계할 수 있다. 새일여성인턴은 근로계약이라 취업으로 처리되고, 근속장려금과 국취 취업성공수당의 병행 여부는 두 기관이 각각 판단한다.",
    ("card", "exp"): "미래내일 일경험의 참여 제한은 다른 취업지원 사업과의 동시 참여를 폭넓게 막고 있어, 같은 부처 사업인 카드 훈련과 겹칠 때 허용되는지가 문서만으로 갈리지 않는다.",
    ("card", "youth"): "청년도전 참여 중 훈련을 막는 규정은 없지만, 청년도전 참여수당을 받는 기간에는 훈련장려금이 중복 지급되지 않는다.",
    ("card", "mid"): "중장년 경력지원제의 요건 자체가 자격취득·훈련 이수 뒤 그 직무 경험이 없는 사람이라, 카드로 훈련하고 경력지원제로 일경험을 채우는 것이 설계된 순서다.",
    ("card", "saeil"): "새일여성인턴은 다른 정부지원 사업 수혜자를 제외 대상으로 두고 있어 카드 훈련 중 참여 가능 여부가 센터 기준에 달려 있고, 인턴은 주 35시간 이상 근로라 시간도 겹친다.",
    ("exp", "youth"): "청년도전은 이수 뒤 국취·일경험·직업훈련으로 연계하는 순서로 설계되어 있어, 참여 중 다른 취업지원 사업과 동시 참여는 운영기관 안내에서 제한된다.",
    ("exp", "mid"): "일경험은 만 15~34세(군필 최대 39세), 경력지원제는 만 50~65세가 대상이라 같은 사람이 함께 쓸 수 없다. 35~49세는 두 사업 모두 대상이 아니다.",
    ("exp", "saeil"): "일경험은 미취업 청년만 신청할 수 있고(주 30시간 미만은 미취업), 새일여성인턴은 주 35시간 이상 근로계약이라 인턴을 시작하면 일경험 자격이 사라진다.",
    ("youth", "mid"): "청년도전은 만 18~34세(지역특화 35~39세), 경력지원제는 만 50~65세라 대상 연령이 겹치지 않는다.",
    ("youth", "saeil"): "새일여성인턴은 근로계약이라 시작하는 순간 취업이고, 청년도전은 참여 중 취업하면 그 시점에 이수로 처리되어 프로그램이 끝난다.",
    ("mid", "saeil"): "두 사업 모두 정부·지자체 취업 준비 비용을 지원받는 사람을 제한으로 두어, 50~65세 경력보유여성은 어느 쪽 수당을 먼저 받을지에 따라 참여 가능 여부가 갈린다.",
}
SYS_KEY = {"ui": "ui", "kuk": "kuk1", "card": "card", "exp": "exp", "youth": "youth", "mid": "mid", "saeil": "saeil"}


def add_policy_edges(g, policy):
    for m in policy["matrix"]:
        a, b, state = m["a"], m["b"], m["state"]
        if a == "kuk":
            a_id = "sys:kuk1"
            b_id = "sys:" + SYS_KEY[b]
        else:
            a_id = "sys:" + SYS_KEY[a]
            b_id = "sys:" + SYS_KEY[b]
        why = POLICY_WHY.get((a, b))
        if not why:
            raise SystemExit(f"matrix {a}×{b} 의 설명을 표에 적지 않았다")
        # state 는 policy.json 의 판정 그대로다 — ok 는 «함께 쓸 수 있다», 나머지는 제한.
        rel = "CONNECTS_TO" if state == "ok" else "EXCLUDES"
        g.edge(a_id, rel, b_id, why, POLICY_SRC, state=state)


def add_cross_edges(g):
    """제도 사이의 순서·연계 — policy.json plan·transit·manual 에 적힌 사실만."""
    pairs = [
        ("sys:ui", "sys:early", "실업급여 수급 중 재취업해 남은 일수를 남기고 12개월 이상 근속하면 남은 소정급여일수의 1/2을 조기재취업수당으로 받는다.",
         "policy-match/data/policy.json#systems[ui].give"),
        ("sys:ui", "sys:kuk2", "실업급여 수급이 끝나면 그다음 날부터 국취 Ⅱ유형을 바로 신청할 수 있다(Ⅰ유형은 마지막 수급일 다음 날부터 6개월 뒤).",
         "policy-match/data/policy.json#plan[ui][kuk2]"),
        ("sys:ui", "sys:card", "수급 중에는 내일배움카드 훈련으로 실업인정을 채우고, 수급이 끝난 뒤부터 훈련장려금을 받는 순서로 설계한다.",
         "policy-match/data/policy.json#matrix[ui×card].tip"),
        ("sys:kuk1", "sys:kuk2", "Ⅰ유형 요건에 못 미치거나 본인이 원하면 Ⅱ유형으로 참여하고, Ⅱ유형은 취업활동비용을 받는다.",
         "policy-match/data/policy.json#systems[kuk2].who"),
        ("sys:card", "sys:kdt", "카드로 KDT·국기훈련·산대특 같은 특별과정을 들으면 계좌에서 과정 유형별 한도만큼 차감되고 특별훈련수당 대상이 된다.",
         "kdt-calc/data/rules-2026.json#processes"),
        ("sys:card", "sys:natltrain", "국가기간·전략산업직종훈련은 카드 계좌에서 최대 200만원을 차감하는 특별과정이다.",
         "kdt-calc/data/rules-2026.json#processes"),
        ("sys:card", "sys:sandae", "산업구조변화대응 등 특화훈련은 카드 계좌에서 최대 200만원을 차감하는 특별과정이다.",
         "kdt-calc/data/rules-2026.json#processes"),
        ("sys:card", "sys:gentrain", "일반계좌제·과정평가형 일반과정은 직종 취업률에 따라 자부담률이 갈린다.",
         "kdt-calc/data/rules-2026.json#general"),
        ("sys:mid", "sys:card", "경력지원제는 자격취득·훈련 이수 뒤 그 직무 경험이 없는 사람이 대상이라 카드 훈련이 앞선다.",
         "policy-match/data/policy.json#matrix[card×mid].why"),
        ("sys:binjari", "sys:kuk2", "빈일자리 취업지원수당은 Ⅱ유형 청년이 대상이고 Ⅰ유형 청년도 원하면 Ⅱ유형으로 참여한다.",
         "manual/index.html#S(6,6)"),
        ("sys:binjari", "sys:card", "빈일자리 수당은 취업활동계획에 넣은 1개월 이상 직업훈련을 수료해야 하고, 동영상 원격훈련은 대상이 아니다.",
         "manual/index.html#S(6,6)"),
        ("sys:parental", "sys:insure", "육아휴직급여는 고용보험에서 지급되고, 육아휴직 기간은 고용보험 피보험기간에 포함된다.",
         "first-year/data/laws.json#gender-equality#제19조"),
        ("sys:minwage", "sys:insure", "최저임금은 세전 임금의 하한이라 4대보험·세금을 빼기 전 금액과 비교한다.",
         "pay-calc/app.js#netSheet(mwGap)"),
        ("sys:weekly", "sys:minwage", "주휴수당은 주 15시간 이상 근로자의 유급휴일분으로, 최저임금 월 환산액(209시간)에 주휴가 이미 들어 있다.",
         "pay-calc/app.js#netSheet(monthHoursAt40)"),
        ("sys:severance", "sys:notice", "퇴직할 때는 14일 안에 금품을 청산하고, 회사가 해고하려면 30일 전 예고 또는 예고수당이 필요하다.",
         "first-year/data/first-year.json#stages[07].rules"),
        ("sys:annual", "sys:severance", "1년 이상 근무하면 연차 15일과 퇴직급여가 함께 생기고, 미사용 연차수당은 퇴직 정산에 들어간다.",
         "pay-calc/app.js#leaveSheet"),
        ("sys:youth", "sys:kuk1", "청년도전은 이수 뒤 국취·일경험·직업훈련으로 연계하는 순서로 설계되어 있다.",
         "policy-match/data/policy.json#matrix[exp×youth].why"),
        ("sys:saeil", "sys:early", "새일여성인턴을 시작하면 실업급여는 종료되고, 남은 일수와 12개월 근속 요건을 채워야 조기재취업수당 절반을 받는다.",
         "policy-match/data/policy.json#matrix[ui×saeil].why"),
    ]
    for a, b, why, src in pairs:
        g.edge(a, "CONNECTS_TO", b, why, src)


def add_condition_edges(g):
    """제도 ↔ 요건·제외·예외 — policy.json systems 와 manual 의 문장에서 읽은 관계.

    REQUIRES = 채워야 하는 요건, EXCLUDES = 이 제도에서 빠지는 집단·조건,
    EXCEPTION = 제한이 풀리거나 완화되는 자리. 셋을 섞으면 답이 틀리므로 표에서 관계를 못 박는다."""
    REQUIRES = [
        ("sys:ui", "cond:ui-180"), ("sys:ui", "cond:ui-involuntary"), ("sys:ui", "cond:ui-window"),
        ("sys:kuk1", "cond:kuk1-income"), ("sys:kuk1", "cond:kuk1-asset"), ("sys:kuk1", "cond:kuk1-work"),
        ("sys:kuk1", "cond:kuk-age"), ("sys:kuk2", "cond:kuk2-income"), ("sys:kuk2", "cond:kuk-age"),
        ("sys:card", "cond:card-age"), ("sys:card", "cond:card-limit"), ("sys:card", "cond:card-allowance"),
        ("sys:exp", "cond:exp-age"), ("sys:exp", "cond:exp-unemp"), ("sys:exp", "cond:exp-twice"),
        ("sys:youth", "cond:youth-age"), ("sys:youth", "cond:youth-6m"),
        ("sys:mid", "cond:mid-age"), ("sys:mid", "cond:mid-who"), ("sys:mid", "cond:mid-twice"),
        ("sys:saeil", "cond:saeil-who"),
        ("sys:kdt", "cond:kdt-cardcap"), ("sys:kdt", "cond:kdt-special"), ("sys:kdt", "cond:kdt-selfpay"),
        ("sys:natltrain", "cond:kdt-cardcap"), ("sys:sandae", "cond:kdt-cardcap"),
        ("sys:gentrain", "cond:kdt-cardcap"), ("sys:gentrain", "cond:kdt-selfpay"),
        ("sys:minwage", "cond:minwage-probation"),
        ("sys:weekly", "cond:weekly-15"), ("sys:annual", "cond:annual-15"),
        ("sys:severance", "cond:severance-1y"), ("sys:notice", "cond:notice-30d"),
        ("sys:notice", "cond:pay-clear-14d"), ("sys:parental", "cond:parental-8y"),
        ("sys:kuk1", "cond:kc-unemployed"), ("sys:kuk1", "cond:kc-allowance"),
        ("sys:kuk1", "cond:kc-activity"), ("sys:kuk1", "cond:kc-income-cap"),
        ("sys:kuk1", "cond:kc-success"), ("sys:kuk1", "cond:kc-rejoin-3y"),
        ("sys:kuk1", "cond:kc-defer"), ("sys:kuk1", "cond:kc-clawback"),
        ("sys:kuk1", "cond:kc-ban5y"), ("sys:kuk1", "cond:kc-stop"),
        ("sys:kuk1", "cond:kc-similar-allowance"),
        ("sys:kuk2", "cond:kc-unemployed"),
        ("sys:binjari", "cond:binjari"),
        ("situation:s-alba", "cond:alba-report"),
        ("sys:ui", "cond:alba-report"),
        ("situation:s-probation", "cond:minwage-probation"),
        ("situation:s-probation", "exc:notice-3m"),
        ("situation:s-kukchwi", "cond:kc-unemployed"),
        ("situation:s-parental", "cond:parental-8y"),
    ]
    EXCLUDES = [
        ("sys:card", "exc:card-excl", "생계급여 수급자 등 지원 제외 대상은 카드를 발급받을 수 없다(조건부수급자·조건부과 유예자는 예외)."),
        ("sys:minwage", "exc:minwage-excluded", "정신·신체장애로 근로능력이 현저히 낮은 사람 등은 최저임금 적용에서 빠진다."),
        ("sys:saeil", "exc:saeil-other", "다른 정부지원사업 수혜 중이면 새일여성인턴 참여가 제한될 수 있어 센터 확인이 필요하다."),
        ("sys:kuk1", "exc:kc-parental", "육아휴직자·산재 휴업급여 수급자는 구직의사가 없는 것으로 보아 국취 참여에서 빠진다."),
        ("sys:kuk1", "exc:kc-student", "재학생·군 복무자·진학 준비 수강생은 국취 참여에서 빠진다(졸업·전역 예정자는 시기 예외)."),
        ("sys:kuk2", "exc:kc-student", "재학생·군 복무자는 Ⅱ유형에서도 구직의사가 없는 것으로 본다."),
        ("cond:minwage-probation", "exc:minwage-simple", "단순노무 고시 직종은 수습 3개월 감액에서 빠진다."),
    ]
    EXCEPTION = [
        ("sys:ui", "exc:ui-voluntary", "원칙은 자발적 퇴사 불가지만, 임금체불·도산·최저임금 미달 같은 정당한 사유가 있으면 구직급여를 받는다."),
        ("sys:kuk2", "exc:kuk2-youth", "Ⅱ유형 청년·특정계층은 소득·재산 요건을 따지지 않는다."),
        ("sys:notice", "exc:notice-3m", "계속 근로 3개월 미만이면 30일 해고 예고 의무가 면제된다."),
        ("sys:kuk1", "exc:kc-early-not-ui", "조기재취업수당은 구직급여가 아니어서 국취의 구직급여 수급자 제한에 걸리지 않는다."),
        ("sys:kuk1", "exc:kc-direct-linked", "국취 연계 직접일자리 사업을 중도탈락 없이 마치면 6개월 대기를 건너뛰고 Ⅰ유형에 참여한다."),
    ]
    for a, b in REQUIRES:
        g.edge(a, "REQUIRES", b, g.nodes[b]["label"] + " — 이 요건을 채워야 한다.",
               "policy-match/data/policy.json#systems")
    for a, b, why in EXCLUDES:
        g.edge(a, "EXCLUDES", b, why, "policy-match/data/policy.json#systems")
    for a, b, why in EXCEPTION:
        g.edge(a, "EXCEPTION", b, why, "policy-match/data/policy.json#systems")
    g.edge("exc:card-excl", "EXCEPTION", "exc:card-conditional",
           "국민내일배움카드 운영규정 제4조제2항제9호는 생계급여 수급자를 지원제외로 두면서, 같은 법 제9조제5항에 따른 조건부수급자와 같은 법 시행령 제8조제2항에 따라 조건 부과를 유예받은 사람은 제외하지 않는다.",
           "policy-match/data/policy.json#sources[law-card]")
    g.edge("sys:kuk2", "CONNECTS_TO", "exc:kc-2026-abolished",
           "2026년에 Ⅱ유형으로 신청하면 훈련참여지원수당은 지급되지 않는다(2025년 신청자까지만 받았다).",
           "manual/index.html#S(4,11)")
    g.edge("exc:kc-voluntary", "EXCEPTION", "cond:kc-clawback",
           "자진신고는 추가징수를 감면하는 사유지만 지급제한·반환명령은 그대로다.",
           "manual/index.html#S(5,10)")
    g.edge("exc:kc-just-cause", "EXCEPTION", "cond:kc-stop",
           "입원·재해·가족 사망·부적합한 일자리 소개 같은 정당한 사유가 있으면 지급 중단 대신 유예로 처리한다.",
           "manual/index.html#S(4,6)")
    g.edge("exc:kc-stop3", "EXCEPTION", "cond:kc-income-cap",
           "프로그램 수당 때문에 기준금액을 넘은 경우는 정지 횟수에 넣지 않는다.",
           "manual/index.html#S(4,8)")
    g.edge("exc:kc-switch-3m", "EXCEPTION", "cond:kc-success",
           "첫 취업 후 3개월 내 이직하고 1개월 내 재취업하면 새 사업장 기준으로 취업성공수당을 판단한다.",
           "manual/index.html#S(4,13)")
    g.edge("exc:ui-voluntary", "CONNECTS_TO", "sys:kuk1",
           "구직급여를 받지 못하는 자발적 퇴사자는 국취의 '구직급여 수급자 참여 제한'에 걸리지 않아 Ⅰ·Ⅱ유형을 신청할 수 있다(Ⅰ유형은 소득·재산·취업경험 요건을 따로 본다).",
           "policy-match/data/policy.json#matrix[ui×kuk].why")
    g.edge("exc:kc-direct-linked", "CONNECTS_TO", "sys:kuk2",
           "연계 직접일자리 사업을 마친 사람은 Ⅰ유형이 막혀도 Ⅱ유형으로 바로 참여할 수 있다.",
           "manual/index.html#S(2,7)")

    # ---- policy.json support 6제도(2026-12-04) — support 의 age·who·give·caveat 문장에서 읽은 관계만.
    SRC_SUPPORT = "policy-match/data/policy.json"
    SUPPORT_REQUIRES = [
        ("sys:vet-pay", "cond:vet-pay-service",
         "중·장기복무(5년 이상 19년 6개월 미만)이고 군인연금 대상이 아닌 제대군인만 전직지원금을 받는다.",
         "#support[vet-pay].age"),
        ("sys:vet-pay", "cond:vet-pay-apply6m",
         "전역 후 6개월이 지나면 신청할 수 없고, 매월 적극적 구직활동을 증명해야 지급이 이어진다.",
         "#support[vet-pay].caveat"),
        ("sys:vet-train", "cond:vet-train-who",
         "제대군인 직업교육은 5년 이상 복무자·전역예정자가 대상이고, 직업능력개발 교육비는 전역 후 3년 이내에 쓴다.",
         "#support[vet-train].age"),
        ("sys:vet-train", "cond:vet-train-refund",
         "위탁교육은 승인 금액의 90%, 직업능력개발 교육비는 수강료의 80%를 수료 뒤 환급한다(나머지는 본인부담).",
         "#support[vet-train].give"),
        ("sys:hug", "cond:hug-who",
         "법무보호대상자(출소예정자·보호관찰 대상자 등)가 공단 지부·지소에 보호신청을 해야 취업지원이 시작된다.",
         "#support[hug].age"),
        ("sys:leap", "cond:leap-target",
         "취업애로청년을 정규직으로 채용해 6개월 이상 고용을 유지해야 사업주가 도약장려금을 받는다.",
         "#support[leap].who"),
        ("sys:leap", "cond:leap-before",
         "청년을 채용한 뒤에 신청하면 받을 수 없어, 채용 전 참여 신청·승인이 필요하다.",
         "#support[leap].caveat"),
        ("sys:retain", "cond:retain-who",
         "휴업 시작 전달 매출이 직전 6개월 평균보다 15% 이상 줄어든 상태에서 소정근로시간을 20% 이상 줄이거나 30일 이상 무급휴업·휴직해야 한다.",
         "#support[retain].who"),
        ("sys:retain", "cond:retain-limit",
         "고용유지지원금은 1일 68,100원을 한도로 유급은 보험연도 180일, 무급은 근로계약기간 중 180일까지다.",
         "#support[retain].give"),
        ("sys:promote", "cond:promote-who",
         "구직등록한 취업취약계층을 기간의 정함이 없는 근로계약으로 고용해 6개월 이상 유지해야 장려금을 받는다.",
         "#support[promote].who"),
        ("sys:promote", "cond:promote-cap",
         "우선지원대상기업·중견기업은 연 720만원, 대규모기업은 연 360만원이고 인원 한도(피보험자 10명 이상 30%)가 붙는다.",
         "#support[promote].give"),
    ]
    for a, b, why, frag in SUPPORT_REQUIRES:
        g.edge(a, "REQUIRES", b, why, SRC_SUPPORT + frag)

    SUPPORT_EXCLUDES = [
        ("sys:vet-pay", "exc:vet-pay-excluded",
         "입사가 확정됐거나 군인연금(퇴역연금·퇴역연금일시금·퇴역연금공제일시금)을 받는 제대군인은 전직지원금에서 빠진다.",
         "#support[vet-pay].who"),
        ("sys:hug", "exc:hug-excluded",
         "허그일자리는 실업급여 수급자·정부지원 일자리사업 참여자·취업자·사업자·학생·국적 미보유자·재참여자를 참여 대상에서 뺀다.",
         "#support[hug].who"),
        ("sys:hug", "exc:hug-allowance",
         "생활관 거주자·출소예정자는 취업설계 참여수당이 지급되지 않는다.",
         "#support[hug].caveat"),
        ("sys:leap", "exc:leap-dup",
         "같은 청년에 중앙부처·지자체 인건비 지원을 받으면 도약장려금은 중복 지원되지 않는다.",
         "#support[leap].caveat"),
        ("sys:retain", "exc:retain-fire",
         "고용유지조치 기간과 그 뒤 1개월 안에 고용조정으로 근로자를 이직시키면 고용유지지원금을 받을 수 없다.",
         "#support[retain].caveat"),
        ("sys:promote", "exc:promote-paycap",
         "사업주가 그 근로자에게 부담한 보수를 넘는 금액은 고용촉진장려금으로 지급되지 않는다.",
         "#support[promote].caveat"),
    ]
    for a, b, why, frag in SUPPORT_EXCLUDES:
        g.edge(a, "EXCLUDES", b, why, SRC_SUPPORT + frag)

    g.edge("sys:vet-pay", "EXCEPTION", "exc:vet-pay-stop",
           "적극적 구직활동을 증명하지 못해 지급이 중단돼도 질병·부상·임신·출산·천재지변은 그 예외다.",
           SRC_SUPPORT + "#support[vet-pay].caveat")

    SUPPORT_CONNECTS = [
        ("sys:promote", "sys:vet-train",
         "제대군인지원센터 프로그램을 이수한 사람은 고용촉진장려금 대상에 들어간다 — 사업주가 그 사람을 정규직으로 고용하면 장려금을 신청할 수 있다.",
         "#support[promote].who"),
        ("sys:promote", "sys:hug",
         "한국법무보호복지공단 프로그램을 이수한 사람도 고용촉진장려금 대상이다.",
         "#support[promote].who"),
        ("sys:promote", "sys:kuk1",
         "국민취업지원제도에 참여한 기초생활수급자는 고용촉진장려금을 최대 2년까지 받을 수 있다(다른 대상자는 1년).",
         "#support[promote].give"),
        ("sys:promote", "sys:kuk2",
         "국민취업지원제도에 참여한 기초생활수급자는 고용촉진장려금을 최대 2년까지 받을 수 있다(다른 대상자는 1년).",
         "#support[promote].give"),
    ]
    for a, b, why, frag in SUPPORT_CONNECTS:
        g.edge(a, "CONNECTS_TO", b, why, SRC_SUPPORT + frag)


def add_law_governs(g):
    """제도의 근거 법령 — policy.json matrix 의 law 문장과 systems 의 source_ids."""
    governs = [
        ("sys:ui", "law:employment-insurance", "구직급여의 수급 요건·실업의 인정·취업 신고는 고용보험법이 정한다.", "제40조"),
        ("sys:early", "law:employment-insurance", "조기재취업수당은 고용보험법이 정하는 취업촉진수당이다.", None),
        ("sys:kuk1", "law:job-seeker-support", "구직촉진수당의 수급 요건과 지급·정지는 구직자 취업촉진 및 생활안정지원에 관한 법률이 정한다.", "제7조"),
        ("sys:kuk2", "law:job-seeker-support", "취업지원서비스 수급 요건과 취업활동비용은 같은 법이 정한다.", "제6조"),
        ("sys:card", "law:employment-insurance", "실업인정과 재취업활동 인정은 고용보험법 제44조를 따른다.", "제44조"),
        ("sys:minwage", "law:minimum-wage", "최저임금액과 효력, 수습 감액의 근거는 최저임금법이다.", "제5조"),
        ("cond:minwage-probation", "law:minimum-wage-decree", "수습 3개월의 감액률(10%)은 최저임금법 시행령이 정한다.", "제3조"),
        ("sys:weekly", "law:labor-standards", "주휴수당은 근로기준법상 유급휴일 규정에서 나온다.", "제55조"),
        ("sys:annual", "law:labor-standards", "연차 유급휴가는 근로기준법이 정한다.", "제60조"),
        ("sys:severance", "law:retirement", "퇴직급여제도의 설정과 퇴직금 산정은 근로자퇴직급여 보장법이 정한다.", "제4조"),
        ("sys:notice", "law:labor-standards", "해고의 제한·예고·서면통지는 근로기준법이 정한다.", "제26조"),
        ("sys:parental", "law:gender-equality", "육아휴직은 남녀고용평등과 일·가정 양립 지원에 관한 법률이 정한다.", "제19조"),
        ("sys:birth", "law:gender-equality", "배우자 출산전후휴가는 같은 법이 정한다.", "제18조의2"),
        ("sys:insure", "law:labor-standards", "임금은 통화로 직접 전액 지급해야 하고, 공제는 법령·단체협약에 근거가 있어야 한다.", "제43조"),
    ]
    for a, b, why, art in governs:
        if art:
            g.edge(a, "GOVERNED_BY", b, why, "policy-match/data/policy.json#systems.law", art=art)
        else:
            g.edge(a, "GOVERNED_BY", b, why, "policy-match/data/policy.json#systems.law")


SECTOR_EDGES_MANUAL = [
    # 제도·조건 → 섹터 (그 섹터를 상담에서 왜 함께 여는지)
    ("sys:ui", "sector:pay-calc", "구직급여 1일액·소정급여일수·총 수령액을 계산하는 지면이다."),
    ("sys:ui", "sector:library", "실업급여·자발적 퇴사 연구 보고서를 서가에서 꺼내 근거로 쓴다."),
    ("sys:kuk1", "sector:manual", "구취법 실무 93단계로 수급자격·수당·부정수급을 따라간다."),
    ("sys:kuk1", "sector:hud", "참여 유형 판정과 수당 감액 계산을 한 화면에서 처리한다."),
    ("sys:kuk2", "sector:hud", "Ⅱ유형 참여수당 계산과 상담일지 작성에 쓴다."),
    ("sys:card", "sector:kdt-calc", "과정 유형별 자부담금과 훈련장려금을 계산한다."),
    ("sys:exp", "sector:transit", "환승노선도에서 일경험 역을 지나 다음 역으로 넘어간다."),
    ("sys:youth", "sector:triage", "구직단념·위기 축을 먼저 보고 청년도전을 붙일지 정한다."),
    ("sys:mid", "sector:transit", "중장년 경력지원제 역에서 자격·훈련 역으로 이어진다."),
    ("sys:saeil", "sector:translator", "경력보유여성·새일센터 용어를 내담자 언어로 옮긴다."),
    ("sys:binjari", "sector:manual", "빈일자리 수당은 구취법 가이드 6장 특화 연계에 있다."),
    ("sys:minwage", "sector:posting", "공고문에 적힌 임금이 최저임금에 미달하는지 문장마다 짚는다."),
    ("sys:minwage", "sector:first-year", "수습 3개월 감액과 최저임금 미달을 시간축으로 본다."),
    ("sys:notice", "sector:first-year", "해고 예고와 서면 통지를 재직 첫해 시간축에서 확인한다."),
    ("sys:birth", "sector:first-year", "배우자 출산전후휴가 시점을 재직 첫해 시간축에서 확인한다."),
    ("sys:severance", "sector:pay-calc", "퇴직금과 미사용 연차수당을 함께 계산한다."),
    ("sys:insure", "sector:pay-calc", "4대보험·소득세를 빼 실수령액을 낸다."),
    ("sys:kdt", "sector:kdt-calc", "KDT 자부담과 특별훈련수당을 계산한다."),
    # 2026-12-04 support 6제도 — support 의 links(고용 안내판·환승노선도·자부담 계산기·트리아지·노동 산책·공고 점검)를 따라.
    ("sys:vet-pay", "sector:transit", "환승노선도에서 전직지원금 역을 지나 제대군인 직업교육·취업 역으로 넘어간다."),
    ("sys:vet-pay", "sector:portals", "보훈(지)청·제대군인지원센터 신청 창구를 안내판에서 찾는다."),
    ("sys:vet-train", "sector:kdt-calc", "위탁교육·직업능력개발 교육비의 환급률과 본인부담을 계산기에서 같이 본다."),
    ("sys:vet-train", "sector:portals", "제대군인지원센터 위탁교육기관·신청 절차를 안내판에서 찾는다."),
    ("sys:hug", "sector:triage", "출소·보호관찰 처지의 내담자를 트리아지에서 먼저 가른다."),
    ("sys:hug", "sector:portals", "한국법무보호복지공단 지부·지소 창구를 안내판에서 찾는다."),
    ("sys:leap", "sector:transit", "환승노선도에서 청년이 도약장려금 역까지 가는 순서를 본다."),
    ("sys:leap", "sector:portals", "고용24 운영기관(사업장 소재지 관할)을 안내판에서 찾는다."),
    ("sys:retain", "sector:labor", "노동시장 산책에서 고용조정·고용유지 조치의 배경 수치를 읽는다."),
    ("sys:retain", "sector:posting", "고용유지 조치 뒤 새 공고가 나면 공고문 법령 점검대에서 같이 본다."),
    ("sys:promote", "sector:posting", "공고문의 정규직·6개월 고용 조건을 법령 점검대에서 짚는다."),
    ("sys:promote", "sector:portals", "고용24·고용센터 신청 창구를 안내판에서 찾는다."),
    ("situation:s-family", "sector:posting", "면접에서 가족·혼인을 묻는 공고 문구를 법령으로 점검한다."),
    ("situation:s-fee", "sector:law", "소개비 상한은 직업안정법과 고시가 정한다."),
    ("situation:s-alba", "sector:law", "실업급여 수급 중 알바는 취업 신고 의무와 연결된다."),
    ("situation:s-wage", "sector:law", "임금체불은 근로기준법과 최저임금법 조문으로 확인한다."),
    ("situation:s-harass", "sector:law", "직장 내 성희롱 신고·조치 조문을 연다."),
    ("situation:s-parental", "sector:first-year", "육아휴직·복직 시점을 재직 첫해 시간축에서 본다."),
    ("situation:s-seoul", "sector:law", "서울시 청년일자리 조례가 근거다."),
    ("situation:s-probation", "sector:posting", "수습 감액·해고 예고 조항을 공고문과 대조한다."),
    ("cond:kc-unemployed", "sector:intake", "초기상담에서 불완전 취업 여부를 먼저 확인한다."),
    ("cond:kc-income-cap", "sector:hud", "소득 신고액에 따른 감액·정지를 HUD에서 계산한다."),
    ("cond:kc-clawback", "sector:manual", "부정수급 처분 절차는 구취법 가이드 5장에 있다."),
    ("cond:card-allowance", "sector:kdt-calc", "140시간·출석 80% 조건으로 장려금을 계산한다."),
    ("exc:ui-voluntary", "sector:labor", "자발적 이직과 실업의 갈래를 노동시장 산책에서 설명한다."),
    ("exc:ui-voluntary", "sector:library", "자발적 퇴사·구직급여 연구를 서가에서 근거로 쓴다."),
]


def add_sector_edges(g, flow):
    for a, b, why in SECTOR_EDGES_MANUAL:
        g.edge(a, "CONNECTS_TO", b, why, "assistant/data/index.json#sectors")
    links = [p for p in flow["pairs"] if p.get("link")]
    for p in links:
        a, b = "sector:" + p["a"], "sector:" + p["b"]
        if a not in g.nodes or b not in g.nodes:
            raise SystemExit(f"flow 짝 {p['a']}×{p['b']} 의 섹터가 index.json 에 없다")
        shared = ", ".join(p.get("shared", [])[:3])
        why = (f"자료실이 잇는 짝 — 두 지면이 함께 쓰는 말({shared})." if shared
               else "자료실이 잇는 짝 — assets/tools.js 의 JC_LINKS 에 올라 있는 연결.")
        g.edge(a, "CONNECTS_TO", b, why, "flow/data/graph.json#pairs", weight=p.get("w", 0))
    return len(links)


def add_theory_edges(g):
    pairs = [
        ("parsons", ["sector:parsons", "sector:casecon"], "파슨스의 세 가지 요소(자기 이해·직업 정보·진실한 추리)는 자료실 03번 이북과 사례개념화의 특성-요인 틀이다."),
        ("holland", ["sector:vpi", "sector:taxonomy"], "홀랜드 RIASEC은 직업선호도검사 L형 해석과 직무·직업 분류의 흥미 축이다."),
        ("super", ["sector:transit", "sector:casecon"], "수퍼의 생애단계는 전직·재진입 시점을 읽는 시간축이다."),
        ("ginzberg", ["sector:casecon"], "긴즈버그의 발달 단계는 청년 내담자의 결정 시기를 읽는 틀이다."),
        ("krumboltz", ["sector:casecon", "sector:interview"], "크럼볼츠의 우연 학습은 예상 밖 기회를 면접 답변의 재료로 바꾸는 틀이다."),
        ("savickas", ["sector:layer-merge", "sector:casecon"], "사비카스의 경력구성은 경험 문장을 직무 언어로 다시 쓰는 작업과 맞닿는다."),
        ("scct", ["sector:reality", "sector:casecon"], "SCCT의 자기효능감·결과기대·장벽은 취업 현위치의 착시를 다루는 틀이다."),
        ("cip", ["sector:casecon", "sector:triage"], "결정 정보처리 이론은 정보 수집·선택의 막힘을 진단하는 틀이다."),
        ("rogers", ["sector:talk"], "로저스의 내담자중심 태도는 상담 대화 연습장의 재진술·감정 반영이다."),
        ("ellis", ["sector:talk", "sector:trait-flip"], "엘리스의 ABC 모델은 단점을 강점으로 뒤집는 논리의 뿌리다."),
        ("schein", ["sector:values"], "샤인의 경력닻은 가치관 카드 소트에서 드러나는 우선순위와 이어진다."),
        ("schlossberg", ["sector:transit"], "슐로스버그의 전환 이론은 비자발적 이직·재진입의 상황·자아·지지·전략을 본다."),
        ("gottfredson", ["sector:work-filter"], "갓프레드슨의 제한과 타협은 현실 필터로 직업 후보를 좁히는 과정과 같다."),
        ("tiedeman", ["sector:casecon"], "타이드만·오하라의 진로결정 단계는 상담 목표를 어디에 둘지 정하는 틀이다."),
    ]
    for key, targets, why in pairs:
        for t in targets:
            g.edge("theory:" + key, "CONNECTS_TO", t, why, "theory/index.html#KO")
    g.edge("theory:holland", "CONNECTS_TO", "sector:work-filter", "흥미 유형은 근무 조건 필터와 함께 읽어야 후보가 좁혀진다.", "theory/index.html#KO")
    g.edge("theory:super", "CONNECTS_TO", "sector:grad", "생애발달 단계는 대학원 진학을 결정하는 시점 판단에 쓰인다.", "theory/index.html#KO")
    g.edge("theory:parsons", "CONNECTS_TO", "sector:careernet", "직업 정보를 사실로 채우는 자리가 커리어넷 원천 사전이다.", "theory/index.html#KO")
    g.edge("theory:holland", "CONNECTS_TO", "sector:decalcomania", "학과와 직업을 잇는 근거를 흥미 유형으로 확인한다.", "theory/index.html#KO")
    g.edge("theory:krumboltz", "CONNECTS_TO", "sector:emerging", "신산업의 새 직무는 우연히 만나는 기회의 목록이다.", "theory/index.html#KO")
    g.edge("theory:schlossberg", "CONNECTS_TO", "sector:reality", "전환기의 자기 인식은 객관적 위치와 맞대어 본다.", "theory/index.html#KO")
    g.edge("cert:jc2", "CONNECTS_TO", "sector:cert", "직업상담사 2급의 시험과목·일정을 자격증 도감에서 확인한다.", "cert/data/certifications.json#items")
    g.edge("cert:jc1", "CONNECTS_TO", "sector:cert", "직업상담사 1급은 2급 취득 뒤 경력 요건을 채워 응시한다.", "cert/data/certifications.json#items")
    g.edge("cert:jc2", "CONNECTS_TO", "theory:holland",
           "직업상담사 시험과목에 직업심리학이 들어 있어, 홀랜드 흥미 유형은 검사 해석의 기본 틀이다.",
           "cert/data/certifications.json#items")
    g.edge("cert:jc1", "CONNECTS_TO", "cert:jc2",
           "1급은 2급과 같은 직무의 상위 등급이다 — 응시자격(실무 경력 등)은 Q-net 공고에서 확인한다.",
           "cert/data/certifications.json#items")


def add_workflow_edges(g):
    """상담 절차 섹터 — 초기상담에서 검색·서류·면접으로 이어지는 동선."""
    seq = [
        ("sector:intake", "sector:triage", "초기상담 시트에서 위기 축을 채운 뒤 트리아지 등급으로 넘긴다."),
        ("sector:triage", "sector:policy-match", "트리아지가 고른 제도를 중복·우선순위 매칭기에서 확정한다."),
        ("sector:policy-match", "sector:transit", "매칭된 제도를 환승노선도의 역으로 놓고 순서를 짠다."),
        ("sector:translator", "sector:intake", "내담자 언어를 먼저 옮겨야 초기상담 질문이 닿는다."),
        ("sector:talk", "sector:intake", "상담 대화 연습으로 오프닝과 질문을 다듬는다."),
        ("sector:posting", "sector:surgery", "공고문 법령 점검 뒤 서류 해부실에서 숨은 의도를 읽는다."),
        ("sector:surgery", "sector:layer-merge", "공고 요구와 경험을 겹쳐 K·S·A 근거를 뽑는다."),
        ("sector:layer-merge", "sector:portfolio", "뽑은 근거를 포트폴리오 6트랙으로 조립한다."),
        ("sector:trait-flip", "sector:interview", "뒤집은 장단점을 면접 카드의 답변 재료로 쓴다."),
        ("sector:interview", "sector:portfolio", "면접 답변과 포트폴리오는 같은 경험 문장을 공유한다."),
        ("sector:work-filter", "sector:reality", "견딜 수 있는 조건과 객관적 취업 확률을 나란히 본다."),
        ("sector:reality", "sector:transit", "현위치를 확인한 뒤 환승 목적지를 정한다."),
        ("sector:cert", "sector:transit", "자격 취득은 환승노선도의 단기 자격 정류장으로 이어진다."),
        ("sector:univ", "sector:decalcomania", "학과에서 직업으로 가는 근거를 데칼코마니에서 본다."),
        ("sector:grad", "sector:cert", "대학원 진학과 전문 자격은 함께 검토하는 갈래다."),
        ("sector:careernet", "sector:taxonomy", "직업 사전의 이름을 NCS·KECO·KSCO 코드로 맞춘다."),
        ("sector:dacum", "sector:taxonomy", "데이컴 과업 진술을 분류 코드에 붙인다."),
        ("sector:company", "sector:fin-lab", "기업 명함첩에서 고른 회사의 재무제표를 편다."),
        ("sector:thermometer", "sector:valuechain", "산업 온도와 공정 지도를 함께 보면 어느 단계가 뜨거운지 보인다."),
        ("sector:valuechain", "sector:emerging", "공정 지도의 새 단계가 신산업 기사와 만난다."),
        ("sector:emerging", "sector:briefing", "신산업 기사와 그날의 고용 지표를 함께 읽는다."),
        ("sector:briefing", "sector:labor", "브리핑 수치를 노동시장 원리로 해석한다."),
        ("sector:labor", "sector:library", "노동시장 해석의 근거를 서가의 보고서에서 찾는다."),
        ("sector:library", "sector:briefing", "보고서의 수치가 다음 브리핑의 배경이 된다."),
        ("sector:preset", "sector:flow", "상담 프리셋이 플로우 아키텍트의 시작 순서를 정한다."),
        ("sector:flow", "sector:intake", "플로우의 첫 단계가 초기상담 접수다."),
        ("sector:hud", "sector:manual", "HUD 계산 결과를 구취법 가이드의 근거 조문으로 확인한다."),
        ("sector:pay-calc", "sector:first-year", "실업급여·임금 계산을 재직 첫해 시간축과 맞춘다."),
        ("sector:first-year", "sector:posting", "재직 중 의심되는 조항을 공고문 점검대로 되짚는다."),
        ("sector:law", "sector:posting", "법전의 조문을 공고문 문장에 대어 본다."),
        ("sector:manual", "sector:law", "구취법 실무의 근거 조문을 법전에서 연다."),
        ("sector:kdt-calc", "sector:cert", "훈련 수료가 자격 응시로 이어지는지 확인한다."),
        ("sector:portals", "sector:policy-match", "제도 신청 창구를 고용 사이트 안내판에서 찾는다."),
        ("sector:parsons", "sector:theory", "파슨스 원전은 이론 위키의 출발점이다."),
        ("sector:casecon", "sector:theory", "사례개념화의 여덟 틀은 이론 위키에서 온다."),
        ("sector:vpi", "sector:values", "흥미 검사와 가치 카드 소트를 함께 읽는다."),
        ("sector:values", "sector:work-filter", "가치 우선순위가 근무 조건 필터의 기준이 된다."),
    ]
    for a, b, why in seq:
        g.edge(a, "CONNECTS_TO", b, why, "flow/data/graph.json#pairs")


# ---------------------------------------------------------------- 조립·검사
def build():
    index = read_json("assistant/data/index.json")
    policy = read_json("policy-match/data/policy.json")
    lawdata = read_json("law/data/laws.json")
    fy = read_json("first-year/data/first-year.json")
    fylaws = read_json("first-year/data/laws.json")
    kdt = read_json("kdt-calc/data/rules-2026.json")
    flow = read_json("flow/data/graph.json")
    read_manual_steps()  # manual 원천이 읽히는지 먼저 확인한다(파싱 실패를 조용히 넘기지 않는다)

    g = Graph()
    sector_count = add_sectors(g, index)
    add_laws(g, lawdata, fylaws)
    add_systems(g)
    add_support(g, policy)
    add_conditions(g)
    add_situations(g, lawdata)
    add_first_year(g, fy, fylaws)
    add_theories(g)
    add_certs(g)
    add_policy_edges(g, policy)
    add_cross_edges(g)
    add_condition_edges(g)
    add_law_governs(g)
    add_theory_edges(g)
    add_workflow_edges(g)
    flow_pairs = add_sector_edges(g, flow)

    # ---- 무결성
    # 섹터 수는 장부(assets/tools.js)에서 센다 — 새 섹터가 들어올 때마다 이 숫자를 고치지 않게(2026-12-02).
    tools_n = len(re.findall(r"^ \{id:'[a-z-]+',(?!app:1)", open(os.path.join(ROOT, "assets", "tools.js"), encoding="utf-8").read(), re.M))
    if sector_count != tools_n + 2:
        g.problems.append(f"지면이 {tools_n + 2}개(섹터 {tools_n}+프리셋·플로우)가 아니라 {sector_count}개다")
    if len(policy["systems"]) != 8:
        g.problems.append(f"policy.json 제도가 8개가 아니라 {len(policy['systems'])}개다")
    # support 6제도(2026-12-04) — policy.json 에 있는데 그래프에 없으면 조용히 빠지지 않게 여기서 잡는다.
    support_ids = [s["id"] for s in policy.get("support", [])]
    for sid in support_ids:
        if "sys:" + sid not in g.nodes:
            g.problems.append(f"policy.json support 의 제도 {sid} 가 그래프에 없다")
    if not support_ids:
        g.problems.append("policy.json support 가 비었다 — 2026-12-04에 더한 6제도를 읽지 못했다")
    seen = set()
    for e in g.edges:
        a, rel, b = e["from"], e["rel"], e["to"]
        if a not in g.nodes:
            g.problems.append(f"엣지 출발 노드가 없다: {a}")
        if b not in g.nodes:
            g.problems.append(f"엣지 도착 노드가 없다: {b}")
        if a == b:
            g.problems.append(f"자기 자신을 가리키는 엣지: {a}")
        key = (a, rel, b, e.get("art"))
        if key in seen:
            g.problems.append(f"같은 엣지가 두 번: {a} {rel} {b} {e.get('art', '')}")
        seen.add(key)
        if rel not in ("REQUIRES", "EXCLUDES", "EXCEPTION", "CONNECTS_TO", "GOVERNED_BY"):
            g.problems.append(f"모르는 관계: {rel}")
        src = e["src"].split("#")[0]
        if not os.path.exists(os.path.join(ROOT, src)):
            g.problems.append(f"근거 파일이 없다: {e['src']}")
        art = e.get("art")
        if art and b.startswith("law:"):
            arts = g.nodes[b].get("articles", [])
            if art not in arts:
                g.problems.append(f"{b} 에 조문 {art} 가 없다")
    for nid, n in g.nodes.items():
        if n.get("src") and not os.path.exists(os.path.join(ROOT, n["src"].split("#")[0])):
            g.problems.append(f"노드 근거 파일이 없다: {nid} {n['src']}")
    # 제도·요건·예외가 하나도 관계를 갖지 않으면 그 노드는 답에 쓸모가 없다 — 석터·이론은 지면이 있어 예외.
    touched = set()
    for e in g.edges:
        touched.add(e["from"])
        touched.add(e["to"])
    for nid, n in g.nodes.items():
        if n["type"] in ("system", "condition", "exception") and nid not in touched:
            g.problems.append(f"관계가 하나도 없는 노드: {nid}")

    nodes = [g.nodes[k] for k in sorted(g.nodes)]
    edges = sorted(g.edges, key=lambda e: (e["from"], e["rel"], e["to"]))
    by_type, by_rel = {}, {}
    for n in nodes:
        by_type[n["type"]] = by_type.get(n["type"], 0) + 1
    for e in edges:
        by_rel[e["rel"]] = by_rel.get(e["rel"], 0) + 1
    linked = set()
    for e in edges:
        for side in (e["from"], e["to"]):
            if side.startswith("sector:"):
                linked.add(side)
    sectors_all = [n["id"] for n in nodes if n["type"] == "sector"]
    numbered = [n for n in nodes if n["type"] == "sector" and n["id"].split(":")[1] not in ("preset", "flow")]
    doc = {
        "v": 1,
        "built": datetime.datetime.now(KST).strftime("%Y-%m-%dT%H:%M:%S+09:00"),
        "generator": "assistant/scripts/build_graph.py",
        "schema": {
            "nodes": "id · type(sector|system|condition|exception|law|theory|cert) · label · short? · sector? · url? · articles? · aliases? · note? · src",
            "edges": "from · rel(REQUIRES|EXCLUDES|EXCEPTION|CONNECTS_TO|GOVERNED_BY) · to · why · src · state?(policy matrix의 no|adjust|check|na) · art?",
        },
        "notice": RIGHTS,
        "stats": {
            "nodes": len(nodes), "edges": len(edges), "by_type": by_type, "by_rel": by_rel,
            "sheets": len(sectors_all), "sectors": len(numbered), "sectors_linked": len(linked),
            "unlinked_sectors": sorted(s.replace("sector:", "") for s in sectors_all if s not in linked),
            "sources": sorted({e["src"].split("#")[0] for e in edges}),
            "flow_pairs": flow_pairs,
        },
        "nodes": nodes,
        "edges": edges,
    }
    return doc, g.problems


def dump(doc):
    """한 줄에 노드 하나·엣지 하나 — git diff 가 읽힌다."""
    head = {k: doc[k] for k in ("v", "built", "generator", "schema", "notice", "stats")}
    out = ["{"]
    for k in ("v", "built", "generator", "schema", "notice", "stats"):
        out.append(f'"{k}":' + json.dumps(head[k], ensure_ascii=False, sort_keys=False) + ",")
    out.append('"nodes":[')
    out.append(",\n".join(json.dumps(n, ensure_ascii=False) for n in doc["nodes"]))
    out.append('],"edges":[')
    out.append(",\n".join(json.dumps(e, ensure_ascii=False) for e in doc["edges"]))
    out.append("]}")
    return "\n".join(out) + "\n"


def strip_built(doc):
    d = dict(doc)
    d.pop("built", None)
    return d


def main():
    ap = argparse.ArgumentParser(description="자료실 제도·법령 지식 그래프 빌더")
    ap.add_argument("--write", action="store_true", help="assistant/data/graph.json 을 다시 쓴다")
    ap.add_argument("--check", action="store_true", help="저장본이 지금 원천과 같은지 본다")
    args = ap.parse_args()

    doc, problems = build()
    if problems:
        print("✗ 무결성 문제:", len(problems))
        for p in problems[:40]:
            print("  -", p)
        return 1

    text = dump(doc)
    st = doc["stats"]
    print(f"· 노드 {st['nodes']} (유형별 {st['by_type']})")
    print(f"· 엣지 {st['edges']} (관계별 {st['by_rel']})")
    print(f"· 지면 {st['sheets']}개(섹터 {st['sectors']} + 프리셋·플로우) 중 {st['sectors_linked']}개가 제도·법령·이론·절차 노드와 이어짐")
    if st["unlinked_sectors"]:
        print("  이어지지 않은 섹터:", ", ".join(st["unlinked_sectors"]))

    if args.write:
        with open(OUT, "w", encoding="utf-8") as fh:
            fh.write(text)
        print(f"· 저장: {os.path.relpath(OUT, ROOT)} ({len(text.encode('utf-8'))} bytes)")
        return 0

    if args.check:
        try:
            with open(OUT, "r", encoding="utf-8") as fh:
                saved = json.load(fh)
        except OSError:
            print("✗ 저장본이 없다 — --write 로 만든다")
            return 1
        if strip_built(saved) != strip_built(doc):
            a = json.dumps(strip_built(saved), ensure_ascii=False, sort_keys=True)
            b = json.dumps(strip_built(doc), ensure_ascii=False, sort_keys=True)
            import difflib
            diff = list(difflib.unified_diff(a.split(","), b.split(","), "저장본", "원천", lineterm="", n=1))
            print("✗ 저장본이 원천과 다르다 — 원천을 고쳤다면 --write 로 다시 만든다")
            for line in diff[:24]:
                print("  ", line[:200])
            return 1
        print("✓ 저장본이 원천과 같다")
    return 0


if __name__ == "__main__":
    sys.exit(main())
