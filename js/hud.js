// HUD·오버레이. 교육 문구는 화면을 가리지 않는다: 짧게, 가장자리에, 자동으로 사라진다.
TG.hud = (function () {
  var $ = function (id) { return document.getElementById(id); };
  var el = {}, settings = { hints: true, stopbar: true, sound: true };
  var noticeT = 0, hintT = 0, hintGap = 0;
  var RE_PAREN = new RegExp('[ ]*[(][^)]*[)][ ]*', 'g');   // 도로 이름의 「(왕복 8차로)」를 뗀다 — 좁은 폰에서 계기 칸이 두 줄로 커졌다

  function init(s) {
    settings = s;
    ['hud', 'speed', 'stopbar', 'stopbarWrap', 'stopdist', 'gap', 'score', 'timer', 'stops', 'sirenState', 'notice', 'hint', 'vignette', 'target', 'section', 'gear',
     'title', 'intro', 'pause', 'ticket', 'end', 'best', 'ticketOptions', 'ticketTimer', 'ticketResult', 'ticketQuestion', 'btnTicketClose', 'endStats', 'touch', 'btnSiren', 'introLines', 'introSkip']
      .forEach(function (id) { el[id] = $(id); });
    el.stopbarWrap.style.display = settings.stopbar ? '' : 'none';
  }
  function setSpeed(kmh, stopDist, limitKmh) {
    var k = Math.round(kmh);
    if (el._speed !== k) { el._speed = k; el.speed.textContent = k; el.speed.classList.toggle('over', k > limitKmh + 10); }
    var w = Math.min(100, stopDist / 60 * 100);
    el.stopbar.style.width = w + '%';
    el.stopbar.style.background = stopDist > 35 ? '#ff5d5d' : stopDist > 18 ? '#ffb340' : '#5ad37a';
    el.stopdist.textContent = stopDist < 0.5 ? '—' : Math.round(stopDist) + 'm';
  }
  function setGap(sec) {
    if (sec === null) { el.gap.style.opacity = 0; return; }
    el.gap.style.opacity = 1; el.gap.textContent = '앞차 ' + sec.toFixed(1) + '초';
    el.gap.className = sec < 1 ? 'gap danger' : sec < 2 ? 'gap warn' : 'gap';
  }
  // 좁은 폰에서 한 줄에 들어가야 한다 — 도로 이름의 괄호(왕복 N차로)는 뗀다(계기 칸이 두 줄로 커졌다)
  // where(v0.10.36 · 소유자 「반포대로 제한 50 이라고 하면 어디 부근 — 서초역을 지나고 있다든지」): 📍 가까운 교차로·역·IC
  function setSection(name, limit, where) {
    var nm = String(name).replace(RE_PAREN, ''), lim = (limit === '—' || limit >= 999) ? '없음' : limit, t = nm + ' · 제한 ' + lim + (where ? ' · 📍' + where : '');
    if (el._sec !== t) {
      el._sec = t; el.section.textContent = t;
      // 세로 화면 한 줄 계기 칸(v0.9.98): 제한속도 표지 · 도로명을 따로 보인다
      var lb = document.getElementById('limitBadge'), rn = document.getElementById('roadName');
      if (lb) { lb.textContent = lim === '없음' ? '—' : lim; lb.classList.toggle('none', lim === '없음'); }
      if (rn) rn.textContent = nm.replace(/\s*·\s*어린이보호구역/, ' 🚸') + (where ? ' · 📍' + where : '');
    }
  }
  function setGear(g) { if (el._gear !== g) { el._gear = g; el.gear.textContent = g === 'R' ? 'R 후진' : ''; el.gear.style.display = g === 'R' ? '' : 'none'; } }
  function setScore(n) { el.score.textContent = n; }
  function setTimer(sec) { var m = Math.floor(sec / 60), s = Math.floor(sec % 60); el.timer.textContent = m + ':' + (s < 10 ? '0' : '') + s; }
  function setStops(n) { el.stops.textContent = n; }
  function setSiren(on) { el.sirenState.textContent = on ? '경광등 ON' : ''; el.sirenState.classList.toggle('on', on); if (el.btnSiren) el.btnSiren.classList.toggle('active', on); }
  // 안내 글은 textContent 로 그린다 — 코드 곳곳의 `**강조**` 표시가 **별표 그대로** 화면에 찍혔다(v0.9.93 에서 발견). 한 곳에서 걷어 낸다.
  function plain(t) { return String(t == null ? '' : t).replace(/\*\*/g, ''); }
  function setTarget(text) { el.target.textContent = plain(text); el.target.style.display = text ? '' : 'none'; }
  // 📏 안내문 표시 시간 상한(v0.10.15) — 화면 위쪽이 글로 덮여 있으면 앞 도로를 못 본다.
  //  기준선 계측에서 안내문이 근무 시간의 24~42% 를 덮고 있었다(목표 15%). 긴 설명은 💭 안내 줄·학습 화면으로 보낸다.
  //  이 값은 게임 설계값이다.
  var NOTICE_MAX = { alert: 3200, bad: 3000, warn: 2400, good: 2400, info: 2200 };
  function notice(text, kind, ms) {
    if (TG.game && TG.game.auto && TG.game.auto.on()) text = String(text).replace(/ ?\(\+\d+\)/g, '');   // 🤖 오토 중에는 점수가 없으니 점수 표시도 뺀다
    ms = Math.min(ms || 2200, NOTICE_MAX[kind || 'info'] || 2400);
    if (TG.metricsNotice) TG.metricsNotice(text, ms);   // 📏 F5 안내문 시간(보기만 한다)
    el.notice.textContent = plain(text); el.notice.className = 'notice ' + (kind || 'info'); el.notice.style.opacity = 1; noticeT = ms / 1000;
    pushKidChips();
  }
  // 좁은 화면에서는 안내문이 두세 줄이 되어 **어린이 4단계 칩을 덮었다**(화면 점검에서 발견).
  // 안내문 높이만큼 칩을 아래로 내린다. 안내문이 사라지면 되돌린다.
  function pushKidChips() {
    var kn = document.getElementById('kidNow'); if (!kn) return;
    var h = el.notice.style.opacity > 0 ? el.notice.getBoundingClientRect().height : 0;
    kn.style.transform = h > 40 ? 'translateY(' + Math.round(h - 34) + 'px)' : '';
  }
  function hint(text) {
    if (!settings.hints || hintGap > 0) return;
    hintGap = 2.5; el.hint.textContent = plain(text); el.hint.style.opacity = 1; hintT = 3.2;
  }
  function tick(dt) {
    if (noticeT > 0) { noticeT -= dt; if (noticeT <= 0) { el.notice.style.opacity = 0; pushKidChips(); } }
    var non = noticeT > 0; if (el._non !== non) { el._non = non; document.body.classList.toggle('noticeon', non); }
    var hon = hintT > 0; if (el._hon !== hon) { el._hon = hon; document.body.classList.toggle('hinton', hon); }   // 세로 화면: 알림이 떠 있으면 안내 줄을 잠깐 감춘다(같은 자리)
    if (hintT > 0) { hintT -= dt; if (hintT <= 0) el.hint.style.opacity = 0; }
    if (hintGap > 0) hintGap -= dt;
  }
  function vignette(a) { el.vignette.style.opacity = TG.clamp(a, 0, 1); }
  function show(id, on) { el[id].style.display = on ? 'flex' : 'none'; }
  // 타이틀에 **누적 근무 일지**를 함께 보인다 — 한 판이 끝나면 아무것도 안 남던 것을 메운다.
  function showTitle(best, careerLine) {
    var a = best ? '최고 기록 ' + best.score + '점 · 단속 ' + best.stops + '건' : '';
    el.best.textContent = careerLine ? (a ? a + '\n' + careerLine : careerLine) : a;
    el.best.classList.toggle('two', !!(a && careerLine));
    show('title', true);
  }
  function hideTitle() { show('title', false); }
  function showIntro(on) { show('intro', on); }
  // 인트로 자막: 배열 중 idx 까지 보이게
  function introLines(lines, idx) {
    el.introLines.innerHTML = lines.map(function (l, i) { return '<div class="il' + (i <= idx ? ' on' : '') + (l.big ? ' big' : '') + (l.small ? ' small' : '') + '">' + l.text + '</div>'; }).join('');
  }
  function showPause(on) { show('pause', on); }
  function showEnd(stats) {
    var acc = stats.stops ? Math.round(stats.correct / stats.stops * 100) : 0, starsN = stats.stars === undefined ? 0 : stats.stars, sh = '';
    for (var si = 0; si < 5; si++) sh += '<span class="' + (si < starsN ? 'on' : 'off') + '">★</span>';
    // ⭐ 경찰 근무는 **이름이 붙은 별 세 개**로 보인다(재미 설계 #4) — 무엇을 하면 별이 켜지는지 보여야 다시 한다
    var gh = '';
    // 📖 캠페인 장 결과(출근하기로 연 판)
    var chh = stats.chapter ? '<div class="chapres ' + (stats.chapter.ok ? 'ok' : 'no') + '"><b>📖 ' + stats.chapter.month + ' 「' + stats.chapter.title + '」 ' + (stats.chapter.ok ? '완료!' : '— 아직') + '</b>' +
      stats.chapter.goals.map(function (g) { return '<span>' + (g.ok ? '✔ ' : '— ') + g.t + '</span>'; }).join('') + '</div>' : '';
    // 📊 지금 이 시각 실제 사고(v0.10.120) — 이 근무를 시작한 자리(장 결과 바로 아래)
    if (stats.nowRisk) chh += '<div class="nowrisk">📊 근무 자리 · ' + stats.nowRisk + (stats.nowRiskFatal ? '<br>' + stats.nowRiskFatal : '') + '<small>TAAS 교통사고분석시스템 · 교차로 둘레 150m 근사 · 공식 위험도 아님</small></div>';
    if (stats.goals) {
      sh = ''; stats.goals.forEach(function (g) { sh += '<span class="' + (g.ok ? 'on' : 'off') + '">★</span>'; });
      gh = '<div class="goals">' + stats.goals.map(function (g) {
        return '<div class="goal ' + (g.ok ? 'ok' : 'no') + '"><b>' + (g.ok ? '★' : '☆') + ' ' + g.t + '</b>' + (g.ok ? '' : '<span>다음엔 · ' + g.hint + '</span>') + '</div>';
      }).join('') + '</div>';
    }
    var bh = (stats.badges || []).map(function (b) { return '<span class="badge2' + (b.gold ? ' gold' : '') + '">' + b.text + '</span>'; }).join('');
    el.endStats.innerHTML =
      (stats.dexNew && stats.dexNew.length ? '<div class="hoodres dexres">📚 도감에 새 칸 — ' + stats.dexNew.slice(0, 3).join(' · ') + '</div>' : '') +
      (stats.hood && stats.hood.length ? '<div class="hoodres">🗺 동네 안전 지수 — ' + stats.hood.slice(0, 2).map(function (h) { return h.name.replace(/ ?(사거리|교차로)$/, '') + ' ' + h.before + '→<b>' + h.after + '</b>'; }).join(' · ') + '</div>' : '') +
      chh + '<div class="stars' + (stats.goals ? ' three' : '') + '">' + sh + '</div>' + gh + (stats.teaser ? '<div class="teaser">' + stats.teaser + '</div>' : '') + (bh ? '<div class="badges">' + bh + '</div>' : '') +
      '<div class="row"><span>점수</span><b>' + stats.score + '</b></div>' +
      '<div class="row"><span>단속</span><b>' + stats.stops + '건 (정답률 ' + acc + '%)</b></div>' +
      '<div class="row"><span>보행자 계도</span><b>' + (stats.warned || 0) + '건</b></div>' +
      '<div class="row"><span>안전 주행 감점</span><b>' + stats.penalty + '</b></div>' +
      '<div class="row"><span>목격한 위반</span><b>' + stats.witnessed + '건</b></div>' +
      (stats.incidents ? '<div class="row"><span>✅ 현장 안전조치</span><b>' + stats.incidents + '건</b></div>' : '') +
      (stats.triage ? '<div class="row"><span>📡 동시 신고 판단</span><b>' + (stats.triageOk || 0) + ' / ' + stats.triage + ' 맞힘</b></div>' : '') +
      (stats.dispatches ? '<div class="row"><span>🚨 112 긴급출동</span><b>' + stats.dispatches + '건 · 제시간 ' + (stats.dispatchOnTime || 0) + (stats.emergFast ? ' · 교차로 과속 ' + stats.emergFast : '') + '</b></div>' : '') +
      ((stats.videos || stats.radios || stats.handedOver) ? '<div class="row"><span>📹 영상 단속 · 📡 무전</span><b>' + (stats.videos || 0) + '건 · ' + (stats.radios || 0) + '회' + (stats.handedOver ? ' (인계 ' + stats.handedOver + ')' : '') + '</b></div>' : '') +
      '<div class="lesson">오늘 배운 것: ' + stats.lesson + '</div>' + (stats.reason ? '<div class="reason">' + stats.reason + '</div>' : '') +
      // 틀린 것을 그냥 지나치지 않는다 — 무엇을 다시 봐야 하는지 여기서 말해 준다
      (stats.review ? '<div class="review">📕 다시 볼 것 · ' + stats.review + '</div>' : '') +
      // 📅 오늘의 임무(v0.10.36) — 내일 다시 올 이유
      (stats.daily && stats.daily.list ? '<div class="daily"><div class="dl-h">📅 오늘의 임무' + (stats.daily.streak ? ' · 🔥 ' + stats.daily.streak + '일 연속' : '') + '</div>' + stats.daily.list.map(function (m) {
        return '<div class="dl-r' + (m.done ? ' done' : '') + '"><span>' + (m.done ? '✅ ' : '⬜ ') + m.text + '</span><i><b style="width:' + Math.round(m.prog / m.goal * 100) + '%"></b></i><em>' + m.prog + '/' + m.goal + '</em></div>';
      }).join('') + '</div>' : '') +
      // 🎖 계급 막대 — 오늘 얼마나 올랐고 다음 계급까지 얼마 남았는지. 아이들이 다음 판을 시작하는 이유가 된다.
      (stats.rank ? '<div class="rankrow"><span class="rk-ic">' + (stats.rankImg ? '<img alt="' + stats.rank.name + ' 계급장" src="' + stats.rankImg + '">' : '🎖') + '</span><span class="rk-nm">' + stats.rank.name + '</span>' +
        '<span class="rk-bar"><i style="width:' + Math.round(stats.rankPct * 100) + '%"></i></span>' +
        '<span class="rk-xp">' + (stats.rankPts || 0) + '점' + (stats.rankGain ? ' (+' + stats.rankGain + ')' : '') + '</span></div>' +
        '<div class="rankfoot">' + (stats.rankUps ? '🎉 오늘 진급! ' : '') +
        (stats.rankNext ? '다음 계급 ' + stats.rankNext.name + '까지 ' + stats.rankLeft + '점(진급 점수 ' + stats.rankNext.pt + '점)' : '최고 계급 경감') +
        (stats.bestCombo >= 2 ? ' · 최고 연속 🔥 ' + stats.bestCombo : '') + '</div>' : '') +
      // 🔗 오늘의 작전(사건 사슬)과 👤 내가 바꾼 얼굴 — 「다음 판」의 이유가 된다
      (stats.story ? '<div class="chain">📋 ' + stats.story.name + ' — ' + stats.story.done + '/' + stats.story.steps + ' 단계' +
        (stats.story.ok ? ' <b>작전 완료</b>' : ' (미완)') +
        ((stats.story.cleared || 0) > 1 ? ' · 오늘 작전 ' + stats.story.cleared + '건' : '') +
        (stats.story.changed && stats.story.changed.length
          ? '<span>👤 ' + stats.story.changed.map(function (c) { return c.name + ' — 다음에는 ' + c.fix; }).join(' · ') + '</span>' : '') +
        '</div>' : '') +
      (stats.career ? '<div class="career">📒 ' + stats.career + '</div>' : '');
    show('end', true);
  }
  function hideEnd() { show('end', false); }
  function showTicket(options, seconds, onChoice, question) {
    el.ticketOptions.innerHTML = ''; el.ticketResult.innerHTML = ''; el.ticketResult.style.display = 'none';
    ticketPic('');
    el.btnTicketClose.style.display = 'none'; el.ticketQuestion.style.display = ''; el.ticketTimer.style.width = '100%';
    el.ticketQuestion.textContent = question || '위반 내용을 고르세요';
    options.forEach(function (o) {
      var b = document.createElement('button'); b.className = 'opt'; b.textContent = o.name; b.setAttribute('data-id', o.id);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); TG.audio.ui(); onChoice(o.id); });
      el.ticketOptions.appendChild(b);
    });
    show('ticket', true);
  }
  function ticketPic(html) { var p = document.getElementById('ticketPic'); if (!p) return; p.innerHTML = html || ''; p.parentNode.classList.toggle('haspic', !!html); }
  function ticketTimer(frac) { el.ticketTimer.style.width = Math.max(0, frac * 100) + '%'; }
  function ticketResult(lines, kind, onClose) {
    ticketPic('');
    el.ticketOptions.innerHTML = ''; el.ticketQuestion.style.display = 'none'; el.ticketResult.style.display = 'block';
    el.ticketResult.className = 'result ' + kind;
    if (TG.game && TG.game.auto && TG.game.auto.on()) lines = lines.map(function (l) { return String(l).replace(/ ?\([+\-−]\d+\)/g, ''); });   // 🤖 오토 중에는 점수에 넣지 않는다
    el.ticketResult.innerHTML = lines.map(function (l, i) { return '<div class="' + (i === 0 ? 'main' : 'sub') + '">' + l + '</div>'; }).join('');
    el.btnTicketClose.style.display = '';
    var closed = false, close = function () { if (closed) return; closed = true; onClose(); };
    el.btnTicketClose.onclick = close; el._ticketClose = close;
    setTimeout(close, 4500);
  }
  function hideTicket() { show('ticket', false); el._ticketClose = null; }
  function closeTicketNow() { if (el._ticketClose) el._ticketClose(); }
  function setHints(on) { settings.hints = on; }
  function setStopbar(on) { settings.stopbar = on; el.stopbarWrap.style.display = on ? '' : 'none'; }
  function showTouch(on) { el.touch.style.display = on ? 'block' : 'none'; }
  function showHud(on) { el.hud.style.display = on ? 'block' : 'none'; }
  function setTimerText(t) { el.timer.textContent = t; }
  // 게임 감각: 점수 팝(떠오르는 숫자) · 위반 포착 플래시 · 별 터짐
  function pop(text, kind) { var box = $('pops'); if (!box || (TG.game && TG.game.auto && TG.game.auto.on() && /\+\d/.test(text))) return; var d = document.createElement('div'); d.className = 'pop ' + (kind || ''); d.textContent = text; d.style.left = (44 + (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * 12) + '%'; box.appendChild(d); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1400); }
  function flash() { var f = $('flash'); if (!f) return; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
  function burst(emoji, n) { var box = $('pops'); if (!box) return; for (var i = 0; i < (n || 8); i++) { var s = document.createElement('div'); s.className = 'burst'; s.textContent = emoji; var a = (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * Math.PI * 2, r = 60 + (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * 120; s.style.left = '50%'; s.style.top = '42%'; s.style.setProperty('--dx', Math.cos(a) * r + 'px'); s.style.setProperty('--dy', (Math.sin(a) * r - 40) + 'px'); box.appendChild(s); (function (el2) { setTimeout(function () { if (el2.parentNode) el2.parentNode.removeChild(el2); }, 1500); })(s); } }
  function setSectionText(t) { if (el._sec !== t) { el._sec = t; el.section.textContent = t; } }
  function hintNow(text) { hintGap = 0; hint(text); }   // 감속 시점처럼 급한 안내: 간격 무시
  // 모드를 바꿀 때 앞 모드의 안내를 **지운다**. hint('') 는 hintGap 에 막히고 빈 글씨로 남을 뿐이라 따로 둔다.
  function clearHint() { hintGap = 0; hintT = 0; el.hint.textContent = ''; el.hint.style.opacity = 0; noticeT = 0; el.notice.style.opacity = 0; }
  return { init: init, setTimerText: setTimerText, setSectionText: setSectionText, pop: pop, flash: flash, burst: burst, hintNow: hintNow, setSpeed: setSpeed, setGap: setGap, setScore: setScore, setTimer: setTimer, setStops: setStops, setSiren: setSiren, setSection: setSection, setGear: setGear,
           setTarget: setTarget, notice: notice, hint: hint, clearHint: clearHint, vignette: vignette, showTitle: showTitle, hideTitle: hideTitle, showIntro: showIntro, introLines: introLines, showPause: showPause,
           showEnd: showEnd, hideEnd: hideEnd, noticeLeft: function () { return noticeT; }, showTicket: showTicket, ticketPic: ticketPic, ticketTimer: ticketTimer, ticketResult: ticketResult, hideTicket: hideTicket,
           closeTicketNow: closeTicketNow, setHints: setHints, setStopbar: setStopbar, showTouch: showTouch, showHud: showHud, tick: tick };
})();
