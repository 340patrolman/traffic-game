/* 🏫 교통안전 이야기 — 학교 앞 길 무대(js/safe-film.js 가 쓴다). 특정한 학교·길이 아니라 그림이다.
   x 축 = 큰길(왕복 2차로), z 축 = 학교 옆길(왕복 2차로). 우측통행: 동쪽(+x)으로 가는 차는 z>0 쪽 차로, 남쪽(+z)으로 가는 차는 x<0 쪽 차로.
   L.near(js/near.js)가 있으면 가게 이름·학교 이름·역 출입구·관공서·둘레 건물을 내 자리 둘레 자료로 채운다. 길 모양과 이야기는 그대로 그림이다.
   기둥·나무는 모두 보도 위에만 세운다(소유자 2026-12-26 「교통신호등 기둥이 도로 한가운데 위치하는것은 잘못」). self.poles 로 tools/safe-audit.js 가 잰다. */
TG.SafeStage = function (L) {
  var T3 = THREE, S = L.scene, low = L.q === 'low', self = this, PI = Math.PI, KIT = TG.RealKit(L), Geo = KIT.Geo, WH = 0xe9e7df, YL = 0xe0a51f, NR = L.near || null;
  var W = self.W = 3.6, R = self.R = 5, FX = 150, FZ = 120, CR = W + R, SY = self.SY = 0.15, SW = self.SW = 4.4, BAY = self.BAY = { x0: -64, x1: -28, z: 5.8 };
  // 횡단보도: 학교 옆길(남쪽) = 아이가 건너는 곳. a0~a1 은 길 방향 자리, 정지선은 그보다 2m 앞
  var CW = self.CW = { a0: CR + 0.4, a1: CR + 4.4, stop: CR + 6.6 }; self.poles = []; KIT.onPole = function (p) { self.poles.push(p); };
  function put(geo, mt, o) { o = o || {}; if (!geo.n) return null; var m = new T3.Mesh(geo.build(), mt); m.userData.st = true; m.userData.noBake = !!o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; S.add(m); return m; }
  function vc(o) { return L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0.25 }, o || {}), { key: 'std' }); }
  function arc(cx, cz, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; o.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return o; }
  function offs(P, d) { return P.map(function (p, i) { var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t0 = [p[0] - a[0], p[1] - a[1]], t1 = [b[0] - p[0], b[1] - p[1]], l0 = Math.hypot(t0[0], t0[1]) || 1, l1 = Math.hypot(t1[0], t1[1]) || 1; if (i === 0) { t0 = t1; l0 = l1; } if (i === P.length - 1) { t1 = t0; l1 = l0; } var n0 = [-t0[1] / l0, t0[0] / l0], n1 = [-t1[1] / l1, t1[0] / l1], nx = n0[0] + n1[0], nz = n0[1] + n1[1], q = nx * n0[0] + nz * n0[1]; return [p[0] + nx / q * d, p[1] + nz / q * d]; }); }
  function band(G, P, d0, d1, y, us) { var A = offs(P, d0), B = offs(P, d1); for (var i = 0; i < P.length - 1; i++) G.flat([A[i], A[i + 1], B[i + 1], B[i]], y, null, us); }
  function wall(G, P, d, y0, y1) { var A = offs(P, d), s = 0; for (var i = 0; i < A.length - 1; i++) { var l = Math.hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]); G.quad([A[i + 1][0], y0, A[i + 1][1]], [A[i][0], y0, A[i][1]], [A[i][0], y1, A[i][1]], [A[i + 1][0], y1, A[i + 1][1]], [s + l, y0, s, y1]); s += l; } }
  // 연석 선(보도 쪽이 진행 방향 왼손 쪽). 남서 모퉁이의 큰길 쪽에는 길가 주차 자리(노상주차장)가 파여 있다
  var EDGE = self.EDGE = {
    SW: [[-FX, W], [BAY.x0 - 2.2, W], [BAY.x0, BAY.z], [BAY.x1, BAY.z], [BAY.x1 + 2.2, W]].concat(arc(-CR, CR, R, -PI / 2, 0, 10), [[-W, FZ]]),
    SE: [[W, FZ]].concat(arc(CR, CR, R, PI, PI * 1.5, 10), [[FX, W]]),
    NE: [[FX, -W]].concat(arc(CR, -CR, R, PI / 2, PI, 10), [[W, -FZ]]),
    NW: [[-W, -FZ]].concat(arc(-CR, -CR, R, 0, PI / 2, 10), [[-FX, -W]])
  };

  // ───────── 땅 ─────────
  (function () {
    var rd = new Geo(), wk = new Geo(), cb = new Geo(), lot = new Geo(), gs = new Geo(), sand = new Geo(), red = new Geo(), ew = function (x, z) { return [Math.abs(z) / 3.4, 2]; }, ns = function (x) { return [Math.abs(x) / 3.4, 1]; };
    [[-FX, -CR], [CR, FX]].forEach(function (q) { rd.rect(q[0], 0, q[1], W, 0, ew, 4); rd.rect(q[0], -W, q[1], 0, 0, ew, 4); }); [[-FZ, -CR], [CR, FZ]].forEach(function (q) { rd.rect(0, q[0], W, q[1], 0, ns, 4); rd.rect(-W, q[0], 0, q[1], 0, ns, 4); });
    rd.rect(-CR, -W, CR, W, 0, null, 4); rd.rect(-W, W, W, CR, 0, null, 4); rd.rect(-W, -CR, W, -W, 0, null, 4);
    [['SW', -W, W], ['SE', W, W], ['NE', W, -W], ['NW', -W, -W]].forEach(function (k) { var P = EDGE[k[0]].filter(function (p) { return Math.abs(p[0]) <= CR + 0.01 && Math.abs(p[1]) <= CR + 0.01; }); for (var i = 0; i < P.length - 1; i++) rd.flat([[k[1], k[2]], P[i], P[i + 1]], 0, null, 4); });
    rd.flat([[BAY.x0 - 2.2, W], [BAY.x1 + 2.2, W], [BAY.x1, BAY.z], [BAY.x0, BAY.z]], 0, null, 4);
    Object.keys(EDGE).forEach(function (k) { var P = EDGE[k]; band(cb, P, 0, 0.18, SY, 1); wall(cb, P, 0, -0.02, SY); var c = [k[1] === 'W' ? -FX : FX, k[0] === 'S' ? FZ : -FZ], B = offs(P, 0.18), i; for (i = 0; i < B.length - 1; i++) wk.flat([c, B[i], B[i + 1]], SY, null, 2.4); });
    // 학교 운동장(남동) · 놀이터 잔디(북동)
    sand.rect(W + SW + 0.4, 30, 62, 78, SY + 0.012, null, 5); gs.rect(12, 12.5, 60, 30, SY + 0.01, null, 5); gs.rect(W + SW + 0.6, -62, 58, -W - SW - 1, SY + 0.01, null, 5);
    gs.rect(-1400, -1400, 1400, -FZ, -0.05, null, 6); gs.rect(-1400, FZ, 1400, 1400, -0.05, null, 6); gs.rect(-1400, -FZ, -FX, FZ, -0.05, null, 6); gs.rect(FX, -FZ, 1400, FZ, -0.05, null, 6);
    // 어린이보호구역 붉은 포장: 횡단보도로 다가가는 자리
    [[-30, -CR - 6.8, 0.15, W - 0.15], [CR + 6.8, 30, -W + 0.15, -0.15]].forEach(function (b) { red.rect(b[0], b[2], b[1], b[3], 0.0035, null, 4); }); red.rect(0.15, CW.stop + 0.6, W - 0.15, CW.stop + 18, 0.0035, null, 4); red.rect(-W + 0.15, -CW.stop - 18, -0.15, -CW.stop - 0.6, 0.0035, null, 4);
    L.crack = 0.10; put(rd, L.road(), { flat: true }); put(wk, L.paver([186, 178, 166], 1), { flat: true }); put(cb, L.concrete(0xd4d1c9), { flat: true }); put(gs, L.grass(), { flat: true });
    put(sand, L.mat({ color: 0xc9a878, roughness: 0.98, envMapIntensity: 0.4 }, { ground: true, key: 'gstd' }), { flat: true });
    put(red, L.mat({ color: 0x8e3a2c, roughness: 0.9, transparent: true, opacity: 0.80, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, envMapIntensity: 0.5 }, { ground: true, key: 'gstd2' }), { flat: true, order: 1 });
  })();

  // ───────── 노면 표시 ─────────
  function word(txt, w, h, col, o) { o = o || {}; var c = L.canvas(o.px || 512, Math.round((o.px || 512) * h / w)), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; var ls = txt.split('\n'), lh = c.height / ls.length; ls.forEach(function (t, i) { g.save(); g.translate(c.width / 2, lh * (i + 0.5)); g.font = '900 100px "Noto Sans KR","Malgun Gothic",sans-serif'; var m = g.measureText(t).width; g.scale(c.width * 0.94 / m, lh * 0.92 / 100); g.fillText(t, 0, 6); g.restore(); }); return L.tex(c, { rep: false }); }
  (function () {
    var p = new Geo(), y = new Geo(), Y = 0.006, i, q;
    function ln(G, x0, z0, x1, z1) { G.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], Y); }
    // 횡단보도(어린이보호구역은 노란색)와 정지선 — 네 갈래 모두
    [1, -1].forEach(function (s) {
      for (q = -W + 0.25; q < W - 0.3; q += 0.95) { ln(y, q, s > 0 ? CW.a0 : -CW.a1, q + 0.5, s > 0 ? CW.a1 : -CW.a0); ln(y, s > 0 ? CW.a0 : -CW.a1, q, s > 0 ? CW.a1 : -CW.a0, q + 0.5); }
      ln(p, s > 0 ? 0.2 : -W + 0.2, s > 0 ? CW.stop : -CW.stop - 0.5, s > 0 ? W - 0.2 : -0.2, s > 0 ? CW.stop + 0.5 : -CW.stop);   // 옆길 정지선
      ln(p, s > 0 ? CW.stop : -CW.stop - 0.5, s > 0 ? -W + 0.2 : 0.2, s > 0 ? CW.stop + 0.5 : -CW.stop, s > 0 ? -0.2 : W - 0.2);   // 큰길 정지선
      [0.10, -0.10].forEach(function (d) { ln(y, s > 0 ? CW.stop : -FX, d - 0.05, s > 0 ? FX : -CW.stop, d + 0.05); ln(y, d - 0.05, s > 0 ? CW.stop : -FZ, d + 0.05, s > 0 ? FZ : -CW.stop); });
    });
    // 길가 주차 자리
    for (i = 0; i <= 6; i++) ln(p, BAY.x0 + i * 6 - 0.05, W + 0.1, BAY.x0 + i * 6 + 0.05, BAY.z - 0.05); ln(p, BAY.x0, W + 0.05, BAY.x1, W + 0.17);
    put(p, L.paint(WH, 0.30), { flat: true, order: 2 }); put(y, L.paint(YL, 0.24), { flat: true, order: 2 });
    function deco(tex, x, z, w, h, ry, y0) { var m = new T3.Mesh(new T3.PlaneGeometry(w, h), L.mat({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { ground: true, key: 'gdec' })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.rotation.y = ry; m.position.set(x, (y0 || 0) + 0.012, z); m.receiveShadow = true; m.renderOrder = 3; m.updateMatrix(); m.matrixAutoUpdate = false; S.add(m); return m; }
    self.deco = deco; var sz = word('어린이\n보호구역', 2.6, 5.4, '#f3f0e6'), c = L.canvas(256), g = c.getContext('2d'); g.strokeStyle = '#d8402c'; g.lineWidth = 26; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.fillStyle = '#f6f3ea'; g.beginPath(); g.arc(128, 128, 94, 0, 7); g.fill(); g.fillStyle = '#22252a'; g.font = '900 130px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30', 128, 138); var t30 = L.tex(c, { rep: false });
    deco(sz, -24, W / 2, 2.6, 5.4, -PI / 2); deco(t30, -18.6, W / 2, 2.2, 3.4, -PI / 2); deco(sz, 24, -W / 2, 2.6, 5.4, PI / 2); deco(t30, 18.6, -W / 2, 2.2, 3.4, PI / 2); deco(sz, W / 2, 27, 2.6, 5.4, 0); deco(t30, W / 2, 21.5, 2.2, 3.4, 0);
    // 노란 발자국: 연석에서 한 걸음 물러선 자리(횡단보도 앞 기다리는 곳)
    var fc = L.canvas(256), f = fc.getContext('2d'); f.fillStyle = '#ffd21f'; f.beginPath(); f.arc(128, 128, 122, 0, 7); f.fill(); f.fillStyle = '#23262b'; [[92, -1], [164, 1]].forEach(function (k) { f.save(); f.translate(k[0], 128); f.rotate(k[1] * 0.08); f.beginPath(); f.ellipse(0, -26, 23, 36, 0, 0, 7); f.fill(); f.beginPath(); f.ellipse(-k[1] * 2, 44, 17, 21, 0, 0, 7); f.fill(); f.restore(); }); var ft = L.tex(fc, { rep: false }), zc = (CW.a0 + CW.a1) / 2;
    self.feet = [[-W - 1.25, zc - 0.7, -PI / 2], [-W - 1.25, zc + 0.7, -PI / 2], [W + 1.25, zc - 0.7, PI / 2], [W + 1.25, zc + 0.7, PI / 2]]; self.feet.forEach(function (k) { deco(ft, k[0], k[1], 0.78, 0.78, k[2], SY); });
    // 점자블록
    var tc = L.canvas(128), tg = tc.getContext('2d'); tg.fillStyle = '#d9b02c'; tg.fillRect(0, 0, 128, 128); for (i = 0; i < 6; i++) for (var j = 0; j < 6; j++) { tg.fillStyle = '#b98f1c'; tg.beginPath(); tg.arc(12 + i * 21, 13 + j * 21, 6.6, 0, 7); tg.fill(); tg.fillStyle = '#ecc84a'; tg.beginPath(); tg.arc(11 + i * 21, 11.4 + j * 21, 5.4, 0, 7); tg.fill(); }
    var tk = new Geo(); [1, -1].forEach(function (s) { [1, -1].forEach(function (k) { var a = s > 0 ? CW.a0 : -CW.a1, b = s > 0 ? CW.a1 : -CW.a0, e0 = k > 0 ? W + 0.30 : -W - 0.72, e1 = k > 0 ? W + 0.72 : -W - 0.30; tk.rect(e0, a, e1, b, SY + 0.006, null, 0.6); tk.rect(a, e0, b, e1, SY + 0.006, null, 0.6); }); }); put(tk, L.mat({ map: L.tex(tc), roughness: 0.8 }, { ground: true, key: 'gstd' }), { flat: true });
  })();

  // ───────── 건물 ─────────
  (function () {
    var by = {}, rf = new Geo(), aw = new Geo(), r = TG.makeRNG(37), k = 0; function G(f) { var q = f.m.uuid; return (by[q] || (by[q] = { g: new Geo(), m: f.m })).g; }
    function prism(P, y0, y1, f, tint, skip, skip2) { for (var i = 0; i < P.length; i++) { if (i === skip || i === skip2) continue; var a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = Math.max(1, Math.round(l / f.w * 2)) / 2, ny = Math.max(1, Math.round((y1 - y0) / f.h * 4)) / 4; if (l < f.w * 0.3) nx = l / f.w; if (f.h === 5) nx = Math.max(1, Math.round(l / 4)) / 10;   /* 가게는 4m 한 칸. 모퉁이에서 간판이 잘리지 않게 칸 수를 맞춘다 */ var u = f.h === 5 ? (r() * 10 | 0) / 10 : 0; G(f).quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [u, 0, u + nx, ny], tint); } }
    function box(x0, x1, z0, z1, y0, y1, f, tint, top) { var P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; prism(P, y0, y1, f, tint); if (top === false) return; rf.flat(P, y1, null, 5); for (var i = 0; i < 4; i++) { var a = P[i], b = P[(i + 1) % 4]; rf.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y1 + 1, a[1]], [b[0], y1 + 1, b[1]], [0, 0, 2, 0.3]); rf.quad([a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y1 + 1, b[1]], [a[0], y1 + 1, a[1]], [0, 0, 2, 0.3]); } }
    // 실제 가게(가까운 차례): 큰길 남·북쪽과 옆길 서쪽 줄에 방향대로 나눈다. 한 면 = 열 칸 40m
    var ROW = {}, AP = false; if (NR && NR.shops.length >= 6) (function () {
      var A = { S: [], N: [], W: [] }, cap = low ? 10 : 20, rest = [], K2; NR.shops.forEach(function (s) { var q = s.x < 0 && -s.x > Math.abs(s.z) ? 'W' : s.z > 0 ? 'S' : 'N'; if (A[q].length < cap) A[q].push(s); else rest.push(s); });
      for (K2 in A) { while (A[K2].length < cap && rest.length) A[K2].push(rest.shift()); if (!A[K2].length) A[K2] = NR.shops.slice(0, cap); var B = []; while (B.length < Math.max(10, Math.floor(A[K2].length / 10) * 10)) B.push(A[K2][B.length % A[K2].length]); ROW[K2] = { L: B, n: 0, f: {}, rev: K2 === 'N' }; } ROW.W2 = { L: ROW.W.L, n: 0, f: ROW.W.f, rev: false, off: 10 }; ROW.W.rev = true; ROW.S.n = ROW.N.n = 4; ROW.W.n = 3; ROW.W2.n = 4; AP = true;   /* 앞 칸은 모퉁이 가게 몫 */
    })();
    function front(P, i, id, first) {   // 길 쪽 벽 한 면: 교차로에 가까운 칸부터 차례로 이름을 준다
      var R0 = ROW[id], a = P[i], b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 4)), keep = R0.n, at, pg; if (first) R0.n = 0; at = R0.n % 10; if (at + n > 10) { R0.n += 10 - at; at = 0; } pg = Math.floor((R0.n + (R0.off || 0)) / 10) % (R0.L.length / 10); R0.n = first ? keep : R0.n + n;
      var key = pg + (R0.rev ? 'r' : ''), f = R0.f[key]; if (!f) { var L1 = R0.L.slice(pg * 10, pg * 10 + 10); if (R0.rev) L1.reverse(); f = R0.f[key] = KIT.shops(L1); } var u = R0.rev ? 1 - (at + n) / 10 : at / 10; G(f).quad([b[0], SY, b[1]], [a[0], SY, a[1]], [a[0], 5, a[1]], [b[0], 5, b[1]], [u, 0, u + n / 10, 1], 1);
    }
    function shop(x0, x1, z0, z1, fl, side, id, side2, id2) { var f = KIT.face('low' + (k++ % 3)), h = 5 + fl * 3.3; if (AP) { var PP0 = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], IW = { 'z-': 0, 'x+': 1, 'z+': 2 }, iw = IW[side], i2 = side2 ? IW[side2] : -1; front(PP0, iw, id, !!side2); if (side2) front(PP0, i2, id2, true); prism(PP0, SY, 5, KIT.face('low' + ((k + 1) % 3)), 1, iw, i2); } else box(x0, x1, z0, z1, SY, 5, KIT.shops(), 1, false); box(x0, x1, z0, z1, 5, h, f, 0.94 + r() * 0.12); rf.box(x0 + 2, x0 + 5, h, h + 2.4, z0 + 2, z0 + 5, 0.9, 5);
      for (var q = 0; q < (side[0] === 'z' ? x1 - x0 : z1 - z0) - 4; q += 4) if (r() < 0.55) { var c = [[0.72, 0.20, 0.15], [0.15, 0.42, 0.30], [0.95, 0.72, 0.18], [0.20, 0.33, 0.58]][r() * 4 | 0], s = side[1] === '+' ? 1 : -1, e = side[0] === 'z' ? (s > 0 ? z1 : z0) : (s > 0 ? x1 : x0), A = side[0] === 'z' ? function (u, y, d) { return [x0 + u, y, e + s * d]; } : function (u, y, d) { return [e + s * d, y, z0 + u]; }; aw.quad(A(q + 0.4, 3.0, 1.2), A(q + 3.9, 3.0, 1.2), A(q + 3.9, 3.4, 0.02), A(q + 0.4, 3.4, 0.02), null, c); aw.quad(A(q + 0.4, 2.78, 1.2), A(q + 3.9, 2.78, 1.2), A(q + 3.9, 3.0, 1.2), A(q + 0.4, 3.0, 1.2), null, c); } }
    var E = W + SW, x, z, w;   // 건물 앞면 = 연석에서 4.4m 안쪽
    for (x = -14; x > -FX + 8; x -= w + 0.8) { w = 12 + r() * 9; var bay = x - w < BAY.x1 + 6 && x > BAY.x0 - 6; shop(x - w, x, E + (bay ? 2.2 : 0.2), E + 14, 1 + r() * 3 | 0, 'z-', 'S'); shop(x - w, x, -E - 14, -E - 0.2, 1 + r() * 3 | 0, 'z+', 'N'); }
    for (z = 24; z < FZ - 6; z += w + 0.8) { w = 12 + r() * 8; shop(-E - 14, -E - 0.2, z, z + w, 1 + r() * 3 | 0, 'x+', 'W'); }
    for (z = -24; z > -FZ + 6; z -= w + 0.8) { w = 12 + r() * 8; shop(-E - 14, -E - 0.2, z - w, z, 1 + r() * 3 | 0, 'x+', 'W2'); }
    shop(-26, -11.2, E + 2.17, 23, 2, 'x+', 'W', 'z-', 'S'); shop(-26, -11.2, -23, -E - 0.17, 1, 'x+', 'W2', 'z+', 'N');   // 모퉁이 가게는 옆줄 가게보다 살짝 앞(좁은 틈에 간판이 끼지 않게)
    // 뒤편 아파트
    [[-70, 62], [-40, 70], [-104, 58], [-60, -58], [-30, -76], [-100, -66], [96, 60], [104, -40], [80, -84], [40, -96], [118, 24], [30, 112], [70, 104]].forEach(function (b, i) { if (low && i % 3 === 2) return; var h = 2.9 * (11 + (i * 7) % 9), wd = i % 2 ? [15, 34] : [34, 14]; box(b[0] - wd[0] / 2, b[0] + wd[0] / 2, b[1] - wd[1] / 2, b[1] + wd[1] / 2, 0, h, KIT.face('apt'), 0.92 + (i % 4) * 0.05); });
    // 학교: 4층 교사 + 현관 + 시계
    var f = KIT.face('inst'); box(24, 78, 80, 94, SY, 13.4, f, 1.08); box(64, 78, 40, 80, SY, 13.4, f, 1.04); box(44, 54, 76.5, 80, SY, 4.6, KIT.lobby(), 1); box(45, 53, 79, 82, 13.4, 17.6, f, 1.1);
    if (NR) landmarks();
    for (var q in by) { var m = put(by[q].g, by[q].m); m.userData.wall = true; } put(rf, L.concrete(0xbab7b0)); put(aw, L.mat({ color: 0xffffff, roughness: 0.8, vertexColors: true, side: T3.DoubleSide }, { key: 'std' }));
    var c = L.canvas(256), g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.fill(); g.lineWidth = 10; g.strokeStyle = '#2b3a55'; g.stroke(); g.fillStyle = '#2b3a55'; for (var i = 0; i < 12; i++) { g.save(); g.translate(128, 128); g.rotate(i * PI / 6); g.fillRect(-5, -108, 10, 22); g.restore(); } g.lineCap = 'round'; g.lineWidth = 13; g.beginPath(); g.moveTo(128, 128); g.lineTo(84, 104); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(128, 128); g.lineTo(188, 172); g.stroke(); var cl = new T3.Mesh(new T3.CircleGeometry(1.25, 36), L.mat({ map: L.tex(c, { rep: false }), roughness: 0.5 }, { key: 'std' })); cl.position.set(49, 15.7, 78.94); cl.rotation.y = PI; cl.updateMatrix(); cl.matrixAutoUpdate = false; S.add(cl);

    // 내 둘레의 유치원·어린이집·관공서·학교: 동쪽 큰길가 여덟 자리 + 놀이터 뒤. 이름은 자료, 건물 모양은 그림
    function board(txt, sub, x, y, z, ry, w, col) { var c = L.canvas(1024, 200), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 1024, 200); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 118px "Noto Sans KR","Malgun Gothic",sans-serif'; g.fillText(txt, 512, sub ? 82 : 104, 970); if (sub) { g.font = '700 46px "Noto Sans KR","Malgun Gothic",sans-serif'; g.globalAlpha = 0.85; g.fillText(sub, 512, 166, 900); } sign(L.tex(c, { rep: false }), w, w * 200 / 1024, x, y, z, ry); }
    function landmarks() {
      var COL = { 경찰: '#17479e', 소방: '#b3261e', 우체국: '#a8381b', 주민센터: '#1e6b57', 유치원: '#d8742a', 어린이집: '#c98a1a' }, Q = [], gv = NR.gov.slice(), kd = NR.kids.slice(), ed = NR.edu.slice(), i, b, E1 = W + SW;
      b = kd.shift(); if (b) { box(35, 55, -61, -47, SY, 7.2, KIT.face('low1'), 1.12); box(42, 48, -47, -44.4, SY, 3.4, KIT.lobby(), 1); board(b.n, b.n.slice(-b.k.length) === b.k ? '' : b.k, 45, 5.9, -46.9, 0, 9, COL[b.k]); }
      while (gv.length || kd.length || ed.length) { if (gv.length) Q.push(gv.shift()); if (kd.length) Q.push(kd.shift()); if (ed.length) Q.push(ed.shift()); }
      Q.slice(0, 7).sort(function (p, q) { return p.d - q.d; }).forEach(function (p, j) { var n = j % 2 === 0, x0 = 64 + (j / 2 | 0) * 20 + (n ? 0 : 1), x1 = x0 + 17, kid = p.k === '유치원' || p.k === '어린이집', h = kid ? 7.2 : /경찰|소방|우체국/.test(p.k) && !/경찰서|소방서/.test(p.n) ? 7.6 : 13.6, z0 = n ? -E1 - 17 : E1 + 3, z1 = n ? -E1 - 3 : E1 + 17, fz = n ? z1 : z0, s = n ? 1 : -1, xm = (x0 + x1) / 2;
        box(x0, x1, z0, z1, SY, h, KIT.face(kid ? 'low1' : 'inst'), kid ? 1.12 : 1.02 + (j % 3) * 0.04); box(xm - 3.2, xm + 3.2, Math.min(fz, fz + s * 2), Math.max(fz, fz + s * 2), SY, 3.4, KIT.lobby(), 1); board(p.n, kid && p.n.slice(-p.k.length) !== p.k ? p.k : '', xm, h - 1.25, fz + s * 0.12, n ? 0 : PI, 11, COL[p.k] || '#2b3f63'); });
      // 둘레의 실제 건물 윤곽(서울 여섯 구만 자료가 있다): 무대 바깥 자리에 실제 크기로
      var nB = low ? 0 : L.q === 'mid' ? 260 : 460; NR.bld.forEach(function (q) { if (nB <= 0 || q.p.length < 3 || q.p.some(function (p) { return Math.abs(p[0]) < FX + 6 && Math.abs(p[1]) < FZ + 6; })) return; nB--; var P = q.p, a = 0, i; for (i = 0; i < P.length; i++) { var m = P[i], w = P[(i + 1) % P.length]; a += m[0] * w[1] - w[0] * m[1]; } if (a < 0) P = P.slice().reverse(); var lv = q.lv || 3 + Math.abs(Math.round(q.x * 7 + q.z)) % 3, h = Math.min(120, lv * 3.1 + 0.6); prism(P, -0.05, h, KIT.face(lv >= 10 ? (Math.abs(a) / 2 > 1400 ? 'office' : 'apt') : 'low' + Math.abs(Math.round(q.x)) % 3), 0.94 + (Math.abs(q.z) % 10) * 0.012); var o = P.map(function (p) { return new T3.Vector2(p[0], p[1]); }); T3.ShapeUtils.triangulateShape(o, []).forEach(function (t) { rf.flat([P[t[0]], P[t[1]], P[t[2]]], h, null, 5); }); });
    }
  })();

  // ───────── 내 둘레: 지하철역 출입구 · 정류장 · 산과 물 ─────────
  if (NR) (function () {
    var g = new Geo(), gl = new Geo(), dk = new Geo(), ST = [0.62, 0.64, 0.66], i;
    function plate(txt, col, w, h, x, y, z, ry, fg) { var c = L.canvas(512, Math.round(512 * h / w)), q = c.getContext('2d'); q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); q.fillStyle = fg || '#fff'; q.textAlign = 'center'; q.textBaseline = 'middle'; var ls = txt.split('\n'), lh = c.height / ls.length; ls.forEach(function (t, i) { var px = lh * 0.66; q.font = '900 ' + px + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; q.fillText(t, 256, lh * (i + 0.53), 480); }); sign(L.tex(c, { rep: false }), w, h, x, y, z, ry, true); }
    if (NR.sub) {   // 북동쪽 보도 뒤: 계단 지붕과 기둥 표지
      var x0 = 12.6, x1 = 19.4, z1 = -W - SW - 0.5, z0 = z1 - 3.2, zm = (z0 + z1) / 2, nm = NR.sub.n, no = NR.sub.no ? NR.sub.no + '번 출구' : '', ln = (NR.sub.lines || []).join(' · ');
      dk.box(x0 + 0.3, x1 - 0.3, SY + 0.015, SY + 0.03, z0 + 0.3, z1 - 0.3, [0.05, 0.05, 0.06]); for (i = 0; i < 9; i++) g.box(x0 + 0.3 + i * 0.30, x0 + 0.3 + i * 0.30 + 0.05, SY + 0.03, SY + 0.045, z0 + 0.35, z1 - 0.35, [0.72, 0.62, 0.20]);
      [z0, z1].forEach(function (z) { g.box(x0, x1, SY, 1.05, z - 0.11, z + 0.11, [0.80, 0.79, 0.76], 3); gl.box(x0 + 0.1, x1 - 0.1, 1.05, 2.5, z - 0.02, z + 0.02); }); g.box(x1 - 0.22, x1, SY, 1.05, z0, z1, [0.80, 0.79, 0.76], 3); gl.box(x1 - 0.06, x1 - 0.02, 1.05, 2.5, z0, z1); [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1].forEach(function (x) { [z0, z1].forEach(function (z) { g.box(x - 0.05, x + 0.05, 1.0, 2.62, z - 0.05, z + 0.05, ST); }); }); g.box(x0 - 0.7, x1 + 0.2, 2.62, 2.78, z0 - 0.35, z1 + 0.35, [0.30, 0.33, 0.37]);
      plate(nm + (no ? ' ' + no : ''), '#22405f', 4.6, 0.62, (x0 + x1) / 2, 2.98, z1 + 0.36, 0); plate(nm + (no ? '\n' + no : ''), '#22405f', 2.2, 0.8, x0 - 0.72, 3.1, zm, -PI / 2);
      g.box(x0 - 1.0, x0 - 0.86, SY, 4.3, z1 - 0.07, z1 + 0.07, ST); self.poles.push([x0 - 0.93, z1, 0.1]); [0.14, -0.14].forEach(function (d) { plate((ln ? ln + '\n' : '') + nm, '#1d5f9e', 1.25, ln ? 0.95 : 0.55, x0 - 0.93, 3.7, z1 + d * 0.62, d > 0 ? 0 : PI); });
    }
    if (NR.bus) {   // 남동쪽 큰길 보도: 정류장 지붕과 표지
      var bx = 48.5, bz = W + SW - 0.35; g.box(bx - 2.2, bx + 2.2, 2.45, 2.55, bz - 1.35, bz + 0.1, [0.24, 0.27, 0.31]); [-2.1, 2.1].forEach(function (d) { g.box(bx + d - 0.05, bx + d + 0.05, SY, 2.45, bz - 0.05, bz + 0.05, ST); self.poles.push([bx + d, bz, 0.08]); }); gl.box(bx - 2.05, bx + 2.05, 0.4, 2.3, bz - 0.02, bz + 0.02); g.box(bx - 1.5, bx + 1.5, 0.56, 0.62, bz - 0.55, bz - 0.15, [0.55, 0.42, 0.28]); [-1.3, 1.3].forEach(function (d) { g.box(bx + d - 0.04, bx + d + 0.04, SY, 0.56, bz - 0.45, bz - 0.25, ST); });
      g.box(bx - 3.34, bx - 3.26, SY, 2.9, W + 0.86, W + 0.94, ST); self.poles.push([bx - 3.3, W + 0.9, 0.06]); [1, -1].forEach(function (s) { plate(NR.bus.n + (NR.bus.no ? '\n' + NR.bus.no : ''), '#2f6f4f', 1.0, 0.62, bx - 3.3 + s * 0.05, 2.6, W + 0.9, s * PI / 2); }); plate(NR.bus.n, '#2b3440', 3.4, 0.34, bx, 2.76, bz - 1.36, PI);
    }
    put(g, vc({ metalness: 0.3, roughness: 0.5 })); put(dk, vc({ roughness: 0.95 }), { flat: true }); put(gl, L.mat({ color: 0xbfd6e2, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0.2, depthWrite: false, side: T3.DoubleSide }, { key: 'std' }), { order: 4 });
    // 산: 실제 숲의 방향과 넓이. 땅 높이 자료가 없어 높이는 그림이다. 무대와 겹치면 바깥으로 민다
    var h = new Geo(), wt = new Geo(); NR.hills.forEach(function (m, k) { var d = Math.max(m.d, 190 + m.r * 0.95), ux = m.x / (m.d || 1), uz = m.z / (m.d || 1), cx = ux * d, cz = uz * d, H = Math.min(95, 12 + m.r * 0.26), n = 28, rn = 7, V = [], i, j, rr = TG.makeRNG(900 + k); var wob = []; for (i = 0; i < n; i++) wob.push(0.85 + 0.3 * rr()); function pt(i, j) { var t = j / rn, a = i / n * 6.2832, w = (wob[i % n] + wob[(i + 1) % n] + wob[(i + n - 1) % n]) / 3, q = m.r * t * w; return [cx + Math.cos(a) * q, -0.06 + H * Math.pow(Math.cos(t * PI / 2), 1.3) * (1 + 0.10 * Math.sin(i * 1.7 + j * 2.1) * t), cz + Math.sin(a) * q]; }
      for (j = 0; j < rn; j++) for (i = 0; i < n; i++) { var A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D = pt(i, j + 1), v = 0.85 + rr() * 0.3, c = [0.13 * v, 0.21 * v, 0.085 * v]; h.quad(D, C, B, A, null, c); } });
    NR.water.forEach(function (r) { if (r.some(function (p) { return Math.abs(p[0]) < FX + 4 && Math.abs(p[1]) < FZ + 4; })) return; var a = r.map(function (p) { return new T3.Vector2(p[0], p[1]); }); T3.ShapeUtils.triangulateShape(a, []).forEach(function (t) { wt.flat([r[t[0]], r[t[1]], r[t[2]]], -0.03, null, 8); }); });
    put(h, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.98, envMapIntensity: 0.35, side: T3.DoubleSide }, { key: 'std' })); put(wt, L.mat({ color: 0x4f7488, roughness: 0.12, metalness: 0.1 }, { key: 'std' }), { flat: true });
  })();

  // ───────── 학교 담장 · 교문 · 길가 울타리 ─────────
  function sign(tex, w, h, x, y, z, ry, back) { var m = new T3.Mesh(new T3.PlaneGeometry(w, h), L.mat({ map: tex, roughness: 0.5, transparent: true, alphaTest: 0.3 }, { key: 'std' })); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; S.add(m); if (back) { var b = new T3.Mesh(m.geometry, L.mat({ color: 0x8b9094, roughness: 0.6 }, { key: 'std' })); b.position.set(x - Math.sin(ry) * 0.02, y, z - Math.cos(ry) * 0.02); b.rotation.y = ry + PI; b.updateMatrix(); b.matrixAutoUpdate = false; S.add(b); } return m; }
  (function () {
    var f = new Geo(), pl = new Geo(), rl = new Geo(), GR = [0.16, 0.42, 0.30], E = W + SW + 0.2, i, x, z, GZ = self.GATE = 24;
    function fence(ax, a0, a1, c) { for (var q = a0; q < a1 - 0.1; q += 2) { var e = Math.min(a1, q + 2), B = function (u0, u1, y0, y1, d, col) { if (ax === 'x') f.box(u0, u1, y0, y1, c - d, c + d, col); else f.box(c - d, c + d, y0, y1, u0, u1, col); }; B(q, q + 0.08, SY, 1.75, 0.04, GR); [0.35, 1.68].forEach(function (y) { B(q, e, y, y + 0.05, 0.025, GR); }); for (var k = q + 0.16; k < e; k += 0.16) B(k, k + 0.022, 0.38, 1.70, 0.011, GR); } pl[ax === 'x' ? 'box' : 'box'](ax === 'x' ? a0 : c - 0.12, ax === 'x' ? a1 : c + 0.12, SY, 0.36, ax === 'x' ? c - 0.12 : a0, ax === 'x' ? c + 0.12 : a1, 0.95, 3); }
    fence('z', 13, GZ - 3.2, E); fence('z', GZ + 3.2, 78, E); fence('x', 13, 62, E);
    [-3, 3].forEach(function (d) { pl.box(E - 0.45, E + 0.45, SY, 3.0, GZ + d - 0.45, GZ + d + 0.45, [0.86, 0.80, 0.70], 3); pl.box(E - 0.55, E + 0.55, 3.0, 3.18, GZ + d - 0.55, GZ + d + 0.55, 0.9, 3); });
    var nt = L.canvas(1024, 160), g = nt.getContext('2d'); g.fillStyle = '#1f6e8c'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.font = '900 104px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NR && NR.school ? NR.school.n : '새싹초등학교', 512, 86, 960); rl.box(E - 0.06, E + 0.06, 3.5, 4.5, GZ - 3.2, GZ + 3.2, [0.12, 0.40, 0.50]); [-3.2, 3.2].forEach(function (d) { rl.box(E - 0.07, E + 0.07, 3.1, 4.6, GZ + d - 0.07, GZ + d + 0.07, [0.8, 0.82, 0.84]); }); sign(L.tex(nt, { rep: false }), 6.0, 0.94, E - 0.08, 4.0, GZ, -PI / 2);
    // 보행자 방호울타리: 연석에서 0.35m, 횡단보도·모퉁이 앞은 비운다
    function guard(ax, a0, a1, c) { for (var q = a0; q < a1; q += 2) { var P = ax === 'x' ? [q, c] : [c, q], P2 = ax === 'x' ? [Math.min(a1, q + 2), c] : [c, Math.min(a1, q + 2)]; rl.box(P[0] - 0.035, P[0] + 0.035, SY, 1.0, P[1] - 0.035, P[1] + 0.035, [0.90, 0.72, 0.16]); [0.52, 0.94].forEach(function (y) { rl.tube([P[0], y, P[1]], [P2[0], y, P2[1]], 0.028, 0.028, 6, [0.88, 0.90, 0.90]); }); } }
    guard('z', CW.a1 + 3.5, 20, W + 0.38); guard('z', 28, 60, W + 0.38); guard('z', CW.a1 + 3.5, 60, -W - 0.38); guard('x', CW.a1 + 3.5, 60, W + 0.38); guard('x', -26, -CW.a1 - 3.5, W + 0.38); guard('x', -60, -CW.a1 - 3.5, -W - 0.38); guard('x', CW.a1 + 3.5, 60, -W - 0.38);
    put(f, vc({ metalness: 0.2, roughness: 0.5 })); put(pl, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.85 }, { key: 'std' })); put(rl, vc({ metalness: 0.4, roughness: 0.42 }));
    // 놀이터(북동): 미끄럼틀과 그네
    var pg = new Geo(), C1 = [0.86, 0.22, 0.16], C2 = [0.96, 0.74, 0.12], C3 = [0.14, 0.46, 0.76]; [[24, -26], [26, -26], [24, -24], [26, -24]].forEach(function (p) { pg.box(p[0] - 0.06, p[0] + 0.06, SY, 3.0, p[1] - 0.06, p[1] + 0.06, C3); }); pg.box(24, 26, 1.7, 1.8, -26, -24, C2); pg.box(23.8, 26.2, 3.0, 3.1, -26.2, -23.8, C1); pg.quad([26, 1.75, -24.4], [29.6, 0.35, -24.4], [29.6, 0.35, -25.6], [26, 1.75, -25.6], null, C1); pg.quad([26, 1.75, -25.6], [29.6, 0.35, -25.6], [29.6, 0.35, -24.4], [26, 1.75, -24.4], null, C1); [-24.4, -25.6].forEach(function (zz) { pg.quad([26, 1.75, zz], [29.6, 0.35, zz], [29.6, 0.65, zz], [26, 2.05, zz], null, C2); pg.quad([29.6, 0.35, zz], [26, 1.75, zz], [26, 2.05, zz], [29.6, 0.65, zz], null, C2); }); [14, 19].forEach(function (xx) { pg.tube([xx, SY, -27], [xx, 2.6, -26], 0.05, 0.05, 6, C3); pg.tube([xx, SY, -25], [xx, 2.6, -26], 0.05, 0.05, 6, C3); }); pg.tube([14, 2.6, -26], [19, 2.6, -26], 0.05, 0.05, 6, C3); [15.4, 17.4].forEach(function (xx) { [0, 0.5].forEach(function (d) { pg.tube([xx + d, 0.6, -26], [xx + d, 2.6, -26], 0.012, 0.012, 4, 0.5); }); pg.box(xx - 0.05, xx + 0.55, 0.56, 0.61, -26.12, -25.88, C1); }); put(pg, vc({ metalness: 0.1 }));
  })();

  // ───────── 신호등 · 가로등 · 표지 ─────────
  var SIG = self.SIG = { ped: [], car: [] }; L.lamps = [];
  (function () {
    var st = new Geo(), bx = new Geo(), sb = new TG.GeoBuilder(), GR = [0.36, 0.39, 0.42], BK = [0.03, 0.035, 0.04], DY = [0.95, 0.70, 0.10], K = W + 0.95, i;
    // 차량 신호: 건너편 모퉁이 보도에서 팔을 뻗는다. h = 보는 차의 진행 방향
    function mast(px, pz, ax, az, h, grp) { st.tube([px, SY, pz], [px, 6.0, pz], 0.10, 0.085, 10, GR); st.tube([px, 5.75, pz], [ax, 5.85, az], 0.06, 0.045, 8, GR); var f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]]; var m0 = 0.4, lm = []; TG.sigBody(sb, ax - f[0] * 0.22, 5.52, az - f[1] * 0.22, h + PI, 3, 1, m0, 0.2, 0xf0b012); [-0.4, 0.4].forEach(function (o) { st.tube([ax + r[0] * o - f[0] * 0.1, 5.6, az + r[1] * o - f[1] * 0.1], [ax + r[0] * o, 5.86, az + r[1] * o], 0.018, 0.018, 6, GR); });
      [['r', -1], ['y', 0], ['g', 1]].forEach(function (q) { var m = new T3.Mesh(new T3.PlaneGeometry(m0, m0), new T3.MeshBasicMaterial({ map: TG.tex.signalLens(q[0], true), toneMapped: false })); m.position.set(ax + r[0] * q[1] * m0 - f[0] * 0.22, 5.52, az + r[1] * q[1] * m0 - f[1] * 0.22); m.rotation.y = h + PI; m.userData.k = q[0]; S.add(m); lm.push(m); }); SIG.car.push({ m: lm, g: grp }); }
    mast(CR + 0.2, K + 0.9, CR + 0.2, 1.9, PI / 2, 'x'); mast(-CR - 0.2, -K - 0.9, -CR - 0.2, -1.9, -PI / 2, 'x'); mast(K + 0.9, -CR - 0.2, 1.9, -CR - 0.2, PI, 'z'); mast(-K - 0.9, CW.a1 + 0.9, -1.9, CW.a1 + 0.9, 0, 'z');
    // 보행 신호: 횡단보도 끝 보도 위. 사람 모양 두 칸 + 남은 시간
    function ped(x, z, h, grp) { st.tube([x, SY, z], [x, 3.6, z], 0.065, 0.06, 8, GR); var f = [Math.sin(h), Math.cos(h)], o = { g: grp, x: x, z: z }, pm = 0.42, d = 0.26, m = new T3.Mesh(new T3.PlaneGeometry(pm, pm * 3), new T3.MeshBasicMaterial({ map: TG.tex.pedHead(false), toneMapped: false })); TG.sigBody(sb, x + f[0] * d, 2.88, z + f[1] * d, h, 1, 3, pm, 0.17, 0x040506, true); m.position.set(x + f[0] * d, 2.88, z + f[1] * d); m.rotation.y = h; S.add(m); o.m = m; SIG.ped.push(o); st.box(x - 0.09, x + 0.09, 1.0, 1.28, z - 0.09, z + 0.09, DY); }
    var a = CW.a1 + 0.35; [1, -1].forEach(function (s) { ped(-K, s * a, PI / 2, 'x'); ped(K, s * a, -PI / 2, 'x'); ped(s * a, -K, 0, 'z'); ped(s * a, K, PI, 'z'); });   // g:'x' = 큰길 녹색일 때 옆길 횡단보도가 녹색
    // 바닥 신호등: 연석을 따라 불 켜지는 띠
    self.strip = [1, -1].map(function (s) { var m = new T3.Mesh(new T3.PlaneGeometry(0.16, CW.a1 - CW.a0), new T3.MeshBasicMaterial({ color: 0xff3a28, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -PI / 2; m.position.set(s * (W + 0.22), SY + 0.012, (CW.a0 + CW.a1) / 2); S.add(m); return m; });
    self.setSig = function (carX, pedX, left) {   // carX: 큰길 차량 g|y|r · pedX: 옆길 횡단보도 g|r|b(깜빡임) · left 남은 초
      if (carX === 'b') { var bl = (Date.now() / 1000 | 0) % 2; if (self.clock !== undefined) bl = Math.floor(self.clock * 1.2) % 2; SIG.car.forEach(function (c) { c.m.forEach(function (m, j) { m.material.map = TG.tex.signalLens(m.userData.k, j === 1 && !!bl); }); }); SIG.ped.forEach(function (p) { p.m.material.map = TG.tex.pedHead(true, -1); }); self.strip.forEach(function (m) { m.material.color.setHex(0x20242a); }); return; }
      var cz = carX === 'r' ? 'g' : 'r', pz = carX === 'r' ? 'g' : 'r'; SIG.car.forEach(function (c) { var v = c.g === 'x' ? carX : cz, on = v === 'r' ? 0 : v === 'y' ? 1 : 2; c.m.forEach(function (m, j) { m.material.map = TG.tex.signalLens(m.userData.k, j === on); }); });
      SIG.ped.forEach(function (p) { var v = p.g === 'x' ? pedX : pz, g = v === 'g' || v === 'b'; p.m.material.map = g ? TG.tex.pedHead(true, p.g === 'x' ? Math.min(99, Math.ceil(left || 0)) : 0, v === 'b' && self.clock !== undefined && Math.floor(self.clock * 2) % 2 === 1) : TG.tex.pedHead(false); }); self.strip.forEach(function (m) { m.material.color.setHex(pedX === 'g' || pedX === 'b' ? 0x18e890 : 0xff3a28); });
    };
    self.sigs = function () { var o = []; SIG.car.forEach(function (c) { c.m.forEach(function (m) { if (m.material.map === TG.tex.signalLens(m.userData.k, true)) o.push([m.position.x, m.position.y, m.position.z, m.userData.k, Math.sin(m.rotation.y), Math.cos(m.rotation.y)]); }); }); return o; };
    // 가로등 · 표지판
    function lamp(x, z, dx, dz) { st.tube([x, SY, z], [x, 7.6, z], 0.085, 0.06, 8, GR); st.tube([x, 7.5, z], [x + dx * 1.7, 7.95, z + dz * 1.7], 0.045, 0.035, 6, GR); bx.box(x + dx * 2.0 - 0.34, x + dx * 2.0 + 0.34, 7.9, 8.02, z + dz * 2.0 - 0.34, z + dz * 2.0 + 0.34, [0.75, 0.77, 0.78]); L.lamps.push([x + dx * 2.6, z + dz * 2.6]); }
    [-22, -72, -100, 26, 52, 80].forEach(function (x) { lamp(x, W + 0.85, 0, -1); }); [-34, -58, -86, 40, 66].forEach(function (x) { lamp(x, -W - 0.85, 0, 1); }); [32, 54, 76].forEach(function (z) { lamp(-W - 0.85, z, 1, 0); }); [44, 68].forEach(function (z) { lamp(W + 0.85, z, -1, 0); }); [-30, -56].forEach(function (z) { lamp(-W - 0.85, z, 1, 0); lamp(W + 0.85, z - 12, -1, 0); });
    var c = L.canvas(300, 420), g = c.getContext('2d'); g.clearRect(0, 0, 300, 420); g.fillStyle = '#1b4f9c'; g.beginPath(); g.moveTo(150, 4); g.lineTo(294, 110); g.lineTo(294, 270); g.lineTo(6, 270); g.lineTo(6, 110); g.closePath(); g.fill(); g.fillStyle = '#fff'; [[112, 1], [188, 0.86]].forEach(function (q) { g.save(); g.translate(q[0], 196); g.scale(q[1], q[1]); g.beginPath(); g.arc(0, -74, 18, 0, 7); g.fill(); g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 24; g.beginPath(); g.moveTo(0, -42); g.lineTo(0, 4); g.stroke(); g.lineWidth = 15; g.beginPath(); g.moveTo(-3, 4); g.lineTo(-20, 58); g.moveTo(3, 4); g.lineTo(22, 58); g.moveTo(-6, -40); g.lineTo(-30, -6); g.moveTo(6, -40); g.lineTo(32, -8); g.stroke(); g.restore(); }); g.fillStyle = '#fff'; g.fillRect(6, 282, 288, 132); g.strokeStyle = '#d0342a'; g.lineWidth = 8; g.strokeRect(10, 286, 280, 124); g.fillStyle = '#c62a20'; g.font = '900 50px "Noto Sans KR",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('어린이', 150, 320); g.fillText('보호구역', 150, 376); var t = L.tex(c, { rep: false });
    [[-27, W + 0.8, -PI / 2], [32, -W - 0.8, PI / 2], [W + 0.8, 33, 0]].forEach(function (q) { st.tube([q[0], SY, q[1]], [q[0], 3.6, q[1]], 0.04, 0.04, 8, GR); sign(t, 1.0, 1.4, q[0] + Math.sin(q[2]) * 0.06, 2.95, q[1] + Math.cos(q[2]) * 0.06, q[2], true); });
    put(st, vc({ metalness: 0.55, roughness: 0.42 })); put(bx, vc({ metalness: 0.05, roughness: 0.5 })); put(sb, vc({ metalness: 0.05, roughness: 0.5 })); self.setSig('r', 'r', 0);
  })();

  // ───────── 나무 · 화단 ─────────
  (function () {
    var N = low ? 90 : 170, A = [KIT.crown(3, N, 1.75, 3.9, 2.6, 0.60), KIT.crown(8, N, 1.95, 4.2, 2.8, 0.60), KIT.crown(14, N, 1.6, 4.4, 2.6, 0.56)], B = KIT.crown(5, low ? 16 : 30, 0.55, 0.9, 0.12, 0.34), bark = L.concrete(0x5d4f42, 0.95), T = [[], [], []], Bs = [], q = TG.makeRNG(4), pit = new Geo(), i, M = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0);
    function tree(x, z, s, p) { self.poles.push([x, z, 0.16 * s]); T[q() * 3 | 0].push([x, z, s * (0.9 + q() * 0.25), q() * 6.28]); if (p) pit.rect(x - 0.6, z - 0.6, x + 0.6, z + 0.6, SY + 0.006, null, 5); }
    var e = W + 0.95; for (i = 28; i < 130; i += 9) { if (-i > BAY.x1 + 3 || -i < BAY.x0 - 3) tree(-i, e, 0.85, 1); tree(-i - 3, -e, 0.85, 1); tree(i + 6, e, 0.9, 1); tree(i + 9, -e, 0.9, 1); if (i > 30) tree(-e, i, 0.85, 1); if (i > 40) { tree(e, i + 2, 0.85, 1); } tree(e, -i, 0.85, 1); tree(-e, -i - 4, 0.85, 1); }
    [-60, -49, -38].forEach(function (x) { tree(x, BAY.z + 0.95, 0.8, 1); });
    [[14, 17], [19, 26.5], [28, 15], [38, 18], [47, 15.5], [57, 19], [13, -14], [21, -17], [33, -15], [45, -19], [55, -14], [16, -42], [30, -48], [48, -38], [12.5, 36], [12.5, 48], [12.5, 62]].forEach(function (p) { if (NR && NR.kids.length && p[0] === 48) return; tree(p[0], p[1], 1.0 + q() * 0.3); }); for (i = 0; i < 30; i++) Bs.push([W + SW + 1.1, 32 + i * 1.5, 0.75 + q() * 0.3, q() * 6]); for (i = 0; i < 30; i++) Bs.push([14 + i * 1.5, W + SW + 1.2, 0.75 + q() * 0.3, q() * 6]);
    for (i = 0; i < (low ? 40 : 110); i++) { var a = q() * 6.283, d = 165 + q() * 120; tree(Math.cos(a) * d, Math.sin(a) * d, 1.3 + q() * 0.8); }
    function inst(geo, mt, list, y) { if (!geo || !list.length) return; var m = new T3.InstancedMesh(geo, mt, list.length); list.forEach(function (t, j) { M.compose(V.set(t[0], y, t[1]), Q.setFromAxisAngle(UP, t[3]), Sc.set(t[2], t[2], t[2])); m.setMatrixAt(j, M); }); m.userData.st = true; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; S.add(m); }
    [0, 1, 2].forEach(function (v) { inst(A[v].leaf, KIT.leaf, T[v], SY); inst(A[v].trunk, bark, T[v], SY); }); inst(B.leaf, KIT.leaf, Bs, SY); put(pit, L.grass(), { flat: true });
  })();

  // 이 자리의 땅 높이(보도 0.15 · 차도 0): 횡단보도 앞은 턱을 낮춰 완만하게
  // 그려진 연석은 바로 선 턱이라 발은 이 값(계단처럼 0 또는 0.15)을 딛는다. 몸과 카메라는 아래 groundY 로 부드럽게 옮긴다
  self.floorAt = function (x, z) { return self.groundY(x, z) > 0 ? SY : 0; };
  self.groundY = function (x, z) {
    var ax = Math.abs(x), az = Math.abs(z), d; if (ax < CR && az < CR) d = ax < W || az < W ? -1 : R - Math.hypot(CR - ax, CR - az); else if (ax >= az) d = az - (z > 0 && x < BAY.x1 && x > BAY.x0 ? BAY.z : W); else d = ax - W;
    return d <= 0 ? 0 : d > 0.45 ? SY : SY * d / 0.45; };
};
