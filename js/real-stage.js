/* 🏙 실제처럼 근무(v0.10.196) — 서울성모병원 사거리 무대.
   사실: 차로 자리·접근로 모양(js/inflow.js 와 같은 값 — 소유자가 본 배치), 큰 건물의 자리와 윤곽(OSM), 사평지하차도가 밑으로 지난다는 것.
   설계값(그림): 층수가 없는 건물의 높이, 외벽 모양, 길가 낮은 상가(간판은 업종 이름만), 나무·가로등 자리, 순찰차 세우는 자리(길가 만), 지하차도 들머리 길이. */
TG.RealStage = function (L) {
  var T3 = THREE, S = L.scene, LW = 3.3, STOP = 28, FAR = 340, low = L.q === 'low', self = this, WH = 0xe9e7df, YL = 0xd9a021;
  self.poles = [];   // 기둥·나무 밑동 자리 — tools/pole-audit.js 가 차도에 서 있지 않은지 잰다(소유자 2026-12-26)
  // ───────── 형상 모으기 ─────────
  function Geo() { this.P = []; this.N = []; this.U = []; this.C = []; this.K = []; this.I = []; this.n = 0; }
  Geo.prototype.v = function (x, y, z, nx, ny, nz, u, v, c, k) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.U.push(u, v); if (c === undefined) this.C.push(1, 1, 1); else if (c.length) this.C.push(c[0], c[1], c[2]); else this.C.push(c, c, c); if (k) this.K.push(k[0], k[1]); else this.K.push(0, 0); return this.n++; };
  Geo.prototype.flat = function (pts, y, k, us) {   // 위를 보는 볼록 다각형. uv = 세계 좌표 / us
    var b = this.n, i, a = 0; us = us || 1; for (i = 0; i < pts.length; i++) { var p = pts[i], q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; } if (a > 0) pts = pts.slice().reverse();
    for (i = 0; i < pts.length; i++) this.v(pts[i][0], y, pts[i][1], 0, 1, 0, pts[i][0] / us, pts[i][1] / us, undefined, k ? k(pts[i][0], pts[i][1]) : null); for (i = 1; i < pts.length - 1; i++) this.I.push(b, b + i, b + i + 1);
  };
  Geo.prototype.rect = function (x0, z0, x1, z1, y, k, us) { this.flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, k, us); };
  Geo.prototype.quad = function (a, b, c, d, uv, col) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; uv = uv || [0, 0, 1, 1]; var i = this.n; this.v(a[0], a[1], a[2], nx, ny, nz, uv[0], uv[1], col); this.v(b[0], b[1], b[2], nx, ny, nz, uv[2], uv[1], col); this.v(c[0], c[1], c[2], nx, ny, nz, uv[2], uv[3], col); this.v(d[0], d[1], d[2], nx, ny, nz, uv[0], uv[3], col); this.I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  Geo.prototype.box = function (x0, x1, y0, y1, z0, z1, col, us) { var u = us || 1, a = [x0, y0, z1], b = [x1, y0, z1], c = [x1, y1, z1], d = [x0, y1, z1], e = [x0, y0, z0], f = [x1, y0, z0], g = [x1, y1, z0], h = [x0, y1, z0], w = (x1 - x0) / u, t = (y1 - y0) / u, q = (z1 - z0) / u; this.quad(a, b, c, d, [0, 0, w, t], col); this.quad(f, e, h, g, [0, 0, w, t], col); this.quad(b, f, g, c, [0, 0, q, t], col); this.quad(e, a, d, h, [0, 0, q, t], col); this.quad(d, c, g, h, [0, 0, w, q], col); this.quad(e, f, b, a, [0, 0, w, q], col); };
  Geo.prototype.tube = function (a, b, r0, r1, n, col) { if (a[1] > 0.02 && a[1] < 0.5 && b[1] - a[1] > 0.5 && Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) < 0.2) self.poles.push([a[0], a[2], r0]); var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; var hx = Math.abs(dy) > 0.9 ? 1 : 0, hy = hx ? 0 : 1, ux = hy * dz - 0 * dy, uy = 0 * dx - hx * dz, uz = hx * dy - hy * dx, ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul; var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, i, k = this.n; for (i = 0; i <= n; i++) { var t = i / n * 6.28318, c = Math.cos(t), s = Math.sin(t), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; this.v(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, i / n * 2, 0, col); this.v(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, i / n * 2, l, col); } for (i = 0; i < n; i++) { var q = k + i * 2; this.I.push(q, q + 1, q + 3, q, q + 3, q + 2); } };
  Geo.prototype.build = function () { var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(this.C, 3)); g.setAttribute('aTrk', new T3.Float32BufferAttribute(this.K, 2)); g.setIndex(this.n > 65535 ? new T3.Uint32BufferAttribute(this.I, 1) : this.I); return g; };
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
  self.EDGE = EDGE;
  // 기둥 자리는 늘 연석에서 c m 넘게 안쪽 보도에: 차도 쪽이거나 연석에 붙으면 가장 가까운 연석에서 보도 쪽으로 밀어 놓는다
  function curb(x, z, c, on) {
    var best = null; Object.keys(EDGE).forEach(function (k) { var P = EDGE[k]; for (var i = 0; i < P.length - 1; i++) { var a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(x - qx, z - qz), l = Math.sqrt(l2), n = [-dz / l, dx / l]; if (!best || d < best.d) best = { d: d, x: qx, z: qz, n: n, s: (x - qx) * n[0] + (z - qz) * n[1] }; } });
    if (!on && best.s >= c && best.d >= c) return [x, z]; return [best.x + best.n[0] * c, best.z + best.n[1] * c];
  }
  function offs(P, d) { return P.map(function (p, i) { var a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], t0 = [p[0] - a[0], p[1] - a[1]], t1 = [b[0] - p[0], b[1] - p[1]], l0 = Math.hypot(t0[0], t0[1]) || 1, l1 = Math.hypot(t1[0], t1[1]) || 1; if (i === 0) { t0 = t1; l0 = l1; } if (i === P.length - 1) { t1 = t0; l1 = l0; } var n0 = [-t0[1] / l0, t0[0] / l0], n1 = [-t1[1] / l1, t1[0] / l1], nx = n0[0] + n1[0], nz = n0[1] + n1[1], q = nx * n0[0] + nz * n0[1]; return [p[0] + nx / q * d, p[1] + nz / q * d]; }); }   // + = 보도 쪽(진행 방향 왼손 쪽)
  function band(G, P, d0, d1, y, us) { var A = offs(P, d0), B = offs(P, d1); for (var i = 0; i < P.length - 1; i++) G.flat([A[i], A[i + 1], B[i + 1], B[i]], y, null, us); }
  function wall(G, P, d, y0, y1) { var A = offs(P, d), s = 0; for (var i = 0; i < A.length - 1; i++) { var l = Math.hypot(A[i + 1][0] - A[i][0], A[i + 1][1] - A[i][1]); G.quad([A[i + 1][0], y0, A[i + 1][1]], [A[i][0], y0, A[i][1]], [A[i][0], y1, A[i][1]], [A[i + 1][0], y1, A[i + 1][1]], [s + l, y0, s, y1]); s += l; } }

  // ───────── 땅 ─────────
  (function ground() {
    var rd = new Geo(), wk = new Geo(), cb = new Geo(), gs = new Geo(), pz = new Geo(), ns = function (off, sg) { return function (x) { return [(sg * x - off) / LW, 1]; }; }, ew = function (off, sg) { return function (x, z) { return [(sg * z - off) / LW, 2]; }; };
    // 차도: 남북 · 동서 · 가운데(바퀴 자국은 차로에 맞춘다)
    rd.rect(0, -FAR, 20.4, -20.3, 0, ns(0, 1), 4); rd.rect(-20.2, -FAR, 0, -20.3, 0, ns(3, -1), 4); rd.rect(0, 20.3, 17, FAR, 0, ns(0, 1), 4); rd.rect(-20.2, 20.3, 0, FAR, 0, ns(9.6, -1), 4);
    rd.rect(-75, 0, -20.2, 20.3, 0, ew(0, 1), 4); rd.rect(-FAR, 7, -75, 20.3, 0, ew(0, 1), 4); rd.rect(-75, -17, -20.2, 0, 0, ew(9.9, -1), 4); rd.rect(-FAR, -17, -75, -7, 0, ew(9.9, -1), 4);
    rd.rect(20.4, 0, 75, 17, 0, ew(9.9, 1), 4); rd.rect(75, 7, FAR, 17, 0, ew(9.9, 1), 4); rd.rect(20.4, -20.3, 75, 0, 0, ew(9.9, -1), 4); rd.rect(75, -20.3, FAR, -7, 0, ew(9.9, -1), 4);
    rd.rect(-20.2, -20.3, 20.4, 20.3, 0, null, 4);
    Object.keys(EDGE).forEach(function (k) { var P = EDGE[k], c = k === 'SW' ? [-20.2, 20.3] : k === 'SE' ? [17, 17] : k === 'NE' ? [20.4, -20.3] : [-20.2, -17], i; for (i = 1; i < P.length - 2; i++) { if (k === 'SW' && P[i][0] < -70) continue; rd.flat([c, P[i], P[i + 1]], 0, null, 4); } });
    rd.flat([[-111, 20.3], [-76.5, 20.3], [-82, 23.3], [-105.5, 23.3]], 0, null, 4); rd.rect(17, 17, 20.4, 20.3, 0, null, 4); rd.rect(-20.2, -20.3, -20.19, -17, 0, null, 4);
    // 보도 · 경계석 · 뒤쪽 땅
    Object.keys(EDGE).forEach(function (k) { var P = EDGE[k]; band(cb, P, 0, 0.18, 0.15, 1); wall(cb, P, 0, -0.02, 0.15); band(wk, P, 0.18, 5.4, 0.15, 2.4); band(cb, P, 5.4, 5.52, 0.155, 0.62); var B = offs(P, 5.52), c = k === 'SW' ? [-FAR - 6, FAR] : k === 'SE' ? [FAR + 6, FAR] : k === 'NE' ? [FAR + 6, -FAR] : [-FAR - 6, -FAR], G = k === 'NW' ? gs : k === 'SW' ? pz : k === 'NE' ? pz : pz; for (var i = 0; i < B.length - 1; i++) G.flat([c, B[i], B[i + 1]], 0.13, null, k === 'NW' ? 5 : 3); });
    // 병원·백화점 앞 잔디와 화단
    [[30, 60, 24, 29.5], [66, 110, 24, 31], [24, 28, 44, 90], [24, 27.5, 96, 150], [27, 29, -96, -62], [-60, -31, 40, 62], [-31, -26.5, 66, 130]].forEach(function (b) { gs.rect(b[0], b[2], b[1], b[3], 0.24, null, 5); cb.box(b[0] - 0.12, b[1] + 0.12, 0, 0.27, b[2] - 0.12, b[2], 1); cb.box(b[0] - 0.12, b[1] + 0.12, 0, 0.27, b[3], b[3] + 0.12, 1); cb.box(b[0] - 0.12, b[0], 0, 0.27, b[2], b[3], 1); cb.box(b[1], b[1] + 0.12, 0, 0.27, b[2], b[3], 1); });
    var far = new Geo(); far.rect(-1400, -1400, 1400, -FAR, -0.05, null, 6); far.rect(-1400, FAR, 1400, 1400, -0.05, null, 6); far.rect(-1400, -FAR, -FAR, FAR, -0.05, null, 6); far.rect(FAR, -FAR, 1400, FAR, -0.05, null, 6);
    put(rd, L.road(), { flat: true }); put(wk, L.paver([176, 170, 160], 1), { flat: true }); put(pz, L.paver([165, 158, 150], 2), { flat: true }); put(gs, L.grass(), { flat: true }); put(far, L.grass(), { flat: true }); put(cb, L.concrete(0xcfccc4), { flat: true });
    // 점자블록: 횡단보도 앞
    var tc = L.canvas(128), g = tc.getContext('2d'); g.fillStyle = '#d9b02c'; g.fillRect(0, 0, 128, 128); for (var i = 0; i < 6; i++) for (var j = 0; j < 6; j++) { g.fillStyle = '#b98f1c'; g.beginPath(); g.arc(12 + i * 21, 13 + j * 21, 6.6, 0, 7); g.fill(); g.fillStyle = '#ecc84a'; g.beginPath(); g.arc(11 + i * 21, 11.4 + j * 21, 5.4, 0, 7); g.fill(); } g.strokeStyle = 'rgba(60,45,10,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128);
    var tk = new Geo(); [[-26, -22, -17.75, -17.15], [-26, -22, 25.2, 25.8], [-26, -25.4, 22, 26], [18.1, 18.7, 22, 26.5], [22, 26, 18.1, 18.7], [-20.95, -20.35, -26, -22], [22, 26, -24.4, -23.8]].forEach(function (b) {   // 연석을 따라 0.3~0.9m 안쪽 보도에(모퉁이가 둥근 자리에서 차도로 나가지 않게)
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
      var h = [0, PI / 2, PI, -PI / 2][d], f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], W = function (b, l) { return [-f[0] * b + r[0] * l, -f[1] * b + r[1] * l]; }, i0 = o.inn[0] - LW / 2, i1 = o.inn[o.inn.length - 1] + LW / 2, u0 = o.outs[0] - LW / 2, u1 = o.outs[o.outs.length - 1] + LW / 2, pk = o.pocket || 0, k, q, x;
      line(p, W(STOP + 0.25, i0 + 0.1), W(STOP + 0.25, i1 - 0.1), 0.5);
      for (q = o.z0; q < o.z1; q += 1.0) p.flat([W(26, q), W(26, q + 0.5), W(22, q + 0.5), W(22, q)], Y0);            // 횡단보도
      for (k = 1; k < o.inn.length; k++) { x = o.inn[k] - LW / 2; q = k < pk ? 74 : FAR; line(p, W(STOP + 0.5, x), W(STOP + 40, x), 0.13); if (q > STOP + 44) dash(p, W(STOP + 43, x), W(q, x), 0.13, 3, 5); }
      for (k = 1; k < o.outs.length; k++) dash(p, W(29, -(o.outs[k] - LW / 2)), W(FAR, -(o.outs[k] - LW / 2)), 0.13, 3, 5);
      if (o.curb) line(y, W(o.curb, i1 + 0.12), W(FAR, i1 + 0.12), 0.12); line(y, W(o.curbO || 32, -(u1 + 0.12)), W(FAR, -(u1 + 0.12)), 0.12);
      if (i0 + u0 < 0.7) { line(y, W(STOP, 0.13), W(FAR, 0.13), 0.12); line(y, W(STOP, -0.13), W(FAR, -0.13), 0.12); }
      o.arrows.forEach(function (a, i) { [STOP + 8, STOP + 32].forEach(function (b) { if (b > 74 && i < pk) return; var c = W(b, o.inn[i]); arrow(c[0], c[1], h, a); }); });
    }
    // 횡단보도 줄은 차도 폭 전체: 접근로 오른쪽 + 쪽으로 z0~z1
    arm(0, { inn: lanes(5, 3), outs: lanes(6), arrows: ['l', 'l', 's', 's', 's'], z0: -22.4, z1: 19.6, curb: 34 });
    arm(2, { inn: lanes(5), outs: lanes(3, 9.6), arrows: ['s', 's', 's', 's', 'r'], z0: -23.8, z1: 18.2, curb: 40, curbO: 38 });
    arm(1, { inn: lanes(6), outs: lanes(2, 9.9), pocket: 4, arrows: ['l', 'l', 'l', 's', 's', 'r'], z0: -16.6, z1: 24, curb: 116, curbO: 32 });
    arm(3, { inn: lanes(3, 9.9), outs: lanes(2, 9.9), arrows: ['s', 's', 'r'], z0: -18.6, z1: 22.4, curb: 58, curbO: 36 });
    line(y, [-76, 20.42], [-35, 20.42], 0.12); for (var bq = 0; bq < 6; bq++) line(p, [-105.2 + bq * 4.6 + 0.0, 20.5], [-103.2 + bq * 4.6, 20.5], 0.13);
    hatch(y, -2.8, -FAR, -0.2, -29, 3.6, 0.2); hatch(y, -9.4, 29, -0.2, 90, 5, 0.26); hatch(y, -74, -9.6, -29, -0.3, 5, 0.26); hatch(y, 29, -9.6, 74, 9.6, 6, 0.3); hatch(y, -FAR, 7.7, -76, 12.9, 5, 0.26); hatch(y, 76, 7.7, FAR, 9.6, 5, 0.22); hatch(p, 24, -31, 34, -23.5, 2.2, 0.3);
    // 정차금지지대
    (function () { var e0 = -19, s0 = -16, e1 = 16, s1 = 19, g = 4.2, n = Math.ceil((e1 - e0 + s1 - s0) / g); for (var i = 1; i < n; i++) { var c = i * g, a = [e0 + Math.min(c, e1 - e0), s0 + Math.max(0, c - (e1 - e0))], b = [e0 + Math.max(0, c - (s1 - s0)), s0 + Math.min(c, s1 - s0)]; line(p, a, b, 0.14); line(p, [e0 + e1 - a[0], a[1]], [e0 + e1 - b[0], b[1]], 0.14); } [[e0, s0, e1, s0], [e1, s0, e1, s1], [e1, s1, e0, s1], [e0, s1, e0, s0]].forEach(function (q) { line(p, [q[0], q[1]], [q[2], q[3]], 0.18); }); })();
    // 좌회전 유도선
    function guide(k) { var P = [], i, a = [-28, LW / 2 + LW * k + LW / 2], c = [LW * (k + 1), -28]; for (i = 0; i <= 24; i++) { var t = i / 24, u = 1 - t, m = [c[0], a[1]]; P.push([u * u * a[0] + 2 * u * t * m[0] + t * t * c[0], u * u * a[1] + 2 * u * t * m[1] + t * t * c[1]]); } for (i = 0; i < 24; i += 2) line(p, P[i], P[i + 1], 0.12); } guide(0); guide(1); guide(2);
    put(p, L.paint(WH, 0.36), { flat: true, order: 2 }); put(y, L.paint(YL, 0.38), { flat: true, order: 2 });
    // 때운 자리 · 맨홀
    var pa = new Geo(), mh = new Geo(), r = TG.makeRNG(12); [[-58, 8.6, 9, 2.4], [-96, 14, 14, 1.2], [6, -47, 2.2, 16], [-12, 56, 2.6, 11], [46, 13, 12, 2.0], [-7, 9, 6, 3], [9, 3, 3, 7], [-14.6, -70, 1.3, 24], [-120, 17.2, 10, 1.6], [13, 74, 2.4, 14]].forEach(function (b) { pa.rect(b[0], b[1], b[0] + b[2], b[1] + b[3], 0.003, null, 4); });
    put(pa, L.mat({ color: 0x3f4043, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, envMapIntensity: 0.5, transparent: true, opacity: 0.55, depthWrite: false }, { ground: true, key: 'gstd2' }), { flat: true, order: 1 });
    for (var i = 0; i < 26; i++) { var ax = r() < 0.5, u = (r() - 0.5) * 230, v = (r() - 0.5) * 30, c = []; for (var k = 0; k < 14; k++) c.push([(ax ? u : v) + Math.cos(k / 14 * 6.283) * 0.36, (ax ? v : u) + Math.sin(k / 14 * 6.283) * 0.36]); mh.flat(c, 0.004, null, 0.8); }
    put(mh, L.mat({ color: 0x4d4b48, roughness: 0.55, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { ground: true, key: 'gstd' }), { flat: true, order: 3 });
  })();

  // ───────── 사평지하차도 ─────────
  (function under() {
    var w = new Geo(), f = new Geo(), d = new Geo(), pl = new Geo(), rl = new Geo(); [-1, 1].forEach(function (k) {
      var a = [k * 195, 0], b = [k * 75, -5.5]; f.quad(k > 0 ? [b[0], b[1], 7] : [a[0], a[1], 7], k > 0 ? [a[0], a[1], 7] : [b[0], b[1], 7], k > 0 ? [a[0], a[1], -7] : [b[0], b[1], -7], k > 0 ? [b[0], b[1], -7] : [a[0], a[1], -7], [0, 0, 30, 3.5]); f.rect(k > 0 ? 195 : -FAR, -7, k > 0 ? FAR : -195, 7, 0, function (x, z) { return [(Math.abs(z) - 0.3) / 3.2, 2]; }, 4);
      [-7, 7].forEach(function (z) { var s = z > 0 ? -1 : 1, x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = k > 0 ? -5.6 : -0.1, y1 = k > 0 ? -0.1 : -5.6, za = z; var A = [x0, y0, za], B = [x1, y1, za], C = [x1, 0.95, za], D = [x0, 0.95, za]; if (s < 0) w.quad(B, A, D, C, [120 / 3, 0, 0, 1.6]); else w.quad(A, B, C, D, [0, 0, 120 / 3, 1.6]); var o = z + (z > 0 ? 0.35 : -0.35); w.box(x0, x1, -0.02, 0.95, Math.min(z, o), Math.max(z, o), 1, 3); rl.tube([x0, 1.32, (z + o) / 2], [x1, 1.32, (z + o) / 2], 0.045, 0.045, 6, 0.8); for (var q = x0 + 1; q < x1; q += 3) rl.tube([q, 0.95, (z + o) / 2], [q, 1.32, (z + o) / 2], 0.03, 0.03, 5, 0.8); });
      w.box(k > 0 ? 73.5 : -76.5, k > 0 ? 76.5 : -73.5, -0.6, 1.0, -7.4, 7.4, 1, 3); var x = k * 76.55; if (k > 0) d.quad([x, -5.6, 7], [x, -5.6, -7], [x, -0.6, -7], [x, -0.6, 7]); else d.quad([x, -5.6, -7], [x, -5.6, 7], [x, -0.6, 7], [x, -0.6, -7]);
      w.box(k > 0 ? 76.5 : -194, k > 0 ? 194 : -76.5, -5.6, 0, -0.16, 0.16, 0.8, 3);
      for (var i = 0; i < 20; i++) { var t0 = i / 20, t1 = t0 + 0.026, px = function (t) { return k * (75 + 120 * t); }, py = function (t) { return -5.5 + 5.5 * t + 0.02; }; [-3.6, 3.6].forEach(function (z) { var m = [px(t0), py(t0)], n = [px(t1), py(t1)]; if (k > 0) pl.quad([m[0], m[1], z + 0.07], [n[0], n[1], z + 0.07], [n[0], n[1], z - 0.07], [m[0], m[1], z - 0.07]); else pl.quad([n[0], n[1], z + 0.07], [m[0], m[1], z + 0.07], [m[0], m[1], z - 0.07], [n[0], n[1], z - 0.07]); }); }
    });
    put(f, L.mat({ color: 0x595b5e, roughness: 0.95, envMapIntensity: 0.4 }, { key: 'std' })); put(w, L.concrete(0xc4c1b8)); put(d, new T3.MeshBasicMaterial({ color: 0x050607 })); put(pl, L.mat({ color: 0xd8d6cf, roughness: 0.7 }, { key: 'std' })); put(rl, L.mat({ color: 0x9aa3a8, roughness: 0.4, metalness: 0.7 }, { key: 'std' }));
  })();

  // ───────── 건물 외벽 무늬: 색 · 높낮이 · 유리(거칠기) 석 장을 같이 그린다 ─────────
  function Face(w, h, px) { var self2 = this; this.w = w; this.h = h; this.s = px / w; this.c = L.canvas(px, Math.round(px * h / w)); this.hgt = L.canvas(px / 2, Math.round(px * h / w / 2)); this.rgh = L.canvas(px / 2, Math.round(px * h / w / 2)); this.g = this.c.getContext('2d'); this.gh = this.hgt.getContext('2d'); this.gr = this.rgh.getContext('2d'); this.gh.fillStyle = '#808080'; this.gh.fillRect(0, 0, 9999, 9999); this.gr.fillStyle = 'rgb(0,220,0)'; this.gr.fillRect(0, 0, 9999, 9999); }
  // 아래가 0 인 미터 좌표. o = {c 색, h 높이 0~255, r 거칠기 0~255, m 금속 0~255}
  Face.prototype.r = function (x, y, w, h, o) { var s = this.s, Y = this.h - y - h; if (o.c) { this.g.fillStyle = o.c; this.g.fillRect(x * s, Y * s, w * s, h * s); } if (o.h !== undefined) { this.gh.fillStyle = 'rgb(' + o.h + ',' + o.h + ',' + o.h + ')'; this.gh.fillRect(x * s / 2, Y * s / 2, w * s / 2, h * s / 2); } if (o.r !== undefined) { this.gr.fillStyle = 'rgb(0,' + o.r + ',' + (o.m || 0) + ')'; this.gr.fillRect(x * s / 2, Y * s / 2, w * s / 2, h * s / 2); } };
  Face.prototype.win = function (x, y, w, h, rn, o) {   // 창: 파인 틀 + 유리 + 커튼·블라인드
    o = o || {}; var g = this.g, s = this.s, Y = this.h - y - h, f = o.f || 0.07; this.r(x - 0.06, y - 0.08, w + 0.12, h + 0.14, { c: o.fc || '#c9cbc9', h: 150, r: 110 }); this.r(x, y, w, h, { c: '#26323c', h: 70, r: 22, m: 120 });
    var q = g.createLinearGradient(0, Y * s, 0, (Y + h) * s); q.addColorStop(0, o.t0 || '#7f97ab'); q.addColorStop(0.55, o.t1 || '#4b6072'); q.addColorStop(1, '#2c3a46'); g.fillStyle = q; g.fillRect(x * s, Y * s, w * s, h * s);
    var v = rn(); if (v < 0.38) { g.fillStyle = 'rgba(226,222,210,' + (0.35 + rn() * 0.4) + ')'; if (rn() < 0.5) { var hh = h * (0.25 + rn() * 0.6); g.fillRect(x * s, Y * s, w * s, hh * s); } else { var ww = w * (0.18 + rn() * 0.25); g.fillRect(x * s, Y * s, ww * s, h * s); g.fillRect((x + w - ww) * s, Y * s, ww * s, h * s); } } else if (v > 0.9) { g.fillStyle = 'rgba(255,226,170,.35)'; g.fillRect(x * s, Y * s, w * s, h * s * 0.5); }
    var n = o.n || 2; for (var i = 1; i < n; i++) this.r(x + w * i / n - f / 2, y, f, h, { c: o.fc || '#d5d7d6', h: 140, r: 110 }); if (o.tr) this.r(x, y + h * o.tr, w, f, { c: o.fc || '#d5d7d6', h: 140, r: 110 });
    g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(x * s, Y * s, w * s, 0.10 * s); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x * s, Y * s, 0.06 * s, h * s);
  };
  Face.prototype.grain = function (k) { var c = this.c, g = this.g, d = g.getImageData(0, 0, c.width, c.height), a = d.data, r = TG.makeRNG(3); for (var i = 0; i < a.length; i += 4) { var v = 1 + (r() - 0.5) * k; a[i] *= v; a[i + 1] *= v; a[i + 2] *= v; } g.putImageData(d, 0, 0); };
  Face.prototype.mat = function (o) {
    this.grain(0.07); var W = this.hgt.width, H = this.hgt.height, d = this.gh.getImageData(0, 0, W, H).data, h = new Float32Array(W * H), i; for (i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; var rm = L.tex(this.rgh, { lin: 1 });
    return L.mat(Object.assign({ map: L.tex(this.c), normalMap: L.tex(L.normalFrom(h, W, 3.2, H), { lin: 1 }), normalScale: new T3.Vector2(0.9, 0.9), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1, vertexColors: true, envMapIntensity: 1.0 }, o || {}), { key: 'face', un: { rMac: { value: L.macro() } }, fp: 'uniform sampler2D rMac;\n', fc: 'float fa = texture2D(rMac, vec2((vRW.x + vRW.z) / 70.0, vRW.y / 46.0)).r, fb = texture2D(rMac, vec2((vRW.x + vRW.z) / 9.0, vRW.y / 60.0)).b; diffuseColor.rgb *= (0.86 + 0.26 * fa) * (0.92 + 0.14 * fb); diffuseColor.rgb *= mix(0.80, 1.0, smoothstep(0.0, 5.0, vRW.y));' });
  };
  var F = {};
  function face(k) {
    if (F[k]) return F[k]; var r = TG.makeRNG(40 + k.length * 7 + k.charCodeAt(0)), f, i, j, px = low ? 512 : 1024, fl = 3.3;
    if (k === 'apt') {   // 판상·탑상 아파트: 발코니 창이 이어진 세로 줄
      f = new Face(16, 2.9 * 5, px); f.r(0, 0, 16, 15, { c: '#d9d4c8', h: 128, r: 215 }); f.r(0, 0, 1.0, 15, { c: '#b9ab98', h: 150, r: 215 }); f.r(8.0, 0, 1.0, 15, { c: '#b9ab98', h: 150, r: 215 }); for (j = 0; j < 5; j++) { var y = j * 2.9; f.r(0, y, 16, 0.32, { c: '#e6e2d8', h: 165, r: 205 }); f.win(1.35, y + 0.55, 4.2, 2.05, r, { n: 4, tr: 0.36 }); f.win(5.95, y + 0.95, 1.6, 1.5, r, { n: 2 }); f.win(9.35, y + 0.55, 4.2, 2.05, r, { n: 4, tr: 0.36 }); f.win(13.95, y + 0.95, 1.6, 1.5, r, { n: 2 }); }
    } else if (k === 'hosp') {   // 병원: 밝은 판재 띠 + 이어진 띠창
      f = new Face(14.4, 3.9 * 4, px); f.r(0, 0, 15, 16, { c: '#dcdad3', h: 128, r: 150 }); for (j = 0; j < 4; j++) { var y2 = j * 3.9; for (i = 0; i < 12; i++) f.r(i * 1.2 + 0.01, y2 + 0.02, 1.18, 1.5, { c: ['#e3e1da', '#dddbd3', '#e7e5df'][i * 5 % 3], h: 132, r: 140 }); f.r(0, y2 + 1.52, 14.4, 0.07, { c: '#8f9290', h: 90, r: 130 }); for (i = 0; i < 6; i++) f.win(i * 2.4 + 0.06, y2 + 1.62, 2.28, 2.12, r, { n: 2, t0: '#89a3b4', t1: '#56707f', fc: '#aeb4b6' }); }
    } else if (k === 'dept') {   // 백화점·터미널: 석재 판 + 세로 유리
      f = new Face(18, 5.4 * 3, px); f.r(0, 0, 18, 17, { c: '#c9c0b0', h: 128, r: 130 }); for (j = 0; j < 18; j++) for (i = 0; i < 12; i++) f.r(i * 1.5 + 0.012, j * 0.9 + 0.012, 1.476, 0.876, { c: 'rgb(' + [202, 193, 178].map(function (v) { return v + (r() - 0.5) * 16 | 0; }) + ')', h: 134, r: 105 + r() * 30 | 0 }); for (i = 0; i < 3; i++) { f.win(i * 6 + 3.05, 0, 2.6, 16.2, r, { n: 2, t0: '#7d95a6', t1: '#4a5f6e', fc: '#7b8084' }); for (j = 0; j < 3; j++) f.r(i * 6 + 3.05, j * 5.4, 2.6, 0.5, { c: '#5d6468', h: 120, r: 90 }); }
    } else if (k === 'hotel' || k === 'office') {   // 업무 건물: 유리 커튼월
      var hot = k === 'hotel'; f = new Face(hot ? 14.4 : 12, 3.7 * 4, px); f.r(0, 0, 15, 15, { c: hot ? '#c7b8a2' : '#9aa1a5', h: 128, r: 120 }); for (j = 0; j < 4; j++) { var y3 = j * 3.7, nn = hot ? 4 : 8, w = f.w / nn; f.r(0, y3, f.w, hot ? 1.0 : 0.85, { c: hot ? '#cfc2ae' : '#76828b', h: 140, r: hot ? 170 : 70, m: hot ? 0 : 90 }); for (i = 0; i < nn; i++) { f.win(i * w + (hot ? 0.5 : 0.05), y3 + (hot ? 1.05 : 0.9), w - (hot ? 1.0 : 0.10), hot ? 2.3 : 2.75, r, { n: hot ? 2 : 1, t0: hot ? '#8a9aa6' : '#88a8bd', t1: hot ? '#566572' : '#4f7086', fc: hot ? '#8d8372' : '#b8bfc3' }); } }
    } else if (k === 'inst') {
      f = new Face(13.2, fl * 4, px); f.r(0, 0, 14, 14, { c: '#cdbfae', h: 128, r: 220 }); for (j = 0; j < 4; j++) { f.r(0, j * fl, 13.2, 0.25, { c: '#ddd3c5', h: 160, r: 215 }); for (i = 0; i < 4; i++) f.win(i * 3.3 + 0.55, j * fl + 1.0, 2.2, 1.7, r, { n: 2 }); }
    } else {   // 길가 낮은 건물 셋: 벽돌 · 밝은 타일 · 어두운 석재
      var br = k === 'low0', tl = k === 'low1'; f = new Face(12, fl * 3, px); f.r(0, 0, 12, 10, { c: br ? '#7f5140' : tl ? '#cfc9bd' : '#77787a', h: 118, r: 225 });
      if (br) { for (j = 0; j < 132; j++) for (i = -1; i < 53; i++) { var bx = i * 0.23 + (j % 2) * 0.115, v = 0.82 + r() * 0.36; f.r(bx + 0.008, j * 0.075 + 0.006, 0.214, 0.063, { c: 'rgb(' + [150 * v | 0, 88 * v | 0, 66 * v | 0] + ')', h: 135 }); } } else if (tl) { for (j = 0; j < 33; j++) for (i = 0; i < 20; i++) f.r(i * 0.6 + 0.008, j * 0.3 + 0.008, 0.584, 0.284, { c: 'rgb(' + [208, 202, 190].map(function (v2) { return v2 + (r() - 0.5) * 18 | 0; }) + ')', h: 132, r: 120 }); } else { for (j = 0; j < 11; j++) for (i = 0; i < 10; i++) f.r(i * 1.2 + 0.012, j * 0.9 + 0.012, 1.176, 0.876, { c: 'rgb(' + [122, 122, 123].map(function (v3) { return v3 + (r() - 0.5) * 16 | 0; }) + ')', h: 134, r: 120 }); }
      for (j = 0; j < 3; j++) for (i = 0; i < (tl ? 3 : 4); i++) { var ww = tl ? 3.3 : 2.1, cx = tl ? 0.35 + i * 4 : 0.45 + i * 3; f.r(cx - 0.12, j * fl + 0.78, ww + 0.24, 0.12, { c: '#b9b4a8', h: 180, r: 200 }); f.win(cx, j * fl + 0.92, ww, 1.85, r, { n: tl ? 3 : 2, tr: 0.68, fc: br ? '#e4e2dc' : '#8e9497' }); }
    }
    return (F[k] = { m: f.mat(), w: f.w, h: f.h });
  }
  // 1층 상가 띠 40m: 유리문·간판(업종 이름만 — 실제 상호 아님)
  function shops() {
    if (F.shop) return F.shop; var f = new Face(40, 5, low ? 1024 : 2048), r = TG.makeRNG(77), N = ['약국', '카페', '편의점', '안경', '베이커리', '부동산', '꽃집', '분식', '세탁소', '미용실'], B = ['#14653a', '#4b2f22', '#1d4fa3', '#20242a', '#b5542a', '#1a6a8c', '#8a2f57', '#c33a2c', '#2d5d9c', '#3a3550'], g = f.g, s = f.s; f.r(0, 0, 40, 5, { c: '#4a4a4b', h: 128, r: 170 });
    for (var i = 0; i < 10; i++) { var x = i * 4; f.r(x, 0, 0.3, 5, { c: '#8f8b84', h: 170, r: 190 }); f.r(x + 0.3, 0, 3.7, 0.35, { c: '#5e5a55', h: 150, r: 170 }); f.win(x + 0.36, 0.35, 2.3, 2.75, r, { n: 2, t0: '#6d7f8a', t1: '#4d5b63', fc: '#2f3235' }); g.fillStyle = 'rgba(255,214,150,' + (0.10 + r() * 0.22) + ')'; g.fillRect((x + 0.36) * s, (5 - 3.1) * s, 2.3 * s, 2.0 * s); f.win(x + 2.75, 0.05, 1.15, 3.05, r, { n: 1, t0: '#73848e', t1: '#55636b', fc: '#2f3235' });
      for (var q = 0; q < 5; q++) { g.fillStyle = ['#c9b48f', '#93a58c', '#b9705a', '#d8cfc0', '#6d7f97'][(q + i) % 5]; g.globalAlpha = 0.5; g.fillRect((x + 0.5 + q * 0.43) * s, (5 - 0.4 - 0.5 - r() * 0.7) * s, 0.34 * s, (0.5 + r() * 0.4) * s); g.globalAlpha = 1; }
      f.r(x + 0.32, 3.3, 3.64, 1.15, { c: B[i], h: 215, r: 120 }); g.fillStyle = '#fff'; g.font = '800 ' + (0.72 * s | 0) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(N[i], (x + 2.14) * s, (5 - 3.86) * s, 3.2 * s); f.r(x + 0.3, 4.55, 3.7, 0.45, { c: '#a49f95', h: 160, r: 200 }); }
    return (F.shop = { m: f.mat(), w: 40, h: 5 });
  }
  function lobby() { if (F.lob) return F.lob; var f = new Face(12, 5, low ? 512 : 1024), r = TG.makeRNG(6); f.r(0, 0, 12, 5, { c: '#8d8a84', h: 128, r: 110 }); for (var i = 0; i < 4; i++) { f.win(i * 3 + 0.35, 0.12, 2.4, 3.9, r, { n: 2, tr: 0.7, t0: '#7c93a2', t1: '#566874', fc: '#54595d' }); } f.r(0, 4.2, 12, 0.8, { c: '#b7b2a8', h: 175, r: 120 }); return (F.lob = { m: f.mat(), w: 12, h: 5 }); }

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
    TG.RealSite.b.forEach(function (b, i) {
      var P = pts(b.p), c = cen(P), d = Math.hypot(c[0], c[1]), h = b.lv * H[b.k], t = 0.86 + ((i * 37) % 10) / 42; if (low && d > 520) return;
      if (b.k === 'hosp') { prism(P, 0, 5, lobby(), 0); prism(P, 5, 5 + 3.9 * 5, face('hosp'), 0); roof(P, 24.5); parapet(P, 24.5); var Q = [[52, 62], [128, 62], [128, 88], [96, 88], [96, 128], [70, 128], [70, 88], [52, 88]]; prism(Q, 24.5, h, face('hosp')); roof(Q, h); parapet(Q, h); rf.box(74, 92, h, h + 6, 66, 80, 0.9, 5); return; }
      var f = b.k === 'low' ? face('low' + i % 3) : face(b.k), y0 = 0; if (d < 420 && b.k !== 'apt') { prism(P, 0, 5, b.k === 'low' ? shops() : lobby(), 0, 1); y0 = 5; } prism(P, y0, h, f, 0, t); roof(P, h); if (d < 460) { parapet(P, h); var q = shrink(P, 0.34, c); prism(q, h, h + 3.4, b.k === 'low' ? face('low1') : face('inst'), 0, 0.9); roof(q, h + 3.4); }
    });
    // 길가 낮은 상가(그림): 이수교차로 쪽 남쪽 길가 · 서초역 쪽 서쪽 길가
    var r = TG.makeRNG(31), x = -58, k = 0; function street(x0, x1, z0, z1, fl2, fi, side) { var P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], h = 5 + fl2 * 3.3, f = face('low' + fi); prism(P, 0, 5, shops(), 0, 1); prism(P, 5, h, f, 0, 0.92 + r() * 0.14); roof(P, h); parapet(P, h); rf.box(x0 + 2, x0 + 5, h, h + 2.6, z0 + 3, z0 + 7, 0.85, 5); for (var q = 0; q < 3; q++) gd.box(x1 - 3 - q * 1.6, x1 - 2 - q * 1.6, h, h + 1.0, z1 - 4, z1 - 3, 0.75, 1);
      if (side === 'z') { for (q = x0; q < x1 - 3; q += 4) if (r() < 0.45) { var c3 = [[0.62, 0.16, 0.12], [0.13, 0.35, 0.24], [0.16, 0.25, 0.42], [0.75, 0.68, 0.55]][r() * 4 | 0]; aw.quad([q + 0.4, 3.05, z0 - 1.15], [q + 3.9, 3.05, z0 - 1.15], [q + 3.9, 3.35, z0 - 0.02], [q + 0.4, 3.35, z0 - 0.02], [0, 0, 1, 1], c3); aw.quad([q + 3.9, 3.05, z0 - 1.15], [q + 0.4, 3.05, z0 - 1.15], [q + 0.4, 2.85, z0 - 1.15], [q + 3.9, 2.85, z0 - 1.15], [0, 0, 1, 1], c3); } } }
    while (x > -250) { var w = 13 + r() * 12; street(x - w, x, 29.5, 29.5 + 14 + r() * 6, 2 + r() * 5 | 0, k++ % 3, 'z'); x -= w + 1.2 + (r() < 0.25 ? 6 : 0); }
    var z = 44; while (z < 250) { var w2 = 13 + r() * 11; street(-46 - r() * 4, -29.5, z, z + w2, 2 + r() * 5 | 0, k++ % 3, 'x'); z += w2 + 1.4 + (r() < 0.25 ? 6 : 0); }
    for (var q in by) { var m = put(by[q].g, by[q].m); m.userData.wall = true; }
    put(rf, L.concrete(0xb3b0aa)); put(gd, L.mat({ color: 0xb8bcbd, roughness: 0.6, vertexColors: true }, { key: 'std' })); put(aw, L.mat({ color: 0xffffff, roughness: 0.8, vertexColors: true, side: T3.DoubleSide }, { key: 'std' }));
  })();

  // ───────── 나무 ─────────
  (function green() {
    var n = 256, c = L.canvas(n), g = c.getContext('2d'), r = TG.makeRNG(21), i, k; g.clearRect(0, 0, n, n);
    for (i = 0; i < 230; i++) { var a = r() * 6.283, d = Math.pow(r(), 0.6) * n * 0.43, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d, s = 9 + r() * 9, v = r(), t = r() * 6.28; g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = 'rgb(' + [70 + v * 66 | 0, 104 + v * 62 | 0, 38 + v * 26 | 0] + ')'; g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(-s * 0.2, -s * 0.62, s, 0); g.quadraticCurveTo(-s * 0.2, s * 0.62, -s, 0); g.fill(); g.strokeStyle = 'rgba(210,225,150,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s * 0.8, 0); g.stroke(); g.restore(); }
    var id = g.getImageData(0, 0, n, n), p = id.data; for (i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 84; p[i + 1] = 116; p[i + 2] = 46; } g.putImageData(id, 0, 0);   // 가장자리에 검은 테가 끼지 않게
    var lt = L.tex(c, { rep: false }), lm = L.mat({ map: lt, alphaTest: 0.42, side: T3.DoubleSide, roughness: 0.78, vertexColors: true, envMapIntensity: 0.55 }, { key: 'leaf', un: {}, vp: 'uniform float rTime; attribute float aSw;\n', vb: '#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.31 + instanceMatrix[3].z * 0.17; transformed.x += sin(rTime * 1.3 + ph + position.y) * 0.05 * aSw; transformed.z += cos(rTime * 1.7 + ph * 1.3 + position.x * 2.0) * 0.04 * aSw;\n#endif',
      fn: 'normal = normalize(vNormal);', fa: 'reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.95, 0.55) * 0.20 * rSunV;' }); lm.shadowSide = T3.DoubleSide; L.leaf = lm;
    function crown(sd, N, R, Hh, base, sz) {
      var q = TG.makeRNG(sd), G = new Geo(), sw = [], cen = [], j; for (j = 0; j < 13; j++) { var h = (j + 0.5) / 13, a = q() * 6.283, rr = R * Math.pow(Math.sin(PI * Math.min(1, 0.16 + h * 0.84)), 0.8) * (0.30 + 0.52 * q()); cen.push([Math.cos(a) * rr, base + h * Hh, Math.sin(a) * rr, R * (0.36 + 0.20 * q())]); }
      for (j = 0; j < N; j++) { var C = cen[j % 13], u = q() * 2 - 1, a2 = q() * 6.283, sr = Math.sqrt(1 - u * u), dx = sr * Math.cos(a2), dy = u, dz = sr * Math.sin(a2), rd = C[3] * (0.60 + 0.42 * q()), px = C[0] + dx * rd, py = C[1] + dy * rd * 0.82, pz = C[2] + dz * rd, s = sz * (0.75 + 0.5 * q());
        var nx = px * 0.9 + dx * 0.7, ny = (py - base - Hh * 0.42) * 0.8 + dy * 0.6 + 0.35, nz = pz * 0.9 + dz * 0.7, nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        var e = [q() - 0.5, q() - 0.5, q() - 0.5], el = Math.hypot(e[0], e[1], e[2]) || 1; e = e.map(function (v2) { return v2 / el; }); var fx = [e[1] * dz - e[2] * dy, e[2] * dx - e[0] * dz, e[0] * dy - e[1] * dx], fl = Math.hypot(fx[0], fx[1], fx[2]) || 1; fx = fx.map(function (v2) { return v2 / fl; }); var o = 0.50 + 0.50 * Math.min(1, Math.max(0, (Math.hypot(px, pz) / R * 0.7 + (py - base) / Hh * 0.55))), v0 = q() * 0.12;
        var b = G.n; [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(function (w) { G.v(px + (e[0] * w[0] + fx[0] * w[1]) * s, py + (e[1] * w[0] + fx[1] * w[1]) * s, pz + (e[2] * w[0] + fx[2] * w[1]) * s, nx, ny, nz, w[2], w[3], [o + v0, o + v0 * 0.4, o]); sw.push(1); }); G.I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
      var ge = G.build(); ge.setAttribute('aSw', new T3.Float32BufferAttribute(sw, 1)); var T = new Geo(); if (base > 1) { T.tube([0, 0, 0], [0.05, base * 0.6, 0.03], 0.155, 0.12, 8, 1); T.tube([0.05, base * 0.6, 0.03], [0, base + Hh * 0.55, 0], 0.12, 0.05, 7, 1); for (j = 1; j < 13; j += 2) T.tube([0.02, base * 0.75 + j * 0.10, 0.01], [cen[j][0], cen[j][1], cen[j][2]], 0.055, 0.016, 5, 0.9); } return { leaf: ge, trunk: T.n ? T.build() : null };
    }
    var N = low ? 90 : 170, A = [crown(3, N, 1.95, 4.3, 2.7, 0.62), crown(8, N, 2.15, 4.6, 2.9, 0.62), crown(14, N, 1.7, 4.8, 2.6, 0.58)], B = crown(5, low ? 16 : 30, 0.55, 0.9, 0.12, 0.34), bark = L.concrete(0x5d4f42, 0.95), pit = new Geo(), T = [[], [], []], Bs = [], q = TG.makeRNG(2);
    function tree(x, z, s, pt) { var qc = curb(x, z, 0.75); x = qc[0]; z = qc[1]; self.poles.push([x, z, 0.16 * s]); T[q() * 3 | 0].push([x, z, s * (0.88 + q() * 0.26), q() * 6.28]); if (pt) pit.rect(x - 0.65, z - 0.65, x + 0.65, z + 0.65, 0.156, null, 5); }
    for (i = 40; i < 330; i += 9.5) { if (!(i > 74 && i < 114)) tree(-i, 21.7, 1, 1); if (i > 44) tree(-21.7, i, 1, 1); tree(-i, -18.5, 1, 1); if (i > 34) tree(-21.7, -i, 1, 1); if (i > 42) tree(18.4, i, 1, 1); if (i > 42) tree(i, 18.4, 1, 1); if (i > 62) tree(i, -21.8, 1, 1); if (i > 64) tree(21.8, -i, 1, 1); }
    tree(-90, 24.9, 1, 1); tree(-100, 24.9, 1, 1);
    // 래미안 쪽 녹지 · 병원 앞뜰
    for (i = 0; i < (low ? 60 : 150); i++) { var x2 = -30 - q() * 240, z2 = -27 - q() * 200, ok = TG.RealSite.b.every(function (b) { for (var j = 0; j < b.p.length; j += 2) if (Math.hypot(b.p[j] - x2, b.p[j + 1] - z2) < 9) return false; return true; }); if (ok) tree(x2, z2, 1.0 + q() * 0.45); } [[34, 26.5], [42, 27], [51, 26.5], [70, 27.5], [80, 27], [92, 28], [104, 27.5], [26, 50], [26, 60], [26, 72], [26, 84], [-56, 44], [-48, 57], [-38, 50], [-30.0, 70]].forEach(function (p2) { tree(p2[0], p2[1], 1); });
    for (i = 0; i < 90; i++) Bs.push([-30 - i * 1.9, -23.4, 0.95 + q() * 0.3, q() * 6]); for (i = 0; i < 26; i++) Bs.push([31 + i * 1.1, 24.8, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 38; i++) Bs.push([67 + i * 1.1, 24.8, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 40; i++) Bs.push([24.9, 45 + i * 1.1, 0.85 + q() * 0.3, q() * 6]); for (i = 0; i < 30; i++) Bs.push([28, -95 + i * 1.1, 0.85, q() * 6]);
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
    Object.keys(D).forEach(function (k) {
      var d = D[k], f = [Math.sin(d.h), Math.cos(d.h)], r = [-f[1], f[0]], W = function (a, l) { return [f[0] * a + r[0] * l, f[1] * a + r[1] * l]; }, p = curb.apply(null, W(d.far, d.pole).concat(0.7)), e = W(d.far, d.lat[0] - 1.6), y = 6.55; st.tube([p[0], 0.1, p[1]], [p[0], 7.2, p[1]], 0.135, 0.105, 10, GR); st.tube([p[0], 0.1, p[1]], [p[0], 0.55, p[1]], 0.21, 0.21, 10, ST); st.tube([p[0], y - 0.35, p[1]], [e[0], y + 0.12, e[1]], 0.085, 0.045, 8, GR);
      heads[k] = d.lat.map(function (l) { var c = W(d.far - 0.12, l), h = signalHead(); h.g.position.set(c[0], y - 0.42, c[1]); h.g.rotation.y = d.h + PI; S.add(h.g); return h; });
      // 가까운 쪽 기둥에도 하나 더(정지선에 선 차가 보게)
    });
    // 보행 신호등: [x, z, 바라보는 쪽, 어느 횡단보도]
    [[-22.4, -18.4, 0, 'W'], [-26.6, 26.4, PI, 'W'], [26.6, -25.2, 0, 'E'], [22.4, 19.2, PI, 'E'], [-21.4, -26.6, PI / 2, 'N'], [21.6, -22.6, -PI / 2, 'N'], [-26.2, 27.0, PI / 2, 'S'], [19.4, 26.6, -PI / 2, 'S']].forEach(function (q) { var qc = curb(q[0], q[1], 0.6); q[0] = qc[0]; q[1] = qc[1]; st.tube([q[0], 0.1, q[1]], [q[0], 3.3, q[1]], 0.06, 0.06, 8, GR); var h = pedHead(); h.g.position.set(q[0] + Math.sin(q[2]) * 0.16, 2.75, q[1] + Math.cos(q[2]) * 0.16); h.g.rotation.y = q[2]; S.add(h.g); h.k = q[3]; peds.push(h); });
    // 가로등
    function lamp(x, z, dx, dz) { var qc = curb(x, z, 0.6); x = qc[0]; z = qc[1]; st.tube([x, 0.1, z], [x, 8.6, z], 0.095, 0.06, 8, GR); st.tube([x, 8.6, z], [x + dx * 2.3, 9.15, z + dz * 2.3], 0.05, 0.035, 6, GR); var a = x + dx * 2.6, b = z + dz * 2.6; lp.box(a - 0.18 - Math.abs(dx) * 0.22, a + 0.18 + Math.abs(dx) * 0.22, 9.08, 9.2, b - 0.18 - Math.abs(dz) * 0.22, b + 0.18 + Math.abs(dz) * 0.22, [0.7, 0.72, 0.73], 1); }
    for (i = 48; i < 330; i += 34) { lamp(-i, 21.2, 0, -1); lamp(-i - 17, -17.8, 0, 1); lamp(i + 6, 17.9, 0, -1); lamp(i + 23, -21.2, 0, 1); lamp(-21.1, i + 4, 1, 0); lamp(17.8, i + 18, -1, 0); lamp(-21.1, -i, 1, 0); lamp(21.3, -i - 20, -1, 0); }
    // 보행자 울타리(이수교차로 쪽·서초역 쪽 길가)
    function fence(x0, z0, x1, z1) { var l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2), a = [(x1 - x0) / n, (z1 - z0) / n]; for (var j = 0; j <= n; j++) fn.box(x0 + a[0] * j - 0.03, x0 + a[0] * j + 0.03, 0.14, 1.0, z0 + a[1] * j - 0.03, z0 + a[1] * j + 0.03, [0.52, 0.56, 0.55]); [0.35, 0.65, 0.95].forEach(function (y) { fn.tube([x0, y, z0], [x1, y, z1], 0.022, 0.022, 5, [0.60, 0.64, 0.63]); }); }
    fence(-74, 20.75, -40, 20.75); fence(-330, 20.75, -114, 20.75); fence(-20.65, 44, -20.65, 130); fence(-330, -17.45, -34, -17.45); fence(17.45, 40, 17.45, 120); fence(38, 17.45, 130, 17.45); fence(-20.65, -120, -20.65, -34);
    // 볼라드
    [[-27.2, 25.0], [-28.6, 24.2], [-25.7, 27.3], [-24.8, 28.8], [-20.9, -27.2], [-27.2, -17.7], [18.5, 27.8], [27.4, 18.3], [27.2, -24.6], [21.4, -27.6]].forEach(function (b) { b = curb(b[0], b[1], 0.35); dk.tube([b[0], 0.14, b[1]], [b[0], 0.92, b[1]], 0.075, 0.075, 10, [0.20, 0.21, 0.22]); dk.tube([b[0], 0.70, b[1]], [b[0], 0.80, b[1]], 0.078, 0.078, 10, [0.86, 0.80, 0.30]); });
    // 신호제어기 함체 · 배전함
    [[-29.5, 27.6, 0.75, 1.55, 0.55], [23.8, 21.4, 0.6, 1.35, 0.5], [-24.2, -21.4, 0.6, 1.2, 0.45]].forEach(function (b) { dk.box(b[0], b[0] + b[2], 0.14, 0.30, b[1], b[1] + b[4], [0.45, 0.45, 0.44]); dk.box(b[0] + 0.03, b[0] + b[2] - 0.03, 0.30, b[3], b[1] + 0.03, b[1] + b[4] - 0.03, [0.50, 0.55, 0.53]); });
    put(st, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.55 }, { key: 'std' })); put(dk, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.6 }, { key: 'std' })); put(lp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.4 }, { key: 'std' })); put(fn, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.4 }, { key: 'std' }));
    // 방향 표지(이수교차로 쪽에서 들어오는 차가 보는 것) — 방향 이름은 사거리의 실제 네 방향
    var c = L.canvas(1024, 512), g = c.getContext('2d'); g.fillStyle = '#0f6a3c'; g.fillRect(0, 0, 1024, 512); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 484); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 26; g.font = '700 76px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.beginPath(); g.moveTo(512, 440); g.lineTo(512, 200); g.moveTo(320, 300); g.lineTo(704, 300); g.stroke(); [[512, 170, 0], [290, 300, -PI / 2], [734, 300, PI / 2]].forEach(function (a) { g.save(); g.translate(a[0], a[1]); g.rotate(a[2]); g.beginPath(); g.moveTo(0, -38); g.lineTo(34, 26); g.lineTo(-34, 26); g.fill(); g.restore(); }); g.fillText('삼호가든', 512, 82); g.fillText('반포대교', 172, 210); g.fillText('서초역', 860, 210);
    var sg = new Geo(), sp = new Geo(), sx = -62; sp.tube([sx, 0.1, 21.4], [sx, 7.4, 21.4], 0.15, 0.12, 10, GR); sp.tube([sx, 6.3, 21.4], [sx, 6.3, 11.4], 0.07, 0.06, 8, GR); sp.tube([sx, 7.1, 21.4], [sx, 7.1, 11.4], 0.07, 0.06, 8, GR); put(sp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.42, metalness: 0.55 }, { key: 'std' }));
    sg.quad([sx - 0.14, 5.45, 11.6], [sx - 0.14, 5.45, 16.8], [sx - 0.14, 8.05, 16.8], [sx - 0.14, 8.05, 11.6], [0, 0, 1, 1]); put(sg, L.mat({ map: L.tex(c, { rep: false }), roughness: 0.5 }, { key: 'std' })); var bk = new Geo(); bk.quad([sx - 0.1, 5.45, 16.8], [sx - 0.1, 5.45, 11.6], [sx - 0.1, 8.05, 11.6], [sx - 0.1, 8.05, 16.8]); put(bk, L.concrete(0x9aa0a3));
  })();
  // 네 색 신호등(가로형) — 렌즈마다 켜고 끈다
  function signalHead() {
    var g = new T3.Group(), b = new Geo(), R = 0.155, w = 0.42, i, k = []; b.box(-w * 2 - 0.05, w * 2 + 0.05, -0.26, 0.26, -0.10, 0.10, [0.045, 0.048, 0.05]); for (i = 0; i < 4; i++) { var x = (1.5 - i) * -w; for (var q = 0; q < 9; q++) { var a0 = q / 9 * PI, a1 = (q + 1) / 9 * PI; b.quad([x + Math.cos(a0) * 0.185, Math.sin(a0) * 0.185, 0.10], [x + Math.cos(a0) * 0.185, Math.sin(a0) * 0.185, 0.34], [x + Math.cos(a1) * 0.185, Math.sin(a1) * 0.185, 0.34], [x + Math.cos(a1) * 0.185, Math.sin(a1) * 0.185, 0.10], [0, 0, 1, 1], [0.05, 0.05, 0.055]); } }
    var m = new T3.Mesh(b.build(), L.once('sgM', function () { return L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.5, side: T3.DoubleSide }, { key: 'std' }); })); m.userData.st = true; g.add(m);
    for (i = 0; i < 4; i++) { var geo = i === 2 ? arrowGeo() : new T3.CircleGeometry(R, 20), l = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: 0x0b0b0b, toneMapped: false })); l.position.set((1.5 - i) * -w, 0, 0.115); g.add(l); k.push(l); if (i === 2) { var bk = new T3.Mesh(new T3.CircleGeometry(R, 20), new T3.MeshBasicMaterial({ color: 0x0c1310 })); bk.position.set(l.position.x, 0, 0.108); g.add(bk); } }
    return { g: g, l: k };
  }
  function arrowGeo() { var s = new T3.Shape(); s.moveTo(-0.13, 0); s.lineTo(-0.02, 0.10); s.lineTo(-0.02, 0.036); s.lineTo(0.12, 0.036); s.lineTo(0.12, -0.036); s.lineTo(-0.02, -0.036); s.lineTo(-0.02, -0.10); return new T3.ShapeGeometry(s); }
  function pedHead() { var g = new T3.Group(), b = new T3.Mesh(new T3.BoxGeometry(0.34, 0.72, 0.18), L.once('phM', function () { return L.mat({ color: 0x0d0e10, roughness: 0.55 }, { key: 'std' }); })); b.userData.st = true; g.add(b); var o = { g: g }; ['red', 'grn'].forEach(function (k, i) { var c = L.canvas(64), x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 13, 7, 0, 7); x.fill(); x.lineWidth = 9; x.lineCap = 'round'; x.strokeStyle = '#fff'; x.beginPath(); if (i) { x.moveTo(32, 24); x.lineTo(31, 39); x.lineTo(20, 55); x.moveTo(31, 39); x.lineTo(42, 47); x.lineTo(45, 56); x.moveTo(31, 27); x.lineTo(19, 38); x.moveTo(32, 27); x.lineTo(44, 36); } else { x.moveTo(32, 25); x.lineTo(32, 42); x.moveTo(28, 40); x.lineTo(28, 57); x.moveTo(36, 40); x.lineTo(36, 57); } x.stroke(); var m = new T3.Mesh(new T3.PlaneGeometry(0.27, 0.27), new T3.MeshBasicMaterial({ map: L.tex(c, { rep: false }), transparent: true, color: 0x222222, toneMapped: false })); m.position.set(0, i ? -0.17 : 0.17, 0.095); g.add(m); o[k] = m; }); return o; }
  var RED = new T3.Color(1.0, 0.07, 0.03), AMB = new T3.Color(1.0, 0.50, 0.02), GRN = new T3.Color(0.05, 0.95, 0.42), OFFR = new T3.Color(0.10, 0.012, 0.01), OFFA = new T3.Color(0.10, 0.05, 0.006), OFFG = new T3.Color(0.006, 0.05, 0.03);
  self.signal = function (sig, t) {
    for (var k in heads) { var s = sig[k], l = /Left/.test(s) && s[0] !== 'y'; heads[k].forEach(function (h) { h.l[0].material.color.copy(s[0] === 'r' ? RED : OFFR); h.l[1].material.color.copy(s[0] === 'y' ? AMB : OFFA); h.l[2].material.color.copy(l ? GRN : OFFG); h.l[3].material.color.copy(/^green/.test(s) ? GRN : OFFG); }); }
    peds.forEach(function (h) { var w = sig.walk.indexOf(h.k) >= 0, left = sig.walkLeft || 0, bl = w && left < 14 && (t % 1) > 0.5; h.red.material.color.copy(w ? OFFR : RED); h.grn.material.color.copy(w && !bl ? GRN : OFFG); });
  };
  self.heads = heads;
  // 보이지 않는 모퉁이의 나무는 그리지 않는다
  var fr = new T3.Frustum(), mm = new T3.Matrix4(), cl = S.children.filter(function (m) { return m.userData.cull; });
  self.cull = function (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(mm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cl.forEach(function (m) { m.visible = fr.intersectsSphere(m.userData.cull); }); };
};
