/* 🛣 길을 열어라 — 무대. js/run-sim.js 가 정한 교차로 자리대로 곧은 서울 거리 한 줄을 짓는다(특정한 곳이 아닌 그림).
   실제처럼 근무의 빛·재질·차(js/real-look.js · real-kit.js · real-cars.js)를 그대로 쓴다. 외부 그림 0개. */
TG.RunStage = function (L, sim) {
  var T3 = THREE, S = L.scene, PI = Math.PI, HP = PI / 2, KIT = TG.RealKit(L), Geo = KIT.Geo, low = L.q === 'low', LW = TG.RunSim.LW, RH = 9.9, CW = 4.7, r = TG.makeRNG(900 + sim.level * 17), X = sim.X, self = this, grp = this.group = new T3.Group(), i; S.add(grp);
  var A0 = -70, A1 = sim.goal + 150, GR = [0.60, 0.62, 0.63];
  function put(g, mt, o) { o = o || {}; if (!g.n) return null; var m = new T3.Mesh(g.build(), mt); m.userData.st = true; m.userData.noBake = !!o.flat; m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = o.order || 0; grp.add(m); return m; }
  function std(o) { return L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.45 }, o || {}), { key: 'std' }); }
  // ───── 바닥 ─────
  var rd = new Geo(), pv = new Geo(), cb = new Geo(), p = new Geo(), y = new Geo(), Y = 0.008, gr = new Geo();
  function trk(x, z) { var a = Math.abs(z); return [a / LW, 2]; }
  for (var x = A0; x < A1; x += 40) rd.rect(x, -RH, x + 40, RH, 0, trk, 4);
  gr.rect(A0 - 200, -400, A1 + 200, 400, -0.05, null, 5);
  function box(x0, x1, z0, z1) { pv.rect(x0, z0, x1, z1, 0.15, null, 1.6); [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].forEach(function (e) { cb.quad([e[2], 0, e[3]], [e[0], 0, e[1]], [e[0], 0.151, e[1]], [e[2], 0.151, e[3]], [0, 0, 3, 0.1]); }); }
  var edges = [A0]; X.forEach(function (c) { edges.push(c.x - c.hw - 0.0, c.x + c.hw); rd.rect(c.x - c.hw, -150, c.x + c.hw, -RH, 0, null, 4); rd.rect(c.x - c.hw, RH, c.x + c.hw, 150, 0, null, 4); }); edges.push(A1);
  for (i = 0; i < edges.length; i += 2) [-1, 1].forEach(function (s) { box(edges[i], edges[i + 1], s > 0 ? RH : -RH - 140, s > 0 ? RH + 140 : -RH); });
  function seg(G, x0, z0, x1, z1, w) { if (Math.abs(x1 - x0) > Math.abs(z1 - z0)) G.flat([[x0, z0 - w / 2], [x1, z0 - w / 2], [x1, z0 + w / 2], [x0, z0 + w / 2]], Y); else G.flat([[x0 - w / 2, z0], [x0 + w / 2, z0], [x0 + w / 2, z1], [x0 - w / 2, z1]], Y); }
  function dash(G, x0, x1, z) { for (var q = x0; q < x1 - 1; q += 8) seg(G, q, z, Math.min(x1, q + 3), z, 0.15); }
  for (i = 0; i < edges.length; i += 2) {
    var a = edges[i] + (i ? 6.4 : 0), b = edges[i + 1] - (i < edges.length - 2 ? 6.4 : 0); [-0.14, 0.14].forEach(function (o) { seg(y, a, o, b, o, 0.13); }); [1, -1].forEach(function (s) { dash(p, a, b, s * LW); dash(p, a, b, s * LW * 2); seg(y, edges[i], s * (RH - 0.25), edges[i + 1], s * (RH - 0.25), 0.12); });
  }
  X.forEach(function (c) {
    var k, z; seg(p, c.sl + 0.25, 0.3, c.sl + 0.25, RH - 0.4, 0.45); seg(p, c.x + c.hw + 6.1, -RH + 0.4, c.x + c.hw + 6.1, -0.3, 0.45);   // 정지선
    for (z = -RH + 0.7; z < RH - 0.5; z += 0.95) [c.x - c.hw - 4.6, c.x + c.hw + 0.9].forEach(function (x0) { p.flat([[x0, z], [x0 + 3.7, z], [x0 + 3.7, z + 0.48], [x0, z + 0.48]], Y); });
    for (k = c.x - c.hw + 0.7; k < c.x + c.hw - 0.5; k += 0.95) [-RH - 4.6, RH + 0.9].forEach(function (z0) { p.flat([[k, z0], [k + 0.48, z0], [k + 0.48, z0 + 3.7], [k, z0 + 3.7]], Y); });
    [-1, 1].forEach(function (s) { var z0 = s * (RH + 6.1), z1 = s * 150; [-0.14, 0.14].forEach(function (o) { seg(y, c.x + o, Math.min(z0, z1), c.x + o, Math.max(z0, z1), 0.13); }); for (k = 1; k < c.n; k++) [-1, 1].forEach(function (e) { for (var q = 0; q < 130; q += 8) { var zz = s * (RH + 6.5 + q); seg(p, c.x + e * LW * k, Math.min(zz, zz + s * 3), c.x + e * LW * k, Math.max(zz, zz + s * 3), 0.15); } }); });
    // 교차로 안의 차로 자리: 옅은 점선(어느 차로까지 왔는지 눈으로 재는 자)
    for (k = -c.n; k <= c.n; k++) for (z = -RH + 1; z < RH - 1; z += 2.2) p.flat([[c.x + k * LW - 0.06, z], [c.x + k * LW + 0.06, z], [c.x + k * LW + 0.06, z + 0.8], [c.x + k * LW - 0.06, z + 0.8]], Y);
  });
  put(gr, L.grass(), { flat: true }); put(rd, L.road(), { flat: true }); put(pv, L.paver([176, 168, 158], 3), { flat: true }); put(cb, L.concrete(0xb9b6ae), { flat: true }); put(p, L.paint(0xe9e7df, 0.30), { flat: true, order: 2 }); put(y, L.paint(0xd9a021, 0.33), { flat: true, order: 2 });
  // ───── 건물 ─────
  var byM = {}, rf = new Geo();
  function wall(x0, x1, z0, z1, y0, y1, f, tint) {
    var key = f.m.uuid, G = (byM[key] = byM[key] || { g: new Geo(), m: f.m }).g, P = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], t = tint || 1, v1 = (y1 - y0) / f.h;
    for (var k = 0; k < 4; k++) { var A = P[k], B = P[(k + 1) % 4], w = Math.hypot(B[0] - A[0], B[1] - A[1]), u = Math.max(0.25, Math.round(w / f.w * 4) / 4); G.quad([B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]], [0, 0, u, v1], t); }
  }
  function build(x0, x1, z0, z1, h, f) { var sh = KIT.shops(), ff = KIT.face(f), n = Math.max(1, Math.round((h - 5) / (ff.h / (f === 'office' || f === 'hotel' ? 4 : 3)))), H = 5 + n * (ff.h / (f === 'office' || f === 'hotel' ? 4 : 3)); wall(x0, x1, z0, z1, 0.1, 5, sh, 1); wall(x0, x1, z0, z1, 5, H, ff, 0.9 + r() * 0.16); rf.rect(x0, z0, x1, z1, H, null, 5); rf.box(x0 + 1.5, x0 + 4.5, H, H + 2.2, (z0 + z1) / 2 - 1.5, (z0 + z1) / 2 + 1.5, 1, 4); [[x0, x1, z0, z0 + 0.25], [x0, x1, z1 - 0.25, z1], [x0, x0 + 0.25, z0, z1], [x1 - 0.25, x1, z0, z1]].forEach(function (e) { rf.box(e[0], e[1], H, H + 0.9, e[2], e[3], 1, 3); }); }
  var gp = new Geo(), pk = [], bn = new Geo(), PK = 47;   // 오른쪽 앞 모퉁이 쌈지공원: 위에서 내려다볼 때 길을 가리지 않게 낮게 둔다. 잔디를 작은 화단으로 나누어 통째로 초록 덩어리가 되지 않게 한다
  function park(x0, x1) {
    x0 = Math.max(x0, A0); var nx = Math.max(2, Math.round((x1 - x0) / 9.5)), wx = (x1 - x0) / nx, a, b;
    for (a = 0; a < nx; a++) for (b = 0; b < 3; b++) {
      var u0 = x0 + a * wx + 1.3, u1 = x0 + (a + 1) * wx - 1.3, v0 = RH + CW + 1.2 + b * 9.4, v1 = v0 + 6.2; if (b && (a + b) % 3 === 0) { for (var j = 0; j < 2; j++) { bn.box(u0 + 0.8, u1 - 0.8, 0.5, 0.58, v0 + 1 + j * 3.6, v0 + 1.55 + j * 3.6, [0.62, 0.44, 0.28], 1); [u0 + 1.1, u1 - 1.3].forEach(function (k) { bn.box(k, k + 0.2, 0.15, 0.5, v0 + 1.05 + j * 3.6, v0 + 1.5 + j * 3.6, [0.35, 0.36, 0.38], 1); }); } continue; }
      gp.rect(u0, v0, u1, v1, 0.36, null, 5); [[u0 - 0.2, u1 + 0.2, v0 - 0.2, v0], [u0 - 0.2, u1 + 0.2, v1, v1 + 0.2], [u0 - 0.2, u0, v0, v1], [u1, u1 + 0.2, v0, v1]].forEach(function (k) { rf.box(k[0], k[1], 0.15, 0.44, k[2], k[3], 1, 3); });
      if (b && r() < 0.6) pk.push([(u0 + u1) / 2, (v0 + v1) / 2, 0.40 + r() * 0.16, r() * 6.28]);
    }
  }
  for (i = 0; i < edges.length; i += 2) [-1, 1].forEach(function (s) {
    var q = edges[i] + (i ? CW : 0), e = edges[i + 1] - (i < edges.length - 2 ? CW : 0), k = 0, e0 = e; if (s > 0 && i < edges.length - 2) { var pw = e - q - PK < 12 ? e - q : PK; park(e - pw, e); e -= pw; } while (q < e - 7) {
      var w = Math.min(e - q, 13 + r() * 11); if (e - q - w < 8) w = e - q; var d = 15 + r() * 6, z0 = RH + CW, f = ['low0', 'low1', 'low2', 'office', 'inst'][r() * 5 | 0], h = s > 0 ? 5 + 3.3 * (1 + (r() * 2 | 0)) : 9 + r() * 20; if (s > 0) build(q, q + w, z0, z0 + d, h, f === 'office' ? 'low2' : f); else build(q, q + w, -z0 - d, -z0, h, f); q += w; k++;
    }
    // 뒤쪽: 가로 길을 따라 이어지는 건물
    [q = edges[i] + (i ? CW : 0), e0].forEach(function (bx, n) { if ((n === 0 && !i) || (n === 1 && i === edges.length - 2)) return; for (var z = s > 0 && n === 1 ? 50 : 32; z < 110; z += 21) { var w2 = Math.min(16, (e0 - (edges[i] + (i ? CW : 0))) / 2); if (w2 < 6) return; var xa = n ? e0 - w2 : bx, hh = s > 0 ? 8.3 + r() * 4 : 10 + r() * 14; build(xa, xa + w2, s > 0 ? z : -z - 20, s > 0 ? z + 20 : -z, hh, ['low0', 'low1', 'low2'][r() * 3 | 0]); } });
  });
  for (i = 0; i < 6; i++) build(A0 - 34 - r() * 5, A0 - 14, -66 + i * 22, -66 + i * 22 + 21, 9 + r() * 15, ['low0', 'low1', 'office', 'inst'][r() * 4 | 0]);   // 출발한 쪽 끝: 상대 운전석에서 돌아볼 때 지평선이 비지 않게
  Object.keys(byM).forEach(function (k) { put(byM[k].g, byM[k].m); }); put(rf, L.concrete(0x9c9a94)); put(gp, L.grass(), { flat: true }); put(bn, std({ roughness: 0.8, metalness: 0 }));
  // ───── 신호등 · 가로등 · 나무 ─────
  var st = new Geo(), lp = new Geo(), f4 = new T3.PlaneGeometry(1.632, 0.408); L.lamps = []; this.sigs = [];
  var sgM = L.once('sgM', function () { return L.mat({ color: 0x040506, roughness: 0.55 }, { key: 'std' }); }), red = new T3.MeshBasicMaterial({ map: TG.tex.signalHead('red'), toneMapped: false }), grn = new T3.MeshBasicMaterial({ map: TG.tex.signalHead('green'), toneMapped: false });
  function head(x, y0, z, h, m, c) { var g = new T3.Group(), gb = new TG.GeoBuilder(); TG.sigBody(gb, 0, 0, 0, 0, 4, 1, 0.408, 0.18, 0xffffff); var q = new T3.Mesh(gb.build(), sgM); q.userData.st = true; g.add(q); g.add(new T3.Mesh(f4, m)); g.position.set(x, y0, z); g.rotation.y = h; grp.add(g); self.sigs.push([x + Math.cos(h) * (c === 'r' ? -0.61 : 0.61), y0, z - Math.sin(h) * (c === 'r' ? -0.61 : 0.61), c, Math.sin(h), Math.cos(h)]); }
  if (sim.L.green) { var sw = red; red = grn; grn = sw; } var cr = sim.L.green ? 'g' : 'r', cg = sim.L.green ? 'r' : 'g';   // 이야기의 시민 장: 내 길이 초록불
  X.forEach(function (c) {
    var px = c.x + c.hw + 5.4; st.tube([px, 0.1, RH + 0.8], [px, 7.2, RH + 0.8], 0.135, 0.105, 10, GR); st.tube([px, 6.3, RH + 0.8], [px, 6.7, 2.4], 0.085, 0.045, 8, GR); head(px - 0.12, 6.1, 4.0, -HP, red, cr); head(px - 0.12, 6.1, 7.6, -HP, red, cr);
    var p2 = c.x - c.hw - 5.4; st.tube([p2, 0.1, -RH - 0.8], [p2, 7.2, -RH - 0.8], 0.135, 0.105, 10, GR); st.tube([p2, 6.3, -RH - 0.8], [p2, 6.7, -2.4], 0.085, 0.045, 8, GR); head(p2 + 0.12, 6.1, -4.0, HP, red, cr);
    [[1, c.x - c.hw - 0.8, c.x - 1.4, RH + 5.2, PI], [-1, c.x + c.hw + 0.8, c.x + 1.4, -RH - 5.2, 0]].forEach(function (q) { st.tube([q[1], 0.1, q[3]], [q[1], 7.2, q[3]], 0.13, 0.1, 10, GR); st.tube([q[1], 6.3, q[3]], [q[2], 6.7, q[3]], 0.08, 0.045, 8, GR); head((q[1] + q[2]) / 2, 6.1, q[3] - q[0] * 0.12, q[4], grn, cg); });
  });
  function far(x, m) { return X.every(function (c) { return Math.abs(x - c.x) > c.hw + m; }); }
  for (x = A0 + 10; x < A1 - 40; x += 31) [-1, 1].forEach(function (s) { var q = x + (s > 0 ? 0 : 15); if (!far(q, 3)) return; st.tube([q, 0.1, s * (RH + 0.7)], [q, 8.6, s * (RH + 0.7)], 0.095, 0.06, 8, GR); st.tube([q, 8.6, s * (RH + 0.7)], [q, 9.15, s * (RH - 1.6)], 0.05, 0.035, 6, GR); lp.box(q - 0.2, q + 0.2, 9.08, 9.2, s * (RH - 1.9) - 0.4, s * (RH - 1.9) + 0.4, [0.7, 0.72, 0.73], 1); L.lamps.push([q, s * (RH - 1.9)]); });
  put(st, std({ roughness: 0.42, metalness: 0.55 })); put(lp, std());
  (function () {
    var C = KIT.crown(5, low ? 120 : 240, 2.1, 3.4, 2.5, 0.95), P = [], M = new T3.Matrix4(), Q = new T3.Quaternion(), U = new T3.Vector3(0, 1, 0); for (x = A0 + 5; x < A1 - 30; x += 9.6) [-1, 1].forEach(function (s) { if (far(x, 12)) P.push([x + r(), s * (RH + 1.5), 0.85 + r() * 0.3, r() * 6.28]); });
    P = P.concat(pk); [[C.leaf, KIT.leaf], [C.trunk, L.mat({ color: 0x6d5a47, vertexColors: true, roughness: 0.95 }, { key: 'std' })]].forEach(function (g) { if (!g[0]) return; var m = new T3.InstancedMesh(g[0], g[1], P.length); P.forEach(function (q, n) { Q.setFromAxisAngle(U, q[3]); M.compose(new T3.Vector3(q[0], 0.12, q[1]), Q, new T3.Vector3(q[2], q[2], q[2])); m.setMatrixAt(n, M); }); m.userData.st = true; m.frustumCulled = false; m.receiveShadow = true; grp.add(m); });
  })();
  // ───── 교차로 이름: 앞쪽 길 위 표지(가로 길 이름까지)와 신호등 팔의 이름판. 글은 run-sim.js 의 실제 이름, 모양은 그림 ─────
  this.signs = new T3.Group(); grp.add(this.signs); var gs = new Geo(), FT = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  function plate(w, h, px, draw, x, y0, z, to) { var c = L.canvas(px, Math.round(px * h / w)), g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; draw(g, c.width, c.height); var m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ map: L.tex(c, { rep: false }), toneMapped: false })); m.rotation.y = -HP; m.position.set(x, y0, z); to.add(m); return m; }
  function fit(g, s, x, y, size, max, wt) { do { g.font = wt + ' ' + size + 'px ' + FT; size -= 4; } while (g.measureText(s).width > max && size > 20); g.fillText(s, x, y); }
  X.forEach(function (c, i) {
    var gx = c.sl - 30, lo = i ? X[i - 1].x + X[i - 1].hw + 16 : 20; if (gx < lo) gx = lo;
    plate(6.4, 2.3, 1024, function (g, W, H) { g.fillStyle = '#0b6a3c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = '#fff'; fit(g, c.nm, W / 2, H * 0.35, 128, W * 0.88, 900); fit(g, '◀  ' + c.rd + '  ▶', W / 2, H * 0.74, 76, W * 0.84, 700); }, gx - 0.12, 6.9, 4.95, self.signs);
    gs.tube([gx, 0.1, RH + 0.8], [gx, 8.2, RH + 0.8], 0.16, 0.13, 10, GR); [6.3, 7.6].forEach(function (q) { gs.tube([gx, q, RH + 0.8], [gx, q, 1.7], 0.075, 0.065, 8, GR); });
    plate(2.5, 0.56, 512, function (g, W, H) { g.fillStyle = '#12439b'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; fit(g, c.nm, W / 2, H * 0.53, 84, W * 0.92, 800); }, c.x + c.hw + 5.26, 6.95, 5.8, grp);
  });
  (function () { var m = new T3.Mesh(gs.build(), std()); m.receiveShadow = true; self.signs.add(m); })();   // 위에서 내려다볼 때는 표지가 길을 가리지 않게 통째로 감춘다(run-ui.js)
  // ───── 응급실(도착하는 곳) ─────
  if (sim.tale && sim.L.id !== 'people') (function () {   // 불이 난 집: 왼쪽 앞 건물 창에서 나는 연기(불길은 창 안의 주황빛까지만)
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 2, 32, 32, 31); a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(0.5, 'rgba(255,255,255,.45)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); var tx = new T3.CanvasTexture(c), P = [], n = low ? 12 : 22, gx = sim.goal + 44, i;
    for (i = 0; i < n; i++) { var m = new T3.Sprite(new T3.SpriteMaterial({ map: tx, color: 0x343038, transparent: true, depthWrite: false, opacity: 0 })); m.renderOrder = 7; grp.add(m); P.push({ m: m, k: i / n, r: r() }); } var f = new T3.Sprite(new T3.SpriteMaterial({ map: tx, color: 0xff7a22, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, toneMapped: false })); f.position.set(gx, 9.5, -RH - CW + 0.4); f.scale.set(7, 5, 1); grp.add(f);
    self.live = function (t) { P.forEach(function (p) { var u = (t * 0.10 + p.k) % 1; p.m.position.set(gx + (p.r - 0.5) * 3 + u * 9, 10 + u * 26, -RH - CW + 0.5 + u * 5); var s = 3.5 + u * 15; p.m.scale.set(s, s, 1); p.m.material.opacity = Math.min(1, u * 6) * (1 - u) * 0.9; }); f.material.opacity = 0.65 + 0.2 * Math.sin(t * 9) + 0.1 * Math.sin(t * 23); };
  })(); else if (!sim.tale) (function () {
    var c = L.canvas(1024, 256), g = c.getContext('2d'); g.fillStyle = '#c8201c'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px ' + FT; g.fillText('응급실', 600, 86); g.font = '700 62px ' + FT; g.fillText(sim.L.to, 600, 190); g.fillRect(150, 104, 130, 46); g.fillRect(192, 62, 46, 130);
    var gx = sim.goal + 22, m = new T3.Mesh(new T3.PlaneGeometry(9.6, 2.4), new T3.MeshBasicMaterial({ map: L.tex(c, { rep: false }), toneMapped: false })), b = new Geo(); m.rotation.y = -HP; m.position.set(gx, 6.9, 4.9); grp.add(m); b.tube([gx + 0.2, 0.1, RH + 0.8], [gx + 0.2, 8.3, RH + 0.8], 0.17, 0.14, 10, GR); [6.0, 7.8].forEach(function (q) { b.tube([gx + 0.2, q, RH + 0.8], [gx + 0.2, q, -0.1], 0.08, 0.07, 8, GR); }); put(b, std()); self.er = gx;
  })();
  // ───── 안 보이는 곳(사각지대): 내 눈에서 가리는 것마다 그늘을 길게 편다. 겹쳐도 한 번만 어두워진다 ─────
  var MAXV = 60 * 18, sp = new Float32Array(MAXV * 3), sg = new T3.BufferGeometry(); sg.setAttribute('position', new T3.BufferAttribute(sp, 3)); var sm = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, stencilWrite: true, stencilFunc: T3.NotEqualStencilFunc, stencilRef: 1, stencilZPass: T3.ReplaceStencilOp, uniforms: { o: { value: 0 }, c: { value: new T3.Vector2(0, 9) }, t: L.U.rTime },
      vertexShader: 'varying vec2 w; void main() { w = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 w; uniform float o; uniform float t; uniform vec2 c; void main() { if (abs(w.y) > 9.9 && abs(w.x - c.x) > c.y) discard; /* 차도에만: 보도와 공원까지 칠하면 화면을 가리는 덩어리로 보인다 */ float s = smoothstep(0.40, 0.50, abs(fract((w.x + w.y) * 0.36 - t * 0.12) - 0.5) * 2.0); gl_FragColor = vec4(mix(vec3(0.055, 0.045, 0.150), vec3(0.17, 0.13, 0.36), s * 0.5), o); }' }), sv = new T3.Mesh(sg, sm); sv.frustumCulled = false; sv.renderOrder = 6; sv.visible = false; sv.userData.noBake = true; grp.add(sv);
  this.shade = function (B, ex, ez, k, lim, c) {
    if (c) sm.uniforms.c.value.set(c.x, c.hw);
    if (k < 0.03 || !B) { sv.visible = false; return; } var n = 0, R = 90; function v(x, z) { sp[n++] = x; sp[n++] = 0.17; sp[n++] = z; }
    for (var b = 0; b < B.length && n < (MAXV - 30) * 3; b++) { var q = B[b]; if (ex > q[0] && ex < q[1] && ez > q[2] && ez < q[3]) continue; var P = [[q[0], q[2]], [q[1], q[2]], [q[1], q[3]], [q[0], q[3]]], F = P.map(function (p) { var dx = p[0] - ex, dz = p[1] - ez, l = Math.hypot(dx, dz) || 1; return [p[0] + dx / l * R, p[1] + dz / l * R]; }); for (var e = 0; e < 4; e++) { var a = P[e], c = P[(e + 1) % 4], fa = F[e], fc = F[(e + 1) % 4]; v(a[0], a[1]); v(c[0], c[1]); v(fc[0], fc[1]); v(a[0], a[1]); v(fc[0], fc[1]); v(fa[0], fa[1]); } }
    sg.setDrawRange(0, n / 3); sg.attributes.position.needsUpdate = true; sm.uniforms.o.value = k * (lim || 0.55); sv.visible = n > 0;
  };
  this.bake = function () { var mid = (A0 + A1) / 2; L.bake(Math.max(150, (sim.goal + 60) / 2 + 20), (sim.goal + 40) / 2, 0); return mid; };
  this.dispose = function () { S.remove(grp); grp.traverse(function (o) { if (o.geometry && o.geometry !== f4) o.geometry.dispose(); }); };
};
