#!/usr/bin/env python3
"""강소기업 두 명단 → company/data/gangso.json (2026-12-02)

    python3 build_gangso.py <원자료 폴더>

원자료 폴더에 둘 파일(내려받은 그대로, 저장소에는 넣지 않는다)
  y2024.xlsx   고용노동부 공고 제2023-627호 「2024년 고용노동부 선정 청년친화강소기업 명단(게시용)」
               https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20231202047  (유효 2024.1.1~2026.12.31)
  y2025.xlsx   고용노동부 공고 제2024-537호 「2025년도 청년일자리 강소기업 명단(게시용)」
               https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20241201913  (유효 2025.1.1~2027.12.31)
  y2026.xlsx   고용노동부 공고 제2025-501호 「2026년도 청년일자리 강소기업 명단(게시용)」
               https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20251201762  (유효 2026.1.1~2028.12.31)
  seoul.json   서울 열린데이터광장 OA-23042 「서울시 일자리포털 서울형 강소기업 현황」 시트 응답(240곳)
               https://data.seoul.go.kr/dataList/OA-23042/S/1/datasetView.do  (이용허락범위 제한 없음)

만드는 것
  marks      이미 명함첩에 있는 법인(대기업·중견기업)에 켤 표시 — 고용노동부 명단은 사업자등록번호로,
             서울형은 이름(법인 표기를 뗀 이름)이 같고 소재지가 서울인 중견기업에만 붙인다.
  companies  명함첩에 없던 강소기업 — 이름 · 시·도 · 시·군·구 · 업종 대분류 · 선정 연도(청년일자리) ·
             서울형 여부 · (서울형만) 사업 내용·홈페이지. 대표자 이름·전화·도로명 상세 주소는 옮기지 않는다.

맞추기 규칙(추측으로 잇지 않는다)
  - 고용노동부 세 해 명단끼리는 사업자등록번호가 같으면 한 회사다.
  - 서울형 ↔ 고용노동부: 이름이 같고, 고용노동부 소재지가 서울이면 한 회사로 본다. 같은 이름이 둘 이상이면 잇지 않는다.
  - 서울형 ↔ 중견기업: 이름이 같고 중견기업 소재지가 서울특별시일 때만. 대기업 소속 법인과는 잇지 않는다
    (서울형은 중소기업만 인증하므로 이름이 같아도 다른 법인일 수 있다).
"""
import hashlib
import json
import os
import re
import sys
from collections import Counter, defaultdict

import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(HERE, 'gangso.json')
AS_OF = '2026-12-02'

YEARS = {
    2024: {'file': 'y2024.xlsx', 'name': '청년친화강소기업', 'notice': '고용노동부 공고 제2023-627호', 'posted': '2023-12-27',
           'valid': ['2024-01-01', '2026-12-31'], 'n_announced': 533,
           'url': 'https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20231202047'},
    2025: {'file': 'y2025.xlsx', 'name': '청년일자리 강소기업', 'notice': '고용노동부 공고 제2024-537호', 'posted': '2024-12-29',
           'valid': ['2025-01-01', '2027-12-31'], 'n_announced': 280,
           'url': 'https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20241201913'},
    2026: {'file': 'y2026.xlsx', 'name': '청년일자리 강소기업', 'notice': '고용노동부 공고 제2025-501호', 'posted': '2025-12-31',
           'valid': ['2026-01-01', '2028-12-31'], 'n_announced': 224,
           'url': 'https://www.moel.go.kr/news/notice/noticeView.do?bbs_seq=20251201762'},
}
SEOUL_URL = 'https://data.seoul.go.kr/dataList/OA-23042/S/1/datasetView.do'
PRESS_URL = 'https://www.moel.go.kr/news/enews/report/enewsView.do?news_seq=18812'

SIDO = {'서울': '서울특별시', '부산': '부산광역시', '대구': '대구광역시', '인천': '인천광역시', '광주': '광주광역시',
        '대전': '대전광역시', '울산': '울산광역시', '세종': '세종특별자치시', '경기': '경기도', '강원': '강원특별자치도',
        '충북': '충청북도', '충남': '충청남도', '전북': '전북특별자치도', '전남': '전라남도', '경북': '경상북도',
        '경남': '경상남도', '제주': '제주특별자치도'}
for v in list(SIDO.values()):
    SIDO[v] = v
SIDO.update({'강원도': '강원특별자치도', '전라북도': '전북특별자치도', '세종시': '세종특별자치시'})

# 한국표준산업분류(10차) 대분류 이름 → 기호. 명단의 업종 칸이 이 이름 그대로일 때만 기호를 붙인다.
KSIC = {'농업, 임업 및 어업': 'A', '광업': 'B', '제조업': 'C', '전기, 가스, 증기 및 공기 조절 공급업': 'D',
        '수도, 하수 및 폐기물 처리, 원료 재생업': 'E', '건설업': 'F', '도매 및 소매업': 'G', '운수 및 창고업': 'H',
        '숙박 및 음식점업': 'I', '정보통신업': 'J', '금융 및 보험업': 'K', '부동산업': 'L',
        '전문, 과학 및 기술 서비스업': 'M', '사업시설 관리, 사업 지원 및 임대 서비스업': 'N',
        '공공 행정, 국방 및 사회보장 행정': 'O', '교육 서비스업': 'P', '보건업 및 사회복지 서비스업': 'Q',
        '예술, 스포츠 및 여가관련 서비스업': 'R', '협회 및 단체, 수리 및 기타 개인 서비스업': 'S'}


def norm(s):
    """company/app.js norm()과 같은 규칙 — 법인 표기·공백·기호를 뺀 소문자."""
    s = str(s or '').lower()
    s = re.sub(r'\(\s*(주|유|재|사|합|사단|재단|학)\s*\)|㈜|주식회사|유한회사|유한책임회사|합자회사|합명회사|재단법인|사단법인', '', s)
    return re.sub(r"[\s\-_.,·ㆍ()\[\]{}&/'\"’`~!@#$%^*+=:;<>?|\\]+", '', s)


def split_old(name):
    """'주식회사 유투엑스랩(舊 주식회사 에스엠엘메디트리)' → ('주식회사 유투엑스랩', '주식회사 에스엠엘메디트리')"""
    m = re.match(r'^(.*?)\s*\(\s*舊\s*([^)]*)\)\s*$', str(name or '').strip())
    return (m.group(1).strip(), m.group(2).strip()) if m else (str(name or '').strip(), '')


def place(addr):
    """주소 앞머리에서 시·도와 시·군·구만 뗀다. 시·도를 알 수 없으면 둘 다 비운다."""
    p = str(addr or '').split()
    if not p or p[0] not in SIDO:
        return '', ''
    sido = SIDO[p[0]]
    gu = []
    for t in p[1:3]:
        if re.search(r'(시|군|구)$', t):
            gu.append(t)
        else:
            break
    return sido, ' '.join(gu)


def read_year(y):
    ws = openpyxl.load_workbook(os.path.join(RAW, YEARS[y]['file']), read_only=True).worksheets[0]
    rows = []
    for r in ws.iter_rows(values_only=True):
        if not isinstance(r[0], int):
            continue
        biz = re.sub(r'\D', '', str(r[2]))
        assert len(biz) == 10, (y, r)
        rows.append({'name': str(r[1]).strip(), 'biz': biz, 'addr': str(r[3] or '').strip(), 'ind': str(r[4] or '').strip()})
    assert len(rows) == YEARS[y]['n_announced'], (y, len(rows))
    return rows


def read_seoul():
    s = open(os.path.join(RAW, 'seoul.json'), encoding='utf-8').read()
    s = re.sub(r'([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:', r'\1"\2":', s)   # 따옴표 없는 열쇠
    s = re.sub(r',\s*([\]}])', r'\1', s)                                  # 끝 쉼표
    d = json.loads(s)
    L = d['list']
    assert len(L) == d['page']['totalCount'], 'seoul: 한 번에 다 받지 못함'
    keys = {'ZIP', 'URL_ADDR', 'RONUM', 'RPRSV_NM', 'CO_NM', 'TPBIZ_CD', 'ROAD_NM_ADDR', 'RPRS_TELNO', 'DADDR', 'BIZ_CN'}
    assert all(set(r) == keys for r in L), 'seoul: 열 구성이 바뀜'
    return L


def url_ok(u):
    u = str(u or '').strip()
    if not u:
        return ''
    if not re.match(r'^https?://', u, re.I):
        u = 'http://' + u.lstrip('/')
    return u if re.match(r'^https?://[^\s"\'<>]+\.[^\s"\'<>]+$', u, re.I) else ''


def main():
    comp = json.load(open(os.path.join(HERE, 'companies.json'), encoding='utf-8'))['companies']
    by_biz = {}
    for x in comp:
        b = re.sub(r'\D', '', str(x.get('biz_no') or ''))
        if len(b) == 10 and x['id'][:3] in ('ENT', 'MID'):
            by_biz.setdefault(b, x)
    mid_seoul = defaultdict(list)
    for x in comp:
        if x['id'].startswith('MID') and x.get('location_sido') == '서울특별시':
            mid_seoul[norm(x['name'])].append(x)

    # 1) 고용노동부 세 해 → 사업자등록번호로 한 회사
    moel = {}
    for y in sorted(YEARS):
        for r in read_year(y):
            m = moel.setdefault(r['biz'], {'biz': r['biz'], 'years': [], 'rec': r})
            m['years'].append(y)
            m['rec'] = r              # 가장 최근 해의 이름·주소·업종을 쓴다
    # 2) 서울형
    seoul = read_seoul()
    moel_by_name = defaultdict(list)
    for m in moel.values():
        if place(m['rec']['addr'])[0] == '서울특별시':
            moel_by_name[norm(m['rec']['name'])].append(m)

    marks, out, stats = {}, [], Counter()
    seoul_hit_moel = {}
    for s in seoul:
        cur, old = split_old(s['CO_NM'])
        n = norm(cur)
        hit = moel_by_name.get(n, [])
        if len(hit) == 1:
            seoul_hit_moel[hit[0]['biz']] = (s, cur, old)
            stats['seoul_x_moel'] += 1
            continue
        mids = mid_seoul.get(n, [])
        if len(mids) == 1:
            marks.setdefault(mids[0]['id'], {})['s'] = 1
            stats['seoul_x_mid'] += 1
            continue
        sido, gu = place(s['ROAD_NM_ADDR'])
        rec = {'id': 'SMB-S' + hashlib.sha1(n.encode('utf-8')).hexdigest()[:8], 'name': cur, 'category': '강소기업',
               'location_sido': sido or '서울특별시', 'gs': {'s': 1}, 'sources': ['SEOUL']}
        if gu:
            rec['district'] = gu
        if old:
            rec['former_name'] = old
        if str(s.get('BIZ_CN') or '').strip():
            rec['business_summary'] = re.sub(r'\s+', ' ', s['BIZ_CN']).strip()
        u = url_ok(s.get('URL_ADDR'))
        if u:
            rec['official_url'] = u
        out.append(rec)
        stats['seoul_only'] += 1

    for b, m in moel.items():
        sh = seoul_hit_moel.get(b)
        gs = {'y': sorted(m['years'])}
        if sh:
            gs['s'] = 1
        x = by_biz.get(b)
        if x:
            marks.setdefault(x['id'], {}).update(gs)
            stats['moel_x_' + x['id'][:3].lower()] += 1
            continue
        r = m['rec']
        sido, gu = place(r['addr'])
        rec = {'id': 'SMB-' + b, 'name': r['name'], 'category': '강소기업', 'gs': gs, 'sources': ['MOEL'] + (['SEOUL'] if sh else [])}
        if sido:
            rec['location_sido'] = sido
        if gu:
            rec['district'] = gu
        if r['ind']:
            rec['industry'] = r['ind']
            if r['ind'] in KSIC:
                rec['sector_code'] = KSIC[r['ind']]
        if sh:
            s, cur, old = sh
            if old:
                rec['former_name'] = old
            if str(s.get('BIZ_CN') or '').strip():
                rec['business_summary'] = re.sub(r'\s+', ' ', s['BIZ_CN']).strip()
            u = url_ok(s.get('URL_ADDR'))
            if u:
                rec['official_url'] = u
        out.append(rec)
        stats['moel_only'] += 1

    out.sort(key=lambda r: norm(r['name']))
    ids = [r['id'] for r in out]
    assert len(ids) == len(set(ids)), 'id 중복'
    youth = sum(1 for r in out if 'y' in r['gs']) + sum(1 for v in marks.values() if 'y' in v)
    seoulN = sum(1 for r in out if r['gs'].get('s')) + sum(1 for v in marks.values() if v.get('s'))
    both = sum(1 for r in out if 'y' in r['gs'] and r['gs'].get('s')) + sum(1 for v in marks.values() if 'y' in v and v.get('s'))
    assert youth == len(moel), (youth, len(moel))
    assert seoulN == len(seoul), (seoulN, len(seoul))
    meta = {
        'dataset': 'company-gangso', 'version': '1.0.0', 'built_at': AS_OF, 'as_of': AS_OF,
        'description': '강소기업 두 명단 — 고용노동부·중소벤처기업부 「청년일자리 강소기업」(2024년도 선정분은 옛 이름 「청년친화강소기업」)과 서울특별시 「서울형 강소기업」. 이미 명함첩에 있는 법인은 marks에, 새로 싣는 곳은 companies에 둔다.',
        'counts': {'total': len(out) + len(marks), 'new': len(out), 'marked': len(marks), 'youth': youth, 'seoul': seoulN, 'both': both,
                   'youth_by_year': {str(y): YEARS[y]['n_announced'] for y in YEARS},
                   'youth_selections': sum(YEARS[y]['n_announced'] for y in YEARS),
                   'youth_reported_valid': 924,
                   'match': dict(sorted(stats.items()))},
        'programs': {
            'youth': {
                'name': '청년일자리 강소기업', 'old_name': '청년친화강소기업(2016~2024년도 선정)',
                'by': '고용노동부 · 중소벤처기업부',
                'eligible': '「고용보험법」상 우선지원 대상기업(상시근로자 수가 업종별 기준 이하 — 제조업 500명, 정보통신업 300명 등)',
                'exclude': '임금체불 명단공개, 산업재해 공표, 국세·지방세 체납, 취업규칙 미신고, 부당해고 확정 기업 등',
                'criteria': '청년고용·일자리 양·일생활 균형·임금 등과 기업경쟁력(매출액 증가율·영업이익률·교육훈련 등)',
                'process': '결격요건 심사 → 선정지표 서류심사(10월) → 현장실사(11월) → 선정심사위원회 평가(12월)',
                'valid': '선정 해부터 3년',
                'years': {str(y): {k: YEARS[y][k] for k in ('name', 'notice', 'posted', 'valid', 'n_announced', 'url')} for y in YEARS},
                'press': PRESS_URL,
            },
            'seoul': {
                'name': '서울형 강소기업', 'by': '서울특별시(일자리정책과)',
                'source': '서울 열린데이터광장 OA-23042 「서울시 일자리포털 서울형 강소기업 현황」', 'url': SEOUL_URL,
                'updated': AS_OF, 'license': '이용허락범위 제한 없음(열린데이터광장 표기)',
            },
        },
        'sources': {
            'MOEL': {'name': '고용노동부 청년일자리 강소기업 선정 결과 공고(2024~2026년도)', 'license': '저작권법 제24조의2(공공저작물 자유이용) — 기업명·소재지·업종은 사실 정보'},
            'SEOUL': {'name': '서울 열린데이터광장 서울형 강소기업 현황', 'license': '이용허락범위 제한 없음'},
        },
        'omitted': '사업자등록번호(고용노동부 명단)는 대조에만 쓰고 새 기업의 id에만 남겼다. 소재지는 시·도와 시·군·구까지만 옮겼다. 서울형 명단의 대표자 이름·대표 전화·우편번호·상세 주소와 업종 코드(TPBIZ_CD, 코드표가 공개되지 않음)는 옮기지 않았다.',
        'limitations': [
            '고용노동부 보도자료(2025-12-31)는 유효기간 3년 내 기업을 924곳이라 적었다. 세 해 공고 명단은 모두 1,037건이고 같은 사업자등록번호를 합치면 ' + str(len(moel)) + '곳이다. 차이의 내역(선정 취소 등)은 공개되지 않아 공고 명단 그대로 실었다.',
            '서울형 강소기업은 사업자등록번호가 공개되지 않아 이름으로만 대조했다. 같은 이름이 둘 이상이거나 서울 소재가 아니면 잇지 않았다.',
            '선정 뒤 상호가 바뀐 곳은 공고 당시 이름으로 실린다.',
        ],
    }
    json.dump({'meta': meta, 'marks': dict(sorted(marks.items())), 'companies': out},
              open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(meta['counts'], ensure_ascii=False))


if __name__ == '__main__':
    main()
