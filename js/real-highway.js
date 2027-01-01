/* 🛣 실제처럼 근무(v0.10.199) — 「고속도로 사고」를 처음부터 끝까지 직접 한다(소유자 2026-12-26 「고속도로도 만들어줘」).
   순서(소유자 2026-12-26): 최초 순찰차가 먼저 도착해 방패로 선다 → 블랙박스 확인 → 사진 → 옮겨 본다 → **안 될 때만** 라바콘
     → 뒤이어 온 순찰차와 함께(모두 3대) 맨 뒤부터 놓아 2개 차로를 막는다 → 사람은 모두 가드레일 밖 → 견인차가 올 때까지 뒤차를 천천히 보낸다.
   거리와 개수(js/real-hw-flow.js)는 국토교통부 공사장 지침을 바탕으로 한 시안이고, 순찰차 세 대의 역할 나눔은 게임 값이다. */
/* o.night(v0.10.200) — 밤: 차는 적고 빠르다. 2호차 뒤에 불꽃신호기 셋을 먼저 켜고 라바콘을 놓는다(T-Book 「눈·비·안개·야간 시 라바콘 후방에 불꽃신호기 추가 설치」). 불꽃신호기 수와 자리는 게임 값이다. */
TG.HighwayDuty = function (L, ui, o) {
  o = o || {}; var NT = !!o.night;
  var T3 = THREE, HP = Math.PI / 2, self = this, S = L.scene, cam = L.camera, H = NT ? TG.RealHW.night : TG.RealHW, X = Math, stage = new TG.HighwayStage(L), flow = new TG.RealFlow({ seed: ui.seed || 7, max: NT ? 48 : ui.max || 84, def: H }), RC, PP, me, pal, o3, d1, d2, car1, car2, car3, tow, wr = [], t = 0, st = 'intro', stT = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= 6.28319; while (a < -Math.PI) a += 6.28319; return a; }
  function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  var I = this.input = { x: 0, y: 0, gas: 0, brk: 0, yaw: 0, pit: 0 }, C = flow.CONES, N = C.length, MINE = C.filter(function (c) { return c.g === 'me'; }).length, CAP = 8, S1 = H.S1, S2 = H.S2, BAY = [-100, 11.8], ANG = 0.24, TAIL = S1 - 17;
  var hearts = 3, nearT = 0, safe = true, done = [], placed = 0, carry = 0, act = null, can = '', target = null, step = 0, M = null, yaw = HP, shake = 0, handT = 0, hint0 = '';
  self.total = N; self.hw = true; self.night = NT; self.name = NT ? '고속도로 밤 사고' : '고속도로 사고'; self.sub = NT ? '어두운 길, 불꽃신호기부터 켜라' : '못 움직이는 사고차, 뒤차를 막아라'; self.rule = TG.ConeRule.say(H.CARS, H.kmh()) + ' → 라바콘 ' + N + '개'; self.credit = '라바콘 개수는 보유량 × 차 속도, 거리는 국토교통부 공사장 지침을 바탕으로 한 시안 · 도로와 건물은 그림';
  // 「막기 전」 — tools/real-audit-hw.js 를 라바콘 없이 돌린 평균(1분에)
  var B0 = NT ? { hard: 0.3, pass: 18.2, kmh: 68 } : { hard: 2.4, pass: 36.5, kmh: 63 }, FX = [[S1 - 27, 14.65], [S1 - 36, 15.0], [S1 - 45, 15.4]], FL = [], fl = 0, LT = null, FA = null;
  function line1(x) { return 13.75 - 3.25 * cl((x - S1) / 175, 0, 1); }   // 첫 사선(4차로)
  function line2(x) { return 10.5 - 3.5 * cl((x - S2) / 175, 0, 1); }     // 둘째 사선(3차로)

  // ───── 안내 표시 ─────
  function flatM(o) { return new T3.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false }, o)); }
  var bay = (function () { var c = L.canvas(512, 256), g = c.getContext('2d'); g.lineWidth = 14; g.strokeStyle = '#fff'; g.setLineDash([54, 26]); g.strokeRect(14, 14, 484, 228); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(14, 14, 484, 228); g.fillStyle = '#fff'; g.font = '800 92px "Noto Sans KR","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 256, 132);
    var m = new T3.Mesh(new T3.PlaneGeometry(7.4, 2.7), flatM({ map: new T3.CanvasTexture(c), color: 0x9be7ff })); m.rotation.set(-HP, 0, 0); m.position.set(BAY[0], 0.03, BAY[1]); m.visible = false; m.renderOrder = 5; S.add(m); return m; })();
  var ring = (function () { var m = new T3.Mesh(new T3.RingGeometry(0.62, 0.78, 40), flatM({ color: 0xffd34d, opacity: 0.9 })); m.rotation.x = -HP; m.visible = false; S.add(m); return m; })();
  function ringAt(x, z) { ring.visible = true; ring.position.set(x, 0.05, z); target = { x: x, y: 1, z: z }; return X.hypot(me.x - x, me.z - z); }

  // ───── 사고차(js/real-mood.js) ─────
  function wreck(w, front, col, steer) { return TG.RealMood.wreck(L, RC, w, front, col, steer); }
  // 견인차
  function wrecker() {
    var g = TG.vehmesh.build('tow', 0xf2c230).clone(), A = g.attributes.color, c = new T3.Color(), i; for (i = 0; i < A.count; i++) { c.setRGB(A.getX(i), A.getY(i), A.getZ(i)).convertSRGBToLinear(); A.setXYZ(i, c.r, c.g, c.b); }
    var m = new T3.Mesh(g, L.mat({ vertexColors: true, roughness: 0.35, metalness: 0.1 }, { key: 'std' })), G = new T3.Group(), lm = []; m.castShadow = m.receiveShadow = true; G.add(m); [-0.34, 0.34].forEach(function (x) { var b = new T3.Mesh(new T3.BoxGeometry(0.42, 0.12, 0.24), new T3.MeshBasicMaterial({ color: 0xff9a1a, toneMapped: false })); b.position.set(x, 2.02, -0.24); G.add(b); lm.push(b); }); S.add(G); G.visible = false;
    var o = { g: G, x: -400, z: 15.4, y: 0, h: HP, v: 0, len: 5.9, wid: 1.96 }; o.sync = function (tt) { G.position.set(o.x, 0, o.z); G.rotation.y = o.h; lm.forEach(function (b, k) { b.material.color.setHex((tt * 2 + k * 0.5) % 1 < 0.5 ? 0xffb340 : 0x5a3305); }); }; return o;
  }

  this.open = function () {
    return [function () { if (NT) TG.RealMood.set(L, 'night'); L.bake(330, -215, 0); if (NT) { LT = TG.RealMood.lights(L, 90); FL = FX.map(function () { return TG.RealMood.flare(L); }); } }, function () { RC = new TG.RealCars(L, 116); self.RC = RC; car1 = RC.patrol('ioniq'); car2 = RC.patrol('sonata'); car3 = RC.patrol('ioniq'); wr = [wreck(H.wreck[0], true, 0x8f1d1f, 0.62), wreck(H.wreck[1], false, 0xb9bdc1, 0.05)]; tow = wrecker(); },
      function () { PP = new TG.RealPeople(L); self.PP = PP; me = PP.make('officer', { model: 'officer' }); pal = PP.make('officer', { model: 'officerf' }); o3 = PP.make('officer', { model: 'officer_tall' }); d1 = PP.make('civilian', { shirt: 0x39506b, pants: 0x23262c, ph: 0.2 }); d2 = PP.make('civilian', { shirt: 0xc9a26b, pants: 0x3a4a63, female: true, ph: 0.6 }); }, function () { self.reset(); }];
  };

  // ───── 처음부터 ─────
  this.warm = function () { flow.cars.length = 0; flow.warn = 0; flow.closed = 0; flow.shut2 = flow.shut3 = undefined; flow.hotOn = false; flow.hotT = undefined; flow.hots = flow.okHot = flow.miss = 0; flow.hold = null; flow.obstacles = H.solid(); for (var q = 0; q < 62; q += 1 / 12) flow.step(1 / 12); };
  function park(q, x, z, h) { q.x = x; q.z = z; q.h = h === undefined ? HP : h; q.v = 0; q.steer = q.pitch = q.roll = 0; q.brake = false; q.ind = 0; q.hazard = true; q.go = null; }
  this.reset = function () {
    st = 'intro'; stT = 0; t = 0; step = 0; done = C.map(function () { return false; }); placed = 0; carry = 0; act = null; ps = 0; fl = 0; FL.forEach(function (f) { f.hide(); }); if (tool) tool.visible = false; hearts = 3; safe = true; M = null; handT = 0; self.warm(); PP.cones.length = 0; self.top = self.fast = false; self.result = null; target = null; shake = 0;
    park(car1, -2000, 12.25); park(car2, -2000, 12); park(car3, -2000, 12); tow.x = -2000; tow.g.visible = false;
    [me, pal, o3].forEach(function (p) { p.show(false); p.set('idle'); p.v = 0; p.crouch = 0; p.y = 0; p.n = 0; p.job = ''; if (p.R.parts.baton) p.R.parts.baton.visible = false; }); [[d1, 0.2, 15.0, -HP], [d2, 6.6, 15.3, Math.PI]].forEach(function (d) { d[0].show(true); d[0].x = d[1]; d[0].z = d[2]; d[0].h = d[3]; d[0].v = 0; d[0].y = 0; d[0].job = ''; d[0].set('worry'); });
    bay.visible = false; ring.visible = false; I.yaw = I.pit = 0; yaw = HP; ui.say(''); ui.mode('none');
  };
  function clearRoad(a, b, z) { flow.cars.slice().forEach(function (c) { if (!c.w.ramp && c.x > a && c.x < b && c.z > z) flow.remove(c); }); }
  this.start = function () { st = 'drive'; stT = 0; clearRoad(-520, -395, 10.4); park(car1, -455, 12.25); car1.v = 19; car1.hazard = false; bay.visible = true; camK = 0; ui.mode('drive'); ui.toast('제일 먼저 도착했어요. 사고차 뒤에서 막아 서요'); };
  this.skip = function () { if (st === 'intro') self.start(); };

  // ───── 내 순찰차 ─────
  function gapOf(c, x, z) { var dx = x - c.x, dz = z - c.z, a = X.max(0, X.abs(dx * c.fx + dz * c.fz) - c.len / 2), l = X.max(0, X.abs(-dx * c.fz + dz * c.fx) - c.wid / 2); return X.hypot(a, l); }
  function drive(dt) {
    var q = car1, max = 22, a = I.gas ? 2.4 * (1 - q.v / max) : -0.5, ph = wrap(q.h - HP), ahead = 200; if (I.brk) a = -5.4;
    flow.cars.forEach(function (c) { if (c.w.ramp) return; var dx = c.x - q.x, l = X.abs(c.z - q.z); if (dx > 0 && dx < 120 && l < 1.75) ahead = X.min(ahead, dx - 4.8 - (c.v > q.v ? 20 : 0)); }); ahead = X.min(ahead, X.abs(q.z - 12) < 2.1 ? -4.4 - q.x : 200);
    if (ahead < 4 + q.v * q.v / 8 + q.v * 0.4) a = X.min(a, -X.min(6.5, q.v * q.v / (2 * X.max(0.4, ahead - 1.6))) - 0.4); var v0 = q.v; q.v = cl(q.v + a * dt, 0, max); if (!I.gas && !I.brk && q.v < 0.15) q.v = 0;
    var lim = 0.34 / (1 + q.v * 0.22), want = X.abs(I.x) > 0.06 ? -I.x * lim : cl(-ph * 1.4, -lim, lim) * (q.v > 0.4 ? 1 : 0); q.steer += cl(want - q.steer, -1.2 * dt, 1.2 * dt); if (X.abs(ph) > 0.35) q.steer += cl(-X.sign(ph) * 0.2 - q.steer, -2 * dt, 2 * dt);
    roll(q, dt); var hw = 0.97 + X.abs(X.sin(wrap(q.h - HP))) * 2.2; if (q.z + hw > H.RAIL - 0.12) { q.z = H.RAIL - 0.12 - hw; q.h += X.min(0.9 * dt * (1 + q.v), X.max(0, wrap(HP - q.h) * -1)) * -1; if (wrap(q.h - HP) < 0) q.h = HP; } if (q.z < 11.2) q.z = 11.2;
    q.pitch += (cl(-(q.v - v0) / dt * 0.0055, -0.02, 0.032) - q.pitch) * X.min(1, dt * 5); q.brake = I.brk || a < -1; q.ind = 0; q.hazard = q.x > -260;
    flow.cars.forEach(function (c) { if (c.w.ramp) return; if (gapOf(c, q.x + 1.4, q.z) < 0.8 || gapOf(c, q.x - 1.4, q.z) < 0.8) { if (c.v > 3 || q.v > 3) self.fail('다른 차와 닿았어요. 4차로에서 천천히 다가가세요.'); } });
    var ok = X.abs(q.x - BAY[0]) < 9 && X.abs(q.z - BAY[1]) < 1.1 && X.abs(wrap(q.h - HP)) < 0.35; bay.material.color.setHex(ok ? 0x7dff9b : 0x9be7ff); self.okPark = ok; ui.action(ok && q.v < 0.6 ? '비스듬히 세우고 내리기' : ''); target = { x: BAY[0], y: 0.6, z: BAY[1] };
    if (q.x > BAY[0] + 24) { ui.toast('사고차에 너무 가까워요. 다시 할게요'); park(q, -300, 12.25); q.v = 15; clearRoad(-360, -240, 10.4); } else ui.hint(ok ? (q.v < 0.6 ? '좋아요. 방패처럼 세워요' : '이 자리예요. 브레이크!') : q.x < -240 ? '경광등을 켜고 4차로로 다가가요' : '사고차 100m 뒤 파란 칸에 세워요');
  }
  function roll(q, dt) { var fx = X.sin(q.h), fz = X.cos(q.h), rx = q.x + fx * q.axR, rz = q.z + fz * q.axR; rx += fx * q.v * dt; rz += fz * q.v * dt; q.h += q.v / q.wb * X.tan(q.steer) * dt; q.x = rx - X.sin(q.h) * q.axR; q.z = rz - X.cos(q.h) * q.axR; q.spin += q.v * dt; }
  // 다른 순찰차·견인차: 길(z = f(x))을 따라 앞으로만 간다
  function along(q, f, sp, x1, dt, acc) { var d = x1 - q.x, tv = d <= 0.05 ? 0 : X.min(sp, X.sqrt(2 * (acc || 1.6) * d)); q.v += cl(tv - q.v, -4 * dt, 1.8 * dt); if (d <= 0.05) q.v = 0; if (q.v < 0.02 && !tv) { q.v = 0; q.brake = true; return true; } q.x += q.v * dt; var z = f(q.x), z2 = f(q.x + 3); q.h += cl(wrap(X.atan2(3, z2 - z) - q.h), -0.6 * dt, 0.6 * dt); q.steer = cl(wrap(X.atan2(3, f(q.x + 5) - f(q.x + 2)) - q.h) * 1.2, -0.4, 0.4); q.z += cl(z - q.z, -q.v * 0.35 * dt, q.v * 0.35 * dt); q.spin = (q.spin || 0) + q.v * dt; q.brake = tv < q.v - 0.2; return d < 0.3; }

  // ───── 걷기 ─────
  function turn(p, h, dt) { p.h += cl(wrap(h - p.h), -4 * dt, 4 * dt); }
  function ground(p) { var k = X.abs(p.z - H.RAIL); p.y = k < 0.55 ? 0.46 * X.cos(k / 0.55 * HP) : 0; if (p !== me || !act) p.crouch = k < 0.6 ? 0.45 * (1 - k / 0.6) : 0; }   // 가드레일은 넘어간다
  function walkTo(p, x, z, sp, dt) { var dx = x - p.x, dz = z - p.z, d = X.hypot(dx, dz); if (d < 0.12) { p.v = X.max(0, p.v - 6 * dt); if (p.v < 0.05) p.v = 0; ground(p); return true; } var h = X.atan2(dx, dz); p.h += cl(wrap(h - p.h), -5 * dt, 5 * dt); if (X.abs(p.z - H.RAIL) < 0.7) sp = X.min(sp, 0.9); var tv = X.min(sp, d * 2.4 + 0.15) * X.max(0.15, X.cos(wrap(h - p.h))); p.v += (tv - p.v) * X.min(1, dt * 5); var m = X.min(p.v * dt, d); p.x += X.sin(p.h) * m; p.z += X.cos(p.h) * m; ground(p); return false; }
  function solid(nx, nz) { var hit = false; [car1, car2, car3].concat(wr).forEach(function (q) { var dx = nx - q.x, dz = nz - q.z, f = dx * X.sin(q.h) + dz * X.cos(q.h), l = -dx * X.cos(q.h) + dz * X.sin(q.h); if (X.abs(f) < q.len / 2 + 0.28 && X.abs(l) < 1.22) hit = true; }); return hit; }
  function zone() { return st === 'flare' ? [S1 - 60, S1 - 20.5, 14.25, 16.7] : st === 'check' ? [-8, 14, 12.9, 16.6] : [S1 - 10, S2 + 2, 10.15, 16.4]; }
  function walk(dt) {
    if (act) return; var m = X.min(1, X.hypot(I.x, I.y)), sp = 0, Z = zone(); if (m > 0.08) { var h = yaw + I.yaw + X.atan2(-I.x, I.y); me.h += cl(wrap(h - me.h), -7 * dt, 7 * dt); sp = (m > 0.92 ? 3.9 : 0.4 + m * 1.7) * X.max(0.25, X.cos(wrap(h - me.h))) * (carry > 0 ? 0.92 : 1); }
    me.v += (sp - me.v) * X.min(1, dt * 7); if (me.v < 0.03 && !sp) me.v = 0; var nx = me.x + X.sin(me.h) * me.v * dt, nz = me.z + X.cos(me.h) * me.v * dt; if (solid(nx, nz)) { if (!solid(nx, me.z)) nz = me.z; else if (!solid(me.x, nz)) nx = me.x; else { nx = me.x; nz = me.z; } }
    PP.cones.forEach(function (c) { var d = X.hypot(nx - c.x, nz - c.z); if (d < 0.42) { nx = c.x + (nx - c.x) / (d || 1) * 0.42; nz = c.z + (nz - c.z) / (d || 1) * 0.42; } }); me.x = cl(nx, Z[0], Z[1]); me.z = cl(nz, Z[2], Z[3]); me.y = 0; me.crouch = 0; self.stepD = (self.stepD || 0) + me.v * dt; if (self.stepD > (me.v > 2.4 ? 1.1 : 0.72)) { self.stepD = 0; ui.sound('step'); }
  }
  function danger(dt) {
    nearT = X.max(0, nearT - dt); flow.cars.forEach(function (c) { if (c.w.ramp || X.abs(c.x - me.x) > 12 || X.abs(c.z - me.z) > 5) return; var g = gapOf(c, me.x, me.z); if (g < 0.16 && c.v > 0.9) { self.hitBy = [c.k, c.x, c.z, c.v, me.x, me.z]; self.fail('차에 부딪혔어요. 라바콘 안쪽으로만 다니세요.'); } else if (g < 0.75 && c.v > 3.2 && nearT <= 0) { nearT = 3; hearts--; safe = false; ui.flash(); ui.toast('위험해요! 달리는 차와 너무 가까워요'); ui.hearts(hearts); if (hearts <= 0) self.fail('달리는 차와 너무 가까이 다녔어요.'); } });
  }
  this.fail = function (why) { if (st === 'fail' || st === 'end') return; st = 'fail'; stT = 0; ui.mode('none'); ui.action(''); ui.end({ fail: true, why: why }); };

  // ───── 사고차 살피기: 사람 대피 → 블랙박스 → 사진 → 옮겨 보기 ─────
  var CK = [{ k: 'move1', at: [1.6, 15.6], btn: '가드레일 밖으로 모시기', hint: '두 운전자를 먼저 가드레일 밖으로 보내요', d: 1.2 }, { k: 'bb', at: [2.8, 13.45], btn: '블랙박스 확인', hint: '블랙박스가 있는지 봐요', d: 1.9 }, { k: 'photo', at: [-2.4, 14.2], btn: '사진 찍기', hint: '바퀴 자국과 부딪힌 자리를 사진으로 남겨요', d: 1.6 }, { k: 'try', at: [2.8, 13.45], btn: '차 옮겨 보기', hint: '갓길로 옮길 수 있는지 해 봐요', d: 2.4 }];
  function check() {
    var c = CK[step]; if (!c) { ring.visible = false; target = null; ui.hint('못 옮기는 차예요. 라바콘으로 막아요'); ui.action('맨 뒤로 가기'); return 'tail'; } if (act) { ui.hint(''); ui.action(''); return ''; }
    var d = ringAt(c.at[0], c.at[1]); ui.hint(c.hint); ui.action(d < 1.7 ? c.btn : ''); return d < 1.7 ? 'check' : '';
  }

  // ───── 밤: 불꽃신호기(라바콘보다 더 뒤) ─────
  function flaring() {
    var f = FX[fl]; if (!f) { ring.visible = false; target = null; ui.hint('멀리서도 보여요. 이제 라바콘을 놓아요'); ui.action('라바콘 놓으러 가기'); return 'cones'; } if (act) { ui.hint(''); ui.action(''); return ''; }
    var d = ringAt(f[0], f[1]); ui.hint(fl ? '한 자루씩 더 뒤에 켜요' : '밤이라 라바콘 뒤에 불꽃신호기를 먼저 켜요'); ui.action(d < 1.5 ? '불꽃신호기 켜기' : ''); return d < 1.5 ? 'flare' : '';
  }
  function toFlare() {
    st = 'flare'; stT = 0; I.yaw = I.pit = 0; clearRoad(S1 - 90, S1 + 8, 10.4); park(car2, TAIL, 15.45); me.x = S1 - 22; me.z = 15.4; me.h = -HP; me.v = me.y = 0; yaw = -HP; carry = me.n = 0; flow.shut3 = S1 - 50; pal.show(true); pal.x = S1 - 20.2; pal.z = 16.3; pal.h = -HP; pal.n = 0; pal.v = 0; pal.y = 0; pal.job = 'guard'; pal.set('stop'); for (var q = 0; q < 12; q += 1 / 12) { obst(); flow.step(1 / 12); }
    CP.set(me.x + 5, 2, me.z); CL.set(me.x - 6, 1.1, me.z); ui.mode('walk'); ui.toast('2호차가 맨 뒤에 섰어요. 밤에는 불꽃신호기부터 켜요');
  }

  // ───── 라바콘 ─────
  function lay(p, i) { done[i] = true; placed++; PP.cones.push({ x: C[i].x, y: 0, z: C[i].z, h: (i * 1.7) % 1.5 }); flow.closed = placed; p.n = X.max(0, p.n - 1); if (X.hypot(C[i].x - me.x, C[i].z - me.z) < 30) ui.sound('cone'); ui.cones(placed); }
  function mineLeft() { var n = 0, i; for (i = 0; i < MINE; i++) if (!done[i]) n++; return n; }
  function nextOf(a, b) { for (var i = a; i < b; i++) if (!done[i]) return i; return -1; }
  function placing() {
    self.spot = -1; if (!mineLeft()) { ring.visible = false; target = null; ui.hint('4차로를 막았어요. 이제 가드레일 밖으로 나가요'); ui.action('가드레일 밖으로'); return 'papers'; }
    if (!carry) { target = { x: pal.x, y: 1.9, z: pal.z }; if (pal.job !== 'bring') { pal.job = 'bring'; pal.n = X.min(8, mineLeft()); } var nr = X.hypot(me.x - pal.x, me.z - pal.z) < 2.3; ui.hint('김 순경에게 라바콘을 더 받아요'); ui.action(nr ? '라바콘 받기' : ''); return nr ? 'give' : ''; }
    var i = self.spot = nextOf(0, MINE), c = C[i], d = X.hypot(me.x - c.x, me.z - c.z), bad = flow.canPlace(i); target = { x: c.x, y: 0.9, z: c.z }; ring.visible = false; if (d < 1.4 && !bad) { ui.action('여기에 놓기'); ui.hint(placed < 2 ? '갓길 쪽 맨 뒤부터 비스듬히 놓아요' : '조금씩 왼쪽으로, 노란 자리에 놓아요'); return 'lay'; }
    ui.action(''); ui.hint(bad && d < 6 ? '차가 와요. 지나가면 놓아요' : '차가 오는 쪽 맨 뒤부터 차례로 놓아요'); return '';
  }
  function toTail() {   // 2호차가 맨 뒤에 서고, 나는 가드레일 밖으로 걸어와 합류한다(어두워진 사이)
    st = 'place'; stT = 0; I.yaw = I.pit = 0; clearRoad(S1 - 60, S1 + 8, 10.4); park(car2, TAIL, 15.45); me.x = S1 - 6.5; me.z = 13.7; me.h = HP; me.v = me.y = 0; yaw = HP; carry = me.n = CAP; flow.shut3 = NT ? S1 - 50 : S1; pal.show(true); pal.x = S1 - 11.5; pal.z = 13.5; pal.h = -HP; pal.n = 0; pal.v = 0; pal.y = 0; pal.job = 'watch'; for (var q = 0; q < 12; q += 1 / 12) { obst(); flow.step(1 / 12); }
    clearRoad(S1 - 40, S1 + 4, 10.9); CP.set(me.x - 5, 2, me.z); CL.set(me.x + 6, 1.1, me.z); ui.mode('walk'); ui.toast((NT ? '' : '2호차가 맨 뒤에 섰어요. ') + self.rule);
  }
  // ───── 안전한 곳에서 확인(소유자 2026-12-26 「안전한곳으로 이동후 운전면허증 확인 종합보험 가입여부 확인 음주여부 확인도하지」) — 가드레일 밖, 차가 오는 쪽을 보고 선다 ─────
  var PQ = [{ k: 'lic', btn: '운전면허증 확인', hint: '여기는 안전해요. 운전면허증부터 확인해요', d: 2.3, ok: '두 사람 모두 면허증을 확인했어요' }, { k: 'ins', btn: '종합보험 확인', hint: '종합보험에 들었는지 확인해요', d: 2.3, ok: '두 차 모두 종합보험에 들었어요' }, { k: 'alc', btn: '음주 확인', hint: '술을 마셨는지 감지기로 확인해요', d: 3.0, ok: '감지기에 반응이 없어요. 두 사람 모두 마시지 않았어요' }], ps = 0, tool = null, HV = new T3.Vector3();
  function toPapers() {
    st = 'papers'; stT = 0; ps = 0; target = null; ring.visible = false; I.yaw = I.pit = 0; pal.job = 'rest'; carry = me.n = 0; me.crouch = 0; me.x = 2.5; me.z = 19.5; me.y = 0; me.h = -HP; me.v = 0; me.set('idle');
    [[d1, 0.75, 20.05, HP + 0.25], [d2, 0.95, 18.95, HP - 0.25]].forEach(function (d) { d[0].job = 'talk'; d[0].x = d[1]; d[0].z = d[2]; d[0].h = d[3]; d[0].v = 0; d[0].y = 0; d[0].set('idle'); });
    if (!tool) { tool = new T3.Group(); var W = L.mat({ color: 0xf4f6f8, roughness: 0.5 }, { key: 'card' }), B = L.mat({ color: 0x1c2a3c, roughness: 0.4 }, { key: 'sens' }), a = new T3.Mesh(new T3.BoxGeometry(0.004, 0.056, 0.088), W), b = new T3.Mesh(new T3.BoxGeometry(0.006, 0.21, 0.15), W), c = new T3.Mesh(new T3.BoxGeometry(0.17, 0.045, 0.045), B), e = new T3.Mesh(new T3.BoxGeometry(0.012, 0.028, 0.028), new T3.MeshBasicMaterial({ color: 0x35e07a })); e.position.set(0.0, 0.0, 0.029); c.add(e); [a, b, c].forEach(function (m) { m.castShadow = true; tool.add(m); }); tool.kinds = { lic: a, ins: b, alc: c }; L.scene.add(tool); }
    CP.set(4.7, 2.15, 21.1); CL.set(-1.5, 1.1, 18.4); ui.mode('papers'); ui.toast('운전자들이 기다리는 가드레일 밖으로 왔어요');
  }
  function papers(dt) {
    me.v = 0; var q = PQ[ps];
    if (!act) { me.set('idle'); turn(me, -HP, dt); if (tool) tool.visible = false; if (!q) { ui.hint('확인을 마쳤어요. 이제 뒤차를 살펴요'); ui.action('뒤차 살피러 가기'); return 'post'; } ui.hint(q.hint); ui.action(stT > 0.7 ? q.btn : ''); return stT > 0.7 ? 'paper' : ''; }
    ui.hint(''); ui.action(''); act.t += dt; var k = act.t / act.d, who = k < 0.5 ? d1 : d2, h = X.atan2(who.x - me.x, who.z - me.z); turn(me, h, dt); me.set(act.k === 'alc' ? 'point' : 'look');
    var hb = me.B && me.B.RightHand, f = act.k === 'alc' ? 0.15 : 0.09; tool.visible = !!hb && k > 0.12 && k < 0.94; if (hb) { hb.getWorldPosition(HV); tool.position.set(HV.x + X.sin(me.h) * f, HV.y + (act.k === 'alc' ? 0.0 : 0.05), HV.z + X.cos(me.h) * f); } tool.rotation.y = me.h - HP; Object.keys(tool.kinds).forEach(function (n) { tool.kinds[n].visible = n === act.k; });
    if (k >= 1) { ui.toast(q.ok); ui.sound('cone'); ps++; act = null; stT = 0; } return '';
  }
  function toPost() {
    st = 'signal'; stT = 0; self.ready = false; flow.hold = null; handT = 0; me.x = -142; me.z = 18.75; me.y = 0; me.h = -HP + 0.25; me.v = 0; me.n = 0; carry = 0; me.crouch = 0; me.set('rest'); yaw = -HP + 0.12; I.yaw = I.pit = 0; pal.job = 'rest'; target = null; CP.set(me.x + 5, 2.8, me.z + 0.6); CL.set(me.x - 6, 1.2, me.z); if (tool) tool.visible = false; d1.job = d2.job = 'out'; ui.mode('signal'); ui.hand(true); ui.toast('사람은 모두 가드레일 밖에 있어요');
  }
  this.act = function () {
    if (st === 'drive') { if (!(self.okPark && car1.v < 0.6)) return; car1.v = 0; ui.action(''); st = 'wait'; ui.fade(function () { st = 'check'; stT = 0; bay.visible = false; park(car1, BAY[0], 11.35, HP + ANG); flow.warn = 1; clearRoad(-150, 12, 10.2); me.show(true); me.x = -6.5; me.z = 15.6; me.h = HP; me.v = 0; yaw = HP; I.yaw = I.pit = 0; CP.set(-12, 2.2, 16.2); CL.set(0, 1.1, 14); ui.mode('walk'); }); return; }
    if (st === 'signal') { if (!self.ready) self.fast = !self.fast; return; } if (act || (st !== 'check' && st !== 'place' && st !== 'papers' && st !== 'flare')) return;
    if (can === 'check') act = { k: CK[step].k, t: 0, d: CK[step].d }; else if (can === 'tail' || can === 'cones') { var nx = can === 'tail' && NT ? toFlare : toTail; st = 'wait'; ui.action(''); ui.hint(''); ui.fade(nx); } else if (can === 'flare') act = { k: 'flare', t: 0, d: 1.9 }; else if (can === 'papers') { st = 'wait'; ui.action(''); ui.hint(''); ui.fade(toPapers); } else if (can === 'paper') act = { k: PQ[ps].k, t: 0, d: PQ[ps].d }; else if (can === 'post') { st = 'wait'; ui.action(''); ui.hint(''); ui.fade(toPost); } else if (can === 'give') act = { k: 'give', t: 0, d: 0.7 }; else if (can === 'lay') act = { k: 'lay', t: 0, d: 0.85, i: self.spot };
  };
  function acting(dt) {
    shake = 0; if (!act) return; act.t += dt; var k = act.t / act.d; me.v = 0; function at(x, z) { turn(me, X.atan2(x - me.x, z - me.z), dt); }
    if (act.k === 'move1') { at(d1.x, d1.z); me.set('point'); if (k >= 1) { d1.job = d2.job = 'out'; step++; act = null; ui.toast('여기는 위험해요. 가드레일 밖에서 기다려 주세요'); } }
    else if (act.k === 'bb') { at(wr[0].x + 0.4, wr[0].z); me.set('look'); if (k >= 1) { step++; act = null; ui.toast('블랙박스가 있어요. 영상을 확인했어요'); } }
    else if (act.k === 'photo') { at(wr[0].x + 1.4, wr[0].z); me.set('photo'); if (k > 0.6 && !act.shot) { act.shot = true; ui.snap ? ui.snap() : 0; ui.sound('cone'); } if (k >= 1) { step++; act = null; ui.toast('사진을 남겼어요. 이제 바로 옮겨 봐요'); } }
    else if (act.k === 'try') { at(wr[0].x, wr[0].z); me.set('push'); shake = X.sin(Math.PI * cl(k, 0, 1)); if (k >= 1) { step++; act = null; shake = 0; ui.toast('앞바퀴가 꺾여 굴러가지 않아요. 이럴 때만 라바콘으로 막아요'); } }
    else if (act.k === 'flare') { var fq = FX[fl]; at(fq[0], fq[1]); me.crouch = X.sin(Math.PI * cl(k, 0, 1)); if (k > 0.55 && !act.lit) { act.lit = true; FL[fl].set(fq[0], fq[1]); ui.sound('cone'); } if (k >= 1) { fl++; act = null; me.crouch = 0; if (fl === FX.length) ui.toast('불꽃신호기 셋을 켰어요'); } }
    else if (act.k === 'give') { at(pal.x, pal.z); if (k >= 1) { carry = me.n = pal.n; pal.n = 0; pal.job = 'watch'; act = null; ui.sound('cone'); } }
    else { var c = C[act.i]; at(c.x, c.z); me.crouch = X.sin(Math.PI * cl(k, 0, 1)); if (k > 0.5 && !done[act.i]) { lay(me, act.i); carry = me.n; } if (k >= 1) { act = null; me.crouch = 0; } }
  }

  function helpers(dt) {
    // 운전자: 가드레일 밖으로
    [[d1, -2.6, 19.2], [d2, 0.6, 19.5]].forEach(function (d, i) { var p = d[0]; if (p.job !== 'out') { p.v = 0; return; } p.wait = (p.wait || 0) + dt; if (p.wait < i * 0.8) return; p.set('idle'); if (walkTo(p, d[1], d[2], 1.35, dt)) { turn(p, Math.PI + 0.3, dt); p.set(i ? 'idle' : 'worry'); } });
    if (st !== 'place' && st !== 'signal' && st !== 'end' && st !== 'papers') return;
    // 2호차: 라바콘을 놓는 사람 17m 뒤를 천천히 따라가며 막아 준다
    var x2 = X.min(S2 - 17, X.max(TAIL, (mineLeft() ? me.x : 1e9) - 17)); if (st === 'place') x2 = X.min(x2, (pal.job === 'rest' ? 1e9 : pal.x) - 6); along(car2, function (x) { return line1(x) + 1.75; }, 4.2, x2, dt);
    // 김 순경: 뒤에서 오는 차를 보며 따라간다 → 라바콘이 떨어지면 가져다준다
    if (pal.job === 'watch') { var px = me.x - 6.5; if (px > pal.x + 1.2 || pal.mv) { pal.mv = px > pal.x + 0.2; pal.set('idle'); walkTo(pal, px, line1(px) + 1.5, 3.7, dt); } else { pal.v = X.max(0, pal.v - 5 * dt); turn(pal, -HP - 0.5, dt); pal.set('stop'); ground(pal); } }
    else if (pal.job === 'bring') { if (walkTo(pal, me.x - 1.4, me.z + 0.5, 3.7, dt)) turn(pal, HP, dt); pal.set('carry'); }
    else if (pal.job === 'rest') { if (walkTo(pal, S2 - 12, 18.7, 1.7, dt)) { turn(pal, -HP, dt); pal.set('radio'); } else pal.set('idle'); }
    // 3호차: 갓길로 와서 둘째 사선 자리에 선다
    if (car3.go === null && (placed > 2 || st !== 'place') && car2.z < 14.85) { car3.go = 'come'; car3.x = -760; car3.z = 15.75; car3.v = 15; car3.h = HP; car3.hazard = true; flow.shut2 = S2; }
    if (car3.go === 'come') { var stop3 = S2 + 6, near = [me, pal].some(function (p) { return p.g.visible && p.z > 14.3 && p.z < 17 && p.x > car3.x && p.x - car3.x < 26; }); if (along(car3, function (x) { return x < S2 - 36 ? 15.75 : 15.75 - 3.5 * sm((x - S2 + 36) / 36); }, near ? 0 : 13, near ? car3.x : stop3, dt, 1.9) && !near) { car3.go = 'lay'; o3.show(true); o3.x = car3.x + 3.4; o3.z = car3.z + 1.3; o3.h = HP; o3.v = 0; o3.y = 0; o3.n = 8; o3.k = -1; o3.job = 'lay'; if (st === 'place') ui.toast('3호차도 왔어요. 3차로는 이 순경이 막아요'); } }
    if (car3.go === 'lay' || car3.go === 'park') { var last = nextOf(MINE, N) < 0; along(car3, function (x) { return x < S2 ? 12.25 : line2(x) + 1.75; }, 2.7, X.min(-125, last ? -125 : o3.x - 9), dt); }
    if (o3.job === 'lay') {
      if (o3.k >= 0) { o3.at0 += dt; turn(o3, X.atan2(C[o3.k].x - o3.x, C[o3.k].z - o3.z), dt); o3.crouch = X.sin(Math.PI * cl(o3.at0 / 1.0, 0, 1)); o3.v = 0; if (o3.at0 > 0.5 && !done[o3.k]) lay(o3, o3.k); if (o3.at0 >= 1.0) { o3.crouch = 0; o3.k = -1; if (o3.n < 1) o3.n = 8; } return; }
      var i = nextOf(MINE, N); if (i < 0) { o3.job = 'rest'; return; } o3.set('carry'); if (walkTo(o3, C[i].x - 0.5, C[i].z + 0.5, 2.7, dt)) { turn(o3, HP, dt); if (!flow.canPlace(i)) { o3.k = i; o3.at0 = 0; } }
    } else if (o3.job === 'rest') { if (walkTo(o3, -13.5, 19.1, 1.9, dt)) { turn(o3, Math.PI, dt); o3.set('radio'); } else o3.set('idle'); }
  }

  // ───── 천천히 신호 ─────
  this.hand = function (go) { if (st !== 'signal') return; if (go) { flow.hold = null; handT = 0; me.set('rest'); } else { flow.hold = 'slow'; handT = 6; me.set('slow'); ui.sound('whistle1'); } ui.hand(go); };
  function signal(dt) {
    me.v = 0; turn(me, -HP - 0.35, dt); if (handT > 0) { handT -= dt; if (handT <= 0) self.hand(true); }
    if (!self.ready) { if (placed < N || (o3.job === 'rest' && o3.z < 17.8)) { ui.hint(placed < N ? '이 순경이 3차로를 막고 있어요' : '이 순경도 가드레일 밖으로 나와요'); ui.action(self.fast ? '보통 빠르기' : '시간 빨리 넘기기'); return; } self.ready = true; self.fast = false; ui.action(''); M = H.meter(flow); flow.hotOn = true; flow.hotT = 5; ui.toast('2개 차로를 다 막았어요. 견인차가 올 때까지 지켜요'); }
    M.step(dt); var h = null; flow.cars.forEach(function (c) { if (c.hot === 1 && c.x < -60 && c.x > S1 - 170 && (!h || c.x > h.x)) h = c; }); target = h ? { x: h.x, y: 1.7, z: h.z } : null; self.hotCar = h;
    ui.hint(h ? (h.x > S1 - 60 ? '빠른 차예요! 천천히 신호를 보내요' : '빠른 차가 와요. 준비해요') : flow.hold ? '잘했어요. 차들이 늦추고 있어요' : '오는 차를 지켜봐요'); var nHot = (flow.okHot || 0) + (flow.miss || 0); if (nHot >= 4 && !h) self.finish();
  }
  this.finish = function () {
    st = 'end'; stT = 0; self.fast = false; flow.hotOn = false; flow.hold = null; me.set('rest'); target = null; var o = M.out(), ok = flow.okHot || 0, all = X.max(1, ok + (flow.miss || 0)), a = ok >= all - 1, b = NT ? o.kmh < B0.kmh - 8 : o.hard < B0.hard * 0.75, f1 = function (v) { return (X.round(v * 10) / 10).toString(); }; tow.g.visible = true; tow.x = -122; tow.z = 15.75; tow.h = HP; tow.v = 14;
    self.result = { hw: true, star: X.max(1, (a ? 1 : 0) + (b ? 1 : 0) + (safe ? 1 : 0)), safe: safe, hearts: hearts, raw: o, msg: !a ? '빠른 차를 놓쳤어요. 멀리 있을 때부터 신호를 보내 보세요.' : '뒤차들이 멀리서부터 늦추고 차로를 옮겼어요. 견인차가 올 때까지 그대로 막아 둬요.', table: [['사고 옆을 지나는 빠르기', X.round(B0.kmh) + 'km', X.round(o.kmh) + 'km'], ['급하게 줄인 차(1분)', f1(B0.hard) + '대', f1(o.hard) + '대', o.hard >= B0.hard], ['지나간 차(1분)', X.round(B0.pass) + '대', X.round(o.pass) + '대', o.pass < B0.pass], ['늦춘 빠른 차', '–', ok + ' / ' + all + '대']], note: (NT ? '불꽃신호기 3개와 ' : '') + '라바콘 ' + N + '개(가진 ' + TG.ConeRule.stock(H.CARS) + '개 × 시속 ' + H.kmh() + 'km ÷ ' + TG.ConeRule.full + '), 맨 뒤에서 사고차까지 480m. 거리는 국토교통부 공사장 지침(시속 80km)을 바탕으로 한 시안이에요.' };
    var bk = NT ? 'real_best_highway_night' : 'real_best_highway'; if (self.result.star > TG.save.get(bk, 0)) TG.save.set(bk, self.result.star); ui.mode('none'); ui.action(''); ui.hint(''); ui.end(self.result, 5200);
  };

  // ───── 카메라 ─────
  var CP = new T3.Vector3(0, 30, 60), CL = new T3.Vector3(), camK = 0, P = new T3.Vector3(), Q = new T3.Vector3(), lift = 0;
  function lerp3(o, v, k) { o.x += (v.x - o.x) * k; o.y += (v.y - o.y) * k; o.z += (v.z - o.z) * k; }
  function camera(dt) {
    var por = cam.aspect < 0.8, fov, k; if (st === 'intro') { var u = sm(stT / 9.4); P.set(-122 + 104 * u, 15 - 11.4 * u, 21.5 + 1.5 * u); Q.set(-30 + 34 * u, 0.4 + 0.4 * u, 8.5 + 3.4 * u); CP.copy(P); CL.copy(Q); fov = por ? 66 : 44; }
    else if (st === 'end' || st === 'fail') { if (st === 'end') { P.set(-31 + stT * 0.5, 6.4, 23.5); Q.set(-3, 0.6, 12); if (stT < 0.05) { CP.copy(P); CL.copy(Q); } } else { P.set(me.x - 14, 9, me.z + 12); Q.set(me.x, 0.5, me.z); } k = 1 - X.exp(-dt * 1.4); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 66 : 46; }
    else if (self.top) { var fx = st === 'drive' ? car1.x : me.x, back = st === 'signal' ? -1 : 1; P.set(fx - 34 * back, 34, 12); Q.set(fx + 16 * back, 0, 8); k = 1 - X.exp(-dt * 4); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 60 : 48; }
    else if (st === 'drive' || (st === 'wait' && !me.g.visible)) { var q = car1, y = q.h - wrap(q.h - HP) * 0.25 + I.yaw, D1 = por ? 8.6 : 7.1; P.set(q.x - X.sin(y) * D1, 2.6 + I.pit * 3, q.z - X.cos(y) * D1); Q.set(q.x + X.sin(y) * 7, 1.05, q.z + X.cos(y) * 7); k = 1 - X.exp(-dt * (3 + 22 * camK)); if (camK < 0.01) { CP.copy(P); CL.copy(Q); } camK = X.min(1, camK + dt * 0.8); lerp3(CP, P, k); lerp3(CL, Q, k); fov = (por ? 66 : 50) + q.v * 0.35; if (!I.drag) I.yaw *= X.exp(-dt * 1.2); }
    else if (st === 'papers' || (st === 'wait' && ps > 0 && ps >= PQ.length && me.x > 0)) { var kq = act && act.k ? 1 : 0; P.set((por ? 6.4 : 4.75) - kq * 0.35, por ? 2.3 : 2.12, por ? 22.6 : 21.1); Q.set(por ? 0.2 : -1.2, por ? 0.95 : 1.05, por ? 19.25 : 18.7); k = 1 - X.exp(-dt * 2.5); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 66 : 50; }
    else if (act && /bb|photo|try/.test(act.k)) { var side = act.k === 'photo'; if (side) { P.set(8.6, 1.75, 16.9); Q.set(3.9, 0.62, 11.6); } else { P.set(-1.8, 2.1, 17.0); Q.set(3.0, 0.75, 12.0); } k = 1 - X.exp(-dt * 3.5); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 66 : 50; }   // 사고차를 옆에서 가까이 보여 준다
    else {
      var y2 = yaw + I.yaw, sig = st === 'signal', D2 = sig ? (por ? 5.6 : 4.8) : (por ? 4.6 : 3.9), sx = X.cos(y2) * -0.55 * (sig ? -1 : 1), sz = X.sin(y2) * 0.55 * (sig ? -1 : 1), up = 0; P.set(me.x - X.sin(y2) * D2 + sx, me.y + 1.95 + (sig ? 2.1 : 0) + I.pit * 2.4, me.z - X.cos(y2) * D2 + sz);
      [car1, car2, car3].concat(wr).forEach(function (q) { if (X.hypot(P.x - q.x, P.z - q.z) < 2.9) up = X.max(up, 1.3); }); flow.cars.forEach(function (c) { if (!c.w.ramp && X.abs(c.x - P.x) < 8 && gapOf(c, P.x, P.z) < 0.5) up = X.max(up, 1.5); }); lift += (up - lift) * X.min(1, dt * 4); P.y += lift; Q.set(me.x + X.sin(y2) * 6 + sx, me.y + 1.15 - I.pit * 1.4, me.z + X.cos(y2) * 6 + sz); if (sig) { Q.z -= 3.0; Q.y += 0.5; } k = 1 - X.exp(-dt * 9); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 64 : 52;
      if (!I.drag && (st === 'place' || st === 'check' || st === 'flare') && me.v > 0.4 && !act) { var df = wrap(me.h - y2); if (X.abs(df) < 2.3) I.yaw += df * X.min(1, dt * 0.55); }
    }
    cam.position.copy(CP); cam.lookAt(CL); if (X.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (st === 'intro' ? 1 : X.min(1, dt * 4)); cam.updateProjectionMatrix(); }
  }
  this.camPos = CP;

  // ───── 한 장면 ─────
  var WS = H.solid();
  function obst() { var O = WS.concat(PP.cones.map(function (c) { return { x: c.x, z: c.z, r: 0.2, v: 0 }; })); [car1, car2, car3].forEach(function (q) { if (q.x > -900) [-1.6, 0, 1.6].forEach(function (a) { O.push({ x: q.x + X.sin(q.h) * a, z: q.z + X.cos(q.h) * a, r: 0.95, v: q.v }); }); }); [me, pal, o3].forEach(function (p) { if (p.g.visible && p.z < 14.6) O.push({ x: p.x, z: p.z, r: 0.35, person: true, v: 0 }); }); flow.obstacles = O; }
  this.step = function (dt) {
    t += dt; stT += dt; if (st === 'intro' && stT > 9.2) self.start(); if (st === 'fail') dt = 0; if (dt > 0) {
      if (st === 'drive') drive(dt); else if (st === 'check' || st === 'place' || st === 'flare') { can = st === 'check' ? check() : st === 'flare' ? flaring() : placing(); walk(dt); acting(dt); } else if (st === 'papers') can = papers(dt); else if (st === 'signal') signal(dt);
      helpers(dt); if (st === 'place' || st === 'check' || st === 'flare') danger(dt); if (st === 'end') { along(tow, function (x) { return x < -58 ? 15.75 : 15.75 - 3.3 * sm((x + 58) / 34); }, 12, -7.2, dt, 1.5); }
      obst(); flow.step(dt); if ((st === 'place' || st === 'check' || st === 'flare') && !(act && /move1|bb|photo|try/.test(act.k))) me.set(carry > 0 && !(act && act.k === 'lay' && act.t > act.d * 0.4) ? 'carry' : 'idle');
    }
    camera(X.max(dt, st === 'fail' ? 1 / 60 : 0)); if (me.R.parts.baton) me.R.parts.baton.visible = st === 'signal'; [pal, o3].forEach(function (p) { p.hid = X.hypot(p.x - cam.position.x, p.z - cam.position.z) < 2.4; });
    car1.sync(t); car2.sync(t + 0.21); car3.sync(t + 0.37); tow.sync(t); wr.forEach(function (w, i) { w.sync(t, i ? 0 : shake); }); PP.update(dt, t, cam);
    var K = [], G = []; [[me, me.n], [pal, pal.n], [o3, o3.n]].forEach(function (e) { var p = e[0]; if (!p.g.visible || p.hid || !(e[1] > 0) || p.act !== 'carry') return; K.push({ x: p.x + X.sin(p.h) * 0.37, y: p.y + 0.66 - (p.crouch || 0) * 0.42, z: p.z + X.cos(p.h) * 0.37, h: p.h, tx: 0.10, n: X.min(8, e[1]) }); });
    if (act && act.k === 'lay' && act.t < act.d * 0.5 && act.t > act.d * 0.2) { var c = C[act.i], k2 = sm((act.t / act.d - 0.2) / 0.3); K.push({ x: me.x + (c.x - me.x) * (0.55 + 0.45 * k2), y: 0.42 * (1 - k2), z: me.z + (c.z - me.z) * (0.55 + 0.45 * k2), h: 0, n: 1 }); }
    if (st === 'place') for (var i = 0; i < MINE; i++) if (!done[i] && !(act && act.i === i)) G.push({ x: C[i].x, z: C[i].z, hot: i === self.spot }); PP.drawCones(K, G, t); ring.scale.setScalar(1 + X.sin(t * 5) * 0.05); bay.material.opacity = 0.75 + X.sin(t * 4) * 0.2; stage.cull(cam);
    if (st === 'drive') L.focus(car1.x + 16, car1.z - 4); else L.focus(cam.position.x * 0.45 + CL.x * 0.55, cam.position.z * 0.45 + CL.z * 0.55); RC.update(flow.cars, cam); if (LT) { LT.update(flow.cars.concat([car1, car2, car3].filter(function (q) { return q.x > -900; }), tow.g.visible ? [tow] : [])); FL.forEach(function (f, i) { f.update(t + i * 1.7); }); } self.target = target;
  };
  this.state = function () { return { st: st, t: t, placed: placed, carry: carry, pal: pal && pal.n, car1: car1, car2: car2, car3: car3, tow: tow, me: me, o3: o3, palM: pal, d1: d1, d2: d2, hearts: hearts, target: target, can: can, act: act, spot: self.spot, step: step, done: done, hot: self.hotCar }; };
  this.flow = flow; this.stage = stage; this.setYaw = function (y) { yaw = y; I.yaw = 0; };
};
