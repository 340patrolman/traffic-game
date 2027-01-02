/* 🚗 실제처럼 근무(v0.10.196) — 차. 차체 모양은 게임이 쓰던 js/carbody.js 그대로이고, 칠·유리·등화·바퀴만 실제처럼 바꾼다.
   차종마다 한 번에 그린다(InstancedMesh): 칠 색·바퀴 돌기·앞바퀴 꺾임·제동등·방향지시등은 차마다 다른 값으로 셰이더에 넘긴다 → 차 90대가 그리기 스무 번 안팎.
   가까운 차만 온전한 모양, 먼 차는 옆모습만 살린 가벼운 모양. 그림자는 언제나 가벼운 모양으로 만든다.
   버스는 앞뒤가 둥근 저상버스 모양을 새로 만들었다(차 이름·회사 표시·노선 번호 없음). */
TG.RealCars = function (L, max) {
  var T3 = THREE, self = this, S = L.scene, MARK = 0xf000f0, N = max || 96;
  var HEX = { glass: 0x1b2530, tail: 0xc4161a, light: 0xfff8e4, plate: 0xf4f4ec, rim: 0xb9bec5 };
  function lin(h) { var c = new T3.Color(h); return c.convertSRGBToLinear(); }
  // 실제 도로에 많은 색: 흰·검정·회색·은색이 열에 아홉
  var PAL = [[0.30, 0xf2f3f3], [0.50, 0x17191c], [0.66, 0x6b7076], [0.78, 0xb9bdc1], [0.84, 0x33373c], [0.89, 0x22406b], [0.93, 0x7a1f24], [0.96, 0x8d8370], [1.01, 0x2f4a3f]].map(function (p) { return [p[0], lin(p[1])]; });
  var TAXI = [[0.62, lin(0xe07a2f)], [0.86, lin(0xc9cdd1)], [1.01, lin(0xf2f3f3)]];
  function pick(P, h) { for (var i = 0; i < P.length; i++) if (h < P[i][0]) return P[i][1]; return P[0][1]; }

  // ───── 재질: aK 0 그대로 · 1 칠 · 2 유리 · 3 제동등 · 4 뒤 방향지시등 · 5 앞 등 · 6 쇠 ─────
  var VP = 'attribute float aK; attribute vec4 aW; attribute vec3 iCol; attribute vec4 iSt; attribute vec2 iTl; varying float vK; varying vec3 vP; varying vec4 vS; varying vec3 vL; varying vec2 vG;\n' +
    // 차체만 출렁인다(바퀴는 땅에 붙어 있다): iTl = [앞뒤, 좌우] 기울기, 땅에서 0.35m 높이를 축으로(2027-01-02)
    'vec3 wtilt(vec3 p, bool pt) { if (aW.y > 0.01 || iTl == vec2(0.0)) return p; if (pt) p.y -= 0.35; float s = sin(iTl.x), k = cos(iTl.x); p.yz = vec2(p.y * k - p.z * s, p.y * s + p.z * k); s = sin(iTl.y); k = cos(iTl.y); p.xy = vec2(p.x * k - p.y * s, p.x * s + p.y * k); if (pt) p.y += 0.35; return p; }\n' +
    'vec3 wspin(vec3 p, bool pt) { if (aW.y < 0.01) return p; vec3 c = vec3(aW.x, aW.y, aW.z); if (pt) p -= c; float a = iSt.x / aW.y, s = sin(a), k = cos(a); p.yz = vec2(p.y * k - p.z * s, p.y * s + p.z * k); if (aW.w > 0.5) { s = sin(iSt.y); k = cos(iSt.y); p.xz = vec2(p.x * k + p.z * s, -p.x * s + p.z * k); } if (pt) p += c; return p; }\n';
  var FP = 'varying float vK; varying vec3 vP; varying vec4 vS; varying vec3 vL; varying vec2 vG; uniform float rTime;\n';
  var carM = L.mat({ vertexColors: true, roughness: 0.6, metalness: 0, envMapIntensity: 1.0 }, { key: 'car', vp: VP, vn: 'objectNormal = wtilt(wspin(objectNormal, false), false);', vb: 'transformed = wtilt(wspin(transformed, true), true);', ve: 'vK = aK; vP = iCol; vS = iSt; vL = position; vG = aW.y < 0.01 ? aW.xz : vec2(0.0);', fp: FP,
    fc: 'float kP = step(0.5, vK) * step(vK, 1.5), kG = step(1.5, vK) * step(vK, 2.5), kT = step(2.5, vK) * step(vK, 3.5), kB = step(3.5, vK) * step(vK, 4.5), kF = step(4.5, vK) * step(vK, 5.5), kM = step(5.5, vK) * step(vK, 6.5), kH = step(6.5, vK);\n' +
      'float grime = 0.90 + 0.10 * smoothstep(0.2, 0.75, vL.y); diffuseColor.rgb = mix(diffuseColor.rgb, vP * vColor.r * grime, kP); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.235, 0.25), kG);\n' +
      // 유리 안에 앉은 사람과 머리받침(v0.10.222): 지붕·벨트 높이를 기준으로 그늘 그림만 그린다
      'float sil = 0.0; if (kG > 0.5 && vG.x > 0.5 && abs(vL.x) < 0.66) { float gu = (vL.y - vG.y) / max(0.1, vG.x - vG.y), two = step(0.52, fract(vP.r * 7.3 + vP.b * 13.1 + vS.x * 0.0)), gs = vL.x > 0.0 ? 1.0 : two, gx = abs(vL.x) - 0.36; float gm = (gu - 0.56) * (vG.x - vG.y), hd = 1.0 - smoothstep(0.85, 1.10, length(vec2(gx / 0.095, gm / 0.125))), sh = max(1.0 - smoothstep(0.90, 1.06, length(vec2(gx / 0.235, (gm + 0.38) / 0.22))), (1.0 - smoothstep(0.045, 0.06, abs(gx))) * step(gm, 0.0) * step(-0.25, gm)), hr = 1.0 - smoothstep(0.88, 1.08, max(abs(gx) / 0.135, abs(gu - 0.44) / 0.17)); sil = vL.z > 0.1 ? max(hd, sh) * gs * 0.9 : hr * 0.55 * (1.0 - step(vL.z, -2.2) * 0.4); sil *= step(0.1, abs(vL.z)); diffuseColor.rgb *= 1.0 - 0.85 * sil; }',
    fr: 'roughnessFactor = mix(roughnessFactor, 0.24, kP); roughnessFactor = mix(roughnessFactor, 0.045, kG); roughnessFactor = mix(roughnessFactor, 0.16, max(max(kT, kB), kF)); roughnessFactor = mix(roughnessFactor, 0.30, kM); metalnessFactor = kG * (0.90 - 0.25 * sil) + kM * 0.75 + kP * 0.10;',
    fe: 'float bl = step(0.5, fract(rTime * 1.45)), sd = vL.x > 0.0 ? -1.0 : 1.0, on = bl * step(0.5, abs(vS.w)) * max(step(1.5, abs(vS.w)), step(0.0, vS.w * sd + 0.01)) * step(0.25, abs(vL.x));\n' +
      'totalEmissiveRadiance += kT * vec3(1.0, 0.035, 0.02) * (0.05 + 0.55 * rNight + 2.5 * vS.z) + kH * vec3(1.0, 0.03, 0.015) * (0.02 + 3.0 * vS.z) + kB * (vec3(1.0, 0.035, 0.02) * 0.05 + vec3(1.0, 0.34, 0.02) * 2.2 * on) + kF * mix(vec3(0.62, 0.66, 0.70) * (1.0 + 1.6 * rNight), vec3(1.0, 0.40, 0.03) * 2.0, on);' });
  var COAT = L.q !== 'low';   if (COAT) carM.defines.R_COAT = '0.8';   // 차체 투명 막(v0.10.220) — 노을·불빛이 칠에 비친다
  var shadM = new T3.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  var blobM = new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: null, fog: false, opacity: 0.62 });
  (function () { var c = document.createElement('canvas'); c.width = 64; c.height = 128; var g = c.getContext('2d'), d = g.createImageData(64, 128), x, y; for (y = 0; y < 128; y++) for (x = 0; x < 64; x++) { var u = Math.max(0, Math.abs(x - 31.5) / 32 - 0.52) / 0.48, v = Math.max(0, Math.abs(y - 63.5) / 64 - 0.72) / 0.28, r = Math.min(1, Math.hypot(u, v)), a = Math.pow(1 - r, 1.7) * 255; d.data[(y * 64 + x) * 4] = d.data[(y * 64 + x) * 4 + 1] = d.data[(y * 64 + x) * 4 + 2] = a; d.data[(y * 64 + x) * 4 + 3] = 255; } g.putImageData(d, 0, 0); blobM.alphaMap = new T3.CanvasTexture(c); })();

  // ───── 모양 ─────
  function dress(gb, o) {   // 색을 보고 무엇인지 정한다
    var g = gb.build(), C = g.attributes.color, P = g.attributes.position, n = P.count, K = new Float32Array(n), W = new Float32Array(n * 4), c = new T3.Color(), i;
    for (i = 0; i < n; i++) {
      var r = C.getX(i), gg = C.getY(i), b = C.getZ(i), hx = (Math.round(r * 255) << 16) | (Math.round(gg * 255) << 8) | Math.round(b * 255), y = P.getY(i), x = P.getX(i), z = P.getZ(i);
      if (gg < 0.004 && Math.abs(r - b) < 0.004 && r > 0.4) { K[i] = 1; C.setXYZ(i, r / (240 / 255), 1, 1); continue; }
      if (hx === HEX.glass) K[i] = 2; else if (hx === HEX.tail || hx === 0xd41a1a) K[i] = o.midT && y < o.midT && Math.abs(x) > 0.3 && y > 0.5 ? 4 : 3; else if (hx === HEX.light || hx === 0xfff6d8) K[i] = 5; else if (hx === HEX.rim || hx === 0xc9ced4) K[i] = 6; else if (hx === 0xa01216) K[i] = 7; if (K[i] === 2 && o.roof) { W[i * 4] = o.roof; W[i * 4 + 2] = o.belt; }
      c.setRGB(r, gg, b).convertSRGBToLinear(); C.setXYZ(i, c.r, c.g, c.b);
    }
    g.setAttribute('aK', new T3.BufferAttribute(K, 1)); g.setAttribute('aW', new T3.BufferAttribute(W, 4)); g.deleteAttribute('uv'); return g;
  }
  function join(list) {   // 여러 모양을 한 덩어리로
    var names = Object.keys(list[0].attributes), out = new T3.BufferGeometry(), idx = [], base = 0; names.forEach(function (k) { var s = list[0].attributes[k].itemSize, tot = 0, o = 0; list.forEach(function (g) { tot += g.attributes[k].count; }); var A = new Float32Array(tot * s); list.forEach(function (g) { A.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }); out.setAttribute(k, new T3.BufferAttribute(A, s)); });
    list.forEach(function (g) { var a = g.index.array; for (var i = 0; i < a.length; i++) idx.push(a[i] + base); base += g.attributes.position.count; }); out.setIndex(idx); return out;
  }
  function wheelsOf(type) {
    var Q = TG.CarBody.SPEC[type], gb = new TG.GeoBuilder(); TG.CarBody.wheels(gb, type); var g = dress(gb, {}), P = g.attributes.position, W = g.attributes.aW, cx = Q.w / 2 - 0.135, i; for (i = 0; i < P.count; i++) { var f = P.getZ(i) > 0; W.setXYZW(i, P.getX(i) > 0 ? cx : -cx, Q.r, f ? Q.ax[0] : Q.ax[1], f ? 1 : 0); } return g;
  }
  function near(type) { var Q = TG.CarBody.SPEC[type], gb = new TG.GeoBuilder(); TG.CarBody.body(gb, type, MARK, {}); stopTop(gb, type); return join([dress(gb, { roof: Q.roof[4][1], belt: curve(Q.shoulder, 0), midT: Q.tail[0] + (Q.tail[1] - Q.tail[0]) * 0.48 }), wheelsOf(type)]); }
  // 뒷유리 위 가운데 제동등(v0.10.222) — 밀린 줄에서 앞차들 너머로 줄지어 보이는 작은 빨간 등
  function stopTop(gb, type) { var Q = TG.CarBody.SPEC[type], z = Q.back[0] - 0.02, yy = curve(Q.roof, z - 0.05), g = (curve(Q.roof, z) - yy) / 0.05, l = Math.hypot(1, g), dz = 0.030 / l, y = curve(Q.roof, z), y2 = y - dz * g, w = 0.13, n = [0, 1 / l, -g / l], e = 0.018, a = [w, y2 + n[1] * e, z - dz + n[2] * e], b = [-w, y2 + n[1] * e, z - dz + n[2] * e], c = [-w, y + n[1] * e, z + n[2] * e], d = [w, y + n[1] * e, z + n[2] * e]; gb.quad(a, b, c, d, n, 0xa01216, null); }
  function curve(a, z) { if (z >= a[0][0]) return a[0][1]; for (var i = 0; i < a.length - 1; i++) if (z >= a[i + 1][0]) return a[i][1] + (a[i + 1][1] - a[i][1]) * (a[i][0] - z) / (a[i][0] - a[i + 1][0]); return a[a.length - 1][1]; }
  function far(type) {   // 옆모습 + 지붕 모서리만 남긴 차
    var Q = TG.CarBody.SPEC[type], gb = new TG.GeoBuilder(), h = Q.l / 2, W = Q.w / 2, Z = [h - 0.02, h - 0.25, h - 0.7, Q.wind[0], Q.wind[1], 0, -0.6, Q.back[0], Q.back[1], -h + 0.3, -h + 0.02], rows = [], i, k; Z = Z.filter(function (z, q) { return q === 0 || z < Z[q - 1] - 0.04; });
    Z.forEach(function (z) { var u = Math.max(0, Math.abs(z) - h + 0.7) / 0.7, w = W * (1 - 0.16 * u * u), sh = curve(Q.shoulder, z), ins = z <= Q.wind[0] && z >= Q.back[1], ra = ins ? Math.max(sh, curve(Q.rail, z)) : sh, ro = ins ? Math.max(ra, curve(Q.roof, z)) : sh + 0.03, rx = w - 0.42 * (ra - sh) - 0.02; rows.push({ z: z, p: [[w * 0.96, Q.sill], [w, sh * 0.62], [w * 0.97, sh], [rx, ra], [rx * 0.6, ro], [0, ro]] }); });
    function col(a, k) { var zm = (rows[a].z + rows[a + 1].z) / 2; if (k === 0) return MARK; if (k === 2) return zm < Q.side[0] && zm > Q.side[1] - 0.2 ? HEX.glass : MARK; if (k > 2 && ((zm < Q.wind[0] && zm > Q.wind[1]) || (zm < Q.back[0] && zm > Q.back[1]))) return HEX.glass; return MARK; }
    function q4(A, B, C, D, c, s) { var n = new T3.Vector3().subVectors(new T3.Vector3().fromArray(C), new T3.Vector3().fromArray(A)).cross(new T3.Vector3().subVectors(new T3.Vector3().fromArray(D), new T3.Vector3().fromArray(B))); if (n.lengthSq() < 1e-9) return; n.normalize(); var out = s === 0 ? n.z * A[2] : n.x * (A[0] + B[0] + C[0] + D[0]) + n.y * 1.2; if (out < 0) { n.negate(); gb.quad(A, D, C, B, n.toArray(), c, null); } else gb.quad(A, B, C, D, n.toArray(), c, null); }
    for (i = 0; i < rows.length - 1; i++) for (k = 0; k < 5; k++) [1, -1].forEach(function (s) { var a = rows[i], b = rows[i + 1]; q4([a.p[k][0] * s, a.p[k][1], a.z], [a.p[k + 1][0] * s, a.p[k + 1][1], a.z], [b.p[k + 1][0] * s, b.p[k + 1][1], b.z], [b.p[k][0] * s, b.p[k][1], b.z], col(i, k)); });
    [0, rows.length - 1].forEach(function (e) { var a = rows[e], w = a.p[1][0], sh = a.p[2][1]; q4([-w, Q.sill, a.z], [w, Q.sill, a.z], [w, sh, a.z], [-w, sh, a.z], MARK, 0); var z = a.z + (e ? -0.015 : 0.015), y0 = e ? Q.tail[0] : Q.lamp[0], y1 = e ? Q.tail[1] : Q.lamp[1]; [1, -1].forEach(function (s) { q4([s * w * 0.45, y0, z], [s * w, y0, z], [s * w, y1, z], [s * w * 0.45, y1, z], e ? HEX.tail : HEX.light, 0); }); q4([-w * 0.42, Q.sill + 0.08, z], [w * 0.42, Q.sill + 0.08, z], [w * 0.42, y0 + 0.02, z], [-w * 0.42, y0 + 0.02, z], e ? 0x202327 : 0x101215, 0); q4([-0.26, 0.42, z + (e ? -0.01 : 0.01)], [0.26, 0.42, z + (e ? -0.01 : 0.01)], [0.26, 0.53, z + (e ? -0.01 : 0.01)], [-0.26, 0.53, z + (e ? -0.01 : 0.01)], HEX.plate, 0); });
    [1, -1].forEach(function (s) { Q.ax.forEach(function (az) { gb.wheel(s * (W - 0.11), Q.r, az, Q.r, 0.24, 10, 0x1a1c1f); gb.wheel(s * (W - 0.02), Q.r, az, Q.r * 0.64, 0.075, 8, HEX.rim); }); });
    stopTop(gb, type); return dress(gb, { roof: Q.roof[4][1], belt: curve(Q.shoulder, 0) });
  }
  // 1톤 트럭(v0.10.222): 우리 길에서 정체 때 꼭 섞여 있는 차. 승합차 자리(길이·폭이 같다)에 모양만 바꿔 그린다. box = 짐칸을 덮은 탑차
  function truck(boxed) {
    var gb = new TG.GeoBuilder(), PF = [[2.52, 0.36, 0.84], [2.55, 0.62, 0.85], [2.53, 1.02, 0.85], [2.46, 1.12, 0.83], [2.02, 1.80, 0.76], [1.88, 1.90, 0.73], [1.60, 1.95, 0.71], [0.98, 1.95, 0.71], [0.90, 1.88, 0.73], [0.88, 0.50, 0.85]], i, s, w = PF.length, CM = MARK, N = PF.map(function (p, i) { var a = PF[Math.max(0, i - 1)], b = PF[Math.min(w - 1, i + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1; return [0, -dz / l, dy / l]; });
    for (i = 0; i < w - 1; i++) { var a = PF[i], b = PF[i + 1], col = i === 0 ? 0x1c1f23 : i === 3 ? HEX.glass : i === 8 ? 0x22262a : CM; gb.quadN([[-a[2], a[1], a[0]], [a[2], a[1], a[0]], [b[2], b[1], b[0]], [-b[2], b[1], b[0]]], [N[i], N[i], N[i + 1], N[i + 1]], col); }
    for (s = -1; s <= 1; s += 2) {   // 옆: 문짝 · 옆유리
      var sq = function (A, B, C, D, c, o) { var X = [A, B, C, D].map(function (q) { return [s * (q[2] + (o || 0)), q[1], q[0]]; }), n = [s, 0.12, 0]; if (s > 0) gb.quad(X[0], X[1], X[2], X[3], n, c, null); else gb.quad(X[0], X[3], X[2], X[1], n, c, null); };
      sq([2.52, 0.36, 0.84], [0.88, 0.36, 0.85], [0.88, 1.08, 0.85], [2.53, 1.08, 0.85], CM); sq([2.53, 1.08, 0.85], [0.88, 1.08, 0.85], [0.90, 1.90, 0.73], [2.00, 1.84, 0.75], CM); sq([2.36, 1.13, 0.835], [1.06, 1.13, 0.845], [1.08, 1.76, 0.752], [2.00, 1.72, 0.765], HEX.glass, 0.006); sq([1.98, 0.90, 0.855], [1.60, 0.90, 0.855], [1.60, 0.93, 0.855], [1.98, 0.93, 0.855], 0x1c1f23, 0.004);
      gb.box(s * 0.66, 0.79, 2.550, 0.32, 0.20, 0.03, 0x2a2f34, {}); gb.box(s * 0.69, 0.79, 2.560, 0.17, 0.11, 0.03, HEX.light, {}); gb.box(s * 0.66, 0.60, 2.56, 0.26, 0.05, 0.02, 0xffa531, {}); gb.box(s * 1.00, 1.34, 2.30, 0.06, 0.34, 0.20, 0x1c1f23, {}); gb.box(s * 0.92, 1.44, 2.32, 0.14, 0.03, 0.03, 0x1c1f23, {});
      gb.box(s * 0.70, 0.60, -2.555, 0.13, 0.13, 0.03, 0xc4161a, {}); gb.box(s * 0.55, 0.60, -2.555, 0.12, 0.13, 0.03, 0xd41a1a, {}); gb.box(s * 0.34, 0.50, -0.85, 0.09, 0.14, 3.3, 0x202327, {}); gb.box(s * 0.84, 0.40, 0.25, 0.04, 0.24, 1.1, 0x2b3035, {});
      [[1.58, 0.33], [-1.58, 0.33]].forEach(function (x) { gb.wheel(s * 0.76, x[1], x[0], x[1], 0.22, 14, 0x1a1c1f); gb.wheel(s * 0.80, x[1], x[0], x[1] * 0.60, 0.16, 10, HEX.rim); });
    }
    gb.box(0, 0.86, 2.56, 0.92, 0.10, 0.02, 0x15181b, {}); gb.box(0, 0.48, 2.57, 0.50, 0.12, 0.02, HEX.plate, {}); gb.box(0, 0.44, 2.54, 1.62, 0.20, 0.05, 0x22262a, {}); gb.box(0, 0.42, -2.55, 0.50, 0.12, 0.02, HEX.plate, {}); gb.box(0, 0.50, -2.53, 1.60, 0.10, 0.04, 0x2b3035, {});
    if (boxed) { gb.box(0, 0.68, -0.85, 1.84, 0.10, 3.38, 0x2b3035, {}); gb.box(0, 1.62, -0.85, 1.84, 1.78, 3.36, 0xe4e7e8, {}); [-0.6, 0.6].forEach(function (x) { gb.box(x * 0.72, 1.60, -2.545, 0.03, 1.60, 0.02, 0xaab0b4, {}); }); gb.box(0, 1.60, -2.542, 0.02, 1.70, 0.02, 0x7d848a, {}); for (s = -1; s <= 1; s += 2) { gb.box(s * 0.922, 2.47, -0.85, 0.02, 0.07, 3.38, 0xb9bec2, {}); gb.box(s * 0.922, 0.77, -0.85, 0.02, 0.07, 3.38, 0xb9bec2, {}); } gb.box(0, 2.42, -2.552, 0.5, 0.05, 0.02, 0xa01216, {}); }
    else { gb.box(0, 0.68, -0.85, 1.74, 0.08, 3.36, 0x2b3035, {}); for (s = -1; s <= 1; s += 2) gb.box(s * 0.86, 0.91, -0.85, 0.04, 0.38, 3.36, CM, {}); gb.box(0, 0.91, -2.52, 1.74, 0.38, 0.04, CM, {}); gb.box(0, 1.30, 0.80, 1.66, 1.10, 0.05, 0x3a3f45, {});
      [[-0.30, -0.10, 1.05, 0.74, 1.2, 0x9a7b52], [0.42, -0.25, 0.70, 0.56, 1.0, 0xa98a5e], [0.02, -1.55, 1.50, 0.62, 1.2, 0x4e6a58]].forEach(function (b) { gb.box(b[0], 0.72 + b[3] / 2, b[1], b[2], b[3], b[4], b[5], {}); }); }
    return dress(gb, { roof: 1.92, belt: 1.10 });
  }

  // ───── 버스 ─────
  var BL = 10.9, BW = 2.49, BH = 3.22, BR = 0.48, BAX = [2.9, -2.9];
  function busTex(col, sub) {   // 한 장(1024×1024): 오른쪽 옆 · 왼쪽 옆 · 앞 · 뒤
    var c = document.createElement('canvas'); c.width = 1024; c.height = 1024; var g = c.getContext('2d'), X = 1024 / BL, Y = 300 / (BH - 0.28), i;
    g.fillStyle = col; g.fillRect(0, 0, 1024, 1024);
    function side(y0, right) {
      g.save(); g.translate(0, y0); g.fillStyle = '#0b0f13'; g.fillRect(14, 46, 996, 128); g.fillStyle = sub; g.fillRect(0, 268, 1024, 10); g.fillStyle = '#1c2024'; g.fillRect(0, 286, 1024, 14); g.fillStyle = 'rgba(0,0,0,.28)'; for (i = 1; i < 9; i++) g.fillRect(i * 113, 190, 2, 96);
      g.fillStyle = '#2b3238'; for (i = 1; i < 8; i++) g.fillRect(14 + i * 124, 46, 5, 128); g.fillRect(14, 84, 996, 3);
      if (right) [[884, 104], [404, 150]].forEach(function (d) { g.fillStyle = '#0b0f13'; g.fillRect(d[0], 40, d[1], 244); g.fillStyle = '#3a4248'; g.fillRect(d[0] + d[1] / 2 - 3, 40, 6, 244); g.strokeStyle = '#50585e'; g.lineWidth = 5; g.strokeRect(d[0], 40, d[1], 244); });
      g.fillStyle = '#fff'; g.font = '800 40px "Noto Sans KR", sans-serif'; g.textBaseline = 'middle'; g.fillText('SEOUL', right ? 150 : 640, 226); g.font = '700 26px "Noto Sans KR", sans-serif'; g.fillText('시내버스', right ? 306 : 820, 228);
      BAX.forEach(function (az) { var cx = (right ? BL / 2 + az : BL / 2 - az) * X; g.fillStyle = '#0c0e10'; g.beginPath(); g.arc(cx, 300, 0.58 * X, Math.PI, 0); g.fill(); }); g.restore();
    }
    side(0, true); side(304, false);
    function facew(x0, front) {
      g.save(); g.translate(x0, 612); var w = 380, h = 400; g.fillStyle = '#0b0f13'; if (front) { g.fillRect(10, 26, w - 20, 236); g.fillStyle = '#15120a'; g.fillRect(70, 30, w - 140, 40); g.fillStyle = '#ffb52e'; g.font = '800 30px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('시내버스', w / 2, 51); g.strokeStyle = '#20262b'; g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2 - 20, 262); g.lineTo(w / 2 - 110, 150); g.moveTo(w / 2 + 40, 262); g.lineTo(w / 2 - 40, 150); g.stroke(); }
      else { g.fillRect(40, 40, w - 80, 112); g.fillStyle = 'rgba(0,0,0,.35)'; for (i = 0; i < 6; i++) g.fillRect(70, 226 + i * 12, w - 140, 5); }
      [0, 1].forEach(function (s) { var x = s ? w - 74 : 14; g.fillStyle = front ? '#20262b' : '#4a0d10'; g.fillRect(x, front ? 292 : 190, 60, front ? 34 : 84); g.fillStyle = front ? '#fffbe9' : '#e32126'; g.fillRect(x + 6, front ? 298 : 198, 48, front ? 20 : 40); });
      g.fillStyle = '#f4f4ec'; g.fillRect(w / 2 - 42, front ? 336 : 316, 84, 24); g.fillStyle = '#1c2024'; g.fillRect(0, h - 22, w, 22); g.restore();
    }
    facew(0, true); facew(384, false); g.fillStyle = '#dfe3e6'; g.fillRect(772, 612, 250, 200); g.fillStyle = '#c3c8cc'; g.fillRect(800, 640, 190, 60); g.fillRect(800, 730, 190, 50); g.fillStyle = '#121416'; g.fillRect(772, 820, 120, 90); g.fillStyle = '#8b9197'; g.fillRect(900, 820, 120, 90);
    var t = new T3.CanvasTexture(c); t.encoding = T3.sRGBEncoding; t.anisotropy = L.aniso || 4; return t;
  }
  function busGeo(lite) {
    var pos = [], nor = [], uv = [], idx = [], K = [], W = [], C = [], n = 0, hw = BW / 2, hl = BL / 2, y0 = 0.28, r = 0.30, i, j;
    function U(px, py) { return [px / 1024, 1 - py / 1024]; }
    function v(p, q, t, w) { pos.push(p[0], p[1], p[2]); nor.push(q[0], q[1], q[2]); uv.push(t[0], t[1]); K.push(0); C.push(1, 1, 1); W.push(w ? w[0] : 0, w ? w[1] : 0, w ? w[2] : 0, w ? w[3] : 0); return n++; }
    // 평면 윤곽(모서리 둥근 네모)을 세 높이로 세운다
    var out = [], S0 = lite ? 1 : 4; [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(function (c, q) { var R = c[1] > 0 ? 0.42 : 0.22; for (i = 0; i <= S0; i++) { var a = (q * 90 + 90 * i / S0) * Math.PI / 180, nx = Math.cos(Math.PI / 2 - a), nz = Math.sin(Math.PI / 2 - a); if (q === 0) { nx = Math.sin(a); nz = Math.cos(a); } else if (q === 1) { nx = Math.cos(a - Math.PI / 2); nz = -Math.sin(a - Math.PI / 2); } else if (q === 2) { nx = -Math.sin(a - Math.PI); nz = -Math.cos(a - Math.PI); } else { nx = -Math.cos(a - Math.PI * 1.5); nz = Math.sin(a - Math.PI * 1.5); } out.push([c[0] * (hw - R) + nx * R, c[1] * (hl - R) + nz * R, nx, nz]); } });
    function uvAt(p, y) { var fy = (BH - y) / (BH - y0); if (Math.abs(p[2]) > 0.72) return p[2] > 0 ? U((hl - p[1]) / BL * 1024, 304 + fy * 300) : U((hl + p[1]) / BL * 1024, fy * 300); return p[3] > 0 ? U((hw + p[0]) / BW * 380, 612 + fy * 400) : U(384 + (hw - p[0]) / BW * 380, 612 + fy * 400); }
    var ys = lite ? [y0, BH] : [y0, 1.35, BH - r, BH - r * 0.42, BH], ins = lite ? [0, 0.06] : [0, 0, 0.02, 0.12, 0.34], nyy = lite ? [0, 0.3] : [0, 0, 0.12, 0.7, 1], m = out.length;
    for (i = 0; i < m; i++) { var a = out[i], b = out[(i + 1) % m], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, (a[3] + b[3]) / 2]; for (j = 0; j < ys.length - 1; j++) { var q = []; [[a, j], [b, j], [b, j + 1], [a, j + 1]].forEach(function (e) { var p = e[0], y = ys[e[1]], k = ins[e[1]], ny = nyy[e[1]], h = Math.sqrt(1 - ny * ny), fk = p[3] > 0.5 ? Math.max(0, y - 1.2) * 0.07 : 0; var f = [p[0], p[1], mid[2], mid[3]]; q.push(v([p[0] - p[2] * k, y, p[1] - p[3] * k - fk], [p[2] * h, ny, p[3] * h], uvAt(f, Math.min(y, BH)))); }); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
    var c0 = v([0, BH + (lite ? 0 : 0.03), 0], [0, 1, 0], U(897, 712)), rg = out.map(function (p) { var k = ins[ins.length - 1], fk = p[3] > 0.5 ? (BH - 1.2) * 0.07 : 0; return v([p[0] - p[2] * k, BH, p[1] - p[3] * k - fk], [0, 1, 0], U(897 + p[0] / hw * 120, 712 + p[1] / hl * 95)); }); for (i = 0; i < m; i++) idx.push(c0, rg[i], rg[(i + 1) % m]);
    var bt = out.map(function (p) { return v([p[0], y0, p[1]], [0, -1, 0], U(800, 860)); }), b0 = v([0, y0, 0], [0, -1, 0], U(800, 860)); for (i = 0; i < m; i++) idx.push(b0, bt[(i + 1) % m], bt[i]);
    BAX.forEach(function (az) { [1, -1].forEach(function (s) { var x = s * (hw - 0.17), x1 = s * (hw - 0.005), sg = lite ? 8 : 18, w = [x, BR, az, az > 0 ? 1 : 0], c = [v([x1, BR, az], [s, 0, 0], U(960, 865), w)], e, e2, e3; for (i = 0; i < sg; i++) { e = i / sg * 6.2832; e2 = (i + 1) / sg * 6.2832; [[BR, 830, 0], [BR * 0.62, 960, 0.004]].forEach(function (z, zi) { var A = v([x1 + s * z[2], BR + Math.cos(e) * z[0], az + Math.sin(e) * z[0]], [s, 0, 0], U(z[1], 865), w), B = v([x1 + s * z[2], BR + Math.cos(e2) * z[0], az + Math.sin(e2) * z[0]], [s, 0, 0], U(z[1], 865), w), O = v([x1 + s * z[2], BR, az], [s, 0, 0], U(zi && i % 3 === 0 ? 830 : z[1], 865), w); if (s > 0) idx.push(O, A, B); else idx.push(O, B, A); });
      var D = [v([x1, BR + Math.cos(e) * BR, az + Math.sin(e) * BR], [0, Math.cos(e), Math.sin(e)], U(830, 865), w), v([x1, BR + Math.cos(e2) * BR, az + Math.sin(e2) * BR], [0, Math.cos(e2), Math.sin(e2)], U(830, 865), w), v([x - s * 0.13, BR + Math.cos(e2) * BR, az + Math.sin(e2) * BR], [0, Math.cos(e2), Math.sin(e2)], U(830, 865), w), v([x - s * 0.13, BR + Math.cos(e) * BR, az + Math.sin(e) * BR], [0, Math.cos(e), Math.sin(e)], U(830, 865), w)]; if (s > 0) idx.push(D[0], D[3], D[2], D[0], D[2], D[1]); else idx.push(D[0], D[2], D[3], D[0], D[1], D[2]); } }); });
    var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setAttribute('aW', new T3.Float32BufferAttribute(W, 4)); g.setAttribute('aK', new T3.Float32BufferAttribute(K, 1)); g.setIndex(idx); return g;
  }
  function busMat(col, sub, key) {
    return L.mat({ map: busTex(col, sub), roughness: 0.36, metalness: 0, side: T3.DoubleSide, envMapIntensity: 1 }, { key: 'bus', un: {}, vp: VP, vn: 'objectNormal = wtilt(wspin(objectNormal, false), false);', vb: 'transformed = wtilt(wspin(transformed, true), true);', ve: 'vK = aK + 0.001 * iCol.x; vP = iCol; vS = iSt; vL = position; vG = vec2(0.0);', fp: FP,
      fc: 'float bG = (1.0 - smoothstep(0.004, 0.010, dot(diffuseColor.rgb, vec3(0.333)))) * step(1.15, vL.y) * step(vL.y, 2.95); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.18, 0.19), bG);', fr: 'roughnessFactor = mix(roughnessFactor, 0.06, bG); metalnessFactor = bG * 0.85;',
      fe: 'float rd = step(vL.z, -5.3) * step(0.35, diffuseColor.r) * step(diffuseColor.g, 0.06); totalEmissiveRadiance += rd * vec3(1.0, 0.03, 0.02) * (0.1 + 0.5 * rNight + 1.9 * vS.z); float am = step(5.2, vL.z) * step(0.5, diffuseColor.r) * step(diffuseColor.b, 0.12); totalEmissiveRadiance += am * vec3(1.0, 0.42, 0.04) * 0.8;' });
  }

  // ───── 한꺼번에 그리기 ─────
  function Inst(geo, m, cap, shadow) { var g = geo; this.col = new T3.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.st = new T3.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.tl = new T3.InstancedBufferAttribute(new Float32Array(cap * 2), 2); this.tl.setUsage(T3.DynamicDrawUsage); g.setAttribute('iTl', this.tl); this.col.setUsage(T3.DynamicDrawUsage); this.st.setUsage(T3.DynamicDrawUsage); g.setAttribute('iCol', this.col); g.setAttribute('iSt', this.st); var q = this.m = new T3.InstancedMesh(g, m, cap); q.instanceMatrix.setUsage(T3.DynamicDrawUsage); q.count = 0; q.frustumCulled = false; q.castShadow = !!shadow; q.receiveShadow = !shadow; q.visible = false; S.add(q); this.n = 0; }
  Inst.prototype.add = function (M, c, col) { var i = this.n++; this.m.setMatrixAt(i, M); this.col.setXYZ(i, col.r, col.g, col.b); this.st.setXYZW(i, c.spin % 1000, c.steer, c.bl !== undefined ? c.bl : c.brake ? 1 : 0, c.ind); this.tl.setXY(i, c.sp || 0, c.sr || 0); };
  Inst.prototype.end = function () { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; this.col.needsUpdate = true; this.st.needsUpdate = true; this.tl.needsUpdate = true; } };
  var TY = {}, SH = {}, cb = busMat('#1f5fb8', '#0f3f86', 'b'), cg = busMat('#3a9a4c', '#1f6b30', 'g');
  ['sedan', 'hatch', 'suv', 'van'].forEach(function (t) { var f = far(t); TY[t] = { near: new Inst(near(t), carM, 40), far: new Inst(f, carM, N) }; SH[t] = new Inst(f.clone().scale(0.93, 0.965, 0.975), shadM, N, true); });
  var bf = busGeo(true); TY.bus = { near: new Inst(busGeo(false), cb, 14), far: null }; TY.gbus = { near: new Inst(busGeo(false), cg, 14), far: null }; SH.bus = new Inst(bf, shadM, 20, true);
  ['truck', 'tbox'].forEach(function (t) { var g = truck(t === 'tbox'); TY[t] = { near: new Inst(g, carM, 16), far: null }; SH[t] = new Inst(g.clone().scale(0.95, 0.97, 0.98), shadM, 16, true); });
  var TCOL = [[0.55, lin(0xf0f1f0)], [0.90, lin(0x2c5f9e)], [1.01, lin(0xb9bdc1)]];
  // 택시 지붕등
  var cap = (function () { var gb = new TG.GeoBuilder(); gb.ellip(0, 0.07, 0, 0.34, 0.085, 0.10, 14, 8, 0xffffff, 0); var g = gb.build(); return new T3.InstancedMesh(g, L.mat({ color: lin(0xfff0c8), emissive: lin(0xffd98a), emissiveIntensity: 0.55, roughness: 0.35 }), N); })(); cap.count = 0; cap.frustumCulled = false; S.add(cap);
  var bg = new T3.PlaneGeometry(1, 1); bg.rotateX(-Math.PI / 2); var blob = new T3.InstancedMesh(bg, blobM, N + 8); blob.count = 0; blob.frustumCulled = false; blob.renderOrder = 3; S.add(blob);
  var M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler(0, 0, 0, 'YXZ'), P = new T3.Vector3(), O1 = new T3.Vector3(1, 1, 1), V = new T3.Vector3(), M2 = new T3.Matrix4(), fr = new T3.Frustum(), pm = new T3.Matrix4(), sp = new T3.Sphere();
  this.nearDist = L.q === 'low' ? 24 : L.q === 'mid' ? 34 : 46; this.extra = [];   // extra: 그늘만 필요한 차(순찰차)
  this.update = function (cars, cam) {
    var i, k, c, nc = 0, nb = 0; for (k in TY) { TY[k].near.n = 0; if (TY[k].far) TY[k].far.n = 0; } for (k in SH) SH[k].n = 0;
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm); var zoom = Math.tan(25 * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360), foc = L.focusAt || cam.position, half = L.shadowHalf + 8;
    for (i = 0; i < cars.length; i++) {
      c = cars[i]; if (c.hid) continue; var ty = c._ty || (c._ty = c.type === 'taxi' ? 'sedan' : c.type === 'van' && c.wait !== undefined && c.hue < 0.62 ? (c.hue < 0.36 ? 'truck' : 'tbox') : c.type), T = TY[ty], bus = ty === 'bus' || ty === 'gbus'; P.set(c.x + (c.lat || 0) * Math.cos(c.h), c.y, c.z - (c.lat || 0) * Math.sin(c.h)); var d = P.distanceTo(cam.position) / zoom, sh = Math.abs(c.x - foc.x) < half && Math.abs(c.z - foc.z) < half; sp.center.copy(P); sp.center.y += 1; sp.radius = c.len * 0.6 + 0.5; var seen = fr.intersectsSphere(sp); if (!seen && !sh) continue;
      E.set(c.pitch, c.h + (c.yaw || 0), c.roll); Q.setFromEuler(E); M.compose(P, Q, O1); var col = c._col || (c._col = c.type === 'taxi' ? pick(TAXI, c.hue) : ty === 'truck' || ty === 'tbox' ? pick(TCOL, (c.hue * 9.7) % 1) : pick(PAL, c.hue));
      if (sh) { var q = SH[bus ? 'bus' : ty]; if (q.n < q.m.instanceMatrix.count) q.add(M, c, col); }
      if (!seen) continue;
      var D = T.far && (d > self.nearDist || T.near.n >= 40) ? T.far : T.near; if (D.n < D.m.instanceMatrix.count) D.add(M, c, col);
      if (c.type === 'taxi' && nc < N) { M2.makeTranslation(0, TG.CarBody.SPEC.sedan.roof[4][1] + 0.01, -0.25).premultiply(M); cap.setMatrixAt(nc++, M2); }
      if (d < 130 && nb < N) { V.set(c.wid * 1.42, 1, c.len * 1.16); P.y = c.y + 0.03; E.set(0, c.h, 0); Q.setFromEuler(E); M2.compose(P, Q, V); blob.setMatrixAt(nb++, M2); }
    }
    for (i = 0; i < self.extra.length; i++) { c = self.extra[i]; V.set(c.wid * 1.42, 1, c.len * 1.16); P.set(c.x, (c.y || 0) + 0.03, c.z); E.set(0, c.h, 0); Q.setFromEuler(E); M2.compose(P, Q, V); blob.setMatrixAt(nb++, M2); }
    for (k in TY) { TY[k].near.end(); if (TY[k].far) TY[k].far.end(); } for (k in SH) SH[k].end(); cap.count = nc; cap.visible = nc > 0; cap.instanceMatrix.needsUpdate = true; blob.count = nb; blob.visible = nb > 0; blob.instanceMatrix.needsUpdate = true;
  };
  this.types = TY; this.casters = SH;

  // ───── 순찰차(아이오닉 5 · 쏘나타) ─────
  this.patrol = function (kind) {
    var PC = TG.PatrolCar, sp0 = PC.SPEC[kind], g = new T3.Group(), src = PC.material(kind), m = L.mat({ map: src.map, roughnessMap: src.roughnessMap, roughness: 1, metalness: 0, envMapIntensity: 1.0 }, { key: 'pol', fc: 'float pG = 1.0 - smoothstep(0.010, 0.030, dot(diffuseColor.rgb, vec3(0.333)));', fr: 'float gl = pG * (1.0 - smoothstep(0.10, 0.22, roughnessFactor)); roughnessFactor = mix(roughnessFactor, 0.05, gl); metalnessFactor = gl * 0.9; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.235, 0.25), gl);' });
    m.defines.R_COAT = COAT ? '1.0' : '0.7';
    var body = new T3.Mesh(PC.geometry(kind), m); body.castShadow = true; body.receiveShadow = true; g.add(body); var mir = new T3.Mesh(PC.mirrorGeometry(kind), m); g.add(mir);
    var wh = [], ax = sp0.WS.map(function (s) { return sp0.L / 2 - s; }); ax.forEach(function (z, i) { [1, -1].forEach(function (s) { var st = new T3.Group(), w = new T3.Mesh(PC.wheelGeometry(kind, s), m); st.position.set(s * (sp0.W / 2 - 0.135), sp0.WR, z); st.add(w); g.add(st); wh.push({ st: st, w: w, f: i === 0 }); }); });
    var bar = PC.barLamps(kind); g.add(bar.R); g.add(bar.B); var br = PC.lampMesh(kind, 'brk', 0xff2a1c), hz = [PC.blinker(kind, 1, true), PC.blinker(kind, -1, true), PC.blinker(kind, 1, false), PC.blinker(kind, -1, false)]; g.add(br); hz.forEach(function (h) { g.add(h); }); S.add(g);
    var o = { g: g, kind: kind, body: body, wheels: wh, bar: bar, brk: br, haz: hz, x: 0, y: 0, z: 0, h: 0, len: sp0.L, wid: sp0.W, wb: ax[0] - ax[1], axF: ax[0], axR: ax[1], v: 0, spin: 0, steer: 0, pitch: 0, roll: 0, brake: false, hazard: false, bar_on: true };
    var glow = new T3.PointLight(0xffffff, 0, 16, 2);
    o.sync = function (t) { g.position.set(o.x, o.y, o.z); g.rotation.set(o.pitch, o.h, o.roll, 'YXZ'); wh.forEach(function (w) { w.w.rotation.x = o.spin / sp0.WR; w.st.rotation.y = w.f ? o.steer : 0; }); br.visible = !!o.brake; var f = (t * 1.45) % 1 > 0.5; hz.forEach(function (h, i) { h.visible = f && (o.hazard || (o.ind === -1 && i % 2 === 0) || (o.ind === 1 && i % 2 === 1)); }); o.lit = PC.flash(bar, t, o.bar_on); };
    self.extra.push(o); return o;
  };
};
