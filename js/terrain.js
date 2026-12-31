// 지형·교외·순환 고속도로.
//  - 지형: 높이 함수 hBase(x,z) = 구릉 + 산 봉우리 + 동쪽 바다 + 도시 평탄화. 강(river)은 따로 더해 다리 밑을 판다.
//  - 도로(링크): 스플라인 샘플 4m 간격. 종류: ring(순환 고속도로 3차로·1차로 버스전용, 닫힌 고리) / connE(도시 동쪽 출구 ↔ 링 동쪽, 교외 굽은 길)
//    / connN(도시 북쪽 출구 ↔ 링 북쪽, 진입로) / 램프 4개(각 접속부 진입·진출, 일방통행). 램프는 우회전으로만 이어져 평면 교차가 없다.
//  - 방향 A = 샘플 증가 방향. 링 A 는 시계 방향(안쪽 차로), B 는 바깥 차로. 접속부는 A 방향에만 붙는다(한 번 올라타면 계속 돈다).
TG.buildTerrain = function (scene, city, cfg) {
  var STEP = cfg.LINK_STEP;
  function hash(ix, iz) { var n = (ix * 374761393 + iz * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }
  function sm(t) { return t * t * (3 - 2 * t); }
  function noise(x, z) {
    var ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    var a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1), u = sm(fx), v = sm(fz);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  function fbm(x, z) { return noise(x, z) * 0.6 + noise(x * 2.1 + 7, z * 2.1 + 3) * 0.28 + noise(x * 4.3 + 1, z * 4.3 + 9) * 0.12; }
  function sstep(a, b, x) { var t = TG.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  var PEAKS = [[-250, -720, 190, 320], [420, -880, 230, 360], [1050, -600, 170, 300], [-700, -100, 170, 300], [-680, 520, 130, 240],
               [300, 1000, 170, 300], [950, 950, 140, 260], [-350, 950, 120, 240], [1200, 300, 90, 200]];
  // 🗺 평지 상자·바닷가(v0.10.35) — 종전 값(−70~390 · 바닷가 x≈830)은 **축약 지도(격자 0~320)** 에 맞춘 것이다.
  //  1 unit = 1 m 인 정밀 지도(격자 x 97~863 · z 106~780)에서는 도시 동쪽·남쪽 절반이 **산악 지형**이 되고
  //  (봉우리 계산상 남동쪽 모퉁이에 약 59m 언덕) 바닷가가 도시 안으로 들어와 **서초중앙로 근처가 바다**였다(실측).
  //  지난 판에 「물 위 9동 · 비탈 7동」이라며 뺀 실제 건물이 바로 이것 때문이었다 — 서초동에는 바다도 산도 없다.
  //  **정밀 지도에서만** 상자를 실제 격자 + 건물이 뻗은 여백(120m)으로 넓히고 바닷가를 순환도로 바깥으로 민다.
  //  축약 지도(기본·트윈)는 값이 그대로다 — 회귀 0.
  var FLAT = { x0: -70, x1: 390, z0: -70, z1: 390 }, SHORE_SHIFT = 0;
  if (TG.MAP && TG.MAP.scale1to1 && city && city.xs && city.zs) {
    var gx0 = city.xs[0], gx1 = city.xs[city.xs.length - 1], gz0 = city.zs[0], gz1 = city.zs[city.zs.length - 1];
    FLAT = { x0: gx0 - 120, x1: gx1 + 120, z0: gz0 - 120, z1: gz1 + 120 };
    {   // (v0.10.42) 서초구 1:1 전역: 둘레도 도시다 — 순환도로 바깥 300m 까지 평지(가짜 언덕·웅덩이 위로 관문 길이 다리가 되던 것)
      //  (v0.10.166) 격자 1.5km 가 안 되는 실측 지도(서초역 1:1)에도 같이 — 순환도로가 평지 상자 밖의 가짜 산(축약 지도용 봉우리) 위로 높이 112m 까지 올라가 차가 못 올라갔다
      var HXf = (gx1 - gx0) / 2, HZf = (gz1 - gz0) / 2, cxf = (gx0 + gx1) / 2, czf = (gz0 + gz1) / 2;
      var RAf = Math.max(440, HXf * 1.35 + 160, HXf * 1.5 + 100), RBf = Math.max(420, HZf * 1.35 + 160, HZf * 1.5 + 100);
      FLAT = { x0: cxf - RAf - 300, x1: cxf + RAf + 300, z0: czf - RBf - 300, z1: czf + RBf + 300 };
    }
    var ringE = (gx0 + gx1) / 2 + Math.max(440, Math.round((gx1 - gx0) / 2 * 1.35 + 160), Math.round((gx1 - gx0) / 2 * 1.5 + 100));   // 순환도로 동쪽 끝(같은 규칙 — 아래 RA)
    SHORE_SHIFT = Math.max(0, ringE + 180 - 830);
  }
  function shoreX(z) { return 830 + SHORE_SHIFT + 40 * Math.sin(z / 170); }
  function hBase(x, z) {
    var h = fbm(x / 260, z / 260) * 11 - 3;
    var m = 0;
    for (var i = 0; i < PEAKS.length; i++) { var p = PEAKS[i], dx = (x - p[0]) / p[3], dz = (z - p[1]) / p[3]; m += p[2] * Math.exp(-(dx * dx + dz * dz) * 1.6); }
    h += m * (0.85 + 0.3 * fbm(x / 90, z / 90));
    var ts = sstep(shoreX(z) - 70, shoreX(z) + 40, x);
    h = h * (1 - ts) + (-6) * ts;
    var ddx = Math.max(FLAT.x0 - x, x - FLAT.x1, 0), ddz = Math.max(FLAT.z0 - z, z - FLAT.z1, 0);   // 도시 평탄화 상자(위 FLAT)
    h *= sstep(0, 90, Math.hypot(ddx, ddz));
    return h * sstep(52, 130, Math.abs(z - riverZ(x)));   // 한강 둔치: 강 양옆 52m 는 평지, 130m 까지 완만히 언덕으로
  }
  // 한강(축약): 도시 북쪽을 동서로 흐른다. **반포대교(반포대로) · 한남대교(강남대로) · 동작대교(동작대로)**
  // 세 다리가 건너고, 건너면 올림픽대로(링 북쪽 호)에 붙어 순환도로로 이어진다 — 길이 끝나지 않는다(소유자 설계).
  function riverZ(x) { return -112 + 18 * Math.sin(x / 230 + 0.6); }   // 도시(z 0) 와 올림픽대로(z 약 -245) 사이
  function riverX(z) { return 99999; }
  // 양재천(축약): 도시 남쪽(남부순환로 아래)을 동서로 흐르는 얕은 하천. 경부고속도로·양재IC·수서IC 연결로가 다리로 건넌다. 비가 오면 setFlood 로 수위가 올라 산책로가 잠긴다.
  // 자리는 **지도의 격자 남쪽 끝에서 잰다** — z 356 에 못 박아 두면 격자가 더 남쪽까지 내려간 지도에서
  // 하천 도랑(−2.8m)이 **도로 밑을 판다**. 서초구 실측 간격 지도(남부순환로 z 364.6)에서 실제로 그랬고,
  // 반포대로를 달리던 순찰차가 2.9m 아래로 빠졌다가 솟구쳤다(소유자 실기 2026-09-12 · 포장 위 2,755점이 −2.8m).
  // 필요한 여유 = 보도 바깥선 + 도랑 가장자리 17m + 사행 5m + 2m.
  var YJ_Z = (function () {
    var last = city.zs.length - 1, edge = city.sideOff ? city.sideOff('h', last) : 20;
    return Math.max(356, city.zs[last] + edge + 24);
  })();
  function yjZ(x) { return YJ_Z + 5 * Math.sin(x / 120); }
  function river(x, z) {
    var d = Math.abs(z - riverZ(x)), rv = -4.6 * (1 - sstep(44, 62, d));   // 한강: 반폭 44m(가장자리 62m) — 전 24/34
    var d2 = Math.abs(z - yjZ(x)); rv += -2.8 * (1 - sstep(11, 17, d2)) * sstep(-90, -50, x) * (1 - sstep(390, 430, x));   // 양재천: 반폭 11m(가장자리 17m)
    return rv;
  }
  var flood = false;   // 강우 침수(수위 +1.2m): 양재천 산책로·한강 둔치가 물에 잠기고 잠수교가 통제된다

  // ---------- 링크 빌더 ----------
  var links = [], walls = [];
  function cr(p0, p1, p2, p3, t) { var t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
  // CP: 제어점 배열. closed 면 고리. kind: 'highway'|'suburb'|'ramp'|'onramp'|'offramp'
  function buildLink(id, CP, kind, closed) {
    var fine = [], n = CP.length;
    function at(i) { return closed ? CP[((i % n) + n) % n] : CP[TG.clamp(i, 0, n - 1)]; }
    var segs = closed ? n : n - 1;
    for (var i = 0; i < segs; i++) for (var k = 0; k < 24; k++) {
      var t = k / 24, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
      fine.push([cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t)]);
    }
    if (!closed) fine.push([CP[n - 1][0], CP[n - 1][1]]); else fine.push([CP[0][0], CP[0][1]]);
    var pts = [], acc = 0, s = 0;
    pts.push({ x: fine[0][0], z: fine[0][1], s: 0 });
    for (var j = 1; j < fine.length; j++) {
      var dx = fine[j][0] - fine[j - 1][0], dz = fine[j][1] - fine[j - 1][1], dd = Math.hypot(dx, dz), from = 0;
      while (dd > 0 && acc + (dd - from) >= STEP) {
        var need = STEP - acc, u = (from + need) / dd;
        s += STEP; pts.push({ x: fine[j - 1][0] + dx * u, z: fine[j - 1][1] + dz * u, s: s }); from += need; acc = 0;
      }
      acc += dd - from;
    }
    if (closed && Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].z - pts[0].z) < STEP * 0.6) pts.pop();
    var N = pts.length;
    function P(i) { return closed ? pts[((i % N) + N) % N] : pts[TG.clamp(i, 0, N - 1)]; }
    for (var q = 0; q < N; q++) {
      var a2 = P(q - 1), b2 = P(q + 1), tx = b2.x - a2.x, tz = b2.z - a2.z, tl = Math.hypot(tx, tz) || 1;
      pts[q].tx = tx / tl; pts[q].tz = tz / tl; pts[q].rx = -tz / tl; pts[q].rz = tx / tl; pts[q].hb = hBase(pts[q].x, pts[q].z);
    }
    for (var pass = 0; pass < 3; pass++) {
      var out = [];
      for (var q2 = 0; q2 < N; q2++) { var sum = 0; for (var w = -6; w <= 6; w++) sum += P(q2 + w).hb; out.push(sum / 13); }
      for (var q3 = 0; q3 < N; q3++) pts[q3].hb = out[q3];
    }
    var isHW = kind === 'highway';
    for (var q4 = 0; q4 < N; q4++) {
      var p = pts[q4];
      // 다리 판정은 **물 판정과 같은 기준**으로 한다. 전에는 river < -1.2 만 봐서,
      // 강을 넓히자 물에는 잠기는데 다리로는 잡히지 않는 구간이 18곳 생겼다(도로가 물에 빠진다).
      p.y = Math.max(0, p.hb); p.bridge = (hBase(p.x, p.z) + river(p.x, p.z)) < -0.7; p.kind = kind; p.f = isHW ? 1 : 0;
      p.half = isHW ? cfg.HW_HALF : (kind === 'onramp' || kind === 'offramp') ? 5.8 : kind === 'circuit' ? 7.5 : cfg.ROAD_HALF;
      var p0 = P(q4 - 2), p1 = P(q4 + 2);
      p.kappa = Math.abs(TG.wrapAngle(Math.atan2(p1.tx, p1.tz) - Math.atan2(p0.tx, p0.tz))) / (4 * STEP);
      p.link = null; p.i = q4;
    }
    var link = { id: id, pts: pts, N: N, closed: closed, kind: kind, oneWay: kind === 'onramp' || kind === 'offramp', total: pts[N - 1].s,
                 exitsA: [], exitsB: [], nextA: null, nextB: null, prevA: null, prevB: null, P: P };
    for (var q5 = 0; q5 < N; q5++) pts[q5].link = link;
    links.push(link);
    return link;
  }

  // ---------- 순환 고속도로(타원) + 연결로 + 램프 ----------
  // 순환도로 중심은 **도시 격자의 한가운데**다. 격자를 지도 파일이 정하게 되면서(v0.9.36)
  // 160,160 에 못 박아 두면 실지도에서 도시가 고리 한쪽으로 치우친다. 베타 지도는 값이 같아 변화가 없다.
  var CXC = (city.xs[0] + city.xs[city.xs.length - 1]) / 2, CZC = (city.zs[0] + city.zs[city.zs.length - 1]) / 2;
  // 반지름도 격자를 따라간다(v0.10.31). 440·420 은 **축약 지도(반폭 약 160)** 에 맞춘 값이라,
  //  1 unit = 1 m 인 정밀 지도(반폭 383×337)에서는 고리가 **도시 모퉁이를 파고든다** — 실제 건물 65동이 그 위에 걸쳤다.
  //  격자 반폭 + 160m 를 하한으로 둔다. 축약 지도는 값이 그대로라 변화가 없다(실측: 기본 440·420 · 트윈 440·420).
  var HX = (city.xs[city.xs.length - 1] - city.xs[0]) / 2, HZ = (city.zs[city.zs.length - 1] - city.zs[0]) / 2;
  // (v0.10.38) 반폭 + 160 으로는 1:1 지도의 **모퉁이에서 고리가 20m 옆**을 지났다(타원이라 대각선 쪽이 가장 좁다 — 지도 점검에서 찾음).
  //  반폭 × 1.35 + 160 으로 모퉁이 여유를 130m 넘게 둔다. 축약 지도는 440·420 하한이 이겨 값이 그대로다(기본·트윈 440·420).
  // (v0.10.42) 큰 지도(서초구 1:1 전역 반폭 2150m)에서는 × 1.35 + 160 이 모퉁이를 못 담았다 — 타원이 모퉁이를 지나려면 √2 ≈ 1.41 배가 필요하다
  //  (모퉁이 연결로 강남대로→한남대교 · 동작대로→선암IC 가 되돌아 꺾였다 — 지도 점검). × 1.5 + 100 을 하한으로 더한다(작은 지도는 값 그대로).
  var RA = Math.max(440, Math.round(HX * 1.35 + 160), Math.round(HX * 1.5 + 100)), RB = Math.max(420, Math.round(HZ * 1.35 + 160), Math.round(HZ * 1.5 + 100));
  var ringCP = [];
  for (var th = 0; th < 40; th++) { var ang = th / 40 * Math.PI * 2; ringCP.push([CXC + RA * Math.cos(ang) + Math.sin(ang * 3) * 12, CZC + RB * Math.sin(ang) + Math.cos(ang * 2) * 10]); }
  var ring = buildLink('ring', ringCP, 'highway', true);
  // 링 위 접속점: 동쪽(θ≈0) / 북쪽(θ≈-90°)
  function ringIndexNear(x, z) { var best = 0, bd = 1e18, P = ring.pts; for (var i = 0; i < ring.N; i++) { var a = P[i].x - x, b = P[i].z - z, d = a * a + b * b; if (d < bd) { bd = d; best = i; } } return best; }
  var jE = ringIndexNear(CXC + RA, CZC), jN = ringIndexNear(CXC, CZC - RB);
  var JE = ring.pts[jE], JN = ring.pts[jN];
  // ---------- 인터체인지 8곳: 도시 스텁 8개 → 연결로 → 링(우회전 합류 on / 우회전 진출 off) ----------
  function trimLink(link, start, end) {
    var a = 0, b = link.N - 1, ba = 1e9, bb = 1e9;
    for (var i = 0; i < link.N; i++) { var da = Math.hypot(link.pts[i].x - start[0], link.pts[i].z - start[1]); if (da < ba) { ba = da; a = i; } var db = Math.hypot(link.pts[i].x - end[0], link.pts[i].z - end[1]); if (db < bb) { bb = db; b = i; } }
    link.pts = link.pts.slice(a, b + 1); link.N = link.pts.length;
    // 스플라인이 제자리에서 되돌아 꺾이는 점(앞 점과 STEP 의 60% 미만)은 버린다.
    // 남으면 그 자리에서 노면 사각형이 뒤집혀 **도로가 끊긴 것처럼** 보이고 차가 튕긴다(한남대교 연결로 1곳).
    var keep = [link.pts[0]];
    for (var m = 1; m < link.N; m++) {
      var pv = keep[keep.length - 1], cu = link.pts[m];
      if (m < link.N - 1 && Math.hypot(cu.x - pv.x, cu.z - pv.z) < STEP * 0.6) continue;
      keep.push(cu);
    }
    // (v0.10.42) 끝에서 **거꾸로 가는 점**(앞 두 칸과 반대 방향)도 버린다 — 서초구 1:1 전역 서초IC 연결로의 첫 점이 4m 뒤로 가 있었다(지도 점검 머리핀 1)
    while (keep.length > 4) { var q0 = keep[0], q1 = keep[1], q3 = keep[3]; if ((q1.x - q0.x) * (q3.x - q1.x) + (q1.z - q0.z) * (q3.z - q1.z) < 0) keep.shift(); else break; }
    while (keep.length > 4) { var e0 = keep[keep.length - 1], e1 = keep[keep.length - 2], e3 = keep[keep.length - 4]; if ((e0.x - e1.x) * (e1.x - e3.x) + (e0.z - e1.z) * (e1.z - e3.z) < 0) keep.pop(); else break; }
    if (keep.length !== link.N) {   // 버린 점이 있으면 거리·접선을 실제 좌표로 다시 낸다
      link.pts = keep; link.N = keep.length;
      link.pts[0].s = 0;
      for (m = 1; m < link.N; m++) link.pts[m].s = link.pts[m - 1].s + Math.hypot(link.pts[m].x - link.pts[m - 1].x, link.pts[m].z - link.pts[m - 1].z);
      for (m = 0; m < link.N; m++) {
        var A2 = link.pts[Math.max(0, m - 1)], B2 = link.pts[Math.min(link.N - 1, m + 1)];
        var tx2 = B2.x - A2.x, tz2 = B2.z - A2.z, tl2 = Math.hypot(tx2, tz2) || 1;
        link.pts[m].tx = tx2 / tl2; link.pts[m].tz = tz2 / tl2; link.pts[m].rx = -tz2 / tl2; link.pts[m].rz = tx2 / tl2;
      }
    }
    var s0 = link.pts[0].s;   // 기준을 먼저 떠 둔다 — 루프 안에서 pts[0].s 를 읽으면 첫 번째만 0 이 되고 나머지는 그대로 남는다(오래된 버그)
    for (var k = 0; k < link.N; k++) { link.pts[k].i = k; link.pts[k].s -= s0; }
    link.P = function (i) { return link.pts[TG.clamp(i, 0, link.N - 1)]; };
    link.total = link.pts[link.N - 1].s;
  }
  // 램프: 연결로 A 끝(도시→링) → 링 A 바깥 차로 로 우회전 합류 / 링 A → 연결로 B 로 우회전 진출
  // 링 위의 가장 가까운 점(높이·거리) — 램프 노면을 본선에 맞출 때 쓴다
  function ringNear(x, z) {
    var k = ringIndexNear(x, z), b = null, bd = 1e9;
    for (var d = -3; d <= 3; d++) { var p = ring.P(k + d), dd = Math.hypot(p.x - x, p.z - z); if (dd < bd) { bd = dd; b = p; } }
    return { p: b, d: bd, y: b.y };
  }
  // 램프의 한쪽 끝을 상대 도로 폭까지 넓힌다 — 왕복 8차로(반폭 17m)가 반폭 5.8m 램프로 갑자기 좁아져
  // 이음부 양쪽에 맨땅이 드러나고 차가 포장 밖으로 나갔다(소유자: 「차들이 도로가 아닌 맨땅을 달리고 있어」).
  // 종단 꺾임 완화(양 끝은 고정) — 기울기 구간과 본선 높이 구간이 만나는 자리를 매끄럽게 잇는다
  function smoothY(link) {
    for (var pass = 0; pass < 3; pass++) {
      var out = [];
      for (var i = 0; i < link.N; i++) {
        if (i === 0 || i === link.N - 1) { out.push(link.pts[i].y); continue; }
        var a = link.pts[Math.max(0, i - 2)].y, b = link.pts[i - 1].y, c = link.pts[i].y;
        var d = link.pts[i + 1].y, e = link.pts[Math.min(link.N - 1, i + 2)].y;
        out.push((a + b * 2 + c * 3 + d * 2 + e) / 9);
      }
      for (var k = 0; k < link.N; k++) link.pts[k].y = out[k];
    }
  }
  function taperHalf(link, atStart, wide, len) {
    var TL = len || 44;
    for (var i = 0; i < link.N; i++) {
      var p = link.pts[i], d = atStart ? p.s : (link.total - p.s);
      if (d >= TL) continue;
      var t = d / TL, w = wide * (1 - t) + p.half * t;
      if (w > p.half) p.half = w;
    }
  }
  function ramps(conn, j, tag, split) {
    var J = ring.pts[j];
    var E = conn.pts[conn.N - 1];                            // 연결로의 실제 끝(분기점). 램프는 반드시 이 점에서 시작하고 끝난다
    var tc = [E.tx, E.tz], rc = [-tc[1], tc[0]];
    var LO = cfg.HW_LANES[cfg.HW_LANES.length - 1];
    var SP = Math.max(30, (J.x - E.x) * tc[0] + (J.z - E.z) * tc[1]);   // 분기점 → 링 접속점 실측 거리
    var tR = [J.tx, J.tz];                                   // 링 진행 방향(접선)
    var Rf = Math.max(34, SP - LO);                          // 원호 반지름
    // 분기(Y) 를 실제 도로처럼 만든다 — 소유자(2026-09-16): 「연결 램프가 제대로 구현되어 있지 않음 · 도로와 도로가 제대로 연결되는 램프를 구현하자」.
    // 전에는 램프 **한 개**를 연결로 폭(반폭 17m = 폭 34m)까지 부풀려 이음부를 덮었다 — 그래서 진출로가 부채꼴로 퍼져 보였다(실측 onS/offS 반폭 17).
    // 이제 **진입·진출 두 갈래를 좌우로 벌려** 나란히 세운다. 두 갈래의 폭을 합치면 연결로 폭과 같아서 이음부에 빈 곳이 없고, 갈라지면서 가운데 도류대가 드러난다.
    var RH = 5.8;                                            // 램프 본래 반폭(buildLink)
    var RW = Math.max(RH, E.half / 2);                       // 분기점에서의 램프 반폭
    var OFF = Math.max(0, E.half - RW);                      // 좌우로 벌리는 양
    var sd = (tR[0] * rc[0] + tR[1] * rc[1]) >= 0 ? 1 : -1;  // 링 진행 방향이 연결로 기준 어느 쪽인가(갈래가 서로 엇갈리지 않게)
    // 원호: 분기점 E(방향 tc)에서 링 방향 sgn·tR 으로 90° 돈다. 진입·진출 램프가 같은 점에서 갈라진다.
    function arc(sgn) {
      var T = [E.x + rc[0] * sgn * sd * OFF, E.z + rc[1] * sgn * sd * OFF];   // 갈래는 자기가 도는 쪽에서 시작한다
      var C = [T[0] + tR[0] * sgn * Rf, T[1] + tR[1] * sgn * Rf], out = [];
      for (var k = 0; k <= 4; k++) {
        var th = (k / 4) * Math.PI / 2, cs = Math.cos(th), sn = Math.sin(th);
        out.push([C[0] - tR[0] * sgn * Rf * cs + tc[0] * Rf * sn, C[1] - tR[1] * sgn * Rf * cs + tc[1] * Rf * sn]);
      }
      return out;
    }
    // 원호 끝을 「링 바깥 차로선 위의 실제 점」으로 바꿔 붙인다 — 링이 휘어 있어 계산값과 어긋나면 그 자리에서 꺾인다.
    function ringLane(k) { var p = ring.P(k); return [p.x + p.rx * LO, p.z + p.rz * LO]; }
    // 진입 램프: 분기점 → 원호 → 링과 나란히(가속차로) → 합류
    var aOn = arc(1), Ton = aOn[0];
    var jOn = ringIndexNear(aOn[4][0], aOn[4][1]); aOn[4] = ringLane(jOn);
    var onCP = [[Ton[0] - tc[0] * 34, Ton[1] - tc[1] * 34]].concat(aOn)
      .concat([ringLane(jOn + 6), ringLane(jOn + 14), ringLane(jOn + 22), ringLane(jOn + 28)]);
    var on = buildLink('on' + tag, onCP, 'onramp', false);
    trimLink(on, [Ton[0] - tc[0] * 2.5, Ton[1] - tc[1] * 2.5], ringLane(jOn + 22));   // 분기점보다 2.5m 뒤에서 시작해 연결로 포장과 겹치게 한다(틈 방지)
    // 진출 램프: 링(감속차로) → 원호 → 분기점
    var aOff = arc(-1), Toff = aOff[0];
    var jOff = ringIndexNear(aOff[4][0], aOff[4][1]); aOff[4] = ringLane(jOff);
    var aRev = aOff.slice().reverse();
    var offCP = [ringLane(jOff - 28), ringLane(jOff - 22), ringLane(jOff - 14), ringLane(jOff - 6)]
      .concat(aRev).concat([[Toff[0] - tc[0] * 34, Toff[1] - tc[1] * 34]]);
    var off = buildLink('off' + tag, offCP, 'offramp', false);
    trimLink(off, ringLane(jOff - 22), [Toff[0] - tc[0] * 2.5, Toff[1] - tc[1] * 2.5]);
    on.mergeFrom = 0.55; off.mergeFrom = -1;                 // 안쪽 선을 점선으로 바꾸는 지점(합류·분기 구간)
    // 노면 높이 이음: 링 포장 안에 드는 구간은 링 높이 그대로, 나머지는 분기점 높이까지 일정 기울기로 잇는다.
    // 전에는 링크마다 지형을 따로 완만화해 합류부에 1~2.4m 턱이 있었다(소유자: 「매끈하게 연결되어야 하는데 턱이 있고」).
    var HH = cfg.HW_HALF + 2.5, y0 = E.y + 0.02, i, q;
    var iR = on.N;
    for (i = 0; i < on.N; i++) { q = ringNear(on.pts[i].x, on.pts[i].z); if (q.d <= HH) { if (iR === on.N) iR = i; on.pts[i].y = q.y; } }
    if (iR > 0) { var y1 = on.pts[Math.min(iR, on.N - 1)].y, s1 = Math.max(1e-3, on.pts[Math.min(iR, on.N - 1)].s);
      for (i = 0; i < Math.min(iR, on.N); i++) on.pts[i].y = y0 + (y1 - y0) * (on.pts[i].s / s1); }
    var iC = -1;
    for (i = 0; i < off.N; i++) { q = ringNear(off.pts[i].x, off.pts[i].z); if (q.d <= HH) { iC = i; off.pts[i].y = q.y; } }
    var i0 = Math.max(iC, 0), yA = off.pts[i0].y, sA = off.pts[i0].s, sT = Math.max(1e-3, off.total - sA);
    for (i = i0 + 1; i < off.N; i++) off.pts[i].y = yA + (y0 - yA) * ((off.pts[i].s - sA) / sT);
    smoothY(on); smoothY(off);
    taperHalf(on, true, RW, Math.min(60, on.total * 0.35)); taperHalf(off, false, RW, Math.min(60, off.total * 0.35));   // 분기점 쪽만 조금 넓혀 이음부를 덮는다(전에는 연결로 폭까지 부풀렸다)
    conn.splitEnd = true;          // 끝이 램프 분기점이다(난간을 세우지 않는 구간)
    var connEndIdx = conn.N - 1;   // 연결로 끝 = 램프 분기점
    conn.nextA = { link: on, index: 0, lane: 0, joinIndex: connEndIdx };
    on.nextA = { link: ring, index: ((jOn + 22) % ring.N + ring.N) % ring.N, merge: true };
    ring.exitsA.push({ atIndex: ((jOff - 22) % ring.N + ring.N) % ring.N, decideIndex: ((jOff - 46) % ring.N + ring.N) % ring.N, link: off });
    off.nextA = { link: conn, index: connEndIdx, dirA: false };
    // 분기점 너머는 램프·링 지형이 이어져(heightAt 이 링 높이로 올라감) 직진해도 빠지지 않는다 — 차단벽 없음
    return { on: on, off: off };
  }
  // IC 정의: 도시 노드 + 나가는 방향 + 링 각도(θ, x=cos·z=sin). 연결로 끝은 링 접속점 15m 안쪽에서 방사 방향으로 닿는다.
  var ICS = [
    { tag: 'E',  node: [4, 2], dir: 1, th: 0,    kind: 'suburb', via: [[420, 150], [455, 176]] },
    { tag: 'N',  node: [2, 0], dir: 2, th: -90,  kind: 'ramp',   via: [[162, -80], [150, -140], [158, -200]] },
    { tag: 'S',  node: [2, 4], dir: 0, th: 90,   kind: 'highway', via: [[150, 405], [172, 440]] },   // 경부고속도로: 편도 3차로 + 1차로 버스전용(다인승)
    { tag: 'W',  node: [0, 2], dir: 3, th: 180,  kind: 'suburb', via: [[-100, 150], [-140, 172]] },
    { tag: 'NE', node: [4, 0], dir: 2, th: -45,  kind: 'suburb', via: [[330, -60], [380, -100]] },
    { tag: 'NW', node: [0, 0], dir: 2, th: -135, kind: 'suburb', via: [[-10, -60], [-70, -100]] },
    { tag: 'SE', node: [4, 4], dir: 0, th: 45,   kind: 'suburb', via: [[330, 380], [380, 420]] },
    { tag: 'SW', node: [0, 4], dir: 0, th: 135,  kind: 'suburb', via: [[-10, 380], [-70, 420]] },
  ];
  var conns = [], ramps_ = {};
  ICS.forEach(function (ic) {
    // IC 자리는 5×5 격자를 전제로 적혀 있다. **격자가 작은 지도**(1:1 정밀 구역 등)에서는 그 자리가 없다.
    //  건너뛰면 conns 의 순서가 밀려 뒤에서 이름을 붙이는 줄이 깨진다 — 그래서 **격자 안으로 당겨 쓴다**.
    //  지도 하나가 작다고 게임이 죽으면 안 된다(v0.9.36 과 같은 규칙).
    // (v0.10.38) 끝으로 당기면(min) 3×3 에서 동·서·남·북 IC 가 **모퉁이**로 몰려 모퉁이 IC 와 겹쳤다 — 5×5 의 자리를 격자 크기로 **비례**해 옮긴다(5×5 는 그대로)
    var ni = Math.round(ic.node[0] * (city.nodes.length - 1) / 4);
    var nj = Math.round(ic.node[1] * (city.nodes[0].length - 1) / 4);
    var node = city.nodes[ni][nj], dv = TG.DIR_VEC[ic.dir], half = city.crossHalf(node, ic.dir);   // 도로 폭에 맞춰 교차로 상자 밖에서 시작(고정값이면 넓은 도로에서 연결부가 꺾였다)
    var start = [node.x + dv[0] * city.EXT, node.z + dv[1] * city.EXT];   // 스텁 끝 = 연결로 시작(city.EXT 로 통일해 정확히 맞물린다)
    var a = ic.th * Math.PI / 180, j = ringIndexNear(CXC + RA * Math.cos(a), CZC + RB * Math.sin(a));
    // (v0.10.38) 1:1 정밀 지도: 모퉁이 IC 가 45° 자리로 가면 모퉁이에서 고리까지가 짧아 **되돌아 꺾였다**(반경 7.6~8.6m).
    //  그 지도에서는 스텁이 나가는 방향으로 **곧게 나가 고리와 만나는 자리**에 붙인다(타원과 반직선의 교점).
    var S1 = !!(TG.MAP && TG.MAP.scale1to1);
    if (S1) {
      var px0 = (start[0] - CXC) / RA, pz0 = (start[1] - CZC) / RB, dx0 = dv[0] / RA, dz0 = dv[1] / RB;
      var qa = dx0 * dx0 + dz0 * dz0, qb = 2 * (px0 * dx0 + pz0 * dz0), qc = px0 * px0 + pz0 * pz0 - 1;
      var tR = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa);
      j = ringIndexNear(start[0] + dv[0] * tR, start[1] + dv[1] * tR);
    }
    var J = ring.pts[j];
    var rad = [J.x - CXC, J.z - CZC], rl = Math.hypot(rad[0], rad[1]) || 1; rad = [rad[0] / rl, rad[1] / rl];
    var end = [J.x - rad[0] * 15, J.z - rad[1] * 15];
    if (S1) { rad = [dv[0], dv[1]]; end = [J.x - rad[0] * 15, J.z - rad[1] * 15]; }   // 1:1: 고리에 **나가던 방향 그대로** 닿는다(방사 방향으로 틀면 모퉁이 IC 에서 S자가 생겼다)
    // 도시에서 곧게 나가는 길이는 첫 경유점까지 거리의 절반까지만(고정 45m 면 경유점을 지나쳐 스플라인이 꺾인다 — 차가 튕겨 나가던 원인)
    // 경유점은 **기본 지도(격자 0~320 · 링 중심 160,160) 기준 좌표**다. 다른 지도에서는 격자와 링이 옮겨 가므로
    // 경유점도 따라 옮긴다 — 도시 쪽 경유점은 이 교차로가 옮긴 만큼, 링 쪽 경유점은 링 중심이 옮긴 만큼 섞어서.
    // 옮기지 않으면 디지털 트윈(남쪽 끝 364.6)에서 선암IC·양재IC 경유점이 연결로 **시작점 뒤**에 놓여
    // 연결로가 출발하자마자 되돌아 꺾였다(머리핀) — 되돌아온 도로 위에 안내 갠트리·다리 난간이 섰다(2026-09-17 전체 점검).
    //  (v0.10.38) 기준 지도에서 이 IC 교차로 자리는 80 × 노드번호다(전엔 320 × 노드 ÷ (격자−1) — 3×3 에서 두 배로 틀렸다).
    //  링 쪽은 링 중심이 옮긴 만큼에 **링이 커진 비율**(RA/440 · RB/420)을 곱한다 — 1:1 지도에서는 고리가 1.5배라 경유점이 도시 안에 남아 연결로가 되돌아 꺾였다.
    //  기준·트윈 지도는 비율이 1 이라 종전 식과 같은 값이다.
    var bx = 80 * ic.node[0] + dv[0] * city.EXT, bz = 80 * ic.node[1] + dv[1] * city.EXT;
    var nsx = start[0] - bx, nsz = start[1] - bz, SXR = RA / 440, SZR = RB / 420, nv = ic.via.length;
    var via = ic.via.map(function (v, k) { var w = (k + 1) / (nv + 1), rx0 = CXC + (v[0] - 160) * SXR, rz0 = CZC + (v[1] - 160) * SZR; return [(v[0] + nsx) * (1 - w) + rx0 * w, (v[1] + nsz) * (1 - w) + rz0 * w]; });
    if (S1) via = [[(start[0] + end[0]) / 2 + dv[0] * 10, (start[1] + end[1]) / 2 + dv[1] * 10]];   // 1:1: 곧게 — 가운데 한 점만(스텁 방향으로 조금 당겨 곧은 구간을 늘린다)
    var v0 = via[0], run = Math.min(45, Math.max(12, Math.hypot(v0[0] - start[0], v0[1] - start[1]) * 0.45));
    var CP = [[start[0] - dv[0] * 30, start[1] - dv[1] * 30], start, [start[0] + dv[0] * run, start[1] + dv[1] * run]].concat(via).concat([[end[0] - rad[0] * 50, end[1] - rad[1] * 50], end, [end[0] + rad[0] * 30, end[1] + rad[1] * 30]]);
    var conn = buildLink('conn' + ic.tag, CP, ic.kind, false);
    trimLink(conn, [start[0] - dv[0] * 4, start[1] - dv[1] * 4], end);   // 도시 스텁 포장과 4m 겹치게 시작한다(사이에 잔디가 보였다)
    // 램프 분기점은 **다리 위에 두지 않는다**. 한남대교 연결로는 링 접속점에서 56m 뒤가 한강 한복판이어서
    // 분기점과 두 램프가 강 위에 조각조각 떠 있었다(소유자: 「도로가 또 끊어져 있음 · 연결성이 매우 중요함에도」).
    // 링에서 멀어지는 쪽으로 물러나며 물 위가 아닌 첫 지점을 분기점으로 삼는다 — 강은 램프가 아니라 **연결로 본선**이 건넌다.
    // 분기점은 **링에서 멀수록 좋다** — 56m 면 갈래가 갈라지자마자 90° 로 꺾여 정면으로는 20~30m 만에 포장이 끝나 보였다
    // (소유자 2026-09-16: 「아직도 중간에 끊어져 있어」). 멀면 원호 반경이 커져 길고 완만하게 갈라진다.
    // 다만 ① 물 위에 두지 않고(한남대교) ② 연결로가 70m 보다 짧아지지 않아야 한다 — 그 두 조건을 지키는 **가장 먼 자리**를 고른다.
    var Ept = conn.pts[conn.N - 1], SPLIT = 0;
    function connAt(px, pz) { var bp = conn.pts[0], bd = 1e9; for (var ci = 0; ci < conn.N; ci++) { var cp = conn.pts[ci], cd = Math.hypot(cp.x - px, cp.z - pz); if (cd < bd) { bd = cd; bp = cp; } } return bp; }
    for (var sp = 116; sp >= 56; sp -= 6) {
      var cx1 = J.x - Ept.tx * sp, cz1 = J.z - Ept.tz * sp;
      if (river(cx1, cz1) <= -1.2) continue;                                   // 물 위에 두지 않는다
      var cp1 = connAt(cx1, cz1);
      if (cp1.s < 70) continue;                                                // 연결로가 너무 짧아지면 안 된다
      if ((J.x - cx1) * cp1.tx + (J.z - cz1) * cp1.tz < 70) continue;          // 그 자리에서 링까지 원호가 들어갈 여유(굽은 연결로에서 급해지던 것)
      SPLIT = sp; break;
    }
    if (!SPLIT) { SPLIT = 56; for (var sp2 = 56; sp2 <= 136; sp2 += 6) { SPLIT = sp2; if (river(J.x - Ept.tx * sp2, J.z - Ept.tz * sp2) > -1.2) break; } }
    var split = [J.x - Ept.tx * SPLIT, J.z - Ept.tz * SPLIT];
    trimLink(conn, [start[0] - dv[0] * 4, start[1] - dv[1] * 4], split);
    var cAx = city.axisOfDir(ic.dir), cIdx = cAx === 'v' ? ic.node[0] : ic.node[1];
    taperHalf(conn, true, city.halfOf(cAx, cIdx), 90);   // 도시 도로 폭에서 연결로 폭으로 점차 줄인다
    conn.cityStart = { node: node, dir: ic.dir };
    conn.cityEnd = { node: node, dir: (ic.dir + 2) % 4 };
    conn.ic = ic.tag;
    ramps_[ic.tag] = ramps(conn, j, ic.tag, 56);
    conns.push(conn);
  });
  var connE = conns[0], connN = conns[1], rE = ramps_.E, rN = ramps_.N;
  // 도로명·제한속도(축약 서초구): 남쪽 연결로 = 경부고속도로(100), 북쪽 = 반포대로·반포대교(80), 서쪽 = 서초대로 연장(60), 동쪽 = 서초대로 연장·테헤란로 방향(60). 링 북쪽 호는 올림픽대로(80, frameAt).
  // 서울 구간 왕복 8차로 + 1차로 버스전용(다인승). 올림픽대로·순환고속도로에는 버스전용차로가 없다
  conns[2].name = '경부고속도로'; conns[2].limit = 100; conns[2].busLane = true;
  conns[1].name = '반포대로 · 반포대교'; conns[1].limit = 80;
  conns[5].name = '동작대로 · 동작대교'; conns[5].limit = 80;
  // IC 이름(소유자 2026-09-17): 올림픽대로 = 동작대교·반포대교·한남대교 진출입로 · 경부고속도로 = 한남·잠원·반포·서초·양재IC · 강남순환로 = 선암·사당IC
  conns[3].name = '서초대로 연장 · 사당IC'; conns[0].name = '서초대로 연장 · 서초IC';
  conns[4].name = '강남대로 · 한남대교'; conns[4].limit = 80;   // 강남대로 북단 = 한남대교(소유자 지시: 다리 둘은 반포대교·한남대교)
  conns[6].name = '강남대로 연장 · 양재IC'; conns[7].name = '동작대로 연장 · 선암IC';
  // 연습 서킷(도시 동쪽 해안 평지, 링 바깥): 긴 직선 → 헤어핀 → S 커브 → 스위퍼. 교통 없음. AI 는 오지 않는다(연결 없음).
  // 전에는 x 180~318 · z 400~536 에 있어서 **경부고속도로 연결로와 양재IC 램프를 22m 파고들었다** —
  // 고속도로 옆에 적·백 코너 연석과 서킷 노면이 겹쳐 보였고, frameAt 이 고속도로 위를 「연습 서킷(반폭 7.5m) 밖」으로
  // 잡아 도로 위인데 도로 밖으로 판정됐다(소유자: 「차들이 도로에 반쯤 들어가서 달리고 있음」).
  // x 를 460m 동쪽으로 옮겨 가장 가까운 도로 끝에서 56m, 고저차 1.5m 의 평지에 놓았다.
  // 연습 서킷. ⚠ 정밀 지도(1 unit = 1 m)에서는 이 자리가 **서초동 도심 한복판**이다(격자 x 97~863 · z 106~780) —
  //  실제 건물이 서킷에 걸려 빠지기도 했다(v0.10.31). 정밀 지도에서는 순환도로 **서쪽 바깥**으로 옮긴다. 모양은 그대로.
  var CIRC = [[660, 400], [760, 400], [778, 428], [752, 456], [715, 455], [698, 486], [726, 514], [702, 536], [660, 532], [644, 502], [656, 470], [640, 436]];
  if (TG.MAP && TG.MAP.scale1to1) {
    var cdx = (CXC - RA - 230) - 710, cdz = CZC - 468;
    CIRC = CIRC.map(function (q) { return [q[0] + cdx, q[1] + cdz]; });
  }
  var circuit = buildLink('circuit', CIRC, 'circuit', true);


  // ---------- 관문: 순환도로 **밖으로 나가는 단 하나의 길** ----------
  // 소유자 결정(2026-09-12): 「지금 지도와 게임과는 분리하여 선택하거나 **순환도로 넘어 이어지는 길로만** 되도록 하고 체계적으로 진행한다.」
  // → 놀이용 기본 지도와 서초구 디지털 트윈은 **섞이지 않는다**. 건너가는 길은 이 길 하나뿐이고,
  //   그 끝 관문에 서면(그리고 거의 멈추면) 지도가 바뀐다. 지도 선택 화면으로도 갈 수 있다(그쪽은 바로 갈아탄다).
  // 자리: 링 위 각도 **−22°**(동북동). 기존 IC 8곳은 0·±45·±90·±135·180 — 그 사이 빈 자리라 램프·연결로와 겹치지 않는다.
  //      각도는 **지형을 재서** 골랐다 — 8방향의 최대 경사·끝 높이·물·서킷 근접을 실측해 **경사 3.9% · 끝 높이 0.7m** 인 −22° 를 썼다
  //      (22° 는 연습 서킷 코앞, 67°·157°·−157° 는 산비탈이라 22~27% 경사가 나왔다).
  var gate = (function () {
    var ang = -22 * Math.PI / 180;
    var j = ringIndexNear(CXC + RA * Math.cos(ang), CZC + RB * Math.sin(ang)), J = ring.pts[j];
    var rad = [J.x - CXC, J.z - CZC], rl = Math.hypot(rad[0], rad[1]) || 1; rad = [rad[0] / rl, rad[1] / rl];
    function at(d) { return [J.x + rad[0] * d, J.z + rad[1] * d]; }
    // 링 **중앙분리대를 넘지 않는다** — 바깥 차로(중앙선 밖)에서 시작해 밖으로 나간다.
    // 처음에 중앙선(at(-30))부터 그었더니 분리대에 막혀 차가 39km/h 로 달리다 그 자리에서 멈췄다(실측).
    // 고속도로에 **직각으로 붙는 길은 없다**(소유자 2026-09-16: 「도로와 도로가 잘 연결되어야 하는데」).
    // 진출로처럼 바깥 차로에서 **나란히 흐르다가 점점 벌어져** 나간다 — 전에는 링 한가운데에서 직각으로 뻗어 평면 교차처럼 보였다.
    // 링의 rx 는 **안쪽**을 가리킨다(A = 안쪽 차로 · 시계 방향) — 바깥으로 벌리려면 중심에서 바깥을 향하는 방사 방향을 직접 쓴다.
    // 관문은 바깥 차로(B 쪽)에서 갈라지므로 링 인덱스는 **거꾸로** 따라간다.
    var LOg = cfg.HW_LANES[cfg.HW_LANES.length - 1], CPg = [];
    for (var tg = 0; tg <= 6; tg++) {
      var ug = tg / 6, pg = ring.P(j + 8 - Math.round(ug * 22));
      var ox = pg.x - CXC, oz = pg.z - CZC, ol = Math.hypot(ox, oz) || 1, ex = LOg + 150 * ug * ug;
      CPg.push([pg.x + (ox / ol) * ex, pg.z + (oz / ol) * ex]);
    }
    var L = buildLink('gate', CPg, 'suburb', false);   // 바깥으로 약 150m — 더 빼면 동쪽 바다에 닿는다
    L.name = '관문 · 순환도로 밖';
    L.noSpawn = true;                                  // AI 는 ring·conns 에서만 스폰한다 — 막다른 길에 차를 두지 않는다
    var endP = L.P(L.N - 1), outV = [endP.tx, endP.tz];
    return { link: L, x: endP.x, z: endP.z, hd: Math.atan2(-outV[0], -outV[1]), out: outV, ring: [J.x, J.z], j: j };
  })();
  // 관문 광장·표지(외부 이미지 0개 규칙 그대로 — 글은 캔버스 표지로 그린다)
  function buildGateSigns(isTwin) {
    var g = gate, y = groundAt(g.x, g.z), o = g.out, rgt = [-o[1], o[0]];
    props.box(g.x, y + 0.06, g.z, 26, 0.12, 26, 0x9aa2ab, {});                                  // 광장 바닥
    for (var s2 = -1; s2 <= 1; s2 += 2) {                                                        // 문기둥 둘
      props.box(g.x + rgt[0] * 9 * s2, y + 2.6, g.z + rgt[1] * 9 * s2, 1.2, 5.2, 1.2, 0x2b3442, {}); TG.facReg('gatePillar', g.x + rgt[0] * 9 * s2, g.z + rgt[1] * 9 * s2, 0.85, y, y + 5.6);
      props.box(g.x + rgt[0] * 9 * s2, y + 5.4, g.z + rgt[1] * 9 * s2, 1.6, 0.5, 1.6, 0x39455a, {});
    }
    // 건너갈 수 있는 지도를 **목록에서** 적는다(v0.10.40 — 지도가 셋이 되었다)
    var others = ((TG.MAPS && TG.MAPS.maps) || []).filter(function (m) { return m.id !== (city.mapId || 'seocho'); })
      .map(function (m) { return m.short || m.name; });
    var txt = others.length ? '관문 · 다른 지도로|' + others.join(' · ') : (isTwin ? '기본 지도로|놀이·교육 서초구' : '서초구 디지털 트윈|실제 자료 시뮬레이션');
    var sg = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshBasicMaterial({ map: TG.tex.hwSign(txt) }));
    sg.position.set(g.x - o[0] * 1.2, y + 4.4, g.z - o[1] * 1.2); sg.rotation.y = Math.atan2(-o[0], -o[1]);
    scene.add(sg);
    var back = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 4.8), new THREE.MeshBasicMaterial({ color: 0x2b3442 }));
    back.position.set(g.x - o[0] * 1.28, y + 4.4, g.z - o[1] * 1.28); back.rotation.y = Math.atan2(o[0], o[1]);
    scene.add(back);
  }

  // ---------- (v0.10.154) 포개진 포장은 한 면으로 ----------
  // 램프 높이는 「본선 포장 안 = 본선 높이 · 나머지 = 분기점에서 일정 기울기」로 맞췄지만 기준이 본선 하나뿐이었다.
  // 그래서 ① 한 분기점에서 갈라지는 진입·진출 램프가 평면으로 20m 쯤 포개진 채 서로 반대 기울기로 벌어지고(서초IC 0.6~0.7m)
  // ② 램프 첫머리가 연결로 포장 안에서 이미 기울고 ③ 관문 길이 본선 가장자리와 어긋났다. 위에 그려진 포장이 보이고
  // 아래 길을 탄 차는 그 밑으로 20cm 잠겼다(소유자 「도로 속으로 들어간다」 · 축약·트윈 · scratch sink.py·ovl.py).
  // 맞추는 쪽은 램프·관문 길뿐 — 본선·연결로는 그대로 기준. 램프끼리는 가운데 높이에서 만난다. 다른 층(1.5m 넘게 차이)은 손대지 않는다.
  // 포개짐이 끝난 뒤로는 6표본(24m)에 걸쳐 원래 기울기로 풀어 준다. 1:1 서초구 지도(평지)는 차이가 6cm 아래라 사실상 그대로.
  (function oneSurface() {
    function MOV(L) { return L.oneWay || L.id === 'gate'; }
    var HC = 24, hg = {};
    links.forEach(function (L) { for (var q = 0; q < L.N; q++) { var p = L.pts[q], k = Math.floor(p.x / HC) + ',' + Math.floor(p.z / HC); (hg[k] = hg[k] || []).push(p); } });
    function surf(q, x, z) {   /* q 의 링크 노면을 (x, z) 에서 — 앞이나 뒤 표본과 곧게 잇는다 */
      var L = q.link, al = (x - q.x) * q.tx + (z - q.z) * q.tz, nb = L.P(q.i + (al >= 0 ? 1 : -1));
      if (nb === q) return q.y;
      var dn = Math.hypot(nb.x - q.x, nb.z - q.z); return dn > 0.5 ? q.y + (nb.y - q.y) * Math.min(1, Math.abs(al) / dn) : q.y;
    }
    function bankY(QL, x, z, y0) {   /* 링크 QL 의 노면 높이를 (x, z) 에서 — 가장 가까운 가로선의 표본으로 */
      var cx = Math.floor(x / HC), cz = Math.floor(z / HC), bq = null, ba = 1e9;
      for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) { var lst = hg[(cx + ox) + ',' + (cz + oz)]; if (!lst) continue;
        for (var m = 0; m < lst.length; m++) { var q = lst[m]; if (q.link !== QL) continue; var a = Math.abs((x - q.x) * q.tx + (z - q.z) * q.tz); if (a < ba) { ba = a; bq = q; } } }
      if (!bq || ba > 2.2) return null; var ys = surf(bq, x, z); return Math.abs(ys - y0) > 1.5 ? null : ys;
    }
    var plan = [];
    links.forEach(function (L) {
      if (!MOV(L)) return;
      var D = [], BK = [], W = [], any = false;
      for (var i = 0; i < L.N; i++) {
        var p = L.pts[i], cx = Math.floor(p.x / HC), cz = Math.floor(p.z / HC), fix = [], mov = [];
        for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
          var lst = hg[(cx + ox) + ',' + (cz + oz)]; if (!lst) continue;
          for (var m = 0; m < lst.length; m++) {
            var q = lst[m]; if (q.link === L) continue;
            var lat = (p.x - q.x) * q.rx + (p.z - q.z) * q.rz, alo = (p.x - q.x) * q.tx + (p.z - q.z) * q.tz;
            var ov = q.half + p.half - Math.abs(lat);   /* 두 포장이 옆으로 겹치는 폭 — 중심선이 남의 포장 밖이어도 가장자리끼리는 겹친다 */
            if (Math.abs(alo) > 2.2 || ov <= 0) continue;
            var ys = surf(q, p.x, p.z); if (Math.abs(ys - p.y) > 1.5) continue;
            (MOV(q.link) ? mov : fix).push([ys, Math.min(1, ov / 3), q]);   /* 무게 = 겹친 폭 0 → 3m 에서 0 → 1 (중심선만 보면 포장이 아직 겹친 가장자리에 10~20cm 가 남았다) */
          }
        }
        var src = fix.length ? fix : mov; if (!src.length) continue;
        var sw = 0, sy = 0, wm = 0;
        for (var t = 0; t < src.length; t++) { sw += src[t][1]; sy += src[t][0] * src[t][1]; if (src[t][1] > wm) wm = src[t][1]; }
        if (sw <= 0) continue;
        var tgt = sy / sw; if (!fix.length) tgt = (tgt + p.y) / 2;
        if (mov.length && L.oneWay) tgt += L.kind === 'onramp' ? 0.01 : -0.01;   /* 포개진 진입·진출 램프가 한 평면이 되면 화면에서 깜빡인다(z-fighting · 독립 검수) — 2cm 벌린다 */
        D[i] = (tgt - p.y) * wm; W[i] = fix.length ? wm : 1; any = true;   /* 램프끼리 포갠 표본은 다듬기에서 못 박는다 — 2cm 벌림이 뒤집히면 다시 깜빡인다(독립 검수) */
        /* (v0.10.155) 옆 기울기 — 램프가 비스듬히(45°쯤) 본선에 들고 나는 곳은 본선의 오르막이 램프 폭을 따라 한쪽으로 기운다.
           평평한 램프 포장은 가운데만 본선과 맞고 양 가장자리가 ±12cm 어긋나, 본선 바깥 차로를 달리는 차가 램프 포장에 걸치며 덜컹했다
           (축약 서북 진입로·동북 진출로 · 자동 주행 실측 scratch drive_ring.py). 램프 폭을 다섯 점으로 재어 본선 면의 옆 기울기를 따른다(최대 8%) */
        if (fix.length) {
          var fq = fix[0]; for (var t2 = 1; t2 < fix.length; t2++) if (fix[t2][1] > fq[1]) fq = fix[t2];
          var nn = 0, so = 0, soo = 0, sy2 = 0, soy = 0;
          for (var o9 = -2; o9 <= 2; o9++) { var oo = o9 * p.half / 2, yo = bankY(fq[2].link, p.x + p.rx * oo, p.z + p.rz * oo, p.y); if (yo === null) continue; nn++; so += oo; soo += oo * oo; sy2 += yo; soy += oo * yo; }
          var den9 = nn * soo - so * so;
          if (nn >= 3 && den9 > 1e-6) BK[i] = Math.max(-0.08, Math.min(0.08, (nn * soy - so * sy2) / den9)) * wm;
        }
      }
      if (any) plan.push([L, D, BK, W]);
    });
    var K = 6;   /* 포개짐 밖으로 풀어 주는 길이(표본) */
    function relax(L, D) {
      var out = [];
      for (var i = 0; i < L.N; i++) {
        if (D[i] !== undefined) { out.push(D[i]); continue; }
        var a = -1, b = -1;
        for (var k = 1; k <= 2 * K; k++) { if (a < 0 && i - k >= 0 && D[i - k] !== undefined) a = i - k; if (b < 0 && i + k < L.N && D[i + k] !== undefined) b = i + k; }
        /* 맞춘 구간 둘 사이가 2K 안이면 곧게 잇고, 그보다 멀면 양쪽에서 각자 K 에 걸쳐 풀어 준다 —
           K 만 보면 7~12표본 틈에서 「풀어 주기」와 「잇기」가 한 틈 안에서 만나 7~10cm 턱이 생겼다(독립 검수) */
        if (a >= 0 && b >= 0 && b - a <= 2 * K) out.push(D[a] + (D[b] - D[a]) * (i - a) / (b - a));
        else out.push((a >= 0 && i - a < K ? D[a] * (1 - (i - a) / K) : 0) + (b >= 0 && b - i < K ? D[b] * (1 - (b - i) / K) : 0));
      }
      return out;
    }
    plan.forEach(function (it) {
      var L = it[0], dy = relax(L, it[1]), bk0 = relax(L, it[2]), bk = [];
      /* 옆 기울기는 표본마다 갑자기 바뀌면 포장 사각형이 비틀려(대각선으로 접힌 삼각형 둘) 가운데가 6cm 꺼진다 — 앞뒤 3표본에 걸쳐 고르게 편다 */
      for (var j0 = 0; j0 < L.N; j0++) { var sw0 = 0, sb0 = 0; for (var k0 = -3; k0 <= 3; k0++) { var jj = j0 + k0; if (jj < 0 || jj >= L.N) continue; var w0 = 4 - Math.abs(k0); sw0 += w0; sb0 += w0 * bk0[jj]; } bk.push(sb0 / sw0); }
      for (var j = 0; j < L.N; j++) { L.pts[j].y += dy[j]; if (Math.abs(bk[j]) > 0.002) L.pts[j].bk = bk[j]; }
      L._pin = it[3];
    });
    /* (v0.10.155) 꺾인 오르막·내리막 다듬기 — 램프가 본선 높이를 벗어나는 자리에서 기울기가 한 표본(4m) 만에 +1% → −6% 로 꺾여,
       시속 54km 로 지나는 차가 한 프레임에 덜컹했다(축약 동북·북·서북 진출로 · 동 진입로 — 자동 주행 실측 ay 25~34).
       실제 도로처럼 꺾인 곳을 둥글게 편다(1-2-1 여섯 번 ≈ 앞뒤 7m) · 다른 포장에 맞춘 표본은 맞춘 만큼 움직이지 않는다 · 한 표본 최대 15cm */
    links.forEach(function (L) {
      var pin = L._pin || []; delete L._pin;
      if (!MOV(L) || L.N < 5) return;
      var y0 = [], y = [];
      for (var i = 0; i < L.N; i++) { y0.push(L.pts[i].y); y.push(L.pts[i].y); }
      for (var it9 = 0; it9 < 6; it9++) { var y2 = y.slice(); for (var i2 = 1; i2 < L.N - 1; i2++) { var f9 = 1 - (pin[i2] || 0); if (f9 > 0) y2[i2] = y[i2] + ((y[i2 - 1] + 2 * y[i2] + y[i2 + 1]) / 4 - y[i2]) * f9; } y = y2; }
      for (var i3 = 0; i3 < L.N; i3++) L.pts[i3].y = y0[i3] + Math.max(-0.15, Math.min(0.15, y[i3] - y0[i3]));
    });
  })();

  // ---------- 공간 해시(모든 링크) ----------

  var CELL = 24, grid = {};
  links.forEach(function (L) { for (var q = 0; q < L.N; q++) { var key = Math.floor(L.pts[q].x / CELL) + ',' + Math.floor(L.pts[q].z / CELL); (grid[key] = grid[key] || []).push(L.pts[q]);
    var pq = L.pts[q]; Object.defineProperty(pq, '_nx', { value: q < L.N - 1 ? L.pts[q + 1] : (L.closed ? L.pts[0] : null), enumerable: false, writable: true }); Object.defineProperty(pq, '_pv', { value: q > 0 ? L.pts[q - 1] : (L.closed ? L.pts[L.N - 1] : null), enumerable: false, writable: true }); if (L.id === 'gate') Object.defineProperty(pq, '_fe', { value: 1, enumerable: false }); } });   /* (v0.10.151) 앞·뒤 표본 — surfaceAt 이 표본 사이 높이를 잇는다 */
  // 가장 가까운 링크 지점. 램프는 링·연결로보다 우선순위가 낮다(겹치는 곳에서 본선 기준).
  // lowest: 지형을 깎을 때 쓰는 모드. 겹치는 도로가 있으면 **가장 낮은 노면**을 기준으로 삼는다.
  // (고가 연결로가 순환고속도로 위를 지나가는 곳에서 지형이 고가 높이까지 올라와 본선을 파묻던 원인)
  function nearest(x, z, allowRamp, lowest) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), best = null, bd = 1e9, low = null;
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = grid[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var p = list[m], d2 = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
        if (allowRamp === 'no') { if (p.link.oneWay) continue; }        // 본선만 본다
        else if (!allowRamp && p.link.oneWay) d2 += 36;   // 램프는 6m 페널티
        if (d2 < bd) { bd = d2; best = p; }
        if (lowest) {                                 // 노면 폭 안에 드는 후보 중 가장 낮은 것
          var lat = (x - p.x) * p.rx + (z - p.z) * p.rz, alo = (x - p.x) * p.tx + (z - p.z) * p.tz;
          if (Math.abs(lat) <= p.half + 4 && Math.abs(alo) <= 6 && (!low || p.y < low.y)) low = p;
        }
      }
    }
    if (lowest && low && best !== low && low.y < best.y - 0.05) best = low;   // 아래를 지나는 도로가 있으면 그것을 기준으로
    if (!best) return null;
    var L = best.link, i = best.i, br = null, brd = 1e9;
    for (var sgn = -1; sgn <= 0; sgn++) {
      var i0 = i + sgn, i1 = i0 + 1;
      if (!L.closed && (i0 < 0 || i1 >= L.N)) continue;
      var A = L.P(i0), B = L.P(i1), vx = B.x - A.x, vz = B.z - A.z, L2 = vx * vx + vz * vz || 1;
      var tt = TG.clamp(((x - A.x) * vx + (z - A.z) * vz) / L2, 0, 1);
      var px = A.x + vx * tt, pz = A.z + vz * tt, dd = Math.hypot(x - px, z - pz);
      if (dd < brd) { brd = dd; br = { link: L, i: tt < 0.5 ? A.i : B.i, p: tt < 0.5 ? A : B, x: px, z: pz, y: A.y + (B.y - A.y) * tt, tx: A.tx, tz: A.tz }; }
    }
    if (!br) br = { link: L, i: i, p: best, x: best.x, z: best.z, y: best.y, tx: best.tx, tz: best.tz };
    br.lateral = (x - br.x) * (-br.tz) + (z - br.z) * br.tx;
    br.dist = Math.abs(br.lateral);
    return br;
  }
  // (v0.10.46) **이 자리를 실제로 덮는 포장**의 점 — 본선을 먼저. 가장 가까운 중심선이 좁은 갈래 길(관문 길·램프)이면
  //  그 폭 밖이라 「도로 밖」으로 잡혔다(실측: 순환도로 바깥 차로가 관문 길 옆에서 도로 밖 — 차·플레이어 모두).
  function nearestPaved(x, z) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), best = null, bs = 1e9;
    for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
      var list = grid[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
      for (var m = 0; m < list.length; m++) {
        var p = list[m], lat = (x - p.x) * p.rx + (z - p.z) * p.rz, alo = (x - p.x) * p.tx + (z - p.z) * p.tz;
        if (Math.abs(alo) > 4.5 || Math.abs(lat) > p.half) continue;
        var sc = (p.link.oneWay ? 10 : 0) + Math.abs(lat) / p.half + Math.abs(alo) * 0.01;
        if (sc < bs) { bs = sc; best = p; }
      }
    }
    if (!best) return null;
    var br = { link: best.link, i: best.i, p: best, x: best.x, z: best.z, y: best.y, tx: best.tx, tz: best.tz };
    br.lateral = (x - br.x) * (-br.tz) + (z - br.z) * br.tx; br.dist = Math.abs(br.lateral);
    return br;
  }
  // 도로마다 가장 가까운 한 점씩 모은다(같은 링크의 여러 점이 중복해서 끌어당기지 않게)
  var nearBox = new Map(), nbK = null, nbL = null;   // (v0.10.217) 둘레 아홉 칸을 한 번만 모아 둔다 — 같은 칸을 수십만 번 물어 글자 열쇠를 만들던 것이 여는 시간의 몫이었다
  function roadCands(x, z) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), key = cx * 65536 + cz, all = nbL, by = {}, out = [];
    if (key !== nbK) {
      all = nearBox.get(key);
      if (!all) { all = []; for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) { var list = grid[(cx + ox) + ',' + (cz + oz)]; if (list) all.push.apply(all, list); } nearBox.set(key, all); }
      nbK = key; nbL = all;
    }
    if (!all.length) return out;
    for (var m = 0; m < all.length; m++) {
      var p = all[m], dx = p.x - x, dz = p.z - z; if (dx * dx + dz * dz > 1601) continue;
      var d = Math.hypot(dx, dz); if (d > 40) continue;
      var k = p.link.id, cur = by[k];
      if (!cur || d < cur.dist) by[k] = { p: p, dist: d, y: p.y, half: p.half };
    }
    for (var k2 in by) out.push(by[k2]);
    return out;
  }
  // 어느 노면이든 **하나라도** 그 폭 안이면 도로 위다. `nearest` 한 점만 보면 IC 합류부에서
  // 폭 좁은 램프가 본선보다 가까워 본선 바깥 차로가 「도로 밖」으로 잡힌다(실측 73곳 — 그립이 0.72 로 떨어지고
  // HUD 에 도로 밖으로 표시돼 소유자가 「길이 끊겼다」로 느낀 자리다).
  function onDeck(x, z) {
    var cs = roadCands(x, z);
    for (var i = 0; i < cs.length; i++) if (cs[i].dist <= cs[i].half) return true;
    return false;
  }
  function groundAt(x, z) {
    var rv = river(x, z), h = hBase(x, z) + rv;
    var cs = roadCands(x, z);
    if (!cs.length) return h;
    // 가장 낮은 노면을 기준으로, **그보다 4m 안쪽에 있는 노면들만** 함께 본다.
    // 4m 이상 높은 것은 고가(위로 지나가는 길)이므로 지형을 끌어올리지 않는다 — 본선이 흙에 묻히던 원인(v0.9.2).
    var lo = 1e9, near = null, nd = 1e9, m2;
    for (m2 = 0; m2 < cs.length; m2++) { if (cs[m2].y < lo) lo = cs[m2].y; if (cs[m2].dist < nd) { nd = cs[m2].dist; near = cs[m2]; } }
    var sw = 0, sy = 0, tmax = 0, nearLow = null, nld = 1e9, deckCap = null;
    for (m2 = 0; m2 < cs.length; m2++) {
      var c = cs[m2]; if (c.y > lo + 4) continue;
      if (c.dist < nld) { nld = c.dist; nearLow = c; }
      var cLo = c.y - Math.abs(c.p.bk || 0) * c.half;   // (v0.10.155) 옆으로 기운 램프는 낮은 쪽 가장자리 기준(독립 검수 — 지형이 가장자리 위로 나오지 않게)
      if (c.dist <= c.half + 0.5 && (deckCap === null || cLo - 0.12 < deckCap)) deckCap = cLo - 0.12;   // 이 자리를 덮는 노면
      var t = 1 - sstep(c.half + 4, 36, c.dist); if (t <= 0) continue;
      // 거리 가중 평균: 나란히 가는 램프와 본선 사이에서 **절벽 대신 성토 사면**이 생긴다
      var w = t * t / Math.max(1.2, c.dist);
      sw += w; sy += w * (c.y - 0.12); if (t > tmax) tmax = t;
    }
    if (sw <= 0) return h;
    var target = sy / sw;
    // 내가 딛고 선 노면보다 지형이 높아지지 않게 눌러 둔다 — 이걸 빼면 경사로 옆에서 지형이 노면 위로 올라와
    // 차가 흙벽에 걸려 전진도 후진도 못 한다(실측 노면보다 0.45m 위였다).
    if (nearLow) target = Math.min(target, nearLow.y - Math.abs(nearLow.p.bk || 0) * nearLow.half - 0.12);
    if (deckCap !== null) target = Math.min(target, deckCap);   // 포장이 덮은 자리는 그 포장 밑으로
    if (rv > -1.0) return h * (1 - tmax) + target * tmax;
    // 강·하천 위: 다리 노면 아래로 꺼지지 않게 한다
    if (near && near.dist <= near.half + 0.6) return near.y - 0.12;
    if (near && near.dist < near.half + 2) return Math.min(h, near.y - 1.5);
    return h;
  }
  // 차량·사람이 실제로 올라서 있는 노면 높이. 겹치는 도로(램프 ↔ 본선)가 있으면
  // 지금 높이(yHint)에 가장 가까운 노면을 고른다 — 램프 위의 차는 램프에, 밑을 지나는 차는 본선에 붙는다.
  // 전에는 지형용 groundAt(가장 낮은 노면)을 그대로 썼기 때문에 램프 위의 차가 아래 본선 높이로 내려앉아
  // 노면에 파묻히고 카메라가 포장 밑으로 들어가 화면이 검게 나왔다.
  function yLerp(p, x, z) {   // (v0.10.155) 곧게 이은 높이 + 옆 기울기(p.bk · 램프가 본선에 비스듬히 겹친 곳만 · 앞뒤 표본 사이도 곧게 · 포장 폭 밖은 가장자리 높이)
    var y = yAlong(p, x, z), n9 = p._nx, v9 = p._pv;
    if (!p.bk && !(n9 && n9.bk) && !(v9 && v9.bk)) return y;
    var al = (x - p.x) * p.tx + (z - p.z) * p.tz, nb = al >= 0 ? n9 : v9, bk = p.bk || 0;
    var hh = p.half; if (nb) { var dn = Math.hypot(nb.x - p.x, nb.z - p.z); if (dn > 0.5) { var t9 = Math.min(1, Math.abs(al) / dn); bk += ((nb.bk || 0) - bk) * t9; hh += (nb.half - hh) * t9; } }   /* 폭도 그림(Pt)처럼 앞뒤 표본 사이를 잇는다 — 폭이 넓어지는 이음부(독립 검수) */
    var lat = (x - p.x) * p.rx + (z - p.z) * p.rz; return y + bk * Math.max(-hh, Math.min(hh, lat));
  }
  function yAlong(p, x, z) {   // 표본 p 와 앞(뒤) 표본 사이를 곧게 이은 높이
    // 비율 = 두 표본의 가로선 사이 어디인가(굽은 길 안쪽 차로는 표본 간격이 4m 보다 좁다 — 4m 로 나누면 표본이 바뀔 때마다 4~13cm 어긋났다 · 경부 연결로 바깥 차로 실측).
    // 이웃 표본의 가로선마저 지났으면 **그 이웃에서 다시** 잇는다(급커브 안쪽 — 어느 표본이 뽑혔든 같은 답 · 전에는 이웃 높이에 멈춰 표본마다 25cm 계단)
    for (var hop = 0; hop < 4; hop++) {
      var y = p.y, al = (x - p.x) * p.tx + (z - p.z) * p.tz, nb = al >= 0 ? p._nx : p._pv;
      if (nb && isFinite(nb.y)) {
        var dn = Math.hypot(nb.x - p.x, nb.z - p.z); if (!(dn > 0.5 && dn < 12 && Math.abs(nb.y - y) < 3)) return y;
        var aln = (x - nb.x) * nb.tx + (z - nb.z) * nb.tz, between = al >= 0 ? aln <= 0 : aln >= 0;
        if (between) { var den = Math.abs(al) + Math.abs(aln); return y + (nb.y - y) * (den > 1e-6 ? Math.abs(al) / den : 0); }
        if (hop === 3) return nb.y;
        p = nb; continue;
      }
      // 링크의 끝 표본 너머 — 뒤쪽 기울기를 그대로 이어 간다(전에는 끝 높이로 평평하게 5m — 내려가는 램프 끝에서 0.5m 떠 있다가 뚝 떨어졌다 · onW 끝 실측)
      if (p._fe) return y;   /* 막다른 관문 길(gate) 끝은 끝 높이 그대로 — 이어지는 길이 없고 평평한 광장이다(독립 검수 2026-11-17 · 겹친 포장 쪽도 평평하게 두는 안은 재 보니 덜컹이 9 → 20 으로 늘어 안 씀) */
      var ob = al >= 0 ? p._pv : p._nx; if (ob && isFinite(ob.y)) { var do9 = Math.hypot(ob.x - p.x, ob.z - p.z); if (do9 > 0.5 && do9 < 12 && Math.abs(ob.y - y) < 3) y += (y - ob.y) * Math.min(1.25, Math.abs(al) / do9); }
      return y;
    }
    return p.y;
  }
  function surfaceAt(x, z, yHint) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    var hint = (yHint === undefined || yHint === null || !isFinite(yHint)) ? null : yHint;
    // 1차: 지금 높이와 같은 층(±3m)의 도로만 후보로 본다. 2차: 못 찾으면 층을 가리지 않는다.
    for (var pass = 0; pass < 2; pass++) {
      var best = null, bs = 1e9, useHint = pass === 0 && hint !== null, IN9 = [];
      for (var ox = -1; ox <= 1; ox++) for (var oz = -1; oz <= 1; oz++) {
        var list = grid[(cx + ox) + ',' + (cz + oz)]; if (!list) continue;
        for (var m = 0; m < list.length; m++) {
          var p = list[m], lat = (x - p.x) * p.rx + (z - p.z) * p.rz, alo = (x - p.x) * p.tx + (z - p.z) * p.tz;
          if (Math.abs(lat) > p.half + 1.5 || Math.abs(alo) > 5) continue;
          if (useHint && Math.abs(p.y - hint) > 3.0) continue;
          // (v0.10.152) **그 포장 안에 들어와 있는 도로가 먼저** — 전에는 중심선까지의 거리만 봐서, 폭 17m 고속도로의 바깥 차로(중심에서 12.5m)에서는
          //  옆을 나란히 가는 램프(중심선 7.2m · 제 포장 5.8m 밖)가 「더 가까운 도로」로 뽑혀 차가 본선 포장 위에서 램프 높이를 탔다(합류부마다 15~31cm 덜컹 · 자동 주행 실측).
          //  안 = 제 폭에 견준 자리(0~1) · 밖(허용 1.5m) = 2 + 벗어난 거리 · 지금 높이와 다른 면은 조금 밀어낸다(겹친 고가에서 오락가락하지 않게)
          var al1 = Math.abs(lat), sc = (al1 <= p.half ? al1 / p.half : 2 + (al1 - p.half)) + Math.abs(alo) * 0.02 + (hint !== null ? Math.min(2, Math.abs(p.y - hint)) * 0.5 : 0);
          if (!(alo >= 0 ? p._nx : p._pv)) sc += 1;   // 끝 표본 너머는 이어지는 다른 도로에 양보
          if (sc < bs) { bs = sc; best = p; }
          if (Math.abs(lat) < p.half && Math.abs(alo) <= 4.2) { var w9 = Math.min(1, (p.half - Math.abs(lat)) / 1.5); if (!(alo >= 0 ? p._nx : p._pv)) w9 *= Math.max(0, 1 - Math.abs(alo) / 4.2); IN9.push([p, w9]); }   // 그 포장 안에 실제로 들어와 있는 표본(겹친 포장 — 합류부) · 무게 = 가장자리·끝에서 0 으로(들고 날 때 안 튀게)
        }
      }
      // 노면 「위」를 준다 — 포장은 p.y + 0.02(램프 0.04) 에 깔린다. 전에는 지형 기준(p.y − 0.12)을 줘서
      // 바퀴가 아스팔트 30cm 아래에 잠겼다(소유자: 「차량이 도로에 묻혀서 달리고 있음」).
      // (v0.10.151) 표본 사이는 포장 메시처럼 **곧게 잇는다** — 전에는 가장 가까운 표본 높이를 그대로 줘서 경사(고속도로·램프 기울기 0.1)에서 4m 마다 최대 42cm 계단
      //  (축약·트윈 지도 12cm 넘는 계단 357곳 · 포장 아래 20cm — 소유자 「도로 속으로 들어가거나 길 위를 퉁퉁 튄다」 · 실측 scratch bump.py)
      if (best) { var yb = yLerp(best, x, z);
        // 합류부처럼 포장이 겹친 곳(램프 둘 + 본선)은 표본마다 높이가 20cm 쯤 달라, 가까운 표본이 바뀔 때마다 튀었다 → 같은 층(±1m)에서 **가장 위 포장**(눈에 보이는 면)에 선다
        var y0 = yb; for (var q9 = 0; q9 < IN9.length; q9++) { if (IN9[q9][0] === best) continue; var dq = yLerp(IN9[q9][0], x, z) - y0; if (dq <= 0 || dq >= 0.6) continue; var yq = y0 + dq * IN9[q9][1] * (1 - Math.max(0, (dq - 0.35) / 0.25)); if (yq > yb) yb = yq; }   /* 높이 차 35cm 까지는 그대로 · 60cm 면 0(따로 뜬 길 — 가까운 중심선 것만) */
        return yb + 0.02; }
      if (!useHint) break;
    }
    // (v0.10.151) 시내 격자 도로 위인데 가까운 연결로 때문에 땅이 눌린 자리(groundAt = 연결로 노면 − 0.12 · 연결로 끝에서 36m 까지 번진다) — 차는 격자 포장(0) 위에 선다.
    //  서초구 1:1 에서 바깥 큰길이 연결로와 만나는 교차로 둘레 110곳·차로 3.6km 가 12cm 가라앉아 있었다(실측 scratch dip.py — 소유자 「도로 속으로 들어간다」)
    var g9 = groundAt(x, z);
    if (g9 < 0 && g9 > -0.3 && city && city.onRoad && city.onRoad(x, z)) return 0;
    return g9;
  }
  // 🦶 (v0.10.208) **그려진 바닥**의 높이 — 사람·자전거가 딛는 면. surfaceAt 은 차가 쓰는 값이라 시내에서 0 을 주는데, 그림은 차도 0.05 · 보도 0.2 에 깔린다
  //  (world.js slab · skin.js road). 그래서 보도에 선 사람의 발과 자전거 바퀴가 21cm 묻혔다(소유자 「다리가 길에 묻히고 자전거 바퀴도 도로에 들어가서 안보여」).
  //  차의 물리는 이 값을 쓰지 않는다(그림만 liftAt 으로 올린다).
  function slabAt(x, z) {
    if (!city || !city.xs) return null;
    var xs = city.xs, zs = city.zs, nx = xs.length - 1, nz = zs.length - 1, SW = cfg.SIDEWALK_W;
    var o0 = xs[0] - city.halfV[0], o1 = xs[nx] + city.halfV[nx], p0 = zs[0] - city.halfH[0], p1 = zs[nz] + city.halfH[nz];
    if (x >= o0 && x <= o1 && z >= p0 && z <= p1) { if (!city.onRoad(x, z)) return 0.2; return platAt(x, z) ? 0.26 : 0.05; }
    // (v0.10.209) 시내 밖으로 나가는 짧은 길(스텁) — 둘레 보도가 끊긴 자리
    var i = city.nearestIdx(xs, x), j = city.nearestIdx(zs, z);
    if ((z < p0 || z > p1) && city.hasStub('v', i, 0) && Math.abs(x - xs[i]) <= city.halfV[i] && z >= zs[0] - city.EXT && z <= zs[nz] + city.EXT) return 0.05;
    if ((x < o0 || x > o1) && city.hasStub('h', j, 0) && Math.abs(z - zs[j]) <= city.halfH[j] && x >= xs[0] - city.EXT && x <= xs[nx] + city.EXT) return 0.05;
    return x >= o0 - SW && x <= o1 + SW && z >= p0 - SW && z <= p1 + SW ? 0.2 : null;   // 바깥 둘레 보도(폭 SW)
  }
  // 중앙버스전용차로 승강장(js/brt.js · 길이 BRT_PLAT_LEN × 폭 1.9m · 바닥 0.26)
  function platAt(x, z) {
    var P = city.brtPlaced; if (!P) return false;
    for (var i = 0; i < P.length; i++) { var S = P[i], v = S.axis === 'v'; if (Math.abs(v ? x - S.x : z - S.z) <= 0.95 && Math.abs(v ? z - S.z : x - S.x) <= S.len / 2) return true; }
    return false;
  }
  // 🚗 (v0.10.209) 차를 **그릴 때만** 올리는 높이 — 물리·판정이 쓰는 y 는 그대로 두고 메시만 그려진 바닥(차도 0.05 · 보도 0.2)에 얹는다
  function liftAt(x, z, y, prev, dt) {
    var s = slabAt(x, z), t = s === null ? 0 : Math.max(0, s - y);
    return dt && isFinite(prev) && Math.abs(t - prev) < 0.4 ? prev + (t - prev) * (1 - Math.exp(-dt * 12)) : t;
  }
  // prev·dt 를 주면 연석(15cm)을 한 화면에 튀지 않고 오르내린다. 시내 밖(경사 있는 길)은 surfaceAt 그대로
  function footAt(x, z, prev, dt) {
    var h = surfaceAt(x, z, prev), s = slabAt(x, z); if (s === null) return h;
    var t = Math.max(h, s);
    return dt && isFinite(prev) && Math.abs(t - prev) < 0.4 ? prev + (t - prev) * (1 - Math.exp(-dt * 16)) : t;
  }
  function isWater(x, z) { return hBase(x, z) + river(x, z) < -0.9 + (flood ? 1.2 : 0); }
  function nearStream(x, z) { return Math.abs(z - yjZ(x)) < 20 && x > -80 && x < 420; }
  function limitOf(kind) { return kind === 'highway' ? cfg.HW_LIMIT_KMH : kind === 'suburb' ? cfg.SUB_LIMIT_KMH : kind === 'circuit' ? 999 : 80; }
  function laneOffsets(p) { return p.f > 0.5 ? cfg.HW_LANES.slice() : [cfg.LANE_OFF]; }
  // 시설물(표지 기둥·갠트리 다리)은 **다른 도로의 포장 안에 서면 안 된다**.
  // 소유자: 「도로 한가운데 차들이 주행하는 곳에 도로표지판이 있어서 사고를 내려고 하고 있음」.
  function clearSpot(x, z, L, ux, uz) {
    for (var k = 0; k <= 6; k++) {
      var sx = x + ux * 3 * k, sz = z + uz * 3 * k, q = nearest(sx, sz, true);
      if ((!q || q.link === L || q.dist > q.p.half + 0.9) && !(city && city.onRoad && city.onRoad(sx, sz))) return [sx, sz];   // 도시 격자(스텁) 차도도 피한다
    }
    return null;
  }
  function shoulderOf(p) { return p.f > 0.5 ? cfg.HW_SHOULDER : (p.link.oneWay ? 3.4 : cfg.SHOULDER_OFF); }

  // ---------- 메시 ----------
  var G = TG.GeoBuilder, lambertVC = TG.Skin && TG.Skin.on ? TG.Skin.solid() : new THREE.MeshLambertMaterial({ vertexColors: true });
  TG.mats = TG.mats || { road: [], ground: [] }; TG.mats.ground.push(lambertVC);
  function mesh(geo, mat, cast, receive) { var m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = !!receive; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m; }
  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  var X0 = -900, X1 = 1400, Z0 = -1000, Z1 = 1200, TS = 20;
  // 땅·세상 경계는 **순환도로를 담도록** 넓힌다(v0.10.42 · 서초구 1:1 전역은 순환도로가 x −1025~5423). 작은 지도는 종전 값 그대로다.
  (function () { var rx0 = 1e9, rx1 = -1e9, rz0 = 1e9, rz1 = -1e9; ring.pts.forEach(function (p) { rx0 = Math.min(rx0, p.x); rx1 = Math.max(rx1, p.x); rz0 = Math.min(rz0, p.z); rz1 = Math.max(rz1, p.z); });
    if (gate) { rx1 = Math.max(rx1, gate.x); rx0 = Math.min(rx0, gate.x); rz0 = Math.min(rz0, gate.z); rz1 = Math.max(rz1, gate.z); }
    X0 = Math.min(X0, rx0 - 320); X1 = Math.max(X1, rx1 + 320); Z0 = Math.min(Z0, rz0 - 320); Z1 = Math.max(Z1, rz1 + 320);
    if (X1 - X0 > 4000) TS = 30; })();   // 큰 땅은 30m 칸(정점 수를 누른다)
  var NX = Math.floor((X1 - X0) / TS) + 1, NZ = Math.floor((Z1 - Z0) / TS) + 1;
  var tg = new THREE.BufferGeometry(), tp = [], tc = [], ti = [];
  var C_SAND = rgb(0xd8c79a), C_GRASS = rgb(0x7ea45c), C_F1 = rgb(0x8db35f), C_F2 = rgb(0x9fc06a), C_HILL = rgb(0x5e8c47), C_FOREST = rgb(0x466f3a), C_ROCK = rgb(0x8d8a84), C_SNOW = rgb(0xf2f4f7), C_BED = rgb(0x6e6a5a);
  for (var iz = 0; iz < NZ; iz++) for (var ix = 0; ix < NX; ix++) {
    var wx = X0 + ix * TS, wz = Z0 + iz * TS, hh = groundAt(wx, wz), col;
    tp.push(wx, hh, wz);
    if (hh < -0.8) col = C_BED;
    else if (hh < 0.6) col = mix(C_SAND, C_GRASS, sstep(-0.8, 0.6, hh));
    else if (hh < 14) { var field = (Math.floor(wx / 60) + Math.floor(wz / 60)) % 2 === 0; col = mix(field ? C_F1 : C_F2, C_HILL, sstep(3, 14, hh)); }
    else if (hh < 70) col = mix(C_HILL, C_FOREST, sstep(14, 70, hh));
    else if (hh < 130) col = mix(C_FOREST, C_ROCK, sstep(70, 130, hh));
    else col = mix(C_ROCK, C_SNOW, sstep(130, 185, hh));
    if (wx > FLAT.x0 && wx < FLAT.x1 && wz > FLAT.z0 && wz < FLAT.z1 && hh > -0.8) col = rgb(0x7a9c58);   // 도시 땅(위 FLAT — 정밀 지도에서 도시 절반이 들판 색이었다)
    tc.push(col[0], col[1], col[2]);
  }
  // (v0.10.199) 땅은 20~30m 칸을 곧게 잇는다 — 길이 오목하게 내려앉는 자리에서는 두 꼭짓점을 이은 땅이 노면 위로 비어져 나와 차로에 풀밭이 얼룩졌다(올림픽대로·경부 다리 앞).
  //  노면 아래 7cm 로 눌릴 때까지 그 칸의 꼭짓점을 낮춘다. 올리는 일은 없다.
  (function () {
    var fixed = 0, worst = 0;
    for (var pass = 0; pass < 4; pass++) {
      var hit = 0;
      links.forEach(function (L) {
        for (var i = 0; i < L.N; i++) {
          var p = L.P(i); if (p.bridge && p.y > 3) continue;
          for (var s = -4; s <= 4; s++) {
            var o = p.half * s / 4, x = p.x + p.rx * o, z = p.z + p.rz * o, gx = (x - X0) / TS, gz = (z - Z0) / TS, ix = Math.floor(gx), iz = Math.floor(gz);
            if (ix < 0 || iz < 0 || ix >= NX - 1 || iz >= NZ - 1) continue;
            var u = gx - ix, v = gz - iz, a = iz * NX + ix, b = a + 1, c = a + NX, d = c + 1, tri = u + v <= 1 ? [a, b, c] : [b, c, d], w = u + v <= 1 ? [1 - u - v, u, v] : [1 - v, 1 - u, u + v - 1];
            var h = tp[tri[0] * 3 + 1] * w[0] + tp[tri[1] * 3 + 1] * w[1] + tp[tri[2] * 3 + 1] * w[2], ex = h - (p.y + (p.bk || 0) * o - 0.07);
            if (ex <= 0.002) continue;
            hit++; if (!pass && ex > worst) worst = ex;
            var q = w[0] * w[0] + w[1] * w[1] + w[2] * w[2]; for (var k = 0; k < 3; k++) tp[tri[k] * 3 + 1] -= ex * w[k] / q;   // 가까운 꼭짓점을 더 많이
          }
        }
      });
      if (!pass) fixed = hit; if (!hit) break;
    }
    TG.earthFix = { hits: fixed, worst: worst, left: hit };
  })();
  for (var iz2 = 0; iz2 < NZ - 1; iz2++) for (var ix2 = 0; ix2 < NX - 1; ix2++) { var a0 = iz2 * NX + ix2, b0 = a0 + 1, c0 = a0 + NX, d0 = c0 + 1; ti.push(a0, c0, b0, b0, c0, d0); }
  tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(tc, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  var SK = TG.Skin && TG.Skin.on ? TG.Skin : null; mesh(tg, SK ? SK.earth() : lambertVC, false, true);

  var waterMat = new THREE.MeshLambertMaterial({ map: TG.tex.water(), transparent: true, opacity: 0.88 });
  var wg = new G(); wg.rect(1120, 100, 700, 2300, 0, -1.0, 0xffffff);
  var wgeo = wg.build(), wuv = wgeo.attributes.uv.array; for (var u = 0; u < wuv.length; u += 2) { wuv[u] *= 40; wuv[u + 1] *= 130; } wgeo.attributes.uv.needsUpdate = true;
  mesh(wgeo, waterMat, false, false);
  var rg = new G();
  for (var rx2 = X0; rx2 < X1; rx2 += 20) { var za = riverZ(rx2), zb = riverZ(rx2 + 20); rg.quad([rx2, -1.3, za - 64], [rx2, -1.3, za + 64], [rx2 + 20, -1.3, zb + 64], [rx2 + 20, -1.3, zb - 64], [0, 1, 0], 0x3f7fb0, [[0, rx2 / 40], [3.2, rx2 / 40], [3.2, (rx2 + 20) / 40], [0, (rx2 + 20) / 40]]); }
  var hanMesh = mesh(rg.build(), waterMat, false, false); hanMesh.userData.noTile = true;   // 침수 때 위아래로 움직인다 — 조각으로 나누지 않는다
  // 양재천 수면(폭 26m) + 양쪽 산책로(콘크리트 띠). 침수 때 수면이 1.2m 올라 산책로가 잠긴다.
  var sg2 = new G(), pathG = new G();
  for (var sx2 = -80; sx2 < 420; sx2 += 10) {
    var zA = yjZ(sx2), zB = yjZ(sx2 + 10);
    sg2.quad([sx2, -1.15, zA - 13], [sx2, -1.15, zA + 13], [sx2 + 10, -1.15, zB + 13], [sx2 + 10, -1.15, zB - 13], [0, 1, 0], 0x4f8fbf, [[0, sx2 / 20], [1.3, sx2 / 20], [1.3, (sx2 + 10) / 20], [0, (sx2 + 10) / 20]]);
    for (var pside = -1; pside <= 1; pside += 2) { var pz0 = zA + pside * 15.5, pz1 = zB + pside * 15.5, py0 = groundAt(sx2, pz0) + 0.05, py1 = groundAt(sx2 + 10, pz1) + 0.05; pathG.quad([sx2, py0, pz0 - 1.3], [sx2, py0, pz0 + 1.3], [sx2 + 10, py1, pz1 + 1.3], [sx2 + 10, py1, pz1 - 1.3], [0, 1, 0], 0xd9d4c7, null); }
  }
  var streamMesh = mesh(sg2.build(), waterMat, false, false); streamMesh.userData.noTile = true; mesh(pathG.build(), lambertVC, false, true);
  hanMesh.matrixAutoUpdate = true; streamMesh.matrixAutoUpdate = true;

  var sky = new THREE.SphereGeometry(2200, 28, 14), spos = sky.attributes.position, scol = [], ZEN = rgb(0x3f7fd6), HOR = rgb(0xdbe9f6);
  for (var sv = 0; sv < spos.count; sv++) { var yy = spos.getY(sv) / 2200, tcol = mix(HOR, ZEN, sstep(-0.05, 0.6, yy)); scol.push(tcol[0], tcol[1], tcol[2]); }
  sky.setAttribute('color', new THREE.Float32BufferAttribute(scol, 3));
  var skyMesh = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); skyMesh.userData.noTile = true; skyMesh.renderOrder = -10; scene.add(skyMesh);
  skyMesh.matrixAutoUpdate = true;   // (v0.10.52) 하늘은 카메라를 따라온다 — 서초구 1:1(4.5km)에서는 원점에 둔 반지름 2.2km 하늘 밖으로 나가 **하늘이 검게** 나왔다
  var cg = new G(), crng = TG.makeRNG(77);
  for (var ci = 0; ci < 18; ci++) { var cx2 = -800 + crng() * 2200, cz2 = -900 + crng() * 2000, cw = 180 + crng() * 200; cg.rect(cx2, cz2, cw, cw * 0.5, crng() * 3, 260 + crng() * 100, 0xffffff); }
  var cloudMesh = mesh(cg.build(), new THREE.MeshBasicMaterial({ map: TG.tex.cloud(), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, opacity: 0.9 }), false, false);
  cloudMesh.userData.noTile = true; cloudMesh.matrixAutoUpdate = true;   // 구름도 카메라를 따라온다(main renderFrame) — 조각으로 나누지 않는다

  // 도로 리본(링크 전부)
  var road = new G(), mark = new G(), props = new G(), busTextGeo = new G(), signFaces = {};
  var YEL = 0xf0c000, WHT = 0xf2f2ee, BLU = 0x2f6fd6;
  function Pt(p, off, lift) { var b9 = p.bk ? p.bk * Math.max(-p.half, Math.min(p.half, off)) : 0; return [p.x + p.rx * off, p.y + b9 + (lift || 0), p.z + p.rz * off]; }   /* (v0.10.155) 옆 기울기(p.bk) — 포장 폭 밖(난간·도류대 메움)은 가장자리 높이 그대로 */
  // dw = 다음 표본의 반폭 − 이 표본의 반폭. 길 폭이 달라지는 구간에서 **가장자리에 붙는 것**(포장·가장자리선·난간)은 이 값을 넘겨 다음 토막과 이어지게 한다
  //  — 종전에는 토막마다 제 폭으로만 그려, 다리 난간이 판자처럼 한 장씩 벌어지고 흰 선도 계단으로 끊겼다(v0.10.216 · 반포대교)
  function endOff(off, dw) { return dw ? off + (off < 0 ? -dw : dw) : off; }
  function ribbon(gb, a, b, oa, ob, lift, color, uvS, dw) {
    var pa = endOff(oa, dw), pb = endOff(ob, dw), A0 = Pt(a, oa, lift), B0 = Pt(a, ob, lift), A1 = Pt(b, pa, lift), B1 = Pt(b, pb, lift);
    gb.quad(A0, B0, B1, A1, [0, 1, 0], color, uvS ? [[oa / uvS, a.s / uvS], [ob / uvS, a.s / uvS], [pb / uvS, b.s / uvS], [pa / uvS, b.s / uvS]] : null);
  }
  function wallQuad(gb, a, b, off, h0, h1, color, dw) {
    var ofb = endOff(off, dw), A0 = Pt(a, off, h0), A1 = Pt(a, off, h1), B0 = Pt(b, ofb, h0), B1 = Pt(b, ofb, h1);
    gb.quad(A0, B0, B1, A1, [a.rx, 0, a.rz], color, null); gb.quad(B0, A0, A1, B1, [-a.rx, 0, -a.rz], color, null);
  }
  function face(kind, x, y, z, rot, w, h) { (signFaces[kind] = signFaces[kind] || new G()).vquad(x, y, z, w, h, rot, 0xffffff, null); }
  // IC 분기점 직진 차단봉(황·흑 줄무늬)
  walls.forEach(function (W) {
    if (!W.icEnd) return;
    var cx = (W.x1 + W.x2) / 2, cz = (W.z1 + W.z2) / 2, len = Math.hypot(W.x2 - W.x1, W.z2 - W.z1), rot = Math.atan2(W.tz, W.tx) + Math.PI / 2, y = groundAt(cx, cz);
    props.box(cx, y + 0.55, cz, len, 0.5, 0.3, 0xf2c200, { rotY: rot });
    var ux = (W.x2 - W.x1) / (len || 1), uz = (W.z2 - W.z1) / (len || 1);
    for (var k = -1; k <= 1; k++) props.box(cx + ux * k * len / 3, y + 0.55, cz + uz * k * len / 3, 1.2, 0.52, 0.32, 0x15171a, { rotY: rot });
    props.box(cx, y + 0.15, cz, len + 0.2, 0.3, 0.4, 0xc9c5ba, { rotY: rot });
  });
  // 램프가 링 가장자리를 가로지르는 곳(±16m)은 가드레일을 비운다 — 진입·진출로가 벽에 막히지 않는다. 램프가 있는 쪽(lateral 부호)만.
  // 램프가 본선 포장 안을 달리는 구간(가속·감속차로)을 표시한다 — 그 구간에서는 램프의 가장자리선을 그리지 않는다.
  // 그리지 않으면 램프 차로선이 본선 차로를 가로질러 이어져 보였다(소유자: 「연결도로선이 본선도로까지 이어짐」).
  // ⚠ `nearest().dist` 는 **가로(lateral) 거리**다 — 본선이 **끝난 뒤**에도 그 중심선 연장 위에 있으면 작게 나온다.
  //   그래서 분기점 너머 램프들이 「본선 포장 안」으로 잘못 잡혀 **포장이 아예 안 그려졌다** — 운전석에서는 길이 뚝 끊겨 보였다
  //   (소유자 2026-09-16: 「도로와 도로가 잘 연결되어야 하는데」 · 「아직도 중간에 끊어져 있어」).
  //   진짜로 겹치는 구간만 참이 되도록 **세로(along) 잔여값**까지 본다 — 끝점에 붙어 잘린 투영이면 이 값이 크다.
  links.forEach(function (Lm) {
    if (!Lm.oneWay) return;
    for (var mi = 0; mi < Lm.N; mi++) {
      var mp = Lm.pts[mi], mq = nearest(mp.x, mp.z, 'no');
      var alo = mq ? (mp.x - mq.x) * mq.tx + (mp.z - mq.z) * mq.tz : 99;
      mp.inMain = !!(mq && mq.dist <= mq.p.half - 1.5 && Math.abs(alo) <= 3 && Math.abs(mq.y - mp.y) < 1.5);
    }
  });
  var rampPts = []; links.forEach(function (Lr) { if (Lr.oneWay || Lr.id === 'gate') for (var ri = 0; ri < Lr.N; ri++) rampPts.push(Lr.pts[ri]); });   // 관문 길도 포함 — 순환도로 방호벽이 출구를 막고 있었다
  function shoreEdge(p, side) {   // 이 표본의 그쪽 가장자리 밖 8m 안이 물이고, 4m 안에 다른 포장이 없는가(물가 가드레일 자리)
    var any = false, d;
    for (d = 1.5; d <= 8; d += 2.1) if (isWater(p.x + p.rx * side * (p.half + d), p.z + p.rz * side * (p.half + d))) { any = true; break; }
    if (!any) return false;
    var wet = false;
    for (d = -0.4; d <= 8; d += 0.7) {   /* 0.3 = 벽이 서는 선 — 그 안쪽 −0.4 부터 본다 · 그 선부터 다른 도로 포장(가장자리 0.5m 여유)에 걸리면 안 세운다 */
      var x = p.x + p.rx * side * (p.half + d), z = p.z + p.rz * side * (p.half + d), cs = roadCands(x, z), paved = !!(city && city.onRoad && city.onRoad(x, z));
      for (var c9 = 0; c9 < cs.length && !paved; c9++) if (cs[c9].p.link !== p.link && cs[c9].dist <= cs[c9].half + 0.5) paved = true;
      if (paved) { if (d < 4) return false; break; }
      if (d > 0 && isWater(x, z)) wet = true;
    }
    return wet;
  }
  function shoreClear(L, i, x, z) {   // 벽 자리가 제 길의 포장 안쪽으로 파고들지 않는가(급커브 안쪽에서는 이웃 표본의 포장 안으로 들어온다 — 그런 토막은 세우지 않는다)
    for (var j = -3; j <= 4; j++) { var pj = L.P(i + j), lat = (x - pj.x) * pj.rx + (z - pj.z) * pj.rz, alo = (x - pj.x) * pj.tx + (z - pj.z) * pj.tz; if (Math.abs(alo) <= 2.6 && Math.abs(lat) < pj.half - 0.2) return false; }
    return true;
  }
  function rampGap(L, p, side) {
    if (!L.closed) return false;
    // 램프가 본선 옆을 지나거나 합류하는 구간에서는 방호벽·난간을 비운다(실제 IC 도 합류부에 방호벽이 끊긴다).
    // 탐색 반경 18 → 26m, 측방 띠 9.5~24 → 7.5~28m: 원호에서 가속차로로 바뀌는 구간(측방 13~19m)에서
    // 램프 중심선이 본선 방호벽 선(반폭 −0.4 = 16.6m) 위를 지나 차가 벽에 걸려 멈췄다.
    for (var k = 0; k < rampPts.length; k++) { var rp = rampPts[k]; if (Math.abs(rp.x - p.x) > 26 || Math.abs(rp.z - p.z) > 26) continue; var lat = (rp.x - p.x) * p.rx + (rp.z - p.z) * p.rz; var alo = (rp.x - p.x) * p.tx + (rp.z - p.z) * p.tz;
      if (Math.abs(alo) <= 12 && Math.sign(lat) === side && Math.abs(lat) > 1.2 && Math.abs(lat) < 28) return true; }
    return false;
  }
  links.forEach(function (L) {
    var segs = L.closed ? L.N : L.N - 1;
    for (var i = 0; i < segs; i++) {
      var p = L.P(i), q = L.P(i + 1), half = p.half, hw = p.f > 0.5, ramp = L.oneWay, dw = Math.abs(q.half - half) < 1.5 ? q.half - half : 0;
      var noseZone = L.splitEnd && (L.total - p.s) < 46;   // 램프 분기점 앞: 난간·방호벽을 세우지 않는다(램프가 이 선을 가로지른다)
      // `inMain`(본선 포장 안)은 **차선·옆치마에만** 쓴다 — 포장은 언제나 그린다.
      // 전에는 포장까지 건너뛰어서, 본선 중심선 연장 위에 있는 램프 구간이 통째로 안 그려졌다(가로 거리만 보는 판정 탓).
      // 겹쳐 그려도 램프 노면은 2cm 위라 어른거리지 않는다. 「도로가 중간에 끊긴다」의 진짜 원인이 이 건너뛰기였다.
      var overMain = ramp && p.inMain;                     // 본선 포장 안 = 본선이 이미 깔았다
      ribbon(road, p, q, -half, half, (ramp || L.id === 'gate') ? 0.04 : 0.02, 0xffffff, 8, dw);   // 포장은 언제나 그린다(겹쳐도 2cm 위 · 관문 길은 v0.10.154 부터 본선 높이에 맞춰지므로 램프처럼 4cm — 같은 평면이면 깜빡인다)
      // 분기점 뒤 **도류대(gore)** 를 포장으로 메운다 — 소유자(2026-09-16): 「아직도 중간에 끊어져 있어」.
      // 두 갈래가 갈라지자마자 가운데가 잔디로 드러나 운전석에서는 길이 끊긴 것처럼 보였다(실측: S IC 는 분기 20m 뒤부터 포장 없음).
      if (ramp && L.id.indexOf('on') === 0 && p.s < 70) {
        var mate = null;
        for (var mi = 0; mi < links.length; mi++) if (links[mi].id === 'off' + L.id.slice(2)) mate = links[mi];
        if (mate) {
          var mA = null, mB = null, dA = 1e9, dB = 1e9;
          for (var oi = 0; oi < mate.N; oi++) {
            var op = mate.pts[oi];
            var d1 = Math.hypot(op.x - p.x, op.z - p.z); if (d1 < dA) { dA = d1; mA = op; }
            var d2 = Math.hypot(op.x - q.x, op.z - q.z); if (d2 < dB) { dB = d2; mB = op; }
          }
          if (mA && mB) {
            var latA = (mA.x - p.x) * p.rx + (mA.z - p.z) * p.rz, latB = (mB.x - q.x) * q.rx + (mB.z - q.z) * q.rz;
            var sgG = latA >= 0 ? 1 : -1;
            var fill = Math.min(Math.abs(latA) - mA.half, Math.abs(latB) - mB.half);
            if (fill > half + 0.2 && fill < half + 26 && Math.abs(p.y - mA.y) < 1.2) ribbon(road, p, q, sgG * (half + Math.min(0, dw)), sgG * fill, 0.04, 0xffffff, 8);
          }
        }
      }
      // 노면 옆치마(4m 벽)는 **정말로 지형이 꺼진 곳**에만 세운다.
      // 램프가 본선 포장 위를 나란히 달리는 구간에서는 이 벽이 차로 가운데를 가로지르는 「턱」으로 보였다
      // (소유자: 「매끈하게 연결되어야 하는데 턱이 있고 차들이 도로에 반쯤 들어가서 달리고 있음」).
      for (var ws = -1; ws <= 1 && !overMain; ws += 2) {   // 본선 위에 겹친 램프에는 옆치마를 세우지 않는다
        var wex = p.x + p.rx * ws * half, wez = p.z + p.rz * ws * half;
        var wox = p.x + p.rx * ws * (half + 7), woz = p.z + p.rz * ws * (half + 7);
        var wq = nearest(wex, wez, true);
        var covered = wq && wq.link !== L && wq.dist <= wq.p.half + 1 && Math.abs(wq.p.y - p.y) < 1.5;   // 다른 도로 포장 위
        if (!covered && p.y + (p.bk || 0) * ws * half - groundAt(wox, woz) > 0.5) wallQuad(props, p, q, ws * half, -4, 0.02, 0x6b6a5e, dw);   /* 기운 램프는 그 가장자리 높이로(v0.10.155) */
      }
      var LIFT = (ramp || L.id === 'gate') ? 0.07 : 0.05;
      if (ramp) {
        var ru = (i + 0.5) / L.N, inMerge = L.mergeFrom > 0 ? ru > L.mergeFrom : ru < 0.42, dsh = (i % 2) === 0;
        // 넓어진 이음부(taperHalf 구간)에서는 램프 가장자리선을 긋지 않는다 —
        // 선이 노면을 대각으로 가로질러 「V」 자로 보였다(소유자: 「차선이 대각으로 그려져 있는 부분 전부 없애고」).
        if (!p.inMain && p.half < 6.4 && (!inMerge || dsh)) { ribbon(mark, p, q, half - 0.3, half - 0.16, LIFT, WHT, null, dw); ribbon(mark, p, q, -half + 0.16, -half + 0.3, LIFT, WHT, null, dw); }
      }
      else if (L.kind === 'circuit') {   // 서킷: 흰 가장자리선, 코너 연석(적·백), 출발선(체크), 코너 앞 러버콘
        ribbon(mark, p, q, half - 0.5, half - 0.32, LIFT, WHT); ribbon(mark, p, q, -half + 0.32, -half + 0.5, LIFT, WHT);
        if (p.kappa > 0.012) for (var cs = -1; cs <= 1; cs += 2) ribbon(mark, p, q, cs * (half - 0.3), cs * (half + 0.5), LIFT + 0.02, (i % 2) ? 0xe53935 : 0xffffff);
        if (i === 0) for (var cc = 0; cc < 6; cc++) ribbon(mark, p, q, -half + cc * half / 3, -half + (cc + 1) * half / 3, LIFT + 0.02, (cc % 2) ? WHT : 0x1b1d20);
        if (p.kappa < 0.006 && L.P(i + 10).kappa > 0.018 && L.P(i + 1).kappa < 0.006) for (var co = -1; co <= 1; co += 2) { var cp = Pt(p, co * (half + 1.2), 0); props.cylinder(cp[0], cp[1], cp[2], 0.28, 0.06, 0.75, 6, 0xff7a00); }
        // 제동 표지(바닥 띠) — 코너 앞 45·30·15m 세 곳. 가장 가까운 것은 주황·나머지는 파랑(상용 서킷의 브레이크 보드와 같은 구실)
        if (p.kappa < 0.008) for (var bb = 0; bb < 3; bb++) { var ka = 5 + bb * 5;
          if (L.P(i + ka).kappa > 0.018 && L.P(i + ka - 3).kappa < 0.012) ribbon(mark, p, q, -half + 0.7, half - 0.7, LIFT + 0.015, bb === 0 ? 0xff6a00 : 0x2a6ff0); }
      }
      else if (!hw) {
        ribbon(mark, p, q, -0.3, -0.15, LIFT, YEL); ribbon(mark, p, q, 0.15, 0.3, LIFT, YEL);
        ribbon(mark, p, q, half - 2.37, half - 2.23, LIFT, WHT, null, dw); ribbon(mark, p, q, -half + 2.23, -half + 2.37, LIFT, WHT, null, dw);
      } else {
        var dash = (i % 2) === 0, nHW = cfg.HW_LANES.length;
        for (var side = -1; side <= 1; side += 2) {
          // 차로 경계: 편도 4차로면 3곳. 1차로 경계는 버스전용차로가 있는 도로(경부고속도로)만 청색 실선, 나머지는 흰 점선
          for (var hk = 1; hk < nHW; hk++) {
            var hb = 0.25 + cfg.LANE_W * hk;
            if (hk === 1 && busAt(L, p)) {   // 청색 복선: 1차로(버스전용차로)를 확보한다 — 경부고속도로 연결로 + (v0.10.144) 순환 본선의 경부고속도로 구간
              ribbon(mark, p, q, side * (hb - 0.42), side * (hb - 0.22), LIFT, BLU);
              ribbon(mark, p, q, side * (hb + 0.08), side * (hb + 0.28), LIFT, BLU);
            }
            else if (dash) ribbon(mark, p, q, side * (hb - 0.07), side * (hb + 0.07), LIFT, WHT);
          }
          ribbon(mark, p, q, side * (0.25 + cfg.LANE_W * nHW - 0.07), side * (0.25 + cfg.LANE_W * nHW + 0.07), LIFT, WHT);
          var barOk = !noseZone && !rampGap(L, p, side);   // 방호벽을 비운 자리에는 **지주(말뚝)도 세우지 않는다** —
          if (barOk) wallQuad(props, p, q, side * (half - 0.4), 0.55, 0.85, 0xd9dde2);   // 벽만 지우고 말뚝을 남겨 램프가 말뚝으로 막혀 있었다(소유자 지적)
          if (barOk && i % 2 === 0) { var gp = Pt(p, side * (half - 0.4), 0); props.box(gp[0], gp[1] + 0.4, gp[2], 0.12, 0.8, 0.12, 0x8f959c, {}); }
          var w0 = Pt(p, side * (half - 0.4), 0), w1 = Pt(q, side * (half - 0.4), 0);
          if (barOk) walls.push({ x1: w0[0], z1: w0[2], x2: w1[0], z2: w1[2], lk: L.id, y: p.y, kind: 'rail' });
        }
        var medNose = noseZone || (L.cityStart && p.s < 70);   // 도시 진입부 70m · 램프 분기부: 중앙분리대를 세우지 않는다
        p.med = !medNose;   // 점검용 — 이 점에 중앙분리대가 서 있는가
        if (!medNose) {
          wallQuad(props, p, q, -0.35, 0, 0.85, 0xb9b6ad); wallQuad(props, p, q, 0.35, 0, 0.85, 0xb9b6ad); ribbon(props, p, q, -0.35, 0.35, 0.85, 0xc8c5bc);
          var m0 = Pt(p, 0, 0), m1 = Pt(q, 0, 0); walls.push({ x1: m0[0], z1: m0[2], x2: m1[0], z2: m1[2], lk: L.id, y: p.y, kind: 'med' });
        } else {                                               // 벽 대신 황색 복선(도시 도로와 같은 표시)
          ribbon(mark, p, q, -0.40, -0.24, LIFT, YEL); ribbon(mark, p, q, 0.24, 0.40, LIFT, YEL);
        }
        if (i % 10 === 0 && !medNose) {   // 가로등은 **중앙분리대 위에만** — 분리대가 없는 도시 진입부·분기부에서는 차로 한가운데 기둥이 됐다(2026-09-17 전체 점검)
          var pp = Pt(p, 0, 0), rot = Math.atan2(p.rx, p.rz);
          props.cylinder(pp[0], pp[1] + 0.8, pp[2], 0.14, 0.1, 11, 6, 0x8f959c); TG.facReg('hwLamp', pp[0], pp[2], 0.14, pp[1] + 0.8, pp[1] + 11.8, { link: L.id, i: i, med: !medNose });
          props.box(pp[0] + p.rx * 3, pp[1] + 11.6, pp[2] + p.rz * 3, 0.14, 0.14, 6, 0x8f959c, { rotY: rot }); props.box(pp[0] - p.rx * 3, pp[1] + 11.6, pp[2] - p.rz * 3, 0.14, 0.14, 6, 0x8f959c, { rotY: rot });
          props.box(pp[0] + p.rx * 5.6, pp[1] + 11.4, pp[2] + p.rz * 5.6, 0.5, 0.2, 0.9, 0xfff2c8, {}); props.box(pp[0] - p.rx * 5.6, pp[1] + 11.4, pp[2] - p.rz * 5.6, 0.5, 0.2, 0.9, 0xfff2c8, {});
        }
        // (v0.10.144) 노면 「버스전용」 글자도 전용차로가 있는 자리에서만 — 종전엔 모든 고속도로(올림픽대로·강남순환로 포함) 1차로에 30점마다 그렸다
        if (i % 30 === 0 && busAt(L, p)) for (var dirn = -1; dirn <= 1; dirn += 2) {
          var rot2 = Math.atan2(p.tx * dirn, p.tz * dirn), off = dirn * cfg.HW_LANES[0];
          busTextGeo.rect(p.x + p.rx * off + p.tx * dirn * 6, p.z + p.rz * off + p.tz * dirn * 6, 2.2, 4 * 2.4, rot2 + Math.PI, p.y + 0.06, 0xffffff);
        }
      }
      if (p.bridge) {   // 다리: 램프는 난간 없이 상판만(합류부에서 본선 위에 난간이 서지 않게)
        for (var s3 = -1; s3 <= 1; s3 += 2) { if (L.oneWay) break;
          if (!noseZone) { wallQuad(props, p, q, s3 * (half + 0.2), 0, 1.1, 0xc9cdd2, dw); ribbon(props, p, q, Math.min(s3 * (half - 0.05), s3 * (half + 0.2)), Math.max(s3 * (half - 0.05), s3 * (half + 0.2)), 0.015, 0xa9a59c, null, dw); }   // 포장 끝과 난간 사이 턱 — 물이 비치던 20cm
          var bp = Pt(p, s3 * (half + 0.2), 0), bq = Pt(q, s3 * (half + dw + 0.2), 0);
          var railOk = !L.oneWay && !noseZone && !rampGap(L, p, s3);
          if (railOk) props.box(bp[0], bp[1] + 0.55, bp[2], 0.16, 1.1, 0.16, 0x8f959c, {});
          if (railOk) walls.push({ x1: bp[0], z1: bp[2], x2: bq[0], z2: bq[2], lk: L.id, y: p.y, kind: 'bridge' });   // 램프 난간·램프 합류부 난간은 충돌 없음(시각만)
        }
        ribbon(props, p, q, -half - 0.3, half + 0.3, -0.9, 0xa9a59c, null, dw);
        if (i % 5 === 0) { var pc = Pt(p, 0, 0); props.box(pc[0], pc[1] - 5, pc[2], half * 1.2, 8, 1.6, 0x9d9a91, { rotY: Math.atan2(p.tx, p.tz) }); }
      }
      // (v0.10.153) 물가 가드레일 — 포장 바로 밖이 물(한강·하천)인데 방호벽·난간이 없던 가장자리. 전에는 고속도로 본선(램프 옆은 비움)과 양방향 다리에만 벽이 있어,
      //  강가를 도는 램프·연결로에서 포장을 1.7m 만 벗어나도 4.6m 아래 강바닥으로 뚝 떨어진 뒤 「물 복귀」로 되돌려졌다(트윈 onNW 자동 주행 실측 · 서초구 1:1 도 본선 22점·램프 13점이 열려 있었다 — scratch shore.py).
      //  다른 포장(합류하는 램프·시내 도로)이 4m 안에 붙어 있는 가장자리에는 세우지 않는다 — 벽이 길을 막으면 안 된다.
      if (!noseZone) for (var sw = -1; sw <= 1; sw += 2) {
        if ((hw || (p.bridge && !L.oneWay)) && !rampGap(L, p, sw)) continue;
        if (!shoreEdge(p, sw) || !shoreEdge(q, sw)) continue;
        var sp0 = Pt(p, sw * (half + 0.3), 0), sp1 = Pt(q, sw * (half + dw + 0.3), 0);   /* 포장 가장자리 바로 밖 — 안쪽(반폭 −0.4)에 세우면 충돌 원(반지름 1.7m)이 커브에서 걸렸다(트윈 offNE·onNW 실측) */
        if (!shoreClear(L, i, sp0[0], sp0[2]) || !shoreClear(L, i, sp1[0], sp1[2]) || !shoreClear(L, i, (sp0[0] + sp1[0]) / 2, (sp0[2] + sp1[2]) / 2)) continue;
        wallQuad(props, p, q, sw * (half + 0.3), 0.5, 0.82, 0xd9dde2, dw);
        if (i % 2 === 0) props.box(sp0[0], sp0[1] + 0.4, sp0[2], 0.12, 0.8, 0.12, 0x8f959c, {});
        walls.push({ x1: sp0[0], z1: sp0[2], x2: sp1[0], z2: sp1[2], lk: L.id, y: p.y, kind: 'shore' });
      }
      // 제한속도 표지(200m 마다, 양방향; 램프 제외)
      if (!ramp && i % 50 === 25) for (var dn = -1; dn <= 1; dn += 2) {
        if (hw && dn === 0) continue;
        var offS = dn * (half + 1.6), spotS = clearSpot(p.x + p.rx * offS, p.z + p.rz * offS, L, p.rx * dn, p.rz * dn);
        if (!spotS) continue;
        var sx = spotS[0], sz = spotS[1], rotS = Math.atan2(p.tx * dn, p.tz * dn) + Math.PI;
        props.cylinder(sx, p.y, sz, 0.06, 0.05, 2.9, 5, 0x8f959c); TG.facReg('limitSign', sx, sz, 0.06, p.y, p.y + 2.9, { link: L.id, i: i });
        var lim = L === ring ? ringRoadAt(p.x, p.z).limit : (L.limit || limitOf(p.kind));   // 순환 구간마다 제한속도가 다르다(올림픽대로·강남순환로 80) face(lim === 100 ? 'limit100' : lim === 80 ? 'limit80' : 'limit60', sx, p.y + 2.75, sz, rotS, 0.9, 0.9);
      }
    }
  });
  // 안내 갠트리
  // 안내표지 갠트리: dn2=+1 쪽 표지는 A 방향 운전자가, -1 쪽은 B 방향 운전자가 본다(textB 생략 시 같은 글).
  function gantry(L, i, text, textB) {
    var p5 = L.P(i);
    for (var dn2 = -1; dn2 <= 1; dn2 += 2) {
      var txt = dn2 > 0 ? text : (textB || text);
      var offG = dn2 * (p5.half + 1.2), spotG = clearSpot(p5.x + p5.rx * offG, p5.z + p5.rz * offG, L, p5.rx * dn2, p5.rz * dn2);
      if (!spotG) continue;                                     // 다리를 세울 자리가 차로 안뿐이면 세우지 않는다
      var gx = spotG[0], gz = spotG[1];
      props.cylinder(gx, p5.y, gz, 0.18, 0.15, 6.5, 6, 0x4a4f55); TG.facReg('gantry', gx, gz, 0.18, p5.y, p5.y + 6.5, { link: L.id, i: i });
      var rotG = Math.atan2(p5.tx * dn2, p5.tz * dn2) + Math.PI, cxg = p5.x + p5.rx * dn2 * (p5.half * 0.5), czg = p5.z + p5.rz * dn2 * (p5.half * 0.5);
      props.box((gx + cxg) / 2, p5.y + 6.6, (gz + czg) / 2, 0.2, 0.2, Math.hypot(gx - cxg, gz - czg), 0x4a4f55, { rotY: Math.atan2(p5.rx, p5.rz) });
      face('hw:' + txt, cxg, p5.y + 5.4, czg, rotG, 6, 2.2);
    }
  }
  gantry(ring, (jE + 20) % ring.N, '경부고속도로 · 제한 100'); gantry(ring, (jN + 20) % ring.N, '올림픽대로 · 제한 80');   // 버스전용차로는 경부고속도로 남쪽 연결로(link.busLane)에만 있다
  // IC 안내표지(강남·서초 축약): 연결로 도시 쪽 「순환고속도로 → ○○IC」, 분기 54m 전 「↱ ○○IC 진입」, 링 위 출구 500m·직전 「↗ ○○IC 출구」. 시내 방향 면에는 「강남역·시내 방향」.
  // [이름, 행선, 붙는 순환 구간] — 소유자 2026-09-17: 올림픽대로 = 동작대교·반포대교·한남대교 진출입로 · 경부고속도로 = 한남·잠원·반포·서초·양재IC ·
  // 강남순환로 = 선암·사당IC. 축약 지도에는 연결로가 8개뿐이라 **한남·잠원IC 는 아직 자리가 없다**(연결로를 더 내는 일은 다음 층).
  var IC_INFO = { E: ['서초IC', '서초대로·서초역 방향', '경부고속도로'], N: ['반포대교 진출입로', '반포대로·반포대교', '올림픽대로'], S: ['반포IC', '반포대로·고속터미널 방향', '경부고속도로'],
                  W: ['사당IC', '서초대로·사당 방향', '강남순환로'], NE: ['한남대교 진출입로', '강남대로·한남대교', '올림픽대로'], NW: ['동작대교 진출입로', '동작대로·동작대교', '올림픽대로'],
                  SE: ['양재IC', '강남대로·양재 방향', '경부고속도로'], SW: ['선암IC', '동작대로·선암 방향', '강남순환로'] };
  // 순환 고속도로 구간 이름: 북쪽 호 = 올림픽대로 · 서쪽 = 강남순환로 · 동쪽·남쪽 = 경부고속도로
  // 🚌 (v0.10.144) 버스전용차로가 있는 자리 — 소유자 「경부고속도로 버스중앙차로도 제대로 구현」.
  //  종전에는 링크 단위(link.busLane)라 762m 짧은 연결로 「경부고속도로」에만 있고, **순환 본선 가운데 「경부고속도로」로 불리는 긴 구간**(ringRoadAt)에는 없었다.
  //  이제 점 단위: 그 링크가 전용차로 링크이거나, 순환 본선의 경부고속도로 구간이면 1차로가 버스전용차로다(차선·AI 차로·위반·지정차로 예외·안내가 같은 함수를 쓴다).
  function busAt(L, p) {
    if (!L || !p) return false;
    if (L.busLane) return true;
    if (L !== ring) return false;
    if (p.bus === undefined) p.bus = ringRoadAt(p.x, p.z).name === '경부고속도로';
    return p.bus;
  }
  // ⏰ (v0.10.146) 전용차로 **운영 시간** — 소유자 2026-11-11 「경부고속도로 서울구간 양재-한남은 07시부터 21시까지이고 도로공사구간은 전일제」.
  //  busAt = 전용차로가 **그려진 자리**(청색 복선·노면 글자 — 시간과 무관) / busOn = **지금 시행 중**인가(AI 1차로 비우기·위반 기록·안내).
  //  시간 값은 코드에 없다 — data/laws.json buslane.hours 에서 main 이 넣는다(못 읽으면 종일 시행 = 종전 동작). 시계는 기기 시계(신호 시간표와 같다) · 검사는 setBusClock 으로 고정.
  var busHours = null, busClock = null;
  function busOn(L, p, date) {
    if (!busAt(L, p)) return false;
    if (!busHours || busHours.allDay) return true;
    var d = date || (busClock ? busClock() : new Date()), h = d.getHours() + d.getMinutes() / 60;
    return h >= busHours.from && h < busHours.to;
  }
  function ringRoadAt(x, z) {
    if (z < -120) return { name: '올림픽대로', limit: 80 };
    if (x < CXC - RA * 0.35) return { name: '강남순환로', limit: 80 };
    return { name: '경부고속도로', limit: cfg.HW_LIMIT_KMH };
  }
  conns.forEach(function (c) {
    var info = IC_INFO[c.ic] || [c.id, '']; c.icName = info[0]; c.icDest = info[1];
    gantry(c, Math.min(6, c.N - 1), (info[2] || '고속도로') + ' →|' + info[0] + ' · ' + info[1], '서초 · 시내 방향|' + (c.name || '') );
    gantry(c, Math.max(2, c.N - 18), '↱ ' + info[0] + ' 진입|' + info[1] + ' · 우측 램프', '강남역 · 시내 방향|직진');
  });
  // 🛰 관문 예고 표지(v0.10.40) — 관문은 바깥 차로(B 방향, 링 인덱스가 줄어드는 쪽)에서 갈라진다. 그 앞 약 250m·90m 에 세운다.
  //  소유자 2026-09-27: 「최초지도에서 디지털 트윈 지도로 어떻게 넘어가지」 — 달리면서 찾을 수 있어야 한다.
  if (gate && gate.j != null) {
    gantry(ring, (gate.j + 8 + 62) % ring.N, '본선|계속 주행', '관문 250m|다른 지도로 · 우측 차로');
    gantry(ring, (gate.j + 8 + 22) % ring.N, '본선|계속 주행', '관문 출구|다른 지도로 · 우측');
  }
  ring.exitsA.forEach(function (ex) {
    var c = ex.link.nextA && ex.link.nextA.link, info = c && IC_INFO[c.ic]; if (!info) return;
    gantry(ring, ((ex.atIndex - 45) % ring.N + ring.N) % ring.N, '↗ ' + info[0] + ' 출구 500m|' + info[1], '본선|계속 주행');
    gantry(ring, ((ex.atIndex - 12) % ring.N + ring.N) % ring.N, '↗ ' + info[0] + ' 출구|' + info[1] + ' · 우측', '본선|계속 주행');
  });
  mesh(busTextGeo.build(), SK ? SK.text(TG.tex.roadText('버스전용', '#2f6fd6')) : new THREE.MeshBasicMaterial({ map: TG.tex.roadText('버스전용', '#2f6fd6'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false, false);
  var roadMatT = new THREE.MeshLambertMaterial({ map: TG.tex.asphalt(), vertexColors: true }); roadMatT.userData.asphalt = true; TG.mats.road.push(roadMatT);
  mesh(road.build(), SK ? SK.link() : roadMatT, false, true);
  mesh(mark.build(), SK ? SK.marks() : new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), false, !!SK);
  Object.keys(signFaces).forEach(function (k) {
    var tex = k.indexOf('hw:') === 0 ? TG.tex.hwSign(k.slice(3)) : TG.tex.sign(k);
    mesh(signFaces[k].build(), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), false, false);   // 뒷면에 글씨가 거울로 비치지 않게 단면
  });

  // 나무·농가
  var trees = new G(), trng = TG.makeRNG(1234), placed = 0, treeSkip = 0;
  // **나무는 포장 위에 서지 않는다.** 연결로 가로수를 「그 도로의 가장자리」로만 계산해 심다 보니
  // 그 자리가 **다른 도로(순환도로·램프) 한가운데**인 경우가 있었다 — 차로 위에 나무가 서 있었다(소유자 신고).
  // 어디에 심든 이 문을 지나게 한다. 도로 반폭 + 3.5m 안이면 심지 않는다.
  function treeOK(x, z) {
    var q = nearest(x, z, true);
    if (q && q.dist < q.p.half + 3.5) return false;
    if (city && city.onRoadAny && city.onRoadAny(x, z)) return false;   // 도시 격자 포장도 피한다
    return true;
  }
  function tree(x, z, sc, dark) {
    if (!treeOK(x, z)) { treeSkip++; return; }
    var y = groundAt(x, z), col = dark ? [0x3f6b32, 0x476f38, 0x385f2c][placed % 3] : [0x4f8a3a, 0x5c9a42, 0x437a33][placed % 3];
    if (SK) { SK.tree(x, y - 0.1, z, sc * 0.92, dark); TG.facReg('tree', x, z, 0.22 * sc, y, y + 2.4 * sc); placed++; return; }
    trees.cylinder(x, y, z, 0.22 * sc, 0.16 * sc, 2.4 * sc, 5, 0x6b4a2b); TG.facReg('tree', x, z, 0.22 * sc, y, y + 2.4 * sc);
    trees.cylinder(x, y + 1.6 * sc, z, 2.1 * sc, 0.9 * sc, 2.2 * sc, 6, col, false);
    trees.cylinder(x, y + 3.2 * sc, z, 1.6 * sc, 0.6 * sc, 2.0 * sc, 6, col, false);
    trees.cylinder(x, y + 4.6 * sc, z, 1.1 * sc, 0.1, 1.8 * sc, 6, col, true);
    placed++;
  }
  for (var tI = 0; tI < 4000 && placed < 1500; tI++) {
    var tx2 = -880 + trng() * 2260, tz2 = -980 + trng() * 2160;
    if (tx2 > FLAT.x0 - 10 && tx2 < FLAT.x1 + 10 && tz2 > FLAT.z0 - 10 && tz2 < FLAT.z1 + 10) continue;   // ⚠ 정밀 지도에서는 이 상자가 좁아 **도심에 숲**이 섰다
    var hh2 = hBase(tx2, tz2) + river(tx2, tz2);
    if (hh2 < 0.3 || hh2 > 120) continue;
    var q8 = nearest(tx2, tz2, true); if (q8 && q8.dist < q8.p.half + 6) continue;   // tree() 안에서 한 번 더 본다
    if (trng() > (hh2 < 14 ? 0.22 : 0.8)) continue;
    tree(tx2, tz2, hh2 < 14 ? 0.9 + trng() * 0.6 : 1.4 + trng() * 1.4, hh2 > 30);
  }
  for (var i5 = 6; i5 < connE.N - 6; i5 += 8) { var p6 = connE.P(i5); if (p6.bridge) continue; for (var dn3 = -1; dn3 <= 1; dn3 += 2) tree(p6.x + p6.rx * dn3 * (p6.half + 3.5), p6.z + p6.rz * dn3 * (p6.half + 3.5), 0.9 + (i5 % 3) * 0.15, false); }
  // ---------- 한강 시설 · 서초구 남쪽 자연(소유자 설계) ----------
  // 반포대교·한남대교가 한강을 건너 올림픽대로에 붙으면서 생긴 자리에
  // 세빛섬·반포한강공원(북쪽) 과 우면산·양재시민의숲(남쪽)을 놓는다.
  // 지형 높이(hBase)는 손대지 않는다 — 봉우리를 넣으면 그 아래 도로가 함께 들려 파묻힌다(v0.9.2 교훈).
  var scenery = [];
  (function () {
    function farFromRoad(x, z, need) { var q = nearest(x, z, true); return !q || q.dist > q.p.half + need; }
    // ⚠ ①~④ 는 **축약 지도의 자리**다. 1 unit = 1 m 인 정밀 지도(서초역 일대 0.8km)에서 세빛섬·반포한강공원(실제 약 3km 북쪽)·
    //  우면산·양재시민의숲(실제 약 2~3km 남쪽)을 이 자리에 두면 **거짓 지리**가 된다. 정밀 지도에서는 그리지 않는다(v0.10.35).
    var FAKE_AT_1TO1 = !!(TG.MAP && TG.MAP.scale1to1);
    if (!FAKE_AT_1TO1) {
    // ① 세빛섬: 반포대교 동쪽 물 위 세 개의 원형 구조물(꽃봉오리). 수면 -1.3 위로 올라온다.
    var isles = [[204, -102, 12.5, 10.5], [228, -90, 9.5, 8.0], [186, -118, 7.5, 6.2]];
    isles.forEach(function (I, k) {
      var x = I[0], z = I[1], r = I[2], hh = I[3];
      if (!farFromRoad(x, z, 16)) return;
      props.cylinder(x, -1.6, z, r, r * 1.05, 1.5, 20, 0xb9bec4, true);                  // 부유 기초
      props.cylinder(x, -0.1, z, r * 0.86, r * 0.62, hh * 0.55, 20, 0xe9e4d6, true);      // 아래 꽃잎
      props.cylinder(x, -0.1 + hh * 0.55, z, r * 0.66, r * 0.34, hh * 0.45, 20, 0xf2eee2, true);   // 위 꽃잎
      props.cylinder(x, -0.1 + hh, z, r * 0.2, r * 0.1, 1.6, 12, 0xd7d3c8, true);
      for (var g2 = 0; g2 < 3; g2++) props.cylinder(x, -0.1 + hh * 0.2 + g2 * hh * 0.28, z, r * (0.88 - g2 * 0.2), r * (0.86 - g2 * 0.2), 0.28, 20, 0x6fa8d6, true);   // 유리 띠
      scenery.push({ kind: 'sebit', x: x, z: z, r: r, name: k === 0 ? '세빛섬' : null });
    });
    // 세빛섬 보행 연결교(반포대교 동쪽 보도에서 첫 섬으로)
    var bz = riverZ(178);
    props.box(190, -0.6, bz + 6, 26, 0.35, 2.6, 0xd9d3c4, { rotY: 0.42 });
    for (var pb = 0; pb < 4; pb++) props.cylinder(180 + pb * 7, -5.5, bz + 6 + pb * 3.1, 0.5, 0.5, 5.2, 8, 0x8f959c);

    // ② 반포한강공원: 강 남안 둔치(평지)에 잔디·산책로·자전거도로·나무. 다리와 링을 피해서 깐다.
    for (var px = -40; px <= 380; px += 10) {
      var zb = riverZ(px) + 60;                                  // 둔치 안쪽(도시 쪽)
      if (!farFromRoad(px, zb, 9)) continue;
      props.box(px, 0.06, zb, 10, 0.12, 26, 0x6f9a4c, {});        // 잔디밭
      props.box(px, 0.14, zb - 9, 10, 0.14, 3.2, 0xcfc7b4, {});   // 산책로
      props.box(px, 0.14, zb + 7, 10, 0.14, 2.6, 0xa9553a, {});   // 자전거도로(적색 포장)
      if (((px / 10) | 0) % 3 === 0) { tree(px + 3, zb - 12.5, 1.0, false); tree(px - 3, zb + 12, 0.9, false); }
      if (((px / 10) | 0) % 6 === 0) { props.box(px, 0.5, zb + 1.5, 1.8, 0.1, 0.5, 0x8a6a4a, {}); props.box(px, 0.25, zb + 1.5, 1.7, 0.5, 0.08, 0x8a6a4a, {}); }   // 벤치
    }
    scenery.push({ kind: 'park', x: 120, z: riverZ(120) + 60, name: '반포한강공원' });

    // ③ 우면산: 지형이 아니라 **초록 언덕 구조물** + 나무로 만든다(도로가 들리지 않는다).
    var UM = { x: 60, z: 462, r: 74, h: 58 };
    if (farFromRoad(UM.x, UM.z, 40)) {
      var y0 = groundAt(UM.x, UM.z);
      // GeoBuilder.cylinder 의 반경은 (아래, 위) 순서다 — 뒤집어 넣으면 사발처럼 위가 벌어진다.
      if (SK) SK.hill({ x: UM.x, y: y0, z: UM.z, r: UM.r, h: UM.h });
      else { props.cylinder(UM.x, y0, UM.z, UM.r, UM.r * 0.72, UM.h * 0.42, 26, 0x6f8f52, true);
      props.cylinder(UM.x + 6, y0 + UM.h * 0.42, UM.z - 4, UM.r * 0.72, UM.r * 0.40, UM.h * 0.36, 24, 0x5f8348, true);
      props.cylinder(UM.x + 10, y0 + UM.h * 0.78, UM.z - 7, UM.r * 0.40, UM.r * 0.10, UM.h * 0.24, 20, 0x54783f, true); }
      // 산의 숲. **경사면 높이를 원뿔 식으로 정확히 구해 그 위에 세운다** — 대충 놓으면 나무가 산 속에 파묻힌다.
      function slopeY(ur) {                                         // 아래 원뿔: 바닥 반경 r → 위 0.72r, 높이 h*0.42
        if (ur >= UM.r) return y0;
        if (ur >= UM.r * 0.72) return y0 + (UM.r - ur) / (UM.r * 0.28) * UM.h * 0.42;
        if (ur >= UM.r * 0.40) return y0 + UM.h * 0.42 + (UM.r * 0.72 - ur) / (UM.r * 0.32) * UM.h * 0.36;
        return y0 + UM.h * 0.78;
      }
      for (var ut = 0; ut < (SK ? 0 : 54); ut++) {
        var ua = ut * 2.399, ur = UM.r * (0.42 + 0.56 * ((ut % 8) / 8));
        var ux = UM.x + Math.cos(ua) * ur, uz = UM.z + Math.sin(ua) * ur;
        var uy = slopeY(ur) + 0.2;
        props.cylinder(ux, uy, uz, 0.34, 0.34, 2.0, 6, 0x6b5340, true);
        props.cylinder(ux, uy + 2.0, uz, 2.4, 0.5, 6.0, 8, ut % 3 ? 0x2f6b3a : 0x35753f, true);
      }
      for (var ub = 0; ub < 26; ub++) {                             // 산 아래 자락(평지)에는 일반 나무
        var ba2 = ub * 2.399 + 0.7, br2 = UM.r * (1.03 + 0.24 * ((ub % 5) / 5));
        tree(UM.x + Math.cos(ba2) * br2, UM.z + Math.sin(ba2) * br2, 1.1 + (ub % 3) * 0.2, true);
      }
      scenery.push({ kind: 'mount', x: UM.x, z: UM.z, r: UM.r, name: '우면산' });
    }

    // ④ 양재시민의숲: 경부고속도로 동쪽 숲(잔디·산책로·나무 무리 + 매헌 기념관 형태의 작은 전시동)
    // 숲은 **양재천 남쪽에서 시작한다** — 잔디밭은 한 높이의 평판이라 하천 도랑 위에 걸치면 허공에 뜬다.
    // (실제 양재시민의숲도 양재천 남안에 있다. 격자가 남쪽으로 내려간 지도에서는 하천이 이 자리까지 내려온다.)
    // ⚠ z1 을 486 에 못 박아 두면 하천이 더 남쪽으로 내려간 지도(1:1 정밀)에서 **z0 > z1 이 되어 상자가 뒤집힌다**
    //  (실측: 1:1 지도에서 z0 834 · z1 486 → 숲이 도시 한가운데 660 에 그려졌다). 깊이로 잡는다.
    //  축약 지도는 max 가 486 을 고르므로 값이 그대로다(기본 396→486 · 트윈 434→486).
    var YJ = { x0: 206, z0: Math.max(396, yjZ(264) + 22), x1: 322, z1: 0 };
    YJ.z1 = Math.max(486, YJ.z0 + 52);
    if (farFromRoad((YJ.x0 + YJ.x1) / 2, (YJ.z0 + YJ.z1) / 2, 26)) {
      var gy = groundAt((YJ.x0 + YJ.x1) / 2, (YJ.z0 + YJ.z1) / 2);
      props.box((YJ.x0 + YJ.x1) / 2, gy + 0.06, (YJ.z0 + YJ.z1) / 2, YJ.x1 - YJ.x0, 0.12, YJ.z1 - YJ.z0, 0x6f9a4c, {});
      for (var wk = 0; wk < 3; wk++) props.box((YJ.x0 + YJ.x1) / 2, gy + 0.14, YJ.z0 + 18 + wk * 26, YJ.x1 - YJ.x0 - 12, 0.14, 3.0, 0xcfc7b4, {});
      props.box((YJ.x0 + YJ.x1) / 2, gy + 0.14, (YJ.x0 + YJ.x1) / 2 * 0 + (YJ.z0 + YJ.z1) / 2, 3.0, 0.14, YJ.z1 - YJ.z0 - 10, 0xcfc7b4, {});
      for (var yt = 0; yt < 54; yt++) {
        var yx = YJ.x0 + 8 + ((yt * 37) % (YJ.x1 - YJ.x0 - 16)), yz = YJ.z0 + 8 + ((yt * 61) % (YJ.z1 - YJ.z0 - 16));
        if (Math.abs(((yz - YJ.z0 - 18) % 26)) < 4) continue;      // 산책로는 비운다
        tree(yx, yz, 1.05 + (yt % 4) * 0.14, yt % 4 === 0);
      }
      var mx2 = YJ.x0 + 22, mz2 = YJ.z1 - 22;
      props.box(mx2, gy + 3.0, mz2, 18, 6.0, 12, 0xe6e0d2, {});     // 기념관 본관
      props.box(mx2, gy + 6.4, mz2, 19, 0.8, 13, 0x8b6f4a, { noBottom: true });
      props.box(mx2, gy + 0.9, mz2 - 7.4, 6.0, 1.8, 1.0, 0xd7d3c8, {});
      props.cylinder(mx2 + 11, gy, mz2 - 9, 0.13, 0.11, 9, 6, 0x8f959c); TG.facReg('flag', mx2 + 11, mz2 - 9, 0.13, gy, gy + 9); props.box(mx2 + 11.8, gy + 8.1, mz2 - 9, 1.6, 1.0, 0.05, 0xffffff, {});
      scenery.push({ kind: 'park', x: (YJ.x0 + YJ.x1) / 2, z: (YJ.z0 + YJ.z1) / 2, name: '양재시민의숲' });
    }

    }   // ①~④ 끝(정밀 지도에서는 건너뜀)

    // ⑤ 다리 교각: 물 위 상판 아래에 기둥을 세운다(반포대교·한남대교·동작대교·순환도로 강 구간)
    [conns[1], conns[4], conns[5], ring].forEach(function (L) {
      if (!L) return;
      for (var i = 0; i < L.N; i++) {
        var p = L.P(i); if (!p.bridge || i % 5 !== 0) continue;
        var deck = p.y - 0.12;   // 상판보다 낮게 — 낮은 다리에서 교각 머리와 가로보가 차로 위로 솟아 보였다(v0.10.215)
        for (var sg = -1; sg <= 1; sg += 2) {
          var qx = p.x + p.rx * sg * (p.half * 0.55), qz = p.z + p.rz * sg * (p.half * 0.55);
          props.cylinder(qx, -6.4, qz, 1.35, 1.6, deck + 6.4, 10, 0x9aa0a8, false); TG.facReg('pier', qx, qz, 1.6, -6.4, deck - 0.8, { link: L.id, i: i });
        }
        props.box(p.x, deck - 0.55, p.z, p.half * 1.5, 0.5, 2.2, 0xa9afb6, { rotY: Math.atan2(p.tx, p.tz) });   // 가로보
      }
    });
  })();

  buildGateSigns((city.mapId || '').indexOf('twin') >= 0);   // 관문 광장·표지 — **props.build() 앞에서** 담는다
  mesh(trees.build(), lambertVC, true, false);
  mesh(props.build(), lambertVC, true, false);
  var farm = new G(), frng = TG.makeRNG(55);
  for (var fi = 0; fi < 40; fi++) {
    var fx = -250 + frng() * 850, fz = -230 + frng() * 800, fh = hBase(fx, fz);
    if (fx > FLAT.x0 - 10 && fx < FLAT.x1 + 10 && fz > FLAT.z0 - 10 && fz < FLAT.z1 + 10) continue;   // ⚠ 정밀 지도에서는 **도심에 농가**가 섰다
    if (fh < 0.5 || fh > 12) continue;
    var q9 = nearest(fx, fz, true); if (!q9 || q9.dist < 24 || q9.dist > 120) continue;
    var fw = 8 + frng() * 8, fd = 6 + frng() * 6, fy = groundAt(fx, fz);
    farm.box(fx, fy + 1.8, fz, fw, 3.6, fd, [0xe8e2d4, 0xd9cfc0, 0xc9d3dd][fi % 3], {});
    farm.box(fx, fy + 4.0, fz, fw + 0.6, 0.8, fd + 0.6, [0x8a4a3a, 0x3b4a58, 0x6d4f3a][fi % 3], {});
  }
  mesh(farm.build(), lambertVC, true, true);

  // ---------- 잠수교(반포대교 아래 낮은 다리) + 침수 통제 ----------
  // 반포대교(conns[5]) 다리 구간 아래 −0.55m 에 낮은 상판. 평소엔 수면(−1.3) 위로 드러나고, 비가 오면 수면이 올라 잠긴다 → 양쪽 끝 차단봉·「잠수교 통제」 표지가 선다.
  var jamsu = { x: 0, z: 0, ends: [] }, jamsuGroup = new THREE.Group(), jg = new G(), jb = new G();
  (function () {
    var L5 = null, first = -1, last = -1;   // 반포대교(conns[5])가 강을 건너지 않는 축약 지도에서는 강을 건너는 첫 연결로(한남대교) 아래에 둔다
    [conns[5], conns[1], conns[4]].forEach(function (Lc) { if (L5) return; for (var q = 0; q < Lc.N; q++) if (Lc.pts[q].bridge) { L5 = Lc; break; } });
    if (!L5) return; jamsu.link = L5;
    for (var i5 = 0; i5 < L5.N; i5++) if (L5.pts[i5].bridge) { if (first < 0) first = i5; last = i5; }
    if (first < 0) return;
    for (var i6 = first; i6 < last; i6++) {
      var a = L5.P(i6), b = L5.P(i6 + 1);
      jg.quad([a.x + a.rx * -4.2, -0.55, a.z + a.rz * -4.2], [a.x + a.rx * 4.2, -0.55, a.z + a.rz * 4.2], [b.x + b.rx * 4.2, -0.55, b.z + b.rz * 4.2], [b.x + b.rx * -4.2, -0.55, b.z + b.rz * -4.2], [0, 1, 0], 0x9a9a92, null);
      for (var cs = -1; cs <= 1; cs += 2) jg.quad([a.x + a.rx * cs * 4.2, -0.55, a.z + a.rz * cs * 4.2], [a.x + a.rx * cs * 4.6, -0.3, a.z + a.rz * cs * 4.6], [b.x + b.rx * cs * 4.6, -0.3, b.z + b.rz * cs * 4.6], [b.x + b.rx * cs * 4.2, -0.55, b.z + b.rz * cs * 4.2], [0, 1, 0], 0xc9c5ba, null);
      if (i6 % 6 === 0) jg.cylinder(a.x, -6, a.z, 1.1, 1.1, 5.6, 8, 0x7d7d76);   // 교각
    }
    var mid = L5.P(Math.floor((first + last) / 2)); jamsu.x = mid.x; jamsu.z = mid.z;
    [first, last].forEach(function (ie, k) {
      var e = L5.P(ie); jamsu.ends.push({ x: e.x, z: e.z });
      jb.box(e.x, -0.2, e.z, 8.4, 0.5, 0.3, 0xf2c200, { rotY: Math.atan2(e.tx, e.tz) + Math.PI / 2 });
      for (var kk = -1; kk <= 1; kk++) jb.box(e.x + e.rx * kk * 2.8, -0.2, e.z + e.rz * kk * 2.8, 1.2, 0.52, 0.32, 0x15171a, { rotY: Math.atan2(e.tx, e.tz) + Math.PI / 2 });
      jb.cylinder(e.x + e.rx * 4.9, -0.55, e.z + e.rz * 4.9, 0.08, 0.08, 3.0, 5, 0x4a4f55);
      var sgn = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ map: TG.tex.hwSign('잠수교 통제|수위 상승 · ' + ((L5.name || '').split(' · ')[1] || '상판') + ' 이용'), side: THREE.DoubleSide }));
      sgn.position.set(e.x + e.rx * 4.9, 2.0, e.z + e.rz * 4.9); sgn.rotation.y = Math.atan2(e.tx, e.tz) + (k === 0 ? Math.PI : 0); jamsuGroup.add(sgn);
    });
    var jm = new THREE.Mesh(jg.build(), lambertVC); jm.matrixAutoUpdate = false; jm.updateMatrix(); jm.receiveShadow = true; scene.add(jm);
    var jbm = new THREE.Mesh(jb.build(), lambertVC); jamsuGroup.add(jbm);
    jamsuGroup.visible = false; scene.add(jamsuGroup);
    var fsm = new THREE.MeshBasicMaterial({ map: TG.tex.sign('flood'), transparent: true, side: THREE.DoubleSide });
    for (var fx2 = -60; fx2 <= 400; fx2 += 115) { var fz = yjZ(fx2) + 18.5, fm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), fsm); fm.position.set(fx2, groundAt(fx2, fz) + 2.2, fz); jamsuGroup.add(fm); }   // 양재천 산책로 「통제」 표지(침수 때만)
  })();
  function setFlood(on) {
    flood = !!on;
    hanMesh.position.y = flood ? 1.2 : 0; streamMesh.position.y = flood ? 1.2 : 0;
    jamsuGroup.visible = flood;
  }

  return {
    links: links, ring: ring, circuit: circuit, gate: gate, buildGateSigns: buildGateSigns, connE: connE, connN: connN, conns: conns, rampsE: rE, rampsN: rN, walls: walls, cloudMesh: cloudMesh, skyMesh: skyMesh, waterMat: waterMat, bounds: { x0: X0 + 20, x1: X1 - 20, z0: Z0 + 20, z1: Z1 - 20 },
    trees: { placed: placed, skipped: treeSkip }, treeOK: treeOK,   // 검증: 포장 위에 심긴 나무가 있는지 본다
    heightAt: surfaceAt, footAt: footAt, slabAt: slabAt, liftAt: liftAt, groundAt: groundAt, nearestPaved: nearestPaved, ringRoadAt: ringRoadAt, busAt: busAt, busOn: busOn, setBusHours: function (h) { busHours = h || null; }, setBusClock: function (f) { busClock = f || null; }, busHours: function () { return busHours; }, icInfo: IC_INFO, hBase: hBase, isWater: isWater, riverZ: riverZ, yjZ: yjZ, scenery: scenery, nearest: nearest, onDeck: onDeck, laneOffsets: laneOffsets, shoulderOf: shoulderOf, limitOf: limitOf,
    setFlood: setFlood, get flood() { return flood; }, yjZ: yjZ, riverZ: riverZ, nearStream: nearStream, jamsu: jamsu,
    // 도시 노드에서 나가는 출구: {link, dirA:true}
    exitFor: function (node, dir) {
      for (var c = 0; c < conns.length; c++) if (node === conns[c].cityStart.node && dir === conns[c].cityStart.dir) return { link: conns[c], dirA: true };
      return null;
    },
  };
};
