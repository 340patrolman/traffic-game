/* 🚨 길을 열어라 — 셈만 하는 쪽(화면·소리 없음, node 에서도 돈다).
   앞으로 = +x, 오른쪽 = +z. 내 길은 편도 3차로이고 응급환자를 태운 순찰차는 비워 준 2차로(z = LZ)를 달린다. 운전대는 저절로, 손은 「누르면 달리고 떼면 선다」 하나뿐이다.
   적색 교차로의 가로 차들은 정해진 대로 비켜 주지 않는다: 그 운전자의 자리에서 순찰차가 보이고(가리는 차·건물 셈), 알아채는 시간이 지나야 브레이크를 밟는다.
   그래서 머리를 조금 내밀고 기다리면 서고, 그냥 내달리면 못 선다. 알아채는 시간·빠르기·차 사이는 게임 값이다. */
TG.RunSim = (function () {
  var LW = 3.3, LZ = 4.95, CAR = { sedan: [4.7, 1.85], hatch: [4.1, 1.78], suv: [4.7, 1.9], van: [5.0, 1.95], bus: [10.9, 2.49], gbus: [10.9, 2.49], taxi: [4.7, 1.85], amb: [5.9, 2.02] };
  function opp(z) { return z < LZ ? 8.25 : 1.65; }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  // 출발·도착은 소유자가 고른 두 길(2027-01-01). 사이의 길은 지도에서 찾은 것이다.
  // 교차로 이름 · 가로 길 · 가로 길 한쪽 차로 수 = 국가교통정보센터(ITS) 전국 표준노드링크 2026-09-14판(데이터 압축지도 data/nav-six.json). 사이 거리 · 모퉁이 모습 · 내 길 차로 수(실제는 편도 네 차로쯤, 여기서는 셋)는 그림이다.
  //   앞 길: 양재IC → 양재대로 → 우면산터널 → 반포대로 → 서울성모병원   /   뒤 길: 서초역 → 반포대로 → 예술의전당 → 서초IC → 경부고속도로 → 양재대로 → 삼성서울병원(도는 자리 · 고속도로 · 길 옆 작은 신호는 뺐다)
  var B1 = '반포대로', Y1 = '양재대로', XS = [['서초3동사거리', '효령로', 2, B1], ['교대입구 교차로', '사임당로', 2, B1], ['서초역사거리', '서초대로', 3, B1], ['대검찰청 앞', '반포대로34길', 2, B1], ['서울성모병원사거리', '사평대로', 2, B1]],
    XG = [['교대입구 교차로', '사임당로', 2, B1], ['서초3동사거리', '효령로', 2, B1], ['구룡터널사거리', '언주로', 2, Y1], ['구룡마을입구', '선릉로', 2, Y1], ['개포3·4단지 앞', '삼성로', 3, Y1], ['삼성서울병원 앞', '일원로', 3, Y1]];
  // 출동(판): xs 지나는 교차로 · gap 차 사이(초) · v 가로 차 빠르기 · tr 알아채는 시간 · ear 음악을 크게 듣는 운전자 비율 · par 남은 시간(초)
  var LV = [
    { name: '낮', from: '양재IC', to: '서울성모병원', mood: 'day', xs: [XS[0], XS[2], XS[4]], gap: [3.2, 6.4], v: [9, 11], tr: [0.45, 0.8], ear: 0, grip: 7.6, par: 42 },
    { name: '노을', from: '서초역', to: '삼성서울병원', mood: 'dusk', xs: XG.slice(2), gap: [2.4, 5.2], v: [10, 12.5], tr: [0.5, 1.0], ear: 0.15, grip: 7.6, par: 54 },
    { name: '밤', from: '양재IC', to: '서울성모병원', mood: 'night', xs: XS, gap: [2.2, 4.8], v: [10.5, 13.5], tr: [0.55, 1.1], ear: 0.22, grip: 7.4, par: 66 },
    { name: '밤비', from: '서초역', to: '삼성서울병원', mood: 'rainnight', xs: XG, gap: [2.1, 4.6], v: [10.5, 13], tr: [0.55, 1.1], ear: 0.25, grip: 6.1, par: 86 }
  ];
  function S(level, seed) {
    var self = this, r = TG.makeRNG((seed || 1) * 7919 + level * 131), tale = level >= 100 && TG.RunStory ? TG.RunStory.ST[level - 100] : null, L = Object.assign({}, tale || LV[Math.min(level, LV.length - 1)]), k = tale ? 0 : Math.max(0, level - LV.length + 1); if (k) { if (k % 2) { L.from = '양재IC'; L.to = '서울성모병원'; L.xs = XS; } L.name = { rainnight: '밤비', dusk: '노을', night: '밤', day: '낮' }[['rainnight', 'dusk', 'night', 'day'][k % 4]]; L.ear = Math.min(0.5, 0.28 + k * 0.05); L.gap = [Math.max(1.7, 2.1 - k * 0.1), Math.max(3.4, 4.6 - k * 0.2)]; L.par = L.xs.length * 13.4; L.mood = ['rainnight', 'dusk', 'night', 'day'][k % 4]; L.grip = L.mood === 'rainnight' ? 5.8 : 7.5; }
    L.n = L.xs.length; L.my = function () { var o = []; L.xs.forEach(function (w) { if (o.indexOf(w[3]) < 0) o.push(w[3]); }); return o.join(', '); }; this.L = L; this.level = level; this.seed = seed; this.t = 0; this.left = L.par; this.state = 'run'; this.ev = []; this.X = []; this.cars = []; this.checks = 0; this.hard = 0;
    var x = L.start || 62, i, j; for (i = 0; i < L.n; i++) { var w = L.xs[i], n = w[2], hw = n * LW, c = { nm: w[0], rd: w[1], my: w[3], i: i, x: x + hw, n: n, hw: hw, sl: x - 6.4, lanes: [], occ: [], done: false }; for (j = n - 1; j >= 0; j--) c.lanes.push({ x: c.x - LW / 2 - LW * j, dir: 1, next: r() * L.gap[0], cars: [], ok: false }); for (j = 0; j < n; j++) c.lanes.push({ x: c.x + LW / 2 + LW * j, dir: -1, next: r() * L.gap[0], cars: [], ok: false }); this.X.push(c); x = c.x + hw + (L.seg ? L.seg[i] : 46 + r() * 34); if (L.held && L.held.indexOf(i) >= 0) c.held = true; }
    this.goal = x + 16; var me = this.me = { x: 0, v: L.v0 || 9, a: 0, z: LZ, len: (L.me || [4.64])[0], wid: L.me ? L.me[1] : 1.89, vmax: L.vmax || 23.5, acc: L.acc || 5.4 };
    function pick(big) { var q = r(); return big ? (q < 0.42 ? 'bus' : q < 0.62 ? 'gbus' : q < 0.9 ? 'van' : 'suv') : q < 0.42 ? 'sedan' : q < 0.56 ? 'taxi' : q < 0.72 ? 'hatch' : q < 0.9 ? 'suv' : 'van'; }
    function mk(ty, x, z, h, v) { var c = { type: ty, x: x, y: 0, z: z, h: h, len: CAR[ty][0], wid: CAR[ty][1], v: v || 0, hue: r(), spin: 0, steer: 0, brake: !v, ind: 0, pitch: 0, roll: 0 }; self.cars.push(c); return c; }
    // 신호에 걸려 선 차: 1·3차로(2차로는 비워 준다) + 맞은편. 맨 앞은 큰 차가 많아 옆을 가린다
    this.X.forEach(function (c) {
      if (!L.green) [1.65, 8.25].forEach(function (z, s) { var e = c.sl - 0.4, m = 2 + (r() * 3 | 0), q; for (q = 0; q < m; q++) { var ty = pick(q === 0 && r() < 0.78), o = mk(ty, e - CAR[ty][0] / 2, z + (s ? 0.35 : -0.3), Math.PI / 2, 0); if (q === 0 && !/sedan|hatch|taxi/.test(ty)) c.occ.push(o); e -= CAR[ty][0] + 1.6 + r(); } });
      [-1.65, -4.95, -8.25].forEach(function (z) { var e = c.x + c.hw + 7, m = r() * 3 | 0, q; for (q = 0; q < m; q++) { var ty = pick(q === 0 && r() < 0.25); mk(ty, e + CAR[ty][0] / 2, z, -Math.PI / 2, 0); e += CAR[ty][0] + 1.6 + r(); } });
      // 모퉁이 건물(가로 길 쪽 벽): 길가 보도 4.6m 뒤. 오른쪽 앞 모퉁이는 쌈지공원이라 트여 있다
      c.box = [[c.x - c.hw - 60, c.x - c.hw - 4.6, -60, -14.6], [c.x - c.hw - 60, c.x - c.hw - 30, 14.6, 60], [c.x + c.hw + 4.6, c.x + c.hw + 60, 14.6, 60], [c.x + c.hw + 4.6, c.x + c.hw + 60, -60, -14.6]];
      c.lanes.forEach(function (ln) { var u = -66 + r() * 20; while (u < 60) { if (c.held ? u < holdU(ln, 5.5) - 1 : Math.abs(u) > 0) { var q0 = add(ln, u); if (c.held) q0.v = Math.min(q0.v, Math.sqrt(6.4 * Math.max(0, holdU(ln, q0.len / 2) - u))); } u += (L.gap[0] + r() * (L.gap[1] - L.gap[0])) * 11; } });
    });
    // 달리는 길의 차: 2차로 차는 다가가면 옆 차로로 비킨다. 신호대기 줄의 꽁무니보다 뒤에만 놓는다(옮겨 탈 자리까지 남겨서)
    this.road = []; for (i = 0; i <= this.X.length; i++) { if (L.clear && L.clear.indexOf(i) >= 0) continue; var a = i ? this.X[i - 1].x + this.X[i - 1].hw + 12 : 14, last = i === this.X.length, b = last ? this.goal + 30 : this.X[i].sl - 6, q, TL = { 1.65: b, 8.25: b }; if (!last) this.cars.forEach(function (o) { if (o.h > 1 && o.x > a - 12 && o.x < b + 8) { var k = o.z < LZ ? 1.65 : 8.25; TL[k] = Math.min(TL[k], o.x - o.len / 2); } });
      for (q = a + r() * 12; q < b; q += 15 + r() * 16) { var z = [1.65, LZ, 8.25][r() * 3 | 0], ty = pick(false), to = z === LZ ? (r() < 0.5 ? 1.65 : 8.25) : z, v0 = 4 + r() * 2.5; if (!last) { if (z === LZ && TL[to] < q + 20) to = opp(to); if (TL[to] < q + (z === LZ ? 20 : 5)) continue; } var o = mk(ty, q, z, Math.PI / 2, v0); o.road = { to: to, v0: v0, end: last ? 1e9 : this.X[i].sl - 0.5, tail: last ? 1e9 : Math.min(TL[1.65], TL[8.25]) }; o.brake = false; this.road.push(o); } }
    function add(ln, u) { var ty = pick(r() < 0.10), v = L.v[0] + r() * (L.v[1] - L.v[0]), ear = r() < L.ear, c = mk(ty, ln.x, LZ + ln.dir * u, ln.dir > 0 ? 0 : Math.PI, v); c.ln = ln; c.u = u; c.v0 = v; c.aw = 0; c.tr = L.tr[0] + r() * (L.tr[1] - L.tr[0]) + (ear ? 0.8 : 0); c.ear = ear; c.seen = null; c.brake = false; ln.cars.push(c); return c; }
    this.add = add; this.r = r; this.mk = mk; this.holdU = holdU; if (tale) { this.tale = tale; TG.RunStory.attach(this); }
  }
  // 막아 준 교차로: 가로 차가 제 정지선 앞에 서는 자리
  function holdU(ln, hl) { return ln.dir > 0 ? -(LZ + 16.4) - hl : -(16.4 - LZ) - hl; }
  // 선분 (ax,az)-(bx,bz) 가 네모를 지나는가
  function hitBox(ax, az, bx, bz, x0, x1, z0, z1) { var t0 = 0, t1 = 1, dx = bx - ax, dz = bz - az, p, q, i, P = [-dx, dx, -dz, dz], Q = [ax - x0, x1 - ax, az - z0, z1 - az]; for (i = 0; i < 4; i++) { p = P[i]; q = Q[i]; if (p === 0) { if (q < 0) return false; } else { q /= p; if (p < 0) { if (q > t1) return false; if (q > t0) t0 = q; } else { if (q < t0) return false; if (q < t1) t1 = q; } } } return t1 > t0; }
  S.hitBox = hitBox; S.LV = LV; S.LZ = LZ; S.LW = LW;
  // 이 교차로에서 눈을 가리는 네모들(차는 폭·길이, 건물). skip = 저 자신
  S.prototype.blocks = function (c) { var B = c.box.slice(), i; c.occ.forEach(function (o) { B.push([o.x - o.len / 2, o.x + o.len / 2, o.z - o.wid / 2, o.z + o.wid / 2, o]); }); c.lanes.forEach(function (ln) { ln.cars.forEach(function (q) { if (Math.abs(q.u) < 34 && q.v < 3 && q.type !== 'sedan' && q.type !== 'hatch' && q.type !== 'taxi') B.push([q.x - q.wid / 2, q.x + q.wid / 2, q.z - q.len / 2, q.z + q.len / 2, q]); }); }); return B; };
  S.prototype.sees = function (B, ax, az, bx, bz, s1, s2) { for (var i = 0; i < B.length; i++) { var b = B[i]; if (b[4] && (b[4] === s1 || b[4] === s2)) continue; if (hitBox(ax, az, bx, bz, b[0], b[1], b[2], b[3])) return false; } return true; };
  // 순찰차 운전자의 눈에 이 차가 보이는가(앞·가운데·뒤 세 점)
  S.prototype.visible = function (B, q) { var ex = this.eyeX(), ez = this.me.z - 0.38, d = q.ln.dir, i; for (i = -1; i <= 1; i++) if (this.sees(B, ex, ez, q.x, q.z + d * i * q.len * 0.45, q)) return true; return false; };
  S.prototype.eyeX = function () { var m = this.me; return m.len > 6 ? m.x + m.len / 2 - 1.1 : m.x + 0.35; };
  // ───── 차는 서로 통과하지 못한다 ─────
  // 모든 차를 기울어진 네모로 본다. 앞차와 사이를 지키고(front), 옆 차로에 자리가 있을 때만 옮기고(shift), 그래도 닿을 자리면 그 걸음을 물린다(block).
  function room(o, v) { return o.u + 68 > o.len / 2 + 7.5 + Math.max(0, v * v - o.v * o.v) / 9; }
  function ext(q) { var s = Math.abs(Math.sin(q.h)), c = Math.abs(Math.cos(q.h)); q.ex = (q.len * s + q.wid * c) / 2; q.ez = (q.len * c + q.wid * s) / 2; }
  function lap(a, b) { var dx = b.x - a.x, dz = b.z - a.z, m = 9, i, n, A = [Math.sin(a.h), Math.cos(a.h)], B = [Math.sin(b.h), Math.cos(b.h)], N; if (Math.abs(dx) > a.ex + b.ex || Math.abs(dz) > a.ez + b.ez) return 0; N = [A, [-A[1], A[0]], B, [-B[1], B[0]]]; function e(q, f) { return Math.abs(f[0] * n[0] + f[1] * n[1]) * q.len / 2 + Math.abs(f[0] * n[1] - f[1] * n[0]) * q.wid / 2; } for (i = 0; i < 4; i++) { n = N[i]; var d = e(a, A) + e(b, B) - Math.abs(dx * n[0] + dz * n[1]); if (d <= 0) return 0; if (d < m) m = d; } return m; }
  // 이번 걸음에 볼 둘레의 차들(내 차와 이야기 속 긴급차까지)
  S.prototype.around = function () { var s = this, me = s.me, N = [], i; me.h = Math.PI / 2 + (me.yaw || 0); function put(q) { if (Math.abs(q.x - me.x) < 128 && Math.abs(q.z) < 24) { ext(q); N.push(q); } } s.cars.forEach(put); put(me); if (s.st) { s.st.acts.forEach(function (o) { if (o.on && !(o === s.st.amb && s.st.q)) put(o); }); } s.near = N; return N; };
  // 같은 자리를 쓰는 앞차: 그 차까지의 사이(범퍼끼리)로 낼 수 있는 빠르기. 옆 차로로 깜빡이를 켠 차도 앞차로 본다(그래서 자리가 난다)
  S.prototype.front = function (q, b, g0) { var N = this.near, i, o, w = 99, zs = q.goZ === undefined ? [q.z] : [q.z, q.goZ]; for (i = 0; i < N.length; i++) { o = N[i]; if (o === q || o.x <= q.x || o.x - q.x > 60) continue; var hit = 0, k, far = 0; for (k = 0; k < zs.length; k++) { if (Math.abs(o.z - zs[k]) < o.ez + (k ? q.wid / 2 : q.ez) + 0.10) { hit = 1; if (k) far = 1; } else if (o.goZ !== undefined && o !== this.me && Math.abs(o.goZ - zs[k]) < (o.wid + q.wid) / 2 + 0.10) hit = 1; } if (!hit) continue;
      var g = o.x - q.x - o.ex - q.ex - g0 - (far && !q.sh ? 2.6 * Math.abs(q.goZ - q.z) : 0), vo = Math.abs(Math.sin(o.h)) > 0.5 && o.h > 0 ? o.v : 0, v = g > 0 ? Math.sqrt(vo * vo + 2 * b * g) : Math.max(0, vo + g * 1.2); if (v < w) w = v; } return w; };
  // 옆 차로(to)에 들어갈 자리가 있는가: 앞뒤 차의 빠르기까지 본다
  S.prototype.free = function (q, to) { return this.near.every(function (o) { if (o === q || Math.abs(o.z - to) > o.ez + q.wid / 2 + 0.10 && !(o.goZ !== undefined && Math.abs(o.goZ - to) < 1.6)) return true; var d = o.x - q.x, g = Math.abs(d) - o.ex - q.ex; return d > 0 ? g > 1.0 + Math.max(0, q.v - o.v) * 0.9 : g > 1.0 + Math.max(0, o.v - q.v) * 1.1; }); };
  // 걸음 물리기: 새 자리가 다른 차와 전보다 더 겹치면 참
  S.prototype.block = function (q, x, z, h) { var N = this.near, i, o = { x: q.x, z: q.z, h: q.h }, was, now, r = null; for (i = 0; i < N.length; i++) { if (N[i] === q || Math.abs(N[i].x - x) > 12) continue; q.x = o.x; q.z = o.z; q.h = o.h; ext(q); was = lap(q, N[i]); q.x = x; q.z = z; q.h = h; ext(q); now = lap(q, N[i]); if (now > 0.01 && now > was) { r = N[i]; break; } } q.x = o.x; q.z = o.z; q.h = o.h; ext(q); return r; };
  // 앞으로 가는 차 한 걸음: want 빠르기, goZ 가 있으면 자리를 보고 그 차로로 비스듬히 옮긴다
  S.prototype.roll = function (q, want, dt, brk, acc) { var b = brk || 5, f = this.front(q, b * 0.8, q.road || q.want !== undefined ? 1.5 : 1.2), w = Math.max(0, Math.min(want, f)); q.brake = w < q.v - 0.25 || (q.v < 0.15 && w < 0.15); q.v = Math.max(0, q.v + cl(w - q.v, -(f < want ? 9 : b) * dt, (acc || 2.5) * dt)); var x = q.x + q.v * dt, z = q.z, h = Math.PI / 2, k = 0;
    if (q.goZ !== undefined) { var d = q.goZ - q.z; if (!q.sh && this.free(q, q.goZ)) q.sh = 1; if (q.sh) { var sl = 0.34 * q.v + (q.v > 0.2 ? 0.25 : 0); k = cl(d * 1.6, -sl, sl); k = cl(k, -2.3, 2.3); z += k * dt; h -= Math.atan2(k, Math.max(4, q.v)) * 0.8; } }
    var o = this.block(q, x, z, h); if (o) { if (!this.block(q, x, q.z, q.h)) { z = q.z; h = q.h; } else { x = q.x; z = q.z; h = q.h; q.v = Math.min(q.v, o.x > q.x && o.h > 0 ? o.v : 0); } }
    q.spin += x - q.x; q.x = x; q.z = z; q.h = h; if (q.goZ !== undefined && Math.abs(q.goZ - q.z) < 0.05) { q.z = q.goZ; q.h = Math.PI / 2; q.goZ = undefined; q.sh = 0; q.ind = 0; } ext(q); };
  // 사이렌을 켠 차들 가운데 바로 뒤에서 오는 것까지의 거리
  S.prototype.siren = function (q) { var s = this, d = 999; function t(e) { var u = q.x - e.x; if (Math.abs(e.z - LZ) < 2.2 && u > -6 && u < d) d = u; } if (!s.st || s.L.id !== 'people') t(s.me); if (s.st) s.st.acts.forEach(function (o) { if (o.on && o.v > 1) t(o); }); return d; };
  // 길 위의 차: 사이렌이 가까워지면 2차로를 비운다
  S.prototype.traffic = function (dt) { var s = this; s.road.forEach(function (q) { var R = q.road; if (q.x - s.me.x > 105 || q.x - s.me.x < -70) return; var d = s.siren(q), want = R.v0; if ((d < 66 || q.x > R.tail - 34) && Math.abs(q.z - R.to) > 0.1 && q.goZ === undefined) { if (!s.free(q, R.to) && s.free(q, opp(R.to))) R.to = opp(R.to); q.goZ = R.to; q.ind = R.to < q.z ? -1 : 1; R.go = 1; } if (q.goZ !== undefined) want = Math.max(want, 5.5); else if (!R.go && d > 0 && d < 30) want = 2.5; else if (R.go) want = Math.max(want, 5); var left = R.end - q.x - q.len / 2; if (left < 14) want = Math.min(want, Math.max(0, left * 0.8)); s.roll(q, want, dt, 5, 2.5); }); };
  // 도착한 뒤 저절로 서기(길 위의 차도 함께 움직인다)
  S.prototype.coast = function (dt) { var s = this, me = s.me; s.around(); me.v = Math.max(0, Math.min(me.v - 7 * dt, s.front(me, 7.5, 0.6))); var x = me.x + me.v * dt; if (s.block(me, x, me.z, me.h)) me.v = 0; else me.x = x; if (s.tale) TG.RunStory.coast(s, dt); s.traffic(dt); };
  // 이 교차로 앞에서 이어 가기: 비켜 줄 차가 이미 비킨 길에 선다
  S.prototype.arrive = function (at) { var s = this, c = s.X[at], me = s.me, i; me.x = c.sl - 46; me.v = 13; for (i = 0; i < at; i++) { s.X[i].done = true; s.X[i].lanes.forEach(function (n) { n.ok = true; }); } s.left = s.L.par * (1 - at / s.L.n) + 2; s.road = s.road.filter(function (q) { if (Math.abs(q.z - LZ) > 1 || q.x > c.sl + 8 || q.x < me.x - 60) return true; s.cars.splice(s.cars.indexOf(q), 1); return false; }); };
  S.prototype.cur = function () { for (var i = 0; i < this.X.length; i++) if (this.me.x - this.me.len / 2 - 0.1 < this.X[i].x + this.X[i].hw + 1) return this.X[i]; return null; };
  S.prototype.step = function (dt, hold) {
    if (this.state !== 'run') return; var s = this, me = s.me, L = s.L, i, c; s.t += dt; s.left -= dt; if (s.tale) hold = TG.RunStory.step(s, dt, hold); s.hold = hold;
    // ── 내 차: 누르면 달리고 떼면 선다 ──
    var vmax = me.vmax, a = hold ? me.acc * (1 - Math.pow(me.v / vmax, 2)) : -L.grip; me.a += (a - me.a) * Math.min(1, dt * (hold ? 9 : 14)); me.v = cl(me.v + me.a * dt, 0, vmax); if (!hold && me.v < 0.12) { me.v = 0; me.a = 0; }
    s.around(); var lim = s.front(me, 9, 0.6); if (me.v > lim) { me.v = lim; me.a = Math.min(me.a, 0); } var nx = me.x + me.v * dt; if (s.block(me, nx, me.z, me.h)) { var inX = s.X.some(function (o) { return Math.abs(nx - o.x) < o.hw + 6; }); if (inX) me.x = nx; else me.v = 0; } else me.x = nx;
    s.traffic(dt);
    // ── 가로 차 ──
    for (i = 0; i < s.X.length; i++) {
      c = s.X[i]; if (c.x - me.x > 120 || me.x - c.x > 60) continue; var B = s.blocks(c), nose = me.x + me.len / 2; c.B = B;
      for (var j = 0; j < c.lanes.length; j++) {
        var ln = c.lanes[j], D = ln.dir, cars = ln.cars, lead = null, past = me.x - me.len / 2 > ln.x + 1.5; cars.sort(function (p, q) { return q.u - p.u; }); ln.next -= dt;
        if (ln.next <= 0 && (!cars.length || room(cars[cars.length - 1], L.v[1]))) { s.add(ln, -68); ln.next = L.gap[0] + s.r() * (L.gap[1] - L.gap[0]); }
        for (var n = 0; n < cars.length; n++) {
          var q = cars[n], mu = D * (me.z - LZ), stopU = mu - (me.wid / 2 + 2.0 + q.len / 2), tgt = q.v0, acc = 2.2, ey = q.u < stopU + 0.5 && !past && nose > c.sl + (q.free ? 1.8 : -1.5);
          if (ey) { var ez2 = q.z + D * 0.4, see = false, px = [nose - 0.3, me.x, me.x - 1.8]; for (var w = 0; w < 3 && !see; w++) see = Math.abs(q.u) < 62 && s.sees(B, q.x, ez2, px[w], me.z, q); if (see) { if (q.seen === null) q.seen = s.t; q.aw += dt; } else q.aw = Math.max(0, q.aw - dt * 0.5); }
          if (past) { q.yield = false; }
          if (ey && q.aw > q.tr) { var dd = stopU - q.u, need = q.v * q.v / (2 * Math.max(0.3, dd)); if (q.yield || need < 7.2) { q.yield = true; } else if (q.u > -14) q.late = true; }
          if (q.yield && !past) { var d2 = Math.max(0.02, stopU - q.u); tgt = Math.min(tgt, Math.sqrt(2 * 5.0 * d2)); acc = 7.4; if (d2 < 0.3) tgt = 0; } else if (q.late && !past && nose > ln.x - 1.3 && q.u < stopU + 1.6) { tgt = 0; acc = 7.6; }
          if (c.held && !q.free) { var hU = s.holdU(ln, q.len / 2); tgt = q.u > hU + 0.6 ? q.v0 : Math.min(q.v0, Math.sqrt(2 * 3.2 * Math.max(0, hU - q.u))); if (hU - q.u < 0.15 && q.u <= hU + 0.6) tgt = 0; acc = 7; q.yield = true; } if (q.cap !== undefined) { tgt = Math.min(tgt, q.cap); acc = Math.max(acc, 5); }
          if (lead) { var gp = lead.u - q.u - (lead.len + q.len) / 2 - 1.8; var sv = Math.sqrt(Math.max(0, lead.v * lead.v + 2 * 5.0 * gp)); if (gp < 0) sv = 0; if (sv < tgt) { tgt = sv; acc = 8; } }
          var dv = cl(tgt - q.v, -acc * dt, 2.4 * dt); q.v = Math.max(0, q.v + dv); q.brake = dv < -0.5 * dt || q.v < 0.05; q.pitch += (cl(-dv / dt * 0.006, -0.02, 0.04) - q.pitch) * Math.min(1, dt * 7); q.ind = q.yield && q.v < 5 && !past ? 2 : 0; if (s.tale && L.green && Math.abs(q.u) < 20 && q.v > 0) { ext(q); var hitS = s.st.cars.some(function (o) { return Math.abs(o.z - (q.z + D * 1.2)) < o.ez + q.ez && Math.abs(o.x - q.x) < o.ex + q.ex; }); if (hitS) q.v = Math.max(0, q.v - 12 * dt); } q.u += q.v * dt; q.spin += q.v * dt; q.z = LZ + D * q.u; lead = q;
          // 부딪힘: 네모끼리(3cm 봐준다)
          if (s.state === 'run' && Math.abs(me.x - q.x) < (me.len + q.wid) / 2 - 0.03 && Math.abs(q.u - mu) < (me.wid + q.len) / 2 - 0.03 && (q.v > 0.6 || me.v > 0.6)) { s.state = 'crash'; s.hit = { car: q, lane: j, x: c, v: q.v * 3.6, mv: me.v * 3.6, seen: q.seen === null ? 0 : s.t - q.seen, tr: q.tr, ear: q.ear }; s.ev.push('crash'); }
        }
        for (n = cars.length - 1; n >= 0; n--) if (cars[n].u > 64) { var z = s.cars.indexOf(cars[n]); if (z >= 0) s.cars.splice(z, 1); cars.splice(n, 1); }
        // 확인: 차로에 들어설 때 그 차로의 다가오는 차가 모두 멈췄거나 멀다
        if (!ln.ok && nose > ln.x - LW / 2) { ln.ok = true; var bad = cars.some(function (q) { return q.u < 0 && !(q.yield && q.v < 6) && (-q.u - q.len / 2 - 0.9) / Math.max(0.1, q.v) < 1.15 && q.v > 1.5; }); if (c.held) { } else if (!bad && me.v < 9) { s.checks++; s.ev.push('check'); } else if (bad || me.v > 13) { s.hard++; s.ev.push('near'); } }
      }
      if (!c.done && me.x - me.len / 2 > c.x + c.hw) { c.done = true; s.ev.push('pass'); }
    }
    if (me.x > s.goal && s.state === 'run') { s.state = 'win'; s.ev.push('win'); } else if (s.left <= 0 && s.state === 'run') { s.left = 0; s.state = 'late'; s.ev.push('late'); }
  };
  return S;
})();
