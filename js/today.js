// ⚡ 오늘의 출동(v0.10.188) — 한 판 1분, 손가락 하나. 소유자(2026-12-15): 「흥미진진하고 재미있고 다루기 쉽고 티북앱의 내용과 바로 연결되는 게임 시뮬레이션 홍보」.
//  3D 게임을 켜지 않고 바로 열리는 2D 한 판(today.html) — 후방 안전조치 다섯 판단: 순찰차 방패 → 2개 차로 → 라바콘 3중 → 불꽃신호기 → 사람은 흐름 바깥.
//  · 글(문장·숫자)은 data/laws.json 의 show.rear(= T-Book 원문)만 쓴다. 코드에 따로 적은 말은 「게임 설계」 표시를 붙인다(틀린 보기의 까닭 등).
//  · 날짜로 정해지는 오늘의 현장(길·날씨·차로 수·사고 차로) — 서버 없이 같은 날 같은 판. 기록은 기기에만(localStorage tg_today · 서버 0).
//  · 칭찬은 맞췄을 때만, 틀려도 벌은 없고 콤보만 끊긴다(game-fun-over-classroom 원칙). 그림은 전부 코드로 그린다(에셋 0).
//  · 거리 눈금은 모양을 위한 것이다(차를 크게 그렸다) — 50·100·150 은 T-Book 값이고 그림 속 간격은 비례하지 않는다.
(function () {
  'use strict';
  var W = 360, H = 640, K = 2.4, REAR = 515, FLZ = 190;   // 사고 차 뒤쪽 끝 y · 1m = K px
  var cv = document.getElementById('c'), c = cv.getContext('2d'), SC = 1;
  var R = null, DSG = ' (게임 설계)';
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
  function F(sz, wt) { return (wt || 700) + ' ' + sz + 'px ' + FONT; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function ymd(d) { d = d || new Date(); var p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- 오늘의 현장 ----------
  var PLACES = ['반포대로', '강남대로', '논현로', '언주로', '선릉로', '서초대로'];
  var WEATHER = [
    { id: 'day', t: '맑은 낮', ico: '☀️', dark: 0, rain: 0, snow: 0, fog: 0, flare: false },
    { id: 'rainday', t: '비 오는 낮', ico: '🌧', dark: .2, rain: 1, snow: 0, fog: .1, flare: true },
    { id: 'night', t: '맑은 밤', ico: '🌙', dark: .6, rain: 0, snow: 0, fog: 0, flare: true },
    { id: 'rainnight', t: '비 오는 밤', ico: '🌧', dark: .65, rain: 1, snow: 0, fog: .12, flare: true },
    { id: 'snow', t: '눈 오는 날', ico: '❄️', dark: .25, rain: 0, snow: 1, fog: .15, flare: true },
    { id: 'fog', t: '짙은 안개', ico: '🌫', dark: .15, rain: 0, snow: 0, fog: .5, flare: true }
  ];
  function scenFor(dateKey) {
    var r = rng(hash('today:' + dateKey)), N = r() < .6 ? 3 : 4, a = Math.floor(r() * N), w = WEATHER[Math.floor(r() * WEATHER.length)];
    if (dateKey === ymd() && !forced.w && r() < .12) w = WEATHER[0];
    return { key: dateKey, N: N, a: a, w: w, place: PLACES[Math.floor(r() * PLACES.length)] };
  }
  var forced = {};
  (function () { var q = /[?&]seed=(\d{4}-\d{2}-\d{2})/.exec(location.search); if (q) forced.d = q[1]; var wq = /[?&]w=(\w+)/.exec(location.search); if (wq) forced.w = wq[1]; })();

  // ---------- T-Book 문장 ----------
  var LAW = null;
  function step(id) { var s = LAW && LAW.steps && LAW.steps.filter(function (x) { return x.id === id; })[0]; return s || { text: [], title: '' }; }
  function tb(id, i) { return step(id).text[i == null ? 0 : i] || ''; }

  // ---------- 상태 ----------
  var S = null, T = 0, shake = 0, flash = 0, flashCol = '255,60,60', popups = [], parts = [], carsT = [], dash = 0;
  var save = { streak: 0, last: '', best: {} };
  try { var sv = JSON.parse(localStorage.getItem('tg_today') || 'null'); if (sv) save = sv; } catch (e) {}
  function persist() { try { localStorage.setItem('tg_today', JSON.stringify(save)); } catch (e) {} }

  function roadL() { return 50; } function roadR() { return 310; }
  function laneW() { return (roadR() - roadL()) / S.sc.N; }
  function laneX(i) { return roadL() + laneW() * (i + .5); }
  function ym(m) { return REAR - K * m; }                  // 사고 차 뒤쪽 끝에서 m 미터 뒤의 y(가운데 선)

  // ---------- 사실적인 현장(v0.10.200 · js/today3d.js) — 여는 동안과 못 여는 기기에서는 아래의 2D 그림 ----------
  var G3 = null, G3S = 'off', LAW2 = '';   // off → load → on | no
  function pt(x, y, h, gz) { return G3 ? G3.proj(x, y, h, gz) : { x: x, y: y }; }
  function near(o, x, y, r, h, ry) { var p = pt(o.x, o.y, h || 0, o.gz); return ry && !G3 ? Math.abs(x - o.x) < r && Math.abs(y - o.y) < ry : Math.hypot(x - p.x, y - p.y) < (G3 ? Math.max(r, 36) : r); }
  function open3d() {
    if (G3S !== 'off' || !S || !window.TG || !TG.Today3D || /[?&]2d=1/.test(location.search)) return; G3S = 'load'; var g = document.getElementById('g'), touch = 'ontouchstart' in window, mem = navigator.deviceMemory || 4, m = /[?&]q=(low|mid|high)/.exec(location.search), q = m ? m[1] : touch ? (mem <= 3 ? 'low' : 'mid') : 'high', o, i = 0;
    function no() { G3S = 'no'; G3 = null; if (g) g.style.display = 'none'; if (S.go3) { S.go3 = 0; nextRound(); } }
    try { o = new TG.Today3D(g, S.sc, q, W, H); } catch (e) { no(); return; }
    g.addEventListener('webglcontextlost', function (e) { e.preventDefault(); no(); });
    (function job() { setTimeout(function () { try { if (i < o.jobs.length) { o.jobs[i++](); job(); return; } o.pr = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.2 : q === 'mid' ? 1.6 : 2); G3 = o; G3S = 'on'; resize(); S._cars = carsT; o.frame(S, 0, 0); if (S.go3) { S.go3 = 0; nextRound(); } } catch (e) { if (window.console) console.error(e); no(); } }, 20); })();
  }

  function newGame() {
    var key = forced.d || ymd(), sc = scenFor(key);
    if (forced.w) { var f = WEATHER.filter(function (x) { return x.id === forced.w; })[0]; if (f) sc.w = f; }
    S = { sc: sc, r: -1, score: 0, combo: 0, best: 0, res: [], phase: 'brief', t: 0, closed: [], cones: [], flare: null, shield: null, people: null, dc: null, card: null, auto: 0 };
    carsT = []; parts = []; popups = []; shake = 0; flash = 0;
    for (var i = 0; i < 4; i++) spawnCar(true);
  }

  // ---------- 지나가는 차(배경) ----------
  var COLS = ['#c9d3df', '#8aa0b8', '#d8b04a', '#6f8f7a', '#b36a6a', '#e8e8ea', '#4a5568'];
  function openLanes() { var o = []; for (var i = 0; i < S.sc.N; i++) if (S.closed.indexOf(i) < 0 && !(S.phase === 'brief' && false)) o.push(i); return o; }
  function spawnCar(init) {
    var lanes = []; for (var i = 0; i < S.sc.N; i++) if (i !== S.sc.a && S.closed.indexOf(i) < 0) lanes.push(i);
    if (!lanes.length) return;
    var l = lanes[Math.floor(Math.random() * lanes.length)], y = init ? Math.random() * 420 : -50;
    for (var k = 0; k < carsT.length; k++) if (carsT[k].lane === l && Math.abs(carsT[k].y - y) < 120) return;
    carsT.push({ lane: l, x: laneX(l), y: y, v: 95 + Math.random() * 40, col: COLS[Math.floor(Math.random() * COLS.length)] });
  }
  // 앞차를 뚫고 지나가지 않게(사실적인 화면): 같은 줄에 앞차가 가까우면 그 빠르기로 늦춘다. 끼어드는 차에는 길을 내준다
  function follow(q, dt) {
    var all = carsT.concat(S.dc && S.dc.state === 'go' ? [S.dc] : []), v = q.v0 || (q.v0 = q.v), lw = laneW(); all.forEach(function (o) {
      if (o === q) return; var side = Math.abs(o.x - q.x) < lw * .72 || (o === S.dc && o.merged && Math.abs(laneX(o.to) - q.x) < lw * .72) || Math.abs(o.x - laneX(q.lane)) < lw * .72, gap = o.y - q.y; if (!side || gap < 0) return;
      if (gap < 66) v = Math.min(v, Math.max(0, o.v + (gap - 34) * 3)); });
    q.v += clamp(v - q.v, -260 * dt, 60 * dt);
  }
  function updCars(dt) {
    for (var i = carsT.length - 1; i >= 0; i--) {
      var q = carsT[i];
      if (S.closed.indexOf(q.lane) >= 0 && q.y > 40 && q.y < 330) {   // 막힌 차로의 차는 열린 차로로 비킨다
        var best = -1, bd = 99; for (var l = 0; l < S.sc.N; l++) if (S.closed.indexOf(l) < 0 && l !== S.sc.a && Math.abs(l - q.lane) < bd) { bd = Math.abs(l - q.lane); best = l; }
        if (best >= 0) q.lane = best;
      }
      if (G3) follow(q, dt);
      if (G3) { var wv = clamp((laneX(q.lane) - q.x) * 1.5, -laneW() * .72, laneW() * .72); q.vx = (q.vx || 0) + (wv - (q.vx || 0)) * Math.min(1, dt * 3); q.x += q.vx * dt; }   // 실제 차처럼 천천히 옆 차로로
      else q.x = lerp(q.x, laneX(q.lane), Math.min(1, dt * 4)); q.y += q.v * dt;
      if (q.y > H + 60) carsT.splice(i, 1);
    }
    if (Math.random() < dt * 1.1 && carsT.length < 7) spawnCar(false);
  }

  // ---------- 위험한 뒤차(연출) ----------
  function launchDanger(y0, plan) { S.dc = { x: laneX(S.sc.a), y: y0, v: plan.v || 120, lane: S.sc.a, plan: plan, t: 0, state: 'go', stop: false, merged: false, col: '#d9473f', ttl: 0 }; }
  function updDanger(dt) {
    var d = S.dc; if (!d) return; d.t += dt; var p = d.plan, obst = p.obstY;
    if (d.state === 'go') {
      if (p.out === 'safe') {
        var by = obst - 260;
        if (d.y > by) { d.v = Math.max(G3 ? 95 : 55, d.v - 220 * dt); if (!d.merged && d.y > by + 40) { d.merged = true; d.to = p.merge; d.mt = 0; d.md = clamp((obst - 22 - d.y) / Math.max(70, d.v * .8), .8, .9 + 1.1 * Math.abs(d.to - S.sc.a)); } }
      } else if (p.out === 'late') {
        if (d.y > obst - 95) { d.v = Math.max(40, d.v - 700 * dt); if (!d.merged) { d.merged = true; d.to = p.merge; d.mt = 0; shake = .35; flash = .35; flashCol = '255,150,40'; tone(180, .2); vib(60); } }
      } else {   // near — 마지막에 서지만 아슬아슬
        if (d.y > obst - 70) { d.v = Math.max(0, d.v - 900 * dt); if (d.v === 0 && !d.stop) { d.stop = true; shake = .45; flash = .4; flashCol = '255,60,60'; tone(110, .3); vib(120); d.stopT = d.t; } }
      }
      if (d.merged && d.to != null) { d.mt += dt; d.x = lerp(laneX(S.sc.a), laneX(d.to), ease(d.mt / (p.out === 'safe' ? (G3 ? d.md : .9) : G3 ? .6 : .35))); }
      if (d.merged && d.y > obst + 30 && p.out !== 'near') d.v = G3 ? Math.max(d.v, Math.min(200, d.v + 170 * dt)) : Math.max(d.v, 240);   // 막은 구간을 지나면 빠져나간다(한 판이 늘어지지 않게)
      if (G3) { var lim = d.v; carsT.forEach(function (o) { var gap = o.y - d.y, near = Math.abs(o.x - d.x) < laneW() * .72 || (d.to != null && Math.abs(o.x - laneX(d.to)) < laneW() * .72); if (near && gap > 0 && gap < 100) lim = Math.min(lim, Math.max(20, o.v + (gap - 32) * 3)); }); d.v += clamp(lim - d.v, -520 * dt, 0); }
      d.y += d.v * dt;
      if (d.y > (p.out === 'near' ? H + 70 : 580)) { d.state = 'gone'; if (p.done) p.done(); }
      if (d.stop && d.t - d.stopT > .9) { d.state = 'gone'; if (p.done) p.done(); }
    }
  }
  function nearestOpen() { var best = -1, bd = 99; for (var l = 0; l < S.sc.N; l++) if (S.closed.indexOf(l) < 0 && l !== S.sc.a && Math.abs(l - S.sc.a) < bd) { bd = Math.abs(l - S.sc.a); best = l; } return best < 0 ? (S.sc.a === 0 ? 1 : 0) : best; }

  // ---------- 소리·진동(작게, 파일 0) ----------
  var AC = null;
  function tone(f, d, type) { try { if (!window.__snd) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var o = AC.createOscillator(), g = AC.createGain(); o.type = type || 'sine'; o.frequency.value = f; g.gain.value = .06; o.connect(g); g.connect(AC.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + (d || .12)); o.stop(AC.currentTime + (d || .12) + .02); } catch (e) {} }
  function vib(ms) { try { if (window.__snd && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) navigator.vibrate(ms); } catch (e) {} }
  window.__snd = true;

  // ---------- 판단 다섯 ----------
  function optsShield() {
    var a = S.sc.a, ax = laneX(a), right = roadR();
    return [
      { k: 'A', label: '바로 뒤에 붙인다', x: ax, y: ym(3) - 21, ang: 0, ok: false, why: '사고 차에 바짝 붙으면 뒤차가 늦게 보고 방패가 될 거리가 없다' + DSG },
      { k: 'B', label: '후방 30~50m 비스듬히', x: ax + 6, y: ym(40) - 21, ang: 15, ok: true },
      { k: 'C', label: '가드레일 옆 갓길', gz: 15.8, x: right + 14, y: ym(14) - 21, ang: 0, ok: false, why: (step('shield').warn || '갓길 끝 가드레일 옆 밀착 정차 금지(식별성 0)') }
    ];
  }
  var ROUNDS = [
    { id: 'shield', title: '① 순찰차를 어디에 세울까?', hint: '뒤차를 막아 줄 자리를 누르세요', enter: function () { S.opts = optsShield(); },
      tap: function (x, y) { var o = S.opts.filter(function (o) { return near(o, x, y, 34, 0.6, 44); })[0]; if (!o) return; S.shield = o; S.opts = null; var ok = o.ok;
        launchDanger(-30, { out: ok ? 'safe' : (o.k === 'A' ? 'near' : 'late'), obstY: o.y - 30, merge: nearestOpen(), v: 150, done: function () { finish(ok, o.why, 'shield', null); } }); S.lock = true; },
      okMsg: function () { return tb('shield', 0); }, okHead: '완벽한 방패!' },
    { id: 'two', title: '② 어느 차로를 막을까?', hint: '막을 차로를 누르고 「막는다」', enter: function () { S.sel = []; },
      tap: function (x, y) { if (y > 560 && x > 100 && x < 260) { if (S.sel.length) resolveTwo(); return; } if (G3) { var lp = G3.pick(x, y); if (!lp || lp.lane < 0 || lp.lane >= S.sc.N) return; x = laneX(lp.lane); y = 300; } for (var i = 0; i < S.sc.N; i++) if (x > roadL() + laneW() * i && x < roadL() + laneW() * (i + 1) && y < 540) { var k = S.sel.indexOf(i); if (k < 0) S.sel.push(i); else S.sel.splice(k, 1); tone(520, .06); } },
      okMsg: function () { return tb('two', 0) + ' ' + tb('two', 1); }, okHead: '두 차로 차단!' },
    { id: 'cones', title: '③ 라바콘 3중 — 뒤차가 오기 전에!', hint: '빛나는 자리 셋을 모두 누르세요 · 일부러 삐뚤빼뚤', enter: function () { S.t0 = 0; S.limit = 6.5; var cl = S.closed, mid = (cl.length ? (laneX(cl[0]) + laneX(cl[cl.length - 1])) / 2 : laneX(S.sc.a)), z = [-14, 12, -10];
        S.rings = [50, 100, 150].map(function (m, i) { return { m: m, x: mid + z[i], y: ym(m), on: false }; }); launchDanger(G3 ? -150 : -40, { out: 'hold', v: (ym(150) + 40) / S.limit, obstY: 330 }); S.dc.hold = true; },
      tap: function (x, y) { var hit = null; var hd = 1e9; S.rings.forEach(function (r) { if (r.on || !near(r, x, y, 32, 0.4)) return; var p = pt(r.x, r.y, 0.4), d = Math.hypot(x - p.x, y - p.y); if (d < hd) { hd = d; hit = r; } }); if (!hit) { popup('여기가 아니에요', x, y, '#ff9d9d'); return; } hit.on = true; S.cones.push({ x: hit.x, y: hit.y }); tone(660 + S.cones.length * 90, .1); var pp = pt(hit.x, hit.y, 1.2); popup('+' + (hit.m) + 'm', pp.x, pp.y - 18, '#ffd35a'); if (S.rings.every(function (r) { return r.on; })) resolveCones(); },
      okMsg: function () { return tb('cones', 0) + ' ' + tb('zigzag', 1); }, okHead: '라바콘 3중 완성!' },
    { id: 'flare', title: '④ 불꽃신호기를 쓸까?', hint: '', enter: function () { S.need = S.sc.w.flare; },
      tap: function (x, y) { var b = S.btns || []; for (var i = 0; i < b.length; i++) if (x > b[i].x && x < b[i].x + b[i].w && y > b[i].y && y < b[i].y + b[i].h) { b[i].fn(); return; }
        if (G3 && S.need && S.flareMode) { var fp = G3.pick(x, y); if (!fp || fp.y > FLZ + 26 || fp.z < 0 || fp.z > 17) return; igniteFlare(clamp(fp.x, roadL() + 10, roadR() - 6), clamp(fp.y, 112, FLZ - 4)); return; }
        if (S.need && S.flareMode && y < FLZ && y > 110 && x > roadL() - 10 && x < roadR() + 10) igniteFlare(x, y); },
      okMsg: function () { return tb('flare', 0); }, okHead: '멀리서도 보인다!' },
    { id: 'people', title: '⑤ 나는 어디에 서 있을까?', hint: '안전한 자리를 누르세요', enter: function () { S.spots = [
        { x: laneX(S.sc.a) - laneW() * .5 + 2 + (S.sc.a === 0 ? laneW() : 0), y: ym(6), label: '차로 한가운데', ok: false, why: '차 흐름 안에서는 뒤차에 가장 먼저 노출된다' + DSG },
        { x: roadR() + 34, y: ym(14), label: '가드레일 바깥', ok: true },
        { x: roadR() - 14, y: ym(55), gz: 15.4, label: '갓길에서 등지고', ok: false, why: '갓길에서도 차 흐름을 등지면 접근차를 못 본다 — 접근차를 늘 시야에' + DSG }]; },
      tap: function (x, y) { var s = S.spots.filter(function (o) { return near(o, x, y, 38, 0.9); })[0]; if (!s) return; S.people = s; S.spots = null; S.lock = true;
        launchDanger(-40, { out: s.ok ? 'safe' : 'near', obstY: s.ok ? (G3 ? 150 : 330) : s.y - 40, merge: nearestOpen(), v: 170, done: function () { finish(s.ok, s.why, 'people', null); } }); if (G3 && !s.ok) S.dc.x = laneX(nearestOpen()); },   // 라바콘을 밟지 않게 열린 차로로 온다
      okMsg: function () { return tb('out', 0); }, okHead: '안전한 자리!' }
  ];

  function resolveTwo() {
    var a = S.sc.a, sel = S.sel.slice().sort(), ok = sel.length === 2 && sel.indexOf(a) >= 0 && Math.abs(sel[0] - sel[1]) === 1, why = null;
    S.closed = sel.slice().sort(); S.lock = true;
    if (!ok) why = sel.indexOf(a) < 0 ? '사고 난 차로를 먼저 막아야 한다' + DSG : sel.length === 1 ? '차로 하나만 막으면 뒤차가 마지막에 꺾다가 옆 차로와 부딪힌다 — 2개 차로를 막는다' + DSG : '필요 이상으로 막지 않는다 — 목적은 속도를 줄이는 것' + DSG;
    var open = nearestOpen();
    launchDanger(-30, { out: ok ? 'safe' : (sel.length === 1 ? 'late' : 'near'), obstY: 330, merge: open, v: 150, done: function () { finish(ok, why, 'two', null); } });
  }
  function resolveCones() {
    var n = S.cones.length, ok = n >= 3; S.lock = true;
    var obst = n ? Math.min.apply(null, S.cones.map(function (q) { return q.y; })) : 330;
    var d = S.dc; d.plan.out = ok ? 'safe' : (n === 2 ? 'late' : 'near'); d.plan.obstY = ok ? 150 : (n ? obst : 330); d.plan.merge = nearestOpen(); d.plan.done = function () { finish(ok, ok ? null : '라바콘이 모자랐다 — ' + tb('cones', 0), 'cones', null); }; d.v = Math.max(d.v, ok ? 150 : 150); d.hold = false;
  }
  function timeoutCones() {
    var n = S.cones.length; S.lock = true; var d = S.dc; d.hold = false; d.v = 120;
    d.plan.out = n >= 3 ? 'safe' : (n === 2 ? 'late' : 'near'); d.plan.obstY = n ? Math.min.apply(null, S.cones.map(function (q) { return q.y; })) : 330; d.plan.merge = nearestOpen();
    d.plan.done = function () { finish(false, '시간 안에 셋을 다 놓지 못했다 — 도착 즉시 라바콘 3중부터' + DSG, 'cones', null); };
  }
  function igniteFlare(x, y) {
    var hit = y < FLZ; if (!hit) return; S.flare = { x: x, y: y }; S.lock = true; S.flareMode = false; tone(300, .25, 'sawtooth'); vib(40);
    launchDanger(-30, { out: 'safe', obstY: 150, merge: nearestOpen(), v: 190, done: function () { finish(true, null, 'flare', null); } });
  }

  function popup(t, x, y, col) { popups.push({ t: t, x: x, y: y, c: col || '#fff', a: 1 }); }
  function finish(ok, why, id, extra) {
    S.lock = false; var rd = ROUNDS[S.r]; var pts = ok ? Math.round(100 * (1 + Math.min(S.combo, 4) * .25)) : 0;
    if (ok) { S.combo++; S.best = Math.max(S.best, S.combo); } else S.combo = 0;
    S.score += pts; S.res.push({ id: id, ok: ok });
    var body = ok ? ((extra && extra.body) || rd.okMsg()) : (why || '') , tbLine = ok ? '' : ('📖 T-Book — ' + rd.okMsg());
    S.card = { ok: ok, head: ok ? (((extra && extra.head) || rd.okHead) + (S.combo >= 2 ? '  ×' + S.combo + ' 콤보' : '')) : '아쉬워요 — 다시 보면', body: body, tb: tbLine, pts: pts, t: 0 };
    if (ok) { popup('+' + pts, W / 2, 300, '#ffd35a'); tone(880, .15); tone(1170, .22); } S.phase = 'card';
    if (id === 'flare' && !S.card.ok) S.card.head = '아쉬워요 — 다시 보면';
  }
  function nextRound() {
    S.card = null; S.dc = null; S.lock = false; S.r++; if (S.r >= ROUNDS.length) { endGame(); return; }
    S.phase = 'play'; S.t0 = 0; S.btns = null; ROUNDS[S.r].enter();
    if (ROUNDS[S.r].id === 'flare') setupFlare();
  }
  function setupFlare() {
    var need = S.need, bt = [];
    if (need) bt.push({ x: 60, y: 575, w: 240, h: 44, t: '🔥 불꽃신호기 점화', fn: function () { S.flareMode = true; S.btns = []; tone(440, .08); } }, { x: 100, y: 626, w: 160, h: 0, t: '', fn: function () {} });
    else bt.push({ x: 20, y: 575, w: 155, h: 44, t: '🔥 점화한다', fn: function () { S.lock = true; S.btns = null; S.flare = { x: laneX(S.sc.a), y: ym(165) }; launchDanger(-30, { out: 'safe', obstY: 150, merge: nearestOpen(), v: 170, done: function () { finish(false, '맑은 낮에는 불필요 — 불꽃신호기는 눈·비·안개·야간에 쓴다. 이번엔 아껴 둘 것 (재고 6개)' + DSG, 'flare', null); } }); } },
      { x: 185, y: 575, w: 155, h: 44, t: '🙅 이번엔 안 쓴다', fn: function () { S.lock = true; S.btns = null; launchDanger(-30, { out: 'safe', obstY: 150, merge: nearestOpen(), v: 170, done: function () { finish(true, null, 'flare', S.need ? null : { head: '아낄 때는 아낀다', body: '맑은 낮이라 이번엔 불필요' + DSG + ' — T-Book: ' + tb('flare', 0) }); } }); } });
    if (need) { bt = [bt[0], { x: 100, y: 626, w: 0, h: 0, t: '', fn: function () {} }]; bt.pop(); }
    S.btns = bt;
    if (need) S.skipFlare = function () { S.lock = true; S.btns = null; S.flareMode = false; launchDanger(-30, { out: 'near', obstY: 150, merge: nearestOpen(), v: 170, done: function () { finish(false, '비·눈·안개·야간에는 라바콘 뒤에 불꽃신호기를 더한다 — ' + tb('flare', 0), 'flare', null); } }); };
  }
  function endGame() {
    S.phase = 'end'; var ok = S.res.filter(function (r) { return r.ok; }).length;
    var rank = ['순찰 견습', '순경', '경장', '경사', '경위', '경감'][ok];
    var today = ymd(), yesterday = ymd(new Date(Date.now() - 864e5));
    if (save.last !== today) { save.streak = (save.last === yesterday) ? save.streak + 1 : 1; save.last = today; }
    var key = S.sc.key; if (!save.best[key] || S.score > save.best[key]) save.best[key] = S.score; persist();
    S.final = { ok: ok, rank: rank, streak: save.streak, newBest: S.score > 0 && save.best[key] === S.score };
  }

  // ---------- 그리기 ----------
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function text(t, x, y, sz, col, al, wt) { c.font = F(sz, wt); c.fillStyle = col || '#fff'; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(t, x, y); }
  function wrap(t, x, y, maxW, lh, sz, col, al, wt, maxLines) {
    c.font = F(sz, wt); var words = t.split(' '), line = '', ln = 0, out = [];
    words.forEach(function (w) { var test = line ? line + ' ' + w : w; if (c.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test; });
    if (line) out.push(line); if (maxLines && out.length > maxLines) { out = out.slice(0, maxLines); out[maxLines - 1] = out[maxLines - 1].replace(/.{1}$/, '…'); }
    out.forEach(function (l, i) { text(l, x, y + i * lh, sz, col, al, wt); }); return out.length;
  }
  function drawCar(x, y, col, ang, lights, siren, scale) {
    c.save(); c.translate(x, y); c.rotate((ang || 0) * Math.PI / 180); var s = scale || 1; c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,.35)'; rr(-11, -19, 24, 44, 6); c.fill();
    c.fillStyle = col; rr(-12, -21, 24, 42, 6); c.fill();
    c.fillStyle = 'rgba(20,30,45,.85)'; rr(-9, -12, 18, 9, 3); c.fill(); rr(-9, 6, 18, 8, 3); c.fill();
    if (lights) { c.fillStyle = 'rgba(255,240,170,.9)'; c.fillRect(-10, 19, 6, 3); c.fillRect(4, 19, 6, 3); c.fillStyle = 'rgba(255,70,60,.95)'; c.fillRect(-10, -22, 6, 2); c.fillRect(4, -22, 6, 2); }
    if (siren) { var on = Math.floor(T * 6) % 2; c.fillStyle = on ? '#ff3b3b' : '#3b7bff'; c.fillRect(-8, -3, 7, 4); c.fillStyle = on ? '#3b7bff' : '#ff3b3b'; c.fillRect(1, -3, 7, 4); }
    c.restore();
  }
  function drawPatrol(x, y, ang, ghost) { c.save(); if (ghost) c.globalAlpha = .55; drawCar(x, y, '#f1f4f8', ang, true, true); c.fillStyle = '#2d6bd6'; c.save(); c.translate(x, y); c.rotate((ang || 0) * Math.PI / 180); c.fillRect(-12, 0, 24, 6); c.restore(); c.restore(); }
  function drawCone(x, y, s) { s = s || 1; c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(1, 5, 8, 3, 0, 0, 7); c.fill(); c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 5); c.lineTo(-7, 5); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(-4, -3, 8, 3); c.fillStyle = '#d95d00'; c.fillRect(-8, 4, 16, 3); c.restore(); }
  function drawFlare(x, y) { var f = .75 + .25 * Math.sin(T * 25); var g = c.createRadialGradient(x, y, 2, x, y, 70 * f); g.addColorStop(0, 'rgba(255,90,60,.9)'); g.addColorStop(.4, 'rgba(255,60,40,.35)'); g.addColorStop(1, 'rgba(255,60,40,0)'); c.fillStyle = g; c.fillRect(x - 80, y - 80, 160, 160); c.fillStyle = '#ffe3a0'; c.beginPath(); c.arc(x, y, 3.5 * f, 0, 7); c.fill(); }
  function drawPerson(x, y, col) { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 9, 7, 3, 0, 0, 7); c.fill(); c.fillStyle = col || '#ffd35a'; rr(x - 5, y - 6, 10, 14, 4); c.fill(); c.fillStyle = '#f2c7a0'; c.beginPath(); c.arc(x, y - 10, 5, 0, 7); c.fill(); c.fillStyle = '#1b2a4a'; c.fillRect(x - 5, y - 15, 10, 4); }

  function drawWorld(dt) {
    if (G3) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(SC, 0, 0, SC, 0, 0); S._cars = carsT; G3.frame(S, dt, shake); return; }
    var N = S.sc.N, lw = laneW(), w = S.sc.w;
    c.fillStyle = '#26402c'; c.fillRect(0, 0, W, H);                         // 길 밖
    c.fillStyle = '#3a3f47'; c.fillRect(roadL(), 0, roadR() - roadL(), H);   // 도로
    c.fillStyle = '#4b525c'; c.fillRect(roadL() - 6, 0, 6, H); c.fillRect(roadR(), 0, 12, H);   // 갓길
    c.fillStyle = '#c8ced6'; for (var y = 0; y < H; y += 22) { c.fillRect(roadL() - 9, y, 3, 14); c.fillRect(roadR() + 14, y, 3, 14); }   // 가드레일
    c.fillStyle = '#e8e8ea'; c.fillRect(roadL() - 1.5, 0, 3, H); c.fillRect(roadR() - 1.5, 0, 3, H);
    dash = (dash + dt * 130) % 44;
    c.fillStyle = 'rgba(240,240,240,.8)'; for (var l = 1; l < N; l++) for (var yy = -44 + dash; yy < H; yy += 44) c.fillRect(roadL() + lw * l - 1.5, yy, 3, 22);
    // 막은 차로 빗금
    S.closed.forEach(function (l2) { c.fillStyle = 'rgba(255,140,40,.16)'; c.fillRect(roadL() + lw * l2, 40, lw, 330); });
    if (S.closed.length) { for (var i = 0; i < S.closed.length; i++) for (var k = 0; k < 2; k++) drawCone(laneX(S.closed[i]) + (k ? 16 : -16), 340 + (k ? 6 : 0), .9); }
    // 순찰차·사고 차
    var a = S.sc.a;
    drawCar(laneX(a), REAR + 21, '#7c8794', 0, true); if (Math.floor(T * 3) % 2) { c.fillStyle = 'rgba(255,170,0,.9)'; c.fillRect(laneX(a) - 13, REAR + 38, 4, 4); c.fillRect(laneX(a) + 9, REAR + 38, 4, 4); c.fillRect(laneX(a) - 13, REAR + 2, 4, 4); c.fillRect(laneX(a) + 9, REAR + 2, 4, 4); }
    if (S.shield) drawPatrol(S.shield.x, S.shield.y, S.shield.ang);
    if (S.people) drawPerson(S.people.x, S.people.y, '#ffd35a'); else if (S.phase !== 'brief') drawPerson(Math.max(roadR() + 34, roadR() + 34), ym(8), '#ffd35a');
    S.cones.forEach(function (q) { drawCone(q.x, q.y); });
    if (S.flare) drawFlare(S.flare.x, S.flare.y);
    carsT.forEach(function (q) { drawCar(q.x, q.y, q.col, 0, true); });
    if (S.dc && S.dc.state === 'go') drawCar(S.dc.x, S.dc.y, S.dc.col, 0, true);
    // 날씨
    if (w.dark) { c.fillStyle = 'rgba(6,10,24,' + w.dark + ')'; c.fillRect(0, 0, W, H); }
    if (S.flare) drawFlare(S.flare.x, S.flare.y);
    if (w.dark > .3) { carsT.forEach(function (q) { var g = c.createLinearGradient(0, q.y + 20, 0, q.y + 90); g.addColorStop(0, 'rgba(255,245,200,.35)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.fillRect(q.x - 10, q.y + 20, 20, 70); }); drawPatrolLights(); }
    if (w.fog) { var fg = c.createLinearGradient(0, 0, 0, H * .7); fg.addColorStop(0, 'rgba(220,226,235,' + (w.fog * 1.3) + ')'); fg.addColorStop(1, 'rgba(220,226,235,0)'); c.fillStyle = fg; c.fillRect(0, 0, W, H); }
    weatherParts(dt, w);
  }
  function drawPatrolLights() { if (!S.shield) return; var on = Math.floor(T * 6) % 2, g = c.createRadialGradient(S.shield.x, S.shield.y, 2, S.shield.x, S.shield.y, 60); g.addColorStop(0, on ? 'rgba(255,60,60,.45)' : 'rgba(60,110,255,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(S.shield.x - 60, S.shield.y - 60, 120, 120); }
  function weatherParts(dt, w) {
    if (w.rain || w.snow) { while (parts.length < (w.rain ? 90 : 70)) parts.push({ x: Math.random() * W, y: Math.random() * H, v: w.rain ? 520 + Math.random() * 200 : 50 + Math.random() * 40, d: Math.random() }); }
    c.strokeStyle = 'rgba(190,210,240,.55)'; c.fillStyle = 'rgba(255,255,255,.85)';
    parts.forEach(function (p) { p.y += p.v * dt; if (w.snow) p.x += Math.sin(T * 2 + p.d * 9) * 12 * dt; if (p.y > H) { p.y = -10; p.x = Math.random() * W; }
      if (w.rain) { c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 2, p.y - 11); c.stroke(); } else { c.beginPath(); c.arc(p.x, p.y, 1.8, 0, 7); c.fill(); } });
  }

  function hud() {
    var sc = S.sc;
    c.fillStyle = 'rgba(8,12,22,.78)'; c.fillRect(0, 0, W, 44);
    text('⚡ 오늘의 출동 · ' + sc.key.slice(5).replace('-', '.'), 12, 14, 13, '#ffd35a', 'left', 900);
    text(sc.place + ' · ' + sc.w.ico + ' ' + sc.w.t + ' · ' + sc.N + '차로', 12, 32, 12, '#cfe0ff', 'left', 700);
    text(String(S.score), W - 12, 14, 17, '#fff', 'right', 900);
    for (var i = 0; i < 5; i++) { var done = S.res[i]; text(done ? (done.ok ? '★' : '☆') : '·', W - 14 - (4 - i) * 16, 32, 14, done ? (done.ok ? '#ffd35a' : '#8a93a6') : '#53607a', 'center', 900); }
    if (S.combo >= 2) text('🔥 ×' + S.combo, W - 12, 52, 12, '#ffb347', 'right', 900);
  }
  function btn(b) { c.fillStyle = 'rgba(47,140,255,.92)'; rr(b.x, b.y, b.w, b.h, 14); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.stroke(); text(b.t, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, '#fff', 'center', 900); }
  function caption(t1, t2) {
    c.fillStyle = 'rgba(8,12,22,.84)'; c.fillRect(0, 548, W, 92);
    text(t1, W / 2, 572, 16, '#fff', 'center', 900); if (t2) wrap(t2, W / 2, 596, 320, 17, 12.5, '#b9c7dd', 'center', 700, 2);
  }

  function captionTop(t1, t2) {
    c.fillStyle = 'rgba(8,12,22,.86)'; c.fillRect(0, 44, W, 64);
    text(t1, W / 2, 62, 16, '#fff', 'center', 900); if (t2) wrap(t2, W / 2, 84, 340, 15, 12.5, '#b9c7dd', 'center', 700, 2);
  }
  function chip(t, x, y) { c.font = F(12, 900); var w = c.measureText(t).width + 14; x = clamp(x, w / 2 + 3, W - w / 2 - 3); c.fillStyle = 'rgba(12,20,34,.82)'; rr(x - w / 2, y - 11, w, 22, 11); c.fill(); text(t, x, y + 1, 12, '#ffd35a', 'center', 900); }
  function tag(k, t, x, y) {   // 자리 이름표(사실적인 현장 위)
    c.font = F(12, 800); var w = c.measureText(t).width + (k ? 34 : 16), bx = clamp(x - w / 2, 4, W - w - 4); c.fillStyle = 'rgba(12,20,34,.84)'; rr(bx, y + 12, w, 24, 12); c.fill(); if (k) { c.fillStyle = '#ffd35a'; c.beginPath(); c.arc(bx + 13, y + 24, 9, 0, 7); c.fill(); text(k, bx + 13, y + 25, 12, '#1a1a1a', 'center', 900); } text(t, bx + (k ? 26 : 8), y + 25, 12, '#fff', 'left', 800);
  }
  function drawPlay() {
    var rd = ROUNDS[S.r]; if (!rd) return;
    if (G3 && rd.id === 'shield' && S.opts) S.opts.forEach(function (o) { var p = pt(o.x, o.y, 0.4, o.gz); tag(o.k, o.label, p.x, p.y); });
    else if (rd.id === 'shield' && S.opts) S.opts.forEach(function (o) { c.save(); drawPatrol(o.x, o.y, o.ang, true); c.restore(); c.fillStyle = 'rgba(255,211,90,.95)'; c.beginPath(); c.arc(o.x, o.y - 34, 12, 0, 7); c.fill(); text(o.k, o.x, o.y - 33, 14, '#1a1a1a', 'center', 900); wrap(o.label, o.x, o.y + 40, 96, 13, 11, '#fff', 'center', 800, 2); });
    if (rd.id === 'two') { for (var i = 0; i < S.sc.N; i++) if (G3) { if (S.sel.indexOf(i) < 0 && !S.lock) { var lq = pt(laneX(i), 432, 0); chip((i + 1) + '차로', lq.x, lq.y); } } else if (S.sel.indexOf(i) >= 0) { c.fillStyle = 'rgba(255,120,30,.35)'; c.fillRect(roadL() + laneW() * i, 60, laneW(), 470); for (var k = 0; k < 6; k++) drawCone(laneX(i), 120 + k * 70, .9); } else { c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([6, 6]); c.strokeRect(roadL() + laneW() * i + 3, 62, laneW() - 6, 466); c.setLineDash([]); text('누르기', laneX(i), 290, 12, 'rgba(255,255,255,.75)', 'center', 800); }
      if (!S.lock) btn({ x: 100, y: 580, w: 160, h: 44, t: S.sel.length ? '🚧 ' + S.sel.length + '개 차로 막는다' : '차로를 누르세요' }); }
    if (rd.id === 'cones') {
      S.rings.forEach(function (r) { if (r.on) return; var p = .6 + .4 * Math.sin(T * 7); c.strokeStyle = 'rgba(255,211,90,' + p + ')'; c.lineWidth = 3; var o = pt(r.x, r.y, 0.4); c.beginPath(); c.arc(o.x, o.y, (G3 ? 17 : 22) + 3 * p, 0, 7); c.stroke(); if (G3) chip(r.m + 'm', o.x + (r.m === 100 ? 44 : -44), o.y); else text(r.m + 'm', r.x, r.y, 12, '#ffd35a', 'center', 900); });
      var left = Math.max(0, S.limit - S.t0), bw = 200; c.fillStyle = 'rgba(0,0,0,.5)'; rr(80, 58, bw, 10, 5); c.fill(); c.fillStyle = left < 2 ? '#ff5a5a' : '#ffd35a'; rr(80, 58, bw * (left / S.limit), 10, 5); c.fill(); text('뒤차 도착까지', W / 2, 80, 11, '#fff', 'center', 800); }
    if (rd.id === 'flare') {
      if (S.flareMode && G3) { var fo = pt(180, 118, 0); chip('여기 · 라바콘보다 뒤', fo.x, fo.y); }
      else if (S.flareMode) { c.fillStyle = 'rgba(255,90,60,.18)'; c.fillRect(roadL(), 110, roadR() - roadL(), FLZ - 110); c.strokeStyle = 'rgba(255,120,80,.85)'; c.lineWidth = 2; c.setLineDash([8, 6]); c.strokeRect(roadL() + 2, 112, roadR() - roadL() - 4, FLZ - 114); c.setLineDash([]); }
      (S.btns || []).forEach(function (b) { if (b.h) btn(b); });
      if (S.need && !S.flareMode && S.btns && S.btns.length && !S.lock) { var sb = { x: 100, y: 626, w: 160, h: 0 }; text('안 쓴다 ▸', W / 2, 628, 12, '#8ea0bd', 'center', 700); }
    }
    if (rd.id === 'people' && S.spots) S.spots.forEach(function (s) { var p = .6 + .4 * Math.sin(T * 6); c.strokeStyle = 'rgba(255,211,90,' + p + ')'; c.lineWidth = 3; if (G3) { var sp = pt(s.x, s.y, 0, s.gz); drawPerson(sp.x, sp.y - 8, '#ffd35a'); c.beginPath(); c.arc(sp.x, sp.y - 8, 23, 0, 7); c.stroke(); tag('', s.label, sp.x, sp.y + 4); return; } c.beginPath(); c.arc(s.x, s.y, 26, 0, 7); c.stroke(); drawPerson(s.x, s.y, '#ffd35a'); wrap(s.label, s.x, s.y + 40, 90, 13, 11, '#fff', 'center', 800, 2); });
    var hint = rd.hint; if (rd.id === 'flare' && S.flareMode) hint = '라바콘보다 먼 뒤쪽(주황 띠)을 누르세요'; if (rd.id === 'flare' && !S.flareMode) hint = S.need ? '「' + S.sc.w.t + '」 — 라바콘 뒤에 불꽃신호기를 더할까요?' : '「맑은 낮」 — 불꽃신호기가 필요할까요?';
    var cp = (rd.id === 'two' || rd.id === 'flare') ? captionTop : caption;
    if (!S.lock) cp(rd.title, hint); else cp(rd.title, '뒤차가 옵니다…');
  }

  function drawCard() {
    var cd = S.card; if (!cd) return; var y = 330, h = 300;
    c.fillStyle = 'rgba(8,12,22,.9)'; rr(14, y, W - 28, h, 18); c.fill(); c.strokeStyle = cd.ok ? '#ffd35a' : '#ff8a7a'; c.lineWidth = 2; c.stroke();
    text(cd.ok ? '✅ ' + cd.head : '🔁 ' + cd.head, W / 2, y + 28, 19, cd.ok ? '#ffd35a' : '#ffb0a3', 'center', 900);
    var ly = y + 62; if (cd.ok && cd.pts) { text('+' + cd.pts + '점', W / 2, ly - 8, 14, '#fff', 'center', 900); ly += 12; }
    var n1 = wrap(cd.body, W / 2, ly, 296, 19, 14, '#e8eefb', 'center', 700, 6);
    if (cd.tb) wrap(cd.tb, W / 2, ly + n1 * 19 + 10, 296, 17, 12.5, '#9fc2ff', 'center', 700, 6);
    text('탭하면 다음 ▸', W / 2, y + h - 22, 13, '#8ea0bd', 'center', 800);
  }

  function drawBrief() {
    c.fillStyle = G3 ? 'rgba(6,10,20,.20)' : 'rgba(6,10,20,.82)'; c.fillRect(0, 0, W, H); if (G3) { c.fillStyle = 'rgba(8,14,28,.72)'; rr(16, 122, W - 32, 262, 18); c.fill(); }
    text('📻 무전', W / 2, 150, 15, '#9fc2ff', 'center', 900);
    wrap(S.sc.place + ' ' + S.sc.N + '차로, ' + S.sc.w.t + '.', W / 2, 190, 300, 30, 24, '#fff', 'center', 900);
    wrap((S.sc.a + 1) + '차로에서 사고 차가 움직이지 못합니다. 가차로로 뺄 수 없으니 뒤차가 오기 전에 현장을 지키세요.', W / 2, 262, 290, 22, 16, '#d6e2f7', 'center', 700);
    text('판단 다섯 번 · 약 1분', W / 2, 340, 14, '#ffd35a', 'center', 800);
    if (save.streak > 0) text('🔥 ' + save.streak + '일 연속 출동', W / 2, 368, 14, '#ffb347', 'center', 900);
    btn({ x: 70, y: 420, w: 220, h: 56, t: S.go3 ? '🚓 현장으로 가는 중…' : '▶ 출동!' }); S.go = { x: 70, y: 420, w: 220, h: 56 };
    text('손가락 하나 · 틀려도 벌점 없음', W / 2, 504, 12, G3 ? '#e6edf8' : '#8ea0bd', 'center', 700);
    text('글은 T-Book 문장 그대로', W / 2, 524, 12, G3 ? '#e6edf8' : '#8ea0bd', 'center', 700);
  }

  function drawEnd() {
    var f = S.final; c.fillStyle = 'rgba(6,10,20,.9)'; c.fillRect(0, 0, W, H);
    text('오늘의 출동 · ' + S.sc.key.slice(5).replace('-', '.'), W / 2, 80, 15, '#9fc2ff', 'center', 900);
    var stars = ''; for (var i = 0; i < 5; i++) stars += S.res[i] && S.res[i].ok ? '★' : '☆'; text(stars, W / 2, 130, 38, '#ffd35a', 'center', 900);
    text('🎖 ' + f.rank, W / 2, 182, 26, '#fff', 'center', 900);
    text(S.score + '점' + (f.newBest ? ' · 오늘 최고!' : ''), W / 2, 220, 18, '#ffd35a', 'center', 900);
    text('2차 사고 위험 판단 ' + f.ok + '/5 · 최대 콤보 ' + S.best, W / 2, 252, 13, '#cfe0ff', 'center', 700);
    var bad = S.res.map(function (r, i) { return r.ok ? null : ROUNDS[i]; }).filter(Boolean);
    if (bad.length) { text('다시 볼 것', 24, 292, 13, '#ffb0a3', 'left', 900); bad.slice(0, 3).forEach(function (rd, i) { wrap('· ' + rd.title.replace(/^[①②③④⑤]\s*/, '') + ' → ' + (rd.okMsg().split('.')[0] || ''), 24, 316 + i * 40, 312, 16, 12.5, '#e8eefb', 'left', 700, 2); }); }
    else text('전부 맞았어요 — 현장 지휘관감!', W / 2, 310, 15, '#ffd35a', 'center', 900);
    if (LAW2) { var l2 = '이어서 — ' + (typeof LAW2 === 'string' ? LAW2 : LAW2.text || LAW2.t || ''), ms = S.res.some(function (r) { return !r.ok; }); if (ms) wrap(l2, 232, 618, 236, 13, 10, '#9fc2ff', 'center', 700, 2); else wrap(l2, W / 2, 424, 312, 15, 11.5, '#9fc2ff', 'center', 700, 2); }
    S.endBtns = [{ x: 24, y: 450, w: 150, h: 46, t: '📤 공유', fn: share }, { x: 186, y: 450, w: 150, h: 46, t: '🔁 다시', fn: function () { newGame(); } },
      { x: 24, y: 506, w: 312, h: 46, t: '📖 T-Book 에서 이유 보기', fn: function () { openLink((LAW && LAW.back) || 'https://340patrolman.github.io/traffic-app/#sop_dogma'); } },
      { x: 24, y: 562, w: 312, h: 46, t: '🚓 3D 로 직접 해 보기', fn: function () { location.href = 'index.html?drill=scene&play=1'; } }];
    S.endBtns.forEach(btn); text('← 처음 화면', 24, 626, 12, '#8ea0bd', 'left', 700); S.home = { x: 10, y: 614, w: 120, h: 24 };
  }
  function openLink(u) { try { window.open(u, '_blank', 'noopener'); } catch (e) { location.href = u; } }
  function share() {
    var f = S.final, stars = S.res.map(function (r) { return r.ok ? '★' : '☆'; }).join(''), url = location.href.split('?')[0], t = '⚡ 오늘의 출동 ' + S.sc.key.slice(5).replace('-', '.') + ' ' + stars + ' ' + S.score + '점 · ' + f.rank + '\n후방 안전조치, 1분이면 됩니다';
    try { if (navigator.share) { navigator.share({ text: t, url: url }); return; } } catch (e) {}
    try { navigator.clipboard.writeText(t + '\n' + url); popup('복사했어요', W / 2, 430, '#ffd35a'); } catch (e) { popup(t, W / 2, 430, '#ffd35a'); }
  }

  // ---------- 루프 ----------
  function update(dt) {
    T += dt; S.t += dt; updCars(dt); if (S.dc) updDanger(dt);
    shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
    popups.forEach(function (p) { p.y -= 28 * dt; p.a -= dt * .8; }); popups = popups.filter(function (p) { return p.a > 0; });
    if (S.phase === 'play') {
      var rd = ROUNDS[S.r];
      if (rd && rd.id === 'cones' && !S.lock) {
        S.t0 += dt; if (S.dc && S.dc.hold) { var d = S.dc; d.y += d.v * dt; d.state = 'go'; d.plan.out = 'hold'; }
        if (S.t0 >= S.limit) timeoutCones();
      }
    }
    if (S.phase === 'brief' && S.go3 && S.t - S.go3t > 9) { S.go3 = 0; nextRound(); }   // 너무 오래 걸리면 2D 로 먼저 시작한다
    if (S.phase === 'card') { S.card.t += dt; if (S.card.t > 6) nextRound(); }
  }
  function draw(dt) {
    c.setTransform(SC, 0, 0, SC, 0, 0);
    c.save(); if (shake > 0) c.translate((Math.random() - .5) * 8 * shake / .4, (Math.random() - .5) * 8 * shake / .4);
    drawWorld(dt); c.restore();
    if (flash > 0) { c.fillStyle = 'rgba(' + flashCol + ',' + (flash * .8) + ')'; c.fillRect(0, 0, W, H); }
    popups.forEach(function (p) { c.globalAlpha = clamp(p.a, 0, 1); text(p.t, p.x, p.y, 18, p.c, 'center', 900); c.globalAlpha = 1; });
    hud();
    if (S.phase === 'brief') drawBrief(); else if (S.phase === 'play') drawPlay(); else if (S.phase === 'card') { drawCard(); } else if (S.phase === 'end') drawEnd();
  }
  var last = 0;
  function loop(ts) { var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (LAW && S) { if (!window.__step) { update(dt); } draw(dt); } else { c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#0f1420'; c.fillRect(0, 0, W, H); text('자료 읽는 중…', W / 2, H / 2, 16, '#9fc2ff', 'center', 800); } requestAnimationFrame(loop); }

  // ---------- 입력 ----------
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; }
  function tap(x, y) {
    if (!S) return; tone(440, .04);
    if (S.phase === 'brief') { var g = S.go; if (g && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h) { if (G3S === 'load') { S.go3 = 1; S.go3t = S.t; } else nextRound(); } return; }
    if (S.phase === 'card') { if (S.card.t > .35) nextRound(); return; }
    if (S.phase === 'end') { if (S.home && x < S.home.x + S.home.w && y > S.home.y) { location.href = 'index.html'; return; } (S.endBtns || []).forEach(function (b) { if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) b.fn(); }); return; }
    if (S.phase === 'play' && !S.lock) { var rd = ROUNDS[S.r]; if (rd.id === 'flare' && S.need && !S.flareMode && y > 616 && S.skipFlare) { S.skipFlare(); return; } rd.tap(x, y); }
  }
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); var p = pos(e); tap(p.x, p.y); });
  function resize() { var s = Math.min(innerWidth / W, innerHeight / H), dpr = Math.min(window.devicePixelRatio || 1, 2), g = document.getElementById('g'); if (g) { g.style.width = W * s + 'px'; g.style.height = H * s + 'px'; } if (G3) G3.size(Math.round(W * s), Math.round(H * s), G3.pr); cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr); SC = s * dpr; }
  addEventListener('resize', resize); resize();

  // ---------- 시작 ----------
  function boot() {
    fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (j) { LAW = j.show && j.show.rear; if (!LAW) throw 0; var od = j.incidentScene && j.incidentScene.order; LAW2 = od && od.steps && od.steps[4] || ''; newGame(); if (document.readyState === 'complete') open3d(); else addEventListener('load', open3d); }).catch(function () { var m = document.getElementById('err'); if (m) m.style.display = 'block'; });
    requestAnimationFrame(loop);
  }
  window.TodayTest = { raw: function () { return S; }, g3: function () { return G3; }, g3s: function () { return G3S; }, pt: pt, tap: tap, step: function (sec) { window.__step = true; var n = Math.round(sec / .02); for (var i = 0; i < n; i++) { update(.02); } draw(0); }, state: function () { return { phase: S && S.phase, r: S && S.r, score: S && S.score, res: S && S.res.map(function (x) { return x.id + ':' + x.ok; }), combo: S && S.combo, lock: S && S.lock, closed: S && S.closed, sc: S && S.sc && { N: S.sc.N, a: S.sc.a, w: S.sc.w.id }, opts: S && S.opts && S.opts.map(function (o) { return [o.k, Math.round(o.x), Math.round(o.y)]; }), rings: S && S.rings && S.rings.map(function (r) { return [Math.round(r.x), Math.round(r.y), r.on]; }), spots: S && S.spots && S.spots.map(function (o) { return [Math.round(o.x), Math.round(o.y), o.ok]; }), final: S && S.final, need: S && S.need, laneX: S && S.sc && Array.apply(null, Array(S.sc.N)).map(function (_, i) { return Math.round(laneX(i)); }) }; }, go: function () { window.__step = false; } };
  boot();
})();
