/* 🚗 실제처럼 근무(v0.10.196) — 차 흐름. 그림과 떼어 놓은 계산만 있다(THREE 를 쓰지 않는다 → tools/real-audit.js 가 node 에서 그대로 돌려 본다).
   왜 새로 짜나: 소유자 2026-12-26 「한 대 정도 부자연스러운 움직임 즉 역주행」 — 차가 **뒤로·옆으로** 갈 수 없는 구조로 만든다.
     · 차는 정해진 길(점열) 위의 거리 s 로만 움직이고, s 는 줄어들지 않는다 → 뒤로 갈 수 없다.
     · 앞바퀴와 뒷바퀴가 각각 길 위에 있다 → 차머리는 언제나 가는 쪽을 보고, 옆으로 미끄러지지 않는다.
     · 앞차와의 거리는 지능형 운전자 모형(IDM), 가속도는 한 번에 확 바뀌지 않는다. 굽은 길은 옆가속도 2m/s² 안으로 늦춘다.
   좌표: (x, z) = 교차로 중심에서 동쪽 x m · 남쪽 z m. 북 = 반포대교 쪽 · 서 = 이수교차로 쪽 · 동 = 삼호가든 쪽 · 남 = 서초역 쪽.
   사실(소유자 확인을 거친 js/inflow.js 와 같은 값): 접근로별 차로 자리, 라바콘 모양(아주 긴 직각삼각형), 우회전 차로는 열어 둔다.
   설계값: 신호 초 · 차 대수 · 빠르기 · 막힌 정도. */
TG.RealFlow = function (o) {
  o = o || {};
  var SITE = o.def || (o.site ? TG.RealSites[o.site] : null), HW = !!(SITE && SITE.hw);   // HW = 신호 없는 곧은 고속도로(js/real-hw-flow.js)
    // 다른 자리(js/real-sites.js): 길·신호·차 대수·라바콘을 자리마다 바꿔 끼운다
  var self = this, LW = 3.3, STOP = 28, STOPS = (SITE && SITE.stops) || {}, RUN = 182, W = {}, cars = [], ids = 0, seed = o.seed || 7, t = 0;
  var s2 = 20270101; function rnd2() { s2 = (s2 * 1103515245 + 12345) & 0x7fffffff; return s2 / 0x7fffffff; }   // 모습만 정하는 난수(v0.10.224) — 교통 흐름의 난수와 섞이지 않게 따로
  function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var q = Math.imul(seed ^ seed >>> 15, 1 | seed); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lane(k) { return LW / 2 + LW * k; }
  function ease(u) { return u * u * u * (u * (u * 6 - 15) + 10); }   // 시작과 끝에서 핸들 각이 0

  // ───────── 길: ['L',x,z] 곧게 · ['S',x,z] 차로 옮기기 · ['C',x,z,dx,dz] 굽어서 (dx,dz) 쪽으로 빠져나가기 ─────────
  function way(arm, turn, list, opt) {
    var P = [[list[0][0], list[0][1]]], i, k, n, a, b, d, q;
    for (i = 1; i < list.length; i++) {
      q = list[i]; a = P[P.length - 1]; b = [q[1], q[2]]; d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (q[0] === 'L') { n = Math.max(1, Math.round(d / 0.5)); for (k = 1; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      else if (q[0] === 'S') { n = Math.max(8, Math.round(d / 0.5)); var ns = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); for (k = 1; k <= n; k++) { var u = k / n, e = ease(u); P.push(ns ? [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * u] : [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * e]); } }
      else { var c = P[P.length - 2], hx = a[0] - c[0], hz = a[1] - c[1], hl = Math.hypot(hx, hz); hx /= hl; hz /= hl; var A1 = Math.abs((b[0] - a[0]) * hx + (b[1] - a[1]) * hz) * 0.64, A2 = Math.abs((b[0] - a[0]) * q[3] + (b[1] - a[1]) * q[4]) * 0.64; n = Math.round(d * 1.15 / 0.4);
        for (k = 1; k <= n; k++) { var v = k / n, w = 1 - v, b0 = w * w * w, b1 = 3 * w * w * v, b2 = 3 * w * v * v, b3 = v * v * v; P.push([b0 * a[0] + b1 * (a[0] + hx * A1) + b2 * (b[0] - q[3] * A2) + b3 * b[0], b0 * a[1] + b1 * (a[1] + hz * A1) + b2 * (b[1] - q[4] * A2) + b3 * b[1]]); } }
    }
    // 0.5m 간격으로 고르게 다시 놓는다 → 앞뒤 바퀴 자리를 바로 집는다
    var L = [0]; for (i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    var len = L[L.length - 1], N = Math.floor(len / 0.5), X = new Float32Array(N + 1), Z = new Float32Array(N + 1), j = 0;
    for (i = 0; i <= N; i++) { var s = i * 0.5; while (j < L.length - 2 && L[j + 1] < s) j++; var f = (s - L[j]) / ((L[j + 1] - L[j]) || 1); X[i] = P[j][0] + (P[j + 1][0] - P[j][0]) * f; Z[i] = P[j][1] + (P[j + 1][1] - P[j][1]) * f; }
    var w1 = { arm: arm, turn: turn, X: X, Z: Z, N: N, len: N * 0.5, v0: (opt && opt.v) || 13.2, ramp: !!(opt && opt.ramp), ind: (opt && opt.ind) || [], vm: new Float32Array(N + 1) };
    // 굽은 만큼 늦춘다
    for (i = 0; i <= N; i++) { var i0 = Math.max(0, i - 4), i1 = Math.min(N, i + 4), h0 = Math.atan2(X[Math.min(N, i0 + 1)] - X[i0], Z[Math.min(N, i0 + 1)] - Z[i0]), h1 = Math.atan2(X[i1] - X[Math.max(0, i1 - 1)], Z[i1] - Z[Math.max(0, i1 - 1)]), dh = Math.abs(wrap(h1 - h0)), cu = dh / Math.max(1, (i1 - i0) * 0.5); w1.vm[i] = Math.min(w1.v0, cu > 1e-4 ? Math.sqrt(2.0 / cu) : 99); }
    for (i = N - 1; i >= 0; i--) w1.vm[i] = Math.min(w1.vm[i], Math.sqrt(w1.vm[i + 1] * w1.vm[i + 1] + 2 * 1.5 * 0.5));
    // 정지선까지 거리
    w1.stop = null; for (i = 0; i <= N; i++) { var sp = STOPS[arm] || STOP, hit = arm === 'W' ? X[i] >= -sp : arm === 'E' ? X[i] <= sp : arm === 'N' ? Z[i] >= -sp : arm === 'S' ? Z[i] <= sp : false; if (hit && !w1.ramp) { w1.stop = i * 0.5; break; } }
    return w1;
  }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function at(w, s, out) { var q = clamp(s, 0, w.len - 0.001) * 2, i = q | 0, f = q - i; out.x = w.X[i] + (w.X[i + 1] - w.X[i]) * f; out.z = w.Z[i] + (w.Z[i + 1] - w.Z[i]) * f; var j = Math.min(w.N - 1, i), dx = w.X[j + 1] - w.X[j], dz = w.Z[j + 1] - w.Z[j], l = Math.hypot(dx, dz) || 1; out.fx = dx / l; out.fz = dz / l; return out; }
  function nearS(w, x, z) { if (w.line) return clamp((x - w.line[0]) * w.line[1], 0, w.len); var b = 0, bd = 1e9; for (var i = 0; i <= w.N; i++) { var d = (w.X[i] - x) * (w.X[i] - x) + (w.Z[i] - z) * (w.Z[i] - z); if (d < bd) { bd = d; b = i; } } return b * 0.5; }

  // ───────── 길 이름: 첫 글자 = 들어오는 쪽(W 이수교차로 · N 반포대교 · S 서초역 · E 삼호가든) ─────────
  if (SITE && SITE.only) { SITE.ways(W, way, lane, RUN, LW); for (var kw in W) W[kw].k = kw; } else (function () {
    var k, A = lane(4), B = lane(5);
    // 서쪽: 지상 2개 차로(A·B)로 와서 정지선 앞에서 좌회전 3 · 직진 2 · 우회전 1 로 벌어진다
    for (k = 0; k < 3; k++) W['Wl' + k] = way('W', 'l', [[-RUN, A], ['L', -104 - k * 2, A], ['S', -62 + k * 3, lane(k)], ['L', -22, lane(k)], ['C', lane(k), -20, 0, -1], ['L', lane(k), -RUN]], { ind: [[-RUN, 'L']], v: 12 });
    W.W3 = way('W', 's', [[-RUN, A], ['L', -104, A], ['S', -74, lane(3)], ['L', RUN, lane(3)]]);
    W.W4 = way('W', 's', [[-RUN, A], ['L', RUN, A]]);
    W.W3s = way('W', 's', [[-RUN, lane(3)], ['L', RUN, lane(3)]]);   // 라바콘 앞에서 안쪽으로 비켜 들어갈 때 쓰는 곧은 길
    W.W4b = way('W', 's', [[-RUN, B], ['L', -80, B], ['S', -52, A], ['L', RUN, A]]);
    W.W3b = way('W', 's', [[-RUN, B], ['L', -152, B], ['S', -120, A], ['L', -104, A], ['S', -74, lane(3)], ['L', RUN, lane(3)]]);
    W.Wr = way('W', 'r', [[-RUN, B], ['L', -33, B], ['C', -17.85, 35, 0, 1], ['L', -17.85, RUN]], { v: 11, ind: [[-80, 'R']] });
    for (k = 0; k < 2; k++) W['Nl' + k] = way('N', 'l', [[-4.65 - LW * k, -RUN], ['L', -4.65 - LW * k, -20], ['C', 23, lane(3 + k), 1, 0], ['L', RUN, lane(3 + k)]], { ind: [[-RUN, 'L']], v: 12 });
    for (k = 2; k < 5; k++) W['N' + k] = way('N', 's', [[-4.65 - LW * k, -RUN], ['L', -4.65 - LW * k, RUN]]);
    for (k = 0; k < 4; k++) W['S' + k] = way('S', 's', [[lane(k), RUN], ['L', lane(k), -RUN]]);
    W.Sr = way('S', 'r', [[lane(4), RUN], ['L', lane(4), 34], ['C', 33, lane(4), 1, 0], ['L', RUN, lane(4)]], { v: 11, ind: [[-RUN, 'R']] });
    for (k = 0; k < 2; k++) W['E' + k] = way('E', 's', [[RUN, -11.55 - LW * k], ['L', -RUN, -11.55 - LW * k]]);
    W.Er = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 18.15, -55, 0, -1], ['L', 18.15, -RUN]], { v: 11, ind: [[-RUN, 'R']] });
    // 사평지하차도: 교차로 밑으로 지나가는 차(75m 밖에서만 보인다)
    [2.0, 5.1].forEach(function (z, i) { W['Ue' + i] = way('U', 's', [[-RUN, z], ['L', RUN, z]], { ramp: true, v: 15 }); W['Uw' + i] = way('U', 's', [[RUN, -z], ['L', -RUN, -z]], { ramp: true, v: 15 }); });
    if (SITE && SITE.ways) SITE.ways(W, way, lane, RUN, LW);
    for (k in W) W[k].k = k;
  })();
  self.rampY = function (x) { var a = Math.abs(x); return a < 75 ? -5.5 : a > 195 ? 0 : -5.5 * (195 - a) / 120; };
  // 합쳐지는 길: 어느 거리부터 같은 차로인가 → 그 앞에서 번갈아 끼운다(지퍼)
  var JOIN = {};
  if (!HW) (function () {
    var K = Object.keys(W), a = {}, b = {};
    K.forEach(function (p) { JOIN[p] = {}; K.forEach(function (q) {
      if (p === q || W[p].ramp || W[q].ramp) return; var P = W[p], Q = W[q], far = false, i;
      for (i = 0; i <= P.N; i += 4) { at(P, i / 2, a); var s = nearS(Q, a.x, a.z); at(Q, s, b); var d = Math.hypot(a.x - b.x, a.z - b.z), dot = a.fx * b.fx + a.fz * b.fz; if (d > 2.6) far = true; else if (far && d < 0.7 && dot > 0.97) { JOIN[p][q] = [i / 2, s]; break; } else if (!far && d < 0.7) far = false; }
    }); });
  })();

  // ───────── 신호 ─────────  녹색 화살표(Left) = 직진+좌회전 · redLeft = 좌회전만. 보행 신호는 옆 방향 차가 없는 때만 켠다
  var CYC = SITE && SITE.cyc ? SITE.cyc : [[17, { W: 'greenLeft' }, 'S'], [3, { W: 'yellowLeft' }, 'S'], [6, { W: 'redLeft' }, 'S'], [3, { W: 'yellow' }, 'S'], [8, { E: 'green' }, 'S'], [3, { E: 'yellow' }, ''], [9, { N: 'greenLeft' }, ''], [3, { N: 'yellowLeft' }, ''], [29, { N: 'green', S: 'green' }, 'WE'], [3, { N: 'yellow', S: 'yellow' }, '']], CT = 0; CYC.forEach(function (c) { CT += c[0]; });
  self.cycle = CT;
  function sigAt(tt) { var q = ((tt % CT) + CT) % CT, i = 0; while (q >= CYC[i][0]) { q -= CYC[i][0]; i++; } var r = { N: 'red', E: 'red', S: 'red', W: 'red', walk: CYC[i][2], i: i, left: CYC[i][0] - q, el: q }, k; for (k in CYC[i][1]) r[k] = CYC[i][1][k]; if (CYC[i][2]) { var w = CYC[i][0] - q, j = (i + 1) % CYC.length; while (CYC[j][2] === CYC[i][2] && j !== i) { w += CYC[j][0]; j = (j + 1) % CYC.length; } r.walkLeft = w; } return r; }
  self.sig = sigAt(0); self.clock = o.clock || 0;
  self.redLeft = function (arm) { var q = sigAt(self.clock), T = 0; if (/green/.test(q[arm])) return 0; for (var d = 0; d < CT; d += 0.5) if (/^green/.test(sigAt(self.clock + d)[arm])) return d; return T; };

  // ───────── 차 ─────────
  var TY = { sedan: [4.65, 1.82, 2.88], hatch: [4.05, 1.74, 2.51], suv: [4.75, 1.92, 2.95], van: [5.10, 1.98, 3.16], taxi: [4.65, 1.82, 2.88], bus: [10.9, 2.49, 5.8], gbus: [10.9, 2.49, 5.8] };
  var MIX = ['sedan', 'suv', 'sedan', 'suv', 'hatch', 'sedan', 'taxi', 'van', 'suv', 'sedan', 'sedan', 'suv', 'hatch', 'taxi'];
  var O = {}, O2 = {}, CELL = [];
  function add(k, s, v, type) {
    var w = W[k]; type = type || (/^(S[12]|N[34])$/.test(k) && rnd() < 0.10 ? (rnd() < 0.6 ? 'bus' : 'gbus') : MIX[rnd() * MIX.length | 0]); var T = TY[type];
    var c = { id: ++ids, k: k, w: w, s: s, v: v, a: 0, type: type, len: T[0], wid: T[1], wb: T[2], hue: rnd(), T: 1.05 + rnd() * 0.45, vk: 0.93 + rnd() * 0.14, am: type === 'bus' || type === 'gbus' ? 1.1 : 1.6 + rnd() * 0.6, s0: 1.7 + rnd() * 0.9, lag: 0.35 + rnd() * 0.7, wait: 0, sh: false, d0: 0, dm: 0, dS: 0, dL: 1, side: 0, ind: 0, x: 0, z: 0, h: 0, fx: 0, fz: 1, steer: 0, spin: 0, pitch: 0, roll: 0, y: 0, stopT: 0, lastS: s, born: t, bl: 0, pv: 0, hzT: 0, lat0: (rnd2() - 0.5) * 0.26, yaw0: (rnd2() - 0.5) * 0.010 };
    place(c); c.h0 = c.h; cars.push(c); return c;
  }
  function off(c, s) { if (!c.sh) return 0; var u = (s - c.dS) / c.dL; if (u >= 1) return 0; if (u <= 0) return c.d0 + c.dm * (s - c.dS); var u3 = u * u * u; return c.d0 * (1 - ease(u)) + c.dm * c.dL * (u - 6 * u3 + 8 * u3 * u - 3 * u3 * u * u); }   // 차로를 옮기는 중이면 길에서 옆으로 떨어진 거리(오른쪽 +)
  function pt(c, s, out) { at(c.w, s, out); var d = off(c, s); if (d) { out.x += -out.fz * d; out.z += out.fx * d; } return out; }
  function rise(e, x) { var u = clamp((x - e.x0) / (e.x1 - e.x0), 0, 1); return e.h * u * u * (3 - 2 * u); }
  function place(c) {   // 앞바퀴·뒷바퀴를 각각 길 위에 놓고 그 둘을 잇는다
    var hb = c.wb / 2, x1, z1; pt(c, c.s + hb, O); x1 = O.x; z1 = O.z; if (c.s + hb > c.w.len) { var ex = c.s + hb - c.w.len; x1 += O.fx * ex; z1 += O.fz * ex; } var ffx = O.fx, ffz = O.fz; pt(c, c.s - hb, O2); var x0 = O2.x, z0 = O2.z; if (c.s - hb < 0) { x0 += O2.fx * (c.s - hb); z0 += O2.fz * (c.s - hb); }
    c.x = (x0 + x1) / 2; c.z = (z0 + z1) / 2; var dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1; c.fx = dx / l; c.fz = dz / l; c.h = Math.atan2(c.fx, c.fz);
    pt(c, c.s + hb + 0.6, O); pt(c, c.s + hb - 0.6, O2); var hh = Math.atan2(O.x - O2.x, O.z - O2.z); c.steer = clamp(wrap(hh - c.h) * 1.15, -0.6, 0.6);
    if (HW) { c.y = 0; c.hid = false; c.grade = 0; return; }
    if (c.w.ramp && SITE && SITE.deck) { c.y = SITE.deck; c.hid = false; c.grade = 0; return; }   // 고가 위를 지나는 차
    var en = SITE && SITE.entry; if (en && c.x > en.x0 - 4 && c.z > en.z0 && c.z < en.z1) { c.y = (rise(en, x0) + rise(en, x1)) / 2; c.hid = false; c.grade = 0; return; }   // 진출입로 경사
    c.y = c.w.ramp ? self.rampY(c.x) : 0; c.hid = c.w.ramp && Math.abs(c.x) < 80; c.grade = c.w.ramp && Math.abs(c.x) < 195 && Math.abs(c.x) > 75 ? 5.5 / 120 * (c.x > 0 ? 1 : -1) * c.fx : 0;
  }
  // 바꿔 탈 길로 옮긴다: 지금 있는 자리에서 L 미터에 걸쳐 부드럽게
  function shift(c, k, L) {   // 지금 앞바퀴 자리와 차머리 방향을 그대로 이어받아 새 길로 합친다 → 바꾸는 순간에도 튀지 않는다
    var w = W[k], hb = c.wb / 2, ax = c.x + c.fx * hb, az = c.z + c.fz * hb, s = nearSl(w, ax, az, nearS(w, ax, az)), q; for (q = 0; q < 3; q++) { at(w, s, O); s += (ax - O.x) * O.fx + (az - O.z) * O.fz; } at(w, s, O);
    c.w = w; c.k = k; c.s = s - hb; c.d0 = (ax - O.x) * -O.fz + (az - O.z) * O.fx; c.dm = clamp((c.fx * -O.fz + c.fz * O.fx) / Math.max(0.5, c.fx * O.fx + c.fz * O.fz), -0.5, 0.5); c.dS = s; c.dL = L; c.sh = Math.abs(c.d0) > 0.02 || Math.abs(c.dm) > 0.004; c.side = c.d0 > 0.8 ? -1 : c.d0 < -0.8 ? 1 : 0; c.want = null;
  }
  function roomAt(k, c, back, ahead) {   // 옮겨 갈 차로에 자리가 있나
    var w = W[k], s = nearS(w, c.x, c.z); for (var i = 0; i < cars.length; i++) { var q = cars[i]; if (q === c) continue; var dx = q.x - c.x, dz = q.z - c.z; if (dx * dx + dz * dz > 1600) continue; var sq = nearSl(w, q.x, q.z, s); at(w, sq, O); if (Math.hypot(q.x - O.x, q.z - O.z) > 1.9) continue; var g = sq - s; if (g >= 0 ? g < (q.len + c.len) / 2 + ahead : -g < (q.len + c.len) / 2 + back + Math.max(0, q.v - c.v) * 1.6) return false; } return true;
  }
  function nearSl(w, x, z, s0) { if (w.line) return nearS(w, x, z); var a = Math.max(0, (s0 - 45) * 2 | 0), b = Math.min(w.N, (s0 + 45) * 2 | 0), m = a, bd = 1e9; for (var i = a; i <= b; i += 2) { var d = (w.X[i] - x) * (w.X[i] - x) + (w.Z[i] - z) * (w.Z[i] - z); if (d < bd) { bd = d; m = i; } } return m / 2; }

  // 앞에 걸리는 것까지의 거리. 차·사람·라바콘을 모두 본다
  var G = { gap: 0, v: 0, who: null };
  function ahead(c) {
    var look = Math.min(HW ? 120 : 60, 9 + c.v * (HW ? 4.4 : 3.4)), front = c.s + c.len / 2, hw = c.wid / 2, best = look, bv = 99, who = null, cand = [], i, q, dx, dz;
    for (i = 0; i < cars.length; i++) {
      q = cars[i]; if (q === c || q.w.ramp !== c.w.ramp) continue; dx = q.x - c.x; dz = q.z - c.z; var R = look + 9; if (dx * dx + dz * dz > R * R) continue;
      var al = dx * c.fx + dz * c.fz, dot = q.fx * c.fx + q.fz * c.fz; if (al < -q.len / 2 - 1) continue;
      if (q.w === c.w && (HW || (!q.sh && !c.sh))) { if (q.s > c.s) { var g = q.s - c.s - (q.len + c.len) / 2; if (g < best) { best = g; bv = q.v; who = q; } } continue; }
      if (dot > 0.5) { var mf = c.len / 2, of = al + q.len / 2 * dot; if (of < mf - 0.05 || (Math.abs(of - mf) <= 0.05 && c.id < q.id)) continue; }   // 같은 쪽으로 가는 차는 앞머리가 앞선 쪽이 먼저
      cand.push(q);
    }
    if (cand.length && !c.sh) {   // 앞길이 곧으면 옆으로 떨어진 거리만 보면 된다(폰에서 셈을 줄인다)
      at(c.w, front + best, O); if (O.fx * c.fx + O.fz * c.fz > 0.9998) { var c2 = []; for (i = 0; i < cand.length; i++) { q = cand[i]; dx = q.x - c.x; dz = q.z - c.z; var dt2 = q.fx * c.fx + q.fz * c.fz, ad = Math.abs(dt2), sn2 = Math.sqrt(Math.max(0, 1 - ad * ad)), lt = Math.abs(-dx * c.fz + dz * c.fx), ext = q.wid / 2 * ad + q.len / 2 * sn2 + hw + 0.22; if (lt > ext) continue; if (ad > 0.985) { var g4 = dx * c.fx + dz * c.fz - (q.len + c.len) / 2; if (g4 < best) { best = Math.max(0.05, g4); bv = Math.max(0, q.v * dt2); who = q; } } else c2.push(q); } cand = c2; }
    }
    var ob = c.w.ramp ? [] : self.obstacles, on = 0, OB = []; for (i = 0; i < ob.length; i++) { q = ob[i]; dx = q.x - c.x; dz = q.z - c.z; if (dx * dx + dz * dz < (look + 4) * (look + 4) && dx * c.fx + dz * c.fz > 0) { OB.push(q); on++; } }
    if (cand.length || on) for (var s = 0.3; s < best; s += s < 14 ? 0.7 : 1.4) {
      pt(c, front + s, O); var hit = null, hv = 0;
      for (i = 0; i < cand.length; i++) { q = cand[i]; dx = O.x - q.x; dz = O.z - q.z; var a1 = dx * q.fx + dz * q.fz, l1 = Math.abs(-dx * q.fz + dz * q.fx), cs = Math.abs(O.fx * q.fx + O.fz * q.fz), sn = Math.sqrt(Math.max(0, 1 - cs * cs)); var ex = sn > 0.35 ? 0.75 : 0.1; if (Math.abs(a1) < q.len / 2 + hw * sn + ex && l1 < q.wid / 2 + hw * cs + 0.12 + ex) { hit = q; hv = Math.max(0, q.v * (q.fx * O.fx + q.fz * O.fz)); break; } }
      if (!hit) for (i = 0; i < on; i++) { q = OB[i]; dx = q.x - O.x; dz = q.z - O.z; var a2 = dx * O.fx + dz * O.fz, l2 = Math.abs(-dx * O.fz + dz * O.fx); if (Math.abs(a2) < 0.8 && l2 < hw + q.r + (q.person ? 0.45 : q.x < -71 && !HW ? -0.16 : 0.12)) { hit = q; hv = q.v || 0; break; } }
      if (hit) { if (s < best) { best = Math.max(0.05, s - 0.4 - (hit.person ? 1.2 : 0)); bv = hv; who = hit; } break; }
    }
    // 지퍼: 곧 같은 차로가 될 차 가운데 나보다 먼저 닿는 차를 앞차로 여긴다
    var J = JOIN[c.k]; if (J) for (i = 0; i < cars.length; i++) { q = cars[i]; if (q === c) continue; var j = J[q.k]; if (!j) continue; var Dm = j[0] - c.s, Do = j[1] - q.s; if (Dm < -2 || Dm > 42 || Do < -q.len || Do > 42) continue; if (Do > Dm || (Do === Dm && q.id > c.id)) continue; if (q.w.stop && q.s + q.len / 2 < q.w.stop && j[1] > q.w.stop && !isOpen(q)) continue; if (c.w.stop && c.s < c.w.stop && q.s < (q.w.stop || 0) && j[0] > c.w.stop && !isOpen(c)) continue; var gj = Dm - Do - (q.len + c.len) / 2; if (gj < best) { best = Math.max(0.3, gj); bv = q.v; who = q; } }
    // 끼어들려는 차에게 한 번은 비켜 준다
    if (!HW) for (i = 0; i < cars.length; i++) { q = cars[i]; if ((q.want !== c.k && !(q.want === 'W3s' && (c.k === 'W3' || c.k === 'W3b'))) || q === c || c.gave === q.id) continue; dx = q.x - c.x; dz = q.z - c.z; var al3 = dx * c.fx + dz * c.fz; if (al3 > 2.2 && al3 < 16 && Math.abs(-dx * c.fz + dz * c.fx) < 5) { if (c.gaveN && c.gaveN !== q.id) continue; if (c.gaveN !== q.id) { c.gaveN = q.id; c.gaveT = t; } if (t - c.gaveT > 7) { c.gave = q.id; continue; } var g3 = al3 - (q.len + c.len) / 2; if (g3 < best) { best = Math.max(0.4, g3); bv = q.v; who = q; } break; } }
    G.gap = best; G.v = bv; G.who = who; G.look = look; return G;
  }
  function isOpen(c) { var l = self.sig[c.w.arm]; return c.w.turn === 'r' ? true : c.w.turn === 'l' ? /Left/.test(l) && l[0] !== 'y' : /^green/.test(l); }
  self.hold = null;       // 'W' = 이수교차로 쪽 직진을 손으로 멈춰 세움(경찰관 수신호가 신호기보다 먼저)
  self.closed = 0;        // 놓은 라바콘 수(사선) → 2개부터 뒤차가 바깥 직진차로를 피한다
  self.jam = SITE && SITE.jam !== undefined ? SITE.jam : 0.78;           // 동쪽(삼호가든 쪽)으로 나가는 길이 막힌 정도
  self.obstacles = [];
  self.walkers = [];      // 횡단보도 위의 사람 {x,z,r,person}
  function exitCap(c) { if (HW) return 99;   // 교차로를 나가 동쪽으로 갈 때: 앞 신호에 걸려 밀렸다 풀렸다 한다
    if (c.x < 46 || c.fx < 0.7 || c.w.ramp || (self.closed && SITE && SITE.entry && c.z < -150)) return 99; var q = (self.clock + 6) % 36; return q < 36 * self.jam ? (c.x > 58 ? 0.12 : 1.0) : 6.5;
  }
  function think(c, dt) {
    var g = ahead(c), w = c.w, v0 = Math.min(w.v0 * c.vk, w.vm[clamp((c.s + c.v * 0.4) * 2 | 0, 0, w.N)]), gap = g.gap, lv = g.v, who = g.who, st = w.stop; if (c.sh && !HW) v0 = Math.min(v0, 9);
    v0 = Math.min(v0, exitCap(c)); if (SITE && SITE.cap) v0 = Math.min(v0, SITE.cap(c, self)); c.atLine = false;
    if (st !== null && c.s + c.len / 2 < st + 0.4) {
      var l = self.sig[w.arm], d = st - 0.9 - c.s - c.len / 2, open = isOpen(c), yel = l[0] === 'y' && (w.turn !== 'l' || /Left/.test(l));
      if (!open && yel && w.turn !== 'r' && c.v * c.v / (2 * Math.max(0.3, d)) > 2.9) open = true;                                       // 황색: 급정지해야 설 수 있으면 지나간다
      if (open && w.turn !== 'r' && (SITE && SITE.held ? self.hold && SITE.held(c) : self.hold === w.arm && w.turn === 's') && c.v * c.v / (2 * Math.max(0.3, d)) < 5) { open = false; c.held = true; } else c.held = false;
      if (w.turn === 'r') {                                                                                                             // 우회전: 앞 신호가 빨간불이면 정지선에 한 번 선 뒤, 건너는 사람이 없을 때
        if (!/^green/.test(l) && !c.rtDone) { open = false; if (d < 1.4 && c.v < 0.15) { c.stopT += dt; if (c.stopT > 0.9) c.rtDone = true; } } else open = true;
        if (open && self.walkers.length && crossBusy(w)) open = false;
      }
      if (open && w.turn !== 'r' && d < 14 && (c.v < 2 || c.v * c.v / (2 * Math.max(0.3, d)) < 3) && boxFoe(c)) open = false;
      if (!open) { if (d < gap) { gap = Math.max(0.02, d); lv = 0; who = 'line'; } c.atLine = d < 1.5; }
    }
    if (w.turn === 'r' && st !== null && c.s > st - 1 && self.walkers.length) { var dd = yieldTo(c); if (dd < gap) { gap = dd; lv = 0; who = 'ped'; } }
    c.gapNow = gap; c.whoNow = who;
    var ss = c.s0 + Math.max(0, c.v * c.T + c.v * (c.v - Math.min(lv, 40)) / (2 * Math.sqrt(c.am * 2.2))), acc;
    if (who === 'line' || who === 'ped') ss = 0.25 + Math.max(0, c.v * 0.75 + c.v * c.v / (2 * Math.sqrt(c.am * 2.2)));                       // 정지선에는 바짝(0.9m 앞) 선다
    acc = c.am * (1 - Math.pow(c.v / Math.max(0.3, v0), 4) - Math.pow(ss / Math.max(0.25, gap), 2));
    if (HW && gap > 2.5) { var dv = Math.max(0, c.v - lv); if (dv * dv / (2 * Math.max(1, gap - 2.5)) < 1.6) acc = Math.max(acc, -2.0); }   // 끼어든 차와 빠르기가 비슷하면 급히 밟지 않는다
    if (c.v > v0 + 0.5) acc = Math.max(acc, -2.6 - (c.v - v0) * 0.2); acc = clamp(acc, -7.5, c.am);
    if (c.v < 0.05) { if (acc > 0.15 && gap > ss + 0.5) c.wait += dt; else c.wait = 0; if (c.wait < c.lag) acc = Math.min(acc, 0); }              // 앞차가 가고 나서 한 박자 뒤에 출발
    var up = acc > c.a ? 3.2 : (acc < -4 ? 40 : 9); c.a += clamp(acc - c.a, -up * dt * (gap < 2 ? 4 : 1), up * dt);
  }
  // 교차로 안에서 내 길을 가로지르는 차가 아직 안 빠졌으면 들어가지 않는다
  function boxFoe(c) { for (var i = 0; i < cars.length; i++) { var q = cars[i]; if (q === c || q.w.ramp || q.w.arm === c.w.arm || q.w.turn === 'r') continue; if (Math.abs(q.x) > 30 || Math.abs(q.z) > 30 || q.s + q.len / 2 < q.w.stop + 0.3 || (Math.abs(q.x) > 21 && q.s > q.w.stop + 25) || (Math.abs(q.z) > 21 && q.s > q.w.stop + 25)) continue; if (q.w.turn === 's' && q.fx * c.fx + q.fz * c.fz < -0.7) continue; if (q.fx * c.fx + q.fz * c.fz > 0.8 && q.v > 2) continue; if (cuts(c, q)) return true; } return false; }
  function cuts(c, q) {   // q 가 앞으로 지나갈 자리와 내가 지나갈 자리가 교차로 안에서 겹치나
    var A = [], s, i; for (s = 1; s < 66; s += 2) { pt(c, c.s + c.len / 2 + s, O); if (Math.abs(O.x) < 23 && Math.abs(O.z) < 23) A.push(O.x, O.z); }
    for (s = -q.len / 2; s < 36; s += 2) { pt(q, q.s + s, O2); if (Math.abs(O2.x) > 21 || Math.abs(O2.z) > 21) { if (s > q.len / 2) break; continue; } for (i = 0; i < A.length; i += 2) { var dx = A[i] - O2.x, dz = A[i + 1] - O2.z; if (dx * dx + dz * dz < 7.5) return true; } } return false;
  }
  function crossBusy(w) { for (var i = 0; i < self.walkers.length; i++) { var p = self.walkers[i]; if (w.arm === 'W' && ((p.x > -27 && p.x < -21 && p.z > 9 && p.z < 21) || (p.z > 21 && p.z < 28 && p.x < -8 && p.x > -21))) return true; if (w.arm === 'S' && ((p.z > 21 && p.z < 27 && p.x > 8 && p.x < 18) || (p.x > 21 && p.x < 28 && p.z > 8 && p.z < 18))) return true; if (w.arm === 'E' && ((p.x > 21 && p.x < 27 && p.z < -9 && p.z > -22) || (p.z < -21 && p.z > -28 && p.x > 9 && p.x < 22))) return true; } return false; }
  function yieldTo(c) { var best = 99; for (var i = 0; i < self.walkers.length; i++) { var p = self.walkers[i], dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 700) continue; for (var s = 0.6; s < 22; s += 0.8) { pt(c, c.s + c.len / 2 + s, O); var ex = p.x + p.vx * 1.6 - O.x, ez = p.z + p.vz * 1.6 - O.z, e0x = p.x - O.x, e0z = p.z - O.z; if (ex * ex + ez * ez < 6.2 || e0x * e0x + e0z * e0z < 5.3) { best = Math.min(best, Math.max(0.1, s - 2.2)); break; } } } return best; }
  // 라바콘이 놓이면 뒤차들이 길을 바꾼다
  var API = { shift: shift, roomAt: roomAt, swap: function (c, k) { c.w = W[k]; c.k = k; } };   // swap = 앞부분이 똑같은 길로 이름만 바꾼다
  function reroute(c) {
    if (SITE) { SITE.reroute(c, self, API); return; }
    var cone = c.whoNow && c.whoNow.r === 0.2 && c.gapNow < 9; if (self.closed < 1 || (c.sh && !(cone && c.v < 0.05))) return; if (c.k === 'W3s' && cone && c.v < 0.05) { shift(c, 'W3s', 8.5); return; } if (self.closed < 2) return;
    if (c.k === 'W4') {
      if (c.x < -110) { shift(c, 'W3', 6); return; }
      if (c.x < -74 || (cone && c.x < -36)) { c.want = 'W3s'; if (c.x > -92 && roomAt('W3s', c, 0.8, 0.6)) shift(c, 'W3s', cone ? 9 + c.v : 16); }
    } else if (c.k === 'W4b') { if (c.x < -156) shift(c, 'W3b', 6); else if (c.x < -82) shift(c, 'Wr', 6); else if (cone && c.x < -44) { if (c.z > 16 && roomAt('Wr', c, 0.8, 0.6)) shift(c, 'Wr', 9); else if (c.z <= 16 && roomAt('W3s', c, 0.8, 0.6)) shift(c, 'W3s', 10); else c.want = c.z > 16 ? 'Wr' : 'W3s'; } }
  }

  // ───────── 차 내보내기 ─────────
  var FEED = { Wl0: 19, Wl1: 19, Wl2: 26, W3: 4.4, W4: 4.8, W4b: 7.0, Wr: 13, Nl0: 26, Nl1: 26, N2: 6.4, N3: 6.4, N4: 8, S0: 7, S1: 6.4, S2: 6.4, S3: 8, Sr: 13, E0: 8, E1: 8, Er: 12, Ue0: 5, Ue1: 6, Uw0: 5, Uw1: 6 }, ft = {}, MAX = o.max || 92;
  if (SITE) { if (SITE.only) for (var fk in FEED) delete FEED[fk]; for (var fk2 in SITE.feed) FEED[fk2] = SITE.feed[fk2]; }
  self.feed = FEED; self.max = function (n) { MAX = n; };
  function feed(dt) {
    var k, nW = 0; for (k in FEED) {
      if (ft[k] === undefined) ft[k] = FEED[k] * rnd(); ft[k] -= dt; if (ft[k] > 0) continue; var kk = k;
      if (SITE) kk = SITE.next(k, self.closed); else if (self.closed >= 2) { if (k === 'W4') kk = 'W3'; if (k === 'W4b') kk = 'W3b'; }
      if (cars.length >= MAX + (SITE && SITE.first && SITE.first.test(k) ? 8 : 0)) { ft[k] = 1; continue; }
      if (SITE && SITE.quota && SITE.quota[W[kk].arm]) { var qn = 0; for (var qi = 0; qi < cars.length; qi++) if (cars[qi].w.arm === W[kk].arm && cars[qi].s < (cars[qi].w.stop || 1e9)) qn++; if (qn >= SITE.quota[W[kk].arm]) { ft[k] = 1; continue; } }   // 한쪽 줄이 차 자리를 다 차지하지 않게
      at(W[kk], 0, O2); var ok = true, v = HW ? W[kk].v0 * 0.97 : Math.min(10, W[kk].v0 * 0.8), sp = W[kk].ramp ? 0 : 0;
      for (var i = 0; i < cars.length; i++) { var q = cars[i]; if (q.w.ramp !== W[kk].ramp) continue; var dx = q.x - O2.x, dz = q.z - O2.z, al = dx * O2.fx + dz * O2.fz, la = Math.abs(-dx * O2.fz + dz * O2.fx); if ((la < 2.4 || (HW && q.k === kk)) && al > -9 && al < (HW ? 60 : 30)) { if (al < (HW ? 30 : 13)) ok = false; v = Math.min(v, Math.sqrt(q.v * q.v + 2 * 2 * Math.max(0, al - 11))); } }
      if (!ok) { ft[k] = 0.6; continue; } ft[k] = FEED[k] * (0.6 + 0.8 * rnd()); add(kk, sp, v);
    }
  }
  self.stat = { by: {}, box: 0, out: { N: 0, E: 0, S: 0, W: 0 }, tail: 0 };
  var odd = 0;
  self.step = function (dt) {
    t += dt; self.clock += dt; self.sig = sigAt(self.clock); feed(dt); var i, c, box = 0, tail = 0;
    if (HW) SITE.tick(self, dt); if (self.closed || HW) for (i = 0; i < cars.length; i++) reroute(cars[i]);
    odd ^= 1; for (i = 0; i < cars.length; i++) if (((cars[i].id & 1) ^ odd) || cars[i].born === t) think(cars[i], dt * 2);   // 한 걸음에 절반씩 생각한다(폰)
    for (i = cars.length - 1; i >= 0; i--) {
      c = cars[i]; var v1 = Math.max(0, c.v + c.a * dt), ds = (c.v + v1) / 2 * dt; if (v1 < 0.02 && c.a <= 0) { v1 = 0; ds = Math.min(ds, 0.004); c.a = Math.max(c.a, -0.4); } c.v = v1; if (c.v === 0 && c.whoNow && c.gapNow < 0.4) ds = 0; c.s += ds;
      if (c.sh && c.s - c.dS - c.dL > c.wb) { c.sh = false; c.side = 0; }
      if (c.w.stop !== null && !c.past && c.s > c.w.stop + 6) c.past = true;
      if (c.past && !c.cnt && c.s > c.w.stop + 52) { c.cnt = true; self.stat.out[c.w.arm]++; self.stat.by[c.k] = (self.stat.by[c.k] || 0) + 1; }
      if (c.s >= c.w.len - 1) { cars.splice(i, 1); continue; }
      place(c); 
      c.spin += ds; var big = c.len > 8 ? 0.5 : 1; c.pv += ((clamp(-c.a * 0.0066, -0.022, 0.032) * big - c.pitch) * 72 - c.pv * 5.2) * dt; c.pitch += c.pv * dt;   // 설 때 앞이 숙었다가 한 번 되튄다(v0.10.224)
      var dh = wrap(c.h - c.h0) / dt; c.h0 = c.h; c.roll += (clamp(-dh * c.v * 0.0075, -0.03, 0.03) - c.roll) * Math.min(1, dt * 4);
      c.brake = (c.v < 0.05 && c.wait > Math.max(0.04, c.lag - 0.45)) || (c.v < 0.9 && c.a > 0.10) ? 0 : c.v < 0.3 ? 1 : c.a < -0.55 ? 1 : c.brake && c.a < -0.2 ? 1 : 0;   // 출발하기 한 박자 앞서 발을 뗀다 → 빨간 등이 앞에서부터 차례로 꺼진다
      c.bl += ((c.brake ? (c.v < 0.3 ? 0.80 : clamp(0.72 - c.a * 0.07, 0.72, 1)) : 0) - c.bl) * Math.min(1, dt * (c.brake ? 22 : 14));
      if (c.v > 6 && c.a < -2.1 && c.whoNow && c.whoNow.len && (c.whoNow.v || 0) < 2.5 && c.hue < (HW ? 0.85 : 0.35)) c.hzT = t + 3.4;   // 밀린 줄 끝에 닿을 때 비상등을 잠깐 켜는 차
      c.lat = c.lat0 * (self.closed ? 0.25 : 1); c.yaw = c.v < 3 ? c.yaw0 : 0;
      var ind = 0; if (c.sh && c.side) ind = c.side; else if (c.want) ind = -1; else for (var q = 0; q < c.w.ind.length; q++) { var I = c.w.ind[q], far = c.w.stop - c.s; if (far < 60 && far > -24 && (c.x > I[0] || I[0] <= -RUN)) ind = I[1] === 'L' ? -1 : 1; } if (!ind && c.hzT > t) ind = 2; c.ind = ind;
      if (!c.w.ramp && Math.abs(c.x) < 19.5 && Math.abs(c.z) < 19.5) { box++; if (c.v < 1.2 && (SITE ? SITE.tail(c) : c.w.arm === 'W' && c.w.turn === 's')) tail++; }
    }
    self.stat.box = box; self.stat.tail = tail;
  };
  // 처음 보이는 모습: 이미 밀려 있는 길
  self.warm = function (sec) { for (var q = 0; q < sec; q += 1 / 15) self.step(1 / 15); };
  // 미리 돌려 둔 퇴근길(tools/real-warm.js)에서 시작한다: [길, 차종, 자리, 속도, 색]
  self.load = function (L, clk) { cars.length = 0; self.clock = clk; self.sig = sigAt(clk); L.forEach(function (q) { var c = add(q[0], q[2], q[3], q[1]); c.hue = q[4]; if (c.w.stop !== null) { c.past = c.s > c.w.stop + 6; c.cnt = c.s > c.w.stop + 52; } }); };
  self.cars = cars; self.ways = W; self.at = at; self.nearS = nearS; self.STOP = STOP; self.time = function () { return t; }; self.add = add; self.remove = function (c) { var i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); };
  // i 번째 라바콘을 놓아도 되나: 그 자리와, 뒤에 갇힐 자리에 차가 없어야 한다('car' = 자리에 차 · 'trap' = 막는 차로에 남은 차가 있음)
  self.canPlace = function (i) {
    var q = self.CONES[i], k, c; for (k = 0; k < cars.length; k++) { c = cars[k]; if (c.w.ramp) continue; var dx = q.x - c.x, dz = q.z - c.z; if (Math.abs(dx * c.fx + dz * c.fz) < c.len / 2 + 0.5 + c.v * 1.2 && Math.abs(-dx * c.fz + dz * c.fx) < c.wid / 2 + 0.35) return 'car'; }
    if (SITE) { for (k = 0; k < cars.length; k++) if (!cars[k].w.ramp && SITE.trap && SITE.trap(i, q, cars[k], self)) return 'trap'; return ''; }
    if (q.g !== 'side') for (k = 0; k < cars.length; k++) { c = cars[k]; if (c.w.ramp || c.fx < 0.5) continue; var x1 = c.x + c.len / 2; if (x1 > -76 && c.x - c.len / 2 < q.x && c.z + c.wid / 2 > 13.3 && c.z - c.wid / 2 < 15.9 && (q.g !== 'diag' || i > 2)) return 'trap'; } return '';
  };
  // 라바콘 17개: 사선 10 · 사선 끝과 정지선 사이 1(경찰관 왼쪽 차선 위) · 정지선 앞 가로 3 · 우회전 차로 쪽 3 (소유자 2026-12-26 확정 모양)
  self.CONES = SITE ? SITE.cones() : (function () { var L = [], i; for (i = 0; i < 10; i++) L.push({ x: -72 + 32.8 * i / 9, z: 15.95 - 2.6 * i / 9, g: 'diag' }); L.push({ x: -34.4, z: 13.35, g: 'gap' }); [13.75, 14.85, 15.95].forEach(function (z) { L.push({ x: -29.9, z: z, g: 'front' }); }); [-61, -50.5, -40].forEach(function (x) { L.push({ x: x, z: 15.98, g: 'side' }); }); return L; })();
};
