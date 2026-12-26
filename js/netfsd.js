// 자율주행 화면(net.html) — 최신 자율주행 차 화면처럼: 어두운 인식 화면 · 갈 길을 파란 띠로 · 주변 차·보행자에 인식 상자 · 지금 무슨 판단을 하는지 한 줄.
//   대로도 골목도: 목적지를 스스로 정해 돌아다닌다(🛣 대로 · 🏘 골목). 골목에는 길가 주차 차량과 길을 건너는 사람을 둔다(둘 다 설계값 — 실제 자료 아님).
//   실제 차의 자율주행 장치를 본뜬 것이 아니라 게임의 표현이다. 특정 제조사의 로고·서체는 쓰지 않는다.
(function () {
  'use strict';
  var F = TGN.fsd = { pref: true, goal: 'mix' };
  var ready = false, scene, themed = false, saved = null, ui, ribbon, stopBar, boxes = [], labels = [], peds = [], parked = [], greyMat, leadMat, parkMat;
  var edges = null, nextIsAlley = true, stuckT = 0, camH = null, camPos = null, camLook = null, pedT = 0;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function dutyOn() { return !!(TGN.duty && TGN.duty.active); }
  function showOn() { return !!(TGN.show && TGN.show.active); }   // 보여주기 — 목적지는 보여주기가 정한다
  function copOn() { return !!(TGN.cop && TGN.cop.active); }   // 단속 근무 — 큰길로만 다니고, 인식 화면 대신 보통 화면
  function links() { return TGN.links(); }
  function at(L, s, lat) { var a = L.at(s); return { x: a.x - a.tz * lat, z: a.z + a.tx * lat, tx: a.tx, tz: a.tz }; }

  // ---------------------------------------------------------------- 준비
  F.init = function () {
    scene = TGN.scene();
    greyMat = new THREE.MeshLambertMaterial({ color: 0x9fadc4, emissive: 0x1b2433 });
    leadMat = new THREE.MeshLambertMaterial({ color: 0xffb347, emissive: 0x5a3200 });
    parkMat = new THREE.MeshLambertMaterial({ color: 0x66738a, emissive: 0x10151f });
    makeParked(); makeRibbon(); makeBoxes(); makePeds(); makeUi(); ready = true;
    var q = /[?&]fsd=(\w+)/.exec(location.search);
    if (q) setTimeout(function () { if (q[1] === 'alley') F.go('alley'); else TGN.setAuto(true); }, 300);
  };
  function makeParked() {
    var by = TGN.parkedBy = {}, types = ['sedan', 'hatch', 'suv', 'sedan', 'van'], cols = [0xd9dce0, 0x23262b, 0x8b9099, 0x1d3f7a, 0xf4f4f4];
    links().forEach(function (L) {
      if (!L.alley || !L.through || L.len < 40) return;
      for (var s = 18; s < L.len - 18; s += 26) {
        if (TGN.rnd() > 0.26 || parked.length >= 90) continue;
        var p = at(L, s, L.half + 0.55), m = TGN.carMesh(types[parked.length % types.length], cols[parked.length % cols.length]);
        m.position.set(p.x, 0.02, p.z); m.rotation.y = Math.atan2(p.tx, p.tz); scene.add(m);
        parked.push({ mesh: m, x: p.x, z: p.z, h: m.rotation.y }); (by[L.id] = by[L.id] || []).push(s);
      }
    });
  }
  var NR = 72;
  function makeRibbon() {
    var geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NR * 4 * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NR * 4 * 4), 4));
    for (var i = 0; i < NR - 1; i++) for (var k = 0; k < 3; k++) { var a = i * 4 + k, b = a + 1, c = a + 4, d = a + 5; idx.push(a, b, d, a, d, c); }
    geo.setIndex(idx);
    ribbon = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    ribbon.frustumCulled = false; ribbon.renderOrder = 6; ribbon.visible = false; scene.add(ribbon);
    stopBar = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.55), new THREE.MeshBasicMaterial({ color: 0xff4a3d, transparent: true, opacity: 0.95, fog: false }));
    stopBar.renderOrder = 7; stopBar.visible = false; scene.add(stopBar);
  }
  function makeBoxes() {
    var eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    for (var i = 0; i < 18; i++) { var l = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x6fb1ff, transparent: true, opacity: 0.9, fog: false })); l.visible = false; l.renderOrder = 8; scene.add(l); boxes.push(l); }
  }
  var PSHIRT = [0xf2c14e, 0xe8765c, 0x7cc4a8, 0xc9a0e8, 0xe8e4da, 0x3b6fd1, 0xd94f4f], PPANTS = [0x39455c, 0x2b3140, 0x5a5048, 0x4a5a6a], PSKIN = [0xf1c9a5, 0xd9a06e, 0xb5794f], PHAIR = [0x1a1a1a, 0x3a2a1a, 0x5a3a2a, 0x8a8f98];
  function pedMesh() {
    var i = peds.length, g;
    if (TG.Character && TG.Character.build) {   // 본 게임 행인 — 얼굴·머리·신발·가방, 무릎·팔꿈치가 굽는 관절 리그
      var rig = TG.Character.build('civilian', { shirt: PSHIRT[i % PSHIRT.length], pants: PPANTS[(i * 3) % PPANTS.length], skin: PSKIN[i % PSKIN.length], hair: PHAIR[(i * 5) % PHAIR.length], hairStyle: i % 4, bag: i % 4 === 2 });
      g = new THREE.Group(); g.add(rig.group); g.userData.rig = rig; g.userData.legs = [{ rotation: {} }, { rotation: {} }]; return g;
    }
    g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.8, 10), new THREE.MeshLambertMaterial({ color: PSHIRT[i % PSHIRT.length] })); body.position.y = 1.02; g.add(body);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf0cba8 })); head.position.y = 1.6; g.add(head);
    var legs = [];
    [-0.1, 0.1].forEach(function (x) { var p = new THREE.Group(); p.position.set(x, 0.64, 0); var m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.64, 0.15), new THREE.MeshLambertMaterial({ color: 0x39455c })); m.position.y = -0.32; p.add(m); g.add(p); legs.push(p); });
    g.userData.legs = legs; return g;
  }
  function makePeds() { for (var i = 0; i < 9; i++) { var m = pedMesh(); m.visible = false; scene.add(m); peds.push({ mesh: m, on: false, ob: { x: 0, z: 0, r: 0.4, tag: 'ped' }, phase: 0 }); } }

  function makeUi() {
    var css = document.createElement('style');
    css.textContent = '#h_auto{display:none!important}' +
      '#fsd{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(26px + env(safe-area-inset-bottom));width:min(430px,92vw);background:rgba(10,15,24,.86);border:1px solid rgba(80,150,255,.45);border-radius:18px;padding:10px 14px;display:none;z-index:3;box-shadow:0 6px 30px rgba(0,0,0,.45)}' +
      '#fsd .row{display:flex;align-items:center;gap:12px}#fsd .big{font-size:17px;font-weight:800;line-height:1.3;word-break:keep-all}#fsd .sm{font-size:12px;opacity:.72;margin-top:2px}' +
      '#fsd .lamps{display:flex;flex-direction:column;gap:3px;background:#05080d;border-radius:8px;padding:5px;flex:none}#fsd .lamps i{width:11px;height:11px;border-radius:50%;background:#26303f;display:block}' +
      '#fsd .lamps i.r{background:#ff4a3d;box-shadow:0 0 8px #ff4a3d}#fsd .lamps i.y{background:#ffc531;box-shadow:0 0 8px #ffc531}#fsd .lamps i.g{background:#35e07a;box-shadow:0 0 8px #35e07a}' +
      '#fsd .goal{display:flex;gap:6px;margin-top:8px}#fsd button{flex:1;background:rgba(255,255,255,.1);color:#fff;border:0;border-radius:9px;padding:6px 4px;font-size:12px}#fsd button.on{background:#2f6fe0}' +
      '.fsdl{position:fixed;transform:translate(-50%,-100%);background:rgba(10,15,24,.82);border:1px solid #6fb1ff;border-radius:6px;padding:1px 6px;font-size:11px;font-weight:700;white-space:nowrap;display:none;pointer-events:none;z-index:2}' +
      'body.onfsd .tag{display:none}@media (max-width:600px){#fsd{bottom:calc(118px + env(safe-area-inset-bottom))}body.onfsd .cr{display:block}#fsd .big{font-size:15px}}' +
      '@media (max-height:520px) and (orientation:landscape){#fsd{width:300px;bottom:8px}#fsd .goal{margin-top:4px}}';
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'fsd';
    ui.innerHTML = '<div class="row"><div class="lamps"><i id="fl_r"></i><i id="fl_y"></i><i id="fl_g"></i></div><div style="flex:1;min-width:0"><div class="big" id="fsd_big">자율주행</div><div class="sm" id="fsd_sm"></div></div></div>' +
      '<div class="goal"><button data-g="main">🛣 대로</button><button data-g="alley">🏘 골목</button><button data-g="mix" class="on">🔀 섞어서</button><button id="fsd_view">🖥 인식 화면</button></div>';
    document.body.appendChild(ui);
    ui.querySelectorAll('button[data-g]').forEach(function (b) { b.addEventListener('click', function () { F.go(b.getAttribute('data-g')); }); });
    document.getElementById('fsd_view').addEventListener('click', function () { F.pref = !F.pref; });
    for (var i = 0; i < 6; i++) { var d = document.createElement('div'); d.className = 'fsdl'; document.body.appendChild(d); labels.push(d); }
  }

  // ---------------------------------------------------------------- 목적지
  function pickAlleyStart() {
    var P = TGN.player(), best = null, bs = 1e9;
    links().forEach(function (L) {
      if (!L.alley || !L.through || L.len < 55) return;
      var a = L.at(10), d = Math.hypot(a.x - P.x, a.z - P.z), sc = Math.abs(d - 60) - Math.min(L.len, 140) * 0.5;
      if (sc < bs) { bs = sc; best = L; }
    });
    return best;
  }
  function pickMainStart() {
    var P = TGN.player(), best = null, bs = 1e9;
    links().forEach(function (L) {
      if (L.alley || L.internal || L.lanes < 3 || L.len < 90) return;
      var a = L.at(10), d = Math.hypot(a.x - P.x, a.z - P.z);
      if (d < bs) { bs = d; best = L; }
    });
    return best;
  }
  F.go = function (goal) {
    F.goal = goal; ui.querySelectorAll('button[data-g]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-g') === goal); });
    var pc = TGN.patrol(), inAlley = TGN.auto() && pc && pc.link.alley;
    var jump = null;
    if (goal === 'alley' && !inAlley) jump = pickAlleyStart();
    if (goal === 'main' && (!TGN.auto() || inAlley)) jump = pickMainStart();
    if (jump) {
      var s = jump.alley ? Math.min(22, jump.len * 0.4) : Math.min(8, jump.len * 0.2), p = at(jump, s, TGN.laneOff(jump, Math.max(0, jump.lanes - 2)));
      TGN.setAuto(false); TGN.setPlayer(p.x, p.z, Math.atan2(p.tx, p.tz)); TGN.setAuto(true);
      var q = TGN.patrol(); q.link = jump; q.s = s; q.lane = Math.max(0, jump.lanes - 2); q.loff = TGN.laneOff(jump, q.lane); q.next = null; q.conn = null; q.route = null; camH = null;
      TGN.cars().slice().forEach(function (c) { if (Math.hypot(c.x - p.x, c.z - p.z) < 18) TGN.removeCar(c); });
      pedT = 0; peds.forEach(function (d) { d.on = false; });
    } else { if (!TGN.auto()) TGN.setAuto(true); var r = TGN.patrol(); if (r) r.route = null; }
  };
  function newRoute(pc) {
    var wantAlley = !copOn() && (F.goal === 'alley' || (F.goal === 'mix' && nextIsAlley)), cand = [];
    links().forEach(function (L) {
      if (L === pc.link || L.internal) return;
      var end = TGN.nodes()[L.t]; if (!end || !end.out.length) return;   // 지도 끝에서 끝나는 길은 목적지로 삼지 않는다
      if (wantAlley ? !(L.alley && L.through && L.len > 35) : !(!L.alley && L.lanes >= 2 && L.len > 60)) return;
      var a = L.at(L.len / 2), d = Math.hypot(a.x - pc.x, a.z - pc.z);
      if (d > 110 && d < (wantAlley ? 340 : 650)) cand.push(L);
    });
    var best = null;
    for (var i = 0; i < (wantAlley ? 28 : 10) && cand.length; i++) {
      var dest = cand.splice(Math.floor(TGN.rnd() * cand.length), 1)[0], r = TGN.planRoute(pc.link, dest);
      if (!r || r.length < 2) continue;
      var len = 0, al = 0; r.forEach(function (x) { len += x.len; if (x.alley) al += x.len; }); if (len > 1500) continue;
      var score = wantAlley ? al / len - len / 6000 : 1;      // 골목 목적지는 골목으로만 가는 길을 고른다
      if (!best || score > best.score) best = { r: r, dest: dest, score: score };
      if (!wantAlley || score > 0.8) break;
    }
    nextIsAlley = !wantAlley;
    if (!best) return false;
    pc.route = best.r; pc.ri = 0; pc.dest = best.dest; if (pc.ph === 'link' && pc.link.len - pc.s > 12) { pc.next = null; pc.conn = null; }
    return true;
  }

  // ---------------------------------------------------------------- 시뮬(보행자 · 목적지)
  function spawnPed(d) {
    var P = TGN.player(), cand = [];
    links().forEach(function (L) { if (!L.alley || !L.through || L.len < 25) return; var a = L.at(L.len / 2), dist = Math.hypot(a.x - P.x, a.z - P.z); if (dist > 22 && dist < 85) cand.push(L); });
    if (!cand.length) return;
    var L = cand[Math.floor(TGN.rnd() * cand.length)];
    d.L = L; d.s = 6 + TGN.rnd() * (L.len - 12); d.dir = TGN.rnd() < 0.5 ? 1 : -1; d.lat = L.half + 0.35; d.cross = 0; d.willCross = TGN.rnd() < 0.55; d.sp = 0.9 + TGN.rnd() * 0.5; d.on = true;
  }
  F.step = function (dt) {
    if (!ready) return;
    var P = TGN.player(), pc = TGN.patrol(), auto = TGN.auto();
    if (auto && pc && !dutyOn() && !showOn() && !(copOn() && TGN.cop.following())) {
      if (pc.ph === 'link' && (!pc.route || pc.ri >= pc.route.length - 2)) newRoute(pc);
      stuckT = pc.v < 0.15 && !pc.next && pc.ph === 'link' ? stuckT + dt : 0;
      if (stuckT > 12) { stuckT = 0; TGN.setAuto(false); TGN.placePlayer(); TGN.setAuto(true); }
    }
    pedT -= dt;
    peds.forEach(function (d) {
      if (!d.on) { if (pedT <= 0 && !dutyOn() && !showOn()) { spawnPed(d); pedT = 0.25; } d.mesh.visible = d.on; if (!d.on) { var k = TGN.obst.indexOf(d.ob); if (k >= 0) TGN.obst.splice(k, 1); } return; }
      var L = d.L, far = 2 * L.half + (L.mate ? 2 * L.half : 0);
      var q = at(L, d.s, d.lat), dist = Math.hypot(q.x - P.x, q.z - P.z);
      // 순찰차가 같은 골목에서 다가오면(16~30m) 건너기 시작한다
      if (d.willCross && !d.cross && auto && pc && pc.link === L && pc.ph === 'link' && d.s - pc.s > 15 && d.s - pc.s < 28) d.cross = 1;
      if (d.cross === 1) { d.lat -= d.sp * dt; if (d.lat < L.half - far - 0.35) { d.cross = 2; d.willCross = false; } }
      else { d.s += d.dir * d.sp * dt; if (d.s < 3 || d.s > L.len - 3) { d.dir *= -1; d.s = clamp(d.s, 3, L.len - 3); } }
      q = at(L, d.s, d.lat); d.ob.x = q.x; d.ob.z = q.z;
      var onRoad = d.cross === 1 && d.lat < L.half;
      var k2 = TGN.obst.indexOf(d.ob); if (onRoad && k2 < 0) TGN.obst.push(d.ob); else if (!onRoad && k2 >= 0) TGN.obst.splice(k2, 1);
      d.phase += dt * d.sp * 5; var w = Math.sin(d.phase) * 0.55; d.mesh.userData.legs[0].rotation.x = w; d.mesh.userData.legs[1].rotation.x = -w; if (d.mesh.userData.rig) TG.Character.animate(d.mesh.userData.rig, { speed: d.sp, moving: true }, dt);
      d.mesh.position.set(q.x, 0.02, q.z); d.mesh.rotation.y = d.cross === 1 ? Math.atan2(q.tz, -q.tx) : Math.atan2(q.tx * d.dir, q.tz * d.dir);
      d.mesh.visible = true;
      if (dist > 130) { d.on = false; d.mesh.visible = false; }
    });
  };

  // ---------------------------------------------------------------- 화면 모양
  function setCar(mesh, mat) { var m = mesh.children[0]; if (!m.userData.orig) m.userData.orig = m.material; var want = mat || m.userData.orig; if (m.material !== want) m.material = want; if (mesh.children[1] && mesh.children[1].userData.glass) mesh.children[1].visible = !mat; }
  F.theme = function (on) {
    if (!ready || on === themed) return;
    var L = TGN.layers, g = TGN.ground, SK = TG.Skin && TG.Skin.on ? TG.Skin : null;
    if (SK) { SK.look(on ? 'fsd' : 'clear'); if (L.skin) L.skin.visible = !on; L.bld.visible = on; SK.L.dome.visible = !on; SK.noTree = on; }
    if (on) {
      saved = { bg: scene.background.getHex(), fog: scene.fog.color.getHex(), near: scene.fog.near, far: scene.fog.far, g: g.material.color.getHex() };
      scene.background.setHex(0x0b1019); scene.fog.color.setHex(0x0b1019); scene.fog.near = 90; scene.fog.far = 430; g.material.color.setHex(0x121824);
      L.asph.material.color.setHex(0x8c99b2); L.walk.material.color.setHex(0x333c4e);
      var b = L.bld.material; b.color.setHex(0x34466b); b.transparent = true; b.opacity = 0.16; b.depthWrite = false; b.needsUpdate = true; L.bld.castShadow = false;
      if (!edges) { edges = new THREE.LineSegments(new THREE.EdgesGeometry(L.bld.geometry, 40), new THREE.LineBasicMaterial({ color: 0x4d6a9e, transparent: true, opacity: 0.5 })); scene.add(edges); }
      edges.visible = true;
    } else {
      scene.background.setHex(saved.bg); scene.fog.color.setHex(saved.fog); scene.fog.near = saved.near; scene.fog.far = saved.far; if (SK) SK.look('clear'); g.material.color.setHex(saved.g);
      L.asph.material.color.setHex(0xffffff); L.walk.material.color.setHex(0xffffff);
      var b2 = L.bld.material; b2.color.setHex(0xffffff); b2.transparent = false; b2.opacity = 1; b2.depthWrite = true; b2.needsUpdate = true; L.bld.castShadow = true;
      if (edges) edges.visible = false;
      TGN.cars().forEach(function (c) { setCar(c.mesh); }); parked.forEach(function (p) { setCar(p.mesh); });
    }
    themed = on;
  };

  // ---------------------------------------------------------------- 갈 길(파란 띠)
  function pathAhead(pc, total) {
    var pts = [], acc = 0, last = { x: pc.x, z: pc.z }, lastY = pc.y || 0;
    function push(x, z, y) { if (y !== undefined) lastY = y; acc += Math.hypot(x - last.x, z - last.z); last = { x: x, z: z }; if (acc > 2.4 && acc <= total) pts.push({ x: x, z: z, y: lastY, d: acc }); return acc <= total; }
    function along(L, s0, lat0, latT, blend) {
      var park = TGN.parkedBy[L.id];
      for (var s = s0 + 1.2; s <= L.len; s += 1.2) {
        var lt = latT;
        if (park) for (var i = 0; i < park.length; i++) { var u = Math.min(sm((s - (park[i] - 17)) / 7), sm((park[i] + 8 - s) / 7)); if (u > 0) lt = latT - 1.05 * u; }
        if (L.drift) lt += L.drift(s);
        var lat = blend ? lat0 + (lt - lat0) * sm((s - s0) / 11) : lt, p = at(L, s, lat);
        if (!push(p.x, p.z, L.yAt(s))) return false;
      }
      return true;
    }
    function conn(C, from) { var i = 0; for (; i < C.pts.length; i++) { if (C.cum[i] <= from) continue; if (!push(C.pts[i].x, C.pts[i].z)) return false; } return true; }
    var ok = true;
    if (pc.ph === 'link') { ok = along(pc.link, pc.s, pc.loff, TGN.laneOff(pc.link, pc.lane), true); if (ok && pc.conn) ok = conn(pc.conn, 0); }
    else if (pc.conn) ok = conn(pc.conn, pc.cs);
    if (ok && pc.next) {
      var n = pc.next, lat = TGN.laneOff(n, pc.nextLane);
      ok = along(n, 0, lat, lat, false);
      var after = pc.route && pc.route[pc.route.indexOf(n) + 1];
      if (ok && after && pc.route.indexOf(n) >= 0) { var a = n.end, b = after.start; if (push((a.x + b.x) / 2, (a.z + b.z) / 2, n.yAt(n.len))) along(after, 0, TGN.laneOff(after, 0), TGN.laneOff(after, 0), false); }
    }
    return pts;
  }
  function drawPath(pc) {
    var total = clamp(22 + pc.v * 5, 26, 80), dec = pc.dec || {}, stopAt = null;
    if (pc.ph === 'link' && dec.stopD !== null && dec.stopD !== undefined && dec.stopD < total) stopAt = dec.stopD + 2.7;
    if (pc.lead && pc.lead.gap < total) total = Math.max(3, pc.lead.gap + 1.6);
    if (pc.block && pc.block.ob.tag === 'ped' && pc.block.gap < total) stopAt = Math.max(2.5, pc.block.gap + 0.8);
    if (stopAt !== null) total = Math.min(total, stopAt);
    var pts = pathAhead(pc, total), pos = ribbon.geometry.attributes.position.array, col = ribbon.geometry.attributes.color.array, n = Math.min(NR, pts.length);
    var W = [-1.05, -0.82, 0.82, 1.05], A = [0.95, 0.42, 0.42, 0.95], flow = (performance.now() / 1000) % 1;
    for (var i = 0; i < n; i++) {
      var p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)], tx = q.x - o.x, tz = q.z - o.z, tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      var fade = 1 - 0.8 * sm((p.d - total * 0.45) / (total * 0.55 || 1)), pulse = 0.86 + 0.14 * Math.sin((p.d / 7 - flow) * Math.PI * 2);
      for (var k = 0; k < 4; k++) {
        var v = (i * 4 + k);
        pos[v * 3] = p.x - tz * W[k]; pos[v * 3 + 1] = p.y + 0.13; pos[v * 3 + 2] = p.z + tx * W[k];
        col[v * 4] = 0.16; col[v * 4 + 1] = 0.55; col[v * 4 + 2] = 1.0; col[v * 4 + 3] = A[k] * fade * pulse;
      }
    }
    ribbon.geometry.setDrawRange(0, Math.max(0, n - 1) * 18);
    ribbon.geometry.attributes.position.needsUpdate = true; ribbon.geometry.attributes.color.needsUpdate = true;
    ribbon.visible = n > 1;
    if (stopAt !== null && n > 1 && stopAt <= total + 0.5) {
      var e = pts[n - 1], f = pts[n - 2];
      stopBar.visible = true; stopBar.position.set(e.x, e.y + 0.17, e.z); stopBar.rotation.y = Math.atan2(e.x - f.x, e.z - f.z);
    } else stopBar.visible = false;
  }

  // ---------------------------------------------------------------- 인식 상자 · 글
  function drawBoxes(pc) {
    var P = TGN.player(), fx = Math.sin(P.h), fz = Math.cos(P.h), list = [];
    function add(x, z, h, w, hh, l, color, label, pri, y) {
      var dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
      if (d > 55 || dx * fx + dz * fz < -9) return;
      list.push({ y: y || 0, x: x, z: z, h: h, w: w, hh: hh, l: l, c: color, label: label, d: d, pri: pri });
    }
    var lead = pc && pc.lead && pc.lead.gap < 40 ? pc.lead.car : null;
    TGN.cars().forEach(function (c) {
      var T = c.T, isLead = c === lead;
      if (themed) setCar(c.mesh, isLead ? leadMat : greyMat);
      add(c.x, c.z, c.h, (T.w || 1.9) + 0.25, (T.h || 1.5) + 0.25, (T.l || 4.6) + 0.25, isLead ? 0xffb347 : 0x6fb1ff, isLead ? '앞차 ' + Math.max(0, Math.round(pc.lead.gap)) + 'm' : null, isLead ? 0 : 3, c.y);
    });
    parked.forEach(function (p) { if (themed) setCar(p.mesh, parkMat); add(p.x, p.z, p.h, 2.1, 1.7, 4.8, 0x8d9ab0, null, 4); });
    peds.forEach(function (d) { if (d.on) add(d.mesh.position.x, d.mesh.position.z, d.mesh.rotation.y, 0.75, 1.9, 0.75, d.cross === 1 ? 0xff6a4d : 0xffd24c, d.cross === 1 ? '보행자 횡단' : '보행자', d.cross === 1 ? 1 : 2); });
    list.sort(function (a, b) { return (a.pri - b.pri) || (a.d - b.d); });
    var cam = TGN.camera(), v = new THREE.Vector3(), li = 0;
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i], o = list[i];
      if (!o) { b.visible = false; continue; }
      b.visible = true; b.position.set(o.x, o.y + o.hh / 2 + 0.02, o.z); b.rotation.y = o.h; b.scale.set(o.w, o.hh, o.l); b.material.color.setHex(o.c); b.material.opacity = o.pri >= 3 ? 0.55 : 1;
      if (o.label && li < labels.length && o.d < 40) {
        v.set(o.x, o.y + o.hh + 0.5, o.z).project(cam);
        if (v.z < 1 && Math.abs(v.x) < 0.95 && v.y < 0.9 && v.y > -0.6) {
          var el = labels[li++]; el.style.display = 'block'; el.textContent = o.label; el.style.borderColor = '#' + ('000000' + o.c.toString(16)).slice(-6);
          el.style.left = ((v.x + 1) / 2 * window.innerWidth) + 'px'; el.style.top = ((1 - v.y) / 2 * window.innerHeight) + 'px';
        }
      }
    }
    for (; li < labels.length; li++) labels[li].style.display = 'none';
  }
  F.decide = function (pc) {
    var d = pc.dec || {}, v = pc.v, turn = Math.abs(pc.cr || 0) > 0.35 ? (pc.cr > 0 ? '우회전' : '좌회전') : '';
    var sig = TGN.blink ? TGN.blink.of(pc) : null, side = sig === 'L' ? '왼쪽' : sig === 'R' ? '오른쪽' : '';
    if (pc.block && pc.block.ob.tag === 'ped' && pc.block.gap < 22) return v < 0.5 ? '보행자 양보 — 정지' : '보행자 발견 — 감속';
    if (pc.ph === 'link' && d.look) return v < 0.5 ? (d.look === 'main' ? '큰길 앞 일시정지 — 오는 차 확인' : '골목 교차로 일시정지 — 좌우 확인') : (d.look === 'main' ? '큰길이 앞에 — 세울 준비' : '골목 교차로 — 서행');
    if (pc.ph === 'link' && d.sig === 'r' && d.sigD < 70) return v < 0.5 ? '적색 신호 — 정지선에서 대기' : '적색 신호 — 정지선에 맞춰 감속';
    if (pc.ph === 'link' && d.sig === 'y' && d.sigD < 50) return '황색 신호 — 정지 준비';
    if (pc.lead && pc.lead.gap < 20 && v < 9) return pc.lead.car.v < 0.5 ? '앞차 정지 — 간격 두고 대기' : '앞차 따라가는 중';
    if (pc.block && pc.block.gap < 18) return '앞에 장애물 — 감속';
    if (d.nudge) return '길가 주차 차량 — 왼쪽으로 비켜 가기';
    if (pc.ph === 'conn' && turn) return turn + ' 중' + (side ? ' — ' + side + ' 방향지시등' : '');
    if (pc.ph === 'link' && pc.holdLane && side) return side + ' 방향지시등 켜고 — 차로 바꾸기 전 확인';
    if (pc.ph === 'link' && turn && pc.link.len - pc.s < 70) return Math.max(5, Math.round((pc.link.len - pc.s) / 5) * 5) + 'm 앞 ' + turn + (side ? ' — ' + side + ' 방향지시등' : '');
    if (pc.ph === 'link' && side) return side + ' 방향지시등 켜고 차로 바꾸는 중';
    if (pc.ph === 'link' && d.sig === 'g' && d.sigD < 45) return '녹색 신호 — 통과';
    return pc.link.alley ? '골목 서행 — 사람·차 살피기' : '차로 유지 주행';
  };
  var lastBig = '', bigHold = 0;
  function drawUi(pc, dt) {
    var big = F.decide(pc); bigHold -= dt;
    if (big !== lastBig && (bigHold <= 0 || /보행자|일시정지|적색/.test(big))) { lastBig = big; bigHold = 0.5; document.getElementById('fsd_big').textContent = big; }
    var left = 0, r = pc.route;
    if (r) { var i = r.indexOf(pc.link); if (i >= 0) { left = pc.link.len - pc.s; for (var k = i + 1; k < r.length; k++) left += r[k].len; } }
    var sub = (pc.link.alley ? '골목' : '대로') + ' · ' + (pc.link.name || '이름 없는 길') + (pc.dest && left ? '  →  ' + (pc.dest.name || '골목') + ' ' + Math.round(left / 10) * 10 + 'm' : '');
    var sEl = document.getElementById('fsd_sm'); if (sEl.textContent !== sub) sEl.textContent = sub;
    var sig = pc.ph === 'link' && pc.dec && pc.dec.sig && pc.dec.sigD < 80 ? pc.dec.sig : null;
    ['r', 'y', 'g'].forEach(function (c) { document.getElementById('fl_' + c).className = sig === c ? c : ''; });
    var lim = document.getElementById('h_limit'); if (lim && lim.parentNode) lim.parentNode.style.visibility = pc.link.alley ? 'hidden' : 'visible';   // 골목 제한속도는 자료에 없다
  }
  F.draw = function (dt) {
    if (!ready) return;
    var auto = TGN.auto(), duty = dutyOn(), pc = TGN.patrol(), demo = showOn();
    var show = auto && !!pc && !duty && !copOn() && !demo;
    F.theme(show && F.pref);
    document.body.classList.toggle('onfsd', show);
    ui.style.display = show ? 'block' : 'none';
    var path = auto && !!pc && !copOn() && (demo ? TGN.show.driving() && pc.v > 0.5 : !duty || (TGN.duty.state() || {}).phase === 'dispatch');
    if (path) drawPath(pc); else { ribbon.visible = false; stopBar.visible = false; }
    if (show) { drawBoxes(pc); drawUi(pc, dt); }
    else {
      if (demo && path) drawBoxes(pc);   // 보여주기에서도 둘레를 알아보는 상자는 보인다
      else { boxes.forEach(function (b) { b.visible = false; }); labels.forEach(function (l) { l.style.display = 'none'; }); }
      var lim = document.getElementById('h_limit'); if (lim && lim.parentNode) lim.parentNode.style.visibility = 'visible';
    }
  };

  // ---------------------------------------------------------------- 카메라 — 뒤 위에서 부드럽게 따라간다
  F.cam = function (dt, camera) {
    if (!ready || !TGN.auto() || dutyOn() || copOn() || TGN.state().view !== 'chase') { camH = null; return false; }
    var P = TGN.player(), pc = TGN.patrol(), tall = camera.aspect < 0.8, alley = pc && pc.link.alley;
    if (camH === null) { camH = P.h; camPos = null; }
    var dh = P.h - camH; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    camH += dh * Math.min(1, dt * 2.6);
    var back = (tall ? 17 : 13.5) + P.v * 0.18 - (alley ? 1.5 : 0), up = (tall ? 14 : 8.6) + P.v * 0.12 + (alley ? 1.2 : 0), ahead = tall ? 3.5 : 6;
    var py = P.y || 0;   // 다리 위에서는 카메라도 그만큼 올라간다
    var fx = Math.sin(camH), fz = Math.cos(camH), t = new THREE.Vector3(P.x - fx * back, py + up, P.z - fz * back), l = new THREE.Vector3(P.x + fx * ahead, py + 0.4, P.z + fz * ahead);
    if (!camPos) { camPos = t.clone(); camLook = l.clone(); }
    var k = Math.min(1, dt * 6); camPos.lerp(t, k); camLook.lerp(l, k);
    camera.up.set(0, 1, 0); camera.position.copy(camPos); camera.lookAt(camLook); return true;
  };
  F.pedMesh = pedMesh;
  F.info = function () { return { parked: parked.length, peds: peds.filter(function (d) { return d.on; }).length, themed: themed, goal: F.goal }; };
})();
