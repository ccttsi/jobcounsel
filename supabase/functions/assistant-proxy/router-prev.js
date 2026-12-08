/* 자료실 비서 — 앞단 라우터에 넘길 «앞 질문» 고르기 (assistant/router-prev.js)

   라우터(assistant/router.js ④)는 앞 질문의 낱말까지 계산 도구 점수에 세고, 앞 질문의 숫자·
   나이·가입 기간을 이번 계산의 입력으로 이어받는다. 그래서 앞 턴을 늘 넘기면 제 주제가 있는
   질문이 앞 턴의 확정 금액을 물려받는다 — 2026-12-03 실측:
     앞 턴 «월 300만원 벌고 35살, 5년 가입했어요. 실업급여 얼마예요?»
     이번 턴 «자발적으로 그만둬도 실업급여를 받을 수 있나요?»
       → 라우터가 앞 턴의 월급으로 구직급여 13,870,080원을 «결정론적 계산 결과»로 내고,
         수급 자격을 묻는 답에 그 금액이 확정값처럼 실렸다(물어본 것과 다른 답).

   반대로 앞 턴의 조건을 이어받아야만 서는 두 번째 금액 물음이 있다 — 2026-12-07 일다리 실무자
   30문 실측(DESK_EVAL §3)에서 `net-pay`·`training-allowance`·`kukchwi-participation` 세 갈래가
   모두 앞 턴의 월급·출석일수·참여수당을 못 이어받아 «값을 다시 말해 달라»로 끝났다:
     앞 턴 «세전 월급은 350만원이에요»          이번 턴 «그럼 실수령액은 얼마예요?»
     앞 턴 «국비 KDT … 한 달 출석은 18일쯤»      이번 턴 «훈련장려금은 한 달에 얼마예요?»
     앞 턴 «국취 Ⅱ유형 참여수당 20만원 받았어요»  이번 턴 «참여장려수당까지 하면 얼마예요?»
   셋 다 «금액을 묻고, 앞 턴을 가리키며, 앞 턴이 조건(숫자)을 적어 둔» 질문이다. 그 셋일 때만 앞 턴을
   넘기고, 수급 자격·가능 여부를 묻는 질문(«받을 수 있나요?»)은 금액을 묻지 않으므로 넘기지 않는다.

   규칙 하나를 두 서버가 함께 쓴다 — 자료실 비서(Supabase Edge · supabase/functions/assistant-proxy/index.ts)와
   일다리(Cloudflare Worker · functions/api/desk-ask.js). 한쪽만 고쳐 다른 쪽에 결함이 남는 일을 막는다
   (`supabase/functions/assistant-proxy/router-prev.js` 는 바이트까지 같은 사본, validate_repo.py 가 본다).

   prevFor(q, prev, rewrite) → 라우터에 넘길 앞 질문 배열
     ① 제 주제어가 아예 없는 짧은 물음(«얼마예요?»·«몇 퍼센트예요?») — 앞 질문 없이는 무엇을
        계산하는지 알 수 없는 질문이다.
     ② 앞 턴 조건 위의 «두 번째 금액 물음» — 금액을 묻고(ASK_AMOUNT)·앞 턴을 가리키며(CHAIN)·
        앞 턴에 셈에 쓸 숫자가 있을(HAS_UNIT_NUM) 때. 앞 턴의 조건을 이어받아야 계산이 선다.
     그 밖에는 빈 배열. 라우터는 제 판단으로 갈래를 고르고, 이어지는 맥락은 검색(rewrite)·지침(prev)이 맡는다.
   isFollow(q, rewrite) → 지침에 «앞 질문»을 맥락으로 붙일 만한 이어지는 질문인가(일다리가 쓴다).

   rewrite 는 assistant/rewrite.js 의 API(topicOf·isFollow)를 넘긴다 — 규칙이 둘로 갈라지지 않게.
   넘기지 않으면 «제 주제어를 알 수 없음»으로 보아 앞 질문을 붙이지 않는다(안전한 쪽). */
(function (root) {
  'use strict';

  var VERSION = 'witw-router-prev/1.1.0';

  /* 앞 질문을 넘길 만한 «제 주제 없는 짧은 물음»의 최대 길이 — desk-ask.js·index.ts 가 쓰던 24자 그대로. */
  var SHORT_MAX = 24;

  /* 금액을 묻는 말 — 이 말이 있어야 «앞 턴 조건 위의 두 번째 계산»으로 본다.
     «받을 수 있나요»·«되나요» 같은 자격·가능 여부 물음은 여기에 걸리지 않는다(2026-12-03 결함의 자리). */
  var ASK_AMOUNT = /(얼마|몇\s*(?:원|만원|퍼센트|프로)|실수령|금액|계산해|계산하면|합치면|더하면|포함하면)/;

  /* 앞 턴을 가리키는 말 ① — 문장을 여는 지시어(«그럼 실수령액은 얼마예요?») */
  var CHAIN_START = /^(그럼|그러면|그렇다면|그런데|근데|그리고|그래서|그건|그거|그게|그걸|이건|이거|이게|저건|저거|아까|위에서|앞에서)/;
  /* 앞 턴을 가리키는 말 ② — 앞 턴의 항목에 더하는 말(«참여장려수당까지 하면 얼마예요?») */
  var CHAIN_ADD = /(?:까지|또|도)\s*(?:하면|합치면|더하면|포함하면|계산하면)|(?:합치면|더하면|포함하면)/;
  /* 앞 턴을 가리키는 말 ③ — 같은 «기간틀»을 다시 꺼낼 때(«훈련장려금은 한 달에 얼마예요?» ← «한 달 출석은 18일쯤»).
     이번 질문과 앞 턴이 같은 기간 낱말을 함께 쓸 때만 잇는다 — «최저임금이 올해 얼마예요?»는 혼자 선다. */
  var FRAME = /((?:한|이번|지난|매|그|저번)\s*달|(?:하루|1일|시간당|주당|한\s*주))/;

  /* 셈에 쓸 숫자 — 단위가 붙은 수(«20만원»·«18일»·«350만원»·«40시간»). 앞 턴이 조건을 적었는지 본다. */
  var HAS_UNIT_NUM = /(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*(?:만|원|시간|일|개월|년|개|%|퍼센트)/;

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

  /* 이번 질문이 앞 턴을 가리키는가 — 지시어·더하기 말·같은 기간틀. */
  function chainTo(text, prevText) {
    if (CHAIN_START.test(text)) return true;
    if (CHAIN_ADD.test(text)) return true;
    var f = FRAME.exec(text);
    return !!(f && FRAME.test(prevText));
  }

  /* 앞 턴 조건 위의 «두 번째 금액 물음»인가 — 금액을 묻고, 앞 턴을 가리키고, 앞 턴에 조건 숫자가 있다. */
  function amountFollow(text, prevText) {
    if (!ASK_AMOUNT.test(text)) return false;
    if (!HAS_UNIT_NUM.test(prevText)) return false;
    return chainTo(text, prevText);
  }

  function prevFor(q, prev, rewrite) {
    var text = String(q == null ? '' : q).trim();
    if (text.length < 2) return [];          /* 빈 질문·한 글자 — 라우터도 판단하지 않는다 */
    var all = list(prev);
    if (!all.length) return [];              /* 앞 질문이 없으면 넘길 것도 없다 */
    var own = ownTopics(text, rewrite);
    if (own === null) return [];
    if (text.length <= SHORT_MAX && own.length === 0) return all;          /* ① */
    if (amountFollow(text, all[all.length - 1])) return all;               /* ② */
    return [];
  }

  function isFollow(q, rewrite) {
    try {
      if (rewrite && typeof rewrite.isFollow === 'function') return !!rewrite.isFollow(String(q == null ? '' : q));
    } catch (e) { /* 규칙이 깨지면 «이어지는 질문 아님»으로 본다 */ }
    return false;
  }

  var api = {
    version: VERSION, shortMax: SHORT_MAX,
    prevFor: prevFor, isFollow: isFollow,
    askAmount: function (q) { return ASK_AMOUNT.test(String(q == null ? '' : q)); },
    chainTo: function (q, prevText) { return chainTo(String(q == null ? '' : q), String(prevText == null ? '' : prevText)); }
  };
  root.JCAssistRouterPrev = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
