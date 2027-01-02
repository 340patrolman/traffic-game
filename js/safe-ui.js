/* 🖥 교통안전 이야기 — 화면 글자·단추·이야기 고르기. 폰(세로·가로) 먼저, 큰 화면(행사장)에서도 그대로. */
(function () {
  var $ = function (i) { return document.getElementById(i); }, film = null, cards = [], lastI = 0, running = false, last = 0, q = /[?&]q=(\w+)/.exec(location.search), LOW = q ? q[1] === 'low' : false, done = TG.save && TG.save.get ? TG.save.get('safe_done', {}) || {} : {}, auto = /[?&]auto=1/.test(location.search), laws = null, kiosk = /[?&]kiosk=1/.test(location.search);
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function show(id, on) { $(id).classList.toggle('on', !!on); }
  var look = null, UI = {
    sub: function (s) { var e = $('sub'); if (!s) { e.classList.remove('on'); return; } e.innerHTML = (s.who ? '<b class="' + (s.k || '') + '">' + esc(s.who) + '</b>' : '') + '<span>' + esc(s.t) + '</span>'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
    step: function (s) { $('step').textContent = s || ''; show('step', !!s); },
    title: function (t) { if (t) { $('ttl').innerHTML = '<small>' + esc(t.s) + '</small>' + esc(t.t); } show('ttl', !!t); },
    mode: function (m) { document.body.dataset.fx = m || ''; },
    mark: function (p, t) { var e = $('mark'); if (!p) { e.classList.remove('on'); return; } e.style.left = (p.x * 100) + '%'; e.style.top = (p.y * 100) + '%'; $('markT').textContent = t; e.classList.add('on'); },
    pick: function (P, cb, seen) { var e = $('pick'); if (!P) { show('pick', false); $('ghost').classList.remove('on'); return; } $('pq').textContent = P.q; var o = $('po'); o.innerHTML = ''; P.o.forEach(function (x, i) { var b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<i>' + x.i + '</i><span>' + esc(x.t) + '</span>' + (seen && seen[x.go] && !x.ok ? '<em>해 봤어요</em>' : ''); b.addEventListener('click', function () { if (e.classList.contains('on')) cb(i); }); o.appendChild(b); }); o.dataset.n = P.o.length; show('pick', true); },
    ghost: function (i) { var b = $('po').children[i], g = $('ghost'); if (!b || g.classList.contains('on')) return; var r = b.getBoundingClientRect(); g.style.left = (r.left + r.width * 0.72) + 'px'; g.style.top = (r.top + r.height * 0.62) + 'px'; g.classList.add('on'); b.classList.add('press'); },
    press: function (v) { $('bigb').classList.toggle('dn', v === undefined || !!v); },
    phone: function (L) { var e = $('phone'); if (!L) { e.classList.remove('on'); return; } e.innerHTML = ''; L.forEach(function (x) { var p = document.createElement('p'); if (x[0] === '>') { p.className = 'me'; x = x.slice(1); } p.textContent = x; e.appendChild(p); }); e.classList.add('on'); },
    hud: function (h) {
      if (!h) { show('look', false); look = null; return; } if (h.kind) { look = h; $('lq').textContent = h.q; $('lp').innerHTML = ''; for (var i = 0; i < h.n; i++) { var s = document.createElement('span'); s.textContent = i % 2 ? '오른쪽' : '왼쪽'; $('lp').appendChild(s); } $('lm').textContent = ''; $('bigb').textContent = h.btn || ''; $('bigb').classList.remove('dn'); show('look', true); $('look').dataset.kind = h.kind; }
      if (h.done !== undefined) [].forEach.call($('lp').children, function (c, i) { c.className = i < h.done ? 'ok' : i === h.done ? 'now' : ''; }); if (h.dir !== undefined) { $('lL').classList.toggle('hint', h.dir > 0); $('lR').classList.toggle('hint', h.dir < 0); } if (h.msg !== undefined) $('lm').textContent = h.msg;
      if (look && look.kind === 'brake' && h.val !== undefined) { $('gv').textContent = h.val; }
    }
  };
  function hold(id, d) { var b = $(id), up = function () { if (look && look.on && b._d) { b._d = 0; look.on(0); } }; b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); b._d = 1; if (look && look.on) look.on(d); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { b.addEventListener(n, up); }); }

  // ───────── 고르기 화면 ─────────
  // 나이·역할로 추려 보기. ?class=kid|bike|tot 이면 그 교실 이야기부터(교실 성장판·QR 이 연다)
  var CLS = { kid: ['어린이', './?class=kid', '어린이 교실에서 직접 건너기'], bike: ['청소년', './?class=bike', '자전거 교실에서 직접 타기'], tot: ['영아', './?class=tot', '토수니 교실에서 직접 하기'] }, who = (/[?&]class=(\w+)/.exec(location.search) || [])[1], filt = CLS[who] ? CLS[who][0] : '';
  function chips() { var F = $('filt'), L = []; cards.forEach(function (c) { if (L.indexOf(c.who) < 0) L.push(c.who); }); F.innerHTML = ''; [''].concat(L).forEach(function (w) { var b = document.createElement('button'); b.type = 'button'; b.textContent = w || '모두'; b.setAttribute('aria-pressed', w === filt); b.addEventListener('click', function () { filt = w; menu(); }); F.appendChild(b); }); }
  function menu() { running = false; show('menu', true); show('end', false); document.body.dataset.scr = 'menu'; if (film) film.stop(); chips(); var L = $('cards'); L.innerHTML = ''; cards.forEach(function (c, i) { if (filt && c.who !== filt) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'card' + (done[c.id] ? ' done' : ''); b.innerHTML = '<i>' + c.icon + '</i><em>' + esc(c.who) + '</em><strong>' + esc(c.name) + '</strong>' + (done[c.id] ? '<u>★</u>' : ''); b.addEventListener('click', function () { start(i); }); L.appendChild(b); }); L.scrollLeft = 0; var n = cards.filter(function (c) { return done[c.id]; }).length; $('prog').textContent = n ? '배지 ' + n + ' / ' + cards.length : ''; if (nearWait) setTimeout(nearPut, 60); }
  function nextI() { for (var k = 1; k <= cards.length; k++) { var j = (lastI + k) % cards.length; if (!filt || cards[j].who === filt) return j; } return lastI; }
  function start(i) { lastI = i; if (TG.audio) TG.audio.resume(); show('menu', false); show('end', false); document.body.dataset.scr = 'play'; $('load').classList.add('on'); setTimeout(function () { var went = false; function go() { if (went || lastI !== i) return; went = true; film.auto(auto); film.open(cards[i], end); running = true; $('load').classList.remove('on'); } if (!TG.audio || !TG.audio.voiceLoad) return go(); setTimeout(go, 2500); TG.audio.voiceLoad(cards[i].id).then(go, go); }, 30); }   // 목소리를 먼저 받는다(늦으면 2.5초 뒤 그냥 시작)
  function lawLine(c) { if (!laws || !c.law) return ''; var v = (laws.violations || []).filter(function (x) { return x.id === c.law; })[0] || (laws.safeStory || {})[c.law]; return v && v.law && v.law.article ? '도로교통법 ' + v.law.article.replace(/\(.*$/, '').trim() : ''; }
  function end(c) { running = false; done[c.id] = 1; if (TG.save && TG.save.set) TG.save.set('safe_done', done); document.body.dataset.scr = 'end'; $('eI').textContent = c.icon; $('eR').textContent = c.rule; $('eA').textContent = c.adult + (lawLine(c) ? ' (' + lawLine(c) + ')' : ''); $('eT').textContent = c.talk; var k = CLS[c.cls]; $('eTry').style.display = k ? '' : 'none'; if (k) { $('eTry').href = k[1]; $('eTry').textContent = k[2]; } show('end', true); if (TG.audio && TG.audio.ready) TG.audio.totFanfare(); if (TG.audio) TG.audio.say(c.rule, { kind: 'narrator' }); if (kiosk || auto) { clearTimeout(end.t); end.t = setTimeout(function () { if (document.body.dataset.scr === 'end') start(nextI()); }, 9000); } }
  UI.idle = function () { };

  // ───────── 📍 내 동네(js/near.js) ─────────
  // 켤 때 자리를 한 번 묻고, 허락하면 둘레 자료로 무대를 다시 짓는다. 자리 값은 저장하지 않고 「켬·끔」만 기억한다. ?near=위도,경도 = 그 자리로 · ?near=0 = 끔
  var NQ = /[?&]near=([-\d.]+)(?:,([-\d.]+))?/.exec(location.search), nearN = null, nearOn = false, nearWait = null;
  function nearTxt(t, on) { $('nearT').textContent = t; $('bNear').textContent = on ? '📍 그림 동네로 보기' : '📍 내 동네로 보기'; $('bNear').classList.toggle('sel', !!on); }
  function nearList(N) {
    var L = [], m = function (d) { return d < 1000 ? Math.round(d / 10) * 10 + 'm' : (d / 1000).toFixed(1) + 'km'; }; if (N.school) L.push(N.school.n + ' ' + m(N.school.d)); if (N.sub) L.push(N.sub.n + (N.sub.no ? ' ' + N.sub.no + '번 출구 ' : ' ') + m(N.sub.d)); if (N.conv[0]) L.push(N.conv[0].n + ' ' + m(N.conv[0].d)); if (N.gov[0]) L.push(N.gov[0].n + ' ' + m(N.gov[0].d)); if (N.kids[0]) L.push(N.kids[0].n + ' ' + m(N.kids[0].d));
    return N.gu + ' ' + N.dong + ' 둘레' + (L.length ? ': ' + L.join(' · ') : '에는 가까운 시설 자료가 없어요. 그림 동네 그대로예요.');
  }
  function nearPut() { if (!nearWait || running || document.body.dataset.scr !== 'menu') return; var N = nearWait.N; nearWait = null; film.near(N); nearN = N; nearOn = !!N; nearTxt(N ? nearList(N) : '', !!N); $('nearS').textContent = N ? ' 가게·학교·역·관공서의 이름과 방향은 공개 자료예요. 길 모양과 건물 생김새, 이야기 속 일은 그림이에요. 지금은 문을 닫은 곳이 있을 수 있어요. 자료: 소상공인시장진흥공단 상가정보 · 교육청 · 어린이집 공개 자료 · 경찰민원24와 경찰청 지구대·파출소 현황 · 브이월드 · 지하철 역 정보 · © OpenStreetMap contributors(ODbL). 내 자리는 저장하지 않아요.' : ''; }
  function nearGo(ask) {
    if (nearN) { nearWait = { N: nearN }; return nearPut(); } nearTxt('내 자리를 찾고 있어요', false); $('bNear').disabled = true;
    var at = NQ && NQ[2] ? Promise.resolve([+NQ[1], +NQ[2]]) : TG.Near.where();
    return at.then(function (p) { nearTxt('둘레 자료를 받고 있어요', false); return TG.Near.load(p[0], p[1], { low: film.L.q === 'low' }); }).then(function (N) { $('bNear').disabled = false; if (TG.save && TG.save.set && !NQ) TG.save.set('safe_near', 'on'); nearWait = { N: N }; nearTxt('둘레 자료를 받았어요', false); nearPut(); }, function (e) { $('bNear').disabled = false; nearTxt(!ask ? '' : e && e.code === 1 ? '위치를 허락하지 않아서 그림 동네로 보여요.' : e && e.message === 'none' ? '이 자리의 자료가 없어서 그림 동네로 보여요.' : '내 자리나 둘레 자료를 받지 못했어요. 그림 동네로 보여요.', false); });
  }
  function nearBoot() {
    $('bNear').addEventListener('click', function () { if (nearOn) { if (TG.save && TG.save.set) TG.save.set('safe_near', 'off'); nearWait = { N: null }; nearPut(); } else nearGo(true); });
    if (NQ && !NQ[2]) return; if (!NQ && TG.save && TG.save.get && TG.save.get('safe_near', '') === 'off') return; if (!NQ && location.protocol === 'file:') { $('near').style.display = 'none'; return; } nearGo(false);
  }

  // ───────── 켜기 ─────────
  // 화면이 느려지면 스스로 가볍게: 그림을 조금 성기게 → 그늘을 두 장면에 한 번. 빨라지면 되돌린다(2026-12-26 — 폰에서 걸음이 끊겨 보이지 않게)
  var PM = 1, PR = 0, ema = 16, wait = 0, half = false, odd = 0, sdt = 1 / 60;
  function size() { var w = innerWidth, h = innerHeight; PM = Math.min(window.devicePixelRatio || 1, film.L.q === 'low' ? 1.25 : 1.75); if (!PR || PR > PM) PR = PM; film.size(w, h, PR); }
  function pace(ms) {
    if (ms > 250 || document.hidden) return; ema += (ms - ema) * 0.05; wait -= ms; if (wait > 0) return; var min = Math.min(PM, 0.8), n = PR;
    if (ema > 24 && PR > min) n = Math.max(min, PR * (ema > 38 ? 0.72 : 0.86)); else if (ema > 30 && !half) { half = true; wait = 3000; } else if (ema < 17.4 && half) { half = false; wait = 6000; } else if (ema < 17.4 && PR < PM && pace.up < 2) { n = Math.min(PM, PR * 1.12); pace.up++; }
    if (n !== PR) { PR = n; size(); wait = n < PM ? 1600 : 4000; ema = 20; }
  }
  pace.up = 0;
  var mt = 0; function loop(now) { requestAnimationFrame(loop); var ms = now - last, dt = Math.min(0.1, Math.max(0.001, ms / 1000)); last = now; pace(ms); sdt += (dt - sdt) * (Math.abs(dt - sdt) > 0.02 ? 0.6 : 0.2); /* 화면 간격이 들쭉날쭉해도 움직임은 고르게 */ var sm = film.L.renderer.shadowMap; if (half) { sm.autoUpdate = false; if (++odd % 2) sm.needsUpdate = true; } else sm.autoUpdate = true; tick(sdt); }
  function tick(dt) { if (running && !document.hidden) film.frame(dt); else if (document.body.dataset.scr === 'menu') { mt += dt; var a = mt * 0.045, c = film.cam; c.position.set(-6 + 4 * Math.sin(a), 4.6 + Math.sin(a * 1.7) * 0.8, 19 + 3 * Math.cos(a));   /* 모퉁이 가게(x -11.2 안쪽) 속으로 들어가지 않게 */ c.lookAt(1 + 3 * Math.sin(a * 0.6), 1.6, 5); var f = c.aspect < 1 ? 62 : 44; if (c.fov !== f) { c.fov = f; c.updateProjectionMatrix(); } film.still(dt); } }
  function boot() {
    var touch = 'ontouchstart' in window; film = new TG.SafeFilm($('cv'), UI, { q: LOW ? 'low' : (q ? q[1] : touch ? 'mid' : 'high'), keep: /[?&]keep=1/.test(location.search), auto: auto, face: +(/[?&]face=([123])/.exec(location.search) || [])[1] || 0 }); film.UI = UI; cards = TG.SafeStories.map(function (f) { return f(); }); size(); addEventListener('resize', size); film.setMood('day', 116, 36);
    hold('lL', 1); hold('lR', -1); hold('bigb', 1); addEventListener('keydown', function (e) { if (e.repeat) return; if (look && look.on) { if (e.key === 'ArrowLeft') look.on(1); else if (e.key === 'ArrowRight') look.on(-1); else if (e.key === ' ') { look.on(1); UI.press(1); } } else if ($('pick').classList.contains('on') && /^[1-3]$/.test(e.key)) { var b = $('po').children[+e.key - 1]; if (b) b.click(); } }); addEventListener('keyup', function (e) { if (look && look.on && /Arrow| /.test(e.key)) { look.on(0); UI.press(0); } }); var dx = null; $('cv').addEventListener('pointerdown', function (e) { dx = e.clientX; }); addEventListener('pointermove', function (e) { if (dx !== null && look && look.kind === 'look') { look.on({ dx: (e.clientX - dx) / innerWidth * 2.4 }); dx = e.clientX; } }); addEventListener('pointerup', function () { if (dx !== null && look && look.on) look.on('end'); dx = null; });
    $('bMenu').addEventListener('click', menu); $('eM').addEventListener('click', menu); $('eAgain').addEventListener('click', function () { start(lastI); }); $('eNext').addEventListener('click', function () { start(nextI()); }); $('bSkip').addEventListener('click', function () { film.skip(); }); function mute() { var m = !TG.audio.muted; TG.audio.setMuted(m); $('bMute').textContent = m ? '소리 켜기' : '소리 끄기'; if (m && TG.audio.hush) TG.audio.hush(); } $('bMute').addEventListener('click', mute); var soft = !(TG.save && TG.save.get && TG.save.get('safe_voice', 'soft') === 'phone'); function vb() { if (TG.audio && TG.audio.voiceUse) TG.audio.voiceUse(soft); $('bVoice').textContent = soft ? '목소리: 부드럽게' : '목소리: 폰 목소리'; } vb(); $('bVoice').addEventListener('click', function () { soft = !soft; if (TG.save && TG.save.set) TG.save.set('safe_voice', soft ? 'soft' : 'phone'); vb(); }); $('bAuto').addEventListener('click', function () { auto = !auto; film.auto(auto); $('bAuto').classList.toggle('sel', auto); $('bAuto').textContent = auto ? '저절로 보기 켜짐' : '저절로 보기'; });
    if (TG.qr && $('qr')) TG.qr.draw($('qr'), 'https://340patrolman.github.io/traffic-game/promo.html', 300);
    try { fetch('data/laws.json?v=' + TG.VERSION).then(function (r) { return r.json(); }).then(function (j) { laws = j; }).catch(function () { }); } catch (e) { }
    $('load').classList.remove('on'); menu(); var s = /[?&]story=(\w+)/.exec(location.search); if (s) cards.forEach(function (c, i) { if (c.id === s[1]) start(i); }); requestAnimationFrame(loop); nearBoot();
  }
  TG.safe = { get near() { return nearOn ? nearN : null; }, get film() { return film; }, get pace() { return { pr: PR, max: PM, ms: ema, half: half }; }, start: start, menu: menu, tick: tick, get cards() { return cards; }, UI: UI };
  setTimeout(function () { try { boot(); } catch (e) { $('load').innerHTML = '<div style="text-align:center;padding:24px;line-height:1.6">이 기기에서는 3D 이야기를 열 수 없어요.<br>크롬이나 삼성 인터넷 새 판으로 열어 보세요.<br><a href="./" style="color:#ffc82e">게임 첫 화면으로</a></div>'; $('load').classList.add('on'); if (window.console) console.error(e); } }, 40);
})();
