/* 🛣 실제처럼 근무(v0.10.199) — 고속도로 무대: 편도 4차로 곧은 길, 갓길, 가드레일, 중앙분리대, 방음벽, 산과 아파트.
   특정한 곳을 옮긴 것이 아니라 그림이다(차로 수·폭·제한속도만 js/real-hw-flow.js 와 맞춘다). 기둥은 중앙분리대 위와 가드레일 밖에만 선다. */
/* o(v0.10.200 · 오늘의 출동이 쓴다) = { n: 이쪽 차로 수(4 또는 3), x0·x1: 만드는 길이, wx·wz: 사고 흔적 자리, vms:false 전광표지 없음, lim:false 제한속도 표지 없음 } */
TG.HighwayStage = function (L, o) {
  o = o || {}; var Z0 = (4 - (o.n || 4)) * 3.5, WX = o.wx || 0, WZ = o.wz === undefined ? 12.25 : o.wz; function inX(x) { return x >= A0 && x <= A1; }
  var T3 = THREE, S = L.scene, H = TG.RealHW, low = L.q === 'low', self = this, A0 = o.x0 || -1300, A1 = o.x1 || 760, RL = H.RAIL, RO = -17.1 + Z0, MB = -1.7 + Z0, KIT = TG.RealKit(L), Geo = KIT.Geo, WH = 0xe9e7df, YL = 0xd9a021;
  self.poles = []; KIT.onPole = function (p) { self.poles.push(p); }; self.Geo = Geo; self.EDGE = { S: [[-9999, RL], [9999, RL]] };
  function put(geo, mt, o) { o = o || {}; if (!geo.n) return null; var m = new T3.Mesh(geo.build(), mt); m.userData.st = true; m.userData.noBake = !!o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; S.add(m); return m; }
  function vc(o) { return L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.5 }, o || {}), { key: 'std' }); }
  var r = TG.makeRNG(19), i, x, k; L.crack = 0.20; L.mot = 0.26; L.asp = 0.86; L.grass().color.setRGB(0.80, 0.74, 0.66);   // 고속도로 노면은 금이 적고, 길섶 풀은 물이 덜 올랐다

  // ───── 땅 · 차도 · 선 ─────
  (function () {
    var rd = new Geo(), gs = new Geo(), sh = new Geo(), p = new Geo(), y = new Geo(), Y = 0.006, trk = function (x, z) { return [z > MB ? z / H.LW : (-3.4 + Z0 - z) / H.LW, 2]; };
    for (x = A0; x < A1; x += 103) { rd.rect(x, Z0, x + 103, 14, 0, trk, 4); rd.rect(x, -13.9 + Z0, x + 103, -3.4 + Z0, 0, trk, 4); sh.rect(x, 14, x + 103, RL + 0.5, 0, null, 4); sh.rect(x, -3.4 + Z0, x + 103, Z0, 0, null, 4); sh.rect(x, RO - 0.5, x + 103, -13.9 + Z0, 0, null, 4); }
    gs.rect(-1500, RL + 0.42, 1500, 1200, -0.012, null, 5); gs.rect(-1500, -1200, 1500, RO - 0.42, -0.012, null, 5);
    function ln(G, z, w) { G.flat([[A0, z - w / 2], [A1, z - w / 2], [A1, z + w / 2], [A0, z + w / 2]], Y); }
    ln(p, 14, 0.18); ln(p, -13.9 + Z0, 0.18); ln(y, 0.02 + Z0, 0.18); ln(y, -3.42 + Z0, 0.18);
    [3.5, 7, 10.5].filter(function (z) { return z > Z0 + 1; }).concat([-6.9 + Z0, -10.4 + Z0]).forEach(function (z) { for (var q = A0; q < A1; q += 20) p.flat([[q, z - 0.075], [q + 10, z - 0.075], [q + 10, z + 0.075], [q, z + 0.075]], Y); });   // 고속도로 차선: 10m 긋고 10m 띄움
    put(rd, L.road(), { flat: true }); put(sh, L.road(), { flat: true }); put(gs, L.grass(), { flat: true }); put(p, L.paint(WH, 0.33), { flat: true, order: 2 }); put(y, L.paint(YL, 0.36), { flat: true, order: 2 });
    var pa = new Geo(); [[-420, 8.9, 22, 1.5], [-250, 1.2, 30, 1.2], [-60, 11.2, 18, 1.8], [-36, 4.1, 26, 1.2], [60, 7.6, 20, 1.6], [-330, 12.6, 12, 1.1]].forEach(function (b) { if (b[1] < Z0 || !inX(b[0])) return; pa.rect(b[0], b[1], b[0] + b[2], b[1] + b[3], 0.003, null, 4); }); for (i = 0; i < 26; i++) { var jx = A0 + i * 80; if (jx < A1) pa.rect(jx, Z0, jx + 0.07, 17.2, 0.0035, null, 4); }
    put(pa, L.mat({ color: 0x37383a, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, envMapIntensity: 0.5, transparent: true, opacity: 0.5, depthWrite: false }, { ground: true, key: 'gstd2' }), { flat: true, order: 1 });
  })();

  // ───── 중앙분리대 · 가드레일 ─────
  (function () {
    var c = new Geo(), g = new Geo(), f = new Geo(), GV = [0.60, 0.63, 0.65], pr = [[-0.34, 0], [-0.33, 0.08], [-0.17, 0.32], [-0.10, 0.92], [0.10, 0.92], [0.17, 0.32], [0.33, 0.08], [0.34, 0]];
    for (x = A0; x < A1; x += 40) for (i = 0; i < pr.length - 1; i++) { var a = pr[i], b = pr[i + 1]; c.quad([x, a[1], MB - a[0]], [x + 40, a[1], MB - a[0]], [x + 40, b[1], MB - b[0]], [x, b[1], MB - b[0]], [0, i * 0.3, 13, i * 0.3 + 0.3]); }
    for (x = Math.max(A0, -760); x < Math.min(A1, 460); x += 10) [-1, 1].forEach(function (s) { f.box(x, x + 0.12, 0.60, 0.70, MB + s * 0.155 - 0.02, MB + s * 0.155 + 0.02, s > 0 ? [0.95, 0.62, 0.08] : [0.95, 0.62, 0.08]); });
    // W 자 가드레일: 차도 쪽으로 두 번 볼록
    var W = [[0.40, 0], [0.46, 0.075], [0.53, 0.075], [0.575, 0.01], [0.62, 0.075], [0.69, 0.075], [0.75, 0]];
    [[RL, -1], [RO, 1]].forEach(function (q) { var z0 = q[0], s = q[1]; for (x = A0; x < A1; x += 40) for (i = 0; i < W.length - 1; i++) { var a = W[i], b = W[i + 1], A = [x, a[0], z0 + s * a[1]], B = [x + 40, a[0], z0 + s * a[1]], C = [x + 40, b[0], z0 + s * b[1]], D = [x, b[0], z0 + s * b[1]]; if (s > 0) g.quad(A, B, C, D, null, GV); else g.quad(B, A, D, C, null, GV); if (s > 0) g.quad(B, A, D, C, null, [0.42, 0.44, 0.45]); else g.quad(A, B, C, D, null, [0.42, 0.44, 0.45]); }
      for (x = Math.max(A0, -900); x < Math.min(A1, 520); x += 4) { var zz = z0 - s * 0.12; g.box(x - 0.06, x + 0.06, -0.05, 0.78, zz - 0.055, zz + 0.055, [0.50, 0.53, 0.55]); if (x % 20 === 0) f.box(x - 0.04, x + 0.04, 0.80, 0.92, zz - 0.03, zz + 0.03, [0.95, 0.62, 0.08]); } });
    put(c, L.concrete(0xc9c6bd)); put(g, vc({ metalness: 0.65, roughness: 0.42 })); put(f, vc({ metalness: 0, roughness: 0.4 }), { flat: true });
  })();

  // ───── 가로등(중앙분리대 위) · 방음벽 · 표지 ─────
  L.lamps = [];
  (function () {
    var st = new Geo(), lp = new Geo(), nb = new Geo(), nf = new Geo(), GR = [0.62, 0.64, 0.65];
    for (x = -1080; x < 560; x += 46) { if (!inX(x)) continue; st.tube([x, 0.9, MB], [x, 10.4, MB], 0.13, 0.08, 8, GR); self.poles.push([x, MB, 0.13, 'median']); [-1, 1].forEach(function (s) { st.tube([x, 10.3, MB], [x, 10.9, MB + s * 2.6], 0.055, 0.04, 6, GR); lp.box(x - 0.2, x + 0.2, 10.84, 10.97, MB + s * 2.95 - 0.42, MB + s * 2.95 + 0.42, [0.72, 0.74, 0.75]); L.lamps.push([x, MB + s * 6.5]); }); }
    function barrier(x0, x1, z, s, h) { x0 = Math.max(x0, A0); x1 = Math.min(x1, A1); for (var q = x0; q < x1; q += 4) { nf.box(q - 0.09, q + 0.09, 0, h + 0.1, z - 0.09, z + 0.09, [0.26, 0.29, 0.29]); nb.box(q + 0.09, q + 3.91, 0.0, 0.7, z - 0.07, z + 0.07, [0.40, 0.39, 0.37]); for (var j = 0; j < h - 0.7; j += 0.95) { var v = 0.9 + ((q * 7 + j * 13) % 5) * 0.035, up = j > 1.8 && j < 3.4; nb.box(q + 0.09, q + 3.91, 0.70 + j, 0.70 + j + 0.95, z - 0.05, z + 0.05, up ? [0.24 * v, 0.33 * v, 0.35 * v] : [0.17 * v, 0.25 * v, 0.21 * v]); } } }
    barrier(-980, 480, RO - 4.2, 1, 4.6); barrier(150, 560, RL + 4.4, -1, 4.6); barrier(-1100, -700, RL + 4.4, -1, 4.6);
    // 도로전광표지: 앞쪽 사고를 미리 알린다
    if (o.vms !== false) (function () { var gx = -560, zr = RL + 1.0; st.tube([gx, 0, zr], [gx, 7.9, zr], 0.24, 0.2, 12, GR); st.tube([gx, 0.9, MB], [gx, 7.9, MB], 0.2, 0.18, 12, GR); self.poles.push([gx, MB, 0.2, 'median']); [6.1, 7.7].forEach(function (yy) { st.tube([gx, yy, zr], [gx, yy, MB], 0.1, 0.1, 8, GR); }); for (i = 0; i < 9; i++) st.tube([gx, 6.1, MB + i * 2.2], [gx, 7.7, MB + i * 2.2 + 1.1], 0.04, 0.04, 5, GR);
    var bk = new Geo(); bk.box(gx - 0.45, gx - 0.12, 5.7, 8.1, 2.4, 13.2, [0.10, 0.11, 0.12]); put(bk, vc({ metalness: 0.1, roughness: 0.6 }));
    var c = L.canvas(1024, 228), g = c.getContext('2d'); g.fillStyle = '#07090a'; g.fillRect(0, 0, 1024, 228); g.font = '800 104px "Noto Sans KR","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ff5a2e'; g.fillText('앞쪽 사고', 262, 118); g.fillStyle = '#ffc531'; g.fillText('왼쪽으로', 760, 118); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(0,0,0,.55)'; for (i = 0; i < 1024; i += 6) g.fillRect(i, 0, 1.6, 228); for (i = 0; i < 228; i += 6) g.fillRect(0, i, 1024, 1.6);
    var tx = L.tex(c, { rep: false }), sg = new T3.Mesh(new T3.PlaneGeometry(10.4, 2.2), new T3.MeshBasicMaterial({ map: tx, toneMapped: false })); sg.rotation.y = -Math.PI / 2; sg.position.set(gx - 0.46, 6.9, 7.8); sg.updateMatrix(); sg.matrixAutoUpdate = false; S.add(sg); self.vms = sg; })();
    // 제한속도 표지(80)
    var c2 = L.canvas(256), g2 = c2.getContext('2d'); g2.clearRect(0, 0, 256, 256); g2.fillStyle = '#c8201c'; g2.beginPath(); g2.arc(128, 128, 126, 0, 7); g2.fill(); g2.fillStyle = '#fff'; g2.beginPath(); g2.arc(128, 128, 100, 0, 7); g2.fill(); g2.fillStyle = '#111'; g2.font = '800 118px "Noto Sans KR",sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('80', 128, 136); var t2 = L.tex(c2, { rep: false });
    if (o.lim !== false) [-690, -230, 210].forEach(function (q) { st.tube([q, 0, RL + 1.1], [q, 3.4, RL + 1.1], 0.045, 0.045, 8, GR); var m = new T3.Mesh(new T3.CircleGeometry(0.6, 28), L.mat({ map: t2, roughness: 0.5 }, { key: 'std' })); m.rotation.y = -Math.PI / 2; m.position.set(q - 0.07, 3.0, RL + 1.1); m.userData.st = true; m.updateMatrix(); m.matrixAutoUpdate = false; S.add(m); });
    put(st, vc()); put(lp, L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.1 }, { key: 'lampH', fe: 'totalEmissiveRadiance += vec3(1.0, 0.84, 0.58) * 3.2 * step(0.55, rNight) * step(rN0.y, -0.5);', fn: 'vec3 rN0 = inverseTransformDirection(normal, viewMatrix);' })); put(nb, vc({ metalness: 0.05, roughness: 0.75 })); put(nf, vc({ metalness: 0.4 }));
  })();

  // ───── 산 · 아파트 ─────
  (function () {
    function hill(z0, z1, h, sd, col) { if (TG.season === 'winter') { var lw = col[0] * 0.4 + col[1] * 0.5 + col[2] * 0.1; col = [lw * 1.25, lw * 1.05, lw * 0.82]; } var rr = TG.makeRNG(sd), n = 60, m = 7, P = new Geo(), a = [rr() * 6, rr() * 6, rr() * 6]; function hy(u, v) { var X = -1500 + 3000 * u; return h * Math.sin(Math.PI * Math.min(1, v * 1.02)) * (0.55 + 0.25 * Math.sin(X / 190 + a[0]) + 0.16 * Math.sin(X / 71 + a[1]) + 0.07 * Math.sin(X / 23 + a[2] + v * 4)) - 1; }
      for (var i = 0; i < n; i++) for (var j = 0; j < m; j++) { var p = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(function (q) { return [-1500 + 3000 * q[0] / n, hy(q[0] / n, q[1] / m), z0 + (z1 - z0) * q[1] / m]; }), sh = 0.82 + 0.18 * Math.sin(i * 1.7 + j); var cc = [col[0] * sh, col[1] * sh, col[2] * sh], uv = [i, j, i + 1, j + 1]; if (z1 < z0) P.quad(p[0], p[1], p[2], p[3], uv, cc); else P.quad(p[1], p[0], p[3], p[2], uv, cc); }
      put(P, vc({ metalness: 0, roughness: 1, envMapIntensity: 0.5 }), { flat: true }); }
    hill(-330, -560, 66, 4, [0.10, 0.165, 0.075]); hill(-520, -860, 128, 9, [0.13, 0.20, 0.13]); hill(250, 520, 74, 6, [0.095, 0.16, 0.07]); hill(470, 820, 120, 12, [0.13, 0.20, 0.135]);
    var by = {}, rf = new Geo(); function box(cx, cz, w, d, h, f, tint, rot) { var c = Math.cos(rot), s = Math.sin(rot), P = [[-w, -d], [w, -d], [w, d], [-w, d]].map(function (p) { return [cx + (p[0] * c - p[1] * s) / 2, cz + (p[0] * s + p[1] * c) / 2]; }), G = (by[f.m.uuid] || (by[f.m.uuid] = { g: new Geo(), m: f.m })).g;
      for (var i = 0; i < 4; i++) { var a = P[i], b = P[(i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); G.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [0, 0, Math.max(0.5, Math.round(l / f.w * 2) / 2), Math.round(h / f.h * 4) / 4], tint); rf.quad([b[0], h, b[1]], [a[0], h, a[1]], [a[0], h + 1.2, a[1]], [b[0], h + 1.2, b[1]]); rf.quad([a[0], h, a[1]], [b[0], h, b[1]], [b[0], h + 1.2, b[1]], [a[0], h + 1.2, a[1]]); }
      rf.flat(P, h, null, 5); rf.box(cx - 3, cx + 3, h, h + 4, cz - 3, cz + 3, 0.9, 5); }
    var ap = KIT.face('apt'), of = KIT.face('office'), lo = KIT.face('low1'); for (x = -980; x < 520; x += 58) { if (r() < 0.16 || x < A0 - 260 || x > A1 + 120) continue; var hh = 2.9 * (14 + (r() * 12 | 0)), t = 0.86 + r() * 0.2; box(x, -78 - r() * 30, 46, 13, hh, ap, t, (r() - 0.5) * 0.3); if (!low && r() < 0.7) box(x + 26, -150 - r() * 40, 44, 13, 2.9 * (18 + (r() * 10 | 0)), ap, t * 0.96, (r() - 0.5) * 0.4); }
    for (x = -900; x < 560; x += 74) if (x > A0 - 260 && x < A1 + 120 && r() < 0.62) box(x, 128 + r() * 50, 20 + r() * 26, 16, 8 + r() * 26, r() < 0.4 ? of : lo, 0.9 + r() * 0.15, (r() - 0.5) * 0.5);
    for (k in by) put(by[k].g, by[k].m); put(rf, L.concrete(0xb3b0aa));
  })();

  // ───── 나무 ─────
  (function () {
    var N = low ? 80 : 150, A = [KIT.crown(3, N, 1.95, 4.3, 2.7, 0.62), KIT.crown(8, N, 2.15, 4.6, 2.9, 0.62), KIT.crown(14, N, 1.7, 4.8, 2.6, 0.58)], B = KIT.crown(5, low ? 14 : 26, 0.55, 0.9, 0.12, 0.34), bark = L.concrete(0x5d4f42, 0.95), T = [], Bs = [], M = new T3.Matrix4(), Q = new T3.Quaternion(), V = new T3.Vector3(), Sc = new T3.Vector3(), UP = new T3.Vector3(0, 1, 0), n = low ? 190 : 400;
    for (i = 0; i < n; i++) { var far = i % 4 === 0, xx = -900 + r() * 1420, open = xx > -640 && xx < 140, z = r() < 0.68 ? RL + (open ? 9 : 7) + r() * r() * (far ? 110 : 34) : RO - 8 - r() * 26; if ((z > 0 && z < RL + 14 && xx > -30 && xx < 24) || xx < A0 - 160 || xx > A1 + 60) continue; T.push([xx, z, 0.95 + r() * 0.75, r() * 6.28, r() * 3 | 0]); self.poles.push([xx, z, 0.2]); }
    for (i = 0; i < (low ? 70 : 170); i++) { var bz = -640 + r() * 800, bq = [bz, RL + 5.4 + r() * 5, 0.9 + r() * 0.8, r() * 6]; if (inX(bz)) Bs.push(bq); }
    function inst(geo, mt, list, y, sp) { if (!geo || !list.length) return; var m = new T3.InstancedMesh(geo, mt, list.length); list.forEach(function (t, j) { M.compose(V.set(t[0], y, t[1]), Q.setFromAxisAngle(UP, t[3]), Sc.set(t[2], t[2], t[2])); m.setMatrixAt(j, M); }); m.userData.st = true; m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; if (sp) m.userData.cull = sp; S.add(m); }
    for (var c = 0; c < 6; c++) { var x0 = -900 + c * 237, sp = new T3.Sphere(new T3.Vector3(x0 + 118, 4, 30), 190); [0, 1, 2].forEach(function (v) { var l = T.filter(function (t) { return t[4] === v && t[0] >= x0 && t[0] < x0 + 237; }); inst(A[v].leaf, KIT.leaf, l, 0, sp); inst(A[v].trunk, bark, l, 0, sp); }); } inst(B.leaf, KIT.leaf, Bs, 0);
  })();

  // ───── 사고 흔적: 바퀴 자국 · 깨진 조각 · 흘러나온 물 ─────
  (function () {
    var s = new Geo(), d = new Geo(), w = new Geo(), W = H.wreck[0], q; [[-0.78, 0], [0.78, 0.4]].forEach(function (o) { var P = []; for (i = 0; i <= 18; i++) { var u = i / 18; P.push([-23 + 24.2 * u + o[1] + WX, WZ + 0.05 + o[0] - 0.42 * u * u]); } for (i = 0; i < 18; i++) { var a = P[i], b = P[i + 1], h = 0.10; s.flat([[a[0], a[1] - h], [b[0], b[1] - h], [b[0], b[1] + h], [a[0], a[1] + h]], 0.005); } });
    for (i = 0; i < 46; i++) { q = 0.03 + r() * 0.08; var dx = WX + 4.6 + (r() + r() - 1) * 5.4, dz = WZ - 0.15 + (r() + r() - 1) * 2.3, c = r() < 0.5 ? [0.75, 0.82, 0.86] : r() < 0.6 ? [0.05, 0.05, 0.055] : [0.55, 0.05, 0.04]; d.box(dx, dx + q * 1.4, 0.004, 0.02 + r() * 0.03, dz, dz + q, c); }
    var c0 = []; for (i = 0; i < 20; i++) { var a = i / 20 * 6.283, rr = 0.6 + 0.22 * Math.sin(a * 3 + 1) + 0.12 * Math.sin(a * 5); c0.push([WX + 4.4 + Math.cos(a) * rr * 1.5, WZ + 0.25 + Math.sin(a) * rr]); } w.flat(c0, 0.0045);
    var pm = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }; put(s, L.mat(Object.assign({ color: 0x0d0d0e, roughness: 0.8, opacity: 0.62 }, pm), { ground: true, key: 'gstd' }), { flat: true, order: 3 }); put(w, L.mat(Object.assign({ color: 0x141618, roughness: 0.12, opacity: 0.7 }, pm), { ground: true, key: 'gstd' }), { flat: true, order: 3 }); put(d, vc({ metalness: 0.1, roughness: 0.25 }), { flat: true });
  })();

  var fr = new T3.Frustum(), mm = new T3.Matrix4(), cl = S.children.filter(function (m) { return m.userData.cull; });
  self.cull = function (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(mm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); cl.forEach(function (m) { m.visible = fr.intersectsSphere(m.userData.cull); }); };
  self.signal = function () { };
};
