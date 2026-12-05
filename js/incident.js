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

  // 현장 차량이 선 도로를 읽는다. 격자 도로에서만 쓴다(연결로 현장은 다음 판).
  function frameOf(car) {
    var fr = city.frameAt(car.pos.x, car.pos.z, car.heading);
    if (!fr || fr.kind !== 'grid') return null;
    var d = TG.headingToDir(car.heading);
    return { axis: fr.axis, idx: fr.idx, d: d, lanes: city.lanesOf(fr.axis, fr.idx), center: fr.center };
  }

  function begin(car) {
    var fr = frameOf(car); if (!fr) return null;
    S = { car: car, axis: fr.axis, idx: fr.idx, d: fr.d, lanes: fr.lanes, center: fr.center,
          closed: 0, need: needOf(fr.lanes), cones: [], flares: [], group: null, zones: [], respT: 0, responders: null };
    return S;
  }
  self.state = function () { return S; };
  self.forCar = function (car) { return (S && S.car === car) ? S : null; };

  // 라바콘 하나 — 야광 띠(흰 테)를 두른 원뿔. T-Book 「야광 라바콘 50% 이상 비율 유지(야간 대비)」
  function coneMesh(x, z, glow) {
    var gb = new TG.GeoBuilder();
    gb.cylinder(0, 0, 0, 0.26, 0.06, 0.72, 8, 0xff7a00, true);
    gb.box(0, 0.02, 0, 0.5, 0.04, 0.5, 0x2a2e33, {});
    gb.cylinder(0, 0.34, 0, 0.16, 0.13, 0.1, 8, glow ? 0xfdfdf5 : 0xf2f2f2, false);
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: glow ? 0x554400 : 0x000000 }));
    m.position.set(x, 0, z);
    return m;
  }
  // 불꽃신호기 — 붉은 통 + 타오르는 빛. 점화 후 200m 가시거리(laws 문구)
  function flareMesh(x, z) {
    var gb = new TG.GeoBuilder();
    gb.cylinder(0, 0, 0, 0.05, 0.05, 0.42, 6, 0xb2231f, true);
    gb.cylinder(0, 0.42, 0, 0.09, 0.02, 0.16, 6, 0xffd23f, true);
    var m = new THREE.Mesh(gb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.position.set(x, 0, z);
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TG.tex.flare ? TG.tex.flare() : null, color: 0xffa33a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(2.6, 2.6, 1); s.position.set(0, 0.75, 0); m.add(s); m.userData.glow = s;
    return m;
  }

  // 차로 하나를 막는다. 라바콘은 **현장 뒤 100m 까지**, 3중(50·100·150m 감각)으로 놓는다.
  self.closeLane = function (car) {
    if (!car || !car.incident) return { ok: false, why: 'no-car' };
    if (!S || S.car !== car) { if (!begin(car)) return { ok: false, why: 'off-grid' }; }
    if (S.closed >= Math.max(1, S.lanes - 1)) return { ok: false, why: 'max' };
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]];
    // 막는 차로는 **바깥(오른쪽)부터** 안쪽으로. 현장 차량이 선 차로가 첫 번째다.
    var lane = Math.max(0, S.lanes - 1 - S.closed);
    var off = city.laneOff(S.axis, S.idx, lane);
    if (!S.group) { S.group = new THREE.Group(); scene.add(S.group); }
    // 개수: 첫 차로 6개(최소 6개) · 차로를 더 막을 때마다 4개 추가(다차로 차단 시 추가 4개 필요)
    // 라바콘은 **도로 좌표**로 놓는다(현장 차량이 어느 차로에 섰든 차로 중앙에 정확히 선다).
    // 뒤로 8m~100m(T-Book 「사고차량 후방 100m까지 차로 차단」), 3중(50·100·150m 감각)의 앞쪽 두 겹이 이 구간이다.
    var n = S.closed === 0 ? 6 : 4, made = 0;
    for (var k = 0; k < n; k++) {
      var back = 8 + (100 - 8) * (k / (n - 1 || 1));
      var bx, bz;
      if (S.axis === 'v') { bx = S.center + r[0] * off; bz = car.pos.z - f[1] * back; }
      else { bz = S.center + r[1] * off; bx = car.pos.x - f[0] * back; }
      var cm = coneMesh(bx, bz, k % 2 === 0);
      S.group.add(cm); S.cones.push(cm); made++;
    }
    S.closed++;
    // 차량 AI 에게 「이 차로는 막혔다」고 알린다 — 130m 앞에서 안쪽 차로로 옮기고 서행한다
    var zone = { x: car.pos.x, z: car.pos.z, d: S.d, axis: S.axis, idx: S.idx, lane: lane, back: 110 };
    S.zones.push(zone);
    if (game.traffic.control) { game.traffic.control.zones = (game.traffic.control.zones || []); game.traffic.control.zones.push(zone); }
    return { ok: true, closed: S.closed, need: S.need, cones: made, lane: lane, total: S.cones.length };
  };

  // 불꽃신호기 점화 — 라바콘 후방(차단 구간 끝)에 둘.
  self.lightFlares = function (car) {
    if (!S || S.car !== car) return { ok: false, why: 'no-scene' };
    if (!S.closed) return { ok: false, why: 'no-cone' };
    if (S.flares.length) return { ok: false, why: 'done' };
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
    var f = TG.DIR_VEC[TG.headingToDir(car.heading)];
    var dx = car.pos.x - pl.pos.x, dz = car.pos.z - pl.pos.z;
    var along = dx * f[0] + dz * f[1], lat = dx * -f[1] + dz * f[0];
    var pf = pl.forward(), ang = Math.abs(TG.wrapAngle(Math.atan2(pf[0], pf[1]) - Math.atan2(f[0], f[1]))) * 180 / Math.PI;
    return { along: along, lat: lat, angle: ang,
             back: along > 22 && along < 62, slant: ang >= 7 && ang <= 32, stopped: pl.speedKmh() < 2, siren: !!pl.siren,
             ok: along > 22 && along < 62 && Math.abs(lat) < 9 && ang >= 7 && ang <= 32 && pl.speedKmh() < 2 && !!pl.siren };
  };

  // 지금 무엇을 해야 하는가 — HUD 단추 이름과 다음 할 일
  self.next = function (car) {
    var st = (S && S.car === car) ? S : null, lanes = st ? st.lanes : null;
    if (!st) { var fr = frameOf(car); lanes = fr ? fr.lanes : 2; return { step: 'cone', label: '🚧 라바콘', need: needOf(lanes), closed: 0, hint: msg('cone') }; }
    if (st.closed < st.need) return { step: 'cone', label: '🚧 라바콘', need: st.need, closed: st.closed, hint: st.closed ? msg('coneMore') : msg('cone') };
    if (dark() && !st.flares.length) return { step: 'flare', label: '🔥 불꽃', need: st.need, closed: st.closed, hint: msg('flare') };
    return { step: 'done', label: '🚧 완료', need: st.need, closed: st.closed, hint: msg('keep') };
  };

  // 안전조치가 갖춰졌는가(사고 현장 완료 조건). 고장차(broken)는 종전대로 라바콘을 요구하지 않는다.
  self.ready = function (car) {
    if (!car || !car.incident) return false;
    if (car.incident.kind !== 'crash') return true;
    var st = (S && S.car === car) ? S : null;
    if (!st || st.closed < st.need) return false;
    if (dark() && !st.flares.length) return false;
    return true;
  };

  // 후미 안전조치 순찰차 — 무전(📡)으로 부른다. 현장 뒤 45m, 막은 차로(없으면 맨 바깥 차로)에 선다.
  self.callBackup = function (car) {
    if (!car) return { ok: false };
    if (!S || S.car !== car) { if (!begin(car)) return { ok: false, why: 'off-grid' }; }
    if (S.backup) return { ok: false, why: 'already' };
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], lane = S.closed ? Math.max(0, S.lanes - S.closed) : S.lanes - 1;
    var off = city.laneOff(S.axis, S.idx, Math.min(lane, S.lanes - 1)), bx, bz, back = 45;
    if (S.axis === 'v') { bx = S.center + r[0] * off; bz = car.pos.z - f[1] * back; }
    else { bz = S.center + r[1] * off; bx = car.pos.x - f[0] * back; }
    var c = game.traffic.spawnBackup ? game.traffic.spawnBackup({ x: bx, z: bz, heading: TG.DIR_HEADING[S.d] }) : null;
    if (!c) return { ok: false, why: 'no-car' };
    S.backup = c; return { ok: true, back: back };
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
    var f = TG.DIR_VEC[S.d], r = [-f[1], f[0]], made = [];
    for (var i = 0; i < kinds.length; i++) {
      // 현장 **앞쪽** 갓길에 차례로 세운다(뒤는 순찰차 방패 자리다 — 겹치면 둘 다 못 본다)
      var off = city.shoulderOff(S.axis, S.idx) - 0.6, ahead = 16 + i * 9, cx, cz;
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
    m.position.set(x, 0.42, z); m.rotation.y = hd;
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
      if (car.mesh) { car.mesh.position.set(car.pos.x, car.y || 0, car.pos.z); car.mesh.rotation.y = car.heading; }
    }
    // 줄 그리기
    // 줄은 **견인고리(범퍼 홀)** 에서 나온다 — 차 중심이 아니다
    var hk = hookSpot(car);
    if (TOW.hook) { TOW.hook.position.set(hk.x, 0.42, hk.z); TOW.hook.rotation.y = car.heading; }
    var mx = (hx + hk.x) / 2, mz = (hz + hk.z) / 2, len = Math.max(0.2, Math.hypot(hk.x - hx, hk.z - hz));
    TOW.rope.position.set(mx, 0.40, mz); TOW.rope.scale.set(1, 1, len); TOW.rope.rotation.y = Math.atan2(hk.x - hx, hk.z - hz);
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
    if (!S) return;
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
    self.towDone();
    if (S && S.group) { scene.remove(S.group); }
    if (game.traffic && game.traffic.control) game.traffic.control.zones = [];
    S = null;
  };
};
