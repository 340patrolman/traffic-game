/* 📖 교통안전 이야기 더하기 — 어린이·청소년 여섯 편(2027-01-02).
   소유자 2027-01-02 「t-gis에 서울특별시 교통안전교육칸이 있는데 시뮬레이션 홍보칸에 어린이 청소년 교통안전교육과 비교해서 더 추가 보강 할수 있게」
   서울시 교육의 차례와 견줘 비어 있던 주제만 가져왔다. 글·그림·장면은 모두 새로 만든 것이다(서울시 자료를 옮기지 않았다).
   규칙은 js/safe-stories.js 와 같다: 다친 모습 없음 · 차는 늘 사람 앞에서 멈춤 · 법과 숫자는 data/laws.json 에서만. */
TG.SafeProps = TG.SafeProps || {};
(function () {
  var HP = Math.PI / 2, PI = Math.PI, T3 = window.THREE;
  function P(p) { return TG.SafePath(p); } function V(s, k) { return TG.SafeSpeed(s, k); }
  // 사람을 함수로 움직일 때 쓰는 걸음(js/safe-stories.js 의 walk 와 같은 일)
  function step(m, T, f, K) { var q = f.walkAt(K, T); m.lift = undefined; m.sit = false; m.x = q.x0; m.z = q.z0; m.v = q.v; m.h0 = q.dir !== null ? q.dir : q.hh; m.v = q.back ? -q.v : q.v; f.turn(m, m.h0, Math.max(0.008, Math.abs(T - (m.T0 === undefined ? T : m.T0))), m.cut || m.fresh || m.T0 === undefined || Math.abs(T - m.T0) > 0.6); m.T0 = T; m.set(q.act || 'idle'); m.xact = q.x || null; m.look = q.look || 0; m.crouch = q.cr || 0; m.hidd = !!q.hide; }
  function std(f, o) { return f.L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0.15, side: T3.DoubleSide }, o || {}), { key: 'std' }); }
  function text(f, t, w, h, bg, fg, px) { var c = f.L.canvas(512, Math.round(512 * h / w)), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 ' + (px || 110) + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; g.fillText(t, 256, c.height * 0.54, 480); return new T3.Mesh(new T3.PlaneGeometry(w, h), f.L.mat({ map: f.L.tex(c, { rep: false }), roughness: 0.5, side: T3.DoubleSide }, { key: 'std' })); }

  // ───────── 소품 ─────────
  // 버스 정류장 표지와 긴 의자. 기둥은 보도 위
  TG.SafeProps.stop = function (o, f, K) {
    var g = new K.Geo(), ST = [0.60, 0.62, 0.65]; g.box(-0.05, 0.05, 0, 2.9, -0.05, 0.05, ST); g.box(1.0, 2.8, 0.42, 0.48, 1.75, 2.10, [0.55, 0.42, 0.28]); [1.2, 2.6].forEach(function (x) { g.box(x - 0.04, x + 0.04, 0, 0.42, 1.85, 2.0, ST); });
    var m = new T3.Mesh(g.build(), std(f)); m.castShadow = true; o.add(m); var b = text(f, '버스 정류장', 1.1, 0.42, '#1f6a4c', '#ffffff', 92); b.position.set(0, 2.62, 0); b.rotation.y = HP; b.castShadow = true; o.add(b);
  };
  // 뒤로 갈 때 켜지는 하얀 등 둘
  TG.SafeProps.rlamp = function (o, f) {
    var c = f.L.canvas(64, 64), g = c.getContext('2d'), d = g.createRadialGradient(32, 32, 3, 32, 32, 31); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.3, 'rgba(240,246,255,.75)'); d.addColorStop(1, 'rgba(230,240,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    var t = new T3.CanvasTexture(c), lm = new T3.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), gm = new T3.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false });
    [-0.72, 0.72].forEach(function (x) { var a = new T3.Mesh(new T3.BoxGeometry(0.16, 0.13, 0.03), lm), b = new T3.Mesh(new T3.PlaneGeometry(0.95, 0.95), gm); a.position.x = x; b.position.set(x, 0, -0.05); b.rotation.y = PI; b.renderOrder = 8; o.add(a, b); });
  };
  // 학교 문으로 드나드는 찻길: 보도를 가로지르는 붉은 띠와 낮춘 턱
  TG.SafeProps.drive = function (o, f, K) {
    var g = new K.Geo(), A = [0.46, 0.45, 0.43], y = 0.158, i; g.quad([3.55, 0.006, 26.8], [3.55, 0.006, 21.2], [4.5, y, 21.6], [4.5, y, 26.4], null, A); g.quad([4.5, y, 26.4], [4.5, y, 21.6], [17.5, y + 0.01, 21.6], [17.5, y + 0.01, 26.4], null, A); var m = new T3.Mesh(g.build(), std(f, { roughness: 0.95, metalness: 0 })); m.receiveShadow = true; o.add(m);
    var p = new K.Geo(); for (i = 0; i < 5; i++) p.quad([4.7, y + 0.012, 21.9 + i * 0.96 + 0.48], [4.7, y + 0.012, 21.9 + i * 0.96], [7.5, y + 0.012, 21.9 + i * 0.96], [7.5, y + 0.012, 21.9 + i * 0.96 + 0.48], null, [0.80, 0.79, 0.75]); var q = new T3.Mesh(p.build(), std(f, { roughness: 0.9, metalness: 0 })); q.receiveShadow = true; o.add(q);
  };
  // 바퀴가 지나간 길: 점들을 잇는 띠. draw(0~1) 만큼만 보인다
  TG.SafeProps.trail = function (o, f) {
    var m = new T3.Mesh(new T3.BufferGeometry(), new T3.MeshBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: 0.9, depthWrite: false, side: T3.DoubleSide, toneMapped: false, fog: false })); m.frustumCulled = false; m.renderOrder = 7; o.add(m); var n = 0;
    o.set = function (Q, w, col) { var p = [], ix = [], i; n = Q.length; for (i = 0; i < n; i++) { var a = Q[Math.max(0, i - 1)], b = Q[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; p.push(Q[i][0] - dz / l * w, 0.2, Q[i][1] + dx / l * w, Q[i][0] + dz / l * w, 0.2, Q[i][1] - dx / l * w); if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i); } m.geometry.dispose(); m.geometry = new T3.BufferGeometry(); m.geometry.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); m.geometry.setIndex(ix); m.material.color.setHex(col); };
    o.draw = function (u) { m.geometry.setDrawRange(0, Math.max(0, Math.floor((n - 1) * Math.min(1, u))) * 6); };
  };
  // 손에 든 휴대전화
  TG.SafeProps.hphone = function (o, f) { var b = new T3.Mesh(new T3.BoxGeometry(0.078, 0.155, 0.010), f.L.mat({ color: 0x15171a, roughness: 0.4 }, { key: 'std' })), s = new T3.Mesh(new T3.PlaneGeometry(0.068, 0.140), new T3.MeshBasicMaterial({ color: 0xdff1ff, toneMapped: false })); s.position.z = -0.0065; s.rotation.y = PI; b.castShadow = true; o.add(b, s); };
  // 책가방
  TG.SafeProps.pack = function (o, f, K) { var g = new K.Geo(); g.box(-0.15, 0.15, 0, 0.36, -0.09, 0.07, [0.16, 0.42, 0.72]); g.box(-0.12, 0.12, 0.04, 0.20, 0.07, 0.12, [0.95, 0.74, 0.16]); g.tube([-0.05, 0.36, -0.02], [0.05, 0.36, -0.02], 0.014, 0.014, 6, [0.1, 0.2, 0.35]); var m = new T3.Mesh(g.build(), std(f, { roughness: 0.8, metalness: 0 })); m.castShadow = true; o.add(m); };
  // 장바구니와 귤 여섯
  TG.SafeProps.fruit = function (o, f, K) {
    var g = new K.Geo(), C = [0.86, 0.80, 0.66]; g.box(-0.16, 0.16, 0, 0.30, -0.09, 0.09, C); g.tube([-0.10, 0.30, 0], [0, 0.46, 0], 0.010, 0.010, 6, [0.5, 0.4, 0.28]); g.tube([0.10, 0.30, 0], [0, 0.46, 0], 0.010, 0.010, 6, [0.5, 0.4, 0.28]); var b = new T3.Mesh(g.build(), std(f, { roughness: 0.9, metalness: 0 })); b.castShadow = true; o.add(b); o.bag = b; o.f = [];
    var m = f.L.mat({ color: new T3.Color(0xf08a1c).convertSRGBToLinear(), roughness: 0.6 }, { key: 'std' }); for (var i = 0; i < 6; i++) { var s = new T3.Mesh(new T3.SphereGeometry(0.048, 16, 12), m); s.castShadow = true; o.add(s); o.f.push(s); }
  };
  // 버스 가운데 문: 안쪽(어두운 통로·노란 손잡이·발판)과 양쪽으로 열리는 문 두 짝. open(0~1). 버스 가운데가 원점, 앞이 +z, 문은 오른쪽(−x)
  TG.SafeProps.door = function (o, f, K) {
    var g = new K.Geo(), X = -1.262, Z0 = -1.13, Z1 = 0.43, DK = [0.045, 0.05, 0.058], Y = [0.90, 0.68, 0.14]; g.quad([X, 0.34, Z0], [X, 0.34, Z1], [X, 2.62, Z1], [X, 2.62, Z0], null, DK); g.box(X - 0.02, X + 0.05, 0.28, 0.345, Z0, Z1, [0.55, 0.56, 0.58]); g.box(X - 0.022, X, 0.335, 0.348, Z0, Z1, Y); g.quad([X - 0.004, 1.15, -0.95], [X - 0.004, 1.15, 0.25], [X - 0.004, 2.25, 0.25], [X - 0.004, 2.25, -0.95], null, [0.16, 0.20, 0.23]); [-0.72, 0.02].forEach(function (z) { g.tube([X - 0.012, 0.40, z], [X - 0.012, 2.30, z], 0.017, 0.017, 8, Y); });
    var inn = new T3.Mesh(g.build(), std(f, { roughness: 0.9, metalness: 0 })); o.add(inn); var W = (Z1 - Z0) / 2; o.lf = [1, -1].map(function (e) { var h = new K.Geo(), a = e > 0 ? -W : 0, b = e > 0 ? 0 : W; h.box(-0.018, 0.018, 0.36, 2.60, a, b, [0.10, 0.11, 0.12]); h.box(-0.021, 0.021, 0.52, 2.48, a + 0.07, b - 0.07, [0.30, 0.36, 0.40]); h.tube([-0.05, 0.9, e > 0 ? -W + 0.16 : W - 0.16], [-0.05, 1.5, e > 0 ? -W + 0.16 : W - 0.16], 0.012, 0.012, 6, Y); var m = new T3.Mesh(h.build(), std(f, { roughness: 0.3, metalness: 0.1 })), q = new T3.Group(); m.castShadow = true; q.add(m); q.position.set(X - 0.015, 0, e > 0 ? Z1 : Z0); o.add(q); return q; });
    o.open = function (u) { inn.visible = u > 0.001; o.lf.forEach(function (q, i) { q.visible = u > 0.001; q.position.x = X - 0.015 - 0.10 * Math.sin(Math.min(1, u) * PI * 0.5); q.rotation.y = (i ? -1 : 1) * -1.48 * u; }); };
  };
  // 세워 둔 자전거의 받침다리
  TG.SafeProps.kstand = function (o, f, K) { var g = new K.Geo(); g.tube([0.05, 0.30, -0.16], [0.20, 0.0, -0.24], 0.009, 0.008, 6, [0.30, 0.31, 0.33]); g.box(0.17, 0.23, 0, 0.012, -0.26, -0.21, [0.06, 0.06, 0.07]); var m = new T3.Mesh(g.build(), std(f, { roughness: 0.5, metalness: 0.5 })); m.castShadow = true; o.add(m); };
  // 체험학습 버스 앞 위쪽 알림판(시내버스 글자를 가린다)
  TG.SafeProps.bsign = function (o, f) { var b = text(f, '체험학습', 1.72, 0.34, '#15120a', '#ffb52e', 84); b.position.set(0, 2.84, 5.53); o.add(b); };
  // 버스 안: 바닥·의자·창틀·천장. 앞이 +z, 왼쪽이 +x. 바닥 높이 0
  var SEAT = 0.44, ROW = 0.86;
  TG.SafeProps.coach = function (o, f, K) {
    var g = new K.Geo(), s = new K.Geo(), W = [0.80, 0.79, 0.76], D = [0.24, 0.26, 0.30], FL = [0.33, 0.34, 0.36], B = [0.30, 0.36, 0.42], B2 = [0.88, 0.85, 0.78], x = 1.20, i, z, e;
    g.box(-x, x, -0.06, 0, -5.0, 4.6, FL); g.box(-x, x, 2.02, 2.08, -5.0, 4.6, W); [-1, 1].forEach(function (k) { g.box(k > 0 ? x - 0.04 : -x, k > 0 ? x : -x + 0.04, 0, 0.72, -5.0, 4.6, W); g.box(k > 0 ? x - 0.04 : -x, k > 0 ? x : -x + 0.04, 1.62, 2.02, -5.0, 4.6, W); for (i = 0; i < 7; i++) { z = -5.0 + i * 1.56; g.box(k > 0 ? x - 0.05 : -x, k > 0 ? x : -x + 0.05, 0.72, 1.62, z, z + 0.10, D); } g.box(k > 0 ? 0.62 : -x, k > 0 ? x : -0.62, 1.66, 1.74, -5.0, 3.6, D); });
    g.box(-x, x, 0, 2.02, -5.06, -5.0, W); g.tube([0.0, 1.86, -4.8], [0.0, 1.86, 3.6], 0.014, 0.014, 6, [0.85, 0.72, 0.25]);
    [-1, 1].forEach(function (k) { var a = k > 0 ? 0.20 : -x, b = k > 0 ? x : -0.20; g.box(a, b, 0.10, 0.27, 0.80, 0.84, D); [a + 0.05, (a + b) / 2, b - 0.05].forEach(function (q) { g.tube([q, 0.25, 0.82], [q, 0.74, 0.81], 0.010, 0.010, 6, [0.92, 0.72, 0.16]); }); g.tube([a + 0.03, 0.74, 0.80], [b - 0.03, 0.74, 0.80], 0.020, 0.020, 8, [0.92, 0.72, 0.16]); [a + 0.05, b - 0.05].forEach(function (q) { g.tube([q, 0, 0.82], [q, 0.75, 0.81], 0.018, 0.018, 8, [0.92, 0.72, 0.16]); }); });   // 맨 앞자리 앞의 손잡이
    for (i = -5; i <= 0; i++) for (e = 0; e < 4; e++) { var c = [-0.92, -0.45, 0.45, 0.92][e]; z = i * ROW; s.box(c - 0.21, c + 0.21, SEAT - 0.10, SEAT, z - 0.20, z + 0.24, B); s.box(c - 0.21, c + 0.21, SEAT - 0.02, 1.02, z - 0.31, z - 0.20, B); s.box(c - 0.15, c + 0.15, 1.02, 1.16, z - 0.31, z - 0.22, B2); s.box(c - 0.17, c + 0.17, 0, SEAT - 0.10, z - 0.10, z + 0.06, D); }
    var a = new T3.Mesh(g.build(), std(f, { roughness: 0.8, metalness: 0, emissive: 0x6f737a, emissiveIntensity: 0.16 })), b = new T3.Mesh(s.build(), std(f, { roughness: 0.92, metalness: 0, emissive: 0x5b6672, emissiveIntensity: 0.16 })); [a, b].forEach(function (m) { m.receiveShadow = true; m.frustumCulled = false; o.add(m); });
  };
  // 안전띠 한 사람 몫: 무릎 위 + 어깨에서 허리로. side = 어깨 쪽(+1 왼쪽)
  TG.SafeProps.belt = function (o, f, K) {
    var g = new K.Geo(), C = [0.05, 0.055, 0.065], R = [0.80, 0.10, 0.08]; function strap(Q, w) { for (var i = 1; i < Q.length; i++) { var a = Q[i - 1], b = Q[i]; g.quad([a[0] - w[0], a[1] - w[1], a[2]], [b[0] - w[0], b[1] - w[1], b[2]], [b[0] + w[0], b[1] + w[1], b[2]], [a[0] + w[0], a[1] + w[1], a[2]], null, C); } }
    strap([[-0.20, 0.02, -0.14], [-0.17, 0.09, 0.03], [-0.08, 0.115, 0.135], [0.08, 0.115, 0.135], [0.17, 0.09, 0.03], [0.20, 0.02, -0.14]], [0, 0.021]); strap([[-0.15, 0.56, -0.19], [-0.125, 0.43, -0.02], [-0.06, 0.33, 0.085], [0.04, 0.22, 0.125], [0.13, 0.12, 0.09], [0.19, 0.03, -0.06]], [0.019, 0.010]); g.box(0.13, 0.19, 0.0, 0.085, 0.0, 0.05, R);
    var m = new T3.Mesh(g.build(), std(f, { roughness: 0.7, metalness: 0 })); m.frustumCulled = false; o.add(m);
  };

  // ───────── 큰 차가 도는 길: 앞바퀴는 정한 선을, 뒷바퀴는 끌려서 안쪽을 지난다 ─────────
  function bigTurn() {
    var F = P([[-90, 1.8], [-26, 1.8, 30], [-16, 1.35, 30], [0.2, 1.35, 7.5], [0.2, 11, 8], [-1.8, 18, 8], [-1.8, 90]]), WB = 5.8, D = 0.05, A = [], rx = -90, rz = 1.8, s; for (s = WB; s < F.len - 3; s += D) { var a = F.at(s, 0.02), d = Math.hypot(a.x - rx, a.z - rz); rx = a.x - (a.x - rx) / d * WB; rz = a.z - (a.z - rz) / d * WB; A.push([a.x, a.z, rx, rz]); }
    function get(s) { var i = Math.max(0, Math.min(A.length - 1, (s - WB) / D)), j = Math.floor(i), k = i - j, p = A[j], q = A[Math.min(A.length - 1, j + 1)]; return p.map(function (v, n) { return v + (q[n] - v) * k; }); }
    return { len: F.len, at: function (s) { var q = get(s); return { x: (q[0] + q[2]) / 2, z: (q[1] + q[3]) / 2, h: Math.atan2(q[0] - q[2], q[1] - q[3]) }; },
      steer: function (s) { var q = get(s), h = Math.atan2(q[0] - q[2], q[1] - q[3]), g = F.at(s, 0.3).h, d = g - h; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; },
      wheel: function (rear, s0, s1) { var o = [], s, q, h, n = rear ? 2 : 0; for (s = s0; s <= s1; s += 0.2) { q = get(s); h = Math.atan2(q[0] - q[2], q[1] - q[3]); o.push([q[n] - Math.cos(h) * 1.1, q[n + 1] + Math.sin(h) * 1.1]); } return o; } };   // 오른쪽(안쪽) 바퀴
  }

  // ⑨ 버스가 떠난 다음에 ─ 버스에서 내린 어린이
  TG.SafeStories.push(function () {
    var ew = P([[-110, 2.2], [90, 2.2]]), e2 = P([[-110, 1.8], [90, 1.8]]), we = P([[90, -1.8], [-90, -1.8]]), BX = -73.6, arr = [[0, 6], [3, 0]], KX = -79.95;
    return { id: 'bus', cls: 'kid', icon: '🚌', cue: { main: [[2.55, 'air', 0.9, 'bus'], [2.95, 'door', 0.9, 'bus']], wrong: [[6.75, 'buzz', 0.8, 'bus'], [6.85, 'door', 0.9, 'bus']], right: [[6.75, 'buzz', 0.8, 'bus'], [6.85, 'door', 0.9, 'bus'], [7.75, 'air', 0.7, 'bus'], [18.9, 'cross', 0.8], [21.0, 'cross', 0.8], [23.1, 'cross', 0.8]] }, name: '버스가 떠난 다음에', who: '어린이', mood: 'day', az: 250, el: 58, rule: '버스에서 내리면 버스를 먼저 보내고, 횡단보도로 건너요.', adult: '멈춘 버스 앞뒤에서는 아이가 나올 수 있습니다. 버스 옆을 지날 때는 바로 멈출 수 있는 속도로 가세요.', law: 'jaywalk', talk: '버스에서 내리면 제일 먼저 무엇을 할까?',
      sig: function (T) { return [T < 15.5 ? 'g' : T < 17 ? 'y' : 'r', 'r', 0]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', floor: function (x, z, f) { return f.T() < 6 && z < 3.47 ? 0.34 : f.stage.floorAt(x, z); }, tr: { main: [[0, -73.95, 2.95, { h: 0, hide: true }], [3.55, -73.95, 2.95, { h: 0, hide: false }], [5.65, -73.95, 5.5, { h: 0.55 }], [40, -73.95, 5.5]], wrong: [[6.6, -73.95, 5.5, { h: -HP }], [8.7, -79.5, 5.45], [9.2, KX, 4.9], [11.2, KX, 0.75, { h: PI, x: 'oh', look: -1.0 }], [40, KX, 0.75]], right: [[6.6, -73.95, 5.5, { h: PI, x: 'wave' }], [9.4, -73.95, 5.5, { h: PI, x: null, look: 0.8 }], [10.8, -73.95, 5.5, { look: -0.8 }], [12.4, -73.95, 5.5, { look: 0 }], [13.9, -16.4, 5.7], [17.6, -11.9, 5.3, { h: PI }], [18.4, -11.9, 5.3, { x: 'raise', look: 0.7 }], [19.6, -11.9, 5.3, { look: 0.3 }], [27.9, -11.7, -5.5, { h: 0.5, x: 'wave', look: 0 }], [40, -11.7, -5.5]] } },
        { id: 'mom', kind: 'civilian', v: 'm1', model: 'civilian', opt: { female: true, shirt: 0xd98f6a, pants: 0x3a4660 }, tr: { main: [[0, -84, -5.9, { h: 0.3 }], [40, -84, -5.9]], right: [[12.5, -10.2, -6.2, { h: 0 }], [25, -10.2, -6.2, { h: -0.4, x: 'wave' }], [40, -10.2, -6.2]] } },
        { id: 'man', kind: 'civilian', v: 'm2', model: 'civilian', opt: { shirt: 0x5c7f9e, pants: 0x2b2f38 }, tr: { main: [[0, -71.3, 7.3, { h: 2.6 }], [40, -71.3, 7.3]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -13.6, -5.8, { h: 0.3 }], [40, -13.6, -5.8]], right: [[25, -13.6, -5.8, { h: 0.6, x: 'thumb' }], [40, -13.6, -5.8]] } }],
      cars: [{ id: 'bus', type: 'bus', path: ew, mv: { main: { sp: V(BX + 110 - 9, arr) }, right: { sp: V(BX + 110 - 9, arr.concat([[7.8, 0], [11.5, 8]])) } } },
        { id: 'c1', type: 'suv', col: 0xeceeef, path: we, mv: { main: { sp: V(72.6, [[0, 8.33]]) }, wrong: { sp: V(72.6, [[0, 8.33], [10.6, 8.33], [11.79, 0]]) } } },
        { id: 'c2', type: 'sedan', col: 0x22406b, path: we, mv: { main: { sp: V(20, [[0, 8.33]]) }, wrong: { sp: V(20, [[0, 8.33], [10.5, 8.33], [13.4, 0]]) }, right: { sp: V(20, [[0, 8.33]]) } } },
        { id: 'c3', type: 'hatch', col: 0xb8332c, path: e2, mv: { main: { sp: V(-90, [[0, 8]]) }, wrong: { sp: V(-90, [[0, 8]]) }, right: { sp: V(25, [[0, 0], [8.3, 0], [11.0, 8.33], [16.3, 8.33], [19.3, 0]]) } } }],
      setup: function (f) { var s = f.prop('stop'); s.position.set(-69.7, 0.15, 4.75); f.prop('door'); },
      each: function (f, T) { var c = f.car('bus'), d = f.prop('door'); d.visible = !c.hid; d.position.set(c.x, 0, c.z); d.rotation.y = HP; d.open(f.sm((T - 2.95) / 0.75) * (1 - f.sm((T - 6.75) / 0.8))); }, close: function (f) { f.unprop(); },
      clips: {
        main: [
          { a: 0, z: 3.6, title: { t: '버스가 떠난 다음에', s: '집 앞 버스 정류장' }, cam: { p: [[-62.5, 2.6, 9.0], [-64.2, 2.2, 8.2]], l: [[-75, 1.3, 2.6], [-74.5, 1.3, 3.2]], f: [46, 42] } },
          { a: 3.95, z: 6.4, sub: { t: '하늘이가 버스에서 내렸어요. 집은 길 건너편이에요.' }, cam: { lon: 'kid', p: [[-71.9, 1.45, 8.3], [-72.3, 1.35, 7.9]], l: [0.1, 0.95, 0], f: [44, 40] } },
          { a: 6.5, pick: { q: '버스에서 내렸어요. 길을 어떻게 건널까요?', o: [{ i: '🏃', t: '버스 뒤로 건너요', go: 'wrong' }, { i: '🚌', t: '버스 먼저 보내요', ok: 1, go: 'right' }] }, cam: { on: 'kid', p: [[1.4, 1.1, 2.0], [1.2, 1.1, 1.7]], l: [-0.1, 0.9, 0], f: 38 } }],
        wrong: [
          { br: 'wrong', a: 6.8, z: 9.3, sub: { t: '금방 건너면 돼!', who: '하늘이', k: 'kid' }, cam: { p: [[-82.8, 1.25, 7.6], [-83.4, 1.2, 7.0]], l: [[-75.5, 0.9, 5.2], [-79.6, 0.85, 4.6]], f: 44 } },
          { br: 'wrong', a: 10.1, z: 11.8, rate: 0.45, fx: 'slow', s0: 'whoosh', ev: [[0.3, 'skidBurst'], [0.96, 'shake']], cam: { p: [[-84.2, 1.05, -1.9], [-83.6, 1.0, -1.5]], l: [[-79.2, 0.95, 1.6], [-78.6, 0.95, 0.2]], f: 52 }, foc: 'kid' },
          { br: 'wrong', a: 11.8, z: 13.9, sub: { t: '끼익! 차가 바로 앞에서 겨우 멈췄어요.' }, cam: { p: [[-82.0, 1.15, 2.5], [-82.2, 1.1, 2.2]], l: [-78.8, 0.9, -0.5], f: 48 } },
          { br: 'wrong', a: 9.3, z: 10.95, dur: 4.4, fx: 'pov', step: '운전석에서 보면?', sub: { t: '운전하는 사람 눈에는 커다란 버스만 보여요.' }, mark: { on: 'kid', t: '갑자기 나왔어요!', y: 0.8, at: 0.86 }, cam: { pov: 'c1', yaw: [0.05, 0.16], pit: -0.07, f: 54, ey: 1.45 } },
          { br: 'wrong', a: 10.1, z: 10.1, dur: 4.4, step: '하늘에서 보면?', sub: { t: '빨간 곳은 버스에 가려서 서로 안 보이는 자리예요.' }, wedge: { car: 'c1', a0: 0.205, a1: 0.52, far: 19 }, mark: { on: 'kid', t: '하늘이', y: 1.2 }, cam: { p: [[-74.4, 20, 5.4], [-74.8, 17.5, 4.6]], l: [-74.8, 0, 0.9], f: 44, hand: 0, pt: { p: [[-74.4, 31, 5.4], [-74.8, 29, 4.6]] } } },
          { br: 'wrong', a: 12.2, pick: { q: '괜찮아요. 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [-2.0, 1.1, 1.9], l: [0.1, 0.85, 0], f: 40 } }],
        rew: [{ br: 'wrong', a: 11.8, z: 6.8, dur: 2.1, fx: 'rew', s0: 'whoosh', cam: { p: [[-85.5, 2.4, -2.5], [-84.5, 2.0, 7.5]], l: [[-79, 0.9, 1], [-76, 0.9, 5]], f: 50 } }, { a: 6.5, pick: { q: '버스에서 내렸어요. 이번에는 어떻게 건널까요?', o: [{ i: '🏃', t: '버스 뒤로 건너요', go: 'wrong' }, { i: '🚌', t: '버스 먼저 보내요', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'kid', p: [[1.4, 1.1, 2.0], [1.2, 1.1, 1.7]], l: [-0.1, 0.9, 0], f: 38 } }],
        right: [
          { br: 'right', a: 6.8, z: 9.6, sub: { t: '버스야, 잘 가! 먼저 지나가.', who: '하늘이', k: 'kid' }, cam: { on: 'kid', p: [[-2.6, 1.25, 2.3], [-2.9, 1.25, 2.1]], l: [0.9, 0.95, -1.2], f: 46 } },
          { br: 'right', a: 9.8, z: 12.3, sub: { t: '버스가 가니까, 오는 차가 모두 보여요.' }, cam: { p: [[-78.6, 1.5, 6.3], [-78.3, 1.45, 6.1]], l: [[-70, 0.9, 1.0], [-71, 0.9, 0.6]], f: 54 } },
          { br: 'right', a: 14.2, z: 17.2, sub: { t: '차 사이로 건너지 않고, 횡단보도까지 걸어가요.' }, cam: { on: 'kid', p: [[3.6, 1.2, 1.5], [3.1, 1.15, 1.4]], l: [0, 0.85, -0.1], f: 42 } },
          { br: 'right', a: 18.95, z: 21.6, sub: { t: '초록불! 차가 멈춘 걸 보고, 손을 들고 건너요.', who: '하늘이', k: 'kid' }, cam: { p: [[-7.9, 1.3, 1.6], [-8.3, 1.25, 1.0]], l: [[-12.4, 0.95, 5.0], [-12.6, 0.95, 3.4]], f: 46 } },
          { br: 'right', a: 21.6, z: 24.0, sub: { t: '뛰지 않고 끝까지 걸어요.' }, cam: { p: [[-14.6, 1.2, -4.6], [-14.4, 1.2, -4.9]], l: [[-11.9, 0.9, 2.4], [-11.8, 0.9, -0.2]], f: 46 } },
          { br: 'right', a: 28.3, z: 31.5, s0: 'jingle', sub: { t: '참 잘했어요! 버스를 먼저 보내면 길이 보여요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-11.2, 1.3, -1.7], [-11.4, 1.3, -2.0]], l: [-11.9, 1.0, -6.0], f: 50 } }]
      } };
  });

  // ⑩ 하얀 불은 뒤로 온다는 말 ─ 후진하는 차
  TG.SafeStories.push(function () {
    var out = P([[1.8, 80], [1.8, 24, 5.5], [60, 24]]), A0 = out.near(11.86, 24), KX = 6.05;
    return { id: 'back', cls: 'kid', icon: '🔦', cue: { main: [[4.45, 'shift', 1, 'van']], right: [[17.1, 'shift', 1, 'van']] }, hear: function (f, T, br, d, hit) { var on = T > 4.55 && !(br === 'right' && T > 17.0) && !(br === 'wrong' && T > 8.35); f.bp = on ? (f.bp || 0) - d : 0; if (on && f.bp <= 0) { f.bp = 0.72; hit('beep', 0.9, 'van'); } }, name: '하얀 불은 “뒤로 가요”', who: '어린이', mood: 'day', az: 250, el: 46, rule: '차 뒤에 하얀 불이 켜지면 멈춰요. 두 걸음 물러서서 기다려요.', adult: '뒤로 가기 전에는 차 뒤를 직접 보고 출발하세요. 키가 작은 아이는 거울에 보이지 않을 수 있습니다.', law: 'unsafe', talk: '주차된 차에서 하얀 불을 찾아볼까?',
      sig: function () { return ['g', 'r', 0]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, KX, 15.6, { h: 0 }], [4.6, KX, 21.1, { h: 0.5 }], [40, KX, 21.1]], wrong: [[5.5, KX, 21.1, { h: 0 }], [7.6, KX - 0.1, 24.0, { h: HP, x: 'oh', look: 0 }], [40, KX - 0.1, 24.0]], right: [[5.6, KX, 21.1, { h: 0 }], [6.1, KX, 21.1], [7.9, KX + 0.2, 19.5, { h: 0.35, back: 1 }], [18.2, KX + 0.2, 19.5, { h: 0.1, look: 0.7 }], [19.0, KX + 0.2, 19.5, { look: -0.7 }], [19.8, KX + 0.2, 19.5, { look: 0 }], [27, KX, 28.6, { h: -0.6, x: 'wave' }], [40, KX, 28.6]] } },
        { id: 'mj', name: '민지', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: [[0, KX + 0.9, 14.5, { h: 0 }], [5.0, KX + 0.75, 19.9, { h: 0.3 }], [40, KX + 0.75, 19.9]], right: [[5.6, KX + 0.75, 19.9, { h: 0.2 }], [6.2, KX + 0.75, 19.9], [7.9, KX + 0.9, 18.3, { h: 0.3, back: 1 }], [20.0, KX + 0.9, 18.5], [27.6, KX + 0.9, 27.5, { h: -0.4, x: 'clap' }], [40, KX + 0.9, 27.5]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, 6.6, 35, { h: PI }], [40, 6.6, 35]], right: [[20, 6.4, 33, { h: PI }], [25, 6.1, 30.6, { h: PI, x: 'thumb' }], [40, 6.1, 30.6]] } }],
      cars: [{ id: 'van', type: 'van', col: 0xdfe3e6, path: out, mv: { main: { sp: V(A0, [[0, 0]]) }, wrong: { sp: V(A0, [[6.0, 0], [6.8, -1.6], [7.7, -1.6], [8.3, 0]]) }, right: { sp: V(A0, [[7.6, 0], [8.8, -1.5], [16.0, -1.5], [17.2, 0]]) } } },
        { id: 'c1', type: 'sedan', col: 0x22406b, path: P([[-1.8, -90], [-1.8, 90]]), mv: { main: { sp: V(50, [[0, 7]]) } } }],
      setup: function (f) { f.prop('drive'); f.prop('rlamp').visible = false; }, close: function (f) { f.unprop(); },
      each: function (f, T, br) { var c = f.car('van'), r = f.prop('rlamp'), s = Math.sin(c.h), k = Math.cos(c.h), G = function (d) { var x = c.x + s * d, z = c.z + k * d; return x > 4.5 ? 0.16 : x > 3.55 ? 0.16 * (x - 3.55) / 0.95 : 0; }, a = G(1.5), b = G(-1.5), lit = T > 4.5 && !(br === 'right' && T > 17.1); c.y = (a + b) / 2; c.pitch = Math.atan2(b - a, 3.0); c.brake = Math.abs(c.v) < 0.05 || (br === 'wrong' && T > 7.7); r.visible = lit; r.position.set(c.x - s * 2.56, c.y + 0.86 + 2.56 * Math.sin(c.pitch), c.z - k * 2.56); r.rotation.y = c.h; },
      clips: {
        main: [
          { a: 0, z: 3.6, title: { t: '하얀 불은 “뒤로 가요”', s: '학교 정문 앞' }, cam: { p: [[1.6, 2.6, 30.5], [2.4, 2.2, 29.0]], l: [[7.4, 1.0, 20.5], [7.6, 1.0, 21.5]], f: [46, 42] } },
          { a: 3.6, z: 5.3, ev: [[0.52, 'bell']], sub: { t: '어? 차 뒤에 하얀 불이 켜졌어요.' }, cam: { p: [[4.9, 1.15, 22.6], [5.4, 1.1, 22.9]], l: [10.0, 0.95, 24.1], f: [44, 38] } },
          { a: 5.4, pick: { q: '하얀 불이 켜진 차예요. 어떻게 할까요?', o: [{ i: '🏃', t: '얼른 지나가요', go: 'wrong' }, { i: '✋', t: '멈춰서 기다려요', ok: 1, go: 'right' }] }, cam: { p: [[2.6, 1.5, 19.0], [3.0, 1.45, 19.4]], l: [7.6, 0.9, 22.6], f: 50 } }],
        wrong: [
          { br: 'wrong', a: 5.7, z: 7.0, sub: { t: '가만히 있네? 지나가자!', who: '하늘이', k: 'kid' }, cam: { p: [[3.0, 1.1, 26.6], [3.2, 1.05, 26.9]], l: [[6.2, 0.85, 21.6], [6.8, 0.85, 23.2]], f: 46 } },
          { br: 'wrong', a: 6.9, z: 8.35, rate: 0.48, fx: 'slow', s0: 'whoosh', ev: [[0.5, 'skidBurst'], [0.95, 'shake']], cam: { p: [[4.4, 0.75, 21.4], [4.6, 0.8, 21.7]], l: [[7.6, 0.85, 24.0], [6.9, 0.85, 24.1]], f: 50 }, foc: 'kid' },
          { br: 'wrong', a: 8.4, z: 10.6, sub: { t: '뒤로 오던 차가 겨우 멈췄어요.' }, cam: { p: [[3.3, 1.2, 25.9], [3.1, 1.2, 25.7]], l: [7.2, 0.9, 24.0], f: 46 } },
          { br: 'wrong', a: 8.4, z: 8.4, dur: 4.6, step: '하늘에서 보면?', sub: { t: '차 바로 뒤는 운전하는 사람이 잘 못 보는 자리예요.' }, wedge: { car: 'van', a0: PI - 0.34, a1: PI + 0.52, far: 7.4 }, mark: { on: 'kid', t: '하늘이', y: 1.1 }, cam: { p: [[7.6, 13.5, 26.4], [7.4, 11.5, 25.8]], l: [7.4, 0, 23.9], f: 44, hand: 0 } },
          { br: 'wrong', a: 8.6, pick: { q: '괜찮아요. 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [-1.9, 1.05, 1.7], l: [0.1, 0.85, 0], f: 40 } }],
        rew: [{ br: 'wrong', a: 8.4, z: 5.7, dur: 1.9, fx: 'rew', s0: 'whoosh', cam: { p: [2.4, 2.2, 27.6], l: [7.2, 0.9, 23.0], f: 50 } }, { a: 5.4, pick: { q: '하얀 불이 켜졌어요. 이번에는?', o: [{ i: '🏃', t: '얼른 지나가요', go: 'wrong' }, { i: '✋', t: '멈춰서 기다려요', ok: 1, go: 'right' }] }, wait: 2.6, cam: { p: [[2.6, 1.5, 19.0], [3.0, 1.45, 19.4]], l: [7.6, 0.9, 22.6], f: 50 } }],
        right: [
          { br: 'right', a: 5.8, z: 8.2, sub: { t: '하얀 불은 뒤로 온다는 신호야. 두 걸음 뒤로!', who: '하늘이', k: 'kid' }, cam: { p: [[3.4, 1.15, 22.9], [3.5, 1.1, 22.5]], l: [[6.5, 0.9, 20.9], [6.6, 0.9, 19.5]], f: 44 } },
          { br: 'right', a: 9.2, z: 12.4, sub: { t: '차가 다 나올 때까지 그 자리에서 기다려요.' }, cam: { p: [[7.9, 1.35, 17.2], [7.9, 1.35, 17.3]], l: [[6.9, 1.0, 24], [5.4, 1.0, 24]], f: 50 } },
          { br: 'right', a: 15.2, z: 17.6, sub: { t: '하얀 불이 꺼지고 차가 멈췄어요.' }, cam: { p: [[-3.4, 2.2, 27.0], [-3.2, 2.0, 27.0]], l: [3.2, 0.9, 27.6], f: 50 } },
          { br: 'right', a: 18.3, z: 22.4, sub: { t: '양쪽을 살피고, 이제 지나가요.' }, cam: { p: [[3.0, 1.3, 23.4], [2.8, 1.3, 25.2]], l: [[6.4, 0.9, 19.6], [6.3, 0.9, 22.6]], f: 46 } },
          { br: 'right', a: 27.2, z: 30.2, s0: 'jingle', sub: { t: '자동차가 하는 말을 알아들었네요. 최고예요!', who: '교통경찰', k: 'officer' }, cam: { p: [[2.6, 1.3, 27.2], [2.8, 1.3, 27.4]], l: [6.3, 1.0, 29.2], f: 48 } }]
      } };
  });

  // ⑪ 큰 차는 뒷바퀴가 안쪽으로 ─ 모퉁이에 선 어린이
  TG.SafeStories.push(function () {
    var B = bigTurn(), v = 4.2, S0 = 46, KA = [-5.52, 5.52], KB = [-7.15, 7.15], FAC = 2.36, sp = V(S0, [[0, 6], [5, 6], [7.2, v], [40, v]]);
    return { id: 'big', cls: 'kid', icon: '🚛', hear: function (f, T, br, d, hit) { f.bp = (f.bp || 0) - d; if (f.bp <= 0 && T > 2 && T < 12) { f.bp = 0.74; hit('blink', 0.7, 'bus'); } }, name: '큰 차가 돌 때는 두 걸음 뒤로', who: '어린이', mood: 'day', az: 116, el: 44, rule: '큰 차가 돌 때는 두 걸음 물러서요. 뒷바퀴는 안쪽으로 지나가요.', adult: '버스와 화물차는 뒷바퀴가 앞바퀴보다 안쪽으로 돕니다. 이 차이를 내륜차라고 해요. 돌기 전에 오른쪽 모퉁이를 꼭 살펴 주세요.', law: 'unsafe', talk: '모퉁이에서는 몇 걸음 뒤에 서면 좋을까?',
      sig: function (T) { return ['g', 'r', 0]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, -10.6, 8.6, { h: FAC }], [3.6, -6.3, 6.3, { h: FAC }], [40, -6.3, 6.3]], wrong: [[6.2, -6.3, 6.3, { h: FAC }], [7.15, KA[0], KA[1], { h: FAC }], [8.2, KA[0], KA[1], { look: 0.7 }], [9.5, KA[0], KA[1], { x: 'oh', look: 0.2 }], [40, KA[0], KA[1]]], right: [[6.2, -6.3, 6.3, { h: FAC }], [7.6, KB[0], KB[1], { h: FAC, back: 1 }], [8.6, KB[0], KB[1], { h: FAC, x: null, look: 0.6 }], [14.5, KB[0], KB[1], { x: 'wave', look: -0.4 }], [40, KB[0], KB[1]]] } },
        { id: 'mj', name: '민지', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: [[0, -11.4, 9.6, { h: FAC }], [4.4, -7.5, 8.3, { h: FAC }], [40, -7.5, 8.3]], wrong: [[6.2, -7.5, 8.3, { h: FAC }], [9.5, -7.5, 8.3, { x: 'oh' }], [40, -7.5, 8.3]], right: [[6.2, -7.5, 8.3, { h: FAC }], [14.8, -7.5, 8.3, { x: 'clap' }], [40, -7.5, 8.3]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -10.4, 6.5, { h: 2.0 }], [40, -10.4, 6.5]], right: [[15, -10.4, 6.5, { h: 1.9 }], [16.5, -9.3, 6.2, { h: 1.9, x: 'thumb' }], [40, -9.3, 6.2]] } }],
      cars: [{ id: 'bus', type: 'bus', path: B, ind: function () { return 1; }, mv: { main: { sp: sp } } },
        { id: 'c1', type: 'sedan', col: 0xf1f2f3, path: P([[90, -1.8], [-90, -1.8]]), mv: { main: { sp: V(40, [[0, 8]]) } } },
        { id: 'c2', type: 'hatch', col: 0x22406b, path: P([[1.8, 90], [1.8, -90]]), mv: { main: { sp: V(69.8, [[0, 0]]) } } }],
      setup: function (f) { [1, 2].forEach(function (i) { f.prop('trail', i).visible = false; }); f.prop('trail', 1).set(B.wheel(false, 82, 112), 0.13, 0x12a8ff); f.prop('trail', 2).set(B.wheel(true, 82, 112), 0.13, 0xff3b2a); }, close: function (f) { f.unprop(); },
      each: function (f) { var c = f.car('bus'); c.steer = Math.max(-0.75, Math.min(0.75, B.steer(c.spin))); [1, 2].forEach(function (i) { f.prop('trail', i).visible = false; }); },
      clips: {
        main: [
          { a: 0, z: 3.5, title: { t: '큰 차가 돌 때는 두 걸음 뒤로', s: '길모퉁이' }, cam: { p: [[-1.5, 2.6, 0.6], [-2.4, 2.2, 1.6]], l: [[-9, 1.0, 7.4], [-7.2, 1.0, 7.0]], f: [48, 42] } },
          { a: 3.5, z: 5.9, sub: { t: '커다란 버스가 오른쪽으로 돌려고 해요.' }, cam: { p: [[-3.4, 1.5, 7.6], [-3.9, 1.45, 7.5]], l: [[-22, 1.4, 1.8], [-16, 1.4, 1.8]], f: 46 } },
          { a: 6.0, pick: { q: '버스가 돌아요. 어디에 서 있을까요?', o: [{ i: '👟', t: '찻길 바로 앞', go: 'wrong' }, { i: '👣', t: '두 걸음 뒤로', ok: 1, go: 'right' }] }, cam: { on: 'kid', p: [[1.9, 1.15, -0.5], [1.6, 1.1, -0.4]], l: [0, 0.9, 0], f: 40 } }],
        wrong: [
          { br: 'wrong', a: 6.7, z: 8.7, dur: 2.6, sub: { t: '앞바퀴는 저만큼 멀리 지나갔어요.' }, cam: { p: [[-8.6, 1.25, 6.5], [-8.4, 1.2, 6.4]], l: [[-5.0, 0.95, 3.6], [-3.0, 0.9, 4.6]], f: 52 } },
          { br: 'wrong', a: 8.7, z: 10.5, rate: 0.42, fx: 'slow', ev: [[0.40, 'whoosh'], [0.52, 'shake']], sub: { t: '그런데 뒷바퀴는 바로 코앞으로!' }, cam: { p: [[-7.6, 0.62, 4.35], [-7.35, 0.62, 4.4]], l: [[-4.9, 0.72, 4.9], [-4.5, 0.70, 5.4]], f: 60 }, foc: 'kid' },
          { br: 'wrong', a: 10.5, z: 10.5, dur: 6.2, step: '하늘에서 보면?', sub: { t: '파란 길은 앞바퀴, 빨간 길은 뒷바퀴. 뒷바퀴가 훨씬 안쪽이에요.' }, tick: function (f, u) { var a = f.prop('trail', 1), b = f.prop('trail', 2); a.visible = true; b.visible = u > 0.3; a.draw(f.sm(u / 0.35)); b.draw(f.sm((u - 0.3) / 0.4)); f.car('bus').hid = u > 0.2; }, mark: { on: 'kid', t: '하늘이', y: 1.2 }, cam: { p: [[-3.4, 17, 9.5], [-3.4, 15, 8.8]], l: [-3.4, 0, 6.6], f: 46, hand: 0 } },
          { br: 'wrong', a: 13.2, pick: { q: '깜짝 놀랐지요? 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [1.7, 1.1, -1.5], l: [0, 0.88, 0], f: 40 } }],
        rew: [{ br: 'wrong', a: 10.5, z: 6.2, dur: 2.1, fx: 'rew', s0: 'whoosh', cam: { p: [-10.0, 3.3, 10.8], l: [-4.2, 1.0, 4.2], f: 56 } }, { a: 6.0, pick: { q: '버스가 돌아요. 이번에는 어디에 설까요?', o: [{ i: '👟', t: '찻길 바로 앞', go: 'wrong' }, { i: '👣', t: '두 걸음 뒤로', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'kid', p: [[1.9, 1.15, -0.5], [1.6, 1.1, -0.4]], l: [0, 0.9, 0], f: 40 } }],
        right: [
          { br: 'right', a: 6.2, z: 8.4, sub: { t: '큰 차다! 두 걸음 뒤로.', who: '하늘이', k: 'kid' }, cam: { p: [[-4.2, 1.1, 5.4], [-4.3, 1.1, 5.5]], l: [[-6.4, 0.9, 6.5], [-7.0, 0.9, 7.1]], f: 46 } },
          { br: 'right', a: 7.8, z: 11.2, sub: { t: '뒷바퀴까지 다 지나갈 때를 기다려요.' }, cam: { p: [[-10.0, 1.55, 7.9], [-10.0, 1.55, 7.9]], l: [[-5.0, 1.0, 5.0], [-4.0, 1.0, 6.4]], f: 54 } },
          { br: 'right', a: 11.0, z: 11.0, dur: 4.4, step: '하늘에서 보면?', sub: { t: '빨간 길과 하늘이 사이가 넉넉해요.' }, tick: function (f) { var b = f.prop('trail', 2); b.visible = true; b.draw(1); f.car('bus').hid = true; }, mark: { on: 'kid', t: '안전해요', y: 1.2 }, cam: { p: [[-4.4, 13.5, 9.5], [-4.4, 12.2, 9.0]], l: [-4.6, 0, 7.0], f: 46, hand: 0 } },
          { br: 'right', a: 16.6, z: 19.6, s0: 'jingle', sub: { t: '잘했어요! 모퉁이에서는 두 걸음 뒤가 안전해요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-4.6, 1.35, 5.6], [-4.8, 1.35, 5.8]], l: [-8.3, 1.0, 7.2], f: 48 } }]
      } };
  });

  // ⑫ 버스에서도 딸깍 ─ 체험학습 버스의 안전띠
  TG.SafeStories.push(function () {
    var ew = P([[-110, 1.8], [90, 1.8]]), FL = 0.92, v = 8.33, S = [[0, v], [7.4, v], [9.1, 0]], sp = V(6, S), ZR = 0.02;
    // 버스가 초속 4.9m²로 설 때의 가방: 의자 위를 미끄러지다(마찰 0.3) 앞 끝에서 떨어져 바닥에서 미끄러지고 앞 칸막이에 살짝 튕긴다. [앞으로 간 거리, 가운데 높이, 앞으로 넘어간 각]
    var BAG = (function () { var z = -0.02, y = SEAT + 0.17, vz = 0, vy = 0, a = 0, w = 0, on = true, out = [], D = 1 / 240, i, t, b, mu; for (i = 0; i < 240 * 5; i++) { t = 7.4 + i * D; if (i % 4 === 0) out.push([z, y, a]); b = -sp(t).a; if (on) { mu = 0.30 * 9.8; if (vz > 0 || b > mu) vz = Math.max(0, vz + (b - mu) * D); z += vz * D; if (z > 0.20) { on = false; w = 2.2; } } else if (y > 0.105 || vy > 0) { vz += b * D; vy -= 9.8 * D; z += vz * D; y += vy * D; w += 9 * D * (a < 1.2 ? 1 : -1); a = Math.min(1.5, a + Math.max(0, w) * D); if (y < 0.105 && vy < 0) { y = 0.105; vy = vy < -0.9 ? -vy * 0.18 : 0; } } else { mu = 0.45 * 9.8 * D; vz += b * D; vz = Math.abs(vz) < mu ? 0 : vz - (vz > 0 ? mu : -mu); z += vz * D; a += (1.5708 - a) * Math.min(1, D * 14); } if (!on && z > 0.62) { z = 0.62; if (vz > 0) vz *= -0.22; } } return out; })();
    function bagAt(T) { var i = Math.max(0, Math.min(BAG.length - 2, (T - 7.4) * 60)), j = Math.floor(i), k = i - j, p = BAG[j], q = BAG[j + 1]; return [0, 1, 2].map(function (n) { return p[n] + (q[n] - p[n]) * k; }); }
    function acc(t) { return sp(t).a; } function throwOf(f, T) { return Math.max(-0.35, -f.spring(acc, T, 0.95, 0.42) / 4.9); }   // 몸이 앞으로 쏠린 정도(1 = 멈추는 힘과 맞섬). 선 뒤에는 뒤로 돌아온다
    function at(T, lx, lz) { var s = sp.call ? sp(T) : 0; return [-110 + s.s + lz, 1.8 - lx]; }   // 동쪽으로 곧게 가는 버스: 앞 = +x, 왼쪽(+lx) = −z
    function rider(lx, lz, o) { o = o || {}; return function (m, T, f) { var b = f.br(), k = b === 'main' ? 0 : throwOf(f, T), free = b === 'wrong', g = free ? f.sm((T - 7.55) / 0.5) * (1 - 0.6 * f.sm((T - 9.6) / 1.2)) : 0, p = at(T, lx, lz + (free ? 0.13 * f.sm((T - 7.5) / 0.6) * (1 - 0.5 * f.sm((T - 9.8) / 1.4)) : 0.012 * Math.max(0, k)) * (o.free === undefined ? 1 : o.free)); m.x = p[0]; m.z = p[1]; m.h = HP + (o.turn || 0) * (1 - g); m.v = 0; m.sit = true; m.lift = FL + (o.up || 0.14); m.crouch = 0; m.hidd = false; m.look = (o.look || 0) * (1 - g); m.lean = free ? 0.26 * k : 0.13 * k; m.set(free && g > 0.15 ? 'push' : 'idle'); m.xact = free && T > 7.6 ? null : (o.x && o.x(T, b)) || null; }; }
    function hail(T, b) { return b === 'main' && T > 2.6 && T < 4.6 ? 'wave' : b === 'right' && T > 10.3 ? 'thumb' : null; }
    return { id: 'belt', cls: 'kid', icon: '💺', cue: { right: [[5.25, 'strap', 1, 'mj'], [5.5, 'click', 1, 'mj'], [5.55, 'strap', 1, 'kid'], [5.78, 'click', 1, 'kid'], [6.4, 'slide', 0.5, 'kid'], [9.15, 'air', 0.6, 'bus']], wrong: [[7.55, 'slide', 1.1, 'kid'], [8.18, 'thud', 1, 'kid'], [8.42, 'thud', 0.4, 'kid'], [9.15, 'air', 0.6, 'bus']] }, name: '버스에서도 딸깍!', who: '어린이', mood: 'day', az: 200, el: 46, rule: '차에 타면 어느 자리든 안전띠부터 딸깍! 가방은 의자 밑에.', adult: '뒷자리와 단체버스도 똑같이 매야 합니다. 출발하기 전에 모두 맸는지 어른이 확인해 주세요.', law: 'seatbelt', talk: '우리 차에서 안전띠 소리, 누가 먼저 낼까?',
      sig: function (T) { return [T < 6.6 ? 'g' : T < 8 ? 'y' : 'r', 'r', 0]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: rider(-0.45, ZR, { look: -0.35, x: hail }) } },
        { id: 'mj', name: '민지', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: rider(-0.92, ZR, { look: 0.45 }) } },
        { id: 'k3', kind: 'kid', v: '3', model: 'kid', opt: { shirt: 0x3c8a5a }, tr: { main: rider(0.45, ZR - 0.86, { look: 0.3, free: 0.6 }) } },
        { id: 'k4', kind: 'kid', v: '4f', model: 'kidf', opt: { female: true, shirt: 0xd98f6a }, tr: { main: rider(-0.45, ZR - 1.72, { free: 0.6 }) } },
        { id: 'tch', name: '선생님', kind: 'civilian', v: 'tc', model: 'civilian', opt: { female: true, shirt: 0x2f6f8f, pants: 0x33383f }, tr: { main: function (m, T, f) { var b = f.br(), p = at(T, 0.45, 0.86 * 2 + ZR), on = b === 'right' && T > 9.9; if (on) p = at(T, 0.02, 1.35); m.x = p[0]; m.z = p[1]; m.h = on ? -HP : HP; m.v = 0; m.sit = !on; m.lift = FL + (on ? 0 : 0.02); m.look = 0; m.crouch = 0; m.hidd = !on; m.set('idle'); m.xact = on ? 'thumb' : null; } } }],
      cars: [{ id: 'bus', type: 'gbus', path: ew, mv: { main: { sp: sp } } },
        { id: 'c1', type: 'sedan', col: 0xb8332c, path: ew, mv: { main: { sp: V(24.5, [[0, v], [6.9, v], [8.4, 0]]) } } },
        { id: 'c2', type: 'suv', col: 0xeceeef, path: P([[90, -1.8], [-90, -1.8]]), mv: { main: { sp: V(20, [[0, 8]]) } } }, { id: 'c3', type: 'hatch', col: 0x22406b, path: P([[90, -1.8], [-90, -1.8]]), mv: { main: { sp: V(64, [[0, 8]]) } } }],
      setup: function (f) { f.prop('bsign'); f.prop('coach').visible = false; f.prop('belt', 1).visible = false; f.prop('belt', 2).visible = false; f.prop('pack'); },
      close: function (f) { f.unprop(); ['kid', 'mj', 'k3', 'k4', 'tch'].forEach(function (k) { var m = f.actor(k); if (m) { m.sit = false; m.lift = undefined; m.lean = 0; } }); },
      each: function (f, T, br) {
        var c = f.car('bus'), G = f.prop('coach'), inn = !!f.inside; G.visible = inn; c.hid = inn; var bs = f.prop('bsign'); bs.visible = !inn; bs.position.set(c.x, 0, c.z); bs.rotation.y = HP; G.position.set(c.x, FL, c.z); G.rotation.y = HP; ['kid', 'mj', 'k3', 'k4', 'tch'].forEach(function (k) { if (!inn) f.actor(k).hidd = true; var m = f.actor(k); m.show(!m.hidd); });
        [[1, -0.45], [2, -0.92]].forEach(function (q) { var b = f.prop('belt', q[0]), p = at(T, q[1], ZR); b.visible = inn && br === 'right' && T > (q[0] === 1 ? 5.75 : 5.5); b.position.set(p[0], FL + SEAT, p[1]); b.rotation.order = 'YXZ'; b.rotation.set((f.actor(q[0] === 1 ? 'kid' : 'mj').lean || 0) * 0.7, HP, 0); });
        var b = f.prop('pack'); b.visible = inn; b.rotation.order = 'YXZ'; if (br === 'right') { var p = at(T, -0.45, ZR + 0.06); b.position.set(p[0], FL, p[1]); b.rotation.set(1.4, HP, 0); b.scale.setScalar(0.72); } else { var q = br === 'wrong' ? bagAt(T) : [-0.02, SEAT + 0.17, 0], e = at(T, 0.45, q[0] - 0.17 * Math.sin(q[2])); b.position.set(e[0], FL + q[1] - 0.17 * Math.cos(q[2]), e[1]); b.rotation.set(q[2], HP, 0); b.scale.setScalar(1); }
      },
      clips: {
        main: [
          { a: 0, z: 3.0, title: { t: '버스에서도 딸깍!', s: '체험학습 가는 날' }, on: function (f) { f.inside = 0; }, cam: { on: 'bus', p: [[13.0, 1.7, -2.4], [10.8, 1.6, -2.0]], l: [1.5, 1.5, 0], f: [48, 44] } },
          { a: 3.0, z: 5.0, sub: { t: '와, 체험학습 간다!', who: '하늘이', k: 'kid' }, on: function (f) { f.inside = 1; }, cam: { on: 'bus', p: [[1.95, 2.10, -0.10], [1.75, 2.06, 0.0]], l: [-0.1, 1.62, 0.62], f: 50 } },
          { a: 5.0, slow: 0.01, pick: { q: '금방 도착한대요. 안전띠는 어떻게 할까요?', o: [{ i: '🙅', t: '그냥 갈래요', go: 'wrong' }, { i: '💺', t: '딸깍! 바로 매요', ok: 1, go: 'right' }] }, on: function (f) { f.inside = 1; }, cam: { on: 'bus', p: [[1.50, 2.02, 0.16], [1.40, 2.00, 0.20]], l: [0, 1.60, 0.66], f: 46 } }],
        wrong: [
          { br: 'wrong', a: 5.2, z: 7.3, on: function (f) { f.inside = 1; }, sub: { t: '조금만 가면 되니까 괜찮아!', who: '하늘이', k: 'kid' }, cam: { on: 'bus', p: [[1.85, 2.12, -0.30], [1.7, 2.08, -0.22]], l: [-0.1, 1.60, 0.42], f: 52 } },
          { br: 'wrong', a: 7.0, z: 8.3, rate: 0.8, on: function (f) { f.inside = 0; }, ev: [[0.25, 'skidBurst'], [0.95, 'shake']], sub: { t: '앞차가 갑자기 멈췄어요!' }, cam: { on: 'bus', p: [[11.5, 2.3, -7.4], [11.0, 2.0, -6.6]], l: [[10.4, 1.0, 0], [9.6, 1.0, 0]], f: 74 } },
          { br: 'wrong', a: 7.45, z: 9.2, rate: 0.42, fx: 'slow', s0: 'whoosh', on: function (f) { f.inside = 1; }, sub: { t: '가방이 휙! 몸도 앞으로 쏠려요.' }, cam: { on: 'bus', p: [[1.95, 2.42, -0.34], [2.02, 2.42, -0.30]], l: [0.25, 1.36, 0.16], f: 60 } },
          { br: 'wrong', a: 9.6, z: 11.8, on: function (f) { f.inside = 1; }, sub: { t: '앞 손잡이를 붙잡아서 다행이에요. 깜짝 놀랐지요?' }, cam: { on: 'bus', p: [[1.9, 2.1, 0.0], [1.8, 2.08, 0.04]], l: [0.15, 1.58, 0.62], f: 50 } },
          { br: 'wrong', a: 11.8, pick: { q: '괜찮아요. 다시 골라 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'bus', p: [1.7, 2.06, 0.10], l: [0.1, 1.60, 0.62], f: 48 } }],
        rew: [{ br: 'wrong', a: 9.2, z: 5.2, dur: 1.9, fx: 'rew', s0: 'whoosh', on: function (f) { f.inside = 1; }, cam: { on: 'bus', p: [2.15, 2.2, -0.34], l: [0.1, 1.5, 0.25], f: 60 } }, { a: 5.0, slow: 0.01, pick: { q: '안전띠, 이번에는 어떻게 할까요?', o: [{ i: '🙅', t: '그냥 갈래요', go: 'wrong' }, { i: '💺', t: '딸깍! 바로 매요', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'bus', p: [[1.50, 2.02, 0.16], [1.40, 2.00, 0.20]], l: [0, 1.60, 0.66], f: 46 } }],
        right: [
          { br: 'right', a: 5.2, z: 7.3, on: function (f) { f.inside = 1; }, ev: [[0.15, 'totDing'], [0.27, 'totDing']], sub: { t: '딸깍! 가방은 의자 밑에 쏙.', who: '하늘이', k: 'kid' }, cam: { on: 'bus', p: [[1.45, 1.92, 0.20], [1.22, 1.86, 0.30]], l: [0.03, 1.46, 0.60], f: 46 } },
          { br: 'right', a: 7.35, z: 9.2, rate: 0.55, fx: 'slow', on: function (f) { f.inside = 1; }, ev: [[0.05, 'skidBurst']], sub: { t: '버스가 갑자기 멈춰도, 띠가 꼭 잡아 줘요.' }, cam: { on: 'bus', p: [[1.85, 2.10, -0.10], [1.75, 2.06, -0.04]], l: [0.05, 1.54, 0.5], f: 52 } },
          { br: 'right', a: 10.2, z: 13.4, s0: 'jingle', on: function (f) { f.inside = 1; }, sub: { t: '모두 딸깍 했네요. 참 잘했어요!', who: '선생님', k: 'officer' }, cam: { on: 'bus', p: [[-1.5, 2.36, -0.10], [-1.35, 2.34, -0.08]], l: [1.2, 1.92, 0.12], f: 58 } }]
      } };
  });

  // ⑬ 버스는 또 와요 ─ 걸으며 휴대전화 · 무단횡단
  TG.SafeStories.push(function () {
    var ew = P([[-110, 2.2], [90, 2.2]]), we = P([[90, -1.8], [-90, -1.8]]), BX = -73.6, JX = -70.2;
    return { id: 'walk', cls: 'bike', icon: '📵', cue: { main: [[0.9, 'msg', 0.9, 'jun'], [3.45, 'tune', 1.3], [3.9, 'msg', 1.2], [4.25, 'tune', 1.3], [4.55, 'msg', 1.2], [5.45, 'air', 1, 'bus']], right: [[7.45, 'click', 0.25, 'jun'], [8.35, 'buzz', 0.5, 'bus'], [18.9, 'cross', 0.8], [21.0, 'cross', 0.8], [23.1, 'cross', 0.8]] }, name: '버스는 또 와요', who: '청소년', mood: 'day', az: 236, el: 62, rule: '걸을 때 휴대전화는 주머니에. 급해도 뛰지 말고 횡단보도로!', adult: '화면을 보며 걸으면 차가 오는 것을 늦게 알아챕니다. 정류장 둘레에서는 뛰어나오는 사람이 있을 수 있으니 속도를 줄여 주세요.', law: 'jaywalk', talk: '걸을 때 휴대전화는 어디에 넣을까?',
      sig: function (T) { return [T < 15.5 ? 'g' : T < 17 ? 'y' : 'r', 'r', 0]; },
      people: [
        { id: 'jun', name: '준호', kind: 'civilian', v: 'teen', model: 'teen', opt: { model: 'teen', shirt: 0x2f5fc4, pants: 0x2b2f38 }, tr: { main: [[0, -64.1, -5.6, { h: -HP, x: 'phone' }], [5.2, JX, -5.3, { h: 0.55 }], [40, JX, -5.3]], wrong: [[6.4, JX, -5.3, { h: 0, x: 'phone' }], [7.1, JX, -5.2], [8.2, JX - 0.05, -2.55, { h: 0, x: 'oh', look: 1.0 }], [40, JX - 0.05, -2.55]], right: [[6.4, JX, -5.3, { h: 0.2, x: 'phone' }], [7.6, JX, -5.3, { h: 0.2, x: null }], [8.4, JX, -5.3, { h: HP }], [12.5, -64.6, -5.6], [13.9, -16.7, -5.7], [17.8, -11.9, -5.3, { h: 0 }], [18.5, -11.9, -5.3, { look: 0.7 }], [19.3, -11.9, -5.3, { look: -0.7 }], [20.0, -11.9, -5.3, { look: 0 }], [28.1, -11.8, 5.5, { h: -0.4, x: 'wave' }], [40, -11.8, 5.5]] } },
        { id: 'seo', name: '서연', kind: 'civilian', v: 'teenf', model: 'teenf', opt: { model: 'teenf', female: true, shirt: 0xf2d24a, pants: 0x39506b }, tr: { main: [[0, -68.2, 6.2, { h: -2.4 }], [40, -68.2, 6.2]], right: [[12.5, -13.3, 6.3, { h: PI }], [26, -13.3, 6.3, { h: 1.9, x: 'wave' }], [40, -13.3, 6.3]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -9.9, 6.2, { h: PI }], [40, -9.9, 6.2]], right: [[26, -9.9, 6.2, { h: -2.6, x: 'thumb' }], [40, -9.9, 6.2]] } }],
      cars: [{ id: 'bus', type: 'bus', path: ew, mv: { main: { sp: V(BX + 110 - 22.5, [[0, 6], [2, 6], [5.5, 0]]) }, right: { sp: V(BX + 110 - 22.5, [[0, 6], [2, 6], [5.5, 0], [8.4, 0], [11.9, 8]]) } } },
        { id: 'c1', type: 'sedan', col: 0xf1f2f3, path: we, mv: { main: { sp: V(91.6, [[0, 8.33]]) }, wrong: { sp: V(91.6, [[0, 8.33], [7.17, 8.33], [8.36, 0]]) } } },
        { id: 'c2', type: 'suv', col: 0x22406b, path: we, mv: { main: { sp: V(40, [[0, 8.33]]) }, wrong: { sp: V(40, [[0, 8.33], [8.0, 8.33], [11, 0]]) }, right: { sp: V(-59, [[0, 8], [14.6, 8], [17.6, 0]]) } } }],
      setup: function (f) { var s = f.prop('stop'); s.position.set(-69.7, 0.15, 4.75); f.prop('hphone'); }, close: function (f) { f.unprop(); f.UI.phone(null); },
      late: function (f, T) { var h = f.prop('hphone'), m = f.actor('jun'), b = f.br(); h.visible = !(b === 'right' && T > 7.5) && !f.povCar && !f.eyeJ; if (!h.visible) return; var H = m.B.RightHand; H.updateWorldMatrix(true, false); var v = HV.setFromMatrixPosition(H.matrixWorld), s = Math.sin(m.h), c = Math.cos(m.h); h.position.set(v.x + s * 0.07, v.y + 0.06, v.z + c * 0.07); h.rotation.set(-0.55, m.h, 0, 'YXZ'); },
      clips: {
        main: [
          { a: 0, z: 3.4, title: { t: '버스는 또 와요', s: '휴대전화를 보며 걷는 길' }, on: function (f) { f.eyeJ = 0; }, cam: { on: 'jun', p: [[-3.7, 1.5, -1.0], [-3.1, 1.45, -0.8]], l: [0, 1.15, 0.1], f: [44, 40] } },
          { a: 3.4, z: 5.0, dur: 3.2, fx: 'pov', step: '준호 눈으로 보면?', sub: { t: '눈에는 화면만, 귀에는 노래만 들려요.' }, on: function (f) { f.eyeJ = 1; f.actor('jun').hidd = true; f.UI.phone(['오늘 숙제 뭐였지?', '>잠깐만 찾아볼게', 'ㅋㅋㅋ 이 영상 봤어?']); }, tick: function (f) { f.actor('jun').show(false); }, cam: { p: function (u, T, f) { var a = f.actor('jun'); return [a.x - 0.1, 1.62, a.z]; }, l: function (u, T, f) { var a = f.actor('jun'); return [a.x - 3, 0.2, a.z + 0.1]; }, f: 58 } },
          { a: 5.0, z: 6.3, on: function (f) { f.eyeJ = 0; f.UI.phone(null); }, sub: { t: '앗, 내가 탈 버스다!', who: '준호', k: 'teen' }, cam: { p: [[-66.9, 1.7, -7.6], [-67.2, 1.65, -7.4]], l: [-71.5, 1.2, 0], f: 52 } },
          { a: 6.35, pick: { q: '길 건너에 버스가 왔어요. 어떻게 할까요?', o: [{ i: '🏃', t: '지금 뛰어서 건너요', go: 'wrong' }, { i: '📵', t: '휴대전화 넣고 횡단보도로', ok: 1, go: 'right' }] }, cam: { on: 'jun', p: [[1.5, 1.5, 1.9], [1.3, 1.45, 1.7]], l: [-0.1, 1.2, 0], f: 40 } }],
        wrong: [
          { br: 'wrong', a: 6.7, z: 8.4, rate: 0.5, fx: 'slow', s0: 'whoosh', ev: [[0.3, 'skidBurst'], [0.96, 'shake']], sub: { t: '잠깐이면 돼!', who: '준호', k: 'teen' }, cam: { p: [[-74.4, 1.25, -0.6], [-74.0, 1.2, -0.7]], l: [[-69.6, 1.05, -4.2], [-69.2, 1.0, -2.4]], f: 52 }, foc: 'jun' },
          { br: 'wrong', a: 8.4, z: 10.4, sub: { t: '차가 바로 앞에서 겨우 멈췄어요.' }, cam: { p: [[-72.6, 1.5, -0.1], [-72.9, 1.5, 0.1]], l: [-68.9, 1.0, -2.3], f: 48 } },
          { br: 'wrong', a: 5.9, z: 7.9, dur: 4.6, fx: 'pov', step: '운전석에서 보면?', sub: { t: '보도에 있던 학생이, 차를 보지도 않고 뛰어나왔어요.' }, mark: { on: 'jun', t: '학생!', y: 1.1, at: 0.66 }, cam: { pov: 'c1', yaw: [-0.16, -0.10], pit: -0.07, f: 52, ey: 1.42 } },
          { br: 'wrong', a: 8.8, pick: { q: '괜찮아요. 다시 골라 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'jun', p: [-2.2, 1.5, 1.8], l: [0.1, 1.1, 0], f: 42 } }],
        rew: [{ br: 'wrong', a: 8.4, z: 6.6, dur: 1.8, fx: 'rew', s0: 'whoosh', cam: { p: [-75.0, 2.1, -1.0], l: [-69.8, 1.0, -3.6], f: 52 } }, { a: 6.35, pick: { q: '버스가 왔어요. 이번에는?', o: [{ i: '🏃', t: '지금 뛰어서 건너요', go: 'wrong' }, { i: '📵', t: '휴대전화 넣고 횡단보도로', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'jun', p: [[1.5, 1.5, 1.9], [1.3, 1.45, 1.7]], l: [-0.1, 1.2, 0], f: 40 } }],
        right: [
          { br: 'right', a: 6.5, z: 9.2, sub: { t: '휴대전화는 주머니에. 다음 버스 타지, 뭐.', who: '준호', k: 'teen' }, cam: { on: 'jun', p: [[1.9, 1.5, 1.5], [1.7, 1.45, 1.4]], l: [0, 1.15, 0], f: 42 } },
          { br: 'right', a: 14.0, z: 17.4, sub: { t: '고개를 드니까, 길이 다 보여요.' }, cam: { on: 'jun', p: [[3.5, 1.45, -0.9], [3.0, 1.4, -0.85]], l: [0, 1.1, 0.1], f: 42 } },
          { br: 'right', a: 18.3, z: 22.4, sub: { t: '초록불! 차가 멈춘 걸 보고 걸어서 건너요.' }, cam: { p: [[-7.6, 1.45, -2.0], [-7.9, 1.4, -0.8]], l: [[-12.3, 1.05, -5.0], [-12.2, 1.05, -2.2]], f: 46 } },
          { br: 'right', a: 28.4, z: 31.7, s0: 'jingle', sub: { t: '버스는 또 와요. 준호는 하나뿐이고요!', who: '교통경찰', k: 'officer' }, cam: { p: [[-11.9, 1.45, 1.9], [-11.9, 1.45, 2.2]], l: [-11.6, 1.1, 6.0], f: 50 } }]
      } };
  });
  var HV = T3 ? new T3.Vector3() : null;

  // ⑭ 부딪혔다면, 그냥 가지 않기 ─ 자전거 사고 뒤에 할 일
  TG.SafeStories.push(function () {
    var ride = P([[-60, 3.0], [90, 3.0]]), GX = -12.3, main = V(32.0, [[0, 3.8], [3.9, 3.8], [5.1, 0]]), X1 = -60 + main(5.1).s, away = V(X1 + 60, [[6.0, 0], [7.2, 3.6], [12, 3.6]]);
    var seoR = [[5.6, X1, 3.15, { h: HP }], [6.6, X1 - 0.35, 4.5, { h: -HP }], [8.0, GX + 1.15, 5.1, { h: -HP, x: 'hold2' }], [10.4, GX + 1.15, 5.1, { h: -HP, x: null }], [12.2, GX + 1.15, 5.1, { cr: 0.8 }], [13.6, GX + 1.15, 5.1, { cr: 0 }], [14.6, GX + 1.15, 5.1, { act: 'phone' }], [19.0, GX + 1.15, 5.1, { act: 'idle', x: 'hold2' }], [22.5, GX + 1.15, 5.1, { x: null }], [40, GX + 1.15, 5.1]];
    // 귤 여섯: 바구니가 바닥에 닿을 때 튀어나와 떨어지고, 통통 튀다 굴러서 선다(구르는 마찰 0.06, 턱에서는 떨어진다). 240분의 1초로 한 번만 셈해 둔다
    var ROLL = null; function rollAt(f, i, u) {
      if (!ROLL) { ROLL = []; for (var n = 0; n < 6; n++) { var an = -0.55 + n * 0.46, sp0 = 0.95 + 0.17 * ((n * 5) % 6), x = GX + 0.02 + 0.03 * n, z = 4.02, y = 0.15 + 0.20 + 0.02 * n, vx = Math.cos(an) * sp0, vz = -Math.sin(an) * sp0 * 0.8 + (n % 2 ? 0.35 : 0), vy = 0.35, r0 = 0.048, roll = 0, L = [], k, D = 1 / 240, fl, v, d; for (k = 0; k < 240 * 7; k++) { if (k % 4 === 0) L.push([x, y, z, roll, Math.atan2(vx, vz)]); fl = f.stage.floorAt(x, z) + r0; vy -= 9.8 * D; y += vy * D; if (y <= fl) { y = fl; if (vy < -0.35) { vy *= -0.38; vx *= 0.86; vz *= 0.86; } else { vy = 0; v = Math.hypot(vx, vz); d = Math.max(0, v - 0.06 * 9.8 * D) / (v || 1); vx *= d; vz *= d; } } x += vx * D; z += vz * D; roll += Math.hypot(vx, vz) * D / r0; } var hd = 0; L.forEach(function (q) { if (q[3] < roll - 0.02) hd = q[4]; else q[4] = hd; }); ROLL.push(L); } }
      var t = Math.max(0, Math.min(ROLL[i].length - 1.01, (u - 0.24 - i * 0.02) * 60)), j = Math.floor(t), e = t - j, a = ROLL[i][j], b = ROLL[i][j + 1]; return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e, a[3] + (b[3] - a[3]) * e, a[4]]; }
    return { id: 'after', cls: 'bike', icon: '🤝', cue: { main: [[1.3, 'bell', 0.8, 'seo'], [3.5, 'bump', 1, 'gm'], [3.82, 'basket', 1, 'gm'], [3.95, 'fruit', 1, 'gm']], right: [[6.05, 'stand', 1, 'seo'], [14.7, 'dial', 0.9, 'seo']] }, hear: function (f, T, br, d, hit) { var m = f.actor('seo'); if (m.cyc === undefined) return; var r = Math.abs(m.cyc - (f.cy0 === undefined ? m.cyc : f.cy0)); f.cy0 = m.cyc; if (r > 1) return; f.fr = (f.fr || 0) + r; if (f.fr > 0.11 && r > 0.02) { f.fr = 0; hit('free', 0.8, 'seo'); } }, name: '부딪혔다면 그냥 가지 않기', who: '청소년', mood: 'day', az: 116, el: 48, rule: '부딪혔다면 멈추고, 살피고, 알리고, 연락처를 드려요.', adult: '자전거와 킥보드도 차입니다. 다친 데가 없어 보여도 그냥 가지 말고, 보호자에게 바로 전화하게 알려 주세요.', law: 'crash', talk: '부딪혔을 때 가장 먼저 할 일은 무엇일까?',
      sig: function () { return ['g', 'r', 0]; },
      people: [
        { id: 'seo', name: '서연', kind: 'civilian', v: 'teenf', model: 'teenf', opt: { model: 'teenf', female: true, shirt: 0xf2d24a, pants: 0x39506b }, tr: {
          main: function (m, T, f) { var r = main(T); m.sit = false; m.x = -60 + r.s; m.z = 3.0; m.h = HP; m.v = 0; m.set('idle'); m.xact = 'bars'; m.cyc = r.s * 1.5; m.look = T > 5.1 ? -0.9 : 0; m.hidd = false; m.down = f.sm((T - 4.75) / 0.45); },
          wrong: function (m, T, f) { var r = away(T); m.x = -60 + r.s; m.z = 3.0; m.h = HP; m.v = 0; m.set('idle'); m.xact = 'bars'; m.cyc = r.s * 1.5; m.look = T > 8.4 ? -0.8 : 0; m.hidd = false; m.down = 1 - f.sm((T - 6.0) / 0.5); },
          right: function (m, T, f) { m.cyc = undefined; m.down = 0; step(m, T, f, seoR); } } },
        { id: 'gm', name: '할머니', kind: 'civilian', v: 'gm', model: 'seniorf', opt: { model: 'seniorf', female: true, shirt: 0xb46a8c, pants: 0x5a5560 }, tr: { main: [[0, GX, 4.35, { h: PI }], [3.45, GX, 4.35, { h: PI }], [3.6, GX, 4.35, { x: 'oh', look: -0.6 }], [4.5, GX, 4.9, { back: 1 }], [40, GX, 4.9]], wrong: [[6.0, GX, 4.9, { h: PI, x: null }], [7.4, GX, 4.9, { h: PI, cr: 0.8 }], [40, GX, 4.9]], right: [[6.0, GX, 4.9, { h: PI, x: null }], [7.4, GX, 4.9, { h: HP }], [22.6, GX, 4.9, { h: HP, x: 'wave' }], [40, GX, 4.9]] } },
        { id: 'cop', name: '교통경찰', kind: 'officer', model: 'officer', tr: { main: [[0, -22, 7.0, { h: HP }], [40, -22, 7.0]], wrong: [[9, -17.4, 6.4, { h: HP }], [11.6, GX - 1.2, 5.6, { h: 1.3 }], [40, GX - 1.2, 5.6]], right: [[17, -18.5, 6.6, { h: HP }], [21.2, GX - 0.3, 6.35, { h: HP }], [22.4, GX - 0.3, 6.35, { h: HP, x: 'thumb' }], [40, GX - 0.3, 6.35]] } }],
      cars: [{ id: 'c1', type: 'sedan', col: 0xf1f2f3, path: P([[90, -1.8], [-90, -1.8]]), mv: { main: { sp: V(30, [[0, 8]]) } } }, { id: 'c2', type: 'suv', col: 0x22406b, path: P([[90, -1.8], [-90, -1.8]]), mv: { main: { sp: V(-50, [[0, 8]]) } } }, { id: 'c3', type: 'hatch', col: 0xb8332c, path: P([[1.8, 90], [1.8, -90]]), mv: { main: { sp: V(69.8, [[0, 0]]) } } }],
      setup: function (f) { f.prop('cycle'); f.prop('fruit'); }, close: function (f) { var a = f.actor('seo'); if (a) { a.cyc = undefined; a.lift = undefined; } f.helmet(a, false); f.unprop(); },
      each: function (f, T, br) {
        var b = f.prop('cycle'), m = f.actor('seo'), r, F = f.prop('fruit'), g = f.actor('gm'), u = Math.max(0, T - 3.5), i; m.pk = 'teenf'; f.helmet(m, true, 0xf4f6f8);
        if (br !== 'right') { r = br === 'wrong' ? away(T) : main(T); b.put(m.x + 0.17, 0, m.z, HP, r.s, -0.13 * (m.down || 0)); b.crank.rotation.x = m.cyc; m.lift = 0; } else { b.put(X1 + 0.17, 0, 3.0, HP, 0, -0.10); m.lift = undefined; } var ks = f.prop('kstand'); ks.visible = br === 'right'; ks.position.copy(b.position); ks.rotation.copy(b.rotation);
        var k = Math.min(1, u / 0.32), up = br === 'right' && T > 13.4; if (up) { F.bag.position.set(GX + 0.42, f.stage.groundY(GX + 0.42, 4.8) + 0.02, 4.75); F.bag.rotation.set(0, HP, 0); } else { F.bag.position.set(g.x - 0.28 + 0.35 * k, 0.15 + 0.48 * (1 - k * k), 4.05 - 0.05 * k); F.bag.rotation.set(0, 0.3, -1.45 * k); }
        for (i = 0; i < 6; i++) { var s = F.f[i], o = rollAt(f, i, u), pick = br === 'right' && T > 11.2 + i * 0.35; s.visible = T > 3.72 && !pick; s.position.set(o[0], o[1], o[2]); s.rotation.order = 'YXZ'; s.rotation.set(o[3], o[4], 0); }
      },
      clips: {
        main: [
          { a: 0, z: 2.9, title: { t: '부딪혔다면 그냥 가지 않기', s: '자전거 타고 가는 길' }, cam: { on: 'seo', p: [[4.4, 1.3, 1.5], [3.7, 1.2, 1.3]], l: [0, 1.0, 0], f: [46, 42] } },
          { a: 2.9, z: 4.9, ev: [[0.28, 'pop']], sub: { t: '앗! 손잡이가 할머니 장바구니에 걸렸어요.' }, cam: { p: [[-8.6, 1.25, 1.7], [-8.9, 1.2, 1.8]], l: [-12.2, 0.85, 3.9], f: 48 } },
          { a: 5.1, z: 6.0, dur: 2.2, sub: { t: '귤이 데굴데굴. 할머니가 깜짝 놀랐어요.' }, cam: { p: [[-14.3, 1.05, 2.2], [-14.1, 1.0, 2.4]], l: [-12.0, 0.62, 4.3], f: 52 } },
          { a: 6.0, slow: 0, pick: { q: '할머니와 부딪혔어요. 어떻게 할까요?', o: [{ i: '💨', t: '그냥 가요', go: 'wrong' }, { i: '🙋', t: '멈추고 여쭤봐요', ok: 1, go: 'right' }] }, cam: { on: 'seo', p: [[1.7, 1.5, -1.5], [1.5, 1.45, -1.3]], l: [-0.3, 1.15, 0.1], f: 42 } }],
        wrong: [
          { br: 'wrong', a: 6.2, z: 8.6, sub: { t: '별일 없겠지…', who: '서연', k: 'teen' }, cam: { p: [[-13.6, 1.5, 7.2], [-13.4, 1.45, 7.0]], l: [[-10, 0.9, 3.4], [-6.5, 0.9, 3.2]], f: 50 } },
          { br: 'wrong', a: 8.6, z: 11.4, sub: { t: '할머니는 혼자 귤을 주워요. 손목도 아파 와요.' }, cam: { p: [[-10.1, 1.1, 3.0], [-10.3, 1.05, 3.1]], l: [-12.3, 0.7, 4.8], f: 48 } },
          { br: 'wrong', a: 12.0, z: 15.6, sub: { t: '작은 사고도 그냥 가면 안 돼요. 멈추고 도와야 해요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-10.0, 1.45, 4.1], [-10.2, 1.45, 4.2]], l: [-13.2, 1.05, 5.3], f: 46 } },
          { br: 'wrong', a: 15.6, pick: { q: '괜찮아요. 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { p: [-9.9, 1.3, 3.0], l: [-12.6, 0.9, 5.0], f: 48 } }],
        rew: [{ br: 'wrong', a: 9.4, z: 6.0, dur: 1.9, fx: 'rew', s0: 'whoosh', cam: { p: [-12.6, 2.2, 0.2], l: [-9, 0.9, 3.4], f: 54 } }, { a: 6.0, slow: 0, pick: { q: '할머니와 부딪혔어요. 이번에는?', o: [{ i: '💨', t: '그냥 가요', go: 'wrong' }, { i: '🙋', t: '멈추고 여쭤봐요', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'seo', p: [[1.7, 1.5, -1.5], [1.5, 1.45, -1.3]], l: [-0.3, 1.15, 0.1], f: 42 } }],
        right: [
          { br: 'right', a: 6.0, z: 8.2, step: '하나, 멈춰요', sub: { t: '자전거부터 세우고, 바로 돌아가요.' }, cam: { p: [[-12.9, 1.5, 1.4], [-12.7, 1.45, 1.6]], l: [[-9.6, 1.0, 3.8], [-10.6, 1.0, 4.8]], f: 48 } },
          { br: 'right', a: 8.3, z: 11.0, step: '둘, 살펴요', sub: { t: '할머니, 죄송해요. 다치신 데 없으세요?', who: '서연', k: 'teen' }, cam: { p: [[-11.7, 1.45, 2.3], [-11.75, 1.42, 2.5]], l: [-11.7, 1.1, 5.0], f: 46 } },
          { br: 'right', a: 11.0, z: 13.3, sub: { t: '흩어진 귤도 함께 주워요.' }, cam: { p: [[-13.6, 1.0, 2.9], [-13.4, 0.95, 3.0]], l: [-11.6, 0.58, 4.8], f: 48 } },
          { br: 'right', a: 14.8, z: 18.4, step: '셋, 알려요', sub: { t: '다쳤으면 119, 사고는 112. 부모님께도 전화해요.' }, cam: { p: [[-9.3, 1.5, 3.3], [-9.5, 1.5, 3.4]], l: [-11.4, 1.2, 5.1], f: 42 } },
          { br: 'right', a: 19.2, z: 21.8, step: '넷, 연락처를 드려요', sub: { t: '제 이름과 전화번호예요. 아프시면 꼭 연락 주세요.', who: '서연', k: 'teen' }, cam: { p: [[-11.6, 1.45, 2.4], [-11.65, 1.45, 2.6]], l: [-11.7, 1.1, 5.0], f: 44 } },
          { br: 'right', a: 22.6, z: 25.8, s0: 'jingle', sub: { t: '잘했어요! 책임지는 모습이 멋져요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-10.2, 1.5, 2.3], [-10.4, 1.5, 2.6]], l: [-12.0, 1.1, 5.4], f: 50 } }]
      } };
  });
})();
