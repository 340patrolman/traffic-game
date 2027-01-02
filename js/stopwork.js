// 👮 하차 단속(v0.10.214) — 세운 차까지 **걸어가서** 현장 순서대로 한다.
//  소유자 2026-12-29 「단속 시뮬레이션 하차후 단속시 방법을 이상하게 조치를 하고 있음 … 모두 현실적으로 바꿔주고」
//  전에는 순찰차 문 옆에 선 채 2초가 지나면 「고지 완료」가 떴다(2026-09-16 「그냥 진행만 되게」) — 걷지도, 운전자를 보지도 않았다.
//  순서와 문장은 data/laws.json netdemo.enforce(= T-Book v26.00 「단속 정차」 문장 · 법 조문)에서만 읽는다. g 표시가 있는 말은 게임이 만든 예시다.
//  손이 갈 일은 없다: 저절로 진행되고, 「다음 ▶」을 누르면 넘어가며, 스틱을 밀면 직접 걷는다(그냥 진행만 되게 하라는 앞의 말씀은 그대로 지킨다).
//  게임이 정한 것(사실이 아니다): 서는 자리까지의 거리 · 걷는 길 · 말하는 시간 · 손동작의 모양 · 카메라.
TG.StopWork = function (game) {
  var self = this, S = null, el = null, tmpV = new THREE.Vector3(), tmpQ = new THREE.Vector3(), dead = null;
  var SHOW = ['approach', 'salute', 'reason', 'listen', 'license', 'check', 'ticket', 'pay', 'depart', 'back'];
  var NAME = { approach: '다가가기', salute: '인사', reason: '위반 알리기', listen: '말 듣기', license: '면허증', check: '조회', ticket: '통고서', pay: '납부 안내', depart: '보내기', back: '순찰차로' };
  this.active = false;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function nd() { var L = game.laws && game.laws.netdemo && game.laws.netdemo.enforce; return L ? L.steps : []; }
  function stepOf(id) { var L = nd(); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function lawOf(id) { var L = game.laws && game.laws.violations || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function article(v) { return v && v.law && v.law.verified && v.law.article ? v.law.article.split(/[(·]/)[0].trim() : ''; }
  // 차 기준 좌표(앞 a · 오른쪽 r) → 세계 좌표
  function at(o, a, r) { var s = Math.sin(o.heading), c = Math.cos(o.heading); return { x: o.pos.x + s * a - c * r, z: o.pos.z + c * a + s * r }; }
  function rel(o, p) { var s = Math.sin(o.heading), c = Math.cos(o.heading), dx = p.x - o.pos.x, dz = p.z - o.pos.z; return { a: dx * s + dz * c, r: -dx * c + dz * s }; }
  function eyeZ(car) { if (car.isBus) return car.len / 2 - 1.5;   // 버스는 앞문 옆
    var T = TG.vehmesh.TYPES[car.type]; if (!T) return car.len * 0.1; try { return clamp(TG.vehmesh.layout(T).eye.z, -0.4, car.len / 2 - 0.9); } catch (e) { return car.len * 0.1; } }

  // 보도 쪽 앞창만 내린 유리 — 다른 창은 그대로 둔다(차종마다 한 번 만들어 같이 쓴다)
  var opened = {};
  function openGlass(type) {
    if (opened[type]) return opened[type];
    var src = TG.vehmesh.glass(type), T = TG.vehmesh.TYPES[type], e = TG.vehmesh.layout(T).eye.z, g = src.clone(), P = g.attributes.position, ix = g.index ? g.index.array : null, n = ix ? ix.length : P.count, out = [];
    for (var i = 0; i < n; i += 3) {
      var a = ix ? ix[i] : i, b = ix ? ix[i + 1] : i + 1, c = ix ? ix[i + 2] : i + 2, x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3, z = (P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3;
      var ux = P.getY(b) - P.getY(a), uz = P.getZ(b) - P.getZ(a), vx = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a), wx = P.getX(b) - P.getX(a), wv = P.getX(c) - P.getX(a);
      var nx = Math.abs(ux * vz - uz * vx), ny = Math.abs(uz * wv - wx * vz), nz = Math.abs(wx * vx - ux * wv);   // 옆을 보는 면만(앞유리는 남긴다)
      if (x < -T.w * 0.22 && nx > nz * 1.2 && nx > ny * 0.6 && z > e - 0.42) continue;
      out.push(a, b, c);
    }
    g.setIndex(out); return (opened[type] = g);
  }

  // ---------- 시작 ----------
  this.start = function (car) { self.told = 0;
    if (game.walker && car && Math.hypot(game.walker.pos.x - car.pos.x, game.walker.pos.z - car.pos.z) > 32) { game.hud.setTarget('세운 차까지 걸어가세요'); return true; }   // 멀리서 내렸으면 가까이 걸어온 뒤에 시작한다
    var w = game.walker, pl = game.player; if (self.active || !w || !pl || !car || !nd().length || (TG.mode && TG.mode.sim)) return false;
    var v = car.violation && car.violation.type, L = lawOf(v), ez = eyeZ(car), wl = game.traffic.wallRight ? game.traffic.wallRight(car.pos, car.heading, car.y || 0, 3, 3) : 99, side = Math.max(car.wid / 2 + 0.34, Math.min(car.wid / 2 + 0.62, wl - 0.32)), pr = rel(car, at(pl, pl.len * 0.30, pl.wid / 2 + 0.95));
    var lane = Math.max(side, Math.min(Math.max(pr.r, car.wid / 2 + 1.0), wl - 0.32));   // 두 차의 보도 쪽 옆으로만 걷는다 — 차로에는 한 걸음도 나가지 않는다(소유자 2026-12-26 「안전을 위해 도로 우측으로」)
    var B = { heading: car.heading, pos: { x: car.pos.x, z: car.pos.z }, wid: car.wid, len: car.len, y: car.y || 0 }; car.marker && (car.marker.visible = false);
    S = { car: car, B: B, v: v, law: L, i: -1, t: 0, say: [], si: -1, st: 0, ez: ez,
      path: [at(car, pr.a, lane), at(car, -car.len / 2 - 0.6, lane), at(car, ez + 0.34, side)], back: [at(car, -car.len / 2 - 0.6, lane), at(pl, 0.5, pl.wid / 2 + 0.95)],
      wall: wl, lane: lane, side: side, cam: null, shot: '', noL: !!car.noLicense, drunk: v === 'drunk', stay: !!car.noLicense || v === 'drunk', wanted: v === 'wanted', glass: car.glassMesh && car.glassMesh.visible, w0: w };
    self.active = true; self.done = false; document.body.classList.add('stopwork');
    if (game.hud.setTarget) game.hud.setTarget(null);
    build(); if (S.glass) { S.glassG = car.glassMesh.geometry; car.glassMesh.geometry = openGlass(car.type); }   // 보도 쪽 창을 내린 모습
    begin('approach'); return true;
  };
  function lines(id) {
    var st = stepOf(id), out = (st && st.say || []).map(function (x) { return { who: x.who, t: x.t, g: x.g }; }), nm = S.law ? S.law.short : game.enforcement.nameOf(S.v || 'none'), ar = article(S.law);
    if (id === 'reason') {
      if (S.drunk) out = [{ who: 'cop', t: '음주운전이 의심되어 세웠습니다.', g: true }];
      else if (S.wanted) out = [{ who: 'cop', t: '확인할 것이 있어 세웠습니다.', g: true }];
      else if (!S.v) out = [{ who: 'cop', t: '안전운전을 부탁드리려고 세웠습니다.', g: true }];
      else out.forEach(function (x) { x.t = x.t.replace('{위반}', nm).replace(' 도로교통법 {조문} 위반입니다.', ar ? ' 도로교통법 ' + ar + ' 위반입니다.' : ''); });
    }
    if (id === 'listen') { var say = game.enforcement.driverLine ? game.enforcement.driverLine(S.car) : null; out.forEach(function (x) { if (x.who === 'drv' && say) x.t = say; }); }
    if (id === 'check' && S.noL) out = [{ who: 'cop', t: '조회해 보니 운전면허가 없으십니다.', g: true }];
    if (id === 'check' && S.wanted) out = [{ who: 'cop', t: '조회에서 확인할 사항이 나왔습니다. 지원을 부르겠습니다.', g: true }];
    if (id === 'pay') out = out.slice(0, 1);
    if (id === 'depart' && S.stay) out = [{ who: 'cop', t: S.noL ? '운전은 여기까지입니다. 차는 이대로 두고 기다려 주십시오.' : '차에서 기다려 주십시오. 바로 측정하겠습니다.', g: true }];
    return out;
  }
  function skip(id) {
    if (S.drunk) return id === 'check' || id === 'ticket' || id === 'pay' || id === 'listen';   // 음주 의심은 통고처분이 아니라 음주 절차 화면으로 넘어간다
    if (S.noL || S.wanted || !S.v) return id === 'ticket' || id === 'pay';
    return false;
  }
  function begin(id) {
    S.i = SHOW.indexOf(id); S.id = id; S.t = 0; S.st = 0; S.si = -1; S.say = lines(id); S.ok = false; S.reach = false; S.stuck = 0; S.wp = 0; S.last = null;
    if (id === 'approach') { S.way = S.path; shot('walk'); }
    else if (id === 'back') { S.way = S.back; shot('home'); prop(null); }
    else if (id === 'depart') { shot(S.stay ? 'window' : 'leave'); prop(null); finishStop(); }
    else shot(id === 'check' || id === 'ticket' ? 'close' : 'window');
    if (id === 'license') prop('card'); else if (id === 'check') prop('pda'); else if (id === 'ticket') prop('slip');
    S.ask = null; if (!(id === 'approach')) ask(); render();
  }
  /* 🖐 직접 차례(자동운전 근무 · v0.10.229) — 시범에서 본 순서를 스스로 고른다. 소유자 2027-01-01 「재미와 성취 보람을 느낄수 있게」.
     맞으면 바로 다음으로 넘어가고(말을 다 기다리지 않는다), 틀리면 그 단추만 꺼진다. 아무것도 안 누르면 전처럼 저절로 진행된다. */
  function mineNow() { return !!(game.auto && game.auto.on() && game.auto.mine && game.auto.mine() && game.auto.lesson && game.auto.lesson()); }
  function ask() {
    if (!mineNow() || S.id === 'back' || S.id === 'depart') return; var use = SHOW.filter(function (x) { return !skip(x); }), k = use.indexOf(S.id), ok = use[k + 1], no = use.filter(function (x, i) { return i > k + 1 && x !== 'back'; }); if (!ok || !no.length) return;
    var w = no[Math.random() * no.length | 0], L = [{ id: ok, ok: true }, { id: w }]; if (Math.random() < 0.5) L.reverse(); S.ask = { L: L, t: 0, off: -1 };
  }
  function choose(i) {
    if (!S || !S.ask || S.t < 0.25) return; var q = S.ask.L[i]; if (!q || S.ask.off === i) return;
    if (S.id === 'salute' && game.auto.learned && !self.told) { self.told = 1; game.auto.learned('why', !!q.ok); } if (!q.ok) { S.ask.off = i; self.run = 0; TG.audio.bad && TG.audio.bad(); render(); return; }
    self.run = (self.run || 0) + 1; TG.audio.good && TG.audio.good(); if (game.hud.pop) game.hud.pop(self.run > 1 ? '착 ×' + self.run : '맞아요', 'good'); next();
  }
  function next() {
    if (!S) return; var i = S.i + 1;
    while (i < SHOW.length && skip(SHOW[i])) i++;
    if ((S.id === 'approach' || S.id === 'back') && S.way && S.way.length && !S.reach) { settle(S.way[S.way.length - 1]); S.reach = true; }   // 걷는 걸음을 넘기면 그 자리로 옮긴다 — 돌아오는 걸음을 안 옮겨 「승차」가 안 되고 자동운전이 꺼지던 것(v0.10.229)
    if (i >= SHOW.length) { end(); return; }
    begin(SHOW[i]);
  }
  this.next = next;
  function settle(p) { var w = game.walker; if (w) { w.teleport(p.x, p.z, w.heading); w.jumped = false; } }
  function finishStop() {   // 고지 · 통고가 끝났다 — 점수와 기록은 종전 그대로 enforcement 가 맡는다
    if (S.car) S.car._cited = true;   // 통고서를 받은 차를 같은 자리에서 다시 위반으로 잡지 않는다
    if (S.fin) return; S.fin = true; var c = S.car; if (S.glass && c.glassMesh && S.glassG) c.glassMesh.geometry = S.glassG;
    game.enforcement.finish(c, S.stay); if (S.stay) held.push({ car: c, t: 0 });   // 무면허·음주 의심이면 그 차를 다시 몰고 가게 두지 않는다 — 순찰차가 떠난 뒤에야 치운다
  }
  function end() {
    if (!S) return; var c = S.car; if (S.glass && c.glassMesh && S.glassG) c.glassMesh.geometry = S.glassG;
    prop(null); show(); game.traffic.cars.forEach(function (q) { if (q.marker && q.violation && q.violation.seen) q.marker.visible = true; }); S = null; self.active = false; self.done = true; document.body.classList.remove('stopwork'); if (el) el.hidden = true;
    if (game.walker) { game.walker.gesture = null; game.walker.nobaton = false; }
    if (game.afoot && game.hud.hint) game.hud.hint('🚓 순찰차로 돌아왔습니다 — 「승차」');
  }
  this.stop = function () { if (S) end(); self.done = false; held.length = 0; };

  // ---------- 진행 ----------
  function dur(x) { return 1.5 + x.t.length * 0.085; }
  function spot() { return S.path[S.path.length - 1]; }
  var held = [];
  function heldTick(dt) {
    var pl = game.player; for (var i = held.length - 1; i >= 0; i--) {
      var h = held[i], c = h.car; h.t += dt; if (game.traffic.cars.indexOf(c) < 0) { held.splice(i, 1); continue; }
      if (!pl || Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z) > 90 || h.t > 240) { game.traffic.setYield(c, false); held.splice(i, 1); }
    }
  }
  this.update = function (dt) {
    if (held.length) heldTick(dt);
    if (!S) return; var w = game.walker, c = S.car;
    if (!w || w !== S.w0 || !game.afoot) { if (!S.fin) finishStop(); end(); return; }
    if (!S.fin && c.mode !== 'stopped' && c.mode !== 'yield') { end(); return; }
    S.t += dt; var CS = game.traffic.cars; for (var m = 0; m < CS.length; m++) if (CS[m].marker) CS[m].marker.visible = false;   // 말을 나누는 동안에는 다른 차 위의 노란 화살표도 걷는다
    var walking = S.id === 'approach' || S.id === 'back';
    if (S.ask) S.ask.t += dt;
    if (walking) { if (S.wp >= S.way.length) S.reach = true; if (S.t > 16 && !S.reach) { settle(S.way[S.way.length - 1]); S.reach = true; } }
    if (!walking || S.reach) {   // 서서 말하는 동안: 운전자 쪽을 보고 선다(정면·진행경로가 아니라 창 약간 뒤 옆)
      var L = S.id === 'back' ? game.player.pos : S.id === 'depart' ? c.pos : at(c, S.ez + 0.1, 0), h = Math.atan2(L.x - w.pos.x, L.z - w.pos.z);
      if (S.id === 'depart' && S.t > 1.2) h = Math.atan2(c.pos.x - w.pos.x, c.pos.z - w.pos.z);
      if (!w.moving) w.heading += TG.wrapAngle(h - w.heading) * Math.min(1, dt * 5);
      if (S.say.length) {
        S.st += dt;
        if (S.si < 0 || (S.st > dur(S.say[S.si]) && S.si < S.say.length - 1)) { S.si++; S.st = 0; speak(S.say[S.si]); render(); }
      }
    }
    var said = !S.say.length || (S.si === S.say.length - 1 && S.st > dur(S.say[S.si])), least = { approach: 0.3, salute: 2.2, reason: 2.5, license: 3, check: 3.4, ticket: 3.6, depart: 3.6, back: 0.2 }[S.id] || 1.5;
    if (walking && S.reach && S.id === 'approach' && !S.asked) { S.asked = true; ask(); if (S.ask) render(); }
    if (S.ask && S.ask.t < (S.id === 'approach' ? 5 : 7)) said = false;   // 고를 틈을 준다 — 안 고르면 저절로 이어진다
    if (walking ? S.reach && S.t > least && !(S.ask && S.ask.t < 5) : said && S.t > least && !(S.id === 'depart' && game.drunkProc && game.drunkProc.isOpen && game.drunkProc.isOpen())) next();
    if (S) carry(dt);
  };
  function speak(x) { if (x.who === 'cop') TG.audio.say && TG.audio.say(x.t, { kind: 'officer' }); }
  // 걷기 — walker.update 가 읽는 스틱 값으로 바꿔 준다. 사람이 스틱을 밀면 그 손을 따른다
  this.move = function (dt, mv, camYaw) {
    var none = { x: 0, y: 0, run: false }; if (!S) return mv;
    if (S.id !== 'approach' && S.id !== 'back') return none;
    var w = game.walker, p = S.way[S.wp]; if (!p) return none;
    if (Math.hypot(mv.x || 0, mv.y || 0) > 0.35) { S.hand = 1.2; } else S.hand = Math.max(0, (S.hand || 0) - dt);
    var end0 = S.way[S.way.length - 1]; if (Math.hypot(end0.x - w.pos.x, end0.z - w.pos.z) < 0.35) { S.wp = S.way.length; return none; }
    if (S.hand > 0) { for (var q = S.way.length - 1; q > S.wp; q--) if (Math.hypot(S.way[q].x - w.pos.x, S.way[q].z - w.pos.z) < 1.4) S.wp = q; return { x: mv.x || 0, y: mv.y || 0, run: !!mv.run }; }
    var dx = p.x - w.pos.x, dz = p.z - w.pos.z, d = Math.hypot(dx, dz), lastP = S.wp === S.way.length - 1;
    if (d < (lastP ? 0.18 : 0.45)) { S.wp++; return S.wp >= S.way.length ? none : self.move(dt, mv, camYaw); }
    S.stuck = w.v < 0.25 && S.t > 0.6 ? S.stuck + dt : Math.max(0, S.stuck - dt);
    var away = 0; if (S.stuck > 0.7) { S.dodge = 0.9; S.stuck = 0; S.dodgeN = (S.dodgeN || 0) + 1; } if (S.dodge > 0) { S.dodge -= dt; away = (S.dodgeN % 2 ? -1 : 1) * 1.1; }   // 기둥·나무에 막히면 옆으로 돌아간다
    var f = Math.atan2(dx, dz) + away, r = TG.wrapAngle(camYaw - f), m = lastP ? clamp(d / 0.8, 0.45, 1) : 1;
    return { x: Math.sin(r) * m, y: Math.cos(r) * m, run: false };
  };
  this.pose = function (w) {   // 몸짓과 시선(js/character.js animate 의 gesture)
    if (!S) return; var id = S.id, c = S.car, L = at(c, S.ez + 0.1, 0.2), walk = (id === 'approach' || id === 'back') && !S.reach;
    var g = null; if (id === 'salute') g = S.t < 1.9 ? 'salute' : null; else if (id === 'license') g = S.t < 2.6 ? 'give' : 'device'; else if (id === 'check') g = 'device'; else if (id === 'ticket') g = S.t > 1.2 ? 'give' : 'device';
    else if (id === 'depart') g = S.stay ? (S.si >= 0 && S.t < 3 ? 'talk' : null) : S.t < 3.4 ? 'go' : null; else if (id === 'reason' || id === 'pay') g = S.si >= 0 && Math.sin(S.t * 1.7) > 0.1 ? 'talk' : null;
    w.gesture = g; w.nobaton = g !== 'go';
    w.look = walk ? 0 : clamp(TG.wrapAngle(Math.atan2(L.x - w.pos.x, L.z - w.pos.z) - w.heading), -0.9, 0.9);
  };
  this.tap = function () { if (S && S.t > 0.25) { if (TG.audio.ui) TG.audio.ui(); next(); } };
  this.cited = function (c) { return !!c && !!c._cited; };
  this.holds = function (c) { return !!S && S.car === c; };   // 지금 말을 나누는 차 — 옆에 바짝 서 있어도 「치임」으로 세지 않는다

  // ---------- 손에 든 것 ----------
  var items = {};
  function item(kind) {
    if (items[kind]) return items[kind];
    var g = new THREE.Group(), cv = document.createElement('canvas'), x, M;
    if (kind === 'card') {   // 면허증 — 실제 양식이 아니라 알아볼 만한 그림(이름·번호는 적지 않는다)
      cv.width = 172; cv.height = 108; x = cv.getContext('2d'); x.fillStyle = '#eef4ff'; x.fillRect(0, 0, 172, 108); x.fillStyle = '#2f62c9'; x.fillRect(0, 0, 172, 24); x.fillStyle = '#fff'; x.font = 'bold 15px sans-serif'; x.fillText('자동차운전면허증', 10, 17); x.fillStyle = '#9fb3cf'; x.fillRect(10, 34, 44, 58); x.fillStyle = '#5b6a80'; [40, 56, 72, 88].forEach(function (y, i) { x.fillRect(64, y - 4, i % 2 ? 70 : 92, 6); });
      M = [0.104, 0.066, 0.002];
    } else if (kind === 'pda') {   // 폴리폰 — 업무용 휴대전화
      cv.width = 108; cv.height = 216; x = cv.getContext('2d'); x.fillStyle = '#0d1626'; x.fillRect(0, 0, 108, 216); x.fillStyle = '#1f4fa8'; x.fillRect(0, 0, 108, 30); x.fillStyle = '#fff'; x.font = 'bold 14px sans-serif'; x.fillText('면허 조회', 10, 20); x.fillStyle = '#cfe0ff'; [50, 70, 90].forEach(function (y) { x.fillRect(10, y, 84, 7); }); x.fillStyle = '#2f9e55'; x.fillRect(10, 160, 88, 30);
      M = [0.078, 0.156, 0.010];
    } else {
      cv.width = 108; cv.height = 220; x = cv.getContext('2d'); x.fillStyle = '#fffef6'; x.fillRect(0, 0, 108, 220); x.fillStyle = '#222'; x.font = 'bold 13px sans-serif'; x.fillText('범칙금', 30, 24); x.fillText('납부통고서', 18, 42); x.fillStyle = '#8a8f98'; for (var i = 0; i < 9; i++) x.fillRect(12, 60 + i * 15, i % 3 === 2 ? 50 : 84, 4);
      M = [0.080, 0.165, 0.0015];
    }
    var tx = new THREE.CanvasTexture(cv), side = new THREE.MeshLambertMaterial({ color: kind === 'pda' ? 0x15181d : 0xf2f2ee }), face = new THREE.MeshBasicMaterial({ map: tx });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(M[0], M[1], M[2]), [side, side, side, side, face, kind === 'pda' ? side : face])); g.visible = false;
    return (items[kind] = g);
  }
  function prop(kind) {
    if (dead) { game.scene.remove(dead); dead = null; } if (armG) armG.visible = false;
    if (!kind) return; dead = item(kind); game.scene.add(dead); dead.visible = true;
  }
  function hand(right, out) {
    var R = game.walker.rig, b = R.glb && R.glb.bones[right ? 'RightHand' : 'LeftHand'];
    game.walker.mesh.updateMatrixWorld(true);
    if (b) { b.getWorldPosition(out); var e = R.glb.bones[right ? 'RightForeArm' : 'LeftForeArm']; if (e) { e.getWorldPosition(tmpQ); tmpQ.sub(out).multiplyScalar(-0.30); out.add(tmpQ); } return out; }
    var J = right ? R.joints.elR : R.joints.elL; out.set(0, -0.32, 0); return J.localToWorld(out);
  }
  var armG = null;
  function arm(a, y, ux, uy, uz, len, on, c) {
    if (!armG) { armG = new THREE.Group(); var cy = new THREE.CylinderGeometry(0.034, 0.044, 1, 10); cy.translate(0, 0.5, 0); armG.sl = new THREE.Mesh(cy, new THREE.MeshLambertMaterial({ color: 0x444a55 })); armG.hd = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe0b08c })); armG.hd.scale.set(0.8, 1.35, 0.6); armG.add(armG.sl, armG.hd); game.scene.add(armG); }
    armG.visible = on; if (!on) return; var C = c.driverMesh.geometry.attributes.color; if (C && armG.of !== c) { armG.of = c; armG.sl.material.color.setRGB(C.getX(0), C.getY(0), C.getZ(0)); }
    armG.position.set(a.x, y, a.z); armG.quaternion.setFromUnitVectors(tmpU.set(0, 1, 0), tmpW.set(ux, uy, uz)); armG.sl.scale.y = len; armG.hd.position.y = len + 0.03;
  }
  var tmpU = new THREE.Vector3(), tmpW = new THREE.Vector3();
  function carry() {   // 창 ↔ 손 사이를 오간다. 글자 면은 보는 사람(건네받는 쪽) 얼굴을 향한다
    if (!dead || !S) return; var w = game.walker, c = S.car, p = hand(true, tmpV), id = S.id, y = (c.y || 0) + 1.02, win = at(c, S.ez + 0.12, c.wid / 2 - 0.10), k = 1;
    if (id === 'license') k = clamp((S.t - 0.7) / 0.7, 0, 1); else if (id === 'ticket') { k = 1 - clamp((S.t - 2.3) / 0.7, 0, 1); }
    k = k * k * (3 - 2 * k);
    // 운전자가 팔을 뻗어 건네고 받는다 — 어깨에서 손끝까지(최대 0.74m)
    var T = TG.vehmesh.TYPES[c.type], L = T && c.driverMesh && c.driverMesh.visible ? TG.vehmesh.layout(T).eye : null, reach = id === 'license' ? 1 - clamp((S.t - 1.5) / 0.5, 0, 1) : id === 'ticket' ? clamp((S.t - 1.7) / 0.5, 0, 1) : 0;
    if (L) {
      var sh = at(c, L.z - 0.04, -L.x + 0.19), sy = (c.y || 0) + L.y - 0.24, dx = p.x - sh.x, dy = p.y - sy, dz = p.z - sh.z, dl = Math.hypot(dx, dy, dz) || 1, q0 = Math.min(0.74, dl) / dl; win = { x: sh.x + dx * q0, z: sh.z + dz * q0 }; y = sy + dy * q0;
      arm(sh, sy, dx / dl, dy / dl, dz / dl, Math.min(0.74, dl) * (0.45 + 0.55 * reach), reach > 0.02, c);
    }
    dead.position.set(win.x + (p.x - win.x) * k, y + (p.y - y) * k + 0.055, win.z + (p.z - win.z) * k);
    var hd = tmpQ.set(w.pos.x, w.y + 1.55, w.pos.z); if (id === 'ticket') { var q = at(c, S.ez, 0.3); hd.set(q.x, y + 0.25, q.z); }
    dead.lookAt(hd); dead.visible = !(id === 'license' && S.t < 0.5) && !(id === 'ticket' && S.t > 3.2);
  }

  // ---------- 카메라 ----------
  function shot(k) { if (S.shot !== k) { S.shot = k; S.cam = null; } }
  function blocked(a, b) {   // 기둥·나무·건물이 사이에 있나
    var C = game.city; if (!C || !C.collideCircle) return false;
    for (var i = 0; i <= 8; i++) { var t = i / 8, x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, q = C.collideCircle(x, z, 0.28); if (Math.hypot(q.x - x, q.z - z) > 0.02) return true; }
    return false;
  }
  function veilTo() {   // 가려지면 안 되는 것: 경찰관이 걷는 길(또는 서 있는 자리)과 세운 차
    var P = S.shot === 'walk' ? S.path : S.shot === 'home' ? S.back : [spot()]; if (S.shot === 'walk' || S.shot === 'home') P = [{ x: game.walker.pos.x, z: game.walker.pos.z }].concat(P); return P.concat([at(S.B, S.ez, S.shot === 'walk' || S.shot === 'home' ? S.side - 0.6 : 0.2)]);
  }
  function outOf(a, b, T) {   // 걷는 동안 경찰관이 화면 밖(또는 카메라 뒤)에 있는 자리인가 — 시선은 45% 만큼 사람을 따라간다
    var w = 0; for (var i = 0; i < T.length - 1; i++) { var tx = T[i].x - a.x, tz = T[i].z - a.z, lx = b.x + (T[i].x - b.x) * 0.45 - a.x, lz = b.z + (T[i].z - b.z) * 0.45 - a.z, c = (tx * lx + tz * lz) / ((Math.hypot(tx, tz) || 1) * (Math.hypot(lx, lz) || 1)); if (c < 0.94) w = Math.max(w, c < 0.8 ? 3 : 1); if (Math.hypot(tx, tz) < 2) w = Math.max(w, 0.8); }
    return w;
  }
  function veil(a, T) {   // a 에서 볼 때 기둥이 얼마나 앞을 막는가 — 0 이면 트여 있다
    if (!S.posts) S.posts = (TG.FAC || []).filter(function (f) { return f.y1 > 1.5 && Math.abs(f.x - S.B.pos.x) < 26 && Math.abs(f.z - S.B.pos.z) < 26 && Math.abs((f.y0 || 0) - S.B.y) < 4; });
    var sum = 0, mx = 0, mz = 0, D = 0; T.forEach(function (p) { mx += (p.x - a.x) / T.length; mz += (p.z - a.z) / T.length; D = Math.max(D, Math.hypot(p.x - a.x, p.z - a.z)); }); var ml = Math.hypot(mx, mz) || 1;
    for (var i = 0; i < S.posts.length; i++) { var f = S.posts[i], w = 0, r = /sign$/i.test(f.kind) ? 0.42 : f.r, ex = f.x - a.x, ez = f.z - a.z, el0 = Math.hypot(ex, ez), fr = (ex * mx + ez * mz) / (ml * (el0 || 1));   // 표지는 판이 기둥보다 넓다
      if (el0 < Math.min(9, D - 0.5) && fr > 0.9) w = Math.min(0.6, 2.2 / Math.max(el0, 0.5));   // 막지는 않아도 화면 한가운데 가까이 크게 서 있으면 덜 좋은 자리다
      for (var j = 0; j < T.length; j++) {
        var bx = T[j].x - a.x, bz = T[j].z - a.z, L = Math.hypot(bx, bz) || 1, dx = f.x - a.x, dz = f.z - a.z, t = (dx * bx + dz * bz) / L; if (t < 0.15 || t > L - 0.3) continue;
        var g = Math.max(0, Math.abs(dx * bz - dz * bx) / L - r) / t; w = Math.max(w, g < 0.05 ? 1 : g < 0.12 ? 0.7 : g < 0.45 && t < 3 ? 0.5 : 0);
      }
      sum += w;
    }
    return sum;
  }
  function inWall(L) {   // 오른쪽이 난간인 자리: 난간 안쪽, 차 앞에서 비스듬히 본다
    if (S.wall > S.side + 2.4) return L; var c = S.car, l = c.len / 2, z = S.ez, r = S.side, m = S.wall - 0.35, p = rel(S.B, game.player.pos);
    var K = S.shot === 'walk' ? [[l + 3.4, 0.2, 2.5, -l - 1.5, r - 0.2, 0.75]] : S.shot === 'window' ? [[z + 3.1, 0.15, 2.15, z, r - 0.25, 1.15]] : S.shot === 'close' ? [[z + 2.7, -0.1, 2.05, z, r - 0.3, 1.18]] : S.shot === 'leave' ? [[-l - 5.5, -0.4, 2.7, l + 3.5, 0, 0.65]] : [[p.a + 12.5, 0.6, 2.5, p.a + 1, r - 0.4, 0.75]];
    return K.concat(L.filter(function (q) { return q[1] < m; }));
  }
  function cands() {   // [앞, 오른쪽, 높이, 보는 앞, 보는 오른쪽, 보는 높이] — 세운 차 기준
    var c = S.car, l = c.len / 2, z = S.ez, r = S.side, ly = 1.05;
    if (S.shot === 'walk') return [[l + 3.6, r + 2.3, 2.1, -l - 1.5, r - 0.2, 0.75], [-l - 9.5, r + 3.2, 2.6, 0, r - 0.4, 0.7], [l + 4.4, -c.wid / 2 - 2.6, 2.6, -l, r - 0.4, 0.7]];
    if (S.shot === 'window') return [[z + 2.9, r + 1.55, 1.75, z - 0.05, r - 0.62, ly + 0.06], [z - 3.1, r + 1.5, 1.80, z, r - 0.62, ly], [z + 3.4, r + 0.4, 1.7, z - 0.4, r - 0.55, ly], [z + 0.2, r + 3.3, 1.75, z - 0.1, r - 0.6, ly]];
    if (S.shot === 'close') return [[z - 2.35, r + 1.05, 1.95, z + 0.45, r - 0.55, 1.18], [z + 2.5, r + 1.3, 1.85, z - 0.1, r - 0.5, 1.12], [z, r + 2.6, 1.7, z, r - 0.6, 1.02]];
    if (S.shot === 'leave') return [[l + 5.2, r + 1.7, 1.95, z - 0.4, r - 0.9, 0.85], [-l - 5.5, r + 2.4, 2.3, l + 3.5, 0, 0.65], [-l - 6.5, r + 0.6, 2.8, l + 3, 0, 0.6]];
    var p = rel(S.B, game.player.pos); return [[p.a - 6.4, r + 2.7, 2.2, p.a + 2.4, r - 0.5, 0.8], [p.a + 11.5, r + 2.6, 2.3, p.a + 1.6, r - 0.4, 0.75], [p.a - 7.5, r + 1.2, 2.6, p.a + 1.5, r - 0.4, 0.7], [p.a + 6.5, r + 0.6, 2.4, p.a, r - 0.4, 0.7]];
  }
  this.apply = function (camera) {
    if (!S) return false; var c = S.car, tall = camera.aspect < 0.9, y = S.B.y;
    if (!S.cam) {
      var base = S.B, L = inWall(cands()), pick = null, k0 = tall ? 1.35 : 1;
      // 자리마다 조금씩 비켜 보며, 기둥이 화면을 덜 가리는 곳부터 본다(v0.10.216) — 표지 기둥은 부딪히는 물체가 아니라 blocked 에 걸리지 않았다
      var far = S.shot === 'walk' || S.shot === 'home', SH = far ? [[0, 0], [1.1, 0], [-1.1, 0], [2.2, 0], [-2.2, 0], [0, 0.9], [0, -0.9], [3.4, 0], [-1.1, -0.9], [2.2, -0.9], [0, -1.7], [1.1, -1.7], [2.2, -1.7]] : [[0, 0], [0.7, 0], [-0.7, 0]], T = veilTo(), tr = [];
      for (var i = 0; i < L.length; i++) for (var j = 0; j < SH.length; j++) {
        var q = L[i], q0 = q[0] + SH[j][0], q1 = q[1] + SH[j][1]; if (j && S.wall < S.side + 2.4 && q1 > S.wall - 0.35) continue;
        var a = at(base, q[3] + (q0 - q[3]) * k0, q[4] + (q1 - q[4]) * k0), b = at(base, q[3], q[4]);
        tr.push({ k: (S.shot === 'walk' ? [0, 0.35, 0.95][i] || i * 0.35 : i * 0.2) + j * 0.03 + veil(a, T) + (far ? outOf(a, b, T) : 0), n: i, a: a, b: b, p: [a.x, y + q[2] * (tall ? 1.12 : 1), a.z], l: [b.x, y + q[5], b.z] });
      }
      tr.sort(function (u, v) { return u.k - v.k; });
      for (var m = 0; m < tr.length && !pick; m++) { var h = tr[m]; if (!blocked(h.p, [h.b.x + (h.a.x - h.b.x) * 0.25, 0, h.b.z + (h.a.z - h.b.z) * 0.25])) pick = h; }
      if (!pick) pick = tr.filter(function (u) { return u.n === L.length - 1; })[0];
      S.cam = pick; S.camT = 0;
    }
    S.camT += 0.016; var e = S.cam, w = game.walker, lx = e.l[0], lz = e.l[2], fv = tall ? 58 : 44;
    if (S.shot === 'walk' || S.shot === 'home') { lx += (w.pos.x - lx) * 0.45; lz += (w.pos.z - lz) * 0.45; }   // 걷는 사람을 천천히 따라 본다
    if (S.shot === 'leave') { var lk = clamp(S.camT / 4, 0, 1) * 0.12; lx += (c.pos.x - lx) * lk; lz += (c.pos.z - lz) * lk; }
    var gy = game.terrain && game.terrain.heightAt ? game.terrain.heightAt(e.p[0], e.p[2], y) + 0.9 : 0;
    var dl = 0.06 * Math.min(1, S.camT / 7);   // 아주 천천히 다가간다
    camera.position.set(e.p[0] + (lx - e.p[0]) * dl, Math.max(e.p[1], gy), e.p[2] + (lz - e.p[2]) * dl);
    if (camera.fov !== fv) { camera.fov = fv; camera.updateProjectionMatrix(); }
    camera.lookAt(lx, e.l[1] - (tall ? 0.35 : 0.12), lz); clear(camera); return true;
  };

  // 카메라 바로 앞을 지나는 행인은 그리지 않는다 — 얼굴이 화면을 통째로 가렸다
  var hidden = [];
  function clear(cam) {
    var P = game.peds && game.peds.peds, w = game.walker, i; if (!P || !w) return; show();
    var ax = cam.position.x, az = cam.position.z, bx = w.pos.x - ax, bz = w.pos.z - az, L = Math.hypot(bx, bz) || 1;
    for (i = 0; i < P.length; i++) { var p = P[i], m = p.mesh || (p.rig && p.rig.group); if (!m || !m.visible) continue; var dx = p.pos.x - ax, dz = p.pos.z - az, t = (dx * bx + dz * bz) / L, d = Math.abs(dx * bz - dz * bx) / L; if (t > -0.6 && t < L - 0.4 && d < (t < 3.5 ? 1.9 : 0.8)) { m.visible = false; hidden.push(m); } }
  }
  function show() { for (var i = 0; i < hidden.length; i++) hidden[i].visible = true; hidden.length = 0; }

  // ---------- 화면 ----------
  function build() {
    if (!el) {
      el = document.createElement('div'); el.id = 'stopWork';
      el.innerHTML = '<div class="sw-pip"></div><div class="sw-h"><b></b><button type="button" class="sw-next">다음 ▶</button></div><div class="sw-say"></div><div class="sw-ask" hidden></div><div class="sw-tb"></div>';
      document.body.appendChild(el);
      el.querySelector('.sw-ask').addEventListener('pointerdown', function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute('data-k'); if (k === null || k === undefined) return; e.preventDefault(); e.stopPropagation(); choose(+k); });
      el.querySelector('.sw-next').addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); self.tap(); });
    }
    el.hidden = false; self.run = 0;
  }
  function render() {
    if (!el || !S) return; var st = stepOf(S.id), use = SHOW.filter(function (x) { return !skip(x); }), k = use.indexOf(S.id), x = S.si >= 0 ? S.say[S.si] : null, h = '';
    el.querySelector('.sw-pip').innerHTML = use.map(function (q, i) { return '<i class="' + (i < k ? 'd' : i === k ? 'c' : '') + '"></i>'; }).join('');
    el.querySelector('.sw-h b').textContent = (k + 1) + '. ' + (S.id === 'back' ? '순찰차로 돌아가기' : (S.id === 'check' && S.noL ? '조회 — 무면허 확인' : S.id === 'depart' && S.stay ? (S.noL ? '운전 중지 — 형사 절차로' : '측정하러 간다') : st && st.h) || NAME[S.id]);
    if (x) h = '<p class="' + x.who + '">' + ({ cop: '👮', drv: '🚗' })[x.who] + ' ' + esc(x.t) + '</p>';
    else if (S.id === 'approach') h = '<p>보도 쪽으로 걸어가 창 약간 뒤 옆에 섭니다.</p>';
    else if (S.id === 'back') h = '<p>뒤차를 보며 보도 쪽으로 돌아갑니다.</p>';
    else if (st && st.scene) h = '<p>' + esc(st.scene) + '</p>';
    if (S.id === 'ticket' && S.law) { var fine = S.law.fine && S.law.fine.verified && S.law.fine['승용'], pt = S.law.points && S.law.points.verified ? S.law.points.value : null; h += '<p class="fine">' + esc(S.law.short) + (fine ? ' · 범칙금 ' + fine.toLocaleString('ko-KR') + '원(승용)' : ' · 범칙금 확인 중') + (pt === null || pt === undefined ? '' : pt ? ' · 벌점 ' + pt + '점' : ' · 벌점 없음') + '</p>'; }
    if (S.id === 'check' && S.noL) { var nl = lawOf('license'); if (nl && nl.teach) h += '<p class="fine">' + esc(nl.teach) + '</p>'; }
    el.querySelector('.sw-say').innerHTML = h; var aq = el.querySelector('.sw-ask'), nx = el.querySelector('.sw-next'); aq.hidden = !S.ask; nx.hidden = !!S.ask;
    aq.innerHTML = S.ask ? '<em>' + (S.ask.off >= 0 ? '그건 조금 뒤예요' : '다음은?') + '</em>' + S.ask.L.map(function (q, i) { return '<button type="button" data-k="' + i + '"' + (S.ask.off === i ? ' disabled' : '') + '>' + NAME[q.id] + '</button>'; }).join('') : '';
    if (S.id === 'depart' && S.stay) st = null;
    var tb = S.id === 'approach' ? footLine() : st && st.tbook ? st.tbook[0] : st && st.law ? st.law[0].ref + ' — ' + st.law[0].text : '';
    el.querySelector('.sw-tb').textContent = tb ? (st && st.tbook || S.id === 'approach' ? 'T-Book · ' : '📜 ') + tb : ''; el.querySelector('.sw-tb').hidden = !tb;
  }
  function footLine() { var F = game.laws && JSON.stringify(game.laws).match(/대상 차량은 운전석 약간 뒤 측면에서 접근\(정면·진행경로 금지\)/); return F ? F[0] : ''; }   // T-Book 하차 근무 기본수칙(laws.json fieldwork 안) — 문장은 자료에서만
  this.state = function () { return S ? { id: S.id, t: S.t, say: S.si, car: S.car && S.car.id, reach: S.reach, spot: spot(), ask: S.ask ? S.ask.L.map(function (q) { return !!q.ok; }) : null } : null; };
};
