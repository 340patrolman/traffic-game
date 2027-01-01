// 🚗 일반 차 차체 v4(v0.10.191) — 승용·해치백·SUV·승합. 전부 코드로 만든 곡면이다(외부 모델 0 · 제조사 로고·엠블럼 없음 · 실존 차종을 본뜨지 않은 설계값).
//  종전 로프트(vehmesh.body)는 단면을 앞뒤로 잇기만 해서 창틀이 지붕 밖으로 나오고 보닛이 울퉁불퉁했다.
//  여기서는 진짜 차처럼 세 덩어리로 나눈다: ① 아래 껍데기(평면 윤곽선 × 높이 줄 · 바퀴집은 파낸다) ② 보닛·트렁크 뚜껑 ③ 유리집(A필러–지붕–C필러가 한 줄로 흐른다).
//  운전자·손전화·안전띠 자리(vehmesh.layout)는 건드리지 않는다 — 단속 판정에 쓰는 장면이 그대로여야 한다. 원점 = 차 중심 바닥, +z 앞, +x 왼쪽.
TG.CarBody = (function () {
  var GLASS = 0x1b2530, BLACK = 0x15171a, TRIM = 0x24272c, WELL = 0x0c0d0f, LIGHT = 0xfff8e4, LAMP = 0x59626d, TAIL = 0xc4161a, TAIL2 = 0x5e0b0e, PLATE = 0xf4f4ec, CHROME = 0xc9ced4, RIM = 0xb9bec5;
  // 값은 모두 [z, y] 조절점(앞 → 뒤). shoulder = 옆판 윗선 · rail = 창 위 선(필러–지붕 옆) · roof = 가운데 선
  var SPEC = {
    sedan: {
      w: 1.82, l: 4.65, sill: 0.19, r: 0.33, ax: [1.4415, -1.4415], corner: [0.44, 0.46], bow: 0.10,
      shoulder: [[2.33, 0.665], [2.15, 0.715], [1.70, 0.79], [1.10, 0.855], [0.70, 0.89], [0, 0.915], [-1.0, 0.935], [-1.7, 0.955], [-2.33, 0.935]],
      rail: [[0.86, 0.80], [0.70, 0.905], [0.40, 1.115], [0.12, 1.272], [-0.15, 1.335], [-0.50, 1.350], [-0.85, 1.318], [-1.20, 1.205], [-1.55, 1.045], [-1.86, 0.90]],
      roof: [[1.02, 0.868], [0.80, 0.990], [0.50, 1.180], [0.22, 1.340], [0.02, 1.400], [-0.35, 1.425], [-0.75, 1.405], [-1.05, 1.330], [-1.40, 1.175], [-1.72, 1.020], [-1.92, 0.935]],
      wind: [1.02, 0.20], back: [-1.00, -1.80], side: [0.72, -1.36], bpil: [-0.20], hood: 0.74, deck: -1.62, crown: 0.045, doors: [0.80, -0.20, -1.06], lamp: [0.555, 0.655], tail: [0.70, 0.845], bar: true
    },
    hatch: {
      w: 1.74, l: 4.05, sill: 0.19, r: 0.31, ax: [1.2555, -1.2555], corner: [0.44, 0.44], bow: 0.11,
      shoulder: [[2.03, 0.68], [1.85, 0.735], [1.45, 0.82], [0.95, 0.885], [0.60, 0.915], [0, 0.935], [-0.9, 0.96], [-1.5, 0.985], [-2.03, 0.985]],
      rail: [[0.88, 0.83], [0.72, 0.935], [0.42, 1.155], [0.15, 1.310], [-0.12, 1.370], [-0.55, 1.385], [-1.10, 1.365], [-1.48, 1.300], [-1.68, 1.200], [-1.82, 1.060], [-1.895, 0.95]],
      roof: [[1.02, 0.895], [0.80, 1.030], [0.50, 1.235], [0.22, 1.385], [0.00, 1.440], [-0.50, 1.462], [-1.10, 1.445], [-1.50, 1.390], [-1.60, 1.350], [-1.76, 1.190], [-1.87, 1.050], [-1.91, 0.985]],
      wind: [1.02, 0.20], back: [-1.60, -1.84], side: [0.74, -1.60], bpil: [-0.22, -1.02], hood: 0.74, deck: -1.84, crown: 0.045, doors: [0.80, -0.22, -0.98], lamp: [0.575, 0.690], tail: [0.76, 0.945], bar: false
    },
    suv: {
      w: 1.92, l: 4.75, sill: 0.25, r: 0.37, ax: [1.4725, -1.4725], corner: [0.42, 0.42], bow: 0.09, clad: true,
      shoulder: [[2.38, 0.865], [2.22, 0.925], [1.75, 0.985], [1.15, 1.030], [0.70, 1.050], [0, 1.065], [-1.0, 1.085], [-1.8, 1.105], [-2.38, 1.105]],
      rail: [[0.96, 0.97], [0.80, 1.075], [0.55, 1.300], [0.30, 1.500], [0.02, 1.605], [-0.45, 1.640], [-1.10, 1.630], [-1.65, 1.575], [-1.93, 1.480], [-2.11, 1.280], [-2.235, 1.07]],
      roof: [[1.12, 1.025], [0.92, 1.165], [0.62, 1.415], [0.35, 1.610], [0.12, 1.690], [-0.45, 1.735], [-1.15, 1.725], [-1.78, 1.665], [-1.90, 1.625], [-2.06, 1.420], [-2.19, 1.210], [-2.258, 1.105]],
      wind: [1.12, 0.32], back: [-1.90, -2.16], side: [0.80, -1.86], bpil: [-0.18, -1.12], hood: 0.82, deck: -2.16, crown: 0.045, doors: [0.86, -0.18, -1.10], lamp: [0.715, 0.835], tail: [0.86, 1.055], bar: true, rails: true
    },
    van: {
      w: 1.98, l: 5.10, sill: 0.22, r: 0.35, ax: [1.581, -1.581], corner: [0.46, 0.52], bow: 0.13,
      shoulder: [[2.55, 0.86], [2.42, 0.945], [2.15, 1.020], [1.70, 1.060], [1.0, 1.075], [0, 1.085], [-1.5, 1.095], [-2.55, 1.10]],
      rail: [[2.24, 0.99], [2.10, 1.090], [1.86, 1.370], [1.62, 1.635], [1.32, 1.800], [0.80, 1.865], [-0.5, 1.885], [-1.7, 1.870], [-2.12, 1.800], [-2.29, 1.620], [-2.38, 1.300], [-2.425, 1.06]],
      roof: [[2.40, 1.000], [2.22, 1.180], [1.96, 1.505], [1.72, 1.770], [1.46, 1.915], [0.90, 1.985], [-0.5, 2.010], [-1.8, 1.995], [-2.18, 1.930], [-2.28, 1.860], [-2.375, 1.500], [-2.425, 1.150], [-2.437, 1.07]],
      wind: [2.40, 1.66], back: [-2.28, -2.40], side: [2.05, -2.10], bpil: [0.86, -0.72], hood: 2.02, deck: -2.39, crown: 0.03, doors: [1.94, 0.86, -0.72], lamp: [0.665, 0.795], tail: [0.86, 1.055], bar: false
    }
  };

  function mono(P) {   // 조절점을 넘치지 않게 잇는 곡선(단조 3차) — 보닛·지붕이 출렁이지 않는다
    var p = P.slice().sort(function (a, b) { return a[0] - b[0]; }), n = p.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    m.push(d[0]); for (i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); m.push(d[n - 2]);
    return function (x) {
      if (x <= p[0][0]) return p[0][1]; if (x >= p[n - 1][0]) return p[n - 1][1];
      var k = 0; while (x > p[k + 1][0]) k++;
      var h = p[k + 1][0] - p[k][0], t = (x - p[k][0]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * p[k][1] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * p[k + 1][1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function shade(hex, f) { function c(s) { return Math.max(0, Math.min(255, Math.round(((hex >> s) & 255) * f))); } return (c(16) << 16) | (c(8) << 8) | c(0); }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function nrm(v) { var l = Math.hypot(v[0], v[1], v[2]); return l < 1e-9 ? null : [v[0] / l, v[1] / l, v[2] / l]; }

  // 점 격자 → 매끈한 면. out(p) 는 바깥쪽 방향 어림(감기는 방향을 맞춘다). colorAt 이 null 이면 그 칸은 비운다.
  function grid(gb, G, colorAt, out) {
    var A = G.length, B = G[0].length, N = [], i, j;
    for (i = 0; i < A; i++) { N.push([]); for (j = 0; j < B; j++) {
      var n = null, r;
      for (r = 1; r <= 3 && !n; r++) n = nrm(crs(sub(G[Math.min(A - 1, i + r)][j], G[Math.max(0, i - r)][j]), sub(G[i][Math.min(B - 1, j + r)], G[i][Math.max(0, j - r)])));
      var o = out(G[i][j]); if (!n) n = nrm(o) || [0, 1, 0];
      if (dot(n, o) < 0) n = [-n[0], -n[1], -n[2]];
      N[i].push(n);
    } }
    for (i = 0; i < A - 1; i++) for (j = 0; j < B - 1; j++) {
      var c = colorAt(i, j); if (c === null || c === undefined) continue;
      var a = G[i][j], b = G[i][j + 1], e = G[i + 1][j + 1], f = G[i + 1][j], g = crs(sub(e, a), sub(f, b));
      if (Math.hypot(g[0], g[1], g[2]) < 1e-7) continue;
      var av = [N[i][j][0] + N[i + 1][j + 1][0], N[i][j][1] + N[i + 1][j + 1][1], N[i][j][2] + N[i + 1][j + 1][2]];
      if (dot(g, av) < 0) gb.quadN([a, f, e, b], [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]], c);
      else gb.quadN([a, b, e, f], [N[i][j], N[i][j + 1], N[i + 1][j + 1], N[i + 1][j]], c);
    }
  }

  var cache = {};
  function model(type) {   // 차종 하나의 곡선과 껍데기 함수(색과 무관 — 한 번만 만든다)
    if (cache[type]) return cache[type];
    var S = SPEC[type], W = S.w / 2, L = S.l / 2, M = { S: S, W: W, L: L, sh: mono(S.shoulder), rail: mono(S.rail), roof: mono(S.roof) };
    // 평면 윤곽: 앞 가운데 → 왼쪽 옆 → 뒤 가운데. [x, z, 바깥 법선 x, 법선 z]
    var P = [], rx = S.corner[0], rz = S.corner[1], i, z, ar = S.r * 1.15;
    function sideX(z0) { var u = Math.max(0, Math.abs(z0) - L * 0.42) / (L * 0.58); return W * (1 - 0.045 * u * u); }
    function face(sign) {
      var Q = [], xf = sideX(L - rz) - rx, z1 = L;
      for (i = 0; i <= 3; i++) { var x = xf * i / 3; Q.push([x, sign * (z1 - S.bow * (x / W) * (x / W))]); }
      var zc = z1 - S.bow * (xf / W) * (xf / W), z2 = L - rz - S.bow * 0.35;
      for (i = 1; i <= 6; i++) { var a = i / 6 * Math.PI / 2, k = 2 / 2.35; Q.push([xf + rx * Math.pow(Math.sin(a), k), sign * (z2 + (zc - z2) * Math.pow(Math.cos(a), k))]); }
      return { Q: Q, z2: z2 };
    }
    var F = face(1), R = face(-1), zs = [];
    S.ax.forEach(function (az) { for (i = -5; i <= 5; i++) { var zz = az + (ar + 0.001) * Math.sin(i / 5 * Math.PI / 2); if (Math.abs(zz) < F.z2 - 0.02) zs.push(zz); } });
    for (z = F.z2 - 0.10; z > -F.z2 + 0.08; z -= 0.30) { var near = false; S.ax.forEach(function (az) { if (Math.abs(z - az) < ar + 0.08) near = true; }); if (!near) zs.push(z); }
    zs.sort(function (a, b) { return b - a; });
    P = F.Q.concat(zs.map(function (v) { return [sideX(v), v]; })).concat(R.Q.slice().reverse());
    P = P.map(function (p, k) { var a = P[Math.max(0, k - 1)], b = P[Math.min(P.length - 1, k + 1)], tx = b[0] - a[0], tz = b[1] - a[1], q = Math.hypot(tx, tz) || 1; var nx = -tz / q, nz = tx / q; if (k === 0 || k === P.length - 1) { nx = 0; nz = p[1] > 0 ? 1 : -1; } return [p[0], p[1], nx, nz]; });
    M.P = P; M.ar = ar;
    // 높이 줄: [비율(문턱 0 → 어깨 1), 안으로 들어간 깊이, 앞뒤 얼굴에서 더 들어간 깊이]
    M.rows = [[0, 0.115, 0.09], [0.045, 0.05, 0.035], [0.11, 0.022, 0.012], [0.22, 0.014, 0.003], [0.44, 0, 0], [0.62, 0.005, 0.009], [0.76, 0.012, 0.022], [0.815, 0.004, 0.026], [0.86, 0.012, 0.034], [0.93, 0.024, 0.050], [0.975, 0.040, 0.070], [1, 0.064, 0.098]];
    M.at = function (p, t, lift) {   // 껍데기 위의 점. lift = 겉으로 띄우는 거리(등화·그릴·문틈)
      var rw = M.rows, k = 0; while (k < rw.length - 2 && t > rw[k + 1][0]) k++;
      var q = (t - rw[k][0]) / (rw[k + 1][0] - rw[k][0]), d = rw[k][1] + (rw[k + 1][1] - rw[k][1]) * q, e = rw[k][2] + (rw[k + 1][2] - rw[k][2]) * q, f = Math.abs(p[3]);
      var D = d + e * f * f - (lift || 0), top = M.sh(p[1]);
      return [p[0] - p[2] * D, S.sill + (top - S.sill) * t, p[1] - p[3] * D];
    };
    M.tOf = function (p, y) { return (y - S.sill) / (M.sh(p[1]) - S.sill); };
    var TP = P.map(function (p) { return M.at(p, 1, 0); });
    var raw = function (z0) { if (z0 >= TP[0][2]) return TP[1][0]; for (var k = 0; k < TP.length - 1; k++) if (TP[k][2] >= z0 && TP[k + 1][2] <= z0) { var d = TP[k][2] - TP[k + 1][2]; return TP[k][0] + (TP[k + 1][0] - TP[k][0]) * (d < 1e-6 ? 0 : (TP[k][2] - z0) / d); } return TP[TP.length - 2][0]; };
    M.edge = function (z0) { return z0 < 0 ? Math.max(W * 0.86, raw(z0)) : raw(z0); };
    var zq = TP[TP.length - 1][2], q8 = TP.length - 1; while (q8 > 0 && TP[q8][0] < W * 0.82) q8--; M.tail = (TP[q8][2] - zq) / 0.67;   // 뒤 얼굴이 옆으로 갈수록 앞으로 휘는 정도 — 뒷유리도 같이 휜다
    return (cache[type] = M);
  }
  // 윤곽선 위 임의의 자리(s = 점 번호, 소수 가능)
  function lerpP(P, s) { var i = Math.max(0, Math.min(P.length - 2, Math.floor(s))), t = s - i, a = P[i], b = P[i + 1], n = Math.hypot(a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t) || 1; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] + (b[2] - a[2]) * t) / n, (a[3] + (b[3] - a[3]) * t) / n]; }
  function atZ(P, z) { for (var i = 9; i < P.length - 10; i++) if (P[i][1] >= z && P[i + 1][1] < z) return i + (P[i][1] - z) / (P[i][1] - P[i + 1][1]); return P.length / 2; }

  function body(gb, type, color, opts) {
    opts = opts || {};
    var M = model(type), S = M.S, W = M.W, L = M.L, P = M.P, n = P.length, i, j, side;
    var only = !!opts.onlyGlass, noG = !!opts.noGlass, dark = S.clad ? 0x2a2d31 : TRIM;
    function g2(c) { return c === GLASS ? (noG ? null : GLASS) : (only ? null : c); }
    var outward = function (p) { return [p[0], (p[1] - 0.62) * 0.8, p[2] - Math.max(-L + 0.75, Math.min(L - 0.75, p[2]))]; };

    /* ── ③ 유리집 ── */
    var zA = S.roof[0][0], zZ = S.roof[S.roof.length - 1][0], ZS = [], z, last = null;
    for (z = zA; z > zZ; z -= 0.01) { if (last === null || Math.hypot(z - last, (M.roof(z) - M.roof(last)) * 1.0) > (S.l > 5 ? 0.24 : 0.19)) { ZS.push(z); last = z; } }
    ZS.push(zZ);
    var bw = 0.045, marks = [S.wind[1], S.back[0], S.back[1], S.side[0], S.side[1]]; S.bpil.forEach(function (b) { marks.push(b - bw, b + bw); });
    marks.forEach(function (m) { ZS = ZS.filter(function (v) { return Math.abs(v - m) > 0.035 || v === zA || v === zZ || marks.indexOf(v) >= 0; }); ZS.push(m); });
    ZS.sort(function (a, b) { return b - a; });
    var FR = [0.92, 0.66, 0.24, -0.24, -0.66, -0.92], sec = ZS.map(function (z0) {
      var bx = M.edge(z0) + 0.004, by = M.sh(z0), ry = Math.max(by, M.rail(z0)), cy = Math.max(ry * 0.35 + by * 0.65, M.roof(z0)), h = ry - by, rx = bx - 0.30 * h - 0.10 * h * h;
      if (cy < ry) cy = ry;
      var up = Math.min(1, (ry - by) / 0.10), gy0 = by + Math.min(0.022, h * 0.2), gy1 = Math.max(gy0, ry - 0.028 * up), H = [], q;
      function xw(y) { var t = h < 1e-4 ? 0 : (y - by) / h; return bx + (rx - bx) * (t * 0.78 + t * t * 0.22); }
      H.push([bx, by]); H.push([xw(gy0), gy0]); for (q = 1; q <= 2; q++) { var yy = gy0 + (gy1 - gy0) * q / 2; H.push([xw(yy), yy]); }
      H.push([xw(ry), ry]);
      var ex = Math.max(0.05, xw(ry) - 0.055 * (0.35 + 0.65 * up)), ey = ry + Math.max(0, cy - ry) * 0.42 * up + 0.004; H.push([xw(ry) - 0.022 * up, ry + (ey - ry) * 0.55]);
      var right = H.slice(), mid = FR.map(function (f) { return [ex * f, ey + (cy - ey) * (1 - f * f)]; });
      return right.map(function (p) { return [p[0], p[1], z0]; }).concat(mid.map(function (p) { return [p[0], p[1], z0]; })).concat(right.slice().reverse().map(function (p) { return [-p[0], p[1], z0]; }));
    });
    sec.forEach(function (row) { row.forEach(function (p) { var k = Math.max(0, Math.min(1, (S.back[0] + 0.25 - p[2]) / (S.back[0] + 0.25 - zZ))); if (S.deck < S.back[1] + 0.05 && k > 0) p[2] += M.tail * k * k * (p[0] / W) * (p[0] / W); }); });
    var roofCol = shade(color, 1.02), nr = 6, nm = FR.length, tot = nr * 2 + nm;
    grid(gb, sec, function (a, b) {
      var zm = (ZS[a] + ZS[a + 1]) / 2, k = b < nr ? b : (b >= nr + nm - 1 ? tot - 2 - b : -1);   // 옆 0~5 · 가운데 -1
      if (k >= 0 && k < nr) {
        if (k === 0) return g2(zm < S.side[0] + 0.02 && zm > S.side[1] - 0.02 ? BLACK : color);
        if (k <= 2) { if (zm > S.side[0] || zm < S.side[1]) return g2(color); for (var u = 0; u < S.bpil.length; u++) if (Math.abs(zm - S.bpil[u]) < bw) return g2(BLACK); return g2(GLASS); }
        return g2(k === 3 && zm < S.side[0] && zm > S.side[1] ? BLACK : roofCol);
      }
      if (zm > S.wind[1]) return g2(GLASS);
      if (zm < S.back[0] && zm > S.back[1]) return g2(GLASS);
      return g2(roofCol);
    }, function (p) { return [p[0] * 0.9, p[1] - (M.sh(p[2]) - 0.35), (p[2] - Math.max(-L * 0.45, Math.min(L * 0.12, p[2]))) * 0.7]; });
    if (only) return;

    /* ── ① 아래 껍데기(앞 가운데에서 한 바퀴) ── */
    var loop = P.concat(P.slice(1, n - 1).reverse().map(function (p) { return [-p[0], p[1], -p[2], p[3]]; })); loop.push(P[0]);
    function archY(p) { var y = 0; if (Math.abs(p[2]) < 0.7) return 0; S.ax.forEach(function (az) { var d = Math.abs(p[1] - az); if (d < M.ar) y = Math.max(y, S.r + Math.sqrt(M.ar * M.ar - d * d)); }); return y; }
    var shell = M.rows.map(function (r) { return loop.map(function (p) { var q = M.at(p, r[0], 0), a = archY(p); if (a > q[1]) { var t = Math.min(0.9, M.tOf(p, a)); q = M.at(p, t, 0); } return q; }); });
    shell.push(loop.map(function (p) { var q = M.at(p, 1, -0.075); return [q[0], q[1] - 0.010, q[2]]; }));   // 뚜껑·유리 밑으로 들어가는 테(틈이 비치지 않게)
    grid(gb, shell, function (a) { return a <= 1 ? BLACK : (a <= (S.clad ? 3 : 2) ? dark : color); }, outward);
    gb.quad([-W + 0.12, S.sill + 0.004, L - 0.25], [-W + 0.12, S.sill + 0.004, -L + 0.25], [W - 0.12, S.sill + 0.004, -L + 0.25], [W - 0.12, S.sill + 0.004, L - 0.25], [0, -1, 0], WELL, null);
    // 바퀴집: 테두리 + 안쪽 천장 + 안벽
    S.ax.forEach(function (az) { for (side = -1; side <= 1; side += 2) {
      var lip = [[], [], []], K = 12, a0 = Math.asin(Math.min(0.99, (S.r - S.sill - 0.02) / M.ar)), pz, sx;
      for (i = 0; i <= K; i++) {
        var a = -a0 + (Math.PI + 2 * a0) * i / K, ca = Math.cos(a), sa = Math.sin(a), below = sa < 0, z0 = az + (below ? (ca < 0 ? -1 : 1) : ca) * M.ar, y0 = S.r + sa * M.ar, w2 = S.clad ? 0.055 : 0.022, z1 = az + (below ? (ca < 0 ? -1 : 1) : ca) * (M.ar + w2), y1 = S.r + sa * (M.ar + w2);
        pz = lerpP(P, atZ(P, z0)); sx = M.at(pz, Math.max(0.03, M.tOf(pz, y0)), 0.010)[0]; var pz1 = lerpP(P, atZ(P, z1)), sx1 = M.at(pz1, Math.max(0.03, Math.min(0.98, M.tOf(pz1, y1))), 0.004)[0];
        lip[0].push([side * sx1, y1, z1]); lip[1].push([side * sx, y0, z0]); lip[2].push([side * (sx - 0.30), y0, z0]);
      }
      grid(gb, [lip[0], lip[1]], function () { return S.clad ? dark : shade(color, 0.93); }, function () { return [side, 0.15, 0]; });
      grid(gb, [lip[1], lip[2]], function () { return WELL; }, function (p) { return [0, S.r - p[1], az - p[2]]; });
      gb.box(side * (W - 0.34), (S.sill + S.r + M.ar) / 2, az, 0.02, S.r + M.ar - S.sill, M.ar * 2, WELL, {});
    } });

    /* ── ② 보닛 · 트렁크 뚜껑 ── */
    function lid(zIn, sign) {
      var FX = [1, 0.95, 0.80, 0.62, 0.40, 0, -0.40, -0.62, -0.80, -0.95, -1], Q = [], NS = 7;
      var front = sign > 0 ? P.slice(0, 10) : P.slice(n - 10).reverse();
      function endAt(f) {   // 앞(뒤) 윤곽에서 가로 자리 f 에 해당하는 끝점
        var want = Math.abs(f) * M.at(front[9], 1, 0)[0], k = 0, a, b; while (k < 8 && M.at(front[k + 1], 1, 0)[0] < want) k++;
        a = M.at(front[k], 1, 0); b = M.at(front[k + 1], 1, 0); var t = Math.min(1, Math.max(0, (want - a[0]) / ((b[0] - a[0]) || 1))); return [(f < 0 ? -1 : 1) * (a[0] + (b[0] - a[0]) * t), a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      }
      for (i = 0; i <= NS; i++) Q.push(FX.map(function (f) {
        var e = endAt(f), t = i / NS; t = 1 - Math.pow(1 - t, 1.6); var z3 = zIn + (e[2] - zIn) * t, x3 = f * (M.at(front[9], 1, 0)[0] * t + M.edge(zIn) * (1 - t)); if (i === NS) x3 = e[0];
        var fade = 1 - Math.pow(t, 5), af = Math.abs(f), y3 = (i === NS ? e[1] + 0.004 : M.sh(z3)) + fade * (S.crown * (1 - Math.pow(af, 2.6)) + (sign > 0 ? 0.010 * Math.exp(-Math.pow((af - 0.62) / 0.10, 2)) : 0)) + 0.002;
        return [x3, y3, z3];
      }));
      grid(gb, Q, function () { return color; }, function () { return [0, 1, sign * 0.2]; });
    }
    lid(S.hood, 1); lid(S.deck, -1);

    /* ── 얼굴: 등화 · 그릴 · 범퍼 · 번호판 ── */
    function sn(s) { function q(v) { return v <= 5 ? v * 0.6 : 3 + (v - 5) * 0.75; } return s > n / 2 ? n - 1 - q(n - 1 - s) : q(s); }
    function patch(s0, s1, y0, y1, lift, col, mir, ns, slant) { s0 = sn(s0); s1 = sn(s1);   // 껍데기에 딱 붙는 조각. s = 윤곽 점 번호, slant = 바깥쪽이 올라가는 높이
      var G = [], m = ns || 6, v, nv = y1 - y0 > 0.05 ? 2 : 1; for (v = 0; v <= nv; v++) { var row = []; for (i = 0; i <= m; i++) { var t = i / m, p = lerpP(P, s0 + (s1 - s0) * t), y = y0 + (y1 - y0) * v / nv + (slant || 0) * t, q = M.at(p, Math.max(0.01, Math.min(0.985, M.tOf(p, y))), lift); row.push([mir * q[0], q[1], q[2]]); } G.push(row); }
      grid(gb, G, function () { return col; }, outward);
    }
    var y0 = S.lamp[0], y1 = S.lamp[1], e = n - 1, ty0 = S.tail[0], ty1 = S.tail[1], hh = y1 - y0;
    for (side = -1; side <= 1; side += 2) {
      patch(4.3, 11.2, y0, y1, 0.006, 0x1d2126, side, 9, 0.012);                       // 전조등 하우징(모서리를 감싼다)
      patch(4.5, 10.8, y1 - hh * 0.26, y1 - hh * 0.06, 0.011, LIGHT, side, 9, 0.012);    // 주간등 줄
      patch(5.2, 6.6, y0 + hh * 0.14, y0 + hh * 0.62, 0.011, LAMP, side, 3, 0.004); patch(5.4, 6.4, y0 + hh * 0.22, y0 + hh * 0.54, 0.015, LIGHT, side, 3, 0.004);
      patch(7.0, 8.3, y0 + hh * 0.14, y0 + hh * 0.62, 0.011, LAMP, side, 3, 0.006); patch(7.2, 8.1, y0 + hh * 0.22, y0 + hh * 0.54, 0.015, LIGHT, side, 3, 0.006);
      patch(5.4, 9.4, S.sill + 0.085, S.sill + 0.175, 0.006, BLACK, side, 6, 0.01);     // 옆 흡기구
      patch(5.6, 7.4, S.sill + 0.115, S.sill + 0.140, 0.011, LIGHT, side, 3, 0.004);     // 안개등
      patch(e - 4.0, e - 11.0, ty0, ty1, 0.006, TAIL2, side, 9, 0);                     // 뒷등
      patch(e - 4.2, e - 10.7, ty1 - (ty1 - ty0) * 0.42, ty1 - (ty1 - ty0) * 0.10, 0.017, TAIL, side, 9, 0); patch(e - 4.2, e - 8.6, ty0 + (ty1 - ty0) * 0.10, ty0 + (ty1 - ty0) * 0.34, 0.017, TAIL, side, 6, 0);
      patch(e - 5.0, e - 7.8, S.sill + 0.16, S.sill + 0.19, 0.008, TAIL, side, 3, 0);     // 뒤 반사판
      patch(0, 4.15, y0 - 0.085, y1 - hh * 0.20, 0.005, 0x101215, side, 5, 0);           // 그릴
      for (j = 0; j < 4; j++) patch(0, 4.0 - j * 0.12, y1 - hh * 0.40 - j * (hh * 0.8 + 0.085 - 0.03) / 4.2, y1 - hh * 0.40 - j * (hh * 0.8 + 0.085 - 0.03) / 4.2 + 0.010, 0.011, 0x6d747c, side, 4, 0);
      patch(0, 5.2, S.sill + 0.075, S.sill + 0.165, 0.005, 0x101215, side, 5, 0);        // 아래 흡기구
      patch(e, e - 5.4, S.sill + 0.05, S.sill + 0.135, 0.005, 0x1a1c20, side, 5, 0);     // 뒤 아래 가림판
      if (S.bar) patch(e, e - 4.2, ty1 - (ty1 - ty0) * 0.38, ty1 - (ty1 - ty0) * 0.14, 0.008, TAIL, side, 5, 0);
      patch(0, 1.95, S.sill + 0.180, S.sill + 0.290, 0.014, PLATE, side, 2, 0); patch(e, e - 1.95, S.clad || S.l > 5 ? ty0 - 0.19 : ty0 - 0.17, S.clad || S.l > 5 ? ty0 - 0.08 : ty0 - 0.06, 0.012, PLATE, side, 2, 0);
    }

    /* ── 문 · 손잡이 · 거울 · 지붕 ── */
    for (side = -1; side <= 1; side += 2) {
      S.doors.forEach(function (zd, k) {
        var seam = [[], []]; for (i = 0; i <= 8; i++) { var t = 0.13 + 0.86 * i / 8, cur = k === 2 && zd > S.ax[1] ? 0.14 * Math.pow(Math.max(0, 0.45 - t) / 0.45, 1.5) : (k === 0 ? -0.05 * Math.pow(1 - t, 2) : 0); [-0.006, 0.006].forEach(function (d, q) { var p = lerpP(P, atZ(P, zd + cur + d)), v = M.at(p, t, 0.0025); seam[q].push([side * v[0], v[1], v[2]]); }); }
        grid(gb, seam, function () { return 0x101216; }, function () { return [side, 0, 0]; });
        if (k < 2 || S.l > 5) { if (k === 2) return; var zh = S.doors[k + 1] + 0.16, ph = lerpP(P, atZ(P, zh)), vh = M.at(ph, 0.83, 0.016); gb.ellip(side * vh[0], vh[1], zh, 0.018, 0.017, 0.105, 8, 5, shade(color, 0.9), 0); }
      });
      var mz = S.wind[0] - 0.36, my = M.sh(mz) + 0.105, mx = M.edge(mz) + 0.155;
      gb.ellip(side * mx, my, mz, 0.120, 0.070, 0.075, 9, 6, color, 0); gb.ellip(side * mx, my, mz - 0.018, 0.108, 0.060, 0.068, 9, 5, 0x20262d, 0);
      gb.tube([side * (mx - 0.17), my - 0.075, mz + 0.01], [side * (mx - 0.05), my - 0.035, mz], 0.020, 0.024, 6, BLACK);
      if (S.rails) { var zr0 = -0.15, zr1 = -1.55, rp = []; for (i = 0; i <= 7; i++) { var zq = zr0 + (zr1 - zr0) * i / 7; rp.push([side * (M.edge(zq) - 0.30 * (M.rail(zq) - M.sh(zq)) - 0.13), M.rail(zq) + 0.075 - (i === 0 || i === 7 ? 0.045 : 0), zq]); } for (i = 0; i < 7; i++) gb.tube(rp[i], rp[i + 1], 0.016, 0.016, 6, 0x8f959c); }
    }
    var zf = S.back[0] + 0.16; gb.ellip(0, M.roof(zf) + 0.012, zf, 0.022, 0.050, 0.095, 8, 6, shade(color, 0.85), 0);   // 상어 지느러미 안테나

    /* ── 실내(유리가 비칠 때) ── */
    if (noG) {
      var cab = TG.vehmesh.layout(TG.vehmesh.TYPES[type]), belt = M.sh(0), c1 = S.wind[0] - 0.18, c0 = S.back[1] + 0.05, two = S.l > 5;
      gb.box(0, (S.sill + 0.12 + belt - 0.05) / 2, (c1 + c0) / 2, S.w * 0.84, belt - 0.17 - S.sill, c1 - c0, 0x24272d, {});
      gb.box(0, belt + 0.02, cab.wsBase - 0.30, S.w * 0.80, 0.10, 0.45, 0x1c1e22, {});
      var tz = S.wind[1] - 0.04, bz = S.back[0] + 0.06, cl = [[], []]; for (i = 0; i <= 4; i++) { z = tz + (bz - tz) * i / 4; var cw = M.edge(z) - 0.30 * (M.rail(z) - M.sh(z)) - 0.10, cyy = Math.min(M.rail(z) + 0.01, M.roof(z) - 0.03); cl[0].push([-cw, cyy, z]); cl[1].push([cw, cyy, z]); } grid(gb, cl, function () { return 0x3a3e44; }, function () { return [0, -1, 0]; });
      var seats = [[cab.eye.z - 0.36, 0.38]], rz = Math.max(c0 + 0.35, cab.eye.z - 1.28); seats.push([rz, 0.38]); if (two) seats.push([rz - 1.0, 0.38]);
      seats.forEach(function (s) { for (var q = -1; q <= 1; q += 2) seat(gb, q * s[1], s[0], belt, Math.min(belt + 0.60, M.rail(s[0]) - 0.08)); });
    }
  }

  // 🛞 휠: 둥근 타이어 단면 + 오목한 림 + 두 갈래 살 다섯 + 브레이크 원판. 바깥 면은 side(±1) 쪽.
  function wheel(gb, x, y, z, r, side) {
    var seg = 16, w = r > 0.34 ? 0.115 : 0.105, R = r * 0.70, i, k;
    function ring(prof, cols) {   // prof = [바깥으로 나온 거리, 반지름]
      var G = prof.map(function (p) { var row = []; for (i = 0; i <= seg; i++) { var a = i / seg * Math.PI * 2; row.push([x + side * p[0], y + Math.cos(a) * p[1], z + Math.sin(a) * p[1]]); } return row; });
      return G.forEach(function (g, q) { if (q < G.length - 1) grid(gb, [G[q], G[q + 1]], function () { return cols[q]; }, function (p) { var m = (prof[q][1] + prof[q + 1][1]) / 2, f = prof[q + 1][1] - prof[q][1]; return Math.abs(f) > 0.01 && q > 1 ? [side, 0, 0] : [0, (p[1] - y) * (q > 3 ? -1 : 1), (p[2] - z) * (q > 3 ? -1 : 1)]; }); });
    }
    ring([[-w, r * 0.985], [w * 0.72, r], [w * 0.98, r * 0.955], [w * 1.04, r * 0.84], [w * 0.95, R]], [0x17191c, 0x1a1c1f, 0x202327, 0x1b1d20]);
    ring([[w * 0.95, R], [w * 0.98, R * 0.985], [w * 0.90, R * 0.93]], [RIM, RIM]);
    var D = [], c = []; for (i = 0; i <= seg; i++) { var a = i / seg * Math.PI * 2; D.push([x + side * w * 0.28, y + Math.cos(a) * R * 0.95, z + Math.sin(a) * R * 0.95]); c.push([x + side * w * 0.28, y, z]); }
    grid(gb, [D, c], function () { return 0x121417; }, function () { return [side, 0, 0]; });
    var B = D.map(function (p) { return [x + side * w * 0.34, y + (p[1] - y) * 0.66, z + (p[2] - z) * 0.66]; }), Bc = c.map(function () { return [x + side * w * 0.34, y, z]; });
    grid(gb, [B, Bc], function () { return 0x6a7077; }, function () { return [side, 0, 0]; });
    for (k = 0; k < 10; k++) {   // 살 — 허브에서 두 갈래로 벌어진다
      var base = Math.floor(k / 2) / 5 * Math.PI * 2, sg = k % 2 ? 1 : -1, a0 = base + sg * 0.10, a1 = base + sg * 0.24, h0 = 0.040, h1 = 0.030, r0 = R * 0.16, r1 = R * 0.95, q0 = w * 0.74, q1 = w * 0.90;
      var pt = function (rr, an, off, dx) { return [x + side * dx, y + Math.cos(an) * rr - Math.sin(an) * off, z + Math.sin(an) * rr + Math.cos(an) * off]; };
      var A0 = pt(r0, a0, -h0 / 2, q0), A1 = pt(r0, a0, h0 / 2, q0), B0 = pt(r1, a1, -h1 / 2, q1), B1 = pt(r1, a1, h1 / 2, q1), up = [side, 0, 0];
      grid(gb, [[A0, A1], [B0, B1]], function () { return RIM; }, function () { return up; });
      [[A0, B0, -1], [A1, B1, 1]].forEach(function (s) { var d0 = [s[0][0] - side * 0.035, s[0][1], s[0][2]], d1 = [s[1][0] - side * 0.035, s[1][1], s[1][2]]; grid(gb, [[s[0], s[1]], [d0, d1]], function () { return 0x7d838a; }, function () { return [0, -Math.sin(a1) * s[2], Math.cos(a1) * s[2]]; }); });
    }
    gb.ellip(x + side * w * 0.72, y, z, 0.020, R * 0.22, R * 0.22, 10, 6, 0x9aa0a7, 0);
  }
  function wheels(gb, type) { var S = SPEC[type]; S.ax.forEach(function (az) { for (var s = -1; s <= 1; s += 2) wheel(gb, s * (S.w / 2 - 0.135), S.r, az, S.r, s); }); }
  // 밤에 켜지는 등·제동등이 앉을 자리(곡면 위 — traffic.js 가 쓴다)
  function lamps(type) {
    var M = model(type), S = M.S, n = M.P.length, y = (S.lamp[0] + S.lamp[1]) / 2, ty = (S.tail[0] + S.tail[1]) / 2, a = lerpP(M.P, 4), b = lerpP(M.P, n - 1 - 4), h = M.at(a, M.tOf(a, y), 0.03), t = M.at(b, M.tOf(b, ty), 0.03);
    return { head: h, tail: t };
  }
  // 뒷유리 위 가운데 제동등 자리(v0.10.222): [높이, 앞뒤, 기울기]
  function top(type) { var S = SPEC[type], m = mono(S.roof), z = S.back[0] - 0.045, y = m(z), g = (m(z + 0.03) - m(z - 0.03)) / 0.06; return [y + 0.02, z - 0.02, -(Math.PI / 2 - Math.atan(g)) ]; }
  // 💺 좌석(v0.10.214) — 풍선 같던 타원체를 어깨가 좁아지는 등받이 · 옆 볼스터 · 두 기둥 머리받침으로. x = 좌우 · z = 등받이 자리 · belt~tp = 보이는 높이
  function pillow(gb, rows, cx, cz, col) { var e = rows[rows.length - 1]; rows = [[rows[0][0], 0.0004, 0.0004, rows[0][3]]].concat(rows, [[e[0], 0.0004, 0.0004, e[3]]]);   // 위아래를 막는다 · rows: [높이, 반폭, 반두께, 앞뒤 밀림] — 모서리가 둥근 네모 단면을 쌓는다
    var G = rows.map(function (r) { var o = []; for (var i = 0; i <= 14; i++) { var a = i / 14 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); o.push([cx + r[1] * Math.sign(c) * Math.pow(Math.abs(c), 0.55), r[0], cz + (r[3] || 0) + r[2] * Math.sign(s) * Math.pow(Math.abs(s), 0.62)]); } return o; }), my = (rows[0][0] + rows[rows.length - 1][0]) / 2, hh = Math.max(0.03, rows[rows.length - 1][0] - my);
    grid(gb, G, typeof col === 'function' ? col : function () { return col; }, function (p) { return [(p[0] - cx) / rows[2][1], (p[1] - my) / hh * 0.4, (p[2] - cz) / 0.08]; });
  }
  function seat(gb, x, z, belt, tp, k) {
    var h = Math.max(0.20, tp - 0.15 - belt), y = belt, w = 0.235, C = k || 0x2b2f36;
    pillow(gb, [[y - 0.02, 0.20, 0.05, 0.03], [y, w, 0.075, 0.03], [y + h * 0.35, w, 0.078, 0.01], [y + h * 0.7, w * 0.94, 0.07, -0.02], [y + h * 0.9, w * 0.80, 0.058, -0.035], [y + h, w * 0.58, 0.035, -0.045], [y + h + 0.012, 0.02, 0.006, -0.045]], x, z, C);
    pillow(gb, [[y + 0.01, w * 0.60, 0.012, 0.088], [y + 0.03, w * 0.66, 0.018, 0.092], [y + h * 0.62, w * 0.62, 0.016, 0.055], [y + h * 0.8, w * 0.5, 0.006, 0.03]], x, z, 0x3a3f47);   // 앞 가운데 천
    for (var s = -1; s <= 1; s += 2) gb.tube([x + s * 0.055, y + h - 0.03, z - 0.045], [x + s * 0.055, y + h + 0.06, z - 0.045], 0.007, 0.007, 5, 0x9aa1ab);
    pillow(gb, [[y + h + 0.035, 0.05, 0.02, -0.04], [y + h + 0.045, 0.125, 0.044, -0.04], [y + h + 0.10, 0.130, 0.050, -0.038], [y + h + 0.145, 0.112, 0.040, -0.042], [y + h + 0.155, 0.03, 0.01, -0.042]], x, z, C);
    pillow(gb, [[belt - 0.03, 0.2, 0.2, 0.30], [belt - 0.01, 0.235, 0.26, 0.30], [belt + 0.05, 0.225, 0.25, 0.30], [belt + 0.075, 0.17, 0.2, 0.30], [belt + 0.08, 0.02, 0.02, 0.30]], x, z, C);   // 앉는 면
  }
  return { SPEC: SPEC, grid: grid, seat: seat, pillow: pillow, has: function (t) { return Object.prototype.hasOwnProperty.call(SPEC, t); }, body: body, wheels: wheels, lamps: lamps, top: top };
})();
