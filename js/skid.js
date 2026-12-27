/* 🛞 끼익(2026-12-26) — 소유자 「끼익 소리를 리얼하게 해주고」. 소리 파일 없이 숫자로 만든다(외부 소리 0).
   진짜 타이어 소리는 바람 소리(잡음)가 아니라 **고무가 붙었다 미끄러졌다를 1초에 800~1200번 되풀이하는 떨림**이다. 그래서
   ① 바퀴 셋이 조금씩 다른 높이로 우는 소리(톱니 떨림 + 고무·휠의 울림 넷) ② 소리마다 있는 거친 떨림과 높이 흔들림 ③ 노면을 긁는 소리 ④ 차 무게가 앞으로 쏠리는 낮은 울림 ⑤ 길가 건물에 되돌아오는 짧은 울림
   을 겹친다. 차가 느려질수록 높이가 내려가고, 서는 순간 짧게 끊긴 뒤 울림만 남는다.
   TG.skidSound(sr, 초, { loop, seed }) → Float32Array(−1~1) */
TG.skidSound = function (sr, sec, o) {
  o = o || {}; var loop = !!o.loop, tail = loop ? 0 : 0.55, n = Math.floor(sr * (sec + tail)), out = new Float32Array(n), dry = new Float32Array(n), s = o.seed || 7, i, j, PI2 = Math.PI * 2;
  function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; }
  function bp(f, q) { var w = PI2 * f / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al; return { b: al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }; }
  function run(f, x) { var y = f.b * (x - f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; return y; }
  function sm(t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  // 바퀴: [높이 Hz, 크기, 들어오는 때(초), 나가는 때(끝에서)]
  var W = [[905, 1.0, 0.00, 0.00], [1015, 0.72, 0.05, 0.07], [1190, 0.40, 0.11, 0.24]].map(function (w, k) { return { f: w[0], g: w[1], t0: w[2], t1: w[3], p: k * 0.37, j: 0, r: 0, r2: 0, sq: 0, res: [bp(960 + k * 60, 5), bp(1960 + k * 90, 6), bp(2950 + k * 130, 7), bp(4300 + k * 160, 5)], rg: [1.0, 0.95, 0.60, 0.30] }; });
  var hiss = [bp(1500, 0.8), bp(3400, 0.7)], lo = 0, lo2 = 0, slow = 0, wob = 0;
  for (i = 0; i < n; i++) {
    var t = i / sr, u = sec > 0 ? Math.min(1, t / sec) : 0, nz = rnd(), x = 0; slow += (rnd() - slow) * 0.0006; wob += (slow * 26 - wob) * 0.002;
    for (j = 0; j < 3; j++) {
      var w = W[j], a = loop ? 1 : sm((t - w.t0) / 0.045) * sm((sec - w.t1 * sec - t) / 0.055); w.j += (rnd() - w.j) * 0.004; w.r += (rnd() - w.r) * 0.035; w.r2 += (rnd() - w.r2) * 0.0011;
      if (a < 0.0005) { x += 0; continue; }
      var f = w.f * (loop ? 1 : (0.86 + 0.14 * sm((t - w.t0) / 0.10)) * (1.03 - 0.20 * Math.pow(u, 1.6))) * (1 + w.j * 0.55 + w.r2 * 2.6 + wob * 0.05); w.p += f / sr;
      if (w.p >= 1) { w.p -= 1; w.sq = 1 + 0.5 * rnd() * 0.6; }   // 한 번 붙었다 미끄러질 때마다 세기가 조금씩 다르다
      var saw = (1 - 2 * w.p) + (w.p < 0.12 ? 0.9 * (1 - w.p / 0.12) : 0), rough = 1 + w.r * 5.2, e = (saw * 0.8 + nz * 0.35 * (1 - w.p)) * w.sq * (rough < 0.15 ? 0.15 : rough), y = 0; for (var k = 0; k < 4; k++) y += run(w.res[k], e) * w.rg[k]; x += y * w.g * a * (0.82 + w.r2 * 9);
    }
    var v = loop ? 1 : 1 - 0.75 * u, env = loop ? 1 : sm(t / 0.03) * sm((sec - t) / 0.09); lo += (rnd() - lo) * 0.018; lo2 += (lo - lo2) * 0.03;
    dry[i] = x * 0.62 + (run(hiss[0], nz) * 0.34 + run(hiss[1], nz) * 0.26) * env * (0.45 + 0.55 * v) + lo2 * 3.4 * env * v;
  }
  if (loop) { var c = Math.floor(sr * 0.25), m = n - c, L = new Float32Array(m); for (i = 0; i < m; i++) L[i] = i < c ? dry[i] * Math.sqrt(i / c) + dry[m + i] * Math.sqrt(1 - i / c) : dry[i]; out = L; }
  else {   // 길가에 되돌아오는 울림: 이른 반사 넷 + 짧은 꼬리
    var D = [0.019, 0.031, 0.047, 0.073].map(function (d) { return Math.floor(d * sr); }), G = [0.26, 0.20, 0.15, 0.10], cb = [0.0297, 0.0371, 0.0411, 0.0437].map(function (d) { return { b: new Float32Array(Math.floor(d * sr)), i: 0, l: 0 }; });
    for (i = 0; i < n; i++) { var y2 = dry[i], r = 0; for (j = 0; j < 4; j++) if (i >= D[j]) y2 += dry[i - D[j]] * G[j]; for (j = 0; j < 4; j++) { var q = cb[j], z = q.b[q.i]; q.l += (z - q.l) * 0.45; q.b[q.i] = dry[i] * 0.22 + q.l * 0.74; q.i = (q.i + 1) % q.b.length; r += z; } out[i] = y2 + r * 0.30; }
    var fo = Math.floor(sr * 0.12); for (i = 0; i < fo; i++) out[n - 1 - i] *= i / fo;
  }
  var pk = 0; for (i = 0; i < out.length; i++) { out[i] = Math.tanh(out[i] * 1.1); pk = Math.max(pk, Math.abs(out[i])); } pk = 0.92 / (pk || 1); for (i = 0; i < out.length; i++) out[i] *= pk; return out;
};
