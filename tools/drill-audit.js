// 긴급출동 운전 연습 점검(v0.10.222) — 그리지 않고 셈만 돌린다. node tools/drill-audit.js [cross|cross3|run|pit|all] [씨앗] [차 대수]  (한 번에 1분 안쪽)
//  ① 시범(바른 운전)은 모두 합격해야 하고 ② 잘못된 운전(안 보고 달림 · 너무 빠름 · 많이 꺾음)은 떨어져야 한다.
//  ③ 움직임: 차끼리 겹침 · 뒤로 감 · 순간이동 · 차도 밖. 하나라도 나오면 끝에 「고칠 것」으로 적는다.
var fs = require('fs'), path = require('path'), vm = require('vm'), WHAT = process.argv[2] || 'all', SEED = +process.argv[3] || 7, MAX = +process.argv[4] || 84;
var ctx = { TG: {}, Math: Math, console: console, Float32Array: Float32Array }; vm.createContext(ctx); ['real-data', 'real-start', 'real-flow', 'drill-phys', 'drill-pit', 'drill-road'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/' + f + '.js'), 'utf8'), ctx); });
var TG = ctx.TG, P = TG.DrillPhys, dt = 1 / 60, bad = [];
function say(name, want, rec, extra) { var ok = rec.pass === want; if (!ok) bad.push(name + ': ' + (want ? '합격해야 하는데 떨어짐' : '떨어져야 하는데 합격')); console.log((ok ? '맞음' : '틀림') + '  ' + name + '  ' + (rec.pass ? '합격' : '불합격') + extra + (rec.pass ? '' : '  [' + rec.list.filter(function (q) { return !q[1]; }).map(function (q) { return q[2]; }).join(' / ') + ']')); }
function corners(c, e) { return P.corners({ x: c.x, z: c.z, h: c.h, len: c.len, wid: c.wid }, e); }
function road(kind, round, mode, want) {
  var R = new TG.DrillRoad({ seed: SEED, max: MAX }), I = {}, last = new Map(), over = {}, mv = {}, n = 0; R.warm(); R.begin(kind, round);
  while (R.s.ph !== 'halt' && n++ < 170 / dt) {
    if (R.s.ph === 'call' && R.time() > 1) R.siren(); if (R.s.ph === 'arrive') R.arrive(); R.auto(I, mode ? { [mode]: 1 } : {}); R.step(dt, I);
    var L = R.flow.cars.filter(function (c) { return !c.w.ramp && Math.hypot(c.x - R.me.x, c.z - R.me.z) < 60; }).concat(R.solo), i, j;
    L.forEach(function (c) { var p = last.get(c); if (p) { var dx = c.x - p[0], dz = c.z - p[1], f = (dx * c.fx + dz * c.fz) / dt, s = Math.hypot(dx, dz) / dt; if (!c.run || s < 400) { if (f < -0.05) mv[c.type + ' 뒤로'] = 1; if (s > c.v + 1.4) mv[c.type + ' 순간이동 ' + s.toFixed(0)] = 1; } } last.set(c, [c.x, c.z]); });
    if (n % 6 === 0) for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) { if (L[i].act === 'wreck' && L[j].act === 'wreck' || Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z) > 12) continue; if (P.sat(corners(L[i], -0.1), corners(L[j], -0.1)).d > 0) over[(L[i].k || L[i].act || 'solo') + '×' + (L[j].k || L[j].act || 'solo') + ' ' + R.time().toFixed(0) + '초'] = 1; }
  }
  var nm = { cross: '교차로 통과 ', run: '신속출동' }[kind] + (kind === 'cross' ? round + 1 : '') + (mode ? ' (' + { nolook: '보지 않고', fast: '빠르게' }[mode] + ')' : ''), ok = Object.keys(over), m = Object.keys(mv); say(nm, want, R.rec, '  ' + R.rec.time.toFixed(0) + '초'); if (ok.length) { console.log('   겹침 ' + ok.slice(0, 6).join(', ')); bad.push(nm + ' 겹침'); } if (m.length) { console.log('   움직임 ' + m.slice(0, 6).join(', ')); bad.push(nm + ' 움직임'); }
}
function pit(n, o, want, label) {
  var S = new TG.DrillPit(), I = {}, k = 0, deep = 0, off = 0; S.begin(n); while (S.s.ph !== 'halt' && k++ < 90 / dt) { if (S.time() > 1 && S.s.ph === 'call') S.approve(); S.auto(I, o || {}); S.step(dt, I); deep = Math.max(deep, P.sat(P.corners(S.me), P.corners(S.sus)).d); off = Math.max(off, Math.abs(S.me.z), Math.abs(S.sus.z)); }
  say('피트 ' + (n + 1) + (label || ''), want, S.rec, '  돈 각 ' + Math.round(S.rec.yaw) + '° · 파고든 깊이 ' + (Math.max(0, deep) * 100).toFixed(0) + 'cm'); if (deep > 0.12) bad.push('피트 ' + (n + 1) + ' 파고듦'); if (off > 26) bad.push('피트 ' + (n + 1) + ' 포장 밖');
}
if (WHAT === 'cross' || WHAT === 'all') { [0, 1, 2].forEach(function (r) { road('cross', r, '', true); }); [0, 1, 2].forEach(function (r) { road('cross', r, 'fast', false); }); road('cross', 0, 'nolook', false); }
if (WHAT === 'cross3') { road('cross', 2, '', true); road('cross', 2, 'fast', false); }
if (WHAT === 'run' || WHAT === 'all') { road('run', 0, '', true); road('run', 0, 'fast', false); }
if (WHAT === 'pit' || WHAT === 'all') { for (var n = 0; n < 5; n++) pit(n, {}, true); pit(0, { st: 1 }, false, ' (너무 많이 꺾음)'); pit(2, { st: 1 }, false, ' (너무 많이 꺾음)'); }
console.log(bad.length ? '고칠 것 ' + bad.length + '가지: ' + bad.join(' · ') : '고칠 것 없음'); process.exit(bad.length ? 1 : 0);
