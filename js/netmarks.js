// 실제 도로망(net.js)의 노면 표시 · 신호기 — 서울시 교통안전시설물(T-GIS 공개 자료)의 차선·정지선·횡단보도·노면 화살표를 그대로 얹는다.
// 자료: data/maps/seocho-net-marks.json (tools/net-bake.py 가 데이터 압축지도 data/tgis-lane 에서 뽑음 · 같은 서초역 원점 미터).
//  · 차선·중앙선·가장자리·정지선·진로변경제한·주정차금지선·횡단보도·안전지대·화살표 = 자료의 자리 그대로
//  · 신호기 기둥 = 자료에 개별 위치가 없어 「접근로 건너편(교차로 반대쪽) 오른쪽 가장자리」에 세우는 설계 배치다(자리는 설계값 · 어느 교차로에 신호가 있는가는 자료)
//  · 화살표가 있는 차로의 AI 차는 그 화살표가 허용하는 방향으로만 간다(L.laneDirs)
(function () {
  'use strict';
  var M = TGN.Marks = { ok: false, stats: {} };
  var H, DATA, LINES = {}, ARROWS = [], CROSS = [], STOPS = [], mh = {}, MC = 12;
  var COL = {
    l: [0xe9e9e4, 0.13, 3.0, 6.0], m: [0xe2b81e, 0.14, 0, 0], e: [0xe9e9e4, 0.14, 0, 0], n: [0xe9e9e4, 0.14, 0, 0], b: [0x3b6fd8, 0.2, 0, 0],
    p: [0xe2b81e, 0.14, 2.0, 2.0], q: [0xe2b81e, 0.14, 0, 0], g: [0xe9e9e4, 0.14, 1.2, 1.2], u: [0xe9e9e4, 0.14, 0.6, 0.6], x: [0xe9e9e4, 0.18, 0, 0], v: [0xe2b81e, 0.14, 0, 0], w: [0xe9e9e4, 0.14, 0, 0]
  };
  var COVER_KEYS = ['l', 'm', 'e', 'n', 'b'];
  function dec(a) {
    var x = a[0], z = a[1], pts = [{ x: x / 10, z: z / 10 }];
    for (var i = 2; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; pts.push({ x: x / 10, z: z / 10 }); }
    return pts;
  }
  function cellKey(x, z) { return Math.floor(x / MC) + ',' + Math.floor(z / MC); }

  M.load = function (d, h) {
    H = h; DATA = d.marks;
    Object.keys(DATA).forEach(function (k) {
      if (k === 'R' || k === 'I' || k === 'H') { AREAS[k] = DATA[k].map(mkArea).filter(Boolean); return; }
      if (k === 'a') { ARROWS = DATA.a.map(function (a) { return { x: a[0], z: a[1], ang: a[2], kind: a[3] }; }); return; }
      LINES[k] = DATA[k].map(dec);
    });
    CROSS = LINES.c || []; STOPS = LINES.s || [];
    indexRoad();
    // 덮임 판정용 점(2m 간격) — 차선·중앙선·가장자리
    COVER_KEYS.forEach(function (k) {
      (LINES[k] || []).forEach(function (pts) {
        for (var i = 0; i < pts.length - 1; i++) {
          var A = pts[i], B = pts[i + 1], dl = Math.hypot(B.x - A.x, B.z - A.z), n = Math.max(1, Math.ceil(dl / 2));
          for (var j = 0; j <= n; j++) { var px = A.x + (B.x - A.x) * j / n, pz = A.z + (B.z - A.z) * j / n; (mh[cellKey(px, pz)] = mh[cellKey(px, pz)] || []).push(px, pz); }
        }
      });
    });
    M.ok = true;
  };
  // ---- 도로 면 — 데이터 압축지도가 그리는 실제 도로 모양(우회전 진입로·넓어지는 차로·교통섬이 그대로 들어 있다)
  var AREAS = { R: [], I: [], H: [] }, rh = {}, RC = 24;
  function mkArea(rings) {
    var rs = rings.map(function (a) {
      var p = dec(a);
      if (p.length > 1 && Math.hypot(p[0].x - p[p.length - 1].x, p[0].z - p[p.length - 1].z) < 0.15) p.pop();
      return p;
    }).filter(function (p) { return p.length >= 3; });
    if (!rs.length) return null;
    var bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 };
    rs[0].forEach(function (q) { bb.x0 = Math.min(bb.x0, q.x); bb.x1 = Math.max(bb.x1, q.x); bb.z0 = Math.min(bb.z0, q.z); bb.z1 = Math.max(bb.z1, q.z); });
    return { rings: rs, bb: bb };
  }
  function inArea(a, x, z) {
    if (x < a.bb.x0 || x > a.bb.x1 || z < a.bb.z0 || z > a.bb.z1 || !H.inPoly(a.rings[0], x, z)) return false;
    for (var i = 1; i < a.rings.length; i++) if (H.inPoly(a.rings[i], x, z)) return false;
    return true;
  }
  function indexRoad() {
    rh = {};
    AREAS.R.forEach(function (a) {
      for (var i = Math.floor(a.bb.x0 / RC); i <= Math.floor(a.bb.x1 / RC); i++)
        for (var j = Math.floor(a.bb.z0 / RC); j <= Math.floor(a.bb.z1 / RC); j++) (rh[i + ',' + j] = rh[i + ',' + j] || []).push(a);
    });
    M.hasArea = AREAS.R.length > 0;
  }
  M.onRoad = function (x, z) {
    var l = rh[Math.floor(x / RC) + ',' + Math.floor(z / RC)]; if (!l) return false;
    for (var i = 0; i < l.length; i++) if (inArea(l[i], x, z)) return true;
    return false;
  };
  function fillArea(g, a, y, col) {
    var v2 = a.rings.map(function (r) { return r.map(function (p) { return new THREE.Vector2(p.x, p.z); }); });
    var holes = v2.slice(1), all = v2[0].slice();
    holes.forEach(function (h) { all = all.concat(h); });
    var tr = THREE.ShapeUtils.triangulateShape(v2[0], holes), base = g.n;
    all.forEach(function (p) { H.vtx(g, p.x, y, p.y, col); });
    tr.forEach(function (t) { H.tri(g, base + t[0], base + t[1], base + t[2]); });
  }
  function wall(g, A, B, y0, y1, col) {
    var a = H.vtx(g, A.x, y0, A.z, col), b = H.vtx(g, B.x, y0, B.z, col), c = H.vtx(g, B.x, y1, B.z, col), d = H.vtx(g, A.x, y1, A.z, col);
    H.tri(g, a, b, c); H.tri(g, a, c, d);
  }
  M.surfaces = function (scene) {
    var road = H.GB(), walk = H.GB(), isle = H.GB(), n = { road: 0, island: 0, bump: 0, curb: 0 };
    var ASPH = H.hex(0x4a4d52), WALK = H.hex(0xb9b6ad), CURB = H.hex(0x9a978f), ISLE = H.hex(0xcfccc0), BUMP = H.hex(0xc98a2c);
    AREAS.R.forEach(function (a) {
      fillArea(road, a, 0.025, ASPH); n.road++;
      // 보도·연석 — 면의 가장자리 가운데 바깥에 다른 도로 면이 없는 곳만(면끼리 맞닿은 안쪽 금에는 안 세운다)
      a.rings.forEach(function (ring) {
        for (var i = 0; i < ring.length; i++) {
          var A = ring[i], B = ring[(i + 1) % ring.length], len = Math.hypot(B.x - A.x, B.z - A.z); if (len < 0.2) continue;
          var tx = (B.x - A.x) / len, tz = (B.z - A.z) / len, parts = Math.max(1, Math.ceil(len / 3.5));
          for (var j = 0; j < parts; j++) {
            var P0 = { x: A.x + tx * len * j / parts, z: A.z + tz * len * j / parts }, P1 = { x: A.x + tx * len * (j + 1) / parts, z: A.z + tz * len * (j + 1) / parts };
            var mx = (P0.x + P1.x) / 2, mz = (P0.z + P1.z) / 2, ox = -tz, oz = tx;
            if (inArea(a, mx + ox * 0.12, mz + oz * 0.12)) { ox = -ox; oz = -oz; }
            if (M.onRoad(mx + ox * 0.45, mz + oz * 0.45)) continue;
            wall(walk, P0, P1, 0.02, 0.14, CURB); n.curb++;
            var w = [2.2, 1.3, 0.6].filter(function (d) {
              return !M.onRoad(P0.x + ox * d, P0.z + oz * d) && !M.onRoad(mx + ox * d, mz + oz * d) && !M.onRoad(P1.x + ox * d, P1.z + oz * d);
            })[0];
            if (w) addQuad(walk, [P0.x, P0.z], [P1.x, P1.z], [P1.x + ox * w, P1.z + oz * w], [P0.x + ox * w, P0.z + oz * w], 0.14, WALK);
          }
        }
      });
    });
    AREAS.I.forEach(function (a) {
      fillArea(isle, a, 0.17, ISLE); n.island++;
      var r = a.rings[0];
      for (var i = 0; i < r.length; i++) wall(isle, r[i], r[(i + 1) % r.length], 0.02, 0.17, CURB);
    });
    AREAS.H.forEach(function (a) { fillArea(road, a, 0.05, BUMP); n.bump++; });
    [H.toMesh(road, false, true), H.toMesh(walk, false, true), H.toMesh(isle, false, true)].forEach(function (m) { scene.add(m); });
    M.stats.area = n;
  };

  // ---- AI 차로를 실제 도로 폭 안으로 — 원자료의 차로 수가 실제보다 많거나 중심선이 비껴 있는 이면도로에서 차가 보도를 달리지 않게
  M.fitLanes = function () {
    var n = 0;
    function med(a) { a.sort(function (p, q) { return p - q; }); return a[Math.floor(a.length / 2)]; }
    H.LINKS.forEach(function (L) {
      var los = [], his = [];
      [0.15, 0.3, 0.45, 0.6, 0.75, 0.85].forEach(function (f) {
        var a = L.at(L.len * f), best = null, start = null;
        for (var o = -18; o <= 18.5; o += 0.5) {
          var on = o <= 18 && M.onRoad(a.x - a.tz * o, a.z + a.tx * o);
          if (on && start === null) start = o;
          if (!on && start !== null) {
            var end = o - 0.5, d = start > 0 ? start : end < 0 ? -end : 0;
            if (d <= 8 && (!best || d < best.d)) best = { lo: start, hi: end, d: d };
            start = null;
          }
        }
        if (best) { los.push(best.lo); his.push(best.hi); }
      });
      if (los.length < 4) return;
      var lo = med(los), hi = med(his), k = L.lanes - 1, w = H.LANE_W, edge = 1.0;
      if (lo <= -k / 2 * w - edge + 0.3 && hi >= k / 2 * w + edge - 0.3) return;   // 이미 길 안
      if (k > 0 && hi - lo < k * w + 2 * edge) w = Math.max(2.5, (hi - lo - 2 * edge) / k);
      var mn = lo + edge + k / 2 * w, mx = hi - edge - k / 2 * w, sh = mn <= mx ? clamp(0, mn, mx) : (lo + hi) / 2;
      L.laneW = w; L.shift = clamp(sh, -6, 6); n++;
    });
    M.stats.fitted = n;
  };

  function nearMark(x, z, r) {
    var cx = Math.floor(x / MC), cz = Math.floor(z / MC);
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var l = mh[(cx + ox) + ',' + (cz + oz)]; if (!l) continue;
      for (var i = 0; i < l.length; i += 2) if (Math.hypot(l[i] - x, l[i + 1] - z) <= r) return true;
    }
    return false;
  }

  // ---- 링크별 준비: 덮임 · 정지선 자리 · 횡단보도 · 차로별 화살표
  M.prepare = function () {
    var LINKS = H.LINKS, st = M.stats = { covered: 0, stop: 0, cross: 0, arrows: 0, arrowLinks: 0 };
    LINKS.forEach(function (L) {
      var hit = 0;
      [0.25, 0.5, 0.75].forEach(function (f) { var a = L.at(L.len * f); if (nearMark(a.x, a.z, L.half + 2.0)) hit++; });
      L.covered = hit >= 2; if (L.covered) st.covered++;
      L.stopS = null; L.hasCross = false; L.laneDirs = null;
      if (!L.endInter || L.internal || L.alley) return;
      var E = L.end;
      STOPS.forEach(function (pts) {
        var mid = pts[Math.floor(pts.length / 2)], first = pts[0], last = pts[pts.length - 1];
        if (Math.hypot(mid.x - E.x, mid.z - E.z) > 48) return;
        var dx = last.x - first.x, dz = last.z - first.z, dl = Math.hypot(dx, dz) || 1;
        if (Math.abs((dx * E.tx + dz * E.tz) / dl) > 0.55) return;          // 정지선은 길과 가로로
        var bi = -1, bd = 1e9;
        for (var i = 0; i <= L.N; i++) { var p = L.pts[i], d = Math.hypot(mid.x - p.x, mid.z - p.z); if (d < bd) { bd = d; bi = i; } }
        var p0 = L.pts[bi], lat = (mid.x - p0.x) * (-p0.tz) + (mid.z - p0.z) * p0.tx, s = bi * L.step + (mid.x - p0.x) * p0.tx + (mid.z - p0.z) * p0.tz;   // 끝 너머(교차로 건너편) 정지선은 s 가 len 을 넘어 걸러진다
        if (Math.abs(lat) > L.half + 1.5 || s < L.len - 42 || s > L.len + 3) return;
        if (L.stopS === null || s > L.stopS) L.stopS = Math.min(s, L.len - 1.5);
      });
      if (L.stopS !== null) st.stop++;
      CROSS.forEach(function (poly) {
        var cx = 0, cz = 0; poly.forEach(function (p) { cx += p.x; cz += p.z; }); cx /= poly.length; cz /= poly.length;
        if (Math.hypot(cx - E.x, cz - E.z) < 16) { L.hasCross = true; }
      });
      if (L.hasCross) st.cross++;
    });
    // 화살표 → 그 길의 차로별 허용 방향
    ARROWS.forEach(function (A) {
      var rad = A.ang * Math.PI / 180, dx = Math.cos(rad), dz = -Math.sin(rad), best = null, bs = 1e9;
      var cx = Math.floor(A.x / H.CELL), cz = Math.floor(A.z / H.CELL);
      for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
        var list = H.hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
        list.forEach(function (e) {
          var p = e.p, L = e.L;
          if (L.alley) return;
          if (p.tx * dx + p.tz * dz < 0.7) return;
          var lat = (A.x - p.x) * (-p.tz) + (A.z - p.z) * p.tx, al = (A.x - p.x) * p.tx + (A.z - p.z) * p.tz;
          if (Math.abs(lat) > L.half + 0.6 || Math.abs(al) > L.step) return;
          var s = e.i * L.step; if (s < L.len - 60) return;
          var sc = Math.abs(lat); if (sc < bs) { bs = sc; best = { L: L, lat: lat }; }
        });
      }
      if (!best) return;
      var L2 = best.L, lane = clamp(Math.floor((best.lat + L2.half) / H.LANE_W), 0, L2.lanes - 1);
      if (!L2.laneDirs) L2.laneDirs = [];
      var cur = L2.laneDirs[lane] || '';
      A.kind.split('').forEach(function (c) { if (cur.indexOf(c) < 0) cur += c; });
      L2.laneDirs[lane] = cur; st.arrows++;
    });
    LINKS.forEach(function (L) { if (L.laneDirs) st.arrowLinks++; });
  };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- 그리기
  function addQuad(g, a, b, c, d, y, col) { var v0 = H.vtx(g, a[0], y, a[1], col), v1 = H.vtx(g, b[0], y, b[1], col), v2 = H.vtx(g, c[0], y, c[1], col), v3 = H.vtx(g, d[0], y, d[1], col); H.tri(g, v0, v1, v2); H.tri(g, v0, v2, v3); }
  function strip(g, A, B, w, y, col) {
    var dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.02) return;
    var nx = -dz / l * w / 2, nz = dx / l * w / 2;
    addQuad(g, [A.x + nx, A.z + nz], [B.x + nx, B.z + nz], [B.x - nx, B.z - nz], [A.x - nx, A.z - nz], y, col);
  }
  function polyline(g, pts, w, y, col, on, off) {
    if (!off) { for (var i = 0; i < pts.length - 1; i++) strip(g, pts[i], pts[i + 1], w, y, col); return; }
    var per = on + off, d0 = 0;
    for (var j = 0; j < pts.length - 1; j++) {
      var A = pts[j], B = pts[j + 1], dl = Math.hypot(B.x - A.x, B.z - A.z); if (dl < 0.01) continue;
      var t = 0;
      while (t < dl) {
        var ph = (d0 + t) % per, rem;
        if (ph < on) { rem = Math.min(on - ph, dl - t); strip(g, { x: A.x + (B.x - A.x) * t / dl, z: A.z + (B.z - A.z) * t / dl }, { x: A.x + (B.x - A.x) * (t + rem) / dl, z: A.z + (B.z - A.z) * (t + rem) / dl }, w, y, col); }
        else rem = Math.min(per - ph, dl - t);
        t += Math.max(rem, 0.01);
      }
      d0 += dl;
    }
  }
  // 로컬(a 앞 · d 오른쪽) 좌표 폴리라인 화살표
  function arrowShape(g, ax, az, tx, tz, path, y, col) {
    var rx = -tz, rz = tx;
    function P(a, d) { return [ax + tx * a + rx * d, az + tz * a + rz * d]; }
    for (var i = 0; i < path.length - 1; i++) {
      var A = path[i], B = path[i + 1], pa = P(A[0], A[1]), pb = P(B[0], B[1]);
      strip(g, { x: pa[0], z: pa[1] }, { x: pb[0], z: pb[1] }, 0.28, y, col);
    }
    var E = path[path.length - 1], Q = path[path.length - 2], da = E[0] - Q[0], dd = E[1] - Q[1], dl = Math.hypot(da, dd) || 1; da /= dl; dd /= dl;
    var tip = P(E[0] + da * 0.9, E[1] + dd * 0.9), b1 = P(E[0] - dd * 0.55, E[1] + da * 0.55), b2 = P(E[0] + dd * 0.55, E[1] - da * 0.55);
    var v0 = H.vtx(g, tip[0], y, tip[1], col), v1 = H.vtx(g, b1[0], y, b1[1], col), v2 = H.vtx(g, b2[0], y, b2[1], col); H.tri(g, v0, v1, v2);
  }
  function arrowPaths(kind) {
    var out = [], S = kind.indexOf('S') >= 0, L = kind.indexOf('L') >= 0, R = kind.indexOf('R') >= 0, U = kind.indexOf('U') >= 0;
    if (S) out.push([[-2.0, 0], [1.4, 0]]);
    if (L && !U) out.push(S ? [[-0.2, 0], [0.5, -0.9], [1.3, -1.1]] : [[-2.0, 0], [0.2, 0], [1.2, -1.0]]);
    if (R) out.push(S ? [[-0.2, 0], [0.5, 0.9], [1.3, 1.1]] : [[-2.0, 0], [0.2, 0], [1.2, 1.0]]);
    if (U) out.push([[-2.0, 0.5], [0.6, 0.5], [1.0, 0], [0.6, -0.6], [-0.4, -0.7]]);
    if (!out.length) out.push([[-2.0, 0], [1.4, 0]]);
    return out;
  }
  function zebra(g, poly, y, col) {
    var pts = poly.slice(); if (pts.length > 1 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05) pts.pop();
    if (pts.length < 3) return false;
    var ux = 0, uz = 0, bl = 0;
    for (var i = 0; i < pts.length; i++) { var A = pts[i], B = pts[(i + 1) % pts.length], l = Math.hypot(B.x - A.x, B.z - A.z); if (l > bl) { bl = l; ux = (B.x - A.x) / l; uz = (B.z - A.z) / l; } }
    var vx = -uz, vz = ux, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, cx = 0, cz = 0;
    pts.forEach(function (p) { var u = p.x * ux + p.z * uz, v = p.x * vx + p.z * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); });
    if (u1 - u0 < 3 || v1 - v0 < 1.2 || v1 - v0 > 9 || u1 - u0 > 45) return false;
    for (var uu = u0 + 0.5; uu < u1 - 0.25; uu += 0.95) {
      var a1 = [ux * (uu - 0.24) + vx * v0, uz * (uu - 0.24) + vz * v0], a2 = [ux * (uu + 0.24) + vx * v0, uz * (uu + 0.24) + vz * v0],
        a3 = [ux * (uu + 0.24) + vx * v1, uz * (uu + 0.24) + vz * v1], a4 = [ux * (uu - 0.24) + vx * v1, uz * (uu - 0.24) + vz * v1];
      addQuad(g, a1, a2, a3, a4, y, col);
    }
    return true;
  }
  M.draw = function (scene) {
    var g = H.GB(), zg = H.GB(), n = { lines: 0, zebra: 0, zone: 0, arrows: 0 };
    Object.keys(LINES).forEach(function (k) {
      if (k === 'c' || k === 's' || k === 'z') return;
      var spec = COL[k]; if (!spec) return;
      var col = H.hex(spec[0]);
      LINES[k].forEach(function (pts) { polyline(g, pts, spec[1], 0.055, col, spec[2], spec[3]); n.lines++; });
    });
    (LINES.s || []).forEach(function (pts) { polyline(g, pts, 0.45, 0.056, H.hex(0xe9e9e4), 0, 0); n.lines++; });
    (LINES.c || []).forEach(function (poly) { if (zebra(g, poly, 0.058, H.hex(0xeeeeea))) n.zebra++; });
    (LINES.z || []).forEach(function (poly) {   // 노란 안전지대 — 바닥을 노랗게 칠한 면
      var pts = poly.slice(); if (pts.length > 1 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05) pts.pop();
      if (pts.length < 3) return;
      var tr = THREE.ShapeUtils.triangulateShape(pts.map(function (p) { return new THREE.Vector2(p.x, p.z); }), []), base = zg.n;
      pts.forEach(function (p) { H.vtx(zg, p.x, 0.045, p.z, H.hex(0xc9a21c)); });
      tr.forEach(function (t) { H.tri(zg, base + t[0], base + t[1], base + t[2]); }); n.zone++;
    });
    ARROWS.forEach(function (A) {
      var rad = A.ang * Math.PI / 180, tx = Math.cos(rad), tz = -Math.sin(rad);
      arrowPaths(A.kind).forEach(function (p) { arrowShape(g, A.x, A.z, tx, tz, p, 0.057, H.hex(0xeeeeea)); }); n.arrows++;
    });
    scene.add(H.toMesh(g, false, false)); scene.add(H.toMesh(zg, false, false));
    M.stats.drawn = n;
  };

  // ---- 신호기: 접근로 건너편 오른쪽 가장자리의 기둥 + 도로 위로 뻗은 팔 + 등(신호 상태 색)
  var LAMP = { r: H0(0xff2a1a), y: H0(0xffc21a), g: H0(0x22e070), off: H0(0x23262a) };
  function H0(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  var lampGeo, lampItems = [];
  function obox(g, cx, cy, cz, tx, tz, ha, hy, hd, col) {   // 오른쪽·앞·위 반치수의 기울어진 상자(앞 = 접근 방향)
    var rx = -tz, rz = tx;
    function P(a, d, yy) { return [cx + tx * a + rx * d, yy, cz + tz * a + rz * d]; }
    var c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(function (s) { var p = P(s[0] * ha, s[1] * hd, cy + s[2] * hy); return H.vtx(g, p[0], p[1], p[2], col); });
    [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]].forEach(function (f) { H.tri(g, c[f[0]], c[f[1]], c[f[2]]); H.tri(g, c[f[0]], c[f[2]], c[f[3]]); });
  }
  M.signals = function (scene) {
    var st = H.CLUSTERS, nodeC = {}, g = H.GB(), lg = H.GB(), n = 0, DARK = H.hex(0x30343a), HEAD = H.hex(0x1d2024);
    st.forEach(function (C) { C.nodes.forEach(function (nd) { nodeC[nd.id] = C; }); });
    H.LINKS.forEach(function (L) {
      if (!L.endInter || L.internal || L.alley) return;
      var C = nodeC[L.t], sig = H.NODES[L.t].sig || (C && C.sig); if (!sig || !C) return;
      var E = L.end, t = { x: E.tx, z: E.tz }, r = { x: -E.tz, z: E.tx }, D = 0;
      for (D = 2; D < 90; D += 1) if (!H.inPoly(C.poly, E.x + t.x * D, E.z + t.z * D)) break;
      var bx = E.x + t.x * (D + 1.8) + r.x * (L.half + 1.4), bz = E.z + t.z * (D + 1.8) + r.z * (L.half + 1.4), out = 0;
      while (M.hasArea && out < 12 && M.onRoad(bx, bz)) { bx += r.x; bz += r.z; out++; }   // 실제 길이 더 넓으면 기둥을 길 밖으로
      obox(g, bx, 3.1, bz, t.x, t.z, 0.1, 3.1, 0.1, DARK);                        // 기둥 6.2m
      var arm = Math.min(L.half * 1.7, 9) + out, n2 = L.half > 5 ? 2 : 1;
      obox(g, bx - r.x * arm / 2, 5.85, bz - r.z * arm / 2, t.x, t.z, 0.07, 0.07, arm / 2, DARK);   // 팔(도로 위쪽 · 왼쪽으로)
      var item = { L: L, base: [], st: '' };
      for (var h = 0; h < n2; h++) {
        var off = arm * (n2 === 1 ? 0.55 : (h === 0 ? 0.32 : 0.78)), hx = bx - r.x * off, hz = bz - r.z * off;
        obox(g, hx, 5.15, hz, t.x, t.z, 0.2, 0.62, 0.22, HEAD);                    // 등 상자(앞 = 접근 방향 → 뒤쪽에서 오는 운전자가 보는 면은 −t)
        var f = { x: -t.x, z: -t.z }, fx = hx + f.x * 0.23, fz = hz + f.z * 0.23, base = lg.n;
        for (var k = 0; k < 3; k++) {
          var yy = 5.15 + 0.38 - k * 0.38, sx = r.x * 0.13, sz = r.z * 0.13;
          var q = [[fx + sx, yy + 0.13, fz + sz], [fx - sx, yy + 0.13, fz - sz], [fx - sx, yy - 0.13, fz - sz], [fx + sx, yy - 0.13, fz + sz]];
          q.forEach(function (p) { H.vtx(lg, p[0], p[1], p[2], LAMP.off); });
          H.tri(lg, base + k * 4, base + k * 4 + 1, base + k * 4 + 2); H.tri(lg, base + k * 4, base + k * 4 + 2, base + k * 4 + 3);
        }
        item.base.push(base);
      }
      lampItems.push(item); n++;
    });
    scene.add(H.toMesh(g, true, true));
    var lm = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    lm.geometry.setAttribute('position', new THREE.Float32BufferAttribute(lg.p, 3)); lm.geometry.setAttribute('color', new THREE.Float32BufferAttribute(lg.c, 3)); lm.geometry.setIndex(lg.i);
    scene.add(lm); lampGeo = lm.geometry; M.stats.signals = n;
  };
  M.update = function () {
    if (!lampGeo) return;
    var col = lampGeo.getAttribute('color'), dirty = false;
    lampItems.forEach(function (it) {
      var s = H.sigState(it.L); if (s === it.st) return; it.st = s; dirty = true;
      it.base.forEach(function (b) {
        for (var k = 0; k < 3; k++) {
          var on = (k === 0 && s === 'r') || (k === 1 && s === 'y') || (k === 2 && s === 'g'), c = on ? LAMP[k === 0 ? 'r' : k === 1 ? 'y' : 'g'] : LAMP.off;
          for (var v = 0; v < 4; v++) col.setXYZ(b + k * 4 + v, c[0], c[1], c[2]);
        }
      });
    });
    if (dirty) col.needsUpdate = true;
  };
})();
