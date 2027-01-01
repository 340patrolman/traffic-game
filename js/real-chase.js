/* 🚨 실제처럼 근무(v0.10.205) — 「추격과 검거」: 운전은 모두 자동이고, 중요한 판단만 직접 한다. 처음에는 시범을 보고, 그다음 직접 한다.
   소유자 2026-12-26 「운전 조작은 되도록 자동운전 … 단속 사고 조치를 보여 주고 할 수 있게」 · 「순찰차 운전방법은 미국경찰의 교리가 있으면 넣어줘」.
   차례: ① 빨간불 교차로 — 정지선에서 멈추고 차로마다 확인 → ② 50~70m 떨어져 따라가기 · 무전 → 사람이 많으면 멈추기 → ③ 정체에 막힌 차 둘러싸기(앞·옆·뒤) → ④ 지원과 함께, 한 사람만 말하고, 한 명씩 보도로 → 다친 곳 확인 → 알려 주기 네 가지.
   값: T-Book 순찰차 운전 자료(차로마다 0.8초 이상 확인 · 시속 15km 안팎 · 간격 50~70m). 차 대수·신호 시간·세 순찰차의 역할은 그림. 총·부딪히는 장면·다친 모습은 없다. */
TG.ChaseDuty = function (L, ui) {
  var T3 = THREE, X = Math, HP = X.PI / 2, self = this, S = L.scene, cam = L.camera, stage = new TG.RealStage(L, 'chase'), flow = new TG.RealFlow({ seed: ui.seed || 7, max: ui.max || 84 }), RC, PP, me, pal, o3, d1, d2, folk = [], car1, car2, car3, sus, t = 0, st = 'intro', stT = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > X.PI) a -= 6.28319; while (a < -X.PI) a += 6.28319; return a; }
  function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  var I = this.input = { x: 0, y: 0, gas: 0, brk: 0, yaw: 0, pit: 0 }, F0 = {}, k0; for (k0 in flow.feed) F0[k0] = flow.feed[k0];
  self.total = 0; self.name = '추격과 검거'; self.credit = '거리와 빠르기는 순찰차 운전 자료 · 차 대수와 신호 시간은 그림';
  var STEPS = ['교차로 확인', '떨어져 따라가기', '위험하면 멈추기', '둘러싸기', '한 명씩 보도로', '알려 주기'], demo = !TG.save.get('real_chase_seen', 0), err = {}, hearts = 3, target = null, ask = null, btn = null, btnT = 0, ph = 0, phT = 0, slow = 1, siren = false, gap = null;
  self.demo = function () { return demo; };

  // ───── 길: 앞바퀴와 뒷바퀴가 각각 길 위에 있다(옆으로 미끄러지지 않고, 뒤로 가지 않는다) ─────
  function way(P0, list) {
    var P = [P0], i, k, n; list.forEach(function (q) { var a = P[P.length - 1], b = [q[1], q[2]], d = X.hypot(b[0] - a[0], b[1] - a[1]); n = X.max(6, X.round(d / 0.4));
      if (q[0] === 'L') for (k = 1; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
      else { var c = P[P.length - 2] || [a[0] - 1, a[1]], hx = a[0] - c[0], hz = a[1] - c[1], l = X.hypot(hx, hz) || 1, A = d * 0.42; hx /= l; hz /= l; for (k = 1; k <= n; k++) { var v = k / n, w = 1 - v, b0 = w * w * w, b1 = 3 * w * w * v, b2 = 3 * w * v * v, b3 = v * v * v; P.push([b0 * a[0] + b1 * (a[0] + hx * A) + b2 * (b[0] - q[3] * A) + b3 * b[0], b0 * a[1] + b1 * (a[1] + hz * A) + b2 * (b[1] - q[4] * A) + b3 * b[1]]); } } });
    var D = [0]; for (i = 1; i < P.length; i++) D.push(D[i - 1] + X.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P: P, D: D, len: D[D.length - 1] };
  }
  function at(w, s) { var D = w.D, P = w.P, n = P.length, a = 0, b = n - 1, m; if (s <= 0) b = 1; else if (s >= w.len) a = n - 2; else while (b - a > 1) { m = (a + b) >> 1; if (D[m] <= s) a = m; else b = m; } b = a + 1; var f = (s - D[a]) / ((D[b] - D[a]) || 1); return [P[a][0] + (P[b][0] - P[a][0]) * f, P[a][1] + (P[b][1] - P[a][1]) * f]; }
  function sit(q, s) { if (s !== undefined) q.s = s; var f = q.axF || q.wb / 2, r = q.axR || -q.wb / 2, a = at(q.way, q.s + f), b = at(q.way, q.s + r), dx = a[0] - b[0], dz = a[1] - b[1], l = X.hypot(dx, dz) || 1; q.h = X.atan2(dx, dz); q.x = a[0] - dx / l * f; q.z = a[1] - dz / l * f; var e = at(q.way, q.s + f + 0.8), g = at(q.way, q.s + f - 0.4); q.steer = cl(wrap(X.atan2(e[0] - g[0], e[1] - g[1]) - q.h), -0.55, 0.55); }
  function run(q, tv, dt, up, dn) { var a = cl((tv - q.v) * 2.4, -(dn || 3), up || 1.6); if (q.v + a * dt < 0) a = -q.v / dt; q.v = X.max(0, q.v + a * dt); if (tv <= 0.01 && q.v < 0.06) q.v = 0; q.s += q.v * dt; q.spin += q.v * dt; q.brake = a < -0.5 || q.v < 0.05; q.pitch += (cl(-a * 0.0052, -0.022, 0.03) * (q.v > 0.05 ? 1 : 0) - q.pitch) * X.min(1, dt * 5); sit(q); }
  function until(q, s1, vmax, acc) { return X.min(vmax, X.sqrt(2 * (acc || 1.8) * X.max(0, s1 - q.s))); }   // s1 에서 부드럽게 선다
  function put(q, w, s, v) { q.way = w; q.v = v || 0; q.brake = false; q.pitch = q.roll = 0; q.ind = 0; q.y = 0; sit(q, s); }
  function gone(q) { q.way = null; q.x = -900; q.z = -900; q.v = 0; }

  // ───── 차 흐름: 장면마다 같은 모습에서 시작한다 ─────
  var SNAP = {};
  function shot() { return flow.cars.map(function (c) { return [c.k, c.type, c.s, c.v, c.hue]; }); }
  function warm() {
    var ST0 = TG.RealSite.start, C = flow.cycle, want, q; flow.load(ST0.cars, ST0.clock); [['a', 54], ['b', 6 + C]].forEach(function (e) { want = X.ceil(flow.clock / C) * C + e[1] % C; for (q = 0; flow.clock < want && q < 1800; q++) flow.step(1 / 15); SNAP[e[0]] = shot(); });
  }
  function drop(f) { flow.cars.slice().forEach(function (c) { if (!c.w.ramp && f(c)) flow.remove(c); }); }
  function feeds(off) { for (var k in F0) flow.feed[k] = off.test(k) ? 1e9 : F0[k]; }
  function obst() {
    var O = []; [car1, car2, car3, sus].forEach(function (q) { if (q.way) [-1.6, 0, 1.6].forEach(function (a) { O.push({ x: q.x + X.sin(q.h) * a, z: q.z + X.cos(q.h) * a, r: 0.95, v: q.v }); }); }); claim.forEach(function (c) { if (c) O.push(c); });
    [me, pal, o3, d1, d2].concat(folk).forEach(function (p) { if (p.g.visible && p.y < 0.1) O.push({ x: p.x, z: p.z, r: 0.35, person: true, v: 0 }); }); flow.obstacles = O;
  }

  // ───── 묻고 고르기 · 단추 ─────
  function question(q, opts, fn, o) { target = null; ask = { q: q, opts: opts, fn: fn, t: 0, multi: o && o.multi, got: {}, g: (o && o.g) || 'c' }; slow = o && o.slow ? 0.10 : 1; button(''); ui.hint(''); ui.ask(q, opts, pick, ask.multi); }
  function oops(g, why) { err[g] = (err[g] || 0) + 1; hearts = X.max(0, hearts - 1); ui.flash(); ui.toast(why); ui.hearts(hearts); ui.sound('cone'); }
  function pick(i) {
    if (!ask || ask.done) return; var o = ask.opts[i]; if (!o) return; if (ask.multi) { if (ask.got[i]) return; ask.got[i] = 1; ui.askMark(i, o.ok); if (!o.ok) { oops(ask.g, o.why); return; } ui.sound('step'); var left = ask.opts.some(function (q, k) { return q.ok && !ask.got[k]; }); if (left) return; }
    else { ui.askMark(i, o.ok); if (!o.ok) oops(ask.g, o.why); else if (o.say) ui.toast(o.say); }
    var a = ask; a.done = true; setT(ui.instant ? 0 : 520, function () { ui.ask(null); ask = null; slow = 1; a.fn(i, o.ok); });
  }
  var timers = []; function setT(ms, fn) { timers.push({ t: ms / 1000, fn: fn }); }
  function button(s, fn, wait) { if (btn && s && btn.s === s) { btn.fn = fn; return; } btn = s ? { s: s, fn: fn, wait: wait } : null; btnT = 0; ui.action(s || ''); }
  this.act = function () { if (!btn || ask) return; var f = btn.fn; f(); };
  this.hand = function () { }; this.pick = pick;
  function auto(dt) {   // 시범: 눌러야 할 것을 대신 누른다(무엇을 누르는지 먼저 보여 준다)
    if (ask && !ask.done) { ask.t += dt; var i, n = ask.next || 0; if (demo && ask.t > 2.0 + n * 0.75) { for (i = 0; i < ask.opts.length; i++) if (ask.opts[i].ok && !ask.got[i]) { ask.next = n + 1; if (!ask.multi) ask.opts[i].say = ask.opts[i].say || ''; pick(i); break; } } }
    else if (btn && demo) { btnT += dt; if (btnT > (btn.wait || 1.1)) { btnT = -9; self.act(); } }
  }
  function go(n) { ph = n; phT = 0; }
  function stepUI(i) { ui.steps(STEPS, i, demo); }

  // ═════ ① 빨간불 교차로 ═════
  var LX = [-17.85, -14.55, -11.25, 1.65, 4.95, 8.25, 11.55], MY = 14.85, WA = way([-190, MY], [['L', 190, MY]]), claim = [], ln = 0, look = 0;
  function sceneA() {
    st = 'cross'; stT = 0; go(0); stepUI(0); feeds(/^(W|Nl|Sr|E)/); ['N2', 'N3', 'N4', 'S0', 'S1', 'S2', 'S3'].forEach(function (k) { flow.feed[k] = F0[k] * 1.5; }); flow.load(SNAP.a, 54); drop(function (c) { return c.w.arm === 'W' && c.z > 12.6 || (c.x > 14 && c.z > 9 && c.z < 18) || (c.w.arm === 'W' && c.s > c.w.stop - 3) || c.w.arm === 'E' && X.abs(c.x) < 24; });
    folk.forEach(function (p) { p.show(false); }); [me, pal, o3, d1, d2].forEach(function (p) { p.show(false); }); gone(car2); gone(car3); gone(sus); claim = LX.map(function () { return null; }); ln = 0; look = 0; put(car1, WA, 190 - 118, 13.5); car1.bar_on = true; siren = true; camK = 0; CP.set(-128, 3, MY); ui.mode('chase'); ui.hearts(hearts); ui.gap(null); ui.toast(demo ? '먼저 시범을 보세요. 운전은 자동이에요' : '이제 직접 해 보세요. 운전은 자동이에요');
  }
  function busy(i) {   // 이 차로로 달려오는 차가 있나(멈출 수 있는 거리면 비켜 준다)
    var N = i < 3, x = LX[i], hit = null; flow.cars.forEach(function (c) { if (c.w.ramp || X.abs(c.x - x) > 1.7 || (N ? c.fz < 0.5 : c.fz > -0.5)) return; var d = N ? (MY - 1.6) - (c.z + c.len / 2) : (c.z - c.len / 2) - (MY + 1.6); if (d < -(c.len + 3.6) || (d >= 0 && c.v < 0.25)) return;   // 내 길 앞에 서서 비켜 준 차는 보낸다(서로 기다리다 멈추지 않게)
      if (d < 0 || d < c.v * c.v / 4.4 + c.v * 1.4 + 3) if (!hit || c.v > hit.v) hit = c; }); return hit;
  }
  function cross(dt) {
    drop(function (c) { return c.w.arm === 'W' && c.s < 40; }); var q = car1, half = q.len / 2, stop = 190 - 28.9 - half, i; if (flow.clock % flow.cycle > 77) flow.clock -= dt * 1.0001;   // 옆 방향 초록이 이어진다
    if (ph === 0) { run(q, X.min(13.5, until(q, stop, 13.5, 1.7)), dt); ui.hint('빨간불이에요. 사이렌을 켜고 다가가요'); if (q.s > stop - 34) { go(1); question('앞은 빨간불이에요. 사이렌을 켰어요', [{ t: '정지선에서 멈추고 본다', ok: true, say: '맞아요. 멈춰서 봐야 다른 차가 보여요' }, { t: '그대로 지나간다', why: '사이렌이 비켜 준다는 약속은 아니에요. 멈춰서 봐요' }], function () { go(2); }, { slow: 1, g: 'a' }); } return; }
    if (ph === 1) { run(q, until(q, stop, 13.5, 1.7), dt); return; }
    if (ph === 2) { run(q, until(q, stop, 13.5, 1.7), dt); ui.hint('정지선에서 완전히 멈춰요'); if (q.v === 0 && phT > 0.8) { go(3); ui.toast('차로마다 하나씩 보고 지나가요'); } return; }
    // 차로마다: 멈춰 보고(0.8초) → 비었으면 그 차로만 지난다
    if (look > 0) { look -= dt; if (look <= 0 && busy(ln)) look = 0.12; if (look <= 0) { claim[ln] = { x: LX[ln], z: MY + (ln < 3 ? -2.9 : 2.9), r: 1.25, v: 0 }; ln++; } }
    var to = ln < LX.length ? 190 + LX[ln] - 2.4 - half : 190 + 60; if (ln === 0) to = stop; run(q, until(q, to, 4.4, 1.5), dt, 1.3); for (i = 0; i < LX.length; i++) if (claim[i] && q.x - half > LX[i] + 1.9) claim[i] = null;
    if (ln < LX.length) {
      var b = busy(ln), near = to - q.s < 1.6; target = { x: LX[ln], y: 1.2, z: MY }; if (look > 0) { ui.hint((ln + 1) + '번째 차로를 보고 있어요'); button(''); } else if (near) { ui.hint(b ? (b.v > 1 ? '차가 와요. 지나가면 눌러요' : '차가 앞에 있어요. 조금 기다려요') : (ln + 1) + '번째 차로가 비었어요'); button((ln + 1) + '번째 차로 확인', lane, 0.35); if (demo && b) btnT = 0; } else { button(''); ui.hint('확인한 차로만 천천히 지나가요'); }
    } else { target = null; button(''); ui.hint('다 확인했어요. 이제 따라가요'); if (q.x > 24) { st = 'wait'; ui.fade(sceneB); } }
  }
  function lane() { var b = busy(ln); if (look > 0) return; if (b) { if (stT - (self.lt || -9) > 1.2) { self.lt = stT; oops('a', '아직 차가 오고 있어요. 지나간 다음에 가요'); } btnT = 0; return; } look = 0.8; button(''); }

  // ═════ ② 떨어져 따라가기 → 위험하면 멈추기 ═════
  var WB = way([14.85, 336], [['L', 14.85, -60]]), WP = null, G0 = 61;
  function sceneB() {
    st = 'follow'; stT = 0; go(0); stepUI(1); feeds(/^(S|N|E)/); flow.load(SNAP.b, flow.cycle * 9 + 3); drop(function (c) { return c.w.arm === 'S' && (c.x > 7 || c.type === 'bus' || c.type === 'gbus' || X.abs(c.z) < 30) || (c.x > 9 && c.x < 17 && c.z > 14) || c.w.arm === 'N' && c.z > -26; }); claim = [];
    put(car1, WB, 5, 15); put(sus, WB, 5 + G0, 15); car1.bar_on = true; siren = true; folk.forEach(function (p, i) { p.show(true); p.x = 18.6 + i * 0.9 - (i === 1 ? 0.35 : 0); p.z = 23.2 + (i % 2) * 1.5; p.h = -HP; p.v = 0; p.y = 0.15; p.set('idle'); p.scare = 0; }); camK = 0; CP.set(14.85, 3, 345); ui.gap(G0); ui.toast('도난 신고된 차예요. 50~70m 떨어져서 따라가요');
  }
  function follow(dt) {
    var q = car1, s = sus, g = s.s - q.s, C = flow.cycle; if (flow.clock % C > 14) flow.clock -= dt * 1.0001; gap = g - 4.6; ui.gap(ph < 6 ? gap : null); target = ph < 6 ? { x: s.x, y: 1.6, z: s.z } : null;
    var sv = 15, qv = cl(15 + (g - G0) * 0.35, 4, 17.5), sStop = 336 - 30.2 - s.len / 2;
    if (ph === 0) { ui.hint('차 번호와 가는 방향부터 무전해요'); if (phT > 1.0) button('무전하기', function () { button(''); go(1); ui.sound('radio'); ui.toast('“빨간 승용차, 서초역에서 병원 사거리 쪽입니다”'); }); if (phT > 6) phT = 6; }
    else if (ph === 1) { ui.hint('무전했어요. 혼자 붙잡으려 하지 않아요'); if (phT > 1.6) go(2); }
    else if (ph === 2) { sv = s.v > 9.3 && phT < 1.6 ? 8 : 10.5; qv = 14.6; ui.hint('앞차가 속도를 줄였어요. 너무 가까워져요'); if (gap < 47) button('간격 벌리기', function () { button(''); go(3); ui.toast('좋아요. 속도를 늦춰 다시 벌려요'); }, 0.7); if (gap < 26) { oops('b', '너무 가까워요. 앞차가 서면 부딪혀요'); button(''); go(3); } }
    else if (ph === 3) { sv = 14; qv = cl(12 + (g - G0) * 0.4, 7, 15); ui.hint(gap < 50 ? '50~70m를 다시 맞춰요' : '이 거리면 갑자기 서도 부딪히지 않아요'); }
    // 횡단보도에 사람이 있다 → 묻는다
    if (ph < 4 && s.s > 336 - 128) { go(4); stepUI(2); question('횡단보도에 사람이 많아요. 도난차가 그쪽으로 가요', [{ t: '추격을 멈춘다', ok: true, say: '맞아요. 사람이 먼저예요' }, { t: '계속 따라간다', why: '사람이 다칠 뻔했어요. 이제 멈춰요' }], function (i, ok) { if (!ok) folk.forEach(function (p) { p.scare = 1.6; }); go(5); }, { slow: 1, g: 'b' }); }
    if (ph === 4) { sv = 13; qv = 13; }
    if (ph >= 5) {   // 경광등과 사이렌을 끄고 늦춰 오른쪽 끝에 선다. 쫓지 않으니 앞차도 늦춘다
      if (ph === 5) { siren = false; car1.bar_on = false; ui.hint('사이렌과 경광등을 끄고 오른쪽 끝에 서요'); WP = way([14.85, q.z + 6], [['L', 14.85, q.z - 16], ['C', 15.72, q.z - 40, 0, -1], ['L', 15.72, q.z - 90]]); q.way = WP; sit(q, 6); q.end = 6 + X.max(40, q.v * q.v / 3.6 + 8); go(6); } sv = until(s, sStop, 11, 1.5); qv = until(q, q.end, 15, 2.0);
      if (ph === 6 && q.v === 0) { ui.hint('마지막으로 본 자리와 방향을 알려요'); button('위치 알리기', function () { button(''); go(7); ui.sound('radio'); ui.toast('“병원 사거리에서 삼호가든 쪽입니다. 추격은 멈췄습니다”'); }); }
      if (ph === 7) { ui.hint('쫓지 않으니 도난차도 속도를 늦췄어요'); if (phT > 3.6) { st = 'wait'; ui.fade(sceneC); } }
    }
    run(s, sv, dt, 1.8, 2.6); run(q, qv, dt, 1.4, ph >= 5 ? 2.6 : 2.2);
    walkers(dt);
  }
  function walkers(dt) { var near = sus.z < 172, W = flow.walkers; W.length = 0; folk.forEach(function (p, i) { p.scare = X.max(0, p.scare - dt); if (!near || p.scare > 0) { p.v = X.max(0, p.v - 6 * dt); p.set(p.scare > 0 ? 'worry' : 'idle'); } else { p.set('idle'); p.v += (1.12 + (i % 3) * 0.05 - p.v) * X.min(1, dt * 3); } p.x -= p.v * dt; p.h = -HP; p.y = X.abs(p.x + 1.6) > 18.55 ? 0.15 : 0; if (p.x < -22.4) { p.v = 0; p.x = -22.4 - 0.001; } if (p.y < 0.1) W.push({ x: p.x, z: p.z, vx: -p.v, vz: 0, r: 0.35, person: true }); }); }

  // ═════ ③ 정체에 막힌 차 둘러싸기 ═════
  var SX = 54, WS = way([20, 14.85], [['L', 120, 14.85]]), W2 = way([-10, 11.3], [['L', 48.5, 11.2], ['C', 60.4, 13.5, X.cos(0.58), X.sin(0.58)], ['L', 62.4, 13.5 + 2 * X.tan(0.58)]]), W3 = way([-30, 11.3], [['L', 120, 11.1]]), WM = way([-20, 14.85], [['L', 120, 14.85]]);
  function sceneC() {
    st = 'box'; stT = 0; go(0); stepUI(3); feeds(/./); flow.load([], 40); flow.jam = 1; flow.walkers.length = 0; claim = []; folk.forEach(function (p) { p.show(false); }); ui.gap(null);
    [['W4', 66.8], ['W3', 65], ['W4', 73.4], ['W3', 71.2], ['W4', 80], ['W3', 77.6], ['W4', 86.8], ['W3', 84], ['W4', 94], ['W3', 90.6], ['W4', 101], ['W3', 97.4], ['W4', 108], ['W3', 104.2]].forEach(function (e, i) { var c = flow.add(e[0], e[1] + 182, 0, ['suv', 'sedan', 'hatch', 'taxi', 'sedan', 'suv', 'van'][i % 7]); c.v = 0; });
    ['S1', 'S2', 'N3', 'N4'].forEach(function (k, i) { [0, 7.2, 14].forEach(function (d) { flow.add(k, flow.ways[k].stop - 3.4 - d - i * 0.4, 0); }); });
    put(sus, WS, SX - 20, 0); put(car1, WM, 28 + 20, 5); put(car2, W2, 12, 5); put(car3, W3, 14, 4.6); car1.bar_on = car2.bar_on = car3.bar_on = true; siren = false; camK = 0; CP.set(24, 6.6, 3.6); CL.set(46, 0.8, 14); ui.toast('2호차가 찾았어요. 도난차가 밀린 차에 막혀 섰어요');
  }
  function endS(w, x) { var i, P = w.P; for (i = 0; i < P.length; i++) if (P[i][0] >= x) return w.D[i]; return w.len; }
  function box(dt) {
    run(car1, until(car1, endS(WM, ph >= 4 ? SX - 7.6 : SX - 15.5), 5, 1.2), dt, 1.2); run(car2, until(car2, endS(W2, ph >= 2 ? 60.4 : 32), 6, 1.5), dt, 1.4); run(car3, until(car3, endS(W3, ph >= 3 ? SX - 0.6 : 21), 5.5, 1.4), dt, 1.3); sus.v = 0; sus.brake = true; if (phT > 0.4) car2.ind = ph === 2 && car2.v > 0.3 ? 1 : 0;
    if (ph === 0) { target = { x: sus.x, y: 1.6, z: sus.z }; ui.hint('뒤에서 떨어져 서고, 같이 움직일 차를 기다려요'); if (stT > 2.4 && car1.v < 0.2) { go(1); question('다시 달아나지 못하게 어디부터 막을까요?', [{ t: '앞', ok: true, say: '앞을 비스듬히 막고, 옆, 뒤 차례예요' }, { t: '옆', why: '옆부터 막으면 앞으로 달아나요. 앞부터 막아요' }, { t: '뒤', why: '뒤부터 막으면 앞으로 달아나요. 앞부터 막아요' }], function () { go(2); }, { g: 'c' }); } }
    else if (ph === 2) { ui.hint('2호차가 앞을 비스듬히 막아요. 닿지 않아요'); target = { x: car2.x, y: 1.9, z: car2.z }; if (car2.v === 0 && phT > 2) go(3); }
    else if (ph === 3) { ui.hint('3호차가 옆에 서요. 문이 열릴 만큼 띄워요'); target = { x: car3.x, y: 1.9, z: car3.z }; if (car3.v === 0 && phT > 2) go(4); }
    else if (ph === 4) { ui.hint('나는 뒤를 막아요'); target = null; if (car1.v === 0 && phT > 1.6) { go(5); ui.toast('닿지 않고 앞, 옆, 뒤를 막았어요'); } }
    else if (ph === 5 && phT > 1.6) { st = 'wait'; ui.fade(sceneD); }
  }

  // ═════ ④ 한 명씩 보도로 → 알려 주기 ═════
  var WK = { y: 0.15 }, POS = { me: [48.2, 18.1], pal: [60.6, 18.5], o3: [51.4, 9.3] };
  function sceneD() {
    st = 'arrest'; stT = 0; go(0); stepUI(4); target = null; [car1, car2, car3].forEach(function (q) { q.hazard = true; q.brake = false; q.ind = 0; q.v = 0; }); sit(car1, endS(WM, SX - 7.6)); sit(car2, endS(W2, 60.4)); sit(car3, endS(W3, SX - 0.6));
    [[me, POS.me, HP], [pal, POS.pal, -HP - 0.3], [o3, POS.o3, 0.5]].forEach(function (e) { var p = e[0]; p.show(true); p.x = e[1][0]; p.z = e[1][1]; p.h = X.atan2(SX - p.x, 14.85 - p.z); p.v = 0; p.crouch = 0; p.set('idle'); lift(p); }); d1.show(false); d2.show(false); d1.go = d2.go = null; camK = 0; CP.set(45.2, 3.9, 24.6); CL.set(53.5, 1, 15.6); ui.toast('경찰관은 모두 순찰차 뒤와 보도에 서요');
  }
  function lift(p) { p.y = p.z > 17.05 ? 0.15 : 0; }
  function walkTo(p, x, z, sp, dt) { var dx = x - p.x, dz = z - p.z, d = X.hypot(dx, dz); if (d < 0.1) { p.v = X.max(0, p.v - 5 * dt); if (p.v < 0.05) p.v = 0; return true; } var h = X.atan2(dx, dz); p.h += cl(wrap(h - p.h), -5 * dt, 5 * dt); var tv = X.min(sp, d * 2.4 + 0.15) * X.max(0.15, X.cos(wrap(h - p.h))); p.v += (tv - p.v) * X.min(1, dt * 5); var m = X.min(p.v * dt, d); p.x += X.sin(p.h) * m; p.z += X.cos(p.h) * m; lift(p); return false; }
  function turn(p, h, dt) { p.h += cl(wrap(h - p.h), -4 * dt, 4 * dt); }
  function face(p, q, dt) { turn(p, X.atan2(q.x - p.x, q.z - p.z), dt); }
  function trail(p, list, sp, h, dt) { if (!p.go) p.go = 0; if (p.go >= list.length) { p.v = X.max(0, p.v - 5 * dt); turn(p, h, dt); return true; } var c = list[p.go]; if (walkTo(p, c[0], c[1], sp, dt)) p.go++; return false; }
  var T1 = [[51.2, 12.95], [50.05, 13.6], [50.05, 16.4], [51.6, 19.2]], T2 = [[54.0, 17.5], [53.8, 19.8]];
  function out(p, x, z, h) { p.show(true); p.x = x; p.z = z; p.h = h; p.v = 0; p.go = 0; p.set('up'); lift(p); ui.sound('cone'); }
  function arrest(dt) {
    var a, b; [me, pal, o3].forEach(function (p) { if (p !== me || ph < 9) face(p, ph < 5 ? sus : ph < 7 ? d1 : d2, dt); });
    if (ph === 0 && phT > 1.4) { go(1); question('차가 섰어요. 이제 어떻게 할까요?', [{ t: '혼자 바로 다가간다', why: '혼자 다가가면 위험해요. 지원과 함께해요' }, { t: '지원과 함께 준비한다', ok: true, say: '맞아요. 셋이 자리를 잡고 시작해요' }], function () { go(2); }, { g: 'd' }); }
    else if (ph === 2) { me.set('idle'); pal.set('stop'); if (phT > 1.0) { go(3); question('누가 말할까요?', [{ t: '한 사람만 말한다', ok: true, say: '맞아요. 여럿이 말하면 헷갈려요' }, { t: '모두 함께 말한다', why: '여럿이 말하면 헷갈려요. 한 사람만 말해요' }], function () { go(4); }, { g: 'd' }); } }
    else if (ph === 4) { me.set('talk'); ui.hint('시동을 끄고 손을 보여 주세요'); if (phT > 1.4 && !ask) question('두 사람이 타고 있어요. 어떻게 내리게 할까요?', [{ t: '한꺼번에 내리게 한다', why: '한꺼번에 내리면 손을 다 볼 수 없어요. 한 명씩이에요' }, { t: '한 명씩 내리게 한다', ok: true, say: '맞아요. 한 명씩, 손이 보이게요' }], function () { go(5); out(d1, 53.7, 13.05, -HP); }, { g: 'd' }); }
    else if (ph === 5) { ui.hint('운전자부터 천천히 보도로 와요'); me.set('point'); a = trail(d1, T1, 1.05, -0.3, dt); target = null; if (a && phT > 1) { button('옆 사람도 내리게 하기', function () { button(''); go(6); out(d2, 54.5, 16.35, 0); }, 0.8); } }
    else if (ph === 6) { ui.hint('이번에는 옆 사람이에요'); me.set('point'); trail(d1, T1, 1, -0.3, dt); b = trail(d2, T2, 1.0, 0.2, dt); if (b && phT > 1) { button('다친 곳 있는지 묻기', function () { button(''); go(7); me.go = 0; }, 0.8); } }
    else if (ph === 7) { me.set('talk'); d1.set('idle'); d2.set('idle'); ui.hint('다친 곳이 있으면 119부터 불러요'); turn(d1, X.atan2(me.x - d1.x, me.z - d1.z), dt); turn(d2, X.atan2(me.x - d2.x, me.z - d2.z), dt); if (walkTo(me, 49.9, 20.1, 1.0, dt)) face(me, d1, dt); if (phT > 2.8) { ui.toast('두 사람 모두 다친 곳이 없어요'); go(8); stepUI(5); } }
    else if (ph === 8) { face(me, d1, dt); if (phT > 1.3 && !ask) { go(9); question('체포할 때 알려 줄 네 가지를 고르세요', [{ t: '무슨 일로 의심받는지', ok: true }, { t: '벌금이 얼마인지', why: '벌금은 여기서 정하는 게 아니에요' }, { t: '왜 체포하는지', ok: true }, { t: '변호인을 부를 수 있다는 것', ok: true }, { t: '보험료가 오르는지', why: '그건 알려 줄 네 가지가 아니에요' }, { t: '말하고 싶은 것을 말할 기회', ok: true }], function () { go(10); ui.toast('네 가지를 모두 알려 줬어요'); }, { multi: true, g: 'e' }); } }
    else if (ph === 9) { me.set('talk'); face(me, d1, dt); }
    else if (ph === 10 && phT > 1.6) self.finish();
    if (ph >= 5) d1.look = d2.look = 0;
  }
  this.finish = function () {
    st = 'end'; stT = 0; siren = false; target = null; me.set('idle'); ui.hint(''); ui.action(''); ui.mode('none'); ui.steps(null); if (demo) { TG.save.set('real_chase_seen', 1); self.result = { demo: true }; ui.end({ list: STEPS.map(function (s) { return [s, true]; }), title: '시범 끝', msg: '이번에는 직접 해 볼 차례예요. 운전은 자동이고, 판단만 하면 돼요.', again: '직접 하기' }, 600); demo = false; return; }
    var R = [['교차로에서 멈추고 차로마다 확인', !err.a], ['50~70m 떨어지고, 위험하면 멈추기', !err.b], ['앞, 옆, 뒤로 둘러싸기', !err.c], ['한 사람만 말하고 한 명씩 보도로', !err.d], ['알려 줄 네 가지', !err.e]], ok = R.filter(function (r) { return r[1]; }).length, star = ok >= 5 ? 3 : ok >= 3 ? 2 : 1;
    self.result = { star: star, ok: ok, err: err }; if (star > TG.save.get('real_best_chase', 0)) TG.save.set('real_best_chase', star); ui.end({ list: R, star: star, title: '근무 끝', msg: ok === 5 ? '아무도 다치지 않고 끝났어요. 아주 잘했어요.' : '붉은 줄만 다시 해 보면 별 셋이에요.', again: '다시 하기', note: '간격과 빠르기는 순찰차 운전 자료의 값이에요. 차로 밀거나 들이받아 세우는 방법은 평소에 쓰지 않는 마지막 수단이라 넣지 않았어요.' }, 900);
  };

  // ───── 여는 차례 ─────
  this.open = function () {
    return [function () { L.bake(150, 0, 0); }, function () { RC = new TG.RealCars(L, 116); self.RC = RC; car1 = RC.patrol('ioniq'); car2 = RC.patrol('sonata'); car3 = RC.patrol('ioniq'); sus = { type: 'sedan', hue: 0.1, w: { ramp: false }, len: 4.65, wid: 1.82, wb: 2.88, spin: 0, steer: 0, pitch: 0, roll: 0, y: 0, v: 0, ind: 0, brake: false, fx: 1, fz: 0, _col: new T3.Color(0xb3221c).convertSRGBToLinear() }; },
      function () { PP = new TG.RealPeople(L); self.PP = PP; me = PP.make('officer', { model: 'officer' }); pal = PP.make('officer', { model: 'officerf' }); o3 = PP.make('officer', { model: 'officer_tall' }); d1 = PP.make('civilian', { shirt: 0x3c4a5c, pants: 0x23262c, ph: 0.2 }); d2 = PP.make('civilian', { shirt: 0x9a6a3a, pants: 0x3a4a63, ph: 0.6 });
        [['civilian', { shirt: 0xe0a13a, pants: 0x3a4a63, female: true, ph: 0.1 }], ['kid', { ph: 0.4 }], ['civilian', { shirt: 0x5f7f6a, pants: 0x2b3140, ph: 0.7 }], ['kid', { female: true, ph: 0.9 }], ['civilian', { shirt: 0xc9545a, pants: 0x23262c, female: true, ph: 0.35 }]].forEach(function (e) { folk.push(PP.make(e[0], e[1])); }); }, warm, function () { self.reset(); }];
  };
  this.reset = function () {
    timers.length = 0; ask = null; ui.ask && ui.ask(null); button(''); err = {}; hearts = 3; slow = 1; self.top = self.fast = false; self.result = null; target = null; siren = false; I.yaw = I.pit = 0; flow.jam = 0.78; claim = []; st = 'intro'; stT = 0; t = 0; ui.steps && ui.steps(null); ui.gap && ui.gap(null);
    [car1, car2, car3].forEach(function (q) { gone(q); q.hazard = false; q.ind = 0; q.bar_on = true; }); gone(sus); [me, pal, o3, d1, d2].concat(folk).forEach(function (p) { p.show(false); p.v = 0; p.crouch = 0; p.y = 0; p.go = null; p.set('idle'); if (p.R.parts.baton) p.R.parts.baton.visible = false; }); feeds(/^(W4|W3|Wr|W4b|W3b|Sr)/); flow.load(SNAP.a, 54); drop(function (c) { return c.w.arm === 'W' && c.z > 12.6; }); put(car1, WA, 190 - 96, 0); ui.say(''); ui.mode('none');
  };
  this.start = function () { sceneA(); }; this.skip = function () { if (st === 'intro') self.start(); };
  this.showDemo = function (v) { demo = !!v; };

  // ───── 카메라 ─────
  var CP = new T3.Vector3(-150, 30, 60), CL = new T3.Vector3(), camK = 0, P = new T3.Vector3(), Q = new T3.Vector3();
  function lerp3(o, v, k) { o.x += (v.x - o.x) * k; o.y += (v.y - o.y) * k; o.z += (v.z - o.z) * k; }
  function camera(dt) {
    var por = cam.aspect < 0.8, fov, k = 1 - X.exp(-dt * (2 + 10 * camK)), q = car1, y; if (camK < 0.01) k = 1; camK = X.min(1, camK + dt * 0.8);
    if (st === 'intro') { var u = sm(stT / 9.4); P.set(-120 + 52 * u, 13 - 10.2 * u, 27 - 6.5 * u); Q.set(-60 + 40 * u, 0.8, 15); CP.copy(P); CL.copy(Q); fov = por ? 66 : 46; }
    else if (self.top) { var f = st === 'arrest' || st === 'box' ? [SX - 1, 14.6] : [q.x, q.z]; y = q.h; if (st === 'arrest' || st === 'box') y = HP; P.set(f[0] - X.sin(y) * 20, 34, f[1] - X.cos(y) * 20); Q.set(f[0] + X.sin(y) * 10, 0, f[1] + X.cos(y) * 10); lerp3(CP, P, k * 0.6); lerp3(CL, Q, k * 0.6); fov = por ? 62 : 48; }
    else if (st === 'cross' || (st === 'wait' && !sus.way)) { y = q.h + I.yaw; var D = por ? 9.4 : 7.6, up = ph >= 3 ? 1.5 : 0; P.set(q.x - X.sin(y) * D, 2.7 + up + I.pit * 3, q.z - X.cos(y) * D); Q.set(q.x + X.sin(y) * (up ? 5 : 8), 1.0, q.z + X.cos(y) * (up ? 5 : 8)); lerp3(CP, P, k); lerp3(CL, Q, k); fov = (por ? 70 : 56) + (up ? 4 : 0); }
    else if (st === 'follow' && (ph === 4 || ph === 7)) { if (!self.cw) { self.cw = true; CP.set(-1.5, 2.2, 15.6); CL.set(9, 1.1, 27); } P.set(por ? -2.6 : -1.2, por ? 2.5 : 2.1, por ? 13.6 : 15.2); Q.set(por ? 11.4 : 11.5, por ? 1.2 : 1.0, 34); lerp3(CP, P, k * 0.2); lerp3(CL, Q, k * 0.2); fov = por ? 58 : 44; camK = 1; }   // 건너는 사람들 쪽에서 본다
    else if (st === 'follow' || (st === 'wait' && !car2.way)) { y = q.h + I.yaw; var D2 = por ? 10.5 : 10; if (self.cw) { self.cw = false; k = 1; } P.set(q.x - X.sin(y) * D2 + 1.7 * X.cos(y), 3.0 + I.pit * 3, q.z - X.cos(y) * D2 - 1.7 * X.sin(y)); Q.set(q.x + X.sin(y) * 30, 1.0, q.z + X.cos(y) * 30); lerp3(CP, P, k); lerp3(CL, Q, k); fov = (por ? 52 : 36) + q.v * 0.25; }
    else if (st === 'box' || (st === 'wait' && !me.g.visible)) { P.set(por ? 46.5 : 42.5, por ? 9.6 : 6.6, por ? -0.6 : 2.4); Q.set(por ? 54.4 : 54, 0.3, por ? 14.6 : 13.6); if (ph < 2) { P.x -= por ? 5 : 7; Q.x -= por ? 5 : 5; } lerp3(CP, P, k * 0.35); lerp3(CL, Q, k * 0.35); fov = por ? 66 : 50; }
    else { var z = ph >= 7 || st === 'end'; P.set(z ? (por ? 48.9 : 47.6) : (por ? 48.0 : 46.6), z ? 2.3 : (por ? 4.2 : 3.5), z ? (por ? 25.2 : 24.0) : (por ? 25.0 : 23.6)); Q.set(z ? 52.4 : 53.8, z ? 1.0 : 0.9, z ? 18.2 : 15.4); lerp3(CP, P, k * 0.3); lerp3(CL, Q, k * 0.3); fov = por ? 66 : 50; }
    if (!I.drag) { I.yaw *= X.exp(-dt * 1.2); I.pit *= X.exp(-dt * 0.8); } cam.position.copy(CP); cam.lookAt(CL); if (X.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (st === 'intro' ? 1 : X.min(1, dt * 4)); cam.updateProjectionMatrix(); }
  }
  this.camPos = CP;

  // ───── 한 장면 ─────
  this.step = function (dt) {
    t += dt; stT += dt; phT += dt; if (st === 'intro' && stT > 9.2) self.start(); auto(dt); for (var i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { var f = timers.splice(i, 1)[0].fn; f(); } }
    var d = dt * slow; if (st === 'cross') cross(d); else if (st === 'follow') follow(d); else if (st === 'box') box(d); else if (st === 'arrest' || st === 'end' && me.g.visible) { if (st === 'arrest') arrest(d); }
    obst(); flow.step(d); camera(dt); car1.sync(t); car2.sync(t + 0.21); car3.sync(t + 0.37); [me, pal, o3].forEach(function (p) { p.hid = X.hypot(p.x - cam.position.x, p.z - cam.position.z) < 1.8; }); PP.update(d, t, cam); PP.drawCones([], [], t); if (ui.sig) ui.sig(flow.sig, flow); if (ui.siren) ui.siren(siren && (st === 'cross' || st === 'follow'));
    stage.signal(flow.sig, t); stage.cull(cam); L.focus(st === 'cross' || st === 'follow' || st === 'intro' ? q1().x + X.sin(q1().h) * 14 : SX, st === 'cross' || st === 'follow' || st === 'intro' ? q1().z + X.cos(q1().h) * 14 : 15); RC.update(sus.way ? flow.cars.concat([sus]) : flow.cars, cam); self.target = target;
  };
  function q1() { return car1; }
  this.state = function () { return { st: st, t: t, ph: ph, placed: 0, carry: 0, car1: car1, car2: car2, car3: car3, sus: sus, me: me, palM: pal, o3: o3, d1: d1, d2: d2, folk: folk, hearts: hearts, target: target, ask: ask, btn: btn, ln: ln, gap: gap, err: err, demo: demo, busy: st === 'cross' && ln < 7 ? busy(ln) : null }; };
  this.flow = flow; this.stage = stage; this.setYaw = function () { };
};
