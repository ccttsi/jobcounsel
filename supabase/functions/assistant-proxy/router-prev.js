/* 자료실 비서 — 앞단 라우터에 넘길 «앞 질문» 고르기 (assistant/router-prev.js)

   라우터(assistant/router.js ④)는 앞 질문의 낱말까지 계산 도구 점수에 세고, 앞 질문의 숫자·
   나이·가입 기간을 이번 계산의 입력으로 이어받는다. 그래서 앞 턴을 늘 넘기면 제 주제가 있는
   질문이 앞 턴의 확정 금액을 물려받는다 — 2026-12-03 실측:
     앞 턴 «월 300만원 벌고 35살, 5년 가입했어요. 실업급여 얼마예요?»
     이번 턴 «자발적으로 그만둬도 실업급여를 받을 수 있나요?»
       → 라우터가 앞 턴의 월급으로 구직급여 13,870,080원을 «결정론적 계산 결과»로 내고,
         수급 자격을 묻는 답에 그 금액이 확정값처럼 실렸다(물어본 것과 다른 답).

   규칙 하나를 두 서버가 함께 쓴다 — 자료실 비서(Supabase Edge · supabase/functions/assistant-proxy/index.ts)와
   일다리(Cloudflare Worker · functions/api/desk-ask.js). 한쪽만 고쳐 다른 쪽에 결함이 남는 일을 막는다
   (`supabase/functions/assistant-proxy/router-prev.js` 는 바이트까지 같은 사본, validate_repo.py 가 본다).

   prevFor(q, prev, rewrite) → 라우터에 넘길 앞 질문 배열
     · 제 주제어가 아예 없는 짧은 물음(«얼마예요?»·«몇 퍼센트예요?»)에만 넘긴다 — 앞 질문 없이는
       무엇을 계산하는지 알 수 없는 질문이다.
     · 그 밖에는 빈 배열. 라우터는 제 판단으로 갈래를 고르고, 이어지는 맥락은 검색(rewrite)·지침(prev)이 맡는다.
   isFollow(q, rewrite) → 지침에 «앞 질문»을 맥락으로 붙일 만한 이어지는 질문인가(일다리가 쓴다).

   rewrite 는 assistant/rewrite.js 의 API(topicOf·isFollow)를 넘긴다 — 규칙이 둘로 갈라지지 않게.
   넘기지 않으면 «제 주제어를 알 수 없음»으로 보아 앞 질문을 붙이지 않는다(안전한 쪽). */
(function (root) {
  'use strict';

  var VERSION = 'witw-router-prev/1.0.0';

  /* 앞 질문을 넘길 만한 «제 주제 없는 짧은 물음»의 최대 길이 — desk-ask.js·index.ts 가 쓰던 24자 그대로. */
  var SHORT_MAX = 24;

  function list(prev) {
    return (Array.isArray(prev) ? prev : [])
      .map(function (p) { return String(p == null ? '' : p); })
      .filter(function (p) { return p !== ''; });
  }

  function ownTopics(q, rewrite) {
    try {
      if (rewrite && typeof rewrite.topicOf === 'function') return rewrite.topicOf(q) || [];
    } catch (e) { /* 규칙이 깨져도 라우터를 막지 않는다 — 아래에서 보수적으로 고른다 */ }
    return null;   /* 모르면 null — 주제어가 «있다»고 단정하지 않는다 */
  }

  function prevFor(q, prev, rewrite) {
    var text = String(q == null ? '' : q).trim();
    if (text.length < 2) return [];          /* 빈 질문·한 글자 — 라우터도 판단하지 않는다 */
    var all = list(prev);
    if (!all.length) return [];
    var own = ownTopics(text, rewrite);
    if (own === null) return [];
    return (text.length <= SHORT_MAX && own.length === 0) ? all : [];
  }

  function isFollow(q, rewrite) {
    try {
      if (rewrite && typeof rewrite.isFollow === 'function') return !!rewrite.isFollow(String(q == null ? '' : q));
    } catch (e) { /* 규칙이 깨지면 «이어지는 질문 아님»으로 본다 */ }
    return false;
  }

  var api = { version: VERSION, shortMax: SHORT_MAX, prevFor: prevFor, isFollow: isFollow };
  root.JCAssistRouterPrev = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
