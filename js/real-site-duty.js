/* 🚧 실제처럼 근무(v0.10.198) — 유입 조절 나머지 자리를 직접 하는 근무: 반포대교 쪽(north) · 백화점 앞(store) · 고속터미널사거리(terminal).
   ① 순찰차를 길 오른쪽 끝에 세운다 → ② 트렁크에서 라바콘을 꺼내 차가 선 틈에 들어간다 → ③ 동료가 뒤에서 차를 세워 두는 동안 라바콘을 놓는다
   → ④ 자리에 서서 손으로 세우고 보낸다(신호 두 바퀴) → ⑤ 그 자리에서 센 값으로 전과 뒤를 견준다.
   자리마다 다른 값(라바콘 자리·서는 자리·세는 것·글)은 js/real-sites.js 의 duty 칸. 순찰차·경찰관 자리와 역할 나눔은 게임 값(실제와 다를 수 있음).
   좌표: a = 그 접근로가 나아가는 쪽으로 m · l = 오른쪽으로 m (교차로 중심이 0). */
TG.SiteDuty = function (L, ui, site) {
  var T3 = THREE, HP = Math.PI / 2, self = this, S = L.scene, cam = L.camera, SITE = TG.RealSites[site], D = SITE.duty, F = D.f, R = [-F[1], F[0]], HF = Math.atan2(F[0], F[1]);
  var stage = new TG.RealStage(L, SITE.stage, SITE.entry), flow = new TG.RealFlow({ seed: ui.seed || 7, max: ui.max || 84, site: site }), RC, PP, me, pal, o3, car1, car2, t = 0, st = 'intro', stT = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function wrap(a) { while (a > Math.PI) a -= 6.28319; while (a < -Math.PI) a += 6.28319; return a; }
  function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  function A(o) { return o.x * F[0] + o.z * F[1]; }
  function Lt(o) { return o.x * R[0] + o.z * R[1]; }
  function W(a, l) { return { x: F[0] * a + R[0] * l, z: F[1] * a + R[1] * l }; }
  function put(o, a, l) { var p = W(a, l); o.x = p.x; o.z = p.z; }
  var I = this.input = { x: 0, y: 0, gas: 0, brk: 0, yaw: 0, pit: 0 }, C = flow.CONES, N = C.length, mineN = C.filter(function (c) { return c.g === 'me'; }).length, CAP = Math.min(8, mineN);
  var ST0 = SITE.start, NOW = null, lastSig = '', b0 = null, hearts = 3, nearT = 0, safe = true, done = [], placed = 0, carry = 0, act = null, can = '', target = null, room = 0, GT = SITE.gate, want = false;   // GT = 덜 몰리면 걷는 가로 라바콘(백화점 앞)
  self.site = site; self.total = N; self.arm = D.arm; self.text = D.text; self.hands = D.hands;

  // ───── 신호 한 바퀴마다 세기 ─────
  function sums() { return D.rows.map(function (r) { var n = 0; for (var k in flow.stat.by) if (r.re.test(k)) n += flow.stat.by[k]; return n; }); }
  function tally() {
    var s = flow.sig[D.mark], go = /^green/.test(s) && !/^green/.test(lastSig); lastSig = s; if (!go) return false; var o = sums(), k = 0;
    if (b0) { flow.cars.forEach(function (c) { if (D.stuck(c)) k++; }); NOW.n++; NOW.stuck += k; o.forEach(function (v, i) { NOW.rows[i] += v - b0[i]; }); } b0 = o; return true;
  }
  this.warm = function () { flow.load(ST0.cars, ST0.clock); for (var q = 0; q < 3; q += 1 / 15) flow.step(1 / 15); };

  // ───── 안내 표시(바닥 네모 · 동그라미) ─────
  var bay = (function () { var c = L.canvas(512, 256), g = c.getContext('2d'); g.lineWidth = 14; g.strokeStyle = '#fff'; g.setLineDash([54, 26]); g.strokeRect(14, 14, 484, 228); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(14, 14, 484, 228); g.fillStyle = '#fff'; g.font = '800 92px "Noto Sans KR","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 256, 132);
    var m = new T3.Mesh(new T3.PlaneGeometry(6.2, 2.3), new T3.MeshBasicMaterial({ map: new T3.CanvasTexture(c), color: 0x9be7ff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false })), p = W(D.bay[0], D.bay[1]); m.rotation.set(-HP, 0, HF - HP); m.position.set(p.x, 0.03, p.z); m.visible = false; m.renderOrder = 5; S.add(m); return m; })();
  var ring = (function () { var m = new T3.Mesh(new T3.RingGeometry(0.62, 0.78, 40), new T3.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false, toneMapped: false })); m.rotation.x = -HP; m.visible = false; S.add(m); return m; })();
  function ringAt(a, l, y) { var p = W(a, l); ring.visible = true; ring.position.set(p.x, y || 0.05, p.z); target = { x: p.x, y: 1, z: p.z }; return Math.hypot(me.x - p.x, me.z - p.z); }

  this.open = function () {
    return [function () { L.bake(150, 0, 0); }, function () { RC = new TG.RealCars(L, 116); self.RC = RC; car1 = RC.patrol('ioniq'); car2 = RC.patrol('sonata'); }, function () { PP = new TG.RealPeople(L); self.PP = PP; me = PP.make('officer', { model: 'officer' }); pal = PP.make('officer', { model: 'officerf' }); o3 = PP.make('officer', { model: 'officer_tall' }); crowd(); }, function () { self.reset(); }];
  };

  // ───── 건너는 사람 · 보도를 걷는 사람 ─────
  var folk = [], LEG = SITE.legs || { WE: { ax: 'z', at: -24.2, lo: -22.2, hi: 22.2, len: 40.6, curb: 20.4 }, S: { ax: 'x', at: 23.9, lo: -21.6, hi: 21.0, len: 37.4, curb: 18.6 } };
  function crowd() {
    var SH = [0xdfe5ea, 0x39506b, 0x8b3a3f, 0x5f7f6a, 0xc9a26b, 0x2d2f34, 0x9fb7cf, 0xe7ddd0], PT = [0x23262c, 0x3a4a63, 0x6b6257, 0x2b3140], n = L.q === 'low' ? 5 : L.q === 'mid' ? 8 : 12, r = TG.makeRNG(77), K = Object.keys(LEG);
    for (var i = 0; i < n; i++) { var p = PP.make('civilian', { shirt: SH[i % 8], pants: PT[i % 4], female: i % 2 === 1, ph: r() }); p.sp = 1.2 + r() * 0.3; p.kind2 = i % 3 === 2 ? 'walk' : 'cross';
      if (p.kind2 === 'walk') { p.a = D.path[0] + r() * (D.path[1] - D.path[0]); p.l = D.path[2] + r() * 1.4; p.dir = r() < 0.5 ? 1 : -1; put(p, p.a, p.l); } else { p.leg = K[i % K.length]; p.side = r() < 0.5 ? 1 : -1; p.lane = (r() - 0.5) * 3.2; corner(p); } folk.push(p); }
  }
  function corner(p) { var g = LEG[p.leg], w = g.at + p.lane * 0.65, v = stage.stand(g.ax, w, p.side); p.len = Math.abs(v - stage.stand(g.ax, w, -p.side)); if (g.ax === 'z') { p.x = w; p.z = v; p.h = p.side > 0 ? Math.PI : 0; } else { p.x = v; p.z = w; p.h = p.side > 0 ? -HP : HP; } p.on = false; p.y = stage.floorAt(p.x, p.z); p.v = 0; }   // 둥근 모퉁이에서도 연석 안쪽 보도에 선다(v0.10.212)
  function folks(dt) {
    var Q = flow.walkers; Q.length = 0; folk.forEach(function (p) {
      if (p.kind2 === 'walk') { p.v = p.sp; p.a += p.dir * p.v * dt; p.h = p.dir > 0 ? HF : HF + Math.PI; p.y = 0.15; if (p.a > D.path[1]) p.dir = -1; if (p.a < D.path[0]) p.dir = 1; put(p, p.a, p.l); return; }
      var g = LEG[p.leg], go = flow.sig.walk === p.leg && flow.sig.walkLeft > p.len / 1.72 + 0.5;
      if (!p.on) { p.v = 0; if (go) { if (!p.wait) p.wait = 0.4 + Math.abs(p.lane) * 0.5; p.wait -= dt; if (p.wait <= 0) { p.on = true; p.wait = 0; p.cv = cl(p.len / Math.max(8, flow.sig.walkLeft - 1.6), 1.2, 1.78); p.run = 0; } } else p.wait = 0; return; }
      p.v += (p.cv - p.v) * Math.min(1, dt * 3); p.run += p.v * dt; var d = -p.side; if (g.ax === 'z') p.z += d * p.v * dt; else p.x += d * p.v * dt; var zz = g.ax === 'z'; p.y += (Math.max(stage.floorAt(p.x, p.z), stage.floorAt(p.x + (zz ? 0 : d * 0.28), p.z + (zz ? d * 0.28 : 0))) - p.y) * (1 - Math.exp(-dt * 14));   /* 연석은 한 걸음 앞에서 미리 오른다 */ Q.push({ x: p.x, z: p.z, vx: g.ax === 'z' ? 0 : d * p.v, vz: g.ax === 'z' ? d * p.v : 0, r: 0.35, person: true });
      if (p.run >= p.len) { p.side = -p.side; corner(p); }
    });
  }

  // ───── 처음부터 ─────
  this.reset = function () {
    st = 'intro'; stT = 0; t = 0; done = C.map(function () { return false; }); placed = 0; carry = 0; act = null; hearts = 3; safe = true; NOW = { n: 0, stuck: 0, rows: D.rows.map(function () { return 0; }) }; b0 = null; flow.hold = null; flow.closed = 0; flow.obstacles.length = 0; self.warm(); PP.cones.length = 0; self.top = self.fast = false; self.result = null; target = null;
    clearLane(); var q = car1; put(q, D.from[0], D.from[1]); q.h = HF; q.v = 8; q.spin = 0; q.steer = 0; q.hazard = false; q.ind = 0; q.bar_on = true; q = car2; put(q, -400, D.bay[1]); q.h = HF; q.v = 0; q.hazard = false; q.ind = 0;
    [me, pal, o3].forEach(function (p) { p.show(false); p.set('idle'); p.v = 0; p.crouch = 0; p.y = 0; p.n = 0; p.job = ''; }); bay.visible = false; ring.visible = false; I.yaw = 0; I.pit = 0; yaw = HF; ui.say(''); ui.mode('none');
  };
  function clearLane() { flow.cars.slice().forEach(function (c) { var a = A(c), l = Lt(c); if (l > D.from[1] - 1.9 && a > D.from[0] - 14 && a < D.bay[0] + 6) flow.remove(c); }); }
  this.start = function () { st = 'drive'; stT = 0; clearLane(); bay.visible = true; camK = 0; ui.mode('drive'); };
  this.skip = function () { if (st === 'intro') self.start(); };

  // ───── 내 순찰차 ─────
  function gapOf(c, x, z) { var dx = x - c.x, dz = z - c.z, a = Math.max(0, Math.abs(dx * c.fx + dz * c.fz) - c.len / 2), l = Math.max(0, Math.abs(-dx * c.fz + dz * c.fx) - c.wid / 2); return Math.hypot(a, l); }
  function drive(dt) {
    var q = car1, max = 10, a = I.gas ? 2.6 * (1 - q.v / max) : -0.55, ahead = 99, ph = wrap(q.h - HF); if (I.brk) a = -5.2;
    flow.cars.forEach(function (c) { if (c.w.ramp) return; var dx = c.x - q.x, dz = c.z - q.z, f = dx * Math.sin(q.h) + dz * Math.cos(q.h), l = Math.abs(-dx * Math.cos(q.h) + dz * Math.sin(q.h)); if (f > 0 && f < 40 && l < (c.wid + q.wid) / 2 + 0.15) ahead = Math.min(ahead, f - (c.len + q.len) / 2); });
    if (ahead < 3 + q.v * q.v / 7 + q.v * 0.5) a = Math.min(a, -Math.min(6.5, q.v * q.v / (2 * Math.max(0.4, ahead - 1.6))) - 0.6); q.v = cl(q.v + a * dt, 0, max); if (!I.gas && !I.brk && q.v < 0.15) q.v = 0;
    var lim = 0.5 / (1 + q.v * 0.12), want = Math.abs(I.x) > 0.06 ? -I.x * lim : cl(-ph * 1.4, -lim, lim) * (q.v > 0.4 ? 1 : 0); q.steer += cl(want - q.steer, -1.5 * dt, 1.5 * dt); if (Math.abs(ph) > 0.55) q.steer += cl(-Math.sign(ph) * 0.3 - q.steer, -2 * dt, 2 * dt);
    var fx = Math.sin(q.h), fz = Math.cos(q.h), rx = q.x + fx * q.axR, rz = q.z + fz * q.axR, h0 = q.h; rx += fx * q.v * dt; rz += fz * q.v * dt; q.h += q.v / q.wb * Math.tan(q.steer) * dt; q.x = rx - Math.sin(q.h) * q.axR; q.z = rz - Math.cos(q.h) * q.axR; q.spin += q.v * dt;
    var la = A(q), ll = Lt(q), e = D.curb - 0.08, hw = 0.97 + Math.abs(Math.sin(wrap(q.h - HF))) * 2.2; if (ll + hw > e) { ll = e - hw; put(q, la, ll); ph = wrap(q.h - HF); if (ph < -0.02) q.h += Math.min(0.9 * dt * (1 + q.v), -ph); q.v = Math.min(q.v, 4); } if (ll < D.lmin) { ll = D.lmin; put(q, la, ll); }
    q.pitch += (cl(-a * 0.0055, -0.02, 0.032) * (q.v > 0.1 ? 1 : 0) - q.pitch) * Math.min(1, dt * 5); q.roll += (cl(-(q.h - h0) / dt * q.v * 0.007, -0.03, 0.03) - q.roll) * Math.min(1, dt * 4); q.brake = I.brk || a < -1; q.ind = la > D.bay[0] - 34 ? 1 : 0;
    flow.cars.forEach(function (c) { if (c.w.ramp) return; if (gapOf(c, q.x + fx * 1.4, q.z + fz * 1.4) < 0.75 || gapOf(c, q.x - fx * 1.4, q.z - fz * 1.4) < 0.75) { if (q.v > 1.2) self.fail('다른 차와 닿았어요. 차로를 바꿀 때는 옆을 먼저 보세요.'); else q.v = 0; } });
    var ok = Math.abs(la - D.bay[0]) < 6 && Math.abs(ll - D.bay[1]) < 0.55 && Math.abs(wrap(q.h - HF)) < 0.2; bay.material.color.setHex(ok ? 0x7dff9b : 0x9be7ff); self.okPark = ok; ui.action(ok && q.v < 0.5 ? '세우고 내리기' : '');
    if (la > D.bay[0] + 13) { ui.toast('지나쳤어요. 다시 할게요.'); put(q, D.from[0], D.from[1]); q.h = HF; q.v = 5; q.steer = 0; clearLane(); } else ui.hint(ok ? (q.v < 0.5 ? '좋아요. 여기에 세워요.' : '이 자리예요. 브레이크!') : '길 오른쪽 끝 파란 칸에 세워요');
  }

  // ───── 걷기 ─────
  function turn(p, h, dt) { p.h += cl(wrap(h - p.h), -4 * dt, 4 * dt); }
  function walkTo(p, a, l, sp, dt) { var g = W(a, l), dx = g.x - p.x, dz = g.z - p.z, d = Math.hypot(dx, dz); if (d < 0.12) { p.v = Math.max(0, p.v - 6 * dt); if (p.v < 0.05) p.v = 0; return true; } var h = Math.atan2(dx, dz); p.h += cl(wrap(h - p.h), -5 * dt, 5 * dt); var tv = Math.min(sp, d * 2.4 + 0.15) * Math.max(0.15, Math.cos(wrap(h - p.h))); p.v += (tv - p.v) * Math.min(1, dt * 5); var m = Math.min(p.v * dt, d); p.x += Math.sin(p.h) * m; p.z += Math.cos(p.h) * m; ground(p); return false; }
  function ground(p) { p.y = stage.floorAt(p.x, p.z); }
  var yaw = HF;
  function walk(dt) {
    if (act) return; var m = Math.min(1, Math.hypot(I.x, I.y)), sp = 0, Z = st === 'trunk' ? D.side : D.zone; if (m > 0.08) { var h = yaw + I.yaw + Math.atan2(-I.x, I.y); me.h += cl(wrap(h - me.h), -7 * dt, 7 * dt); sp = (m > 0.92 ? 2.7 : 0.4 + m * 1.5) * Math.max(0.25, Math.cos(wrap(h - me.h))) * (carry > 0 ? 0.86 : 1); }
    me.v += (sp - me.v) * Math.min(1, dt * 7); if (me.v < 0.03 && !sp) me.v = 0; var nx = me.x + Math.sin(me.h) * me.v * dt, nz = me.z + Math.cos(me.h) * me.v * dt;
    [car1, car2].forEach(function (q) { var a = A({ x: nx, z: nz }) - A(q), l = Lt({ x: nx, z: nz }) - Lt(q); if (Math.abs(a) < 2.7 && Math.abs(l) < 1.28) { nx = me.x; nz = me.z; } }); PP.cones.forEach(function (c) { var d = Math.hypot(nx - c.x, nz - c.z); if (d < 0.42) { nx = c.x + (nx - c.x) / (d || 1) * 0.42; nz = c.z + (nz - c.z) / (d || 1) * 0.42; } });
    flow.cars.forEach(function (c) { if (c.w.ramp || Math.abs(c.x - nx) > 8 || Math.abs(c.z - nz) > 8) return; var dx = nx - c.x, dz = nz - c.z, a = dx * c.fx + dz * c.fz, l = -dx * c.fz + dz * c.fx, AA = c.len / 2 + 0.3, B = c.wid / 2 + 0.3; if (Math.abs(a) < AA && Math.abs(l) < B) { var pa = AA - Math.abs(a), pl = B - Math.abs(l); if (pl < pa) l = l < 0 ? -B : B; else a = a < 0 ? -AA : AA; nx = c.x + c.fx * a - c.fz * l; nz = c.z + c.fz * a + c.fx * l; } });
    var q = { x: nx, z: nz }; put(me, cl(A(q), Z[0], Z[1]), cl(Lt(q), Z[2], Z[3])); ground(me); self.stepD = (self.stepD || 0) + me.v * dt; if (self.stepD > (me.v > 2.4 ? 1.1 : 0.72)) { self.stepD = 0; ui.sound('step'); }
  }
  function danger(dt) {
    nearT = Math.max(0, nearT - dt); flow.cars.forEach(function (c) { if (c.w.ramp || Math.abs(c.x - me.x) > 9 || Math.abs(c.z - me.z) > 9) return; var g = gapOf(c, me.x, me.z); if (g < 0.16 && c.v > 0.9) { self.hitBy = [c.k, +c.x.toFixed(1), +c.z.toFixed(1), +c.v.toFixed(1), +me.x.toFixed(1), +me.z.toFixed(1)]; self.fail('차에 부딪혔어요. 라바콘 안쪽으로만 다니세요.'); } else if (g < 0.55 && c.v > 3.2 && nearT <= 0) { nearT = 3; hearts--; safe = false; ui.flash(); ui.toast('위험해요! 차와 너무 가까워요'); ui.hearts(hearts); if (hearts <= 0) self.fail('차와 너무 가까이 다녔어요.'); } });
  }
  this.fail = function (why) { if (st === 'fail' || st === 'end') return; st = 'fail'; stT = 0; ui.mode('none'); ui.action(''); ui.end({ fail: true, why: why }); };

  // ───── 라바콘 ─────
  function lay(p, i) { done[i] = true; placed++; PP.cones.push({ x: C[i].x, y: 0, z: C[i].z, h: (i * 1.7) % 1.5 }); flow.obstacles.push({ x: C[i].x, z: C[i].z, r: 0.2 }); flow.closed = Math.max(placed, flow.closed); p.n = Math.max(0, p.n - 1); ui.sound('cone'); ui.cones(placed); }
  function lift1(i) { done[i] = false; placed--; [PP.cones, flow.obstacles].forEach(function (L1) { for (var k = L1.length - 1; k >= 0; k--) if (L1[k].x === C[i].x && L1[k].z === C[i].z) L1.splice(k, 1); }); o3.n++; ui.sound('cone'); ui.cones(placed); }
  function mineLeft() { var n = 0; C.forEach(function (c, i) { if (c.g === 'me' && !done[i]) n++; }); return n; }
  function nextOf(g) { for (var i = 0; i < N; i++) if (C[i].g === g && !done[i]) return i; return -1; }
  function placing() {
    self.spot = -1; if (!mineLeft()) {
      if (placed < N) { ring.visible = false; target = null; ui.hint('동료가 나머지를 놓고 있어요'); ui.action(self.fast ? '보통 빠르기' : '시간 빨리 넘기기'); return 'fast'; }
      self.fast = false; ui.action(''); ui.hint('다 놓았어요. 노란 동그라미에 서요'); if (ringAt(D.post[0], D.post[1]) < 0.7) begin(); return '';
    }
    if (!carry) { target = { x: pal.x, y: 1.9, z: pal.z }; if (pal.job !== 'bring') { pal.job = 'bring'; pal.n = Math.min(8, mineLeft()); } var nr = Math.hypot(me.x - pal.x, me.z - pal.z) < 2.3; ui.hint('김 순경에게 라바콘을 더 받아요'); ui.action(nr ? '라바콘 받기' : ''); return nr ? 'give' : ''; }
    var i = self.spot = nextOf('me'), c = C[i], d = Math.hypot(me.x - c.x, me.z - c.z), bad = flow.canPlace(i); target = { x: c.x, y: 0.9, z: c.z }; ring.visible = false;
    if (d < 1.3 && !bad) { ui.action('여기에 놓기'); ui.hint('노란 자리에 라바콘을 놓아요'); self.fast = false; return 'lay'; } var slow = !!bad && d < 6; if (!slow) self.fast = false; ui.action(slow ? (self.fast ? '보통 빠르기' : '시간 빨리 넘기기') : ''); ui.hint(slow ? '아직 차가 있어요. 빠질 때까지 기다려요' : '차가 오는 쪽부터 차례로 놓아요'); return slow ? 'fast' : '';
  }
  function trunk() {
    var a = A(car1) - 3.1, near = ringAt(a, D.curb + 0.45, 0.2) < 1.5; if (!carry) { ui.hint('트렁크에서 라바콘을 꺼내요'); ui.action(near ? '라바콘 꺼내기' : ''); return near ? 'take' : ''; }
    ring.visible = false; target = null; ui.hint(D.text.cross); ui.action('들어가기'); return 'cross';
  }
  // 동료가 막아 선 뒤, 막을 자리에 남은 차가 빠질 때까지 시간을 넘긴다(어두워진 사이에)
  function enter() {
    st = 'place'; stT = 0; self.fast = false; I.yaw = 0; I.pit = 0; put(me, D.enter[0], D.enter[1]); me.h = HF; me.v = 0; me.y = 0; yaw = HF; put(car2, A(car1) - 7.6, D.bay[1]); car2.hazard = true; car2.show && car2.show(true);
    pal.show(true); put(pal, D.guard[0], D.guard[1]); pal.y = 0; pal.h = HF + Math.PI; pal.n = 0; pal.job = 'guard'; o3.show(true); put(o3, D.o3[0], D.o3[1]); o3.y = 0; o3.h = D.o3h === undefined ? HF : D.o3h; o3.n = C.filter(function (c) { return c.g === 'pal'; }).length; o3.job = 'lay'; o3.k = -1;
    guard(true); me.show(false); o3.show(false); if (GT) flow.closed = 1; if (D.late) { flow.closed = 1; pal.show(false); } for (var q = 0; q < (D.late ? 2600 : 1500); q++) { obst(); flow.step(1 / 12); if (q > 24 && !flow.cars.some(function (c) { return !c.w.ramp && D.busy(c, A(c), Lt(c)); })) break; } self.drained = q; [me, pal, o3].forEach(function (p) { p.show(true); });
    var e = W(D.enter[0] - 4, D.enter[1]), g = W(D.enter[0] + 6, D.enter[1]); CP.set(e.x, 2, e.z); CL.set(g.x, 1.1, g.z); ui.mode('walk'); ui.toast(D.text.guard);
  }
  function guard(on) { self.guarding = on; if (D.useHold) flow.hold = on || GT ? 'hand' : null; }
  function begin() { st = 'signal'; stT = 0; NOW = { n: 0, stuck: 0, rows: D.rows.map(function () { return 0; }) }; b0 = null; lastSig = flow.sig[D.mark]; me.v = 0; ring.visible = false; target = null; I.yaw = wrap(yaw + I.yaw - D.view); yaw = D.view; I.back = 1; want = false; flow.hold = GT ? 'hand' : null; ui.mode('signal'); ui.toast(GT ? '라바콘이 직진과 우회전을 갈라요. 지금은 직진 2개 차로예요' : '이제 손으로 차를 세우고 보내요'); }
  this.act = function () {
    if (st === 'drive') { if (!(self.okPark && car1.v < 0.5)) return; car1.v = 0; car1.brake = false; car1.hazard = true; car1.ind = 0; car1.steer = 0; car1.pitch = car1.roll = 0; ui.fade(function () { st = 'trunk'; stT = 0; bay.visible = false; me.show(true); put(me, A(car1) - 0.4, D.curb + 0.7); me.h = HF + Math.PI; me.v = 0; ground(me); yaw = HF + Math.PI; I.yaw = 0; I.pit = 0; var p = W(A(car1) + 3.4, D.curb + 1.4), g = W(A(car1) - 5, D.curb + 0.2); CP.set(p.x, 2, p.z); CL.set(g.x, 1.1, g.z); ui.mode('walk'); }); return; }
    if (st === 'signal') { if (!D.live(flow.sig)) self.fast = !self.fast; return; }
    if (act || (st !== 'place' && st !== 'trunk')) return; if (can === 'fast') { self.fast = !self.fast; return; } if (can === 'cross') { st = 'wait'; ui.action(''); ui.hint(''); ui.fade(enter); return; }
    if (can === 'take') act = { k: 'take', t: 0, d: 1.6 }; else if (can === 'give') act = { k: 'give', t: 0, d: 0.7 }; else if (can === 'lay') act = { k: 'lay', t: 0, d: 1.0, i: self.spot };
  };
  function acting(dt) {
    if (!act) { me.crouch = 0; return; } act.t += dt; var k = act.t / act.d; me.v = 0;
    if (act.k === 'take') { var tr = W(A(car1) - 2.2, D.bay[1]); turn(me, Math.atan2(tr.x - me.x, tr.z - me.z), dt); me.crouch = 0.35 * Math.sin(Math.PI * cl(k, 0, 1)); if (k >= 1) { carry = me.n = CAP; act = null; ui.toast('라바콘 ' + CAP + '개를 챙겼어요'); } }
    else if (act.k === 'give') { turn(me, Math.atan2(pal.x - me.x, pal.z - me.z), dt); if (k >= 1) { carry = me.n = pal.n; pal.n = 0; pal.job = 'guard'; act = null; ui.sound('cone'); } }
    else { var c = C[act.i]; turn(me, Math.atan2(c.x - me.x, c.z - me.z), dt); me.crouch = Math.sin(Math.PI * cl(k, 0, 1)); if (k > 0.5 && !done[act.i]) { lay(me, act.i); carry = me.n; } if (k >= 1) act = null; }
  }
  function helpers(dt) {
    // 김 순경: 뒤에서 차를 세워 둔다 → 라바콘이 모자라면 가져다준다 → 다 놓으면 안쪽으로 비켜 선다
    if (pal.job === 'guard') { if (walkTo(pal, D.guard[0], D.guard[1], 1.8, dt)) { turn(pal, HF + Math.PI, dt); pal.set('stop'); } else pal.set('idle'); if (placed === N) { pal.job = 'rest'; guard(false); } }
    else if (pal.job === 'bring') { var ta = A(me) - 1.5, tl = Lt(me) + (D.guard[1] > Lt(me) ? 0.3 : -0.3); if (A(pal) > ta) ta = A(pal); if (walkTo(pal, ta, tl, 2.2, dt)) turn(pal, HF, dt); pal.set('carry'); }
    else if (pal.job === 'rest') { if (walkTo(pal, D.rest[0], D.rest[1], 1.6, dt)) { turn(pal, D.restH === undefined ? HF + Math.PI : D.restH, dt); pal.set('radio'); } else pal.set('idle'); }
    // 2호차 경찰관: 자기 몫을 차가 오는 쪽부터 놓는다
    if (o3.job === 'lay') {
      var i = nextOf('pal'); if (o3.k >= 0) { o3.at0 += dt; turn(o3, Math.atan2(C[o3.k].x - o3.x, C[o3.k].z - o3.z), dt); o3.crouch = Math.sin(Math.PI * cl(o3.at0 / 1.1, 0, 1)); if (o3.at0 > 0.55 && !done[o3.k]) lay(o3, o3.k); if (o3.at0 >= 1.1) { o3.crouch = 0; o3.k = -1; } return; }
      if (i < 0) { o3.job = 'rest'; return; } var c = C[i], al = [A(c) - 0.55, Lt(c) + (D.o3side || 0)]; o3.set('carry'); if (walkTo(o3, al[0], al[1], 1.6, dt)) { turn(o3, HF, dt); if (!flow.canPlace(i)) { o3.k = i; o3.at0 = 0; } }
    } else if (GT && o3.job === 'rest' && st === 'signal') gate(dt);
    else if (o3.job === 'rest') { if (walkTo(o3, D.o3rest[0], D.o3rest[1], 1.6, dt)) { turn(o3, HF + Math.PI, dt); o3.set(D.o3act || 'idle'); } else o3.set('idle'); }
  }

  // 셋째 차로 여닫기(소유자 2026-12-31 「3개차로나 2개차로만」): 신호를 받으면 2호차 경찰관이 가로 라바콘 두 개를 걷거나 다시 놓는다. 차는 그동안 정지선에서 기다린다
  function gate(dt) {
    var q = -1, a = D.gate; if (want) { if (done[GT[1]]) q = GT[1]; else if (done[GT[0]]) q = GT[0]; } else if (!done[GT[0]]) q = GT[0]; else if (!done[GT[1]]) q = GT[1];
    if (o3.k >= 0) { o3.at0 += dt; o3.v = 0; turn(o3, Math.atan2(C[o3.k].x - o3.x, C[o3.k].z - o3.z), dt); o3.crouch = Math.sin(Math.PI * cl(o3.at0 / 1.1, 0, 1)); if (o3.at0 > 0.55 && !o3.did) { o3.did = true; if (o3.up) lift1(o3.k); else lay(o3, o3.k); } if (o3.at0 >= 1.1) { o3.crouch = 0; o3.k = -1; } return; }
    if (q >= 0 && !want && GT.some(function (i) { return !done[i] && flow.canPlace(i); })) q = -1;   // 셋째 차로에 남은 차가 빠질 때까지 안쪽에서 기다린다
    if (q >= 0) { o3.set(o3.n ? 'carry' : 'idle'); if (walkTo(o3, A(C[q]) + a.off, Lt(C[q]) + 0.35, 1.7, dt)) { o3.k = q; o3.at0 = 0; o3.up = want; o3.did = false; } }
    else if (walkTo(o3, a.at, a.l, 1.7, dt)) { turn(o3, HF + Math.PI, dt); o3.set(want ? 'go' : 'stop'); } else o3.set(o3.n ? 'carry' : 'idle');
    flow.hold = want && !done[GT[0]] && !done[GT[1]] && Lt(o3) > 10.2 ? null : 'hand';
  }
  // ───── 손 신호 ─────
  this.hand = function (go) { if (st !== 'signal') return; if (GT) want = go; else flow.hold = go ? null : 'hand'; me.set(go ? 'go' : 'stop'); ui.sound('whistle' + (go ? 2 : 1)); ui.hand(go); };
  function signal(dt) {
    turn(me, D.face, dt); me.v = 0; var shut = GT ? !want : flow.hold; if (me.act === 'idle' || me.act === 'carry') me.set(shut ? 'stop' : 'go'); room += (SITE.room(flow) - room) * Math.min(1, dt * 2); ui.room(room); var g = D.live(flow.sig);
    if (tally()) { if (NOW.n >= 2) return self.finish(); ui.toast(NOW.n ? '좋아요. 신호 한 바퀴만 더 해요.' : '지금부터 신호 두 바퀴를 맡아요'); }
    var X = D.text; ui.hint(GT && shut && !(done[GT[0]] && done[GT[1]]) ? X.shutting : !g ? X.red : room < 0.8 ? (shut ? X.fullOk : X.full) : shut ? X.free : X.flow); if (g) self.fast = false; ui.action(g ? '' : self.fast ? '보통 빠르기' : '시간 빨리 넘기기');
  }
  this.finish = function () {
    st = 'end'; stT = 0; self.fast = false; flow.hold = null; me.set('idle'); target = null; var n = NOW.n || 1, s1 = NOW.stuck / n, rows = D.rows.map(function (r, i) { return { name: r.name, a: ST0.rows[i], b: NOW.rows[i] / n }; }), okS = s1 < ST0.stuck * 0.6 || s1 < 0.6, okR = rows[0].b >= rows[0].a * (D.keep || 0.55), star = Math.max(1, (okS ? 1 : 0) + (okR ? 1 : 0) + (safe ? 1 : 0));
    self.result = { site: site, star: star, safe: safe, hearts: hearts, stuck0: ST0.stuck, stuck1: s1, rows: rows, okS: okS, okR: okR, msg: !okR ? D.text.slow : okS ? D.text.good : D.text.bad, stuckName: D.stuckName }; if (star > TG.save.get('real_best_' + site, 0)) TG.save.set('real_best_' + site, star); ui.mode('none'); ui.action(''); ui.hint(''); ui.end(self.result);
  };

  // ───── 카메라 ─────
  var lift = 0, CP = new T3.Vector3(0, 30, 60), CL = new T3.Vector3(), camK = 0, P = new T3.Vector3(), Q = new T3.Vector3();
  function lerp3(o, v, k) { o.x += (v.x - o.x) * k; o.y += (v.y - o.y) * k; o.z += (v.z - o.z) * k; }
  function set(o, a, l, y) { var p = W(a, l); o.set(p.x, y, p.z); }
  function camera(dt) {
    var por = cam.aspect < 0.8, fov, k; if (st === 'intro') { var u = sm(stT / 9.4), w = sm(stT / 9.4 * 1.25), V = D.intro; set(P, V[0][0] + (V[1][0] - V[0][0]) * w, V[0][1] + (V[1][1] - V[0][1]) * u, V[0][2] + (V[1][2] - V[0][2]) * u); set(Q, V[2][0] + (V[3][0] - V[2][0]) * w, V[2][1] + (V[3][1] - V[2][1]) * u, 2.4 - 1.2 * u); CP.copy(P); CL.copy(Q); fov = por ? 66 : 46; }
    else if (st === 'end' || st === 'fail') { var a = 2.3 + stT * 0.05, m = W(D.post[0] - 8, D.post[1]);  P.set(m.x + Math.sin(a) * 30, 16, m.z + Math.cos(a) * 26); Q.set(m.x, 0, m.z); k = 1 - Math.exp(-dt * 1.1); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 64 : 46; }
    else if (self.top) { if (st === 'drive') { set(P, A(car1) - 22, Lt(car1), 26); set(Q, A(car1) + 12, Lt(car1), 0); } else { set(P, D.top[0], D.top[1], 33); set(Q, D.top[2], D.top[3], 0); } k = 1 - Math.exp(-dt * 4); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 58 : 44; }
    else if (st === 'drive') { var q = car1, y = q.h - wrap(q.h - HF) * 0.25 + I.yaw, D1 = por ? 8.4 : 6.9; P.set(q.x - Math.sin(y) * D1, 2.55 + I.pit * 3, q.z - Math.cos(y) * D1); Q.set(q.x + Math.sin(y) * 5, 1.05, q.z + Math.cos(y) * 5); k = 1 - Math.exp(-dt * (2 + 8 * camK)); camK = Math.min(1, camK + dt * 0.5); lerp3(CP, P, k); lerp3(CL, Q, k); fov = (por ? 66 : 50) + q.v * 0.5; if (!I.drag) I.yaw *= Math.exp(-dt * 1.2); }
    else {
      var y2 = yaw + I.yaw, D2 = st === 'signal' ? (por ? 5.4 : 4.5) : (por ? 4.4 : 3.7), sx = Math.cos(y2) * -0.55, sz = Math.sin(y2) * 0.55, up = 0; P.set(me.x - Math.sin(y2) * D2 + sx, me.y + 1.9 + (st === 'signal' ? 0.7 : 0) + I.pit * 2.4, me.z - Math.cos(y2) * D2 + sz);
      flow.cars.forEach(function (c) { if (c.w.ramp) return; if (Math.abs(c.x - P.x) < 9 && Math.abs(c.z - P.z) < 9 && (gapOf(c, P.x, P.z) < 0.5 || gapOf(c, (P.x + me.x) / 2, (P.z + me.z) / 2) < 0.15)) up = Math.max(up, c.type === 'bus' || c.type === 'gbus' ? 2.6 : c.type === 'van' || c.type === 'suv' ? 1.25 : 0.95); }); [car1, car2].forEach(function (q) { if (Math.hypot(P.x - q.x, P.z - q.z) < 2.6) up = Math.max(up, 1.2); });
      lift += (up - lift) * Math.min(1, dt * 4); P.y += lift * 0.8; P.x += (me.x - P.x) * Math.min(0.42, lift * 0.42); P.z += (me.z - P.z) * Math.min(0.42, lift * 0.42); Q.set(me.x + Math.sin(y2) * 6 + sx, me.y + 1.15 - I.pit * 1.4, me.z + Math.cos(y2) * 6 + sz); k = 1 - Math.exp(-dt * 9); lerp3(CP, P, k); lerp3(CL, Q, k); fov = por ? 64 : 52;
      if (!I.drag && st === 'signal' && I.back) { I.yaw *= Math.exp(-dt * 1.6); if (Math.abs(I.yaw) < 0.02) I.back = 0; } if (!I.drag && (st === 'place' || st === 'trunk') && me.v > 0.4 && !act) { var df = wrap(me.h - y2); if (Math.abs(df) < 2.3) I.yaw += df * Math.min(1, dt * 0.55); }
    }
    cam.position.copy(CP); cam.lookAt(CL); if (Math.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (st === 'intro' ? 1 : Math.min(1, dt * 4)); cam.updateProjectionMatrix(); }
  }
  this.camPos = CP;

  // ───── 한 장면 ─────
  var OBC = [];
  function obst() {   // 차들이 보는 장애물 = 라바콘 + 사람 + 순찰차
    OBC.forEach(function (o) { var i = flow.obstacles.indexOf(o); if (i >= 0) flow.obstacles.splice(i, 1); }); OBC.length = 0;
    [car1, car2].forEach(function (q) { if (A(q) > -190) [-1.6, 0, 1.6].forEach(function (a) { OBC.push({ x: q.x + Math.sin(q.h) * a, z: q.z + Math.cos(q.h) * a, r: 0.95, v: q.v }); }); }); [me, pal, o3].forEach(function (p) { if (p.g.visible && Lt(p) < D.curb - 0.2) OBC.push({ x: p.x, z: p.z, r: 0.35, person: true, v: 0 }); });
    if (self.guarding && D.wall) D.wall.forEach(function (w) { var p = W(w[0], w[1]); OBC.push({ x: p.x, z: p.z, r: 0.35, person: true, v: 0 }); });
    OBC.forEach(function (o) { flow.obstacles.push(o); });
  }
  this.step = function (dt) {
    t += dt; stT += dt; if (st === 'intro' && stT > 9.2) self.start(); if (st === 'fail') dt = 0; if (dt > 0) {
      if (st === 'drive') drive(dt); else if (st === 'trunk' || st === 'place') { can = st === 'trunk' ? trunk() : placing(); walk(dt); acting(dt); } else if (st === 'signal') signal(dt);
      if (st === 'place' || st === 'signal' || st === 'end') { helpers(dt); if (st !== 'end') danger(dt); }
      obst(); flow.step(dt); folks(dt); if (st === 'place' || st === 'trunk') me.set(carry > 0 && !(act && act.k === 'lay' && act.t > act.d * 0.4) ? 'carry' : 'idle');
    }
    camera(Math.max(dt, st === 'fail' ? 1 / 60 : 0)); [pal, o3].forEach(function (p) { p.hid = Math.hypot(p.x - cam.position.x, p.z - cam.position.z) < 2.8; });
    car1.sync(t); car2.sync(t + 0.21); PP.update(dt, t, cam); if (ui.sig) ui.sig(flow.sig, flow);
    var K = [], G = []; [[me, me.n], [pal, pal.n], [o3, o3.n]].forEach(function (e) { var p = e[0]; if (!p.g.visible || p.hid || !(e[1] > 0) || p.act !== 'carry') return; K.push({ x: p.x + Math.sin(p.h) * 0.37, y: p.y + 0.66 - (p.crouch || 0) * 0.42, z: p.z + Math.cos(p.h) * 0.37, h: p.h, tx: 0.10, n: e[1] }); });
    if (st === 'trunk' && !carry) [0, 0.5].forEach(function (d) { var p = W(A(car1) - 2.75 - d, D.bay[1] - 0.35); K.push({ x: p.x, y: 0, z: p.z, h: 0, n: 7 }); });
    if (act && act.k === 'lay' && act.t < act.d * 0.5 && act.t > act.d * 0.2) { var c = C[act.i], k2 = sm((act.t / act.d - 0.2) / 0.3); K.push({ x: me.x + (c.x - me.x) * (0.55 + 0.45 * k2), y: 0.42 * (1 - k2), z: me.z + (c.z - me.z) * (0.55 + 0.45 * k2), h: 0, n: 1 }); }
    if (st === 'place') for (var i = 0; i < N; i++) if (!done[i] && C[i].g === 'me' && !(act && act.i === i)) G.push({ x: C[i].x, z: C[i].z, hot: i === self.spot }); PP.drawCones(K, G, t); ring.scale.setScalar(1 + Math.sin(t * 5) * 0.05); bay.material.opacity = 0.75 + Math.sin(t * 4) * 0.2;
    stage.signal(flow.sig, t); stage.cull(cam); if (stage.lift) stage.lift(self.top && st !== 'drive' || st === 'end' || st === 'fail'); if (st === 'drive') { var fp = W(A(car1) + 14, Lt(car1) - 4); L.focus(fp.x, fp.z); } else L.focus(cam.position.x * 0.45 + CL.x * 0.55, cam.position.z * 0.45 + CL.z * 0.55); RC.update(flow.cars, cam); self.target = target;
  };
  this.state = function () { return { st: st, t: t, placed: placed, carry: carry, pal: pal && pal.n, car1: car1, car2: car2, me: me, o3: o3, palM: pal, hearts: hearts, target: target, can: can, act: act, spot: self.spot, now: NOW, log: ST0, room: room, folk: folk, done: done }; };
  this.flow = flow; this.stage = stage; this.setYaw = function (y) { yaw = y; I.yaw = 0; }; this.local = { A: A, L: Lt, W: W, HF: HF };
};
