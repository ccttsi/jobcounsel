#!/usr/bin/env python3
"""emerging/data/links.json 을 만든다.

이머징 지면의 직무 칩·기업 칩·전공 칸이 다른 섹터로 넘어갈 때,
그 섹터에서 실제로 결과가 나오는 검색어만 쓰도록 미리 확인해 둔다.
(빈 검색으로 떨어지는 링크를 만들지 않는다.)

원자료: decalcomania/data/majors.json(대학 학과), grad/data/grad_departments.json(대학원),
        company/data/companies.json(기업 명함첩), taxonomy/data/taxonomy.json(직무 분류),
        decalcomania/data/jobs.json(커리어데칼코마니 직업)

쓰임: python3 emerging/data/build_links.py  (저장소 뿌리에서 실행)
"""
import json
import os
import re
import datetime

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def load(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return json.load(f)


def norm(s):
    """검색 화면(대학·대학원·분류)과 같은 규칙: 공백·가운뎃점·괄호·기호를 뺀 소문자."""
    return re.sub(r'[\s·・ㆍ\-_(),./\[\]{}]+', '', str(s or '').lower())


def cnorm(s):
    """기업 명함첩(app.js norm)과 같은 규칙 + 로마자 한글 표기."""
    s = str(s or '').lower()
    s = re.sub(r'\(\s*(주|유|재|사|합|사단|재단|학)\s*\)|㈜|주식회사|유한회사|유한책임회사|합자회사|합명회사|재단법인|사단법인', '', s)
    s = re.sub(r'[\s\-_.,·ㆍ()\[\]{}&/\'"’`~!@#$%^*+=:;<>?|\\]+', '', s)
    lat = {'a': '에이', 'b': '비', 'c': '씨', 'd': '디', 'e': '이', 'f': '에프', 'g': '지', 'h': '에이치',
           'i': '아이', 'j': '제이', 'k': '케이', 'l': '엘', 'm': '엠', 'n': '엔', 'o': '오', 'p': '피',
           'q': '큐', 'r': '알', 's': '에스', 't': '티', 'u': '유', 'v': '브이', 'w': '더블유', 'x': '엑스',
           'y': '와이', 'z': '지'}
    return re.sub(r'[a-z]', lambda m: lat[m.group(0)], s)


# ── 대학 학과 ──────────────────────────────────────────────
UNIV = load('decalcomania/data/majors.json')
UC = UNIV['department_columns']
ui_name = UC.index('department_name')
ui_closed = UC.index('closed_in_2024_disclosure')
UNIV_DEPTS = [norm(r[ui_name]) for r in UNIV['departments'] if not r[ui_closed]]

# ── 대학원 ────────────────────────────────────────────────
GRAD = load('grad/data/grad_departments.json')
GRAD_DEPTS = [norm(r[1]) for r in GRAD['departments']]

# ── 기업 명함첩 ────────────────────────────────────────────
COMP = load('company/data/companies.json')['companies']
COMP_IDX = []
for c in COMP:
    nm = cnorm(c.get('search_name') or c.get('name'))
    extra = cnorm((c.get('group') or '') + '｜' + (c.get('industry') or ''))
    COMP_IDX.append((c, nm, extra))

# ── 직무 분류 ──────────────────────────────────────────────
TAX = load('taxonomy/data/taxonomy.json')
TAX_NAMES = set()
for sysname in ('ncs', 'keco', 'ksco'):
    for level, rows in TAX[sysname]['levels'].items():
        for x in rows:
            TAX_NAMES.add(norm(x['name']))
for x in TAX['jobs']:
    TAX_NAMES.add(norm(x['name']))

# ── 커리어데칼코마니 직업 ──────────────────────────────────
DECAL_JOBS = load('decalcomania/data/jobs.json')['jobs']
DECAL_BY_NORM = {}
for j in DECAL_JOBS:
    DECAL_BY_NORM[norm(j['name'])] = j

# 전공 이름이 그대로는 대상 섹터에 없을 때 쓸 낱말 (사실 확인 후 고른 것)
STUDY_ALIAS = {
    '농업·산림학': ('농업', '농업'),
    '산업교육학': ('산업교육', '교육학'),
    '식물병리학': ('식물', '식물'),
    '지리정보공학': ('공간정보', '공간정보'),
    '직업상담학': (None, '직업상담'),
    '보건통계학': (None, '보건통계'),
    '인사조직': (None, '인사조직'),
}


def hits(count_list, q):
    n = norm(q)
    return sum(1 for d in count_list if n in d) if n else 0


def study_link(term):
    """(대학 검색어, 대학 건수, 대학원 검색어, 대학원 건수). 결과가 없으면 None."""
    cands = [term]
    if term in STUDY_ALIAS:
        cands = [term] + list(STUDY_ALIAS[term])
    uq = un = None
    for c in cands:
        if c is None:
            continue
        n = hits(UNIV_DEPTS, c)
        if n:
            uq, un = c, n
            break
    gq = gn = None
    for c in cands:
        if c is None:
            continue
        n = hits(GRAD_DEPTS, c)
        if n:
            gq, gn = c, n
            break
    if not uq and not gq:
        return None
    return {'uq': uq, 'un': un or 0, 'gq': gq, 'gn': gn or 0}


def company_link(label):
    """기업 명함첩 검색어와 건수. 괄호 설명은 떼고 찾는다."""
    q = re.sub(r'\([^)]*\)', '', label).strip()
    if not q or '·' in q:          # 여러 회사를 한 칸에 적은 이름은 이름 하나로 찾히지 않는다
        return None
    nq = cnorm(q)
    if not nq:
        return None
    # 두세 글자 로마자 약칭은 엉뚱한 이름 속에서 걸린다(EY → 엘이이와이). 이름이 정확히 같을 때만.
    if len(nq) <= 4 and re.search(r'[a-z]', q.lower()):
        found = [c for c, nm, ex in COMP_IDX if nm == nq]
    else:
        found = [c for c, nm, ex in COMP_IDX if nq in nm or nq in ex]
    if not found:
        return None
    found.sort(key=lambda c: (0 if cnorm(c.get('search_name') or c['name']) == nq else 1, c['name']))
    best = found[0]
    return {'q': q, 'n': len(found),
            'name': best.get('name'),
            'id': best.get('id'),
            'exact': cnorm(best.get('search_name') or best.get('name')) == nq}


# 직무 분류에서 찾을 낱말: 지면의 직무가 실제로 하는 일의 분류 이름(taxonomy.json에 있는 것만).
# 직무명이 그대로 없거나 낱말이 너무 넓게·동음이의로 잡히는 경우에 먼저 쓴다.
TAX_HINT = {
    'j-119-system-operator': '응급',
    'j-aas-std': '스마트공장',
    'j-acct': '회계',
    'j-aero-cert': '항공',
    'j-agentic-svc': '인공지능',
    'j-agri': '농촌지도사',
    'j-agri-ai-engineer': '시설원예',
    'j-agrimet-ops': '기상',
    'j-ai-agent-redteam': '정보보호',
    'j-ai-assurance': '인공지능',
    'j-ai-audit': '인공지능',
    'j-ai-city-planner': '인공지능',
    'j-ai-dc-ops': '클라우드',
    'j-ai-edu-coach': '교육',
    'j-ai-gov': '인공지능',
    'j-ai-mfg': '스마트공장',
    'j-ai-scientist': '인공지능',
    'j-ai-ux-gov': 'UI',
    'j-aiappliance': '전자',
    'j-altprotein': '식품',
    'j-aquaculture-tech': '수산',
    'j-biobank-curator': '바이오',
    'j-biodiversity-data': '생물학',
    'j-bioinformatics': '유전체',
    'j-bizdev': '해외영업',
    'j-cdm': '임상시험',
    'j-cleanroom-builder': '공조',
    'j-climate-sci': '기후',
    'j-comp-sci': '물리학',
    'j-content-ai': '문화콘텐츠',
    'j-conv-ai-service': '인공지능',
    'j-core-facility-coordinator': '연구개발',
    'j-critical-minerals': '광물',
    'j-data': '빅데이터분석',
    'j-defense-export-contract': '무역',
    'j-defense-pm': '국방',
    'j-defense-semi': '반도체',
    'j-demo-pm': '연구개발',
    'j-dh-coord': '의료정보관리',
    'j-digital-breeding': '농업',
    'j-discharge-rehab-coordinator': '사회복지',
    'j-dronebot-unit-planner': '드론',
    'j-edu-ai-program-ops': '인공지능',
    'j-edu-instructor': '강사',
    'j-elec': '전기·전자',
    'j-energy-ops': '태양광',
    'j-engine-test-ops': '항공',
    'j-eo-analyst': '위성',
    'j-ets-market-ops': '온실가스',
    'j-eu-industrial-policy-analyst': '무역',
    'j-export-control': '무역',
    'j-export-ctrl': '무역',
    'j-filter-material': '대기',
    'j-grid-plan': '송배전',
    'j-gtm-coach': '해외영업',
    'j-health-insurance-reviewer': '보험심사',
    'j-hydro-data': '해양',
    'j-intl-ai-program-officer': '인공지능',
    'j-kfood-export': '식품',
    'j-legaltech': '법률',
    'j-legislative': '법률',
    'j-llm-train': '인공지능',
    'j-local-ai-coord': '직업상담',
    'j-meddata-interop': '의료정보관리',
    'j-medical-social-worker': '사회복지사',
    'j-mfg-ai-operator': '스마트공장',
    'j-mfg-ax': '스마트공장',
    'j-mfg-process-eng': '기계',
    'j-mpw-support-engineer': '반도체',
    'j-mrv': '온실가스',
    'j-nature-capital': '환경컨설팅',
    'j-net-engineer': '이동통신',
    'j-nurse': '간호사',
    'j-pat-qualification': '의약품',
    'j-patent-examiner': '특허',
    'j-pbv-test': '전기자동차',
    'j-pd': '방송콘텐츠제작',
    'j-pollinator-breeding': '곤충',
    'j-power-contract': '전력',
    'j-pqc-migration': '암호',
    'j-privacy-officer': '개인정보',
    'j-proc': '화학공정',
    'j-public-ai-service': '인공지능',
    'j-pyrolysis': '석유화학',
    'j-qa': '품질관리',
    'j-qkd-ops': '암호',
    'j-quantum-bench': '물리학',
    'j-rail-plan': '철도',
    'j-ramc-analyst': '국방',
    'j-reskill': '인적자원',
    'j-reuse-ops': '폐기물',
    'j-robot-ai': '로봇',
    'j-robotics-coach': '로봇',
    'j-skill-passport-ops': '인적자원',
    'j-skills-coach': '교육',
    'j-smartfarm': '스마트팜',
    'j-sme-ai-consultant': '경영',
    'j-smr-lic': '원자력',
    'j-special-vehicle': '자동차',
    'j-synbio': '바이오',
    'j-teacher': '교사',
    'j-tech-transfer-officer': '지식재산',
    'j-telehealth-operations': '의료정보관리',
    'j-trade-negotiator': '무역',
    'j-vertical-positioning-engineer': '공간정보',
    'j-vibe-coder': '소프트웨어',
    'j-vprod': '영상',
    'j-water-procure': '상하수도',
    'j-wpt-cert': '무선통신',
}

TAX_STOP = ('담당자', '전문가', '엔지니어', '분석가', '분석원', '설계자', '운영자', '운영원',
            '관리사', '관리자', '평가자', '코디네이터', '디자이너', '기획자', '컨설턴트',
            '연구원', '기술자', '종사자', '매니저', '오퍼레이터', '큐레이터', '테크니션',
            '실무자', '개발자', '전략가', '모델러', '검사원', '사무원', '지도위원')

# 단독 검색어로 쓰면 동음이의(예: AI 모델 → 패션 모델, AI 에이전트 → 스포츠에이전트,
# 기후 시나리오 → 방송 시나리오 작가, 양자 → 해양자원)나 포괄 직군으로 오분류되는 낱말.
TAX_BAN = set(TAX_STOP) | {
    '담당', '코치', '위원', '기능공', '강사', '모델', '에이전트', '시나리오', '서비스',
    '시스템', '프로그램', '플랫폼', '인프라', '데이터', '계획', '예측', '검증', '운영',
    '관리', '지원', '표준', '인증', '평가', '분석', '설계', '개발', '기획', '구축',
    '전환', '연계', '대응', '조사', '연구', '교육', '훈련', '인허가', '유지관리', '품질',
    '사업', '소재', '수출', '충전', '체험', '파트너십', '의사결정', '청소년', '야생동물',
    '예비군', '글로벌', '공공', '지역', '혁신', '차세대', '스마트', '디지털', '첨단',
    '친환경', '공정', '장비', '부품', '안전', '기술', '정보', '산업', '제품', '활용',
    '통합', '최적화', '자동화', '표준화', '규제', '정책', '리스크', '협상', '협력',
    '계약', '정산', '심사', '진단', '관제', '실증', '운용', '시험', '측정', '감시',
    '보호', '복구', '처리', '가공', '제조', '생산', '조립', '시공', '정비', '운전',
    '수집', '분류', '구독', '리스', '중개인', '브로커', '스튜어드', '사이언티스트',
    '아키텍트', '오피서', '리더', '감독', '교수', '교사', '수가', '수요', '공시',
    '회수', '출하', '수급', '부대', '양자', '제작', '시장', '자격', '진료', '신뢰성',
    'AAS', '3D', 'AI', 'UX', 'IT', 'SW', 'HW', 'PM', 'IP', 'QT', 'QT)', 'MRV', 'SMR',
}


def tax_link(job_names, is_hint=False):
    """직무 분류에서 결과가 나오는 검색어.

    직무명 전체 → 이름을 낱말로 나눈 것(긴 낱말부터).
    단독 범용 직함·동음이의어(TAX_BAN)는 건너뛰고, 꼬리말(…담당자·…엔지니어)은 떼며 두 글자 이상만 쓴다.
    """
    cands = []
    has_ai = False
    for q in job_names:
        if not q:
            continue
        if is_hint:
            cands.append(q)
            continue
        if norm(q) in TAX_NAMES:
            cands.append(q)
        for part in re.split(r'[\s·・ㆍ(),/]+', q):
            p = part.strip()
            if not p:
                continue
            if p.upper() == 'AI' or 'AI' in p.upper():
                has_ai = True
            if p in TAX_BAN or p.upper() in TAX_BAN:
                continue
            for suf in TAX_STOP:
                if p.endswith(suf) and len(p) > len(suf) + 1:
                    p = p[:-len(suf)]
                    break
            if len(p) >= 2 and p not in TAX_BAN and p.upper() not in TAX_BAN:
                cands.append(p)
    seen = set()
    ordered = []
    for c in cands:
        if c not in seen:
            seen.add(c)
            ordered.append(c)
    exact = [c for c in ordered if norm(c) in TAX_NAMES]
    if exact:
        q = exact[0]
        return {'q': q, 'n': sum(1 for t in TAX_NAMES if norm(q) in t)}
    fuzzy = sorted((c for c in ordered if len(norm(c)) >= 2 and any(norm(c) in t for t in TAX_NAMES)),
                   key=lambda c: -len(norm(c)))
    if fuzzy:
        q = fuzzy[0]
        return {'q': q, 'n': sum(1 for t in TAX_NAMES if norm(q) in t)}
    if has_ai:
        return {'q': '인공지능', 'n': sum(1 for t in TAX_NAMES if norm('인공지능') in t)}
    return None


def main():
    E = load('emerging/data/emerging.json')
    # 직무는 오늘 지면 + 날짜별 지면(archive/*.json)을 모두 모은다(같은 id는 처음 것) — 지난 지면의 직무 칩도 링크가 된다.
    ALLJOBS, seen_j = [], set()
    adir0 = os.path.join(ROOT, 'emerging', 'data', 'archive')
    srcs = [E] + [load(os.path.join('emerging', 'data', 'archive', fn)) for fn in sorted(os.listdir(adir0)) if fn.endswith('.json')] if os.path.isdir(adir0) else [E]
    for src in srcs:
        for j in src.get('jobs') or []:
            if j.get('id') and j['id'] not in seen_j:
                seen_j.add(j['id']); ALLJOBS.append(j)
    studies = {}
    for j in ALLJOBS:
        for s in j.get('study') or []:
            if s not in studies:
                link = study_link(s)
                if link:
                    studies[s] = link
    companies = {}
    labels = set()
    for j in ALLJOBS:
        co = j.get('companies') or {}
        labels.update((co.get('domestic') or []) + (co.get('global') or []) + (co.get('dom') or []) + (co.get('glob') or []))
    # 주요 플레이어는 오늘 지면(items)과 날짜별 지면(archive/*.json)에 들어 있다 — archive_index(목차)에는 없다.
    # 2026-11-23: 목차만 읽어 새 지면의 기업(삼성생명·국민연금공단 …)이 링크가 되지 않던 것을 고쳤다(태화님 IMG_7863).
    def walk_players(node):
        if isinstance(node, dict):
            p = node.get('players')
            if isinstance(p, dict):
                labels.update((p.get('domestic') or []) + (p.get('glob') or []))
            for v in node.values():
                walk_players(v)
        elif isinstance(node, list):
            for v in node:
                walk_players(v)
    walk_players(E.get('items') or [])
    walk_players(E.get('archive_index') or [])
    adir = os.path.join(ROOT, 'emerging', 'data', 'archive')
    for fn in sorted(os.listdir(adir)) if os.path.isdir(adir) else []:
        if fn.endswith('.json'):
            walk_players(load(os.path.join('emerging', 'data', 'archive', fn)).get('items') or [])
    for label in labels:
        link = company_link(label)
        if link:
            companies[label] = link
            plain = re.sub(r'\s*\([^)]*\)\s*$', '', label).strip()
            if plain and plain != label and plain not in companies:
                companies[plain] = link      # 같은 곳을 가리키는 다른 표기(한국지능정보사회진흥원 ↔ …(NIA))
    jobs = {}
    for j in ALLJOBS:
        hint = TAX_HINT.get(j['id'])
        hint_link = tax_link([hint], is_hint=True) if hint else None
        jobs[j['id']] = {
            'tax': hint_link or tax_link([j.get('name')]),
            'decal': (DECAL_BY_NORM.get(norm(j.get('name'))) or {}).get('id')
        }
    out = {
        'note': '이머징 지면에서 다른 섹터로 넘어갈 때 쓰는 확인된 검색어. build_links.py가 만든다(직접 고치지 않는다).',
        'built_at': datetime.date.today().isoformat(),
        'studies': studies,
        'companies': companies,
        'jobs': jobs,
    }
    path = os.path.join(ROOT, 'emerging/data/links.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write('\n')
    print('전공', len(studies), '기업', len(companies), '직무', len(jobs), '→', path)


if __name__ == '__main__':
    main()
