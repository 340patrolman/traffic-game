/* 👮 어른 얼굴 ─ 한국 사람 얼굴을 코드로 빚는다(소유자 2027-01-01 「얼굴도 … 그중에 제일 나은느낌을 골라서 한국에 맞게」). 실존 인물·다른 게임 인물을 본뜨지 않았다. 외부 모델·사진·자료 0.
   ① 모양: 머리뼈·턱·목·눈두덩·코를 부드럽게 합친 겉면(field)에 눈과 입이 갈라진 그물을 씌운다 → 눈꺼풀 두께·콧구멍·입술 골이 진짜 모양이다. 단위 mm, 눈높이 y = 0.
   ② 살결: 캔버스로 그린 살빛(붉은 자리·수염 자리·눈썹 한 올씩) + 땀구멍 높낮이 + 살 속으로 번지는 빛(셈만, 추가 그리기 없음).
   ③ 머리카락: 두피 위 흐름을 따라 속판 한 겹과 가닥 다발. 모자를 쓰면 띠 아래만 만든다(옆머리 · 낮은 쪽머리).
   ④ 표정 넷(눈 감기·웃음·말하기·진지함)은 모양 섞기. 가까이 1만 4천 · 중간 4천 삼각형 아래, 12m 밖은 옛 머리.
   쓰는 법: TG.FaceKR.dress(사람, {preset: 'M1'}) → 사람.kf.set('smile'|'talk'|'serious'|'neutral'), 사람.kf.look(옆, 위). 블렌더로 내보내기는 tools/face-export.js */
TG.FaceKR = (function () {
  'use strict';
  var T3 = THREE, K = {}, PI = Math.PI;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function ga(x, m, s) { x = (x - m) / s; return x * x > 12 ? 0 : Math.exp(-x * x); }
  function smin(a, b, k) { var h = k - Math.abs(a - b); return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - h * h / (4 * k); }
  function smax(a, b, k) { return -smin(-a, -b, k); }
  function curve(P) {   // 마디 [[x, y]…] → 매끈한 곡선(단조 3차)
    var n = P.length, m = [], i; for (i = 0; i < n; i++) { var a = i ? (P[i][1] - P[i - 1][1]) / (P[i][0] - P[i - 1][0]) : null, b = i < n - 1 ? (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]) : null; m.push(a === null ? b : b === null ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b)); }
    return function (x) { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; var i = 0; while (x > P[i + 1][0]) i++; var h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t; return P[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + P[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
  }

  // ───────── 얼굴 값(mm). 눈높이 y = 0 · 턱끝 y = -118 · 정수리 y = 118 · 앞 = +z · 머리 가운데 축 x = 0 ─────────
  var MALE = { fem: 0, w: 1, jaw: 0, gonY: 0, chin: 0, chinW: 0, chinZ: 0, cheek: 1, fat: 0, brow: 1, sock: 1, eyeX: 31, eyeW: 32.2, eyeH: 10.3, tilt: 1.6, lid: 0.55, crease: 3.4, sal: 0.25, nw: 1, nb: 0, nl: -0.8, nt: -1.6, mw: 25, ut: 1, lt: 1, neck: 0.98, age: 30, low: 0.93 },
      FEMALE = { fem: 1, w: 0.95, jaw: -4.5, gonY: 3, chin: -3, chinW: -3, chinZ: 0.4, cheek: 0.72, fat: 0.5, brow: 0.25, sock: 0.72, eyeX: 30.6, eyeW: 32.2, eyeH: 11.9, tilt: 2.0, lid: 0.9, crease: 3.1, sal: 0.6, nw: 0.88, nb: -0.6, nl: -2.6, nt: -2.0, mw: 24, ut: 1.0, lt: 1.04, neck: 0.85, age: 28, low: 0.895 };
  var ROWS = [ // y, 반너비, 가장 넓은 z, 앞 z, 앞 모남, 뒤 z, 뒤 모남
    [46, 77.0, -12, 84.0, 2.30, -103, 2.15], [34, 77.0, -12, 84.0, 2.30, -103, 2.15], [18, 75.5, -11, 82.5, 2.40, -103, 2.15], [4, 73.0, -9, 78.5, 2.50, -101, 2.15], [-12, 71.5, -7, 76.5, 2.50, -97, 2.15], [-28, 69.0, -4, 78.0, 2.35, -89, 2.1], [-44, 65.5, 0, 80.5, 2.20, -77, 2.0], [-58, 61.5, 1, 82.5, 2.10, -60, 2.0], [-72, 58.0, 0, 82.5, 2.05, -40, 2.2], [-86, 53.5, 4, 81.5, 2.05, -22, 2.6], [-98, 46.0, 18, 81.0, 2.12, -2, 2.8], [-108, 35.5, 37, 79.5, 2.2, 22, 2.8], [-114, 24.5, 50, 75.5, 2.3, 40, 2.6], [-118, 9.0, 60, 67.0, 2.2, 54, 2.4]];
  var Y0 = -119, Y1 = 34, EYE_R = 13.2;

  // 얼굴 겉면: f(x, y, z) < 0 이면 살 속. 부드럽게 합친 덩어리 여럿(머리뼈·턱·목·눈두덩·코) + 살의 높낮이
  function field(P) {
    var F = { P: P }, T = [], n = Y1 - Y0 + 1, i, k, cs = [1, 2, 3, 4, 5, 6].map(function (c) { return curve(ROWS.slice().reverse().map(function (r) { return [r[0], r[c]]; })); });
    for (k = 0; k < 6; k++) { T[k] = new Float64Array(n + 1); for (i = 0; i <= n; i++) { var y = Y0 + i, v = cs[k](y);
      if (k === 0) { v = v * P.w + P.jaw * ss(-35, -74, y) * (1 - 0.45 * ss(-80, -106, y)) + P.chinW * ss(-88, -104, y) * 0.7 + P.fat * 2.2 * ga(y, -58, 26); v = Math.max(4, v); }
      if (k === 2) v += P.chinZ * ss(-84, -100, y) - (P.fem ? 1.0 * ga(y, 20, 16) : 0) + (P.fem ? 1.5 * ss(20, 34, y) : 0);
      T[k][i] = v; } }
    var ex = P.eyeX, ez = 63.4, xm = ex - P.eyeW * 0.49, xl = ex + P.eyeW * 0.51, H = P.eyeH, R2 = EYE_R + 1.9, e1 = 17.2, mw = P.mw, nl = P.nl, nw = P.nw, age = ss(30, 65, P.age), fem = P.fem, tipY = -36.5 - nl, tipZ = 93.2 + P.nt, nb = P.nb;
    F.ex = ex; F.ez = ez; F.xm = xm; F.xl = xl;
    // 눈꺼풀 가장자리: 안쪽 눈구석 xm → 바깥 눈꼬리 xl
    F.canY = function (x) { var t = cl((x - xm) / (xl - xm), -0.4, 1.5); return -0.9 + P.tilt * t; };
    F.lidU = function (x) { var t = (x - xm) / (xl - xm), b = F.canY(x); if (t <= 0 || t >= 1) return b; var s = Math.pow(Math.sin(PI * Math.pow(t, 0.88)), 0.66); return b + H * 0.56 * s; };
    F.lidL = function (x) { var t = (x - xm) / (xl - xm), b = F.canY(x); if (t <= 0 || t >= 1) return b; var s = Math.pow(Math.sin(PI * Math.pow(t, 1.16)), 0.80); return b - H * 0.44 * s; };
    // 입술: 윗입술 위 금·가운데 금·아랫입술 아래 금
    F.lipM = function (x) { x = Math.abs(x); return -69.5 - 0.9 * ga(x, 0, 5) + 0.5 * ga(x, 9, 7) + 2.3 * ss(8, mw + 2, x); };
    F.lipT = function (x) { x = Math.abs(x); var t = cl(x / mw, 0, 1.2), m = F.lipM(x); return t >= 1 ? m : m + P.ut * (7.3 * Math.pow(Math.max(0, 1 - t * t), 0.62) * (1 - 0.20 * ss(0.25, 1, t)) - 1.5 * ga(x, 0, 2.6)); };
    F.lipB = function (x) { x = Math.abs(x); var t = cl(x / (mw * 0.93), 0, 1.2), m = F.lipM(x); return t >= 1 ? m : m - P.lt * 8.6 * Math.pow(Math.max(0, 1 - t * t), 0.60); };
    F.hw = function (y) { return y > Y1 ? T[0][n - 1] : T[0][Math.round(cl(y - Y0, 0, n - 1))]; };
    var ca = [0, 0], nkF = fem ? 49 : 53;
    F.f = function (x, y, z) {
      var ax = x < 0 ? -x : x, d, dz, a, b, g, N, w, zc, zf, nf, zb, nn;
      // ① 머리뼈와 얼굴 바탕: 높이마다 가로 단면(모난 타원)
      if (y >= Y1) { var q = (y - Y1) / (118 - Y1), s = q < 1 ? Math.sqrt(1 - Math.pow(q, 2.12)) : 0.001; if (s < 0.02) s = 0.02; w = T[0][n - 1] * s; zc = T[1][n - 1] - 3 * (1 - s); zf = zc + (T[2][n - 1] - T[1][n - 1]) * s; nf = 2.3 - 0.25 * q; zb = zc - (T[1][n - 1] - T[4][n - 1]) * s; nn = 2.15; }
      else { var u = cl(y - Y0, 0, n - 1.001), j = u | 0, t = u - j; w = T[0][j] + (T[0][j + 1] - T[0][j]) * t; zc = T[1][j] + (T[1][j + 1] - T[1][j]) * t; zf = T[2][j] + (T[2][j + 1] - T[2][j]) * t; nf = T[3][j] + (T[3][j + 1] - T[3][j]) * t; zb = T[4][j] + (T[4][j + 1] - T[4][j]) * t; nn = T[5][j] + (T[5][j + 1] - T[5][j]) * t; }
      dz = z - zc; a = ax / w; if (dz > 0) { b = dz / (zf - zc); N = nf; } else { b = -dz / (zc - zb); N = nn; }
      g = Math.pow(Math.pow(a, N) + Math.pow(b, N), 1 / N); if (g < 0.1) g = 0.1; d = Math.sqrt(ax * ax + dz * dz) * (1 - 1 / g); if (y < Y0) d = Math.max(d, Y0 - y); if (y > 117.5) d = Math.max(d, y - 117.5);
      // ② 살과 뼈의 높낮이
      if (z > 8) {
        var fz = ss(8, 34, z), v = 0;
        if (y > -6 && y < 62) { v += P.brow * (3.0 * ga(ax, 17, 15) * ga(y, 17 - (ax - 17) * 0.02, 7.5) + 2.2 * ga(ax, 41, 13) * ga(y, 16, 8)) + 1.1 * ga(ax, 0, 12) * ga(y, 17, 10) * P.brow + 1.4 * ga(ax, 24, 17) * ga(y, 52, 16) - 2.0 * ga(ax, 62, 10) * ga(y, 22, 16); }
        if (y < 24 && y > -46) { v -= P.sock * (3.6 * ga(ax, 20, 7) * ga(y, 7.5, 6.5) + 2.2 * ga(ax, 33, 13) * ga(y, 10.5, 5) + 1.6 * ga(ax, 46, 7) * ga(y, 3, 9)); v -= (0.9 + 1.6 * age) * ga(ax, 23, 8) * ga(y, -12 - (ax - 23) * 0.10, 5) + age * 0.8 * ga(ax, 36, 10) * ga(y, -15, 4); }
        if (y < 12 && y > -62) { v += P.cheek * (4.6 * ga(ax, 49, 15) * ga(y, -19 + (ax - 49) * 0.25, 13) + 1.6 * ga(ax, 62, 9) * ga(y, -12, 9)) + (1.5 + P.fat * 1.8 - age * 1.2) * ga(ax, 32, 13) * ga(y, -27, 12); }
        if (y < -18) { v -= (1.0 + (1 - P.fat) * 1.7 + age * 1.0) * ga(ax, 46, 12) * ga(y, -52, 15); v += (1.1 + P.fat * 0.7) * ga(ax, 0, 23) * ga(y, -63, 15); v -= (0.45 + 2.6 * age) * ga(ax - (17.5 + (-y - 38) * 0.38), 0, 4.5) * ss(-34, -44, y) * (1 - ss(-60, -76, y)); v += (0.6 + age * 1.5) * ga(ax - (26 + (-y - 38) * 0.38), 0, 7) * ga(y, -50, 15);
          v -= 2.3 * ga(ax, 0, 15) * ga(y, -86.5, 5.5); v += (fem ? 2.0 : 3.2) * ga(ax, 0, 12 + P.chinW * 0.3) * ga(y, -101, 9); if (!fem) v -= 0.5 * ga(ax, 0, 3) * ga(y, -105, 7); v += age * 2.2 * ga(ax, 33, 9) * ga(y, -92, 10); v -= 1.3 * ga(ax, mw + 2.2, 3.4) * ga(y, -70.5, 5); }
        // 인중과 입술
        if (y < -44 && y > -92 && ax < 30) {
          v -= 1.2 * ga(ax, 0, 2.5) * ss(-47, -52, y) * (1 - ss(-60, -65, y)); v += 0.7 * ga(ax, 4.9, 2.0) * ss(-47, -52, y) * (1 - ss(-61, -66, y));
          var m = F.lipM(ax), tp = F.lipT(ax), bt = F.lipB(ax), e = Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, ax / (mw + 1)), 2.4))), hh, tt;
          if (y > m) { hh = tp - m; tt = hh > 0.2 ? (y - m) / hh : 9; v += e * (tt < 1 ? 1.7 + 1.7 * Math.sin(PI * Math.pow(tt, 0.55)) * (1 + 0.25 * ga(ax, 0, 4)) - 1.1 * tt : 0.6 * Math.exp(-(tt - 1) * hh * 0.30)) - 1.5 * ga(y, m, 0.8) * e * (1 - ss(mw - 6, mw + 1, ax)); }
          else { hh = m - bt; tt = hh > 0.2 ? (m - y) / hh : 9; v += e * (tt < 1 ? 1.6 + 2.6 * Math.sin(PI * Math.pow(tt, 0.62)) * (1 - 0.10 * ga(ax, 0, 2.4)) - 1.5 * tt : 0.1 * Math.exp(-(tt - 1) * hh * 0.4)) - 1.5 * ga(y, m, 0.8) * e * (1 - ss(mw - 6, mw + 1, ax)); }
        }
        d -= v * fz;
      }
      // ③ 목: 살짝 앞으로 기운 기둥 · 흉쇄유돌근 · 목울대
      if (y < -20) { var ny = cl((-40 - y) / 130, 0, 1), nz = -18 - 6 * ny, nr = nkF * P.neck * (1 + 0.05 * ny), fl = ss(-165, -205, y), nx = ax / (nr + (fem ? 11 : 14) * ss(-122, -166, y) + 12 * fl), nz1 = (z - nz) / (nr * 0.98 + (z > nz ? 3 : -7) * fl), ng = Math.sqrt(nx * nx + nz1 * nz1), dn = (ng - 1) * nr; if (y > -36) dn = Math.max(dn, y + 36); if (z > nz) { var nn2 = (fem ? 0.7 : 2.0) * ga(ax - mix(36, 10, ss(-85, -165, y)), 0, 6) + (fem ? 0.3 : 3.4) * ga(ax, 0, 6.5) * ga(y, -140, 7) - 1.6 * ga(ax, 0, 9) * ss(-150, -172, y); dn -= nn2 * ss(0, 26, z - nz); } d = smin(d, dn, 8 + 8 * ss(20, 50, ax)); }
      // ④ 눈두덩: 눈알을 감싼 살
      if (z > 30 && y < 20 && y > -20 && ax > 8 && ax < 56) {
        var dx = (ax - ex) / e1, dy = y / R2, ze = (z - ez) / R2, r = Math.sqrt(dx * dx + dy * dy + ze * ze), dl = (r - 1) * R2, yu = F.lidU(ax), yl = F.lidL(ax), in2 = ss(xm - 3, xm + 3, ax) * (1 - ss(xl - 1, xl + 5, ax)), cy = yu + P.crease * (0.72 + 0.28 * Math.sin(PI * cl((ax - xm) / (xl - xm), 0, 1))), ly = y - cy;
        dl += in2 * (P.lid * 1.9 * ga(ly, -0.1, 0.95) - (0.5 + 0.9 * (1 - P.lid) + age * 0.6) * ga(ly, 2.5, 2.2)); dl -= in2 * P.sal * 1.1 * ga(y, yl - 3.3, 1.9) * (1 - ss(xl - 8, xl, ax));
        d = smin(d, dl, 4.5);
      }
      // ⑤ 코: 콧대 · 코끝 · 콧볼 · 콧구멍
      if (z > 60 && y < 20 && y > -60 && ax < 34) {
        var tt2 = cl((6 - y) / (6 - tipY - 3), 0, 1), bz = mix(73.6 + nb, tipZ - 1.4, tt2) + 0.9 * (fem ? -0.8 : 0.7) * ga(tt2, 0.42, 0.25), by = mix(6, tipY + 3, tt2), br = mix(6.6, 7.4, tt2) * (0.75 + 0.25 * nw), qx = ax, qy = y - by, qz = z - bz, dno = Math.sqrt(qx * qx * 0.92 + qy * qy + qz * qz) - br;
        d = smin(d, dno, 11);
        dno = Math.sqrt(ax * ax / (nw * nw) + (y - tipY) * (y - tipY) * 1.1 + (z - tipZ) * (z - tipZ)) - 8.3; d = smin(d, dno, 5);
        var ab = Math.sqrt(ax * ax / (196 * nw * nw) + (y - tipY - 1.5) * (y - tipY - 1.5) / 110 + (z - 78) * (z - 78) / 190); d = smin(d, (ab - 1) * 11, 5); var al = ax - 11.9 * nw, ay = y - (tipY - 4.6), az = z - 84.2, dal = (Math.sqrt(al * al / 36 + ay * ay / 44 + (az + al * 0.35) * (az + al * 0.35) / 74) - 1) * 6.1; d = smin(d, dal, 3.4);
        var c1 = cl((tipY - 6 - y) / 6, 0, 1), dcz = z - mix(94.0, 85, c1), dcy = y - mix(tipY - 5.2, tipY - 8.8, c1), dc = Math.sqrt(ax * ax * 0.8 + dcy * dcy + dcz * dcz) - 3.9; d = smin(d, dc, 4);
        var ox = ax - 6.9 * nw, oy = y - (tipY - 10.8), oz = z - 88.4, don = (Math.sqrt((ox + oz * 0.30) * (ox + oz * 0.30) / 5.0 + oy * oy / 11 + oz * oz / 20) - 1) * 2.3; d = smax(d, -don, 2.0);
      }
      return d;
    };
    return F;
  }

  // ───────── 그물: 눈과 입은 그물이 갈라진 틈(위아래 가장자리 줄)으로 연다 ─────────
  function sculpt(P, near) {
    var F = field(P), f = F.f, xm = F.xm, xl = F.xl, mw = P.mw, i, j, k;
    var CX = [0, 2.3, 4.6, 6.9, 9.1, 11.3, 13.5, xm, mix(xm, xl, 0.09), mix(xm, xl, 0.20), mix(xm, xl, 0.32), mix(xm, xl, 0.45), mix(xm, xl, 0.58), mix(xm, xl, 0.70), mix(xm, xl, 0.81), mix(xm, xl, 0.91), xl, xl + 4, xl + 8.5, 59.5], SA = [57, 67, 77, 88, 101, 117, 136, 158, 180], nc = CX.length, nh = nc + SA.length;
    if (!near) { CX = [0, 4.6, 9.1, 13.5, xm, mix(xm, xl, 0.18), mix(xm, xl, 0.45), mix(xm, xl, 0.72), xl, xl + 8, 59.5]; SA = [62, 78, 98, 122, 150, 180]; nc = CX.length; nh = nc + SA.length; }
    // 세로 줄: 위에서 아래로. s = 갈라지는 자리 번호(1 눈 · 2 입)
    var RW = []; function row(t, a, b) { RW.push({ t: t, a: a, b: b }); }
    (near ? [['cr', 90, 76, 62, 50, 40], ['fh', 0, 0.34, 0.68], ['up', 24, 16.5, 11, 1, 2, 3, 4, 5], ['eu', 0], ['el', 0], ['lo', 0.045, 0.10, 0.18, 0.29, 0.43, 0.60, 0.79], ['ns', 0, 0.25, 0.44, 0.60, 0.74, 0.87, 1], ['ph', 0.35, 0.72], ['lt', 1, 0.72, 0.42, 0.18], ['mu', 0], ['ml', 0], ['lb', 0.16, 0.42, 0.74, 1], ['cn', 0.15, 0.32, 0.50, 0.68, 0.85], ['jw', 0], ['un', 0.3, 0.65], ['nk', 0, 0.17, 0.36, 0.50, 0.62, 0.76, 1]]
      : [['cr', 90, 66, 44], ['fh', 0, 0.5], ['up', 24, 14, 1, 3, 5], ['eu', 0], ['el', 0], ['lo', 0.10, 0.30, 0.62], ['ns', 0, 0.40, 0.72, 1], ['ph', 0.5], ['lt', 1, 0.40], ['mu', 0], ['ml', 0], ['lb', 0.40, 1], ['cn', 0.32, 0.68], ['jw', 0], ['un', 0.5], ['nk', 0, 0.3, 0.6, 1]]).forEach(function (q) { for (var z = 1; z < q.length; z++) row(q[0], q[z]); });
    var nr = RW.length, V = new Float64Array(nr * nh * 3), NSY = -26, NEY = -48.5 - P.nl, jy = curve([[0, -117.5], [10, -116.8], [20, -113.5], [32, -109.5], [45, -102 + P.gonY * 0.5], [59.5, -91 + P.gonY], [72, -82 + P.gonY], [90, -69], [110, -60], [170, -58]]), A = [0, 0, 0], B = [0, 0, 0];
    function cast(o, t0) {   // A(속) → B(밖) 사이에서 겉면을 찾는다: 밖에서 안으로
      var dx = A[0] - B[0], dy = A[1] - B[1], dz = A[2] - B[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz), st = 3.2, s = 0, a, b, fa, fb, m, q; dx /= l; dy /= l; dz /= l; fa = f(B[0], B[1], B[2]); a = 0;
      while (s < l) { s += Math.max(st, fa * 0.45); b = s; fb = f(B[0] + dx * s, B[1] + dy * s, B[2] + dz * s); if (fb < 0) break; a = s; fa = fb; }
      for (q = 0; q < 7; q++) { m = q < 2 ? (a + b) / 2 : cl(a + (b - a) * fa / (fa - fb), a + (b - a) * 0.04, b - (b - a) * 0.04); var fm = f(B[0] + dx * m, B[1] + dy * m, B[2] + dz * m); if (fm < 0) { b = m; fb = fm; } else { a = m; fa = fm; } if (Math.abs(fm) < 0.01) break; }
      V[o] = B[0] + dx * m; V[o + 1] = B[1] + dy * m; V[o + 2] = B[2] + dz * m;
    }
    for (j = 0; j < nr; j++) { var q = RW[j]; for (i = 0; i < nh; i++) {
      var side = i >= nc, cx = side ? 59.5 : CX[i], an = side ? SA[i - nc] * PI / 180 : 0, sk = side ? SA[i - nc] : cx, o = (j * nh + i) * 3, y, x, jY = jy(side ? 59.5 + (SA[i - nc] - 47) * 1.1 : cx);
      if (q.t === 'cr') { var th = side ? an : Math.atan2(cx, 62), e = q.a * PI / 180; A[0] = 0; A[1] = 20; A[2] = -12; B[0] = Math.cos(e) * Math.sin(th) * 150; B[1] = 20 + Math.sin(e) * 150; B[2] = -12 + Math.cos(e) * Math.cos(th) * 150; cast(o); continue; }
      var eu = F.lidU(cx), el = F.lidL(cx), m = F.lipM(Math.min(cx, mw)), tp = cx < mw ? F.lipT(cx) : m + 0.6, bt = cx < mw * 0.93 ? F.lipB(cx) : m - 0.6, wd = ss(mw, 59, cx); tp = mix(tp, m + 2.5, wd); bt = mix(bt, m - 3, wd); if (cx > mw * 0.85) { tp = Math.max(tp, m + 1.6); bt = Math.min(bt, m - 1.6); }
      if (side) { m = mix(jY, NEY, 0.55); tp = mix(jY, NEY, 0.72); bt = mix(jY, NEY, 0.36); } else if (cx > 40) { var wb = ss(40, 59.5, cx) * 0.999, mj = mix(jY, NEY, 0.55); m = mix(m, mj, wb); tp = mix(tp, mix(jY, NEY, 0.72), wb); bt = mix(bt, mix(jY, NEY, 0.36), wb); }
      if (q.t === 'fh') y = mix(66, 36, q.a); else if (q.t === 'up') { var cr = P.crease * (0.72 + 0.28 * Math.sin(PI * cl((cx - xm) / (xl - xm), 0, 1))); y = eu + (q.a > 9 ? q.a - mix(eu, 0, ss(8, 24, q.a)) * (q.a > 20 ? 1 : 0.5) : q.a === 1 ? cr + 4.2 : q.a === 2 ? cr + 1.8 : q.a === 3 ? cr + 0.5 : q.a === 4 ? cr - 0.6 : cr * 0.42); } else if (q.t === 'eu') y = eu; else if (q.t === 'el') y = el; else if (q.t === 'lo') y = mix(el, NSY, q.a); else if (q.t === 'ns') y = mix(NSY, NEY, q.a); else if (q.t === 'ph') y = mix(NEY, tp, q.a); else if (q.t === 'lt') y = mix(m, tp, q.a); else if (q.t === 'mu' || q.t === 'ml') y = m; else if (q.t === 'lb') y = mix(m, bt, q.a); else if (q.t === 'cn') y = mix(bt, jY, q.a); else y = jY;
      if (q.t === 'un') continue;
      if (q.t === 'nk') {
        var ph = side ? an : Math.atan2(cx, 66), y1 = jY - 10 - 3 * Math.cos(ph / 2), ny = mix(y1, -250, q.a), nz = -18 - 6 * cl((-40 - ny) / 130, 0, 1), rr = ny > -116 && ph < 1.7 ? 74 : 110;
        A[0] = 0; A[1] = ny; A[2] = nz; B[0] = Math.sin(ph) * rr; B[1] = ny; B[2] = nz + Math.cos(ph) * rr; cast(o); continue;
      }
      if (q.t === 'jw') { x = cx * (side ? 1 : 1); var w0 = F.hw(jY + 6); if (!side) { var X5 = Math.min(59.5, w0 * 0.93), kq = X5 / 59.5; x = cx * mix(kq, 1, Math.pow(1 - cx / 59.5, 2)); var tw = 1 - ss(34, 59, cx); A[0] = x * mix(0.15, 0.55, tw); A[1] = jY + 26 * tw; A[2] = mix(38, -6, ss(10, 59, cx)); B[0] = x * 1.35; B[1] = jY - 14 * tw; B[2] = A[2] + mix(52, 34, ss(10, 59, cx)); cast(o); continue; } A[0] = 0; A[1] = y; A[2] = -8; B[0] = Math.sin(an) * 130; B[1] = y; B[2] = -8 + Math.cos(an) * 130; cast(o); continue; }
      if (!side) { var X6 = Math.min(59.5, F.hw(y) * 0.845), k6 = X6 / 59.5; x = cx * mix(k6, 1, Math.pow(1 - cx / 59.5, 1.6)); if (q.t === 'up' || q.t === 'eu' || q.t === 'el' || (q.t === 'lo' && q.a < 0.3)) x = cx; A[0] = x; A[1] = y; A[2] = 0; B[0] = x; B[1] = y; B[2] = 118; cast(o); }
      else { var zc = -8, px = V[(j * nh + nc - 1) * 3], pz = V[(j * nh + nc - 1) * 3 + 2], a0 = Math.atan2(px, pz - zc), a1 = a0 + (PI - a0) * (SA[i - nc] - 47) / 133; if (i === nh - 1) a1 = PI; A[0] = 0; A[1] = y; A[2] = zc; B[0] = Math.sin(a1) * 125; B[1] = y; B[2] = zc + Math.cos(a1) * 125; cast(o); }
    } }
    for (j = 0; j < nr; j++) if (RW[j].t === 'un') for (i = 0; i < nh; i++) {
      var jr = j, nkr = j; while (RW[jr].t === 'un') jr--; while (RW[nkr].t === 'un') nkr++; var p0 = (jr * nh + i) * 3, p1 = (nkr * nh + i) * 3, tq = RW[j].a, gx = mix(V[p0], V[p1], tq), gy = mix(V[p0 + 1], V[p1 + 1], tq), gz = mix(V[p0 + 2], V[p1 + 2], tq), bk = ss(40, 90, i < nc ? 0 : SA[i - nc]);
      A[0] = gx * 0.35; A[1] = gy + 34 * (1 - bk); A[2] = mix(gz * 0.8 - 2, -18, bk); B[0] = A[0] + (gx - A[0]) * 1.7; B[1] = A[1] + (gy - A[1]) * 1.7; B[2] = A[2] + (gz - A[2]) * 1.7; cast((j * nh + i) * 3);
    }
    // 턱뼈 모서리와 목이 만나는 자리는 한 번 더 고르게
    for (k = 0; k < 4; k++) for (j = 1; j < nr - 1; j++) { var wy = RW[j].t === 'jw' ? 0.22 : RW[j].t === 'un' ? 0.6 : RW[j].t === 'nk' && RW[j].a < 0.2 ? 0.35 : 0; if (wy) for (i = nc - 5; i < nh - 1; i++) { var wf = wy * ss(nc - 6, nc - 2, i); for (var ax3 = 0; ax3 < 3; ax3++) { var o3 = (j * nh + i) * 3 + ax3; V[o3] += wf * ((V[o3 - 3] + V[o3 + 3] + V[o3 - nh * 3] + V[o3 + nh * 3]) / 4 - V[o3]); } } }
    return { F: F, V: V, nr: nr, nh: nh, nc: nc, RW: RW, CX: CX };
  }

  // 반쪽(왼편 x ≥ 0)을 거울로 붙여 그물을 만든다
  function headGeo(P, near) {
    var S = sculpt(P, near !== false), nh = S.nh, nr = S.nr, V = S.V, nu = nh * 2 - 2, pos = [], idx = [], i, j, RW = S.RW, eu = 0, mu = 0; for (j = 0; j < nr; j++) { if (RW[j].t === 'eu') eu = j; if (RW[j].t === 'mu') mu = j; }
    var M0 = nh - 1; function src(i) { return Math.abs(i - M0); }
    for (j = 0; j < nr; j++) for (i = 0; i <= nu; i++) { var a = src(i), o = (j * nh + a) * 3, s = i < M0 ? -1 : 1; pos.push(V[o] * s, V[o + 1], V[o + 2]); }
    for (j = 0; j < nr - 1; j++) { if (j === eu || j === mu) continue; for (i = 0; i < nu; i++) { var k = j * (nu + 1) + i, r = k + nu + 1; if (j) idx.push(k, r, k + 1); idx.push(k + 1, r, r + 1); } }
    // 눈꺼풀·입술의 두께: 가장자리에서 안으로 말려 들어가는 띠
    var F = S.F, W = nu + 1, n0 = pos.length / 3; function strip(jr, fn, a0, a1, flip) { var b = pos.length / 3, c = a1 - a0 + 1, k, r; for (r = 1; r <= 2; r++) for (k = a0; k <= a1; k++) { var ii = k + M0, o = (jr * W + ii) * 3, q = fn([pos[o], pos[o + 1], pos[o + 2]], r, (k - a0) / (a1 - a0)); pos.push(q[0], q[1], q[2]); }
      for (r = 0; r < 2; r++) for (k = 0; k < c - 1; k++) { var t0 = r ? b + k : jr * W + a0 + k + M0, t1 = r ? b + k + 1 : jr * W + a0 + k + 1 + M0, u0 = b + r * c + k, u1 = u0 + 1; if (flip) idx.push(t0, t1, u0, t1, u1, u0); else idx.push(t0, u0, t1, t1, u0, u1); } }
    var c0 = S.CX.indexOf(F.xm), c1 = S.CX.indexOf(F.xl), mc = 1; while (S.CX[mc] < P.mw) mc++;
    function lid(up) { return function (q, r) { var s = q[0] < 0 ? -1 : 1, dx = q[0] - s * F.ex, dy = q[1], dz = q[2] - F.ez, l = Math.sqrt(dx * dx + dy * dy + dz * dz), t = (EYE_R + 0.25) / l; if (r === 1) return [s * F.ex + dx * mix(1, t, 0.75), dy * mix(1, t, 0.75) - up * 0.25, F.ez + dz * mix(1, t, 0.75)]; return [s * F.ex + dx * 1.02 * t, dy * t + up * 2.2, F.ez + dz * t - 1.6]; }; }
    strip(eu, lid(1), c0, c1, true); strip(eu, lid(1), -c1, -c0, true); strip(eu + 1, lid(-1), c0, c1, false); strip(eu + 1, lid(-1), -c1, -c0, false);
    var l0 = pos.length / 3; strip(mu, function (q, r) { return [q[0] * 0.97, q[1] - (r === 1 ? 0.5 : -1.5), q[2] - (r === 1 ? 2.2 : 7)]; }, -mc, mc, true); var l1 = pos.length / 3; strip(mu + 1, function (q, r) { return [q[0] * 0.97, q[1] + (r === 1 ? 0.3 : -1.5), q[2] - (r === 1 ? 2.0 : 7)]; }, -mc, mc, false);
    var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    var N = g.attributes.normal.array; function avg(a, b) { a *= 3; b *= 3; var x = N[a] + N[b], y = N[a + 1] + N[b + 1], z = N[a + 2] + N[b + 2], l = Math.sqrt(x * x + y * y + z * z) || 1; N[a] = N[b] = x / l; N[a + 1] = N[b + 1] = y / l; N[a + 2] = N[b + 2] = z / l; }
    for (i = 0; i <= nu; i++) { var si = src(i); if (si <= c0 || si >= c1) avg(eu * W + i, (eu + 1) * W + i); if (si >= mc) avg(mu * W + i, (mu + 1) * W + i); } for (j = 0; j < nr; j++) avg(j * W, j * W + nu);
    for (i = 0; i <= nu; i++) { N[i * 3] = 0; N[i * 3 + 1] = 1; N[i * 3 + 2] = 0; }
    var uv = new Float32Array(pos.length / 3 * 2); for (i = 0; i < uv.length / 2; i++) { if (i < nr * W) { var ci = i % W, c2 = src(ci), x0 = pos[i * 3], u0 = UX(x0); if (c2 >= S.nc) { var e0 = (((i / W) | 0) * W + (ci > M0 ? M0 + S.nc - 1 : M0 - S.nc + 1)) * 3, ue = UX(pos[e0]), tk = (c2 - S.nc + 1) / (nh - S.nc); u0 = mix(ue, ci > M0 ? 0.997 : 0.003, tk); } uv[i * 2] = u0; } else uv[i * 2] = UX(pos[i * 3]); uv[i * 2 + 1] = VY(pos[i * 3 + 1]); }
    g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); g.S = S; g.W = W; g.N0 = new Float32Array(N); g.low = function (i) { return i < nr * W ? (i >= (mu + 1) * W ? 1 : 0) : i >= l1 ? 1 : 0; }; return g;
  }

  // ───────── 그림 자리: 앞에서 본 mm 좌표 그대로(x ±82, y -165~75) ─────────
  var KU = 0.0061, VL = -165, VH = 240; function UX(x) { return 0.5 + cl(x, -80, 80) * KU; } function VY(y) { return y < -140 ? mix(0.104, 0.065, Math.min(1, (-140 - y) / 110)) : Math.min(0.997, (y - VL) / VH); }

  // ───────── 표정: 겉면 점을 옮기는 규칙(눈 감기 · 웃음 · 말하기 · 진지함) ─────────
  function moves(F) {
    var P = F.P, R2 = EYE_R + 1.9, e1 = 17.2, mw = P.mw;
    function onLid(ax, y) { var dx = (ax - F.ex) / e1, dy = y / R2, q = 1 - dx * dx - dy * dy; return q > 0 ? F.ez + R2 * Math.sqrt(q) : null; }
    function blink(ax, y, z, k) { if (ax < F.xm - 1 || ax > F.xl + 1 || y > 24 || y < -14 || z < 30) return null; var U = F.lidU(ax), B = F.lidL(ax), t = y - U, w, ny, z0, z1; if (t > -4.5 && (t >= -0.01 || t > (B - U) * 0.5)) { w = t < 0 ? 1 : 1 - ss(0, 13, t); ny = y - (U - B + 0.25) * k * w; } else { w = y > B - 9 ? 1 - ss(0, 9, B - y) : 0; ny = y + 0.5 * k * w; } z0 = onLid(ax, y); z1 = onLid(ax, ny); if (z0 === null || z1 === null) return [0, ny - y, 0]; return [0, ny - y, (z1 - z0) * Math.min(1, w * 1.4) + 0.25 * w]; }
    return [
      function (x, y, z) { return blink(Math.abs(x), y, z, 1); },
      function (x, y, z) {   // 부드러운 웃음: 입꼬리가 올라가고 볼이 도톰, 아래 눈꺼풀이 살짝 올라온다
        if (z < 20 || y > 14 || y < -100) return null; var ax = Math.abs(x), s = x < 0 ? -1 : 1, c = ga(ax, mw, 11) * ga(y, -69, 13), l = ga(y, -69, 11) * ss(0, mw, ax) * (1 - ss(mw, mw + 16, ax)), ch = ga(ax, 37, 15) * ga(y, -30, 15), b = blink(ax, y, z, 0.13), o = [s * (2.6 * c + 1.0 * l), 3.6 * c + 1.0 * l + 1.6 * ch - 0.7 * ga(ax, 0, 9) * ga(y, -72, 8), -1.6 * c + 2.0 * ch - 0.9 * ga(ax, 0, 16) * ga(y, -71, 9) + 0.8 * ga(ax - (mw + 9), 0, 5) * ga(y, -60, 10)];
        if (b) { o[1] += b[1]; o[2] += b[2]; } if (y < -3 && ax > F.xm && ax < F.xl) o[1] += 0.8 * ga(y, -7, 5); return o; },
      function (x, y, z, low) {   // 말하기: 아래턱이 내려간다. 아랫입술 줄(low)부터 따라 움직인다
        if (z < 0 || y > -44) return null; var ax = Math.abs(x), m = F.lipM(Math.min(ax, mw)), q = Math.max(0, 1 - Math.pow(ax / (mw + 0.5), 2)), dn = low === 1 || (low !== 0 && y < m - 0.01), k; var k0 = 0.34 * ss(m + 12, m - 12, y); if (dn) { k = mix(k0, 1, q); k = mix(k, 0.8, ss(-78, -98, y)) * ss(0, 40, z) * (1 - ss(-118, -150, y)) * (1 - ss(46, 62, ax) * 0.6); return [-(x < 0 ? -1 : 1) * 0.8 * ga(ax, mw, 8) * ga(y, m, 8), -6.2 * k, -1.8 * k]; } k = ga(y, m, 7) * q; k0 *= (1 - q) * ss(0, 40, z) * (1 - ss(46, 62, ax) * 0.6); return [-(x < 0 ? -1 : 1) * 0.8 * ga(ax, mw, 8) * ga(y, m, 8), 0.9 * k - 6.2 * k0, 0.3 * k - 1.8 * k0]; },
      function (x, y, z) {   // 진지함: 눈썹 안쪽이 내려오고 입을 다문다
        if (z < 20) return null; var ax = Math.abs(x), s = x < 0 ? -1 : 1, b = ga(ax, 17, 13) * ga(y, 17, 9), e = blink(ax, y, z, 0.12), o = [-s * 1.3 * b, -2.5 * b - 0.8 * ga(ax, mw, 8) * ga(y, -70, 7), 0.8 * b + 0.3 * ga(ax, 0, 20) * ga(y, -70, 6)]; if (e) { o[1] += e[1]; o[2] += e[2]; } return o; }
    ];
  }
  function morph(g, F, lowFn) {   // 목표 넷(상대값)과 그 법선
    var M = moves(F), P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, mp = [], mn = [], I = g.index, W = g.W || 0;
    M.forEach(function (f, q) {
      var D = new Float32Array(n * 3), T = new Float32Array(n * 3), i, j; for (i = 0; i < n; i++) { var d = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], lowFn ? lowFn(i) : undefined); if (d) { D[i * 3] = d[0]; D[i * 3 + 1] = d[1]; D[i * 3 + 2] = d[2]; } T[i * 3] = P[i * 3] + D[i * 3]; T[i * 3 + 1] = P[i * 3 + 1] + D[i * 3 + 1]; T[i * 3 + 2] = P[i * 3 + 2] + D[i * 3 + 2]; }
      var h = new T3.BufferGeometry(); h.setAttribute('position', new T3.BufferAttribute(T, 3)); h.setIndex(I); h.computeVertexNormals(); var H = h.attributes.normal.array, E = new Float32Array(n * 3); for (i = 0; i < n; i++) { j = i * 3; var mv = Math.abs(D[j]) + Math.abs(D[j + 1]) + Math.abs(D[j + 2]) > 0.02; if (mv) { E[j] = H[j] - g.N0[j]; E[j + 1] = H[j + 1] - g.N0[j + 1]; E[j + 2] = H[j + 2] - g.N0[j + 2]; } }
      var A = new T3.BufferAttribute(D, 3), B = new T3.BufferAttribute(E, 3); A.name = ['blink', 'smile', 'talk', 'serious'][q]; mp.push(A); mn.push(B);
    });
    g.morphAttributes.position = mp; g.morphAttributes.normal = mn; g.morphTargetsRelative = true;
  }

  // ───────── 그림(살결·입술·눈썹) ─────────
  var ONE = {}; function once(k, f) { return ONE[k] || (ONE[k] = f()); }
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; var t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function noise(n, cells, oct, sd) { return once('nz' + [n, cells, oct, sd], function () { return TG.RealLook.noiseTile(n, cells, oct, sd); }); }
  function put(w, h, fn) { var c = cv(w, h), g = c.getContext('2d'), m = g.createImageData(w, h), D = m.data, i, x, y, q = [0, 0, 0, 255]; for (i = y = 0; y < h; y++) for (x = 0; x < w; x++, i += 4) { q[3] = 255; fn(q, x, y); D[i] = q[0]; D[i + 1] = q[1]; D[i + 2] = q[2]; D[i + 3] = q[3]; } g.putImageData(m, 0, 0); return c; }
  function grain() { return once('grain', function () { var a = noise(256, 6, 5, 71), b = noise(256, 64, 3, 73), e = noise(256, 12, 4, 79); return put(256, 256, function (q, x, y) { var k = y * 256 + x, v = 128 + (a[k] - 0.5) * 62 + (b[k] - 0.5) * 66, r = (e[k] - 0.5) * 46; q[0] = v + r * 0.6; q[1] = v - r * 0.5; q[2] = v - r * 0.35; }); }); }
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function skinTex(P, F, N) {
    var c = cv(N), g = c.getContext('2d'), X = function (x) { return (0.5 + x * KU) * N; }, Y = function (y) { return (1 - (y - VL) / VH) * N; }, SX = KU * N, SY = N / VH, r = rng(P.seed || 7), fem = P.fem, age = ss(35, 68, P.age), i, s, x, y, sk = P.skin, hb = P.browC;
    function S(k, a) { return rgba(sk.map(function (v) { return Math.round(cl(v * k, 0, 255)); }), a); }
    g.fillStyle = S(1, 1); g.fillRect(0, 0, N, N); g.lineCap = g.lineJoin = 'round';
    function blob(x, y, rx, ry, col, a, hard) { g.save(); g.translate(X(x), Y(y)); g.scale(rx * SX, ry * SY); var q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(col, a)); q.addColorStop(hard || 0.5, rgba(col, a * (hard ? 0.9 : 0.45))); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); }
    function two(x, y, rx, ry, col, a, h) { blob(x, y, rx, ry, col, a, h); blob(-x, y, rx, ry, col, a, h); }
    var RED = fem ? [226, 104, 92] : [196, 92, 74], DK = [112, 66, 46], LT = [255, 226, 196];
    // 밝은 자리 · 붉은 자리 · 그늘진 자리
    blob(0, 50, 52, 30, LT, 0.16); two(30, -16, 20, 12, LT, 0.15); blob(0, -102, 14, 11, LT, 0.10); blob(0, -14, 5, 26, LT, 0.16);
    two(41, -29, 27, 21, RED, fem ? 0.20 : 0.11); two(14, -42, 9, 9, RED, 0.15); blob(0, -38, 11, 9, RED, 0.14); blob(0, -100, 20, 13, RED, 0.08); two(F.ex, 11, 19, 7, [168, 92, 72], 0.16); two(F.ex - 2, -10, 17, 6, [122, 78, 84], 0.13 + age * 0.14); two(F.xm - 1, -1, 7, 9, DK, 0.16);
    two(20, 8, 8, 10, DK, 0.14); two(17.5, -40, 4, 6, DK, 0.10); blob(0, -51, 12, 4, DK, 0.10); blob(0, -86, 17, 5, DK, 0.13); two(60, -46, 26, 50, DK, 0.13); two(66, 26, 16, 30, DK, 0.10); blob(0, -142, 82, 27, DK, 0.16); two(50, -108, 30, 14, DK, 0.10);
    // 수염 자리
    if (!fem) { var bd = P.beard === undefined ? 0.7 : P.beard, BL = [74, 76, 82]; blob(0, -96, 50, 25, BL, 0.20 * bd); two(33, -86, 27, 24, BL, 0.15 * bd); blob(0, -56, 27, 9, BL, 0.17 * bd); two(50, -74, 17, 26, BL, 0.11 * bd); g.fillStyle = 'rgba(38,34,36,' + 0.30 * bd + ')'; var nb = N > 600 ? 2600 : 0; for (i = 0; i < nb; i++) { x = (r() - 0.5) * 122; y = -52 - r() * 66; var ax = Math.abs(x), w = ga(ax, 0, 62) * (y > -66 ? (ax < 27 ? 1 : 0) : y > -84 && ax < 22 ? (y < -80 ? 0.6 : 0) : ss(-44 - ax * 0.35, -66, y)); if (r() < w) g.fillRect(X(x), Y(y), 0.9, 1.3); } }
    // 살결 얼룩
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.42 + age * 0.20; var gs = N / 2.6; for (y = 0; y < N; y += gs) for (x = 0; x < N; x += gs) g.drawImage(grain(), x, y, gs + 1, gs + 1); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 잡티·점
    for (i = 0; i < 26 + age * 50; i++) { x = (r() - 0.5) * 120; y = 55 - r() * 160; g.fillStyle = 'rgba(120,70,44,' + (0.06 + r() * 0.12 + age * 0.08) + ')'; g.beginPath(); g.ellipse(X(x), Y(y), (0.3 + r() * (0.5 + age * 1.4)) * SX, (0.3 + r() * (0.5 + age)) * SY, 0, 0, 7); g.fill(); }
    (P.moles || []).forEach(function (m) { g.fillStyle = 'rgba(58,34,26,.72)'; g.beginPath(); g.ellipse(X(m[0]), Y(m[1]), m[2] * SX, m[2] * SY, 0, 0, 7); g.fill(); });
    function line(f, x0, x1, n) { g.beginPath(); for (var k = 0; k <= n; k++) { var xx = mix(x0, x1, k / n), yy = f(xx); if (k) g.lineTo(X(xx), Y(yy)); else g.moveTo(X(xx), Y(yy)); } }
    // 입술
    var LP = P.lipC, mw = P.mw, lw; function lips(ins, col, a) { g.beginPath(); for (i = 0; i <= 40; i++) { x = mix(-mw - 0.5 + ins, mw + 0.5 - ins, i / 40); y = F.lipT(x) - ins * 0.7; if (i) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); } for (i = 40; i >= 0; i--) { x = mix(-mw - 0.5 + ins, mw + 0.5 - ins, i / 40); g.lineTo(X(x), Y(F.lipB(x) + ins * 0.8)); } g.closePath(); g.fillStyle = rgba(col, a); g.fill(); }
    [-0.5, 0, 0.45, 0.9, 1.5].forEach(function (k, j) { lips(k, LP, [0.20, 0.28, 0.34, 0.34, 0.24][j] * (fem ? 1 : 0.62)); }); g.save(); g.beginPath(); for (i = 0; i <= 40; i++) { x = mix(-mw, mw, i / 40); g.lineTo(X(x), Y(F.lipT(x))); } for (i = 40; i >= 0; i--) { x = mix(-mw, mw, i / 40); g.lineTo(X(x), Y(F.lipB(x))); } g.clip(); blob(0, -75.5, 15, 4, [255, 190, 180], 0.26); blob(0, -66, 20, 4, [90, 30, 30], 0.16); g.strokeStyle = 'rgba(110,40,40,.07)'; for (i = 0; i < 46; i++) { x = (r() - 0.5) * 2 * mw; g.lineWidth = 0.28 * SX; g.beginPath(); g.moveTo(X(x), Y(-62)); g.quadraticCurveTo(X(x * 1.04), Y(-70), X(x * 1.0 + (r() - 0.5)), Y(-79)); g.stroke(); } g.restore();
    [[2.4, 0.12], [1.2, 0.26], [0.6, 0.42]].forEach(function (q) { g.strokeStyle = 'rgba(64,20,20,' + q[1] + ')'; g.lineWidth = q[0] * SY; line(F.lipM, -mw + 0.8, mw - 0.8, 40); g.stroke(); }); two(mw + 1, F.lipM(mw), 3.4, 3.2, [96, 44, 36], 0.34);
    // 콧구멍 · 콧볼 금
    for (s = -1; s <= 1; s += 2) { blob(s * 6.9 * P.nw, -47.2 - P.nl, 4.4, 2.6, [40, 16, 14], 0.62, 0.6); g.strokeStyle = 'rgba(120,58,44,.22)'; g.lineWidth = 1.5 * SX; g.beginPath(); g.moveTo(X(s * 17.5 * P.nw), Y(-35 - P.nl)); g.quadraticCurveTo(X(s * 20.5 * P.nw), Y(-41 - P.nl), X(s * 16.5 * P.nw), Y(-47 - P.nl)); g.stroke(); }
    // 눈 둘레: 쌍꺼풀 금 · 속눈썹 뿌리 · 아래 눈꺼풀
    for (s = -1; s <= 1; s += 2) (function (s) {
      var U = function (x) { return F.lidU(Math.abs(x)); }, B = function (x) { return F.lidL(Math.abs(x)); }, a = s * (F.xm + 0.6), b = s * (F.xl + 0.4), cr = function (x) { var t = cl((Math.abs(x) - F.xm) / (F.xl - F.xm), 0, 1); return U(x) + P.crease * (0.72 + 0.28 * Math.sin(PI * t)); };
      if (P.shadow) { g.save(); g.globalAlpha = P.shadow; blob(s * (F.ex + 3), 7, 17, 7, [150, 78, 66], 0.55); blob(s * (F.ex + 11), 5, 9, 7, [104, 56, 48], 0.5); g.restore(); }
      g.strokeStyle = 'rgba(96,48,36,' + (0.20 + 0.34 * P.lid) + ')'; g.lineWidth = 0.75 * SY; line(cr, s * (F.xm + 2), s * (F.xl + 1.5), 24); g.stroke(); g.strokeStyle = 'rgba(110,60,46,.14)'; g.lineWidth = 2.2 * SY; g.stroke();
      [[fem ? 2.0 : 1.5, 0.28], [fem ? 1.3 : 0.9, 0.55]].forEach(function (q) { g.strokeStyle = 'rgba(34,18,16,' + q[1] + ')'; g.lineWidth = q[0] * SY; line(function (x) { return U(x) + 0.25; }, a, b, 28); g.stroke(); });
      if (P.liner) { g.strokeStyle = 'rgba(28,16,16,' + P.liner + ')'; g.lineWidth = 1.5 * SY; g.beginPath(); g.moveTo(X(s * (F.xl - 7)), Y(U(F.xl - 7) + 0.5)); g.quadraticCurveTo(X(s * (F.xl - 1)), Y(U(F.xl - 1.2) + 0.9), X(s * (F.xl + 1.8)), Y(F.canY(F.xl) + 1.9)); g.stroke(); }
      g.strokeStyle = 'rgba(92,48,42,.34)'; g.lineWidth = 0.9 * SY; line(function (x) { return B(x) - 0.3; }, a, b, 24); g.stroke(); g.strokeStyle = 'rgba(255,206,188,.34)'; g.lineWidth = 0.7 * SY; line(function (x) { return B(x) + 0.35; }, s * (F.xm + 3), s * (F.xl - 2), 24); g.stroke();
      if (P.sal > 0.3) { g.strokeStyle = 'rgba(255,222,204,' + 0.26 * P.sal + ')'; g.lineWidth = 2.4 * SY; line(function (x) { return B(x) - 3.0; }, s * (F.xm + 5), s * (F.xl - 4), 20); g.stroke(); }
      g.strokeStyle = 'rgba(122,72,58,' + (0.10 + 0.05 * P.sal + age * 0.16) + ')'; g.lineWidth = 1.2 * SY; line(function (x) { var t = (Math.abs(x) - F.xm) / (F.xl - F.xm); return B(x) - 5.4 - 1.5 * Math.sin(PI * cl(t, 0, 1)); }, s * (F.xm + 2), s * (F.xl - 3), 20); g.stroke();
      // 눈썹: 한 올씩
      var Q = P.brows, n = N > 600 ? 210 : 120, bw = Q.w, k; blob(s * (F.ex + 0.5), 19.6 + Q.y, 18, 4.6, hb, 0.30 * Q.d);
      for (k = 0; k < n; k++) { var t = Math.pow(r(), 0.92), bx = mix(Q.x0, Q.x1, t), top = (r() - 0.5), th = bw * (t < 0.12 ? 0.62 + t * 3.2 : t < 0.60 ? 1 : 1 - 0.80 * (t - 0.60) / 0.40), by = 19 + Q.y + Q.arch * Math.sin(PI * Math.pow(t, 1.25)) * 1 + Q.up * t - Q.drop * Math.pow(Math.max(0, t - 0.62) / 0.38, 1.6) + top * th, an = mix(1.25, 0.05, Math.pow(t, 0.55)) - top * 0.7 - (t > 0.6 ? 0.42 * (t - 0.6) / 0.4 : 0), ln = mix(3.6, 5.2, r()) * (t > 0.85 ? 0.75 : 1);
        g.strokeStyle = rgba(hb, (0.16 + r() * 0.30) * Q.d); g.lineWidth = (0.30 + r() * 0.24) * SX; g.beginPath(); g.moveTo(X(s * bx), Y(by - Math.sin(an) * ln * 0.3)); g.quadraticCurveTo(X(s * (bx + Math.cos(an) * ln * 0.5)), Y(by + Math.sin(an) * ln * 0.45), X(s * (bx + Math.cos(an) * ln)), Y(by + Math.sin(an) * ln * 0.55)); g.stroke(); }
    })(s);
    // 나이 주름
    if (age > 0.05) { g.strokeStyle = 'rgba(112,62,46,' + 0.19 * age + ')'; g.lineWidth = 0.9 * SY; [34, 43, 52].forEach(function (h, j) { line(function (x) { return h + Math.sin(x * 0.11 + j) * 1.1 - x * x * 0.0012; }, -34 + j * 4, 34 - j * 3, 24); g.stroke(); }); for (s = -1; s <= 1; s += 2) { [-4, 0, 4].forEach(function (d) { g.beginPath(); g.moveTo(X(s * (F.xl + 3)), Y(1 + d * 0.5)); g.quadraticCurveTo(X(s * (F.xl + 8)), Y(0.5 + d), X(s * (F.xl + 12)), Y(-1 + d * 1.7)); g.stroke(); }); g.beginPath(); g.moveTo(X(s * 20), Y(-41)); g.quadraticCurveTo(X(s * 27), Y(-54), X(s * 29), Y(-69)); g.stroke(); g.beginPath(); g.moveTo(X(s * 5), Y(12)); g.lineTo(X(s * 5.5), Y(22)); g.stroke(); } }
    // 머리선: 두피에 비치는 짧은 머리(옆머리·구레나룻 포함)
    var hc = P.hairC; if (P.hairline) P.hairline(g, N, X, Y, hc, r);
    // 귀 그림(아래쪽 빈 자리)
    var ey = N * 0.94; g.fillStyle = S(1, 1); g.fillRect(0, ey, N, N - ey); g.fillStyle = 'rgba(214,110,86,.14)'; g.fillRect(0, ey, N, N - ey); var eg = g.createLinearGradient(0, ey, 0, N); eg.addColorStop(0, 'rgba(90,36,28,.72)'); eg.addColorStop(0.30, 'rgba(120,52,40,.34)'); eg.addColorStop(0.55, 'rgba(160,80,62,.10)'); eg.addColorStop(0.72, 'rgba(120,54,42,.30)'); eg.addColorStop(0.84, 'rgba(255,214,190,.14)'); eg.addColorStop(1, 'rgba(255,214,190,0)'); g.fillStyle = eg; g.fillRect(0, ey, N, N - ey);
    return c;
  }
  function pores() { return once('pore', function () { var n = 256, a = noise(n, 32, 3, 91), b = noise(n, 64, 2, 97), r = rng(5), h = new Float32Array(n * n), i, dx, dy; for (i = 0; i < n * n; i++) h[i] = a[i] * 0.55 + b[i] * 0.5; for (i = 0; i < 1500; i++) { var x = r() * n | 0, y = r() * n | 0, d = 0.25 + r() * 0.55; for (dy = -2; dy <= 2; dy++) for (dx = -2; dx <= 2; dx++) { var q = Math.sqrt(dx * dx + dy * dy); if (q < 2.3) h[((y + dy + n) % n) * n + (x + dx + n) % n] -= d * (1 - q / 2.3); } } return tex(TG.RealLook.normalFrom(h, n, 1.5), true, true); }); }
  function wrinkles(P, F) {   // 잔주름·입술 결·눈썹 결의 높낮이(나이대와 성별마다 한 장)
    var ag = Math.round(ss(30, 68, P.age) * 4) / 4; return once('wr' + P.fem + ag, function () {
      var N = 512, c = cv(N), g = c.getContext('2d'), X = function (x) { return (0.5 + x * KU) * N; }, Y = function (y) { return (1 - (y - VL) / VH) * N; }, i, s, x, r = rng(3); g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.lineCap = 'round';
      function wr(p, w, a) { [[w * 2.2, a * 0.4], [w, a]].forEach(function (q) { g.strokeStyle = 'rgba(0,0,0,' + q[1] + ')'; g.lineWidth = q[0]; g.beginPath(); g.moveTo(X(p[0]), Y(p[1])); g.quadraticCurveTo(X(p[2]), Y(p[3]), X(p[4]), Y(p[5])); g.stroke(); }); }
      for (i = 0; i < 54; i++) { x = (i / 53 - 0.5) * 2 * P.mw * 0.94; g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.11)' : 'rgba(255,255,255,.08)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(X(x), Y(F.lipT(x) - 0.8)); g.lineTo(X(x * 0.97), Y(F.lipM(x))); g.moveTo(X(x * 0.97), Y(F.lipM(x))); g.lineTo(X(x), Y(F.lipB(x) + 1)); g.stroke(); }
      for (s = -1; s <= 1; s += 2) { for (i = 0; i < 90; i++) { x = P.brows.x0 + r() * (P.brows.x1 - P.brows.x0); g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.14)'; g.lineWidth = 1; var y = 19 + P.brows.y + (r() - 0.5) * P.brows.w; g.beginPath(); g.moveTo(X(s * x), Y(y)); g.lineTo(X(s * (x + 3.4)), Y(y + 0.9)); g.stroke(); } [-4.5, -1, 3].forEach(function (d) { wr([s * (F.xl + 2.5), 0.5 + d * 0.5, s * (F.xl + 7), d, s * (F.xl + 11), -1 + d * 1.6], 1.5, 0.6 * ag); }); wr([s * (F.xm + 2), -5, s * F.ex, -11, s * (F.xl - 2), -6], 2, 0.10 + 0.34 * ag); wr([s * 20, -42, s * 26, -54, s * 29, -69], 5, 0.40 * ag); wr([s * 5, 11, s * 6, 16, s * 5, 23], 2, 0.45 * ag); wr([s * 27, -75, s * 29, -84, s * 28, -93], 3, 0.35 * ag); }
      [33, 42, 51].forEach(function (h, j) { wr([-36 + j * 4, h - 2, 0, h + 1.5, 35 - j * 3, h - 2], 2.6, 0.36 * ag); }); [-132, -146].forEach(function (h) { wr([-40, h, 0, h - 5, 40, h], 2, 0.04 + 0.10 * ag); });
      var D = g.getImageData(0, 0, N, N).data, h = new Float32Array(N * N); for (i = 0; i < h.length; i++) h[i] = D[i * 4] / 255; return tex(TG.RealLook.normalFrom(h, N, 2.4), true);
    });
  }
  function tex(c, lin, rep) { var t = new T3.CanvasTexture(c); t.encoding = lin ? T3.LinearEncoding : T3.sRGBEncoding; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; return t; }

  // ───────── 눈알 ─────────
  function eyeTex(P) { var k = P.iris.join() + Math.round(ss(40, 70, P.age) * 2); return once('eye' + k, function () {
    var N = 256, c = cv(N), g = c.getContext('2d'), C = N / 2, M = C / EYE_R, r = rng(11), i, ir = 6.45 * M, a, age = ss(40, 70, P.age), I = P.iris; var q = g.createRadialGradient(C, C, ir * 0.8, C, C, C); q.addColorStop(0, age > 0.3 ? '#dccfc2' : '#e6dcd4'); q.addColorStop(0.55, age > 0.3 ? '#cfb9aa' : '#d9c8be'); q.addColorStop(1, '#a8746a'); g.fillStyle = q; g.fillRect(0, 0, N, N);
    g.strokeStyle = 'rgba(176,66,56,.20)'; for (i = 0; i < 24; i++) { a = r() * 6.28; g.lineWidth = 0.7; g.beginPath(); g.moveTo(C + Math.cos(a) * C, C + Math.sin(a) * C * 0.9); g.quadraticCurveTo(C + Math.cos(a + 0.1) * C * 0.8, C + Math.sin(a + 0.16) * C * 0.7, C + Math.cos(a) * C * 0.62, C + Math.sin(a + 0.05) * C * 0.6); g.stroke(); }
    // 검은자: 바깥 테 → 밝은 살 → 동공
    q = g.createRadialGradient(C, C, 0, C, C, ir * 1.10); q.addColorStop(0, rgba(I, 1)); q.addColorStop(0.5, rgba(I, 1)); q.addColorStop(0.80, rgba(I.map(function (v) { return v * 0.55 | 0; }), 1)); q.addColorStop(0.92, 'rgba(18,10,8,1)'); q.addColorStop(1, 'rgba(18,10,8,0)'); g.fillStyle = q; g.beginPath(); g.arc(C, C, ir * 1.10, 0, 7); g.fill();
    for (i = 0; i < 130; i++) { a = r() * 6.28; var l = 0.62 + r() * 0.26; g.strokeStyle = r() < 0.5 ? rgba(I.map(function (v) { return Math.min(255, v * 1.9 + 12) | 0; }), 0.22) : 'rgba(12,6,4,.26)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(C + Math.cos(a) * ir * 0.40, C + Math.sin(a) * ir * 0.40); g.lineTo(C + Math.cos(a) * ir * l, C + Math.sin(a) * ir * l); g.stroke(); }
    q = g.createRadialGradient(C, C + ir * 0.55, 0, C, C + ir * 0.45, ir * 0.62); q.addColorStop(0, rgba(I.map(function (v) { return Math.min(255, v * 2.1 + 20) | 0; }), 0.5)); q.addColorStop(1, rgba(I, 0)); g.fillStyle = q; g.beginPath(); g.arc(C, C, ir * 0.92, 0, 7); g.fill();
    q = g.createRadialGradient(C, C, 0, C, C, ir * 0.47); q.addColorStop(0, '#050303'); q.addColorStop(0.85, '#070404'); q.addColorStop(1, 'rgba(8,4,3,0)'); g.fillStyle = q; g.beginPath(); g.arc(C, C, ir * 0.47, 0, 7); g.fill();
    // 윗눈꺼풀 그늘
    q = g.createLinearGradient(0, C - 7.2 * M, 0, C - 1.2 * M); q.addColorStop(0, 'rgba(36,16,14,.78)'); q.addColorStop(0.5, 'rgba(44,20,18,.34)'); q.addColorStop(1, 'rgba(50,24,20,0)'); g.fillStyle = q; g.fillRect(0, 0, N, C);
    return tex(c); }); }
  function eyeGeo(near) { return once('eyeg' + near, function () {
    var th = near ? [0, 7, 14, 20, 24, 28, 33, 42, 56, 72, 92] : [0, 16, 28, 50, 90], nu = near ? 24 : 12, P = [], U = [], I = [], i, j; th.forEach(function (d) { var a = d * PI / 180, r = EYE_R + (d < 28 ? 0.95 * (1 - d * d / 784) : 0); for (i = 0; i <= nu; i++) { var b = i / nu * 2 * PI, x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b); var rr = r * (1 + (x < 0 ? 0.28 : 0.13) * ss(25, 58, d) * Math.cos(b) * Math.cos(b)); P.push(x * rr, y * rr, Math.cos(a) * rr); U.push(0.5 + x * 0.5, 0.5 + y * 0.5); } });
    for (j = 0; j < th.length - 1; j++) for (i = 0; i < nu; i++) { var k = j * (nu + 1) + i; I.push(k, k + nu + 1, k + nu + 2); if (j) I.push(k, k + nu + 2, k + 1); } return geo(P, U, I); }); }
  function geo(P, U, I, C, N) { var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); if (C) g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); if (N) g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); else g.computeVertexNormals(); return g; }

  // ───────── 속눈썹(눈꺼풀을 따라 움직인다) · 눈물언덕 ─────────
  function lashTex() { return once('lash', function () { var W = 256, H = 64, c = cv(W, H), g = c.getContext('2d'), r = rng(8), i; g.lineCap = 'round'; for (i = 0; i < 46; i++) { var x = (i + 0.3 + r() * 0.5) / 46 * W, l = H * (0.62 + r() * 0.32), d = (x / W - 0.38) * 26; for (var k = 0; k < 3; k++) { g.strokeStyle = 'rgba(14,8,8,.95)'; g.lineWidth = [2.6, 1.9, 1.1][k]; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + d * 0.25, H - l * [0.2, 0.35, 0.5][k], x + d * [0.3, 0.6, 1][k], H - l * [0.35, 0.68, 1][k]); g.stroke(); } } g.fillStyle = 'rgba(14,8,8,.9)'; g.fillRect(0, H - 9, W, 9); return tex(c); }); }
  function lashGeo(F) {
    var P = F.P, n = 14, pos = [], uv = [], idx = [], s, i, j, L = P.lash; for (s = -1; s <= 1; s += 2) { var b = pos.length / 3; for (i = 0; i <= n; i++) { var t = i / n, x = mix(F.xm + 1.6, F.xl + 0.2, t), y = F.lidU(x), dx = (x - F.ex) / 17.2, z = F.ez + (EYE_R + 1.9) * Math.sqrt(Math.max(0, 1 - dx * dx - y * y / 228)), l = L * (0.35 + 0.65 * ss(0, 0.55, t)) * (1 - 0.25 * ss(0.9, 1, t)), ox = (t - 0.35) * 0.5; [[-0.25, 0.1, 0.0], [0.15, 0.55, 0.5], [0.95, 0.80, 1]].forEach(function (q) { pos.push(s * (x + ox * l * q[2]), y + q[0] * l * 0.55 - 0.15, z + q[1] * l * 0.8); uv.push(s > 0 ? t : t, q[2]); }); } for (i = 0; i < n; i++) for (j = 0; j < 2; j++) { var k = b + i * 3 + j; if (s > 0) idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4); else idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } }
    var g = geo(pos, uv, idx); g.N0 = g.attributes.normal.array; morphLash(g, F, n); return g;
  }
  function carGeo(F) { var P = [], I = [], C = [], s, i, j; for (s = -1; s <= 1; s += 2) { var b = P.length / 3, cx = F.xm + 2.0, cy = F.canY(F.xm) - 0.1; for (j = 0; j <= 6; j++) for (i = 0; i <= 8; i++) { var a = i / 8 * 2 * PI, e = j / 6 * PI / 2, r = Math.cos(e); P.push(s * (cx + Math.cos(a) * r * 4.6), cy + Math.sin(a) * r * 2.9, F.ez + 6.2 + Math.sin(e) * 1.6 + Math.cos(a) * r * 2.6); C.push(0.40, 0.15 , 0.125); } for (j = 0; j < 6; j++) for (i = 0; i < 8; i++) { var k = b + j * 9 + i; if (s > 0) I.push(k, k + 1, k + 9, k + 1, k + 10, k + 9); else I.push(k, k + 9, k + 1, k + 1, k + 9, k + 10); } } return geo(P, null, I, C); }
  function morphLash(g, F, n) { var M = moves(F), P = g.attributes.position.array, N = P.length / 3, mp = [], mn = []; M.forEach(function (f, q) { var D = new Float32Array(N * 3), i; for (i = 0; i < N; i++) { var t = Math.floor(i / 3) * 3, tt = (Math.floor(i / 3) % (n + 1)) / n, x = mix(F.xm + 1.6, F.xl + 0.2, tt), y = F.lidU(x), d = f(x, y, P[t * 3 + 2]); if (d) { D[i * 3] = (P[i * 3] < 0 ? -1 : 1) * d[0]; D[i * 3 + 1] = d[1] - (q === 0 ? (i % 3) * 0.9 : 0); D[i * 3 + 2] = d[2]; } } mp.push(new T3.BufferAttribute(D, 3)); mn.push(new T3.BufferAttribute(new Float32Array(N * 3), 3)); }); g.morphAttributes.position = mp; g.morphAttributes.normal = mn; g.morphTargetsRelative = true; }

  // ───────── 귀 ─────────
  function earParts(F, near, pos, nor, uv, idx) {
    var P = F.P, nu = near ? 26 : 12, rs = near ? [0, 0.22, 0.40, 0.52, 0.64, 0.76, 0.86, 0.95, 1.0, 0.92, 0.66] : [0, 0.45, 0.72, 0.92, 1.0, 0.7], hs = near ? [-5.6, -5.4, -4, -1.2, 0.8, -1.2, 1.6, 3.0, 1.2, -3.0, -7] : [-7, -4, -0.6, 2.8, 0.6, -7], s, i, j, sc = P.fem ? 0.84 : 0.91; sc *= 1 + 0.10 * ss(45, 70, P.age);
    for (s = -1; s <= 1; s += 2) { var p = [], u = [], ix = [], b = pos.length / 3, x0 = F.hw(-8) - 1.5;
      rs.forEach(function (r, j) { for (i = 0; i <= nu; i++) { var a = i / nu * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), hh = sa > 0 ? 30 : 29, ww = (ca > 0 ? 13 : 20) * (sa < 0 ? 1 - 0.24 * sa * sa : 1), Yy = sa * hh * r, Zz = ca * ww * r, h = hs[j]; if (ca > 0.2 && j > 2 && j < rs.length - 2) { var fr = ss(0.2, 0.9, ca); h = mix(h, sa > -0.3 && sa < 0.15 ? 1.6 : -1.5, fr); } if (sa < -0.75 && j > 2) h = mix(h, j > rs.length - 3 ? -3 : 1.2, ss(-0.75, -0.95, sa)); if (near && j >= 3 && j <= 5 && sa > 0.55) h -= 1.0;
        var X0 = h * 0.8 + 6.4 - Zz * 0.27 - 7.5 * ss(0.15, 0.95, ca) * ss(0.5, 1, r) - 3.5 * ss(-0.5, -1, sa) * r + 1.2 * ss(0.4, 1, r) , Y1 = Yy * 0.985 - Zz * 0.16 - 7, Z1 = Zz * 0.90 + Yy * 0.16 * -1 - 13; p.push(s * (x0 + X0 * sc), Y1 * sc, Z1 * sc); u.push(0.05 + 0.3 * i / nu, mix(0.055, 0.004, Math.min(1, j / (rs.length - 2)))); } });
      for (j = 0; j < rs.length - 1; j++) for (i = 0; i < nu; i++) { var k = j * (nu + 1) + i; if (s > 0) ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); else ix.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
      var g = geo(p, null, ix), N = g.attributes.normal.array; for (i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(N[i]); } for (j = 0; j < rs.length; j++) { var q0 = (b + j * (nu + 1)) * 3, q1 = q0 + nu * 3; for (i = 0; i < 3; i++) nor[q0 + i] = nor[q1 + i] = (nor[q0 + i] + nor[q1 + i]) / 2; } for (i = 0; i < u.length; i++) uv.push(u[i]); ix.forEach(function (v) { idx.push(v + b); }); }
  }

  // ───────── 머리카락: 두피 위의 흐름(뿌리 → 중간 → 끝)을 정하고, 속판 한 겹과 가닥 다발 여러 개를 그 흐름에 얹는다 ─────────
  var CY = 20, CZ = -10;
  function dir(az, el) { az *= PI / 180; el *= PI / 180; return [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]; }
  function slerp(a, b, t) { var d = cl(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -0.9999, 0.9999), o = Math.acos(d), s = Math.sin(o), u = Math.sin((1 - t) * o) / s, v = Math.sin(t * o) / s; return [a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v]; }
  function skull(F) {   // 방향 → 두피까지의 거리(표로 만들어 빠르게)
    var na = 19, ne = 21, T = new Float32Array(na * ne), i, j; for (j = 0; j < ne; j++) for (i = 0; i < na; i++) { var d = dir(i * 10, -60 + j * 7.5), a = 40, b = 150, k; for (k = 0; k < 11; k++) { var m = (a + b) / 2; if (F.f(d[0] * m, CY + d[1] * m, CZ + d[2] * m) < 0) a = m; else b = m; } T[j * na + i] = a; }
    return function (d) { var az = Math.abs(Math.atan2(d[0], d[2])) * 18 / PI, el = cl((Math.asin(cl(d[1], -1, 1)) * 180 / PI + 60) / 7.5, 0, ne - 1.001), i = Math.min(na - 2, az | 0), j = el | 0, u = az - i, v = el - j, k = j * na + i; return (T[k] * (1 - u) + T[k + 1] * u) * (1 - v) + (T[k + na] * (1 - u) + T[k + na + 1] * u) * v; };
  }
  function hairTex() { return once('hair', function () {   // 왼쪽 반: 촘촘한 판 · 오른쪽 반: 양옆이 성긴 다발 둘. 아래(v = 1)로 갈수록 끝이 갈라진다
    var W = 512, H = 256, c = cv(W, H), g = c.getContext('2d'), r = rng(21), i, k; g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, W / 2, H * 0.80); g.lineCap = 'butt';
    function st(x, w, v, a, l, x1) { g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')'; g.lineWidth = w; g.beginPath(); g.moveTo(x, -4); g.bezierCurveTo(x + (r() - 0.5) * 7, H * 0.3, x + (r() - 0.5) * 9, H * 0.6, x1, H * l); g.stroke(); }
    g.save(); g.beginPath(); g.rect(0, 0, W / 2, H); g.clip(); for (i = 0; i < 620; i++) { var x = r() * W / 2; st(x, 0.8 + r() * 1.5, 84 + r() * r() * 150 | 0, 0.8, 0.80 + r() * 0.2, x + (r() - 0.5) * 8); } g.restore();
    for (k = 0; k < 2; k++) { var x0 = W * (0.5 + k * 0.25), w = W * 0.25; g.save(); g.beginPath(); g.rect(x0 + 1, 0, w - 2, H); g.clip(); for (i = 0; i < 230; i++) { var q = r() + r() - 1, xx = x0 + w / 2 + q * w * 0.46, e = Math.abs(q); st(xx, 0.9 + r() * 1.5, 86 + r() * r() * 150 | 0, 0.9, (1.0 - e * 0.30) * (0.80 + r() * 0.2), x0 + w / 2 + q * w * (k ? 0.20 : 0.34) + (k ? 8 : -6)); } g.restore(); }
    var t = tex(c); t.wrapS = T3.RepeatWrapping; t.flipY = false; t.anisotropy = 8; return t; }); }
  function Hair(F, near, seed) { this.F = F; this.sk = skull(F); this.P = []; this.N = []; this.U = []; this.C = []; this.I = []; this.r = rng(seed || 3); this.near = near; }
  Hair.prototype.at = function (d, off) { var r = this.sk(d) + off; return [d[0] * r, CY + d[1] * r, CZ + d[2] * r]; };
  Hair.prototype.grid = function (fn, ns, nu, uvf, cf, bend) {   // fn(s, u) → 점. 법선은 머리 가운데에서 바깥으로(부피가 매끈하게 보인다)
    var b = this.P.length / 3, i, j; for (i = 0; i <= ns; i++) for (j = 0; j <= nu; j++) { var s = i / ns, u = j / nu, p = fn(s, u), nx = p[0], ny = Math.max(0, p[1] - CY) * 0.95 + Math.min(0, p[1] - CY) * 0.12, nz = p[2] - CZ, l; if (bend) { var q = bend(s, u); nx += q[0]; ny += q[1]; nz += q[2]; } l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; this.P.push(p[0], p[1], p[2]); this.N.push(nx / l, ny / l, nz / l); q = uvf(s, u); this.U.push(q[0], q[1]); q = cf ? cf(s, u) : 1; this.C.push(q, q, q); }
    for (i = 0; i < ns; i++) for (j = 0; j < nu; j++) { var k = b + i * (nu + 1) + j; this.I.push(k, k + 1, k + nu + 1, k + nu + 1, k + 1, k + nu + 2); }
  };
  /* 흐름 한 장: fn(s, u, lift) · o = {n 다발 수, w 다발 반너비(s), lift, ns, nu, u0, rep} */
  Hair.prototype.sheet = function (fn, o) {
    var me = this, r = this.r, q = this.near ? 1 : 0.5, ns = Math.max(3, Math.round(o.ns * q)), nu = Math.max(3, Math.round(o.nu * (this.near ? 1 : 0.6))), rep = o.rep || 3, k, n = Math.round((o.n || 0) * (this.near ? 1 : 0.35));
    if (!o.noShell) this.grid(function (s, u) { return fn(s, u, 0); }, ns, nu, function (s, u) { var x = s * rep % 2; if (x > 1) x = 2 - x; return [0.01 + 0.48 * x, u * (o.v1 || 1)]; }, function (s, u) { return (o.dark || 0.72) * (0.80 + 0.20 * ss(0, 0.3, u)); });
    for (k = 0; k < n; k++) (function () { var s0 = (k + 0.15 + r() * 0.7) / n, w = o.w * (0.7 + r() * 0.7) * (me.near ? 1 : 1.9), li = (o.lift || 2) * (0.35 + r() * 0.9), u0 = (o.u0 || 0) * r(), u1 = 1 + (o.over || 0) * (r() - 0.35), wd = (r() - 0.5) * (o.wander || 0.03), v = r() < 0.5 ? 0.5 : 0.75, tone = 1.03 + (r() - 0.5) * (o.tone || 0.20), nl = Math.max(3, Math.round((o.nl || o.nu) * (me.near ? 1 : 0.5)));
      var P = function (a, u) { var e = a * 2 - 1, tp = 1 - 0.55 * u * u; return fn(cl(s0 + wd * u + e * w * tp, 0, 1), mix(u0, u1, u), li * (1 - 0.75 * e * e) * (0.35 + 0.65 * Math.sin(PI * Math.min(1, 0.12 + u * 0.8))) - (0.8 + li * 0.5) * (1 - ss(0, 0.16, u))); };   // 뿌리는 속판 밑에서 나온다
      me.grid(P, me.near ? 2 : 1, nl, function (a, u) { return [v + 0.006 + a * 0.238, u]; }, function () { return tone; }, function (a, u) { var e = a * 2 - 1, p = P(a, u), c = P(0.5, u), f = 0.9 * Math.abs(e); return [(p[0] - c[0]) * 3.2 * f, (p[1] - c[1]) * 3.2 * f, (p[2] - c[2]) * 3.2 * f]; }); })();
  };
  Hair.prototype.build = function () { return geo(this.P, this.U, this.I, this.C, this.N); };
  // 옆·뒤 짧은 머리의 아래 끝(각도): 구레나룻 → 귀 위 → 귀 뒤 → 목덜미
  function low(a, ov) { ov = ov === undefined ? 11 : ov; a = Math.abs(a); var y = mix(18, -13, ss(46, 60, a)); y = mix(y, 1, ss(76, 82, a)); y = mix(y, ov, ss(82, 90, a)); y = mix(y, -10, ss(108, 120, a)); return mix(y, -42, ss(120, 144, a)); }
  function sides(H, t0, t1, top, n, ov) {   // 짧은 옆·뒷머리
    H.sheet(function (s, u, l) { var a = mix(46, 314, s); if (a > 180) a -= 360; var lo = low(a, ov) - 2, fr = ss(46, 62, Math.abs(a)), el = mix(mix(30, top, fr), mix(26, lo, fr), u); var d = dir(a + 5 * u * (a < 0 ? -1 : 1) * 1, el); return H.at(d, mix(t0, t1, Math.pow(u, 0.8)) * mix(0.25, 1, fr) + l * 0.6 * fr + 0.3); }, { ns: 44, nu: 6, n: n, nl: 4, w: 0.022, lift: 0.9, rep: 12, over: 0.10, dark: 0.98, u0: 0.35, wander: 0.02, tone: 0.12 });
  }
  var PARTS = {
    // 옆 가르마: 이마를 드러내고 넘긴 머리
    part: function (H, o) {
      var p = o.az || 30, dF = dir(p, 28), dB = dir(178, 58), up = o.vol || 1;
      H.sheet(function (s, u, l) { var d0 = slerp(dF, dB, s * 0.92), dm = dir(mix(-16, -187, s), mix(32, 66, ss(0, 0.8, s))), d1 = dir(mix(-62, -187, s), mix(7, 4, s)), d = slerp(slerp(d0, dm, u), slerp(dm, d1, u), u); var rt = ss(-0.03, 0.10, s); return H.at(d, 0.8 + rt * (2.7 + up * (15 * (1 - 0.35 * s)) * Math.pow(Math.sin(PI * Math.pow(u, 0.62)), 0.8)) + 4.5 * u * (1 - 0.3 * s) + l * (0.3 + 0.7 * rt)); }, { ns: 16, nu: 12, n: 40, nl: 8, w: 0.045, lift: 3.6, rep: 5, over: 0.16, wander: 0.05 });
      H.sheet(function (s, u, l) { var d0 = slerp(dF, dB, s * 0.92), dm = dir(mix(52, 187, s), mix(30, 52, s)), d1 = dir(mix(66, 187, s), mix(7, 4, s)), d = slerp(slerp(d0, dm, u), slerp(dm, d1, u), u); var rt = ss(-0.03, 0.10, s); return H.at(d, 0.8 + rt * (2.4 + up * 6.0 * Math.sin(PI * Math.pow(u, 0.7))) + 2.6 * u + l * (0.3 + 0.7 * rt)); }, { ns: 12, nu: 8, n: 22, nl: 6, w: 0.06, lift: 2.6, rep: 4, over: 0.14, wander: 0.04 });
      sides(H, 6.5, 1.3, 16, 44);
    },
    // 투블럭: 이마로 내려온 앞머리, 바짝 깎은 옆
    block: function (H, o) {
      var p = 16;
      H.sheet(function (s, u, l) { var a = mix(-184, 184, s), A = Math.min(180, Math.abs(a)), fr = 1 - ss(50, 84, A), jag = 2.4 * Math.sin(a * 0.41) + 1.6 * Math.sin(a * 0.97 + 1), sw = a > p ? 24 * ss(p, p + 16, a) : -26 * ss(p, p - 16, a), e1 = mix(11, 10 + jag + 17 * ga(a, p, 15), fr), d0 = dir(a + 10, 83), dm = dir(a + sw * 0.15 * fr, 47), d1 = dir(a + sw * fr, e1), d = slerp(slerp(d0, dm, u), slerp(dm, d1, u), u); return H.at(d, 8 + 10 * Math.sin(PI * Math.pow(u, 0.85)) + 2.6 * fr * u + l * (1 + 0.5 * fr)); }, { ns: 44, nu: 10, n: 74, nl: 7, w: 0.018, lift: 4.2, rep: 11, over: 0.20, wander: 0.030 });
      sides(H, 3.2, 0.9, 20, 30);
    },
    // 단정하게 짧은 머리
    crop: function (H, o) {
      H.sheet(function (s, u, l) { var a = mix(-180, 180, s), A = Math.abs(a), fr = 1 - ss(44, 66, A), e1 = mix(8, 30 - 2 * Math.sin(a * 0.2), fr), d0 = dir(150, 74), d1 = dir(a, e1), d = slerp(d0, d1, u); return H.at(d, (o.vol || 1) * (5.5 + 5.5 * Math.sin(PI * Math.pow(u, 1.3)) + 2.8 * fr * u) + l * 0.8); }, { ns: 40, nu: 8, n: 84, nl: 5, w: 0.016, lift: 2.6, rep: 11, over: 0.07, u0: 0.5, wander: 0.015 });
      sides(H, 5.2, 1.2, 15, 44);
    },
    // 모자 아래로 보이는 짧은 머리
    capm: function (H, o) { sides(H, o.thin ? 2.6 : 3.6, o.thin ? 0.8 : 1.2, 18, 52, 5); },
    // 뒤로 넘겨 낮게 묶은 머리
    bun: function (H, o) {
      var K1 = dir(180, -17), cap = o.cap, hl = function (a) { var y = mix(31, 24, ss(15, 52, a)); y = mix(y, 6, ss(50, 68, a)); y = mix(y, -8, ss(68, 78, a)); y = mix(y, 6, ss(80, 92, a)); y = mix(y, -14, ss(106, 124, a)); return mix(y, -44, ss(124, 150, a)); };
      [-1, 1].forEach(function (g) { H.sheet(function (s, u, l) { var a = cap ? mix(52, 184, s) : mix(-3, 184, s), e = hl(a); if (cap) { var t = ss(0.28, 0.40, s) ; e = s < 0.28 ? mix(19, -4, ss(0.04, 0.26, s)) : mix(e, Math.max(e, 12), t * (1 - ss(0.40, 0.5, s))); } var d = slerp(dir(a * g, e), K1, u); if (cap && u < 0.5) { var my = 0.33; if (d[1] > my) d[1] = my; } return H.at(d, (cap ? 1.4 : 1.2) + (cap ? 4.2 : 7.5) * Math.sin(PI * Math.pow(u * 0.95, 0.75)) + l * 0.7); }, { ns: 20, nu: 12, n: 30, nl: 9, w: 0.030, lift: 1.9, rep: 7, v1: 0.78, wander: 0.02 }); });
      if (cap) [-1, 1].forEach(function (g) { H.sheet(function (s, u, l) { var d = slerp(dir(mix(74, 184, s) * g, 17), K1, u * 0.96); return H.at(d, 1.6 + 3.6 * Math.sin(PI * Math.pow(u, 0.8)) + l * 0.6); }, { ns: 14, nu: 8, n: 16, nl: 7, w: 0.05, lift: 1.5, rep: 5, v1: 0.78, wander: 0.02, tone: 0.2 }); });
      var c = H.at(K1, 12); if (o.tail) { H.sheet(function (s, u, l) { var a = s * 2 * PI, r = (6 + 17 * Math.pow(Math.sin(PI * Math.pow(u, 0.55)), 0.9)) * (1 - 0.35 * u) + l; return [c[0] + Math.sin(a) * r * 1.05, c[1] + 6 - 176 * u + Math.cos(a) * 4, c[2] - 6 - 20 * Math.sin(PI * Math.min(1, u * 1.5) * 0.5) + 14 * u + Math.cos(a) * r * 0.8]; }, { ns: 14, nu: 12, n: 20, nl: 8, w: 0.06, lift: 3.5, rep: 4, over: 0.10, wander: 0.05 }); H.band = [c[0], c[1] + 5, c[2] - 3, 7.5]; }
      else { var R = 21; H.sheet(function (s, u, l) { var a = s * 2 * PI, b = u * PI * 0.97, rr = R * (1 + 0.06 * Math.cos(3 * (a + b * 1.6))) + l * 0.6, m = Math.sin(b) * rr, q = a + b * 1.3; return [c[0] + Math.cos(q) * m * 1.10, c[1] - 2 + Math.sin(q) * m * 0.95, c[2] - Math.cos(b) * rr * 0.78 - 5]; }, { ns: 16, nu: 10, n: 12, nl: 8, w: 0.06, lift: 2, rep: 6, v1: 0.78, wander: 0.10 }); }
    },
    // 단발
    bob: function (H, o) { drop(H, o, -116, 0, -26); if (o.bang) bang(H); },
    // 어깨 아래로 내려오는 굵은 물결
    wave: function (H, o) { drop(H, o, -226, 1, -14); }
  };
  // 이마를 가볍게 덮는 앞머리(끝이 살짝 안으로 말린다)
  function bang(H) { H.sheet(function (s, u, l) { var a = mix(-46, 46, s), e1 = 15.5 - 7 * Math.pow(Math.abs(a) / 46, 2) + 1.3 * Math.sin(a * 0.9), d = slerp(dir(a * 0.45 - 4, 74), dir(a, e1), Math.pow(u, 0.9)); return H.at(d, 9 + 9.5 * Math.sin(PI * Math.pow(u, 0.72)) + 1.5 * u + l * 0.9); }, { ns: 20, nu: 9, n: 44, nl: 7, w: 0.030, lift: 2.2, rep: 6, over: 0.05, wander: 0.02, noShell: false }); }
  function drop(H, o, yb, wave, p) {
    var dF = dir(p, 29), dB = dir(178, 62);
    [-1, 1].forEach(function (g) { H.sheet(function (s, u, l) {
      var d0 = slerp(dF, dB, s * 0.90), a1 = mix(70, 187, s), d1 = dir(a1 * g, -4), dm = dir(mix(36, 187, s) * g, mix(26, 50, ss(0, 0.8, s))), uk = 0.50, th, q, w;
      if (u < uk) { q = u / uk; var d = slerp(slerp(d0, dm, q), slerp(dm, d1, q), q); th = 3 + 12 * Math.sin(PI * 0.5 * Math.pow(q, 0.7)) + 5 * Math.sin(PI * q) * (1 - s * 0.4); var rt = ss(-0.03, 0.10, s); return H.at(d, mix(0.8 + 14 * q * q, th, rt) + l * (0.3 + 0.7 * rt)); }
      q = (u - uk) / (1 - uk); var e = H.at(d1, 15 + l), y = mix(e[1], yb + (wave ? 26 * (1 - ss(0, 0.5, s)) : 7 * ga(s, 0, 0.3)) + 5 * Math.sin(s * 23), q), fl = 1 + (wave ? 0.10 * q : -0.03 * q + 0.07 * Math.sin(PI * q) - 0.20 * ss(0.72, 1.05, q)), ph = s * 9 + q * 9.5; w = wave ? 9 * Math.sin(ph) * ss(0.05, 0.4, q) : 0;
      var fx = e[0] * fl, fz = (e[2] - CZ) * fl + CZ; if (wave) { var fw = 1 - ss(0.12, 0.34, s); fz += ss(0.35, 0.9, q) * (fw * 62 - (1 - fw) * 26); fx *= 1 - 0.16 * fw * q; } else fz += 5 * (1 - s) * q; var rl = Math.hypot(fx, fz - CZ) || 1; return [fx + fx / rl * w, y, fz + (fz - CZ) / rl * w]; }, { ns: 20, nu: 16, n: 40, nl: 13, w: 0.036, lift: 4.0, rep: 6, over: 0.05, wander: 0.05 }); });
  }

  // 머리선: 두피에 비치는 짧은 머리(옆 · 구레나룻 · 이마선)
  function hairline(kind, capped) { return function (g, N, X, Y, c, r) {
    var i, j, man = /part|block|crop|capm/.test(kind), q, sb = man ? -15 : 2, fade = kind === 'block' ? 0.75 : 1, L = [[0, 67], [20, 66.4], [38, 64], [51, 59], [58.5, 50], [62.4, 36], [64.2, 16], [65.0, sb], [67.6, sb + 1], [68.9, 2], [70.2, 10], [72.6, 8], [74.4, -18], [75.6, -42], [84, -44]], f = curve(L.map(function (p) { return p; }));
    if (capped) { q = g.createLinearGradient(0, Y(46), 0, Y(27)); q.addColorStop(0, 'rgba(40,24,20,.66)'); q.addColorStop(1, 'rgba(60,34,28,0)'); g.fillStyle = q; g.fillRect(0, 0, N, Y(27)); }
    for (j = 0; j < 12; j++) { var o = 7 - j * 0.85, sx = 1.3 - j * 0.17; g.fillStyle = rgba(c, (0.03 + j * 0.014) * fade); g.beginPath(); g.moveTo(-9, -9); for (i = -84; i <= 84; i += 0.7) g.lineTo(X(i), Y(f(Math.min(84, Math.abs(i) + (Math.abs(i) > 40 && Math.abs(i) < 69 ? sx : 0))) - o)); g.lineTo(N + 9, -9); g.closePath(); g.fill(); }
    if (capped) return; var n = N > 600 ? 460 : 200; g.lineWidth = 0.6 * N / 1024 + 0.2;
    for (i = 0; i < n; i++) { var x = (r() - 0.5) * 118, y = f(Math.abs(x)) + 4 - r() * 7.5; g.strokeStyle = rgba(c, 0.22 + r() * 0.34); g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x + x * 0.05 + (r() - 0.5) * 2), Y(y + 6)); g.stroke(); }
    if (kind === 'block') { q = g.createLinearGradient(0, Y(56), 0, Y(24)); q.addColorStop(0, 'rgba(60,34,28,.5)'); q.addColorStop(1, 'rgba(60,34,28,0)'); g.fillStyle = q; g.fillRect(0, 0, N, Y(24)); } }; }

  // ───────── 사람 목록 ─────────
  var SK = { light: [226, 182, 154], mid: [214, 168, 138], warm: [204, 156, 124], tan: [188, 140, 108] }, BL = [30, 22, 20], BR = [62, 40, 30], GY = [92, 88, 88];
  var BM = { x0: 11.5, x1: 48.5, w: 7.0, y: -1.2, arch: 1.0, up: 3.0, drop: 2.6, d: 1.05 }, BF = { x0: 12.5, x1: 48, w: 4.9, y: 0.4, arch: 1.7, up: 2.2, drop: 3.6, d: 0.78 };
  var PRE = {
    M1: { name: '단정한 20대 후반', age: 28, skin: SK.light, hair: 'part', lid: 0.8, brows: {}, nb: 0.1, nw: 0.96, jaw: -2.5, chinW: -1, fat: 0.35, eyeH: 10.9, mw: 24.5, ut: 1, lt: 1, beard: 0.45, seed: 11, moles: [[-27, -47, 0.55]] },
    M2: { name: '듬직한 40대', age: 45, skin: SK.warm, hair: 'crop', w: 1.05, jaw: 5.5, chinW: 5, fat: 0.45, lid: 0.45, eyeH: 9.0, tilt: 0.9, nw: 1.13, nb: 0.2, nt: -0.8, cheek: 0.8, brows: { w: 8.0, d: 1.1, y: -0.6, arch: 0.4 }, mw: 26.5, ut: 0.82, lt: 0.95, low: 0.95, beard: 0.95, neck: 1.05, seed: 22 },
    M3: { name: '날렵한 30대', age: 33, skin: SK.mid, hair: 'block', w: 0.955, jaw: -4.5, gonY: 2, chinZ: 1.2, chinW: -2, lid: 0.12, eyeH: 9.0, eyeW: 31.4, tilt: 3.6, nb: 1.1, nw: 0.92, cheek: 1.45, fat: -0.3, low: 0.95, brows: { w: 5.4, up: 4.0, arch: 0.3, drop: 2.0 }, beard: 0.6, seed: 33, moles: [[22, -60, 0.6]] },
    F1: { name: '또렷한 20대 후반', fem: 1, age: 27, skin: SK.light, hair: 'bun', lid: 1, eyeH: 12.0, eyeW: 32.6, shadow: 0.5, liner: 0.7, lipC: [204, 102, 100], seed: 44 },
    F2: { name: '부드러운 30대', fem: 1, age: 33, skin: SK.light, hair: 'bun', w: 0.985, fat: 1.5, jaw: -2, chin: -5, low: 0.87, lid: 0.5, eyeH: 11.5, tilt: 0.5, sal: 1, nw: 0.94, nl: -3, brows: { arch: 0.7, w: 4.8, up: 0.2 }, shadow: 0.35, liner: 0.35, lipC: [206, 118, 108], seed: 55, moles: [[15, -56, 0.5]] },
    F3: { name: '야무진 40대 초반', fem: 1, age: 41, skin: SK.mid, hair: 'bun', w: 0.94, jaw: -3, cheek: 1.25, fat: 0, low: 0.925, lid: 0.8, eyeH: 10.6, tilt: 3.8, nb: 0.5, brows: { arch: 2.8, w: 4.2, up: 2.4 }, shadow: 0.5, liner: 0.6, lipC: [192, 94, 92], seed: 66 },
    D1: { name: '운전자 50대 남', age: 55, skin: SK.warm, hair: 'part', w: 1.04, jaw: 2, fat: 0.9, lid: 0.5, eyeH: 8.5, nw: 1.12, brows: { d: 0.85 }, hairC: [52, 46, 45], ut: 0.85, beard: 0.9, neck: 1.05, seed: 77, vol: 0.75 },
    D2: { name: '운전자 30대 여', fem: 1, age: 34, skin: SK.mid, hair: 'bob', bang: 1, lid: 0.85, w: 0.955, fat: 0.4, lipC: [198, 106, 98], shadow: 0.4, liner: 0.4, hairC: [44, 29, 24], seed: 88 },
    P1: { name: '보행자 청년 남', age: 23, skin: SK.light, hair: 'part', vol: 1.1, lid: 0.35, w: 0.985, fat: 0.5, jaw: -2.5, brow: 0.7, nb: 0, beard: 0.25, hairC: [52, 34, 26], brows: { w: 5.6, d: 0.9 }, seed: 99 },
    P2: { name: '보행자 청년 여', fem: 1, age: 23, skin: SK.light, hair: 'wave', lid: 0.95, eyeH: 12.0, sal: 1, fat: 0.8, w: 0.94, lipC: [216, 120, 114], shadow: 0.35, liner: 0.5, hairC: [78, 48, 34], brows: { arch: 1.0, d: 0.66 }, seed: 101 },
    O1: { name: '어르신 60대 남', age: 67, skin: SK.tan, hair: 'part', w: 1.0, lid: 0.3, eyeH: 7.9, nw: 1.12, nl: 2, brows: { d: 0.7, drop: 4.2 }, browC: [96, 90, 88], hairC: [150, 148, 148], ut: 0.72, lt: 0.8, beard: 0.7, seed: 111, vol: 0.55 },
    O2: { name: '어르신 60대 여', fem: 1, age: 65, skin: SK.mid, hair: 'bob', lid: 0.5, eyeH: 9.8, w: 0.975, fat: 0.8, nw: 1.0, lipC: [184, 92, 86], hairC: [182, 178, 176], brows: { d: 0.6, arch: 2.0 }, seed: 121 },
    M4: { name: '젊은 순경', alias: 'P1' }
  };
  PRE.P3 = Object.assign({}, PRE.F1, { name: '보행자 20대 여(단발)', hair: 'bob', hairC: [58, 38, 30], seed: 131 }); PRE.P4 = Object.assign({}, PRE.F2, { name: '보행자 30대 여(긴 머리)', hair: 'wave', hairC: [46, 32, 27], seed: 141 });   // 모자 없는 경찰관 얼굴은 평상복에 어울리는 머리로
  function params(pre, over) { var o = PRE[pre] || PRE.M1; if (o.alias) o = PRE[o.alias]; var b = o.fem ? FEMALE : MALE, P = Object.assign({}, b, { skin: SK.mid, hairC: BL, browC: null, lipC: o.fem ? [204, 112, 104] : [178, 118, 102], lash: o.fem ? 6.8 : 3.2, iris: [66, 38, 22], shadow: 0, liner: 0, hair: o.fem ? 'bob' : 'part', seed: 7 }, o, over || {}); P.brows = Object.assign({}, o.fem ? BF : BM, o.brows || {}, (over || {}).brows || {}); if (!P.browC) P.browC = P.hairC.map(function (v) { return Math.round(v * 0.8 + 8); }); P.id = pre; return P; }

  // ───────── 재질 ─────────
  var LK = function () { return TG.RealLook; }, NE = 'totalEmissiveRadiance += diffuseColor.rgb * rNight * ';
  function lit(p, x) { var L = LK(), m; if (L && L.U && L.renderer) m = L.mat(p, x); else { var q = {}; for (var k in p) if (!/roughness|metalness|envMap|normal/.test(k)) q[k] = p[k]; if (p.morphNormals) q.morphNormals = true; m = new T3.MeshLambertMaterial(q); } return m; }
  // 살결: 땀구멍 높낮이 · 이마와 코는 조금 번들 · 빛이 살 속으로 번지는 느낌(그늘 경계가 붉게, 귀는 빛이 비친다)
  var SKX = { key: 'krSkin', fp: 'uniform sampler2D rPore; float kOil; float kLip;\n',
    fr: 'kLip = smoothstep(0.10, 0.22, (diffuseColor.r - diffuseColor.g) / max(diffuseColor.r, 0.02) - 0.28) * step(abs(vUv.x - 0.5), 0.17) * step(abs(vUv.y - 0.398), 0.032); vec2 kq = (vUv - vec2(0.5, 0.90)) / vec2(0.19, 0.085); kOil = exp(-dot(kq, kq)); kq = (vUv - vec2(0.5, 0.60)) / vec2(0.055, 0.11); kOil = max(kOil, exp(-dot(kq, kq))); float pz = texture2D(rPore, vUv * vec2(9.0, 13.0)).b; roughnessFactor = mix(0.56, 0.40, kOil) + (1.0 - pz) * 0.5; roughnessFactor = mix(roughnessFactor, 0.44, kLip);',
    fn: 'vec3 pN = texture2D(rPore, vUv * vec2(9.0, 13.0)).xyz * 2.0 - 1.0; pN.xy *= 0.20 * (1.0 - 0.6 * kLip) * (1.0 - smoothstep(0.30, 0.37, abs(vUv.x - 0.5))); normal = perturbNormal2Arb(-vViewPosition, normal, pN, faceDirection);', fe: NE + '0.46;',
    fa: 'reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * 1.9 + diffuseColor.rgb * vec3(0.17, 0.175, 0.185) * (1.0 - 0.85 * rNight);\n#if NUM_DIR_LIGHTS > 0\n { vec3 kL = directionalLights[0].direction; vec3 kG = normalize(vNormal) * faceDirection; float nl = dot(kG, kL); float w = clamp((nl + 0.38) / 1.38, 0.0, 1.0) - clamp(nl, 0.0, 1.0); float ear = smoothstep(0.066, 0.058, vUv.y); vec3 sss = vec3(0.34, 0.095, 0.045) * w + ear * vec3(0.05, 0.012, 0.006) * clamp(0.35 - nl, 0.0, 1.0); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * sss * mix(0.35, 1.0, rSunV); float kf = pow(1.0 - saturate(dot(kG, geometry.viewDir)), 3.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.10, 0.035, 0.02) * kf; }\n#endif\n' };
  var HRX = { key: 'krHair', fn: 'vec3 kD = vec3(0.0); normal = normalize(vNormal); {  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); kD = -q0 * s1.x + q1 * s0.x; kD = normalize(kD + vec3(1e-5)); float st = texture2D(map, vUv).g - 0.35; if (dot(normal, normalize(vViewPosition)) < 0.0) diffuseColor.rgb *= 0.70; vec3 sd = normalize(cross(kD, normal)); normal = normalize(normal + sd * st * 0.35); }', fe: NE + '0.34;',
    fa: 'if (dot(normal, normalize(vViewPosition)) < 0.0) { reflectedLight.indirectSpecular *= 0.05; reflectedLight.directDiffuse *= 0.55; }\n#if NUM_DIR_LIGHTS > 0\n { vec3 kH = normalize(directionalLights[0].direction + geometry.viewDir); float st = texture2D(map, vUv).g - 0.3; vec3 kT = normalize(kD + normal * (st * 0.5 - 0.10)); float th = dot(kT, kH), sn = sqrt(max(0.0, 1.0 - th * th)); vec3 kT2 = normalize(kD + normal * (st * 0.5 + 0.16)); float th2 = dot(kT2, kH), sn2 = sqrt(max(0.0, 1.0 - th2 * th2)); float fc = clamp(dot(normal, directionalLights[0].direction) * 1.3 + 0.25, 0.0, 1.0) * rSunV; reflectedLight.directSpecular += directionalLights[0].color * fc * (pow(sn, 90.0) * 0.030 + pow(sn2, 24.0) * (diffuseColor.rgb * 0.55 + 0.004)) * (0.5 + st); }\n#endif\n' };
  var MAT = {};
  function mats(P, F, N) {
    var k = P.key + N; if (MAT[k]) return MAT[k]; var q = MAT[k] = {}, sk = tex(skinTex(P, F, N)); sk.anisotropy = 8; q.map = sk;
    q.skin = lit({ map: sk, color: new T3.Color(0.47, 0.455, 0.455), normalMap: wrinkles(P, F), normalScale: new T3.Vector2(1, 1), roughness: 0.55, envMapIntensity: 0.85, morphTargets: true, morphNormals: true }, Object.assign({ un: { rPore: { value: pores() } } }, SKX));
    q.eye = once('mEye' + P.iris.join() + Math.round(ss(40, 70, P.age) * 2), function () { return lit({ map: eyeTex(P), roughness: 0.09, envMapIntensity: 0.42, color: new T3.Color(0.60, 0.575, 0.565) }, { key: 'krEye', fe: NE + '0.30;', fa: '{ vec3 kr = reflect(-geometry.viewDir, normal); float ke = dot(reflectedLight.indirectDiffuse, vec3(0.33)) / max(dot(diffuseColor.rgb, vec3(0.33)), 0.01); float c1 = smoothstep(0.962, 0.985, dot(kr, normalize(vec3(-0.34, 0.50, 0.80)))), c2 = smoothstep(0.985, 0.996, dot(kr, normalize(vec3(0.40, -0.34, 0.85)))); reflectedLight.directSpecular += vec3(0.96, 0.98, 1.0) * ke * (c1 * 1.1 + c2 * 0.22); }' }); });
    q.lash = once('mLash', function () { return lit({ map: lashTex(), transparent: true, depthWrite: false, side: T3.DoubleSide, roughness: 0.9, envMapIntensity: 0.2, morphTargets: true, morphNormals: true }, { key: 'krLash' }); });
    var hc = new T3.Color().setRGB(P.hairC[0] / 255, P.hairC[1] / 255, P.hairC[2] / 255).convertSRGBToLinear(); q.hair = once('mHair' + P.hairC.join(), function () { return lit({ map: hairTex(), color: hc.clone().multiplyScalar(2.6), vertexColors: true, alphaTest: 0.42, side: T3.DoubleSide, roughness: 0.62, envMapIntensity: 0.22 }, HRX); });
    q.inn = once('mInn', function () { return lit({ vertexColors: true, roughness: 0.35, envMapIntensity: 0.3, side: T3.DoubleSide }, { key: 'krInn' }); }); return q;
  }

  // 입 안: 윗니 한 줄 · 어두운 속
  function innerGeo(F) {
    var P = [], C = [], I = [], i, j, n = 14, w = F.P.mw - 3, c = function (r, g, b) { C.push(r, g, b); }, pz = function (x) { return 84.5 - x * x * 0.022; }; for (i = 0; i <= n; i++) { var x = mix(-w, w, i / n), m = F.lipM(x), k = 0.44 - 0.24 * Math.abs(x) / w; [[m + 2.5, 0], [m - 2.6, 1]].forEach(function (q) { P.push(x, q[0], pz(x) - 2.6); c(k, k * 0.95, k * 0.86); }); } for (i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    var b = P.length / 3; for (i = 0; i <= n; i++) { x = mix(-w - 1, w + 1, i / n); [5, -4, -13].forEach(function (d) { P.push(x, -70 + d, pz(x) - 7 - (d < 0 ? 0 : 3)); c(0.045, 0.010, 0.010); }); } for (i = 0; i < n; i++) for (j = 0; j < 2; j++) { var k2 = b + i * 3 + j; I.push(k2, k2 + 1, k2 + 3, k2 + 1, k2 + 4, k2 + 3); } return geo(P, null, I, C);
  }

  // ───────── 얼굴 하나 짓기(같은 얼굴은 한 번만) ─────────
  var BUILT = {};
  function build(P, near) {
    var k = P.key + (near ? 'n' : 'm'); if (BUILT[k]) return BUILT[k]; var t0 = Date.now(), g = headGeo(P, near), F = g.S.F; morph(g, F, g.low);
    var hid = /bob|wave/.test(P.hair), pos = Array.prototype.slice.call(g.attributes.position.array), nor = Array.prototype.slice.call(g.attributes.normal.array), uv = Array.prototype.slice.call(g.attributes.uv.array), idx = Array.prototype.slice.call(g.index.array), n0 = pos.length; if (!hid) { earParts(F, near, pos, nor, uv, idx); var h = geo(pos, uv, idx, null, nor); ['position', 'normal'].forEach(function (a) { h.morphAttributes[a] = g.morphAttributes[a].map(function (A) { var D = new Float32Array(pos.length); D.set(A.array); var B = new T3.BufferAttribute(D, 3); B.name = A.name; return B; }); }); h.morphTargetsRelative = true; h.N0 = g.N0; g = h; }
    var H = new Hair(F, near, P.seed); (PARTS[P.hairK] || PARTS.part)(H, { cap: P.cap, tail: P.hair === 'tail', vol: P.vol, bang: P.bang, thin: P.hair === 'block' });
    var o = { F: F, car: carGeo(F), head: g, hair: H.build(), lash: lashGeo(F), inn: innerGeo(F), band: H.band }; if (P.cap) { var A0 = g.attributes.position.array; for (var z = 1; z < A0.length; z += 3) if (A0[z] > 52) A0[z] = 52 + (A0[z] - 52) * 0.58; }   // 모자 속 정수리는 눌러 둔다
    warp(g, P.low); warp(o.hair, P.low); warp(o.inn, P.low); o.tris = { head: g.index.count / 3, hair: o.hair.index.count / 3, eyes: eyeGeo(near).index.count / 3 * 2, lash: o.lash.index.count / 3, inner: o.inn.index.count / 3 }; o.tris.all = o.tris.head + o.tris.hair + o.tris.eyes + o.tris.lash + o.tris.inner; o.ms = Date.now() - t0; return (BUILT[k] = o);
  }
  function warp(g, k) { if (k === 1) return; var A = g.attributes.position.array, M = g.morphAttributes.position, i; for (i = 1; i < A.length; i += 3) if (A[i] < -48) { if (M) M.forEach(function (m) { m.array[i] *= k; }); A[i] = -48 + (A[i] + 48) * k; } }   // 코 아래 길이(짧을수록 앳되다)
  function resolve(pre, over) { var P = params(pre, over); P.hairK = P.cap ? (P.fem ? 'bun' : 'capm') : P.hair === 'tail' ? 'bun' : P.hair; if (P.cap && P.fem && P.hair !== 'bun') P.hair = 'bun'; P.hairline = hairline(P.hairK, P.cap); P.key = [pre, P.hair, P.cap ? 1 : 0, JSON.stringify(over || {})].join('|'); return P; }
  function group(P, near) {   // 얼굴 묶음(mm → m 는 부르는 쪽에서 배율로)
    var B = build(P, near), M = mats(P, B.F, near && K.tex !== 512 ? 1024 : 512), G = new T3.Group(), hd = new T3.Mesh(B.head, M.skin), ha = new T3.Mesh(B.hair, M.hair), la = new T3.Mesh(B.lash, M.lash), inn = new T3.Mesh(B.inn, M.inn), ey = [], all = [hd, ha, inn]; if (near) all.push(new T3.Mesh(B.car, M.inn));
    [-1, 1].forEach(function (s) { var e = new T3.Mesh(eyeGeo(near), M.eye); e.position.set(s * B.F.ex, 0, B.F.ez); e.scale.x = s; ey.push(e); all.push(e); }); all.push(la); la.renderOrder = 2; hd.castShadow = ha.castShadow = true; hd.receiveShadow = ha.receiveShadow = true; ey.forEach(function (e) { e.receiveShadow = true; }); inn.visible = false;
    if (B.band) { var bd = new T3.Mesh(once('bandg', function () { return new T3.TorusGeometry(1, 0.34, 8, 18); }), once('bandm', function () { return lit({ color: new T3.Color(0x1a1a22).convertSRGBToLinear(), roughness: 0.7 }, { key: 'std' }); })); bd.scale.setScalar(B.band[3]); bd.position.set(B.band[0], B.band[1], B.band[2]); bd.rotation.x = 1.1; all.push(bd); }
    all.forEach(function (m) { m.frustumCulled = false; G.add(m); }); G.userData = { head: hd, hair: ha, lash: la, inn: inn, eyes: ey, B: B }; return G;
  }

  // ───────── 사람에게 입히기 ─────────
  /* TG.FaceKR.dress(사람, {preset, data, …값 덮어쓰기}) — 사람 = RealPeople 의 Man 이나 {g, B, R}. 몸·옷·모자는 그대로 두고 머리·목만 바꾼다
     가까이(3.2m 안) 촘촘한 얼굴 → 12m(컴퓨터는 19m) 안 가벼운 얼굴 → 그보다 멀면 옛 머리. 거리는 화각까지 셈한다(망원이면 멀어도 가까운 얼굴) */
  var CAP = { crown: 1, band: 1, checker: 1, visor: 1, cord: 1, stud: 1, badge: 1 }, GEOS = {}, queue = [], tick0 = -1, V = null, Q0 = null;
  function lin(c) { return new T3.Color(c[0] / 255, c[1] / 255, c[2] / 255).convertSRGBToLinear(); }
  function bodyGeo(g, D, P, fit, far) {   // 옛 머리·목·머리카락을 뺀 몸(모자는 새 머리에 맞춰 줄인다) · far = 살빛만 맞춘 옛 모습
    var k = g.uuid + P.skin.join() + (far ? 'f' : fit.key); if (GEOS[k]) return GEOS[k]; var r = new T3.BufferGeometry(), n, hide = [], capR = [], i, j, top = D.bones.filter(function (b) { return b[0] === 'Head'; })[0][2][1]; for (n in g.attributes) r.setAttribute(n, n === 'color' || (n === 'position' && !far) ? g.attributes[n].clone() : g.attributes[n]);
    var C = r.attributes.color, t = lin(P.skin).multiply(new T3.Color(0.95, 0.97, 1.0)), o = new T3.Color(D.skin || 0xf9d8bb).convertSRGBToLinear(), h = lin(P.hairC), ho = new T3.Color(D.cols.hair || 0x3b2820).convertSRGBToLinear(), A = g.index.array;
    D.parts.forEach(function (p) { var nm = p[0], a = p[1], b = p[1] + p[2], v; if (/^(head|neck|hands|arms|legs)$/.test(nm) && (D.cols[nm] === undefined || D.cols[nm] === (D.skin || 0xf9d8bb))) for (v = a; v < b; v++) C.setXYZ(v, C.getX(v) * t.r / o.r, C.getY(v) * t.g / o.g, C.getZ(v) * t.b / o.b); if (nm === 'hair' && far) for (v = a; v < b; v++) C.setXYZ(v, C.getX(v) * h.r / ho.r, C.getY(v) * h.g / ho.g, C.getZ(v) * h.b / ho.b); if (/^(head|neck|hair|tie)$/.test(nm)) hide.push([a, b]); var ps = g.attributes.position, lo = 9; for (v = a; v < b; v++) lo = Math.min(lo, ps.getY(v)); if ((CAP[nm] || nm === 'piping') && lo > top + 0.12) capR.push([a, b]); });
    var last = 0, hy = D.headBox[0][1] + 0.01, PZ = g.attributes.position; D.parts.forEach(function (p) { last = Math.max(last, p[1] + p[2]); });
    var I = []; if (far) { for (i = 0; i < A.length; i += 3) if (!(A[i] >= last && A[i] < D.n && PZ.getY(A[i]) > hy && C.getY(A[i]) > 0.12)) I.push(A[i], A[i + 1], A[i + 2]); r.setIndex(I); return (GEOS[k] = r); }
    for (i = 0; i < A.length; i += 3) { if (A[i] >= last && A[i] < D.n && PZ.getY(A[i]) > hy) continue; for (j = 0; j < hide.length; j++) if (A[i] >= hide[j][0] && A[i] < hide[j][1]) break; if (j === hide.length) I.push(A[i], A[i + 1], A[i + 2]); } r.setIndex(I);
    D.parts.forEach(function (p) { if (p[0] !== 'collar' || !D.cols.collarpt) return; var X = r.attributes.position, v, a = 9, b = -9; for (v = p[1]; v < p[1] + p[2]; v++) { a = Math.min(a, X.getY(v)); b = Math.max(b, X.getY(v)); } for (v = p[1]; v < p[1] + p[2]; v++) { var k = ss(0.05, 0.85, (X.getY(v) - a) / (b - a)); X.setX(v, X.getX(v) * (1 - 0.27 * k)); X.setZ(v, -0.006 + (X.getZ(v) + 0.006) * (1 - 0.17 * k)); } });   // 옷깃 윗단을 새 목에 붙인다
    if (fit.cap) { var X = r.attributes.position, c = fit.cap; capR.forEach(function (q) { for (var v = q[0]; v < q[1]; v++) { var y = X.getY(v), w = 1 + 0.10 * ss(c.y1 - 0.004, c.y1 + 0.03, y); X.setXYZ(v, X.getX(v) * c.kx * w, c.ty + (y - c.y0) * c.ky, c.tz + (X.getZ(v) - c.z0) * c.kz * w); } }); }
    return (GEOS[k] = r);
  }
  function capFit(g, D, P, F, S, ey, z0) {   // 모자 띠의 크기를 재서 새 머리 둘레에 맞춘다
    var b = D.parts.filter(function (p) { return p[0] === 'band' && p[1] > D.parts.filter(function (q) { return q[0] === 'crown'; })[0][1]; })[0], X = g.attributes.position, lo = [9, 9, 9], hi = [-9, -9, -9], v, k; for (v = b[1]; v < b[1] + b[2]; v++) for (k = 0; k < 3; k++) { var q = X.array[v * 3 + k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); }
    return { kx: (F.hw(40) + 6.5) * S / hi[0], kz: (187 * 0.5 + 7) * S / ((hi[2] - lo[2]) / 2), ky: 0.76, y0: lo[1], y1: hi[1], ty: ey + 33 * S, z0: (hi[2] + lo[2]) / 2, tz: z0 - 9 * S };
  }
  var NAME = { officer: ['M1', 'M2', 'M3'], officerf: ['F2', 'F1', 'F3'], p_m: ['P1', 'D1', 'M1', 'M3'], p_f: ['D2', 'P2', 'P4', 'P3'], p_em: ['O1'], p_ef: ['O2'] };
  var CNT = {};   // 갈래마다 차례로: 첫 남자 경찰관은 M1, 첫 여자 경찰관은 F2(추천 얼굴)
  K.dress = function (m, o) {
    o = o || {}; var R = m.R, B = m.B || (R && R.glb.bones), g = m.g || R.group, kind = R && R.glb ? R.glb.kind : m.kind, dn = o.dataName || (TG.Humans.kinds[kind] || {}).data || 'officer', D = o.data || TG.PEOPLE_DATA[dn], ls = NAME[dn] || NAME.officer, pre = o.preset || ls[(CNT[dn] = (CNT[dn] || 0) + 1, CNT[dn] - 1) % ls.length], over = {}, k; for (k in o) if (!/^(preset|data|dataName|seed|size|near|mid|manual|lod)$/.test(k)) over[k] = o[k];
    var hasCap = D.parts.some(function (p) { return p[0] === 'crown'; }); if (hasCap) over.cap = 1; var P = resolve(pre, over), F = field(P), bone = D.bones.filter(function (b) { return b[0] === 'Head'; })[0][2], hh = D.H / (o.ratio || 7.1) * (o.size || 1), S = hh / (166 + 70 * P.low),  ey = D.H - 0.040 - 118 * S, z0 = 0.012, fit = { key: P.key + (o.size || 1) };
    if (!V) { V = new T3.Vector3(); Q0 = new T3.Vector3(); }
    var sk = [], old = []; (R && R.glb ? R.glb.root : g).traverse(function (q) { if (q.isSkinnedMesh) sk.push(q); }); var g0 = sk[0].geometry; if (hasCap) fit.cap = capFit(g0, D, P, F, S, ey, z0); var gN = bodyGeo(g0, D, P, fit, false), gF = bodyGeo(g0, D, P, fit, true);
    var faces = (m.face && m.face.length ? m.face.filter(function (q) { return !q.material.map; }) : []); if (!faces.length && R && R.glb) ['eyes', 'mouth'].forEach(function (n) { [].concat(R.parts[n] || []).forEach(function (q) { if (q.isMesh) faces.push(q); }); }); if (m.face) m.face = [];
    var H0 = B.Head.scale.clone(), HF = new T3.Vector3(0.74, 0.88, 0.80), hold = new T3.Group(); hold.scale.setScalar(S); hold.position.set(0, ey - bone[1], z0 - bone[2]); B.Head.add(hold);
    var me = { preset: pre, P: P, F: F, group: hold, lod: -1, cur: 'neutral', w: [0, 0, 0, 0], gaze: [0, 0], near: null, mid: null }, G = { 0: null, 1: null }, shut = -1, nb = 1 + Math.random() * 3, last = -1, n0 = P.fem ? 0.50 : 0.40, manual = false, tgt = { neutral: [0, n0, 0, 0], smile: [0, 0.85, 0, 0], big: [0, 1.05, 0.35, 0], talk: [0, 0.22, 0, 0], serious: [0, 0, 0, 0.9], worry: [0, 0, 0.1, 0.5], oh: [0, 0, 0.8, 0], blink: [1, 0.1, 0, 0] };
    function need(l) { if (G[l]) return true; if (queue.indexOf(l + me.id) >= 0) return false; G[l] = group(P, l === 0); hold.add(G[l]); G[l].visible = false; return true; }
    me.id = 'kr' + Math.random(); me.build = function (l) { need(l || 0); return G[l || 0]; };
    me.set = function (e) { me.cur = tgt[e] ? e : 'neutral'; }; me.look = function (x, y) { me.gaze = [cl(x || 0, -0.45, 0.45), cl(y || 0, -0.3, 0.3)]; };
    me.show = function (l) {   // 0 가까이 · 1 중간 · 2 멀리(옛 머리)
      if (me.lod === l) return; if (l < 2) need(l); me.lod = l; [0, 1].forEach(function (q) { if (G[q]) G[q].visible = q === l; }); sk.forEach(function (q) { q.geometry = l < 2 ? gN : gF; }); if (l < 2) B.Head.scale.set(1, 1, 1); else B.Head.scale.copy(HF); faces.forEach(function (f) { f.visible = l === 2; if (!f.userData.kr) { f.userData.kr = 1; f.scale.multiplyScalar(0.74); } }); if (sh) { if (l < 2) { sh.position.set(0, shN[0], shN[1]); sh.scale.set(0.70, 0.70, 0.70); } else { sh.position.set(0, 0, 0); sh.scale.set(1, 1, 1); } }
    };
    var acc = R && R.parts.acc && R.parts.acc.shades, sh = acc && acc[0], shN = [0, 0]; if (sh && D.groups.eyeL) { var ec = D.groups.eyeL.c; shN = [(ey + 1 * S - bone[1]) - (ec[1] - bone[1]) * 0.70, z0 - bone[2] + (F.ez + 17) * S - (ec[2] - bone[2] + 0.01) * 0.70]; }
    me.mapGeo = function (fn) { gN = fn(gN); gF = fn(gF); sk.forEach(function (q) { q.geometry = me.lod === 2 ? gF : gN; }); };   // 옷 색을 바꾸는 쪽(js/safe-film.js)이 쓴다
    me.apply = function () { var l = me.lod; if (l > 1 || l < 0 || !G[l]) return; var u = G[l].userData, i, w = me.w; for (i = 0; i < 4; i++) { u.head.morphTargetInfluences[i] = w[i]; u.lash.morphTargetInfluences[i] = w[i]; } u.inn.visible = w[2] > 0.04; u.eyes.forEach(function (e) { e.rotation.set(-me.gaze[1], me.gaze[0], 0); }); };
    me.step = function (t) { var dt = last < 0 || t < last ? 0.016 : Math.min(0.1, t - last), T = (tgt[me.cur] || tgt.neutral).slice(), i, k2 = 1 - Math.exp(-dt * 9); last = t; if (me.cur === 'talk') T[2] = Math.max(0, 0.34 + 0.42 * Math.sin(t * 11.3) + 0.26 * Math.sin(t * 17.9 + 1)) * (Math.sin(t * 2.1) > -0.75 ? 1 : 0.1); if (t > nb) { shut = t; nb = t + 2.4 + Math.random() * 3.6; } if (nb - t > 9) nb = t + 2; for (i = 1; i < 4; i++) me.w[i] += (T[i] - me.w[i]) * (i === 2 ? Math.min(1, dt * 22) : k2); var q = (t - shut) / 0.17, b = q >= 0 && q < 1 ? Math.sin(PI * Math.pow(q, 0.7)) : 0; me.w[0] = Math.max(b, T[0]); me.apply(); };
    me.tick = function (t) { manual = true; me.step(t); };
    me.view = function (cam, frame) { B.Head.getWorldPosition(V); cam.getWorldPosition(Q0); var d = V.distanceTo(Q0) * (cam.isPerspectiveCamera ? Math.tan(cam.fov * PI / 360) / 0.5206 : 1), q = TG.RealLook && TG.RealLook.q, a = o.near || (q === 'low' ? 0 : K.NEAR), b = o.mid || (q === 'low' ? K.MID : K.MID * 1.6), h = me.lod; var l = d < a * (h === 0 ? 1.06 : 1) ? 0 : d < b * (h === 1 || h === 0 ? 1.06 : 1) ? 1 : 2; if (l < 2 && !G[l] && !K.can(frame)) l = h < 0 ? 2 : h; me.show(l); };
    var auto = o.lod === undefined; if (auto) { var old1 = sk[0].onBeforeRender; sk[0].onBeforeRender = function (r, s, cam) { if (old1) old1.apply(this, arguments); me.view(cam, r.info.render.frame); if (!manual) { if (me.read) me.read(); me.step(performance.now() / 1000); } }; me.show(2); } else me.show(o.lod);
    m.kf = me; return me;
  };
  // 한 장면에 얼굴 하나씩만 짓는다(멎지 않게)
  K.NEAR = 3.2; K.MID = 12; K.can = function (f) { if (f === tick0) return false; tick0 = f; return true; };   // f = 그린 장면 번호
  // 본 게임의 사람(js/character.js 리그): 눈 깜빡임·말하기·웃음은 원래 몸짓 코드가 주는 값을 읽는다
  K.rig = function (R, o) {
    if (!R || !R.glb || !LK() || !LK().renderer) return null; var m = { R: R, g: R.group, B: R.glb.bones, face: null }, me = K.dress(m, o), e1 = { scale: { y: 1, setScalar: function () {} } }, e2 = { scale: { y: 1, setScalar: function () {} } }, mo = { scale: new T3.Vector3(1, 1, 1), position: new T3.Vector3() }; if (R.parts.head) R.parts.head.userData.my = 0.0001; R.parts.eyes = [e1, e2]; R.parts.mouth = mo; R.faceKR = me;
    me.read = function () { me.set(mo.scale.y > 1.05 ? 'talk' : R.smile > 0.4 ? 'smile' : 'neutral'); }; return me;
  };
  K.auto = true; K.kinds = NAME;
  K.warm = function (list, near) { list.forEach(function (q) { var P = resolve(q.preset || q, q.preset ? q : {}); mats(P, build(P, !!near).F, near ? 1024 : 512); }); };
  K.pores = pores; K.wrinkles = wrinkles; K.hairTex = hairTex; K.lashTex = lashTex; K.eyeTex = eyeTex; K.eyeGeo = eyeGeo; K.params = resolve; K.build = build; K.group = group; K.PRESETS = PRE; K.mats = mats; K.skinTex = skinTex; K.moves = moves;
  K.MALE = MALE; K.FEMALE = FEMALE; K.field = field; K.sculpt = sculpt; K.headGeo = headGeo;
  return K;
})();
