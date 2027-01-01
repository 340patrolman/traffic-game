// 어른 얼굴(js/face-kr.js)을 블렌더로 내보낸다: node tools/face-export.js <나갈 폴더> [M1,F1:cap,…]
//  얼굴마다 GLB 한 개(머리 · 머리카락 · 속눈썹 · 눈알 둘 · 눈물언덕 · 입 안, 표정 4개는 셰이프 키)와 그림 PNG(살색 · 높낮이 · 거칠기)를 만든다. 외부 파일·네트워크 0.
//  그림을 그리려면 캔버스가 있어야 한다: @napi-rs/canvas 가 든 node_modules 자리를 FACE_MODULES 로 준다(기본 /home/claude/rig/node_modules).
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..'), MOD = process.env.FACE_MODULES || '/home/claude/rig/node_modules';
const { createCanvas } = require(require.resolve('@napi-rs/canvas', { paths: [MOD] }));
const out = process.argv[2] || path.join(ROOT, '_face-export'); fs.mkdirSync(out, { recursive: true });
global.window = global; global.self = global; global.document = { createElement: () => createCanvas(1, 1), createElementNS: () => createCanvas(1, 1) }; global.TG = {}; global.location = { search: '' };
for (const f of ['lib/three.min.js', 'js/rng.js', 'js/real-look.js', 'js/face-kr.js']) vm.runInThisContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), { filename: f });
const T3 = global.THREE, K = TG.FaceKR, PRE = K.PRESETS;
const png = c => c.toBuffer('image/png'), cl = (v, a, b) => v < a ? a : v > b ? b : v;

// 높낮이: 잔주름 그림 위에 땀구멍을 얹어 한 장으로(1024 · OpenGL 방식, +Y 위)
function normalPNG(P, F) {
  const N = 1024, w = K.wrinkles(P, F).image, p = K.pores().image, c = createCanvas(N, N), g = c.getContext('2d'); g.drawImage(w, 0, 0, N, N); const A = g.getImageData(0, 0, N, N), D = A.data, pd = p.getContext('2d').getImageData(0, 0, 256, 256).data;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, px = (x / N * 9 * 256 | 0) % 256, py = (y / N * 13 * 256 | 0) % 256, j = (py * 256 + px) * 4, k = 0.2 * (1 - cl((Math.abs(x / N - 0.5) - 0.30) / 0.07, 0, 1)); let nx = D[i] / 127.5 - 1 + (pd[j] / 127.5 - 1) * k, ny = D[i + 1] / 127.5 - 1 + (pd[j + 1] / 127.5 - 1) * k, nz = 1, l = Math.hypot(nx, ny, nz); D[i] = (nx / l * .5 + .5) * 255; D[i + 1] = (ny / l * .5 + .5) * 255; D[i + 2] = (nz / l * .5 + .5) * 255; D[i + 3] = 255; }
  g.putImageData(A, 0, 0); return png(c);
}
// 거칠기: 게임 셰이더와 같은 식(이마·코는 번들, 입술은 촉촉). G = 거칠기 · B = 금속(0)
function roughPNG(alb) {
  const N = 1024, c = createCanvas(N, N), g = c.getContext('2d'), A = g.createImageData(N, N), D = A.data, S = alb.getContext('2d').getImageData(0, 0, N, N).data, ss = (a, b, x) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, li = v => Math.pow(v / 255, 2.2);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, u = x / N, v = 1 - y / N, r = li(S[i]), gr = li(S[i + 1]), lip = Math.abs(u - .5) < .17 && Math.abs(v - .398) < .032 ? ss(.10, .22, (r - gr) / Math.max(r, .02) - .28) : 0; let a = (u - .5) / .19, b = (v - .9) / .085, oil = Math.exp(-a * a - b * b); a = (u - .5) / .055; b = (v - .6) / .11; oil = Math.max(oil, Math.exp(-a * a - b * b)); let q = .58 - .16 * oil; q += (.44 - q) * lip; D[i] = 255; D[i + 1] = q * 255; D[i + 2] = 0; D[i + 3] = 255; }
  g.putImageData(A, 0, 0); return png(c);
}

function glb(file, parts, mats, imgs) {
  const bufs = [], views = [], acc = []; let off = 0;
  const view = (b, target) => { b = Buffer.from(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b); const pad = (4 - b.length % 4) % 4; views.push(Object.assign({ buffer: 0, byteOffset: off, byteLength: b.length }, target ? { target } : {})); bufs.push(b, Buffer.alloc(pad)); off += b.length + pad; return views.length - 1; };
  const ac = (arr, type, ct, target, mm) => { const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type], a = { bufferView: view(arr, target), componentType: ct, count: arr.length / n, type }; if (mm) { const lo = Array(n).fill(1e9), hi = Array(n).fill(-1e9); for (let i = 0; i < arr.length; i++) { lo[i % n] = Math.min(lo[i % n], arr[i]); hi[i % n] = Math.max(hi[i % n], arr[i]); } a.min = lo; a.max = hi; } acc.push(a); return acc.length - 1; };
  const J = { asset: { version: '2.0', generator: 'SEOUL PATROL tools/face-export.js' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: path.basename(file, '.glb'), children: [] }], meshes: [], materials: mats, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], images: [], textures: [] };
  imgs.forEach((b, i) => { J.images.push({ bufferView: view(b), mimeType: 'image/png', name: 'img' + i }); J.textures.push({ sampler: 0, source: i }); });
  parts.forEach(p => { const g = p.geo, A = g.attributes, f = p.flip ? -1 : 1, mm = (a, k) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] * k * (i % 3 === 0 ? f : 1); return o; }, at = { POSITION: ac(mm(A.position.array, .001), 'VEC3', 5126, 34962, true), NORMAL: ac(mm(A.normal.array, 1), 'VEC3', 5126, 34962) };
    if (A.uv) { const u = new Float32Array(A.uv.array); if (!p.rawV) for (let i = 1; i < u.length; i += 2) u[i] = 1 - u[i]; at.TEXCOORD_0 = ac(u, 'VEC2', 5126, 34962); } if (A.color) at.COLOR_0 = ac(new Float32Array(A.color.array), 'VEC3', 5126, 34962);
    const ix = new Uint32Array(g.index.array); if (p.flip) for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } const pr = { attributes: at, indices: ac(ix, 'SCALAR', 5125, 34963), material: p.mat }, mesh = { name: p.name, primitives: [pr] };
    if (g.morphAttributes.position) { pr.targets = g.morphAttributes.position.map((m, i) => ({ POSITION: ac(mm(m.array, .001), 'VEC3', 5126, 34962, true), NORMAL: ac(mm(g.morphAttributes.normal[i].array, 1), 'VEC3', 5126, 34962) })); mesh.weights = [0, 0, 0, 0]; mesh.extras = { targetNames: ['blink', 'smile', 'talk', 'serious'] }; }
    J.meshes.push(mesh); J.nodes.push(Object.assign({ name: p.name, mesh: J.meshes.length - 1 }, p.at ? { translation: p.at.map(v => v * .001) } : {})); J.nodes[0].children.push(J.nodes.length - 1); });
  J.bufferViews = views; J.accessors = acc; J.buffers = [{ byteLength: off }]; let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const bin = Buffer.concat(bufs), h = Buffer.alloc(12), c1 = Buffer.alloc(8), c2 = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); c1.writeUInt32LE(js.length, 0); c1.writeUInt32LE(0x4e4f534a, 4); c2.writeUInt32LE(bin.length, 0); c2.writeUInt32LE(0x004e4942, 4); fs.writeFileSync(file, Buffer.concat([h, c1, js, c2, bin]));
}
const list = (process.argv[3] || Object.keys(PRE).filter(k => !PRE[k].alias).map(k => /^[MF]\d/.test(k) ? k + ',' + k + ':cap' : k).join()).split(','), rows = [];
list.forEach(id => {
  const [p, cap] = id.split(':'), P = K.params(p, cap ? { cap: 1 } : {}), B = K.build(P, true), F = B.F, nm = p + (cap ? '-모자용' : ''), alb = K.skinTex(P, F, 1024), a = png(alb), n = normalPNG(P, F), r = roughPNG(alb), lin = c => Math.pow(c / 255, 2.2), hc = P.hairC.map(c => Math.min(1, lin(c) * 2.6));
  fs.writeFileSync(path.join(out, nm + '_살색.png'), a); fs.writeFileSync(path.join(out, nm + '_높낮이.png'), n); fs.writeFileSync(path.join(out, nm + '_거칠기.png'), r);
  const T = (i, x) => Object.assign({ index: i }, x), mats = [{ name: '살결', normalTexture: T(1), pbrMetallicRoughness: { baseColorTexture: T(0), baseColorFactor: [.8, .78, .78, 1], metallicRoughnessTexture: T(2), metallicFactor: 0, roughnessFactor: 1 } }, { name: '머리카락', doubleSided: true, alphaMode: 'MASK', alphaCutoff: .42, pbrMetallicRoughness: { baseColorTexture: T(3), baseColorFactor: [...hc, 1], metallicFactor: 0, roughnessFactor: .5 } }, { name: '속눈썹', doubleSided: true, alphaMode: 'BLEND', pbrMetallicRoughness: { baseColorTexture: T(4), metallicFactor: 0, roughnessFactor: .9 } }, { name: '눈알', pbrMetallicRoughness: { baseColorTexture: T(5), metallicFactor: 0, roughnessFactor: .08 } }, { name: '입안', doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: .35 } }];
  glb(path.join(out, nm + '.glb'), [{ name: '머리', geo: B.head, mat: 0 }, { name: '머리카락', geo: B.hair, mat: 1, rawV: true }, { name: '속눈썹', geo: B.lash, mat: 2 }, { name: '눈알_왼쪽', geo: K.eyeGeo(true), mat: 3, at: [F.ex, 0, F.ez] }, { name: '눈알_오른쪽', geo: K.eyeGeo(true), mat: 3, flip: true, at: [-F.ex, 0, F.ez] }, { name: '눈물언덕', geo: B.car, mat: 4 }, { name: '입안', geo: B.inn, mat: 4 }], mats, [a, n, r, png(K.hairTex().image), png(K.lashTex().image), png(K.eyeTex(P).image)]);
  rows.push([nm, P.name, F.ex.toFixed(1), F.ez.toFixed(1), Math.round(B.tris.all), (166 + 70 * P.low).toFixed(0)]); console.log(nm, JSON.stringify(B.tris), B.ms + 'ms');
});
fs.writeFileSync(path.join(out, '_목록.json'), JSON.stringify(rows));
