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
            head = f"{name} {a.get('no', '')}({a.get('title', '')})"
            out.append({"s": "law", "t": head, "x": clip(f"{head} {body}"), "u": url,
                        "k": kw(topic_kw(f"{lid}#{a.get('no', '')}"), a.get("title"), base, words(a.get("title"))),
                        "src": f"law/data/laws.json#{lid}/{a.get('no', '')}", "as_of": eff})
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
    "kuk1": ["국취", "국민취업지원제도", "구직촉진수당", "Ⅰ유형", "1유형", "월 60만원"],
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
                    "u": "./kdt-calc/", "k": kw(p.get("label"), p.get("name"), "국비", "훈련비", "자부담", "내일배움카드",
                                                "카드", "훈련수당", "국비학원", "학원비", "수강료", "자비"),
                    "src": f"kdt-calc/data/rules-2026.json#process/{p.get('id', '')}", "as_of": when})
    gen = d.get("general") or {}
    bands = gen.get("bands") or []
    if bands:
        rows = "; ".join(f"취업률 {b.get('label', '')} → 정부지원 {round((b.get('rates') or {}).get('general', 0) * 100):g}%" for b in bands)
        text = (f"국민내일배움카드 훈련비 자부담: 훈련비가 {comma(gen.get('cardLimit'))}원을 넘으면 초과분의 20%를 더 낸다"
                f"(한도 밖 {comma(gen.get('cardLimitExtra'))}원까지). 취업률에 따른 지원율 — {rows}.")
        out.append({"s": "kdt-calc", "t": "국민내일배움카드 — 훈련비 지원율·자부담", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw("국민내일배움카드", "훈련비", "자부담", "자비", "지원율", "취업률", "카드 한도",
                                                "300만원", "내일배움카드"),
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
                                                "지원율", "600만원"),
                    "src": "kdt-calc/data/rules-2026.json#special", "as_of": when})
    al = d.get("allowance") or {}
    if al:
        sp, ge = al.get("special") or {}, al.get("general") or {}
        text = (f"훈련수당: 훈련시간 {al.get('minHours')}시간 이상·출석 {round(al.get('attendance', 0) * 100):g}% 이상일 때 "
                f"특별훈련 하루 {comma(sp.get('day5'))}원(월 {comma(sp.get('cap5'))}원 상한)·일반훈련 하루 {comma(ge.get('day5'))}원"
                f"(월 {comma(ge.get('cap5'))}원 상한), 단시간 과정은 하루 {comma(sp.get('dayShort'))}원·{comma(ge.get('dayShort'))}원.")
        out.append({"s": "kdt-calc", "t": "훈련수당 — 지급 조건과 금액", "x": clip(text),
                    "u": "./kdt-calc/", "k": kw("훈련수당", "특별훈련수당", "출석", "훈련시간", "140시간", "수당"),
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


def build():
    chunks = (legal_chunks() + law_chunks() + first_year_chunks() + labor_chunks()
              + policy_chunks() + triage_chunks() + kdt_chunks() + surgery_chunks() + interview_chunks()
              + cert_chunks() + cert_schedule_chunks() + hud_chunks() + reality_chunks()
              + thermometer_chunks() + values_chunks())
    for i, c in enumerate(chunks):
        c["i"] = i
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
