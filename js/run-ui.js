/* 🚨 길을 열어라 — 화면·소리·손. 손은 하나: 화면 아무 데나 누르고 있으면 달리고, 떼면 선다(PC 는 스페이스).
   소유자 2027-01-01 「재미있는 게임도 되고 멋진 홍보도 되게」.
   부딪히면 상대 운전석에서 다시 본다. 부서지는 장면·다친 모습은 없다(닿기 직전에 멈춘다). 초·빠르기는 게임 값이고 법 글은 data/laws.json 에서 읽는다. */
TG.RunUI = (function () {
  var $ = function (i) { return document.getElementById(i); }, X = Math, HP = X.PI / 2, T3 = window.THREE, Sim = TG.RunSim, L, RC, me3, stage, sim, mood, LT, fall, hold = false, st = 'title', stT = 0, t = 0, last = 0, k = 0, rec = [], rep = null, crashes = 0, level = 0, seed = 1, seen = TG.save.get('run_seen', 0), best = TG.save.get('run_best', {}), laws = window.TG_LAWS || null, mute = TG.save.get('run_mute', false), stat = { c: 0, h: 0 }, combo = 0, V = new T3.Vector3(), cp = new T3.Vector3(), cl3 = new T3.Vector3(), q0 = /[?&]q=(low|mid|high)/.exec(location.search), shakeT = 0, tries = 0, tip = '', bank = 0, TALE = TG.RunStory ? TG.RunStory.ST : [], fleet = null, mods = {}, PP = null, men = [], sum = null, hi = 0, endT = 0, endN = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function sm(v) { v = cl(v, 0, 1); return v * v * (3 - 2 * v); } function mix(a, b, u) { return a + (b - a) * u; }

  // ───── 소리(전부 코드) ─────
  var A = null;
  function audio() {
    if (A || mute) { if (A && A.c.state === 'suspended') A.c.resume(); return; } var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; var c = new AC(), n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0), b = 0, i; for (i = 0; i < d.length; i++) { b = b * 0.97 + (X.random() * 2 - 1) * 0.03; d[i] = b * 9; }
    var out = c.createGain(), cmp = c.createDynamicsCompressor(); out.gain.value = 0.8; out.connect(cmp); cmp.connect(c.destination); function pan(v) { var p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (p.pan) p.pan.value = v; p.connect(out); return p; }
    function loop(f, q, to) { var s = c.createBufferSource(), k = c.createBiquadFilter(), v = c.createGain(); s.buffer = n; s.loop = true; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; v.gain.value = 0; s.connect(k); k.connect(v); v.connect(to); s.start(0, X.random()); return { g: v.gain, f: k.frequency }; }
    var o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), sf = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 900; l.type = 'triangle'; l.frequency.value = 0.42; lg.gain.value = 330; l.connect(lg); lg.connect(o.frequency); sf.type = 'lowpass'; sf.frequency.value = 1500; g.gain.value = 0; o.connect(sf); sf.connect(g); g.connect(out); o.start(); l.start();
    var e = c.createOscillator(), eg = c.createGain(); e.type = 'triangle'; e.frequency.value = 80; eg.gain.value = 0; e.connect(eg); eg.connect(out); e.start(); A = { c: c, out: out, n: n, si: g.gain, sif: sf.frequency, road: loop(420, 0.5, out), l: loop(560, 0.7, pan(-0.9)), r: loop(560, 0.7, pan(0.9)), ev: eg.gain, evf: e.frequency };
  }
  function tone(f, at, d, g, type, f2) { if (!A || mute) return; var c = A.c, o = c.createOscillator(), v = c.createGain(), t0 = c.currentTime + at; o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + d); v.gain.setValueAtTime(0.0001, t0); v.gain.linearRampToValueAtTime(g, t0 + 0.012); v.gain.exponentialRampToValueAtTime(0.0008, t0 + d); o.connect(v); v.connect(A.out); o.start(t0); o.stop(t0 + d + 0.03); }
  function hit(f, d, g, q) { if (!A || mute) return; var c = A.c, s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(), t0 = c.currentTime; s.buffer = A.n; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q || 1; v.gain.setValueAtTime(g, t0); v.gain.exponentialRampToValueAtTime(0.0008, t0 + d); s.connect(b); b.connect(v); v.connect(A.out); s.start(t0, X.random()); s.stop(t0 + d + 0.02); }
  function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
  function set(p, v, tc) { if (A) p.setTargetAtTime(mute ? 0 : v, A.c.currentTime, tc || 0.08); }
  var beatT = 0; function beat(dt) { if (calm()) return;   // 심장 소리: 시간이 줄수록 느려진다
    var f = cl(sim.left / sim.L.par, 0, 1), iv = mix(1.35, 0.62, X.pow(f, 0.7)); beatT -= dt; if (beatT > 0) return; beatT = iv; tone(62, 0, 0.16, 0.55, 'sine', 42); tone(54, 0.17, 0.14, 0.34, 'sine', 38); if (f < 0.25) tone(990, 0, 0.07, 0.03, 'sine'); var h = $('hb'); h.classList.remove('b'); void h.offsetWidth; h.classList.add('b'); ekgAt = 0;
  }
  function hum() {
    if (!A) return; var run = st === 'run', v = sim.me.v, R = 0, Lf = 0; set(A.si, st === 'end' ? 0 : calm() && (run || st === 'ready') ? (sim.st.p < 4 ? 0.07 / (1 + (sim.st.p < 3 ? sim.st.dist || 120 : X.abs(sim.st.fire.x - sim.me.x)) / 18) : sim.st.p === 5 ? 0.045 : 0.004) : st === 'rep' ? (rep && rep.seen ? 0.035 : 0.010) : run || st === 'ready' ? mix(0.060, 0.026, k) : 0.012, 0.15); A.sif.setTargetAtTime(st === 'rep' ? 420 : 1500, A.c.currentTime, 0.1); set(A.road.g, run ? v / 23 * 0.30 : 0, 0.1); A.evf.setTargetAtTime(60 + v * 9, A.c.currentTime, 0.05); set(A.ev, run && hold ? 0.05 : run ? v * 0.0012 : 0, 0.08);
    if (run && k > 0.2) { var c = sim.cur(); if (c) c.lanes.forEach(function (ln) { ln.cars.forEach(function (q) { if (q.v < 2 || q.u > 4) return; var g = q.v / (7 + X.abs(q.u) * 0.9) * 0.34; if (ln.dir > 0) Lf = X.max(Lf, g); else R = X.max(R, g); }); }); } set(A.l.g, Lf, 0.06); set(A.r.g, R, 0.06);
  }

  // ───── 화면 글자 ─────
  function say(s, c) { var e = $('tip'); if (tip === s) return; tip = s; e.textContent = s; e.className = s ? 'on ' + (c || '') : ''; }
  function calm() { return !!sim.tale && sim.L.id === 'people'; }
  // 마음의 소리: 누가 하는 말인지 이름표를 붙인다
  var mindT = 0, WHO = { '경찰관': 'p', '동료': 'p', '동료 확성기': 'p', '무전': 'p', '소방관': 'f', '구급대원': 'f', '나': 'm' }; function mind(a) { var e = $('mind'); if (!a) { e.classList.remove('on'); mindT = 0; return; } e.innerHTML = '<b class="' + (WHO[a[0]] || '') + '">' + a[0] + '</b><span>' + a[1] + '</span>'; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); mindT = a[2]; }
  function pop(s, c) { var e = document.createElement('div'); e.className = 'pop ' + (c || ''); e.textContent = s; $('pops').textContent = ''; $('pops').appendChild(e); setTimeout(function () { e.remove(); }, 1100); }
  var ekg = null, ekgAt = 9, ekX = 0; function heart(dt) { var e = $('ek'), g = ekg || (ekg = e.getContext('2d')), W = e.width, H = e.height, f = cl(sim.left / sim.L.par, 0, 1), y = 0, n = X.max(1, X.round(dt * 130)), i; ekgAt += dt; for (i = 0; i < n; i++) { ekX = (ekX + 1) % W; var u = ekgAt - (n - i) * dt / n; y = u < 0.04 ? -0.15 : u < 0.08 ? 0.95 : u < 0.12 ? -0.45 : u > 0.22 && u < 0.34 ? 0.22 * X.sin((u - 0.22) / 0.12 * X.PI) : 0; g.clearRect(ekX, 0, 14, H); g.fillStyle = f < 0.25 ? '#ff5b4d' : '#5dffa0'; var a = H * 0.62 - y * H * 0.5, b = H * 0.62 - (ekg.py || 0) * H * 0.5; g.fillRect(ekX, X.min(a, b), 2, X.abs(a - b) + 2.4); ekg.py = y; } }
  function hud() { if (calm()) { var S0 = sim.st, w = S0.p < 3 ? X.round(S0.dist) + 'm' : S0.p === 3 ? '비켜 줌' : S0.p === 5 ? '사이렌' : ''; if ($('sec').textContent !== w) $('sec').textContent = w; $('hb').style.visibility = w ? '' : 'hidden'; $('hud').classList.toggle('low', S0.p < 3 && S0.dist < 30); } else $('hb').style.visibility = '';
    document.body.classList.toggle('calm', calm()); var s = sim.left, e = $('sec'), v = s.toFixed(1); if (!calm()) { if (e.textContent !== v) e.textContent = v; $('hud').classList.toggle('low', s < sim.L.par * 0.25); } var n = sim.X.filter(function (c) { return c.done; }).length; if (hud.n !== n) { hud.n = n; $('dots').innerHTML = sim.X.map(function (c, i) { return '<i class="' + (i < n ? 'on' : i === n ? 'now' : '') + '"></i>'; }).join('') + '<b>' + sim.L.to + '까지</b>'; } }

  // ───── 판 열기 ─────
  function load(lv, at, keep) {
    level = lv; if (!keep) { crashes = 0; stat = { c: 0, h: 0 }; bank = 0; tries = 0; } sim = new Sim(lv, seed + tries * 31);
    if (at !== undefined && sim.tale) { if (at > 0 || sim.L.id === 'people') TG.RunStory.skip(sim); } else if (at !== undefined) { var c = sim.X[at]; sim.me.x = c.sl - 46; sim.me.v = 13; for (var i = 0; i < at; i++) { sim.X[i].done = true; sim.X[i].lanes.forEach(function (n) { n.ok = true; }); } sim.left = sim.L.par * (1 - at / sim.L.n) + 2; }
    var key = lv + ':' + sim.L.n + ':' + sim.L.from + sim.X.map(function (c) { return c.nm + X.round(c.x); }).join(); if (!stage || stage.key !== key) { if (stage) stage.dispose(); stage = new TG.RunStage(L, sim); stage.key = key; if (mood !== sim.L.mood) { mood = sim.L.mood; W = TG.RealMood.set(L, mood, mood === 'dusk' ? 262 : mood === 'day' ? 236 : undefined, mood === 'dusk' ? 11 : mood === 'day' ? 58 : undefined); if (fall && fall.obj) L.scene.remove(fall.obj); fall = TG.RealMood.fall(L, W); } stage.bake(); }
    rec = []; k = 0; camT = null; hud.n = -1; combo = 0; cast(); hi = 0; mind(null); hud(); hold = false; tip = ''; say('');
  }
  // 누가 나오는가: 내가 모는 차와 이야기 속의 차들
  function cast() {
    Object.keys(mods).forEach(function (k) { mods[k].g.visible = false; }); var id = sim.tale ? sim.L.hero : 'ioniq';
    if (sim.tale && !fleet) { fleet = new TG.RunFleet(L); mods.fire = fleet.fire(); mods.amb = fleet.amb(); mods.pal = RC.patrol('sonata'); mods.pal2 = RC.patrol('ioniq'); Object.keys(mods).forEach(function (k) { mods[k].g.visible = false; }); }
    if (id === 'sedan') { me3 = { type: 'sedan', hue: 0.66, len: 4.7, wid: 1.85, x: 0, y: 0, z: 0, h: HP, v: 0, spin: 0, steer: 0, pitch: 0, roll: 0, brake: false, ind: 0, _col: new T3.Color(0xf0b41c).convertSRGBToLinear(), sync: function () { } }; } else { me3 = mods[id]; me3.g.visible = true; }
    men.forEach(function (m) { m.show(false); }); stand();
  }
  function stand() { if (!PP || !sim.st) return; var S = sim.st, c = sim.X[sim.L.held[0]]; S.men.forEach(function (o, i) { var m = men[i]; if (!m) return; m.x = o.x; m.y = 0; m.z = o.z; m.h = o.h; m.v = 0; m.set(o.act); o.m = m; }); }
  function actors(t) { var S = sim.st, E = RC.extra; E.length = 0; if (me3.g) E.push(me3); if (!S || st === 'end') return; if (S.q) { S.amb.x = S.q.x; S.amb.z = S.q.z; S.amb.hid = S.q.hid; S.amb.spin = S.q.spin; S.amb.v = S.q.v; } S.acts.forEach(function (o) { var m = mods[o.role]; if (!m || m === me3) return; m.g.visible = !!o.on && !o.hid; if (!m.g.visible) return; m.x = o.x; m.y = 0; m.z = o.z; m.h = o.h; m.v = o.v; m.spin = o.spin; m.brake = o.brake; m.bar_on = true; m.sync(t); E.push(m); }); S.men.forEach(function (o) { if (o.m) o.m.show(!!o.show); }); }
  // 사람 자료는 커서 첫 화면이 뜬 뒤에 따로 받는다(못 받아도 차만으로 이야기가 된다)
  function folk(cb) {
    if (PP) return cb && cb(); var list = ['people-data', 'humans', 'gait', 'character', 'kid-face', 'face-kr', 'real-people'], i = 0;
    function make() { try { PP = new TG.RealPeople(L); [['officer', { model: 'officer' }], ['officer', { model: 'officerf' }], ['civilian', { shirt: 0xb98a3e, pants: 0xa87c36, helmet: 0xe8c21e, ph: 0.3 }], ['civilian', { shirt: 0x5d7fa8, pants: 0x2c3038, ph: 0.6 }]].forEach(function (q) { var m = PP.make(q[0], q[1]); m.show(false); men.push(m); }); stand(); } catch (e) { TG.RunUI.why = e; PP = null; men = []; } if (cb) cb(); }
    if (TG.RealPeople) return make(); (function next() { if (i >= list.length) return make(); var s = document.createElement('script'); s.src = 'js/' + list[i] + '.js?v=' + (list[i++] === 'people-data' ? 'k1' : TG.VERSION); s.onload = next; s.onerror = function () { if (cb) cb(); }; document.head.appendChild(s); })();
  }
  var W = null, camT = null;
  function state(s) { st = s; stT = 0; document.body.dataset.st = s; }
  function begin() { state('run'); audio(); $('card').classList.remove('on'); }

  // ───── 카메라: 달릴 때는 뒤에서 낮게, 교차로에서는 비스듬히 위로 ─────
  function camera(dt) {
    var C = L.camera, m = sim.me, tall = C.aspect < 0.9, c = sim.cur(), want = 0; if (c) { var d = c.sl - m.x - 2.3; want = d < 40 ? sm((40 - d) / 26) : 0; if (m.x - 2.3 > c.x + c.hw) want = 0; } if (sim.tale && c && (c.held || calm())) want = 0; k += (want - k) * X.min(1, dt * 3.6); var lg = m.len > 6 ? 1 : 0, S0 = sim.st, near = S0 && !calm() && c && c.held && m.x > c.sl - 46 && m.x < c.x + c.hw + 4, hw2 = S0 && !calm() && S0.p > 0 && S0.p < 4 ? 1 : near ? 1.25 : 0; hi += (hw2 - hi) * X.min(1, dt * 1.8); var h2 = hi > 1 ? hi : sm(hi), far = calm(); var u = sm(k), sp = m.v / 23;
    var n = c ? c.hw : 6, a = tall ? 0.80 : 0.42, R = tall ? 44 + n * 1.2 : 35 + n, el = tall ? 0.98 : 0.86, fx = m.x + mix(0, tall ? 5.5 : 6, u), bx = far ? (tall ? 19 : 21) : 8.6 + sp * 1.6 + lg * 4.4 + h2 * (tall ? 4.5 : 3), by = far ? (tall ? 25 : 21) : 3.5 + lg * 1.9 + h2 * (tall ? 4.6 : 3.2), bt = far ? 6 : mix(15, 12, h2), P = [mix(m.x - bx, fx - X.cos(a) * X.cos(el) * R, u), mix(by, X.sin(el) * R, u), mix(far ? 5.4 : m.z + 0.15, m.z + X.sin(a) * X.cos(el) * R, u)], T = [mix(m.x + bt, fx, u), mix(0.9, 0.3, u), mix(far ? 5.4 : m.z, m.z - (tall ? 0.5 : 0), u)];
    if (!camT) { cp.set(P[0], P[1], P[2]); cl3.set(T[0], T[1], T[2]); camT = 1; } var e = X.min(1, dt * 14); cp.x += m.v * dt * (1 - e) + (P[0] - cp.x) * e; cp.y += (P[1] - cp.y) * e; cp.z += (P[2] - cp.z) * e; cl3.set(T[0], T[1], T[2]); C.position.copy(cp); shakeT = X.max(0, shakeT - dt); var sh = shakeT * 0.5 + (1 - u) * sp * 0.012; C.position.y += X.sin(t * 61) * sh; C.position.z += X.cos(t * 53) * sh; C.up.set(0, 1, 0); C.lookAt(cl3); var f = mix(far ? (tall ? 52 : 44) : tall ? 70 + sp * 12 : 52 + sp * 14, tall ? 46 : 42, u); if (X.abs(C.fov - f) > 0.02) { C.fov = f; C.updateProjectionMatrix(); }
  }
  // 상대 운전석
  function seat(q, f) { var C = L.camera, s = X.sin(f.h), c = X.cos(f.h), big = /bus/.test(q.type), e = q.type === 'amb' ? [1.5, 1.72, 0.44] : big ? [3.9, 2.05, 0.55] : [0.30, 1.22, 0.36]; C.position.set(f.x + s * e[0] + c * e[2], e[1], f.z + c * e[0] - s * e[2]); /* 순찰차가 오는 쪽으로 고개를 돌려 본다 */ var g = X.atan2(me3.x + 1 - C.position.x, me3.z - C.position.z) - f.h; while (g > X.PI) g -= 2 * X.PI; while (g < -X.PI) g += 2 * X.PI; var yaw = f.h + cl(g * 0.86, -1.1, 1.1); cl3.set(C.position.x + X.sin(yaw) * 10, e[1] - 0.55, C.position.z + X.cos(yaw) * 10); C.up.set(0, 1, 0); C.lookAt(cl3); var fv = C.aspect < 0.9 ? 78 : 56; if (C.fov !== fv) { C.fov = fv; C.updateProjectionMatrix(); } }

  // ───── 적어 두기(되감아 보기용 4초) ─────
  function record() { var c = sim.cur(); if (!c) return; var F = { t: sim.t, m: [sim.me.x, sim.me.v], c: [] }; c.lanes.forEach(function (ln) { ln.cars.forEach(function (q) { F.c.push([q, q.x, q.z, q.h, q.v, q.brake, q.ind, q.spin]); }); }); rec.push(F); if (rec.length > 150) rec.shift(); }
  function replay() {   // 상대 운전자의 눈으로
    var q = sim.hit.car, end = rec.length ? rec[rec.length - 1].t : sim.t; rep = { q: q, t: X.max(rec[0].t, end - 2.7), end: end - 0.05, sAt: q.seen === null ? end : q.seen, seen: false, hold: 0 }; state('rep'); say(''); set0(calm() ? '이번에는 구급차 안이에요' : '이번에는 상대 운전자의 자리예요'); $('dash').classList.add('on'); $('note').style.display = q.ear ? '' : 'none'; $('skip').classList.add('on');
  }
  function set0(s) { $('cap').textContent = s; $('cap').className = s ? 'on' : ''; }
  function at(tm) { for (var i = rec.length - 1; i > 0; i--) if (rec[i - 1].t <= tm) { var a = rec[i - 1], b = rec[i], f = cl((tm - a.t) / X.max(0.001, b.t - a.t), 0, 1); return [a, b, f]; } return [rec[0], rec[0], 0]; }
  function repStep(dt) {
    var r = rep, left = r.end - r.t, sp = left > 1.3 ? 0.9 : left > 0.55 ? 0.5 : 0.26; if (r.t < r.end) r.t = X.min(r.end, r.t + dt * sp); else r.hold += dt; var F = at(r.t), a = F[0], b = F[1], f = F[2], mine = null; a.c.forEach(function (o, i) { var p = b.c.filter(function (z) { return z[0] === o[0]; })[0] || o, c = o[0]; c.x = mix(o[1], p[1], f); c.z = mix(o[2], p[2], f); c.v = o[4]; c.brake = o[5]; c.ind = o[6]; c.spin = o[7]; c.hid = c === r.q; if (c === r.q) mine = { x: c.x, z: c.z, h: o[3] }; }); me3.x = mix(a.m[0], b.m[0], f);
    if (mine) seat(r.q, mine); if (!r.seen && r.t >= r.sAt) { r.seen = true; set0(calm() ? '앞차가 들어왔어요!' : sim.L.id === 'fire' ? '소방차가 나왔어요!' : '순찰차가 나왔어요!'); $('dash').classList.add('now'); hit(900, 0.3, 0.3, 1); buzz(40); } else if (!r.seen && left < 0.3) set0(calm() ? '앞차가 들어왔어요!' : sim.L.id === 'fire' ? '소방차를 볼 틈이 없었어요' : '순찰차를 볼 틈이 없었어요'); else if (!r.seen && stT > 1.5) set0(calm() ? '한 사람을 태우고 병원으로 가고 있어요' : r.q.ear ? '음악 때문에 사이렌이 작게 들려요' : '사이렌이 어디서 나는지 찾고 있어요');
    if (r.hold > 0.15 && !r.done) { r.done = true; $('white').classList.add('on'); setTimeout(crashCard, 420); }
  }
  function crashCard() {
    var h = sim.hit, s = h.seen, head, body; if (h.car.seen === null) { head = '상대 운전자는 알아챌 틈이 없었어요'; body = '가려진 곳에서 곧바로 나갔어요. 머리만 살짝 내밀면 상대가 먼저 봐요.'; } else { var br = s - h.tr; head = '상대가 본 시간은 ' + s.toFixed(1) + '초뿐이었어요'; body = '알아채는 데만 ' + h.tr.toFixed(1) + '초가 걸리는 운전자예요. ' + (br > 0.05 ? '브레이크를 밟을 시간은 ' + br.toFixed(1) + '초뿐이었어요.' : '알아채기도 전에 부딪혔어요.') + (h.ear ? ' 음악을 크게 들으면 더 늦어요.' : ' 조금만 기다려 주면 서요.'); }
    if (calm()) { head = '구급차가 먼저였어요'; body = '초록불이어도 사이렌이 들리면 교차로에 들어가지 말고 멈춰요. 몇 초면 지나가요.'; }
    $('white').classList.remove('on'); card('<h2>' + head + '</h2><p>' + body + '</p>' + (calm() ? '' : '<p class="q">「사이렌 켰으니 비켜주겠지」는 금물이에요.</p>') + '<button id="go">그 교차로 다시</button><button id="all" class="sub">처음부터</button>'); state('crash'); $('go').onclick = retry; $('all').onclick = function () { off(); load(level); ready(); };
  }
  function off() { $('dash').className = ''; $('white').classList.remove('on'); $('skip').classList.remove('on'); set0(''); rep = null; $('card').classList.remove('on'); }
  function retry() { var i = sim.X.indexOf(sim.hit.x); off(); crashes++; tries++; stat.c += 0; var S0 = stat; load(level, i, true); stat = S0; begin(); }
  function card(h) { $('card').classList.remove('soft'); mind(null); $('card').innerHTML = '<div>' + h + '</div>'; $('card').classList.add('on'); }
  function crash() { stat.c += sim.checks; stat.h += sim.hard; shakeT = 0.4; hit(1500, 0.5, 0.5, 2); buzz([60, 40, 90]); set0('멈춰!'); state('freeze'); combo = 0; }
  function finish(win) {
    if (sim.tale) return chapter(win);
    stat.c += sim.checks; stat.h += sim.hard; var n = 0; sim.X.forEach(function (c) { n += c.n * 2; }); var left = sim.left, stars = win ? 1 + (crashes === 0 ? 1 : 0) + (crashes === 0 && stat.h <= 1 ? 1 : 0) : 0, b = best[level] || 0, nw = win && left > b; if (nw) { best[level] = +left.toFixed(1); TG.save.set('run_best', best); } if (win) TG.save.set('run_open', X.max(TG.save.get('run_open', 0), level + 1)); TG.save.set('run_seen', seen = 1);
    var law = laws && laws.emergency && laws.emergency.article29 ? '<small>' + laws.emergency.article29.p4.replace('④ ', '') + ' (도로교통법 제29조 제4항)</small>' : '';
    if (win) { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.11, 0.35, 0.14, 'triangle'); }); card('<div class="st">' + '★★★'.slice(0, stars) + '<i>' + '★★★'.slice(stars) + '</i></div><h2>' + sim.L.to + ' 도착</h2><div class="nums"><span><b>' + left.toFixed(1) + '</b>초 남기고</span><span><b>' + stat.c + '</b>번 확인</span><span><b>' + crashes + '</b>번 사고</span></div>' + (nw && b ? '<p class="q">내 기록을 깼어요! (전에는 ' + b.toFixed(1) + '초)</p>' : '') + '<p>' + (crashes ? '다음에는 아무도 다치지 않게 가 볼까요?' : '서두르면서도 아무도 다치게 하지 않았어요.') + '</p>' + law + '<button id="go">다음 출동: ' + new Sim(level + 1, 1).L.name + '</button><button id="all" class="sub">한 번 더</button>'); $('go').onclick = function () { off(); seed = 1 + (X.random() * 900 | 0); later(function () { load(level + 1); ready(); }); }; $('all').onclick = function () { off(); load(level); ready(); }; }
    else { card('<h2>조금 늦었어요</h2><p>너무 오래 서 있었어요. 머리를 조금 내밀면 상대가 보고 멈춰요. 멈춘 것을 보면 바로 지나가요.</p>' + law + '<button id="go">다시 출동</button>'); $('go').onclick = function () { off(); load(level); ready(); }; }
    state(win ? 'win' : 'late');
  }
  // ───── 이야기: 장과 장 사이, 그리고 끝맺음 ─────
  function chapter(win) {
    var n = level - 100, S = sim.st; if (!sum || n === 0) sum = { gave: 0, lost: 0, hard: 0, crash: 0 }; TG.save.set('run_seen', seen = 1);
    if (!win) { card('<h2>조금 늦었어요</h2><p>멈춘 것을 보면 바로 지나가요. 앞차와는 거리를 지켜요.</p><button id="go">이 장면 다시</button>'); $('go').onclick = function () { off(); later(function () { load(level); ready(); }); }; state('late'); return; }
    sum.hard += sim.hard; sum.crash += crashes; if (n === 1) sum.lost = X.round(S.lost); if (n < 2) sum.gave += S.gave; [523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.11, 0.35, 0.14, 'triangle'); });
    if (n === 2) return ending();
    var T = n === 0 ? ['길이 열렸어요', '동료가 앞차를 안내하고, 교차로를 막아 줬어요.<br>이제 그 길로 소방차가 와요.'] : ['소방차가 도착했어요', '한 대는 끝까지 안 비켰지만, 옆 차들이 자리를 내줬어요.<br>그중 한 사람의 자리로 가 볼까요?'];
    card('<h2>' + T[0] + '</h2><p>' + T[1] + '</p><div class="nums"><span><b>' + sum.gave + '</b>대가 비켜 줌</span>' + (S.lost ? '<span><b>' + X.round(S.lost) + '</b>초 막힘</span>' : '') + '</div><button id="go">' + (n ? '시민의 자리로' : '소방차에 타기') + '</button>'); $('go').onclick = function () { off(); seed = 1 + (X.random() * 900 | 0); later(function () { load(level + 1); ready(); }); }; state('win');
  }
  var LAST = [['경찰관', '저희는 길만 열었어요. 사람은 소방관이 구했죠.', 3.2, 0], ['소방관', '길이 열려서 닿을 수 있었어요.', 2.8, 2], ['나', '저는 잠깐 비켰을 뿐인데요.', 2.8, 3], ['경찰관', '그 잠깐이 모여서 한 사람이 살았어요.', 3.2, 1]];
  function ending() {
    state('end'); endT = 0; endN = 0; say(''); sim.st.hint = ''; var gx = sim.goal + 4; sim.cars.length = 0; Object.keys(mods).forEach(function (k) { mods[k].g.visible = false; }); RC.extra.length = 0;
    [['fire', gx, 8.3], ['ioniq', gx - 9.5, 7.9], ['pal', gx - 15.5, 8.3]].forEach(function (q) { var m = mods[q[0]]; if (!m) return; m.g.visible = true; m.x = q[1]; m.y = 0; m.z = q[2]; m.h = HP; m.v = 0; m.brake = false; m.bar_on = true; }); me3.x = gx + 9.5; me3.z = 8.4; me3.v = 0; me3.brake = false;
    men.forEach(function (m, i) { m.show(true); m.x = gx + [-1.1, 1.9, 0.0, 0.95][i]; m.y = 0; m.z = [4.6, 4.7, 4.3, 4.35][i]; m.h = X.PI + [0.25, -0.35, 0.1, -0.15][i]; m.v = 0; m.set('idle'); });
  }
  function endStep(dt) {
    endT += dt; var C = L.camera, gx = sim.goal + 4, tall = C.aspect < 0.9, u = sm(endT / 13), a = mix(-0.55, 0.12, u), R = tall ? mix(9.5, 7.2, u) : mix(8.5, 6.0, u); C.position.set(gx + 0.4 + X.sin(a) * R, mix(2.5, 1.65, u), 4.5 - X.cos(a) * R); C.up.set(0, 1, 0); C.lookAt(gx + 0.4, tall ? 1.15 : 1.35, 5.2); var f = tall ? 48 : 40; if (C.fov !== f) { C.fov = f; C.updateProjectionMatrix(); }
    ['fire', 'ioniq', 'pal'].forEach(function (k) { if (mods[k]) mods[k].sync(t); });
    var want = 0.8, i; for (i = 0; i < endN; i++) want += LAST[i][2] + 0.25; if (endN < LAST.length && endT > want) { var q = LAST[endN++]; mind(q); men.forEach(function (m, j) { m.set(j === q[3] ? 'talk' : 'idle'); }); tone([392, 440, 494, 587][endN - 1], 0, 1.6, 0.05, 'sine'); tone([587, 659, 740, 880][endN - 1], 0.1, 1.6, 0.03, 'sine'); } else if (endN >= LAST.length && endT > want + 0.5 && endT < 900) { endT = 1000; mind(null); thanks(); }
  }
  function thanks() {
    var a = laws && laws.emergency && laws.emergency.article29, law = a ? '<small>' + a.p4.replace('④ ', '') + ' (도로교통법 제29조 제4항)</small>' : ''; TG.save.set('run_tale', 1); [392, 523, 659, 784, 1046].forEach(function (f, i) { tone(f, i * 0.13, 0.9, 0.10, 'triangle'); });
    card('<p class="k">오늘 한 사람을 살린 사람들</p><ul class="who"><li class="p"><b>경찰관</b>순찰차 세 대가 길을 열고 교차로를 막았어요</li><li class="f"><b>소방관</b>' + (sum && sum.lost ? sum.lost + '초를 막혔어도 ' : '') + '끝까지 달려갔어요</li><li class="g"><b>비켜 준 차</b>' + ((sum ? sum.gave : 0) + 1) + '대</li><li class="m"><b>나</b>' + (sim.st.lost < 2 ? '망설이지 않고 비켰어요' : '자리를 찾아 비켰어요') + '</li></ul>' + law + '<small>지어낸 이야기예요. 길 이름만 실제예요.</small><button id="go">자유 출동 해 보기</button><button id="all" class="sub">처음부터 다시</button>'); $('go').onclick = function () { off(); later(function () { load(0); ready(); }); }; $('all').onclick = function () { off(); later(function () { load(100); ready(); }); }; $('card').classList.add('soft');
  }
  function later(f) { $('load').classList.add('on'); setTimeout(function () { f(); $('load').classList.remove('on'); last = performance.now(); }, 60); }
  function ready() { off(); state('ready'); picks(); if (sim.tale) { var o = sim.L; $('big').innerHTML = '<small>이야기 · ' + (level - 99) + '/3 ' + o.name + '</small>' + o.head + '<small class="s2">' + o.lead + '</small><em>누르고 있으면 달려요. 떼면 서요.</em>'; return; } $('big').innerHTML = '<small>' + (level + 1) + '번째 출동 · ' + sim.L.name + '</small>' + sim.L.from + '에서<br>' + sim.L.to + '까지' + '<small class="s2">뒷자리에 응급환자가 있어요<br>' + sim.L.my() + '의 교차로 ' + sim.L.n + '곳을 지나요</small>' + '<em>누르고 있으면 달려요. 떼면 서요.</em>'; }

  // 어느 출동이든 바로 고를 수 있다(잠그지 않는다)
  function picks() { $('pick').innerHTML = (TALE.length ? '<button data-lv="100"' + (level >= 100 ? ' class="on"' : '') + '>이야기</button>' : '') + Sim.LV.map(function (o, i) { return '<button data-lv="' + i + '"' + (i === level ? ' class="on"' : '') + '>' + o.name + (best[i] ? '<i>★</i>' : '') + '</button>'; }).join(''); }
  function pickDown(e) { var b = e.target.closest('button'); if (!b || st !== 'ready') return; var n = +b.dataset.lv; if (n === level || (n === 100 && level > 100)) return; later(function () { load(n); ready(); }); }

  // ───── 배우기: 첫 판 첫 교차로에서만 ─────
  function hint(c) {
    var h = sim.st.hint || '', d = c.sl - sim.me.x - 2.3, v = sim.me.v; if (!h && level === 100 && !crashes && !c.done) { if (d > 34) h = v > 2 ? '' : '누르고 있으면 달려요'; else if (d > 1 && v > 5.5) h = 'r빨간불이에요. 손을 떼세요!'; else if (d > -5.5) h = '조금씩 눌러서 머리만 내밀어요'; else { var ln = c.lanes.filter(function (l) { return !l.ok; })[0], mv = ln && ln.cars.some(function (q) { return q.u < 0 && q.u > -24 && q.v > 2.5 && !q.hid; }); h = !ln ? 'g지나가요!' : mv ? 'r차가 와요. 기다려요' : 'g멈췄어요. 지금!'; } }
    else if (!h && level === 101 && !sim.X[1].done && sim.st.p === 4) { d = sim.X[1].sl - sim.me.x - 4.1; if (d < 46 && d > 1 && v > 6.5) h = 'r소방차는 늦게 서요. 미리 떼세요'; }
    var g = h[0], k = g === 'r' || g === 'g'; say(k ? h.slice(1) : h, k ? g : '');
  }
  function teach() { var c = sim.X[0]; if (sim.tale) return hint(c); if (level || seen || crashes || c.done) { if (level === 0 && !seen && c.done && tip) say(''); return; } var d = c.sl - sim.me.x - 2.3, m = sim.me; if (d > 34) say(m.v > 2 ? '' : '누르고 있으면 달려요'); else if (d > 1 && m.v > 5.5) say('빨간불이에요. 손을 떼세요!', 'r'); else if (d > -5.5) say(m.v < 0.5 ? '조금씩 눌러서 머리만 내밀어요' : '어두운 곳은 안 보이는 곳이에요'); else { var ln = c.lanes.filter(function (l) { return !l.ok; })[0]; if (!ln) say('지나가요!', 'g'); else { var mv = ln.cars.some(function (q) { return q.u < 0 && q.u > -24 && q.v > 2.5 && !q.hid; }); say(mv ? '차가 와요. 기다려요' : '멈췄어요. 지금!', mv ? 'r' : 'g'); } } }

  // ───── 화면 밖에서 오는 차(내 눈에는 보이는 차만) ─────
  function edges() { var box = $('edge'), n = 0, c = sim.cur(), C = L.camera; if (st === 'run' && (k > 0.5 || (calm() && sim.st.p === 5)) && c) c.lanes.forEach(function (ln) { ln.cars.forEach(function (q) { if (n > 3 || q.hid || q.v < 3 || q.u > -5 || q.u < (q.free ? -60 : -48) || q.yield) return; V.set(q.x, 0.8, q.z).project(C); if (X.abs(V.x) < 1.0 && X.abs(V.y) < 0.98) return; var m = X.max(X.abs(V.x) / 0.86, X.abs(V.y) / 0.74), e = box.children[n] || box.appendChild(document.createElement('i')); e.style.cssText = 'left:' + (50 + V.x / m * 50) + '%;top:' + (50 - V.y / m * 50) + '%;display:block;transform:translate(-50%,-50%) scale(' + (1.5 + q.u / 60).toFixed(2) + ') rotate(' + X.atan2(-V.y * innerHeight, V.x * innerWidth) + 'rad)'; n++; }); }); for (var i = n; i < box.children.length; i++) box.children[i].style.display = 'none'; }

  // ───── 한 장면 ─────
  var acc = 0, hidT = new Map(), opened = 0;
  function step(dt) {
    t += dt; stT += dt; var i; if (mindT > 0 && (st === 'run' || st === 'end')) { mindT -= dt; if (mindT <= 0) mind(null); }
    if (st === 'ready' || st === 'title') { camera(dt); }
    else if (st === 'run') {
      acc += dt * (sim.st && sim.st.slow ? 0.6 : 1); while (acc > 1 / 60) { acc -= 1 / 60; sim.step(1 / 60, hold); if (X.round(sim.t * 60) % 2 === 0) record(); } while (sim.ev.length) { var e = sim.ev.shift(); if (e.say) mind(e.say); else if (e === 'close') { pop('너무 가까워요', 'r'); tone(300, 0, 0.5, 0.10, 'sawtooth'); tone(380, 0, 0.5, 0.08, 'sawtooth'); buzz(70); } else if (e === 'open') { var on = opened++; tone(523 * X.pow(2, [0, 2, 4, 7, 9, 12][on % 6] / 12), on % 3 * 0.12, 0.4, 0.12, 'triangle'); pop(calm() ? '자리를 찾았어요' : '고맙습니다', 'g'); } else if (e === 'held') { pop('동료가 막아 줬어요', 'g'); [392, 494, 587].forEach(function (f) { tone(f, 0, 0.9, 0.07, 'triangle'); }); } else if (e === 'thanks') { pop('고맙습니다!', 'g'); tone(349, 0, 0.16, 0.10, 'square'); tone(349, 0.24, 0.16, 0.10, 'square'); [659, 880].forEach(function (f, i) { tone(f, 0.5 + i * 0.12, 0.4, 0.10, 'triangle'); }); } else if (e === 'check') { combo++; pop(combo > 2 ? '확인 ×' + combo : '확인', 'g'); tone(520 * X.pow(2, X.min(14, combo) / 12), 0, 0.2, 0.10, 'triangle'); } else if (e === 'near') { combo = 0; pop('위험했어요', 'r'); tone(415, 0, 0.4, 0.12, 'sawtooth'); tone(523, 0, 0.4, 0.09, 'sawtooth'); buzz(70); $('flash').classList.remove('on'); void $('flash').offsetWidth; $('flash').classList.add('on'); } else if (e === 'pass') { pop('통과!', 'w'); tone(784, 0, 0.14, 0.12, 'triangle'); tone(1175, 0.1, 0.26, 0.12, 'triangle'); } else if (e === 'crash') { crash(); } else if (e === 'win') { finish(true); } else if (e === 'late') { finish(false); } }
      beat(dt); teach(); camera(dt);
    } else if (st === 'freeze') { if (stT > 0.75) replay(); } else if (st === 'rep') repStep(dt); else if (st === 'end') endStep(dt); else if (st === 'win') { sim.me.v = X.max(0, sim.me.v - 7 * dt); sim.me.x += sim.me.v * dt; camera(dt); }
    // 안 보이는 차 감추기
    var c = sim.cur(), B = null, kk = st === 'run' || st === 'freeze' ? k : st === 'rep' ? 0 : k; if (c && st !== 'rep' && st !== 'crash' && st !== 'end') { B = sim.blocks(c); sim.X.forEach(function (o) { o.lanes.forEach(function (ln) { ln.cars.forEach(function (q) { if (o !== c || st === 'freeze') { q.hid = false; return; } var v = sim.visible(B, q); if (v) q._v = t; q.hid = k > 0.45 && !(t - (q._v || -9) < 0.12); }); }); }); }
    stage.signs.visible = st === 'rep' || (k < 0.45 && hi < 0.35 && !calm()); $('nm').textContent = (st === 'run' || st === 'freeze') && c && !c.done && c.sl - sim.me.x < 70 ? c.nm : ''; $('nm').className = 'ov' + ($('nm').textContent ? ' on' : '');
    stage.shade(B, sim.eyeX(), sim.me.z - 0.38, st === 'rep' ? 0 : sm((k - 0.3) / 0.5), L.U.rNight.value > 0.6 ? 0.72 : 0.60, c);
    var m = sim.me; if (st !== 'end') { if (st !== 'rep' && st !== 'crash') me3.x = m.x; me3.y = 0; me3.z = m.z; } me3.h = st === 'end' ? HP : HP + (m.yaw || 0); me3.v = m.v; if (!me3.g) me3.ind = st === 'end' ? 0 : m.ind || 0; me3.spin = m.x; me3.brake = st === 'run' && !hold; me3.pitch += (cl(-(m.a || 0) * 0.0058, -0.03, 0.045) * (m.v > 0.2 ? 1 : 0) - me3.pitch) * X.min(1, dt * 7); me3.bar_on = true; me3.sync(t);
    if (stage.live) stage.live(t); actors(t); if (PP) PP.update(dt, t, L.camera);
    L.focus(st === 'end' ? sim.goal + 4 : st === 'rep' ? L.camera.position.x : m.x + 8 + k * 2, m.z); RC.update(me3.g ? sim.cars : sim.cars.concat([me3]), L.camera); if (L.U.rNight.value > 0.1 && LT) LT.update(sim.cars.concat(RC.extra.filter(function (q) { return q.bar; }), me3.g ? [] : [me3]), { sigs: stage.sigs }); if (fall) fall.update(dt); edges(); hud(); heart(dt); hum();
  }

  // ───── 크기·빠르기 ─────
  var PR = 1, PM = 1, ft = 0, fn = 0, slow = 0; function size() { var w = innerWidth, h = innerHeight; L.renderer.setPixelRatio(PR); L.renderer.setSize(w, h, false); L.camera.aspect = w / h; L.camera.updateProjectionMatrix(); camT = null; }
  function tune(ms) { if (/[?&]keep=1/.test(location.search)) return; ft += ms; if (++fn < 40) return; var a = ft / fn; ft = fn = 0; TG.RunUI.ms = a; if (a > 27 && PR > 0.6) { if (++slow > 1) { PR = X.max(0.6, PR * 0.85); slow = 0; var f = camT; size(); camT = f; } } else slow = 0; }
  function loop(now) { requestAnimationFrame(loop); var ms = X.min(100, now - last); last = now; if (document.hidden) return; if (ms < 99 && st === 'run') tune(ms); var dt = X.min(0.05, ms / 1000); step(dt); L.render(dt); }
  function down(e) { if (e.target && e.target.closest && e.target.closest('button,a')) return; if (e.preventDefault && e.cancelable) e.preventDefault(); audio(); if (st === 'title') { ready(); } if (st === 'ready') begin(); if (st === 'rep' && stT > 0.6) { rep.t = rep.end; rep.hold = 1; } hold = true; document.body.classList.add('dn'); } function up() { hold = false; document.body.classList.remove('dn'); }
  function boot() {
    var cv = $('c'), mem = navigator.deviceMemory || 4, tch = 'ontouchstart' in window, q = q0 ? q0[1] : tch ? (mem <= 3 ? 'low' : 'mid') : 'high'; try { L = TG.RealLook.open(cv, { q: q, keep: /[?&]keep=1/.test(location.search) }); } catch (e) { $('load').innerHTML = '<p>이 기기에서는 3D 화면을 열 수 없어요.</p>'; return; }
    PM = X.min(window.devicePixelRatio || 1, q === 'low' ? 1.25 : q === 'mid' ? 1.5 : 2); PR = PM; size(); addEventListener('resize', size); if (!laws) try { fetch('data/laws.json?v=' + TG.VERSION).then(function (r) { return r.json(); }).then(function (j) { laws = j; }).catch(function () { }); } catch (e) { }
    setTimeout(function () { RC = new TG.RealCars(L, 110); me3 = mods.ioniq = RC.patrol('ioniq'); LT = TG.RealMood.lights(L, 110); var lv0 = /[?&]lv=(\d+)/.exec(location.search); load(lv0 ? +lv0[1] : TALE.length && !TG.save.get('run_tale', 0) ? 100 : 0); camera(0); L.render(0); ready(); $('load').classList.remove('on'); addEventListener('pointerdown', down, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up); addEventListener('contextmenu', function (e) { e.preventDefault(); }); addEventListener('keydown', function (e) { if (e.repeat) { if (e.key === ' ') e.preventDefault(); return; } if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') { var g = $('card').classList.contains('on') && $('go'); if (g && e.key !== 'ArrowUp') { g.click(); e.preventDefault(); return; } down(e); } }); addEventListener('keyup', up); $('pick').onclick = pickDown; $('snd').onclick = function () { mute = !mute; TG.save.set('run_mute', mute); $('snd').textContent = mute ? '소리 켜기' : '소리 끄기'; if (!mute) audio(); }; $('snd').textContent = mute ? '소리 켜기' : '소리 끄기'; $('skip').onclick = function () { if (rep) { rep.t = rep.end; rep.hold = 1; } }; last = performance.now(); requestAnimationFrame(loop); setTimeout(folk, 400); }, 50);
  }
  return { boot: boot, get men() { return men; }, get mods() { return mods; }, get hi() { return hi; }, get sim() { return sim; }, get st() { return st; }, get L() { return L; }, step: step, hold: function (b) { hold = b; }, begin: begin, load: load, ready: ready, get rep() { return rep; }, get k() { return k; } };
})();
