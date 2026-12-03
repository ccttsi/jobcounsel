// /api/desk-key — 일다리(desk/) 계정 창의 «내 Gemini 키» 상태·등록·삭제.
//
// 무엇을 하나
//   자료실(witw)과 같은 계정(jc-sync-session)으로 로그인한 사람이 자기 Gemini 키를 일다리 화면에서도 다룰 수 있게,
//   자료실 비서와 **같은 서버**(Supabase Edge Function assistant-proxy)의 list_keys · set_key · delete_key 로 넘긴다.
//   저장·암호화·마스킹은 모두 그 서버가 한다(AES-256-GCM, 끝 4자리만 돌려준다). 이 함수는 아무것도 저장하지 않는다.
//
// 왜 화면이 서버를 곧바로 부르지 않나
//   그 서버의 허용 출처(JC_ALLOW_ORIGINS)에 ildari 주소가 없다. 브라우저에서 부르면 CORS로 막히고,
//   허용 출처를 늘리는 일은 저장소 밖(환경변수) 일이라 여기서 정할 수 없다. 그래서 같은 출처의 이 함수가 다리만 놓는다.
//
// 지키는 선 (헌법 제3조)
//   · 키 원문은 이 함수를 지나가지 않는다 — 등록할 때 한 번 넘기고, 응답에는 끝 4자리만 온다.
//   · 질문·키·토큰을 기록하지 않는다(로그·캐시·DB 없음). 응답은 no-store.
//   · 세션 토큰은 그 서버가 확인한다 — 이 함수는 형식만 보고 넘긴다.
//
// 요청 — POST { op: 'status' | 'save' | 'delete', session: '<jc-sync-session token>', key?: 'AIza…' }
// 응답 — status: { ok, key: { provider, masked, updated_at } | null }
//        save:   { ok, key: { provider, masked, updated_at } }
//        delete: { ok }
//        실패:   { ok: false, error } — session · no_key · bad_key · server · bad_request

const PROXY = 'https://vzxwdfswlolhcluljkgi.supabase.co/functions/v1/assistant-proxy';
const TIMEOUT_MS = 15000;
const MAX_BODY = 4000;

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
const bad = (error, status = 400) => json({ ok: false, error }, status);

export async function onRequestPost(context) {
  const { request } = context;
  let raw = '';
  try { raw = await request.text(); } catch { return bad('bad_request'); }
  if (raw.length > MAX_BODY) return bad('bad_request', 413);
  let body;
  try { body = JSON.parse(raw); } catch { return bad('bad_request'); }
  if (!body || typeof body !== 'object') return bad('bad_request');

  const op = String(body.op || '');
  const token = String(body.session || '');
  if (!/^[A-Za-z0-9._-]{20,200}$/.test(token)) return bad('session', 401);

  let action;
  let payload = {};
  if (op === 'status') action = 'list_keys';
  else if (op === 'save') {
    const key = String(body.key || '').trim();
    if (key.length < 8 || key.length > 400 || /\s/.test(key)) return bad('bad_key');
    action = 'set_key';
    payload = { key };
  } else if (op === 'delete') action = 'delete_key';
  else return bad('bad_request');

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(PROXY, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.assign({ action, session_token: token }, payload)),
    });
  } catch {
    return bad('server', 502);
  } finally {
    clearTimeout(timer);
  }

  const j = await res.json().catch(() => null);
  if (!res.ok || !j || j.ok === false) {
    const code = (j && j.error) || 'server';
    if (code === 'session') return bad('session', 401);
    if (code === 'bad_key') return bad('bad_key', 400);
    return bad('server', 502);
  }

  if (action === 'list_keys') {
    const keys = Array.isArray(j.keys) ? j.keys : [];
    const gemini = keys.find((k) => k && k.provider === 'gemini') || null;
    return json({
      ok: true,
      key: gemini ? {
        provider: 'gemini',
        masked: String(gemini.masked || ''),
        updated_at: String(gemini.updated_at || ''),
      } : null,
    });
  }
  if (action === 'set_key') {
    return json({
      ok: true,
      key: { provider: 'gemini', masked: String(j.masked || ''), updated_at: new Date().toISOString() },
    });
  }
  return json({ ok: true });
}

export async function onRequest(context) {
  if (context.request.method === 'POST') return onRequestPost(context);
  return json({ ok: false, error: 'method' }, 405);
}
