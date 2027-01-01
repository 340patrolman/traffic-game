/* 🌃 밤과 비(v0.10.219) — 젖은 길에 비친 불빛 · 전조등·가로등 빛줄기 · 경광등 번짐 · 빗줄기와 물 튐.
   소유자(2027-01-01): 야간·우천 순찰에 차체 재질 · 밤·노을 하늘 · 빛 번짐(가벼운 판) · 영화 같은 색을 「서울패트롤에 적용」.
   무거운 방법을 쓰지 않는다 — 장면을 거꾸로 한 번 더 그리는 평면 반사도, 빛줄기를 층층이 더해 가는 계산도 없다:
   ① 비친 불빛: 등마다 「거울에 비친 자리」가 길바닥 어디인지 셈해 그 자리에만 길쭉한 빛을 깐다(등 200개까지 그리기 한 번). 바퀴 밑에서 시작하고 차·사람 뒤에 가려진다.
   ② 빛줄기: 속이 빈 원뿔 하나를 여럿 복사(그리기 한 번). 비스듬히 보이는 가장자리는 저절로 사라진다.
   ③ 빗줄기·물 튐: 자리 셈을 그래픽카드가 한다(전에는 빗방울 1,600개를 매 장면 자바스크립트로 옮겼다).
   게임 규칙·자리·신호·단속 판정은 하나도 안 건드린다. 등화를 안 켠 차(nolight)는 여기서도 불빛이 없다. 세기·폭은 그림을 보고 맞춘 설계값이다. */
TG.NightFx = (function () {
  var T3 = THREE, F = { on: false }, L = null, scene = null, mx = null, tm = 0, MAXL = 320, MAXC = 26, MAXG = 40, low = false;
  function mesh(g, m, order) { var o = new T3.Mesh(g, m); o.frustumCulled = false; o.visible = false; o.renderOrder = order; o.matrixAutoUpdate = false; o.userData.noBake = true; scene.add(o); return o; }
  function inst(base, n, at) { var g = new T3.InstancedBufferGeometry(), k; g.index = base.index; for (k in base.attributes) g.setAttribute(k, base.attributes[k]); for (k in at) { var b = new T3.InstancedBufferAttribute(new Float32Array(n * at[k]), at[k]); b.setUsage(T3.DynamicDrawUsage); g.setAttribute(k, b); } g.instanceCount = 0; return g; }
  function mat(o) { return new T3.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T3.AdditiveBlending, toneMapped: false, side: T3.DoubleSide }, o)); }

  // ───────── 만들기(밤이나 비가 처음 올 때 한 번) ─────────
  function build() {
    var quad = new T3.PlaneBufferGeometry(1, 1), cone = new T3.CylinderBufferGeometry(1, 1, 1, low ? 12 : 20, 1, true); cone.translate(0, 0.5, 0);
    // ① 비친 불빛. iP = 등 자리(x, 길바닥 y, z, 길바닥에서 등까지 높이) · iC = 색 · 등 반너비
    mx.rg = inst(quad, MAXL, { iP: 4, iC: 4 }); mx.ru = { wet: { value: 0 }, mac: { value: L.macro() }, tm: L.U.rTime, far: { value: 110 } };
    mx.refl = mesh(mx.rg, mat({ uniforms: mx.ru, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: ['attribute vec4 iP; attribute vec4 iC; varying vec3 vC; varying vec4 vK; varying vec3 vW; varying float vD; uniform float wet; uniform float far;',
        'void main() { float Hc = max(0.3, cameraPosition.y - iP.y), h = max(0.05, iP.w); vec2 d = iP.xz - cameraPosition.xz; float D = length(d); d /= max(D, 0.001); vec2 sd = vec2(-d.y, d.x);',
        ' float s = mix(0.20, 0.105, wet), m = D * Hc / (Hc + h);',   // m = 거울 자리까지 거리, s = 길바닥이 울퉁불퉁한 만큼(기울기)
        ' float r0 = Hc / (4.0 * s + h / max(0.5, D - m)), r1 = D - h / (4.0 * s + Hc / max(0.5, m)); r1 = max(r1, m + 0.3);',
        ' float r = mix(r0, r1, uv.y), wd = iC.w + 0.55 * s * r * max(0.4, D - r) / D; float x = (uv.x - 0.5) * 5.2 * wd;',
        ' vec3 w = vec3(cameraPosition.x + d.x * r + sd.x * x, iP.y + 0.062, cameraPosition.z + d.y * r + sd.y * x); vC = iC.rgb; vK = vec4(r, D, h / s, Hc / s); vD = x / wd; vW = w;',
        ' vC *= 1.0 - smoothstep(far * 0.55, far, D); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }'].join('\n'),
      fragmentShader: ['varying vec3 vC; varying vec4 vK; varying vec3 vW; varying float vD; uniform sampler2D mac; uniform float wet; uniform float tm;',
        'void main() { vec3 a = texture2D(mac, vW.xz / 7.0).rgb; float fine = texture2D(mac, vW.xz / 1.7 + vec2(0.0, tm * 0.07)).b, pd = smoothstep(0.50, 0.62, texture2D(mac, vW.xz / 23.0).r * 0.72 + a.b * 0.30) * wet;',
        ' float e = 0.5 * (vK.z / max(0.05, vK.y - vK.x) - vK.w / vK.x), x = vD + (fine - 0.5) * 1.5 * (1.0 - 0.6 * pd); e += (fine - 0.5) * 0.9 * (1.0 - 0.6 * pd);',
        ' float cs = (vK.w / vK.z + 1.0); float gz = vK.w / max(0.5, vK.x);',
        ' float I = exp(-e * e * (1.0 + 1.2 * pd)) * exp(-x * x * 0.9); I *= mix(0.40 + 0.9 * a.b, 1.35, pd); gl_FragColor = vec4(vC * I * mix(0.07, 0.85, wet), 1.0); }'].join('\n') }), 5);
    // ② 빛줄기. iM = 꼭지 자리 + 길이 · iD = 방향 + 끝 반지름 · iC = 색 + 처음 반지름
    mx.cg = inst(cone, MAXC, { iM: 4, iD: 4, iC: 4 });
    mx.cone = mesh(mx.cg, mat({ uniforms: { mac: mx.ru.mac, tm: L.U.rTime },
      vertexShader: ['attribute vec4 iM; attribute vec4 iD; attribute vec4 iC; varying vec3 vC; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vY;',
        'void main() { vec3 f = normalize(iD.xyz), u = abs(f.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), r = normalize(cross(u, f)), v = cross(f, r); float t = position.y, R = mix(iC.w, iD.w, t); vec3 o = r * position.x + v * position.z;',
        ' vec3 w = iM.xyz + f * iM.w * t + o * R; vN = o; vT = t; vC = iC.rgb; vW = w; vV = cameraPosition - w; vY = abs(f.y) > 0.5 ? 1.0 : (w.y - iM.y + 0.66) * 1.7; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }'].join('\n'),
      fragmentShader: ['varying vec3 vC; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vW; varying float vY; uniform sampler2D mac; uniform float tm;',
        'void main() { float d = length(vV), a = abs(dot(normalize(vN), vV / d)); a = a * a * (3.0 - 2.0 * a); float n = texture2D(mac, vec2(vW.x + vW.z, vW.y * 1.7) / 9.0 + vec2(tm * 0.02, tm * 0.05)).b; float k = (1.0 - vT); gl_FragColor = vec4(vC * a * k * k * smoothstep(0.0, 0.03, vT) * (0.62 + 0.76 * n) * smoothstep(0.6, 3.5, d) * smoothstep(0.0, 1.0, vY), 1.0); }'].join('\n') }), 9);
    // ③ 전조등이 길바닥에 깔리는 빛(다른 차). iP = 차 앞 자리와 방향
    mx.gg = inst(quad, MAXG, { iP: 4, iC: 4 });
    mx.pool = mesh(mx.gg, mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec3 vC; void main() { float s = sin(iP.w), c = cos(iP.w); vec2 p = vec2((uv.x - 0.5) * 7.0, uv.y * 20.0); vU = vec2(uv.x * 2.0 - 1.0, uv.y); vC = iC.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(iP.x + s * p.y + c * p.x, iP.y + 0.06, iP.z + c * p.y - s * p.x, 1.0); }',
      fragmentShader: 'varying vec2 vU; varying vec3 vC; void main() { float w = 0.34 + vU.y * 0.66, x = vU.x / w, a = max(0.0, 1.0 - x * x); a = a * a * pow(1.0 - vU.y, 1.6) * min(1.0, vU.y * 9.0 + 0.25); gl_FragColor = vec4(vC * a, 1.0); }' }), 4);
    // ④ 번짐: 불빛 둘레의 둥근 빛
    var hg = mx.hg = new T3.BufferGeometry(); [['position', 3], ['col', 3], ['sz', 1]].forEach(function (a) { var b = new T3.BufferAttribute(new Float32Array(MAXL * a[1]), a[1]); b.setUsage(T3.DynamicDrawUsage); hg.setAttribute(a[0], b); });
    mx.hu = { h: { value: 300 } };
    mx.halo = new T3.Points(hg, mat({ uniforms: mx.hu, vertexShader: 'attribute vec3 col; attribute float sz; varying vec3 vC; uniform float h; void main() { vec4 m = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_Position.z -= 0.003 * gl_Position.w; float s = sz * h * projectionMatrix[1][1] / max(0.5, -m.z); gl_PointSize = clamp(s, 2.0, 220.0); vC = col * min(1.0, s / 2.0) * (1.0 - smoothstep(150.0, 260.0, -m.z)); }',
      fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(vC * (k * k * k * 0.75 + exp(-r * r * 42.0) * 0.6), 1.0); }' })); mx.halo.frustumCulled = false; mx.halo.visible = false; mx.halo.renderOrder = 10; mx.halo.matrixAutoUpdate = false; scene.add(mx.halo);
    // ⑤ 빗줄기: 카메라 둘레 상자 안을 셰이더가 돌린다 · 전조등 앞을 지나는 빗방울은 환해진다
    var n = low ? 1000 : 2000, r = TG.makeRNG(3), P = [], K = [], i, g = new T3.BufferGeometry(); for (i = 0; i < n; i++) { var a = [r() * 34, r() * 18, r() * 34], k = r(); P.push(a[0], a[1], a[2], a[0], a[1], a[2]); K.push(k, 0, k, 1); }
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('k', new T3.Float32BufferAttribute(K, 2)); mx.wu = { tm: L.U.rTime, pp: { value: new T3.Vector4(0, -99, 0, 0) }, nt: { value: 0 } };
    mx.rain = new T3.LineSegments(g, mat({ uniforms: mx.wu, vertexShader: ['attribute vec2 k; uniform float tm; uniform vec4 pp; uniform float nt; varying vec4 vC; void main() { vec3 p = position, b = vec3(34.0, 18.0, 34.0), c = cameraPosition; p.y -= tm * (16.0 + k.x * 6.0); p.x -= tm * 1.6; p = c + mod(p - c + b * 0.5, b) - b * 0.5;',
        ' vec2 q = p.xz - pp.xz, f = vec2(sin(pp.w), cos(pp.w)); float al = dot(q, f), sd = abs(dot(q, vec2(f.y, -f.x))), hl = smoothstep(0.0, 1.5, al) * (1.0 - smoothstep(8.0, 20.0, al)) * (1.0 - smoothstep(0.9 + al * 0.20, 1.6 + al * 0.34, sd)) * (1.0 - smoothstep(1.2, 2.6, p.y - pp.y)) * nt;',
        ' p.y += k.y * 0.55; p.x += k.y * 0.055; vec4 m = viewMatrix * vec4(p, 1.0); float a = smoothstep(17.0, 6.0, -m.z) * smoothstep(0.5, 2.2, -m.z); vC = vec4(mix(vec3(0.62, 0.70, 0.80), vec3(1.0, 0.95, 0.82), hl) * a * (mix(0.38, 0.25, nt) + hl * 0.75), 1.0); gl_Position = projectionMatrix * m; }'].join('\n'), fragmentShader: 'varying vec4 vC; void main() { gl_FragColor = vC; }' })); mx.rainN = n; mx.rain.frustumCulled = false; mx.rain.visible = false; mx.rain.renderOrder = 11; mx.rain.matrixAutoUpdate = false; scene.add(mx.rain);
    // ⑥ 물 튐: 길바닥에 퍼지는 작은 고리
    var ng = low ? 130 : 340; mx.sg = inst(quad, ng, { iK: 4 }); for (i = 0; i < ng; i++) mx.sg.attributes.iK.setXYZW(i, r() * 30, r() * 30, r(), 1.6 + r() * 1.2); mx.sg.instanceCount = ng; mx.splashN = ng;
    mx.splash = mesh(mx.sg, mat({ uniforms: mx.wu, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7,
      vertexShader: 'attribute vec4 iK; uniform float tm; uniform vec4 pp; varying vec2 vU; varying float vA; void main() { float q = tm * iK.w + iK.z, t = fract(q), n = floor(q); vec2 p = iK.xy + vec2(fract(n * 0.754), fract(n * 0.569)) * 30.0, c = cameraPosition.xz; p = c + mod(p - c + 15.0, 30.0) - 15.0; vU = uv * 2.0 - 1.0; float s = 0.03 + t * 0.13; vA = (1.0 - t) * (1.0 - smoothstep(8.0, 15.0, distance(p, c))); gl_Position = projectionMatrix * viewMatrix * vec4(p.x + vU.x * s, pp.y + 0.07, p.y + vU.y * s, 1.0); }',
      fragmentShader: 'varying vec2 vU; varying float vA; uniform float nt; void main() { float r = length(vU), a = smoothstep(0.25, 0.0, abs(r - 0.78)) * vA; gl_FragColor = vec4(vec3(0.55, 0.62, 0.72) * a * mix(0.55, 0.30, nt), 1.0); }' }), 6);
  }

  // ───────── 켜고 끄기(날씨가 바뀔 때) ─────────
  F.set = function (sc, look, w) {   // w = skin.js 의 날씨 값
    L = look; scene = sc; low = L.q === 'low'; F.w = w; F.on = !!(w.fx || w.rain); F.rain = !!w.rain; if (F.on && !mx) { mx = {}; build(); }
    if (!mx) return; [mx.refl, mx.cone, mx.pool, mx.halo].forEach(function (m) { m.visible = false; }); mx.rain.visible = mx.splash.visible = F.rain; if (F.rain) { var rk = Math.min(1, (w.rainK || 1) / 1.9 * 1.25); mx.rain.geometry.setDrawRange(0, Math.round(mx.rainN * rk) * 2); mx.sg.instanceCount = Math.round(mx.splashN * rk); }   // 비의 세기(v0.10.224)
    mx.ru.wet.value = w.wet || w.damp || 0; mx.ru.far.value = low ? 80 : 120; mx.wu.nt.value = w.night || 0; F.fx = w.fx || 0; if (L.U.rTime.value > 900) L.U.rTime.value = 0;
  };

  // ───────── 매 장면: 켜져 있는 등을 모은다 ─────────
  var nl, nc, np, nh, cx, cy, cz, k0, slow = false;   // slow = 느린 기기(perf.js 가 차 수를 줄이는 중)면 빛줄기는 내 순찰차만
  function refl(x, y, z, h, r, g, b, w) { if (nl >= MAXL) return; mx.rg.attributes.iP.setXYZW(nl, x, y, z, h); mx.rg.attributes.iC.setXYZW(nl++, r, g, b, w); }
  function halo(x, y, z, s, r, g, b) { if (nh >= MAXL) return; mx.hg.attributes.position.setXYZ(nh, x, y, z); mx.hg.attributes.col.setXYZ(nh, r, g, b); mx.hg.attributes.sz.setX(nh++, s); }
  function beam(x, y, z, len, fx, fy, fz, R, r, g, b, r0) { if (nc >= MAXC || (slow && nc > 1)) return; mx.cg.attributes.iM.setXYZW(nc, x, y, z, len); mx.cg.attributes.iD.setXYZW(nc, fx, fy, fz, R); mx.cg.attributes.iC.setXYZW(nc++, r, g, b, r0); }
  // 차 한 대: 앞등 둘 · 뒷등 둘(보이는 쪽만)
  function car(x, y, z, h, head, tail, brake, mine) {
    brake = +brake || 0; var s = Math.sin(h), c = Math.cos(h), vx = cx - x, vz = cz - z, d = Math.sqrt(vx * vx + vz * vz) || 1, a = (vx * s + vz * c) / d, e, o, k = F.fx;
    for (e = -1; e <= 1; e += 2) {
      if (a > 0.05) { o = head; var q = Math.min(1, a * 1.4), X = x + s * o[2] + c * e * o[0], Z = z + c * o[2] - s * e * o[0]; refl(X, y, Z, o[1], 0.62 * q * k, 0.55 * q * k, 0.42 * q * k, 0.13); halo(X, y + o[1], Z, 1.1 + 1.5 * a * a * a, 0.95 * q * k, 0.86 * q * k, 0.68 * q * k); }
      if (a < 0.25) { o = tail; var q2 = Math.min(1, (0.25 - a) * 1.6) * (0.58 + 0.74 * brake) * k, X2 = x + s * o[2] + c * e * o[0], Z2 = z + c * o[2] - s * e * o[0]; refl(X2, y, Z2, o[1], 1.0 * q2, 0.055 * q2, 0.03 * q2, 0.16); halo(X2, y + o[1], Z2, 0.8 + 0.5 * brake, 0.85 * q2, 0.05 * q2, 0.03 * q2); }
    }
    if (d < (low ? 45 : 80)) { var far = 1 - d / 90; if (!mine && np < MAXG) { mx.gg.attributes.iP.setXYZW(np, x + s * (head[2] + 0.3), y, z + c * (head[2] + 0.3), h); var g = 0.20 * k * (0.4 + 0.6 * far); mx.gg.attributes.iC.setXYZ(np++, g, g * 0.90, g * 0.72); }
      if (mine || d < (low ? 0 : 55)) for (e = -1; e <= 1; e += 2) { var b = (mine ? 0.28 : 0.22 * far) * k * (F.rain ? 1.35 : 0.8) * (a > 0 ? 1 - 0.62 * Math.min(1, a * 1.3) : 1); beam(x + s * head[2] + c * e * head[0], y + head[1], z + c * head[2] - s * e * head[0], mine ? 17 : 12, s, -0.030, c, mine ? 2.1 : 1.6, b, b * 0.92, b * 0.76, 0.07); } }
  }
  var DH = [0.62, 0.68, 2.25], DT = [0.66, 0.85, -2.25], LAMP = {};
  function lampOf(type, T) { var k = type || '?'; if (LAMP[k]) return LAMP[k]; var P = TG.PatrolCar && TG.PatrolCar.has(type) ? TG.PatrolCar.lamps(type) : TG.CarBody && TG.CarBody.has(type) ? TG.CarBody.lamps(type) : T ? { head: [T.w * 0.33, 0.66, T.l / 2 + 0.02], tail: [T.w * 0.36, 0.78, -T.l / 2 - 0.02] } : { head: DH, tail: DT }; return (LAMP[k] = P); }
  var SC = { red: [[-1.5, 1.0, 0.06, 0.03]], yellow: [[-0.5, 1.0, 0.55, 0.05]], left: [[-1.5, 1.0, 0.06, 0.03], [0.5, 0.05, 1.0, 0.50]], straight: [[1.5, 0.05, 1.0, 0.50]], green: [[0.5, 0.05, 1.0, 0.50], [1.5, 0.05, 1.0, 0.50]] };
  F.frame = function (cam, G) {
    if (!F.on || !mx || !G) return; var p = G.player, e = cam.matrixWorld.elements, i, d, q; cx = e[12]; cy = e[13]; cz = e[14]; nl = nc = np = nh = 0; slow = !!TG.perf && TG.perf.scale < 0.65;
    var py = p ? p.y || 0 : 0, foot = !!(G.walker && G.walker.on), gy = foot && G.walker.y !== undefined ? G.walker.y : py; mx.wu.pp.value.set(p ? p.pos.x : cx, gy, p ? p.pos.z : cz, p ? p.heading : 0);
    if (F.fx > 0) {
      var k = F.fx, rim = low ? 75 : 120, inside = p && p.view === 'cockpit';
      if (p && p.mesh && p.mesh.visible !== false) {
        var T = p.T || {}, lp = p.pc ? TG.PatrolCar.lamps(p.pc === 'ioniq' ? 'psuv' : 'police') : lampOf('own' + (T.l || ''), T.l ? T : null), c = p.controls || {}; if (!inside) car(p.pos.x, py, p.pos.z, p.heading, lp.head, lp.tail, p.brakeLamp && p.brakeLamp.visible, true);
        // 🚨 경광등: 켜진 쪽만. 둘레 번짐 + 젖은 길에 길게 비친 색
        if (p.siren && !inside) { var ph = p.sirenPhase % 4, R = ph < 1 || (ph >= 2 && ph < 2.5), B = (ph >= 1 && ph < 2) || ph >= 3; bar(p.pos.x, py, p.pos.z, p.heading, p.barR, R, B, 1); }
      }
      var cars = G.traffic ? G.traffic.cars : [];
      for (i = 0; i < cars.length; i++) { q = cars[i]; if (!q.mesh || q.mesh.visible === false || q.trait === 'nolight' || q.isMoto || q.twoW || q.len < 2.6) continue; var m = q.mesh.position; d = Math.abs(m.x - cx) + Math.abs(m.z - cz); if (d > rim * 1.3) continue; k0 = lampOf(q.type, TG.vehmesh.TYPES[q.type]); car(m.x, m.y, m.z, q.mesh.rotation.y, k0.head, k0.tail, q.brakeGroup && q.brakeGroup.visible, false); }
      // 가로등
      var la = (G.city && G.city.lamps) || [], lr = low ? 60 : 95; for (i = 0; i < la.length; i++) { q = la[i]; if (Math.abs(q.x - cx) > lr || Math.abs(q.z - cz) > lr) continue; var lx = q.x + Math.sin(q.rot) * 2.3, lz = q.z + Math.cos(q.rot) * 2.3; refl(lx, 0, lz, 6.7, 0.50 * k, 0.34 * k, 0.16 * k, 0.24); halo(lx, 6.72, lz, 2.6, 0.55 * k, 0.40 * k, 0.21 * k); if (!low && Math.abs(q.x - cx) + Math.abs(q.z - cz) < 70) { d = 0.060 * k * (F.rain ? 1.5 : 1); beam(lx, 6.7, lz, 6.9, 0, -1, 0, 3.0, d, d * 0.74, d * 0.42, 0.16); } }
      // 신호등: 이쪽을 보는 등만
      var hd = G.world ? G.world.heads : []; for (i = 0; i < hd.length; i++) { q = hd[i]; if (q.kind !== 'veh' || !SC[q.last]) continue; var hp = q.mesh.position, ry = q.mesh.rotation.y, dx = cx - hp.x, dz = cz - hp.z; if (dx * dx + dz * dz > rim * rim || dx * Math.sin(ry) + dz * Math.cos(ry) < 1) continue; SC[q.last].forEach(function (v) { var X = hp.x + Math.cos(ry) * v[0] * 0.426, Z = hp.z - Math.sin(ry) * v[0] * 0.426; refl(X, 0, Z, hp.y, v[1] * 0.95 * k, v[2] * 0.95 * k, v[3] * 0.95 * k, 0.16); halo(X, hp.y, Z, 1.25, v[1] * 0.6 * k, v[2] * 0.6 * k, v[3] * 0.6 * k); }); }
    }
    flush();
  };
  /* 본 게임 밖(실제처럼 근무 · 교통안전 이야기 · 고속도로): 차·가로등·신호등 목록만 주면 같은 불빛을 깐다(v0.10.220)
     o = { cars: [{x, y, z, h, len, wid, brake, hid, type}], patrols: [{x, y, z, h, kind, brake, g, bar, bar_on}], lamps: [[x, z] …], lampH, sigs: [[x, y, z, 'r'|'y'|'g', 바라보는 x, z] …] } */
  F.tailY = function (q) { var t = q._ty || q.type; return q.len > 8 ? 1.0 : { truck: 0.60, tbox: 0.60, sedan: 0.77, taxi: 0.77, hatch: 0.85, suv: 0.95, van: 0.95 }[t] || 0.85; };   // 뒷등 높이(js/carbody.js 모양에서 잰 값)
  F.list = function (cam, o) {
    if (!F.on || !mx) return; var e = cam.matrixWorld.elements, i, q, k = F.fx, rim = low ? 60 : 85, lh = o.lampH || 7.9; cx = e[12]; cy = e[13]; cz = e[14]; nl = nc = np = nh = 0; slow = false; mx.wu.pp.value.y = 0;
    if (k > 0) {
      (o.patrols || []).forEach(function (p) { if (p.hid || (p.g && !p.g.visible) || Math.abs(p.x - cx) + Math.abs(p.z - cz) > rim * 1.4) return; var lp = TG.PatrolCar.lamps(p.kind === 'ioniq' ? 'psuv' : 'police'); car(p.x, p.y || 0, p.z, p.h, lp.head, lp.tail, p.brake, false); if (p.bar_on && p.bar) bar(p.x, p.y || 0, p.z, p.h, null, p.lit === 1, p.lit === 2, 0.8); });
      var cs = o.cars || []; for (i = 0; i < cs.length; i++) { q = cs[i]; if (q.hid || q.dead || Math.abs(q.x - cx) + Math.abs(q.z - cz) > rim * 1.3) continue; var w = (q.wid || 1.85) / 2 - 0.27, l = (q.len || 4.7) / 2; DL.head[0] = DL.tail[0] = w; DL.head[2] = l - 0.06; DL.tail[2] = -l + 0.04; DL.head[1] = l > 4 ? 0.9 : q._ty === 'truck' || q._ty === 'tbox' ? 0.79 : 0.68; DL.tail[1] = F.tailY(q); car(q.x, q.y || 0, q.z, q.h, DL.head, DL.tail, q.bl !== undefined ? q.bl : q.brake, false); }
      var la = o.lamps || [], lr = low ? 60 : 95; for (i = 0; i < la.length; i++) { q = la[i]; if (Math.abs(q[0] - cx) > lr || Math.abs(q[1] - cz) > lr) continue; refl(q[0], 0, q[1], lh, 0.50 * k, 0.34 * k, 0.16 * k, 0.24); halo(q[0], lh, q[1], 2.6, 0.55 * k, 0.40 * k, 0.21 * k); if (!low && Math.abs(q[0] - cx) + Math.abs(q[1] - cz) < 70) beam(q[0], lh, q[1], lh + 0.1, 0, -1, 0, 3.2, 0.060 * k, 0.044 * k, 0.025 * k, 0.16); }
      var SG = { r: [1.0, 0.06, 0.03], y: [1.0, 0.55, 0.05], g: [0.05, 1.0, 0.50] }; (o.sigs || []).forEach(function (s) { var c = SG[s[3]], dx = cx - s[0], dz = cz - s[2]; if (!c || dx * dx + dz * dz > rim * rim || dx * s[4] + dz * s[5] < 1) return; refl(s[0], 0, s[2], s[1], c[0] * 0.95 * k, c[1] * 0.95 * k, c[2] * 0.95 * k, 0.16); halo(s[0], s[1], s[2], 1.25, c[0] * 0.6 * k, c[1] * 0.6 * k, c[2] * 0.6 * k); });
    }
    flush();
  };
  function flush() {
    put(mx.refl, mx.rg, nl, ['iP', 'iC']); put(mx.cone, mx.cg, nc, ['iM', 'iD', 'iC']); put(mx.pool, mx.gg, np, ['iP', 'iC']);
    mx.hg.setDrawRange(0, nh); mx.halo.visible = nh > 0; ['position', 'col', 'sz'].forEach(function (a) { var b = mx.hg.attributes[a]; b.updateRange.count = nh * b.itemSize; b.needsUpdate = true; }); mx.hu.h.value = L.renderer.domElement.height * 0.5; F.count = [nl, nc, np, nh];
  }
  var DL = { head: [0.62, 0.68, 2.25], tail: [0.66, 0.85, -2.25] };
  function put(m, g, n, at) { g.instanceCount = n; m.visible = n > 0; if (n) at.forEach(function (a) { var b = g.attributes[a]; b.updateRange.count = n * b.itemSize; b.needsUpdate = true; }); }
  function bar(x, y, z, h, red, R, B, k) { var s = Math.sin(h), c = Math.cos(h), rx = red ? red.position.x : -0.35, by = red ? red.position.y : 1.75, bz = red ? red.position.z : 0; [[rx, R, [1.0, 0.07, 0.04]], [-rx, B, [0.10, 0.26, 1.0]]].forEach(function (q) { var X = x + s * bz + c * q[0], Z = z + c * bz - s * q[0], v = (q[1] ? 1 : 0.10) * k * F.fx, C = q[2]; refl(X, y, Z, by, C[0] * v * 0.80, C[1] * v * 0.80, C[2] * v * 0.80, 0.26); halo(X, y + by + 0.02, Z, q[1] ? 4.6 : 1.0, C[0] * v * 0.8, C[1] * v * 0.8, C[2] * v * 0.8); }); }
  return F;
})();
