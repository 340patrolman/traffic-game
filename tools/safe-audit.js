// 교통안전 이야기 움직임 점검 ─ promo.html 을 ?auto=1 로 열고 콘솔에 붙이거나(빈 배열이면 이상 없음), 화면 없는 틀에서 불러 쓴다.
//   TG.safeAudit('ball') → [{t, at, what}]
// 보는 것: 찻길 위 사람(횡단보도 밖) · 사람과 차 겹침 · 차끼리 겹침 · 역주행 · 빨간불에 정지선 넘기 · 빨간불에 건너는 사람 · 찻길 위 기둥 · 순간이동 · 지나친 감속
TG.safeAudit = function (id, D) {
  'use strict';
  var S = TG.safe, F = S.film, st = F.stage, i = S.cards.findIndex(function (c) { return c.id === id; }), out = {}, t = 0, prev = {}, min = 99, minAt = ''; D = D || 1 / 20;
  var DIM = { bus: [5.6, 1.28], gbus: [5.6, 1.28], van: [2.55, 0.98], suv: [2.4, 0.97], sedan: [2.4, 0.93], hatch: [2.1, 0.9], taxi: [2.4, 0.93] };
  function add(k, what, T) { if (!out[k]) out[k] = { t: +t.toFixed(1), at: st0(), T: +T.toFixed(2), what: what, n: 0 }; out[k].n++; }
  function st0() { var s = F.state(); return s.br + s.clip; }
  function inCW(x, z) { var a = Math.max(Math.abs(x), Math.abs(z)), b = Math.min(Math.abs(x), Math.abs(z)); return a >= 8.6 && a <= 13.4 && b <= 6.2; }
  function local(c, x, z) { var s = Math.sin(c.h), k = Math.cos(c.h), dx = x - c.x, dz = z - c.z; return [dx * s + dz * k, dx * k - dz * s]; }
  function gap(c, x, z) { var q = local(c, x, z), d = DIM[c.def.type] || DIM.sedan, u = Math.max(0, Math.abs(q[0]) - d[0]), v = Math.max(0, Math.abs(q[1]) - d[1]); return Math.hypot(u, v); }
  (st.poles || []).forEach(function (p) { if (st.groundY(p[0] !== undefined ? p[0] : p.x, p[1] !== undefined ? p[1] : p.z) < 0.05) add('pole' + JSON.stringify(p), '기둥이 찻길에 있음 ' + JSON.stringify(p), 0); });
  if (F.state().id !== id) { S.start(i); return '이야기를 열었어요. 화면이 바뀐 뒤 한 번 더 부르세요.'; }
  for (; t < 90 && document.body.dataset.scr !== 'end'; t += D) {
    S.tick(D); var s = F.state(), T = s.T, sig = s.sig || ['', '', 0], A = F.all.acts, C = F.all.cars, k, j, m, c, q; if (s.fx === 'rew') { prev = {}; continue; }
    var jump = prev.clip !== s.br + s.clip, dT = jump ? 0 : T - prev.T; if (dT > D * 2.5) dT = 0;
    for (k in A) { m = A[k]; if (m.hidd) continue; var road = st.groundY(m.x, m.z) < 0.05;
      if (road && !inCW(m.x, m.z)) add('road' + k + s.br, k + ' 횡단보도 밖 찻길 (' + m.x.toFixed(1) + ',' + m.z.toFixed(1) + ')', T);
      if (road && inCW(m.x, m.z) && sig[0] !== 'b') { var onM = Math.abs(m.x) > Math.abs(m.z); if (onM ? sig[0] !== 'r' : sig[1] === 'r') add('ped' + k + s.br, k + ' 차가 가는 신호에 건넘', T); }
      for (j in C) { c = C[j]; if (m.lift === undefined || true) { q = gap(c, m.x, m.z); if (q < min) { min = q; minAt = k + '-' + j + ' ' + st0() + ' T' + T.toFixed(2); } if (q < 0.28) add('hit' + k + j, k + ' 와 차 ' + j + ' 가 닿음(' + q.toFixed(2) + 'm)', T); } }
      if (dT > 0 && prev[k]) { var v = Math.hypot(m.x - prev[k][0], m.z - prev[k][1]) / dT; if (v > (m.lift !== undefined ? 7.5 : m.kind === 'kid' ? 3.2 : 2.4)) add('fast' + k + s.br, k + ' 너무 빠름 ' + v.toFixed(1) + 'm/s', T); }
      for (j in A) if (j < k && !A[j].hidd && m.lift === undefined && Math.hypot(A[j].x - m.x, A[j].z - m.z) < 0.42) add('pp' + j + k, j + ' 와 ' + k + ' 겹침', T);
      (st.poles || []).forEach(function (p) { var x = p[0] !== undefined ? p[0] : p.x, z = p[1] !== undefined ? p[1] : p.z; if (Math.hypot(x - m.x, z - m.z) < 0.26) add('pp' + k + x, k + ' 가 기둥에 닿음', T); });
      prev[k] = [m.x, m.z]; }
    if (!F.povCar && dT > 0) {   // 카메라 바로 앞을 기둥이나 사람이 가리는가(화면의 큰 덩어리)
      var cam = F.L.camera, e = cam.matrixWorld.elements, hw = Math.tan(cam.fov * Math.PI / 360) * cam.aspect, blk = function (x, z, r, lim, name) { var dx = x - cam.position.x, dz = z - cam.position.z, f = -(dx * e[8] + dz * e[10]), sd = dx * e[0] + dz * e[2]; if (f > -0.1 && f < lim && Math.abs(sd) - r < Math.max(f, 0.05) * hw) add('cam' + name + s.br + s.clip, '카메라 앞을 ' + name + ' 이(가) 가림 ' + f.toFixed(2) + 'm', T); };
      (st.poles || []).forEach(function (p) { blk(p[0] !== undefined ? p[0] : p.x, p[1] !== undefined ? p[1] : p.z, 0.12, 1.5, '기둥'); }); for (k in A) if (!A[k].hidd && A[k].y + 1.6 > cam.position.y - 0.3) blk(A[k].x, A[k].z, 0.2, 0.7, k); }
    for (j in C) { c = C[j]; var ax = Math.abs(c.x), az = Math.abs(c.z), fx = Math.sin(c.h), fz = Math.cos(c.h);
      if (ax > 9 && az < 3.6 && Math.abs(fx) > 0.9 && fx * c.z < 0) add('wrong' + j, j + ' 역주행', T); if (az > 9 && ax < 3.6 && Math.abs(fz) > 0.9 && fz * c.x > 0) add('wrong' + j, j + ' 역주행', T);
      if (dT > 0 && prev['c' + j]) { var o = prev['c' + j], d = (DIM[c.def.type] || DIM.sedan)[0], L = 14.9, main = Math.abs(fx) > 0.9 && az < 3.6, a0 = main ? -(o[0] * Math.sign(fx)) : -(o[1] * Math.sign(fz)), a1 = main ? -(c.x * Math.sign(fx)) : -(c.z * Math.sign(fz)), red = main ? sig[0] === 'r' : sig[0] === 'g' || sig[0] === 'y'; if (red && a0 - d >= L && a1 - d < L) add('red' + j + s.br, j + ' 빨간불에 정지선 넘음', T); }
      if (Math.abs(c.acc || 0) > 7.9) add('brk' + j + s.br, j + ' 감속 ' + c.acc.toFixed(1), T);
      for (k in C) if (k < j) { var e = C[k], u = DIM[c.def.type] || DIM.sedan, w = 0; [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]].forEach(function (p) { var X = c.x + fx * u[0] * p[0] + fz * u[1] * p[1], Z = c.z + fz * u[0] * p[0] - fx * u[1] * p[1]; if (gap(e, X, Z) === 0) w = 1; }); if (w) add('cc' + k + j, k + ' 와 ' + j + ' 차끼리 겹침 (' + c.x.toFixed(1) + ',' + c.z.toFixed(1) + ')', T); }
      prev['c' + j] = [c.x, c.z]; }
    prev.T = T; prev.clip = s.br + s.clip;
  }
  var r = Object.keys(out).map(function (k) { return out[k]; }).filter(function (o) { return o.n > 3 || !/빠름/.test(o.what); }); r.near = minAt + ' ' + min.toFixed(2) + 'm'; r.sec = +t.toFixed(1); return r;
};
