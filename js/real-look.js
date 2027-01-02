/* ☀️ 실제처럼 근무(v0.10.196) — 빛과 재질. T-Book 설명 영상(미리 그려 둔 그림)과 같은 느낌을 폰에서 실시간으로 내는 방법:
   ① 움직이지 않는 것(건물·나무·기둥)의 그림자와 하늘가림은 **켤 때 한 번만 구워** 바닥 그림 한 장(R = 햇빛 · G = 하늘빛)에 담는다 → 달릴 때는 그림 한 번 읽는 값이다.
   ② 매 장면 새로 계산하는 그림자는 차·사람·라바콘뿐이다.
   ③ 유리·차 칠은 하늘과 둘레 건물을 미리 구운 반사 그림(PMREM)을 비춘다.
   외부 그림·모델 0개 — 무늬도 전부 코드로 만든다. three.js r128 그대로. */
TG.RealLook = (function () {
  var T3 = THREE, SM0 = T3.MeshStandardMaterial, SKY = { top: [0.105, 0.265, 0.62], mid: [0.33, 0.55, 0.86], low: [0.80, 0.88, 0.95], sun: [1.0, 0.93, 0.80] };
  // ───────── 셰이더 조각 고치기(이 쪽에서만) ─────────
  var CH = T3.ShaderChunk, patched = false;
  function patch() {
    if (patched) return; patched = true;
    CH.lights_fragment_begin = CH.lights_fragment_begin.replace('getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );', 'getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );\n#ifdef R_LOOK\n directLight.color *= rSunV;\n#endif');
    // 밝은 곳이 하얗게 날아가지 않고 색이 남는 필름 곡선 + 살짝 진한 색
    CH.tonemapping_pars_fragment = CH.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', [
      'uniform float rGrade; uniform float rVib;',   // 영화 같은 색(v0.10.219) 세기 — 안 넣어 준 재질에서는 0 이라 종전 그대로
      'vec3 CustomToneMapping( vec3 color ) {', ' color *= toneMappingExposure; color = (color * (2.43 * color + 0.06)) / (color * (2.35 * color + 0.66) + 0.13);',
      ' float l = dot(color, vec3(0.2126, 0.7152, 0.0722)); color = mix(vec3(l), color, 1.12); color *= mix(vec3(0.985, 0.995, 1.03), vec3(1.015, 1.0, 0.975), smoothstep(0.15, 0.8, l));',
      ' if (rGrade > 0.0) { float dk = 1.0 - smoothstep(0.0, 0.42, l); color *= mix(vec3(1.0), vec3(0.86, 1.03, 1.10), dk * rGrade); color *= mix(vec3(1.0), vec3(1.07, 1.005, 0.88), smoothstep(0.30, 0.85, l) * rGrade); color += vec3(0.0025, 0.0075, 0.0110) * rGrade; }',   // 어두운 곳 청록 · 밝은 곳 따뜻하게 · 가장 어두운 곳을 살짝 띄운다(뭉개지지 않게)
      ' if (rVib > 0.0) { float m = max(color.r, max(color.g, color.b)), n = min(color.r, min(color.g, color.b)); l = dot(color, vec3(0.2126, 0.7152, 0.0722)); color = mix(vec3(l), color, 1.0 + rVib * (1.0 - (m - n))); color = mix(color, color * color * (3.0 - 2.0 * color), rVib * 0.35); }',   // 옅은 색일수록 더 진하게(이미 진한 도색·간판은 그대로) · 살짝 또렷하게(v0.10.220)
      ' return saturate(color); }'].join('\n'));
  }
  var VP = 'varying vec3 vRW;\n', FP = ['#if __VERSION__ >= 300\n#define rTX0(s, u) textureLod(s, u, 0.0)\n#else\n#define rTX0(s, u) texture2D(s, u)\n#endif', 'varying vec3 vRW; float rPud = 0.0;',   // 되풀이 안에서 그림을 읽을 때는 밉을 고르지 않는다 → 윈도우에서 셰이더 만드는 시간이 짧아진다(v0.10.232)
    'uniform sampler2D rLM; uniform sampler2D rSD; uniform vec4 rB; uniform mat4 rSM; uniform float rOn; uniform float rSZ; uniform float rSnow; uniform float rWet; uniform float rLamp; uniform float rNight; uniform float rTX; uniform float rTm; uniform vec3 rSunD; uniform vec4 rHz;',
    'float rEdg(vec2 u) { vec2 e = min(u, 1.0 - u); return smoothstep(0.0, 0.045, min(e.x, e.y)); }',   // 구운 그림의 끝을 서서히 풀어 길에 선이 생기지 않게(v0.10.231)
    'float rSunF(vec3 w, vec3 n) { if (rOn < 0.5) return 1.0;', '#ifdef R_GROUND', ' vec2 u = (w.xz - rB.xy) * rB.zw; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 1.0; return mix(1.0, texture2D(rLM, u).r, rEdg(u));', '#else',
    ' float nl = dot(n, rSunD); vec4 p = rSM * vec4(w + n * max(0.12, rTX * 1.7 * sqrt(max(0.0, 1.0 - nl * nl))), 1.0); if (p.x < 0.002 || p.y < 0.002 || p.x > 0.998 || p.y > 0.998) return 1.0; float z = p.z - 0.0006, s = 0.0;',
    ' vec2 g = p.xy * rSZ - 0.5, f = fract(g), b = (floor(g) + 0.5) / rSZ; float e = 1.0 / rSZ;',
    ' \n#ifdef R_LOW\n for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) s += (i == 0 ? 1.0 - f.x : f.x) * (j == 0 ? 1.0 - f.y : f.y) * step(z, unpackRGBAToDepth(rTX0(rSD, b + vec2(float(i), float(j)) * e)));\n return s;\n#else\n for (int j = -1; j <= 2; j++) { float wy = j == -1 ? 1.0 - f.y : j == 2 ? f.y : 1.0; for (int i = -1; i <= 2; i++) { float wx = i == -1 ? 1.0 - f.x : i == 2 ? f.x : 1.0; s += wx * wy * step(z, unpackRGBAToDepth(rTX0(rSD, b + vec2(float(i), float(j)) * e))); } } return s / 9.0;\n#endif', '#endif', '}',
    'float rAOF(vec3 w, vec3 n) { if (rOn < 0.5) return 1.0; vec2 u = (w.xz + n.xz * 1.6 - rB.xy) * rB.zw; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 1.0; float a = mix(1.0, texture2D(rLM, u).g, rEdg(u));', '#ifdef R_GROUND', ' return a;', '#else', ' return mix(a, 1.0, clamp(w.y / 11.0, 0.0, 1.0));', '#endif', '}',
    'float rLampF(vec3 w) { if (rOn < 0.5) return 0.0; vec2 u = (w.xz - rB.xy) * rB.zw; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 0.0; return texture2D(rLM, u).b * rEdg(u) * (1.0 - smoothstep(4.0, 9.5, w.y)); }'].join('\n') + '\n';
  var U = { rLM: { value: null }, rSD: { value: null }, rB: { value: new T3.Vector4(-150, -150, 1 / 300, 1 / 300) }, rSM: { value: new T3.Matrix4() }, rOn: { value: 0 }, rSZ: { value: 4096 }, rTime: { value: 0 }, rSnow: { value: 0 }, rWet: { value: 0 }, rLamp: { value: 0 }, rNight: { value: 0 }, rGrade: { value: 0 }, rVib: { value: 0 }, rHz: { value: new T3.Vector4(0, 0, 0, 0) }, rTX: { value: 0.1 }, rSunD: { value: new T3.Vector3(0, 1, 0) } };
  U.rTm = U.rTime;   // 같은 시계의 다른 이름(이미 rTime 을 따로 적는 재질이 있어 이름이 겹치지 않게)
  // 날씨: 눈은 위를 보는 면에 쌓이고, 비는 바닥을 어둡고 번들거리게 한다
  function WX(sn) { return ['if (rSnow > 0.0) { float sn = smoothstep(0.45, 0.85, rN.y) * rSnow * (' + sn + '); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.84, 0.90), sn); roughnessFactor = mix(roughnessFactor, 0.9, sn); metalnessFactor *= 1.0 - sn; }',
    'if (rWet > 0.0) { float wt = smoothstep(0.6, 0.95, rN.y) * rWet;\n#ifdef ALPHATEST\n wt *= 0.25;\n#endif\n diffuseColor.rgb *= 1.0 - (0.42 + 0.22 * rPud) * wt; roughnessFactor = mix(roughnessFactor, mix(0.16, 0.05, rPud), wt * mix(0.85, 1.0, rPud)); }'].join('\n') + '\n'; }
  // 차체 투명 코팅(v0.10.219): 칠 위에 매끈한 막 한 겹 — 둘레 불빛·하늘이 또렷이 비친다. 재질에 defines.R_COAT 를 단 것만(타이어처럼 거친 자리는 뺀다)
  var COAT = '#if defined( R_COAT ) && defined( USE_ENVMAP )\n { vec3 cN = normalize(vNormal); if (dot(cN, geometry.viewDir) < 0.0) cN = -cN; float cF = 0.045 + 0.955 * pow(1.0 - saturate(dot(cN, geometry.viewDir)), 5.0); reflectedLight.indirectSpecular += getLightProbeIndirectRadiance(geometry.viewDir, cN, 0.07, maxMipLevel) * cF * R_COAT * (1.0 - smoothstep(0.55, 0.78, roughnessFactor)) * mix(rAOV, 1.0, 0.25); }\n#endif\n';
  // 젖은 길의 웅덩이(v0.10.219): 큰 얼룩 그림으로 자리를 정하고, 그 자리는 잔돌 무늬를 눕혀 거울에 가깝게 · 빗방울이 만드는 잔물결
  var PUD = 'if (rHz.w > 0.0025) normal = normalize(mix(normal, normalize(vNormal), 0.45));\nif (rWet > 0.0) { float pa = texture2D(rMac, vRW.xz / 23.0).r * 0.72 + texture2D(rMac, vRW.xz / 7.0).b * 0.30; rPud = smoothstep(0.50, 0.62, pa) * rWet; vec3 gN = normalize(vNormal); vec2 rp = (texture2D(rMac, vRW.xz / 0.9 + vec2(rTm * 0.11, rTm * 0.07)).rb + texture2D(rMac, vRW.zx / 0.7 - vec2(rTm * 0.09, rTm * 0.13)).rb - 1.0) * 0.05; normal = normalize(mix(normal, gN + (viewMatrix * vec4(rp.x, 0.0, rp.y, 0.0)).xyz, max(rPud, 0.35 * rWet))); }\n';
  /* 재질 하나. o = MeshStandardMaterial 값 · x = {ground, vp, vb(꼭짓점 끝), vn(법선 전), fp, fc(색), fr(거칠기 뒤), fn(법선 뒤), fe(발광), un} */
  // 공기(v0.10.220): 먼 곳의 안개색이 해 쪽은 금빛, 반대쪽은 하늘빛 · 낮은 곳에 옅은 김이 깔려 가로수길이 겹겹이 물러난다. 안개는 화면 색에서 섞는다(종전과 같은 자리)
  var AIR = '#ifdef USE_FOG\n { float fF = smoothstep(fogNear, fogFar, fogDepth); vec3 fV = normalize(vRW - cameraPosition); float fS = max(dot(fV, rSunD), 0.0), fS2 = fS * fS; vec3 fC = fogColor; if (rHz.w > 0.0) { fC = min(vec3(1.0), fogColor + rHz.rgb * (fS2 * 0.55 + fS2 * fS2 * fS2 * 0.75)); float fN = (1.0 - exp(-fogDepth * rHz.w)) * (0.30 + 0.55 * fS2) * exp(-max(vRW.y, 0.0) * 0.022); fF = max(fF, fN); } gl_FragColor.rgb = mix(gl_FragColor.rgb, fC, fF); }\n#endif\n';
  var serial = 0;
  function mat(o, x) { return dress(new SM0(o), x); }
  /* 이미 있는 MeshStandardMaterial 에 같은 빛·날씨를 입힌다(본 게임 그림층 skin.js 도 쓴다) */
  function dress(m, x) {
    x = x || {}; m.defines = { STANDARD: '', R_LOOK: '' }; if (x.ground) m.defines.R_GROUND = ''; if (L.q === 'low') m.defines.R_LOW = ''; var key = 'rl' + (x.key || (x.vp || x.vb || x.fp || x.fc || x.fr || x.fn || x.fe ? 'x' + (++serial) : 'std')) + (x.ground ? 'g' : '');
    m.customProgramCacheKey = function () { return key; };
    m.onBeforeCompile = function (s) {
      var k; for (k in U) s.uniforms[k] = U[k]; for (k in (x.un || {})) s.uniforms[k] = x.un[k];
      s.vertexShader = VP + (x.vp || '') + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (x.vn || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (x.vb || '')).replace('#include <color_vertex>', '#include <color_vertex>\n' + (x.vc || '')).replace('#include <fog_vertex>', '#include <fog_vertex>\n vec4 rw_ = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n rw_ = instanceMatrix * rw_;\n#endif\n vRW = (modelMatrix * rw_).xyz;\n' + (x.ve || ''));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n#include <packing>').replace('#include <packing>\n#include <dithering_pars_fragment>', '#include <dithering_pars_fragment>')
        .replace('void main() {', FP + (x.fp || '') + 'void main() {')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (x.fc || '')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (x.fr || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (x.fn || '')).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (x.fe || ''))
        .replace('#include <lights_physical_fragment>', 'vec3 rN = inverseTransformDirection(normal, viewMatrix); float rSunV = rSunF(vRW, rN); float rAOV = rAOF(vRW, rN);\n' + WX(x.sn || '1.0') + '#include <lights_physical_fragment>')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(dot(reflectedLight.indirectDiffuse, vec3(0.34, 0.42, 0.24))) * diffuseColor.rgb / max(dot(diffuseColor.rgb, vec3(0.34, 0.42, 0.24)), 0.001), 0.45) * rAOV * 1.75; reflectedLight.indirectSpecular *= mix(rAOV, 1.0, 0.25);\n if (rLamp > 0.0) { float lk = rLamp * rLampF(vRW);\n#ifndef R_GROUND\n lk *= mix(0.45, 1.0, clamp(rN.y, 0.0, 1.0)) * mix(0.10, 1.0, smoothstep(0.10, 0.34, roughnessFactor));\n#endif\n reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.74, 0.44) * lk; }\n#ifndef R_COAT\n reflectedLight.directSpecular *= 1.0 - 0.97 * rWet * smoothstep(0.6, 0.95, rN.y);\n#endif\n' + COAT + (x.fa || '')).replace('#include <fog_fragment>', AIR);
    };
    return m;
  }

  // ───────── 무늬 만들기 ─────────
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
  function tex(c, o) { o = o || {}; var t = new T3.CanvasTexture(c); if (o.rep !== false) t.wrapS = t.wrapT = T3.RepeatWrapping; t.encoding = o.lin ? T3.LinearEncoding : T3.sRGBEncoding; t.anisotropy = o.an || L.aniso || 4; return t; }
  function noiseTile(n, cells, oct, sd) {   // 이어 붙는 값 잡음 0~1
    var out = new Float32Array(n * n), r = TG.makeRNG(sd || 5), amp = 1, sum = 0, o, x, y, TW = new Float64Array(n), XA = new Int32Array(n), XB = new Int32Array(n);
    for (o = 0; o < oct; o++) { var c = cells << o, g = new Float32Array(c * c); for (x = 0; x < g.length; x++) g[x] = r();
      for (x = 0; x < n; x++) { var fx = x / n * c, ix = fx | 0, tx = fx - ix; TW[x] = tx * tx * (3 - 2 * tx); XA[x] = ix % c; XB[x] = (ix + 1) % c; }   // (v0.10.217) 가로 자리 셈은 줄마다 같으니 한 번만
      for (y = 0; y < n; y++) { var fy = y / n * c, iy = fy | 0, ty = fy - iy; ty = ty * ty * (3 - 2 * ty); var y0 = iy % c * c, y1 = (iy + 1) % c * c, k = y * n; for (x = 0; x < n; x++) { var x0 = XA[x], x1 = XB[x], t2 = TW[x], g0 = g[y0 + x0], g1 = g[y1 + x0], a = g0 + (g[y0 + x1] - g0) * t2, b = g1 + (g[y1 + x1] - g1) * t2; out[k + x] += (a + (b - a) * ty) * amp; } }
      sum += amp; amp *= 0.55; if (c * 2 > n) break; }
    for (x = 0; x < out.length; x++) out[x] /= sum; return out;
  }
  function put(c, fn) { var g = c.getContext('2d'), w = c.width, h = c.height, m = g.createImageData(w, h), D = m.data, i = 0, j = 0, q = [0, 0, 0, 255]; for (var y = 0; y < h; y++) for (var x = 0; x < w; x++, i++, j += 4) { q[3] = 255; fn(i, q, x, y); D[j] = q[0]; D[j + 1] = q[1]; D[j + 2] = q[2]; D[j + 3] = q[3]; } g.putImageData(m, 0, 0); return c; }
  function normalFrom(h, n, k, m) {
    m = m || n; var c = canvas(n, m), g = c.getContext('2d'), M = g.createImageData(n, m), D = M.data, j = 0;
    for (var y = 0; y < m; y++) { var R = y * n, U = ((y + m - 1) % m) * n, B = ((y + 1) % m) * n; for (var x = 0; x < n; x++, j += 4) { var nx = (h[R + (x ? x - 1 : n - 1)] - h[R + (x < n - 1 ? x + 1 : 0)]) * k, ny = (h[B + x] - h[U + x]) * k, il = 1 / Math.sqrt(nx * nx + ny * ny + 1); D[j] = (nx * il * 0.5 + 0.5) * 255; D[j + 1] = (ny * il * 0.5 + 0.5) * 255; D[j + 2] = (il * 0.5 + 0.5) * 255; D[j + 3] = 255; } }
    g.putImageData(M, 0, 0); return c;
  }
  var TX = {};
  function once(k, f) { return TX[k] || (TX[k] = f()); }
  function macro() {   // R 큰 얼룩 · G 금 · B 잔 얼룩(칠이 벗겨진 자리) · A 1
    return once('macro', function () {
      var n = 512, a = noiseTile(n, 4, 6, 11), b = noiseTile(n, 32, 5, 23), w = noiseTile(n, 5, 5, 37), w2 = noiseTile(n, 5, 5, 41), r = TG.makeRNG(9), P = [], i, G = 5;
      for (i = 0; i < G * G; i++) P.push([(i % G + 0.15 + r() * 0.7) / G, ((i / G | 0) + 0.15 + r() * 0.7) / G]);
      return tex(put(canvas(n), function (k, q, x, y) {
        var u = x / n + (w[k] - 0.5) * 0.16, v = y / n + (w2[k] - 0.5) * 0.16, d1 = 9, d2 = 9; for (i = 0; i < P.length; i++) { var dx = Math.abs(P[i][0] - u); dx = Math.min(dx, 1 - dx); var dy = Math.abs(P[i][1] - v); dy = Math.min(dy, 1 - dy); var d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
        q[0] = a[k] * 255; q[1] = Math.max(0, 1 - (d2 - d1) * n / 1.5) * (a[k] > 0.50 ? 1 : 0) * 255; q[2] = b[k] * 255;
      }), { lin: 1 });
    });
  }
  function asphaltN() { return once('asN', function () { var n = 512, r = TG.makeRNG(3), h = new Float32Array(n * n), i, f = noiseTile(n, 64, 3, 77); for (i = 0; i < 26000; i++) { var x = r() * n | 0, y = r() * n | 0, R = 0.8 + r() * 1.7, v = 0.35 + r() * 0.65; for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) { var d = Math.hypot(dx, dy); if (d < R) { var k = ((y + dy + n) % n) * n + (x + dx + n) % n; h[k] = Math.max(h[k], v * Math.sqrt(1 - d * d / (R * R))); } } } for (i = 0; i < h.length; i++) h[i] = h[i] * 0.8 + f[i] * 0.4; TX.asH = h; return tex(normalFrom(h, n, 1.5), { lin: 1 }); }); }
  function asphaltC() { return once('asC', function () { asphaltN(); var n = 512, h = TX.asH, r = TG.makeRNG(8), t = new Float32Array(n * n), i; for (i = 0; i < t.length; i++) t[i] = r(); return tex(put(canvas(n), function (k, q) { var v = 150 + h[k] * 62 + (t[k] - 0.5) * 30; q[0] = v; q[1] = v; q[2] = v * 0.99; }), { lin: 1 }); }); }
  // 차도: 바퀴 자국(차로마다 두 줄)·얼룩·금. uv = 세계 좌표(m), aTrk = 차로 가로 자리(차로 단위)·세기
  function road() {
    return once('road', function () {
      return mat({ color: 0xffffff, roughness: 0.93, metalness: 0, map: asphaltC(), normalMap: asphaltN(), normalScale: new T3.Vector2(0.55, 0.55), envMapIntensity: 0.55 }, { ground: true, key: 'road', sn: 'mix(0.86, 0.60, smoothstep(0.35, 0.80, rPol * (0.7 + 0.6 * texture2D(rMac, vRW.xz / 9.0).b))) * (0.62 + 0.62 * texture2D(rMac, vRW.xz / 5.3).b)', un: { rMac: { value: macro() } }, vp: 'attribute vec2 aTrk; varying vec2 vTrk;\n', ve: 'vTrk = aTrk;', fp: 'uniform sampler2D rMac; varying vec2 vTrk; float rPol;\n',
        fc: ['vec3 q1 = texture2D(rMac, vRW.xz / 61.0).rgb, q2 = texture2D(rMac, vRW.zx / 13.7 + 0.31).rgb, q3 = texture2D(rMac, vTrk.y > 0.5 ? vec2(vTrk.x * 0.9, (abs(vTrk.y - 2.0) < 0.5 ? vRW.x : vRW.z) / 190.0) : vRW.xz / 40.0).rgb;',
          'float det = diffuseColor.r; float w = vTrk.y > 0.5 ? 0.5 - 0.5 * cos(vTrk.x * 6.2832 * 2.0) : 0.35; float mid = vTrk.y > 0.5 ? pow(0.5 + 0.5 * cos((vTrk.x - 0.5) * 6.2832), 6.0) : 0.0;',
          'float v = ' + (0.150 * (L.asp || 1)).toFixed(4) + ' * (0.45 + det * 0.95) * (0.76 + q1.r * 0.50) * (' + (1.01 - (L.mot || 0.34) * 0.5).toFixed(3) + ' + q2.b * ' + (L.mot || 0.34).toFixed(3) + ') * (0.86 + q3.r * 0.30) * (1.05 - 0.17 * w) * (1.0 - 0.12 * mid);', 'float cr = texture2D(rMac, vRW.xz / 27.0).g; v *= 1.0 - ' + (L.crack || 0.62).toFixed(2) + ' * cr; rPol = w;', 'diffuseColor.rgb = vec3(v * 1.02, v, v * 0.985);'].join('\n'), fr: 'roughnessFactor = 0.95 - 0.13 * rPol;', fn: PUD });
    });
  }
  // 노면 칠: 닳아서 군데군데 아스팔트가 비친다
  function paint(c, wear) { var k = 'pt' + c + (wear || 0); return once(k, function () { return mat({ color: c, roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.6 }, { ground: true, key: 'paint', un: { rMac: { value: macro() }, rWear: { value: wear || 0.37 } }, fp: 'uniform sampler2D rMac; uniform float rWear;\n', fc: 'float a1 = texture2D(rMac, vRW.xz / 2.3).b, a2 = texture2D(rMac, vRW.zx / 23.0).r; float al = smoothstep(rWear, rWear + 0.11, a1 * 0.72 + a2 * 0.36); diffuseColor.rgb *= 0.80 + 0.22 * a2; diffuseColor.a = 0.30 + 0.68 * al;' }); }); }
  // 보도블록
  function paver(tint, k) {
    return once('pv' + k, function () {
      var n = 512, f = noiseTile(n, 24, 4, 31), h = new Float32Array(n * n), id = new Float32Array(n * n), r = TG.makeRNG(17 + k), V = [], i, x, y; for (i = 0; i < 400; i++) V.push(r());
      var W = 64, H = 32; for (y = 0; y < n; y++) for (x = 0; x < n; x++) { var row = y / H | 0, sx = (x + (row % 2) * W / 2) % n, bx = sx / W | 0, ex = Math.min(sx % W, W - 1 - sx % W), ey = Math.min(y % H, H - 1 - y % H), e = Math.min(ex, ey); h[y * n + x] = Math.min(1, e / 2.2) * 0.9 + f[y * n + x] * 0.25; id[y * n + x] = V[(row * 8 + bx) % 400]; }
      var c = tex(put(canvas(n), function (q, o) { var e = h[q] < 0.75 ? 0.62 : 1, v = (0.80 + id[q] * 0.26 + (f[q] - 0.5) * 0.30) * e; o[0] = Math.min(255, tint[0] * v); o[1] = Math.min(255, tint[1] * v); o[2] = Math.min(255, tint[2] * v); }));
      return mat({ map: c, normalMap: tex(normalFrom(h, n, 1.6), { lin: 1 }), normalScale: new T3.Vector2(0.7, 0.7), roughness: 0.88, envMapIntensity: 0.55 }, { ground: true, key: 'pave', un: { rMac: { value: macro() } }, fp: 'uniform sampler2D rMac;\n', fc: 'vec3 pm = texture2D(rMac, vRW.xz / 19.0).rgb; diffuseColor.rgb *= 0.74 + 0.46 * pm.r; diffuseColor.rgb *= 0.88 + 0.22 * texture2D(rMac, vRW.zx / 3.1).b;' });
    });
  }
  function grass() { return once('gr', function () { var n = 512, a = noiseTile(n, 6, 6, 51), b = noiseTile(n, 96, 3, 53), r = TG.makeRNG(4), c = canvas(n), g = c.getContext('2d'), i; g.fillStyle = '#4c6428'; g.fillRect(0, 0, n, n);
    for (i = 0; i < 30000; i++) { var x = r() * n, y = r() * n, l = 3 + r() * 6, t = (r() - 0.5) * 1.6, v = r(); g.strokeStyle = 'rgba(' + (62 + v * 74 | 0) + ',' + (92 + v * 74 | 0) + ',' + (30 + v * 36 | 0) + ',0.75)'; g.lineWidth = 1 + r(); for (var oy = 0; oy <= n; oy += n) { if (oy && y < n - 4) break; g.beginPath(); g.moveTo(x, y - oy); g.lineTo(x + Math.sin(t) * l, y - oy - Math.cos(t) * l); g.stroke(); } }
    var h = new Float32Array(n * n), d = g.getImageData(0, 0, n, n).data; for (i = 0; i < h.length; i++) h[i] = d[i * 4 + 1] / 255;
    return mat({ map: tex(c), normalMap: tex(normalFrom(h, n, 2.2), { lin: 1 }), roughness: 0.95, envMapIntensity: 0.35 }, { ground: true, key: 'grass', un: { rMac: { value: macro() } }, fp: 'uniform sampler2D rMac;\n', fc: 'vec3 gm = texture2D(rMac, vRW.xz / 47.0).rgb; diffuseColor.rgb *= mix(vec3(0.80, 0.86, 0.70), vec3(1.25, 1.16, 1.02), gm.r); diffuseColor.rgb *= 0.8 + 0.4 * texture2D(rMac, vRW.zx / 7.0).r;' + ({ winter: 'diffuseColor.rgb = dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)) * mix(vec3(2.05, 1.62, 0.92), vec3(1.45, 1.30, 0.80), gm.g);', spring: 'diffuseColor.rgb *= vec3(1.12, 1.08, 0.9);', autumn: 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.4, 0.5, 0.1)) * vec3(1.8, 1.45, 0.75), 0.45);' }[TG.season] || '') }); }); }
  function concrete(c, rough) { var k = 'cc' + c; return once(k, function () { var n = 256, a = noiseTile(n, 4, 6, 61), b = noiseTile(n, 64, 2, 67); return mat({ color: c, map: once('ccT', function () { return tex(put(canvas(n), function (i, q) { var v = 178 + a[i] * 70 + (b[i] - 0.5) * 34; q[0] = v; q[1] = v; q[2] = v * 0.985; })); }), roughness: rough || 0.86, envMapIntensity: 0.6 }, { key: 'std' }); }); }

  // ───────── 하늘 ─────────
  var SKF = ['varying vec3 vD; uniform vec3 uSun; uniform float uCloud; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uGlow; uniform vec3 uCl; uniform vec3 uCd; uniform vec4 uWarm;', 'float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }', 'float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }', 'float fb(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * n2(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }',
    'vec3 sky(vec3 d) { float y = max(d.y, 0.0); vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.28, y)); c = mix(c, uTop, smoothstep(0.16, 0.85, y)); float m = max(dot(d, uSun), 0.0); if (uWarm.w > 0.0) { float az = 0.5 + 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSun.xz + 1e-4)); c = mix(c, uWarm.rgb, uWarm.w * exp(-y * 7.0) * az * az * az); } c += uGlow * (pow(m, 6.0) * 0.10 + pow(m, 60.0) * 0.30); if (uWarm.w > 0.0) c += uGlow * pow(m, 900.0) * 3.0;',
    ' if (d.y > 0.02) { vec2 p = d.xz / (d.y + 0.16) * 1.15; float f = fb(p + fb(p * 0.7) * 0.8), k = smoothstep(0.74 - 0.24 * uCloud, 0.98 - 0.24 * uCloud, f) * smoothstep(0.02, 0.16, d.y) * min(1.0, uCloud); float sh = fb(p + uSun.xz * 0.12 + 3.0 * 0.0); vec3 cl = mix(uCl, uCd, smoothstep(0.52, 0.82, sh)); c = mix(c, cl, k * 0.88); } return c; }'].join('\n');
  // 🌇 노을·마른 밤의 공기(v0.10.220 · 소유자 2027-01-01 「GTA6같은 느낌으로」 = 분위기만 가져온다): 분홍빛 하늘에 해 쪽만 금빛, 해를 등진 거리는 겹겹이 옅어지고, 밤은 도시 불빛이 밴 하늘에 길이 은근히 번들거린다.
  //   본 게임(js/skin.js) · 실제처럼 근무 · 교통안전 이야기(js/real-mood.js)가 같은 값을 쓴다. 전부 그림을 보고 맞춘 설계값
  //   warm 해 쪽 지평선 색·세기 · hz 공기에 번지는 빛 색·짙기(1/m) · flare 해 둘레 부신 빛 · vib 옅은 색을 진하게 · damp 마른 길의 번들거림(미끄러움은 그대로)
  var AIRS = {
    // 낮(v0.10.222 · 소유자 「낮도 가능하지?」): 흰 차와 길이 하얗게 날아가지 않게 빛을 낮추고, 해는 더 따뜻하게 · 하늘은 더 파랗게 · 먼 곳은 옅은 햇살 안개로
    day: { sun: [1.0, 0.875, 0.68], si: 3.15, top: [0.080, 0.205, 0.50], mid: [0.265, 0.475, 0.78], low: [0.66, 0.80, 0.93], glow: [1.15, 0.90, 0.58], cl: [1.20, 1.14, 1.06], cd: [0.58, 0.66, 0.80], cloud: 1.05, ground: [0.17, 0.165, 0.165], ex: 0.80, vib: 0.18, grade: 0.18, hz: [0.15, 0.10, 0.02, 0.0013], warm: [0.55, 0.42, 0.22, 0.30] },
    dusk: { el: 10.5, sun: [1.0, 0.55, 0.25], si: 3.9, top: [0.050, 0.125, 0.42], mid: [0.33, 0.235, 0.46], low: [0.86, 0.40, 0.34], glow: [1.25, 0.58, 0.20], cl: [1.25, 0.54, 0.38], cd: [0.34, 0.22, 0.40], cloud: 1.22, ground: [0.17, 0.125, 0.125], city: [0.90, 0.58, 0.52], ex: 1.16, fog: [90, 860], warm: [1.40, 0.52, 0.13, 0.96], hz: [0.26, 0.10, -0.04, 0.0032], flare: [0.60, 0.30, 0.10], vib: 0.40, grade: 0.45, lamp: 0.55, night: 0.5, fx: 0.42, neon: 0.22 },
    night: { top: [0.010, 0.014, 0.046], mid: [0.030, 0.026, 0.066], low: [0.120, 0.074, 0.118], glow: [0.05, 0.05, 0.08], cl: [0.085, 0.060, 0.090], cd: [0.022, 0.022, 0.044], ground: [0.045, 0.036, 0.042], vib: 0.34, hz: [0.03, 0.03, 0.05, 0.0019], damp: 0.24, neon: 0.85, ex: 1.62, grade: 1, fx: 1, fogMix: 0.6 }
  };
  var L = { AIR: AIRS, PUD: PUD, mat: mat, dress: dress, SM0: SM0, tex: tex, canvas: canvas, put: put, noiseTile: noiseTile, normalFrom: normalFrom, once: once, macro: macro, road: road, paint: paint, paver: paver, grass: grass, concrete: concrete, U: U, aniso: 4 };

  /* 화면 하나를 연다 */
  L.open = function (cv, o) {
    o = o || {}; patch(); var R = L.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.keep });
    R.outputEncoding = T3.sRGBEncoding; R.toneMapping = T3.CustomToneMapping; R.toneMappingExposure = 0.92; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap; R.info.autoReset = false;
    return L.init(R, new T3.Scene(), new T3.PerspectiveCamera(50, 2, 0.15, 1400), o);
  };
  /* 이미 있는 화면(본 게임)에 빛을 연다. o.sun 을 주면 그 해를 쓴다 */
  L.init = function (R, S, C, o) {
    var low = o.q === 'low', mid = o.q === 'mid'; patch(); L.renderer = R; L.scene = S; L.camera = C; L.aniso = Math.min(low ? 2 : mid ? 4 : 8, R.capabilities.getMaxAnisotropy()); L.q = o.q || 'high';
    var az = (o.az === undefined ? 252 : o.az) * Math.PI / 180, el = (o.el || 41) * Math.PI / 180;   // 해: 서남서쪽 하늘(늦은 오후) — 길을 따라 비춰 건물 그늘이 차도를 덮지 않는다
    var D = L.sunDir = new T3.Vector3(); L.setSun = function (a, e) { D.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }; L.setSun(az, el);
    var sun = L.sun = o.sun || new T3.DirectionalLight(); sun.color.setRGB(1.0, 0.925, 0.80); sun.intensity = 2.75; sun.castShadow = true; var sz = low ? 1024 : 2048; sun.shadow.mapSize.set(sz, sz); sun.shadow.bias = -0.00035; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.6; var ex = L.shadowHalf = low ? 30 : 42; var sc = sun.shadow.camera; sc.left = -ex; sc.right = ex; sc.top = ex; sc.bottom = -ex; sc.near = 1; sc.far = 220; sc.updateProjectionMatrix(); if (!o.sun) { S.add(sun); S.add(sun.target); }
    // 하늘 반구: 큰 그림 한 장으로 구워 두고 그걸 비춘다
    var v3 = function (a) { return new T3.Vector3(a[0], a[1], a[2]); }, un = { uSun: { value: D }, uCloud: { value: 1 }, uTop: { value: v3(SKY.top) }, uMid: { value: v3(SKY.mid) }, uLow: { value: v3(SKY.low) }, uGlow: { value: v3([1.0, 0.86, 0.62]) }, uCl: { value: v3([1.02, 1.01, 1.0]) }, uCd: { value: v3([0.70, 0.76, 0.85]) }, uWarm: { value: new T3.Vector4(0, 0, 0, 0) } }, box = [];
    var dome = new T3.Mesh(new T3.SphereGeometry(1, 48, 32), new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, uniforms: un, vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: SKF + '\nvoid main() { vec3 d = normalize(vD); vec3 c = sky(d); if (d.y < 0.0) c = mix(uLow, uLow * vec3(0.375, 0.352, 0.326), smoothstep(0.0, 0.10, -d.y)); gl_FragColor = vec4(c, 1.0);\n#include <encodings_fragment>\n}' }));
    // 반사용 작은 세상: 하늘 + 땅 + 건물 윤곽
    var ES = new T3.Scene(), d2 = dome.clone(); d2.scale.setScalar(400); ES.add(d2); var gd = new T3.Mesh(new T3.CircleGeometry(380, 40), new T3.MeshBasicMaterial({ color: new T3.Color(0.20, 0.20, 0.205) })); gd.rotation.x = -Math.PI / 2; gd.position.y = -1.2; ES.add(gd); L.envGround = gd.material.color;
    var rr = TG.makeRNG(5), i; for (i = 0; i < 26; i++) { var a = i / 26 * 6.283 + rr() * 0.1, rd = 90 + rr() * 70, h = 14 + rr() * 60, lit = 0.24 + 0.55 * Math.max(0, -(Math.sin(a) * D.x + Math.cos(a) * D.z)), b = new T3.Mesh(new T3.BoxGeometry(16 + rr() * 18, h, 14), new T3.MeshBasicMaterial({ color: new T3.Color(lit, lit * 0.98, lit * 0.95) })); b.position.set(Math.sin(a) * rd, h / 2 - 2, Math.cos(a) * rd); b.lookAt(0, h / 2 - 2, 0); ES.add(b); box.push([b.material.color, lit, b]); }
    // 밤 도시의 불빛(v0.10.219): 반사용 작은 세상의 건물에 켜진 창·간판을 붙인다 — 밤에 차체와 젖은 길에 서울 불빛이 비친다. 날씨가 바뀔 때 한 번 굽는 그림이라 달릴 때 드는 값은 없다
    var NP = [], NC = [], nn = TG.makeRNG(21), HUE = [[1.0, 0.78, 0.46], [1.0, 0.86, 0.62], [0.82, 0.90, 1.0], [1.0, 0.70, 0.36]], SGN = [[1.0, 0.16, 0.10], [0.10, 0.50, 1.0], [0.15, 0.95, 0.55], [1.0, 0.30, 0.65], [1.0, 0.62, 0.10]], V0 = new T3.Vector3();
    function glowQ(b, x, y, w, h, c, k) { [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].forEach(function (q) { V0.set(x + q[0] * w / 2, y + q[1] * h / 2, 7.4).applyMatrix4(b.matrixWorld); NP.push(V0.x, V0.y, V0.z); NC.push(c[0] * k, c[1] * k, c[2] * k); }); }
    box.forEach(function (q) { var b = q[2], g = b.geometry.parameters, i, x, y; b.updateMatrixWorld(true); for (y = -g.height / 2 + 6; y < g.height / 2 - 1; y += 3.6) for (x = -g.width / 2 + 1.6; x < g.width / 2 - 1; x += 3.0) if (nn() < 0.36) glowQ(b, x, y, 2.0, 2.0, HUE[nn() * 4 | 0], 1.1 + nn() * 1.9); for (i = 0; i < 2; i++) glowQ(b, (nn() - 0.5) * g.width * 0.6, -g.height / 2 + 4.2 + i * 2.4, 3 + nn() * 3, 1.0, SGN[nn() * 5 | 0], 3.2 + nn() * 2.0); });
    var ng = new T3.BufferGeometry(); ng.setAttribute('position', new T3.Float32BufferAttribute(NP, 3)); ng.setAttribute('color', new T3.Float32BufferAttribute(NC, 3)); var neon = new T3.Mesh(ng, new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide })); neon.visible = false; ES.add(neon);
    // 하늘 값이 바뀌면(날씨·시간) 반사 그림과 보이는 하늘을 다시 굽는다
    var W2 = low ? 1024 : 2048, rt = new T3.WebGLRenderTarget(W2, W2 / 4, { minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: false }); rt.texture.wrapS = T3.RepeatWrapping;
    // 해 둘레의 부신 빛(v0.10.220): 낮게 뜬 해 자리에 둥근 빛 두 장 — 속은 건물·나무에 가려지고, 겉의 옅은 빛은 가장자리를 넘어 번진다. 화면을 한 번 더 그리는 번짐 계산은 없다
    var FL = null; function flare(c) {
      if (!c && !FL) return; if (!FL) { FL = new T3.Group(); [[0.30, true], [0.95, false]].forEach(function (q) { var m = new T3.Mesh(new T3.PlaneGeometry(1, 1), new T3.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: q[1], fog: false, toneMapped: false, blending: T3.AdditiveBlending, uniforms: { c: { value: new T3.Vector3() } }, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; uniform vec3 c; void main() { float r = length(vU); if (r > 1.0) discard; float k = 1.0 - r; gl_FragColor = vec4(c * ' + (q[1] ? '(k * k * 0.8 + exp(-r * r * 60.0) * 0.9)' : 'k * k * k * 0.42') + ', 1.0); }' })); m.scale.setScalar(820 * q[0] * 2); m.frustumCulled = false; m.renderOrder = q[1] ? 1 : 12; FL.add(m); }); FL.userData.noBake = true; S.add(FL); }
      FL.visible = !!c; if (c) FL.children.forEach(function (m) { m.material.uniforms.c.value.set(c[0], c[1], c[2]); });
    }
    L.flare = function () { if (FL && FL.visible) { C.getWorldPosition(FV); FL.position.copy(FV).addScaledVector(D, 820); FL.lookAt(FV); } }; var FV = new T3.Vector3();
    L.setSky = function (p) {
      if (p) { ['top', 'mid', 'low', 'glow', 'cl', 'cd'].forEach(function (k) { if (p[k]) un['u' + k[0].toUpperCase() + k.slice(1)].value.set(p[k][0], p[k][1], p[k][2]); }); if (p.cloud !== undefined) un.uCloud.value = p.cloud; var wm = p.warm || [0, 0, 0, 0], hz = p.hz || [0, 0, 0, 0]; un.uWarm.value.set(wm[0], wm[1], wm[2], wm[3]); U.rHz.value.set(hz[0], hz[1], hz[2], hz[3]); U.rVib.value = p.vib || 0; flare(p.flare); neon.visible = !!p.neon; neon.material.color.setScalar(p.neon || 0); if (p.ground) L.envGround.setRGB(p.ground[0], p.ground[1], p.ground[2]); if (p.city) box.forEach(function (q) { q[0].setRGB(q[1] * p.city[0], q[1] * 0.98 * p.city[1], q[1] * 0.95 * p.city[2]); }); }
      R.info.reset();   // 한 장면 안에서 두 번 구우면 three 가 굽는 판을 다시 올리지 않아(장면 번호로 센다) 반사 그림이 새까매진다 → 번호를 넘긴다
      var pm = new T3.PMREMGenerator(R), tm = R.toneMapping, old = L.envRT; R.toneMapping = T3.NoToneMapping; L.envRT = pm.fromScene(ES, 0.012, 0.5, 900); S.environment = L.envRT.texture; R.toneMapping = tm; pm.dispose(); if (old) old.dispose();
      quad(R, new T3.ShaderMaterial({ uniforms: un, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vU;' + SKF + '\nvoid main() { float a = vU.x * 6.28318, e = vU.y * vU.y * 1.5708; vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e)); vec3 c = sky(d); gl_FragColor = vec4(sqrt(clamp(c * 0.5, 0.0, 1.0)), 1.0); }' }), rt);
    };
    L.setSky();
    // 화면에 보이는 하늘
    var vis = L.dome = new T3.Mesh(new T3.SphereGeometry(900, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.62), new T3.ShaderMaterial({ side: T3.BackSide, depthWrite: false, fog: false, uniforms: { t: { value: rt.texture }, rGrade: U.rGrade, rVib: U.rVib }, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: '#include <common>\nvarying vec3 vD; uniform sampler2D t; void main() { vec3 d = normalize(vD); vec2 u = vec2(fract(atan(d.x, d.z) / 6.28318 + 1.0), sqrt(clamp(asin(clamp(d.y, 0.0, 1.0)) / 1.5708, 0.0, 1.0))); vec3 c = texture2D(t, u).rgb; c = c * c * 2.0; gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}' })); vis.renderOrder = -10; vis.frustumCulled = false; S.add(vis);
    if (!o.sun) S.fog = new T3.Fog(new T3.Color(0.80, 0.865, 0.925), 90, 760);   // 먼 곳은 뿌옇게(안개색은 화면 색 그대로 쓴다)
    return L;
  };
  function quad(R, m, rt, keep) { var s = new T3.Scene(), c = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new T3.Mesh(new T3.PlaneBufferGeometry(2, 2), m); q.frustumCulled = false; s.add(q); var a = R.autoClear, o = R.getRenderTarget(), tm = R.toneMapping; R.toneMapping = T3.NoToneMapping; R.setRenderTarget(rt); R.render(s, c); R.setRenderTarget(o); R.toneMapping = tm; R.autoClear = a; q.geometry.dispose(); if (!keep) m.dispose(); }
  /* 굽기: 장면에 놓인 것 가운데 userData.st(고정)만 그려 햇빛 깊이 → 위에서 본 높이 → 바닥 빛 그림 순으로 */
  L.bake = function (half, cx, cz) { var j = L.bakeJobs(half, cx, cz); j.forEach(function (f) { f(); }); return L.bakeMs; };
  // 같은 일을 토막으로 — 달리는 중에는 한 장면에 하나씩 돌려 화면이 멎지 않게 한다(마지막 토막에서 한꺼번에 바꿔 끼운다)
  L.bakeJobs = function (half, cx, cz, cut) {
    var J = [], D = L.sunDir.clone(), SMX = new T3.Matrix4(), sd, hm, lm;
    var R = L.renderer, S = L.scene, low = L.q === 'low', ms = 0, hide = [], swap = [], dm = {}, SZ = low ? 2048 : 4096; SZ = Math.min(SZ, R.capabilities.maxTextureSize);
    function on(fn) { return function () { var t0 = Date.now(); if (L.beforeBake) L.beforeBake(cx, cz, half); hide.length = swap.length = 0;
    S.updateMatrixWorld(true);
    S.traverse(function (o) { if (!o.isMesh && !o.isSprite && !o.isPoints) return; if (!o.userData.st || o.userData.noBake) { if (o.visible) { hide.push(o); o.visible = false; } return; } var mt = o.material, k = mt.alphaTest > 0 && mt.map ? mt.map.uuid : 'std'; if (!dm[k]) dm[k] = new T3.MeshDepthMaterial({ depthPacking: T3.RGBADepthPacking, side: T3.DoubleSide, map: k === 'std' ? null : mt.map, alphaTest: k === 'std' ? 0 : 0.4 }); swap.push([o, mt]); o.material = dm[k]; });
    var bg = S.background, fg = S.fog, en = S.environment, cc = new T3.Color(), ca = R.getClearAlpha(), se = R.shadowMap.enabled; R.getClearColor(cc); S.background = null; S.fog = null; S.environment = null; R.shadowMap.enabled = false; R.setClearColor(0xffffff, 1); fn();
    swap.forEach(function (q) { q[0].material = q[1]; }); hide.forEach(function (q) { q.visible = true; }); R.setRenderTarget(null); R.setClearColor(cc, ca); S.background = bg; S.fog = fg; S.environment = en; R.shadowMap.enabled = se; ms += Date.now() - t0; }; }
    // ① 해에서 본 깊이
    J.push(on(function () { var c1 = new T3.OrthographicCamera(-half * 1.42, half * 1.42, half * 1.42, -half * 1.42, 1, 1300); c1.position.set(cx + D.x * 620, D.y * 620, cz + D.z * 620); c1.lookAt(cx, 0, cz); c1.updateMatrixWorld(true);
    sd = new T3.WebGLRenderTarget(SZ, SZ, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }); R.setRenderTarget(sd); R.clear(); R.render(S, c1);
    var B = new T3.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); SMX.copy(B).multiply(c1.projectionMatrix).multiply(c1.matrixWorldInverse); }));
    // ② 위에서 본 높이
    J.push(on(function () { var HZ = low ? 768 : 1024, c2 = new T3.OrthographicCamera(-half, half, half, -half, 1, 261); c2.position.set(cx, 200, cz); c2.up.set(0, 0, -1); c2.lookAt(cx, 0, cz); c2.updateMatrixWorld(true); hm = new T3.WebGLRenderTarget(HZ, HZ, { minFilter: T3.NearestFilter, magFilter: T3.NearestFilter }); R.setRenderTarget(hm); R.clear(); R.render(S, c2); }));
    // ③ 바닥 빛 그림
    var dk = L.deck;   // 고가(남북으로 지나는 판): 위에서 본 높이로는 밑이 꽉 막힌 것으로 보이므로 판은 빼고, 옆이 트인 천장이 가리는 몫만 셈한다 [반폭, 밑높이, 윗높이]
    var LZ = low ? 1536 : 3072; LZ = Math.min(LZ, R.capabilities.maxTextureSize); var iso = R.capabilities.isWebGL2, lz = iso ? LZ : 2048, qm, nt = cut || 1;
    J.push(function () { lm = new T3.WebGLRenderTarget(lz, lz, { minFilter: T3.LinearMipmapLinearFilter, magFilter: T3.LinearFilter, generateMipmaps: true, depthBuffer: false }); lm.texture.anisotropy = L.aniso; lm.texture.generateMipmaps = false;
    qm = new T3.ShaderMaterial({ uniforms: { sd: { value: sd.texture }, hm: { value: hm.texture }, M: { value: SMX }, c: { value: new T3.Vector3(cx, cz, half) }, sz: { value: 1 / (half * 2.84) } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: ['#include <common>', '#include <packing>', '#if __VERSION__ >= 300\n#define rTX0(s, u) textureLod(s, u, 0.0)\n#else\n#define rTX0(s, u) texture2D(s, u)\n#endif', 'varying vec2 vU; uniform sampler2D sd; uniform sampler2D hm; uniform mat4 M; uniform vec3 c; uniform float sz;', 'float H(vec2 w) { vec2 u = (w - c.xy) / (2.0 * c.z) + 0.5; if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return 0.0; u.y = 1.0 - u.y; float d = unpackRGBAToDepth(rTX0(hm, u)); float h = d > 0.9999 ? 0.0 : max(0.0, 200.0 - (1.0 + d * 260.0)); ' + (dk ? 'if (abs(w.x) < ' + (dk[0] + 0.4).toFixed(2) + ' && h > ' + (dk[1] - 1.2).toFixed(2) + ' && h < ' + (dk[2] + 0.6).toFixed(2) + ') h = 0.0; ' : '') + 'return h; }',
        'void main() { vec2 w = c.xy + (vU * 2.0 - 1.0) * c.z; vec4 p = M * vec4(w.x, 0.05, w.y, 1.0); float z = p.z - 0.0002, rot = rand(vU) * 6.2832, bl = 0.0, bn = 0.0; mat2 J = mat2(M[0][0], M[0][1], M[2][0], M[2][1]); float dj = J[0][0] * J[1][1] - J[1][0] * J[0][1]; vec2 gz = vec2(M[0][2] * J[1][1] - M[2][2] * J[0][1], M[2][2] * J[0][0] - M[0][2] * J[1][0]) / dj;',   // 바닥이 해에 비스듬한 만큼 깊이를 고쳐 잰다(바닥이 제 그늘을 만들지 않게)
        ' for (int i = 0; i < 12; i++) { float f = float(i), r = sqrt((f + 0.5) / 12.0) * 2.2 * sz, a = f * 2.39996 + rot; vec2 o = vec2(cos(a), sin(a)) * r; float d = unpackRGBAToDepth(rTX0(sd, p.xy + o)), zz = z + dot(gz, o); if (d < zz) { bl += (zz - d) * 1299.0; bn += 1.0; } }',
        ' float s = 1.0; if (bn > 0.0) { float pen = max(clamp(bl / bn * 0.022, 0.07, 2.2), ' + ((half > 200 ? 1.9 : 1.25) * 2.84 * half / SZ).toFixed(3) + ') * sz; s = 0.0; for (int i = 0; i < 40; i++) { float f = float(i), r = sqrt((f + 0.5) / 40.0) * pen, a = f * 2.39996 + rot; vec2 o = vec2(cos(a), sin(a)) * r; s += step(z + dot(gz, o), unpackRGBAToDepth(rTX0(sd, p.xy + o))); } s /= 40.0; }',
        ' float ao = 0.0; for (int k = 0; k < 14; k++) { float a = (float(k) + rot * 0.16) / 14.0 * 6.2832; vec2 dr = vec2(cos(a), sin(a)); float mx = 0.0, st = 0.55; for (int j = 0; j < 9; j++) { float h = H(w + dr * st); if (h > 0.4) mx = max(mx, h / sqrt(h * h + st * st)); st *= 1.75; } ao += 1.0 - mx * mx * 0.92; } ao /= 14.0; ao = pow(ao, 1.15);' + (dk ? ' { vec2 e = vec2(-' + dk[0].toFixed(2) + ' - w.x, ' + dk[0].toFixed(2) + ' - w.x) / ' + dk[1].toFixed(2) + '; e = e / sqrt(1.0 + e * e); ao *= 1.0 - (e.y - e.x) * 0.5 * 0.62; }' : ''),
        ' gl_FragColor = vec4(s, ao, 0.0, 1.0); }'].join('\n') }); });
    for (var ti = 0; ti < nt * nt; ti++) (function (i) { J.push(function () { var t0 = Date.now(), w = Math.ceil(lz / nt); lm.scissorTest = nt > 1; lm.scissor.set((i % nt) * w, ((i / nt) | 0) * w, w, w); if (i === nt * nt - 1 && !(L.lamps && L.lamps.length)) lm.texture.generateMipmaps = true; quad(R, qm, lm, i < nt * nt - 1); ms += Date.now() - t0; }); })(ti);
    J.push(function () { lm.scissorTest = false; lm.scissor.set(0, 0, lz, lz);
    if (L.lamps && L.lamps.length) {   // 밤 가로등이 바닥에 떨구는 빛(파란 칸)
      var ls = new T3.Scene(), lc = new T3.OrthographicCamera(-half, half, half, -half, 0, 10), pg = new T3.PlaneBufferGeometry(1, 1), lk = L.lamps.filter(function (p) { return Math.abs(p[0] - cx) < half + 14 && Math.abs(p[1] - cz) < half + 14; }), im = new T3.InstancedMesh(pg, new T3.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T3.DoubleSide, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; void main() { gl_FragColor = vec4(0.0, 0.0, pow(max(0.0, 1.0 - length(vU)), 1.7), 0.0); }' }), Math.max(1, lk.length)), mm = new T3.Matrix4();
      im.count = lk.length; lk.forEach(function (p, i) { mm.makeScale(26, 26, 1); mm.setPosition(p[0] - cx, p[1] - cz, -5); im.setMatrixAt(i, mm); }); im.frustumCulled = false; ls.add(im); lc.updateMatrixWorld(true); lm.texture.generateMipmaps = true;
      var ac = R.autoClear, t3 = R.toneMapping, o3 = R.getRenderTarget(); R.autoClear = false; R.toneMapping = T3.NoToneMapping; R.setRenderTarget(lm); R.render(ls, lc); R.setRenderTarget(o3); R.autoClear = ac; R.toneMapping = t3; pg.dispose(); im.material.dispose();
    }
    hm.dispose(); if (L.lmOld) { L.lmOld.dispose(); L.sdOld.dispose(); } L.lmOld = lm; L.sdOld = sd; U.rSM.value.copy(SMX); U.rSD.value = sd.texture; U.rLM.value = lm.texture; U.rB.value.set(cx - half, cz - half, 0.5 / half, 0.5 / half); U.rOn.value = 1; U.rSZ.value = SZ; U.rTX.value = 2.84 * half / SZ; U.rSunD.value.copy(D); L.bakeMs = ms; }); J.drop = function () { [sd, hm, lm].forEach(function (t) { if (t) t.dispose(); }); }; return J;
  };
  /* 셰이더를 첫 장면 전에 한꺼번에 나눠 만든다(v0.10.232). 처음 그릴 때 하나씩 차례로 만들면 그동안 화면이 통째로 멎는다(윈도우에서 7초).
     임시 렌더러로 같은 글을 먼저 넘겨 두고(만들어졌는지 묻지 않으면 브라우저가 여러 가닥으로 나눠 만든다) 다 되면 진짜 렌더러가 만든 것을 그대로 쓴다. 나눠 만들 줄 모르는 기기에서는 종전대로. */
  L.warm = function (done, step) {
    var R = L.renderer, gl = R.getContext(), X = null, ps = [], R2 = null, t0 = Date.now(), K = ['linkProgram', 'getProgramParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getShaderParameter'];
    function end() { R.resetState(); done(); }
    try { X = gl.getExtension('KHR_parallel_shader_compile'); } catch (e) { X = null; }
    if (!X || L.noWarm || !/Chrome\//.test(navigator.userAgent)) { done(); return; }   // 만든 것을 다시 쓰는 브라우저에서만(아이폰 쪽은 두 번 만들 수 있다)
    var link = gl.linkProgram;
    try {
      gl.linkProgram = function (p) { ps.push(p); link.call(gl, p); };
      gl.getProgramParameter = function (p, k) { return k === 35714 ? true : 0; }; gl.getProgramInfoLog = gl.getShaderInfoLog = function () { return ''; }; gl.getShaderParameter = function () { return true; };
      R2 = new T3.WebGLRenderer({ canvas: R.domElement, context: gl, antialias: true }); R2.debug.checkShaderErrors = false; R2.outputEncoding = R.outputEncoding; R2.toneMapping = R.toneMapping; R2.toneMappingExposure = R.toneMappingExposure; R2.shadowMap.enabled = R.shadowMap.enabled; R2.shadowMap.type = R.shadowMap.type; R2.physicallyCorrectLights = R.physicallyCorrectLights;
      L.scene.updateMatrixWorld(true); R2.compile(L.scene, L.camera);
    } catch (e) { if (window.console) console.warn('warm', e); }
    K.forEach(function (k) { delete gl[k]; }); if (R2) try { R2.dispose(); } catch (e) {} R.resetState();
    var n = ps.length, left = ps.slice();
    (function wait() {
      if (gl.isContextLost()) { done(); return; }
      left = left.filter(function (p) { if (!gl.getProgramParameter(p, X.COMPLETION_STATUS_KHR)) return true; gl.getProgramParameter(p, 35714); return false; });
      if (step && n) step(1 - left.length / n);
      if (left.length && Date.now() - t0 < 30000) { setTimeout(wait, 40); return; }
      L.warmN = n; L.warmMs = Date.now() - t0; end(); ps.forEach(function (p) { gl.deleteProgram(p); });
    })();
  };
  // 움직이는 그림자는 보는 자리 둘레만: 그림자 눈금에 맞춰 옮겨 가장자리가 떨리지 않게
  var V = new T3.Vector3();
  L.focus = function (x, z) { L.focusAt = { x: x, z: z }; var s = L.sun, D = L.sunDir, st = L.shadowHalf * 2 / s.shadow.mapSize.x * 8; x = Math.round(x / st) * st; z = Math.round(z / st) * st; s.target.position.set(x, 0, z); s.position.set(x + D.x * 110, D.y * 110, z + D.z * 110); };
  L.render = function (dt) { U.rTime.value += dt || 0; L.dome.position.copy(L.camera.getWorldPosition(V)); if (L.flare) L.flare(); L.renderer.info.reset(); L.renderer.render(L.scene, L.camera); };
  return L;
})();
