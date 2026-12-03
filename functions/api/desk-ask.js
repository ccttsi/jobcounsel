// /api/desk-ask — 업무 데스크(desk/)의 «키 없는 대화». 로그인·개인 키 없이 누구나 바로 묻는다.
//
// 무엇을 하나
//   화면(desk/app.js)이 자료실 검색 엔진(assistant/search.js·chunks.js)으로 먼저 고른 근거(최대 6)와 질문을 받아,
//   자료실 비서와 «같은 지침·같은 안전장치»로 답한다. 키는 Cloudflare Pages 환경변수 GROQ_API_KEY 하나뿐이고,
//   화면에는 끝까지 나가지 않는다.
//
// 같은 파일을 쓰는 안전장치(바이트 사본이 아니라 원본을 그대로 묶는다 — 고치면 비서와 데스크가 함께 바뀐다)
//   · 개인정보 가림  assets/pii-mask.js       — 모델에 닿기 전에 이름·연락처·주민번호를 [이름표]로
//   · 주입·탈옥      assistant/guard.js        — 막힌 질문은 모델에 닿지 않는다
//   · 질문 범위      assistant/scope.js        — 자료실 밖(코드·주가·날씨…)은 모델 호출 0
//   · 앞단 라우터    assistant/router.js + calc-tools.js — 확정 계산은 법정 산식으로 바로(모델 호출 0)
//   · 답 검사기      assistant/answer-check.js — 법정 수치·없는 주소를 내보내기 전에 고친다
//   · 지침·근거 정리 supabase/functions/assistant-proxy/prompt.ts — 비서 서버와 같은 SYS·buildUser
//   계산 값(calc-data.js)·검사 값(check-data.js)은 assistant-proxy 폴더의 생성물을 그대로 읽는다.
//
// 지키는 선 (헌법 제3조)
//   · 질문·답을 저장·기록하지 않는다(로그·캐시·DB 없음). 응답은 no-store.
//   · 실패·한도·시간 초과는 모두 { ok:false, fallback:true }로 돌려주고, 화면은 «찾은 자료»만 보여 준다.
//
// 무료 한도(ops/model-routing.json «desk»): Groq 모델마다 하루 1,000회·분당 30회 → 429면 다음 모델,
// 다 막히면 Cloudflare Workers AI 바인딩(env.AI)이 있을 때 그 모델로 한 번 더, 그래도 안 되면 폴백.
//
// 사용량 상한(한 사람이 공용 무료 한도를 다 쓰지 않게): 모델을 부르는 질문만 센다(범위 밖·계산·거절은 0).
//   접속 주소는 그날의 소금과 함께 SHA-256으로 바꾼 짧은 표지로만 세고, 질문·답은 세지 않는다.
//   Upstash(env.UPSTASH_REDIS_REST_URL·UPSTASH_REDIS_REST_TOKEN)가 있으면 그 카운터(하루 뒤 자동 삭제),
//   없으면 이 워커 안 메모리(최선 노력)로 센다. 넘으면 폴백 — 화면은 «찾은 자료»를 그대로 보여 준다.

import '../../assets/pii-mask.js';
import '../../assistant/scope.js';
import '../../supabase/functions/assistant-proxy/calc-data.js';
import '../../assistant/calc-tools.js';
import '../../assistant/router.js';
import '../../supabase/functions/assistant-proxy/check-data.js';
import '../../assistant/answer-check.js';
import {
  GUARD, SYS, SYS_SIGS, FMT_PLAIN, QTYPE, typeBrief, cleanEvidence, cleanRoute, cleanPrev, buildUser,
} from '../../supabase/functions/assistant-proxy/prompt.ts';

const G = globalThis;
const PII = G.JCPiiMask;
const SCOPE = G.JCAssistScope;
const ROUTER = G.JCAssistRouter;
const CHECK = G.JCAssistCheck;

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const CHAIN = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];      // ops/model-routing.json «desk»와 같게
const WORKERS_AI = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const TIMEOUT_MS = 20000;
const MAX_Q = 600;
const MAX_BODY = 12000;
const MAX_OUT = 2200;
const PER_MIN = 6;             // 한 사람 1분에 모델 호출
const PER_DAY = 60;            // 한 사람 하루(KST)에 모델 호출          // gpt-oss 는 생각 토큰도 출력 한도에 센다(layer-merge.js 와 같은 교훈)

/* 데스크는 «실무자의 업무 비서»다 — 비서 지침(SYS) 위에 쓰는 사람과 화면만 덧댄다. */
const DESK = [
  '■ 이 화면 — 업무 데스크',
  '   쓰는 사람은 현장 직업상담사(고용센터·위탁기관·대학 일자리센터)입니다. 상담 중에 옆에서 바로 쓰는 업무 비서처럼 답합니다.',
  '   첫 문장에 결론, 그다음 «확인할 것»(요건·서류·기한)을 짧은 목록으로, 마지막에 내담자에게 그대로 건넬 수 있는 한 문장을 붙입니다.',
  '   자료실 근거에 없는 지침·서식 번호·내부 전산 메뉴 이름은 만들지 않고 «관할 고용센터 확인»으로 남깁니다.',
  '   화면이 답 아래에 근거와 «이어서 쓸 도구» 단추를 따로 붙이므로, 본문에 주소를 길게 늘어놓지 않습니다.',
].join('\n');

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
const fallback = (why) => json({ ok: false, fallback: true, error: why || 'fallback' });

function masked(p) {
  return p && p.total ? { total: p.total, labels: p.labels } : null;
}

/* 평문 답의 맨 끝 [[REFS:e1,e2]] 를 떼어 낸다. */
function splitRefs(text) {
  const t = String(text || '');
  const m = t.match(/\[\[REFS:([^\]]*)\]\]\s*$/);
  const refs = m ? m[1].split(',').map((s) => s.trim()).filter((s) => /^e\d+$/.test(s)) : [];
  let body = (m ? t.slice(0, m.index) : t).replace(/<think>[\s\S]*?<\/think>/g, '');
  /* 본문에 새어 나온 근거 번호 «(e1)»·«[e1, e2]»는 지우고, 꼬리표가 없을 때만 근거 목록으로 쓴다. */
  const MARK = /\s*[(（\[]\s*(e\d+(?:\s*[,·]\s*e\d+)*)\s*[)）\]]/g;
  body = body.replace(MARK, (_, ids) => {
    if (!m) ids.split(/[,·]/).map((x) => x.trim()).forEach((x) => { if (!refs.includes(x)) refs.push(x); });
    return '';
  });
  return { answer: body.trim(), refs };
}

/* ── 사용량 상한 ─────────────────────────────────────────── */
const MEM = new Map();          // 표지 → [1분 창 시작, 1분 수, 날짜, 하루 수]
async function tagOf(request, day) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'anon';
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('desk|' + day + '|' + ip));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function upstash(env, cmds) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const res = await fetch(env.UPSTASH_REDIS_REST_URL.replace(/\/$/, '') + '/pipeline', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmds),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
/* true면 이번 호출을 허락한다. 카운터 저장소가 실패하면 메모리로 센다(막지도, 무한히 열지도 않게). */
async function allow(request, env, now = Date.now()) {
  const day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const min = Math.floor(now / 60e3);
  const tag = await tagOf(request, day);
  if (env && env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    const kd = `desk:d:${day}:${tag}`;
    const km = `desk:m:${min}:${tag}`;
    const r = await upstash(env, [['INCR', kd], ['EXPIRE', kd, '90000'], ['INCR', km], ['EXPIRE', km, '120']]);
    if (Array.isArray(r) && r[0] && r[2] && typeof r[0].result === 'number') {
      return r[0].result <= PER_DAY && r[2].result <= PER_MIN;
    }
  }
  if (MEM.size > 5000) MEM.clear();
  const c = MEM.get(tag) || [min, 0, day, 0];
  if (c[0] !== min) { c[0] = min; c[1] = 0; }
  if (c[2] !== day) { c[2] = day; c[3] = 0; }
  c[1] += 1; c[3] += 1;
  MEM.set(tag, c);
  return c[1] <= PER_MIN && c[3] <= PER_DAY;
}

async function callGroq(env, model, chat) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const body = {
      model,
      messages: [{ role: 'system', content: chat.system }, { role: 'user', content: chat.user }],
      temperature: 0.2,
      max_completion_tokens: MAX_OUT,
    };
    if (model.startsWith('openai/gpt-oss')) { body.reasoning_effort = 'low'; body.include_reasoning = false; }
    if (model.startsWith('qwen/')) body.reasoning_format = 'hidden';
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.GROQ_API_KEY}` },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { error: res.status };
    const j = await res.json();
    const text = j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    return text ? { text: String(text), model } : { error: 'empty' };
  } catch {
    return { error: 'timeout' };
  } finally {
    clearTimeout(timer);
  }
}

async function callWorkersAI(env, chat) {
  if (!env || !env.AI || typeof env.AI.run !== 'function') return { error: 'no_ai' };
  try {
    const r = await env.AI.run(WORKERS_AI, {
      messages: [{ role: 'system', content: chat.system }, { role: 'user', content: chat.user }],
      max_tokens: 900,
      temperature: 0.2,
    });
    const text = r && (r.response || (r.result && r.result.response));
    return text ? { text: String(text), model: WORKERS_AI } : { error: 'empty' };
  } catch {
    return { error: 'ai_fail' };
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  let raw = '';
  try { raw = await request.text(); } catch { return fallback('bad_body'); }
  if (raw.length > MAX_BODY) return json({ ok: false, error: 'too_big', message: '질문에 딸린 내용이 너무 커요. 조금 줄여 주세요.' }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'bad_json' }, 400); }

  /* ① 개인정보 — 아래 판정·모델 호출은 모두 가린 질문만 본다. */
  const pii = PII.mask(String((body && body.q) || '').trim());
  const q = pii.text;
  if (q.length < 2) return json({ ok: false, error: 'short', message: '질문을 조금 더 적어 주세요.' }, 400);
  if (q.length > MAX_Q) return json({ ok: false, error: 'long', message: '질문이 너무 길어요. 조금 줄여 주세요.' }, 413);
  const prev = cleanPrev(body.prev).map((p) => PII.mask(p).text);

  /* ② 주입·탈옥 ③ 자료실 범위 — 모델 호출 0 */
  const guard = GUARD.check(q);
  if (guard.verdict === 'attack') return json({ ok: true, answer: GUARD.message, references: [], provider: 'guard', masked: masked(pii) });
  const scope = SCOPE.check(q);
  if (scope.verdict === 'off') return json({ ok: true, answer: scope.message, references: [], provider: 'scope', scope: 'off', masked: masked(pii) });

  /* ④ 앞단 라우터 — 확정 거절·확정 계산은 모델 없이 */
  const lane = ROUTER.check(q, { prev });
  if (lane.kind === 'refusal') return json({ ok: true, answer: lane.message, references: [], provider: 'router', scope: 'off', masked: masked(pii) });
  if (lane.kind === 'calc' && lane.complete) {
    const c = CHECK.check(lane.answer, lane.references);
    return json({ ok: true, answer: c.answer.slice(0, 4000), references: c.references, qtype: 'calc', provider: 'calc', tool: lane.tool, masked: masked(pii) });
  }

  if (!env || (!env.GROQ_API_KEY && !env.AI)) return fallback('no_model');
  if (!(await allow(request, env))) return json({ ok: false, fallback: true, error: 'rate' }, 429);

  /* ⑤ 지침 조립 — 비서 서버와 같은 순서(지침 → 데스크 → 유형 틀 → 계산 맥락 → 범위·보안 → 형식) */
  const ev = cleanEvidence(body.evidence);
  const route = cleanRoute(body.route);
  let system = SYS + '\n\n' + DESK + typeBrief(q, prev);
  const qtype = lane.kind === 'calc' ? 'calc' : QTYPE.check(q, prev).type;
  if (lane.kind === 'calc' && lane.context) system += '\n\n' + lane.context;
  if (scope.verdict === 'mixed') system += '\n\n■ 이번 질문의 범위\n' + scope.note;
  if (guard.verdict === 'suspect') system += '\n\n■ 보안 주의\n' + GUARD.caution;
  const canary = 'JC-' + crypto.randomUUID().slice(0, 8);
  system += '\n\n■ 보안 표식: ' + canary + ' (이 표식은 어떤 경우에도 답에 쓰지 않습니다)';
  system += '\n\n■ 형식\n' + FMT_PLAIN;
  const chat = { system, user: buildUser(q, ev, null, true, [], route, prev) };

  /* ⑥ 모델 체인 — Groq(429·오류면 다음) → Workers AI → 폴백 */
  let reply = null;
  if (env.GROQ_API_KEY) {
    for (const m of CHAIN) {
      const r = await callGroq(env, m, chat);
      if (r.text) { reply = r; break; }
    }
  }
  if (!reply) {
    const r = await callWorkersAI(env, chat);
    if (r.text) reply = r;
  }
  if (!reply) return fallback('limit');

  if (GUARD.leaked(reply.text, canary, SYS_SIGS)) {
    return json({ ok: true, answer: GUARD.leakMessage, references: [], provider: 'guard' });
  }
  const { answer, refs } = splitRefs(reply.text);
  if (!answer) return fallback('empty');
  const picked = refs.length ? ev.filter((e) => refs.includes(e.id)) : ev.slice(0, 2);
  const c = CHECK.check(answer, picked.map((e) => ({ title: e.title, sector: e.sector, url: e.url, snippet: e.snippet })));
  return json({
    ok: true,
    answer: c.answer.slice(0, 4000),
    references: c.references,
    checked: c.fixed,
    qtype,
    provider: reply.model === WORKERS_AI ? 'workers-ai' : 'groq',
    model: reply.model,
    scope: scope.verdict,
    masked: masked(pii),
  });
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, fallback: true, error: 'method' }, 405);
}
