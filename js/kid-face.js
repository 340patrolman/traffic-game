/* 👦 아이 얼굴 ─ 우리가 직접 만든 얼굴(소유자 2026-12-26 「자연스럽고 귀여워야하는데 보편적인 귀여운 얼굴이여야함」).
   옛 얼굴에서 고친 것: 울퉁불퉁한 볼·턱 → 매끈한 한 덩어리, 비뚤고 뾰족한 머리선 → 양쪽이 고른 앞머리, 작고 멀리 떨어진 눈·늘 벌어진 빨간 입 → 얼굴 아래쪽의 큰 눈과 작은 웃음,
   바뀌지 않던 표정 → 웃음·활짝·놀람·말하기·깜빡임. 그림은 캔버스로 그 자리에서 그린다(외부 그림 0).
   TG.KidFace.dress(뼈·살 메시를 가진 사람, {girl, tot, style}) → m.kf.set('smile'|'big'|'oh'|'talk'|'worry'), m.kf.tick(t) */
TG.KidFace = (function () {
  'use strict';
  var T3 = THREE, F = 0.36, NF = { key: 'kidN', fe: 'totalEmissiveRadiance += diffuseColor.rgb * rNight * 0.36;' },   // 밤에도 얼굴이 보이게
      K = { style: 1 }, TEX = {}, GEO = {}, SKIN = 0xffcdaf, HAIR = [0.086, 0.044, 0.026];
  function ss(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
  function ga(x, m, s) { x = (x - m) / s; return Math.exp(-x * x); }
  // 머리 겉면: 방향(단위 벡터) → 자리(m, 머리 가운데 기준). 볼이 도톰하고 턱이 작은 아이 얼굴
  function skull(x, y, z, o) {
    var ax = Math.abs(x), w = 0.154 * (1 + 0.050 * ga(y, -0.42, 0.30) - 0.050 * ss(-0.62, -1.0, y)), X = x * w, Y = y * (y > 0 ? 0.172 : 0.160), Z = z * (z > 0 ? 0.146 : 0.166);
    if (z > 0) { var f = ss(0, 0.45, z); Z += f * (0.0085 * ga(ax, 0.50, 0.26) * ga(y, -0.40, 0.26) + 0.0100 * ga(x, 0, 0.086) * ga(y, -0.325, 0.084) + 0.0050 * ga(x, 0, 0.20) * ga(y, -0.90, 0.16) - 0.0040 * ga(ax, 0.40, 0.17) * ga(y, -0.08, 0.17)); }
    if (o) { var l = Math.sqrt(x * x + y * y + z * z) || 1; X += x / l * o; Y += y / l * o; Z += z / l * o; } return [X, Y, Z];
  }
  function headGeo() {
    if (GEO.head) return GEO.head; var nu = 72, nv = 54, P = [], U = [], I = [], i, j;
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) { var a = i / nu * 6.28318530718, b = j / nv * Math.PI, s = Math.sin(b), d = [s * Math.sin(a), Math.cos(b), s * Math.cos(a)], p = skull(d[0], d[1], d[2]); P.push(p[0], p[1], p[2]); if (d[2] > -0.08) U.push(0.5 + p[0] / F, 0.5 + p[1] / F); else U.push(0.02, 0.02); }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var k = j * (nu + 1) + i; if (j) I.push(k, k + nu + 1, k + 1); if (j < nv - 1) I.push(k + 1, k + nu + 1, k + nu + 2); }
    return (GEO.head = done(P, U, I, nu));
  }
  function done(P, U, I, nu, C) { var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); if (C) g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); if (nu) { var N = g.attributes.normal, n = N.count / (nu + 1), v = new T3.Vector3(); for (var j = 0; j < n; j++) { var a = j * (nu + 1), b = a + nu; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } } return g; }
  // 머리카락: 정수리에서 머리선까지 덮는 겉면. 갈래(가닥)마다 살짝 불룩하고 끝이 둥글게 말린다
  function hairGeo(kind) {
    if (GEO['h' + kind]) return GEO['h' + kind]; var bob = kind === 'bob', girl = kind === 'g' || kind === 'tg' || bob, tot = kind[0] === 't', nu = 168, nv = 34, P = [], I = [], C = [], i, j, crown = [0, 0.92, -0.38];
    function wrap(a) { while (a > Math.PI) a -= 6.28318530718; while (a < -Math.PI) a += 6.28318530718; return a; }
    // 앞머리 갈래: [가운데 각도, 반너비, 길이, 끝이 쏠린 쪽(-1~1)]. 각도 0 = 정면, + = 아이 왼쪽
    var B = girl ? [[-0.92, 0.26, 0.17, -0.3], [-0.58, 0.25, 0.165, -0.2], [-0.20, 0.26, 0.180, -0.1], [0.20, 0.26, 0.180, 0.1], [0.58, 0.25, 0.165, 0.2], [0.92, 0.26, 0.17, 0.3]] : [[-0.94, 0.27, 0.17, -0.45], [-0.55, 0.30, 0.215, -0.50], [-0.08, 0.33, 0.235, -0.55], [0.36, 0.24, 0.130, 0.55], [0.72, 0.30, 0.190, 0.50]];
    function lock(k, a) { var q = (a - B[k][0]) / B[k][1], pk = B[k][3], t; if (q <= -1 || q >= 1) return 0; t = q < pk ? (q + 1) / (pk + 1) : (1 - q) / (1 - pk); return Math.pow(Math.sin(t * 1.5708), girl ? 0.60 : 0.85); }
    function line(a) {   // 이 방향의 머리선 높이(단위 구의 y). 앞은 눈썹 위, 관자놀이는 귀 앞까지, 귀 위로 둥글게, 뒤는 목덜미까지
      var A = Math.abs(a), t = 0, k, y, s1; for (k = 0; k < B.length; k++) t = Math.max(t, B[k][2] * lock(k, a)); y = (girl ? 0.400 : 0.418) - t;
      if (bob) { s1 = ss(1.00, 1.24, A); return y * (1 - s1) - s1 * (0.74 + 0.05 * Math.cos(a * 11) + 0.10 * ss(1.6, 2.6, A)); } var temple = girl ? -0.34 : -0.10, over = 0.03, back = girl ? -0.40 : -0.62; s1 = ss(1.00, 1.24, A); y = y * (1 - s1) + s1 * temple; s1 = ss(1.26, 1.58, A); y = y * (1 - s1) + s1 * over; s1 = ss(1.64, 2.16, A); return y * (1 - s1) + s1 * back;
    }
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      var a = wrap(i / nu * 6.28318530718), u = j / nv, yl = line(a), r = Math.sqrt(Math.max(0, 1 - yl * yl)), e = [r * Math.sin(a), yl, r * Math.cos(a)], c0 = crown, dt = Math.max(-1, Math.min(1, (c0[0] * e[0] + c0[1] * e[1] + c0[2] * e[2]) / Math.hypot(c0[0], c0[1], c0[2]))), om = Math.acos(dt), so = Math.sin(om), l0 = Math.hypot(c0[0], c0[1], c0[2]), w0 = Math.sin((1 - u) * om) / so / l0, w1 = Math.sin(u * om) / so, d = [c0[0] * w0 + e[0] * w1, c0[1] * w0 + e[1] * w1, c0[2] * w0 + e[2] * w1];
      var A2 = Math.abs(a), lk = Math.cos(a * 9 + 0.6 * Math.sin(a * 2)), th = (tot ? 0.008 : 0.013) + (tot ? 0.003 : 0.011) * ss(0, 0.5, u) * ga(d[1], 0.70, 0.55), k, bq = 0, fr = 1 - ss(0.98, 1.20, A2);
      for (k = 0; k < B.length; k++) bq = Math.max(bq, lock(k, a)); th += (fr * (0.0062 * bq - 0.0036) + (1 - fr) * 0.0016 * lk) * ss(0.38, 0.92, u) + (A2 > 1.9 ? 0.004 * ss(1.9, 2.3, A2) * ss(0.4, 0.8, u) : 0);
      if (bob) th += 0.016 * ss(0.95, 1.4, A2) * ss(0.45, 0.95, u); var tip = u > 0.88 ? 1 - Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.88) / 0.12, 2))) : 0; th = th * (1 - tip * 0.90) + 0.0010;
      var p = skull(d[0], d[1], d[2], th); P.push(p[0], p[1], p[2]);
      var sh = 0.92 + 0.62 * ga(u, 0.47 + 0.025 * lk, 0.085) * (0.62 + 0.38 * lk) * (0.35 + 0.65 * fr) - 0.16 * ss(0.80, 1, u) + 0.07 * lk + fr * 0.10 * (bq - 0.6) * ss(0.5, 1, u); C.push(HAIR[0] * sh, HAIR[1] * sh, HAIR[2] * sh);
    }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { k = j * (nu + 1) + i; if (j) I.push(k, k + nu + 1, k + 1); I.push(k + 1, k + nu + 1, k + nu + 2); }
    return (GEO['h' + kind] = done(P, null, I, nu, C));
  }
  // 양 갈래 머리 한 쪽(물방울꼴, 끝이 살짝 안으로)
  function tailGeo() {
    if (GEO.tail) return GEO.tail; var nu = 26, nv = 22, P = [], I = [], C = [], i, j; for (j = 0; j <= nv; j++) { var t = j / nv, r = 0.050 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.80)), 0.55) * (1 - 0.18 * t) * (0.55 + 0.45 * ss(0, 0.35, t)) + 0.001, cx = 0.050 * Math.sin(t * 1.9) + 0.006 * t, cy = 0.026 * Math.sin(Math.min(1, t * 3) * 1.57) - 0.160 * t; for (i = 0; i <= nu; i++) { var a = i / nu * 6.28318530718, q = r * (1 + 0.055 * Math.cos(a * 5)); P.push(cx + q * Math.cos(a), cy, q * 0.92 * Math.sin(a)); var sh = 0.88 + 0.36 * ga(t, 0.34, 0.12) + 0.07 * Math.cos(a * 5) - 0.18 * t; C.push(HAIR[0] * sh, HAIR[1] * sh, HAIR[2] * sh); } }
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var k = j * (nu + 1) + i; I.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } return (GEO.tail = done(P, null, I, nu, C));
  }

  // ───────── 얼굴 그림 ─────────
  function draw(style, girl, tot, ex, lid) {   // tot: 1 = 영아, 2 = 어른(눈이 작고 조금 위)
    var N = 1024, c = document.createElement('canvas'); c.width = c.height = N; var g = c.getContext('2d'), M = N / F, X = function (x) { return N / 2 + x * M; }, Y = function (y) { return N / 2 - y * M; }, s, i;
    g.fillStyle = '#ffcdaf'; g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round';
    function rad(x, y, r, col, a, sy) { g.save(); g.translate(X(x), Y(y)); g.scale(1, sy || 1); var q = g.createRadialGradient(0, 0, 0, 0, 0, r * M); q.addColorStop(0, 'rgba(' + col + ',' + a + ')'); q.addColorStop(0.55, 'rgba(' + col + ',' + a * 0.55 + ')'); q.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = q; g.fillRect(-r * M, -r * M, 2 * r * M, 2 * r * M); g.restore(); }
    function ell(x, y, a, b, f, rot) { g.fillStyle = f; g.beginPath(); g.ellipse(X(x), Y(y), a * M, b * M, rot || 0, 0, 7); g.fill(); }
    function cur(P, w, col) { g.strokeStyle = col; g.lineWidth = w * M; g.beginPath(); g.moveTo(X(P[0]), Y(P[1])); if (P.length === 6) g.quadraticCurveTo(X(P[2]), Y(P[3]), X(P[4]), Y(P[5])); else g.bezierCurveTo(X(P[2]), Y(P[3]), X(P[4]), Y(P[5]), X(P[6]), Y(P[7])); g.stroke(); }
    var man = tot === 2, ey = man ? -0.012 : tot ? -0.030 : -0.024, ek = man ? 0.80 : 1, exx = [0, 0.0585, 0.0575, 0.0560][style] * (man ? 0.94 : 1), my = man ? -0.094 : tot ? -0.090 : -0.091, up = ex === 'oh' ? 0.010 : ex === 'worry' ? 0.003 : 0, happy = ex === 'big', LINE = '#4a2a1e';
    for (s = -1; s <= 1; s += 2) rad(s * 0.094, ey - 0.043, 0.036, '255,104,96', man ? 0.26 : style === 3 ? 0.36 : 0.52, 0.74);   // 볼
    rad(0, -0.056, 0.016, '246,140,116', 0.20, 0.8); ell(0.0008, -0.0515, 0.0042, 0.0026, 'rgba(255,255,255,.55)');   // 코끝
    for (s = -1; s <= 1; s += 2) {
      var x = s * exx, by = ey + (style === 2 ? 0.046 : 0.054) * (man ? 0.88 : 1) + up, bw = (style === 2 ? 0.0065 : 0.0060) * (man && !girl ? 1.35 : 1); // 눈썹
      if (ex === 'worry') cur([x - s * 0.016, by + 0.007, x + s * 0.002, by + 0.006, x + s * 0.018, by - 0.003], bw, '#6b4230'); else cur([x - s * 0.017, by - 0.001, x + s * 0.002, by + 0.010, x + s * 0.019, by - 0.002], bw, '#6b4230');
      if (happy || lid) { var h = happy ? 0.024 : -0.012, w = style === 2 ? 0.018 : 0.0235, y0 = ey + (happy ? -0.007 : -0.004); cur([x - w, y0, x, y0 + h, x + w, y0], 0.0066, LINE); if (girl && style !== 2) { cur([x + s * w, y0, x + s * (w + 0.004), y0 + 0.001, x + s * (w + 0.007), y0 + 0.006], 0.0042, LINE); } continue; }
      var big = (ex === 'oh' ? 1.10 : 1) * ek;
      if (style === 1) {   // 반짝이는 큰 눈
        var a = 0.0232 * big, b = 0.0290 * big; ell(x, ey, a, b, '#fffaf5'); g.save(); g.beginPath(); g.ellipse(X(x), Y(ey), a * M, b * M, 0, 0, 7); g.clip(); var q = g.createLinearGradient(0, Y(ey + b), 0, Y(ey - b)); q.addColorStop(0, '#2a140c'); q.addColorStop(0.50, '#5a3019'); q.addColorStop(1, '#b8743c'); var ia = (ex === 'oh' ? 0.0172 : 0.0200) * ek; ell(x - s * 0.0010, ey - 0.0005, ia, ia * 1.27, q); ell(x - s * 0.0010, ey + 0.0010, ia * 0.52, ia * 0.68, '#1c0d08'); rad(x - s * 0.001, ey - 0.0145 * ek, 0.013 * ek, '255,196,120', 0.55, 0.7); g.fillStyle = 'rgba(60,30,24,.28)'; g.beginPath(); g.ellipse(X(x), Y(ey + b * 1.02), a * 1.1 * M, b * 0.42 * M, 0, 0, 7); g.fill(); g.restore();
        ell(x + 0.0070 * ek, ey + 0.0108 * ek, 0.0062 * ek, 0.0072 * ek, '#fff'); ell(x - 0.0070 * ek, ey - 0.0105 * ek, 0.0030, 0.0034, 'rgba(255,255,255,.9)');
        cur([x - a * 1.05, ey + b * 0.42, x - a * 0.62, ey + b * 1.24, x + a * 0.62, ey + b * 1.24, x + a * 1.05, ey + b * 0.42], 0.0062, LINE); if (girl) { cur([x + s * a * 1.02, ey + b * 0.46, x + s * a * 1.22, ey + b * 0.52, x + s * a * 1.40, ey + b * 0.80], 0.0044, LINE); cur([x + s * a * 0.86, ey + b * 0.76, x + s * a * 1.02, ey + b * 0.88, x + s * a * 1.12, ey + b * 1.14], 0.0038, LINE); } cur([x - a * 0.5, ey - b * 1.04, x, ey - b * 1.12, x + a * 0.5, ey - b * 1.04], 0.0018, 'rgba(150,90,66,.5)');
      } else if (style === 2) {   // 그림책 콩알 눈
        ell(x, ey, 0.0140 * big, 0.0185 * big, '#2b1712'); ell(x + 0.0046, ey + 0.0070, 0.0046, 0.0054, '#fff'); ell(x - 0.0046, ey - 0.0074, 0.0022, 0.0024, 'rgba(255,255,255,.75)'); if (girl) { cur([x + s * 0.0110, ey + 0.0110, x + s * 0.0160, ey + 0.0128, x + s * 0.0195, ey + 0.0175], 0.0040, '#2b1712'); }
      } else {   // 자연스러운 눈매
        var w3 = 0.0245, h3 = 0.0175 * (ex === 'oh' ? 1.30 : 1); g.save(); g.beginPath(); g.moveTo(X(x - w3), Y(ey - 0.001)); g.bezierCurveTo(X(x - w3 * 0.55), Y(ey + h3 * 1.36), X(x + w3 * 0.55), Y(ey + h3 * 1.36), X(x + w3), Y(ey - 0.001)); g.bezierCurveTo(X(x + w3 * 0.55), Y(ey - h3 * 1.10), X(x - w3 * 0.55), Y(ey - h3 * 1.10), X(x - w3), Y(ey - 0.001)); g.closePath(); g.fillStyle = '#fffaf6'; g.fill(); g.clip(); var q3 = g.createLinearGradient(0, Y(ey + 0.017), 0, Y(ey - 0.017)); q3.addColorStop(0, '#2c160d'); q3.addColorStop(1, '#8a5330'); ell(x, ey + 0.0008, 0.0160, 0.0168, q3); ell(x, ey + 0.0012, 0.0080, 0.0084, '#180b07'); g.fillStyle = 'rgba(70,36,28,.26)'; g.beginPath(); g.ellipse(X(x), Y(ey + h3), w3 * M, h3 * 0.42 * M, 0, 0, 7); g.fill(); g.restore(); ell(x + 0.0054, ey + 0.0066, 0.0044, 0.0050, '#fff'); ell(x - 0.0050, ey - 0.0064, 0.0020, 0.0022, 'rgba(255,255,255,.8)');
        cur([x - w3 * 1.02, ey - 0.001, x - w3 * 0.56, ey + h3 * 1.40, x + w3 * 0.56, ey + h3 * 1.40, x + w3 * 1.02, ey - 0.001], 0.0050, LINE); cur([x - w3 * 0.8, ey + h3 * 1.02, x, ey + h3 * 1.86, x + w3 * 0.8, ey + h3 * 1.02], 0.0018, 'rgba(160,96,70,.55)'); if (girl) cur([x + s * w3, ey + 0.0005, x + s * (w3 + 0.004), ey + 0.002, x + s * (w3 + 0.008), ey + 0.007], 0.0040, LINE);
      }
    }
    // 입
    if (ex === 'big' || ex === 'talk') { var mw = ex === 'big' ? 0.0255 : 0.0135, mh = ex === 'big' ? 0.0260 : 0.0140, m0 = my + (ex === 'big' ? 0.007 : 0.004); g.beginPath(); g.moveTo(X(-mw), Y(m0)); g.quadraticCurveTo(X(0), Y(m0 - 0.0035), X(mw), Y(m0)); g.bezierCurveTo(X(mw * 0.98), Y(m0 - mh * 1.15), X(-mw * 0.98), Y(m0 - mh * 1.15), X(-mw), Y(m0)); g.closePath(); g.fillStyle = '#a63d3c'; g.fill(); g.save(); g.clip(); ell(0, m0 - mh * 0.92, mw * 0.66, mh * 0.42, '#f08a86'); if (ex === 'big') ell(0, m0 + 0.0005, mw * 0.80, 0.0052, '#fffdf8'); g.restore(); g.strokeStyle = 'rgba(122,48,40,.75)'; g.lineWidth = 0.0024 * M; g.stroke(); }
    else if (ex === 'oh') { ell(0, my - 0.001, 0.0088, 0.0112, '#a63d3c'); ell(0, my - 0.0065, 0.0056, 0.0044, '#f08a86'); }
    else if (ex === 'worry') cur([-0.012, my - 0.004, 0, my + 0.004, 0.012, my - 0.004], 0.0044, '#b05a4c');
    else { var sw = style === 2 ? 0.0165 : 0.0185, sd = style === 3 ? 0.0090 : 0.0115; cur([-sw, my + 0.003, 0, my - sd, sw, my + 0.003], 0.0044, '#b0504a'); if (style !== 2) { rad(-sw - 0.002, my + 0.003, 0.006, '225,120,100', 0.35); rad(sw + 0.002, my + 0.003, 0.006, '225,120,100', 0.35); } rad(0, my - 0.0165, 0.012, '235,130,110', 0.22, 0.5); }
    return c;
  }
  function tex(L, style, girl, tot, ex, lid) { var k = [style, girl ? 1 : 0, +tot || 0, ex, lid ? 1 : 0].join(); if (TEX[k]) return TEX[k]; var t = L && L.tex ? L.tex(draw(style, girl, tot, ex, lid)) : new T3.CanvasTexture(draw(style, girl, tot, ex, lid)); if (!L) t.encoding = T3.sRGBEncoding; t.anisotropy = 4; return (TEX[k] = t); }

  // ───────── 사람에게 입히기 ─────────
  var IDX = {};
  function strip(o, parts) {   // 옛 머리·머리카락 조각만 빼고 나머지 몸은 그대로 쓴다. 살빛은 새 얼굴과 맞춘다
    var g = o.geometry, k = g.uuid, r = IDX[k]; if (!r) { var hide = [], sk = [], j, last = 0; parts.forEach(function (p) { last = Math.max(last, p[1] + p[2]); }); hide.push([last, 1e9]); parts.forEach(function (p) { if (p[0] === 'head' || p[0] === 'hair' || p[0] === 'tie') hide.push([p[1], p[1] + p[2]]); if (p[0] === 'neck' || p[0] === 'arms' || p[0] === 'legs' || p[0] === 'hands') sk.push(p); }); var A = g.index.array, I = [], In = function (v) { for (j = 0; j < hide.length; j++) if (v >= hide[j][0] && v < hide[j][1]) return true; return false; }; for (var i = 0; i < A.length; i += 3) if (!In(A[i])) I.push(A[i], A[i + 1], A[i + 2]); r = new T3.BufferGeometry(); for (var n in g.attributes) r.setAttribute(n, n === 'color' ? g.attributes[n].clone() : g.attributes[n]); r.setIndex(I); var C = r.attributes.color, c = new T3.Color(SKIN).convertSRGBToLinear(); sk.forEach(function (p) { for (var v = p[1]; v < p[1] + p[2]; v++) C.setXYZ(v, c.r, c.g, c.b); }); IDX[k] = r; } o.geometry = r;
  }
  K.dress = function (m, o) {
    o = o || {}; var L = o.L, D = o.data, st = o.style || K.style, girl = !!o.girl, tot = o.grown ? 2 : o.tot ? 1 : 0, c = (D.headBox[1][1] - D.headBox[0][1]) / 0.395, B = m.B.Head, G = new T3.Group(), bone = D.bones.filter(function (b) { return b[0] === 'Head'; })[0][2], mat = function (p) { return L ? L.mat(p, NF) : new T3.MeshLambertMaterial({ color: p.vertexColors ? new T3.Color(1.9, 1.9, 1.9) : p.color, map: p.map || null, vertexColors: !!p.vertexColors, emissive: p.vertexColors ? 0x000000 : 0x1c120d }); };
    m.g.traverse(function (q) { if (q.isSkinnedMesh) strip(q, D.parts); }); (m.face || []).forEach(function (f) { if (f.parent) f.parent.remove(f); }); m.face = []; B.scale.set(1, 1, 1);
    var fm = mat({ color: 0xffffff, map: tex(L, st, girl, tot, 'smile', 0), roughness: 0.62 }), hm = mat({ color: 0xffffff, vertexColors: true, roughness: 0.58, envMapIntensity: 0.7 }), sk = mat({ color: new T3.Color(SKIN).convertSRGBToLinear(), roughness: 0.62 }), hd = new T3.Mesh(headGeo(), fm), hr = new T3.Mesh(hairGeo(o.hair || (tot === 1 ? 't' : '') + (girl ? 'g' : 'b')), hm);
    G.add(hd, hr); [-1, 1].forEach(function (s) { var e = new T3.Mesh(GEO.ear || (GEO.ear = new T3.SphereGeometry(1, 18, 14)), sk); e.scale.set(0.014, 0.032, 0.024); e.position.set(s * 0.160, -0.030, -0.006); e.rotation.set(0, s * 0.35, s * -0.12); G.add(e); var ei = new T3.Mesh(GEO.ear, K._in || (K._in = mat({ color: new T3.Color(0xf4b49a).convertSRGBToLinear(), roughness: 0.7 }))); ei.scale.set(0.0068, 0.019, 0.013); ei.position.set(s * 0.1695, -0.030, 0.001); ei.rotation.copy(e.rotation); G.add(ei);
      if (girl && !tot && !o.hair) { var t = new T3.Mesh(tailGeo(), hm); t.position.set(s * 0.170, 0.040, -0.052); t.scale.set(s, 1, 1); G.add(t); var b = new T3.Mesh(GEO.ear, K._tie || (K._tie = mat({ color: new T3.Color(0xff6f8d).convertSRGBToLinear(), roughness: 0.5 }))); b.scale.set(0.016, 0.021, 0.021); b.position.set(s * 0.176, 0.052, -0.052); G.add(b); } });
    G.traverse(function (q) { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; } }); G.scale.setScalar(c * (o.size || 1)); if (o.grown) { G.scale.x *= 0.92; G.scale.y *= 1.05; } G.position.set(0, D.headBox[0][1] - bone[1] + 0.160 * c * (o.size || 1) + 0.004, 0.012 * c); B.add(G);
    var cur = 'smile', shut = 0, nb = 1.5 + Math.random() * 3, me = { group: G, head: hd, style: st, girl: girl, tot: tot };
    me.set = function (e) { cur = e || 'smile'; }; me.tick = function (t) { if (t > nb) { shut = t + 0.13; nb = t + 2.2 + Math.random() * 3.4; } if (nb - t > 8) nb = t + 2; var l = t < shut && cur !== 'big' && cur !== 'oh' ? 1 : 0, e = cur === 'talk' && Math.sin(t * 13) < -0.1 ? 'smile' : cur, x = tex(L, st, girl, tot, e, l); if (fm.map !== x) { fm.map = x; if (fm.uniforms) fm.needsUpdate = true; } }; m.kf = me; return me;
  };
  // 게임 속 교통안전 교실 아이(js/humans.js attach 가 부른다): 눈 깜빡임·말하기·웃음은 원래 몸짓 코드가 주는 값을 그대로 읽는다
  K.auto = true;
  K.rig = function (R, D, name, face) {
    var m = { g: R.group, B: R.glb.bones, face: [face.eyeL, face.eyeR, face.mouth].filter(Boolean) }, me = K.dress(m, { data: D, girl: /f$/.test(name), tot: /^tot/.test(name) }), e1 = { scale: { y: 1 } }, e2 = { scale: { y: 1 } }, mo = { scale: new T3.Vector3(1, 1, 1), position: new T3.Vector3() };
    R.parts.eyes = [e1, e2]; R.parts.mouth = mo; if (R.parts.head) R.parts.head.userData.my = 0.0001; var fm = me.head.material, girl = me.girl, tot = me.tot; R.kidFace = me;
    me.head.onBeforeRender = function () { var ex = R.kidOh ? 'oh' : R.smile > 0.5 ? 'big' : mo.scale.y > 1.8 ? 'talk' : 'smile', x = tex(null, K.style, girl, tot, ex, e1.scale.y < 0.5 && ex !== 'big' ? 1 : 0); if (fm.map !== x) fm.map = x; };
    return me;
  };
  K.draw = draw; return K;
})();
