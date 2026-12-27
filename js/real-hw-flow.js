/* 🛣 실제처럼 근무(v0.10.199) — 고속도로 사고: 차가 가는 길과 차로 바꾸기, 라바콘 자리. 계산만 있다(node 에서 그대로 돌려 본다 — tools/real-audit-hw.js).
   소유자 2026-12-26 「고속도로도 만들어줘」 — 옮길 수 없는 사고차를 라바콘으로 막는 근무.
   라바콘 개수: 소유자 2026-12-26 「라바콘갯수는 보유량과 차량속도 비례해서 설치」 — js/cone-rule.js. 거리: 국토교통부 「도로 공사장 교통관리지침」(2024.6)의 시속 80km 값(사선 175m · 간격 15m 이내)을 바탕으로 한 시안이다.
     공사장 기준이고 경찰 사고 현장 규정이 아니다 → 화면에도 그렇게 적는다. 1개 차로 사고라면 2개 차로를 막는다(T-Book 현장 기준).
   그림(실제와 다를 수 있음): 도로 모양 · 차 대수 · 차로를 바꾸는 거리 · 순찰차 세 대의 역할.
   좌표: x = 나아가는 쪽 m(사고 자리가 0) · z = 오른쪽 m(1차로 왼쪽 선이 0). 편도 4차로, 차로 3.5m, 갓길 3.2m. */
(function () {
  var LW = 3.5, X0 = -860, X1 = 260, S1 = -480, S2 = -305, D = 130;   // S1 첫 사선 시작 · S2 두 번째 사선 시작 · D 현장 뒤에서 사선이 끝나는 거리
  function ln(k) { return LW * (k + 0.5); }
  function jt(k) { return [-0.35, 0.3, -0.1, 0.38, -0.28][k % 5]; }   // 삐뚤빼뚤(가지런히 놓지 않는다)
  var H = TG.RealHW = { hw: true, only: true, LW: LW, X0: X0, X1: X1, S1: S1, S2: S2, D: D, RAIL: 17.2, EDGE: 14, KMH: 80, ln: ln, jam: 0,
    ways: function (W, way) {
      [23.6, 23.0, 21.8, 20.8].forEach(function (v, k) { W['H' + k] = way('H', 's', [[X0, ln(k)], ['L', X1, ln(k)]], { v: v }); W['H' + k].line = [X0, 1]; });
      [23.4, 22.4, 21.2].forEach(function (v, k) { var z = -3.4 - LW * (k + 0.5); W['O' + k] = way('O', 's', [[X1, z], ['L', X0, z]], { v: v, ramp: true }); W['O' + k].line = [X1, -1]; });
    },
    cyc: [[60, {}, '']], feed: { H0: 6.0, H1: 5.6, H2: 5.6, H3: 6.8, O0: 7.5, O1: 6.6, O2: 8 },
    next: function (k, n) { return k; }, tail: function () { return false; }, room: function () { return 3; },
    // 막힌 자리: 서 있는 것(사고차·순찰차·라바콘·사람)이 차로를 막은 곳
    tick: function (F, dt) {
      var i, k, q, B = F.blk = [[], [], [], []], L = F.cars; for (i = 0; i < F.obstacles.length; i++) { q = F.obstacles[i]; if (q.v > 6) continue; for (k = 0; k < 4; k++) if (Math.abs(q.z - ln(k)) < 1.2 + q.r) B[k].push(q.x); }
      if (F.shut2 !== undefined) B[2].push(F.shut2);   // 둘째 사선을 곧 놓을 자리 — 경광등을 보고 미리 비운다
      F.mer = L.filter(function (c) { return c.want && !c.sh; });
      // 빠른 차: 앞을 늦게 보고 시속 100km 로 달려온다. 경찰관이 천천히 신호를 보내면 늦춘다
      if (F.hotOn) { F.hotT = (F.hotT === undefined ? 3 : F.hotT) - dt; if (F.hotT <= 0) { var u = null; for (i = 0; i < L.length; i++) { q = L[i]; if (q.w.ramp || q.hot || q.sh || q.x > S1 - 90 || q.x < S1 - 230 || +q.k[1] > 1) continue; if (!u || q.x > u.x) u = q; } if (u) { u.hot = 1; F.hotT = 13; F.hots = (F.hots || 0) + 1; } } }
    },
    dist: function (F, l, x) { var B = F.blk ? F.blk[l] : [], b = 1e9, i; for (i = 0; i < B.length; i++) if (B[i] > x - 1 && B[i] < b) b = B[i]; return b - x; },
    see: function (F, c) { var h = c.hue; return F.closed > 2 ? 250 + h * 230 : F.warn ? 150 + h * 110 : 92 + h * 78; },   // 앞이 막힌 것을 알아채고 차로를 바꾸기 시작하는 거리: 아무것도 없을 때 < 경광등 < 라바콘
    clear: function (F, c, l, d) {   // 옮겨 갈 차로에 자리가 있나
      var L = F.cars, i, q, g, near = d < 70 || c.v < 7; for (i = 0; i < L.length; i++) { q = L[i]; if (q === c || q.w.ramp) continue; if (Math.abs(q.z - ln(l)) > 1.9 && q.k !== 'H' + l) continue; g = Math.abs(q.x - c.x) - (q.len + c.len) / 2;
        if (q.x > c.x) { if (g < (near ? 2.2 : 5) + Math.max(0, c.v - q.v) * (near ? 1.3 : 2.4) + c.v * 0.28) return false; }
        else if (g < (near ? 2.4 : 6) + Math.max(0, q.v - c.v) * (near ? 1.7 : 2.8) + q.v * (near ? 0.22 : 0.45)) return false; } return true;
    },
    trap: function (i, q, c) { return q.g === 'pal' && c.x < q.x && c.z + c.wid / 2 > q.z - 0.3 && c.z < 11 && q.x - c.x < 22 + c.v * c.v / 4; },   // 막을 차로에 달려오는 차가 있으면 아직 놓지 않는다
    reroute: function (c, F, A) {
      if (c.w.ramp || c.sh) return; var l = +c.k[1], d = H.dist(F, l, c.x + c.len / 2), L;
      if (l > 0 && d < H.see(F, c)) { c.want = 'H' + (l - 1); if (d > 20 && H.clear(F, c, l - 1, d)) { L = Math.max(12, Math.min(d - 8, c.v * (3.6 + c.hue))); if (L > c.v * 2) { A.shift(c, c.want, L); c.last = F.time(); } } return; }
      // 안쪽으로 몰리면 2차로 차가 1차로로 한 칸 비켜 준다
      if (l === 1 && c.x < 0 && (F.warn || F.closed) && F.time() - (c.last || 0) > 6) for (var i = 0; i < F.mer.length; i++) { var m = F.mer[i], g = m.x - c.x; if (m.want === c.k && g > -4 && g < 30 + c.v * 5) { if (H.clear(F, c, 0, 200)) { A.shift(c, 'H0', Math.max(18, c.v * 4.2)); c.last = F.time(); } return; } }
      c.want = null;   // 현장을 지나면 빈 오른쪽 차로로 천천히 돌아간다
      if (c.x > 22 && l < 3 && c.v > 9 && F.time() - (c.last || 0) > 4 && c.hue * 3 < 3 - l && H.clear(F, c, l + 1, 200)) { A.shift(c, 'H' + (l + 1), c.v * 4.4); c.last = F.time(); }
    },
    cap: function (c, F) {
      if (c.w.ramp) return 99; var v = 99, i, m, g, x = c.x, slow = F.hold === 'slow';
      function to(vt, x0) { v = Math.min(v, x < x0 ? Math.sqrt(vt * vt + 2 * 0.9 * (x0 - x)) : vt); }   // x0 까지 부드럽게 늦춘다
      if (c.hot && slow && x > S1 - 60 && x < -60) c.hot = 2; if (c.hot === 1 && x < 12) { if (x > -60 && !c.miss) { c.miss = 1; F.miss = (F.miss || 0) + 1; } return 99; } if (c.hot === 2 && x > -60 && !c.miss) { c.miss = 1; F.okHot = (F.okHot || 0) + 1; }
      if (x < 14) { if (F.closed > 2) { to(16.7, S1 - 10); if (slow) to(14.4, S2); } else if (F.warn) to(17.5, -170); else to(18.5, -45); }
      if (c.want && !c.sh) { g = H.dist(F, +c.k[1], x + c.len / 2); if (g < 200) v = Math.min(v, Math.sqrt(Math.max(0, 2 * 1.5 * (g - 23)))); }   // 못 옮겼으면 막힌 자리 23m 앞에서 기다린다(바짝 붙으면 옮길 길이가 없다)
      // 비켜 주기: 앞에서 들어오려는 차에게 한 번은 자리를 낸다(번갈아)
      for (i = 0; i < (F.mer || []).length; i++) { m = F.mer[i]; if (m.want !== c.k) continue; g = m.x - c.x - (m.len + c.len) / 2; if (g < -2 || g > 12 + c.v * 1.5 || H.dist(F, +m.k[1], m.x) > 130) continue; if (c.gv !== undefined && c.gv !== m.id) continue; if (m.gy !== undefined && m.gy !== c.id && F.cars.some(function (q) { return q.id === m.gy && q.x < m.x; })) continue; c.gv = m.id; m.gy = c.id; v = Math.min(v, Math.max(2.2, m.v + (g < 4 ? -1.5 : 0.8))); break; }
      return v;
    },
    // 라바콘 개수 = 순찰차 3대의 보유량 × 차 속도(js/cone-rule.js · 소유자 2026-12-26). 시속 80km 부터 가진 것을 다 놓으므로 낮과 밤 모두 45개: 첫 사선 16(4차로) · 둘째 사선 16(3차로) · 옆줄 13, 간격은 모두 10~12m
    CARS: 3, kmh: function () { return Math.round(this.KMH * (this.night === true ? 1.07 : 1)); },
    coneN: function () { return TG.ConeRule.count(this.CARS, this.kmh(), 2); },
    cones: function () {
      var L = [], k, z4 = 13.75, z3 = 10.5, z2 = 7.0, sp = TG.ConeRule.split(this.coneN(), 2, 16), a = sp[0] - 1, b = sp[1], c = sp[2]; for (k = 0; k <= a; k++) L.push({ x: S1 + 175 * k / a, z: z4 + (z3 - z4) * k / a + (k > 0 && k < a ? jt(k) : 0), g: 'me' });
      for (k = 1; k <= b; k++) L.push({ x: S2 + 175 * k / b, z: z3 + (z2 - z3) * k / b + (k < b ? jt(k + 2) : 0), g: 'pal' }); for (k = 1; k <= c; k++) L.push({ x: -D + 130 * k / c - 6, z: z2 + jt(k + 1) * 0.4, g: 'pal' }); return L;
    },
    // 사고차 두 대(앞바퀴가 꺾여 굴러가지 않는다): 차들이 보는 자리
    wreck: [{ type: 'sedan', x: 2.2, z: 11.95, h: Math.PI / 2 + 0.10 }, { type: 'suv', x: 8.4, z: 12.35, h: Math.PI / 2 - 0.16 }],
    solid: function () { var o = []; H.wreck.forEach(function (w) { [-1.5, 0, 1.5].forEach(function (a) { o.push({ x: w.x + Math.sin(w.h) * a, z: w.z + Math.cos(w.h) * a, r: 0.95, v: 0, wreck: true }); }); }); return o; },
    // 재는 값: 급하게 줄인 차 · 사고 옆을 지나는 빠르기 · 지나간 차
    meter: function (F) {
      var M = { t: 0, hard: 0, pass: 0, sum: 0, n: 0, min: 99 }, seen = {}, by = {}; M.step = function (dt) { M.t += dt; F.cars.forEach(function (c) { if (c.w.ramp) return; if (!c.hot && c.a < -3.4 && c.x > S1 - 200 && c.x < 0 && !seen[c.id]) { seen[c.id] = 1; M.hard++; } if (c.x > 5 && by[c.id] === 0) { by[c.id] = 1; M.pass++; M.sum += c.v * 3.6; M.n++; } else if (c.x < 5 && by[c.id] === undefined) by[c.id] = 0; }); };
      M.out = function () { var m = Math.max(1, M.t) / 60; return { hard: M.hard / m, pass: M.pass / m, kmh: M.n ? M.sum / M.n : 0 }; }; return M;
    }
  };
  // 밤(v0.10.200): 차는 절반 아래로 줄고 조금 더 빠르다(그림 — 실제 통행량을 잰 값이 아니다). 나머지 셈은 낮과 같다
  H.night = Object.assign({}, H, { night: true, feed: { H0: 13, H1: 11.5, H2: 11.5, H3: 14, O0: 16, O1: 14, O2: 17 },
    ways: function (W, way) { H.ways(W, function (a, b, c, o) { return way(a, b, c, Object.assign({}, o, { v: o.v * 1.07 })); }); } });
})();
