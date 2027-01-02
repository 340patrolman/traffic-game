/* 🚶 실제처럼 근무(v0.10.196) — 사람과 라바콘. 몸 모양은 게임이 쓰던 js/people-data.js 그대로이고, 만화 외곽선을 빼고 실제 옷감·살결 재질로 바꾼다.
   걸음은 발부터 정한다(js/gait.js). */
TG.RealPeople = function (L) {
  var T3 = THREE, S = L.scene, self = this, HP = Math.PI / 2, list = this.list = [];
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sm(t) { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }
  var NF = 'float nl0 = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)); totalEmissiveRadiance += diffuseColor.rgb * rNight * (0.10 + 0.34 * smoothstep(0.22, 0.55, nl0));';   // 밤: 조끼·모자·라바콘 흰 띠가 불빛을 되비춘다(v0.10.200)
  var skinM = L.mat({ vertexColors: true, skinning: true, side: T3.DoubleSide, roughness: 0.74, envMapIntensity: 0.85 }, { key: 'skin', fe: NF }), faceM = L.mat({ vertexColors: true, roughness: 0.42 }, { key: 'faceN', fe: NF }), propM = L.mat({ vertexColors: true, roughness: 0.5 }, { key: 'std' }), labs = {};
  function labM(src) { var k = src.uuid; return labs[k] || (labs[k] = L.mat({ map: src.map, roughness: 0.6 }, { key: 'lab', fe: NF })); }
  // 바닥에 닿는 자리 그늘
  var bc = document.createElement('canvas'); bc.width = bc.height = 64; var bx = bc.getContext('2d'), gd = bx.createRadialGradient(32, 32, 2, 32, 32, 32); gd.addColorStop(0, '#fff'); gd.addColorStop(0.45, '#777'); gd.addColorStop(1, '#000'); bx.fillStyle = gd; bx.fillRect(0, 0, 64, 64);
  var bg = new T3.PlaneGeometry(1, 1); bg.rotateX(-HP); var blob = new T3.InstancedMesh(bg, new T3.MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, opacity: 0.55, alphaMap: new T3.CanvasTexture(bc), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false }), 96); blob.frustumCulled = false; blob.renderOrder = 3; blob.count = 0; S.add(blob); var M = new T3.Matrix4();

  function Man(kind, o) {
    o = o || {}; this.o = o; this.kind = kind; var R = this.R = TG.Character.build(kind, Object.assign({}, o, { krFace: false })), G = R.glb, me = this; this.g = R.group; this.x = 0; this.y = 0.0; this.z = 0; this.h = 0; this.v = 0; this.ph = o.ph || 0; this.act = 'idle'; this.at = 0; this.look = 0; this.pose = {}; this.w = 0; this.face = [];
    if (!G) throw new Error('사람 자료 없음');
    G.root.traverse(function (q) { if (!q.isMesh) return; if (q.isSkinnedMesh) { if (q === G.mesh) { q.material = skinM; q.castShadow = q.receiveShadow = true; } else q.visible = false; } else { if (q === R.parts.baton) { q.material = propM; return; } q.material = q.material.map ? labM(q.material) : faceM; me.face.push(q); } });
    var B = this.B = G.bones, r = G.M.rest, K = G.K * (R.group.scale.y || 1); this.K = K;   /* 아이는 묶음이 0.62배라 다리 길이도 그만큼(전에는 빠뜨려 아이 발이 크게 미끄러졌다) */  this.a = r.LeftUpLeg.distanceTo(r.LeftLeg) * K; this.b = r.LeftLeg.distanceTo(r.LeftFoot) * K; this.hip = r.LeftUpLeg.y * K; this.ank = r.LeftFoot.y * K; this.gait = new TG.Gait(this.a, this.b, this.hip, this.ank, Math.abs(r.LeftUpLeg.x) * K); this.gait.ph = this.ph; if (B.Head) B.Head.scale.set(0.86, 0.90, 0.92);
    if (R.parts.eyes) R.parts.eyes.forEach(function (e) { if (e.scale && e.scale.setScalar) e.scale.setScalar(0.78); });
    if (R.parts.baton) R.parts.baton.visible = false; S.add(this.g); list.push(this);
    if (TG.FaceKR && TG.FaceKR.auto && o.krFace !== false && !o.helmet && TG.FaceKR.kinds[(TG.Humans.kinds[G.kind] || {}).data]) TG.FaceKR.dress(this, { seed: list.length - 1, preset: o.face });   // 어른 얼굴(2027-01-01)
  }
  // 걸음(발 자리·엉덩이 높이·두 마디 역운동학)은 js/gait.js — 게임·교실 사람과 같은 것(2026-12-26)
  var HOLD = { up: 1, sit: 1, phone: 1, talk: 1, photo: 1, push: 1, worry: 1, look: 1, salute: 1 };
  var ARM = {   // 팔·몸통 자세: [어깨x, 어깨y, 어깨z, 팔꿈치x] 왼쪽 · 오른쪽, 허리x
    idle: { L: [0.02, 0, 0.07, -0.16], R: [0.02, 0, -0.07, -0.16], t: 0 },
    carry: { L: [-0.62, 0.32, 0.06, -1.02], R: [-0.62, -0.32, -0.06, -1.02], t: -0.05 },
    hold1: { L: [-0.30, 0, 0.10, -0.55], R: [0.02, 0, -0.07, -0.16], t: 0 },
    stop: { L: [0.04, 0, 0.09, -0.18], R: [-1.62, 0, -0.10, -0.04], t: 0 },
    radio: { L: [0.02, 0, 0.07, -0.16], R: [-0.55, -0.30, -0.12, -2.15], t: 0.02 },
    slow: { L: [-0.34, 0, 1.18, -0.08], R: [0.02, 0, -0.07, -0.16], t: 0 }, rest: { L: [-0.12, 0, 0.10, -0.10], R: [0.02, 0, -0.07, -0.16], t: 0 },
    photo: { L: [-1.18, 0.34, 0.05, -0.95], R: [-1.18, -0.34, -0.05, -0.95], t: 0 }, look: { L: [-0.75, 0.1, 0.06, -0.9], R: [-1.05, -0.1, -0.06, -0.55], t: 0.34 },
    push: { L: [-1.20, 0.12, 0.05, -0.18], R: [-1.20, -0.12, -0.05, -0.18], t: 0.42 }, point: { L: [0.02, 0, 0.07, -0.16], R: [-1.35, 0.35, -0.10, -0.08], t: 0 }, worry: { L: [-0.62, 0.55, 0.05, -1.75], R: [-0.62, -0.55, -0.05, -1.75], t: 0.03 },
    up: { L: [-2.55, 0, 0.42, -0.28], R: [-2.55, 0, -0.42, -0.28], t: -0.04 }, sit: { L: [-0.62, 0.05, 0.10, -0.75], R: [-0.62, -0.05, -0.10, -0.75], t: 0.16 }, phone: { L: [0.02, 0, 0.07, -0.16], R: [-0.95, 0.10, -0.42, -2.25], t: 0.02 }, talk: { L: [-0.30, 0.10, 0.10, -1.05], R: [-0.55, -0.15, -0.12, -1.15], t: 0.03 },
    salute: { L: [0.02, 0, 0.07, -0.10], R: [-1.52, 0, -0.86, -2.18], t: 0 },   // 거수경례(js/character.js 와 같은 값)
    drive: { L: [-0.9, 0, 0.05, -0.7], R: [-0.9, 0, -0.05, -0.7], t: 0 }
  };
  Man.prototype.set = function (a) { if (this.act !== a) { this.act = a; this.at = 0; } };
  Man.prototype.update = function (dt, t, far) {
    var J = this.R.joints, me = this, v = this.v, sp = Math.abs(v); this.at += dt; var GT = this.gait, cr = this.crouch || 0, X = this.x, Z = this.z;
    GT.step(dt, X, Z, this.h, v); var by = this.y;
    // 턱 오르내리기(2027-01-02): 발마다 제 땅을 딛는다. floor(x,z) 를 준 화면(교통안전 이야기)에서만 켜지고, 나머지 화면은 전과 같다
    if (this.floor && !this.sit) {
      var fo = this.fo || (this.fo = { g: [this.y, this.y], b: this.y, x: X, z: Z, o: [0, 0] }), sn = Math.sin(this.h) * (v < 0 ? -1 : 1), cn = Math.cos(this.h) * (v < 0 ? -1 : 1), cut = Math.abs(X - fo.x) + Math.abs(Z - fo.z) > 0.5, fi, fq, fg;
      for (fi = 0; fi < 2; fi++) { fq = GT.f[fi]; fg = fq.s ? (fq.g < 0.5 ? Math.max(this.floor(fq.wx, fq.wz), this.floor(fq.wx + sn * 0.34, fq.wz + cn * 0.34)) : this.floor(fq.wx + sn * 0.06, fq.wz + cn * 0.06)) : this.floor(fq.x + sn * 0.05, fq.z + cn * 0.05); fo.g[fi] += (fg - fo.g[fi]) * (cut ? 1 : 1 - Math.exp(-dt * (fq.s ? (fq.g < 0.5 ? 20 : 30) : 45))); }
      var lo = Math.min(fo.g[0], fo.g[1]), hi = Math.max(fo.g[0], fo.g[1]); fo.b += (lo + (hi - lo) * 0.12 - fo.b) * (cut ? 1 : 1 - Math.exp(-dt * 13)); by = fo.b; fo.x = X; fo.z = Z; fo.o[0] = fo.g[0] - by; fo.o[1] = fo.g[1] - by; GT.off = fo.o;
    } else GT.off = null;
    var w = this.w = GT.w, run = GT.run; this.ph = GT.ph; var H = GT.H - cr * 0.44;
    if (this.sit) { H = (this.a + this.b) * 0.56; GT.pose(J, H, this.a * 0.96, this.a * 0.96); GT.f[0].ft = GT.f[0].hp - GT.f[0].kn; GT.f[1].ft = GT.f[1].hp - GT.f[1].kn; }   // 걸터앉기(v0.10.200)
    else if (cr > 0) { GT.pose(J, H, GT.f[0].oz + cr * 0.20, GT.f[1].oz - cr * 0.24, 1); GT.f[1].ft += cr * 0.75; } else GT.pose(J, H);
    this.ftL = GT.f[0].ft; this.ftR = GT.f[1].ft;
    var P = ARM[this.act] || ARM.idle, k = 1 - Math.exp(-dt * 10), q = this.pose, sw = (this.act === 'carry' ? 0.05 : 0.34 + sp * 0.10) * w * Math.cos(this.ph * 6.2832), i, tr = [P.L[0] + (HOLD[this.act] ? 0 : sw), P.L[1], P.L[2], P.L[3] - (0.12 + 0.98 * run) * w - Math.max(0, -sw) * 0.35, P.R[0] - (this.act === 'stop' || this.act === 'radio' || this.act === 'salute' ? 0 : sw), P.R[1], P.R[2], P.R[3] - (this.act === 'stop' || this.act === 'radio' || this.act === 'salute' ? 0 : (0.12 + 0.98 * run) * w + Math.max(0, sw) * 0.35), P.t + (0.03 + 0.09 * run) * w + cr * 0.72];
    if (this.act === 'go') { var g = t * 1.5 % 1, s = g < 0.5 ? sm(g * 2) : 1 - sm(g * 2 - 1); tr[4] = -1.30 + s * 0.25; tr[5] = -0.75 + s * 0.35; tr[6] = -0.35; tr[7] = -0.25 - s * 1.55; tr[0] = 0.02; }
    if (this.act === 'slow') { tr[0] = -0.34; tr[2] = 1.18 + 0.42 * Math.sin(t * 4.4); tr[3] = -0.08; }   // 경광봉을 위아래로 크게 저어 천천히 오라고 한다
    if (cr > 0) { tr[4] = -0.95 * cr + tr[4] * (1 - cr); tr[5] = 0; tr[7] = -0.18 * cr + tr[7] * (1 - cr); if (this.act !== 'carry') { tr[0] = -0.35 * cr; tr[3] = -0.8 * cr; } }
    if (!q.v) q.v = tr.slice(); for (i = 0; i < 9; i++) q.v[i] += (tr[i] - q.v[i]) * k; var V = q.v; if (sp > 0.05 && this.act !== 'carry') { V[0] += (tr[0] - V[0]) * (1 - Math.exp(-dt * 16)); }
    J.shL.rotation.set(V[0], V[1], V[2]); J.elL.rotation.set(V[3], 0, 0); J.shR.rotation.set(V[4], V[5], V[6]); J.elR.rotation.set(V[7], 0, 0);
    var br = Math.sin(t * 1.7 + this.x) * 0.006; var ty = Math.cos(this.ph * 6.2832) * (-0.06 - 0.055 * Math.min(1, sp)) * w, iw = (1 - w) * (this.act === 'idle' && !this.sit ? 1 : 0), is = this.ank * 40, tz = -GT.sway * 0.9 + iw * 0.016 * Math.sin(t * 0.83 + is); this.R.parts.torso.rotation.set(V[8] + br, ty, tz);   /* 어깨는 발과 반대로 돌고, 서 있을 때는 몸무게를 천천히 옮긴다 */ this.lk = (this.lk || 0) + (cl(this.look, -1.1, 1.1) - (this.lk || 0)) * Math.min(1, dt * 6); J.neck.rotation.set(V[8] * -0.4, this.lk - ty * 0.85 + iw * 0.05 * Math.sin(t * 0.47 + is * 1.7), -tz * 0.8);   /* 눈길은 흔들리지 않게 목이 어깨를 되돌린다 */
    TG.Humans.sync(this.R); if (this.act === 'stop') this.B.RightHand.quaternion.multiply(WR); this.B.LeftFoot.quaternion.setFromAxisAngle(XA, this.ftL); this.B.RightFoot.quaternion.setFromAxisAngle(XA, this.ftR);
    this.hipY = H + this.ank; this.g.position.set(X + Math.cos(this.h) * GT.sway, by + (this.hipY - this.hip) - (this.hid ? 60 : 0), Z - Math.sin(this.h) * GT.sway); this.g.rotation.y = this.h; var fv = !far; if (this.fv !== fv) { this.fv = fv; this.face.forEach(function (m) { if (!m.material.map) m.visible = fv; }); }
  };
  var XA = new T3.Vector3(1, 0, 0), WR = new T3.Quaternion().setFromAxisAngle(XA, -1.35);
  Man.prototype.show = function (b) { this.g.visible = b; };
  this.make = function (kind, o) { return new Man(kind, o); };
  this.update = function (dt, t, cam) { var n = 0; list.forEach(function (m) { if (!m.g.visible) return; m.update(dt, t, cam && Math.hypot(m.x - cam.position.x, m.z - cam.position.z) > 16); M.makeScale(0.78, 1, 0.78); M.setPosition(m.x, m.y + 0.02, m.z); blob.setMatrixAt(n++, M); }); self.cones.forEach(function (c) { if (n < 96) { M.makeScale(0.78, 1, 0.78); M.setPosition(c.x, c.y + 0.02, c.z); blob.setMatrixAt(n++, M); } }); blob.count = n; blob.instanceMatrix.needsUpdate = true; };

  // ───── 라바콘(높이 70cm) ─────
  function coneGeo() {
    var g = new TG.GeoBuilder(), OR = 0xf4511e, WH = 0xf1f3f2, BK = 0x1d1f21; g.rbox ? g.rbox(0, 0, 0.045, 0, 0.38, 0.38, 0.05, BK) : g.box(0, 0.022, 0, 0.38, 0.045, 0.38, BK, {});
    [[0.045, 0.145, 0.24, 0.108, OR], [0.24, 0.108, 0.37, 0.083, WH], [0.37, 0.083, 0.43, 0.072, OR], [0.43, 0.072, 0.53, 0.053, WH], [0.53, 0.053, 0.70, 0.022, OR]].forEach(function (s) { ring(g, s[0], s[1], s[2], s[3], s[4]); }); ring(g, 0.70, 0.022, 0.701, 0.001, 0xc93f14); ring(g, 0.046, 0.158, 0.047, 0.10, BK);
    var q = g.build(), C = q.attributes.color, c = new T3.Color(), i; for (i = 0; i < C.count; i++) { c.setRGB(C.getX(i), C.getY(i), C.getZ(i)).convertSRGBToLinear(); C.setXYZ(i, c.r, c.g, c.b); } return q;
  }
  function ring(g, y0, r0, y1, r1, col) { var n = 20, i, C = [((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255], b = g.n, sl = (r0 - r1) / ((y1 - y0) || 1), l = Math.hypot(1, sl); for (i = 0; i <= n; i++) { var a = i / n * 6.2832, ca = Math.cos(a), sa = Math.sin(a); [[y0, r0], [y1, r1]].forEach(function (e) { g.pos.push(ca * e[1], e[0], sa * e[1]); g.nor.push(ca / l, sl / l, sa / l); g.uv.push(0, 0); g.col.push(C[0], C[1], C[2]); }); } for (i = 0; i < n; i++) { var k = b + i * 2; g.idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } g.n += (n + 1) * 2; }
  var CG = coneGeo(), cm = new T3.InstancedMesh(CG, L.mat({ vertexColors: true, roughness: 0.46, envMapIntensity: 1 }, { key: 'coneN', fe: NF }), 64); cm.castShadow = cm.receiveShadow = true; cm.frustumCulled = false; cm.count = 0; S.add(cm); this.cones = []; this.coneGeo = CG;
  var gh = new T3.InstancedMesh(CG, new T3.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }), 24); gh.frustumCulled = false; gh.count = 0; S.add(gh);
  var E = new T3.Euler(), Q = new T3.Quaternion(), P1 = new T3.Vector3(), O1 = new T3.Vector3(1, 1, 1);
  this.drawCones = function (stacks, ghosts, t) {   // cones [{x,y,z,h,tilt}] · stacks [{m: 사람 행렬, n: 개수}] · ghosts [{x,z,hot}]
    var n = 0, ck = self.coneK || 1; O1.set(ck, ck, ck); self.cones.forEach(function (c) { E.set(c.tx || 0, c.h || 0, c.tz || 0); Q.setFromEuler(E); M.compose(P1.set(c.x, c.y || 0, c.z), Q, O1); cm.setMatrixAt(n++, M); });
    (stacks || []).forEach(function (s) { for (var i = 0; i < s.n && n < 64; i++) { E.set(s.tx || 0, s.h, 0, 'YXZ'); Q.setFromEuler(E); P1.set(0, i * 0.062, 0).applyQuaternion(Q); P1.x += s.x; P1.y += s.y; P1.z += s.z; M.compose(P1, Q, O1); cm.setMatrixAt(n++, M); } }); E.order = 'XYZ';
    cm.count = n; cm.instanceMatrix.needsUpdate = true; var g = 0; (ghosts || []).forEach(function (c) { var k = c.hot ? 1.0 + Math.sin(t * 6) * 0.05 : 0.94; k *= self.coneK || 1; M.makeScale(k, k, k); M.setPosition(c.x, 0.01, c.z); gh.setMatrixAt(g++, M); }); gh.count = g; gh.instanceMatrix.needsUpdate = true;
  };
};
