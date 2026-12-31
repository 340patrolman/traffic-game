// 📽 보여주기(v0.10.165 · 교차로 관리 v0.10.172) — T-Book 에서 바로 열리는 **자동 시범 + 한 걸음씩 설명**. 주제: rear(후방 안전조치) · winter(겨울 폭설·결빙, v0.10.169) · tow(견인고리·견인줄, v0.10.170) · crash(사고 처리 순서, v0.10.198)
//  소유자(2026-11-28): 「라바콘으로 후방안전조치 … 바로 먼저 보여주고 하나하나 설명 · 통과를 하는 게 너무 많고 정보 전달이 제대로 되지 않아」.
//  첫 화면·인트로·조작 없이 현장이 나오고, 장면이 스스로 움직이며, 「이전·다음」으로 넘긴다. 끝에 「직접 해보기」(종전 ?drill=)와 「T-Book 으로」.
//  글·숫자는 data/laws.json 의 show 칸(T-Book 문장 그대로) — 코드에 적지 않는다. 차 속도·라바콘 개수·카메라 자리는 게임 설계값.
//  게임 규칙(점수·감점·사건 감독)은 돌지 않는다 — main 의 상태 'show' 에서 신호·교통·이 파일만 돈다.
TG.Show = function (G) {
  var self = this, THREE_ = THREE, city = G.city, scene = G.scene, camera = G.camera, traffic = G.traffic, signals = G.signals;
  var el = null, S = null;   // S = 지금 장면
  var EASE = function (t) { t = TG.clamp(t, 0, 1); return t * t * (3 - 2 * t); };

  function data(topic) { return G.laws && G.laws.show && G.laws.show[topic]; }

  // ---------- 자리: 편도 차로가 가장 많은 남북 길의 긴 구간에서 북쪽(−z)으로 달리는 방향. back = 사고 차에서 뒤(상류)로 m, lat = 중앙선에서 오른쪽 m ----------
  function place() {
    var xs = city.xs, zs = city.zs, bi = 0, bj = 0, best = -1, i, j;
    for (i = 0; i < xs.length; i++) for (j = 0; j < zs.length - 1; j++) {
      var len = zs[j + 1] - zs[j], sc = city.lanesOf('v', i) * 1000 + Math.min(len, 600);
      if (len >= 330 && sc > best) { best = sc; bi = i; bj = j; }
    }
    if (best < 0) return null;
    var len2 = zs[bj + 1] - zs[bj];
    return { i: bi, j: bj, x: xs[bi], z0: zs[bj] + TG.clamp(len2 - 280, 90, 140), n: city.lanesOf('v', bi), half: city.halfOf('v', bi), node: city.nodes[bi][bj], up: zs[bj + 1], d: 2 };
  }
  function P(back, lat) { return { x: S.L.x + lat, z: S.L.z0 + back }; }
  function lane(k) { return city.laneOff('v', S.L.i, k); }

  // ---------- 글자 표지(화면에서 늘 같은 크기) — 같은 글은 그림을 한 번만 만든다 ----------
  var LABELS = {};
  function labelMat(text, color) {
    var key = text + '|' + (color || ''); if (LABELS[key]) return LABELS[key];
    var cv = document.createElement('canvas'), c = cv.getContext('2d'), fs = 54, pad = 26;
    c.font = '800 ' + fs + 'px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    var w = Math.ceil(c.measureText(text).width) + pad * 2, h = fs + 34; cv.width = w; cv.height = h;
    c.font = '800 ' + fs + 'px "Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    c.fillStyle = 'rgba(8,12,22,.86)'; c.strokeStyle = color || '#ffcf3f'; c.lineWidth = 6;
    var r = 22; c.beginPath(); c.moveTo(r, 3); c.arcTo(w - 3, 3, w - 3, h - 3, r); c.arcTo(w - 3, h - 3, 3, h - 3, r); c.arcTo(3, h - 3, 3, 3, r); c.arcTo(3, 3, w - 3, 3, r); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = color || '#ffcf3f'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(text, w / 2, h / 2 + 3);
    var tex = new THREE_.CanvasTexture(cv); tex.minFilter = THREE_.LinearFilter;
    return (LABELS[key] = { mat: new THREE_.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }), w: w, h: h });
  }
  function label(text, back, lat, y, color) {
    var M = labelMat(text, color), sp = new THREE_.Sprite(M.mat);
    var hh = 0.045; sp.scale.set(hh * M.w / M.h, hh, 1); sp.renderOrder = 20;
    var p = P(back, lat); sp.position.set(p.x, y, p.z); S.labels.add(sp); return sp;
  }
  function bar(back0, back1, lat, color, wide) {
    var len = Math.abs(back1 - back0), m = new THREE_.Mesh(new THREE_.BoxGeometry(wide || 0.35, 0.05, len), new THREE_.MeshBasicMaterial({ color: color || 0xffcf3f }));
    var p = P((back0 + back1) / 2, lat); m.position.set(p.x, 0.09, p.z); S.marks.add(m); return m;
  }
  // 거리 자: 갓길 바깥에 노란 줄 + 50·100·150m 눈금. base = 사고 지점의 back(견인 편은 고장차가 50m 에 있다 · 후방 편은 0)
  function ruler(base) {
    var lat = S.L.half - 0.6, o = base || 0; bar(o, o + 150, lat, 0xffcf3f, 0.28);
    [0, 50, 100, 150].forEach(function (b) { var m = new THREE_.Mesh(new THREE_.BoxGeometry(2.2, 0.06, 0.5), new THREE_.MeshBasicMaterial({ color: 0xffcf3f })); var p = P(o + b, lat); m.position.set(p.x, 0.1, p.z); S.marks.add(m); });
    [50, 100, 150].forEach(function (b) { label(b + 'm', o + b, lat + 2.2, 3.2); });
  }

  var CONE_K = 2.1;   // 폰에서 보이게 실제보다 크게(그림 설계값)
  // ---------- 라바콘 ----------
  //  lanes = 막는 차로 수(1 = 바깥 한 차로 · 2 = 두 차로). 50·100·150m 에 비스듬한 묶음 셋 + 막은 쪽 안쪽 경계 줄.
  function coneSpots(lanes) {
    var n = S.L.n, inner = lane(n - lanes) - 1.75, outer = lane(n - 1) + 1.5, out = [];
    // (v0.10.200) 개수 = 순찰차 2대의 보유량 × 이 길의 제한속도(js/cone-rule.js) — 시속 50km 면 19개. 3중 묶음에 먼저 쓰고 남는 것을 경계 줄에
    var fr = city.frameAt(P(0, 0).x, P(0, 0).z, TG.DIR_HEADING[S.L.d]), T = TG.ConeRule.count(2, (fr && fr.limit) || 50, lanes), row = [10, 27, 61, 78, 112, 129, 146], M = Math.max(lanes === 2 ? 4 : 3, Math.ceil((T - row.length) / 3)), R = Math.max(0, T - M * 3);
    for (var b = 0; b < Math.min(R, row.length); b++) out.push({ back: row[Math.round((b + 0.5) * row.length / Math.min(R, row.length) - 0.5)], lat: inner + 0.25, row: true });
    [50, 100, 150].forEach(function (c) {
      var m = M;
      for (var k = 0; k < m; k++) { var t = k / (m - 1); out.push({ back: c + 4 - t * 8, lat: outer + (inner + 0.25 - outer) * t, tier: c }); }
    });
    return out;
  }
  // 라바콘을 목표 자리로 — 없는 것은 위에서 내려와 놓이고, 있는 것은 미끄러져 간다. delay = 하나씩 놓이는 간격(초)
  //  o.base = 사고 지점의 back(견인 편 v0.10.191 · 고장차 50m — 50·100·150m 는 그 뒤로 잰다) · o.tierFirst = 50·100·150m 묶음을 먼저 놓고 경계 줄은 나중에
  function setCones(lanes, o) {
    o = o || {}; var base = o.base || 0, spots = coneSpots(lanes).map(function (sp) { return { back: sp.back + base, lat: sp.lat, row: sp.row, tier: sp.tier }; });
    var rank = spots.map(function (sp, k) { return k; });
    if (o.tierFirst) { var ord = spots.map(function (sp, k) { return k; }).sort(function (a, b) { var A = spots[a], B = spots[b]; return (A.tier ? 0 : 1) - (B.tier ? 0 : 1) || (A.tier || A.back) - (B.tier || B.back) || a - b; }); ord.forEach(function (k, r) { rank[k] = r; }); }
    spots.forEach(function (sp, k) {
      var c = S.cones[k];
      var jl = o.jitter ? (k % 2 ? 1 : -1) * (0.55 + 0.55 * Math.abs(Math.sin(k * 7.31))) : 0, jb = o.jitter ? Math.cos(k * 4.77) * 2.4 : 0;
      if (!c) {
        var cm = S.conePool[k];
        if (!cm) { cm = S.conePool[k] = G.iscene.coneMesh(0, 0, k % 2 === 0); cm.scale.setScalar(CONE_K); if (cm.material.emissive) cm.material.emissive.setHex(k % 2 === 0 ? 0xa84a00 : 0x6a2c00); }
        c = S.cones[k] = { mesh: cm, back: sp.back, lat: sp.lat, tb: sp.back, tl: sp.lat, born: o.instant ? -9 : S.t + rank[k] * (o.delay === undefined ? 0.09 : o.delay), hit: 0 };
        S.group.add(c.mesh);
      }
      c.tb = sp.back + jb; c.tl = sp.lat + jl; c.from = { back: c.back, lat: c.lat }; c.mt = o.instant ? -9 : S.t + (o.wait || 0);
      if (o.instant) { c.back = c.tb; c.lat = c.tl; }
    });
    while (S.cones.length > spots.length) S.group.remove(S.cones.pop().mesh);
    // 차량 AI 에게 막힌 차로를 알린다(막은 차로의 차는 안쪽으로 옮기고 서행 — js/traffic.js zones)
    var zs = [], n = S.L.n, o0 = P(0, 0);
    for (var q = 0; q < lanes; q++) zs.push({ x: o0.x, z: o0.z, d: S.L.d, axis: 'v', idx: S.L.i, lane: n - 1 - q, back: 150 + base });   // 막힌 구간 = 맨 뒤 라바콘까지
    traffic.control.zones = zs;
  }
  function clearCones() { S.cones.forEach(function (c) { S.group.remove(c.mesh); }); S.cones = []; traffic.control.zones = []; }
  function updateCones() {
    for (var k = 0; k < S.cones.length; k++) {
      var c = S.cones[k], u = EASE((S.t - c.mt) / 1.1);
      if (c.from && S.t >= c.mt) { c.back = c.from.back + (c.tb - c.from.back) * u; c.lat = c.from.lat + (c.tl - c.from.lat) * u; if (u >= 1) c.from = null; }
      var p = P(c.back, c.lat), a = S.t - c.born;
      c.mesh.visible = a >= 0; c.mesh.position.set(p.x, a < 0.35 && a >= 0 ? (1 - a / 0.35) * 2.2 : 0, p.z); c.mesh.rotation.set(0, 0, 0);
    }
  }

  // ---------- 순찰차(방패) ----------
  function patrol(back, lat, yaw, visible) {
    var pl = G.player, p = P(back, lat);
    pl.teleport(p.x, p.z, TG.DIR_HEADING[S.L.d] + yaw); pl.setSiren(true); pl.hazard = true; pl.mesh.visible = visible !== false;
    S.patrol = { back: back, lat: lat, yaw: yaw, on: visible !== false };
  }
  function patrolAway() { patrol(60, S.L.half + 60, 0, false); }   // 길 밖 먼 곳에 감춘다(교통은 순찰차 둘레만 남긴다)
  function patrolParked() { patrol(40, lane(S.L.n - 1) - 0.4, -0.26, true); }

  // ---------- 지나가는 차 ----------
  function spawnCar(k, back, v) {
    var p = P(back, lane(k));
    for (var i = 0; i < traffic.cars.length; i++) { var o = traffic.cars[i]; if (Math.abs(o.pos.x - p.x) < 2.4 && Math.abs(o.pos.z - p.z) < 16) return null; }
    var types = ['sedan', 'hatch', 'suv', 'sedan', 'suv', 'van'];
    return traffic.spawn({ at: { x: p.x, z: p.z, d: S.L.d, node: S.L.node }, v: v, cruise: v + 1.5, straight: true, violator: false, trait: null, laneIdx: k, type: types[S.spawnN++ % types.length] });
  }
  function updateTraffic(dt) {
    if (S.L.junction) { updateJunctionTraffic(dt); return; }
    S.spawnT -= dt;
    if (S.spawnT <= 0 && !S.noSpawn) {
      var snowy = S.topic === 'winter';
      S.spawnT = snowy ? 2.2 : 1.5;
      var n = S.L.n, k = S.spawnN % (S.maxLane || n);
      if (S.avoid !== undefined && k === S.avoid) k = Math.max(0, k - 1);
      if (S.avoid2 !== undefined && (k === S.avoid2 || k === S.avoid)) k = k % Math.max(1, n - 2);
      spawnCar(k, Math.min(270, S.L.up - S.L.z0 - 14), snowy ? 7 : 12);
    } else if (S.noSpawn) S.spawnN++;
    var cs = traffic.cars;
    for (var i = cs.length - 1; i >= 0; i--) { var c = cs[i]; if (c.mode === 'drive' && c.pos.z - S.L.z0 < -70) traffic.remove(c); }
  }

  // ---------- 최초 충격용 라바콘: 한 대가 못 보고 치고 지나간다 ----------
  var HIT_BACK = 168;
  function impactReset() {
    var n = S.L.n;
    if (!S.first) { S.first = G.iscene.coneMesh(0, 0, true); S.first.scale.setScalar(CONE_K * 1.35); if (S.first.material.emissive) S.first.material.emissive.setHex(0xa84a00); S.group.add(S.first); }
    var p = P(HIT_BACK, lane(n - 1) - 0.6); S.first.position.set(p.x, 0, p.z); S.first.rotation.set(0, 0, 0); S.first.visible = true;
    if (S.hitCar) { scene.remove(S.hitCar.mesh); S.hitCar = null; }
    if (!S.hitMesh) S.hitMesh = new THREE_.Mesh(TG.vehmesh.build('sedan', 0x6f7d94, false), new THREE_.MeshLambertMaterial({ vertexColors: true }));
    var mesh = S.hitMesh; scene.add(mesh); S.hitCar = { mesh: mesh, back: 232, lat: lane(n - 1) - 0.6, v: 15, hit: -1 };
    S.hitT = 0;
  }
  function updateImpact(dt) {
    var H = S.hitCar; if (!H) return;
    S.hitT += dt;
    if (H.hit < 0 && H.back <= HIT_BACK + 2.4) { H.hit = S.t; S.pop = label('퍽!', HIT_BACK, H.lat + 1.5, 4.2, '#ff6b5a'); if (TG.audio.thump) TG.audio.thump(1); if (S.voice) TG.haptic(TG.HAPTIC.bad); }
    if (H.hit >= 0) {
      H.v = Math.max(0, H.v - 7 * dt);                       // 소리를 듣고 급히 줄이며 왼쪽(열린 차로)으로
      H.lat += (lane(S.L.n - 3) - H.lat) * Math.min(1, dt * 0.9);
      var a = S.t - H.hit, q = P(HIT_BACK - Math.min(a, 1.1) * 7, lane(S.L.n - 1) - 0.6 + Math.min(a, 1.1) * 2.4);
      S.first.position.set(q.x, Math.max(0.3, Math.sin(Math.min(1, a / 1.1) * Math.PI) * 2.1), q.z); S.first.rotation.set(Math.min(a * 5, 4.6), 0, Math.min(a * 3, 1.5));
      if (S.pop && a > 1.8) { S.labels.remove(S.pop); S.pop = null; }
    }
    H.back -= H.v * dt;
    var p = P(H.back, H.lat); H.mesh.position.set(p.x, RY, p.z); H.mesh.rotation.y = TG.DIR_HEADING[S.L.d] + (H.hit >= 0 && H.v > 1 ? 0.07 : 0);
    if (S.hitT > 9) impactReset();
  }

  // ---------- 불꽃신호기 · 경찰관 ----------
  function flares(on) {
    S.flares.forEach(function (f) { S.group.remove(f); }); S.flares = [];
    if (!on) return;
    var outer = lane(S.L.n - 1) + 1.2, inner = lane(S.L.n - 2) - 1.2;
    [0, 1, 2, 3].forEach(function (k) { var t = k / 3, p = P(186 - t * 22, outer + (inner - outer) * t), m = S.flarePool[k] || (S.flarePool[k] = G.iscene.flareMesh(p.x, p.z)); m.position.set(p.x, 0, p.z); m.scale.set(1.6, 1.6, 1.6); S.group.add(m); S.flares.push(m); });
  }
  function officer(on) {
    S.officer = null; if (S.officerA) S.officerA.rig.group.visible = false; if (S.folk) S.folk.forEach(function (a) { a.rig.group.visible = false; });
    if (!on || !TG.Character || !TG.Character.actor) return;
    var s = P(42, lane(S.L.n - 1) + 1.2), t = P(30, S.L.half + 2.2), a = S.officerA;
    if (!a) a = S.officerA = TG.Character.actor(scene, G.terrain, 'officer', s.x, s.z, Math.PI / 2);
    a.pos.x = s.x; a.pos.z = s.z; a.v = 0; a.heading = Math.PI / 2; a.rig.group.visible = true; a.goTo(t.x, t.z, 1.5); a.face(0); S.officer = a;
  }

  // ---------- ❄️ 겨울 편(v0.10.169) — 눈 내리는 낮. 글은 laws.json show.winter, 여기는 장면만(차 속도·자리·크기는 게임 설계값) ----------
  function block(w, h, d, color, back, lat, y, opacity) {
    var m = new THREE_.Mesh(new THREE_.BoxGeometry(w, h, d), new THREE_.MeshBasicMaterial({ color: color, transparent: opacity !== undefined, opacity: opacity === undefined ? 1 : opacity, depthWrite: opacity === undefined }));
    var p = P(back, lat); m.position.set(p.x, y, p.z); S.marks.add(m); return m;
  }
  // 장면용 차(교통 AI 밖 — 우리가 움직인다). 열쇠마다 한 번만 만들고 다시 쓴다
  function prop(key, type, color) {
    var pk = TG.PatrolCar && TG.PatrolCar.kindOf(type), m = S.props[key]; if (!m && pk) { m = S.props[key] = TG.PatrolCar.build(pk); m.rotation.order = 'YXZ'; }
    if (!m) m = S.props[key] = new THREE_.Mesh(TG.vehmesh.build(type, color, false), new THREE_.MeshLambertMaterial({ vertexColors: true }));
    scene.add(m); S.live.push(m); return m;
  }
  function putCar(m, back, lat, yaw) { var p = P(back, lat); m.position.set(p.x, RY, p.z); m.rotation.y = TG.DIR_HEADING[S.L.d] + (yaw || 0); }
  // 서 버린 차(교통 AI 안) — 뒤차가 스스로 줄을 선다
  function stuck(k, back, type, yaw) {
    var p = P(back, lane(k));
    for (var i = traffic.cars.length - 1; i >= 0; i--) { var o = traffic.cars[i]; if (Math.abs(o.pos.x - p.x) < 2.4 && Math.abs(o.pos.z - p.z) < 14) traffic.remove(o); }
    var c = traffic.spawn({ at: { x: p.x, z: p.z, d: S.L.d, node: S.L.node }, v: 0, straight: true, violator: false, trait: null, laneIdx: k, type: type, pack: true });
    if (c) { c.cruise = 0; c.speedK = 0; c.v = 0; S.stuck.push({ c: c, x: p.x, z: p.z, h: TG.DIR_HEADING[S.L.d] + (yaw || 0) }); }
    return c;
  }
  function holdStuck() {
    for (var i = 0; i < S.stuck.length; i++) { var q = S.stuck[i], c = q.c; c.v = 0; c.cruise = 0; c.pos.x = q.x; c.pos.z = q.z; if (c.mesh) { c.mesh.position.x = q.x; c.mesh.position.z = q.z; c.mesh.rotation.y = q.h; } }
  }
  function clearWinter() {
    S.live.forEach(function (m) { scene.remove(m); }); S.live = [];
    S.stuck.forEach(function (q) { if (traffic.cars.indexOf(q.c) >= 0) traffic.remove(q.c); }); S.stuck = [];
    S.slide = null; S.pair = null; S.noSpawn = false; S.tow = null; S.maxLane = undefined; S.tail = null;
    S.blink.forEach(function (m) { if (m.parent && m.parent !== S.marks) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); } }); S.blink = [];
  }
  function clearRoad(back0, back1) {
    for (var i = traffic.cars.length - 1; i >= 0; i--) { var c = traffic.cars[i]; if (c.mode !== 'drive') continue; var bk = c.pos.z - S.L.z0, lt = c.pos.x - S.L.x; if (bk > back0 && bk < back1 && lt > 0) traffic.remove(c); }
  }
  // 모든 차로를 비스듬히 막는 라바콘 줄
  function coneWall(back) {
    var a = lane(0) - 1.4, z = lane(S.L.n - 1) + 1.5, m = S.L.n * 2 + 1;
    for (var k = 0; k < m; k++) { var t = k / (m - 1), cm = S.wallPool[k] || (S.wallPool[k] = G.iscene.coneMesh(0, 0, k % 2 === 0)); cm.scale.setScalar(CONE_K); var p = P(back + 7 - t * 14, a + (z - a) * t); cm.position.set(p.x, RY, p.z); scene.add(cm); S.live.push(cm); }
  }
  function slideReset() { S.slide = { m: prop('slide', 'sedan', 0x7d3b46), back: 150, lat: lane(S.L.n - 2), v: 13, yaw: 0, t: 0 }; putCar(S.slide.m, 150, lane(S.L.n - 2), 0); }
  function updateSlide(dt) {
    var q = S.slide; if (!q) return; q.t += dt;
    if (q.back <= 98) {                                        // 얼음 위: 줄지 않고 돌면서 바깥으로 흐른다
      q.v = Math.max(0, q.v - 3.2 * dt); q.yaw = Math.min(2.2, q.yaw + q.v * 0.017 * dt * 9); q.lat += (S.L.half - 1.2 - q.lat) * Math.min(1, dt * 0.45 * (q.v / 6));
    }
    q.back -= q.v * dt; putCar(q.m, q.back, q.lat, q.yaw);
    if (q.t > 10) { q.back = 150; q.lat = lane(S.L.n - 2); q.v = 13; q.yaw = 0; q.t = 0; }
  }
  // 같은 길을 두 속도로 — 80 과 40(laws.json 「계산 예」). 화면 속 빠르기의 비 = 2 : 1
  function updatePair(dt) {
    var q = S.pair; if (!q) return;
    q.t += dt;
    var again = q.t > 7.5 || !q.seen; if (q.t > 7.5) q.t = 0; q.seen = true;
    q.cars.forEach(function (c) { var back = 168 - c.v * q.t; putCar(c.m, back, c.lat, 0); var p = P(back, c.lat); c.tag.position.set(p.x, c.y, p.z); });
    // 카메라는 40 으로 가는 차를 뒤에서 따라간다 — 80 으로 가는 차가 앞으로 벌어지는 것이 보인다
    var sb = 168 - 11.1 * q.t, portrait = window.innerHeight > window.innerWidth, cp = P(sb + (portrait ? 34 : 28), S.L.half + 5), lp = P(sb - 26, lane(1));
    S.camTo = [cp.x, portrait ? 15 : 11, cp.z]; S.lookTo = [lp.x, 0, lp.z]; if (again) { S.cam = S.camTo.slice(); S.look = S.lookTo.slice(); }
  }
  function enterWinter(st) {
    var id = st.id, n = S.L.n, half = S.L.half, T = st.labels || [];
    patrolAway();
    if (id === 'forecast') {
      patrol(42, half - 1.4, 0, true);
      for (var k = 0; k < 11; k++) { var bk = 14 + (k % 4) * 2.6, tier = Math.floor(k / 4), lt = half + 1.0 + tier * 0.55; block(1.5, 0.6, 1.9, k % 2 ? 0x2f6fc4 : 0x3d82d8, bk, lt, 0.42 + tier * 0.62); block(1.52, 0.12, 0.5, 0xf2f4f7, bk, lt, 0.44 + tier * 0.62); }
      label(T[0], 18, half + 1.5, 4.4);
    }
    if (id === 'ice') {
      S.avoid = n - 2; S.avoid2 = n - 1; clearRoad(-30, 400);   // 차가 새로 나오는 곳(~270)보다 위까지 — 남은 차가 장면용 차를 뚫는다(독립 검수)
      block(7.4, 0.03, 52, 0x8fd6ff, 74, (lane(n - 2) + lane(n - 1)) / 2, 0.1, 0.5);
      [lane(0) - 1.9, half + 0.2].forEach(function (lt, i) { if (!i) return; for (var b = 40; b <= 110; b += 5) block(0.18, 1.1, 0.18, 0x59616e, b, lt, 0.55); block(0.12, 0.14, 72, 0x59616e, 75, lt, 1.15); });
      label(T[0], 66, lane(n - 3), 3.4, '#9fe0ff'); label(T[1], 100, half + 2.5, 6.4);
      slideReset();
    }
    if (id === 'speed') {
      S.noSpawn = true; clearRoad(-40, 320);
      S.pair = { t: 0, cars: [ { m: prop('fast', 'sedan', 0x8b2f3a), lat: lane(0), v: 22.2, y: 5.6 }, { m: prop('slow', 'suv', 0x2f6b8b), lat: lane(n - 1), v: 11.1, y: 3.4 } ] };
      S.pair.cars.forEach(function (c, i) { c.tag = label(T[i], 140, c.lat, c.y, i ? '#7ee08f' : '#ff6b5a'); });
      updatePair(0);
    }
    if (id === 'hill') {
      clearRoad(-30, 110);
      stuck(n - 2, 40, 'truck', 0.55); stuck(n - 1, 47, 'sedan', -0.3); stuck(n - 3, 52, 'suv', 0.2);
      for (var j = 0; j < n - 3; j++) stuck(j, 46 + j * 5, 'hatch', 0);
      label(T[0], 40, lane(n - 2), 6.4, '#ff6b5a'); label(T[1], 56, lane(1), 11.5);
    }
    if (id === 'control') {
      S.noSpawn = false; clearRoad(-60, 215); coneWall(150);
      patrol(137, (lane(0) + lane(n - 1)) / 2, -1.15, true);
      for (var u = 0; u < n; u++) stuck(u, 168 + ((u * 7) % 11), u % 2 ? 'suv' : 'sedan', 0);
      label(T[0], 146, half + 1.5, 4.2, '#ff6b5a'); label(T[1], 178, lane(0), 8.5, '#9fd0ff');
    }
    if (id === 'cold') {
      patrol(40, half - 1.4, 0, true); officer(true);
      label(T[0], 30, half + 0.5, 4.5, '#7ee08f'); label(T[1], 30, half + 0.5, 3.5, '#7ee08f');
    }
    if (id === 'end') { patrol(42, half - 1.4, 0, true); }
  }

  // ---------- 🪝 견인 편(v0.10.170) — 맑은 낮. 글은 laws.json show.tow, 여기는 장면만(줄 길이·속도·크기·색은 게임 설계값) ----------
  var ROPE = 4.6, PULL_V = 4;
  function sizeOf(m) { var g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); var bb = g.boundingBox; return { len: bb.max.z - bb.min.z, wid: bb.max.x - bb.min.x }; }
  // 장면용 부품(구멍·고리·줄) — mesh 는 바깥에서 자리 잡는다
  function part(geo, color) { var m = new THREE_.Mesh(geo, new THREE_.MeshBasicMaterial({ color: color })); S.marks.add(m); return m; }
  // 비상등: 네 귀퉁이 주황 불이 깜박인다
  function blinkers(back, lat, sz) {
    [-1, 1].forEach(function (a) { [-1, 1].forEach(function (c) { var w = sz.wid / 2 - 0.4; S.blink.push(block(0.2, 0.11, 0.1, 0xffa51f, back + a * lampOut(sz, a, c * w), lat + c * w, 0.74)); }); });
  }
  // (v0.10.198) 새 차체는 모서리가 둥글어 네 귀퉁이 불이 허공에 떴다 — 그 자리 차체 겉면을 앞·뒤에서 쏘아 재서 붙인다
  function lampOut(sz, a, x) {
    var full = sz.len / 2 + 0.02; if (!sz.m) return full;
    var m = sz.m, keepP = m.position.clone(), keepR = m.rotation.y; m.position.set(0, 0, 0); m.rotation.y = 0; m.updateMatrixWorld(true);
    var hit = new THREE_.Raycaster(new THREE_.Vector3(-x, 0.74, -a * (full + 1)), new THREE_.Vector3(0, 0, a), 0, 2.2).intersectObject(m)[0];   // 차 앞 = +z = back 이 작은 쪽
    m.position.copy(keepP); m.rotation.y = keepR; m.updateMatrixWorld(true);
    return hit ? full + 1 - hit.distance + 0.02 : full;
  }
  function broken(back, lat, type) {
    var m = prop('tow_' + type, type, type === 'bus' ? 0x3f7f5a : 0x8d6a3b), sz = sizeOf(m);
    putCar(m, back, lat, 0);
    return { m: m, back: back, lat: lat, len: sz.len, wid: sz.wid };
  }
  function rope() { return part(new THREE_.BoxGeometry(0.1, 0.1, 1), 0xffd23f); }
  function putRope(r, a, b) {   // a, b = 세계 좌표 {x,z}
    var len = Math.max(0.1, Math.hypot(b.x - a.x, b.z - a.z));
    r.position.set((a.x + b.x) / 2, 0.55, (a.z + b.z) / 2); r.scale.set(1, 1, len); r.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }
  function towOfficer(back, lat, toBack, toLat) {
    if (!TG.Character || !TG.Character.actor) return;
    var p = P(back, lat), q = P(toBack, toLat), a = S.officerA, h = Math.atan2(q.x - p.x, q.z - p.z);
    if (!a) a = S.officerA = TG.Character.actor(scene, G.terrain, 'officer', p.x, p.z, h);
    a.pos.x = p.x; a.pos.z = p.z; a.v = 0; a.heading = h; a.rig.group.visible = true; a.goTo(p.x, p.z, 1); a.face(h); S.officer = a;
  }
  // 갓길·안전지대 표시(초록 바닥)
  function haven(back0, back1) { block(2.4, 0.03, back1 - back0, 0x3fcf6a, (back0 + back1) / 2, S.L.half - 1.4, 0.1, 0.4); }
  // 순찰차가 고장차 앞(back 이 작은 쪽)에 선 자리
  function towFrontBack(car) { return car.back - car.len / 2 - ROPE - G.player.len / 2 - 0.2; }
  // 순찰차 자리·고장차 앞 끝에서 줄을 긋는다
  function ropeBetween(r, pb, plat, car) { putRope(r, P(pb + G.player.len / 2 + 0.2, plat), P(car.back - car.len / 2, car.lat)); }
  // 끌려가는 차를 따라가는 카메라 — 처음부터 갓길에 닿을 때까지 크게 보인다
  function followTow(snap) {
    var mb = S.tow.mid.z - S.L.z0, portrait = window.innerHeight > window.innerWidth, c = P(mb + (portrait ? 25 : 22), S.L.half + (portrait ? 6.5 : 9)), l = P(mb - 8, 11.2);
    S.camTo = [c.x, portrait ? 13.5 : 11, c.z]; S.lookTo = [l.x, 0, l.z]; if (snap) { S.cam = S.camTo.slice(); S.look = S.lookTo.slice(); }
  }
  function pullReset() {
    var Q = S.tow, c = Q.car; Q.t = 0; Q.s = 0; Q.v = 0; Q.pb = Q.pb0; Q.plat = c.lat0;
    c.back = c.back0; c.lat = c.lat0; Q.front = P(c.back - c.len / 2, c.lat); Q.mid = P(c.back, c.lat);
    putCar(c.m, c.back, c.lat, 0); patrol(Q.pb, Q.plat, 0, true); ropeBetween(Q.rope, Q.pb, Q.plat, c);
    Q.tag.position.set(Q.mid.x, 3.4, Q.mid.z);
    if (Q.danger) { putDanger(Q, P(Q.pb + G.player.len / 2 + 0.2, Q.plat), Q.front); speedBox(Q); }
  }
  // 끌기: 순찰차가 앞으로 가며 갓길로 붙고, 고장차는 줄 길이를 지키며 따라온다(줄은 늘어나지 않는다)
  function updatePull(dt) {
    var Q = S.tow, c = Q.car; Q.t += dt;
    if (Q.t > (Q.loop || 13)) { pullReset(); if (!Q.fixed) followTow(true); return; }
    if (!Q.fixed) followTow(false);
    if (Q.t < (Q.wait || 1.2)) return;
    var total = 34, l1 = S.L.half - 1.4;
    Q.v = Math.min(PULL_V, Q.v + 1.1 * dt); if (Q.s > total - 7) Q.v = Math.max(0, Math.min(Q.v, (total - Q.s) * 0.6));
    Q.s = Math.min(total, Q.s + Q.v * dt);
    var at = function (s) { return { back: Q.pb0 - s, lat: c.lat0 + (l1 - c.lat0) * EASE(s / 20) }; };
    var n = at(Q.s), n2 = at(Q.s + 0.5), p0 = P(n.back, n.lat), p1 = P(n2.back, n2.lat), h = Math.atan2(p1.x - p0.x, p1.z - p0.z);
    Q.pb = n.back; Q.plat = n.lat; patrol(n.back, n.lat, h - TG.DIR_HEADING[S.L.d], true);
    var back = G.player.len / 2 + 0.2, R = { x: p0.x - Math.sin(h) * back, z: p0.z - Math.cos(h) * back };
    var F = Q.front, d = Math.hypot(F.x - R.x, F.z - R.z);
    if (d > ROPE) { F.x = R.x + (F.x - R.x) * ROPE / d; F.z = R.z + (F.z - R.z) * ROPE / d; }
    var M = Q.mid, e = Math.hypot(M.x - F.x, M.z - F.z) || 1; M.x = F.x + (M.x - F.x) * (c.len / 2) / e; M.z = F.z + (M.z - F.z) * (c.len / 2) / e;
    var ch = Math.atan2(F.x - M.x, F.z - M.z); c.m.position.set(M.x, RY, M.z); c.m.rotation.y = ch;
    putRope(Q.rope, R, F);
    Q.tag.position.set(M.x, 3.4, M.z);
    if (Q.danger) { putDanger(Q, R, F); speedBox(Q); }
  }
  // 고리: 컷 셋을 14초마다 되풀이 — ⓐ 트렁크 공구함에 누운 고리 ⓑ 범퍼 마개가 빠진다 ⓒ 앞에서 다가와 돌며 구멍에 끝까지 들어간다
  function updateHook() {
    var Q = S.tow, t = S.t % HOOK_CUT[2], cut = hookCut(t), h = TG.DIR_HEADING[S.L.d];
    if (cut !== Q.cut) { Q.cut = cut; hookCam(Q, cut, true); } else hookCam(Q, cut, false);   // 컷이 바뀌면 카메라가 끊어 넘어간다(장면을 열 때는 enter 가 shot 뒤에 다시 맞춘다)
    var bp = P(Q.rear - 0.55, Q.lat0 - 0.15), hp, u;
    if (cut === 0) { Q.hook.visible = true; Q.hook.position.set(bp.x, Q.deck + 0.2 + RY, bp.z); Q.hook.rotation.set(0, h + 0.9, 0); }
    else if (cut === 1) Q.hook.visible = false;
    else { u = EASE((t - HOOK_CUT[1] - 0.5) / 2.8); hp = P(Q.hole - 0.14 - (1 - u) * 0.95, Q.lat); Q.hook.visible = true; Q.hook.position.set(hp.x, HOLE_Y + RY, hp.z); Q.hook.rotation.set(0, h, (1 - u) * Math.PI * 8); }
    // 범퍼 마개: ⓐ 닫힘 → ⓑ 1초 뒤 빠져서 바닥으로 → ⓒ 바닥에 놓여 있다
    var cu = cut === 0 ? 0 : cut === 2 ? 1 : EASE((t - HOOK_CUT[0] - 1) / 1.1), lift = Math.sin(Math.min(1, cu) * Math.PI) * 0.18;
    var cp = P(Q.hole - 0.02 - cu * 0.12, Q.lat + cu * 0.42); Q.cap.position.set(cp.x, HOLE_Y + (0.09 - HOLE_Y) * cu + lift, cp.z); Q.cap.rotation.set(-1.3 * cu, 0, 0);
    Q.tBox.visible = cut === 0; Q.xMuf.visible = Q.tMuf.visible = cut !== 1;
    Q.tHole.visible = cut === 2 || (cut === 1 && cu > 0.6); Q.tHook.visible = Q.xArm.visible = Q.tArm.visible = cut === 2;
  }
  // 뒤에서 오던 차가 서 있는 고장차를 늦게 보고 급히 피한다(되풀이). 17 → 8 → 14m/s 로 끊김 없이, 멀리 가서 사라진다
  function updateSwerve() {
    var Q = S.tow, t = S.t % 14, u1 = Math.min(Math.max(t - 3, 0), 1.5), u2 = Math.min(Math.max(t - 4.5, 0), 1.5);
    var back = t < 3 ? 128 - 17 * t : 77 - (17 * u1 - 3 * u1 * u1) - (8 * u2 + 2 * u2 * u2) - 14 * Math.max(t - 6, 0), u = EASE((86 - back) / 22);
    var lat = Q.l0 + (lane(S.L.n - 3) - Q.l0) * u;
    putCar(Q.m, back, lat, u > 0 && u < 1 ? 0.2 * Math.sin(u * Math.PI) : 0); Q.m.visible = back > -65;
  }
  // 사고 차량: 위치를 먼저 남기고(스프레이 표시) → 한 대는 순찰차가 끌고 → 움직이는 한 대는 스스로 갓길로 → 차로가 열린다
  function updateCrash(dt) {
    var Q = S.tow, B = Q.other; updatePull(dt);
    var t = Q.t;
    Q.marks.forEach(function (m, k) { m.visible = t > 1.2 + k * 0.22; });
    var u = EASE((t - 7.5) / 4.5), back = B.back0 + (B.back1 - B.back0) * u, lat = B.lat0 + (S.L.half - 1.4 - B.lat0) * EASE((t - 7.5) / 3);
    putCar(B.m, back, lat, B.yaw0 * (1 - EASE((t - 7.5) / 1.4)) - (u > 0 && u < 1 ? 0.14 * Math.sin(u * Math.PI) : 0));
    var open = t > 12;
    Q.open.visible = open; Q.openTag.visible = open; Q.haven.visible = t > 5.5; Q.tag.visible = t > 5.4; Q.markTag.visible = t > 1.2;
  }
  function updateTow(dt) {
    for (var i = 0; i < S.blink.length; i++) S.blink[i].visible = ((S.t % 0.8) < 0.45) !== !!S.blink[i].userData.alt;   // alt = 경광등 파랑(빨강과 번갈아)
    updateTail();
    var Q = S.tow; if (!Q) return;
    if (Q.kind === 'arrive') updateArrive();
    if (Q.kind === 'hook') updateHook();
    if (Q.kind === 'swerve') updateSwerve();
    if (Q.kind === 'pull') updatePull(dt);
    if (Q.kind === 'crash') updateCrash(dt);
    if (Q.kind === 'order') updateOrder();
    if (Q.kind === 'rope') {                                   // 순찰차가 앞에 와 선 뒤 줄이 이어진다
      var u = EASE((S.t - 0.4) / 3), pb = Q.pb0 - 12 * (1 - u);
      patrol(pb, Q.car.lat, 0, true); Q.rope.visible = u >= 1; if (u >= 1) ropeBetween(Q.rope, pb, Q.car.lat, Q.car);
    }
  }
  // 교통은 안쪽 차로로만 — 고장차 차로와 갓길 쪽은 비운다
  function towLanes(keep) {
    var n = S.L.n, o0 = P(0, 0), zs = [];
    S.maxLane = Math.max(1, keep);
    for (var k = S.maxLane; k < n; k++) zs.push({ x: o0.x, z: o0.z, d: S.L.d, axis: 'v', idx: S.L.i, lane: k, back: 150 });
    traffic.control.zones = zs;
    var edge = lane(S.maxLane) - 1.9;
    for (var i = traffic.cars.length - 1; i >= 0; i--) { var c = traffic.cars[i]; if (c.mode !== 'drive') continue; var bk = c.pos.z - S.L.z0, lt = c.pos.x - S.L.x; if (bk > -40 && bk < 400 && lt > edge) traffic.remove(c); }
  }
  // ---------- 🪝 견인 편 앞 컷(v0.10.191 · 소유자 2026-12-23 「B 카메라 연출형」) — 도착 · 후미 순찰차(2호차) · 라바콘 3중 ----------
  //  글은 laws.json show.tow(T-Book sop_dogma 「2차사고 방지 철칙」 문장 그대로), 여기는 장면만. 차 자리·시간·크기·색은 게임 설계값.
  //  순서는 게임 show.rear(순찰차 방패 → 라바콘)를 따랐다 — T-Book 「도착 즉시」 줄은 라바콘을 먼저 적는다(소유자 확인 대기).
  var ARRIVE_BACK = 62, TAIL_BACK = 88, TAIL_YAW = -0.26, ARRIVE_LOOP = 17;   // 도착 장면은 17초마다 처음부터 · 1호차 = 고장차(50m) 뒤 12m · 2호차 = 고장차 뒤 38m(30~50m 안) · 약 15도
  function heightOf(m) { var g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox.max.y; }
  function shoulderSpot() { return { back: ARRIVE_BACK - G.player.len / 2 - 3, lat: S.L.half + 0.6 }; }   // 내린 경찰관이 서는 차 흐름 바깥
  // 장면용 차에 비상등(네 귀퉁이 주황) · police 면 지붕 경광등(빨강·파랑 번갈아). S.blink 에 넣으면 깜박이고, 장면이 바뀔 때 치워진다
  function carLights(m, police) {
    var g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); var bb = g.boundingBox, PT = m.userData.patrol && TG.vehmesh.TYPES.police, L = PT ? PT.l : bb.max.z - bb.min.z, W = PT ? PT.w : bb.max.x - bb.min.x, H = bb.max.y;
    var add = function (w, h, d, color, x, y, z, alt) { var b = new THREE_.Mesh(new THREE_.BoxGeometry(w, h, d), new THREE_.MeshBasicMaterial({ color: color })); b.position.set(x, y, z); b.userData.alt = !!alt; m.add(b); S.blink.push(b); return b; };
    [-1, 1].forEach(function (a) { [-1, 1].forEach(function (c) { add(0.22, 0.16, 0.14, 0xffa51f, c * (W / 2 - 0.2), 0.78, a * (L / 2 + 0.02)); }); });
    if (police && !m.userData.bar) { add(0.4, 0.12, 0.3, 0xff2a2a, -0.24, H + 0.06, 0, false); add(0.4, 0.12, 0.3, 0x2a6bff, 0.24, H + 0.06, 0, true); }
  }
  // 후미 순찰차(2호차): drive = 뒤에서 달려와 고장차 뒤 38m 에 비스듬히 선다 · 아니면 이미 서 있다
  function tailCar(drive) {
    var m = prop('tow_tail', 'police', 0xf3f5f8); carLights(m, true);
    var far = Math.max(TAIL_BACK + 60, Math.min(230, S.L.up - S.L.z0 - 20));
    S.tail = { m: m, from: drive ? far : TAIL_BACK }; updateTail();
  }
  function updateTail() {
    var Q = S.tail; if (!Q) return;
    var u = Q.from === TAIL_BACK ? 1 : EASE((S.t - 0.3) / 4.4), back = Q.from + (TAIL_BACK - Q.from) * u, l1 = lane(S.L.n - 2);
    if (Q.m.userData.bar) TG.PatrolCar.flash(Q.m.userData.bar, S.t, true);
    putCar(Q.m, back, l1 + 0.6 * EASE((u - 0.6) / 0.4), TAIL_YAW * EASE((u - 0.72) / 0.28));
  }
  // 도착: 1호차가 뒤에서 와 고장차 뒤에 서고 → 왼쪽(차도측) 사이드미러로 뒤를 보고 → 차도측 문을 천천히 열고 내린다. 낮은 3인칭
  function doorGroup() {
    var g = S.doorG;
    if (!g) {
      g = S.doorG = new THREE_.Group();
      var a = new THREE_.Mesh(new THREE_.BoxGeometry(0.06, 0.62, 1.0), new THREE_.MeshLambertMaterial({ color: 0xf3f5f8 })); a.position.set(-0.03, 0.62, 0.5); g.add(a);
      var b = new THREE_.Mesh(new THREE_.BoxGeometry(0.05, 0.36, 0.82), new THREE_.MeshBasicMaterial({ color: 0x1d2630 })); b.position.set(-0.03, 1.13, 0.46); g.add(b);
    }
    scene.add(g); S.live.push(g); return g;
  }
  function arriveCam(snap) {
    var A = S.tow, portrait = window.innerHeight > window.innerWidth, k = EASE((((S.t % ARRIVE_LOOP) - 4) / 2));   // 선 뒤에는 문 쪽으로 다가간다
    var c = P(A.pb + (portrait ? 10.5 : 8.5) - k * 3.5, A.lat - (portrait ? 2.7 : 3.1) - k * 0.3), l = P(A.pb - 9 + k * 7, A.lat + 0.4 - k * 1.5);
    S.camTo = [c.x, (portrait ? 2.6 : 2.1) - k * 0.4, c.z]; S.lookTo = [l.x, 0.9, l.z]; if (snap) { S.cam = S.camTo.slice(); S.look = S.lookTo.slice(); }
  }
  function updateArrive() {
    var A = S.tow, t = S.t % ARRIVE_LOOP, W = G.player.wid || 1.9, Lp = G.player.len;
    if (t < A.lastT) { A.off = 0; officer(false); arriveCam(true); }   // 처음부터 다시
    A.lastT = t;
    var u = EASE((t - 0.3) / 3.6); A.pb = A.from + (ARRIVE_BACK - A.from) * u; patrol(A.pb, A.lat, 0, true);
    A.ltag.visible = t > 3.6; var lp = P(A.pb, A.lat); A.ltag.position.set(lp.x, 2.7, lp.z);
    var mirOn = t > 4.2 && t < 7.4, mp = P(A.pb - Lp * 0.2, A.lat - W / 2 - 0.14);
    A.ring.visible = mirOn && (t % 0.6) < 0.42; A.mtag.visible = mirOn; A.ring.position.set(mp.x, 1.08, mp.z); A.mtag.position.set(mp.x, 1.75, mp.z);
    var du = EASE((t - 6.4) / 2.6), hp = P(A.pb - Lp * 0.13, A.lat - W / 2 + 0.03);   // 문은 2.6초에 걸쳐 천천히
    A.door.visible = du > 0.02; A.door.position.set(hp.x, RY, hp.z); A.door.rotation.set(0, -0.95 * du, 0);
    A.dtag.visible = t > 6.4; A.dtag.position.set(hp.x - 1.4, 1.9, hp.z + 0.6);
    if (t > 8.2 && A.off === 0) { A.off = 1; towOfficer(A.pb - Lp * 0.13 + 0.7, A.lat - W / 2 - 0.75, A.pb - Lp, A.lat - W / 2 - 0.75); if (S.officer) { var w1 = P(A.pb - Lp / 2 - 0.9, A.lat - W / 2 - 0.7); S.officer.goTo(w1.x, w1.z, 1.4); } }
    if (A.off === 1 && S.officer && !S.officer.target) { A.off = 2; var sp = shoulderSpot(), w2 = P(sp.back, sp.lat); S.officer.goTo(w2.x, w2.z, 1.5); }   // 앞 모서리를 돌아 차 흐름 바깥으로
    arriveCam(false);
  }
  // ② 고리 — 근접 컷 셋: 트렁크 공구함 → 범퍼 마개 열기 → 끝까지 돌려 끼우기. 걸면 안 되는 부품(서스펜션 암·머플러)에 붉은 X
  var XMAT = null;
  function redX(back, lat, y) {
    if (!XMAT) {
      var cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = 128;
      c.lineCap = 'round'; c.strokeStyle = '#ffffff'; c.lineWidth = 30; c.beginPath(); c.moveTo(24, 24); c.lineTo(104, 104); c.moveTo(104, 24); c.lineTo(24, 104); c.stroke();
      c.strokeStyle = '#ff2a20'; c.lineWidth = 18; c.beginPath(); c.moveTo(24, 24); c.lineTo(104, 104); c.moveTo(104, 24); c.lineTo(24, 104); c.stroke();
      var tex = new THREE_.CanvasTexture(cv); tex.minFilter = THREE_.LinearFilter;
      XMAT = new THREE_.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    }
    var sp = new THREE_.Sprite(XMAT), p = P(back, lat); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 19; sp.position.set(p.x, y, p.z); S.labels.add(sp); return sp;   // 차체에 가려도 보이게(밑에 있다는 표시)
  }
  var HOLE_Y = 0.41, RY = 0.05;   // RY: 그려진 차도 높이(v0.10.209) — 차·라바콘·소품이 5cm 잠겼다
  var HOOK_CUT = [4.2, 7.8, 14];   // 컷이 바뀌는 시각(초) — 한 바퀴 14초
  function hookCut(t) { return t < HOOK_CUT[0] ? 0 : t < HOOK_CUT[1] ? 1 : 2; }
  function hookCam(Q, cut, snap) {
    var portrait = window.innerHeight > window.innerWidth, z = portrait ? 1.3 : 1.15, a, b;
    if (cut === 0) { a = [Q.rear + 2.3, Q.lat0 + 1.5, Q.deck + 1.55]; b = [Q.rear - 0.5, Q.lat0 - 0.1, Q.deck]; }
    else if (cut === 1) { a = [Q.hole - 1.25, Q.lat + 0.75, 0.86]; b = [Q.hole, Q.lat, 0.46]; }
    else { a = [Q.hole - 2.7, Q.lat + 2.3, 1.55]; b = [Q.hole, Q.lat, 0.5]; }
    var c0 = P(b[0] + (a[0] - b[0]) * z, b[1] + (a[1] - b[1]) * z), c1 = P(b[0], b[1]);
    S.camTo = [c0.x, b[2] + (a[2] - b[2]) * z, c0.z]; S.lookTo = [c1.x, b[2], c1.z]; if (snap) { S.cam = S.camTo.slice(); S.look = S.lookTo.slice(); }
  }
  // ④ 끌기 — 줄 양옆의 붉은 칠(서지 않는 자리)이 줄을 따라간다
  function putDanger(Q, R, F) {
    var dx = F.x - R.x, dz = F.z - R.z, len = Math.max(0.5, Math.hypot(dx, dz)), a = Math.atan2(dx, dz), px = Math.cos(a), pz = -Math.sin(a), mx = (R.x + F.x) / 2, mz = (R.z + F.z) / 2;
    Q.danger.forEach(function (m, k) { var s1 = k ? 1 : -1; m.position.set(mx + px * 1.35 * s1, 0.12, mz + pz * 1.35 * s1); m.rotation.set(0, a, 0); m.scale.set(1, 1, len + 0.8); });
    Q.dtag.position.set(mx + px * 2.4, 1.5, mz + pz * 2.4);
  }
  function speedBox(Q) {
    var b = el && el.querySelector('.sh-speed'); if (!b) return;
    var kmh = Math.round(Q.v * 3.6), lim = Q.lim;
    if (b.hidden) { b.hidden = false; b.innerHTML = '<span class="k">견인 속도</span><b></b><span class="u">km/h</span>' + (lim ? '<span class="lim">시속 ' + lim + 'km 이내</span><span class="g"><i></i></span>' : ''); }
    b.querySelector('b').textContent = kmh;
    if (lim) { var i = b.querySelector('.g i'); i.style.width = Math.min(100, kmh / lim * 100) + '%'; i.className = kmh > lim ? 'over' : ''; }
  }
  function enterTow(st) {
    var id = st.id, n = S.L.n, half = S.L.half, T = st.labels || [], l0 = lane(n - 2), car;
    towLanes(id === 'why' ? n - 3 : n - 2);
    patrolAway();
    if (id === 'arrive') {                                     // (v0.10.191) 도착 — 경광등+비상등 · 사이드미러 · 차도측 문 천천히
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car);
      var ring = part(new THREE_.TorusGeometry(0.24, 0.045, 8, 24), 0xffcf3f);
      S.tow = { kind: 'arrive', from: Math.min(150, S.L.up - S.L.z0 - 20), pb: ARRIVE_BACK, lat: l0, off: 0, lastT: 0, ring: ring, door: doorGroup(),
                ltag: label(T[0], ARRIVE_BACK, l0, 2.7, '#ff9a3a'), mtag: label(T[1], ARRIVE_BACK, l0, 1.75, '#ffcf3f'), dtag: label(T[2], ARRIVE_BACK, l0, 1.9, '#9fd0ff') };
      updateArrive();
    }
    if (id === 'tail') {                                       // (v0.10.191) 후미 순찰차(2호차)가 30~50m 뒤에 약 15도로 선다
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car); patrol(ARRIVE_BACK, l0, 0, true);
      var sp = shoulderSpot(); towOfficer(sp.back, sp.lat, 50, l0);
      bar(50, 80, half - 0.6, 0x778899, 0.3); bar(80, 100, half - 0.6, 0xffcf3f, 0.7);
      tailCar(true);
      label(T[0], TAIL_BACK, lane(n - 2) + 0.6, 3.4, '#9fd0ff'); label(T[1], 90, half + 2.5, 3.4); label(T[2], TAIL_BACK - 3, lane(n - 3), 4.6, '#9fd0ff');
    }
    if (id === 'cones') {                                      // (v0.10.191) 라바콘 50·100·150m 3중 — 2개 차로를 막는다(라바콘 자리가 곧 차량 AI 의 막힌 구간)
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car); patrol(ARRIVE_BACK, l0, 0, true);
      var sp2 = shoulderSpot(); towOfficer(sp2.back, sp2.lat, 50, l0);
      tailCar(false);
      setCones(Math.max(1, Math.min(2, n - 1)), { base: 50, delay: 0.14, tierFirst: true, wait: 0.4 });
      ruler(50); label(T[0], 140, (lane(n - 2) + lane(n - 1)) / 2, 4.4, '#ff6b5a');
    }
    if (id === 'why') {
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car);
      if (n >= 4) { S.tow = { kind: 'swerve', l0: l0, m: prop('tow_swerve', 'suv', 0x51647f) }; updateSwerve(); }
      label(T[0], 50, l0, 2.6, '#ff6b5a');
    }
    if (id === 'gear') {
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car); patrol(towFrontBack(car), l0, 0, true);
      haven(4, 34); label(T[0], 20, half - 1.4, 3.2, '#7ee08f');
    }
    if (id === 'air') {
      car = broken(52, l0, 'bus'); blinkers(52, l0, car); patrol(towFrontBack(car) - 1, l0, 0, true);
      [car.len / 2 - 2.1, -car.len / 2 + 2.3].forEach(function (off) { block(0.12, 1.15, 1.35, 0xff4a3a, 52 + off, l0 + car.wid / 2 + 0.06, 0.55, 0.55); });
      towOfficer(52 + car.len / 2 - 2.1, l0 + car.wid / 2 + 0.9, 52 + car.len / 2 - 2.1, l0);
      label(T[0], 54, l0 + 1, 4.8, '#ff6b5a');
    }
    if (id === 'hook') {                                       // (v0.10.191) 근접 컷 셋 — ⓐ 트렁크 공구함 ⓑ 범퍼 마개 열기 ⓒ 끝까지 돌려 끼우기
      car = broken(50, l0, 'sedan');
      var front = 50 - car.len / 2, rear = 50 + car.len / 2, hlat = l0 + car.wid * 0.31, deck = heightOf(car.m) * 0.72;
      // (v0.10.193) 새 차체는 앞이 둥글다 — 범퍼 겉면을 앞에서 쏘아 재어 구멍을 그 자리에 붙인다(전조등 아래 범퍼 높이 HOLE_Y)
      var ro = P(front - 1.5, hlat); car.m.updateMatrixWorld(true); var hitF = new THREE_.Raycaster(new THREE_.Vector3(ro.x, HOLE_Y + RY, ro.z), new THREE_.Vector3(0, 0, 1), 0, 3).intersectObject(car.m)[0]; if (hitF) front = front - 1.5 + hitF.distance;
      var hole = part(new THREE_.CylinderGeometry(0.07, 0.07, 0.04, 20), 0x07080a), hp = P(front - 0.012, hlat); hole.rotation.x = Math.PI / 2; hole.position.set(hp.x, HOLE_Y, hp.z);
      var cap = part(new THREE_.BoxGeometry(0.15, 0.15, 0.03), 0x8d6a3b);
      // ⓐ 뒤: 열린 트렁크 — 어두운 속 · 세운 뚜껑 · 공구함(그 위에 견인고리)
      block(car.wid * 0.56, 0.02, 0.86, 0x16181c, rear - 0.62, l0, deck + 0.01);
      var lid = block(car.wid * 0.62, 0.9, 0.05, 0x8d6a3b, rear - 0.98, l0, deck + 0.47); lid.rotation.x = 0.35;
      block(0.56, 0.14, 0.34, 0x30343a, rear - 0.55, l0 - 0.15, deck + 0.08);
      // 걸면 안 되는 부품(그림): 머플러(뒤 아래) · 서스펜션 암(앞바퀴 안쪽)
      var muf = part(new THREE_.CylinderGeometry(0.065, 0.065, 0.42, 12), 0x5a5f66), mp = P(rear - 0.05, l0 - car.wid * 0.28); muf.rotation.x = Math.PI / 2; muf.position.set(mp.x, 0.26, mp.z);
      block(0.55, 0.06, 0.12, 0x3a3f46, front + 0.9, l0 + car.wid / 2 - 0.3, 0.24);
      var hook = S.hookG || (S.hookG = new THREE_.Group());
      if (!hook.children.length) { var mat = new THREE_.MeshBasicMaterial({ color: 0xdfe6ee }), mat2 = new THREE_.MeshBasicMaterial({ color: 0x9aa6b4 }), ring2 = new THREE_.Mesh(new THREE_.TorusGeometry(0.12, 0.032, 10, 28), mat); ring2.rotation.y = Math.PI / 2; ring2.position.z = 0.26;   // 고리는 바깥(앞), 나사는 범퍼 쪽(−z = 차 뒤쪽)
      var neck = new THREE_.Mesh(new THREE_.CylinderGeometry(0.036, 0.036, 0.26, 12), mat); neck.rotation.x = Math.PI / 2; neck.position.z = 0.02;
      hook.add(ring2); hook.add(neck);
      for (var q = 0; q < 4; q++) { var th = new THREE_.Mesh(new THREE_.BoxGeometry(0.1, 0.018, 0.022), mat2); th.position.z = -0.1 + q * 0.045; hook.add(th); } }
      hook.scale.setScalar(1.25); hook.rotation.order = 'YXZ'; scene.add(hook); S.live.push(hook);
      S.tow = { kind: 'hook', hole: front, lat: hlat, lat0: l0, rear: rear, deck: deck, hook: hook, cap: cap, cut: -1,
                xArm: redX(front + 0.9, l0 + car.wid / 2 + 0.12, 0.32), xMuf: redX(rear + 0.25, l0 - car.wid * 0.28, 0.3),
                tHook: label(T[0], front - 0.75, hlat, 1.12, '#ffcf3f'), tHole: label(T[1], front + 0.1, hlat - 0.85, -0.3, '#9fd0ff'),
                tBox: label(T[2], rear - 0.55, l0 - 0.15, deck + 0.75, '#ffcf3f'), tArm: label(T[3], front + 0.9, l0 + car.wid / 2 + 0.12, 0.78, '#ff6b5a'), tMuf: label(T[4], rear + 0.25, l0 - car.wid * 0.28, 0.82, '#ff6b5a') };
      updateHook();
    }
    if (id === 'rope') {
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car);
      var r = rope(); r.visible = false; S.tow = { kind: 'rope', car: car, rope: r, pb0: towFrontBack(car) };
      towOfficer(car.back - car.len / 2 - 0.6, l0 + 2.3, car.back - car.len / 2 - 0.6, l0);
      label(T[0], S.tow.pb0, l0, 2.6, '#9fd0ff'); label(T[1], 52, l0, 3.4, '#ff9a8a'); label(T[2], car.back - car.len / 2 - ROPE / 2, l0 + 0.3, 1.5, '#ffcf3f');
      updateTow(0);
    }
    if (id === 'stand') {
      car = broken(50, l0, 'sedan'); blinkers(50, l0, car);
      var pb = towFrontBack(car), mid = car.back - car.len / 2 - ROPE / 2;
      patrol(pb, l0, 0, true); ropeBetween(rope(), pb, l0, car);
      [-1, 1].forEach(function (w) { [[1.4, 1.9, 0.55], [2.75, 0.8, 0.32], [3.5, 0.7, 0.14]].forEach(function (z) { block(z[1], 0.04, ROPE, 0xff3b30, mid, l0 + w * z[0], 0.12, z[2]); }); });
      [0.45, 0.32, 0.2, 0.11, 0.05].forEach(function (op, k) { block(1.5, 0.04, 8, 0xff3b30, pb - G.player.len / 2 - 4.6 - k * 8, l0, 0.12, op); block(1.5, 0.04, 8, 0xff3b30, car.back + car.len / 2 + 4.6 + k * 8, l0, 0.12, op); });
      towOfficer(mid - 4, half + 0.4, mid, l0);
      label(T[0], mid, l0 + 2.6, 2.2, '#ff6b5a'); label(T[1], pb - G.player.len / 2 - 4, l0, 1.2, '#ff6b5a');
    }
    if (id === 'pull') {
      car = broken(50, l0, 'sedan'); car.back0 = 50; car.lat0 = l0; blinkers(50, l0, car);
      S.blink.forEach(function (m) { S.marks.remove(m); car.m.add(m); });   // 비상등은 차를 따라간다
      S.blink.forEach(function (m) { var dx = m.position.x - (S.L.x + l0), dz = m.position.z - (S.L.z0 + 50), h = TG.DIR_HEADING[S.L.d]; m.position.set(dx * Math.cos(h) - dz * Math.sin(h), m.position.y, dx * Math.sin(h) + dz * Math.cos(h)); m.rotation.y = 0; });
      haven(2, 40); label(T[1], 6, half - 1.4, 2.6, '#7ee08f');
      S.tow = { kind: 'pull', car: car, rope: rope(), pb0: towFrontBack(car), tag: label(T[0], 50, l0, 3.4, '#ffcf3f') };
      // (v0.10.191) 줄 양옆 붉은 칠(서지 않는 자리 · 넓이는 그림) + 견인 속도 칸(한도는 laws.json incidentScene.tow.speedKmh)
      S.tow.danger = [0, 1].map(function () { return block(1.5, 0.04, 1, 0xff3b30, 50, l0, 0.12, 0.32); });
      S.tow.dtag = label(T[2], 50, l0, 1.5, '#ff6b5a');
      var its = G.laws && G.laws.incidentScene && G.laws.incidentScene.tow; S.tow.lim = its && its.speedKmh ? its.speedKmh : 0;
      pullReset();
    }
    if (id === 'crash') {
      car = broken(50, l0, 'sedan'); car.back0 = 50; car.lat0 = l0; blinkers(50, l0, car);
      S.blink.forEach(function (m) { S.marks.remove(m); car.m.add(m); var dx = m.position.x - (S.L.x + l0), dz = m.position.z - (S.L.z0 + 50), h = TG.DIR_HEADING[S.L.d]; m.position.set(dx * Math.cos(h) - dz * Math.sin(h), m.position.y, dx * Math.sin(h) + dz * Math.cos(h)); m.rotation.y = 0; });
      var other = { m: prop('tow_other', 'hatch', 0x6a3f52), back0: 55.3, back1: 27, lat0: lane(n - 1) - 0.7, yaw0: -0.42 };
      putCar(other.m, other.back0, other.lat0, other.yaw0);
      var os = sizeOf(other.m), marks = [];
      // 바퀴 자리마다 ㄱ 자 표시(노란 스프레이)
      [[50, l0, car, 0], [other.back0, other.lat0, os, other.yaw0]].forEach(function (c) {
        var cb = c[0], cl = c[1], sz = c[2], yaw = c[3];
        [[-1, -1], [-1, 1], [1, 1], [1, -1]].forEach(function (w) {
          var a = w[0] * (sz.len / 2 + 0.08), b = w[1] * (sz.wid / 2 - 0.05), dl = b * Math.cos(yaw) - a * Math.sin(yaw), db = a * Math.cos(yaw) + b * Math.sin(yaw);
          var m1 = block(0.75, 0.02, 0.16, 0xffe11f, cb + db, cl + dl - w[1] * 0.28, 0.13), m2 = block(0.16, 0.02, 0.75, 0xffe11f, cb + db - w[0] * 0.28, cl + dl, 0.13);
          m1.visible = m2.visible = false; marks.push(m1, m2);
        });
      });
      var open = block(6.4, 0.03, 22, 0x4aa8ff, 51, (lane(n - 2) + lane(n - 1)) / 2, 0.11, 0.28); open.visible = false;
      var hv = block(2.4, 0.03, 36, 0x3fcf6a, 20, half - 1.4, 0.1, 0.4); hv.visible = false;
      var ot = label(T[2], 47, l0 + 1.2, 0.6, '#9fd0ff'); ot.visible = false;
      S.tow = { kind: 'crash', car: car, rope: rope(), pb0: towFrontBack(car), tag: label(T[1], 50, l0, 3.4, '#7ee08f'), wait: 5.6, loop: 18, fixed: true, other: other, marks: marks, open: open, openTag: ot, haven: hv };
      S.tow.markTag = label(T[0], 58.5, lane(n - 2) - 0.4, 0.5, '#ffcf3f'); S.tow.markTag.visible = false;
      pullReset();
    }
    if (id === 'end') {
      var sl = half - 1.4; car = broken(30, sl, 'sedan'); blinkers(30, sl, car);
      patrol(towFrontBack(car), sl, 0, true); ropeBetween(rope(), towFrontBack(car), sl, car);
      haven(8, 44); label(T[0], 42, sl, 2.6, '#7ee08f');
    }
  }

  // ---------- 🚗 사고 처리 순서 편(v0.10.198) — 블랙박스 확인 → 필요하면 사진 → 바로 가차로 → 안 될 때만 라바콘 ----------
  //  소유자 현장 기준(2026-12-26). 글은 laws.json show.crash(field = 소유자 말씀 · text = T-Book 문장), 여기는 장면만(차 자리·빠르기·크기·색은 게임 설계값).
  var OA = 50, OB = 55.6;   // 부딪힌 두 차(앞차·뒤차) 자리 — back m
  function lamps(car, back, lat) {   // 비상등을 차에 붙여 같이 움직이게 한다
    var from = S.blink.length; blinkers(back, lat, car);
    S.blink.slice(from).forEach(function (m) { S.marks.remove(m); car.m.add(m); var dx = m.position.x - (S.L.x + lat), dz = m.position.z - (S.L.z0 + back), h = TG.DIR_HEADING[S.L.d]; m.position.set(dx * Math.cos(h) - dz * Math.sin(h), m.position.y, dx * Math.sin(h) + dz * Math.cos(h)); m.rotation.y = 0; });
  }
  function wheelMarks(list, show) {
    var out = [];
    list.forEach(function (c) {
      [[-1, -1], [-1, 1], [1, 1], [1, -1]].forEach(function (w) {
        var a = w[0] * (c.len / 2 + 0.08), b = w[1] * (c.wid / 2 - 0.05), dl = b * Math.cos(c.yaw) - a * Math.sin(c.yaw), db = a * Math.cos(c.yaw) + b * Math.sin(c.yaw);
        var m1 = block(0.75, 0.02, 0.16, 0xffe11f, c.back + db, c.lat + dl - w[1] * 0.28, 0.13), m2 = block(0.16, 0.02, 0.75, 0xffe11f, c.back + db - w[0] * 0.28, c.lat + dl, 0.13);
        m1.visible = m2.visible = !!show; out.push(m1, m2);
      });
    });
    return out;
  }
  function enterCrash(st) {
    var id = st.id, n = S.L.n, half = S.L.half, T = st.labels || [], l0 = lane(n - 2), edge = half - 1.4;
    towLanes(n - 2); patrolAway();
    var A = broken(OA, l0, 'sedan'), bm = prop('tow_other', 'hatch', 0x3f5f86), bs = sizeOf(bm), B = { m: bm, back: OB, lat: l0 + 0.55, len: bs.len, wid: bs.wid, yaw: -0.24 }; A.yaw = 0;
    var Q = S.tow = { kind: 'order', id: id, A: A, B: B, l0: l0, edge: edge };
    if (id === 'end') { A.back = 34; B.back = 41.5; A.lat = B.lat = edge; B.yaw = 0; }
    putCar(A.m, A.back, A.lat, A.yaw); putCar(B.m, B.back, B.lat, B.yaw); lamps(A, A.back, A.lat); lamps(B, B.back, B.lat);
    if (id === 'bb') {
      patrol(OA + 38, l0 + 0.6, TAIL_YAW, true);
      towOfficer(OA + 1.6, l0 + A.wid / 2 + 0.95, OA - 0.6, l0);
      Q.ring = part(new THREE_.TorusGeometry(0.26, 0.045, 8, 24), 0xffcf3f); var rp = P(OA - 0.75, l0); Q.ring.position.set(rp.x, 1.22, rp.z);
      label(T[0], OA - 0.75, l0, 2.5, '#ffcf3f'); label(T[1], OA + 38, l0, 3.2, '#9fd0ff');
    }
    if (id === 'photo') {
      patrol(OA + 38, l0 + 0.6, TAIL_YAW, true);
      Q.marks = wheelMarks([A, B], false); Q.shots = [[OA + 1, l0 + A.wid / 2 + 2.1], [OB + 4.6, l0 + 2.6], [OA - 5.2, l0 + 1.8]]; Q.k = -1;
      towOfficer(Q.shots[0][0], Q.shots[0][1], OA + 2.4, l0);
      Q.flash = new THREE_.Sprite(new THREE_.SpriteMaterial({ map: TG.tex.flare ? TG.tex.flare() : null, color: 0xffffff, transparent: true, depthTest: false, blending: THREE_.AdditiveBlending })); Q.flash.scale.set(2.2, 2.2, 1); Q.flash.visible = false; S.labels.add(Q.flash);
      Q.markTag = label(T[0], OB + 2.6, l0 - 1.4, 0.5, '#ffcf3f'); Q.markTag.visible = false;
    }
    if (id === 'move') {
      patrol(OA + 38, l0 + 0.6, TAIL_YAW, true); wheelMarks([A, B], true);
      block(2.4, 0.03, 32, 0x3fcf6a, 36, edge, 0.1, 0.4); label(T[0], 24, edge, 2.8, '#7ee08f');
      Q.open = block(3.3 * 2, 0.03, 26, 0x4aa8ff, 52, (lane(n - 2) + lane(n - 1)) / 2, 0.11, 0.26); Q.open.visible = false;
      Q.openTag = label(T[1], 50, l0, 0.8, '#9fd0ff'); Q.openTag.visible = false;
      towOfficer(46, half + 0.7, 40, edge);
    }
    if (id === 'cant') {
      patrol(OA + 38, l0 + 0.6, TAIL_YAW, true);
      setCones(Math.max(1, Math.min(2, n - 1)), { base: OA, delay: 0.14, tierFirst: true, wait: 1.2 });
      ruler(OA); label(T[0], OA, l0, 2.8, '#ff6b5a'); label(T[1], 176, lane(n - 1), 1.2, '#ffcf3f');
      var sp = shoulderSpot(); towOfficer(sp.back, sp.lat, 50, l0);
    }
    if (id === 'check') {   // 안전한 곳으로 옮긴 뒤(소유자 2026-12-26) — 보도 위에서 면허증·종합보험·음주
      patrol(54, edge, 0, true); traffic.control.zones = []; S.maxLane = n - 1;
      A.back = 34; B.back = 41.5; putCar(A.m, A.back, edge, 0); putCar(B.m, B.back, edge, 0);
      var pl0 = half + 1.6; CSHOTS.check = [[33.2, pl0 + 1.15, 2.3], [38.0, pl0 - 0.05, 1.05], 'abs']; towOfficer(36.3, pl0 - 0.6, 38.1, pl0);
      if (!S.folk && TG.Character && TG.Character.actor) S.folk = [[{ shirt: 0x39506b, pants: 0x23262c }], [{ shirt: 0xc9a26b, pants: 0x3a4a63, female: true }]].map(function (o) { return TG.Character.actor(scene, G.terrain, 'civilian', 0, 0, 0, o[0]); });
      (S.folk || []).forEach(function (a, k) { var p = P(38.1 + k * 0.15, pl0 + (k ? -0.45 : 0.6)), q = P(36.3, pl0 - 0.6); a.pos.x = p.x; a.pos.z = p.z; a.v = 0; a.target = null; a.heading = Math.atan2(q.x - p.x, q.z - p.z); a.face(a.heading); a.rig.group.visible = true; });
      Q.tags = [0, 1, 2].map(function (k) { return label(T[k], 37.4, pl0, 2.45, '#ffcf3f'); });
    }
    if (id === 'end') {
      patrol(54, edge, 0, true); traffic.control.zones = []; S.maxLane = n - 1; label(T[0], 37, edge, 2.8, '#7ee08f'); label(T[1], 60, l0, 1.4, '#9fd0ff');
      towOfficer(44, half + 0.8, 38, edge);
    }
  }
  function updateOrder() {
    var Q = S.tow, t = S.t;
    if (Q.ring) { Q.ring.visible = (t % 0.9) < 0.62; }
    if (Q.id === 'check') {
      var kk = Math.floor(t / 3.6) % 3, pp = t % 3.6; Q.tags.forEach(function (m, i) { m.visible = i === kk; });
      if (S.officer && S.folk) { var w0 = S.folk[pp < 1.8 ? 0 : 1]; S.officer.gesture = pp < 3.2 ? 'operate' : null; S.officer.face(Math.atan2(w0.pos.x - S.officer.pos.x, w0.pos.z - S.officer.pos.z)); }
    } else if (S.officer && S.officer.gesture === 'operate') S.officer.gesture = null;
    if (Q.id === 'photo') {
      var k = Math.min(2, Math.floor(t / 4.2));
      if (k !== Q.k) { Q.k = k; if (k > 0 && S.officer) { var w = P(Q.shots[k][0], Q.shots[k][1]); S.officer.goTo(w.x, w.z, 1.9); } }
      if (S.officer && !S.officer.target) { var c = P((OA + OB) / 2, Q.l0); S.officer.face(Math.atan2(c.x - S.officer.pos.x, c.z - S.officer.pos.z)); }
      var ph = t % 4.2, on = t < 12.6 && ((ph > 2.7 && ph < 2.82) || (ph > 3.3 && ph < 3.42)); Q.flash.visible = on;
      if (on && S.officer) Q.flash.position.set(S.officer.pos.x, 1.5, S.officer.pos.z);
      Q.marks.forEach(function (m, i) { m.visible = t > 1.2 + i * 0.16; }); Q.markTag.visible = t > 1.2;
    }
    if (Q.id === 'move') {
      // 앞차부터 스스로 가차로로 — 둘 다 비켜나면 차로가 열린다
      [[Q.A, 1.2, OA - 34 + 5], [Q.B, 3.4, OB - 41.5 + 5]].forEach(function (z) {
        var q = z[0], L = z[2], u = EASE((t - z[1]) / 7), lat = q.lat + (Q.edge - q.lat) * u, sl = u > 0 && u < 1 ? (Q.edge - q.lat) * 6 * u * (1 - u) / L * 0.8 : 0, k0 = Math.max(0, 1 - u * 4);
        putCar(q.m, q.back - L * u, lat, q.yaw * k0 - Math.atan(sl) * (1 - k0));
      });
      var open = t > 10.8; Q.open.visible = open && t < 15; Q.openTag.visible = open;
      if (open && !Q.opened) { Q.opened = true; patrol(54, Q.edge, 0, true); traffic.control.zones = []; S.maxLane = S.L.n - 1; }
    }
  }

  // ---------- 🚦 교차로 관리 편(v0.10.172) — 서울성모병원 사거리. 글은 laws.json show.junction, 여기는 장면만(신호 시간·대수·자리는 게임 설계값) ----------
  //  주인공 접근로 = 사평대로 동행(d 1 · 서쪽에서 들어와 삼호가든 쪽으로). P(back, lat) 은 이 편에서 「교차로 중심에서 남쪽 back · 동쪽 lat」
  var EB = 1;
  function placeJunction() {
    var node = city.nodes[2] && city.nodes[2][1];
    if (!node || String(city.nodeName(node)).indexOf('성모') < 0) return null;
    for (var dd = 0; dd < 4; dd++) { var un = city.nodeFrom(node, (dd + 2) % 4); if (!un || Math.hypot(un.x - node.x, un.z - node.z) < (dd === EB ? 330 : 170)) return null; }   // 접근 구간이 짧은 지도(기본 지도 블록 80m)는 장면이 깨진다
    return { i: 2, j: 1, x: node.x, z0: node.z, node: node, d: EB, n: city.lanesOf('h', 1), half: city.halfOf('h', 1), up: 0, junction: true };
  }
  // 접근로 d 에서 교차로 중심까지 남은 거리 along(지나가면 −) · 진행 방향 오른쪽 lat → [남쪽, 동쪽]
  function JW(d, along, lat) { var f = TG.DIR_VEC[d], r = [-f[1], f[0]]; return [-f[1] * along + r[1] * lat, -f[0] * along + r[0] * lat]; }
  function jroad(d) { return city.roadOf(S.L.node, d); }
  function jlanes(d) { var rd = jroad(d); return city.lanesOf(rd.axis, rd.idx); }
  function jlane(d, k) { var rd = jroad(d); return city.laneOff(rd.axis, rd.idx, k); }
  function jstop(d) { return city.stopDist(S.L.node, d); }
  function jlabel(text, d, along, lat, y, color) { var w = JW(d, along, lat); return label(text, w[0], w[1], y, color); }
  function jblock(d, along, lat, across, len, color, op, y) { var w = JW(d, along, lat), ew = d % 2 === 1; return block(ew ? len : across, 0.04, ew ? across : len, color, w[0], w[1], y || 0.12, op); }
  function jspot(d, k, along) { var w = JW(d, along, jlane(d, k)); return { x: S.L.x + w[1], z: S.L.z0 + w[0], d: d, node: city.nodeFrom(S.L.node, (d + 2) % 4) }; }
  function jspawn(d, k, along, v) {
    var at = jspot(d, k, along); if (!at.node) return null;
    var types = ['sedan', 'hatch', 'suv', 'sedan', 'suv', 'van'];
    return traffic.spawn({ at: at, v: v, cruise: v + 2, straight: true, violator: false, trait: null, laneIdx: k, type: types[S.spawnN++ % types.length] });
  }
  function jstuck(d, k, along, type) {
    var at = jspot(d, k, along); if (!at.node) return null;
    var c = traffic.spawn({ at: at, v: 0, straight: true, violator: false, trait: null, laneIdx: k, type: type || ['sedan', 'suv', 'hatch', 'van'][S.spawnN++ % 4], pack: true });
    if (c) { c.cruise = 0; c.speedK = 0; c.v = 0; S.stuck.push({ c: c, x: at.x, z: at.z, h: TG.DIR_HEADING[d] }); }
    return c;
  }
  var JGAP = [3.2, 1.5, 3.2, 3.6];   // 접근로별 들어오는 간격(초) — 사평대로 동행이 가장 많다
  function jfill() {
    for (var d = 0; d < 4; d++) for (var q = 0; q < (d === EB ? 9 : 4); q++) jspawn(d, q % jlanes(d), jstop(d) + 9 + q * (d === EB ? 13 : 17), 6);
  }
  function updateJunctionTraffic(dt) {
    if (!S.noSpawn) for (var d = 0; d < 4; d++) {
      S.jt[d] -= dt;
      if (S.jt[d] <= 0) { S.jt[d] = JGAP[d]; jspawn(d, S.jk[d]++ % jlanes(d), d === EB ? (S.jfar || 215) : 140, 9); }
    }
    var cs = traffic.cars;
    for (var i = cs.length - 1; i >= 0; i--) {
      var c = cs[i]; if (c.mode !== 'drive') continue;
      var along = -((c.pos.x - S.L.x) * Math.sin(c.heading) + (c.pos.z - S.L.z0) * Math.cos(c.heading));
      if (along < -95) traffic.remove(c);
    }
  }
  // 진입 차로폭 좁히기: 바깥 차로를 비스듬히. 자리는 좌회전 포켓(정지선 앞 70m)이 벌어지기 전의 진입부 — 포켓 노면표시와 라바콘이 어긋나지 않게. count = 라바콘 수(0 이면 치운다)
  var JN = 58;                                              // 라바콘 첫 자리(정지선에서 거꾸로 · 게임 설계값)
  function narrow(count, back0, open) {
    S.jc.forEach(function (m) { scene.remove(m); }); S.jc = [];
    traffic.control.closed = []; traffic.control.zones = [];
    if (!count) return;
    var n = jlanes(EB), inner = jlane(EB, n - 1) - 1.35, outer = jlane(EB, n - 1) + 1.55, from = back0 || jstop(EB) + JN;
    for (var k = 0; k < count; k++) {
      var along = from + k * 5.2, t = TG.clamp((k - Math.max(1, count - 4)) / 3, 0, 1), w = JW(EB, along, inner + (outer - inner) * t), p = P(w[0], w[1]);
      var m = S.jpool[k] || (S.jpool[k] = G.iscene.coneMesh(0, 0, k % 2 === 0)); m.scale.setScalar(CONE_K * 1.15); m.position.set(p.x, RY, p.z); scene.add(m); S.jc.push(m);
    }
    if (open) return;   // 「푼다」 — 라바콘은 남아도 차로는 열린다
    var o = JW(EB, from - 4, 0), q = P(o[0], o[1]);
    traffic.control.zones = [{ x: q.x, z: q.z, d: EB, axis: 'h', idx: S.L.j, lane: n - 1, back: count * 5.2 + 18 }];
  }
  // 녹색 옮기기: 지금 녹색 축을 황색으로 → 4.6초(황색 + 전적색) 뒤 새 축 녹색. now = 차가 없을 때(장면 시작) 바로
  function jgo(axis, now) {
    if (now || !S.jax) { signals.set(S.L.node, axis, 'green'); S.jax = axis; S.jpend = null; S.jholdT = 0; return; }
    if (S.jpend ? S.jpend.axis === axis : S.jax === axis) return;
    if (!S.jpend) signals.set(S.L.node, S.jax, 'yellow');
    S.jpend = { axis: axis, t: S.jpend ? S.jpend.t : 4.6 };
  }
  function jsignal(dt) {
    if (S.jpend) { if ((S.jpend.t -= dt) <= 0) { signals.set(S.L.node, S.jpend.axis, 'green'); S.jax = S.jpend.axis; S.jpend = null; S.jholdT = 0; } return; }
    if (S.jhold && S.jax && (S.jholdT = (S.jholdT || 0) + dt) > 2) { S.jholdT = 0; signals.set(S.L.node, S.jax, 'green'); }
  }
  function hand(on) { traffic.control.hand = on ? [{ node: S.L.node, d: EB }] : []; }
  function jofficer(along, lat) { var a = JW(EB, along, lat), b = JW(EB, along + 12, 0); towOfficer(a[0], a[1], b[0], b[1]); }
  function jclear() {
    if (!S.L.junction) return;
    narrow(0); hand(false); S.jmode = null; S.jax = null; S.jpend = null; S.jhold = false;
    while (traffic.cars.length) traffic.remove(traffic.cars[0]);
  }
  function enterJunction(st) {
    var id = st.id, T = st.labels || [], n = jlanes(EB), half = S.L.half, stop = jstop(EB), mid = (jlane(EB, 0) + jlane(EB, n - 1)) / 2;
    jclear(); S.jt = [0.5, 0.2, 0.9, 1.3]; S.jk = [0, 0, 0, 0]; S.jfar = 0;
    G.player.mesh.visible = false; G.player.teleport(S.L.x + 70, S.L.z0 + 70, 0);
    var corner = [stop - 2, half + 1.6];
    if (id === 'grid') {
      S.noSpawn = true; jgo('v', true);
      for (var k = 0; k < n; k++) { [-24, -31, -38, -45].forEach(function (a) { jstuck(EB, k, a - k * 2); }); jstuck(EB, k, -15 - k); jstuck(EB, k, -4 + k * 2); jstuck(EB, k, 8 - k); for (var q = 0; q < 5; q++) jstuck(EB, k, stop + 5 + q * 8 + k * 2); }
      [0, 2].forEach(function (d) { for (var k2 = 0; k2 < jlanes(d); k2++) for (var q2 = 0; q2 < 3; q2++) jstuck(d, k2, jstop(d) + 4 + q2 * 8 + (k2 % 2) * 2); });
      block(city.halfOf('v', S.L.i) * 2, 0.04, half * 2, 0xff3b30, 0, 0, 0.12, 0.3);
      label(T[0], 4, 2, 3.4, '#ff6b5a'); jlabel(T[1], 0, jstop(0) + 12, jlane(0, 1), 7, '#ffcf3f');
    } else S.noSpawn = false;
    if (id === 'signal') {
      S.jmode = { a: jlabel(T[0], EB, stop + 14, mid, 3.8, '#7ee08f'), b: jlabel(T[1], 2, jstop(2) + 12, jlane(2, 1), 4.6, '#9fd0ff') };
      jfill(); jgo('h', true);
    }
    if (id === 'narrow') { jfill(); jgo('h', true); narrow(8); jlabel(T[0], EB, stop + 24, mid, 6.5, '#9fd0ff'); jlabel(T[1], EB, stop + JN + 12, half + 1, 2.6, '#ffcf3f'); }
    if (id === 'place') {
      jfill(); jgo('h', true); narrow(8);
      jblock(EB, stop + JN + 18, (half + 0.2) / 2, half - 0.2, 44, 0x3fcf6a, 0.22);
      var vw = city.halfOf('v', S.L.i);
      block(vw * 2, 0.04, half * 2, 0xff3b30, 0, 0, 0.11, 0.2);
      [1, -1].forEach(function (s1) { var m = block(Math.hypot(vw, half) * 1.7, 0.06, 1.1, 0xff3b30, 0, 0, 0.15); m.rotation.y = s1 * Math.atan2(half, vw); });
      jlabel(T[0], EB, stop + JN + 18, half + 1, 2.6, '#7ee08f'); label(T[1], 0, 0, 6, '#ff6b5a');
    }
    if (id === 'capacity') { jfill(); jgo('h', true); S.jmode = { a: jlabel(T[0], EB, stop + JN + 20, half + 1, 3, '#ff9a3a'), b: jlabel(T[1], EB, stop + JN + 20, half + 1, 3, '#7ee08f'), ph: -1 }; }
    if (id === 'hand') { jfill(); jgo('h', true); narrow(6); jofficer(corner[0], corner[1]); S.jmode = { a: jlabel(T[0], EB, stop - 2, half + 1.6, 4.2, '#ff6b5a'), b: jlabel(T[1], EB, stop - 2, half + 1.6, 4.2, '#7ee08f'), ph: -1 }; }
    if (id === 'equal') { jfill(); jgo('v', true); S.jmode = { l: [0, 1, 2].map(function (k3) { return jlabel(T[k3], EB, stop + 16, mid, 4.6, ['#ff6b5a', '#ffcf3f', '#ff9a3a'][k3]); }), ph: -1 }; }
    if (id === 'upstream') { jfill(); S.jfar = 300; for (var u = 0; u < 8; u++) jspawn(EB, u % n, 240 + u * 9, 8); jgo('h', true); narrow(10, 180); jlabel(T[0], EB, 204, half + 1, 5, '#ffcf3f'); label(T[1], 0, 0, 7, '#9fd0ff'); }
    if (id === 'end') { jfill(); jgo('h', true); narrow(7); S.jmode = { ph: -1 }; jofficer(corner[0], corner[1]); jlabel(T[0], EB, stop - 2, half + 1.6, 4.2, '#7ee08f'); }
    S.jhold = id === 'signal' || id === 'hand' || id === 'equal' || id === 'end';
    updateJunction(0);
  }
  function updateJunction(dt) {
    if (!S.L.junction) return;
    var Q = S.jmode, id = S.id, t = S.t;
    jsignal(dt);
    if (id === 'grid') { if ((S.sigJ = (S.sigJ || 0) + dt) > 4) { S.sigJ = 0; signals.set(S.L.node, 'v', 'green'); } return; }
    if (!Q) return;
    var ph;
    if (id === 'signal') {                                    // 들어오는 녹색은 짧게(8초) · 다른 방향은 길게(황색·전적색을 거쳐 넘어간다)
      jgo(t % 26 < 8 ? 'h' : 'v');
      Q.a.visible = S.jax === 'h' && !S.jpend; Q.b.visible = S.jax === 'v' && !S.jpend;
    }
    if (id === 'capacity') { ph = Math.floor(t / 7) % 2; if (Q.ph !== ph) { Q.ph = ph; narrow(ph ? 3 : 9, 0, !!ph); } Q.a.visible = ph === 0; Q.b.visible = ph === 1; }
    if (id === 'hand') { ph = t % 16 < 8 ? 0 : 1; if (Q.ph !== ph) { Q.ph = ph; hand(ph === 0); } Q.a.visible = ph === 0; Q.b.visible = ph === 1; }
    if (id === 'end') { ph = t % 16 < 8 ? 0 : 1; if (Q.ph !== ph) { Q.ph = ph; hand(ph === 0); } }
    if (id === 'equal') {
      ph = Math.floor(t / 6) % 3;
      if (Q.ph !== ph) { Q.ph = ph; hand(ph === 1); narrow(ph === 2 ? 8 : 0); jgo(ph === 0 ? 'v' : 'h'); officer(false); if (ph === 1) jofficer(jstop(EB) - 2, S.L.half + 1.6); }
      Q.l.forEach(function (m, k) { m.visible = k === ph; });
    }
  }

  // ---------- 🚧 유입 조절 편(v0.10.195) — 무대·차는 js/inflow.js, 글은 laws.json show.inflow. 여기는 이름표·경찰관·카메라 ----------
  //  P(back, lat) = 무대 교차로 중심에서 「남쪽 back · 동쪽 lat」(교차로 편과 같다)
  var IO = { x: -6000, z: 0 }, FLAT = { heightAt: function () { return 0; } };   // 지도 밖 빈 자리
  function placeInflow() { var nd = city.nodes[1] && city.nodes[1][1]; return nd && TG.Inflow ? { i: 1, j: 1, x: IO.x, z0: IO.z, node: nd, d: 1, n: 6, half: 20, up: 0, inflow: true } : null; }
  // 이름표 자리: [남쪽, 동쪽, 높이, 색, 언제(0 막기 전 · 1 막은 뒤 · 없으면 늘)] — 글은 laws.json labels 순서
  var RED = '#ff6b5a', GRN = '#7ee08f', BLU = '#9fd0ff', YEL = '#ffcf3f';
  var ILAB = {
    rule: [[14, -52, 2.6, YEL, 1], [13.3, -36, 4.6, BLU, 1], [15.4, -47, 0.4, GRN, 1]],
    shape: [[10.6, -61, 0.6, YEL, 1], [12.6, -26, 0.6, YEL, 1], [15.9, -47, 0.3, GRN, 1], [23, -47, 0.2, BLU, 1]],
    west: [[24, -92, 2, BLU], [3, 3, 5, RED, 0], [17, -56, 3, YEL, 1], [3, 3, 5, GRN, 'N:green']],
    signal: [[4, -22, 5.2, GRN, 'go'], [4, -22, 5.2, RED, 'cut']],
    north: [[-96, -6, 3, BLU], [6, 4, 5, RED, 0], [-60, 3, 3, YEL, 1], [6, 6, 5, GRN, 'N:greenLeft']],
    store: [[-150, 22, 3, BLU, 0], [-58, 14, 5, RED, 0], [-19, 48, 3, BLU, 0], [-36, 17, 0.6, YEL, 'two'], [-92, 20, 4, GRN, 1], [-34, -4, 0.6, BLU, 1], [-26, 27, 4, GRN, 1], [-58, -2, 1, YEL, 'two'], [-58, -2, 1, GRN, 'three']],
    terminal: [[-110, -14, 3, BLU], [2, -4, 4, RED, 0], [-58, -12, 3, YEL, 1], [2, -8, 4, GRN, 'W:green']],
    end: [[17, -56, 3, YEL, 1]]
  };
  function enterInflow(st) {
    var T = st.labels || [];
    if (!S.inflow) self.inflow = S.inflow = new TG.Inflow(G, scene, IO.x, IO.z);
    G.player.mesh.visible = false; officer(false);
    S.inflow.enter(st.id);
    S.il = (ILAB[st.id] || []).map(function (a, k) { if (!T[k]) return null; return { m: label(T[k], a[0], a[1], a[2], a[3]), ph: a[4] }; }).filter(Boolean);
    S.isig = null; if (st.id === 'signal') { S.isig = new THREE_.Sprite(new THREE_.SpriteMaterial({ map: TG.tex.signalHead('red'), toneMapped: false, depthTest: false, sizeAttenuation: false })); S.isig.scale.set(0.42, 0.105, 1); S.isig.renderOrder = 21; var sp = P(4, -22); S.isig.position.set(sp.x, 11, sp.z); S.labels.add(S.isig); }   // 신호 장면은 신호등을 크게 띄운다
    S.icop = false; inflowLabels({ ph: 0, t: 0, done: false, sg: { W: 'red' } });
  }
  function inflowLabels(R) {
    S.il.forEach(function (q) { q.m.visible = q.ph === undefined ? true : q.ph === 'go' ? /^green/.test(R.sg.W) : q.ph === 'cut' ? R.sg.W === 'redLeft' || R.sg.W === 'yellowLeft' : q.ph === 0 ? !R.ph : q.ph === 'two' ? R.ph === 1 && R.done : q.ph === 'three' ? R.ph === 2 && R.done : typeof q.ph === 'string' ? !!(R.ph && R.done && R.sg[q.ph.split(':')[0]] === q.ph.split(':')[1]) : !!(R.ph && R.done); });
    var ph = el && el.querySelector('.sh-phase'); if (!ph) return; var on = S.id !== 'signal' && S.id !== 'end'; ph.hidden = !on;
    var tx = !R.ph ? '막기 전' : R.done ? '막은 뒤' : R.lay ? '라바콘 놓는 중' : '막을 차로를 비우는 중'; if (on && ph.textContent !== tx) { ph.textContent = tx; ph.className = 'sh-phase ' + (!R.ph ? 'a' : R.done ? 'c' : 'b'); }
  }
  function updateInflow(dt) {
    if (!S.L.inflow || !S.inflow) return;
    var R = S.inflow.tick(dt), c = S.inflow.cop(); if (!R) return;
    if (R.looped) { S.icop = false; officer(false); }
    if (R.ph && !S.icop && c) { S.icop = true; if (!S.officerA && TG.Character && TG.Character.actor) S.officerA = TG.Character.actor(scene, FLAT, 'officer', IO.x, IO.z, 0); towOfficer(c[0][0], c[0][1], c[1][0], c[1][1]); }
    if (S.isig) S.isig.material.map = TG.tex.signalHead(R.sg.W);
    inflowLabels(R);
  }

  // ---------- 장면 ----------
  //  base(i): i 번째 장면이 시작할 때의 세상(앞 장면까지의 결과를 한 번에) — 이전·다음 어느 쪽으로 와도 같다
  var ORDER = ['why', 'shield', 'cones', 'two', 'zigzag', 'impact', 'flare', 'out', 'end'];
  function enter(idx) {
    var st = S.D.steps[idx], id = st.id, at = ORDER.indexOf(id);
    S.i = idx; S.t = 0; S.spawnT = 0.2; S.id = id; S.avoid = undefined;
    var spd = el && el.querySelector('.sh-speed'); if (spd) spd.hidden = true;   // 견인 속도 칸은 끌기 장면에서만(v0.10.191)
    while (S.labels.children.length) S.labels.remove(S.labels.children[0]);
    while (S.marks.children.length) { var mk = S.marks.children[0]; S.marks.remove(mk); mk.geometry.dispose(); mk.material.dispose(); }
    S.pop = null; if (S.hitCar) { scene.remove(S.hitCar.mesh); S.hitCar = null; } if (S.first) S.first.visible = false;
    flares(false); officer(false); clearCones(); clearWinter(); S.avoid2 = undefined;
    if (S.topic === 'junction') { jclear(); enterJunction(st); shot(idx === 0 && !S.started); S.started = true; paint(); if (S.voice) speak(); return; }
    if (S.topic === 'inflow') { enterInflow(st); shot(true); S.started = true; paint(); if (S.voice) speak(); return; }   // 장면마다 자리가 달라 카메라를 바로 옮긴다
    G.player.mesh.visible = true;
    if (S.topic !== 'rear') { if (S.topic === 'tow') enterTow(st); else if (S.topic === 'crash') enterCrash(st); else enterWinter(st); shot((idx === 0 && !S.started) || S.id === 'hook' || S.lastClose); S.lastClose = S.id === 'hook' || S.id === 'arrive'; if (S.id === 'pull') followTow(false); if (S.id === 'arrive') arriveCam(true); if (S.id === 'hook') hookCam(S.tow, S.tow.cut, true); S.started = true; paint(); if (S.voice) speak(); return; }
    if (at <= 0) patrolAway();
    if (at === 1) { patrol(150, lane(S.L.n - 1), 0, true); S.drive = { from: 150, to: 40 }; } else S.drive = null;
    if (at >= 2) patrolParked();
    if (at === 2) setCones(1, { delay: 0.12 });
    if (at === 3) { setCones(1, { instant: true }); setCones(2, { delay: 0.12, wait: 0.6 }); }
    if (at === 4) { setCones(2, { instant: true }); S.jit = false; }
    if (at >= 5) setCones(2, { instant: true, jitter: true });
    if (at === 5) { impactReset(); S.avoid = S.L.n - 1; }
    if (at >= 6) flares(true);
    if (at === 7) officer(true);
    // 장면을 바로 열 때 막힌 차로의 라바콘 구간에 이미 서 있던 차는 치운다(새로 오는 차는 앞에서 차로를 옮긴다)
    if (at <= 1) S.avoid = S.L.n - 1;
    var shut = lane(S.L.n - (at >= 3 ? 2 : 1)) - 1.9, far = at <= 1 ? 280 : 215;
    for (var q = traffic.cars.length - 1; q >= 0; q--) { var cq = traffic.cars[q]; if (cq.mode !== 'drive') continue; var bk = cq.pos.z - S.L.z0, lt = cq.pos.x - S.L.x; if (bk > -20 && bk < far && lt > shut) traffic.remove(cq); }
    // 표지
    var half = S.L.half;
    if (id === 'why') { label('사고 차량', 0, lane(S.L.n - 1), 4, '#ff6b5a'); label('뒤에서 오는 차', 70, lane(1), 5, '#9fd0ff'); }
    if (id === 'shield') { bar(0, 30, half - 0.6, 0x778899, 0.3); bar(30, 50, half - 0.6, 0xffcf3f, 0.7); label('후방 30~50m', 40, half + 2.5, 3.4); label('약 15도', 40, lane(S.L.n - 1), 4.6, '#9fd0ff'); }
    if (id === 'cones') { ruler(); }
    if (id === 'two') { ruler(); label('2개 차로', 72, lane(S.L.n - 3), 4.4, '#ff6b5a'); }
    if (id === 'zigzag') { label('일렬 = 차선처럼 보인다', 70, lane(S.L.n - 3), 4.2, '#c8d2e0'); }
    if (id === 'impact') { label('가장 뒤 라바콘', HIT_BACK, S.L.half, 4.2); }
    if (id === 'flare') { label('불꽃신호기', 182, S.L.half, 4.2, '#ff9a3a'); label('200m 가시거리', 195, lane(0), 6.5, '#ff9a3a'); }
    if (id === 'out') { label('차 흐름 바깥(가드레일 외측)', 30, half + 3, 3.8, '#7ee08f'); }
    if (id === 'end') { ruler(); }
    shot(idx === 0 && !S.started); S.started = true;
    paint();
    if (S.voice) speak();
  }

  // ---------- 카메라: [뒤, 오른쪽, 높이] 에서 [뒤, 오른쪽, 높이] 를 본다 ----------
  var SHOTS = {
    why: [[70, 26, 15], [12, 10, 0]], shield: [[68, 24, 11], [24, 12, 0]], cones: [[188, 19, 27], [90, 11, 0]],
    two: [[176, 12, 25], [84, 9, 0]], zigzag: [[128, 7, 5.5], [70, 11.5, 0]], impact: [[190, 28, 9], [160, 11, 0]],
    flare: [[226, 22, 17], [150, 10, 0]], out: [[62, 32, 10], [28, 15, 0.5]], end: [[206, 34, 50], [80, 9, 0]]
  };
  var WSHOTS = {
    forecast: [[52, 28, 9], [22, 14, 0]], ice: [[120, 23, 11.5], [72, 10, 0]], speed: [[214, 27, 21], [112, 7, 0]],
    hill: [[90, 22, 13], [42, 7, 0]], control: [[222, 28, 26], [152, 6, 0]], cold: [[52, 24, 6.5], [31, 15, 1]], end: [[206, 34, 50], [80, 9, 0]]
  };
  var TSHOTS = {
    arrive: [[72, 6, 2.2], [53, 9, 1]], tail: [[150, 24, 24], [76, 9.5, 0]], cones: [[240, 18, 30], [128, 10, 0]],   // (v0.10.191) arrive 는 arriveCam 이 차를 따라간다
    why: [[74, 21, 9], [49, 9.5, 0.5]], gear: [[68, 26, 12], [32, 11, 0]], air: [[73, 19.5, 11], [48, 10, 1]],
    hook: [[44.9, 11.7, 1.55], [47.6, 9.4, 0.5], 'close'], rope: [[63, 22, 8.5], [44, 10, 0.5]], stand: [[63, 21, 15], [42, 10, 0]],
    pull: [[66, 27, 16], [30, 12, 0]], crash: [[77, 24, 18], [42, 8.6, 0], 'near'], end: [[56, 28, 12], [24, 13, 0]]
  };
  var CSHOTS = {   // 사고 처리 순서 편(v0.10.198)
    bb: [[59, 15.5, 5.2], [49, 8.2, 0.8], 'near'], photo: [[66, 17, 8.5], [51, 8, 0.4], 'near'], move: [[80, 22, 15], [42, 9.5, 0], 'near'], cant: [[240, 18, 30], [128, 10, 0]], check: [[29.6, 13.2, 3.4], [38.6, 15.4, 1.1], 'near'], end: [[78, 24, 13], [40, 9.5, 0], 'near']
  };
  // 교차로 편: [남쪽, 동쪽, 높이] 에서 [남쪽, 동쪽, 높이] 를 본다
  var JSHOTS = {
    grid: [[58, -50, 52], [0, -2, 0], 'abs'], signal: [[40, -92, 44], [4, -14, 0], 'abs'], narrow: [[34, -152, 36], [5, -86, 0], 'abs'],
    place: [[46, -168, 66], [2, -52, 0], 'abs'], capacity: [[30, -142, 30], [6, -90, 0], 'abs'], hand: [[24, -39, 8], [8, -20, 1], 'abs'],
    equal: [[40, -150, 46], [5, -62, 0], 'abs'], upstream: [[44, -290, 56], [4, -168, 0], 'abs'], end: [[25, -37, 7], [9, -20, 1.2], 'abs']
  };
  // 유입 조절 편(교차로 편과 같은 축)
  var ISHOTS = {
    rule: [[34, -60, 13], [13, -41, 0], 'abs'], shape: [[45, -76, 30], [15, -49, 0], 'abs'], west: [[66, -84, 44], [6, -30, 0], 'abs'], signal: [[20, -74, 13], [6, -18, 3.4], 'abs'],
    north: [[-98, -40, 36], [-32, 0, 0], 'abs'], store: [[-6, -20, 27], [-56, 12, 0], 'abs'], terminal: [[-2, -70, 22], [-32, -4, 0], 'abs'], end: [[70, -70, 60], [4, -20, 0], 'abs']
  };
  function shot(snap) {
    var tbl = S.topic === 'winter' ? WSHOTS : S.topic === 'tow' ? TSHOTS : S.topic === 'crash' ? CSHOTS : S.topic === 'junction' ? JSHOTS : S.topic === 'inflow' ? ISHOTS : SHOTS, s = tbl[S.id] || tbl.end, portrait = window.innerHeight > window.innerWidth, k = portrait ? 1.12 : (s[2] === 'near' ? 0.85 : 1.3);   // 가로 화면은 낮아서 더 물러선다
    var a = s[0], b = s[1], lb = b[0] + (portrait ? 0 : s[2] === 'near' ? -4 : 14), p = P(b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * (portrait ? 0.62 : 0.85)), q = P(lb, b[1]);
    S.portrait = portrait; S.camTo = [p.x, a[2] * (portrait ? k : 1.18), p.z]; S.lookTo = [q.x, b[2], q.z];
    if (s[2] === 'abs') { var za = portrait ? 1.3 : 1.0, j0 = P(b[0] + (a[0] - b[0]) * za, b[1] + (a[1] - b[1]) * za), j1 = P(b[0], b[1]); S.camTo = [j0.x, b[2] + (a[2] - b[2]) * za, j0.z]; S.lookTo = [j1.x, b[2], j1.z]; }
    if (s[2] === 'close') { var z = portrait ? 1.3 : 1.15, c0 = P(b[0] + (a[0] - b[0]) * z, b[1] + (a[1] - b[1]) * z), c1 = P(b[0], b[1]); S.camTo = [c0.x, b[2] + (a[2] - b[2]) * z, c0.z]; S.lookTo = [c1.x, b[2], c1.z]; }   // 손 크기 장면은 가까이서
    if (snap) { S.cam = S.camTo.slice(); S.look = S.lookTo.slice(); }
  }
  function updateCamera(dt) {
    var k = 1 - Math.exp(-2.2 * dt);
    for (var i = 0; i < 3; i++) { S.cam[i] += (S.camTo[i] - S.cam[i]) * k; S.look[i] += (S.lookTo[i] - S.look[i]) * k; }
    var w = window.innerWidth, h = window.innerHeight, portrait = h > w;
    if (S.portrait !== portrait) shot(false);
    // 설명 칸이 가리는 만큼 장면을 위(세로)·왼쪽(가로)으로 민다
    var sheet = el && el.querySelector('.sh-sheet'), sw = sheet ? sheet.offsetWidth : 0, sh = sheet ? sheet.offsetHeight : 0;
    var ox = portrait ? 0 : Math.round(sw * 0.5), oy = portrait ? Math.round(sh * 0.46) : 0;
    var key = w + 'x' + h + ':' + ox + ',' + oy;
    var fov = portrait ? 66 : 52;
    if (S.viewKey !== key || camera.fov !== fov) { S.viewKey = key; camera.fov = fov; camera.aspect = w / h; camera.setViewOffset(w, h, ox, oy, w, h); camera.updateProjectionMatrix(); }
    camera.position.set(S.cam[0], S.cam[1], S.cam[2]); camera.lookAt(S.look[0], S.look[1], S.look[2]);
    if (G.world && G.world.followSun) { var m = S.L.inflow ? { x: S.lookTo[0], z: S.lookTo[2] } : P(60, 8); G.world.followSun(m.x, m.z); }
  }

  // ---------- 설명 칸 ----------
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function buildUI() {
    el = document.createElement('div'); el.id = 'showUI';
    el.innerHTML = '<div class="sh-top"><span class="sh-name"></span><button class="sh-x" aria-label="보여주기 닫기">✕</button></div><div class="sh-phase" hidden></div><div class="sh-speed" hidden aria-live="off"></div>' +
      '<div class="sh-sheet" role="region" aria-label="설명"><div class="sh-dots"></div><h2></h2><div class="sh-body" aria-live="polite"></div><div class="sh-end"></div>' +
      '<div class="sh-nav"><button class="sh-prev">◀ 이전</button><button class="sh-voice" aria-pressed="false">🔇 소리</button><button class="sh-next">다음 ▶</button></div></div>';
    document.body.appendChild(el);
    var on = function (sel, fn) { el.querySelector(sel).addEventListener('click', function (e) { e.preventDefault(); fn(); }); };
    on('.sh-prev', function () { self.go(S.i - 1); });
    on('.sh-next', function () { if (S.i >= S.D.steps.length - 1) self.go(0); else self.go(S.i + 1); });
    on('.sh-voice', function () { self.voice(!S.voice); });
    on('.sh-x', function () { location.href = location.pathname; });
    window.addEventListener('keydown', function (e) {
      if (!document.body.classList.contains('showmode') || !S) return;
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') { e.preventDefault(); self.go(S.i + (e.code === 'ArrowRight' ? 1 : -1)); }
      if (!(e.ctrlKey || e.metaKey || e.altKey) && e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.stopImmediatePropagation();
    }, true);
  }
  function paint() {
    var st = S.D.steps[S.i], n = S.D.steps.length, last = S.i === n - 1;
    el.querySelector('.sh-name').textContent = '📽 ' + S.D.title + ' · ' + S.D.from;
    el.querySelector('.sh-dots').innerHTML = S.D.steps.map(function (_, k) { return '<i class="' + (k === S.i ? 'now' : k < S.i ? 'done' : '') + '"></i>'; }).join('') + '<b>' + (S.i + 1) + ' / ' + n + '</b>';
    el.querySelector('h2').textContent = st.title;
    el.querySelector('.sh-body').classList.toggle('long', (st.text.join('') + (st.field || '')).length > (last && S.topic === 'tow' ? 100 : 150));
    el.querySelector('.sh-body').innerHTML = st.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + (st.warn ? '<p class="warn">⚠ ' + (st.warnHead ? esc(st.warnHead) + ' — ' : '') + esc(st.warn) + '</p>' : '') + (st.note ? '<p class="note">' + esc(st.note) + '</p>' : '') + (st.scene ? '<p class="note">🎬 ' + esc(st.scene) + '</p>' : '');
    if (st.field) { var bd = el.querySelector('.sh-body'), fp = document.createElement('p'); fp.className = 'field'; fp.textContent = '🧭 현장 기준 — ' + st.field; bd.insertBefore(fp, bd.firstChild); }
    el.querySelector('.sh-end').innerHTML = last ? '<a class="sh-do" href="' + S.D.drill + '">' + esc(S.D.drillLabel || '🦺 직접 해보기') + '</a><a class="sh-book" href="' + S.D.back + '">📘 T-Book 으로</a>' + [].concat(S.D.more || []).map(function (m) { return '<a class="sh-more" href="' + m.href + '">' + esc(m.label) + '</a>'; }).join('') : '';
    el.querySelector('.sh-sheet').classList.toggle('end', last);
    el.querySelector('.sh-sheet').classList.toggle('tall', !!(st.field && st.warn));
    el.querySelector('.sh-prev').disabled = S.i === 0;
    el.querySelector('.sh-next').textContent = last ? '🔁 처음부터' : '다음 ▶';
    el.querySelector('.sh-sheet').scrollTop = 0;
  }
  function speak() {
    var st = S.D.steps[S.i];
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { }
    if (TG.audio.say) TG.audio.say((st.title + '. ' + (S.topic === 'inflow' && st.field ? st.field + ' ' : '') + st.text.join(' ')).replace(/→/g, ', 그다음 ').replace(/~/g, '에서 ').replace(/\+/g, ' 와 '), { kind: 'narrator' });
  }
  self.voice = function (on) {
    if (!S) return; S.voice = !!on;
    var b = el.querySelector('.sh-voice'); b.textContent = on ? '🔊 소리' : '🔇 소리'; b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) { TG.audio.setMuted(false); TG.audio.resume(); speak(); } else { TG.audio.setMuted(true); try { window.speechSynthesis.cancel(); } catch (e) { } }
  };

  // ---------- 바깥에서 쓰는 것 ----------
  self.start = function (topic) {
    var D = data(topic), L = topic === 'junction' ? placeJunction() : topic === 'inflow' ? placeInflow() : place();
    if (!D || !L || !G.iscene) return false;
    G.cfg.DESPAWN = 700;   // 보여주기는 한 구간을 멀리까지 본다 — 이 화면을 나가면 새로 고쳐지므로 되돌리지 않는다
    S = { jc: [], jpool: [], jt: [0, 0, 0, 0], jk: [0, 0, 0, 0], topic: topic, D: D, L: L, i: 0, t: 0, cones: [], conePool: [], flares: [], flarePool: [], props: {}, live: [], stuck: [], wallPool: [], blink: [], spawnT: 0, spawnN: 0, voice: false, started: false,
          group: new THREE_.Group(), labels: new THREE_.Group(), marks: new THREE_.Group() };
    S.group.position.y = S.marks.position.y = RY; scene.add(S.group); scene.add(S.labels); scene.add(S.marks);
    document.body.classList.add('showmode');
    var winter = topic === 'winter';
    if (G.weather && G.weather.set) G.weather.set(winter ? 'snow' : topic === 'rear' ? 'night' : topic === 'junction' ? 'cloudy' : 'clear');
    if (topic !== 'junction') signals.set(L.node, 'v', 'green');
    while (traffic.cars.length) traffic.remove(traffic.cars[0]); if (G.peds) while (G.peds.peds.length) G.peds.remove(G.peds.peds[0]);
    if (topic === 'rear') { var c = P(0, lane(L.n - 1)); S.crash = traffic.spawnIncident('crash', { x: c.x, z: c.z, heading: TG.DIR_HEADING[L.d] }); }
    TG.audio.setMuted(true);
    buildUI(); enter(0);
    // 첫 장면부터 길에 차가 있게
    for (var k = 0; k < (L.junction || L.inflow ? 0 : S.maxLane || L.n - 1); k++) { spawnCar(k, 80 + k * 26, winter ? 7 : 12); spawnCar(k, 160 + ((k * 37) % 50), winter ? 7 : 12); }
    return true;
  };
  self.go = function (i) { if (!S) return; enter(TG.clamp(i, 0, S.D.steps.length - 1)); };
  self.state = function () { return S ? { topic: S.topic, i: S.i, id: S.id, n: S.D.steps.length, cones: S.cones.length, flares: S.flares.length, cars: traffic.cars.length, stuck: S.stuck.length, props: S.live.length, slide: S.slide ? +S.slide.yaw.toFixed(2) : null, t: +S.t.toFixed(1), at: [S.L.i, S.L.j, S.L.z0], hit: S.hitCar ? S.hitCar.hit : null, inflow: S.inflow ? S.inflow.info() : undefined } : null; };
  self.tick = function (dt) {
    if (!S) return;
    S.t += dt;
    signals.update(dt);
    if (!S.L.junction && !S.L.inflow && (S.t < dt * 1.5 || (S.sigT = (S.sigT || 0) + dt) > 8)) { S.sigT = 0; signals.set(S.L.node, 'v', 'green'); }
    if (!S.L.inflow) updateTraffic(dt); traffic.update(dt, 0); traffic.separate(); holdStuck();
    if (S.drive) {
      var u = EASE((S.t - 0.4) / 3.6), b = S.drive.from + (S.drive.to - S.drive.from) * u;
      patrol(b, lane(S.L.n - 1) - 0.4 * u, -0.26 * EASE((u - 0.7) / 0.3), true);
      if (u >= 1) S.drive = null;
    }
    G.player.update(Math.min(dt, 0.001));
    G.player.sigT = (G.player.sigT || 0) + dt;
    if (S.id === 'zigzag' && !S.jit && S.t > 3.2) { S.jit = true; setCones(2, { jitter: true }); while (S.labels.children.length) S.labels.remove(S.labels.children[0]); label('삐뚤빼뚤 — "뭔가 이상하다"', 70, lane(S.L.n - 3), 4.2); }
    updateCones();
    if (S.id === 'impact') updateImpact(dt);
    updateSlide(dt); updatePair(dt); updateTow(dt); updateJunction(dt); updateInflow(dt);
    for (var i = 0; i < S.flares.length; i++) { var g = S.flares[i].userData.glow; if (g) { var s = 2.6 * (1 + 0.24 * Math.sin(S.t * 9 + i * 2)); g.scale.set(s, s, 1); } }
    if (S.officer) S.officer.update(dt);
    if (S.folk && S.folk[0].rig.group.visible) S.folk.forEach(function (a) { a.update(dt); });
    updateCamera(dt);
    if (G.weather && G.weather.update) G.weather.update(dt, camera.position);   // ❄️ 눈 입자는 카메라를 따라 내린다
  };
};
