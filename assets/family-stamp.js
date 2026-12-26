/**
 * assets/family-stamp.js — WITW 패밀리 5종 정복 스탬프 여권
 * - 5개 사이트(위트·일다리·랜도파이·두루모두·알바러시)를 하나의 가족 여정으로 연결
 * - 서버·로그인·개인정보 0: localStorage + 크로스 도메인 ?jst=<비트마스크> 전달로 *.pages.dev 간 스탬프 자동 동기화
 */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var STORE_KEY = 'jc_family_stamps_v1';
  var SITES = [
    { id: 'witw', bit: 1, mark: 'W', name: '위트 (WITW)', role: '직업상담 통합 자료실 43종', host: 'witw.pages.dev', local: '/' },
    { id: 'ildari', bit: 2, mark: '일', name: '일다리 (ILDARI)', role: '현장 직업상담 실무 데스크', host: 'ildari.pages.dev', local: '/desk/' },
    { id: 'landofy', bit: 4, mark: 'L', name: '랜도파이 (LANDOFY)', role: '구직자 6트랙 합격 스튜디오', host: 'landofy.pages.dev', local: '/landofy/' },
    { id: 'durumodu', bit: 8, mark: '두', name: '두루모두 (DURUMODU)', role: '대표자 인사·노무 검수 원장', host: 'durumodu.pages.dev', local: '/durumodu/' },
    { id: 'albarush', bit: 16, mark: '알', name: '알바러시 (ALBARUSH)', role: '8비트 도트 알바 타이쿤', host: 'albarush.pages.dev', local: '/albarush/' }
  ];

  function detectSite() {
    var h = String(location.hostname || '').toLowerCase();
    var p = String(location.pathname || '/').toLowerCase();
    if (h.indexOf('ildari.') === 0 || p.indexOf('/desk') === 0) return SITES[1];
    if (h.indexOf('landofy.') === 0 || p.indexOf('/landofy') === 0) return SITES[2];
    if (h.indexOf('durumodu.') === 0 || p.indexOf('/durumodu') === 0) return SITES[3];
    if (h.indexOf('albarush.') === 0 || p.indexOf('/albarush') === 0) return SITES[4];
    return SITES[0];
  }

  function isLocalHost() {
    var h = String(location.hostname || '').toLowerCase();
    return h === 'localhost' || h === '127.0.0.1' || h === '';
  }

  function countBits(mask) {
    var c = 0;
    for (var i = 0; i < SITES.length; i++) {
      if (mask & SITES[i].bit) c++;
    }
    return c;
  }

  function readStoredMask() {
    try {
      var v = parseInt(localStorage.getItem(STORE_KEY) || '0', 10);
      return (v >= 0 && v <= 31) ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveMask(mask) {
    try {
      localStorage.setItem(STORE_KEY, String(mask & 31));
    } catch (e) {}
  }

  function readIncomingMask() {
    try {
      var params = new URLSearchParams(location.search);
      var raw = params.get('jst');
      if (raw === null) return 0;
      var v = parseInt(raw, 10);
      params.delete('jst');
      var qs = params.toString();
      var nextUrl = location.pathname + (qs ? '?' + qs : '') + location.hash;
      if (history && history.replaceState) history.replaceState(null, '', nextUrl);
      return (v >= 0 && v <= 31) ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function siteHref(site, mask) {
    var base = isLocalHost() ? site.local : ('https://' + site.host + '/');
    return base + '?jst=' + (mask & 31);
  }

  function buildCertPng(mask) {
    var canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 460;
    var ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#fbfbf9';
    ctx.fillRect(0, 0, 800, 460);

    ctx.strokeStyle = '#17263b';
    ctx.lineWidth = 4;
    ctx.strokeRect(20, 20, 760, 420);
    ctx.strokeStyle = '#9a7130';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(30, 30, 740, 400);

    ctx.fillStyle = '#9a7130';
    ctx.font = '700 16px sans-serif';
    ctx.fillText('WALK INTO WORK FAMILY · 5-SITE PASSPORT', 56, 74);

    ctx.fillStyle = '#17263b';
    ctx.font = '800 38px "Malgun Gothic", sans-serif';
    ctx.fillText('WITW 패밀리 5종 스탬프 인증', 56, 134);

    ctx.fillStyle = '#475569';
    ctx.font = '500 18px "Malgun Gothic", sans-serif';
    ctx.fillText('위트 · 일다리 · 랜도파이 · 두루모두 · 알바러시 5개 사이트 완주', 56, 174);

    var sx = 56;
    SITES.forEach(function (s) {
      var ok = !!(mask & s.bit);
      ctx.fillStyle = ok ? '#0f766e' : '#e2e8f0';
      ctx.fillRect(sx, 214, 126, 116);
      ctx.strokeStyle = '#17263b';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx, 214, 126, 116);
      ctx.fillStyle = ok ? '#ffffff' : '#64748b';
      ctx.font = '800 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.mark, sx + 63, 266);
      ctx.font = '700 14px "Malgun Gothic", sans-serif';
      ctx.fillText(s.name.split(' ')[0], sx + 63, 304);
      ctx.textAlign = 'left';
      sx += 140;
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '600 14px monospace';
    var d = new Date();
    var kst = new Date(d.getTime() + (d.getTimezoneOffset() + 540) * 60000);
    var stampDate = kst.getFullYear() + '/' + String(kst.getMonth() + 1).padStart(2, '0') + '/' + String(kst.getDate()).padStart(2, '0');
    ctx.fillText('witw.pages.dev · 발급일 ' + stampDate + ' · 5 / 5 STAMPED', 56, 396);

    return canvas.toDataURL('image/png');
  }

  function flagDeckFab() {
    if (document.querySelector('.jcf-launch')) document.documentElement.classList.add('jfs-has-deckfab');
  }

  function init() {
    var current = detectSite();
    /* 위트 좌하단 «상담 플로우» 단추(.jcf-launch)가 있으면 스탬프 단추를 그 위로 올린다 (2026-12-19 검수)
       — 덱 단추는 deckfab.js가 DOMContentLoaded 뒤에 붙이므로 load·지연 확인에서도 다시 본다. */
    flagDeckFab();
    if (!document.documentElement.classList.contains('jfs-has-deckfab')) {
      window.addEventListener('load', flagDeckFab, { once: true });
      setTimeout(flagDeckFab, 1200);
    }
    var prevMask = readStoredMask();
    var incMask = readIncomingMask();
    var merged = (prevMask | incMask | current.bit) & 31;
    var newlyStamped = !(prevMask & current.bit);
    saveMask(merged);

    var count = countBits(merged);

    /* 플로팅 트리거 버튼 */
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'jfs-fab';
    fab.id = 'jcStampFab';
    fab.setAttribute('aria-haspopup', 'dialog');
    fab.setAttribute('aria-label', 'WITW 패밀리 5종 스탬프 열기 (' + count + '/5)');
    if (count === 5) fab.setAttribute('data-complete', '1');
    fab.innerHTML = '<span class="jfs-fab-pip" aria-hidden="true"></span><span>5종 스탬프</span><span class="jfs-fab-cnt" id="jcStampCnt">' + count + '/5</span>';

    /* 모달 오버레이 */
    var ov = document.createElement('div');
    ov.className = 'jfs-ov';
    ov.id = 'jcStampOv';
    ov.hidden = true;

    var box = document.createElement('div');
    box.className = 'jfs-box';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'jcStampTitle');

    function renderModal() {
      var m = readStoredMask() | merged;
      var c = countBits(m);
      var pct = (c / SITES.length).toFixed(2);
      var itemsHtml = SITES.map(function (s) {
        var stamped = !!(m & s.bit);
        var isHere = s.id === current.id;
        return '<div class="jfs-item' + (stamped ? ' is-stamped' : '') + '">' +
          '<div class="jfs-item-l">' +
            '<span class="jfs-seal" aria-hidden="true">' + (stamped ? '✓' : s.mark) + '</span>' +
            '<div class="jfs-item-txt">' +
              '<span class="jfs-item-name">' + s.name + '</span>' +
              '<span class="jfs-item-desc">' + s.role + '</span>' +
            '</div>' +
          '</div>' +
          (isHere
            ? '<span class="jfs-go is-here">현재 위치</span>'
            : '<a class="jfs-go" href="' + siteHref(s, m) + '">' + (stamped ? '다시 방문' : '방문하기 →') + '</a>') +
        '</div>';
      }).join('');

      box.innerHTML =
        '<div class="jfs-hd">' +
          '<div class="jfs-title-wrap">' +
            '<h2 class="jfs-h" id="jcStampTitle">WITW 패밀리 5종 스탬프</h2>' +
            '<p class="jfs-sub">다섯 사이트를 둘러보며 5종 스탬프를 모아 보세요. 서버 저장 없이 브라우저에서 이어집니다.</p>' +
          '</div>' +
          '<button type="button" class="jfs-x" id="jcStampClose" aria-label="5종 스탬프 여권 닫기">×</button>' +
        '</div>' +
        '<div class="jfs-bar-wrap">' +
          '<div class="jfs-bar-meta"><span>5종 스탬프 진행률</span><span>' + c + ' / 5 (' + Math.round((c / 5) * 100) + '%)</span></div>' +
          '<div class="jfs-bar" aria-hidden="true"><span class="jfs-bar-fill" style="--p:' + pct + '"' + (c === 5 ? ' data-complete="1"' : '') + '></span></div>' +
        '</div>' +
        '<div class="jfs-grid">' + itemsHtml + '</div>' +
        '<div class="jfs-complete" id="jcStampComplete"' + (c === 5 ? '' : ' hidden') + '>' +
          '<p class="jfs-comp-h">WITW 패밀리 5종 스탬프 완료!</p>' +
          '<p class="jfs-comp-p">위트·일다리·랜도파이·두루모두·알바러시 다섯 가족을 모두 만나 보셨습니다. 5종 스탬프 인증서를 저장하거나 공유해 보세요.</p>' +
          '<div class="jfs-comp-acts">' +
            '<button type="button" class="jfs-btn" id="jcStampPng">5종 스탬프 인증서 저장</button>' +
            '<button type="button" class="jfs-btn is-ghost" id="jcStampCopy">5종 스탬프 문구 복사</button>' +
          '</div>' +
        '</div>';

      var closeBtn = document.getElementById('jcStampClose');
      if (closeBtn) closeBtn.addEventListener('click', close);

      var pngBtn = document.getElementById('jcStampPng');
      if (pngBtn) {
        pngBtn.addEventListener('click', function () {
          var url = buildCertPng(m);
          if (!url) return;
          pngBtn.setAttribute('data-last-png-len', String(url.length));
          var a = document.createElement('a');
          a.href = url;
          a.download = 'witw-family-5stamp-cert.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          pngBtn.textContent = '인증서 저장 완료 ✓';
          setTimeout(function () { pngBtn.textContent = '5종 스탬프 인증서 저장'; }, 2200);
        });
      }

      var copyBtn = document.getElementById('jcStampCopy');
      if (copyBtn) {
        copyBtn.addEventListener('click', function () {
          var txt = '[5종 스탬프 완료] 위트 · 일다리 · 랜도파이 · 두루모두 · 알바러시 5/5 스탬프 달성! https://witw.pages.dev/';
          var done = function () {
            copyBtn.textContent = '복사 완료 ✓';
            setTimeout(function () { copyBtn.textContent = '5종 스탬프 문구 복사'; }, 2000);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(done).catch(done);
          } else {
            done();
          }
        });
      }
    }

    function open() {
      renderModal();
      ov.hidden = false;
      var closeBtn = document.getElementById('jcStampClose');
      if (closeBtn) closeBtn.focus();
    }

    function close() {
      ov.hidden = true;
      fab.focus();
    }

    fab.addEventListener('click', open);
    ov.addEventListener('click', function (e) {
      if (e.target === ov) close();
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !ov.hidden) close();
    });

    ov.appendChild(box);
    /* 2026-12-27: 일다리(데스크)는 왼손 아래 고정 자리에 「예시 1건 바로 돌려보기」 단추와 하단 상태줄
       (「선택 없음·도구 대기·서버 미저장」)이 있어 떠 있는 알약이 그 글자를 가렸다(실화면 QA).
       일다리는 앱 하단 상태줄(footer.status)이 있으니 그 안의 한 칸으로 앉힌다 — 떠 있지 않으니 무엇도 가리지 않는다. */
    /* 2026-12-27 후속: 위트 대문(홈)은 첫 화면 왼쪽 아래까지 히어로 제목(「오늘은 … 보고 싶어요.」)이 차 있고
       문서 끝 푸터 글자도 같은 자리에 있어, 떠 있는 알약이 제목·푸터 글자 위에 겹쳤다(실화면 QA).
       대문 푸터에 자리를 마련해 두면([data-jfs-dock]) 그 안의 한 칸으로 앉힌다 — 떠 있지 않으니 아무것도 가리지 않는다. */
    var stampStatus = current.id === 'ildari' ? document.querySelector('footer.status')
      : (current.id === 'witw' ? document.querySelector('[data-jfs-dock]') : null);
    if (stampStatus) {
      fab.className += ' jfs-fab-docked';
      stampStatus.insertBefore(fab, stampStatus.querySelector('.st-ver') || null);
    } else {
      document.body.appendChild(fab);
    }
    document.body.appendChild(ov);

    /* 알바러시는 꾸미기(첫 화면)에서만 스탬프 단추를 보인다 — 번화가/튜토리얼/오프닝/근무/정산
       화면의 버튼을 가리지 않도록 자동 숨김 (2026-12-23 QA: 실제 섹션 id로 수정) */
    if (current.id === 'albarush') {
      var ALBARUSH_HIDE_SECTIONS = ['secStreet', 'secTutorial', 'secOpening', 'secPlay', 'secReceipt'];
      var syncPlayHide = function () {
        var playing = ALBARUSH_HIDE_SECTIONS.some(function (id) {
          var el = document.getElementById(id);
          return el && !el.classList.contains('hidden');
        });
        fab.classList.toggle('is-hidden', playing);
      };
      syncPlayHide();
      try {
        var mo = new MutationObserver(syncPlayHide);
        ALBARUSH_HIDE_SECTIONS.forEach(function (id) {
          var el = document.getElementById(id);
          if (el) mo.observe(el, { attributes: true, attributeFilter: ['class'] });
        });
      } catch (e) {}
    }

    /* 첫 방문 시 스탬프 획득 토스트 */
    if (newlyStamped) {
      var toast = document.createElement('div');
      toast.className = 'jfs-toast';
      toast.setAttribute('role', 'status');
      toast.textContent = '5종 스탬프 획득! ' + current.name + ' (' + count + '/5)';
      document.body.appendChild(toast);
      requestAnimationFrame(function () { toast.classList.add('is-on'); });
      setTimeout(function () {
        toast.classList.remove('is-on');
        setTimeout(function () { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 260);
      }, 3000);
    }

    window.JCFamilyStamp = {
      getMask: function () { return readStoredMask(); },
      count: function () { return countBits(readStoredMask()); },
      open: open,
      close: close
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
