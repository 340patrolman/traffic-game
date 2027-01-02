/* 🚗 흰 차 운전자의 자리(v0.10.228) — 「끝까지 안 비켜 주던 차」가 왜 못 비켰는지 그 사람 자리에서 겪는다.
   소유자 2027-01-01 20:57 「운전자 입장 경찰 입장에서 보고 생명을 살리려 잘 보고 운전하는 상황 충분히 알려준거지」 → 못 비킨 운전자의 자리가 모자랐다.
   손은 그대로 하나: 뜨는 단추만 누른다. 안 눌러도 저절로 이어지고, 늦은 만큼 초가 보인다. 초 · 간격은 게임 값이고 지어낸 사람이다.
   길 터주기 모양(옆으로 자리를 내고 천천히)은 앞 장과 같다. 법 글은 여기 없다. */
TG.RunSeat = function (o) {
  var X = Math, HP = X.PI / 2, T3 = window.THREE, L = o.L, sim = o.sim, S = sim.st, w = S.stub, me = sim.me, P = S.pal, LZ = 4.95, V = 4.8, t = 0, p = 0, pT = 0, aware = 0, beat = 0, tick = 0, done = false, box = null, cam = L.camera, big = 0, bob = 0, self = this, NOTE = [0, 4, 7, 12, 9, 7, 4, 7, 2, 5, 9, 14, 11, 9, 5, 9], n = 0;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function ease(a, b, k, dt) { return a + (b - a) * (1 - X.exp(-dt * k)); }
  var x0 = sim.X[0].x + sim.X[0].hw + 46, R = S.cars.filter(function (q) { return q.z > 7; }), A = [[0, LZ], [-1.5, 1.65], [8.5, 1.65], [-7.5, 8.25], [0.4, 8.25], [8.0, 8.25]];
  S.cars.forEach(function (q, i) { q.x = x0 + A[i][0]; q.z = A[i][1]; q.v = V; q.h = HP; q.brake = false; q.ind = 0; q.zt = undefined; });
  var lead = sim.mk('sedan', x0 + 10.5, LZ, HP, V); lead.hue = 0.58; lead.sc = 1; lead.v = V; if (sim.cars.indexOf(lead) < 0) sim.cars.push(lead); 
  me.x = x0 - 46; me.z = LZ; me.v = 12; me.yaw = 0;
  // 이 장에서 움직이는 차 말고는 길을 비운다: 멀리 다음 신호에 선 차들과, 순찰차가 서는 자리의 가로 차(겹치지 않게)
  sim.cars = sim.cars.filter(function (q) { return q === lead || S.cars.indexOf(q) >= 0 || !(q.h === HP ? q.x > x0 - 30 : X.abs(q.x - me.x) < 9 && X.abs(q.z - LZ) < 9); });
  P.on = false; P.x = x0 - 80; P.z = -1.65; P.h = HP; P.v = 0; P.turn = 0; S.men.forEach(function (m) { m.show = false; });

  // ── 뒤를 비추는 거울: 작은 그림판에 뒤쪽을 그려 좌우를 뒤집어 붙인다
  var rt = new T3.WebGLRenderTarget(640, 176), mc = new T3.PerspectiveCamera(22, 640 / 176, 0.3, cam.far), hs = new T3.Scene(), hc = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1); rt.texture.encoding = L.renderer.outputEncoding;
  function quad(m, z) { var q = new T3.Mesh(new T3.PlaneGeometry(1, 1), m); q.position.z = z; q.frustumCulled = false; hs.add(q); return q; }
  var fr = quad(new T3.MeshBasicMaterial({ color: 0x0b0d11, toneMapped: false, depthTest: false }), -0.5), gl = quad(new T3.MeshBasicMaterial({ map: rt.texture, toneMapped: false, depthTest: false, side: T3.DoubleSide }), -0.4); gl.renderOrder = 2; fr.renderOrder = 1;
  this.mirror = function () {
    if (done) return; var r = L.renderer, a = cam.aspect, W = (a < 0.9 ? 0.78 : 0.34) * (1 + big * (a < 0.9 ? 0.07 : 0.5)), H = W * a * 176 / 640, y = (a < 0.9 ? 0.76 : 0.80) - H * (a < 0.9 ? 0.5 : 1); gl.scale.set(-2 * W, 2 * H, 1); gl.position.set(0, y, -0.4); fr.scale.set(2 * W + 0.05, 2 * H + 0.05 * a, 1); fr.position.set(0, y, -0.5);
    mc.position.set(w.x - 2.4, 1.25, w.z); mc.up.set(0, 1, 0); mc.lookAt(w.x - 20, 0.72, w.z - 0.15); var ac = r.autoClear; r.setRenderTarget(rt); r.render(L.scene, mc); r.setRenderTarget(null); r.autoClear = false; r.clearDepth(); r.render(hs, hc); r.autoClear = ac;
  };
  function buttons(list) { if (!box) { box = document.createElement('div'); box.id = 'seatb'; document.body.appendChild(box); } box.innerHTML = ''; list.forEach(function (q, i) { var b = document.createElement('button'); b.textContent = q[0]; b.onclick = function () { if (q[1]) go(true); else { b.disabled = true; o.cap('옆에 차가 있어요! 자리부터 봐요'); o.hit(700, 0.25, 0.25); } }; box.appendChild(b); }); }
  function go(hand) { p++; pT = 0; buttons([]);
    if (p === 1) buttons([['음악 줄이기', 1]]);
    if (p === 2) { aware = t; o.cap(''); o.mind(['흰 차 운전자', '사이렌이네! 어디서 나는 거지?', 3]); }
    if (p === 3) buttons([['거울 보기', 1]]);
    if (p === 4) { o.mind(['흰 차 운전자', '바로 뒤에 순찰차가! 그런데 옆이 다 찼어.', 3.4]); }
    if (p === 5) { var b = [['깜빡이 켜고 자리 기다리기', 1], ['바로 옆으로 꺾기', 0]]; if (X.random() < 0.5) b.reverse(); buttons(b); }
    if (p === 6) { w.ind = 1; P.on = true; P.x = w.x - 32; P.v = 17; o.mind(['동료', '내가 왼쪽에서 자리를 만들어 줄게.', 2.6]); o.pop('잘 봤어요', 'g'); }
  }
  this.tap = function () { if (box && box.children.length === 1 && pT > 0.25) go(true); };
  this.skip = function () { if (!done && p < 7) { if (!aware) aware = t; finish(); } };
  function finish() { if (done) return; done = true; if (box) { box.remove(); box = null; } rt.dispose(); o.music(0); o.siren(0); o.end(X.max(1, aware)); }
  function roll(q, v, dt) { q.v = ease(q.v, v, 1.6, dt); q.brake = v < q.v - 0.3; q.x += q.v * dt; q.spin = (q.spin || 0) + q.v * dt; }
  this.step = function (dt) {
    if (done) return; t += dt; pT += dt; bob += dt; var loud = p < 2;
    if (p === 0 && pT > 2.6) go(); if (p === 1 && pT > 5.5) go(); if (p === 2 && pT > 1.9) go(); if (p === 3 && pT > 4.5) go(); if (p === 4 && pT > 2.3) go(); if (p === 5 && pT > 6) go();
    big = ease(big, p === 4 || p === 5 ? 1 : 0, 5, dt);
    beat -= dt; if (loud && beat <= 0) { beat = 0.19; o.tone(330 * X.pow(2, NOTE[n % 16] / 12), 0, 0.26, 0.07, 'triangle'); if (n % 4 === 0) o.tone(82, 0, 0.16, 0.30, 'sine', 50); if (n % 4 === 2) o.hit(5200, 0.05, 0.05); n++; } o.music(loud ? 1 : 0); o.siren(loud ? 0.0025 : p < 7 ? 0.045 : 0.03, loud ? 320 : 1500);
    if (w.ind) { tick -= dt; if (tick <= 0) { tick = 0.36; o.hit(2100, 0.03, 0.10); } }
    // 차들: 내 줄은 천천히, 순찰차는 거리를 지키며 기다린다
    var gapT = p < 6 ? 11.5 : 9.5, wantMe = V + cl((w.x - me.x - gapT) * 0.5, -3, 7); if (p >= 7) wantMe = X.min(17, lead.v + (lead.x - me.x - 12) * 0.5); me.v = X.max(0, ease(me.v, wantMe, 2.2, dt)); me.x = X.min(me.x + me.v * dt, lead.x - 7); if (p < 7) me.x = X.min(me.x, w.x - 7.5);
    roll(lead, p >= 7 ? V + 13 : V, dt); roll(w, p >= 7 ? 3.6 : V, dt); S.cars.forEach(function (q) { if (q === w) return; roll(q, p < 6 ? V : q.z > 7 ? (q.x > w.x - 3 ? 10 : 2.6) : V, dt); });
    if (P.on) { P.v = ease(P.v, P.x < w.x - 1 ? 15 : w.v + 0.3, 2.4, dt); P.x += P.v * dt; P.brake = false; }
    if (p === 6) { if (P.x > w.x - 6 && !self.sp) { self.sp = 1; o.mind(['동료 확성기', '흰 차 운전자님, 오른쪽으로 비켜 주세요!', 2.8]); } var clear = S.cars.every(function (q) { return q === w || q.z < 7 || X.abs(q.x - w.x) > (q.len + w.len) / 2 + 1.3; }); if (self.sp && clear && pT > 2.2) self.mv = 1; if (self.mv) { var k = cl((8.25 - w.z) * 1.6, -2.2, 2.2); w.z += k * dt; w.h = HP - k / 12; if (w.z > 7.75) { p = 7; pT = 0; o.pop('길이 열렸어요', 'g'); } } }
    if (p === 7) { w.z = ease(w.z, 8.25, 3, dt); w.h = HP; if (pT > 1.2) w.ind = 0; if (me.x > w.x + 1 && !self.th) { self.th = 1; o.mind(['경찰관', '고맙습니다!', 2]); o.tone(659, 0, 0.4, 0.1, 'triangle'); o.tone(880, 0.12, 0.5, 0.1, 'triangle'); } if (me.x > w.x + 26 && !self.ls) { self.ls = 1; o.mind(['흰 차 운전자', '꼭 늦지 않게 가 주세요.', 2.4]); } if (me.x > w.x + 62 || pT > 9) { finish(); return; } }
    var ex = w.x + 0.30, ez = w.z - 0.36, side = p >= 7 ? cl((me.x - w.x + 8) / 14, 0, 1) * 0.10 : p === 5 ? 0.16 * X.sin(X.min(1, pT / 1.2) * X.PI) : 0; cam.position.set(ex, 1.22 + X.sin(bob * 7) * 0.006, ez); cam.up.set(0, 1, 0); cam.lookAt(ex + 10, 0.92, ez + (p >= 7 ? -0.6 : 0.35) + side * 20); var f = cam.aspect < 0.9 ? 74 : 54; if (cam.fov !== f) { cam.fov = f; cam.updateProjectionMatrix(); }
  };
  var old = document.getElementById('seatb'); if (old) old.remove();
  w.hid = true; o.cap('흰 차 운전자의 자리예요'); setTimeout(function () { if (!done && p < 2) o.cap(''); }, 2400); o.mind(['흰 차 운전자', '이 노래 좋다. 오늘은 일찍 들어가야지.', 3.4]);
  this.info = function () { return { p: p, t: t, gap: w.x - me.x, z: w.z, aware: aware }; };
};
