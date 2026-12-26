/* ⚡ 오늘의 출동 — 사실적인 현장(v0.10.200). 소유자 2026-12-26 「게임 홍보 시뮬레이션 모두 진행중이지」 — 위에서 본 도로 그림을 실제 같은 도로·차·사람으로 바꾼다.
   판단·점수·글·단추는 js/today.js 그대로이고, 여기서는 그 상태(S)를 받아 그리기만 한다. 3D 를 못 여는 기기에서는 전처럼 2D 로 한다.
   보는 자리: 사고 차 위에서 **차가 오는 쪽**을 본다 → 1차로가 화면 오른쪽, 갓길·가드레일이 왼쪽이다(실제 우측통행).
   거리는 모양을 위해 줄였다(SX) — 50·100·150m 는 T-Book 값이고 그림 속 간격은 비례하지 않는다. 도로·건물은 그림이다. */
TG.Today3D = function (cv, sc, q, W, H) {
  var T3 = THREE, HP = Math.PI / 2, self = this, L = TG.RealLook.open(cv, { q: q, keep: /[?&]keep=1/.test(location.search) }), S3 = L.scene, cam = L.camera, K = 2.4, REAR = 515, SX = 0.55, LW = 3.5, Z0 = (4 - sc.N) * LW, RAIL = 17.2;
  var RC, PP, A = TG.RealMood, stage, patrol, wreck, me, drv, flare, lights, fall, bays = [], strips = [], band, t = 0, V = new T3.Vector3(), CP = new T3.Vector3(), CL = new T3.Vector3(), first = true, objs = [];
  function lw() { return 260 / sc.N; }
  function X(y) { return -(REAR - y) / K * SX; }
  function Z(x) { if (x <= 310) return Z0 + (x - 50) / lw() * LW; var d = x - 310; return d <= 14 ? 14 + d * 0.125 : 15.75 + (d - 14) * 0.158; }
  // 자리: 갓길에 서는 보기는 그림에서도 갓길 위에 세운다
  function spotZ(o) { return o.gz !== undefined ? o.gz : Z(o.x); }
  self.proj = function (x, y, h, gz) { V.set(X(y), h || 0, gz === undefined ? Z(x) : gz).project(cam); return { x: (V.x + 1) / 2 * W, y: (1 - V.y) / 2 * H, z: V.z }; };
  self.pick = function (px, py) { V.set(px / W * 2 - 1, 1 - py / H * 2, 0.5).unproject(cam).sub(cam.position); if (V.y > -0.02) return null; var k = -cam.position.y / V.y, x = cam.position.x + V.x * k, z = cam.position.z + V.z * k; return { lane: Math.floor((z - Z0) / LW), x: 50 + (z - Z0) / LW * lw(), y: REAR + x / SX * K, z: z }; };

  function flat(o) { return new T3.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false }, o)); }
  function strip(w, l, o) { var m = new T3.Mesh(new T3.PlaneGeometry(w, l), flat(o)); m.rotation.x = -HP; m.visible = false; m.renderOrder = 5; S3.add(m); return m; }
  function bay() { var c = L.canvas(256, 128), g = c.getContext('2d'); g.lineWidth = 9; g.strokeStyle = '#fff'; g.setLineDash([30, 14]); g.strokeRect(8, 8, 240, 112); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(8, 8, 240, 112); var m = new T3.Mesh(new T3.PlaneGeometry(5.6, 2.5), flat({ map: new T3.CanvasTexture(c), color: 0xffd34d })); m.rotation.order = 'YXZ'; m.rotation.x = -HP; m.visible = false; m.renderOrder = 6; S3.add(m); return m; }

  /* 토막으로 나눠 연다(화면이 멎지 않게) */
  self.jobs = [
    function () { A.set(L, sc.w.id); stage = new TG.HighwayStage(L, { n: sc.N, x0: -330, x1: 70, wx: -0.4, wz: Z0 + (sc.a + 0.5) * LW, vms: false, lim: false }); },
    function () { L.bake(L.q === 'low' ? 110 : 150, -80, 4); },
    function () { RC = new TG.RealCars(L, 40); patrol = RC.patrol('ioniq'); patrol.x = -3000; wreck = A.wreck(L, RC, { type: 'sedan', x: 2.4, z: Z0 + (sc.a + 0.5) * LW, h: HP + 0.12 }, true, 0x8d99a6, 0.5); },
    function () { PP = new TG.RealPeople(L); PP.coneK = 1.4; /* 위에서 멀리 보는 화면이라 라바콘만 조금 크게 그린다 */ me = PP.make('officer', { model: 'officer' }); drv = PP.make('civilian', { shirt: 0x39506b, pants: 0x23262c, ph: 0.2 }); flare = A.flare(L); flare.g.scale.setScalar(2.2); lights = A.lights(L, 40); fall = A.fall(L, L.moodW); for (var i = 0; i < 3; i++) bays.push(bay()); for (i = 0; i < sc.N; i++) strips.push(strip(130, LW - 0.3, { color: 0xff8a2a, opacity: 0.30 })); band = strip(70, sc.N * LW, { color: 0xff5a3c, opacity: 0.30 }); }];

  var PAL = ['sedan', 'suv', 'hatch', 'van', 'sedan', 'suv', 'taxi'];
  function car(q, dt, dc) {   // 2D 판의 차 → 실제 차
    var o = q._3; if (!o) { o = q._3 = { type: dc ? 'sedan' : PAL[Math.floor(Math.random() * PAL.length)], hue: Math.random(), y: 0, pitch: 0, roll: 0, spin: 0, steer: 0, ind: 0, h: HP, len: 4.7, wid: 1.86, x: X(q.y), z: Z(q.x), v0: q.v }; if (o.type === 'van') o.len = 5.1; if (dc) o._col = new T3.Color(0xc2231c).convertSRGBToLinear(); }
    var x = X(q.y), z = Z(q.x), dx = x - o.x, dz = z - o.z; if (dt > 0 && dx > 0.001) { var h = Math.atan2(dx, dz), k = Math.min(1, dt * 9); h = HP + Math.max(-0.34, Math.min(0.34, h - HP)); { o.h += (h - o.h) * k; o.steer = (h - o.h) * 0.8; } o.spin += dx; }
    if (dt > 0) { o.brake = q.v < o.v0 - 0.4; o.pitch += ((o.brake ? 0.026 : 0) - o.pitch) * Math.min(1, dt * 6); o.v0 = q.v; } o.ind = Math.abs(dz) > 0.004 ? (dz < 0 ? 1 : -1) : 0; o.x = x; o.z = z; return o;
  }
  var ZB = -1;
  /* 한 장면. S = today.js 의 상태, view = brief|play|card|end */
  self.frame = function (S, dt, shake) { self.people = PP;
    t += dt; var i, k, C = [], G = [], list = [];
    (S._cars || []).forEach(function (q) { list.push(car(q, dt)); }); if (S.dc && S.dc.state === 'go') list.push(car(S.dc, dt, true)); list = list.filter(function (o) { return o.x > -300 && o.x < 34; });
    // 순찰차 · 보기 자리
    var P = S.shield; if (P) { patrol.x = X(P.y); patrol.z = P.k === 'C' ? 15.9 : Z(P.x); patrol.h = HP + (P.ang || 0) * Math.PI / 180; patrol.hazard = true; patrol.g.visible = true; } else { patrol.x = -3000; patrol.g.visible = false; }
    bays.forEach(function (b, j) { var o = S.opts && S.opts[j]; b.visible = !!o; if (o) { b.position.set(X(o.y), 0.03, o.k === 'C' ? 15.8 : Z(o.x)); b.rotation.y = (o.ang || 0) * Math.PI / 180; b.material.opacity = 0.72 + 0.22 * Math.sin(t * 5 + j); } });
    // 막을 차로 · 불꽃신호기 띠
    strips.forEach(function (m, j) { var on = S.sel && S.r === 1 && !S.lock && S.phase === 'play' && S.sel.indexOf(j) >= 0; m.visible = on || (S.closed.indexOf(j) >= 0 && S.phase !== 'end'); m.position.set(-58, 0.02, Z0 + (j + 0.5) * LW); m.material.opacity = on ? 0.42 : 0.16; if (on) for (k = 0; k < 6; k++) G.push({ x: X(120 + k * 70), z: Z0 + (j + 0.5) * LW }); });
    band.visible = !!S.flareMode; band.position.set(X(135 * -K + REAR) - 35 , 0.025, Z0 + sc.N * LW / 2); band.material.opacity = 0.26 + 0.10 * Math.sin(t * 6);
    // 라바콘
    S.closed.forEach(function (j) { [-0.9, 0.9].forEach(function (d, n) { C.push({ x: X(340 + n * 6), y: 0, z: Z0 + (j + 0.5) * LW + d, h: d }); }); });
    // 한 번 누르면 한 묶음이 놓인다: 모두 합쳐 순찰차 2대의 보유량 × 시속 50km = 15개(js/cone-rule.js) — 현장 앞 것을 뺀 나머지를 셋으로 나눠 막은 차로를 비스듬히
    var CT = TG.ConeRule.count(2, 50, S.closed.length || 1) - S.closed.length * 2, cA = Math.min.apply(null, S.closed), cB = Math.max.apply(null, S.closed) + 1;
    S.cones.forEach(function (o, n) { var m = S.closed.length ? Math.floor(CT / 3) + (n < CT % 3 ? 1 : 0) : 1, z0 = Z0 + cB * LW - 0.55, z1 = Z0 + cA * LW + 0.75, i; for (i = 0; i < m; i++) { var u = m > 1 ? i / (m - 1) : 0.5; C.push(m > 1 ? { x: X(o.y) - 3.2 + 6.4 * u + (i % 2 ? 0.5 : -0.4), y: 0, z: z0 + (z1 - z0) * u + (i % 2 ? 0.16 : -0.12), h: n + i } : { x: X(o.y), y: 0, z: Z(o.x), h: n }); } }); if (S.rings && S.r === 2 && S.phase === 'play') S.rings.forEach(function (r) { if (!r.on) G.push({ x: X(r.y), z: Z(r.x), hot: true }); });
    // 사람: 나는 가드레일 밖이 기본, 고른 자리가 있으면 거기. 운전자는 처음부터 가드레일 밖
    var sp = S.people, on = !(S.spots && S.phase === 'play'); me.show(on); me.x = sp ? X(sp.y) : -4.2; me.z = sp ? spotZ(sp) : 18.9; me.h = sp && !sp.ok && sp.gz ? HP : -HP; me.set(sp ? (sp.ok ? 'slow' : 'idle') : 'radio'); drv.show(true); drv.x = 1.2; drv.z = 19.3; drv.h = -HP - 0.4; drv.set('worry');
    if (S.flare) flare.set(X(S.flare.y), Z(S.flare.x)); else flare.hide(); flare.update(t);
    patrol.sync(t); wreck.sync(t, 0); PP.cones.length = 0; C.forEach(function (c) { if (patrol.g.visible && Math.abs(c.x - patrol.x) < 3.1 && Math.abs(c.z - patrol.z) < 1.7) c.x = patrol.x - 3.4; if (!(S._cars || []).some(function (q) { return q._3 && Math.abs(q._3.x - c.x) < 2.6 && Math.abs(q._3.z - c.z) < 1.3; })) PP.cones.push(c); });   // 순찰차에 붙지 않게 · 지나가는 차가 있으면 지나간 다음에 PP.update(dt, t, cam); PP.drawCones(null, G, t);
    // 카메라: 무전을 들을 때는 낮게 다가가고, 판단할 때는 위에서 넓게
    var zc = Z0 + sc.N * LW / 2, br = S.phase === 'brief', px, py, pz, lx, ly, lz; if (br) { var u = Math.min(1, S.t / 9); var wz = Z0 + (sc.a + 0.5) * LW; px = 14 - u * 1.6; py = 5.6; pz = wz + 1.3; lx = -14; ly = 4.1; lz = wz + 0.7; } else { px = 19; py = 26; pz = zc + 2.2; lx = S.r === 3 ? -34 : S.r === 1 ? -17 : S.r === 2 ? -17.5 : -14.7; ly = 0; lz = zc + 1.8; }
    var kk = first ? 1 : 1 - Math.exp(-dt * 3.2); first = false; CP.x += (px - CP.x) * kk; CP.y += (py - CP.y) * kk; CP.z += (pz - CP.z) * kk; CL.x += (lx - CL.x) * kk; CL.y += (ly - CL.y) * kk; CL.z += (lz - CL.z) * kk; cam.position.copy(CP); if (shake > 0) { cam.position.x += (Math.random() - 0.5) * shake; cam.position.y += (Math.random() - 0.5) * shake; } cam.lookAt(CL);
    if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); stage.cull(cam); L.focus(-16, zc); RC.update(list, cam); lights.update(list.concat(patrol.g.visible ? [patrol] : [])); fall.update(dt); L.render(dt);
  };
  self.size = function (w, h, pr) { L.renderer.setPixelRatio(pr); L.renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  self.L = L; self.stage = stage;
};
