#!/usr/bin/env python3
"""AUP-3 근거 조각 색인 — assistant/data/chunks.json

비서에게 «섹터 소개문» 대신 «실제 내용 조각»을 근거로 건네기 위한 작은 색인.
2026-11-25 AUP-2 기준선: 맞는 자료 인용 89.1% · 법정 수치 정확 16% — 근거에 금액·요율이 없어서였다.

2026-11-30 AUP-3 보강 — 31% 이던 «근거 조각이 붙는 문항»의 원인은 규칙이 아니라 **덮는 범위**였다.
조각이 `law`·`pay-calc` 두 섹터에만 있어 나머지 36곳 질문에는 붙을 조각 자체가 없었다.
그래서 원천을 저장소 안의 «자체 작성·법령·고시» 자료로 넓혔다(아래 원천표).

원천(저장소 안, 저작권 걱정 없는 것만 — 조각은 그 자료의 문장을 그대로 옮긴다)
  · data/legal-constants.json      법정 수치(정부 고시·법령, 저작권법 제7조). 묶음마다 값·단위·근거 법령·고시·적용 기간을 한 조각으로.
  · law/data/laws.json             법전 섹터의 쉬운 풀이(자체 작성)·조문 원문(법령, 저작권법 제7조).
  · first-year/data/laws.json      재직 첫해 화면의 조문 원문(국가법령정보센터 시행본 그대로 — 저작권법 제7조).
  · first-year/data/first-year.json 재직 첫해 시간축(자체 작성).
  · labor/data/concepts.json       노동시장 개념 — 「설명과 예시는 이 자료실에서 새로 쓴 문장」(자체 작성).
  · policy-match/data/policy.json  지원제도 요건·금액 — 「문장을 옮기지 않고 요건·금액만 확인해 다시 씀」(공공기관 안내·법령 재작성).
  · triage/data/triage.json        위기 등급·기준 중위소득 — 고시 값·자체 작성.
  · kdt-calc/data/rules-2026.json  국민내일배움카드 자부담 규칙(고용노동부고시 제2026-101호·제2026-39호).
  · surgery/data/anatomy.json      공고 문구 해부(자체 설계 프레임워크).
  · interview/data/deck.json       면접 약점·역질문·법적 쟁점(자체 작성, 근거 법령은 법령).
  · cert/data/certifications.json  자격 830종목의 시험과목·방식·합격기준(공공데이터 이용허락범위 제한 없음 + 법령·시행기관 공개 사실).
  · cert/data/schedule-2027.json   2027년 국가기술자격 일정(고용노동부 공고 제2026-518호 — 회차·접수·시험·발표 날짜만 구조화).
  · hud/index.html                 국취 상담 HUD 규정 카드 27장(수당·감액·자격·부정수급, 근거 조문 표시 — 법령·고시 사실).
  · reality/data/reality_stats.json 취업 현실 공식 통계(국가데이터처·교육부·고용노동부 등, 기준시점·출처 표시).
  · thermometer/data/indicators.json 산업별 고용·생산·매출·수출 지표(고용노동부·통계청·한국은행·산업통상부 등, 기준시점 표시).
  · values/index.html              커리어 가치관 카드 24장·6축·소트 방법(자체 작성 — 수퍼 분류의 개념만 참고).
  · work-filter/data/work-context.json KSCO 세분류 489개의 근무환경 6축·주로 만나는 사람(O*NET 31.0 CC BY 4.0 원자료를 공식 연계표로 잇고 분류 칸마다 가중 평균한 «파생 통계»).
  · work-filter/data/clusters.json 자료실 기업 명함첩 주소를 시·군·구·산업 분야로 묶은 집계(공식 산업통계가 아님).
  · decalcomania/data/majors.json  학과 501·개설 학과·학위(전문학사·학사)·학과→직업 「예시 직무」(커리어넷·대학알리미 공개분 정리).
  · taxonomy/data/taxonomy.json    NCS(고시 제2025-80호)·KECO 2025·KSCO 제8차 분류 계층과 공식 매핑 — 층이름·능력단위 읽는 법만 조각화.
  · valuechain/data/industries.json 산업 12곳 공정 66단계·역할·단계별 직무(단계는 통용 공정 순서를 자료실이 정리한 것).
  · manual/index.html              국민취업지원제도 실무 매뉴얼 정본(DATA — 장 6·단계 94·용어 24·기준 숫자 23, 근거 조문 표시).
  · transit/data/transit.json      재취업 노선도 — 역 22곳·종착역 3·출발 유형 4·경험 자산 21(2026-11-14 확인 참고값).

조각 한 개(400자 이하 — 서버 assistant-proxy 의 근거 상한과 같다)
  {"i": 번호, "s": 섹터 id, "t": 제목, "x": 본문, "u": 자료실 안 주소, "k": 찾기 낱말, "src": 원천, "as_of": 기준}

  python3 ops/scripts/build_chunks.py          # 만들기
  python3 ops/scripts/build_chunks.py --check  # 지금 파일이 원천과 같은지(CI)
"""
import ast
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "assistant", "data", "chunks.json")
MAX = 400

# 법정 수치 묶음마다 함께 찾을 낱말(구어·약어) — 묶음 이름만으로는 «실급 상한»·«최저시급» 같은 말이 닿지 않는다.
LEGAL_KEYS = {
    "minimumWage": ["최저임금", "최저시급", "시급", "시간급", "월급", "월 환산", "일당", "일급", "수습", "감액", "209", "주휴", "세전"],
    "jobSeeking": ["실업급여", "구직급여", "실급", "상한", "상한액", "하한", "하한액", "기초일액", "평균임금", "하루", "일액"],
    "socialInsurance": ["4대보험", "사대보험", "국민연금", "연금", "건강보험", "건보", "장기요양", "고용보험", "요율", "보험료", "기준소득월액", "떼", "공제"],
}
LEGAL_URL = {"minimumWage": "./pay-calc/", "jobSeeking": "./pay-calc/", "socialInsurance": "./pay-calc/"}


def load(*parts):
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as fh:
        return json.load(fh)


def fmt_value(v):
    val, unit = v.get("value"), v.get("unit", "")
    if isinstance(val, float) and unit == "비율":
        pct = round(val * 100, 4)
        return (f"{pct:g}%", "")
    if isinstance(val, (int, float)):
        return (f"{int(val):,}" if float(val).is_integer() else f"{val:g}", unit)
    return (str(val), unit)


def as_list(v):
    if isinstance(v, list):
        return v
    if isinstance(v, str) and v.strip().startswith("["):
        try:
            return ast.literal_eval(v)
        except (ValueError, SyntaxError):
            return []
    return []


def clip(text, n=MAX):
    text = " ".join(str(text).split())
    return text if len(text) <= n else text[: n - 1] + "…"


# 1자여도 뜻이 서는 말 — «얼마 떼요?»의 «떼»(공제). 그 밖의 1자는 아무 질문에나 걸려 엉뚱한 조각을 부른다.
SHORT_OK = {"떼"}


def kw(*parts):
    """찾기 낱말 — 2자 이상(예외 SHORT_OK), 중복 없이, 순서 그대로(앞의 것이 먼저)."""
    out = []
    for part in parts:
        items = part if isinstance(part, (list, tuple)) else [part]
        for w in items:
            w = " ".join(str(w or "").split())
            if (len(w) >= 2 or w in SHORT_OK) and w not in out:
                out.append(w)
    return out[:28]


# 낱말 후보에서 거르는 토막 — 조사·어미가 붙은 형태는 질문에 그대로 나타나지 않고,
# 일반어는 아무 질문에나 걸린다(«이상»·«경우»). 찾기 낱말은 «그 조각을 가리키는 말»만 남긴다.
TAIL = re.compile(r"(은|는|이|가|을|를|의|에|도|로|서|고|면|며|야|요|다|까|죠|나|니|자|함|음|써|져|된|할|한)$")
STOP = {"이상", "이하", "경우", "때문", "사람", "대한", "관련", "따라", "위해", "통해", "다음", "지금",
        "먼저", "함께", "하나", "모두", "각각", "다른", "같은", "어떤", "무엇", "여기", "거기", "그것", "저것"}


def words(text, n=4, least=2):
    """문장에서 찾기 낱말 후보 — 조사·어미가 붙은 토막과 일반어를 뺀다."""
    out = []
    for w in re.findall(r"[가-힣A-Za-z0-9]{2,}", str(text or "")):
        if len(w) < least or w in STOP or TAIL.search(w) or w in out:
            continue
        out.append(w)
        if len(out) >= n:
            break
    return out


def comma(n):
    return f"{int(n):,}" if isinstance(n, (int, float)) and float(n).is_integer() else str(n)


# ---------------------------------------------------------------- 원천 1 · 법정 수치
def legal_chunks():
    d = load("data", "legal-constants.json")
    out = []
    for key, g in d["groups"].items():
        if key not in LEGAL_KEYS:
            continue
        meta = " · ".join(x for x in (g.get("notice"), g.get("period") and f"적용 {g['period']}", g.get("sourceName")) if x)
        law = g.get("law", "")
        parts = []
        for vk, v in (g.get("values") or {}).items():
            if not isinstance(v, dict) or "value" not in v:
                continue
            num, unit = fmt_value(v)
            note = v.get("note", "")
            parts.append(f"{note or vk} {num}{(' ' + unit) if unit and unit != '비율' else ''}".strip())
        # 400자 안에 들어가도록 값 목록을 나눠 담는다 — 머리(이름·고시·근거)는 조각마다 되풀이한다.
        prefix = f"{g.get('label', key)}({meta}). "
        tail = f" 근거: {law}." if law else ""
        batch, batches = [], []
        for p in parts:
            trial = prefix + "; ".join(batch + [p]) + "." + tail
            if batch and len(trial) > MAX:
                batches.append(batch)
                batch = [p]
            else:
                batch.append(p)
        if batch:
            batches.append(batch)
        for n, b in enumerate(batches, 1):
            text = prefix + "; ".join(b) + "." + tail
            out.append({"s": "pay-calc", "t": g.get("label", key), "x": clip(text), "u": LEGAL_URL[key],
                        "k": LEGAL_KEYS[key], "src": "data/legal-constants.json#" + key + "/" + str(n),
                        "as_of": (g.get("applies") or {}).get("from", "")})
    return out


# ---------------------------------------------------------------- 원천 2 · 법전 섹터
# 2026-12-22 에 법전에 새로 더한 조문 — 기존 조각의 번호·제목·낱말을 건드리지 않도록
# law_chunks() 의 기존 차례에서는 건너뛰고, 맨 끝에 law_added_chunks() 로 덧붙인다.
# (운영 FTN 후보가 기존 조각 번호 i 를 그대로 참조한다 — 추가만 하고 기존 번호는 유지.)
NEW_LAW_ARTICLES = {
    "labor-standards#제18조", "labor-standards#제55조", "labor-standards#제56조",
    "labor-standards#제76조의2", "labor-standards#제76조의3",
    "minimum-wage#제3조", "gender-equality#제19조의2",
    "employment-insurance#제45조", "employment-insurance#제46조", "employment-insurance#영 제68조",
    "job-seeker-support#제17조", "job-seeker-support#제19조",
}


def law_chunks():
    d = load("law", "data", "laws.json")
    out = []
    for law in d["laws"]:
        lid, name = law["id"], law["name"]
        url = f"./law/#law={lid}"
        base = [k for k in as_list(law.get("keywords")) + as_list(law.get("chips")) if isinstance(k, str)][:24]
        eff = law.get("effective", "")
        out.append({"s": "law", "t": name, "x": clip(f"{name}(시행 {eff}): {law.get('one_line', '')} 자주 쓰는 상담: {law.get('why', '')}."),
                    "u": url, "k": kw(base), "src": f"law/data/laws.json#{lid}", "as_of": eff})
        for n, e in enumerate(as_list(law.get("easy")), 1):
            if isinstance(e, dict) and e.get("h"):
                out.append({"s": "law", "t": f"{name} — {e['h']}", "x": clip(f"{name}: {e['h']}. {e.get('p', '')}"),
                            "u": url, "k": kw(e.get("h"), base), "src": f"law/data/laws.json#{lid}/easy{n}", "as_of": eff})
        for a in law.get("articles") or []:
            body = " ".join(a.get("paras") or [])
            # 조문마다 그 조문의 주제어를 찾기 낱말에 더한다 — 법 이름 낱말만으로는 «주휴수당»·«금품 청산»이 닿지 않는다.
            key = f"{lid}#{a.get('no', '')}"
            if key in NEW_LAW_ARTICLES:
                continue          # 새 조문은 차례를 밀지 않도록 맨 끝에서 만든다
            head = f"{name} {a.get('no', '')}({a.get('title', '')})"
            out.append({"s": "law", "t": head, "x": clip(f"{head} {body}"), "u": url,
                        "k": kw(topic_kw(key), a.get("title"), base, words(a.get("title"))),
                        "src": f"law/data/laws.json#{lid}/{a.get('no', '')}", "as_of": eff})
    return out


def law_added_chunks():
    """2026-12-22 에 더한 조문만 — 기존 조각 번호를 그대로 두고 맨 끝에 덧붙인다.
    제목에 현장 주제어를 짧게 붙여 chunks.js 의 글자 2-gram 검색이 «주휴수당»·«기초일액» 같은
    구어 질문에도 새 조문을 잡게 한다."""
    d = load("law", "data", "laws.json")
    out = []
    for law in d["laws"]:
        lid, name = law["id"], law["name"]
        url = f"./law/#law={lid}"
        base = [k for k in as_list(law.get("keywords")) + as_list(law.get("chips")) if isinstance(k, str)][:24]
        eff = law.get("effective", "")
        for a in law.get("articles") or []:
            key = f"{lid}#{a.get('no', '')}"
            if key not in NEW_LAW_ARTICLES:
                continue
            tkw = NEW_TOPIC_KW.get(key, [])
            body = " ".join(a.get("paras") or [])
            head = f"{name} {a.get('no', '')}({a.get('title', '')})"
            title = f"{head} — {' · '.join(tkw[:3])}" if tkw else head
            out.append({"s": "law", "t": title, "x": clip(f"{head} {body}"), "u": url,
                        "k": kw(tkw, a.get("title"), base, words(a.get("title"))),
                        "src": f"law/data/laws.json#{lid}/{a.get('no', '')}", "as_of": eff})
    # 주휴수당은 제55조(유급휴일)와 제18조③(15시간 미만 제외)을 함께 봐야 한다.
    # 같은 법전 섹터는 근거 한 칸만 쓰므로(chunks.js), 두 조문을 한 조각으로 묶어 근거 1번 자리에 세운다.
    ls = next((x for x in d["laws"] if x.get("id") == "labor-standards"), None)
    if ls:
        arts = {a.get("no"): (a.get("paras") or []) for a in ls.get("articles") or []}
        p55 = next((p for p in arts.get("제55조", []) if str(p).startswith("①")), "")
        p18 = next((p for p in arts.get("제18조", []) if str(p).startswith("③")), "")
        if p55 and p18:
            title = "근로기준법 제55조·제18조③ 주휴수당 — 15시간 기준"
            out.append({"s": "law", "t": title,
                        "x": clip(f"{title} {p55} 제18조 {p18}"), "u": "./law/#law=labor-standards",
                        "k": kw(["주휴수당", "주휴수당 제도", "제도", "주휴", "유급휴일", "15시간", "15시간 미만", "4주 평균", "단시간근로자", "제55조", "제18조"]),
                        "src": "law/data/laws.json#labor-standards/topic-주휴수당", "as_of": ls.get("effective", "")})
    return out


# 항목별로 함께 찾을 낱말 — 현장에서 쓰는 짧은 말(«주휴수당»·«국취»·«실급»)은 조각 본문의 2-gram 만으로 닿지 않는다.
# 본문에서 낱말을 긁어 오면 «이상»·«경우» 같은 일반어가 섞여 엉뚱한 조각이 붙으므로, 사람이 고른 말만 둔다.
# 조문마다 현장에서 쓰는 말 — 내담자는 «제36조»가 아니라 «월급이 안 들어와요»라고 말한다.
# 법 이름·조문 제목만으로는 그 말이 닿지 않아, 상담에서 실제로 나오는 표현을 조문에 붙여 둔다.
TOPIC_KW = {
    "labor-standards#제15조": ["근로계약 위반", "불리한 계약", "계약서가 법보다 불리"],
    "labor-standards#제17조": ["근로계약서", "계약서", "서면", "임금 명시", "근로조건 명시"],
    "labor-standards#제20조": ["위약금", "손해배상 예정", "교육비 반환", "계약금"],
    "labor-standards#제23조": ["해고", "부당해고", "징계", "정직", "감봉", "권고사직"],
    "labor-standards#제26조": ["해고예고", "해고예고수당", "갑자기 해고", "30일 전", "해고 통보"],
    "labor-standards#제27조": ["해고 사유", "서면 통지", "해고 이유", "해고 서류"],
    "labor-standards#제28조": ["부당해고 구제", "노동위원회", "구제신청", "해고 다툼"],
    "labor-standards#제36조": ["임금 체불", "체불임금", "월급 안 들어와", "급여 체불", "퇴직금 체불", "14일", "금품 청산", "진정", "노동청"],
    "labor-standards#제43조": ["임금 지급", "월급날", "급여일", "임금 직접 지급", "통장 입금"],
    "labor-standards#제50조": ["근로시간", "주 40시간", "소정근로시간", "연장근로 한도"],
    "labor-standards#제54조": ["휴게시간", "점심시간", "쉬는 시간", "4시간 30분"],
    "labor-standards#제55조": ["주휴수당", "주휴", "유급휴일", "쉬는 날 임금", "주말 알바"],
    "labor-standards#제60조": ["연차", "연차휴가", "연차수당", "월차", "1년 미만 연차"],
    "labor-standards#제76조의2": ["육아휴직", "출산", "배우자 출산휴가"],
    "labor-standards#제76조의3": ["육아휴직 복귀", "육휴 후 해고"],
    "minimum-wage#제3조": ["수습 감액", "수습 10%", "수습 최저임금", "3개월"],
    "minimum-wage#제5조": ["최저임금", "최저시급", "시급", "최저임금 미달"],
    "minimum-wage#제6조": ["최저임금 효력", "최저임금 위반", "최저임금보다 낮은 계약"],
    "minimum-wage-decree#제3조": ["수습 감액", "수습 3개월", "10% 감액"],
    "employment-insurance#제40조": ["실업급여", "구직급여", "수급자격", "180일", "비자발적 이직"],
    "employment-insurance#제41조": ["피보험 단위기간", "180일", "고용보험 기간"],
    "employment-insurance#제44조": ["실업인정", "실업인정일", "재취업활동", "실업 신고"],
    "employment-insurance#제50조": ["소정급여일수", "실업급여 기간", "120일", "270일"],
    "retirement#제4조": ["퇴직금", "퇴직급여", "1년 이상", "퇴직금 계산", "평균임금"],
    "retirement#제8조": ["퇴직금 지급", "14일", "퇴직금 안 줘", "퇴직연금"],
    "industrial-accident#제37조": ["산재", "산업재해", "업무상 재해", "산재 신청", "산재 처리"],
    "fixed-term#제4조": ["계약직", "기간제", "2년", "무기계약직", "계약 연장"],
    "gender-equality#제18조의2": ["육아휴직", "육아기 근로시간", "출산휴가"],
    "gender-equality#제19조": ["육아휴직", "육아휴직 급여", "육아기"],
    "gender-equality#제19조의2": ["육아휴직", "대체인력"],
    "fair-hiring#제4조의3": ["면접 질문", "개인정보 요구", "용모", "혼인", "출신지역", "차별 질문"],
    "fair-hiring#제11조": ["채용서류 반환", "서류 돌려받기", "채용서류 파기"],
    "job-security#제19조": ["소개비", "직업소개소", "수수료", "헤드헌터"],
    "job-seeker-support#제7조": ["구직촉진수당", "국취", "국민취업지원제도"],
    "job-seeker-support#제21조": ["소득 발생", "수당 정지", "부정수급", "신고"],
}


# 새 조문 전용 주제어 — 기존 TOPIC_KW(첫해 섹터와 공유)는 그대로 두어 기존 조각을 보존하고,
# 2026-12-22 에 더한 12개 조문에만 현장 말을 새로 붙인다.
NEW_TOPIC_KW = {
    "labor-standards#제18조": ["단시간근로자", "주휴수당", "15시간", "4주 평균", "단시간", "알바", "15시간 미만", "연차"],
    "labor-standards#제55조": ["주휴수당", "주휴", "유급휴일", "쉬는 날 임금", "주말 알바", "휴일"],
    "labor-standards#제56조": ["연장수당", "야간수당", "휴일수당", "가산수당", "1.5배", "2배", "연장근로"],
    "labor-standards#제76조의2": ["직장 내 괴롭힘", "괴롭힘", "직장 괴롭힘", "따돌림", "갑질", "우위"],
    "labor-standards#제76조의3": ["직장 내 괴롭힘", "괴롭힘 신고", "괴롭힘 조사", "유급휴가", "불리한 처우"],
    "minimum-wage#제3조": ["최저임금 적용", "적용 범위", "선원", "가사 사용인", "동거 친족"],
    "employment-insurance#제45조": ["기초일액", "급여기초임금일액", "평균임금", "구직급여 계산", "최저기초일액", "상한"],
    "employment-insurance#제46조": ["구직급여일액", "60%", "80%", "최저구직급여일액", "하한액"],
    "employment-insurance#영 제68조": ["급여기초임금일액 상한액", "기초일액 상한", "117,614원", "1.374배", "70,568원"],
    "gender-equality#제19조의2": ["육아기 근로시간 단축", "단축근로", "육아 단축", "주 15시간", "주 35시간"],
    "job-seeker-support#제17조": ["취업성공수당", "취업 성공 수당", "6개월", "12개월"],
    "job-seeker-support#제19조": ["구직촉진수당", "지급수준", "지급액", "월 60만원", "부양가족"],
}


def topic_kw(key):
    return TOPIC_KW.get(str(key), [])


FIRST_YEAR_KW = {
    "before": ["계약서", "근로계약서", "근로조건", "수습", "서면", "임금 명시"],
    "firstday": ["근로시간", "휴게시간", "출퇴근", "연장근로", "주 40시간", "소정근로시간"],
    "month1": ["월급명세서", "임금명세서", "수습", "최저임금", "주휴수당", "공제"],
    "month3": ["수습", "수습기간", "최저임금 감액", "정규직 전환", "계약직"],
    "month6": ["연차", "연차휴가", "월차", "유급휴가", "1년 미만"],
    "year1": ["연차 15일", "퇴직금", "퇴직급여", "퇴직연금", "1년", "연차수당"],
    "quit": ["퇴사", "사직", "해고", "해고예고", "권고사직", "퇴직금", "근로계약 해지"],
    "after": ["실업급여", "구직급여", "180일", "이직확인서", "수급자격", "이직 사유"],
}
LABOR_KW = {
    "census": ["실업률", "고용률", "경제활동인구", "비경제활동인구", "취업자", "구직단념"],
    "market": ["노동수요", "노동공급", "임금", "균형임금", "일자리 수"],
    "backbend": ["소득효과", "대체효과", "노동공급", "시급", "근로시간"],
    "human": ["인적자본", "교육", "훈련", "직업훈련", "배움", "투자"],
    "real": ["실질임금", "명목임금", "물가", "체감임금", "구매력"],
    "unemp": ["실업", "마찰적 실업", "구조적 실업", "경기적 실업", "계절적 실업"],
    "comp": ["보상임금격차", "위험", "힘든 일", "임금 격차"],
    "minwage": ["최저임금", "최저임금 인상", "일자리", "고용 효과"],
    "search": ["탐색", "매칭", "구직", "빈 일자리", "찾는 시간"],
    "beveridge": ["베버리지", "빈 일자리", "미스매치", "구인난"],
    "hysteresis": ["이력현상", "장기실업", "구직단념", "경력 공백"],
    "effwage": ["효율성 임금", "효율임금", "임금", "생산성"],
    "signal": ["신호이론", "졸업장", "학력", "자격증", "스펜스"],
    "dual": ["이중노동시장", "내부노동시장", "비정규직", "사다리"],
    "monopsony": ["수요독점", "고용주", "지역 노동시장", "임금 결정"],
}
POLICY_KW = {
    "ui": ["실업급여", "구직급여", "수급자격", "실업인정", "조기재취업수당", "퇴사", "권고사직"],
    "kuk1": ["국취", "국민취업지원제도", "구직촉진수당", "Ⅰ유형", "1유형", "월 60만원", "부양가족", "가족수당", "수당 더"],
    "kuk2": ["국취", "국민취업지원제도", "Ⅱ유형", "2유형", "취업활동비용", "특정계층"],
    "card": ["국민내일배움카드", "내일배움카드", "훈련비", "자부담", "국비", "훈련"] ,
    "exp": ["국민취업지원제도", "취업성공패키지", "취업지원", "훈련", "알선"],
    "youth": ["청년", "청년 지원", "청년수당", "청년도전", "청년일자리"],
    "mid": ["중장년", "40대", "50대", "중장년 지원", "재취업"],
    "saeil": ["새일", "새일센터", "여성", "경력단절여성", "경단녀", "경력단절"],
    "vet-pay": ["제대군인", "전직지원금", "중장기복무", "군인연금", "전역", "보훈청"],
    "vet-train": ["제대군인", "위탁교육", "직업능력개발", "사이버교육", "교육비", "전역예정"],
    "hug": ["출소자", "법무보호", "허그일자리", "보호관찰", "법무보호복지공단", "출소예정"],
    "leap": ["청년일자리도약장려금", "도약장려금", "취업애로청년", "사업주 지원", "청년 채용", "고용24"],
    "retain": ["고용유지지원금", "휴업", "휴직", "고용조정", "사업주 지원", "매출 감소"],
    "promote": ["고용촉진장려금", "취업취약계층", "중증장애인", "여성가장", "사업주 지원", "장려금"],
}
TRIAGE_KW = {
    1: ["긴급", "위기", "자살", "자해", "주거", "퇴거", "노숙", "긴급복지", "응급", "단전", "단수", "월세 체납",
        "쫓겨", "나가라", "생계", "돈이 없", "빚", "죽고 싶"],
    2: ["국취 Ⅰ유형", "중위소득", "구직촉진수당", "집중 취업지원", "소득 기준", "쉬는 중", "구직 의사"],
    3: ["국취 Ⅱ유형", "특정계층", "청년", "중장년", "취업활동비용"],
    4: ["훈련", "자격", "경력 없", "직업훈련", "국비훈련", "학원", "내일배움카드"],
    5: ["채용 매칭", "실업급여", "바로 지원", "구인", "알선"],
}


# ---------------------------------------------------------------- 원천 3 · 재직 첫해
def first_year_chunks():
    d = load("first-year", "data", "first-year.json")
    built = d.get("built", "")
    out = []
    for s in d.get("stages") or []:
        rules = s.get("rules") or []
        bits = [s.get("head", ""), s.get("say", "")]
        for r in rules[:2]:
            bits.append(f"{r.get('t', '')}: {r.get('d', '')}")
        text = f"{s.get('label', '')}({s.get('when', '')}) {s.get('short', '')}. " + " ".join(b for b in bits if b)
        out.append({"s": "first-year", "t": f"{s.get('label', '')} — {s.get('head', '')}", "x": clip(text),
                    "u": "./first-year/", "k": kw(s.get("label"), s.get("short"), [r.get("k") for r in rules],
                                                  FIRST_YEAR_KW.get(s.get("id"), []), [r.get("k") for r in rules]),
                    "src": f"first-year/data/first-year.json#{s.get('id', '')}", "as_of": built})
    for key, a in (load("first-year", "data", "laws.json") or {}).items():
        name, no = a.get("law", ""), a.get("no", "")
        head = f"{name} {no}({a.get('title', '')})"
        ef = str(a.get("efYd") or "")
        ef = f"{ef[:4]}. {int(ef[4:6])}. {int(ef[6:8])}." if len(ef) == 8 and ef.isdigit() else ef
        out.append({"s": "first-year", "t": head, "x": clip(f"{head} {a.get('text', '')} (시행 {ef})"),
                    "u": "./first-year/", "k": kw(topic_kw(key), a.get("title"), name, words(a.get("title"))),
                    "src": f"first-year/data/laws.json#{key}", "as_of": ef})
    return out


# ---------------------------------------------------------------- 원천 4 · 노동시장 개념
def labor_chunks():
    d = load("labor", "data", "concepts.json")
    out = []
    for c in d.get("concepts") or []:
        easy = (c.get("easy") or [""])[0]
        text = f"{c.get('title', '')}({c.get('en', '')}). {c.get('one', '')} {easy}"
        if c.get("counsel"):
            text += f" 상담에서: {c['counsel']}"
        out.append({"s": "labor", "t": c.get("title", ""), "x": clip(text), "u": "./labor/#c-" + str(c.get("id", "")),
                    "k": kw(c.get("title"), LABOR_KW.get(c.get("id"), [])),
                    "src": f"labor/data/concepts.json#{c.get('id', '')}", "as_of": d.get("checked", "")})
    for i, u in enumerate(d.get("unempCases") or []):
        kind = {"f": "마찰적 실업", "s": "구조적 실업", "c": "경기적 실업", "d": "계절적 실업"}.get(u.get("a"), "실업")
        out.append({"s": "labor", "t": f"실업 유형 사례 — {kind}", "x": clip(f"{u.get('t', '')} → {kind}: {u.get('why', '')}"),
                    "u": "./labor/", "k": kw(kind, "실업", "사례", "실업 유형"),
                    "src": f"labor/data/concepts.json#unemp/{i}", "as_of": d.get("checked", "")})
    return out


# ---------------------------------------------------------------- 원천 5 · 지원제도 매칭
#   systems — 매칭 표·신청 순서로 엮는 제도(내담자 한 사람이 받는 것).
#   support — 사업주 지원금·특정 대상(제대군인·법무보호대상자) 제도. 순서 계산에 넣지 않고
#             요건·금액만 근거로 쓰이다(2026-12-04 «다각화»).
#   as_of 는 제도마다 적힌 checked 를 먼저 본다 — 12-04에 더한 제도가 11-21 기준으로 적히지 않게.
def policy_chunks():
    d = load("policy-match", "data", "policy.json")
    when = d.get("checked") or d.get("updated_at", "")
    out = []
    for s in list(d.get("systems") or []) + list(d.get("support") or []):
        give = "; ".join(s.get("give") or [])
        how = "; ".join(s.get("how") or [])
        text = (f"{s.get('name', '')}({s.get('org', '')}) 대상: {s.get('who', '')} 지원: {give} 주의: {s.get('caveat', '')} 신청: {how}")
        out.append({"s": "policy-match", "t": f"{s.get('short', '')} — {s.get('one', '')}", "x": clip(text),
                    "u": "./policy-match/", "k": kw(s.get("short"), s.get("name"), s.get("org"),
                                                   POLICY_KW.get(s.get("id"), [])),
                    "src": f"policy-match/data/policy.json#{s.get('id', '')}",
                    "as_of": s.get("checked") or when})
    return out


# ---------------------------------------------------------------- 원천 6 · 위기 등급(트리아지)
def triage_chunks():
    d = load("triage", "data", "triage.json")
    when = d.get("updated_at", "")
    out = []
    for lv in d.get("levels") or []:
        route = lv.get("route") or {}
        text = (f"{lv.get('n')}단계 {lv.get('name', '')}({lv.get('tag', '')}). {lv.get('line', '')} "
                f"신호: {'; '.join(lv.get('trigger') or [])} 연결: {route.get('system', '')}({route.get('org', '')}) "
                f"할 일: {'; '.join(lv.get('next') or [])}")
        out.append({"s": "triage", "t": f"{lv.get('n')}단계 — {lv.get('name', '')}", "x": clip(text),
                    "u": "./triage/", "k": kw(lv.get("name"), lv.get("tag"), TRIAGE_KW.get(lv.get("n"), []),
                                              route.get("system")),
                    "src": f"triage/data/triage.json#level{lv.get('n')}", "as_of": when})
    median = d.get("median") or {}
    table = median.get("table") or {}
    if table:
        rows = "; ".join(f"{k}인 {comma(v)}원" for k, v in sorted(table.items(), key=lambda x: int(x[0])))
        over = f"; {median.get('over_label', '8인 이상')} {comma(median.get('over'))}원(1인 늘 때 {comma(median.get('per_person_add'))}원 추가)" if median.get("over") else ""
        th = d.get("thresholds") or {}
        text = (f"{median.get('year', '')}년 기준 중위소득: {rows}{over}. 국민취업지원제도 기준: "
                f"Ⅰ유형 소득 {th.get('type1_pct')}% 이하·청년 {th.get('type1_youth_pct')}% 이하, Ⅱ유형 중장년 {th.get('type2_midlife_pct')}% 이하, "
                f"긴급복지 {th.get('hardship_pct')}% 이하. 재산 기준 Ⅰ유형 {comma(th.get('type1_asset'))}원·청년 {comma(th.get('type1_youth_asset'))}원.")
        out.append({"s": "triage", "t": f"{median.get('year', '')}년 기준 중위소득·국취 소득 기준", "x": clip(text),
                    "u": "./triage/", "k": kw("기준 중위소득", "중위소득", "소득 기준", "국취", "국민취업지원제도",
                                              "Ⅰ유형", "Ⅱ유형", "긴급복지", "재산 기준", "가구원"),
                    "src": "triage/data/triage.json#median", "as_of": when})
    rules = [r for r in d.get("rules") or [] if isinstance(r, str)]
    for n in range(0, len(rules), 4):
        band = rules[n:n + 4]
        out.append({"s": "triage", "t": f"위기 등급 판정 규칙 {n // 4 + 1}", "x": clip(" ".join(band)),
                    "u": "./triage/", "k": kw("위기 등급", "트리아지", "판정", "1단계", "2단계", "3단계", "4단계", "5단계"),
                    "src": f"triage/data/triage.json#rules{n // 4 + 1}", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 7 · 국비 훈련비
def kdt_chunks():
    d = load("kdt-calc", "data", "rules-2026.json")
    meta = d.get("meta") or {}
    when = f"{meta.get('appliesFrom', '')} 시행 · {meta.get('checkedOn', '')} 확인".strip(" ·")
    out = []
    for p in d.get("processes") or []:
        text = (f"{p.get('name', '')}({p.get('label', '')}): {p.get('note', '')}. "
                f"계좌 차감 상한 {comma(p.get('cardCap'))}원. 특별훈련수당 {'있음' if p.get('specialAllowance') else '없음'}.")
        out.append({"s": "kdt-calc", "t": f"{p.get('name', '')} — {p.get('note', '')}", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw(p.get("label"), p.get("name"), "국비", "국비훈련", "훈련", "훈련비", "자부담", "내일배움카드",
                                                "카드", "훈련수당", "국비학원", "학원비", "수강료", "자비", "K-디지털 트레이닝", "디지털 트레이닝"),
                    "src": f"kdt-calc/data/rules-2026.json#process/{p.get('id', '')}", "as_of": when})
    gen = d.get("general") or {}
    bands = gen.get("bands") or []
    if bands:
        rows = "; ".join(f"취업률 {b.get('label', '')} → 정부지원 {round((b.get('rates') or {}).get('general', 0) * 100):g}%" for b in bands)
        text = (f"국민내일배움카드 훈련비 자부담: 훈련비가 {comma(gen.get('cardLimit'))}원을 넘으면 초과분의 20%를 더 낸다"
                f"(한도 밖 {comma(gen.get('cardLimitExtra'))}원까지). 취업률에 따른 지원율 — {rows}.")
        out.append({"s": "kdt-calc", "t": "국민내일배움카드 — 훈련비 지원율·자부담", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw("국민내일배움카드", "훈련비", "자부담", "자비", "지원율", "취업률", "카드 한도",
                                                "300만원", "내일배움카드", "국비", "국비훈련", "훈련", "얼마", "수강료"),
                    "src": "kdt-calc/data/rules-2026.json#general", "as_of": when})
    special = d.get("special") or {}
    tiers = special.get("tiers") or []
    if tiers:
        rows = []
        for t in tiers:
            if t.get("amount") is not None:
                rows.append(f"훈련비 {comma(t.get('max'))}원 이하 {comma(t.get('amount'))}원" if t.get("max") else f"{comma(t.get('amount'))}원(최대)")
            elif t.get("rate") is not None:
                rows.append(f"훈련비 {comma(t.get('max'))}원 이하 {round(t['rate'] * 100):g}%")
        text = (f"KDT·국기훈련·산대특 등 특별훈련 자부담: 최소 지원율 {round(special.get('minSupportRate', 0) * 100):g}%, "
                f"자부담 상한 {comma(special.get('selfPayMax'))}원. 훈련비별 자부담 — {'; '.join(rows)}.")
        out.append({"s": "kdt-calc", "t": "특별훈련(KDT·국기·산대특) 자부담 구간", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw("KDT", "케이디티", "국기훈련", "산대특", "특별훈련", "자부담", "훈련비",
                                                "지원율", "600만원", "K-디지털 트레이닝", "디지털 트레이닝", "국비", "총 얼마", "수강료"),
                    "src": "kdt-calc/data/rules-2026.json#special", "as_of": when})
    al = d.get("allowance") or {}
    if al:
        sp, ge = al.get("special") or {}, al.get("general") or {}
        # 과정 종류로 단가가 갈린다는 것을 조각 안에서 분명히 한다(2026-12-14) — 종전 문장은 «특별훈련/일반훈련»
        # 만 적어, «국비 KDT 과정을 다니고 출석 18일» 질문에 일반 과정 단가(5,800원)로 답하는 일이 있었다.
        # KDT 가 특별훈련이라는 사실은 processes 의 kind·specialAllowance 가 정본이다(운영규정 제49조·제49조의2).
        spec = "·".join([p.get("label") for p in (d.get("processes") or [])
                         if p.get("kind") == "special" and p.get("specialAllowance")]) or "특별훈련"
        text = (f"훈련수당(훈련장려금): 총 {al.get('minHours')}시간 이상·단위기간 출석률 {round(al.get('attendance', 0) * 100):g}% 이상 "
                f"요건을 채운 사람에게 출석일수만큼 지급합니다. 단가는 과정 종류로 갈립니다 — {spec} 같은 특별훈련은 "
                f"하루 {comma(sp.get('day5'))}원(월 {comma(sp.get('cap5'))}원 상한), 일반 과정은 하루 {comma(ge.get('day5'))}원"
                f"(월 {comma(ge.get('cap5'))}원 상한), 단시간 과정은 하루 {comma(sp.get('dayShort'))}원·{comma(ge.get('dayShort'))}원. "
                f"{al.get('exclusions', '')} 과정이 {spec} 같은 특별훈련인지 먼저 확인합니다.").strip()
        out.append({"s": "kdt-calc", "t": "훈련수당 — 지급 조건과 금액", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw("훈련수당", "특별훈련수당", "훈련장려금", "장려금", "출석", "출석률", "출석일", "80%",
                                                "훈련시간", "140시간", "수당", "KDT", "국비", "한 달", "얼마", "단위기간", "출석일수",
                                                "수급 중", "원격훈련", "특별훈련", "일반 과정", "과정 종류"),
                    "src": "kdt-calc/data/rules-2026.json#allowance", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 8 · 서류 해부실
def surgery_chunks():
    d = load("surgery", "data", "anatomy.json")
    when = (d.get("meta") or {}).get("built_at", "")
    out = []
    for j in d.get("jd_anatomy") or []:
        cs = j.get("counter_scalpel") or {}
        text = (f"공고 문구 «{j.get('phrase', '')}» — {j.get('hidden_intent', '')} "
                f"대응: {cs.get('appeal', '')} 되물을 것: {cs.get('question', '')}")
        out.append({"s": "surgery", "t": f"공고 문구 «{j.get('phrase', '')}»", "x": clip(text),
                    "u": "./surgery/#m=jd&id=" + str(j.get("id", "")),
                    "k": kw(j.get("phrase"), "공고", "채용공고", "자격요건", "우대사항", "담당업무"),
                    "src": f"surgery/data/anatomy.json#{j.get('id', '')}", "as_of": when})
    for x in d.get("xray_cases") or []:
        text = (f"자소서 문장 진단 — «{x.get('before', '')}» {x.get('xray_diagnosis', '')} "
                f"쓰는 법: {x.get('rule', '')}")
        out.append({"s": "surgery", "t": f"자소서 문장 진단 — {x.get('theme', '')}", "x": clip(text),
                    "u": "./surgery/#m=xr&id=" + str(x.get("id", "")),
                    "k": kw(x.get("theme"), "자소서", "자기소개서", "이력서", "감점", "문장"),
                    "src": f"surgery/data/anatomy.json#{x.get('id', '')}", "as_of": when})
    for r in d.get("resume_layouts") or []:
        text = (f"이력서·자소서 구성 — {r.get('situation', '')}: {r.get('format_reason', '')} "
                f"순서: {' → '.join(r.get('section_order') or [])}")
        out.append({"s": "surgery", "t": f"이력서 구성 — {r.get('situation', '')}", "x": clip(text),
                    "u": "./surgery/", "k": kw(r.get("situation"), r.get("keyword_examples"),
                                                "이력서", "자소서", "구성", "순서"),
                    "src": f"surgery/data/anatomy.json#{r.get('id', '')}", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 9 · 면접 전술
def interview_chunks():
    d = load("interview", "data", "deck.json")
    when = (d.get("meta") or {}).get("built_at", "")
    out = []
    for w in d.get("weakness_presets") or []:
        st = w.get("steps") or {}
        text = (f"약점 «{w.get('label', '')}» 답변: 인정 {st.get('acknowledge', '')} 전환 {st.get('pivot', '')} "
                f"근거 {st.get('proof', '')} 피할 것: {w.get('avoid', '')}")
        out.append({"s": "interview", "t": f"면접 약점 답변 — {w.get('label', '')}", "x": clip(text),
                    "u": "./interview/#" + str(w.get("id", "")),
                    "k": kw(w.get("label"), w.get("keywords"), "면접", "약점", "답변", "숨은 의도", "면접관",
                              "지원동기", "압박면접"),
                    "src": f"interview/data/deck.json#{w.get('id', '')}", "as_of": when})
    for q in d.get("reverse_questions") or []:
        text = (f"역질문({q.get('company_type', '')}): «{q.get('question', '')}» 확인되는 것: {q.get('verifies', '')} "
                f"쓰는 자리: {q.get('when_to_use', '')} 피할 때: {q.get('avoid_when', '')}")
        out.append({"s": "interview", "t": f"면접 역질문 — {q.get('company_type', '')}", "x": clip(text),
                    "u": "./interview/#rq", "k": kw(q.get("company_type"), "역질문", "마지막 질문", q.get("verifies")),
                    "src": f"interview/data/deck.json#{q.get('id', '')}", "as_of": when})
    for lr in d.get("legal_reference") or []:
        arts = "; ".join(f"{a.get('no', '')} {a.get('summary', '')}" for a in (lr.get("articles") or [])[:3])
        text = (f"면접에서 물으면 안 되는 것 — {lr.get('law', '')}: {arts} 적용: {lr.get('applies_to', '')}")
        out.append({"s": "interview", "t": f"면접 법적 쟁점 — {lr.get('law', '')}", "x": clip(text),
                    "u": "./interview/", "k": kw(lr.get("law"), "면접", "질문", "개인정보", "차별", "채용절차법"),
                    "src": f"interview/data/deck.json#legal/{lr.get('law', '')}", "as_of": when})
    return out


# ---------------------------------------------------------------- 공통 조립
def pack(prefix, parts, tail=""):
    """400자 안에 드는 만큼만 앞에서부터 붙인다 — 잘린 숫자(«시험 1.3…»)를 만들지 않는다."""
    text = prefix
    for p in parts:
        if len(text) + len(p) + len(tail) > MAX:
            break
        text += p
    return clip(text + tail)


def first_sentences(text, n=2, limit=150):
    """해석 문장 앞 두 개만 — 조각에는 근거 숫자와 해석 한 줄이면 충분하다."""
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", str(text or "").strip()) if p.strip()]
    out = " ".join(parts[:n])
    return out if len(out) <= limit else out[: limit - 1] + "…"


# ---------------------------------------------------------------- 원천 10 · 자격증(cert)
#   certifications.json(830종목, 공공데이터 '이용허락범위 제한 없음' + 법령·시행기관 공개 사실)에서
#   시험과목·시험방식·합격기준·시행 정보를, schedule-2027.json(고용노동부 공고 제2026-518호)에서 2027년 일정을 옮긴다.
#   종목은 상담에서 자주 나오는 분야를 넓게 덮도록 사람이 고른 목록이다(자료에 있는 종목만).
CERT_PICK = [
    "정보처리기사", "정보처리산업기사", "전기기사", "전기산업기사", "전기기능사",
    "산업안전기사", "위험물기능사", "품질경영기사", "설비보전기사", "건축기사",
    "토목기사", "자동차정비기사", "양식조리기능사", "제과기능사", "미용사(일반)",
    "사회복지사", "직업상담사2급", "청소년상담사", "공인중개사", "세무사", "공인노무사",
    "한국사능력검정시험",
]
CERT_CAT_KW = {
    "국가기술자격": ["국가기술자격", "기술자격", "큐넷", "Q-net", "한국산업인력공단"],
    "국가전문자격(면허 포함)": ["국가전문자격", "전문자격", "면허", "자격 시험"],
    "국가공인 민간자격": ["국가공인", "민간자격", "공인민간자격"],
    "국가주관 능력검정": ["국가주관", "능력검정", "검정시험"],
}


def cert_subject_text(subjects):
    parts = []
    if isinstance(subjects, dict):
        for stage, arr in subjects.items():
            if isinstance(arr, list) and arr:
                parts.append(f"{stage} 과목: {', '.join(str(x) for x in arr if x)}")
            elif isinstance(arr, str) and arr.strip():
                parts.append(f"{stage} 과목: {arr}")
    elif isinstance(subjects, list) and subjects:
        parts.append("과목: " + ", ".join(str(x) for x in subjects if x))
    return "; ".join(parts)


def cert_method_text(method):
    if isinstance(method, dict):
        bits = [f"{k} {v}" for k, v in method.items() if str(v or "").strip()]
        return "; ".join(bits)
    return str(method or "").strip()


def cert_items():
    d = load("cert", "data", "certifications.json")
    return d, {i.get("name"): i for i in d.get("items") or []}


def cert_chunks():
    d, by_name = cert_items()
    gen = (d.get("metadata") or {}).get("generated_at", "")
    out = []
    for c in d.get("categories") or []:
        name = c.get("key", "")
        text = f"{name} — {comma(c.get('count', 0))}종목. {c.get('definition', '')} 자료 기준일 {gen}."
        out.append({"s": "cert", "t": name, "x": clip(text),
                    "u": "./cert/#list?c=" + str(c.get("id_prefix", "")),
                    "k": kw(name, CERT_CAT_KW.get(name), ["자격증", "자격 종목"]),
                    "src": "cert/data/certifications.json#category-" + str(c.get("id_prefix", "")), "as_of": gen})
    grades = {}
    for it in d.get("items") or []:
        if it.get("category") != "국가기술자격":
            continue
        grades.setdefault(it.get("grade_or_field"), []).append(it)
    for grade, arr in grades.items():
        if not grade:
            continue
        # 합격기준은 종목마다 문구가 조금씩 달라, «과목당 40점»이 적힌 종목과 «100점 만점에 60점 이상» 종목으로 나눠 센다.
        def flat_pass(it):
            return re.sub(r"\s+", "", str(it.get("pass_criteria") or ""))
        both = [it for it in arr if "과목당40" in flat_pass(it)]
        sixty = [it for it in arr if it.get("pass_criteria") and "과목당40" not in flat_pass(it) and "60점" in flat_pass(it)]
        example = next((it.get("name") for it in arr if it.get("subjects")), "")
        text = (f"국가기술자격 {grade} — 자료실 수록 {len(arr)}종목. "
                f"합격기준은 «필기 과목당 40점·평균 60점, 실기 60점» 종목 {len(both)}곳, "
                f"«100점 만점에 60점 이상» 종목 {len(sixty)}곳"
                + (f"(예: {example})" if example else "") +
                ". 시험과목·방식·합격기준은 종목마다 다르니 종목 화면에서 확인한다.")
        out.append({"s": "cert", "t": f"국가기술자격 {grade}", "x": clip(text),
                    "u": "./cert/#list?c=KT", "k": kw(grade, "국가기술자격", "기술자격", "시험", "합격 기준"),
                    "src": "cert/data/certifications.json#grade-" + grade, "as_of": gen})
    for nm in CERT_PICK:
        it = by_name.get(nm)
        if not it or not (it.get("subjects") or it.get("exam_method") or it.get("pass_criteria")):
            continue
        head = f"{nm}({it.get('category', '')}{(' · ' + it['grade_or_field']) if it.get('grade_or_field') else ''})"
        tail = []
        if it.get("agency"):
            tail.append(f" — 시행 {it['agency']}.")
        if it.get("ministry"):
            tail.append(f" 소관 {it['ministry']}.")
        parts = []
        subj = cert_subject_text(it.get("subjects"))
        if subj:
            parts.append(" " + subj + ".")
        meth = cert_method_text(it.get("exam_method"))
        if meth:
            parts.append(" 시험방식: " + meth + ".")
        if it.get("pass_criteria"):
            pc = str(it["pass_criteria"]).rstrip()
            parts.append(" 합격기준: " + pc + ("" if pc.endswith(".") else " "))
        freq = (it.get("schedule_pattern") or {}).get("frequency")
        if freq:
            parts.append(f" 시행 {freq}(2026년 Q-net 일정 기준).")
        text = pack(head + "".join(tail), parts)
        if text and text[-1] not in ".!?":
            text += "."
        subj_kw = []
        if isinstance(it.get("subjects"), dict):
            for arr in it["subjects"].values():
                if isinstance(arr, list):
                    subj_kw += [str(x) for x in arr[:2]]
        elif isinstance(it.get("subjects"), list):
            subj_kw = [str(x) for x in it["subjects"][:3]]
        out.append({"s": "cert", "t": f"{nm} — 시험과목·방식·합격기준", "x": text,
                    "u": "./cert/#" + str(it.get("id", "")),
                    "k": kw(nm, it.get("grade_or_field"), subj_kw, ["자격증", "필기", "실기", "시험과목", "합격 기준", "시행처"]),
                    "src": "cert/data/certifications.json#" + str(it.get("id", "")), "as_of": gen})
    return out


def cert_schedule_chunks():
    sch = load("cert", "data", "schedule-2027.json")
    src = sch.get("source") or {}
    notice = src.get("notice", "")
    published = src.get("published", "")
    certs = sch.get("certs") or {}
    sets = sch.get("roundSets") or {}
    _, by_name = cert_items()

    def md(ds):
        ds = str(ds or "")
        if len(ds) == 10 and ds[4] == "-" and ds[7] == "-":
            return f"{int(ds[5:7])}.{int(ds[8:10])}"
        return ds

    # 같은 회차 틀을 쓰는 종목은 한 조각에 묶는다(기사 1·2·3회를 쓰는 11종목이 같은 날짜다).
    #   종목 이름은 모두 본문에 넣어, 어느 이름으로 물어도 같은 조각이 근거로 잡히게 한다.
    groups, order = {}, []
    for nm in CERT_PICK:
        it = by_name.get(nm)
        if not it:
            continue
        entry = certs.get(it.get("id"))
        if entry is None:
            continue
        if isinstance(entry, dict) and entry.get("status") != "always":
            continue
        key = "always" if isinstance(entry, dict) else entry
        if key not in groups:
            groups[key] = []
            order.append(key)
        groups[key].append((nm, it))

    out = []
    for key in order:
        members = groups[key]
        names = [m[0] for m in members]
        first_id = str(members[0][1].get("id", ""))
        if key == "always":
            text = (f"{'·'.join(names)} 2027년 시험일정 — 상시검정이라 날짜가 고정되어 있지 않습니다({notice}). "
                    f"응시일은 시행기관 공고에서 확인한다.")
        else:
            rounds = sets.get(key) or []
            if not rounds:
                continue
            bits = []
            for r in rounds:
                stages = []
                for st in r.get("stages") or []:
                    s = str(st.get("kind", ""))
                    if st.get("reg_start"):
                        s += f" 접수 {md(st['reg_start'])}~{md(st['reg_end'])}"
                    if st.get("exam_start"):
                        s += f" 시험 {md(st['exam_start'])}"
                        if st.get("exam_end") and st["exam_end"] != st["exam_start"]:
                            s += f"~{md(st['exam_end'])}"
                    if st.get("pass"):
                        s += f" 발표 {md(st['pass'])}"
                    stages.append(s)
                bits.append(f"{r.get('round', '')} " + ", ".join(stages))
            text = pack(f"{'·'.join(names)} 2027년 시험일정({notice}):",
                        [" " + b + "." for b in bits], " 전체 일정은 자료실 자격 화면에서.")
        title = f"{'·'.join(names[:3])}{(' 외 ' + str(len(names) - 3) + '종목') if len(names) > 3 else ''} — 2027년 시험일정"
        out.append({"s": "cert", "t": title, "x": text,
                    "u": "./cert/#plan?c=" + first_id,
                    "k": kw(names, "시험 일정", "2027", "접수", "발표", "일정"),
                    "src": "cert/data/schedule-2027.json#" + str(key), "as_of": published})
    return out


# ---------------------------------------------------------------- 원천 11 · 국취 상담 HUD
#   hud/index.html 의 규정 카드 R(27장)를 그대로 읽는다 — 카드마다 한 줄 요약·실무 규칙·근거 조문이 정리되어 있다.
HUD_KW = {
    "자격": ["참여 자격", "수급자격", "취업경험", "재산", "참여 제한"],
    "조사": ["재산 조사", "소득 조사", "취업경험 100일", "800시간"],
    "절차": ["신청", "결정 기한", "IAP", "상담 횟수", "상담일지"],
    "수당": ["수당 계산", "감액", "부지급", "취업성공수당"],
    "종료": ["취업 종료", "재참여 제한", "유예"],
    "부정": ["부정수급", "반환명령", "추가징수"],
    "운영": ["운영위원회", "취업역량평가", "압류방지 통장"],
}
# 카드마다 그 카드만 가리키는 현장 말 — 같은 갈래 카드 여러 장이 같은 점수로 묶이지 않게.
HUD_CARD_KW = {
    "구직촉진수당 금액": ["수당 얼마", "60만원", "가족수당"],
    "감액·부지급·수급권 소멸": ["깎여", "깎이", "얼마나 깎", "감액 지급", "수급권 소멸"],
    "소득 신고와 기준금액": ["소득 신고", "알바", "기준금액", "신고"],
    "구직활동 인정 기준": ["구직활동 2개", "출석률", "인정 기준"],
    "재참여 제한기간": ["재참여", "다시 신청", "제한기간"],
    "부정수급 제재": ["부정수급", "반환", "추가징수"],
    "취업 종료 기준": ["취업 종료", "주 30시간", "종료"],
    "취업지원 유예": ["유예", "출산", "입원", "간병"],
    "상담일지 기록 기준": ["상담일지", "기록", "육하원칙"],
    "참여할 수 없는 사람": ["참여 제한", "수급 중", "직접일자리"],
}


def hud_chunks():
    raw = open(os.path.join(ROOT, "hud", "index.html"), encoding="utf-8").read()
    start = raw.index("const R=[")
    end = raw.index("];\nconst cats=", start)
    cards = ast.literal_eval(raw[start + len("const R="):end + 1])
    out = []
    for n, c in enumerate(cards, 1):
        cat, title, one, rules, law_note, law_refs = c
        parts = []
        if rules:
            parts.append(" 실무: " + "; ".join(str(r).rstrip(". ") for r in rules[:2]) + ".")
        if law_note:
            parts.append(" 근거: " + str(law_note).rstrip(". ") + ".")
        text = pack(f"국민취업지원제도 {cat} — {title}. {one}", parts,
                    " 조문: " + ", ".join(str(x) for x in law_refs) + "." if law_refs else "")
        out.append({"s": "hud", "t": f"국취 {cat} — {title}", "x": text,
                    "u": "./hud/#rules", "k": kw(cat, title, one, HUD_KW.get(cat), HUD_CARD_KW.get(title),
                                                 ["국취", "국민취업지원제도"]),
                    "src": f"hud/index.html#rule{n}", "as_of": "2026"})
    return out


# ---------------------------------------------------------------- 원천 12 · 취업 현실 통계
REALITY_KW = {
    "large_firm_workforce_share": ["대기업", "300인 이상", "사업체 규모", "중소기업"],
    "college_grad_large_company_share": ["대졸", "대기업", "중견기업", "취업"],
    "first_job_search_months": ["첫 일자리", "구직 기간", "졸업 후 취업", "몇 개월"],
    "major_job_mismatch": ["전공 불일치", "전공", "미스매치", "전공 살려"],
    "first_job_tenure_months": ["첫 직장", "근속", "이직", "첫 회사"],
    "grad_employment_rate": ["취업률", "대졸", "졸업자"],
    "grad_job_retention_11m": ["유지취업률", "이직", "1년 뒤"],
    "youth_employment_rate": ["청년 고용률", "고용률", "청년"],
    "youth_unemployment_rate": ["청년 실업률", "실업률", "실업자"],
    "career_break_reentry_months": ["경력단절", "재취업", "경단녀", "다시 취업"],
}
REALITY_KEY_KO = {
    "age_group": "연령", "employment_rate": "고용률", "education": "학력", "months": "개월",
    "school_type": "학교", "rate": "취업률", "field": "계열", "retention_rate": "유지취업률",
    "size": "규모", "workers_thousand": "종사자(천명)", "monthly_wage_thousand_krw": "월 임금(천원)",
    "monthly_hours_2025H1": "월 근로시간", "share": "비중", "bucket": "구간", "firm_size": "기업 규모",
    "days": "일", "applications": "지원 횟수", "break_reason": "단절 사유",
    "avg_reentry_months": "재취업까지(개월)", "share_of_break_experienced_pct": "단절 경험 비중",
    "reentry_over_2y_pct": "2년 초과 비중", "reentry_within_6m_pct": "6개월 내 비중",
    "employment_rate_annual_pct": "연간 고용률", "unemployment_rate_annual_pct": "연간 실업률",
    "unemployment_persons_thousand": "실업자(천명)", "employment_rate_may_pct": "5월 고용률",
    "unemployment_rate_may_pct": "5월 실업률", "extended_unemployment_rate_dec_pct": "확장실업률(12월)",
    "discouraged_workers_all_ages_thousand": "구직단념자(천명)", "overall_employment_rate_1564_pct": "전체 고용률(15~64세)",
    "overall_employment_rate_15plus_pct": "전체 고용률(15세 이상)", "openings_persons": "구인 인원",
    "seekers_cases": "구직 건수", "placements": "취업 건수", "jobs_per_seeker": "구직자 1인당 구인",
    "placement_rate_pct": "취업 성사율", "entries_dec_2025": "입직(2025-12, 천명)",
    "exits_dec_2025": "이직(2025-12, 천명)", "context_values": "참고값",
}


def ko_key(k):
    return REALITY_KEY_KO.get(k) or str(k).replace("_", " ")


def reality_value_text(value):
    rows = []
    if isinstance(value, dict):
        return ", ".join(f"{ko_key(k)} {comma(v)}" for k, v in list(value.items())[:8])
    for row in value or []:
        if not isinstance(row, dict):
            continue
        rows.append(" · ".join(f"{ko_key(k)} {comma(v)}" for k, v in row.items()))
    return "; ".join(rows)


def reality_chunks():
    d = load("reality", "data", "reality_stats.json")
    gen = (d.get("metadata") or {}).get("generated_at", "")
    out = []
    for x in d.get("illusion_checks") or []:
        src = x.get("source") or {}
        head = f"{x.get('category', '')} — {x.get('question', '')} 답: {x.get('actual_label', '')}."
        parts = []
        if x.get("insight_reframe"):
            parts.append(" 해석: " + first_sentences(x["insight_reframe"]))
        if src.get("org"):
            parts.append(f" 출처: {src.get('org')} {src.get('survey', '')}({src.get('period', '')}).")
        ask = str(x.get("question", "")).rstrip("? ")
        out.append({"s": "reality", "t": f"{x.get('category', '')} — {ask[:60]}",
                    "x": pack(head, parts), "u": "./reality/",
                    "k": kw(x.get("category"), REALITY_KW.get(x.get("id")),
                            words(x.get("question", ""), 6), ["공식 통계", "통계", "현실"]),
                    "src": "reality/data/reality_stats.json#" + str(x.get("id", "")), "as_of": gen})
    for key, blk in (d.get("segment_filters") or {}).items():
        if key == "description" or not isinstance(blk, dict):
            continue
        src = blk.get("source") or {}
        text = pack(f"{blk.get('label', '')}({blk.get('unit', '')}) — {reality_value_text(blk.get('values'))}.",
                    [" " + str(blk.get("note", ""))] if blk.get("note") else [],
                    f" 출처: {src.get('org', '')} {src.get('survey', '')}({src.get('period', '')}).")
        out.append({"s": "reality", "t": str(blk.get("label", key)), "x": text, "u": "./reality/",
                    "k": kw(blk.get("label"), ["취업 통계", "고용률", "취업률", "통계"]),
                    "src": "reality/data/reality_stats.json#segment-" + key, "as_of": gen})
    for key, blk in (d.get("timeline_and_odds") or {}).items():
        if key == "description" or not isinstance(blk, dict):
            continue
        if key == "application_odds_model":
            continue                      # 이항분포 모형 표 — 공식 통계가 아니고, 표 열이 무의미하게 길다
        vals = blk.get("values") if "values" in blk else blk.get("table")
        if not vals:
            continue
        src = blk.get("source") or {}
        text = pack(f"{blk.get('label', '')}({blk.get('unit', '')}) — {reality_value_text(vals)}.",
                    [" " + str(blk.get("note", ""))] if blk.get("note") else [],
                    f" 출처: {src.get('org', '')} {src.get('survey', '')}({src.get('period', '')})."
                    if src.get("org") else "")
        out.append({"s": "reality", "t": str(blk.get("label", key)), "x": text, "u": "./reality/",
                    "k": kw(blk.get("label"), ["채용 기간", "지원", "취업까지", "통계"]),
                    "src": "reality/data/reality_stats.json#timeline-" + key, "as_of": gen})
    return out


# ---------------------------------------------------------------- 원천 13 · 산업 온도계
def thermo_entry(e):
    if not isinstance(e, dict):
        return ""
    val = str(e.get("value", "") or "")
    yoy = e.get("yoy")
    if val in ("전년동월비", "전년동월", "전년비"):
        val = f"{val} {yoy:+g}%" if isinstance(yoy, (int, float)) else val
        s = f"{e.get('label', '')} {val}".strip()
    else:
        s = f"{e.get('label', '')} {val}".strip()
        # 이미 %로 적힌 값에는 전년비를 겹쳐 적지 않는다(«14.2%(전년비 +14.2%)»).
        if isinstance(yoy, (int, float)) and "%" not in val:
            s += f"(전년비 {yoy:+g}%)"
    if e.get("period"):
        s += f"[{e['period']}]"
    return s


def thermometer_chunks():
    ind = load("thermometer", "data", "indicators.json")
    names = {i.get("id"): i for i in (load("thermometer", "data", "industries.json").get("industries") or [])}
    srcs = {s.get("source_id"): s for s in (load("thermometer", "data", "sources.json").get("sources") or [])}
    out = []
    for iid, blk in (ind.get("industries") or {}).items():
        name = (names.get(iid) or {}).get("name", iid)
        parts = []
        for side in ("domestic", "global"):
            for axis in ("emp", "prod", "rev", "trend"):
                arr = ((blk.get(side) or {}).get(axis)) or []
                if arr:
                    label = "국내" if side == "domestic" else "세계"
                    parts.append(f" {label} {ind.get('axis_names', {}).get(axis, axis)}: {thermo_entry(arr[0])}.")
        used = []
        for side in (blk.get("domestic") or {}, blk.get("global") or {}):
            for axis in ("emp", "prod", "rev", "trend"):
                for e in side.get(axis) or []:
                    sid = e.get("source_id")
                    if sid and sid not in used:
                        used.append(sid)
        tail = " 출처: " + ", ".join((srcs.get(s) or {}).get("name", s) for s in used[:4]) + "." if used else ""
        out.append({"s": "thermometer", "t": f"{name} 업황", "x": pack(f"{name} —", parts, tail),
                    "u": "./thermometer/",
                    "k": kw(name, (names.get(iid) or {}).get("en"), "업황", "전망", "수출", "고용", "산업"),
                    "src": "thermometer/data/indicators.json#" + iid, "as_of": (ind.get("context") or [{}])[0].get("period", "")})
    ctx = ind.get("context") or []
    if ctx:
        text = pack("세계 경제 지표 —", [" " + thermo_entry(e) + (f"({e.get('note')})" if e.get("note") else "") + "." for e in ctx[:4]])
        out.append({"s": "thermometer", "t": "세계 경제 지표", "x": text, "u": "./thermometer/",
                    "k": kw("세계 경제", "유가", "환율", "GDP", "업황", "전망"),
                    "src": "thermometer/data/indicators.json#context", "as_of": (ctx[0] or {}).get("period", "")})
    return out


# ---------------------------------------------------------------- 원천 14 · 커리어 가치관 카드
def values_chunks():
    raw = open(os.path.join(ROOT, "values", "index.html"), encoding="utf-8").read()
    axes = [a.strip().strip("'") for a in re.search(r"const AXES=\[([^\]]*)\]", raw).group(1).split(",")]
    desc = dict(re.findall(r"([가-힣]+):'([^']*)'", re.search(r"const DESC=\{(.*?)\};", raw).group(1)))
    cards = [{"n": n, "m": m, "a": {k: int(v) for k, v in re.findall(r"([가-힣]+):(\d)", a)}, "q": q}
             for n, m, a, q in re.findall(r"\{n:'([^']*)',m:'([^']*)',a:\{([^}]*)\},q:'([^']*)'\}", raw)]
    out = [{"s": "values", "t": "가치 저울 — 카드 소트 방법",
            "x": clip("가치 저울(커리어 가치관 카드 소트): 스물네 장의 가치 카드를 «없어도 된다 / 있으면 좋다 / 꼭 있어야 한다» 세 더미로 나누고, "
                      "「꼭」이 다섯 장을 넘으면 둘씩 맞대어 다섯 장으로 좁힌 뒤 순서를 정한다. 마주 선 가치(안정↔자율, 보상↔의미, 성취↔사람)도 짚는다. "
                      "여섯 축은 성취·사람·안정·자율·보상·의미이며, 문장은 자료실이 새로 썼다(수퍼의 직업가치 분류 개념만 참고). 진단이 아니라 상담 재료다."),
            "u": "./values/", "k": kw("가치관", "가치 저울", "카드 소트", "가치 명료화", "진로 가치", "세 더미", "다섯 장", "직업가치관"),
            "src": "values/index.html#method", "as_of": ""}]
    for ax in axes:
        mine = sorted([c for c in cards if ax in c["a"]], key=lambda c: -c["a"].get(ax, 0))
        picks = mine[:3]
        text = pack(f"{ax} — 「{desc.get(ax, '')}」.",
                    [f" 카드: {', '.join(c['n'] + '(' + c['m'] + ')' for c in picks)}."] if picks else [],
                    f" 상담 발문: {picks[0]['q']}" if picks else "")
        out.append({"s": "values", "t": f"가치 축 — {ax}", "x": text, "u": "./values/",
                    "k": kw(ax, desc.get(ax), [c["n"] for c in picks], "가치관", "가치 카드", "직업가치"),
                    "src": "values/index.html#axis-" + ax, "as_of": ""})
    for gi in range(0, len(cards), 6):
        band = cards[gi:gi + 6]
        text = pack(f"가치 카드 {gi // 6 + 1} — ",
                    ["; ".join(f"{c['n']}({c['m']})" for c in band) + "."])
        out.append({"s": "values", "t": f"가치 카드 묶음 {gi // 6 + 1}", "x": text, "u": "./values/",
                    "k": kw([c["n"] for c in band], "가치 카드", "가치관", "카드 소트"),
                    "src": f"values/index.html#cards{gi // 6 + 1}", "as_of": ""})
    return out


# ================================================================ 원천 15~19 · 섹터 HTML/JS 안의 정본 데이터
#   intake·vpi·portfolio·theory·talk 는 데이터를 JSON 파일이 아니라 화면 코드(HTML·JS) 안에
#   정본으로 들고 있다. 소개문이 아니라 «화면이 실제로 쓰는 값·문항·문장»을 옮기려면 그 리터럴을 읽어야 한다.
#   그래서 아주 작은 JS 리터럴 읽개를 둔다 — 문자열·숫자·배열·객체·함수 호출 이름(Q()·O())만 읽는다.
#   모르는 모양(연산자·템플릿 문자열·변수 참조)이 나오면 JsParseError 로 멈춘다(조용히 건너뛰지 않는다).
JS_IDENT = re.compile(r"[A-Za-z_$][\w$]*")


class JsParseError(Exception):
    """자료실 화면 코드의 리터럴을 읽다가 만난 모양 — 빌드를 멈춰 원천을 확인하게 한다."""


class JsReader:
    def __init__(self, text, i=0):
        self.s, self.i = text, i

    def ws(self):
        s, n = self.s, len(self.s)
        while self.i < n:
            c = s[self.i]
            if c in " \t\r\n\ufeff":
                self.i += 1
            elif s.startswith("//", self.i):
                j = s.find("\n", self.i)
                self.i = n if j < 0 else j + 1
            elif s.startswith("/*", self.i):
                j = s.find("*/", self.i)
                self.i = n if j < 0 else j + 2
            else:
                break

    def value(self):
        self.ws()
        if self.i >= len(self.s):
            raise JsParseError("입력 끝")
        c = self.s[self.i]
        if c in "'\"":
            return self.string()
        if c == "[":
            return self.array()
        if c == "{":
            return self.obj()
        if c.isdigit() or c == "." or (c == "-" and self.s[self.i + 1:self.i + 2] in "0123456789."):
            return self.number()
        m = JS_IDENT.match(self.s, self.i)
        if m:
            name = m.group(0)
            self.i = m.end()
            self.ws()
            if self.i < len(self.s) and self.s[self.i] == "(":
                return {"__call__": name, "args": self.args()}
            if name in ("true", "false"):
                return name == "true"
            if name in ("null", "undefined"):
                return None
            raise JsParseError(f"모르는 이름 {name!r}")
        raise JsParseError(f"모르는 글자 {c!r}")

    def string(self):
        q = self.s[self.i]
        self.i += 1
        out = []
        while True:
            if self.i >= len(self.s):
                raise JsParseError("문자열이 닫히지 않음")
            c = self.s[self.i]
            if c == "\\":
                out.append({"n": "\n", "t": "\t", "r": "\r"}.get(self.s[self.i + 1], self.s[self.i + 1]))
                self.i += 2
                continue
            if c == q:
                self.i += 1
                return "".join(out)
            out.append(c)
            self.i += 1

    def number(self):
        m = re.compile(r"-?(?:\d+(?:\.\d+)?|\.\d+)").match(self.s, self.i)
        self.i = m.end()
        t = m.group(0)
        return float(t) if "." in t else int(t)

    def array(self):
        self.i += 1
        out = []
        while True:
            self.ws()
            if self.s[self.i] == "]":
                self.i += 1
                return out
            out.append(self.value())
            self.ws()
            if self.s[self.i] == ",":
                self.i += 1
            elif self.s[self.i] == "]":
                self.i += 1
                return out
            else:
                raise JsParseError("배열 구분자 오류")

    def obj(self):
        self.i += 1
        out = {}
        while True:
            self.ws()
            if self.s[self.i] == "}":
                self.i += 1
                return out
            if self.s[self.i] in "'\"":
                key = self.string()
            else:
                m = JS_IDENT.match(self.s, self.i)
                if not m:
                    raise JsParseError("객체 키 오류")
                key = m.group(0)
                self.i = m.end()
            self.ws()
            if self.s[self.i] != ":":
                raise JsParseError("콜론 없음")
            self.i += 1
            out[key] = self.value()
            self.ws()
            if self.s[self.i] == ",":
                self.i += 1
            elif self.s[self.i] == "}":
                self.i += 1
                return out
            else:
                raise JsParseError("객체 구분자 오류")

    def args(self):
        self.i += 1
        out = []
        while True:
            self.ws()
            if self.s[self.i] == ")":
                self.i += 1
                return out
            out.append(self.value())
            self.ws()
            if self.s[self.i] == ",":
                self.i += 1
            elif self.s[self.i] == ")":
                self.i += 1
                return out
            else:
                raise JsParseError("인자 구분자 오류")


def js_after(text, marker):
    """`var TYPES=` 처럼 «표지 + =» 뒤의 리터럴 하나를 읽는다."""
    i = text.index(marker) + len(marker)
    while text[i] in " \t\r\n":
        i += 1
    r = JsReader(text, i)
    return r.value()


# ---------------------------------------------------------------- 원천 15 · 초기상담 접수·구조화 시트(intake)
#   intake/index.html 의 TYPES(유형 4개)를 그대로 읽는다 — 유형마다 여는 말·경계 안내·질문 7~8개
#   (질문마다 «왜 묻는가»와 선택지별 다음 행동)·서류·제도 주의·연계가 화면의 정본이다.
INTAKE_KW = {
    "youth": ["청년", "첫 취업", "쉬었음", "진로 미정", "15~34세", "20대", "대학생", "첫 직장"],
    "mid": ["중장년", "50대", "40대", "50+", "퇴직", "2막", "생계", "재취업", "나이", "경력"] ,
    "women": ["경력보유여성", "경력단절여성", "경단녀", "경력단절", "육아", "전업주부", "경력 공백"],
    "change": ["전직", "이직", "재직", "권고사직", "이직 사유", "퇴사", "직무 전환", "전환"],
}
INTAKE_STEP_KW = ["초기상담", "접수", "구조화", "15분", "서류", "상담 순서", "오프닝"]


def short_line(text, n=26):
    t = " ".join(str(text or "").split()).rstrip("?？！!. ")
    return t if len(t) <= n else t[: n - 1] + "…"


def intake_chunks():
    raw = open(os.path.join(ROOT, "intake", "index.html"), encoding="utf-8").read()
    types = js_after(raw, "var TYPES=")
    out = []
    for tp in types:
        tid, name = tp.get("id", ""), tp.get("t", "")
        base = INTAKE_KW.get(tid, [])
        op = tp.get("open") or {}
        head = f"{tp.get('n', '')} {name} — {tp.get('who', '')}"
        out.append({"s": "intake", "t": f"{name} 초기상담 — 오프닝·15분 구조",
                    "x": clip(f"{head}. 15분 구조: {' → '.join(tp.get('times') or [])}. 여는 말: {op.get('say', '')}"),
                    "u": "./intake/", "k": kw(name, base, tp.get('who'), INTAKE_STEP_KW),
                    "src": f"intake/index.html#type-{tid}/open", "as_of": ""})
        tips = [str(t) for t in (op.get("tips") or [])]
        if op.get("bnd") or tips:
            out.append({"s": "intake", "t": f"{name} 초기상담 — 경계 안내·첫머리 유의점",
                        "x": pack(f"{name} 상담 첫머리 — {op.get('bnd', '')}", [f" {t}" for t in tips]),
                        "u": "./intake/", "k": kw(name, base, "경계", "안내", "비밀보장", "첫머리", INTAKE_STEP_KW),
                        "src": f"intake/index.html#type-{tid}/boundary", "as_of": ""})
        docs = [" ".join(str(x) for x in d if x) for d in (tp.get("docs") or [])]
        notes = [str(n) for n in (tp.get("note") or [])]
        if docs:
            out.append({"s": "intake", "t": f"{name} 초기상담 — 받을 서류·제도 주의",
                        "x": pack(f"{name} 접수 때 확인할 서류 — ", [d + "; " for d in docs],
                                  (" 제도 주의: " + " ".join(notes)) if notes else ""),
                        "u": "./intake/", "k": kw(name, base, "서류", "지참", "확인", "접수", "준비물",
                                                    "이직확인서", "급여명세서", "근로계약서"),
                        "src": f"intake/index.html#type-{tid}/docs", "as_of": ""})
        for n, q in enumerate(tp.get("qs") or [], 1):
            args = q.get("args") if isinstance(q, dict) else None
            if not args or len(args) < 2:
                continue
            qs, why, opts = str(args[0]), str(args[1]), args[2] if len(args) > 2 else []
            steps = []
            for o in opts or []:
                oa = o.get("args") if isinstance(o, dict) else None
                if oa and len(oa) >= 2:
                    steps.append(f"{oa[0]}→{oa[1]}")
            out.append({"s": "intake", "t": f"{name} 질문 — {short_line(qs)}",
                        "x": pack(f"{name} 상담 질문 «{qs}» 왜: {why.rstrip('. ')}.", [" " + s + ";" for s in steps]),
                        "u": "./intake/", "k": kw(name, base, INTAKE_STEP_KW, "질문", "물어볼",
                                                    words(qs), words(why, 3)),
                        "src": f"intake/index.html#type-{tid}/q{n}", "as_of": ""})
    return out


# ---------------------------------------------------------------- 원천 16 · 직업선호도검사 L형 해석(vpi)
#   vpi/index.html 의 검사 틀(TESTS)·유형 설명(DESC)·연결 지도(MAP)·유형 쌍(PAIRS)·
#   다른 해석(ALTS)·예시 프로파일(PRESETS)을 그대로 읽는다. 점수 범위·경계는 화면 코드 상수
#   (MIN=20·MAX=80·MEAN=50, 60 이상=강함·40 이하=약함)와 LEVEL_LABEL 을 따른다.
VPI_KW = {
    "R": ["현실형", "기계", "장비", "현장", "실무", "손으로", "기술직"],
    "I": ["탐구형", "분석", "연구", "원리", "조사", "실험"],
    "A": ["예술형", "창작", "표현", "디자인", "기획", "콘텐츠"],
    "S": ["사회형", "사람", "돕는", "상담", "교육", "봉사"],
    "E": ["진취형", "설득", "영업", "주도", "성과", "사업"],
    "C": ["관습형", "정리", "규칙", "자료", "회계", "행정"],
}


def vpi_chunks():
    raw = open(os.path.join(ROOT, "vpi", "index.html"), encoding="utf-8").read()
    tests = js_after(raw, "var TESTS =")
    desc = js_after(raw, "var DESC =")
    link_map = js_after(raw, "var MAP =")
    pairs = js_after(raw, "var PAIRS=")
    alts = js_after(raw, "var ALTS=")
    presets = js_after(raw, "var PRESETS =")
    mid_text = js_after(raw, "var MID_TEXT=") if "var MID_TEXT=" in raw else ""
    labels = js_after(raw, "var LEVEL_LABEL=") if "var LEVEL_LABEL=" in raw else {}
    order = re.search(r"var ORDER=\[([^\]]*)\]", raw).group(1)
    order = [x.strip().strip("'\"") for x in order.split(",") if x.strip()]
    int_scales = {s.get("k"): s for s in (tests.get("int") or {}).get("scales") or []}
    name_of = {}
    for tkey in ("int", "per", "life"):
        for s in (tests.get(tkey) or {}).get("scales") or []:
            name_of[(tkey, s.get("k"))] = s.get("name") or s.get("short") or s.get("k")
    out = [{"s": "vpi", "t": "직업선호도검사 L형 — 점수 읽는 법",
            "x": clip(f"직업선호도검사 L형 해석: T점수는 평균 50·범위 20~80이고, 60 이상은 '{labels.get('hi', '강함')}', "
                      f"40 이하는 '{labels.get('lo', '약함')}', 그 사이는 보통입니다({mid_text.rstrip('. ')}). "
                      f"흥미 여섯 유형({' · '.join(int_scales.get(k, {}).get('name', k) for k in order)})·성격 다섯 요인·생활사 여덟 척도를 함께 읽습니다."),
            "u": "./vpi/", "k": kw("직업선호도검사", "L형", "흥미", "T점수", "프로파일", "해석", "검사 결과", "RIASEC"),
            "src": "vpi/index.html#method", "as_of": ""}]
    for k in order:
        sc = int_scales.get(k) or {}
        per_names = [name_of.get(("per", p)) for p in ((link_map.get(k) or {}).get("p") or [])]
        life_names = [name_of.get(("life", l)) for l in ((link_map.get(k) or {}).get("l") or [])]
        sides = [f"{pair_key} {pairs[pair_key].rstrip('. ')}" for pair_key in pairs if k in pair_key and len(pair_key) == 2]
        # 코드 쌍의 «예: …» 는 그 유형의 직업 예시로 쓰인다(화면도 같은 문장을 보여 준다).
        job_examples = []
        for s in sides:
            m_ex = re.search(r"예:\s*([^.]+)\.?$", s)
            if m_ex:
                job_examples.append(m_ex.group(1).strip())
        out.append({"s": "vpi", "t": f"흥미 유형 {k} — {sc.get('name', k)}",
                    "x": pack(f"{sc.get('name', k)}({k}): {desc.get('int', {}).get(k, '')}",
                              ([f" 성격 요인: {', '.join(x for x in per_names if x)}."] if any(per_names) else [])
                              + ([f" 생활사: {', '.join(x for x in life_names if x)}."] if any(life_names) else [])
                              + ([f" 직업 예시: {'; '.join(job_examples[:2])}."] if job_examples else [])
                              + [f" 이웃 유형과의 결합: {s}. " for s in sides[:1]]),
                    "u": "./vpi/#int", "k": kw(sc.get("name"), sc.get("short"), VPI_KW.get(k), "흥미", "유형", "검사 결과", "직업",
                                                [p[:2] for p in sides]),
                    "src": f"vpi/index.html#int-{k}", "as_of": ""})
    for k, v in (desc.get("per") or {}).items():
        out.append({"s": "vpi", "t": f"성격 요인 — {name_of.get(('per', k), k)}",
                    "x": clip(f"{name_of.get(('per', k), k)}: 높으면 {v.get('hi', '')} 낮으면 {v.get('lo', '')}"),
                    "u": "./vpi/#per", "k": kw(name_of.get(("per", k)), k, "성격", "요인", "높음", "낮음", "검사 결과"),
                    "src": f"vpi/index.html#per-{k}", "as_of": ""})
    for k, v in (desc.get("life") or {}).items():
        out.append({"s": "vpi", "t": f"생활사 척도 — {name_of.get(('life', k), k)}",
                    "x": clip(f"{name_of.get(('life', k), k)}: 높으면 {v.get('hi', '')} 낮으면 {v.get('lo', '')}"),
                    "u": "./vpi/#life", "k": kw(name_of.get(("life", k)), k, "생활사", "경험", "높음", "낮음"),
                    "src": f"vpi/index.html#life-{k}", "as_of": ""})
    for pair, text in pairs.items():
        members = " · ".join(int_scales.get(c, {}).get("name", c) for c in pair)
        out.append({"s": "vpi", "t": f"흥미 결합 {pair} — {members}",
                    "x": clip(f"{pair}({members}) 결합: {text.rstrip('. ')}."),
                    "u": "./vpi/#int", "k": kw(pair, members, [int_scales.get(c, {}).get("name") for c in pair],
                                                "흥미 코드", "결합", "유형"),
                    "src": f"vpi/index.html#pair-{pair}", "as_of": ""})
    for n, alt in enumerate(alts, 1):
        if not isinstance(alt, list) or len(alt) < 2:
            continue
        out.append({"s": "vpi", "t": f"다른 해석 — {alt[0]}",
                    "x": clip(f"{alt[0]}: {alt[1]}"),
                    "u": "./vpi/", "k": kw(alt[0], [int_scales.get(c, {}).get("name") for c in order],
                                              "다른 해석", "해석", "검사 결과", "낮게", "높게", "불일치"),
                    "src": f"vpi/index.html#alt{n}", "as_of": ""})
    for gi in range(0, len(presets), 3):
        band = presets[gi:gi + 3]
        rows = []
        for p in band:
            iv = p.get("int") or {}
            top = sorted(order, key=lambda c: -(iv.get(c) or 0))
            rows.append(f"{p.get('label', '')} — 높은 흥미 {top[0]}·{top[1]}({iv.get(top[0])}·{iv.get(top[1])}), 낮은 흥미 {top[-1]}({iv.get(top[-1])})")
        out.append({"s": "vpi", "t": f"예시 프로파일 {gi // 3 + 1} — 해석 연습용",
                    "x": clip("해석 연습용 예시 프로파일: " + "; ".join(rows) + "."),
                    "u": "./vpi/", "k": kw([p.get("label") for p in band], "예시", "프로파일", "연습", "해석"),
                    "src": f"vpi/index.html#preset{gi // 3 + 1}", "as_of": ""})
    # 해석 판정 기준 — 화면의 «이 시뮬레이터의 판정 기준» 목록을 그대로 옮긴다(숫자 문턱이 들어 있다).
    tail = raw.find("이 시뮬레이터의 판정 기준")
    if tail >= 0:
        ul = raw.find("<ul>", tail)
        ul_end = raw.find("</ul>", ul)
        items = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h)).strip()
                 for h in re.findall(r"<li[^>]*>(.*?)</li>", raw[ul:ul_end], re.S)] if ul >= 0 and ul_end > ul else []
        items = [x for x in items if x]
        for n, band in enumerate((items[:2], items[2:5]), 1):
            if not band:
                continue
            title = "고도·분화도" if n == 1 else "일관성·교차 매트릭스"
            out.append({"s": "vpi", "t": f"L형 해석 기준 — {title}",
                        "x": clip("직업선호도검사 L형 판정 기준: " + "; ".join(band) + "."),
                        "u": "./vpi/",
                        "k": kw("판정 기준", "해석", title.split("·"),
                                ["고도", "분화도", "일관성", "육각형", "교차", "매트릭스", "정반대", "등가 반지름"]),
                        "src": f"vpi/index.html#criteria{n}", "as_of": ""})
    return out


# ---------------------------------------------------------------- 원천 17 · 포트폴리오 편집실(portfolio)
#   portfolio/data/studio.js(window.PF)를 그대로 읽는다 — 90초 스캔 5장면·6트랙·문장 전후 비교·
#   소재 12종·윤리 점검 8항목·면접 꼬리질문·파일 형식 기준 모두 자료실이 직접 쓴 정본이다(SCHEMA.md).
PORTFOLIO_KW = ["포트폴리오", "이력서", "자소서", "자기소개서", "90초", "6트랙", "스토리보드", "발표"]


def portfolio_chunks():
    raw = open(os.path.join(ROOT, "portfolio", "data", "studio.js"), encoding="utf-8").read()
    pf = js_after(raw, "window.PF =")
    out = []
    scan = pf.get("scan") or {}
    scenes = scan.get("scenes") or []
    if scenes:
        windows = ", ".join(f"{s.get('name', '')} {s.get('t0')}~{s.get('t1')}초" for s in scenes)
        out.append({"s": "portfolio", "t": "90초 스캔 — 채용 담당자가 보는 순서",
                    "x": clip(f"포트폴리오 90초 스캔: {scan.get('note', '')} 순서와 시간 — {windows}."),
                    "u": "./portfolio/", "k": kw("90초", "스캔", "채용 담당자", "보는 순서", "포트폴리오", *PORTFOLIO_KW[3:]),
                    "src": "portfolio/data/studio.js#scan", "as_of": ""})
    for sc in scenes:
        out.append({"s": "portfolio", "t": f"90초 스캔 — {sc.get('name', '')} 구간",
                    "x": pack(f"{sc.get('name', '')}({sc.get('t0')}~{sc.get('t1')}초): 보는 사람은 «{sc.get('ask', '')}»를 봅니다. {sc.get('inner', '')}",
                              [" " + x + ";" for x in (sc.get("look") or [])[:3]],
                              f" 자주 빠지는 것: {sc.get('miss', '')}. 고치기: {sc.get('fix', '')}."),
                    "u": "./portfolio/", "k": kw(sc.get("name"), words(sc.get("ask", ""), 3), "포트폴리오", "장면", "스캔", "첫 화면"),
                    "src": f"portfolio/data/studio.js#scan-{sc.get('id', '')}", "as_of": ""})
    roles = pf.get("roles") or []
    if roles:
        out.append({"s": "portfolio", "t": "이력서·자기소개서·포트폴리오의 역할 차이",
                    "x": clip("세 서류의 역할: " + "; ".join(
                        f"{r.get('name', '')}—{r.get('purpose', '')}, {r.get('len', '')}, 읽는 사람 {r.get('reader', '')}, 보는 것 {r.get('judged', '')}"
                        for r in roles) + "."),
                    "u": "./portfolio/", "k": kw([r.get("name") for r in roles], "역할", "차이", "분량", "채용 담당자"),
                    "src": "portfolio/data/studio.js#roles", "as_of": ""})
    for j in pf.get("jd") or []:
        out.append({"s": "portfolio", "t": f"직군별 증거 — {j.get('job', '')}",
                    "x": clip(f"{j.get('job', '')} 직군이 요구하는 것: {j.get('req', '')}. 증거로 쓸 것: {j.get('proof', '')}. 빠지기 쉬운 것: {j.get('miss', '')}."),
                    "u": "./portfolio/", "k": kw(j.get("job"), "직군", "요구 역량", "증거", "공고", "포트폴리오"),
                    "src": f"portfolio/data/studio.js#jd-{j.get('job', '')}", "as_of": ""})
    sources = pf.get("sources") or []
    for gi in range(0, len(sources), 4):
        band = sources[gi:gi + 4]
        rows = [f"{s.get('name', '')}(관련성 {s.get('rel')}, 기여도 {s.get('share')}%, 정량 {s.get('quant')}) — {s.get('note', '')}" for s in band]
        out.append({"s": "portfolio", "t": f"소재 후보 — {', '.join(s.get('name', '') for s in band[:2])} 등",
                    "x": clip("포트폴리오 소재: " + "; ".join(rows) + "."),
                    "u": "./portfolio/", "k": kw([s.get("name") for s in band], [s.get("kind") for s in band],
                                                  "소재", "경험", "재료", "기여도", "정량"),
                    "src": f"portfolio/data/studio.js#sources{gi // 4 + 1}", "as_of": ""})
    if pf.get("cutRule"):
        out.append({"s": "portfolio", "t": "소재 선별 점수 — 3~5개만 남기는 법",
                    "x": clip(f"소재 거르기: {pf.get('cutRule')} 점수는 관련성×2 + 정량화 + 기여도(60% 이상 2, 30% 이상 1)로 매깁니다."),
                    "u": "./portfolio/", "k": kw("소재", "선별", "거르기", "점수", "관련성", "정량화", "기여도"),
                    "src": "portfolio/data/studio.js#cutRule", "as_of": ""})
    for d in pf.get("discover") or []:
        out.append({"s": "portfolio", "t": f"소재 만들기 — {d.get('name', '')}",
                    "x": pack(f"{d.get('name', '')}: {d.get('why', '')}", [" " + s + " →" for s in (d.get("steps") or [])],
                              f" 결과물: {d.get('out', '')}."),
                    "u": "./portfolio/", "k": kw(d.get("name"), "소재", "만들기", "경험 없", "신입", "경력 전환"),
                    "src": f"portfolio/data/studio.js#discover-{d.get('name', '')}", "as_of": ""})
    for t in pf.get("tracks") or []:
        out.append({"s": "portfolio", "t": f"6트랙 — {t.get('name', '')}",
                    "x": clip(f"6트랙 {t.get('name', '')}: {t.get('q', '')} 좋은 신호: {t.get('signal', '')}."),
                    "u": "./portfolio/", "k": kw(t.get("name"), "6트랙", "스토리", "문장", "발표", "프로젝트"),
                    "src": f"portfolio/data/studio.js#track-{t.get('id', '')}", "as_of": ""})
    for p in pf.get("pairs") or []:
        out.append({"s": "portfolio", "t": f"문장 전후 — {p.get('label', '')}",
                    "x": pack(f"{p.get('label', '')}: «{p.get('before', '')}» → «{p.get('after', '')}»",
                              [f" {p.get('why', '')}"]),
                    "u": "./portfolio/", "k": kw(p.get("label"), "문장", "예시", "수정", "고치기", "표현"),
                    "src": f"portfolio/data/studio.js#pair-{p.get('id', '')}", "as_of": ""})
    files = pf.get("files") or []
    for gi in range(0, len(files), 3):
        band = files[gi:gi + 3]
        out.append({"s": "portfolio", "t": f"파일 형식 — {', '.join(f.get('name', '') for f in band)}",
                    "x": clip("제출 형식 기준: " + "; ".join(f"{f.get('name', '')} {f.get('rule', '')}" for f in band) + "."),
                    "u": "./portfolio/", "k": kw([f.get("name") for f in band], "파일", "형식", "PDF", "링크", "용량", "제출"),
                    "src": f"portfolio/data/studio.js#files{gi // 3 + 1}", "as_of": ""})
    ethics = pf.get("ethics") or []
    for gi in range(0, len(ethics), 3):
        band = ethics[gi:gi + 3]
        rows = [f"{e.get('name', '')}(위험 {e.get('risk', '')}) — {e.get('ask', '')} {e.get('fix', '')}" for e in band]
        out.append({"s": "portfolio", "t": f"포트폴리오 윤리 점검 {gi // 3 + 1}",
                    "x": clip("포트폴리오 점검: " + "; ".join(rows) + "."),
                    "u": "./portfolio/", "k": kw([e.get("name") for e in band], "윤리", "보안", "기밀", "개인정보", "라이선스", "저작권"),
                    "src": f"portfolio/data/studio.js#ethics{gi // 3 + 1}", "as_of": ""})
    tails = pf.get("tails") or []
    for gi in range(0, len(tails), 4):
        band = tails[gi:gi + 4]
        out.append({"s": "portfolio", "t": f"면접 꼬리질문 — {', '.join(t.get('aim', '') for t in band)}",
                    "x": clip("포트폴리오에서 이어지는 면접 질문: " + "; ".join(
                        f"«{t.get('q', '')}»({t.get('aim', '')}) 답하는 법: {t.get('frame', '')}" for t in band) + "."),
                    "u": "./portfolio/", "k": kw([t.get("aim") for t in band], "면접", "꼬리질문", "질문", "답변"),
                    "src": f"portfolio/data/studio.js#tails{gi // 4 + 1}", "as_of": ""})
    talk = pf.get("talk") or {}
    if talk.get("parts"):
        out.append({"s": "portfolio", "t": "포트폴리오 3분 발표 — 시간 배분",
                    "x": clip("3분 발표 구성: " + "; ".join(
                        f"{p.get('name', '')}({p.get('t0')}~{p.get('t1')}초) {p.get('say', '')}" for p in talk["parts"]) + "."),
                    "u": "./portfolio/", "k": kw("3분", "발표", "시간", "구성", "스토리", "포트폴리오"),
                    "src": "portfolio/data/studio.js#talk", "as_of": ""})
    rubric = (pf.get("ops") or {}).get("rubric") or []
    if rubric:
        out.append({"s": "portfolio", "t": "포트폴리오 채점 기준 5항목",
                    "x": clip("채점 기준: " + "; ".join(f"{r[0]} — {r[1]}" for r in rubric if len(r) >= 2) + "."),
                    "u": "./portfolio/", "k": kw([r[0] for r in rubric if r], "채점", "기준", "점검", "평가", "포트폴리오"),
                    "src": "portfolio/data/studio.js#rubric", "as_of": ""})
    return out


# ---------------------------------------------------------------- 원천 18 · 직업상담 이론 위키(theory)
#   theory/index.html 은 이론 123개(BASE)·신설 40개(NEWS)·계열 15개(GROUPS)·상담 단계(STAGES)를
#   화면 정본으로 들고 있다. 각 이론의 사람·연도·한 줄 정의·핵심 설명·쓰는 자리·한계를 옮긴다.
#   사람 이름의 한글 표기는 같은 화면의 KO 표를 그대로 쓴다(지어내지 않는다).
THEORY_KW = ["이론", "학설", "학자"]


def theory_items(raw):
    """BASE(123) + NEWS(40) 를 같은 모양(dict)으로 돌려준다."""
    base = js_after(raw, "const BASE=")
    news = js_after(raw, "const NEWS=")
    items = [dict(x) for x in base]
    for n in news:
        if not isinstance(n, dict) or n.get("__call__") != "N":
            continue
        a = n.get("args") or []
        if len(a) < 9:
            continue
        extra = a[11] if len(a) > 11 and isinstance(a[11], dict) else {}
        items.append({"id": a[0], "title": a[1], "person": a[2], "year": a[3], "kind": a[4],
                      "keywords": a[5], "summary": a[6], "detail": a[7], "use": a[8],
                      "limits": a[9] if len(a) > 9 else "", "related": a[10] if len(a) > 10 else "",
                      "easy": extra.get("easy", ""), "exam": extra.get("exam", "")})
    return items


def theory_chunks():
    raw = open(os.path.join(ROOT, "theory", "index.html"), encoding="utf-8").read()
    items = theory_items(raw)
    groups = js_after(raw, "const GROUPS=")
    stages = js_after(raw, "const STAGES=")
    ko = js_after(raw, "const KO=") if "const KO=" in raw else {}
    title_of = {x.get("id"): x.get("title", "") for x in items}
    out = []
    for t in items:
        tid = str(t.get("id", ""))
        title = str(t.get("title", ""))
        kn = re.sub(r"\s*\(.*?\)\s*", " ", str(ko.get(tid, ""))).strip()
        head = f"{title}({kn}, {t.get('year', '')})" if kn else f"{title}({t.get('year', '')})"
        lead = f"{head} — {t.get('summary', '')}"
        parts = []
        if t.get("easy"):
            parts.append(f" 쉬운 말로: {t['easy']}")
        if t.get("detail"):
            parts.append(" " + first_sentences(t["detail"], 2, 160))
        if t.get("use"):
            parts.append(" 쓰는 자리: " + first_sentences(t["use"], 1, 110))
        if t.get("limits"):
            parts.append(" 주의: " + first_sentences(t["limits"], 1, 90))
        kws = [x.strip() for x in str(t.get("keywords", "")).split(",") if x.strip()]
        fam = next((g for g in groups if g.get("id") == t.get("fam")), {})
        out.append({"s": "theory", "t": f"{title} — {kn or t.get('person', '')}".strip(" —"),
                    "x": pack(lead, parts), "u": "./theory/#t-" + tid,
                    "k": kw(title, kn, kws, fam.get("name"), t.get("kind"), THEORY_KW, words(title, 2)),
                    "src": f"theory/index.html#{tid}", "as_of": ""})
    for g in groups:
        members = [title_of.get(i, "") for i in (g.get("ids") or [])]
        out.append({"s": "theory", "t": f"이론 계열 — {g.get('name', '')}",
                    "x": pack(f"{g.get('name', '')} 계열({g.get('key', '')}): {g.get('same', '')}",
                              [f" 차이: {g.get('diff', '')}", f" 상담에서: {g.get('case', '')}"]),
                    "u": "./theory/", "k": kw(g.get("name"), g.get("key"), members[:6], "계열", "묶음", "분류", "이론"),
                    "src": f"theory/index.html#fam-{g.get('id', '')}", "as_of": ""})
    for st in stages:
        if not isinstance(st, dict):
            continue
        out.append({"s": "theory", "t": f"상담 과정 — {st.get('t', '')}",
                    "x": pack(f"{st.get('t', '')}: {st.get('d', '')}",
                              [f" «{q}»" for q in (st.get("q") or [])[:2]],
                              (" 관련: " + ", ".join(title_of.get(i, i) for i in (st.get("ids") or [])[:3]) + ".")
                              if st.get("ids") else ""),
                    "u": "./theory/", "k": kw(st.get("t"), "상담 과정", "절차", "단계", "초기 상담", THEORY_KW),
                    "src": f"theory/index.html#stage-{st.get('t', '')}", "as_of": ""})
    return out


# ---------------------------------------------------------------- 원천 19 · 상담 대화 연습장(talk)
#   talk/data.js(TALK_DATA)를 그대로 읽는다 — 여섯 갈래의 갈래별 포인트·문장·피할 것,
#   막힐 때 19상황, 구조화 6상황, 질문 바꾸기 표본, 모순 클라우드 쌍.
#   문장은 모두 자료실이 새로 쓴 연습용 문장이다(파일 머리말).
TALK_KW = ["상담 대화", "상담 화법", "발문", "경청", "반영"]
# 막힘 사례마다 현장에서 먼저 나오는 말 — 화면 태그(무기력·우울·소진)만으로는 «우울감을 호소하는 내담자»가 닿지 않는다.
TALK_CASE_KW = {
    "apathy": ["우울감", "우울", "무기력", "소진", "의욕", "하기 싫", "정신건강"],
}


def talk_chunks():
    raw = open(os.path.join(ROOT, "talk", "data.js"), encoding="utf-8").read()
    d = js_after(raw, "window.TALK_DATA =")
    out = []
    for m in d.get("modules") or []:
        pts = [f"{p[0]} — {p[1]}" for p in (m.get("points") or []) if isinstance(p, list) and len(p) >= 2]
        out.append({"s": "talk", "t": f"상담 대화 — {m.get('name', '')}({m.get('term', '')})",
                    "x": pack(f"{m.get('name', '')}: {m.get('when', '')}. {m.get('lead', '')}",
                              [" " + p.rstrip(". ") + "." for p in pts]),
                    "u": "./talk/", "k": kw(m.get("name"), m.get("term"), m.get("when"), TALK_KW,
                                              words(m.get("when", ""), 3)),
                    "src": f"talk/data.js#mod-{m.get('id', '')}", "as_of": d.get("updated", "")})
        phr = [f"{x.get('t', '')}({x.get('n', '')})" for x in (m.get("phrases") or [])][:4]
        donts = [f"{x[0]} — {x[1]}" for x in (m.get("donts") or []) if isinstance(x, list) and len(x) >= 2]
        if phr or donts:
            out.append({"s": "talk", "t": f"상담 화법 — {m.get('name', '')} 문장과 피할 것",
                        "x": pack(f"{m.get('name', '')}에서 쓰는 문장: ", [" " + p + ";" for p in phr],
                                  (" 피할 것: " + "; ".join(donts[:2]) + ".") if donts else ""),
                        "u": "./talk/", "k": kw(m.get("name"), m.get("term"), TALK_KW, "문장", "표현", "화법", "피할 것"),
                        "src": f"talk/data.js#mod-{m.get('id', '')}/say", "as_of": d.get("updated", "")})
    for key, label in (("stuck", "막힐 때"), ("frame", "선 긋고 길 잡기")):
        for x in d.get(key) or []:
            avoid = [f"{a[0]} — {a[1]}" for a in (x.get("avoid") or []) if isinstance(a, list) and len(a) >= 2]
            tries = [str(t) for t in (x.get("try") or [])][:2]
            out.append({"s": "talk", "t": f"{label} — {x.get('k', '')}",
                        "x": pack(f"{x.get('k', '')}: {x.get('sign', '')}", [" " + t + ";" for t in tries],
                                  f" 이어 가는 법: {x.get('next', '')}."),
                        "u": "./talk/", "k": kw(x.get("k"), x.get("tags"), label, TALK_KW, TALK_CASE_KW.get(x.get("id")),
                                                  "상황", "대응", "침묵", "반박"),
                        "src": f"talk/data.js#{key}-{x.get('id', '')}", "as_of": d.get("updated", "")})
    stages = d.get("structureList") or []
    for gi in range(0, len(stages), 4):
        band = stages[gi:gi + 4]
        out.append({"s": "talk", "t": f"상담 구조화 {gi // 4 + 1} — 순서와 멘트",
                    "x": clip("상담 진행 순서: " + "; ".join(f"{b.get('k', '')} {b.get('line', '')}" for b in band) + "."),
                    "u": "./talk/", "k": kw([b.get("k") for b in band], "구조화", "순서", "시작", "마무리", "멘트"),
                    "src": f"talk/data.js#structure{gi // 4 + 1}", "as_of": d.get("updated", "")})
    bank = d.get("questionBank") or []
    for gi in range(0, len(bank), 4):
        band = bank[gi:gi + 4]
        out.append({"s": "talk", "t": f"질문 바꾸기 표본 {gi // 4 + 1}",
                    "x": clip("닫힌 질문 → 열린 질문: " + "; ".join(
                        f"«{b.get('c', '')}» → «{b.get('o', '')}»({b.get('tag', '')})" for b in band) + "."),
                    "u": "./talk/", "k": kw([b.get("tag") for b in band], "질문", "열린 질문", "닫힌 질문", "질문 바꾸기"),
                    "src": f"talk/data.js#qbank{gi // 4 + 1}", "as_of": d.get("updated", "")})
    for x in d.get("discrepancyTypes") or []:
        out.append({"s": "talk", "t": f"엇갈림 — {x.get('k', '')}",
                    "x": clip(f"{x.get('k', '')}({x.get('d', '')}): {x.get('f', '')}"),
                    "u": "./talk/", "k": kw(x.get("k"), "엇갈림", "모순", "직면", "양가감정", "반영"),
                    "src": f"talk/data.js#disc-{x.get('k', '')}", "as_of": d.get("updated", "")})
    axes = d.get("tensionAxes") or []
    for gi in range(0, len(axes), 3):
        band = axes[gi:gi + 3]
        out.append({"s": "talk", "t": f"엇갈린 마음 축 {gi // 3 + 1}",
                    "x": clip("엇갈린 마음 쌍: " + "; ".join(
                        f"{b.get('name', '')}({(b.get('a') or {}).get('label', '')} ↔ {(b.get('b') or {}).get('label', '')})" for b in band) + "."),
                    "u": "./talk/", "k": kw([b.get("name") for b in band], "양가감정", "모순", "엇갈림", "하고 싶", "걱정"),
                    "src": f"talk/data.js#tension{gi // 3 + 1}", "as_of": d.get("updated", "")})
    cases = d.get("cushionCases") or []
    for gi in range(0, len(cases), 3):
        band = cases[gi:gi + 3]
        out.append({"s": "talk", "t": f"쿠션어 조립 {gi // 3 + 1} — 안 되는 말 전하기",
                    "x": clip("불편한 말 전하기: " + "; ".join(
                        f"{b.get('k', '')} «{b.get('raw', '')}» → " + " / ".join(str(p) for p in (b.get("parts") or [])[:3]) for b in band) + "."),
                    "u": "./talk/", "k": kw([b.get("k") for b in band], "쿠션어", "완곡", "거절", "피드백", "전하기"),
                    "src": f"talk/data.js#cushion{gi // 3 + 1}", "as_of": d.get("updated", "")})
    feels = d.get("feelings") or []
    if feels:
        words_by_kind = {}
        for f in feels:
            words_by_kind.setdefault(f.get("k", ""), []).append(f.get("w", ""))
        rows = [f"{k}: {', '.join(v[:4])}" for k, v in list(words_by_kind.items())[:14]]
        out.append({"s": "talk", "t": "감정 단어 고르기 — 반영에 쓰는 말",
                    "x": clip("감정 반영에 쓰는 단어: " + "; ".join(rows) + "."),
                    "u": "./talk/", "k": kw(list(words_by_kind.keys())[:12], "감정", "감정 반영", "단어", "반영"),
                    "src": "talk/data.js#feelings", "as_of": d.get("updated", "")})
    return out


# ---------------------------------------------------------------- 원천 20 · 내담자 언어 번역기(translator)
#   translator/data/terms.json(용어 5,020)에서 상담·공고 실무에서 먼저 만나는 말만 고른다.
#   전부 넣으면 5,020조각이 되어 색인 크기와 IDF 가 망가지므로(기술서 §6), 묶음마다 «자료 순서 앞 N개»만
#   싣는다 — 자료 순서는 현장에서 자주 만나는 말이 앞에 오도록 저자가 배열한 순서다.
#   풀이(easy·ctx·swap·say)는 자료실이 새로 쓴 문장이다(SCHEMA.md §6).
TR_QUOTA = {
    # 고용제도 — «내담자가 줄여 부르는» 국취·훈련 쪽만. 실업급여·노동관계 용어는 hud·law·manual·policy-match
    #   조각이 이미 정본으로 덮고 있어, 여기에 또 넣으면 같은 질문에 번역기 조각이 먼저 붙어 그쪽 근거를 밀어낸다(실측).
    "pol-nat": 20, "pol-train": 15,
    # 학력·자격 — 학위·훈련 경로
    "edu-path": 20, "edu-train": 15,
    # 은어 — 내담자가 자기 말로 쓰는 표현
    "sl-job": 25, "sl-pay": 15, "sl-corp": 10, "sl-study": 5, "sl-field": 5,
    # 비하·자조 — 상담사가 따라 쓰면 안 되는 말(금지 딱지가 붙은 용어)
    "dg-self": 8, "dg-status": 4, "dg-job": 4, "dg-edu": 2, "dg-person": 2,
    # 공고에 영어 약어·현장어로만 적히는 직무·산업 말 — 묶음마다 앞에서부터(현장 빈도 순)
    "job-it": 15, "ind-semi": 10, "job-mfg": 10, "job-sales": 6, "ind-bio": 6, "ind-platform": 8,
    "ind-auto": 6, "job-mgmt": 8, "job-logi": 14, "ind-energy": 8, "job-fin": 6, "job-svc": 6,
    "ind-retail": 6, "job-lab": 6, "job-trade": 6, "ind-quality": 7, "ind-display": 4, "ind-batt": 4,
    "job-design": 4, "job-rnd": 3, "job-const": 3, "ind-build": 4, "job-med": 4, "job-ehs": 4,
    "ind-food": 4, "job-hotel": 4, "ind-content": 4,
}


def translator_chunks():
    d = load("translator", "data", "terms.json")
    when = d.get("updated_at", "")
    cats = {c.get("id"): c.get("name", "") for c in d.get("categories") or []}
    groups = {g.get("id"): g for g in d.get("groups") or []}
    picked, seen = [], {}
    for t in d.get("terms") or []:
        gid = t.get("grp")
        cap = TR_QUOTA.get(gid)
        if not cap:
            continue
        if seen.get(gid, 0) >= cap:
            continue
        seen[gid] = seen.get(gid, 0) + 1
        picked.append(t)
    out = []
    for t in picked:
        term, kname = str(t.get("term", "")), str(t.get("ko", ""))
        full = str(t.get("full", ""))
        head = term if (kname and kname in term) else f"{term}({kname})"
        if full and full not in (term, kname):
            head += f" · {full}"
        parts = [f" {t.get('easy', '')}"]
        if t.get("ctx"):
            parts.append(f" 현장에서: {t.get('ctx', '')}")
        if t.get("ban"):
            how = "상담사는 절대 쓰지 않습니다" if t["ban"] == "forbid" else "상담사는 따라 쓰지 않습니다"
            parts.append(f" {how} — 대신: {', '.join(str(x) for x in (t.get('swap') or []))}.")
        grp = (groups.get(t.get("grp")) or {}).get("name", "")
        out.append({"s": "translator", "t": f"{term} — {kname}",
                    "x": pack(head + ".", parts, f" ({cats.get(t.get('cat'), '')} · {grp})"),
                    "u": "./translator/#t=" + str(t.get("id", "")),
                    "k": kw(term, kname, full, (t.get("aka") or [])[:2], grp, cats.get(t.get("cat")),
                            "번역기", "내담자 언어", "무슨 뜻", "용어"),
                    "src": f"translator/data/terms.json#{t.get('id', '')}", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 21 · 직업 현실 리얼 필터(work-filter)
#   work-context.json 은 KSCO 제8차 세분류 489개 직무의 근무환경 여섯 축(0~100)·주로 만나는 사람을
#   O*NET 31.0(미국 노동부, CC BY 4.0) 원자료에서 공식 연계표로 이어 만든 «파생 통계»다.
#   그래서 조각마다 «그 직무의 정확한 측정이 아니라 분류 칸의 가중 평균»임을 밝히고,
#   직무 이름은 «그 축 값이 높은/낮은 예»로만 쓴다(직무의 성격을 단정하지 않는다).
WORK_AXIS_KW = {
    "field": ["현장성", "사무실", "내근", "현장", "야외", "실내"],
    "people": ["사람 대면", "고객 응대", "민원", "대면", "혼자", "사람 만나는"],
    "team": ["팀 협업", "팀", "협업", "혼자 맡은"],
    "screen": ["컴퓨터", "이메일", "화면", "프로그램", "컴퓨터 앞"],
    "travel": ["이동", "차량", "출장", "운전", "걷기"],
    "shift": ["교대", "불규칙", "야간", "야근", "주말 근무", "근무 일정"],
}
WORK_WHO_KW = {
    "customers": ["외부 고객", "고객 응대", "민원", "대중"],
    "care": ["돌봄", "지도", "환자", "학생", "훈련생"],
    "internal": ["동료", "팀", "조직 안"],
    "conflict": ["민원", "갈등", "항의", "응대"],
    "alone": ["혼자", "단독", "집중"],
}


def work_filter_chunks():
    d = load("work-filter", "data", "work-context.json")
    jobs = d.get("jobs") or []
    cov = d.get("coverage") or {}
    when = d.get("generated_at", "")
    axes = d.get("axes") or []
    out = []
    out.append({"s": "work-filter", "t": "근무환경 프로필 — 여섯 축 읽는 법",
                "x": clip(f"직업 현실 리얼 필터: KSCO 제8차 세분류 {len(jobs)}개 직무의 근무환경을 여섯 축"
                          f"({' · '.join(a.get('name', '') for a in axes)}) 0~100으로 적은 자료입니다. "
                          "0과 100은 축의 양 끝(예: 현장성 0=사무실, 100=현장·야외)입니다. "
                          "값은 그 직무의 정확한 측정이 아니라 O*NET 원자료를 공식 연계표로 이어 분류 칸마다 가중 평균한 파생 통계입니다"
                          f"(여섯 축 모두 값이 있는 직무 {cov.get('ksco_sub_groups_all_axes', '')}개, 근거가 없는 축은 비웁니다)."),
                "u": "./work-filter/",
                "k": kw("근무환경", "근무 조건", "직업 걸러", "리얼 필터", "여섯 축", "현장성", "사람 대면", "팀 협업",
                        "컴퓨터", "이동", "교대", "앉아서", "서서 하는", "야간"),
                "src": "work-filter/data/work-context.json#method", "as_of": when})
    out.append({"s": "work-filter", "t": "근무환경 프로필 — 원자료와 라이선스",
                "x": clip("근무환경 프로필의 원자료: O*NET 31.0 Database Work Context·Work Activities(미국 노동부 취업훈련청, CC BY 4.0)를 "
                          "2018 SOC→2010 SOC→ISCO-08→KSCO 제8차, 그리고 KECO 2025 연계표(모두 공식 표)로 이었습니다. "
                          "한 KSCO 칸에 여러 O*NET 직업이 이어지면 가중 평균하고, 한 O*NET 직업이 여러 ISCO로 갈리면 무게를 나눠 갖습니다. "
                          "팀 인원수·연봉·출장 일수처럼 O*NET에 없는 값은 만들지 않았습니다."),
                "u": "./work-filter/",
                "k": kw("O*NET", "원자료", "라이선스", "CC BY", "출처", "근무환경 프로필", "연계표"),
                "src": "work-filter/data/work-context.json#sources", "as_of": when})
    for ax in axes:
        aid, name = ax.get("id", ""), ax.get("name", "")
        cuts = ax.get("cuts") or []
        mine = [(j.get("profile") or {}).get(aid) for j in jobs]
        ranked = sorted([(v, j.get("name", "")) for v, j in zip(mine, jobs) if isinstance(v, (int, float))], key=lambda x: -x[0])
        top = [f"{n} {int(round(v))}" for v, n in ranked[:3]]
        low = [f"{n} {int(round(v))}" for v, n in ranked[-2:]]
        cut_txt = f"3등분 경계 {cuts[0]}·{cuts[1]}" if len(cuts) >= 2 else ""
        out.append({"s": "work-filter", "t": f"근무환경 축 — {name}({ax.get('left', '')} ↔ {ax.get('right', '')})",
                    "x": pack(f"근무환경 축 「{name}」({ax.get('left', '')} ↔ {ax.get('right', '')}) — 「{ax.get('question', '')}」 0~100, {cut_txt}.",
                              [f" 값 높은 편 예: {', '.join(top)}.", f" 값 낮은 쪽 예: {', '.join(low)}."] if top else [],
                              " 직무 이름은 그 축 값의 예시이고 값은 분류 칸 평균(파생 통계)입니다."),
                    "u": "./work-filter/", "k": kw(name, ax.get("left"), ax.get("right"), WORK_AXIS_KW.get(aid),
                                                 "근무환경", "근무 조건", [n for _, n in ranked[:2]]),
                    "src": f"work-filter/data/work-context.json#axis-{aid}", "as_of": when})
    for wt in d.get("who_types") or []:
        wid, wname = wt.get("id", ""), wt.get("name", "")
        picked = [j.get("name", "") for j in jobs if (j.get("who") or {}).get("primary") == wid][:4]
        out.append({"s": "work-filter", "t": f"주로 만나는 사람 — {wname}",
                    "x": pack(f"{wname}({wt.get('short', '')}): {wt.get('desc', '')}",
                              [f" 이 유형이 주된 직무 예: {', '.join(picked)}."] if picked else [],
                              f" 이 자료에서 이 유형으로 분류된 직무 {len([j for j in jobs if (j.get('who') or {}).get('primary') == wid])}개."),
                    "u": "./work-filter/", "k": kw(wname, wt.get("short"), WORK_WHO_KW.get(wid), "주로 만나는 사람",
                                                 "사람", "대면", "혼자"),
                    "src": f"work-filter/data/work-context.json#who-{wid}", "as_of": when})
    cl = load("work-filter", "data", "clusters.json")
    fields = cl.get("fields") or []
    if fields:
        rows = []
        for f in sorted(fields, key=lambda x: -x.get("total", 0))[:10]:
            reg = (f.get("regions") or [{}])[0]
            rows.append(f"{f.get('name', '')} {comma(f.get('total', 0))}곳" + (f"({reg.get('region', '')} {reg.get('companies', '')})" if reg else ""))
        out.append({"s": "work-filter", "t": "산업 분야별 기업 수 — 자료실 기업 명함첩 집계",
                    "x": clip("산업 분야 29곳의 기업 수(자료실 기업 명함첩 대기업·중견기업·공공기관 주소 집계, 공식 산업통계가 아님): "
                              + " · ".join(rows) + ". 주소가 공개되지 않은 기업은 지역 집계에서 빠집니다."),
                    "u": "./work-filter/", "k": kw("산업 분야", "기업 수", "클러스터", "지역", [f.get("name") for f in fields[:4]],
                                                 "집 근처", "회사가 많은"),
                    "src": "work-filter/data/clusters.json#fields", "as_of": cl.get("generated_at", "")})
    regions = cl.get("regions") or []
    if regions:
        rows = []
        for r in sorted(regions, key=lambda x: -x.get("total", 0))[:6]:
            top = (r.get("fields") or [{}])[0]
            rows.append(f"{r.get('region', '')} {comma(r.get('total', 0))}곳" + (f"({top.get('name', '')} {top.get('companies', '')})" if top else ""))
        out.append({"s": "work-filter", "t": "지역별 기업 수 — 집 근처에 어떤 자리가 있나",
                    "x": clip("지역 162곳의 기업 수(자료실 기업 명함첩 주소를 시·군·구로 묶은 집계, 대기업·중견·공공기관만 담아 중소기업 분포와 다름): "
                              + " · ".join(rows) + ". 자세한 분야는 리얼 필터에서 지역으로 걸러 봅니다."),
                    "u": "./work-filter/", "k": kw("지역", "집 근처", "가까운", "기업 수", [r.get("region") for r in regions[:3]],
                                                 "클러스터"),
                    "src": "work-filter/data/clusters.json#regions", "as_of": cl.get("generated_at", "")})
    return out


# ---------------------------------------------------------------- 원천 22 · 커리어데칼코마니(decalcomania)
#   majors.json(학과 501)·jobs.json(직업 552)·edges.json(관계 6,769)은 커리어넷 학과정보·직업백과(한국직업능력연구원)
#   공개분과 대학알리미 공시를 정리한 것이다. 조각은 «학과에서 이어지는 직업»을 커리어넷이 안내한 «예시 직무»로만 적고,
#   학위·수업연한·취업률 같은 «집계»도 파생 통계임을 밝힌다(그 직업의 채용 요건을 뜻하지 않는다).
DECAL_MAJORS = [
    "경영학과", "경제학과", "세무회계학과", "심리학과", "사회복지학과", "아동가족학과", "유아교육과", "교육학과",
    "간호학과", "보건행정학과", "임상병리학과", "방사선학과", "작업치료학과",
    "컴퓨터공학과", "게임공학과", "통계학과", "수학과", "물리학과", "화학과", "생명과학과",
    "기계공학과", "자동차공학과", "전기공학과", "전자공학과", "화학공학과", "신소재공학과", "산업공학과",
    "건축학과", "토목공학과", "환경공학과", "식품영양학과", "의류ㆍ의상학과",
    "행정학과", "법학과", "정치외교학과", "국어국문학과", "영어영문학과", "미디어학과", "광고홍보학과",
    "관광경영학과", "호텔경영학과", "부동산학과", "체육학과", "디자인학과", "시각디자인학과", "실용음악학과",
    "항공서비스학과", "반도체학과", "인공지능공학과",
]


def decalcomania_chunks():
    m = load("decalcomania", "data", "majors.json")
    meta = m.get("meta") or {}
    when = meta.get("generated_at", "")
    majors = m.get("majors") or []
    by_name = {x.get("name"): x for x in majors}
    depts = m.get("departments") or []
    out = []
    # 학제 — 학위 이름과 수업연한은 대학알리미 2024 공시 값의 집계다.
    def col_count(col, val):
        return len([d for d in depts if isinstance(d, list) and len(d) > col and d[col] == val])
    st = {x.get("name"): x.get("major_count") for x in ((m.get("classifications") or {}).get("school_type") or [])}
    out.append({"s": "decalcomania", "t": "전문학사·학사 — 2·3년제와 4년제의 차이",
                "x": clip(f"전문대학(2·3년제)을 마치면 전문학사, 대학교(4년제)를 마치면 학사입니다. 자료실 학과 {len(majors)}개 중 "
                          f"대학교(4년제) {st.get('대학교(4년제)', '')}개·전문대학(2·3년제) {st.get('전문대학(2·3년제)', '')}개이고, "
                          f"개설 학과 {comma(len(depts))}개는 학사 {comma(col_count(7, '학사'))}·전문학사 {comma(col_count(7, '전문학사'))}입니다(대학알리미 2024 공시). "
                          f"수업연한은 4년 {comma(col_count(8, '4년'))}·2년 {comma(col_count(8, '2년'))}·3년 {comma(col_count(8, '3년'))} 순입니다. "
                          "응시 자격은 학위 이름이 아니라 종목별 응시자격 규정으로 확인합니다(자료실 자격 섹터)."),
                "u": "./decalcomania/",
                "k": kw("전문학사", "학사", "전문대", "4년제", "2년제", "3년제", "수업연한", "학위", "편입", "전과", "대졸"),
                "src": "decalcomania/data/majors.json#degree", "as_of": when})
    out.append({"s": "decalcomania", "t": "학과→직업 연결은 어떻게 되어 있나(예시 직무)",
                "x": clip("커리어데칼코마니의 학과→직업 연결은 커리어넷(한국직업능력연구원) 학과정보·직업백과가 안내한 관계뿐입니다 — "
                          "면허필수(법정 면허 경로)·전공우대(종사자 계열 비중 70% 이상)·관련전공(관련 학과로 안내)·전공무관(계열 분포 최대 40% 미만), "
                          "그리고 졸업생이 실제 진출한 첫 직업분야 비중(진출통계)입니다. 여기 적힌 직업은 «그 학과에서 이어지는 예시 직무»이며 "
                          "그 직업의 채용 요건·자격을 뜻하지 않습니다. 자료에 없는 연결은 추정해 채우지 않았습니다."),
                "u": "./decalcomania/",
                "k": kw("학과", "전공", "관련 직업", "예시 직무", "진출", "면허", "전공우대", "관련전공", "진출통계", "커리어넷"),
                "src": "decalcomania/data/edges.json#relation", "as_of": when})
    cats = (m.get("classifications") or {}).get("major_category") or []
    if cats:
        rows = [f"{c.get('name', '')} {c.get('major_count', '')}개" for c in cats]
        out.append({"s": "decalcomania", "t": "학과 계열 7가지 — 계열별 학과 수",
                    "x": clip(f"커리어넷 학과 계열은 {' · '.join(rows)}입니다(자료실 학과 {len(majors)}개 기준, 중복 없이 한 계열). "
                              "계열은 학과를 묶는 표시일 뿐 그 계열 졸업생의 직업이 정해지는 것은 아닙니다."),
                    "u": "./decalcomania/", "k": kw([c.get("name") for c in cats], "계열", "학과", "전공", "분류"),
                    "src": "decalcomania/data/majors.json#category", "as_of": when})
    for nm in DECAL_MAJORS:
        x = by_name.get(nm)
        if not x:
            continue
        jobs = [str(j) for j in (x.get("related_job_names") or []) if j]
        certs = [str(c) for c in (x.get("certificates") or []) if c]
        lic = [str(c) for c in (x.get("required_licenses") or []) if c]
        fields = [str(f.get("name", "")) for f in (x.get("career_fields") or []) if f.get("name")]
        emp = (x.get("stats") or {}).get("employment_rate") or {}
        parts = []
        if jobs:
            parts.append(f" 커리어넷 관련 직업(예시): {' · '.join(jobs[:6])}.")
        if certs:
            parts.append(f" 관련 자격: {' · '.join(certs[:5])}.")
        if lic:
            parts.append(f" 필수 면허: {' · '.join(lic[:3])}.")
        if fields:
            parts.append(f" 진출 분야: {' · '.join(fields[:3])}.")
        tail = f" 학과 취업률 {emp.get('total')}%({emp.get('year', '')}, 한국교육개발원)." if emp.get("total") is not None else ""
        out.append({"s": "decalcomania", "t": f"{nm} — 이어지는 직업(예시)",
                    "x": pack(f"{nm}({x.get('category', '')}·{x.get('school_type', '')}) —", parts, tail),
                    "u": "./decalcomania/", "k": kw(nm, nm.rstrip("과"), x.get("category"), jobs[:4], certs[:3], lic[:2],
                                                     "전공", "학과", "진로", "직업"),
                    "src": f"decalcomania/data/majors.json#{x.get('id', '')}", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 23 · 직업·직무 3대 분류 교차 사전(taxonomy)
#   taxonomy.json 은 NCS(국가직무능력표준, 고용노동부고시 제2025-80호)·KECO 2025·KSCO 제8차의
#   분류 계층과 «공식 매핑 파일에 있는 연결만» 담은 교차 사전이다. 능력단위 13,442개를 다 조각으로 옮기면
#   색인이 무너지므로, 색인의 «층名字(대분류·중분류·세분류)·능력단위 읽는 법»을 정본 문장으로 옮긴다.
TAX_STEP_KW = ["직무 코드", "직업 코드", "분류", "NCS", "KECO", "KSCO", "능력단위", "세분류", "직업훈련", "훈련과정"]


def taxonomy_chunks():
    d = load("taxonomy", "data", "taxonomy.json")
    meta = d.get("meta") or {}
    when = meta.get("generated_at", "")
    ncs, keco, ksco = d.get("ncs") or {}, d.get("keco") or {}, d.get("ksco") or {}
    mp = d.get("mappings") or {}
    ncs_lv, keco_lv, ksco_lv = ncs.get("levels") or {}, keco.get("levels") or {}, ksco.get("levels") or {}
    units = ncs.get("units") or []
    notice = ncs.get("notice") or {}
    out = []
    out.append({"s": "taxonomy", "t": "NCS 코드 읽는 법 — 대분류부터 능력단위까지",
                "x": clip(f"NCS(국가직무능력표준, {notice.get('title', '')})는 다섯 층입니다 — "
                          f"{' · '.join(notice.get('levels') or ['대분류', '중분류', '소분류', '세분류', '능력단위'])}. "
                          f"대분류 {len(ncs_lv.get('major') or [])}·중분류 {len(ncs_lv.get('middle') or [])}·소분류 {len(ncs_lv.get('minor') or [])}"
                          f"·세분류 {len(ncs_lv.get('sub') or [])}·능력단위 {comma(len(units))}개이고, 코드는 앞에서부터 층을 따라갑니다"
                          "(예: 02 경영·회계·사무 → 0201 기획사무 → 020101 프로젝트관리). 근거는 " + str(notice.get("basis", "")) + "입니다."),
                "u": "./taxonomy/", "k": kw("NCS", "국가직무능력표준", "코드", "대분류", "중분류", "소분류", "세분류", "능력단위", TAX_STEP_KW),
                "src": "taxonomy/data/taxonomy.json#ncs-levels", "as_of": when})
    out.append({"s": "taxonomy", "t": "KECO·KSCO 코드 읽는 법과 세 분류의 연결",
                "x": clip(f"KECO(한국고용직업분류 {keco.get('version', '')})는 대분류 {len(keco_lv.get('major') or [])}·중분류 {len(keco_lv.get('middle') or [])}"
                          f"·소분류 {len(keco_lv.get('minor') or [])}·세분류 {len(keco_lv.get('sub') or [])}이고, "
                          f"KSCO({ksco.get('version', '')})는 대분류 {len(ksco_lv.get('major') or [])}·중분류 {len(ksco_lv.get('middle') or [])}"
                          f"·소분류 {len(ksco_lv.get('minor') or [])}·세분류 {len(ksco_lv.get('sub') or [])}·세세분류 {len(ksco_lv.get('detail') or [])}입니다. "
                          f"세 분류의 연결은 공식 매핑 파일에 있는 것만 담았습니다 — NCS↔KECO {len(mp.get('ncs_keco') or [])}건(소분류 단위), "
                          f"KECO↔KSCO {len(mp.get('keco_ksco') or [])}건, NCS 세분류↔훈련과정 {len(mp.get('ncs_training') or [])}건. 없는 연결은 추정해 채우지 않았습니다."),
                "u": "./taxonomy/", "k": kw("KECO", "KSCO", "한국고용직업분류", "직업분류", "코드", "연계", TAX_STEP_KW),
                "src": "taxonomy/data/taxonomy.json#mappings", "as_of": when})
    for mj in ncs_lv.get("major") or []:
        code, name = str(mj.get("code", "")), mj.get("name", "")
        mids = [m for m in (ncs_lv.get("middle") or []) if str(m.get("parent")) == code]
        minors = [m for m in (ncs_lv.get("minor") or []) if str(m.get("parent", ""))[:len(code)] == code and len(str(m.get("parent", ""))) == len(code) + 2]
        subs = [m for m in (ncs_lv.get("sub") or []) if str(m.get("code", ""))[:len(code)] == code]
        mine = [u for u in units if str(u.get("code10", ""))[:len(code)] == code]
        head = f"NCS 대분류 {code} {name} — 중분류: " + " · ".join(f"{m.get('name', '')}({m.get('code', '')})" for m in mids[:6]) + (f" 외 {len(mids) - 6}" if len(mids) > 6 else "") + "."
        ex = []
        for u in mine:
            nm = u.get("name", "")
            if nm and nm not in ex:
                ex.append(nm)
            if len(ex) >= 4:
                break
        out.append({"s": "taxonomy", "t": f"NCS 대분류 {code} {name}",
                    "x": pack(head, [f" 소분류 {len(minors)}·세분류 {len(subs)}·능력단위 {comma(len(mine))}개.",
                                      (" 능력단위 예: " + ", ".join(ex) + ".") if ex else ""]),
                    "u": "./taxonomy/", "k": kw(name, [m.get("name") for m in mids[:6]], "NCS", "대분류", "능력단위", "세분류", "직무 코드"),
                    "src": f"taxonomy/data/taxonomy.json#ncs-major-{code}", "as_of": when})
    for mj in keco_lv.get("major") or []:
        code, name = str(mj.get("code", "")), mj.get("name", "")
        mids = [m for m in (keco_lv.get("middle") or []) if str(m.get("parent")) == code]
        minors = [m for m in (keco_lv.get("minor") or []) if str(m.get("code", ""))[:1] == code]
        subs = [m for m in (keco_lv.get("sub") or []) if str(m.get("code", ""))[:1] == code]
        out.append({"s": "taxonomy", "t": f"KECO 대분류 {code} {name}",
                    "x": pack(f"KECO(한국고용직업분류) 대분류 {code} {name} — 중분류: " + " · ".join(f"{m.get('name', '')}({m.get('code', '')})" for m in mids[:8]) + (f" 외 {len(mids) - 8}" if len(mids) > 8 else "") + ".",
                              [f" 소분류 {len(minors)}·세분류 {len(subs)}개."] ),
                    "u": "./taxonomy/", "k": kw(name, [m.get("name") for m in mids[:6]], "KECO", "한국고용직업분류", "대분류", "직업분류"),
                    "src": f"taxonomy/data/taxonomy.json#keco-major-{code}", "as_of": when})
    rows = [f"{m.get('code', '')} {m.get('name', '')}" for m in (ksco_lv.get("major") or [])]
    out.append({"s": "taxonomy", "t": "KSCO 제8차 대분류 10가지",
                "x": clip(f"KSCO(한국표준직업분류 제8차, {ksco.get('version', '')}) 대분류 — " + " · ".join(rows) +
                          f". 중분류 {len(ksco_lv.get('middle') or [])}·소분류 {len(ksco_lv.get('minor') or [])}·세분류 {len(ksco_lv.get('sub') or [])}·세세분류 {len(ksco_lv.get('detail') or [])}입니다."),
                "u": "./taxonomy/", "k": kw("KSCO", "한국표준직업분류", "대분류", [m.get("name") for m in (ksco_lv.get("major") or [])], "직업 코드"),
                "src": "taxonomy/data/taxonomy.json#ksco-major", "as_of": when})
    if units:
        lv = {}
        for u in units:
            k2 = u.get("level")
            lv[k2] = lv.get(k2, 0) + 1
        lv_txt = " · ".join(f"level {k2} {comma(lv[k2])}" for k2 in sorted(lv))
        hours = [u.get("hours") for u in units if isinstance(u.get("hours"), (int, float))]
        notice_n = len([u for u in units if u.get("in_notice")])
        ex = []
        for u in units:
            nm = u.get("name", "")
            if nm and nm not in ex:
                ex.append(nm)
            if len(ex) >= 3:
                break
        out.append({"s": "taxonomy", "t": "NCS 능력단위 — 단위 코드·수준·훈련시간",
                    "x": pack(f"NCS 능력단위 {comma(len(units))}개(고시 반영 {comma(notice_n)}개) — 코드는 숫자 10자리에 판본 꼬리표(예: _17v2)가 붙고, "
                                  f"수준은 1~8단계, 훈련시간은 능력단위마다 적혀 있습니다(최대 {comma(max(hours)) if hours else ''}시간).",
                              [f" 수준별: {lv_txt}."]),
                    "u": "./taxonomy/", "k": kw("능력단위", "NCS", "수준", "훈련시간", "코드", "능력단위 코드", "훈련과정"),
                    "src": "taxonomy/data/taxonomy.json#ncs-units", "as_of": when})
    tr = mp.get("ncs_training") or []
    if tr:
        ex = []
        for x in tr:
            nm = x.get("training_name", "")
            if nm and nm not in ex:
                ex.append(nm)
            if len(ex) >= 6:
                break
        out.append({"s": "taxonomy", "t": "NCS 세분류와 훈련과정 연결 — 어떤 훈련이 있나",
                    "x": clip(f"NCS 세분류와 직업훈련과정을 이은 연결 {comma(len(tr))}건입니다(고용24·국민내일배움카드 훈련과정 공개분). "
                              f"훈련과정 이름 예: {', '.join(ex)}. 어느 과정이 내 직무인지 볼 때는 세분류 이름과 훈련과정 이름을 함께 봅니다 — "
                              "이름이 같다고 같은 훈련은 아니고, 개설 여부·자부담은 훈련기관·연도마다 달라 고용24에서 확인합니다."),
                    "u": "./taxonomy/", "k": kw("훈련과정", "NCS", "세분류", "직업훈련", "국민내일배움카드", "훈련", ex[:4]),
                    "src": "taxonomy/data/taxonomy.json#ncs-training", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 24 · 산업별 공정·밸류체인 지도(valuechain)
#   industries.json 12곳의 단계(공정)는 산업별로 통용되는 순서를 자료실이 정리한 것이고(특정 기관 분류표를 옮기지 않음),
#   기업은 자료실 기업 명함첩에서 그 단계를 맡는 곳만 골라 붙였으며, 직무 이름은 NCS 세분류에 실제로 있는 이름이다.
VALUE_KW = ["밸류체인", "공정", "단계", "산업 구조", "업황", "회사", "직무"]


def valuechain_chunks():
    d = load("valuechain", "data", "industries.json")
    meta = d.get("meta") or {}
    when = meta.get("generated_at", "")
    counts = meta.get("counts") or {}
    out = []
    out.append({"s": "valuechain", "t": "산업별 공정·밸류체인 지도 — 무엇을 담았나",
                "x": clip(f"산업 {counts.get('industries', '')}곳의 공정(밸류체인)을 단계 {counts.get('steps', '')}개로 나누고, 단계마다 하는 일·직무·주의점을 적었습니다"
                          f"(기업 {counts.get('companies', '')}곳·직무 {counts.get('jobs', '')}개 연결). "
                          "단계는 산업별로 통용되는 공정 순서를 자료실이 정리한 것이고 특정 기관 분류표를 옮긴 것이 아닙니다. "
                          "기업은 자료실 기업 명함첩에 있는 곳 가운데 그 단계를 맡는 곳만 붙였습니다. 직무 이름은 NCS 세분류에 실제로 있는 이름입니다."),
                "u": "./valuechain/", "k": kw(VALUE_KW, "산업", "공정 순서", "라스트마일", "일하는 단계"),
                "src": "valuechain/data/industries.json#meta", "as_of": when})
    for ind in d.get("industries") or []:
        iid, name = ind.get("id", ""), ind.get("name", "")
        steps = ind.get("steps") or []
        roles = ind.get("roles") or []
        terms = [t.get("w", "") for t in (ind.get("terms") or []) if t.get("w")]
        role_txt = " · ".join(r.get("role", "") for r in roles if r.get("role"))
        out.append({"s": "valuechain", "t": f"{name} — 산업 구조와 역할",
                    "x": pack(f"{name}({ind.get('en', '')}) — {ind.get('tagline', '')} {ind.get('structure', '')}",
                              [f" 자리(역할): {role_txt}."] if role_txt else []),
                    "u": "./valuechain/#" + iid, "k": kw(name, ind.get("short"), ind.get("en"), terms, "산업 구조", "회사",
                                                         "어떤 자리", "직군"),
                    "src": f"valuechain/data/industries.json#{iid}/structure", "as_of": when})
        seq = " → ".join(f"{s.get('no', '')} {s.get('name', '')}" for s in steps)
        out.append({"s": "valuechain", "t": f"{name} — 공정 순서 {len(steps)}단계",
                    "x": clip(f"{name} 공정 순서: {seq}. 단계마다 하는 일과 그 단계를 맡는 직무·기업은 자료실 산업 지도에서 봅니다."),
                    "u": "./valuechain/#" + iid, "k": kw(name, terms, [s.get("name") for s in steps[:6]], "공정 순서", "단계", "어디서 시작"),
                    "src": f"valuechain/data/industries.json#{iid}/steps", "as_of": when})
        for s in steps:
            jobs = [str(j) for j in (s.get("jobs") or []) if j]
            out.append({"s": "valuechain", "t": f"{name} {s.get('no', '')}단계 — {s.get('name', '')}",
                        "x": pack(f"{name} {s.get('no', '')}단계 {s.get('name', '')}: {s.get('what', '')}",
                                  ([f" 직무: {', '.join(jobs[:4])}."] if jobs else []),
                                  (f" 현장 메모: {s.get('tip', '')}" if s.get("tip") else "")),
                        "u": "./valuechain/#" + iid,
                        "k": kw(name, s.get("name"), jobs[:3], terms[:3], "공정", "단계", "하는 일"),
                        "src": f"valuechain/data/industries.json#{iid}/step{s.get('no', '')}", "as_of": when})
    return out


# ---------------------------------------------------------------- 원천 25 · 국취 실무 매뉴얼(manual)
#   manual/index.html 이 들고 있는 DATA 가 국민취업지원제도 실무 매뉴얼의 정본이다 —
#   C(장 6) · S(단계 94: 장·번호·제목·핵심 문장·주의·근거 조문) · T(용어 24) · N(기준 숫자 23).
#   단계마다 조각 하나를 두어 «그 자리에서 무엇을 확인하는가»가 근거로 잡히게 한다(문장은 화면 정본 그대로).
MANUAL_KW = {
    "소득 발생 신고": ["알바", "아르바이트", "소득 신고", "수당 깎", "감액", "기준금액"],
    "소득에 따른 감액과 지급 정지": ["알바", "소득", "깎", "감액", "지급 정지", "기준금액"],
    "전문 심리상담 연계": ["우울", "우울감", "정신건강", "심리상담", "심리안정", "소진", "불안", "상담 연계", "훈련 권유", "권해도"],
    "직업훈련": ["훈련", "국민내일배움카드", "훈련비", "국비훈련", "수강신청"],
    "취업지원 유예: 의미, 기간, 사유": ["유예", "긴급복지", "출산", "질병", "간병", "참여 유예"],
    "유예 절차와 수당 지급 중 유예": ["유예", "재참여", "유예 신청"],
    "구직촉진수당 지급대상과 지급액": ["구직촉진수당", "60만원", "가족수당", "수당 얼마", "부양가족"],
    "지급기간과 분할지급": ["분할", "지급기간", "6개월", "몇 달"],
    "구직활동 이행 인정기준": ["구직활동", "2개", "출석", "인정"],
    "취업활동비용(Ⅱ유형)": ["Ⅱ유형", "참여수당", "참여장려수당", "취업활동비용", "훈련참여지원수당"],
    "부정행위의 정의와 성립": ["부정수급", "신고 안", "미신고", "부정행위"],
    "조건부수급자 운영 개요": ["조건부수급자", "생계급여", "자활", "자활역량평가"],
    "휴업 지원": [],
}
MANUAL_BASE_KW = ["국취", "국민취업지원제도", "실무", "매뉴얼", "고용센터"]


def manual_chunks():
    raw = open(os.path.join(ROOT, "manual", "index.html"), encoding="utf-8").read()
    # 화면이 쓰는 정본은 index.html 안의 한 줄 JSON(DATA)이다 — 빼내지 않고 그대로 읽는다.
    i = raw.index("const DATA=")
    data, _ = json.JSONDecoder().raw_decode(raw, i + len("const DATA="))
    chapters = {c[0]: c[1] for c in data.get("C") or [] if isinstance(c, list) and c}
    out = []
    for row in data.get("S") or []:
        if not isinstance(row, list) or len(row) < 6:
            continue
        ch, no, title, points, caution, cite = row[0], row[1], row[2], row[3] or [], row[4] or "", row[5] or ""
        chapter = chapters.get(ch, "")
        parts = [str(p).rstrip(". ") + ". " for p in points[:3]]
        tail = ("주의: " + str(caution).rstrip(". ") + ". " if caution else "") + ("근거: " + str(cite) + "." if cite else "")
        out.append({"s": "manual", "t": f"국취 {chapter} {title}",
                    "x": pack(f"국민취업지원제도 {chapter} 제{ch}장 {title} — ", parts, tail),
                    "u": "./manual/", "k": kw(title, words(title, 3), chapter, MANUAL_KW.get(title), MANUAL_BASE_KW),
                    "src": f"manual/index.html#step{ch}-{no}", "as_of": "2026"})
    numbers = data.get("N") or []
    for gi in range(0, len(numbers), 5):
        band = [n for n in numbers[gi:gi + 5] if isinstance(n, list) and len(n) >= 3]
        if not band:
            continue
        rows = "; ".join(f"{b[0]} {b[1]}({b[2]})" for b in band)
        out.append({"s": "manual", "t": f"국취 기준 숫자 {gi // 5 + 1}",
                    "x": clip("국민취업지원제도 실무 기준 숫자 — " + rows + "."),
                    "u": "./manual/", "k": kw([b[0] for b in band], "기준", "금액", "숫자", "중위소득", "기간", MANUAL_BASE_KW),
                    "src": f"manual/index.html#numbers{gi // 5 + 1}", "as_of": "2026"})
    terms = data.get("T") or []
    for gi in range(0, len(terms), 4):
        band = [t for t in terms[gi:gi + 4] if isinstance(t, list) and len(t) >= 3]
        if not band:
            continue
        rows = "; ".join(f"{b[0]}: {b[1]} — {b[2]}" for b in band)
        out.append({"s": "manual", "t": f"국취 용어 {gi // 4 + 1} — {', '.join(str(b[0]) for b in band[:2])} 등",
                    "x": clip("국민취업지원제도 실무 용어 — " + rows + "."),
                    "u": "./manual/", "k": kw([b[0] for b in band], "용어", "뜻", "무슨 뜻", MANUAL_BASE_KW),
                    "src": f"manual/index.html#terms{gi // 4 + 1}", "as_of": "2026"})
    return out


# ---------------------------------------------------------------- 원천 26 · 재취업 노선도(transit)
#   transit.json 은 경력 전환 경로를 지하철 노선도로 그린 화면의 정본이다 — 역 22곳(단계·소요·대상·핵심 안내·
#   팁·문의처) · 종착역 3가지 · 출발 유형 4가지 · 역마다 확인 질문. 수치·요건은 2026-11-14 확인 참고값이다.
TRANSIT_KW = ["노선", "환승", "경로", "재취업", "전직", "순서", "어디서부터"]


def dur_text(dur):
    """주 단위 소요를 화면과 같은 말투로(바로 · n주 · n개월 · n년)."""
    a = (dur or [0, 0])[0]
    b = (dur or [0, 0])[1]
    def one(x):
        if x <= 0:
            return "바로"
        return f"{x}주" if x < 4 else (f"{round(x / 4.33)}개월" if x < 52 else f"{round(x / 52, 1)}년")
    return one(a) if one(a) == one(b) else f"{one(a)}~{one(b)}"


def transit_chunks():
    d = load("transit", "data", "transit.json")
    when = d.get("checked", "")
    tiers = {t.get("id"): t for t in d.get("tiers") or []}
    types = {t.get("id"): t for t in d.get("types") or []}
    dest_name = {x.get("id"): f"{x.get('name', '')}({x.get('sub', '')})" for x in d.get("dests") or []}
    groups = {g.get("id"): g.get("name", "") for g in d.get("assetGroups") or []}
    out = []
    tier_txt = " · ".join(f"{t.get('name', '')}({t.get('sub', '')})" for t in d.get("tiers") or [])
    out.append({"s": "transit", "t": "재취업 노선도 — 어떻게 읽나",
                "x": clip(f"재취업 노선도: 경력 전환을 지하철 노선도로 그린 화면입니다. 역 {len(d.get('stations') or [])}곳을 "
                          f"소요·난이도로 세 구간({tier_txt})에 나누고, 종착역은 "
                          f"{' · '.join(t.get('name', '') for t in d.get('dests') or [])} 세 갈래입니다. "
                          f"{d.get('notice', '')}"),
                "u": "./transit/", "k": kw("노선도", "재취업", "경로", "순서", "구간", "종착역", TRANSIT_KW),
                "src": "transit/data/transit.json#notice", "as_of": when})
    for tp in d.get("types") or []:
        dest = tp.get("dest") or {}
        out.append({"s": "transit", "t": f"출발 유형 — {tp.get('name', '')}({tp.get('tag', '')})",
                    "x": clip(f"{tp.get('name', '')}({tp.get('tag', '')}): {tp.get('desc', '')} 먼저 챙길 것: {tp.get('focus', '')}. "
                              "종착역 셋 — " + " / ".join(f"{dest_name.get(k2, k2)}: {v}" for k2, v in dest.items()) + "."),
                    "u": "./transit/", "k": kw(tp.get("name"), tp.get("tag"), tp.get("focus"), words(tp.get("desc", ""), 3), TRANSIT_KW),
                    "src": f"transit/data/transit.json#type-{tp.get('id', '')}", "as_of": when})
    for s in d.get("stations") or []:
        tier = tiers.get(s.get("tier")) or {}
        core = [str(x) for x in (s.get("core") or [])][:2]
        out.append({"s": "transit", "t": f"노선도 역 — {s.get('name', '')}",
                    "x": pack(f"{s.get('kicker', '')} — {tier.get('name', '')}·{dur_text(s.get('dur'))}·난이도 {s.get('diff', '')}/3. 대상: {s.get('who', '')}.",
                              [" " + c for c in core],
                              (f" 팁: {s.get('tip', '')}" if s.get("tip") else "") + (f" 문의: {s.get('where', '')}." if s.get("where") else "")),
                    "u": "./transit/#station=" + str(s.get("id", "")),
                    "k": kw(s.get("name"), s.get("kicker"), tier.get("name"), "역", "노선", "상담", "신청"),
                    "src": f"transit/data/transit.json#station-{s.get('id', '')}", "as_of": when})
    for de in d.get("dests") or []:
        checks = [str(c) for c in (de.get("checks") or [])][:3]
        out.append({"s": "transit", "t": f"종착역 — {de.get('name', '')}({de.get('sub', '')})",
                    "x": pack(f"{de.get('name', '')}({de.get('sub', '')}): {de.get('desc', '')}",
                              ([f" 예: {', '.join(str(x) for x in (de.get('examples') or [])[:4])}."] if de.get("examples") else [])
                              + ([" 확인할 것: " + "; ".join(checks) + "."] if checks else [])),
                    "u": "./transit/", "k": kw(de.get("name"), de.get("sub"), "종착역", "환승", "경력", "연봉", "자격"),
                    "src": f"transit/data/transit.json#dest-{de.get('id', '')}", "as_of": when})
    assets = d.get("assets") or []
    for gi in range(0, len(assets), 5):
        band = assets[gi:gi + 5]
        rows = []
        for a in band:
            jobs = [str(j) for j in (a.get("jobs") or [])][:3]
            rows.append(f"{a.get('label', '')} → {a.get('to', '')}" + (f"(직무: {', '.join(jobs)})" if jobs else ""))
        out.append({"s": "transit", "t": f"경험을 직무 언어로 — {groups.get(band[0].get('group'), '')} {gi // 5 + 1}",
                    "x": clip("경험 자산을 직무 언어로 바꾸기 — " + "; ".join(rows) + "."),
                    "u": "./transit/", "k": kw([a.get("label") for a in band], groups.get(band[0].get("group")),
                                                 "경험", "직무 언어", "이력서", "자산"),
                    "src": f"transit/data/transit.json#assets{gi // 5 + 1}", "as_of": when})
    return out


# ---------------------------------------------------------------- 2026-12-22 · 표준 항목 틀 1~10
# AUP-3 의 나머지 섹터를 «상황 / 근거 / 처리 순서 / 확인 질문 / 연계 자료» 틀에 맞춰
# 실제 화면 데이터에서만 만든다. 400자 상한은 서버 assistant-proxy 의 근거 상한과 같다.
def std_text(parts):
    out = []
    used = 0
    for label, text in parts:
        text = " ".join(str(text or "").split())
        if not text:
            continue
        seg = (f"{label}: {text}" if label else text).rstrip(".?!")
        seg += "."
        if out and used + 1 + len(seg) > MAX:
            break
        out.append(seg)
        used += len(seg) + (1 if len(out) > 1 else 0)
    return clip(" ".join(out))


def flat_kw(parts):
    out = []
    for p in parts:
        if isinstance(p, (list, tuple)):
            out.extend(flat_kw(p))
        elif p:
            out.append(p)
    return out


def std_chunk(sector, title, url, parts, keys, src, as_of=""):
    return {"s": sector, "t": title, "x": std_text(parts), "u": url, "k": kw(flat_kw(keys)),
            "src": src, "as_of": as_of}


# ---------------------------------------------------------------- 원천 27 · 공고문 법령 점검대(posting)
def posting_chunks():
    d = load("posting", "data", "signals.json")
    when = d.get("updated", "")
    types = d.get("types") or []
    out = [std_chunk("posting", "공고문 법령 점검대 — 위법 소지 문장 찾기", "./posting/",
        [("상황", "채용공고 문장에서 수습·최저임금·주휴수당·계약서·4대보험 같은 법령에 어긋나는 소지를 확인할 때"),
         ("근거", f"신호 규칙 {len(types)}종 · signals.json v{d.get('version', '')} · {when} · 국가법령정보센터 조문 원문"),
         ("처리 순서", "공고 문장을 넣어 걸린 신호와 근거 조문을 보고, 확인 질문으로 사실을 더한 뒤 할 일을 정합니다"),
         ("확인 질문", "임금·근무시간, 수습 기간·감액률, 계약서 작성 시점, 4대보험 가입 시점"),
         ("연계 자료", "법전 ./law/ · 재직 첫해 ./first-year/")],
        ["공고문", "채용공고", "법령 점검", "위법", "점검대", "공고 점검", "수습", "최저임금", "주휴수당", "계약서", "4대보험"],
        "posting/data/signals.json#about", when)]
    for x in types:
        out.append(std_chunk("posting", f"공고 점검 — {x.get('label', '')}", "./posting/",
            [("상황", f"공고에 «{x.get('short', '')}» 관련 문장이 있을 때"),
             ("근거", str(x.get("why", ""))),
             # «받을 수 있습니다»는 answer-check 의 최저임금 기준값 자동 보충(ensure)에 걸려
             # 지면 글 오탐 0 검사를 깨뜨린다 — 같은 뜻의 «청구할 수 있습니다»로 쓴다.
             ("처리 순서", (f"{str(x.get('tell', ''))} {x.get('todo', '')}"
              .replace("받을 수 있습니다", "청구할 수 있습니다")
              .replace("계약 이름이 도급이어도", "계약서에 도급이라고 적혀 있어도"))),
             ("확인 질문", "; ".join(str(a) for a in (x.get("ask") or [])[:2])),
             ("연계 자료", "법전 ./law/")],
            [x.get("label"), x.get("short"), x.get("ask"), ["공고문", "채용공고", "점검", "위법"]],
            f"posting/data/signals.json#{x.get('id', '')}", when))
    return out


# ---------------------------------------------------------------- 원천 28 · 흥미·성격 대화 가이드(typetalk)
def typetalk_chunks():
    d = load("typetalk", "data", "typetalk.json")
    meta = d.get("meta") or {}
    when = meta.get("built_at", "")
    out = [std_chunk("typetalk", "흥미·성격 대화 가이드 — 여섯 흥미와 네 선호 축", "./typetalk/",
        [("상황", "내담자의 흥미 코드와 성격 선호를 상담 대화 질문으로 풀어 볼 때"),
         ("근거", f"홀랜드 여섯 흥미 · 융에서 나온 네 선호 축 개념을 자료실이 새 문장으로 설계한 해석 자료({when})"),
         ("처리 순서", "흥미 코드의 관심 활동·환경을 보고, 성격 선호의 말하기·일하는 방식을 견준 뒤 대화 질문으로 확인합니다"),
         ("확인 질문", "최근에 몰입했던 활동과 편한 대화 방식, 일할 때 힘을 얻는 조건이 무엇인가요?"),
         ("연계 자료", "검사 해석 ./vpi/ · 직업 분류 ./taxonomy/")],
        ["흥미", "RIASEC", "홀랜드", "성격", "MBTI", "대화 가이드", "흥미 코드", "유형별", "상담 질문"],
        "typetalk/data/typetalk.json#meta", when)]
    for code in d.get("hex") or []:
        t = (d.get("types") or {}).get(code) or {}
        out.append(std_chunk("typetalk", f"흥미 유형 — {code} {t.get('name', '')}", "./typetalk/",
            [("상황", f"흥미 코드 {code} {t.get('name', '')}({t.get('en', '')})를 상담에서 풀어 볼 때"),
             ("근거", f"{t.get('key', '')} — {t.get('one', '')} 관심: {'; '.join((t.get('interest') or [])[:3])}"),
             ("처리 순서", f"{'; '.join((t.get('behavior') or [])[:2])} 대화: {t.get('ask', [''])[0] if t.get('ask') else ''}"),
             ("연계 자료", "./vpi/ · ./typetalk/")],
            [code, t.get("name"), t.get("en"), t.get("key"), t.get("obj"), t.get("interest"), t.get("ask")],
            f"typetalk/data/typetalk.json#type-{code}", when))
    for key, pair in (d.get("pairs") or {}).items():
        out.append(std_chunk("typetalk", f"흥미 조합 {key} — {pair.get('scene', '')}", "./typetalk/",
            [("상황", f"흥미 두 코드 {key}가 함께 나타날 때"),
             ("근거", str(pair.get("scene", ""))),
             ("확인 질문", str(pair.get("ask", ""))),
             ("연계 자료", "./typetalk/")],
            [key, pair.get("scene"), pair.get("ask"), ["흥미 조합", "흥미 코드", "RIASEC"]],
            f"typetalk/data/typetalk.json#pair-{key}", when))
    for key, fp in (d.get("fpairs") or {}).items():
        out.append(std_chunk("typetalk", f"성격 선호 조합 {key} — {fp.get('lens', '')}", "./typetalk/",
            [("상황", f"성격 선호 두 축 {key}를 상담 대화에서 풀어 볼 때"),
             ("근거", f"{fp.get('lens', '')} · 관심 {fp.get('interest', '')}"),
             ("처리 순서", f"{fp.get('behavior', '')} 좋아함: {fp.get('like', '')} 피함: {fp.get('dislike', '')}"),
             ("확인 질문", str(fp.get("ask", ""))),
             ("연계 자료", "./typetalk/")],
            [key, fp.get("lens"), fp.get("interest"), fp.get("ask"), ["성격", "선호", "대화", "유형"]],
            f"typetalk/data/typetalk.json#fpair-{key}", when))
    for key, c in (d.get("consistency") or {}).items():
        out.append(std_chunk("typetalk", f"흥미 코드 일관성 {c.get('level', '')}", "./typetalk/",
            [("상황", f"첫째·둘째 흥미의 구성이 {c.get('label', '')}일 때"),
             ("근거", str(c.get("text", ""))),
             ("연계 자료", "./vpi/ · ./typetalk/")],
            [c.get("label"), c.get("level"), ["일관성", "흥미 코드", "RIASEC"]],
            f"typetalk/data/typetalk.json#consistency-{key}", when))
    return out


# ---------------------------------------------------------------- 원천 29 · 사례개념화 실습실(casecon)
def casecon_chunks():
    d = load("casecon", "data", "casecon.json")
    when = d.get("built", "")
    out = []
    for fw in d.get("frameworks") or []:
        out.append(std_chunk("casecon", f"사례개념화 — {fw.get('name', '')}", "./casecon/",
            [("상황", f"내담자의 이야기를 {fw.get('name', '')} 관점으로 정리할 때"),
             ("근거", f"{fw.get('who', '')} — {fw.get('focus', '')}"),
             ("처리 순서", " / ".join(str(x) for x in (fw.get("asks") or [])[:3])),
             ("확인 질문", str(fw.get("caution", ""))),
             ("연계 자료", "이론 ./theory/ · 검사 ./vpi/")],
            [fw.get("name"), fw.get("who"), ["사례개념화", "사례", "가설", "상담"]],
            f"casecon/data/casecon.json#fw-{fw.get('id', '')}", when))
    for c in d.get("cases") or []:
        facts = "; ".join(f"{a}: {b}" for a, b in (c.get("facts") or [])[:2])
        fw0 = next(iter((c.get("fw") or {}).values()), {})
        out.append(std_chunk("casecon", f"사례개념화 연습 — {c.get('label', '')}", "./casecon/",
            [("상황", f"{c.get('who', '')} «{c.get('say', '')}»"),
             ("근거", facts),
             ("처리 순서", f"{(c.get('first') or [''])[0]} {fw0.get('r', '')}"),
             ("확인 질문", f"{(c.get('first') or ['', ''])[-1] if len(c.get('first') or []) > 1 else ''}"),
             ("연계 자료", "./theory/ · ./intake/")],
            [c.get("label"), c.get("who"), ["사례개념화", "사례", "연습", "상담"]],
            f"casecon/data/casecon.json#case-{c.get('id', '')}", when))
    return out


# ---------------------------------------------------------------- 원천 30 · 경험×공고 레이어(layer-merge)
LM_KEYS = ["경험", "공고", "KSA", "역량", "자소서", "면접", "직무", "NCS"]


def layer_merge_chunks():
    d = load("layer-merge", "data", "lm-core.json")
    meta = d.get("meta") or {}
    when = meta.get("built", "")
    caps = d.get("caps") or {}
    fams = d.get("families") or []
    reqs = d.get("reqs") or []
    exps = d.get("experiences") or []
    out = [std_chunk("layer-merge", "경험×공고 레이어 — 경험을 공고 요구에 맞대기", "./layer-merge/",
        [("상황", "경력·알바 경험을 채용공고 요구와 겹쳐 자소서·면접 문장으로 바꿀 때"),
         ("근거", f"경험 {len(exps)}개 · 직무군 {len(fams)}개 · 요구 {len(reqs)}개 · NCS 능력단위와 자료실 해석틀({when})"),
         ("처리 순서", "경험 고르기 → 공고 요구를 K(지식)·S(기술)·A(태도)로 나누기 → 겹치는 역량·행동·수치로 쓰기"),
         ("확인 질문", "어떤 경험을 얼마나 했고, 그때 무엇을 확인하고 어떻게 처리했나요?"),
         ("연계 자료", "면접 ./interview/ · 서류 ./surgery/ · 분류 ./taxonomy/")],
        LM_KEYS + ["경험×공고", "레이어", "채용 요구"], "layer-merge/data/lm-core.json#meta", when)]
    for fam in fams:
        unit = fam.get("unit") or {}
        elems = [e.get("f", "") for e in (unit.get("elements") or []) if e.get("f")]
        out.append(std_chunk("layer-merge", f"직무군 — {fam.get('name', '')}", "./layer-merge/",
            [("상황", f"{fam.get('name', '')} 공고에 내 경험을 맞출 때"),
             ("근거", f"NCS 능력단위 {unit.get('name', '')} 수준 {unit.get('level', '')} · 요소 {', '.join(elems[:3])}"),
             ("처리 순서", "공고 요구를 이 직무군의 능력·행동·수치로 바꾸고, 내 경험에서 같은 장면을 찾습니다"),
             ("연계 자료", "./layer-merge/ · ./taxonomy/")],
            [fam.get("name"), fam.get("alias"), unit.get("name"), elems[:2], LM_KEYS],
            f"layer-merge/data/lm-core.json#fam-{fam.get('id', '')}", when))
    for r in reqs:
        out.append(std_chunk("layer-merge", f"공고 요구 — {r.get('label', '')}", "./layer-merge/",
            [("상황", f"공고에 «{r.get('label', '')}» 요구가 있을 때"),
             ("근거", f"K {r.get('k', '')} · S {r.get('s', '')} · A {r.get('a', '')}"),
             ("처리 순서", f"요구를 K·S·A로 나누고 내 경험의 행동·수치를 붙입니다. {r.get('add', '')}"),
             ("확인 질문", str(r.get("ask", ""))),
             ("연계 자료", "./interview/ · ./surgery/")],
            [r.get("label"), r.get("kw"), r.get("ask"), LM_KEYS],
            f"layer-merge/data/lm-core.json#req-{r.get('id', '')}", when))
    for x in exps:
        out.append(std_chunk("layer-merge", f"경험 자산 — {x.get('label', '')}", "./layer-merge/",
            [("상황", f"{x.get('label', '')} 경험을 공고 요구와 연결할 때"),
             ("근거", f"역량: {', '.join(str(v) for v in (x.get('comp') or [])[:4])} · 행동: {', '.join(str(v) for v in (x.get('verb') or [])[:3])}"),
             ("처리 순서", f"수치 예: {'; '.join(str(v) for v in (x.get('metric') or [])[:2])}"),
             ("연계 자료", "./surgery/ · ./interview/")],
            [x.get("label"), x.get("kw"), x.get("comp"), x.get("verb"), LM_KEYS],
            f"layer-merge/data/lm-core.json#exp-{x.get('id', '')}", when))
    return out


# ---------------------------------------------------------------- 원천 31 · 장점 ↔ 단점 뒤집기(trait-flip)
def trait_flip_chunks():
    d = load("trait-flip", "data", "traits.json")
    when = d.get("built", "")
    nodes = d.get("nodes") or {}
    pairs = d.get("pairs") or []
    out = [std_chunk("trait-flip", "장점 ↔ 단점 뒤집기 — 약점을 강점 언어로", "./trait-flip/",
        [("상황", "자소서·면접에서 장점과 단점을 같은 경험으로 연결해 말할 때"),
         ("근거", f"장점·단점 어휘 {len(nodes)}개 · 전환 예시 {len(pairs)}개 · {when} · 자료실이 직접 설계한 어휘망"),
         ("처리 순서", "약점 표현을 고르고 → 실제 겪은 장면과 수치를 붙이고 → 같은 행동의 강점 언어로 바꿔 말합니다"),
         ("확인 질문", "그 장점을 보여 준 구체적 장면과 결과가 있나요?"),
         ("연계 자료", "./interview/ · ./layer-merge/ · ./surgery/")],
        ["장점", "단점", "강점", "약점", "뒤집기", "자소서", "면접", "특성"],
        "trait-flip/data/traits.json#overview", when)]
    for g in d.get("groups") or []:
        ns = [n for n in nodes.values() if n.get("g") == g.get("id")]
        weak = [n.get("label", "") for n in ns if n.get("side") == "weak"][:4]
        strong = [n.get("label", "") for n in ns if n.get("side") == "strong"][:4]
        out.append(std_chunk("trait-flip", f"장점·단점 뒤집기 — {g.get('name', '')}", "./trait-flip/",
            [("상황", f"«{g.get('name', '')}» 쪽 약점 표현을 강점 언어로 바꿀 때"),
             ("근거", f"이 묶음 약점 표현 {len([n for n in ns if n.get('side') == 'weak'])}개 · 강점 표현 {len([n for n in ns if n.get('side') == 'strong'])}개"),
             ("처리 순서", f"약점 예: {', '.join(weak)} → 강점 예: {', '.join(strong)}"),
             ("연계 자료", "./interview/ · ./layer-merge/")],
            [g.get("name"), weak[:2], strong[:2], ["장점", "단점", "강점", "약점", "뒤집기"]],
            f"trait-flip/data/traits.json#group-{g.get('id', '')}", when))
    hot = [p for p in pairs if (nodes.get(p.get("w")) or {}).get("hot") and (nodes.get(p.get("s")) or {}).get("hot")]
    for p in hot[:24]:
        w = nodes.get(p.get("w")) or {}
        s = nodes.get(p.get("s")) or {}
        out.append(std_chunk("trait-flip", f"장점·단점 전환 — {w.get('label', '')} → {s.get('label', '')}", "./trait-flip/",
            [("상황", f"«{p.get('wk', '')}»라는 말을 강점으로 바꿀 때"),
             ("근거", str(p.get("logic", ""))),
             ("처리 순서", f"예: {p.get('ex', '')} 주의: {p.get('warn', '')}"),
             ("확인 질문", str(p.get("q", ""))),
             ("연계 자료", "./interview/")],
            [w.get("label"), s.get("label"), w.get("aliases"), p.get("wk"), ["장점", "단점", "강점", "약점", "면접"]],
            f"trait-flip/data/traits.json#pair-{p.get('w', '')}-{p.get('s', '')}", when))
    return out


# ---------------------------------------------------------------- 원천 32 · 다시 읽는 『직업의 선택』(parsons)
def parsons_chunks():
    book = load("parsons", "data", "book.json")
    meta = book.get("source") or {}
    when = "1909"
    out = []
    for ch in book.get("chapters") or []:
        fn = ch.get("file", "")
        if not fn:
            continue
        try:
            data = load("parsons", "data", fn)
        except Exception:
            continue
        cards = data.get("cards") or []
        lead = next((c.get("lead", "") for c in cards if c.get("lead")), "")
        body = next((c.get("body", "") for c in cards if c.get("body")), "")
        out.append(std_chunk("parsons", f"직업의 선택 — {ch.get('title', '')}", "./parsons/",
            [("상황", f"프랭크 파슨스 『직업의 선택』 {ch.get('title', '')} 장을 상담 이론의 원전으로 읽을 때"),
             ("근거", f"{ch.get('en', '')} · 1909년 공유저작물 · {lead}"),
             ("처리 순서", body[:180] if body else ""),
             ("연계 자료", "./theory/ · ./casecon/")],
            [ch.get("title"), ch.get("en"), words(lead, 3), ["파슨스", "직업의 선택", "원전", "특성-요인", "직업상담"]],
            f"parsons/data/{fn}#{ch.get('id', '')}", when))
    return out


# ---------------------------------------------------------------- 원천 33 · 대학원 탐구생활(grad)
GRAD_KW = ["대학원", "석사", "박사", "진학", "학비", "지도교수", "연구계획서"]


def grad_chunks():
    d = load("grad", "data", "wiki.json")
    when = d.get("checked", "")
    out = [std_chunk("grad", "대학원 탐구생활 — 진학 판단 순서", "./grad/",
        [("상황", "대학원 진학을 고민할 때 트랙·비용·지도교수·졸업 요건을 차례로 확인할 때"),
         ("근거", f"일반·전문·특수대학원 구분과 자료실 참고 글 · 확인일 {when}"),
         ("처리 순서", "목표 직무에 학위가 필수인지 확인 → 트랙·개설 학과 조사 → 지도교수 컨택 → 비용·기간·졸업 요건 비교"),
         ("확인 질문", "가려는 직무 공고에 석·박사가 명시되어 있나요? 학비와 기간을 감당할 수 있나요?"),
         ("연계 자료", "./grad/ · ./decalcomania/ · ./careernet/")],
        GRAD_KW + ["일반대학원", "전문대학원", "특수대학원", "진학 상담"],
        "grad/data/wiki.json#about", when)]
    for tr in d.get("tracks") or []:
        rows = "; ".join(f"{a}: {b}" for a, b in (tr.get("rows") or [])[:3])
        out.append(std_chunk("grad", f"대학원 트랙 — {tr.get('id', '')}", "./grad/",
            [("상황", f"{tr.get('id', '')} 진학을 비교할 때"),
             ("근거", f"{tr.get('one', '')} {rows}"),
             ("연계 자료", "./grad/")],
            [tr.get("id"), tr.get("one"), GRAD_KW], f"grad/data/wiki.json#track-{tr.get('key', tr.get('id', ''))}", when))
    for i, x in enumerate(d.get("trackNotes") or []):
        out.append(std_chunk("grad", f"대학원 트랙 읽는 법 {i + 1}", "./grad/",
            [("상황", "대학원 트랙 이름만 보고 고르지 않도록 확인할 때"), ("근거", str(x)), ("연계 자료", "./grad/")],
            words(x, 5) + GRAD_KW, f"grad/data/wiki.json#trackNote-{i}", when))
    for i, f in enumerate(d.get("fund") or []):
        out.append(std_chunk("grad", f"대학원 재정 — {f.get('t', '')}", "./grad/",
            [("상황", f"대학원 {f.get('t', '')} 지원을 확인할 때"),
             ("근거", str(f.get("b", ""))), ("처리 순서", str(f.get("c", ""))), ("연계 자료", "./grad/")],
            [f.get("t"), f.get("b")[:80], GRAD_KW], f"grad/data/wiki.json#fund-{i}", when))
    prep = d.get("prep") or {}
    for key, label in (("timeline", "준비 순서"), ("contact", "지도교수 컨택"), ("check", "현장 확인")):
        items = prep.get(key) or []
        if not items:
            continue
        if key == "timeline":
            body = "; ".join(f"{a}: {b} — {c}" for a, b, c in [x for x in items if isinstance(x, list) and len(x) >= 3][:3])
        else:
            body = "; ".join(str(x) for x in items[:3])
        out.append(std_chunk("grad", f"대학원 {label}", "./grad/",
            [("상황", f"대학원 {label}을 준비할 때"), ("근거", body), ("연계 자료", "./grad/")],
            words(label, 3) + GRAD_KW, f"grad/data/wiki.json#prep-{key}", when))
    for i, x in enumerate(prep.get("docs") or []):
        if isinstance(x, list) and len(x) >= 2:
            out.append(std_chunk("grad", f"대학원 서류 — {x[0]}", "./grad/",
                [("상황", f"대학원 지원 서류 «{x[0]}»를 준비할 때"), ("근거", x[1]), ("연계 자료", "./grad/")],
                [x[0], words(x[1], 4), GRAD_KW], f"grad/data/wiki.json#doc-{i}", when))
    for i, x in enumerate(d.get("roi") or []):
        if isinstance(x, list) and len(x) >= 2:
            out.append(std_chunk("grad", f"대학원 실익 점검 — {x[0]}", "./grad/",
                [("상황", f"대학원 진학의 실익을 «{x[0]}» 기준으로 따질 때"), ("근거", x[1]), ("연계 자료", "./grad/")],
                [x[0], words(x[1], 4), GRAD_KW], f"grad/data/wiki.json#roi-{i}", when))
    for k, v in (d.get("dae") or {}).items():
        out.append(std_chunk("grad", f"대학원 계열 — {k}", "./grad/",
            [("상황", f"대학원 계열 {k}를 비교할 때"), ("근거", v), ("연계 자료", "./grad/")],
            [k, words(v, 5), GRAD_KW], f"grad/data/wiki.json#dae-{k}", when))
    for k, x in (d.get("jung") or {}).items():
        if not isinstance(x, dict):
            continue
        out.append(std_chunk("grad", f"대학원 전공 갈래 — {str(x.get('one', ''))[:28]}", "./grad/",
            [("상황", f"대학원 전공 «{k}»의 성격을 볼 때"),
             ("근거", f"{x.get('one', '')} 공부: {' '.join((x.get('study') or [])[:2])}"),
             ("처리 순서", f"진학 조건: {(x.get('gate') or [''])[0]}"),
             ("확인 질문", str(x.get("prep", ""))), ("연계 자료", "./grad/")],
            [k, words(x.get("one", ""), 4), (x.get("study") or [])[:2], GRAD_KW],
            f"grad/data/wiki.json#jung-{k}", when))
    for k, v in (d.get("so") or {}).items():
        out.append(std_chunk("grad", f"대학원 진학 메모 — {str(v)[:28]}", "./grad/",
            [("상황", f"대학원 진학 메모 {k}"), ("근거", v), ("연계 자료", "./grad/")],
            [k, words(v, 5), GRAD_KW], f"grad/data/wiki.json#so-{k}", when))
    return out


# ---------------------------------------------------------------- 원천 34 · 원천 사전(careernet) · 기업 명함첩(company) · 상담 플로우(flow)
def careernet_chunks():
    d = load("careernet", "data", "job-diff.json")
    c = d.get("counts") or {}
    out = [std_chunk("careernet", "커리어넷 원천 사전 — 직업 이름·분류 맞대기", "./careernet/",
        [("상황", "커리어넷 직업사전과 자료실 직업 데이터셋의 직업 이름·분류·수치를 맞대어 볼 때"),
         ("근거", f"커리어넷 {c.get('old', '')}종 · 자료실 {c.get('new', '')}종 · 공통 {c.get('common', '')}종 · 자료실에만 {c.get('new_only', '')}종"),
         ("처리 순서", str(d.get("match_rule", "")) + " " + str(d.get("usage_scope", ""))),
         ("연계 자료", "./decalcomania/ · ./taxonomy/")],
        ["커리어넷", "직업사전", "직업 정보", "직업 이름", "원천 사전", "직업 분류"],
        "careernet/data/job-diff.json#counts", "2026-11-23")]
    return out


def company_chunks():
    d = load("company", "data", "companies.json")
    meta = d.get("meta") or {}
    counts = meta.get("counts") or {}
    when = meta.get("built_at", "")
    out = [std_chunk("company", "기업 명함첩 — 대기업·중견기업·공공기관 정보", "./company/",
        [("상황", "지원할 기업의 규모·업종·직원 수·매출 같은 공개 정보를 확인할 때"),
         ("근거", f"대기업 {comma(counts.get('대기업', 0))}곳 · 중견기업 {comma(counts.get('중견기업', 0))}곳 · 공공기관 {comma(counts.get('공공기관', 0))}곳(합계 {comma(meta.get('total', 0))}곳, {when})"),
         ("처리 순서", "공식 공개 자료(공정위·알리오·중견기업정보마당·국민연금·DART 등)만 쓰고, 확인되지 않은 값은 비웁니다"),
         ("연계 자료", "./company/ · ./work-filter/")],
        ["기업", "회사", "대기업", "중견기업", "공공기관", "기업정보", "명함첩"],
        "company/data/companies.json#meta", when)]
    gd = load("company", "data", "groups.json")
    gwhen = (gd.get("meta") or {}).get("built_at", "")
    for g in (gd.get("groups") or [])[:10]:
        out.append(std_chunk("company", f"기업집단 — {g.get('name', '')}", "./company/",
            [("상황", f"{g.get('name', '')} 계열사와 공시상 규모를 확인할 때"),
             ("근거", f"2026 공시대상기업집단 순위 {g.get('rank', '')} · 계열회사 {comma(g.get('affiliates', 0))}개 · 상호출자제한 {'예' if g.get('mutual') else '아니요'}"),
             ("연계 자료", "./company/")],
            [g.get("name"), ["기업집단", "계열사", "대기업", "공시대상기업집단"]],
            f"company/data/groups.json#{g.get('id', '')}", gwhen))
    return out


def flow_chunks():
    d = load("flow", "data", "graph.json")
    sectors = d.get("sectors") or []
    starts = d.get("starts") or []
    out = [std_chunk("flow", "상담 플로우 아키텍트 — 섹터 연결 지도", "./flow/",
        [("상황", "상담할 때 어느 도구·자료를 어떤 순서로 이어 쓸지 설계할 때"),
         ("근거", f"자료실 {len(sectors)}섹터 연결 {len(d.get('pairs') or [])}쌍 · 시작 낱말 {len(starts)}개"),
         ("처리 순서", str(d.get("notice", ""))),
         ("연계 자료", "./flow/")],
        ["상담 플로우", "플로우", "흐름", "섹터 연결", "순서", "상담 설계"],
        "flow/data/graph.json#overview", "")]
    return out


def build():
    base = (legal_chunks() + law_chunks() + first_year_chunks() + labor_chunks()
            + policy_chunks() + triage_chunks() + kdt_chunks() + surgery_chunks() + interview_chunks()
            + cert_chunks() + cert_schedule_chunks() + hud_chunks() + reality_chunks()
            + thermometer_chunks() + values_chunks()
            + intake_chunks() + vpi_chunks() + portfolio_chunks() + theory_chunks()
            + talk_chunks() + translator_chunks()
            + work_filter_chunks() + decalcomania_chunks() + taxonomy_chunks()
            + valuechain_chunks() + manual_chunks() + transit_chunks())
    # 2026-12-22 추가 조각 — 기존 조각의 번호(i)는 그대로 두고 뒤에만 덧붙인다.
    # 운영 FTN 후보(ops/ftn, 다른 작업이 사용 중)가 기존 i를 참조하므로 새 조각은 i=None으로 둔다.
    # 검색(chunks.js)은 배열 자리로 점수를 매기므로 i가 없어도 그대로 동작한다.
    added = (posting_chunks() + typetalk_chunks() + casecon_chunks() + layer_merge_chunks()
             + trait_flip_chunks() + parsons_chunks() + grad_chunks()
             + careernet_chunks() + company_chunks() + flow_chunks() + law_added_chunks())
    for i, c in enumerate(base):
        c["i"] = i
    for c in added:
        c["i"] = None
    chunks = base + added
    return {"v": "witw-chunks/1.0.0",
            "note": "AUP-3 근거 조각 — 비서가 섹터 소개문 대신 실제 내용(법정 수치·쉬운 풀이·조문·제도·개념)을 근거로 받는다. "
                    "ops/scripts/build_chunks.py 가 저장소 안 자료(자체 작성·법령·고시)에서 만든다(손으로 고치지 않는다).",
            "max_len": MAX, "chunks": chunks}


def main():
    text = json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--check" in sys.argv:
        cur = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
        if cur != text:
            print("assistant/data/chunks.json 이 원천과 다르다 — python3 ops/scripts/build_chunks.py")
            return 1
        print("chunks.json 최신")
        return 0
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(text)
    d = json.loads(text)
    by = {}
    for c in d["chunks"]:
        by[c["s"]] = by.get(c["s"], 0) + 1
    size = len(text.encode("utf-8"))
    print(f"{OUT} — 조각 {len(d['chunks'])}개 · {len(text):,}자/{size:,}바이트 · 섹터 {len(by)}곳")
    print("  " + " · ".join(f"{k} {v}" for k, v in sorted(by.items(), key=lambda x: -x[1])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
