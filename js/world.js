// 도시 정적 메시. 전부 코드로 생성. 같은 재질끼리 하나의 지오메트리로 합쳐 드로우콜을 아낀다. 도로 폭은 city 가 정한다(왕복 2·4차로).
(function () {
  function GeoBuilder() { this.pos = new TG.Buf(Float32Array); this.nor = new TG.Buf(Float32Array); this.uv = new TG.Buf(Float32Array); this.col = new TG.Buf(Float32Array); this.idx = new TG.Buf(Uint32Array); this.n = 0; }
  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  var UV0 = [[0, 0], [1, 0], [1, 1], [0, 1]];
  GeoBuilder.prototype.quad = function (a, b, c, d, nrm, color, uvs) {
    var r = ((color >> 16) & 255) / 255, g = ((color >> 8) & 255) / 255, bl = (color & 255) / 255, base = this.n, B = this, i;
    B.pos.room(12); B.nor.room(12); B.uv.room(8); B.col.room(12); B.idx.room(6);
    var P = B.pos.a, N = B.nor.a, U = B.uv.a, C = B.col.a, I = B.idx.a, p = B.pos.length, n = B.nor.length, u = B.uv.length, c0 = B.col.length, k = B.idx.length;
    uvs = uvs || UV0;
    for (i = 0; i < 4; i++) {
      var v = i === 0 ? a : i === 1 ? b : i === 2 ? c : d, w = uvs[i], j = i * 3;
      P[p + j] = v[0]; P[p + j + 1] = v[1]; P[p + j + 2] = v[2]; N[n + j] = nrm[0]; N[n + j + 1] = nrm[1]; N[n + j + 2] = nrm[2]; U[u + i * 2] = w[0]; U[u + i * 2 + 1] = w[1]; C[c0 + j] = r; C[c0 + j + 1] = g; C[c0 + j + 2] = bl;
    }
    I[k] = base; I[k + 1] = base + 1; I[k + 2] = base + 2; I[k + 3] = base; I[k + 4] = base + 2; I[k + 5] = base + 3;
    B.pos.length = p + 12; B.nor.length = n + 12; B.uv.length = u + 8; B.col.length = c0 + 12; B.idx.length = k + 6; B.n += 4;
  };
  GeoBuilder.prototype.rect = function (x, z, w, d, rotY, y, color, uvS) {
    var c = Math.cos(rotY), s = Math.sin(rotY), hw = w / 2, hd = d / 2;
    function pt(lx, lz) { return [x + lx * c + lz * s, y, z - lx * s + lz * c]; }
    var uv = uvS ? [[0, 0], [w / uvS, 0], [w / uvS, d / uvS], [0, d / uvS]] : null;
    this.quad(pt(-hw, hd), pt(hw, hd), pt(hw, -hd), pt(-hw, -hd), [0, 1, 0], color, uv);
  };
  // 🛣 (v0.10.162) 노면 방향 화살표 한 개 — kind 는 'S'·'L'·'R'·'U' 의 묶음(예 'SL'). 가운데 (cx,cz) · f = 진행 방향 · r = 진행 오른쪽.
  //  길이 약 4.4m · 선 폭 0.3m(실제 노면표시보다 조금 작게 — 게임 차로 3.5m 에 맞춤). 앞을 뾰족하게 하는 머리는 두 줄 빗금.
  function laneArrow(mk, cx, cz, f, r, kind, y, col) {
    function P(a, l) { return [cx + f[0] * a - r[0] * l, cz + f[1] * a - r[1] * l]; }            // a = 앞 · l = 왼쪽
    function hd(da, dl) { var vx = f[0] * da - r[0] * dl, vz = f[1] * da - r[1] * dl; return Math.atan2(vx, vz); }
    function bar(a0, l0, a1, l1) { var m = P((a0 + a1) / 2, (l0 + l1) / 2), L = Math.hypot(a1 - a0, l1 - l0); mk.rect(m[0], m[1], 0.3, L, hd(a1 - a0, l1 - l0), y, col); }
    function head(a, l, da, dl) {   // (a,l) 끝 · (da,dl) 가리키는 쪽
      for (var sg = -1; sg <= 1; sg += 2) { var c = Math.cos(2.55 * sg), s2 = Math.sin(2.55 * sg), ba = da * c - dl * s2, bl = da * s2 + dl * c; bar(a, l, a + ba * 1.0, l + bl * 1.0); }
    }
    var S = kind.indexOf('S') >= 0, L = kind.indexOf('L') >= 0, R = kind.indexOf('R') >= 0, U = kind.indexOf('U') >= 0;
    bar(-2.2, 0, S ? 2.2 : 0.4, 0);
    if (S) head(2.2, 0, 1, 0);
    if (L) { bar(0.4, 0, 0.4, 1.3); head(0.4, 1.3, 0, 1); }
    if (U) { var ua = L ? -0.8 : 0.4; bar(ua, 0, ua, 1.2); bar(ua, 1.2, ua - 1.3, 1.2); head(ua - 1.3, 1.2, -1, 0); }   // 좌회전과 같이 있으면 유턴 고리는 한 칸 뒤에(독립 검수 — LU 가 유턴만 보였다)
    if (R) { bar(0.4, 0, 0.4, -1.3); head(0.4, -1.3, 0, -1); }
  }
  GeoBuilder.prototype.vquad = function (x, y, z, w, h, rotY, color, uvScale) {
    var fx = Math.sin(rotY), fz = Math.cos(rotY), rx = -fz, rz = fx, hw = w / 2, hh = h / 2;
    var L = [x + rx * hw, z + rz * hw], R = [x - rx * hw, z - rz * hw];
    var su = uvScale ? w / uvScale[0] : 1, sv = uvScale ? h / uvScale[1] : 1;
    this.quad([L[0], y - hh, L[1]], [R[0], y - hh, R[1]], [R[0], y + hh, R[1]], [L[0], y + hh, L[1]], [fx, 0, fz], color, [[0, 0], [su, 0], [su, sv], [0, sv]]);
  };
  GeoBuilder.prototype.box = function (cx, cy, cz, w, h, d, color, opts) {
    opts = opts || {};
    var rot = opts.rotY || 0, c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hh = h / 2, hd = d / 2;
    function P(lx, ly, lz) { return [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c]; }
    var us = opts.uvScale;
    function uv(len, hgt) { return us ? [[0, 0], [len / us[0], 0], [len / us[0], hgt / us[1]], [0, hgt / us[1]]] : null; }
    var fN = [s, 0, c], bN = [-s, 0, -c], rN = [c, 0, -s], lN = [-c, 0, s];
    this.quad(P(-hw, -hh, hd), P(hw, -hh, hd), P(hw, hh, hd), P(-hw, hh, hd), fN, color, uv(w, h));
    this.quad(P(hw, -hh, -hd), P(-hw, -hh, -hd), P(-hw, hh, -hd), P(hw, hh, -hd), bN, color, uv(w, h));
    this.quad(P(hw, -hh, hd), P(hw, -hh, -hd), P(hw, hh, -hd), P(hw, hh, hd), rN, color, uv(d, h));
    this.quad(P(-hw, -hh, -hd), P(-hw, -hh, hd), P(-hw, hh, hd), P(-hw, hh, -hd), lN, color, uv(d, h));
    if (!opts.noTop && !opts.sidesOnly) this.quad(P(-hw, hh, hd), P(hw, hh, hd), P(hw, hh, -hd), P(-hw, hh, -hd), [0, 1, 0], color, null);
    if (!opts.noBottom && !opts.sidesOnly) this.quad(P(-hw, -hh, -hd), P(hw, -hh, -hd), P(hw, -hh, hd), P(-hw, -hh, hd), [0, -1, 0], color, null);
  };
  GeoBuilder.prototype.cylinder = function (cx, cy, cz, r0, r1, h, seg, color, capTop) {
    var col = rgb(color), base = this.n;
    for (var i = 0; i <= seg; i++) {
      var a = i / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      this.pos.push(cx + ca * r0, cy, cz + sa * r0); this.nor.push(ca, 0, sa); this.uv.push(i / seg, 0); this.col.push(col[0], col[1], col[2]);
      this.pos.push(cx + ca * r1, cy + h, cz + sa * r1); this.nor.push(ca, 0, sa); this.uv.push(i / seg, 1); this.col.push(col[0], col[1], col[2]);
    }
    for (var k = 0; k < seg; k++) { var b = base + k * 2; this.idx.push(b, b + 3, b + 2, b, b + 1, b + 3); }
    this.n += (seg + 1) * 2;
    if (capTop) {
      var cb = this.n;
      this.pos.push(cx, cy + h, cz); this.nor.push(0, 1, 0); this.uv.push(0.5, 0.5); this.col.push(col[0], col[1], col[2]);
      for (var m = 0; m <= seg; m++) { var am = m / seg * Math.PI * 2; this.pos.push(cx + Math.cos(am) * r1, cy + h, cz + Math.sin(am) * r1); this.nor.push(0, 1, 0); this.uv.push(0.5, 0.5); this.col.push(col[0], col[1], col[2]); }
      for (var q = 0; q < seg; q++) this.idx.push(cb, cb + 2 + q, cb + 1 + q);
      this.n += seg + 2;
    }
  };
  GeoBuilder.prototype.beam = function (a, b, t, color) {
    var dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L * t, nz = dx / L * t;
    this.quad([a[0] + nx, a[1] + t, a[2] + nz], [b[0] + nx, b[1] + t, b[2] + nz], [b[0] - nx, b[1] + t, b[2] - nz], [a[0] - nx, a[1] + t, a[2] - nz], [0, 1, 0], color, null);
    this.quad([a[0] - nx, a[1] - t, a[2] - nz], [b[0] - nx, b[1] - t, b[2] - nz], [b[0] + nx, b[1] - t, b[2] + nz], [a[0] + nx, a[1] - t, a[2] + nz], [0, -1, 0], color, null);
  };
  GeoBuilder.prototype.build = function () {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', TG.Buf.attr(this.pos, 3)); g.setAttribute('normal', TG.Buf.attr(this.nor, 3)); g.setAttribute('uv', TG.Buf.attr(this.uv, 2)); g.setAttribute('color', TG.Buf.attr(this.col, 3));
    g.setIndex(TG.Buf.index(this.idx)); g.computeBoundingSphere(); return g;
  };
  GeoBuilder.prototype.empty = function () { return this.n === 0; };
  TG.GeoBuilder = GeoBuilder;
  // 🚦 신호등 몸통(v0.10.210) — 도로교통법 시행규칙 별표 3: 한 칸 355×355mm. (x,y,z) = 앞면 한가운데, yaw = 바라보는 쪽, m = 한 칸 크기.
  //  앞면 그림판이 앞에 붙으므로 몸통 앞은 조금 뒤로 물린다. 챙: 차량등 = 렌즈를 두르는 둥근 챙(아래가 트임) · 보행등(box) = 위와 옆을 막는 네모 챙.
  TG.sigBody = function (gb, x, y, z, yaw, cols, rows, m, depth, color, box) {
    var s = Math.sin(yaw), c = Math.cos(yaw), k = m / 0.355, i, j, q;
    function P(a, b, d) { return [x + a * c + d * s, y + b, z - a * s + d * c]; }
    function two(p0, p1, p2, p3) { var a = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], b = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; gb.quad(p0, p1, p2, p3, n, color); gb.quad(p3, p2, p1, p0, [-n[0], -n[1], -n[2]], color); }   // 안팎 두 면 — 법선은 감는 방향에서 낸다
    var o = P(0, 0, -depth / 2 - 0.02); gb.box(o[0], o[1], o[2], cols * m, rows * m, depth - 0.04, color, { rotY: yaw });
    for (i = 0; i < cols; i++) for (j = 0; j < rows; j++) {
      var cx = (i - (cols - 1) / 2) * m, cy = ((rows - 1) / 2 - j) * m; o = P(cx, cy, -depth - 0.012 * k); gb.box(o[0], o[1], o[2], m * 0.86, m * 0.86, 0.03 * k, color, { rotY: yaw });   // 뒤뚜껑
      if (box) {
        var h = m * 0.47, L = 0.17 * k, l = 0.05 * k;
        two(P(cx - h, cy + h, -0.02), P(cx + h, cy + h, -0.02), P(cx + h, cy + h * 0.94, L), P(cx - h, cy + h * 0.94, L));
        [-1, 1].forEach(function (g) { two(P(cx + g * h, cy + h, -0.02), P(cx + g * h, cy - h * 0.8, -0.02), P(cx + g * h, cy - h * 0.8, l), P(cx + g * h, cy + h * 0.94, L)); });
      } else {
        var R = 0.166 * k, N = 10, a0 = -0.42, a1 = Math.PI + 0.42, V = function (t) { var a = a0 + (a1 - a0) * t, e = 0.10 + 0.13 * Math.max(0, Math.sin(a)); return [Math.cos(a), Math.sin(a), e * k]; };
        for (q = 0; q < N; q++) { var u = V(q / N), v = V((q + 1) / N); two(P(cx + u[0] * R, cy + u[1] * R, -0.02), P(cx + u[0] * R, cy + u[1] * R, u[2]), P(cx + v[0] * R, cy + v[1] * R, v[2]), P(cx + v[0] * R, cy + v[1] * R, -0.02)); }
      }
    }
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
  for (i = 0; i < seg; i++) { var k = base + i * 2; this.idx.push(k, k + 3, k + 1, k, k + 2, k + 3); }   // (v0.10.210) 감는 방향이 안쪽이라 관의 속면이 보였다(아래가 햇빛 받은 색)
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
  for (var c = 0; c < 4; c++) for (k = 0; k <= CS; k++) { var a = (c * CS + k) / (4 * CS) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a); ring.push([cx + cxs[c][0] + nx * rad, cxs[c][1] + ny * rad, nx, ny]); }
  var z0 = cz - d / 2, z1 = cz + d / 2;
  for (i = 0; i < ring.length; i++) { var r0 = ring[i]; this.pos.push(r0[0], r0[1], z0); this.nor.push(r0[2], r0[3], 0); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); this.pos.push(r0[0], r0[1], z1); this.nor.push(r0[2], r0[3], 0); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
  for (i = 0; i < ring.length; i++) { var b = base + i * 2, b2 = base + ((i + 1) % ring.length) * 2; this.idx.push(b, b2 + 1, b + 1, b, b2, b2 + 1); }   // (v0.10.191) 감는 방향이 안쪽이라 화물 상자가 속이 뚫려 보였다
  this.n += ring.length * 2;
  for (var e = 0; e < 2; e++) {   // 앞·뒤 면
    var zz = e ? z1 : z0, nz = e ? 1 : -1, cb = this.n; this.pos.push(cx, (y0 + y1) / 2, zz); this.nor.push(0, 0, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]);
    for (i = 0; i < ring.length; i++) { this.pos.push(ring[i][0], ring[i][1], zz); this.nor.push(0, 0, nz); this.uv.push(0, 0); this.col.push(col[0], col[1], col[2]); }
    for (i = 0; i < ring.length; i++) { var nx2 = (i + 1) % ring.length; if (e) this.idx.push(cb, cb + 1 + i, cb + 1 + nx2); else this.idx.push(cb, cb + 1 + nx2, cb + 1 + i); }
    this.n += ring.length + 1;
  }
};

// 단면 이어붙이기(loft): rings = [{ y, rx, rz, cz, col }] 아래에서 위로. 각 고리는 타원(rx·rz, 앞뒤 중심 cz). 같은 y 를 두 번 주면 색이 칼같이 바뀐다(셔츠·바지 경계).
//  사람 몸통·치마·조끼 — 상자를 쌓으면 깍두기가 된다(소유자 「사람 몸통이나 너무 직선인 부분」). 법선은 타원 식 + 위아래 기울기로 구해 매끈하다.
TG.GeoBuilder.prototype.loft = function (rings, seg, capBottom, capTop) {
  var n = rings.length, base = this.n, i, j;
  function rgb(c) { return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255]; }
  for (i = 0; i < n; i++) {
    var R = rings[i], col = rgb(R.col), pr = i, nx2 = i;
    while (pr > 0 && rings[pr].y === R.y) pr--; while (nx2 < n - 1 && rings[nx2].y === R.y) nx2++;
    var dy = (rings[nx2].y - rings[pr].y) || 1, sl = (((rings[nx2].rx + rings[nx2].rz) - (rings[pr].rx + rings[pr].rz)) / 2) / dy;
    for (j = 0; j <= seg; j++) {
      var a = j / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), nx = c / R.rx, nz = s / R.rz, nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      var ny = -sl, ml = Math.hypot(nx, ny, nz); this.pos.push(c * R.rx, R.y, (R.cz || 0) + s * R.rz); this.nor.push(nx / ml, ny / ml, nz / ml); this.uv.push(j / seg, 0); this.col.push(col[0], col[1], col[2]);
    }
  }
  for (i = 0; i < n - 1; i++) {
    if (rings[i].y === rings[i + 1].y) continue;
    for (j = 0; j < seg; j++) { var p = base + i * (seg + 1) + j, q = p + seg + 1; this.idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  this.n += n * (seg + 1);
  for (var e = 0; e < 2; e++) {
    if (!(e ? capTop : capBottom)) continue;
    var Rr = e ? rings[n - 1] : rings[0], cb = this.n, cl = rgb(Rr.col), sg = e ? 1 : -1;
    this.pos.push(0, Rr.y, Rr.cz || 0); this.nor.push(0, sg, 0); this.uv.push(0, 0); this.col.push(cl[0], cl[1], cl[2]);
    for (j = 0; j <= seg; j++) { var a2 = j / seg * Math.PI * 2; this.pos.push(Math.cos(a2) * Rr.rx, Rr.y, (Rr.cz || 0) + Math.sin(a2) * Rr.rz); this.nor.push(0, sg, 0); this.uv.push(0, 0); this.col.push(cl[0], cl[1], cl[2]); }
    for (j = 0; j < seg; j++) { if (e) this.idx.push(cb, cb + 2 + j, cb + 1 + j); else this.idx.push(cb, cb + 1 + j, cb + 2 + j); }
    this.n += seg + 2;
  }
};
  // 🧱 큰 정적 메시를 **땅 조각(타일)으로 나눈다**(v0.10.42 · 서초구 1:1 전역 지도).
  //  같은 재질끼리 하나로 합쳐 두면(드로콜 절약) 화면 밖·안개 너머도 통째로 그린다 — 도시가 4km 를 넘으면 그것이 무게의 대부분이다
  //  (실측: 순환도로 소품 17만 · 가로등 13만 삼각형이 한 메시). 삼각형 무게중심으로 tile m 칸에 나눠 칸마다 메시를 만든다 —
  //  재질·그림자·그리는 차례는 그대로이고 모양도 그대로다. 나뉜 메시는 제 경계구를 가져 카메라가 못 보는 칸은 건너뛴다.
  //  작은 지도(기본·트윈·1:1 서초역)에서는 부르지 않는다.
  TG.tileSplit = function (scene, tile, minTri, minRadius) {   // scene: 뿌리(장면 또는 그룹) — 그 바로 아래 정적 메시만 나눈다
    var list = [], out = [];
    scene.traverse(function (o) {
      if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || !o.geometry || !o.geometry.index || o.userData.noTile) return;
      if (!o.parent || o.parent !== scene) return;                            // 장면 바로 아래 정적 메시만(움직이는 것은 그룹에 들어 있다)
      if (o.position.lengthSq() > 1e-6 || o.rotation.x || o.rotation.y || o.rotation.z || o.scale.x !== 1) return;
      var g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      if (g.index.count / 3 < minTri || g.boundingSphere.radius < minRadius) return;
      list.push(o);
    });
    list.forEach(function (o) {
      // (v0.10.217) 칸마다 배열을 늘려 가던 것을 먼저 세고 한 번에 자리를 잡아 옮긴다 — 나뉜 형상·차례는 그대로
      var g = o.geometry, idx = g.index.array, pos = g.attributes.position.array, names = Object.keys(g.attributes), cells = {}, keys = [], cnt = [], nt = idx.length / 3, own = new Int32Array(nt), t, q;
      for (t = 0; t < nt; t++) {
        var a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3, ix = Math.floor((pos[a] + pos[b] + pos[c]) / 3 / tile), iz = Math.floor((pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3 / tile), kn = ix * 65536 + iz, id = cells[kn];
        if (id === undefined) { id = cells[kn] = keys.length; keys.push(ix + ',' + iz); cnt.push(0); }
        own[t] = id; cnt[id]++;
      }
      if (keys.length < 2) return;
      var at = new Int32Array(keys.length), order = new Uint32Array(idx.length); for (q = 1; q < at.length; q++) at[q] = at[q - 1] + cnt[q - 1] * 3;
      var end = at.slice(); for (t = 0; t < nt; t++) { q = end[own[t]]; order[q] = idx[t * 3]; order[q + 1] = idx[t * 3 + 1]; order[q + 2] = idx[t * 3 + 2]; end[own[t]] = q + 3; }
      var remap = new Int32Array(pos.length / 3).fill(-1), from = new Uint32Array(pos.length / 3);
      keys.forEach(function (key, ki) {
        var q0 = at[ki], len = cnt[ki] * 3, n = 0, newIdx = new Uint32Array(len), i, k;
        for (i = 0; i < len; i++) { var v = order[q0 + i], nv = remap[v]; if (nv < 0) { nv = remap[v] = n; from[n++] = v; } newIdx[i] = nv; }
        for (i = 0; i < n; i++) remap[from[i]] = -1;
        var ng = new THREE.BufferGeometry();
        names.forEach(function (nm) { var A = g.attributes[nm], s = A.itemSize, arr = A.array, out2 = new Float32Array(n * s); for (i = 0; i < n; i++) { var f = from[i] * s, d = i * s; for (k = 0; k < s; k++) out2[d + k] = arr[f + k]; } ng.setAttribute(nm, new THREE.BufferAttribute(out2, s, A.normalized)); });
        ng.setIndex(new THREE.BufferAttribute(n > 65536 ? newIdx : new Uint16Array(newIdx), 1)); ng.computeBoundingSphere();
        var m = new THREE.Mesh(ng, o.material);
        m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.name = (o.name || 'static') + '@' + key;
        m.frustumCulled = true; m.matrixAutoUpdate = false; m.updateMatrix(); m.userData.tile = true;
        scene.add(m); out.push(m);
      });
      scene.remove(o); g.dispose();
    });
    return { meshes: out, split: list.length };
  };

  TG.buildWorld = function (scene, city, cfg) {
    var SW = cfg.SIDEWALK_W, xs = city.xs, zs = city.zs, hV = city.halfV, hH = city.halfH, EXT = city.EXT;
    var statics = [], SK = TG.Skin && TG.Skin.on ? TG.Skin : null;   // 🖼 사실적인 그림층(js/skin.js)
    function addMesh(geo, mat, cast, receive) { var m = new THREE.Mesh(geo, mat); m.castShadow = !!cast; m.receiveShadow = !!receive; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); statics.push(m); return m; }
    var lambertVC = SK ? SK.solid() : new THREE.MeshLambertMaterial({ vertexColors: true });
    TG.mats = TG.mats || { road: [], ground: [] }; TG.mats.ground.push(lambertVC);
    var basicVC = new THREE.MeshBasicMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

    // 도로(아스팔트 텍스처): 도로마다 폭
    var road = new GeoBuilder();
    // 스텁(도시 밖으로 나가는 짧은 연장)은 IC 연결로가 붙는 도로에만 그린다. 나머지는 바깥 간선의 교차로 상자에서 끝난다(막다른 길 없음).
    var zL = zs[zs.length - 1], xL = xs[xs.length - 1];
    for (var i = 0; i < xs.length; i++) { var sv = city.hasStub('v', i, 0), za = zs[0] - (sv ? EXT : hH[0]), zb = zL + (sv ? EXT : hH[zs.length - 1]); road.rect(xs[i], (za + zb) / 2, hV[i] * 2, zb - za, 0, 0.05, 0xffffff, 8); }
    for (var j = 0; j < zs.length; j++) { var sh = city.hasStub('h', j, 0), xa = xs[0] - (sh ? EXT : hV[0]), xb = xL + (sh ? EXT : hV[xs.length - 1]); road.rect((xa + xb) / 2, zs[j], xb - xa, hH[j] * 2, 0, 0.05, 0xffffff, 8); }
    var roadMatW = new THREE.MeshLambertMaterial({ map: TG.tex.asphalt(), vertexColors: true }); roadMatW.userData.asphalt = true; TG.mats.road.push(roadMatW);
    if (SK) SK.road(city, cfg); else addMesh(road.build(), roadMatW, false, true);

    // 보도 + 연석 + 공원
    var walk = new GeoBuilder(), curb = new GeoBuilder();
    function slab(x0, z0, x1, z1) {
      walk.rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0, 0.2, 0xffffff, 2);
      curb.box((x0 + x1) / 2, 0.1, z0 + 0.15, x1 - x0, 0.2, 0.3, 0xa9a59c, { noBottom: true }); curb.box((x0 + x1) / 2, 0.1, z1 - 0.15, x1 - x0, 0.2, 0.3, 0xa9a59c, { noBottom: true });
      curb.box(x0 + 0.15, 0.1, (z0 + z1) / 2, 0.3, 0.2, z1 - z0, 0xa9a59c, { noBottom: true }); curb.box(x1 - 0.15, 0.1, (z0 + z1) / 2, 0.3, 0.2, z1 - z0, 0xa9a59c, { noBottom: true });
      curb.box((x0 + x1) / 2, 0.09, (z0 + z1) / 2, x1 - x0, 0.18, z1 - z0, 0xb3afa6, { sidesOnly: true });
    }
    if (SK) {   // 큰 블록(1:1 지도)은 둘레 5.5m 만 보도, 안쪽은 마당·풀밭이 섞인 빈터
      var lot = new GeoBuilder(), RG = 5.5, slab0 = slab;
      slab = function (x0, z0, x1, z1) { if (x1 - x0 < 60 || z1 - z0 < 60) { slab0(x0, z0, x1, z1); return; } var rc = walk.rect; walk.rect = function () {}; slab0(x0, z0, x1, z1); walk.rect = rc;
        var R4 = function (a, b, c, d) { walk.rect((a + c) / 2, (b + d) / 2, c - a, d - b, 0, 0.2, 0xffffff, 2); }; R4(x0, z0, x1, z0 + RG); R4(x0, z1 - RG, x1, z1); R4(x0, z0 + RG, x0 + RG, z1 - RG); R4(x1 - RG, z0 + RG, x1, z1 - RG); lot.rect((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0 - RG * 2, z1 - z0 - RG * 2, 0, 0.19, 0xffffff, 2); };
    }
    city.blocks.forEach(function (b) { slab(b.x0, b.z0, b.x1, b.z1); });
    var o0 = xs[0] - hV[0], o1 = xs[xs.length - 1] + hV[xs.length - 1], p0 = zs[0] - hH[0], p1 = zs[zs.length - 1] + hH[zs.length - 1];
    // (v0.10.209) 둘레 보도는 시내 밖으로 나가는 길에서 끊는다 — 전에는 폭 3m · 높이 20cm 보도판이 그 길을 가로질러 차가 뚫고 지나갔다
    function rim(ax, a0, a1, put) { var arr = ax === 'v' ? xs : zs, hf = ax === 'v' ? hV : hH, at = a0; for (var q = 0; q < arr.length; q++) { if (!city.hasStub(ax, q, 0)) continue; if (arr[q] - hf[q] > at + 0.4) put(at, arr[q] - hf[q]); at = arr[q] + hf[q]; } if (a1 > at + 0.4) put(at, a1); }
    rim('v', o0 - SW, o1 + SW, function (a, b) { slab(a, p0 - SW, b, p0); slab(a, p1, b, p1 + SW); });
    rim('h', p0, p1, function (a, b) { slab(o0 - SW, a, o0, b); slab(o1, a, o1 + SW, b); });
    var walkMat = new THREE.MeshLambertMaterial({ map: TG.tex.paving(), vertexColors: true }); TG.mats.road.push(walkMat);
    addMesh(walk.build(), SK ? SK.walk() : walkMat, false, true);
    if (SK && !lot.empty()) addMesh(lot.build(), SK.lot(), false, true);
    addMesh(curb.build(), SK ? SK.curb() : lambertVC, false, true);
    var park = new GeoBuilder();
    city.parks.forEach(function (p) { park.rect((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, p.x1 - p.x0, p.z1 - p.z0, 0, 0.21, 0x6f9a4c); });
    addMesh(park.build(), SK ? SK.park() : lambertVC, false, true);

    // 노면 표시: 중앙 황색 복선, 차로 경계(4차로면 3.7 점선), 가장자리 실선
    var mk = new GeoBuilder(), Y = 0.07, YEL = 0xf0c000, WHT = 0xf2f2ee;
    if (city.brt && TG.brtPlace) TG.brtPlace(city, cfg);   // 🚧 중앙차로 승강장 자리·일반차로 비킴(v0.10.141 · js/brt.js) — 차선을 긋기 전에 정한다
    function seg(axis, fixed, a0, a1, lanes, idx, trim) {
      var len = a1 - a0, mid = (a0 + a1) / 2; if (len <= 0) return;
      var edge = 0.25 + cfg.LANE_W * lanes;   // 마지막 차로 밖 가장자리 실선
      // (v0.10.163) 실측 정지선이 횡단보도에서 떨어진 접근 쪽은 차선을 정지선에서 끝낸다. trim = { '-1': [a0 쪽, a1 쪽], '1': [...] }
      var T0 = trim || {}, lo = function (sd) { return a0 + ((T0[sd] || [0])[0] || 0); }, hi = function (sd) { return a1 - ((T0[sd] || [0, 0])[1] || 0); };
      function line(off, wdt, col) { var sd = off < 0 ? -1 : 1, p0 = lo(sd), p1 = hi(sd), m0 = (p0 + p1) / 2, l0 = p1 - p0; if (l0 <= 0) return; if (axis === 'v') mk.rect(fixed + off, m0, wdt, l0, 0, Y, col); else mk.rect(m0, fixed + off, l0, wdt, 0, Y, col); }
      // 🚧 승강장 구간에서 일반차로가 바깥으로 비킨다(city.brtJog) — 그 쪽(sd) 선은 비킨 만큼 옮겨 2m 조각으로 긋는다
      var jogOf = function (sd, s) { return (city.brtJog && idx !== undefined) ? city.brtJog(axis, idx, city.brtJogSide(axis, sd), s) : 0; };
      var hasJog = function (sd) { if (!city.brtJog) return false; for (var q = a0; q <= a1; q += 6) if (jogOf(sd, q) > 0) return true; return jogOf(sd, a1) > 0; };
      var jogLine = function (sd, base, wdt, col, onlyJog) {   // base 에서 jog 만큼 바깥으로 옮긴 실선(onlyJog 면 비킨 곳에만)
        for (var q = lo(sd); q < hi(sd) - 0.01; q += 2) { var q1 = Math.min(hi(sd), q + 2), jg = jogOf(sd, (q + q1) / 2); if (onlyJog && jg < 0.05) continue; var o = sd * (base + jg), m3 = (q + q1) / 2;
          if (axis === 'v') mk.rect(fixed + o, m3, wdt, q1 - q, 0, Y, col); else mk.rect(m3, fixed + o, q1 - q, wdt, 0, Y, col); }
      };
      var jogS = { '-1': hasJog(-1), '1': hasJog(1) };
      [-0.22, 0.22].forEach(function (o) { if (axis === 'v') mk.rect(fixed + o, mid, 0.15, len, 0, Y, YEL); else mk.rect(mid, fixed + o, len, 0.15, 0, Y, YEL); });   // 중앙선은 정지선 간격과 상관없이 끝까지
      [-1, 1].forEach(function (sd) { if (jogS[sd]) { jogLine(sd, edge, 0.14, WHT, false); jogLine(sd, 0.25 + cfg.LANE_W, 0.14, WHT, true); } else line(sd * edge, 0.14, WHT); });   // 비킨 곳은 첫 일반차로 안쪽에도 흰 실선(승강장 쪽은 들어가지 않는 자리)
      // 🚌 중앙버스전용차로(v0.10.68 · city.brt): 1차로와 2차로 사이를 **청색 복선**으로 — 1차로를 버스에 확보한다(시행규칙 별표6 504 청색 실선)
      var brtOn = function (s0) { return !!(city.brtAt && idx !== undefined && city.brtAt(axis, idx, s0)); };
      if (lanes >= 2 && city.brt) {
        var BLU = 0x2a6ff0, b1 = 0.25 + cfg.LANE_W, c0 = null;
        var blue = function (p0, p1) {
          [-1, 1].forEach(function (sd) { var q0 = Math.max(p0, lo(sd)), q1 = Math.min(p1, hi(sd)), l2 = q1 - q0, m2 = (q0 + q1) / 2; if (l2 <= 0) return; [b1 - 0.32, b1 + 0.18].forEach(function (o) { if (axis === 'v') mk.rect(fixed + sd * o, m2, 0.2, l2, 0, Y, BLU); else mk.rect(m2, fixed + sd * o, l2, 0.2, 0, Y, BLU); }); }); };
        for (var sb = a0; sb <= a1 + 0.01; sb += 4) { var onB = sb <= a1 && brtOn(sb); if (onB && c0 === null) c0 = sb; if ((!onB || sb + 4 > a1) && c0 !== null) { blue(c0, onB ? a1 : sb); c0 = null; } }
      }
      for (var lk = 1; lk < lanes; lk++) {   // 차로 사이 점선(4m 선, 4m 공백) — 편도 차로 수 −1 개
        var bnd = 0.25 + cfg.LANE_W * lk;
        for (var s = a0 + 1; s < a1 - 2; s += 8) {
          if (lk === 1 && brtOn(s + 2)) continue;   // 전용차로 구간은 청색 복선이 대신한다
          var jm = jogS['-1'] ? jogOf(-1, s + 2) : 0, jp = jogS['1'] ? jogOf(1, s + 2) : 0;   // 비킨 곳은 점선도 같이 옮긴다
          [-1, 1].forEach(function (sd) {   // 정지선 너머로는 긋지 않는다(걸치면 잘라서)
            var q0 = Math.max(s, lo(sd)), q1 = Math.min(s + 4, hi(sd)), l4 = q1 - q0; if (l4 < 0.6) return;
            var o = sd < 0 ? -bnd - jm : bnd + jp, m4 = (q0 + q1) / 2;
            if (axis === 'v') mk.rect(fixed + o, m4, 0.14, l4, 0, Y, WHT); else mk.rect(m4, fixed + o, l4, 0.14, 0, Y, WHT);
          });
        }
      }
    }
    // 🟡 (v0.10.168) 길 가장자리 주차금지(p 점선)·주정차금지(q 실선) 노란선 — 서울시 교통안전시설물에서 구간·길 양쪽마다 잰 것(지도 tgis.curbV·curbH). 잰 값이 없는 구간은 긋지 않는다.
    var TG9 = city.map && city.map.tgis;
    function curbLine(axis, fixed, a0, a1, kinds, half) {
      if (!kinds || a1 - a0 < 4) return;
      [-1, 1].forEach(function (sd, k) {
        var t = kinds[k]; if (!t) return;
        var off = fixed + sd * (half - 0.24), piece = function (p0, p1) { var m = (p0 + p1) / 2, l = p1 - p0; if (axis === 'v') mk.rect(off, m, 0.14, l, 0, Y, YEL); else mk.rect(m, off, l, 0.14, 0, Y, YEL); };
        if (t === 'q') piece(a0, a1); else for (var s = a0; s < a1 - 0.5; s += 3.5) piece(s, Math.min(a1, s + 2));
      });
    }
    // 접근로 d 로 nd 에 닿는 쪽의 차선을 얼마나 일찍 끝낼지(정지선 간격이 1.2m 를 넘는 곳만 · 그 밖은 종전 그대로)
    function tr(nd, d) { var t = city.stopDist(nd, d) - city.crossFar(nd, d), PK = city.pocket ? city.pocket(nd, d) : null; if (PK) return t + PK.st + PK.tp; return t > 1.2 ? t : 0; }   // (v0.10.164) 좌회전 포켓 접근로는 포켓 구간 앞에서 끝내고 아래 paintPocket 이 잇는다
    // 🛣 (v0.10.164) 좌회전 포켓 차선: 테이퍼(1m 조각으로 벌어진다) + 대기 구간. 가장자리 실선은 갓길 쪽으로 · 포켓 오른쪽 선은 중앙선에서 나와 실선 · 나머지 차로 사이는 점선(4m 선 · 4m 공백).
    //  옆 자리는 AI 가 쓰는 것과 같은 함수(city.pocketT · pocketOff)로 잰다 — 그림과 차가 어긋나지 않게.
    function paintPocket(node, d, PK) {
      var f = TG.DIR_VEC[d], r = [-f[1], f[0]], sd = city.stopDist(node, d), Z = PK.st + PK.tp;
      var P = function (s, l) { return [node.x - f[0] * (sd + s) + r[0] * l, node.z - f[1] * (sd + s) + r[1] * l]; };
      var piece = function (s0, l0, s1, l1) { var a = P(s0, l0), b = P(s1, l1), vx = b[0] - a[0], vz = b[1] - a[1], L = Math.hypot(vx, vz); if (L < 0.05) return; mk.rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.14, L, Math.atan2(vx, vz), Y, WHT); };
      // 한 줄: 테이퍼 앞(lFrom) → 대기 구간(lTo). dash 면 정지선에서 거꾸로 8m 마다 4m 만 긋는다
      var lineP = function (lFrom, lTo, dash) {
        var on = function (s) { return !dash || ((Z - s) % 8) < 4; };
        for (var s = Z; s > PK.st + 0.01; s -= 1) { var s1 = Math.max(PK.st, s - 1), sm = (s + s1) / 2; if (!on(sm)) continue;
          piece(s, lFrom + (lTo - lFrom) * city.pocketT(PK, s), s1, lFrom + (lTo - lFrom) * city.pocketT(PK, s1)); }
        if (!dash) { piece(PK.st, lTo, 0, lTo); return; }
        for (var q = PK.st; q > 0.01; q -= 1) { var q1 = Math.max(0, q - 1); if (on((q + q1) / 2)) piece(q, lTo, q1, lTo); }
      };
      lineP(0.25 + cfg.LANE_W * PK.n, 0.25 + PK.w * PK.A, false);   // 가장자리
      lineP(0.25, 0.25 + PK.w, false);                              // 포켓 | 1차로(원래)
      for (var k = 2; k < PK.A; k++) lineP(0.25 + cfg.LANE_W * (k - 1), 0.25 + PK.w * k, true);
    }
    // 세로길: 남행(d 0)은 −x 쪽이 접근해 a1 끝 · 북행(d 2)은 +x 쪽이 a0 끝. 가로길: 동행(d 1)은 +z 쪽이 a1 끝 · 서행(d 3)은 −z 쪽이 a0 끝.
    function trimV(n0, n1) { return { '-1': [0, n1 ? tr(n1, 0) : 0], '1': [n0 ? tr(n0, 2) : 0, 0] }; }
    function trimH(n0, n1) { return { '1': [0, n1 ? tr(n1, 1) : 0], '-1': [n0 ? tr(n0, 3) : 0, 0] }; }
    for (var i2 = 0; i2 < xs.length; i2++) {
      var nd0 = city.nodes[i2][0], ndL = city.nodes[i2][zs.length - 1];
      if (city.hasStub('v', i2, 0)) seg('v', xs[i2], zs[0] - EXT, zs[0] - city.crossFar(nd0, 0), city.lanesV[i2], i2, trimV(null, nd0));
      for (var j2 = 0; j2 < zs.length - 1; j2++) { var va = zs[j2] + city.crossFar(city.nodes[i2][j2], 2), vb = zs[j2 + 1] - city.crossFar(city.nodes[i2][j2 + 1], 0);
        seg('v', xs[i2], va, vb, city.lanesV[i2], i2, trimV(city.nodes[i2][j2], city.nodes[i2][j2 + 1])); curbLine('v', xs[i2], va, vb, TG9 && TG9.curbV && TG9.curbV[i2] && TG9.curbV[i2][j2], city.halfV[i2]); }
      if (city.hasStub('v', i2, 1)) seg('v', xs[i2], zs[zs.length - 1] + city.crossFar(ndL, 2), zs[zs.length - 1] + EXT, city.lanesV[i2], i2, trimV(ndL, null));
    }
    for (var j3 = 0; j3 < zs.length; j3++) {
      var nd1 = city.nodes[0][j3], ndR = city.nodes[xs.length - 1][j3];
      if (city.hasStub('h', j3, 0)) seg('h', zs[j3], xs[0] - EXT, xs[0] - city.crossFar(nd1, 1), city.lanesH[j3], j3, trimH(null, nd1));
      for (var i3 = 0; i3 < xs.length - 1; i3++) { var ha = xs[i3] + city.crossFar(city.nodes[i3][j3], 3), hb = xs[i3 + 1] - city.crossFar(city.nodes[i3 + 1][j3], 1);
        seg('h', zs[j3], ha, hb, city.lanesH[j3], j3, trimH(city.nodes[i3][j3], city.nodes[i3 + 1][j3])); curbLine('h', zs[j3], ha, hb, TG9 && TG9.curbH && TG9.curbH[j3] && TG9.curbH[j3][i3], city.halfH[j3]); }
      if (city.hasStub('h', j3, 1)) seg('h', zs[j3], xs[xs.length - 1] + city.crossFar(ndR, 3), xs[xs.length - 1] + EXT, city.lanesH[j3], j3, trimH(ndR, null));
    }
    // 교차로: 접근로마다 정지선(접근 도로의 우측 반폭) + 횡단보도(접근 도로 전폭)
    for (var ni = 0; ni < xs.length; ni++) for (var nj = 0; nj < zs.length; nj++) {
      var node = city.nodes[ni][nj];
      for (var d = 0; d < 4; d++) {
        var f = TG.DIR_VEC[d], r = [-f[1], f[0]];
        if (!city.nodeFrom(node, (d + 2) % 4) && !city.exitFor(node, (d + 2) % 4)) continue;
        var rd = city.roadOf(node, d), half = city.halfOf(rd.axis, rd.idx), rot = TG.DIR_HEADING[d];
        var sd = city.stopDist(node, d), cn = city.crossNear(node, d), cf = city.crossFar(node, d), cm = (cn + cf) / 2, cl = cf - cn;
        mk.rect(node.x - f[0] * sd + r[0] * (half / 2 + 0.1), node.z - f[1] * sd + r[1] * (half / 2 + 0.1), half - 0.2, 0.45, rot, Y, WHT);
        for (var lat = -half + 0.5; lat < half; lat += 1.0) mk.rect(node.x - f[0] * cm + r[0] * lat, node.z - f[1] * cm + r[1] * lat, 0.5, cl, rot, Y, WHT);
        // 🛣 (v0.10.162) 노면 방향 화살표 — 실제 차로별 통행 방향(city.laneUse · 서울시 교통안전시설물 A055_P). 정지선 뒤 7m · 27m 두 줄.
        var LU = city.laneUse ? city.laneUse(node, d) : null, PKw = city.pocket ? city.pocket(node, d) : null;
        if (PKw) paintPocket(node, d, PKw);
        if (LU) for (var lk = 0; lk < LU.length; lk++) {
          var lo = PKw ? city.pocketOff(PKw, lk) : city.laneOff(rd.axis, rd.idx, lk);
          for (var ar = 0; ar < 2; ar++) laneArrow(mk, node.x - f[0] * (sd + 7 + ar * 20) + r[0] * lo, node.z - f[1] * (sd + 7 + ar * 20) + r[1] * lo, f, r, LU[lk], Y + 0.003, WHT);
        }
      }
    }
    addMesh(mk.build(), SK ? SK.marks() : basicVC, false, !!SK);
    var textGroups = {};
    city.roadTexts.forEach(function (t) {
      if (!textGroups[t.text]) textGroups[t.text] = new GeoBuilder();
      var n = t.text.length;
      textGroups[t.text].rect(t.x + Math.sin(t.rot) * n * 1.2, t.z + Math.cos(t.rot) * n * 1.2, 2.0, n * 2.4, t.rot + Math.PI, Y + 0.005, 0xffffff);
    });
    Object.keys(textGroups).forEach(function (txt) { addMesh(textGroups[txt].build(), SK ? SK.text(TG.tex.roadText(txt)) : new THREE.MeshBasicMaterial({ map: TG.tex.roadText(txt), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false, false); });

    // 건물
    var walls = { apt: new GeoBuilder(), office: new GeoBuilder(), shop: new GeoBuilder(), tower: new GeoBuilder() };
    if (SK) ['office', 'tower'].forEach(function (st) { walls[st].box = function (cx, cy, cz, w, h, d, tint) { SK.wallBox(st, cx, cy, cz, w, h, d, tint); }; });
    var roofs = new GeoBuilder(), strips = [new GeoBuilder(), new GeoBuilder(), new GeoBuilder()], labels = new GeoBuilder(), glass = new GeoBuilder();
    var tints = { apt: [0xf1efe9, 0xe8e3d6, 0xdfe4ea], office: [0xffffff, 0xd8dee6, 0xc9d3dd], shop: [0xffffff, 0xe6d9c8, 0xd9cfc0], tower: [0x9fc4e8, 0x8fd0c8, 0xd9c39a] };
    // 🏢 1:1 지도(realBuildings)에서는 **네모 블록 건물을 그리지 않는다** — 그 자리에 실제 윤곽이 선다(js/realbuild.js).
    var skipBlocks = !!(TG.MAP && TG.MAP.realBuildings);
    (skipBlocks ? [] : city.buildings).forEach(function (b) {
      if (SK) { SK.building(b); return; }
      var w = b.x1 - b.x0, dd = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, tint = tints[b.style][b.seed % 3];
      if (b.style === 'tower') {   // 고층 타워: 본체 + 셋백 상층부 + 크라운 + 첨탑/헬리패드(심시티 느낌의 스카이라인)
        var h1 = b.h * 0.62, w2 = w * 0.78, d2 = dd * 0.78;
        walls.tower.box(cx, h1 / 2 + 0.2, cz, w, h1, dd, tint, { sidesOnly: true, uvScale: [3, 3] });
        walls.tower.box(cx, h1 + (b.h - h1) / 2 + 0.2, cz, w2, b.h - h1, d2, tint, { sidesOnly: true, uvScale: [3, 3] });
        roofs.box(cx, h1 + 0.3, cz, w + 0.2, 0.5, dd + 0.2, 0x3a3f47, { noBottom: true });
        roofs.box(cx, b.h + 0.3, cz, w2 + 0.2, 0.5, d2 + 0.2, 0x3a3f47, { noBottom: true });
        roofs.box(cx, b.h + 1.2, cz, w2 * 0.55, 1.8, d2 * 0.55, 0x2b2f36, {});
        if (b.seed % 3 === 0) { roofs.box(cx, b.h + 6, cz, 0.5, 9, 0.5, 0xc9ccd0, {}); roofs.box(cx, b.h + 10.6, cz, 0.9, 0.5, 0.9, 0xff4040, {}); }
        else if (b.seed % 3 === 1) roofs.cylinder(cx, b.h + 0.55, cz, Math.min(w, dd) * 0.28, Math.min(w, dd) * 0.28, 0.2, 16, 0xe9ecef, true);
        else for (var sp = 0; sp < 3; sp++) roofs.box(cx - w2 * 0.3 + sp * w2 * 0.3, b.h + 2.4, cz, 0.3, 4.2 - sp, 0.3, 0xc9ccd0, {});
        return;
      }
      walls[b.style].box(cx, b.h / 2 + 0.2, cz, w, b.h, dd, tint, { sidesOnly: true, uvScale: [4, 3] });
      roofs.box(cx, b.h + 0.2, cz, w + 0.3, 0.4, dd + 0.3, b.style === 'apt' ? 0x8b8f96 : 0x5d6168, { noBottom: true });
      roofs.box(cx - w * 0.25, b.h + 1.3, cz - dd * 0.2, Math.min(4, w * 0.3), 2.2, Math.min(3, dd * 0.3), 0x9aa0a6, {});
      roofs.cylinder(cx + w * 0.25, b.h + 0.4, cz + dd * 0.2, 1.1, 1.1, 2.4, 8, 0xd9d9d0, true);
      for (var a = 0; a < 3; a++) roofs.box(cx - w * 0.3 + a * w * 0.25, b.h + 0.65, cz + dd * 0.35, 0.9, 0.7, 0.5, 0xc9ccd0, {});
      if (b.style === 'shop') {
        // 상가 간판 띠. 전에는 벽 길이와 상관없이 **16m 마다 반복**해서 건물이 끝나는 자리에서 글자가 반쪽으로
        // 잘렸고, 앞면(가로 w)과 옆면(가로 dd)의 길이가 달라 **글자 크기도 벽마다 달랐다** —
        // 소유자 「글씨들이 일정한 규칙으로 써져야 하는데 가로쓰기인지 모를 정도로 규칙적이지 않아」.
        // 규칙 세 가지: ① 낱말 한 칸 = **4.2m 고정**(어느 벽에서도 글자 크기가 같다) ② 벽에는 **온전한 칸만** 붙인다
        // ③ 남는 자리는 흰 띠로 둔다(가게 사이 여백처럼 보인다). 글자는 늘 칸 가운데에 가로로 앉는다.
        var SBW = 4.2, SBU = SBW * 4, sb = strips[b.seed % 3];   // 텍스처 한 장 = 낱말 4칸
        roofs.box(cx, 3.6, cz, w + 0.28, 1.1, dd + 0.28, 0xffffff, { sidesOnly: true });   // 띠 몸통(흰색)
        var bandW = w + 0.32, bandD = dd + 0.32, OB = 0.16;   // 띠 몸통(0.14) 바로 바깥에 글자 판을 붙인다
        [[cx, b.z1 + OB, bandW, 0], [cx, b.z0 - OB, bandW, Math.PI],
         [b.x1 + OB, cz, bandD, Math.PI / 2], [b.x0 - OB, cz, bandD, -Math.PI / 2]].forEach(function (F) {
          var n = Math.floor(F[2] / SBW); if (n < 1) return;
          sb.vquad(F[0], 3.6, F[1], n * SBW, 1.1, F[3], 0xffffff, [SBU, 1.1]);
        });
        glass.box(cx, 1.5, cz, w + 0.05, 2.4, dd + 0.05, 0x3a5470, { sidesOnly: true });
      }

      if (b.style === 'apt') {
        for (var fl = 1; fl * 3 < b.h - 1; fl++) roofs.box(cx, fl * 3 + 0.2, cz, w + 1.2, 0.18, dd + 1.2, 0xd6d3cb, { noBottom: true });
        // 동 이름표는 텍스처가 4:1 이다 — 판도 4:1 로 잡아야 글자가 늘어나지 않는다(전에는 폭만 건물에 맞춰 세로로 눌렸다)
        var lw = Math.min(5.6, w * 0.8), lh = lw / 4;
        labels.vquad(cx, b.h - 2.2, b.z0 - 0.05, lw, lh, Math.PI, 0xffffff, null); labels.vquad(cx, b.h - 2.2, b.z1 + 0.05, lw, lh, 0, 0xffffff, null);
      }
    });
    // 랜드마크(강남·서초 축약): 무역센터형 계단식 유리 타워 + 전시장 / 법원(백색 열주) / 예술의전당형 돔 / 강남대로 쌍둥이 타워 / 종합운동장형 원형 경기장
    (city.landmarks || []).forEach(function (L) {
      var lg = SK ? { box: function () {} } : glass;   // 새 그림에서는 창이 외벽 무늬에 들어 있다
      var body = function (kind, cx, cy, cz, w, h, d, c) { if (SK) SK.body(kind, roofs, cx, cy, cz, w, h, d, c); else roofs.box(cx, cy, cz, w, h, d, c, {}); };
      var w = L.x1 - L.x0, dd = L.z1 - L.z0, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
      if (L.kind === 'trade') {
        var tx = L.x1 - 16, tz = L.z0 + 18;
        for (var s = 0; s < 4; s++) walls.tower.box(tx - s * 2.2, 0.2 + (s + 0.5) * 27, tz, 22 - s * 3, 27, 22, 0x9fc4e8, { sidesOnly: true, uvScale: [3, 3] });
        roofs.box(tx - 6.6, 108.4, tz, 13, 0.6, 22, 0x3a3f47, { noBottom: true }); roofs.box(tx - 6.6, 112, tz, 0.5, 8, 0.5, 0xc9ccd0, {}); roofs.box(tx - 6.6, 116.4, tz, 1.0, 0.6, 1.0, 0xff4040, {});
        body('office', cx - 8, 7.2, cz + dd * 0.22, w - 20, 14, dd * 0.5, 0xdfe3e8);                        // 전시장(넓고 낮은 유리·금속 지붕)
        lg.box(cx - 8, 6.5, cz + dd * 0.22, w - 19.5, 10, dd * 0.5 + 0.5, 0x3a5470, { sidesOnly: true });
        for (var a = 0; a < 6; a++) roofs.box(L.x0 + 6 + a * (w - 24) / 5, 15.2, cz + dd * 0.22, 1.2, 2.4, dd * 0.5, 0xb9bec4, {});   // 지붕 아치 뼈대
        roofs.box(cx, 0.35, cz - dd * 0.3, w * 0.9, 0.3, 10, 0xc9c5ba, {});                                 // 앞 광장
      } else if (L.kind === 'court') {
        body('dept', cx, 6.2, cz, w * 0.78, 12, dd * 0.55, 0xe9e6de);                                       // 법원 본관(백색)
        roofs.box(cx, 12.5, cz, w * 0.82, 0.8, dd * 0.6, 0x8b8f96, { noBottom: true });
        for (var c = 0; c < 9; c++) roofs.cylinder(L.x0 + w * 0.13 + c * (w * 0.74) / 8, 0.3, cz - dd * 0.29, 0.8, 0.8, 11.5, 10, 0xf2f0ea, true);   // 열주
        roofs.box(cx, 11.9, cz - dd * 0.29, w * 0.8, 1.0, 3, 0xe9e6de, {});
        roofs.box(cx, 0.6, cz - dd * 0.42, w * 0.5, 1.2, 3, 0xd7d3c8, {});                                   // 계단
        body('inst', cx - w * 0.3, 4.2, cz + dd * 0.35, w * 0.35, 8, dd * 0.2, 0xe4e1d9); body('inst', cx + w * 0.3, 4.2, cz + dd * 0.35, w * 0.35, 8, dd * 0.2, 0xe4e1d9);   // 별관
        roofs.cylinder(cx, 0.3, cz - dd * 0.42 - 6, 0.14, 0.12, 9, 6, 0x8f959c); roofs.box(cx, 9.5, cz - dd * 0.42 - 6, 1.2, 0.8, 0.05, 0xffffff, {});   // 국기 게양대
      } else if (L.kind === 'arts') {
        var r = Math.min(w, dd) * 0.28;
        roofs.cylinder(cx, 0.3, cz, r, r, 10, 28, 0xd9d3c4, true);                                           // 드럼
        roofs.cylinder(cx, 10.3, cz, r * 1.08, r * 0.9, 3, 28, 0x6b5d4c, true);                              // 갓 모양 처마
        roofs.cylinder(cx, 13.3, cz, r * 0.8, r * 0.35, 6, 28, 0x8a7a63, true);                              // 돔(원뿔대)
        roofs.cylinder(cx, 19.3, cz, r * 0.35, 0.6, 3, 16, 0x8a7a63, true);
        body('dept', cx - w * 0.3, 5.2, cz + dd * 0.3, w * 0.3, 10, dd * 0.25, 0xd9d3c4); body('dept', cx + w * 0.3, 5.2, cz + dd * 0.3, w * 0.3, 10, dd * 0.25, 0xd9d3c4);   // 음악당·미술관
        roofs.box(cx, 0.3, cz - dd * 0.3, w * 0.8, 0.25, dd * 0.25, 0xc9c5ba, {});
      } else if (L.kind === 'twin') {
        for (var t = -1; t <= 1; t += 2) { walls.office.box(cx + t * w * 0.22, 0.2 + 34, cz, w * 0.3, 68, dd * 0.55, 0xb3563a, { sidesOnly: true, uvScale: [4, 3] }); roofs.box(cx + t * w * 0.22, 68.5, cz, w * 0.32, 0.6, dd * 0.57, 0x4a2c22, { noBottom: true }); }
        glass.box(cx, 42, cz, w * 0.16, 4, dd * 0.3, 0x3a5470, {});                                          // 연결 다리
        body('lobby', cx, 2.2, cz, w * 0.75, 4.4, dd * 0.6, 0x9a4b33);                                       // 저층부
      } else if (L.kind === 'terminal') {   // 고속버스터미널: 긴 승강장 캐노피 + 대합실 + 서 있는 버스들
        body('dept', cx, 5.2, cz + dd * 0.22, w * 0.86, 10, dd * 0.36, 0xd9d6cf);                              // 대합실·상가
        lg.box(cx, 4.4, cz + dd * 0.22, w * 0.86 + 0.4, 5, dd * 0.36 + 0.4, 0x3a5470, { sidesOnly: true });
        roofs.box(cx, 7.4, cz - dd * 0.18, w * 0.9, 0.5, dd * 0.4, 0x8b8f96, { noBottom: true });                 // 승강장 캐노피
        for (var pc = 0; pc < 8; pc++) roofs.box(L.x0 + w * 0.08 + pc * (w * 0.84) / 7, 3.6, cz - dd * 0.18, 0.5, 7.4, 0.5, 0xb9bec4, {});
        for (var bb = 0; bb < 5; bb++) { var bx = L.x0 + w * 0.14 + bb * (w * 0.72) / 4; roofs.box(bx, 1.8, cz - dd * 0.2, 2.5, 3.2, 11, [0x2f6fd6, 0xd7262b, 0x2ea043, 0xf3c418, 0x1f4fa8][bb], {}); roofs.box(bx, 2.6, cz - dd * 0.2, 2.55, 1.0, 11.05, 0xdfe4ea, {}); }   // 정차한 고속버스
        roofs.box(cx, 0.3, cz - dd * 0.42, w * 0.9, 0.25, dd * 0.12, 0xc9c5ba, {});
        roofs.box(cx, 13.5, cz + dd * 0.22, w * 0.5, 2.2, 0.4, 0x1f4fa8, {});                                     // 옥상 간판 띠
      } else if (L.kind === 'gu') {   // 서초구청: 8층 백색 청사 + 앞 광장·국기 게양대·「서초구청」 표지
        body('hosp', cx, 14.2, cz + dd * 0.12, w * 0.62, 28, dd * 0.42, 0xe9ebee);
        for (var fl = 1; fl < 8; fl++) lg.box(cx, 1.5 + fl * 3.5, cz + dd * 0.12, w * 0.62 + 0.2, 1.6, dd * 0.42 + 0.2, 0x3a5470, { sidesOnly: true });
        roofs.box(cx, 28.6, cz + dd * 0.12, w * 0.66, 0.8, dd * 0.46, 0x9aa0a8, { noBottom: true });
        body('lobby', cx, 2.4, cz - dd * 0.22, w * 0.5, 4.8, dd * 0.2, 0xe2e4e8);                                 // 민원실(저층)
        roofs.box(cx, 0.3, cz - dd * 0.4, w * 0.8, 0.25, dd * 0.14, 0xc9c5ba, {});                                // 광장
        for (var fp = -1; fp <= 1; fp++) { roofs.cylinder(cx + fp * 4, 0.3, cz - dd * 0.44, 0.12, 0.1, 10, 6, 0x8f959c); roofs.box(cx + fp * 4 + 0.7, 9.3, cz - dd * 0.44, 1.4, 0.9, 0.05, fp === 0 ? 0xffffff : 0x2f6fd6, {}); }   // 국기·구기
        roofs.box(cx, 5.6, cz - dd * 0.22 - dd * 0.1 - 0.3, w * 0.36, 1.2, 0.3, 0x1f4fa8, {});                    // 정문 간판 띠
      } else if (L.kind === 'library') {   // 국립중앙도서관: 낮고 넓은 석재 본관 + 긴 가로 창띠 + 앞 광장
        body('dept', cx, 8.2, cz + dd * 0.08, w * 0.74, 16, dd * 0.44, 0xe3ded2);
        for (var lb = 0; lb < 4; lb++) lg.box(cx, 3.0 + lb * 3.6, cz + dd * 0.08, w * 0.75, 1.5, dd * 0.44 + 0.2, 0x44607e, { sidesOnly: true });
        roofs.box(cx, 16.6, cz + dd * 0.08, w * 0.78, 0.9, dd * 0.48, 0x8b8f96, { noBottom: true });
        body('lobby', cx, 2.6, cz - dd * 0.26, w * 0.44, 5.2, dd * 0.16, 0xece7db);                          // 열람동(저층)
        roofs.box(cx, 0.32, cz - dd * 0.42, w * 0.8, 0.28, dd * 0.16, 0xc9c5ba, {});                         // 앞 광장
        for (var lt = -1; lt <= 1; lt += 2) roofs.box(cx + lt * w * 0.3, 1.4, cz - dd * 0.42, 1.6, 2.8, 1.6, 0xd7d3c8, {});   // 광장 조형물
      } else if (L.kind === 'hospital') {   // 서울성모병원: 흰 병동 타워 + 저층 외래동 + 응급실 캐노피 + 옥상 헬리포트
        var hx = cx, hz = cz + dd * 0.06;
        walls.office.box(hx, 0.2 + 21, hz, w * 0.5, 42, dd * 0.36, 0xf2f4f6, { sidesOnly: true, uvScale: [3, 5] });
        roofs.box(hx, 42.4, hz, w * 0.54, 0.8, dd * 0.4, 0xdfe3e8, { noBottom: true });
        roofs.cylinder(hx, 43.0, hz, Math.min(w, dd) * 0.11, Math.min(w, dd) * 0.11, 0.3, 20, 0x6f7680, true);   // 헬리포트
        roofs.cylinder(hx, 43.4, hz, Math.min(w, dd) * 0.075, Math.min(w, dd) * 0.075, 0.12, 20, 0xf4f6f8, true);
        body('hosp', hx, 4.6, cz - dd * 0.28, w * 0.66, 9.2, dd * 0.2, 0xe9ecef);                            // 외래·응급동
        roofs.box(hx, 9.6, cz - dd * 0.28, w * 0.68, 0.7, dd * 0.24, 0x9aa0a8, { noBottom: true });
        roofs.box(hx, 3.2, cz - dd * 0.42, w * 0.3, 0.35, 5.5, 0xdfe3e8, {});                                 // 응급실 진입 캐노피
        for (var hp = -1; hp <= 1; hp += 2) roofs.cylinder(hx + hp * w * 0.14, 0.3, cz - dd * 0.42, 0.16, 0.14, 3.1, 8, 0xb9bec4);
        roofs.box(hx, 2.1, cz - dd * 0.42 - 2.6, 3.4, 1.1, 0.3, 0xd7262b, {});                                // 응급(적색 띠)
        roofs.box(hx, 0.32, cz - dd * 0.5, w * 0.7, 0.28, dd * 0.1, 0xc9c5ba, {});
      } else if (L.kind === 'stadium') {
        var rs = Math.min(w, dd) * 0.42;
        roofs.cylinder(cx, 0.3, cz, rs, rs * 1.04, 14, 36, 0xd8d3ca, false);                                  // 관중석 외벽
        roofs.cylinder(cx, 0.3, cz, rs * 0.55, rs * 0.55, 0.3, 36, 0x4c9a4a, true);                            // 그라운드
        for (var q = 0; q < 12; q++) { var ang = q / 12 * Math.PI * 2; roofs.box(cx + Math.cos(ang) * rs * 1.0, 16, cz + Math.sin(ang) * rs * 1.0, 1.4, 6, 1.4, 0xb9bec4, { rotY: -ang }); }   // 조명탑
        roofs.cylinder(cx, 13.8, cz, rs * 1.06, rs * 0.7, 1.2, 36, 0xc9ccd0, false);                            // 지붕 링
      }
    });
    TG.mats.facade = TG.mats.facade || [];
    Object.keys(walls).forEach(function (st) { if (!walls[st].empty()) { var fm = new THREE.MeshLambertMaterial({ map: TG.tex.facade(st), vertexColors: true }); TG.mats.facade.push(fm); addMesh(walls[st].build(), fm, true, true); } });
    addMesh(roofs.build(), lambertVC, true, false);
    addMesh(glass.build(), SK ? SK.glass() : new THREE.MeshLambertMaterial({ vertexColors: true }), false, !!SK);
    strips.forEach(function (s, k) { if (!s.empty()) addMesh(s.build(), new THREE.MeshLambertMaterial({ map: TG.tex.shopStrip(k + 1), vertexColors: true }), false, false); });
    if (!labels.empty()) addMesh(labels.build(), new THREE.MeshBasicMaterial({ map: TG.tex.label('101동', '#1f4fa8'), transparent: true, side: THREE.DoubleSide }), false, false);

    // 나무·가로등·표지판 기둥·전봇대·전선·버스정류장
    var props = new GeoBuilder(), wires = new GeoBuilder();
    // 스텁 끝 차단봉(황·흑 줄무늬): 「막다른 길」 표시
    city.walls.forEach(function (W) {
      if (!W.stub) return;
      var vert = Math.abs(W.x2 - W.x1) < 0.01, cx = (W.x1 + W.x2) / 2, cz = (W.z1 + W.z2) / 2, len = vert ? Math.abs(W.z2 - W.z1) : Math.abs(W.x2 - W.x1);
      props.box(cx, 0.55, cz, vert ? 0.3 : len, 0.5, vert ? len : 0.3, 0xf2c200, {});
      for (var k = -1; k <= 1; k++) props.box(cx + (vert ? 0 : k * len / 3), 0.55, cz + (vert ? k * len / 3 : 0), vert ? 0.32 : 1.2, 0.52, vert ? 1.2 : 0.32, 0x15171a, {});
      props.box(cx, 0.15, cz, vert ? 0.4 : len + 0.2, 0.3, vert ? len + 0.2 : 0.4, 0xc9c5ba, {});
    });
    if (SK) SK.buildings();
    city.trees.forEach(function (t) {
      if (SK) { SK.tree(t.x, 0.2, t.z, t.s, false); TG.facReg('tree', t.x, t.z, 0.2 * t.s, 0.2, 2.4 * t.s); return; }
      props.cylinder(t.x, 0.2, t.z, 0.2 * t.s, 0.14 * t.s, 2.2 * t.s, 6, 0x6b4a2b); TG.facReg('tree', t.x, t.z, 0.2 * t.s, 0.2, 2.4 * t.s);
      var col = [0x4f8a3a, 0x5c9a42, 0x437a33][Math.floor(t.s * 10) % 3];
      if (Math.floor(t.s * 100) % 2 === 0) { props.cylinder(t.x, 1.8 * t.s, t.z, 1.9 * t.s, 0.9 * t.s, 2.0 * t.s, 7, col, false); props.cylinder(t.x, 3.2 * t.s, t.z, 1.4 * t.s, 0.15, 2.0 * t.s, 7, col, true); }
      else { props.cylinder(t.x, 2.0 * t.s, t.z, 1.2 * t.s, 1.9 * t.s, 1.4 * t.s, 8, col, false); props.cylinder(t.x, 3.4 * t.s, t.z, 1.9 * t.s, 0.9 * t.s, 1.6 * t.s, 8, col, true); }
    });
    if (SK) city.lamps.forEach(function (l) { SK.L.lamps.push([l.x + Math.sin(l.rot) * 2.3, l.z + Math.cos(l.rot) * 2.3]); });
    city.lamps.forEach(function (l) {
      props.cylinder(l.x, 0.2, l.z, 0.14, 0.1, 7, 6, 0x8f959c); TG.facReg('lamp', l.x, l.z, 0.14, 0.2, 7.2);
      var fx = Math.sin(l.rot), fz = Math.cos(l.rot);
      props.box(l.x + fx * 1.2, 7, l.z + fz * 1.2, 0.16, 0.16, 2.4, 0x8f959c, { rotY: l.rot }); props.box(l.x + fx * 2.3, 6.85, l.z + fz * 2.3, 0.5, 0.22, 0.9, 0xfff2c8, { rotY: l.rot });
    });
    city.signs.forEach(function (s) { props.cylinder(s.x, 0.2, s.z, 0.06, 0.05, 2.9, 5, 0x8f959c); TG.facReg('sign', s.x, s.z, 0.06, 0.2, 3.1); });
    for (var pi = 0; pi < xs.length; pi++) {
      var prev = null;
      for (var pz = zs[0] + 16; pz < zs[zs.length - 1]; pz += 32) {
        if (Math.abs(pz - city.nearestZ(pz)) < 16) continue;
        if (zs.some(function (zj, jj) { return Math.abs(pz - zj) < hH[jj] + 3; })) continue;   // 넓은 도로(남부순환로 반폭 17m)는 16m 로 모자랐다 — 전주가 차도 안에 섰다(2026-09-17 전체 점검)
        var px = xs[pi] - hV[pi] - 2.6;
        props.cylinder(px, 0.2, pz, 0.17, 0.13, 9.5, 6, 0x7a6a58); TG.facReg('upole', px, pz, 0.17, 0.2, 9.7); props.box(px, 9.2, pz, 0.12, 0.12, 1.8, 0x5a4a3a, {}); props.box(px, 8.6, pz, 0.12, 0.12, 1.4, 0x5a4a3a, {});
        if (prev && pz - prev[2] < 40) { wires.beam([prev[0], 9.3, prev[2] + 0.8], [px, 9.3, pz + 0.8], 0.02, 0x222222); wires.beam([prev[0], 9.3, prev[2] - 0.8], [px, 9.3, pz - 0.8], 0.02, 0x222222); wires.beam([prev[0], 8.7, prev[2]], [px, 8.7, pz], 0.02, 0x222222); }
        prev = [px, 0, pz];
      }
    }
    var shelters = new GeoBuilder(), busSigns = new GeoBuilder();
    for (var bi = 0; bi < xs.length - 1; bi++) for (var bj = 0; bj < zs.length; bj++) {
      if ((bi + bj) % 3 !== 1) continue;
      var sx = (xs[bi] + xs[bi + 1]) / 2 + 10, sz = zs[bj] + hH[bj] + 1.6;
      shelters.box(sx, 2.6, sz, 4.2, 0.12, 1.6, 0x2f3d4c, {}); shelters.box(sx - 2.0, 1.3, sz, 0.1, 2.6, 1.6, 0x8f959c, {}); shelters.box(sx + 2.0, 1.3, sz, 0.1, 2.6, 1.6, 0x8f959c, {});
      shelters.box(sx, 1.4, sz + 0.75, 4.2, 2.2, 0.06, 0x5a7a9a, {}); shelters.box(sx, 0.55, sz + 0.3, 3.2, 0.08, 0.4, 0x8a6a4a, {});
      props.cylinder(sx + 2.6, 0.2, sz - 0.4, 0.05, 0.05, 2.8, 5, 0x8f959c); TG.facReg('shelter', sx, sz, 0.8, 0, 2.7); TG.facReg('busSign', sx + 2.6, sz - 0.4, 0.05, 0.2, 3.0);
      busSigns.vquad(sx + 2.6, 2.4, sz - 0.52, 0.5, 1.0, Math.PI, 0xffffff, null);   // 판을 기둥 앞으로(전에는 기둥이 판 가운데를 가렸다)
      props.box(sx + 2.6, 2.4, sz - 0.49, 0.54, 1.04, 0.05, 0x9aa2ab, {});
      props.cylinder(sx - 3.2, 0.2, sz, 0.28, 0.28, 0.8, 8, 0x3a3f45, true); TG.facReg('bin', sx - 3.2, sz, 0.28, 0.2, 1.0);
    }
    // ---- 지하철역 출입구 + 역 이름 표지 ----
    // 실제 서초구 역 위치에 세운다(2호선 서초대로: 방배 → 서초 → 교대 → 강남).
    // 표지는 역마다 다른 텍스처라 노선별로 묶어 그린다.
    var swFaces = {};
    (city.subways || []).forEach(function (S) {
      var f = [Math.sin(S.rot), Math.cos(S.rot)], r = [-f[1], f[0]];
      function P(a, b) { return [S.x + f[0] * b + r[0] * a, S.z + f[1] * b + r[1] * a]; }
      var c0 = P(0, 0);
      props.box(c0[0], 0.55, c0[1], 3.6, 1.1, 2.6, 0xdfe3e8, {}); TG.facReg('subway', c0[0], c0[1], 1.3, 0, 1.3);                     // 계단 입구 옹벽
      props.box(c0[0], 1.18, c0[1], 3.8, 0.16, 2.8, 0xb9bec4, { noBottom: true });     // 테두리
      var mouth = P(0, 1.0);   // 계단 입구는 도로 쪽으로 열린다
      props.box(mouth[0], 0.35, mouth[1], 3.0, 0.7, 0.6, 0x2a2e33, {});                // 어두운 계단 입구
      for (var hr = -1; hr <= 1; hr += 2) {                                            // 난간
        var a0 = P(hr * 1.7, -1.2), a1 = P(hr * 1.7, 1.2);
        props.cylinder(a0[0], 1.1, a0[1], 0.05, 0.05, 1.0, 6, 0xa9b0b8);
        props.cylinder(a1[0], 1.1, a1[1], 0.05, 0.05, 1.0, 6, 0xa9b0b8);
        props.box((a0[0] + a1[0]) / 2, 2.0, (a0[1] + a1[1]) / 2, 0.07, 0.07, 2.4, 0xa9b0b8, { rotY: S.rot });
      }
      var pole = P(2.5, 0);
      props.cylinder(pole[0], 0.2, pole[1], 0.09, 0.08, 3.0, 8, 0x6f7680); TG.facReg('swSign', pole[0], pole[1], 0.09, 0.2, 3.2);             // 표지 기둥
      var key = 'sw:' + S.name;
      (swFaces[key] = swFaces[key] || { S: S, gb: new GeoBuilder() });
      // 판을 기둥(반지름 0.09m) 앞으로 0.16m 내고 뒤를 회색 판으로 막는다 — 기둥이 역 이름 가운데를 가리고 있었다
      var swN = [Math.sin(S.rot + Math.PI), Math.cos(S.rot + Math.PI)];
      swFaces[key].gb.vquad(pole[0] + swN[0] * 0.16, 2.55, pole[1] + swN[1] * 0.16, 2.3, 0.78, S.rot + Math.PI, 0xffffff, null);   // 앞면이 도로를 보게(그냥 S.rot 이면 글씨가 뒤집혀 보인다)
      props.box(pole[0] + swN[0] * 0.13, 2.55, pole[1] + swN[1] * 0.13, 2.34, 0.82, 0.05, 0x9aa2ab, { rotY: S.rot });

    });
    Object.keys(swFaces).forEach(function (k) {
      var e = swFaces[k];
      addMesh(e.gb.build(), new THREE.MeshBasicMaterial({ map: TG.tex.subwaySign(e.S.name, e.S.lines, e.S.colors), transparent: true, side: THREE.DoubleSide }), false, false);
    });

    // ---- 서초동 향나무(서울특별시 기념물) ----
    // 담장을 두른 작은 마당 안에 굵고 낮은 향나무 한 그루 + 안내석. 서초구를 한눈에 알리는 표식이다.
    var monFaces = new GeoBuilder();
    (city.monuments || []).forEach(function (M) {
      if (M.kind !== 'juniper') return;
      var R = M.r;
      props.box(M.x, 0.16, M.z, R * 2, 0.3, R * 2, 0xd9d3c4, {});                       // 마당(마사토)
      for (var wq = 0; wq < 4; wq++) {                                                  // 낮은 담장 네 면
        var hor = wq % 2 === 0, sgn = wq < 2 ? 1 : -1;
        props.box(M.x + (hor ? 0 : sgn * R), 0.55, M.z + (hor ? sgn * R : 0), hor ? R * 2 : 0.35, 0.8, hor ? 0.35 : R * 2, 0xb9a98c, {});
      }
      props.box(M.x, 0.62, M.z - R + 0.2, 2.6, 0.9, 0.4, 0x8a7a63, {});                 // 출입구 문지방
      // 향나무: 수백 년 묵은 나무라 **줄기가 굵고 낮으며 수관이 옆으로 넓게 퍼진다**(뾰족한 침엽수와 다르다).
      props.cylinder(M.x, 0.3, M.z, 0.95, 0.72, 2.6, 12, 0x6b5340, true); TG.facReg('bigtree', M.x, M.z, 0.95, 0.3, 6.6);              // 굵은 밑동
      props.cylinder(M.x - 0.35, 2.9, M.z + 0.2, 0.56, 0.34, 1.8, 10, 0x6b5340, true);  // 살짝 기운 줄기
      if (SK) { SK.tree(M.x, 0.1, M.z, 1.55, true); for (var jq = 0; jq < 5; jq++) SK.tree(M.x + Math.cos(jq * 1.257 + 0.3) * 3.6, 0.6, M.z + Math.sin(jq * 1.257 + 0.3) * 3.6, 0.8, true); }
      for (var br = 0; br < (SK ? 0 : 7); br++) {
        var ba = br / 7 * Math.PI * 2 + 0.35, bl = 4.2 + (br % 3) * 1.0, by = 2.9 + (br % 2) * 0.7;
        props.box(M.x + Math.cos(ba) * bl * 0.5, by, M.z + Math.sin(ba) * bl * 0.5, bl, 0.3, 0.3, 0x6b5340, { rotY: -ba });   // 옆으로 뻗은 가지
        props.cylinder(M.x + Math.cos(ba) * bl, by - 0.5, M.z + Math.sin(ba) * bl, 2.5, 1.5, 1.5, 10, 0x2f6b3a, true);        // 가지 끝 잎덩이
      }
      if (!SK) { props.cylinder(M.x, 3.6, M.z, 5.4, 4.0, 1.9, 16, 0x35753f, true);                 // 넓게 퍼진 수관(아래층)
      props.cylinder(M.x, 5.3, M.z, 3.9, 2.2, 1.5, 14, 0x2f6b3a, true);                 // 수관(위층)
      props.cylinder(M.x, 6.6, M.z, 2.0, 0.7, 1.1, 12, 0x35753f, true); }                 // 꼭대기(둥글게 마감)
      for (var pr = 0; pr < 3; pr++) {                                                   // 가지를 받친 지주목(노거수 보호)
        var pa = pr / 3 * Math.PI * 2 + 0.9;
        props.cylinder(M.x + Math.cos(pa) * 4.0, 0.3, M.z + Math.sin(pa) * 4.0, 0.11, 0.09, 3.0, 6, 0x8a7250);
      }
      // 안내석
      var sx2 = M.x + R - 2.4, sz2 = M.z - R + 2.4;
      props.box(sx2, 0.55, sz2, 1.8, 1.1, 0.5, 0x4a3b2c, {});
      monFaces.vquad(sx2, 1.05, sz2 - 0.28, 1.6, 0.8, 0, 0xffffff, null);
    });
    if (!monFaces.empty()) addMesh(monFaces.build(), new THREE.MeshBasicMaterial({ map: TG.tex.stoneLabel('서초동 향나무', '서울특별시 기념물'), transparent: true, side: THREE.DoubleSide }), false, false);

    addMesh(props.build(), lambertVC, true, false);
    addMesh(wires.build(), new THREE.MeshBasicMaterial({ vertexColors: true }), false, false);
    addMesh(shelters.build(), lambertVC, true, false);
    addMesh(busSigns.build(), new THREE.MeshBasicMaterial({ map: TG.tex.busStop(), side: THREE.DoubleSide }), false, false);
    var signFaces = {}, signBacks = new GeoBuilder();
    // 표지판 판은 **기둥 앞으로 0.12m** 낸다. 전에는 판의 중심이 기둥 축과 같아서 기둥(반지름 0.06m)이
    // 판 가운데를 위아래로 가로질렀고, 같은 면에 겹쳐 z-싸움까지 났다 —
    // 소유자 「모든 교통표지판과 보행자 신호등이 기둥에 가려져 있어, 표지판과 신호등만 잘 보이게 화면을 수정해줘」.
    // 뒷면은 회색 판으로 막는다(표지 그림이 뒤에서 좌우로 뒤집혀 보이던 것도 같이 없어진다).
    city.signs.forEach(function (s) {
      var nx = Math.sin(s.rot), nz = Math.cos(s.rot);
      (signFaces[s.kind] = signFaces[s.kind] || new GeoBuilder()).vquad(s.x + nx * 0.12, 2.75, s.z + nz * 0.12, 0.9, 0.9, s.rot, 0xffffff, null);
      signBacks.box(s.x + nx * 0.09, 2.75, s.z + nz * 0.09, 0.94, 0.94, 0.05, 0x9aa2ab, { rotY: s.rot });
    });

    if (!signBacks.empty()) addMesh(signBacks.build(), lambertVC, true, false);
    Object.keys(signFaces).forEach(function (k) { addMesh(signFaces[k].build(), new THREE.MeshBasicMaterial({ map: TG.tex.sign(k), transparent: true, side: THREE.DoubleSide }), false, false); });

    // 신호등: 접근로마다 교차로 건너편 우측 모서리 기둥 + 암 + 머리(차로 위). 4차로면 암을 길게 뽑아 두 차로를 덮는다.
    // 보행등은 **더 크게** 그린다 — 길 건너에서 읽어야 하는데 작아서 잘 안 보였다(소유자: 「보행자신호등도 잘 보이게」).
    var sigPoles = {}, heads = [], SM = 0.426, PM = 0.462, SBK = 0x050607, SPO = 0x5d636a, headGeo = new THREE.PlaneGeometry(SM * 4, SM), pedGeo = new THREE.PlaneGeometry(PM, PM * 3);   // 한 칸 크기: 실물 355mm 비율 그대로 차량등 1.2배 · 보행등 1.3배(폰 화면에서 읽히게 — 설계값). 보행등 3구 = 적색 사람 · 녹색 사람 · 초 표시판
    // 신호등 머리 재질은 signals.update 가 매 프레임 갈아 끼운다. 그 전에 렌더하면 material 이 null 이라 three 가 죽는다 — 보이지 않는 임시 재질을 물려 둔다.
    var headHold = new THREE.MeshBasicMaterial({ visible: false });
    for (var hi = 0; hi < xs.length; hi++) for (var hj = 0; hj < zs.length; hj++) {
      var sp = new GeoBuilder();   // 이 교차로의 기둥·팔·함체
      var nd = city.nodes[hi][hj];
      for (var hd = 0; hd < 4; hd++) {
        // 이 접근로로 차가 올 수 있으면 신호등을 세운다 — 옆 교차로에서 오거나(nodeFrom),
        // 연결로에서 나오거나(exitFor), 짧은 스텁 도로에서 나오거나(hasStub). 스텁을 빼먹어
        // 방배로·신반포로 교차로와 잠원역 사거리가 사거리인데 신호등이 3개뿐이었다.
        var opp2 = (hd + 2) % 4;
        if (!city.nodeFrom(nd, opp2) && !city.exitFor(nd, opp2) && !city.hasStub(nd, opp2)) continue;
        var f2 = TG.DIR_VEC[hd], r2 = [-f2[1], f2[0]], rd2 = city.roadOf(nd, hd), halfA = city.halfOf(rd2.axis, rd2.idx), lanes = city.lanesOf(rd2.axis, rd2.idx);
        // 차량 신호등 기둥은 **보행 신호등과 같은 자리**(보도 바깥선)에 세운다 — 전에는 차도 가장자리에서 1.6m,
        // 즉 보도 한가운데라 걸어가는 사람 앞을 막았다(소유자: 「신호등 시설물 위치를 보행자 신호등 있는 곳에 같이」). 암은 그만큼 길어진다.
        // 기둥은 **이 접근로의 정지선 바로 옆**(진행 방향 오른쪽 보도)에 선다(소유자 지시).
        // 여기 달린 차량 신호등 머리는 반대편(-f2 로 오는) 운전자가 읽는다 — 그래야 정지선 옆에 두고도 보인다.
        var stopA = city.stopDist(nd, hd) + 0.9, sideA = city.sideOff(rd2.axis, rd2.idx) + 1.0;
        var px2 = nd.x - f2[0] * stopA + r2[0] * sideA, pz2 = nd.z - f2[1] * stopA + r2[1] * sideA;
        TG.facReg('signal', px2, pz2, 0.16, 0.2, 6.6, { node: nd.i + ',' + nd.j, d: hd });
        // 기둥: 받침판 + 위로 갈수록 가는 둥근 관(가로등은 달지 않는다 — 소유자 지시), 팔: 끝으로 가늘어지고 살짝 들린 관
        sp.box(px2, 0.215, pz2, 0.46, 0.03, 0.46, SPO, { rotY: TG.DIR_HEADING[hd] }); sp.cylinder(px2, 0.2, pz2, 0.17, 0.16, 0.45, 12, SPO); sp.cylinder(px2, 0.2, pz2, 0.135, 0.095, 6.6, 12, SPO, true);
        var headOff = cfg.LANE_OFF + cfg.LANE_W * (lanes - 1) / 2, armLen = sideA - headOff + 1.2, armY = function (t) { return 6.02 + 0.22 * t / armLen; };
        sp.tube([px2, armY(0), pz2], [px2 - r2[0] * armLen, armY(armLen), pz2 - r2[1] * armLen], 0.085, 0.045, 10, SPO); sp.cylinder(px2, 5.88, pz2, 0.135, 0.135, 0.28, 12, SPO, true);
        var hx = nd.x - f2[0] * stopA + r2[0] * headOff, hz = nd.z - f2[1] * stopA + r2[1] * headOff, HF = 0.24, HY = 5.6, hA = sideA - headOff;
        // 팔에서 내린 쇠붙이 두 개에 앞뒤 등을 등지게 단다
        [-0.5, 0.5].forEach(function (o) { var t = hA + o; sp.box(px2 - r2[0] * t, (armY(t) + HY + 0.1) / 2, pz2 - r2[1] * t, 0.05, armY(t) - HY - 0.1, 0.03, SPO, { rotY: TG.DIR_HEADING[hd] }); sp.box(px2 - r2[0] * t, HY + 0.1, pz2 - r2[1] * t, 0.05, 0.05, 0.16, SPO, { rotY: TG.DIR_HEADING[hd] }); });
        TG.sigBody(sp, hx + f2[0] * HF, HY, hz + f2[1] * HF, TG.DIR_HEADING[hd], 4, 1, SM, 0.18, SBK); TG.sigBody(sp, hx - f2[0] * HF, HY, hz - f2[1] * HF, TG.DIR_HEADING[hd] + Math.PI, 4, 1, SM, 0.18, SBK);
        var head = new THREE.Mesh(headGeo, headHold); head.position.set(hx + f2[0] * HF, HY, hz + f2[1] * HF); head.rotation.y = TG.DIR_HEADING[hd]; head.matrixAutoUpdate = false; head.updateMatrix(); scene.add(head);
        heads.push({ node: nd, d: hd, mesh: head, kind: 'veh', axis: (hd === 0 || hd === 2) ? 'v' : 'h' });
        // **건너기 전(정지선 앞) 4색 신호등.** 한국 교차로는 정지선 앞에도 있고 그 너머에도 있다
        // (소유자: 「신호등이 교차로 건너기전에 4색신호등이 있고 그 넘어에도 있어」).
        // 위 머리는 **건너편** 운전자가 읽는 것이라, 정작 이 접근로에서 정지선에 선 운전자에게는 뒷면만 보였다.
        // 같은 팔에 뒤를 보는 머리를 하나 더 달아, 정지선에 선 사람이 바로 위에서 읽게 한다.
        var nearH = new THREE.Mesh(headGeo, headHold);
        nearH.position.set(hx - f2[0] * HF, HY, hz - f2[1] * HF);
        nearH.rotation.y = TG.DIR_HEADING[hd] + Math.PI;
        nearH.matrixAutoUpdate = false; nearH.updateMatrix(); scene.add(nearH);
        heads.push({ node: nd, d: hd, mesh: nearH, kind: 'veh', near: true, axis: (hd === 0 || hd === 2) ? 'v' : 'h' });
        // 보행 신호등: 횡단보도 양쪽 끝 연석에 하나씩, 길 건너편을 향한다(건너려는 사람이 맞은편 신호를 본다). 기둥 3m + 머리(잔여시간 표시) + 보행자 작동 버튼함
        // 보행 신호등을 **차량 신호등과 같은 기둥**에 붙인다(소유자: 「보행신호폴과 차량신호폴을 하나로 합치고」).
        // 이 기둥은 반대편 접근로의 **정지선 옆 모퉁이**에 서 있다 — 즉 「횡단보도 전 정지선쯤」이고,
        // 건너려는 사람의 오른쪽이다. 기둥이 교차로당 8개 → **4개**로 줄어 횡단보도 앞에 선 사람이 잘 보인다.
        // **보행등 바로 위의 4색등은 없앴다.** 한국 도로에 그런 배치는 없다(소유자 지적) — v0.9.29 에서 내가 넣은 것이었다.
        // 「횡단보도에 선 사람 눈에 4색 신호가 안 보인다」는 문제는 v0.9.39 의 **정지선 앞 4색등**이 이미 해결했다.
        var yawP = Math.atan2(-r2[0], -r2[1]);                        // 머리는 길 건너편을 향한다(맞은편 사람이 읽는다)
        // 보행등은 **3구**다(소유자 제공 사진): 위 적색 사람 · 가운데 녹색 사람 · 아래 LED 숫자판. 칸마다 작은 차양.
        // 홍보담당 지적 — 「보행자 신호등 밑부분에 초가 나오는데 이 부분이 빠졌다」.
        // **기둥에서 떼어 팔(브래킷)에 단다.** 전에는 함체 중심이 기둥 중심(반지름 0.16m)과 거의 같아서
        // 기둥이 보행등 가운데를 위아래로 가로질렀다 — 사람 그림도, 남은 초 숫자도 반이 가려졌다
        // (소유자: 「모든 교통표지판과 보행자 신호등이 기둥에 가려져 있어, 표지판과 신호등만 잘 보이게」).
        // 실제 설치도 기둥에 브래킷으로 내어 단다. 0.42m 내면 함체(깊이 0.14)가 기둥 표면에서 0.19m 떨어진다.
        // (v0.10.210) 몸통은 앞뒤로 등면이 있는 한 덩어리, 한 칸 네모 비율은 별표 3 그대로. 위아래 두 팔로 기둥에 문다.
        var OUTP = 0.44, PY = 3.22, PD = 0.09;
        function pedBox(dx, dz, yaw) {
          [PY + PM * 1.1, PY - PM * 1.1].forEach(function (yy) { sp.tube([px2, yy, pz2], [px2 - dx * (OUTP - PD * 0.5), yy, pz2 - dz * (OUTP - PD * 0.5)], 0.022, 0.022, 6, SPO); sp.cylinder(px2, yy - 0.04, pz2, 0.135, 0.135, 0.08, 10, SPO, true); });
          TG.sigBody(sp, px2 - dx * (OUTP + PD), PY, pz2 - dz * (OUTP + PD), yaw, 1, 3, PM, PD, SBK, true); TG.sigBody(sp, px2 - dx * (OUTP - PD), PY, pz2 - dz * (OUTP - PD), yaw + Math.PI, 1, 3, PM, PD, SBK, true);
        }
        pedBox(r2[0], r2[1], yawP);
        sp.box(px2 - r2[0] * 0.17, 1.15, pz2 - r2[1] * 0.17, 0.15, 0.24, 0.10, 0xf0b90b, { rotY: yawP }); sp.box(px2 - r2[0] * 0.225, 1.12, pz2 - r2[1] * 0.225, 0.07, 0.07, 0.02, 0x20242a, { rotY: yawP });   // 보행자 작동 버튼함(기둥에 붙인다)
        var ph = new THREE.Mesh(pedGeo, headHold);
        // 판을 함체보다 **0.07m** 앞으로 뺀다 — 전에는 0.01m 차이라 거리가 멀어지면 함체에 묻혀 녹색이 안 보였다
        ph.position.set(px2 - r2[0] * (OUTP + PD), PY, pz2 - r2[1] * (OUTP + 0.14)); ph.rotation.y = yawP;
        ph.matrixAutoUpdate = false; ph.updateMatrix(); scene.add(ph);
        heads.push({ node: nd, d: (hd + 2) % 4, mesh: ph, kind: 'ped', axis: (hd === 0 || hd === 2) ? 'v' : 'h' });
        // **뒤쪽에서도 보이게** 같은 함체 뒤에 뒤를 보는 판을 하나 더 둔다.
        // 횡단보도 위에서는 앞(건너편 기둥)과 뒤(출발한 기둥) 둘 다 보행등이 보여야 한다
        // (소유자: 「횡단보도를 건널때 앞과 뒤에 보행자 신호등이 보여야 하는데 안보인다」).
        var phB = new THREE.Mesh(pedGeo, headHold);
        phB.position.set(px2 - r2[0] * (OUTP - PD), PY, pz2 - r2[1] * (OUTP - 0.14)); phB.rotation.y = yawP + Math.PI;
        phB.matrixAutoUpdate = false; phB.updateMatrix(); scene.add(phB);
        heads.push({ node: nd, d: (hd + 2) % 4, mesh: phB, kind: 'ped', back: true, axis: (hd === 0 || hd === 2) ? 'v' : 'h' });
        // 같은 기둥에 90° 돌려 하나 더 — 이 모퉁이에서 만나는 **직각 방향 횡단보도**의 보행등이다.
        // 기둥을 늘리지 않고 보행등 수를 늘린다(소유자: 「기둥 하나에 90도로 2곳에 신호를 보여줄 수 있고」).
        // 이쪽도 브래킷으로 내어 단다 — 전에는 둘이 기둥 자리에서 서로를 뚫고 지나갔다.
        var yawQ = Math.atan2(-f2[0], -f2[1]);
        pedBox(f2[0], f2[1], yawQ);
        var ph2 = new THREE.Mesh(pedGeo, headHold);
        ph2.position.set(px2 - f2[0] * (OUTP + PD), PY, pz2 - f2[1] * (OUTP + 0.14)); ph2.rotation.y = yawQ;
        ph2.matrixAutoUpdate = false; ph2.updateMatrix(); scene.add(ph2);
        heads.push({ node: nd, d: (hd + 1) % 4, mesh: ph2, kind: 'ped', axis: (hd === 0 || hd === 2) ? 'h' : 'v' });
        var ph2B = new THREE.Mesh(pedGeo, headHold);
        ph2B.position.set(px2 - f2[0] * (OUTP - PD), PY, pz2 - f2[1] * (OUTP - 0.14)); ph2B.rotation.y = yawQ + Math.PI;
        ph2B.matrixAutoUpdate = false; ph2B.updateMatrix(); scene.add(ph2B);
        heads.push({ node: nd, d: (hd + 1) % 4, mesh: ph2B, kind: 'ped', back: true, axis: (hd === 0 || hd === 2) ? 'h' : 'v' });
      }
      if (!sp.empty()) { var spM = lambertVC.clone(); TG.mats.ground.push(spM); sigPoles[nd.i + ',' + nd.j] = addMesh(sp.build(), spM, true, false); }
    }
    // (기둥·팔·함체는 교차로마다 따로 그린다 — 걸을 때 신호등을 가리는 기둥만 흐리게 하려고. 드로콜 +24)


    var hemi = new THREE.HemisphereLight(0xd6e6ff, 0x7f7256, 0.75); scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff0d2, 1.15);
    sun.position.set(60, 110, 40); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 10; sun.shadow.camera.far = 340;
    sun.shadow.camera.left = -90; sun.shadow.camera.right = 90; sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -90; sun.shadow.bias = -0.0012;
    if (SK) { if (!skipBlocks) SK.street(city, function (x, z) { return city.buildings.concat(city.landmarks || []).some(function (b) { return x > b.x0 - 1.9 && x < b.x1 + 1.9 && z > b.z0 - 1.9 && z < b.z1 + 1.9; }); }); SK.plant(); sun = SK.L.sun; } else { scene.add(sun); scene.add(sun.target); }
    if (!SK) scene.fog = new THREE.Fog(0xcfe0f3, 220, 1500);
    return { statics: statics, heads: heads, sigPoles: sigPoles, sun: sun, hemi: hemi, followSun: function (x, z) { if (SK) { SK.focus(x, z); return; } sun.position.set(x + 60, this.sunHeight || 110, z + 40); sun.target.position.set(x, 0, z); sun.target.updateMatrixWorld(); } };
  };
})();
