/* 🖼 본 게임 그림층(v0.10.197) — 「실제처럼 근무」에서 만든 빛·재질을 모든 도로와 근무가 함께 쓰게 한다.
   게임 규칙·움직임·자리(차·사람·신호·점수)는 하나도 건드리지 않고 **그림만** 바꾼다. 끄는 법: 주소 끝 ?skin=0 또는 설정 「예전 그림」.
   ① 재질을 만드는 곳(MeshLambert·Standard·Toon)을 한 번 감싸 같은 빛을 받게 한다 → 모든 근무의 차·사람·시설이 한꺼번에 바뀐다.
   ② 도로·보도·잔디·건물·나무는 여기서 새로 짓는다(자리와 크기는 city 가 준 그대로).
   ③ 멈춰 있는 것의 그림자는 켤 때(그리고 날씨가 바뀔 때) 한 번만 굽는다. 외부 파일 0 · 네트워크 0.
   건물 겉모습·간판(업종 이름만)은 그림이며 실제 건물·상호가 아니다. */
TG.Skin = (function () {
  var T3 = THREE, S = { on: true, mats: {} }, L = TG.RealLook, q = new URLSearchParams(location.search), sv = null;
  try { sv = TG.save && TG.save.get ? TG.save.get('settings') : null; } catch (e) { sv = null; }
  if (!L || q.get('skin') === '0' || (sv && sv.oldLook === true && q.get('skin') !== '1')) { S.on = false; return S; }
  var SM0 = L.SM0, OK = {}, probe = new SM0(); for (var pk in probe) OK[pk] = 1;
  // ───────── 색: 게임은 색을 화면 값 그대로 적어 둔다 → 빛 계산 전에 풀어 준다 ─────────
  var GAM = ['{ vec3 tn = diffuse;', '#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )', ' tn *= vColor.rgb;', '#endif', ' vec3 tl = pow(max(tn, vec3(0.0)), vec3(2.2)); tl = mix(vec3(dot(tl, vec3(0.30, 0.55, 0.15))), tl, 0.88);'].join('\n');
  function gam(m) { return GAM + (m.map && m.map.encoding !== T3.sRGBEncoding ? ' diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(2.2)); }\n' : ' diffuseColor.rgb = diffuseColor.rgb / max(tn, vec3(0.002)) * tl; }\n'); }
  function wear(m, lin, x) {   // 재질 하나에 빛을 입힌다. lin = 이미 풀린 색
    x = x || {}; var o = Object.assign({ sn: '0.18' }, x); o.fc = '/*SKG*/\n' + (x.fc || ''); o.key = 'sk'; L.dress(m, o); var ob = m.onBeforeCompile, k0 = x.key || 'b', g = o.ground ? 'g' : '';
    m.onBeforeCompile = function (s, r) { ob.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('/*SKG*/', lin ? '' : gam(m)); };
    m.customProgramCacheKey = function () { return 'sk' + k0 + g + (lin ? 'l' : m.map && m.map.encoding !== T3.sRGBEncoding ? 'm' : 's'); };
    m.clone = function () { return wear(new SM0().copy(m), lin, x); }; m.userData.skin = 1; return m;
  }
  function conv(o, d) { var p = {}, k; o = o || {}; for (k in d) p[k] = d[k]; for (k in o) if (OK[k] !== undefined && k !== 'gradientMap') p[k] = o[k]; return p; }
  function hook(name, d, lin) { var F = function (o) { return wear(new SM0(conv(o, d)), lin); }; F.prototype = T3[name].prototype; T3[name] = F; }
  hook('MeshLambertMaterial', { roughness: 0.82, metalness: 0, envMapIntensity: 0.8 });
  hook('MeshPhongMaterial', { roughness: 0.35, metalness: 0, envMapIntensity: 0.9 });
  hook('MeshToonMaterial', { roughness: 0.74, metalness: 0, envMapIntensity: 0.85, side: T3.DoubleSide, shadowSide: T3.FrontSide }, true);   // 만화 테두리가 덮던 틈이 비치지 않게 양면
  hook('MeshStandardMaterial', { roughness: 0.6, metalness: 0 });
  S.wear = wear;

  // ───────── 날씨·시간 ─────────
  var D2 = Math.PI / 180, W = {
    clear: { az: 252, el: 41, sun: [1.0, 0.925, 0.80], si: 2.75, top: [0.105, 0.265, 0.62], mid: [0.33, 0.55, 0.86], low: [0.80, 0.88, 0.95], glow: [1.0, 0.86, 0.62], cl: [1.02, 1.01, 1.0], cd: [0.70, 0.76, 0.85], cloud: 1, ground: [0.20, 0.20, 0.205], city: [1, 1, 1], ex: 0.92, fog: [130, 1150] },
    sunset: { az: 258, el: 15, sun: [1.0, 0.60, 0.30], si: 2.7, top: [0.10, 0.16, 0.38], mid: [0.40, 0.37, 0.48], low: [1.02, 0.60, 0.34], glow: [1.6, 0.85, 0.35], cl: [1.15, 0.72, 0.52], cd: [0.42, 0.34, 0.44], cloud: 1.15, ground: [0.13, 0.11, 0.11], city: [0.75, 0.6, 0.5], ex: 1.05, fog: [110, 1000], lamp: 0.35, night: 0.45 },
    night: { az: 225, el: 52, sun: [0.50, 0.66, 1.0], si: 0.16, top: [0.006, 0.010, 0.026], mid: [0.014, 0.022, 0.048], low: [0.060, 0.062, 0.075], glow: [0.03, 0.04, 0.06], cl: [0.05, 0.05, 0.062], cd: [0.02, 0.024, 0.036], cloud: 0.9, ground: [0.035, 0.032, 0.03], city: [0.07, 0.065, 0.06], ex: 1.5, fog: [90, 760], lamp: 1.5, night: 1 },
    rain: { az: 240, el: 58, sun: [0.86, 0.92, 1.0], si: 0.28, top: [0.30, 0.34, 0.40], mid: [0.40, 0.44, 0.50], low: [0.54, 0.58, 0.63], glow: [0.1, 0.1, 0.1], cl: [0.50, 0.53, 0.58], cd: [0.26, 0.29, 0.34], cloud: 1.9, ground: [0.12, 0.125, 0.13], city: [0.62, 0.64, 0.68], ex: 0.98, fog: [50, 560], wet: 1, lamp: 0.12, night: 0.4 },
    snow: { az: 240, el: 48, sun: [0.94, 0.97, 1.0], si: 0.45, top: [0.46, 0.51, 0.58], mid: [0.58, 0.63, 0.69], low: [0.76, 0.80, 0.84], glow: [0.2, 0.2, 0.2], cl: [0.78, 0.80, 0.84], cd: [0.50, 0.54, 0.60], cloud: 1.9, ground: [0.42, 0.44, 0.47], city: [0.8, 0.82, 0.86], ex: 0.82, fog: [55, 620], snow: 0.92, night: 0.2 },
    windy: { az: 252, el: 44, sun: [1.0, 0.95, 0.86], si: 2.1, top: [0.14, 0.27, 0.52], mid: [0.38, 0.54, 0.74], low: [0.74, 0.80, 0.86], glow: [0.7, 0.65, 0.55], cl: [0.94, 0.95, 0.97], cd: [0.48, 0.53, 0.61], cloud: 1.5, ground: [0.19, 0.19, 0.19], city: [0.9, 0.9, 0.92], ex: 0.95, fog: [110, 900] },
    cloudy: { az: 246, el: 50, sun: [0.98, 0.98, 1.0], si: 0.75, top: [0.36, 0.41, 0.48], mid: [0.48, 0.53, 0.60], low: [0.64, 0.69, 0.74], glow: [0.25, 0.25, 0.24], cl: [0.70, 0.73, 0.77], cd: [0.40, 0.44, 0.50], cloud: 1.9, ground: [0.17, 0.17, 0.175], city: [0.78, 0.79, 0.82], ex: 0.95, fog: [90, 800] } };
  // (v0.10.219) 밤·비·노을에만: fx = 불빛(비친 빛·빛줄기·번짐) 세기 · neon = 반사 그림에 든 도시 불빛 · grade = 영화 같은 색 · rain = 빗줄기 · fogMix = 먼 산이 밤하늘보다 밝게 떠 보이지 않게 안개색을 하늘 쪽으로
  Object.assign(W.night, { fx: 1, neon: 0.55, grade: 1, fogMix: 0.6 }); Object.assign(W.rain, { fx: 0.5, neon: 0.25, grade: 0.55, rain: 1 }); 
  // 🌇 노을·마른 밤의 공기(v0.10.220): 값은 여러 화면이 같이 쓴다 — js/real-look.js `AIR`
  var DUSK = L.AIR.dusk, NIGHT = L.AIR.night;
  Object.assign(W.clear, L.AIR.day, { ex: 0.82 }); Object.assign(W.sunset, DUSK); Object.assign(W.night, NIGHT);
  W.rainnight = Object.assign({}, W.night, { wet: 1, rain: 1, cloud: 1.7, si: 0.12, mid: [0.020, 0.027, 0.055], low: [0.080, 0.078, 0.098], ground: [0.02, 0.02, 0.024], ex: 1.62, fog: [60, 520], fx: 1.05, neon: 0.9, damp: 0 });
  // 해질녘(실제 도로망의 사고처리) · 자율주행 화면(어두운 도면)
  W.dusk = Object.assign({}, W.sunset, { el: 7, si: 0.9, sun: [1.0, 0.55, 0.36], top: [0.045, 0.070, 0.16], mid: [0.12, 0.13, 0.23], low: [0.34, 0.24, 0.26], glow: [0.7, 0.35, 0.18], cl: [0.42, 0.30, 0.33], cd: [0.12, 0.12, 0.19], city: [0.3, 0.27, 0.28], ground: [0.06, 0.055, 0.055], ex: 1.25, lamp: 0.8, night: 0.8 });
  W.fsd = Object.assign({}, W.night, { si: 0.5, ex: 1.5, top: [0.004, 0.006, 0.012], mid: [0.004, 0.006, 0.012], low: [0.004, 0.006, 0.012], cl: [0.004, 0.006, 0.012], cd: [0.004, 0.006, 0.012], city: [0.3, 0.34, 0.42], ground: [0.02, 0.024, 0.03], fog: [90, 430], lamp: 0, night: 0 });
  S.looks = W;
  function disp(c, ex, gr) { var r = c.map(function (v) { v *= ex; return (v * (2.43 * v + 0.06)) / (v * (2.35 * v + 0.66) + 0.13); }), l = r[0] * 0.2126 + r[1] * 0.7152 + r[2] * 0.0722, t = Math.min(1, Math.max(0, (l - 0.15) / 0.65)); t = t * t * (3 - 2 * t); return r.map(function (v, i) { v = l + (v - l) * 1.12; v *= [0.985, 0.995, 1.03][i] + ([1.015, 1.0, 0.975][i] - [0.985, 0.995, 1.03][i]) * t; if (gr) { var dk = 1 - Math.min(1, l / 0.42); dk = dk * dk * (3 - 2 * dk); v *= 1 + ([0.86, 1.03, 1.10][i] - 1) * dk * gr; v += [0.0025, 0.0075, 0.0110][i] * gr; } v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }); }
  S.open = function (R, scene, cam, hq, touch) {
    S.q = q.get('skinq') || (hq ? 'high' : touch ? 'low' : 'mid'); S.scene = scene; S.R = R; R.toneMapping = T3.CustomToneMapping; L.init(R, scene, cam, { q: S.q }); scene.fog = new T3.Fog(0xcfe0f3, 130, 1150); S.kit = TG.RealKit(L); S.trees = []; L.lamps = []; L.asp = 0.74; L.crack = 0.42; L.mot = 0.14;
  };
  S.look = function (name) {
    var w = W[name] || W.clear, U = L.U, R = S.R, sc = S.scene; if (TG.LiveWx && TG.LiveWx.on) w = TG.LiveWx.tune(name, w, W); S.cur = w; L.setSun(w.az * D2, w.el * D2); L.sun.color.setRGB(w.sun[0], w.sun[1], w.sun[2]); L.sun.intensity = w.si; S.lookName = name;
    L.setSky(w); R.toneMappingExposure = w.ex; var f = disp(w.fogMix ? w.low.map(function (v, i) { return v + (w.mid[i] - v) * w.fogMix; }) : w.low, w.ex, w.grade); sc.fog.color.setRGB(f[0], f[1], f[2]); sc.fog.near = w.fog[0]; sc.fog.far = w.fog[1];
    U.rSnow.value = w.snow || 0; U.rWet.value = w.wet || (w.damp || 0) * 0.55; U.rLamp.value = w.lamp || 0; U.rNight.value = w.night || 0; U.rGrade.value = w.grade || 0; if (TG.NightFx) TG.NightFx.set(sc, L, w); S.dirty = true; return w;
  };
  S.weather = function (name, P, world, terrain) {
    world.hemi.visible = false; world.hemi.intensity = 0; S.look(name);
    var M = TG.mats || {}; (M.road || []).concat(M.ground || []).forEach(function (m) { m.color.setHex(0xffffff); }); (M.facade || []).forEach(function (m) { m.emissive.setHex(P.dark ? 0x2a2210 : 0); m.emissiveMap = P.dark ? m.map : null; m.needsUpdate = true; });
    if (terrain.skyMesh) terrain.skyMesh.visible = false; if (terrain.cloudMesh) terrain.cloudMesh.visible = false;
  };

  // ───────── 굽기 ─────────
  S.mark = function (o) { o.traverse(function (m) { if (m.isMesh) { m.userData.st = true; m.castShadow = false; } }); S.dirty = true; };
  function markAll() { S.scene.children.forEach(function (o) { if (!o.isMesh || o.matrixAutoUpdate || o.userData.st || o.userData.noBake || o === L.dome) return; var g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.userData.st = true; o.castShadow = false; }); }
  S.area = null;
  var JOB = null;
  function go(soft, h, x, z) { if (JOB) { JOB.drop(); JOB = null; } if (!soft) return L.bake(h, x, z); JOB = L.bakeJobs(h, x, z, 4); return 0; }   // 달리는 중이면 토막으로 나눠 굽는다(멎지 않게)
  S.bake = function (x, z, soft) {
    if (!L.beforeBake) L.beforeBake = S.beforeBake; markAll(); if (!S.city) { var hn = L.q === 'low' ? 210 : 260; S.roam = true; S.area = [x || 0, z || 0, hn]; S.dirty = false; return go(soft, hn, x || 0, z || 0); } var c = S.city, X = c.xs, Z = c.zs, cx = (X[0] + X[X.length - 1]) / 2, cz = (Z[0] + Z[Z.length - 1]) / 2, h = Math.max(X[X.length - 1] - X[0], Z[Z.length - 1] - Z[0]) / 2 + 60, HM = L.q === 'low' ? 230 : 280;
    var out = x !== undefined && Math.max(Math.abs(x - cx), Math.abs(z - cz)) > h - 20; S.roam = false;   // 도시 밖(연습 서킷·순환도로·따로 세운 무대)은 보는 자리를 가운데로
    if (h > HM || out) { h = HM; cx = x === undefined ? cx : x; cz = z === undefined ? cz : z; S.roam = true; } S.area = [cx, cz, h]; S.dirty = false; return go(soft, h, cx, cz);
  };
  S.focus = function (x, z) { L.focus(x, z); L.sun.target.updateMatrixWorld(); S.fx = x; S.fz = z; if (S.area && Math.max(Math.abs(x - S.area[0]), Math.abs(z - S.area[1])) > S.area[2] - (S.roam ? 95 : 20)) S.moved = true; };
  var t0 = 0, lodT = 0, V = new T3.Vector3();
  S.frame = function (cam) {
    var t = performance.now(), dt = Math.min(0.1, (t - t0) / 1000); t0 = t; L.U.rTime.value += dt; cam.getWorldPosition(V); L.dome.position.copy(V); if (L.flare) L.flare(); if (!S.city && !S.net) return; if (S.moved && !S.dirty && !JOB) { var far0 = S.area && Math.max(Math.abs(S.fx - S.area[0]), Math.abs(S.fz - S.area[1])) > S.area[2] - 10; S.bake(S.fx, S.fz, !far0); } S.moved = false; if (S.dirty) S.bake(S.fx, S.fz); if (JOB) { JOB.shift()(); if (!JOB.length) JOB = null; }
    lod(V, cam);
  };

  // ───────── 나무: 칸(120m)마다 묶어 가까운 칸은 잎이 많은 모양, 먼 칸은 성긴 모양 ─────────
  var tiles = {}, TS = 120, bigs = [];
  S.tree = function (x, y, z, s, dark) { S.trees.push([x, y, z, s, dark ? 1 : 0]); };
  /* 나무는 모양(셋)마다 가까운 것·먼 것 두 묶음뿐 — 보이는 칸이 바뀔 때만 자리를 다시 채운다(폰: 그리기 천여 번 → 열두 번) */
  var TK = [], TB = null, treeSig = '', FR = new T3.Frustum(), PM = new T3.Matrix4(), SP = new T3.Sphere();
  function near() { return L.q === 'low' ? 75 : L.q === 'mid' ? 120 : 170; }
  function fill(pick) {   // pick(칸) → 0 안 그림 · 1 가까운 모양 · 2 먼 모양
    for (var a = 0; a < 3; a++) { var K = TK[a]; if (!K) continue; var c = [0, 0], h = [K.n, K.f]; for (var i = 0; i < K.tiles.length; i++) { var t = K.tiles[i], w = pick(t.T); if (!w) continue; var o = h[w - 1], q = c[w - 1]; o.mat.set(t.m, q * 16); o.col.set(t.c, q * 3); c[w - 1] = q + t.c.length / 3; }
      [K.n, K.f].forEach(function (o, w) { o.ms.forEach(function (m) { m.count = c[w]; m.visible = c[w] > 0; }); o.im.updateRange.count = c[w] * 16; o.ic.updateRange.count = c[w] * 3; o.im.needsUpdate = true; o.ic.needsUpdate = true; }); }
  }
  function lod(p, cam) {
    var far = S.scene.fog.far + 40, nr = near(), sg = ''; PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FR.setFromProjectionMatrix(PM);
    for (var k in tiles) { var t = tiles[k], d = Math.hypot(p.x - t.x, p.z - t.z) - TS * 0.7, w = 0; if (d < far && !S.noTree) { SP.center.set(t.x, t.y + 6, t.z); SP.radius = TS * 0.75 + 14; if (d < 0 || FR.intersectsSphere(SP)) w = d < nr ? 1 : 2; } t.w = w; sg += w; }
    if (sg !== treeSig) { treeSig = sg; fill(function (t) { return t.w; }); }
    far += 60; for (var i = 0; i < bigs.length; i++) { var b = bigs[i], q = b.geometry.boundingSphere; b.visible = p.distanceTo(q.center) - q.radius < far; }
  }
  S.beforeBake = function (x, z, h) { if (!TK.length) return; fill(function (t) { return Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) < h + TS ? 1 : 0; }); treeSig = ''; };
  var CRW = null;
  S.plant = function () {
    if (!S.trees.length) return; var K = S.kit, low = L.q === 'low', N = low ? 84 : 150; if (!CRW) CRW = [[K.crown(3, N, 1.95, 4.3, 2.7, 0.66), K.crown(8, N, 2.15, 4.6, 2.9, 0.66), K.crown(14, N, 1.7, 4.8, 2.6, 0.62)], [K.crown(3, 20, 1.95, 4.3, 2.7, 1.25), K.crown(8, 20, 2.15, 4.6, 2.9, 1.3), K.crown(14, 20, 1.7, 4.8, 2.6, 1.2)]]; var A = CRW[0], B = CRW[1], bark = L.concrete(0x5d4f42, 0.95), r = TG.makeRNG(99), M = new T3.Matrix4(), Q = new T3.Quaternion(), P = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0), C = new T3.Color(), G = {};
    S.trees.forEach(function (t, i) { var k = Math.floor(t[0] / TS) + ',' + Math.floor(t[2] / TS), g = G[k] || (G[k] = { x: (Math.floor(t[0] / TS) + 0.5) * TS, z: (Math.floor(t[2] / TS) + 0.5) * TS, y: 0, n: 0, l: [[], [], []] }); g.y += t[1]; g.n++; g.l[i % 3].push([t, r() * 6.283, 0.92 + r() * 0.16, r()]); });
    var per = [[], [], []]; Object.keys(G).forEach(function (k) { var g = G[k], T = tiles[k] || (tiles[k] = { x: g.x, z: g.z, y: g.y / g.n, w: 0 });
      g.l.forEach(function (list, a) { if (!list.length) return; var mt = new Float32Array(list.length * 16), cl = new Float32Array(list.length * 3); list.forEach(function (e, i) { var t = e[0], s = t[3] * e[2], v = 0.82 + e[3] * 0.34; M.compose(P.set(t[0], t[1], t[2]), Q.setFromAxisAngle(UP, e[1]), Sc.set(s, s, s)); M.toArray(mt, i * 16); if (t[4]) C.setRGB(v * 0.62, v * 0.80, v * 0.72); else C.setRGB(v * (0.92 + e[3] * 0.16), v, v * 0.9); C.toArray(cl, i * 3); }); per[a].push({ T: T, m: mt, c: cl }); }); });
    per.forEach(function (list, a) { if (!list.length) return; var K0 = TK[a], all = (K0 ? K0.tiles : []).concat(list), n = all.reduce(function (s, t) { return s + t.c.length / 3; }, 0); if (K0) [K0.n, K0.f].forEach(function (o) { o.ms.forEach(function (m) { S.scene.remove(m); m.dispose && m.dispose(); }); });
      function set(g, st) { var mat = new Float32Array(n * 16), col = new Float32Array(n * 3), im = new T3.InstancedBufferAttribute(mat, 16), ic = new T3.InstancedBufferAttribute(col, 3), ms = []; im.setUsage(T3.DynamicDrawUsage); ic.setUsage(T3.DynamicDrawUsage); [[g.leaf, K.leaf, 1], [g.trunk, bark, 0]].forEach(function (q) { if (!q[0]) return; var m = new T3.InstancedMesh(q[0], q[1], 1); m.instanceMatrix = im; if (q[2]) m.instanceColor = ic; m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.userData.st = st; if (!st) m.userData.noBake = true; S.scene.add(m); ms.push(m); }); return { mat: mat, col: col, im: im, ic: ic, ms: ms }; }
      TK[a] = { tiles: all, n: set(A[a], true), f: set(B[a], false) }; }); treeSig = ''; S.trees = []; S.dirty = true;
  };

  // ───────── 바닥 ─────────
  function m1(k, f) { return S.mats[k] || (S.mats[k] = f()); }
  var MAC = 'uniform sampler2D rMac;\n';
  // 게임 땅(정점색): 풀밭·흙·바위 무늬를 색에 얹는다
  // 계절(v0.10.224): 풀빛 변수 하나를 겨울 누런 빛·가을 빛으로 바꾸는 셰이더 한 줄
  function sea(v) { var c = { winter: 'vec3(1.72, 1.42, 0.90)', autumn: 'vec3(1.50, 1.30, 0.66)' }[TG.season]; return c ? ' ' + v + ' = mix(' + v + ', dot(' + v + ', vec3(0.4, 0.5, 0.1)) * ' + c + ', ' + (TG.season === 'winter' ? '0.92' : '0.5') + ');' : ''; }
  S.earth = function () { return m1('earth', function () { return wear(new SM0({ vertexColors: true, roughness: 0.96, envMapIntensity: 0.4 }), false, { key: 'earth', sn: '1.0', un: { rMac: { value: L.macro() }, rGr: { value: L.grass().map } }, fp: MAC + 'uniform sampler2D rGr;\n', fc: 'vec3 g0 = pow(texture2D(rGr, vRW.xz / 2.6).rgb, vec3(2.2)) * 1.25, g1 = texture2D(rMac, vRW.xz / 53.0).rgb; float gk = smoothstep(0.0, 0.05, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)), hl = smoothstep(5.0, 22.0, vRW.y) * gk; float ca = texture2D(rMac, vRW.xz / 37.0).b, cb = texture2D(rMac, vRW.zx / 90.0 + 0.4).b; vec3 gd = diffuseColor.rgb * (0.62 + 0.7 * g1.r); vec3 gl = mix(vec3(dot(gd, vec3(0.33))) * vec3(0.42, 0.48, 0.30), g0 * vec3(0.66, 0.66, 0.66), 0.74) * (0.68 + 0.5 * g1.r); vec3 fo = vec3(0.026, 0.042, 0.016) * (0.35 + 2.1 * smoothstep(0.30, 0.68, ca) * (0.6 + 0.8 * cb)); ' + sea('gl') + sea('fo') + (TG.season === 'winter' ? ' fo *= 1.5;' : '') + ' diffuseColor.rgb = mix(gd, mix(gl, fo, hl), gk);' }); }); };
  // 연결로·순환도로 포장: 세계 좌표 무늬
  S.link = function () { return m1('link', function () { return wear(new SM0({ vertexColors: true, map: L.road().map, normalMap: L.road().normalMap, normalScale: new T3.Vector2(0.5, 0.5), roughness: 0.93, envMapIntensity: 0.55 }), false, { key: 'link', sn: '0.28 + 0.5 * texture2D(rMac, vRW.xz / 5.3).b', un: { rMac: { value: L.macro() } }, fp: MAC, ve: 'vUv = vRW.xz * 0.8;', fn: L.PUD, fc: 'vec3 q1 = texture2D(rMac, vRW.xz / 61.0).rgb, q2 = texture2D(rMac, vRW.zx / 13.7 + 0.31).rgb; float det = texture2D(map, vUv).r; float v = 0.108 * (0.45 + det * 0.95) * (0.76 + q1.r * 0.50) * (0.94 + q2.b * 0.14); v *= 1.0 - 0.4 * texture2D(rMac, vRW.xz / 27.0).g; vec3 vc = vec3(1.0);\n#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )\n vc = pow(vColor.rgb, vec3(2.2));\n#endif\n float sa = smoothstep(0.10, 0.30, max(vc.r, max(vc.g, vc.b)) - min(vc.r, min(vc.g, vc.b))); diffuseColor.rgb = mix(vec3(v * 1.02, v, v * 0.985), vc * (0.42 + 0.3 * det) * (0.8 + 0.3 * q1.r), sa);' }); }); };
  // 노면 칠(정점색): 닳아서 아스팔트가 비친다
  S.marks = function (order) { return m1('mk' + (order || 0), function () { return wear(new SM0({ vertexColors: true, roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 - (order || 0), polygonOffsetUnits: -2 - (order || 0), envMapIntensity: 0.6 }), false, { key: 'mark', sn: '0.42', un: { rMac: { value: L.macro() } }, fp: MAC, fc: 'float a1 = texture2D(rMac, vRW.xz / 2.3).b, a2 = texture2D(rMac, vRW.zx / 23.0).r; float al = smoothstep(0.36, 0.47, a1 * 0.72 + a2 * 0.36); diffuseColor.rgb *= 0.62 + 0.22 * a2; diffuseColor.a = 0.32 + 0.66 * al;' }); }); };
  // 난간·기둥·지붕·표지 뒤판처럼 색만 있던 것: 옅은 얼룩과 아래쪽 때
  S.solid = function () { return wear(new SM0({ vertexColors: true, roughness: 0.74, metalness: 0, envMapIntensity: 0.85 }), false, { key: 'solid', sn: '1.0', un: { rMac: { value: L.macro() } }, fp: MAC, fc: 'float s1 = texture2D(rMac, vec2((vRW.x + vRW.z) / 11.0, vRW.y / 23.0) + vRW.xz * 0.013).b, s2 = texture2D(rMac, vRW.xz / 31.0).r; diffuseColor.rgb *= (0.84 + 0.22 * s1) * (0.88 + 0.22 * s2);' }); };
  // 풀밭과 보도가 한 덩어리인 바닥: 초록은 풀, 그 밖은 보도블록
  S.ground2 = function () { return m1('ground2', function () { var pv = L.paver([176, 170, 160], 1), g = L.grass(); return wear(new SM0({ vertexColors: true, roughness: 0.92, envMapIntensity: 0.45 }), false, { key: 'g2', sn: '1.0', un: { rMac: { value: L.macro() }, rGr: { value: g.map }, rPv: { value: pv.map } }, fp: MAC + 'uniform sampler2D rGr; uniform sampler2D rPv;\n', fc: 'vec3 g0 = pow(texture2D(rGr, vRW.xz / 2.6).rgb, vec3(2.2)), p0 = pow(texture2D(rPv, vRW.xz * 0.5).rgb, vec3(2.2)), g1 = texture2D(rMac, vRW.xz / 47.0).rgb; float gk = smoothstep(0.0, 0.03, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));' + sea('g0') + ' diffuseColor.rgb = mix(p0 * (0.74 + 0.46 * g1.r), g0 * mix(vec3(0.50, 0.54, 0.44), vec3(0.80, 0.75, 0.66), g1.r), gk);' }); }); };
  // 노면 글자(그림): 칠과 똑같이 닳고 빛을 받는다
  S.text = function (map, order) { return wear(new SM0({ map: map, roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 0.6 }), false, { key: 'text', sn: '0.42', un: { rMac: { value: L.macro() } }, fp: MAC, fc: 'float a1 = texture2D(rMac, vRW.xz / 2.3).b, a2 = texture2D(rMac, vRW.zx / 23.0).r; diffuseColor.rgb *= 0.62 + 0.22 * a2; diffuseColor.a *= 0.30 + 0.68 * smoothstep(0.36, 0.47, a1 * 0.72 + a2 * 0.36);' }); };
  function put(geo, mat, o) { o = o || {}; if (!geo.n) return null; var m = new T3.Mesh(geo.build(), mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; m.userData.st = true; if (o.name) m.name = o.name; S.scene.add(m); return m; }
  S.road = function (city, cfg) {
    var Geo = S.kit.Geo, G = new Geo(), xs = city.xs, zs = city.zs, hV = city.halfV, hH = city.halfH, EXT = city.EXT, nx = xs.length, nz = zs.length, i, j, UV = 1.25;
    // 바퀴 자국 자리: 차로 단위 가로 자리(차선에서 정수) · 1 = 세로길 2 = 가로길
    function strip(ax, fixed, half, a, b) { if (b - a < 0.05) return; if (b - a > 60) { for (var n = Math.ceil((b - a) / 48), w = (b - a) / n, t = 0; t < n; t++) strip(ax, fixed, half, a + w * t, a + w * (t + 1)); return; } [-1, 1].forEach(function (sd) { var k = function (x, z) { return [Math.max(0, (Math.abs((ax === 'v' ? x : z) - fixed) - 0.25)) / cfg.LANE_W, ax === 'v' ? 1 : 2]; }, e = fixed + sd * half; if (ax === 'v') G.rect(Math.min(fixed, e), a, Math.max(fixed, e), b, 0.05, k, UV); else G.rect(a, Math.min(fixed, e), b, Math.max(fixed, e), 0.05, k, UV); }); }
    for (i = 0; i < nx; i++) { for (j = 0; j < nz; j++) G.rect(xs[i] - hV[i], zs[j] - hH[j], xs[i] + hV[i], zs[j] + hH[j], 0.05, null, UV); if (city.hasStub('v', i, 0)) strip('v', xs[i], hV[i], zs[0] - EXT, zs[0] - hH[0]); for (j = 0; j < nz - 1; j++) strip('v', xs[i], hV[i], zs[j] + hH[j], zs[j + 1] - hH[j + 1]); if (city.hasStub('v', i, 1)) strip('v', xs[i], hV[i], zs[nz - 1] + hH[nz - 1], zs[nz - 1] + EXT); else if (city.hasStub('v', i, 0)) strip('v', xs[i], hV[i], zs[nz - 1] + hH[nz - 1], zs[nz - 1] + EXT); }
    for (j = 0; j < nz; j++) { if (city.hasStub('h', j, 0)) { strip('h', zs[j], hH[j], xs[0] - EXT, xs[0] - hV[0]); } if (city.hasStub('h', j, 1) || city.hasStub('h', j, 0)) strip('h', zs[j], hH[j], xs[nx - 1] + hV[nx - 1], xs[nx - 1] + EXT); for (i = 0; i < nx - 1; i++) strip('h', zs[j], hH[j], xs[i] + hV[i], xs[i + 1] - hV[i + 1]); }
    put(G, L.road(), { name: 'skRoad' }); S.city = city;
  };
  // 산 하나(우면산): 매끈한 언덕 + 숲
  S.hill = function (o) {
    var g = new T3.BufferGeometry(), P = [], C = [], I = [], NR = 16, NA = 48, i, j, r = TG.makeRNG(31), H = function (u, a) { return o.h * Math.pow(Math.max(0, Math.cos(Math.min(1, u) * Math.PI / 2)), 1.35) * (1 + 0.10 * Math.sin(a * 3 + 1) * u + 0.07 * Math.sin(a * 5 + u * 6)); };
    for (i = 0; i <= NR; i++) for (j = 0; j <= NA; j++) { var u = i / NR, a = j / NA * 6.28318, d = u * o.r * 1.12; P.push(o.x + Math.cos(a) * d, o.y - 0.4 + H(u, a), o.z + Math.sin(a) * d); C.push(0.31, 0.47, 0.25); }
    for (i = 0; i < NR; i++) for (j = 0; j < NA; j++) { var k = i * (NA + 1) + j; I.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); }
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); var m = new T3.Mesh(g, S.earth()); m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'skHill'; m.userData.st = true; S.scene.add(m);
    for (i = 0; i < 230; i++) { var b = r() * 6.283, v = Math.sqrt(r()) * 0.94; S.tree(o.x + Math.cos(b) * v * o.r * 1.12, o.y - 0.9 + H(v, b), o.z + Math.sin(b) * v * o.r * 1.12, 0.85 + r() * 0.7, true); }
  };
  // 유리: 하늘과 둘레를 비춘다
  S.glass = function () { return m1('glass', function () { return wear(new SM0({ vertexColors: true, roughness: 0.10, metalness: 0.55, envMapIntensity: 1.15 }), false, { key: 'b' }); }); };
  S.walk = function () { var m = L.paver([176, 170, 160], 1); return m1('walk', function () { return wear(new SM0({ map: m.map, normalMap: m.normalMap, normalScale: new T3.Vector2(0.7, 0.7), roughness: 0.88, envMapIntensity: 0.55 }), true, { ground: true, key: 'walk', sn: '0.9', un: { rMac: { value: L.macro() } }, fp: MAC, ve: 'vUv = vRW.xz * 0.5;', fc: 'vec3 pm = texture2D(rMac, vRW.xz / 19.0).rgb; diffuseColor.rgb *= 0.74 + 0.46 * pm.r; diffuseColor.rgb *= 0.88 + 0.22 * texture2D(rMac, vRW.zx / 3.1).b;' }); }); };
  // 블록 안쪽 빈터: 시멘트 마당·아스팔트 마당·풀밭이 섞인다(그림)
  S.lot = function () { return m1('lot', function () { return wear(new SM0({ map: L.road().map, roughness: 0.93, envMapIntensity: 0.5 }), true, { ground: true, key: 'lot', sn: '0.95', un: { rMac: { value: L.macro() }, rGr: { value: L.grass().map } }, fp: MAC + 'uniform sampler2D rGr;\n', ve: 'vUv = vRW.xz * 0.8;', fc: 'vec3 n1 = texture2D(rMac, vRW.xz / 260.0).rgb, n2 = texture2D(rMac, vRW.zx / 61.0 + 0.2).rgb, n3 = texture2D(rMac, vRW.xz / 9.0).rgb; vec3 g0 = pow(texture2D(rGr, vRW.xz / 2.6).rgb, vec3(2.2)) * mix(vec3(0.44, 0.45, 0.40), vec3(0.72, 0.66, 0.60), n2.r); ' + sea('g0') + ' float det = diffuseColor.r, eL = n1.r * 0.75 + n2.r * 0.25 + (n3.b - 0.5) * 0.10; vec3 cAs = vec3(0.105, 0.103, 0.10) * (0.5 + det * 0.8) * (0.7 + 0.6 * n2.r), cCe = vec3(0.205, 0.197, 0.182) * (0.6 + det * 0.45) * (0.7 + 0.6 * n2.r); diffuseColor.rgb = mix(cAs, cCe, smoothstep(0.44, 0.47, eL)); diffuseColor.rgb = mix(diffuseColor.rgb, g0, smoothstep(0.53, 0.56, eL)); diffuseColor.rgb *= diffuse;' }); }); };
  S.curb = function () { return m1('curb', function () { return wear(new SM0({ map: L.concrete(0xcfccc4).map, vertexColors: true, roughness: 0.86, envMapIntensity: 0.6 }), false, { key: 'curb', sn: '0.8', un: { rMac: { value: L.macro() } }, fp: MAC, ve: 'vUv = vRW.xz * 0.7;', fc: 'diffuseColor.rgb *= 1.05; diffuseColor.rgb *= 0.55 + 0.45 * step(0.012, abs(fract((vRW.x + vRW.z)) - 0.5) * 2.0);' }); }); };
  S.park = function () { var g = L.grass(); return m1('park', function () { return wear(new SM0({ map: g.map, normalMap: g.normalMap, roughness: 0.95, envMapIntensity: 0.35 }), true, { ground: true, key: 'park', sn: '1.0', un: { rMac: { value: L.macro() } }, fp: MAC, ve: 'vUv = vRW.xz * 0.42;', fc: 'vec3 gm = texture2D(rMac, vRW.xz / 47.0).rgb; diffuseColor.rgb *= mix(vec3(0.80, 0.86, 0.70), vec3(1.25, 1.16, 1.02), gm.r); diffuseColor.rgb *= 0.8 + 0.4 * texture2D(rMac, vRW.zx / 7.0).r;' + sea('diffuseColor.rgb') }); }); };

  // ───────── 건물: 자리·높이는 city 그대로, 겉만 새로 ─────────
  var BK = null;
  function bk() { if (BK) return BK; var Geo = S.kit.Geo; return (BK = { f: {}, rf: new Geo(), gd: new Geo(), sg: new Geo() }); }
  function wall(kind, x0, x1, y0, y1, z0, z1, col) {   // 네 벽: 창 칸이 벽 끝에서 잘리지 않게 칸 수를 맞춘다
    var F = kind === 'shop' ? S.kit.shops() : kind === 'lobby' ? S.kit.lobby() : S.kit.face(kind), B = bk(), g = B.f[kind] || (B.f[kind] = { g: new S.kit.Geo(), m: F.m }), bay = { apt: 2, hosp: 6, dept: 3, hotel: 4, office: 8, inst: 4, low0: 4, low1: 3, low2: 4, shop: 10, lobby: 4 }[kind] || 4, rows = { apt: 5, dept: 3, low0: 3, low1: 3, low2: 3, shop: 1, lobby: 1 }[kind] || 4, u = function (w) { return Math.max(1, Math.round(w / F.w * bay)) / bay; }, v = Math.max(1, Math.round((y1 - y0) / F.h * rows)) / rows, o = (Math.abs(Math.round(x0 * 7 + z0 * 13)) % bay) / bay, W1 = u(x1 - x0), D1 = u(z1 - z0), Q = g.g;
    Q.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [o, 0, o + W1, v], col); Q.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [o, 0, o + W1, v], col); Q.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [o, 0, o + D1, v], col); Q.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [o, 0, o + D1, v], col);
  }
  function top(x0, x1, y, z0, z1, r, big) {   // 옥상: 난간턱·바닥·실외기·옥탑·물탱크
    var B = bk(), R = B.rf, G = B.gd, w = x1 - x0, d = z1 - z0, t = 0.28, h = 1.05; R.box(x0 - 0.12, x1 + 0.12, y - 0.35, y + h, z0 - 0.12, z0 + t, 1, 2); R.box(x0 - 0.12, x1 + 0.12, y - 0.35, y + h, z1 - t, z1 + 0.12, 1, 2); R.box(x0 - 0.12, x0 + t, y - 0.35, y + h, z0, z1, 1, 2); R.box(x1 - t, x1 + 0.12, y - 0.35, y + h, z0, z1, 1, 2); R.rect(x0, z0, x1, z1, y + 0.02, null, 3);
    var px = x0 + w * (0.18 + r() * 0.2), pz = z0 + d * (0.2 + r() * 0.3), pw = Math.min(6, w * 0.34), pd = Math.min(5, d * 0.34); R.box(px, px + pw, y, y + 2.9, pz, pz + pd, 0.96, 2); R.box(px - 0.15, px + pw + 0.15, y + 2.9, y + 3.1, pz - 0.15, pz + pd + 0.15, 0.8, 2);
    for (var i = 0, n = big ? 6 : 3; i < n; i++) { var ax = x0 + w * (0.58 + (i % 3) * 0.12), az = z0 + d * (0.62 + (i / 3 | 0) * 0.16); if (ax + 1 < x1 - 0.5 && az + 0.8 < z1 - 0.5) { G.box(ax, ax + 0.95, y + 0.12, y + 1.05, az, az + 0.7, [0.62, 0.64, 0.65]); } }
    if (!big && r() < 0.6) G.tube([x1 - w * 0.22, y + 0.3, z0 + d * 0.24], [x1 - w * 0.22, y + 2.0, z0 + d * 0.24], 0.85, 0.85, 12, [0.55, 0.62, 0.66]);
  }
  S.building = function (b) {
    var r = TG.makeRNG(b.seed + 11), x0 = b.x0, x1 = b.x1, z0 = b.z0, z1 = b.z1, h = b.h, s = b.seed % 6, c = 0.92 + r() * 0.12, tn = [[c, c, c], [c * 1.02, c * 0.99, c * 0.94], [c * 0.93, c * 0.97, c * 1.02]][b.seed % 3], y = 0.2, B = bk(), w = x1 - x0, d = z1 - z0;
    if (b.style === 'tower') {
      var h1 = Math.round(h * 0.62 / 3.7) * 3.7, ix = w * 0.11, iz = d * 0.11; wall('lobby', x0 + 0.5, x1 - 0.5, y, y + 5, z0 + 0.5, z1 - 0.5, 1); B.rf.box(x0 - 0.2, x1 + 0.2, y + 5, y + 5.7, z0 - 0.2, z1 + 0.2, 0.9, 2); wall('office', x0, x1, y + 5.7, h1, z0, z1, tn); top(x0, x1, h1, z0, z1, r, true); wall('office', x0 + ix, x1 - ix, h1, h, z0 + iz, z1 - iz, tn); top(x0 + ix, x1 - ix, h, z0 + iz, z1 - iz, r, true);
      if (b.seed % 3 === 0) { B.gd.tube([(x0 + x1) / 2, h, (z0 + z1) / 2], [(x0 + x1) / 2, h + 11, (z0 + z1) / 2], 0.22, 0.08, 6, [0.75, 0.76, 0.78]); } return;
    }
    if (b.style === 'apt') { wall('apt', x0, x1, y, h, z0, z1, tn); top(x0, x1, h, z0, z1, r, false); return; }
    if (b.style === 'shop') { var k = ['low0', 'low1', 'low2', 'low1', 'low0', 'low2'][s]; wall('shop', x0, x1, y, y + 5, z0, z1, 1); B.rf.box(x0 - 0.35, x1 + 0.35, y + 4.9, y + 5.15, z0 - 0.35, z1 + 0.35, 0.72, 2); wall(k, x0, x1, y + 5.1, h, z0, z1, tn); top(x0, x1, h, z0, z1, r, false); return; }
    var kd = ['office', 'inst', 'hotel', 'office', 'hosp', 'dept'][s]; if (h < 13) kd = 'inst'; wall('lobby', x0, x1, y, y + 5, z0, z1, 1); B.rf.box(x0 - 0.3, x1 + 0.3, y + 4.95, y + 5.35, z0 - 0.3, z1 + 0.3, 0.85, 2); wall(kd, x0, x1, y + 5.3, h, z0, z1, tn); top(x0, x1, h, z0, z1, r, h > 26);
  };
  // 랜드마크(병원·쌍둥이·무역센터 모양)의 벽도 같은 외벽으로: walls.X.box 와 같은 인자
  // 실제 윤곽 건물(1:1 지도 · js/realbuild.js): 윤곽·높이는 자료 그대로, 외벽 무늬만 그림
  var RT = {}, RK = 320;
  S.outline = function (p, y0, h, st, bi, ar, c) {
    var key = Math.floor(c[0] / RK) + ',' + Math.floor(c[1] / RK), keep = BK, B = BK = RT[key] || (RT[key] = { f: {}, rf: new S.kit.Geo(), gd: new S.kit.Geo(), sg: null }), r = TG.makeRNG(bi + 5), n = p.length, a2 = 0, i, v = 0.90 + r() * 0.14, tn = [[v, v, v], [v * 1.02, v * 0.985, v * 0.93], [v * 0.93, v * 0.97, v * 1.02]][bi % 3];
    for (i = 0; i < n; i++) { var q0 = p[i], q1 = p[(i + 1) % n]; a2 += q0[0] * q1[1] - q1[0] * q0[1]; }
    var pts = a2 > 0 ? p : p.slice().reverse(), kind = st === 'apt' ? 'apt' : st === 'tower' ? ['office', 'hotel', 'office'][bi % 3] : st === 'shop' ? ['low0', 'low1', 'low2'][bi % 3] : st === 'office' ? ['office', 'inst', 'hotel', 'dept'][bi % 4] : ['low1', 'low2', 'inst', 'low0'][bi % 4], g0 = st === 'apt' || h < 5 ? 0 : 5, gk = st === 'shop' || (st === 'conc' && h < 20) ? 'shop' : 'lobby', bay = { apt: 2, hosp: 6, dept: 3, hotel: 4, office: 8, inst: 4, low1: 3, shop: 10 }, rows = { apt: 5, dept: 3, low0: 3, low1: 3, low2: 3 };
    function side(k, y1, y2, col) { if (y2 - y1 < 0.05) return; var F = k === 'shop' ? S.kit.shops() : k === 'lobby' ? S.kit.lobby() : S.kit.face(k), G = (B.f[k] || (B.f[k] = { g: new S.kit.Geo(), m: F.m })).g, bn = bay[k] || 4, vv = k === 'shop' || k === 'lobby' ? 1 : Math.max(1, Math.round((y2 - y1) / F.h * (rows[k] || 4))) / (rows[k] || 4); for (var j = 0; j < n; j++) { var a = pts[j], b = pts[(j + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.2) continue; var nb = Math.round(l / F.w * bn), u = nb < 1 ? 0.04 : nb / bn, o = nb < 1 ? 0 : ((bi + j) % bn) / bn; G.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y2, a[1]], [b[0], y2, b[1]], [o, 0, o + u, vv], col); } }
    var yb = y0 + Math.min(g0, h), yt = y0 + h + 0.9; if (g0) side(gk, y0, yb, 1); side(kind, yb, y0 + h, tn);
    for (i = 0; i < n; i++) { var s0 = pts[i], s1 = pts[(i + 1) % n]; if (Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) < 0.2) continue; B.rf.quad([s1[0], y0 + h, s1[1]], [s0[0], y0 + h, s0[1]], [s0[0], yt, s0[1]], [s1[0], yt, s1[1]], [0, 0, 4, 0.5], 0.92); B.rf.quad([s0[0], y0 + h, s0[1]], [s1[0], y0 + h, s1[1]], [s1[0], yt, s1[1]], [s0[0], yt, s0[1]], [0, 0, 4, 0.5], 0.8); }
    var con = pts.map(function (q) { return new T3.Vector2(q[0], q[1]); }), tri = T3.ShapeUtils.triangulateShape(con, []), b0 = B.rf.n; pts.forEach(function (q) { B.rf.v(q[0], y0 + h, q[1], 0, 1, 0, q[0] / 3, q[1] / 3, 0.9); }); tri.forEach(function (t) { B.rf.I.push(b0 + t[0], b0 + t[2], b0 + t[1]); });
    if (ar > 160) { var s = Math.min(5, Math.sqrt(ar) * 0.22), hh = 2.8; B.rf.box(c[0] - s / 2, c[0] + s / 2, y0 + h, y0 + h + hh, c[1] - s / 2, c[1] + s / 2, 0.96, 2); if (ar > 400) for (i = 0; i < 4; i++) B.gd.box(c[0] + s * 0.8 + i * 1.3, c[0] + s * 0.8 + i * 1.3 + 0.95, y0 + h, y0 + h + 1, c[1] - 0.4, c[1] + 0.3, [0.62, 0.64, 0.65]); }
    BK = keep;
  };
  S.outlines = function (g) { var par = S.scene, keep = BK; Object.keys(RT).forEach(function (k) { var n0 = g.children.length; BK = RT[k]; S.scene = g; S.buildings(); S.scene = par; g.children.slice(n0).forEach(function (m) { m.geometry.computeBoundingSphere(); bigs.push(m); }); }); RT = {}; BK = keep; S.dirty = true; };
  // 빈터에 나무(그림): 건물·차도 위에는 심지 않는다
  // 가로수(그림): 보도 안쪽 줄에 14m 마다. 교차로 22m 안(신호·횡단보도 시야), 기둥·표지·승강장 2.4m 안, 건물 2m 안에는 심지 않는다
  S.street = function (city, near) {
    var H = {}, xs = city.xs, zs = city.zs, r = TG.makeRNG(818), n = 0; (TG.FAC || []).forEach(function (f) { var k = Math.floor(f.x / 8) + ',' + Math.floor(f.z / 8); (H[k] = H[k] || []).push(f); });
    function clear(x, z) { var a = Math.floor(x / 8), b = Math.floor(z / 8); for (var i = a - 1; i <= a + 1; i++) for (var j = b - 1; j <= b + 1; j++) { var l = H[i + ',' + j]; if (l) for (var k = 0; k < l.length; k++) if (Math.hypot(l[k].x - x, l[k].z - z) < 2.4 + l[k].r) return false; } return !(city.onRoadAny && [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(function (o) { return city.onRoadAny(x + o[0], z + o[1]); })) && !near(x, z); }
    function row(ax, idx, half) { var F = ax === 'v' ? xs[idx] : zs[idx], A = ax === 'v' ? zs : xs, hs = ax === 'v' ? city.halfH : city.halfV; for (var j = 0; j < A.length - 1; j++) [-1, 1].forEach(function (sd) { for (var s = A[j] + hs[j] + 22 + r() * 4; s < A[j + 1] - hs[j + 1] - 22; s += 14) { var o = F + sd * (half + 3.4), x = ax === 'v' ? o : s, z = ax === 'v' ? s : o; if (!clear(x, z)) continue; var sc = 0.82 + r() * 0.16; S.tree(x, 0.2, z, sc, false); TG.facReg('tree', x, z, 0.16, 0.2, 2.6); n++; } }); }
    var i; for (i = 0; i < xs.length; i++) row('v', i, city.halfV[i]); for (i = 0; i < zs.length; i++) row('h', i, city.halfH[i]); return n;
  };
  S.fill = function (city, polys) {
    var H = {}, CS = 40, r = TG.makeRNG(404), n = 0, k; polys.forEach(function (p) { var a = 1e9, b = -1e9, c = 1e9, d = -1e9; p.forEach(function (q) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); c = Math.min(c, q[1]); d = Math.max(d, q[1]); }); for (var i = Math.floor((a - 3) / CS); i <= Math.floor((b + 3) / CS); i++) for (var j = Math.floor((c - 3) / CS); j <= Math.floor((d + 3) / CS); j++) { k = i + ',' + j; (H[k] = H[k] || []).push([p, a - 2.5, b + 2.5, c - 2.5, d + 2.5]); } });
    city.blocks.forEach(function (b) { var w = b.x1 - b.x0 - 22, d = b.z1 - b.z0 - 22; if (w < 20 || d < 20) return; var m = Math.min(260, Math.round(w * d / 520)); for (var i = 0; i < m && n < 4200; i++) { var x = b.x0 + 11 + r() * w, z = b.z0 + 11 + r() * d, l = H[Math.floor(x / CS) + ',' + Math.floor(z / CS)] || []; if (l.some(function (q) { return x > q[1] && x < q[2] && z > q[3] && z < q[4]; }) || (city.onRoadAny && city.onRoadAny(x, z))) continue; S.tree(x, 0.18, z, 0.7 + r() * 0.5, false); n++; } });
    S.nStreet = S.street(city, function (x, z) { var l = H[Math.floor(x / CS) + ',' + Math.floor(z / CS)] || []; return l.some(function (q) { return x > q[1] + 0.5 && x < q[2] - 0.5 && z > q[3] + 0.5 && z < q[4] - 0.5; }); });
    S.plant(); return n;
  };
  S.wallBox = function (st, cx, cy, cz, w, h, d, tint) { var c = [((tint >> 16) & 255) / 255, ((tint >> 8) & 255) / 255, (tint & 255) / 255], red = c[0] > c[2] * 1.6; wall(st === 'tower' ? 'office' : red ? 'low0' : 'hosp', cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2, 1); };
  S.body = function (kind, gb, cx, cy, cz, w, h, d, color) { wall(kind, cx - w / 2, cx + w / 2, cy - h / 2, cy + h / 2, cz - d / 2, cz + d / 2, 1); gb.box(cx, cy + h / 2 + 0.05, cz, w, 0.1, d, 0xb8b5ae, { noBottom: true }); };
  // 상자 목록 [x0,x1,y0,y1,z0,z1] 을 외벽·옥상까지 갖춘 건물로 지어 묶음 g 에 넣는다(보여주기 무대용)
  S.blocks = function (g, kind, list) { var old = BK, r = TG.makeRNG(7); BK = null; bk(); list.forEach(function (b, i) { var k = kind === 'office' ? ['dept', 'office', 'hotel'][i % 3] : kind === 'wall' ? 'hosp' : 'apt', y = 0; if (k !== 'apt' && b[3] > 12) { wall('lobby', b[0], b[1], 0, 5, b[4], b[5], 1); BK.rf.box(b[0] - 0.3, b[1] + 0.3, 5, 5.4, b[4] - 0.3, b[5] + 0.3, 0.85, 2); y = 5.4; } wall(k, b[0], b[1], y, b[3], b[4], b[5], 1); top(b[0], b[1], b[3], b[4], b[5], r, b[3] > 26); }); var par = S.scene; S.scene = g; S.buildings(); S.scene = par; BK = old; };
  S.forest = function (g, list, y) { var K = S.kit, low = L.q === 'low', N = low ? 60 : 110, A = [K.crown(3, N, 1.95, 4.3, 2.7, 0.8), K.crown(14, N, 1.7, 4.8, 2.6, 0.74)], bark = L.concrete(0x5d4f42, 0.95), M = new T3.Matrix4(), Q = new T3.Quaternion(), P = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0), C = new T3.Color(), r = TG.makeRNG(5); A.forEach(function (c, a) { var l = list.filter(function (t, i) { return i % 2 === a; }), T = l.map(function () { return [r() * 6.283, 0.92 + r() * 0.3, r()]; }); [[c.leaf, K.leaf], [c.trunk, bark]].forEach(function (q, w) { var m = new T3.InstancedMesh(q[0], q[1], l.length); l.forEach(function (t, i) { M.compose(P.set(t[0], y || 0, t[1]), Q.setFromAxisAngle(UP, T[i][0]), Sc.setScalar(T[i][1])); m.setMatrixAt(i, M); if (!w) { var v = 0.84 + T[i][2] * 0.3; m.setColorAt(i, C.setRGB(v, v, v * 0.92)); } }); m.frustumCulled = false; m.receiveShadow = true; g.add(m); }); }); };
  S.buildings = function () { if (!BK) return; var B = BK; Object.keys(B.f).forEach(function (k) { put(B.f[k].g, B.f[k].m, { name: 'skWall-' + k }); }); put(B.rf, wear(new SM0({ map: L.concrete(0xb3b0aa).map, color: 0xb8b5ae, vertexColors: true, roughness: 0.9, envMapIntensity: 0.6 }), false, { key: 'b' }), { name: 'skRoof' }); put(B.gd, wear(new SM0({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), true, { key: 'b' }), { name: 'skRoofGear' }); BK = null; };
  // ───────── 실제 도로망(net.html) ─────────
  S.netMat = function (kind) {
    if (kind === 'road') return S.link(); if (kind === 'mark') return S.marks(); if (kind !== 'walk') return S.solid();
    return m1('nwalk', function () { return wear(new SM0({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.5 }), false, { key: 'nwalk', sn: '0.9', un: { rMac: { value: L.macro() }, rPv: { value: L.paver([176, 170, 160], 1).map } }, fp: MAC + 'uniform sampler2D rPv;\n', fc: 'vec3 dn = normalize(cross(dFdx(vRW), dFdy(vRW))); float up = smoothstep(0.6, 0.9, abs(dn.y)); vec3 p0 = pow(texture2D(rPv, vRW.xz * 0.5).rgb, vec3(2.2)) * (0.74 + 0.46 * texture2D(rMac, vRW.xz / 19.0).r); diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.4 * texture2D(rMac, vec2(vRW.x + vRW.z, vRW.y * 3.0) / 9.0).b), p0, up);' }); });
  };
  S.netTrees = function (box, bad) { var r = TG.makeRNG(515), w = box[1] - box[0], d = box[3] - box[2], m = Math.min(5200, Math.round(w * d / 330)), n = 0; for (var i = 0; i < m; i++) { var x = box[0] + r() * w, z = box[2] + r() * d; if (bad(x, z)) continue; S.tree(x, 0, z, 0.72 + r() * 0.5, false); n++; } S.plant(); return n; };
  S.L = L; return S;
})();
