/* landofy/sentence-duel.js — 비로그인 3초 체험 «문장 대결 3판»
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
    { tag: '결과', sense: '결과로 맺기', weak: '문제를 해결하기 위해 열심히 노력했습니다.', strong: '반복되던 입력 오류의 원인을 찾아 입력 양식을 바꿨고, 오류가 눈에 띄게 줄었습니다.', feedback: '노력으로 끝나면 아쉬워요. 무엇이 달라졌는지까지 가야 합니다.' },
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
  var duelRunning = false;

  /* 대결이 진행 중일 때는 하단 트랙 이동 막대를 한발 물러서게 한다(진행 표시 혼동 방지). */
  function setDockDuelActive(on) {
    var dock = document.querySelector('.lf-dock');
    if (dock) dock.classList.toggle('is-duel-active', !!on);
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* 한 쌍의 A/B 선택지를 새로 섞는다 — 복기 재대결에서도 같은 문장 쌍을 순서만 바꿔 다시 고른다. */
  function makeOptions(pair) {
    return shuffle([
      { text: pair.strong, correct: true },
      { text: pair.weak, correct: false }
    ]);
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
      return { pair: pair, options: makeOptions(pair), picked: -1 };
    });
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  /* 재대결 화살표 — 웹폰트에 없는 유니코드 글리프(↻)가 OS·브라우저에 따라 네모(tofu)로 뜨지 않도록
     외부 폰트에 기대지 않는 인라인 SVG로 그린다(currentColor로 호버·테마 색을 따라간다). */
  var REMATCH_ICON_SVG = '<svg class="lf-duel-review-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M21 3v5h-5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* 완료 표시 — 웹폰트에 없는 ✓(U+2713) 글리프 대신 인라인 SVG로 그린다. */
  var CHECK_ICON_SVG = '<svg class="lf-duel-review-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
    '<path d="M5 12.5l4.6 4.5L19 7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* 결과 카드 PNG 판별 표시 — 캔버스에는 SVG를 그릴 수 없어 글리프(✓·✗) 대신 선을 직접 그린다. */
  function drawResultMark(ctx, x, y, size, color, cross) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (cross) {
      ctx.moveTo(x, y); ctx.lineTo(x + size, y + size);
      ctx.moveTo(x + size, y); ctx.lineTo(x, y + size);
    } else {
      ctx.moveTo(x, y + size * 0.45);
      ctx.lineTo(x + size * 0.38, y + size);
      ctx.lineTo(x + size, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function summaryText(results) {
    var hit = results.filter(function (r) { return r.correct; });
    var missed = results.filter(function (r) { return !r.correct; });
    if (hit.length === ROUNDS) {
      var senses = hit.map(function (r) { return r.pair.sense; }).join(', ');
      return '문장 감각이 날카로워요. ' + senses + ' — ' + ROUNDS + '가지를 모두 짚었어요.';
    }
    if (hit.length === 2) {
      return '좋은 감각이에요. 문장이 한층 단단해지려면 ' + missed[0].pair.sense + '만 더 챙기면 돼요.';
    }
    if (hit.length === 1) {
      return '기준을 잡아 가는 중이에요. 달라지려면 ' + missed[0].pair.sense + '부터 보면 돼요.';
    }
    return '괜찮아요, 여기서부터가 시작이에요. 선언보다 장면, 형용사보다 숫자를 기억해 보세요.';
  }

  function renderRound(body) {
    var rematch = state.rematch;
    var missRun = rematch && state.missRun ? state.missRun : null;
    var round = rematch || state.rounds[state.index];
    body.textContent = '';
    setDockDuelActive(true);

    var head = el('div', 'lf-duel-head');
    head.appendChild(el('span', 'lf-pill', rematch ? (missRun ? '아쉬움만 재대결' : '복기 재대결') : '문장 대결'));
    head.appendChild(el('span', 'lf-duel-progress num',
      rematch
        ? (missRun ? (missRun.pos + 1) + ' / ' + missRun.idxs.length + '판 · #' + rematch.pair.tag : rematch.roundNo + '판 · #' + rematch.pair.tag)
        : (state.index + 1) + ' / ' + ROUNDS + '판'));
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
        /* 복기 재대결은 연습 한 판 — 원래 3판 점수·배지(state.results)는 건드리지 않는다. */
        if (!rematch) state.results.push({ pair: round.pair, correct: correct });
        Array.prototype.forEach.call(choices.children, function (node, k) {
          node.disabled = true;
          var isAnswer = round.options[k].correct;
          var isPicked = k === i;
          if (isAnswer) node.classList.add('is-answer');
          if (isPicked && !isAnswer) node.classList.add('is-missed');
          /* 색만으로 구분하지 않도록 「정답」·「내 선택」 텍스트 라벨을 붙인다. */
          if (isAnswer || isPicked) {
            var label = isAnswer ? (isPicked ? '정답 · 내 선택' : '정답') : '내 선택';
            node.appendChild(el('span', 'lf-duel-flag ' + (isAnswer ? 'is-answer' : 'is-picked'), label));
          }
        });
        feedbackBox.textContent = '';
        feedbackBox.appendChild(el('p', 'lf-duel-verdict', (correct ? '정답이에요. ' : '아쉬워요. ') + round.pair.feedback));
        feedbackBox.appendChild(el('span', 'lf-duel-tag', '#' + round.pair.tag));
        var moreMissed = !!(rematch && missRun && missRun.pos + 1 < missRun.idxs.length);
        var next = el('button', 'lf-btn lime lf-duel-next',
          rematch ? (moreMissed ? '다음 아쉬운 판' : '요약으로 돌아가기') : (state.index + 1 < ROUNDS ? '다음 대결' : '결과 보기'));
        next.type = 'button';
        next.addEventListener('click', function () {
          if (rematch) {
            if (missRun) {
              if (missRun.pos + 1 < missRun.idxs.length) {
                missRun.pos += 1;
                openRematchRound(body, missRun.idxs[missRun.pos]);
                /* 다음 아쉬운 판도 대결 카드 맨 위부터 보이게 한다. */
                var duelNext = document.getElementById('lf-duel');
                if (duelNext && duelNext.scrollIntoView) duelNext.scrollIntoView({ block: 'start' });
                var firstNext = body.querySelector('.lf-duel-choice');
                if (firstNext) firstNext.focus({ preventScroll: true });
                return;
              }
              var firstMissed = missRun.idxs[0];
              state.rematch = null;
              state.missRun = null;
              duelRunning = false;
              renderResult(body, firstMissed);
              return;
            }
            var backIdx = state.rematch ? state.rematch.roundNo - 1 : null;
            state.rematch = null;
            duelRunning = false;
            renderResult(body, backIdx);
            return;
          }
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

  var BEST_KEY = 'lf_duel_best_v1';

  var BADGE_PROFILES = [
    {
      id: 'master',
      title: '합격 문장 마스터',
      sub: '장면·숫자·행동 세 박자를 모두 짚어낸 눈',
      tags: [],
      tip: '이미 기준이 선명해요. 내 자소서 첫 문단에서 ‘형용사 1개’를 오늘 바로 숫자로 바꿔 보세요.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h16v6a8 8 0 0 1-16 0V6Z"/><path d="M8 9H5a2 2 0 0 0 0 4h3M24 9h3a2 2 0 0 1 0 4h-3"/><path d="M16 20v5M11 25h10"/></svg>'
    },
    {
      id: 'number',
      title: '숫자 사냥꾼',
      sub: '모호한 ‘크게·오래’를 근거 숫자로 바꾸는 감각',
      tags: ['수치', '비교', '시간'],
      tip: '자소서 문장마다 ‘몇 명·몇 %·전후 차이’ 중 딱 하나만 넣어도 설득력이 두 배 올라갑니다.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="4"/><path d="M16 3v4M16 25v4M3 16h4M25 16h4"/></svg>'
    },
    {
      id: 'verb',
      title: '동사 장인',
      sub: '‘담당했다’ 대신 바꾼 행동을 세우는 감각',
      tags: ['동사', '구체성', '결과', '마무리'],
      tip: '‘담당·참여·노력’ 세 단어만 검색해 지우고, 내가 직접 바꾼 행동 동사로 고쳐 쓰세요.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 4 7 18h8l-1 10 11-14h-8l1-10Z"/></svg>'
    },
    {
      id: 'architect',
      title: '구조 설계자',
      sub: '판단 기준·내 몫·회사 연결을 엮는 감각',
      tags: ['과정', '책임', '회사 연결', '협업', '고객 관점'],
      tip: '문단 첫 줄에 ‘무엇을 기준으로 결정했는지’ 한 줄만 세우면 면접관이 질문하기 쉬워집니다.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5"/><rect x="18" y="5" width="9" height="9" rx="1.5"/><rect x="11.5" y="18" width="9" height="9" rx="1.5"/><path d="M14 9.5h4M16 14v4"/></svg>'
    },
    {
      id: 'trimmer',
      title: '군더더기 절단기',
      sub: '추상어·서론을 걷어내고 증거만 남기는 감각',
      tags: ['군더더기', '추상어', '실패'],
      tip: '초안 첫 문장(‘어렸을 때부터…’)을 과감히 지우고 두 번째 문장부터 시작해 보세요.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="10" r="3.5"/><circle cx="9" cy="22" r="3.5"/><path d="M12 12.2 25 22M12 19.8 25 10"/></svg>'
    },
    {
      id: 'warmup',
      title: '첫 감각 워밍업',
      sub: '좋은 문장의 기준을 막 잡기 시작한 단계',
      tags: [],
      tip: '‘열심히·다양한·원활한’ 대신 내가 한 행동 하나와 숫자 하나를 짝지어 적는 것부터 시작하세요.',
      svg: '<svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 5v6M16 21v6M5 16h6M21 16h6"/><circle cx="16" cy="16" r="4"/></svg>'
    }
  ];

  function pickBadge(results) {
    var hit = results.filter(function (r) { return r.correct; });
    var missed = results.filter(function (r) { return !r.correct; });
    var score = hit.length;
    var chosen = null;

    if (score === ROUNDS) {
      chosen = BADGE_PROFILES[0];
    } else if (score === 0) {
      chosen = BADGE_PROFILES[5];
    } else {
      for (var i = 1; i <= 4; i++) {
        var prof = BADGE_PROFILES[i];
        var matched = hit.some(function (r) { return prof.tags.indexOf(r.pair.tag) >= 0; });
        if (matched) { chosen = prof; break; }
      }
      if (!chosen) chosen = BADGE_PROFILES[2];
    }

    var tip = missed.length
      ? ('다음 한 줄 팁: #' + missed[0].pair.tag + ' — ' + missed[0].pair.feedback)
      : ('다음 한 줄 팁: ' + chosen.tip);

    return {
      profile: chosen,
      score: score,
      tip: tip,
      weakestTag: missed.length ? missed[0].pair.tag : ''
    };
  }

  function updateBest(score) {
    var best = score;
    try {
      var prev = parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0;
      best = Math.max(prev, score);
      localStorage.setItem(BEST_KEY, String(best));
    } catch (e) {}
    return best;
  }

  function buildSharePngDataUrl(badgeObj, results, best) {
    var canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 460;
    var ctx = canvas.getContext('2d');
    if (!ctx) return '';

    /* 배경 — 랜도파이 옵시디언 스튜디오 */
    ctx.fillStyle = '#0c0e12';
    ctx.fillRect(0, 0, 800, 460);

    /* 미세 격자 */
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (var x = 40; x < 800; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 460); ctx.stroke();
    }
    for (var y = 40; y < 460; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(800, y); ctx.stroke();
    }

    /* 외곽 프레임 */
    ctx.strokeStyle = '#2a303c';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, 752, 412);

    /* 상단 볼트 라임 띠 */
    ctx.fillStyle = '#c8ff2e';
    ctx.fillRect(24, 24, 752, 6);

    /* 헤더 */
    ctx.fillStyle = '#c8ff2e';
    ctx.font = '700 16px "Space Mono", monospace';
    ctx.fillText('LANDOFY · SENTENCE DUEL BADGE', 52, 72);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '700 22px "Space Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(badgeObj.score + ' / ' + ROUNDS + '  (BEST ' + best + '/' + ROUNDS + ')', 748, 72);
    ctx.textAlign = 'left';

    /* 배지 타이틀 */
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 46px "Gothic A1", "Malgun Gothic", sans-serif';
    ctx.fillText(badgeObj.profile.title, 52, 152);

    ctx.fillStyle = '#9aa4b2';
    ctx.font = '500 20px "Gothic A1", "Malgun Gothic", sans-serif';
    ctx.fillText(badgeObj.profile.sub, 52, 192);

    /* 3판 태그 칩 — 판별 표시(✓·✗)는 글리프 대신 캔버스에 직접 선을 그린다. */
    var cx = 52;
    results.forEach(function (r) {
      var label = '#' + r.pair.tag;
      ctx.font = '700 16px "Gothic A1", "Malgun Gothic", sans-serif';
      var textW = ctx.measureText(label).width;
      var markSize = 10, markGap = 6;
      var w = textW + markSize + markGap + 28;
      ctx.fillStyle = r.correct ? 'rgba(200,255,46,0.14)' : 'rgba(248,113,113,0.14)';
      ctx.fillRect(cx, 224, w, 36);
      ctx.strokeStyle = r.correct ? '#c8ff2e' : '#f87171';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx, 224, w, 36);
      ctx.fillStyle = r.correct ? '#c8ff2e' : '#fca5a5';
      ctx.fillText(label, cx + 14, 248);
      drawResultMark(ctx, cx + 14 + textW + markGap, 237, markSize, r.correct ? '#c8ff2e' : '#fca5a5', !r.correct);
      cx += w + 12;
    });

    /* 한 줄 팁 박스 */
    ctx.fillStyle = '#151922';
    ctx.fillRect(52, 286, 696, 92);
    ctx.strokeStyle = '#2d3545';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(52, 286, 696, 92);

    ctx.fillStyle = '#eef2f7';
    ctx.font = '600 18px "Gothic A1", "Malgun Gothic", sans-serif';
    var tipText = badgeObj.tip;
    var maxChars = 42;
    if (tipText.length <= maxChars) {
      ctx.fillText(tipText, 72, 338);
    } else {
      ctx.fillText(tipText.slice(0, maxChars), 72, 326);
      ctx.fillText(tipText.slice(maxChars, maxChars * 2), 72, 356);
    }

    /* 하단 워터마크 */
    ctx.fillStyle = '#64748b';
    ctx.font = '500 14px "Space Mono", monospace';
    ctx.fillText('landofy.pages.dev · 구직자 합격 스튜디오 (체험용 문장 결과)', 52, 414);

    return canvas.toDataURL('image/png');
  }

  /* 복기 재대결·아쉬움만 재대결이 함께 쓰는 한 판 열기 — 같은 문장 쌍을 A/B만 새로 섞는다. */
  function openRematchRound(body, idx) {
    var result = state.results[idx];
    if (!result) return;
    state.rematch = { roundNo: idx + 1, pair: result.pair, options: makeOptions(result.pair), picked: -1 };
    duelRunning = true;
    renderRound(body);
  }

  /* 판별 복기 한 줄 → 그 판 문장으로 바로 재대결 (연습 1판, 원래 3판 점수·배지는 그대로). */
  function startRematch(body, idx) {
    if (!state.results[idx]) return;
    state.missRun = null;
    openRematchRound(body, idx);
    var duel = document.getElementById('lf-duel');
    if (duel && duel.scrollIntoView) duel.scrollIntoView({ block: 'start' });
    var first = body.querySelector('.lf-duel-choice');
    if (first) first.focus({ preventScroll: true });
  }

  /* 아쉬웠던 판만 순서대로 다시 풀기 — 원래 3판 점수·배지(state.results)는 건드리지 않는다. */
  function startMissedRematch(body) {
    var idxs = [];
    state.results.forEach(function (r, i) { if (!r.correct) idxs.push(i); });
    if (!idxs.length) return;
    state.missRun = { idxs: idxs, pos: 0 };
    openRematchRound(body, idxs[0]);
    var duel = document.getElementById('lf-duel');
    if (duel && duel.scrollIntoView) duel.scrollIntoView({ block: 'start' });
    var first = body.querySelector('.lf-duel-choice');
    if (first) first.focus({ preventScroll: true });
  }

  function renderResult(body, focusIdx) {
    body.textContent = '';
    duelRunning = false;
    setDockDuelActive(false);
    var badgeObj = pickBadge(state.results);
    var score = badgeObj.score;
    var best = updateBest(score);

    var card = el('div', 'lf-duel-card');

    var head = el('div', 'lf-duel-head');
    head.appendChild(el('span', 'lf-pill', 'SENTENCE DUEL · 결과 배지'));
    head.appendChild(el('span', 'lf-duel-progress num', score + ' / ' + ROUNDS + ' · 최고 ' + best + '/' + ROUNDS));
    card.appendChild(head);

    var hero = el('div', 'lf-duel-badge-hero');
    var emblem = el('span', 'lf-duel-emblem');
    emblem.innerHTML = badgeObj.profile.svg;
    var meta = el('div', 'lf-duel-badge-meta');
    meta.appendChild(el('h3', 'lf-duel-result-title', badgeObj.profile.title));
    meta.appendChild(el('p', 'lf-duel-badge-sub', badgeObj.profile.sub));
    hero.appendChild(emblem);
    hero.appendChild(meta);
    card.appendChild(hero);

    card.appendChild(el('p', 'lf-duel-summary', summaryText(state.results)));

    /* 아쉬웠던 판만 바로 다시 풀기 — 틀린 판이 1판 이상일 때만 단추를 보여 준다. */
    var missedCount = state.results.filter(function (r) { return !r.correct; }).length;
    if (missedCount) {
      var missBar = el('div', 'lf-duel-miss-bar');
      var missBtn = el('button', 'lf-btn lime lf-duel-miss-btn');
      missBtn.type = 'button';
      missBtn.id = 'lf-duel-miss-retry';
      missBtn.title = '아쉬웠던 ' + missedCount + '판만 다시 풀어 봅니다. 원래 3판 점수·배지는 그대로입니다.';
      missBtn.innerHTML = REMATCH_ICON_SVG + '아쉬움만 재대결';
      missBtn.addEventListener('click', function () { startMissedRematch(body); });
      missBar.appendChild(missBtn);
      missBar.appendChild(el('span', 'lf-duel-miss-note', '아쉬웠던 ' + missedCount + '판만 다시 풉니다 · 원래 점수·배지는 그대로'));
      card.appendChild(missBar);
    }

    /* 판별 복기 — 어느 판이 맞고 틀렸는지, 판별 한 줄 피드백을 다시 본다.
       이제 각 줄이 버튼이라 누르면(Enter·Space 포함) 그 판 문장으로 「복기에서 재대결」을 연다. */
    var reviewBlock = el('div', 'lf-duel-review-block');
    var reviewHead = el('div', 'lf-duel-review-head');
    reviewHead.appendChild(el('p', 'lf-duel-review-label', '판별 복기'));
    reviewHead.appendChild(el('span', 'lf-duel-review-hint', '줄을 누르면 그 문장으로 재대결'));
    reviewBlock.appendChild(reviewHead);
    var review = el('ol', 'lf-duel-review');
    state.results.forEach(function (r, idx) {
      var cell = el('li', 'lf-duel-review-cell');
      var item = el('button', 'lf-duel-review-item ' + (r.correct ? 'is-ok' : 'is-miss'));
      item.type = 'button';
      item.id = 'lf-duel-review-' + (idx + 1);
      item.appendChild(el('span', 'lf-duel-review-no num', (idx + 1) + '판'));
      item.appendChild(el('span', 'lf-duel-review-mark', r.correct ? '맞음' : '아쉬움'));
      item.appendChild(el('span', 'lf-duel-review-tag', '#' + r.pair.tag));
      var cue = el('span', 'lf-duel-review-cue');
      cue.innerHTML = REMATCH_ICON_SVG + '재대결';
      item.appendChild(cue);
      item.appendChild(el('span', 'lf-duel-review-text', r.pair.feedback));
      item.addEventListener('click', function () { startRematch(body, idx); });
      cell.appendChild(item);
      review.appendChild(cell);
    });
    reviewBlock.appendChild(review);
    card.appendChild(reviewBlock);

    var tipBox = el('div', 'lf-duel-tip');
    tipBox.textContent = badgeObj.tip;
    card.appendChild(tipBox);

    card.appendChild(el('p', 'lf-item-desc', '체험용 문장으로 본 감각 배지예요. 실제 자소서 진단은 내 문장을 넣어 확인하세요.'));
    body.appendChild(card);

    /* 공유·저장 액션 */
    var shareRow = el('div', 'lf-action-row lf-duel-share-row');
    var savePngBtn = el('button', 'lf-btn', '결과 카드 PNG 저장');
    savePngBtn.type = 'button';
    savePngBtn.id = 'lf-duel-save-png';
    savePngBtn.addEventListener('click', function () {
      var url = buildSharePngDataUrl(badgeObj, state.results, best);
      if (!url) return;
      savePngBtn.setAttribute('data-last-png-len', String(url.length));
      var a = document.createElement('a');
      a.href = url;
      a.download = 'landofy-duel-' + badgeObj.profile.id + '.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      savePngBtn.innerHTML = 'PNG 저장 완료 ' + CHECK_ICON_SVG;
      setTimeout(function () { savePngBtn.textContent = '결과 카드 PNG 저장'; }, 2200);
    });

    var copyBtn = el('button', 'lf-btn', '결과 문구 복사');
    copyBtn.type = 'button';
    copyBtn.id = 'lf-duel-copy';
    copyBtn.addEventListener('click', function () {
      var tagLine = state.results.map(function (r) { return '#' + r.pair.tag + '(' + (r.correct ? '맞음' : '아쉬움') + ')'; }).join(' ');
      var shareText = '[랜도파이 문장 대결] ' + badgeObj.profile.title + ' (' + score + '/' + ROUNDS + ')\n' +
        tagLine + '\n' + badgeObj.tip + '\nhttps://landofy.pages.dev/';
      var done = function () {
        copyBtn.innerHTML = '복사 완료 ' + CHECK_ICON_SVG;
        setTimeout(function () { copyBtn.textContent = '결과 문구 복사'; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareText).then(done).catch(done);
      } else {
        done();
      }
    });
    shareRow.appendChild(savePngBtn);
    shareRow.appendChild(copyBtn);
    body.appendChild(shareRow);

    /* 다음 단계 액션 */
    var row = el('div', 'lf-action-row lf-duel-actions');
    var mine = el('button', 'lf-btn lime', '내 자소서로 해보기');
    mine.type = 'button';
    mine.addEventListener('click', function () {
      var track = document.querySelector('.lf-track-row[data-step="3"]');
      if (track) track.click();
      var draft = document.getElementById('lf-draft-text');
      if (draft) {
        if (badgeObj.weakestTag && !draft.value.trim()) {
          draft.setAttribute('placeholder', '방금 놓친 #' + badgeObj.weakestTag + ' 포인트를 중심으로 내 자소서 문단을 붙여 넣어 보세요.');
        }
        draft.scrollIntoView({ behavior: 'smooth', block: 'center' });
        draft.focus({ preventScroll: true });
      }
    });
    var again = el('button', 'lf-btn', '다른 문장으로 3판 더');
    again.type = 'button';
    again.addEventListener('click', function () {
      start(body);
      /* 요약은 페이지 아래쪽에 있어 새 1판이 화면 밖에 남지 않도록 대결 카드 시작으로 올린다. */
      var duel = document.getElementById('lf-duel');
      if (duel && duel.scrollIntoView) duel.scrollIntoView({ block: 'start' });
    });
    row.appendChild(mine);
    row.appendChild(again);
    body.appendChild(row);

    /* 복기 재대결을 마치고 요약으로 돌아오면 방금 본 그 줄에 초점을 돌려준다. */
    if (typeof focusIdx === 'number') {
      var back = document.getElementById('lf-duel-review-' + (focusIdx + 1));
      if (back) back.focus();
    }
  }

  function start(body) {
    duelRunning = true;
    state = { rounds: drawRounds(), index: 0, results: [], rematch: null, missRun: null };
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
    window.addEventListener('lf-step-change', function (ev) {
      var step = ev.detail && ev.detail.step;
      if (step !== 1) setDockDuelActive(false);
      else if (duelRunning) setDockDuelActive(true);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
