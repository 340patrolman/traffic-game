/* 🗺 실제처럼 근무(v0.10.198) — 유입 조절 나머지 자리: 반포대교 쪽(north) · 백화점 앞(store) · 고속터미널사거리(terminal).
   여기에는 **자리마다 다른 것**만 있다: 차가 가는 길, 신호, 차 대수, 라바콘 자리, 순찰차·경찰관 자리, 세는 값.
   사실(소유자 2026-12-25·26 · data/laws.json show.inflow.field): 어느 차로를 어떻게 막는지, 사선, 정지선 앞 3개, 폭증하면 좌회전 2개 차로 차단.
   그림(실제와 다를 수 있음): 신호 초 · 차 대수 · 라바콘 개수와 간격 · 경찰관과 순찰차 자리 · 우회전 방향 · 막힌 차가 옆 직진 차로로 붙는 것.
   좌표는 js/real-flow.js 와 같다: (x, z) = 동쪽 x m · 남쪽 z m. */
(function () {
  var LW = 3.3;
  function ln(k) { return LW / 2 + LW * k; }
  // 나갈 자리: 건너편 차로들에 몇 대가 더 들어갈 수 있나(이미 교차로를 건너는 차는 뺀다). dir 'E' 동쪽 · 'S' 남쪽
  function exitRoom(F, dir, lanes, from, len, coming) {
    var n = 0; lanes.forEach(function (q) {
      var r = len, go = 0; F.cars.forEach(function (c) { if (c.w.ramp) return; var a = dir === 'E' ? c.x : c.z, b = dir === 'E' ? c.z : c.x, f = dir === 'E' ? c.fx : c.fz; if (f > 0.7 && Math.abs(b - q) < 1.6 && a > from - 2 && c.v < 5) r = Math.min(r, a - c.len / 2 - 0.35 * c.v * c.v); if (coming(c, q)) go++; });
      n += Math.max(0, (r - from) / 6.6 - go); }); return Math.max(0, Math.min(3, n));
  }
  function inBox(c) { return Math.abs(c.x) < 19.5 && Math.abs(c.z) < 19.5 && c.v < 1.5; }
  // ───── 직접 하는 근무의 자리(js/real-site-duty.js) — a = 나아가는 쪽 m · l = 오른쪽 m. 순찰차·경찰관 자리와 역할 나눔은 게임 값 ─────
  var DUTY = {
    north: { f: [0, 1], arm: 'N', name: '반포대교 쪽', sub: '한꺼번에 몰린 좌회전, 천천히 줄지어 보내라', curb: 20.2, lmin: 16.4, from: [-166, 17.85], bay: [-70, 18.95], side: [-84, -58, 20.6, 23.4], path: [-128, -36, 23.0],
      enter: [-101, 1.5], zone: [-104, -29, 0.45, 9.1], guard: [-103, 6.3], rest: [-100, 1.4], o3: [-98.5, 9.2], o3side: -0.55, o3rest: [-62, 1.4], post: [-40, 1.45], face: Math.PI, view: 0, keep: 0.4, top: [-96, 6, -58, 6], intro: [[34, 13, 27], [-172, 11, 3.6], [-2, -3, 0], [-120, 16, 0]],
      busy: function (c, a, l) { return a > -101 && a < -26 && l > 0 && l < 9.6 && c.fz > 0.7; }, mark: 'S', stuck: function (c) { return c.w.arm === 'N' && c.w.turn === 'l' && inBox(c); }, stuckName: '교차로에 갇힌 좌회전 차', rows: [{ name: '삼호가든으로 돌아 나간 차', re: /^N[ln]/ }, { name: '남북으로 곧게 간 차', re: /^(N[234]|S)/ }],
      live: function (s) { return /^green/.test(s.N) && /Left/.test(s.N); },
      text: { cross: '김 순경이 뒤에서 차를 세워요. 그 틈에 들어가요', guard: '김 순경이 뒤에서 차를 세웠어요', lamp: '좌회전 신호', room: '삼호가든 쪽 자리', red: '좌회전 신호를 기다려요', full: '삼호가든 쪽이 찼어요. 손을 들어 세워요!', fullOk: '삼호가든 쪽이 찼어요. 잘 세웠어요', free: '자리가 났어요. 천천히 보내요!', flow: '줄지어 잘 돌아가요. 건너편을 봐요', slow: '좌회전 차를 오래 세웠어요. 자리가 나면 보내 주세요.', good: '좌회전 차가 줄지어 돌아가 교차로가 비었어요.', bad: '갇힌 차가 남았어요. 건너편이 차면 바로 세워 보세요.' } },
    store: { f: [0, -1], arm: 'S', name: '백화점 앞', sub: '직진 차와 우회전 차가 엇갈리지 않게 막아라', curb: 20.4, lmin: 16.7, from: [24, 18.15], bay: [74, 19.15], side: [60, 88, 20.8, 23.6], path: [62, 150, 23.2],
      enter: [30.5, 12.2], zone: [29.5, 92, 10.4, 13.7], guard: [-26.8, 9.9], useHold: true, rest: [-29.5, 18.4], o3: [58.6, 11.0], o3side: 0.75, o3rest: [67.5, 11.1], post: [56, 12.0], face: 0.75, view: Math.PI, keep: 0.9, top: [22, 13, 60, 11], intro: [[128, -6, 27], [6, 9, 3.6], [84, 8, 0], [46, 17, 0]],
      gate: { at: 67.5, l: 11.1, off: 0.9 },   // 덜 몰리면 가로 라바콘 두 개를 걷어 셋째 차로를 연다(소유자 2026-12-31 「3개차로나 2개차로만」) — 걷고 놓는 경찰관은 막은 차로 안쪽에 선다
      busy: function (c, a, l) { return (a > -20 && a < 96 && l > 6.2 && l < 13.9) || (c.w.arm === 'S' && c.w.turn === 's' && a > -20 && a < 178 && l > 6.2 && l < 19.6); }, mark: 'W', stuck: function (c) { return /^[RQ]/.test(c.k) && c.v < 1.2 && c.x > 9.5 && c.x < 17 && c.z > -128 && c.z < 20; }, stuckName: '엇갈려 엉킨 차', rows: [{ name: '삼호가든 쪽에서 우회전해 빠진 차', re: /^R/ }, { name: '서초역 쪽에서 지나간 차', re: /^[SQ]/ }], walkY: function (a, l) { return a < -20 ? (l > 17 ? 0.15 : 0) : l > 20.4 ? 0.15 : 0; },
      live: function (s) { return /^green/.test(s.S); }, hands: ['✋ 2개 차로만', '👉 3개 차로로'],
      text: { cross: '직진 차와 우회전 차가 엇갈리지 않게 막아요. 김 순경이 서초역 쪽을 세운 틈에 들어가요', guard: '두 흐름 사이에 라바콘을 놓아요. 바깥 두 차로는 김 순경이 세웠어요', lamp: '서초역 쪽 신호', room: '직진 앞쪽 자리', red: '삼호가든 쪽 차가 빠지고 있어요. 서초역 쪽 신호를 기다려요', full: '직진 앞이 많이 몰려요. 2개 차로로 줄여요!', shutting: '셋째 차로에 남은 차가 빠지면 라바콘을 놓아요', fullOk: '2개 차로만 보내요. 우회전 차는 제 길로 빠져요', free: '덜 몰려요. 셋째 차로를 열어요!', flow: '3개 차로로 잘 빠져요. 앞을 봐요', slow: '삼호가든 쪽 차가 덜 빠졌어요. 앞이 몰리면 바로 2개 차로로 줄여 보세요.', good: '직진 차와 우회전 차가 엇갈리지 않고 앞 사거리로 빠졌어요.', bad: '엉켜서 선 차가 남았어요. 앞이 몰리면 바로 2개 차로로 줄여 보세요.' } },
    terminal: { f: [0, 1], arm: 'N', name: '고속터미널사거리', sub: '차가 폭증했다, 고가 밑 좌회전 두 차로를 막아라', curb: 23.5, lmin: 19.9, from: [-166, 21.15], bay: [-80, 22.25], side: [-94, -68, 23.9, 26.6], path: [-150, -44, 26.0],
      enter: [-97, 2.1], zone: [-99, -28.6, 1.45, 9.2], late: true, guard: [-97.6, 5.6], rest: [-80, 2.3], o3: [-68.5, 8.8], o3side: -0.55, o3rest: [-58, 4.4], post: [-40, 6.2], face: Math.PI, view: 0, keep: 0.8, top: [-98, 8, -58, 8], intro: [[52, 30, 24], [-172, 15, 3.6], [0, 4, 0], [-120, 20, 0]],
      busy: function (c, a, l) { return a > -152 && a < -24 && l > 0 && l < 9.7 && c.fz > 0.7 && !/^Nm/.test(c.k); }, mark: 'W', stuck: function (c) { return c.w.arm === 'N' && c.w.turn === 's' && Math.abs(c.x) < 21 && Math.abs(c.z) < 14 && c.v < 1.5; }, stuckName: '사거리에 갇힌 차', rows: [{ name: '동서로 지나간 차', re: /^[WE]\d/ }, { name: '반포대교 쪽에서 곧게 간 차', re: /^N[m234]/ }], walkY: function (a, l) { return l > 23.5 ? 0.15 : 0; },
      live: function (s) { return /^green/.test(s.N); },
      text: { cross: '좌회전 줄이 빠지면 고가 밑으로 들어가요', guard: '좌회전 줄이 빠졌어요. 두 차로를 막아요', lamp: '직진 신호', room: '건너편 자리', red: '직진 신호를 기다려요', full: '건너편이 찼어요. 손을 들어 세워요!', fullOk: '건너편이 찼어요. 잘 세웠어요', free: '건너편에 자리가 났어요. 보내요!', flow: '잘 가고 있어요. 건너편을 봐요', slow: '동서로 지나간 차가 줄었어요. 사거리를 비워 두세요.', good: '사거리가 비어 옆 방향 차가 지나갔어요.', bad: '사거리에 갇힌 차가 남았어요. 건너편이 차면 바로 세워 보세요.' } }
  };
  var S = TG.RealSites = {};

  // ───── 반포대교 쪽: 삼호가든으로 가는 좌회전 2개 차로를 양쪽 라바콘으로 살짝 좁혀 서행 ─────
  S.north = {
    jam: 0.76, first: /^Nl/,
    ways: function (W, way, lane, RUN, L) {
      // 라바콘 사이로 지나는 길(안쪽으로 25cm·20cm 비켜) — 라바콘 사이 폭 5.75m
      [-4.9, -7.75].forEach(function (x, k) { var x0 = -4.65 - L * k; W['Nn' + k] = way('N', 'l', [[x0, -RUN], ['L', x0, -106], ['S', x, -90], ['L', x, -20], ['C', 23, lane(3 + k), 1, 0], ['L', RUN, lane(3 + k)]], { ind: [[-RUN, 'L']], v: 12 }); });
      // 길가에 세운 순찰차를 지나서 바깥 차로로 나온다
      W.N4 = way('N', 's', [[-14.55, -RUN], ['L', -14.55, -66], ['S', -17.85, -40], ['L', -17.85, RUN]]);
    },
    cyc: [[11, { W: 'greenLeft' }, 'S'], [3, { W: 'yellowLeft' }, 'S'], [3, { W: 'redLeft' }, 'S'], [3, { W: 'yellow' }, 'S'], [8, { E: 'green' }, 'S'], [3, { E: 'yellow' }, ''], [20, { N: 'greenLeft' }, ''], [3, { N: 'yellowLeft' }, ''], [27, { N: 'green', S: 'green' }, 'WE'], [3, { N: 'yellow', S: 'yellow' }, '']],
    feed: { Nl0: 4.4, Nl1: 4.4, N2: 8, N3: 9, N4: 11, W3: 16, W4: 16, W4b: 40, Wl0: 26, Wl1: 26, Wl2: 34, E0: 8, E1: 8, S0: 9 },
    next: function (k, closed) { return closed >= 4 && (k === 'Nl0' || k === 'Nl1') ? 'Nn' + k[2] : k; },
    reroute: function (c, F, A) { if (F.closed >= 2 && /^Nl/.test(c.k) && c.z < -34 && !c.sh) A.shift(c, 'Nn' + c.k[2], Math.max(8, c.v * 1.6)); },
    cap: function (c, F) { return F.closed >= 4 && c.w.arm === 'N' && c.w.turn === 'l' && c.z > -100 && c.z < -26 ? 3.6 : 99; },
    held: function (c) { return c.w.arm === 'N' && c.w.turn === 'l'; },
    tail: function (c) { return c.w.arm === 'N' && c.w.turn === 'l'; },
    room: function (F) { return exitRoom(F, 'E', [11.55, 14.85], 20.5, 62, function (c, z) { return c.w.arm === 'N' && c.w.turn === 'l' && c.z > -27 && c.x < 24 && Math.abs((/0$/.test(c.k) ? 11.55 : 14.85) - z) < 1; }); },
    cones: function () { var L = [], i, z = [-96, -86, -77.5, -69, -60.5, -52, -43.5, -34]; for (i = 0; i < 8; i++) L.push({ x: i ? -3.45 : -2.7, z: z[i], g: 'me' }); for (i = 0; i < 8; i++) L.push({ x: i ? -9.2 : -9.75, z: z[i], g: 'pal' }); return L; },
    duty: DUTY.north
  };

  // ───── 백화점 앞(v0.10.218 · 소유자 2026-12-31 「서초역쪽에서 오는 차량들을 막고 삼호가든쪽에서 오는 차량들을 우선 소통」) ─────
  //  서초역 쪽 직진 4개 차로 가운데 맨 바깥(넷째)은 늘 막고, 셋째는 몰릴 때 막고 덜 몰리면 연다 → 2개 차로 / 3개 차로. 삼호가든 쪽 우회전은 두 경우 모두 먼저.
  //  라바콘 17개 = 교통섬 앞 비스듬히 6 · 셋째 차로에 가로 3 · 우회전해 나온 차로와 가르는 줄 8. 줄 끝(z -113.5)은 T-Book 영상에서 고가 앞 빗금이 시작하는 자리다. 이 게임 길에는 그 고가와 빗금이 없다(그림)
  S.store = {
    entry: { x0: 18.9, x1: 20.9, x2: 66, h: 0.16, z0: -174, z1: -159 },   // 백화점으로 드나드는 차가 보도를 넘는 자리(v0.10.212) — 전에는 차가 보도에 15cm 잠겼다
    first: /^[RQ]/, gate: [7, 8],
    split: function (c) { if (c.z > -30 || c.z < -178 || c.w.ramp || c.fz > 0) return ''; return c.w.arm === 'E' && c.x < 9.9 ? '우회전 차가 직진 쪽으로' : c.w.arm !== 'E' && c.x > 9.9 ? '직진 차가 우회전 쪽으로' : ''; },   // 막는 목적(소유자 2026-12-31 「직진차량과 우회전 차량 크로스 되는걸 막는거야」): x 9.9m 줄을 아무도 건너지 않는다
    ways: function (W, way, lane, RUN) {
      delete W.S3; delete W.Er; var IN = [['C', 33, -170, 1, 0], ['L', 60, -170]], END = [['L', lane(2), -RUN]], SG = { ind: [[-RUN, 'R']] };
      W.Qa = way('S', 's', [[lane(3), RUN], ['L', lane(3), -30], ['S', lane(4), -62], ['L', lane(4), -122], ['S', lane(5), -148], ['L', lane(5), -156]].concat(IN), SG);
      W.Qb = way('S', 's', [[lane(3), RUN], ['L', lane(3), -34], ['S', lane(4), -66], ['L', lane(4), -96], ['S', lane(5), -126], ['L', lane(5), -156]].concat(IN), SG);
      W.Qm = way('S', 's', [[lane(3), RUN], ['L', lane(3), 24], ['S', lane(2), -14]].concat(END), SG);        // 정지선 앞에 이미 줄 선 차: 교차로에서 셋째 차로로 붙어 곧게 나간다
      W.Qn = way('S', 's', [[lane(3), RUN], ['L', lane(3), 128], ['S', lane(2), 88]].concat(END), SG);        // 뒤에 오는 차: 정지선 한참 앞에서 셋째 차로로 옮긴다
      W.R = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 14.85, -57, 0, -1], ['L', 14.85, -70], ['S', lane(2), -112], ['L', lane(2), -RUN]], { v: 11, ind: [[-RUN, 'R']] });
      W.Rd = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 14.85, -57, 0, -1], ['L', 14.85, -98], ['S', lane(5), -134], ['L', lane(5), -156]].concat(IN), { v: 11, ind: [[-RUN, 'R']] });   // 막은 뒤 백화점으로 가는 차: 삼호가든 쪽에서 우회전해 와서 오른쪽으로만 붙는다 → 직진 차와 엇갈리지 않는다
      W.Wl2n = way('W', 'l', [[-RUN, lane(4)], ['L', -108, lane(4)], ['S', -56, lane(2)], ['L', -22, lane(2)], ['C', lane(2), -20, 0, -1], ['L', lane(2), -24], ['S', lane(1), -52], ['L', lane(1), -RUN]], { ind: [[-RUN, 'L']], v: 12 });   // 이수교차로 쪽 좌회전 셋째 줄: 셋째 차로가 막히니 돌아 나와 둘째 차로로 붙는다(그림)
      W.Rn = way('E', 'r', [[RUN, -18.15], ['L', 54, -18.15], ['C', 14.85, -57, 0, -1], ['L', 14.85, -RUN]], { v: 11, ind: [[-RUN, 'R']] });
    },
    cyc: [[14, { W: 'greenLeft' }, 'S'], [3, { W: 'yellowLeft' }, 'S'], [4, { W: 'redLeft' }, 'S'], [3, { W: 'yellow' }, 'S'], [12, { E: 'green' }, 'S'], [3, { E: 'yellow' }, ''], [6, { N: 'greenLeft' }, ''], [3, { N: 'yellowLeft' }, ''], [30, { N: 'green', S: 'green' }, 'WE'], [3, { N: 'yellow', S: 'yellow' }, '']],
    feed: { Qa: 5.4, Qb: 5.4, R: 4.2, N2: 14, N3: 16, N4: 20, S0: 12, S1: 12, S2: 13, W3: 14, W4: 15, W4b: 30, Wl0: 24, Wl1: 24, Wl2: 34, S3: 1e9, Er: 1e9 },
    next: function (k, closed) { return closed >= 1 ? (k === 'R' ? ((this.nR = (this.nR || 0) + 1) % 3 ? 'Rn' : 'Rd') : k === 'Qa' || k === 'Qb' ? 'Qn' : k === 'Wl2' ? 'Wl2n' : k) : k; },
    reroute: function (c, F, A) { if (F.closed < 1 || c.sh) return; if (c.k === 'R' && c.z > -64) A.swap(c, 'Rn'); else if (c.k === 'Wl2' && c.z > -17) A.swap(c, 'Wl2n'); else if (c.k === 'Qa' || c.k === 'Qb') { if (c.z > 132) A.swap(c, 'Qn'); else if (c.z > 27) A.swap(c, 'Qm'); } },
    cap: function (c, F) {
      // 막은 뒤: 앞 사거리로 가는 직진 줄이 밀렸다 풀렸다 한다(그림) — 셋째 차로까지 열면 그만큼 더 밀린다
      if (F.closed >= 1 && c.w.arm !== 'E' && !/^Q[ab]/.test(c.k)) return c.x < 9.9 && c.x > 0 && c.fz < -0.7 && c.z < -140 && ((F.clock + 96) % 162) < 77 ? 0.3 : 99;
      return (c.k[0] === 'Q' || c.k === 'Rd') && c.x > 9.9 && c.z < (F.closed ? -138 : -122) ? (F.closed ? 3.6 : 0.9) : 99;
    },
    held: function (c) { return c.k[0] === 'Q' || c.k === 'S2'; },
    tail: function (c) { return c.w.arm === 'S'; },
    room: function (F) { var n = 0; F.cars.forEach(function (c) { if (c.z < -20 && c.z > -150 && c.x > 0 && c.x < 9.9 && c.v < 5 && c.fz < -0.5) n++; }); return Math.max(0, Math.min(3, (9 - n) / 2)); },
    trap: function (i, q, c, F) { if (F && F.closed >= 17 && (i === 7 || i === 8)) return c.x > 6 && c.x < 13.9 && c.fz < 0 && c.z < 27.5 && c.z > -26 && c.w.arm !== 'E';   // 셋째 차로를 다시 막을 때는 교차로 안만 비면 된다. 라바콘 뒤에 남은 차는 그 자리에서 기다린다
      return (c.w.arm === 'S' && c.w.turn === 's' && c.x > 6.4 && c.x < 19.5 && c.z < 27.5 && c.z > (c.x < 13.9 ? -120 : -178)) || (c.k === 'R' && c.z < -64 && c.z > -114) || (c.k === 'Wl2' && c.z < -16 && c.z > -66) || (c.k === 'Wl2n' && c.x > 5.9 && c.z < 0 && c.z > -56); },
    cones: function () { var L = [], i; for (i = 0; i < 6; i++) L.push({ x: 13.0 - 2.9 * i / 5, z: -31 - 26.4 * i / 5, g: 'me' }); [[9.95, -60.6], [8.45, -62.2], [6.98, -63]].forEach(function (q) { L.push({ x: q[0], z: q[1], g: 'pal' }); }); for (i = 0; i < 8; i++) L.push({ x: 9.9, z: -65.4 - 6.87 * i, g: 'pal' }); return L; },
    duty: DUTY.store
  };

  // ───── 고속터미널사거리: 차량이 폭증하면 고가 밑 좌회전 1·2차로를 막는다. 막힌 차는 옆 직진 차로로 붙는다(그림) ─────
  S.terminal = {
    stage: 'gt', only: true, stops: { W: 38, E: 38 }, deck: 7.54, jam: 0.5, first: /^[NWES]/,
    legs: { W: { ax: 'z', at: -34, lo: -15.4, hi: 15.4, len: 27.6, curb: 13.9 } },
    ways: function (W, way, lane, RUN, L) {
      var k, x; for (k = 0; k < 2; k++) {
        x = -4.65 - L * k; W['Nl' + k] = way('N', 'l', [[x, -RUN], ['L', x, -18], ['C', 25, lane(k), 1, 0], ['L', RUN, lane(k)]], { ind: [[-RUN, 'L']], v: 12 });
        W['Nm' + k] = way('N', 's', [[x, -RUN], ['L', x, -150 + k * 14], ['S', -11.25, -112 + k * 14], ['L', -11.25, RUN]]);
      }
      for (k = 2; k < 5; k++) W['N' + k] = way('N', 's', [[-4.65 - L * k, -RUN], ['L', -4.65 - L * k, RUN]]);
      // 우회전: 길 오른쪽 끝에 세운 순찰차를 지나서 끝 차로로 붙는다
      W.Nr = way('N', 'r', [[-17.85, -RUN], ['L', -17.85, -64], ['S', -21.15, -44], ['L', -21.15, -29], ['C', -38, -11.55, -1, 0], ['L', -RUN, -11.55]], { v: 11, ind: [[-RUN, 'R']] });
      for (k = 1; k < 3; k++) { W['W' + k] = way('W', 's', [[-RUN, lane(k)], ['L', RUN, lane(k)]]); W['E' + k] = way('E', 's', [[RUN, -lane(k)], ['L', -RUN, -lane(k)]]); }
      for (k = 2; k < 4; k++) W['S' + k] = way('S', 's', [[4.65 + L * k, RUN], ['L', 4.65 + L * k, -RUN]]);
      [1.75, 5.25].forEach(function (q, i) { W['Dn' + i] = way('U', 's', [[-q, -RUN], ['L', -q, RUN]], { ramp: true, v: 15 }); W['Ds' + i] = way('U', 's', [[q, RUN], ['L', q, -RUN]], { ramp: true, v: 15 }); });
    },
    cyc: [[27, { N: 'greenLeft' }, 'W'], [3, { N: 'yellowLeft' }, 'W'], [16, { S: 'green' }, 'W'], [3, { S: 'yellow' }, ''], [24, { W: 'green', E: 'green' }, ''], [3, { W: 'yellow', E: 'yellow' }, '']],
    feed: { Nl0: 4.2, Nl1: 4.2, N2: 4.6, N3: 4.6, N4: 5.4, Nr: 14, W1: 8, W2: 8, E1: 8.5, E2: 8.5, S2: 14, S3: 15, Dn0: 12, Dn1: 14, Ds0: 12, Ds1: 14 }, quota: { N: 42, U: 6 },
    next: function (k, closed) { return closed >= 1 && (k === 'Nl0' || k === 'Nl1') ? 'Nm' + k[2] : k; },
    reroute: function (c, F, A) { if ((c.k === 'Nl0' && c.z < -153) || (c.k === 'Nl1' && c.z < -139)) A.swap(c, 'Nm' + c.k[2]); },
    // 남쪽(서울성모병원사거리 쪽)이 밀려 있다: 앞 신호에 걸려 섰다 풀렸다 한다
    cap: function (c, F) {
      // 막힌 차로에서 옆 직진 차로로 붙으려고 선 차에게 두 대에 한 대꼴로 자리를 내준다(지퍼)
      if (c.k === 'N2' && F.closed && c.id % 2 && c.z > -176 && c.z < -108 && F.cars.some(function (m) { return /^Nm/.test(m.k) && m.x > -10.6 && m.v < 1.2 && m.z > (m.k === 'Nm0' ? -166 : -152) && m.z - c.z > 1.5 && m.z - c.z < 13; })) return 0.25;
      if (c.w.ramp || c.fz < 0.7 || c.z < 34) return 99; var q = (F.clock + 6) % 38; return q < 30 ? (c.z > 46 ? 0.12 : 1.0) : 7; },
    held: function (c) { return c.w.arm === 'N' && c.w.turn === 's'; },
    tail: function (c) { return c.w.arm === 'N' && c.w.turn === 's'; },
    // 세 차로 가운데 가장 찬 차로를 본다(한 차로만 차도 그 차로로 들어간 차가 사거리에 갇힌다)
    room: function (F) { return Math.min.apply(null, [-11.25, -14.55, -17.85].map(function (q) { return exitRoom(F, 'S', [q], 15, 58, function (c, x) { return c.w.arm === 'N' && c.w.turn === 's' && c.z > -27 && c.z < 18 && Math.abs(c.x - x) < 1.8; }); })); },
    trap: function (i, q, c) { return c.w.arm === 'N' && c.x > -9.4 && c.x < -3 && c.z > -100 && c.z < q.z + 2; },
    cones: function () { var L = [], i; for (i = 0; i < 4; i++) L.push({ x: -3.3 - 6.2 * i / 3, z: -92 + 22 * i / 3, g: 'me' }); [[-9.5, -31.8], [-8.9, -29.7], [-6.4, -29.7], [-3.9, -29.7]].forEach(function (q) { L.push({ x: q[0], z: q[1], g: 'me' }); }); for (i = 0; i < 7; i++) L.push({ x: -9.6, z: -65 + 4.9 * i, g: 'pal' }); L.push({ x: -6.3, z: -64, g: 'pal' }, { x: -6.3, z: -52, g: 'pal' }); return L; },
    duty: DUTY.terminal
  };
})();
