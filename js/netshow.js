// 👀 보여주기(net.html) — 손대지 않아도 처음부터 끝까지: 단속 과정 · 방어운전 · 긴급출동 운전.
//   화면 글은 data/laws.json 의 netdemo(티북 문장 · 법 조문 원문 · g 표시는 게임 설계)에서만 읽는다.
//   차가 움직이는 거리·속도·서는 자리·카메라는 그림을 위한 설계값이다.
(function () {
  'use strict';
  var N = TGN.show = { active: false };
  var LAWS = null, S = null, ui = null, menu = null, bub = null, nid = 200000;
  var ORDER = ['enforce', 'defend', 'emergency'];
  var NAMES = { enforce: '👮 단속 과정', defend: '🛡 방어운전', emergency: '🚨 긴급출동 운전' };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  function posOn(L, s, off) { var a = L.at(s); return { x: a.x - a.tz * off, z: a.z + a.tx * off, tx: a.tx, tz: a.tz, rx: -a.tz, rz: a.tx, h: Math.atan2(a.tx, a.tz) }; }
  function stopLine(L) { return (L.stopS !== null && L.stopS !== undefined ? L.stopS : L.len - 6.2) - 2.7; }
  function road(L) { return !L.internal && !L.alley && !L.elev; }
  function off(L, lane, s) { return TGN.laneOff(L, lane, s); }
  function straight(L) {
    var n = TGN.nodes()[L.t], out = n ? n.out : [];
    for (var i = 0; i < out.length; i++) { var B = out[i], dot = L.end.tx * B.start.tx + L.end.tz * B.start.tz, cr = L.end.tx * B.start.tz - L.end.tz * B.start.tx; if (!B.alley && dot > 0.7 && Math.abs(cr) < 0.35) return B; }
    return null;
  }

  // ---------------------------------------------------------------- 무대 고르기
  function apart(L) { return [40, 80, 120].every(function (q) { return Math.abs(off(L, L.lanes - 1, q) - off(L, L.lanes - 2, q)) >= 2.7 && Math.abs(off(L, L.lanes - 2, q) - off(L, L.lanes - 3, q)) >= 2.7; }); }
  function pickRoad() {   // 길고 곧은 편도 3차로 이상
    var best = null, bs = -1;
    TGN.links().forEach(function (L) {
      if (!road(L) || L.lanes < 3 || L.len < 170 || !apart(L))return;
      if (![56, 62, 68, 74, 80].every(function (q) { return TGN.edgeFree(L, q); })) return;   // 오른쪽 끝에 붙여 세울 자리가 있는 길
      var a = L.at(2), b = L.at(L.len - 2), dot = a.tx * b.tx + a.tz * b.tz;
      if (dot < 0.97) return;
      var sc = Math.min(L.len, 420) - Math.hypot(L.start.x, L.start.z) * 0.1;
      if (sc > bs) { bs = sc; best = L; }
    });
    return best;
  }
  function crossLinks(L) { return TGN.links().filter(function (X) { return road(X) && X.t === L.t && X !== L && Math.abs(X.end.tx * L.end.tx + X.end.tz * L.end.tz) < 0.45 && stopLine(X) > 34; }); }
  function pickSignal(run, needCross) {
    var best = null, bs = -1e9;
    TGN.links().forEach(function (L) {
      var n = TGN.nodes()[L.t];
      if (!n || !n.sig || !L.endInter || !road(L) || L.lanes < 2 || stopLine(L) < run) return;
      var nx = straight(L); if (!nx) return;
      var x = crossLinks(L).length; if (needCross && !x) return;
      var sc = Math.min(L.lanes, 4) * 60 + Math.min(nx.len, 200) + Math.min(x, 2) * 80 - Math.hypot(L.end.x, L.end.z) * 0.2;
      if (sc > bs) { bs = sc; best = L; }
    });
    return best;
  }
  function pickAlley() {
    var best = null, bd = 1e9;
    TGN.links().forEach(function (L) {
      if (!L.alley || !L.through || !L.endInter || L.len < 40 || L.len > 160) return;
      var d = Math.hypot(L.start.x, L.start.z); if (d < bd) { bd = d; best = L; }
    });
    return best;
  }

  // ---------------------------------------------------------------- 등장 차량 · 사람
  function actor(L, s, lane, v, color) {
    var o = off(L, lane, s), p = posOn(L, s, o), mesh = TGN.carMesh('sedan', color || 0x8f959e); TGN.scene().add(mesh);
    var c = { y: L.yAt(s), mesh: mesh, T: mesh.userData.T, link: L, s: s, lane: lane, v: v, x: p.x, z: p.z, h: p.h, conn: null, next: null, nextLane: 0, cs: 0, ph: 'link', cr: 0, loff: o, lcT: 1e6, id: nid++, vcap: v || 0.01 };
    var nx = straight(L); if (nx) { c.route = [L, nx]; c.ri = 0; }
    mesh.position.set(p.x, 0.02 + c.y, p.z); mesh.rotation.y = p.h; TGN.cars().push(c); S.actors.push(c); return c;
  }
  function drop(c) { TGN.removeCar(c); var i = S.actors.indexOf(c); if (i >= 0) S.actors.splice(i, 1); }
  function clearActors() { S.actors.slice().forEach(drop); }
  function clearOn(L, from, to, minLane) {
    TGN.cars().slice().forEach(function (c) { if (S.actors.indexOf(c) < 0 && c.link === L && c.s > from && c.s < to && c.lane >= (minLane || 0)) TGN.removeCar(c); });
  }
  function clearNear(x, z, r) { TGN.cars().slice().forEach(function (c) { if (S.actors.indexOf(c) < 0 && Math.hypot(c.x - x, c.z - z) < r) TGN.removeCar(c); }); }
  function putPatrol(L, s, lane, v) {
    if (!TGN.auto()) TGN.setAuto(true);
    var pc = TGN.makePatrol(L, s, lane), p = posOn(L, s, off(L, lane, s)), n = straight(L);
    pc.v = v || 0; pc.sceneLane = true;
    if (n) { pc.route = [L, n]; var n2 = straight(n); if (n2) pc.route.push(n2); pc.ri = 0; }
    clearNear(p.x, p.z, 14);
    var P = TGN.player(); P.x = p.x; P.z = p.z; P.h = p.h; P.y = L.yAt(s); P.v = pc.v;
    var m = TGN.playerMesh(); m.position.set(p.x, 0.02 + P.y, p.z); m.rotation.set(0, p.h, 0);
    TGN.setView('chase'); S.pc = pc; S.cam = null;
    return pc;
  }
  function walkTo(dt) {   // 경찰관 걷기 — 다 가면 true
    var o = S.officer, w = S.walk; S.walked = true;
    if (!w || !w.length) { TGN.duty.walkAnim(o, false, dt, 1.7); return true; }
    var p = w[0], dx = p.x - o.position.x, dz = p.z - o.position.z, d = Math.hypot(dx, dz), st = Math.min(d, 1.9 * dt);
    if (d < 0.1) { w.shift(); return !w.length; }
    o.position.x += dx / d * st; o.position.z += dz / d * st; o.rotation.y += wrap(Math.atan2(dx, dz) - o.rotation.y) * Math.min(1, dt * 10);
    TGN.duty.walkAnim(o, true, dt, 1.9); return false;
  }
  function face(x, z) { var o = S.officer; o.rotation.y = Math.atan2(x - o.position.x, z - o.position.z); }
  function salute(on) { var u = S.officer.userData; u.armL.rotation.x = on ? -2.45 : 0; u.armL.rotation.z = on ? 0.5 : 0; }   // armL = 경찰관의 오른팔
  function doorSpots() {   // 순찰차 보도 쪽 문 → 보도 위로 앞으로 → 선 차의 보도 쪽 창. 차로에는 한 걸음도 나가지 않는다(소유자 2026-12-26 「안전을 위해 도로 우측으로」)
    var c = S.tgt, L = c.link, pc = S.pc, ps = pc.s, po = pc.loff, side = Math.max(po, c.loff) + 1.75;
    return [posOn(L, ps + 0.2, po + 1.35), posOn(L, ps + 1.2, side), posOn(L, ps + 4.6, side), posOn(L, c.s + 0.4, c.loff + 1.65)];
  }

  // ---------------------------------------------------------------- 카메라 시점
  function shotAt(L, s, o, back, side, up, ahead) {
    return function () { var p = posOn(L, s(), o()); return { pos: [p.x - p.tx * back + p.rx * side, up, p.z - p.tz * back + p.rz * side], look: [p.x + p.tx * (ahead || 0), 0.9, p.z + p.tz * (ahead || 0)], y: L.yAt(s()) }; };
  }
  function shotTarget(back, side, up, ahead) { var c = S.tgt; return shotAt(c.link, function () { return c.s; }, function () { return c.loff; }, back, side, up, ahead); }
  function shotWindow() { var c = S.tgt; return shotAt(c.link, function () { return c.s; }, function () { return c.loff + 1.1; }, 5.2, 4.6, 3.3, 0); }
  function camHook(dt, camera) {
    if (!S) return false;
    var w = window.innerWidth, h = window.innerHeight, cardH = ui.offsetHeight, cardW = ui.offsetWidth;
    // 설명 칸이 가리는 만큼 장면을 비켜 놓는다
    if (h < 520 && w > h) camera.setViewOffset(w, h, -Math.round(cardW * 0.45), 0, w, h);
    else camera.setViewOffset(w, h, 0, Math.round(Math.min(h * 0.24, cardH * 0.5)), w, h);
    var shot = S.shot ? S.shot() : null;
    if (!shot) { S.cam = null; return false; }
    var k = camera.aspect < 0.8 ? 1.35 : 1, pos = new THREE.Vector3(shot.look[0] + (shot.pos[0] - shot.look[0]) * k, (shot.y || 0) + shot.pos[1] * k, shot.look[2] + (shot.pos[2] - shot.look[2]) * k), look = new THREE.Vector3(shot.look[0], (shot.y || 0) + shot.look[1], shot.look[2]);
    if (!S.cam) S.cam = { p: camera.position.clone(), l: look.clone() };
    var t = Math.min(1, dt * 3); S.cam.p.lerp(pos, t); S.cam.l.lerp(look, t);
    camera.up.set(0, 1, 0); camera.position.copy(S.cam.p); camera.lookAt(S.cam.l); return true;
  }

  // ---------------------------------------------------------------- 장면별 움직임
  //  setup: 그 갈래를 시작할 때 · acts[id]: enter() · run(dt) · done() · force() · extra() 화면에 더할 것
  var PROG = {};
  function violation() { var id = LAWS.netdemo.enforce.violation, v = LAWS.violations; for (var i = 0; i < v.length; i++) if (v[i].id === id) return v[i]; return null; }
  function lawTable() {
    var v = violation(), f = v.fine && v.fine.verified ? v.fine['승용'] : null, p = v.points && v.points.verified ? v.points.value : null;
    return '<table><tr><td>위반</td><td><b>' + v.name + '</b></td></tr><tr><td>조문</td><td>' + (v.law && v.law.verified ? v.law.act + ' ' + v.law.article : '확인 중') + '</td></tr>' +
      '<tr><td>범칙금</td><td>' + (f !== null && f !== undefined ? '승용 ' + f.toLocaleString('ko-KR') + '원' : '확인 중') + '</td></tr><tr><td>벌점</td><td>' + (p !== null && p !== undefined ? (p ? p + '점' : '벌점 없음') : '확인 중') + '</td></tr></table>';
  }
  function hug(pc) {   // 서 있는 순찰차를 길 오른쪽 끝에 붙인다
    pc.edge = true; pc.loff = TGN.edgeOff(pc.link, pc.s, pc.T); var p = posOn(pc.link, pc.s, pc.loff), P = TGN.player(); pc.x = P.x = p.x; pc.z = P.z = p.z; pc.mesh.position.set(p.x, 0.02 + pc.link.yAt(pc.s), p.z);
  }
  function parkedBoth() {
    var c = S.tgt, pc = S.pc; c.v = 0; c.stopS = c.s; c.lane = c.link.lanes - 1; c.edge = true; c.loff = TGN.edgeOff(c.link, c.s, c.T);
    var s = c.s - 10.5; pc = putPatrol(c.link, s, c.lane, 0); pc.stopS = s; hug(pc);
    var p = posOn(c.link, c.s, c.loff); c.x = p.x; c.z = p.z; c.h = p.h; c.mesh.position.set(p.x, 0.02 + c.y, p.z); c.mesh.rotation.y = p.h;
  }

  PROG.enforce = {
    setup: function () {
      var L = pickRoad(), lane = L.lanes - 2;
      S.L = L; clearOn(L, 0, 150, L.lanes - 2);
      putPatrol(L, 22, lane, 6); S.pc.vcap = 6;
      S.tgt = actor(L, 38, lane, 5, 0x8f959e);
      TGN.sigForce = function (X) { return X === L ? 'g' : null; };
    },
    acts: {
      cruise: { done: function () { return S.t > 2; } },
      spot: {
        enter: function () { S.freeze = true; S.marker.visible = true; S.shot = shotTarget(8, 3.2, 3.6, 2); },
        extra: function () { return (TG.vpic ? TG.vpic.svg(LAWS.netdemo.enforce.violation, { veh: 'car' }) : '') + lawTable() + (violation().field ? '<p class="n">현장에서 — ' + violation().field + '</p>' : ''); }
      },
      record: { enter: function () { S.freeze = true; S.marker.visible = true; S.shot = shotTarget(7, -2.6, 2.4, 1); }, extra: function () { return '<p class="gauge">📸 번호판 · 위반 장면 촬영 중</p>'; } },
      pull: {
        enter: function () {
          var c = S.tgt, pc = S.pc; S.bar = true; S.shot = null;
          c.lane = c.link.lanes - 1; c.edge = true; c.sig = 'R'; c.vcap = 4.5; c.stopS = Math.min(c.s + 30, c.link.len - 20);
          pc.lane = c.lane; pc.edge = true; pc.vcap = 5; pc.stopS = c.stopS - 19;
        },
        done: function () { var c = S.tgt; if (c.v < 0.2 && c.stopS - c.s < 1.5) { c.sig = 'H'; return true; } return false; },
        talkNow: true,   // 확성기는 달리면서 말한다
        force: function () { parkedBoth(); S.tgt.sig = 'H'; }, max: 30
      },
      park: {
        enter: function () { S.pc.stopS = S.tgt.s - 10.5; S.pc.vcap = 4; S.haz = true; S.shot = shotTarget(21, -7, 6.5, -4); },
        done: function () { return S.pc.v < 0.2 && Math.abs(S.pc.stopS - S.pc.s) < 1.6; },
        force: parkedBoth, max: 20
      },
      approach: {
        enter: function () {
          var w = doorSpots(), o = S.officer;
          o.position.set(w[0].x, 0.14 + S.tgt.y, w[0].z); o.rotation.y = w[0].h; o.visible = true; S.walk = w.slice(1);
          S.shot = shotTarget(17, 8, 5.5, -4); S.marker.visible = false;
        },
        run: function (dt) { if (walkTo(dt)) face(S.tgt.x, S.tgt.z); },
        done: function () { return !S.walk.length; },
        force: function () { var w = S.walk[S.walk.length - 1]; if (w) { S.officer.position.x = w.x; S.officer.position.z = w.z; } S.walk = []; face(S.tgt.x, S.tgt.z); }, max: 20
      },
      salute: { enter: function () { S.shot = shotWindow(); face(S.tgt.x, S.tgt.z); salute(true); } },
      reason: { enter: function () { S.shot = shotWindow(); salute(false); }, extra: lawTable },
      listen: { enter: function () { S.shot = shotWindow(); } },
      license: { enter: function () { S.shot = shotWindow(); S.officer.userData.armL.rotation.x = -1.1; } },
      check: { enter: function () { S.shot = shotWindow(); S.officer.userData.armL.rotation.x = -0.9; S.officer.userData.armR.rotation.x = -0.9; }, extra: function () { return '<p class="gauge">📱 조회 중</p>'; } },
      ticket: { enter: function () { S.shot = shotWindow(); S.officer.userData.armR.rotation.x = 0; S.officer.userData.armL.rotation.x = -1.25; }, extra: lawTable },
      pay: { enter: function () { S.shot = shotWindow(); S.officer.userData.armL.rotation.x = 0; } },
      depart: {
        enter: function () {
          var w = doorSpots(); w.reverse(); S.walk = w.slice(1); S.leave = 0; S.shot = shotTarget(24, -8, 8, 0);
          S.marker.visible = false;
        },
        run: function (dt) {
          var c = S.tgt;
          if (S.t > 3 && !S.leave) { S.leave = 1; c.sig = 'L'; }
          if (S.leave === 1 && S.t > 5) { S.leave = 2; c.stopS = null; c.edge = false; c.lane = c.link.lanes - 2; c.vcap = 5; }
          if (S.leave === 2 && Math.abs(off(c.link, c.lane, c.s) - c.loff) < 0.4) { c.sig = null; S.leave = 3; }
          if (S.officer.visible && walkTo(dt)) { S.officer.visible = false; S.bar = false; S.haz = false; }
        },
        done: function () { return S.leave === 3 && !S.officer.visible; },
        force: function () { S.officer.visible = false; S.walk = []; S.bar = false; S.haz = false; var c = S.tgt; c.sig = null; c.stopS = null; c.edge = false; c.lane = c.link.lanes - 2; c.vcap = 5; S.leave = 3; }, max: 25
      }
    }
  };

  function gauge(text) { var g = document.getElementById('sh_gauge'); if (g && g.textContent !== text) g.textContent = text; }
  var GAUGE = function () { return '<p class="gauge" id="sh_gauge"></p>'; };
  PROG.defend = {
    setup: function () {
      var L = pickRoad(); S.L = L; clearOn(L, 0, L.len, 0);
      putPatrol(L, 18, L.lanes - 2, 6); S.pc.vcap = 6;
      TGN.sigForce = function (X) { return X === L ? 'g' : null; };
    },
    acts: {
      intro: { done: function () { return S.t > 2; } },
      gap: {
        enter: function () { var L = S.L, pc = putPatrol(L, 18, L.lanes - 2, 6); S.lead = actor(L, 40, pc.lane, 6.5, 0x2b4a7a); S.braked = 0; S.shot = shotAt(L, function () { return S.pc.s + 9; }, function () { return S.pc.loff; }, 15, -9, 9, 0); },
        run: function () {
          var pc = S.pc, c = S.lead, gap = c.s - pc.s - c.T.l;
          if (!S.braked && S.t > 6) { S.braked = 1; c.stopS = c.s + 7; c.sig = 'H'; }
          pc.vcap = clamp(c.v + (gap - Math.max(6, pc.v * 2)) * 0.45, 0.01, 9);
          gauge((S.braked ? '앞차 급정지! ' : '') + '앞차까지 ' + Math.max(0, Math.round(gap)) + 'm · 내 속도 ' + Math.round(pc.v * 3.6) + 'km/h');
        },
        done: function () { return S.braked && S.lead.v < 0.2 && S.pc.v < 0.3; },
        force: function () { S.braked = 1; S.lead.v = 0; S.lead.stopS = S.lead.s; S.pc.v = 0; S.pc.vcap = 0.01; }, extra: GAUGE, max: 20
      },
      lane: {
        enter: function () {
          clearActors(); var L = S.L, pc = putPatrol(L, 15, L.lanes - 2, 6.5); pc.vcap = 6.5; pc.fullSignal = true; clearOn(L, 0, L.len, 0);
          S.lead = actor(L, 92, pc.lane, 0, 0x9c2626); S.lead.stopS = 92; S.lead.sig = 'H'; S.moved = 0; S.shot = null;
        },
        run: function () {
          var pc = S.pc;
          clearOn(S.L, 0, S.L.len, 0);
          if (!S.moved && S.lead.s - pc.s < 62) { S.moved = 1; pc.lane = pc.lane - 1; }
          var sig = TGN.blink.of(pc);
          gauge('선 차까지 ' + Math.max(0, Math.round(S.lead.s - pc.s)) + 'm' + (sig === 'L' ? ' · ◀ 왼쪽 지시등' + (pc.holdLane ? ' (아직 안 옮김)' : ' 켜고 옮기는 중') : ''));
        },
        done: function () { return S.pc.s > S.lead.s + 8 || S.pc.link !== S.L; }, extra: GAUGE, max: 30
      },
      ped: {
        enter: function () {
          clearActors(); var L = pickSignal(55, false), s = stopLine(L) - 36, lane = L.lanes - 1;
          S.L2 = L; TGN.sigForce = function (X) { return X === L ? 'g' : null; };
          var p = posOn(L, stopLine(L), 0); clearNear(p.x, p.z, 45); clearOn(L, 0, L.len, 0);
          var pc = putPatrol(L, s, lane, 6); pc.vcap = 6; pc.stopS = stopLine(L);
          S.walker = TGN.fsd.pedMesh(); TGN.scene().add(S.walker);
          S.wlat = off(L, L.lanes - 1, stopLine(L)) + 3.2; S.wend = off(L, 0, stopLine(L)) - 3.2; S.wphase = 0;
          S.walkerOb = { x: 0, z: 0, r: 0.4, tag: 'ped' }; TGN.obst.push(S.walkerOb); movePed(0);
          S.shot = shotAt(L, function () { return stopLine(L) - 4; }, function () { return off(L, L.lanes - 1, stopLine(L)); }, 15, 8, 7.5, 0);
        },
        run: function (dt) {
          clearOn(S.L2, 0, S.L2.len, 0);
          if (S.t > 1.5 && S.wlat > S.wend) movePed(dt);
          if (S.wlat <= S.wend) { S.pc.stopS = null; removeWalker(); gauge('다 건넜습니다 — 출발'); }
          else gauge(S.pc.v < 0.3 ? '정지선에서 일시정지 · 사람이 건너는 중' : '사람 발견 — 줄이는 중');
        },
        done: function () { return !S.walker && S.pc.v > 2; }, force: function () { S.wlat = S.wend; removeWalker(); S.pc.stopS = null; }, extra: GAUGE, max: 30
      },
      alley: {
        enter: function () {
          clearActors(); removeWalker(); TGN.sigForce = null;
          var L = pickAlley(); if (!L) { S.skip = true; return; }
          S.L3 = L; var p = posOn(L, L.len, 0); clearNear(p.x, p.z, 45);
          var pc = putPatrol(L, Math.max(2, L.len - 30), 0, 4); pc.route = null; pc.looked = null; pc.vcap = 0; S.stood = 0;
          S.shot = shotAt(L, function () { return L.len - 7; }, function () { return 0; }, 15, 3, 12, 0);
        },
        run: function (dt) {
          if (!S.L3) return;
          var pc = S.pc, here = pc.link === S.L3 && pc.ph === 'link';
          if (here && pc.dec && pc.dec.look && pc.v < 0.25) S.stood += dt;
          if (here && S.stood > 0.2 && S.stood < 4) pc.lookT = 0;   // 보는 모습이 보이게 조금 더 선다
          gauge(!here || S.stood >= 4 ? '좌우 확인하고 천천히 나갑니다' : S.stood > 0.2 ? '일시정지 — 왼쪽 · 오른쪽 확인' : '골목 교차로 — 줄이는 중');
        },
        done: function () { return !S.L3 || S.pc.looked === S.L3 || S.pc.link !== S.L3; }, extra: GAUGE, max: 30
      }
    }
  };
  function movePed(dt) {
    var L = S.L2, s = stopLine(L) + 4.4; S.wlat -= 1.5 * dt; S.wphase += dt * 7;
    var p = posOn(L, s, S.wlat), g = S.walker, w = Math.sin(S.wphase) * 0.55;
    g.position.set(p.x, 0.02 + L.yAt(s), p.z); g.rotation.y = Math.atan2(-p.rx, -p.rz); g.userData.legs[0].rotation.x = w; g.userData.legs[1].rotation.x = -w;
    S.walkerOb.x = p.x; S.walkerOb.z = p.z;
  }
  function removeWalker() {
    if (!S.walker) return;
    TGN.scene().remove(S.walker); var k = TGN.obst.indexOf(S.walkerOb); if (k >= 0) TGN.obst.splice(k, 1); S.walker = null;
  }

  function signalAt(L) {   // 우리 쪽은 빨간불, 옆에서 오는 쪽은 녹색
    return function (X) { if (X === L) return 'r'; if (X.t !== L.t) return null; return Math.abs(X.end.tx * L.end.tx + X.end.tz * L.end.tz) < 0.7 ? 'g' : 'r'; };
  }
  PROG.emergency = {
    setup: function () {
      var L = pickSignal(150, true) || pickSignal(100, true) || pickSignal(60, false), s = Math.max(6, stopLine(L) - 150);
      S.L = L; TGN.sigForce = signalAt(L); clearOn(L, 0, L.len, 0);
      putPatrol(L, s, 0, 0); S.pc.vcap = 0.01;
      S.yield = [actor(L, s + 26, 0, 0, 0x23262b), actor(L, s + 52, 0, 0, 0xd9dce0)];
    },
    acts: {
      call: { enter: function () { S.bar = true; S.shot = null; } },
      yield: {
        enter: function () { var pc = S.pc; pc.vcap = 0; pc.boost = 1.05; S.yield.forEach(function (c) { c.vcap = 4; }); S.shot = null; },
        run: function () {
          var L = S.L, pc = S.pc;
          clearOn(L, pc.s - 20, L.len, 0);
          S.yield.forEach(function (c, i) {
            if (S.t > 0.6 + i * 1.2 && !c.moved) { c.moved = true; c.lane = L.lanes - 1; c.edge = true; c.sig = 'R'; c.stopS = Math.min(c.s + 20, stopLine(L) - 14 + i * 7); }
          });
          pc.stopS = stopLine(L);
          var ahead = S.yield.filter(function (c) { return c.link === L && c.s > pc.s && Math.abs(c.loff - pc.loff) < 2.4; })[0];
          pc.vcap = ahead && ahead.s - pc.s < 24 ? 3.5 : 0;
          gauge('내 속도 ' + Math.round(pc.v * 3.6) + 'km/h · 앞차 ' + S.yield.filter(function (c) { return c.moved; }).length + '대 비키는 중');
        },
        done: function () { return S.t > 5 && (S.pc.s > stopLine(S.L) - 50 || S.pc.link !== S.L); }, extra: GAUGE, max: 30
      },
      red: {
        enter: function () {
          var L = S.L, pc = S.pc; pc.boost = 0; pc.vcap = 7; pc.stopS = stopLine(L);
          S.cross = [];
          crossLinks(L).slice(0, 2).forEach(function (X, i) {
            clearOn(X, 0, X.len, 0);
            var c = actor(X, stopLine(X) - 30, Math.min(1, X.lanes - 1), 7, i ? 0xc9a24a : 0x2b4a3a); c.vcap = 7; S.cross.push(c);
          });
          var tall = TGN.camera().aspect < 0.8;   // 세로 화면은 옆 길이 들어오게 더 높이서
          S.shot = shotAt(L, function () { return stopLine(L) + (tall ? 12 : 7); }, function () { return off(L, 0, stopLine(L)); }, 30, 3, tall ? 40 : 21, 0);
        },
        run: function () {
          // 사이렌을 들은 옆 차는 교차로를 피해 선다
          if (S.t > 1.8) TGN.cars().forEach(function (c) {
            if (c.link.t === S.L.t && c.link !== S.L && c.ph === 'link' && !c.yielded) { var st = stopLine(c.link); if (st - c.s > -0.5) { c.yielded = true; c.stopS = Math.max(c.s + 1.5, st); } }
          });
          var moving = S.cross.filter(function (c) { return c.v > 0.3; }).length;
          gauge((S.pc.v < 0.3 ? '정지선에서 확인 · ' : '줄이는 중 · ') + (moving ? '옆에서 오는 차가 아직 움직입니다' : '옆 차가 모두 섰습니다'));
        },
        done: function () { return S.t > 5 && S.pc.v < 0.3 && S.cross.every(function (c) { return c.v < 0.3 || c.link !== c.route[0]; }); },
        force: function () { S.cross.forEach(function (c) { c.v = 0; c.stopS = c.s; }); S.pc.v = 0; }, extra: GAUGE, max: 30
      },
      cross: {
        enter: function () { var pc = S.pc; pc.runRed = true; pc.stopS = null; pc.vcap = 4.5; var e = posOn(S.L, S.L.len, 0); clearNear(e.x, e.z, 9); S.shot = null; },
        run: function () { gauge('빨간불 통과 · ' + Math.round(S.pc.v * 3.6) + 'km/h'); },
        done: function () { return S.pc.link !== S.L && S.pc.ph === 'link' && S.pc.s > 6; },
        force: function () { var nx = straight(S.L); putPatrol(nx, 10, Math.min(nx.lanes - 1, 1), 4); }, extra: GAUGE, max: 30
      },
      school: {
        enter: function () { var pc = S.pc; pc.runRed = false; pc.vcap = 5; S.shot = null; TGN.sigForce = function (X) { return X === S.pc.link ? 'g' : null; }; },
        done: function () { return S.t > 3; }
      },
      arrive: {
        enter: function () {
          clearActors();
          var pc = S.pc, L = pc.ph === 'link' ? pc.link : null;
          if (!L || L.alley || L.len - pc.s < 68 || L.lanes < 2) { L = pickRoad(); pc = putPatrol(L, 20, L.lanes - 1, 5); }
          S.L4 = L; TGN.sigForce = function (X) { return X === L ? 'g' : null; };
          var at = pc.s + 56; clearOn(L, pc.s - 10, at + 30, 0);
          S.broken = actor(L, at, L.lanes - 1, 0, 0xd9dce0); S.broken.stopS = at; S.broken.sig = 'H';
          pc.lane = L.lanes - 1; pc.route = null; pc.stopS = at - 38; pc.vcap = 6;
          S.shot = shotAt(L, function () { return at - 22; }, function () { return off(L, L.lanes - 1, at - 22); }, 36, -8, 17, 0);
        },
        run: function () {
          var pc = S.pc;
          if (pc.v < 0.2 && Math.abs(pc.stopS - pc.s) < 1.6) { S.haz = true; S.tilt = Math.min(0.26, S.tilt + 0.02); gauge('현장 38m 뒤에 비스듬히 정차 · 경광등 + 비상등'); }
          else gauge('현장까지 ' + Math.max(0, Math.round(S.broken.s - pc.s)) + 'm');
        },
        done: function () { return S.tilt >= 0.26; },
        force: function () { var pc = S.pc; pc.v = 0; pc.s = pc.stopS; S.haz = true; S.tilt = 0.26; }, extra: GAUGE, max: 30
      }
    }
  };

  // ---------------------------------------------------------------- 화면
  function build() {
    if (ui) return;
    var css = document.createElement('style');
    css.textContent =
      '#show{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(560px,96vw);max-height:46vh;display:none;flex-direction:column;background:rgba(10,16,28,.9);border-radius:14px;z-index:5;font-size:14px;line-height:1.5;box-sizing:border-box;word-break:keep-all;user-select:none}' +
      '#show .hd{display:flex;justify-content:space-between;font-size:12px;opacity:.8;padding:8px 12px 0}#show .pip{display:flex;gap:3px;padding:5px 12px 0}#show .pip i{flex:1;height:3px;background:rgba(255,255,255,.2);border-radius:2px}#show .pip i.d{background:#4cd27a}#show .pip i.c{background:#ffd34c}' +
      '#show .bd{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.3) transparent;overflow:auto;padding:4px 12px 8px;touch-action:pan-y;flex:1;min-height:0}#show h4{margin:3px 0;font-size:17px}#show p{margin:4px 0}' +
      '#show .say{background:rgba(255,255,255,.1);border-radius:10px;padding:6px 10px;font-weight:700}#show .say.drv{background:rgba(255,196,60,.16);margin-left:28px;font-weight:600}#show .say small{opacity:.55;font-weight:400;margin-left:6px}' +
      '#show .tb{border-left:3px solid #5aa2ff;padding:2px 0 2px 9px;margin:7px 0;color:#d6e6ff;font-size:13px}#show .law{border-left:3px solid #c9a24a;padding:2px 0 2px 9px;margin:7px 0;color:#f0e4c4;font-size:12.5px}#show .tb i,#show .law i{display:block;font-style:normal;font-size:11px;opacity:.7}' +
      '#show .w{color:#ffb25c;font-weight:700;font-size:13px}#show .n{color:#9bd0ff;font-size:12.5px}#show .src{opacity:.55;font-size:11px;margin-top:6px}#show .gauge{background:rgba(47,111,224,.28);border-radius:9px;padding:6px 10px;font-weight:700}' +
      '#show table{width:100%;border-collapse:collapse;margin:6px 0;font-size:13px}#show td{padding:2px 4px;border-top:1px solid rgba(255,255,255,.12);vertical-align:top}#show td:first-child{opacity:.65;width:58px}#show .vpic{display:block;width:100%;max-height:22vh;border-radius:10px}' +
      '#show .bar{display:flex;gap:6px;padding:7px 10px;border-top:1px solid rgba(255,255,255,.12)}#show button,#shm button{font-family:inherit;color:#fff;border:0;border-radius:9px;cursor:pointer}#show .bar button{flex:1;background:rgba(255,255,255,.14);padding:8px 4px;font-size:13px}#show .bar button.on{background:#2f6fe0}' +
      '#show .end button{display:block;width:100%;background:rgba(255,255,255,.14);padding:10px;margin-top:7px;font-size:14px;font-weight:700}#show .end button.go{background:#d7262b}' +
      '#shbub{position:fixed;transform:translate(-50%,-100%);background:#fff;color:#111;border-radius:12px;padding:7px 11px;font-size:13px;font-weight:700;max-width:240px;display:none;z-index:4;pointer-events:none;word-break:keep-all;line-height:1.4;box-shadow:0 3px 12px rgba(0,0,0,.35)}#shbub.drv{background:#ffe7ae}#shbub.pa{background:#ffd7d3}' +
      '#shm{position:fixed;inset:0;background:rgba(6,10,18,.66);display:none;align-items:center;justify-content:center;z-index:7;padding:12px;box-sizing:border-box}#shm .card{background:#131a29;border-radius:16px;padding:14px;width:min(360px,100%);max-height:100%;overflow:auto}#shm h4{margin:0 0 4px;font-size:17px;text-align:center}#shm button{display:block;width:100%;background:rgba(255,255,255,.12);padding:12px;margin-top:8px;font-size:16px;font-weight:800;text-align:left}#shm button small{display:block;font-size:12px;font-weight:400;opacity:.7;margin-top:2px}#shm button.all{background:#2f6fe0}' +
      'body.onshow .tag,body.onshow .cr,body.onshow .top,body.onshow .pad,body.onshow #fsd{display:none!important}' +
      '@media (max-height:520px) and (orientation:landscape){#show{left:8px;transform:none;width:min(360px,48vw);top:84px;bottom:8px;max-height:none;font-size:13px}#show .vpic{max-height:30vh}}';
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'show';
    ui.innerHTML = '<div class="hd"><b id="sh_name"></b><span id="sh_num"></span></div><div class="pip" id="sh_pip"></div><div class="bd" id="sh_body"></div>' +
      '<div class="bar"><button type="button" id="sh_prev">⏮ 앞 갈래</button><button type="button" id="sh_pause">⏸ 멈춤</button><button type="button" id="sh_fast">빠르게</button><button type="button" id="sh_next">다음 ⏭</button><button type="button" id="sh_close">닫기</button></div>';
    document.body.appendChild(ui);
    bub = document.createElement('div'); bub.id = 'shbub'; document.body.appendChild(bub);
    menu = document.createElement('div'); menu.id = 'shm';
    menu.innerHTML = '<div class="card"><h4>👀 보여주기 — 손대지 않아도 끝까지</h4>' +
      '<button type="button" data-p="enforce">👮 단속 과정<small>위반 발견 → 세우기 → 고지 → 통고서 → 보내기</small></button>' +
      '<button type="button" data-p="defend">🛡 방어운전<small>앞차 간격 · 방향지시등 · 횡단보도 · 골목</small></button>' +
      '<button type="button" data-p="emergency">🚨 긴급출동 운전<small>길 비키기 · 빨간불 통과 · 도착해서 세우기</small></button>' +
      '<button type="button" data-p="all" class="all">▶ 세 가지 이어서 보기</button><button type="button" data-p="">닫기</button></div>';
    document.body.appendChild(menu);
    menu.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { menu.style.display = 'none'; var p = b.getAttribute('data-p'); if (p) N.start(p); }); });
    document.getElementById('sh_prev').addEventListener('click', function () { if (!S) return; var i = ORDER.indexOf(S.key); startProg(S.i > 0 || i === 0 ? S.key : ORDER[i - 1]); });
    document.getElementById('sh_prev').textContent = '↻ 처음';
    document.getElementById('sh_pause').addEventListener('click', function () { if (!S) return; S.paused = !S.paused; this.textContent = S.paused ? '▶ 이어서' : '⏸ 멈춤'; this.classList.toggle('on', S.paused); });
    document.getElementById('sh_fast').addEventListener('click', function () { var f = TGN.timeK !== 2; TGN.timeK = f ? 2 : 1; this.classList.toggle('on', f); });
    document.getElementById('sh_next').addEventListener('click', function () { N.next(); });
    document.getElementById('sh_close').addEventListener('click', function () { N.stop(); });
  }
  function esc(t) { return t.replace(/\{위반\}/g, violation().short).replace(/\{조문\}/g, violation().law.article); }
  function render() {
    var st = S.st, d = LAWS.netdemo[S.key], n = d.steps.length, body = document.getElementById('sh_body');
    document.getElementById('sh_name').textContent = NAMES[S.key];
    document.getElementById('sh_num').textContent = (S.i + 1) + ' / ' + n;
    document.getElementById('sh_pip').innerHTML = d.steps.map(function (_, i) { return '<i class="' + (i < S.i ? 'd' : i === S.i ? 'c' : '') + '"></i>'; }).join('');
    var h = '<h4>' + st.h + '</h4>' + (st.scene ? '<p>' + st.scene + '</p>' : '');
    (st.say || []).slice(0, S.sayI + 1).forEach(function (x) { h += '<p class="say ' + x.who + '">' + ({ cop: '👮 ', drv: '🚗 ', pa: '📢 ' })[x.who] + esc(x.t) + (x.g ? '<small>예시</small>' : '') + '</p>'; });
    h += S.act.extra ? S.act.extra() : '';
    if (st.tbook) h += '<div class="tb"><i>티북</i>' + st.tbook.map(function (t) { return '<div>' + t + '</div>'; }).join('') + '</div>';
    if (st.warn) h += '<p class="w">⚠ ' + st.warn + '</p>';
    (st.law || []).forEach(function (l) { h += '<div class="law"><i>📜 ' + l.ref + '</i>' + l.text + '</div>'; });
    if (st.note) h += '<p class="n">' + st.note + '</p>';
    if (S.key === 'emergency' && st.id === 'cross') h += '<p class="n">' + LAWS.emergency.precedent + '</p>';
    if (S.i === 0 && d.draft) h += '<p class="src">' + d.draft + '</p>';
    h += '<p class="src">파란 줄 = 티북 문장 · 노란 줄 = 법 조문 · 「예시」 말과 장면 속 거리·자리는 게임이 만든 것</p>';
    var keep = body.scrollTop; body.innerHTML = h; body.scrollTop = S.fresh ? 0 : keep; S.fresh = false;
  }
  function speak() {   // 말풍선
    var st = S.st, x = st.say && S.sayI >= 0 && !(S.sayI === st.say.length - 1 && S.sayT > dur(st.say[S.sayI])) ? st.say[S.sayI] : null;
    if (!x) { bub.style.display = 'none'; return; }
    var v;
    if (x.who === 'cop' && S.officer.visible) v = new THREE.Vector3(S.officer.position.x, S.officer.position.y + 2.15, S.officer.position.z);
    else if (x.who === 'drv' && S.tgt) v = new THREE.Vector3(S.tgt.x, S.tgt.y + 2.0, S.tgt.z);
    else { var P = TGN.player(); v = new THREE.Vector3(P.x, (P.y || 0) + 2.3, P.z); }
    v.project(TGN.camera());
    if (v.z > 1) { bub.style.display = 'none'; return; }
    var t = esc(x.t); if (bub.textContent !== t) bub.textContent = t;
    bub.className = x.who; bub.style.display = 'block';
    bub.style.left = clamp((v.x + 1) / 2 * window.innerWidth, 125, window.innerWidth - 125) + 'px';
    bub.style.top = clamp((1 - v.y) / 2 * window.innerHeight, 120, window.innerHeight - 40) + 'px';
  }
  function dur(x) { return 2.2 + x.t.length * 0.09; }
  function readTime(st) {
    var n = (st.scene || '').length + (st.tbook || []).join('').length + (st.warn || '').length + (st.note || '').length + (st.law || []).map(function (l) { return l.text; }).join('').length * 0.6;
    return clamp(3 + n * 0.065, 6, 17);
  }

  // ---------------------------------------------------------------- 진행
  function reset() {   // 갈래를 바꿀 때 무대를 비운다
    if (!S) return;
    clearActors(); removeWalker(); TGN.sigForce = null;
    S.officer.visible = false; salute(false); S.officer.userData.armR.rotation.x = 0; S.walk = [];
    S.marker.visible = false; S.bar = false; S.haz = false; S.tilt = 0; S.tgt = null; S.shot = null; S.cam = null; S.L3 = null;
    var pc = TGN.patrol(); if (pc) { pc.stopS = null; pc.vcap = 0; pc.boost = 0; pc.runRed = false; pc.fullSignal = false; pc.sceneLane = false; pc.route = null; pc.edge = false; }
    bub.style.display = 'none';
  }
  function startProg(key) {
    reset(); S.key = key; S.prog = PROG[key]; S.ended = false;
    S.prog.setup(); begin(0);
  }
  function begin(i) {
    var d = LAWS.netdemo[S.key];
    S.i = i; S.st = d.steps[i]; S.act = S.prog.acts[S.st.id] || {}; S.t = 0; S.sayI = -1; S.sayT = 0; S.doneAt = null; S.freeze = false; S.skip = false; S.fresh = true;
    if (S.act.enter) S.act.enter();
    render();
  }
  function advance() {
    if (S.i + 1 < LAWS.netdemo[S.key].steps.length) { begin(S.i + 1); return; }
    var k = ORDER.indexOf(S.key);
    if (S.all && k + 1 < ORDER.length) { startProg(ORDER[k + 1]); return; }
    finish();
  }
  function finish() {
    S.ended = true; bub.style.display = 'none';
    document.getElementById('sh_num').textContent = '끝';
    var body = document.getElementById('sh_body');
    body.innerHTML = '<h4>' + NAMES[S.key] + ' — 끝까지 봤습니다</h4><div class="end"><button type="button" class="go" data-e="cop">👮 직접 해 보기 — 단속 근무</button><button type="button" data-e="again">↻ 다시 보기</button><button type="button" data-e="menu">다른 것 보기</button></div>';
    body.scrollTop = 0;
    body.querySelectorAll('button[data-e]').forEach(function (b) {
      b.addEventListener('click', function () { var e = b.getAttribute('data-e'); if (e === 'cop') { N.stop(); TGN.cop.start(); } else if (e === 'again') startProg(S.key); else { N.stop(); N.menu(); } });
    });
  }
  N.next = function () {
    if (!S || S.ended) return;
    if (S.act.done && !S.act.done() && S.act.force) S.act.force();
    advance();
  };
  N.frozen = function () { return !!S && (S.paused || S.freeze); };
  N.driving = function () { return !!S && !S.ended && !S.officer.visible && !S.freeze; };   // 갈 길(파란 띠)·인식 상자를 그릴 때
  N.update = function (dt) {
    if (!S) return;
    if (S.paused) return;
    S.clock += dt;
    var a = Math.floor(S.clock * 5) % 2 === 0;
    S.lb.red.visible = S.bar && a; S.lb.blue.visible = S.bar && !a;
    S.lb.hz.forEach(function (m) { m.visible = S.haz && Math.floor(S.clock * 3) % 2 === 0; });
    S.actors.forEach(function (c) { c.still = 0; });
    var pc = TGN.patrol(); if (pc) pc.still = 0;
    if (S.tgt && S.marker.visible) S.marker.position.set(S.tgt.x, S.tgt.y + 3.1 + Math.sin(S.clock * 5) * 0.18, S.tgt.z);
    if (S.tilt && pc) TGN.playerMesh().rotation.y = TGN.player().h - S.tilt;
    if (S.officer && S.officer.visible && !S.walked) TGN.duty.walkAnim(S.officer, false, dt, 1.7);   // 서서 인사·서류를 든 자세도 매 프레임 리그에 옮긴다
    S.walked = false;
    if (S.ended) return;
    S.t += dt;
    if (S.skip) { advance(); return; }
    if (S.act.run) S.act.run(dt);
    var done = S.act.done ? S.act.done() : true;
    if (!done && S.t > (S.act.max || 40)) { if (S.act.force) S.act.force(); done = true; S.doneAt = S.t; }
    if (done && S.doneAt === null) S.doneAt = S.t;
    var say = S.st.say || [];
    if ((S.doneAt !== null || S.act.talkNow) && say.length) {
      S.sayT += dt;
      if (S.sayI < 0 || (S.sayI < say.length - 1 && S.sayT > dur(say[S.sayI]))) { S.sayI++; S.sayT = 0; render(); var els = document.querySelectorAll('#sh_body .say'); if (els.length) els[els.length - 1].scrollIntoView({ block: 'nearest' }); }
    }
    var said = !say.length || (S.sayI === say.length - 1 && S.sayT > dur(say[S.sayI]));
    speak();
    if (S.doneAt !== null && said && S.t >= readTime(S.st) && S.t - S.doneAt >= 1.5) advance();
  };

  // ---------------------------------------------------------------- 켜고 끄기
  N.start = function (key) {
    if (!LAWS || !LAWS.netdemo) return;
    if (S) N.stop();
    if (TGN.cop && TGN.cop.active) TGN.cop.stop();
    if (TGN.duty && TGN.duty.active) TGN.duty.stop();
    build();
    var cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0xffd21a, fog: false }));
    cone.rotation.x = Math.PI; cone.visible = false; TGN.scene().add(cone);
    var officer = TGN.duty.officerMesh(); officer.visible = false; TGN.scene().add(officer);
    var pm = TGN.playerMesh();
    S = { all: key === 'all', actors: [], officer: officer, marker: cone, lb: TGN.duty.lightbar(pm, pm.userData.T), clock: 0, paused: false, bar: false, haz: false, tilt: 0, walk: [] };
    S.lb.red.visible = S.lb.blue.visible = false; S.lb.hz.forEach(function (m) { m.visible = false; });
    N.active = true; TGN.dutyLock = true; TGN.camHook = camHook; TGN.timeK = 1;
    document.body.classList.add('onshow'); ui.style.display = 'flex';
    document.getElementById('sh_pause').textContent = '⏸ 멈춤'; document.getElementById('sh_pause').classList.remove('on'); document.getElementById('sh_fast').classList.remove('on');
    if (!TGN.auto()) TGN.setAuto(true);
    startProg(S.all ? ORDER[0] : key);
  };
  N.stop = function () {
    if (!S) return;
    reset();
    var pm = TGN.playerMesh(); [S.lb.red, S.lb.blue].concat(S.lb.hz).forEach(function (m) { pm.remove(m); });
    TGN.scene().remove(S.officer); TGN.scene().remove(S.marker);
    TGN.dutyLock = false; TGN.camHook = null; TGN.timeK = 1; TGN.camera().clearViewOffset();
    S = null; N.active = false;
    ui.style.display = 'none'; bub.style.display = 'none'; document.body.classList.remove('onshow');
  };
  N.menu = function () {
    if (!LAWS) return;
    if (TGN.area !== 'seocho') { location.href = 'net.html?area=seocho&demo=menu'; return; }   // 시범 무대는 서초역 지도
    build(); menu.style.display = 'flex';
  };
  N.state = function () { return S ? { key: S.key, i: S.i, id: S.st.id, t: +S.t.toFixed(1), ended: S.ended, done: S.doneAt !== null } : null; };
  N.load = function () {
    var b = document.getElementById('bS');
    if (b) b.addEventListener('click', N.menu);
    ['bC', 'bD'].forEach(function (id) { var o = document.getElementById(id); if (o) o.addEventListener('click', function () { if (N.active) N.stop(); }, true); });
    return fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (j) {
      LAWS = j;
      var q = /[?&]demo=(\w+)/.exec(location.search); if (!q) return;
      if (TGN.area !== 'seocho') { location.href = 'net.html?area=seocho&demo=' + q[1]; return; }
      if (PROG[q[1]] || q[1] === 'all') N.start(q[1]); else N.menu();
    });
  };
})();
