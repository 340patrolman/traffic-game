/* 🚗💨 지체·정체(v0.10.222) — 밀려 선 차들이 살아 있게 보이는 것: 배기구 김 · 젖은 길 물보라 · 낮에 켜지는 제동등의 번짐.
   소유자(2027-01-01): 「야간 우천 지체 정체시도 리얼하게 변형해줘」 「낮도 가능하지?」
   차 자리·속도·신호·단속 판정은 하나도 안 건드린다(그림만). 그리기 두 번: ① 김·물보라(둥근 뿌연 그림을 여럿 복사) ② 제동등 번짐(점).
   김은 저마다 태어난 때를 따로 기억하지 않는다 — 셰이더가 시각과 씨앗만으로 자리를 셈한다. 세기·크기는 그림을 보고 맞춘 설계값이다. */
TG.JamFx = (function () {
  var T3 = THREE, F = {}, mx = null, L = null, low = false, MAXE = 48, MAXB = 120, n = 0, nb = 0, cx, cy, cz;
  function build(S) {
    var q = new T3.PlaneBufferGeometry(1, 1), K = low ? 3 : 5, i, k, g = new T3.InstancedBufferGeometry(), P = [], ix = [], A = q.attributes.position.array, U = q.attributes.uv.array, H = [], V = [];
    for (k = 0; k < K; k++) { for (i = 0; i < 4; i++) { P.push(A[i * 3], A[i * 3 + 1], 0); V.push(U[i * 2], U[i * 2 + 1]); H.push(k / K, k * 0.377 % 1); } for (i = 0; i < 6; i++) ix.push(q.index.array[i] + k * 4); }
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(V, 2)); g.setAttribute('aH', new T3.Float32BufferAttribute(H, 2)); g.setIndex(ix);
    [['iP', 4], ['iQ', 4]].forEach(function (a) { var b = new T3.InstancedBufferAttribute(new Float32Array(MAXE * a[1]), a[1]); b.setUsage(T3.DynamicDrawUsage); g.setAttribute(a[0], b); }); g.instanceCount = 0;
    mx = { g: g, u: { tm: L.U.rTime, mac: { value: L.macro() }, col: { value: new T3.Vector3(1, 1, 1) }, nt: { value: 0 } } };
    // iP = 나오는 자리 + 차 방향 · iQ = 씨앗, 짙기, 제동등 세기, 갈래(0 배기구 김 · 1 바퀴 물보라)
    mx.fog = new T3.Mesh(g, new T3.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: mx.u,
      vertexShader: ['attribute vec2 aH; attribute vec4 iP; attribute vec4 iQ; uniform float tm; varying vec2 vU; varying float vA; varying vec2 vM; varying float vR;',
        'void main() { float sp = mix(0.42, 1.15, iQ.w), a = fract(tm * sp + aH.x + iQ.x), id = floor(tm * sp + aH.x + iQ.x), r = fract(sin(id * 12.99 + iQ.x * 78.2 + aH.y * 37.7) * 43758.5); vec2 f = vec2(sin(iP.w), cos(iP.w)), s = vec2(f.y, -f.x);',
        ' float back = mix(0.10 + 0.75 * sqrt(a), 0.2 + 2.6 * a, iQ.w), up = mix(0.02 + 0.50 * a * a + 0.12 * a, 0.10 + 0.55 * a, iQ.w), sd = (r - 0.5) * mix(0.55, 0.8, iQ.w) * a; vec3 w = iP.xyz + vec3(-f.x * back + s.x * sd + 0.16 * a * a, up, -f.y * back + s.y * sd);',
        ' float z = mix(0.10 + 0.62 * sqrt(a), 0.35 + 1.25 * a, iQ.w), c = cos(r * 6.28), n = sin(r * 6.28); vec2 q = vec2(position.x * c - position.y * n, position.x * n + position.y * c) * z; vU = uv * 2.0 - 1.0; vM = vec2(r, aH.y + a * 0.06); vR = iQ.z * (1.0 - 0.55 * a);',
        ' vec4 m = viewMatrix * vec4(w, 1.0); m.xy += q; vA = iQ.y * smoothstep(0.0, 0.10, a) * (1.0 - a) * (1.0 - a) * smoothstep(0.7, 2.2, -m.z); gl_Position = projectionMatrix * m; gl_Position.z -= 0.0015 * gl_Position.w; }'].join('\n'),
      fragmentShader: ['varying vec2 vU; varying float vA; varying vec2 vM; varying float vR; uniform sampler2D mac; uniform vec3 col; uniform float nt;',
        'void main() { float r = length(vU); if (r > 1.0) discard; float t = texture2D(mac, vU * 0.13 + vM).b, a = (1.0 - r * r); a = a * a * smoothstep(0.22, 0.72, t) * vA; gl_FragColor = vec4(col + vec3(1.0, 0.10, 0.06) * vR * mix(0.10, 0.60, nt), a); }'].join('\n') }));
    mx.fog.frustumCulled = false; mx.fog.renderOrder = 9; mx.fog.visible = false; mx.fog.matrixAutoUpdate = false; mx.fog.userData.noBake = true; S.add(mx.fog);
    var b = mx.b = new T3.BufferGeometry(); [['position', 3], ['sz', 2]].forEach(function (a) { var t = new T3.BufferAttribute(new Float32Array(MAXB * a[1]), a[1]); t.setUsage(T3.DynamicDrawUsage); b.setAttribute(a[0], t); }); mx.hu = { h: { value: 300 } };
    mx.glow = new T3.Points(b, new T3.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: T3.AdditiveBlending, uniforms: mx.hu, vertexShader: 'attribute vec2 sz; varying float vA; uniform float h; void main() { vec4 m = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_Position.z -= 0.003 * gl_Position.w; float s = sz.x * h * projectionMatrix[1][1] / max(0.5, -m.z); gl_PointSize = clamp(s, 1.5, 150.0); vA = sz.y * min(1.0, s / 3.0) * (1.0 - smoothstep(110.0, 190.0, -m.z)); }',
      fragmentShader: 'varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(vec3(1.0, 0.10, 0.05) * vA * (k * k * k * 0.7 + exp(-r * r * 30.0) * 0.5), 1.0); }' }));
    mx.glow.frustumCulled = false; mx.glow.renderOrder = 10; mx.glow.visible = false; mx.glow.matrixAutoUpdate = false; mx.glow.userData.noBake = true; S.add(mx.glow);
  }
  F.begin = function (look, cam) { L = look; low = L.q === 'low'; if (!mx) build(L.scene); var e = cam.matrixWorld.elements; cx = e[12]; cy = e[13]; cz = e[14]; n = nb = 0; var nt = L.U.rNight.value, we = L.U.rWet.value, v = nt > 0.8 ? 0.17 : nt > 0.3 ? 0.50 : 0.86; mx.u.nt.value = Math.min(1, nt); mx.u.col.value.set(v, v * 1.01, v * 1.04); mx.day = nt < 0.3; mx.wet = we > 0.7; mx.cold = TG.LiveWx ? TG.LiveWx.cold() : 0.6; };
  /* 차 한 대: 높이 y · 방향 h · 길이·폭 · 속도 v · 제동등 세기 b(0~1) · 제동등 높이 ty · 씨앗 k(0~1) */
  F.car = function (x, y, z, h, len, wid, v, b, ty, k) {
    var dx = cx - x, dz = cz - z, d = Math.sqrt(dx * dx + dz * dz); if (d > (low ? 60 : 120)) return; var s = Math.sin(h), c = Math.cos(h), a = (dx * s + dz * c) / (d || 1), e;
    if (mx.day && b > 0.05 && a < 0.1 && nb < MAXB - 2) for (e = -1; e <= 1; e += 2) { var t = e * (wid / 2 - 0.27), l = -len / 2; mx.b.attributes.position.setXYZ(nb, x + s * l + c * t, y + ty, z + c * l - s * t); mx.b.attributes.sz.setXY(nb++, 0.95, 0.85 * b * Math.min(1, (0.1 - a) * 1.8)); }
    if (d > (low ? 26 : 42)) return; var near = 1 - Math.max(0, d - 12) / (low ? 16 : 32), B = mx.g.attributes;
    if (v < 4.5 && k < 0.72 && mx.cold > 0.1 && n < MAXE) { var p = (k < 0.36 ? 1 : -1) * (wid / 2 - 0.42), q = -len / 2 - 0.02; B.iP.setXYZW(n, x + s * q + c * p, y + 0.27, z + c * q - s * p, h); B.iQ.setXYZW(n++, k * 7.3, (mx.day ? 0.50 : 0.62) * mx.cold * near * (1 - v / 4.5), b, 0); }
    if (mx.wet && v > 1.6 && n < MAXE - 1) for (e = -1; e <= 1; e += 2) { B.iP.setXYZW(n, x - s * len * 0.34 + c * e * (wid / 2 - 0.15), y + 0.12, z - c * len * 0.34 - s * e * (wid / 2 - 0.15), h); B.iQ.setXYZW(n++, k * 5.1 + e, Math.min(0.42, (v - 1.6) * 0.055) * near, b * 0.5, 1); }
  };
  F.end = function () { var B = mx.g.attributes; mx.g.instanceCount = n; mx.fog.visible = n > 0; if (n) ['iP', 'iQ'].forEach(function (a) { B[a].updateRange.count = n * 4; B[a].needsUpdate = true; }); mx.b.setDrawRange(0, nb); mx.glow.visible = nb > 0; if (nb) { ['position', 'sz'].forEach(function (a) { var t = mx.b.attributes[a]; t.updateRange.count = nb * t.itemSize; t.needsUpdate = true; }); mx.hu.h.value = L.renderer.domElement.height * 0.5; } F.count = [n, nb]; };
  /* 실제처럼 근무·홍보: 차 목록 */
  F.list = function (look, cam, cars) { F.begin(look, cam); for (var i = 0; i < cars.length; i++) { var q = cars[i]; if (q.hid || q.dead) continue; var tl = TG.NightFx.tailY(q); F.car(q.x, q.y || 0, q.z, q.h, q.len || 4.7, q.wid || 1.85, q.v === undefined ? 9 : q.v, q.bl === undefined ? (q.brake ? 1 : 0) : q.bl, tl, q.hue === undefined ? 0.9 : (q.hue * 7.77) % 1); } F.end(); };
  /* 본 게임 */
  F.frame = function (cam, G) { var S = TG.Skin; if (!S || !S.on || !G || !G.traffic) return; F.begin(TG.RealLook, cam); var cs = G.traffic.cars, i; for (i = 0; i < cs.length; i++) { var q = cs[i]; if (!q.mesh || q.mesh.visible === false || q.isMoto || q.twoW || q.len < 2.6) continue; var m = q.mesh.position; F.car(m.x, m.y, m.z, q.mesh.rotation.y, q.len, q.wid || 1.85, q.v || 0, q.brakeGroup && q.brakeGroup.visible ? 1 : 0, q.brakeGroup && q.brakeGroup.children[0] ? q.brakeGroup.children[0].position.y : 0.82, (q.id * 0.6180339) % 1); } F.end(); };
  return F;
})();
