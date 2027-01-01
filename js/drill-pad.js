/* 🏁 운전 연습(v0.10.223) — 피트를 연습하는 빈 훈련장. 실제 훈련장을 옮긴 것이 아니라 그림이다.
   일반 도로가 아닌 훈련장으로 그린 까닭: 미국 교육자료도 훈련장에서 시속 40·56km로 연습하고, 우리 공개 규정에서 피트를 허용하는 글은 찾지 못했다.
   차는 동쪽(x +)으로 달린다. 기둥과 나무는 포장 밖에만 선다. */
TG.DrillPad = function (L) {
  var T3 = THREE, S = L.scene, KIT = TG.RealKit(L), Geo = KIT.Geo, low = L.q === 'low', self = this, X0 = -140, X1 = 760, W = 27, WH = 0xe9e7df, YL = 0xd9a021, r = TG.makeRNG(41), i, x;
  self.poles = []; KIT.onPole = function (p) { self.poles.push(p); }; self.W = W; L.crack = 0.16; L.lamps = [];
  function put(geo, mt, o) { o = o || {}; if (!geo.n) return null; var m = new T3.Mesh(geo.build(), mt); m.userData.st = true; m.userData.noBake = !!o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; S.add(m); return m; }
  function vc(o) { return L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.45 }, o || {}), { key: 'std' }); }
  // ───── 땅 · 선 ─────
  (function () {
    var rd = new Geo(), gs = new Geo(), cb = new Geo(), p = new Geo(), y = new Geo(), Y = 0.006, trk = function (a, z) { return [(z + 9.25) / 3.7, 2]; };
    for (x = X0; x < X1; x += 90) { rd.rect(x, -9.25, x + 90, 9.25, 0, trk, 4); rd.rect(x, 9.25, x + 90, W, 0, null, 4); rd.rect(x, -W, x + 90, -9.25, 0, null, 4); }
    gs.rect(-1500, W + 0.3, 1900, 1300, -0.02, null, 5); gs.rect(-1500, -1300, 1900, -W - 0.3, -0.02, null, 5); gs.rect(-1500, -W - 0.3, X0, W + 0.3, -0.02, null, 5); gs.rect(X1, -W - 0.3, 1900, W + 0.3, -0.02, null, 5);
    [-1, 1].forEach(function (s) { cb.box(X0, X1, 0, 0.12, s > 0 ? W : -W - 0.3, s > 0 ? W + 0.3 : -W, 1, 1); });
    [-9.25, 9.25].forEach(function (z) { p.flat([[X0, z - 0.09], [X1, z - 0.09], [X1, z + 0.09], [X0, z + 0.09]], Y); });
    [-5.55, -1.85, 1.85, 5.55].forEach(function (z) { for (var q = X0; q < X1; q += 12) p.flat([[q, z - 0.07], [q + 5, z - 0.07], [q + 5, z + 0.07], [q, z + 0.07]], Y); });
    [0, 600].forEach(function (q) { for (var k = 0; k < 20; k++) for (var j = 0; j < 2; j++) if ((k + j) % 2 === 0) p.rect(q + j * 0.9, -9.2 + k * 0.92, q + j * 0.9 + 0.9, -9.2 + k * 0.92 + 0.92, Y); });
    for (x = 60; x < 600; x += 60) [-1, 1].forEach(function (s) { y.flat([[x, s * 9.6], [x + 0.35, s * 9.6], [x + 0.35, s * 12.2], [x, s * 12.2]], Y); });
    put(rd, L.road(), { flat: true }); put(gs, L.grass(), { flat: true }); put(cb, L.concrete(0xcfccc4), { flat: true }); put(p, L.paint(WH, 0.36), { flat: true, order: 2 }); put(y, L.paint(YL, 0.38), { flat: true, order: 2 });
    // 앞선 연습이 남긴 바퀴 자국
    var sk = new Geo(); for (i = 0; i < 26; i++) { var a = 40 + r() * 520, z0 = (r() - 0.5) * 7, h = (r() - 0.5) * 0.5, c = (r() - 0.5) * 0.09, P = []; for (var k = 0; k < 12; k++) { P.push([a, z0]); a += Math.cos(h) * 1.1; z0 += Math.sin(h) * 1.1; h += c; } [-0.75, 0.75].forEach(function (o) { for (k = 0; k < 11; k++) sk.flat([[P[k][0], P[k][1] + o - 0.1], [P[k + 1][0], P[k + 1][1] + o - 0.1], [P[k + 1][0], P[k + 1][1] + o + 0.1], [P[k][0], P[k][1] + o + 0.1]], 0.004); }); }
    put(sk, L.mat({ color: 0x0d0d0e, roughness: 0.85, opacity: 0.4, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }, { ground: true, key: 'gstd' }), { flat: true, order: 3 });
  })();
  // ───── 울타리 · 등 · 거리판 · 건물 ─────
  (function () {
    var st = new Geo(), lp = new Geo(), fn = new Geo(), GR = [0.62, 0.64, 0.65], rf = new Geo(), by = {};
    [-1, 1].forEach(function (s) { var z = s * (W + 9); for (x = X0; x < X1; x += 3) { fn.box(x - 0.04, x + 0.04, 0, 1.9, z - 0.04, z + 0.04, [0.33, 0.42, 0.38]); } [0.25, 1.05, 1.8].forEach(function (y) { fn.box(X0, X1, y, y + 0.05, z - 0.03, z + 0.03, [0.33, 0.42, 0.38]); });
      for (x = -100; x < X1; x += 50) { var lz = s * (W + 2.2); st.tube([x, 0, lz], [x, 8.6, lz], 0.1, 0.07, 8, GR); st.tube([x, 8.6, lz], [x, 9.0, lz - s * 2.4], 0.05, 0.04, 6, GR); lp.box(x - 0.2, x + 0.2, 8.94, 9.06, lz - s * 2.8 - 0.4, lz - s * 2.8 + 0.4, [0.72, 0.74, 0.75]); L.lamps.push([x, lz - s * 4.5]); } });
    function board(txt, bx, bz, w, h, y, bg) { var c = L.canvas(512, Math.round(512 * h / w)), g = c.getContext('2d'); g.fillStyle = bg || '#1d4b8f'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, c.width - 24, c.height - 24); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; var px = c.height * 0.5; g.font = '800 ' + (px | 0) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; px = Math.min(px, px * (c.width - 70) / g.measureText(txt).width); g.font = '800 ' + (px | 0) + 'px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif'; g.fillText(txt, c.width / 2, c.height / 2 + px * 0.04);
      [-1, 1].forEach(function (k) { st.tube([bx, 0, bz + k * w * 0.36], [bx, y + h, bz + k * w * 0.36], 0.05, 0.05, 8, GR); }); var m = new T3.Mesh(new T3.PlaneGeometry(w, h), L.mat({ map: L.tex(c, { rep: false }), roughness: 0.55 }, { key: 'std' })); m.rotation.y = -Math.PI / 2; m.position.set(bx - 0.08, y + h / 2, bz); m.userData.st = true; m.updateMatrix(); m.matrixAutoUpdate = false; S.add(m); }
    [100, 200, 300, 400, 500].forEach(function (q) { board(q + 'm', q, W + 1.9, 2.2, 1.0, 1.1); }); board('운전 훈련장', 24, W + 4.5, 7, 1.7, 2.2); board('여기서 끝', 600, W + 2.2, 3.4, 1.2, 1.3, '#a8322a');
    put(st, vc()); put(fn, vc({ metalness: 0.3 })); put(lp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.1 }, { key: 'lampH', fe: 'totalEmissiveRadiance += vec3(1.0, 0.84, 0.58) * 3.2 * step(0.55, rNight) * step(rN0.y, -0.5);', fn: 'vec3 rN0 = inverseTransformDirection(normal, viewMatrix);' }));
    function house(cx, cz, w, d, h, f, t) { var P = [[cx - w / 2, cz - d / 2], [cx + w / 2, cz - d / 2], [cx + w / 2, cz + d / 2], [cx - w / 2, cz + d / 2]], G = (by[f.m.uuid] || (by[f.m.uuid] = { g: new Geo(), m: f.m })).g; for (var k = 0; k < 4; k++) { var a = P[k], b = P[(k + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); G.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [0, 0, Math.max(0.5, Math.round(l / f.w * 2) / 2), Math.round(h / f.h * 4) / 4], t); rf.quad([b[0], h, b[1]], [a[0], h, a[1]], [a[0], h + 0.9, a[1]], [b[0], h + 0.9, b[1]]); rf.quad([a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 0.9, b[1]], [a[0], h + 0.9, a[1]]); } rf.flat(P, h, null, 5); }
    house(60, -62, 52, 16, 9.9, KIT.face('inst'), 1); house(140, -60, 34, 14, 6.6, KIT.face('low1'), 0.96); house(470, 62, 40, 15, 9.9, KIT.face('inst'), 0.94);
    for (x = -300; x < 1100; x += 62) { if (r() < 0.3) continue; house(x, -210 - r() * 60, 46, 14, 2.9 * (12 + (r() * 12 | 0)), KIT.face('apt'), 0.86 + r() * 0.16); if (!low && r() < 0.6) house(x + 20, 230 + r() * 70, 40, 14, 2.9 * (10 + (r() * 9 | 0)), KIT.face('apt'), 0.88 + r() * 0.14); }
    for (var k in by) put(by[k].g, by[k].m); put(rf, L.concrete(0xb3b0aa));
  })();
  // ───── 나무 ─────
  (function () {
    var N = low ? 80 : 150, A = [KIT.crown(3, N, 1.95, 4.3, 2.7, 0.62), KIT.crown(8, N, 2.15, 4.6, 2.9, 0.62)], bark = L.concrete(0x5d4f42, 0.95), T = [], M = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0), n = low ? 110 : 230;
    for (i = 0; i < n; i++) { var s = r() < 0.5 ? -1 : 1, z = s * (W + 13 + r() * r() * 90), xx = X0 - 60 + r() * 960; if (s < 0 && z > -74 && z < -48 && xx > 28 && xx < 162 || s > 0 && z > 50 && z < 74 && xx > 444 && xx < 496) continue; T.push([xx, z, 0.95 + r() * 0.7, r() * 6.28, i % 2]); self.poles.push([xx, z, 0.2]); }
    for (var c = 0; c < 5; c++) { var x0 = X0 - 60 + c * 192, sp = new T3.Sphere(new T3.Vector3(x0 + 96, 4, 0), 165); [0, 1].forEach(function (v) { var l = T.filter(function (t) { return t[4] === v && t[0] >= x0 && t[0] < x0 + 192; }); ['leaf', 'trunk'].forEach(function (g) { if (!l.length || !A[v][g]) return; var m = new T3.InstancedMesh(A[v][g], g === 'leaf' ? KIT.leaf : bark, l.length); l.forEach(function (t, j) { M.compose(V.set(t[0], 0, t[1]), Q.setFromAxisAngle(UP, t[3]), Sc.set(t[2], t[2], t[2])); m.setMatrixAt(j, M); }); m.userData.st = true; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.userData.cull = sp; S.add(m); }); }); }
  })();
  var fr = new T3.Frustum(), mm = new T3.Matrix4(), cl = S.children.filter(function (m) { return m.userData.cull; });
  self.cull = function (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(mm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cl.forEach(function (m) { m.visible = fr.intersectsSphere(m.userData.cull); }); };
  self.signal = function () { }; self.sigs = function () { return []; };
};
