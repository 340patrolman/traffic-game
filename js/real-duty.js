/* 🚓 실제처럼 근무(v0.10.196) — 서울성모병원사거리 유입 조절. 직접 한다:
   ① 순찰차(아이오닉 5)를 길가 만에 세운다 → ② 라바콘을 내려 바깥 직진차로를 긴 직각삼각형으로 막는다(내가 14개 · 2호차 경찰관이 우회전 차로 쪽 3개)
   → ③ 생긴 자리에 서서 손으로 세우고 보낸다 → ④ 막기 전과 견준 결과.
   차는 js/real-flow.js 가 몬다 — 사람이 앞에 있으면 서고, 라바콘이 서면 미리 옆 차로로 바꾼다. 결과 숫자는 짜 놓은 값이 아니라 그 자리에서 센 값이다.
   순찰차 세우는 자리 · 신호 초 · 차 대수 · 2호차 역할은 게임 값(실제와 다를 수 있음). */
TG.RealDuty = function (L, ui) {
  var T3 = THREE, HP = Math.PI / 2, self = this, S = L.scene, cam = L.camera, seed = ui.seed || 7;
  var stage = new TG.RealStage(L), flow = new TG.RealFlow({ seed: seed, max: ui.max || 84 }), RC, PP, me, pal, o3, car1, car2, t = 0, st = 'intro', stT = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= 6.28319; while (a < -Math.PI) a += 6.28319; return a; }
  function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  var FR0 = flow.feed.Wr, I = this.input = { x: 0, y: 0, gas: 0, brk: 0, yaw: 0, pit: 0 };
  // ───── 막기 전 기록(같은 차 · 같은 신호) ─────
  var ST0 = TG.RealSite.start, LOG = { n: 1, box: ST0.box, out: ST0.out, west: ST0.west }, NOW = { n: 0, box: 0, out: 0, west: 0, held: 0 }, lastSig = '', out0 = 0, west0 = 0;
  function tally(into) { var s = flow.sig.N, go = s === 'green' && lastSig !== 'green'; lastSig = s; if (!go) return false; var o = flow.stat.out.N + flow.stat.out.S, stuck = 0; flow.cars.forEach(function (c) { if (c.w.arm === 'W' && c.w.turn === 's' && Math.abs(c.x) < 19.5 && c.v < 1.5) stuck++; }); if (out0 !== null) { into.n++; into.box += stuck; into.out += o - out0; into.west += flow.stat.out.W - west0; } out0 = o; west0 = flow.stat.out.W; return true; }
  this.warm = function () { flow.load(ST0.cars, ST0.clock); for (var q = 0; q < 3; q += 1 / 15) flow.step(1 / 15); };

  // ───── 안내 표시(바닥 네모 · 화살표) ─────
  var bay = (function () { var c = L.canvas(512, 256), g = c.getContext('2d'); g.lineWidth = 14; g.strokeStyle = '#fff'; g.setLineDash([54, 26]); g.strokeRect(14, 14, 484, 228); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(14, 14, 484, 228); g.fillStyle = '#fff'; g.font = '800 92px "Noto Sans KR","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 256, 132); var m = new T3.Mesh(new T3.PlaneGeometry(6.2, 2.5), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(c), color: 0x9be7ff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false })); m.rotation.x = -HP; m.position.set(-90, 0.04, 21.8); S.add(m); return m; })();
  var ring = (function () { var m = new T3.Mesh(new T3.RingGeometry(0.62, 0.78, 40), new T3.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false })); m.rotation.x = -HP; m.visible = false; S.add(m); return m; })();
  var POST = { x: -35.4, z: 14.85 }, C = flow.CONES, done = C.map(function () { return false; }), placed = 0, carry = 0, act = null, hearts = 3, nearT = 0, safe = true, score = {};
  function openLane(k) { flow.feed.Wr = k ? FR0 : 1e9; }

  this.open = function () {   // 무거운 것은 여러 번에 나눠 부른다(화면이 얼지 않게)
    return [function () { L.bake(150, 0, 0); }, function () { RC = new TG.RealCars(L, 96); self.RC = RC; car1 = RC.patrol('ioniq'); car2 = RC.patrol('sonata'); }, function () { PP = new TG.RealPeople(L); self.PP = PP; me = PP.make('officer', { model: 'officer' }); pal = PP.make('officer', { model: 'officerf' }); o3 = PP.make('officer', { model: 'officer_tall' }); crowd(); }, function () { self.reset(); }];
  };
  var folk = [];
  function crowd() {
    var SH = [0xdfe5ea, 0x39506b, 0x8b3a3f, 0x5f7f6a, 0xc9a26b, 0x2d2f34, 0x9fb7cf, 0xe7ddd0], PT = [0x23262c, 0x3a4a63, 0x6b6257, 0x2b3140], n = L.q === 'low' ? 5 : L.q === 'mid' ? 8 : 12, r = TG.makeRNG(77);
    for (var i = 0; i < n; i++) { var p = PP.make('civilian', { shirt: SH[i % 8], pants: PT[i % 4], female: i % 2 === 1, ph: r() }); p.sp = 1.2 + r() * 0.3; p.kind2 = i % 3 === 2 ? 'walk' : 'cross'; p.walkSp = 0; if (p.kind2 === 'walk') { p.x = -110 + r() * 74; p.z = 25.6 + r() * 1.6; p.dir = r() < 0.5 ? 1 : -1; } else { p.leg = i % 2 ? 'WE' : 'S'; p.side = r() < 0.5 ? 1 : -1; p.lane = (r() - 0.5) * 3.4; atCorner(p); } folk.push(p); }
  }
  function atCorner(p) { if (p.leg === 'WE') { p.x = -24.2 + p.lane * 0.7; p.z = p.side * (22.2 + Math.abs(p.lane) * 0.5); p.h = p.side > 0 ? Math.PI : 0; } else { p.x = p.side * 21.0; p.z = 23.9 + p.lane * 0.6; p.h = p.side > 0 ? -HP : HP; if (p.side < 0) p.x = -21.6; } p.on = false; p.y = 0.15; }
  function folks(dt) {
    var W = flow.walkers; W.length = 0; folk.forEach(function (p) {
      if (p.kind2 === 'walk') { p.v = p.sp; p.x += p.dir * p.v * dt; p.h = p.dir * HP; p.y = 0.15; if (p.x > -34) p.dir = -1; if (p.x < -118) p.dir = 1; return; }
      var len = p.leg === 'WE' ? 40.6 : 37.4, go = flow.sig.walk === p.leg && flow.sig.walkLeft > len / 1.72 + 0.5;
      if (!p.on) { p.v = 0; if (go) { if (!p.wait) p.wait = 0.4 + (p.id = (p.id || 0) * 0 + Math.abs(p.lane)) * 0.5; p.wait -= dt; if (p.wait <= 0) { p.on = true; p.wait = 0; p.cv = cl(len / Math.max(8, flow.sig.walkLeft - 1.6), 1.2, 1.78); p.run = 0; } } else p.wait = 0; return; }
      p.v += (p.cv - p.v) * Math.min(1, dt * 3); p.run += p.v * dt; var d = -p.side; if (p.leg === 'WE') p.z += d * p.v * dt; else p.x += d * p.v * dt; var q = p.leg === 'WE' ? Math.abs(p.z) : Math.abs(p.x + (p.leg === 'S' ? 0.4 : 0)), edge = p.leg === 'WE' ? 20.4 : 18.6; p.y = q > edge ? 0.15 : 0.0; W.push({ x: p.x, z: p.z, vx: p.leg === 'WE' ? 0 : d * p.v, vz: p.leg === 'WE' ? d * p.v : 0, r: 0.35, person: true });
      if (p.run >= len + 3) { p.side = -p.side; p.on = false; p.v = 0; var kx = p.x, kz = p.z; atCorner(p); p.x = kx; p.z = kz; }
    });
  }

  // ───── 처음부터 ─────
  this.reset = function () {
    st = 'intro'; stT = 0; t = 0; done = C.map(function () { return false; }); placed = 0; carry = 0; act = null; hearts = 3; safe = true; NOW = { n: 0, box: 0, out: 0, west: 0, held: 0 }; out0 = null; flow.hold = null; flow.closed = 0; flow.obstacles.length = 0; self.warm(); PP.cones.length = 0; pal.n = 0; o3.n = 0; self.top = self.fast = false;
    openLane(false); flow.cars.slice().forEach(function (c) { if (c.fx > 0.5 && c.z > 16.6 && c.x < -30) flow.remove(c); });
    var q = car1; q.x = -166; q.z = 18.2; q.h = HP; q.v = 9; q.spin = 0; q.steer = 0; q.hazard = false; q.ind = 0; q.bar_on = true; q = car2; q.x = -400; q.z = 18.2; q.h = HP; q.v = 0; q.st = 'away'; q.hazard = false; q.ind = 0;
    [me, pal, o3].forEach(function (p) { p.show(false); p.set('idle'); p.v = 0; p.crouch = 0; p.y = 0; }); pal.st = ''; o3.st = ''; bay.visible = false; ring.visible = false; I.yaw = 0; I.pit = 0; yaw = HP; self.result = null; ui.say(''); ui.mode('none');
  };
  this.start = function () { st = 'drive'; stT = 0; bay.visible = true; camK = 0; ui.mode('drive'); };
  this.skip = function () { if (st === 'intro') self.start(); };

  // ───── 내 순찰차: 앞바퀴를 꺾어 도는 진짜 차 움직임(옆으로 미끄러지지 않는다) ─────
  function drive(dt) {
    var q = car1, max = 11.5, a = I.gas ? 2.6 * (1 - q.v / max) : -0.55, ahead = 99; if (I.brk) a = -5.2;
    flow.cars.forEach(function (c) { var dx = c.x - q.x, dz = c.z - q.z, f = dx * Math.sin(q.h) + dz * Math.cos(q.h), l = Math.abs(-dx * Math.cos(q.h) + dz * Math.sin(q.h)); if (f > 0 && f < 40 && l < (c.wid + q.wid) / 2 + 0.15) ahead = Math.min(ahead, f - (c.len + q.len) / 2 - Math.max(0, 0)); });
    if (ahead < 3 + q.v * q.v / 7 + q.v * 0.5) a = Math.min(a, -Math.min(6.5, q.v * q.v / (2 * Math.max(0.4, ahead - 1.6))) - 0.6); q.v = cl(q.v + a * dt, 0, max); if (!I.gas && !I.brk && q.v < 0.15) q.v = 0;
    var lim = 0.52 / (1 + q.v * 0.12), want = Math.abs(I.x) > 0.06 ? -I.x * lim : cl(-wrap(q.h - HP) * 1.4, -lim, lim) * (q.v > 0.4 ? 1 : 0); q.steer += cl(want - q.steer, -1.5 * dt, 1.5 * dt); if (Math.abs(wrap(q.h - HP)) > 0.6) q.steer += cl(-Math.sign(wrap(q.h - HP)) * 0.3 - q.steer, -2 * dt, 2 * dt);
    var fx = Math.sin(q.h), fz = Math.cos(q.h), rx = q.x + fx * q.axR, rz = q.z + fz * q.axR, h0 = q.h; rx += fx * q.v * dt; rz += fz * q.v * dt; q.h += q.v / q.wb * Math.tan(q.steer) * dt; q.x = rx - Math.sin(q.h) * q.axR; q.z = rz - Math.cos(q.h) * q.axR; q.spin += q.v * dt;
    // 연석: 만 안에서는 안쪽까지, 밖에서는 차도 끝까지
    var e = q.x < -108 || q.x > -79 ? 20.3 : q.x < -103.5 ? 20.3 + (q.x + 108) / 4.5 * 2.9 : q.x > -83.5 ? 20.3 + (-79 - q.x) / 4.5 * 2.9 : 23.2, hw = 0.97 + Math.abs(Math.cos(q.h)) * 2.2; if (q.z + hw > e) { q.z = e - hw; if (wrap(q.h - HP) < -0.02) q.h += Math.min(0.9 * dt * (1 + q.v), -wrap(q.h - HP)); q.v = Math.min(q.v, 4); } if (q.z < 11) q.z = 11;
    q.pitch += (cl(-a * 0.0055, -0.02, 0.032) * (q.v > 0.1 ? 1 : 0) - q.pitch) * Math.min(1, dt * 5); q.roll += (cl(-(q.h - h0) / dt * q.v * 0.007, -0.03, 0.03) - q.roll) * Math.min(1, dt * 4); q.brake = I.brk || a < -1; q.ind = q.x > -125 && q.z < 21 ? 1 : 0;
    flow.cars.forEach(function (c) { if (gapOf(c, q.x + fx * 1.4, q.z + fz * 1.4) < 0.75 || gapOf(c, q.x - fx * 1.4, q.z - fz * 1.4) < 0.75) { if (q.v > 1.2) self.fail('다른 차와 닿았어요. 차로를 바꿀 때는 옆을 먼저 보세요.'); else q.v = 0; } });
    var ok = q.x > -96.5 && q.x < -83.5 && Math.abs(q.z - 21.8) < 0.95 && Math.abs(wrap(q.h - HP)) < 0.22; bay.material.color.setHex(ok ? 0x7dff9b : 0x9be7ff); self.okPark = ok; ui.action(ok && q.v < 0.5 ? '세우고 내리기' : ''); if (q.x > -76) { ui.hint('지나쳤어요. 다시 할게요.'); q.x = -150; q.z = 18.2; q.h = HP; q.v = 6; }
    else ui.hint(ok ? (q.v < 0.5 ? '좋아요. 여기에 세워요.' : '이 자리예요. 브레이크!') : '앞의 파란 칸에 순찰차를 세워요');
  }
  function gapOf(c, x, z) { var dx = x - c.x, dz = z - c.z, a = Math.max(0, Math.abs(dx * c.fx + dz * c.fz) - c.len / 2), l = Math.max(0, Math.abs(-dx * c.fz + dz * c.fx) - c.wid / 2); return Math.hypot(a, l); }

  // ───── 2호차: 정해진 길을 앞바퀴로 따라가 1호차 뒤에 선다 ─────
  function second(dt) {
    var q = car2; if (q.st === 'away') { if (placed < 6) return; q.st = 'come'; q.x = -178; q.z = 18.2; q.v = 9; q.h = HP; }
    if (q.st !== 'come') return; var X = car1.x - 7.4, sx = X - 21, k = cl((q.x + 2.8 - sx) / 18, 0, 1), zt = 18.2 + 3.6 * sm(k), d = X - q.x, ob = 99; flow.cars.forEach(function (c) { if (c.x > q.x && Math.abs(c.z - q.z) < 1.9) ob = Math.min(ob, c.x - q.x - (c.len + q.len) / 2); }); [me, pal].forEach(function (p) { if (p.x > q.x + 1 && Math.abs(p.z - q.z) < 1.7) ob = Math.min(ob, p.x - q.x - 3.4); });
    var v = Math.min(9, Math.sqrt(2 * 1.7 * Math.max(0, d)), Math.sqrt(2 * 2.2 * Math.max(0, ob - 1.2))), a = cl((v - q.v) * 2.2, -4, 2); q.v = Math.max(0, q.v + a * dt);
    var lx = q.x + Math.sin(q.h) * 5.2, kz = cl((lx - sx) / 18, 0, 1), tz = 18.2 + 3.6 * sm(kz), al = wrap(Math.atan2(5.2, tz - q.z) - q.h); q.steer += cl(cl(2 * q.wb * Math.sin(al) / 5.2, -0.5, 0.5) - q.steer, -1.4 * dt, 1.4 * dt);
    var fx = Math.sin(q.h), fz = Math.cos(q.h), rx = q.x + fx * q.axR, rz = q.z + fz * q.axR; rx += fx * q.v * dt; rz += fz * q.v * dt; q.h += q.v / q.wb * Math.tan(q.steer) * dt; q.x = rx - Math.sin(q.h) * q.axR; q.z = rz - Math.cos(q.h) * q.axR; q.spin += q.v * dt; q.brake = a < -0.6; q.ind = d < 30 ? 1 : 0; q.pitch += (cl(-a * 0.005, -0.02, 0.03) - q.pitch) * Math.min(1, dt * 5);
    if (d < 0.35 || (d < 2 && q.v < 0.05)) { q.st = 'on'; q.v = 0; q.brake = false; q.hazard = true; q.ind = 0; q.steer = 0; o3.show(true); o3.x = q.x - 0.4; o3.z = q.z - 1.35; o3.h = HP; o3.n = 3; o3.st = 'side'; o3.k = 14; o3.set('carry'); ui.toast('2호차가 도착했어요. 우회전 차로 쪽 3개를 맡아요.'); openLane(true); }
  }

  // ───── 걷는 사람 ─────
  function walkTo(p, x, z, sp, dt) { var dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.12) { p.v += (0 - p.v) * Math.min(1, dt * 10); if (p.v < 0.05) p.v = 0; return true; } var h = Math.atan2(dx, dz); p.h += cl(wrap(h - p.h), -5 * dt, 5 * dt); var tv = Math.min(sp, d * 2.4 + 0.15) * Math.max(0.15, Math.cos(wrap(h - p.h))); p.v += (tv - p.v) * Math.min(1, dt * 5); var m = Math.min(p.v * dt, d); p.x += Math.sin(p.h) * m; p.z += Math.cos(p.h) * m; ground(p); return false; }
  function ground(p) { p.y = p.z > 20.5 && !(p.x > -105.5 && p.x < -82 && p.z < 23.3) && !(p.x > -111 && p.x < -76 && p.z < 20.3 + 3 * Math.min(1, Math.min((p.x + 111) / 5.5, (-76 - p.x) / 6))) ? 0.15 : 0; }
  function turn(p, h, dt) { p.h += cl(wrap(h - p.h), -4 * dt, 4 * dt); }
  function lay(p, i) { done[i] = true; placed++; PP.cones.push({ x: C[i].x, y: 0, z: C[i].z, h: (i * 1.7) % 1.5 }); flow.obstacles.push({ x: C[i].x, z: C[i].z, r: 0.2 }); flow.closed = C.reduce(function (n, c, k) { return n + (done[k] && c.g === 'diag' ? 1 : 0); }, 0); p.n = Math.max(0, p.n - 1); ui.sound('cone'); }
  function helpers(dt) {
    if (pal.st === 'follow') { var tx = me.x - 6.2, tz = 20.0; if (carry === 0 && pal.n > 0 && placed < 14) tx = me.x + 1.0; if (tx > -34) tx = -34; if (walkTo(pal, tx, tz, 2.0, dt)) turn(pal, HP + 0.5, dt); pal.set(pal.n ? 'carry' : 'idle'); if (!pal.n && placed >= 14) pal.st = 'post'; }
    else if (pal.st === 'post') { if (walkTo(pal, -63, 20.05, 1.5, dt)) { turn(pal, -HP - 0.35, dt); pal.set('go'); } else pal.set('idle'); }
    if (o3.st === 'side') { var c = C[o3.k], w = !o3.cross && walkTo(o3, c.x - 0.5, 20.0, 1.7, dt); if (w || o3.cross) { if (!o3.cross) { turn(o3, Math.PI, dt); if (flow.canPlace(o3.k) === '' && clearRight(o3)) o3.cross = 1; } if (o3.cross === 1 && walkTo(o3, c.x - 0.2, c.z + 0.62, 1.7, dt)) { o3.cross = 2; o3.at0 = 0; } if (o3.cross === 2) { turn(o3, Math.PI, dt); o3.at0 += dt; o3.crouch = Math.sin(Math.PI * cl(o3.at0 / 1.1, 0, 1)); if (o3.at0 > 0.55 && !done[o3.k]) lay(o3, o3.k); if (o3.at0 >= 1.1) { o3.crouch = 0; o3.cross = 3; } } if (o3.cross === 3 && clearRight({ x: o3.x, z: 18 })) o3.cross = 4; if (o3.cross === 4 && walkTo(o3, c.x + 0.5, 20.0, 1.8, dt)) { o3.cross = 0; o3.k++; if (o3.k > 16) o3.st = 'post'; } } o3.set(o3.n ? 'carry' : 'idle'); }
    else if (o3.st === 'post') { if (walkTo(o3, -39.5, 20.0, 1.5, dt)) { turn(o3, -HP - 0.6, dt); o3.set('radio'); } else o3.set('idle'); }
  }
  function clearRight(p) { if (p.z < 17.2) return true; return !flow.cars.some(function (c) { return c.fx > 0.8 && c.z > 16.6 && c.z < 20 && c.x < p.x + 3.4 && c.x + c.len / 2 + c.v * 3.2 > p.x - 1.2; }); }
  var yaw = HP;
  function walk(dt) {
    if (act) return; var m = Math.min(1, Math.hypot(I.x, I.y)), sp = 0; if (m > 0.08) { var h = yaw + I.yaw + Math.atan2(-I.x, I.y); me.h += cl(wrap(h - me.h), -7 * dt, 7 * dt); sp = (m > 0.92 ? 2.7 : 0.4 + m * 1.5) * Math.max(0.25, Math.cos(wrap(h - me.h))) * (carry > 0 ? 0.86 : 1); }
    me.v += (sp - me.v) * Math.min(1, dt * 7); if (me.v < 0.03 && !sp) me.v = 0; var nx = me.x + Math.sin(me.h) * me.v * dt, nz = me.z + Math.cos(me.h) * me.v * dt;
    [car1, car2].forEach(function (q) { if (Math.abs(nx - q.x) < 2.7 && Math.abs(nz - q.z) < 1.28) { if (Math.abs(me.x - q.x) >= 2.7) nx = me.x; else nz = me.z; } }); PP.cones.forEach(function (c) { var d = Math.hypot(nx - c.x, nz - c.z); if (d < 0.42) { nx = c.x + (nx - c.x) / (d || 1) * 0.42; nz = c.z + (nz - c.z) / (d || 1) * 0.42; } });
    flow.cars.forEach(function (c) { if (c.w.ramp || Math.abs(c.x - nx) > 8 || Math.abs(c.z - nz) > 8) return; var dx = nx - c.x, dz = nz - c.z, a = dx * c.fx + dz * c.fz, l = -dx * c.fz + dz * c.fx, A = c.len / 2 + 0.3, B = c.wid / 2 + 0.3; if (Math.abs(a) < A && Math.abs(l) < B) { var pa = A - Math.abs(a), pl = B - Math.abs(l); if (pl < pa) { l = l < 0 ? -B : B; } else a = a < 0 ? -A : A; nx = c.x + c.fx * a - c.fz * l; nz = c.z + c.fz * a + c.fx * l; } });
    if (nx > -77 && nx < -30 && me.z <= 20.32 && nz > 20.32) nz = 20.32; if (nx > -77 && nx < -30 && me.z >= 20.75 && nz < 20.75) nz = 20.75; me.x = cl(nx, -120, -20); me.z = cl(nz, -14, 28.4); ground(me);
    self.stepD = (self.stepD || 0) + me.v * dt; if (self.stepD > (me.v > 2.4 ? 1.1 : 0.72)) { self.stepD = 0; ui.sound('step'); }
  }
  function danger(dt) {   // 사람 옆을 빠르게 지나는 차
    nearT = Math.max(0, nearT - dt); [me, pal, o3].forEach(function (p) { if (!p.g.visible) return; flow.cars.forEach(function (c) { if (c.w.ramp || Math.abs(c.x - p.x) > 9) return; var g = gapOf(c, p.x, p.z); if (p !== me) return; if (g < 0.16 && c.v > 0.7) { self.hitBy = [c.k, c.type, +c.x.toFixed(1), +c.z.toFixed(1), +c.h.toFixed(2), +c.v.toFixed(1), !!c.sh, +p.x.toFixed(1), +p.z.toFixed(1)]; self.fail('차에 부딪혔어요. 차가 완전히 선 뒤에 건너세요.'); } else if (g < 0.62 && c.v > 3.2 && nearT <= 0) { nearT = 3; hearts--; safe = false; ui.flash(); ui.toast('위험해요! 달리는 차와 너무 가까웠어요.'); ui.sound('horn'); ui.hearts(hearts); if (hearts <= 0) self.fail('위험한 순간이 세 번 있었어요. 차가 멈춘 뒤에 움직이세요.'); } }); });
  }
  this.fail = function (why) { if (st === 'fail' || st === 'end') return; st = 'fail'; stT = 0; ui.mode('none'); ui.action(''); ui.end({ fail: true, why: why }); };

  // ───── 라바콘 놓기 ─────
  function nextSpot() { var b = -1, d = 1e9, i; for (i = 0; i < 14; i++) if (!done[i]) { var q = Math.hypot(C[i].x - me.x, C[i].z - me.z) + (i > 0 && i < 10 && !done[i - 1] ? 6 : 0); if (q < d) { d = q; b = i; } } return b; }
  function placing() {
    if (carry === 0 && placed < 14 && !(pal.n > 0)) { var dx = Math.hypot(me.x - (car1.x - 3.0), me.z - car1.z); ring.visible = true; ring.position.set(car1.x - 3.1, 0.05, 20.35); var near = Math.hypot(me.x - ring.position.x, me.z - ring.position.z) < 1.5; target = { x: ring.position.x, y: 0.6, z: ring.position.z }; ui.action(near ? '라바콘 꺼내기' : ''); ui.hint('트렁크에서 라바콘을 꺼내요'); return near ? 'take' : ''; }
    var mine = done.slice(0, 14).filter(Boolean).length; if (mine >= 14) { ring.visible = true; ring.position.set(POST.x, 0.05, POST.z); target = { x: POST.x, y: 1, z: POST.z }; ui.hint('다 놓았어요. 노란 동그라미에 서요'); ui.action(''); if (Math.hypot(me.x - POST.x, me.z - POST.z) < 0.7) { st = 'signal'; stT = 0; NOW = { n: 0, box: 0, out: 0, west: 0, held: 0 }; out0 = null; lastSig = flow.sig.N; me.v = 0; ring.visible = false; I.yaw = wrap(yaw + I.yaw - HP); yaw = HP; I.back = 1; ui.mode('signal'); ui.toast('이제 손으로 차를 세우고 보내요'); target = null; } return ''; }
    ring.visible = false; if (carry === 0) { target = { x: pal.x, y: 1.9, z: pal.z }; var nr = Math.hypot(me.x - pal.x, me.z - pal.z) < 2.2; ui.hint('김 순경에게 라바콘을 더 받아요'); ui.action(nr ? '라바콘 받기' : ''); return nr ? 'give' : ''; }
    var i = self.spot = nextSpot(), c = C[i], d2 = Math.hypot(me.x - c.x, me.z - c.z); target = { x: c.x, y: 0.9, z: c.z }; var bad = flow.canPlace(i); if (d2 < 1.25 && !bad) { ui.action('여기에 놓기'); ui.hint('노란 자리에 라바콘을 놓아요'); self.fast = false; return 'lay'; } var slow = d2 < 9 && bad === 'trap' && !flow.cars.some(function (q) { return q.v > 1 && gapOf(q, me.x, me.z) < 1.2; }); if (!slow) self.fast = false; ui.action(slow ? (self.fast ? '보통 빠르기' : '시간 빨리 넘기기') : ''); ui.hint(d2 < 4 && bad === 'car' ? '차가 있어요. 지나갈 때까지 기다려요' : d2 < 9 && bad === 'trap' ? '이 차로의 차가 빠지면 놓을 수 있어요' : '노란 자리로 가요. 차가 오는 쪽부터 놓아요'); return slow ? 'fast' : '';
  }
  var can = '', target = null;
  this.act = function () {
    if (st === 'drive') { if (!(self.okPark && car1.v < 0.5)) return; car1.v = 0; car1.brake = false; car1.hazard = true; car1.ind = 0; car1.steer = 0; car1.pitch = car1.roll = 0; ui.fade(function () { st = 'place'; stT = 0; bay.visible = false; me.show(true); pal.show(true); me.x = car1.x - 0.4; me.z = 20.05; me.h = -HP; me.v = 0; pal.x = car1.x - 0.4; pal.z = car1.z + 1.5; pal.h = -HP; pal.st = 'wait'; yaw = -HP; I.yaw = 0; I.pit = 0; camK = 1; I.yaw = 0.30; CP.set(me.x + 3.6, 1.9, 18.7); CL.set(me.x - 6, 1.1, 21); ui.mode('walk'); openLane(true); }); return; }
    if (st === 'signal') { if (!/^green/.test(flow.sig.W)) self.fast = !self.fast; return; }
    if (act || st !== 'place') return; if (can === 'fast') { self.fast = !self.fast; return; } if (can === 'take') { act = { k: 'take', t: 0, d: 1.6 }; } else if (can === 'give') { act = { k: 'give', t: 0, d: 0.7 }; } else if (can === 'lay') { act = { k: 'lay', t: 0, d: 1.0, i: self.spot }; }
  };
  function acting(dt) {
    if (!act) { me.crouch = 0; return; } act.t += dt; var k = act.t / act.d; me.v = 0;
    if (act.k === 'take') { turn(me, Math.atan2(car1.x - 2.2 - me.x, car1.z - me.z), dt); me.crouch = 0.35 * Math.sin(Math.PI * cl(k, 0, 1)); if (k >= 1) { carry = 7; me.n = 7; pal.n = 7; pal.st = 'follow'; yaw = HP; I.yaw = wrap(yaw0() - HP); act = null; ui.toast('나 7개, 김 순경 7개. 차가 오는 쪽부터 놓아요.'); } }
    else if (act.k === 'give') { turn(me, Math.atan2(pal.x - me.x, pal.z - me.z), dt); if (k >= 1) { carry = me.n = pal.n; pal.n = 0; act = null; ui.sound('cone'); } }
    else { var c = C[act.i]; turn(me, Math.atan2(c.x - me.x, c.z - me.z), dt); me.crouch = Math.sin(Math.PI * cl(k, 0, 1)); if (k > 0.5 && !done[act.i]) { lay(me, act.i); carry = me.n; ui.cones(placed); } if (k >= 1) act = null; }
  }
  function yaw0() { return yaw + I.yaw; }

  // ───── 손 신호 ─────
  var room = 0;
  function exitRoom() {   // 건너편 두 차로에 몇 대가 더 들어갈 수 있나(이미 교차로를 건너는 차는 뺀다)
    var n = 0; [11.9, 15].forEach(function (z) { var r = 62, go = 0; flow.cars.forEach(function (c) { if (c.w.ramp || c.fx < 0.7) return; if (Math.abs(c.z - z) < 1.6 && c.x > 19 && c.v < 5) r = Math.min(r, c.x - c.len / 2 - 0.35 * c.v * c.v); if (c.w.arm === 'W' && c.w.turn === 's' && c.x > -27 && c.x < 24 && Math.abs(c.z - z) < 1.8) go++; }); n += Math.max(0, (r - 20.5) / 6.6 - go); }); return cl(n, 0, 3); }
  this.hand = function (go) { if (st !== 'signal') return; flow.hold = go ? null : 'W'; me.set(go ? 'go' : 'stop'); ui.sound('whistle' + (go ? 2 : 1)); ui.hand(go); };
  function signal(dt) {
    turn(me, -HP - 0.12, dt); me.v = 0; if (me.act === 'idle' || me.act === 'carry') me.set(flow.hold ? 'stop' : 'go'); room += (exitRoom() - room) * Math.min(1, dt * 2); ui.room(room); var w = flow.sig.W, g = /^green/.test(w), left = flow.redLeft ? 0 : 0; if (tally(NOW)) { if (NOW.n >= 2) return self.finish(); ui.toast(NOW.n ? '좋아요. 신호 한 바퀴만 더 해요.' : '지금부터 신호 두 바퀴를 맡아요'); }
    ui.hint(!g ? (flow.hold ? '빨간불이에요. 그대로 있어요' : '빨간불이에요') : room < 0.8 ? (flow.hold ? '건너편이 찼어요. 잘 세웠어요' : '건너편이 찼어요. 손을 들어 세워요!') : flow.hold ? '건너편에 자리가 났어요. 보내요!' : '잘 가고 있어요. 건너편을 봐요'); if (flow.hold && g && room < 0.8) NOW.held += dt;
    if (g) self.fast = false; ui.action(g ? '' : self.fast ? '보통 빠르기' : '시간 빨리 넘기기');
  }
  this.finish = function () { st = 'end'; stT = 0; self.fast = false; flow.hold = null; me.set('idle'); target = null; var a = LOG.n ? LOG.box / LOG.n : 0, b = NOW.n ? NOW.box / NOW.n : 0, c = LOG.n ? LOG.out / LOG.n : 0, d = NOW.n ? NOW.out / NOW.n : 0, e = LOG.west / LOG.n, f = NOW.n ? NOW.west / NOW.n : 0, okW = f >= e * 0.55, star = Math.max(1, (b < a * 0.6 || b < 0.6 ? 1 : 0) + (safe ? 1 : 0) + (okW ? 1 : 0)); self.result = { west0: e, west1: f, okW: okW, box0: a, box1: b, out0: c, out1: d, star: star, safe: safe, hearts: hearts }; var best = TG.save.get('real_best', 0); if (star > best) TG.save.set('real_best', star); ui.mode('none'); ui.action(''); ui.hint(''); ui.end(self.result); };

  // ───── 카메라 ─────
  var lift = 0, CP = new T3.Vector3(-150, 30, 60), CL = new T3.Vector3(), camK = 0, P = new T3.Vector3(), Q = new T3.Vector3();
  function lerp3(o, x, y, z, k) { o.x += (x - o.x) * k; o.y += (y - o.y) * k; o.z += (z - o.z) * k; }
  function camera(dt) {
    var por = cam.aspect < 0.8, fov, k; if (st === 'intro') { var u = sm(stT / 9.4), w = sm(stT / 9.4 * 1.25); P.set(34 - 200 * w, 27 - 23.6 * u, -13 + 25 * u); Q.set(-2 - 118 * w, 2.5 - 1.2 * u, 3 + 13 * u); CP.copy(P); CL.copy(Q); fov = por ? 66 : 46; }
    else if (st === 'end' || st === 'fail') { var a = 2.3 + stT * 0.05; P.set(-46 + Math.sin(a) * 30, 15, 14 + Math.cos(a) * 24); Q.set(-42, 0, 11); k = 1 - Math.exp(-dt * 1.1); lerp3(CP, P.x, P.y, P.z, k); lerp3(CL, Q.x, Q.y, Q.z, k); fov = por ? 64 : 46; }
    else if (self.top) { P.set(-84, 33, 14.9); Q.set(-50, 0, 14.5); if (st === 'drive') { P.set(car1.x - 22, 26, 18); Q.set(car1.x + 12, 0, 18.5); } k = 1 - Math.exp(-dt * 4); lerp3(CP, P.x, P.y, P.z, k); lerp3(CL, Q.x, Q.y, Q.z, k); fov = por ? 58 : 44; }
    else if (st === 'drive') { var q = car1, y = q.h * 0.75 + HP * 0.25 + I.yaw, D = por ? 8.4 : 6.9; P.set(q.x - Math.sin(y) * D, 2.55 + I.pit * 3, q.z - Math.cos(y) * D); Q.set(q.x + Math.sin(y) * 5, 1.05, q.z + Math.cos(y) * 5); k = 1 - Math.exp(-dt * (2 + 8 * camK)); camK = Math.min(1, camK + dt * 0.5); lerp3(CP, P.x, P.y, P.z, k); lerp3(CL, Q.x, Q.y, Q.z, k); fov = (por ? 66 : 50) + q.v * 0.5; if (!I.drag) I.yaw *= Math.exp(-dt * 1.2); }
    else { var y2 = yaw + I.yaw, D2 = st === 'signal' ? (por ? 5.2 : 4.3) : (por ? 4.4 : 3.7), py = 1.9 + (st === 'signal' ? 0.7 : 0) + I.pit * 2.4, sx = Math.cos(y2) * -0.55, sz = Math.sin(y2) * 0.55; P.set(me.x - Math.sin(y2) * D2 + sx, me.y + py, me.z - Math.cos(y2) * D2 + sz); if (P.z > 28.2) P.z = 28.2; var up = 0; flow.cars.forEach(function (c) { if (Math.abs(c.x - P.x) < 9 && (gapOf(c, P.x, P.z) < 0.5 || gapOf(c, (P.x + me.x) / 2, (P.z + me.z) / 2) < 0.15)) up = Math.max(up, c.type === 'bus' || c.type === 'gbus' ? 2.6 : c.type === 'van' || c.type === 'suv' ? 1.25 : 0.95); }); [car1, car2].forEach(function (q) { if (Math.abs(P.x - q.x) < 2.8 && Math.abs(P.z - q.z) < 1.5) up = Math.max(up, 1.2); }); lift += (up - lift) * Math.min(1, dt * 4); P.y += lift * 0.8; P.x += (me.x - P.x) * Math.min(0.42, lift * 0.42); P.z += (me.z - P.z) * Math.min(0.42, lift * 0.42); Q.set(me.x + Math.sin(y2) * 6 + sx, me.y + 1.15 - I.pit * 1.4, me.z + Math.cos(y2) * 6 + sz); k = 1 - Math.exp(-dt * 9); lerp3(CP, P.x, P.y, P.z, k); lerp3(CL, Q.x, Q.y, Q.z, k); fov = por ? 64 : 52; if (!I.drag && st === 'signal' && I.back) { I.yaw *= Math.exp(-dt * 1.6); if (Math.abs(I.yaw) < 0.02) I.back = 0; } if (!I.drag && st === 'place' && me.v > 0.4 && !act) { var df = wrap(me.h - y2); if (Math.abs(df) < 2.3) I.yaw += df * Math.min(1, dt * 0.55); } }
    cam.position.copy(CP); cam.lookAt(CL); if (Math.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (st === 'intro' ? 1 : Math.min(1, dt * 4)); cam.updateProjectionMatrix(); }
  }
  this.camPos = CP;

  // ───── 한 장면 ─────
  var OBC = [];
  this.step = function (dt) {
    t += dt; stT += dt; if (st === 'intro' && stT > 9.2) self.start(); if (st === 'fail') dt *= 0; if (dt > 0) {
      if (st === 'drive') drive(dt); if (st === 'place') { can = placing(); walk(dt); acting(dt); } else if (st === 'signal') signal(dt); if (st !== 'drive' && st !== 'intro') { second(dt); helpers(dt); danger(dt); }
      // 차들이 보는 장애물 = 라바콘 + 사람 + 움직이는 순찰차
      OBC.forEach(function (o) { var i = flow.obstacles.indexOf(o); if (i >= 0) flow.obstacles.splice(i, 1); }); OBC.length = 0; [car1, car2].forEach(function (q) { if (q.z < 20.2 && q.x > -190) [-1.6, 0, 1.6].forEach(function (a) { OBC.push({ x: q.x + Math.sin(q.h) * a, z: q.z + Math.cos(q.h) * a, r: 0.95, v: q.v }); }); }); [me, pal, o3].forEach(function (p) { if (p.g.visible && p.z < 19.95) OBC.push({ x: p.x, z: p.z, r: 0.35, person: true, v: 0 }); }); OBC.forEach(function (o) { flow.obstacles.push(o); });
      if (st === 'drive' && car1.x > -178) flow.cars.slice().forEach(function (c) { if (c.fx > 0.5 && c.z > 16.6 && c.x < -30 && c.w.arm === 'W') flow.remove(c); });
      flow.step(dt); folks(dt);
      if (st === 'place') me.set(carry > 0 && !(act && act.k === 'lay' && act.t > act.d * 0.4) ? 'carry' : 'idle'); if (st === 'signal' || st === 'place') { me.look = 0; }
    }
    camera(Math.max(dt, st === 'fail' ? 1 / 60 : 0)); [pal, o3].forEach(function (p) { p.hid = Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 2.0; }); // 카메라 바로 앞을 가리는 동료는 잠깐 그리지 않는다
    car1.sync(t); car2.sync(t + 0.21); PP.update(dt, t, cam); if (ui.sig) ui.sig(flow.sig, flow);
    var STK = []; [[me, me.n], [pal, pal.n], [o3, o3.n]].forEach(function (e) { var p = e[0]; if (!p.g.visible || p.hid || !(e[1] > 0) || p.act !== 'carry') return; STK.push({ x: p.x + Math.sin(p.h) * 0.37, y: p.y + 0.66 - (p.crouch || 0) * 0.42, z: p.z + Math.cos(p.h) * 0.37, h: p.h, tx: 0.10, n: e[1] }); });
    if (st === 'place' && placed === 0 && carry === 0) [0, 0.5].forEach(function (d) { STK.push({ x: car1.x - 2.75 - d, y: 0, z: car1.z - 0.35, h: 0, n: 7 }); }); if (act && act.k === 'lay' && act.t < act.d * 0.5 && act.t > act.d * 0.2) { var c = C[act.i], k2 = sm((act.t / act.d - 0.2) / 0.3); STK.push({ x: me.x + (c.x - me.x) * (0.55 + 0.45 * k2), y: 0.42 * (1 - k2), z: me.z + (c.z - me.z) * (0.55 + 0.45 * k2), h: 0, n: 1 }); }
    var G = []; if (st === 'place' && (carry > 0 || pal.n > 0 || placed)) for (var i = 0; i < 14; i++) if (!done[i] && !(act && act.i === i && act.k === 'lay')) G.push({ x: C[i].x, z: C[i].z, hot: i === self.spot }); PP.drawCones(STK, G, t); ring.scale.setScalar(1 + Math.sin(t * 5) * 0.05); bay.material.opacity = 0.75 + Math.sin(t * 4) * 0.2;
    stage.signal(flow.sig, t); stage.cull(cam); L.focus(st === 'drive' ? car1.x + 14 : cam.position.x * 0.45 + CL.x * 0.55, st === 'drive' ? 14 : cl(CL.z, 4, 20)); RC.update(flow.cars, cam); self.target = target;
  };
  this.state = function () { return { st: st, t: t, placed: placed, carry: carry, pal: pal && pal.n, car1: car1, car2: car2, me: me, o3: o3, palM: pal, hearts: hearts, target: target, can: can, act: act, spot: self.spot, now: NOW, log: LOG, room: room, folk: folk, done: done }; };
  this.flow = flow; this.stage = stage; this.setYaw = function (y) { yaw = y; I.yaw = 0; };
};
