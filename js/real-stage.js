/* 🏙 실제처럼 근무(v0.10.196) — 서울성모병원 사거리 무대.
   사실: 차로 자리·접근로 모양(js/inflow.js 와 같은 값 — 소유자가 본 배치), 큰 건물의 자리와 윤곽(OSM), 사평지하차도가 밑으로 지난다는 것.
   설계값(그림): 층수가 없는 건물의 높이, 외벽 모양, 길가 낮은 상가(간판은 업종 이름만), 나무·가로등 자리, 순찰차 세우는 자리(길가 만), 지하차도 들머리 길이. */
TG.RealStage = function (L, kind, entry) {
  var GT = kind === 'gt', BLD = GT ? TG.RealSiteGT.b : TG.RealSite.b;   // gt = 고속터미널사거리(v0.10.198): 건물 자리·윤곽은 OSM, 가운데 고가는 실제로 있는 것(기둥 자리·차로 자리는 그림)
  var T3 = THREE, S = L.scene, LW = 3.3, STOP = 28, FAR = 340, low = L.q === 'low', self = this, WH = 0xe9e7df, YL = 0xd9a021;
  self.poles = [];   // 기둥·나무 밑동 자리 — tools/pole-audit.js 가 차도에 서 있지 않은지 잰다(소유자 2026-12-26)
  // ───────── 형상 모으기 ─────────
  var KIT = TG.RealKit(L), Geo = KIT.Geo, face = KIT.face, shops = KIT.shops, lobby = KIT.lobby, crown = KIT.crown; KIT.onPole = function (p) { self.poles.push(p); };
  function put(geo, mt, o) { o = o || {}; if (!geo.n) return null; var m = new T3.Mesh(geo.build(), mt); m.userData.st = true; m.userData.noBake = !!o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; S.add(m); return m; }
  self.Geo = Geo;

  // ───────── 길가 선(차도와 보도의 경계) ─────────
  function arc(cx, cz, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; }
  var PI = Math.PI, EDGE = {
    SW: [[-FAR, 20.3], [-111, 20.3], [-105.5, 23.3], [-82, 23.3], [-76.5, 20.3]].concat(arc(-34, 34.1, 13.8, -PI / 2, 0, 12), [[-20.2, FAR]]),
    SE: [[17, FAR]].concat(arc(31, 31, 14, PI, PI * 1.5, 12), [[FAR, 17]]),
    NE: [[FAR, -20.3], [54, -20.3]].concat((function () { var o = []; for (var i = 1; i <= 14; i++) { var t = i / 14, u = 1 - t; o.push([u * u * 54 + 2 * u * t * 23 + t * t * 20.4, u * u * -20.3 + 2 * u * t * -23 + t * t * -56]); } return o; })(), [[20.4, -FAR]]),
    NW: [[-20.2, -FAR]].concat(arc(-26.2, -23, 6, 0, PI / 2, 8), [[-FAR, -17]])
  };
  if (GT) EDGE = {   // 남북 47m(가운데 고가 밑 포함) · 동서 27.6m — js/inflow.js 와 같은 값(그림)
    SW: [[-FAR, 13.8]].concat(arc(-31.5, 21.8, 8, -PI / 2, 0, 10), [[-23.5, FAR]]), SE: [[23.5, FAR]].concat(arc(31.5, 21.8, 8, PI, PI * 1.5, 10), [[FAR, 13.8]]),
    NE: [[FAR, -13.8]].concat(arc(31.5, -21.8, 8, PI / 2, PI, 10), [[23.5, -FAR]]), NW: [[-23.5, -FAR]].concat(arc(-31.5, -21.8, 8, 0, PI / 2, 10), [[-FAR, -13.8]])
  };
  self.EDGE = EDGE;
  L.deck = GT ? [7.4, 6.35, 8.8] : null;
  // 기둥 자리는 늘 연석에서 c m 넘게 안쪽 보도에: 차도 쪽이거나 연석에 붙으면 가장 가까운 연석에서 보도 쪽으로 밀어 놓는다
  function curb(x, z, c, on) {
    var best = null; Object.keys(EDGE).forEach(function (k) { var P = EDGE[k]; for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(x - qx, z - qz), l = Math.sqrt(l2), n = [-dz / l, dx / l]; if (!best || d < best.d) best = { d: d, x: qx, z: qz, n: n, s: (x - qx) * n[0] + (z - qz) * n[1] }; } });
    if (!on && best.s >= c && best.d >= c) return [x, z]; return [best.x + best.n[0] * c, best.z + best.n[1] * c];
  }
  // 그려진 바닥(v0.10.212): inside = 연석에서 보도 쪽으로 들어온 거리(차도면 음수) · floorAt = 그 자리의 높이 · stand = 횡단보도 앞, 연석에서 0.6m 안쪽 보도에 서는 자리
  function inside(x, z) {
    var bd = 1e9, s = -1; for (var k in EDGE) { var P = EDGE[k]; for (var i = 0; i < P.length - 1; i++) { var a = P[i], dx = P[i + 1][0] - a[0], dz = P[i + 1][1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.hypot(ex, ez); if (d < bd) { bd = d; s = ez * dx - ex * dz; } } }
    return s >= 0 ? bd : -bd;
  }
  self.floorAt = function (x, z) { var d = inside(x, z); return d < 0 ? 0 : d > 5.52 ? 0.13 : 0.15; };
  self.stand = function (ax, at, side) { for (var v = 12; v < 40; v += 0.1) if (inside(ax === 'z' ? at : side * v, ax === 'z' ? side * v : at) >= 0.6) break; return side * v; };
  function inEntry(x, z) { return !!entry && x > entry.x0 && x < entry.x2 && z > entry.z0 - 1 && z < entry.z1 + 1; }   // 진출입로에는 가로수·가로등을 세우지 않는다
  function offs(P, d) { return P.map(function (p, i) { var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t0 = [p[0] - a[0], p[1] - a[1]], t1 = [b[0] - p[0], b[1] - p[1]], l0 = Math.hypot(t0[0], t0[1]) || 1, l1 = Math.hypot(t1[0], t1[1]) || 1; if (i === 0) { t0 = t1; l0 = l1; } if (i === P.length - 1) { t1 = t0; l1 = l0; } var n0 = [-t0[1] / l0, t0[0] / l0], n1 = [-t1[1] / l1, t1[0] / l1], nx = n0[0] + n1[0], nz = n0[1] + n1[1], q = nx * n0[0] + nz * n0[1]; return [p[0] + nx / q * d, p[1] + nz / q * d]; }); }   // + = 보도 쪽(진행 방향 왼손 쪽)
  function band(G, P, d0, d1, y, us) { var A = offs(P, d0), B = offs(P, d1); for (var i = 0; i < P.length - 1; i++) G.flat([A[i], A[i + 1], B[i + 1], B[i]], y, null, us); }
  function wall(G, P, d, y0, y1) { var A = offs(P, d), s = 0; for (var i = 0; i < A.length - 1; i++) { var l = Math.hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]); G.quad([A[i + 1][0], y0, A[i + 1][1]], [A[i][0], y0, A[i][1]], [A[i][0], y1, A[i][1]], [A[i + 1][0], y1, A[i + 1][1]], [s + l, y0, s, y1]); s += l; } }

  // ───────── 땅 ─────────
  (function ground() {
    var rd = new Geo(), wk = new Geo(), cb = new Geo(), gs = new Geo(), pz = new Geo(), ns = function (off, sg) { return function (x) { return [(sg * x - off) / LW, 1]; }; }, ew = function (off, sg) { return function (x, z) { return [(sg * z - off) / LW, 2]; }; };
    // 차도: 남북 · 동서 · 가운데(바퀴 자국은 차로에 맞춘다)
    if (GT) {
      rd.rect(0, -FAR, 23.5, -13.8, 0, ns(3, 1), 4); rd.rect(-23.5, -FAR, 0, -13.8, 0, ns(3, -1), 4); rd.rect(0, 13.8, 23.5, FAR, 0, ns(3, 1), 4); rd.rect(-23.5, 13.8, 0, FAR, 0, ns(3, -1), 4);
      [[-FAR, -23.5], [23.5, FAR]].forEach(function (q) { rd.rect(q[0], 0, q[1], 13.8, 0, ew(0, 1), 4); rd.rect(q[0], -13.8, q[1], 0, 0, ew(0, -1), 4); }); rd.rect(-23.5, -13.8, 23.5, 13.8, 0, null, 4);
      Object.keys(EDGE).forEach(function (k) { var P = EDGE[k], c = [k[1] === 'W' ? -23.5 : 23.5, k[0] === 'S' ? 13.8 : -13.8]; for (var i = 1; i < P.length - 2; i++) rd.flat([c, P[i], P[i + 1]], 0, null, 4); });
    } else {
    rd.rect(0, -FAR, 20.4, -20.3, 0, ns(0, 1), 4); rd.rect(-20.2, -FAR, 0, -20.3, 0, ns(3, -1), 4); rd.rect(0, 20.3, 17, FAR, 0, ns(0, 1), 4); rd.rect(-20.2, 20.3, 0, FAR, 0, ns(9.6, -1), 4);
    rd.rect(-75, 0, -20.2, 20.3, 0, ew(0, 1), 4); rd.rect(-FAR, 7, -75, 20.3, 0, ew(0, 1), 4); rd.rect(-75, -17, -20.2, 0, 0, ew(9.9, -1), 4); rd.rect(-FAR, -17, -75, -7, 0, ew(9.9, -1), 4);
    rd.rect(20.4, 0, 75, 17, 0, ew(9.9, 1), 4); rd.rect(75, 7, FAR, 17, 0, ew(9.9, 1), 4); rd.rect(20.4, -20.3, 75, 0, 0, ew(9.9, -1), 4); rd.rect(75, -20.3, FAR, -7, 0, ew(9.9, -1), 4);
    rd.rect(-20.2, -20.3, 20.4, 20.3, 0, null, 4);
    Object.keys(EDGE).forEach(function (k) { var P = EDGE[k], c = k === 'SW' ? [-20.2, 20.3] : k === 'SE' ? [17, 17] : k === 'NE' ? [20.4, -20.3] : [-20.2, -17], i; for (i = 1; i < P.length - 2; i++) { if (k === 'SW' && P[i][0] < -70) continue; rd.flat([c, P[i], P[i + 1]], 0, null, 4); } });
    rd.flat([[-111, 20.3], [-76.5, 20.3], [-82, 23.3], [-105.5, 23.3]], 0, null, 4); rd.rect(17, 17, 20.4, 20.3, 0, null, 4); rd.rect(-20.2, -20.3, -20.19, -17, 0, null, 4);
    }
    // 보도 · 경계석 · 뒤쪽 땅
    Object.keys(EDGE).forEach(function (k) { var P = EDGE[k]; band(cb, P, 0, 0.18, 0.15, 1); wall(cb, P, 0, -0.02, 0.15); band(wk, P, 0.18, 5.4, 0.15, 2.4); band(cb, P, 5.4, 5.52, 0.155, 0.62); var B = offs(P, 5.52), c = k === 'SW' ? [-FAR - 6, FAR] : k === 'SE' ? [FAR + 6, FAR] : k === 'NE' ? [FAR + 6, -FAR] : [-FAR - 6, -FAR], G = k === 'NW' ? gs : k === 'SW' ? pz : k === 'NE' ? pz : pz; for (var i = 0; i < B.length - 1; i++) G.flat([c, B[i], B[i + 1]], 0.13, null, k === 'NW' ? 5 : 3); });
    // 백화점 진출입로(v0.10.212): 연석을 낮춘 경사 → 보도 위 포장. 높이는 js/real-flow.js 의 차와 같은 값(js/real-sites.js entry). 자리와 모양은 그림
    if (entry) { var e = entry, ys = function (u) { return 0.004 + (e.h - 0.004) * u * u * (3 - 2 * u); }; for (var q = 0; q < 6; q++) { var xa = e.x0 + (e.x1 - e.x0) * q / 6, xb = e.x0 + (e.x1 - e.x0) * (q + 1) / 6, ya = ys(q / 6), yb = ys((q + 1) / 6); rd.quad([xa, ya, e.z1], [xb, yb, e.z1], [xb, yb, e.z0], [xa, ya, e.z0], [xa / 4, e.z1 / 4, xb / 4, e.z0 / 4]); } rd.rect(e.x1, e.z0, 28, e.z1, e.h, null, 4); rd.rect(28, e.z0, e.x2, e.z0 + 8, e.h, null, 4); }
    // 병원·백화점 앞 잔디와 화단
    (GT ? [[29.5, 31.2, 28, 44], [-31, -29.3, -110, -30]] : [[30, 60, 24, 29.5], [66, 110, 24, 31], [24, 28, 44, 90], [24, 27.5, 96, 150], [27, 29, -96, -62], [-60, -31, 40, 62], [-31, -26.5, 66, 130]]).forEach(function (b) { gs.rect(b[0], b[2], b[1], b[3], 0.24, null, 5); cb.box(b[0] - 0.12, b[1] + 0.12, 0, 0.27, b[2] - 0.12, b[2], 1); cb.box(b[0] - 0.12, b[1] + 0.12, 0, 0.27, b[3], b[3] + 0.12, 1); cb.box(b[0] - 0.12, b[0], 0, 0.27, b[2], b[3], 1); cb.box(b[1], b[1] + 0.12, 0, 0.27, b[2], b[3], 1); });
    var far = new Geo(); far.rect(-1400, -1400, 1400, -FAR, -0.05, null, 6); far.rect(-1400, FAR, 1400, 1400, -0.05, null, 6); far.rect(-1400, -FAR, -FAR, FAR, -0.05, null, 6); far.rect(FAR, -FAR, 1400, FAR, -0.05, null, 6);
    put(rd, L.road(), { flat: true }); put(wk, L.paver([176, 170, 160], 1), { flat: true }); put(pz, L.paver([165, 158, 150], 2), { flat: true }); put(gs, L.grass(), { flat: true }); put(far, L.grass(), { flat: true }); put(cb, L.concrete(0xcfccc4), { flat: true });
    // 점자블록: 횡단보도 앞
    var tc = L.canvas(128), g = tc.getContext('2d'); g.fillStyle = '#d9b02c'; g.fillRect(0, 0, 128, 128); for (var i = 0; i < 6; i++) for (var j = 0; j < 6; j++) { g.fillStyle = '#b98f1c'; g.beginPath(); g.arc(12 + i * 21, 13 + j * 21, 6.6, 0, 7); g.fill(); g.fillStyle = '#ecc84a'; g.beginPath(); g.arc(11 + i * 21, 11.4 + j * 21, 5.4, 0, 7); g.fill(); } g.strokeStyle = 'rgba(60,45,10,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
    var tk = new Geo(); (GT ? [[-24.4, -23.8, -26, -22], [23.8, 24.4, -26, -22], [-24.4, -23.8, 22, 26], [23.8, 24.4, 22, 26], [-36, -32, -14.7, -14.1], [-36, -32, 14.1, 14.7], [32, 36, -14.7, -14.1], [32, 36, 14.1, 14.7]] : [[-26, -22, -17.75, -17.15], [-26, -22, 25.2, 25.8], [-26, -25.4, 22, 26], [18.1, 18.7, 22, 26.5], [22, 26, 18.1, 18.7], [-20.95, -20.35, -26, -22], [22, 26, -24.4, -23.8]]).forEach(function (b) {   // 연석을 따라 0.3~0.9m 안쪽 보도에(모퉁이가 둥근 자리에서 차도로 나가지 않게)
      var v = b[3] - b[2] > b[1] - b[0], n = Math.round((v ? b[3] - b[2] : b[1] - b[0]) / 0.5), A = [], B = []; for (var i = 0; i <= n; i++) { var x = v ? (b[0] + b[1]) / 2 : b[0] + (b[1] - b[0]) * i / n, z = v ? b[2] + (b[3] - b[2]) * i / n : (b[2] + b[3]) / 2; A.push(curb(x, z, 0.3, 1)); B.push(curb(x, z, 0.9, 1)); }
      for (i = 0; i < n; i++) if (Math.hypot(A[i][0] - A[i + 1][0], A[i][1] - A[i + 1][1]) < 1.5) tk.flat([A[i], A[i + 1], B[i + 1], B[i]], 0.158, null, 0.6); });
    put(tk, L.mat({ map: L.tex(tc), roughness: 0.8 }, { ground: true, key: 'gstd' }), { flat: true });
  })();

  // ───────── 노면 표시 ─────────
  (function marks() {
    var p = new Geo(), y = new Geo(), Y0 = 0.006;
    function line(G, a, b, w) { var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; G.flat([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], Y0); }
    function dash(G, a, b, w, on, off) { var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / (on + off)), m = function (t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }; for (var i = 0; i < n; i++) line(G, m(i * (on + off) / l), m((i * (on + off) + on) / l), w); }
    function hatch(G, x0, z0, x1, z1, gap, w) { var W = x1 - x0, H = z1 - z0, tall = H > W, l = tall ? H : W, B = tall ? W : H; for (var q = 0; q < l - B * 0.6; q += gap) { var b = Math.min(l, q + B), t = (b - q) / B; line(G, tall ? [x0, z0 + q] : [x0 + q, z0], tall ? [x0 + W * t, z0 + b] : [x0 + b, z0 + H * t], w); } line(G, [x0, z0], [x0, z1], 0.15); line(G, [x1, z0], [x1, z1], 0.15); line(G, [x0, z0], [x1, z0], 0.15); line(G, [x0, z1], [x1, z1], 0.15); }
    function arrow(cx, cz, h, kind) {   // 노면 화살표 5m — 가는 방향으로 길쭉하게
      var f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], W = function (a, b) { return [cx + f[0] * a + r[0] * b, cz + f[1] * a + r[1] * b]; }, k = kind === 'r' ? 1 : -1;
      if (kind === 's') { p.flat([W(-2.5, -0.09), W(-2.5, 0.09), W(1.0, 0.09), W(1.0, -0.09)], Y0); p.flat([W(0.9, -0.42), W(0.9, 0.42), W(2.6, 0)], Y0); return; }
      p.flat([W(-2.5, -0.09), W(-2.5, 0.09), W(0.55, 0.09), W(0.55, -0.09)], Y0); p.flat([W(0.5, -0.09 * k), W(0.5, 0.09 * k), W(1.15, k * 0.62), W(1.45, k * 0.62)], Y0); p.flat([W(0.55, k * 0.56), W(1.95, k * 0.56), W(1.35, k * 1.32)], Y0);
    }
    function lanes(n, from) { var a = []; for (var i = 0; i < n; i++) a.push((from || 0) + LW / 2 + LW * i); return a; }
    function arm(d, o) {   // d: 0 북쪽 접근로(남쪽으로 들어옴) 1 서 2 남 3 동
      var h = [0, PI / 2, PI, -PI / 2][d], f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], W = function (b, l) { return [-f[0] * b + r[0] * l, -f[1] * b + r[1] * l]; }, i0 = o.inn[0] - LW / 2, i1 = o.inn[o.inn.length - 1] + LW / 2, u0 = o.outs[0] - LW / 2, u1 = o.outs[o.outs.length - 1] + LW / 2, pk = o.pocket || 0, k, q, x, ST = o.stop || STOP, cw = o.cw || 22;
      line(p, W(ST + 0.25, i0 + 0.1), W(ST + 0.25, i1 - 0.1), 0.5);
      for (q = o.z0; q < o.z1; q += 1.0) p.flat([W(cw + 4, q), W(cw + 4, q + 0.5), W(cw, q + 0.5), W(cw, q)], Y0);            // 횡단보도
      for (k = 1; k < o.inn.length; k++) { x = o.inn[k] - LW / 2; q = k < pk ? 74 : FAR; line(p, W(ST + 0.5, x), W(ST + 40, x), 0.13); if (q > ST + 44) dash(p, W(ST + 43, x), W(q, x), 0.13, 3, 5); }
      for (k = 1; k < o.outs.length; k++) dash(p, W(ST + 1, -(o.outs[k] - LW / 2)), W(FAR, -(o.outs[k] - LW / 2)), 0.13, 3, 5);
      if (o.curb) line(y, W(o.curb, i1 + 0.12), W(FAR, i1 + 0.12), 0.12); line(y, W(o.curbO || 32, -(u1 + 0.12)), W(FAR, -(u1 + 0.12)), 0.12);
      if (i0 + u0 < 0.7) { line(y, W(ST, 0.13), W(FAR, 0.13), 0.12); line(y, W(ST, -0.13), W(FAR, -0.13), 0.12); }
      o.arrows.forEach(function (a, i) { [ST + 8, ST + 32].forEach(function (b) { if (b > 74 && i < pk) return; var c = W(b, o.inn[i]); arrow(c[0], c[1], h, a); }); });
    }
    // 횡단보도 줄은 차도 폭 전체: 접근로 오른쪽 + 쪽으로 z0~z1
    if (GT) {
      [0, 2].forEach(function (d) { arm(d, { inn: lanes(6, 3), outs: lanes(5, 3), arrows: ['l', 'l', 's', 's', 's', 'r'], z0: -22.8, z1: 22.6, curb: 34, curbO: 34 }); });
      [1, 3].forEach(function (d) { arm(d, { inn: lanes(4), outs: lanes(4), arrows: ['l', 's', 's', 'r'], z0: -13.2, z1: 13, stop: 38, cw: 32, curb: 44, curbO: 44 }); });
      hatch(y, -2.8, -FAR, 2.8, -29, 4.4, 0.22); hatch(y, -2.8, 29, 2.8, FAR, 4.4, 0.22);
    } else {
    arm(0, { inn: lanes(5, 3), outs: lanes(6), arrows: ['l', 'l', 's', 's', 's'], z0: -22.4, z1: 19.6, curb: 34 });
    arm(2, { inn: lanes(5), outs: lanes(3, 9.6), arrows: ['s', 's', 's', 's', 'r'], z0: -23.8, z1: 18.2, curb: 40, curbO: 38 });
    arm(1, { inn: lanes(6), outs: lanes(2, 9.9), pocket: 4, arrows: ['l', 'l', 'l', 's', 's', 'r'], z0: -16.6, z1: 24, curb: 116, curbO: 32 });
    arm(3, { inn: lanes(3, 9.9), outs: lanes(2, 9.9), arrows: ['s', 's', 'r'], z0: -18.6, z1: 22.4, curb: 58, curbO: 36 });
    line(y, [-76, 20.42], [-35, 20.42], 0.12); for (var bq = 0; bq < 6; bq++) line(p, [-105.2 + bq * 4.6 + 0.0, 20.5], [-103.2 + bq * 4.6, 20.5], 0.13);
    hatch(y, -2.8, -FAR, -0.2, -29, 3.6, 0.2); hatch(y, -9.4, 29, -0.2, 90, 5, 0.26); hatch(y, -74, -9.6, -29, -0.3, 5, 0.26); hatch(y, 29, -9.6, 74, 9.6, 6, 0.3); hatch(y, -FAR, 7.7, -76, 12.9, 5, 0.26); hatch(y, 76, 7.7, FAR, 9.6, 5, 0.22); hatch(p, 24, -31, 34, -23.5, 2.2, 0.3);
    }
    // 정차금지지대
    (function () { var e0 = GT ? -21 : -19, s0 = GT ? -12.5 : -16, e1 = GT ? 21 : 16, s1 = GT ? 12.5 : 19, g = 4.2, n = Math.ceil((e1 - e0 + s1 - s0) / g); for (var i = 1; i < n; i++) { var c = i * g, a = [e0 + Math.min(c, e1 - e0), s0 + Math.max(0, c - (e1 - e0))], b = [e0 + Math.max(0, c - (s1 - s0)), s0 + Math.min(c, s1 - s0)]; line(p, a, b, 0.14); line(p, [e0 + e1 - a[0], a[1]], [e0 + e1 - b[0], b[1]], 0.14); } [[e0, s0, e1, s0], [e1, s0, e1, s1], [e1, s1, e0, s1], [e0, s1, e0, s0]].forEach(function (q) { line(p, [q[0], q[1]], [q[2], q[3]], 0.18); }); })();
    // 좌회전 유도선
    function guide(k) { var P = [], i, a = [-28, LW / 2 + LW * k + LW / 2], c = [LW * (k + 1), -28]; for (i = 0; i <= 24; i++) { var t = i / 24, u = 1 - t, m = [c[0], a[1]]; P.push([u * u * a[0] + 2 * u * t * m[0] + t * t * c[0], u * u * a[1] + 2 * u * t * m[1] + t * t * c[1]]); } for (i = 0; i < 24; i += 2) line(p, P[i], P[i + 1], 0.12); } if (!GT) { guide(0); guide(1); guide(2); }
    put(p, L.paint(WH, 0.36), { flat: true, order: 2 }); put(y, L.paint(YL, 0.38), { flat: true, order: 2 });
    // 때운 자리 · 맨홀
    var pa = new Geo(), mh = new Geo(), r = TG.makeRNG(12); (GT ? [[-58, 6.6, 9, 2.4], [-96, 9, 14, 1.2], [6, -47, 2.2, 16], [-12, 56, 2.6, 11], [46, 7, 12, 2.0], [-7, 5, 6, 3], [-14.6, -70, 1.3, 24], [13, 74, 2.4, 14], [-8.6, -58, 2.2, 9]] : [[-58, 8.6, 9, 2.4], [-96, 14, 14, 1.2], [6, -47, 2.2, 16], [-12, 56, 2.6, 11], [46, 13, 12, 2.0], [-7, 9, 6, 3], [9, 3, 3, 7], [-14.6, -70, 1.3, 24], [-120, 17.2, 10, 1.6], [13, 74, 2.4, 14]]).forEach(function (b) { pa.rect(b[0], b[1], b[0] + b[2], b[1] + b[3], 0.003, null, 4); });
    put(pa, L.mat({ color: 0x3f4043, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, envMapIntensity: 0.5, transparent: true, opacity: 0.55, depthWrite: false }, { ground: true, key: 'gstd2' }), { flat: true, order: 1 });
    for (var i = 0; i < 26; i++) { var ax = r() < 0.5, u = (r() - 0.5) * 230, v = (r() - 0.5) * (GT ? 25 : 30), c = []; for (var k = 0; k < 14; k++) c.push([(ax ? u : v) + Math.cos(k / 14 * 6.283) * 0.36, (ax ? v : u) + Math.sin(k / 14 * 6.283) * 0.36]); mh.flat(c, 0.004, null, 0.8); }
    put(mh, L.mat({ color: 0x4d4b48, roughness: 0.55, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { ground: true, key: 'gstd' }), { flat: true, order: 3 });
  })();

  // ───────── 강남터미널고가(남북으로 사거리 위를 지난다 — 높이·기둥 자리는 그림) ─────────
  if (GT) (function over() {
    var c = new Geo(), d = new Geo(), p = new Geo(), y = new Geo(), rl = new Geo(), lift = [];
    c.box(-7.4, 7.4, 6.35, 7.5, -FAR, FAR, 1, 3); [[-7.4, -7.1], [7.1, 7.4]].forEach(function (q) { c.box(q[0], q[1], 7.5, 8.35, -FAR, FAR, 1.02, 3); var x = (q[0] + q[1]) / 2; rl.tube([x, 8.75, -FAR], [x, 8.75, FAR], 0.045, 0.045, 6, 0.8); for (var z = -FAR; z < FAR; z += 4) rl.tube([x, 8.35, z], [x, 8.75, z], 0.03, 0.03, 5, 0.8); });
    d.rect(-7.1, -FAR, 7.1, FAR, 7.52, function (x) { return [(Math.abs(x) - 0.2) / 3.4, 2]; }, 4);
    [-0.12, 0.12].forEach(function (x) { y.flat([[x - 0.06, -FAR], [x + 0.06, -FAR], [x + 0.06, FAR], [x - 0.06, FAR]], 7.53); }); [-3.5, 3.5].forEach(function (x) { for (var z = -FAR; z < FAR; z += 8) p.flat([[x - 0.07, z], [x + 0.07, z], [x + 0.07, z + 3], [x - 0.07, z + 3]], 7.53); });
    var m1 = put(c, L.concrete(0xc2bfb6)), m2 = put(d, L.road(), { flat: true }), m3 = put(p, L.paint(WH, 0.36), { flat: true, order: 2 }), m4 = put(y, L.paint(YL, 0.38), { flat: true, order: 2 }), m5 = put(rl, L.mat({ color: 0x9aa3a8, roughness: 0.4, metalness: 0.7 }, { key: 'std' }));
    var pl = new Geo(), hz = new Geo(); [-300, -260, -220, -180, -150, -120, -84, -42, 42, 84, 120, 150, 180, 220, 260, 300].forEach(function (z) { pl.box(-0.95, 0.95, 0, 5.5, z - 0.95, z + 0.95, 1, 3); pl.box(-5.8, 5.8, 5.45, 6.35, z - 1, z + 1, 1, 3); self.poles.push([0, z, 0.95, 'pier']); for (var k = 0; k < 4; k++) hz.box(-0.97, 0.97, 0.35 + k * 0.4, 0.55 + k * 0.4, z - 0.97, z + 0.97, k % 2 ? [0.05, 0.05, 0.05] : [0.85, 0.62, 0.05], 1); });
    put(pl, L.concrete(0xb9b6ad)); put(hz, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.7 }, { key: 'std' }));
    self.lift = function (up) { [m1, m2, m3, m4, m5].forEach(function (m) { if (m) m.visible = !up; }); self.lifted = up; };   // 위에서 볼 때는 고가를 걷어 밑을 보여 준다
  })();
  // ───────── 사평지하차도 ─────────
  if (!GT) (function under() {
    var w = new Geo(), f = new Geo(), d = new Geo(), pl = new Geo(), rl = new Geo(); [-1, 1].forEach(function (k) {
      var a = [k * 195, 0], b = [k * 75, -5.5]; f.quad(k > 0 ? [b[0], b[1], 7] : [a[0], a[1], 7], k > 0 ? [a[0], a[1], 7] : [b[0], b[1], 7], k > 0 ? [a[0], a[1], -7] : [b[0], b[1], -7], k > 0 ? [b[0], b[1], -7] : [a[0], a[1], -7], [0, 0, 30, 3.5]); f.rect(k > 0 ? 195 : -FAR, -7, k > 0 ? FAR : -195, 7, 0, function (x, z) { return [(Math.abs(z) - 0.3) / 3.2, 2]; }, 4);
      [-7, 7].forEach(function (z) { var s = z > 0 ? -1 : 1, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = k > 0 ? -5.6 : -0.1, y1 = k > 0 ? -0.1 : -5.6, za = z; var A = [x0, y0, za], B = [x1, y1, za], C = [x1, 0.95, za], D = [x0, 0.95, za]; if (s < 0) w.quad(B, A, D, C, [120 / 3, 0, 0, 1.6]); else w.quad(A, B, C, D, [0, 0, 120 / 3, 1.6]); var o = z + (z > 0 ? 0.35 : -0.35); w.box(x0, x1, -0.02, 0.95, Math.min(z, o), Math.max(z, o), 1, 3); rl.tube([x0, 1.32, (z + o) / 2], [x1, 1.32, (z + o) / 2], 0.045, 0.045, 6, 0.8); for (var q = x0 + 1; q < x1; q += 3) rl.tube([q, 0.95, (z + o) / 2], [q, 1.32, (z + o) / 2], 0.03, 0.03, 5, 0.8); });
      w.box(k > 0 ? 73.5 : -76.5, k > 0 ? 76.5 : -73.5, -0.6, 1.0, -7.4, 7.4, 1, 3); var x = k * 76.55; if (k > 0) d.quad([x, -5.6, 7], [x, -5.6, -7], [x, -0.6, -7], [x, -0.6, 7]); else d.quad([x, -5.6, -7], [x, -5.6, 7], [x, -0.6, 7], [x, -0.6, -7]);
      w.box(k > 0 ? 76.5 : -194, k > 0 ? 194 : -76.5, -5.6, 0, -0.16, 0.16, 0.8, 3);
      for (var i = 0; i < 20; i++) { var t0 = i / 20, t1 = t0 + 0.026, px = function (t) { return k * (75 + 120 * t); }, py = function (t) { return -5.5 + 5.5 * t + 0.02; }; [-3.6, 3.6].forEach(function (z) { var m = [px(t0), py(t0)], n = [px(t1), py(t1)]; if (k > 0) pl.quad([m[0], m[1], z + 0.07], [n[0], n[1], z + 0.07], [n[0], n[1], z - 0.07], [m[0], m[1], z - 0.07]); else pl.quad([n[0], n[1], z + 0.07], [m[0], m[1], z + 0.07], [m[0], m[1], z - 0.07], [n[0], n[1], z - 0.07]); }); }
    });
    put(f, L.mat({ color: 0x595b5e, roughness: 0.95, envMapIntensity: 0.4 }, { key: 'std' })); put(w, L.concrete(0xc4c1b8)); put(d, new T3.MeshBasicMaterial({ color: 0x050607 })); put(pl, L.mat({ color: 0xd8d6cf, roughness: 0.7 }, { key: 'std' })); put(rl, L.mat({ color: 0x9aa3a8, roughness: 0.4, metalness: 0.7 }, { key: 'std' }));
  })();

  // ───────── 건물 ─────────
  (function city() {
    var by = {}, rf = new Geo(), gd = new Geo(), aw = new Geo(), H = { hosp: 3.9, dept: 5.4, hotel: 3.7, office: 3.7, inst: 3.3, apt: 2.9, low: 3.3 };
    function G(f) { var k = f.m.uuid; return (by[k] || (by[k] = { g: new Geo(), m: f.m })).g; }
    function prism(P, y0, y1, f, g0, tint) {   // 벽: 창 무늬가 층·칸에 맞게 떨어지도록 반올림
      var n = P.length, i, u0 = 0; for (i = 0; i < n; i++) { var a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.3) continue; var ny = Math.max(1, Math.round((y1 - y0) / f.h * 4)) / 4, nx = Math.max(1, Math.round(l / f.w * 2)) / 2; if (l < f.w * 0.3) nx = l / f.w; G(f).quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [u0, 0, u0 + nx, ny], tint); }
    }
    function roof(P, y) { var s = T3.ShapeUtils.triangulateShape(P.map(function (p) { return new T3.Vector2(p[0], p[1]); }), []), b = rf.n; P.forEach(function (p) { rf.v(p[0], y, p[1], 0, 1, 0, p[0] / 5, p[1] / 5); }); s.forEach(function (t) { var A = P[t[0]], B = P[t[1]], C = P[t[2]], q = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (q > 0) rf.I.push(b + t[0], b + t[2], b + t[1]); else rf.I.push(b + t[0], b + t[1], b + t[2]); }); }
    function parapet(P, y) { for (var i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length]; rf.quad([b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + 1.1, a[1]], [b[0], y + 1.1, b[1]], [0, 0, 2, 0.3]); rf.quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + 1.1, b[1]], [a[0], y + 1.1, a[1]], [0, 0, 2, 0.3]); } }
    function pts(p) { var o = []; for (var i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }
    function cen(P) { var x = 0, z = 0; P.forEach(function (p) { x += p[0]; z += p[1]; }); return [x / P.length, z / P.length]; }
    function shrink(P, k, c) { return P.map(function (p) { return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; }); }
    BLD.forEach(function (b, i) {
      var P = pts(b.p), c = cen(P), d = Math.hypot(c[0], c[1]), h = b.lv * H[b.k], t = 0.86 + ((i * 37) % 10) / 42; if (low && d > 520) return;
      if (b.k === 'hosp') { prism(P, 0, 5, lobby(), 0); prism(P, 5, 5 + 3.9 * 5, face('hosp'), 0); roof(P, 24.5); parapet(P, 24.5); var Q = [[52, 62], [128, 62], [128, 88], [96, 88], [96, 128], [70, 128], [70, 88], [52, 88]]; prism(Q, 24.5, h, face('hosp')); roof(Q, h); parapet(Q, h); rf.box(74, 92, h, h + 6, 66, 80, 0.9, 5); return; }
      var f = b.k === 'low' ? face('low' + i % 3) : face(b.k), y0 = 0; if (d < 420 && b.k !== 'apt') { prism(P, 0, 5, b.k === 'low' ? shops() : lobby(), 0, 1); y0 = 5; } prism(P, y0, h, f, 0, t); roof(P, h); if (d < 460) { parapet(P, h); var q = shrink(P, 0.34, c); prism(q, h, h + 3.4, b.k === 'low' ? face('low1') : face('inst'), 0, 0.9); roof(q, h + 3.4); }
    });
    // 길가 낮은 상가(그림): 이수교차로 쪽 남쪽 길가 · 서초역 쪽 서쪽 길가
    var r = TG.makeRNG(31), x = -58, k = 0; function street(x0, x1, z0, z1, fl2, fi, side) { var P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h = 5 + fl2 * 3.3, f = face('low' + fi); prism(P, 0, 5, shops(), 0, 1); prism(P, 5, h, f, 0, 0.92 + r() * 0.14); roof(P, h); parapet(P, h); rf.box(x0 + 2, x0 + 5, h, h + 2.6, z0 + 3, z0 + 7, 0.85, 5); for (var q = 0; q < 3; q++) gd.box(x1 - 3 - q * 1.6, x1 - 2 - q * 1.6, h, h + 1.0, z1 - 4, z1 - 3, 0.75, 1);
      if (side === 'z') { for (q = x0; q < x1 - 3; q += 4) if (r() < 0.45) { var c3 = [[0.62, 0.16, 0.12], [0.13, 0.35, 0.24], [0.16, 0.25, 0.42], [0.75, 0.68, 0.55]][r() * 4 | 0]; aw.quad([q + 0.4, 3.05, z0 - 1.15], [q + 3.9, 3.05, z0 - 1.15], [q + 3.9, 3.35, z0 - 0.02], [q + 0.4, 3.35, z0 - 0.02], [0, 0, 1, 1], c3); aw.quad([q + 3.9, 3.05, z0 - 1.15], [q + 0.4, 3.05, z0 - 1.15], [q + 0.4, 2.85, z0 - 1.15], [q + 3.9, 2.85, z0 - 1.15], [0, 0, 1, 1], c3); } } }
    while (!GT && x > -250) { var w = 13 + r() * 12; street(x - w, x, 29.5, 29.5 + 14 + r() * 6, 2 + r() * 5 | 0, k++ % 3, 'z'); x -= w + 1.2 + (r() < 0.25 ? 6 : 0); }
    var z = 44; while (!GT && z < 250) { var w2 = 13 + r() * 11; street(-46 - r() * 4, -29.5, z, z + w2, 2 + r() * 5 | 0, k++ % 3, 'x'); z += w2 + 1.4 + (r() < 0.25 ? 6 : 0); }
    if (GT) {   // 자료에 건물이 없는 길가는 낮은 상가로 채운다(그림)
      var free = function (x0, x1, z0, z1) { return BLD.every(function (b) { var a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (var j = 0; j < b.p.length; j += 2) { a = Math.min(a, b.p[j]); c = Math.max(c, b.p[j]); d = Math.min(d, b.p[j + 1]); e = Math.max(e, b.p[j + 1]); } return c < x0 - 2 || a > x1 + 2 || e < z0 - 2 || d > z1 + 2; }); };
      for (x = 44; x < 300; x += w + 2) { w = 13 + r() * 12; if (free(x, x + w, -40, -22)) street(x, x + w, -22 - 15, -22, 2 + r() * 4 | 0, k++ % 3, 'x'); if (free(x, x + w, 22, 40)) street(x, x + w, 22, 22 + 15, 2 + r() * 4 | 0, k++ % 3, 'z'); if (free(-x - w, -x, 22, 40)) street(-x - w, -x, 22, 22 + 15, 2 + r() * 4 | 0, k++ % 3, 'z'); }
      for (z = 44; z < 300; z += w + 2) { w = 13 + r() * 12; if (free(32, 50, z, z + w)) street(32, 32 + 15, z, z + w, 2 + r() * 5 | 0, k++ % 3, 'x'); if (free(-50, -32, z, z + w)) street(-32 - 15, -32, z, z + w, 2 + r() * 5 | 0, k++ % 3, 'x'); if (free(32, 50, -z - w, -z)) street(32, 32 + 15, -z - w, -z, 2 + r() * 5 | 0, k++ % 3, 'x'); }
    }
    for (var q in by) { var m = put(by[q].g, by[q].m); m.userData.wall = true; }
    put(rf, L.concrete(0xb3b0aa)); put(gd, L.mat({ color: 0xb8bcbd, roughness: 0.6, vertexColors: true }, { key: 'std' })); put(aw, L.mat({ color: 0xffffff, roughness: 0.8, vertexColors: true, side: T3.DoubleSide }, { key: 'std' }));
  })();

  // ───────── 나무 ─────────
  (function green() {
    var i, lm = KIT.leaf;
    var N = low ? 90 : 170, A = [crown(3, N, 1.95, 4.3, 2.7, 0.62), crown(8, N, 2.15, 4.6, 2.9, 0.62), crown(14, N, 1.7, 4.8, 2.6, 0.58)], B = crown(5, low ? 16 : 30, 0.55, 0.9, 0.12, 0.34), bark = L.concrete(0x5d4f42, 0.95), pit = new Geo(), T = [[], [], []], Bs = [], q = TG.makeRNG(2);
    function tree(x, z, s, pt) { if (kind === 'chase' && x > 44 && x < 64 && z > 17 && z < 20) return; var qc = curb(x, z, 0.75); x = qc[0]; z = qc[1]; if (inEntry(x, z)) return; self.poles.push([x, z, 0.16 * s]); T[q() * 3 | 0].push([x, z, s * (0.88 + q() * 0.26), q() * 6.28]); if (pt) pit.rect(x - 0.65, z - 0.65, x + 0.65, z + 0.65, 0.156, null, 5); }
    if (GT) { for (i = 46; i < 330; i += 9.5) { [[-24.9, -i], [24.9, -i], [-24.9, i], [24.9, i], [-i, 15.2], [i, 15.2], [-i, -15.2], [i, -15.2]].forEach(function (p) { tree(p[0], p[1], 0.95, 1); }); } }
    else for (i = 40; i < 330; i += 9.5) { if (!(i > 74 && i < 114)) tree(-i, 21.7, 1, 1); if (i > 44) tree(-21.7, i, 1, 1); tree(-i, -18.5, 1, 1); if (i > 34) tree(-21.7, -i, 1, 1); if (i > 42) tree(18.4, i, 1, 1); if (i > 42) tree(i, 18.4, 1, 1); if (i > 62) tree(i, -21.8, 1, 1); if (i > 64) tree(21.8, -i, 1, 1); }
    if (!GT) { tree(-90, 24.9, 1, 1); tree(-100, 24.9, 1, 1); }
    // 래미안 쪽 녹지 · 병원 앞뜰
    for (i = 0; i < (low ? 60 : 150); i++) { var x2 = -30 - q() * 240, z2 = -27 - q() * 200, ok = BLD.every(function (b) { for (var j = 0; j < b.p.length; j += 2) if (Math.hypot(b.p[j] - x2, b.p[j + 1] - z2) < 9) return false; return true; }); if (ok) tree(x2, z2, 1.0 + q() * 0.45); } (GT ? [[-29.5, -30], [30.2, 32], [30.2, 40]] : [[34, 26.5], [42, 27], [51, 26.5], [70, 27.5], [80, 27], [92, 28], [104, 27.5], [26, 50], [26, 60], [26, 72], [26, 84], [-56, 44], [-48, 57], [-38, 50], [-30.0, 70]]).forEach(function (p2) { tree(p2[0], p2[1], 1); });
    if (GT) { for (i = 0; i < 70; i++) Bs.push([-30.2, -32 - i * 1.1, 0.9 + q() * 0.3, q() * 6]); for (i = 0; i < 14; i++) Bs.push([30.3, 28.6 + i * 1.1, 0.85 + q() * 0.3, q() * 6]); }
    else { for (i = 0; i < 90; i++) Bs.push([-30 - i * 1.9, -23.4, 0.95 + q() * 0.3, q() * 6]); for (i = 0; i < 26; i++) Bs.push([31 + i * 1.1, 24.8, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 38; i++) Bs.push([67 + i * 1.1, 24.8, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 40; i++) Bs.push([24.9, 45 + i * 1.1, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 30; i++) Bs.push([28, -95 + i * 1.1, 0.85, q() * 6]); }
    var M = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0);
    function inst(geo, mt, list, y) { if (!geo || !list.length) return; var m = new T3.InstancedMesh(geo, mt, list.length); list.forEach(function (t, j) { M.compose(V.set(t[0], y, t[1]), Q.setFromAxisAngle(UP, t[3]), Sc.set(t[2], t[2], t[2])); m.setMatrixAt(j, M); }); m.userData.st = true; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; S.add(m); return m; }
    // 보이는 데만 그리도록 네 모퉁이로 나눈다
    [0, 1, 2].forEach(function (v) { [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (sg) { var l = T[v].filter(function (t) { return (t[0] >= 0) === (sg[0] > 0) && (t[1] >= 0) === (sg[1] > 0); }); [inst(A[v].leaf, lm, l, 0.1), inst(A[v].trunk, bark, l, 0.1)].forEach(function (m) { if (m) { var bs = new T3.Sphere(new T3.Vector3(sg[0] * 165, 4, sg[1] * 165), 250); m.userData.cull = bs; } }); }); }); inst(B.leaf, lm, Bs, 0.12); put(pit, L.mat({ color: 0x4b3f33, roughness: 1 }, { ground: true, key: 'gstd2' }), { flat: true });
  })();

  // ───────── 길가 시설 ─────────
  var heads = {}, peds = [];
  (function street() {
    var st = new Geo(), dk = new Geo(), lp = new Geo(), fn = new Geo(), i, ST = [0.36, 0.38, 0.40], GR = [0.62, 0.64, 0.65], BK = [0.035, 0.037, 0.04];
    // 신호등 기둥과 팔. 건너편에서 들어오는 차를 본다
    var D = { N: { h: 0, pole: 21.7, lat: [6.3, 14.5], far: 25 }, W: { h: PI / 2, pole: 18.9, lat: [6.6, 13.2], far: 26 }, S: { h: PI, pole: 21.9, lat: [3.3, 11.5], far: 26 }, E: { h: -PI / 2, pole: 18.7, lat: [12.6, 16.6], far: 26 } };
    if (GT) D = { N: { h: 0, pole: 24.6, lat: [9.4, 16], far: 26 }, S: { h: PI, pole: 24.6, lat: [9.4, 16], far: 26 }, W: { h: PI / 2, pole: 14.9, lat: [3.3, 8.6], far: 32.5 }, E: { h: -PI / 2, pole: 14.9, lat: [3.3, 8.6], far: 32.5 } };
    Object.keys(D).forEach(function (k) {
      var d = D[k], f = [Math.sin(d.h), Math.cos(d.h)], r = [-f[1], f[0]], W = function (a, l) { return [f[0] * a + r[0] * l, f[1] * a + r[1] * l]; }, p = curb.apply(null, W(d.far, d.pole).concat(0.7)), e = W(d.far, d.lat[0] - 1.6), y = 6.55; st.tube([p[0], 0.1, p[1]], [p[0], 7.2, p[1]], 0.135, 0.105, 10, GR); st.tube([p[0], 0.1, p[1]], [p[0], 0.55, p[1]], 0.21, 0.21, 10, ST); st.tube([p[0], y - 0.35, p[1]], [e[0], y + 0.12, e[1]], 0.085, 0.045, 8, GR);
      heads[k] = d.lat.map(function (l) { var c = W(d.far - 0.12, l), h = signalHead(); [-0.45, 0.45].forEach(function (o) { var b = W(d.far, l + o); st.tube([b[0], y - 0.3, b[1]], [b[0], y + 0.02, b[1]], 0.02, 0.02, 6, GR); }); h.g.position.set(c[0], y - 0.42, c[1]); h.g.rotation.y = d.h + PI; S.add(h.g); return h; });
      // 가까운 쪽 기둥에도 하나 더(정지선에 선 차가 보게)
    });
    // 보행 신호등: [x, z, 바라보는 쪽, 어느 횡단보도]
    (GT ? [[-37, -14.8, 0, 'W'], [-37, 14.8, PI, 'W'], [37, -14.8, 0, 'E'], [37, 14.8, PI, 'E'], [-24.4, -27, PI / 2, 'N'], [24.4, -27, -PI / 2, 'N'], [-24.4, 27, PI / 2, 'S'], [24.4, 27, -PI / 2, 'S']] : [[-22.4, -18.4, 0, 'W'], [-26.6, 26.4, PI, 'W'], [26.6, -25.2, 0, 'E'], [22.4, 19.2, PI, 'E'], [-21.4, -26.6, PI / 2, 'N'], [21.6, -22.6, -PI / 2, 'N'], [-26.2, 27.0, PI / 2, 'S'], [19.4, 26.6, -PI / 2, 'S']]).forEach(function (q) { var qc = curb(q[0], q[1], 0.6); q[0] = qc[0]; q[1] = qc[1]; st.tube([q[0], 0.1, q[1]], [q[0], 3.3, q[1]], 0.06, 0.06, 8, GR); var h = pedHead(); h.g.position.set(q[0] + Math.sin(q[2]) * 0.24, 2.75, q[1] + Math.cos(q[2]) * 0.24); h.g.rotation.y = q[2]; S.add(h.g); h.k = q[3]; peds.push(h); });
    // 가로등
    L.lamps = [];
    function lamp(x, z, dx, dz) { if (kind === 'chase' && x > 44 && x < 64 && z > 17 && z < 20) return; var qc = curb(x, z, 0.6); x = qc[0]; z = qc[1]; if (inEntry(x, z)) return; st.tube([x, 0.1, z], [x, 8.6, z], 0.095, 0.06, 8, GR); st.tube([x, 8.6, z], [x + dx * 2.3, 9.15, z + dz * 2.3], 0.05, 0.035, 6, GR); var a = x + dx * 2.6, b = z + dz * 2.6; L.lamps.push([a, b]); lp.box(a - 0.18 - Math.abs(dx) * 0.22, a + 0.18 + Math.abs(dx) * 0.22, 9.08, 9.2, b - 0.18 - Math.abs(dz) * 0.22, b + 0.18 + Math.abs(dz) * 0.22, [0.7, 0.72, 0.73], 1); }
    if (GT) for (i = 50; i < 330; i += 34) { lamp(-i, 14.6, 0, -1); lamp(-i - 17, -14.6, 0, 1); lamp(i, 14.6, 0, -1); lamp(i + 17, -14.6, 0, 1); lamp(-24.3, i, 1, 0); lamp(24.3, i + 17, -1, 0); lamp(-24.3, -i - 8, 1, 0); lamp(24.3, -i - 20, -1, 0); }
    else for (i = 48; i < 330; i += 34) { lamp(-i, 21.2, 0, -1); lamp(-i - 17, -17.8, 0, 1); lamp(i + 6, 17.9, 0, -1); lamp(i + 23, -21.2, 0, 1); lamp(-21.1, i + 4, 1, 0); lamp(17.8, i + 18, -1, 0); lamp(-21.1, -i, 1, 0); lamp(21.3, -i - 20, -1, 0); }
    // 보행자 울타리(이수교차로 쪽·서초역 쪽 길가)
    function fence(x0, z0, x1, z1) { var l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2), a = [(x1 - x0) / n, (z1 - z0) / n]; for (var j = 0; j <= n; j++) fn.box(x0 + a[0] * j - 0.03, x0 + a[0] * j + 0.03, 0.14, 1.0, z0 + a[1] * j - 0.03, z0 + a[1] * j + 0.03, [0.52, 0.56, 0.55]); [0.35, 0.65, 0.95].forEach(function (y) { fn.tube([x0, y, z0], [x1, y, z1], 0.022, 0.022, 5, [0.60, 0.64, 0.63]); }); }
    if (GT) { fence(-24, -330, -24, -98); fence(-24, -64, -24, -40); fence(24, -330, 24, -36); fence(-24, 40, -24, 330); fence(24, 40, 24, 330); fence(-330, 14.3, -46, 14.3); fence(-330, -14.3, -46, -14.3); }
    else { fence(-74, 20.75, -40, 20.75); fence(-330, 20.75, -114, 20.75); fence(-20.65, 44, -20.65, 130); fence(-330, -17.45, -34, -17.45); fence(17.45, 40, 17.45, 120); if (kind === 'chase') { fence(38, 17.45, 46, 17.45); fence(64, 17.45, 130, 17.45); } else fence(38, 17.45, 130, 17.45); fence(-20.65, -120, -20.65, -34); }
    // 볼라드
    (GT ? [[-25.6, -17.6], [-28, -16], [25.6, -17.6], [28, -16], [-25.6, 17.6], [-28, 16], [25.6, 17.6], [28, 16]] : [[-27.2, 25.0], [-28.6, 24.2], [-25.7, 27.3], [-24.8, 28.8], [-20.9, -27.2], [-27.2, -17.7], [18.5, 27.8], [27.4, 18.3], [27.2, -24.6], [21.4, -27.6]]).forEach(function (b) { b = curb(b[0], b[1], 0.35); dk.tube([b[0], 0.14, b[1]], [b[0], 0.92, b[1]], 0.075, 0.075, 10, [0.20, 0.21, 0.22]); dk.tube([b[0], 0.70, b[1]], [b[0], 0.80, b[1]], 0.078, 0.078, 10, [0.86, 0.80, 0.30]); });
    // 신호제어기 함체 · 배전함
    (GT ? [[-28.6, 20.4, 0.75, 1.55, 0.55], [27.4, -21.4, 0.6, 1.35, 0.5]] : [[-29.5, 27.6, 0.75, 1.55, 0.55], [23.8, 21.4, 0.6, 1.35, 0.5], [-24.2, -21.4, 0.6, 1.2, 0.45]]).forEach(function (b) { dk.box(b[0], b[0] + b[2], 0.14, 0.30, b[1], b[1] + b[4], [0.45, 0.45, 0.44]); dk.box(b[0] + 0.03, b[0] + b[2] - 0.03, 0.30, b[3], b[1] + 0.03, b[1] + b[4] - 0.03, [0.50, 0.55, 0.53]); });
    put(st, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.55 }, { key: 'std' })); put(dk, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.6 }, { key: 'std' })); put(lp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.4 }, { key: 'std' })); put(fn, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.4 }, { key: 'std' }));
    // 방향 표지(이수교차로 쪽에서 들어오는 차가 보는 것) — 방향 이름은 사거리의 실제 네 방향
    var c = L.canvas(1024, 512), g = c.getContext('2d'); g.fillStyle = '#0f6a3c'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 484); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 26; g.font = '700 76px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.beginPath(); g.moveTo(512, 440); g.lineTo(512, 200); g.moveTo(320, 300); g.lineTo(704, 300); g.stroke(); [[512, 170, 0], [290, 300, -PI / 2], [734, 300, PI / 2]].forEach(function (a) { g.save(); g.translate(a[0], a[1]); g.rotate(a[2]); g.beginPath(); g.moveTo(0, -38); g.lineTo(34, 26); g.lineTo(-34, 26); g.fill(); g.restore(); }); if (GT) { g.fillText('서초역', 512, 82); g.fillText('고속터미널', 200, 210); g.fillText('신반포역', 840, 210); } else { g.fillText('삼호가든', 512, 82); g.fillText('반포대교', 172, 210); g.fillText('서초역', 860, 210); }
    if (GT) {   // 반포대교 쪽에서 내려오는 차가 보는 표지
      var s2 = new Geo(), p3 = new Geo(), b3 = new Geo(), zz = -66; self.poles.push([-24.5, zz, 0.15]); p3.tube([-24.5, 0.1, zz], [-24.5, 5.9, zz], 0.15, 0.12, 10, GR); p3.tube([-24.5, 4.9, zz], [-14.2, 4.9, zz], 0.07, 0.06, 8, GR); p3.tube([-24.5, 5.6, zz], [-14.2, 5.6, zz], 0.07, 0.06, 8, GR); put(p3, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.55 }, { key: 'std' }));
      s2.quad([-14.4, 4.75, zz - 0.14], [-19.2, 4.75, zz - 0.14], [-19.2, 7.15, zz - 0.14], [-14.4, 7.15, zz - 0.14], [0, 0, 1, 1]); put(s2, L.mat({ map: L.tex(c, { rep: false }), roughness: 0.5 }, { key: 'std' })); b3.quad([-19.2, 4.75, zz - 0.1], [-14.4, 4.75, zz - 0.1], [-14.4, 7.15, zz - 0.1], [-19.2, 7.15, zz - 0.1]); put(b3, L.concrete(0x9aa0a3)); return;
    }
    var sg = new Geo(), sp = new Geo(), sx = -62; sp.tube([sx, 0.1, 21.4], [sx, 7.4, 21.4], 0.15, 0.12, 10, GR); sp.tube([sx, 6.3, 21.4], [sx, 6.3, 11.4], 0.07, 0.06, 8, GR); sp.tube([sx, 7.1, 21.4], [sx, 7.1, 11.4], 0.07, 0.06, 8, GR); put(sp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.55 }, { key: 'std' }));
    sg.quad([sx - 0.14, 5.45, 11.6], [sx - 0.14, 5.45, 16.8], [sx - 0.14, 8.05, 16.8], [sx - 0.14, 8.05, 11.6], [0, 0, 1, 1]); put(sg, L.mat({ map: L.tex(c, { rep: false }), roughness: 0.5 }, { key: 'std' })); var bk = new Geo(); bk.quad([sx - 0.1, 5.45, 16.8], [sx - 0.1, 5.45, 11.6], [sx - 0.1, 8.05, 11.6], [sx - 0.1, 8.05, 16.8]); put(bk, L.concrete(0x9aa0a3));
  })();
  // 네 색 신호등(가로형) — 렌즈마다 켜고 끈다
  //  (v0.10.210) 몸통·챙은 js/world.js TG.sigBody, 등 그림은 js/textures.js(시행규칙 별표 3 비율). 차량등 1.15배 · 보행등 실물 크기
  function sgBody(cols, rows, m, dep, box) { var gb = new TG.GeoBuilder(); TG.sigBody(gb, 0, 0, 0, 0, cols, rows, m, dep, 0xffffff, box); var q = new T3.Mesh(gb.build(), L.once('sgM', function () { return L.mat({ color: 0x040506, roughness: 0.55 }, { key: 'std' }); })); q.userData.st = true; return q; }
  function sgFace(w, h, map) { return new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ map: map, toneMapped: false })); }
  function sgSetMap(m, t) { if (m.material.map !== t) m.material.map = t; }
  function signalHead() { var g = new T3.Group(), f = sgFace(1.632, 0.408, TG.tex.signalHead('red')); g.add(sgBody(4, 1, 0.408, 0.18)); g.add(f); return { g: g, f: f }; }
  function pedHead() { var g = new T3.Group(), f = sgFace(0.355, 1.065, TG.tex.pedHead(false)); g.add(sgBody(1, 3, 0.355, 0.14, true)); g.add(f); return { g: g, f: f }; }
  self.signal = function (sig, t) {
    for (var k in heads) { var s = sig[k], l = /Left/.test(s) && s[0] !== 'y', n = s[0] === 'r' ? (l ? 'redLeft' : 'red') : s[0] === 'y' ? 'yellow' : /^green/.test(s) ? (l ? 'greenLeft' : 'green') : l ? 'redLeft' : 'red'; heads[k].forEach(function (h) { sgSetMap(h.f, TG.tex.signalHead(n)); }); }
    peds.forEach(function (h) { var w = sig.walk.indexOf(h.k) >= 0, left = sig.walkLeft || 0, bl = w && left < 14 && (t % 1) > 0.5; sgSetMap(h.f, w ? TG.tex.pedHead(true, Math.max(0, Math.min(99, Math.ceil(left))), bl) : TG.tex.pedHead(false)); });
  };
  self.heads = heads;
  // 켜진 등 자리(밤·노을에 길에 비칠 빛): [x, y, z, 색, 바라보는 x, z]
  self.sigs = function (sig) { var o = []; for (var k in heads) { var s = sig[k], c = s[0] === 'r' ? 'r' : s[0] === 'y' ? 'y' : 'g', i = c === 'r' ? -0.61 : c === 'y' ? -0.2 : 0.61; heads[k].forEach(function (h) { var q = h.g.position, r = h.g.rotation.y; o.push([q.x + Math.cos(r) * i, q.y, q.z - Math.sin(r) * i, c, Math.sin(r), Math.cos(r)]); }); } return o; };
  // 보이지 않는 모퉁이의 나무는 그리지 않는다
  var fr = new T3.Frustum(), mm = new T3.Matrix4(), cl = S.children.filter(function (m) { return m.userData.cull; });
  self.cull = function (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(mm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cl.forEach(function (m) { m.visible = fr.intersectsSphere(m.userData.cull); }); };
};
