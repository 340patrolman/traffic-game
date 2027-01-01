/* 🌙 실제처럼(v0.10.200) — 시간과 날씨, 그리고 여러 장면이 같이 쓰는 소품(부서진 차 · 견인차 · 불꽃신호기).
   쓰는 곳: 고속도로 밤 근무(real.html?site=highway&t=night) · 오늘의 출동(today.html) · 지구대 업무 구경(patrol.html). 외부 그림 0개.
   밤이라도 차로·사람·라바콘이 또렷이 보이는 밝기로 맞춘다(소유자: 어두운 그림보다 밝고 또렷한 쪽). */
TG.RealMood = (function () {
  var T3 = THREE, D2 = Math.PI / 180, HP = Math.PI / 2, W = {
    day: { az: 252, el: 41, sun: [1.0, 0.925, 0.80], si: 2.75, top: [0.105, 0.265, 0.62], mid: [0.33, 0.55, 0.86], low: [0.80, 0.88, 0.95], glow: [1.0, 0.86, 0.62], cl: [1.02, 1.01, 1.0], cd: [0.70, 0.76, 0.85], cloud: 1, ground: [0.20, 0.20, 0.205], city: [1, 1, 1], ex: 0.92, fog: [90, 760] },
    dusk: { az: 292, el: 12, sun: [1.0, 0.62, 0.40], si: 1.7, top: [0.10, 0.16, 0.36], mid: [0.30, 0.31, 0.46], low: [0.86, 0.56, 0.42], glow: [1.3, 0.75, 0.38], cl: [0.92, 0.62, 0.52], cd: [0.34, 0.30, 0.42], cloud: 1.1, ground: [0.12, 0.11, 0.115], city: [0.6, 0.52, 0.5], ex: 1.15, fog: [90, 760], lamp: 0.9, night: 0.7 },
    night: { az: 225, el: 50, sun: [0.55, 0.70, 1.0], si: 0.42, top: [0.012, 0.022, 0.060], mid: [0.030, 0.048, 0.105], low: [0.105, 0.115, 0.165], glow: [0.05, 0.06, 0.09], cl: [0.085, 0.09, 0.125], cd: [0.03, 0.036, 0.06], cloud: 0.9, ground: [0.06, 0.058, 0.06], city: [0.11, 0.11, 0.12], ex: 1.62, fog: [90, 700], lamp: 1.9, night: 1 },
    rainday: { az: 240, el: 58, sun: [0.86, 0.92, 1.0], si: 0.5, top: [0.32, 0.36, 0.42], mid: [0.43, 0.47, 0.53], low: [0.58, 0.62, 0.67], glow: [0.1, 0.1, 0.1], cl: [0.54, 0.57, 0.62], cd: [0.29, 0.32, 0.37], cloud: 1.9, ground: [0.12, 0.125, 0.13], city: [0.62, 0.64, 0.68], ex: 1.32, fog: [45, 420], wet: 1, lamp: 0.12, night: 0.4, rain: 1 },
    cloudy: { az: 246, el: 50, sun: [0.98, 0.98, 1.0], si: 0.85, top: [0.36, 0.41, 0.48], mid: [0.48, 0.53, 0.60], low: [0.66, 0.70, 0.75], glow: [0.25, 0.25, 0.24], cl: [0.70, 0.73, 0.77], cd: [0.40, 0.44, 0.50], cloud: 1.9, ground: [0.17, 0.17, 0.175], city: [0.78, 0.79, 0.82], ex: 1.02, fog: [80, 640], grade: 0.25 },
    snow: { az: 240, el: 48, sun: [0.94, 0.97, 1.0], si: 0.45, top: [0.46, 0.51, 0.58], mid: [0.58, 0.63, 0.69], low: [0.76, 0.80, 0.84], glow: [0.2, 0.2, 0.2], cl: [0.78, 0.80, 0.84], cd: [0.50, 0.54, 0.60], cloud: 1.9, ground: [0.42, 0.44, 0.47], city: [0.8, 0.82, 0.86], ex: 0.82, fog: [45, 420], snow: 0.92, night: 0.2, flakes: 1 },
    fog: { az: 246, el: 50, sun: [0.98, 0.98, 1.0], si: 0.45, top: [0.56, 0.60, 0.64], mid: [0.62, 0.66, 0.70], low: [0.70, 0.735, 0.765], glow: [0.2, 0.2, 0.2], cl: [0.70, 0.73, 0.77], cd: [0.58, 0.61, 0.65], cloud: 1.9, ground: [0.2, 0.2, 0.205], city: [0.78, 0.79, 0.82], ex: 0.95, fog: [14, 150], night: 0.35, lamp: 0.15 }
  };
  // 노을·밤은 본 게임과 같은 공기로(v0.10.220). 밤은 사람·차로가 또렷이 보이게 여기 밝기(달빛·노출)를 그대로 둔다
  var AR = TG.RealLook.AIR, KEEP = { ex: 1.66, ground: [0.06, 0.055, 0.06], low: [0.135, 0.088, 0.140], mid: [0.036, 0.032, 0.080], top: [0.012, 0.017, 0.054], damp: 0.13, lamp: 1.55, fx: 0.8 };
  W.day = Object.assign({}, W.day, AR.day); W.dusk0 = Object.assign({}, W.dusk); W.dusk = Object.assign({}, W.dusk, AR.dusk, { az: 292, el: 12, fog: [70, 640] }); W.night = Object.assign({}, W.night, AR.night, KEEP);
  W.rainnight = Object.assign({}, W.night, { wet: 1, rain: 1, fog: [55, 420], cloud: 1.9, si: 0.25, low: [0.12, 0.10, 0.15], damp: 0 }); Object.assign(W.rainday, { fx: 0.5, neon: 0.25, grade: 0.55 });
  function disp(c, ex, gr) { var r = c.map(function (v) { v *= ex; return (v * (2.43 * v + 0.06)) / (v * (2.35 * v + 0.66) + 0.13); }), l = r[0] * 0.2126 + r[1] * 0.7152 + r[2] * 0.0722, t = Math.min(1, Math.max(0, (l - 0.15) / 0.65)); t = t * t * (3 - 2 * t); return r.map(function (v, i) { v = l + (v - l) * 1.12; v *= [0.985, 0.995, 1.03][i] + ([1.015, 1.0, 0.975][i] - [0.985, 0.995, 1.03][i]) * t; if (gr) { var dk = 1 - Math.min(1, l / 0.42); dk = dk * dk * (3 - 2 * dk); v *= 1 + ([0.86, 1.03, 1.10][i] - 1) * dk * gr; v += [0.0025, 0.0075, 0.0110][i] * gr; } v = Math.min(1, Math.max(0, v)); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; }); }
  function dot(k) { var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, '#fff'); a.addColorStop(k || 0.18, 'rgba(255,255,255,.55)'); a.addColorStop(0.5, 'rgba(255,255,255,.12)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return new T3.CanvasTexture(c); }
  function ground(o) { return new T3.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false }, o)); }

  var A = { list: W };
  /* 빛을 바꾼다. 굽기(L.bake) 앞에 부른다 — 해 자리가 바뀌면 그림자도 달라진다 */
  A.set = function (L, name, az, el) {   // az·el: 해 자리만 바꾸고 싶을 때(도)
    var w = Object.assign({}, W[name] || W.day, az === undefined ? null : { az: az, el: el }); if (TG.LiveWx && TG.LiveWx.on) w = TG.LiveWx.tune(name, w, W); var U = L.U, S = L.scene, f = disp(w.fogMix ? w.low.map(function (v, i) { return v + (w.mid[i] - v) * w.fogMix; }) : w.low, w.ex, w.grade); L.setSun(w.az * D2, w.el * D2); L.sun.color.setRGB(w.sun[0], w.sun[1], w.sun[2]); L.sun.intensity = w.si; L.setSky(w); L.renderer.toneMappingExposure = w.ex;
    S.fog.color.setRGB(f[0], f[1], f[2]); S.fog.near = w.fog[0]; S.fog.far = w.fog[1]; U.rSnow.value = w.snow || 0; U.rWet.value = w.wet || (w.damp || 0) * 0.55; U.rGrade.value = w.grade || 0; if (TG.NightFx) TG.NightFx.set(S, L, Object.assign({}, w, { rain: 0 }));   /* 빗줄기는 아래 fall 이 그린다 */ U.rLamp.value = w.lamp || 0; U.rNight.value = w.night || 0; L.moodName = name; L.moodW = w; return w;
  };

  /* 떨어지는 비·눈: 카메라 둘레 상자 안에서 셰이더가 스스로 돈다 */
  A.fall = function (L, w) {
    if (!w.rain && !w.flakes) return { update: function () { } };
    var n = L.q === 'low' ? 700 : 1500, r = TG.makeRNG(3), P = [], K = [], i, g = new T3.BufferGeometry(), rain = !!w.rain, u = { t: { value: 0 }, c: { value: new T3.Vector3() }, map: { value: dot(0.3) } };
    for (i = 0; i < n; i++) { var a = [r() * 36, r() * 18, r() * 36], k = r(); if (rain) { P.push(a[0], a[1], a[2], a[0], a[1], a[2]); K.push(k, 0, k, 1); } else { P.push(a[0], a[1], a[2]); K.push(k, 0); } }
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('k', new T3.Float32BufferAttribute(K, 2));
    var vs = 'attribute vec2 k; uniform float t; uniform vec3 c; varying float vA; void main() { vec3 p = position; ' + (rain ? 'p.y -= t * (15.0 + k.x * 5.0); p.x -= t * 1.5;' : 'p.y -= t * (1.2 + k.x * 0.8); p.x += sin(t * 0.9 + k.x * 40.0) * 0.6; p.z += cos(t * 0.7 + k.x * 60.0) * 0.6;') + ' vec3 b = vec3(36.0, 18.0, 36.0); p = c + mod(p - c + b * 0.5, b) - b * 0.5; ' + (rain ? 'p.y += k.y * 0.42; p.x += k.y * 0.04;' : '') + ' vec4 m = viewMatrix * vec4(p, 1.0); vA = smoothstep(18.0, 6.0, -m.z) * smoothstep(0.4, 2.0, -m.z); gl_Position = projectionMatrix * m; ' + (rain ? '' : 'gl_PointSize = clamp(70.0 / -m.z, 2.0, 14.0);') + ' }';
    var m = new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: vs, fragmentShader: 'varying float vA; uniform sampler2D map; void main() { gl_FragColor = ' + (rain ? 'vec4(0.80, 0.87, 0.95, vA * 0.30)' : 'vec4(1.0, 1.0, 1.0, vA * texture2D(map, gl_PointCoord).a * 0.95)') + '; }' });
    var o = rain ? new T3.LineSegments(g, m) : new T3.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; L.scene.add(o);
    return { obj: o, update: function (dt) { u.t.value += dt; u.c.value.copy(L.camera.position); } };
  };

  /* 밤 불빛: 앞등이 비추는 길바닥 + 앞등·뒷등의 번짐. cars = [{x,z,h,len,wid,brake,hid}] */
  A.lights = function (L, max) {
    var N = max || 90, S = L.scene, c = document.createElement('canvas'); c.width = 64; c.height = 128; var g = c.getContext('2d'), d = g.createImageData(64, 128), x, y; for (y = 0; y < 128; y++) for (x = 0; x < 64; x++) { var v = 1 - y / 127, w = 0.30 + v * 0.62, u = Math.abs(x - 31.5) / 32 / w, a = Math.max(0, 1 - u * u) * Math.pow(1 - v, 1.5) * Math.min(1, v * 14); a = a * a * (3 - 2 * a) * 255; var q = (y * 64 + x) * 4; d.data[q] = d.data[q + 1] = d.data[q + 2] = a; d.data[q + 3] = 255; } g.putImageData(d, 0, 0);
    var pg = new T3.PlaneGeometry(1, 1); pg.rotateX(-HP); pg.rotateY(Math.PI); pg.translate(0, 0, 0.5); var bm = new T3.InstancedMesh(pg, ground({ map: new T3.CanvasTexture(c), color: 0xffeccb, opacity: 0.38 }), N); bm.frustumCulled = false; bm.renderOrder = 4; bm.count = 0; S.add(bm);
    var gg = new T3.BufferGeometry(), P = new Float32Array(N * 12), C = new Float32Array(N * 12), Z = new Float32Array(N * 4); gg.setAttribute('position', new T3.BufferAttribute(P, 3)); gg.setAttribute('col', new T3.BufferAttribute(C, 3)); gg.setAttribute('sz', new T3.BufferAttribute(Z, 1));
    var pm = new T3.ShaderMaterial({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, uniforms: { map: { value: dot(0.12) }, h: { value: 600 } }, vertexShader: 'attribute vec3 col; attribute float sz; varying vec3 vC; uniform float h; void main() { vC = col; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_Position.z -= 0.004 * gl_Position.w; gl_PointSize = clamp(sz * h * projectionMatrix[1][1] / -m.z, 2.0, 120.0); }', fragmentShader: 'varying vec3 vC; uniform sampler2D map; void main() { gl_FragColor = vec4(vC * texture2D(map, gl_PointCoord).a, 1.0); }' }), pt = new T3.Points(gg, pm); pt.frustumCulled = false; pt.renderOrder = 8; S.add(pt);
    var M = new T3.Matrix4(), Q = new T3.Quaternion(), UP = new T3.Vector3(0, 1, 0), V = new T3.Vector3(), O = new T3.Vector3(), sz = new T3.Vector2(), cam = L.camera;
    return { update: function (cars, o) {
      if (TG.NightFx && TG.NightFx.on) { bm.visible = pt.visible = false; TG.NightFx.list(cam, Object.assign({ cars: cars.filter(function (q) { return !q.bar; }), patrols: cars.filter(function (q) { return q.bar; }), lamps: L.lamps, lampH: 7.95 }, o)); return; }   // 젖은 길에 비친 불빛·빛줄기까지(v0.10.220)
      var n = 0, k = 0, i, on = L.U.rNight.value > 0.3; L.renderer.getDrawingBufferSize(sz); pm.uniforms.h.value = sz.y * 0.5;
      if (on) for (i = 0; i < cars.length && n < N; i++) { var q = cars[i]; if (q.hid || q.dead) continue; var s = Math.sin(q.h), co = Math.cos(q.h), hl = q.len / 2, hw = (q.wid || 1.85) / 2 - 0.28; Q.setFromAxisAngle(UP, q.h); M.compose(O.set(q.x + s * (hl + 0.2), 0.03, q.z + co * (hl + 0.2)), Q, V.set(4.6, 1, 17)); bm.setMatrixAt(n++, M);
        var fc = (cam.position.x - q.x) * s + (cam.position.z - q.z) * co, a = fc / Math.max(1, Math.hypot(cam.position.x - q.x, cam.position.z - q.z)); [-1, 1].forEach(function (e) { var f = a > 0, w = Math.pow(Math.abs(a), f ? 3 : 1), l = f ? hl : -hl; P[k * 3] = q.x + s * l + co * e * hw; P[k * 3 + 1] = f ? 0.68 : 0.86; P[k * 3 + 2] = q.z + co * l - s * e * hw; var b = f ? [1.0, 0.93, 0.78] : [1.0, 0.09, 0.05], z = f ? w * 0.95 : (q.brake ? 0.85 : 0.32) * w; C[k * 3] = b[0] * z; C[k * 3 + 1] = b[1] * z; C[k * 3 + 2] = b[2] * z; Z[k] = f ? 1.5 : 0.95; k++; }); }
      bm.count = n; bm.visible = n > 0; bm.instanceMatrix.needsUpdate = true; gg.setDrawRange(0, k); pt.visible = k > 0; ['position', 'col', 'sz'].forEach(function (a) { gg.attributes[a].needsUpdate = true; });
    } };
  };

  /* 불꽃신호기 한 자루: 붉은 막대 + 흔들리는 불꽃 + 바닥에 번지는 붉은빛 */
  A.flare = function (L) {
    var G = new T3.Group(), S = L.scene, tx = dot(0.22), st = new T3.Mesh(new T3.CylinderGeometry(0.022, 0.022, 0.30, 10), L.mat({ color: 0xc2261c, roughness: 0.6 }, { key: 'std' })), sp = [], gl = new T3.Mesh(new T3.PlaneGeometry(1, 1), ground({ map: tx, color: 0xff3318, opacity: 0.85 })); st.rotation.z = HP * 0.92; st.position.y = 0.035; st.castShadow = true; G.add(st); gl.rotation.x = -HP; gl.position.y = 0.025; gl.renderOrder = 4; G.add(gl);
    [[0xff2a12, 2.5, 0.75], [0xff7a3a, 1.0, 0.95], [0xfff1c8, 0.42, 1]].forEach(function (q, i) { var s = new T3.Sprite(new T3.SpriteMaterial({ map: tx, color: q[0], transparent: true, opacity: q[2], depthWrite: false, blending: T3.AdditiveBlending, fog: false, toneMapped: false })); s.position.set(0.17, 0.10 + i * 0.03, 0); s.renderOrder = 8; s.userData.k = q; G.add(s); sp.push(s); });
    S.add(G); G.visible = false; return { g: G, set: function (x, z) { G.position.set(x, 0, z); G.visible = true; }, hide: function () { G.visible = false; }, update: function (t) { if (!G.visible) return; var f = 0.82 + 0.12 * Math.sin(t * 23) + 0.10 * Math.sin(t * 37 + 1), nt = L.U.rNight.value; sp.forEach(function (s, i) { var q = s.userData.k, z = q[1] * f * (i ? 1 : 0.6 + nt * 0.7); s.scale.set(z, z, 1); }); var w = (4.5 + nt * 5) * f; gl.scale.set(w, w, 1); } };
  };

  /* 부서진 차: 게임이 쓰는 차 모양의 앞(뒤)을 찌그러뜨리고 앞바퀴를 꺾는다(고속도로 근무에서 쓰던 것) */
  A.wreck = function (L, RC, w, front, col, steer) {
    function sm(k) { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }
    var X = Math, S = L.scene, src = RC.types[w.type].near.m, g = src.geometry.clone(), P = g.attributes.position, W = g.attributes.aW, len = { sedan: 4.65, suv: 4.75 }[w.type], i, sg = front ? 1 : -1; g.deleteAttribute('iCol'); g.deleteAttribute('iSt');
    for (i = 0; i < P.count; i++) { if (W.getY(i) > 0.01) continue; var x = P.getX(i), y = P.getY(i), z = P.getZ(i) * sg, k = sm((z - (len / 2 - 1.25)) / 1.25), b = sm((z - (len / 2 - 1.75)) / 0.8) * (1 - sm((z - (len / 2 - 0.75)) / 0.7)), n = X.sin(x * 4.1 + 1.3) * 0.5 + X.sin(x * 9.7 + y * 7.0) * 0.3 + X.sin(y * 11 + 2.0) * 0.2, side = front ? 0.75 + 0.35 * x : 0.8 - 0.3 * x;
      z -= k * (0.40 + 0.17 * n) * side * (0.75 + 0.35 * y); y += b * (y > 0.6 ? 0.15 + 0.05 * n : 0) - k * (y > 0.5 ? 0.05 : 0) + k * 0.03 * n; x *= 1 + k * 0.05 * n; x += k * 0.05 * X.sin(z * 9 + y * 5); P.setXYZ(i, x, y, z * sg); }
    var N0 = g.attributes.normal.array.slice(); g.computeVertexNormals(); var NN = g.attributes.normal; for (i = 0; i < P.count; i++) if (W.getY(i) > 0.01 || P.getZ(i) * sg < len / 2 - 1.8) NN.setXYZ(i, N0[i * 3], N0[i * 3 + 1], N0[i * 3 + 2]); var c = new T3.Color(col).convertSRGBToLinear(), cA = new T3.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b]), 3), sA = new T3.InstancedBufferAttribute(new Float32Array([0, steer || 0, 0, 0]), 4); g.setAttribute('iCol', cA); g.setAttribute('iSt', sA);
    var m = new T3.InstancedMesh(g, src.material, 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; S.add(m); var o = { m: m, st: sA, x: w.x, z: w.z, y: 0, h: w.h, x0: w.x, len: len, wid: 1.9, pit: front ? 0.018 : -0.012 }, MX = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler(0, 0, 0, 'YXZ'), P1 = new T3.Vector3(), O1 = new T3.Vector3(1, 1, 1);
    o.sync = function (tt, k) { E.set(o.pit + (k || 0) * 0.012 * X.sin(tt * 31), o.h, (k || 0) * 0.010 * X.sin(tt * 23)); Q.setFromEuler(E); m.setMatrixAt(0, MX.compose(P1.set(o.x + (k || 0) * 0.02 * X.sin(tt * 19), 0, o.z), Q, O1)); m.instanceMatrix.needsUpdate = true; sA.setW(0, 2); sA.needsUpdate = true; }; RC.extra.push(o); return o;
  };
  return A;
})();
