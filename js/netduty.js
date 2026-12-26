// 근무 시연(net.html) — 「운전이 아니라 근무를 배운다」: 순찰차는 자율주행으로 출동하고, 사람은 현장 조치를 본다.
//   고장 차량 출동 → 순찰차 방패(비스듬히 정차) → 라바콘 후방 3중(삐뚤빼뚤 · 2개 차로 · 최초 충격용) → 불꽃신호기 → 견인고리·견인줄로 끌어내기(시속 25km 이내)
//   화면 글 = data/laws.json 의 show.rear · show.tow (T-Book 원문 그대로). 처음 출동 한 줄만 이 화면의 안내문이다.
//   거리·배치는 laws 의 글(50·100·150m · 15도 · 200m 가시거리 · 25km)을 따르고, 콘 개수·폭·밧줄 길이·몸짓은 그림을 위한 설계값이다.
(function () {
  'use strict';
  var D = TGN.duty = { active: false }, H, LAWS = null, S = null, ui = null;
  var COLORS = { cone: 0xff6a00, band: 0xf4f4ee, vest: 0xc6ee1a, navy: 0x1d2a4f, skin: 0xe6bf9c };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function posOn(L, s, off) { var a = L.at(s); return { x: a.x - a.tz * off, z: a.z + a.tx * off, tx: a.tx, tz: a.tz, rx: -a.tz, rz: a.tx }; }

  // ---------------------------------------------------------------- 메시
  function mat(c, o) { var m = new THREE.MeshLambertMaterial({ color: c }); if (o && o.emissive) { m.emissive = new THREE.Color(o.emissive); } return m; }
  function boxMesh(w, h, d, c, o) { var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, o)); m.castShadow = true; return m; }
  function coneMesh(tall) {
    var g = new THREE.Group(), k = tall ? 1.0 : 1.0;
    var base = boxMesh(0.4, 0.04, 0.4, 0x24262a); base.position.y = 0.02; g.add(base);
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.16, 0.7, 12), mat(COLORS.cone, { emissive: 0x6a2c00 })); body.position.y = 0.39; body.castShadow = true; g.add(body);
    var band = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.108, 0.12, 12), mat(COLORS.band, { emissive: 0x555555 })); band.position.y = 0.45; g.add(band);
    g.scale.setScalar(k); return g;
  }
  var glowTex = null;
  function glow() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,150,40,0.85)'); gr.addColorStop(1, 'rgba(255,90,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (glowTex = new THREE.CanvasTexture(c));
  }
  function flareMesh() {
    var g = new THREE.Group(), st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 8), mat(0xc4231b, { emissive: 0x551008 })); st.position.y = 0.17; g.add(st);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 0.42; sp.scale.set(2.6, 2.6, 1); g.add(sp); g.userData.glow = sp;
    return g;
  }
  // 본 게임 교통경찰 모델(관절 리그 · 정모 · 조끼 · 얼굴) — 팔은 예전 방식(userData.armL/armR 의 rotation)으로도 조종된다
  function ArmProxy() { return { rotation: { x: 0, y: 0, z: 0 } }; }
  function officerRig() {
    var rig = TG.Character.build('officer'), g = new THREE.Group(); g.add(rig.group);
    g.userData.rig = rig; g.userData.armL = ArmProxy(); g.userData.armR = ArmProxy(); g.userData.legL = ArmProxy(); g.userData.legR = ArmProxy(); g.userData.phase = 0;
    return g;
  }
  function officerMesh() {
    if (TG.Character && TG.Character.build) return officerRig();
    var g = new THREE.Group();
    function limb(x, y, w, h, d, c) { var p = new THREE.Group(); p.position.set(x, y, 0); var m = boxMesh(w, h, d, c); m.position.y = -h / 2; p.add(m); g.add(p); return p; }
    g.userData.legL = limb(-0.11, 0.9, 0.17, 0.9, 0.2, 0x1a2238); g.userData.legR = limb(0.11, 0.9, 0.17, 0.9, 0.2, 0x1a2238);
    var torso = boxMesh(0.5, 0.62, 0.28, COLORS.navy); torso.position.y = 1.22; g.add(torso);
    var vest = boxMesh(0.53, 0.5, 0.31, COLORS.vest, { emissive: 0x4a5a00 }); vest.position.y = 1.2; g.add(vest);
    var bandV = boxMesh(0.54, 0.06, 0.32, 0xf2f2ee); bandV.position.y = 1.12; g.add(bandV);
    g.userData.armL = limb(-0.33, 1.47, 0.12, 0.6, 0.13, COLORS.navy); g.userData.armR = limb(0.33, 1.47, 0.12, 0.6, 0.13, COLORS.navy);
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(COLORS.skin)); head.position.y = 1.64; g.add(head);
    var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.07, 14), mat(COLORS.navy)); cap.position.y = 1.76; g.add(cap);
    var vis = boxMesh(0.2, 0.02, 0.1, 0x14171f); vis.position.set(0, 1.72, 0.14); g.add(vis);
    g.userData.phase = 0; return g;
  }
  function walkAnim(g, moving, dt, sp) {
    var u = g.userData;
    if (u.rig) {   // 관절 리그: 걷기는 리그가, 손을 든다·서류를 든다 같은 장면 자세는 armL(경찰관의 오른팔)·armR(왼팔) 값으로 덮어쓴다
      var R = u.rig, J = R.joints;
      TG.Character.animate(R, { speed: moving ? sp : 0, moving: moving }, dt);
      var aR = u.armL.rotation, aL = u.armR.rotation;
      if (aR.x !== 0 || aR.z !== 0) { J.shR.rotation.x = aR.x; J.shR.rotation.z = -aR.z * 0.5; J.elR.rotation.x = aR.x < -2 ? -1.5 : -0.55; }
      if (aL.x !== 0 || aL.z !== 0) { J.shL.rotation.x = aL.x; J.shL.rotation.z = aL.z * 0.5; J.elL.rotation.x = -0.55; }
      if (R.glb) TG.Humans.sync(R);
      return;
    }
    if (moving) u.phase += dt * sp * 3.2; var a = moving ? Math.sin(u.phase) * 0.7 : 0;
    u.legL.rotation.x = a; u.legR.rotation.x = -a; u.armL.rotation.x = -a * 0.8; u.armR.rotation.x = a * 0.8;
  }
  function lightbar(parent, T) {
    var pk = parent.userData.patrol;
    if (pk && TG.PatrolCar) {   // (v0.10.194) 새 순찰차: 지붕 경광등 유리 위에 켜진 빛을 덧씌운다 · 깜빡이는 전조등·후미등 끝
      var bs = TG.PatrolCar.barLamps(pk), lit = {}; ['R', 'B'].forEach(function (k) { var m = bs[k]; m.material.color.setHex(TG.PatrolCar.BAR[k === 'R' ? 'red' : 'blue'].on).convertSRGBToLinear(); m.scale.set(1.03, 1.12, 1.06); parent.add(m); lit[k] = m; });
      var hz2 = []; [1, -1].forEach(function (sg) { [true, false].forEach(function (f) { var b = TG.PatrolCar.blinker(pk, sg, f); parent.add(b); hz2.push(b); }); });
      return { red: lit.R, blue: lit.B, hz: hz2 };
    }
    function dome(c) { var m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: c })); m.scale.set(1, 0.42, 0.62); return m; }
    var r = dome(0xff2a1a), b = dome(0x2a6bff), y = 1.46;
    r.position.set(-0.3, y, -0.1); b.position.set(0.3, y, -0.1);
    parent.add(r); parent.add(b);
    var hz = [], hm = function () { return new THREE.MeshBasicMaterial({ color: 0xffa31a }); };
    [[-0.8, -T.l / 2 - 0.02], [0.8, -T.l / 2 - 0.02], [-0.8, T.l / 2 + 0.02], [0.8, T.l / 2 + 0.02]].forEach(function (p) { var m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), hm()); m.scale.set(1.2, 0.8, 0.35); m.position.set(p[0], 0.8, p[1]); parent.add(m); hz.push(m); });
    return { red: r, blue: b, hz: hz };
  }

  D.officerMesh = officerMesh; D.walkAnim = walkAnim; D.lightbar = lightbar;   // 보여주기(netshow.js)도 같은 경찰관·경광등을 쓴다

  // ---------------------------------------------------------------- 화면 안내(card)
  function build() {
    if (ui) return;
    var css = document.createElement('style');
    css.textContent = '#duty{position:fixed;left:50%;bottom:calc(98px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(620px,94vw);background:rgba(10,16,28,.84);border-radius:14px;padding:10px 14px 8px;font-size:13px;line-height:1.45;display:none;z-index:4}' +
      '#duty h4{margin:0 0 3px;font-size:15px}#duty p{margin:2px 0}#duty .n{color:#9bd0ff;font-size:12px}#duty .w{color:#ffb25c;font-size:12px;font-weight:700}#duty .src{opacity:.6;font-size:11px;margin-top:3px}' +
      '#duty .bar{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}#duty button{background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:8px;padding:5px 10px;font-size:12px}#duty button.on{background:rgba(32,140,70,.9)}' +
      '#duty .pip{display:flex;gap:3px;margin:0 0 5px}#duty .pip i{flex:1;height:3px;background:rgba(255,255,255,.2);border-radius:2px}#duty .pip i.d{background:#4cd27a}#duty .pip i.c{background:#ffd34c}' +
      'body.onduty .tag,body.onduty .cr{display:none}@media (max-width:600px){#duty{bottom:calc(122px + env(safe-area-inset-bottom));font-size:12px;padding:8px 10px 6px}#duty .bar button{padding:4px 7px}}#dgauge{position:fixed;left:50%;top:64px;transform:translateX(-50%);background:rgba(10,16,28,.8);border-radius:10px;padding:5px 12px;font-size:12px;display:none;z-index:4}';
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'duty';
    ui.innerHTML = '<div class="pip" id="dpip"></div><div id="dbody"></div><div class="bar"><button id="dpause">⏸ 멈춤</button><button data-k="1" class="on">×1</button><button data-k="2">×2</button><button data-k="4">×4</button><button data-k="8">×8</button><button id="dview">🎥 시점</button><button id="dredo">↻ 처음부터</button><button id="dclose">닫기</button></div>';
    document.body.appendChild(ui);
    var gg = document.createElement('div'); gg.id = 'dgauge'; document.body.appendChild(gg);
    ui.querySelectorAll('button[data-k]').forEach(function (b) { b.addEventListener('click', function () { setK(+b.getAttribute('data-k')); }); });
    document.getElementById('dpause').addEventListener('click', function () { S.paused = !S.paused; this.textContent = S.paused ? '▶ 이어서' : '⏸ 멈춤'; });
    document.getElementById('dview').addEventListener('click', function () { S.camMode = (S.camMode + 1) % 3; });
    document.getElementById('dredo').addEventListener('click', function () { D.stop(); D.start(); });
    document.getElementById('dclose').addEventListener('click', function () { D.stop(); });
  }
  function setK(k) { TGN.timeK = k; ui.querySelectorAll('button[data-k]').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-k') === k); }); }
  var CAP = null, PIPS = ['dispatch', 'shield', 'out', 'cones', 'flare', 'tow', 'end'];
  function caption(id, src) {
    if (!ui || CAP === id) return; CAP = id;
    var rear = LAWS && LAWS.show && LAWS.show.rear.steps, tow = LAWS && LAWS.show && LAWS.show.tow.steps, st = null, from = '';
    function find(arr, k) { for (var i = 0; arr && i < arr.length; i++) if (arr[i].id === k) return arr[i]; return null; }
    var h = '';
    if (id === 'dispatch') h = '<h4>🚓 출동 — 자율주행</h4><p>신고를 받고 현장으로 갑니다. 순찰차는 신호·앞차·정지선에 맞춰 스스로 달립니다 — 운전이 아니라 <b>근무</b>를 보는 연습입니다.</p>' + (LAWS && LAWS.incidentScene && LAWS.incidentScene.order ? '<p class="n">현장 기준 — 사고 차는 ' + LAWS.incidentScene.order.rule + ' 이 현장의 차는 스스로 움직이지 못해 라바콘으로 막고 견인줄로 끌어냅니다.</p>' : '') + '<div class="src">이 화면의 안내 · 핸들을 잡으면 자율주행이 풀립니다</div>';
    else {
      var key = id.split(':')[1], pool = id.indexOf('rear:') === 0 ? rear : tow; st = find(pool, key); from = id.indexOf('rear:') === 0 ? '후방 안전조치' : '견인고리·견인줄';
      if (!st) return;
      h = '<h4>' + st.title + '</h4>' + (st.text || []).map(function (t) { return '<p>' + t + '</p>'; }).join('') + (st.warn ? '<p class="w">⚠ ' + st.warn + '</p>' : '') + (st.note ? '<p class="n">' + st.note + '</p>' : '') + (st.field ? '<p class="n">현장 기준 — ' + st.field + '</p>' : '') + '<div class="src">T-Book 「' + from + '」 원문 · 장면의 거리·모양은 그림(설계값)</div>';
    }
    document.getElementById('dbody').innerHTML = h;
    var pi = id === 'dispatch' ? 0 : id.indexOf('rear:shield') === 0 ? 1 : id.indexOf('rear:out') === 0 ? 2 : (id.indexOf('rear:cones') === 0 || id.indexOf('rear:two') === 0 || id.indexOf('rear:zigzag') === 0 || id.indexOf('rear:impact') === 0) ? 3 : id.indexOf('rear:flare') === 0 ? 4 : id.indexOf('tow:end') === 0 ? 6 : id.indexOf('tow:') === 0 ? 5 : S.pi;
    S.pi = pi; var pip = document.getElementById('dpip'); pip.innerHTML = PIPS.map(function (_, i) { return '<i class="' + (i < pi ? 'd' : i === pi ? 'c' : '') + '"></i>'; }).join('');
  }

  // ---------------------------------------------------------------- 장면 만들기
  function pickScene() {
    var L = null, LINKS = H.LINKS;
    LINKS.forEach(function (l) { if (!l.internal && !l.elev && l.lanes >= 3 && l.len >= 330 && (!L || l.len > L.len)) L = l; });
    return L;
  }
  function findStart(scene) {
    var best = null, LINKS = H.LINKS, cand = [];
    LINKS.forEach(function (l) { if (l.internal || l.alley || l.elev || l === scene || l.len < 30) return; var d = Math.hypot(l.start.x - scene.start.x, l.start.z - scene.start.z); if (d > 200 && d < 1300) cand.push(l); });
    cand.sort(function (a, b) { return (a.id < b.id) ? -1 : 1; });
    for (var i = 0; i < cand.length; i++) {
      var l = cand[i], r = TGN.planRoute(l, scene); if (!r) continue;
      var tot = 0; r.forEach(function (x) { if (x !== scene) tot += x.len; });
      var turns = 0; for (var k = 0; k + 1 < r.length; k++) { var cr = r[k].end.tx * r[k + 1].start.tz - r[k].end.tz * r[k + 1].start.tx; if (Math.abs(cr) > 0.35) turns++; }
      if (tot < 300 || tot > 1400) continue;
      var score = Math.abs(tot - 700) - turns * 60 * (turns <= 3 ? 1 : 0); if (!best || score < best.score) best = { L: l, r: r, tot: tot, score: score, turns: turns };
    }
    return best;
  }
  function addObst(x, z, r, tag) { var o = { x: x, z: z, r: r, tag: tag }; TGN.obst.push(o); return o; }

  D.start = function (opt) {
    if (S) return;
    H = TGN._h; build();
    if (TGN.fsd && TGN.fsd.theme) TGN.fsd.theme(false);
    var scn = pickScene(); if (!scn) return;
    var st = findStart(scn); if (!st) return;
    TGN.player().y = 0;
    var scene = TGN.scene(), n = scn.lanes, lane = n - 1, T = {};
    S = { scene: scene, L: scn, n: n, lane: lane, sb: Math.min(scn.len - 140, 300), phase: 'dispatch', t: 0, pi: 0, paused: false, camMode: 0, objs: [], cones: [], flares: [], station: 0, queue: [], timeK0: TGN.timeK || 1, saved: null, route: st.r };
    S.half = scn.half; S.W = H.LANE_W;
    // 낮은 조도(해질녘) — 불꽃신호기·경광등이 보이게
    var amb = scene.children.filter(function (o) { return o.isHemisphereLight; })[0], sun = TGN.sun();
    S.saved = { bg: scene.background.getHex(), fog: scene.fog.color.getHex(), hemi: amb ? amb.intensity : 1, sun: sun.intensity };
    if (TG.Skin && TG.Skin.on) TG.Skin.look('dusk'); else { scene.background.setHex(0x3a4766); scene.fog.color.setHex(0x3a4766); if (amb) amb.intensity = 0.62; sun.intensity = 0.32; }
    // 사고(고장) 차량 — 맨 오른쪽 차로
    var bp = posOn(scn, S.sb, TGN.laneOff(scn, lane));
    S.broken = { mesh: TGN.carMesh('sedan', 0xd9dce0), s: S.sb, off: TGN.laneOff(scn, lane), T: null }; S.broken.T = S.broken.mesh.userData.T;
    S.broken.mesh.position.set(bp.x, 0.02, bp.z); S.broken.mesh.rotation.y = Math.atan2(bp.tx, bp.tz); scene.add(S.broken.mesh);
    S.bHaz = []; [[-0.8, -2.37], [0.8, -2.37], [-0.8, 2.37], [0.8, 2.37]].forEach(function (p) { var m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xffa31a })); m.position.set(p[0], 0.8, p[1]); S.broken.mesh.add(m); S.bHaz.push(m); });
    [-1.6, 0, 1.6].forEach(function (d) { addObst(bp.x + bp.tx * d, bp.z + bp.tz * d, 1.05, 'broken'); });
    // 그 자리 가까운 AI 차는 치운다
    TGN.cars().slice().forEach(function (c) { if (Math.hypot(c.x - bp.x, c.z - bp.z) < 160 || Math.hypot(c.x - st.L.start.x, c.z - st.L.start.z) < 25) TGN.removeCar(c); });
    // 순찰차(자율주행) 출발
    var pm = TGN.playerMesh(); S.lb = lightbar(pm, pm.userData.T); S.pm = pm; S.hazOn = false;
    TGN.placePlayer(); TGN.setAuto(false); var P = TGN.player();
    var a = posOn(st.L, 3, TGN.laneOff(st.L, 0)); P.x = a.x; P.z = a.z; P.h = Math.atan2(a.tx, a.tz); P.v = 0; pm.position.set(P.x, 0.02, P.z); pm.rotation.y = P.h;
    TGN.setAuto(true, true); var pc = TGN.patrol(); pc.link = st.L; pc.s = 3; pc.lane = 0; pc.loff = TGN.laneOff(st.L, 0); pc.route = st.r; pc.ri = 0; pc.v = 0; pc.x = a.x; pc.z = a.z; pc.h = P.h; pc.next = null; pc.conn = null;
    S.pc = pc; S.officer = officerMesh(); S.officer.visible = false; scene.add(S.officer); S.ofx = 0; S.ofz = 0; S.ofh = 0;
    document.body.classList.add('onduty'); D.active = true; TGN.dutyLock = true; TGN.camHook = camHook; ui.style.display = 'block'; document.getElementById('dgauge').style.display = 'none';
    TGN.timeK = 1; setK(1); caption('dispatch'); S.camSet = false; TGN.duty.phase = 'dispatch';
  };
  D.stop = function () {
    if (!S) return;
    var scene = S.scene;
    S.cones.forEach(function (c) { scene.remove(c.mesh); }); S.flares.forEach(function (c) { scene.remove(c.mesh); });
    if (S.broken) scene.remove(S.broken.mesh); if (S.officer) scene.remove(S.officer); if (S.rope) S.rope.segs.forEach(function (m) { scene.remove(m); }); if (S.zone) scene.remove(S.zone);
    if (S.hooks) S.hooks.forEach(function (m) { scene.remove(m); });
    TGN.obst.length = 0; TGN.scripted = false; TGN.dutyLock = false; TGN.camHook = null; TGN.timeK = 1;
    if (S.pm) { [S.lb.red, S.lb.blue].concat(S.lb.hz).forEach(function (m) { S.pm.remove(m); }); S.pm.visible = true; }
    var amb = scene.children.filter(function (o) { return o.isHemisphereLight; })[0]; if (TG.Skin && TG.Skin.on) TG.Skin.look('clear'); else { scene.background.setHex(S.saved.bg); scene.fog.color.setHex(S.saved.fog); if (amb) amb.intensity = S.saved.hemi; TGN.sun().intensity = S.saved.sun; }
    document.body.classList.remove('onduty'); ui.style.display = 'none'; document.getElementById('dgauge').style.display = 'none'; CAP = null; D.active = false; S = null;
    var pcx = TGN.patrol(); if (pcx) { pcx.route = null; pcx.stopS = null; pcx.vcap = 0; pcx.sceneLane = false; }
  };

  // ---------------------------------------------------------------- 카메라
  var camP = new THREE.Vector3(), camT = new THREE.Vector3(), camInit = false;
  function camHook(dt, camera) {
    if (!S || S.camMode === 2) return false;      // 2 = 따라가기(기본 시점)
    var L = S.L, mid, pos, look, P = TGN.player();
    if (S.phase === 'dispatch') return false;
    var ph = S.phase, t = posOn(L, S.sb, 0);
    var of = S.officer.visible ? S.officer.position : null;
    if (ph === 'shield' || ph === 'out') { mid = posOn(L, S.sb - 22, S.half - 2); pos = [mid.x - mid.tx * 24 - mid.rx * 13, 11, mid.z - mid.tz * 24 - mid.rz * 13]; look = [mid.x + mid.tx * 6, 0.5, mid.z + mid.tz * 6]; }
    else if (ph === 'cones' || ph === 'flare') {
      var ox = of ? of.x : P.x, oz = of ? of.z : P.z, c = posOn(L, S.sb - 50, 0);
      if (S.camMode === 1) { pos = [ox - t.tx * 7 + t.rx * 6, 3.0, oz - t.tz * 7 + t.rz * 6]; look = [ox + t.tx * 22, 0.8, oz + t.tz * 22]; }
      else { pos = [ox - t.tx * 24 - t.rx * 11, 9.5, oz - t.tz * 24 - t.rz * 11]; look = [ox + t.tx * 12, 0.5, oz + t.tz * 12]; }
    } else if (ph === 'maneuver' || ph === 'hook' || ph === 'rope' || ph === 'stand' || ph === 'pull' || ph === 'done') {
      var mm = posOn(L, S.broken.s + 5, S.broken.off);
      if (S.camMode === 1) { pos = [mm.x - mm.tx * 3 + mm.rx * 9, 2.4, mm.z - mm.tz * 3 + mm.rz * 9]; look = [mm.x + mm.tx * 2, 0.8, mm.z + mm.tz * 2]; }
      else { pos = [mm.x - mm.tx * 12 - mm.rx * 10, 6.5, mm.z - mm.tz * 12 - mm.rz * 10]; look = [mm.x + mm.tx * 2, 0.6, mm.z + mm.tz * 2]; }
    } else return false;
    camera.up.set(0, 1, 0);
    var k = camInit ? Math.min(1, dt * 2.2) : 1; camInit = true;
    camP.lerp(new THREE.Vector3(pos[0], pos[1], pos[2]), k); camT.lerp(new THREE.Vector3(look[0], look[1], look[2]), k);
    camera.position.copy(camP); camera.lookAt(camT); return true;
  }

  // ---------------------------------------------------------------- 진행
  function officerGoTo(x, z, sp, dt) {   // 한 걸음 — 도착하면 true
    var o = S.officer, dx = x - S.ofx, dz = z - S.ofz, d = Math.hypot(dx, dz);
    if (d < 0.08) { walkAnim(o, false, dt, sp); return true; }
    var st = Math.min(d, sp * dt); S.ofx += dx / d * st; S.ofz += dz / d * st; var th = Math.atan2(dx, dz); S.ofh += wrap(th - S.ofh) * Math.min(1, dt * 10);
    o.position.set(S.ofx, 0.14, S.ofz); o.rotation.y = S.ofh; walkAnim(o, true, dt, sp); return d - st < 0.05;
  }
  function putOfficer(x, z, h) { S.ofx = x; S.ofz = z; S.ofh = h; S.officer.position.set(x, 0.14, z); S.officer.rotation.y = h; S.officer.visible = true; }
  function edgeOf(s) { return posOn(S.L, s, S.half + 0.95); }          // 보도 위(차 흐름 바깥)
  function dropObj(obj, x, z, lst, r) {
    obj.mesh.position.set(x, 1.6, z); S.scene.add(obj.mesh); obj.tx = x; obj.tz = z; obj.age = 0; lst.push(obj); if (r) addObst(x, z, r, 'cone');
  }
  function placeCone(x, z) { var c = { mesh: coneMesh() }; c.mesh.rotation.y = Math.random() * 6; dropObj(c, x, z, S.cones, 0.42); }
  function placeFlare(x, z) { var f = { mesh: flareMesh() }; dropObj(f, x, z, S.flares, 0.3); }
  function stationPlan() {
    // 후방 50 · 100 · 150m — 가까울수록 더 많이 가린다(점진 차단) · 일부러 어긋나게
    var n = S.n, W = S.W, half = S.half, e0 = half - 0.7, qs = [], rng = TGN.rnd;
    function band(lat0, lat1, cnt, back, jb) { for (var i = 0; i < cnt; i++) { var u = cnt === 1 ? 0.5 : i / (cnt - 1), lat = lerp(lat0, lat1, u) + (rng() - 0.5) * 0.7; qs.push({ s: S.sb - back + (rng() - 0.5) * jb * 2 + (i % 2 ? 0.9 : -0.9), lat: lat }); } }
    // (v0.10.200) 개수 = 순찰차 2대의 보유량 × 이 길의 제한속도(js/cone-rule.js) — 시속 50km 면 15개. 50m 5 : 100m 4 : 150m 3 비율로 나누고 하나는 최초 충격용
    var T = TG.ConeRule.count(2, (S.L && S.L.limit) || 50, 2) - 1, c1 = Math.round(T * 5 / 12), c2 = Math.round(T * 4 / 12), c3 = T - c1 - c2;
    var l1 = (n - 2 - n / 2) * W + 0.9;      // 닫는 두 차로의 안쪽 경계 근처
    var out = [];
    out.push({ back: 50, kind: 'cone', items: [], step: 'two' });
    out[0].items = (function () { qs = []; band(l1, e0, c1, 50, 1.0); return qs; })();
    out.push({ back: 100, kind: 'cone', items: (function () { qs = []; band(lerp(l1, e0, 0.35), e0, c2, 100, 1.3); return qs; })(), step: 'zigzag' });
    out.push({ back: 150, kind: 'cone', items: (function () { qs = []; band(lerp(l1, e0, 0.65), e0, c3, 150, 1.5); return qs; })(), step: 'cones' });
    out.push({ back: 162, kind: 'cone', items: [{ s: S.sb - 162, lat: lerp(l1, e0, 0.55) }], step: 'impact' });   // 최초 충격용
    out.push({ back: 190, kind: 'flare', items: [0, 1, 2, 3].map(function (i) { return { s: S.sb - 176 - i * 6, lat: lerp(e0, l1 + 0.4, i / 3) }; }), step: 'flare' });
    return out;
  }

  function setHazards(on, t) { var f = on && (Math.floor(t * 2.5) % 2 === 0), c = f ? 0xffa31a : 0x4a3410; S.lb.hz.forEach(function (m) { m.material.color.setHex(c); }); S.bHaz.forEach(function (m) { m.material.color.setHex(c); }); }
  function setBar(on, t) { var a = Math.floor(t * 5) % 2 === 0; S.lb.red.visible = on && a; S.lb.blue.visible = on && !a; }

  function ropeBuild() {
    var segs = [], N = 14;
    for (var i = 0; i < N; i++) { var m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), new THREE.MeshBasicMaterial({ color: 0xffb21a })); S.scene.add(m); segs.push(m); }
    S.rope = { segs: segs, N: N, len: 5.6 };
    var z = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })); z.rotation.x = -Math.PI / 2; z.visible = false; S.scene.add(z); S.zone = z;
  }
  function ropeUpdate(A, B, tight) {   // A 순찰차 뒤 고리 · B 고장차 앞 고리 (월드 {x,y,z})
    var d = Math.hypot(B.x - A.x, B.z - A.z), slack = Math.max(0, S.rope.len - d), sag = Math.sqrt(Math.max(0, 3 * d * slack / 8)), pts = [];
    for (var i = 0; i <= S.rope.N; i++) { var u = i / S.rope.N; pts.push(new THREE.Vector3(lerp(A.x, B.x, u), lerp(A.y, B.y, u) - sag * 4 * u * (1 - u), lerp(A.z, B.z, u))); }
    for (var k = 0; k < S.rope.N; k++) {
      var p0 = pts[k], p1 = pts[k + 1], m = S.rope.segs[k], dir = new THREE.Vector3().subVectors(p1, p0), l = dir.length() || 0.01;
      m.position.copy(p0).add(p1).multiplyScalar(0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    // 서지 않는 자리 — 줄 양옆 3m · 양끝 연장선 8m
    var cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2, ang = Math.atan2(B.x - A.x, B.z - A.z), len = d + 16;
    S.zone.position.set(cx, 0.07, cz); S.zone.rotation.set(-Math.PI / 2, 0, 0); S.zone.rotation.z = -ang; S.zone.scale.set(6, len, 1);
  }
  function hookMesh() { var g = new THREE.Group(), r = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 14), mat(0xb8bec8)); g.add(r); var sh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 8), mat(0xb8bec8)); sh.rotation.x = Math.PI / 2; sh.position.z = -0.12; g.add(sh); return g; }

  // 순찰차의 위치 · 방향 쓰기(스크립트 구간)
  function setPatrol(x, z, h, v) { var P = TGN.player(), pm = S.pm; P.x = x; P.z = z; P.h = h; P.v = v; P.steer = 0; pm.position.set(x, 0.02, z); pm.rotation.y = h; var pc = S.pc; pc.x = x; pc.z = z; pc.h = h; pc.v = v; }
  function curveAt(fn, u) {   // fn(u) → {s, off} · 방향은 움직임에서 구한다
    var a = fn(u), b = fn(Math.min(1, u + 0.02)), c = fn(Math.max(0, u - 0.02)), p = posOn(S.L, a.s, a.off), q = posOn(S.L, b.s, b.off), r = posOn(S.L, c.s, c.off);
    return { x: p.x, z: p.z, h: Math.atan2(q.x - r.x, q.z - r.z) };
  }

  D.update = function (dtRaw) {
    if (!S) return; var dt = S.paused ? 0 : dtRaw; if (!dt) return;
    S.t += dt; var P = TGN.player(), L = S.L, ph = S.phase, T = S.pc.T, bT = S.broken.T;
    setBar(S.barOn !== false, S.t); setHazards(S.hazOn, S.t);
    // 놓인 물건 떨어지는 움직임 · 불꽃 깜빡임
    S.cones.concat(S.flares).forEach(function (o) { if (o.age < 0.4) { o.age += dt; o.mesh.position.y = Math.max(0.02, lerp(1.6, 0.02, sm(o.age / 0.4))); } });
    S.flares.forEach(function (f) { var s = 2.4 * (1 + 0.22 * Math.sin(S.t * 9 + f.tx)); f.mesh.userData.glow.scale.set(s, s, 1); });
    if (ph === 'dispatch') {
      S.barOn = true;
      var pc = S.pc; pc.vcap = 0;
      if (pc.link === L) { pc.lane = S.lane; pc.stopS = S.sb - 42; }
      if (pc.link === L && pc.stopS - pc.s < 0.35 && pc.v < 0.15) { S.phase = 'shield'; S.t = 0; TGN.scripted = true; S.hazOn = true; caption('rear:shield'); S.yaw0 = P.h; S.pos0 = { x: P.x, z: P.z }; S.pOff0 = pc.loff; }
      else if (S.t > 420) { var a = posOn(L, S.sb - 60, S.half * 0); pc.link = L; pc.s = S.sb - 60; pc.next = null; pc.conn = null; pc.ph = 'link'; }
      return;
    }
    if (ph === 'shield') {   // 비스듬히 약 15도 — 앞바퀴를 갓길 쪽으로 틀어 방패로
      var u = sm(S.t / 2.6), base = Math.atan2(posOn(L, S.sb - 42, 0).tx, posOn(L, S.sb - 42, 0).tz);
      var h = lerp(S.yaw0, base - 15 * Math.PI / 180, u), x = lerp(S.pos0.x, S.pos0.x, u), z = S.pos0.z;
      var q = posOn(L, S.sb - 42, S.pOff0 + 0.9 * u); setPatrol(q.x, q.z, h, 0);
      if (S.t > 2.6 && !S.obstP) { S.obstP = true;[-1.6, 0, 1.6].forEach(function (d) { addObst(q.x + Math.sin(h) * d, q.z + Math.cos(h) * d, 1.05, 'patrol'); }); }
      if (S.t > 6.5) { S.phase = 'out'; S.t = 0; caption('rear:out'); S.pm.userData.door = true; var rr = posOn(L, S.sb - 42, S.pOff0 + 0.9); putOfficer(P.x + rr.rx * 1.2 - Math.sin(P.h) * 0.2, P.z + rr.rz * 1.2 - Math.cos(P.h) * 0.2, P.h - Math.PI / 2); }
      return;
    }
    if (ph === 'out') {
      var e = edgeOf(S.sb - 44), ok = officerGoTo(e.x, e.z, 1.6, dt);
      if (ok && S.t > 3) { S.phase = 'cones'; S.t = 0; S.queue = stationPlan(); S.qi = 0; S.ii = 0; S.wait = 0; caption('rear:cones'); }
      return;
    }
    if (ph === 'cones' || ph === 'flare') {
      var cur = S.queue[S.qi];
      if (!cur) { S.phase = 'return'; S.t = 0; return; }
      if (cur.kind === 'flare' && ph !== 'flare') { S.phase = 'flare'; caption('rear:flare'); }
      var tgtE = edgeOf(cur.items[0].s + 3.0 * (cur.kind === 'cone' ? 1 : 0.5)), ok2 = officerGoTo(tgtE.x, tgtE.z, 4.2, dt);   // 시연이라 걸음은 빠르게(×배속 별도)
      if (ok2) {
        S.wait += dt;
        if (S.wait > 0.3 && S.ii < cur.items.length) {
          S.wait = 0; var it = cur.items[S.ii++], p = posOn(L, it.s, it.lat); if (cur.kind === 'flare') placeFlare(p.x, p.z); else placeCone(p.x, p.z);
          if (S.ii === 1) caption('rear:' + cur.step);
        }
        if (S.ii >= cur.items.length && S.wait > 0.7) { S.qi++; S.ii = 0; S.wait = 0; }
      }
      return;
    }
    if (ph === 'return') {   // 순찰차로 돌아와 탄다
      var r0 = edgeOf(S.sb - 41), ok3 = officerGoTo(r0.x, r0.z, 4.2, dt);
      if (ok3) { S.officer.visible = false; S.phase = 'maneuver'; S.t = 0; caption('tow:why'); S.barOn = true; S.m = { s0: S.sb - 42, off0: S.pOff0 + 0.9, h0: P.h }; S.camMode = S.camMode; TGN.obst.forEach(function (o) { if (o.tag === 'patrol') o.dead = true; }); for (var i = TGN.obst.length - 1; i >= 0; i--) if (TGN.obst[i].tag === 'patrol') TGN.obst.splice(i, 1); }
      return;
    }
    if (ph === 'maneuver') {   // 순찰차가 고장차를 지나 앞으로 간 뒤, 뒤로 붙는다
      var offL = TGN.laneOff(L, S.lane - 1), offB = S.broken.off, s1 = S.sb + 24, s2 = S.sb + (bT.l / 2 + 4.5 + T.l / 2);
      var m = S.m;
      if (!m.stage) m.stage = 1, m.u = 0;
      var spd = m.stage === 1 ? 6.2 : 2.4, total = m.stage === 1 ? (s1 - m.s0) : (s1 - s2);
      m.u = clamp(m.u + spd * dt / total, 0, 1);
      var fn = m.stage === 1 ? function (u) { var e = sm(u); return { s: lerp(m.s0, s1, e), off: lerp(m.off0, offL, sm((u - 0.15) / 0.55)) }; } : function (u) { var e = sm(u); return { s: lerp(s1, s2, e), off: lerp(offL, offB, sm(u)) }; };
      var c = curveAt(fn, m.u), h2 = m.stage === 1 ? c.h : c.h + Math.PI;
      var hh = m.stage === 1 ? (m.u < 0.2 ? lerp(m.h0, c.h, sm(m.u / 0.2)) : c.h) : wrap(c.h + Math.PI);
      if (m.stage === 2) hh = wrap(c.h);           // 뒤로 가도 차는 앞을 본다 = 진행 반대 방향의 반대
      var vv = m.stage === 1 ? spd : -spd;
      var ang = m.stage === 2 ? Math.atan2(-(posOn(L, fn(Math.min(1, m.u + 0.02)).s, fn(Math.min(1, m.u + 0.02)).off).x - posOn(L, fn(Math.max(0, m.u - 0.02)).s, fn(Math.max(0, m.u - 0.02)).off).x), -(posOn(L, fn(Math.min(1, m.u + 0.02)).s, fn(Math.min(1, m.u + 0.02)).off).z - posOn(L, fn(Math.max(0, m.u - 0.02)).s, fn(Math.max(0, m.u - 0.02)).off).z)) : hh;
      setPatrol(c.x, c.z, m.stage === 2 ? ang : hh, vv);
      if (m.u >= 1) { if (m.stage === 1) { m.stage = 2; m.u = 0; } else { S.phase = 'hook'; S.t = 0; S.hazOn = true; var rr2 = posOn(L, s2 - T.l / 2 - 1.2, S.broken.off - 0); putOfficer(P.x + rr2.rx * 0.0 + Math.cos(P.h) * 1.6, P.z - Math.sin(P.h) * 1.6, P.h + Math.PI / 2); caption('tow:gear'); S.sP = s2; ropeBuild(); S.hooks = [hookMesh(), hookMesh()]; S.hooks.forEach(function (g) { g.visible = false; S.scene.add(g); }); } }
      return;
    }
    if (ph === 'hook') {   // 트렁크에서 고리를 꺼내 ① 고장차 앞 ② 순찰차 뒤 범퍼에 돌려 끼운다
      var pe = posOn(L, S.sP, S.broken.off), bf = posOn(L, S.sb + bT.l / 2, S.broken.off), pr = posOn(L, S.sP - T.l / 2, S.broken.off);
      var side = S.half + 0.0;
      if (S.t < 3.5) { var ge = posOn(L, S.sP - T.l / 2 - 0.8, S.broken.off + 2.2); officerGoTo(ge.x, ge.z, 1.6, dt); }
      else if (S.t < 8) {
        if (S.t > 3.6 && S.cp !== 'hook') { S.cp = 'hook'; caption('tow:hook'); }
        var g1 = posOn(L, S.sb + bT.l / 2 + 0.2, S.broken.off + 1.4); officerGoTo(g1.x, g1.z, 1.8, dt);
        var k = clamp((S.t - 5) / 2, 0, 1); S.hooks[1].visible = k > 0; S.hooks[1].position.set(bf.x, 0.55, bf.z); S.hooks[1].rotation.set(0, Math.atan2(bf.tx, bf.tz) + k * 12, 0);
        var k2 = clamp((S.t - 6.2) / 1.6, 0, 1); S.hooks[0].visible = k2 > 0; S.hooks[0].position.set(pr.x, 0.55, pr.z); S.hooks[0].rotation.set(0, Math.atan2(pr.tx, pr.tz) + Math.PI + k2 * 12, 0);
      } else { S.phase = 'rope'; S.t = 0; caption('tow:rope'); }
      return;
    }
    if (ph === 'rope') {
      var pr2 = posOn(L, S.sP - T.l / 2, S.broken.off), bf2 = posOn(L, S.sb + bT.l / 2, S.broken.off), tt = clamp(S.t / 2.2, 0, 1);
      var g2 = posOn(L, (S.sP + S.sb) / 2, S.broken.off + 2.0); officerGoTo(g2.x, g2.z, 1.6, dt);
      ropeUpdate({ x: pr2.x, y: 0.55, z: pr2.z }, { x: bf2.x, y: 0.55, z: bf2.z }, false);
      S.rope.segs.forEach(function (m) { m.visible = tt > 0.1; });
      if (S.t > 5) { S.phase = 'stand'; S.t = 0; caption('tow:stand'); S.zone.visible = true; }
      return;
    }
    if (ph === 'stand') {   // 줄 옆·연장선에는 서지 않는다 — 사람은 보도 쪽 안전한 자리로
      var safe = posOn(L, S.sP + 7, S.half + 1.0); officerGoTo(safe.x, safe.z, 2.2, dt);
      var pr3 = posOn(L, S.sP - T.l / 2, S.broken.off), bf3 = posOn(L, S.sb + bT.l / 2, S.broken.off);
      ropeUpdate({ x: pr3.x, y: 0.55, z: pr3.z }, { x: bf3.x, y: 0.55, z: bf3.z }, false);
      if (S.t > 7) { S.phase = 'pull'; S.t = 0; caption('tow:pull'); S.pull = { sp: S.sP, v: 0 }; S.officer.visible = false; var g3 = document.getElementById('dgauge'); g3.style.display = 'block'; }
      return;
    }
    if (ph === 'pull') {
      var pl = S.pull, goal = S.sP + 46, rem = goal - pl.sp, vt = Math.min(3.6, Math.sqrt(2 * 0.9 * Math.max(0, rem))) * (rem < 0.2 ? 0 : 1);
      pl.v += clamp(vt - pl.v, -1.2 * dt, 0.7 * dt); pl.sp += pl.v * dt;
      var offT = lerp(S.broken.off, S.half - 1.25, sm((pl.sp - S.sP) / 40)), q2 = posOn(L, pl.sp, offT), hp = Math.atan2(q2.tx, q2.tz);
      setPatrol(q2.x, q2.z, hp, pl.v);
      // 줄이 팽팽해진 뒤에야 고장차가 끌려온다
      var hookGap = (pl.sp - T.l / 2) - (S.broken.s + bT.l / 2);
      if (hookGap > S.rope.len) S.broken.s = pl.sp - T.l / 2 - S.rope.len - bT.l / 2;
      var bo = lerp(S.broken.off, S.half - 1.25, sm((S.broken.s - S.sb) / 40)), bq = posOn(L, S.broken.s, bo);
      S.broken.mesh.position.set(bq.x, 0.02, bq.z); S.broken.mesh.rotation.y = Math.atan2(bq.tx, bq.tz);
      var pr4 = { x: q2.x - q2.tx * T.l / 2, z: q2.z - q2.tz * T.l / 2 }, bf4 = { x: bq.x + bq.tx * bT.l / 2, z: bq.z + bq.tz * bT.l / 2 };
      ropeUpdate({ x: pr4.x, y: 0.55, z: pr4.z }, { x: bf4.x, y: 0.55, z: bf4.z }, true); S.hooks[0].position.set(pr4.x, 0.55, pr4.z); S.hooks[1].position.set(bf4.x, 0.55, bf4.z);
      var kmh = Math.round(pl.v * 3.6); document.getElementById('dgauge').innerHTML = '견인 속도 <b>' + kmh + '</b> km/h · 한도 ' + ((LAWS && LAWS.tow && LAWS.tow.speedKmh) || 25) + ' km/h 이내';
      if (rem < 0.25 && pl.v < 0.05) { S.phase = 'done'; S.t = 0; caption('tow:end'); S.zone.visible = false; S.rope.segs.forEach(function (m) { m.visible = false; }); S.hooks.forEach(function (g) { g.visible = false; }); document.getElementById('dgauge').style.display = 'none'; }
      return;
    }
    if (ph === 'done') { if (S.t > 14 && !S.over) { S.over = true; } return; }
  };
  // 외부 호출(net.js step)
  var oldStep = null;
  D.paused = function () { return !!(S && S.paused); };

  D.load = function () { return fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (d) { LAWS = d; }).catch(function () { LAWS = null; }); };
  D.state = function () { return S ? { phase: S.phase, t: S.t, cones: S.cones.length, flares: S.flares.length, brokenS: S.broken && S.broken.s, patrolV: TGN.player().v, obst: TGN.obst.length, route: S.route.length } : null; };
})();
