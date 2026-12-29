// 🚓 차 안 시점(v0.10.214) — 소유자 2026-12-29 「차량내부 시점 뷰가 거칠고 정교하지 못함 모두 현실적으로 바꿔주고」
//  전에는 상자를 이어 붙인 실내였다(js/vehmesh.js interior). 여기서는 대시보드 · 문 · 기둥 · 천장을 **이어진 곡면**으로 깎고, 핸들 · 손 · 거울 · 화면을 다시 만든다.
//  생김새는 요즘 쏘나타 · 아이오닉 5 의 짜임(넓은 화면 하나에 계기판과 내비 · 긴 송풍구 · 낮은 대시보드)을 닮게 그린 것이고, 제조사 로고 · 글자는 없다.
//  단속 단말 · 무전기 · 좌우 거울 화면의 자리는 게임 설계다(실제 순찰차마다 다르다).
//  좌표 = 차 좌표(+x 왼쪽 운전석 · +z 앞). 치수는 눈 자리 E 에서 잰다. 재질 셋: soft(가죽 · 우레탄) · gloss(광택 검정 · 은색) · fabric(천장 천).
TG.Cockpit = (function () {
  var C3 = {
    soft: 0x23262b, soft2: 0x34383f, low: 0x4a4e55, stitch: 0x9aa2ad, black: 0x0c0e11, gloss: 0x15181c, silver: 0x858b93, head: 0xb9b8b4, pillar: 0xa7a7a4, seat: 0x2a2d33, seat2: 0x3b3f47, carpet: 0x1a1b1e, glow: 0x2f7dff
  };
  function smooth(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  // 배치 — 종전 layout 을 읽는 곳(카메라 · 거울 · 소개 화면)이 그대로 쓰도록 같은 이름으로 돌려준다
  function layout(T) {
    var L0 = TG.vehmesh.layout(T), E = L0.eye, L = {}; for (var k in L0) L[k] = L0[k];
    L.wheel = { x: 0.38, y: E.y - 0.335, z: E.z + 0.425, tilt: -0.42, r: 0.178 };
    L.topY = E.y + 0.240; L.topZ = E.z + 0.205;   // 앞유리 윗단(천장이 시작되는 자리)
    L.clusterW = 0.288; L.clusterH = 0.108; L.clusterY = E.y - 0.292; L.clusterZ = E.z + 0.612;
    L.nav = { x: 0.062, y: E.y - 0.292, z: E.z + 0.612, w: 0.288, h: 0.108 };
    L.mdt = { x: -0.335, y: E.y - 0.262, z: E.z + 0.585, w: 0.232, h: 0.139, ry: 0.42 };
    L.roomMirror = { x: 0.0, y: E.y + 0.105, z: E.z + 0.47, ry: 0.36 };
    L.sideMirror = { x: T.w / 2 + 0.155, y: T.belt + 0.115, z: E.z + 0.93 };
    L.screen = { x: T.w / 2 - 0.235, y: E.y - 0.232, z: E.z + 0.60, w: 0.158, h: 0.095 };
    return L;
  }
  function rounded(w, h, r) {
    var s = new THREE.Shape(), a = w / 2, b = h / 2; r = Math.min(r, a, b);
    s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2, false);
    s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false); return s;
  }
  // 모서리가 둥근 판(화면 · 거울 · 단말의 몸) — 앞면은 −z(운전자 쪽)를 본다
  function slab(w, h, r, d, bev) {
    var g = new THREE.ExtrudeGeometry(rounded(w - bev * 2, h - bev * 2, Math.max(0.002, r - bev)), { depth: Math.max(0.001, d - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, bev); return g;   // z 0 ~ d
  }
  function face(w, h, r) {   // 둥근 화면 면 — uv 0~1, −z 를 본다
    var g = new THREE.ShapeGeometry(rounded(w, h, r), 8), P = g.attributes.position, U = g.attributes.uv; for (var i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / w + 0.5, P.getY(i) / h + 0.5); g.rotateY(Math.PI); return g;
  }

  // ── 재질: 가죽 결을 점마다 조금 흔들고, 밤에는 정점색이 스스로 아주 옅게 빛난다(실내등 대신) ──
  var glow = { value: 0.10 }, glowF = { value: 0.30 };
  function mat(o, grain) {
    var m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, metalness: 0, roughness: 0.85, envMapIntensity: 0.6 }, o));
    var S0 = !!(TG.Skin && TG.Skin.on), ob = m.onBeforeCompile, ok = m.customProgramCacheKey;   // 본 게임 그림층(js/skin.js)이 입힌 빛 위에 덧입힌다
    m.onBeforeCompile = function (sh, r) {
      if (ob) ob.call(m, sh, r);
      sh.uniforms.uGlow = o.side ? glowF : glow;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCk = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCk; uniform float uGlow;\nfloat ckH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat ckN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(ckH(i), ckH(i + vec3(1,0,0)), f.x), mix(ckH(i + vec3(0,1,0)), ckH(i + vec3(1,1,0)), f.x), f.y), mix(mix(ckH(i + vec3(0,0,1)), ckH(i + vec3(1,0,1)), f.x), mix(ckH(i + vec3(0,1,1)), ckH(i + vec3(1,1,1)), f.x), f.y), f.z); }')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (grain ? 'diffuseColor.rgb *= 0.88 + 0.24 * ckN(vCk * ' + grain.toFixed(1) + ');\n' : '') + 'totalEmissiveRadiance += diffuseColor.rgb * uGlow;');
    };
    m.customProgramCacheKey = function () { return 'ck' + (grain || 0) + (S0 ? ok.call(m) : ''); };
    return m;
  }
  var M = null;
  function mats() {
    return M || (M = { soft: mat({ roughness: 0.80 }, 520), gloss: mat({ roughness: 0.22, metalness: 0.35, envMapIntensity: 0.8 }), fabric: mat({ roughness: 1, envMapIntensity: 0.25, side: THREE.DoubleSide }, 900), white: new THREE.MeshStandardMaterial({ color: 0xf1f3f4, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.5 }), black: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.18, metalness: 0.3, envMapIntensity: 0.8 }), satin: new THREE.MeshStandardMaterial({ color: 0xa4aab2, roughness: 0.32, metalness: 0.7, envMapIntensity: 0.8 }) });
  }

  function lit(tex) { tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4; return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }); }   // 화면은 제 색 그대로(전에는 뿌옇게 떴다)

  // ── 실내 껍데기 ──
  var cache = {};
  function shell(T, L) {
    var key = T.w + ':' + T.l; if (cache[key]) return cache[key];
    var B = TG.CarBody, grid = B.grid, pillow = B.pillow, S = new TG.GeoBuilder(), K = new TG.GeoBuilder(), F = new TG.GeoBuilder();
    var E = L.eye, w = T.w, ey = E.y, ez = E.z, hw = w / 2, yc = L.wsBaseY - 0.018, i, j, s;
    // 대시보드 단면 [눈에서 앞으로, 눈에서 아래로, 색]
    var sec = [[0.965, yc - ey, C3.black], [0.90, yc - ey - 0.004, C3.soft], [0.82, (yc - ey) * 0.55 - 0.115, C3.soft], [0.75, -0.212, C3.soft], [0.700, -0.222, C3.soft], [0.668, -0.232, C3.soft], [0.650, -0.246, C3.soft], [0.645, -0.262, C3.soft], [0.655, -0.280, C3.black], [0.690, -0.292, C3.black], [0.700, -0.330, C3.black],
      [0.690, -0.362, C3.black], [0.649, -0.368, C3.silver], [0.641, -0.374, C3.low], [0.622, -0.392, C3.low], [0.612, -0.425, C3.low], [0.618, -0.475, C3.low], [0.640, -0.520, C3.low], [0.670, -0.548, C3.soft2], [0.720, -0.585, C3.soft2], [0.800, -0.640, C3.carpet], [0.900, -0.700, C3.carpet]];
    var NX = 34, G = sec.map(function (q, r) {
      var row = []; for (var a = 0; a <= NX; a++) {
        var u = a / NX * 2 - 1, W = r === 0 ? hw - 0.135 : r < 3 ? hw - 0.125 + (r - 1) * 0.02 : hw - 0.072, x = u * W, e = smooth((Math.abs(x) - (hw - 0.36)) / 0.32);
        var z = ez + q[0] - (r > 2 && r < 19 ? e * 0.085 : 0), y = ey + q[1] - (r > 2 && r < 8 ? e * 0.012 : 0) + (r > 2 && r < 6 ? 0.006 * Math.cos(u * Math.PI * 0.5) : 0);
        // 운전석 앞 계기판 자리는 위로 살짝 볼록하다
        var bn = Math.exp(-Math.pow((x - 0.38) / 0.20, 4)); if (r > 2 && r < 8) y += bn * 0.008;
        row.push([x, y, z]);
      } return row;
    });
    grid(S, G, function (r) { return sec[r][2] === C3.silver ? null : sec[r][2]; }, function (p) { return [0, (p[1] - (ey - 0.45)) * 1.4, p[2] - (ez + 0.86)]; });
    grid(K, [G[12], G[13]], function () { return C3.silver; }, function () { return [0, 0.2, -1]; });   // 은색 가로 줄
    grid(S, [[1.16, yc - ey - 0.030], [1.05, yc - ey - 0.012], [0.96, yc - ey - 0.001]].map(function (q) { var r = []; for (var a = 0; a <= 8; a++) r.push([(a / 8 * 2 - 1) * (hw - 0.150), ey + q[1], ez + q[0]]); return r; }), function () { return C3.black; }, function () { return [0, 1, 0]; });   // 보닛 끝과 앞유리 사이 덮개
    // 바느질 줄(조수석 쪽 아래 패드) · 대시보드 틈 줄
    for (j = 0; j < NX; j++) { var p0 = G[14][j], p1 = G[14][j + 1]; if (p0[0] < -0.20 && j % 1 === 0) S.tube([p0[0], p0[1] - 0.012, p0[2] - 0.006], [p0[0] + (p1[0] - p0[0]) * 0.62, p1[1] - 0.012, p1[2] - 0.006], 0.0012, 0.0012, 4, C3.stitch); }
    // 긴 송풍구 — 가로 날개 넷 · 세로 칸 · 손잡이
    [[-hw + 0.13, -0.20], [0.63, hw - 0.12]].forEach(function (v) {
      for (var f = 0; f < 4; f++) { var N = 8, rows = [[], []]; for (var q = 0; q <= N; q++) { var x = v[0] + (v[1] - v[0]) * q / N, e = smooth((Math.abs(x) - (hw - 0.36)) / 0.32), z = ez + 0.668 - e * 0.085, y = ey - 0.300 - f * 0.0165; rows[0].push([x, y + 0.003, z - 0.004]); rows[1].push([x, y - 0.003, z + 0.016]); } grid(K, rows, function () { return 0x2a2e34; }, function () { return [0, 1, -0.4]; }); }
      var kx = (v[0] + v[1]) / 2, ke = smooth((Math.abs(kx) - (hw - 0.36)) / 0.32); K.rbox(kx, ey - 0.337, ey - 0.313, ez + 0.655 - ke * 0.085, 0.030, 0.012, 0.004, C3.silver);
    });
    // 가운데 아래: 공조 판 자리(글씨는 텍스처) · 그 밑 물건 칸
    pillow(S, [[ey - 0.560, 0.10, 0.05, 0.02], [ey - 0.553, 0.150, 0.075, 0.02], [ey - 0.47, 0.158, 0.085, 0.0], [ey - 0.41, 0.158, 0.080, 0.0], [ey - 0.396, 0.150, 0.070, 0.01], [ey - 0.392, 0.05, 0.02, 0.01]], 0, ez + 0.655, C3.soft);
    // 가운데 콘솔(섬): 앞이 높고 뒤로 팔걸이
    var CN = [[0.62, -0.60], [0.50, -0.605], [0.30, -0.615], [0.10, -0.60], [0.02, -0.565], [-0.10, -0.550], [-0.30, -0.550], [-0.40, -0.575]];
    var CG = CN.map(function (q) { var t = [], W = 0.128; [[-W - 0.012, -0.32], [-W - 0.006, -0.06], [-W, -0.018], [-W + 0.022, 0], [-0.05, 0.004], [0.05, 0.004], [W - 0.022, 0], [W, -0.018], [W + 0.006, -0.06], [W + 0.012, -0.32]].forEach(function (p) { t.push([p[0], ey + q[1] + p[1], ez + q[0]]); }); return t; });
    grid(S, CG, function (r, c) { return r >= 3 ? C3.seat2 : c > 1 && c < 7 ? C3.gloss : C3.soft; }, function (p) { return [p[0] * 3, 0.5, 0]; });
    for (s = -1; s <= 1; s += 2) { K.cylinder(s * 0.052, ey - 0.606, ez + 0.36, 0.040, 0.040, 0.006, 20, C3.silver, false); K.cylinder(s * 0.052, ey - 0.604, ez + 0.36, 0.035, 0.035, 0.006, 20, C3.black, false); }
    // 무전기(송수화기 + 꼬인 줄 + 붉은 불) — 콘솔 앞 조수석 쪽
    pillow(K, [[ey - 0.585, 0.020, 0.012, 0], [ey - 0.580, 0.030, 0.018, 0], [ey - 0.52, 0.031, 0.020, 0], [ey - 0.475, 0.027, 0.018, 0], [ey - 0.470, 0.012, 0.008, 0]], -0.085, ez + 0.545, 0x17191d);
    for (i = 0; i < 26; i++) { var a0 = i * 1.5, a1 = (i + 1) * 1.5, y0 = ey - 0.585 - i * 0.0022, z0 = ez + 0.545 - i * 0.006; K.tube([-0.085 + Math.cos(a0) * 0.009, y0 + Math.sin(a0) * 0.009, z0], [-0.085 + Math.cos(a1) * 0.009, y0 - 0.0022 + Math.sin(a1) * 0.009, z0 - 0.006], 0.0026, 0.0026, 5, 0x15171a); }
    // 문(양쪽): 창턱 → 패드 → 팔걸이 → 아래 주머니
    for (s = -1; s <= 1; s += 2) {
      var NZ = 22, by = T.belt - ey, DP = [[0.030, by + 0.012, C3.soft], [-0.020, by + 0.022, C3.soft], [-0.046, by + 0.010, C3.soft], [-0.054, by - 0.020, C3.soft], [-0.050, by - 0.070, C3.soft2], [-0.056, by - 0.120, C3.soft2], ['a', by - 0.150, C3.soft], ['b', by - 0.172, C3.soft], ['c', by - 0.200, C3.soft], [-0.070, by - 0.250, C3.low], [-0.058, by - 0.330, C3.low], [-0.066, by - 0.440, C3.low], [-0.085, by - 0.520, C3.soft], [-0.070, by - 0.620, C3.carpet]], DG = [];
      for (i = 0; i < DP.length; i++) { var dr = []; for (j = 0; j <= NZ; j++) { var zz = 0.74 - j / NZ * 1.42, arm = smooth((zz + 0.34) / 0.10) * (1 - smooth((zz - 0.30) / 0.16)), ox = DP[i][0] === 'a' ? -0.060 - 0.050 * arm : DP[i][0] === 'b' ? -0.060 - 0.082 * arm : DP[i][0] === 'c' ? -0.064 - 0.060 * arm : DP[i][0]; dr.push([s * (hw - 0.035 + ox), ey + DP[i][1] + (zz > 0.3 ? 0.02 * (zz - 0.3) : 0), ez + zz]); } DG.push(dr); }
      grid(S, DG, function (r) { return DP[r][2]; }, function (p) { return [-s, 0.3, 0]; });
      // 손잡이 · 창 단추 · 스피커 · 은색 줄
      for (j = 2; j < 10; j++) K.tube([DG[4][j][0] - s * 0.004, DG[4][j][1] - 0.022, DG[4][j][2]], [DG[4][j + 1][0] - s * 0.004, DG[4][j + 1][1] - 0.022, DG[4][j + 1][2]], 0.0035, 0.0035, 6, C3.silver);
      pillow(K, [[ey + by - 0.082, 0.004, 0.030, 0], [ey + by - 0.078, 0.009, 0.050, 0], [ey + by - 0.058, 0.009, 0.050, 0], [ey + by - 0.054, 0.004, 0.030, 0]], s * (hw - 0.100), ez + 0.34, C3.silver);
      for (j = 0; j < (s > 0 ? 4 : 1); j++) K.rbox(s * (hw - 0.142), ey + by - 0.150, ey + by - 0.142, ez + 0.20 - j * 0.036 + (j > 1 ? -0.004 : 0), 0.026, 0.026, 0.005, 0x2b2f35);
      for (j = 0; j < 3; j++) { var N2 = 20, rr = 0.030 + j * 0.018; for (i = 0; i < N2; i++) { var b0 = i / N2 * Math.PI * 2, b1 = (i + 1) / N2 * Math.PI * 2; K.tube([s * (hw - 0.108), ey + by - 0.40 + Math.sin(b0) * rr, ez + 0.44 + Math.cos(b0) * rr], [s * (hw - 0.108), ey + by - 0.40 + Math.sin(b1) * rr, ez + 0.44 + Math.cos(b1) * rr], 0.0022, 0.0022, 4, 0x4a4f57); } }
      // A필러: 앞유리 옆을 따라 휘는 안쪽 덮개
      var bx = hw - 0.140, tx = w * 0.338, AN = 14, AG = [];
      for (i = 0; i <= AN; i++) { var t = i / AN * 1.12 - 0.12, bow = Math.sin(Math.max(0, t) * Math.PI) * 0.045, ax = bx + (tx - bx) * t + bow * 0.35, ay = L.wsBaseY - 0.03 + (L.topY - L.wsBaseY + 0.02) * t + bow, az = L.wsBase + 0.03 + (L.topZ - L.wsBase) * t + bow * 0.5, wd = 0.044 - 0.013 * t, dp = 0.038, pr = []; for (j = 0; j <= 10; j++) { var g0 = j / 10 * Math.PI * 2, cx = Math.cos(g0), sy = Math.sin(g0); pr.push([s * (ax + wd * Math.sign(cx) * Math.pow(Math.abs(cx), 0.8)), ay + dp * 0.55 * Math.sign(sy) * Math.pow(Math.abs(sy), 0.8), az - dp * 0.75 * Math.sign(sy) * Math.pow(Math.abs(sy), 0.8)]); } AG.push({ r: pr, c: [s * ax, ay, az] }); }
      grid(F, AG.map(function (q) { return q.r; }), function () { return C3.pillar; }, (function (ag) { return function (p) { var m = ag[0], bd = 9; for (var z = 0; z < ag.length; z++) { var dd = Math.abs(ag[z].c[2] - p[2]) + Math.abs(ag[z].c[1] - p[1]); if (dd < bd) { bd = dd; m = ag[z]; } } return [p[0] - m.c[0], p[1] - m.c[1], p[2] - m.c[2]]; }; })(AG));
      K.cylinder(s * (hw - 0.165), yc + 0.004, L.wsBase - 0.07, 0.030, 0.034, 0.010, 18, 0x1b1e22, false);   // 앞유리 밑 스피커
      // 옆유리 위 틀(지붕 가로대) · B필러
      var RN = 12, RG = []; for (i = 0; i <= RN; i++) { var zt = L.topZ + 0.02 - i / RN * 1.35, ry = L.topY - 0.045 + 0.03 * smooth(i / 5) - 0.05 * smooth((i - 7) / 5), rx = tx + 0.035 * smooth(i / 4), o = []; for (j = 0; j <= 8; j++) { var g2 = j / 8 * Math.PI * 2; o.push([s * (rx + Math.cos(g2) * 0.030), ry + Math.sin(g2) * 0.034, zt]); } RG.push(o); }
      grid(F, RG, function () { return C3.pillar; }, (function (rg) { return function (p) { return [p[0] - s * (tx + 0.03), 0.001, 0]; }; })(RG));
      var bzz = ez - 0.42; F.tube([s * (hw - 0.085), ey - 0.30, bzz], [s * (tx + 0.035), L.topY - 0.03, bzz - 0.03], 0.062, 0.048, 10, C3.pillar);
      S.tube([s * (hw - 0.140), ey - 0.55, bzz + 0.03], [s * (tx - 0.02), ey + 0.02, bzz + 0.01], 0.014, 0.014, 6, 0x17191c);   // 안전띠 줄
    }
    // 천장 천 · 앞 가로대 · 해가리개 · 실내등
    var HN = 16, HG = []; for (i = 0; i <= HN; i++) { var hz = L.topZ + 0.030 - i / HN * 2.05, hr = []; for (j = 0; j <= 12; j++) { var hu = j / 12 * 2 - 1, hh = L.topY - 0.006 + 0.045 * smooth(i / 5) - 0.16 * smooth((i - 9) / 7); hr.push([hu * (w * 0.338 + 0.035 * smooth(i / 4)), hh - 0.070 * Math.pow(Math.abs(hu), 3.2) - (i === 0 ? 0.012 : 0), hz]); } HG.push(hr); }
    grid(F, HG, function () { return C3.head; }, function () { return [0, -1, 0]; });
    for (s = -1; s <= 1; s += 2) {
      var vg = []; for (i = 0; i <= 6; i++) { var vt = i / 6, vr = []; for (j = 0; j <= 12; j++) { var va = j / 12 * 2 - 1, zz2 = L.topZ + 0.012 - vt * 0.155; vr.push([s * 0.335 + va * (0.178 - 0.012 * Math.pow(Math.abs(vt * 2 - 1), 6)), HG[0][6][1] - 0.006 + vt * 0.030 - 0.050 * Math.pow(Math.abs((s * 0.335 + va * 0.178) / (w * 0.338)), 3.2) - 0.010 * Math.sin(vt * Math.PI) * (1 - Math.pow(Math.abs(va), 8)), zz2]); } vg.push(vr); }
      grid(F, vg, function () { return 0xa9a8a5; }, function () { return [0, -1, -0.3]; });
    }
    pillow(F, [[L.topY + 0.004, 0.03, 0.03, 0], [L.topY + 0.007, 0.062, 0.045, 0], [L.topY + 0.022, 0.068, 0.050, 0], [L.topY + 0.05, 0.06, 0.045, 0]], 0, L.topZ - 0.17, 0x9b9c9c);
    // 앞유리 위 가운데 카메라 상자(블랙박스 · 룸미러 기둥)
    pillow(K, [[ey + 0.150, 0.020, 0.012, 0.0], [ey + 0.156, 0.044, 0.030, 0.0], [ey + 0.196, 0.050, 0.040, 0.0], [ey + 0.215, 0.040, 0.030, 0.0]], L.roomMirror.x, L.roomMirror.z + 0.085, C3.gloss);
    K.tube([L.roomMirror.x, ey + 0.165, L.roomMirror.z + 0.075], [L.roomMirror.x, L.roomMirror.y + 0.012, L.roomMirror.z + 0.018], 0.009, 0.012, 8, C3.gloss);
    // 와이퍼 · 카울
    [[0.52, 0.05, 0.60], [-0.12, 0.05, 0.52]].forEach(function (q) { K.tube([q[0], L.wsBaseY + 0.010, L.wsBase + 0.075], [q[0] - q[2], L.wsBaseY + 0.018, L.wsBase + 0.045], 0.007, 0.005, 6, 0x0e1012); });
    // 좌석(앞 둘 · 뒤) — 룸미러와 둘러보기에 보인다
    [[0.38, -0.30], [-0.38, -0.30], [0.38, -1.12], [-0.38, -1.12]].forEach(function (q) { B.seat(S, q[0], ez + q[1], q[0] < 0 && q[1] > -1 ? ey - 0.70 : ey - 0.60, Math.min(ey + 0.055, TG.vehmesh.profile(T).top(ez + q[1]) - 0.10), C3.seat); });
    // 바닥 · 뒤 선반
    grid(S, [0.98, 0.86, 0.80, 0.70, 0.55, -1.45].map(function (z, k) { var y = [-0.52, -0.60, -0.72, -0.84, -0.90, -0.90][k], r = []; for (var a = 0; a <= 8; a++) r.push([(a / 8 * 2 - 1) * (hw - 0.03), ey + y, ez + z]); return r; }), function () { return C3.carpet; }, function () { return [0, 1, -0.6]; });
    [-1, 1].forEach(function (q) {   // 문 아래 · 발치 옆벽 · 앞유리 기둥 밑 세모 덮개
      grid(S, [[-0.50, -0.12], [-0.95, -0.05]].map(function (p) { var r = []; for (var a = 0; a <= 8; a++) r.push([q * (hw + p[1] * 0.5), ey + p[0], ez + 1.0 - a / 8 * 2.4]); return r; }), function () { return C3.soft; }, function () { return [-q, 0.2, 0]; });
      pillow(K, [[ey + T.belt - ey - 0.02, 0.012, 0.215, 0.02], [T.belt + 0.01, 0.014, 0.205, 0.02], [T.belt + 0.075, 0.014, 0.135, 0.075], [T.belt + 0.125, 0.012, 0.055, 0.125], [T.belt + 0.135, 0.006, 0.030, 0.135]], q * (hw - 0.098), ez + 0.76, C3.black);
    });
    var out = { soft: S.build(), gloss: K.build(), fabric: F.build() }; shade(out.soft, E, 1); shade(out.fabric, E, 0);
    return (cache[key] = out);
  }
  // 창에서 멀고 낮을수록 어둡게(구석의 그늘을 정점색에 굽는다)
  function shade(g, E, dash) {
    var P = g.attributes.position, C = g.attributes.color, N = g.attributes.normal; for (var i = 0; i < P.count; i++) {
      var y = P.getY(i) - E.y, z = P.getZ(i) - E.z, k = dash ? 0.40 + 0.60 * smooth((y + 0.62) / 0.42) : 0.72 + 0.28 * smooth((z + 0.6) / 0.9);
      if (dash) k *= 0.80 + 0.20 * Math.max(0, N.getY(i)); C.setXYZ(i, C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k);
    } C.needsUpdate = true;
  }

  // ── 핸들: 잡는 자리가 도톰한 테 · 두툼한 살 셋 · 둥근 네모 가운데 · 단추 ──
  function wheel(L) {
    var g = new THREE.Group(), R = L.wheel.r, gb = new TG.GeoBuilder(), kb = new TG.GeoBuilder(), grid = TG.CarBody.grid, pillow = TG.CarBody.pillow, i, j, NA = 72, rows = [];
    for (i = 0; i <= NA; i++) {
      var a = i / NA * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), grip = Math.exp(-Math.pow((Math.abs(TG.wrapAngle(a - Math.PI / 2)) - 1.10) / 0.30, 2)), rt = 0.0148 + 0.0032 * grip, rr = R, yy = s * R, flat = smooth((-s - 0.80) / 0.20); yy += flat * 0.016;   // 아래는 살짝 평평하다
      var row = []; for (j = 0; j <= 14; j++) { var b = j / 14 * Math.PI * 2, o = Math.cos(b) * rt, q = Math.sin(b) * rt * 1.12; row.push([c * (rr + o), yy + s * o, q]); } rows.push(row);
    }
    grid(gb, rows, function (r) { var t = Math.abs(TG.wrapAngle(r / NA * Math.PI * 2 - Math.PI / 2)); return t > 0.62 && t < 1.62 ? 0x23272c : 0x2a2e34; }, function (p) { var l = Math.hypot(p[0], p[1]) || 1; return [p[0] - p[0] / l * R, p[1] - p[1] / l * R, p[2]]; });
    // 안쪽 바느질
    for (i = 0; i < 120; i++) { var a2 = i / 120 * Math.PI * 2, a3 = a2 + 0.026, y2 = smooth((-Math.sin(a2) - 0.80) / 0.20) * 0.016; gb.tube([Math.cos(a2) * (R - 0.0135), Math.sin(a2) * (R - 0.0135) + y2, 0.0095], [Math.cos(a3) * (R - 0.0135), Math.sin(a3) * (R - 0.0135) + y2, 0.0095], 0.0007, 0.0007, 4, 0x59606a); }
    // 살: 좌우 둘은 단추가 달린 넓은 살, 아래는 두 갈래
    function spoke(x0, y0, x1, y1, w0, w1, col, B) { var r2 = [], n = 8; for (var k = 0; k <= n; k++) { var t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, W = (w0 + (w1 - w0) * smooth(t)) / 2, d = 0.012 - 0.002 * t, l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l, o = []; for (var m = 0; m <= 10; m++) { var u = m / 10 * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u), ww = W * Math.sign(cu) * Math.pow(Math.abs(cu), 0.6), dd = d * Math.sign(su) * Math.pow(Math.abs(su), 0.7); o.push([x + nx * ww, y + ny * ww, dd + 0.004 * (1 - t)]); } r2.push(o); } grid(B, r2, function () { return col; }, function (p) { return [p[0] * 0.01, 0, p[2]]; }); }
    spoke(0.052, 0.004, R - 0.006, 0.006, 0.066, 0.040, 0x1a1d21, kb); spoke(-0.052, 0.004, -(R - 0.006), 0.006, 0.066, 0.040, 0x1a1d21, kb);
    spoke(0.024, -0.050, 0.040, -(R - 0.030), 0.030, 0.022, 0x4c5158, kb); spoke(-0.024, -0.050, -0.040, -(R - 0.030), 0.030, 0.022, 0x4c5158, kb);
    [-1, 1].forEach(function (s) { [[0.092, 0.017, 0.016, 0.0075], [0.092, -0.004, 0.016, 0.0075], [0.124, 0.012, 0.0095, 0.012]].forEach(function (b) { var bt = new THREE.Mesh(slab(b[2] * 2, b[3] * 2, 0.005, 0.004, 0.0015), mats().satin); bt.rotation.y = Math.PI; bt.position.set(s * b[0], b[1], 0.0172); g.add(bt); }); });
    // 가운데(에어백 덮개): 볼록한 둥근 네모
    var pg = []; for (i = 0; i <= 10; i++) { var pr = i / 10, o2 = []; for (j = 0; j <= 28; j++) { var pa = j / 28 * Math.PI * 2, cc = Math.cos(pa), ss = Math.sin(pa), px = 0.074 * Math.sign(cc) * Math.pow(Math.abs(cc), 0.62) * pr, py = 0.052 * Math.sign(ss) * Math.pow(Math.abs(ss), 0.66) * pr; o2.push([px * (1 - 0.10 * (py < 0 ? -py / 0.052 : 0)), py - 0.004, 0.022 * Math.pow(1 - Math.pow(pr, 4.5), 0.5) + 0.006]); } pg.push(o2); }
    grid(gb, pg, function () { return 0x24272c; }, function (p) { return [p[0], p[1], 0.05]; });
    var st = gb.build(), kt = kb.build(); g.add(new THREE.Mesh(st, mats().soft), new THREE.Mesh(kt, mats().gloss));
    var em = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.052), new THREE.MeshBasicMaterial({ map: TG.tex.emblem(), transparent: true, color: 0xc9ced6 })); em.position.set(0, -0.003, 0.0292); g.add(em);
    return g;
  }
  // 핸들 뒤: 기둥 덮개 + 깜빡이 · 와이퍼 · 변속 레버(핸들과 함께 돌지 않는다)
  function column(L) {
    var g = new THREE.Group(), gb = new TG.GeoBuilder(), pillow = TG.CarBody.pillow, i;
    pillow(gb, [[-0.20, 0.03, 0.03, 0], [-0.195, 0.062, 0.050, 0], [-0.10, 0.060, 0.050, 0], [-0.035, 0.050, 0.044, 0], [-0.028, 0.03, 0.03, 0]], 0, 0, 0x17191d);
    for (i = -1; i <= 1; i += 2) { gb.tube([i * 0.045, -0.07, 0.012], [i * 0.120, -0.078, 0.030], 0.0065, 0.0075, 8, 0x1a1d21); gb.tube([i * 0.120, -0.078, 0.030], [i * 0.158, -0.080, 0.036], 0.0095, 0.0085, 8, 0x24282e); gb.tube([i * 0.128, -0.0785, 0.0315], [i * 0.132, -0.079, 0.0322], 0.0100, 0.0100, 8, 0xc9ced6); }
    gb.tube([-0.045, -0.105, -0.018], [-0.112, -0.112, -0.030], 0.008, 0.009, 8, 0x1a1d21); gb.ellip(-0.128, -0.114, -0.033, 0.022, 0.013, 0.013, 10, 7, 0x2c3036, 0);
    var m = new THREE.Mesh(gb.build(), mats().soft); m.rotation.x = -Math.PI / 2; g.add(m); return g;
  }
  // 흰 장갑을 낀 손 — 손바닥이 테를 바깥에서 받치고, 손가락 넷은 앞쪽으로 넘어가 안쪽까지 감아 쥐고, 엄지는 운전자 쪽 테 위로 눕는다(2026-12-29 손가락이 펴져 떠 보이던 것). 게임 속 경찰관(흰 장갑 · 흰 근무복 셔츠)과 같게
  var gloveMat = null, sleeveMat = null, armGeo = null;
  // 굵기가 바뀌는 둥근 가지: C = [[x, y, z, 굵기], …] 를 이어 부드럽게 감싼다(양 끝은 둥글게 닫힌다)
  function limb(gb, C, n, col, flat) {
    var P = [], rows = [], ctr = [], i, j, k, N = (C.length - 1) * n; flat = flat || 1;
    function cr(a, b, c, d, t) { return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
    for (i = 0; i <= N; i++) { var u = Math.min(C.length - 1.0001, i / n), s = Math.floor(u), t = u - s, a = C[Math.max(0, s - 1)], b = C[s], c = C[s + 1], d = C[Math.min(C.length - 1, s + 2)], q = []; for (k = 0; k < 4; k++) q.push(cr(a[k], b[k], c[k], d[k], t)); P.push(q); }
    var up = [0, 1, 0];
    function ring(o, T, r, dT) { var sx = up[1] * T[2] - up[2] * T[1], sy = up[2] * T[0] - up[0] * T[2], sz = up[0] * T[1] - up[1] * T[0], l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l; var ux = T[1] * sz - T[2] * sy, uy = T[2] * sx - T[0] * sz, uz = T[0] * sy - T[1] * sx, w = []; for (j = 0; j <= 12; j++) { var g = j / 12 * Math.PI * 2, c1 = Math.cos(g) * r, s1 = Math.sin(g) * r * flat; w.push([o[0] + T[0] * dT + sx * c1 + ux * s1, o[1] + T[1] * dT + sy * c1 + uy * s1, o[2] + T[2] * dT + sz * c1 + uz * s1]); } rows.push(w); ctr.push([o[0] + T[0] * dT * 0.4, o[1] + T[1] * dT * 0.4, o[2] + T[2] * dT * 0.4]); }
    for (i = 0; i <= N; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[Math.min(N, i + 1)], T = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(T[0], T[1], T[2]) || 1; T = [T[0] / L, T[1] / L, T[2] / L];
      if (i === 0) for (k = 4; k > 0; k--) { var e = k / 4 * Math.PI / 2; ring(P[0], T, P[0][3] * Math.max(0.02, Math.cos(e)), -P[0][3] * Math.sin(e)); }
      ring(P[i], T, P[i][3], 0);
      if (i === N) for (k = 1; k <= 4; k++) { var e2 = k / 4 * Math.PI / 2; ring(P[N], T, P[N][3] * Math.max(0.02, Math.cos(e2)), P[N][3] * Math.sin(e2)); }
    }
    TG.CarBody.grid(gb, rows, function () { return col; }, function (p) { var m = ctr[0], bd = 9; for (var z = 0; z < ctr.length; z++) { var dd = Math.hypot(ctr[z][0] - p[0], ctr[z][1] - p[1], ctr[z][2] - p[2]); if (dd < bd) { bd = dd; m = ctr[z]; } } return [p[0] - m[0], p[1] - m[1], p[2] - m[2]]; });
  }
  function hand(L, s) {
    var g = new THREE.Group(), R = L.wheel.r, gb = new TG.GeoBuilder(), W = 0xbfbfba, W1 = 0xb6b6b1, k, i;
    function at(y, th, r) { return [s * (R + Math.cos(th) * r), y, Math.sin(th) * r]; }   // th: 0 = 바깥 · 90° = 운전자 쪽 · −90° = 앞쪽 · −180° = 안쪽
    function pt(y, th, r, f) { var q = at(y, th, r); q.push(f); return q; }
    for (k = 0; k < 4; k++) {   // 검지(위) → 새끼(아래): 손마디에서 앞쪽으로 넘어가 안쪽 테를 누른다
      var y0 = 0.031 - k * 0.0208, F = [0.0104, 0.0108, 0.0104, 0.0094][k], end = [-3.72, -3.95, -3.88, -3.62][k], r0 = 0.0180 + F * 0.90, C = [], th0 = 0.30;
      for (i = 0; i <= 7; i++) { var t = i / 7, th = th0 + (end - th0) * t, knob = i === 0 ? 1.10 : i === 3 || i === 5 ? 1.03 : i === 7 ? 0.86 : 0.97; C.push(pt(y0 - 0.005 * t + (k - 1.5) * 0.0012 * t, th, r0 + (i === 0 ? 0.0045 : i === 1 ? 0.0025 : 0), F * knob)); }
      limb(gb, C, 4, k % 2 ? W1 : W);
    }
    // 손바닥과 손등: 손마디 줄(바깥)에서 손목(운전자 쪽 아래)까지 — 도톰하다
    var wr = [s * (R + 0.030), -0.070, 0.074], rows = [];
    for (i = 0; i <= 12; i++) {
      var u = i / 12, e = smooth(u), cx = s * (R + 0.0305 + 0.004 * Math.sin(u * Math.PI)) * (1 - e) + wr[0] * e, cy = -0.0005 * (1 - e) + wr[1] * e, cz = 0.010 * (1 - u) + wr[2] * u, cap = i === 0 ? 0.55 : i === 1 ? 0.90 : 1, hh = (0.0425 - 0.0150 * e) * cap, dd = (0.0135 + 0.0095 * e) * cap, tl = 0.72 * e, o = [];
      for (k = 0; k <= 18; k++) { var a = k / 18 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), nx = s * Math.cos(0.30), nz = Math.sin(0.30) * -0.4, sc = Math.sign(c) * Math.pow(Math.abs(c), 0.85) * dd, sq = Math.sign(q) * Math.pow(Math.abs(q), 0.88) * hh; o.push([cx + nx * sc, cy + sq * Math.cos(tl), cz + nz * sc + sq * Math.sin(tl)]); }
      rows.push(o);
    }
    TG.CarBody.grid(gb, rows, function () { return W; }, function (p) { var m = null, bd = 9; for (var z = 0; z < rows.length; z++) { var o = rows[z], mx = (o[0][0] + o[9][0]) / 2, my = (o[0][1] + o[9][1]) / 2, mz = (o[0][2] + o[9][2]) / 2, d = Math.abs(mz - p[2]) + 0.4 * Math.abs(my - p[1]); if (d < bd) { bd = d; m = [mx, my, mz]; } } return [p[0] - m[0], (p[1] - m[1]) * 0.3, p[2] - m[2]]; });
    // 엄지 두덩: 운전자 쪽에서 테를 덮는다 → 엄지는 테를 따라 위 안쪽으로 눕는다
    limb(gb, [[s * (R + 0.030), -0.050, 0.060, 0.0190], [s * (R + 0.017), -0.031, 0.0465, 0.0200], [s * (R + 0.0065), -0.011, 0.0375, 0.0168], [s * (R - 0.0015), 0.010, 0.0325, 0.0132], [s * (R - 0.0075), 0.029, 0.0300, 0.0126], [s * (R - 0.0115), 0.046, 0.0280, 0.0104]], 5, W, 0.92);
    limb(gb, [[s * (R + 0.031), 0.020, 0.012, 0.0125], [s * (R + 0.022), 0.012, 0.027, 0.0125], [s * (R + 0.008), 0.004, 0.0335, 0.0125]], 4, W);   // 엄지와 검지 사이
    if (!gloveMat) { gloveMat = mat({ roughness: 0.92 }, 420); sleeveMat = mat({ roughness: 0.95 }, 160); }
    g.add(new THREE.Mesh(gb.build(), gloveMat)); g.wrist = new THREE.Vector3(wr[0], wr[1], wr[2]); return g;
  }
  function arm() {   // 손목 → 팔꿈치(길이 1 로 만들어 늘인다): 장갑 끝단 · 단추 달린 소맷부리 · 주름 진 소매. 곧은 막대가 아니라 바깥 아래로 살짝 굽는다
    if (!armGeo) {
      var gb = new TG.GeoBuilder(), G1 = 0xb9b9b5, S1 = 0xbabbbd, S2 = 0xb2b4b6, prof = [[-0.075, 0.0245, G1], [0.00, 0.0262, G1], [0.045, 0.0285, G1], [0.085, 0.0308, 0xaaaaa6], [0.092, 0.0290, 0x8f9092], [0.096, 0.0335, S1], [0.12, 0.0348, S1], [0.222, 0.0362, S1], [0.228, 0.0345, 0xa2a4a7], [0.236, 0.0362, S1]], i, bend = function (t) { return 0.040 * Math.sin(Math.min(1, Math.max(0, t)) * Math.PI); };
      for (i = 1; i <= 26; i++) { var t = i / 26; prof.push([0.236 + 0.764 * t, 0.0375 + 0.0185 * t, i % 5 === 3 ? S2 : S1]); }
      TG.CarBody.grid(gb, prof.map(function (q, r) { var o = [], w = smooth((q[0] - 0.24) / 0.10); for (var j = 0; j <= 24; j++) { var a = j / 24 * Math.PI * 2, wv = 1 + w * (0.030 * Math.sin(q[0] * 34 + a * 1.0) * Math.sin(q[0] * 11 + a * 2 + 1.1) + 0.022 * Math.sin(q[0] * 19 - a * 2)); o.push([bend(q[0]) + Math.cos(a) * q[1] * wv, q[0], Math.sin(a) * q[1] * wv * 0.92]); } return o; }), function (r) { return prof[r][2]; }, function (p) { return [p[0] - bend(p[1]), 0, p[2]]; });
      armGeo = gb.build();
    }
    return new THREE.Mesh(armGeo, sleeveMat);
  }

  // 조수석 동료 — 밖에서 걷는 경찰관과 같은 사람 모형을 앉힌다(전에는 상자 인형이었다)
  function mate(car, In, L) {
    var C = TG.Character; if (!C || !C.build) return; var E = L.eye, rg; try { rg = C.build('officer', {}); } catch (e) { return; }
    var J = rg.joints; rg.group.scale.setScalar(0.92); rg.group.position.set(-0.38, E.y - 1.40, E.z - 0.150); In.add(rg.group); car.ckMate = rg;
    C.animate(rg, { speed: 0, moving: false, hand: 0, look: 0 }, 0.016); rg.group.position.y = E.y - 1.40;
    J.hpL.rotation.set(-1.42, 0, 0.09); J.hpR.rotation.set(-1.42, 0, -0.09); J.knL.rotation.x = 1.22; J.knR.rotation.x = 1.22; J.shL.rotation.set(-0.22, 0, 0.12); J.shR.rotation.set(-0.26, 0, -0.12); J.elL.rotation.x = -0.66; J.elR.rotation.x = -0.70; rg.parts.torso.rotation.x = -0.10; J.neck.rotation.x = 0.06;
    if (rg.glb && TG.Humans) TG.Humans.sync(rg);
    rg.group.traverse(function (o) { if (o.isMesh) o.castShadow = false; });
    var gb = new TG.GeoBuilder(), P = [[-0.560, E.y - 0.13, E.z - 0.36], [-0.500, E.y - 0.205, E.z - 0.165], [-0.40, E.y - 0.34, E.z - 0.050], [-0.27, E.y - 0.510, E.z - 0.070], [-0.205, E.y - 0.575, E.z - 0.14]]; for (var i = 0; i < 4; i++) for (var k = -2; k <= 2; k++) gb.tube([P[i][0] + k * 0.006, P[i][1] + k * 0.006, P[i][2]], [P[i + 1][0] + k * 0.006, P[i + 1][1] + k * 0.006, P[i + 1][2]], 0.0042, 0.0042, 5, 0x1c1f24); In.add(new THREE.Mesh(gb.build(), mats().soft));   // 안전띠
  }

  // 공조 판 그림
  function climate() {
    var c = document.createElement('canvas'), g; c.width = 512; c.height = 128; g = c.getContext('2d'); g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#2b3037'; g.lineWidth = 2; for (var i = 1; i < 6; i++) { g.beginPath(); g.moveTo(96 + i * 53, 78); g.lineTo(96 + i * 53, 116); g.stroke(); }
    g.fillStyle = '#dfe7f1'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 34px sans-serif'; g.fillText('22.0', 170, 36); g.fillText('22.0', 342, 36); g.font = '15px sans-serif'; g.fillStyle = '#8f9aa8'; ['AUTO', 'A/C', '앞유리', '뒷유리', '순환', '바람'].forEach(function (t, k) { g.fillText(t, 96 + 26 + k * 53, 98); });
    g.fillStyle = '#c22'; g.strokeStyle = '#ff4a40'; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 14); g.lineTo(280, 54); g.lineTo(232, 54); g.closePath(); g.stroke();
    return new THREE.CanvasTexture(c);
  }
  // 앞유리: 위쪽 선팅 띠가 스르르 옅어지고, 가장자리는 검은 점무늬 띠
  function glassTex() {
    var c = document.createElement('canvas'), g, x, y; c.width = 1024; c.height = 512; g = c.getContext('2d'); g.scale(2, 2); g.clearRect(0, 0, 512, 256);
    var q = g.createLinearGradient(0, 0, 0, 70); q.addColorStop(0, 'rgba(30,50,86,.62)'); q.addColorStop(0.5, 'rgba(40,66,104,.30)'); q.addColorStop(1, 'rgba(60,90,130,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 70);
    g.fillStyle = '#07090b'; g.fillRect(0, 0, 512, 5); g.fillRect(0, 251, 512, 5); g.fillRect(0, 0, 5, 256); g.fillRect(507, 0, 5, 256);
    function dots(px, py, r) { g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); }
    for (y = 0; y < 4; y++) { for (x = 0; x < 256; x++) { dots(x * 2 + y % 2, 250 - y * 1.8, 0.8 - y * 0.17); dots(x * 2 + y % 2, 6 + y * 1.8, 0.8 - y * 0.17); } for (x = 0; x < 128; x++) { dots(6 + y * 1.8, x * 2 + y % 2, 0.8 - y * 0.17); dots(506 - y * 1.8, x * 2 + y % 2, 0.8 - y * 0.17); } }
    g.beginPath(); g.moveTo(236, 0); g.lineTo(276, 0); g.lineTo(271, 26); g.lineTo(241, 26); g.closePath(); g.fill();
    return new THREE.CanvasTexture(c);
  }

  // ── 차에 붙이기: PlayerCar.buildMesh 가 부른다. 종전 속성 이름(interior · cluster · nav · mdt · steer3d · mirrorMeshes)을 그대로 채운다 ──
  function fit(car, g, T, L) {
    var m = mats(), sh = shell(T, L), E = L.eye, In = new THREE.Group(), i; car.interior = In; In.visible = false; g.add(In);
    ['soft', 'gloss', 'fabric'].forEach(function (k) { var me = new THREE.Mesh(sh[k], m[k]); In.add(me); });
    // 넓은 화면 하나(계기판 + 내비)
    var tiltP = 0.13, pan = new THREE.Group(); pan.position.set(0.221, L.clusterY, L.clusterZ); pan.rotation.x = tiltP; In.add(pan);
    var rimS = new THREE.Mesh(slab(0.690, 0.146, 0.026, 0.020, 0.005), m.satin), bez = new THREE.Mesh(slab(0.682, 0.138, 0.023, 0.010, 0.003), m.black); rimS.position.z = 0.006; bez.position.z = 0.002; pan.add(rimS, bez);
    car.clCanvas = document.createElement('canvas'); car.clCanvas.width = 512; car.clCanvas.height = 192; car.clTex = new THREE.CanvasTexture(car.clCanvas); car.clTex.anisotropy = 4;
    car.cluster = new THREE.Mesh(face(L.clusterW, L.clusterH, 0.012), lit(car.clTex)); car.cluster.position.set(L.wheel.x - 0.221, 0, 0.0008); pan.add(car.cluster); car.clT = 0;
    car.navCanvas = document.createElement('canvas'); car.navCanvas.width = 512; car.navCanvas.height = 192; car.navMap = document.getElementById('minimap'); car.navTex = new THREE.CanvasTexture(car.navCanvas); car.navTex.anisotropy = 4;
    car.nav = new THREE.Mesh(face(L.nav.w, L.nav.h, 0.012), lit(car.navTex)); car.nav.position.set(L.nav.x - 0.221, 0, 0.0008); pan.add(car.nav);
    var foot = new THREE.Mesh(slab(0.30, 0.05, 0.02, 0.05, 0.006), m.black); foot.position.set(0.0, -0.055, 0.024); pan.add(foot);
    // 단속 단말: 조수석 쪽 태블릿 · 꺾이는 거치대
    var tb = new THREE.Group(); tb.position.set(L.mdt.x, L.mdt.y, L.mdt.z); tb.rotation.y = -L.mdt.ry; tb.rotation.x = 0.10; In.add(tb);
    var tbB = new THREE.Mesh(slab(L.mdt.w + 0.024, L.mdt.h + 0.024, 0.016, 0.014, 0.004), m.black), tbR = new THREE.Mesh(slab(L.mdt.w + 0.034, L.mdt.h + 0.034, 0.020, 0.012, 0.004), new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.75 })); tbR.position.z = 0.005; tb.add(tbB, tbR);
    car.mdtCanvas = document.createElement('canvas'); car.mdtCanvas.width = 320; car.mdtCanvas.height = 192; car.mdtTex = new THREE.CanvasTexture(car.mdtCanvas); car.mdtTex.anisotropy = 4;
    car.mdt = new THREE.Mesh(face(L.mdt.w, L.mdt.h, 0.006), lit(car.mdtTex)); car.mdt.position.z = -0.0012; tb.add(car.mdt);
    var ag = new TG.GeoBuilder(); ag.tube([L.mdt.x, L.mdt.y, L.mdt.z + 0.02], [L.mdt.x + 0.02, L.mdt.y - 0.05, L.mdt.z + 0.05], 0.011, 0.011, 9, 0x1b1e22); ag.ellip(L.mdt.x + 0.02, L.mdt.y - 0.05, L.mdt.z + 0.05, 0.017, 0.017, 0.017, 10, 7, 0x2b2f35, 0); ag.tube([L.mdt.x + 0.02, L.mdt.y - 0.05, L.mdt.z + 0.05], [L.mdt.x + 0.03, L.mdt.y - 0.02, L.mdt.z + 0.13], 0.012, 0.018, 9, 0x1b1e22); In.add(new THREE.Mesh(ag.build(), m.gloss));
    // 공조 판 · 무전기 불 · 은은한 줄 불빛
    var cl = new THREE.Mesh(face(0.262, 0.0655, 0.008), lit(climate())); cl.position.set(0, E.y - 0.448, E.z + 0.5665); cl.rotation.x = 0.0; In.add(cl);
    var clB = new THREE.Mesh(slab(0.276, 0.080, 0.012, 0.010, 0.003), m.black); clB.position.set(0, E.y - 0.448, E.z + 0.5672); In.add(clB);
    var led = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.002), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); led.position.set(-0.085, E.y - 0.487, E.z + 0.5255); In.add(led);
    var amb = new THREE.Mesh(ambient(T, L), new THREE.MeshBasicMaterial({ color: C3.glow, transparent: true, opacity: 0.55 })); In.add(amb); car.ckAmb = amb;
    // 핸들 · 손 · 팔
    car.steer3d = wheel(L); car.steer3d.position.set(L.wheel.x, L.wheel.y, L.wheel.z); car.steer3d.rotation.order = 'YXZ'; car.steer3d.rotation.y = Math.PI; car.steer3d.rotation.x = L.wheel.tilt; g.add(car.steer3d); car.steer3d.visible = false;
    var col = column(L); col.position.set(L.wheel.x, L.wheel.y, L.wheel.z); col.rotation.x = -L.wheel.tilt; In.add(col);
    var hL = hand(L, -1), hR = hand(L, 1); hL.rotation.z = -0.16; hR.rotation.z = 0.16; car.steer3d.add(hL, hR);
    car.ckArms = [[hL, arm(), new THREE.Vector3(L.wheel.x + 0.275, E.y - 0.585, E.z + 0.090), 1], [hR, arm(), new THREE.Vector3(L.wheel.x - 0.275, E.y - 0.585, E.z + 0.090), -1]]; car.ckArms.forEach(function (q) { In.add(q[1]); });
    mate(car, In, L);
    // 거울 셋 + 문 쪽 화면 둘
    car.mirrorCams = []; car.mirrorMeshes = []; car.mirrorRTs = []; car.mirrorTick = 0;
    var defs = [
      { w: 0.232, h: 0.060, r: 0.026, p: L.roomMirror, ry: L.roomMirror.ry, look: [0, -0.075, -1], fov: 15.5, aspect: 3.87, px: [384, 99] },
      { w: 0.190, h: 0.118, r: 0.040, p: L.sideMirror, ry: 0.30, look: [0.36, -0.07, -1], fov: 26, aspect: 1.61, px: [224, 139] },
      { w: 0.190, h: 0.118, r: 0.040, p: { x: -L.sideMirror.x, y: L.sideMirror.y, z: L.sideMirror.z }, ry: -0.30, look: [-0.36, -0.07, -1], fov: 26, aspect: 1.61, px: [224, 139] }
    ];
    defs.forEach(function (d, n) {
      var rt = new THREE.WebGLRenderTarget(d.px[0], d.px[1]); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.repeat.x = -1; rt.texture.offset.x = 1;
      var cam = new THREE.PerspectiveCamera(d.fov, d.aspect, 0.6, 450); cam.position.set(d.p.x, d.p.y, d.p.z); cam.lookAt(d.p.x + d.look[0], d.p.y + d.look[1], d.p.z + d.look[2]); g.add(cam);
      var h = new THREE.Group(); h.position.set(d.p.x, d.p.y, d.p.z); h.rotation.y = n === 0 ? -d.ry : d.ry * 0.6; h.visible = false; g.add(h);
      var mi = new THREE.Mesh(face(d.w, d.h, d.r), new THREE.MeshBasicMaterial({ map: rt.texture })); h.add(mi);
      if (n === 0) { var bk = new THREE.Mesh(slab(d.w + 0.012, d.h + 0.012, d.r + 0.005, 0.022, 0.007), m.black); bk.position.z = 0.0015; h.add(bk); }
      else { var rg = new THREE.Mesh(slab(d.w + 0.016, d.h + 0.016, d.r + 0.007, 0.014, 0.004), m.black); rg.position.z = 0.002; h.add(rg); var hs = new THREE.Mesh(housing(d.w + 0.034, d.h + 0.034), m.white); hs.position.z = 0.012; h.add(hs); var ft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.15, 10), m.black); ft.rotation.z = Math.PI / 2; ft.position.set((n === 1 ? -1 : 1) * 0.135, -0.045, 0.045); h.add(ft); }
      car.mirrorCams.push(cam); car.mirrorMeshes.push(h); car.mirrorRTs.push(rt);
    });
    [1, -1].forEach(function (s, n) {
      var h = new THREE.Group(); h.position.set(s * L.screen.x, L.screen.y, L.screen.z - 0.045); h.rotation.y = s * (s > 0 ? 0.34 : 0.62); h.visible = false; g.add(h);
      var sc = new THREE.Mesh(face(L.screen.w, L.screen.h, 0.010), new THREE.MeshBasicMaterial({ map: car.mirrorRTs[n + 1].texture })); h.add(sc); var bk = new THREE.Mesh(slab(L.screen.w + 0.014, L.screen.h + 0.014, 0.015, 0.014, 0.004), m.black); bk.position.z = 0.0012; h.add(bk); var ps = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.014, 0.05, 9), m.black); ps.position.set(0, -L.screen.h / 2 - 0.015, 0.012); h.add(ps); car.mirrorMeshes.push(h);
    });
    // 앞유리
    var gw = new TG.GeoBuilder(), WG = [], UV = [], NW = 16, NH = 8, pos = [], uv = [], idx = [], a, b; for (a = 0; a <= NH; a++) for (b = 0; b <= NW; b++) { var u = b / NW, v = a / NH, hwb = (T.w / 2 - 0.10) + (T.w * 0.338 - (T.w / 2 - 0.10)) * v, xx = (0.5 - u) * 2 * hwb, bow = Math.sin(v * Math.PI) * 0.045, cv = Math.pow(Math.abs(u * 2 - 1), 2.2) * 0.05 * (1 - v * 0.6); pos.push(xx, L.wsBaseY - 0.02 + (L.topY - L.wsBaseY + 0.02) * v + bow, L.wsBase + 0.055 + (L.topZ - L.wsBase) * v + bow * 0.5 - cv); uv.push(u, v); }
    for (a = 0; a < NH; a++) for (b = 0; b < NW; b++) { var k = a * (NW + 1) + b; idx.push(k, k + 1, k + NW + 1, k + 1, k + NW + 2, k + NW + 1); }
    var gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(idx);
    car.windshield = new THREE.Mesh(gg, new THREE.MeshBasicMaterial({ map: glassTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide })); car.windshield.renderOrder = 4; car.windshield.visible = false; g.add(car.windshield); car.mirrorMeshes.push(car.windshield);
    car.cockpit = true; pose(car);
  }
  function housing(w, h) {   // 겉거울 뒤통수: 둥글게 부푼 껍데기
    var g = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2); g.rotateX(Math.PI / 2); var P = g.attributes.position; for (var i = 0; i < P.count; i++) { var x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, y) || 1, a = Math.atan2(y, x), c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 3.2) + Math.pow(Math.abs(s), 3.2), -1 / 3.2); P.setXYZ(i, x * k * w / 2, y * k * h / 2, z * 0.085); } g.computeVertexNormals(); return g;
  }
  function ambient(T, L) {
    var gb = new TG.GeoBuilder(), hw = T.w / 2, E = L.eye, i, N = 24; for (i = 0; i < N; i++) { var x0 = -hw + 0.09 + (hw - 0.09 - 0.20) * i / N, x1 = x0 + (hw - 0.29) / N; if (x1 > -0.165) break; var e0 = smooth((Math.abs(x0) - (hw - 0.36)) / 0.32), e1 = smooth((Math.abs(x1) - (hw - 0.36)) / 0.32); gb.tube([x0, E.y - 0.3725, E.z + 0.645 - e0 * 0.085], [x1, E.y - 0.3725, E.z + 0.645 - e1 * 0.085], 0.0014, 0.0014, 4, 0xffffff); }
    return gb.build();
  }
  // 핸들이 돌면 손이 함께 돌고, 팔은 팔꿈치 자리에서 손목으로 이어진다
  var v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), ax = new THREE.Vector3(), az = new THREE.Vector3(), bm = new THREE.Matrix4();
  function pose(car) {
    if (!car.ckArms) return; car.steer3d.updateMatrix();
    car.ckArms.forEach(function (q) { q[0].updateMatrix(); v0.copy(q[0].wrist).applyMatrix4(q[0].matrix).applyMatrix4(car.steer3d.matrix); v1.copy(q[2]).sub(v0); var l = v1.length(); q[1].position.copy(v0); v1.multiplyScalar(1 / l); ax.set(q[3], -0.35, 0); ax.addScaledVector(v1, -ax.dot(v1)).normalize(); az.crossVectors(ax, v1); q[1].quaternion.setFromRotationMatrix(bm.makeBasis(ax, v1, az)); q[1].scale.set(1, l, 1); });
  }
  function night(on) { glow.value = on ? 0.13 : 0.10; glowF.value = on ? 0.045 : 0.30; }
  // 내비 화면: 왼쪽 지도 · 오른쪽 지금 도로
  function drawNav(car) {
    var c = car.navCanvas, g = c.getContext('2d'), W = c.width, H = c.height, I = car.mdtInfo || {}, m = car.navMap; g.fillStyle = '#0e1722'; g.fillRect(0, 0, W, H);
    if (m && m.width) { var sh = m.height * 0.86, sw = Math.min(m.width, sh * 300 / H), k = 1; g.drawImage(m, (m.width - sw) / 2, (m.height - sh) / 2, sw, sh, 0, 0, 300 * k, H); }
    var q = g.createLinearGradient(270, 0, 306, 0); q.addColorStop(0, 'rgba(14,23,34,0)'); q.addColorStop(1, '#0e1722'); g.fillStyle = q; g.fillRect(270, 0, 40, H);
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#8fa3bb'; g.font = '17px sans-serif'; g.fillText('지금 도로', 318, 34); g.fillStyle = '#f2f6fb'; g.font = 'bold 25px sans-serif';
    var s = String(I.section || '순찰').split(' · ')[0]; while (s.length > 2 && g.measureText(s).width > 180) s = s.slice(0, -1); g.fillText(s, 318, 66);
    if (I.limit && I.limit < 900) { g.fillStyle = '#fff'; g.beginPath(); g.arc(346, 128, 27, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#d0202a'; g.stroke(); g.fillStyle = '#111'; g.textAlign = 'center'; g.font = 'bold 25px sans-serif'; g.fillText(String(I.limit), 346, 129); g.textAlign = 'left'; g.fillStyle = '#8fa3bb'; g.font = '16px sans-serif'; g.fillText('제한속도', 384, 128); }
    if (I.time) { g.textAlign = 'right'; g.fillStyle = '#c9d6e6'; g.font = '17px sans-serif'; g.fillText(I.time, W - 14, 172); }
    car.navTex.needsUpdate = true;
  }
  // 차 안에서는 창틀 위쪽 차체(바깥 기둥 · 바깥 거울)를 걷는다 — 바깥쪽 상자 기둥이 옆창 한가운데 서 있었다. 보닛은 그대로 보인다
  var trimmed = new Map();
  function inside(geo, T, L) {
    if (trimmed.has(geo)) return trimmed.get(geo);
    var g = geo.clone(), P = geo.attributes.position, ix = geo.index ? geo.index.array : null, n = ix ? ix.length : P.count, out = [], hw = T.w / 2;
    for (var i = 0; i < n; i += 3) {
      var a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2, x = Math.abs(P.getX(a) + P.getX(b) + P.getX(c)) / 3, y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, z = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
      if (y > T.belt - 0.02 && (z < L.wsBase - 0.02 || (x > hw - 0.05 && z < L.wsBase + 0.45) || (y > T.belt + 0.05 && x > hw * 0.5 && z < L.wsBase + 0.9))) continue; out.push(a, b, c);
    }
    g.setIndex(out); trimmed.set(geo, g); return g;
  }
  return { inside: inside, layout: layout, fit: fit, pose: pose, night: night, drawNav: drawNav };
})();
