// 실제 도로망(표준노드링크) 주행 — 「데이터 압축지도(datamap) 데이터로 게임 도로를 만든다」 첫 조각(T1-b 의 수직 슬라이스).
// 격자 도로 엔진(city.js)과 별개다: 이 파일은 data/maps/seocho-net.json(tools/net-bake.py 가 구움)을 읽어
// 실제 도로 중심선 그대로 포장·차선·교차로·횡단보도·건물을 세우고, 플레이어가 몰고, AI 차가 링크를 따라 달린다.
// 모듈 시스템 없음(고전 script) · 빌드 없음 · 외부 에셋 없음. 전역 TGN.
// 설계값(자료에 없는 것): 차로 폭 3.5m · 신호 주기(90초 · 현시 임시) · 건물 층고 3.2m · 층수 없는 건물 높이(바닥 넓이로 어림).
(function () {
  'use strict';
  var TGN = window.TGN = { ready: false, log: [] };
  var LANE_W = 3.5, STEP = 3;
  var NODES = {}, LINKS = [], LBYID = {}, TURN = {}, CLUSTERS = [], BLD = [];
  var OBST = [], PC = null, AUTO = false, MK = false, scene, camera, renderer, player, cars = [], hash = {}, bhash = {};
  var sunLight, view = 'chase', simT = 0, inputs = { thr: 0, brk: 0, st: 0 }, keys = {};
  var P = { y: 0, x: 0, z: 0, h: 0, v: 0, steer: 0, x0: 0, z0: 0 };
  var hud = {}, rngState = 12345;
  function rnd() { rngState = (rngState * 1664525 + 1013904223) >>> 0; return rngState / 4294967296; }
  function log(m) { TGN.log.push(m); if (window.console) console.log('[NET] ' + m); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------------------------------------------------------------- 자료 → 링크
  function splitRaw(raw, s) {   // 꺾은선을 시작에서 s m 자리에서 둘로
    var acc = 0;
    for (var i = 1; i < raw.length; i++) {
      var seg = Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z);
      if (acc + seg >= s || i === raw.length - 1) {
        var f = clamp((s - acc) / (seg || 1), 0.02, 0.98), m = { x: raw[i - 1].x + (raw[i].x - raw[i - 1].x) * f, z: raw[i - 1].z + (raw[i].z - raw[i - 1].z) * f };
        return [raw.slice(0, i).concat([m]), [m].concat(raw.slice(i))];
      }
      acc += seg;
    }
  }
  function prep(d, AL) {
    Object.keys(d.nodes).forEach(function (id) {
      var v = d.nodes[id];
      NODES[id] = { id: id, x: v[0], z: v[1], name: v[3], sig: v.length > 5 ? v[5] : null, out: [], inn: [], deg: 0 };
    });
    function addLink(L) {
      L.half = L.half || L.lanes * LANE_W / 2; resample(L); LINKS.push(L); LBYID[L.id] = L;
      if (NODES[L.f]) { NODES[L.f].out.push(L); NODES[L.f].deg++; }
      if (NODES[L.t]) { NODES[L.t].inn.push(L); NODES[L.t].deg++; }
      return L;
    }
    var cuts = {}, ELEV = d.elev || {};
    if (AL) {
      Object.keys(AL.nodes).forEach(function (id) { if (!NODES[id]) { var v = AL.nodes[id]; NODES[id] = { id: id, x: v[0], z: v[1], name: '', sig: null, out: [], inn: [], deg: 0, minor: id.charAt(0) === 'J' }; } });
      AL.joins.forEach(function (j) { (cuts[j[0]] = cuts[j[0]] || []).push({ s: j[1], node: j[2] }); });
    }
    d.links.forEach(function (r) {
      var fl = r[10], raw = [];
      for (var i = 0; i < fl.length; i += 2) raw.push({ x: fl[i], z: fl[i + 1] });
      var base = { limit: r[4] || 50, lanes: Math.max(1, r[6]), name: r[7] || '', rtype: r[9] }, el = ELEV[r[0]] || null;
      var cs = (cuts[r[0]] || []).slice().sort(function (p, q) { return p.s - q.s; }), parts = [], rest = raw, done = 0, from = r[1];
      cs.forEach(function (c) { var two = splitRaw(rest, c.s - done); parts.push({ raw: two[0], f: from, t: c.node }); rest = two[1]; done = c.s; from = c.node; });
      parts.push({ raw: rest, f: from, t: r[2] });
      var total = lineLen(raw) || 1, run = 0;
      parts.forEach(function (q, k) {
        var pl = lineLen(q.raw), L = addLink({ id: k === parts.length - 1 ? r[0] : r[0] + '~' + k, orig: r[0], f: q.f, t: q.t, limit: base.limit, lanes: base.lanes, name: base.name, rtype: base.rtype, raw: q.raw });
        if (el) setElev(L, el, run / total, Math.min(1, (run + pl) / total));
        run += pl;
      });
    });
    if (AL) AL.links.forEach(function (r) {
      var fl = r[5], raw = [];
      for (var i = 0; i < fl.length; i += 2) raw.push({ x: fl[i], z: fl[i + 1] });
      function mk(id, f, t, pts) { return addLink({ id: id, orig: id, f: f, t: t, limit: 30, lanes: 1, half: r[3] ? 2.0 : 1.5, name: r[4] || '골목', rtype: 'alley', raw: pts, alley: true, through: !!r[6] }); }
      var A = mk(r[0], r[1], r[2], raw);
      if (!r[3]) { var B = mk(r[0] + 'r', r[2], r[1], raw.slice().reverse()); A.mate = B; B.mate = A; }
    });
    prepSignals(d.signals);
    d.turns.forEach(function (t) { var k = t[0] + '|' + t[1] + '|' + t[2]; (TURN[k] = TURN[k] || []).push(t[3]); });
    // 상·하행 짝(같은 이름 · 반대 방향 · 약 30m 안) — 같은 중심선에 겹쳐 있는 짝(중앙분리 없는 양방향 도로)은 서로 오른쪽으로 벌려 놓는다
    LINKS.forEach(function (L) {
      if (L.alley) { L.partner = L.mate || null; return; }
      var m = L.at(L.len / 2), best = 1e9, bp = null;
      LINKS.forEach(function (M) {
        if (M === L || M.alley || M.name !== L.name) return;
        if (L.start.tx * M.start.tx + L.start.tz * M.start.tz > -0.5) return;
        var mm = M.at(M.len / 2), dd = Math.hypot(mm.x - m.x, mm.z - m.z);
        if (dd < best) { best = dd; bp = M; }
      });
      L.partner = best < 30 ? bp : null;
    });
    LINKS.forEach(function (L) {
      var sh = [];
      for (var i = 0; i <= L.N; i++) {
        var p = L.pts[i], M = L.partner, v = 0;
        if (M) {
          var bd = 1e9, bl = 0;
          for (var j = 0; j <= M.N; j++) { var q = M.pts[j], dx = q.x - p.x, dz = q.z - p.z, dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; bl = -(dx * (-p.tz) + dz * p.tx); } }   // bl > 0 이면 짝이 왼쪽
          if (Math.sqrt(bd) < 30) v = Math.max(0, (L.half + M.half - bl) / 2);
        }
        sh.push(Math.min(v, L.half + 1));
      }
      for (var it = 0; it < 6; it++) for (var k = 1; k < sh.length - 1; k++) sh[k] = (sh[k - 1] + 2 * sh[k] + sh[k + 1]) / 4;
      for (var a = 0; a <= L.N; a++) { var pt = L.pts[a]; pt.x += -pt.tz * sh[a]; pt.z += pt.tx * sh[a]; }
      L.shifted = sh.some(function (x) { return x > 0.2; });
      L.start = L.at(0); L.end = L.at(L.len);
    });
    LINKS.forEach(function (L) {
      var m = L.at(L.len / 2); L.partnerSide = 0;
      if (L.partner) { var mm = L.partner.at(L.partner.len / 2), dot = (mm.x - m.x) * (-m.tz) + (mm.z - m.z) * m.tx; L.partnerSide = dot > 0 ? 1 : -1; }
    });
  }
  function lineLen(raw) { var n = 0; for (var i = 1; i < raw.length; i++) n += Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z); return n; }
  // 입체 교차 — el 은 원래 링크를 같은 간격으로 나눈 높이(m). f0..f1 은 이 조각이 원래 링크에서 차지하는 몫
  function setElev(L, el, f0, f1) {
    L.elev = true; L.deckLo = -L.half - 1.2; L.deckHi = L.half + 1.2;
    L.yAt = function (s) {
      var u = clamp(f0 + (f1 - f0) * s / L.len, 0, 1) * (el.length - 1), i = Math.min(el.length - 2, Math.floor(u));
      return el[i] + (el[i + 1] - el[i]) * (u - i);
    };
  }
  function flat() { return 0; }
  function resample(L) {
    var raw = L.raw, cum = [0];
    for (var i = 1; i < raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].z - raw[i - 1].z));
    var len = cum[cum.length - 1] || 1, n = Math.max(1, Math.ceil(len / STEP)), pts = [], j = 0;
    for (var k = 0; k <= n; k++) {
      var s = len * k / n; while (j < raw.length - 2 && cum[j + 1] < s) j++;
      var seg = (cum[j + 1] - cum[j]) || 1, f = clamp((s - cum[j]) / seg, 0, 1);
      pts.push({ x: raw[j].x + (raw[j + 1].x - raw[j].x) * f, z: raw[j].z + (raw[j + 1].z - raw[j].z) * f });
    }
    // 모서리 부드럽게(두 번) — 간략화된 꺾임이 차 궤적에 그대로 나오지 않게
    for (var it = 0; it < 2; it++) for (var q = 1; q < pts.length - 1; q++) {
      pts[q] = { x: (pts[q - 1].x + 2 * pts[q].x + pts[q + 1].x) / 4, z: (pts[q - 1].z + 2 * pts[q].z + pts[q + 1].z) / 4 };
    }
    for (var a = 0; a < pts.length; a++) {
      var p0 = pts[Math.max(0, a - 1)], p1 = pts[Math.min(pts.length - 1, a + 1)], tx = p1.x - p0.x, tz = p1.z - p0.z, tl = Math.hypot(tx, tz) || 1;
      pts[a].tx = tx / tl; pts[a].tz = tz / tl;
    }
    L.pts = pts; L.len = len; L.step = len / n; L.N = n; L.yAt = flat;
    L.at = function (s) {
      s = clamp(s, 0, L.len); var u = s / L.step, i0 = Math.min(L.N - 1, Math.floor(u)), f = u - i0, A = L.pts[i0], B = L.pts[i0 + 1];
      var tx = A.tx + (B.tx - A.tx) * f, tz = A.tz + (B.tz - A.tz) * f, tl = Math.hypot(tx, tz) || 1;
      return { x: A.x + (B.x - A.x) * f, z: A.z + (B.z - A.z) * f, tx: tx / tl, tz: tz / tl };
    };
    L.start = L.at(0); L.end = L.at(len);
  }

  // ---------------------------------------------------------------- 교차로 묶음(볼록 껍질)
  function hull(pts) {
    pts = pts.slice().sort(function (a, b) { return a.x - b.x || a.z - b.z; });
    function cr(o, a, b) { return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x); }
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function inPoly(poly, x, z) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) c = !c;
    }
    return c;
  }
  function buildClusters() {
    var par = {};
    function find(a) { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }
    Object.keys(NODES).forEach(function (id) {
      var n = NODES[id], main = 0, nb = {};
      n.out.forEach(function (L) { if (!L.alley) main++; nb[L.t] = 1; }); n.inn.forEach(function (L) { if (!L.alley) main++; nb[L.f] = 1; });
      n.degMain = main; n.nbr = Object.keys(nb).length;
      n.inter = !n.minor && (main >= 3 || (main === 0 && n.nbr >= 3));
      if (n.inter) par[id] = id;
    });
    LINKS.forEach(function (L) { if (!L.alley && L.len < 38 && par[L.f] !== undefined && par[L.t] !== undefined) par[find(L.f)] = find(L.t); });
    var groups = {};
    Object.keys(par).forEach(function (id) { var r = find(id); (groups[r] = groups[r] || []).push(NODES[id]); });
    Object.keys(groups).forEach(function (r) {
      var ns = groups[r], pts = [], sig = null;
      ns.forEach(function (n) {
        pts.push({ x: n.x, z: n.z }); if (n.sig) sig = n.sig;
        n.out.forEach(function (L) { var a = L.start, rx = -a.tz, rz = a.tx; pts.push({ x: a.x + rx * L.half, z: a.z + rz * L.half }); pts.push({ x: a.x - rx * L.half, z: a.z - rz * L.half }); });
        n.inn.forEach(function (L) { var a = L.end, rx = -a.tz, rz = a.tx; pts.push({ x: a.x + rx * L.half, z: a.z + rz * L.half }); pts.push({ x: a.x - rx * L.half, z: a.z - rz * L.half }); });
      });
      if (pts.length < 3) return;
      var h = hull(pts); if (h.length < 3) return;
      var bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; h.forEach(function (p) { bb.x0 = Math.min(bb.x0, p.x); bb.x1 = Math.max(bb.x1, p.x); bb.z0 = Math.min(bb.z0, p.z); bb.z1 = Math.max(bb.z1, p.z); });
      CLUSTERS.push({ poly: h, bb: bb, nodes: ns, sig: sig });
    });
    LINKS.forEach(function (L) {
      var t = NODES[L.t], f = NODES[L.f];
      L.endInter = !!(t && t.inter); L.startInter = !!(f && f.inter); L.exitMain = 0;
      if (L.alley && t && (t.minor || t.degMain > 0)) {   // 골목 끝이 큰길 — 나갈 때 일시정지·양보. 서는 자리는 큰길 가장자리 앞
        var wid = 0; t.inn.concat(t.out).forEach(function (M) { if (!M.alley) wid = Math.max(wid, M.half); });
        L.exitMain = wid + 3.2; L.endInter = true;
      }
    });
    LINKS.forEach(function (L) { L.internal = !L.alley && !!(L.startInter && L.endInter && L.len < 38); });   // 교차로 안쪽을 잇는 짧은 구간 — 정지선·신호·횡단보도는 들어오는 길에 있다
  }

  // ---------------------------------------------------------------- 공간 해시(도로 판정)
  var CELL = 24;
  function buildHash() {
    LINKS.forEach(function (L) {
      for (var i = 0; i <= L.N; i++) { var p = L.pts[i], k = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL); (hash[k] = hash[k] || []).push({ L: L, i: i, p: p }); }
    });
  }
  // y 를 주면 그 높이에 있는 길만 본다(다리 위와 아래를 가른다)
  function roadAt(x, z, y) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), best = null, bs = 1e9;
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var e = list[m], p = e.p, dx = x - p.x, dz = z - p.z, al = dx * p.tx + dz * p.tz, lat = dx * (-p.tz) + dz * p.tx;
        if (Math.abs(al) > e.L.step * 0.75 + 0.5) continue;
        var lo = -e.L.half, hi = e.L.half;       // 차로를 칠해진 자리로 옮긴 길은 그 차로까지가 길이다
        if (e.L.laneC) { lo = Math.min(lo, e.L.laneC[0] - 1.8); hi = Math.max(hi, e.L.laneC[e.L.lanes - 1] + 1.8); }
        else if (e.L.shift) { lo = Math.min(lo, lo + e.L.shift); hi = Math.max(hi, hi + e.L.shift); }
        if (lat < lo || lat > hi) continue;
        if (y !== undefined && Math.abs(e.L.yAt(e.i * e.L.step) - y) > 2.2) continue;
        var sc = Math.abs(lat) / e.L.half + Math.abs(al) * 0.02;
        if (sc < bs) { bs = sc; best = { L: e.L, lat: lat, s: e.i * e.L.step }; }
      }
    }
    if (best) return best;
    if (y > 2.2) return null;
    for (var c = 0; c < CLUSTERS.length; c++) {
      var C = CLUSTERS[c]; if (x < C.bb.x0 || x > C.bb.x1 || z < C.bb.z0 || z > C.bb.z1) continue;
      if (inPoly(C.poly, x, z)) return { L: null, lat: 0, s: 0, inter: true, name: C.nodes[0].name };
    }
    if (MK && TGN.Marks.hasArea && TGN.Marks.onRoad(x, z)) return { L: null, lat: 0, s: 0, area: true, name: '도로' };   // 진입로·넓어진 차로처럼 중심선에서 먼 실제 도로
    return null;
  }

  function floorAt(x, z, y) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), best = null, bd = 1e9;
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var e = list[m]; if (!e.L.elev) continue;
        var p = e.p, dx = x - p.x, dz = z - p.z, al = dx * p.tx + dz * p.tz, lat = dx * (-p.tz) + dz * p.tx;
        if (Math.abs(al) > e.L.step * 0.75 + 0.5 || lat < (e.L.deckLo || -e.L.half - 1.2) || lat > (e.L.deckHi || e.L.half + 1.2)) continue;
        var h = e.L.yAt(e.i * e.L.step + al), d = Math.abs(h - y);
        if (d < bd) { bd = d; best = h; }
      }
    }
    if (best !== null && bd < 1.3) return best;
    return y < 1.3 ? 0 : null;
  }

  // ---------------------------------------------------------------- 지오메트리 모음
  function GB() { return { p: [], c: [], i: [], n: 0 }; }
  function vtx(g, x, y, z, col) { g.p.push(x, y, z); g.c.push(col[0], col[1], col[2]); return g.n++; }
  function tri(g, a, b, c) { g.i.push(a, b, c); }
  function hex(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  var SK = TG.Skin && TG.Skin.on ? TG.Skin : null;   // 🖼 사실적인 그림층(js/skin.js)
  function toMesh(g, shadowCast, shadowRecv, kind) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3));
    geo.setIndex(g.i); geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, SK && kind ? SK.netMat(kind) : new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    if (SK && kind) { m.material.side = THREE.DoubleSide; m.matrixAutoUpdate = false; shadowRecv = true; }
    m.castShadow = !!shadowCast; m.receiveShadow = !!shadowRecv; return m;
  }
  // 링크 L 의 s0..s1 구간 · 가운데선에서 오른쪽으로 o0..o1 만큼 벌어진 띠
  function ribbon(g, L, s0, s1, o0, o1, y, col) {
    if (s1 - s0 < 0.05) return;
    var ss = [s0], k = Math.floor(s0 / L.step) + 1;
    for (; k * L.step < s1 - 0.02; k++) ss.push(k * L.step); ss.push(s1);
    var prev = null;
    for (var i = 0; i < ss.length; i++) {
      var a = L.at(ss[i]), rx = -a.tz, rz = a.tx;
      var v0 = vtx(g, a.x + rx * o0, y, a.z + rz * o0, col), v1 = vtx(g, a.x + rx * o1, y, a.z + rz * o1, col);
      if (prev) { tri(g, prev[0], prev[1], v1); tri(g, prev[0], v1, v0); }
      prev = [v0, v1];
    }
  }
  function curb(g, L, s0, s1, o, y0, y1, col) {   // 연석 옆면
    if (s1 - s0 < 0.05) return;
    var ss = [s0], k = Math.floor(s0 / L.step) + 1;
    for (; k * L.step < s1 - 0.02; k++) ss.push(k * L.step); ss.push(s1);
    var prev = null;
    for (var i = 0; i < ss.length; i++) {
      var a = L.at(ss[i]), rx = -a.tz, rz = a.tx;
      var v0 = vtx(g, a.x + rx * o, y0, a.z + rz * o, col), v1 = vtx(g, a.x + rx * o, y1, a.z + rz * o, col);
      if (prev) { tri(g, prev[0], prev[1], v1); tri(g, prev[0], v1, v0); }
      prev = [v0, v1];
    }
  }
  var ALLEY = hex(0x57595c), ASPH = hex(0x4a4d52), WHITE = hex(0xe9e9e4), YELLOW = hex(0xe2b81e), WALK = hex(0xb9b6ad), CURB = hex(0x9a978f);

  // 다리·고가 — 상판(아스팔트) + 바깥쪽 난간 + 낮은 곳은 흙쌓기 옆면, 높은 곳은 거더(밑은 비워 아랫길이 보인다)
  var DECK = hex(0x4a4d52), RAIL = hex(0xc4c2bb), SOIL = hex(0x8d897d), GIRD = hex(0x8f9296);
  function coveredByDeck(L, x, z, y) {   // 이 점이 같은 높이의 다른 상판 위인가(합류부·상하행 사이에는 난간을 안 세운다)
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var e = list[m]; if (e.L === L || !e.L.elev) continue;
        var p = e.p, dx = x - p.x, dz = z - p.z, al = dx * p.tx + dz * p.tz, lat = dx * (-p.tz) + dz * p.tx;
        if (Math.abs(al) <= e.L.step * 0.75 + 0.5 && lat > e.L.deckLo + 0.4 && lat < e.L.deckHi - 0.4 && Math.abs(e.L.yAt(e.i * e.L.step) - y) < 1.2) return true;
      }
    }
    return false;
  }
  function lowRoadUnder(x, z) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = hash[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var e = list[m]; if (e.L.elev) continue;
        if (Math.hypot(e.p.x - x, e.p.z - z) < e.L.half + 5) return true;
      }
    }
    return false;
  }
  var BOX = 1e9;   // 노면 표시 자료가 있는 상자(가운데에서 m) — 그 밖의 상판에는 임시 차선(설계값)
  function deck(asph, side, L, paint) {
    var lo = L.deckLo, hi = L.deckHi, prev = null;
    for (var i = 0; i <= L.N; i++) {
      var p = L.pts[i], h = L.yAt(i * L.step), rx = -p.tz, rz = p.tx;
      var a = { x: p.x + rx * lo, z: p.z + rz * lo }, b = { x: p.x + rx * hi, z: p.z + rz * hi }, cur = { a: a, b: b, h: h };
      if (prev) {
        if (Math.abs(p.x) > BOX + 8 || Math.abs(p.z) > BOX + 8) {
          var q0 = L.pts[i - 1];
          for (var k = 0; k <= L.lanes; k++) {
            var edge = k === 0 || k === L.lanes; if (!edge && i % 3 === 0) continue;
            var o = laneOff(L, 0) + (k - 0.5) * (L.lanes > 1 ? (laneOff(L, L.lanes - 1) - laneOff(L, 0)) / (L.lanes - 1) : LANE_W);
            quad3(paint, [q0.x - q0.tz * (o - 0.07), prev.h + 0.056, q0.z + q0.tx * (o - 0.07)], [q0.x - q0.tz * (o + 0.07), prev.h + 0.056, q0.z + q0.tx * (o + 0.07)],
              [p.x + rx * (o + 0.07), h + 0.056, p.z + rz * (o + 0.07)], [p.x + rx * (o - 0.07), h + 0.056, p.z + rz * (o - 0.07)], k === 0 ? YELLOW : WHITE);
          }
        }
        quad3(asph, [prev.a.x, prev.h + 0.032, prev.a.z], [prev.b.x, prev.h + 0.032, prev.b.z], [b.x, h + 0.032, b.z], [a.x, h + 0.032, a.z], DECK);
        [[prev.a, a, -1, lo], [prev.b, b, 1, hi]].forEach(function (E) {
          var A = E[0], B = E[1], mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2, mh = (h + prev.h) / 2;
          if (mh < 0.35) return;
          var inner = coveredByDeck(L, mx + rx * E[2] * 0.3, mz + rz * E[2] * 0.3, mh);
          if (!inner) quad3(side, [A.x, prev.h, A.z], [B.x, h, B.z], [B.x, h + 0.85, B.z], [A.x, prev.h + 0.85, A.z], RAIL);
          if (mh < 3.2 && !lowRoadUnder(mx, mz)) { if (!inner) quad3(side, [A.x, 0, A.z], [B.x, 0, B.z], [B.x, h, B.z], [A.x, prev.h, A.z], SOIL); }
          else quad3(side, [A.x, Math.max(0, prev.h - 0.8), A.z], [B.x, Math.max(0, h - 0.8), B.z], [B.x, h - 0.02, B.z], [A.x, prev.h - 0.02, A.z], GIRD);
        });
      }
      prev = cur;
    }
  }
  function quad3(g, a, b, c, d, col) { var v0 = vtx(g, a[0], a[1], a[2], col), v1 = vtx(g, b[0], b[1], b[2], col), v2 = vtx(g, c[0], c[1], c[2], col), v3 = vtx(g, d[0], d[1], d[2], col); tri(g, v0, v1, v2); tri(g, v0, v2, v3); }
  function buildRoads() {
    var asph = GB(), mark = GB(), walk = GB(), stats = { dashes: 0, zebra: 0, stop: 0 };
    var area = !!(MK && TGN.Marks.hasArea);   // 실제 도로 면이 있으면 포장·보도는 그 면이 맡고, 띠는 면이 없는 길(고가·지하·자료 밖)만 깐다
    LINKS.forEach(function (L) {
      if (L.elev) { deck(asph, walk, L, mark); return; }
      if (area) {
        var on = 0; [0.1, 0.3, 0.5, 0.7, 0.9].forEach(function (f) { var q = L.at(L.len * f); if (TGN.Marks.onRoad(q.x, q.z)) on++; });
        L.onArea = on >= 4; if (L.onArea) return;
      }
      if (L.alley) { ribbon(asph, L, 0, L.len, -L.half - 0.15, L.half + 0.15, 0.012, ALLEY); return; }   // 골목은 차선·보도 없이 포장만
      var n = L.lanes, half = L.half, len = L.len;
      var t0 = L.startInter ? 1 : 0, t1 = L.endInter ? 1 : 0;
      var padW = (MK && L.covered) ? 0.9 : 0;   // 실제 노면 표시가 덮는 길은 포장을 살짝 넓힌다(표시가 포장 밖에 뜨지 않게)
      ribbon(asph, L, 0, len, -half - padW, half + padW, 0.02, ASPH);
      // 차선 — 교차로 끝에서는 정지선 앞에서 끊는다
      var m0 = L.startInter ? 3 : 0, m1 = len - (L.endInter ? 8 : 0), real = MK && L.covered;
      for (var k = 1; k < n && !real; k++) {
        var off = (k - n / 2) * LANE_W;
        for (var s = m0 + 1; s < m1 - 3; s += 9) { ribbon(mark, L, s, Math.min(s + 3, m1), off - 0.06, off + 0.06, 0.05, WHITE); stats.dashes++; }
      }
      // 가장자리 선 — 상·하행 짝이 있는 쪽은 가운데선(노랑)
      [-1, 1].forEach(function (side) {
        if (real) return;
        var col = (L.partnerSide === side) ? YELLOW : WHITE, o = side * (half - 0.15);
        ribbon(mark, L, m0, m1, o - 0.07, o + 0.07, 0.05, col);
      });
      // 정지선 · 횡단보도(신호 교차로 끝 · 2차로 이상 길)
      if (L.endInter && !L.internal) {
        if (!(MK && L.stopS !== null)) { ribbon(mark, L, len - 6.6, len - 6.1, -half + 0.1, half - 0.1, 0.05, WHITE); stats.stop++; }
        if (!(MK && L.hasCross) && (NODES[L.t].sig || n >= 2)) {
          for (var z = -half + 0.5; z < half - 0.4; z += 1.0) ribbon(mark, L, len - 4.6, len - 1.6, z, z + 0.5, 0.06, WHITE);
          stats.zebra++;
        }
      }
      // 보도 — 짝이 있는 길은 바깥쪽만(가운데 틈에는 안 둔다) · 교차로 끝에서는 비운다
      [-1, 1].forEach(function (side) {
        if (area || L.partnerSide === side) return;
        var a = side * (half + padW), b = side * (half + padW + 2.6), w0 = t0 ? 7 : 0, w1 = len - (t1 ? 7 : 0);
        if (side === 1 && NODES[L.f] && NODES[L.f].minor) w0 = 6;
        if (side === 1 && NODES[L.t] && NODES[L.t].minor) w1 = len - 6;   // 골목 어귀는 보도를 비운다
        if (w1 - w0 < 4) return;
        ribbon(walk, L, w0, w1, Math.min(a, b), Math.max(a, b), 0.14, WALK);
        curb(walk, L, w0, w1, a, 0.02, 0.14, CURB);
      });
    });
    CLUSTERS.forEach(function (C) {
      var cx = 0, cz = 0; C.poly.forEach(function (p) { cx += p.x; cz += p.z; }); cx /= C.poly.length; cz /= C.poly.length;
      if (area && TGN.Marks.onRoad(cx, cz)) return;
      var c0 = vtx(asph, cx, 0.03, cz, ASPH), vs = C.poly.map(function (p) { return vtx(asph, p.x, 0.03, p.z, ASPH); });
      for (var i = 0; i < vs.length; i++) tri(asph, c0, vs[i], vs[(i + 1) % vs.length]);
    });
    var meshes = [toMesh(asph, false, true, 'road'), toMesh(mark, false, false, 'mark'), toMesh(walk, false, true, 'walk')];
    TGN.layers = { asph: meshes[0], mark: meshes[1], walk: meshes[2] };
    meshes.forEach(function (m) { scene.add(m); });
    log('도로 ' + LINKS.length + '링크 · 교차로 ' + CLUSTERS.length + '곳 · 차선 점선 ' + stats.dashes + ' · 정지선 ' + stats.stop + ' · 횡단보도 ' + stats.zebra);
  }

  // ---------------------------------------------------------------- 건물
  function buildBuildings(bd) {
    var skg = SK ? new THREE.Group() : null, g = GB(), pal = [0xcfc7b8, 0xbdbab2, 0xd8d2c4, 0xb8b3a8, 0xc9c0ae, 0xa9a69f, 0xd2cdc2, 0xc2b8a2], n = 0;
    bd.buildings.forEach(function (b, idx) {
      var pp = b.p; if (pp.length < 3) return;
      var area = 0; for (var i = 0; i < pp.length; i++) { var a = pp[i], c = pp[(i + 1) % pp.length]; area += a[0] * c[1] - c[0] * a[1]; }
      area = Math.abs(area) / 2;
      var h = b.lv ? b.lv * 3.2 : clamp(6 + Math.sqrt(area) * 0.45 + (idx % 5) * 1.6, 6, 32);
      var col = hex(pal[idx % pal.length]), roof = [Math.min(1, col[0] * 1.08), Math.min(1, col[1] * 1.08), Math.min(1, col[2] * 1.08)], dark = [col[0] * 0.86, col[1] * 0.86, col[2] * 0.86];
      var ring = pp.map(function (q) { return { x: q[0], z: q[1] }; });
      // 벽
      for (var j = 0; j < ring.length; j++) {
        var A = ring[j], B = ring[(j + 1) % ring.length], cc = (j & 1) ? dark : col;
        var v0 = vtx(g, A.x, 0, A.z, cc), v1 = vtx(g, B.x, 0, B.z, cc), v2 = vtx(g, B.x, h, B.z, cc), v3 = vtx(g, A.x, h, A.z, cc);
        tri(g, v0, v1, v2); tri(g, v0, v2, v3);
      }
      // 지붕
      var contour = ring.map(function (p) { return new THREE.Vector2(p.x, p.z); }), tr = THREE.ShapeUtils.triangulateShape(contour, []);
      var base = g.n; ring.forEach(function (p) { vtx(g, p.x, h, p.z, roof); });
      tr.forEach(function (t) { tri(g, base + t[0], base + t[1], base + t[2]); });
      if (SK) { var ccx = 0, ccz = 0; pp.forEach(function (q) { ccx += q[0]; ccz += q[1]; }); SK.outline(pp, 0, h, /아파트|래미안|자이|푸르지오|아크로|편한세상|힐스테이트|롯데캐슬|아이파크|빌라|맨션|하이츠/.test(b.n || '') ? 'apt' : h >= 48 ? 'tower' : h <= 9.5 ? 'shop' : ['office', 'conc', 'office', 'conc', 'apt'][idx % 5], idx, area, [ccx / pp.length, ccz / pp.length]); }
      // 충돌 해시
      var bb = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; ring.forEach(function (p) { bb.x0 = Math.min(bb.x0, p.x); bb.x1 = Math.max(bb.x1, p.x); bb.z0 = Math.min(bb.z0, p.z); bb.z1 = Math.max(bb.z1, p.z); });
      var B2 = { ring: ring, bb: bb };
      for (var cx = Math.floor(bb.x0 / 50); cx <= Math.floor(bb.x1 / 50); cx++) for (var cz = Math.floor(bb.z0 / 50); cz <= Math.floor(bb.z1 / 50); cz++) (bhash[cx + ',' + cz] = bhash[cx + ',' + cz] || []).push(B2);
      n++;
    });
    var m = toMesh(g, true, true); scene.add(m); TGN.layers.bld = m;
    if (SK) { m.visible = false; m.castShadow = false; m.userData.noBake = true; SK.outlines(skg); scene.add(skg); TGN.layers.skin = skg; }   // 옛 상자 건물은 자율주행 화면(도면)에서만 쓴다
    log('건물 ' + n + '동');
  }
  function inBuilding(x, z) {
    var list = bhash[Math.floor(x / 50) + ',' + Math.floor(z / 50)]; if (!list) return false;
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (x < b.bb.x0 || x > b.bb.x1 || z < b.bb.z0 || z > b.bb.z1) continue; if (inPoly(b.ring, x, z)) return true; }
    return false;
  }

  // ---------------------------------------------------------------- 신호 — 자료가 있는 교차로(20곳)는 실제 주기·현시표, 나머지는 임시 90초 주기(설계값)
  var SIGG = {}, SIGD = {}, SORDER = ['nt', 'ne', 'et', 'se', 'st', 'sw', 'wt', 'nw'];
  function prepSignals(sd) {
    Object.keys(sd || {}).forEach(function (no) {
      var g = sd[no]; g.st = {}; g.lt = {};
      g.seq.forEach(function (r) { r[1].forEach(function (x) { (x[1] === 'Lt' ? g.lt : g.st)[x[0]] = true; }); });
      SIGD[no] = g;
    });
  }
  function resolveCode(g, code) {
    if (!code) return null;
    if (g.st[code]) return code;
    var i = SORDER.indexOf(code), opp = SORDER[(i + 4) % 8]; if (i >= 0 && g.st[opp]) return opp;
    for (var d = 1; d <= 1; d++) { var a = SORDER[(i + d + 8) % 8], b = SORDER[(i - d + 8) % 8]; if (g.st[a]) return a; if (g.st[b]) return b; }
    return null;
  }
  function realState(g, L, cr) {
    var code = resolveCode(g, g.links[L.orig || L.id]); if (!code) return null;
    var kind = (cr < -0.35 && g.lt[code]) ? 'Lt' : 'St', t = simT % g.cyc, yel = false;
    for (var i = 0; i < g.seq.length; i++) {
      var r = g.seq[i];
      for (var j = 0; j < r[1].length; j++) {
        var x = r[1][j]; if (x[0] !== code || x[1] !== kind) continue;
        var d = (t - r[0] + g.cyc) % g.cyc;
        if (d < x[2]) return 'g';
        if (d < x[2] + 3) yel = true;
      }
    }
    return yel ? 'y' : 'r';
  }
  function sigState(L, cr) {
    var n = NODES[L.t]; if (!n || !n.sig || L.internal || L.alley) return 'g';
    if (TGN.sigForce) { var f = TGN.sigForce(L); if (f) return f; }   // 보여주기가 장면에 맞춰 신호를 정한다
    var rg = SIGD[n.sig]; if (rg) { var rs = realState(rg, L, cr || 0); if (rs) return rs; }
    var g = SIGG[n.sig];
    if (!g) { g = SIGG[n.sig] = { ref: { x: L.end.tx, z: L.end.tz }, off: (parseInt(n.sig, 10) * 37) % 90 }; }
    var axis = Math.abs(L.end.tx * g.ref.x + L.end.tz * g.ref.z) > 0.707 ? 0 : 1, t = (simT + g.off) % 90;
    if (axis === 0) return t < 38 ? 'g' : t < 41 ? 'y' : 'r';
    return (t >= 45 && t < 83) ? 'g' : (t >= 83 && t < 86) ? 'y' : 'r';
  }
  TGN.sigState = sigState;

  // ---------------------------------------------------------------- 차량
  var TYPES = ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'van', 'pickup', 'truck', 'bus'];
  var COLORS = [0xd9dce0, 0x23262b, 0x8b9099, 0x1d3f7a, 0x9c2626, 0xe8e2d0, 0x2b4a3a, 0x4a4f57, 0xc9a24a, 0xf4f4f4, 0x6d7b8c];
  var bodyMat = null, glassMat = null;
  function carMesh(type, color, police) {
    // 본 게임 교통 차량(traffic.js)과 같은 값 — 도장은 빛이 비쳐야 도장으로 보이고, 유리는 반투명이라야 유리다(v0.10.33 실측값)
    if (!bodyMat) {
      bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.22, envMapIntensity: 0.45 });
      glassMat = new THREE.MeshStandardMaterial({ color: 0x0d141b, transparent: true, opacity: 0.84, depthWrite: false, roughness: 0.05, metalness: 0.0, envMapIntensity: 0.55 });   // 멀리서 보는 차는 실내 상자가 비치면 오히려 거칠어 보인다 — 짙은 유리(위반 장면은 vpic 그림 카드가 맡는다)
    }
    var pk = TG.PatrolCar ? TG.PatrolCar.kindOf(type) : null;
    if (pk) { var pg = new THREE.Group(), pm = TG.PatrolCar.build(pk); pg.rotation.order = 'YXZ'; pg.add(pm); pg.userData.T = TG.vehmesh.TYPES[type]; pg.userData.bar = pm.userData.bar; pg.userData.patrol = pk; return pg; }   // (v0.10.194) 새 순찰차
    var m = new THREE.Mesh(TG.vehmesh.build(type, color, false, { noGlass: true }), bodyMat);
    m.castShadow = true; var g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(m);
    var gl = new THREE.Mesh(TG.vehmesh.glass(type), glassMat); gl.userData.glass = true; g.add(gl);
    if (type === 'police' && TG.tex && TG.tex.liverySide) {   // 순찰차 도색(본 게임과 같은 그림): 옆면 청색 띠 + 「경찰 POLICE」 · 후드 쐐기 · 트렁크 112
      var T0 = TG.vehmesh.TYPES.police, dop = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
      g.add(new THREE.Mesh(TG.vehmesh.sideDecal(T0, 1), new THREE.MeshLambertMaterial(Object.assign({ map: TG.tex.liverySide(true) }, dop))));
      g.add(new THREE.Mesh(TG.vehmesh.sideDecal(T0, -1), new THREE.MeshLambertMaterial(Object.assign({ map: TG.tex.liverySide(false) }, dop))));
      g.add(new THREE.Mesh(TG.vehmesh.hoodDecal(T0), new THREE.MeshLambertMaterial(Object.assign({ map: TG.tex.liveryHood() }, dop))));
    }
    g.userData.T = TG.vehmesh.TYPES[type]; return g;
  }
  function stopOf(L) { return (L.stopS !== null && L.stopS !== undefined ? L.stopS : L.len - 6.2) - 2.7; }   // 차 중심이 서는 자리 = 정지선 − 앞 범퍼까지(약 2.4m) − 여유
  function laneOff(L, lane, s) { if (L.laneC && L.laneC[lane] !== undefined) return L.laneC[lane] + (s === undefined ? 0 : L.drift(s)); return (lane - (L.lanes - 1) / 2) * (L.laneW || LANE_W) + (L.shift || 0); }
  // 단속·양보로 설 때의 가로 자리(v0.10.197 · 소유자 2026-12-26 「안전을 위해 도로 우측으로 정차하여 단속을 하여야」): 맨 오른쪽 차로 가운데가 아니라 길 오른쪽 끝에 바짝
function roadEdge(L, s) {   // 연석이 있는 자리(중심선에서 오른쪽 +m). 실제 도로 면 자료가 있으면 그 면의 끝을 짚는다
    var k = Math.round(s / 3), C = L.edgeC || (L.edgeC = {}); if (C[k] !== undefined) return C[k];
    var a = L.at(s), base = L.half + (MK && L.covered ? 0.9 : 0), o = laneOff(L, L.lanes - 1, s), M = MK && TGN.Marks.hasArea && !L.elev, q = o, on = function (v) { return TGN.Marks.onRoad(a.x - a.tz * v, a.z + a.tx * v); };
    if (M && on(o)) { while (q < o + 9 && on(q + 0.25)) q += 0.25; base = q; }
    return (C[k] = L.deckHi ? Math.min(base, L.deckHi - 0.9) : base);
  }
  function edgeOff(L, s, T) { var w = (T && T.w) || 1.9; return Math.max(laneOff(L, L.lanes - 1, s) - 0.6, roadEdge(L, s) - w / 2 - 0.25); }
  // 그 가장자리에 다른 길(우회전 길·나란한 길)의 차로가 지나가면 서지 않는다
  function edgeFree(L, s, T) {
    var a = L.at(s), o = edgeOff(L, s, T), x = a.x - a.tz * o, z = a.z + a.tx * o, y = L.yAt(s);
    if (o - laneOff(L, L.lanes - 1, s) > 5 || [-12, -6, 6].some(function (d) { return Math.abs(edgeOff(L, clamp(s + d, 0, L.len), T) - o) > 1.2; })) return false;   // 넓은 빈 면·들쭉날쭉한 자리
    return !LINKS.some(function (M) {
      if (M === L) return false; var n = Math.max(2, Math.ceil(M.len / 3));
      for (var i = 0; i <= n; i++) { var ms = M.len * i / n, b = M.at(ms), dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 400 || Math.abs(M.yAt(ms) - y) > 2.5) continue; if (Math.abs(dx * b.tx + dz * b.tz) > 2.2) continue; var lt = -dx * b.tz + dz * b.tx; for (var k = 0; k < M.lanes; k++) if (Math.abs(laneOff(M, k, ms) - lt) < 1.9) return true; }
      return false;
    });
  }
  function chooseNext(L, lane, want) {
    var node = NODES[L.t]; if (!node) return null;
    var cands = [], tw = 0, allow = L.laneDirs && L.laneDirs[lane] ? L.laneDirs[lane] : null;
    function collect(useAllow) {
      cands = []; tw = 0;
      node.out.forEach(function (B) {
        var codes = TURN[node.id + '|' + (L.orig || L.id) + '|' + (B.orig || B.id)], dot = L.end.tx * B.start.tx + L.end.tz * B.start.tz, cr = L.end.tx * B.start.tz - L.end.tz * B.start.tx;
        if (codes && codes.some(function (c) { return c === '003' || c === '101' || c === '102' || c === '103'; })) return;
        if (B.alley && B !== want && (!B.through || (!L.alley && lane !== L.lanes - 1))) return;   // 막다른 골목에는 안 들어간다 · 큰길에서는 맨 오른쪽 차로에서만 골목으로
        if (L.alley && B === L.mate) return;
        var cls = dot < -0.85 ? 'U' : cr < -0.35 ? 'L' : cr > 0.35 ? 'R' : 'S';
        if (useAllow && allow) { if (allow.indexOf(cls) < 0 && !(cls === 'U' && allow.indexOf('L') >= 0 && codes && codes.indexOf('011') >= 0)) return; }
        else if (cls === 'U' && !(codes && codes.indexOf('011') >= 0)) return;
        if (cls === 'U' && !(codes && codes.indexOf('011') >= 0) && !(allow && allow.indexOf('U') >= 0)) return;
        var w = (Math.abs(cr) < 0.35 && dot > 0.7) ? 6 : (dot > -0.2 ? 1.5 : 0.4);
        if (B.alley && !L.alley) w *= 0.12;
        cands.push({ B: B, dot: dot, cr: cr, w: w }); tw += w;
      });
    }
    collect(true); if (!cands.length) collect(false);
    if (want) { for (var wi = 0; wi < cands.length; wi++) if (cands[wi].B === want) return cands[wi]; collect(false); for (var wj = 0; wj < cands.length; wj++) if (cands[wj].B === want) return cands[wj]; }
    if (!cands.length) return null;
    var r = rnd() * tw, i = 0; while (i < cands.length - 1 && r > cands[i].w) { r -= cands[i].w; i++; }
    return cands[i];
  }
  function makeConn(L, oa, B, bl) {
    var a = L.end, b = B.start, ob = laneOff(B, bl, 0);
    var p0 = { x: a.x - a.tz * oa, z: a.z + a.tx * oa }, p3 = { x: b.x - b.tz * ob, z: b.z + b.tx * ob };
    var dd = Math.hypot(p3.x - p0.x, p3.z - p0.z), k = Math.max(2.5, dd * 0.38);
    var p1 = { x: p0.x + a.tx * k, z: p0.z + a.tz * k }, p2 = { x: p3.x - b.tx * k, z: p3.z - b.tz * k };
    var N = Math.max(6, Math.ceil(dd / 2)), pts = [], cum = [0];
    for (var i = 0; i <= N; i++) {
      var u = i / N, v = 1 - u, c0 = v * v * v, c1 = 3 * v * v * u, c2 = 3 * v * u * u, c3 = u * u * u;
      pts.push({ x: c0 * p0.x + c1 * p1.x + c2 * p2.x + c3 * p3.x, z: c0 * p0.z + c1 * p1.z + c2 * p2.z + c3 * p3.z });
      if (i) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    }
    return { pts: pts, cum: cum, len: cum[cum.length - 1] || 0.1 };
  }
  function connAt(C, s) {
    s = clamp(s, 0, C.len); var i = 0; while (i < C.pts.length - 2 && C.cum[i + 1] < s) i++;
    var seg = (C.cum[i + 1] - C.cum[i]) || 1, f = (s - C.cum[i]) / seg, A = C.pts[i], B = C.pts[i + 1];
    return { x: A.x + (B.x - A.x) * f, z: A.z + (B.z - A.z) * f, h: Math.atan2(B.x - A.x, B.z - A.z) };
  }
  function connBusy(c) {
    var mine = c.conn.pts;
    for (var i = 0; i < cars.length; i++) {
      var o = cars[i]; if (o === c || o.ph !== 'conn' || !o.conn) continue;
      if (c.wait > 6 && c.id < o.id) continue;   // 오래 기다린 쪽이 먼저(교착 풀기)
      var op = o.conn.pts, from = 0; while (from < o.conn.cum.length - 1 && o.conn.cum[from] < o.cs - 4) from++;
      for (var a = 0; a < mine.length; a += 2) for (var b = from; b < op.length; b++) {
        if (Math.abs(mine[a].x - op[b].x) < 3.2 && Math.abs(mine[a].z - op[b].z) < 3.2 && Math.hypot(mine[a].x - op[b].x, mine[a].z - op[b].z) < 3.2) return true;
      }
    }
    return false;
  }
  var CARID = 1;
  function spawnCar(scene0) {
    for (var tries = 0; tries < 40; tries++) {
      var L = LINKS[Math.floor(rnd() * LINKS.length)]; if (L.len < 24) continue;
      if (L.alley && (!L.through || rnd() < 0.85)) continue;
      var s = 8 + rnd() * (L.len - 16), a = L.at(s), lane = Math.floor(rnd() * L.lanes), o = laneOff(L, lane, s);
      var x = a.x - a.tz * o, z = a.z + a.tx * o, dp = Math.hypot(x - P.x, z - P.z);
      if (dp < 40 || dp > 520) continue;
      var clash = false; for (var i = 0; i < cars.length; i++) if (Math.hypot(cars[i].x - x, cars[i].z - z) < 14) { clash = true; break; }
      if (clash) continue;
      var type = TYPES[Math.floor(rnd() * TYPES.length)], mesh = carMesh(type, COLORS[Math.floor(rnd() * COLORS.length)]);
      scene.add(mesh);
      mesh.position.set(x, 0.02 + L.yAt(s), z);
      var car = { y: L.yAt(s), mesh: mesh, T: mesh.userData.T, link: L, s: s, lane: lane, v: Math.min(L.limit / 3.6 * 0.6, 10), x: x, z: z, h: Math.atan2(a.tx, a.tz), conn: null, next: null, nextLane: 0, cs: 0, ph: 'link', cr: 0, loff: o, lcT: 0 };
      car.id = CARID++; cars.push(car); return car;
    }
    return null;
  }
  function removeCar(c) { scene.remove(c.mesh); var i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); }
  function mainClear(c, L) {   // 큰길로 나가기 전 — 들어오는 차가 가까이 없는가
    var n = NODES[L.t];
    for (var i = 0; i < cars.length; i++) { var o = cars[i]; if (o === c || o.v < 1) continue; if (o.ph === 'link' && !o.link.alley && o.link.t === n.id && o.link.len - o.s < 28) return false; }
    if (PC && c !== PC && PC.v > 1 && PC.link.t === n.id && PC.link.len - PC.s < 28) return false;
    return true;
  }
  function stepCar(c, dt) {
    var L = c.link, tgt;
    if (c.ph === 'link') {
      if (!c.next) {
        var want = c.route && c.ri + 1 < c.route.length && c.route[c.ri] === L ? c.route[c.ri + 1] : null;
        var ch = chooseNext(L, c.lane, want);
        if (!ch) { if (c.isPatrol) { c.v = 0; return; } c.dead = true; return; }
        c.next = ch.B; c.cr = ch.cr; c.cdot = ch.dot;
        if (c.isPatrol && !c.sceneLane && !(c.route && c.route[c.route.length - 1] === L)) c.lane = desiredLane(L, ch.cr, c.lane);   // 순찰차는 갈 방향에 맞는 차로(화살표)로 미리 옮긴다
        var bl = ch.cr > 0.35 ? c.next.lanes - 1 : ch.cr < -0.35 ? 0 : clamp(c.lane + (rnd() < 0.3 ? (rnd() < 0.5 ? -1 : 1) : 0), 0, c.next.lanes - 1);
        c.nextLane = bl; c.conn = makeConn(L, c.loff, c.next, bl);
      }
      if (c.next && L.len - c.s < 45) c.conn = makeConn(L, c.loff, c.next, c.nextLane);
      tgt = L.limit / 3.6 * (c.boost || 0.82);   // boost: 긴급출동 시범의 순찰차
      var rem = L.len - c.s;
      c.dec = { sig: null, sigD: 99, stopD: null, nudge: false, look: null };
      if (L.alley) {
        tgt = Math.min(tgt, 5.6);   // 골목 서행(설계값 20km/h)
        if (L.endInter && c.looked !== L) {   // 골목 교차로·큰길 앞 — 일단 서서 좌우를 본다
          var ds0 = L.len - (L.exitMain || 4.6) - c.s;
          tgt = Math.min(tgt, ds0 <= 0.3 ? 0 : Math.sqrt(2 * 1.8 * ds0));
          if (ds0 < 14) c.dec.look = L.exitMain ? 'main' : 'cross';
          if (ds0 < 14) c.dec.stopD = Math.max(0, ds0);
          if (ds0 < 0.7 && c.v < 0.25) { c.lookT = (c.lookT || 0) + dt; if (c.lookT > (c.isPatrol ? 1.4 : 0.7) && (!L.exitMain || mainClear(c, L) || c.lookT > 14)) { c.looked = L; c.lookT = 0; } }
        } else if (L.endInter) tgt = Math.min(tgt, 3.6 + Math.max(0, L.len - c.s - 8) * 0.3);
      }
      var park = TGN.parkedBy && TGN.parkedBy[L.id];
      c.nudge = 0;
      if (park) for (var pk = 0; pk < park.length; pk++) { var dp0 = park[pk] - c.s; if (dp0 < 17 && dp0 > -6) { c.nudge = -1.05; tgt = Math.min(tgt, 3.6); c.dec.nudge = true; } }
      // 회전 · 연결로 앞 감속
      var turnV = Math.abs(c.cr) > 0.35 ? (c.cr > 0 ? 4.6 : 6.2) : 99;
      if (turnV < tgt) { var dTurn = Math.max(0, rem - 6); tgt = Math.min(tgt, Math.sqrt(turnV * turnV + 2 * 2.8 * dTurn)); }
      // 신호
      var st = sigState(L, c.cr), stopAt = stopOf(L), d = stopAt - c.s;
      if (L.endInter && !L.internal && !L.alley && NODES[L.t].sig && d > -1 && d < 90) { c.dec.sig = st; c.dec.sigD = d; if (st !== 'g') c.dec.stopD = Math.max(0, d); }
      if (c.runRed) { if (st === 'r' && L.endInter && !L.internal && NODES[L.t].sig && d < 0.25 && d > -1.5) c.ranRed = true; }   // 신호를 어기는 차(단속 근무가 정한다)
      else if (st !== 'g' && L.endInter && !L.internal && d > -0.6) {
        var canStop = d > c.v * c.v / (2 * 4.2);
        if (st === 'r' || canStop) tgt = Math.min(tgt, d <= 0.4 ? 0 : Math.sqrt(2 * 3.0 * Math.max(0, d - 0.3)));
      }
      if (c.stopS !== undefined && c.stopS !== null) { var ds = c.stopS - c.s; tgt = Math.min(tgt, ds <= 0.15 ? 0 : Math.sqrt(2 * 2.6 * Math.max(0, ds - 0.1))); }
      if (c.vcap) tgt = Math.min(tgt, c.vcap);
      // 양보 — 이미 교차로 안(연결 곡선)에 들어간 차의 남은 경로와 내 경로가 겹치면 정지선에서 기다린다
      if (rem < 14 + c.v * 1.5 && c.conn && !c.runRed && (c.wait || 0) < 20 && connBusy(c)) {
        var dy = stopOf(L) - c.s; tgt = Math.min(tgt, dy <= 0.4 ? 0 : Math.sqrt(2 * 3.0 * Math.max(0, dy - 0.3)));
        if (rem < 8.4 && c.v < 0.3) c.wait = (c.wait || 0) + dt;
      } else c.wait = 0;
    } else {
      tgt = Math.abs(c.cr) > 0.35 ? (c.cr > 0 ? 4.6 : 6.2) : c.link.limit / 3.6 * 0.7;
    }
    // 앞차(기하학적 — 같은 방향 · 좁은 폭 · 앞쪽 40m)
    var fx = Math.sin(c.h), fz = Math.cos(c.h), best = 1e9;
    c.lead = null; c.block = null;
    function consider(ox, oz, ov, oh, oy) {
      if (Math.abs((oy || 0) - (c.y || 0)) > 2.5) return;   // 다리 위·아래는 서로 안 보인다
      if (oh !== undefined && Math.cos(oh - c.h) < 0.6) return;   // 같은 방향으로 달리는 차만 앞차로 본다(엇갈림은 신호·양보로 푼다)
      var dx = ox - c.x, dz = oz - c.z, al = dx * fx + dz * fz;
      if (al < 0.5 || al > 45) return;
      var lat = Math.abs(dx * (-fz) + dz * fx); if (lat > 2.0 + al * 0.03) return;
      var gap = al - c.T.l, lim = Math.max(0, gap - 2.2);
      var vmax = Math.min(ov + Math.sqrt(2 * 4 * lim), gap < 2.5 ? 0 : 99);
      if (vmax < best) { best = vmax; hitGap = gap; hitCar = true; }
    }
    var hitGap = 99, hitCar = false;
    for (var i = 0; i < cars.length; i++) { var o = cars[i]; if (o === c) continue; hitCar = false; consider(o.x, o.z, o.v, o.h, o.y); if (hitCar) c.lead = { car: o, gap: hitGap }; }
    if (!TGN.ghost && !c.isPatrol) consider(P.x, P.z, Math.max(0, P.v), undefined, P.y);
    // 길 위 장애물(고장차·라바콘·순찰차 방패) — 멈춰 있는 앞차처럼 보고, 옆 차로가 비면 차로를 바꿔 비킨다
    var blocked = false;
    for (var q3 = 0; q3 < OBST.length; q3++) {
      var ob = OBST[q3], odx = ob.x - c.x, odz = ob.z - c.z, oal = odx * fx + odz * fz;
      if (oal < 0.5 || oal > 45) continue;
      var olat = Math.abs(odx * (-fz) + odz * fx); if (olat > ob.r + 1.15) continue;
      var ogap = oal - c.T.l / 2 - ob.r, ov = Math.min(Math.sqrt(2 * 4 * Math.max(0, ogap - 1.6)), ogap < 1.8 ? 0 : 99);
      if (ov < best) { best = ov; c.block = { ob: ob, gap: ogap }; }
      if (oal < 40 && ob.tag !== 'ped') blocked = true;
    }
    if (c.lcT > 0) c.lcT -= dt;
    if (c.ph === 'link' && !c.isPatrol && c.lcT <= 0 && L.len - c.s > 28) {
      var stopLead = best < 1.0 && c.v < 3;   // 앞이 막혀 서 있다
      if (blocked || stopLead) {
        var opts = [c.lane - 1, c.lane + 1];
        for (var oi = 0; oi < opts.length; oi++) {
          var l2 = opts[oi]; if (l2 < 0 || l2 >= L.lanes) continue;
          if (laneClear(c, L, l2, fx, fz)) { c.lane = l2; c.next = null; c.lcT = 5; break; }
        }
      }
    }
    if (c.next) {   // 가려는 길의 첫머리에 있는 차 — 합류·회전 직후 앞차
      var remd = (c.ph === 'link' ? c.link.len - c.s : 0) + (c.ph === 'conn' ? c.conn.len - c.cs : c.conn.len);
      for (var q2 = 0; q2 < cars.length; q2++) {
        var o3 = cars[q2]; if (o3 === c || o3.link !== c.next || o3.ph !== 'link') continue;
        var gap2 = remd + o3.s - (c.T.l + o3.T.l) / 2; if (gap2 < -1 || gap2 > 40) continue;
        var vm2 = Math.min(o3.v + Math.sqrt(2 * 4 * Math.max(0, gap2 - 2.0)), gap2 < 2 ? 0 : 99); if (vm2 < best) best = vm2;
      }
    }
    c.why = best < tgt ? 'lead' : (c.ph === 'link' && tgt < 0.3 ? 'rule' : '');
    var tgt0 = c.link.limit / 3.6 * 0.6;
    tgt = Math.min(tgt, best);
    // 교착 풀기 — 신호 대기가 아닌데 오래 서 있는 차는(꼬리물기 맞물림) 멀면 치우고, 가까우면 잠깐 서로를 무시하고 빠져나간다
    c.still = c.v < 0.2 ? (c.still || 0) + dt : 0;
    if (c.free > 0) { c.free -= dt; tgt = Math.min(c.ph === 'link' ? c.link.limit / 3.6 * 0.5 : 5, tgt0); }
    else if (c.still > 75) {
      if (Math.hypot(c.x - P.x, c.z - P.z) > 70 && view !== 'top') { c.dead = true; return; }
      if (c.still > 100) { c.free = 12; c.still = 0; }
    }
    if (c.isPatrol) {   // 순찰차는 가속·감속을 부드럽게(밟는 힘이 갑자기 바뀌지 않게)
      var want_a = clamp((tgt - c.v) * 1.9, -5.5, 2.2); c.a = (c.a || 0) + clamp(want_a - (c.a || 0), -14 * dt, 5 * dt); c.v += c.a * dt;
      if (tgt < 0.05 && c.v < 0.35) { c.v = 0; c.a = 0; }
    } else c.v += clamp(tgt - c.v, -5.5 * dt, 2.6 * dt);
    if (c.v < 0) c.v = 0;
    var dist = c.v * dt;
    if (c.ph === 'link') {
      c.s += dist;
      if (c.s >= L.len) { c.ph = 'conn'; c.cs = c.s - L.len; c.s = L.len; }
    } else { c.cs += dist; }
    if (c.ph === 'link') {
      var a = L.at(c.s), tlo = c.edge ? edgeOff(L, c.s, c.T) : laneOff(L, c.lane, c.s) + (c.nudge || 0);
      if (c.isPatrol && TGN.blink && TGN.blink.hold(c, tlo, dt)) tlo = c.loff;   // 방향지시등을 먼저 켜고 옮긴다
      var dlo = clamp(tlo - c.loff, -1.7 * dt, 1.7 * dt); c.loff += dlo;
      c.x = a.x - a.tz * c.loff; c.z = a.z + a.tx * c.loff; c.h = Math.atan2(a.tx, a.tz) - (dt > 0 ? Math.atan2(dlo / dt, Math.max(c.v, 2.5)) : 0);
    } else {
      if (c.cs >= c.conn.len) {
        var rest = c.cs - c.conn.len; c.link = c.next; c.lane = c.nextLane; c.s = rest; if (c.route) c.ri = c.route.indexOf(c.link) >= 0 ? c.route.indexOf(c.link) : c.ri; c.next = null; c.conn = null; c.ph = 'link'; c.cr = 0; c.wait = 0;
        var a2 = c.link.at(c.s), o3 = laneOff(c.link, c.lane, c.s); c.loff = o3; c.x = a2.x - a2.tz * o3; c.z = a2.z + a2.tx * o3; c.h = Math.atan2(a2.tx, a2.tz);
      } else {
        var q = connAt(c.conn, c.cs); c.x = q.x; c.z = q.z; c.h = q.h;
      }
    }
    var y = 0, slope = 0;
    if (c.ph === 'link') { y = c.link.yAt(c.s); slope = (c.link.yAt(c.s + 2) - c.link.yAt(c.s - 2)) / 4; }
    else if (c.conn) { var y0 = c.link.yAt(c.link.len), y1 = c.next.yAt(0); y = y0 + (y1 - y0) * clamp(c.cs / c.conn.len, 0, 1); }
    c.y = y;
    var g = c.mesh; g.position.set(c.x, 0.02 + y, c.z); g.rotation.y = c.h; g.rotation.x = -Math.atan(slope);
  }

  // 옆 차로로 옮겨도 되는가 — 목표 차로 줄에서 앞 38m · 뒤 11m 안에 차·장애물이 없어야 한다
  function laneClear(c, L, lane2, fx, fz) {
    var latT = laneOff(L, lane2) - c.loff;
    function bad(ox, oz, r) {
      var dx = ox - c.x, dz = oz - c.z, al = dx * fx + dz * fz, lt = dx * (-fz) + dz * fx;
      return al > -11 && al < 38 && Math.abs(lt - latT) < 1.5 + r;
    }
    for (var i = 0; i < cars.length; i++) if (cars[i] !== c && Math.abs((cars[i].y || 0) - (c.y || 0)) < 2.5 && bad(cars[i].x, cars[i].z, 0.9)) return false;
    for (var j = 0; j < OBST.length; j++) if (bad(OBST[j].x, OBST[j].z, OBST[j].r)) return false;
    if (!TGN.ghost && !c.isPatrol && bad(P.x, P.z, 0.9)) return false;
    if (PC && c !== PC && bad(PC.x, PC.z, 0.9)) return false;
    return true;
  }
  function desiredLane(L, cr, cur) {
    var dirs = L.laneDirs, want = cr < -0.35 ? 'L' : cr > 0.35 ? 'R' : 'S', i;
    if (!dirs) return cr < -0.35 ? 0 : cr > 0.35 ? L.lanes - 1 : cur;
    if (dirs[cur] && dirs[cur].indexOf(want) >= 0) return cur;
    var best = -1, bd = 99;
    for (i = 0; i < L.lanes; i++) if (dirs[i] && dirs[i].indexOf(want) >= 0 && Math.abs(i - cur) < bd) { bd = Math.abs(i - cur); best = i; }
    return best >= 0 ? best : cur;
  }
  // 길찾기 — 링크 단위 다이크스트라(회전 금지·유턴 제한을 AI 와 같게)
  function planRoute(fromL, toL) {
    var dist = {}, prev = {}, done = {}, open = [fromL];
    dist[fromL.id] = 0;
    while (open.length) {
      var bi = 0; for (var i = 1; i < open.length; i++) if (dist[open[i].id] < dist[open[bi].id]) bi = i;
      var L = open.splice(bi, 1)[0]; if (done[L.id]) continue; done[L.id] = 1;
      if (L === toL) break;
      var node = NODES[L.t]; if (!node) continue;
      node.out.forEach(function (B) {
        var codes = TURN[node.id + '|' + (L.orig || L.id) + '|' + (B.orig || B.id)], dot = L.end.tx * B.start.tx + L.end.tz * B.start.tz, cr = L.end.tx * B.start.tz - L.end.tz * B.start.tx;
        if (codes && codes.some(function (c) { return c === '003' || c === '101' || c === '102' || c === '103'; })) return;
        if (B.alley && !B.through && B !== toL) return;
        if (L.alley && B === L.mate) return;
        if (!L.alley && dot < -0.85 && !(codes && codes.indexOf('011') >= 0)) return;
        var w = B.len * (B.alley ? 1.25 : 1) + (Math.abs(cr) > 0.35 ? 18 : 0) + (dot < -0.85 ? 150 : 0), nd = dist[L.id] + w;
        if (dist[B.id] === undefined || nd < dist[B.id]) { dist[B.id] = nd; prev[B.id] = L; open.push(B); }
      });
    }
    if (dist[toL.id] === undefined) return null;
    var path = [toL], cur = toL; while (cur !== fromL) { cur = prev[cur.id]; path.unshift(cur); }
    return path;
  }
  // ---- 자율 주행(순찰차) — AI 차와 같은 규칙(신호·앞차·정지선·양보)으로 달린다. 핸들·페달을 잡으면 풀린다
  function makePatrol(L, s, lane) {
    var a = L.at(s), o = laneOff(L, lane, s);
    PC = { y: L.yAt(s), mesh: player, T: player.userData.T, link: L, s: s, lane: lane, v: 0, x: a.x - a.tz * o, z: a.z + a.tx * o, h: Math.atan2(a.tx, a.tz), conn: null, next: null, nextLane: 0, cs: 0, ph: 'link', cr: 0, loff: o, lcT: 0, isPatrol: true, id: -1, route: null, ri: 0 };
    return PC;
  }
  function setAuto(on, keep) {
    if (on === AUTO) return AUTO;
    if (on) {
      var info = roadAt(P.x, P.z, P.y);
      if (!info || !info.L) { placePlayer(); info = roadAt(P.x, P.z, P.y); }
      var L = info.L || LINKS[0], lane = clamp(Math.floor((info.lat + L.half) / LANE_W), 0, L.lanes - 1);
      makePatrol(L, clamp(info.s, 0, L.len - 1), lane); PC.v = Math.max(0, P.v); PC.loff = info.lat; PC.h = P.h; PC.x = P.x; PC.z = P.z; PC.y = P.y;
      PC.keepRoute = !!keep; AUTO = true;
    } else { AUTO = false; if (PC) { P.y = PC.y || 0; P.x = PC.x; P.z = PC.z; P.h = PC.h; P.v = PC.v; P.steer = 0; } if (!keep) PC = null; }
    var b = document.getElementById('bA'); if (b) b.classList.toggle('on', AUTO);
    var t = document.getElementById('h_auto'); if (t) t.style.display = AUTO ? 'block' : 'none';
    return AUTO;
  }
  function stepPatrol(dt) {
    if (!PC) return;
    stepCar(PC, dt);
    var dh = PC.h - P.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    P.x = PC.x; P.z = PC.z; P.y = PC.y || 0; P.h += dh * Math.min(1, dt * 11); P.v = PC.v; P.steer = 0; P.info = roadAt(P.x, P.z, P.y);
    player.position.set(P.x, 0.02 + P.y, P.z); player.rotation.y = P.h;
  }
  function wantsControl() { return keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight || keys.w || keys.s || keys.a || keys.d || keys[' '] || inputs.thr || inputs.brk || inputs.st; }

  // ---------------------------------------------------------------- 플레이어
  function placePlayer() {
    var best = null, bd = 1e9;
    // 입체 교차가 있는 구역은 다리로 올라가는 고속도로에서 시작한다(인터체인지가 바로 보이게)
    LINKS.forEach(function (L) { if (!L.elev || L.lanes < 3 || !L.laneC) return; for (var i = 2; i < L.N - 2; i += 2) { var s = i * L.step, h = L.yAt(s); if (h < 0.4 || h > 1.6 || L.yAt(s + 15) <= h + 0.2) continue; var p = L.pts[i], d = Math.hypot(p.x, p.z); if (d < bd && d < BOX) { bd = d; best = { L: L, s: s }; } } });
    if (!best) LINKS.forEach(function (L) { if (L.lanes < 3 || L.len < 60 || L.elev) return; for (var i = 2; i < L.N - 2; i += 2) { var p = L.pts[i], d = Math.hypot(p.x, p.z + 40); if (d < bd) { bd = d; best = { L: L, s: i * L.step }; } } });
    var a = best.L.at(best.s), o = laneOff(best.L, Math.min(best.L.elev ? 2 : 1, best.L.lanes - 1), best.s);
    P.x = a.x - a.tz * o; P.z = a.z + a.tx * o; P.h = Math.atan2(a.tx, a.tz); P.v = 0; P.steer = 0; P.y = best.L.yAt(best.s);
    if (player) { player.position.set(P.x, 0.02 + P.y, P.z); player.rotation.set(0, P.h, 0); }
  }
  function stepPlayer(dt) {
    var thr = clamp(inputs.thr + (keys.ArrowUp || keys.w ? 1 : 0), 0, 1), brk = clamp(inputs.brk + (keys.ArrowDown || keys.s ? 1 : 0), 0, 1), hb = keys[' '] ? 1 : 0;
    var stI = clamp(inputs.st + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), -1, 1);
    var info = roadAt(P.x, P.z, P.y), on = !!info || P.y > 1.3, vmax = on ? 40 : 9;
    var acc = 0;
    if (thr) acc += 5.6 * (1 - Math.max(0, P.v) / 46) * thr;
    if (brk) { if (P.v > 0.6) acc -= 10; else acc -= 3.2; }
    if (hb) acc -= P.v > 0 ? 12 : -12;
    acc -= 0.0024 * P.v * Math.abs(P.v) + Math.sign(P.v) * 0.2;
    if (!on) acc -= P.v * 0.9;
    var vOld = P.v; P.v += acc * dt;
    if (!brk && !thr && Math.abs(P.v) < 0.15) P.v = 0;
    if (brk && !thr && vOld <= 0.01 && P.v < 0) P.v = Math.max(P.v, -7);
    else if (brk && P.v < 0 && vOld > 0) P.v = 0;
    if (P.v > vmax) P.v += (vmax - P.v) * Math.min(1, dt * 3);
    var maxSt = 0.56 / (1 + Math.abs(P.v) / 8);
    P.steer += (stI * maxSt - P.steer) * Math.min(1, dt * 7);
    var x0 = P.x, z0 = P.z, h0 = P.h;
    P.h -= P.v / 2.9 * Math.tan(P.steer) * dt;
    P.x += Math.sin(P.h) * P.v * dt; P.z += Math.cos(P.h) * P.v * dt;
    // 건물 충돌 — 앞·뒤·중앙 세 점
    var fx = Math.sin(P.h), fz = Math.cos(P.h);
    if (inBuilding(P.x, P.z) || inBuilding(P.x + fx * 2.3, P.z + fz * 2.3) || inBuilding(P.x - fx * 2.3, P.z - fz * 2.3)) { P.x = x0; P.z = z0; P.h = h0; P.v *= -0.25; TGN.hit = (TGN.hit || 0) + 1; }
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i], dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz);
      if (d < 2.4 && Math.abs((c.y || 0) - P.y) < 2) { var nx = dx / (d || 1), nz = dz / (d || 1); P.x -= nx * (2.4 - d); P.z -= nz * (2.4 - d); P.v *= 0.5; TGN.hit = (TGN.hit || 0) + 1; }
    }
    var fl = floorAt(P.x, P.z, P.y);
    if (fl === null) { P.x = x0; P.z = z0; P.h = h0; P.v *= 0.6; fl = P.y; TGN.rail = (TGN.rail || 0) + 1; }   // 다리 난간
    var slope = (fl - P.y) / Math.max(0.2, Math.abs(P.v) * dt); P.y = fl;
    player.position.set(P.x, 0.02 + P.y, P.z); player.rotation.y = P.h; player.rotation.x = -Math.atan(clamp(slope, -0.1, 0.1));
    P.info = info;
  }

  // ---------------------------------------------------------------- 카메라 · HUD
  function updateCamera(dt) {
    var fx = Math.sin(P.h), fz = Math.cos(P.h);
    if (TGN.camHook && TGN.camHook(dt, camera)) return;
    if (TGN.fsd && TGN.fsd.cam(dt, camera)) return;
    var py = P.y || 0;
    if (view === 'top') { camera.position.set(P.x, 260 + py, P.z + 0.01); camera.up.set(0, 0, -1); camera.lookAt(P.x, py, P.z); return; }
    camera.up.set(0, 1, 0);
    var k = Math.min(1, dt * 5), tx = P.x - fx * 9.5, tz = P.z - fz * 9.5, ty = py + 4.4 + Math.abs(P.v) * 0.04;
    if (!camera.userData.init) { camera.position.set(tx, ty, tz); camera.userData.init = true; }
    camera.position.x += (tx - camera.position.x) * k; camera.position.y += (ty - camera.position.y) * k; camera.position.z += (tz - camera.position.z) * k;
    camera.lookAt(P.x + fx * 6, py + 1.4, P.z + fz * 6);
  }
  function updateHud() {
    if (!hud.speed) return;
    hud.speed.textContent = Math.round(Math.abs(P.v) * 3.6);
    var i = P.info;
    hud.road.textContent = i ? (i.L ? (i.L.name || '이름 없는 길') : (i.name || '교차로')) : '도로 밖';
    var lim = i && i.L && !i.L.alley ? i.L.limit : 0; hud.limit.textContent = lim ? lim : '–';
    hud.sub.textContent = i && i.L ? (i.L.alley ? '골목 · ' + (i.L.mate ? '양방향' : '일방통행') : '편도 ' + i.L.lanes + '차로' + (i.L.partnerSide ? ' · 상·하행 분리' : ' · 일방')) : (i ? (i.area ? '' : '교차로 안') : '도로 밖 — 느려진다');
    hud.over.style.display = (lim && Math.abs(P.v) * 3.6 > lim + 1) ? 'block' : 'none';
  }

  // ---------------------------------------------------------------- 시작
  function setupInput() {
    window.addEventListener('keydown', function (e) { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; if (e.key === 'v' || e.key === 'V') toggleView(); if (e.key === 'r' || e.key === 'R') placePlayer(); if (e.key === 'a' && !e.repeat && false) {} if (e.key === 'g' || e.key === 'G') setAuto(!AUTO); if (e.key.indexOf('Arrow') === 0 || e.key === ' ') e.preventDefault(); });
    window.addEventListener('keyup', function (e) { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
    function bind(id, fn) {
      var el = document.getElementById(id); if (!el) return;
      function on(e) { e.preventDefault(); fn(true); el.classList.add('on'); } function off(e) { e.preventDefault(); fn(false); el.classList.remove('on'); }
      el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off, { passive: false }); el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', function (e) { if (el.classList.contains('on')) off(e); });
    }
    bind('bL', function (v) { inputs.st = v ? -1 : (inputs.st === -1 ? 0 : inputs.st); });
    bind('bR', function (v) { inputs.st = v ? 1 : (inputs.st === 1 ? 0 : inputs.st); });
    bind('bG', function (v) { inputs.thr = v ? 1 : 0; });
    bind('bB', function (v) { inputs.brk = v ? 1 : 0; });
    var vb = document.getElementById('bV'); if (vb) vb.addEventListener('click', toggleView);
    var ab = document.getElementById('bA'); if (ab) ab.addEventListener('click', function () { setAuto(!AUTO); });
    var rb = document.getElementById('bRe'); if (rb) rb.addEventListener('click', placePlayer);
  }
  function toggleView() { view = view === 'chase' ? 'top' : 'chase'; camera.userData.init = false; }
  function step(dt) {
    simT += dt;
    if (AUTO && wantsControl() && !TGN.dutyLock) setAuto(false);
    if (TGN.duty && TGN.duty.paused && TGN.duty.paused()) return;
    if (TGN.cop && TGN.cop.paused && TGN.cop.paused()) return;
    if (TGN.show && TGN.show.active && TGN.show.frozen()) { TGN.show.update(dt); return; }
    if (TGN.scripted) { /* 근무 시연이 순찰차를 직접 움직인다 */ } else if (AUTO) stepPatrol(dt); else stepPlayer(dt);
    if (TGN.duty && TGN.duty.active) TGN.duty.update(dt);
    if (TGN.cop && TGN.cop.active) TGN.cop.update(dt);
    if (TGN.show && TGN.show.active) TGN.show.update(dt);
    if (TGN.fsd) TGN.fsd.step(dt);
    for (var i = cars.length - 1; i >= 0; i--) { stepCar(cars[i], dt); if (cars[i].dead || Math.hypot(cars[i].x - P.x, cars[i].z - P.z) > 700) removeCar(cars[i]); }
    if (cars.length < TGN.carTarget && rnd() < 0.5) spawnCar();
    if (TGN.blink) TGN.blink.update(dt);
    if (MK) TGN.Marks.update();
    if (SK) SK.focus(P.x, P.z); else if (sunLight) { sunLight.position.set(P.x + 60, 110, P.z + 40); sunLight.target.position.set(P.x, 0, P.z); sunLight.target.updateMatrixWorld(); }
  }
  TGN.step = function (sec) { var n = Math.ceil(sec / 0.05); for (var i = 0; i < n; i++) step(sec / n); };
  TGN.state = function () { return { P: P, cars: cars, links: LINKS.length, nodes: Object.keys(NODES).length, clusters: CLUSTERS.length, view: view, simT: simT }; };
  TGN.roadAt = roadAt; TGN.player = function () { return P; }; TGN.setView = function (v) { view = v; camera.userData.init = false; };
  TGN.setPlayer = function (x, z, h, y) { P.x = x; P.z = z; P.h = h || 0; P.v = 0; P.y = y || 0; };
  TGN.render = function () { updateCamera(0.2); if (TGN.fsd) TGN.fsd.draw(0.2); if (SK) SK.frame(camera); renderer.render(scene, camera); updateHud(); };
  TGN.links = function () { return LINKS; }; TGN.nodes = function () { return NODES; }; TGN.clusters = function () { return CLUSTERS; };
  TGN.carTarget = 48;
  TGN.setAuto = setAuto; TGN.auto = function () { return AUTO; }; TGN.patrol = function () { return PC; }; TGN.obst = OBST; TGN.planRoute = planRoute; TGN.laneOff = laneOff; TGN.edgeOff = edgeOff; TGN.edgeFree = edgeFree; TGN.carMesh = carMesh;
  TGN.scene = function () { return scene; }; TGN.camera = function () { return camera; }; TGN.playerMesh = function () { return player; }; TGN.cars = function () { return cars; }; TGN.sun = function () { return sunLight; };
  TGN.makePatrol = makePatrol; TGN.stepCar = stepCar; TGN.laneClear = laneClear; TGN.removeCar = removeCar; TGN.rnd = rnd; TGN.placePlayer = placePlayer;
  TGN._h = { GB: GB, vtx: vtx, tri: tri, hex: hex, toMesh: toMesh, inPoly: inPoly, sigState: sigState, LANE_W: LANE_W, CELL: CELL,
    get LINKS() { return LINKS; }, get NODES() { return NODES; }, get CLUSTERS() { return CLUSTERS; }, get hash() { return hash; } };

  function init(netD, bldD, mkD, alD) {
    var canvas = document.getElementById('c');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: /[?&]test=1/.test(location.search) });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9c7e6); scene.fog = new THREE.Fog(0xb8cfe6, 220, 900);
    camera = new THREE.PerspectiveCamera(62, 1, 0.5, 1800);
    if (SK) { SK.open(renderer, scene, camera, false, 'ontouchstart' in window); SK.net = true; SK.look('clear'); }
    else scene.add(new THREE.HemisphereLight(0xdfe9f5, 0x6c6f62, 0.8));
    if (!SK && TG.EnvMap && TG.EnvMap.init(renderer)) { var envT = TG.EnvMap.get('net', 0x6fa3e0, 0xdfeaf6, 0x7f866f); if (envT) scene.environment = envT; }   // 하늘이 차체·유리에 비친다(파일 0)
    sunLight = new THREE.DirectionalLight(0xfff2dc, 0.7); sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048); var sc = sunLight.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 320; sunLight.shadow.bias = -0.0006;
    if (SK) sunLight = SK.L.sun; else { scene.add(sunLight); scene.add(sunLight.target); }
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 40, 40), SK ? SK.lot() : new THREE.MeshLambertMaterial({ color: 0x7f866f }));
    ground.rotation.x = -Math.PI / 2; if (SK) { ground.updateMatrix(); ground.matrixAutoUpdate = false; } ground.receiveShadow = true; scene.add(ground); TGN.ground = ground;
    BOX = netD.box || 1e9;
    prep(netD, alD); buildClusters(); buildHash();
    if (mkD && TGN.Marks) { TGN.Marks.load(mkD, TGN._h); TGN.Marks.prepare(); MK = true; }
    buildRoads(); buildBuildings(bldD);
    if (MK && TGN.Marks.hasArea) { TGN.Marks.surfaces(scene); TGN.Marks.fitLanes(); }
    if (MK) { TGN.Marks.draw(scene); TGN.Marks.signals(scene); log('노면 표시(T-GIS) — ' + JSON.stringify(TGN.Marks.stats)); }
    if (SK) {   // 빈터의 나무(그림): 길·건물에서 떨어진 자리만
      var tb = [1e9, -1e9, 1e9, -1e9]; LINKS.forEach(function (L) { [0, 0.5, 1].forEach(function (f) { var q = L.at(L.len * f); tb[0] = Math.min(tb[0], q.x); tb[1] = Math.max(tb[1], q.x); tb[2] = Math.min(tb[2], q.z); tb[3] = Math.max(tb[3], q.z); }); });
      TGN.trees = SK.netTrees(tb, function (x, z) { for (var a = 0; a < 9; a++) { var X = x + (a % 3 - 1) * 3.4, Z = z + (Math.floor(a / 3) - 1) * 3.4; if (roadAt(X, Z) || inBuilding(X, Z)) return true; if (lowRoadUnder && a === 4 && LINKS.some(function (L) { return L.elev && Math.abs(L.at(L.len / 2).x - X) < L.len / 2 + 12 && Math.abs(L.at(L.len / 2).z - Z) < L.len / 2 + 12; })) return true; } return MK && TGN.Marks.hasArea && [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]].some(function (o) { return TGN.Marks.onRoad(x + o[0], z + o[1]); }); });
    }
    player = carMesh('police', 0xf6f7f9); scene.add(player);
    placePlayer(); setupInput();
    ['speed', 'road', 'limit', 'sub', 'over'].forEach(function (k) { hud[k] = document.getElementById('h_' + k); });
    function resize() { var w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    window.addEventListener('resize', resize); resize();
    for (var i = 0; i < TGN.carTarget; i++) spawnCar();
    TGN.ready = true; log('준비 — 링크 ' + LINKS.length + ' · 노드 ' + Object.keys(NODES).length + ' · 차 ' + cars.length);
    var last = performance.now(), noLoop = /[?&]test=1/.test(location.search);
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!noLoop) { for (var kk = 0, K = TGN.timeK || 1; kk < K; kk++) step(dt); updateCamera(dt); if (TGN.fsd) TGN.fsd.draw(dt); if (SK) SK.frame(camera); renderer.render(scene, camera); updateHud(); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    var ld = document.getElementById('loading'); if (ld) ld.style.display = 'none';
  }
  TGN.boot = function () {
    var AREAS = { 'seocho': 'seocho-net', 'seocho-ic': 'net-seocho-ic', 'banpo-ic': 'net-banpo-ic' };
    var q = /[?&]area=([\w-]+)/.exec(location.search), area = q && AREAS[q[1]] ? q[1] : 'seocho', base = 'data/maps/' + AREAS[area];
    TGN.area = area;
    var sel = document.getElementById('area');
    if (sel) { sel.value = area; sel.addEventListener('change', function () { location.search = '?area=' + sel.value; }); }
    Promise.all([fetch(base + '.json').then(function (r) { return r.json(); }), fetch(base + '-buildings.json').then(function (r) { return r.json(); }),
      fetch(base + '-marks.json').then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch(base + '-alleys.json').then(function (r) { return r.json(); }).catch(function () { return null; })])
      .then(function (a) { init(a[0], a[1], a[2], a[3]); if (TGN.fsd) TGN.fsd.init(); if (TGN.cop) TGN.cop.load(); if (TGN.show) TGN.show.load(); if (area !== 'seocho') { var dbx = document.getElementById('bD'); if (dbx) dbx.style.display = 'none'; } if (TGN.duty) { TGN.duty.load(); var db = document.getElementById('bD'); if (db) db.addEventListener('click', function () { if (TGN.duty.active) TGN.duty.stop(); else TGN.duty.start(); }); if (/[?&]duty=1/.test(location.search)) setTimeout(function () { TGN.duty.start(); }, 400); } })
      .catch(function (e) { log('실패: ' + e.message); var ld = document.getElementById('loading'); if (ld) ld.textContent = '불러오지 못했습니다 — ' + e.message; });
  };
})();
