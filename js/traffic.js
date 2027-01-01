// AI 교통. 도시 격자(노드·기동 S/R/L/X, 도로별 차로 수)와 링크(교외·순환 고속도로·램프)를 하나의 경로점 열로 잇는다.
// 차종: 승용(세단·해치·SUV)·밴·트럭·버스. 고속도로 1차로는 버스전용 — 승용이 달리면 위반.
// 위반 성향: 신호 무시(적색 통과) / 보행자 보호 무시(횡단보도 위 보행자 앞을 그냥 지나감). 플레이어가 직접 목격한 경우에만 표시된다.
TG.Traffic = function (scene, city, signals, cfg, rng) {
  var LANE = cfg.LANE_OFF;
  var bigMap = Math.max(city.xs[city.xs.length - 1] - city.xs[0], city.zs[city.zs.length - 1] - city.zs[0]) > 1500;   // 서초구 1:1 전역처럼 블록이 긴 지도(스폰을 플레이어 둘레로)
  var cars = [], nextId = 1, self = this;
  this.cars = cars; this.player = null; this.peds = null; this.terrain = null;
  this.onEvent = function () {};
  this.time = 0;
  this.stats = { violations: 0, witnessed: 0 };

  var CITY_TYPES = ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'suv', 'suv', 'van', 'truck', 'pickup', 'bus', 'moto', 'moto', 'bike', 'pm', 'pm'];
  var HW_TYPES = ['sedan', 'sedan', 'sedan', 'suv', 'suv', 'hatch', 'van', 'truck', 'truck', 'pickup', 'pickup', 'bus', 'bus'];
  var COLORS = { sedan: [0xc94d43, 0x3e6bb0, 0x9aa3ad, 0x2f3438, 0xe6e2d8, 0x6b8f5a, 0xb08a3e, 0x7d5a96],
                 hatch: [0xd77a3a, 0x5c8bd6, 0xbfb8aa, 0x7d5a96, 0xd9d34f, 0x2f3438],
                 suv: [0x2f3438, 0xdcdcd4, 0x4a6e8a, 0x6d4f3a, 0x3e6bb0, 0x8e9aa6],
                 amb: [0xf2f5f7], fire: [0xc62a22], tow: [0xf0b429],
                 van: [0xdcdcd4, 0x4a6e8a, 0x9a4a3a, 0xe6e2d8], truck: [0x6e4a2f, 0x3b4a58, 0x7a2e2a, 0x2f6fd6], pickup: [0xdcdcd4, 0x2f3438, 0x8e9aa6, 0x6d4f3a, 0x9a4a3a], bus: [0x2f6fd6, 0x2ea043, 0xd7262b, 0x1f4fa8], moto: [0xd7262b, 0x2f3438, 0x3e6bb0, 0xf3c418, 0xdcdcd4], bike: [0xc94d43, 0x2ea043, 0x3e6bb0, 0x2f3438, 0xd9d34f], pm: [0x3b6fd1, 0x2f3438, 0xd7262b, 0xe6e2d8], police: [0xf3f5f8] };   // police = 후미 안전조치 순찰차(현장 보호용, 주행하지 않는다)
  // 🚗 차체는 **도장**이다 — Lambert 는 정반사가 원리상 0 이라 마분지로 보인다(v0.10.33 실측).
  //  플레이어 순찰차는 이미 Standard 였다(vehicle.js). 교통 차량만 Lambert 로 남아 있어 눈에 띄게 달랐다.
  //  값은 실측으로 맞췄다 — 반사를 1.0 으로 두면 하늘이 그대로 비쳐 **도장이 하얗게 날아간다**(0.45 가 자동차 도장처럼 보인다).
  var bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.22, envMapIntensity: 0.45 });
  if (TG.Skin && TG.Skin.on) { bodyMat.metalness = 0.04; bodyMat.roughness = 0.36; bodyMat.envMapIntensity = 0.8; }   // 새 그림: 칠은 금속이 아니라 투명막 — 해가 세로 줄무늬로 번지지 않게
  if (TG.Skin && TG.Skin.on && TG.Skin.q !== 'low' && bodyMat.defines) bodyMat.defines.R_COAT = '0.8';   // 차체 투명 코팅(v0.10.219) — 폰(낮음)은 내 순찰차만
  var brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  var blinkMat = new THREE.MeshBasicMaterial({ color: 0xffa000 }), phoneMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff }), dogMat = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
  var litterMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a }), litters = [];
  var cargoMat = new THREE.MeshLambertMaterial({ color: 0xb98a4a }), doorMat = new THREE.MeshLambertMaterial({ color: 0xdfe4ea }), pasMat = new THREE.MeshLambertMaterial({ color: 0x3b6fd1 });
  // 반투명 유리(깊이를 쓰지 않아 안의 운전자가 비친다) · 휴대전화 화면(손에 든 폰 = 말풍선 · 거치대 = 지도) · 운전자 옷·피부·머리색
  // 유리는 너무 짙으면 안의 휴대전화 화면이 실내와 같은 회색으로 묻힌다(실측: 화면 157 · 옆 유리 106) — 조금 옅고 맑게
  // 유리는 **주변이 비쳐야** 유리로 보인다 — 환경 반사가 붙는 Standard 라야 검은 판을 벗는다
  //  ⚠ 값은 **픽셀로 쟀다**(v0.10.35 · 옆에서 본 맑은 날): 종전 값(0x2c3e52 · 0.42 · 반사 1.6)은 유리 밝기 **167 — 도장(120)보다 밝았다.**
  //  하늘이 그대로 비쳐 창이 하얗게 떠서 차가 **뼈대만 있는 컨버터블**처럼 보였다. 실제 차 유리는 낮에 도장보다 어둡다.
  //  지금 값은 105 < 120. **불투명도는 0.6 미만을 지킨다** — 창 너머 운전자·휴대전화를 보는 단속 장면(v0.9.47)이 이것에 기댄다.
  var glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1016, transparent: true, opacity: 0.70, depthWrite: false, roughness: 0.06, metalness: 0.0, envMapIntensity: 0.6 });
  // ⑰ 짙은 선팅(tint 습관 · v0.10.36): 창 너머가 안 보일 만큼 짙다 — T-Book 「자주 단속하는 20항목」
  var tintMat = new THREE.MeshStandardMaterial({ color: 0x030405, transparent: true, opacity: 0.94, depthWrite: false, roughness: 0.05, metalness: 0.0, envMapIntensity: 0.7 });
  // 💡 전조등·미등(v0.10.36): 밤·비·눈에 켠다(weather.set 이 visible 을 바꾼다). ⑱ 밤 무등화(nolight 습관) 차는 달지 않는다
  var headLampMat = new THREE.MeshBasicMaterial({ color: 0xfff4d8, side: THREE.DoubleSide }), tailLampMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a, side: THREE.DoubleSide });
  // 전조등 번짐(가산 스프라이트 · 모든 차가 한 재질) — 밤에 마주 오는 차가 「불빛」으로 보인다(v0.10.38)
  var headFlareMat = new THREE.SpriteMaterial({ map: TG.tex.flare(), color: 0xfff0d0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 });
  headLampMat.visible = false; tailLampMat.visible = false; headFlareMat.visible = false; TG.carLampMats = [headLampMat, tailLampMat, headFlareMat];
  var lampGeo = new THREE.PlaneGeometry(0.30, 0.13);
  // 🔴 제동등(v0.10.38 · 소유자 「게임의 리얼리스틱을 높여줘」): 낮·밤 모두 — 줄이고 있거나 서 있으면 켜진다. 앞차가 서는지 뒤에서 읽힌다.
  var brakeLampMat = new THREE.MeshBasicMaterial({ color: 0xff1a0e, side: THREE.DoubleSide }), brakeGeo = new THREE.PlaneGeometry(0.34, 0.15);
  var screenChatMat = new THREE.MeshBasicMaterial({ map: TG.tex.phoneScreen('chat'), side: THREE.DoubleSide }), screenMapMat = new THREE.MeshBasicMaterial({ map: TG.tex.phoneScreen('map'), side: THREE.DoubleSide });
  var phoneBodyMat = new THREE.MeshLambertMaterial({ color: 0x15171a });
  // 화면 빛(가산 스프라이트) — 창 너머에서 「켜진 화면」을 알아보게 한다. 차체에 가리면 안 보인다(깊이 검사는 한다)
  var phoneGlowMat = new THREE.SpriteMaterial({ map: TG.tex.flare(), color: 0xcfe8ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending });
  var DRV_SHIRT = [0x2b2f38, 0xe8e2d4, 0x3b6fd1, 0x6b5a48, 0xd94f4f, 0x2fa36b, 0x8a8f98], DRV_SKIN = [0xf1c9a5, 0xd9a06e, 0xb5794f], DRV_HAIR = [0x1a1a1a, 0x3a2a1a, 0x5a3a2a];
  this.rail = null;   // TG.Rail(철길건널목) — main 이 붙인다
  this.wantedBoost = 1;
  this.control = { closed: [], hand: [], zones: [], emerg: null };   // zones = 사고 현장 차로 차단(js/incident.js 가 채운다)   // 교차로 근무: 임시 차단한 차로 · 꼬리 끊기 수신호(js/junction.js 가 채운다)
  var markerMat = new THREE.SpriteMaterial({ map: TG.tex.marker(), depthTest: false });

  // ---------- 격자 경로 ----------
  // 🏍 이륜차·자전거·PM 은 맨 오른쪽(하위) 차로 안에서도 오른쪽 가장자리 쪽으로 붙는다(v0.10.114 · 소유자 「이륜차가 1·2차로로 너무 다닌다 — 원칙은 좌회전·유턴 때만 1차로 · 늘 하위 차로」 · 시행규칙 별표9 · 차로 가운데에서 0.9m — 차로 안)
  function gridLane(car, node, d, li) { if (li === undefined) li = car.laneIdx; var rd = city.roadOf(node, d), la = city.laneOff(rd.axis, rd.idx, li); if (car.rightLane && !car.edgeRider && li >= city.lanesOf(rd.axis, rd.idx) - 1) la += 0.9; return la; }
  // 🚌 중앙버스전용차로 구간에서 버스가 아닌 차가 쓸 차로 번호 — 1차로(0번)를 주지 않는다. 구간이 아니면 undefined(지금 차로 그대로).
  //  dist = 교차로 중심에서 진행 방향으로 잰 거리(음수 = 들어오기 전). 경로를 만들 때부터 정해야 교차로를 돌아 나와 전용차로에 잠깐 들어갔다 빠지는 일이 없다.
  function brtOpenLane(car, node, d, dist) {
    if (!city.brtAt || car.isBus || car.brtViol) return undefined;
    var rd = city.roadOf(node, d), f = TG.DIR_VEC[d], s = rd.axis === 'v' ? node.z + f[1] * dist : node.x + f[0] * dist;
    if (!city.brtAt(rd.axis, rd.idx, s) || city.lanesOf(rd.axis, rd.idx) < 2) return undefined;
    return Math.max(1, car.laneIdx || 0);
  }
  function approachPoint(car, node, d) {
    var f = TG.DIR_VEC[d], r = [-f[1], f[0]], sd = city.stopDist(node, d), li = brtOpenLane(car, node, d, -sd), la = gridLane(car, node, d, li);
    return { x: node.x - f[0] * sd + r[0] * la, z: node.z - f[1] * sd + r[1] * la, y: 0, node: node, d: d, stop: true, lane: la, brtLi: li };
  }
  function appendManeuver(car, N, d, m) {
    var f = TG.DIR_VEC[d], r = [-f[1], f[0]], C = N, pts = [], nd, R, cx, cz, k, th, la, lb, liIn;
    for (var q = car.path.length - 1; q >= 0; q--) if (car.path[q].stop && car.path[q].node === N) { car.path[q].maneuver = m; liIn = car.path[q].brtLi; break; }
    la = gridLane(car, N, d, liIn);
    function outLane(nd0) { return gridLane(car, N, nd0, brtOpenLane(car, N, nd0, city.crossHalf(N, d) + 3)); }
    if (m === 'S' || m === 'X') {
      nd = d; lb = m === 'X' ? la : outLane(nd);
      pts.push({ x: C.x + f[0] * (city.crossHalf(N, d) + 3) + r[0] * lb, z: C.z + f[1] * (city.crossHalf(N, d) + 3) + r[1] * lb, y: 0 });
    } else if (m === 'R') {
      nd = (d + 3) % 4; lb = outLane(nd); R = 5 + Math.max(0, city.crossHalf(N, d) - 6) * 0.3;   // 넓은 교차로는 우회전 반경도 크게
      cx = C.x + (la + R) * r[0] - (lb + R) * f[0]; cz = C.z + (la + R) * r[1] - (lb + R) * f[1];
      for (k = 1; k <= 5; k++) { th = k / 5 * Math.PI / 2; pts.push({ x: cx - r[0] * R * Math.cos(th) + f[0] * R * Math.sin(th), z: cz - r[1] * R * Math.cos(th) + f[1] * R * Math.sin(th), y: 0, vmax: cfg.AI_TURN_SPEED }); }
    } else if (m === 'U') {
      // ⑮ 유턴(v0.10.61): 1차로에서 교차로 안으로 들어가 반원을 그리고 되돌아 나온다. 나가는 차로는 맞은편 2~3차로(반원이 너무 좁지 않게).
      //  「방해할 우려」(§18①)는 반원에 들어서는 순간 둘레에 달리는 차가 있는지로 본다(uturnCheck).
      nd = (d + 2) % 4; var rdU = city.roadOf(N, nd), laneU = Math.min(2, city.lanesOf(rdU.axis, rdU.idx) - 1);
      lb = city.laneOff(rdU.axis, rdU.idx, laneU); R = (la + lb) / 2;
      var ccU = la - R, s0U = -Math.min(R * 0.4, city.crossHalf(N, d) * 0.5);
      for (k = 0; k <= 8; k++) { th = k / 8 * Math.PI; pts.push({ x: C.x + f[0] * (s0U + R * Math.sin(th)) + r[0] * (ccU + R * Math.cos(th)), z: C.z + f[1] * (s0U + R * Math.sin(th)) + r[1] * (ccU + R * Math.cos(th)), y: 0, vmax: 4.5, uarc: k === 0 ? N : undefined }); }
      pts.push({ x: C.x - f[0] * (city.crossHalf(N, nd) + 3) - r[0] * lb, z: C.z - f[1] * (city.crossHalf(N, nd) + 3) - r[1] * lb, y: 0 });
      car.uLane = laneU; car.uDone = true;
    } else {
      nd = (d + 1) % 4; lb = outLane(nd); R = 8 + Math.max(0, city.crossHalf(N, d) - 6);
      cx = C.x + (la - R) * r[0] + (lb - R) * f[0]; cz = C.z + (la - R) * r[1] + (lb - R) * f[1];
      pts.push({ x: C.x + r[0] * la + f[0] * (lb - R), z: C.z + r[1] * la + f[1] * (lb - R), y: 0, vmax: cfg.AI_TURN_SPEED });
      for (k = 1; k <= 6; k++) { th = k / 6 * Math.PI / 2; pts.push({ x: cx + r[0] * R * Math.cos(th) + f[0] * R * Math.sin(th), z: cz + r[1] * R * Math.cos(th) + f[1] * R * Math.sin(th), y: 0, vmax: cfg.AI_TURN_SPEED }); }
    }
    for (var i = 0; i < pts.length; i++) car.path.push(pts[i]);
    if (m === 'X') {
      var ex = city.exitFor(N, d);
      car.route = { link: ex.link, dirA: true, i: 0, lane: laneFor(car, ex.link), lanePrev: null };
      appendLink(car, 30);
    } else {
      var N2 = city.nodeFrom(N, nd);
      if (m === 'U') { var li0 = car.laneIdx; car.laneIdx = car.uLane; car.path.push(approachPoint(car, N2, nd)); car.laneIdx = li0; }   // 차로 번호는 반원에 들어설 때 바꾼다
      else car.path.push(approachPoint(car, N2, nd));
      car.lastNode = N2; car.lastDir = nd;
    }
  }
  function chooseManeuver(N, d, car) {
    var opts = [], exit = city.exitFor(N, d);
    // ⑮ 유턴 습관(v0.10.61): 편도 2차로 이상 도로의 1차로에서 한 번만 돈다(이륜차·자전거·킥보드·버스 제외)
    if (car && car.trait === 'uturn' && !car.uDone && car.laneIdx === 0 && !car.isBus && !car.isMoto && !car.isBike && !car.isPM && car.mode === 'drive' && city.nodeFrom(N, (d + 2) % 4)) {
      var rdT = city.roadOf(N, d); if (city.lanesOf(rdT.axis, rdT.idx) >= 2) return 'U';
    }
    if (car && car.forceTurn && !car.turnUsed) { var ftD = car.forceTurn === 'R' ? (d + 3) % 4 : car.forceTurn === 'L' ? (d + 1) % 4 : d; if (city.nodeFrom(N, ftD)) { car.turnUsed = true; return car.forceTurn; } }   // 재현 장면(v0.10.69): 다음 교차로 한 번만
    if (car && car.straight && city.nodeFrom(N, d)) return 'S';
    if (car && car.wantsExit && exit) return 'X';
    // 🛣 (v0.10.162) 실제 노면 화살표가 있는 접근로는 **지금 내 차로가 허락하는 방향만** 고른다(city.laneUse — 서울시 교통안전시설물 A055_P).
    //  좌회전 전용 차로의 차는 좌회전 신호가 있으면 돌고, 우회전은 화살표가 허락한 차로에서만. 좌회전 현시가 없는 교차로면 L 은 못 고르고 아래 「갈 곳 없음」 규칙으로 물러선다.
    var useN = city.laneUse ? city.laneUse(N, d) : null;
    if (useN && car && !car.isBike && !car.isPM) {
      var rdU = city.roadOf(N, d), myU = city.useFor ? city.useFor(N, d, car.laneIdx || 0) : useN[TG.clamp(car.laneIdx || 0, 0, useN.length - 1)], ou = [];   // (v0.10.164) 좌회전 포켓이 있으면 1차로 차는 포켓(좌회전)·접근 차로 1 둘 다
      if (myU === 'R' && (car.isBus || car.isMoto || car.rightLane || car.type === 'truck' || car.type === 'pickup')) myU = 'SR';   // 끝 차로로 가라고 정한 차종(버스·이륜차·화물 지정차로)은 우회전 전용 차로에서도 직진할 수 있게(독립 검수 — 늘 우회전만 하던 것)
      var protU = !!(signals.hasLeftFor && signals.hasLeftFor(N, d));
      if (myU.indexOf('S') >= 0 && city.nodeFrom(N, d)) ou.push(['S', 0.62]);
      if (myU.indexOf('S') >= 0 && exit && !car.isBus && !car.isMoto && !car.pilot) ou.push(['X', 0.5]);
      if (myU.indexOf('R') >= 0 && city.nodeFrom(N, (d + 3) % 4)) ou.push(['R', myU === 'R' ? 1 : 0.28]);
      if (myU.indexOf('L') >= 0 && protU && city.nodeFrom(N, (d + 1) % 4) && !car.isBus) ou.push(['L', myU.indexOf('S') < 0 ? 1 : 0.4]);
      if (car.pilot) ou.forEach(function (o) { if (o[0] === 'L') o[1] *= 0.3; });   // 🤖 길잡이는 좌회전을 덜 고른다(보호 좌회전 대기가 길다)
      if (ou.length) { var su = 0; ou.forEach(function (o) { su += o[1]; }); var xu = rng() * su; for (var iu = 0; iu < ou.length; iu++) { xu -= ou[iu][1]; if (xu <= 0) return ou[iu][0]; } return ou[ou.length - 1][0]; }
    }
    if (city.nodeFrom(N, d)) opts.push(['S', 0.62]);
    if (exit && !car.isBus && !car.isMoto && !car.isBike && !car.isPM && !car.pilot) opts.push(['X', 0.5]);   // 이륜차·자전거·PM 은 고속도로로 나가지 않는다
    var rdN = city.roadOf(N, d), nLn = city.lanesOf(rdN.axis, rdN.idx);
    if (city.nodeFrom(N, (d + 3) % 4) && (!car || nLn === 1 || car.laneIdx >= nLn - 1)) opts.push(['R', 0.28]);  // 우회전은 가장 바깥 차로에서만
    // 보호 좌회전이 있는 접근로(v0.9.49): 1차로 차의 일부가 좌회전 화살표에 맞춰 돈다(1차로 = 좌회전 전용). 다른 차로는 좌회전하지 않는다.
    var protL = !!(signals.hasLeftFor && signals.hasLeftFor(N, d)) && nLn >= 2;
    var wL = protL ? (car && car.laneIdx === 0 && !car.isBus && !car.isMoto && !car.isBike && !car.isPM ? 0.55 : 0) : (opts.length ? 0.0 : 1);
    if (city.nodeFrom(N, (d + 1) % 4)) opts.push(['L', wL]);
    if (!opts.length) {   // 모퉁이(직진 불가)에서 안쪽 차로 차량: 우회전·좌회전 허용(차로 바꿔 돈다)
      if (city.nodeFrom(N, (d + 3) % 4)) return 'R';
      if (city.nodeFrom(N, (d + 1) % 4)) return 'L';
      return 'S';
    }
    if (car && car.pilot && opts.length > 1) opts.forEach(function (o) { if (o[0] === 'L') o[1] *= 0.3; });
    var sum = 0; opts.forEach(function (o) { sum += o[1]; });
    var x = rng() * sum;
    for (var i = 0; i < opts.length; i++) { x -= opts[i][1]; if (x <= 0) return opts[i][0]; }
    return opts[opts.length - 1][0];
  }
  // 고속도로 차로 배정: 버스전용차로가 있는 도로(경부)에서만 버스가 1차로. 나머지 고속도로는 버스도 일반 차로로 달린다.
  // 지정차로(도로교통법 §14② · 시행규칙 별표9 — 티북 원문): 고속도로 편도 3차로 이상은 1차로 = 앞지르기,
  // 나머지를 반으로 나눠 1차로 쪽이 「왼쪽 차로」(승용·경~중형 승합), 바깥쪽이 「오른쪽 차로」(대형승합·화물·특수·건설기계).
  // 홀수면 가운데 차로는 어느 쪽도 아니다. 「지정 차로보다 오른쪽은 언제나 가능」(비고2).
  // → 편도 4차로면 화물·대형승합은 **3·4차로**. 티북 현장 사례 「5톤 화물이 고속도로 2차로(왼쪽) 주행 → 위반」.
  // (전에는 화물을 2~4차로에 고르게 두어 **2차로의 화물차가 사실은 위반**이었다.)
  function minCargoLane(n) { return 1 + Math.floor((n - 1) / 2); }
  function cargoLane(car, n) {
    var lo = minCargoLane(n);
    if (car.laneViolator) return Math.floor(rng() * lo);             // 1차로 또는 2차로 — 위반 성향
    return lo + Math.floor(rng() * Math.max(1, n - lo));
  }
  this.minCargoLane = minCargoLane;
  function busPt(link, p) { return !!(self.terrain && self.terrain.busAt ? self.terrain.busAt(link, p) : link.busLane); }   // (v0.10.144) 그 자리 1차로가 버스전용차로인가(순환 본선 경부고속도로 구간 포함) — **그려진 자리**(시간과 무관)
  function busOnPt(link, p) { return !!(self.terrain && self.terrain.busOn ? self.terrain.busOn(link, p) : busPt(link, p)); }   // (v0.10.146) **지금 시행 중**인가 — 경부고속도로 서울 구간은 07~21시(laws.json buslane.hours · 소유자 현장 지식)
  function laneFor(car, link, pt) {
    if (link.kind !== 'highway') return 0;
    var n = self.terrain.laneOffsets(link.pts[0]).length, busl = busOnPt(link, pt || link.pts[0]);
    if (busl && (car.isBus || car.busLaneViolator)) return 0;
    // 지정차로: 버스전용차로가 없는 고속도로(올림픽대로·순환 본선)에서 승합·화물은 1차로에 들어갈 수 없다.
    // 중앙 기준 오른쪽 차로로 통행한다(소유자: 「올림픽대로에서는 지정차로 위반 — 1차로는 진입할 수 없음.
    // 승합차 화물차는 가운데 기준 우측차로로만 통행해야 함」). 시행규칙 별표9 취지.
    if (!busl && (car.isBus || car.isCargo) && n > 1) return cargoLane(car, n);
    var lo = busl ? 1 : 0;
    return lo + Math.floor(rng() * Math.max(1, n - lo));
  }
  // ---------- 링크 경로 ----------
  function appendLink(car, count) {
    var rt = car.route, L = rt.link;
    for (var n = 0; n < count; n++) {
      if (!rt) return;
      var i = rt.i, N = L.N, atEnd = L.closed ? false : (rt.dirA ? i >= N - 1 : i <= 0);
      if (L.closed && rt.dirA) {
        for (var e = 0; e < L.exitsA.length; e++) {
          var ex = L.exitsA[e];
          if (i === ex.decideIndex && !car.isBus && !car.stayRing && !hwExitShut(L, ex.atIndex) && rng() < 0.35) rt.pendingExit = ex;
          if (rt.pendingExit === ex && i === ex.atIndex && !hwExitShut(L, ex.atIndex)) { car.route = rt = { link: ex.link, dirA: true, i: 0, lane: 0, lanePrev: latOnNew(car, ex.link, 0, true), blend: 0 }; L = ex.link; i = 0; N = L.N; break; }
        }
      }
      if (atEnd) {
        var nx = rt.dirA ? L.nextA : L.nextB;
        if (nx) {
          car.route = rt = { link: nx.link, dirA: nx.dirA !== false, i: nx.index, lane: laneFor(car, nx.link, nx.link.P(nx.index)), lanePrev: null, blend: 0, merge: !!nx.merge };
          L = nx.link; i = rt.i; N = L.N;   // (v0.10.46) 점 개수도 새 길 것으로 — 옛 램프의 N(38)으로 순환도로 번호를 나눠 115 가 2 가 됐다(합류한 차가 순환도로 반대편으로 잔디를 가로질렀다)
          rt.lanePrev = latOnNew(car, L, i, rt.dirA);
        } else if (L.cityEnd && !rt.dirA) {
          car.route = null; car.laneIdx = 0;
          var ce = L.cityEnd; car.path.push(approachPoint(car, ce.node, ce.dir)); car.lastNode = ce.node; car.lastDir = ce.dir;
          return;
        } else { car.route = null; return; }
      }
      var p = L.P(i);
      // (v0.10.144) 순환 본선에서 경부고속도로 구간에 들고 날 때 차로를 다시 고른다 — 들 때: 버스·전용차로 위반 성향은 1차로, 다른 차는 1차로를 비운다 /
      //  날 때: 승합·화물은 지정차로(오른쪽)로. 지금 자리에서 72m(18점)에 걸쳐 옮긴다(lanePrev·blend — 갈아탈 때와 같은 방식).
      if (L.closed && L.kind === 'highway' && !rt.merge) {
        var bNow = busOnPt(L, p);
        if (rt.busSec === undefined) rt.busSec = bNow;
        else if (rt.busSec !== bNow && hwZones()) rt.busSec = bNow;   // 앞에 막은 차로가 있으면 차로를 다시 고르지 않는다(v0.10.199)
        else if (rt.busSec !== bNow) {
          rt.busSec = bNow;
          var nLn = self.terrain.laneOffsets(L.pts[0]).length, want = rt.lane;
          if (bNow) want = (car.isBus || car.busLaneViolator) ? 0 : (rt.lane === 0 ? 1 : rt.lane);
          else if ((car.isBus || car.isCargo) && nLn > 1 && rt.lane < minCargoLane(nLn)) want = cargoLane(car, nLn);
          if (want !== rt.lane) { rt.lanePrev = laneOffsetOf(car, L, rt.lane, rt); rt.blend = 0; rt.lane = want; }
        }
      }
      var off = laneOffsetOf(car, L, rt.lane, rt), sgn = rt.dirA ? 1 : -1;
      var vmax = Math.min(cruiseFor(car, p.kind), Math.sqrt(3.6 / Math.max(p.kappa, 1e-4)));
      car.path.push({ x: p.x + p.rx * off * sgn, z: p.z + p.rz * off * sgn, y: p.y, vmax: vmax, kind: p.kind, lp: p, off: off, link: L });
      if (rt.blend !== undefined && rt.blend < 1) rt.blend += 1 / 18;
      rt.i = L.closed ? ((i + sgn) % N + N) % N : i + sgn;
    }
  }
  // (v0.10.46) 길을 갈아탈 때 **지금 실제로 선 자리**를 새 길 기준 가로 자리로 잰다.
  //  종전에는 옛 길 기준 차로 자리(순환도로 바깥 차로 12.5m 등)를 **새 길(램프) 중심선에** 그대로 대고 72m 동안 옮겨
  //  램프(반폭 5.8m) 밖 잔디로 달렸다(실측: 진출로에서 가로 6~8.6m · 40m 넘게 「도로 밖」 — 소유자 「차들이 아무 곳이나 달린다」).
  //  잰 값은 새 길 포장 안(반폭 − 1.2m)으로 묶는다.
  function latOnNew(car, L, i, dirA) {
    var last = car.path.length ? car.path[car.path.length - 1] : { x: car.pos.x, z: car.pos.z }, p = L.P(i), sgn = dirA ? 1 : -1;
    var lat = ((last.x - p.x) * p.rx + (last.z - p.z) * p.rz) * sgn, h = Math.max(1.5, (p.half || 5.8) - 1.2);
    return TG.clamp(lat, -h, h);
  }
  function laneOffsetOf(car, L, lane, rt) {
    var offs = self.terrain.laneOffsets(L.pts[0]), target = offs[Math.min(lane, offs.length - 1)];
    if (rt && rt.lanePrev !== null && rt.lanePrev !== undefined && rt.blend !== undefined && rt.blend < 1) return TG.lerp(rt.lanePrev, target, rt.blend);
    return target;
  }
  // ---------- 🛣 고속도로 차로 차단(v0.10.199) — js/incident.js 가 control.zones 에 { hw, link, u, sg, lane, from, soft, slow } 로 넣는다 ----------
  // 그 구역까지 남은 거리(현장 기준, m). 지났으면 음수
  function hwToZone(Z, L, dirA, i) { if (Z.link !== L || Z.sg !== (dirA ? 1 : -1)) return null; var d = (Z.u - i) * Z.sg; if (L.closed) { d = ((d % L.N) + L.N) % L.N; if (d > L.N / 2) d -= L.N; } return d * cfg.LINK_STEP; }
  function hwZones() { var Z = self.control && self.control.zones; return Z && Z.length ? Z : null; }
  function hwOpenLane(L, dirA, i, lane) { var zs = hwZones(); if (zs) zs.forEach(function (Z) { if (!Z.hw) return; var d = hwToZone(Z, L, dirA, i); if (d !== null && d > -14 && d < Z.from + 30) lane = Math.min(lane, Math.max(0, Z.lane - 1)); }); return lane; }
  // 현장 뒤쪽 먼 곳(맨 뒤 라바콘에서 150~270m 더 뒤)에서 새 차가 들어온다
  var hwFeedT = 0;
  function hwFeed() {
    var zs = hwZones(); if (!zs || !zs.some(function (Z) { return Z.hw; }) || self.time < hwFeedT) return null;
    var far = null; zs.forEach(function (Z) { if (Z.hw && (!far || Z.from > far.from)) far = Z; }); if (!far) return null;
    var n = 0; cars.forEach(function (c) { if (!c.route || c.route.link !== far.link || c.mode !== 'drive') return; var lp = c.path[c.idx] && c.path[c.idx].lp; if (!lp || lp.link !== far.link) return; var d = hwToZone(far, far.link, c.route.dirA, lp.i); if (d !== null && d > 0) n++; });
    if (n >= 14) return null;
    hwFeedT = self.time + 1.5 + rng() * 1.2;
    var N = far.link.N, i = Math.round(far.u - far.sg * (far.from + 150 + rng() * 120) / cfg.LINK_STEP);
    return { link: far.link, i: far.link.closed ? ((i % N) + N) % N : TG.clamp(i, 1, N - 2), dirA: far.sg > 0 };
  }
  function hwAhead(c) { var zs = hwZones(), lp = c.path[c.idx] && c.path[c.idx].lp; if (!zs || !lp || !c.route || lp.link !== c.route.link) return false; for (var i = 0; i < zs.length; i++) if (zs[i].hw) { var d = hwToZone(zs[i], lp.link, c.route.dirA, lp.i); if (d !== null && d > -60) return true; } return false; }
  function hwExitShut(L, at) { var zs = hwZones(); if (!zs) return false; return zs.some(function (Z) { if (!Z.hw || Z.soft || Z.sg !== 1) return false; var d = hwToZone(Z, L, true, at); return d !== null && d > -14 && d < Z.from + 130; }); }
  // 옆 차로가 비었는가 — 앞은 차 길이만큼, 뒤는 빨리 오는 차가 늦출 거리까지
  function hwRoom(car, off, fx, fz) {
    var cur = car.path[car.idx], lp = cur && cur.lp; if (!lp) return false;
    var sg = car.route.dirA ? 1 : -1, tx = lp.tx * sg, tz = lp.tz * sg;
    for (var i = 0; i < cars.length; i++) {
      var o = cars[i]; if (o === car) continue;
      var dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, a = dx * tx + dz * tz; if (a > 40 || a < -70) continue;
      var lat = ((o.pos.x - lp.x) * lp.rx + (o.pos.z - lp.z) * lp.rz) * sg; if (Math.abs(lat - off) > 2.3) continue;
      var hl = (o.len + car.len) / 2;
      if (a >= 0 ? a < hl + 2.5 + Math.max(0, car.v - o.v) * 1.6 : -a < hl + 3 + Math.max(0, o.v - car.v) * 2.4) return false;
    }
    var pl = self.player;
    if (pl) { var px = pl.pos.x - car.pos.x, pz = pl.pos.z - car.pos.z, pa = px * tx + pz * tz, pt = ((pl.pos.x - lp.x) * lp.rx + (pl.pos.z - lp.z) * lp.rz) * sg; if (Math.abs(pt - off) < 2.4 && pa > -14 && pa < 16) return false; }
    return true;
  }
  // 막히기 전에 한 차로씩 왼쪽으로. 돌려주는 값 = 속도 한도
  function hwZoneDrive(car, dt, target, fx, fz) {
    var zs = hwZones(), rt = car.route; car.wantIn = null; if (!zs || !rt || !rt.link) return target;
    if (rt.link.kind === 'onramp' && rt.link.nextA && hwExitShut(rt.link.nextA.link, rt.link.nextA.index)) {   // 막은 구간으로 들어오는 진입로는 본선 앞에서 잠시 기다린다
      var OL = rt.link, RL = OL.nextA.link; if (OL.gore === undefined) { OL.gore = OL.N - 1; for (var gi = 0; gi < OL.N; gi++) { var gp = OL.pts[gi], gm = 1e9; for (var gk = OL.nextA.index - 60; gk <= OL.nextA.index; gk++) { var rp = RL.P(gk); gm = Math.min(gm, Math.hypot(rp.x - gp.x, rp.z - gp.z)); } if (gm < cfg.HW_HALF + 3) { OL.gore = gi; break; } } }
      var op = car.path[car.idx] && car.path[car.idx].lp; if (op && op.link === OL) { var gd = (OL.gore - op.i) * cfg.LINK_STEP - car.len / 2; if (gd > -6) { car.inZone = true; target = Math.min(target, stopProfile(Math.max(0, gd), 1.8)); } }
      return target;
    }
    if (rt.link.kind !== 'highway') return target;
    var cur = car.path[car.idx], lp = cur && cur.lp; if (!lp || lp.link !== rt.link) return target;
    if (car.hwMerge > 0) car.hwMerge -= dt;
    for (var zi = 0; zi < zs.length; zi++) {
      var Z = zs[zi]; if (!Z.hw) continue;
      var d = hwToZone(Z, rt.link, rt.dirA, lp.i); if (d === null || d < -16 || d > Z.from + 420) continue;
      if (d < Z.from + 380) car.inZone = true;
      // 맨 뒤 라바콘까지는 미리 부드럽게 줄이고, 곁을 지나는 동안은 서행
      var pre = Math.max(0, d - Z.from - 40); target = Math.min(target, Math.sqrt(Z.slow * Z.slow + 2 * 0.9 * pre));
      if (rt.lane < Z.lane || rt.merge && rt.blend < 1) continue;
      if (car.hwAt === undefined) car.hwAt = 60 + (car.id * 37 % 10) * 24;   // 사람마다 옮기는 때가 다르다
      if (car.hwMerge > 0) continue;
      if (d < Z.from + car.hwAt) {
        var to = rt.lane - 1, offs = self.terrain.laneOffsets(rt.link.pts[0]);
        car.signal = 'L'; car.signalT = 1.2; car.wantIn = to; car.wantOff = offs[to];
        if (hwRoom(car, offs[to], fx, fz)) {
          // 앞쪽 경로를 잘라 다시 잇는다 — 지금 가로 자리에서 72m 에 걸쳐 옆 차로로
          var ci = car.idx + 1, cp = car.path[ci];
          if (cp && cp.lp && cp.link === rt.link) {
            car.path.length = ci + 1; rt.i = cp.lp.i + (rt.dirA ? 1 : -1); if (rt.link.closed) rt.i = ((rt.i % rt.link.N) + rt.link.N) % rt.link.N;
            rt.lanePrev = cp.off; rt.blend = car.v < 2.5 ? 0.74 : car.v < 7 ? 0.45 : 0.06; rt.lane = to; rt.pendingExit = null; appendLink(car, 30);
            car.hwMerge = car.v < 2.5 ? 7 : 3.2; car.hwMoved = true;   // 라바콘을 피해 옮긴 것은 차로 위반이 아니다
            car.wantIn = null; car.signalT = 3; continue;
          }
        }
        // 아직 못 옮겼으면 사선이 시작되기 전에 선다 — 라바콘을 밀고 들어가지 않는다
        var lim = d - Z.from - car.len / 2 - 4; if (d > Z.from - 30) target = Math.min(target, stopProfile(Math.max(0, lim), 1.8)); else {   // 이미 막은 차로 안 — 서행하고, 앞에 선 차·순찰차에는 빠져나갈 자리를 남기고 선다
          target = Math.min(target, 4);
          var ls = leadOf(car, fx, fz); if (ls && ls.v < 1) target = Math.min(target, stopProfile(ls.along - (car.len + ls.len) / 2 - 11, 1.8));
        }
      }
    }
    // 옆에서 내 차로로 들어오는 중인 차 — 차체가 다 들어오기 전부터 앞차로 보고 간격을 연다
    for (var m = 0; m < cars.length; m++) {
      var w = cars[m]; if (w === car || !(w.hwMerge > 0) || !w.route || w.route.link !== rt.link || w.route.dirA !== rt.dirA || w.route.lane !== rt.lane) continue;
      var wx = (w.pos.x - car.pos.x) * fx + (w.pos.z - car.pos.z) * fz; if (wx <= 0 || wx > 90 || (car.hwMerge > 0 && wx < 0.5)) continue;
      target = Math.min(target, Math.sqrt(w.v * w.v + 2 * 2.6 * Math.max(0, wx - (w.len + car.len) / 2 - 4)));
    }
    // 끼어들려는 차에게 한 대씩 틈을 내준다
    if (car.wantIn === null) for (var k = 0; k < cars.length; k++) {
      var o = cars[k]; if (o === car || o.wantIn === null || o.wantIn === undefined || o.wantIn !== rt.lane || !o.route || o.route.link !== rt.link || o.route.dirA !== rt.dirA) continue;
      var ox = (o.pos.x - car.pos.x) * fx + (o.pos.z - car.pos.z) * fz, need = (o.len + car.len) / 2 + 4;
      if (ox > need * 0.55 && ox < need + 26) target = Math.min(target, Math.max(ox < need + 2 ? 0 : 2.5, o.v * 0.9 + (ox - need - 3) * 0.35));
    }
    return target;
  }
  function cruiseFor(car, kind) {
    if (kind === 'highway') return car.isBus ? cfg.AI_CRUISE_BUS : cfg.AI_CRUISE_HW * car.speedK;
    if (kind === 'suburb') return cfg.AI_CRUISE_SUB * car.speedK;
    if (kind === 'ramp') return 18 * car.speedK;
    return 12;
  }
  function extend(car) { if (car.route) appendLink(car, 25); else appendManeuver(car, car.lastNode, car.lastDir, chooseManeuver(car.lastNode, car.lastDir, car)); }

  // ---------- 생성 ----------
  function makeCar(type, x, z, heading, opts) {
    var T = TG.vehmesh.TYPES[type], color = opts.color || TG.pick(rng, COLORS[type]);
    var violator = opts.violator !== undefined ? opts.violator : TG.chance(rng, cfg.VIOLATOR_RATE);
    var car = {
      id: nextId++, type: type, len: T.l, wid: T.w, pos: { x: x, z: z }, y: 0, heading: heading, v: 0, pitch: 0,
      speedK: 0.9 + rng() * 0.25, cruise: opts.cruise || (cfg.AI_CRUISE + (rng() - 0.5) * 2 * cfg.AI_CRUISE_VAR), path: [], idx: 0,
      isBus: type === 'bus', isTruck: type === 'truck', isCargo: type === 'truck' || type === 'pickup',
      laneViolator: opts.laneViolator !== undefined ? !!opts.laneViolator : ((type === 'truck' || type === 'pickup' || type === 'bus') && rng() < cfg.LANE_VIOLATOR_RATE), laneT: 0,
      violator: violator, pedViolator: opts.pedViolator !== undefined ? opts.pedViolator : (violator && rng() < 0.5), cooldown: opts.violator ? 0 : rng() * 10,
      busLaneViolator: false, busLaneT: 0, running: null, violation: null, unseen: 0, mode: 'drive', extra: 0, yieldT: 0, radius: T.l * 0.36,
      braking: false, spawnT: self.time, straight: !!opts.straight, wantsExit: !!opts.wantsExit, stayRing: !!opts.stayRing, route: null,
      laneIdx: opts.laneIdx !== undefined ? opts.laneIdx : (rng() < 0.5 ? 0 : 1),
      // 운전자 습관(위반 소재): phone(휴대전화) · litter(꽁초 던지기) · animal(동물 안고 운전). 방향지시등 없이 차로 변경(noSignalViolator), 실선 구간 변경은 위치로 판정.
      // 12대 중과실 소재: drunk(비틀거림) · overtake(우측 앞지르기) · sidewalk(보도 주행) · cargo(트럭 낙하물) · door(버스 문 열고 주행 = passenger). noLicense 는 정차 후 면허 조회에서만 드러난다.
      trait: opts.trait !== undefined ? opts.trait : (type === 'bus' ? (rng() < 0.12 ? 'door' : null) : type === 'truck' ? (rng() < 0.25 ? 'cargo' : null) : (rng() < 0.10 ? TG.pick(rng, ['phone', 'litter', 'animal', 'drunk', 'overtake', 'sidewalk', 'clpass', 'speeder', 'speeder', 'tailgate', 'nobelt', 'nobelt', 'tint', 'nolight', 'uturn', 'uturn']) : null)),
      noLicense: opts.noLicense !== undefined ? !!opts.noLicense : rng() < 0.04, weaveT: rng() * 6, swT: rng() * 20, cargoT: 8 + rng() * 12, doorT: 0, otBoost: 0,
      signal: null, signalT: 0, lcShift: 0, lcCd: 6 + rng() * 20, noSignalViolator: opts.noSignalViolator !== undefined ? opts.noSignalViolator : (violator && rng() < 0.6), traitT: rng() * 6, litterT: 6 + rng() * 10,
    };
    if (type !== 'bus' && type !== 'truck') car.busLaneViolator = opts.busLaneViolator !== undefined ? opts.busLaneViolator : TG.chance(rng, cfg.BUSLANE_VIOLATOR_RATE);
    if (type === 'bus') { car.cruise = cfg.AI_CRUISE_BUS * 0.5; car.laneIdx = opts.laneIdx !== undefined ? opts.laneIdx : 1; }   // 중앙버스전용차로 버스는 1차로로 넣는다(v0.10.68)
    // 🚌 중앙버스전용차로 위반 성향(v0.10.68) — 청색 실선 안쪽 1차로를 달린다(§15③). 버스·화물·이륜차·자전거·PM 은 없음 · 교실에는 없음
    car.brtViol = opts.brtViol !== undefined ? !!opts.brtViol : (!self.quiet && ['bus', 'truck', 'moto', 'bike', 'pm'].indexOf(type) < 0 && rng() < (cfg.BRT_VIOLATOR_RATE || 0));
    // 교실(영아·어린이·청소년 — quiet)에는 과속·중앙선 앞지르기·바짝 붙기 차를 내지 않는다 — 아이 앞에서 급제동으로도 못 서는 차가 생긴다(v0.10.36 검증에서 잡힘)
    if (self.quiet && (car.trait === 'speeder' || car.trait === 'clpass' || car.trait === 'tailgate' || car.trait === 'uturn')) car.trait = null;
    if (car.trait === 'speeder') { car.cruise = 20.5 + rng() * 2.5; car.speedK *= 1.25; }   // ⑬ 과속 습관: 시내 약 74~83km/h(게임 설계값 — 제한 50 + 20 을 확실히 넘어야 목격으로 잡힌다)
    if (car.trait === 'tailgate') car.cruise *= 1.15;                                     // ⑲ 안전거리 미확보 습관: 조금 빨리 가며 앞차에 붙는다
    // 시내 도로에서도 **대형승합·화물은 오른쪽 차로군**으로 간다(시행규칙 별표9 — 편도 3차로 이상 일반도로).
    // 전에는 버스도 2차로에 고정돼 편도 4차로 반포대로 가운데를 달렸다 — 정류장은 오른쪽에 있는데 눈에 어색했다.
    car.rightGroup = (type === 'bus' || type === 'truck' || car.isCargo);
    // 거치대(내비게이션 지도) — 적법. 손에 든 휴대전화(phone 습관)와 가려 보게 한다
    // (소유자: 「거치대를 사용한다면 별문제가 없지만 스마트폰을 들고 문자나 카톡을 보거나 만진 경우에도 해당」)
    car.mount = opts.mount !== undefined ? !!opts.mount : (car.trait !== 'phone' && type !== 'bus' && type !== 'truck' && type !== 'moto' && type !== 'bike' && type !== 'pm' && rng() < 0.3);
    // 이륜차·자전거: 바깥 차로, 자전거는 느리게. 일부는 보도로 올라가 달린다(edgeRider → 이륜차 '보도 통행', 자전거 '보도 주행' 위반 소재)
    car.isMoto = type === 'moto'; car.isBike = type === 'bike'; car.isPM = type === 'pm';
    if (car.isMoto || car.isBike || car.isPM) {
      car.laneIdx = 1; car.trait = null; car.noSignalViolator = false;
      // **맨 우측 차로로 간다**(제13조③ · 시행규칙 별표9) — 소유자 「킥보드는 도로의 맨 우측 즉 오토바이 이륜차처럼 다녀야 한다」.
      // 전에는 laneIdx 1(=2차로)에 고정돼 편도 4차로 반포대로에서 가운데를 달렸다. 실제 차로 수는 도로마다 달라서
      // 숫자를 여기서 못 박지 않고 rightLane 표만 달아 두고, 도로에 들어갈 때마다 그 도로의 맨 오른쪽으로 잡는다(drive).
      car.rightLane = true;
      // 신호위반 성향: 이륜차·자전거·PM 도 **차마**여서 신호를 지켜야 한다. 전에는 자전거·PM 의 violator 를 꺼 버려
      // 적색을 그냥 지나가는 장면이 아예 없었다 — 소유자 「킥보드 이륜차 오토바이 신호위반도 단속항목에 있어야 한다」.
      car.sigRunner = rng() < (cfg.TWOW_SIGNAL_RATE || 0.22);
      // 🏍 위반한 이륜차의 일부는 **정차 요구에 불응하고 달아난다**(현장에서 흔한 일이다).
      //  추격하지 않는 것이 원칙(등급 C)이고, 채증 → 발생보고로 처리한다. 값은 게임 설계값이다.
      car.refuser = (type === 'moto') && rng() < (cfg.MOTO_REFUSE_RATE || 0.35);
      // 보도 통행은 드물게(대부분 차도 우측). 아래 두 줄이 주석에 먹혀 있어서 edgeOff·edgeT 가 undefined 였고,
      // 그 값이 계산에 섞여 이륜차·자전거·PM 의 heading 과 좌표가 NaN 이 됐다(차가 사라지거나 화면이 검게 나오던 원인).
      // 자전거는 보도로 올리지 않는다 — 소유자(현장): 「자전거 보도 주행은 잘 단속하지 않는다. 대신 이륜차·자전거는 맨 우측 차로로 다녀야 한다」(v0.10.11).
      //   자전거는 차로에서 차량 신호를 따른다(rightLane). 보도 통행은 이륜차(14%)·개인형 이동장치(26%)만 남긴다(단속 소재).
      car.edgeRider = car.isBike ? false : rng() < (car.isPM ? 0.26 : 0.14);
      car.edgeOff = car.edgeRider ? 5.4 : 0;
      car.edgeT = rng() * 5;
      car.crossRider = (car.isBike || car.isPM) && rng() < 0.28;   // 일부만 타고 건넌다(위반) — 대부분은 내려서 끌고 걷는다(제13조의2 제6항)
      if (car.isBike) { car.cruise = 5.5; car.speedK = 0.6; car.violator = false; }
      else if (car.isPM) { car.cruise = 6.2; car.speedK = 0.7; car.violator = false; car.pmHelmet = opts.pmHelmet !== undefined ? !!opts.pmHelmet : rng() < 0.35; car.pmTwo = opts.pmTwo !== undefined ? !!opts.pmTwo : rng() < 0.22; car.pmT = rng() * 4; }   // 개인형 이동장치: 헬멧 착용 35%, 2인 탑승 22%
      else if (car.violator) car.pedViolator = false;
    }
    // 수배차량(절도·강도 등 중대 사건): 아주 드물게. 겉으로는 표시가 없고 무전 조회(📡)로만 드러난다 → 등급 A(적극 대응)
    // 🌆 오픈 순찰에서는 수배 차량이 조금 더 자주 섞인다(wantedBoost) — 📡 조회로 드러나고 그때부터 추격이 정당해진다(v0.7.9 규칙 그대로)
    car.wanted = opts.wanted !== undefined ? !!opts.wanted : (!car.isMoto && !car.isBike && !car.isPM && !car.isBus && rng() < 0.02 * (self.wantedBoost || 1));
    var twoW = car.isMoto || car.isBike || car.isPM;
    // 승용·소형 승합·픽업은 유리를 반투명으로 따로 그리고 운전자를 태운다 — 손에 든 휴대전화와 거치대를 밖에서 보고 가려야 한다
    var patrol = TG.PatrolCar && TG.PatrolCar.kindOf(type);   // (v0.10.194) 순찰차(후미 안전조치 차)는 새 모형 — 유리가 짙어 운전자를 태우지 않는다
    var see = !twoW && type !== 'bus' && type !== 'truck' && !patrol;
    var mesh = patrol ? TG.PatrolCar.build(patrol) : new THREE.Mesh(TG.vehmesh.build(type, color, false, twoW ? { noRider: true, helmet: car.pmHelmet, two: car.pmTwo } : (see ? { noGlass: true } : null)), bodyMat); mesh.castShadow = true;
    var g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(mesh);
    if (TG.tex.contactShadow) g.add(TG.tex.contactShadow(T.w * (twoW ? 1.6 : 1.42), T.l * 1.14, twoW ? 0.40 : 0.60));   // 🌑 차 밑 접촉 그림자 — 없으면 차가 떠 보인다
    if (!twoW && car.trait !== 'nolight') {   // 💡 전조등(앞) · 미등(뒤) — 밤에만 보인다
      for (var ls = -1; ls <= 1; ls += 2) {
        var LMP = patrol ? TG.PatrolCar.lamps(type) : TG.CarBody && TG.CarBody.has(type) ? TG.CarBody.lamps(type) : null;   // (v0.10.191) 새 차체는 앞뒤가 둥글어 등 자리를 곡면에서 받는다
        var hl = new THREE.Mesh(lampGeo, headLampMat); if (LMP) hl.position.set(ls * LMP.head[0], LMP.head[1], LMP.head[2]); else hl.position.set(ls * T.w * 0.33, 0.66, T.l / 2 + 0.02); g.add(hl);
        var hf = new THREE.Sprite(headFlareMat); hf.scale.set(1.3, 0.8, 1); hf.position.set(hl.position.x, hl.position.y, hl.position.z + 0.10); g.add(hf);
        var tl = new THREE.Mesh(lampGeo, tailLampMat); if (LMP) tl.position.set(ls * LMP.tail[0], LMP.tail[1], LMP.tail[2]); else tl.position.set(ls * T.w * 0.36, 0.78, -T.l / 2 - 0.02); tl.rotation.y = Math.PI; g.add(tl);
      }
    }
    if (!twoW) {   // 제동등 둘(한 묶음 — 켜고 끄기는 visible 하나로)
      var bg = new THREE.Group();
      for (var bs2 = -1; bs2 <= 1; bs2 += 2) { var bl = new THREE.Mesh(brakeGeo, brakeLampMat); if (patrol || (TG.CarBody && TG.CarBody.has(type))) { var BLP = (patrol ? TG.PatrolCar : TG.CarBody).lamps(type).tail; bl.position.set(bs2 * BLP[0], BLP[1], BLP[2] - 0.01); } else bl.position.set(bs2 * T.w * 0.36, 0.80, -T.l / 2 - 0.03); bl.rotation.y = Math.PI; bg.add(bl); }
      if (!patrol && TG.CarBody && TG.CarBody.has(type) && TG.CarBody.top) { var tq = TG.CarBody.top(type), tp = new THREE.Mesh(brakeGeo, brakeLampMat); tp.scale.set(0.76, 0.22, 1); tp.position.set(0, tq[0], tq[1]); tp.rotation.set(tq[2], Math.PI, 0, 'YXZ'); bg.add(tp); }   // 뒷유리 위 가운데 제동등(v0.10.224)
      bg.visible = false; g.add(bg); car.brakeGroup = bg;
    }
    if (see) {
      var gm = new THREE.Mesh(TG.vehmesh.glass(type), car.trait === 'tint' ? tintMat : glassMat); g.add(gm); car.glassMesh = gm;   // 확대 보기 창 장면에서 잠깐 걷는다(v0.10.51)
      var dv = new THREE.Mesh(TG.vehmesh.driver(type, car.trait === 'phone' ? 'phone' : 'wheel', TG.pick(rng, DRV_SHIRT), TG.pick(rng, DRV_SKIN), TG.pick(rng, DRV_HAIR), car.trait === 'nobelt'), bodyMat);
      g.add(dv); car.driverMesh = dv;
      var LY = TG.vehmesh.layout(T), EY = LY.eye;
      if (car.trait === 'phone') {          // 손에 든 휴대전화 — 고개를 숙이고 화면(말풍선)을 본다. 창 높이라 밖에서 보인다
        // 얼굴 앞(눈 12cm 아래 · 30cm 앞)에 들고 화면을 눈 쪽으로 기울인다 — 핸들 아래로 내리면 창 너머로 안 보인다
        var hp = new THREE.Group(); hp.position.set(EY.x - 0.04, EY.y - 0.12, EY.z + 0.30); hp.rotation.x = 0.4;
        hp.add(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.19, 0.014), phoneBodyMat));   // 실제보다 조금 크게 — 창 너머로 알아봐야 한다
        var hs = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.175), screenChatMat); hs.position.z = -0.009; hs.rotation.y = Math.PI; hp.add(hs);
        var hg = new THREE.Sprite(phoneGlowMat); hg.scale.set(0.34, 0.34, 1); hg.position.z = -0.03; hp.add(hg);
        g.add(hp); car.phoneMesh = hp; car.phoneY = hp.position.y;
      } else if (car.mount) {               // 거치대에 꽂은 휴대전화(지도 안내) — 앞유리 밑, 대시보드 위
        var mp = new THREE.Group(); mp.position.set(0.10, T.belt + 0.12, LY.wsBase - 0.22); mp.rotation.x = 0.2;
        var marm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.03), phoneBodyMat); marm.position.y = -0.08; mp.add(marm);
        mp.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.014), phoneBodyMat));
        var ms = new THREE.Mesh(new THREE.PlaneGeometry(0.145, 0.078), screenMapMat); ms.position.z = -0.009; ms.rotation.y = Math.PI; mp.add(ms);
        var mg = new THREE.Sprite(phoneGlowMat); mg.scale.set(0.30, 0.30, 1); mg.position.z = -0.03; mp.add(mg);
        g.add(mp); car.mountMesh = mp;
      }
    }
    // 이륜차·자전거·킥보드 탑승자: 사람 리그(얼굴·머리카락·헬멧)를 태운다. 정지 자세라 매 프레임 계산이 없다.
    if (twoW && TG.Character && TG.Character.pose) {
      var SHIRTS2 = [0xd94f4f, 0x3b6fd1, 0x2fa36b, 0xe0b84a, 0x8b5cc7, 0x2b2f38, 0xf08a5d], PANTS2 = [0x2b3140, 0x4a4a4a, 0x1f2e4a, 0x6b5a48];
      var rideY = car.isPM ? T.wheelR + 0.09 : car.isMoto ? -0.22 : 0.02, rideZ = car.isPM ? 0.02 : car.isMoto ? -0.34 : -0.50;
      var hel = car.isPM ? (car.pmHelmet ? 0xf2f2f2 : 0) : car.isMoto ? 0xf2f2f2 : (rng() < 0.5 ? 0xf3c418 : 0);
      var riders = 1 + (car.isPM && car.pmTwo ? 1 : 0);
      car.riders = [];
      for (var rr = 0; rr < riders; rr++) {
        var rg = TG.Character.build('civilian', { shirt: TG.pick(rng, SHIRTS2), pants: TG.pick(rng, PANTS2), helmet: hel || undefined });
        TG.Character.pose(rg, car.isPM ? 'stand' : 'ride');
        rg.group.position.set(0, rideY, rideZ - rr * 0.42); car.rideY = rideY; car.rideZ = rideZ;
        rg.group.scale.setScalar(car.isPM ? 0.95 : 1.0);
        if (rr > 0) { rg.joints.shL.rotation.x = -0.2; rg.joints.shR.rotation.x = -0.2; if (rg.glb) TG.Humans.sync(rg); }   // 뒷사람은 팔을 내린다(2인 탑승)
        g.add(rg.group); car.riders.push(rg);
      }
    }
    if (patrol) car.patrolBar = mesh.userData.bar;
    var round = patrol || (TG.CarBody && TG.CarBody.has(type)) ? (patrol ? TG.PatrolCar : TG.CarBody).lamps(type) : null;   // (v0.10.198) 둥근 새 차체에서는 네모 제동등·깜빡이가 범퍼 밖에 떠 보였다 — 등 자리에 붙인다
    var bl = round && !patrol ? new THREE.Object3D() : new THREE.Mesh(new THREE.BoxGeometry(T.w * 0.8, patrol ? 0.05 : 0.14, 0.06), brakeMat); bl.position.set(0, patrol ? TG.PatrolCar.lamps(type).tail[1] : T.pts[1][1] * 0.82 + 0.08, -T.l / 2 - 0.03); bl.visible = false; g.add(bl); car.brakeLamp = bl;
    var sp = new THREE.Sprite(markerMat); sp.scale.set(1.6, 1.6, 1); sp.position.set(0, (T.bus ? 4.2 : 3.2), 0); sp.visible = false; g.add(sp); car.marker = sp;
    // 방향지시등(앞뒤 모서리, 주황) — +x 가 차 왼쪽
    var hy2 = T.pts[1][1] * 0.82 + 0.08; car.blinkL = []; car.blinkR = [];
    [[1, T.l / 2 + 0.02], [1, -T.l / 2 - 0.02], [-1, T.l / 2 + 0.02], [-1, -T.l / 2 - 0.02]].forEach(function (bp) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.05), blinkMat); if (round) { var rl = bp[1] > 0 ? round.head : round.tail; b.scale.set(0.8, 0.9, 1); b.position.set(bp[0] * rl[0], rl[1] + (bp[1] > 0 ? 0 : -0.1), rl[2] - (patrol && bp[1] > 0 ? 0.24 : 0)); } else b.position.set(bp[0] * T.w * 0.40, hy2 + 0.06, bp[1]); b.visible = false; g.add(b); (bp[0] > 0 ? car.blinkL : car.blinkR).push(b);
    });
    // 🚑 긴급차량 경광등 — 지붕 받침 위 적·청 램프(경찰차와 같은 자리). 현장에 서 있는 동안 깜빡인다.
    if (T.emer) {
      car.beacon = [];
      [[-0.30, 0xff2a20], [0.30, 0x2a6cff]].forEach(function (bp) {
        var lm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.30),
          new THREE.MeshBasicMaterial({ color: bp[1] }));
        lm.position.set(bp[0], TG.vehmesh.roofY(T) + 0.12, -T.l * 0.04);
        lm.visible = false; g.add(lm); car.beacon.push(lm);
      });
    }
    // 습관 소품: 휴대전화(운전석 머리 옆, 밝은 화면) / 반려동물(운전석 창가, 갈색)
    if (car.trait === 'phone' && !see) { var ph = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.09), phoneMat); ph.position.set(T.w * 0.30, T.belt + 0.30, T.l * 0.06); ph.rotation.z = 0.3; g.add(ph); }
    // 트럭 짐칸의 상자(고정 안 됨 → 흘린다) / 버스 열린 문 + 문가에 선 승객
    if (car.trait === 'cargo') { car.cargoBoxes = []; for (var cb = 0; cb < 3; cb++) { var bx = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), cargoMat); bx.position.set((cb - 1) * 0.6, T.belt + 0.55, -T.l * 0.12 - cb * 1.1); g.add(bx); car.cargoBoxes.push(bx); } }
    if (car.trait === 'door') { var dr = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 1.0), doorMat); dr.position.set(-T.w / 2 - 0.55, 1.5, T.l * 0.30); dr.rotation.y = -1.2; g.add(dr); var ps = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.6, 0.3), pasMat); ps.position.set(-T.w / 2 + 0.05, 1.3, T.l * 0.30); g.add(ps); }
    if (car.trait === 'animal') { var dg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.24), dogMat); dg.position.set(T.w * 0.40, T.belt + 0.22, T.l * 0.10); g.add(dg); var dh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.12), dogMat); dh.position.set(T.w * 0.44, T.belt + 0.34, T.l * 0.19); g.add(dh); }
    g.position.set(x, 0, z); g.rotation.y = heading; g.userData.car = car; scene.add(g); car.mesh = g;
    cars.push(car);
    return car;
  }
  function spawn(opts) {
    opts = opts || {};
    var pl = self.player, T = self.terrain;
    if (!opts.at && !opts.atLink && !opts.type) { var fd = hwFeed(); if (fd) { opts = Object.assign({}, opts, { atLink: fd, hwFeed: true }); } }   // 고속도로 현장 뒤로는 차가 계속 온다(v0.10.199) — 전체 대수는 그대로
    for (var attempt = 0; attempt < 14; attempt++) {
      var onLink = pl && T && (city.frameAt(pl.pos.x, pl.pos.z, pl.heading).kind === 'link');
      var useLink = T && !opts.at && !opts.atLink && (onLink ? rng() < 0.85 : rng() < 0.12), car;
      if (opts.atLink || useLink) {
        var L, i, dirA;
        if (opts.atLink) { L = opts.atLink.link; i = opts.atLink.i; dirA = opts.atLink.dirA; }
        else { L = TG.pick(rng, [T.ring, T.ring, T.ring, T.ring, TG.pick(rng, T.conns), TG.pick(rng, T.conns)]); i = Math.floor(rng() * L.N); dirA = L.oneWay ? true : rng() < 0.5; if (!L.closed && (i < 12 || i > L.N - 14)) continue; }
        var p = L.P(i), type = opts.type || TG.pick(rng, L.kind === 'highway' ? HW_TYPES : CITY_TYPES); if ((type === 'bike' || type === 'moto' || type === 'pm') && !opts.type) type = 'sedan';   // 고속도로·연결로(고속도로등)에는 이륜차·자전거·PM 을 놓지 않는다 — 도로교통법 제63조
        var lane = 0, sgn = dirA ? 1 : -1, heading = Math.atan2(p.tx * sgn, p.tz * sgn), isBus = type === 'bus';
        var nHW = self.terrain.laneOffsets(L.pts[0]).length;
        var isCargoT = type === 'truck' || type === 'pickup', busP = busOnPt(L, p), busPhys = busPt(L, p);   // (v0.10.144) 그 자리에 전용차로가 있는가 · (v0.10.146) busP = 지금 시행 중 / busPhys = 그려진 자리
        var lvRoll = opts.laneViolator !== undefined ? !!opts.laneViolator : ((isBus || isCargoT) && !busPhys && rng() < cfg.LANE_VIOLATOR_RATE);
        if (L.kind === 'highway') lane = (opts.lane !== undefined) ? opts.lane
          : (isBus || isCargoT) ? (busP ? (isBus ? 0 : 1 + Math.floor(rng() * Math.max(1, nHW - 1))) : cargoLane({ laneViolator: lvRoll }, nHW))   // 지정차로(별표9) · 전용차로 있는 경부는 버스만 1차로
          : (rng() < cfg.BUSLANE_VIOLATOR_RATE && busP ? 0 : 1 + Math.floor(rng() * 2));
        if (L.kind === 'highway' && opts.lane === undefined) lane = hwOpenLane(L, dirA, i, lane);   // 막은 차로 위에서는 나타나지 않는다(v0.10.199)
        var offs = T.laneOffsets(p), off = offs[Math.min(lane, offs.length - 1)], x = p.x + p.rx * off * sgn, z = p.z + p.rz * off * sgn;
        if (pl && !opts.atLink) { var dist = Math.hypot(x - pl.pos.x, z - pl.pos.z); if (dist < cfg.SPAWN_MIN || dist > cfg.SPAWN_MAX * 3.2) continue; var pfl = pl.forward(), ahl = (x - pl.pos.x) * pfl[0] + (z - pl.pos.z) * pfl[1]; if (ahl > 0 && dist < 140 && Math.abs((x - pl.pos.x) * -pfl[1] + (z - pl.pos.z) * pfl[0]) < dist * 0.9) continue; }   // 플레이어 앞 시야(140m) 안에서 불쑥 나타나지 않게
        if (tooClose(x, z)) continue;
        car = makeCar(type, x, z, heading, { violator: opts.violator, straight: opts.straight, cruise: opts.cruise, busLaneViolator: lane === 0 && !isBus && busP, stayRing: opts.stayRing, trait: opts.trait, noLicense: opts.noLicense, laneViolator: lvRoll, mount: opts.mount });
        car.route = { link: L, dirA: dirA, i: i, lane: lane, lanePrev: null };
        if (opts.hwFeed) car.hwFeed = true;
        appendLink(car, 30);
        car.v = opts.v !== undefined ? opts.v : cruiseFor(car, p.kind) * 0.8;
        return car;
      }
      var gi = TG.irange(rng, 0, city.xs.length - 1), gj = TG.irange(rng, 0, city.zs.length - 1), d = TG.irange(rng, 0, 3);
      // 큰 지도(블록 한 변이 수백 m~1.5km · 서초구 1:1 전역): 아무 구간이나 고르면 거의 늘 플레이어에서 멀어 스폰이 전부 실패했다(차 0대 — 실측).
      //  플레이어 가까운 교차로를 고른다. 작은 지도는 종전 그대로(판이 같게).
      if (pl && !opts.at && bigMap) { gi = TG.clamp(city.nearestIdx(city.xs, pl.pos.x) + TG.irange(rng, -1, 1), 0, city.xs.length - 1); gj = TG.clamp(city.nearestIdx(city.zs, pl.pos.z) + TG.irange(rng, -1, 1), 0, city.zs.length - 1); }
      var N = city.nodes[gi][gj], N2 = city.nodeFrom(N, d);
      if (!N2 && !opts.at) continue;
      var laneIdx = opts.laneIdx !== undefined ? opts.laneIdx : TG.irange(rng, 0, city.lanesOf(city.roadOf(city.nodes[gi][gj], d).axis, city.roadOf(city.nodes[gi][gj], d).idx) - 1);
      var rdS = city.roadOf(N, d), la = city.laneOff(rdS.axis, rdS.idx, laneIdx);
      var f = TG.DIR_VEC[d], r = [-f[1], f[0]], u = opts.u !== undefined ? opts.u : 0.2 + rng() * 0.6, gx, gz;
      if (pl && !opts.at && opts.u === undefined && N2) {   // 긴 구간: 플레이어 자리에서 45~130m 앞·뒤로
        var sgx = N2.x - N.x, sgz = N2.z - N.z, sgL = Math.hypot(sgx, sgz) || 1;
        if (sgL > 300) { var tp = ((pl.pos.x - N.x) * sgx + (pl.pos.z - N.z) * sgz) / (sgL * sgL), off = (cfg.SPAWN_MIN + 5 + rng() * (cfg.SPAWN_MAX - cfg.SPAWN_MIN - 10)) * (rng() < 0.5 ? -1 : 1); u = TG.clamp(tp + off / sgL, 0.04, 0.96); }
      }
      if (opts.at) { gx = opts.at.x; gz = opts.at.z; d = opts.at.d; N = opts.at.node; N2 = city.nodeFrom(N, d); f = TG.DIR_VEC[d]; if (!N2) return null; }
      else { gx = N.x + (N2.x - N.x) * u + r[0] * la; gz = N.z + (N2.z - N.z) * u + r[1] * la; }
      if (pl && !opts.at) {
        var dist2 = Math.hypot(gx - pl.pos.x, gz - pl.pos.z);
        if (dist2 < cfg.SPAWN_MIN || dist2 > cfg.SPAWN_MAX) continue;
        var pf = pl.forward(), ahead = (gx - pl.pos.x) * pf[0] + (gz - pl.pos.z) * pf[1];
        if (ahead > 0 && dist2 < 60 && Math.abs((gx - pl.pos.x) * -pf[1] + (gz - pl.pos.z) * pf[0]) < 8) continue;
      }
      if (!(opts.at && opts.pack) && tooClose(gx, gz)) continue;   // pack = 보여주기에서 나란히 선 차(v0.10.169)
      var ctype = opts.type || TG.pick(rng, CITY_TYPES);
      // 🚌 버스가 아닌 차는 전용차로(1차로)에 새로 만들지 않는다 — 옆 차로로 놓는다
      if (!opts.at && opts.laneIdx === undefined && laneIdx === 0 && ctype !== 'bus' && !opts.brtViol && city.brtAt && city.lanesOf(rdS.axis, rdS.idx) >= 2 && city.brtAt(rdS.axis, rdS.idx, rdS.axis === 'v' ? gz : gx)) {
        var dl1 = city.laneOff(rdS.axis, rdS.idx, 1) - la; gx += r[0] * dl1; gz += r[1] * dl1; laneIdx = 1;
        if (tooClose(gx, gz)) continue;
      }
      car = makeCar(ctype, gx, gz, TG.DIR_HEADING[d], { violator: opts.violator, pedViolator: opts.pedViolator, straight: opts.straight, cruise: opts.cruise, wantsExit: opts.wantsExit, laneIdx: laneIdx, trait: opts.trait, noLicense: opts.noLicense, color: opts.color, mount: opts.mount, pmHelmet: opts.pmHelmet, pmTwo: opts.pmTwo });
      if (opts.at && opts.laneIdx === undefined) { var lf = city.laneFrame(gx, gz, TG.DIR_HEADING[d]); car.laneIdx = lf.lateral > 4 ? 1 : 0; }
      if (opts.turn) car.forceTurn = opts.turn;
      car.path.push(approachPoint(car, N2, d));
      car.lastNode = N2; car.lastDir = d;
      extend(car); extend(car);
      car.v = opts.v !== undefined ? opts.v : car.cruise * 0.8;
      return car;
    }
    return null;
  }
  // 내려서 끌기(자전거·PM 이 횡단보도를 건널 때): 탑승자를 기계 옆에 세우고 걷는 자세로 바꾼다. 다시 타면 원래 자세로.
  function setPush(car, on) {
    if (!car.riders || !car.riders.length || !!car.pushing === !!on) return;
    car.pushing = !!on;
    for (var pi = 0; pi < car.riders.length; pi++) {
      var rg = car.riders[pi];
      TG.Character.pose(rg, on ? 'stand' : (car.isPM ? 'stand' : 'ride'));
      if (on) rg.group.position.set(0.62, 0.02, -0.1 - pi * 0.45);                                  // 기계 왼쪽(차 국소 +x)에 서서 끌고 간다
      else rg.group.position.set(0, car.rideY || 0, (car.rideZ || 0) - pi * 0.42);
    }
  }
  function tooClose(x, z) { for (var c = 0; c < cars.length; c++) if (Math.hypot(cars[c].pos.x - x, cars[c].pos.z - z) < 12) return true; return false; }
  function remove(car) { scene.remove(car.mesh); var k = cars.indexOf(car); if (k >= 0) cars.splice(k, 1); }
  function forwardOf(car) { return [Math.sin(car.heading), Math.cos(car.heading)]; }

  // 넓은 시내 도로에서 좁은 길로 폭이 줄어드는 구간(90m)을 다 지났는가 — 지금 자리와 14m 뒤(순찰차 설 자리)의 오른쪽 여유로 본다
  function narrowed(car, fx, fz) {
    for (var b = 0; b <= 14; b += 7) { var f = city.frameAt(car.pos.x - fx * b, car.pos.z - fz * b, car.heading); if (f.kind === 'grid' || (f.kind === 'link' && f.half - f.shoulder > (f.oneWay ? 2.6 : 1.9))) return false; }
    return true;
  }
  function leadOf(car, fx, fz) {
    var best = null, bestAlong = 1e9, rx = -fz, rz = fx;
    function consider(o, olen, ov, oheadDot) {
      var dx = o.pos.x - car.pos.x, dz = o.pos.z - car.pos.z, along = dx * fx + dz * fz, lat = dx * rx + dz * rz;
      if (along <= 0 || along > 60 || Math.abs(lat) > 2.2) return;
      if (oheadDot < 0.3 && ov > 1) return;
      if (along < bestAlong) { bestAlong = along; best = { along: along, len: olen, v: ov }; }
    }
    for (var i = 0; i < cars.length; i++) { var o = cars[i]; if (o === car || o === car.ignore) continue; var of = forwardOf(o); consider(o, o.len, o.v, of[0] * fx + of[1] * fz); }
    if (car.pilot) return best;
    var pl = self.player;
    if (pl) { var pf = pl.forward(); consider(pl, pl.len, Math.max(0, pl.vF), pf[0] * fx + pf[1] * fz); }
    var pk0 = self.parkedCar;   // (v0.10.164) 내려서 걸을 때 세워 둔 순찰차
    if (pk0 && pk0 !== pl) { var kf = pk0.forward(); consider(pk0, pk0.len, 0, kf[0] * fx + kf[1] * fz); }
    return best;
  }
  // 🛣 (v0.10.164) 좌회전 포켓 구간(정지선 −3 ~ 포켓 끝 +12m · 그 방향 반쪽)에 달리지 않는 차·멈춘 순찰차·차로 차단·사고 구간이 있는가
  //  (독립 검수) 그 방향 차도(중앙선 ~ 연석 바깥 0.8m) 안만 본다 — 보도·옆 길의 것은 상관없다. 타고 있는 순찰차는 **바깥 접근 차로 가운데보다 0.5m 넘게 오른쪽(갓길)** 에 멈췄을 때만(차로에서 신호 대기하는 것은 다른 차와 같다) ·
  //   내려서 걸을 때는 세워 둔 순찰차(traffic.parkedCar)를 본다. 한 번 막히면 6초는 막힌 채로(가다 서다 하는 차 때문에 접근로 전체가 번갈아 바뀌지 않게).
  var pkBlk = { t: -1, m: {}, until: {} };
  function pkBlocked(node, d, PK) {
    if (pkBlk.t !== self.time) { pkBlk.t = self.time; pkBlk.m = {}; }
    var key = node.i + ',' + node.j + ',' + d; if (pkBlk.m[key] !== undefined) return pkBlk.m[key];
    var f = TG.DIR_VEC[d], r = [-f[1], f[0]], sd = city.stopDist(node, d), zl = PK.st + PK.tp + 12, b = false;
    var half = city.halfOf(PK.axis, PK.idx), outer = city.pocketOff(PK, PK.A - 1) + 0.5;
    var latOf = function (px, pz) { var al = (node.x - px) * f[0] + (node.z - pz) * f[1] - sd, la = (px - node.x) * r[0] + (pz - node.z) * r[1]; return (al > -3 && al < zl && la > 0 && la < half + 0.8) ? la : null; };
    for (var i = 0; i < cars.length && !b; i++) { var o = cars[i]; if (o.mode !== 'drive' && o.mode !== 'release' && latOf(o.pos.x, o.pos.z) !== null) b = true; }
    var pl = self.player, pc = self.parkedCar;
    if (!b && pc && latOf(pc.pos.x, pc.pos.z) !== null) b = true;
    if (!b && !pc && pl && pl.vF !== undefined && Math.abs(pl.vF) < 1) { var lp = latOf(pl.pos.x, pl.pos.z); if (lp !== null && lp > outer) b = true; }
    var C = self.control;
    if (!b && C && C.closed) for (var c = 0; c < C.closed.length && !b; c++) if (C.closed[c].node === node && C.closed[c].d === d) b = true;
    if (!b && C && C.zones) for (var zq = 0; zq < C.zones.length && !b; zq++) { var Z = C.zones[zq]; if (Z.d !== d || Z.axis !== PK.axis || Z.idx !== PK.idx) continue;
      var za = (node.x - Z.x) * f[0] + (node.z - Z.z) * f[1] - sd; if (za < zl && za + (Z.back || 110) > -3) b = true; }
    if (b) pkBlk.until[key] = self.time + 6; else if ((pkBlk.until[key] || -1) > self.time) b = true;
    pkBlk.m[key] = b; return b;
  }
  city.pocketBlocked = pkBlocked;
  // 대기 구간(정지선 앞 POCKET_STORE)에 든 차는 들어올 때 정한 대로 — 차로 바꾸기 규칙과 옆 이동이 같은 값을 쓴다(독립 검수: 두 곳이 어긋나 한 차로를 더 건너갔다)
  function pkOffFor(car, ap, PK, distStop) {
    if (car.pkAp === ap && distStop < PK.st) return car.pkOff;
    car.pkAp = ap; car.pkOff = pkBlocked(ap.node, ap.d, PK); return car.pkOff;
  }
  function stopProfile(dist, decel) { var d = dist - 1.0; return d <= 0.3 ? 0 : Math.sqrt(2 * decel * d); }
  // 이 접근로의 횡단보도 위에 보행자가 있는가(차도 위, 횡단보도 띠 안)
  function pedOnCrosswalk(ap) {
    var P = self.peds; if (!P) return false;
    var f = TG.DIR_VEC[ap.d], r = [-f[1], f[0]], node = ap.node, cn = city.crossNear(node, ap.d), cf = city.crossFar(node, ap.d), rd = city.roadOf(node, ap.d), half = city.halfOf(rd.axis, rd.idx);
    var list = P.walker ? P.peds.concat([P.walker]) : P.peds;
    for (var i = 0; i < list.length; i++) {
      var p = list[i], dx = p.pos.x - node.x, dz = p.pos.z - node.z, along = dx * f[0] + dz * f[1], lat = dx * r[0] + dz * r[1];
      if (along <= -cn + 0.6 && along >= -cf - 0.6 && Math.abs(lat) <= half - 0.3 && city.onRoad(p.pos.x, p.pos.z)) return true;
    }
    return false;
  }

  // ---------- 고장차량·교통사고 현장 ----------
  // mode 'incident' 인 차는 그 자리에 서서 비상등만 켠다. 삼각대(안전삼각대)·라바콘을 뒤에 놓는다.
  var incidentGroup = null;
  // 세워 둔 차를 그 자리 도로 높이에 얹는다 — 고속도로·연결로는 땅보다 높아, 전에는 사고 차가 노면 아래에 묻혔다(v0.10.198)
  function lift(c, dt) { var T = self.terrain; return (c.lift = T && T.liftAt ? T.liftAt(c.pos.x, c.pos.z, c.y || 0, c.lift, dt) : 0); }   // 🚗 (v0.10.209) 그림만 노면·보도 위로 — car.y(판정)는 그대로
  function settle(c, hint) {
    var f = [Math.sin(c.heading), Math.cos(c.heading)], T = self.terrain, y = 0, p = 0;
    if (T && !city.inGridArea(c.pos.x, c.pos.z)) { var a = T.heightAt(c.pos.x + f[0] * 2, c.pos.z + f[1] * 2, hint), b = T.heightAt(c.pos.x - f[0] * 2, c.pos.z - f[1] * 2, hint); if (isFinite(a) && isFinite(b)) { y = (a + b) / 2; p = -Math.atan2(a - b, 4); } }
    c.y = y; c.pitch = p; c.mesh.position.set(c.pos.x, y + lift(c), c.pos.z); c.mesh.rotation.set(p, c.heading, 0);
  }
  this.settle = settle;
  function onHighway(x, z, h) { var fr = city.frameAt(x, z, h); return !!(fr && fr.kind === 'link' && fr.link && fr.link.kind === 'highway'); }
  // 고속도로 앞쪽 130~200m — 램프가 붙는 자리는 피한다(그 자리에서는 라바콘 줄이 진출입로와 엇갈린다)
  function hwAheadSpot(fr, kind) {
    var L = fr.link, sg = fr.dirA ? 1 : -1, T = self.terrain, offs = T.laneOffsets(L.pts[0]);
    for (var k = 32; k <= 68; k += 6) {
      var i = fr.i + sg * k; if (!L.closed && (i < 20 || i > L.N - 20)) return null;
      if (sg > 0 && L.exitsA.some(function (ex) { var d = Math.abs((((ex.atIndex - i) % L.N) + L.N * 1.5) % L.N - L.N / 2); return d < 26; })) continue;
      var p = L.P(i), off = kind === 'crash' ? offs[offs.length - 1] : T.shoulderOf(p);
      return { x: p.x + p.rx * off * sg, z: p.z + p.rz * off * sg, y: p.y, heading: Math.atan2(p.tx * sg, p.tz * sg) };
    }
    return null;
  }
  this.spawnIncident = function (kind, at) {
    var pl = self.player; if (!pl && !at) return null;
    var spot = at, node = null, d = 0;
    if (!spot) {   // 플레이어 앞 70~110m, 진행 방향 도로의 갓길
      var pf = pl.forward(), dd = 70 + rng() * 40, x = pl.pos.x + pf[0] * dd, z = pl.pos.z + pf[1] * dd;
      var fr = city.frameAt(x, z, pl.heading);
      if (fr.kind === 'link' && fr.link && fr.link.kind === 'highway' && fr.dirA !== undefined) { spot = hwAheadSpot(fr, kind); if (!spot) return null; }   // 🛣 고속도로에서도 난다(v0.10.199) — 더 멀리 앞에
      else if (fr.kind !== 'grid') return null;
    }
    if (!spot) {
      d = TG.headingToDir(pl.heading); var f = TG.DIR_VEC[d], r = [-f[1], f[0]];
      var rd = city.roadOf({ i: fr.idx, j: fr.idx, x: x, z: z }, d);
      // 사고 차량은 **부딪힌 차로 위에서** 시작한다. (v0.10.198) 블랙박스 확인 → 필요하면 사진 → 움직일 수 있으면 바로 가차로(소유자 2026-12-26).
      // 못 움직이는 차만 종전대로 차로를 막고 지킨다 — T-Book 「견인차 도착 전 사고차량은 1개 차로 폐쇄 상태로 보존」
      // 「무리한 갓길 이동 시 2차 사고 + 증거 훼손 위험」. 고장차(broken)는 종전대로 갓길에 세운다.
      var off = kind === 'crash' ? city.laneOff(fr.axis, fr.idx, city.lanesOf(fr.axis, fr.idx) - 1)
                                 : city.shoulderOff(fr.axis, fr.idx) - 0.6;
      spot = { x: fr.axis === 'v' ? fr.center + r[0] * off : x, z: fr.axis === 'h' ? fr.center + r[1] * off : z, heading: TG.DIR_HEADING[d] };
    }
    var made = [];
    function place(type, dx, dz, hd) {
      var c = makeCar(type, spot.x + dx, spot.z + dz, hd, { violator: false, straight: true, trait: null });
      c.mode = 'incident'; c.v = 0; c.cruise = 0; c.speedK = 0; c.path = []; c.route = null; c.lastNode = null;
      settle(c, spot.y); c.incident = { kind: kind, handled: false }; made.push(c); return c;
    }
    var hd0 = spot.heading || 0, fx = Math.sin(hd0), fz = Math.cos(hd0);
    if (kind === 'crash') {
      place('sedan', 0, 0, hd0);
      // 상대 차량: **현장 표식(incident)은 달지 않는다.** 둘 다 달면 무전은 한 대에 걸리고 처리 판정은 다른 대를 보아
      // 안전조치를 다 해도 끝나지 않는다(검증에서 잡았다). 치울 때는 crashPart 로 같이 지운다.
      var other = place('hatch', -fx * 5.4 * 0.9 + 0.9, -fz * 5.4 * 0.9 + 0.9, hd0 + 0.35);
      other.incident = null; other.crashPart = true; other.crashOf = made[0];
      // 블랙박스가 있는가 · 움직일 수 있는가(비율은 게임 설계값). 연습·보여주기는 at.bb / at.canMove 로 정해 준다.
      var ci = made[0].incident; ci.bb = at && at.bb !== undefined ? !!at.bb : Math.random() < 0.7;
      ci.canMove = at && at.canMove !== undefined ? !!at.canMove : !(city.inGridArea(spot.x, spot.z) || onHighway(spot.x, spot.z, spot.heading || 0)) || Math.random() < 0.65;   // 차로가 하나뿐인 연결로에서는 막을 옆 차로가 없어 옮길 수 있는 사고만 낸다(고속도로는 v0.10.199 부터 라바콘으로 막는다)
      ci.cant = Math.floor(Math.random() * 3);
    }
    else place(rng() < 0.3 ? 'truck' : 'sedan', 0, 0, hd0);
    // 안전삼각대 + 라바콘(뒤 10m·18m)
    if (!incidentGroup) { incidentGroup = new THREE.Group(); scene.add(incidentGroup); }
    var gb = new TG.GeoBuilder();
    // (v0.10.198) 안전삼각대는 이름대로 세모 — 종전은 네모 문틀 모양이었다
    gb.box(0, 0.03, 0, 0.5, 0.05, 0.16, 0x2a2e33, {});
    [[[-0.34, 0.1], [0.34, 0.1]], [[0.34, 0.1], [0, 0.68]], [[0, 0.68], [-0.34, 0.1]]].forEach(function (e) {
      var a = e[0], b = e[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * 0.045, ny = (b[0] - a[0]) / L * 0.045;
      var A = [a[0] + nx, a[1] + ny], B = [b[0] + nx, b[1] + ny], C2 = [b[0] - nx, b[1] - ny], D = [a[0] - nx, a[1] - ny];
      gb.quad([D[0], D[1], 0.02], [C2[0], C2[1], 0.02], [B[0], B[1], 0.02], [A[0], A[1], 0.02], [0, 0, 1], 0xe0242a, null);
      gb.quad([A[0], A[1], -0.02], [B[0], B[1], -0.02], [C2[0], C2[1], -0.02], [D[0], D[1], -0.02], [0, 0, -1], 0xe0242a, null);
    });
    var tri = new THREE.Mesh(gb.build(), bodyMat); var c0 = made[0], g0 = function (d) { return (c0.y || 0) + Math.sin(c0.pitch || 0) * d; };   // 고속도로 높이·기울기를 따라
    tri.position.set(spot.x - fx * 11, g0(11), spot.z - fz * 11); tri.rotation.y = hd0; incidentGroup.add(tri);
    for (var k = 1; kind !== 'crash' && k <= 2; k++) {   // 사고 현장의 라바콘은 경찰관이 놓는다(🚧 단추) — 미리 깔지 않는다
      var cb = new TG.GeoBuilder(); cb.cylinder(0, 0, 0, 0.26, 0.06, 0.72, 8, 0xff7a00, true); cb.box(0, 0.02, 0, 0.5, 0.04, 0.5, 0x2a2e33, {}); cb.cylinder(0, 0.34, 0, 0.16, 0.13, 0.1, 8, 0xf2f2f2, false);
      var cone = new THREE.Mesh(cb.build(), bodyMat); cone.position.set(spot.x - fx * (5 + k * 7), g0(5 + k * 7), spot.z - fz * (5 + k * 7)); incidentGroup.add(cone);
    }
    made[0].incident.props = [tri];
    self.onEvent('incident', made[0]);
    return made[0];
  };
  // 후미 안전조치 순찰차 — T-Book 「순찰차를 후방 방패로」 · 소유자 현장 지시 「되도록 후미 안전조치 순찰차가 있어야」.
  // 달리지 않는다(mode 'incident') — 비상등만 켜고 현장 뒤를 지킨다.
  this.spawnBackup = function (at) {
    var c = makeCar('police', at.x, at.z, at.heading, { violator: false, straight: true, trait: null, noLicense: false, mount: false });
    c.mode = 'incident'; c.v = 0; c.cruise = 0; c.speedK = 0; c.path = []; c.route = null; c.lastNode = null;
    c.incident = null; c.backup = true; settle(c, at.y);
    return c;
  };
  // 🚑🚒🛻 현장 출동 차량(v0.10.21) — 📡 무전으로 부르면 실제로 와서 선다.
  //  kind: 'amb' 구급차 · 'fire' 소방차 · 'tow' 견인차. 달리지 않는다(mode 'incident') — 도착한 그림이다.
  //  **경찰이 하는 일을 대신하지 않는다** — 안전조치 판정·점수는 종전 그대로이고, 이 차들은 현장을 채운다.
  this.spawnResponder = function (kind, at) {
    var c = makeCar(kind, at.x, at.z, at.heading, { violator: false, straight: true, trait: null, noLicense: false, mount: false });
    c.mode = 'incident'; c.v = 0; c.cruise = 0; c.speedK = 0; c.path = []; c.route = null; c.lastNode = null;
    c.incident = null; c.backup = true; c.responder = kind; settle(c, at.y);
    return c;
  };
  this.clearIncidents = function () {
    for (var i = cars.length - 1; i >= 0; i--) if (cars[i].incident || cars[i].crashPart || cars[i].backup) remove(cars[i]);
    if (incidentGroup) { scene.remove(incidentGroup); incidentGroup = null; }
  };
  function drive(car, dt) {
    if (car.mode === 'parked') {   // ⑳ 불법 주정차: 운전자 없이 서 있다 — 등 모두 꺼짐 · 목격 화살표만 흔든다
      car.v = 0; car.braking = false; car.brakeLamp.visible = false; if (car.brakeGroup) car.brakeGroup.visible = false;
      if (car.marker.visible) car.marker.position.y = 3.2 + Math.sin(self.time * 4) * 0.2;
      return;
    }
    if (car.mode === 'incident') {   // 현장 차량: 비상등(양쪽 깜빡이)만 켜고 정지
      var on = ((self.time * 1.4) % 1) < 0.5;
      for (var bi3 = 0; bi3 < car.blinkL.length; bi3++) { car.blinkL[bi3].visible = on; car.blinkR[bi3].visible = on; }
      if (car.patrolBar) TG.PatrolCar.flash(car.patrolBar, self.time, true);   // 🚓 서 있는 순찰차도 경광등이 번쩍인다
      if (car.beacon) { var fast = ((self.time * 3.4) % 1) < 0.5; car.beacon[0].visible = fast; car.beacon[1].visible = !fast; }
      car.braking = true; car.brakeLamp.visible = true;
      return;
    }
    var path = car.path;
    while (path.length - car.idx < 6 && (car.route || car.lastNode)) { var before = path.length; extend(car); if (path.length === before) break; }
    var fx = Math.sin(car.heading), fz = Math.cos(car.heading), rx = -fz, rz = fx;
    while (car.idx < path.length - 1) {
      // 정지점은 **도로 방향**으로 지났는지 본다 — 차 방향으로 재면 차로를 옮기느라 비스듬히 선 이륜차가 정지선 4m 앞에서 정지점을 「지난」 것으로 쳐서
      // 적색·긴급차 정지를 그대로 통과했다(v0.10.13 검증에서 찾음).
      var p = path[car.idx], dx = p.x - car.pos.x, dz = p.z - car.pos.z, pf = (p.stop && p.d !== undefined && car.mode === 'drive') ? TG.DIR_VEC[p.d] : null;   // 정차 유도(yield)는 종전대로 차 방향
      var along = pf ? dx * pf[0] + dz * pf[1] : dx * fx + dz * fz;
      if (p.stop ? along < -0.8 : (along < 0.6 || Math.hypot(dx, dz) < 1.2)) { if (p.uarc) uturnCheck(car, p.uarc); car.idx++; } else break;
    }
    if (car.idx > 40) { path.splice(0, car.idx); car.idx = 0; }
    var cur = path[Math.min(car.idx, path.length - 1)], onLink = !!cur.lp;
    if (car.dirLink && car.violation && car.violation.seen) car.dirLink = false;   // 목격되면 끝 — 정차·풀려난 뒤에도 그 길 보통 속도(독립 검수)
    var target = onLink && !car.tutorial && !car.dirLink ? cruiseFor(car, cur.kind) : car.cruise, emergency = false;   // (v0.10.156) 첫 출근 대상 차는 연결로에서도 제 속도(firstshift.js 가 정한다) · (v0.10.160) 감독이 연결로에 놓은 차도 목격될 때까지는 제 속도(director.js placeLink)
    if (car.flee) {
      // 도주 운전: 2~4초 주기로 급가속과 급제동을 번갈아 한다(골목에서 특히 심하다).
      car.fleeT = (car.fleeT || 0) + dt;
      var narrow = !onLink && cur && (city.lanesOf(city.roadOf(car.lastNode || cur.node || city.nodes[0][0], car.lastDir || 0).axis, city.roadOf(car.lastNode || cur.node || city.nodes[0][0], car.lastDir || 0).idx) <= 2);
      var cyc = (car.fleeT % (narrow ? 2.6 : 3.8)) / (narrow ? 2.6 : 3.8);
      car.fleeBrake = cyc > 0.72;                       // 뒤쪽 28% 는 급제동
      target *= car.fleeBrake ? 0.45 : 1.75;
      car.fleeDust = (car.fleeDust || 0) - dt;
      if (self.vfx && car.fleeDust <= 0 && car.v > 3) {
        car.fleeDust = 0.09;
        var ff = forwardOf(car), rr = [-ff[1], ff[0]], back = car.len * 0.5 + 0.2;
        for (var ds = -1; ds <= 1; ds += 2) {           // 뒷바퀴 두 곳에서 흙먼지가 피어오른다(오래 남아 흔적이 된다)
          self.vfx.puff(car.pos.x - ff[0] * back + rr[0] * ds * car.wid * 0.42, 0.18,
                        car.pos.z - ff[1] * back + rr[1] * ds * car.wid * 0.42,
                        -ff[0] * 1.4 + (rng() - 0.5) * 1.2, 0.55 + rng() * 0.5, -ff[1] * 1.4 + (rng() - 0.5) * 1.2,
                        car.fleeBrake ? 3.4 : 2.4, car.fleeBrake ? 2.6 : 1.9);
        }
      }
    }

    for (var t = car.idx; t < Math.min(path.length, car.idx + 12); t++) {
      var q = path[t]; if (q.vmax === undefined) continue;
      var dq = Math.hypot(q.x - car.pos.x, q.z - car.pos.z);
      target = Math.min(target, Math.sqrt(q.vmax * q.vmax + 2 * cfg.AI_DECEL * Math.max(0, dq - 4)));
    }
    var ap = null;
    for (var k = car.idx; k < path.length; k++) if (path[k].stop) { ap = path[k]; break; }
    var pedIgnore = false;
    if (ap) {
      for (var g = 0; g < 3 && ap.maneuver === undefined && car.lastNode; g++) extend(car);
      var f = TG.DIR_VEC[ap.d], distStop = (ap.x - car.pos.x) * f[0] + (ap.z - car.pos.z) * f[1], rightTurn = ap.maneuver === 'R';
      // 멈출 자리는 **앞범퍼**로 잰다(distStop 은 차 중심 기준). 중심으로 재면 차 중심이 정지선 1.3m 앞에 서서
      // 버스(11m)는 앞머리가 횡단보도를 통째로 덮었고, 그 옆구리에 막힌 보행자와 서로 영원히 기다렸다(v0.9.45 검증에서 43~84초 교착).
      var dStopF = distStop - car.len / 2 + 0.8;
      car.cooldown -= dt;
      if (distStop > -0.5 && distStop < 60) {
        // 보호 좌회전 교차로에서 좌회전 차는 **좌회전 화살표**를 따른다(v0.9.49). 직진·우회전은 직진 신호.
        // 실측 현시가 있는 교차로는 그 접근로의 이동류 신호를 따른다(v0.9.50) — 서측 직좌 현시에 동측 차는 선다
        var axS = (ap.d === 0 || ap.d === 2) ? 'v' : 'h', st = signals.moveState(ap.node, ap.d, (ap.maneuver === 'L' || ap.maneuver === 'U') ? 'L' : 'S');
        // **황색 없이 바로 적색**(수동 전환 · 녹색 편집 · 실측 자료 적용으로 신호 시각이 건너뛰었다)을 본 차는 그 교차로에서 위반으로 기록하지 않는다.
        // 진짜 신호기는 황색을 건너뛰지 않는다 — 준법 차가 「신호위반」으로 단속되면 틀린 것을 가르친다(v0.9.51 검증: 적색 37초·123초째에 9m/s 로 통과한 준법 차).
        // 처음 본 신호가 **이미 적색인데 못 설 거리**인 차도 같다 — 정지선 바로 앞에 생겨났거나(스폰) 경로가 늦게 이어진 것이지 운전자가 신호를 무시한 것이 아니다
        // (v0.9.51 검증: 정지선 0.3~3.4m 앞에서 적색 18~131초째에 처음 신호를 본 준법 차 4대가 「신호위반」으로 기록됐다).
        var csNow = car.v > 2 && dStopF - 0.3 < car.v * car.v / (2 * cfg.AI_EMERGENCY);
        if (car.sigSeenNode !== ap.node) { if (st.s === 'red' && csNow) car.noFlagNode = ap.node; }
        else if (car.sigSeenS === 'green' && st.s === 'red') car.noFlagNode = ap.node;
        car.sigSeenNode = ap.node; car.sigSeenS = st.s;
        if (!rightTurn && car.running !== ap.node && (car.violator || car.sigRunner) && car.cooldown <= 0 && st.s === 'red' && st.remain > 2.0 && distStop < 38 && car.mode === 'drive') {
          var lead0 = leadOf(car, fx, fz);
          if (!lead0 || lead0.along > distStop + 2) { car.running = ap.node; car.cooldown = cfg.VIOLATOR_COOLDOWN; }
        }
        if (rightTurn && st.s === 'red') {
          if (car.rorNode !== ap.node) {
            if (dStopF < 3 && car.v < 0.2) { car.rorT = (car.rorT || 0) + dt; if (car.rorT > 1.0) car.rorNode = ap.node; } else car.rorT = 0;
            // 우회전도 적색이면 정지선 앞에서 먼저 선다 — 평상 감속으로 넘치면 급제동한다(검증: 우회전 차가 정지선을 1.5~1.7m 넘어 섰다).
            // 적색이 켜진 순간 급제동으로도 정지선 앞에 못 서는 차는 직진과 같이 멈추지 않는다 — 세우면 횡단보도 위에 선다(검증: 1.3m).
            if (car.rorNode !== ap.node && car.v > 2 && dStopF - 0.3 < car.v * car.v / (2 * cfg.AI_EMERGENCY)) car.rorNode = ap.node;
            if (car.rorNode !== ap.node) { target = Math.min(target, stopProfile(dStopF, cfg.AI_DECEL)); if (dStopF - 1.3 < car.v * car.v / (2 * cfg.AI_DECEL)) emergency = true; }
          }
        } else if (car.running !== ap.node) {
          var canStop = dStopF > car.v * car.v / (2 * cfg.AI_DECEL * 1.25) + 1.5;
          // 적색이 켜진 순간 **급제동으로도 정지선 앞에 못 서는 차**는 멈추지 않고 교차로를 빠져나간다 — 세우면 횡단보도 한가운데 선다
          // (v0.9.46 검증: 적색에 선 차가 앞범퍼를 횡단보도에 걸치고 긴 적색 내내 서 있었다). 설 수는 있지만 평상 감속으로 넘치면 급제동한다.
          // 기준을 0.3m 로 잡는다(1.3m 로 잡으면 정지선에 천천히 다가가는 마지막 몇 m 에서 「못 선다」로 뒤집혀 적색에 들어갔다 — 검증에서 대기 표본이 10분의 1로 줄었다).
          // 앞범퍼가 **이미 정지선을 넘어** 움직이고 있는 차(대열 끝에서 느리게 빠지던 버스 등)도 적색이 돼도 빠져나간다 — 세우면 횡단보도 위에 선다
          // (v0.9.52 검증: 2m/s 미만이라 「못 선다」로 안 잡혀, 정지선을 1.2m 넘은 채 적색 내내 섰다). 정지선 앞에서 기다리던 차(앞범퍼 0.5m 앞)는 그대로 선다.
          var needD = car.v * car.v / 2, cantStop = (car.v > 2 && dStopF - 0.3 < needD / cfg.AI_EMERGENCY) || (car.v > 0.3 && dStopF < 0.1);
          // 검증용 기록: 적색에 「못 서서 진행」한 순간 · 황색에 「진행」을 고른 순간의 [경과초, 속도, 앞범퍼~정지선 m]
          if (st.s === 'red' && cantStop && car.cantStopNode !== ap.node) { car.cantStopNode = ap.node; car.cantStopInfo = [+st.elapsed.toFixed(1), +car.v.toFixed(1), +dStopF.toFixed(1)]; }
          if (st.s === 'yellow' && !canStop && car.yGoNode !== ap.node) { car.yGoNode = ap.node; car.yGoInfo = [+st.elapsed.toFixed(1), +car.v.toFixed(1), +dStopF.toFixed(1)]; }
          if ((st.s === 'red' && !cantStop) || (st.s === 'yellow' && canStop)) {
            target = Math.min(target, stopProfile(dStopF, cfg.AI_DECEL));
            if (dStopF - 1.3 < needD / cfg.AI_DECEL) emergency = true;
          }
        }
        // 경찰관의 수신호(꼬리 끊기)는 신호기보다 우선한다(도로교통법 제5조) — 녹색이어도 정지선 앞에 선다
        if (self.control && self.control.hand.length) {
          for (var hh = 0; hh < self.control.hand.length; hh++) {
            var H = self.control.hand[hh];
            if (H.node === ap.node && H.d === ap.d) target = Math.min(target, stopProfile(dStopF, cfg.AI_DECEL));
          }
        }
        // 🚨 긴급자동차 접근(도로교통법 제29조 제4항): 교차로나 그 부근에서 긴급자동차가 접근하면 **교차로를 피하여 일시정지**한다.
        //  main 이 control.emerg = {node, d} 를 채운다(사이렌 + 112 코드0·1 출동 또는 추격 중일 때만). 들은 뒤 0.8초에 반응하고,
        //  **설 수 있는 차만** 정지선 앞에 선다 — 이미 정지선을 넘었거나 급제동으로도 못 서는 차는 교차로를 빠져나간다(세우면 교차로 한가운데 선다).
        //  긴급차와 같은 접근로의 차는 신호대로 둔다(앞을 막으면 긴급차가 중앙으로 비켜 간다 — 제29조 제1항).
        var EM = self.control && self.control.emerg;
        if (EM && EM.node === ap.node && ap.d !== EM.d && car.mode === 'drive') {
          car.emergT = (car.emergNode === ap.node ? car.emergT : 0) + dt; car.emergNode = ap.node;
          var needE = car.v * car.v / 2, cantE = (car.v > 2 && dStopF - 0.3 < needE / cfg.AI_EMERGENCY) || (car.v > 0.3 && dStopF < 0.1);
          if (car.emergT > 0.8 && !cantE && car.emergGo !== ap.node) { target = Math.min(target, stopProfile(dStopF, cfg.AI_DECEL)); if (dStopF - 1.3 < needE / cfg.AI_DECEL) emergency = true; car.emergStop = true; }
          else if (cantE && car.emergT <= 0.8) car.emergGo = ap.node;
        } else if (car.emergNode) { car.emergNode = null; car.emergT = 0; car.emergStop = false; }
        // 임시 차단한 바깥 차로: 40m 앞에서 안쪽 차로로 옮긴다(라바콘 구간을 피한다)
        if (self.control && self.control.closed.length && distStop < 42 && distStop > 6 && car.mode === 'drive') {
          for (var cc = 0; cc < self.control.closed.length; cc++) {
            var Cl = self.control.closed[cc];
            if (Cl.node !== ap.node || Cl.d !== ap.d || car.laneIdx < Cl.lane) continue;
            var rdC = city.roadOf(ap.node, ap.d), tgtL = Math.max(0, Cl.lane - 1);
            car.lcShift += city.laneOff(rdC.axis, rdC.idx, tgtL) - city.laneOff(rdC.axis, rdC.idx, car.laneIdx);
            car.laneIdx = tgtL; car.signal = 'L'; car.signalT = 2;
          }
        }
        // 보호 좌회전 접근로의 1차로는 좌회전 전용 — 직진 차는 2차로로 옮긴다(좌회전 신호를 기다리는 차 뒤에 막히지 않게)
        // (v0.10.164) 좌회전 포켓 접근로는 1차로 직진 차가 포켓 옆(접근 차로 1)으로 저절로 비킨다 — 그 차로마저 좌회전 전용(이중 좌회전)일 때만 2차로로 옮긴다(테이퍼 앞에서)
        var PKs = city.pocket ? city.pocket(ap.node, ap.d) : null, mS = ap.maneuver === 'X' ? 'S' : ap.maneuver;
        if (PKs && pkOffFor(car, ap, PKs, distStop)) PKs = null;   // 막힌 동안은 원래 차로 — 종전 규칙
        if (ap.maneuver !== 'L' && ap.maneuver !== 'U' && car.laneIdx === 0 && distStop > 8 && car.mode === 'drive' &&
            (PKs ? (mS && PKs.use[1].indexOf(mS) < 0) : (distStop < 60 && signals.hasLeftFor(ap.node, ap.d)))) {
          var rdP = city.roadOf(ap.node, ap.d);
          if (city.lanesOf(rdP.axis, rdP.idx) >= 2) { car.lcShift += city.laneOff(rdP.axis, rdP.idx, 1) - city.laneOff(rdP.axis, rdP.idx, 0); car.laneIdx = 1; car.signal = 'R'; car.signalT = 2; }
        }
        // 보행자 보호 무시 성향: 횡단보도 앞 정지를 건너뛴다(정면 3m 급제동만)
        if (car.pedViolator && car.mode === 'drive' && distStop < 30 && car.cooldown <= 0) pedIgnore = true;
      }
      if (car.prevDistStop !== undefined && car.prevDistStop > 0 && distStop <= 0 && car.prevAp === ap) {
        var st2 = signals.moveState(ap.node, ap.d, (ap.maneuver === 'L' || ap.maneuver === 'U') ? 'L' : 'S');
        if (st2.s === 'red' && st2.elapsed > 0.6 && car.v > 1.5 && !rightTurn && car.noFlagNode !== ap.node) {
          // 기록이 붙는 순간의 사정(검증이 읽는다) — 준법 차에 신호위반이 붙는 원인을 찾으려고 남긴다
          car.sigDiag = { k: ap.node.i + ',' + ap.node.j, real: !!(signals.realInfo && signals.realInfo(ap.node)), m: ap.maneuver, d: ap.d, el: +st2.elapsed.toFixed(1), v: +car.v.toFixed(1),
                          viol: !!car.violator, sr: !!car.sigRunner, run: car.running === ap.node, lane: car.laneIdx, cs: car.cantStopNode === ap.node ? car.cantStopInfo : null, yg: car.yGoNode === ap.node ? car.yGoInfo : null };
          self.stats.violations++; flag(car, 'signal', ap.node, self.witness(car));
        }
        car.running = null;
        // 횡단보도 진입 시 보행자가 걷고 있으면 보행자 보호의무 위반
        // (v0.10.163) 정지선이 횡단보도에서 떨어진 접근로는 판정을 그만큼 늦춘다(앞범퍼가 실제로 횡단보도에 드는 때) — 독립 검수: 준법 차가 위반으로 찍힐 수 있었다
        car.pedChk = { ap: ap, off: Math.max(0, city.stopDist(ap.node, ap.d) - city.crossFar(ap.node, ap.d) - cfg.STOP_GAP + 4.0) };
      }
      car.prevDistStop = distStop; car.prevAp = ap;
    } else { car.prevAp = null; car.prevDistStop = undefined; }
    if (car.pedChk) {   // 횡단보도 진입 시 보행자가 걷고 있으면 보행자 보호의무 위반
      var pq = car.pedChk.ap, fq = TG.DIR_VEC[pq.d], dsq = (pq.x - car.pos.x) * fq[0] + (pq.z - car.pos.z) * fq[1];
      if (dsq <= -car.pedChk.off) { car.pedChk = null; if (!car.violation && car.v > 1.5 && pedOnCrosswalk(pq)) { self.stats.violations++; flag(car, 'pedestrian', pq.node, self.witness(car)); car.cooldown = cfg.VIOLATOR_COOLDOWN; } }
      else if (dsq > 3) car.pedChk = null;
    }
    // 전용차로·지정차로 판정은 **차가 실제로 달리는 링크(car.route.link)** 로 한다. 위치로 잡은 프레임(cur)은 램프가 본선 포장 안을 지날 때
    // 본선을 돌려준다 — 그러면 램프 위 0번 차로를 본선 1차로로 읽어 **준법 차량을 위반으로 기록**했다(v0.9.45 검증 2회차에서 잡힘).
    var lpNow = car.path[car.idx] && car.path[car.idx].lp, busNow = !!(car.route && car.route.link && busOnPt(car.route.link, lpNow || car.route.link.pts[0])), busPhysNow = !!(car.route && car.route.link && busPt(car.route.link, lpNow || car.route.link.pts[0]));   // (v0.10.144) 지금 자리 기준 · (v0.10.146) busNow = 시행 중(위반 기록) / busPhysNow = 그려진 자리(경부는 지정차로를 판정하지 않는다)
    if (onLink && cur.kind === 'highway' && car.route && car.route.link && busNow && !car.hwMoved && !car.inZone && !car.route.merge && car.route.lane === 0 && !car.isBus && car.mode === 'drive') {
      if (self.witness(car)) { car.busLaneT += dt; if (car.busLaneT > cfg.BUSLANE_WITNESS_SEC && !car.violation) { self.stats.violations++; flag(car, 'buslane', null, true); } }
    } else car.busLaneT = 0;
    // 지정차로 위반: 버스전용차로가 없는 고속도로(올림픽대로·순환 본선)에서 화물·대형승합이 왼쪽 차로(편도 4차로면 1·2차로)로 달린다.
    // 경부고속도로(전용차로 있음)는 소유자 지시대로 판정하지 않는다.
    var RLn = car.route && car.route.link;
    if (onLink && RLn && RLn.kind === 'highway' && !busPhysNow && !car.hwMoved && !car.inZone && !car.route.merge && (car.isCargo || car.isBus) && car.mode === 'drive' &&
        car.route.lane < minCargoLane(RLn.nLanes || (RLn.nLanes = self.terrain.laneOffsets(RLn.pts[0]).length))) {
      if (self.witness(car)) { car.laneT += dt; if (car.laneT > cfg.LANE_WITNESS_SEC && !car.violation) { self.stats.violations++; flag(car, 'lane', null, true); } }
    } else car.laneT = 0;
    // 🚌 일반도로 전용차로 통행 위반(도로교통법 제15조 제3항 · v0.10.68): 중앙버스전용차로 구간 1차로를 버스가 아닌 차가 달린다(목격 1.5초)
    if (!onLink && car.brtLane && !car.isBus && car.laneIdx === 0 && car.mode === 'drive' && car.v > 2) {
      if (self.witness(car)) { car.brtT = (car.brtT || 0) + dt; if (car.brtT > cfg.BUSLANE_WITNESS_SEC && !car.violation) { self.stats.violations++; flag(car, 'buslaneC', ap ? ap.node : null, true); } }
    } else car.brtT = 0;
    // ---- 방향지시등·차로 변경·운전자 습관 ----
    car.lcCd -= dt; car.signalT -= dt;
    if (ap && (ap.maneuver === 'L' || ap.maneuver === 'R' || ap.maneuver === 'U') && distStop > -2 && distStop < 40) car.signal = ap.maneuver === 'U' ? 'L' : ap.maneuver;   // 교차로 회전 예고(유턴은 왼쪽)
    else if (car.signalT <= 0 && !(ap && (ap.maneuver === 'L' || ap.maneuver === 'R' || ap.maneuver === 'U') && distStop < 40)) car.signal = null;
    if (car.prevApRef && car.prevApRef !== ap) { car.lcShift = 0; if (ap && ap.brtLi !== undefined && car.mode === 'drive' && !car.edgeRider) car.laneIdx = ap.brtLi; }   // 교차로를 지나면 새 경로가 새 차로에 있다
    car.prevApRef = ap;
    // 이륜차·자전거·개인형 이동장치: **이 도로의 맨 오른쪽 차로**로 붙는다(도로마다 차로 수가 다르므로 도로에 들어갈 때 잡는다).
    // 보도로 올라가 달리는 차(edgeRider)는 그 계산이 edgeOff 로 따로 있으니 건드리지 않는다.
    if (car.rightGroup && !onLink && ap && car.mode === 'drive' && !car.inZone && !(car.isBus && car.brtLane)) {
      var rdG = city.roadOf(ap.node, ap.d), nG = city.lanesOf(rdG.axis, rdG.idx);
      var loG = nG >= 3 ? minCargoLane(nG) : nG - 1, wantG = car.isBus ? nG - 1 : TG.clamp(loG + (car.id % 2), loG, nG - 1);
      if (car.laneIdx !== wantG) {
        car.lcShift += city.laneOff(rdG.axis, rdG.idx, wantG) - city.laneOff(rdG.axis, rdG.idx, TG.clamp(car.laneIdx, 0, nG - 1));
        car.laneIdx = wantG;
      }
    }
    if (car.rightLane && !onLink && ap && !car.edgeRider && car.mode === 'drive' && !car.inZone) {
      var rdW = city.roadOf(ap.node, ap.d), nW = city.lanesOf(rdW.axis, rdW.idx), wantW = nW - 1;
      if (car.laneIdx !== wantW) {
        car.lcShift += city.laneOff(rdW.axis, rdW.idx, wantW) - city.laneOff(rdW.axis, rdW.idx, TG.clamp(car.laneIdx, 0, nW - 1));
        car.laneIdx = wantW;
      }
    }
    // 🚌 중앙버스전용차로(v0.10.68 · city.brt · js/brt.js): 버스는 1차로 · 다른 차는 1차로에 들어가지 않는다(위반 성향 brtViol 은 일부러 1차로) ·
    //  승강장(버스 진행 방향 오른쪽 · 2차로 안쪽 1.9m)의 앞뒤에서는 2차로 차가 3차로로 옮기거나(편도 3차로 이상) 옆으로 비킨다(편도 2차로) ·
    //  버스는 제 방향 승강장에 서서 7~12초 머문다(뒤 버스는 따라 줄을 선다 — 노선이 많은 정류장일수록 버스가 몰린다).
    car.brtLane = null; car.stShift = 0;
    if (city.brtAt && !onLink && ap && car.mode === 'drive' && !car.edgeRider && !car.rightLane && car.trait !== 'sidewalk') {   // 보도 주행 습관 차는 뺀다(주기마다 차로 규칙이 번갈아 lcShift 가 쌓였다 — v0.10.69 실측 17.5m)
      var rdB = city.roadOf(ap.node, ap.d), sB = rdB.axis === 'v' ? car.pos.z : car.pos.x, BL = city.brtAt(rdB.axis, rdB.idx, sB);
      if (BL) {
        car.brtLane = BL; car.brtDir = ap.d;
        var nB = city.lanesOf(rdB.axis, rdB.idx), curB = TG.clamp(car.laneIdx, 0, nB - 1), wantB = curB;
        var sgB = (ap.d === 0 || ap.d === 1) ? 1 : -1, stB = null, toB = 1e9, SL = city.brtStations || [];
        for (var sk = 0; sk < SL.length; sk++) { var S0 = SL[sk]; if (S0.axis !== rdB.axis || S0.idx !== rdB.idx || S0.d !== ap.d) continue; var dd0 = (S0.s - sB) * sgB; if (dd0 > -S0.len / 2 - 4 && dd0 < toB) { toB = dd0; stB = S0; } }
        if (car.isBus || car.brtViol) wantB = 0;
        else if (curB === 0 && nB >= 2) wantB = 1;
        // (v0.10.141) 승강장 앞뒤에서 2차로 차를 3차로로 몰던 것(편도 2차로는 1.9m 비킴)을 뺐다 — 일반차로 전체가 차선째 비킨다(아래 city.brtJog)
        if (wantB !== curB && !car.inZone) {
          car.lcShift += city.laneOff(rdB.axis, rdB.idx, wantB) - city.laneOff(rdB.axis, rdB.idx, curB); car.laneIdx = wantB;
          if (!car.isBus) { car.signal = wantB > curB ? 'R' : 'L'; car.signalT = 2; }
        }
        if (car.isBus && stB && car.doneSt !== stB.key) {
          var dS = toB + stB.len / 2 - 3 - car.len / 2;   // 앞범퍼가 승강장 앞끝 3m 뒤에 선다
          car.brtDbg = [Math.round(toB * 10) / 10, Math.round(dS * 10) / 10, stB.key];   // 검사가 읽는다
          if (dS > -6 && dS < 60) {   // 사람 때문에 한 번 섰다 가면 정차 지점을 조금 지나칠 수 있다(6m 까지는 그 자리에서 선다)
            car.stShift = 0.35;   // 승강장 쪽으로 조금 붙는다(오른쪽 문)
            if (dS < 0.8 && car.v < 0.6) {
              car.dwellKey = stB.key; car.dwellT = (car.dwellT || 0) + dt; if (!car.dwellNeed) car.dwellNeed = 7 + rng() * 5;
              if (car.dwellT > car.dwellNeed) { car.doneSt = stB.key; car.dwellKey = null; car.dwellT = 0; car.dwellNeed = 0; } else target = 0;
            } else target = dS <= 0 ? 0 : Math.min(target, stopProfile(dS + 1.3, cfg.AI_DECEL));   // (v0.10.69) 지나쳤으면 그 자리에 선다 — 1.3−1.0 이 0.30000000000000004 라 stopProfile 이 1.64m/s 를 돌려줘 영원히 기어갔다   // stopProfile 은 1.3m 앞에서 멈춘다 — 그만큼 더해 정차 지점에 선다
          }
        }
        if (car.dwellKey && (!stB || car.dwellKey !== stB.key)) { car.dwellKey = null; car.dwellT = 0; car.dwellNeed = 0; }
      } else if (car.dwellKey) { car.dwellKey = null; car.dwellT = 0; }
    }
    // 🚧 승강장 구간 일반차로 비킴(v0.10.141 · js/brt.js city.brtJog): 버스가 아닌 차가 일반차로(1번 이상)에 있으면 차선이 비킨 만큼 같이 비킨다(이륜차·PM 맨 오른쪽 차로 포함)
    if (city.brtJog && !onLink && ap && car.mode === 'drive' && !car.isBus && car.laneIdx >= 1 && !car.edgeRider) {
      var rdJ = city.roadOf(ap.node, ap.d), jgC = city.brtJog(rdJ.axis, rdJ.idx, ap.d, rdJ.axis === 'v' ? car.pos.z : car.pos.x);
      if (jgC > 0) car.stShift = (car.stShift || 0) + jgC;
    }
    // 🛣 (v0.10.164) 좌회전 포켓(city.pocket): 정지선 앞 구간에서 차선이 벌어진 만큼 옆으로 옮긴다 — 1차로 좌회전·유턴 차는 포켓으로, 나머지는 한 칸 바깥 접근 차로로.
    //  그 구간 갓길·차로에 서 있는 것(사고·고장·주차·정차 유도 차 · 멈춘 순찰차 · 차로 차단)이 있으면 그동안은 원래 차로대로 달린다(바깥 접근 차로가 갓길 자리다).
    car.pkIn = false;
    if (city.pocket && !onLink && ap && car.mode === 'drive' && !car.edgeRider && !car.inZone && distStop > -1) {
      var PKj = city.pocket(ap.node, ap.d);
      if (PKj && !pkOffFor(car, ap, PKj, distStop)) {
        car.pkIn = (car.laneIdx || 0) === 0 && (ap.maneuver === 'L' || ap.maneuver === 'U') && !car.isBus;
        var edgeJ = (car.rightLane && (car.laneIdx || 0) >= PKj.n - 1) ? 0.7 : 0;   // 이륜차·자전거·PM 은 맨 오른쪽 접근 차로 안에서도 가장자리 쪽
        car.stShift = (car.stShift || 0) + city.pocketJog(ap.node, ap.d, car.laneIdx || 0, car.pkIn, distStop, ap.lane + (car.lcShift || 0) + (car.stShift || 0), edgeJ);
      }
    }
    // 🚸 정류장 횡단보도(v0.10.69 · js/brt.js): 보행 녹색이면 정지선 앞에 선다(앞범퍼 기준) — 급제동으로도 못 서는 차는 빠져나간다(v0.9.46 규칙)
    if (city.brtXwStop && !onLink && ap && car.mode === 'drive') {
      var rdX = city.roadOf(ap.node, ap.d), sX = rdX.axis === 'v' ? car.pos.z : car.pos.x, dX = city.brtXwStop(rdX.axis, rdX.idx, ap.d, sX);
      if (dX !== null) {
        var dXF = dX - car.len / 2 + 0.8, cantX = (car.v > 2 && dXF - 0.3 < car.v * car.v / 2 / cfg.AI_EMERGENCY) || (car.v > 0.3 && dXF < 0.1);
        if (!cantX && dXF > -0.5) { target = Math.min(target, stopProfile(Math.max(0, dXF), cfg.AI_DECEL)); car.xwWait = true; } else car.xwWait = false;
      } else car.xwWait = false;
    }
    // 사고 현장 차로 차단(라바콘 구간): 130m 앞에서 **안쪽 차로로 옮기고**, 구간 안에서는 서행한다.
    // T-Book 「라바콘 3중 설치 → 정체유발 후방차량 감속」 · 「불꽃신호기 사선 배치로 차로를 점진 차단, 후속 차량을 감속」.
    // **지정차로·맨우측 규칙보다 뒤에 둔다** — 차단이 우선이다(앞에 두면 화물·버스가 매 프레임 막힌 차로로 되돌아갔다).
    car.inZone = false;
    if (onLink && car.mode === 'drive' && !car.pilot) target = hwZoneDrive(car, dt, target, fx, fz);
    if (!onLink && ap && car.mode === 'drive' && self.control && self.control.zones && self.control.zones.length) {
      var rdZ0 = city.roadOf(ap.node, ap.d);   // 경로점(ap)에는 축·번호가 없다 — 노드와 방향으로 도로를 읽는다
      for (var zi = 0; zi < self.control.zones.length; zi++) {
        var Z = self.control.zones[zi];
        if (Z.d !== ap.d || Z.axis !== rdZ0.axis || Z.idx !== rdZ0.idx) continue;
        var fz0 = TG.DIR_VEC[Z.d], toZone = (Z.x - car.pos.x) * fz0[0] + (Z.z - car.pos.z) * fz0[1];
        if (toZone < -8 || toZone > 130 + (Z.back || 110)) continue;
        car.inZone = true;
        if (car.laneIdx >= Z.lane) {
          var tgtZ = Math.max(0, Z.lane - 1);
          if (car.laneIdx !== tgtZ) {
            car.lcShift += city.laneOff(rdZ0.axis, rdZ0.idx, tgtZ) - city.laneOff(rdZ0.axis, rdZ0.idx, TG.clamp(car.laneIdx, 0, city.lanesOf(rdZ0.axis, rdZ0.idx) - 1));
            car.laneIdx = tgtZ; car.signal = 'L'; car.signalT = 2.5;
          }
        }
        target = Math.min(target, 8.4);   // 약 30km/h 서행
      }
    }
    if (!onLink && car.mode === 'drive' && ap && distStop > (city.pocket && city.pocket(ap.node, ap.d) ? city.pocket(ap.node, ap.d).st + city.pocket(ap.node, ap.d).tp + 5 : 18) && distStop < (city.pocket && city.pocket(ap.node, ap.d) ? 130 : 75) && car.lcCd <= 0 && car.v > 4 && !car.isBus && !car.rightLane && !car.rightGroup && !car.brtLane && car.trait !== 'overtake' && (car.lcForce || rng() < dt * 0.35)) {   // 앞지르기 습관 차량은 추월할 때만 차로를 바꾼다
      car.lcForce = false;
      var rdL = city.roadOf(ap.node, ap.d), nL = city.lanesOf(rdL.axis, rdL.idx);
      var useL = city.laneUse ? city.laneUse(ap.node, ap.d) : null, mL = ap.maneuver === 'U' ? 'L' : ap.maneuver === 'X' ? 'S' : ap.maneuver;
      if (nL >= 2) {
        var oldL = TG.clamp(car.laneIdx, 0, nL - 1), newL = oldL + (oldL === 0 ? 1 : oldL === nL - 1 ? -1 : (rng() < 0.5 ? -1 : 1));   // 옆 차로로만 한 칸
        var uNew = useL ? (city.useFor ? city.useFor(ap.node, ap.d, newL) : useL[newL]) : null;
        if (uNew && mL && uNew.indexOf(mL) < 0) nL = 0;   // (v0.10.162) 정한 방향을 허락하지 않는 차로(좌회전 전용 등)로는 옮기지 않는다 · (v0.10.164) 포켓 접근로는 접근 차로로 본다
      }
      if (nL >= 2) {
        var offOld = city.laneOff(rdL.axis, rdL.idx, oldL), offNew = city.laneOff(rdL.axis, rdL.idx, newL);
        car.laneIdx = newL; car.lcShift += offNew - offOld; car.lcCd = 14 + rng() * 22;
        if (car.noSignalViolator) { car.signal = null; self.stats.violations++; flag(car, 'nosignal', ap.node, self.witness(car)); }
        else { car.signal = newL > oldL ? 'R' : 'L'; car.signalT = 3; }
        // 정지선 앞 실선 구간 진로변경은 **일반도로에서는 잘 단속하지 않는다**(소유자 현장 지시 2026-09-17) — 기록하지 않는다(조문 카드는 학습용으로 남긴다)
      }
    }
    // 보도 주행 차량(sidewalk 습관): 30초마다 7초 동안 보도로 올라갔다 내려온다. 이륜차·자전거는 계속(edgeRider).
    if (car.trait === 'sidewalk' && !onLink && car.mode === 'drive' && !car.isMoto && !car.isBike) { car.swT += dt; var swOn = (car.swT % 30) < 7 && !(ap && distStop < 26 && distStop > -2); if (swOn && !car.edgeRider) { car.edgeRider = true; car.edgeT = 3; car.laneIdx = 1; } if (!swOn && car.edgeRider) car.edgeRider = false; car.edgeOff = 6.0; }
    // 보도 주행(edgeRider)의 옆 이동량은 도로 폭에 맞춘다 — 보도 중앙선까지. 고정값(5.4m)이면 8차로 도로에서는 바깥 차로에 있을 뿐 보도가 아니다.
    if (car.edgeRider && !onLink && ap && car.mode === 'drive') {
      var rdE = city.roadOf(ap.node, ap.d);
      car.edgeOff = city.sideOff(rdE.axis, rdE.idx) - city.laneOff(rdE.axis, rdE.idx, car.laneIdx || 0);
    }
    // 자전거·개인형 이동장치가 횡단보도로 도로를 횡단할 때에는 **내려서 끌거나 들고 보행**해야 한다(도로교통법 제13조의2 제6항).
    // 탄 채로 건너면 그 사람은 「자전거등의 운전자」여서 보행자가 아니다 — 통행방법 위반이고, 사고가 나도 12대 중과실(횡단보도 보행자 보호)이 성립하지 않는다.
    // (근거: 티북 v21.94 「자전거 타고 횡단보도」 카드 — 조문 인용. 판례가 아니라 조문이 정면으로 정한다.)
    if ((car.isBike || car.isPM) && car.edgeRider && !onLink && car.mode === 'drive') {
      // 경로점(ap)은 정지선을 지나면 다음 교차로로 넘어가 버린다 — 그래서 가까운 노드와 진행 방향으로 직접 잰다.
      var ndE = city.nodes[city.nearestIdx(city.xs, car.pos.x)][city.nearestIdx(city.zs, car.pos.z)];
      var dE = Math.abs(Math.sin(car.heading)) > Math.abs(Math.cos(car.heading)) ? (Math.sin(car.heading) > 0 ? 1 : 3) : (Math.cos(car.heading) > 0 ? 0 : 2);
      var fE2 = TG.DIR_VEC[dE], anE = (ndE.x - car.pos.x) * fE2[0] + (ndE.z - car.pos.z) * fE2[1];   // 노드까지(진행 방향)
      var bandE = city.crossHalf(ndE, dE) + 4.2, onCrossE = Math.abs(anE) <= bandE, nearE = anE > 0 && anE <= bandE + 10;
      if (nearE || onCrossE) {
        var walkE = signals.pedWalk(ndE, (dE === 0 || dE === 2) ? 'h' : 'v');   // 건너는 도로의 축(진행축의 반대)
        if (car.crossRider) {   // 타고 건너는 사람(위반)
          if (onCrossE && !car.violation) { self.stats.violations++; flag(car, 'bikeCross', ndE, self.witness(car)); }   // 이미 기록된 위반(보도 주행 등)은 덮지 않는다
        } else {                // 내려서 끌고 걷는 사람(정상)
          setPush(car, true);
          if (!onCrossE && !walkE) target = Math.min(target, stopProfile(Math.max(0, anE - bandE), cfg.AI_DECEL));   // 보행 신호를 기다린다
          else target = Math.min(target, 1.35);                                                                      // 끌고 걷는 속도
        }
      } else setPush(car, false);

    }
    if (car.pushing && car.riders) for (var pr = 0; pr < car.riders.length; pr++) TG.Character.animate(car.riders[pr], { speed: car.v, moving: car.v > 0.12 }, dt);
    if (car.edgeRider && !onLink && car.mode === 'drive') { var et = car.isMoto ? 'motorcycle' : car.isBike ? 'bicycle' : car.isPM ? 'pm' : 'sidewalk'; car.edgeT += dt; if (car.edgeT > (et === 'sidewalk' ? 4 : 6) && self.witness(car) && (!car.violation || car.violation.type !== et)) { self.stats.violations++; flag(car, et, null, true); car.edgeT = -30; } }
    // 개인형 이동장치: 인명보호장구(헬멧) 미착용 · 2인 이상 탑승 — 목격 3초면 기록(보도 통행과 별개)
    if (car.isPM && car.mode === 'drive' && car.v > 1.5 && self.witness(car)) {
      car.pmT += dt;
      // 둘이 탔으면 **2인 탑승(§50⑩)** 을 먼저 기록하고, 헬멧도 없으면 함께 위반(also)으로 붙인다 — 전에는 헬멧부터 봐서 둘이 탄 킥보드가 「인명보호장구 미착용」으로만 나왔다(소유자 신고)
      if (car.pmT > 3) { car.pmT = -20; var pv = car.pmTwo ? 'pmTwo' : (!car.pmHelmet ? 'pmHelmet' : null); if (pv && !car.violation) { self.stats.violations++; if (pv === 'pmTwo' && !car.pmHelmet) car.pendingAlso = ['pmHelmet']; flag(car, pv, null, true); } }   // 보도 통행이 이미 기록됐으면 덮지 않는다
    }
    // 음주 의심: 차로 안에서 좌우로 비틀거리고 속도가 들쭉날쭉. 목격 5초면 「음주운전 의심」 기록
    if (car.trait === 'drunk' && car.mode === 'drive') { car.weaveT += dt; car.weave = Math.sin(car.weaveT * 1.1) * 1.25 + Math.sin(car.weaveT * 2.7) * 0.35; target *= 0.82 + 0.28 * Math.sin(car.weaveT * 0.8); if (self.witness(car)) { car.drunkSeen = (car.drunkSeen || 0) + dt; if (car.drunkSeen > 5 && (!car.violation || car.violation.type !== 'drunk')) { self.stats.violations++; flag(car, 'drunk', null, true); car.drunkSeen = -40; } } }
    // 버스 문 열고 주행(승객이 문가에 서 있음): 달리는 것을 3초 목격하면 「승객 추락방지 위반」
    if (car.trait === 'door' && car.mode === 'drive' && car.v > 3) { if (self.witness(car)) { car.doorT += dt; if (car.doorT > 3 && (!car.violation || car.violation.type !== 'passenger')) { self.stats.violations++; flag(car, 'passenger', null, true); car.doorT = -40; } } }
    // 트럭 낙하물: 고정 안 된 상자가 15~25초마다 하나씩 떨어져 도로 위에 20초 남는다(장애물)
    if (car.trait === 'cargo' && car.mode === 'drive' && car.v > 4 && car.cargoBoxes && car.cargoBoxes.length) {
      car.cargoT -= dt;
      if (car.cargoT <= 0) {
        car.cargoT = 15 + rng() * 10; var box = car.cargoBoxes.pop(); car.mesh.remove(box);
        var bm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), cargoMat); bm.position.set(car.pos.x - fx * (car.len / 2), car.y + 1.6, car.pos.z - fz * (car.len / 2)); bm.rotation.y = car.heading; scene.add(bm);
        litters.push({ m: bm, vx: fx * car.v * 0.5, vy: 0.5, vz: fz * car.v * 0.5, t: 0, life: 20, ground: 0.4 });
        self.stats.violations++; flag(car, 'cargo', null, self.witness(car));
        if (car.cargoBoxes.length === 0) setTimeout(function () { car.cargoBoxes = null; }, 0);
      }
    }
    // 휴대전화는 **주행 중에만** 쌓는다 — 「정지하고 있는 경우」는 문언상 예외다(§49①10 가목 · 티북: 신호대기 정지 중 사용은 예외, 주행 중 장면을 채증).
    if (car.trait === 'phone' || car.trait === 'animal') { if (car.trait !== 'phone' || car.v > 1.5) car.traitT += dt; if (car.traitT > 8 && self.witness(car) && (!car.violation || car.violation.type !== car.trait)) { self.stats.violations++; flag(car, car.trait, null, true); car.traitT = -25; } }
    if (car.trait === 'litter' && car.mode === 'drive') {
      car.litterT -= dt;
      if (car.litterT <= 0) {
        car.litterT = 16 + rng() * 14;
        var lm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.06), litterMat), rxl = -fz, rzl = fx;
        lm.position.set(car.pos.x + rxl * -(car.wid / 2 + 0.2), car.y + 1.0, car.pos.z + rzl * -(car.wid / 2 + 0.2));   // 왼쪽 창(+x 는 왼쪽 → 우측 벡터의 반대)
        scene.add(lm); litters.push({ m: lm, vx: fx * car.v * 0.6 - rxl * 3, vy: 2.2, vz: fz * car.v * 0.6 - rzl * 3, t: 0 });
        self.stats.violations++; flag(car, 'litter', null, self.witness(car));
      }
    }
    // 앞 횡단보도에 사람이 있으면 **다 건널 때까지** 정지선 앞에 선다(제27조 보행자 보호).
    // 앞만 보는 판정(nearestAhead)으로는 옆 차로로 건너오는 사람을 놓친다.
    // 앞범퍼가 이미 정지선을 넘었거나 급제동으로도 못 서는 차는 여기서 세우지 않는다 — 세우면 횡단보도 위에 선다(바로 앞 사람은 아래 nearestAhead 가 막는다).
    if (!onLink && ap && ap.node && self.peds && self.peds.onCrossing && dStopF > -0.3 && dStopF < 70 && (car.v <= 2 || dStopF - 0.3 > car.v * car.v / (2 * cfg.AI_EMERGENCY)) && self.peds.onCrossing(ap.node, ap.d)) {
      target = Math.min(target, stopProfile(dStopF, cfg.AI_DECEL));
      if (dStopF - 1.3 < car.v * car.v / (2 * cfg.AI_DECEL)) emergency = true;
    }
    if (self.peds && !onLink) {
      // 사람까지 거리도 **앞범퍼**에서 잰다 — 중심에서 재면 긴 차일수록 사람을 차체 안에 두고 선다(앞범퍼 2m 앞에서 선다).
      var hlP = car.len / 2, pd = self.peds.nearestAhead(car.pos.x, car.pos.z, fx, fz, (pedIgnore ? 6 : 18) + hlP, pedIgnore ? 2.2 : 6.5);
      // (v0.10.145) 그 사람이 횡단보도 위면 사람 바로 앞이 아니라 **횡단보도 들머리 앞**에서 선다(peds.crossEntryAhead) — 사람 0.7m 앞에 서면 서로 막혀 갇혔다
      if (!pedIgnore && self.peds.crossEntryAhead) { var ceA = self.peds.crossEntryAhead(car.pos.x, car.pos.z, fx, fz, 18 + hlP, 6.5, hlP); if (ceA !== null) target = Math.min(target, stopProfile(ceA, cfg.AI_DECEL)); }
      if (pd !== null) { pd -= hlP; target = Math.min(target, stopProfile(pd - 0.7, pedIgnore ? cfg.AI_EMERGENCY : cfg.AI_DECEL)); if (pd < 3.7) { emergency = true; if (car.v > 4 && !car.pedHorn && !self.quiet && self.player && Math.hypot(car.pos.x - self.player.pos.x, car.pos.z - self.player.pos.z) < 50) { car.pedHorn = true; TG.audio.horn(false); } } else car.pedHorn = false; }   // 급제동 경적
    }
    var lead = leadOf(car, fx, fz);
    // 우측 앞지르기(overtake 습관): 느린 앞차 뒤에서 바깥(우측) 차로로 빠져 속도를 올려 추월한다 → 「앞지르기 위반」(앞지르기는 좌측으로)
    if (car.trait === 'overtake' && !onLink && car.mode === 'drive' && car.laneIdx === 0 && car.lcCd <= 0 && lead && lead.along < 24 && lead.v < car.cruise - 2 && car.v > 3 && ap && distStop > 20) {
      var rdO = city.roadOf(ap.node, ap.d);
      var nO = city.lanesOf(rdO.axis, rdO.idx), oL = TG.clamp(car.laneIdx, 0, nO - 1);
      if (nO >= 2 && oL < nO - 1) { car.laneIdx = oL + 1; car.lcShift += city.laneOff(rdO.axis, rdO.idx, oL + 1) - city.laneOff(rdO.axis, rdO.idx, oL); car.signal = 'R'; car.signalT = 2; car.lcCd = 25 + rng() * 20; car.cruise *= 1.35; car.otBoost = 7; lead = null; self.stats.violations++; flag(car, 'overtake', ap.node, self.witness(car)); }
    }
    // 중앙선 넘어 앞지르기(clpass 습관 · v0.10.36): 느린 앞차 뒤 1차로에서 좌측 방향지시등을 켜고 황색 중앙선을 넘어 앞지른다 → 아래 감시가 「중앙선 침범」으로 기록
    if (car.trait === 'clpass' && !onLink && car.mode === 'drive' && !(car.clT > 0) && car.laneIdx === 0 && car.lcCd <= 0 && lead && lead.along < 26 && lead.v < car.cruise - 2 && car.v > 3 && ap && distStop > 45) {
      car.clT = 4.4; car.signal = 'L'; car.signalT = 4.6; car.lcCd = 30 + rng() * 20; car.cruise *= 1.35; car.otBoost = 4.4; lead = null;
    }
    if (car.clT > 0) { car.clT -= dt; if (!ap || distStop < 14 || car.mode !== 'drive') car.clT = 0; }
    if (car.otBoost > 0) { car.otBoost -= dt; if (car.otBoost <= 0) car.cruise /= 1.35; }
    // 철길건널목: 차단기가 내려오면 정지선 앞에 선다. 위반 성향 차량 일부는 그대로 통과 → 「건널목 위반」
    if (self.rail) {
      var rr = self.rail.approach(car, onLink ? cur : null);
      if (rr) {
        if (rr.closed && rr.dist > 0 && !car.railRun) target = Math.min(target, stopProfile(rr.dist - 1.5, cfg.AI_DECEL));
        if (rr.closed && rr.dist > 0 && rr.dist < 30 && car.railRun === undefined) car.railRun = car.violator && rng() < 0.35;
        if (!rr.closed) car.railRun = undefined;
        if (car.railPrev !== undefined && car.railPrev > 0 && rr.dist <= 0 && rr.closed && car.v > 1) { self.stats.violations++; flag(car, 'railroad', null, self.witness(car)); }
        car.railPrev = rr.dist;
      } else car.railPrev = undefined;
    }
    if (lead) {
      var gap = lead.along - (car.len / 2 + lead.len / 2), want = car.trait === 'tailgate' ? 1.2 + car.v * 0.42 : 2.5 + car.v * (car.followSec || cfg.AI_FOLLOW_SEC);
      car.tgClose = car.trait === 'tailgate' && car.v > 6 && lead.v > 4 && gap < car.v * 0.75; car.tgGap = gap;   // 간격은 확대 보기 장면 글이 읽는다(v0.10.51)   // 0.75초 안쪽으로 붙어 달린다
      if (gap < want) target = Math.min(target, Math.max(0, lead.v - (want - gap) * 0.9));
      if (car.hwMerge > 0 && lead.v < 0.5 && gap > 2.2) target = Math.max(target, 2.4);   // 막은 차로에 선 차 옆으로 빠져나가는 중(v0.10.199)
      if (gap < 1.5) { target = 0; emergency = true; }
      // 경적: 앞차가 서서 안 움직이면(3~6초) 성질 급한 운전자가 짧게 울린다(플레이어 근처만 들린다)
      if (lead.v < 0.4 && car.v < 0.4 && gap < 4) { car.hornT = (car.hornT || 0) + dt; if (car.hornT > (car.hornAt || (car.hornAt = 3 + rng() * 4))) { car.hornT = 0; car.hornAt = 6 + rng() * 6; if (!self.quiet && self.player && Math.hypot(car.pos.x - self.player.pos.x, car.pos.z - self.player.pos.z) < 45 && rng() < 0.5) TG.audio.horn(rng() < 0.3); } } else car.hornT = 0;
    }
    if (car.route && car.route.merge && car.route.blend < 0.6) {
      for (var mi = 0; mi < cars.length; mi++) { var o2 = cars[mi]; if (o2 === car) continue; var ddx = o2.pos.x - car.pos.x, ddz = o2.pos.z - car.pos.z; if (ddx * ddx + ddz * ddz < 14 * 14 && (ddx * fx + ddz * fz) < 0 && Math.abs(ddx * rx + ddz * rz) < 5) target = Math.min(target, 4); }
    }
    // 정차 유도: 갓길로 옮기고, 교차로·횡단보도 밖에서 선다
    var extraT = car.mode === 'drive' ? (car.lcShift || 0) + (car.stShift || 0) + (car.edgeRider ? car.edgeOff : 0) + (car.trait === 'drunk' ? (car.weave || 0) : 0) : 0;   // 차로 변경·보도 주행(이륜차·자전거 위반): 경로점 대비 옆 이동
    if (car.clT > 0.5 && car.mode === 'drive' && !onLink) {   // 중앙선 넘어 앞지르기: 마주 오는 1차로 가운데(중앙선 왼쪽 2.1m)로 — 경로점 차로와 상관없이
      var clFr = city.frameAt(car.pos.x, car.pos.z, car.heading);
      if (clFr.kind === 'grid') extraT = -2.1 - (clFr.lateral - car.extra);
    }
    car.farY = false;
    // (v0.10.176) 긴 블록 = 교차로 사이가 300m 를 넘는 곧은 구간(서초구 1:1 은 378m~1.5km · 놀이용 80m · 축약 트윈은 130m 아래라 걸리지 않는다)
    var longB = false;
    if (!onLink && ap && ap.node) { var pn0 = city.nodeFrom(ap.node, (ap.d + 2) % 4); longB = !!pn0 && Math.hypot(ap.node.x - pn0.x, ap.node.z - pn0.z) > 300; }
    if (car.mode === 'yield' || car.mode === 'stopped') {
      var frame = city.frameAt(car.pos.x, car.pos.z, car.heading);
      var shoulder = onLink ? self.terrain.shoulderOf(cur.lp) : frame.shoulder;
      // 난간·방호벽 옆에서는 벽에 붙이지 않고 1.25m 를 띄워 선다 — 전에는 차 옆구리가 난간에 닿아 경찰관이 창 옆에 설 자리가 없었다(v0.10.215)
      if (onLink && frame.kind === 'link') {
        car.wlT = (car.wlT || 0) - dt; if (car.wlT <= 0) { car.wlT = 0.3; var wg = self.wallRight(car.pos, car.heading, car.y || 0, 4, car.len / 2 + 6); car.wlE = wg < 6 ? frame.lateral + wg - car.wid / 2 - 1.25 : 99; }
        shoulder = Math.max(shoulder - 1.6, Math.min(shoulder, car.wlE));
      }
      var laneOffNow = onLink ? cur.off : (frame.kind === 'grid' ? frame.lateral - car.extra : LANE);   // 경로점 기준 차로(현재 위치가 아니라) — 진동 방지
      // ↑ 경로점의 차로 = 지금 가로 위치 − 지금 옆 이동량. laneIdx 로 계산하면 차로를 바꾼 차(경로점은 옛 차로에 남는다)가 갓길 3.5m 앞에서 멈춰 「정차」가 끝내 안 됐다(2026-09-17 첫 출근 검사에서 찾음)
      // (v0.10.176) 긴 블록(다음 경로점이 수백 m 앞): 몸이 「경로점 + 옆 이동」을 못 따라가 위 식이 0 아래로 나오고, 경로점을 곧장 겨눠
      //  갓길까지 몇 분이 걸려 정차가 안 됐다(실측: 13.7m 중 2초에 0.1m). 이때는 **경로점의 가로 자리**를 직접 읽고, 아래에서 도로 중심선 기준으로 겨눈다.
      //  짧은 블록에 걸면 선 차가 연석 쪽으로 머리를 튼다(놀이용 지도 「단속 정차→하차」·「정차 캠」 실패로 확인) — 긴 블록·유도 중에만.
      if (longB && car.mode === 'yield' && frame.kind === 'grid' && !city.nearIntersectionZone(car.pos.x, car.pos.z)) {
        var Ly = 4 + car.v * 0.45, wy = null;
        for (var my = car.idx; my < path.length; my++) { var py = path[my]; if (Math.hypot(py.x - car.pos.x, py.z - car.pos.z) >= Ly || my === path.length - 1) { wy = py; break; } }
        if (wy && Math.hypot(wy.x - car.pos.x, wy.z - car.pos.z) > Ly * 1.6) {
          var rdY = city.roadOf(ap.node, ap.d), cY = rdY.axis === 'v' ? city.xs[rdY.idx] : city.zs[rdY.idx], fY = TG.DIR_VEC[ap.d], wPy = (rdY.axis === 'v' ? wy.x : wy.z) - cY;
          if (Math.abs(wPy) < city.halfOf(rdY.axis, rdY.idx) + 2) { laneOffNow = wPy * (rdY.axis === 'v' ? -fY[1] : fY[0]); car.farY = true; }
        }
      }
      extraT = TG.clamp(shoulder - laneOffNow, 0, shoulder);   // 교차로 안에서는 다른 도로의 가로값이 잡힐 수 있다 — 범위를 묶는다
      car.yieldT += dt; target = Math.min(target, 5);
      // (v0.10.197) 소유자 2026-12-26 「안전을 위해 도로 우측으로 정차하여 단속을 하여야」 — 격자 도로에서는 경로점이 아니라 **길 모양**을 보고 오른쪽 끝(연석에서 0.3m)에 나란히 붙인다.
      //  종전 방식은 연석을 넘어 보도에 오르거나(실측 88대 중 6대) 비스듬히 끝 차로에 걸쳐 섰다(2대).
      car.yG = false;
      if (frame.kind === 'grid' && !city.nearIntersectionZone(car.pos.x, car.pos.z)) {
        var hY = TG.DIR_HEADING[TG.headingToDir(car.heading)];
        if (Math.abs(TG.wrapAngle(car.heading - hY)) < 0.75 && Math.abs(frame.lateral) < city.halfOf(frame.axis, frame.idx) + 2.5) {
          car.yG = true; car.yH = hY; car.yE = Math.min(shoulder, city.halfOf(frame.axis, frame.idx) - (car.wid || 1.85) / 2 - 0.3); car.yLat = frame.lateral;
          if (car.yLane === undefined) car.yLane = frame.lateral - car.extra;
          extraT = TG.clamp(frame.lateral - car.yLane, -2, shoulder);
        }
      }
      car.yStill = car.yG && car.v < 0.15 ? (car.yStill || 0) + dt : 0;
      if (!onLink && !car.yG) { extraT = 0; car.yLane = undefined; }   // 교차로 안·비스듬한 자리: 길을 따라 다 돌고 나서 붙인다(가로지르는 도로의 가로값으로 서지 않게)
      var moved = car.yG ? (Math.abs(car.yE - frame.lateral) < 0.35 && Math.abs(TG.wrapAngle(car.heading - car.yH)) < 0.07) || (car.yStill > 2 && Math.abs(car.yE - frame.lateral) < 1) : onLink && frame.kind !== 'grid' && frame.lateral >= shoulder - 0.8 && narrowed(car, fx, fz);   // 앞이 막혀 더 못 붙는 자리는 1m 안이면 선 것으로 · 넓은 시내 도로에서 좁은 길로 막 들어선 자리(뒤 14m 까지 폭이 다 줄지 않은 곳)에서는 서지 않는다 — 순찰차가 넓은 길 한가운데 서게 된다(v0.10.204)
      var clear = (onLink || (!city.nearIntersectionZone(car.pos.x, car.pos.z) && (car.yieldT > 14 || !city.nearIntersectionZone(car.pos.x - fx * 9.5, car.pos.z - fz * 9.5)))) && car.yieldT > 1.2 && moved;   // 순찰차가 설 뒤 자리도 교차로·횡단보도 밖이어야 선다(v0.10.204 · 짧은 블록은 14초까지만 찾는다)
      if (!moved && !emergency) target = Math.max(target, Math.min(car.v, 3.5));
      if (clear) { target = 0; if (car.v < 0.05) car.mode = 'stopped'; }
      if (car.mode === 'stopped' && !clear) car.mode = 'yield';
    } else if (car.mode === 'release') { car.yG = false; car.yLane = undefined; car.yieldT -= dt; if (car.yieldT <= 0) car.mode = 'drive'; }
    var exR = car.clT > 0 ? 4.2 : 2.0;   // 중앙선 넘어 앞지르기는 빨리 넘어간다(느리면 블록 안에서 끝나지 않는다)
    if (car.yG && (car.mode === 'yield' || car.mode === 'stopped')) car.extra = extraT; else car.extra += TG.clamp(extraT - car.extra, -exR * dt, exR * dt);
    // T-Book 「자주 단속하는 20항목」 ⑬ 과속 · ⑭ 안전띠 · ⑰ 선팅 · ⑱ 밤 무등화 · ⑲ 안전거리(v0.10.36): 습관을 **눈으로 보면** 기록한다
    car.hbChk = (car.hbChk || 0) - dt;
    if (car.hbChk <= 0) {
      car.hbChk = 0.25;
      var tHab = car.trait, HAB = { speeder: 'speeding', tailgate: 'distance', nobelt: 'seatbelt', tint: 'tint', nolight: 'nolight' };
      if (HAB[tHab] && car.mode === 'drive' && !(car.violation && car.violation.seen)) {
        var seenH = self.witness(car), plH = self.player, dPl = plH ? Math.hypot(car.pos.x - plH.pos.x, car.pos.z - plH.pos.z) : 1e9, okH = false, spd = null;
        // 과속은 눈으로 보고 단속하지 않는다 — 순찰차에 재는 장비가 없으므로 시뮬레이션 통계에서만 센다(v0.10.214)
        if (tHab === 'speeder' && seenH && TG.mode && TG.mode.sim) {
          var fS = city.frameAt(car.pos.x, car.pos.z, car.heading);
          if (fS.kind !== 'off' && fS.limit < 900 && Math.round(car.v * 3.6) > fS.limit + 20) { okH = true; spd = { kmh: Math.round(car.v * 3.6), limit: fS.limit, school: !!fS.school }; }
        } else if (tHab === 'tailgate') okH = seenH && !!car.tgClose;
        else if (tHab === 'nobelt') okH = seenH && dPl < 18 && car.v > 1.5;
        else if (tHab === 'tint') okH = seenH && dPl < 22;
        else if (tHab === 'nolight') okH = seenH && !!TG.nightNow && dPl < 70 && car.v > 2;
        car.habSeen = okH ? (car.habSeen || 0) + 0.25 : Math.max(0, (car.habSeen || 0) - 0.25);
        if (car.habSeen >= (tHab === 'speeder' ? 1.0 : tHab === 'tailgate' ? 2.5 : 1.75)) {
          car.habSeen = 0; self.stats.violations++; flag(car, HAB[tHab], ap ? ap.node : null, true);
          if (spd && car.violation) { car.violation.kmh = spd.kmh; car.violation.limit = spd.limit; car.violation.school = spd.school; }
          if (tHab === 'tailgate' && car.violation) car.violation.link = onLink;
        }
      }
    }
    // 중앙선 감시(v0.10.36 · 소유자 신고 「중앙선을 넘은 좌측 깜빡이 차를 단속할 수 없다」): 격자 도로에서 교차로 밖인데 황색 중앙선 왼쪽을 0.6초 넘게 달리면
    // 까닭이 무엇이든(습관·밀림) 「중앙선 침범」으로 기록한다 — 목격하면 화살표가 뜨고 단속할 수 있다. 까닭은 clDiag 에 남긴다(검증이 읽는다)
    car.clChk = (car.clChk || 0) - dt;
    if (car.clChk <= 0) {
      car.clChk = 0.2;
      if (!onLink && car.mode === 'drive' && car.v > 1 && !city.nearIntersectionZone(car.pos.x, car.pos.z)) {
        var clF = city.frameAt(car.pos.x, car.pos.z, car.heading);
        if (clF.kind === 'grid' && clF.lateral < -0.5) car.clSeen = (car.clSeen || 0) + 0.2; else car.clSeen = 0;
        if (car.clSeen >= 0.6 && !(car.violation && car.violation.type === 'centerline')) {
          car.clDiag = { trait: car.trait || null, clT: +(car.clT || 0).toFixed(2), lat: +clF.lateral.toFixed(2), lcShift: +(car.lcShift || 0).toFixed(2), lane: car.laneIdx, sig: car.signal, zone: !!car.inZone };
          self.stats.violations++; flag(car, 'centerline', ap ? ap.node : null, self.witness(car));
        }
      } else car.clSeen = 0;
    }

    car.dbg = { target: target, emergency: emergency, lead: lead ? [lead.along, lead.v] : null, ap: ap ? (ap.node.i + ',' + ap.node.j + ':' + ap.maneuver) : null };
    var decel = (emergency || car.v - target > 6) ? cfg.AI_EMERGENCY : cfg.AI_DECEL;
    if (car.v < target) car.v = Math.min(target, car.v + (onLink ? 2.6 : cfg.AI_ACCEL) * dt); else car.v = Math.max(target, car.v - decel * dt);
    if (car.brakeGroup) {   // 줄이는 중(목표가 지금보다 1m/s 넘게 낮다)이거나 서 있으면 제동등 — 0.3초 늦게 꺼서 깜빡거리지 않게
      var braking = (target < car.v - 1.0 && car.v > 0.3) || car.v < 0.3;
      car.brkT = braking ? 0.3 : Math.max(0, (car.brkT || 0) - dt);
      var bOn = car.brkT > 0 && car.mode !== 'incident';
      if (car.brakeGroup.visible !== bOn) car.brakeGroup.visible = bOn;
    }
    car.braking = target < car.v - 0.3 || (target === 0 && car.v > 0.05);
    if (car.mode === 'stopped') car.v = 0;

    var L = 4 + car.v * 0.45, tgt = null;
    for (var m = car.idx; m < path.length; m++) { var pp = path[m]; if (Math.hypot(pp.x - car.pos.x, pp.z - car.pos.z) >= L || m === path.length - 1) { tgt = pp; break; } }
    if (tgt) {
      var tx = tgt.x + rx * car.extra, tz = tgt.z + rz * car.extra;
      // (v0.10.143) 곧은 격자 도로에서 다음 경로점이 멀면(서초구 1:1 은 블록이 길어 수백 m~1.2km) 그 점을 곧장 겨누면 옆 이동(차로 변경·승강장 비킴)이
      //  각도로 거의 안 잡혀 **차로 번호만 바뀌고 몸은 옛 차로에 남았다**(실측: 1:1 지도 AI 표본 21% 가 1m 넘게 · 이륜차가 맨 오른쪽 차로인데 2차로를 달림).
      //  그때는 **도로 중심선 기준**으로 「앞 L m 지점 · 경로점의 가로 자리 + 옆 이동」을 겨눈다. 격자 도로 띠 안에서만(교차로 부근·링크·굽은 길은 종전대로 —
      //  경로 선분 방향을 쓰던 첫 시도는 1:1 의 듬성한 경로가 길 모양을 안 따라 차를 도로 밖으로 냈다).
      // (v0.10.145) **주행(drive) 중에만** — 정차 유도(yield) 중인 차에 걸면 이미 갓길에 선 차가 연석 쪽으로 머리를 틀어(방향 3.19 → 3.81) 「정차 완료」가 안 났다
      //  (상시 검증 「단속 정차→하차」·「정차 캠」이 v0.10.143 부터 두 번 연속 실패 · 켜고 끄며 가름).
      // (v0.10.176) 긴 블록에서는 정차 유도(farY)·유도 해제(release)도 같은 방식 — 옆 이동량을 경로점 가로 자리에서 셌으므로(위) 머리가 연석 쪽으로 틀리지 않는다
      if (!onLink && ap && (car.mode === 'drive' || car.farY || (car.mode === 'release' && longB)) && Math.hypot(tgt.x - car.pos.x, tgt.z - car.pos.z) > L * 1.6 && !city.nearIntersectionZone(car.pos.x, car.pos.z)) {
        var rdA = city.roadOf(ap.node, ap.d), cA = rdA.axis === 'v' ? city.xs[rdA.idx] : city.zs[rdA.idx], hA = city.halfOf(rdA.axis, rdA.idx), fA = TG.DIR_VEC[ap.d], rA = [-fA[1], fA[0]];
        var cPerp = (rdA.axis === 'v' ? car.pos.x : car.pos.z) - cA, tPerp = (rdA.axis === 'v' ? tgt.x : tgt.z) - cA;
        if (Math.abs(cPerp) < hA + 2 && Math.abs(tPerp) < hA + 2) {
          var wPerp = tPerp + (rdA.axis === 'v' ? rA[0] : rA[1]) * car.extra;
          if (rdA.axis === 'v') { tx = cA + wPerp; tz = car.pos.z + fA[1] * L; } else { tz = cA + wPerp; tx = car.pos.x + fA[0] * L; }
        }
      }
      if (car.yG && car.mode === 'yield') {   // 오른쪽 끝 줄 위의 앞쪽 점을 겨눈다 — 줄에 가까워질수록 길과 나란해진다
        var fG = [Math.sin(car.yH), Math.cos(car.yH)], eG = car.yE - car.yLat, LG = 3.6 + car.v * 0.6;
        tx = car.pos.x + fG[0] * LG - fG[1] * eG; tz = car.pos.z + fG[1] * LG + fG[0] * eG;
      }
      var dh = TG.wrapAngle(Math.atan2(tx - car.pos.x, tz - car.pos.z) - car.heading), maxYaw = Math.max(0.9, car.v * 0.42);
      if (car.v > 0.05) car.heading += TG.clamp(dh, -maxYaw * dt, maxYaw * dt);
      // 정지선 앞(격자)에서는 차 방향을 도로 방향 ±35° 안에 묶는다 — 느린 속도에서 차로를 크게 옮기면(맨 우측 차로로 가는 이륜차)
      // 앞을 보는 거리가 짧아 제자리에서 빙글 돌았다(v0.10.13 검증에서 찾음). 교차로 안 회전은 정지선을 지난 뒤라 묶지 않는다.
      //  교차로 부근(회전을 마치는 중)에서는 묶지 않고, 묶을 때도 한 번에 꺾지 않고 초당 1.5rad 로 되돌린다(회전 직후 54° 씩 튀었다).
      if (ap && !onLink && car.mode === 'drive' && distStop > 1 && !city.nearIntersectionZone(car.pos.x, car.pos.z)) {
        var rdH = TG.DIR_HEADING[ap.d], off = TG.wrapAngle(car.heading - rdH);
        if (Math.abs(off) > 0.6) car.heading -= Math.sign(off) * Math.min(Math.abs(off) - 0.6, 1.5 * dt);
      }
    }
    var fx3 = Math.sin(car.heading), fz3 = Math.cos(car.heading);
    car.pos.x += fx3 * car.v * dt; car.pos.z += fz3 * car.v * dt;
    if (self.terrain && !city.inGridArea(car.pos.x, car.pos.z)) {
      var yh = car.y === undefined ? (car.ap ? car.ap.y : 0) : car.y;
      var yA = self.terrain.heightAt(car.pos.x + fx3 * 2, car.pos.z + fz3 * 2, yh), yB = self.terrain.heightAt(car.pos.x - fx3 * 2, car.pos.z - fz3 * 2, yh);
      car.y = (yA + yB) / 2; car.pitch = -Math.atan2(yA - yB, 4);
    } else { car.y = 0; car.pitch = 0; }
    var acN = dt > 0 ? TG.clamp((car.v - (car.vPv === undefined ? car.v : car.vPv)) / dt, -7, 3) : 0; car.vPv = car.v; if (dt > 0) { var dq = Math.min(dt, 0.04); car.acS = (car.acS || 0) + (acN - (car.acS || 0)) * Math.min(1, dq * 9); car.dvV = (car.dvV || 0) + ((TG.clamp(-car.acS * 0.0066, -0.022, 0.032) * (car.len > 7 ? 0.5 : 1) - (car.dive || 0)) * 72 - (car.dvV || 0) * 5.2) * dq; car.dive = (car.dive || 0) + car.dvV * dq; }   // 설 때 앞이 숙었다가 한 번 되튄다(그림만)
    car.mesh.position.set(car.pos.x, car.y + lift(car, dt), car.pos.z); car.mesh.rotation.set(car.pitch + (car.dive || 0), car.heading, 0);
    // 운전자·휴대전화는 가까운 차(90m)만 그린다. 손에 든 폰은 조금씩 오르내린다(화면을 만지는 손)
    if (car.driverMesh && self.player) {
      var ddx = car.pos.x - self.player.pos.x, ddz = car.pos.z - self.player.pos.z, nearD = ddx * ddx + ddz * ddz < 90 * 90;
      car.driverMesh.visible = nearD;
      if (car.phoneMesh) { car.phoneMesh.visible = nearD; car.phoneMesh.position.y = car.phoneY + Math.sin(self.time * 2.3 + car.id) * 0.012; }
      if (car.mountMesh) car.mountMesh.visible = nearD;
    }
    car.brakeLamp.visible = car.braking;
    var blinkOn = car.signal && ((self.time * 1.6) % 1) < 0.5;
    for (var bi2 = 0; bi2 < car.blinkL.length; bi2++) { car.blinkL[bi2].visible = !!(blinkOn && car.signal === 'L'); car.blinkR[bi2].visible = !!(blinkOn && car.signal === 'R'); }
    if (car.violation) {
      car.marker.position.y = (car.isBus ? 4.2 : 3.2) + Math.sin(self.time * 4) * 0.2;
      if (self.time - car.violation.t > cfg.VIOLATION_MEMORY && car.mode === 'drive') { car.violation = null; car.marker.visible = false; }
    }
  }
  // ⑮ 유턴 「방해할 우려」(§18① · T-Book v23.35 「우려」 요건): 반원에 들어서는 순간 교차로 35m 안에 달리는(2m/s 넘게) 다른 차가 있으면 위반으로 기록한다.
  //  순찰차도 「다른 차마」다. 둘레가 비어 있으면 기록하지 않는다(요건이 없다). 게임 설계값: 35m · 2m/s.
  function uturnCheck(car, N) {
    car.laneIdx = car.uLane !== undefined ? car.uLane : car.laneIdx; car.uTurnAt = self.time;
    var near = 0;
    for (var i = 0; i < cars.length; i++) { var o = cars[i]; if (o === car || o.mode !== 'drive' || o.v < 2) continue; if (Math.hypot(o.pos.x - N.x, o.pos.z - N.z) < 35) near++; }
    var pl = self.player; if (pl && pl.telemetry && Math.abs(pl.telemetry.speed || 0) > 2 && Math.hypot(pl.pos.x - N.x, pl.pos.z - N.z) < 35) near++;
    car.uNear = near;
    if (near > 0) { car.uBlock = true; self.stats.violations++; flag(car, 'uturn', N, self.witness(car)); }
  }
  // ⑳ 불법 주정차(v0.10.61 · T-Book v23.35): 운전자 없이 횡단보도 10m 안(§32 5호)에 세워 둔 차. 정차 유도 대상이 아니다 — 사진 채증 후 과태료 통지.
  //  opts: node·d(그 교차로로 들어가는 접근로) · type. 없으면 플레이어 앞 교차로. 앞범퍼가 정지선 약 0.5m 뒤 · 갓길(차로 밖).
  this.spawnParked = function (opts) {
    opts = opts || {}; var pl = self.player;
    var d = opts.d !== undefined ? opts.d : (pl ? TG.headingToDir(pl.heading) : 0);
    var N = opts.node || (pl ? city.nodeAhead(pl.pos.x, pl.pos.z, d, 30) : null); if (!N) return null;
    if (opts.maxD && pl && Math.hypot(N.x - pl.pos.x, N.z - pl.pos.z) > opts.maxD) return null;
    var rd = city.roadOf(N, d); if (!rd || !city.nodeFrom(N, (d + 2) % 4)) return null;
    var type = opts.type || TG.pick(rng, ['sedan', 'hatch', 'suv']), T = TG.vehmesh.TYPES[type];
    var f = TG.DIR_VEC[d], r = [-f[1], f[0]], off = city.shoulderOff(rd.axis, rd.idx) - 0.6, back = city.stopDist(N, d) + T.l / 2 + 0.5;
    var x = N.x - f[0] * back + r[0] * off, z = N.z - f[1] * back + r[1] * off;
    for (var i = 0; i < cars.length; i++) if (Math.hypot(cars[i].pos.x - x, cars[i].pos.z - z) < 7) return null;   // 겹치면 놓지 않는다
    var c = makeCar(type, x, z, TG.DIR_HEADING[d], { violator: false, straight: true, trait: null, noLicense: false, mount: false });
    c.mode = 'parked'; c.v = 0; c.cruise = 0; c.speedK = 0; c.path = []; c.route = null; c.lastNode = null;
    c.illegalPark = true; c.parkNode = N; c.parkD = d; c.parkCw = +(back - T.l / 2 - city.crossFar(N, d)).toFixed(1);   // 횡단보도 바깥 끝까지(음수면 이미 걸침)
    if (c.driverMesh) c.driverMesh.visible = false;   // 운전자 부재 — 창 너머 빈 자리
    var hy = city.heightAt ? city.heightAt(x, z, 0) : 0; c.y = isFinite(hy) ? hy : 0; c.mesh.position.y = c.y + lift(c);
    return c;
  };
  // 위반은 목격 여부와 상관없이 차량에 기록한다(터치 단속 퀴즈의 정답 근거). 화살표·HUD 알림은 플레이어가 목격했을 때만.
  function flag(car, type, node, seen) {
    if (car.pilot) return;   // 🤖 오토 모드 길잡이(보이지 않는다)는 위반 기록 대상이 아니다
    if (car._cited) return;   // 방금 통고서를 받은 차(js/stopwork.js)
    if (car.violation && car.violation.seen && !seen) return;
    car.violation = { type: type, t: self.time, node: node, seen: !!seen }; car.marker.visible = !!seen;
    if (car.pendingAlso) { car.violation.also = car.pendingAlso; car.pendingAlso = null; }   // 함께 위반 — 알림이 나가기 전에 붙인다
    if (self.onFlag) self.onFlag(car, type, node);   // 📈 교통시설 효과 기록(facil.onFlag)
    if (seen) { self.stats.witnessed++; self.onEvent('witness', car); } else car.unseen++;
  }
  this.witness = function (car) {
    var pl = self.player; if (!pl) return false;
    var dx = car.pos.x - pl.pos.x, dz = car.pos.z - pl.pos.z, dist = Math.hypot(dx, dz);
    if (dist > cfg.WITNESS_DIST) return false;
    if (dist < 25) return true;
    var pf = pl.forward(); return (dx * pf[0] + dz * pf[1]) / (dist || 1) > Math.cos(cfg.WITNESS_FOV * Math.PI / 180);
  };

  var spawnT = 0;
  this.resetSpawn = function () { spawnT = 0; nextId = 1; self.time = 0; hwFeedT = 0; pkBlk = { t: -1, m: {}, until: {} }; };   // 🧪 시뮬레이션: 근무 시작마다 스폰 시계·차 번호·시계를 처음으로(차 번호로 화물 차로를 가른다 — 안 되돌리면 판마다 차로가 달라졌다)
  this.update = function (dt, budget) {
    self.time += dt; spawnT -= dt;
    var hz = hwZones(); if (hz && hz.some(function (Z) { return Z.hw; })) { var st9 = 0; cars.forEach(function (c) { if (c.mode === 'incident') st9++; }); budget = Math.max(budget, 18) + st9; }   // 🛣 고속도로 현장 — 서 있는 차는 대수에서 뺀다
    if (spawnT <= 0) { spawnT = 0.5; if (cars.length < budget) spawn(); }
    for (var i = 0; i < cars.length; i++) drive(cars[i], dt);
    for (var pk = cars.length - 1; pk >= 0; pk--) {   // ⑳ 불법 주정차: 보이면 기록(화살표) · 멀어지면 치운다(단속 중인 차는 남긴다)
      var pc = cars[pk]; if (pc.mode !== 'parked') continue;
      if (pc.illegalPark && !pc.parkDone && !pc.violation && self.witness(pc)) { self.stats.violations++; flag(pc, 'parking', pc.parkNode, true); }
      if (self.player && Math.hypot(pc.pos.x - self.player.pos.x, pc.pos.z - self.player.pos.z) > cfg.DESPAWN * 1.6 && !pc.keep) remove(pc);
    }
    for (var li = litters.length - 1; li >= 0; li--) {   // 던져진 꽁초: 포물선으로 떨어져 2초 뒤 사라진다
      var lt = litters[li]; lt.t += dt; lt.vy -= 9.8 * dt;
      var gnd = lt.ground || 0.03;
      lt.m.position.x += lt.vx * dt; lt.m.position.y = Math.max(gnd, lt.m.position.y + lt.vy * dt); lt.m.position.z += lt.vz * dt;
      if (lt.m.position.y <= gnd) { lt.vx *= 0.5; lt.vz *= 0.5; }
      if (lt.t > (lt.life || 2.5)) { scene.remove(lt.m); litters.splice(li, 1); }
    }
    var pl = self.player;
    if (pl) for (var k = cars.length - 1; k >= 0; k--) {
      var c = cars[k]; if (c.mode !== 'drive' || c.violation || c.incident || c.chase) continue;   // 추격 대상은 멀어도 지우지 않는다
      var far = city.frameAt(pl.pos.x, pl.pos.z, pl.heading).kind === 'link' ? cfg.DESPAWN * 3.0 : cfg.DESPAWN;   // 링크(고속도로)에서는 멀리까지 남겨 둔다 — 달리다 차가 사라지지 않게
      var ddp = Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z), pfd = pl.forward(), inView = (c.pos.x - pl.pos.x) * pfd[0] + (c.pos.z - pl.pos.z) * pfd[1] > 0;
      if (c.hwFeed && hwAhead(c)) continue;   // 고속도로 현장으로 오는 차는 멀어도 둔다
      if (ddp > far && (!inView || ddp > far * 1.8)) remove(c);   // 시야 앞의 차는 훨씬 멀어질 때까지 남긴다(눈앞에서 사라지지 않게)
      else if (!c.route && !c.lastNode) remove(c);
    }
  };
  // 좌표가 NaN 이 된 차는 즉시 치운다 — 한 대만 있어도 접촉 판정을 타고 플레이어까지 번진다
  this.sweepNaN = function () {
    for (var i = cars.length - 1; i >= 0; i--) {
      var c = cars[i];
      if (!isFinite(c.pos.x) || !isFinite(c.pos.z) || !isFinite(c.v) || !isFinite(c.heading)) remove(c);
    }
  };
  // 차끼리 겹침은 **차체 사각형**으로 본다(4축 SAT). 전에는 원 하나(car.radius)로 봤는데
  // 버스 3.96m + 승용 1.67m = 5.63m 가 **차로 폭 3.5m 보다 넓어서**, 옆 차로에서 나란히 달리는 차가
  // 매 프레임 「겹쳤다」로 잡혀 서로 속도를 반으로 깎았다. 6m/s 가 몇 초면 0 이 되고, 멈춘 차는
  // 차로를 막아 그 뒤로 줄이 섰다 — 소유자 「차들이 그냥 서있는데 이것도 버그」(실측: 180초 동안
  // 녹색인데도 두 대가 176초를 멈춘 채, v 가 매 프레임 절반씩 6→3→1.5→…→0.05).
  // 속도는 **뒤에서 파고든 쪽만** 깎는다. 스쳐 지나가는 차까지 세우면 같은 교착이 다시 난다.
  function obbHit(a, b) {
    var ax = Math.sin(a.heading), az = Math.cos(a.heading), bx = Math.sin(b.heading), bz = Math.cos(b.heading);
    var A = [[ax, az], [-az, ax]], B = [[bx, bz], [-bz, bx]];
    var ea = [(a.len || 4.4) / 2 + 0.10, (a.wid || 1.8) / 2 + 0.08], eb = [(b.len || 4.4) / 2 + 0.10, (b.wid || 1.8) / 2 + 0.08];
    var dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
    if (!(dx * dx + dz * dz < 64) || !(dx * dx + dz * dz >= 0)) return null;   // 8m 밖은 볼 필요가 없다 + NaN 방어
    var axes = [A[0], A[1], B[0], B[1]], best = 1e9, bax = 0, baz = 0;
    for (var i = 0; i < 4; i++) {
      var L = axes[i], dist = dx * L[0] + dz * L[1];
      var ra = ea[0] * Math.abs(A[0][0] * L[0] + A[0][1] * L[1]) + ea[1] * Math.abs(A[1][0] * L[0] + A[1][1] * L[1]);
      var rb = eb[0] * Math.abs(B[0][0] * L[0] + B[0][1] * L[1]) + eb[1] * Math.abs(B[1][0] * L[0] + B[1][1] * L[1]);
      var pen = ra + rb - Math.abs(dist);
      if (!(pen > 0)) return null;
      if (pen < best) { best = pen; var sgn = dist >= 0 ? 1 : -1; bax = L[0] * sgn; baz = L[1] * sgn; }
    }
    return { pen: best, ax: bax, az: baz };   // a → b 방향
  }
  var jamT = {};   // 오래 겹쳐 있는 짝(차로 변경으로 올라탄 경우 등) — 교착이면 풀어 준다
  this.separate = function () {
    self.sweepNaN();
    var drop = [];
    for (var i = 0; i < cars.length; i++) for (var j = i + 1; j < cars.length; j++) {
      var a = cars[i], b = cars[j], key = a.id + '-' + b.id;
      var hit = obbHit(a, b);
      if (!hit) { if (jamT[key] !== undefined) delete jamT[key]; continue; }
      var half = hit.pen / 2;
      a.pos.x -= hit.ax * half; a.pos.z -= hit.az * half; b.pos.x += hit.ax * half; b.pos.z += hit.az * half;
      var afx = Math.sin(a.heading), afz = Math.cos(a.heading), bfx = Math.sin(b.heading), bfz = Math.cos(b.heading);
      if (afx * hit.ax + afz * hit.az > 0.5) a.v *= 0.5;            // a 가 b 쪽으로 달려 들어갔다
      if (bfx * -hit.ax + bfz * -hit.az > 0.5) b.v *= 0.5;
      jamT[key] = (jamT[key] || 0) + 1 / 60;
      // 3초 넘게 겹친 채 둘 다 서 있으면 교착이다 — 옆으로 벌려 주고, 그래도 안 풀리면 멀리 있는 한 대를 지운다
      if (jamT[key] > 3 && a.v < 0.6 && b.v < 0.6) {
        a.pos.x -= -afz * 0.35; a.pos.z -= afx * 0.35; b.pos.x += -afz * 0.35; b.pos.z += afx * 0.35;
        if (jamT[key] > 8) { var pl0 = self.player, far = b; 
          if (pl0) far = (Math.hypot(a.pos.x - pl0.pos.x, a.pos.z - pl0.pos.z) > Math.hypot(b.pos.x - pl0.pos.x, b.pos.z - pl0.pos.z)) ? a : b;
          if (!pl0 || Math.hypot(far.pos.x - pl0.pos.x, far.pos.z - pl0.pos.z) > 40) { drop.push(far); delete jamT[key]; }
        }
      }
    }
    for (var k = 0; k < drop.length; k++) if (cars.indexOf(drop[k]) >= 0 && drop[k].mode === 'drive' && !drop[k].chase) remove(drop[k]);
  };
  this.spawn = spawn; this.remove = remove;
  this.setYield = function (car, on) {
    if (on) { if (car.mode === 'drive' || car.mode === 'release') { car.mode = 'yield'; car.yieldT = 0; } }
    else if (car.mode !== 'drive') { car.mode = 'release'; car.yieldT = 3; car.violation = null; car.marker.visible = false; car.busLaneT = 0; if (car.route) car.route.lane = Math.max(car.route.lane, car.isBus ? 0 : 1); }
  };
  this.approachPoint = approachPoint;
  // 오른쪽으로 가장 가까운 난간·방호벽까지의 가로 거리(뒤 back m ~ 앞 ahead m 사이 · 없으면 99)
  this.wallRight = function (pos, heading, y, back, ahead) {
    var T = self.terrain, W = T && T.walls, m = 99; if (!W) return m;
    var fx = Math.sin(heading), fz = Math.cos(heading), rx = -fz, rz = fx;
    for (var i = 0; i < W.length; i++) {
      var w = W[i]; if (Math.abs(w.x1 - pos.x) > 40 || Math.abs(w.z1 - pos.z) > 40 || (w.y !== undefined && Math.abs(w.y - y) > 3)) continue;
      var a1 = (w.x1 - pos.x) * fx + (w.z1 - pos.z) * fz, a2 = (w.x2 - pos.x) * fx + (w.z2 - pos.z) * fz, r1 = (w.x1 - pos.x) * rx + (w.z1 - pos.z) * rz, r2 = (w.x2 - pos.x) * rx + (w.z2 - pos.z) * rz;
      if (Math.max(a1, a2) < -back || Math.min(a1, a2) > ahead) continue;
      var r = Math.min(r1, r2); if (r > 0 && r < m) m = r;
    }
    return m;
  };

  // 🤖 오토 모드(v0.10.176) — 순찰차가 따라갈 **보이지 않는 준법 AI**. cars[] 에 넣지 않아 다른 차·충돌·위반 판정에 끼지 않는다.
  //  신호·정지선·보행자·앞차·차로 규칙은 다른 차와 같은 drive() 가 정한다. 길 밖(주차장 등)에서는 못 만든다(null).
  this.makePilot = function (pl, heading, popt) {
    var h = heading !== undefined ? heading : pl.heading, fr = city.frameAt(pl.pos.x, pl.pos.z, h);
    if (!fr || fr.kind === 'off') return null;
    var id0 = nextId;
    var c = makeCar('sedan', pl.pos.x, pl.pos.z, h, { violator: false, pedViolator: false, trait: null, mount: false, noLicense: false, wanted: false, busLaneViolator: false, laneViolator: false, noSignalViolator: false, brtViol: false, laneIdx: 0 });
    cars.splice(cars.indexOf(c), 1); scene.remove(c.mesh); nextId = id0;
    c.pilot = true; c.straight = !!(popt && popt.straight); c.len = pl.len; c.wid = pl.wid; c.speedK = 1; c.cruise = cfg.AI_CRUISE; c.v = Math.max(0, pl.vF || 0); c.y = pl.y || 0; c.lcCd = 1e9;
    if (fr.kind === 'grid') {
      var d = TG.headingToDir(h), N2 = city.nodeAhead(pl.pos.x, pl.pos.z, d, 0);
      if (!N2) return null;
      var rd = city.roadOf(N2, d), n = city.lanesOf(rd.axis, rd.idx), lat = city.laneFrame(pl.pos.x, pl.pos.z, h).lateral, bl = 0, bd = 1e9;
      for (var k = 0; k < n; k++) { var dd = Math.abs(city.laneOff(rd.axis, rd.idx, k) - lat); if (dd < bd) { bd = dd; bl = k; } }
      c.laneIdx = bl;
      c.path.push(approachPoint(c, N2, d)); c.lastNode = N2; c.lastDir = d; extend(c); extend(c);
    } else {
      var offs = self.terrain.laneOffsets(fr.link.P(fr.i)), l2 = 0, d2 = 1e9;
      for (var j = 0; j < offs.length; j++) { var e2 = Math.abs(offs[j] - fr.lateral); if (e2 < d2) { d2 = e2; l2 = j; } }
      c.laneIdx = l2;
      c.route = { link: fr.link, dirA: fr.dirA, i: fr.i, lane: l2, lanePrev: null }; appendLink(c, 30);
    }
    return c.path.length ? c : null;
  };
  this.drivePilot = function (c, dt) { var sv = self.stats.violations; drive(c, dt); self.stats.violations = sv; };
};
