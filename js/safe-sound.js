/* 🔊 교통안전 이야기의 현장 소리(2027-01-02) — 소유자 「음향 음성을 보강해줘」. 소리 파일 없이 숫자로 만든다(목소리만 data/voice).
   전에는 끼익 · 휙 · 딩동댕뿐이라 나머지는 조용했다. 지금은 ① 거리의 바탕(먼 차 소리 · 나뭇잎 · 새, 밤에는 풀벌레) ② 차마다 엔진과 바퀴 소리(가까울수록 크게, 지나가면 높이가 내려가고, 왼쪽·오른쪽이 갈린다)
   ③ 발이 땅에 닿는 바로 그때의 발소리 ④ 이야기의 물건 소리(버스 문 · 에어 브레이크 · 후진 경고음 · 안전띠 · 가방 · 귤 · 자전거)를 겹친다. 말이 나오는 동안은 바탕을 낮춘다.
   화면 쪽(js/safe-film.js hear)이 scene(상태)을 매 화면 부르고, 한 번 나는 소리는 hit(이름, 크기, 좌우, 늦춤) 으로 부른다. */
(function () {
  var A = TG.audio; if (!A || !A.graph) return; var G = null, now = 0, nz = null, seed = 9;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; } function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function noise(c) { if (nz && nz.c === c) return nz.b; var n = c.sampleRate * 3, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), i; for (i = 0; i < n; i++) d[i] = rnd() * 2 - 1; for (i = 0; i < 4000; i++) d[n - 1 - i] = d[n - 1 - i] * (i / 4000) + d[i] * (1 - i / 4000) * 0.5; nz = { c: c, b: b }; return b; }
  function gain(c, v, to) { var g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  function bq(c, t, f, q, to) { var b = c.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q || 0.7; if (to) b.connect(to); return b; }
  function pan(c, to) { if (c.createStereoPanner) { var p = c.createStereoPanner(); p.connect(to); return { n: p, set: function (v, t) { p.pan.setTargetAtTime(cl(v, -0.85, 0.85), t, 0.05); } }; } var g = gain(c, 1, to); return { n: g, set: function () { } }; }
  function loop(c, to, rate) { var s = c.createBufferSource(); s.buffer = noise(c); s.loop = true; s.playbackRate.value = rate || 1; s.connect(to); s.start(0, rnd() * 2.5); return s; }
  function room(c, sec, lp) { var n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate), k, i, y; for (k = 0; k < 2; k++) { var d = b.getChannelData(k); y = 0; for (i = 0; i < n; i++) { y += ((rnd() * 2 - 1) - y) * lp; d[i] = y * Math.pow(1 - i / n, 2.6) * (i < 200 ? i / 200 : 1); } } return b; }
  function build(c, out) {
    var g = { c: c, all: gain(c, 0.0001, out), cars: [], bird: 0, cr: 0, tickT: 0, beepT: 0 }; g.bed = gain(c, 1, g.all); g.fx = gain(c, 1, out); g.fxCut = bq(c, 'lowpass', 16000, 0.5, g.fx);
    var rv = c.createConvolver(); rv.normalize = true; rv.buffer = room(c, 0.7, 0.45); g.rv = gain(c, 0.55, rv); rv.connect(g.fx);
    g.far = gain(c, 0.34, g.bed); loop(c, bq(c, 'lowpass', 260, 0.5, g.far), 0.8); g.mid = gain(c, 0.050, g.bed); loop(c, bq(c, 'bandpass', 900, 0.5, g.mid), 1); g.leaf = gain(c, 0.008, g.bed); loop(c, bq(c, 'highpass', 3600, 0.5, g.leaf), 1.1);
    g.inn = gain(c, 0.0001, g.all); loop(c, bq(c, 'lowpass', 170, 0.9, g.inn), 0.6); var hum = gain(c, 0.10, g.inn), o; [47, 94.5, 141].forEach(function (f, i) { o = c.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.connect(gain(c, [0.5, 0.26, 0.10][i], hum)); o.start(); });
    return g;
  }
  // 차 한 대 몫: 바퀴(노면) 소리 + 엔진
  function carNode(g) {
    var c = g.c, v = { id: null, p: pan(c, g.all), tg: null }; v.out = gain(c, 0.0001, v.p.n); v.lp = bq(c, 'lowpass', 6000, 0.5, v.out); v.tg = gain(c, 0.0001, v.lp); v.tf = bq(c, 'bandpass', 800, 0.55, v.tg); loop(c, v.tf, 1); v.tl = gain(c, 0.0001, v.lp); v.tlf = bq(c, 'lowpass', 220, 0.7, v.tl); loop(c, v.tlf, 0.9);
    v.eg = gain(c, 0.0001, v.lp); v.ef = bq(c, 'lowpass', 420, 0.8, v.eg); v.o = [1, 2, 3.02].map(function (k, i) { var o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = 40 * k; o.connect(gain(c, [0.55, 0.40, 0.20][i], v.ef)); o.start(); return [o, k]; });
    v.dg = gain(c, 0.0001, v.lp); v.am = gain(c, 0.5, v.dg); loop(c, bq(c, 'bandpass', 1500, 0.8, v.am), 1.2); v.lo = c.createOscillator(); v.lo.type = 'square'; v.lo.frequency.value = 24; v.lo.connect(gain(c, 0.4, v.am.gain)); v.lo.start(); return v;   // 디젤의 딸딸거림
  }
  // s = { k: 전체 크기 0~1, night, inside, speak, cars: [[id, 종류(0 승용 · 1 버스 · 2 승합), 빠르기, 가속, 거리, 좌우 −1~1, 다가오는 빠르기, 안쪽]] }
  A.scene = function (s) {
    var q = A.graph(); if (!q) return; if (!G || G.c !== q.ctx) { if (!s) return; G = build(q.ctx, q.out); } var c = G.c, t = c.currentTime, T = 0.09, i; if (!s) { G.all.gain.setTargetAtTime(0.0001, t, 0.25); G.fx.gain.setTargetAtTime(0.0001, t, 0.3); G.on = false; return; }
    if (!G.on) { G.on = true; G.fx.gain.setTargetAtTime(1, t, 0.05); } var duck = s.speak ? 0.62 : 1; G.all.gain.setTargetAtTime(s.k * duck, t, 0.14); G.bed.gain.setTargetAtTime(s.inside ? 0.28 : 1, t, 0.12); G.inn.gain.setTargetAtTime(s.inside ? 0.30 + 0.05 * Math.min(10, s.inside) : 0.0001, t, 0.12);
    var w = 0.5 + 0.5 * Math.sin(t * 0.41) * Math.sin(t * 0.23 + 1); G.leaf.gain.setTargetAtTime((s.night ? 0.008 : 0.014) + 0.022 * w, t, 0.5); G.far.gain.setTargetAtTime(0.30 + 0.10 * Math.sin(t * 0.31 + 2), t, 0.6);
    if (!s.night && !s.inside && t > G.bird) { G.bird = t + 1.4 + rnd() * 3.6; chirp(c, t + 0.02); } if (s.night && t > G.cr) { G.cr = t + 0.55 + rnd() * 0.5; cricket(c, t + 0.02); }
    var L = s.cars.slice().sort(function (a, b) { return a[4] - b[4]; }).slice(0, 4), used = {}; L.forEach(function (e) { used[e[0]] = 1; }); while (G.cars.length < 4) G.cars.push(carNode(G));
    L.forEach(function (e) { var v = G.cars.filter(function (n) { return n.id === e[0]; })[0] || G.cars.filter(function (n) { return !used[n.id]; })[0]; if (!v) return; var nw = v.id !== e[0]; v.id = e[0]; v.live = t; var bus = e[1] === 1, sp = Math.abs(e[2]), d = Math.max(1.2, e[4]), at = 1 / (1 + Math.pow(d / 5.5, 1.55)), dop = 343 / (343 - cl(e[6], -25, 25)), load = cl(0.45 + e[3] * 0.22, 0.18, 1.1), tc = nw ? 0.01 : T, rpm = bus ? 21 + Math.min(20, (sp % 4.6) * 3.6 + sp * 0.9) + Math.max(0, e[3]) * 3 : 27 + Math.min(40, (sp % 7) * 3.4 + sp * 1.3) + Math.max(0, e[3]) * 4;
      v.p.set(e[5] * cl(d / 3, 0.2, 1), t); v.out.gain.setTargetAtTime(at * 2.1 * (e[7] ? 0.5 : 1), t, tc); v.lp.frequency.setTargetAtTime(cl(9000 / (1 + d / 14), 900, 9000) * (e[7] ? 0.25 : 1), t, tc); v.tg.gain.setTargetAtTime(0.030 * Math.pow(sp, 1.15) * (bus ? 1.25 : 1), t, tc); v.tf.frequency.setTargetAtTime((520 + sp * 42) * dop, t, tc); v.tl.gain.setTargetAtTime(0.055 * sp * (bus ? 1.5 : 1), t, tc);
      v.eg.gain.setTargetAtTime((bus ? 0.50 : 0.20) * (0.55 + load), t, tc); v.ef.frequency.setTargetAtTime((bus ? 240 : 330) + sp * 18 + load * 160, t, tc); v.o.forEach(function (o) { o[0].frequency.setTargetAtTime(rpm * 2 * o[1] * dop, t, nw ? 0.01 : 0.12); }); v.dg.gain.setTargetAtTime(bus ? 0.055 * (0.6 + load) : 0.0001, t, tc); v.lo.frequency.setTargetAtTime(rpm * dop, t, 0.1); });
    G.cars.forEach(function (v) { if (!used[v.id]) { v.out.gain.setTargetAtTime(0.0001, t, 0.07); } });
  };
  function chirp(c, t) { var n = 2 + Math.floor(rnd() * 4), f = 3000 + rnd() * 2200, p = pan(c, G.bed), i, g, o, u; p.set(rnd() * 1.6 - 0.8, t); for (i = 0; i < n; i++) { o = c.createOscillator(); g = gain(c, 0.0001, p.n); u = t + i * (0.09 + rnd() * 0.05); o.frequency.setValueAtTime(f * (0.9 + rnd() * 0.2), u); o.frequency.exponentialRampToValueAtTime(f * (1.1 + rnd() * 0.3), u + 0.035); o.frequency.exponentialRampToValueAtTime(f * 0.85, u + 0.075); g.gain.setValueAtTime(0.0001, u); g.gain.exponentialRampToValueAtTime(0.055 + rnd() * 0.04, u + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, u + 0.085); o.connect(g); o.start(u); o.stop(u + 0.1); } }
  function cricket(c, t) { var i, o, g; for (i = 0; i < 4; i++) { o = c.createOscillator(); g = gain(c, 0.0001, G.bed); o.frequency.value = 4350 + i * 8; var u = t + i * 0.045; g.gain.setValueAtTime(0.0001, u); g.gain.exponentialRampToValueAtTime(0.045, u + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, u + 0.036); o.connect(g); o.start(u); o.stop(u + 0.045); } }
  // ── 한 번 나는 소리 ──
  function nhit(t, d, v, type, f, q, to, f1, at) { var c = G.c, s = c.createBufferSource(), b = bq(c, type, f, q, null), g = gain(c, 0.0001, to); s.buffer = noise(c); s.connect(b); b.connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + (at || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + d); if (f1) { b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); } s.start(t, rnd() * 2.2); s.stop(t + d + 0.03); }
  function thit(t, d, v, f, f1, to, type) { var c = G.c, o = c.createOscillator(), g = gain(c, 0.0001, to); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); o.start(t); o.stop(t + d + 0.03); }
  var H = {
    step: function (t, v, o) { var k = 0.88 + rnd() * 0.24; thit(t, 0.055, v * 0.42, 118 * k, 62, o); nhit(t, 0.040, v * 0.20, 'bandpass', 1250 * k, 0.9, o); nhit(t + 0.050, 0.055, v * 0.075, 'bandpass', 2500 * k, 0.8, o, null, 0.015); },   // 뒤꿈치 → 앞꿈치
    air: function (t, v, o) { nhit(t, 0.62, v * 0.34, 'highpass', 2300, 0.6, o, 4200, 0.02); nhit(t + 0.05, 0.18, v * 0.10, 'bandpass', 700, 1, o); },
    door: function (t, v, o) { nhit(t, 0.48, v * 0.20, 'bandpass', 2600, 0.7, o, 1500, 0.05); thit(t + 0.06, 0.10, v * 0.20, 150, 80, o); nhit(t + 0.66, 0.07, v * 0.34, 'bandpass', 900, 1.1, o); thit(t + 0.66, 0.12, v * 0.34, 120, 70, o); },
    buzz: function (t, v, o) { [0, 0.24].forEach(function (d) { thit(t + d, 0.15, v * 0.07, 1480, null, o, 'square'); }); },
    beep: function (t, v, o) { var c = G.c, q = c.createOscillator(), g = gain(c, 0.0001, o); q.type = 'square'; q.frequency.value = 1180; var l = bq(c, 'bandpass', 1250, 1.2, g); q.connect(l); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.16, t + 0.01); g.gain.setValueAtTime(v * 0.16, t + 0.34); g.gain.linearRampToValueAtTime(0.0001, t + 0.37); q.start(t); q.stop(t + 0.4); },
    shift: function (t, v, o) { nhit(t, 0.05, v * 0.30, 'bandpass', 620, 1.4, o); thit(t, 0.09, v * 0.30, 95, 55, o); },
    blink: function (t, v, o) { nhit(t, 0.018, v * 0.26, 'bandpass', 2300, 2.4, o); nhit(t + 0.36, 0.018, v * 0.20, 'bandpass', 1650, 2.4, o); },
    click: function (t, v, o) { nhit(t, 0.020, v * 0.50, 'bandpass', 3300, 1.6, o); nhit(t + 0.035, 0.030, v * 0.75, 'bandpass', 2100, 1.4, o); thit(t + 0.035, 0.035, v * 0.18, 940, 700, o, 'triangle'); },
    strap: function (t, v, o) { nhit(t, 0.34, v * 0.10, 'bandpass', 2900, 1.2, o, 4300, 0.06); },
    slide: function (t, v, o) { nhit(t, 0.42, v * 0.16, 'bandpass', 900, 0.8, o, 1700, 0.10); },
    thud: function (t, v, o) { thit(t, 0.17, v * 0.75, 105, 46, o); nhit(t, 0.09, v * 0.34, 'lowpass', 900, 0.8, o); },
    basket: function (t, v, o) { nhit(t, 0.10, v * 0.38, 'bandpass', 1500, 0.9, o); thit(t, 0.10, v * 0.38, 150, 80, o); nhit(t + 0.05, 0.16, v * 0.16, 'bandpass', 2900, 1, o); },
    fruit: function (t, v, o) { [0, 0.07, 0.11, 0.19, 0.26, 0.37, 0.52].forEach(function (d, i) { thit(t + d, 0.045, v * (0.34 - i * 0.03), 250 + (i * 53) % 120, 170, o); nhit(t + d, 0.02, v * 0.10, 'bandpass', 1700, 1, o); }); nhit(t + 0.1, 0.9, v * 0.05, 'bandpass', 620, 1.2, o, 380, 0.1); },
    bump: function (t, v, o) { nhit(t, 0.05, v * 0.40, 'bandpass', 1900, 1.3, o); thit(t, 0.07, v * 0.30, 430, 300, o, 'triangle'); thit(t + 0.02, 0.22, v * 0.05, 2600, null, o); },
    bell: function (t, v, o) { [0, 0.16].forEach(function (d) { thit(t + d, 0.55, v * 0.15, 2350, null, o); thit(t + d, 0.35, v * 0.09, 3720, null, o); }); },
    free: function (t, v, o) { nhit(t, 0.008, v * 0.24, 'bandpass', 4300, 2.5, o); },   // 자전거 뒷바퀴의 찰찰 소리 한 번
    stand: function (t, v, o) { nhit(t, 0.03, v * 0.40, 'bandpass', 2600, 2, o); thit(t, 0.10, v * 0.20, 820, 640, o, 'triangle'); nhit(t + 0.13, 0.03, v * 0.30, 'bandpass', 1900, 1.6, o); },
    msg: function (t, v, o) { thit(t, 0.16, v * 0.12, 1175, null, o); thit(t + 0.09, 0.24, v * 0.12, 1568, null, o); },
    tune: function (t, v, o) { [0, 4, 7, 4, 9, 7, 4, 2].forEach(function (n, i) { thit(t + i * 0.19, 0.20, v * 0.07, 440 * Math.pow(2, n / 12), null, o, 'triangle'); nhit(t + i * 0.19, 0.03, v * (i % 2 ? 0.05 : 0.09), 'highpass', 6000, 0.7, o); }); [0, 0.38, 0.76, 1.14].forEach(function (d) { thit(t + d, 0.10, v * 0.14, 110, 60, o); }); },   // 이어폰에서 새는 노래(우리가 지은 짧은 가락)
    dial: function (t, v, o) { [0, 0.17, 0.34].forEach(function (d, i) { thit(t + d, 0.11, v * 0.07, [770, 697, 770][i], null, o); thit(t + d, 0.11, v * 0.07, [1336, 1209, 1477][i], null, o); }); },
    cross: function (t, v, o) { [0, 1.05].forEach(function (d) { thit(t + d, 0.17, v * 0.15, 1046, null, o); thit(t + d + 0.21, 0.24, v * 0.14, 830, null, o); }); }
  };
  A.hit = function (n, v, p, wait) { var q = A.graph(); if (!q || !H[n]) return; if (!G || G.c !== q.ctx) G = build(q.ctx, q.out); if (!G.on) { G.fx.gain.setTargetAtTime(1, G.c.currentTime, 0.02); } var k = pan(G.c, G.fxCut); k.n.connect(G.rv); k.set(p || 0, G.c.currentTime); H[n](G.c.currentTime + 0.01 + (wait || 0), (v === undefined ? 1 : v) * 2, k.n); };
  A.hitNames = Object.keys(H);
})();
