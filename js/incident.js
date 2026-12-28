// 현장 안전조치 — 라바콘 차로 차단 · 불꽃신호기 · 순찰차 방패.
//
// 소유자 요구(2026-09-11): 「야간 사고 처리 공간 확보 — 맨 끝 차로라도 1개 차로 이상, 4차로면 2~3개 차로 차단,
// 불꽃신호기·라바콘으로 공간과 시인성」. 그리고 2026-09-12 안전 근무 시뮬레이션 카드 「이런 상황과 멘트도 넣자」.
//
// 문구·수치는 **코드에 적지 않는다** — data/laws.json 의 incidentScene 에서 읽는다(T-Book 문구 그대로).
//   라바콘 후방 3중 배치 (50/100/150m) · 사고차량 후방 100m까지 차로 차단 · 최소 6개, 권장 10개 이상 ·
//   다차로 차단 시 추가 4개 필요 · 야광 라바콘 50% 이상 · 야간·악천후에는 불꽃신호기(점화 후 200m 가시거리).
//
// 게임에서 하는 일: 🚧 단추(K) 한 번 = 한 개 차로 차단(라바콘 3중). 필요한 만큼 더 누르면 다차로 차단.
// 밤·비·눈이면 마지막에 🔥 불꽃신호기 점화까지 해야 안전조치가 끝난다.
//
// (v0.10.198) **교통사고는 먼저 빼고, 못 뺄 때만 막는다** — 소유자 현장 기준(2026-12-26) 「교통사고시 블랙박스 유무 확인후 필요시 사진촬영후
//  즉시 안전과 소통을 위해 가차로로 이동해야해 즉 이동이 빨리 될때는 조치를 하고 안될시만 라바콘으로 안전조치하는것이야」.
//  같은 🚧 단추(K)가 차례로 바뀐다: 📹 블랙박스 확인 → 📸 사진(블랙박스가 없을 때) → ↗ 가차로 이동 → (못 움직이는 차만) 🚧 라바콘 → 🔥 불꽃.
//  글은 laws.json incidentScene.order. 블랙박스가 있을 비율·움직일 수 있는 비율·옮기는 빠르기와 거리는 게임 설계값.
TG.IncidentScene = function (game) {
  var self = this, city = game.city, scene = game.scene;
  var S = null;   // { car, node, d, axis, idx, lanes, closed, cones:[], flares:[], group }

  function laws() { return (game.laws && game.laws.incidentScene) ? game.laws.incidentScene : null; }
  function msg(k) { var L = laws(); return (L && L.msgs && L.msgs[k]) ? L.msgs[k] : ''; }
  // 이 도로에서 몇 개 차로를 막아야 하는가 — **1개 차로 사고라면 2개 차로**(v0.10.161).
  // T-Book v25.01 「1개 차로 사고라면 2개 차로를 막는다 · 목적은 속도를 줄이는 것 · 소통보다 안전」(소유자 현장 기준 2026-11-24 — laws 의 twoLane).
  // 편도 2차로는 둘 다 막으면 길이 닫히므로 1개(closeLane 도 한 차로는 남긴다). 종전은 편도 4차로 이상에서만 2개였다.
  function needOf(lanes) { return lanes >= 3 ? 2 : 1; }
  self.needOf = needOf;

  // (v0.10.161) 날씨 이름은 weather.name 이다 — kind 로 읽어 비·눈에는 불꽃신호기를 요구하지 않고 있었다(T-Book 「눈·비·안개·야간 시 … 불꽃신호기 추가 설치」).
  function dark() { return !!(game.weather && (game.weather.dark || game.weather.name === 'rain' || game.weather.name === 'snow')); }
  self.darkNow = dark;
  // 📽 보여주기(js/show.js)가 같은 모양의 라바콘·불꽃신호기를 쓴다
  self.coneMesh = function (x, z, glow) { return coneMesh(x, z, glow); };
  self.flareMesh = function (x, z) { return flareMesh(x, z); };

  // 현장 차량이 선 도로를 읽는다 — 격자 도로. 고속도로는 아래 hwOf(v0.10.199), 차로가 하나뿐인 연결로는 막지 않는다.
  function frameOf(car) {
    var fr = city.frameAt(car.pos.x, car.pos.z, car.heading);
    if (!fr || fr.kind !== 'grid') return null;
    var d = TG.headingToDir(car.heading);
    return { axis: fr.axis, idx: fr.idx, d: d, lanes: city.lanesOf(fr.axis, fr.idx), center: fr.center, limit: fr.limit };
  }

  // ---------- 🛣 고속도로 현장 (v0.10.199) ----------
  // 굽은 본선 위의 자리를 「현장에서 뒤로 몇 m · 중앙에서 오른쪽으로 몇 m」 로 읽는다. 갓길을 뺀 차로가 둘 이상인 도로만.
  function hwOf(car) {
    var fr = city.frameAt(car.pos.x, car.pos.z, car.heading), T = game.traffic && game.traffic.terrain;
    if (!fr || fr.kind !== 'link' || !fr.link || !T || fr.link.kind !== 'highway') return null;
    var L = fr.link, offs = T.laneOffsets(L.pts[0]); if (offs.length < 2) return null;
    var p = L.P(fr.i), sg = fr.dirA ? 1 : -1, ST = TG.CONFIG.LINK_STEP, u0 = fr.i + ((car.pos.x - p.x) * p.tx + (car.pos.z - p.z) * p.tz) / ST, at0 = 0, bd = 1e9;
    offs.forEach(function (o, k) { var d = Math.abs(o - fr.lateral); if (d < bd) { bd = d; at0 = k; } });
    var F = { hw: true, link: L, u: u0, i: fr.i, sg: sg, dirA: !!fr.dirA, lanes: offs.length, offs: offs, edge: T.shoulderOf(p) + 0.95, lane: at0, limit: (T.ringRoadAt ? T.ringRoadAt(car.pos.x, car.pos.z).limit : fr.limit) || fr.limit, lat: fr.lateral };
    F.at = function (back, off) {   // back = 현장 뒤로 잰 거리(m) · off = 중앙에서 오른쪽으로(m)
      var u = u0 - sg * back / ST, a = Math.floor(u), e = u - a, A = L.P(a), B = L.P(a + 1), tx = (A.tx + (B.tx - A.tx) * e) * sg, tz = (A.tz + (B.tz - A.tz) * e) * sg, x, z, y = A.y + (B.y - A.y) * e, h;
      x = A.x + (B.x - A.x) * e + (A.rx + (B.rx - A.rx) * e) * off * sg; z = A.z + (B.z - A.z) * e + (A.rz + (B.rz - A.rz) * e) * off * sg;
      h = T.heightAt(x, z, y); if (isFinite(h) && Math.abs(h - y) < 1.5) y = h;
      return { x: x, z: z, y: y, heading: Math.atan2(tx, tz) };
    };
    return F;
  }
  self.hwOf = hwOf;
  // 고속도로 사고는 순찰차 방패가 100m 뒤까지 선다 — 그만큼 멀리서도 현장 단추가 듣게 한다
  self.reach = function (car) { return car && car.incident && car.incident.kind === 'crash' && !city.inGridArea(car.pos.x, car.pos.z) && hwOf(car) ? 80 : 0; };
  // 속도에 맞춘 놓는 거리 — laws.json incidentScene.cones.highway (국토부 공사장 지침을 바탕으로 한 시안. 사고 현장 기준으로 확정된 값이 아니다)
  function conePlan(limit) {
    var L = laws(), H = L && L.cones && L.cones.highway; if (L && L.cones) TG.ConeRule.use(L.cones.rule); var q = H && H.bySpeed && (H.bySpeed[String(limit)] || H.bySpeed['80']);
    return q || { taper: 175, gap: 15, straight: 130, side: 3, shield: 100 };
  }
  self.conePlan = conePlan;
  // n개 차로를 total 개로 막을 때 라바콘 자리(맨 뒤부터) — 차로마다 사선 하나씩, 마지막 사선에서 현장까지는 막은 차로 왼쪽 선 위에 옆줄
  function hwCones(F, n, total) {
    var q = conePlan(F.limit), out = [], c, k, m, W = 1.75, prev = F.edge - 0.5, sp = TG.ConeRule.split(total || TG.ConeRule.count(3, F.limit, n), n), side = sp[n];
    for (c = 0; c < n; c++) {
      var ln = F.lanes - 1 - c, to = F.offs[ln] - W + 0.65, s0 = q.straight + q.taper * (n - c), s1 = s0 - q.taper; m = c ? sp[c] : sp[c] - 1;
      for (k = c ? 1 : 0; k <= m; k++) out.push({ back: s0 + (s1 - s0) * k / m, off: prev + (to - prev) * k / m, c: c });
      prev = to;
    }
    for (k = 1; k <= side; k++) out.push({ back: q.straight * (1 - k / side) - 5, off: prev, c: n - 1 });
    return out;
  }
  self.hwCones = hwCones;
  // 고속도로 사고의 막을 차로 수 — 사고 차가 선 차로까지 바깥에서부터, 적어도 2개(현장 기준), 한 차로는 늘 열어 둔다
  function hwNeed(F) { return Math.min(F.lanes - 1, Math.max(needOf(F.lanes), F.lanes - F.lane)); }
  function lanesAt(car) { var fr = frameOf(car); if (fr) return { need: needOf(fr.lanes) }; var F = hwOf(car); return F ? { need: hwNeed(F) } : null; }

  function begin(car) {
    var fr = frameOf(car), F = fr ? null : hwOf(car); if (!fr && !F) return null;
    if (F) {
      S = { car: car, hw: F, lanes: F.lanes, closed: 0, need: hwNeed(F), cones: [], flares: [], group: null, zones: [], respT: 0, responders: null, queue: [] };
      // 아직 라바콘이 없어도 뒤차는 선 차를 보고 미리 옆 차로로 빠진다
      if (car.incident && car.incident.kind === 'crash' && F.lane > 0) hwZone(F.lane, conePlan(F.limit).shield + 70, true);   // 순찰차 방패 뒤에서부터
      return S;
    }
    S = { car: car, axis: fr.axis, idx: fr.idx, d: fr.d, lanes: fr.lanes, center: fr.center,
          closed: 0, need: needOf(fr.lanes), cones: [], flares: [], group: null, zones: [], respT: 0, responders: null };
    return S;
  }
  // 뒤차 AI 에게 막힌 차로를 알린다(고속도로)
  function hwZone(lane, from, soft) {
    var F = S.hw, z = { hw: true, link: F.link, u: F.u, sg: F.sg, lane: lane, from: from, soft: !!soft, slow: F.limit / 3.6 * 0.6 };
    S.zones.push(z);
    if (game.traffic.control) { game.traffic.control.zones = game.traffic.control.zones || []; game.traffic.control.zones.push(z); }
    return z;
  }
  // 🚧 개수 = 와 있는 순찰차의 보유량 × 차 속도(js/cone-rule.js · v0.10.200). 순찰차가 더 오면 그만큼 더 놓는다
  function carsHere() { return 1 + (S && S.backup ? 1 : 0) + (S && S.backup3 ? 1 : 0); }
  function limitHere() { if (S.hw) return S.hw.limit; var fr = frameOf(S.car); return (fr && fr.limit) || 50; }
  function coneTotal(n) { var N = Math.max(n, S.need || 1), T = TG.ConeRule.count(carsHere(), limitHere(), N); return n < N ? Math.max(TG.ConeRule.min, Math.ceil(T * n / N)) : T; }   // 막을 차로가 더 남았으면 그 몫은 남겨 둔다
  // 세워 둔 순찰차 자리에는 놓지 않는다 — 겹치면 조금 뒤로 민다
  function offCars(at, back) {
    var P = [game.player, S.backup, S.backup3].filter(function (c) { return c && c.pos && Math.abs(c.v || 0) < 0.6; }), n, p;
    for (n = 0; n < 8; n++) { p = at(back); if (!P.some(function (c) { var f = [Math.sin(c.heading), Math.cos(c.heading)], dx = p.x - c.pos.x, dz = p.z - c.pos.z; return Math.abs(dx * f[0] + dz * f[1]) < (c.len || 4.7) / 2 + 1.3 && Math.abs(-dx * f[1] + dz * f[0]) < (c.wid || 1.9) / 2 + 0.55; })) break; back += 1.4; }
    return { p: p, back: back };
  }
  // 이미 놓은 것은 가장 가까운 새 자리가 맡는다 — 줄 전체가 옮겨 다니지 않게. 돌려주는 값: 새 자리마다 라바콘 하나
  function reuse(list) {
    var got = list.map(function () { return null; });
    S.cones.forEach(function (m) { var b = -1, bd = 1e9; list.forEach(function (o, k) { if (got[k]) return; var d = Math.hypot(o.p.x - m.position.x, o.p.z - m.position.z); if (d < bd) { bd = d; b = k; } }); if (b >= 0) got[b] = m; else S.group.remove(m); });
    return got;
  }
  function layHw(n) {
    var F = S.hw, q = conePlan(F.limit), list = hwCones(F, n, coneTotal(n)), old = S.cones.length, i = 0;
    if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); }
    list.forEach(function (o) { var r = offCars(function (b) { return F.at(b, o.off); }, o.back); o.p = r.p; o.back = r.back; });
    // 이미 놓은 것은 새 자리로 옮기고 모자란 만큼만 더 놓는다 — 화면에서는 맨 뒤부터 차례로 나타난다
    var zs = (game.traffic.control && game.traffic.control.zones) || [], mine = S.zones;
    if (game.traffic.control) game.traffic.control.zones = zs.filter(function (z) { return mine.indexOf(z) < 0; });
    S.zones = [];
    for (var c = 0; c < n; c++) hwZone(F.lanes - 1 - c, q.straight + q.taper * (n - c), false);
    var got = reuse(list); S.cones = [];
    S.queue = list.map(function (o, k) {
      var p = o.p, m = got[k], near = m && m.visible && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 0.6;
      if (!m) { m = coneMesh(p.x, p.z, dark() && k % 2 === 0); m.scale.setScalar(1.25); m.visible = false; m.castShadow = true; S.group.add(m); }
      S.cones.push(m); return { m: m, p: p, back: o.back, off: o.off, t: near ? 0 : 0.12 * i++ };
    });
    S.closed = n; S.far = Math.round(q.straight + q.taper * n);
    return { cones: list.length - old, total: list.length };
  }
  function closeHw(car) {
    var F = S.hw, n = S.closed + 1, r = layHw(n);
    VIEW = { line: true, car: car, F: F, far: S.far, t: 0 };
    if (S.backup && S.closed >= S.need) S.third = 2.5;   // 2호차가 와 있으면 3호차가 맨 뒤를 맡는다
    return { ok: true, hw: true, closed: n, need: S.need, cones: r.cones, total: r.total, lane: F.lanes - n, far: S.far, cars: carsHere(), kmh: F.limit };
  }
  // 시내: 바깥 차로부터 — 뒤 8m~100m(T-Book 「사고차량 후방 100m까지 차로 차단」)에 고르게
  function layCity(n) {
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], T = coneTotal(n), list = [], old = S.cones.length, c, k, car = S.car;
    for (c = 0; c < n; c++) {
      var off = city.laneOff(S.axis, S.idx, Math.max(0, S.lanes - 1 - c)), m = Math.floor(T / n) + (c < T % n ? 1 : 0);
      for (k = 0; k < m; k++) (function (off2, back) {
        var q = offCars(function (b) { return S.axis === 'v' ? { x: S.center + r[0] * off2, z: car.pos.z - f[1] * b } : { x: car.pos.x - f[0] * b, z: S.center + r[1] * off2 }; }, back); list.push({ p: q.p, back: q.back });
      })(off, 8 + (100 - 8) * (k / (m - 1 || 1)));
    }
    if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); }
    var got = reuse(list); S.cones = list.map(function (o, k) { var m = got[k]; if (m) { m.position.set(o.p.x, padY(o.p.x, o.p.z), o.p.z); } else { m = coneMesh(o.p.x, o.p.z, k % 2 === 0); S.group.add(m); } return m; });
    return { cones: list.length - old, total: list.length };
  }
  // 순찰차가 더 와서 보유량이 늘면 라바콘도 더 놓는다
  function topUp(who) {
    if (!S || !S.closed) return; var old = S.cones.length, r = S.hw ? layHw(S.closed) : layCity(S.closed);
    if (r.total > old && game.hud) S.say = { t: 2.6, s: '🚧 ' + who + '의 라바콘까지 모두 ' + r.total + '개로 늘립니다 — ' + TG.ConeRule.say(carsHere(), limitHere()) };
  }
  // 라바콘은 맨 뒤부터 하나씩 — 차가 바로 곁을 지나는 동안은 기다린다
  function queueTick(dt) {
    if (!S || !S.queue || !S.queue.length) return;
    var cs = game.traffic.cars, pl = game.player;
    S.queue = S.queue.filter(function (o) {
      o.t -= dt; if (o.t > 0) return true;
      function hit(c, len, wid) { var f = [Math.sin(c.heading), Math.cos(c.heading)], dx = o.p.x - c.pos.x, dz = o.p.z - c.pos.z, a = dx * f[0] + dz * f[1], b = dx * -f[1] + dz * f[0]; if (Math.abs(b) < wid / 2 + 0.5 && a > -len / 2 - 0.8 && a < len / 2 + 1.2 + Math.max(0, c.v || 0) * 0.7) return true; return o.t > -22 && (c.v || 0) > 0.5 && a > -len / 2 && a < 75 && b < wid / 2 + 0.5 && b > -9; }   // 막을 차로에 아직 든 차가 왼쪽으로 빠져나간 뒤에 놓는다
      for (var i = 0; i < cs.length; i++) if (hit(cs[i], cs[i].len, cs[i].wid)) return true;
      if (pl && hit(pl, pl.len || 4.6, pl.wid || 1.9)) return true;
      o.m.position.set(o.p.x, o.p.y, o.p.z); o.m.visible = true; return false;
    });
  }
  self.state = function () { return S; };
  self.forCar = function (car) { return (S && S.car === car) ? S : null; };

  // 라바콘 하나 — 야광 띠(흰 테)를 두른 원뿔. T-Book 「야광 라바콘 50% 이상 비율 유지(야간 대비)」
  function padY(x, z) { var T = city.terrain, s = T && T.slabAt ? T.slabAt(x, z) : null; return s === null ? 0 : s; }   // (v0.10.209) 놓는 자리의 그려진 바닥 — 받침이 아스팔트에 잠겼다
  function coneMesh(x, z, glow) {
    var gb = new TG.GeoBuilder();
    gb.cylinder(0, 0, 0, 0.26, 0.06, 0.72, 8, 0xff7a00, true);
    gb.box(0, 0.02, 0, 0.5, 0.04, 0.5, 0x2a2e33, {});
    gb.cylinder(0, 0.32, 0, 0.183, 0.151, 0.13, 8, glow ? 0xfdfdf5 : 0xf2f2f2, false);
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: glow ? 0x554400 : 0x000000 }));
    m.position.set(x, padY(x, z), z);
    return m;
  }
  // 불꽃신호기 — 붉은 통 + 타오르는 빛. 점화 후 200m 가시거리(laws 문구)
  function flareMesh(x, z) {
    var gb = new TG.GeoBuilder();
    gb.cylinder(0, 0, 0, 0.05, 0.05, 0.42, 6, 0xb2231f, true);
    gb.cylinder(0, 0.42, 0, 0.09, 0.02, 0.16, 6, 0xffd23f, true);
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.set(x, padY(x, z), z);
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TG.tex.flare ? TG.tex.flare() : null, color: 0xffa33a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(2.6, 2.6, 1); s.position.set(0, 0.75, 0); m.add(s); m.userData.glow = s;
    return m;
  }

  // ---------- 사고 차 순서: 블랙박스 → 필요하면 사진 → 가차로 이동 (v0.10.198) ----------
  function omsg(k) { var L = laws(), o = L && L.order && L.order.msgs; return (o && o[k]) || ''; }
  self.orderMsg = omsg;
  var MV = null;   // 가차로로 옮기는 중 { car, cars:[…], t }
  function partOf(car) { return game.traffic.cars.filter(function (c) { return c.crashPart && c.crashOf === car; }); }
  // 지금 순서에서 할 일 — 'bb' | 'photo' | 'move' | 'moving' | 'moved' | 'block'(라바콘 흐름으로)
  self.orderOf = function (car) {
    var i = car && car.incident; if (!i || i.kind !== 'crash') return 'block';
    if (!i.asked) return 'bb';
    if (!i.bb && !i.photo) return 'photo';
    if (!i.tried) return 'move';
    if (!i.canMove) return 'block';
    return i.moved ? (i.chk >= 3 ? 'moved' : CHK[i.chk || 0]) : 'moving';
  };
  // 🪪 안전한 곳으로 옮긴 뒤 확인 셋 — 소유자 2026-12-26 「안전한곳으로 이동후 운전면허증 확인 종합보험 가입여부 확인 음주여부 확인도하지」(v0.10.199)
  //  옮긴 차는 가차로에 닿은 다음, 못 옮긴 차는 라바콘(밤에는 불꽃신호기까지)으로 막은 다음. 사람은 보도·가드레일 밖에 선다.
  var CHK = ['lic', 'ins', 'alc'], CHKUI = { lic: ['📇', '면허증'], ins: ['📄', '보험'], alc: ['🌬', '음주'] };
  function chkStep(k) { return { step: k, ico: CHKUI[k][0], short: CHKUI[k][1], label: CHKUI[k][0] + ' ' + CHKUI[k][1], need: 0, closed: 0, check: true, hint: omsg(k) }; }
  self.checkAct = function (car) {
    var i = car.incident, k = CHK[i.chk || 0]; if (!k) return null;
    if (!i.res) { var x = Math.random(); i.res = { lic: x > 0.92, ins: Math.random() > 0.88, alc: Math.random() > 0.9 }; if (i.clean) i.res = {}; }   // 나오는 비율은 게임 설계값
    i.chk = (i.chk || 0) + 1; talk(car, k); return { step: k, bad: !!i.res[k], msg: omsg(k + (i.res[k] ? 'Bad' : 'Ok')), last: i.chk >= 3 };
  };
  var TALK = null;   // 확인하는 동안 길가에 서는 사람 셋 { list, k, t }
  function talkSpot(car) {   // 사람이 설 자리 — 보도 가운데(시내) · 가드레일 밖(고속도로)
    var fr = frameOf(car), F = fr ? null : hwOf(car);
    if (F) { var y = F.edge + 1.7; return { at: function (a, l) { return F.at(-a, y + l); }, h: F.at(0, 0).heading }; }
    if (!fr) return null;
    var f = TG.DIR_VEC[fr.d], r = [-f[1], f[0]], lat = city.sideOff(fr.axis, fr.idx) - 0.4;
    return { h: TG.DIR_HEADING[fr.d], fr: fr, at: function (a, l) { var x = car.pos.x + f[0] * a, z = car.pos.z + f[1] * a; if (fr.axis === 'v') x = fr.center + r[0] * (lat + l); else z = fr.center + r[1] * (lat + l); return { x: x, z: z, y: 0 }; } };
  }
  // 기둥·지하철 입구·정류장·지나가는 사람과 겹치지 않는 자리를 차 옆에서 가까운 순서로 고른다
  function clearSpot(Q) {
    var B = [0, 2, -2, 4, -4, 6, -6, 9, -9, 12, -12, 16, -16], best = 0, bs = 1e9;
    B.some(function (s) {
      var A = Q.at(s - 1.2, 0), D = Q.at(s + 5, 1.2), dx = D.x - A.x, dz = D.z - A.z, L2 = dx * dx + dz * dz, bad = 0;
      function near(x, z, r) { var u = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / L2)), ax = A.x + dx * u - x, az = A.z + dz * u - z; return ax * ax + az * az < r * r; }
      (TG.FAC || []).forEach(function (f) { if (near(f.x, f.z, 1.25 + Math.min(f.r, 1.6))) bad += 3; });
      if (game.peds) game.peds.peds.forEach(function (p) { if (near(p.pos.x, p.pos.z, 1.6)) bad += 1; });
      if (Q.fr) { var ax2 = Q.fr.axis === 'v' ? 'h' : 'v', cs = ax2 === 'h' ? city.zs : city.xs, p0 = Q.at(s + 0.6, 0), v0 = ax2 === 'h' ? p0.z : p0.x; cs.forEach(function (c, j) { if (Math.abs(v0 - c) < city.halfOf(ax2, j) + 3) bad += 100; }); }   // 건너는 길·횡단보도에는 서지 않는다
      if (bad < bs) { bs = bad; best = s; } return !bad;
    });
    return { h: Q.h, at: function (a, l) { return Q.at(a + best, l); } };
  }
  function talk(car, k) {
    if (!TG.Character || !TG.Character.actor) return; var Q = TALK && TALK.car === car ? TALK.Q : talkSpot(car); if (!Q) return;
    if (!TALK || TALK.car !== car) {
      Q = clearSpot(Q);
      endTalk(); TALK = { car: car, list: [], Q: Q };
      // 경찰관은 차가 오는 쪽(뒤)을 보고, 운전자 둘은 경찰관을 본다
      [['officer', 1.55, -0.55, Q.h + Math.PI], ['civilian', -0.15, 0.5, Q.h, { shirt: 0x39506b, pants: 0x23262c }], ['civilian', 0.0, -0.5, Q.h, { shirt: 0xc9a26b, pants: 0x3a4a63, female: true }]].forEach(function (o) { var p = Q.at(o[1], o[2]), a = TG.Character.actor(scene, game.traffic.terrain, o[0], p.x, p.z, o[3], o[4]); a.face(o[3]); TALK.list.push(a); });
    }
    TALK.k = k; TALK.t = 0; if (TALK.k) VIEW = { talk: true, car: car, Q: Q, t: 0 };
  }
  function endTalk() { if (TALK) TALK.list.forEach(function (a) { a.dispose(); }); TALK = null; }
  function talkTick(dt) {
    if (!TALK) return; TALK.t += dt; var O = TALK.list[0], on = TALK.t < 2.2, who = TALK.list[TALK.t < 1.1 ? 1 : 2];
    O.gesture = on ? 'operate' : null; O.face(Math.atan2(who.pos.x - O.pos.x, who.pos.z - O.pos.z)); if (!on) O.face(TALK.Q.h + Math.PI);
    TALK.list.forEach(function (a, n) { a.update(dt, n ? on && a === who : false); });
    if (TALK.t > 40 || game.traffic.cars.indexOf(TALK.car) < 0) endTalk();
  }
  self.orderAct = function (car) {
    var k = self.orderOf(car), i = car.incident;
    if (k === 'bb' || k === 'photo' || k === 'move') openView(car);
    if (CHK.indexOf(k) >= 0) return self.checkAct(car);
    if (k === 'bb') { i.asked = true; return { step: k, bb: !!i.bb }; }
    if (k === 'photo') { i.photo = true; markWheels(car); return { step: k }; }
    if (k === 'move') { i.tried = true; if (i.canMove) startMove(car); return { step: k, canMove: !!i.canMove, why: i.cant || 0 }; }
    return { step: k };
  };
  // 바퀴 자리 표시(노란 스프레이) — 차를 옮기기 전에 위치를 남긴다
  function markWheels(car) {
    if (!S || S.car !== car) begin(car);
    var gb = new TG.GeoBuilder(), y = (car.y || 0) + 0.12;
    [car].concat(partOf(car)).forEach(function (c) {
      var f = [Math.sin(c.heading), Math.cos(c.heading)], r = [-f[1], f[0]], a = c.len / 2 + 0.12, b = c.wid / 2 + 0.12;
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (w) {
        var px = c.pos.x + f[0] * a * w[0] + r[0] * b * w[1], pz = c.pos.z + f[1] * a * w[0] + r[1] * b * w[1];
        gb.box(px - r[0] * 0.28 * w[1], y, pz - r[1] * 0.28 * w[1], 0.7, 0.02, 0.12, 0xffe11f, { rotY: c.heading });
        gb.box(px - f[0] * 0.28 * w[0], y, pz - f[1] * 0.28 * w[0], 0.12, 0.02, 0.7, 0xffe11f, { rotY: c.heading });
      });
    });
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    if (S && S.car === car) { if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); } S.group.add(m); }
    else { scene.add(m); LOOSE.push(m); }
  }
  var LOOSE = [];   // 격자 밖(고속도로) 현장의 표시
  // 가차로(길 오른쪽 가장자리)까지 옆으로 갈 거리
  function edgeShift(car) {
    var fr = city.frameAt(car.pos.x, car.pos.z, car.heading);
    if (!fr || !fr.shoulder) return 3.4;
    var side = fr.kind === 'grid' ? fr.shoulder : fr.shoulder - 0.3;
    return TG.clamp(side - Math.abs(fr.lateral), 0, 8);
  }
  function startMove(car) {
    var h = TG.headingToDir ? car.heading : 0, fr = frameOf(car); if (fr) h = TG.DIR_HEADING[fr.d];
    var f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], list = [car].concat(partOf(car)), lead = null;
    MV = { car: car, t: 0, h: h, cars: [] };
    list.forEach(function (c, k) {
      var along = (c.pos.x - car.pos.x) * f[0] + (c.pos.z - car.pos.z) * f[1], go = k === 0 ? 11 : lead - (car.len + c.len) / 2 - 1.6 - along;
      if (k === 0) lead = 11;
      MV.cars.push({ c: c, x: c.pos.x, z: c.pos.z, h0: TG.wrapAngle(c.heading - h), L: Math.max(5, go), lat: edgeShift(c), s: 0, v: 0, wait: 0.4 + k * 1.5 });
    });
    MV.f = f; MV.r = r;
  }
  function moveTick(dt) {
    if (!MV) return;
    MV.t += dt; var busy = false;
    MV.cars.forEach(function (q) {
      if (q.wait > 0) { q.wait -= dt; busy = true; return; }
      if (q.s >= q.L - 0.02 || game.traffic.cars.indexOf(q.c) < 0) return;
      busy = true;
      var left = q.L - q.s; q.v = Math.min(q.v + 1.1 * dt, 2.8, Math.sqrt(2 * 1.2 * left) + 0.08); q.s = Math.min(q.L, q.s + q.v * dt);
      var u = q.s / q.L, e = u * u * (3 - 2 * u), de = 6 * u * (1 - u) / q.L, lt = q.lat * e;
      q.c.pos.x = q.x + MV.f[0] * q.s + MV.r[0] * lt; q.c.pos.z = q.z + MV.f[1] * q.s + MV.r[1] * lt;
      var k0 = Math.max(0, 1 - q.s / 3);   // 부딪힌 채 틀어진 방향은 처음 3m 에서 풀린다
      q.c.heading = TG.wrapAngle(MV.h - Math.atan(q.lat * de) * (1 - k0) + q.h0 * k0);
      if (q.c.mesh) game.traffic.settle(q.c, q.c.y);
    });
    if (busy && MV.t < 25) return;
    var car = MV.car, last = MV.cars[MV.cars.length - 1].c, tri = car.incident && car.incident.props && car.incident.props[0];
    if (tri) { tri.position.x = last.pos.x - MV.f[0] * (last.len / 2 + 9); tri.position.z = last.pos.z - MV.f[1] * (last.len / 2 + 9); }   // 삼각대도 가차로로
    if (car.incident) car.incident.moved = true;
    MV = null;
    if (self.onMoved) self.onMoved(car);
  }

  // 📷 현장 화면 — 순찰차는 30~50m 뒤에 서 있어 블랙박스·사진·이동이 점처럼 작게 보였다. 순서를 밟는 동안만 사고 차 뒤 위에서 본다.
  //  순찰차가 움직이면 바로 원래 시점으로. (카메라 자리·시간은 게임 설계값)
  var VIEW = null;
  function openView(car) { var h = car.heading, fr = frameOf(car); if (fr) h = TG.DIR_HEADING[fr.d]; if (!VIEW || VIEW.car !== car) VIEW = { car: car, x: car.pos.x, z: car.pos.z, y: car.y || 0, h: h, k: 0 }; VIEW.hold = 6; }
  self.viewing = function () { return !!VIEW; };
  function viewTick(dt) {
    if (!VIEW) return;
    if (VIEW.talk) { VIEW.t += dt; var pt = game.player; if (VIEW.t > 5.5 || !pt || pt.speedKmh() > 3 || !TALK) VIEW = null; return; }
    if (VIEW.line) {   // 🛣 라바콘 줄을 맨 뒤에서부터 훑어 보여 준다
      VIEW.t += dt; var pq = game.player;
      if (VIEW.t > 6.2 || !pq || pq.speedKmh() > 3 || !S || !S.hw || S.car !== VIEW.car) VIEW = null;
      return;
    }
    var pl = game.player, od = VIEW.car.incident ? self.orderOf(VIEW.car) : 'x';
    if (od === 'moving') VIEW.hold = 2.6; else VIEW.hold -= dt;
    VIEW.k = Math.min(1, VIEW.k + dt / 0.7);
    if (VIEW.hold <= 0 || !pl || pl.speedKmh() > 3 || od === 'block' && VIEW.hold < 3 || game.traffic.cars.indexOf(VIEW.car) < 0) VIEW = null;
  }
  self.apply = function (camera) {
    if (!VIEW || (game.show && game.state === 'show')) return false;
    if (VIEW.talk) {   // 경찰관 어깨 너머로 두 운전자를
      var tq = VIEW.Q, tl = window.innerHeight > window.innerWidth, tc = tq.at(tl ? 7.0 : 4.2, 1.55), tt = tq.at(tl ? 0.3 : -0.9, tl ? -0.2 : -0.15); camera.position.set(tc.x, (tc.y || 0) + 2.15, tc.z); if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); } camera.lookAt(tt.x, (tt.y || 0) + 1.05, tt.z); return true;
    }
    if (VIEW.line) {
      var LV = VIEW, u = Math.min(1, LV.t / 5.4), eu = u * u * (3 - 2 * u), bk = LV.far + 42 - eu * (LV.far * 0.62), pa = LV.F.at(bk, LV.F.offs[LV.F.lanes - 1] + 1.5), pl2 = LV.F.at(bk - 62, LV.F.offs[LV.F.lanes - 2]);
      camera.position.set(pa.x, pa.y + (window.innerHeight > window.innerWidth ? 9 : 6.4), pa.z); if (camera.fov !== 52) { camera.fov = 52; camera.updateProjectionMatrix(); }
      camera.lookAt(pl2.x, pl2.y + 0.4, pl2.z); return true;
    }
    var V = VIEW, f = [Math.sin(V.h), Math.cos(V.h)], r = [-f[1], f[0]], e = V.k * V.k * (3 - 2 * V.k), tall = window.innerHeight > window.innerWidth, b = (tall ? 19 : 15) + 5 * (1 - e), up = (tall ? 9 : 6.2) + 1.5 * (1 - e);
    camera.position.set(V.x - f[0] * b - r[0] * 4.5, V.y + up, V.z - f[1] * b - r[1] * 4.5);
    if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
    camera.lookAt(V.x + f[0] * 4 + r[0] * 1.2, V.y + (tall ? -1.5 : 0.4), V.z + f[1] * 4 + r[1] * 1.2);
    return true;
  };

  // 차로 하나를 막는다. 라바콘은 **현장 뒤 100m 까지**, 3중(50·100·150m 감각)으로 놓는다.
  self.closeLane = function (car) {
    if (!car || !car.incident) return { ok: false, why: 'no-car' };
    if (!S || S.car !== car) { if (!begin(car)) return { ok: false, why: 'off-grid' }; }
    if (S.closed >= Math.max(1, S.lanes - 1)) return { ok: false, why: 'max' };
    if (S.hw) return closeHw(car);   // 🛣 고속도로는 속도에 맞춘 사선으로(v0.10.199)
    // 막는 차로는 **바깥(오른쪽)부터** 안쪽으로. 현장 차량이 선 차로가 첫 번째다.
    // 개수는 와 있는 순찰차의 보유량과 차 속도에 비례한다(js/cone-rule.js). 적어도 첫 차로 6개 · 차로를 더 막을 때마다 4개(T-Book).
    // 라바콘은 **도로 좌표**로 놓는다(현장 차량이 어느 차로에 섰든 차로 중앙에 정확히 선다).
    var lane = Math.max(0, S.lanes - 1 - S.closed), lr = layCity(S.closed + 1), made = lr.cones;
    S.closed++;
    // 차량 AI 에게 「이 차로는 막혔다」고 알린다 — 130m 앞에서 안쪽 차로로 옮기고 서행한다
    var zone = { x: car.pos.x, z: car.pos.z, d: S.d, axis: S.axis, idx: S.idx, lane: lane, back: 110 };
    S.zones.push(zone);
    if (game.traffic.control) { game.traffic.control.zones = (game.traffic.control.zones || []); game.traffic.control.zones.push(zone); }
    return { ok: true, closed: S.closed, need: S.need, cones: made, lane: lane, total: S.cones.length, cars: carsHere(), kmh: limitHere() };
  };

  // 불꽃신호기 점화 — 라바콘 후방(차단 구간 끝)에 둘.
  self.lightFlares = function (car) {
    if (!S || S.car !== car) return { ok: false, why: 'no-scene' };
    if (!S.closed) return { ok: false, why: 'no-cone' };
    if (S.flares.length) return { ok: false, why: 'done' };
    if (S.hw) {   // 🛣 고속도로: 맨 뒤 사선을 따라 셋 + 그 뒤 갓길에 하나 — 멀리서부터 보이게
      if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); }
      var qf = conePlan(S.hw.limit), s0 = qf.straight + qf.taper * S.closed, e0 = S.hw.edge - 0.5, e1 = S.hw.offs[S.lanes - 1] - 1.5;
      [[s0 + 25, e0], [s0 - 8, e0 - 0.4], [s0 - qf.taper * 0.4, e0 + (e1 - e0) * 0.4 + 0.9], [s0 - qf.taper * 0.75, e0 + (e1 - e0) * 0.75 + 0.9]].forEach(function (o) { var p = S.hw.at(o[0], o[1]), fm = flareMesh(p.x, p.z); fm.position.y = p.y; S.group.add(fm); S.flares.push(fm); });
      return { ok: true, n: S.flares.length };
    }
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], off = city.laneOff(S.axis, S.idx, S.lanes - 1);
    if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); }
    for (var k = 0; k < 2; k++) {
      var back = 105 + k * 20, fx2, fz2;
      if (S.axis === 'v') { fx2 = S.center + r[0] * (off - k * 1.6); fz2 = car.pos.z - f[1] * back; }
      else { fz2 = S.center + r[1] * (off - k * 1.6); fx2 = car.pos.x - f[0] * back; }
      var fm = flareMesh(fx2, fz2); S.group.add(fm); S.flares.push(fm);
    }
    return { ok: true, n: S.flares.length };
  };

  // 순찰차 방패 — 현장 후방 30~50m · 진행축과 10~25° · 경광등. T-Book 문구는 laws 의 shield.how.
  self.shieldOf = function (car) {
    var pl = game.player; if (!pl || !car) return null;
    var HF = frameOf(car) ? null : hwOf(car), far = HF ? conePlan(HF.limit).shield + 30 : 62, f = HF ? [Math.sin(HF.at(0, 0).heading), Math.cos(HF.at(0, 0).heading)] : TG.DIR_VEC[TG.headingToDir(car.heading)];   // 고속도로는 굽은 본선의 방향 · 방패는 100m 뒤까지
    var dx = car.pos.x - pl.pos.x, dz = car.pos.z - pl.pos.z;
    var along = dx * f[0] + dz * f[1], lat = dx * -f[1] + dz * f[0];
    var pf = pl.forward(), ang = Math.abs(TG.wrapAngle(Math.atan2(pf[0], pf[1]) - Math.atan2(f[0], f[1]))) * 180 / Math.PI;
    return { along: along, lat: lat, angle: ang,
             hw: !!HF, back: along > 22 && along < far, slant: ang >= 7 && ang <= 32, stopped: pl.speedKmh() < 2, siren: !!pl.siren,
             ok: along > 22 && along < far && Math.abs(lat) < (HF ? 14 : 9) && ang >= 7 && ang <= 32 && pl.speedKmh() < 2 && !!pl.siren };
  };

  // 고속도로는 거리와 개수가 속도에 따라 다르다 — 안내도 그 자리 값으로
  function hintOf(car, k) { var F = frameOf(car) ? null : hwOf(car), L = laws(), H = L && L.cones && L.cones.highway; return F && H && H.hint ? H.hint : msg(k); }
  // 지금 무엇을 해야 하는가 — HUD 단추 이름과 다음 할 일
  self.next = function (car) {
    var st = (S && S.car === car) ? S : null, lanes = st ? st.lanes : null, od = self.orderOf(car);
    if (od === 'bb') return { step: 'bb', ico: '📹', short: '블박 확인', label: '📹 블랙박스', need: 0, closed: 0, hint: omsg('bb') };
    if (od === 'photo') return { step: 'photo', ico: '📸', short: '사진', label: '📸 사진', need: 0, closed: 0, hint: omsg('photo') };
    if (od === 'move') return { step: 'move', ico: '↗', short: '가차로', label: '↗ 가차로로', need: 0, closed: 0, hint: omsg('move') };
    if (od === 'moving') return { step: 'moving', ico: '↗', short: '옮기는 중', label: '↗ 옮기는 중', need: 0, closed: 0, hint: omsg('moving') };
    if (CHK.indexOf(od) >= 0) return chkStep(od);
    if (od === 'moved') return { step: 'done', ico: '✅', short: '완료', label: '✅ 완료', need: 0, closed: 0, hint: omsg('moved') };
    if (!st) { var la = lanesAt(car); return { step: 'cone', label: '🚧 라바콘', need: la ? la.need : needOf(2), closed: 0, hint: hintOf(car, 'cone') }; }
    if (st.closed < st.need) return { step: 'cone', label: '🚧 라바콘', need: st.need, closed: st.closed, hint: st.closed ? msg('coneMore') : hintOf(car, 'cone') };
    if (st.queue && st.queue.length) return { step: 'laying', ico: '🚧', short: '놓는 중', label: '🚧 놓는 중', need: st.need, closed: st.closed, hint: hintOf(car, 'cone') };
    if (dark() && !st.flares.length) return { step: 'flare', label: '🔥 불꽃', need: st.need, closed: st.closed, hint: msg('flare') };
    if (car.incident && car.incident.kind === 'crash' && (car.incident.chk || 0) < 3) return chkStep(CHK[car.incident.chk || 0]);   // 막은 뒤, 가드레일 밖·보도에서
    return { step: 'done', label: '🚧 완료', need: st.need, closed: st.closed, hint: msg('keep') };
  };

  // 안전조치가 갖춰졌는가(사고 현장 완료 조건). 고장차(broken)는 종전대로 라바콘을 요구하지 않는다.
  self.ready = function (car) {
    if (!car || !car.incident) return false;
    if (car.incident.kind !== 'crash') return true;
    var od = self.orderOf(car); if (od !== 'block') return od === 'moved';   // 옮겼으면 끝 — 라바콘은 못 옮길 때만
    if (!lanesAt(car)) return (car.incident.chk || 0) >= 3;   // 차로가 하나뿐인 연결로·교외길은 막지 않는다 — 순찰차 방패와 무전으로 지킨다
    var st = (S && S.car === car) ? S : null;
    if (!st || st.closed < st.need) return false;
    if (st.queue && st.queue.length) return false;   // 라바콘이 다 놓일 때까지(고속도로)
    if (dark() && !st.flares.length) return false;
    return (car.incident.chk || 0) >= 3;
  };

  // 후미 안전조치 순찰차 — 무전(📡)으로 부른다. 현장 뒤 45m, 막은 차로(없으면 맨 바깥 차로)에 선다.
  self.callBackup = function (car) {
    if (!car) return { ok: false };
    if (!S || S.car !== car) { if (!begin(car)) return { ok: false, why: 'off-grid' }; }
    if (S.backup) return { ok: false, why: 'already' };
    if (S.hw) {   // 🛣 2호차는 1호차 뒤(전용도로 방패 100m 안팎) 막은 안쪽 차로에 비스듬히. 3호차는 라바콘이 다 놓이면 맨 뒤를 맡는다
      var qb = conePlan(S.hw.limit), pl = game.player, bk = qb.shield, pb;
      pb = S.hw.at(bk, S.hw.offs[S.lanes - 1]); if (pl && Math.hypot(pb.x - pl.pos.x, pb.z - pl.pos.z) < 16) { bk += 25; pb = S.hw.at(bk, S.hw.offs[S.lanes - 1]); }
      var ch = game.traffic.spawnBackup ? game.traffic.spawnBackup({ x: pb.x, z: pb.z, y: pb.y, heading: pb.heading - 0.24 }) : null;
      if (!ch) return { ok: false, why: 'no-car' };
      S.backup = ch; topUp('2호차'); if (S.closed >= S.need) S.third = 2.5; return { ok: true, back: bk };
    }
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], lane = S.closed ? Math.max(0, S.lanes - S.closed) : S.lanes - 1;
    var off = city.laneOff(S.axis, S.idx, Math.min(lane, S.lanes - 1)), bx, bz, back = 45;
    if (S.axis === 'v') { bx = S.center + r[0] * off; bz = car.pos.z - f[1] * back; }
    else { bz = S.center + r[1] * off; bx = car.pos.x - f[0] * back; }
    var c = game.traffic.spawnBackup ? game.traffic.spawnBackup({ x: bx, z: bz, heading: TG.DIR_HEADING[S.d] }) : null;
    if (!c) return { ok: false, why: 'no-car' };
    S.backup = c; topUp('2호차'); return { ok: true, back: back };
  };
  self.hasBackup = function (car) { return !!(S && S.car === car && S.backup); };
  // 무전을 받은 순간 도착 시계를 건다(현장이 아직 안 열렸으면 열고 건다)
  self.callAfterRadio = function (car) {
    if (!car) return false;
    if (!S || S.car !== car) { if (!begin(car)) return false; }
    if (S.responders || S.respT > 0) return false;
    S.respT = 8 + Math.random() * 6;
    return true;
  };
  // 🚑🚒🛻 무전으로 부른 차들이 실제로 온다(v0.10.21) — 고장차면 견인차, 사고면 구급차(+ 소방차).
  //  **판정·점수는 이 차들과 무관하다** — 현장 안전조치는 여전히 경찰이 하는 일이다. 현장을 실제 그림으로 채우는 층이다.
  self.callResponders = function (car) {
    if (!car || !S || S.car !== car || S.responders) return { ok: false };
    if (!game.traffic.spawnResponder) return { ok: false };
    var crash = car.incident && car.incident.kind === 'crash';
    var kinds = crash ? ['amb', 'tow'] : ['tow'];
    if (crash && Math.random() < 0.45) kinds.push('fire');
    if (S.hw) {
      var mh = [];
      kinds.forEach(function (k, i) { var ph = S.hw.at(-(crash ? 19 : 16) - i * 10, S.hw.edge - 1.35), ch = game.traffic.spawnResponder(k, { x: ph.x, z: ph.z, y: ph.y, heading: ph.heading }); if (ch) mh.push(ch); });
      if (!mh.length) return { ok: false };
      S.responders = mh; return { ok: true, kinds: kinds };
    }
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], made = [];
    for (var i = 0; i < kinds.length; i++) {
      // 현장 **앞쪽** 갓길에 차례로 세운다(뒤는 순찰차 방패 자리다 — 겹치면 둘 다 못 본다)
      var off = city.shoulderOff(S.axis, S.idx) - 0.6, ahead = (crash ? 19 : 16) + i * 9, cx, cz;   // 사고 차가 가차로로 11m 앞까지 빠진다(v0.10.198)
      if (S.axis === 'v') { cx = S.center + r[0] * off; cz = car.pos.z + f[1] * ahead; }
      else { cz = S.center + r[1] * off; cx = car.pos.x + f[0] * ahead; }
      var c = game.traffic.spawnResponder(kinds[i], { x: cx, z: cz, heading: TG.DIR_HEADING[S.d] });
      if (c) made.push(c);
    }
    if (!made.length) return { ok: false };
    S.responders = made;
    return { ok: true, kinds: kinds };
  };
  // ---------- 견인고리·견인줄 ----------
  // T-Book 「서초경찰서는 모든 순찰차에 견인고리·견인줄을 상시 적재한다 … 사고·고장 차량을 차로에 계속 두는 것 자체가
  // 2차사고를 부른다. 견인차 도착을 기다리며 본선에 세워 두는 것보다, 가능한 경우 순찰차로 즉시 안전한 곳까지 끌어내는 것이 원칙」.
  // 「바퀴가 굴러가지 않는 상태라도 몇십 미터는 이동시킬 수 있다. 본선에서 갓길·안전지대까지의 그 몇십 미터가 사람을 살린다.」
  // **에어(압축공기) 확인은 소유자 현장 지시**다 — 티북에 없다(laws 의 tow.airSource 에 그렇게 적어 두었다).
  var TOW = null;   // { car, rope, asked, connected, len }
  function bigOf(car) { return car && (car.isBus || car.isTruck || car.type === 'bus' || car.type === 'truck'); }
  function towLimit() { var L = laws(); return (L && L.tow && L.tow.speedKmh) || null; }
  self.towLimit = towLimit;
  self.towState = function () { return TOW; };
  self.bigOf = bigOf;
  // 순찰차가 고장차 **앞**에 같은 방향으로 서 있는가(끌려면 앞에서 당긴다)
  self.hitchOf = function (car) {
    var pl = game.player; if (!pl || !car) return null;
    var pf = pl.forward(), dx = car.pos.x - pl.pos.x, dz = car.pos.z - pl.pos.z;
    var behind = -(dx * pf[0] + dz * pf[1]);   // 순찰차 뒤쪽에 있으면 +
    var lat = dx * -pf[1] + dz * pf[0];
    var cf = [Math.sin(car.heading), Math.cos(car.heading)], sameWay = cf[0] * pf[0] + cf[1] * pf[1];
    return { behind: behind, lat: lat, sameWay: sameWay,
             ok: behind > 2.5 && behind < 9 && Math.abs(lat) < 3.2 && sameWay > 0.72 && pl.speedKmh() < 4 };
  };
  // 🪝 단추: ① 대형차면 에어를 먼저 묻는다 ② 연결 ③ 끌어서 갓길·안전지대까지
  // 견인고리 하나 — **나사(수나사) + 고리**. 소유자가 보내 준 실물 사진 그대로다.
  // 「어떤 차량이라도 트렁크에 있다」 · 「범퍼 홀(마개를 연 자리)에 끼워서 쓴다」.
  function hookMesh(x, z, hd) {
    var gb = new TG.GeoBuilder();
    gb.cylinder(0, 0, 0.10, 0.022, 0.022, 0.20, 6, 0x23262b, true);        // 나사부(범퍼 안으로 들어간다)
    gb.cylinder(0, 0, -0.02, 0.026, 0.026, 0.10, 6, 0x2a2e33, true);        // 목
    var R = 0.09;
    for (var a = 0; a < 12; a++) {                                          // 고리(작은 상자 12개로 만든 둥근 링)
      var th = a / 12 * Math.PI * 2;
      gb.box(Math.cos(th) * R, R + Math.sin(th) * R, -0.08, 0.030, 0.030, 0.030, 0x2a2e33, {});
    }
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.set(x, 0.42 + padY(x, z), z); m.rotation.y = hd;
    return m;
  }
  // 고장차 **앞 범퍼 홀** 자리(견인고리가 끼워지는 곳)
  function hookSpot(car) {
    var f = [Math.sin(car.heading), Math.cos(car.heading)], r = [-f[1], f[0]];
    return { x: car.pos.x + f[0] * (car.len / 2 + 0.06) + r[0] * (car.wid * 0.28),
             z: car.pos.z + f[1] * (car.len / 2 + 0.06) + r[1] * (car.wid * 0.28), h: car.heading };
  }
  // 🪝 단추는 **세 걸음**을 차례로 밟는다(소유자 실물 사진대로):
  //   ① 대형차면 **에어(압축공기) 확인** → ② **트렁크에서 견인고리를 꺼내 범퍼 홀에 돌려 끼운다**
  //   → ③ 순찰차를 **앞에** 대고 **견인줄 연결** → 시속 25km 이내(laws 의 tow.speedKmh · 시행규칙 §20 2호)로 갓길·안전지대까지.
  self.towAct = function (car) {
    var L = laws(), pl = game.player;
    if (!car) return { ok: false, why: 'no-car' };
    if (TOW && TOW.car === car && TOW.connected) return { ok: false, why: 'already' };
    if (!TOW || TOW.car !== car) TOW = { car: car, asked: false, hooked: false, connected: false, rope: null, hook: null, len: 4.2 };
    var big = bigOf(car);
    // ① 에어 확인(대형차)
    if (big && !TOW.asked) {
      TOW.asked = true;
      if (car.airLost === undefined) car.airLost = Math.random() < 0.35;
      return { ok: false, why: 'ask', air: !car.airLost, msg: (L && L.tow && L.tow.air) || '' };
    }
    if (big && car.airLost) return { ok: false, why: 'air', msg: (L && L.tow && L.tow.air) || '' };
    // ② 견인고리 끼우기 — 차 옆 6m 안에서(트렁크를 열고 범퍼로 가는 거리)
    if (!TOW.hooked) {
      var near = pl ? Math.hypot(car.pos.x - pl.pos.x, car.pos.z - pl.pos.z) : 99;
      if (near > 12) return { ok: false, why: 'far' };
      var hs = hookSpot(car);
      TOW.hook = hookMesh(hs.x, hs.z, hs.h); scene.add(TOW.hook);
      TOW.hooked = true;
      return { ok: false, why: 'hooked', msg: (L && L.tow && L.tow.hook) || '' };
    }
    // ③ 견인줄 연결 — 순찰차가 고장차 **앞**에 같은 방향으로 서 있어야 한다
    var h = self.hitchOf(car);
    if (!h || !h.ok) return { ok: false, why: 'place', h: h };
    TOW.connected = true; TOW.len = Math.max(3.4, h.behind);
    var gb = new TG.GeoBuilder(); gb.box(0, 0, 0, 0.075, 0.075, 1, 0x1f2328, {});   // 견인줄(로프) — 게임에서 보이라고 실물보다 조금 굵다
    TOW.rope = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    scene.add(TOW.rope);
    car.towing = true;
    return { ok: true, len: Math.round(TOW.len * 10) / 10 };
  };
  self.towUpdate = function (dt) {
    if (!TOW || !TOW.connected) return null;
    var car = TOW.car, pl = game.player;
    if (!car || !pl || game.traffic.cars.indexOf(car) < 0) { self.towCut(); return null; }
    var pf = pl.forward();
    var hx = pl.pos.x - pf[0] * (pl.len / 2 + 0.2), hz = pl.pos.z - pf[1] * (pl.len / 2 + 0.2);   // 순찰차 뒤 고리
    var dx = car.pos.x - hx, dz = car.pos.z - hz, d = Math.hypot(dx, dz);
    // **줄은 늘어나지 않는다** — 줄 길이를 넘으면 그만큼 끌려온다. 속도는 순찰차보다 빠를 수 없다.
    if (d > TOW.len) {
      var pull = Math.min(d - TOW.len, Math.max(0.02, pl.speedKmh() / 3.6 * dt * 1.6));
      car.pos.x -= dx / d * pull; car.pos.z -= dz / d * pull;
      var want = Math.atan2(-dx / d, -dz / d);
      car.heading += TG.wrapAngle(want - car.heading) * Math.min(1, dt * 2.4);
      if (car.mesh) { car.mesh.position.set(car.pos.x, (car.y || 0) + (car.lift || 0), car.pos.z); car.mesh.rotation.y = car.heading; }
    }
    // 줄 그리기
    // 줄은 **견인고리(범퍼 홀)** 에서 나온다 — 차 중심이 아니다
    var hk = hookSpot(car);
    if (TOW.hook) { TOW.hook.position.set(hk.x, 0.42 + (car.lift || 0), hk.z); TOW.hook.rotation.y = car.heading; }
    var mx = (hx + hk.x) / 2, mz = (hz + hk.z) / 2, len = Math.max(0.2, Math.hypot(hk.x - hx, hk.z - hz));
    TOW.rope.position.set(mx, 0.40 + (car.lift || 0), mz); TOW.rope.scale.set(1, 1, len); TOW.rope.rotation.y = Math.atan2(hk.x - hx, hk.z - hz);
    // 끌고 갈 수 있는 속도(넘기면 줄이 끊긴다) — laws 의 tow.speedKmh(시행규칙 §20 2호 매시 25km 이내). 자료를 못 읽었으면 종전 게임 설계값 20. 여유 2km/h 는 게임 설계값.
    if (pl.speedKmh() > (towLimit() || 20) + 2) { self.towCut(); return { cut: true }; }
    // 갓길·안전지대에 닿았는가
    var fr = city.frameAt(car.pos.x, car.pos.z, car.heading);
    var safeNow = !fr || fr.kind !== 'grid' ? true : Math.abs(fr.lateral) >= city.shoulderMin(fr.axis, fr.idx) - 0.4;
    return { towing: true, safe: safeNow, d: d };
  };
  self.towCut = function () {
    if (!TOW) return;
    if (TOW.rope) { scene.remove(TOW.rope); TOW.rope = null; }
    if (TOW.hook) { scene.remove(TOW.hook); TOW.hook = null; }
    if (TOW.car) TOW.car.towing = false;
    TOW.connected = false;
  };
  self.towDone = function () { if (TOW && TOW.car) TOW.car.towing = false; self.towCut(); TOW = null; };
  self.update = function (dt) {
    moveTick(dt); viewTick(dt); talkTick(dt);
    if (!S) return;
    queueTick(dt);
    if (S.say && (S.say.t -= dt) <= 0) { game.hud.notice(S.say.s, 'info', 3600); S.say = null; }
    if (S.third > 0 && !S.queue.length) {   // 3호차 — 라바콘이 다 놓인 뒤 막은 바깥 차로 맨 뒤쪽에
      S.third -= dt;
      if (S.third <= 0) {
        var q3 = conePlan(S.hw.limit), p3 = S.hw.at(q3.straight + q3.taper * (S.closed - 1) + 8, S.hw.offs[S.lanes - 1] + 0.6), c3 = game.traffic.spawnBackup && game.traffic.spawnBackup({ x: p3.x, z: p3.z, y: p3.y, heading: p3.heading - 0.12 });
        if (c3) { S.backup3 = c3; if (game.hud) game.hud.notice('🚓 3호차 도착 — 라바콘 줄 뒤쪽을 맡습니다', 'info', 2400); topUp('3호차'); }
      }
    }
    // 🚑 부른 차가 도착한다 — 무전 뒤 8~14초(게임 설계값). 즉시 나타나면 무전이 뜻을 잃는다.
    if (S.respT > 0) {
      S.respT -= dt;
      if (S.respT <= 0) {
        var rr = self.callResponders(S.car);
        if (rr && rr.ok && game.hud) {
          var nm = { amb: '구급차', fire: '소방차', tow: '견인차' };
          game.hud.notice('🚑 ' + rr.kinds.map(function (k) { return nm[k]; }).join(' · ') + ' 도착 — 현장 앞 갓길', 'good', 2400);
        }
      }
    }
    for (var i = 0; i < S.flares.length; i++) {
      var g = S.flares[i].userData.glow;
      if (g) { var p = 1 + 0.22 * Math.sin(game.time ? game.time * 9 + i : Date.now() / 90 + i); g.scale.set(2.6 * p, 2.6 * p, 1); }
    }
  };

  self.clear = function () {
    self.towDone(); MV = null; VIEW = null; endTalk(); LOOSE.forEach(function (m) { scene.remove(m); }); LOOSE = [];
    if (S && S.group) { scene.remove(S.group); }
    if (game.traffic && game.traffic.control) game.traffic.control.zones = [];
    S = null;
  };
};
