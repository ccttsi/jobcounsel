// /api/durumodu-sos — 두루모두(DURUMODU) 대표자·인사팀 노무 리스크 SOS Q&A
//
// 무엇을 하나
//   화면(durumodu/app.js)이 사업장 규모(5인 미만/5~9인/10인 이상)와 대표자 실무 질문,
//   위트(WITW) 검색 엔진(assistant/search.js·chunks.js)에서 뽑은 법령·제도 근거(최대 6)를 보내면,
//   Groq(openai/gpt-oss-20b → qwen/qwen3.8-27b) → Workers AI 순으로
//   «핵심 판정 · 실무 조치 3줄 · 참고 법령/조문»을 JSON으로 돌려준다.
//
// 지키는 선 (헌법 제3조 · ops/model-routing.json)
//   · 개인정보 가림(assets/pii-mask.js) + 프롬프트 주입 차단(assistant/guard.js) 선적용
//   · openai/gpt-oss-120b 는 피클 수집 전용이므로 절대 사용하지 않음
//   · 입력·응답 저장 0 (cache-control: no-store, 로그·DB 기록 없음)
//   · 실패·한도 초과·키 미설정 시 { ok: false, fallback: true }로 화면 내장 법령 엔진으로 전환

import '../../assets/pii-mask.js';
import '../../assistant/guard.js';

const G = globalThis;
const PII = G.JCPiiMask;
const GUARD = G.JCAssistGuard;

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const CHAIN = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const WORKERS_AI = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const TIMEOUT_MS = 16000;
const MAX_BODY = 12000;
const MAX_OUT = 1700;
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
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('durumodu|' + day + '|' + ip));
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

const SOS_SYSTEM = [
  '너는 중소기업·스타트업 대표자와 인사 담당자를 돕는 노무 리스크 사전 점검 비서(두루모두)다.',
  '2026년 한국 노동관계법령(최저임금 시급 10,320원 · 월 2,156,880원 기준)과 주어진 위트(WITW) 자료 근거만 바탕으로 답한다.',
  '',
  '절대 규칙',
  '1. 법률 자문·확정 판정이 아니라 «사전 점검 기준과 즉시 확인할 조치»를 차분하고 간결한 임원 브리핑 문체로 정리한다.',
  '2. 주어진 근거에 없는 판례·과태료 금액·조문 번호를 지어내지 않는다. 불확실하면 관할 고용노동청(국번 없이 1350) 또는 공인노무사 확인을 권한다.',
  '3. 사업장 규모(5인 미만 / 5~9인 / 10인 이상)에 따라 달라지는 조항(연차, 가산수당, 취업규칙, 해고 서면통지 등)을 반드시 구분한다.',
  '4. 출력은 반드시 JSON 객체 하나만 반환한다.',
  '형식:',
  '{',
  '  "verdict": "핵심 결론 한 줄 (예: 수습 3개월 미만이면 해고예고수당 예외 가능, 단 정당한 사유·서면 통지 별도 확인)",',
  '  "summary": "대표자가 꼭 알아야 할 법령 기준 요약 (2문장, 160자 이내)",',
  '  "actions": ["즉시 확인할 실무 조치 1", "조치 2", "조치 3"],',
  '  "lawRefs": ["근로기준법 제26조", "근로기준법 제17조"]',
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

async function callGroq(env, model, user) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const payload = {
      model,
      messages: [{ role: 'system', content: SOS_SYSTEM }, { role: 'user', content: user }],
      temperature: 0.2,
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

async function callWorkersAI(env, user) {
  if (!env || !env.AI || typeof env.AI.run !== 'function') return { error: 'no_ai' };
  try {
    const r = await env.AI.run(WORKERS_AI, {
      messages: [{ role: 'system', content: SOS_SYSTEM }, { role: 'user', content: user }],
      max_tokens: 900,
      temperature: 0.2,
    });
    const text = r && (r.response || (r.result && r.result.response));
    const parsed = extractJson(text);
    return parsed ? { data: parsed, model: WORKERS_AI } : { error: 'bad_json' };
  } catch {
    return { error: 'ai_fail' };
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let raw = '';
  try { raw = await request.text(); } catch { return fallback('bad_body'); }
  if (raw.length > MAX_BODY) return json({ ok: false, fallback: true, error: 'too_big' }, 413);

  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, fallback: true, error: 'bad_json' }, 400); }

  const question = clean(body && body.question, 360);
  if (question.length < 3) return json({ ok: false, fallback: true, error: 'short_question' }, 400);

  if (GUARD && typeof GUARD.check === 'function') {
    const g = GUARD.check(question);
    if (g && g.verdict === 'attack') {
      return json({ ok: false, fallback: true, error: 'guard' }, 400);
    }
  }

  if (!((env && env.GROQ_API_KEY) || (env && env.AI))) {
    return fallback('no_provider');
  }

  const okQuota = await allow(request);
  if (!okQuota) return fallback('quota');

  const size = clean(body && body.companySize, 32) || '상시 5~9인';
  const evidence = cleanEvidence(body && body.evidence);
  const evLines = evidence.length
    ? evidence.map((e, i) => `[위트근거${i + 1}] (${e.sector || '자료실'}) ${e.title} — ${e.snippet}`)
    : ['[위트근거] 없음'];

  const user = [
    `사업장 규모: ${size}`,
    `대표자 질문: ${question}`,
    '참고할 위트(WITW) 법령·제도 자료:',
    ...evLines,
  ].join('\n');

  let res = { error: 'no_provider' };
  if (env && env.GROQ_API_KEY) {
    for (const model of CHAIN) {
      res = await callGroq(env, model, user);
      if (res.data) break;
    }
  }
  if (!res.data) res = await callWorkersAI(env, user);
  if (!res.data || !res.data.verdict) return fallback(res.error || 'model_fail');

  const d = res.data;
  return json({
    ok: true,
    provider: res.model,
    verdict: clean(d.verdict, 150),
    summary: clean(d.summary, 240),
    actions: (Array.isArray(d.actions) ? d.actions : []).slice(0, 4).map((a) => clean(a, 140)).filter(Boolean),
    lawRefs: (Array.isArray(d.lawRefs) ? d.lawRefs : []).slice(0, 5).map((l) => clean(l, 60)).filter(Boolean),
  });
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, fallback: true, error: 'method' }, 405);
}
