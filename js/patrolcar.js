// 🚓 순찰차 두 대(v0.10.194) — 아이오닉 5 · 쏘나타(디 엣지). 소유자 2026-12-25: 「한국경찰 순찰차 도색이 정확하게 맞는지 확인하고 차종은 아이오닉5와 쏘나타야」
//  T-Book 설명 영상(v26.66 뒤)의 새 순찰차 모형을 게임에서 실시간으로 돌 만큼 가볍게 옮긴 것이다. 몸통은 제원·옆모습 조절점으로 깎고, 도색은 캔버스 한 장(아틀라스)에 그려 다섯 쪽에서 비춘다.
//  도색 근거: 경찰장비관리규칙 별표 5(승용 순찰차 고속·교통·112 같은 도색) · 경찰제복 규제법 시행규칙 별표 색값 · 실제 차 사진.
//  ⚠ 제조사 로고·차명 글자·서체는 그리지 않는다(CLAUDE.md 절대 규칙). 번호판은 실제 번호 대신 「경찰」.
//  좌표 = 게임 차 좌표: 원점 = 차 중심 바닥, +z 앞, +x 왼쪽(운전석). 안에서는 s = 앞 범퍼에서 뒤로 잰 거리(m).
//  그리기 한 번(재질 하나)에 차체·바퀴·경광등 받침이 다 들어간다 — 켜지는 등(경광등·제동등·깜빡이)만 따로다.
TG.PatrolCar = (function () {
  // ───────── 도색에서 나중에 고칠 만한 곳은 여기 한 곳이다(소유자 확인 대기: ① 뒤쪽 반사지 ② 경광등 좌우 색 ③ 파란색 밝기) ─────────
  var LIVERY = {
    blue: 'rgb(10,40,196)',            // ③ 규칙 색보다 조금 어둡게 — 실제 사진에 맞춤
    yellow: 'rgb(247,178,37)', white: 'rgb(246,247,248)', navy: 'rgb(22,33,110)',
    rearBase: 'rgb(214,240,20)',       // ① 뒤 반사지 바탕(형광연두)
    rearStripe: 'rgb(214,32,36)',      // ① 빗금 색
    rearStripeW: 0.14, rearGap: 0.16,  // ① 빗금 폭·사이(m)
    rearUp: true,                      // ① true = 가운데로 솟는 빗금 · false = 가운데로 내려가는 빗금
    barDriver: 'red',                  // ② 운전석(+x) 쪽 경광등 색 — 'red' 면 조수석은 파랑
    unitNo: true                       // 호차 번호 「서초 0N」(소유자 2026-10-08) — 뒤 청색 띠 위 흰 글씨
  };
  var BAR = { red: { off: 0xa5141b, on: 0xff2418, edge: '#6a070c' }, blue: { off: 0x1638b4, on: 0x3a78ff, edge: '#081a68' } };
  var GL = 'rgb(9,12,15)', BK = 'rgb(20,21,23)', SIL = 'rgb(170,174,180)';

  // 조절점: [s, 값] — zt 가운데 윗선 · zb 창 아래 선 · hw 반폭 · yr 지붕 옆 자리 · zl 바닥
  var SP = {
    ioniq: { type: 'psuv', L: 4.635, W: 1.89, WS: [0.855, 3.855], WR: 0.371, tl: 4.655,
      zt: [[0, .75], [.03, .82], [.12, .865], [.5, .94], [.9, .99], [1.15, 1.03], [1.22, 1.05], [1.6, 1.28], [1.95, 1.485], [2.2, 1.565], [2.6, 1.605], [3.2, 1.60], [3.8, 1.54], [4.12, 1.475], [4.20, 1.42], [4.40, 1.14], [4.46, 1.075], [4.57, 1.06], [4.62, 1.02], [4.635, .98]],
      zb: [[0, .70], [.1, .80], [.5, .88], [1.0, .96], [1.3, 1.0], [2.5, 1.025], [3.5, 1.06], [4.0, 1.09], [4.4, 1.05], [4.635, .95]],
      hw: [[0, .74], [.05, .83], [.25, .905], [.6, .94], [1.2, .945], [3.4, .945], [4.2, .93], [4.5, .885], [4.6, .835], [4.635, .76]],
      yr: [[0, .56], [.2, .70], [1.1, .79], [1.3, .79], [2.0, .64], [2.6, .62], [3.8, .60], [4.15, .585], [4.45, .70], [4.635, .66]],
      zl: [[0, .27], [.1, .20], [.5, .17], [4.1, .18], [4.55, .27], [4.635, .38]],
      bar: 2.42, mir: [1.60, 1.09], head: [.655, .67, .27, .052], brk: [.62, .938, .36, .05], rev: [.42, .80, .16, .04], hazF: [.72, .60], hazR: [.76, .87] },
    sonata: { type: 'police', L: 4.91, W: 1.86, WS: [0.965, 3.805], WR: 0.336, tl: 4.91,
      zt: [[0, .64], [.03, .69], [.10, .74], [.5, .86], [1.0, .945], [1.5, 1.0], [1.6, 1.02], [2.0, 1.225], [2.4, 1.39], [2.6, 1.43], [2.9, 1.445], [3.3, 1.42], [3.8, 1.31], [4.2, 1.175], [4.5, 1.09], [4.72, 1.07], [4.80, 1.06], [4.85, .98], [4.91, .90]],
      zb: [[0, .60], [.1, .70], [.5, .80], [1.0, .875], [1.6, .92], [3.0, .94], [4.0, .975], [4.5, .985], [4.8, .965], [4.91, .85]],
      hw: [[0, .68], [.06, .79], [.3, .885], [.7, .92], [1.3, .93], [3.6, .93], [4.3, .915], [4.7, .87], [4.85, .825], [4.91, .74]],
      yr: [[0, .50], [.2, .66], [1.5, .77], [1.65, .77], [2.4, .60], [3.2, .58], [3.8, .60], [4.25, .665], [4.5, .72], [4.91, .66]],
      zl: [[0, .20], [.1, .15], [.6, .14], [4.2, .16], [4.75, .24], [4.91, .38]],
      bar: 2.78, mir: [1.93, .985], head: [.76, .53, .15, .05], brk: [0, .915, 1.60, .030], rev: [.62, .862, .16, .03], hazF: [.70, .64], hazR: [.78, .87] }
  };
  function lin(P, x) { if (x <= P[0][0]) return P[0][1]; for (var i = 1; i < P.length; i++) if (x <= P[i][0]) return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * (x - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return P[P.length - 1][1]; }
  function cur(P, s) {   // 조절점을 부드럽게(가우스 9점) — 앞뒤 끝은 값 그대로
    var a = P[0][0], b = P[P.length - 1][0], d = Math.min(Math.min(s - a, b - s) / 2, 0.045), sum = 0, w = 0;
    for (var k = -4; k <= 4; k++) { var x = k / 2, g = Math.exp(-x * x / 2); sum += g * lin(P, s + d * x); w += g; }
    return sum / w;
  }

  // ───────── 아틀라스(2048×1024): 왼쪽 단 = 운전석 옆 · 조수석 옆 · 바퀴살 | 오른쪽 단 = 위 · 앞 · 뒤 · 단색 칸 ─────────
  var K = 208, AW = 2048, AH = 1024, REG = { L: [0, 0], R: [0, 354], T: [1024, 0], F: [1024, 418], B: [1444, 418], W: [4, 712] }, RIM = 304;
  var SW = ['rgb(23,24,26)', 'rgb(11,12,14)', 'rgb(21,23,26)', 'rgb(127,139,152)', 'rgb(201,206,212)', 'rgb(233,238,242)', BAR.red.edge, BAR.blue.edge], TYRE = 0, WELL = 1, BLK = 2, MIR = 3, CEN = 4, SPOT = 5, REDE = 6, BLUE = 7;
  function swUV(i) { return [(1024 + 40 + i * 64) / AW, 1 - (900) / AH]; }
  var FONT = '"Pretendard", "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  // 그림판: 가로 [a0,…] 세로 [b0,b1](위가 큰 값), 단위 m. glass() 는 거칠기 그림에도 같이 찍어 유리만 반질거리게 한다
  function Board(g, r, reg, a0, a1, b0, b1) { this.g = g; this.r = r; this.ox = REG[reg][0]; this.oy = REG[reg][1]; this.a0 = a0; this.b1 = b1; this.w = (a1 - a0) * K; this.h = (b1 - b0) * K; }
  Board.prototype = {
    open: function () { var g = this.g; g.save(); g.beginPath(); g.rect(this.ox, this.oy, Math.ceil(this.w), Math.ceil(this.h)); g.clip(); g.fillStyle = LIVERY.white; g.fillRect(this.ox, this.oy, this.w + 1, this.h + 1); },
    close: function () { this.g.restore(); },
    X: function (a) { return this.ox + (a - this.a0) * K; }, Y: function (b) { return this.oy + (this.b1 - b) * K; },
    path: function (g, P, k) { g.beginPath(); for (var i = 0; i < P.length; i++) { var x = this.X(P[i][0]) * k, y = this.Y(P[i][1]) * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); } },
    poly: function (P, c) { this.path(this.g, P, 1); this.g.closePath(); this.g.fillStyle = c; this.g.fill(); },
    glass: function (P) { this.poly(P, GL); this.path(this.r, P, .5); this.r.closePath(); this.r.fillStyle = '#081208'; this.r.fill(); },
    line: function (P, c, w) { var g = this.g; this.path(g, P, 1); g.strokeStyle = c; g.lineWidth = Math.max(1, w * K); g.lineJoin = 'round'; g.stroke(); },
    circ: function (a, b, q, c) { var g = this.g; g.beginPath(); g.arc(this.X(a), this.Y(b), q * K, 0, Math.PI * 2); g.fillStyle = c; g.fill(); },
    rect: function (a0, b0, a1, b1, c) { this.g.fillStyle = c; this.g.fillRect(this.X(Math.min(a0, a1)), this.Y(Math.max(b0, b1)), Math.abs(a1 - a0) * K, Math.abs(b1 - b0) * K); },
    text: function (t, a, b, h, o) {   // 글자 높이 h(m) 에 딱 맞춘다. flip = 조수석 면(비칠 때 바로 선다) · rot = 도(시계 방향)
      o = o || {}; var g = this.g; g.save(); g.font = '900 100px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      var m = g.measureText(t), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent, hh = up + dn, k = h * K / (hh || 72);
      g.translate(this.X(a), this.Y(b)); if (o.rot) g.rotate(o.rot * Math.PI / 180); g.scale((o.flip ? -1 : 1) * k * (o.sx || 1), k);
      g.fillStyle = o.c || LIVERY.navy; g.fillText(t, -m.width / 2, (up - dn) / 2); g.restore();
    },
    emb: function (im, a, b, h, o) { if (!im || im.width < 9) return; o = o || {}; var g = this.g, w = (o.w || h) * K, hh = h * K; g.save(); g.translate(this.X(a), this.Y(b)); if (o.rot) g.rotate(o.rot * Math.PI / 180); if (o.flip) g.scale(-1, 1); g.drawImage(im, -w / 2, -hh / 2, w, hh); g.restore(); }
  };
  function stripes(c, a0, a1, b0, b1) {   // 형광연두 바탕에 좌우 짝을 이루는 빗금
    c.rect(a0, b0, a1, b1, LIVERY.rearBase); var h = b1 - b0, w = LIVERY.rearStripeW, far = Math.max(Math.abs(a0), Math.abs(a1)), t = LIVERY.rearUp ? b1 : b0, u = LIVERY.rearUp ? b0 : b1;
    [1, -1].forEach(function (q) { for (var x = .34; x < far + h; x += w + LIVERY.rearGap) c.poly([[q * x, t], [q * (x + w), t], [q * (x + w + h * 1.05), u], [q * (x + h * 1.05), u]].map(function (p) { return [Math.max(a0, Math.min(a1, p[0])), p[1]]; }), LIVERY.rearStripe); });
  }
  function side(c, kind, flip, em) {
    var BL = LIVERY.blue, YL = LIVERY.yellow, NEO = LIVERY.rearBase, RD = LIVERY.rearStripe, seam = 'rgb(92,96,104)', w0, w1, yl, dlo, no = LIVERY.unitNo && TG.unitNo ? TG.unitNo() : '';
    var T = function (t, a, b, h, sx, col) { c.text(t, a, b, h, { flip: flip, sx: sx || 1, c: col }); };
    c.open();
    if (kind === 'ioniq') {
      w0 = .855; w1 = 3.855; yl = [[1.24, .895], [1.6, .895], [2.6, .915], [3.4, .945], [3.9, .985], [4.30, 1.0]];
      c.poly([[0, .742], [.42, .742], [1.0, .80]].concat(yl, [[4.42, 1.12], [4.28, 1.20], [3.9, 1.24], [3.6, 1.12], [1.3, 1.12], [.6, 1.05], [0, .95]]), BL);
      c.poly([[.40, .742], [.50, .66], [.86, .45], [1.19, .66], [1.24, .88], [.8, .96]], BL);                                                   // 앞 펜더
      c.line([[1.185, .64], [1.215, .80]].concat(yl, [[4.45, .99]]), YL, .032);
      c.poly([[4.05, 1.0], [4.655, 1.0], [4.655, 1.10], [4.42, 1.14], [4.25, 1.12]], BL);
      c.poly([[4.02, .95], [4.40, .975], [4.655, .965], [4.655, .52], [4.32, .52], [4.29, .70], [4.14, .86]], NEO); c.poly([[4.36, .96], [4.50, .955], [4.40, .55], [4.32, .62]], RD); c.poly([[4.62, .95], [4.655, .95], [4.655, .80], [4.55, .56], [4.46, .56]], RD);
      dlo = [[1.36, 1.005], [1.62, 1.16], [1.98, 1.36], [2.30, 1.455], [2.75, 1.49], [3.25, 1.475], [3.70, 1.415], [3.98, 1.335], [3.99, 1.30], [3.76, 1.20], [3.48, 1.065], [3.3, 1.045], [2.4, 1.02]];
      c.line(dlo.concat([dlo[0]]), BK, .040); c.glass(dlo); c.line([[2.52, 1.02], [2.47, 1.49]], BK, .075); c.line([[3.46, 1.06], [3.50, 1.44]], BK, .045); c.line([[1.70, 1.01], [1.72, 1.20]], BK, .02);
      [[[1.38, .98], [1.36, .60], [1.44, .34]], [[2.53, 1.01], [2.54, .34]], [[3.44, 1.03], [3.47, .92], [3.30, .62], [3.27, .34]]].forEach(function (p) { c.line(p, seam, .009); });
      c.rect(2.24, .955, 2.46, .982, 'rgb(150,165,205)'); c.rect(3.16, .985, 3.38, 1.012, 'rgb(150,165,205)');
      c.poly([[1.20, .36], [3.42, .36], [3.42, .16], [1.20, .16]], BK); c.poly([[1.32, .40], [3.30, .52], [3.34, .36], [1.3, .36]], 'rgb(58,61,66)'); c.line([[1.32, .40], [3.30, .52]], 'rgb(120,124,130)', .010);
      c.poly([[0, .46], [.45, .40], [.52, .16], [0, .16]], BK); c.poly([[4.2, .46], [4.655, .50], [4.655, .16], [4.15, .16]], BK); c.line([[4.3, .44], [4.655, .47]], SIL, .02);
      [w0, w1].forEach(function (w) { c.circ(w, .37, .475, 'rgb(44,46,50)'); c.circ(w, .37, .39, BK); });
      c.poly([[0, .60], [.34, .665], [.40, .735], [0, .735]], 'rgb(24,26,30)'); [0, 1].forEach(function (i) { c.rect(.06 + .10 * i, .665, .13 + .10 * i, .722, 'rgb(236,242,248)'); });
      c.poly([[4.42, .905], [4.655, .90], [4.655, .995], [4.40, .985]], 'rgb(40,8,10)'); [0, 1, 2].forEach(function (i) { c.rect(4.45 + .07 * i, .918, 4.505 + .07 * i, .982, 'rgb(206,22,28)'); });
      c.line([[4.10, 1.42], [4.24, 1.24], [4.42, 1.03]], NEO, .05); c.line([[1.55, .62], [3.2, .80]], 'rgb(222,225,229)', .012);
      c.emb(em, 1.88, .690, .37, { flip: flip }); T('경찰', 2.40, .735, .165); T('POLICE', 3.02, .750, .150, 1.08); if (no) T(no, 3.965, 1.105, .080, 1, '#fff');
    } else {
      w0 = .965; w1 = 3.805; yl = [[1.00, .835], [1.55, .835], [2.6, .862], [3.4, .892], [4.1, .925], [4.62, .93]];
      c.poly([[0, .668], [.30, .705], [.62, .775]].concat(yl, [[4.91, .945], [4.91, 1.07], [4.4, 1.10], [3.8, 1.02], [1.6, .94], [.6, .92], [0, .80]]), BL); c.poly([[.30, .72], [.62, .78], [1.05, .835], [1.05, .93], [.3, .85]], BL);
      c.line([[.30, .700], [.62, .770]].concat(yl, [[4.76, .90]]), YL, .028);
      dlo = [[1.72, .925], [2.02, 1.10], [2.36, 1.27], [2.64, 1.345], [3.0, 1.365], [3.40, 1.33], [3.80, 1.235], [4.12, 1.10], [4.24, 1.00], [3.9, .975], [3.0, .945]];
      c.line(dlo.concat([dlo[0]]), SIL, .030); c.glass(dlo); c.line([[2.80, .94], [2.74, 1.36]], BK, .070); c.line([[3.72, .97], [3.78, 1.23]], BK, .03); c.line([[1.98, .93], [2.0, 1.09]], BK, .02);
      [[[1.60, .93], [1.56, .60], [1.62, .26]], [[2.81, .94], [2.83, .26]], [[3.74, .97], [3.70, .80], [3.46, .52], [3.42, .26]]].forEach(function (p) { c.line(p, seam, .009); });
      c.rect(2.52, .775, 2.74, .803, 'rgb(206,210,216)'); c.rect(3.44, .805, 3.66, .833, 'rgb(206,210,216)');
      c.line([[1.42, .33], [3.36, .34]], SIL, .018); c.rect(1.30, .12, 3.46, .25, BK);
      c.poly([[4.30, .50], [4.46, .62], [4.62, .90], [4.91, .86], [4.91, .40], [4.42, .40]], NEO); c.poly([[4.62, .40], [4.72, .40], [4.86, .62], [4.80, .70]], LIVERY.white);
      c.poly([[0, .30], [.50, .26], [.56, .12], [0, .12]], BK); c.poly([[4.25, .36], [4.91, .40], [4.91, .12], [4.2, .12]], BK);
      [w0, w1].forEach(function (w) { c.circ(w, .345, .378, 'rgb(200,204,210)'); c.circ(w, .345, .362, BK); });
      c.poly([[0, .44], [.20, .47], [.38, .60], [.10, .565], [0, .56]], 'rgb(26,28,32)'); c.line([[0, .635], [.22, .655], [.34, .70]], 'rgb(244,248,252)', .018);
      c.poly([[4.55, .875], [4.91, .86], [4.91, .945], [4.52, .93]], 'rgb(120,12,16)'); c.line([[4.56, .90], [4.91, .895]], 'rgb(255,70,50)', .016);
      c.line([[1.02, .77], [1.38, .785]], SIL, .014);
      c.emb(em, 1.98, .620, .345, { flip: flip }); T('경찰', 2.50, .645, .160); T('POLICE', 3.18, .655, .143, 1.08); if (no) T(no, 4.405, .966, .055, 1, '#fff');
    }
    c.close();
  }
  function topSide(c, kind, em) {
    var I = kind === 'ioniq', Y = function (P, q) { return P.map(function (p) { return [p[0], p[1] * q]; }); }, A, cow, a, b, e0;
    c.open();
    if (I) { A = [[.06, .42], [.35, .50], [.75, .60], [1.10, .80]]; cow = 1.20; a = [1.24, .80]; b = [1.98, .63]; } else { A = [[.06, .40], [.5, .47], [1.0, .57], [1.55, .76]]; cow = 1.60; a = [1.64, .77]; b = [2.36, .61]; }
    [1, -1].forEach(function (q) { c.poly(Y(A.concat([[cow, .70], [cow + .30, .70], [cow + .30, 1.0], [0, 1.0], [0, .42]]), q), LIVERY.blue); c.line(Y(A, q), LIVERY.yellow, .034); });
    c.line([[cow - .02, -.80], [cow - .02, .80]], BK, .05); c.glass([[a[0], -a[1]], [b[0], -b[1]], [b[0] + .05, 0], [b[0], b[1]], [a[0], a[1]], [a[0] - .05, 0]]);
    e0 = I ? .86 : 1.16; c.emb(em, e0, 0, I ? .46 : .52, { flip: true, rot: 90, w: I ? .60 : .64 });
    if (I) {
      c.poly([[3.98, -.52], [4.04, 0], [3.98, .52], [4.18, .55], [4.22, 0], [4.18, -.55]], BK);
      [1, -1].forEach(function (q) { c.poly(Y([[4.42, .60], [4.655, .56], [4.655, 1], [4.25, 1], [4.25, .70]], q), LIVERY.blue); });
    } else {
      c.glass([[3.42, -.52], [3.38, 0], [3.42, .52], [4.18, .62], [4.26, 0], [4.18, -.62]]);
      [1, -1].forEach(function (q) { c.line(Y([[3.40, .555], [4.20, .665]], q), LIVERY.rearBase, .055); c.poly(Y([[3.9, .72], [4.25, .72], [4.50, .60], [4.90, .55], [4.91, 1.0], [3.6, 1.0]], q), LIVERY.blue); c.line(Y([[4.27, .70], [4.50, .59], [4.90, .54]], q), LIVERY.yellow, .03); });
      c.line([[4.30, -.62], [4.30, .62]], 'rgb(120,124,130)', .010); c.text('POLICE', 4.60, 0, .125, { flip: true, rot: -90, sx: 1.05 });
    }
    c.close();
  }
  function plate(c, b) { c.rect(-.265, b - .058, .265, b + .058, 'rgb(205,209,214)'); c.rect(-.255, b - .048, .255, b + .048, 'rgb(248,249,250)'); c.text('경찰', 0, b, .066, { c: 'rgb(20,22,26)' }); }
  function frontSide(c, kind) {
    c.open();
    if (kind === 'ioniq') {
      [1, -1].forEach(function (q) { c.poly([[q * .42, 1.0], [q * .41, .742], [q, .742], [q, 1.1]], LIVERY.blue); c.line([[q * .42, 1.0], [q * .41, .742]], LIVERY.yellow, .034); });
      c.poly([[-.95, .735], [.95, .735], [.92, .60], [.70, .575], [-.70, .575], [-.92, .60]], 'rgb(18,20,23)'); [1, -1].forEach(function (q) { for (var i = 0; i < 3; i++) c.rect(q * (.50 + .115 * i), .635, q * (.59 + .115 * i), .705, 'rgb(240,246,252)'); });
      [1, -1].forEach(function (q) { c.poly([[q * .80, .455], [q, .47], [q, .1], [q * .72, .1]], BK); }); c.poly([[-.62, .40], [.62, .40], [.80, .26], [.70, .16], [-.70, .16], [-.80, .26]], BK); c.line([[-.86, .40], [-.55, .30], [.55, .30], [.86, .40]], SIL, .035); c.line([[-.62, .535], [-.40, .465], [.40, .465], [.62, .535]], 'rgb(196,200,206)', .010); plate(c, .485);
    } else {
      [1, -1].forEach(function (q) { c.poly([[q * .40, 1.0], [q * .39, .668], [q, .668], [q, 1.1]], LIVERY.blue); c.line([[q * .40, 1.0], [q * .39, .668]], LIVERY.yellow, .034); c.poly([[q * .70, .30], [q, .30], [q, .1], [q * .6, .1]], BK); });
      c.poly([[-.93, .62], [.93, .62], [.88, .40], [.66, .20], [-.66, .20], [-.88, .40]], LIVERY.white); c.poly([[-.66, .585], [.66, .585], [.74, .42], [.60, .24], [-.60, .24], [-.74, .42]], 'rgb(14,15,17)'); [.54, .50, .40, .36, .32, .28].forEach(function (z) { c.line([[-.68, z], [.68, z]], 'rgb(58,61,66)', .008); });
      [1, -1].forEach(function (q) { c.poly([[q * .62, .575], [q * .90, .585], [q * .86, .47], [q * .72, .43]], 'rgb(24,26,30)'); c.rect(q * .70, .50, q * .84, .555, 'rgb(226,234,242)'); c.poly([[q * .60, .40], [q * .74, .45], [q * .66, .24], [q * .56, .24]], SIL); });
      c.line([[-.90, .648], [-.4, .655], [.4, .655], [.90, .648]], 'rgb(248,251,254)', .022); c.line([[-.56, .215], [.56, .215]], SIL, .022); plate(c, .455);
    }
    c.close();
  }
  function rearSide(c, kind) {
    var NEO = LIVERY.rearBase; c.open();
    if (kind === 'ioniq') {
      c.glass([[-.60, 1.36], [.60, 1.36], [.70, 1.07], [-.70, 1.07]]); [1, -1].forEach(function (q) { c.line([[q * .62, 1.36], [q * .735, 1.07]], NEO, .05); c.poly([[q * .62, 1.06], [q * .70, 1.07], [q * .72, 1.2], [q, 1.2], [q, .985], [q * .60, .985]], LIVERY.blue); });
      c.text('POLICE', 0, 1.014, .046, { sx: 1.5 }); c.rect(-.90, .89, .90, .985, 'rgb(16,17,20)');
      [1, -1].forEach(function (q) { for (var i = 0; i < 6; i++) c.rect(q * (.42 + .072 * i), .905, q * (.476 + .072 * i), .970, 'rgb(216,20,26)'); });
      stripes(c, -.93, .93, .60, .885); c.rect(-.33, .66, .33, .86, NEO); c.text('POLICE', 0, .765, .090, { c: 'rgb(16,18,20)', sx: 1.25 });
      plate(c, .560); c.poly([[-.95, .49], [.95, .49], [.85, .16], [-.85, .16]], 'rgb(26,28,31)'); c.line([[-.72, .40], [-.55, .27], [.55, .27], [.72, .40]], SIL, .03); [1, -1].forEach(function (q) { c.rect(q * .60, .43, q * .84, .475, NEO); });
    } else {
      [1, -1].forEach(function (q) { c.poly([[q * .55, 1.12], [q, 1.12], [q, .95], [q * .55, .95]], LIVERY.blue); c.line([[q * .545, 1.12], [q * .545, .95]], LIVERY.yellow, .03); });
      c.rect(-.90, .845, .90, .955, 'rgb(16,17,20)'); c.line([[-.86, .915], [.86, .915]], 'rgb(255,46,40)', .026); [1, -1].forEach(function (q) { c.line([[q * .86, .915], [q * .78, .865], [q * .55, .862]], 'rgb(190,18,22)', .016); });
      stripes(c, -.93, .93, .665, .842); c.rect(-.33, .67, .33, .84, NEO); c.text('POLICE', 0, .755, .088, { c: 'rgb(16,18,20)', sx: 1.25 }); c.rect(-.95, .40, .95, .665, LIVERY.white);
      [1, -1].forEach(function (q) { c.rect(q * .34, .42, q * .95, .545, NEO); [.42, .62].forEach(function (a) { c.poly([[q * a, .545], [q * (a + .09), .545], [q * (a + .20), .42], [q * (a + .11), .42]], LIVERY.rearStripe); }); }); plate(c, .485);
      c.poly([[-.95, .40], [.95, .40], [.86, .14], [-.86, .14]], 'rgb(20,21,24)'); c.line([[-.70, .30], [-.50, .22], [.50, .22], [.70, .30]], SIL, .022);
    }
    c.close();
  }
  function rim(g, kind) {
    var n = RIM, x0 = REG.W[0], y0 = REG.W[1], o = n / 2, i, P = function (a, r) { return [x0 + o + r * o * Math.cos(a), y0 + o + r * o * Math.sin(a)]; };
    function poly(Q, c) { g.beginPath(); Q.forEach(function (p, k) { if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fillStyle = c; g.fill(); }
    function disc(r, c) { g.beginPath(); g.arc(x0 + o, y0 + o, r * o, 0, Math.PI * 2); g.fillStyle = c; g.fill(); }
    g.fillStyle = 'rgb(150,154,160)'; g.fillRect(x0 - 4, y0 - 4, n + 8, n + 8); disc(.93, 'rgb(24,25,28)');
    for (i = 0; i < 5; i++) {
      var a = 2 * Math.PI * i / 5 - Math.PI / 2;
      if (kind === 'ioniq') { [1, -1].forEach(function (q) { poly([P(a + q * .05, .16), P(a + q * .34, .94), P(a + q * .56, .95), P(a + q * .40, .20)], 'rgb(176,180,186)'); poly([P(a + q * .30, .55), P(a + q * .36, .94), P(a + q * .44, .94)], 'rgb(110,114,120)'); }); poly([P(a - .07, .3), P(a - .12, .93), P(a + .12, .93), P(a + .07, .3)], 'rgb(88,92,98)'); }
      else [1, -1].forEach(function (q) { poly([P(a + q * .02, .14), P(a + q * .16, .95), P(a + q * .30, .95), P(a + q * .30, .18)], 'rgb(180,184,190)'); poly([P(a + q * .48, .4), P(a + q * .40, .95), P(a + q * .50, .95)], 'rgb(150,154,160)'); });
    }
    disc(.18, 'rgb(120,124,130)'); disc(.12, 'rgb(60,63,68)');
  }

  var mats = {};
  function draw(kind, C, R, em) {
    var g = C.getContext('2d'), r = R.getContext('2d'), q = SP[kind];
    g.fillStyle = LIVERY.white; g.fillRect(0, 0, AW, AH); r.fillStyle = 'rgb(0,88,0)'; r.fillRect(0, 0, AW / 2, AH / 2);
    side(new Board(g, r, 'L', 0, q.tl, 0, 1.7), kind, false, em); side(new Board(g, r, 'R', 0, q.tl, 0, 1.7), kind, true, em);
    topSide(new Board(g, r, 'T', 0, q.tl, -1, 1), kind, em); frontSide(new Board(g, r, 'F', -1, 1, 0, 1.7), kind); rearSide(new Board(g, r, 'B', -1, 1, 0, 1.7), kind); rim(g, kind);
    SW.forEach(function (c, i) { g.fillStyle = c; g.fillRect(1024 + 8 + i * 64, 868, 64, 64); });
    r.fillStyle = 'rgb(0,215,0)'; r.fillRect(512, 430, 40, 40);   // 타이어·바퀴집은 광이 없다
  }
  function material(kind) {
    if (mats[kind]) return mats[kind];
    var C = document.createElement('canvas'), R = document.createElement('canvas'); C.width = AW; C.height = AH; R.width = AW / 2; R.height = AH / 2;
    var em0 = TG.tex && TG.tex.emblem ? TG.tex.emblem().image : null; draw(kind, C, R, em0);
    var t = new THREE.CanvasTexture(C), tr = new THREE.CanvasTexture(R); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; tr.anisotropy = 2;
    var m = mats[kind] = new THREE.MeshStandardMaterial({ map: t, roughness: 1, roughnessMap: tr, metalness: 0.0, envMapIntensity: 0.55 }); if (m.defines && m.defines.R_LOOK !== undefined) m.defines.R_COAT = '1.0';   // 투명 코팅(v0.10.219 · js/real-look.js COAT) — 도색 무늬와 색은 그대로
    if ((!em0 || em0.width < 9) && TG.tex && TG.tex.onEmblem) TG.tex.onEmblem(function (oc) { draw(kind, C, R, oc); t.needsUpdate = true; tr.needsUpdate = true; });   // 방패 그림은 조금 늦게 풀린다
    return m;
  }

  // ───────── 몸통 ─────────
  function Mesher() { this.V = []; this.F = []; }   // V: [x,y,z] · F: {v:[3], uv:[3], cr}
  Mesher.prototype = {
    tri: function (a, b, c, ua, ub, uc) { this.F.push([a, b, c, ua, ub, uc]); },
    quad: function (P, uv) { var n = this.V.length; for (var i = 0; i < 4; i++) this.V.push(P[i]); this.tri(n, n + 1, n + 2, uv, uv, uv); this.tri(n, n + 2, n + 3, uv, uv, uv); },
    box: function (w, h, d, x, y, z, sw) {
      var a = w / 2, b = h / 2, c = d / 2, u = swUV(sw), q = function (i, j, k) { return [x + i * a, y + j * b, z + k * c]; };
      this.quad([q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], u); this.quad([q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)], u); this.quad([q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)], u);
      this.quad([q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)], u); this.quad([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], u); this.quad([q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)], u);
    },
    build: function (crease) {   // 꺾임 각보다 완만한 이웃 면끼리만 법선을 섞고, 같은 꼭짓점은 합친다
      var V = this.V, F = this.F, N = [], key = {}, id = [], at = [], i, k, cc = Math.cos((crease || 34) * Math.PI / 180);
      for (i = 0; i < V.length; i++) { var s = Math.round(V[i][0] * 2e3) + ',' + Math.round(V[i][1] * 2e3) + ',' + Math.round(V[i][2] * 2e3); if (key[s] === undefined) { key[s] = at.length; at.push([]); } id.push(key[s]); }
      F = F.filter(function (f) { var a = V[f[0]], b = V[f[1]], c = V[f[2]], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-8) return false; N.push([n[0] / l, n[1] / l, n[2] / l, l]); return true; });
      F.forEach(function (f, q) { for (var c = 0; c < 3; c++) at[id[f[c]]].push(q); });
      var pos = [], nor = [], uv = [], idx = [], seen = {};
      F.forEach(function (f, q) {
        var a = N[q];
        for (k = 0; k < 3; k++) {
          var sx = 0, sy = 0, sz = 0, L = at[id[f[k]]], p = V[f[k]], u = f[3 + k];
          for (i = 0; i < L.length; i++) { var b = N[L[i]]; if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > cc) { sx += b[0] * b[3]; sy += b[1] * b[3]; sz += b[2] * b[3]; } }
          var l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
          var h = id[f[k]] + '|' + Math.round(sx * 60) + ',' + Math.round(sy * 60) + ',' + Math.round(sz * 60) + '|' + Math.round(u[0] * 4096) + ',' + Math.round(u[1] * 4096), v = seen[h];
          if (v === undefined) { v = seen[h] = pos.length / 3; pos.push(p[0], p[1], p[2]); nor.push(sx, sy, sz); uv.push(u[0], u[1]); }
          idx.push(v);
        }
      });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    }
  };
  function shell(M, kind) {
    var q = SP[kind], L = q.L, st = [], AR = q.WR + .035, zc = q.WR + .005, i, j;
    [0, .012, .03, .06, .10, .16].forEach(function (s) { st.push(s); }); for (var s = .26; s < L - .5; s += .13) st.push(s); [.44, .36, .28, .22, .17, .12, .08, .045, .02, .008, 0].forEach(function (d) { st.push(L - d); });
    q.WS.forEach(function (w) { st = st.filter(function (v) { return Math.abs(v - w) > AR + .03; }); st.push(w - AR - .004, w + AR + .004); for (var k = -6; k <= 6; k++) st.push(w + AR * Math.sin(k / 6 * Math.PI / 2)); });
    st.sort(function (a, b) { return a - b; });
    var R = st.map(function (s) {
      var T = cur(q.zt, s), B = Math.min(cur(q.zb, s), T - .03), H = cur(q.hw, s), r = Math.min(cur(q.yr, s), H - .06), z0 = cur(q.zl, s), cr = z0 + (B - z0) * .60, yb = H - .045, ha = 0;
      q.WS.forEach(function (w) { var d = Math.abs(s - w); if (d <= AR + 1e-6) ha = zc + Math.sqrt(Math.max(0, AR * AR - d * d)); });
      var lo = [[0, z0], [.60 * H, z0], [.605 * H, ha || z0], [.90 * H, z0 + .012], [.955 * H, z0 + .085], [.966 * H, z0 + (cr - z0) * .5], [.985 * H, cr - .09], [H, cr], [.990 * H, cr + (B - cr) * .30], [.982 * H, B - .07], [H - .024, B - .025], [yb, B]];
      if (ha) for (i = 3; i < lo.length; i++) if (lo[i][1] < ha) { lo[i] = [i === 3 ? .90 * H : lo[i][0], ha]; }
      var d = Math.min(.055, (T - B) * .55), e = [r, T - d], up = [];                                                       // 옆 유리 → 지붕 모서리 → 지붕
      [.25, .55, .84].forEach(function (u) { up.push([yb + (e[0] - yb) * u + .012 * Math.sin(Math.PI * u), B + (e[1] - B) * u]); });
      var a = up[2], c = [r * .80, T - d * .42]; [.33, .66, 1].forEach(function (u) { up.push([(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * e[0] + u * u * c[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * (e[1] + d * .25) + u * u * c[1]]); });
      [.5, 0].forEach(function (u) { up.push([c[0] * u, T - d * .42 * u * u]); });
      var P = lo.concat(up), full = P.slice(); for (i = P.length - 2; i > 0; i--) full.push([-P[i][0], P[i][1]]); full.ha = ha; return full;
    });
    var n = R[0].length, base = M.V.length, half = n / 2;
    R.forEach(function (r, k) { r.forEach(function (p) { M.V.push([p[0], p[1], L / 2 - st[k]]); }); });
    var well = swUV(WELL);
    function uvOf(k, v) { var x = v[0], z = v[1], s = L / 2 - v[2], o; if (k === 'L' || k === 'R') o = [s, 1.7 - z]; else if (k === 'T') o = [s, 1 - x]; else if (k === 'F') o = [x + 1, 1.7 - z]; else o = [1 - x, 1.7 - z]; return [(REG[k][0] + Math.max(.004, o[0]) * K) / AW, 1 - (REG[k][1] + o[1] * K) / AH]; }
    function face(a, b, c, d, dark) {
      var A = M.V[a], B = M.V[b], C = M.V[c], D = M.V[d], u = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], w = [D[0] - B[0], D[1] - B[1], D[2] - B[2]], N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(N[0], N[1], N[2]); if (l < 1e-8) return;
      N = [N[0] / l, N[1] / l, N[2] / l]; var cx = (A[0] + B[0] + C[0] + D[0]) / 4, cy = (A[1] + B[1] + C[1] + D[1]) / 4, s = L / 2 - (A[2] + B[2] + C[2] + D[2]) / 4, k;
      if (dark || (Math.abs(N[2]) > .5 && cy < zc + AR && q.WS.some(function (w) { return Math.abs(s - w) < AR + .01; }))) k = null;   // 바퀴집 안쪽은 까맣게
      else if (N[2] > .60 && s < .35) k = 'F'; else if (-N[2] > .42 && s > L - (kind === 'ioniq' ? .62 : .30)) k = 'B';
      else if (kind === 'ioniq' && s > 4.16 && -N[2] > .22 && Math.abs(N[0]) < .62) k = 'B';
      else if (Math.abs(N[0]) > .52 || (cy < .9 && Math.abs(N[0]) > .3)) k = cx > 0 ? 'L' : 'R'; else if (N[1] < -.5) k = null; else k = 'T';
      if (k === 'T' && Math.abs(cx) > .80 && s < 1.2) k = cx > 0 ? 'L' : 'R';
      var U = k ? function (v) { return uvOf(k, M.V[v]); } : function () { return well; };
      M.tri(a, b, c, U(a), U(b), U(c)); M.tri(a, c, d, U(a), U(c), U(d));
    }
    for (i = 0; i < st.length - 1; i++) for (j = 0; j < n; j++) {
      var j2 = (j + 1) % n, jj = Math.min(j < half ? j : n - 1 - j, half), a = base + i * n + j, b = base + i * n + j2;
      face(a, a + n, b + n, b, jj <= 1 || (jj === 2 && (R[i].ha || R[i + 1].ha)));
    }
    [0, st.length - 1].forEach(function (k) { for (j = 0; j < half; j++) { var o = base + k * n, p = o + j, p2 = o + j + 1, m2 = o + (n - j - 1) % n, m = o + (n - j) % n; if (k === 0) face(p, p2, m2, m); else face(p, m, m2, p2); } });   // 앞뒤 막음
  }
  function wheel(M, kind, sg, x, y, z) {   // 타이어 + 살 그림. sg = 바깥쪽(+1 왼쪽)
    var r = SP[kind].WR, rr = r * .715, w = .115, n = 28, T = [[-w, rr * .9], [-w, r - .03], [-w + .03, r], [w - .03, r], [w, r - .03], [w, rr + .010], [w - .014, rr]], D = [[w - .014, rr], [w - .030, rr * .93], [w - .021, rr * .3], [w - .012, 0]], ty = swUV(TYRE);
    function ring(P, uvf) {
      var b = M.V.length, i, j; P.forEach(function (p) { for (i = 0; i < n; i++) { var a = 2 * Math.PI * i / n; M.V.push([x + sg * p[0], y + p[1] * Math.cos(a), z + p[1] * Math.sin(a)]); } });
      for (j = 0; j < P.length - 1; j++) for (i = 0; i < n; i++) { var i2 = (i + 1) % n, q = [b + j * n + i, b + j * n + i2, b + (j + 1) * n + i2, b + (j + 1) * n + i], u = q.map(function (v) { return uvf(M.V[v]); }); if (sg > 0) { M.tri(q[0], q[1], q[2], u[0], u[1], u[2]); M.tri(q[0], q[2], q[3], u[0], u[2], u[3]); } else { M.tri(q[0], q[2], q[1], u[0], u[2], u[1]); M.tri(q[0], q[3], q[2], u[0], u[3], u[2]); } }
    }
    ring(T, function () { return ty; }); ring(D, function (v) { return [(REG.W[0] + RIM / 2 + (v[2] - z) / rr * RIM / 2 * .985) / AW, 1 - (REG.W[1] + RIM / 2 - (v[1] - y) / rr * RIM / 2 * .985) / AH]; });
  }
  function sideMirrors(M, kind) {   // 사이드미러 — 차내 시점에서는 게임의 거울이 대신하므로 따로 뗄 수 있게 한다
    var q = SP[kind], W = q.W, ms = q.L / 2 - q.mir[0], mz = q.mir[1];
    [-1, 1].forEach(function (sg) { M.box(.18, .125, .10, sg * (W / 2 + .075), mz + .03, ms, BLK); M.box(.12, .03, .05, sg * (W / 2 - .03), mz - .03, ms - .01, BLK); M.box(.15, .10, .006, sg * (W / 2 + .075), mz + .03, ms - .053, MIR); });
  }
  function trim(M, kind) {   // 경광등 받침 · 탐조등(켜지는 유리 둘은 따로)
    var b = barAt(kind), z = b.y, y = b.z, dr = LIVERY.barDriver === 'red';
    [-1, 1].forEach(function (sg) {
      M.box(.05, .07, .16, sg * .50, z + .015, y, BLK);
      for (var i = 0; i < 5; i++) M.box(.012, .092, .296, sg * (.135 + .11 * i), z + .127, y, (sg > 0) === dr ? REDE : BLUE);
    });
    M.box(1.24, .035, .30, 0, z + .062, y, BLK); M.box(1.22, .018, .27, 0, z + .178, y, BLK); M.box(.17, .10, .27, 0, z + .125, y, CEN);
    M.box(.10, .05, .10, 0, z + .205, y, BLK); M.box(.14, .12, .12, 0, z + .275, y, BLK); M.box(.10, .085, .01, 0, z + .278, y + .063, SPOT);
  }
  function barAt(kind) { var q = SP[kind]; return { y: cur(q.zt, q.bar), z: q.L / 2 - q.bar }; }
  var geos = {};
  function geometry(kind, full) {   // full = 바퀴·사이드미러까지 한 덩어리(서 있거나 AI 가 모는 차)
    var key = kind + (full ? ':w' : ''); if (geos[key]) return geos[key];
    var M = new Mesher(), q = SP[kind]; shell(M, kind); trim(M, kind); if (full) sideMirrors(M, kind);
    if (full) q.WS.forEach(function (s) { [-1, 1].forEach(function (sg) { wheel(M, kind, sg, sg * (q.W / 2 - .135), q.WR, q.L / 2 - s); }); });
    return (geos[key] = M.build(34));
  }
  function mirrorGeometry(kind) { var key = kind + ':mir'; if (geos[key]) return geos[key]; var M = new Mesher(); sideMirrors(M, kind); return (geos[key] = M.build(34)); }
  function wheelGeometry(kind, sg) { var key = kind + ':wh' + sg; if (geos[key]) return geos[key]; var M = new Mesher(); wheel(M, kind, sg, 0, 0, 0); return (geos[key] = M.build(34)); }
  function boxes(L) { var M = new Mesher(); L.forEach(function (b) { M.box(b[0], b[1], b[2], b[3], b[4], b[5], CEN); }); return M.build(34); }

  // ───────── 바깥에서 쓰는 것 ─────────
  function kindOf(type) { return type === 'psuv' ? 'ioniq' : type === 'police' ? 'sonata' : null; }
  // 등: 켜지는 것만. 부르는 쪽이 visible·color 를 다룬다
  function lampMesh(kind, what, color) {
    var q = SP[kind], h = q.L / 2, P = q[what], two = function (x) { return x ? [x, -x] : [0]; };
    var L = two(P[0]).map(function (x) { return [P[2], P[3], .03, x, P[1], what === 'head' ? h - .012 : -h - .004]; });
    return new THREE.Mesh(boxes(L), new THREE.MeshBasicMaterial({ color: color }));
  }
  function blinker(kind, sg, front) { var q = SP[kind], P = front ? q.hazF : q.hazR, m = new THREE.Mesh(new THREE.BoxGeometry(.15, .055, .10), new THREE.MeshBasicMaterial({ color: 0xffa000 })); m.position.set(sg * P[0], P[1], front ? q.L / 2 - .075 : -q.L / 2 + .045); return m; }
  // 경광등 유리 둘 → {R, B}: 이름은 색, 자리는 LIVERY.barDriver 를 따른다
  function lin3(c) { return new THREE.Color(c).convertSRGBToLinear(); }   // 화면 출력이 sRGB 라 단색 재질은 미리 풀어 둔다(안 그러면 빨강이 분홍으로 뜬다)
  var LC = null;
  function lit() { return LC || (LC = { r0: lin3(BAR.red.off), r1: lin3(BAR.red.on), b0: lin3(BAR.blue.off), b1: lin3(BAR.blue.on) }); }
  function barLamps(kind) {
    var b = barAt(kind), dr = LIVERY.barDriver === 'red' ? 1 : -1, mk = function (c, sg) { var m = new THREE.Mesh(new THREE.BoxGeometry(.52, .10, .285), new THREE.MeshBasicMaterial({ color: lit()[c === 'red' ? 'r0' : 'b0'] })); m.position.set(sg * .352, b.y + .127, b.z); return m; };
    return { R: mk('red', dr), B: mk('blue', -dr), y: b.y, z: b.z };
  }
  // 서 있거나 AI 가 모는 순찰차 한 대: 그리기 3번(차체·바퀴 + 경광등 둘). userData.bar = {R, B}
  function build(kind) {
    var m = new THREE.Mesh(geometry(kind, true), material(kind)); m.castShadow = true; var b = barLamps(kind); m.add(b.R); m.add(b.B); m.userData.bar = b; m.userData.patrol = kind; return m;
  }
  function flash(bar, t, on) {   // 더블 플래시(vehicle.js 와 같은 박자)
    var p = t * 12 % 4, r = on && (p < 1 || (p >= 2 && p < 2.5)), b = on && ((p >= 1 && p < 2) || p >= 3); var C = lit(); (bar.R || bar.barR).material.color.copy(r ? C.r1 : C.r0); (bar.B || bar.barB).material.color.copy(b ? C.b1 : C.b0); return r ? 1 : b ? 2 : 0;
  }
  return { LIVERY: LIVERY, BAR: BAR, SPEC: SP, kindOf: kindOf, has: function (type) { return !!kindOf(type); }, geometry: geometry, wheelGeometry: wheelGeometry, mirrorGeometry: mirrorGeometry, material: material, build: build, lampMesh: lampMesh, blinker: blinker, barLamps: barLamps, flash: flash, barAt: barAt,
    lamps: function (type) { var k = kindOf(type), q = SP[k]; return { head: [q.head[0], q.head[1], q.L / 2 + .02], tail: [q.brk[0] || .66, q.brk[1], -q.L / 2 - .03] }; } };
})();
