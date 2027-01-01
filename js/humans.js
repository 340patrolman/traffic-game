// 사람 모델 — 교통경찰 · 어린이 · 영유아 · 어른 · 어르신. 모양은 전부 우리가 코드로 빚었다(tools/people-bake.py → js/people-data.js · 교실 사람은 js/people-kids.js).
//
// 규칙(CLAUDE.md)
//  · 외부 모델·그림 0. 자료는 js 안에 base64 로 심겨 있다 → 네트워크 요청 0 · file:// 실행 그대로. 로더(GLTFLoader)도 쓰지 않는다.
//  · **코드 리그(character.js)가 조종간이다** — animate()·pose() 가 만든 관절 회전을 매 프레임 뼈로 옮긴다(sync). 걷기·손 들기·수신호·자전거 자세가 그대로 산다.
//  · 자료가 없거나(?humans=0) 모르는 종류면 **코드 리그가 그대로 보인다**.
//  · 그림체(v0.10.192 · 소유자가 고른 그림): 실제 사람 비율 · 두 단계 명암(만화식) · 짙은 외곽선. 어린이는 머리 크고 눈 크게.
TG.Humans = (function () {
  var S = { ready: false, failed: false, reason: '', count: 0, geo: {}, lite: {}, measure: {} };
  // data = 자료 이름 · height = 모자를 뺀 키(m)
  var KIND = {
    officer: { data: 'officer', height: 1.78, baton: true, ink: true }, officerf: { data: 'officerf', height: 1.68, baton: true, ink: true },
    kid: { data: 'kid', height: 1.24, ink: true }, kidf: { data: 'kidf', height: 1.24, ink: true },
    tot: { data: 'tot', height: 1.03, ink: true }, totf: { data: 'totf', height: 1.03, ink: true },
    civilian: { data: 'p_m', height: 1.74 }, civilianf: { data: 'p_f', height: 1.63 }
  };
  // 👮 내 경찰관: 남·여 × 체형 × 선글라스. 이름 = officer[f][_체형][_sh]
  var BUILDS = { std: { name: '보통', h: 1, w: 1 }, tall: { name: '큰 키', h: 1.05, w: 1.0 }, short: { name: '작은 키', h: 0.95, w: 1.0 }, sturdy: { name: '다부진', h: 1.01, w: 1.09 } };
  ['officer', 'officerf'].forEach(function (o) {
    Object.keys(BUILDS).forEach(function (b) {
      [false, true].forEach(function (sh) {
        var k = o + (b === 'std' ? '' : '_' + b) + (sh ? '_sh' : ''); if (KIND[k]) return;
        KIND[k] = { data: o, height: KIND[o].height * BUILDS[b].h, wide: BUILDS[b].w, baton: true, ink: true, shades: sh };
      });
    });
  });
  function avatarKind(av) { av = av || TG.save.get('avatar', null) || {}; var b = BUILDS[av.build] ? av.build : 'std'; return (av.female ? 'officerf' : 'officer') + (b === 'std' ? '' : '_' + b) + (av.shades ? '_sh' : ''); }
  // 코드 리그 관절 → 뼈. 쉬는 자세가 팔 35° 벌림이라 그만큼 되돌린다
  var MAP = { Spine: 'torso', Neck: 'neck', LeftArm: 'shL', LeftForeArm: 'elL', RightArm: 'shR', RightForeArm: 'elR', LeftUpLeg: 'hpL', LeftLeg: 'knL', RightUpLeg: 'hpR', RightLeg: 'knR' };
  var Z = new THREE.Vector3(0, 0, 1), A35 = 35 * Math.PI / 180, A_L = new THREE.Quaternion().setFromAxisAngle(Z, -A35), A_R = new THREE.Quaternion().setFromAxisAngle(Z, A35);
  var ALIGN = { LeftArm: A_L, LeftForeArm: A_L, LeftHand: A_L, RightArm: A_R, RightForeArm: A_R, RightHand: A_R };

  function enabled() { try { return !/[?&]humans=0\b/.test(location.search); } catch (e) { return true; } }
  function fail(why) { S.failed = true; S.reason = why; if (window.console) console.warn('[TG] 사람 모델 사용 안 함 — ' + why + ' (코드 리그로 그린다)'); }
  function b64(s, T) { var b = atob(s), n = b.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }
  var LIN = null;
  function lin(a) { var i, o = new Float32Array(a.length); if (!LIN) { LIN = new Float32Array(256); var c = new THREE.Color(); for (i = 0; i < 256; i++) { c.setRGB(i / 255, 0, 0).convertSRGBToLinear(); LIN[i] = c.r; } } for (i = 0; i < a.length; i++) o[i] = LIN[a[i]]; return o; }
  function floats(a, q) { var o = new Float32Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] * q; return o; }

  // ── 재질: 두 단계 명암 · 외곽선 ──
  var grad = null, mats = {};
  function gradient() { if (!grad) { grad = new THREE.DataTexture(new Uint8Array([120, 120, 120, 172, 255, 255, 255, 255]), 8, 1, THREE.LuminanceFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true; } return grad; }
  function toon(key, o) { if (!mats[key]) { o.gradientMap = gradient(); mats[key] = new THREE.MeshToonMaterial(o); } return mats[key]; }
  function inkMat() {
    if (mats.ink) return mats.ink;
    var m = mats.ink = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x1a1c26).convertSRGBToLinear(), side: THREE.BackSide, skinning: true });
    m.onBeforeCompile = function (s) { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.0045;'); };
    if (TG.Skin && TG.Skin.on) m.visible = false;   // 사실적인 그림에서는 만화 테두리를 그리지 않는다
    return m;
  }
  // 등판·가슴 글자판
  var LAB = { back: ['#1746b8', '#fff', ['교통경찰', 'POLICE']], front: ['#fff', '#1746b8', ['교통경찰', 'POLICE'], 1] };
  function labelMat(k) {
    if (mats['l' + k]) return mats['l' + k];
    var L = LAB[k] || LAB.back, c = document.createElement('canvas'), x; c.width = 256; c.height = 113; x = c.getContext('2d');
    x.fillStyle = L[0]; x.fillRect(0, 0, 256, 113); if (L[3]) { x.fillStyle = '#1746b8'; x.fillRect(6, 6, 244, 52); }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    L[2].forEach(function (t, i) { x.fillStyle = L[3] ? (i ? '#1746b8' : '#fff') : L[1]; x.font = '800 ' + (i ? 42 : 52) + 'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; x.fillText(t, 128, 113 * (i ? 0.76 : 0.31), 240); });
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return (mats['l' + k] = new THREE.MeshLambertMaterial({ map: t }));
  }

  // 반바지 속에 든 다리 살은 그리지 않는다 — 걸을 때 바지 사이로 살이 삐져나왔다(2026-12-26)
  function tuck(D, P, IX) {
    var pt = {}, i, y0 = 9, out = []; D.parts.forEach(function (p) { pt[p[0]] = p; }); if (!pt.legs || !pt.pants) return IX; for (i = pt.pants[1]; i < pt.pants[1] + pt.pants[2]; i++) y0 = Math.min(y0, P[i * 3 + 1]); y0 += 0.03; var a = pt.legs[1], b = a + pt.legs[2];
    for (i = 0; i < IX.length; i += 3) if (!(IX[i] >= a && IX[i] < b && P[IX[i] * 3 + 1] > y0 && P[IX[i + 1] * 3 + 1] > y0 && P[IX[i + 2] * 3 + 1] > y0)) out.push(IX[i], IX[i + 1], IX[i + 2]);
    return new Uint16Array(out);
  }
  // 두 다리가 맞닿은 자리에서 바지·살이 서로 이어져 있어, 걸을 때 무릎 사이에 막대처럼 늘어났다(2026-12-26). 그 조각만 왼다리 몫·오른다리 몫으로 하나씩 나눠 준다
  // 나누고 나면 다리 안쪽에 틈이 남는데, 사람 재질을 앞뒤 모두 그려(DoubleSide) 비치지 않게 한다
  function unweb(D, P, IX, C, I, W, N) {
    var B = D.bones.map(function (b) { return b[0]; }), si = B.map(function (n) { return /^Left(UpLeg|Leg|Foot)/.test(n) ? 1 : /^Right(UpLeg|Leg|Foot)/.test(n) ? 2 : 0; }), op = B.map(function (n) { return B.indexOf(/^Left/.test(n) ? n.replace('Left', 'Right') : n.replace('Right', 'Left')); }), yc = D.bones[B.indexOf('LeftUpLeg')][2][1] * 0.72, n = D.n, from = [], sd = [], id = {}, out = [], hit = 0, i, k, j;
    function side(v) { var l = 0, r = 0; for (var q = 0; q < 3; q++) { var s = si[I[v * 4 + q]]; if (s === 1) l += W[v * 4 + q]; else if (s === 2) r += W[v * 4 + q]; } return l > 0.12 && r > 0.12 ? 3 : l > 0.12 ? 1 : r > 0.12 ? 2 : 0; }
    function clone(v, s) { var key = v * 4 + s; if (id[key] === undefined) { id[key] = n + from.length; from.push(v); sd.push(s); } return id[key]; }
    for (i = 0; i < IX.length; i += 3) { var m = 0, low = true; for (k = 0; k < 3; k++) { m |= side(IX[i + k]); if (P[IX[i + k] * 3 + 1] > yc) low = false; } if (m === 3 && low) { hit++; for (j = 1; j < 3; j++) for (k = 0; k < 3; k++) { var v = IX[i + k]; out.push(side(v) === j ? v : clone(v, j)); } } else out.push(IX[i], IX[i + 1], IX[i + 2]); }
    if (!hit) return null; var T = n + from.length, R = { P: new Float32Array(T * 3), N: new Float32Array(T * 3), C: new Uint8Array(T * 3), I: new Uint16Array(T * 4), W: new Float32Array(T * 4), IX: new Uint16Array(out), from: from }; R.P.set(P); R.N.set(N); R.C.set(C); R.I.set(I); R.W.set(W);
    from.forEach(function (v, a) { var t = n + a; for (var q = 0; q < 3; q++) { R.P[t * 3 + q] = P[v * 3 + q]; R.N[t * 3 + q] = N[v * 3 + q]; R.C[t * 3 + q] = C[v * 3 + q]; } for (q = 0; q < 4; q++) { var b = I[v * 4 + q]; R.I[t * 4 + q] = si[b] && si[b] !== sd[a] ? op[b] : b; R.W[t * 4 + q] = W[v * 4 + q]; } });
    return R;
  }
  // ── 자료 풀기(종류마다 한 번) ──
  function data(name) {
    if (S.geo[name]) return S.geo[name];
    var D = TG.PEOPLE_DATA[name]; if (!D) return null;
    var g = new THREE.BufferGeometry(), a = b64(D.si, Uint8Array), w = b64(D.sw, Uint8Array), n = D.n, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), i, k;
    for (i = 0; i < n; i++) for (k = 0; k < 3; k++) { I[i * 4 + k] = a[i * 3 + k]; W[i * 4 + k] = w[i * 3 + k] / 255; }
    var PS = floats(b64(D.pos, Int16Array), D.q), IX = tuck(D, PS, b64(D.idx, Uint16Array)), CO = b64(D.col, Uint8Array); g.setAttribute('position', new THREE.BufferAttribute(PS, 3)); g.setIndex(new THREE.BufferAttribute(IX, 1)); g.computeVertexNormals();
    var X = unweb(D, PS, IX, CO, I, W, g.attributes.normal.array); if (X) { g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(X.P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(X.N, 3)); g.setIndex(new THREE.BufferAttribute(X.IX, 1)); I = X.I; W = X.W; CO = X.C; }
    g.setAttribute('color', new THREE.BufferAttribute(lin(CO), 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    var gr = {}, rest = {}; D.bones.forEach(function (b) { rest[b[0]] = new THREE.Vector3(b[2][0], b[2][1], b[2][2]); });
    Object.keys(D.groups).forEach(function (q) {
      var e = D.groups[q], h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(floats(b64(e.pos, Int16Array), D.q), 3)); h.setIndex(new THREE.BufferAttribute(b64(e.idx, Uint16Array), 1)); h.computeVertexNormals();
      h.setAttribute('color', new THREE.BufferAttribute(lin(b64(e.col, Uint8Array)), 3)); if (e.uv) h.setAttribute('uv', new THREE.BufferAttribute(floats(b64(e.uv, Uint16Array), 1 / 65535), 2));
      gr[q] = { geo: h, bone: e.bone, at: new THREE.Vector3(e.c[0], e.c[1], e.c[2]).sub(rest[e.bone]), c: e.c };
    });
    return (S.geo[name] = { D: D, geo: g, groups: gr, rest: rest, raw: CO, copy: X ? X.from : null });
  }
  // 옷·머리·살 색 바꾸기: 부품 이름으로 갈래를 정하고 원래 색과의 비율로 물들인다(그늘은 남는다)
  var CLASS = { shirt: 'shirt', collar: 'shirt', pants: 'pants', hair: 'hair', head: 'skin', neck: 'skin', hands: 'skin', arms: 'skin', legs: 'skin', shoes: 'shoe', skirt: 'pants' };
  function tint(G, opts) {
    var D = G.D, c = G.raw.slice(), i, k;
    D.parts.forEach(function (p) {
      var cl = CLASS[p[0]], to = cl && opts[cl]; if (cl === 'skin' || to === undefined || to === null || to === false) return;
      var b = D.cols[p[0]], r = [((to >> 16) & 255) / Math.max(8, (b >> 16) & 255), ((to >> 8) & 255) / Math.max(8, (b >> 8) & 255), (to & 255) / Math.max(8, b & 255)];
      for (i = p[1]; i < p[1] + p[2]; i++) for (k = 0; k < 3; k++) c[i * 3 + k] = Math.min(255, G.raw[i * 3 + k] * r[k]);
    });
    if (G.copy) for (i = 0; i < G.copy.length; i++) for (k = 0; k < 3; k++) c[(D.n + i) * 3 + k] = c[G.copy[i] * 3 + k];
    return lin(c);
  }
  function measure(kind) {
    if (S.measure[kind]) return S.measure[kind];
    var P = KIND[kind], G = data(P.data), D = G.D, r = G.rest;
    return (S.measure[kind] = { H: D.H, minY: 0, hipY: r.LeftUpLeg.y, head: new THREE.Box3(new THREE.Vector3().fromArray(D.headBox[0]), new THREE.Vector3().fromArray(D.headBox[1])),
      torso: new THREE.Box3(new THREE.Vector3(-r.LeftArm.x, r.LeftUpLeg.y + 0.06, -0.12), new THREE.Vector3(r.LeftArm.x, r.Neck.y, 0.12)), rest: r });
  }

  // 코드 리그 R 에 모델을 입힌다. 성공하면 true(코드 리그 메시는 숨기고 관절만 조종간으로 남긴다)
  function attach(R, kind, opts) {
    opts = opts || {}; if (kind === 'civilian' && opts.female) kind = 'civilianf';
    var P = KIND[kind]; if (!S.ready || !P) return false;
    var G = data(P.data); if (!G) return false;
    var D = G.D, M = measure(kind), bones = {}, list = D.bones.map(function (b) { var o = new THREE.Bone(); o.name = b[0]; bones[b[0]] = o; return o; }), root = new THREE.Group();
    D.bones.forEach(function (b, i) { var q = b[1] < 0 ? null : D.bones[b[1]]; list[i].position.copy(G.rest[b[0]]); if (q) { list[i].position.sub(G.rest[q[0]]); bones[q[0]].add(list[i]); } else root.add(list[i]); });
    root.updateMatrixWorld(true);
    var geo = G.geo;
    if (opts.shirt !== undefined || opts.pants !== undefined || opts.hair !== undefined) {   // 색만 다른 형상은 나머지를 나눠 쓴다
      var key = [P.data, opts.shirt, opts.pants, opts.hair].join(':');
      if (!S.lite[key]) { geo = new THREE.BufferGeometry(); ['position', 'normal', 'skinIndex', 'skinWeight'].forEach(function (n) { geo.setAttribute(n, G.geo.attributes[n]); }); geo.setIndex(G.geo.index); geo.setAttribute('color', new THREE.BufferAttribute(tint(G, opts), 3)); S.lite[key] = geo; }
      geo = S.lite[key];
    }
    var mesh = new THREE.SkinnedMesh(geo, toon('skin', { vertexColors: true, skinning: true, side: THREE.DoubleSide })), sk = new THREE.Skeleton(list);
    mesh.castShadow = true; mesh.frustumCulled = false; root.add(mesh); mesh.bind(sk);
    if (P.ink) { var ol = new THREE.SkinnedMesh(geo, inkMat()); ol.frustumCulled = false; root.add(ol); ol.bind(sk); }
    var gs = R.group.scale.y || 1, K = (P.height / gs) / M.H; root.scale.set(K * (P.wide || 1), K, K * (P.wide || 1));
    var baton = R.parts.baton || null;
    R.group.traverse(function (o) { if (o.isMesh) o.visible = false; });
    R.group.add(root);
    // 눈·입·글자판
    var face = {};
    Object.keys(G.groups).forEach(function (q) {
      var e = G.groups[q], lab = q.indexOf('label:') === 0, m = new THREE.Mesh(e.geo, lab ? labelMat(q.slice(6)) : toon('face', { vertexColors: true, emissive: 0x222222 }));
      m.position.copy(e.at); bones[e.bone].add(m); face[q] = m;
    });
    if (face.eyeL && face.eyeR) R.parts.eyes = [face.eyeL, face.eyeR];
    if (face.mouth) { R.parts.mouth = face.mouth; if (R.parts.head) R.parts.head.userData.my = face.mouth.position.y; }
    R.parts.acc = {};
    if (P.shades && face.eyeL) {
      var sh = new THREE.Group(), lens = new THREE.SphereGeometry(1, 16, 10), dark = new THREE.MeshPhongMaterial({ color: 0x0b0d11, shininess: 90, specular: 0x8899aa }), c = (D.headBox[1][1] - D.headBox[0][1]) / 0.36;
      [face.eyeL, face.eyeR].forEach(function (e) { var l = new THREE.Mesh(lens, dark); l.scale.set(0.036 * c, 0.027 * c, 0.012 * c); l.position.copy(e.position); l.position.z += 0.010 * c; sh.add(l); });
      var br = new THREE.Mesh(new THREE.BoxGeometry(0.040 * c, 0.007 * c, 0.008 * c), dark); br.position.set(0, face.eyeL.position.y + 0.006 * c, face.eyeL.position.z + 0.016 * c); sh.add(br);
      bones.Head.add(sh); R.parts.acc.shades = [sh];
    }
    if (opts.helmet) {   // 이륜차·자전거·킥보드 헬멧
      var hc = (D.headBox[1][1] - D.headBox[0][1]) / 0.36, hb = new TG.GeoBuilder(), cy = D.headBox[0][1] + 0.215 * hc - G.rest.Head.y, hx = opts.helmet === true ? 0xf2f2f2 : opts.helmet;
      hb.sphere(0, cy, -0.012 * hc - G.rest.Head.z, 0.176 * hc, 18, 12, hx, 0.98); hb.ellip(0, cy - 0.045 * hc, 0.118 * hc, 0.128 * hc, 0.060 * hc, 0.062 * hc, 14, 8, 0x1a2230, 0);
      var hm = new THREE.Mesh(hb.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); hm.castShadow = true; bones.Head.add(hm); R.parts.acc.helmet = [hm];
    }
    if (P.baton && baton) {   // 신호봉(적색 유도등): 왼손에 쥐고 팔 방향으로 뻗는다. 보이고 숨기는 것은 animate 가 R.parts.baton 으로 한다
      var C = TG.Character.COLORS, bt = new TG.GeoBuilder(); bt.cylinder(0, -0.05, 0, 0.017, 0.017, 0.12, 8, C.BATON2, false); bt.cylinder(0, 0.07, 0, 0.022, 0.020, 0.38, 10, C.BATON, true); bt.sphere(0, 0.45, 0, 0.021, 8, 6, 0xff6a5e);
      var nb = new THREE.Mesh(bt.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x5a0a06 })), d = new THREE.Vector3(Math.sin(A35), -Math.cos(A35), 0);
      nb.castShadow = true; nb.visible = false; nb.position.copy(d).multiplyScalar(0.075); nb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); bones.LeftHand.add(nb); R.parts.baton = nb;
    }
    R.glb = { root: root, bones: bones, mesh: mesh, kind: kind, K: K, M: M };
    if (TG.KidFace && TG.KidFace.auto && /^(kid|kidf|tot|totf|p_k|p_kf)$/.test(P.data) && !opts.helmet) TG.KidFace.rig(R, D, P.data, face);   // 아이 얼굴은 js/kid-face.js(2026-12-26)
    else if (TG.FaceKR && TG.FaceKR.auto && opts.krFace !== false && !opts.helmet && TG.FaceKR.kinds[P.data]) TG.FaceKR.rig(R, { seed: S.count, preset: opts.face });   // 어른 얼굴은 js/face-kr.js(2027-01-01)
    S.count++; sync(R); return true;
  }

  var XA = new THREE.Vector3(1, 0, 0), qt = new THREE.Quaternion(), qInv = new THREE.Quaternion(), PQ = [], ID = new THREE.Quaternion();
  function procQ(R, key, out) {
    var J = R.joints;
    switch (key) {
      case 'torso': return out.copy(R.parts.torso.quaternion);
      case 'neck': return out.copy(J.neck.quaternion);
      case 'shL': case 'shR': case 'hpL': case 'hpR': return out.copy(J[key].quaternion);
      case 'elL': return out.copy(J.shL.quaternion).multiply(J.elL.quaternion);
      case 'elR': return out.copy(J.shR.quaternion).multiply(J.elR.quaternion);
      case 'knL': return out.copy(J.hpL.quaternion).multiply(J.knL.quaternion);
      case 'knR': return out.copy(J.hpR.quaternion).multiply(J.knR.quaternion);
    }
    return out.identity();
  }
  function walk(R, bone, parentQ, depth) {
    var myQ = PQ[depth] || (PQ[depth] = new THREE.Quaternion()), key = MAP[bone.name];
    if (key) { procQ(R, key, qt); if (ALIGN[bone.name]) qt.multiply(ALIGN[bone.name]); qInv.copy(parentQ).invert(); bone.quaternion.copy(qInv).multiply(qt); myQ.copy(qt); }
    else { bone.quaternion.identity(); myQ.copy(parentQ); }
    var ch = bone.children; for (var i = 0; i < ch.length; i++) if (ch[i].isBone) walk(R, ch[i], myQ, depth + 1);
  }
  function sync(R) {
    if (!R || !R.glb) return;
    var G = R.glb, M = G.M;
    G.root.position.y = R.poseKind === 'ride' ? (R.hipY || 0.92) - 0.04 - M.hipY * G.K : 0;   // 앉은 자세는 코드 리그 골반 높이에 맞춘다
    walk(R, G.bones.Hips, ID, 0);
    if (R.feet && R.poseKind !== 'ride') { G.bones.LeftFoot.quaternion.setFromAxisAngle(XA, R.feet.L); G.bones.RightFoot.quaternion.setFromAxisAngle(XA, R.feet.R); }   // 발바닥을 땅과 나란히(걸음은 js/gait.js)
  }

  // 덧입는 야광 조끼(영아 교실): 윗옷의 몸통 부분을 그대로 바깥으로 띄워 만든다 — 몸에 꼭 맞는다
  function vest(R) {
    if (!R || !R.glb) return null;
    var G = data(KIND[R.glb.kind].data), D = G.D, sh = D.parts.filter(function (p) { return p[0] === 'shirt'; })[0]; if (!sh) return null;
    var P = G.geo.attributes.position, N = G.geo.attributes.normal, SI = G.geo.attributes.skinIndex, SW = G.geo.attributes.skinWeight, ix = G.geo.index.array, y0 = G.rest.LeftUpLeg.y + 0.04, y1 = G.rest.Neck.y + 0.01, sp = G.rest.Spine, g = new THREE.Group();
    function shell(off, lo, hi) {
      var map = {}, pos = [], idx = [], i, k; function ok(v) { return v >= sh[1] && v < sh[1] + sh[2] && P.getY(v) > lo && P.getY(v) < hi && ((SI.getX(v) < 2 && SW.getX(v) > 0.55) || Math.abs(P.getX(v)) < G.rest.LeftArm.x * 0.92); }
      function id(v) { if (map[v] === undefined) { map[v] = pos.length / 3; pos.push(P.getX(v) + N.getX(v) * off - sp.x, P.getY(v) + N.getY(v) * off - sp.y, P.getZ(v) + N.getZ(v) * off - sp.z); } return map[v]; }
      for (i = 0; i < ix.length; i += 3) if (ok(ix[i]) && ok(ix[i + 1]) && ok(ix[i + 2])) for (k = 0; k < 3; k++) idx.push(id(ix[i + k]));
      var b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals(); return b;
    }
    var body = new THREE.Mesh(shell(0.013, y0, y1), new THREE.MeshLambertMaterial({ color: 0xffd93d, side: THREE.DoubleSide })); body.castShadow = true; g.add(body);
    var hw = G.rest.LeftArm.x * 0.96, bandM = new THREE.MeshBasicMaterial({ color: 0xf2f6ff, side: THREE.DoubleSide });
    [0.30, 0.52].forEach(function (f) { var y = y0 + (y1 - y0) * f, bx = 0, bz = 0, i; for (i = sh[1]; i < sh[1] + sh[2]; i++) if (Math.abs(P.getY(i) - y) < 0.03 && SI.getX(i) < 2) { bx = Math.max(bx, Math.min(hw, Math.abs(P.getX(i)))); bz = Math.max(bz, Math.abs(P.getZ(i))); }
      var c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.026, 28, 1, true), bandM); c.scale.set(bx + 0.018, 1, bz + 0.018); c.position.set(-sp.x, y - sp.y, -sp.z); g.add(c); });
    R.glb.bones.Spine.add(g); return { group: g, body: body };
  }
  // 입힌 뒤 리그 그룹 배율을 바꾸는 곳(청소년 · 4세 · 뒤에 탄 친구)은 모델 키도 같이 커진다 → 원하는 실제 키(m)로 다시 맞춘다
  function fit(R, worldH) {
    if (!R || !R.glb || !(worldH > 0)) return false;
    var G = R.glb, ws = new THREE.Vector3(), w = KIND[G.kind].wide || 1; R.group.updateWorldMatrix(true, false); R.group.getWorldScale(ws); var K = worldH / ((ws.y || 1) * G.M.H);
    G.root.scale.set(K * w, K, K * w); G.K = K; G.fitH = worldH; sync(R); return true;
  }
  function heightLocal(R) { return R && R.glb ? (R.glb.fitH || KIND[R.glb.kind].height) / (R.group.scale.y || 1) : null; }

  // ── 행인(폰 성능): 같은 사람을 몸통·팔 둘·다리 둘 다섯 덩이로 나눠 뼈 없이 흔든다 ──
  function liteParts(name) {
    var G = data(name); if (!G) return null; if (G.lite) return G.lite;
    var D = G.D, P = G.geo.attributes.position, N = G.geo.attributes.normal, SI = G.geo.attributes.skinIndex, ix = G.geo.index.array, r = G.rest, out = [[], [], [], [], []], i, k;
    var OF = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4];   // 뼈 → 덩이(몸통 · 왼팔 · 오른팔 · 왼다리 · 오른다리)
    var piv = [new THREE.Vector3(), r.LeftArm, r.RightArm, r.LeftUpLeg, r.RightUpLeg], rot = [null, A_L, A_R, null, null];
    for (i = 0; i < ix.length; i += 3) out[OF[SI.getX(ix[i])]].push(ix[i], ix[i + 1], ix[i + 2]);
    var v = new THREE.Vector3(), n = new THREE.Vector3();
    var pc = out.map(function (list, q) {
      var map = {}, pos = [], nor = [], idx = [], src = [];
      list.forEach(function (a) { if (map[a] === undefined) { map[a] = src.length; src.push(a); v.fromBufferAttribute(P, a).sub(piv[q]); n.fromBufferAttribute(N, a); if (rot[q]) { v.applyQuaternion(rot[q]); n.applyQuaternion(rot[q]); } pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); } idx.push(map[a]); });
      if (q === 0) ['eyeL', 'eyeR', 'mouth'].forEach(function (g) {   // 눈·입은 몸통 덩이에 합친다
        var e = G.groups[g]; if (!e) return; var ep = e.geo.attributes.position, en = e.geo.attributes.normal, b = pos.length / 3; for (k = 0; k < ep.count; k++) { pos.push(ep.getX(k) + e.c[0], ep.getY(k) + e.c[1], ep.getZ(k) + e.c[2]); nor.push(en.getX(k), en.getY(k), en.getZ(k)); src.push([e.geo.attributes.color, k]); }
        var ei = e.geo.index.array; for (k = 0; k < ei.length; k++) idx.push(ei[k] + b);
      });
      return { pos: new THREE.Float32BufferAttribute(pos, 3), nor: new THREE.Float32BufferAttribute(nor, 3), idx: idx, src: src };
    });
    return (G.lite = { pc: pc, piv: piv });
  }
  function lite(opts) {
    if (!S.ready) return null;
    var old = opts.age === 'senior' || opts.hair === 0xd8d8d8, name = opts.age === 'kid' ? (opts.female ? 'p_kf' : 'p_k') : (old ? (opts.female ? 'p_ef' : 'p_em') : (opts.female ? 'p_f' : 'p_m')), L = liteParts(name); if (!L) return null;
    var key = 'L' + [name, opts.shirt, opts.pants, opts.hair, opts.shoe].join(':'), gs = S.lite[key], G = data(name);
    if (!gs) {
      var col = tint(G, { shirt: opts.shirt, pants: opts.pants, hair: old ? undefined : opts.hair, shoe: opts.age === 'kid' ? undefined : opts.shoe });
      gs = S.lite[key] = L.pc.map(function (p) {
        var g = new THREE.BufferGeometry(), c = new Float32Array(p.src.length * 3); p.src.forEach(function (a, i) { if (a.length) { c[i * 3] = a[0].getX(a[1]); c[i * 3 + 1] = a[0].getY(a[1]); c[i * 3 + 2] = a[0].getZ(a[1]); } else { c[i * 3] = col[a * 3]; c[i * 3 + 1] = col[a * 3 + 1]; c[i * 3 + 2] = col[a * 3 + 2]; } });
        g.setAttribute('position', p.pos); g.setAttribute('normal', p.nor); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(p.idx); return g;
      });
    }
    var grp = new THREE.Group(), m = gs.map(function (g, i) { var x = new THREE.Mesh(g, toon('lite', { vertexColors: true })); x.position.copy(L.piv[i]); if (i === 0) x.castShadow = true; grp.add(x); return x; });
    m[1].rotation.z = 0.10; m[2].rotation.z = -0.10;
    return { group: grp, limbs: [m[3], m[4], m[1], m[2]], height: G.D.H };
  }

  if (!enabled()) fail('?humans=0'); else if (!TG.PEOPLE_DATA || !TG.PEOPLE_DATA.officer) fail('자료 없음'); else { S.ready = true; if (window.console) console.log('[TG] 사람 모델 준비 — ' + Object.keys(TG.PEOPLE_DATA).join(',')); }
  return { state: S, attach: attach, sync: sync, ready: function () { return S.ready; }, kinds: KIND, builds: BUILDS, avatarKind: avatarKind, measure: measure, vest: vest, heightLocal: heightLocal, fit: fit, lite: lite };
})();
