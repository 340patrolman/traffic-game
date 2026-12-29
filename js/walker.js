// 보행자 모드: 플레이어가 도보 순찰 경찰관(또는 어린이)이 되어 걷는다. 「보행자가 보는 도로」 — 보행 신호등·횡단보도·차량을 보행자 눈높이에서.
// 규칙(도로교통법 제5조 신호 준수 · 제10조 횡단 방법): 횡단보도 밖 차도 진입 = 무단횡단, 적색 보행 신호에 횡단보도 진입 = 신호위반 보행,
// 녹색에 건너서 반대편 보도에 닿으면 안전 횡단(+). 차에 닿으면 즉시 실패. 목적지(사거리 모퉁이)를 차례로 찾아간다.
// 몸·동작은 TG.Character(관절 리그): 걷기·달리기·서기·손 들기·수신호(stop/go)·시선.
TG.Walker = function (scene, city, terrain, cfg, opts) {
  var self = this; opts = opts || {};
  this.kid = !!opts.kid; this.hand = 0; this.gesture = null; this.look = 0; this.lookScan = false;   // hand: 손 들기 남은 초, gesture: 'stop'|'go'|'wave', look: 머리 방향(rad)
  this.pos = { x: 0, z: 0 }; this.heading = 0; this.y = 0.2; this.v = 0; this.vF = 0; this.vx = 0; this.vz = 0;   // vF: 차량 AI(leadOf)가 앞차 속도로 읽는다
  this.radius = this.kid ? 0.35 : 0.45; this.len = 0.6; this.wid = 0.6; this.siren = false; this.signal = null; this.controls = { throttle: 0, brake: 0, steer: 0, reverse: 0 };
  this.telemetry = { speed: 0, ratio: 0, understeer: false, oversteer: false, skid: 0, stopDist: 0, kappa: 0, offroad: false, slope: 0, limit: 1 };
  this.spec = { name: this.kid ? '어린이 보행' : '도보 순찰', maxSpeed: 4.2, powertrain: 'foot', latMax: 1 };
  this.gear = 'D'; this.walkT = 0; this.moving = false;
  var rig = TG.Character.build(this.kid ? 'kid' : 'officer', this.kid ? { model: opts.model } : !TG.Humans || !TG.Humans.avatarKind ? {} : { model: TG.Humans.avatarKind() }), g = rig.group;   // 걷는 나는 「내 경찰관」
  this.rig = rig; g.userData.walker = this; scene.add(g); this.mesh = g;
  // 목적지 표지: 높은 빛기둥 + 바닥 고리
  var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffcf3f, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  var ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.2, 32), new THREE.MeshBasicMaterial({ color: 0xffcf3f, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; beam.visible = false; ring.visible = false; scene.add(beam); scene.add(ring);
  this.marker = null;
  this.setMarker = function (m) { this.marker = m; beam.visible = ring.visible = !!m; if (m) { var y = terrain ? terrain.footAt(m.x, m.z) : 0; beam.position.set(m.x, y + 20, m.z); ring.position.set(m.x, y + 0.12, m.z); } };
  // 목표 빔은 **찾을 때** 쓰는 것이다. 바로 앞에 서면 빔이 대상을 가린다 —
  // 교차로 근무에서 노란 기둥이 제어함을 반쯤 덮었다(화면 점검에서 발견). 6m 안에서는 바닥 고리만 남긴다.
  // 다만 **영아 교실**에서는 빛기둥이 「가리키는 손가락」이라 바로 앞이어도 남긴다(markerKeep).
  this.markerKeep = false;
  this.markerFade = function () {
    if (!this.marker) return;
    var d = Math.hypot(this.marker.x - this.pos.x, this.marker.z - this.pos.z);
    beam.visible = this.markerKeep || d > 6;
  };


  // 🌂 **투명 우산** — 비 오는 날에는 앞이 잘 보이는 투명 우산을 쓴다(소유자 제공 자료: 경기도교육청 등·하굣길).
  // 우산도 코드로 만든다(외부 이미지 0). 비닐이 비쳐 보이게 반투명이고, 오른손 쪽에 든다.
  // 🚲 자전거 교실 — 자전거를 **타거나(ride)** 옆에서 **끌고(walk)** 간다. 자전거는 부품 메시(vehmesh 'bike', 탑승자 없음)를 이 몸에 붙인다.
  //  ride: 스틱 위 = 페달, 아래·브레이크 단추 = 브레이크, 좌우 = 핸들(속도가 붙을수록 잘 돈다). 몸은 앉은 자세(Character.pose 'ride').
  //  walk: 걷는 몸 그대로, 자전거는 오른쪽 옆에서 같이 굴러간다. 제동 감속 dec 는 교실이 바꾼다(브레이크 없는 픽시 = 1.0).
  this.bike = null; this.riding = false; this.ride = { vmax: 5.5, acc: 1.6, dec: 3.5, coast: 0.18 }; this.brakeHold = false; this.braking = false; this.leanZ = 0;
  var bikeMat = null, BK = 0.75, DROP = 1.03 * (1 - BK);   // (v0.10.209) 아이 몸에 맞춘 자전거(배율)와 그만큼 낮아진 안장 높이 — 어른 크기라 멈추면 딛는 발이 37cm 떠 있었다(게임 설계값)
  this.setBike = function (mode) {
    if (mode && !this.bike) {
      bikeMat = bikeMat || new THREE.MeshLambertMaterial({ vertexColors: true });
      var bm = new THREE.Mesh(TG.vehmesh.build('bike', 0x2f8f5a, false, { noRider: true }), bikeMat); bm.castShadow = true; bm.scale.setScalar(BK);
      g.add(bm); this.bike = bm;
    }
    if (this.bike) this.bike.visible = !!mode;
    var wasRiding = this.riding;
    this.riding = mode === 'ride';
    if (this.bike) { if (this.riding) this.bike.position.set(0, DROP, 0.24); else this.bike.position.set(-0.62, -0.02, 0.35); }   // +x 가 몸 왼쪽 — 끌 때는 오른쪽 옆
    if (this.riding && !wasRiding) { TG.Character.pose(rig, 'ride'); this.v = Math.min(this.v, 1.0); }
    // 내릴 때 **자세를 되돌린다** — 안 되돌리면 탈 때의 벌린 다리·굽힌 허리가 그대로 남아 어색하게 서 있다
    // (소유자 2026-09-16: 「자전거를 타고 있다가 내렸을 때 다리를 너무 벌리고 서 있어서 부자연스러워」).
    if (!this.riding && wasRiding) {
      rig.frozen = false; this.leanZ = 0; g.rotation.z = 0; this.v = Math.min(this.v, 1.2);
      if (TG.Character.pose) TG.Character.pose(rig, 'stand');
      // 벌린 다리는 `pose` 가 되돌리지 않는다 — 걷기 애니메이션은 엉덩이·무릎의 **x 회전만** 쓰기 때문에
      // 탈 때 준 좌우 벌림(rotation.z ±0.42)이 그대로 남아 있었다. 그것을 직접 0 으로 돌린다.
      var J0 = rig.joints; if (J0) { J0.hpL.rotation.z = 0; J0.hpR.rotation.z = 0; J0.hpL.rotation.y = 0; J0.hpR.rotation.y = 0; }
      rig.frozen = false;
      TG.Character.animate(rig, { speed: 0, moving: false, hand: 0, look: 0 }, 0.016);   // 선 자세로 한 프레임 정리
    }
    return mode || null;
  };
  this.setUmbrella = function (on) {
    if (on && !this.umbrella) {
      var g = new THREE.Group();
      var canopy = new THREE.Mesh(new THREE.SphereGeometry(0.52, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshLambertMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
      canopy.position.set(0, 1.62, 0); g.add(canopy);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.016, 6, 20), new THREE.MeshLambertMaterial({ color: 0x7fd0ff }));
      rim.rotation.x = Math.PI / 2; rim.position.set(0, 1.62, 0); g.add(rim);
      var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6), new THREE.MeshLambertMaterial({ color: 0x5a6a86 }));
      shaft.position.set(0, 1.26, 0); g.add(shaft);
      g.position.set(0.22, 0, 0.04);
      var hl = TG.Humans && this.rig ? TG.Humans.heightLocal(this.rig) : null;   // 사람 모델은 키가 달라 우산 높이를 맞춘다(머리 위 0.28m)
      if (hl) g.position.y = hl + 0.28 - 1.62;
      if (this.rig && this.rig.group) this.rig.group.add(g); else this.mesh.add(g);
      this.umbrella = g;
    }
    if (this.umbrella) this.umbrella.visible = !!on;
    return !!(this.umbrella && this.umbrella.visible);
  };

  this.forward = function () { return [Math.sin(this.heading), Math.cos(this.heading)]; };
  this.speedKmh = function () { return this.v * 3.6; };
  this.teleport = function (x, z, h) { this.pos.x = x; this.pos.z = z; if (h !== undefined) this.heading = h; this.v = 0; this.jumped = true; this.sync(); };   // jumped: 카메라를 즉시 따라오게
  this.resync = function () { this.sync(); };
  this.setSiren = function () {}; this.setView = function () {};
  this.eyeHeight = function () { return this.kid ? 1.08 : 1.62; };
  this.eyeWorld = function () { return new THREE.Vector3(this.pos.x, this.y + this.eyeHeight(), this.pos.z); };
  this.sync = function (dt) {
    this.y = terrain ? terrain.footAt(this.pos.x, this.pos.z, this.y, dt) : 0;   // 그려진 바닥(보도 0.2 · 차도 0.05)에 선다
    rig.baseY = this.y; g.position.x = this.pos.x; g.position.z = this.pos.z; g.rotation.y = this.heading;
    if (this.riding) {
      // 멈추면 왼발 쪽으로 살짝 기울여 선다. 몸은 낮은 안장에 맞춰 DROP 만큼 내리고, 바퀴가 닿은 자리를 축으로 기운다
      var foot = this.v > 0.2 ? 0 : 1; this.footK = dt ? (this.footK || 0) + (foot - (this.footK || 0)) * Math.min(1, dt * 7) : foot;
      var ln = (this.leanZ || 0) - 0.2 * this.footK, dw = DROP * (g.scale.y || 1);
      g.rotation.z = ln; g.position.y = this.y - dw * Math.cos(ln); g.position.x += dw * Math.sin(ln) * Math.cos(this.heading); g.position.z -= dw * Math.sin(ln) * Math.sin(this.heading);
      var J = rig.joints;
      if (J) {
        if (J.neck) J.neck.rotation.y = this.look || 0;
        // 🚲 페달 밟기(v0.10.56 · 소유자 「자전거를 타는 동작이 안 나와 자연스럽지 않아」) — 크랭크는 1m 에 약 1.25rad(바퀴 둘레 × 기어비 ≈ 5m/바퀴)
        //  무릎이 올라올 때 더 굽고, 두 다리는 반 바퀴 어긋난다. 서 있으면(0.2m/s 아래) 왼발을 땅에 내린다.
        if (this.v > 0.2) {
          this.crank = ((this.crank || 0) + this.v * 1.25 * (dt || 0.016)) % (Math.PI * 2);
          var a = this.crank, sL = Math.sin(a), sR = Math.sin(a + Math.PI);
          J.hpL.rotation.x = -1.0 - 0.30 * sL; J.knL.rotation.x = 1.45 + 0.40 * sL;
          J.hpR.rotation.x = -1.0 - 0.30 * sR; J.knR.rotation.x = 1.45 + 0.40 * sR;
          J.hpL.rotation.z = 0.20; J.hpR.rotation.z = -0.20;
        } else {
          J.hpL.rotation.x = -0.06; J.knL.rotation.x = 0.06; J.hpL.rotation.z = 0.24;   // 왼발 땅에
          J.hpR.rotation.x = -1.0; J.knR.rotation.x = 1.55; J.hpR.rotation.z = -0.20;
        }
      }
      if (rig.glb) TG.Humans.sync(rig);
      return;
    }
    var sp = TG.audio.speaking, talking = sp === (this.kid ? 'kid' : 'officer');
    TG.Character.animate(rig, { speed: this.v, moving: this.moving, hand: this.hand, gesture: this.gesture, look: this.look, lookScan: this.lookScan, talking: talking, smile: !!this.smile, nobaton: !!this.nobaton }, dt || 0.016);
    if (this.bike && this.bike.visible) this.bike.position.y = (this.y - g.position.y) / (g.scale.y || 1);   // 끌 때 바퀴는 땅에 — 걷는 몸의 위아래 움직임을 따라가지 않는다
  };
  this.raiseHand = function (sec) { this.hand = sec || 3; };
  // move: {x, y, run} — 카메라 기준(위 = 카메라가 보는 방향). camYaw: 카메라가 향하는 헤딩
  this.update = function (dt, move, camYaw) {
    var mx = move.x, my = move.y, mag = Math.min(1, Math.hypot(mx, my));
    var want = 0, dir = null;
    if (this.riding) {
      var R = this.ride, thr = my > 0.12 ? Math.min(1, my) : 0, brk = Math.max(this.brakeHold ? 1 : 0, my < -0.12 ? Math.min(1, -my) : 0);
      if (brk > 0) this.v = Math.max(0, this.v - R.dec * brk * dt);
      else if (thr > 0) this.v = Math.min(R.vmax, this.v + R.acc * Math.max(0.15, 1 - this.v / R.vmax) * thr * dt);
      else this.v = Math.max(0, this.v - R.coast * dt);
      var steerRate = this.v > 0.25 ? 0.55 + 0.85 * Math.min(1, this.v / 3.5) : 0.35;
      if (Math.abs(mx) > 0.08) this.heading -= mx * steerRate * dt;              // 오른쪽으로 밀면 오른쪽으로 돈다(헤딩이 줄어든다)
      this.leanZ += (mx * 0.22 * Math.min(1, this.v / 3) - this.leanZ) * Math.min(1, dt * 6);
      this.braking = brk > 0; this.running = false;
      if (this.hand > 0) this.hand -= dt;
    } else {
    if (mag > 0.08) {
      // 스틱 위(+y) = camYaw 방향, 오른쪽(+x) = 그 우측
      var fx = Math.sin(camYaw), fz = Math.cos(camYaw), rx = -fz, rz = fx;
      var dx = fx * my + rx * mx, dz = fz * my + rz * mx, dl = Math.hypot(dx, dz) || 1;
      dir = Math.atan2(dx / dl, dz / dl);
      want = move.run ? (this.kid ? 3.4 : 4.2) : (this.kid ? 1.25 : 1.5) * Math.max(0.5, mag);   // 달리기는 「달리기」 버튼/Shift/A 로만(스틱 끝까지 밀어도 걷는다)
      this.running = !!move.run;
    }
    if (this.hand > 0) this.hand -= dt;
    this.v += ((want - this.v) * Math.min(1, dt * (want > this.v ? 6 : 9)));
    // 방향 전환: 급회전 금지 — 최대 3.2rad/s, 작은 각도는 부드럽게(MMORPG 식: 살짝 밀면 살짝 휜다)
    if (dir !== null) { var d = TG.wrapAngle(dir - this.heading), stp = Math.min(Math.abs(d), (1.6 + 2.2 * Math.abs(d)) * dt); this.heading += Math.sign(d) * stp; }
    }
    var f = this.forward(), nx = this.pos.x + f[0] * this.v * dt, nz = this.pos.z + f[1] * this.v * dt;
    var c = city.collideCircle(nx, nz, 0.4); this.pos.x = c.x; this.pos.z = c.z;
    this.vx = f[0] * this.v; this.vz = f[1] * this.v; this.vF = this.v;
    this.moving = this.v > 0.15; if (this.moving) this.walkT += dt * (6 + this.v * 2.2);
    this.telemetry.speed = this.v; this.controls.throttle = want > 0 ? 1 : 0;
    this.markerFade();
    this.sync(dt);
    if (this.marker) ring.rotation.z += dt * 0.8;
  };
  this.dispose = function () { scene.remove(g); scene.remove(beam); scene.remove(ring); };
  this.sync();
};

// 보행 규칙 판정: 지금 어디에 서 있는가. { where: 'sidewalk'|'crosswalk'|'road'|'box'|'off', node, d, crossAxis, walk }
TG.walkerPlace = function (city, signals, x, z) {
  if (!city.onRoad(x, z)) return { where: city.onSidewalk(x, z) ? 'sidewalk' : 'off' };
  if (city.inIntersection(x, z)) return { where: 'box' };
  var i = city.nearestIdx(city.xs, x), j = city.nearestIdx(city.zs, z), node = city.nodes[i][j];
  for (var d = 0; d < 4; d++) {
    var f = TG.DIR_VEC[d], r = [-f[1], f[0]], dx = x - node.x, dz = z - node.z, along = dx * f[0] + dz * f[1], lat = dx * r[0] + dz * r[1];
    var rd = city.roadOf(node, d), half = city.halfOf(rd.axis, rd.idx), cn = city.crossNear(node, d), cf = city.crossFar(node, d);
    // 접근로 d 의 횡단보도는 교차로 앞(along < 0 쪽)에 있다
    if (along <= -cn + 0.3 && along >= -cf - 0.3 && Math.abs(lat) <= half + 0.2) {
      var crossAxis = rd.axis;   // 건너는 도로의 축
      return { where: 'crosswalk', node: node, d: d, crossAxis: crossAxis, walk: signals.pedWalk(node, crossAxis), remain: signals.pedRemain(node, crossAxis), flash: signals.pedFlash(node, crossAxis) };
    }
  }
  return { where: 'road' };
};
