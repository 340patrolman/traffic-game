/* 🛞 운전 연습(v0.10.222) — 차 움직임 계산. 그림과 떼어 놓았다(THREE 없음 → tools/drill-audit.js 가 node 에서 그대로 돌린다).
   앞뒤 바퀴가 옆으로 버티는 힘에 한계가 있는 차(자전거 모형) + 두 차가 맞닿아 미는 힘(충격량).
   피트에서 앞차가 도는 것은 짜 놓은 움직임이 아니라 이 계산에서 나온다: 뒷바퀴가 버티는 힘을 넘으면 차가 돈다.
   무게·바퀴 힘은 게임 설계값(특정 차의 실측 제원이 아니다).
   방향: h → 앞 = (sin h, cos h) · h 가 커지면 왼쪽으로 돈다 · steer + = 왼쪽. */
TG.DrillPhys = (function () {
  var X = Math, G = 9.81;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > X.PI) a -= 2 * X.PI; while (a < -X.PI) a += 2 * X.PI; return a; }
  // o = { len, wid, m 무게, a 무게중심→앞축, b →뒤축, mu 바닥과의 마찰 }
  function make(o) {
    var c = Object.assign({ len: 4.65, wid: 1.85, m: 1550, a: 1.35, b: 1.5, mu: 0.92, x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, steer: 0, ax: 0, lock: false }, o || {});
    c.I = c.I || c.m * (c.len * c.len + c.wid * c.wid) / 12 * 1.02; c.Ff = c.mu * c.m * G * c.b / (c.a + c.b); c.Fr = c.mu * c.m * G * c.a / (c.a + c.b); return c;
  }
  function set(c, x, z, h, v) { c.x = x; c.z = z; c.h = h; c.vx = X.sin(h) * v; c.vz = X.cos(h) * v; c.w = 0; c.steer = 0; c.ax = 0; c.lock = false; return c; }
  function fwd(c) { return c.vx * X.sin(c.h) + c.vz * X.cos(c.h); }
  function lat(c) { return c.vx * X.cos(c.h) - c.vz * X.sin(c.h); }   // 왼쪽 +
  function tyre(F, al) { return -F * X.sin(1.45 * X.atan(9.5 * al)); }
  // ax = 밟거나 세우는 빠르기 변화(m/s²). lock 이면 네 바퀴가 잠겨 미끄러진다
  function step(c, dt) {
    var s = X.sin(c.h), k = X.cos(c.h), u = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s, fx, fl, tq;
    if (c.lock) {   // 미끄러지는 방향의 반대로 끄는 힘
      var mf = c.Ff * 0.86, mr = c.Fr * 0.86, lf = l + c.a * c.w, lr = l - c.b * c.w, nf = X.max(0.35, X.hypot(u, lf)), nr = X.max(0.35, X.hypot(u, lr)); fx = -mf * u / nf - mr * u / nr; var f1 = -mf * lf / nf, f2 = -mr * lr / nr; fl = f1 + f2; tq = f1 * c.a - f2 * c.b;
    } else {
      var U = X.max(2.2, X.abs(u)), sg = u < 0 ? -1 : 1, af = X.atan2(l + c.a * c.w, U) - c.steer * sg, ar = X.atan2(l - c.b * c.w, U), ax = c.ax; fx = c.m * ax;
      var q = X.sqrt(X.max(0.12, 1 - X.pow(X.min(0.97, X.abs(ax) / (c.mu * G)), 2))), F1 = tyre(c.Ff * q, af), F2 = tyre(c.Fr * q, ar), lo = cl(X.hypot(u, l) / 1.2, 0, 1); F1 *= lo; F2 *= lo;
      fx -= F1 * X.sin(c.steer) * sg; fl = F1 * X.cos(c.steer) + F2; tq = F1 * X.cos(c.steer) * c.a - F2 * c.b;
      if (X.abs(u) < 1.5) { fl -= l * c.m * 4; tq -= c.w * c.I * 4; if (u > 0.3 || c.ax > 0) tq += 0; }
    }
    c.vx += (fx * s + fl * k) / c.m * dt; c.vz += (fx * k - fl * s) / c.m * dt; c.w += tq / c.I * dt;
    c.x += c.vx * dt; c.z += c.vz * dt; c.h += c.w * dt;
    if (!c.lock && c.ax <= 0 && u > 0 && fwd(c) < 0.03) { c.vx *= 0.2; c.vz *= 0.2; c.w *= 0.2; }
    if (c.lock && X.hypot(c.vx, c.vz) < 0.12 && X.abs(c.w) < 0.1) { c.vx = c.vz = c.w = 0; }
  }
  // 자리에서 본 앞뒤(f)·왼쪽(l)
  function local(c, x, z) { var dx = x - c.x, dz = z - c.z, s = X.sin(c.h), k = X.cos(c.h); return [dx * s + dz * k, dx * k - dz * s]; }
  function world(c, f, l) { var s = X.sin(c.h), k = X.cos(c.h); return [c.x + s * f + k * l, c.z + k * f - s * l]; }
  function corners(c, e) { var L = c.len / 2 + (e || 0), W = c.wid / 2 + (e || 0), r = X.min(0.34, W * 0.4); return [[L - r, W], [L, W - r], [L, -W + r], [L - r, -W], [-L + r * 0.7, -W], [-L, -W + r], [-L, W - r], [-L + r * 0.7, W]].map(function (p) { return world(c, p[0], p[1]); }); }   // 모서리를 깎은 여덟 점
  function sat(A, B) {   // 겹친 깊이와 미는 쪽. 떨어져 있으면 d < 0 (가장 벌어진 축의 사이)
    var best = { d: 1e9 }, sep = -1e9, S = [A, B], s, e; for (s = 0; s < 2; s++) for (e = 0; e < S[s].length; e++) { var Q = S[s], a = Q[e], b = Q[(e + 1) % Q.length], nx = -(b[1] - a[1]), nz = b[0] - a[0], n = X.hypot(nx, nz) || 1, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, i, d; nx /= n; nz /= n;
      for (i = 0; i < A.length; i++) { d = A[i][0] * nx + A[i][1] * nz; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (i = 0; i < B.length; i++) { d = B[i][0] * nx + B[i][1] * nz; if (d < b0) b0 = d; if (d > b1) b1 = d; }
      var o1 = a1 - b0, o2 = b1 - a0, o = X.min(o1, o2); if (-o > sep) sep = -o; if (o < best.d) { best.d = o; best.nx = o1 < o2 ? nx : -nx; best.nz = o1 < o2 ? nz : -nz; } }
    if (sep > 0) return { d: -sep }; return best;   // n: A 에서 B 쪽
  }
  function inside(P, x, z) { var i, sg = 0; for (i = 0; i < P.length; i++) { var a = P[i], b = P[(i + 1) % P.length], q = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (X.abs(q) < 1e-9) continue; if (!sg) sg = q > 0 ? 1 : -1; else if ((q > 0 ? 1 : -1) !== sg) return false; } return true; }
  // 두 차가 맞닿았으면 서로 밀어낸다. 돌려주는 것: null 또는 { x, z 닿은 자리, v 부딪히는 빠르기, j 충격량 }
  function touch(A, B, dt, gr) {
    if (X.hypot(A.x - B.x, A.z - B.z) > (A.len + B.len) / 2 + 1) return null; var P = corners(A), Q = corners(B), s = sat(P, Q); if (s.d <= 0) return null;
    var px = 0, pz = 0, n = 0; P.forEach(function (p) { if (inside(Q, p[0], p[1])) { px += p[0]; pz += p[1]; n++; } }); Q.forEach(function (p) { if (inside(P, p[0], p[1])) { px += p[0]; pz += p[1]; n++; } }); if (!n) { px = (A.x + B.x) / 2; pz = (A.z + B.z) / 2; } else { px /= n; pz /= n; }
    function arm(c) { return [px - c.x, pz - c.z]; } var ra = arm(A), rb = arm(B);
    // 도는 쪽: h + = 왼쪽 → 점의 빠르기 = v + w × r (x: +w·rz, z: −w·rx)
    function pv(c, r) { return [c.vx + c.w * r[1], c.vz - c.w * r[0]]; } function tq(r, nx, nz) { return nx * r[1] - nz * r[0]; }
    var va = pv(A, ra), vb = pv(B, rb), rx = vb[0] - va[0], rz = vb[1] - va[1], vn = rx * s.nx + rz * s.nz, ta = tq(ra, s.nx, s.nz), tb = tq(rb, s.nx, s.nz), K = 1 / A.m + 1 / B.m + ta * ta / A.I + tb * tb / B.I, bias = X.min(1.2, X.max(0, s.d - 0.01) * 9), J = X.max(0, (bias - vn) / K);
    function push(c, r, jx, jz, sg) { c.vx += sg * jx / c.m; c.vz += sg * jz / c.m; c.w += sg * tq(r, jx, jz) / c.I; }
    push(A, ra, s.nx * J, s.nz * J, -1); push(B, rb, s.nx * J, s.nz * J, 1);
    var tx = -s.nz, tz = s.nx, vt = rx * tx + rz * tz, t1 = tq(ra, tx, tz), t2 = tq(rb, tx, tz), Kt = 1 / A.m + 1 / B.m + t1 * t1 / A.I + t2 * t2 / B.I, Jt = cl(-vt / Kt, -(gr || 0.22) * J, (gr || 0.22) * J); push(A, ra, tx * Jt, tz * Jt, -1); push(B, rb, tx * Jt, tz * Jt, 1);
    return { x: px, z: pz, v: X.max(0, -vn), j: J, d: s.d, nx: s.nx, nz: s.nz };
  }
  function gap(A, B) { var s = sat(corners(A), corners(B)); return s.d > 0 ? -s.d : X.max(0, -s.d); }
  return { make: make, set: set, step: step, touch: touch, gap: gap, fwd: fwd, lat: lat, local: local, world: world, corners: corners, sat: sat, wrap: wrap, cl: cl };
})();
