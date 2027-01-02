/* 🚶 걸음(2026-12-26) — 소유자 「걸음걸이 동작이 뚝뚝 끊어져」. 이야기·실제처럼 근무(js/real-people.js)와 게임·교실 사람(js/character.js)이 같이 쓴다.
   전에는 ① 발을 바꿔 디딜 때마다 엉덩이 높이가 한 화면 사이에 5~10cm 튀었고 ② 0 → 걷는 속도로 바로 바뀌었고 ③ 발이 몸 속도와 따로 놀아 미끄러졌다.
   지금은 발부터 정한다: 디딘 발은 땅의 그 자리에 그대로 두고(미끄러짐 0), 뜬 발만 다음 디딜 자리로 부드럽게 옮긴다. 걸음은 시간이 아니라 **간 거리**로 넘어가서 느린 장면·느린 폰에서도 발이 따로 놀지 않는다.
   엉덩이 높이는 두 다리가 닿는 높이를 매끄럽게 이은 것. 멈추면 뜬 발을 마저 디디고 뒤에 남은 발을 모은다. */
TG.Gait = function (a, b, hip, ank, hx) {
  var self = this, len = a + b, K = Math.sqrt(0.85 / len), U = len / 0.85, R0 = len * 0.999, px = 0, pz = 0, first = true, was = false, vs = 0, rs = 0, cool = 0;
  this.a = a; this.b = b; this.ph = 0; this.w = 0; this.run = 0; this.H = hip - ank; this.sway = 0; this.f = [foot(1), foot(-1)];
  function foot(sd) { return { sd: sd, s: 0, g: 0, g0: 0, x: 0, z: 0, nl: 0, lx: 0, lz: 0, ly: 0, lp: 0, he: 0, y: 0, pit: 0, wx: 0, wz: 0, ox: 0, oz: 0, hp: 0, kn: 0, hz: 0, ft: 0 }; }
  function cl(v, p, q) { return v < p ? p : v > q ? q : v; } function sm(t) { t = cl(t, 0, 1); return t * t * (3 - 2 * t); } function mix(p, q, k) { return p + (q - p) * k; }
  function smin(p, q, k) { var h = Math.max(k - Math.abs(p - q), 0); return Math.min(p, q) - h * h / (4 * k); }
  this.reset = function () { first = true; };
  // dt 초 · 몸 자리 x,z · 방향 h · 빠르기 v(뒤로 걷거나 되감을 때 음수) · o { free: 제자리에서 걷기(밀고 가는 자전거 옆), cr, cz: 쪼그림 때 앞뒤 발 벌림 }
  this.step = function (dt, x, z, h, v, o) {
    var sp = Math.abs(v), dir = v < 0 ? -1 : 1, i, F = this.f, S, C, q; if (o && o.free) { x = px + Math.sin(h) * v * dt; z = pz + Math.cos(h) * v * dt; }
    var dx = x - px, dz = z - pz, mv = Math.hypot(dx, dz), jump = first || mv > 0.12 + sp * dt * 3; if (first) vs = sp; vs += (sp - vs) * (1 - Math.exp(-dt * 10)); S = Math.sin(h); C = Math.cos(h);
    var vn = Math.max(vs, 0.28) * K, r = sm((vn - 2.1) / 0.9); rs += (r - rs) * (jump ? 1 : 1 - Math.exp(-dt * 8)); r = rs; this.run = r;
    var f = mix(0.62 + 0.32 * vn, 1.30 + 0.09 * vn, r) * K, du = mix(0.60, 0.38, r), stride = Math.max(vs, 0.28) / f, St = stride * du, LA = mix(0.425, 0.40, r), lift = mix(0.060, 0.20, r) * U * cl(vs / 0.7, 0.45, 1), hh = 0.138 * U, hf = 0.080 * U, hs = 0.016 * U, mvg = sp > 0.06, lat = hx * (1 - 0.28 * this.w), T = this, amp = cl(vn / 1.0, 0.25, 1);
    function hx0(d, s) { return x + S * d + C * s; } function hz0(d, s) { return z + C * d - S * s; }   // 몸에서 앞으로 d · 왼쪽으로 s 인 땅 자리
    function heelAt(p) { return Math.pow(cl((p / du - 0.48) / 0.52, 0, 1), 1.8) * amp; } function pitAt(p, he) { return -0.24 * (1 - r * 0.7) * amp * (1 - sm(p / du / 0.16)) + 0.66 * he; }
    if (!mvg && !jump && mv > 0) F.forEach(function (e) { e.x += dx; e.z += dz; e.lx += dx; e.lz += dz; e.wx += dx; e.wz += dz; });   // 걷지 않는데 자리가 옮겨짐 = 탈것에 실려 감(킥보드) → 발도 같이
    if (jump) {   // 처음이거나 자리가 훌쩍 바뀜: 그 걸음의 한가운데에서 바로 시작
      first = false; was = mvg; cool = 0; this.w = mvg ? 1 : 0;
      for (i = 0; i < 2; i++) { q = F[i]; var p0 = (this.ph + 0.5 * i) % 1; q.g0 = 0; q.he = 0; q.pit = 0; if (!mvg) { q.s = 0; q.x = hx0(0, q.sd * lat); q.z = hz0(0, q.sd * lat); } else if (p0 < du) { q.s = 0; q.he = heelAt(p0); q.pit = pitAt(p0, q.he); q.x = hx0(LA * St - p0 * stride, q.sd * lat); q.z = hz0(LA * St - p0 * stride, q.sd * lat); } else { q.s = 1; var o0 = dir > 0 ? (LA - 1) * St - (p0 - du) * stride : LA * St + (1 - p0) * stride; q.lx = hx0(o0, q.sd * lat); q.lz = hz0(o0, q.sd * lat); q.ly = dir > 0 ? hh * amp : 0; q.lp = dir > 0 ? 0.66 * amp : -0.2 * amp; } }
    } else if (mvg && !was) {   // 걷기 시작: 뒤에 있는 발(뜬 발이 있으면 그 발)부터 내민다
      i = F[0].s ? 0 : F[1].s ? 1 : ((F[0].x - x) * S + (F[0].z - z) * C) * dir <= ((F[1].x - x) * S + (F[1].z - z) * C) * dir ? 0 : 1; q = F[i]; var g1 = q.s ? cl(q.g, 0.02, 0.9) : 0.02; if (q.s) { q.g0 = g1; q.lx = q.wx; q.lz = q.wz; q.ly = q.y; q.lp = q.pit; } this.ph = (du + (1 - du) * (dir > 0 ? g1 : 1 - g1) - 0.5 * i + 1) % 1;
    } else if (!mvg && was) F.forEach(function (e) { if (e.s) { e.lx = e.wx; e.lz = e.wz; e.ly = e.y; e.lp = e.pit; e.g0 = 0; e.g = 0; } });
    if (mvg && !jump) this.ph = (this.ph + dir * Math.min(0.45, mv / stride) + 1) % 1; was = mvg; px = x; pz = z;
    this.w += ((mvg ? 1 : 0) - this.w) * (1 - Math.exp(-dt * 7));
    for (i = 0; i < 2; i++) {
      q = F[i]; var p = (this.ph + 0.5 * i) % 1, tx, tz, e, g;
      if (mvg) {
        var sw = p >= du; if (sw && !q.s) { q.s = 1; q.lx = q.wx; q.lz = q.wz; q.ly = q.y; q.lp = q.pit; q.g0 = 0; }
        else if (!sw && q.s) { q.s = 0; q.he = dir > 0 ? 0 : heelAt(p); q.x = hx0(LA * St - p * stride, q.sd * lat); q.z = hz0(LA * St - p * stride, q.sd * lat); }
        if (sw) { g = dir > 0 ? (p - du) / (1 - du) : (1 - p) / (1 - du); q.g = g; g = cl((g - q.g0) / (1 - q.g0), 0, 1); var rem = (1 - q.g) * (1 - du) * stride, off = dir > 0 ? LA * St + rem : (LA - 1) * St - rem; tx = hx0(off, q.sd * lat); tz = hz0(off, q.sd * lat); var hb = g * (1 - g) * (1 - g); e = sm(g) + (dir > 0 ? mix(0.40, 0.65, r) : 0.3) * hb; q.wx = mix(q.lx, tx, e); q.wz = mix(q.lz, tz, e); var sn = Math.sin(Math.PI * g), yE = dir > 0 ? hs * amp : hh * amp, pE = dir > 0 ? -0.24 * (1 - r * 0.7) * amp : 0.66 * amp; q.y = mix(q.ly, yE, sm(g * 1.1)) + lift * sn * sn + (dir > 0 ? 0.16 * U * amp * hb : 0); q.pit = mix(q.lp, pE, sm((g - 0.08) / 0.86)); if (dir < 0) q.he = amp; }
      } else if (q.s) { q.g = Math.min(1, q.g + dt / 0.32); g = q.g; tx = hx0(0, q.sd * lat); tz = hz0(0, q.sd * lat); e = sm(g); q.wx = mix(q.lx, tx, e); q.wz = mix(q.lz, tz, e); var s2 = Math.sin(Math.PI * g); q.y = q.ly * (1 - e) + 0.035 * U * s2 * s2; q.pit = q.lp * (1 - e); if (g >= 1) { q.s = 0; q.x = tx; q.z = tz; q.he = 0; cool = 0.04; } }
      if (!q.s) { var he = mvg ? heelAt(p) : 0, kk = 1 - Math.exp(-dt * 26); q.he += (he - q.he) * kk; q.pit += ((mvg ? pitAt(p, q.he) : 0) - q.pit) * kk; q.wx = q.x + S * hf * q.he; q.wz = q.z + C * hf * q.he; q.y = hh * q.he + (mvg ? hs * amp * (1 - sm(p / du / 0.22)) : 0); if (!mvg) q.y = Math.max(q.y, 0); }
    }
    cool -= dt; if (!mvg && !F[0].s && !F[1].s && cool <= 0) { var er = F.map(function (e) { return Math.hypot(e.x - hx0(0, e.sd * lat), e.z - hz0(0, e.sd * lat)); }), j = er[0] > er[1] ? 0 : 1; if (er[j] > 0.045 * U) { q = F[j]; q.s = 1; q.g = 0; q.g0 = 0; q.lx = q.wx; q.lz = q.wz; q.ly = q.y; q.lp = q.pit; } }
    // 엉덩이: 두 다리가 닿는 높이를 매끄럽게 잇는다
    var hy = Math.min(hip - ank, len * 0.9985), top = Math.min(hy, len * mix(0.9985, mix(0.987, 0.960, r), this.w)), n = [0, 0]; function need(oz, y) { return Math.max(0.90 * len, Math.sqrt(Math.max(0, R0 * R0 - oz * oz)) + y); }
    for (i = 0; i < 2; i++) { q = F[i]; var ex = q.wx - x, ez = q.wz - z; q.oz = ex * S + ez * C; q.ox = ex * C - ez * S; if (q.s && mvg) { g = cl((q.g - q.g0) / (1 - q.g0), 0, 1); n[i] = g < 0.35 ? mix(q.nl, top + 0.02 * U, sm(g / 0.35)) : mix(top + 0.02 * U, need(LA * St, hs * amp), sm((g - 0.35) / 0.65)); } else { n[i] = need(q.oz, q.y); q.nl = Math.min(n[i], top + 0.02 * U); } }
    var kk2 = 0.030 * U, Ht = smin(smin(n[0], n[1], kk2), top, kk2) + 0.008 * U * (1 - this.w); Ht = Math.min(Ht, hy); this.H += (Ht - this.H) * (jump ? 1 : 1 - Math.exp(-dt * 24)); this.sway = 0.020 * U * this.w * (1 - r) * Math.cos(6.28318 * (this.ph - 0.30));
    return this;
  };
  // 엉덩이에서 본 발목 자리 → 엉덩이·무릎 각(두 마디 역운동학). J = 관절 묶음, H = 엉덩이 높이(발목 바닥에서)
  // 다리가 거의 다 펴질 때 무릎이 툭 꺾이지 않게 마지막 몇 mm 를 부드럽게 줄인다
  function soft(d) { var w = 0.004 + 0.018 * self.w, d0 = len * (1 - w); d = Math.max(d, 0.2 * len); return d < d0 ? d : d0 + len * w * 0.92 * (1 - Math.exp(-(d - d0) / (len * w * 0.92))); }
  this.pose = function (J, H, za, zb, ex) {
    for (var i = 0; i < 2; i++) { var q = this.f[i], sd = i ? 'R' : 'L', fz = (za === undefined ? q.oz : i ? zb : za), fy = (za === undefined || ex ? q.y : 0) + (this.off ? this.off[i] : 0) - H, d = soft(Math.hypot(fz, fy)), bend = Math.PI - Math.acos(cl((a * a + b * b - d * d) / (2 * a * b), -1, 1)), al = Math.acos(cl((a * a + d * d - b * b) / (2 * a * d), -1, 1)), hp = Math.atan2(fz, -fy) + al, lx = cl((q.ox - this.sway - q.sd * hx) / Math.max(0.3 * len, H), -0.4, 0.4);
      J['hp' + sd].rotation.set(-hp, 0, lx * cl(Math.abs(fy) / d, 0.3, 1)); J['kn' + sd].rotation.set(bend, 0, 0); q.hp = hp; q.kn = bend; q.ft = hp - bend + q.pit; }
  };
};
