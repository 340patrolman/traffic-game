/* 🚨 긴급출동 운전 연습(v0.10.222) — 「교차로 통과」와 「신속출동」의 셈과 판정. 그림 없음(tools/drill-audit.js 가 그대로 돌린다).
   길과 차는 「실제처럼 근무」와 같은 서울성모병원사거리(js/real-flow.js). 운전은 형님이 직접(핸들·가기·멈춤·좌우 보기), 시범은 같은 입력을 대신 누른다.
   근거(미국 경찰이 공개한 교육자료 · 우리 법은 data/laws.json emergency):
     · 적색 교차로: 늦추고 멈출 준비 → 차로를 하나씩 확인 → 위협이 없다고 확신할 때만 지난다. 시속 20마일로 지난 예는 잘못, 5마일쯤으로 늦추고 서서 확인한 예는 바름. 녹색에도 조심 — LAPD 2018 조회 교육
     · 왼쪽-오른쪽-왼쪽 · 가려서 안 보이는 교차로 시속 15마일(24km) · 시야가 가리면 녹색이어도 선다 · 앞지를 때는 왼쪽, 꼭 오른쪽이면 시속 10마일(16km) 이하 · 제한속도 + 20마일까지 — LA 카운티 보안관실 EVOC
     · 알아채는 데 0.75초 + 발을 옮기는 데 0.75초 → 멈추는 거리 — 캘리포니아 POST LD19
   게임 설계값: 차로마다 0.8초 보기 · 본 것이 유효한 시간 5초 · 정지선 시속 10km(5마일에 여유) · 차 대수 · 신호 시간 · 사고 현장 · 버스 앞에서 나오는 사람. */
TG.DrillRoad = function (o) {
  o = o || {}; var P = TG.DrillPhys, X = Math, HP = X.PI / 2, self = this, cl = P.cl, wrap = P.wrap, MY = 14.85;
  var F, F0 = {}, k0, SNAP = {}; function fresh() { F = self.flow = new TG.RealFlow({ seed: o.seed || 7, max: o.max || 84 }); } fresh(); for (k0 in F.feed) F0[k0] = F.feed[k0];   // 시작할 때마다 새로 만들어 같은 장면이 되게 한다
  var me = self.me = P.make({ len: o.len || 4.64, wid: o.wid || 1.89, m: 1950, a: 1.42, b: 1.58, mu: 0.98 }), solo = self.solo = [], ped = self.ped = { on: false, x: 0, z: 0, h: 0, v: 0 };
  me.type = 'patrol'; me.spin = 0;
  var kind = 'cross', J = null, t = 0, ph = '', pt = 0, rec = null, claims = [], round = 0, br = 0;
  var S = self.s = { look: 0, lanes: [], stopD: 0, ahead: 99, kmh: 0, siren: false, next: 0 };
  function go(p) { ph = S.ph = p; pt = 0; }
  // 길을 따라 잰 거리 u(가는 쪽 +)와 옆 자리
  function U(x, z) { return J.dir === 'E' ? x : -z; } function at(u, s) { return J.dir === 'E' ? [u, s] : [s, -u]; }
  // 지나갈 차로: u 자리 · 오는 쪽(-1 왼쪽, 1 오른쪽) · 그 차로 차의 방향
  var JE = { dir: 'E', h: HP, arm: 'W', stop: -28.4, out: 22, s: MY, lanes: [[-17.85, -1, 0, 1], [-14.55, -1, 0, 1], [-11.25, -1, 0, 1], [1.65, 1, 0, -1], [4.95, 1, 0, -1], [8.25, 1, 0, -1], [11.55, 1, 0, -1]] };
  var JN = { dir: 'N', h: X.PI, arm: 'S', stop: -28.4, out: 24, s: 4.95, lanes: [[-14.85, -1, 1, 0], [-11.55, -1, 1, 0], [11.55, 1, -1, 0], [14.85, 1, -1, 0]] };
  function shot() { return F.cars.map(function (c) { return [c.k, c.type, c.s, c.v, c.hue]; }); }
  self.warm = function () {   // 장면마다 같은 모습에서 시작한다
    var A = TG.RealSite.start, C = F.cycle, want, q; F.load(A.cars, A.clock); [['ns', 54], ['w', 6 + C], ['e', 32 + C]].forEach(function (e) { want = X.ceil(F.clock / C) * C + e[1] % C; for (q = 0; F.clock < want && q < 2200; q++) F.step(1 / 15); SNAP[e[0]] = shot(); });
  };
  function drop(f) { F.cars.slice().forEach(function (c) { if (!c.w.ramp && f(c)) F.remove(c); }); }
  var ban = null; function feeds(off, mul) { ban = off; for (var k in F0) F.feed[k] = off.test(k) ? 1e9 : F0[k] * (mul || 1); }
  function spawn(type, x, z, h, v, o) { var T = { sedan: [4.65, 1.82, 2.88], suv: [4.75, 1.92, 2.95], van: [5.1, 1.98, 3.16], taxi: [4.65, 1.82, 2.88], bus: [10.9, 2.49, 5.8], hatch: [4.05, 1.74, 2.51] }[type], c = Object.assign({ type: type, len: T[0], wid: T[1], wb: T[2], hue: 0.1, w: { ramp: false }, x: x, z: z, y: 0, h: h, v: v, v0: v, a: 0, s0: J.dir === 'E' ? z : x, steer: 0, spin: 0, pitch: 0, roll: 0, ind: 0, brake: 0, fx: X.sin(h), fz: X.cos(h), solo: true }, o || {}); solo.push(c); return c; }
  function base(j) { J = j; t = 0; self.hear = 0; self.as = 0; pt = 0; br = 0; solo.length = 0; claims = []; ped.on = false; F.walkers.length = 0; F.obstacles = []; F.jam = 0.3; S.lanes = j.lanes.map(function (l) { return { u: l[0], from: l[1], fx: l[2], fz: l[3], see: 0, at: -99, st: 0, done: false }; }); S.next = 0; S.look = 0; rec = self.rec = { kind: kind, round: round, line: null, fast: 0, lanesBad: [], near: [], hit: null, close: 0, top: 0, hard: 0, right: false, t0: null, wait: 0, unseen: 0 }; }
  // ───── 시작 ─────
  self.ROUNDS = [{ light: 'red', name: '빨간불' }, { light: 'red', name: '버스에 가린 차' }, { light: 'green', name: '녹색불' }];
  self.begin = function (k, r) {
    kind = k; round = r || 0; fresh();
    if (k === 'cross') {
      base(JE); feeds(/^(W|Nl|Sr|E)/, 1); var c, i; if (round < 2) { ['N2', 'N3', 'N4', 'S0', 'S1', 'S2', 'S3'].forEach(function (q) { F.feed[q] = F0[q] * (round ? 1.1 : 1.7); }); F.load(SNAP.ns, 54); } else { feeds(/./); F.load(SNAP.w, 3); }
      drop(function (c) { return c.w.arm === 'W' || c.w.arm === 'E' && X.abs(c.x) < 26 || c.x > 14 && X.abs(c.z - MY) < 5 || round === 2 && (c.w.arm === 'N' || c.w.arm === 'S') && X.abs(c.z) < 27; });
      if (round === 1) { drop(function (c) { return c.k === 'N4' || (c.k === 'S0' && X.abs(c.z) < 24); }); ban = /^(W|Nl|Sr|E|N4)/; F.feed.N4 = 1e9; F.feed.N3 = 3.3; F.feed.N2 = F0.N2 * 2.4; F.add('N4', F.ways.N4.stop - 8, 0, 'bus'); J.hold = 4.4; J.skip = 1; J.need = 2; } else { J.hold = null; J.skip = -1; J.need = 0; }
      if (round === 2) { drop(function (c) { return c.w.arm === 'S'; }); [['S0', 'suv', 0], ['S0', 'sedan', 7], ['S1', 'bus', 0], ['S1', 'sedan', 13], ['S2', 'taxi', 0], ['S2', 'suv', 7.4]].forEach(function (q) { c = F.add(q[0], F.ways[q[0]].stop - (q[1] === 'bus' ? 6.4 : 3.3) - q[2], 0, q[1]); c.hue = (q[2] * 0.13 + 0.2) % 1; }); c = spawn('sedan', 11.55, 112, X.PI, 0, { run: 1, hue: 0.9, s0: 11.55 }); }
      P.set(me, -168, MY, HP, 12.5); S.siren = round > 0; go(S.siren ? 'near' : 'call');
    } else {
      base(JN); feeds(/^(W[^34]|W3b|W4b|N|S|E)/, 1); ban = /^(N|S)/; F.feed.E0 = F0.E0; F.feed.E1 = F0.E1; F.feed.W3 = 5.2; F.feed.W4 = 6; F.load(SNAP.w, 3); drop(function (c) { return c.w.arm !== 'E' && c.w.arm !== 'W' || c.w.arm === 'W' && !/^W[34]$/.test(c.k) || c.w.arm === 'E' && X.abs(c.x) < 27; }); J.hold = null; J.skip = -1; J.need = 0;
      ['S0', 'S2', 'S3'].forEach(function (q, i) { var c = F.add(q, F.ways[q].stop - 3.4, 0, ['sedan', 'suv', 'taxi'][i]); c.hue = i * 0.3; });
      spawn('suv', 4.95, 303, X.PI, 7, { act: 'pull', to: 11.55, hue: 0.55 }); spawn('hatch', 8.25, 284, X.PI, 7.5, { act: 'pull', to: 11.55, hue: 0.2 }); spawn('sedan', 4.95, 258, X.PI, 9, { act: 'freeze', hue: 0.7 }); spawn('bus', 14.9, 150, X.PI, 0, { act: 'park', hue: 0.3, ind: 1 });
      spawn('sedan', 15.6, -112, X.PI - 0.22, 0, { act: 'wreck', hue: 0.1, ind: 2 }); spawn('suv', 13.2, -119.5, X.PI + 0.5, 0, { act: 'wreck', hue: 0.6, ind: 2 });
      self.spot = { x: 14.85, z: -94, h: X.PI, l: 9, w: 3.3 }; ped.x = 15.3; ped.z = 141.4; ped.h = -HP; ped.v = 0; ped.st = 0; P.set(me, 4.95, 326, X.PI, 0); S.siren = false; go('call');
    }
    me.spin = 0; me.brake = false; me.hazard = false; sense();
  };
  self.siren = function () { S.siren = true; rec.siren = rec.siren === undefined ? true : rec.siren; if (ph === 'call') go('near'); };
  function front() { return U(me.x, me.z) + me.len / 2; } self.front = front;
  function all() { return F.cars.filter(function (c) { return !c.w.ramp; }).concat(solo); }
  function box(c, e) { return P.corners({ x: c.x, z: c.z, h: c.h, len: c.len, wid: c.wid }, e || 0); }
  // 그 차로로 달려와 내 길에 닿을 차(멈출 수 없는 거리면 기다린다)
  function foe(L, far) {
    var p = at(L.u, J.dir === 'E' ? me.z : me.x), hit = null; all().forEach(function (c) { if (c.fx * L.fx + c.fz * L.fz < 0.8) return; var dx = p[0] - c.x, dz = p[1] - c.z, off = X.abs(dx * L.fz - dz * L.fx), d = dx * L.fx + dz * L.fz - c.len / 2 - 1.4; if (off > 1.7 || d < -(c.len + 3.2) || (d >= -0.5 && c.v < 0.3)) return; if (d < 0 || d < c.v * c.v / (far ? 7.5 : 6.6) + c.v * 0.9 + 2.5) if (!hit || d < hit.d) hit = { c: c, d: d, v: c.v }; }); return hit;
  }
  // 운전자 눈에서 그 차로 위쪽이 보이나(큰 차에 가리면 안 보인다). 앞에 서 준 차가 있으면 그 뒤는 볼 필요가 없다
  function sight(L) {
    var e = P.world(me, 0.3, 0.38), p = at(L.u, J.dir === 'E' ? me.z : me.x), big = [], held = 40, n = 0, ok = 0, d, i; all().forEach(function (c) { if (c === me) return; var dx = p[0] - c.x, dz = p[1] - c.z, same = c.fx * L.fx + c.fz * L.fz > 0.8 && X.abs(dx * L.fz - dz * L.fx) < 1.6, al = dx * L.fx + dz * L.fz; if (same && c.v < 0.4 && al > 0) held = X.min(held, al - c.len / 2); if (/bus|van|suv/.test(c.type) && !same) big.push(box(c, -0.1)); });
    for (d = 3; d < X.min(34, held); d += 3.5) { n++; var q = [p[0] - L.fx * d, p[1] - L.fz * d], cut = false; for (i = 0; i < big.length && !cut; i++) cut = cross(e, q, big[i]); if (!cut) ok++; } return n ? ok / n : 1;
  }
  function cross(a, b, Q) { for (var i = 0; i < Q.length; i++) { var c = Q[i], d = Q[(i + 1) % Q.length], r = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (X.abs(r) < 1e-9) continue; var u = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / r, v = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / r; if (u > 0 && u < 1 && v > 0 && v < 1) return true; } return false; }
  function sense() {
    var v = P.fwd(me), i, L, f = front(); S.kmh = v * 3.6; S.stopD = v * 1.5 + v * v / 13; S.ahead = 99; S.who = null;
    all().concat(ped.on ? [{ x: ped.x, z: ped.z, h: ped.h, len: 0.5, wid: 0.5, v: 0, fx: 0, fz: 0, person: true }] : []).forEach(function (c) { var q = P.local(me, c.x, c.z), dh = wrap(c.h - me.h), ln = X.abs(X.cos(dh)) * c.len / 2 + X.abs(X.sin(dh)) * c.wid / 2, wd = X.abs(X.sin(dh)) * c.len / 2 + X.abs(X.cos(dh)) * c.wid / 2, d = q[0] - me.len / 2 - ln; if (q[0] < 0 || d > S.ahead || X.abs(q[1]) > me.wid / 2 + wd + 0.15) return; S.ahead = X.max(0, d); S.who = c; });
    for (i = 0; i < S.lanes.length; i++) { L = S.lanes[i]; if (f > L.u + 1.9) { L.done = true; continue; } L.foe = foe(L, true); }
    S.next = S.lanes.length; for (i = 0; i < S.lanes.length; i++) if (f < S.lanes[i].u - 1.1) { S.next = i; break; }
  }
  function look(dt) {
    var f = front(), i, L; for (i = 0; i < S.lanes.length; i++) { L = S.lanes[i]; if (L.done) { L.st = 4; continue; } var on = S.look === L.from && f > L.u - 34, vis = on ? sight(L) : 0; L.vis = on ? vis : L.vis; if (on && vis > 0.62) { L.see += dt; if (L.see >= 0.8) L.at = t; } else L.see = X.max(0, L.see - dt * 2);
      var ok = t - L.at < 5; L.st = on && vis <= 0.62 ? 3 : ok ? (L.foe ? 2 : 1) : on && L.see > 0 ? 5 : 0; }   // 0 안 봄 · 1 비었음 · 2 차가 옴 · 3 가림 · 4 지남 · 5 보는 중
  }
  // ───── 한 걸음 ─────  in = { x, gas, brk, look }
  self.step = function (dt, I) {
    t += dt; pt += dt; var H = 1 / 120, m = X.max(1, X.round(dt / H)), i, v = P.fwd(me), str = I.x || 0, f0 = front(), C = F.cycle, q; H = dt / m; S.look = I.look || 0;
    br = I.brk ? X.min(1, br + dt * 1.9) : 0; var lim = cl(3 * 6.2 / X.max(1, v * v) + 0.015, 0.03, 0.5), a = I.brk ? -(2.4 + 5.2 * br) : I.gas ? (v < 1 ? 1.5 : 3.1) * (1 - v / 25) : -0.45, want = X.abs(str) > 0.05 ? -(str < 0 ? -1 : 1) * X.pow(X.abs(str), 1.4) * lim : cl(-wrap(me.h - J.h) * 1.5 - me.w * 0.2, -lim, lim);
    me.ax = v <= 0.04 && a < 0 ? 0 : a; me.brake = !!I.brk || v < 0.05; for (i = 0; i < m; i++) { me.steer += cl(want - me.steer, -1.3 * H, 1.3 * H); P.step(me, H); } me.spin += v * dt; side(dt); v = P.fwd(me); me.v = v; S.g = a;
    // 신호는 연습이 끝날 때까지 그대로
    q = F.clock % C; if (kind === 'cross' && round < 2) { if (q > 77) F.clock -= dt * 1.0001; } else if (q > 12) F.clock -= dt * 1.0001;
    others(dt); obst(dt); F.step(dt); if (ban) drop(function (c) { return c.s < 6 && F.feed[c.k] > 1e8 && ban.test(c.k); }); sense(); look(dt); judge(dt, f0); if (self.onStep) self.onStep(dt);
  };
  function side(dt) {   // 연석과 중앙선 쪽으로 나가지 않게 밀어 준다
    var s = J.dir === 'E' ? me.z : me.x, u = U(me.x, me.z), lo = J.dir === 'E' ? 12.6 : 1.25, hi = J.dir === 'E' ? (u > 8 ? 15.7 : 19) : (u > 8 ? 18.9 : 15.6), e = s < lo ? lo - s : s > hi ? hi - s : 0; if (!e) return; if (J.dir === 'E') { me.z += e; me.vz *= 0.3; } else { me.x += e; me.vx *= 0.3; } var w = wrap(me.h - J.h); me.h -= w * X.min(1, dt * 4); if (X.abs(w) > 0.06) { me.vx *= 1 - dt; me.vz *= 1 - dt; rec.curb = true; }
  }
  function others(dt) {
    var mu = U(me.x, me.z), v = P.fwd(me); solo.forEach(function (c) {
      var d = U(c.x, c.z) - mu - (c.len + me.len) / 2, tv = c.v0, ts = c.s0, mx = 3;
      if (c.run) { var my = (11 - front()) / X.max(2.4, v), left = (c.z - MY - c.len / 2); if (front() < -64) tv = 0; else if (c.z > MY - 6) tv = front() > 14 ? 13 : cl(left / X.max(0.5, my), 9, 16.5); else tv = 15; if (front() < -64) c.v = 0; mx = 5; if (c.z - c.len / 2 > MY + 1.6 && left < 16 && X.abs(front() - 11.5) < 5.4 && v < 3) { tv = 6; mx = 6; } }
      else if (c.act === 'pull') { if (S.siren && d < 46 && d > -12) c.yes = true; if (c.yes) { ts = c.to; tv = d < -30 ? 0 : X.abs(c.x - c.to) < 0.5 ? 3.2 : 6; c.ind = X.abs(c.x - c.to) > 0.3 ? 1 : 0; }  }
      else if (c.act === 'freeze') { if (ped.on && !c.yes && c.z > 101) tv = 9; if (!c.yes && S.siren && d < 46 && c.z < 101) c.yes = t; if (c.yes) { tv = 0; mx = 4.4; c.ind = 2; if (t - c.yes > 9 && d > 0 && v < 2) { ts = 8.25; tv = 3; } } }
      else tv = 0;
      if (c.act !== 'wreck' && c.act !== 'park' && c.act && U(c.x, c.z) > -44) { var e = -33 - U(c.x, c.z) - c.len / 2; tv = X.min(tv, X.sqrt(X.max(0, 5 * e))); }
      solo.forEach(function (b) { if (b === c || b.act === 'wreck' || X.abs(b.x - c.x) > 2.2 || c.run) return; var g = (c.z - b.z) - (b.len + c.len) / 2; if (c.z > b.z && g < 20) tv = X.min(tv, X.max(0, (g - 2.5) * 0.7)); });
      var a = cl((tv - c.v) * 1.8, -mx, 1.8); c.v = X.max(0, c.v + a * dt); if (tv < 0.05 && c.v < 0.08) c.v = 0; c.a = a; c.brake = a < -0.5 || c.v < 0.05 ? 1 : 0; if (c.act === 'wreck') c.brake = 0; if (c.v > 0) { var er = ts - c.x, hh = cl(er * 0.16, -0.16, 0.16) * X.min(1, c.v / 4), w = X.PI - hh; c.steer = cl(wrap(w - c.h) * 2, -0.3, 0.3); c.h += cl(wrap(w - c.h), -0.5 * dt, 0.5 * dt); } c.fx = X.sin(c.h); c.fz = X.cos(c.h); if (c.act !== 'wreck' && c.v > 0) { c.x += c.fx * c.v * dt; c.z += c.fz * c.v * dt; } c.spin += c.v * dt; c.pitch += (cl(-a * 0.005, -0.02, 0.03) * (c.v > 0.05 ? 1 : 0) - c.pitch) * X.min(1, dt * 5);
    });
    if (kind === 'run') {   // 정류장 버스 앞에서 뛰어나오는 사람
      var du = -ped.z - front(), et = du / X.max(3, v); if (!ped.on) { if (du < 75) ped.on = true; } else { if (!ped.st && du > 0 && et < (15.3 - me.x) / 2.5 + 0.15) ped.st = 1; var go2 = ped.st === 1 && ped.x > -1; if (go2 && ped.x - me.x > 0.9 && ped.x - me.x < 3.4 && du < 5 && du > -6 && v > 1.5) go2 = false; var sp = ped.x > 0.5 ? 2.5 : 1.3; ped.v += ((go2 ? sp : 0) - ped.v) * X.min(1, dt * (go2 ? 5 : 9)); ped.x -= ped.v * dt; ped.sc = ped.st === 1 && !go2 && ped.x > 0; if (ped.x < -2) { ped.v = 0; } if (du < -60) ped.on = false; }
    }
  }
  function obst(dt) {
    var O = [], i, L, f = front(); [-1.6, 0, 1.6].forEach(function (q) { var p = P.world(me, q, 0); O.push({ x: p[0], z: p[1], r: 0.95, v: X.max(0, P.fwd(me)), me: true }); }); solo.forEach(function (c) { [-1.6, 0, 1.6].forEach(function (q) { var p = P.world(c, q * c.len / 4.6, 0); O.push({ x: p[0], z: p[1], r: 0.95, v: c.v }); }); }); if (ped.on && ped.st) O.push({ x: ped.x, z: ped.z, r: 0.35, v: 0, person: true });
    // 사이렌을 듣고 비켜 준다: 멈출 수 있는 차는 내 길 앞에서 선다
    var w = S.who, lim = w && !w.solo && !w.person && f > J.stop && S.ahead < 18 ? f + S.ahead : 1e9;   // 돌아 나가는 차가 앞에 있으면 그 너머는 막지 않는다(그 차가 먼저 빠져나가게)
    if (S.siren) { if (f > J.stop - 9) self.hear = (self.hear || 0) + dt; for (i = 0; i < S.lanes.length; i++) { L = S.lanes[i]; if (L.done || L.u > lim) continue; if (i === 0 && J.hold) { pushHold(O, L); continue; } if (!L.claim) { if ((self.hear || 0) < 0.5 + (i * 7 % 5) * 0.45 && f < L.u - 9) continue; if (i === J.skip && passed(L) < J.need) continue; ease(L); if (foe(L)) continue; L.claim = true; } pushHold(O, L); } }
    if (kind === 'cross' && round === 2) solo.forEach(function (c) { if (c.run && c.z > -34 && c.v > 1) [-4.95, -8.25, -11.55, -14.85].forEach(function (z) { O.push({ x: 18.5, z: z, r: 1.2, v: 0 }); }); });   // 맞은편 차도 신호를 어기고 오는 차를 보고 선다
    F.obstacles = O;
  }
  function ease(L) { var p = at(L.u, J.dir === 'E' ? me.z : me.x); F.cars.forEach(function (c) { if (c.fx * L.fx + c.fz * L.fz < 0.8) return; var dx = p[0] - c.x, dz = p[1] - c.z; if (X.abs(dx * L.fz - dz * L.fx) < 1.7 && dx * L.fx + dz * L.fz - c.len / 2 > 11) c.vk = X.min(c.vk, 0.42); }); }   // 사이렌을 들은 차는 먼저 늦춘다
  function pushHold(O, L) { var b = L === S.lanes[0] && J.hold ? J.s - J.hold : 3.1, p = at(L.u, J.dir === 'E' ? me.z : me.x); if (L === S.lanes[0] && J.hold) p[1] = J.hold + 0.8; O.push(L === S.lanes[0] && J.hold ? { x: p[0], z: p[1], r: 1.2, v: 0 } : { x: p[0] - L.fx * b, z: p[1] - L.fz * b, r: 1.25, v: 0 }); }
  function passed(L) { var n = 0; if (!L.ids) L.ids = {}; var p = at(L.u, me.z); F.cars.forEach(function (c) { if (X.abs(c.x - p[0]) < 1.5 && c.z > MY + 2 && c.z < MY + 16 && front() > S.lanes[0].u - 12) L.ids[c.id] = 1; }); for (var k in L.ids) n++; return n; }
  function judge(dt, f0) {
    var v = P.fwd(me), f = front(), i, L, k = v * 3.6; rec.top = X.max(rec.top, k);
    if (f0 < J.stop && f >= J.stop) { rec.line = k; rec.t0 = t; } if (f0 < J.out && f >= J.out) rec.tJ = t - (rec.t0 || t);
    if (f > J.stop - 1 && f < J.out && v < 0.3) { rec.stopped = true; } if (f > J.stop - 4 && f < J.stop + 0.3 && v < 0.2) rec.atLine = true;
    for (i = 0; i < S.lanes.length; i++) { L = S.lanes[i]; if (f0 < L.u - 1.1 && f >= L.u - 1.1) { if (L.st !== 1) { rec.lanesBad.push([i, L.st]); self.say && self.say(L.st === 2 ? 'car' : L.st === 3 ? 'hid' : 'unseen', i); } } }
    var left = S.lanes.some(function (q) { return !q.done && q.st !== 1; }); if (f > J.stop && f < J.lanesEnd() && left && k > 26) { rec.fast = X.max(rec.fast, k); }
    // 다른 차가 나 때문에 급히 섰나 · 닿았나
    all().forEach(function (c) { var d = X.hypot(c.x - me.x, c.z - me.z); if (d > 30) return; var g = d < 12 ? P.sat(P.corners(me), box(c)) : { d: -9 }, sep = -g.d; if (sep < 0.02 && !rec.hit) { rec.hit = { type: c.type, v: X.hypot(c.fx * c.v - me.vx, c.fz * c.v - me.vz), x: me.x, z: me.z, wreck: c.act }; self.say && self.say('hit'); } else if (sep < 0.55 && X.abs(c.fx * X.sin(me.h) + c.fz * X.cos(me.h)) < 0.6 && c.v > 3 && !c.nr) { c.nr = 1; rec.near.push(['close', +sep.toFixed(2)]); self.say && self.say('near'); } if (!c.solo && c.a < -4.6 && !c.hb && c.v > 2 && c.whoNow && c.whoNow.me) { c.hb = 1; rec.near.push(['brake', +c.a.toFixed(1)]); self.say && self.say('brake'); }
      if (kind === 'run' && c.solo && c.act === 'pull' && !c.ov && U(c.x, c.z) < U(me.x, me.z) && S.siren) { c.ov = 1; if (me.x > c.x + 1 && k > 17) { rec.right = true; self.say && self.say('right'); } } });
    if (ped.on && ped.st) { var q = P.local(me, ped.x, ped.z), gx = X.max(0, X.abs(q[0]) - me.len / 2), gz = X.max(0, X.abs(q[1]) - me.wid / 2), pg = X.hypot(gx, gz); if (pg < 0.25 && v > 0.4 && !rec.hit) { rec.hit = { type: 'person', v: v }; self.say && self.say('hit'); } else if (pg < 1.1 && v > 2.2 && !rec.pedNear) { rec.pedNear = true; self.say && self.say('ped'); } }
    // 멈추는 거리 안에 차나 사람이 있다
    if (v > 3 && S.who && S.who.act !== 'wreck' && (S.who.solo || S.who.person) && S.ahead < (S.who.person ? v * 0.6 + v * v / 13 : S.stopD + (S.who.v ? -S.who.v * S.who.v / 13 : 0) - 2)) { rec.close += dt; } if (v > 3 && S.g < -7.2) rec.hard += dt;
    if (rec.hit && ph !== 'halt') { rec.end = 'hit'; return end(); }
    if (kind === 'cross') { if (f > J.out + 6 && ph !== 'halt') { rec.end = 'ok'; return end(); } }
    else { if (ph === 'near' && f > J.out + 8) go('scene'); var s = self.spot, du = X.abs(me.z - s.z), dx = X.abs(me.x - s.x); S.park = ph === 'scene' && du < s.l / 2 - 1 && dx < 1.3; if (ph === 'scene' && v < 0.15 && me.z < s.z + 12) { rec.park = S.park; if (S.park) { rec.end = 'ok'; if (pt > 1) go('arrive'); } } if (ph === 'scene' && me.z < s.z - 5.2) { rec.end = 'past'; return end(); } }
    if (t > 150 && ph !== 'halt') { rec.end = 'late'; end(); }
  }
  JE.lanesEnd = JN.lanesEnd = function () { return J.lanes[J.lanes.length - 1][0] + 1.7; };
  self.arrive = function () { if (ph === 'arrive') end(); };
  function end() { rec.time = t; go('halt'); self.verdict = grade(rec); rec.list = self.verdict.list; rec.pass = self.verdict.pass; }
  function grade(r) {
    var L = [], red = kind === 'run' || round < 2, safe = !r.hit && !r.near.length, bad = r.lanesBad[0];
    L.push(['경광등과 사이렌을 켜고 출발', S.siren, '사이렌을 켜야 다른 차가 비켜 줄 수 있어요']);
    if (kind === 'run') { L.push(['멈출 수 있는 만큼만 달림', r.close < 0.9 && r.top <= 84, r.top > 84 ? '너무 빨랐어요. 시속 80km 안쪽으로 달려요' : '앞차와 가까웠어요. 파란 선 안에 차가 들어오면 늦춰요']); L.push(['비켜 준 차는 왼쪽으로 앞지름', !r.right, '비켜 주는 차는 오른쪽으로 가요. 왼쪽으로 지나가요']); L.push(['버스 앞에서 나온 사람을 지킴', !(r.hit && r.hit.type === 'person') && !r.pedNear, '앞이 가리면 미리 늦춰요. 사람이 나올 수 있어요']); }
    if (red) L.push(['정지선에서 멈추거나 시속 10km까지 늦춤', r.line !== null && (r.line <= 10.5 || !!r.atLine), '시속 ' + X.round(r.line || 0) + 'km로 들어갔어요. 정지선에서는 멈출 만큼 늦춰요']);
    L.push(['차로마다 보고 들어감', r.line !== null && !r.lanesBad.length, bad ? ['첫', '두', '세', '네', '다섯', '여섯', '일곱'][bad[0]] + ' 번째 차로는 ' + (bad[1] === 2 ? '차가 오는데 들어갔어요' : bad[1] === 3 ? '가려서 안 보이는데 들어갔어요' : '보지 않고 들어갔어요') : '교차로까지 가지 못했어요']);
    L.push(['다 볼 때까지 시속 24km 이하', r.line !== null && !r.fast, '시속 ' + X.round(r.fast) + 'km였어요. 안 본 차로가 남았으면 천천히 가요']);
    L.push(['다른 차를 놀라게 하지 않음', safe, r.hit ? (r.hit.type === 'person' ? '사람과 닿았어요' : '다른 차와 닿았어요') : r.near.some(function (n) { return n[0] === 'close'; }) ? '다른 차와 아주 가까웠어요. 지나간 다음에 가요' : '다른 차가 급히 섰어요. 선 것을 보고 가요']);
    if (kind === 'run') L.push(['사고 현장 뒤에 세움', r.end === 'ok', r.end === 'past' ? '현장을 지나쳤어요. 사고차 뒤에 서서 뒤차를 막아요' : '현장까지 가지 못했어요']);
    if (r.end === 'late') L.push(['시간 안에 마침', false, '너무 오래 기다렸어요. 옆을 보고, 비었으면 지나가요']);
    return { list: L, pass: L.every(function (q) { return q[1]; }) };
  }
  // ───── 시범·점검용 운전: 사람이 누르는 것과 같은 입력만 낸다 ─────
  self.auto = function (I, o) {
    o = o || {}; I.x = I.gas = I.brk = I.look = 0; var v = P.fwd(me), f = front(), tv = kind === 'run' ? 15 : 12.5, to, i, L, n = S.next, s = J.dir === 'E' ? me.z : me.x, ts = J.s, d = 99;
    if (ph === 'call' || ph === 'halt' || ph === 'arrive') { if (v > 0.1) I.brk = 1; return I; }
    function stopAt(u, dec) { tv = X.min(tv, X.sqrt(2 * (dec || 2.2) * X.max(0, u - f))); }
    if (n < S.lanes.length && f > J.stop - 46) {
      // 보는 차례: 왼쪽 → 오른쪽 → 왼쪽. 다음 차로 쪽을 더 오래
      L = S.lanes[n]; var ph2 = (t % 2.6), nx = L.from, od = S.lanes.some(function (q) { return !q.done && q.from === -nx; }); I.look = f > J.stop - 26 ? (L.st !== 1 || !od || ph2 < 1.5 ? nx : -nx) : 0;
      if (round < 2 || kind === 'run') { if (f < J.stop + 0.05 && !self.as) { stopAt(J.stop - 0.5, 2.0); if (v < 0.1 && f > J.stop - 2.2) self.as = (self.as || 0) + 1; } } if (f > J.stop - 3 || round === 2 && kind === 'cross') { tv = X.min(tv, f > J.stop - 8 ? 4.2 : 7); for (i = n; i < S.lanes.length; i++) { L = S.lanes[i]; if (L.st !== 1) { stopAt(L.u - (L.st === 3 ? 1.6 : 2.7), 2.6); if (L.st === 3) tv = X.min(tv, 1.2); break; } } } else if (round === 2) tv = X.min(tv, 9);
    }
    if (S.who && !S.who.solo && !S.who.person && f > J.stop - 3) { tv = X.min(tv, X.max(S.who.v, 0) + 0.6, X.sqrt(2 * 2.0 * X.max(0, S.ahead - 2.6))); }   // 앞을 막 돌아 나가는 차 뒤에서 기다린다
    if (kind === 'run') {
      solo.forEach(function (c) { if (c.act === 'wreck' || c.act === 'park') return; var g = U(c.x, c.z) - U(me.x, me.z) - (c.len + me.len) / 2; if (g > -6 && g < 60 && X.abs(c.x - me.x) < 2.3 && g > 0) { tv = X.min(tv, X.max(c.v, X.sqrt(c.v * c.v + 2 * 1.9 * X.max(0, g - 9)))); if (c.act === 'freeze' && c.yes) d = 1; } if (c.act === 'freeze' && g > -8 && g < 34 && c.yes) ts = 1.75; });
      if (ped.on || front() > -205 && front() < -140) { var du = -ped.z - f; if (du > -3 && du < 60) { tv = X.min(tv, X.max(7.5, X.sqrt(56 + 3.4 * X.max(0, du - 14)))); if (ped.st === 1 && ped.x > me.x - 2.4) tv = X.min(tv, X.sqrt(2 * 3.6 * X.max(0, du - 3.2))); } }
      if (ph === 'scene') { ts = self.spot.x; var e = -(self.spot.z) - 0.4 - U(me.x, me.z); tv = X.min(tv, 11, X.sqrt(2 * 1.8 * X.max(0, e))); }
    }
    if (o.fast) { tv = kind === 'run' ? 22 : 13; I.look = 0; } if (o.nolook) I.look = 0;
    var er = ts - s, rt = (J.dir === 'E' ? me.vz : me.vx), cm = cl((er * 0.28 - rt * 0.35), -0.5, 0.5); I.x = J.dir === 'E' ? cm : -cm * -1; if (J.dir === 'N') I.x = cm; if (X.abs(er) < 0.12 && X.abs(rt) < 0.1) I.x = 0;
    if (v > tv + 0.35 || tv < 0.15) I.brk = v > tv + 2.2 || tv < 0.15 || (t * 7 % 1) < cl((v - tv) * 0.45, 0.15, 1) ? 1 : 0; else if (v < tv - 0.25) I.gas = 1; return I;
  };
  self.again = function () { self.as = 0; }; self.J = function () { return J; }; self.time = function () { return t; }; self.phT = function () { return pt; };
};
