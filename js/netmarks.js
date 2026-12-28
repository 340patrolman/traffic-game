// 실제 도로망(net.js)의 노면 표시 · 신호기 — 서울시 교통안전시설물(T-GIS 공개 자료)의 차선·정지선·횡단보도·노면 화살표를 그대로 얹는다.
// 자료: data/maps/seocho-net-marks.json (tools/net-bake.py 가 데이터 압축지도 data/tgis-lane 에서 뽑음 · 같은 서초역 원점 미터).
//  · 차선·중앙선·가장자리·정지선·진로변경제한·주정차금지선·횡단보도·안전지대·화살표 = 자료의 자리 그대로
//  · 신호기 기둥 = 자료에 개별 위치가 없어 「접근로 건너편(교차로 반대쪽) 오른쪽 가장자리」에 세우는 설계 배치다(자리는 설계값 · 어느 교차로에 신호가 있는가는 자료)
//  · 화살표가 있는 차로의 AI 차는 그 화살표가 허용하는 방향으로만 간다(L.laneDirs)
//  · AI 차는 칠해진 차선과 차선 사이로 달린다(L.laneC) — 차선 자료가 없는 곳만 중심선 + 차로 폭 3.5m(설계값)
//  · 노면 글자 = 자료의 글·자리·방향 그대로(글꼴·크기는 설계값) · 안전지대 = 테두리 + 빗금
//  · 다리·고가 위의 표시는 상판 높이로 올린다(길과 나란한 표시만 — 아랫길 표시는 그대로)
(function () {
  'use strict';
  var M = TGN.Marks = { ok: false, stats: {} };
  var H, DATA, LINES = {}, ARROWS = [], TEXTS = [], CROSS = [], STOPS = [], mh = {}, MC = 12, ELEV = false;
  var COL = {
    l: [0xe9e9e4, 0.13, 3.0, 6.0], m: [0xe2b81e, 0.14, 0, 0], e: [0xe9e9e4, 0.14, 0, 0], n: [0xe9e9e4, 0.14, 0, 0], b: [0x3b6fd8, 0.2, 0, 0],
    p: [0xe2b81e, 0.14, 2.0, 2.0], q: [0xe2b81e, 0.14, 0, 0], g: [0xe9e9e4, 0.14, 1.2, 1.2], u: [0xe9e9e4, 0.14, 0.6, 0.6], x: [0xe9e9e4, 0.18, 0, 0], v: [0xe2b81e, 0.14, 0, 0], w: [0xe9e9e4, 0.14, 0, 0],
    A: [0xe9e9e4, 0.13, 3.0, 6.0], E: [0xe9e9e4, 0.14, 0, 0]   // 근사 차선·가장자리(실제 선이 없는 곳)
  };
  var COVER_KEYS = ['l', 'm', 'e', 'n', 'b', 'A', 'E'];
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
      if (k === 't') { TEXTS = DATA.t.map(function (a) { return { x: a[0], z: a[1], ang: a[2], s: a[3] }; }); return; }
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
    // (v0.10.197) 차로가 지나가는 교통섬은 섬으로 세우지 않는다 — 순찰차와 차들이 보도블록을 타고 넘던 자리. 차로 가운데가 6m 넘게 면 안을 지나면 노면으로 깐다
    function driven(a) {
      var hit = 0, bb = [1e9, -1e9, 1e9, -1e9]; a.rings[0].forEach(function (p) { bb[0] = Math.min(bb[0], p.x); bb[1] = Math.max(bb[1], p.x); bb[2] = Math.min(bb[2], p.z); bb[3] = Math.max(bb[3], p.z); });
      return H.LINKS.some(function (L) { if (L.elev) return false; for (var k = 0; k < L.lanes; k++) { hit = 0; for (var s0 = 0; s0 <= L.len; s0 += 1.5) { var q = L.at(s0), o = TGN.laneOff(L, k, s0), x = q.x - q.tz * o, z = q.z + q.tx * o; if (x < bb[0] || x > bb[1] || z < bb[2] || z > bb[3] || !inArea(a, x, z)) continue; if (++hit > 4) return true; } } return false; });
    }
    AREAS.I.forEach(function (a) {
      if (driven(a)) { fillArea(road, a, 0.028, ASPH); n.isleRoad = (n.isleRoad || 0) + 1; return; }
      fillArea(isle, a, 0.17, ISLE); n.island++;
      var r = a.rings[0];
      for (var i = 0; i < r.length; i++) wall(isle, r[i], r[(i + 1) % r.length], 0.02, 0.17, CURB);
    });
    AREAS.H.forEach(function (a) { fillArea(road, a, 0.05, BUMP); n.bump++; });
    [H.toMesh(road, false, true, 'road'), H.toMesh(walk, false, true, 'walk'), H.toMesh(isle, false, true, 'walk')].forEach(function (m) { scene.add(m); });
    M.stats.area = n;
  };

  // ---- AI 차로를 칠해진 차선 사이에 맞춘다 — 길을 가로로 잘라 나란한 차선 자리를 읽고, 차로 수만큼 이어진 칸을 고른다
  var SEG = {}, SC = 20;
  function indexSegs() {
    SEG = {};
    ['l', 'm', 'e', 'n', 'b', 'u', 'A', 'E'].forEach(function (k) {
      (LINES[k] || []).forEach(function (pts) {
        for (var i = 0; i < pts.length - 1; i++) {
          var A = pts[i], B = pts[i + 1], dl = Math.hypot(B.x - A.x, B.z - A.z); if (dl < 0.3) continue;
          var n = Math.ceil(dl / 10);
          for (var j = 0; j < n; j++) {
            var a = { x: A.x + (B.x - A.x) * j / n, z: A.z + (B.z - A.z) * j / n }, b = { x: A.x + (B.x - A.x) * (j + 1) / n, z: A.z + (B.z - A.z) * (j + 1) / n };
            var key = Math.floor((a.x + b.x) / 2 / SC) + ',' + Math.floor((a.z + b.z) / 2 / SC);
            (SEG[key] = SEG[key] || []).push({ a: a, b: b, tx: (B.x - A.x) / dl, tz: (B.z - A.z) / dl, y: k === 'm', apx: k === 'A' || k === 'E' });
          }
        }
      });
    });
  }
  function crossSection(p, apx) {
    var out = [], cx = Math.floor(p.x / SC), cz = Math.floor(p.z / SC);
    for (var ox = -2; ox <= 2; ox++) for (var oz = -2; oz <= 2; oz++) {
      var l = SEG[(cx + ox) + ',' + (cz + oz)]; if (!l) continue;
      for (var i = 0; i < l.length; i++) {
        var g = l[i]; if ((g.apx && !apx) || Math.abs(g.tx * p.tx + g.tz * p.tz) < 0.9) continue;
        var a = (g.a.x - p.x) * p.tx + (g.a.z - p.z) * p.tz, b = (g.b.x - p.x) * p.tx + (g.b.z - p.z) * p.tz;
        if (a * b > 0 || a === b) continue;
        var f = a / (a - b), qx = g.a.x + (g.b.x - g.a.x) * f, qz = g.a.z + (g.b.z - g.a.z) * f;
        var o = (qx - p.x) * (-p.tz) + (qz - p.z) * p.tx;
        if (Math.abs(o) <= 24) out.push({ o: o, y: g.y });
      }
    }
    out.sort(function (m, n) { return m.o - n.o; });
    var m = [];
    out.forEach(function (e) { var last = m[m.length - 1]; if (last && e.o - last.o < 0.5) { last.y = last.y || e.y; } else m.push({ o: e.o, y: e.y }); });
    return m;
  }
  function med(a) { a = a.slice().sort(function (p, q) { return p - q; }); return a[Math.floor(a.length / 2)]; }
  function driftOf(len, near, mc) {
    return function (s) {
      var f = s / len, a = near[0], b = near[near.length - 1];
      if (f <= a.f) return a.c - mc;
      if (f >= b.f) return b.c - mc;
      for (var i = 1; i < near.length; i++) if (f <= near[i].f) { var p = near[i - 1], q = near[i]; return p.c + (q.c - p.c) * (f - p.f) / (q.f - p.f) - mc; }
      return 0;
    };
  }
  M.alignLanes = function () {
    indexSegs();
    var n = 0;
    H.LINKS.forEach(function (L) {
      L.laneC = null; L.drift = null;
      if (L.alley || L.len < 25) return;
      var k = L.lanes, got = [], FR = [0.1, 0.18, 0.26, 0.34, 0.42, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9];
      // 실제 선만으로 먼저, 모자라면 근사 선까지
      for (var pass = 0; pass < 2 && got.length < 3; pass++) { got = []; FR.forEach(function (f) {
        var cs = crossSection(L.at(L.len * f), pass === 1), best = null;
        for (var i = 0; i + k < cs.length; i++) {
          var ok = true;
          for (var j = 0; j < k && ok; j++) {
            var w = cs[i + j + 1].o - cs[i + j].o;
            if (w < 2.3 || w > 4.8 || (j > 0 && cs[i + j].y)) ok = false;
          }
          if (!ok || (cs[i + k].y && !cs[i].y)) continue;          // 중앙선이 오른쪽에 있으면 맞은편 차로다
          var c = (cs[i].o + cs[i + k].o) / 2;
          if (Math.abs(c) <= 7 && (!best || Math.abs(c) < Math.abs(best.c))) { best = { c: c, lanes: [] }; for (var q = 0; q < k; q++) best.lanes.push((cs[i + q].o + cs[i + q + 1].o) / 2); }
        }
        if (best) { best.f = f; got.push(best); }
      }); }
      if (got.length < 3) return;
      var mc = med(got.map(function (g) { return g.c; })), near = got.filter(function (g) { return Math.abs(g.c - mc) < 1.8; });
      if (near.length < 3) return;
      var lc = [];
      for (var q = 0; q < k; q++) lc.push(med(near.map(function (g) { return g.lanes[q] - (g.c - mc); })));
      L.laneC = lc; n++;
      L.drift = driftOf(L.len, near, mc);   // 차선이 중심선에서 조금씩 비껴가는 만큼 따라간다
      if (L.elev) { L.deckLo = Math.min(L.deckLo, lc[0] - 3); L.deckHi = Math.max(L.deckHi, lc[k - 1] + 3); }
    });
    M.stats.aligned = n;
  };

  // ---- AI 차로를 실제 도로 폭 안으로 — 원자료의 차로 수가 실제보다 많거나 중심선이 비껴 있는 이면도로에서 차가 보도를 달리지 않게
  M.fitLanes = function () {
    var n = 0;
    H.LINKS.forEach(function (L) {
      if (L.laneC || L.elev) return;          // 차선에 맞춘 길은 그대로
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
    ELEV = LINKS.some(function (L) { return L.elev; });
    M.alignLanes();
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
          var lo = L.laneC ? L.laneC[0] - 2.2 : -L.half - 0.6, hi = L.laneC ? L.laneC[L.lanes - 1] + 2.2 : L.half + 0.6;
          if (lat < lo || lat > hi || Math.abs(al) > L.step) return;
          var s = e.i * L.step; if (s < L.len - 60) return;
          var sc = Math.abs(lat); if (sc < bs) { bs = sc; best = { L: L, lat: lat }; }
        });
      }
      if (!best) return;
      var L2 = best.L, lane = clamp(Math.floor((best.lat + L2.half) / H.LANE_W), 0, L2.lanes - 1);
      if (L2.laneC) { var bd2 = 1e9; L2.laneC.forEach(function (c, i) { var d = Math.abs(c - best.lat); if (d < bd2) { bd2 = d; lane = i; } }); }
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
  // 이 점의 표시가 다리 위의 것인가 — 방향(dx, dz)이 상판과 나란할 때만 올린다
  var LDIR = null;
  function liftY(x, z, dx, dz) {
    if (!ELEV) return 0;
    var cx = Math.floor(x / H.CELL), cz = Math.floor(z / H.CELL), best = 0, bd = 1e9;
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = H.hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var i = 0; i < list.length; i++) {
        var e = list[i], L = e.L; if (!L.elev) continue;
        var p = e.p; if (Math.abs(p.tx * dx + p.tz * dz) < 0.82) continue;
        var ex = x - p.x, ez = z - p.z, al = ex * p.tx + ez * p.tz, lat = ex * (-p.tz) + ez * p.tx;
        if (Math.abs(al) > L.step * 0.75 + 0.5 || lat < L.deckLo - 0.5 || lat > L.deckHi + 0.5) continue;
        if (Math.abs(lat) < bd) { bd = Math.abs(lat); best = L.yAt(e.i * L.step + al); }
      }
    }
    return best;
  }
  function strip(g, A, B, w, y, col) {
    var dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); if (l < 0.02) return;
    var nx = -dz / l * w / 2, nz = dx / l * w / 2, ux = LDIR ? LDIR.x : dx / l, uz = LDIR ? LDIR.z : dz / l;
    if (!ELEV) { addQuad(g, [A.x + nx, A.z + nz], [B.x + nx, B.z + nz], [B.x - nx, B.z - nz], [A.x - nx, A.z - nz], y, col); return; }
    var n = Math.max(1, Math.ceil(l / 4)), px = A.x, pz = A.z, ph = y + liftY(A.x, A.z, ux, uz);
    for (var i = 1; i <= n; i++) {
      var qx = A.x + dx * i / n, qz = A.z + dz * i / n, qh = y + liftY(qx, qz, ux, uz);
      if (Math.abs(qh - ph) > 0.6) { px = qx; pz = qz; ph = qh; continue; }   // 상판 옆으로 벗어난 자리 — 비스듬한 선을 긋지 않는다
      var v0 = H.vtx(g, px + nx, ph, pz + nz, col), v1 = H.vtx(g, qx + nx, qh, qz + nz, col), v2 = H.vtx(g, qx - nx, qh, qz - nz, col), v3 = H.vtx(g, px - nx, ph, pz - nz, col);
      H.tri(g, v0, v1, v2); H.tri(g, v0, v2, v3); px = qx; pz = qz; ph = qh;
    }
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
    var h = y + liftY(tip[0], tip[1], tx, tz);
    var v0 = H.vtx(g, tip[0], h, tip[1], col), v1 = H.vtx(g, b1[0], h, b1[1], col), v2 = H.vtx(g, b2[0], h, b2[1], col); H.tri(g, v0, v1, v2);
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
  // 안전지대 — 테두리 + 45° 빗금
  function hatch(g, poly, col) {
    var pts = poly.slice(); if (pts.length > 1 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z) < 0.05) pts.pop();
    if (pts.length < 3) return false;
    var ux = 1, uz = 0, bl = 0, i;
    for (i = 0; i < pts.length; i++) { var A = pts[i], B = pts[(i + 1) % pts.length], l = Math.hypot(B.x - A.x, B.z - A.z); if (l > bl) { bl = l; ux = (B.x - A.x) / l; uz = (B.z - A.z) / l; } }
    var c45 = Math.SQRT1_2, dx = (ux - uz) * c45, dz = (ux + uz) * c45, nx = -dz, nz = dx, lo = 1e9, hi = -1e9;
    pts.forEach(function (p) { var v = p.x * nx + p.z * nz; lo = Math.min(lo, v); hi = Math.max(hi, v); });
    LDIR = { x: ux, z: uz };
    for (var c = lo + 0.8; c < hi; c += 1.6) {
      var hits = [];
      for (i = 0; i < pts.length; i++) {
        var P0 = pts[i], P1 = pts[(i + 1) % pts.length], a = P0.x * nx + P0.z * nz - c, b = P1.x * nx + P1.z * nz - c;
        if ((a > 0) === (b > 0)) continue;
        var f = a / (a - b), x = P0.x + (P1.x - P0.x) * f, z = P0.z + (P1.z - P0.z) * f;
        hits.push({ x: x, z: z, d: x * dx + z * dz });
      }
      hits.sort(function (m, n) { return m.d - n.d; });
      for (i = 0; i + 1 < hits.length; i += 2) strip(g, hits[i], hits[i + 1], 0.42, 0.052, col);
    }
    for (i = 0; i < pts.length; i++) strip(g, pts[i], pts[(i + 1) % pts.length], 0.2, 0.054, col);
    LDIR = null;
    return true;
  }
  // 노면 글자 — 글마다 한 칸인 그림 한 장에 모아 길 위에 눕힌다(글자 머리가 진행 방향)
  function roadTexts(scene) {
    if (!TEXTS.length || typeof document === 'undefined') return 0;
    var uniq = [], at = {};
    TEXTS.forEach(function (t) { if (at[t.s] === undefined && uniq.length < 256) { at[t.s] = uniq.length; uniq.push(t.s); } });
    var COLS = 4, CW = 256, CH = 64, rows = Math.ceil(uniq.length / COLS), h = 64; while (h < rows * CH) h *= 2;
    var cv = document.createElement('canvas'); cv.width = COLS * CW; cv.height = h;
    var c = cv.getContext('2d'); c.fillStyle = '#eeeeea'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 56px "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';
    uniq.forEach(function (s, i) { c.fillText(s, (i % COLS) * CW + CW / 2, Math.floor(i / COLS) * CH + CH / 2 + 2, CW - 8); });
    var pos = [], uv = [], idx = [], n = 0, m = 0;
    TEXTS.forEach(function (t) {
      var k = at[t.s]; if (k === undefined) return;
      var rad = t.ang * Math.PI / 180, tx = Math.cos(rad), tz = -Math.sin(rad), rx = -tz, rz = tx;
      var len = t.s.length <= 2 ? 3.4 : 2.7, w = Math.min(2.8, 0.8 * t.s.length + 0.4);
      var used = Math.min(1, c.measureText(t.s).width / (CW - 8)), uw = (CW - 8) * used + 4;          // 글이 차지한 폭만 잘라 쓴다
      var u0 = ((k % COLS) * CW + (CW - uw) / 2) / cv.width, u1 = ((k % COLS) * CW + (CW + uw) / 2) / cv.width;
      var v1 = 1 - (Math.floor(k / COLS) * CH) / h, v0 = 1 - (Math.floor(k / COLS) * CH + CH) / h;
      var px = t.x, pz = t.z;
      for (var i = 0; i < ARROWS.length; i++) {   // 원자료에서 화살표와 같은 자리에 찍힌 글은 화살표 앞쪽으로 밀어 읽히게 한다
        var A = ARROWS[i], dx = px - A.x, dz = pz - A.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        var ar = A.ang * Math.PI / 180; if (Math.cos(ar) * tx - Math.sin(ar) * tz < 0.8) continue;
        var al = dx * tx + dz * tz, lat = dx * rx + dz * rz;
        if (Math.abs(lat) < 1.5 && al > -(len / 2 + 2.0) && al < len / 2 + 2.3) { px += tx * (len / 2 + 2.8 - al); pz += tz * (len / 2 + 2.8 - al); break; }
      }
      var y = 0.063 + liftY(px, pz, tx, tz);
      [[1, -1, u0, v1], [1, 1, u1, v1], [-1, 1, u1, v0], [-1, -1, u0, v0]].forEach(function (q) {
        pos.push(px + tx * q[0] * len / 2 + rx * q[1] * w / 2, y, pz + tz * q[0] * len / 2 + rz * q[1] * w / 2); uv.push(q[2], q[3]);
      });
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; m++;
    });
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    var tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8; tex.encoding = THREE.sRGBEncoding;
    var SK = TG.Skin && TG.Skin.on ? TG.Skin : null, tm = SK ? SK.text(tex) : null; if (tm) { tm.side = THREE.DoubleSide; geo.computeVertexNormals(); }
    var mesh = new THREE.Mesh(geo, tm || new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xd8d8d4 }));
    scene.add(mesh);
    return m;
  }
  M.draw = function (scene) {
    var g = H.GB(), n = { lines: 0, zebra: 0, zone: 0, arrows: 0, text: 0 };
    Object.keys(LINES).forEach(function (k) {
      if (k === 'c' || k === 's' || k === 'z' || k === 'w') return;
      var spec = COL[k]; if (!spec) return;
      var col = H.hex(spec[0]);
      LINES[k].forEach(function (pts) { polyline(g, pts, spec[1], 0.055, col, spec[2], spec[3]); n.lines++; });
    });
    (LINES.s || []).forEach(function (pts) { polyline(g, pts, 0.45, 0.056, H.hex(0xe9e9e4), 0, 0); n.lines++; });
    (LINES.c || []).forEach(function (poly) { if (zebra(g, poly, 0.058, H.hex(0xeeeeea))) n.zebra++; });
    (LINES.z || []).forEach(function (poly) { if (hatch(g, poly, H.hex(0xe2b81e))) n.zone++; });   // 노란 안전지대
    (LINES.w || []).forEach(function (poly) { if (hatch(g, poly, H.hex(0xe9e9e4))) n.zone++; });   // 흰 안전지대
    ARROWS.forEach(function (A) {
      var rad = A.ang * Math.PI / 180, tx = Math.cos(rad), tz = -Math.sin(rad);
      arrowPaths(A.kind).forEach(function (p) { arrowShape(g, A.x, A.z, tx, tz, p, 0.057, H.hex(0xeeeeea)); }); n.arrows++;
    });
    scene.add(H.toMesh(g, false, false, 'mark'));
    n.text = roadTexts(scene);
    M.stats.drawn = n;
  };

  // ---- 신호기: 접근로 건너편 오른쪽 가장자리의 기둥 + 도로 위로 뻗은 팔 + 등(신호 상태 색)
  var LAMP = { r: H0(0xff2a1a), y: H0(0xffc21a), g: H0(0x22e070), off: H0(0x23262a) };
  function H0(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  var lampGeo, lampItems = [], SEG = 16;
  function obox(g, cx, cy, cz, tx, tz, ha, hy, hd, col) {   // 오른쪽·앞·위 반치수의 기울어진 상자(앞 = 접근 방향)
    var rx = -tz, rz = tx;
    function P(a, d, yy) { return [cx + tx * a + rx * d, yy, cz + tz * a + rz * d]; }
    var c = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(function (s) { var p = P(s[0] * ha, s[1] * hd, cy + s[2] * hy); return H.vtx(g, p[0], p[1], p[2], col); });
    [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]].forEach(function (f) { H.tri(g, c[f[0]], c[f[1]], c[f[2]]); H.tri(g, c[f[0]], c[f[2]], c[f[3]]); });
  }
  M.signals = function (scene) {
    var st = H.CLUSTERS, nodeC = {}, g = H.GB(), lg = H.GB(), n = 0, DARK = H.hex(0x30343a), HEAD = H.hex(0x0b0c0e);
    st.forEach(function (C) { C.nodes.forEach(function (nd) { nodeC[nd.id] = C; }); });
    H.LINKS.forEach(function (L) {
      if (!L.endInter || L.internal || L.alley) return;
      var C = nodeC[L.t], sig = H.NODES[L.t].sig || (C && C.sig); if (!sig || !C) return;
      var E = L.end, t = { x: E.tx, z: E.tz }, r = { x: -E.tz, z: E.tx }, D = 0;
      for (D = 2; D < 90; D += 1) if (!H.inPoly(C.poly, E.x + t.x * D, E.z + t.z * D)) break;
      var bx = E.x + t.x * (D + 1.8) + r.x * (L.half + 1.4), bz = E.z + t.z * (D + 1.8) + r.z * (L.half + 1.4);
      // (v0.10.197) 기둥은 차도 밖에만 — 오른쪽 바깥과 앞뒤로 가장 가까운 빈 보도 자리를 찾는다(소유자 2026-12-26 「교통신호등 기둥이 도로 한가운데 위치하는것은 잘못」)
      var off0 = function (x, z) { return [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].some(function (o) { return (M.hasArea && M.onRoad(x + o[0], z + o[1])) || TGN.roadAt(x + o[0], z + o[1], 0); }); }, bestP = null;
      var ox0 = bx, oz0 = bz;   // 오른쪽 바깥을 먼저, 없으면 둘레 어디든(왼쪽·섬 포함) 가까운 순
      for (var la = -40; la <= 60; la += 0.5) for (var dl = -45; dl <= 45; dl += 1.5) { var co = (la < 0 ? 6 - la * 1.3 : la) + Math.abs(dl) * 1.3; if (bestP && co >= bestP.c) continue; var px0 = bx + r.x * la + t.x * dl, pz0 = bz + r.z * la + t.z * dl; if (!off0(px0, pz0)) bestP = { c: co, x: px0, z: pz0, la: la, dl: dl }; }
      if (bestP) { bx = bestP.x; bz = bestP.z; } else M.stats.sigSkip = (M.stats.sigSkip || 0) + 1;
      (M.poles = M.poles || []).push([bx, bz, 0.1, !bestP]);
      obox(g, bx, 3.1, bz, t.x, t.z, 0.1, 3.1, 0.1, DARK);                        // 기둥 6.2m
      var arm = Math.min(L.half * 1.7, 9), n2 = L.half > 5 ? 2 : 1, hOff = n2 === 1 ? [0.55] : [0.32, 0.78], pl = bestP ? bestP.dl : 0;   // 등 자리는 차로 위 그대로, 팔만 기둥에서 거기까지 뻗는다
      var ends = hOff.map(function (q) { return [ox0 - r.x * arm * q + t.x * pl, oz0 - r.z * arm * q + t.z * pl]; }), fa = ends.concat([[bx, bz]]).sort(function (a, b) { return ((b[0] - bx) * (b[0] - bx) + (b[1] - bz) * (b[1] - bz)) - ((a[0] - bx) * (a[0] - bx) + (a[1] - bz) * (a[1] - bz)); })[0], al = Math.hypot(fa[0] - bx, fa[1] - bz) + 0.4, ax = (fa[0] - bx) / (al - 0.4), az = (fa[1] - bz) / (al - 0.4); if (al > 16) { ends = ends.map(function (e) { return [bx + (e[0] - bx) * 15.6 / (al - 0.4), bz + (e[1] - bz) * 15.6 / (al - 0.4)]; }); al = 16; M.stats.armCut = (M.stats.armCut || 0) + 1; }   // 팔은 16m 까지
      M.stats.armMax = Math.max(M.stats.armMax || 0, +al.toFixed(1));
      obox(g, bx + ax * al / 2, 5.85, bz + az * al / 2, ax, az, al / 2, 0.07, 0.07, DARK);   // 팔(차로 위로)
      var item = { L: L, base: [], st: '' };
      for (var h = 0; h < n2; h++) {
        var hx = ends[h][0], hz = ends[h][1];
        // 가로형 삼색등(v0.10.210 · 시행규칙 별표 3: 1065×355mm · 렌즈 300mm)의 1.2배 — 운전자 왼쪽부터 적·황·녹. 전에는 세로 네모등이었다
        obox(g, hx, 5.40, hz, t.x, t.z, 0.09, 0.213, 0.64, HEAD); obox(g, hx, 5.70, hz, t.x, t.z, 0.03, 0.12, 0.03, DARK);
        var f = { x: -t.x, z: -t.z }, base = lg.n;
        for (var k = 0; k < 3; k++) {
          var ox = (k - 1) * 0.426, a, vt = function (gg, an, rad, d, col) { var u = ox + Math.cos(an) * rad; return H.vtx(gg, hx + r.x * u + f.x * d, 5.40 + Math.sin(an) * rad, hz + r.z * u + f.z * d, col); };
          for (a = 0; a < SEG; a++) vt(lg, a / SEG * 6.2832, 0.18, 0.105, LAMP.off);
          for (a = 1; a < SEG - 1; a++) H.tri(lg, base + k * SEG, base + k * SEG + a, base + k * SEG + a + 1);
          for (a = 0; a < 8; a++) {   // 챙
            var a0 = -0.42 + a / 8 * 3.98, a1 = -0.42 + (a + 1) / 8 * 3.98, q = [vt(g, a0, 0.2, 0.09, HEAD), vt(g, a0, 0.2, 0.22 + 0.15 * Math.max(0, Math.sin(a0)), HEAD), vt(g, a1, 0.2, 0.22 + 0.15 * Math.max(0, Math.sin(a1)), HEAD), vt(g, a1, 0.2, 0.09, HEAD)];
            H.tri(g, q[0], q[1], q[2]); H.tri(g, q[0], q[2], q[3]); H.tri(g, q[2], q[1], q[0]); H.tri(g, q[3], q[2], q[0]);
          }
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
          for (var v = 0; v < SEG; v++) col.setXYZ(b + k * SEG + v, c[0], c[1], c[2]);
        }
      });
    });
    if (dirty) col.needsUpdate = true;
  };
})();
