/* 🔄 피트 연습(v0.10.222) — 훈련장에서 앞차 뒤쪽 옆을 밀어 돌려 세우는 연습의 셈과 판정. 그림 없음(tools/drill-audit.js 가 그대로 돌린다).
   근거(미국 경찰이 공개한 교육자료):
     · 시속 35마일(약 56km)을 넘으면 하지 않는다 — LAPD 교육 회보 2013.3 · 새크라멘토 경찰 2024 · 샌버너디노 보안관실
     · 빠르기를 맞추고, 내 앞 옆면을 앞차 뒤 옆면에 나란히, 사이는 아주 조금(들이받지 않게) — LAPD
     · 닿는 자리는 앞차 뒤 범퍼와 뒷바퀴 사이 — 샌버너디노 / 뒤 옆면 — LAPD
     · 핸들은 1/4~1/2 바퀴 — LAPD · 새크라멘토. 세게 꺾거나 밟을 필요가 없고 두 번째로 닿기 쉬워진다 — 포틀랜드 경찰 연구 2015
     · 앞차 꽁무니가 25~30도 돌면 되돌릴 수 없다 → 떨어져 나와 앞으로 지나간다 — LAPD
     · 셋째 순찰차가 와 있어야 한다 · 지휘자 승인 — LAPD  · 다섯 번 가운데 네 번(80%) — 샌버너디노 합격 기준
   게임 설계값: 순찰차·훈련차 무게, 나란히 보는 칸의 크기, 부드러운 접촉의 빠르기(시속 8km), 중단 신호 뒤 4초. */
TG.DrillPit = function (o) {
  o = o || {}; var P = TG.DrillPhys, X = Math, HP = X.PI / 2, self = this, cl = P.cl, wrap = P.wrap, D = 57.2958;
  var me = P.make({ len: o.len || 4.64, wid: o.wid || 1.89, m: 1950, a: 1.42, b: 1.58, mu: 0.96 }), sus = P.make({ len: 4.65, wid: 1.82, m: 1500, a: 1.35, b: 1.53, mu: 0.88 });
  var LIST = [{ side: -1, kmh: 40 }, { side: 1, kmh: 40 }, { side: -1, kmh: 54 }, { side: 1, kmh: 54, stop: true }, { side: 1, kmh: 54 }], RUN = 600;   // stop = 다가가다 「중단」 신호가 떨어지는 번
  self.LIST = LIST; self.me = me; self.sus = sus; self.RUN = RUN; self.WHEEL = 15;   // 핸들을 이만큼 돌리면 바퀴가 1만큼 꺾인다
  var n = 0, ph = 'call', t = 0, pt = 0, V = 11, side = -1, rec = null, aid = true, hold = 0, acc = 0, lag = 0;
  var S = self.s = { ph: ph, n: 0, ov: 0, gap: 0, dv: 0, yaw: 0, inBox: false, turn: 0, stop: 0 };
  function go(p) { ph = S.ph = p; pt = 0; }
  self.begin = function (k) {
    n = S.n = k; var q = LIST[k]; V = q.kmh / 3.6; side = q.side; t = 0; hold = 0; acc = 0; lag = 0; P.set(sus, 0, 0, HP, V); P.set(me, -27, side * 3.7, HP, V); sus.spin = me.spin = 0; sus.brake = me.brake = false;
    rec = self.rec = { side: side, kmh: q.kmh, stopTest: !!q.stop, hit: null, hits: 0, last: -9, yaw: 0, steerMax: 0, second: false, early: false, off: false, over: false }; S.stop = 0; self.stopAt = 1.1 + (k * 37 % 7) * 0.12; go('call'); measure();
  };
  self.approve = function () { if (ph === 'call') { rec.ok = true; go('close'); } };
  self.aid = function (v) { if (v !== undefined) aid = v; return aid; };
  function measure() {
    var f = P.local(sus, me.x, me.z), dh = wrap(me.h - sus.h); S.ov = f[0] + X.cos(dh) * me.len / 2 + sus.len / 2; S.gap = P.gap(me, sus); S.dv = P.fwd(me) - P.fwd(sus); S.yaw = wrap(sus.h - HP) * D; S.turn = me.steer * self.WHEEL / (2 * X.PI); S.kmh = P.fwd(me) * 3.6; S.skmh = X.hypot(sus.vx, sus.vz) * 3.6; S.side = side;
    S.place = S.ov > 0.35 && S.ov < 1.75 && f[1] * side > -9 && -f[1] * side > 0 && S.gap < 1.15; S.same = X.abs(S.dv) < 1.2; S.inBox = S.place && S.same && S.gap > 0.12;
  }
  // in = { x -1~1 (오른쪽 +), gas, brk }
  self.step = function (dt, I) {
    t += dt; pt += dt; var H = 1 / 240, m = X.max(1, X.round(dt / H)), i; H = dt / m;
    var u = P.fwd(me), sv = P.fwd(sus), str = I.x || 0, lim = 0.262, want = X.abs(str) > 0.05 ? -(str < 0 ? -1 : 1) * X.pow(X.abs(str), 1.6) * lim : cl(-wrap(me.h - HP) * 1.5 - me.w * 0.25, -0.14, 0.14), a;
    // 빠르기: 도움을 켜면 발을 뗐을 때 앞차와 같은 빠르기가 된다(닿기 전까지)
    if (!rec.hit && aid && ph !== 'call' && ph !== 'halt') { var tv = V + (I.gas ? cl((1.05 - S.ov) * 0.8, 0.5, 2.8) : 0); a = I.brk ? -5.5 : cl((tv - u) * 2.2, -3, 2.6); } else if (ph === 'call') a = cl((V - u) * 2, -3, 2); else a = I.brk ? -6.5 : I.gas ? 2.6 * (1 - u / 21) : -0.5;
    me.ax = u <= 0.05 && a < 0 ? 0 : a; me.brake = a < -1;
    for (i = 0; i < m; i++) {
      me.steer += cl(want - me.steer, -0.62 * H, 0.62 * H);
      var ya = wrap(sus.h - HP), yd = X.abs(ya) * D;
      // 훈련차 운전자: 처음에는 차로를 지키고, 밀리면 늦게 되잡으려 하고, 많이 돌면 멈춤 페달을 밟는다
      if (rec.hit) lag += H; if (yd > 46 || (rec.hit && t - rec.hit.t > 6)) { sus.lock = true; sus.brake = true; } else { var d = cl(-ya * 0.9 - sus.w * 0.22 + cl(sus.z * 0.05, -0.05, 0.05), -0.11, 0.11); if (!rec.hit || lag > 0.3) sus.steer += cl(d - sus.steer, -0.45 * H, 0.45 * H); sus.ax = rec.hit ? -0.3 : cl((V - sv) * 1.2, -2, 2); }
      P.step(me, H); P.step(sus, H); var q = P.touch(me, sus, H);
      if (q) { if (!rec.hit) { var l = P.local(sus, q.x, q.z), lm = P.local(me, q.x, q.z); rec.hit = { t: t, v: q.v, f: l[0], side: l[1] > 0 ? 1 : -1, mf: lm[0], kmh: X.max(u, sv) * 3.6, dv: u - sv, ov: S.ov }; if (ph !== 'stop' && ph !== 'halt') go('push'); } else if (t - rec.last > 0.45 && q.v > 0.25) rec.second = true; rec.last = t; rec.hits++; }
    }
    me.spin += u * dt; sus.spin += sus.lock ? 0 : sv * dt; if (rec.hit) rec.steerMax = X.max(rec.steerMax, rec.yaw < 30 ? X.abs(me.steer) : 0); rec.yaw = X.max(rec.yaw, X.abs(unw())); measure();
    if (ph === 'halt') return;
    if (X.abs(me.z) > 21 || X.abs(wrap(me.h - HP)) > 1.25) rec.off = true;
    if (ph === 'close') { hold = S.inBox ? hold + dt : 0; if (hold > 0.7) go('ready'); }
    if (ph === 'ready' && !S.place && pt > 0.4) { go('close'); hold = 0; }
    if (LIST[n].stop && !S.stop && !rec.hit && (ph === 'ready' || (ph === 'close' && S.ov > -1.5 && pt > 1)) && (S.armed = (S.armed || 0) + dt) > self.stopAt) { S.stop = t; go('stop'); } if (ph === 'call') S.armed = 0;
    if (ph === 'stop' && (rec.hit || S.ov < -7 || t - S.stop > 5)) { rec.back = S.ov < -7 && t - S.stop <= 4.05; return end(); }
    if (ph === 'push' && rec.yaw > 28) go('clear');
    if (ph === 'push' && pt > 5.5) return end();
    if (ph === 'clear') { var far = P.local(me, sus.x, sus.z)[0] < -7; rec.past = rec.past || far; if ((X.hypot(sus.vx, sus.vz) < 0.15 && (far || pt > 6)) || pt > 9) return end(); }
    if ((ph === 'close' || ph === 'ready') && sus.x > RUN - 40) { rec.late = true; return end(); } if (rec.off && ph !== 'clear') return end();
    if (ph !== 'call' && t > 70) return end();
  };
  var lastH = 0, sumH = 0; function unw() { if (t < 0.1) { lastH = sus.h; sumH = 0; } sumH += wrap(sus.h - lastH); lastH = sus.h; return sumH * D; }
  function end() { go('halt'); self.verdict = grade(rec); rec.list = self.verdict.list; rec.pass = self.verdict.pass; }
  function grade(r) {
    var L = [], h = r.hit; if (r.stopTest) { L.push(['중단 신호에 닿지 않고 물러났어요', !h && !!r.back, h ? '중단 신호 뒤에 닿았어요. 신호가 오면 멈춤부터 밟아요' : '물러나는 것이 늦었어요. 바로 멈춤을 밟아요']); return { list: L, pass: L[0][1] }; }
    if (r.late || !h) { L.push(['앞차 뒤쪽 옆에 닿기', false, r.off ? '길을 벗어났어요. 조금만 꺾어요' : '끝까지 닿지 못했어요. 나란히 선 다음 살짝 꺾어요']); return { list: L, pass: false }; }
    L.push(['시속 56km를 넘지 않음', h.kmh <= 56.4, '너무 빨랐어요. 시속 56km를 넘으면 하지 않아요']);
    L.push(['빠르기를 맞춤', X.abs(h.dv) * 3.6 <= 8, h.dv > 0 ? '앞차보다 빨랐어요. 밀기가 아니라 들이받기가 돼요' : '앞차보다 느렸어요. 나란히 따라붙어요']);
    L.push(['뒤 범퍼와 뒷바퀴 사이에 닿음', h.f < -1.15, '너무 앞쪽이에요. 앞차 뒷바퀴보다 뒤에 닿아야 돌아요']);
    L.push(['핸들은 반 바퀴까지만', r.steerMax * self.WHEEL / 6.2832 <= 0.53, '너무 많이 꺾었어요. 1/4~1/2 바퀴면 충분해요']);
    L.push(['앞차가 돌아섬', r.yaw > 95, '돌기 전에 떨어졌어요. 닿은 채로 부드럽게 밀어요']);
    L.push(['한 번만 닿고 앞으로 지나감', !r.second && !!r.past && !r.off, r.second ? '두 번 닿았어요. 돌기 시작하면 핸들을 펴고 지나가요' : '지나가지 못했어요. 돌기 시작하면 핸들을 펴고 앞으로 가요']);
    return { list: L, pass: L.every(function (q) { return q[1]; }) };
  }
  // 시범 · 점검용 운전: 사람이 누르는 것과 같은 입력만 낸다
  self.auto = function (I, o) {
    o = o || {}; I.x = I.gas = I.brk = 0; var z = me.z - sus.z, l = X.abs(z), to = -side;   // to = 앞차 쪽으로 꺾는 방향(오른쪽 +: 동쪽을 볼 때 남 = +z)
    if (ph === 'stop') { I.brk = 1; return I; } if (ph === 'call') return I;
    if (ph === 'close' || ph === 'ready') { if (S.ov < 0.75 + (o.ov || 0)) I.gas = S.ov < 0.3 || aid ? 1 : 0; var wantL = S.ov > -2.5 ? 2.42 : 3.3, err = l - wantL, rate = -(me.vz) * side; I.x = to * cl(err * 0.55 - rate * 0.55, -0.45, 0.45); if (X.abs(I.x) < 0.06) I.x = 0; if (ph === 'ready' && pt > 0.9) I.x = to * (o.st || 0.58); return I; }
    if (ph === 'push') { I.x = to * (o.st || 0.58); I.gas = 1; return I; } I.gas = P.fwd(me) < 14 ? 1 : 0; I.x = cl(wrap(me.h - HP) * 1.1, -0.5, 0.5); return I;
  };
  self.time = function () { return t; }; self.phT = function () { return pt; }; self.begin(0);
};
