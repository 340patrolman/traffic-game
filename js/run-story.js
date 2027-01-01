/* 🚒 길을 열어라 · 이야기 「한 사람을 살리러 가는 길」 — 같은 불 신고를 세 자리에서 겪는다: 먼저 가서 길을 여는 순찰차 · 뒤따르는 소방차 · 퇴근길에 비켜 주는 시민.
   소유자 2027-01-01 「경찰차 소방차의 마음을 알릴수 있는 게임과 보람을 느낄수 있는 방식으로 … 끝까지 안비켜주는 차들 그럼에도 서로 도와가며 국민을 지키는 경찰들」.
   손은 그대로 하나(누르면 달리고 떼면 선다). 셈은 js/run-sim.js, 여기서는 이야기의 사건만 정한다. 지어낸 이야기이고 빠르기·사이는 게임 값이다. */
TG.RunStory = (function () {
  var LZ = 4.95, LW = 3.3, HP = Math.PI / 2, B1 = '반포대로';
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function sm(u) { u = cl(u, 0, 1); return u * u * (3 - 2 * u); }
  var BASE = { mood: 'dusk', gap: [1.9, 3.9], v: [10, 12], tr: [0.45, 0.8], ear: 0, from: '출동', to: '불이 난 집' };
  var ST = [
    { id: 'police', who: '경찰관', hero: 'ioniq', name: '순찰차', xs: [['서초3동사거리', '효령로', 2, B1], ['교대입구 교차로', '사임당로', 2, B1]], held: [1], clear: [1], start: 50, seg: [262, 60], grip: 7.6, par: 75, head: '길을 여는 사람', lead: '불이 난 집에 아직 한 사람이 있어요.<br>소방차보다 먼저 가서 길을 열어요.' },
    { id: 'fire', who: '소방관', hero: 'fire', name: '소방차', me: [8.2, 2.46], vmax: 19, acc: 3.7, v0: 8, xs: [['교대입구 교차로', '사임당로', 2, B1], ['대검찰청 앞', '반포대로34길', 2, B1]], held: [0], clear: [1], start: 66, seg: [285, 60], grip: 5.2, par: 85, head: '달려가는 사람', lead: '물을 가득 실은 소방차예요.<br>무거워서 천천히 서요. 미리 떼야 해요.' },
    { id: 'people', who: '나', hero: 'sedan', name: '퇴근길', me: [4.7, 1.85], vmax: 11.5, acc: 3.0, v0: 6, xs: [['서초역사거리', '서초대로', 2, B1]], held: [0], green: 1, clear: [0], start: 330, seg: [60], grip: 3.8, par: 120, to: '집', head: '비켜 주는 사람', lead: '이번에는 그 길 위의 시민이에요.<br>뒤에서 사이렌이 들려와요.' }
  ].map(function (o) { return Object.assign({}, BASE, o); });
  function say(s, who, t, sec) { s.ev.push({ say: [who, t, sec || 2.6] }); }
  function car(s, ty, x, z, hue, v) { var c = s.mk(ty, x, z, HP, v || 0); c.hue = hue; c.brake = false; c.want = v || 0; c.sc = 1; return c; }
  function actor(role, x, z, h, v) { var big = role === 'fire', o = { role: role, x: x, y: 0, z: z, h: h, v: v || 0, len: big ? 8.2 : role === 'amb' ? 5.9 : role === 'pal' ? 4.91 : 4.64, wid: big ? 2.46 : 1.95, spin: 0, brake: !v, on: true, steer: 0 }; return o; }
  // 이야기 차 한 대 굴리기: want 로 빠르기를 맞추고 같은 차로 앞차와 사이를 지킨다
  function roll(s, q, L, dt, end) { var w = q.want; if (end && q.x > end - 9) w = Math.min(w, Math.max(0, (end - 2 - q.x) * 0.8)); L.forEach(function (o) { if (o !== q && Math.abs(o.z - q.z) < 1.7 && o.x > q.x && o.x - q.x < 16) w = Math.min(w, Math.max(0, (o.x - q.x - (o.len + q.len) / 2 - 1.5) * 0.9 + o.v * 0.3)); }); q.brake = w < q.v - 0.25 || (q.v < 0.15 && w < 0.15); q.v += cl(w - q.v, -(q.hard ? 9 : 5) * dt, 3.4 * dt); if (q.v < 0) q.v = 0; q.x += q.v * dt; q.spin += q.v * dt; if (q.zt !== undefined && Math.abs(q.zt - q.z) > 0.03) { var k = cl((q.zt - q.z) * 1.6, -2.2, 2.2) * Math.min(1, 0.35 + q.v / 5); q.z += k * dt; q.h = HP - cl(k / Math.max(4, q.v), -0.3, 0.3); } else { if (q.zt !== undefined) { q.z = q.zt; q.ind = 0; } q.h = HP; } }
  function clampMe(s, q, gap) { var me = s.me; if (Math.abs(q.z - me.z) > (q.wid + me.wid) / 2 - 0.15) return; var d = q.x - me.x, n = (q.len + me.len) / 2 + (gap || 0.7); if (d > 0 && d < n) { me.x = q.x - n; me.v = Math.min(me.v, q.v); } }

  function attach(s) {
    var S = s.st = { p: 0, T: 0, ok: 0, cut: 0, gave: 0, cars: [], acts: [], men: [], tip: '', hint: '', lost: 0, dist: 130 }, L = s.L, X = s.X, id = L.id, a, q;
    s.vmen = S.men;
    function post(c, left, right) {   // 막아 준 교차로: 왼쪽·오른쪽에 순찰차가 비스듬히 서고 경찰관이 손을 든다
      if (left) S.acts.push(left); S.acts.push(right); S.men.push({ k: 'officer', x: c.x - 0.2, z: -5.6, h: Math.PI, act: 'stop', show: !!left }, { k: 'officer', x: c.x + 0.6, z: 9.0, h: 0, act: 'stop', show: true });
    }
    if (id === 'police') {
      a = X[0].x + X[0].hw + 62; S.stub = car(s, 'suv', a, LZ, 0.1); S.cars = [S.stub, car(s, 'van', a - 1.5, 1.65, 0.6), car(s, 'sedan', a + 8.5, 1.65, 0.72), car(s, 'sedan', a - 7.5, 8.25, 0.42), car(s, 'hatch', a + 0.4, 8.25, 0.87), car(s, 'taxi', a + 8.0, 8.25, 0.3)];
      S.pal = actor('pal', -40, -1.65, HP, 0); S.pal.on = false; S.pal2 = actor('pal2', X[1].x + 3.0, 12.0, -HP - 0.45, 0); post(X[1], S.pal, S.pal2);
    } else if (id === 'fire') {
      post(X[0], actor('ioniq', X[0].x - 2.9, -9.2, HP + 0.55, 0), actor('pal2', X[0].x + 3.0, 12.0, -HP - 0.45, 0)); S.men[0].show = true;
      a = X[0].x + X[0].hw + 70; S.stub = car(s, 'sedan', a, LZ, 0.44); S.cars = [S.stub, car(s, 'suv', a - 2.0, 1.65, 0.6), car(s, 'hatch', a + 6.5, 1.65, 0.2), car(s, 'sedan', a - 8.2, 8.25, 0.05), car(s, 'suv', a - 1.0, 8.25, 0.91), car(s, 'taxi', a + 6.2, 8.25, 0.3)];
    } else {
      s.me.x = 20; var m = s.me.x; S.cars = []; [[-49, 0.2], [-38, 0.62], [-17, 0.42], [-6, 0.72], [5, 0.1], [26, 0.87], [37, 0.3], [48, 0.6]].forEach(function (u, i) { S.cars.push(car(s, ['sedan', 'suv', 'hatch', 'sedan', 'taxi', 'suv', 'sedan', 'hatch'][i], m + u[0], 8.25, u[1], 6)); }); [[-20, 0.1], [-9, 0.45], [3, 0.66], [13, 0.2], [25, 0.8], [36, 0.05]].forEach(function (u, i) { S.cars.push(car(s, ['suv', 'sedan', 'van', 'hatch', 'sedan', 'suv'][i], m + u[0], 1.65, u[1], 6.3)); });
      S.lead = car(s, 'suv', m + 36, LZ, 0.55, 6); S.cars.push(S.lead); S.gaps = [[S.cars[1], S.cars[2]], [S.cars[4], S.cars[5]]]; S.fire = actor('fire', m - 130, LZ, HP, 15); S.acts.push(S.fire); S.ioniq = actor('ioniq', -400, LZ, HP, 0); S.ioniq.on = false; S.acts.push(S.ioniq);
      S.amb = actor('amb', 0, -200, 0, 0); S.amb.on = false; S.acts.push(S.amb); s.me.hue = 0.66;
      var c = X[0]; S.ln = c.lanes.filter(function (l) { return l.dir > 0 && l.x > c.x - LW; })[0]; S.ln.cars.slice().forEach(function (q) { s.cars.splice(s.cars.indexOf(q), 1); }); S.ln.cars.length = 0; S.ln.next = 1e9;
      // 맞은편 길은 비우고, 횡단보도 앞에 아이와 어른이 서 있다
    }
  }

  function step(s, dt, hold) {
    var S = s.st, L = s.L, me = s.me, id = L.id, X = s.X, nose = me.x + me.len / 2, t = s.t, i, q, d; S.T += dt; S.hint = '';
    if (!S.said0) { S.said0 = 1; if (id === 'police') say(s, '무전', '불이 난 집에 한 사람이 못 나왔어요. 소방차가 갈 길이 막혀요.', 3.4); else if (id === 'fire') say(s, '소방관', '제발, 조금만 기다려 주세요.', 2.8); else say(s, '나', '오늘도 막히네. 저녁은 뭘 먹을까.', 2.8); }
    if (id !== 'people') {
      var st = S.stub, go = me.x > X[0].x - 2, end = X[1].sl; d = st.x - st.len / 2 - nose;
      S.cars.forEach(function (q) { if (S.p < 3) q.want = go ? 4.8 : 0; });
      if (S.p === 0 && d < 30 && me.x > X[0].x) { S.p = 1; S.T = 0; say(s, L.who, id === 'fire' ? '앞차가 안 비켜 줘요. 사이렌이 들릴 텐데.' : '앞차가 끝까지 안 비켜요. 옆 차로도 꽉 찼어요.', 3); }
      if (S.p === 1 || S.p === 2) {
        S.lost += dt; if (st.pan > 0) { st.pan -= dt; st.want = 0.6; st.hard = 1; } else { st.want = 4.8; st.hard = 0; }
        if (d < 3.4 && !(st.pan > 0) && me.v > st.v - 0.6 && !(S.pk && t - S.pk < 3.6)) { S.pk = t; st.pan = 1.0; S.ok = 0; s.hard++; s.ev.push('close'); say(s, '앞차 운전자', '깜짝이야! 어디로 비켜야 하지?', 2.4); }
        if (d > 4.2 && d < 17) S.ok += dt; else if (d >= 17) S.ok += dt * 0.25; S.hint = d < 4.2 ? 'r바짝 붙으면 놀라서 서요. 손을 떼세요' : S.p === 1 ? 'g거리를 지켜요. 길이 열릴 거예요' : S.hint;
      }
      if (S.p === 1 && (S.ok > (id === 'fire' ? 2.2 : 1.8) || S.T > 12)) { S.p = 2; S.T = 0; if (id === 'police') { S.pal.on = true; S.pal.x = me.x - 34; S.pal.v = me.v + 13; say(s, '동료', '내가 왼쪽으로 돌아갈게. 뒤에서 거리만 지켜 줘!', 2.8); } else { say(s, '옆 차 운전자', '제가 앞으로 뺄게요. 이리로 지나가세요!', 2.8); } }
      if (id === 'police') police(s, S, dt, t, d, end); else fire(s, S, dt, t, d, end);
      S.cars.forEach(function (q) { roll(s, q, S.cars, dt, end); clampMe(s, q); });
    } else hold = people(s, S, dt, t, hold);
    var hc = X[L.held[0]]; S.slow = id !== 'people' && S.thx && !hc.done && nose > hc.x - hc.hw;
    S.acts.forEach(function (o) { o.spin += o.v * dt; }); return hold;
  }
  function police(s, S, dt, t, d, end) {
    var me = s.me, st = S.stub, P = S.pal, c = s.X[1]; if (!P.on) return;
    if (S.p === 2) { var w = P.x < st.x + 2 ? Math.max(st.v, me.v) + 12 : st.v; P.v += cl(w - P.v, -9 * dt, 6 * dt); if (P.x > st.x - 1.5) { S.p = 3; S.T = 0; say(s, '동료 확성기', '흰 차 운전자님, 오른쪽으로 비켜 주세요!', 2.8); S.cars.forEach(function (q) { if (q.z > 7) { q.want = q.x > st.x - 3 ? 10 : 2.6; } else if (q !== st) q.want = 5; }); } }
    else if (S.p === 3) { P.v += cl(st.v + 0.4 - P.v, -8 * dt, 6 * dt); st.want = 4.8; var clear = S.cars.every(function (q) { return q === st || q.z < 7 || Math.abs(q.x - st.x) > (q.len + st.len) / 2 + 1.3; }); if (S.T > 0.9) st.ind = 1; if (clear && S.T > 1.1) st.zt = 8.25; if (Math.abs(st.z - 8.25) < 0.5) { S.p = 4; S.T = 0; S.gave++; s.ev.push('open'); say(s, '앞차 운전자', '음악 때문에 못 들었어요. 미안합니다!', 2.6); S.cars.forEach(function (q) { q.want = 4; }); } }
    if (S.p === 3) S.hint = 'g동료가 왔어요. 거리를 지켜요'; if (S.p === 4 && S.T < 3.4) S.hint = 'g길이 열렸어요. 달려요!';
    // 동료는 앞질러 다음 교차로 왼쪽을 막는다
    if (S.p >= 4) {
      var x1 = c.x - 2.9; if (!P.turn) { var left = x1 - 17 - P.x; P.v += cl((left < 14 ? 11 : 24) - P.v, -9 * dt, 8 * dt); if (left < 0) { P.turn = 1e-6; } }
      if (P.turn && P.turn < 1) { P.turn = Math.min(1, P.turn + dt * (1.25 - P.turn) / 1.5); var u = P.turn, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), e = u * u, ox = P.x, oz = P.z; P.x = a * (x1 - 17) + b * (x1 - 1) + e * x1; P.z = a * -1.65 + b * -1.9 + e * -9.2; var hh = Math.atan2(P.x - ox, P.z - oz); P.h = hh + (HP + 0.55 - hh) * sm((u - 0.55) / 0.45); P.v = Math.hypot(P.x - ox, P.z - oz) / dt; P.brake = u > 0.5; if (P.turn >= 1) { P.v = 0; P.brake = true; S.men[0].show = true; P.done = 1; say(s, '동료', '여긴 우리가 막았어. 그대로 가!', 2.8); } }
    }
    if (P.on && !P.turn) P.x += P.v * dt;
    if (S.p === 4 && me.x > c.sl - 30 && !S.held) { S.held = 1; } if (S.held && me.x > c.x - c.hw && !S.thx) { S.thx = 1; s.ev.push('held'); say(s, '경찰관', '고마워. 너희가 있어서 간다.', 2.4); }
  }
  function fire(s, S, dt, t, d, end) {
    var me = s.me, st = S.stub, c0 = s.X[0]; if (!S.h0 && me.x > c0.sl - 34) { S.h0 = 1; say(s, '경찰관', '소방차 먼저! 가로 차는 우리가 막을게요.', 2.8); S.hint = ''; } if (me.x > c0.sl - 40 && me.x < c0.x + c0.hw) S.hint = 'g순찰차가 막아 줬어요. 그대로 가요'; if (!S.thx && me.x > c0.x - c0.hw) { S.thx = 1; s.ev.push('held'); }
    if (S.p === 2) {   // 앞차는 끝까지 안 비킨다. 대신 옆 차들이 앞뒤로 비켜 소방차가 지나갈 자리를 만든다
      if (S.T > 0.5) S.cars.forEach(function (q) { if (q.z > 7 && !q.out) { q.out = 1; S.gave++; s.ev.push('open'); } if (q.out) q.want = q.x > st.x - 4 ? 11 : 1.6; }); st.want = 4.4; var free = S.cars.every(function (q) { return q.z < 7 || q.x < me.x - me.len / 2 - 2 || q.x > me.x + 24; }); S.hint = d < 4.2 ? 'r바짝 붙으면 놀라서 서요. 손을 떼세요' : 'g옆 차들이 자리를 만들고 있어요';
      if (free && S.T > 1.4) { S.p = 3; S.T = 0; say(s, '소방관', '고맙습니다! 옆으로 지나갈게요.', 2.4); S.cars.forEach(function (q) { if (q.out && q.x > me.x) q.want = 12; }); }
    } else if (S.p === 3) { var zt = me.x - me.len / 2 > st.x + st.len / 2 + 3 ? LZ : 8.25; if (zt === LZ) S.pass = 1; var k = cl((zt - me.z) * 1.5, -2.3, 2.3) * Math.min(1, me.v / 6); me.z += k * dt; me.yaw = -k / Math.max(5, me.v); S.hint = S.pass ? '' : 'g지금이에요. 달려요!'; st.want = 3.6; if (me.z < 8.0 && !S.pass && d < 2.2 && Math.abs(me.z - st.z) < 2.2) { me.v = Math.min(me.v, st.v); } if (S.pass && Math.abs(me.z - LZ) < 0.06) { me.z = LZ; me.yaw = 0; S.p = 4; S.T = 0; say(s, '소방관', '저 차 한 대에 ' + Math.round(S.lost) + '초가 걸렸어요.', 3); } }
    if (S.p >= 3) S.cars.forEach(function (q) { if (q.out && q.x > me.x && q.x < me.x + 30 && q.z > 7 && S.pass) q.want = 12; });
  }
  function people(s, S, dt, t, hold) {
    var me = s.me, F = S.fire, c = s.X[0], A = S.amb, nose = me.x + me.len / 2, mid = function (g) { return (g[0].x + g[0].len / 2 + g[1].x - g[1].len / 2) / 2; }, gp = S.p >= 2 ? S.gp : Math.abs(mid(S.gaps[0]) - me.x) < Math.abs(mid(S.gaps[1]) - me.x) - 3 ? S.gaps[0] : S.gaps[1], ga = gp[0], gb = gp[1], gx = mid(gp), hg = (gb.x - gb.len / 2 - ga.x - ga.len / 2) / 2, back = me.x - me.len / 2 - F.x - F.len / 2, far = S.p < 3;
    S.dist = Math.max(0, back); S.gp = gp; S.g0 = gx; S.gh = hg;
    if (!S.h1 && back < 96) { S.h1 = 1; say(s, '나', '사이렌이네. 어느 쪽이지?', 2.4); } if (!S.h2 && back < 62) { S.h2 = 1; say(s, '나', '뒤에 소방차다! 오른쪽으로 비켜야지.', 2.8); }
    if (S.cars.length) S.cars.forEach(function (q) { if (q !== S.lead && q.z > 7) q.want = S.p >= 3 && q.x > me.x ? 15 : 6; else if (q !== S.lead) q.want = S.p >= 4 && q.x > me.x - 4 ? 12 : 6.3; });
    if (F.x + F.len / 2 > S.lead.x - 46 && S.p >= 2) { S.lead.zt = 1.65; S.lead.ind = -1; S.lead.want = 9; } 
    if (S.p === 0) S.hint = s.t < 1.5 ? '' : s.t < 5 ? '앞차를 따라 천천히 가요' : S.h1 ? '뒤에서 사이렌이 들려요' : '';
    if (S.p === 0 && S.h2) { S.p = 1; S.T = 0; }
    if (S.p === 1) {
      var off = gx - me.x, ok = Math.abs(off) < hg - me.len / 2 - 0.45; if (back < 9) S.lost += dt; S.al = ok ? (S.al || 0) + dt : 0; S.hint = ok ? 'g빈자리예요. 그대로!' : off > 0 ? '앞쪽 빈자리까지 눌러서 달려요' : 'r지나쳤어요. 손을 떼고 기다려요';
      if (S.al > 0.28) { S.p = 2; S.T = 0; s.ev.push('open'); S.gave = S.lost; }
      if (S.lost > 9 && !S.help) { S.help = 1; say(s, '옆 차 운전자', '제 앞으로 들어오세요!', 2.6); var bh = null, fr = null; S.cars.forEach(function (q) { if (q.z < 7) return; if (q.x <= me.x + 1 && (!bh || q.x > bh.x)) bh = q; if (q.x > me.x + 1 && (!fr || q.x < fr.x)) fr = q; }); if (bh && fr) S.gaps = [[bh, fr], [bh, fr]]; }
      if (S.help) S.cars.forEach(function (q) { if (q.z > 7) q.want = q.x > me.x + 1 ? 10 : 3.5; });
      if (S.lost > 5 && !S.slow) { S.slow = 1; say(s, '소방관', '한 사람이 기다리고 있어요. 조금만 비켜 주세요.', 3); }
    }
    if (S.p === 2) { var k = cl((8.25 - me.z) * 1.8, -2.6, 2.6) * Math.min(1, me.v / 4.5); me.z += k * dt; me.yaw = -cl(k / Math.max(4, me.v), -0.24, 0.24); me.ind = 1; hold = me.v < ga.v + cl((gx - me.x) * 0.5, -1, 1); S.hint = 'g비켜 주고 있어요'; if (Math.abs(me.z - 8.25) < 0.12) { me.z = 8.25; me.yaw = 0; me.ind = 0; S.p = 3; S.T = 0; } }
    if (S.p === 3) { hold = me.v < 6.1 + cl((gx - me.x) * 0.4, -1, 1); if (!S.h3 && F.x > me.x - 3) { S.h3 = 1; s.ev.push('thanks'); say(s, '소방관', '고맙습니다! 덕분에 가요.', 2.6); } if (F.x > me.x + 34) { S.p = 4; S.T = 0; say(s, '나', '꼭 살려 주세요.', 2.2); } }
    // 소방차: 내가 비키기 전에는 뒤에서 기다린다
    var w = S.p >= 3 ? 18 : back < 46 ? Math.max(me.v, Math.min(15, me.v + (back - 6) * 0.5)) : 15; if (S.p < 3 && back < 6) w = Math.min(w, me.v - 1); if (F.on) { F.brake = w < F.v - 0.3; F.v = Math.max(0, F.v + cl(w - F.v, -6 * dt, 3.6 * dt)); F.x += F.v * dt; if (F.x > c.x + 130) F.on = false; }
    if (S.p >= 3 && F.on) { if (!S.ioniq.on && !S.ioDone) { S.ioniq.on = true; S.ioniq.x = F.x - 30; S.ioDone = 1; } S.ioniq.v = F.v; S.ioniq.x = Math.max(S.ioniq.x, F.x - 17); } if (S.ioniq.on) { S.ioniq.x += 0; if (!F.on) S.ioniq.on = false; }
    // 둘째: 초록불인데 옆에서 구급차가 온다
    var left = c.sl - nose;
    if (S.p === 4) { S.hint = left > 46 ? '초록불이에요. 집으로 가요' : ''; if (left < 42 && S.cars.every(function (q) { return q.z < 7 || q.x < me.x || q.x > c.x + 8; })) { S.p = 5; S.T = 0; var q = s.add(S.ln, -cl((left + 8) / Math.max(4, me.v) * 11.5, 27, 54)); s.cars.splice(s.cars.indexOf(q), 1); q.type = 'amb'; q.len = 5.9; q.wid = 2.02; q.free = 1; q.v0 = 12; q.v = 12; q.tr = 0.5; q.ear = false; q.seen = null; S.q = q; A.on = true; say(s, '나', '초록불인데 사이렌이 또 들려.', 2.4); } }
    if (S.p === 5) {
      q = S.q; A.x = q.x; A.z = q.z; A.h = 0; A.v = q.v; A.brake = q.brake; A.hid = q.hid; var mu = me.z - LZ, eta = Math.max(0, q.x - nose - 1) / Math.max(2.5, me.v), safe = nose < c.sl + 0.9; if (q.u < mu - 15) q.cap = cl((mu - 2 - q.u) / Math.max(0.6, eta), 8, 15); else q.cap = 9;
      if (safe && me.v < 0.3 && !S.stopd) { S.stopd = 1; s.checks++; s.ev.push('check'); } S.hint = safe ? (me.v > 0.4 ? 'r손을 떼요. 초록불이어도 먼저 서요' : 'g잘했어요. 구급차 먼저!') : 'r구급차가 와요!';
      if (q.yield && q.v < 3 && !S.blk && q.u > mu - 16) { S.blk = 1; s.hard++; s.ev.push('near'); say(s, '구급대원', '앞차가 들어와서 급히 섰어요.', 2.6); } if (S.blk && me.v < 0.2 && nose > c.sl + 2 && !S.adv) { S.advT = (S.advT || 0) + dt; if (S.advT > 1.2) { S.adv = 1; } }
      if (S.adv) { hold = true; }   // 이미 들어와 선 차는 그대로 지나가 자리를 비운다
      if (q.u > mu + 9) { S.p = 6; S.T = 0; say(s, '구급대원', '고맙습니다. 무사히 구했어요. 병원으로 갈게요!', 3.4); s.ev.push('thanks'); }
      if (S.adv && me.x - me.len / 2 > q.x + 2) { S.p = 6; S.T = 0; }
    }
    if (S.p === 6) { if (S.q && S.q.u < 60) { A.x = S.q.x; A.z = S.q.z; A.v = S.q.v; A.brake = S.q.brake; A.hid = false; S.q.cap = 12; } else A.on = false; S.hint = S.T < 2.5 ? '' : '이제 집으로 가요'; if (S.T < 1.2) hold = false; }
    S.cars.forEach(function (q) { roll(s, q, S.cars, dt, S.p < 3 ? c.sl + 400 : 0); if (q !== S.lead || S.p < 2) clampMe(s, q); });
    if (S.p < 2 && me.x + me.len / 2 > c.sl - 60) { me.v = Math.min(me.v, 5); } return hold;
  }
  // 부딪힌 뒤 그 교차로 앞에서 이어 가기(앞의 일은 끝난 것으로)
  function skip(s) {
    var S = s.st, c = s.X[s.X.length - 1], me = s.me; S.cars.forEach(function (q) { var i = s.cars.indexOf(q); if (i >= 0) s.cars.splice(i, 1); }); S.cars = []; S.said0 = S.h0 = S.h1 = S.h2 = S.h3 = S.thx = 1; S.p = 4; S.T = 9; me.x = c.sl - (s.L.id === 'people' ? 62 : 52); me.v = s.L.id === 'people' ? 8 : 12;
    if (s.L.id === 'people') { me.z = 8.25; S.fire.on = false; S.ioniq.on = false; S.ioDone = 1; } for (var i = 0; i < s.X.length - 1; i++) { s.X[i].done = true; s.X[i].lanes.forEach(function (n) { n.ok = true; }); }
  }
  return { ST: ST, attach: attach, step: step, skip: skip };
})();
