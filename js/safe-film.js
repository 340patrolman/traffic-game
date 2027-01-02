/* 🎬 교통안전 이야기(v0.10.201) — 보다가 고르고, 결과를 겪고, 되감아 다시 해 보는 짧은 영화 틀.
   소유자 2026-12-26 「교통안전 홍보도 개선해줘 재미와 교육이 저절로되게 … 재미와 교육효과 시각적 개선 즉 영상화를 해줘」
   이야기 글·장면은 js/safe-stories.js, 무대는 js/safe-stage.js. 빛·차·사람은 「실제처럼 근무」 것을 그대로 쓴다.
   원칙: ① 사람과 차가 닿는 장면은 없다(늘 그 앞에서 멈춘다) ② 벌주지 않는다 — 되감아 다시 고른다 ③ 모든 움직임은 이야기 시각 T 의 함수라서 거꾸로 돌려도 똑같이 움직인다
   편집표(clip): { a, z: 이야기 시각 어디서 어디까지, dur 또는 rate, br: 갈래, cam, sub, … }. a > z 면 되감기. */
(function () {
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function mix(a, b, k) { return a + (b - a) * k; }
  // ───────── 길(차가 따라가는 선): 곧은 선과 둥근 모퉁이를 10cm 마다 찍어 둔다 ─────────
  TG.SafePath = function (P) {   // P = [[x,z],[x,z,r]…] r = 그 꺾이는 점의 둥글림 반지름
    var X = [], i, j; function push(x, z) { X.push([x, z]); } push(P[0][0], P[0][1]);
    for (i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i], c = P[i + 1]; if (c && b[2]) { var d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]], l1 = Math.hypot(d1[0], d1[1]), l2 = Math.hypot(d2[0], d2[1]); d1 = [d1[0] / l1, d1[1] / l1]; d2 = [d2[0] / l2, d2[1] / l2]; var th = Math.acos(cl(d1[0] * d2[0] + d1[1] * d2[1], -1, 1)), t = b[2] * Math.tan(th / 2), sg = d1[0] * d2[1] - d1[1] * d2[0] > 0 ? 1 : -1, s = [b[0] - d1[0] * t, b[1] - d1[1] * t], n = [-d1[1] * sg, d1[0] * sg], C = [s[0] + n[0] * b[2], s[1] + n[1] * b[2]], m = 24; push(s[0], s[1]); for (j = 1; j <= m; j++) { var q = th * j / m * sg, ox = s[0] - C[0], oz = s[1] - C[1]; push(C[0] + ox * Math.cos(q) - oz * Math.sin(q), C[1] + ox * Math.sin(q) + oz * Math.cos(q)); } } else push(b[0], b[1]); }
    var cum = [0]; for (i = 1; i < X.length; i++) cum.push(cum[i - 1] + Math.hypot(X[i][0] - X[i - 1][0], X[i][1] - X[i - 1][1]));
    function pos(s) { var i = 1; while (i < X.length - 1 && cum[i] < s) i++; var k = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1); return [mix(X[i - 1][0], X[i][0], k), mix(X[i - 1][1], X[i][1], k)]; }
    return { len: cum[cum.length - 1], at: function (s, wb) { var f = pos(s + (wb || 2.7) / 2), r = pos(s - (wb || 2.7) / 2); return { x: (f[0] + r[0]) / 2, z: (f[1] + r[1]) / 2, h: Math.atan2(f[0] - r[0], f[1] - r[1]) }; }, near: function (x, z) { var b = 0, bd = 1e9; for (var q = 0; q < cum[cum.length - 1]; q += 0.25) { var p = pos(q), d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = q; } } return b; } };
  };
  // 빠르기 표: [[T, v(m/s)] …] 사이는 고르게 바뀐다. s0 = 첫 시각의 자리
  TG.SafeSpeed = function (s0, K) { var C = [s0], i; for (i = 1; i < K.length; i++) C.push(C[i - 1] + (K[i][1] + K[i - 1][1]) / 2 * (K[i][0] - K[i - 1][0])); return function (T) { var n = K.length - 1, i; if (T <= K[0][0]) return { s: C[0] + K[0][1] * (T - K[0][0]), v: K[0][1], a: 0 }; if (T >= K[n][0]) return { s: C[n] + K[n][1] * (T - K[n][0]), v: K[n][1], a: 0 }; i = 1; while (K[i][0] < T) i++; var a = (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]), d = T - K[i - 1][0]; return { s: C[i - 1] + K[i - 1][1] * d + a * d * d / 2, v: K[i - 1][1] + a * d, a: a }; }; };

})();
TG.SafeFilm = function (cv, UI, o) {
  o = o || {}; var T3 = THREE, HP = Math.PI / 2, self = this, L = TG.RealLook.open(cv, { q: o.q || 'high', keep: o.keep }), S = L.scene, cam = L.camera, A = TG.RealMood, V = new T3.Vector3(), au = o.mute ? null : TG.audio;
  if (TG.KidFace) TG.KidFace.auto = false;   // 여기서는 표정까지 직접 정한다(kid)
  var st, own; function build() { var a = S.children.slice(); st = self.stage = new TG.SafeStage(L); own = S.children.filter(function (o) { return a.indexOf(o) < 0; }); } if (o.near) L.near = o.near; build(); var RC = self.RC = new TG.RealCars(L, 40), PP = self.PP = new TG.RealPeople(L), patrol = {}, pool = {}, fall = null, mood = '', lights = A.lights(L, 40);
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function sm(t) { t = cl(t, 0, 1); return t * t * (3 - 2 * t); } function mix(a, b, k) { return a + (b - a) * k; } function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
  // 내 둘레 자료(js/near.js)가 오면 무대만 다시 짓는다. 고르기 화면에서만 부른다
  self.near = function (N) { own.forEach(function (o) { S.remove(o); if (o.geometry) o.geometry.dispose(); var m = o.material; if (m && (o.userData.wall || (m.map && m.map.image && m.map.image.width === 1024 && m.map.image.height === 200))) ['map', 'normalMap', 'roughnessMap'].forEach(function (k) { if (m[k]) m[k].dispose(); }); }); L.near = N || null; build(); var k = mood.split('|'); mood = ''; self.setMood(k[0] || 'day', k[1] ? +k[1] || undefined : undefined, k[2] ? +k[2] || undefined : undefined); };
  self.L = L; self.sm = sm; self.UI = UI; TG.Humans.kinds.senior = { data: 'p_em', height: 1.66 }; TG.Humans.kinds.seniorf = { data: 'p_ef', height: 1.54 }; TG.Humans.kinds.teen = { data: 'p_k', height: 1.60 }; TG.Humans.kinds.teenf = { data: 'p_kf', height: 1.56 };

  // ───────── 사람 ─────────
  var EX = {   // 이 화면에만 있는 팔 자세: [오른 어깨 x,z, 팔꿈치, 왼 어깨 x,z, 팔꿈치]
    raise: [-2.92, -0.10, -0.10, null], wave: [-2.35, -0.42, -0.55, null], thumb: [-1.15, -0.10, -1.05, null], ride: [-1.02, -0.05, -0.62, -1.02, 0.05, -0.62], ride2: [-0.66, 0.02, -0.74, -0.66, -0.02, -0.74], hold: [-0.52, 0.02, -0.10, null], phone: [-0.95, 0.28, -1.25, null], peek: [-1.35, -0.25, -1.9, null], clap: [-1.05, 0.30, -0.95, -1.05, -0.30, -0.95], oh: [-1.55, 0.35, -1.7, -1.55, -0.35, -1.7], hold2: [-1.55, -0.12, -0.25, null], hug: [-1.10, 0.42, -0.55, -1.10, -0.42, -0.55], bars: [-1.12, -0.06, -0.42, -1.12, 0.06, -0.42], push2: [-0.86, -0.20, -0.62, -0.92, 0.30, -0.66],
    hand: [-0.10, -0.42, -0.12, -0.10, 0.42, -0.12], hup: [-2.92, -0.10, -0.10, -0.10, 0.42, -0.12], hupL: [-0.10, -0.42, -0.12, -2.92, 0.10, -0.10]
  };
  var XA = new T3.Vector3(1, 0, 0);
  function man(key, kind, opt) { var k = key + '|' + kind; if (pool[k]) return pool[k]; var m = PP.make(kind, opt || {}); m.ex = 0; m.exv = [0, 0, 0, 0, 0, 0]; m.key = key; pool[k] = m; kid(m, kind, opt || {}); m.show(false); return m; }
  // 아이 얼굴(js/kid-face.js). 청소년은 머리를 조금 작게
  function kid(m, kind, opt) { var kd = opt.model && TG.Humans.kinds[opt.model] ? opt.model : kind === 'kid' && opt.female ? 'kidf' : kind, i = TG.Humans.kinds[kd], d = i && i.data; if (kind === 'civilian' && opt.female && !opt.model) { kd = 'civilianf'; d = TG.Humans.kinds.civilianf.data; } var gr = /^(p_m|p_f)$/.test(d) ? 1 : 0; if (m.kf && m.kf.F) { m.pk = kd; return; }   /* 어른은 js/face-kr.js 가 이미 입혔다 */ if (!TG.KidFace || !d || !(gr || /^(kid|kidf|tot|totf|p_k|p_kf)$/.test(d))) return; m.pk = kd; TG.KidFace.dress(m, { L: L, data: TG.PEOPLE_DATA[d], girl: /f$/.test(d), tot: /^tot/.test(d), grown: gr, size: /^teen/.test(kd) ? 0.88 : 1, hair: kd === 'teenf' || (gr && /f$/.test(d)) ? 'bob' : null, style: o.face }); }
  var FE = { oh: 'oh', wave: 'big', clap: 'big', raise: 'smile', hup: 'big', hupL: 'big', thumb: 'smile' };
  function mood2(m) { if (!m.kf) return; var s = C && C.sub, e = FE[m.xact] || 'smile'; if (s && s.who && m.def && s.who === m.def.name && ct < 0.35 + s.t.length * 0.11) e = 'talk'; m.kf.set(e); m.kf.tick(wall); }
  function extra(m, dt, t) {
    var e = EX[m.xact], on = e ? 1 : 0; if (!e) { if (m.snap) m.ex = 0; m.snap = false; } m.ex += (on - m.ex) * (m.snap ? 1 : Math.min(1, Math.abs(dt) * 7)); if (m.ex < 0.01) return; if (e) { var tr = [e[0], e[1], e[2], e[3], e[4], e[5]]; if (m.xact === 'wave') { tr[1] += 0.30 * Math.sin(t * 9); tr[2] += 0.15 * Math.sin(t * 9 + 1); } if (m.xact === 'clap') { var q = 0.16 * Math.sin(t * 16); tr[1] += q; tr[4] -= q; } m.two = e[3] !== null && e[3] !== undefined; for (var i = 0; i < 6; i++) if (tr[i] !== null && tr[i] !== undefined) m.exv[i] += (tr[i] - m.exv[i]) * Math.min(1, Math.abs(dt) * 11 + (m.ex < 0.1 || m.snap ? 1 : 0)); } m.snap = false;
    var J = m.R.joints, k = m.ex, X = m.exv; J.shR.rotation.set(mix(J.shR.rotation.x, X[0], k), J.shR.rotation.y * (1 - k), mix(J.shR.rotation.z, X[1], k)); J.elR.rotation.set(mix(J.elR.rotation.x, X[2], k), 0, 0); if (m.two) { J.shL.rotation.set(mix(J.shL.rotation.x, X[3], k), J.shL.rotation.y * (1 - k), mix(J.shL.rotation.z, X[4], k)); J.elL.rotation.set(mix(J.elL.rotation.x, X[5], k), 0, 0); }
    TG.Humans.sync(m.R); m.B.LeftFoot.quaternion.setFromAxisAngle(XA, m.ftL); m.B.RightFoot.quaternion.setFromAxisAngle(XA, m.ftR);
  }
  // 손잡기: 어른(a)의 왼손과 아이(b)의 오른손이 실제로 만나도록 두 어깨뼈를 돌린다(팔 길이 두 개로 만나는 점을 잰다)
  var VH = [0, 1, 2, 3, 4, 5, 6, 7].map(function () { return new T3.Vector3(); }), QH = [0, 1, 2, 3].map(function () { return new T3.Quaternion(); });
  function aim(m, side, S0, H0, P) { var b = m.B[side + 'Arm'], d0 = VH[4].copy(H0).sub(S0).normalize(), d1 = VH[5].copy(P).sub(S0).normalize(), q = QH[0].setFromUnitVectors(d0, d1), pw = b.parent.getWorldQuaternion(QH[1]), pi = QH[2].copy(pw); if (pi.invert) pi.invert(); else pi.inverse(); b.quaternion.premultiply(pw).premultiply(q).premultiply(pi); }
  self.link = function (a, b) {
    a = acts[a]; b = acts[b]; if (!a || !b || a.hidd || b.hidd) return; a.g.updateMatrixWorld(true); b.g.updateMatrixWorld(true); var A1 = a.B.LeftArm.getWorldPosition(VH[0]), Ha = a.B.LeftHand.getWorldPosition(VH[1]), B1 = b.B.RightArm.getWorldPosition(VH[2]), Hb = b.B.RightHand.getWorldPosition(VH[3]), l1 = A1.distanceTo(Ha) + 0.045, l2 = B1.distanceTo(Hb) + 0.03, d = A1.distanceTo(B1), u = VH[6].copy(B1).sub(A1).divideScalar(d), P = VH[7], x, h;
    if (d >= l1 + l2) { P.copy(A1).addScaledVector(u, d * l1 / (l1 + l2)); } else { x = (d * d + l1 * l1 - l2 * l2) / (2 * d); h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); var n = VH[4].set(0, -1, 0); n.addScaledVector(u, u.y).normalize(); P.copy(A1).addScaledVector(u, x).addScaledVector(n, h); }
    aim(a, 'Left', A1, Ha, P); aim(b, 'Right', B1, Hb, P); self.gap = d - l1 - l2;
  };
  // 자전거 타기: 안장에 앉아 발판을 따라 다리를 굽힌다. m.cyc = 발판 각도(없으면 걷는다). 자전거 가운데는 몸보다 0.17m 앞
  function limb(m, J, d, fz, fy, pitch) { var a = m.a, b = m.b, q = cl(Math.hypot(fz, fy), 0.2, (a + b) * 0.9995), bend = Math.PI - Math.acos(cl((a * a + b * b - q * q) / (2 * a * b), -1, 1)), al = Math.acos(cl((a * a + q * q - b * b) / (2 * a * q), -1, 1)), hp = Math.atan2(fz, -fy) + al; J['hp' + d].rotation.set(-hp, 0, d === 'L' ? 0.03 : -0.03); J['kn' + d].rotation.set(bend, 0, 0); m['ft' + d] = hp - bend + pitch; }
  function cyclist(m) { var J = m.R.joints, H = 0.86, p = m.cyc, r = 0.15, bz = 0.17, by = 0.27 + m.ank; limb(m, J, 'L', bz + r * Math.sin(p), by + r * Math.cos(p) - H, 0.1); limb(m, J, 'R', bz - r * Math.sin(p), by - r * Math.cos(p) - H, 0.1); m.R.parts.torso.rotation.x = 0.20; TG.Humans.sync(m.R); m.B.LeftFoot.quaternion.setFromAxisAngle(XA, m.ftL); m.B.RightFoot.quaternion.setFromAxisAngle(XA, m.ftR); m.g.position.y = m.y + H - m.hip - (m.hid ? 60 : 0); m.gait.reset(); }
  // 걸음 표: [[T, x, z, {act, x, look, h}] …]. 두 줄 사이는 고른 빠르기로 걷되, 출발·멈춤·꺾임은 앞뒤 0.22초를 고르게 섞어 부드럽게 잇는다(2026-12-26 「걸음걸이 동작이 뚝뚝 끊어져」)
  var WT = 0.22;
  function rawAt(K, T, o) { var n = K.length, i = 0; while (i < n - 1 && K[i + 1][0] <= T) i++; var a = K[i], b = K[Math.min(n - 1, i + 1)], d = b[0] - a[0], u = d > 0 ? cl((T - a[0]) / d, 0, 1) : 0; o[0] = mix(a[1], b[1], u); o[1] = mix(a[2], b[2], u); return i; }
  var r0 = [0, 0], r1 = [0, 0], r2 = [0, 0];
  function walkAt(K, T) {
    var n = K.length, q = {}, j, k, i = rawAt(K, T, r2); for (j = 0; j <= i; j++) if (K[j][3]) for (k in K[j][3]) q[k] = K[j][3][k];
    var t0 = T - WT, t1 = T + WT, x = 0, z = 0, t = t0, far = false, e; rawAt(K, t0, r0); var xa = r0[0], za = r0[1];
    for (j = 0; j <= n && t < t1; j++) { e = j < n ? Math.min(t1, K[j][0]) : t1; if (e <= t) continue; if (j < n) { rawAt(K, e, r1); } else rawAt(K, t1, r1); if (Math.hypot(r1[0] - r0[0], r1[1] - r0[1]) > 7 * (e - t) + 0.02) far = true; x += (r0[0] + r1[0]) / 2 * (e - t); z += (r0[1] + r1[1]) / 2 * (e - t); r0[0] = r1[0]; r0[1] = r1[1]; t = e; }
    if (far) { q.x0 = r2[0]; q.z0 = r2[1]; q.v = 0; } else { q.x0 = x / (2 * WT); q.z0 = z / (2 * WT); q.v = Math.hypot(r1[0] - xa, r1[1] - za) / (2 * WT); }
    q.dir = q.v > 0.12 ? Math.atan2(r1[0] - xa, r1[1] - za) : null; if (q.v < 0.02) q.v = 0;
    if (q.dir === null) { for (j = i; j > 0; j--) if (Math.hypot(K[j][1] - K[j - 1][1], K[j][2] - K[j - 1][2]) > 0.02) { q.last = Math.atan2(K[j][1] - K[j - 1][1], K[j][2] - K[j - 1][2]); break; } if (q.last === undefined) q.last = 0; if (K[i][3] && K[i][3].h !== undefined) q.hh = K[i][3].h; else { var hk = null; for (j = i; j >= 0; j--) { if (K[j][3] && K[j][3].h !== undefined) { hk = K[j][3].h; break; } if (j > 0 && Math.hypot(K[j][1] - K[j - 1][1], K[j][2] - K[j - 1][2]) > 0.02) break; } q.hh = hk !== null ? hk : q.last; } }
    return q;
  }
  self.walkAt = walkAt;

  // ───────── 운전석: 앞 기둥·계기판·핸들. 카메라에 붙어 다닌다 ─────────
  var cabin = (function () {
    var G = new T3.Group(), KIT = TG.RealKit(L), g = new KIT.Geo(), d = new KIT.Geo(), DK = [0.055, 0.058, 0.064], TR = [0.10, 0.105, 0.115], i; // 앞이 +z, 왼쪽이 +x. 눈 = (0.38, 1.30, 0)
    for (i = 0; i < 16; i++) { var x0 = -2.1 + i * 3.45 / 16, x1 = x0 + 3.45 / 16, yy = function (x) { return 0.96 - 0.05 * Math.pow(x / 1.5, 2) + 0.06 * Math.exp(-Math.pow((x - 0.38) / 0.22, 2)); }; d.quad([x1, yy(x1), 0.62], [x0, yy(x0), 0.62], [x0, yy(x0) - 0.05, 1.15], [x1, yy(x1) - 0.05, 1.15], null, DK); d.quad([x1, 0.4, 0.55], [x0, 0.4, 0.55], [x0, yy(x0), 0.62], [x1, yy(x1), 0.62], null, TR); }
    var wh = new T3.Mesh(new T3.TorusGeometry(0.185, 0.017, 10, 40), L.mat({ color: 0x15171a, roughness: 0.6 }, { key: 'std' })); wh.position.set(0.38, 0.90, 0.44); wh.rotation.x = -0.42; var hub = new T3.Mesh(new T3.SphereGeometry(0.07, 16, 10), wh.material); hub.scale.z = 0.4; wh.add(hub); [0.4, 2.74, -HP].forEach(function (a) { var s = new T3.Mesh(new T3.BoxGeometry(0.15, 0.03, 0.02), wh.material); s.position.set(Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0); s.rotation.z = a; wh.add(s); }); G.add(wh);
    d.box(-0.10, 0.10, 1.60, 1.66, 0.52, 0.55, DK); var body = new T3.Mesh(d.build(), L.mat({ color: 0xffffff, vertexColors: true, roughness: 0.85, envMapIntensity: 0.5, side: T3.DoubleSide }, { key: 'std' })); G.add(body);
    g.tube([-0.80, 0.90, 1.02], [-0.60, 1.76, 0.30], 0.078, 0.066, 10, DK); var pm = new T3.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.8, transparent: true, opacity: 1 }), pR = new T3.Mesh(g.build(), pm); G.add(pR); var g2 = new KIT.Geo(); g2.tube([0.88, 0.90, 1.02], [0.70, 1.76, 0.30], 0.055, 0.05, 10, DK); g2.tube([-0.62, 1.76, 0.30], [0.72, 1.76, 0.30], 0.05, 0.05, 8, DK); G.add(new T3.Mesh(g2.build(), new T3.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.8 })));
    var ph = new T3.Group(), scr = new T3.Mesh(new T3.PlaneGeometry(0.075, 0.15), new T3.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })), bk = new T3.Mesh(new T3.BoxGeometry(0.084, 0.162, 0.009), wh.material); bk.position.z = 0.006; ph.add(bk, scr); ph.position.set(0.24, 1.06, 0.40); ph.rotation.set(0.35, Math.PI + 0.25, 0); ph.visible = false; G.add(ph);
    G.traverse(function (m) { m.frustumCulled = false; if (m.isMesh) m.castShadow = false; }); G.visible = false; S.add(G); return { g: G, wheel: wh, pillar: pm, phone: ph, scr: scr };
  })(); self.cabin = cabin;
  // 안 보이는 자리(바닥에 그리는 붉은 부채꼴)
  var wg = new T3.BufferGeometry(); wg.setAttribute('position', new T3.BufferAttribute(new Float32Array(12), 3)); wg.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]); var wedge = new T3.Mesh(wg, new T3.MeshBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: 0.42, depthWrite: false, side: T3.DoubleSide, fog: false, toneMapped: false })); wedge.frustumCulled = false; wedge.renderOrder = 7; wedge.visible = false; S.add(wedge);
  function setWedge(c, a0, a1, far) { var P = wg.attributes.position, s = Math.sin(c.h), k = Math.cos(c.h), e = [c.x + k * 0.38 + s * 0.35, c.z - s * 0.38 + k * 0.35], y = 0.19; function at(a, r) { return [e[0] + Math.sin(c.h + a) * r, e[1] + Math.cos(c.h + a) * r]; } var p = [at(a0, 1.6), at(a0, far), at(a1, far), at(a1, 1.6)]; p.forEach(function (q, i) { P.setXYZ(i, q[0], y, q[1]); }); P.needsUpdate = true; }

  // ───────── 소품: 공 · 전동킥보드 · 안전모 · 길바닥 거리 띠 ─────────
  var KIT0 = TG.RealKit(L), PR = {}; function vcm(o) { return L.mat(Object.assign({ color: 0xffffff, vertexColors: true, roughness: 0.45, metalness: 0.3 }, o || {}), { key: 'std' }); }
  self.prop = function (n, i) {
    var k = n + (i || 0), o = PR[k]; if (o) { o.visible = true; return o; } o = new T3.Group(); var g = new KIT0.Geo();
    if (n === 'ball') { var c = L.canvas(256, 128), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 128); ['#e4392b', '#1f6fd6', '#ffc21a'].forEach(function (q, j) { x.fillStyle = q; x.fillRect(j * 85, 0, 44, 128); }); var m = new T3.Mesh(new T3.SphereGeometry(0.14, 24, 16), L.mat({ map: L.tex(c), roughness: 0.4 }, { key: 'std' })); m.castShadow = true; o.add(m); o.ball = m; }
    if (n === 'kick') { var B = [0.05, 0.055, 0.06], Y = [0.12, 0.68, 0.55]; g.box(-0.085, 0.085, 0.11, 0.17, -0.42, 0.36, B); g.box(-0.075, 0.075, 0.17, 0.176, -0.38, 0.30, [0.16, 0.17, 0.18]); g.tube([0, 0.13, 0.36], [0, 0.20, 0.47], 0.03, 0.03, 8, Y); g.tube([0, 0.16, 0.50], [0, 1.08, 0.40], 0.028, 0.024, 8, Y); g.tube([-0.24, 1.08, 0.40], [0.24, 1.08, 0.40], 0.017, 0.017, 8, B); g.box(-0.04, 0.04, 1.05, 1.14, 0.41, 0.47, B); g.box(-0.05, 0.05, 0.80, 0.95, 0.44, 0.48, [0.95, 0.72, 0.12]); [0.52, -0.46].forEach(function (z) { for (var j = 0; j < 20; j++) { var a = j / 20 * 6.2832, b = (j + 1) / 20 * 6.2832, r = 0.105; g.quad([-0.025, r + r * Math.cos(a), z + r * Math.sin(a)], [0.025, r + r * Math.cos(a), z + r * Math.sin(a)], [0.025, r + r * Math.cos(b), z + r * Math.sin(b)], [-0.025, r + r * Math.cos(b), z + r * Math.sin(b)], null, B); [-1, 1].forEach(function (e) { var p = [[e * 0.025, r, z], [e * 0.025, r + r * Math.cos(a), z + r * Math.sin(a)], [e * 0.025, r + r * Math.cos(b), z + r * Math.sin(b)]]; if (e > 0) g.quad(p[0], p[2], p[1], p[0], null, [0.3, 0.31, 0.32]); else g.quad(p[0], p[1], p[2], p[0], null, [0.3, 0.31, 0.32]); }); } }); var q2 = new T3.Mesh(g.build(), vcm({ side: T3.DoubleSide })); q2.castShadow = true; q2.receiveShadow = true; o.add(q2); }
    if (n === 'cycle') {   // 두 바퀴 자전거: 앞이 +z, 바닥이 0
      var BK = [0.05, 0.055, 0.06], CO = [0.95, 0.30, 0.16], SV = [0.62, 0.64, 0.66], tm2 = L.mat({ color: 0x15171a, roughness: 0.7 }, { key: 'std' }), rm = L.mat({ color: 0xc9ced2, roughness: 0.35, metalness: 0.7 }, { key: 'std' });
      o.wh = [0.54, -0.50].map(function (z) { var w = new T3.Group(), a = new T3.Mesh(new T3.TorusGeometry(0.305, 0.021, 10, 44), tm2), b = new T3.Mesh(new T3.TorusGeometry(0.278, 0.010, 6, 44), rm), j; a.castShadow = true; w.add(a, b); for (j = 0; j < 10; j++) { var sp = new T3.Mesh(new T3.CylinderGeometry(0.0022, 0.0022, 0.55, 4), rm); sp.rotation.z = j / 10 * Math.PI; w.add(sp); } w.rotation.y = HP; var pv = new T3.Group(); pv.position.set(0, 0.326, z); pv.add(w); o.add(pv); return pv; });
      g.tube([0, 0.29, 0.02], [0, 0.80, -0.16], 0.018, 0.016, 8, CO); g.tube([0, 0.29, 0.02], [0, 0.74, 0.40], 0.021, 0.021, 8, CO); g.tube([0, 0.71, -0.13], [0, 0.84, 0.385], 0.017, 0.017, 8, CO); g.tube([0, 0.70, 0.41], [0, 0.90, 0.36], 0.020, 0.020, 8, CO);
      [-1, 1].forEach(function (e) { g.tube([e * 0.045, 0.326, -0.50], [e * 0.02, 0.29, 0.02], 0.011, 0.011, 6, CO); g.tube([e * 0.045, 0.326, -0.50], [e * 0.015, 0.72, -0.13], 0.009, 0.009, 6, CO); g.tube([e * 0.045, 0.326, 0.54], [e * 0.04, 0.70, 0.42], 0.013, 0.013, 6, CO); g.tube([e * 0.26, 0.985, 0.30], [e * 0.02, 0.965, 0.36], 0.012, 0.012, 8, SV); g.tube([e * 0.30, 0.985, 0.22], [e * 0.26, 0.985, 0.31], 0.017, 0.017, 8, BK); });
      g.tube([0, 0.88, 0.365], [0, 0.97, 0.36], 0.015, 0.015, 8, SV); g.box(-0.065, 0.065, 0.80, 0.845, -0.29, -0.10, BK); g.box(-0.028, 0.028, 0.80, 0.84, -0.10, 0.02, BK); g.box(-0.13, 0.13, 0.80, 0.98, 0.45, 0.66, [0.20, 0.21, 0.23]); g.box(-0.02, 0.02, 0.62, 0.66, -0.23, -0.20, [0.9, 0.05, 0.05]);
      var fm = new T3.Mesh(g.build(), vcm({ side: T3.DoubleSide })); fm.castShadow = true; fm.receiveShadow = true; o.add(fm); var g3 = new KIT0.Geo(); g3.tube([-0.05, 0, 0], [0.05, 0, 0], 0.022, 0.022, 8, SV); g3.box(0.05, 0.062, 0, 0.15, -0.012, 0.012, SV); g3.box(-0.062, -0.05, -0.15, 0, -0.012, 0.012, SV); g3.box(0.062, 0.15, 0.142, 0.16, -0.04, 0.04, BK); g3.box(-0.15, -0.062, -0.16, -0.142, -0.04, 0.04, BK); o.crank = new T3.Mesh(g3.build(), vcm({ side: T3.DoubleSide })); o.crank.position.set(0, 0.29, 0.02); o.add(o.crank);
      o.put = function (x, y, z, h, roll, lean) { o.position.set(x, y, z); o.rotation.set(0, h, lean || 0); o.rotation.order = 'YXZ'; o.wh.forEach(function (w) { w.rotation.x = roll / 0.326; }); };
    }
    if (n === 'bear') {   // 곰돌이 토수니: 우리가 만든 안내 친구(js/tot.js 와 같은 이름·털빛). 키 1.15m
      var bm9 = function (h, r) { return L.mat({ color: new T3.Color(h).convertSRGBToLinear(), roughness: r }, { key: 'std' }); }, fur = bm9(0xc08a52, 0.95), inn = bm9(0xf3dfc0, 0.95), blk = bm9(0x1d1613, 0.25), ves = bm9(0xffc414, 0.6), whi = bm9(0xffffff, 0.4), pk = bm9(0xf08a80, 0.9);
      function sph(par, m, x, y, z, a, b, c) { var q = new T3.Mesh(new T3.SphereGeometry(1, 26, 18), m); q.scale.set(a, b, c); q.position.set(x, y, z); q.castShadow = true; par.add(q); return q; }
      function limb2(x, y, m, l, r) { var j = new T3.Group(); j.position.set(x, y, 0); sph(j, m, 0, -l * 0.5, 0, r, l * 0.62, r); sph(j, m, 0, -l, 0.02, r * 1.12, r * 1.05, r * 1.25); o.add(j); return j; }
      sph(o, fur, 0, 0.44, 0, 0.205, 0.235, 0.180); sph(o, inn, 0, 0.36, 0.070, 0.135, 0.140, 0.118); var vs = sph(o, ves, 0, 0.500, -0.002, 0.221, 0.175, 0.196); vs.castShadow = false; [-0.055, 0.055].forEach(function (x) { var t = new T3.Mesh(new T3.TorusGeometry(0.212, 0.0095, 8, 48), whi); t.rotation.x = HP; t.position.set(0, 0.500 + x, -0.002); t.scale.set(1, 0.89, 1); o.add(t); });
      o.hd = new T3.Group(); o.hd.position.set(0, 0.66, 0); o.add(o.hd); sph(o.hd, fur, 0, 0.215, 0, 0.245, 0.222, 0.215); [-1, 1].forEach(function (e) { sph(o.hd, fur, e * 0.175, 0.395, -0.01, 0.082, 0.082, 0.050); sph(o.hd, inn, e * 0.175, 0.393, 0.030, 0.050, 0.050, 0.020); sph(o.hd, blk, e * 0.088, 0.245, 0.196, 0.024, 0.030, 0.015); sph(o.hd, whi, e * 0.088 + 0.008, 0.256, 0.210, 0.007, 0.008, 0.004); sph(o.hd, pk, e * 0.150, 0.165, 0.158, 0.034, 0.024, 0.014); }); sph(o.hd, inn, 0, 0.150, 0.180, 0.092, 0.070, 0.062); sph(o.hd, blk, 0, 0.183, 0.238, 0.030, 0.021, 0.016);
      var ms = new T3.Mesh(new T3.TorusGeometry(0.030, 0.0055, 6, 16, Math.PI), blk); ms.rotation.z = Math.PI; ms.position.set(0, 0.148, 0.236); o.hd.add(ms);
      o.aL = limb2(0.200, 0.585, fur, 0.20, 0.062); o.aR = limb2(-0.200, 0.585, fur, 0.20, 0.062); o.lL = limb2(0.095, 0.27, fur, 0.185, 0.082); o.lR = limb2(-0.095, 0.27, fur, 0.185, 0.082);
      o.pose = function (x, y, z, h, v, t, up, look) { var w = v > 0.05 ? 1 : 0, c = Math.sin(t * 9) * w; o.position.set(x, y + Math.abs(Math.cos(t * 9)) * 0.022 * w, z); o.rotation.y = h; o.lL.rotation.x = -c * 0.55; o.lR.rotation.x = c * 0.55; o.aL.rotation.set(up === 2 ? -2.7 : c * 0.4, 0, up === 2 ? 0.25 : 0.42); o.aR.rotation.set(up ? -2.75 : -c * 0.4, 0, up ? -0.25 : -0.42); o.hd.rotation.set(0, look || 0, Math.sin(t * 2.2) * 0.035); };
    }
    if (n === 'bar') { var bm = new T3.Mesh(new T3.PlaneGeometry(1, 1), new T3.MeshBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, fog: false, toneMapped: false })); bm.rotation.x = -HP; bm.renderOrder = 6; o.add(bm); o.bar = bm; o.set = function (x0, z0, x1, z1, col, op) { bm.scale.set(Math.max(0.01, x1 - x0), z1 - z0, 1); o.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2); if (col) bm.material.color.setHex(col); if (op) bm.material.opacity = op; }; }
    if (TG.SafeProps && TG.SafeProps[n]) TG.SafeProps[n](o, self, KIT0);   // 새 이야기의 소품(js/safe-more.js)
    S.add(o); PR[k] = o; return o;
  };
  self.unprop = function () { for (var k in PR) PR[k].visible = false; };
  // 옷의 한 조각만 다른 색으로(조끼·띠). bright 는 불빛을 되비추는 띠
  self.paint = function (m, map, bright) { if (m.painted) return; var P = TG.PEOPLE_DATA && TG.PEOPLE_DATA[TG.Humans.kinds[m.pk] ? TG.Humans.kinds[m.pk].data : m.pk]; if (!P) return; m.painted = 1; var dye = function (src) { var g = new T3.BufferGeometry(), a = src.attributes, k; for (k in a) g.setAttribute(k, k === 'color' ? a[k].clone() : a[k]); g.setIndex(src.index); var A = g.attributes.color; P.parts.forEach(function (q) { if (map[q[0]] === undefined) return; var c = new T3.Color(map[q[0]]).convertSRGBToLinear(); if (bright && bright[q[0]]) c.multiplyScalar(bright[q[0]]); for (var i = q[1]; i < q[1] + q[2]; i++) A.setXYZ(i, c.r, c.g, c.b); }); return g; }; if (m.kf && m.kf.mapGeo) { m.kf.mapGeo(dye); return; } m.g.traverse(function (o) { if (o.isSkinnedMesh && o.geometry.attributes.color) o.geometry = dye(o.geometry); }); };
  // 안전모: 머리 크기(모델 자료의 머리 상자)에 맞춰 씌운다. 얼굴은 가리지 않게 뒤로 조금 기울인다
  self.helmet = function (m, on, col) { if (!m) return; if (on && !m.hel) { var M = TG.Humans.measure(TG.Humans.kinds[m.pk || m.kind] ? m.pk || m.kind : 'civilian'), b0 = M.head.min, b1 = M.head.max, B = [[b0.x, b0.y, b0.z], [b1.x, b1.y, b1.z]], r = M.rest, w = (B[1][0] - B[0][0]) / 2, h = (B[1][1] - B[0][1]) / 2, d = (B[1][2] - B[0][2]) / 2, g = new T3.Group(), hm = L.mat({ color: col || 0xf4f6f8, roughness: 0.25 }, { key: 'std' }), sh = new T3.Mesh(new T3.SphereGeometry(1, 28, 16, 0, 6.2832, 0, 1.62), hm), rim = new T3.Mesh(new T3.TorusGeometry(1, 0.045, 8, 36), L.mat({ color: 0x1f5fd0, roughness: 0.5 }, { key: 'std' })); rim.rotation.x = HP; rim.position.y = -0.03; sh.castShadow = true; g.add(sh, rim); g.scale.set(w * 1.17, h * 1.03, d * 1.20); if (m.kf) g.scale.multiplyScalar(0.93); g.position.set(0, (B[0][1] + B[1][1]) / 2 - r.Head.y + h * 0.20, (B[0][2] + B[1][2]) / 2 - r.Head.z - d * 0.07); g.rotation.x = -0.13; m.B.Head.add(g); m.hel = g; } if (m.hel) m.hel.visible = !!on; };

  // ───────── 이야기 한 편 ─────────
  var ST = null, seq = null, ci = 0, C = null, ct = 0, T = 0, br = 'main', wall = 0, acts = {}, cars = {}, playing = false, hold = null, idle = 0, sway = 0, prevT = 0, freeze = 1, shake = 0, CP = new T3.Vector3(), CL = new T3.Vector3(), doneCb = null, played = {}, last = null;
  self.list = TG.SafeStories || [];
  self.setMood = function (n, az, el) { var k = n + '|' + az + '|' + el; if (mood === k) return; mood = k; if (fall && fall.obj) S.remove(fall.obj); var w = A.set(L, n, az, el); L.bake(L.q === 'low' ? 72 : 88, -4, 12); fall = A.fall(L, w); };
  self.open = function (story, cb) {
    if (last && last.close) last.close(self); last = story;   // 앞 이야기의 소품·안전모를 먼저 치운다(사람 목록을 비우기 전에)
    ST = story; doneCb = cb; self.setMood(ST.mood || 'day', ST.az, ST.el); for (var k in pool) { pool[k].show(false); pool[k].hidd = true; } acts = {}; cars = {}; for (k in patrol) patrol[k].g.visible = false, patrol[k].x = -3000;
    (ST.people || []).forEach(function (p) { var m = man(p.model + (p.v || ''), p.kind, p.opt); m.def = p; m.ex = 0; m.fresh = true; m.cyc = undefined; m.lift = undefined; acts[p.id] = m; m.show(true); }); (ST.cars || []).forEach(function (c) { var q = c.patrol ? (patrol[c.patrol] || (patrol[c.patrol] = RC.patrol(c.patrol))) : { type: c.type, hue: c.hue || 0.1, x: 0, y: 0, z: 0, h: 0, spin: 0, steer: 0, ind: 0, pitch: 0, roll: 0, len: { bus: 10.9, gbus: 10.9, van: 5.1, suv: 4.75, hatch: 4.1 }[c.type] || 4.65, wid: c.type === 'bus' || c.type === 'gbus' ? 2.5 : 1.87 }; q.def = c; if (c.col !== undefined && !c.patrol) q._col = new T3.Color(c.col).convertSRGBToLinear(); if (c.patrol) q.g.visible = true; cars[c.id] = q; });
    if (ST.setup) ST.setup(self); played = {}; run('main');
  };
  function run(name) { seq = ST.clips[name]; ci = -1; next(); }
  self.go = run;
  // 말이 잘리지 않게: 다음 말이 나올 때까지의 장면들이 이번 말보다 짧으면 그만큼 천천히(1.6배까지) 보여 준다. 첫 두 장면은 조금 앞에서부터 시작한다(2026-12-26)
  var slowK = 1;
  function fit() {
    var s = C.sub && C.sub.say !== null ? C.sub : null; if (s && au && au.voiceLen) { var need = au.voiceLen(s.say || s.t, { kind: s.k || 'narrator', who: s.who }), sum = C.d0, i, q; slowK = 1; if (need > 0) { need += (au.voiceLeft ? au.voiceLeft() : 0) + 0.15; for (i = ci + 1; i < seq.length; i++) { q = seq[i]; if (q.pick || q.play) { sum += 3; break; } if (q.go || (q.sub && q.sub.say !== null)) break; sum += q.d0 !== undefined ? q.d0 : q.dur !== undefined ? q.dur : Math.abs(q.z - q.a) / (q.rate || 1); }
      if (need > sum) { if (ci <= 1 && seq === ST.clips.main && C.z > C.a0 && C.fx !== 'slow') { var add = Math.min(4, need - sum); C.a = C.a0 - add * (C.z - C.a0) / C.d0; C.dur = C.d0 + add; return; } slowK = Math.min(1.6, need / sum); } } }
    C.dur = C.d0 * slowK;
  }
  function next() {
    ci++; hold = null; for (var a in acts) { acts[a].snap = true; acts[a].pose = {}; } UI.pick(null); UI.hud(null); if (!seq || ci >= seq.length) { playing = false; C = null; UI.sub(null); if (doneCb) doneCb(ST); return; }
    var p = C; C = seq[ci]; if (C.go) { run(C.go); return; } playing = true; ct = 0; idle = 0; br = C.br || 'main'; T = prevT = C.a; if (!C.play && !C.pick) { if (C.d0 === undefined) { C.d0 = C.dur !== undefined ? C.dur : Math.abs(C.z - C.a) / (C.rate || 1); C.a0 = C.a; } C.a = C.a0; C.dur = C.d0; fit(); T = prevT = C.a; } C.i0 = false;
    UI.sub(C.sub || null); UI.step(C.step || ''); UI.mode(C.fx || ''); UI.mark(null); if (C.sub && C.sub.say !== null && au) au.say(C.sub.say || C.sub.t, { kind: C.sub.k || 'narrator', who: C.sub.who, queue: au.voiceLeft && au.voiceLeft() > 0.05 }); if (C.s0) snd(C.s0); if (C.title) UI.title(C.title); else UI.title(null);
    cabin.pillar.opacity = 1; cabin.phone.visible = false; if (C.play) { hold = C.play(self, C); } if (C.on) C.on(self);
  }
  self.next = next; self.skip = function () { if (C && !C.pick && !C.play) { if (au && au.hush) au.hush(); next(); } };
  function snd(n) { if (au && au.ready && au[n]) au[n](); else if (au && n === 'cuckoo') au.crossSignal && au.ready && au.crossSignal('cuckoo'); }
  self.snd = snd;
  self.T = function (v) { if (v !== undefined) T = v; return T; };
  self.seen = function (k) { return !!played[k]; }; self.see = function (k) { played[k] = (played[k] || 0) + 1; return played[k]; }; self.br = function () { return br; };
  // 손으로 모는 차: 자리와 빠르기를 바로 준다. hand = 멈춘 자리를 이야기에 넘겨준다
  self.drive = function (k, s, v, a) { var c = cars[k]; c.man = { s: s, v: v, a: a }; }; self.hand = function (k, s) { cars[k].off = s; };
  self.actor = function (k) { return acts[k]; }; self.car = function (k) { return cars[k]; };

  function pose(dt) {   // 이야기 시각 T 의 모습으로 세운다
    var k, dT = T - prevT; for (k in acts) { var m = acts[k], K = m.def.tr[br] && (typeof m.def.tr[br] === 'function' || T >= m.def.tr[br][0][0]) ? m.def.tr[br] : m.def.tr.main; if (typeof K === 'function') { K(m, T, self); } else { var q = walkAt(K, T); m.x = q.x0; m.z = q.z0; m.v = q.v * (dT < 0 ? -1 : 1); var th = q.dir !== null ? q.dir : q.hh; if (m.fresh || Math.abs(dT) > 0.6) m.h = th; else m.h += wrap(th - m.h) * (1 - Math.exp(-Math.max(Math.abs(dT), dt * 0.4) * 9)); m.set(q.act || 'idle'); m.xact = q.x || null; m.look = q.look || 0; m.crouch = q.cr || 0; m.hidd = !!q.hide; }
      m.y = m.lift !== undefined ? m.lift : st.groundY(m.x, m.z); if (m.fresh) { m.fresh = false; m.pose = {}; m.ex = 0; } m.show(!m.hidd); }
    for (k in cars) { var c = cars[k], f = c.def.mv[br] || c.def.mv.main; var r = c.man && hold ? c.man : typeof f === 'function' ? f(T, c) : f.sp(T), p = f.path || c.def.path, w = c.def.patrol ? c.wb : 2.7, a = p.at(r.s, w); if (!c.def.patrol && k === self.povCar) c.hid = true; else c.hid = !!(c.def.hide && c.def.hide(T, br)); c.x = a.x; c.z = a.z; c.v = r.v; var a2 = p.at(r.s + 0.5, w); c.steer = cl(wrap(a2.h - a.h) * 2 * w, -0.6, 0.6); c.h = a.h; c.spin = r.s; c.brake = r.a < -0.4 || (r.v < 0.05 && !c.def.park); c.acc = r.a; c.pitch = (c.pitch || 0) + (cl(-r.a * 0.0075, -0.03, 0.055) - (c.pitch || 0)) * Math.min(1, Math.abs(dT) * 9 + 0.02); if (c.def.ind) c.ind = c.def.ind(T); c.y = 0; if (c.def.patrol) c.g.visible = !c.hid; }
    if (ST.each) ST.each(self, T, br, dt); if (ST.sig) { var s = ST.sig(T, br); st.setSig(s[0], s[1], s[2]); }
  }
  function eye(c, dy) { var s = Math.sin(c.h), k = Math.cos(c.h); return [c.x + k * 0.38 + s * 0.30, (dy || 1.42), c.z - s * 0.38 + k * 0.30]; }
  function vec(p, u) { if (typeof p === 'function') return p(u, T, self); if (typeof p[0] === 'number') return p; var n = p.length - 1, q = cl(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(q)), k = q - i; if (n === 1) k = sm(k); return [mix(p[i][0], p[i + 1][0], k), mix(p[i][1], p[i + 1][1], k), mix(p[i][2], p[i + 1][2], k)]; }
  function num(p, u) { return p === undefined ? undefined : typeof p === 'number' ? p : mix(p[0], p[1], sm(u)); }
  var fovNow = 40;
  function camera(dt, u) {
    var c = (hold && hold.cam) || C.cam; if (!c) return; var P, Q, f = num(c.f, u) || 40, pt = cam.aspect < 1; if (pt && c.pt) c = Object.assign({}, c, c.pt), f = num(c.f, u) || f;
    if (c.pov) { var car = cars[c.pov]; P = eye(car, c.ey); var yw = car.h + (num(c.yaw, u) || 0), sk = pt && c.seek && acts[c.seek]; if (sk) yw = Math.atan2(sk.x - P[0], sk.z - P[2]);   // 세로 화면은 좁아서 그 사람을 가운데로
      var pi = num(c.pit, u); pi = pi === undefined ? -0.06 : pi; Q = [P[0] + Math.sin(yw) * 10, P[1] + pi * 10, P[2] + Math.cos(yw) * 10]; self.povCar = c.pov; cabin.g.visible = true; cabin.g.position.set(car.x, (c.ey || 1.42) - 1.30, car.z); cabin.g.rotation.y = car.h; cabin.wheel.rotation.z = car.steer * 6; var hh = car.h; cabin.g.position.x += Math.sin(hh) * 0.30; cabin.g.position.z += Math.cos(hh) * 0.30; }
    else { self.povCar = null; cabin.g.visible = false; P = vec(c.p, u); Q = vec(c.l, u); if (c.on) { var a = acts[c.on] || cars[c.on]; P = [P[0] + a.x, P[1] + (a.y || 0), P[2] + a.z]; Q = [Q[0] + a.x, Q[1] + (a.y || 0), Q[2] + a.z]; } else if (c.lon) { var b = acts[c.lon] || cars[c.lon]; Q = [Q[0] + b.x, Q[1] + (b.y || 0), Q[2] + b.z]; } }
    sway += dt; var h = c.pov ? 0.004 : (c.hand === undefined ? 0.012 : c.hand); CP.set(P[0] + Math.sin(sway * 0.9) * h, P[1] + Math.sin(sway * 1.3 + 1) * h, P[2] + Math.cos(sway * 0.8) * h); CL.set(Q[0] + Math.sin(sway * 0.7 + 2) * h * 1.5, Q[1] + Math.cos(sway * 1.1) * h, Q[2]); if (shake > 0) { shake = Math.max(0, shake - dt); CP.x += (Math.random() - 0.5) * shake * 0.12; CP.y += (Math.random() - 0.5) * shake * 0.12; }
    var gy = st.groundY(CP.x, CP.z) + 0.12; if (CP.y < gy) CP.y = gy; cam.position.copy(CP); cam.lookAt(CL); if (c.roll) cam.rotateZ(num(c.roll, u)); var k = pt ? Math.pow(1.55 / Math.max(0.42, cam.aspect), 0.52) : cam.aspect < 1.5 ? 1.08 : 1; var ff = 2 * Math.atan(Math.tan(f * Math.PI / 360) * k) * 180 / Math.PI; ff = Math.min(ff, c.pov ? 84 : 88); if (Math.abs(ff - cam.fov) > 0.01) { cam.fov = ff; cam.updateProjectionMatrix(); } cam.near = c.pov ? 0.08 : 0.12; cam.updateMatrixWorld();
  }
  self.project = function (x, y, z) { V.set(x, y, z).project(cam); return { x: (V.x + 1) / 2, y: (1 - V.y) / 2, ok: V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 }; };

  // ───────── 한 화면 ─────────
  self.frame = function (dt) {
    wall += dt; st.clock = wall; L.U.rTime.value = wall; var u = 0;
    if (ST && C && playing) {
      prevT = T; ct += dt;
      if (hold) { hold.step(dt); if (!C) return; } else if (C.pick) { T += dt * (C.slow === undefined ? 0.02 : C.slow); idle += dt; if (!C.i0) { C.i0 = true; UI.pick(C.pick, choose, played); } var w = o.auto ? (C.wait || 3.4) : 16; if (idle > w - 1.1) UI.ghost(autoPick()); if (idle > w) { choose(autoPick()); } u = Math.min(1, ct / 8); }
      else { u = C.dur > 0 ? cl(ct / C.dur, 0, 1) : 1; var ku = C.ease ? sm(u) : u; T = mix(C.a, C.z, ku); }
      if (C && C.ev) C.ev.forEach(function (e, i) { var key = ST.id + br + ci + '_' + i; if (C['e' + i] !== ct && u >= e[0] && !C._d) { C._e = C._e || {}; if (!C._e[i]) { C._e[i] = 1; if (e[1] === 'shake') shake = 0.5; else if (typeof e[1] === 'function') e[1](self); else if (e[1] === 'skidBurst') { var stp = C.ev.filter(function (q) { return q[1] === 'shake'; })[0]; if (au && au.ready) au.skidBurst(((stp ? stp[0] : Math.min(1, e[0] + 0.5)) - e[0]) * C.dur); } else snd(e[1]); } } });
      pose(dt); if (C && C.tick) C.tick(self, u, dt); camera(dt, u); if (C && C.wedge && cars[C.wedge.car]) { wedge.visible = true; setWedge(cars[C.wedge.car], C.wedge.a0, C.wedge.a1, C.wedge.far || 14); wedge.material.opacity = 0.34 + 0.12 * Math.sin(wall * 5); } else wedge.visible = false; if (C && C.mark) { var m = acts[C.mark.on] || cars[C.mark.on], pr = self.project(m.x, (m.y || 0) + (C.mark.y || 0.9), m.z); UI.mark(pr.ok && u >= (C.mark.at || 0) ? pr : null, C.mark.t); }
      draw(dt, T - prevT); if (C && !hold && !C.pick && ct >= C.dur) { C._e = null; next(); }
    } else { UI.idle && UI.idle(self, dt); draw(dt, dt); }
  };
  function draw(dt, dT) {
    var all = [], k; for (k in cars) if (!cars[k].def.patrol) all.push(cars[k]); (self.extraCars || []).forEach(function (c) { all.push(c); }); RC.update(all, cam); for (k in patrol) patrol[k].sync(wall);
    var d = cl(Math.abs(dT), 0, 0.1); PP.update(Math.max(d, dt * 0.25), wall, cam); for (k in pool) if (pool[k].g.visible) { extra(pool[k], Math.max(d, dt * 0.35), wall); if (pool[k].cyc !== undefined) cyclist(pool[k]); mood2(pool[k]); } if (ST && ST.late) ST.late(self, T); if (self.after) self.after(dt, dT);
    lights.update(L.U.rNight.value > 0.3 ? all.concat(Object.keys(patrol).map(function (p) { return patrol[p]; }).filter(function (p) { return p.g.visible; })) : [], { sigs: st.sigs() });   /* 낮에도 불러야 밤 이야기의 앞등 빛이 남지 않는다 */ if (fall) fall.update(dt); var c = C && C.foc ? acts[C.foc] || cars[C.foc] : null; if (c) L.focus(c.x, c.z); else { V.set(0, 0, -1).applyQuaternion(cam.quaternion); L.focus(cam.position.x + V.x * 14, cam.position.z + V.z * 14); } L.render(dt);
  }
  self.still = function (dt) { draw(dt, dt); };
  function autoPick() { var P = C.pick.o, i; for (i = 0; i < P.length; i++) if (!P[i].ok && !played[P[i].go]) return i; for (i = 0; i < P.length; i++) if (P[i].ok) return i; return 0; }
  function choose(i) { if (!C || !C.pick) return; if (au && au.hush) au.hush(); var p = C.pick.o[i]; UI.pick(null); snd('pop'); played[p.go] = 1; run(p.go); }
  self.size = function (w, h, pr) { L.renderer.setPixelRatio(pr); L.renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  self.state = function () { return { id: ST && ST.id, clip: ci, T: T, br: br, ct: ct, playing: playing, pick: !!(C && C.pick), hold: !!hold, dur: C && C.dur, fx: C && C.fx, sig: ST && ST.sig ? ST.sig(T, br) : null }; }; Object.defineProperty(self, 'all', { get: function () { return { acts: acts, cars: cars }; } });
  self.stop = function () { var ST0 = ST; playing = false; C = null; ST = null; hold = null; for (var k in pool) { pool[k].show(false); } for (k in patrol) { patrol[k].g.visible = false; patrol[k].x = -3000; } if (ST0 && ST0.close) ST0.close(self); cars = {}; acts = {}; cabin.g.visible = false; wedge.visible = false; self.povCar = null; if (au && au.hush) au.hush(); else try { speechSynthesis.cancel(); } catch (e) { } UI.pick(null); UI.sub(null); UI.step(''); UI.mode(''); UI.mark(null); UI.title(null); UI.hud(null); };
  self.cam = cam; self.auto = function (v) { o.auto = v; };
  Object.defineProperty(self, 'isAuto', { get: function () { return !!o.auto; } });
};
