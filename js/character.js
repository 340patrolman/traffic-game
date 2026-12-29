// 사람 캐릭터(교통경찰관 · 어린이 · 행인): 관절 리그 + 걷기/달리기/서기/손 들기/수신호 애니메이션. 파일 0개 — 전부 코드 지오메트리.
// 리그: 골반 → 몸통 → 목 → 머리(정모/모자), 어깨 → 위팔 → 팔꿈치 → 아래팔 → 손, 엉덩이 → 허벅지 → 무릎 → 정강이 → 신발.
// animate(state, dt): state = { speed, moving, hand(손 들기 남은 초), gesture('stop'|'go'|'wave'|null), look(머리 좌우 rad), run }
TG.GeoBuilder.prototype.sphere = function (cx, cy, cz, r, seg, rings, color, sy) {
  var col = [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255], base = this.n; sy = sy || 1;
  for (var j = 0; j <= rings; j++) {
    var v = j / rings, th = v * Math.PI, st = Math.sin(th), ct = Math.cos(th);
    for (var i = 0; i <= seg; i++) {
      var u = i / seg, ph = u * Math.PI * 2, nx = Math.cos(ph) * st, ny = ct, nz = Math.sin(ph) * st;
      this.pos.push(cx + nx * r, cy + ny * r * sy, cz + nz * r); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.col.push(col[0], col[1], col[2]);
    }
  }
  for (var j2 = 0; j2 < rings; j2++) for (var i2 = 0; i2 < seg; i2++) {
    var a = base + j2 * (seg + 1) + i2, b = a + seg + 1;
    this.idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  this.n += (rings + 1) * (seg + 1);
};

TG.Character = (function () {
  var mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  var C = { NAVY: 0x1e3763, NAVY2: 0x25417a, VEST: 0xe6ff4d, SILVER: 0xdfe6ea, SKIN: 0xf1c9a5, BLACK: 0x15171c, WHITE: 0xf7f7f7, GOLD: 0xd7ab2a, HAIR: 0x2a1c14, LIP: 0xc9776b, EYE: 0x1b1d22,
            CHEEK: 0xf49a9a, BATON: 0xe2342c, BATON2: 0x2a2e33, SHIRT_W: 0xf2f4f7, EPAU: 0x1b2c52,
            KID_SHIRT: 0xff6b6b, KID_PANTS: 0x2f5fd1, KID_CAP: 0xffd23f, KID_BAG: 0xe53935, KID_SHOE: 0xf4f4f4 };
  function mesh(gb, cast) { var m = new THREE.Mesh(gb.build(), mat); m.castShadow = cast !== false; return m; }
  // seg: 관절 위(0)에서 아래(-len)로. hi = 해상도 높임(어린이는 화면에 크게 나온다)
  function seg(r0, r1, len, color, hi) { var gb = new TG.GeoBuilder(); gb.cylinder(0, -len, 0, r1, r0, len, hi ? 16 : 12, color, false); gb.sphere(0, 0, 0, r0 * 1.02, hi ? 12 : 10, hi ? 9 : 7, color); return gb; }
  // 얼굴: 눈·눈썹·입·귀. 앞 = +z
  // 얼굴은 **더하지 않고 줄여서** 세련되게 만든다(소유자: 「얼굴을 좀더 세련되게 표현해줘 봐서 이상하지 않게」).
  // 사실적으로 가면 불쾌한 골짜기에 빠져 어린이 홍보물로 쓰기 더 어려워진다. 그래서:
  //   코를 그리지 않는다 · 눈은 흰자 없이 짙은 타원 하나 · 입은 선 하나 · 볼 홍조는 어린이만 ·
  //   대신 **머리 실루엣**을 사람마다 다르게 한다 — 사람은 얼굴보다 실루엣으로 구별된다.
  // ⚠ `staticFace` 는 **행인(lite)** 전용이다. 전체 리그(build)는 눈·입을 **따로 움직이는 메시**로 붙이므로
  //  여기서 또 그리면 **두 겹**이 된다. 행인은 lite() 만 쓰는데 face() 에 눈·입이 없어
  //  **머리가 민민한 상자**로 보였다(2026-09-27 소유자 지적 · 코드로 확인).
  // 🧍 몸통 곡면(v0.10.185 · 소유자 「사람 몸통이나 너무 직선인 부분들이 많아 자연스럽게」) — 상자 4~5개를 쌓던 몸통을 허리·가슴·어깨가 있는 타원 단면 이어붙이기로.
  //  [골반 위 높이, 좌우 반폭, 앞뒤 반두께, 앞뒤 중심]. 어깨 관절(±0.235, +0.58)과 목(+0.63)에 맞물린다.
  var TP = [[-0.03, 0.150, 0.100, 0], [0.05, 0.172, 0.112, 0], [0.14, 0.160, 0.105, 0], [0.24, 0.146, 0.098, 0], [0.36, 0.166, 0.106, 0.004], [0.47, 0.190, 0.118, 0.010], [0.55, 0.208, 0.112, 0.004], [0.60, 0.180, 0.098, 0], [0.635, 0.098, 0.076, 0], [0.655, 0.058, 0.058, 0]];
  function profAt(y, k) { var i = 0; while (i < TP.length - 2 && y > TP[i + 1][0]) i++; var a = TP[i], b = TP[i + 1], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]; }
  // 몸통 한 덩어리: 바지(허리 위 0.12 아래) + 셔츠. female = 엉덩이를 조금 넓게 · 치마
  function torsoLoft(tb, HIP, shirt, pants, female) {
    var rings = [], k, y, p;
    for (k = 0; k < TP.length; k++) {
      y = TP[k][0]; p = TP[k]; var hipK = female && y < 0.22 ? 1.07 : 1;
      if (y > 0.12 && !rings.some(function (r) { return r.y === HIP + 0.12; })) { var q = profAt(0.12); rings.push({ y: HIP + 0.12, rx: q[0] * (female ? 1.07 : 1), rz: q[1] * (female ? 1.07 : 1), cz: q[2], col: pants }); rings.push({ y: HIP + 0.12, rx: q[0] * (female ? 1.07 : 1), rz: q[1] * (female ? 1.07 : 1), cz: q[2], col: shirt }); }
      rings.push({ y: HIP + y, rx: p[1] * hipK, rz: p[2] * hipK, cz: p[3], col: y < 0.12 ? pants : shirt });
    }
    tb.loft(rings, 16, true, true);
    if (female) tb.loft([{ y: HIP - 0.20, rx: 0.205, rz: 0.150, cz: 0, col: pants }, { y: HIP - 0.07, rx: 0.188, rz: 0.134, cz: 0, col: pants }, { y: HIP + 0.06, rx: 0.172, rz: 0.118, cz: 0, col: pants }, { y: HIP + 0.14, rx: 0.164, rz: 0.108, cz: 0, col: pants }], 16, false, false);   // 치마 — 아래가 퍼진다
  }
  // 몸통 위에 덧대는 띠(조끼·반사띠·벨트·옷깃): 같은 단면을 grow(m) 만큼 부풀려 y0~y1 만 따라간다
  function bandLoft(tb, HIP, y0, y1, grow, color, steps) {
    var rings = [], n = steps || 5;
    for (var i = 0; i <= n; i++) { var y = y0 + (y1 - y0) * i / n, p = profAt(y); rings.push({ y: HIP + y, rx: p[0] + grow, rz: p[1] + grow, cz: p[2], col: color }); }
    tb.loft(rings, 16, false, false);
  }
  function face(gb, y, r, skin, hair, kid, style, staticFace) {
    // (v0.10.185 · 소유자 「사람 얼굴을 어떻게 바꾸는 게 좋을까」→ 「그렇게 진행」) 실사로 가지 않고 **달걀형 머리 + 작은 코 + 입술 두 겹 + 아주 작은 흰자**만 더한다.
    gb.ellip(0, y, 0, r * 0.97, r * 1.08, r * 1.03, kid ? 24 : 16, kid ? 16 : 11, skin, 0);                  // 머리(구가 아니라 위아래로 긴 타원체)
    gb.ellip(0, y - r * 0.44, r * 0.07, r * 0.74, r * 0.62, r * 0.86, kid ? 20 : 14, kid ? 12 : 9, skin, 0);   // 턱 — 아래가 좁아져 달걀형이 된다
    gb.ellip(0, y - r * 0.02, r * 0.97, r * (kid ? 0.11 : 0.15), r * (kid ? 0.17 : 0.26), r * (kid ? 0.15 : 0.21), 10, 8, skin, 0.5);   // 코(작게 — 어린이는 단추코)
    var bw = kid ? 0.040 : 0.05, bh = kid ? 0.006 : 0.009;                                        // 어린이는 눈썹을 얇고 짧게
    gb.ellip(-0.046, y + (kid ? 0.062 : 0.056), r * 0.94, bw * 0.55, Math.max(bh, 0.007) * 0.75, 0.013, 8, 5, hair, 0.22); gb.ellip(0.046, y + (kid ? 0.062 : 0.056), r * 0.94, bw * 0.55, Math.max(bh, 0.007) * 0.75, 0.013, 8, 5, hair, 0.22);   // 눈썹(둥근 호)
    gb.ellip(-r * 0.98, y, 0, 0.014, 0.027, 0.018, 8, 6, skin, 0); gb.ellip(r * 0.98, y, 0, 0.014, 0.027, 0.018, 8, 6, skin, 0);   // 귀(둥글게)
    if (kid) {                                                                                   // 볼 홍조는 어린이만 — 어른에게는 어색하다
      var ch = 0.030;
      gb.box(-r * 0.52, y - 0.030, r * 0.94, ch, ch * 0.72, 0.008, C.CHEEK, {}); gb.box(r * 0.52, y - 0.030, r * 0.94, ch, ch * 0.72, 0.008, C.CHEEK, {});
    }
    gb.sphere(0, y + 0.045, -r * 0.22, r * 0.99, 16, 8, hair, 0.80);            // 뒷머리(얼굴 앞으로 나오지 않게 뒤로 물린다)
    gb.ellip(0, y + 0.06, -r * 0.50, r * 0.97, r * 0.56, r * 0.58, 14, 8, hair, 0);     // 뒤통수(타원체 — 상자였다)
    // 머리 실루엣 네 갈래: 0 짧은머리 · 1 단발 · 2 가르마 · 3 묶은머리
    var st = style === undefined ? 0 : (style | 0) % 4;
    gb.ellip(0, y + r * 0.64, r * 0.24, r * 0.80, r * 0.22, r * 0.50, 14, 8, hair, 0.16);   // 앞머리(이마 위 — 눈보다 위에만)
    if (st === 1) {                                                             // 단발: 귀 옆으로 내려온다
      gb.ellip(-r * 0.90, y - r * 0.22, -r * 0.10, r * 0.19, r * 0.60, r * 0.70, 10, 8, hair, 0);
      gb.ellip(r * 0.90, y - r * 0.22, -r * 0.10, r * 0.19, r * 0.60, r * 0.70, 10, 8, hair, 0);
    } else if (st === 2) {                                                      // 가르마: 한쪽만 이마를 덮는다
      gb.ellip(-r * 0.42, y + r * 0.60, r * 0.40, r * 0.44, r * 0.18, r * 0.32, 10, 6, hair, 0.2);
    } else if (st === 3) {                                                      // 묶은머리: 뒤로 하나
      gb.sphere(0, y + r * 0.10, -r * 1.05, r * 0.46, 12, 8, hair, 1.0);
      gb.ellip(0, y - r * 0.35, -r * 1.05, r * 0.21, r * 0.44, r * 0.21, 10, 7, hair, 0);
    }
    // 👀 눈·입(행인 전용) — 전체 리그와 **같은 자리·같은 모양**이라 같은 사람으로 보인다.
    //  눈은 머리 표면 **밖으로** 내밀어야 보인다(v0.9.35 교훈 — 구 안쪽에 박으면 얼굴이 없어 보인다).
    if (staticFace) {
      var ek = kid ? 1.35 : 1, ez = r * 0.99, ey = y + (kid ? 0.012 : 0.02);
      [-0.042 * (kid ? 1.18 : 1), 0.042 * (kid ? 1.18 : 1)].forEach(function (ex) {
        if (!kid) gb.ellip(ex, ey, ez - 0.002, 0.0165, 0.0108, 0.007, 10, 6, 0xf1efe9, 0);                          // 아주 작은 흰자(어린이는 큰 검은 눈 그대로)
        gb.ellip(ex, ey, ez + 0.002, (kid ? 0.0135 : 0.0092) * ek, (kid ? 0.0105 : 0.0092) * ek, 0.007, 10, 6, C.EYE, 0);   // 눈동자
        gb.ellip(ex + 0.004 * ek, ey + 0.004 * ek, ez + 0.007, 0.0034 * ek, 0.0034 * ek, 0.003, 6, 4, C.WHITE, 0);   // 하이라이트 한 점
      });
      // **입은 선 하나** — 입술·입안을 따로 그리면 얼굴이 복잡해진다(v0.9.35 규격 그대로)
      var lz = r * (kid ? 0.94 : 0.90), lw = kid ? 0.022 : 0.019, ly = y - (kid ? 0.055 : 0.05);
      gb.ellip(0, ly + 0.0035, lz, lw, 0.0045, 0.0075, 10, 5, 0xb5655c, 0.15);    // 윗입술(조금 진하게)
      gb.ellip(0, ly - 0.0030, lz + 0.001, lw * 0.9, 0.0048, 0.0075, 10, 5, C.LIP, -0.1);   // 아랫입술
    }
  }
  function build(kind, opts) {
    opts = opts || {};
    var kid = kind === 'kid', officer = kind === 'officer', civ = kind === 'civilian';
    var skin = opts.skin || C.SKIN, hair = opts.hair || C.HAIR;
    // 교통경찰 근무복: **상의 흰색 · 하의 남색**(지역경찰의 남색 상의와 다르다 — 소유자 정정)
    var shirt = officer ? C.SHIRT_W : kid ? C.KID_SHIRT : (opts.shirt || 0x3b6fd1), pants = officer ? C.NAVY : kid ? C.KID_PANTS : (opts.pants || 0x2b3140);
    var shoe = kid ? C.KID_SHOE : (officer ? C.BLACK : (opts.shoe || 0x2a2a2a)), glove = officer ? C.WHITE : skin;
    var g = new THREE.Group(), R = { group: g, kind: kind, kid: kid, joints: {}, parts: {}, t: 0, ph: 0, lookNow: 0, glance: 0, glanceT: 2 + Math.random() * 3, gestureAmt: 0, handAmt: 0 };
    // ---- 골반·몸통(한 메시) ----
    var HIP = 0.92, tb = new TG.GeoBuilder();
    torsoLoft(tb, HIP, shirt, pants, false);
    if (officer) {
      bandLoft(tb, HIP, 0.16, 0.58, 0.012, C.VEST, 7); bandLoft(tb, HIP, 0.475, 0.525, 0.018, C.SILVER, 2); bandLoft(tb, HIP, 0.28, 0.33, 0.018, C.SILVER, 2);
      bandLoft(tb, HIP, -0.005, 0.06, 0.012, C.BLACK, 2); tb.box(0, HIP + 0.02, 0.125, 0.05, 0.05, 0.015, C.GOLD, {});   // 벨트·버클
      bandLoft(tb, HIP, 0.595, 0.640, 0.006, C.EPAU, 2);                                                                  // 남색 옷깃
      for (var ep = -1; ep <= 1; ep += 2) { tb.ellip(ep * 0.175, HIP + 0.615, 0, 0.060, 0.016, 0.070, 10, 5, C.EPAU, 0); tb.box(ep * 0.175, HIP + 0.633, 0.03, 0.05, 0.010, 0.02, C.GOLD, {}); }   // 견장(계급장)
      tb.ellip(-0.13, HIP + 0.46, 0.145, 0.026, 0.052, 0.020, 8, 6, C.BLACK, 0);   // 무전기(가슴 왼쪽, 착용자 기준 오른쪽)
      tb.box(0.12, HIP + 0.52, 0.152, 0.06, 0.02, 0.005, C.GOLD, {});   // 명찰
    }
    if (kid) { tb.ellip(0, HIP + 0.36, -0.20, 0.155, 0.19, 0.085, 14, 9, C.KID_BAG, 0); tb.ellip(0, HIP + 0.36, -0.275, 0.115, 0.125, 0.014, 12, 7, 0xffd23f, 0); for (var s = -1; s <= 1; s += 2) tb.tube([s * 0.10, HIP + 0.60, 0.0], [s * 0.115, HIP + 0.30, -0.12], 0.024, 0.024, 6, C.KID_BAG); }   // 책가방·멜빵
    if (civ && opts.bag) tb.ellip(0.24, HIP + 0.20, 0, 0.050, 0.155, 0.115, 10, 8, 0x6d4f3a, 0);
    var torso = mesh(tb); g.add(torso); R.parts.torso = torso;
    // 뒷면 「경찰 POLICE」 라벨(조끼)
    if (officer && TG.tex && TG.tex.label) {
      var lbTex = TG.tex.vestLabel ? TG.tex.vestLabel('교통경찰', 'POLICE') : TG.tex.label('POLICE', '#1e3763');
      var lb = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.15), new THREE.MeshBasicMaterial({ map: lbTex, transparent: true }));
      lb.position.set(0, HIP + 0.44, -0.148); lb.rotation.y = Math.PI; g.add(lb);
      var lf = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: TG.tex.label('교통', '#1e3763'), transparent: true }));
      lf.position.set(0.10, HIP + 0.42, 0.148); g.add(lf);
    }
    // ---- 목·머리(목 관절: 좌우 둘러보기) ----
    var neck = new THREE.Object3D(); neck.position.set(0, HIP + 0.63, 0); g.add(neck); R.joints.neck = neck;
    var hb = new TG.GeoBuilder(); hb.cylinder(0, 0, 0, 0.055, 0.06, 0.07, 8, skin, false);
    var HR = kid ? 0.168 : 0.12, HY = 0.07 + HR;   // 어린이는 머리를 크게(치비 비율) — 귀엽게 보인다
    // 머리 실루엣: 경찰관은 정모를 쓰므로 짧은머리 고정, 나머지는 사람마다 다르게(얼굴보다 실루엣으로 구별된다)
    face(hb, HY, HR, skin, hair, kid, officer ? 0 : (opts.hairStyle !== undefined ? opts.hairStyle : Math.floor(Math.random() * 4)));
    if (officer) {   // 정모: 흰 덮개 + 남색 밴드 + 검정 챙 + 금색 표장
      hb.cylinder(0, HY + HR * 0.55, 0, HR * 1.13, HR * 1.06, 0.052, 16, C.GOLD, false);                       // 금색 밴드(실물)
      hb.cylinder(0, HY + HR * 0.55 - 0.004, 0, HR * 1.14, HR * 1.07, 0.012, 16, C.BLACK, false);                // 밴드 아래 검정 선
      hb.cylinder(0, HY + HR * 0.55 + 0.052, 0, HR * 1.06, HR * 1.14, 0.062, 16, C.WHITE, true);                 // 흰 덮개
      hb.ellip(0, HY + HR * 0.55 + 0.004, HR * 1.04, HR * 0.98, 0.011, HR * 0.60, 14, 6, C.BLACK, -0.12);          // 검정 챙(둥글게)
      hb.box(0, HY + HR * 0.55 + 0.026, HR * 1.10, 0.062, 0.042, 0.012, C.GOLD, {});                             // 참수리 표장(금색)
      hb.box(0, HY + HR * 0.55 + 0.048, HR * 1.10, 0.030, 0.020, 0.012, C.GOLD, {});
    } else if (kid) {   // 노란 안전 모자 + 모자 아래로 보이는 머리카락
      hb.sphere(0, HY + HR * 0.30, -HR * 0.06, HR * 1.02, 14, 8, hair, 0.62);
      hb.cylinder(0, HY + HR * 0.45, 0, HR * 1.12, HR * 1.03, 0.09, 16, C.KID_CAP, true);
      hb.ellip(0, HY + HR * 0.45 + 0.005, HR * 1.0, HR * 0.82, 0.011, HR * 0.52, 14, 6, C.KID_CAP, -0.1);
    } else if (opts.helmet) {   // 이륜차·자전거·킥보드 탑승자 헬멧: 둥근 껍데기 + 바이저 + 턱끈
      hb.sphere(0, HY + 0.02, 0, HR * 1.16, 16, 10, opts.helmet === true ? 0xf2f2f2 : opts.helmet, 0.92);
      hb.box(0, HY + 0.01, HR * 1.02, HR * 1.5, HR * 0.7, 0.02, 0x121418, {});
      hb.box(0, HY - HR * 0.75, 0, HR * 1.1, 0.02, HR * 1.6, 0x2a2e33, {});
    } else if (opts.hat) { hb.cylinder(0, HY + HR * 0.5, 0, HR * 1.08, HR * 0.98, 0.08, 14, opts.hat, true); }
    var head = mesh(hb); neck.add(head); R.parts.head = head;
    // 눈·입은 따로(깜빡임·말할 때 움직임). 눈: 흰자 + 눈동자, 입: 살구색 선(웃으면 넓어진다)
    // **흰자를 없앤다.** 흰자와 눈동자가 같이 있으면 크기가 조금만 어긋나도 어색해진다 —
    // 짙은 타원 하나에 작은 하이라이트만 둔다(미니 캐릭터 방식). 대신 조금 크게 그려 멀리서도 읽힌다.
    var ek = kid ? 1.72 : 1.05, eg = new TG.GeoBuilder();                                                        // 어린이 눈은 크고 동그랗게
    // 상자 하나면 눈이 네모로 보인다 — 좁게·넓게·좁게 세 겹으로 쌓아 **둥글게** 만든다(면 수는 그대로 적다).
    if (!kid) eg.ellip(0, 0, -0.002, 0.0165, 0.0108, 0.007, 10, 6, 0xf1efe9, 0);                                   // 아주 작은 흰자(어린이는 큰 검은 눈 그대로)
    eg.ellip(0, 0, 0.002, (kid ? 0.0135 : 0.0092) * ek, (kid ? 0.0105 : 0.0092) * ek, 0.007, 10, 6, C.EYE, 0);        // 눈동자
    eg.ellip(0.004 * ek, 0.004 * ek, 0.007, 0.0034 * ek, 0.0034 * ek, 0.003, 6, 4, C.WHITE, 0);                       // 하이라이트 한 점
    var eyeGeo = eg.build(), eyes = [];
    // 눈은 머리 표면 **밖으로** 내밀어야 보인다(전에는 HR·0.9 로 구 안쪽에 박혀 얼굴이 없어 보였다)
    [-0.042 * (kid ? 1.18 : 1), 0.042 * (kid ? 1.18 : 1)].forEach(function (ex) { var e = new THREE.Mesh(eyeGeo, mat); e.position.set(ex, HY + (kid ? 0.012 : 0.02), HR * 0.99); neck.add(e); eyes.push(e); });
    // **입은 선 하나.** 입술·입안·입꼬리를 따로 그리면 얼굴이 복잡해진다 — 표정은 곡률(scale)로 만든다.
    var mg = new TG.GeoBuilder();
    var mw = kid ? 0.022 : 0.019;
    mg.ellip(0, 0.0035, 0.004, mw, 0.0045, 0.0075, 10, 5, 0xb5655c, 0.15);            // 윗입술
    mg.ellip(0, -0.0030, 0.005, mw * 0.9, 0.0048, 0.0075, 10, 5, C.LIP, -0.1);          // 아랫입술
    if (kid) { mg.ellip(-0.024, 0.006, 0.003, 0.005, 0.004, 0.005, 6, 4, C.LIP, 0); mg.ellip(0.024, 0.006, 0.003, 0.005, 0.004, 0.005, 6, 4, C.LIP, 0); }   // 어린이만 입꼬리를 살짝
    var mouth = new THREE.Mesh(mg.build(), mat); mouth.position.set(0, HY - (kid ? 0.055 : 0.05), HR * (kid ? 0.93 : 0.89)); neck.add(mouth);
    R.parts.eyes = eyes; R.parts.mouth = mouth; R.blinkT = 2 + Math.random() * 3; R.blink = 0; R.talkT = 0; R.smile = 0;
    // ---- 팔(어깨 → 위팔 → 팔꿈치 → 아래팔 → 손) ----
    var UA = kid ? 0.20 : 0.28, FA = kid ? 0.18 : 0.26;
    function arm(side) {
      var sh = new THREE.Object3D(); sh.position.set(side * 0.235, HIP + 0.58, 0); g.add(sh);
      var up = mesh(seg(0.056, 0.05, UA, shirt, kid)); sh.add(up);
      var el = new THREE.Object3D(); el.position.set(0, -UA, 0); sh.add(el);
      var fo = mesh(seg(0.05, 0.043, FA, officer ? shirt : (kid ? skin : shirt), kid)); el.add(fo);
      var hb2 = new TG.GeoBuilder(); hb2.ellip(0, -FA - 0.05, 0.004, 0.037, 0.054, 0.027, 10, 7, glove, 0); hb2.ellip(0.026, -FA - 0.045, 0.026, 0.012, 0.030, 0.012, 6, 5, glove, 0); if (officer) hb2.cylinder(0, -FA - 0.018, 0, 0.049, 0.052, 0.058, 12, C.WHITE, false);   // 장갑·소매
      el.add(mesh(hb2));
      return { sh: sh, el: el };
    }
    var aL = arm(1), aR = arm(-1); R.joints.shL = aL.sh; R.joints.elL = aL.el; R.joints.shR = aR.sh; R.joints.elR = aR.el;
    // 신호봉(적색 유도등) — 교통경찰의 상징. 왼손(차 국소 +x 쪽 팔)에 들고 수신호 때만 보인다.
    if (officer) {
      var bt = new TG.GeoBuilder();
      bt.cylinder(0, -0.06, 0, 0.014, 0.016, 0.10, 8, C.BATON2, false);                     // 손잡이
      bt.cylinder(0, 0.30, 0, 0.019, 0.019, 0.36, 10, C.BATON, false);                      // 적색 봉
      bt.sphere(0, 0.32, 0, 0.021, 8, 6, 0xff6a5e);
      var baton = new THREE.Mesh(bt.build(), mat);
      baton.position.set(0, -FA - 0.10, 0.02); baton.rotation.x = -0.35;
      baton.visible = false; aL.el.add(baton); R.parts.baton = baton;
    }
    // ---- 다리(엉덩이 → 허벅지 → 무릎 → 정강이 → 신발) ----
    var TH = kid ? 0.33 : 0.44, SH = kid ? 0.31 : 0.42;
    function leg(side) {
      var hp = new THREE.Object3D(); hp.position.set(side * 0.105, HIP, 0); g.add(hp);
      hp.add(mesh(seg(0.085, 0.072, TH, pants, kid)));
      var kn = new THREE.Object3D(); kn.position.set(0, -TH, 0); hp.add(kn);
      var lo = new TG.GeoBuilder(); lo.cylinder(0, -SH, 0, 0.062, 0.07, SH, kid ? 16 : 10, pants, false); lo.sphere(0, 0, 0, 0.072, kid ? 12 : 8, kid ? 9 : 6, pants);
      lo.ellip(0, -SH - 0.032, 0.05, 0.056, 0.040, 0.140, 12, 8, shoe, 0.06); lo.ellip(0, -SH - 0.058, 0.05, 0.058, 0.013, 0.145, 12, 6, kid ? 0xdddddd : 0x111111, 0);
      kn.add(mesh(lo));
      return { hp: hp, kn: kn };
    }
    var lL = leg(1), lR = leg(-1); R.joints.hpL = lL.hp; R.joints.knL = lL.kn; R.joints.hpR = lR.hp; R.joints.knR = lR.kn;
    R.height = HIP + 0.63 + 0.07 + HR * 2.2;
    if (kid) g.scale.set(0.62, 0.62, 0.62);   // 머리를 크게 한 만큼 전체를 조금 줄여 아이 키를 유지한다
    R.hipY = HIP; R.torsoY = HIP + 0.4;
    // 외부 사람 모델(CC0, humans.js)이 준비돼 있으면 입힌다 — 이 리그는 조종간으로 남고 메시는 숨는다. 없으면 지금 그대로.
    if (TG.Humans && !opts.noModel) { if (!(opts.model && TG.Humans.attach(R, opts.model, opts))) TG.Humans.attach(R, kind === 'kid' && opts.female ? 'kidf' : kind, kind === 'civilian' ? opts : {}); }   // opts.model: 내 경찰관 변형(humans.js)
    return R;
  }
  function lerp(a, b, k) { return a + (b - a) * k; }
  // 이 사람의 다리 길이(m)에 맞는 걸음. 키를 다시 맞추면(Humans.fit) 새로 만든다
  function gaitOf(R) {
    var gs = R.group.scale.y || 1, G = R.glb, K = G ? G.K * gs : gs, r; if (R.gait && R.gaitK === K) return R.gait; R.gaitK = K; r = G && G.M.rest;
    var hip = r ? r.LeftUpLeg.y * K : R.hipY * K, ank = r ? r.LeftFoot.y * K : 0.09 * K, a = r ? r.LeftUpLeg.distanceTo(r.LeftLeg) * K : (hip - ank) * 0.51, b = r ? r.LeftLeg.distanceTo(r.LeftFoot) * K : (hip - ank) * 0.492, o = R.gait;
    R.gait = new TG.Gait(a, b, hip, ank, r ? Math.abs(r.LeftUpLeg.x) * K : 0.105 * K); R.gait.hip0 = hip; R.gait.ank0 = ank; if (o) R.gait.ph = o.ph; return R.gait;
  }
  // ---- 애니메이션 ----
  function animate(R, s, dt) {
    var J = R.joints, sp = s.speed || 0, run = sp > 2.4, amp = TG.clamp(sp / 1.5, 0, 1.35);
    if (R.kid) amp *= 0.82;                                                        // 어린이는 팔다리를 작게 흔든다(보폭이 짧다)
    R.t += dt;
    // 다리·엉덩이 높이는 js/gait.js — 디딘 발이 땅에 붙어 있고, 멈추면 발을 모은다(2026-12-26 「걸음걸이 동작이 뚝뚝 끊어져」)
    var GT = gaitOf(R), gp = R.group.position, par = R.group.parent, k = 1 - Math.exp(-dt * 11);
    GT.step(dt, gp.x, gp.z, R.group.rotation.y, s.moving ? sp : 0, par && par.isScene ? null : { free: true }); GT.pose(J, GT.H);
    var a0 = GT.ph * Math.PI * 2 - R.ph; R.ph += a0 - Math.round(a0 / (Math.PI * 2)) * Math.PI * 2;   // 0 = 왼발 뒤꿈치가 닿는 때 · π = 오른발(발소리가 여기에 맞는다)
    var ph = R.ph + Math.PI / 2; amp = Math.min(amp, 1.35) * GT.w; R.feet = R.feet || {}; R.feet.L = GT.f[0].ft; R.feet.R = GT.f[1].ft;
    // 팔: 반대쪽 다리와 함께. 팔꿈치는 항상 약간 굽고, 앞으로 갈 때 더 굽는다
    var hand = s.hand > 0, ges = s.gesture || null;
    R.handAmt = lerp(R.handAmt, hand ? 1 : 0, Math.min(1, dt * 7)); R.gestureAmt = lerp(R.gestureAmt, ges ? 1 : 0, Math.min(1, dt * 6));
    if (R.parts.baton) R.parts.baton.visible = R.gestureAmt > 0.08 && ges !== 'operate' && !s.nobaton;   // 신호봉은 수신호할 때만 든다(박스 조작 중에는 넣는다)
    var armSw = 0.5 * amp;
    // 왼팔(+x)
    // 팔은 반대쪽 다리와 함께(왼다리 앞 = 오른팔 앞). 왼다리는 sin(ph)>0 일 때 앞으로 나간다
    var lx = Math.sin(ph) * armSw, lel = -(0.32 + Math.max(0, -Math.sin(ph)) * 0.55 * amp), lz = 0.10 + 0.06 * amp;
    if (ges === 'stop') { lx = lerp(lx, -0.25, R.gestureAmt); lz = lerp(lz, 1.35, R.gestureAmt); lel = lerp(lel, -0.2, R.gestureAmt); J.elL.rotation.z = lerp(J.elL.rotation.z, 1.25 * R.gestureAmt, k); } else J.elL.rotation.z = lerp(J.elL.rotation.z, 0, k);
    J.shL.rotation.x = lerp(J.shL.rotation.x, lx, k); J.shL.rotation.z = lerp(J.shL.rotation.z, lz, k); J.elL.rotation.x = lerp(J.elL.rotation.x, lel, k);
    // 오른팔(−x): 손 들기 / 「가세요」 손짓 / 인사
    var rx = -Math.sin(ph) * armSw, rel = -(0.32 + Math.max(0, Math.sin(ph)) * 0.55 * amp), rz = -(0.10 + 0.06 * amp);
    if (hand) { rx = lerp(rx, -2.95, R.handAmt); rz = lerp(rz, -0.18, R.handAmt); rel = lerp(rel, -0.15, R.handAmt); }
    else if (ges === 'go') { var wv = Math.sin(R.t * 5) * 0.35; rx = lerp(rx, -1.35 + wv, R.gestureAmt); rel = lerp(rel, -0.5, R.gestureAmt); rz = lerp(rz, -0.25, R.gestureAmt); }
    else if (ges === 'wave') { var wv2 = Math.sin(R.t * 7) * 0.3; rx = lerp(rx, -2.6, R.gestureAmt); rel = lerp(rel, -0.6, R.gestureAmt); rz = lerp(rz, -0.35 + wv2, R.gestureAmt); }
    else if (ges === 'operate') {   // 신호기 박스 조작: 팔을 앞으로 들어 스위치를 만진다(작게 흔들려 손끝이 움직인다)
      var op = Math.sin(R.t * 3.1) * 0.10;
      rx = lerp(rx, -1.28 + op, R.gestureAmt); rel = lerp(rel, -0.95, R.gestureAmt); rz = lerp(rz, -0.42, R.gestureAmt);
    }
    else if (ges === 'salute') { rx = lerp(rx, -1.52, R.gestureAmt); rz = lerp(rz, -0.86, R.gestureAmt); rel = lerp(rel, -2.18, R.gestureAmt); }   // 거수경례(v0.10.214) — 손끝이 모자챙 옆으로
    else if (ges === 'give') { rx = lerp(rx, -0.86 + Math.sin(R.t * 2.1) * 0.03, R.gestureAmt); rz = lerp(rz, -0.05, R.gestureAmt); rel = lerp(rel, -0.42, R.gestureAmt); }   // 창으로 내밀어 받거나 건넨다
    else if (ges === 'device') { rx = lerp(rx, -0.62, R.gestureAmt); rz = lerp(rz, 0.12, R.gestureAmt); rel = lerp(rel, -1.35 + Math.sin(R.t * 3) * 0.02, R.gestureAmt); }   // 가슴 앞에 들고 본다
    else if (ges === 'talk') { rx = lerp(rx, -0.42 + Math.sin(R.t * 2.6) * 0.12, R.gestureAmt); rz = lerp(rz, -0.14, R.gestureAmt); rel = lerp(rel, -1.05 + Math.sin(R.t * 3.4) * 0.16, R.gestureAmt); }   // 손을 펴 설명한다
    J.shR.rotation.x = lerp(J.shR.rotation.x, rx, k); J.shR.rotation.z = lerp(J.shR.rotation.z, rz, k); J.elR.rotation.x = lerp(J.elR.rotation.x, rel, k);
    // 몸통: 위아래 흔들림·좌우 기울기·달릴 때 앞으로 숙임·숨쉬기
    var breathe = (1 - Math.min(1, amp)) * Math.sin(R.t * 1.6) * 0.008;
    R.group.position.y = (R.baseY || 0) + GT.H + GT.ank0 - GT.hip0 + breathe;
    R.parts.torso.rotation.z = lerp(R.parts.torso.rotation.z, -GT.sway * 1.2, k);
    R.parts.torso.rotation.x = lerp(R.parts.torso.rotation.x, run ? -0.1 : -0.02 * amp, k);
    R.parts.torso.rotation.y = lerp(R.parts.torso.rotation.y, -Math.sin(ph) * 0.05 * amp, k);
    // 머리: 시선(look) + 가끔 두리번, 걷는 리듬에 살짝
    R.glanceT -= dt; if (R.glanceT <= 0) { R.glanceT = 2.5 + Math.random() * 4; R.glance = (Math.random() - 0.5) * (s.moving ? 0.5 : 1.1); }
    var lookT = TG.clamp((s.look || 0) + R.glance * (s.lookScan ? 1.6 : 1), -1.3, 1.3);
    R.lookNow = lerp(R.lookNow, lookT, Math.min(1, dt * 3.5));
    J.neck.rotation.y = R.lookNow; J.neck.rotation.x = Math.cos(ph) * 0.03 * amp + (run ? 0.05 : 0); J.neck.rotation.z = -R.parts.torso.rotation.z * 0.6;
    // 표정: 눈 깜빡임(3~6초마다 0.12초), 말할 때 입 벌림(talking), 웃음(smile → 입 넓고 살짝 위로)
    if (R.parts.eyes) {
      R.blinkT -= dt; if (R.blinkT <= 0) { R.blinkT = 3 + Math.random() * 3; R.blink = 0.13; }
      var closed = R.blink > 0; if (closed) R.blink -= dt;
      for (var e = 0; e < 2; e++) R.parts.eyes[e].scale.y = closed ? 0.12 : 1;
      var talking = !!s.talking; R.talkT += dt * (talking ? 14 : 0);
      var open = talking ? 1 + Math.abs(Math.sin(R.talkT)) * 2.2 + Math.abs(Math.sin(R.talkT * 0.37)) * 0.8 : 1;
      R.smile = lerp(R.smile, s.smile ? 1 : 0, Math.min(1, dt * 4));
      R.parts.mouth.scale.set(1 + R.smile * 0.5, open, 1); R.parts.mouth.position.y = (R.parts.head.userData.my || (R.parts.head.userData.my = R.parts.mouth.position.y)) + R.smile * 0.012;
    }
    if (R.glb) TG.Humans.sync(R);
  }
  // ---- 자율 배우(홍보 장면·어린이 교실 동행 경찰관): 목표점으로 걷고 바라보고 몸짓한다 ----
  function actor(scene, terrain, kind, x, z, h, opts) {
    var rig = build(kind, opts), a = { kind: kind, rig: rig, pos: { x: x, z: z }, heading: h || 0, v: 0, target: null, speed: kind === 'kid' ? 1.15 : 1.35, hand: 0, gesture: null, look: 0, lookScan: false, smile: false, len: 0.6, wid: 0.6, vF: 0, radius: 0.4, telemetry: { speed: 0 } };
    a.forward = function () { return [Math.sin(a.heading), Math.cos(a.heading)]; };
    a.goTo = function (tx, tz, spd) { a.target = { x: tx, z: tz }; if (spd) a.speed = spd; };
    a.face = function (hh) { a.faceTo = hh; };
    a.lookAtPos = function (p) { a.look = p ? TG.wrapAngle(Math.atan2(p.x - a.pos.x, p.z - a.pos.z) - a.heading) * 0.85 : 0; };
    a.update = function (dt, talking) {
      var want = 0;
      if (a.target) { var dx = a.target.x - a.pos.x, dz = a.target.z - a.pos.z, d = Math.hypot(dx, dz); if (d < 0.1) a.target = null; else { want = a.speed; var dh = TG.wrapAngle(Math.atan2(dx, dz) - a.heading); a.heading += dh * Math.min(1, dt * 8); } }
      else if (a.faceTo !== undefined) { var dh2 = TG.wrapAngle(a.faceTo - a.heading); a.heading += dh2 * Math.min(1, dt * 5); }
      a.v += (want - a.v) * Math.min(1, dt * 7); var f = a.forward(); a.pos.x += f[0] * a.v * dt; a.pos.z += f[1] * a.v * dt; a.vF = a.v; a.telemetry.speed = a.v;
      if (a.hand > 0) a.hand -= dt;
      rig.baseY = !terrain ? 0 : terrain.footAt ? terrain.footAt(a.pos.x, a.pos.z, rig.baseY, dt) : terrain.heightAt(a.pos.x, a.pos.z); rig.group.position.x = a.pos.x; rig.group.position.z = a.pos.z; rig.group.rotation.y = a.heading;
      animate(rig, { speed: a.v, moving: a.v > 0.12, hand: a.hand, gesture: a.gesture, look: a.look, lookScan: a.lookScan, talking: talking, smile: a.smile }, dt);
    };
    a.dispose = function () { scene.remove(rig.group); };
    scene.add(rig.group); return a;
  }
  // ---- 행인용 경량 캐릭터(메시 5개: 몸통+머리, 팔 2, 다리 2 — 폰 성능): 얼굴·머리카락·신발·가방은 같은 품질, 관절은 어깨·엉덩이만 ----
  var liteCache = {};
  function lite(opts) {
    opts = opts || {}; var hl = TG.Humans && TG.Humans.lite && TG.Humans.lite(opts); if (hl) return hl;   // 새 사람 모델(v0.10.192)
    var key = [opts.shirt, opts.pants, opts.skin, opts.hair, opts.bag ? 1 : 0, opts.hat || 0, opts.female ? 1 : 0, opts.hairStyle || 0].join(':');   // ⚠ 머리 갈래도 열쇠에 넣는다 — 빠지면 갈래가 달라도 같은 형상이 돌아온다
    var geo = liteCache[key];
    if (!geo) {
      var skin = opts.skin || C.SKIN, hair = opts.hair || C.HAIR, shirt = opts.shirt || 0x3b6fd1, pants = opts.pants || 0x2b3140, HIP = 0.92;
      var tb = new TG.GeoBuilder();
      torsoLoft(tb, HIP, shirt, pants, !!opts.female);
      if (opts.bag) tb.ellip(0.24, HIP + 0.20, 0, 0.050, 0.155, 0.115, 10, 8, 0x6d4f3a, 0);
      tb.cylinder(0, HIP + 0.63, 0, 0.055, 0.06, 0.07, 10, skin, false);
      var HR = 0.12, HY = HIP + 0.63 + 0.07 + HR;
      face(tb, HY, HR, skin, hair, false, opts && opts.hairStyle !== undefined ? opts.hairStyle : 0, true);
      if (opts.female) tb.ellip(0, HY - 0.03, -HR * 0.72, HR * 0.92, HR * 0.90, HR * 0.52, 14, 9, hair, 0);   // 긴 머리(타원체)
      if (opts.hat) { tb.cylinder(0, HY + HR * 0.5, 0, HR * 1.08, HR * 0.98, 0.08, 14, opts.hat, true); tb.ellip(0, HY + HR * 0.5, HR * 1.0, HR * 0.82, 0.010, HR * 0.50, 12, 6, opts.hat, -0.1); }
      var ag = new TG.GeoBuilder(); ag.cylinder(0, -0.28, 0, 0.05, 0.056, 0.28, 12, shirt, false); ag.sphere(0, 0, 0, 0.057, 10, 7, shirt); ag.cylinder(0, -0.54, 0, 0.043, 0.05, 0.26, 12, skin, false); ag.sphere(0, -0.54, 0, 0.046, 10, 7, skin); ag.ellip(0, -0.595, 0.012, 0.037, 0.054, 0.027, 10, 7, skin, 0);
      var lg = new TG.GeoBuilder(); lg.cylinder(0, -0.44, 0, 0.072, 0.085, 0.44, 12, pants, false); lg.sphere(0, 0, 0, 0.086, 10, 7, pants); lg.cylinder(0, -0.86, 0, 0.062, 0.07, 0.42, 12, pants, false); lg.sphere(0, -0.44, 0, 0.074, 10, 7, pants); lg.ellip(0, -0.89, 0.05, 0.056, 0.040, 0.140, 12, 8, opts.shoe || 0x2a2a2a, 0.06); lg.ellip(0, -0.915, 0.05, 0.058, 0.013, 0.145, 12, 6, 0x15171a, 0);
      geo = liteCache[key] = { torso: tb.build(), arm: ag.build(), leg: lg.build() };
    }
    var g = new THREE.Group(), torso = new THREE.Mesh(geo.torso, mat); torso.castShadow = true; g.add(torso);
    var legL = new THREE.Mesh(geo.leg, mat), legR = new THREE.Mesh(geo.leg, mat), armL = new THREE.Mesh(geo.arm, mat), armR = new THREE.Mesh(geo.arm, mat);
    legL.position.set(0.105, 0.92, 0); legR.position.set(-0.105, 0.92, 0); armL.position.set(0.235, 1.50, 0); armR.position.set(-0.235, 1.50, 0);
    armL.rotation.z = 0.12; armR.rotation.z = -0.12;
    g.add(legL); g.add(legR); g.add(armL); g.add(armR);
    return { group: g, limbs: [legL, legR, armL, armR] };
  }
  // ---- 정지 자세(탑승자): 'ride' = 이륜차·자전거 착석(허벅지 앞·정강이 아래·상체 숙임·팔 핸들로), 'stand' = 킥보드 직립(무릎 살짝) ----
  function pose(rig, kind) {
    var J = rig.joints;
    if (kind === 'ride') {
      J.hpL.rotation.x = -1.00; J.hpR.rotation.x = -1.00; J.knL.rotation.x = 1.55; J.knR.rotation.x = 1.55;
      J.hpL.rotation.z = 0.42; J.hpR.rotation.z = -0.42;   // 탱크·프레임을 다리로 감싸도록 벌린다
      // 몸통 메시의 원점은 발끝(y=0)이라 rotation.x 를 크게 주면 상체가 꺾인다 — 상체는 세워 두고 목만 살짝 숙인다
      J.shL.rotation.x = -1.05; J.shR.rotation.x = -1.05; J.shL.rotation.z = 0.30; J.shR.rotation.z = -0.30;
      J.elL.rotation.x = -0.28; J.elR.rotation.x = -0.28;
      J.neck.rotation.x = 0.12;
    } else {
      J.hpL.rotation.x = -0.10; J.hpR.rotation.x = 0.06; J.knL.rotation.x = 0.16; J.knR.rotation.x = 0.12;
      J.shL.rotation.x = -1.15; J.shR.rotation.x = -1.15; J.shL.rotation.z = 0.24; J.shR.rotation.z = -0.24;
      J.elL.rotation.x = -0.22; J.elR.rotation.x = -0.22;
      J.neck.rotation.x = 0.06;
    }
    rig.poseKind = kind; rig.feet = null; if (rig.gait) rig.gait.reset();
    rig.frozen = true;
    if (rig.glb) TG.Humans.sync(rig);
    return rig;
  }
  return { build: build, animate: animate, lite: lite, actor: actor, pose: pose, COLORS: C };
})();
