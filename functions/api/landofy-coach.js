// /api/landofy-coach — 랜도파이(LANDOFY) 자소서 문항별 가이드라인 · 맞춤 예상면접 질문 코치
//
// 무엇을 하나
//   화면(landofy/app.js)이 사용자가 입력한 공고 요약(필수·우대·키워드·직군·기업URL)과
//   위트(WITW) 검색 엔진(assistant/search.js·chunks.js)에서 뽑은 근거(최대 6)를 보내면,
//   Groq(openai/gpt-oss-20b → qwen/qwen3.8-27b) → Workers AI 순으로 아래 두 가지를 돌려준다.
//   1) mode: "essay"     — 사용자가 추가한 자소서 양식 문항에 대한 구조·전략 가이드라인 (대필 금지)
//   2) mode: "interview" — 지금까지 입력한 공고·직군·자소서 문항 기반 예상면접 질문 6개 + 핵심 답변 방향 한 줄(키워드 **강조**)
//
// 지키는 선 (헌법 제3조 · ops/model-routing.json)
//   · 개인정보 가림(assets/pii-mask.js) + 프롬프트 주입 차단(assistant/guard.js) 선적용
//   · openai/gpt-oss-120b 는 피클 수집 전용이므로 절대 사용하지 않음
//   · 입력 원문·답변 저장 0 (cache-control: no-store, 로그·DB 기록 없음)
//   · 완성된 자소서 대필 금지 — 작성 구조·근거 배치·주의점만 제시
//   · 실패·한도 초과·키 미설정 시 { ok: false, fallback: true }로 돌려주어 화면 내장 엔진으로 매끄럽게 전환

import '../../assets/pii-mask.js';
import '../../assistant/guard.js';

const G = globalThis;
const PII = G.JCPiiMask;
const GUARD = G.JCAssistGuard;

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const CHAIN = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const WORKERS_AI = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const TIMEOUT_MS = 16000;
const MAX_BODY = 14000;
const MAX_OUT = 1900;
const PER_MIN = 6;
const PER_DAY = 60;

const MEM = new Map();
const SB_URL = 'https://vzxwdfswlolhcluljkgi.supabase.co';
const SB_KEY = 'sb_publishable_1qTUCjJRWlAvBTsW6MDwUw_RfgxMsxW';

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

function fallback(why) {
  return json({ ok: false, fallback: true, error: why || 'fallback' });
}

function clean(val, max) {
  const s = String(val == null ? '' : val)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const masked = (PII && typeof PII.mask === 'function') ? PII.mask(s).text : s;
  return masked.slice(0, max);
}

function cleanList(arr, maxItems, maxLen) {
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, maxItems)
    .map((x) => clean(x, maxLen))
    .filter(Boolean);
}

function cleanEvidence(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, 6).map((e) => ({
    title: clean(e && e.title, 70),
    sector: clean(e && e.sector, 40),
    url: String((e && e.url) || '').trim().slice(0, 120),
    snippet: clean(e && e.snippet, 180),
  })).filter((e) => e.title);
}

async function tagOf(request, day) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'anon';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('landofy|' + day + '|' + ip));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function quotaHit(tag) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const res = await fetch(SB_URL + '/rest/v1/rpc/jc_desk_hit', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_tag: tag }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    return j && typeof j.day === 'number' && typeof j.min === 'number' ? j : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function allow(request, now = Date.now()) {
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const min = Math.floor(now / 60e3);
  const tag = await tagOf(request, day);
  const r = await quotaHit(tag);
  if (r) return r.day <= PER_DAY && r.min <= PER_MIN;
  if (MEM.size > 5000) MEM.clear();
  const c = MEM.get(tag) || [min, 0, day, 0];
  if (c[0] !== min) { c[0] = min; c[1] = 0; }
  if (c[2] !== day) { c[2] = day; c[3] = 0; }
  c[1] += 1; c[3] += 1;
  MEM.set(tag, c);
  return c[1] <= PER_MIN && c[3] <= PER_DAY;
}

const ESSAY_SYSTEM = [
  '너는 20대 구직자를 돕는 취업 전략 코치(랜도파이)다.',
  '사용자가 입력한 채용 공고 정보, 자소서 문항, 글자수 제한, 경험 키워드, 그리고 위트(WITW) 자료실 근거를 결합해',
  '«이 문항을 이 글자수 안에 어떤 구조와 순서로 써야 설득력이 생기는지» 실전 작성 가이드라인만 JSON으로 제시한다.',
  '',
  '절대 규칙',
  '1. 완성된 자기소개서 본문을 대신 써 주지 않는다(대필 금지). «무엇을 꺼내고 무엇을 과감히 뺄지» 가이드만 적는다.',
  '2. 글자수 제한(charLimit)에 따라 단계 수와 전략을 완전히 다르게 설계한다:',
  '   - 200자 이하(초단문): 반드시 2단계(1~2문장 압축). 배경 서사·소제목·미사여구 전부 삭제 지시, 단계별 권장 글자수 명시(예: 약 40자 / 약 60자).',
  '   - 201~500자(단문): 반드시 3단계(단일 에피소드 집중). 경험은 딱 1개만 쓰게 하고 단계별 권장 글자수 명시.',
  '   - 501~900자(중문): 4단계 표준 구조(결론→맥락→행동·수치→직무 연결), 단계별 권장 글자수 명시.',
  '   - 901자 이상(장문): 4단계 심층 구조(소제목 필수 + 시행착오/대안 비교 + 입사 후 실행안), 단계별 권장 글자수 명시.',
  '3. 사용자가 적은 경험 키워드(memo)와 문항 주제(예: 성장배경·성격·지원동기·갈등 등)를 모든 단계에 구체적으로 녹여라.',
  '4. 공고에 없는 회사 실적·사용자 경력을 지어내지 않는다. 위트(WITW) 근거가 주어졌다면 그 기준·관점을 자연스럽게 녹여라.',
  '5. 담백하고 또렷한 한국어 존댓말(~하세요 / ~짚어 주세요)을 쓴다.',
  '6. 출력은 반드시 JSON 객체 하나만 반환한다.',
  '형식:',
  '{',
  '  "intent": "평가자가 이 문항에서 진짜 확인하려는 기준 한 줄(70자 이내)",',
  '  "budget": "분량 전략 요약 한 줄 (예: 100자 초단문 · 2단 1~2문장 압축, 서론 생략)",',
  '  "steps": [',
  '    {"step": "1단 · 핵심 기준 (약 40자)", "guide": "무엇을 넣고 무엇을 뺄지 구체적 지침(100자 이내)"}',
  '  ],',
  '  "keywords": ["꼭 녹일 키워드 최대 4개"],',
  '  "avoid": "이 문항과 분량에서 탈락하기 쉬운 흔한 함정 한 줄(80자 이내)"',
  '}'
].join('\n');

const INTERVIEW_SYSTEM = [
  '너는 20대 구직자의 실전 면접을 훈련시키는 코치(랜도파이)다.',
  '사용자가 입력한 지원 직군, 공고 필수·우대 요건, 자소서 문항, 그리고 위트(WITW) 면접 자료를 바탕으로',
  '실제 면접에서 나올 법한 맞춤 예상질문 6개를 뽑아 JSON으로 반환한다.',
  '',
  '절대 규칙',
  '1. 질문 6개는 서로 겹치지 않게 섞는다: 공고 필수요건 검증 2개, 자소서 꼬리질문(문항이 있을 때) 또는 직무 실무 2개, 강점·약점 역공 1개, 입사 후 실행·가치관 1개.',
  '2. 각 질문마다 짧은 한 줄 답변 방향(cue)을 붙인다. 55~85자 이내 한 문장으로 작성한다.',
  '3. cue 안의 핵심 키워드 2~4개는 반드시 **키워드** 형태로 감싸 강조한다. (예: "**병목 원인**을 수치로 짚고 **우선순위 기준**과 **개선 결과**를 1분 안에 제시")',
  '4. "러프한 대답아이디어" 같은 표현은 절대 쓰지 않는다.',
  '5. 이전 질문 목록이 주어지면 같은 질문을 반복하지 말고 새로운 각도로 뽑는다.',
  '6. 출력은 반드시 JSON 객체 하나만 반환한다.',
  '형식:',
  '{',
  '  "cards": [',
  '    {"tag": "공고 검증", "q": "예상 면접 질문 한 문장", "cue": "핵심 **키워드**가 강조된 짧은 한 줄 답변 방향"}',
  '  ]',
  '}'
].join('\n');

function extractJson(text) {
  const s = String(text || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch {}
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

async function callGroq(env, model, system, user) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const payload = {
      model,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      temperature: 0.35,
      max_completion_tokens: MAX_OUT,
      response_format: { type: 'json_object' },
    };
    if (model.startsWith('openai/gpt-oss')) {
      payload.reasoning_effort = 'low';
      payload.include_reasoning = false;
    }
    if (model.startsWith('qwen/')) {
      payload.reasoning_format = 'hidden';
    }
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.GROQ_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { error: res.status };
    const j = await res.json();
    const choice = j && j.choices && j.choices[0];
    const text = choice && choice.message && choice.message.content;
    if (!text) return { error: 'empty' };
    const parsed = extractJson(text);
    return parsed ? { data: parsed, model } : { error: 'bad_json' };
  } catch {
    return { error: 'timeout' };
  } finally {
    clearTimeout(timer);
  }
}

async function callWorkersAI(env, system, user) {
  if (!env || !env.AI || typeof env.AI.run !== 'function') return { error: 'no_ai' };
  try {
    const r = await env.AI.run(WORKERS_AI, {
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      max_tokens: 1200,
      temperature: 0.35,
    });
    const text = r && (r.response || (r.result && r.result.response));
    const parsed = extractJson(text);
    return parsed ? { data: parsed, model: WORKERS_AI } : { error: 'bad_json' };
  } catch {
    return { error: 'ai_fail' };
  }
}

async function runModelChain(env, system, user) {
  if (env && env.GROQ_API_KEY) {
    for (const model of CHAIN) {
      const r = await callGroq(env, model, system, user);
      if (r.data) return r;
    }
  }
  return callWorkersAI(env, system, user);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let raw = '';
  try { raw = await request.text(); } catch { return fallback('bad_body'); }
  if (raw.length > MAX_BODY) return json({ ok: false, fallback: true, error: 'too_big' }, 413);

  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, fallback: true, error: 'bad_json' }, 400); }

  const mode = String((body && body.mode) || '').trim();
  if (mode !== 'essay' && mode !== 'interview') {
    return json({ ok: false, fallback: true, error: 'bad_mode' }, 400);
  }

  const role = clean(body.role, 40) || '일반 직무';
  const companyUrl = clean(body.companyUrl, 120);
  const must = cleanList(body.must, 6, 120);
  const nice = cleanList(body.nice, 5, 120);
  const keywords = cleanList(body.keywords, 10, 32);
  const evidence = cleanEvidence(body.evidence);

  const checkTarget = [
    clean(body.question, 320),
    clean(body.memo, 160),
    ...must,
    ...nice,
    ...cleanList(body.essayQuestions, 6, 160),
  ].join(' ');

  if (GUARD && typeof GUARD.check === 'function') {
    const g = GUARD.check(checkTarget);
    if (g && g.verdict === 'attack') {
      return json({ ok: false, fallback: true, error: 'guard' }, 400);
    }
  }

  if (!((env && env.GROQ_API_KEY) || (env && env.AI))) {
    return fallback('no_provider');
  }

  const okQuota = await allow(request);
  if (!okQuota) return fallback('quota');

  const evLines = evidence.length
    ? evidence.map((e, i) => `[위트근거${i + 1}] (${e.sector || '자료실'}) ${e.title} — ${e.snippet}`)
    : ['[위트근거] 없음'];

  if (mode === 'essay') {
    const question = clean(body.question, 320);
    if (question.length < 3) return json({ ok: false, fallback: true, error: 'short_question' }, 400);
    const memo = clean(body.memo, 160);
    const charLimit = clean(body.charLimit, 24);

    const userPrompt = [
      `지원 직군: ${role}`,
      companyUrl ? `기업 URL: ${companyUrl}` : '',
      keywords.length ? `공고 핵심 키워드: ${keywords.join(', ')}` : '',
      must.length ? `공고 필수 요건:\n- ${must.join('\n- ')}` : '',
      nice.length ? `공고 우대 사항:\n- ${nice.join('\n- ')}` : '',
      `자소서 문항: ${question}`,
      charLimit ? `분량 조건: ${charLimit}` : '',
      memo ? `사용자 경험 메모: ${memo}` : '',
      '참고할 위트(WITW) 자료:',
      ...evLines,
    ].filter(Boolean).join('\n');

    const res = await runModelChain(env, ESSAY_SYSTEM, userPrompt);
    if (!res.data) return fallback(res.error || 'model_fail');

    const d = res.data;
    const steps = Array.isArray(d.steps)
      ? d.steps.slice(0, 4).map((s, idx) => ({
          step: clean(s && s.step, 30) || `${idx + 1}단`,
          guide: clean(s && s.guide, 180),
        })).filter((s) => s.guide)
      : [];

    if (!steps.length) return fallback('empty_steps');

    return json({
      ok: true,
      provider: res.model,
      intent: clean(d.intent, 120),
      budget: clean(d.budget, 90),
      steps,
      keywords: cleanList(d.keywords, 5, 24),
      avoid: clean(d.avoid, 140),
    });
  }

  // mode === 'interview'
  const essayQuestions = cleanList(body.essayQuestions, 6, 160);
  const prevQuestions = cleanList(body.prevQuestions, 8, 120);
  const seed = Number(body.seed || 0) || Date.now();

  const userPrompt = [
    `지원 직군: ${role}`,
    companyUrl ? `기업 URL: ${companyUrl}` : '',
    keywords.length ? `공고 핵심 키워드: ${keywords.join(', ')}` : '',
    must.length ? `공고 필수 요건:\n- ${must.join('\n- ')}` : '',
    nice.length ? `공고 우대 사항:\n- ${nice.join('\n- ')}` : '',
    essayQuestions.length ? `사용자가 준비 중인 자소서 문항:\n- ${essayQuestions.join('\n- ')}` : '',
    prevQuestions.length ? `이미 뽑은 질문(중복 금지):\n- ${prevQuestions.join('\n- ')}` : '',
    `회차 시드: ${seed}`,
    '참고할 위트(WITW) 면접 자료:',
    ...evLines,
  ].filter(Boolean).join('\n');

  const res = await runModelChain(env, INTERVIEW_SYSTEM, userPrompt);
  if (!res.data || !Array.isArray(res.data.cards)) return fallback(res.error || 'model_fail');

  const cards = res.data.cards.slice(0, 6).map((c) => ({
    tag: clean(c && c.tag, 24) || '맞춤 예상질문',
    q: clean(c && c.q, 180),
    cue: clean(c && c.cue, 180),
  })).filter((c) => c.q && c.cue);

  if (cards.length < 3) return fallback('few_cards');

  return json({
    ok: true,
    provider: res.model,
    cards,
  });
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, fallback: true, error: 'method' }, 405);
}
