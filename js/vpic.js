// 🖼 위반 장면 그림 — 소유자(2026-12-11) 「단속시 위반 내용을 보여주는 부분이 너무 깍두기다.
//  사람인지 네모인지, 뭘 하는지 구분이 안 된다」. 3D 상자를 당겨 보여 주던 것 대신, 얼굴·손·휴대전화·안전띠가
//  분명한 그림 한 장을 코드로 그린다(SVG · 그림 파일 0개). 보여 주기만 한다 — 판정·점수는 건드리지 않는다.
//  ⚠ 그림 안에 위반 이름을 적지 않는다(객관식의 답이 된다). 「위반 없음」도 그림이 있어야 답이 새지 않는다.
TG.vpic = (function () {
  var INK = '#18202e', SKIN = '#f2c29c', SKIN2 = '#e3a981', HAIR = '#2b211c', SHIRT = '#3b7ddd', SHIRT2 = '#e0663f', PANTS = '#2f3a52',
      ASPH = '#565d69', WHITE = '#f4f6f8', YEL = '#ffcc2e', RED = '#ff4433', BLUE = '#2f8cff';
  function n(v) { return Math.round(v * 10) / 10; }
  var OL = ' stroke="' + INK + '" stroke-width="2.4" stroke-linejoin="round"';
  function R(x, y, w, h, r, fill, more) { return '<rect x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + r + '" fill="' + fill + '"' + (more === undefined ? OL : more) + '/>'; }
  function C(x, y, r, fill, more) { return '<circle cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '" fill="' + fill + '"' + (more === undefined ? OL : more) + '/>'; }
  function E(x, y, rx, ry, fill, more) { return '<ellipse cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(ry) + '" fill="' + fill + '"' + (more === undefined ? OL : more) + '/>'; }
  function P(d, fill, more) { return '<path d="' + d + '" fill="' + fill + '"' + (more === undefined ? OL : more) + '/>'; }
  function S(d, color, w, more) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (more || '') + '/>'; }
  function limb(d, color, w) { return S(d, INK, w + 4.5) + S(d, color, w); }   // 팔다리 — 굵은 선 + 테두리
  function T(x, y, s, size, fill, more) { return '<text x="' + n(x) + '" y="' + n(y) + '" font-size="' + size + '" font-weight="900" text-anchor="middle" fill="' + fill + '" font-family="sans-serif"' + (more || '') + '>' + s + '</text>'; }
  function G(tr, inner) { return '<g transform="' + tr + '">' + inner + '</g>'; }
  function ring(x, y, rx, ry) { return '<ellipse class="vp-ring" cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + (ry || rx) + '" fill="none" stroke="' + RED + '" stroke-width="4" stroke-dasharray="11 6"/>'; }
  function arrow(d, ex, ey, deg, color) { color = color || RED; return S(d, color, 5, ' stroke-dasharray="10 8"') + G('translate(' + ex + ' ' + ey + ') rotate(' + deg + ')', P('M0 -13 L10 5 L-10 5 Z', color)); }
  function speedLines(x, y) { return S('M' + x + ' ' + y + 'h34 M' + (x - 8) + ' ' + (y + 14) + 'h46 M' + (x + 4) + ' ' + (y + 28) + 'h28', '#fff', 4, ' opacity=".9"'); }

  // ---------------------------------------------------------------- 앞에서 본 얼굴
  function face(x, y, r, o) {
    o = o || {};
    var lx = (o.lx || 0) * r * 0.09, ly = (o.ly || 0) * r * 0.13, s = '';
    s += C(x - r, y + r * 0.1, r * 0.2, SKIN) + C(x + r, y + r * 0.1, r * 0.2, SKIN);
    s += E(x, y, r, r * 1.14, SKIN);
    s += P('M' + n(x - r * 1.05) + ' ' + n(y) + ' C' + n(x - r * 1.2) + ' ' + n(y - r * 1.65) + ' ' + n(x + r * 1.2) + ' ' + n(y - r * 1.65) + ' ' + n(x + r * 1.05) + ' ' + n(y) +
      ' C' + n(x + r * 0.75) + ' ' + n(y - r * 0.62) + ' ' + n(x - r * 0.1) + ' ' + n(y - r * 0.5) + ' ' + n(x - r * 0.45) + ' ' + n(y - r * 0.72) +
      ' C' + n(x - r * 0.62) + ' ' + n(y - r * 0.45) + ' ' + n(x - r * 0.85) + ' ' + n(y - r * 0.38) + ' ' + n(x - r * 1.05) + ' ' + n(y) + ' Z', HAIR);
    [-1, 1].forEach(function (k) {
      var ex = x + k * r * 0.38;
      s += E(ex, y + r * 0.02, r * 0.19, r * 0.15, '#fff', ' stroke="' + INK + '" stroke-width="1.6"');
      s += C(ex + lx, y + r * 0.02 + ly * 0.7, r * 0.1, INK, '');
      s += S('M' + n(ex - r * 0.2) + ' ' + n(y - r * 0.26) + 'q' + n(r * 0.2) + ' ' + n(-r * 0.09) + ' ' + n(r * 0.4) + ' 0', HAIR, 2.6);
    });
    s += S('M' + n(x) + ' ' + n(y + r * 0.14) + 'l' + n(-r * 0.08) + ' ' + n(r * 0.3) + 'h' + n(r * 0.14), SKIN2, 2.4);
    s += S('M' + n(x - r * 0.28) + ' ' + n(y + r * 0.68) + 'q' + n(r * 0.28) + ' ' + n(o.open ? r * 0.26 : r * 0.12) + ' ' + n(r * 0.56) + ' 0', '#9c4a3c', 3);
    return s;
  }
  function hand(x, y) { return C(x, y, 10, SKIN) + S('M' + (x - 5) + ' ' + (y - 3) + 'h10 M' + (x - 5) + ' ' + (y + 3) + 'h10', SKIN2, 1.8); }

  // ---------------------------------------------------------------- 운전석(앞유리 너머로 본 모습)
  function driver(kind, o) {
    var s = R(0, 0, 320, 200, 0, '#a9c4dc', '');
    var WIN = 'M58 20 Q160 6 262 20 L298 166 L22 166 Z';
    s += P(WIN, '#44506a');
    s += R(112, 52, 96, 116, 24, '#2b3347');                                    // 좌석 등받이
    s += R(138, 26, 44, 30, 12, '#2b3347');                                     // 머리 받침
    s += R(148, 84, 24, 22, 7, SKIN2);                                          // 목
    s += P('M99 170 C100 122 124 100 160 100 C196 100 220 122 221 170 Z', SHIRT);
    s += P('M146 101 L160 116 L174 101', 'none');
    var phone = kind === 'phone', pet = kind === 'animal', nobelt = kind === 'seatbelt';
    s += face(160, 66, 27, phone ? { lx: -1.3, ly: 1.2 } : { open: pet });
    if (!nobelt) s += limb('M203 108 L128 166', '#161a22', 14) + S('M203 108 L128 166', '#ffd83d', 2.4, ' stroke-dasharray="7 7"');
    else s += limb('M243 52 L236 134', '#161a22', 10) + R(228, 132, 17, 21, 3, '#cfd6e0');   // 매지 않아 기둥에 걸려 있는 띠·버클
    // 핸들 — 가슴(안전띠)이 보이게 낮게. 강아지를 안은 장면만 조금 올린다
    var wy = pet ? 160 : 172;
    var wheel = E(160, wy, 62, 19, 'none', ' stroke="' + INK + '" stroke-width="12"') + E(160, wy, 62, 19, 'none', ' stroke="#2a303c" stroke-width="7"') + S('M100 ' + wy + 'h120', '#2a303c', 6) + E(160, wy, 17, 7, '#2a303c');
    if (pet) {
      s += wheel;
      s += E(160, 138, 30, 25, '#c98a4b');                                      // 강아지 몸
      s += E(134, 108, 10, 20, '#8a5527') + E(186, 108, 10, 20, '#8a5527');      // 귀
      s += C(160, 112, 24, '#d99a58') + E(160, 122, 14, 11, '#fbe7cc');
      s += C(151, 107, 3.6, INK, '') + C(169, 107, 3.6, INK, '') + E(160, 117, 5.5, 4, INK, '');
      s += P('M155 126 q5 13 10 0 Z', '#ff7d8e');
      s += limb('M120 118 Q104 150 134 146', SHIRT, 15) + hand(138, 145) + limb('M200 118 Q216 150 186 146', SHIRT, 15) + hand(182, 145);
      s += E(147, 160, 9, 7, '#fbe7cc') + E(173, 160, 9, 7, '#fbe7cc');
      s += ring(160, 124, 52, 46);
    } else if (phone) {
      s += wheel + limb('M202 118 Q226 150 207 162', SHIRT, 15) + hand(206, 163);
      s += limb('M119 118 Q82 152 104 124', SHIRT, 15);
      s += C(113, 104, 40, '#8fe9ff', ' opacity=".28"');
      s += G('rotate(-9 113 106)', R(93, 74, 40, 68, 8, '#10131a') + R(97, 80, 32, 55, 3, '#dff7ff', '') +
        R(100, 85, 20, 8, 4, '#37c66b', '') + R(106, 97, 20, 8, 4, '#ffd83d', '') + R(100, 109, 23, 8, 4, '#37c66b', '') + R(108, 121, 17, 8, 4, '#ffd83d', ''));
      s += R(86, 108, 15, 9, 4.5, SKIN) + R(86, 119, 16, 9, 4.5, SKIN) + R(89, 130, 16, 9, 4.5, SKIN) + R(124, 112, 12, 22, 6, SKIN);
      s += S('M72 76q-8 10 -6 24 M60 66q-14 18 -10 42', YEL, 4);
      s += ring(113, 107, 40, 48);
    } else {
      s += wheel + limb('M117 120 Q90 152 108 163', SHIRT, 15) + hand(110, 164) + limb('M203 120 Q230 152 212 163', SHIRT, 15) + hand(210, 164);
      if (nobelt) s += S('M201 110 L132 163', RED, 10, ' class="vp-ring" stroke-dasharray="12 9"') + ring(236, 138, 19, 27) + C(120, 108, 14, '#fff') + T(120, 115, '✕', 20, RED);   // 있어야 할 띠 자리
    }
    if (kind === 'tint') {
      s += P(WIN, '#04060a', ' opacity=".9"') + S('M72 40 L120 150 M104 32 L136 104', '#6b7788', 6, ' opacity=".5"') + T(160, 112, '?', 66, '#fff', ' opacity=".85"');
    }
    // 차체(앞)
    s += S(WIN, INK, 13) + S(WIN, '#e9edf3', 8);
    s += E(22, 150, 17, 11, '#e9edf3') + E(298, 150, 17, 11, '#e9edf3');          // 옆거울
    s += P('M6 200 L16 172 Q160 158 304 172 L314 200 Z', '#e9edf3');
    var lit = kind !== 'nolight';
    s += R(34, 181, 40, 13, 6, lit ? '#fff3b0' : '#59616d') + R(246, 181, 40, 13, 6, lit ? '#fff3b0' : '#59616d') + R(130, 182, 60, 14, 3, '#fff') + T(160, 193, '12가 3456', 10, INK);
    if (o.mount && !phone) s += S('M240 158v-16', INK, 6) + R(220, 120, 44, 28, 5, '#10131a') + R(223, 123, 38, 22, 2, '#bfe8c4', '') + S('M227 141l9 -9l9 3l12 -10', BLUE, 3.4);
    return s;
  }

  // ---------------------------------------------------------------- 옆에서 본 사람(오른쪽을 본다)
  function sideHead(x, y, helmet, hairColor) {
    var s = C(x, y, 14, SKIN) + P('M' + (x + 13) + ' ' + (y - 2) + 'l7 6l-7 3Z', SKIN, '') + C(x + 6, y - 2, 2.3, INK, '') + S('M' + (x + 4) + ' ' + (y + 8) + 'h7', '#9c4a3c', 2.4);
    if (helmet) s += P('M' + (x - 18) + ' ' + (y + 1) + 'C' + (x - 18) + ' ' + (y - 26) + ' ' + (x + 17) + ' ' + (y - 26) + ' ' + (x + 18) + ' ' + (y - 5) + 'L' + (x + 2) + ' ' + (y - 6) + 'L' + (x - 8) + ' ' + (y + 3) + 'Z', '#f4f6f8') + S('M' + (x - 14) + ' ' + (y - 10) + 'q14 -9 28 -2', RED, 3.4) + S('M' + (x - 6) + ' ' + (y + 1) + 'l8 13', INK, 2.2);
    else s += P('M' + (x - 15) + ' ' + (y + 6) + 'C' + (x - 22) + ' ' + (y - 22) + ' ' + (x + 12) + ' ' + (y - 24) + ' ' + (x + 14) + ' ' + (y - 8) + 'C' + (x + 2) + ' ' + (y - 10) + ' ' + (x - 6) + ' ' + (y - 6) + ' ' + (x - 15) + ' ' + (y + 6) + 'Z', hairColor || HAIR);
    return s;
  }
  function walker(x, y, k, shirt, flip) {   // y = 발바닥
    var s = limb('M0 -42 L-14 -4 L-8 -2', PANTS, 9) + limb('M0 -42 L9 -22 L16 -2 L24 -2', PANTS, 9) + limb('M2 -70 L-14 -50', shirt, 7) + limb('M0 -44 L3 -70', shirt, 17) + limb('M4 -69 L16 -52', shirt, 7) + C(-15, -48, 4.5, SKIN) + C(17, -50, 4.5, SKIN) + sideHead(5, -91, false);
    return G('translate(' + x + ' ' + y + ') scale(' + (flip ? -k : k) + ' ' + k + ')', s);
  }
  function wheel2(x, y, r) { return C(x, y, r, '#232834') + C(x, y, r * 0.6, '#c9d1dc') + C(x, y, r * 0.18, '#232834', '') + S('M' + (x - r * 0.55) + ' ' + y + 'h' + (r * 1.1) + ' M' + x + ' ' + (y - r * 0.55) + 'v' + (r * 1.1), '#7c8798', 1.6); }
  // 타는 것 + 탄 사람. x = 가운데, 바닥 y = 172
  function rider(x, veh, o) {
    var s = '', helmet = o.helmet;
    if (veh === 'pm') {
      s += wheel2(x - 38, 161, 11) + wheel2(x + 40, 161, 11) + limb('M' + (x - 38) + ' 156 L' + (x + 26) + ' 156', '#37c66b', 8) + limb('M' + (x + 40) + ' 158 L' + (x + 26) + ' 82', '#2a303c', 5) + limb('M' + (x + 18) + ' 82 h18', '#2a303c', 5);
      var one = function (dx, shirt, hel, arm) {
        var px = x + dx;
        return limb('M' + (px - 4) + ' 112 L' + (px - 13) + ' 150 L' + (px - 4) + ' 150', PANTS, 10) + limb('M' + (px - 2) + ' 112 L' + (px + 8) + ' 148 L' + (px + 17) + ' 149', PANTS, 10) +
          limb('M' + (px - 3) + ' 110 L' + (px + 1) + ' 74', shirt, 19) + limb(arm ? 'M' + (px + 2) + ' 78 L' + (x + 24) + ' 84' : 'M' + (px + 2) + ' 78 L' + (px + 22) + ' 96', shirt, 8) + C(arm ? x + 25 : px + 23, arm ? 84 : 96, 5, SKIN) + sideHead(px + 5, 52, hel);
      };
      if (o.two) s += one(-30, SHIRT2, false, false) + one(2, SHIRT, helmet, true);
      else s += one(-8, SHIRT, helmet, true);
      return s;
    }
    if (veh === 'bike') {
      s += wheel2(x - 42, 146, 25) + wheel2(x + 44, 146, 25) + S('M' + (x - 42) + ' 146 L' + (x - 14) + ' 112 L' + (x + 28) + ' 112 L' + x + ' 146 Z M' + x + ' 146 L' + (x - 16) + ' 106 M' + (x + 44) + ' 146 L' + (x + 24) + ' 98 h12', '#e0402f', 5) + limb('M' + (x - 24) + ' 105 h16', '#232834', 5);
      s += limb('M' + (x - 14) + ' 101 L' + (x + 14) + ' 116 L' + (x + 1) + ' 144', PANTS, 11) + limb('M' + (x - 13) + ' 98 L' + (x + 10) + ' 68', SHIRT, 19) + limb('M' + (x + 10) + ' 72 L' + (x + 33) + ' 96', SHIRT, 8) + C(x + 34, 97, 5, SKIN) + sideHead(x + 20, 46, helmet);
      return s;
    }
    s += wheel2(x - 44, 152, 20) + wheel2(x + 46, 152, 20) + P('M' + (x - 62) + ' 134 Q' + (x - 40) + ' 118 ' + (x - 6) + ' 126 L' + (x + 22) + ' 112 L' + (x + 40) + ' 124 L' + (x + 30) + ' 152 L' + (x - 22) + ' 152 L' + (x - 34) + ' 136 Z', '#d33b2c') + limb('M' + (x + 46) + ' 150 L' + (x + 28) + ' 100 h12', '#2a303c', 6) + C(x + 38, 120, 7, '#fff3b0');
    s += R(x - 80, 98, 30, 28, 4, '#2a303c');
    s += limb('M' + (x - 16) + ' 118 L' + (x + 12) + ' 126 L' + (x + 8) + ' 150', PANTS, 11) + limb('M' + (x - 16) + ' 115 L' + (x + 2) + ' 82', SHIRT, 20) + limb('M' + (x + 2) + ' 88 L' + (x + 33) + ' 102', SHIRT, 8) + C(x + 35, 102, 5, SKIN) + sideHead(x + 12, 60, helmet);
    return s;
  }
  function sidewalkBg() {
    var s = R(0, 0, 320, 200, 0, '#bcd8ee', '') + R(0, 92, 320, 52, 0, '#d9cfc0', '') + S('M24 96v40 M84 96v40 M286 96v40', '#b8ab97', 3) + R(0, 144, 320, 38, 0, '#d8bfa4', '') + R(0, 182, 320, 18, 0, ASPH, '') + R(0, 178, 320, 6, 0, '#f1f1ec', '');
    for (var i = 0; i < 11; i++) s += S('M' + (i * 32) + ' 146 l-8 30', '#b3977b', 2);
    return s + S('M0 161h320', '#b3977b', 2);
  }
  function roadBg(zebra) {
    var s = R(0, 0, 320, 200, 0, '#bcd8ee', '') + R(0, 108, 320, 22, 0, '#d8cdb8', '') + R(0, 128, 320, 72, 0, ASPH, '');
    if (zebra) for (var i = 0; i < 6; i++) s += P('M' + (66 + i * 34) + ' 134 h19 l-14 62 h-22 Z', WHITE, '');
    else s += S('M0 190h320', WHITE, 4, ' stroke-dasharray="22 18"');
    return s;
  }
  function pedSignal(x, green) {
    var c = green ? '#32d46e' : RED, s = R(x - 3, 70, 6, 70, 2, '#69727f') + R(x - 22, 14, 44, 62, 7, '#161a22') + C(x, 45, 18, c, '');
    if (green) s += C(x + 2, 34, 4, '#fff', '') + S('M' + x + ' 40 l-2 11 l-6 9 M' + (x - 2) + ' 51 l7 8 M' + (x - 8) + ' 46 l8 -5 l8 6', '#fff', 3.4);
    else s += C(x, 34, 4, '#fff', '') + S('M' + x + ' 40 v13 M' + (x - 6) + ' 49 v-6 l6 -3 l6 3 v6 M' + (x - 3) + ' 54 v9 M' + (x + 3) + ' 54 v9', '#fff', 3.4);
    return s;
  }

  // ---------------------------------------------------------------- 위에서 본 도로
  function topCar(x, y, deg, color, veh, mark) {
    var s;
    if (veh === 'moto' || veh === 'bike' || veh === 'pm') s = R(-4, -24, 8, 48, 4, '#232834') + R(-13, -15, 26, 5, 2, '#232834') + E(0, 2, 11, 9, color) + C(0, -1, 7.5, veh === 'pm' ? HAIR : '#f4f6f8');
    else if (veh === 'bus' || veh === 'truck') s = R(-18, -44, 36, 88, 7, color) + R(-14, -38, 28, 13, 3, '#26344a') + (veh === 'truck' ? R(-14, -18, 28, 56, 2, '#b98a52') : R(-11, -16, 22, 52, 4, '#ffffff', ' opacity=".35"'));
    else s = R(-20, -22, 5, 12, 2, INK, '') + R(15, -22, 5, 12, 2, INK, '') + R(-20, 12, 5, 12, 2, INK, '') + R(15, 12, 5, 12, 2, INK, '') + R(-17, -31, 34, 62, 11, color) + P('M-13 -11 L13 -11 L10 3 L-10 3 Z', '#26344a') + R(-11, 15, 22, 9, 3, '#26344a') + R(-13, -29, 7, 4, 2, '#fff3b0', '') + R(6, -29, 7, 4, 2, '#fff3b0', '');
    if (mark) s += '<rect class="vp-ring" x="-25" y="-39" width="50" height="78" rx="15" fill="none" stroke="' + RED + '" stroke-width="3.5" stroke-dasharray="10 6"/>';
    return G('translate(' + x + ' ' + y + ') rotate(' + deg + ')', s);
  }
  var ME = '#ff8a3d', OTHER = '#d5dbe3';
  function topRoad(o) {
    o = o || {};
    var s = R(0, 0, 320, 200, 0, '#9fb39a', '') + R(42, 0, 8, 200, 0, '#d8cdb8', '') + R(270, 0, 8, 200, 0, '#d8cdb8', '') + R(50, 0, 220, 200, 0, ASPH, '');
    s += S('M157 0v200 M163 0v200', YEL, 3) + S('M105 0v200 M215 0v200', WHITE, 3, o.solid ? '' : ' stroke-dasharray="18 14"') + S('M54 0v200 M266 0v200', WHITE, 2.5);
    return s;
  }
  function zebraTop(y) { var s = ''; for (var i = 0; i < 9; i++) s += R(58 + i * 24, y, 13, 30, 1, WHITE, ''); return s; }
  function light(x, y) { return R(x - 15, y - 36, 30, 72, 7, '#161a22') + C(x, y - 21, 9.5, RED) + C(x, y, 9.5, '#4a4320', '') + C(x, y + 21, 9.5, '#1d3d28', '') + C(x, y - 21, 16, RED, ' opacity=".35"'); }
  function limitSign(x, y, v) { return C(x, y, 25, '#fff', ' stroke="' + RED + '" stroke-width="7"') + T(x, y + 8, v, 22, INK); }
  function badge(x, y, w, text, color) { return R(x - w / 2, y - 17, w, 34, 8, '#10151f') + T(x, y + 7, text, 20, color || '#fff'); }

  function road(type, o) {
    var v = o.veh || 'car', s;
    if (type === 'signal') return topRoad() + zebraTop(52) + S('M163 98h103', WHITE, 7) + topCar(213, 40, 0, ME, v, true) + arrow('M213 180 V92', 213, 90, 0) + light(296, 56);
    if (type === 'pedestrian') return topRoad() + zebraTop(58) + S('M163 104h103', WHITE, 7) + walker(205, 92, 0.72, SHIRT) + topCar(212, 138, 0, ME, v, true) + speedLines(244, 150);
    if (type === 'centerline') return topRoad() + topCar(130, 36, 180, OTHER) + arrow('M205 190 C205 130 140 130 140 58', 140, 56, 0) + topCar(158, 122, -24, ME, v, true);
    if (type === 'buslaneC') return topRoad() + S('M214 0v200', BLUE, 7) + R(147, 0, 8, 78, 0, '#d8cdb8') + topCar(189, 42, 0, '#2f8cff', 'bus') + topCar(189, 140, 0, ME, v, true) + topCar(240, 74, 0, OTHER) + T(96, 108, '버스전용', 17, BLUE);
    if (type === 'buslane') return topRoad() + S('M212 0v200', BLUE, 7) + T(189, 58, '버스', 15, '#8cc4ff') + T(189, 78, '전용', 15, '#8cc4ff') + topCar(189, 134, 0, ME, v, true) + topCar(241, 62, 0, OTHER);
    if (type === 'lane') return topRoad() + topCar(189, 112, 0, ME, v === 'car' ? 'truck' : v, true) + topCar(241, 52, 0, OTHER) + T(189, 34, '1차로', 15, YEL) + T(241, 150, '2차로', 15, WHITE);
    if (type === 'nosignal' || type === 'solidline') {
      s = topRoad({ solid: type === 'solidline' }) + topCar(188, 42, 0, OTHER) + arrow('M243 192 C243 140 192 130 192 88', 192, 86, 0) + topCar(214, 128, -26, ME, v, true);
      if (type === 'nosignal') s += C(294, 116, 20, '#10151f') + P('M283 116l12 -11v6h10v10h-10v6Z', '#6a6f78') + S('M280 130l28 -28', RED, 5);
      return s;
    }
    if (type === 'overtake') return topRoad() + topCar(189, 96, 0, OTHER) + arrow('M189 192 C242 170 246 150 244 40', 244, 38, 0) + topCar(240, 104, 0, ME, v, true);
    if (type === 'uturn') return topRoad() + topCar(189, 34, 0, OTHER) + topCar(84, 44, 180, OTHER) + arrow('M212 196 V112 C212 62 112 62 112 150', 112, 152, 180) + topCar(160, 84, -90, ME, v, true);
    if (type === 'gridlock') {
      s = R(0, 0, 320, 200, 0, '#9fb39a', '') + R(100, 0, 120, 200, 0, ASPH, '') + R(0, 50, 320, 100, 0, ASPH, '') + S('M160 0v42 M160 158v42 M0 100h92 M228 100h92', YEL, 3);
      return s + topCar(190, 22, 0, OTHER) + topCar(190, 94, 0, ME, v, true) + topCar(60, 126, 90, OTHER) + topCar(278, 74, -90, OTHER) + C(144, 126, 13, '#fff') + T(144, 133, '!', 20, RED);
    }
    if (type === 'parking') {
      s = topRoad() + zebraTop(20) + topCar(243, 108, 0, ME, v, true) + S('M292 52 V76 M286 52h12 M286 76h12', '#fff', 3.5);
      return s + badge(98, 104, 92, o.parkCw > 0 ? o.parkCw.toFixed(1) + 'm' : '횡단보도', YEL) + C(243, 158, 13, '#fff') + T(243, 165, 'P', 19, RED);
    }
    if (type === 'parkok') return topRoad() + topCar(243, 108, 0, OTHER, v) + C(243, 158, 13, '#fff') + T(243, 165, 'P', 19, BLUE);
    if (type === 'speeding') return topRoad() + topCar(213, 112, 0, ME, v, true) + S('M196 154v36 M213 158v42 M230 154v36', '#fff', 4.5) + limitSign(98, 52, o.limit || 50) + badge(98, 122, 100, (o.kmh || '??') + '', RED) + T(98, 158, 'km/h', 14, INK);
    if (type === 'distance') return topRoad() + topCar(213, 54, 0, OTHER) + topCar(213, 128, 0, ME, v, true) + S('M243 86v10 M237 86h12 M237 96h12', YEL, 4) + badge(96, 92, 92, o.gap ? o.gap.toFixed(1) + 'm' : '바짝', YEL) + speedLines(250, 140);
    if (type === 'drunk' || type === 'unsafe') return topRoad() + S('M212 200 C176 176 248 156 212 128 C176 102 248 90 222 62', RED, 5, ' stroke-dasharray="10 8"') + topCar(216, 66, 20, ME, v, true) + T(280, 70, '〰', 26, YEL) + T(150, 150, '〰', 26, YEL);
    if (type === 'nolight') {
      s = topRoad() + R(0, 0, 320, 200, 0, '#05091a', ' opacity=".68"') + P('M70 112 L40 200 L134 200 L100 112 Z', '#fff3b0', ' opacity=".5"') + topCar(85, 82, 180, OTHER);
      return s + topCar(213, 108, 0, '#4a5262', v, true) + C(290, 34, 16, '#f6edc0', '') + C(282, 28, 14, '#2f3a37', '');
    }
    if (type === 'cargo') return topRoad() + topCar(213, 70, 0, ME, 'truck', true) + G('rotate(24 196 148)', R(184, 136, 24, 24, 3, '#d9a55e')) + G('rotate(-18 238 172)', R(227, 161, 22, 22, 3, '#d9a55e')) + S('M200 122v10 M232 126l4 22', '#fff', 3.5) + topCar(189, 196, 0, OTHER);
    if (type === 'sidewalk') {
      s = R(0, 0, 320, 200, 0, ASPH, '') + R(190, 0, 130, 200, 0, '#d8bfa4', '') + R(186, 0, 7, 200, 0, '#f1f1ec', '');
      for (var i = 1; i < 6; i++) s += S('M194 ' + (i * 34) + 'h126', '#b3977b', 2);
      return s + S('M95 0v200', WHITE, 3, ' stroke-dasharray="18 14"') + topCar(228, 124, 0, ME, v, true) + walker(262, 66, 0.62, SHIRT, true) + walker(296, 190, 0.62, SHIRT2, true);
    }
    if (type === 'railroad') {
      s = topRoad();
      s += R(0, 66, 320, 54, 0, '#7a6a58', '');
      for (var j = 0; j < 17; j++) s += R(j * 20 + 4, 68, 8, 50, 1, '#4d4036', '');
      s += S('M0 80h320 M0 106h320', '#cfd6e0', 5) + topCar(213, 90, 0, ME, v, true) + R(163, 136, 108, 10, 3, '#fff');
      for (var q = 0; q < 4; q++) s += R(170 + q * 26, 136, 13, 10, 0, RED, '');
      return s + light(296, 150);
    }
    return null;
  }

  function scene(type, o) {
    var two = o.veh === 'moto' || o.veh === 'bike' || o.veh === 'pm';
    if (o.ped) {
      if (type === 'jaywalk-red') return roadBg(true) + pedSignal(280, false) + walker(160, 180, 1.35, SHIRT2) + ring(160, 118, 48, 74);
      if (type === 'jaywalk') {
        var z = ''; for (var i = 0; i < 4; i++) z += P('M' + (14 + i * 17) + ' 132 h9 l-6 40 h-10 Z', WHITE, '');
        return roadBg(false) + S('M0 150h320', YEL, 3) + z + walker(166, 182, 1.35, SHIRT2) + ring(166, 120, 48, 74) + G('translate(274 142) scale(.55)', topCar(0, 0, -90, OTHER)) + speedLines(296, 130);
      }
      return roadBg(true) + pedSignal(280, true) + walker(160, 180, 1.35, SHIRT2);
    }
    if (type === 'pm' || type === 'motorcycle' || type === 'bicycle') {
      var v = type === 'pm' ? 'pm' : type === 'motorcycle' ? 'moto' : 'bike';
      return sidewalkBg() + walker(266, 174, 0.95, SHIRT2, true) + rider(110, v, { helmet: v === 'moto' || o.helmet }) + speedLines(14, 96) + C(270, 40, 14, '#fff') + T(270, 47, '!', 20, RED);
    }
    if (type === 'pmHelmet') return roadBg(false) + rider(160, 'pm', { helmet: false }) + P('M146 44 C146 16 188 16 188 40', 'none', ' stroke="' + RED + '" stroke-width="4" stroke-dasharray="7 5"') + ring(165, 48, 33);
    if (type === 'pmTwo') return roadBg(false) + rider(160, 'pm', { helmet: false, two: true }) + ring(150, 92, 64, 76);
    if (type === 'bikeCross') return roadBg(true) + pedSignal(284, true) + rider(150, o.veh === 'pm' ? 'pm' : 'bike', { helmet: o.helmet }) + speedLines(40, 92) + ring(155, 100, 82, 84);
    if (type === 'passenger') {
      var s = roadBg(false) + R(14, 34, 292, 124, 16, '#2f9e63') + R(30, 50, 68, 44, 5, '#cfe8ff') + R(224, 50, 66, 44, 5, '#cfe8ff') + R(120, 46, 86, 112, 4, '#1d2431');
      s += walker(166, 156, 1.02, SHIRT2) + P('M206 46 L244 62 L244 172 L206 158 Z', '#cfe8ff') + C(66, 160, 20, '#232834') + C(66, 160, 9, '#c9d1dc') + C(256, 160, 20, '#232834') + C(256, 160, 9, '#c9d1dc');
      return s + ring(176, 104, 62, 66) + speedLines(10, 168);
    }
    if (type === 'litter') {
      var c = roadBg(false) + P('M18 158 L22 120 Q40 108 78 106 L118 56 Q124 48 138 48 L236 48 Q250 48 258 60 L290 106 Q306 112 306 130 L304 158 Z', '#e9edf3') + P('M128 60 L180 60 L180 104 L92 104 Z', '#44506a') + P('M190 60 L234 60 L264 104 L190 104 Z', '#44506a');
      c += limb('M152 104 L152 90', SHIRT, 24) + sideHeadFlip(150, 76) + C(86, 160, 22, '#232834') + C(86, 160, 10, '#c9d1dc') + C(244, 160, 22, '#232834') + C(244, 160, 10, '#c9d1dc');
      c += limb('M150 94 L110 100 L68 84', SHIRT, 10) + C(64, 82, 7, SKIN) + S('M58 78 C38 62 24 74 22 108', '#fff', 3, ' stroke-dasharray="5 6"') + G('rotate(48 24 124)', R(14, 120, 24, 7, 2, '#fff') + R(32, 120, 8, 7, 2, '#ff8a1f', '')) + C(30, 134, 5, YEL, '');
      return c + ring(34, 124, 26);
    }
    if (type === 'phone' || type === 'seatbelt' || type === 'animal' || type === 'tint') return driver(type, o);
    var r = road(type, o); if (r) return r;
    // 눈으로 안 보이는 것(무면허·수배)과 「위반 없음」 — 평범하게 가는 모습
    if (o.parked) return road('parkok', o);
    if (two) return roadBg(false) + rider(160, o.veh, { helmet: o.helmet });
    return driver('normal', o);
  }
  function sideHeadFlip(x, y) { return G('translate(' + (2 * x) + ' 0) scale(-1 1)', sideHead(x, y, false)); }

  function svg(type, o) {
    o = o || {};
    return '<svg class="vpic" viewBox="0 0 320 200" xmlns="http://www.w3.org/2000/svg" data-type="' + type + '" role="img" aria-label="대상의 지금 모습">' + scene(type, o) + '</svg>';
  }
  // 고른 대상(sel)에서 그림에 필요한 것만 뽑는다
  function forSel(sel, type) {
    if (!sel) return '';
    var ped = sel.kind === 'ped', e = ped ? sel.ped : sel.car; if (!e) return '';
    var o = { ped: ped };
    if (!ped) {
      o.veh = e.isMoto ? 'moto' : e.isBike ? 'bike' : e.isPM ? 'pm' : e.isBus ? 'bus' : e.isTruck ? 'truck' : 'car';
      o.mount = !!e.mount; o.parked = e.mode === 'parked'; o.parkCw = e.parkCw; o.gap = e.tgGap;
      o.helmet = o.veh === 'moto' ? true : o.veh === 'pm' ? !!e.pmHelmet : true;
      var sp = e.violation && e.violation.kmh ? e.violation : e._evSpd;
      if (sp) { o.kmh = sp.kmh; o.limit = sp.limit; }
    }
    return svg(type || 'none', o);
  }
  return { svg: svg, forSel: forSel };
})();
