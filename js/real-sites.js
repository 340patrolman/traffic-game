/* 🗺 실제처럼 근무(v0.10.198) — 유입 조절 나머지 자리: 반포대교 쪽(north) · 백화점 앞(store) · 고속터미널사거리(terminal).
   여기에는 **자리마다 다른 것**만 있다: 차가 가는 길, 신호, 차 대수, 라바콘 자리, 순찰차·경찰관 자리, 세는 값.
   사실(소유자 2026-12-25·26 · data/laws.json show.inflow.field): 어느 차로를 어떻게 막는지, 사선, 정지선 앞 3개, 폭증하면 좌회전 2개 차로 차단.
   그림(실제와 다를 수 있음): 신호 초 · 차 대수 · 라바콘 개수와 간격 · 경찰관과 순찰차 자리 · 우회전 방향 · 막힌 차가 옆 직진 차로로 붙는 것.
   좌표는 js/real-flow.js 와 같다: (x, z) = 동쪽 x m · 남쪽 z m. */
(function () {
  var LW = 3.3;
  function ln(k) { return LW / 2 + LW * k; }
  // 나갈 자리: 건너편 차로들에 몇 대가 더 들어갈 수 있나(이미 교차로를 건너는 차는 뺀다). dir 'E' 동쪽 · 'S' 남쪽
  function exitRoom(F, dir, lanes, from, len, coming) {
    var n = 0; lanes.forEach(function (q) {
      var r = len, go = 0; F.cars.forEach(function (c) { if (c.w.ramp) return; var a = dir === 'E' ? c.x : c.z, b = dir === 'E' ? c.z : c.x, f = dir === 'E' ? c.fx : c.fz; if (f > 0.7 && Math.abs(b - q) < 1.6 && a > from - 2 && c.v < 5) r = Math.min(r, a - c.len / 2 - 0.35 * c.v * c.v); if (coming(c, q)) go++; });
      n += Math.max(0, (r - from) / 6.6 - go); }); return Math.max(0, Math.min(3, n));
  }
  var S = TG.RealSites = {};

  // ───── 반포대교 쪽: 삼호가든으로 가는 좌회전 2개 차로를 양쪽 라바콘으로 살짝 좁혀 서행 ─────
  S.north = {
    jam: 0.62,
    ways: function (W, way, lane, RUN, L) {
      // 라바콘 사이로 지나는 길(안쪽으로 25cm·20cm 비켜) — 라바콘 사이 폭 5.75m
      [-4.9, -7.75].forEach(function (x, k) { var x0 = -4.65 - L * k; W['Nn' + k] = way('N', 'l', [[x0, -RUN], ['L', x0, -106], ['S', x, -90], ['L', x, -20], ['C', 23, lane(3 + k), 1, 0], ['L', RUN, lane(3 + k)]], { ind: [[-RUN, 'L']], v: 12 }); });
      // 길가에 세운 순찰차를 지나서 바깥 차로로 나온다
      W.N4 = way('N', 's', [[-14.55, -RUN], ['L', -14.55, -66], ['S', -17.85, -40], ['L', -17.85, RUN]]);
    },
    cyc: [[11, { W: 'greenLeft' }, 'S'], [3, { W: 'yellowLeft' }, 'S'], [3, { W: 'redLeft' }, 'S'], [3, { W: 'yellow' }, 'S'], [8, { E: 'green' }, 'S'], [3, { E: 'yellow' }, ''], [20, { N: 'greenLeft' }, ''], [3, { N: 'yellowLeft' }, ''], [27, { N: 'green', S: 'green' }, 'WE'], [3, { N: 'yellow', S: 'yellow' }, '']],
    feed: { Nl0: 4.4, Nl1: 4.4, N2: 8, N3: 9, N4: 11, W3: 15, W4: 16, W4b: 26, Wl0: 26, Wl1: 26, Wl2: 34, E0: 8, E1: 8, S0: 9 },
    next: function (k, closed) { return closed >= 4 && (k === 'Nl0' || k === 'Nl1') ? 'Nn' + k[2] : k; },
    reroute: function (c, F, A) { if (F.closed >= 2 && /^Nl/.test(c.k) && c.z < -34 && !c.sh) A.shift(c, 'Nn' + c.k[2], Math.max(8, c.v * 1.6)); },
    cap: function (c, F) { return F.closed >= 4 && c.w.arm === 'N' && c.w.turn === 'l' && c.z > -100 && c.z < -26 ? 3.6 : 99; },
    held: function (c) { return c.w.arm === 'N' && c.w.turn === 'l'; },
    tail: function (c) { return c.w.arm === 'N' && c.w.turn === 'l'; },
    room: function (F) { return exitRoom(F, 'E', [11.55, 14.85], 20.5, 62, function (c, z) { return c.w.arm === 'N' && c.w.turn === 'l' && c.z > -27 && c.x < 24 && Math.abs((/0$/.test(c.k) ? 11.55 : 14.85) - z) < 1; }); },
    cones: function () { var L = [], i, z = [-96, -86, -77.5, -69, -60.5, -52, -43.5, -34]; for (i = 0; i < 8; i++) L.push({ x: i ? -3.45 : -2.7, z: z[i], g: 'me' }); for (i = 0; i < 8; i++) L.push({ x: i ? -9.2 : -9.75, z: z[i], g: 'pal' }); return L; }
  };

  // ───── 백화점 앞: 우회전해 나온 차가 대기줄과 엉키지 않고 앞 사거리로 빠질 자리를 사선으로 만든다 ─────
  S.store = {
    ways: function (W, way, lane, RUN) {
      delete W.S3; delete W.Er; var IN = [['C', 33, -170, 1, 0], ['L', 60, -170]];
      W.Qa = way('S', 's', [[lane(3), RUN], ['L', lane(3), -30], ['S', lane(4), -62], ['L', lane(4), -118], ['S', lane(5), -146], ['L', lane(5), -156]].concat(IN), { ind: [[-RUN, 'R']] });
      W.Qb = way('S', 's', [[lane(3), RUN], ['L', lane(3), -34], ['S', lane(5), -84], ['L', lane(5), -156]].concat(IN), { ind: [[-RUN, 'R']] });
      W.Qn = way('S', 's', [[lane(3), RUN], ['L', lane(3), 24], ['S', lane(2), -14], ['L', lane(2), -92], ['S', lane(5), -140], ['L', lane(5), -156]].concat(IN), { ind: [[-RUN, 'R']] });
      W.R = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 14.85, -57, 0, -1], ['L', 14.85, -70], ['S', lane(2), -112], ['L', lane(2), -RUN]], { v: 11, ind: [[-RUN, 'R']] });
      W.Rn = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 14.85, -57, 0, -1], ['L', 14.85, -RUN]], { v: 11, ind: [[-RUN, 'R']] });
    },
    cyc: [[14, { W: 'greenLeft' }, 'S'], [3, { W: 'yellowLeft' }, 'S'], [4, { W: 'redLeft' }, 'S'], [3, { W: 'yellow' }, 'S'], [12, { E: 'green' }, 'S'], [3, { E: 'yellow' }, ''], [6, { N: 'greenLeft' }, ''], [3, { N: 'yellowLeft' }, ''], [30, { N: 'green', S: 'green' }, 'WE'], [3, { N: 'yellow', S: 'yellow' }, '']],
    feed: { Qa: 5.4, Qb: 5.4, R: 4.2, S0: 7, S1: 7, S2: 9, W3: 14, W4: 15, W4b: 30, Wl0: 24, Wl1: 24, Wl2: 34, S3: 1e9, Er: 1e9 },
    next: function (k, closed) { return closed >= 4 ? (k === 'R' ? 'Rn' : k === 'Qa' || k === 'Qb' ? 'Qn' : k) : k; },
    reroute: function (c, F, A) { if (F.closed < 3 || c.sh) return; if (c.k === 'R' && c.z > -64) A.swap(c, 'Rn'); else if ((c.k === 'Qa' || c.k === 'Qb') && c.z > 27) A.shift(c, 'Qn', 8); },
    cap: function (c, F) { return c.k[0] === 'Q' && c.z < (F.closed >= 4 ? -138 : -122) ? (F.closed >= 4 ? 3.4 : 0.9) : 99; },
    held: function (c) { return c.k[0] === 'Q'; },
    tail: function (c) { return c.w.arm === 'S'; },
    room: function (F) { var n = 0; F.cars.forEach(function (c) { if (c.k[0] === 'Q' && c.z < 27 && c.z > -150) n++; }); return Math.max(0, Math.min(3, (9 - n) / 2)); },
    trap: function (i, q, c) { return c.k[0] === 'Q' && c.k !== 'Qn' && c.z < 27.5 && c.z > q.z - 4; },
    cones: function () { var L = [], i; for (i = 0; i < 8; i++) L.push({ x: 10.15 + 3.0 * i / 7, z: -31 - 29 * i / 7, g: 'me' }); for (i = 0; i < 5; i++) L.push({ x: 13.2, z: -65.4 - 5.4 * i, g: i < 3 ? 'me' : 'pal' }); return L; }
  };
})();
