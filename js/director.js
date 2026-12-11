// 🎬 사건 감독(ROADMAP A-P2 · 완성도 지시서 P2) — 순찰 근무에 **빈 시간이 20초를 넘지 않게** 한다.
//  기준선(v0.10.6): 빈 시간 최대 31~61초. 한가한 순간이 길면 「할 일이 없는 게임」이 된다.
//  방법은 **진짜 위반을 눈앞에 놓는 것**이다 — 사건을 지어내 알림만 띄우지 않는다.
//   · 한가함이 IDLE 초(+흔들림)를 넘으면 내 앞 35~50m, **내 차로가 아닌 차로**에 습관이 있는 차(휴대전화·음주 비틀)를 하나 낸다.
//   · 기록(「위반 의심」)은 교통 AI 의 평소 목격 규칙이 한다 — 감독은 차를 놓기만 한다.
//   · 정차 유도·추격·112 출동·하차 중처럼 **맡은 일이 있으면 한가한 것이 아니다**(4초마다 계측에 'busy' 를 남긴다).
//  켜지 않는 때: 순찰 근무가 아닐 때 · 🧪 시뮬레이션 · 첫 출근. 연결로·고속도로 위는 v0.10.160 부터 placeLink(같은 연결로 앞).
//  숫자(IDLE·거리)는 **게임 설계값**이다.
TG.Director = function (game) {
  var self = this, lastT = 0, busyT = 0, wasBusy = false, jit = 0, pending = null, pendT = 0, nth = 0;
  this.IDLE = 10;          // 이만큼 한가하면 사건을 놓는다(흔들림 0~3초를 더한다 — 판정까지 목격 시간 2~5초가 더 걸린다)
  this.log = [];
  // 감독이 놓는 것은 **멀리서도 곧 보이는** 위반만(휴대전화·음주 비틀·과속). 안전띠·선팅은 18~22m 안에서만 보여 한가함을 못 줄인다 — 평소 교통에 섞여 나온다.
  var POOL = [{ type: 'sedan', trait: 'phone' }, { type: 'hatch', trait: 'speeder' }, { type: 'suv', trait: 'phone' }, { type: 'sedan', trait: 'drunk' }];
  // 🗺 디지털 트윈(v0.10.36 · 소유자 「교통사고 관련해서 해당 종목이나 관련 내용이 많은 곳에서 해당 단속을 할 수 있게」):
  //   가까운 교차로의 **실제 TAAS 사고 경위 상위**를 보고 그 위반을 하는 차를 먼저 놓는다. 경위 이름 → 습관(게임에서 보이는 모습)
  // 신호위반·보행자보호 성향은 적색·횡단 때에야 드러나 한가함을 못 채운다 — 평소 교통(violator·pedViolator)에 맡기고 감독은 곧 보이는 것만 놓는다
  var LAW_TRAIT = { '안전거리미확보': { type: 'sedan', trait: 'tailgate', lead: true },
                    '안전운전불이행': { type: 'hatch', trait: 'phone' }, '교차로운행방법위반': { type: 'sedan', trait: 'speeder' } };
  var told = {};   // 한 근무에 교차로마다 한 번만 알려 준다
  function localPick() {
    var P = game.player, city = game.city, L = game.layers;
    if (!P || !city || !L || !L.nodeViolations || !city.nearestNode) return null;
    var nd = city.nearestNode(P.pos.x, P.pos.z), info = nd ? L.nodeViolations(nd.i, nd.j) : null;
    // 🛣 v0.10.134 교차로 사이 단일로 위면 그 구간의 실제 사고 경위(seg-risk · 칸마다 주 위반 건수 합 · 근사)를 먼저 쓴다
    var SG = game.segRisk && game.segRisk.at ? game.segRisk.at(city, P.pos.x, P.pos.z) : null;
    if (SG && SG.viol && SG.viol.length) {
      var cs = SG.viol.filter(function (v) { return LAW_TRAIT[v[0]]; });
      if (cs.length) info = { name: SG.road + ' ' + SG.from + '↔' + SG.to + ' 구간', years: '2016~2025', violations: cs, key: 'seg:' + SG.id };
    }
    if (!info || !info.violations.length) return null;
    var cand = info.violations.filter(function (v) { return LAW_TRAIT[v[0]]; });
    if (!cand.length) return null;
    var tot = cand.reduce(function (s, v) { return s + v[1]; }, 0), r = Math.random() * tot, pick = cand[0];
    for (var i = 0; i < cand.length; i++) { r -= cand[i][1]; if (r <= 0) { pick = cand[i]; break; } }
    var key = info.key || (nd.i + ',' + nd.j);
    if (!told[key] && game.hud && game.hud.hint) {
      told[key] = true;
      game.hud.hint('📊 ' + info.name + ' — 실제 사고 경위(' + info.years + ') ' + cand.slice(0, 2).map(function (v) { return v[0] + ' ' + v[1] + '건'; }).join(' · ') + ' — 그 위반부터 본다');
    }
    return LAW_TRAIT[pick[0]];
  }
  function now() { return game.traffic ? game.traffic.time : 0; }
  function sim() { return !!(TG.mode && TG.mode.sim); }
  this.bias = null;        // 📖 캠페인 장이 고른다: 'drunk'(8월) · 'pm'(10월) — reset 이 지운다
  var BIAS = { drunk: [{ type: 'sedan', trait: 'drunk' }, { type: 'suv', trait: 'drunk' }, { type: 'hatch', trait: 'phone' }],
               pm: [{ type: 'pm', trait: null, pmHelmet: false }, { type: 'pm', trait: null, pmHelmet: false }, { type: 'sedan', trait: 'phone' }] };
  this.reset = function () { told = {}; self.bias = null; lastT = now(); busyT = 0; jit = Math.random() * 3; pending = null; pendT = 0; nth = 0; wasBusy = false; self.log = []; };
  // 계측이 사건을 적을 때마다 부른다(metrics.ev) — 사건이 났으면 한가함은 0 부터
  this.mark = function () { lastT = now(); if (pending && pending.violation && pending.violation.seen) pending = null; };
  this.idle = function () { return now() - lastT; };
  function busy() {
    var E = game.enforcement;
    if (E && E.state && E.state !== 'idle') return true;
    if (game.chase && game.chase.car) return true;
    if (game.dispatch && game.dispatch.active) return true;
    if (game.afoot || (game.drunkProc && game.drunkProc.isOpen && game.drunkProc.isOpen())) return true;
    if (game.stopcam && game.stopcam.active && game.stopcam.active()) return true;
    return false;
  }
  function place() {
    var P = game.player, city = game.city, tr = game.traffic;
    if (!P || !city || !tr) return null;
    var fr = city.frameAt(P.pos.x, P.pos.z, P.heading);
    if (fr && fr.kind === 'link') return placeLink(fr);
    if (!fr) return null;
    var d = TG.headingToDir(P.heading), f = TG.DIR_VEC[d], r = [-f[1], f[0]];
    var hf = Math.sin(P.heading) * f[0] + Math.cos(P.heading) * f[1];
    if (hf < 0.9) return null;                                         // 도로와 나란히 달릴 때만
    var axis = (d === 0 || d === 2) ? 'v' : 'h';
    var idx = axis === 'v' ? city.nearestIdx(city.xs, P.pos.x) : city.nearestIdx(city.zs, P.pos.z);
    var n = city.lanesOf(axis, idx);
    var myLane = city.laneIndexAt ? city.laneIndexAt(axis, idx, fr.lateral) : 0;
    var lane = n > 1 ? (myLane === 0 ? 1 : myLane - 1) : 0;
    if (n <= 1) return null;                                           // 차로가 하나뿐이면 내 앞을 막는다
    var la = city.laneOff(axis, idx, lane);
    // ⑳ 다섯 번에 한 번은 앞 교차로 횡단보도 옆 불법 주정차(서 있어서 곧 보인다) · ⑮ 한 번은 1차로 유턴 차(앞 교차로에서 돌아 내 쪽으로 온다)
    if (!self.bias && nth % 5 === 4 && tr.spawnParked) { var pk = tr.spawnParked({ d: d, maxD: 110 }); if (pk) { pk.directed = true; nth++; return pk; } }
    if (!self.bias && nth % 5 === 2 && myLane !== 0) {
      for (var ui = 0; ui < 3; ui++) {
        var ua = 30 + ui * 6, ux = (axis === 'v' ? city.xs[idx] : P.pos.x + f[0] * ua) + r[0] * city.laneOff(axis, idx, 0), uz = (axis === 'v' ? P.pos.z + f[1] * ua : city.zs[idx]) + r[1] * city.laneOff(axis, idx, 0);
        if (city.nearIntersectionZone(ux, uz)) continue;
        var und = city.nodeAhead(ux, uz, (d + 2) % 4); if (!und) continue;
        var uc = tr.spawn({ at: { x: ux, z: uz, d: d, node: und }, laneIdx: 0, v: Math.max(5, Math.abs(P.vF || 0) + 1), type: 'sedan', trait: 'uturn', violator: false });
        if (uc) { uc.directed = true; nth++; return uc; }
      }
    }
    var pool = (self.bias && BIAS[self.bias]) || POOL, pick = pool[nth % pool.length];
    if (!self.bias && nth % 3 !== 2) { var lp = localPick(); if (lp && !(lp.lane0 && myLane === 0) && !(lp.lead && Math.abs(P.vF || 0) < 5)) pick = lp; }   // 셋 중 둘은 그 교차로의 실제 사고 경위대로, 하나는 섞는다
    if (pick.trait === 'speeder' && !(P.spec && P.spec.speedRadar)) pick = POOL[0];   // 📡 속도측정 장비가 없으면 과속 차는 놓지 않는다(단속할 수 없다)
    // 과속 차는 **뒤에서 달려와 옆 차로로 지나간다**(v0.10.39) — 앞에 느리게 놓으면 빨라지는 동안 시야 밖으로 멀어져 목격이 안 됐다(트윈 검증)
    var SPD = pick.trait === 'speeder', spots = SPD ? [-26, -33, -40] : [34, 40, 46];   // 목격 거리 55m 안쪽 — 52m 에 놓으면 내가 서자마자 벗어났다(v0.10.42 실측)
    // 앞에 놓는 차는 **내 속도보다 조금 빠르게만** 간다(v0.10.42) — 보통 순항 속도로 달려 나가면 목격(55m · 2초) 전에 멀어져
    //  놓친 것으로 처리돼 다시 놓았다(트윈 검증 22~24초). 휴대전화를 보는 운전자가 느리게 가는 것은 실제와도 맞다.
    var pvS = TG.clamp(Math.abs(P.vF || 0) + 0.5, 3.5, 12);
    for (var si = 0; si < spots.length; si++) {
      var ahead = spots[si], ax = P.pos.x + f[0] * ahead, az = P.pos.z + f[1] * ahead;
      if (city.nearIntersectionZone(ax, az)) continue;                  // 교차로 부근에는 놓지 않는다
      var cx = axis === 'v' ? city.xs[idx] : ax, cz = axis === 'v' ? az : city.zs[idx];
      var x = cx + r[0] * la, z = cz + r[1] * la;
      var nd = city.nodeAhead(x, z, (d + 2) % 4);                      // spawn 의 at.node 는 뒤쪽 교차로
      if (!nd) continue;
      var useLane = pick.lane0 ? 0 : lane;
      if (useLane !== lane) { var la0 = city.laneOff(axis, idx, useLane); x = cx + r[0] * la0; z = cz + r[1] * la0; }
      if (pick.lead) tr.spawn({ at: { x: x + f[0] * 14, z: z + f[1] * 14, d: d, node: nd }, laneIdx: useLane, v: 7.5, cruise: 7.5, straight: true, type: 'hatch', trait: null, violator: false });   // 느린 앞차 — 붙거나(안전거리) 넘어 앞지를(중앙선) 까닭
      var car = tr.spawn({ at: { x: x, z: z, d: d, node: nd }, laneIdx: useLane, v: SPD ? 21 : pick.lead ? Math.max(5, Math.min(9, Math.abs(P.vF || 0) * 0.7)) : pvS, cruise: (SPD || pick.lead) ? undefined : pvS, straight: true, type: pick.type, trait: pick.trait, pmHelmet: pick.pmHelmet, violator: !!pick.violator, pedViolator: pick.pedViolator });
      if (car) { car.directed = true; car.traitT = 6; car.drunkSeen = 2.5; car.pmT = 1.5; nth++; return car; }   // 목격 시간을 조금 앞당긴다(휴대전화 8초·음주 5초 → 2~3초)
    }
    return null;
  }
  // 🛣 v0.10.160 연결로·고속도로 위(종전엔 격자 도로에서만 놓았다 — 서초구 1:1 지도는 연결로가 27km 라 그 위에서는 사건이 끊겼다).
  //  같은 연결로·같은 방향으로 내 앞 34~46m 에 휴대전화·음주 비틀 차를 놓는다. 여러 차로면 내 차로 옆 차로, 한 차로면 같은 차로(내 속도보다 조금 빠르게 가니 막지 않는다).
  //  과속 습관은 놓지 않는다 — 목격 문턱이 「제한 + 20」이라 시내 과속 습관 속도로는 고속도로에서 안 잡힌다. 꼬리물기·유턴·불법 주정차는 격자 도로 장면이다.
  var LINK_POOL = [{ type: 'sedan', trait: 'phone' }, { type: 'suv', trait: 'phone' }, { type: 'sedan', trait: 'drunk' }];
  function placeLink(fr) {
    var P = game.player, tr = game.traffic, L = fr.link; if (!P || !tr || !L || !L.pts || !L.N || fr.i == null) return null;
    if (fr.onRoad === false) return null;
    var pool = (self.bias === 'drunk' && BIAS.drunk) || LINK_POOL, pick = pool[nth % pool.length];
    if (fr.oneLane && pick.trait !== 'phone') pick = LINK_POOL[0];   // 독립 검수: 한 차로에서는 내 차로 앞이다 — 음주 비틀 차는 목표 속도가 0.54~1.10배로 흔들려 뒤에서 들이받기 쉽다 → 휴대전화 차만   // 🛴 PM 은 연결로(고속도로등)에 놓지 않는다(도로교통법 제63조) — 「pm」 장도 연결로에서는 기본 묶음
    var st = fr.dirA ? 1 : -1; if (!L.pts[fr.i]) return null;
    var hw = L.kind === 'highway', lane;
    if (!fr.oneLane && hw) { var HL = TG.CONFIG && TG.CONFIG.HW_LANES || [2, 5.5, 9, 12.5], my = 0, bd = 1e9; HL.forEach(function (o, k) { var dd = Math.abs(o - fr.lateral); if (dd < bd) { bd = dd; my = k; } }); lane = my <= 1 ? my + 1 : my - 1; if (lane === 0 && fr.busLane) lane = 2; }
    var v = Math.max(8, Math.abs(P.vF || 0) + 0.5);   // 목격될 때까지 이 속도(traffic.js dirLink) · 목격 뒤에는 그 길 보통 속도
    for (var want = 34; want <= 46; want += 6) {
      var j = fr.i, n = 0, acc = 0, pa = L.P(j);   // 독립 검수: 닫힌 고리는 이음매에서 s 가 0 으로 돌아가 거리 차가 틀렸다 → 점 사이 거리를 더해 잰다
      while (n++ < L.N && acc < want) { j += st; if (L.closed) j = (j + L.N) % L.N; else if (j < 2 || j > L.N - 3) break; var pb = L.P(j); acc += Math.hypot(pb.x - pa.x, pb.z - pa.z); pa = pb; }
      if (!L.closed && (j < 2 || j > L.N - 3)) return null;
      var car = tr.spawn({ atLink: { link: L, i: j, dirA: !!fr.dirA }, lane: lane, v: v, cruise: v, straight: true, type: pick.type, trait: pick.trait, violator: false });
      if (car) { car.directed = true; car.dirLink = true; car.traitT = 6; car.drunkSeen = 2.5; nth++; return car; }
    }
    return null;
  }
  this.update = function (dt) {
    if (game.directorOff || !(game.mode === 'patrol' || game.mode === 'open') || game.state !== 'play' || sim() || (game.first && game.first.on && game.first.on())) { lastT = now(); return; }   // 검사 모드는 기본으로 끈다(다른 검사에 차가 끼어들지 않게)
    if (busy()) {
      busyT += dt; lastT = now(); wasBusy = true;
      if (busyT >= 4) { busyT = 0; if (game.metrics) game.metrics.ev('busy'); }
      return;
    }
    busyT = 0;
    // 맡은 일이 막 끝났다 — 끝난 순간을 계측에 남긴다(4초 간격 표시만 있으면 빈 시간이 그만큼 길게 잡힌다)
    if (wasBusy) { wasBusy = false; if (game.metrics) game.metrics.ev('busy'); }
    // 놓은 차가 아직 기록되지 않았으면 조금 기다린다(목격 규칙이 2~5초 걸린다)
    if (pending) {
      pendT += dt;
      if (pending.violation && pending.violation.seen) { pending = null; return; }
      if (pendT < 9 && game.traffic.cars.indexOf(pending) >= 0) return;
      if (pending) pending.dirLink = false;                             // 연결로에 놓은 차는 이제 그 길 보통 속도로(독립 검수)
      pending = null;                                                   // 놓쳤다 — 다음 기회에 다시 놓는다
    }
    if (self.idle() < self.IDLE + jit) return;
    var car = place();
    if (car) { pending = car; pendT = 0; jit = Math.random() * 3; self.log.push([+now().toFixed(1), car.trait]); }
    else lastT = now() - self.IDLE - jit + 2;                          // 자리가 없으면 2초 뒤 다시 본다
  };
};
