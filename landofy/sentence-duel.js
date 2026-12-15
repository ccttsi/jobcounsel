/* landofy/sentence-duel.js — 비로그인 3초 체험 «문장 대결 한 판»
   자소서 문장 두 개 중 나은 쪽을 고르면 즉시 피드백, 3판 후 문장 감각 요약.
   서버·개인정보 입력 없이 브라우저 안에서만 돈다. 문장은 모두 새로 쓴 예시다.
   설계: 비로그인 3초 체험 설계안(랜도파이 1순위) · 콘텐츠 초안 15쌍. */
(function () {
  'use strict';

  /* 쌍 데이터 분리 — 쌍 추가는 이 배열에 한 줄 더하면 된다.
     weak: 아쉬운 문장, strong: 나은 문장, tag: 감각 태그, sense: 요약용 명사형 */
  var PAIRS = [
    { tag: '구체성', sense: '구체적인 장면', weak: '다양한 활동을 통해 많은 것을 배웠습니다.', strong: '동아리 행사에서 참가자 80명의 접수 명단을 정리하고, 당일 안내 문자를 발송했습니다.', feedback: '무엇을 했는지가 눈에 보여요. ‘다양한 활동’보다 장면 하나가 강합니다.' },
    { tag: '수치', sense: '숫자로 보여 주기', weak: '매출 향상에 크게 기여했습니다.', strong: '주말 프로모션 안내 방식을 바꿔, 한 달간 주말 매출이 전월보다 12% 늘었습니다.', feedback: '‘크게’보다 숫자 하나가 설득력이 있어요. 기여의 크기가 가늠됩니다.' },
    { tag: '동사', sense: '행동으로 보여 주기', weak: '고객 응대 업무를 담당하였습니다.', strong: '고객 문의가 몰리는 시간대에 응대 순서를 정해, 대기 줄을 절반으로 줄였습니다.', feedback: '‘담당했다’는 자리만 말해요. 무엇을 바꿨는지가 행동으로 보여야 합니다.' },
    { tag: '군더더기', sense: '군더더기 덜어내기', weak: '저는 어렸을 때부터 성실함이라는 가치를 매우 중요하게 생각하며 살아왔습니다.', strong: '마감 전날까지 미루지 않고, 맡은 자료를 매주 금요일에 먼저 공유했습니다.', feedback: '성실하다는 선언보다, 성실했던 행동 하나가 먼저 읽혀요.' },
    { tag: '책임', sense: '내 역할 분명히 하기', weak: '팀 프로젝트가 성공적으로 마무리되었습니다.', strong: '팀 프로젝트에서 자료 조사와 발표 대본 작성을 맡아, 기한 안에 제출했습니다.', feedback: '팀의 성과에서 내 몫이 어디인지 보여야 평가할 수 있어요.' },
    { tag: '결과', sense: '결과까지 맺기', weak: '문제를 해결하기 위해 열심히 노력했습니다.', strong: '반복되던 입력 오류의 원인을 찾아 입력 양식을 바꿨고, 오류가 눈에 띄게 줄었습니다.', feedback: '노력으로 끝나면 아쉬워요. 무엇이 달라졌는지까지 가야 합니다.' },
    { tag: '과정', sense: '판단 기준 드러내기', weak: '주어진 업무를 빠르게 처리했습니다.', strong: '급한 요청과 중요한 요청을 나눠 순서를 정했고, 마감 지연 없이 처리했습니다.', feedback: '빠르다는 말보다, 어떤 기준으로 순서를 정했는지가 실력을 보여 줘요.' },
    { tag: '회사 연결', sense: '회사와 닿는 이유', weak: '귀사의 발전에 기여하고 싶습니다.', strong: '귀사가 중소 사업장의 반복 업무를 줄이는 서비스를 만드는 점이, 제가 해 온 업무 개선 경험과 맞닿아 지원했습니다.', feedback: '어느 회사에나 쓸 수 있는 문장은 약해요. 이 회사여야 하는 이유가 닿아야 합니다.' },
    { tag: '추상어', sense: '추상어를 증거로 바꾸기', weak: '저는 창의적이고 적극적인 사람입니다.', strong: '행사 홍보 문구를 세 가지 안으로 만들어 반응이 좋은 안을 골랐고, 신청자가 전회보다 늘었습니다.', feedback: '‘창의적’이라는 이름표보다, 창의적이었던 장면이 먼저예요.' },
    { tag: '시간', sense: '기간과 빈도 적기', weak: '오랫동안 봉사활동을 해 왔습니다.', strong: '2년 동안 매주 토요일, 지역 아동센터에서 학습 도우미로 활동했습니다.', feedback: '‘오랫동안’은 사람마다 달라요. 기간과 빈도가 있으면 믿음이 생깁니다.' },
    { tag: '비교', sense: '전과 후 나란히 놓기', weak: '업무 효율을 높였습니다.', strong: '수기로 적던 재고 확인을 표로 바꿔, 확인 시간이 30분에서 10분으로 줄었습니다.', feedback: '전과 후가 나란히 있으면 변화의 크기가 한눈에 들어와요.' },
    { tag: '실패', sense: '실패 뒤 바꾼 것 적기', weak: '실패한 경험이 있지만 포기하지 않았습니다.', strong: '첫 행사에서 안내가 늦어 혼선이 있었고, 다음 행사부터는 전날 체크리스트를 만들어 같은 실수를 막았습니다.', feedback: '실패 자체보다, 그 뒤에 무엇을 바꿨는지가 성장으로 읽혀요.' },
    { tag: '협업', sense: '함께 일하는 방식 보여 주기', weak: '팀원들과 원활하게 소통했습니다.', strong: '의견이 갈릴 때는 각 안의 장단점을 표로 정리해 팀이 고를 수 있게 했습니다.', feedback: '‘원활한 소통’보다, 소통을 어떻게 했는지가 협업 능력을 보여 줘요.' },
    { tag: '고객 관점', sense: '상대의 언어로 말하기', weak: '최상의 서비스를 제공하겠습니다.', strong: '문의한 고객이 같은 설명을 두 번 듣지 않도록, 상담 내용을 다음 담당자에게 그대로 넘기는 기록을 남기겠습니다.', feedback: '‘최상’은 막연해요. 고객이 실제로 겪는 불편을 줄이는 약속이 강합니다.' },
    { tag: '마무리', sense: '다음 행동으로 잇기', weak: '열심히 배우며 성장하겠습니다.', strong: '입사 후 첫 3개월은 업무 흐름을 익히고, 반복 업무 하나를 골라 개선안을 제안하겠습니다.', feedback: '다짐으로 끝나지 않고, 입사 후 첫 행동이 그려지면 믿음이 생겨요.' }
  ];

  var ROUNDS = 3;
  var state = null;

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* 감각 태그가 겹치지 않게 3쌍을 뽑고, 판마다 A/B 순서를 섞는다 */
  function drawRounds() {
    var seen = {};
    var picked = [];
    shuffle(PAIRS).forEach(function (pair) {
      if (picked.length < ROUNDS && !seen[pair.tag]) {
        seen[pair.tag] = true;
        picked.push(pair);
      }
    });
    return picked.map(function (pair) {
      var options = shuffle([
        { text: pair.strong, correct: true },
        { text: pair.weak, correct: false }
      ]);
      return { pair: pair, options: options, picked: -1 };
    });
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function summaryText(results) {
    var hit = results.filter(function (r) { return r.correct; });
    var missed = results.filter(function (r) { return !r.correct; });
    if (hit.length === ROUNDS) {
      return '문장 감각이 날카로워요. 특히 ' + hit.map(function (r) { return r.pair.sense; }).join(', ') + '를 보는 눈이 좋습니다.';
    }
    if (hit.length === 2) {
      return '좋은 감각이에요. ' + missed[0].pair.sense + '만 챙기면 문장이 한층 단단해져요.';
    }
    if (hit.length === 1) {
      return '기준을 잡아 가는 중이에요. ' + missed[0].pair.sense + '부터 보면 달라져요.';
    }
    return '괜찮아요, 여기서부터가 시작이에요. 선언보다 장면, 형용사보다 숫자를 기억해 보세요.';
  }

  function renderRound(body) {
    var round = state.rounds[state.index];
    body.textContent = '';

    var head = el('div', 'lf-duel-head');
    head.appendChild(el('span', 'lf-pill', '체험 결과'));
    head.appendChild(el('span', 'lf-duel-progress num', (state.index + 1) + ' / ' + ROUNDS + '판'));
    body.appendChild(head);
    body.appendChild(el('p', 'lf-duel-ask', '두 문장 중, 자소서에 더 나은 쪽은?'));

    var choices = el('div', 'lf-duel-choices');
    var feedbackBox = el('div', 'lf-duel-feedback');
    feedbackBox.setAttribute('aria-live', 'polite');

    round.options.forEach(function (option, i) {
      var btn = el('button', 'lf-duel-choice');
      btn.type = 'button';
      btn.appendChild(el('span', 'lf-duel-letter num', i === 0 ? 'A' : 'B'));
      btn.appendChild(el('span', 'lf-duel-text', '“' + option.text + '”'));
      btn.addEventListener('click', function () {
        if (round.picked >= 0) return;
        round.picked = i;
        var correct = option.correct;
        state.results.push({ pair: round.pair, correct: correct });
        Array.prototype.forEach.call(choices.children, function (node, k) {
          node.disabled = true;
          if (round.options[k].correct) node.classList.add('is-answer');
          if (k === i && !correct) node.classList.add('is-missed');
          if (k === i && correct) node.classList.add('is-hit');
        });
        feedbackBox.textContent = '';
        feedbackBox.appendChild(el('p', 'lf-duel-verdict', (correct ? '정답이에요. ' : '아쉬워요. ') + round.pair.feedback));
        feedbackBox.appendChild(el('span', 'lf-duel-tag', '#' + round.pair.tag));
        var next = el('button', 'lf-btn lime lf-duel-next', state.index + 1 < ROUNDS ? '다음 대결' : '결과 보기');
        next.type = 'button';
        next.addEventListener('click', function () {
          state.index += 1;
          if (state.index < ROUNDS) renderRound(body);
          else renderResult(body);
        });
        feedbackBox.appendChild(next);
        next.focus();
      });
      choices.appendChild(btn);
    });

    body.appendChild(choices);
    body.appendChild(feedbackBox);
  }

  function renderResult(body) {
    body.textContent = '';
    var score = state.results.filter(function (r) { return r.correct; }).length;

    var head = el('div', 'lf-duel-head');
    head.appendChild(el('span', 'lf-pill', '체험 결과'));
    head.appendChild(el('span', 'lf-duel-progress num', score + ' / ' + ROUNDS));
    body.appendChild(head);
    body.appendChild(el('h3', 'lf-duel-result-title', '문장 대결 한 판, 끝!'));
    body.appendChild(el('p', 'lf-duel-summary', summaryText(state.results)));
    body.appendChild(el('p', 'lf-item-desc', '이 결과는 체험용 문장으로 본 감각 요약이에요. 실제 자소서 진단은 내 문장을 넣어야 정확해집니다.'));

    var row = el('div', 'lf-action-row lf-duel-actions');
    var mine = el('button', 'lf-btn lime', '내 자소서로 해보기');
    mine.type = 'button';
    mine.addEventListener('click', function () {
      var track = document.querySelector('.lf-track-row[data-step="3"]');
      if (track) track.click();
      var draft = document.getElementById('lf-draft-text');
      if (draft) {
        draft.scrollIntoView({ behavior: 'smooth', block: 'center' });
        draft.focus({ preventScroll: true });
      }
    });
    var again = el('button', 'lf-btn', '다른 문장으로 한 판 더');
    again.type = 'button';
    again.addEventListener('click', function () { start(body); });
    row.appendChild(mine);
    row.appendChild(again);
    body.appendChild(row);
  }

  function start(body) {
    state = { rounds: drawRounds(), index: 0, results: [] };
    renderRound(body);
  }

  function boot() {
    var startBtn = document.getElementById('lf-duel-start');
    var body = document.getElementById('lf-duel-body');
    if (!startBtn || !body) return;
    startBtn.addEventListener('click', function () {
      startBtn.hidden = true;
      body.hidden = false;
      start(body);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
