// 실제처럼 근무 — 움직임 점검(그리지 않고 자리만 센다). node tools/real-audit.js [초] [씨앗]
//  뒤로 감 · 옆으로 미끄러짐 · 순간이동 · 급회전 · 겹침 · 라바콘 밟음 · 반대차로 · 급가감속을 한 대씩 처음부터 끝까지 본다.
var fs = require('fs'), path = require('path'), vm = require('vm'), SEC = +process.argv[2] || 300, SEED = +process.argv[3] || 7, VERB = process.argv[4];
var ctx = { TG: {}, Math: Math, console: console, Float32Array: Float32Array }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/real-flow.js'), 'utf8'), ctx); var SITE = process.env.SITE; if (SITE) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/real-sites.js'), 'utf8'), ctx);
var F = new ctx.TG.RealFlow({ seed: SEED, site: SITE }), dt = 1 / 30, R = {}, P = {}, T0 = Date.now(), nmax = 0, boxS = 0, tailS = 0, n = 0, stuck = {};
function rec(k, c, v) { var q = R[k] || (R[k] = {}), id = c.id + ':' + c.k; if (!q[id]) q[id] = { t: +F.time().toFixed(1), n: 0, x: Math.round(c.x), z: Math.round(c.z), v: v }; q[id].n++; }
function wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function cor(c) { var l = c.len / 2 - 0.12, w = c.wid / 2 - 0.05, o = []; [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(function (q) { o.push([c.x + c.fx * l * q[0] - c.fz * w * q[1], c.z + c.fz * l * q[0] + c.fx * w * q[1]]); }); return o; }
function sat(A, B) { var S = [A, B]; for (var s = 0; s < 2; s++) for (var e = 0; e < 4; e++) { var Q = S[s], a = Q[e], b = Q[(e + 1) % 4], nx = -(b[1] - a[1]), nz = b[0] - a[0], a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; A.forEach(function (p) { var d = p[0] * nx + p[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }); B.forEach(function (p) { var d = p[0] * nx + p[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }); if (a1 <= b0 || b1 <= a0) return false; } return true; }
var cones = [], CN = F.CONES, close = +(process.env.CLOSE || 60), hold = process.env.HOLD !== '0', out0 = null, res = [], laid = false, OPEN = 0, SHUT = 0;
function tick() {
  var tt = F.time(); if (tt > close && !laid) { if (SITE && ctx.TG.RealSites[SITE].gate) { F.hold = 'hand'; F.closed = Math.max(F.closed, 1); } var k = Math.min(CN.length, Math.floor((tt - close) / 4) + 1); while (cones.length < k) { var q = CN[cones.length]; var busy = F.canPlace(cones.length); if (busy) break; cones.push({ x: q.x, z: q.z, r: 0.2 }); F.closed = cones.length; } F.obstacles = cones; if (cones.length === CN.length) laid = true; }
  var GT = SITE && ctx.TG.RealSites[SITE].gate;
  if (hold && SITE && laid) { F.hold = ctx.TG.RealSites[SITE].room(F) < 1; if (GT) { if (!F.hold) { if (F.gateT === undefined) F.gateT = tt; if (tt - F.gateT > 5 && cones.length === CN.length) { cones = cones.filter(function (q, i) { return GT.indexOf(i) < 0; }); F.obstacles = cones; OPEN++; } } else { F.gateT = undefined; if (cones.length < CN.length && !GT.some(function (i) { return F.canPlace(i); })) { cones = CN.map(function (q) { return { x: q.x, z: q.z, r: 0.2 }; }); F.obstacles = cones; SHUT++; } } } } else if (hold && laid) { var ex = F.cars.filter(function (c) { return !c.w.ramp && c.x > 18 && c.x < 44 && c.fx > 0.7 && Math.abs(c.z - 11.55) < 2; }).length; F.hold = ex >= 3 ? 'W' : null; }
  F.step(dt); n++; nmax = Math.max(nmax, F.cars.length); boxS += F.stat.box; tailS += F.stat.tail;
  var L = F.cars, i, j, c;
  for (i = 0; i < L.length; i++) {
    c = L[i]; var p = P[c.id], y = { x: c.x, z: c.z, h: c.h, v: c.v, k: c.k };
    if (p) { var dx = c.x - p.x, dz = c.z - p.z, s = Math.hypot(dx, dz) / dt, f = (dx * c.fx + dz * c.fz) / dt, la = Math.abs(-dx * c.fz + dz * c.fx) / dt, yr = Math.abs(wrap(c.h - p.h)) / dt; if (f < -0.03) rec('뒤로', c, +f.toFixed(2)); if (s > c.v + 1.2 + 0.05) rec('순간이동', c, +s.toFixed(1)); if (s > 1 && la / s > 0.16) rec('옆으로', c, +(la / s).toFixed(2)); if (yr > 0.9 || (s < 0.3 && yr > 0.08)) rec('급회전', c, +yr.toFixed(2)); if (Math.abs(c.v - p.v) / dt > 8.2) rec('급가감속', c, +((c.v - p.v) / dt).toFixed(1)); }
    P[c.id] = y; if (c.v < 0.1) { stuck[c.id] = (stuck[c.id] || 0) + dt; if (stuck[c.id] > 150) rec('150초 넘게 섬', c, c.whoNow && (c.whoNow.id || c.whoNow)); } else stuck[c.id] = 0;
    if (!c.w.ramp && Math.abs(c.x) > 30 && Math.abs(c.z) < 22 && Math.abs(c.fx) > 0.9 && (c.fx > 0 ? c.z < 0.5 : c.z > -0.5)) rec('반대차로', c, Math.round(c.z)); if (!c.w.ramp && Math.abs(c.z) > 30 && Math.abs(c.x) < 22 && Math.abs(c.fz) > 0.9 && (c.fz > 0 ? c.x > -0.5 : c.x < 0.5)) rec('반대차로', c, Math.round(c.x));
    if (laid && ctx.TG.RealSites && SITE && ctx.TG.RealSites[SITE].split) { var sp = ctx.TG.RealSites[SITE].split(c); if (sp) rec('엇갈림', c, sp); }   // 막은 뒤 직진 차와 우회전 차가 라바콘 줄을 건너 섞이나
    for (j = 0; j < cones.length; j++) { var q = cones[j], ex2 = q.x - c.x, ez = q.z - c.z; if (Math.abs(ex2 * c.fx + ez * c.fz) < c.len / 2 + 0.05 && Math.abs(-ex2 * c.fz + ez * c.fx) < c.wid / 2 + 0.05) rec('라바콘 밟음', c, j); }
  }
  if (n % 3 === 0) for (i = 0; i < L.length; i++) for (j = 0; j < i; j++) { var a = L[i], b = L[j]; if (a.w.ramp !== b.w.ramp || Math.abs(a.x - b.x) > 12 || Math.abs(a.z - b.z) > 12) continue; if (sat(cor(a), cor(b))) rec('겹침', a, b.id + ':' + b.k); }
}
var seg = SEC / 5, lb = 0, lt = 0, ln = 0, lo = { N: 0, E: 0, S: 0, W: 0 };
for (var q = 1; q <= 5; q++) { while (F.time() < seg * q) tick(); var O = F.stat.out; res.push(Math.round(seg * (q - 1)) + '~' + Math.round(seg * q) + '초: 안의 차 ' + ((boxS - lb) / (n - ln)).toFixed(1) + ' · 갇힌 직진차 ' + ((tailS - lt) / (n - ln)).toFixed(1) + ' · 통과 ' + ['W', 'N', 'S', 'E'].map(function (k) { return k + (O[k] - lo[k]); }).join(' ') + ' · 라바콘 ' + cones.length); lb = boxS; lt = tailS; ln = n; lo = Object.assign({}, O); }
console.log(res.join('\n')); if (OPEN) console.log('셋째 차로 열기', OPEN, '번 · 막기', SHUT, '번'); console.log('차 최대', nmax, '· 본 차', Object.keys(P).length, '· 한 걸음', ((Date.now() - T0) / n).toFixed(2) + 'ms');
var K = Object.keys(R); if (!K.length) console.log('문제 0건'); K.forEach(function (k) { var ids = Object.keys(R[k]); console.log('✖ ' + k + ': ' + ids.length + '대'); ids.slice(0, VERB ? 20 : 5).forEach(function (i) { console.log('   ', i, JSON.stringify(R[k][i])); }); });
process.exit(K.length ? 1 : 0);
