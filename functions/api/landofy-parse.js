// /api/landofy-parse — 랜도파이(LANDOFY) 채용공고 URL·본문 분석 엔드포인트
//
// 무엇을 하나
//   사용자가 Track 01에 입력한 채용공고 URL(Jina Reader로 읽기) 또는 공고 본문을 받아
//   지원 직군(dev/pm/design/counsel), 직무명, 필수 자격(must), 우대 사항(nice), 핵심 키워드를 구조화한다.
//
// 지키는 선 (헌법 제3조 · ops/ROLES.md)
//   · 사설 IP·내부망 URL(SSRF) 엄격 차단 — 공개 https:// 주소만 허용
//   · 개인정보 마스킹(assets/pii-mask.js) + 주입 차단(assistant/guard.js) 선적용
//   · 원문·응답 저장 0 (cache-control: no-store)
//   · openai/gpt-oss-120b 사용 금지 — openai/gpt-oss-20b → qwen/qwen3.8-27b → 내장 규칙 파서 폴백

import '../../assets/pii-mask.js';
import '../../assistant/guard.js';

const G = globalThis;
const PII = G.JCPiiMask;
const GUARD = G.JCAssistGuard;

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const PROXY = 'https://vzxwdfswlolhcluljkgi.supabase.co/functions/v1/assistant-proxy';
const CHAIN = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const FETCH_TIMEOUT = 11000;
const GROQ_TIMEOUT = 13000;
const BYOK_TIMEOUT = 22000;
const MAX_BODY = 16000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

// 채용담당자 정보·연락처·이메일·개인정보·민감정보 줄을 원천 제거한다(읽지도·전달하지도 않음).
const RECRUITER_LINE_RE = /(?:채용\s*담당자|인사\s*담당자|담당자\s*명|담당자\s*정보|담당자\s*연락처|담당자\s*이메일|문의처|전화번호|휴대폰|핸드폰|팩스|FAX|E-?mail|이메일|대표자\s*명|사업자\s*등록\s*번호|주민등록번호|계좌번호)/i;

function stripRecruiterPii(raw) {
  const lines = String(raw == null ? '' : raw)
    .replace(/<[^>]*>/g, ' ')
    .split(/\r?\n/)
    .filter((line) => !RECRUITER_LINE_RE.test(line));
  let s = lines.join('\n')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '')
    .replace(/\b(?:01[016789]|02|0[3-9]\d|070|1[568]\d{2})[-.\s)]*\d{3,4}[-.\s]*\d{4}\b/g, '')
    .replace(/\b\d{6}-?[1-4]\d{6}\b/g, '')
    .replace(/\b\d{3}-\d{2}-\d{5}\b/g, '');
  if (PII && typeof PII.mask === 'function') s = PII.mask(s).text;
  return s;
}

function clean(v, max) {
  const s = stripRecruiterPii(v).replace(/\s+/g, ' ').trim();
  return s.slice(0, max);
}

function isPublicHttpsUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (u.protocol !== 'https:') return false;
    const h = (u.hostname || '').toLowerCase();
    if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return false;
    if (h.includes(':')) return false;
    return h.includes('.');
  } catch {
    return false;
  }
}

async function fetchViaJina(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT);
  try {
    const res = await fetch('https://r.jina.ai/' + url, {
      method: 'GET',
      signal: ctrl.signal,
      headers: {
        accept: 'text/plain',
        'x-return-format': 'markdown',
      },
    });
    if (!res.ok) return '';
    const txt = await res.text();
    return clean(txt, 6500);
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

function detectRole(text) {
  const s = String(text || '');
  if (/직업상담|고용24|국민취업|내일배움|고용서비스|취업지원|상담사/.test(s)) return 'counsel';
  if (/UI\/UX|프로덕트\s*디자이너|UX\s*디자인|Figma|시각\s*디자인|브랜드\s*디자인/i.test(s)) return 'design';
  if (/서비스\s*기획|프로덕트\s*매니저|\bPM\b|\bPO\b|요구사항\s*정의|화면\s*설계|리텐션/i.test(s)) return 'pm';
  return 'dev';
}

function fallbackParse(text) {
  const safe = clean(text, 6500);
  const lines = safe.split(/(?:\r?\n|•|▪|▶| - )+/).map((l) => l.trim()).filter((l) => l.length >= 4);
  const must = [];
  const nice = [];
  let mode = 'must';
  for (const line of lines) {
    if (/우대|가점|선호|nice\s*to/i.test(line)) { mode = 'nice'; continue; }
    if (/필수|자격|요건|담당\s*업무|must/i.test(line)) { mode = 'must'; continue; }
    const c = line.replace(/^[-•*·\d.)\s]+/, '').trim().slice(0, 120);
    if (c.length < 6) continue;
    if (mode === 'nice' && nice.length < 5) nice.push(c);
    else if (mode === 'must' && must.length < 6) must.push(c);
  }
  const kwRe = /(React|TypeScript|JavaScript|HTML|CSS|Python|SQL|Git|API|UI\/UX|Figma|프로토타이핑|접근성|리서치|지표|전환율|직업상담사|고용24|국민취업지원제도|노동법|고용보험|협업|포트폴리오|면접|데이터|Java|Spring|Node\.js|AWS|마케팅|콘텐츠|GA4|Notion)/gi;
  const kws = [];
  let m;
  while ((m = kwRe.exec(safe)) !== null) {
    if (!kws.includes(m[1])) kws.push(m[1]);
    if (kws.length >= 10) break;
  }
  const role = detectRole(safe);
  const roleTitles = {
    dev: '프론트엔드·웹 개발자',
    pm: '서비스 기획·PM',
    design: '프로덕트·UI/UX 디자이너',
    counsel: '직업상담사·고용서비스',
  };
  return {
    role,
    jobTitle: roleTitles[role],
    company: '',
    must,
    nice,
    keywords: kws,
    summary: must[0] ? `핵심 요건 ${must.length}건 · 우대 ${nice.length}건 추출 완료` : '입력된 공고에서 핵심 요건을 정리했습니다.',
  };
}

const PARSE_SYSTEM = [
  '너는 한국의 채용공고를 구조화하는 분석기다.',
  '주어진 채용공고 텍스트(또는 웹페이지 본문)에서 아래 항목만 JSON으로 정확히 추출한다.',
  '규칙:',
  '1. 본문에 없는 자격·회사명·수치를 지어내지 않는다.',
  '2. role은 반드시 "dev", "pm", "design", "counsel" 중 가장 가까운 하나를 고른다.',
  '3. must(필수 자격·주요 업무) 최대 5개, nice(우대 사항) 최대 4개, keywords(핵심 직무 키워드) 최대 8개.',
  '4. companyBrief에는 공고 본문에서 읽히는 기업의 사업 분야·팀 방향·원하는 인재상 연결 포인트를 2문장(130자 이내)으로 정리한다.',
  '5. 채용담당자 성명·연락처·이메일·대표자명·개인정보·민감정보는 절대 읽거나 포함하지 않는다.',
  '6. 각 항목은 한 줄(80자 이내)로 간결하게 다듬는다.',
  '7. 출력은 JSON 객체 하나만 반환한다:',
  '{"role":"dev","jobTitle":"지원 직무명(30자 이내)","company":"기업명(없으면 빈 문자열)","companyBrief":"기업 사업·방향·인재상 연결 포인트(130자 이내)","must":["..."],"nice":["..."],"keywords":["..."],"summary":"공고 핵심 한 줄 요약(60자 이내)"}'
].join('\n');

async function byokCompanyContext(token, company, jobTitle, url) {
  if (!token || (!company && !jobTitle)) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), BYOK_TIMEOUT);
  try {
    const q = [
      company ? `기업명: ${company}` : '',
      jobTitle ? `지원 직무: ${jobTitle}` : '',
      url ? `채용공고 출처: ${url.slice(0, 120)}` : '',
      '이 기업의 최근 사업 방향, 핵심 서비스/제품, 인재상 중 지원자가 자기소개서 마지막 문단에 연결할 수 있는 사실 기반 포인트 2~3줄만 간결하게 정리해 주세요.'
    ].filter(Boolean).join(' / ');
    const res = await fetch(PROXY, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        action: 'ask',
        session_token: token,
        question: q,
        evidence: [],
      }),
    });
    if (!res.ok) return null;
    const j = await res.json().catch(() => null);
    if (!j || j.ok === false || !j.answer) return null;
    return clean(j.answer, 320);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractJson(text) {
  const s = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch {}
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

async function parseWithGroq(env, text) {
  if (!env || !env.GROQ_API_KEY) return null;
  for (const model of CHAIN) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), GROQ_TIMEOUT);
    try {
      const payload = {
        model,
        messages: [
          { role: 'system', content: PARSE_SYSTEM },
          { role: 'user', content: '채용공고 원문:\n' + text.slice(0, 5000) },
        ],
        temperature: 0.15,
        max_completion_tokens: 1300,
        response_format: { type: 'json_object' },
      };
      if (model.startsWith('openai/gpt-oss')) { payload.reasoning_effort = 'low'; payload.include_reasoning = false; }
      if (model.startsWith('qwen/')) payload.reasoning_format = 'hidden';
      const res = await fetch(GROQ_ENDPOINT, {
        method: 'POST',
        signal: ctrl.signal,
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) continue;
      const j = await res.json();
      const content = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      const d = extractJson(content);
      if (d && (Array.isArray(d.must) || d.jobTitle)) return d;
    } catch {
      continue;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let raw = '';
  try { raw = await request.text(); } catch { return json({ ok: false, fallback: true }, 400); }
  if (raw.length > MAX_BODY) return json({ ok: false, fallback: true, error: 'too_big' }, 413);

  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, fallback: true, error: 'bad_json' }, 400); }

  const url = String((body && body.url) || '').trim();
  let text = clean(body && body.text, 6500);
  let source = 'text';

  if (url && !text) {
    if (!isPublicHttpsUrl(url)) {
      return json({ ok: false, fallback: true, error: 'invalid_url', message: '공개 https:// 채용공고 주소만 읽을 수 있습니다.' }, 400);
    }
    const fetched = await fetchViaJina(url);
    const looksBlocked = !fetched || fetched.length < 40 || (
      fetched.length < 900 &&
      /(?:access\s*denied|403\s*forbidden|cloudflare|captcha|verify\s*you\s*are\s*human|bot\s*detection|비정상적인\s*접근|접근이\s*차단|보안\s*문자|로그인이\s*필요합니다|권한이\s*없습니다)/i.test(fetched)
    );
    if (looksBlocked) {
      return json({
        ok: false,
        blocked: true,
        fallback: true,
        error: 'fetch_blocked',
        message: '해당 채용 사이트의 보안·접근 규정(robots.txt·봇 차단 등)상 URL 자동 읽기가 막혀 있습니다. 주요 채용 포털(잡코리아·사람인·고용24 등)은 자동 수집이 제한되므로, 공고 내용을 직접 입력·붙여넣기 하거나 화면을 캡처해 이미지로 올려 주세요.'
      });
    }
    text = fetched;
    source = 'url';
  }

  if (text.length < 10) {
    return json({ ok: false, fallback: true, error: 'empty', message: '공고 본문이나 공개 URL을 입력해 주세요.' }, 400);
  }

  if (GUARD && typeof GUARD.check === 'function') {
    const g = GUARD.check(text);
    if (g && g.verdict === 'attack') {
      return json({ ok: false, fallback: true, error: 'guard' }, 400);
    }
  }

  const ai = await parseWithGroq(env, text);
  const base = fallbackParse(text);
  const validRoles = ['dev', 'pm', 'design', 'counsel'];
  const role = (ai && validRoles.includes(ai.role)) ? ai.role : base.role;
  const company = clean((ai && ai.company) || '', 40);
  const jobTitle = clean((ai && ai.jobTitle) || base.jobTitle, 40);
  let companyBrief = clean((ai && ai.companyBrief) || '', 260);
  let byokUsed = false;

  const token = String((body && body.session) || '').slice(0, 200);
  if (/^[A-Za-z0-9._-]{20,}$/.test(token) && (company || jobTitle)) {
    const byokAns = await byokCompanyContext(token, company, jobTitle, url);
    if (byokAns) {
      companyBrief = byokAns;
      byokUsed = true;
    }
  }

  return json({
    ok: true,
    source,
    byok: byokUsed,
    role,
    jobTitle,
    company,
    companyBrief,
    must: (ai && Array.isArray(ai.must) && ai.must.length ? ai.must : base.must).slice(0, 6).map((x) => clean(x, 120)).filter(Boolean),
    nice: (ai && Array.isArray(ai.nice) && ai.nice.length ? ai.nice : base.nice).slice(0, 5).map((x) => clean(x, 120)).filter(Boolean),
    keywords: (ai && Array.isArray(ai.keywords) && ai.keywords.length ? ai.keywords : base.keywords).slice(0, 10).map((x) => clean(x, 32)).filter(Boolean),
    summary: clean((ai && ai.summary) || base.summary, 90),
    extractedText: source === 'url' ? text.slice(0, 1800) : '',
  });
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, fallback: true, error: 'method' }, 405);
}
