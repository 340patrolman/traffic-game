/* 🚧 유입 조절 편의 무대(v0.10.195) — 보여주기(js/show.js)가 ?show=inflow 에서 쓴다.
   왜 따로 짓나: 게임 지도의 사평대로는 한쪽 2차로뿐이라 「3차로 이상 되는 곳에서 1개 차로를 막는다」는 현장 모습이 나오지 않는다.
   그래서 차로 수를 현장 자료(접근로별 차로 표 · 2026-12-25)와 소유자 말씀에 맞춘 무대를 지도 밖에 세우고, 차도 여기서 직접 움직인다(교통 AI 와 무관).
   좌표: (e, s) = 교차로 중심에서 동쪽 e m · 남쪽 s m. 북쪽 = 반포대교 쪽.
   사실(소유자 현장 기준·차로 자료): 어느 접근로의 어느 차로를 막나, 사선, 정지선 5m 이상, 좌회전 2개 차로, 우회전 전용 1개 차로.
   그림(게임 설계값): 차 대수·빠르기·신호 초·라바콘 개수·경찰관 자리·건물. */
TG.Inflow = function (G, scene, ox, oz) {
  var self = this, T3 = THREE, LW = 3.3, STOP = 28, root = new T3.Group(), stages = {}, now = null;   // now = 지금 장면
  root.position.set(ox, 0, oz); scene.add(root);
  self.origin = { x: ox, z: oz };
  var clamp = TG.clamp, mix = function (a, b, t) { return a + (b - a) * t; };

  // ---------- 바닥 그림 모으기: 색·높이가 다른 사각형을 한 덩어리로 ----------
  function Paint() {
    var P = [], N = [], C = [], U = [], c = new T3.Color();
    function tri(a, b, d, y, col) {   // 위를 보게 감는다
      var up = (b[1] - a[1]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[1] - a[1]); if (up < 0) { var t = b; b = d; d = t; }
      c.setHex(col); [a, b, d].forEach(function (p) { P.push(p[0], y, p[1]); N.push(0, 1, 0); C.push(c.r, c.g, c.b); U.push(p[0] / 9, p[1] / 9); });
    }
    this.poly = function (pts, y, col) { for (var i = 1; i < pts.length - 1; i++) tri(pts[0], pts[i], pts[i + 1], y, col); };
    this.rect = function (e0, s0, e1, s1, y, col) { this.poly([[e0, s0], [e1, s0], [e1, s1], [e0, s1]], y, col); };
    this.line = function (a, b, w, y, col) { var dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2; this.poly([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y, col); };
    this.dash = function (a, b, w, y, col, on, off) { var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(l / (on + off)); for (var i = 0; i < n; i++) { var t0 = i * (on + off) / l, t1 = t0 + on / l; this.line([mix(a[0], b[0], t0), mix(a[1], b[1], t0)], [mix(a[0], b[0], t1), mix(a[1], b[1], t1)], w, y, col); } };
    // 사각형 안 빗금(황색 안전지대)
    this.hatch = function (e0, s0, e1, s1, y, col, gap, w) {
      var W = e1 - e0, H = s1 - s0, tall = H > W, L = tall ? H : W, B = tall ? W : H;
      for (var q = 0; q < L - B * 0.6; q += gap) { var a = q, b = Math.min(L, q + B); var t = (b - a) / B; this.line(tall ? [e0, s0 + a] : [e0 + a, s0], tall ? [e0 + W * t, s0 + b] : [e0 + b, s0 + H * t], w, y, col); }
      this.line([e0, s0], [e0, s1], 0.16, y, col); this.line([e1, s0], [e1, s1], 0.16, y, col); this.line([e0, s0], [e1, s0], 0.16, y, col); this.line([e0, s1], [e1, s1], 0.16, y, col);
    };
    this.mesh = function (mat) {
      var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
      var m = new T3.Mesh(g, mat); m.receiveShadow = true; return m;
    };
  }
  // 노면 화살표: 앞(진행 방향)으로 5m. kind = s(직진) l(좌) r(우) sl(직좌)
  function arrow(p, e, s, h, kind, col, y) {
    var f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]];   // r = 진행 방향 오른쪽
    var W = function (a, b) { return [e + f[0] * a + r[0] * b, s + f[1] * a + r[1] * b]; };
    if (kind === 's' || kind === 'sl') { p.poly([W(-2.6, -0.1), W(-2.6, 0.1), W(1, 0.1), W(1, -0.1)], y, col); p.poly([W(0.9, -0.5), W(0.9, 0.5), W(2.6, 0)], y, col); }
    if (kind !== 's') { var k = kind === 'r' ? 1 : -1, a0 = kind === 'sl' ? -0.6 : 0.7;
      if (kind !== 'sl') p.poly([W(-2.6, -0.1), W(-2.6, 0.1), W(a0 + 0.12, 0.1), W(a0 + 0.12, -0.1)], y, col);
      p.poly([W(a0 - 0.16, 0), W(a0 + 0.16, 0), W(a0 + 0.5, k * 0.62), W(a0 + 0.18, k * 0.62)], y, col); p.poly([W(a0 - 0.45, k * 0.6), W(a0 + 1.1, k * 0.6), W(a0 + 0.42, k * 1.3)], y, col); }
  }
  // 곧은 부분과 굽은 부분을 이어 길을 만든다: [e,s] 는 곧게, ['q', ce,cs, e,s] 는 굽게
  function way(list) {
    var pts = [list[0]];
    for (var i = 1; i < list.length; i++) {
      var q = list[i], a = pts[pts.length - 1];
      if (q[0] === 'q') for (var k = 1; k <= 14; k++) { var t = k / 14, u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * q[1] + t * t * q[3], u * u * a[1] + 2 * u * t * q[2] + t * t * q[4]]); }
      else if (q[0] === 'm') for (var k2 = 1; k2 <= 10; k2++) { var t2 = k2 / 10, e2 = t2 * t2 * (3 - 2 * t2), ns = Math.abs(q[2] - a[1]) > Math.abs(q[1] - a[0]); pts.push(ns ? [mix(a[0], q[1], e2), mix(a[1], q[2], t2)] : [mix(a[0], q[1], t2), mix(a[1], q[2], e2)]); }   // 차로 옮기기(부드럽게)
      else pts.push(q);
    }
    var L = [0]; for (var j = 1; j < pts.length; j++) L.push(L[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
    return { p: pts, L: L, len: L[L.length - 1] };
  }
  function at(w, s, out) {
    s = clamp(s, 0, w.len); var lo = 0, hi = w.L.length - 1; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (w.L[m] <= s) lo = m; else hi = m; }
    var a = w.p[lo], b = w.p[hi], d = w.L[hi] - w.L[lo] || 1, t = (s - w.L[lo]) / d;
    out.e = mix(a[0], b[0], t); out.s = mix(a[1], b[1], t); out.fe = (b[0] - a[0]) / d; out.fs = (b[1] - a[1]) / d; return out;
  }
  // 길에서 어떤 점에 가장 가까운 자리(정지선·막는 자리 찾기)
  function near(w, e, s) { var best = 0, bd = 1e9, o = {}; for (var q = 0; q <= w.len; q += 0.5) { at(w, q, o); var d = Math.hypot(o.e - e, o.s - s); if (d < bd) { bd = d; best = q; } } return best; }

  // ---------- 무대 짓기 ----------
  var FAR = 230, RUN = 178, WH = 0xf1f3f1, YL = 0xf2b61c;
  // 접근로 하나를 칠한다. d: 0 북(남쪽으로 들어옴) 1 서(동쪽으로) 2 남(북쪽으로) 3 동(서쪽으로) · inn/outs = 중앙에서 차로 가운데까지 거리들 · pocket = 앞쪽에만 있는 차로 수(중앙 쪽부터)
  function arm(p, d, o) {
    var h = [0, Math.PI / 2, Math.PI, -Math.PI / 2][d], f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]];
    var W = function (back, lat) { return [-f[0] * back + r[0] * lat, -f[1] * back + r[1] * lat]; };
    var L = function (b0, l0, b1, l1, w, col, y) { p.line(W(b0, l0), W(b1, l1), w, y || 0.05, col); }, D = function (b0, b1, l) { p.dash(W(b0, l), W(b1, l), 0.15, 0.05, WH, 3, 5); };
    var i0 = o.inn[0] - LW / 2, i1 = o.inn[o.inn.length - 1] + LW / 2, u0 = o.outs[0] - LW / 2, u1 = o.outs[o.outs.length - 1] + LW / 2, pk = o.pocket || 0, pb = o.pb || 72, inEnd = o.inn[pk] - LW / 2;
    L(STOP, i0, STOP, i1, 0.55, WH);                                                        // 정지선
    for (var q = 0.5; q < i1 + u1 - 0.3; q += 1) if (true) { var lt = i1 - q; p.poly([W(26, lt + 0.25), W(26, lt - 0.25), W(22, lt - 0.25), W(22, lt + 0.25)], 0.05, WH); }   // 횡단보도
    for (var k = 1; k < o.inn.length; k++) { var x = o.inn[k] - LW / 2, end = k < pk ? pb : FAR; L(STOP, x, STOP + 42, x, 0.15, WH); if (end > STOP + 44) D(STOP + 44, end, x); }
    for (var m = 1; m < o.outs.length; m++) D(28, FAR, -(o.outs[m] - LW / 2));
    L(STOP, i1 + 0.1, FAR, i1 + 0.1, 0.14, YL); L(24, -(u1 + 0.1), FAR, -(u1 + 0.1), 0.14, YL);
    if (i0 + u0 < 0.7) { L(STOP, 0.12, FAR, 0.12, 0.13, YL); L(STOP, -0.12, FAR, -0.12, 0.13, YL); }
    (o.arrows || []).forEach(function (a, ai) { [STOP + 9, STOP + 34].forEach(function (b) { if (!a) return; var c = W(b, o.inn[ai]); arrow(p, c[0], c[1], h, a, WH, 0.05); }); });
    return { W: W, i0: i0, i1: i1, u0: u0, u1: u1, inEnd: inEnd };
  }
  function box(geo, e0, e1, y0, y1, s0, s1) { geo.push([e0, e1, y0, y1, s0, s1]); }
  // 상자 여러 개를 한 덩어리로(창문 무늬가 층·칸에 맞게)
  function boxes(list, mat, uvM) {
    var P = [], N = [], U = [], I = [];
    list.forEach(function (b) {
      var v = [[b[0], b[4]], [b[1], b[4]], [b[1], b[5]], [b[0], b[5]]];
      for (var k = 0; k < 4; k++) { var a = v[k], c = v[(k + 1) % 4], l = Math.hypot(c[0] - a[0], c[1] - a[1]), nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l, o = P.length / 3;
        P.push(a[0], b[2], a[1], c[0], b[2], c[1], c[0], b[3], c[1], a[0], b[3], a[1]); for (var n = 0; n < 4; n++) N.push(nx, 0, nz);
        var u = Math.max(1, Math.round(l / uvM)), w = Math.max(1, Math.round((b[3] - b[2]) / uvM)); U.push(0, 0, u, 0, u, w, 0, w); I.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      var t = P.length / 3; P.push(b[0], b[3], b[4], b[1], b[3], b[4], b[1], b[3], b[5], b[0], b[3], b[5]); for (var n2 = 0; n2 < 4; n2++) { N.push(0, 1, 0); U.push(0.02, 0.02); } I.push(t, t + 2, t + 1, t, t + 3, t + 2);
    });
    var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2)); g.setIndex(I);
    var m = new T3.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
  }
  function lam(o) { return new T3.MeshLambertMaterial(o); }
  var SK = TG.Skin && TG.Skin.on ? TG.Skin : null;   // 🖼 사실적인 그림층
  function trees(g, list) {
    if (SK) { SK.forest(g, list); return; }
    var tg = new T3.CylinderGeometry(0.16, 0.22, 2.6, 5), lg = new T3.IcosahedronGeometry(1.9, 1), a = new T3.InstancedMesh(tg, lam({ color: 0x6b543c }), list.length), b = new T3.InstancedMesh(lg, lam({ color: 0x5d8f45 }), list.length), M = new T3.Matrix4();
    list.forEach(function (t, i) { var k = 0.85 + ((i * 37) % 10) / 28; M.makeTranslation(t[0], 1.3, t[1]); a.setMatrixAt(i, M); M.makeScale(k, k * 1.2, k); M.setPosition(t[0], 3.9, t[1]); b.setMatrixAt(i, M); });
    a.castShadow = b.castShadow = true; a.frustumCulled = b.frustumCulled = false; g.add(a); g.add(b);
  }
  // 신호등: 건너편 기둥에서 차로 위로 뻗은 팔. 신호판은 들어오는 차를 본다
  function signalsOf(g, defs) {
    var steel = [], heads = {}, sb = new TG.GeoBuilder();
    ['N', 'W', 'S', 'E'].forEach(function (a, k) {
      var d = defs[a], h = [0, Math.PI / 2, Math.PI, -Math.PI / 2][k], f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], F = d.far || 25;
      var W = function (fw, lat) { return [f[0] * fw + r[0] * lat, f[1] * fw + r[1] * lat]; }, a0 = W(F, d.pole), a1 = W(F, d.lat[0] - 1.2);
      steel.push([a0[0] - 0.13, a0[0] + 0.13, 0, 6.9, a0[1] - 0.13, a0[1] + 0.13]);
      steel.push([Math.min(a0[0], a1[0]) - 0.07, Math.max(a0[0], a1[0]) + 0.07, 6.6, 6.78, Math.min(a0[1], a1[1]) - 0.07, Math.max(a0[1], a1[1]) + 0.07]);
      heads[a] = d.lat.map(function (lt) { var m = new T3.Mesh(new T3.PlaneGeometry(2.4, 0.6), new T3.MeshBasicMaterial({ map: TG.tex.signalHead('red'), toneMapped: false })), w = W(F - 0.16, lt); m.position.set(w[0], 6.1, w[1]); m.rotation.y = h + Math.PI; g.add(m); TG.sigBody(sb, w[0], 6.1, w[1], h + Math.PI, 4, 1, 0.6, 0.24, 0x050607); return m; });
    });
    g.add(boxes(steel, lam({ color: 0x59616b }), 99)); g.add(new T3.Mesh(sb.build(), lam({ vertexColors: true }))); return heads;
  }
  function boxGrid(p, e0, s0, e1, s1) {   // 교차로 안 흰 격자(정차금지지대 그림)
    var g = 4.2, n = Math.ceil((e1 - e0 + s1 - s0) / g);
    for (var i = 1; i < n; i++) { var c = i * g, a = [e0 + Math.min(c, e1 - e0), s0 + Math.max(0, c - (e1 - e0))], b = [e0 + Math.max(0, c - (s1 - s0)), s0 + Math.min(c, s1 - s0)]; p.line(a, b, 0.16, 0.045, WH); p.line([e0 + e1 - a[0], a[1]], [e0 + e1 - b[0], b[1]], 0.16, 0.045, WH); }
    [[e0, s0, e1, s0], [e1, s0, e1, s1], [e1, s1, e0, s1], [e0, s1, e0, s0]].forEach(function (q) { p.line([q[0], q[1]], [q[2], q[3]], 0.2, 0.045, WH); });
  }
  var MATS = null;
  function mats() {
    if (MATS) return MATS;
    var rep = function (t) { var c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = T3.RepeatWrapping; c.encoding = t.encoding; return c; };
    if (SK) return (MATS = { road: SK.link(), pave: SK.ground2(), paint: SK.marks(), grey: SK.L.concrete(0xb3b0aa), dark: lam({ color: 0x2b2f35 }) });
    return (MATS = { road: lam({ map: rep(TG.tex.asphalt()), vertexColors: true }), pave: lam({ map: rep(TG.tex.paving()), vertexColors: true }), paint: lam({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      apt: lam({ map: rep(TG.tex.facade('apt')) }), office: lam({ map: rep(TG.tex.facade('office')) }), wall: lam({ map: rep(TG.tex.facade('wall')) }), grey: lam({ color: 0xb4b8bb }), dark: lam({ color: 0x2b2f35 }) });
  }
  var K = function (n, from) { var a = []; for (var i = 0; i < n; i++) a.push((from || 0) + LW / 2 + LW * i); return a; };
  function build(kind) {
    if (stages[kind]) return stages[kind];
    var g = new T3.Group(), M = mats(), gr = new Paint(), rd = new Paint(), p = new Paint(), sm = kind === 'sm', heads, PV = 0xa3a39a, GR = 0x5b7844, AS = 0x8d9096, bl = { apt: [], office: [], wall: [] }, tr = [], q;
    // 땅: 지하차도 자리(z −7~7 · 75m 밖)만 비워 둔다
    gr.rect(-420, -420, 420, -7, 0, GR); gr.rect(-420, 7, 420, 420, 0, GR); gr.rect(sm ? -75 : -420, -7, sm ? 75 : 420, 7, 0, GR);
    var ns = { l: -20.2, rN: 20.4, rS: 17 };
    var walk = function (e0, s0, e1, s1) { gr.rect(e0, s0, e1, s1, 0.012, PV); };
    if (sm) {
      // 도로 — 북(반포대교·고속터미널사거리 쪽) 남(서초역 쪽) 서(이수교차로 쪽) 동(삼호가든 쪽)
      rd.rect(-20.2, -FAR, 20.4, 21, 0.02, AS); rd.rect(-20.2, 21, 17, FAR, 0.02, AS);
      rd.rect(-75, -17, -20.2, 20.3, 0.02, AS); rd.rect(-FAR, 7, -75, 20.3, 0.02, AS); rd.rect(-FAR, -17, -75, -7, 0.02, AS);
      rd.rect(17, -20.3, 75, 17, 0.02, AS); rd.rect(75, 7, FAR, 17, 0.02, AS); rd.rect(75, -20.3, FAR, -7, 0.02, AS);
      q = [[20.4, -20.3], [54, -20.3]]; for (var i = 1; i <= 10; i++) { var t = i / 10, u = 1 - t; q.push([u * u * 54 + 2 * u * t * 23 + t * t * 20.4, u * u * -20.3 + 2 * u * t * -23 + t * t * -56]); } rd.poly(q, 0.02, AS);   // 우회전 길 모퉁이
      walk(-25, -FAR, -20.2, -17); walk(20.4, -FAR, 25.4, -20.3); walk(-25, 20.3, -20.2, FAR); walk(17, 17, 22, FAR);
      walk(-FAR, -22, -20.2, -17); walk(-FAR, 20.3, -20.2, 25.3); walk(17, 17, FAR, 22); walk(20.4, -25.3, FAR, -20.3); walk(20.4, -40, 40, -20.3);
      arm(p, 0, { inn: K(5, 3), outs: K(6), arrows: ['l', 'l', 's', 's', 's'] });
      arm(p, 2, { inn: K(5), outs: K(3, 9.6), arrows: ['s', 's', 's', 's', 'r'] });
      arm(p, 1, { inn: K(6), outs: K(2, 9.9), pocket: 4, pb: 70, arrows: ['l', 'l', 'l', 's', 's', 'r'] });
      arm(p, 3, { inn: K(3, 9.9), outs: K(2, 9.9), arrows: ['s', 's', 'r'] });
      p.hatch(-2.8, -FAR, -0.2, -29, 0.05, YL, 3.6, 0.22);                    // 중앙 황색 안전지대(소유자 2026-12-25: 흰 안전지대가 중앙으로 옮겨 갔다)
      p.hatch(-9.4, 29, -0.2, 90, 0.05, YL, 5, 0.3); p.hatch(-74, -9.6, -28, -0.2, 0.05, YL, 5, 0.3); p.hatch(28, -9.6, 74, 9.6, 0.05, YL, 6, 0.35); p.hatch(-FAR, 7.6, -75, 13, 0.05, YL, 5, 0.28);
      boxGrid(p, -19, -16, 16, 19);
      // 사평지하차도: 양쪽 75m 밖에서 열린다(자리·길이는 그림)
      [-1, 1].forEach(function (k) {
        var fl = new T3.Mesh(new T3.PlaneGeometry(120, 14), lam({ color: 0x55595f })); fl.rotation.set(-Math.PI / 2, 0, 0); var hold = new T3.Group(); hold.add(fl); hold.position.set(k * 135, -2.8, 0); hold.rotation.z = -k * Math.atan2(5.5, 120) * -1; g.add(hold);
        var fl2 = new T3.Mesh(new T3.PlaneGeometry(40, 14), lam({ color: 0x55595f })); fl2.rotation.x = -Math.PI / 2; fl2.position.set(k * 214, 0.01, 0); g.add(fl2);
        g.add(boxes([[k * 135 - 60, k * 135 + 60, -6, 0.9, -7.3, -6.9], [k * 135 - 60, k * 135 + 60, -6, 0.9, 6.9, 7.3], [k * 135 - 60, k * 135 + 60, -6, 0.5, -0.2, 0.2], [k > 0 ? 74 : -76, k > 0 ? 76 : -74, 0, 1, -7.3, 7.3]], M.grey, 99));
        var pt = new T3.Mesh(new T3.PlaneGeometry(14, 6), new T3.MeshBasicMaterial({ color: 0x0b0d10, side: T3.DoubleSide })); pt.position.set(k * 76.1, -2.9, 0); pt.rotation.y = Math.PI / 2; g.add(pt);
      });
      heads = signalsOf(g, { N: { pole: 21.5, lat: [6.3, 14.5] }, W: { pole: 18.6, lat: [6.6, 13.2] }, S: { pole: 22, lat: [3.3, 9.9], far: 52 }, E: { pole: 18.4, lat: [12.6] } });
      bl.wall.push([30, 95, 0, 58, 32, 78], [100, 150, 0, 40, 34, 90], [30, 70, 0, 14, 84, 130]);                    // 남동쪽: 병원 자리(건물 모양은 그림)
      bl.office.push([31, 92, 0, 44, -168, -70], [98, 160, 0, 34, -120, -40], [31, 80, 0, 24, -220, -176]);           // 북동쪽: 백화점 자리(건물 모양은 그림)
      bl.apt.push([-150, -114, 0, 46, -70, -52], [-150, -114, 0, 46, -112, -94], [-104, -70, 0, 46, -190, -172], [-150, -114, 0, 46, -152, -134], [-200, -166, 0, 40, -90, -72], [-104, -70, 0, 46, -232, -214]);
      bl.apt.push([-75, -36, 0, 38, 124, 140], [-128, -92, 0, 38, 112, 128], [-128, -92, 0, 38, 152, 168], [-220, -184, 0, 38, 60, 76], [-75, -36, 0, 38, 164, 180]); bl.wall.push([160, 220, 0, 30, 40, 90]); bl.office.push([170, 230, 0, 36, -90, -40]);
      for (var z = 34; z < 210; z += 13) { tr.push([-23, z], [20, z], [-23, -z]); if (z > 58) tr.push([23.4, -z]); if (z > 100) tr.push([-z, 23]); if (z > 44) tr.push([-z, -20], [z, 20], [z, -23.4]); }
    } else {
      rd.rect(-23.5, -FAR, 23.5, FAR, 0.02, AS); rd.rect(-FAR, -13.8, -23.5, 13.8, 0.02, AS); rd.rect(23.5, -13.8, FAR, 13.8, 0.02, AS);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { walk(Math.min(c[0] * 23.5, c[0] * 28), Math.min(c[1] * 13.8, c[1] * FAR), Math.max(c[0] * 23.5, c[0] * 28), Math.max(c[1] * 13.8, c[1] * FAR)); walk(Math.min(c[0] * 23.5, c[0] * FAR), Math.min(c[1] * 13.8, c[1] * 18.5), Math.max(c[0] * 23.5, c[0] * FAR), Math.max(c[1] * 13.8, c[1] * 18.5)); });
      arm(p, 0, { inn: K(6, 3), outs: K(5, 3), arrows: ['l', 'l', 's', 's', 's', 'r'] }); arm(p, 2, { inn: K(6, 3), outs: K(5, 3), arrows: ['l', 'l', 's', 's', 's', 'r'] });
      arm(p, 1, { inn: K(4), outs: K(4), arrows: ['l', 's', 's', 'r'] }); arm(p, 3, { inn: K(4), outs: K(4), arrows: ['l', 's', 's', 'r'] });
      p.hatch(-2.8, -FAR, 2.8, -29, 0.05, YL, 4.4, 0.25); p.hatch(-2.8, 29, 2.8, FAR, 0.05, YL, 4.4, 0.25);
      boxGrid(p, -21, -12.5, 21, 12.5);
      // 고가: 가운데를 따라 남북으로(두 차로씩). 기둥 자리는 그림
      var con = [[-7.4, 7.4, 6.3, 7.5, -FAR, FAR], [-7.4, -7.1, 7.5, 8.5, -FAR, FAR], [7.1, 7.4, 7.5, 8.5, -FAR, FAR]]; [-200, -160, -120, -84, -42, 42, 84, 120, 160, 200].forEach(function (z2) { con.push([-0.95, 0.95, 0, 5.4, z2 - 0.95, z2 + 0.95], [-5.6, 5.6, 5.3, 6.3, z2 - 1, z2 + 1]); });
      g.add(boxes(con, M.grey, 99)); var dk = new Paint(); dk.rect(-7, -FAR, 7, FAR, 7.52, 0x62676d); dk.line([0, -FAR], [0, FAR], 0.3, 7.54, YL); [-3.5, 3.5].forEach(function (x3) { dk.dash([x3, -FAR], [x3, FAR], 0.15, 7.54, WH, 3, 5); }); g.add(dk.mesh(M.paint));
      heads = signalsOf(g, { N: { pole: 24.6, lat: [9.4, 16] }, W: { pole: 15, lat: [3.3, 8.6], far: 27 }, S: { pole: 24.6, lat: [9.4, 16] }, E: { pole: 15, lat: [3.3, 8.6], far: 27 } });
      bl.office.push([36, 90, 0, 40, -80, -28], [36, 80, 0, 30, -150, -96], [100, 150, 0, 36, -76, -28], [36, 84, 0, 34, 28, 82], [96, 150, 0, 26, 28, 70]);
      bl.apt.push([-80, -40, 0, 44, -60, -42], [-80, -40, 0, 44, -104, -86], [-136, -98, 0, 44, -60, -42], [-80, -40, 0, 44, 44, 62], [-136, -98, 0, 44, 44, 62], [-80, -40, 0, 44, -160, -142]);
      for (var y2 = 36; y2 < 210; y2 += 13) tr.push([-26, y2], [26, y2], [26, -y2], [-y2, 16.4], [y2, 16.4], [-y2, -16.4], [y2, -16.4]);
      for (y2 = 82; y2 < 210; y2 += 13) tr.push([-26, -y2]);
    }
    // 빈터에 나무 몇 그루(건물·길 피해서)
    var solid = bl.apt.concat(bl.office, bl.wall), rn = TG.makeRNG(77); for (var ti = 0; ti < 90; ti++) { var te = (rn() - 0.5) * 420, ts = (rn() - 0.5) * 420; if (Math.abs(te) < 36 || Math.abs(ts) < 36 || (te < 0 && te > -100 && ts > 0 && ts < 70)) continue; if (!solid.some(function (b) { return te > b[0] - 4 && te < b[1] + 4 && ts > b[4] - 4 && ts < b[5] + 4; })) tr.push([te, ts]); }
    g.add(gr.mesh(M.pave)); g.add(rd.mesh(M.road)); g.add(p.mesh(M.paint)); ['apt', 'office', 'wall'].forEach(function (k) { if (bl[k].length) { if (SK) SK.blocks(g, k, bl[k]); else g.add(boxes(bl[k], M[k], k === 'office' ? 5 : 4)); } }); trees(g, tr);
    if (SK) SK.mark(g);
    g.children.forEach(function (m) { m.matrixAutoUpdate = false; m.updateMatrix(); });
    root.add(g); return (stages[kind] = { g: g, heads: heads });
  }

  // ---------- 차 ----------
  var GEO = {}, VMAT = null, pool = {}, PAL = [0xe9ebec, 0x2f3b4a, 0x9aa3ac, 0x16181b, 0x6f87a3, 0xf4f5f4, 0x7b2f36], TY = ['sedan', 'suv', 'sedan', 'hatch', 'suv', 'sedan', 'van', 'sedan'], serial = 0, ids = 0, MAX = 112;
  // 먼 차는 옆모습 윤곽만 세운 가벼운 차(한 대 6천여 → 3백여 삼각형) — 백 대가 한 화면에 들어오는 폰을 위해서
  function farGeo(ty, co) {
    var key = 'f' + ty + co; if (GEO[key]) return GEO[key];
    var T = TG.vehmesh.TYPES[ty], S = TG.CarBody && TG.CarBody.SPEC[ty], WR = S ? S.r : T.wheelR, ax = S ? S.ax : [T.l * 0.31, -T.l * 0.29], P = [], N = [], C = [], col = new T3.Color(), top = 0, pt = T.pts.map(function (q) { top = Math.max(top, q[1]); return { z: q[0] * T.l, y: q[1], g: !!q[2] }; });
    var hw = function (y) { return y <= T.belt ? T.w / 2 : mix(T.w / 2 - 0.02, T.w * 0.39, (y - T.belt) / (top - T.belt)); };
    function quad(a, b, c, d, n, h) { col.setHex(h); [a, b, c, a, c, d].forEach(function (p) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(col.r, col.g, col.b); }); }
    var GL = 0x1a222b, LO = 0.24;
    for (var i = 0; i < pt.length - 1; i++) {
      var a = pt[i], b = pt[i + 1], dz = b.z - a.z, dy = b.y - a.y, l = Math.hypot(dz, dy) || 1, wa = hw(a.y), wb = hw(b.y);
      quad([-wa, a.y, a.z], [wa, a.y, a.z], [wb, b.y, b.z], [-wb, b.y, b.z], [0, -dz / l, dy / l], b.g ? GL : co);           // 앞·위·뒤
      if (Math.abs(dz) < 0.01) continue;
      [1, -1].forEach(function (s1) {
        var W2 = T.w / 2 * s1, ya = Math.min(a.y, T.belt), yb = Math.min(b.y, T.belt), n = [s1, 0, 0];
        var f = function (p, q, r, t, h) { if (s1 > 0) quad(p, q, r, t, n, h); else quad(p, t, r, q, n, h); };
        f([W2, LO, a.z], [W2, LO, b.z], [W2, yb, b.z], [W2, ya, a.z], co);
        if (a.y > T.belt || b.y > T.belt) f([hw(ya) * s1, ya, a.z], [hw(yb) * s1, yb, b.z], [wb * s1, b.y - 0.05, b.z], [wa * s1, a.y - 0.05, a.z], GL);
      });
    }
    var zf = pt[0].z + 0.012, zr = pt[pt.length - 1].z - 0.012; quad([-hw(0), 0.3, zf - 0.01], [hw(0), 0.3, zf - 0.01], [hw(0), T.pts[0][1], zf - 0.01], [-hw(0), T.pts[0][1], zf - 0.01], [0, 0, 1], 0x23272c);
    [1, -1].forEach(function (s2) { var x0 = s2 * (T.w / 2 - 0.08), x1 = s2 * (T.w / 2 - 0.5), lo = Math.min(x0, x1), hi = Math.max(x0, x1), yf = T.pts[1][1] - 0.02, yr = T.belt - 0.08; quad([lo, yf - 0.14, zf], [hi, yf - 0.14, zf], [hi, yf, zf], [lo, yf, zf], [0, 0, 1], 0xf6f8ff); quad([hi, yr - 0.16, zr], [lo, yr - 0.16, zr], [lo, yr, zr], [hi, yr, zr], [0, 0, -1], 0xc4161c);
      ax.forEach(function (az) { for (var k = 0; k < 8; k++) { var t0 = k / 8 * Math.PI * 2, t1 = (k + 1) / 8 * Math.PI * 2, x = s2 * (T.w / 2 + 0.015), xi = s2 * (T.w / 2 - 0.22), p = [x, WR, az], q = [x, WR + Math.sin(t0) * WR, az + Math.cos(t0) * WR], r = [x, WR + Math.sin(t1) * WR, az + Math.cos(t1) * WR]; var tr3 = s2 > 0 ? [p, r, q] : [p, q, r]; col.setHex(k % 2 ? 0x2a2d31 : 0x3a3e43); tr3.forEach(function (v) { P.push(v[0], v[1], v[2]); N.push(s2, 0, 0); C.push(col.r, col.g, col.b); }); quad.apply(null, (s2 > 0 ? [q, r, [xi, r[1], r[2]], [xi, q[1], q[2]]] : [r, q, [xi, q[1], q[2]], [xi, r[1], r[2]]]).concat([[0, Math.sin(t0), Math.cos(t0)], 0x15171a])); } }); });
    var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(C, 3)); return (GEO[key] = g);
  }
  function carMesh() {
    var n = serial++, ty = TY[n % TY.length], co = PAL[(n * 5) % PAL.length], key = ty + co, a = pool[key] || (pool[key] = []), m = a.pop();
    if (!m) { if (!VMAT) VMAT = lam({ vertexColors: true, side: T3.DoubleSide }); m = new T3.Mesh(GEO[key] || (GEO[key] = TG.vehmesh.build(ty, co, false)), VMAT); m.castShadow = true; m.userData.key = key; m.userData.near = m.geometry; m.userData.far = farGeo(ty, co); m.userData.L = TG.vehmesh.TYPES[ty].l; }
    m.visible = true; root.add(m); return m;
  }
  function drop(c) { root.remove(c.m); pool[c.m.userData.key].push(c.m); }
  var O = {}, O2 = {};
  function addCar(X, key, s, v) {
    var W = X.ways[key], m = carMesh(), c = { m: m, k: key, w: W.w, s: s, v: v, id: ++ids, len: m.userData.L, e: 0, z: 0, fe: 0, fs: 1 };
    at(c.w, s, O); c.e = O.e; c.z = O.s; c.fe = O.fe; c.fs = O.fs; X.cars.push(c); return c;
  }
  // 앞차까지 거리: 같은 길이면 길 위 거리, 다른 길이면 내 앞길을 짚어 가며 겹치는 차를 찾는다. pr(우선) 이 낮은 쪽이 비킨다
  function gapOf(X, c) {
    var best = 60, lead = 0, W = X.ways[c.k], i, o, cand = [];
    for (i = 0; i < X.cars.length; i++) {
      o = X.cars[i]; if (o === c) continue;
      if (o.k === c.k) { var g = o.s - c.s - (o.len + c.len) / 2; if (o.s > c.s && g < best) { best = g; lead = o.v; } continue; }
      var de = o.e - c.e, dz = o.z - c.z, d2 = de * de + dz * dz; if (d2 > 900) continue;
      var al0 = de * c.fe + dz * c.fs, dot = o.fe * c.fe + o.fs * c.fs; if (al0 < -1.5) continue;
      if (dot > 0.5 && (al0 < 0 || (al0 < 2.2 && c.id < o.id && (X.ways[o.k].pr || 0) <= (W.pr || 0)))) continue;   // 나란히 합치는 차: 앞선 차가 먼저 — 서로 기다리다 굳지 않게
      if ((X.ways[o.k].pr || 0) < (W.pr || 0) && d2 > 42 && Math.abs(de * -c.fs + dz * c.fe) > 1.5) continue;
      cand.push(o);
    }
    if (cand.length) for (var q = 1.5; q < Math.min(26, best + c.len / 2 + 3); q += 1.5) {
      at(c.w, c.s + q, O2); var hit = false;
      for (i = 0; i < cand.length; i++) {
        o = cand[i]; var ex = o.e - O2.e, ez = o.z - O2.s, al = ex * o.fe + ez * o.fs, la = Math.abs(ex * -o.fs + ez * o.fe);
        if (Math.abs(al) < o.len / 2 + 0.7 && la < 1.75) { var g2 = q - c.len / 2 - 0.9; if (g2 < best) { best = g2; lead = Math.max(0, o.v * (o.fe * O2.fe + o.fs * O2.fs)); } hit = true; }
      }
      if (hit) break;
    }
    X.gv = lead; return best;
  }
  // 교차로 안에 나와 부딪치는 방향의 차가 있나(마주 보고 나란히 직진하는 차는 괜찮다)
  function foeInBox(X, c, W) {
    for (var i = 0; i < X.cars.length; i++) { var o = X.cars[i]; if (Math.abs(o.e) > 21 || Math.abs(o.z) > 21) continue; var V = X.ways[o.k]; if (V.arm === W.arm || V.turn === 'r') continue;
      var ax = W.arm === 'N' || W.arm === 'S', bx = V.arm === 'N' || V.arm === 'S'; if (ax !== bx || W.turn === 'l' || V.turn === 'l') return true; }
    return false;
  }
  function close(c, o, l) { var de = c.e - o.e, dz = c.z - o.s; return Math.abs(de * o.fe + dz * o.fs) < l && Math.abs(-de * o.fs + dz * o.fe) < 2; }   // 같은 줄에 붙어 있나
  // 두 줄이 한 자리로 모이는 곳(v0.10.218): 안에 있는 쪽이 다 지나가야 다른 쪽이 들어온다. 오래 기다리면 차례를 넘긴다 → 차끼리 겹치지 않게
  function zips(X, dt) {
    X.def.zip.forEach(function (Z, zi) {
      var T = X.zipS[zi] || (X.zipS[zi] = { w: [0, 0], shut: [false, false], at: {} }), occ = [0, 0], wt = [0, 0];
      X.cars.forEach(function (c) { var g = Z.a.test(c.k) ? 0 : Z.b.test(c.k) ? 1 : -1; if (g < 0) return; var L = T.at[c.k]; if (L === undefined) { var q = 0, w = X.ways[c.k].w; for (; q < w.len; q += 0.5) { at(w, q, O); if (O.fs < 0.3 && O.s <= Z.z[g] && Math.abs(O.e) < 24) break; } L = T.at[c.k] = q; }
        var d = L - c.s - c.len / 2; c.zd = c.zd || []; c.zd[zi] = d; if (d < -0.3 && c.z - c.len / 2 < Z.z[g] + 0.5 && c.z + c.len / 2 > Z.end && c.e > Z.e) occ[g]++; else if (d >= -0.3 && d < 2.6) wt[g] = 1; });
      for (var g = 0; g < 2; g++) { T.w[g] = wt[g] ? T.w[g] + dt : 0; } for (g = 0; g < 2; g++) T.shut[g] = occ[1 - g] > 0 || (T.w[1 - g] > 6 && T.w[1 - g] > T.w[g]);
      if (X.ph === 1 && X.layT === undefined && zi === 0) { T.shut = [true, occ[0] > 0]; return; }   // 막기 바로 전: 이미 들어와 있던 줄부터 비운다
      if (!occ[0] && !occ[1] && T.shut[0] && T.shut[1]) T.shut[T.w[0] > T.w[1] ? 0 : 1] = false;
    });
  }
  function step(X, dt) {
    if (X.def.zip) zips(X, dt);
    if (X.wait) { X.waitT += dt; if (X.waitT > (X.def.waitMax || 24) || !X.def.wait(X)) X.wait = false; else X.clock -= dt; }   // 갇힌 차가 빠질 때까지 신호는 그 자리
    var i, c, W; X.clock += dt; var sg = X.def.sig(X.clock, X.ph); X.sg = sg;
    for (i = 0; i < X.cars.length; i++) {
      c = X.cars[i]; W = X.ways[c.k];
      var g = gapOf(X, c), vL = X.gv, v0 = W.v || 9, cap = X.def.cap ? X.def.cap(c, X.ph, W) : 0; if (cap && cap < v0) v0 = cap;
      if (W.stop && c.s + c.len / 2 < W.stop + 0.6) {   // 정지선
        var lit = sg[W.arm], open = W.turn === 'r' ? true : W.turn === 'l' ? /Left/.test(lit) : /^green/.test(lit) || (lit === 'yellow' && W.stop - c.s < 8 && c.v > 4), d = W.stop - 1 - c.s - c.len / 2;
        if (open && W.turn !== 'r' && foeInBox(X, c, W)) open = false;                       // 옆 방향 차가 교차로 안에 있으면 들어가지 못한다
        if (open && X.def.hold && X.def.hold(c, X.ph, W, X)) open = false;
        if (!open && d < g) { g = Math.max(0.05, d); vL = 0; }
      }
      if (X.def.zip) for (var zi = 0; zi < X.def.zip.length; zi++) { var Z = X.def.zip[zi], zg = Z.a.test(c.k) ? 0 : Z.b.test(c.k) ? 1 : -1; if (zg < 0 || !X.zipS[zi].shut[zg] || !c.zd) continue; var zd = c.zd[zi]; if (zd > -0.3 && zd < g && c.v * c.v / 9 < zd + 0.6) { g = Math.max(0.05, zd); vL = 0; } }
      if (X.gateOn && W.arm === 'S' && c.e > 6.6 && c.e < 9.9 && c.z > -61) { var gz = c.z + 61 - c.len / 2; if (gz < g) { g = Math.max(0.05, gz); vL = 0; } }   // 셋째 차로를 가로막은 라바콘
      var out = X.ph === 1 && c.s > (W.stop || 0), am = out ? 3.4 : 2.1;   // 막은 뒤 교차로를 비우는 차는 바짝 붙어 빠진다
      var need = 1.7 + Math.max(0, c.v * (out ? 0.7 : W.gapT || 1.05) + c.v * (c.v - vL) / 4.6), acc = am * (1 - Math.pow(c.v / Math.max(0.2, v0), 4) - Math.pow(need / Math.max(0.3, g), 2));
      c.a = clamp(acc, -6.5, am); if (g < 0.5) c.a = -9;
    }
    for (i = X.cars.length - 1; i >= 0; i--) {
      c = X.cars[i]; c.v = Math.max(0, c.v + c.a * dt); c.s += c.v * dt;
      if (c.s >= c.w.len - 1) { drop(c); X.cars.splice(i, 1); continue; }
      at(c.w, c.s, O); c.e = O.e; c.z = O.s; c.fe = O.fe; c.fs = O.fs;
    }
    // 새 차: 길 첫머리가 비면
    if (X.cars.length < MAX) X.def.feed[Math.min(X.ph, X.def.feed.length - 1)].forEach(function (f) {
      var t = (X.ft[f[0]] === undefined ? (X.ft[f[0]] = f[1] * 0.4) : X.ft[f[0]]) - dt; X.ft[f[0]] = t; if (t > 0) return;
      at(X.ways[f[0]].w, 0, O2); for (var j = 0; j < X.cars.length; j++) if (close(X.cars[j], O2, 9.5)) return;
      X.ft[f[0]] = f[1] * (0.8 + 0.4 * ((serial * 7) % 10) / 10); addCar(X, f[0], 0, 4);
    });
  }
  function inBox(X, e0, s0, e1, s1) { var n = 0; X.cars.forEach(function (c) { if (c.e > e0 && c.e < e1 && c.z > s0 && c.z < s1) n++; }); return n; }

  // ---------- 장면 ----------
  //  ph 0 = 막기 전 · 1 = 막은 뒤. tc = 라바콘을 놓기 시작하는 때(초), T = 한 바퀴
  function sLane(k) { return LW / 2 + LW * k; }
  function smWays() {
    var w = {}, k;
    // 서쪽(이수교차로 쪽) → : 지상 2개 차로로 와서 앞에서 여섯으로 벌어진다
    for (k = 0; k < 3; k++) w['Wl' + k] = { arm: 'W', turn: 'l', w: way([[-RUN, sLane(4)], [-82, sLane(4)], ['m', -56, sLane(k)], [-24, sLane(k)], ['q', sLane(k), sLane(k), sLane(k), -22], [sLane(k), -RUN]]) };
    w.W3 = { arm: 'W', w: way([[-RUN, sLane(4)], [-80, sLane(4)], ['m', -60, sLane(3)], [RUN, sLane(3)]]) };
    w.W4 = { arm: 'W', w: way([[-RUN, sLane(4)], [RUN, sLane(4)]]) };
    w.W4b = { arm: 'W', w: way([[-RUN, sLane(5)], [-68, sLane(5)], ['m', -48, sLane(4)], [RUN, sLane(4)]]) };
    w.W3b = { arm: 'W', w: way([[-RUN, sLane(5)], [-112, sLane(5)], ['m', -94, sLane(4)], [-80, sLane(4)], ['m', -60, sLane(3)], [RUN, sLane(3)]]) };
    w.Wr = { arm: 'W', turn: 'r', v: 6, w: way([[-RUN, sLane(5)], [-26, sLane(5)], ['q', -17.85, sLane(5), -17.85, 28], [-17.85, RUN]]) };
    for (k = 0; k < 2; k++) w['Nl' + k] = { arm: 'N', turn: 'l', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, -20], ['q', -4.65 - LW * k, sLane(3 + k), 20, sLane(3 + k)], [RUN, sLane(3 + k)]]) };
    for (k = 2; k < 5; k++) w['N' + k] = { arm: 'N', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, RUN]]) };
    for (k = 0; k < 4; k++) w['S' + k] = { arm: 'S', w: way([[sLane(k), RUN], [sLane(k), -RUN]]) };
    for (k = 0; k < 2; k++) w['E' + k] = { arm: 'E', w: way([[RUN, -11.55 - LW * k], [-RUN, -11.55 - LW * k]]) };
    return stops(w);
  }
  function stops(w) { for (var k in w) { var a = w[k].arm, q = a === 'N' ? [w[k].w.p[0][0], -STOP] : a === 'S' ? [w[k].w.p[0][0], STOP] : null; if (a === 'W' || a === 'E') { var o = {}; for (var s = 0; s < w[k].w.len; s += 0.5) { at(w[k].w, s, o); if (a === 'W' ? o.e >= -STOP : o.e <= STOP) break; } w[k].stop = s; } else w[k].stop = near(w[k].w, q[0], q[1]); } return w; }
  // 사선 라바콘: a → b, 마디 간격 gap
  function row(a, b, gap) { var l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / gap)), o = []; for (var i = 0; i <= n; i++) o.push([mix(a[0], b[0], i / n), mix(a[1], b[1], i / n)]); return o; }
  // 사선을 5m 이상 길게 놓을 때 정지선 부근에 평행하게 놓는 세 개(소유자 2026-12-26) — 막은 차로 위, 정지선 바로 앞. 그 뒤에 붙는 두 개는 슬쩍 넘어가려는 차를 막는 중간 라바콘(소유자 「중간에 라바콘 한두개」)과 소유자가 짚은 두 자리 — 경찰관 왼쪽 차선 위(사선 끝과 정지선 앞 3개 사이) · 방향 화살표 시작점 옆 차선 위
  function three(a, b) { return [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]; }
  var ALLRED = { N: 'red', W: 'red', S: 'red', E: 'red' };
  function cyc(list) { var T = 0; list.forEach(function (q) { T += q[0]; }); return function (t) { t = ((t % T) + T) % T; for (var i = 0; i < list.length; i++) { if (t < list[i][0]) return Object.assign({}, ALLRED, list[i][1]); t -= list[i][0]; } return ALLRED; }; }
  var EXIT_E = function (c) { return c.e > 20 && c.fe > 0.6; };
  // 나갈 자리가 있을 때만 들여보낸다(막은 뒤)
  function roomE(lane) { return function (X) { var n = 0; X.cars.forEach(function (c) { if (c.fe > 0.2 && c.e > -27 && c.e < 34 && Math.abs(c.z - lane) < 2.2) n++; }); return n < 2; }; }

  var A_OLD = cyc([[13, { W: 'greenLeft' }], [3, { W: 'yellow' }], [9, { N: 'green', S: 'green' }], [3, { N: 'yellow', S: 'yellow' }]]);
  var A_NEW = cyc([[7, { W: 'greenLeft' }], [3, { W: 'yellowLeft' }], [5, { W: 'redLeft' }], [2, { W: 'yellow' }], [13, { N: 'green', S: 'green' }], [3, { N: 'yellow', S: 'yellow' }]]);
  var DEFS = {
    // 이수교차로 쪽: 바깥 직진차로 하나를 사선으로 막는다
    west: { stage: 'sm', ways: smWays, T: 60, tc: 12, warm: 34,
      feed: [[['W3', 2.4], ['W4b', 2.4], ['Wl1', 9], ['Wr', 12], ['N2', 5], ['N3', 5], ['S1', 5], ['S2', 5], ['E0', 9]], [['W3', 4], ['W3b', 5], ['Wl0', 8], ['Wl1', 8], ['Wr', 8], ['N2', 4], ['N3', 4], ['N4', 5], ['S0', 5], ['S1', 4], ['S2', 4], ['E0', 9]]],
      sig: function (t, ph) { return ph ? A_NEW(t) : A_OLD(t); },
      cap: function (c, ph) { return EXIT_E(c) ? (ph ? 9 : c.e > 46 ? 0.35 : 1.8) : 0; }, jam: /^W[34]/, clock1: 4, waitMax: 14, wait: function (X) { return X.cars.some(function (c) { return (c.k === 'W4b' && c.e > -76 && c.e < -24) || (c.k[0] === 'W' && !X.ways[c.k].turn && c.v < 1.5 && Math.abs(c.e) < 20); }); },
      hold: function (c, ph, W, X) { return ph === 1 && !W.turn && W.arm === 'W' && c.k !== 'W4b' ? !roomE(c.k === 'W4' ? sLane(4) : sLane(3))(X) : false; },
      swap: function (c) { return c.k !== 'W4b' ? null : c.e < -113 ? 'W3b' : c.e < -70 ? 'Wr' : null; },
      cones: function () { return row([-72, 15.95], [-39.2, 13.35], 4).concat([[-34.4, 13.35]], three([-29.7, 13.75], [-29.7, 15.95]), [[-61, 15.95], [-50.5, 15.95], [-40, 15.95]]); },   // 우회전 차로(16.5 바깥)는 열어 둔다
      zone: [[-73, 16.4], [-39, 13.4], [-28.6, 13.4], [-28.6, 16.4]], cop: [[14.9, -35.4], [14.9, -20]] },
    // 신호: 직진이 먼저 끝나고 좌회전만 남는다
    signal: { base: 'west', T: 33, tc: -1, warm: 33 },
    // 정지선 5m 이상 앞, 사선 — 원칙을 가까이서
    rule: { base: 'west', T: 60, tc: 2.5, warm: 30 },
    // 위에서 본 모양 — 사선(빗변) · 정지선 앞 3개(짧은 변) · 우회전 차로 쪽(긴 변) 가운데 두 개
    shape: { base: 'west', T: 60, tc: 2.5, warm: 30 },
    end: { base: 'west', T: 600, tc: -1, warm: 40 },
    // 반포대교 쪽: 좌회전 2개 차로를 양쪽에서 살짝 좁힌다
    north: { stage: 'sm', ways: smWays, T: 60, tc: 12, warm: 30,
      feed: [[['Nl0', 2.4], ['Nl1', 2.4], ['N2', 5], ['N3', 5], ['N4', 6], ['S1', 6], ['S2', 6], ['E0', 9]], [['Nl0', 4.6], ['Nl1', 4.6], ['N2', 5], ['N3', 5], ['N4', 6], ['S0', 6], ['S1', 5], ['S2', 5], ['E0', 9]]],
      sig: (function () { var a = cyc([[15, { N: 'greenLeft' }], [3, { N: 'yellow' }], [9, { S: 'green' }], [2, { S: 'yellow' }]]); return function (t) { return a(t); }; })(),
      cap: function (c, ph) { if (EXIT_E(c)) return ph ? 9 : c.e > 44 ? 0.35 : 1.8; if (ph && c.k.slice(0, 2) === 'Nl' && c.z > -100 && c.z < -24) return 3.4; return 0; },
      hold: function (c, ph, W, X) { return ph === 1 && W.turn === 'l' ? inBox(X, -12, -26, 26, 19) > 3 : false; },
      gap: { Nl0: 2.0, Nl1: 2.0 }, jam: /^Nl/, clock1: 0,
      cones: function () { var l = row([-2.5, -96], [-3.45, -86], 5).concat(row([-3.45, -81], [-3.45, -33], 6)), r = row([-9.9, -96], [-9.2, -86], 5).concat(row([-9.2, -81], [-9.2, -33], 6)), o = []; for (var i = 0; i < l.length; i++) o.push(l[i], r[i]); return o; },
      cop: [[-40, -1.7], [-40, -8]] },
    // 백화점 앞(v0.10.218 · 소유자 2026-12-31): 서초역 쪽(남) 바깥 직진차로를 막고 삼호가든 쪽(동) 우회전부터 보낸다. ph 1 = 직진 2개 차로만 · ph 2 = 가로 라바콘 둘을 걷어 3개 차로
    store: { stage: 'sm', T: 84, tc: 10, t2: 21, warm: 60, ways: function () {
        var w = {}, k; for (k = 0; k < 3; k++) w['S' + k] = { arm: 'S', w: way([[sLane(k), RUN], [sLane(k), -RUN]]) };
        w.Q4 = { arm: 'S', pr: 1, w: way([[sLane(3), RUN], [sLane(3), -30], ['m', sLane(4), -58], [sLane(4), -128], ['m', sLane(5), -146], [sLane(5), -160], ['q', sLane(5), -172, 34, -172]]) };
        w.Q5 = { arm: 'S', pr: 1, w: way([[sLane(3), RUN], [sLane(3), -34], ['m', sLane(5), -72], [sLane(5), -160], ['q', sLane(5), -172, 34, -172]]) };
        w.Qx = { arm: 'S', pr: 1, w: way([[sLane(3), RUN], [sLane(3), -30], ['m', sLane(4), -58], [sLane(4), -RUN]]) };                          // 막을 때 이미 들어와 있던 줄: 앞 사거리로 곧게 빠진다(그림)
        w.S3 = { arm: 'S', w: way([[sLane(3), RUN], [sLane(3), -RUN]]) };                                                                      // 맨 바깥 차로: 정지선에서 막혀 기다린다
        w.Rd = { arm: 'E', turn: 'r', v: 7.5, pr: 2, w: way([[RUN, -18.15], [52, -18.15], ['q', 17, -18.15, 14.85, -54], [14.85, -98], ['m', sLane(5), -134], [sLane(5), -160], ['q', sLane(5), -172, 34, -172]]) };   // 막은 뒤 백화점으로 가는 차: 우회전해 와서 오른쪽으로만 붙는다 → 직진 차와 엇갈리지 않는다
        w.R = { arm: 'E', turn: 'r', v: 6, w: way([[RUN, -18.15], [52, -18.15], ['q', 17, -18.15, 14.85, -54], ['m', sLane(3), -76], ['m', sLane(2), -96], [sLane(2), -RUN]]) };
        w.Rn = { arm: 'E', turn: 'r', v: 7.5, pr: 2, w: way([[RUN, -18.15], [52, -18.15], ['q', 17, -18.15, 14.85, -54], [14.85, -RUN]]) };
        for (k = 2; k < 5; k++) w['N' + k] = { arm: 'N', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, RUN]]) };
        w.E0 = { arm: 'E', w: way([[RUN, -11.55], [-RUN, -11.55]]) }; return stops(w); },
      feed: [[['S0', 5], ['S1', 5], ['Q4', 3.2], ['Q5', 3.2], ['R', 2.6], ['N2', 6], ['N3', 6]], [['S0', 4], ['S1', 4], ['S2', 5], ['S3', 6], ['Rn', 4], ['Rd', 8.3], ['N2', 6], ['N3', 6]], [['S0', 4], ['S1', 4], ['S2', 4.4], ['S3', 6], ['Rn', 4], ['Rd', 8.3], ['N2', 6], ['N3', 6]]],
      sig: (function () { var a = cyc([[17, { S: 'green', N: 'green' }], [3, { S: 'yellow', N: 'yellow' }], [6, { E: 'green' }], [2, { E: 'yellow' }]]); return function (t) { return a(t); }; })(),
      cap: function (c, ph) { if (c.k[0] === 'Q' && c.e > 13 && c.z < -40) return ph ? (c.z < -150 && c.k !== 'Qx' ? 5.5 : 9) : c.z < -120 ? 0.35 : 0.8; return 0; },
      // 셋째 차로: 가로 라바콘 앞에 세 대까지만 들어와 서고, 나머지는 정지선에서 기다린다(교차로 안에 서지 않게). 맨 바깥 차로는 늘 정지선
      hold: function (c, ph, W, X) { if (!ph) return false; if (c.k === 'S3' || ((c.k === 'Rn' || c.k === 'Rd') && X.layT === undefined)) return true; if (ph !== 1 || c.k !== 'S2') return false; if (!X.done) return true; var n = 0; X.cars.forEach(function (o) { if (Math.abs(o.e - sLane(2)) < 1.6 && o.z < 27 && o.z > -66 && o.fs < 0) n++; }); return n >= 3; },
      swap: function (c) { return c.k === 'R' && c.z > -52 ? 'Rn' : (c.k === 'Q4' || c.k === 'Q5') && c.z > 31 ? 'S3' : c.k === 'Q4' && c.z > -124 ? 'Qx' : null; },
      clear: function (X) { return !X.cars.some(function (c) { return ((c.k === 'Qx' || c.k === 'Q5' || c.k === 'S2') && c.z < 28 && c.z > -120 && c.e < 13.8) || (c.k === 'R' && c.z < -50 && c.z > -108) || ((c.k === 'Qx' || c.k === 'Q5' || c.k === 'Q4') && c.z < 28 && c.z > -122 && c.e < 20); }); },   // 막을 자리에 남은 차가 다 빠진 뒤에 놓는다
      gate: [7, 8],
      zip: [{ a: /^R/, b: /^Q[45x]/, z: [-37, -32], end: -62, e: 11.8 }, { a: /^Q4/, b: /^Q5/, z: [-125, -122], end: -150, e: 14 }],   // 우회전해 나온 차와 백화점 줄이 만나는 자리 · 백화점 줄 둘이 한 줄이 되는 자리
      cones: function () { return row([13.0, -31], [10.1, -57.4], 5.31).concat([[9.95, -60.6], [8.45, -62.2], [6.98, -63]], row([9.9, -65.4], [9.9, -113.5], 6.87)); },
      zone: [[16.4, -116], [10.2, -116], [10.2, -60], [13.4, -33], [16.4, -50]], cop: [[-60, 11.6], [-60, 20]] },
    // 고속터미널사거리: 차가 폭증하면 고가 밑 좌회전 2개 차로를 막는다
    terminal: { stage: 'gt', T: 54, tc: 12, warm: 34, ways: function () {
        var w = {}, k; for (k = 0; k < 2; k++) { w['Nl' + k] = { arm: 'N', turn: 'l', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, -18], ['q', -4.65 - LW * k, sLane(k), 24, sLane(k)], [RUN, sLane(k)]]) }; w['Nm' + k] = { arm: 'N', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, -150 + k * 14], ['m', -4.65 - LW * 2, -112 + k * 14], [-4.65 - LW * 2, RUN]]) }; }
        for (k = 2; k < 5; k++) w['N' + k] = { arm: 'N', w: way([[-4.65 - LW * k, -RUN], [-4.65 - LW * k, RUN]]) };
        for (k = 1; k < 3; k++) { w['W' + k] = { arm: 'W', w: way([[-RUN, sLane(k)], [RUN, sLane(k)]]) }; w['E' + k] = { arm: 'E', w: way([[RUN, -sLane(k)], [-RUN, -sLane(k)]]) }; }
        for (k = 2; k < 4; k++) w['S' + k] = { arm: 'S', w: way([[4.65 + LW * k, RUN], [4.65 + LW * k, -RUN]]) }; return stops(w); },
      feed: [[['Nl0', 2.4], ['Nl1', 2.4], ['N2', 2.6], ['N3', 2.6], ['N4', 3], ['W1', 5], ['W2', 5], ['E1', 5], ['E2', 5], ['S2', 6]], [['N2', 3.4], ['N3', 3], ['N4', 3.4], ['W1', 3], ['W2', 3], ['E1', 3.2], ['E2', 3.2], ['S2', 6]]],
      sig: (function () { var a = cyc([[14, { N: 'greenLeft' }], [3, { N: 'yellow' }], [12, { W: 'green', E: 'green' }], [3, { W: 'yellow', E: 'yellow' }]]); return function (t) { return a(t); }; })(),
      cap: function (c, ph) { return c.k[0] === 'N' && ((c.fe > 0.6 && c.e > 24) || (c.fs > 0.6 && c.z > 16)) ? (ph ? 9 : c.e > 46 || c.z > 40 ? 0.35 : 1.6) : 0; }, jam: /^N/, clock1: 13, wait: function (X) { return inBox(X, -20, -14, 20, 14) > 1 || X.cars.some(function (c) { return c.k.slice(0, 2) === 'Nl' && c.z < -14; }); },   // 막을 차로에 남은 차부터 빼고 정지선 부근 세 개를 놓는다
      hold: function (c, ph, W, X) { if (ph !== 1 || W.arm !== 'N' || W.turn === 'l') return false; if (X.wait) return true; var n = 0, x = c.k === 'N3' ? -14.55 : c.k === 'N4' ? -17.85 : -11.25; X.cars.forEach(function (o) { if (Math.abs(o.e - x) < 1.6 && o.z > -27 && o.z < 32) n++; }); return n >= 3; },
      swap: function (c) { return c.k === 'Nl0' && c.z < -152 ? 'Nm0' : c.k === 'Nl1' && c.z < -138 ? 'Nm1' : null; },
      cones: function () { return row([-3.3, -92], [-9.5, -70], 4).concat(row([-9.6, -65.5], [-9.6, -34], 5.2), three([-3.9, -29.7], [-8.9, -29.7]), [[-9.5, -31.8], [-6.3, -64], [-6.3, -52]]); },
      zone: [[-3.2, -92], [-9.5, -70], [-9.5, -28.6], [-3.2, -28.6]], cop: [[-40, -6.3], [-40, -16]] }
  };
  ['signal', 'rule', 'shape', 'end'].forEach(function (k) { DEFS[k] = Object.assign({}, DEFS.west, DEFS[k]); });

  // 라바콘·막은 자리 칠
  var conePool = [], zoneMat = null;
  function cone(k) {
    if (conePool[k]) return conePool[k];
    var m = conePool[k] = G.iscene.coneMesh(0, 0, false), a = m.geometry.attributes.color; m.castShadow = true;
    for (var i = 0; i < a.count; i++) if (a.getX(i) > 0.8 && a.getZ(i) < 0.2) a.setXYZ(i, 1, 0.16, 0.03);   // 낮 장면이라 주황을 또렷하게(밝은 화면에서 노랗게 바래지 않도록)
    return m;
  }
  function reset(X) {
    X.cars.forEach(drop); X.cars = []; X.ft = {}; X.ph = X.def.tc < 0 ? 1 : 0; X.t = 0; X.clock = 0; X.wait = false; X.layT = undefined; X.zipS = []; X.gateOn = X.done = false; serial = 0;
    X.cone.forEach(function (c) { c.on = X.def.tc < 0; c.a = c.on ? 1 : 0; });
    // 길에 차를 미리 깔고 잠깐 돌려 자리를 잡는다
    X.def.feed[Math.min(X.ph, X.def.feed.length - 1)].forEach(function (f) { var w = X.ways[f[0]].w, gap = 7 + f[1] * 3.4; for (var s1 = 8 + (f[1] * 5) % 9; s1 < w.len - 12; s1 += gap) { at(w, s1, O); var ok = !X.def.jam || X.def.jam.test(f[0]) || Math.abs(O.e) > 30 || Math.abs(O.s) > 30; for (var j = 0; j < X.cars.length && ok; j++) if (close(X.cars[j], O, 7.5)) ok = false; if (ok) addCar(X, f[0], s1, 2); } });
    for (var q = 0; q < X.def.warm; q += 0.1) step(X, 0.1);
    X.clock = X.def.tc < 0 ? 0 : X.clock;
  }
  self.cones = function () { return now ? now.cone : []; };
  self.cars = function () { return now ? now.cars : []; };
  self.enter = function (id) {
    self.leave(); var def = DEFS[id]; if (!def) return null;
    var st = build(def.stage); for (var k in stages) stages[k].g.visible = stages[k] === st;
    var X = now = { id: id, def: def, st: st, ways: def.ways(), cars: [], ft: {}, cone: def.cones().map(function (p) { return { p: p, on: false, a: 0 }; }) };
    if (def.gap) for (var g in def.gap) X.ways[g].gapT = def.gap[g];
    X.cone.forEach(function (c, i) { c.m = cone(i); c.m.scale.setScalar(1.9); c.m.visible = false; c.m.position.set(c.p[0], 0, c.p[1]); root.add(c.m); });
    if (def.zone) { var z = new Paint(); z.poly(def.zone, 0.07, 0x3fcf6a); if (!zoneMat) zoneMat = new T3.MeshBasicMaterial({ color: 0x3fcf6a, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); X.zone = z.mesh(zoneMat); X.zone.visible = false; root.add(X.zone); }
    root.visible = true; reset(X); sync(X, 0); return X;
  };
  self.leave = function () { if (!now) return; now.cars.forEach(drop); now.cone.forEach(function (c) { root.remove(c.m); }); if (now.zone) { root.remove(now.zone); now.zone.geometry.dispose(); } now = null; };
  function headTex(s) { return TG.tex.signalHead(s === 'yellowLeft' ? 'yellowLeft' : s); }
  function sync(X, dt) {
    var i, c, cx = G.camera.position.x - ox, cy = G.camera.position.y, cz = G.camera.position.z - oz; for (i = 0; i < X.cars.length; i++) { c = X.cars[i]; var d2 = (c.e - cx) * (c.e - cx) + (c.z - cz) * (c.z - cz) + cy * cy, gm = d2 < 2600 ? c.m.userData.near : c.m.userData.far; if (c.m.geometry !== gm) c.m.geometry = gm; c.m.castShadow = d2 < 19600; c.m.position.set(c.e, 0, c.z); c.m.rotation.y = Math.atan2(c.fe, c.fs); }
    for (i = 0; i < X.cone.length; i++) { c = X.cone[i]; c.a += ((c.on ? 1 : 0) - c.a) * Math.min(1, dt * 7); c.m.visible = c.on; c.m.position.y = (1 - c.a) * 1.6; }
    var all = X.cone.every(function (q, i) { return q.on || (X.ph === 2 && X.def.gate.indexOf(i) >= 0); }); if (X.zone) X.zone.visible = all;
    for (var a in X.st.heads) { var s = X.sg ? X.sg[a] : 'red'; X.st.heads[a].forEach(function (m) { if (m.userData.s !== s) { m.userData.s = s; m.material.map = headTex(s); } }); }
  }
  // 한 번에 조금씩. 돌아오는 값: { ph, t, looped }
  self.tick = function (dt) {
    var X = now; if (!X) return null; var looped = false; dt *= 1.35; X.t += dt;   // 조금 빠르게 본다(그림)
    if (X.t > X.def.T) { reset(X); looped = true; }
    if (X.def.tc >= 0 && X.t > X.def.tc) {
      if (!X.ph) { X.ph = 1; X.ft = {}; if (X.def.clock1 !== undefined) X.clock = X.def.clock1; X.wait = !!X.def.wait; X.waitT = 0; if (X.ways.Q4) X.ways.Q4.pr = X.ways.Q5.pr = 3; if (X.def.swap) X.cars.forEach(function (c) { var k = X.def.swap(c); if (k) { var s = near(X.ways[k].w, c.e, c.z); c.k = k; c.w = X.ways[k].w; at(c.w, s, O); c.s = s + (c.e - O.e) * O.fe + (c.z - O.s) * O.fs; c.zd = null; } }); }
      if (X.layT === undefined && (!X.def.clear || X.def.clear(X))) X.layT = X.def.clear ? X.t : X.def.tc;
      if (X.def.t2 && X.ph === 1 && X.layT !== undefined && X.t > X.layT + X.def.t2) { X.ph = 2; X.t2 = X.t; X.ft = {}; }   // 덜 몰리면 셋째 차로를 연다
      X.cone.forEach(function (c, i) { if (X.ph === 2 && X.def.gate.indexOf(i) >= 0) { if (X.t > X.t2 + 0.6 * (1 + X.def.gate.indexOf(i))) c.on = false; return; } if (c.on || X.layT === undefined || X.t < X.layT + 0.4 + i * 0.3) return; for (var j = 0; j < X.cars.length; j++) { var o = X.cars[j], ex = c.p[0] - o.e, ez = c.p[1] - o.z; if (Math.abs(ex * o.fe + ez * o.fs) < o.len / 2 + 1 && Math.abs(-ex * o.fs + ez * o.fe) < 1.12) return; } c.on = true; });
    }
    X.gateOn = !!(X.def.gate && X.ph && X.def.gate.some(function (i) { return X.cone[i].on; })); X.done = X.cone.every(function (c, i) { return c.on || (X.ph === 2 && X.def.gate.indexOf(i) >= 0); });
    var n = Math.max(1, Math.ceil(dt / 0.05)); for (var q = 0; q < n; q++) step(X, dt / n);
    sync(X, dt); return { ph: X.ph, t: X.t, looped: looped, done: X.done, lay: X.layT !== undefined, sg: X.sg };
  };
  self.cop = function () { return now && now.def.cop; };
  self.info = function () { return now && { t: +now.t.toFixed(1), ph: now.ph, cars: now.cars.length, box: self.boxCount(), cones: now.cone.filter(function (c) { return c.on; }).length + '/' + now.cone.length, sg: now.sg && (now.sg.N + ' ' + now.sg.W + ' ' + now.sg.S + ' ' + now.sg.E) }; };
  self.count = function () { return now ? now.cars.length : 0; };
  self.boxCount = function () { return now ? inBox(now, -20, -20, 20, 20) : 0; };
};
