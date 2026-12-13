// 차량 형상 v3: 옆면 실루엣(범퍼→후드→앞유리→지붕→뒷유리→트렁크) × 단면 곡선(바닥→로커→어깨→벨트→유리→지붕) 로프트.
// 정점 법선을 이웃 면으로 평균해 둥글게 음영이 진다. 필러·문 이음선·손잡이·LED 전조등·후미등 바·거울·번호판·바퀴(림)까지 전부 코드.
// 경찰차는 하단 청색 띠 + 황색 선, 「경찰 POLICE」 라벨·엠블럼은 vehicle.js 가 붙인다. 원점 = 차 중심 바닥, +z 앞, +x 왼쪽.
TG.GeoBuilder.prototype.wheel = function (cx, cy, cz, r, len, seg, color) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], base = this.n;
  for (var i = 0; i <= seg; i++) {
    var a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    this.pos.push(cx - len / 2, cy + ca * r, cz + sa * r); this.nor.push(0, ca, sa); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    this.pos.push(cx + len / 2, cy + ca * r, cz + sa * r); this.nor.push(0, ca, sa); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
  }
  for (var k = 0; k < seg; k++) { var b = base + k * 2; this.idx.push(b, b + 2, b + 3, b, b + 3, b + 1); }
  this.n += (seg + 1) * 2;
  var sides = [[-1, cx - len / 2], [1, cx + len / 2]];
  for (var s = 0; s < 2; s++) {
    var sx = sides[s][0], px = sides[s][1], cb = this.n;
    this.pos.push(px, cy, cz); this.nor.push(sx, 0, 0); this.uv.push(0, 0); this.col.push(col[0] * 0.7, col[1] * 0.7, col[2] * 0.7);
    for (var m = 0; m <= seg; m++) { var am = m / seg * Math.PI * 2; this.pos.push(px, cy + Math.cos(am) * r, cz + Math.sin(am) * r); this.nor.push(sx, 0, 0); this.uv.push(0, 0); this.col.push(col[0] * 0.7, col[1] * 0.7, col[2] * 0.7); }
    for (var q = 0; q < seg; q++) { if (sx > 0) this.idx.push(cb, cb + 1 + q, cb + 2 + q); else this.idx.push(cb, cb + 2 + q, cb + 1 + q); }
    this.n += seg + 2;
  }
};
// 🛞 타이어 = **속이 빈 고리**(v0.10.33). 종전에는 `wheel()`(양 옆이 막힌 원반)로만 그려서
//  림을 안쪽에 넣으면 아예 보이지 않았고, 보이게 하려고 타이어보다 **넓게** 내밀어야 했다
//  (실측: 타이어 폭 0.26 에 림 폭 0.28 — 양쪽으로 1cm 씩 튀어나왔다). 그래서 바퀴가 **납작한 스티커**로 보였다.
//  이제 옆면이 고리(annulus)라 림이 그 안에 **들어앉는다**. rIn 이 림이 앉는 자리다.
TG.GeoBuilder.prototype.tyre = function (cx, cy, cz, rOut, rIn, len, seg, cTread, cSide) {
  var t = [((cTread >> 16) & 255) / 255, ((cTread >> 8) & 255) / 255, (cTread & 255) / 255];
  var w = [((cSide >> 16) & 255) / 255, ((cSide >> 8) & 255) / 255, (cSide & 255) / 255];
  var x0 = cx - len / 2, x1 = cx + len / 2, i, a, ca, sa, base;
  // ① 바깥 둘레(트레드) — 법선 바깥
  base = this.n;
  for (i = 0; i <= seg; i++) {
    a = i / seg * Math.PI * 2; ca = Math.cos(a); sa = Math.sin(a);
    this.pos.push(x0, cy + ca * rOut, cz + sa * rOut); this.nor.push(0, ca, sa); this.uv.push(0, 0); this.col.push(t[0], t[1], t[2]);
    this.pos.push(x1, cy + ca * rOut, cz + sa * rOut); this.nor.push(0, ca, sa); this.uv.push(0, 0); this.col.push(t[0], t[1], t[2]);
  }
  for (i = 0; i < seg; i++) { var b1 = base + i * 2; this.idx.push(b1, b1 + 2, b1 + 3, b1, b1 + 3, b1 + 1); }
  this.n += (seg + 1) * 2;
  // ② 안쪽 둘레(비드) — 법선 안쪽(감김 반대)
  base = this.n;
  for (i = 0; i <= seg; i++) {
    a = i / seg * Math.PI * 2; ca = Math.cos(a); sa = Math.sin(a);
    this.pos.push(x0, cy + ca * rIn, cz + sa * rIn); this.nor.push(0, -ca, -sa); this.uv.push(0, 0); this.col.push(w[0] * 0.7, w[1] * 0.7, w[2] * 0.7);
    this.pos.push(x1, cy + ca * rIn, cz + sa * rIn); this.nor.push(0, -ca, -sa); this.uv.push(0, 0); this.col.push(w[0] * 0.7, w[1] * 0.7, w[2] * 0.7);
  }
  for (i = 0; i < seg; i++) { var b2 = base + i * 2; this.idx.push(b2, b2 + 3, b2 + 2, b2, b2 + 1, b2 + 3); }
  this.n += (seg + 1) * 2;
  // ③ 양 옆 고리면(사이드월)
  var sides = [[-1, x0], [1, x1]];
  for (var sIdx = 0; sIdx < 2; sIdx++) {
    var sx = sides[sIdx][0], px = sides[sIdx][1];
    base = this.n;
    for (i = 0; i <= seg; i++) {
      a = i / seg * Math.PI * 2; ca = Math.cos(a); sa = Math.sin(a);
      this.pos.push(px, cy + ca * rOut, cz + sa * rOut); this.nor.push(sx, 0, 0); this.uv.push(0, 0); this.col.push(w[0], w[1], w[2]);
      this.pos.push(px, cy + ca * rIn, cz + sa * rIn); this.nor.push(sx, 0, 0); this.uv.push(0, 0); this.col.push(w[0] * 0.82, w[1] * 0.82, w[2] * 0.82);
    }
    for (i = 0; i < seg; i++) {
      var b3 = base + i * 2;
      if (sx > 0) this.idx.push(b3, b3 + 2, b3 + 3, b3, b3 + 3, b3 + 1);
      else this.idx.push(b3, b3 + 3, b3 + 2, b3, b3 + 1, b3 + 3);
    }
    this.n += (seg + 1) * 2;
  }
};
// 정점별 법선을 주는 사각형(둥근 음영용). P: 점 4개, N: 법선 4개.
TG.GeoBuilder.prototype.quadN = function (P, N, color) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], base = this.n;
  for (var i = 0; i < 4; i++) { this.pos.push(P[i][0], P[i][1], P[i][2]); this.nor.push(N[i][0], N[i][1], N[i][2]); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
  this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  this.n += 4;
};
TG.GeoBuilder.prototype.tri = function (a, b, c, nrm, color) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], base = this.n, P = [a, b, c];
  for (var i = 0; i < 3; i++) { this.pos.push(P[i][0], P[i][1], P[i][2]); this.nor.push(nrm[0], nrm[1], nrm[2]); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
  this.idx.push(base, base + 1, base + 2);
  this.n += 3;
};

// (v0.10.185) 곡면 부품 — 오토바이·자전거·킥보드가 상자로만 만들어져 깍두기로 보이던 것(소유자 「너무 네모로만 표현」).
// 타원체: 중심 (cx,cy,cz) · 반지름 (rx,ry,rz) · pitch(+ 면 앞(+z)이 올라간다). 법선을 타원체 식으로 줘서 매끈하게 음영이 진다.
TG.GeoBuilder.prototype.ellip = function (cx, cy, cz, rx, ry, rz, seg, rings, color, pitch) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], base = this.n, cp = Math.cos(pitch || 0), sp = Math.sin(pitch || 0);
  for (var j = 0; j <= rings; j++) {
    var th = j / rings * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    for (var i = 0; i <= seg; i++) {
      var ph = i / seg * Math.PI * 2, ux = Math.cos(ph) * st, uy = ct, uz = Math.sin(ph) * st;
      var px = ux * rx, py = uy * ry, pz = uz * rz, nx = ux / rx, ny = uy / ry, nz = uz / rz, nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      this.pos.push(cx + px, cy + py * cp + pz * sp, cz - py * sp + pz * cp); this.nor.push(nx, ny * cp + nz * sp, -ny * sp + nz * cp); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    }
  }
  for (var j2 = 0; j2 < rings; j2++) for (var i2 = 0; i2 < seg; i2++) { var a = base + j2 * (seg + 1) + i2, b = a + seg + 1; this.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  this.n += (rings + 1) * (seg + 1);
};
// 관: 두 점 a → b 사이 원기둥(반지름 r0 → r1), 끝은 막는다. 프레임·포크·핸들·배기관·바퀴살.
TG.GeoBuilder.prototype.tube = function (a, b, r0, r1, seg, color) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
  var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || 1e-6; dx /= L; dy /= L; dz /= L;
  var ux, uy, uz; if (Math.abs(dy) < 0.9) { ux = -dz; uy = 0; uz = dx; } else { ux = 0; uy = dz; uz = -dy; }
  var ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
  var vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, base = this.n, i;
  for (i = 0; i <= seg; i++) {
    var ph = i / seg * Math.PI * 2, c = Math.cos(ph), sn = Math.sin(ph), nx = ux * c + vx * sn, ny = uy * c + vy * sn, nz = uz * c + vz * sn;
    this.pos.push(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0); this.nor.push(nx, ny, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    this.pos.push(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1); this.nor.push(nx, ny, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
  }
  for (i = 0; i < seg; i++) { var k = base + i * 2; this.idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  this.n += (seg + 1) * 2;
  for (var e = 0; e < 2; e++) {   // 마개
    var P = e ? b : a, R = e ? r1 : r0, sg = e ? 1 : -1, cb = this.n;
    this.pos.push(P[0], P[1], P[2]); this.nor.push(dx * sg, dy * sg, dz * sg); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    for (i = 0; i <= seg; i++) { var p2 = i / seg * Math.PI * 2, c2 = Math.cos(p2), s2 = Math.sin(p2); this.pos.push(P[0] + (ux * c2 + vx * s2) * R, P[1] + (uy * c2 + vy * s2) * R, P[2] + (uz * c2 + vz * s2) * R); this.nor.push(dx * sg, dy * sg, dz * sg); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
    for (i = 0; i < seg; i++) { if (e) this.idx.push(cb, cb + 1 + i, cb + 2 + i); else this.idx.push(cb, cb + 2 + i, cb + 1 + i); }
    this.n += seg + 2;
  }
};

// 둥근 모서리 상자(단면 둥근 사각형을 z 로 늘인다): 화물 상자의 긴 모서리를 둥글게 — 칼 같은 직육면체로 보이던 것(v0.10.185)
TG.GeoBuilder.prototype.rbox = function (cx, y0, y1, cz, w, d, rad, color) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], hw = w / 2, base = this.n, ring = [], i, k, CS = 4;
  var cxs = [[hw - rad, y1 - rad, 0], [-hw + rad, y1 - rad, 1], [-hw + rad, y0 + rad, 2], [hw - rad, y0 + rad, 3]];   // 모서리 중심(오른쪽 위부터 반시계)
  for (var c = 0; c < 4; c++) for (k = 0; k <= CS; k++) { var a = (c * CS + k) / (4 * CS) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a); ring.push([cxs[c][0] + nx * rad, cxs[c][1] + ny * rad, nx, ny]); }
  var z0 = cz - d / 2, z1 = cz + d / 2;
  for (i = 0; i < ring.length; i++) { var r0 = ring[i]; this.pos.push(r0[0], r0[1], z0); this.nor.push(r0[2], r0[3], 0); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); this.pos.push(r0[0], r0[1], z1); this.nor.push(r0[2], r0[3], 0); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
  for (i = 0; i < ring.length; i++) { var b = base + i * 2, b2 = base + ((i + 1) % ring.length) * 2; this.idx.push(b, b + 1, b2 + 1, b, b2 + 1, b2); }
  this.n += ring.length * 2;
  for (var e = 0; e < 2; e++) {   // 앞·뒤 면
    var zz = e ? z1 : z0, nz = e ? 1 : -1, cb = this.n; this.pos.push(cx, (y0 + y1) / 2, zz); this.nor.push(0, 0, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    for (i = 0; i < ring.length; i++) { this.pos.push(ring[i][0], ring[i][1], zz); this.nor.push(0, 0, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
    for (i = 0; i < ring.length; i++) { var nx2 = (i + 1) % ring.length; if (e) this.idx.push(cb, cb + 1 + i, cb + 1 + nx2); else this.idx.push(cb, cb + 1 + nx2, cb + 1 + i); }
    this.n += ring.length + 1;
  }
};

TG.vehmesh = (function () {
  var GLASS = 0x1b2530, DARK = 0x15171a, LOW = 0x22252a, LIGHT = 0xfff6d8, TAIL = 0xd41a1a, PLATE = 0xf4f4ec, RIM = 0xc0c4ca, CHROME = 0xd8dde3;
  var BLUE = 0x1a4fb0, YEL = 0xf3c418;
  // pts: [zFrac(+앞 … −뒤), y, glass(1)] — glass 가 붙은 점으로 끝나는 구간이 유리(앞유리·뒷유리)
  var TYPES = {
    sedan:  { w: 1.82, l: 4.65, belt: 0.92, wheelR: 0.33, taper: 0.05, pts: [[0.5, 0.40], [0.5, 0.60], [0.45, 0.72], [0.17, 0.82], [0.05, 1.36, 1], [-0.27, 1.40], [-0.40, 1.06, 1], [-0.5, 0.98], [-0.5, 0.40]] },
    hatch:  { w: 1.74, l: 4.05, belt: 0.92, wheelR: 0.31, taper: 0.05, pts: [[0.5, 0.40], [0.5, 0.62], [0.42, 0.74], [0.19, 0.84], [0.04, 1.40, 1], [-0.37, 1.45], [-0.47, 1.04, 1], [-0.5, 0.96], [-0.5, 0.40]] },
    suv:    { w: 1.92, l: 4.75, belt: 1.08, wheelR: 0.37, taper: 0.04, pts: [[0.5, 0.44], [0.5, 0.84], [0.43, 0.98], [0.17, 1.06], [0.06, 1.72, 1], [-0.40, 1.76], [-0.48, 1.22, 1], [-0.5, 1.10], [-0.5, 0.44]] },
    van:    { w: 1.98, l: 5.10, belt: 1.12, glassTop: 1.75, wheelR: 0.35, pts: [[0.5, 0.44], [0.5, 0.92], [0.45, 1.02], [0.34, 1.96, 1], [-0.47, 2.02], [-0.5, 1.92], [-0.5, 0.44]] },
    truck:  { w: 2.15, l: 6.4, belt: 1.15, glassTop: 2.0, wheelR: 0.42, cargo: true, pts: [[0.5, 0.50], [0.5, 1.12], [0.47, 1.28], [0.40, 2.35, 1], [0.17, 2.42], [0.15, 1.0], [0.15, 0.50]] },
    pickup: { w: 1.90, l: 5.25, belt: 1.00, wheelR: 0.38, taper: 0.04, pts: [[0.5, 0.45], [0.5, 0.86], [0.44, 0.98], [0.24, 1.06], [0.12, 1.74, 1], [-0.08, 1.78], [-0.12, 1.06, 1], [-0.5, 1.06], [-0.5, 0.45]] },   // 화물 번호판 픽업(개방형 적재함). 실존 차명은 쓰지 않는다
    bus:    { w: 2.45, l: 11.0, belt: 1.30, glassTop: 2.45, wheelR: 0.48, bus: true, pts: [[0.5, 0.45], [0.5, 1.30], [0.49, 2.95], [0.46, 3.18], [-0.46, 3.22], [-0.5, 3.0], [-0.5, 0.45]] },
    // 🚑🚒🛻 현장에 오는 차들(v0.10.21) — 구급차(승합 기반 박스 차체) · 소방차(화물 기반) · 견인차(픽업 기반 + 붐).
    //  emer:true 면 지붕에 경광등 바가 서고, 그 램프는 traffic 이 깜빡인다. 제조사·소방서 표지는 그리지 않는다.
    amb:    { w: 2.02, l: 5.60, belt: 1.12, glassTop: 1.82, wheelR: 0.36, emer: true, pts: [[0.5, 0.44], [0.5, 0.96], [0.46, 1.06], [0.40, 2.16, 1], [-0.47, 2.22], [-0.5, 2.10], [-0.5, 0.44]] },
    fire:   { w: 2.30, l: 7.20, belt: 1.18, glassTop: 2.10, wheelR: 0.44, cargo: true, emer: true, pts: [[0.5, 0.52], [0.5, 1.16], [0.47, 1.34], [0.42, 2.45, 1], [0.10, 2.52], [0.08, 1.30], [0.08, 0.52]] },
    tow:    { w: 1.96, l: 5.90, belt: 1.02, wheelR: 0.39, taper: 0.04, tow: true, emer: true, pts: [[0.5, 0.46], [0.5, 0.90], [0.44, 1.02], [0.24, 1.10], [0.12, 1.86, 1], [-0.08, 1.90], [-0.12, 1.10, 1], [-0.5, 1.10], [-0.5, 0.46]] },
    // 순찰 세단(중형): 낮은 후드·패스트백 지붕·짧은 데크(참고 사진의 실루엣), 전폭 후미등 바
    police: { w: 1.86, l: 4.85, belt: 0.92, wheelR: 0.34, police: true, detail: true, taper: 0.06, roofScale: 0.85, tailBar: true,
              pts: [[0.5, 0.36], [0.5, 0.50], [0.49, 0.62], [0.46, 0.70], [0.40, 0.75], [0.28, 0.80], [0.16, 0.84], [0.10, 0.86], [0.02, 1.20, 1], [-0.07, 1.34, 1], [-0.14, 1.40], [-0.24, 1.41], [-0.33, 1.34], [-0.41, 1.16, 1], [-0.46, 1.02, 1], [-0.49, 0.95], [-0.5, 0.86], [-0.5, 0.36]] },
    // 순찰 전기 SUV: 각진 크로스오버(짧은 오버행·수평 벨트·평평한 지붕), 픽셀 LED 바
    psuv:   { w: 1.89, l: 4.65, belt: 1.02, wheelR: 0.36, wb: 3.0, police: true, detail: true, taper: 0.03, roofScale: 0.90, pixel: true, tailBar: true,
              pts: [[0.5, 0.42], [0.5, 0.60], [0.49, 0.78], [0.46, 0.88], [0.40, 0.94], [0.24, 0.98], [0.14, 1.00], [0.02, 1.52, 1], [-0.10, 1.62], [-0.32, 1.64], [-0.42, 1.48, 1], [-0.47, 1.30, 1], [-0.5, 1.10], [-0.5, 0.42]] },
    // 순찰 수소 SUV: 전기 SUV 보다 지붕이 둥글고 뒤가 길다(픽셀 LED 는 쓰지 않는다)
    phsuv:  { w: 1.87, l: 4.67, belt: 1.00, wheelR: 0.35, wb: 2.79, police: true, detail: true, taper: 0.05, roofScale: 0.88, tailBar: true,
              pts: [[0.5, 0.42], [0.5, 0.62], [0.48, 0.80], [0.44, 0.90], [0.36, 0.96], [0.22, 1.00], [0.12, 1.03], [0.01, 1.50, 1], [-0.12, 1.58], [-0.30, 1.58], [-0.42, 1.44, 1], [-0.47, 1.10], [-0.5, 0.92], [-0.5, 0.42]] },
    // 순찰 준대형 세단: 중형과 플래그십 사이 — 보닛이 길고 지붕선이 완만하다
    pgsedan:{ w: 1.89, l: 4.99, belt: 0.94, wheelR: 0.35, wb: 2.9, police: true, detail: true, taper: 0.065, roofScale: 0.85, tailBar: true,
              pts: [[0.5, 0.37], [0.5, 0.51], [0.49, 0.64], [0.465, 0.72], [0.41, 0.77], [0.29, 0.82], [0.18, 0.86], [0.11, 0.89], [0.025, 1.21, 1], [-0.065, 1.35, 1], [-0.14, 1.41], [-0.245, 1.44], [-0.40, 1.40], [-0.47, 1.16], [-0.5, 0.96], [-0.5, 0.37]] },
    // 순찰 대형 세단(플래그십): 긴 후드·완만한 패스트백·큰 그릴·2단 전조등
    pflag:  { w: 1.92, l: 5.05, belt: 0.96, wheelR: 0.36, police: true, detail: true, taper: 0.07, roofScale: 0.84, twoTier: true,
              pts: [[0.5, 0.38], [0.5, 0.52], [0.495, 0.66], [0.47, 0.74], [0.42, 0.79], [0.30, 0.84], [0.19, 0.88], [0.12, 0.91], [0.03, 1.22, 1], [-0.06, 1.36, 1], [-0.14, 1.42], [-0.24, 1.43], [-0.32, 1.38], [-0.40, 1.22, 1], [-0.45, 1.06, 1], [-0.49, 0.98], [-0.5, 0.90], [-0.5, 0.38]] },
  };
  var cache = {};
  function lighten(hex, f) {
    var r = Math.min(255, ((hex >> 16) & 255) * f), g = Math.min(255, ((hex >> 8) & 255) * f), b = Math.min(255, (hex & 255) * f);
    return (r << 16) | (g << 8) | b;
  }
  function norm3(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }

  // 옆면 실루엣 → 윗선 함수 top(z) 와 유리 구간 판정. 같은 z 의 점들은 수직면(앞·뒤 캡)으로 처리한다.
  function profile(T) {
    var l = T.l, env = [];
    T.pts.forEach(function (p) {
      var q = { z: p[0] * l, y: p[1], glass: !!p[2] };
      if (env.length && Math.abs(env[env.length - 1].z - q.z) < 1e-6) { env[env.length - 1].y = Math.max(env[env.length - 1].y, q.y); env[env.length - 1].glass = env[env.length - 1].glass || q.glass; }
      else env.push(q);
    });
    function seg(z) { for (var i = 0; i < env.length - 1; i++) if (z <= env[i].z + 1e-9 && z >= env[i + 1].z - 1e-9) return i; return z > env[0].z ? 0 : env.length - 2; }
    function topRaw(z) { var i = seg(z), a = env[i], b = env[i + 1], t = (a.z - b.z) < 1e-9 ? 0 : (a.z - z) / (a.z - b.z); return a.y + (b.y - a.y) * t; }
    // (v0.10.185) 윗선을 **부드럽게** — 꼭짓점 9개를 직선으로만 이으면 후드·앞유리·지붕·트렁크 사이가 칼같이 꺾여 깍두기로 보인다(소유자 「너무 네모로만 표현」).
    //  삼각 가중 평균(반경 R m)으로 꺾이는 곳만 둥글게 한다. 앞뒤 끝은 값을 그대로 늘려(가장자리 복제) 범퍼 높이가 안 변한다.
    //  화물 상자(truck·fire)는 칼 모서리가 맞다 — T.smooth=0. 유리 구간 판정(glassAt)은 원래 직선 구간 그대로 쓴다.
    var SR = T.smooth !== undefined ? T.smooth : ((T.bus || T.van || T.amb) ? 0.30 : T.cargo ? 0 : 0.42);
    var zTop = env[0].z, zBot = env[env.length - 1].z;
    function top(z) {
      if (!SR) return topRaw(z);
      var sum = 0, wt = 0, N = 8;
      for (var k = -N; k <= N; k++) { var zz = Math.min(zTop, Math.max(zBot, z + SR * k / N)), w = 1 - Math.abs(k) / (N + 1); sum += topRaw(zz) * w; wt += w; }
      return sum / wt;
    }
    function glassAt(z) { var i = seg(z); return env[i + 1].glass && (env[i].y > T.belt || env[i + 1].y > T.belt); }
    var zs = [];
    for (var i = 0; i < env.length - 1; i++) {
      var a = env[i].z, b = env[i + 1].z, n = Math.max(1, Math.ceil((a - b) / (SR ? 0.15 : 0.22)));
      for (var k = 0; k < n; k++) zs.push(a + (b - a) * k / n);
    }
    zs.push(env[env.length - 1].z);
    return { top: top, glassAt: glassAt, zs: zs, zf: env[0].z, zr: env[env.length - 1].z, wsBase: null, env: env };
  }
  // 단면(오른쪽 반) 13점. 색은 점 k→k+1 띠(12개).
  // 🚗 축 자리(v0.10.35) — 바퀴를 그리는 곳(wheels)과 휠하우스를 파는 곳(section)이 **같은 값**을 봐야 한다.
  //  둘이 따로 계산하면 아치와 바퀴가 어긋난다. 축거가 정해진 차(T.wb)는 그 값을 쓴다(플레이어 차 vehicle.js 와 같은 규칙).
  function axleZs(T) {
    var l = T.l;
    if (T.bus) return [l * 0.33, -l * 0.30];
    if (T.cargo) return [l * 0.33, -l * 0.12, -l * 0.34];
    if (T.wb) return [T.wb / 2, -T.wb / 2];
    return [l * 0.31, -l * 0.31];
  }
  // 그 z 에서 휠하우스 천장 높이(없으면 0). 반지름은 타이어보다 14% 크다 — 바퀴가 아치에 닿지 않고 틈이 보여야 한다.
  function archAt(T, z) {
    if (T.two || T.noArch || !T.wheelR) return 0;
    var r = T.wheelR, ar = r * 1.14, top = 0;
    axleZs(T).forEach(function (az) {
      var dz = z - az;
      if (Math.abs(dz) < ar) { var y = r + Math.sqrt(ar * ar - dz * dz); if (y > top) top = y; }
    });
    return top ? Math.min(top, T.belt - 0.10) : 0;   // 옆판이 벨트라인 아래로 조금은 남게
  }
  function section(T, z, top, glassSeg, color) {
    var w = T.w, l = T.l, belt = T.belt, bottom = 0.30, taper = T.taper || 0, rs = (T.roofScale || 0.86) / 0.86, glassTop = T.glassTop || 99;
    var u = Math.abs(z) / (l / 2), hw = w / 2 * (1 - taper * u * u * u);
    var eRad = (T.bus || T.cargo) ? 0.45 : 0.75, endR = Math.max(0, (Math.abs(z) - (l / 2 - eRad)) / eRad); hw *= 1 - ((T.bus || T.cargo) ? 0.32 : 0.42) * endR * endR;   // 앞뒤 모서리 둥글림(v0.10.185: 승용은 더 크게 — 코가 뭉툭한 상자로 보이던 것)
    var gh = top > belt + 0.16, P = [];   // (v0.10.185) 0.06 → 0.16: 윗선을 다듬자 트렁크(벨트+0.06 바로 위)가 단면 모양을 오가며 점 순서가 뒤집혀 뒤에 가시 조각이 돋았다
    function A(x, y) { P.push([x, y]); }
    A(0, bottom); A(hw * 0.82, bottom); A(hw * 0.96, bottom + 0.09);
    A(hw, Math.min(belt - 0.52, top - 0.03)); A(hw, Math.min(belt - 0.30, top - 0.02)); A(hw, Math.min(belt - 0.27, top - 0.015)); A(hw * 0.995, Math.min(belt - 0.02, top - 0.01));
    if (gh) { var g3 = Math.max(belt + 0.08, Math.min(glassTop, top - 0.07)), g4 = Math.max(g3 + 0.005, top - 0.06), g5 = Math.max(g4 + 0.004, top - 0.012); A(hw * 0.97, belt + 0.02); A(hw * 0.90 * rs, belt + 0.07); A(hw * 0.87 * rs, g3); A(hw * 0.83 * rs, g4); A(hw * 0.60 * rs, g5); A(0, Math.max(g5 + 0.002, top)); }
    else { A(hw * 0.99, top - 0.045); A(hw * 0.97, top - 0.03); A(hw * 0.92, top - 0.02); A(hw * 0.80, top - 0.008); A(hw * 0.45, top + 0.010); A(0, top + 0.016); }
    // 🛞 휠하우스(v0.10.35) — 종전에는 차체 아랫단이 바퀴 위를 **일자로 덮어** 바퀴가 옆판에 붙인 스티커처럼 보였다.
    //  바퀴 자리에서 아랫단 점(바닥~옆판 아래, 0~5번)을 아치 곡선까지 들어 올린다. 덧붙이는 판이 아니라 **차체 자체가 파인다.**
    //  들린 점끼리는 면적이 0 이 되어 저절로 사라지고, 바닥 면(0→1, 어두운색)이 아치 천장이 된다.
    var archY = archAt(T, z);
    if (archY > 0) for (var ak = 0; ak <= 5; ak++) if (P[ak][1] < archY) P[ak][1] = archY;
    var side = color, roof = lighten(color, 1.04), pol = !!T.police, bodyAbove = !!T.glassTop;
    var C = [DARK, LOW, side, side, side, side, side,   // 경찰 도색은 데칼(vehicle.js)이 맡는다 — 로프트는 흰 차체
             gh ? GLASS : side, gh ? GLASS : side, gh ? (bodyAbove ? roof : GLASS) : roof, gh ? (glassSeg ? GLASS : roof) : roof, gh ? (glassSeg ? GLASS : roof) : roof];
    return { P: P, C: C };
  }

  // gb 에 차체를 그린다.
  function body(gb, T, color, opts) {
    opts = opts || {};
    var w = T.w, l = T.l, belt = T.belt, pr = profile(T), zs = pr.zs.slice(), K = 13;
    // 아치 둘레에 단면을 더 넣는다 — 0.22m 간격 그대로면 아치가 **계단 세 칸**으로 보인다
    if (!T.two && !T.noArch && T.wheelR) {
      var arR = T.wheelR * 1.14, zf0 = zs[0], zr0 = zs[zs.length - 1];
      axleZs(T).forEach(function (az) {
        for (var ai = -6; ai <= 6; ai++) { var zz = az + arR * ai / 6; if (zz < zf0 - 0.02 && zz > zr0 + 0.02) zs.push(zz); }
      });
      zs.sort(function (a, b) { return b - a; });
      zs = zs.filter(function (v, i) { return i === 0 || Math.abs(v - zs[i - 1]) > 0.012; });
    }
    var M = zs.length;
    var S = [], SC = [];
    for (var s = 0; s < M; s++) { var sec = section(T, zs[s], pr.top(zs[s]), pr.glassAt(zs[s]), color); S.push(sec.P); SC.push(sec.C); }
    // 정점 배열 V[side][s][k] 와 법선
    function V(side, s, k) { var p = S[s][k]; return [side * p[0], p[1], zs[s]]; }
    function N(side, s, k) {
      var k0 = Math.max(0, k - 1), k1 = Math.min(K - 1, k + 1), s0 = Math.max(0, s - 1), s1 = Math.min(M - 1, s + 1);
      var dK = sub(V(side, s, k1), V(side, s, k0)), dS = sub(V(side, s1, k), V(side, s0, k));
      var n = norm3(cross(dK, dS));
      var out = [side * (k === 0 ? 0 : 1), k >= K - 3 ? 1 : (k <= 1 ? -1 : 0.2), 0];
      if (n[0] * out[0] + n[1] * out[1] < 0) n = [-n[0], -n[1], -n[2]];
      if (k === 0) n = [0, -1, 0]; if (k === K - 1) n = [0, 1, 0];
      return n;
    }
    for (var side = -1; side <= 1; side += 2) {
      for (var s2 = 0; s2 < M - 1; s2++) for (var k = 0; k < K - 1; k++) {
        var a = V(side, s2, k), b = V(side, s2, k + 1), c = V(side, s2 + 1, k + 1), d = V(side, s2 + 1, k);
        var na = N(side, s2, k), nb = N(side, s2, k + 1), nc = N(side, s2 + 1, k + 1), nd = N(side, s2 + 1, k);
        var col = SC[s2][k];
        if (opts.noGlass ? col === GLASS : (opts.onlyGlass && col !== GLASS)) continue;   // 유리를 따로(반투명) 그릴 때
        var g = cross(sub(b, a), sub(c, a)), avg = [na[0] + nc[0], na[1] + nc[1], na[2] + nc[2]];
        if (g[0] * avg[0] + g[1] * avg[1] + g[2] * avg[2] < 0) gb.quadN([a, d, c, b], [na, nd, nc, nb], col); else gb.quadN([a, b, c, d], [na, nb, nc, nd], col);
      }
    }
    if (opts.onlyGlass) return;
    // 앞·뒤 캡(부채꼴): 아래쪽은 범퍼(어두움)
    [[0, 1], [M - 1, -1]].forEach(function (cap) {
      var s3 = cap[0], nz = cap[1], zc = zs[s3], top = pr.top(zc), ctr = [0, (0.30 + top) / 2, zc], nrm = [0, 0, nz];
      var ring = [];
      for (var k2 = 0; k2 < K; k2++) ring.push(V(1, s3, k2));
      for (var k3 = K - 2; k3 >= 0; k3--) ring.push(V(-1, s3, k3));
      for (var i = 0; i < ring.length - 1; i++) {
        var kk = i < K ? i : (2 * K - 2 - i), colc = kk <= 2 ? LOW : (kk <= 4 && T.police ? (kk === 3 ? BLUE : YEL) : color);
        if (nz > 0) gb.tri(ctr, ring[i + 1], ring[i], nrm, colc); else gb.tri(ctr, ring[i], ring[i + 1], nrm, colc);
      }
    });
    var zf = pr.zf, zr = pr.zr, topF = pr.top(zf), topR = pr.top(zr), hwF = S[0][3][0], hwR = S[M - 1][3][0];
    // 필러(앞유리 옆·B·뒷유리 옆) — 유리 띠 위에 얹는 어두운 띠
    var env = pr.env, ws = null, rw = null;
    for (var e = 0; e < env.length - 1; e++) { if (env[e + 1].glass && env[e].z > 0 && !ws) ws = [env[e], env[e + 1]]; if (env[e + 1].glass && env[e].z < 0) rw = [env[e], env[e + 1]]; }
    function pillar(pa, pb, tint) {
      // 상자 5개로 쌓으면 계단이 그대로 드러난다(2026-12-12 소유자 「차량이 깍두기」) — 유리를 따로 그리든 안 그리든 매끈한 빔 하나로 긋는다
      if (true) {
        var sa = section(T, pa.z, pr.top(pa.z), true, color).P, sbp = section(T, pb.z, pr.top(pb.z), true, color).P;
        var xa = Math.max(sa[8][0], sa[10][0]) + 0.005, xb = Math.max(sbp[8][0], sbp[10][0]) + 0.005;
        slantBeam(gb, xa, pa.y, pa.z, xb, pb.y, pb.z, 0.07, 0.10, tint); slantBeam(gb, -xa, pa.y, pa.z, -xb, pb.y, pb.z, 0.07, 0.10, tint);
        return;
      }
      var n = 5;
      for (var i = 0; i < n; i++) {
        var t = (i + 0.5) / n, z = pa.z + (pb.z - pa.z) * t, y = pa.y + (pb.y - pa.y) * t;
        var secP = section(T, z, pr.top(z), true, color).P, x = Math.max(secP[8][0], secP[10][0]) + 0.005;
        var hgt = Math.abs(pb.y - pa.y) / n + 0.05;
        gb.box(x, y, z, 0.07, hgt, Math.abs(pb.z - pa.z) / n + 0.02, tint, {}); gb.box(-x, y, z, 0.07, hgt, Math.abs(pb.z - pa.z) / n + 0.02, tint, {});
      }
    }
    if (ws && !T.bus && !T.cargo) pillar({ z: ws[0].z, y: belt + 0.05 }, { z: ws[1].z, y: pr.top(ws[1].z) - 0.06 }, DARK);
    if (rw && !T.bus && !T.cargo && !T.van) pillar({ z: rw[0].z, y: pr.top(rw[0].z) - 0.06 }, { z: rw[1].z, y: belt + 0.05 }, DARK);
    if (!T.bus && !T.cargo && ws) {   // B 필러
      var zb = -l * 0.03, tb = pr.top(zb), sb = section(T, zb, tb, false, color).P, xb = sb[8][0] + 0.004;
      gb.box(xb, (belt + tb) / 2, zb, 0.05, tb - belt - 0.10, 0.10, DARK, {}); gb.box(-xb, (belt + tb) / 2, zb, 0.05, tb - belt - 0.10, 0.10, DARK, {});
    }
    // 바닥
    gb.quad([-w / 2 * 0.82, 0.30, zf], [-w / 2 * 0.82, 0.30, zr], [w / 2 * 0.82, 0.30, zr], [w / 2 * 0.82, 0.30, zf], [0, -1, 0], DARK, null);
    // 휠하우스 안벽 — 아치를 파면 차 속이 뚫려 **반대편이 비쳐 보인다.** 어두운 판으로 막는다(유리 차는 아래 실내 상자가 막아 준다)
    if (!opts.noGlass && !T.two && !T.noArch && T.wheelR) {
      var wr = T.wheelR, wh2 = Math.min(wr * 2.14, belt - 0.10);
      axleZs(T).forEach(function (az) {
        if (az > zf - 0.05 || az < zr + 0.05) return;
        for (var ws2 = -1; ws2 <= 1; ws2 += 2) gb.box(ws2 * (w / 2 - 0.33), (0.30 + wh2) / 2, az, 0.04, wh2 - 0.30, wr * 2.3, DARK, {});
      });
    }
    // 유리를 반투명으로 그릴 때는 속이 비어 보이지 않게 실내(바닥판·대시보드·좌석 등받이)를 넣는다 — 창 너머로 땅이 보이면 안 된다
    if (opts.noGlass) {
      var cab = layout(T);
      // ⚠ 이 상자는 **객실 안(앞유리 밑 ~ 뒷유리 밑)** 에만 둔다. 종전에는 차 길이의 86% 를 차지해
      //  **보닛·트렁크를 뚫고 나와** 짙은 회색 판으로 보였다(v0.10.35 실측: 상자 윗면 0.90m · 보닛 0.72~0.82m).
      var cz1 = ws ? ws[0].z - 0.15 : zf - 0.15, cz0 = rw ? rw[1].z + 0.04 : zr + 0.15;   // 뒷유리가 없는 차(승합·구급)는 뒤끝까지 — 그 차들은 뒤가 높아 뚫고 나오지 않는다
      if (cz1 > cz0) gb.box(0, (0.34 + belt - 0.02) / 2, (cz1 + cz0) / 2, w * 0.86, belt - 0.36, cz1 - cz0, 0x24272d, {});
      gb.box(0, belt + 0.05, cab.wsBase - 0.30, w * 0.84, 0.10, 0.45, 0x1c1e22, {});
      // (v0.10.185) 속이 뚫려 보이던 것을 메운다(소유자 「자동차 이미지도 완성이 안된 것 같아 속이 뚫려 보이고 엉성」)
      //  ① 지붕 안쪽 천장 ② 뒷좌석 ③ 뒷유리 밑 선반 ④ 앞좌석을 둥글게(머리받침 포함) — 창 너머로 반대편 길이 비치거나 상자 좌석이 보이지 않게
      var rzTop = ws ? ws[1].z : zf * 0.2, rzBot = rw ? rw[0].z : zr * 0.3;
      if (rzTop - rzBot > 0.2) gb.box(0, pr.top((rzTop + rzBot) / 2) - 0.09, (rzTop + rzBot) / 2, w * 0.80, 0.035, rzTop - rzBot, 0x3a3e44, {});
      function seatTopAt(zz, want) { return Math.min(want, pr.top(zz) - 0.13); }   // 지붕 아래에 머물게 — 머리받침이 지붕을 뚫고 나왔다
      if (rw && !T.van && !T.amb) {
        var rzb = rw[0].z + 0.10, rtp = seatTopAt(rzb, belt + 0.64), rcy = (belt + 0.12 + rtp) / 2;
        gb.ellip(0, belt + 0.10, rzb + 0.24, w * 0.36, 0.14, 0.26, 14, 8, 0x2a2d33, 0.08);                  // 뒷좌석 앉는 면
        gb.ellip(0, rcy, rzb, w * 0.36, Math.max(0.12, (rtp - belt - 0.12) / 2), 0.085, 14, 8, 0x2c3037, 0);     // 뒷좌석 등받이
        gb.box(0, belt + 0.02, (rw[1].z + zr) / 2 + 0.05, w * 0.80, 0.04, Math.max(0.1, rw[1].z - zr - 0.1), 0x1a1c20, {});   // 뒷유리 밑 선반
      }
      for (var sb2 = -1; sb2 <= 1; sb2 += 2) {
        var fz = cab.eye.z - 0.36, ftp = seatTopAt(fz, belt + 0.66);
        gb.ellip(sb2 * 0.38, belt + 0.14, cab.eye.z - 0.18, 0.24, 0.12, 0.30, 12, 8, 0x2a2d33, 0.08);     // 앉는 면
        gb.ellip(sb2 * 0.38, (belt + 0.10 + ftp - 0.10) / 2, fz, 0.24, Math.max(0.12, (ftp - 0.10 - belt - 0.10) / 2), 0.075, 12, 8, 0x2c3038, 0);       // 등받이
        gb.ellip(sb2 * 0.38, ftp - 0.05, fz, 0.085, 0.07, 0.06, 10, 6, 0x34383f, 0);                       // 머리받침
      }
    }
    // 화물칸(트럭)
    if (T.cargo) {
      var cgz = (0.13 * l + (-0.5 * l)) / 2, cgd = 0.63 * l, cgc = lighten(color, 0.9);
      gb.rbox(0, 0.45, 3.05, cgz, w, cgd, 0.20, cgc);                                          // 둥근 모서리 화물 상자
      for (var rb = 0; rb < 7; rb++) { var rz = cgz - cgd / 2 + 0.35 + rb * (cgd - 0.7) / 6; for (var rs2 = -1; rs2 <= 1; rs2 += 2) gb.box(rs2 * (w / 2 + 0.004), 1.75, rz, 0.012, 2.1, 0.07, lighten(color, 0.72), {}); }   // 옆판 보강 줄
      gb.box(0, 0.50, cgz - cgd / 2 - 0.02, w * 0.96, 0.14, 0.10, 0x2a2d32, {});                // 뒤 범퍼
      for (var tl = -1; tl <= 1; tl += 2) { gb.box(tl * (w / 2 - 0.20), 0.82, cgz - cgd / 2 - 0.012, 0.16, 0.22, 0.02, TAIL, { sidesOnly: true }); gb.box(tl * (w / 2 - 0.20), 1.12, cgz - cgd / 2 - 0.012, 0.16, 0.06, 0.02, 0xe0a020, { sidesOnly: true }); }   // 뒷등
      gb.box(0, 0.42, 0.13 * l + 0.4, w * 0.9, 0.16, 0.6, DARK, {});
    }
    // 전조등·그릴·범퍼(앞)
    var hy = Math.min(topF - 0.10, belt - 0.22), gz = zf + 0.012;
    if (T.pixel) {   // 픽셀 LED: 전폭 얇은 바 + 픽셀 블록
      gb.box(0, topF - 0.08, gz, hwF * 1.7, 0.035, 0.03, LIGHT, { sidesOnly: true });
      for (var px = -3; px <= 3; px++) gb.box(px * hwF * 0.24, topF - 0.14, gz, hwF * 0.16, 0.05, 0.03, LIGHT, { sidesOnly: true });
    } else if (T.twoTier) {
      for (var sd0 = -1; sd0 <= 1; sd0 += 2) { gb.box(sd0 * hwF * 0.68, hy + 0.08, gz, hwF * 0.5, 0.045, 0.03, LIGHT, { sidesOnly: true }); gb.box(sd0 * hwF * 0.68, hy - 0.04, gz, hwF * 0.5, 0.045, 0.03, LIGHT, { sidesOnly: true }); }
      gb.box(0, hy - 0.02, gz, hwF * 0.9, 0.34, 0.03, 0x111316, { sidesOnly: true });
      for (var gl = 0; gl < 6; gl++) gb.box(0, hy - 0.16 + gl * 0.055, gz + 0.008, hwF * 0.86, 0.018, 0.02, CHROME, { sidesOnly: true });
    } else {
      for (var sd = -1; sd <= 1; sd += 2) {
        gb.box(sd * hwF * 0.64, hy + 0.02, gz, hwF * 0.56, 0.12, 0.03, LIGHT, { sidesOnly: true });
        if (T.detail) gb.box(sd * hwF * 0.64, hy + 0.10, gz + 0.006, hwF * 0.56, 0.025, 0.02, 0xffffff, { sidesOnly: true });
      }
      gb.box(0, hy - 0.05, gz, hwF * 0.62, 0.20, 0.03, 0x111316, { sidesOnly: true });
    }
    gb.box(0, 0.30 + 0.13, gz, hwF * 1.5, 0.12, 0.03, 0x1a1c20, { sidesOnly: true });                    // 아래 흡기구
    gb.box(0, 0.30 + 0.27, gz + 0.01, 0.50, 0.11, 0.02, PLATE, { sidesOnly: true });                      // 번호판(앞)
    // 후미등(뒤): 전폭 바 또는 좌우 블록, 번호판, 머플러
    var ty = Math.min(topR - 0.12, belt - 0.15), rz = zr - 0.012;
    if (T.tailBar) {
      gb.box(0, ty, rz, hwR * 1.8, 0.05, 0.03, TAIL, { sidesOnly: true });
      for (var sd2 = -1; sd2 <= 1; sd2 += 2) gb.box(sd2 * hwR * 0.74, ty - 0.06, rz, hwR * 0.4, 0.10, 0.03, TAIL, { sidesOnly: true });
    } else {
      for (var sd3 = -1; sd3 <= 1; sd3 += 2) gb.box(sd3 * hwR * 0.66, ty, rz, hwR * 0.5, 0.13, 0.03, TAIL, { sidesOnly: true });
    }
    gb.box(0, 0.30 + 0.27, rz - 0.01, 0.50, 0.11, 0.02, PLATE, { sidesOnly: true });
    gb.box(0, 0.30 + 0.12, rz, hwR * 1.5, 0.10, 0.03, 0x1a1c20, { sidesOnly: true });
    if (T.detail) for (var sd4 = -1; sd4 <= 1; sd4 += 2) gb.box(sd4 * hwR * 0.62, 0.30 + 0.12, rz - 0.02, 0.15, 0.07, 0.05, CHROME, { sidesOnly: true });
    // 사이드미러(앞유리 밑단 옆): 하우징 + 어두운 거울면
    if (ws) {
      var mz = ws[0].z + 0.10, my = belt + 0.11, mx = section(T, mz, pr.top(mz), false, color).P[6][0];
      for (var sm = -1; sm <= 1; sm += 2) { gb.box(sm * (mx + 0.11), my, mz, 0.24, 0.11, 0.15, color, {}); gb.box(sm * (mx + 0.11), my, mz - 0.078, 0.20, 0.09, 0.01, GLASS, { sidesOnly: true }); }
    }
    // 문 이음선·손잡이·안테나(승용)
    if (!T.bus && !T.cargo && !T.van) {
      [l * 0.12, -l * 0.03, -l * 0.24].forEach(function (zsm, idx) {
        if (idx === 1) return;
        var sx = section(T, zsm, pr.top(zsm), false, color).P[5][0] + 0.004;
        gb.box(sx, (0.40 + belt) / 2, zsm, 0.008, belt - 0.42, 0.014, 0x2a2e33, {}); gb.box(-sx, (0.40 + belt) / 2, zsm, 0.008, belt - 0.42, 0.014, 0x2a2e33, {});
      });
      [l * 0.06, -l * 0.19].forEach(function (zh) {
        var sx2 = section(T, zh, pr.top(zh), false, color).P[6][0] + 0.006;
        gb.box(sx2, belt - 0.16, zh, 0.02, 0.028, 0.16, T.detail ? CHROME : lighten(color, 0.85), {}); gb.box(-sx2, belt - 0.16, zh, 0.02, 0.028, 0.16, T.detail ? CHROME : lighten(color, 0.85), {});
      });
      var rz2 = -l * 0.30, rt = pr.top(rz2);
      if (rt > belt + 0.2) gb.box(0, rt + 0.03, rz2, 0.06, 0.06, 0.22, DARK, {});    // 샤크핀 안테나
    }
    // 경찰차: 경광등 받침(지붕 최고점)
    if (T.police || T.emer) { var rY = roofY(T); gb.box(0, rY + 0.03, -l * 0.04, 1.05, 0.06, 0.36, 0x2b2f35, {}); }
    // 견인차: 뒤쪽 붐(기둥 + 팔) — 소유자 현장 자료의 견인 절차와 같은 장비다
    if (T.tow) {
      gb.box(0, 1.55, -l * 0.10, 0.22, 0.9, 0.22, 0x3a4149, {});
      gb.box(0, 1.92, -l * 0.28, 0.18, 0.18, l * 0.44, 0x6b7480, {});
    }
    // 버스: 앞 행선판 + 문
    if (T.bus) {
      gb.box(0, 2.65, zf + 0.03, w * 0.7, 0.4, 0.04, 0xffd23f, { sidesOnly: true });
      gb.box(-w / 2 - 0.01, 1.2, l * 0.30, 0.03, 1.9, 1.1, 0x2f4256, { sidesOnly: true });
      gb.box(-w / 2 - 0.01, 1.2, -l * 0.15, 0.03, 1.9, 1.1, 0x2f4256, { sidesOnly: true });
    }
  }

  function wheels(gb, T) {
    var r = T.wheelR, w = T.w, l = T.l;
    var zs = axleZs(T);   // 휠하우스(archAt)와 같은 값 — 따로 계산하면 아치와 바퀴가 어긋난다
    for (var i = 0; i < zs.length; i++) for (var s = -1; s <= 1; s += 2) wheelAt(gb, s * (w / 2 - 0.17), r, zs[i], r, !!T.detail);   // ⚠ 0.07 이면 타이어가 차체 옆으로 6cm 튀어나온다(실측) — 바깥면이 차체와 거의 나란하게
  }
  // 🛞 타이어 + 림(v0.10.33) — **모든 차량**이 제대로 된 바퀴를 갖는다.
  //  종전에는 `detail`(경찰차)만 스포크 림이었고 일반 차량은 **검은 원반 + 밖으로 튀어나온 림**이라
  //  스티커처럼 납작해 보였다(소유자 「차량도 현실적으로 구현해줘」). 형상은 **차종별로 캐시**되므로
  //  차가 많아져도 값이 늘지 않는다(실측: `cache[key]` — 차 한 대가 아니라 차종 하나당 한 번).
  function wheelAt(gb, x, y, z, r, detail) {
    var W = r > 0.40 ? 0.30 : 0.26;                 // 큰 차(버스·화물)는 타이어가 두껍다
    // ⚠ **겹치는 차례와 폭이 전부다.** 넓은 것을 나중에 그리면 앞의 것을 덮는다 —
    //  처음에 접시를 스포크보다 넓게 그려 **스포크가 하나도 안 보였다**(실측). 밖에서 안으로 좁아지게 쌓는다.
    var seg = detail ? 24 : 18, rRim = r * 0.58;    // 림을 줄여 사이드월(고무)을 두껍게 — 얇으면 장난감이 된다
    gb.tyre(x, y, z, r, rRim, W, seg, DARK, 0x1e2126);                            // ① 타이어(속 빈 고리)
    gb.tyre(x, y, z, r * 0.99, r * 0.80, W * 1.006, seg, 0x262a30, 0x262a30);      // ② 사이드월 어깨 — 고무가 둥글게 보이게
    gb.wheel(x, y, z, rRim, W * 0.92, detail ? 20 : 14, RIM);                      // ③ 림 바깥 테(가장 넓다)
    gb.wheel(x, y, z, rRim * 0.92, W * 0.70, detail ? 18 : 12, 0x878d95);          // ④ 림 접시 — **움푹 들어간다**
    for (var k = 0; k < 5; k++) {                                                  // ⑤ 스포크 — 접시보다 튀어나온다
      var a = k / 5 * Math.PI * 2, sl = rRim * 0.82;
      var cy = y + Math.cos(a) * sl / 2, cz = z + Math.sin(a) * sl / 2;
      spokeBox(gb, x, cy, cz, a, sl, r * 0.16, W * 0.80, RIM);
    }
    gb.wheel(x, y, z, r * 0.16, W * 0.86, 10, 0x5e646b);                           // ⑥ 허브(가운데)
  }
  function spokeBox(gb, x, cy, cz, ang, len, thick, wid, color) {
    var c = Math.cos(ang), s = Math.sin(ang), hl = len / 2, ht = thick / 2, hw = wid / 2;
    function P(u, v, sx) { return [x + sx * hw, cy + u * c - v * s, cz + u * s + v * c]; }
    for (var side = -1; side <= 1; side += 2) {
      var A = P(-hl, -ht, side), B = P(hl, -ht, side), C2 = P(hl, ht, side), D = P(-hl, ht, side);
      if (side > 0) gb.quad(A, B, C2, D, [1, 0, 0], color, null); else gb.quad(A, D, C2, B, [-1, 0, 0], color, null);
    }
    gb.quad(P(-hl, ht, -1), P(hl, ht, -1), P(hl, ht, 1), P(-hl, ht, 1), [0, -s, c], color, null);
    gb.quad(P(-hl, -ht, 1), P(hl, -ht, 1), P(hl, -ht, -1), P(-hl, -ht, -1), [0, s, -c], color, null);
  }

  // 이륜차(오토바이)·자전거: 바퀴 2개 + 프레임 + 탑승자(헬멧·상체·팔·다리). 로프트를 쓰지 않는다. 원점 = 바닥 중심, +z 앞, +x 왼쪽.
  TYPES.moto = { w: 0.78, l: 2.15, belt: 0.85, wheelR: 0.31, two: 'moto', pts: [[0.5, 0.3], [-0.5, 0.3]] };
  TYPES.bike = { w: 0.55, l: 1.80, belt: 0.95, wheelR: 0.34, two: 'bike', pts: [[0.5, 0.3], [-0.5, 0.3]] };
  TYPES.pm = { w: 0.50, l: 1.15, belt: 1.00, wheelR: 0.14, two: 'pm', pts: [[0.5, 0.3], [-0.5, 0.3]] };   // 개인형 이동장치(전동킥보드)
  function twoWheeler(gb, T, color, opts) {
    opts = opts || {};
    // 개인형 이동장치(전동킥보드): 발판·T자 핸들 + 서서 타는 사람. 헬멧 미착용·2인 탑승은 위반 소재
    if (T.two === 'pm') {
      var pl = T.l, pr = T.wheelR, SK = 0xe0b596, JN = 0x2b3a55, TP = color || 0x3b6fd1, HM = 0xf2f2f2;
      var STEEL = 0x8e9aa6, BLK = 0x2a2e33;
      for (var pz = -1; pz <= 1; pz += 2) {                                              // 바퀴 — 속 빈 타이어 + 허브(v0.10.185: 납작한 원판이 아니다)
        gb.tyre(0, pr, pz * pl * 0.40, pr, pr * 0.62, 0.06, 16, DARK, 0x1e2126); gb.wheel(0, pr, pz * pl * 0.40, pr * 0.62, 0.05, 12, 0x9aa0a8);
      }
      gb.ellip(0, pr + 0.07, -0.02, 0.11, 0.035, pl * 0.43, 12, 6, BLK, 0);               // 발판(데크) — 끝이 둥글다
      gb.ellip(0, pr + 0.13, -pl * 0.40, 0.065, 0.03, 0.15, 10, 6, 0x15171a, -0.25);       // 뒤 펜더
      gb.ellip(0, pr + 0.17, pl * 0.42, 0.065, 0.03, 0.13, 10, 6, 0x15171a, 0.25);         // 앞 펜더
      gb.tube([0, pr + 0.07, pl * 0.36], [0, pr + 1.04, pl * 0.38], 0.022, 0.017, 8, STEEL);   // 스템(기둥)
      gb.tube([-0.25, pr + 1.05, pl * 0.38], [0.25, pr + 1.05, pl * 0.38], 0.013, 0.013, 8, BLK);   // T자 핸들
      for (var gs = -1; gs <= 1; gs += 2) gb.tube([gs * 0.21, pr + 1.05, pl * 0.38], [gs * 0.27, pr + 1.05, pl * 0.38], 0.019, 0.019, 8, 0x15171a);   // 손잡이
      gb.ellip(0, pr + 0.90, pl * 0.42, 0.05, 0.035, 0.03, 10, 6, LIGHT, 0);               // 전조등
      gb.ellip(0, pr + 0.14, -pl * 0.47, 0.03, 0.018, 0.015, 8, 5, TAIL, 0);               // 후미등
      if (opts.noRider) return;
      var riders = opts.two ? 2 : 1;
      for (var ri = 0; ri < riders; ri++) {
        var rz = ri === 0 ? pl * 0.02 : -pl * 0.30, top = ri === 0 ? TP : 0xd9d34f, base = pr + 0.09;
        for (var q2 = -1; q2 <= 1; q2 += 2) { gb.box(q2 * 0.09, base + 0.36, rz, 0.11, 0.72, 0.13, JN, {}); gb.box(q2 * 0.09, base + 0.02, rz + 0.03, 0.11, 0.06, 0.22, 0x1a1c20, {}); }   // 선 다리·신발
        gb.box(0, base + 1.02, rz, 0.36, 0.60, 0.22, top, {});                          // 상체(똑바로 서 있음)
        if (ri === 0) for (var a2 = -1; a2 <= 1; a2 += 2) gb.box(a2 * 0.20, base + 1.16, rz + 0.20, 0.09, 0.09, pl * 0.34, top, {});   // 팔 → 핸들
        gb.box(0, base + 1.44, rz, 0.19, 0.19, 0.19, SK, {});                           // 머리
        if (opts.helmet) gb.box(0, base + 1.52, rz, 0.23, 0.15, 0.24, HM, {});          // 헬멧(착용한 사람만)
        else gb.box(0, base + 1.50, rz - 0.02, 0.20, 0.08, 0.21, 0x2a1c14, {});         // 미착용: 머리카락
      }
      return;
    }
    var moto = T.two === 'moto', l = T.l, r = T.wheelR, FR = moto ? color : 0x2f8f5a, SKIN = 0xe0b596, JEANS = 0x2b3a55, TOP = moto ? 0x1f2429 : (color || 0xc94d43), HELMET = moto ? 0xf2f2f2 : 0xf3c418;
    var zF = l * 0.36, zR = -l * 0.36, METAL = 0x8e949b, DK = 0x2b2e33, BLKC = 0x15171a;
    if (moto) {
      // 바퀴: 속 빈 타이어 + 림 + 허브(원판 아님) — v0.10.185
      gb.tyre(0, r, zF, r, r * 0.64, 0.12, 20, DARK, 0x1e2126); gb.wheel(0, r, zF, r * 0.64, 0.10, 16, 0xa4aab2); gb.wheel(0, r, zF, r * 0.30, 0.13, 10, 0x5a5f66);
      gb.tyre(0, r, zR, r, r * 0.64, 0.15, 20, DARK, 0x1e2126); gb.wheel(0, r, zR, r * 0.64, 0.12, 16, 0xa4aab2); gb.wheel(0, r, zR, r * 0.30, 0.15, 10, 0x5a5f66);
      // 포크·헤드·핸들
      for (var fk = -1; fk <= 1; fk += 2) gb.tube([fk * 0.085, r + 0.60, 0.56], [fk * 0.065, r, zF], 0.024, 0.019, 8, METAL);
      gb.tube([0, r + 0.58, 0.57], [0, r + 0.70, 0.52], 0.03, 0.026, 8, DK);
      gb.tube([-0.34, r + 0.72, 0.47], [0.34, r + 0.72, 0.47], 0.014, 0.014, 8, DK);
      for (var hg = -1; hg <= 1; hg += 2) { gb.tube([hg * 0.27, r + 0.72, 0.47], [hg * 0.36, r + 0.72, 0.47], 0.021, 0.021, 8, BLKC); gb.ellip(hg * 0.30, r + 0.84, 0.44, 0.045, 0.03, 0.02, 8, 5, DK, 0.0); }   // 손잡이 · 거울
      gb.ellip(0, r + 0.63, 0.61, 0.115, 0.105, 0.085, 12, 8, DK, 0); gb.ellip(0, r + 0.63, 0.67, 0.088, 0.085, 0.05, 12, 8, LIGHT, 0);   // 전조등(하우징 + 렌즈)
      gb.ellip(0, r + 0.36, 0.74, 0.07, 0.03, 0.22, 10, 6, color, 0.12);            // 앞 펜더
      // 엔진·프레임·탱크·시트·꼬리
      gb.ellip(0, r + 0.20, -0.02, 0.125, 0.17, 0.27, 14, 9, 0x34383e, 0); gb.ellip(0, r + 0.31, 0.20, 0.10, 0.10, 0.12, 12, 8, 0x5a5f66, 0.2);
      gb.ellip(0, r + 0.47, 0.20, 0.155, 0.125, 0.31, 16, 10, color, -0.10);        // 연료 탱크
      gb.ellip(0, r + 0.405, -0.40, 0.165, 0.065, 0.40, 14, 8, BLKC, 0);            // 시트
      gb.ellip(0, r + 0.47, -0.82, 0.115, 0.08, 0.22, 12, 8, color, 0.18);          // 테일 카울
      gb.ellip(0, r + 0.33, -0.98, 0.075, 0.03, 0.17, 10, 6, BLKC, 0.2);            // 뒤 펜더
      gb.ellip(0, r + 0.40, -1.00, 0.05, 0.025, 0.03, 8, 5, TAIL, 0);               // 후미등
      gb.box(0, r + 0.27, -1.06, 0.20, 0.11, 0.012, PLATE, { sidesOnly: true });    // 번호판
      for (var sw = -1; sw <= 1; sw += 2) {
        gb.tube([sw * 0.075, r + 0.14, -0.18], [sw * 0.075, r + 0.02, zR], 0.026, 0.02, 8, METAL);   // 스윙암
        gb.tube([sw * 0.20, r + 0.04, -0.10], [sw * 0.28, r + 0.04, -0.10], 0.016, 0.016, 6, METAL);   // 발판
      }
      gb.tube([0.14, r + 0.09, 0.10], [0.16, r + 0.17, -0.98], 0.042, 0.055, 10, 0xc3c8ce); gb.ellip(0.16, r + 0.17, -1.00, 0.056, 0.056, 0.02, 10, 6, 0x2a2d31, 0);   // 배기관·끝
    } else {
      // 자전거: 바퀴 = 얇은 타이어 고리 + 림 + 바퀴살 / 프레임 = 관
      var FRM = 0x2f8f5a, RR = r;
      for (var wz = -1; wz <= 1; wz += 2) {
        var zc = wz * l * 0.36;
        gb.tyre(0, r, zc, RR, RR * 0.90, 0.04, 22, DARK, 0x1e2126); gb.tyre(0, r, zc, RR * 0.90, RR * 0.86, 0.022, 22, 0xc8ccd2, 0xc8ccd2); gb.wheel(0, r, zc, 0.03, 0.05, 8, METAL);
        for (var sk = 0; sk < 8; sk++) { var sa = sk / 8 * Math.PI * 2; gb.tube([0, r, zc], [0, r + Math.cos(sa) * RR * 0.88, zc + Math.sin(sa) * RR * 0.88], 0.004, 0.004, 4, 0xd0d4da); }
      }
      var BB = [0, r + 0.02, -0.14], ST = [0, r + 0.62, -0.38], HT = [0, r + 0.60, 0.44], HB = [0, r + 0.50, 0.47], RA = [0, r, zR], FA = [0, r, zF], TP = 0.017;
      gb.tube(BB, ST, TP, TP, 8, FRM); gb.tube(ST, HT, TP, TP, 8, FRM); gb.tube(BB, HB, TP + 0.004, TP + 0.004, 8, FRM);   // 시트·탑·다운 튜브
      gb.tube(HT, HB, TP + 0.006, TP + 0.006, 8, FRM); gb.tube(HB, FA, 0.014, 0.012, 8, METAL);                                           // 헤드 튜브·포크
      for (var cs = -1; cs <= 1; cs += 2) { gb.tube([cs * 0.045, BB[1], BB[2]], [cs * 0.045, RA[1], RA[2]], 0.011, 0.011, 6, FRM); gb.tube([cs * 0.04, ST[1] - 0.06, ST[2]], [cs * 0.045, RA[1], RA[2]], 0.010, 0.010, 6, FRM); }   // 체인·시트 스테이
      gb.tube([0, r + 0.60, 0.43], [0, r + 0.74, 0.40], 0.014, 0.014, 6, METAL); gb.tube([-0.24, r + 0.75, 0.40], [0.24, r + 0.75, 0.40], 0.012, 0.012, 8, DK);   // 스템·핸들
      for (var bg = -1; bg <= 1; bg += 2) gb.tube([bg * 0.20, r + 0.75, 0.40], [bg * 0.26, r + 0.75, 0.40], 0.017, 0.017, 6, BLKC);
      gb.ellip(0, r + 0.66, -0.40, 0.065, 0.03, 0.12, 10, 6, 0x15171a, 0.04); gb.tube([0, r + 0.62, -0.38], [0, r + 0.66, -0.40], 0.011, 0.011, 6, METAL);   // 안장
      gb.wheel(0, r + 0.02, -0.14, 0.07, 0.015, 12, METAL); for (var pd = -1; pd <= 1; pd += 2) gb.tube([pd * 0.05, r + 0.02, -0.14], [pd * 0.05, r + 0.02 + pd * 0.10, -0.14 - pd * 0.05], 0.007, 0.007, 4, DK);   // 체인링·크랭크
    }
    if (opts.noRider) return;   // 탑승자는 traffic.js 가 사람 리그(TG.Character)로 붙인다
    // 탑승자: 다리·몸통·팔·머리·헬멧(옛 방식 — 홍보·테스트용으로 남긴다)
    var seatY = r + (moto ? 0.47 : 0.65), seatZ = moto ? -0.2 : -l * 0.24;
    for (var q = -1; q <= 1; q += 2) { gb.box(q * (moto ? 0.2 : 0.14), seatY - 0.16, seatZ + 0.10, 0.12, 0.32, 0.14, JEANS, {}); gb.box(q * (moto ? 0.2 : 0.14), seatY - 0.36, seatZ + 0.22, 0.10, 0.10, 0.22, 0x1a1c20, {}); }
    gb.box(0, seatY + 0.28, seatZ + 0.02, 0.38, 0.52, 0.24, TOP, {});          // 상체(앞으로 살짝 숙임)
    for (var a = -1; a <= 1; a += 2) gb.box(a * 0.22, seatY + 0.32, seatZ + 0.28, 0.09, 0.09, 0.46, TOP, {});   // 팔(핸들로)
    gb.box(0, seatY + 0.62, seatZ + 0.02, 0.18, 0.18, 0.18, SKIN, {});          // 머리
    gb.box(0, seatY + 0.68, seatZ + 0.02, 0.22, 0.15, 0.24, HELMET, {});        // 헬멧
    if (moto) gb.box(0, seatY + 0.60, seatZ + 0.15, 0.2, 0.08, 0.02, 0x0b0e12, { sidesOnly: true });   // 바이저
  }
  function build(type, color, bodyOnly, opts) {
    var key = type + ':' + color + ':' + (bodyOnly ? 1 : 0) + (opts ? ':' + (opts.helmet ? 1 : 0) + (opts.two ? 1 : 0) : '') + (opts && opts.noGlass ? ':ng' : '');
    if (cache[key]) return cache[key];
    var T = TYPES[type], gb = new TG.GeoBuilder();
    if (T.two) { twoWheeler(gb, T, color, opts); return (cache[key] = gb.build()); }
    body(gb, T, color, { noGlass: !!(opts && opts.noGlass) });
    if (!bodyOnly) wheels(gb, T);
    return (cache[key] = gb.build());
  }
  // 반투명 유리만(차 안이 보이게) — 차종마다 하나를 같이 쓴다
  function glass(type) {
    var key = 'gl:' + type;
    if (cache[key]) return cache[key];
    var gb = new TG.GeoBuilder(); body(gb, TYPES[type], 0xffffff, { onlyGlass: true });
    return (cache[key] = gb.build());
  }
  // 운전자 상반신(운전석 = +x 쪽). pose: 'wheel' 두 손 핸들 · 'phone' 오른손에 휴대전화를 들고 고개를 숙인다
  // (소유자: 「스마트폰을 들고 문자나 카톡을 보거나 만진 경우에도 해당하니 그런 장면을 보여주며」)
  function driver(type, pose, shirt, skin, hair, noBelt) {
    var key = 'dv:' + type + ':' + pose + ':' + shirt + ':' + skin + ':' + hair + (noBelt ? ':nb' : '');
    if (cache[key]) return cache[key];
    var T = TYPES[type], L = layout(T), E = L.eye, W = L.wheel, x = E.x, gb = new TG.GeoBuilder(), look = pose === 'phone' ? 0.06 : 0;
    var hy2 = E.y - 0.02 - look * 0.5, hz2 = E.z + look;
    gb.ellip(x, E.y - 0.36, E.z - 0.08, 0.215, 0.27, 0.13, 14, 9, shirt, -0.08);                   // 몸통(어깨가 둥근 타원체) — v0.10.185: 상자 → 곡면
    gb.ellip(x, E.y - 0.12, E.z - 0.06, 0.085, 0.09, 0.085, 10, 6, skin, 0);                        // 목
    gb.ellip(x, hy2, hz2, 0.098, 0.125, 0.108, 14, 10, skin, 0);                                     // 머리
    gb.ellip(x, hy2 + 0.04, hz2 - 0.02, 0.106, 0.095, 0.116, 14, 8, hair, 0.12);                     // 머리카락
    var sR = (shirt >> 16) & 255, sG = (shirt >> 8) & 255, sB = shirt & 255, beltCol = (0.299 * sR + 0.587 * sG + 0.114 * sB) > 140 ? 0x1c1f24 : 0xd4dae3;   // 띠 색은 옷과 대비되게(v0.10.51)
    if (!noBelt) gb.tube([x + 0.15, E.y - 0.19, E.z + 0.07], [x - 0.14, E.y - 0.52, E.z + 0.07], 0.034, 0.034, 6, beltCol);   // 🪢 좌석안전띠 — 왼 어깨에서 오른 허리로. 매지 않은 운전자(⑭)는 없다(같은 색이면 창 너머로 안 보인다)
    // 핸들: 둥근 테(관 12조각) + 중심
    for (var ws3 = 0; ws3 < 12; ws3++) { var a0 = ws3 / 12 * Math.PI * 2, a1 = (ws3 + 1) / 12 * Math.PI * 2; gb.tube([x + Math.cos(a0) * 0.175, W.y + Math.sin(a0) * 0.165, W.z], [x + Math.cos(a1) * 0.175, W.y + Math.sin(a1) * 0.165, W.z], 0.018, 0.018, 6, 0x15171a); }
    gb.ellip(x, W.y, W.z, 0.05, 0.05, 0.03, 8, 5, 0x1c1f24, 0);
    // 팔: 어깨 → 팔꿈치 → 손(관 두 마디 + 손 구)
    var shL = [x + 0.19, E.y - 0.22, E.z - 0.06], elL = [x + 0.20, E.y - 0.40, E.z + 0.10], haL = [x + 0.15, W.y + 0.02, W.z - 0.02];
    gb.tube(shL, elL, 0.043, 0.038, 8, shirt); gb.tube(elL, haL, 0.038, 0.032, 8, shirt); gb.ellip(haL[0], haL[1], haL[2], 0.035, 0.035, 0.035, 8, 5, skin, 0);
    if (pose === 'phone') {
      var shR = [x - 0.19, E.y - 0.22, E.z - 0.06], elR = [x - 0.17, E.y - 0.43, E.z + 0.10], haR = [x - 0.05, E.y - 0.20, E.z + 0.29];   // 오른팔 — 아래팔을 들어 올려 얼굴 앞에서 화면을 본다
      gb.tube(shR, elR, 0.043, 0.038, 8, shirt); gb.tube(elR, haR, 0.038, 0.032, 8, shirt); gb.ellip(haR[0], haR[1], haR[2], 0.037, 0.037, 0.037, 8, 5, skin, 0);
    } else {
      var shR2 = [x - 0.19, E.y - 0.22, E.z - 0.06], elR2 = [x - 0.20, E.y - 0.40, E.z + 0.10], haR2 = [x - 0.15, W.y + 0.02, W.z - 0.02];
      gb.tube(shR2, elR2, 0.043, 0.038, 8, shirt); gb.tube(elR2, haR2, 0.038, 0.032, 8, shirt); gb.ellip(haR2[0], haR2[1], haR2[2], 0.035, 0.035, 0.035, 8, 5, skin, 0);
    }
    return (cache[key] = gb.build());
  }
  function wheelGeo(r, detail) {
    var key = 'wh:' + r + ':' + (detail ? 1 : 0);
    if (cache[key]) return cache[key];
    var gb = new TG.GeoBuilder();
    wheelAt(gb, 0, 0, 0, r, !!detail);
    return (cache[key] = gb.build());
  }
  function roofY(T) { var y = 0; for (var i = 0; i < T.pts.length; i++) y = Math.max(y, T.pts[i][1]); return y; }
  // 후드 높이(엠블럼 위치용): 앞유리 밑단 앞 0.9m 지점의 윗선
  function hoodAt(T, zBack) { var pr = profile(T); return pr.top(zBack); }
  // 후드 데칼 지오메트리: 후드 곡면을 따라가는 띠(UV: u 좌→우, v 앞→앞유리). 도색 텍스처를 얹는다.
  function hoodDecal(T) {
    var key = 'hd:' + T.w + ':' + T.l;
    if (cache[key]) return cache[key];
    var pr = profile(T), env = pr.env, wsBase = null;
    for (var e = 0; e < env.length - 1; e++) if (env[e + 1].glass && env[e].z > 0 && !wsBase) wsBase = env[e].z;
    var z0 = pr.zf - 0.08, z1 = (wsBase || T.l * 0.15) - 0.04, N = 10, pos = [], uv = [], idx = [];
    for (var i = 0; i <= N; i++) {
      var t = i / N, z = z0 + (z1 - z0) * t, hw = section(T, z, pr.top(z), false, 0xffffff).P[6][0] * 0.94, y = pr.top(z) + 0.012;
      pos.push(hw, y, z, -hw, y, z); uv.push(0, t, 1, t);
    }
    for (var k = 0; k < N; k++) { var b = k * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return (cache[key] = g);
  }
  // 옆면 데칼 지오메트리: 로커~벨트 사이 평평한 옆면에 붙는 사각형(UV: u 뒤→앞, v 벨트→로커). side = ±1
  function sideDecal(T, side) {
    var key = 'sd:' + T.w + ':' + T.l + ':' + side;
    if (cache[key]) return cache[key];
    var pr = profile(T), l = T.l, belt = T.belt, z0 = -l * 0.42, z1 = l * 0.46, N = 12, pos = [], uv = [], idx = [];
    for (var i = 0; i <= N; i++) {
      var t = i / N, z = z0 + (z1 - z0) * t, P = section(T, z, pr.top(z), false, 0xffffff).P, x = side * (P[5][0] + 0.012);
      var yTop = Math.min(belt - 0.03, pr.top(z) - 0.05), yBot = 0.40;
      pos.push(x, yTop, z, x, yBot, z); uv.push(t, 1, t, 0);
    }
    for (var k = 0; k < N; k++) { var b = k * 2; if (side > 0) idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); else idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return (cache[key] = g);
  }

  // ---------- 실내(차내 시점) ----------
  // 배치는 운전자 눈(E)을 기준: 순찰차 사진처럼 낮고 넓은 대시보드, 중앙 내비 태블릿, 조수석 쪽 단속 단말(MDT), 룸미러·블랙박스, 선바이저, 도어 트림, 동승 경찰관.
  function layout(T) {
    var key = 'lay:' + T.w + ':' + T.l;
    if (cache[key]) return cache[key];
    var roof = roofY(T), l = T.l, pr = profile(T), env = pr.env, ws0 = null, ws1 = null;
    for (var e = 0; e < env.length - 1; e++) if (env[e + 1].glass && env[e].z > 0 && !ws0) { ws0 = env[e]; ws1 = env[e + 1]; }
    var wsBase = ws0 ? ws0.z : l * 0.15, wsTop = ws1 ? ws1.z : l * 0.03, wsBaseY = ws0 ? ws0.y : T.belt, wsTopY = ws1 ? ws1.y : roof;
    var eyeZ = wsBase - 0.95, eyeY = roof - 0.27;   // 눈은 앞유리 밑단에서 0.95m 뒤(운전석). 예전 식은 눈을 앞유리 위에 두어 대시보드가 후드 위로 나갔다
    var L = {
      eye: { x: 0.38, y: eyeY, z: eyeZ }, roof: roof, wsBase: wsBase, wsTop: wsTop, wsBaseY: wsBaseY, wsTopY: wsTopY,
      dashTop: eyeY - 0.40, dashFront: eyeZ + 0.46,
      clusterY: eyeY - 0.29, clusterZ: eyeZ + 0.66, clusterW: 0.34, clusterH: 0.13,
      wheel: { x: 0.38, y: eyeY - 0.31, z: eyeZ + 0.37, tilt: -0.56 },
      nav: { x: 0.0, y: eyeY - 0.27, z: eyeZ + 0.62, w: 0.26, h: 0.17 },
      mdt: { x: -0.45, y: eyeY - 0.26, z: eyeZ + 0.60, w: 0.30, h: 0.18 },
      roomMirror: { x: 0, y: eyeY + 0.13, z: eyeZ + 0.46 },
      sideMirror: { x: T.w / 2 + 0.17, y: T.belt + 0.11, z: wsBase + 0.10 },
      screen: { x: 0.72, y: eyeY - 0.24, z: eyeZ + 0.58 },
    };
    return (cache[key] = L);
  }
  // 두 점을 잇는 기울어진 빔(폭 w 는 x 방향, 두께 d 는 진행 방향에 수직). 필러처럼 계단 없이 매끈하게.
  function slantBeam(gb, x0, y0, z0, x1, y1, z1, w, d, color) {
    var dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dy, dz) || 1, ny = -dz / len * d / 2, nz = dy / len * d / 2, hw = w / 2;
    function P(x, y, z, sx, sn) { return [x + sx * hw, y + sn * ny, z + sn * nz]; }
    var A0 = P(x0, y0, z0, -1, -1), B0 = P(x0, y0, z0, 1, -1), C0 = P(x0, y0, z0, 1, 1), D0 = P(x0, y0, z0, -1, 1);
    var A1 = P(x1, y1, z1, -1, -1), B1 = P(x1, y1, z1, 1, -1), C1 = P(x1, y1, z1, 1, 1), D1 = P(x1, y1, z1, -1, 1);
    gb.quad(A0, A1, D1, D0, [-1, 0, 0], color, null); gb.quad(B0, C0, C1, B1, [1, 0, 0], color, null);
    gb.quad(A0, B0, B1, A1, [0, -nz, ny], color, null); gb.quad(D0, D1, C1, C0, [0, nz, -ny], color, null);
  }
  function interior(T) {
    var key = 'int:' + T.w + ':' + T.l;
    if (cache[key]) return cache[key];
    var gb = new TG.GeoBuilder(), w = T.w, l = T.l, belt = T.belt, L = layout(T);
    var DASH = 0x1b1e23, DASH2 = 0x262a30, PAD = 0x2e3239, TRIM = 0x8b9096, HEAD = 0xb4b8bd, SEAT = 0x2a2d33, SEAT2 = 0x35393f, VEST = 0xd4ff3c, SKIN = 0xe6b89c, CAP = 0x1d2a4d, SCREEN = 0x0b0e12;
    var top = L.dashTop, zf = L.dashFront, zb = L.wsBase + 0.02, depth = zb - zf, hw = w * 0.47, pr = profile(T);
    gb.box(0, L.wsBaseY - 0.02, zb + 0.02, w * 0.96, 0.05, 0.10, 0x1a1c20, {});                      // 카울(와이퍼 홈)
    for (var wi = -1; wi <= 1; wi += 2) gb.box(wi * 0.35, L.wsBaseY + 0.005, zb + 0.10, 0.02, 0.015, 0.55, 0x111316, { rotY: wi * 0.35 });   // 와이퍼
    // 대시보드: 상판(부드러운 어두운 패드) + 앞면 두 단 + 은색 가로 몰딩
    gb.box(0, top - 0.05, (zf + zb) / 2, hw * 2, 0.10, depth, DASH, {});
    gb.box(0, top - 0.02, zb - 0.03, hw * 2 * 0.98, 0.04, 0.08, DASH2, {});
    gb.box(0, top - 0.20, zf + 0.10, hw * 2, 0.22, 0.20, DASH, {});
    gb.box(0, top - 0.42, zf + 0.16, hw * 2, 0.24, 0.10, DASH2, {});                                   // 무릎 쪽 하단
    gb.box(0, top - 0.10, zf - 0.005, hw * 2 * 0.98, 0.012, 0.02, TRIM, {});                          // 가로 몰딩(은색)
    gb.box(0, top - 0.31, zf - 0.002, hw * 2 * 0.98, 0.006, 0.02, TRIM, {});
    // 송풍구(좌·우·중앙 2)
    [0.72, 0.16, -0.16, -0.72].forEach(function (vx) { gb.box(vx, top - 0.16, zf - 0.006, 0.16, 0.05, 0.012, 0x0f1114, {}); for (var f = -1; f <= 1; f++) gb.box(vx, top - 0.16 + f * 0.015, zf - 0.012, 0.15, 0.004, 0.006, TRIM, {}); });
    // 계기판 후드(바이내클): 운전석 앞, 위 챙
    gb.box(L.wheel.x, L.clusterY + 0.02, L.clusterZ + 0.06, L.clusterW + 0.12, L.clusterH + 0.10, 0.14, DASH, {});
    gb.box(L.wheel.x, L.clusterY + L.clusterH / 2 + 0.06, L.clusterZ - 0.02, L.clusterW + 0.16, 0.03, 0.26, DASH, {});
    gb.box(L.wheel.x, L.clusterY, L.clusterZ + 0.005, L.clusterW + 0.02, L.clusterH + 0.02, 0.01, SCREEN, {});
    // 중앙 내비 태블릿 받침 + 조수석 쪽 MDT(단속 단말) 받침·거치대
    gb.box(L.nav.x, L.nav.y, L.nav.z + 0.012, L.nav.w + 0.03, L.nav.h + 0.03, 0.02, 0x0f1114, {});
    gb.box(L.nav.x, L.nav.y - L.nav.h / 2 - 0.03, L.nav.z + 0.02, 0.06, 0.06, 0.05, TRIM, {});
    gb.box(L.mdt.x, L.mdt.y, L.mdt.z + 0.012, L.mdt.w + 0.03, L.mdt.h + 0.03, 0.02, 0x0f1114, { rotY: -0.25 });
    gb.box(L.mdt.x, L.mdt.y - L.mdt.h / 2 - 0.04, L.mdt.z + 0.03, 0.05, 0.08, 0.05, TRIM, {});
    // 센터 스택: 공조 노브·비상등·버튼 열
    gb.box(0, top - 0.24, zf - 0.004, 0.30, 0.09, 0.01, 0x0f1114, {});
    for (var kb = -2; kb <= 2; kb++) gb.box(kb * 0.055, top - 0.22, zf - 0.012, 0.04, 0.02, 0.01, kb === 0 ? 0xd12b2b : TRIM, {});
    gb.cylinder(-0.09, top - 0.30, zf - 0.02, 0.02, 0.02, 0.02, 10, TRIM, true); gb.cylinder(0.09, top - 0.30, zf - 0.02, 0.02, 0.02, 0.02, 10, TRIM, true);
    // 핸들 컬럼 + 레버 두 개
    gb.box(L.wheel.x, L.wheel.y - 0.03, (L.wheel.z + zf) / 2, 0.09, 0.09, zf - L.wheel.z + 0.02, 0x111418, {});
    gb.box(L.wheel.x + 0.14, L.wheel.y + 0.02, L.wheel.z + 0.10, 0.12, 0.02, 0.02, 0x111418, {}); gb.box(L.wheel.x - 0.14, L.wheel.y + 0.02, L.wheel.z + 0.10, 0.12, 0.02, 0.02, 0x111418, {});
    // 센터 콘솔: 기어 노브·컵홀더·무전기(적색 LED)
    gb.box(0, belt - 0.56, zf - 0.40, 0.36, 0.44, 0.95, SEAT, {});
    gb.box(0, belt - 0.32, zf - 0.20, 0.30, 0.03, 0.22, 0x0f1114, {});
    gb.box(0, belt - 0.24, zf - 0.22, 0.05, 0.14, 0.05, TRIM, {}); gb.box(0, belt - 0.14, zf - 0.22, 0.09, 0.06, 0.09, 0x111418, {});
    gb.cylinder(-0.08, belt - 0.33, zf - 0.55, 0.035, 0.035, 0.02, 10, 0x0f1114, true); gb.cylinder(0.08, belt - 0.33, zf - 0.55, 0.035, 0.035, 0.02, 10, 0x0f1114, true);
    gb.box(0, belt - 0.30, zf - 0.02, 0.18, 0.06, 0.12, 0x101215, {}); gb.box(0.05, belt - 0.265, zf - 0.02, 0.012, 0.006, 0.012, 0xff3b30, {});
    // 시트(운전석·조수석): 방석·등받이·헤드레스트
    for (var s = -1; s <= 1; s += 2) {
      var sx = s * 0.40;
      gb.box(sx, belt - 0.45, L.eye.z - 0.10, 0.52, 0.16, 0.52, SEAT, {});
      gb.box(sx, belt - 0.02, L.eye.z - 0.34, 0.54, 0.70, 0.16, SEAT, {});
      gb.box(sx, belt - 0.02, L.eye.z - 0.335, 0.34, 0.50, 0.02, SEAT2, {});
      gb.box(sx, belt + 0.40, L.eye.z - 0.33, 0.26, 0.20, 0.12, SEAT, {});
    }
    // 동승 경찰관(조수석): 형광 조끼·팔·머리·경찰 모자. 오른쪽 옆 패널에서 보인다
    var ox = -0.40, oz = L.eye.z - 0.12;
    gb.box(ox, belt - 0.02, oz, 0.42, 0.56, 0.26, 0xf2f4f7, {});                                     // 상의(교통경찰 근무복 — 흰색)
    gb.box(ox, belt + 0.02, oz + 0.005, 0.40, 0.42, 0.27, VEST, {});                                   // 형광 조끼
    gb.box(ox, belt + 0.10, oz + 0.01, 0.41, 0.03, 0.275, 0xc8ccd2, {}); gb.box(ox, belt - 0.06, oz + 0.01, 0.41, 0.03, 0.275, 0xc8ccd2, {});   // 반사띠
    gb.box(ox + 0.26, belt - 0.10, oz + 0.10, 0.10, 0.44, 0.12, 0xf2f4f7, {}); gb.box(ox - 0.26, belt - 0.10, oz + 0.10, 0.10, 0.44, 0.12, 0xf2f4f7, {});   // 팔(흰 소매)
    gb.box(ox + 0.26, belt - 0.32, oz + 0.22, 0.09, 0.08, 0.10, SKIN, {}); gb.box(ox - 0.26, belt - 0.32, oz + 0.22, 0.09, 0.08, 0.10, SKIN, {});           // 손
    gb.box(ox, belt + 0.42, oz, 0.20, 0.24, 0.22, SKIN, {});                                           // 머리
    gb.box(ox, belt + 0.58, oz, 0.24, 0.09, 0.25, CAP, {}); gb.box(ox, belt + 0.60, oz + 0.005, 0.245, 0.03, 0.255, 0xe8ecf0, {}); gb.box(ox, belt + 0.545, oz + 0.16, 0.22, 0.02, 0.10, 0x101215, {});   // 모자(남색·흰 띠·챙)
    gb.box(ox + 0.10, belt + 0.02, oz + 0.145, 0.05, 0.52, 0.015, 0x3a3d44, {});                        // 안전벨트(어깨띠)
    // 도어 트림(양쪽): 창턱·상단 패드·팔걸이·하단 패널·손잡이
    for (var d = -1; d <= 1; d += 2) {
      var dx = d * (w / 2 - 0.05), zc = L.eye.z - 0.05;
      gb.box(dx, belt + 0.01, zc, 0.06, 0.05, 1.45, DASH2, {});
      gb.box(dx, belt - 0.16, zc, 0.05, 0.30, 1.45, DASH, {});
      gb.box(dx - d * 0.06, belt - 0.24, zc + 0.10, 0.14, 0.05, 0.55, PAD, {});
      gb.box(dx, belt - 0.55, zc, 0.04, 0.48, 1.45, 0x3c4048, {});
      gb.cylinder(dx - d * 0.03, belt - 0.62, zc - 0.25, 0.09, 0.09, 0.012, 12, 0x2a2d33, true);              // 스피커 그릴
      gb.box(dx - d * 0.03, belt - 0.72, zc + 0.30, 0.03, 0.12, 0.42, 0x2f3238, {});                          // 도어 포켓
      gb.box(dx - d * 0.05, belt - 0.12, zc + 0.30, 0.06, 0.03, 0.14, TRIM, {});
      gb.box(dx - d * 0.04, belt - 0.05, zc + 0.35, 0.05, 0.02, 0.12, 0x0f1114, {});                   // 창문 스위치
    }
    // A필러(앞유리 옆 비스듬히 5토막)·헤더·선바이저·천장(밝은 헤드라이너)·B필러
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      // A필러: 앞유리 밑단 → 윗단을 잇는 하나의 기울어진 빔(계단 없음)
      var pa = section(T, zb, pr.top(zb), true, 0xffffff).P, pb = section(T, L.wsTop, pr.top(L.wsTop), true, 0xffffff).P;
      slantBeam(gb, s2 * (Math.max(pa[8][0], pa[10][0]) - 0.02), L.wsBaseY + 0.02, zb, s2 * (Math.max(pb[8][0], pb[10][0]) - 0.02), L.wsTopY - 0.02, L.wsTop, 0.06, 0.09, DASH2);
      for (var i2 = 0; i2 < 0; i2++) {
        var t = (i2 + 0.5) / 8, pz = zb + (L.wsTop - zb) * t, py = L.wsBaseY + (L.wsTopY - L.wsBaseY) * t;
        var secP = section(T, pz, pr.top(pz), true, 0xffffff).P, px = s2 * (Math.max(secP[8][0], secP[10][0]) - 0.012);
        gb.box(px, py, pz, 0.05, Math.abs(L.wsTopY - L.wsBaseY) / 8 + 0.04, Math.abs(L.wsTop - zb) / 8 + 0.02, DASH2, {});
      }
      var bz = -l * 0.03, bt = pr.top(bz), bsec = section(T, bz, bt, false, 0xffffff).P;
      gb.box(s2 * (bsec[8][0] - 0.03), (belt + bt) / 2, bz, 0.07, bt - belt - 0.08, 0.10, DASH2, {});
    }
    gb.box(0, L.roof - 0.04, L.wsTop - 0.03, w * 0.92, 0.06, 0.10, DASH2, {});                        // 헤더
    for (var v = -1; v <= 1; v += 2) gb.box(v * 0.40, L.roof - 0.09, L.wsTop - 0.02 - 0.12, 0.44, 0.012, 0.22, 0x9ea3a9, {});   // 선바이저
    gb.box(0, L.roof - 0.02, L.wsTop - 0.02 - l * 0.20, w * 0.90, 0.03, l * 0.40, HEAD, { noTop: true });   // 헤드라이너
    gb.box(0, L.roof - 0.05, L.wsTop - 0.02 - 0.55, 0.16, 0.05, 0.14, 0x1a1c20, {});                    // 실내등·마이크
    // 룸미러 위 블랙박스(대시캠)
    gb.box(L.roomMirror.x, L.roomMirror.y + 0.075, L.roomMirror.z + 0.03, 0.10, 0.06, 0.07, 0x111316, {});
    gb.cylinder(L.roomMirror.x, L.roomMirror.y + 0.05, L.roomMirror.z + 0.075, 0.012, 0.014, 0.02, 8, 0x0a0c0f, true);
    return (cache[key] = gb.build());
  }
  return { TYPES: TYPES, roofY: roofY, build: build, glass: glass, driver: driver, wheelGeo: wheelGeo, interior: interior, roofY: roofY, layout: layout, hoodAt: hoodAt, profile: profile, hoodDecal: hoodDecal, sideDecal: sideDecal };
})();
