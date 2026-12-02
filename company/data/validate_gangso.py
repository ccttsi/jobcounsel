#!/usr/bin/env python3
"""company/data/gangso.json 검증 — 강소기업 두 명단(2026-12-02).

    python3 validate_gangso.py [gangso.json]

검사 항목
  1. 최상위 구조(meta · marks · companies)와 meta.counts 가 실제 값과 같은지
  2. companies: id 형식(SMB-사업자번호 10자리 · SMB-S해시 8자리)·중복 없음, 정해진 칸만 있는지(지어낸 필드 방지)
  3. 표시(gs): y 는 2024~2026 사이 오름차순, s 는 1 — 둘 중 하나는 반드시 있다
  4. marks 의 id 가 companies.json 에 실제로 있고(대기업·중견기업만), 새 기업 id 와 겹치지 않는지
  5. 시·도는 17개 시·도 이름, 업종 기호는 KSIC 대분류 이름과 맞는지
  6. 연도별 공고 건수(533·280·224)와 서울형 240곳이 표시 합계와 맞는지
  7. 대표자 이름·전화 같은 개인 정보 칸이 없는지
오류가 있으면 목록을 찍고 종료코드 1로 끝난다.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'gangso.json')
COMPANIES = os.path.join(HERE, 'companies.json')
KEYS = {'id', 'name', 'category', 'location_sido', 'district', 'industry', 'sector_code', 'business_summary',
        'official_url', 'former_name', 'gs', 'sources'}
SIDO = {'서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시', '경기도',
        '강원특별자치도', '충청북도', '충청남도', '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도'}
KSIC = {'농업, 임업 및 어업': 'A', '광업': 'B', '제조업': 'C', '전기, 가스, 증기 및 공기 조절 공급업': 'D',
        '수도, 하수 및 폐기물 처리, 원료 재생업': 'E', '건설업': 'F', '도매 및 소매업': 'G', '운수 및 창고업': 'H',
        '숙박 및 음식점업': 'I', '정보통신업': 'J', '금융 및 보험업': 'K', '부동산업': 'L',
        '전문, 과학 및 기술 서비스업': 'M', '사업시설 관리, 사업 지원 및 임대 서비스업': 'N',
        '공공 행정, 국방 및 사회보장 행정': 'O', '교육 서비스업': 'P', '보건업 및 사회복지 서비스업': 'Q',
        '예술, 스포츠 및 여가관련 서비스업': 'R', '협회 및 단체, 수리 및 기타 개인 서비스업': 'S'}
PII = re.compile(r'RPRSV|TELNO|ceo|phone|tel|zip|address', re.I)
errors = []


def err(m):
    errors.append(m)


def gs_ok(where, g):
    if not isinstance(g, dict) or not g or set(g) - {'y', 's'}:
        err(f'{where}: gs 형식 {g!r}')
        return
    if 'y' in g:
        y = g['y']
        if not (isinstance(y, list) and y and y == sorted(set(y)) and all(v in (2024, 2025, 2026) for v in y)):
            err(f'{where}: 선정 연도 {y!r}')
    if 's' in g and g['s'] != 1:
        err(f'{where}: 서울형 표시 {g["s"]!r}')


def main():
    d = json.load(open(PATH, encoding='utf-8'))
    if set(d) != {'meta', 'marks', 'companies'}:
        err(f'최상위 열쇠 {sorted(d)}')
        return
    meta, marks, comp = d['meta'], d['marks'], d['companies']
    base = {x['id']: x for x in json.load(open(COMPANIES, encoding='utf-8'))['companies']}
    ids = set()
    for x in comp:
        i = x.get('id', '')
        if not re.fullmatch(r'SMB-(\d{10}|S[0-9a-f]{8})', i):
            err(f'id 형식 {i}')
        if i in ids:
            err(f'id 중복 {i}')
        ids.add(i)
        extra = set(x) - KEYS
        if extra:
            err(f'{i}: 정해지지 않은 칸 {sorted(extra)}')
        if any(PII.search(k) for k in x):
            err(f'{i}: 개인 정보 칸')
        if not str(x.get('name', '')).strip():
            err(f'{i}: 이름 없음')
        if x.get('category') != '강소기업':
            err(f'{i}: category {x.get("category")}')
        if 'location_sido' in x and x['location_sido'] not in SIDO:
            err(f'{i}: 시·도 {x["location_sido"]}')
        if 'sector_code' in x and KSIC.get(x.get('industry')) != x['sector_code']:
            err(f'{i}: 업종 기호 {x.get("industry")} → {x["sector_code"]}')
        if 'official_url' in x and not re.match(r'^https?://\S+$', x['official_url']):
            err(f'{i}: 홈페이지 {x["official_url"]}')
        gs_ok(i, x.get('gs'))
        src = x.get('sources') or []
        if ('y' in x.get('gs', {})) != ('MOEL' in src) or bool(x.get('gs', {}).get('s')) != ('SEOUL' in src):
            err(f'{i}: 출처와 표시가 어긋남 {src} {x.get("gs")}')
        if i.startswith('SMB-S') and 'y' in x.get('gs', {}):
            err(f'{i}: 서울형 전용 id 인데 청년일자리 표시')
    for i, g in marks.items():
        if i not in base:
            err(f'marks: 원자료에 없는 id {i}')
        elif i[:3] not in ('ENT', 'MID'):
            err(f'marks: 대기업·중견기업이 아닌 id {i}')
        if i in ids:
            err(f'marks: 새 기업과 같은 id {i}')
        gs_ok('marks ' + i, g)
        if g.get('s') and i in base and base[i].get('location_sido') != '서울특별시':
            err(f'marks {i}: 서울형인데 소재지가 서울이 아님')
    allg = [x['gs'] for x in comp] + list(marks.values())
    c = meta.get('counts', {})
    real = {'total': len(allg), 'new': len(comp), 'marked': len(marks),
            'youth': sum(1 for g in allg if 'y' in g), 'seoul': sum(1 for g in allg if g.get('s')),
            'both': sum(1 for g in allg if 'y' in g and g.get('s'))}
    for k, v in real.items():
        if c.get(k) != v:
            err(f'meta.counts.{k} {c.get(k)} ≠ 실제 {v}')
    for y, n in {'2024': 533, '2025': 280, '2026': 224}.items():
        if c.get('youth_by_year', {}).get(y) != n:
            err(f'{y}년도 공고 건수 {c.get("youth_by_year", {}).get(y)} ≠ {n}')
        got = sum(1 for g in allg if int(y) in g.get('y', []))
        if got != n:
            err(f'{y}년도 표시 {got} ≠ 공고 {n}')
    if real['seoul'] != 240:
        err(f'서울형 {real["seoul"]} ≠ 240')
    print(f'gangso.json: 새 기업 {len(comp)} · 표시 {len(marks)} · 청년일자리 {real["youth"]} · 서울형 {real["seoul"]} · 둘 다 {real["both"]}')


if __name__ == '__main__':
    main()
    if errors:
        print('\n'.join('✗ ' + e for e in errors))
        sys.exit(1)
    print('✓ 오류 0')
