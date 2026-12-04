// /api/scrap-insight — 로그인 사용자 전용 모아보기(Today's Briefing · Emerging Industry · Job Outlook) AI 통합 인사이트 요약
//
// 무엇을 하나
//   사용자가 계정에 스크랩해 둔 기사(최대 12건)와 분석 렌즈·추가 질문을 받아
//   기사들을 꿰뚫는 핵심 논점, 인과·흐름, 기사 간 숨은 연결고리, 놓치기 쉬운 변수·반론, 실전 시사점을 통합 요약한다.
//
// 지키는 선 (헌법 제3조 · ops/model-routing.json)
//   · 로그인 세션 토큰 검증 필수 (비로그인 요청 차단)
//   · 개인정보 가림(assets/pii-mask.js) + 프롬프트 주입 차단(assistant/guard.js) 선적용
//   · openai/gpt-oss-120b 는 피클 수집 전용이므로 절대 사용하지 않음
//   · 입력·응답 저장 0 (cache-control: no-store, DB·로그 기록 없음)

import '../../assets/pii-mask.js';
import '../../assistant/guard.js';

const G = globalThis;
const PII = G.JCPiiMask;
const GUARD = G.JCAssistGuard;

const ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const CHAIN = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];
const WORKERS_AI = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const TIMEOUT_MS = 20000;
const MAX_BODY = 24000;
const MAX_OUT = 2200;
const PER_MIN = 5;
const PER_DAY = 50;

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

function clean(val, max) {
  const s = String(val == null ? '' : val)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const masked = (PII && typeof PII.mask === 'function') ? PII.mask(s).text : s;
  return masked.slice(0, max);
}

function checkRate(ip) {
  const now = Date.now();
  const rec = MEM.get(ip) || { min: [], day: [] };
  rec.min = rec.min.filter((t) => now - t < 60000);
  rec.day = rec.day.filter((t) => now - t < 86400000);
  if (rec.min.length >= PER_MIN || rec.day.length >= PER_DAY) return false;
  rec.min.push(now);
  rec.day.push(now);
  MEM.set(ip, rec);
  return true;
}

async function verifySession(token) {
  if (!token || typeof token !== 'string' || token.length < 16 || token.length > 256) return false;
  try {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/jc_pull`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: SB_KEY },
      body: JSON.stringify({ p_token: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) return false;
    const j = await r.json().catch(() => ({}));
    return !j.error;
  } catch {
    return false;
  }
}

const LENS_GUIDE = {
  thread: '여러 기사를 하나로 관통하는 거시 논점, 인과적 흐름, 서로 다른 분야 기사 사이의 숨은 연결고리를 중심으로 통합하라.',
  career: '직업상담사·구직자 관점에서 커리어 전략, 유망·전환 직무, 상담 현장에서 내담자에게 던질 핵심 질문 중심으로 통합하라.',
  cross: '거시 고용 동향(Today’s Briefing), 신산업 변화(Emerging Industry), 일자리 전망(Job Outlook)을 교차 분석해 기술·직무 수요 이동을 도출하라.',
};

function buildPrompts(items, lens, focus) {
  const lensText = LENS_GUIDE[lens] || LENS_GUIDE.thread;
  const sys = [
    '너는 한국 노동시장·신산업·일자리 전망을 입체적으로 통합 분석하는 시니어 리서치 에디터다.',
    '사용자가 스크랩한 여러 기사를 단순 나열하지 말고, 기사들을 하나로 꿰뚫는 논점·시야·논리적 흐름을 구조화해라.',
    `분석 렌즈: ${lensText}`,
    '원문에 없는 수치나 사실은 지어내지 말고, 제시된 기사 내용의 조합과 논리적 연결에만 근거해 작성해라.',
    '반드시 아래 JSON 스키마만 출력하고 마크다운 코드펜스나 부가 설명은 넣지 마라:',
    '{"headline":"전체 기사를 관통하는 핵심 논점 한 줄(35자 이내)","thesis":"기사들을 하나로 묶어 본 거시 시야와 핵심 통찰(2~3문장)","flow":[{"step":"흐름 단계 제목","detail":"인과·전개 설명(1~2문장)"}],"connections":[{"pair":"기사 번호·제목 조합","insight":"두 기사가 만나는 숨은 연결고리와 의미"}],"blindspots":["놓치기 쉬운 변수·반론·전제조건(2~3개)"],"actions":["상담·커리어·의사결정에 바로 쓸 실전 시사점 또는 다음 질문(3개)"]}',
  ].join('\n');

  const lines = items.map((it, i) => {
    const num = String(i + 1).padStart(2, '0');
    return `[${num}] (${it.secName} · ${it.date}${it.cat ? ' · ' + it.cat : ''}) ${it.title}\n요약: ${it.summary}`;
  });
  let usr = `아래 ${items.length}건의 스크랩 기사를 통합 분석해 JSON으로 답해 줘.\n\n${lines.join('\n\n')}`;
  if (focus) usr += `\n\n사용자 추가 관점/질문: ${focus}`;
  return { sys, usr };
}

function parseJson(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    const obj = JSON.parse(m[0]);
    if (!obj || typeof obj !== 'object') return null;
    if (!obj.headline && !obj.thesis) return null;
    return {
      headline: String(obj.headline || '').slice(0, 120),
      thesis: String(obj.thesis || '').slice(0, 600),
      flow: Array.isArray(obj.flow)
        ? obj.flow.slice(0, 5).map((x) => ({
            step: String((x && x.step) || '').slice(0, 80),
            detail: String((x && x.detail) || '').slice(0, 260),
          })).filter((x) => x.step || x.detail)
        : [],
      connections: Array.isArray(obj.connections)
        ? obj.connections.slice(0, 5).map((x) => ({
            pair: String((x && x.pair) || '').slice(0, 120),
            insight: String((x && x.insight) || '').slice(0, 280),
          })).filter((x) => x.pair || x.insight)
        : [],
      blindspots: Array.isArray(obj.blindspots)
        ? obj.blindspots.slice(0, 4).map((x) => String(x || '').slice(0, 220)).filter(Boolean)
        : [],
      actions: Array.isArray(obj.actions)
        ? obj.actions.slice(0, 4).map((x) => String(x || '').slice(0, 220)).filter(Boolean)
        : [],
    };
  } catch {
    return null;
  }
}

async function callGroq(apiKey, model, sys, usr) {
  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: MAX_OUT,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: usr },
      ],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!r.ok) return null;
  const j = await r.json().catch(() => null);
  return j && j.choices && j.choices[0] && j.choices[0].message ? j.choices[0].message.content : null;
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  if (!checkRate(ip)) return json({ ok: false, error: '잠시 요청이 많아요. 1분 뒤에 다시 시도해 주세요.' }, 429);

  const rawText = await request.text();
  if (rawText.length > MAX_BODY) return json({ ok: false, error: '선택한 기사 분량이 너무 큽니다. 12건 이내로 골라 주세요.' }, 413);

  let body;
  try { body = JSON.parse(rawText); } catch { return json({ ok: false, error: '잘못된 요청 형식입니다.' }, 400); }

  const token = request.headers.get('x-jc-session') || body.token || '';
  const authed = await verifySession(token);
  if (!authed) return json({ ok: false, auth: true, error: '로그인이 필요한 기능입니다. 계정에 로그인한 뒤 다시 시도해 주세요.' }, 401);

  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 12) : [];
  if (!rawItems.length) return json({ ok: false, error: '분석할 스크랩 기사를 1건 이상 골라 주세요.' }, 400);

  const items = rawItems.map((x) => ({
    secName: clean(x.secName || x.sec || '브리핑', 40),
    date: clean(x.date || '', 20),
    cat: clean(x.cat || '', 40),
    title: clean(x.title || '', 160),
    summary: clean(x.summary || '', 550),
  })).filter((x) => x.title);

  const lens = ['thread', 'career', 'cross'].includes(body.lens) ? body.lens : 'thread';
  const focus = clean(body.focus || '', 180);

  if (GUARD && typeof GUARD.check === 'function') {
    const g = GUARD.check(focus + ' ' + items.map((i) => i.title).join(' '));
    if (g && g.blocked) return json({ ok: false, error: '입력 문구에 처리할 수 없는 지시 패턴이 포함되어 있습니다.' }, 400);
  }

  const { sys, usr } = buildPrompts(items, lens, focus);
  const groqKey = env && env.GROQ_API_KEY;

  if (groqKey) {
    for (const model of CHAIN) {
      try {
        const out = await callGroq(groqKey, model, sys, usr);
        const parsed = parseJson(out);
        if (parsed) return json({ ok: true, model, data: parsed });
      } catch { /* next model */ }
    }
  }

  if (env && env.AI && typeof env.AI.run === 'function') {
    try {
      const res = await env.AI.run(WORKERS_AI, {
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        max_tokens: MAX_OUT,
        temperature: 0.35,
      });
      const parsed = parseJson(res && res.response);
      if (parsed) return json({ ok: true, model: 'workers-ai', data: parsed });
    } catch { /* fallback */ }
  }

  return json({ ok: false, fallback: true, error: 'AI 연결이 잠시 혼잡합니다. 잠시 뒤 다시 시도해 주세요.' }, 503);
}
