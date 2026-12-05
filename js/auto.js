// 🤖 오토 모드(v0.10.176) — 소유자 「오토모드도 만들어줘 단속을 하거나 사고처리를 하거나 FSD같이」.
//
// 순찰차가 스스로 달린다. 길은 **보이지 않는 준법 교통 AI(길잡이)** 가 잡는다(traffic.makePilot) — 신호·정지선·보행자·앞차는
// 다른 차와 같은 규칙이다. 단속은 위반 발견 → 객관식 → 정차 유도 → 뒤에 정차 → 하차 고지 → 승차, 사고 처리는
// 후방 정차 → 📡 무전 → 🚧 라바콘(→ 🔥) → 안전조치 완료를 **사람이 누르는 것과 같은 단추·같은 판정**으로 밟는다.
//
// 오토 중에는 점수·감점·경력·오답 노트에 넣지 않는다. 운전 입력(핸들·가속·제동)이 들어오면 바로 사람에게 넘긴다.
// 아직 못 하는 것: 음주 측정 절차·견인(사람에게 넘긴다) · 추격(달아나는 차는 쫓지 않는다).
// 수치(감속·간격·시간)는 모두 게임 설계값이다. 법령 문구는 여기 없다.
(function () {
  var MODES_OK = { patrol: 1, open: 1 };
  TG.Auto = function (G) {
    var self = this, st = null, ribbon = null, ring = null, panelT = 0;
    var cfg = G.cfg, city = G.city;
    function $(id) { return document.getElementById(id); }
    function inList(c) { return !!c && G.traffic.cars.indexOf(c) >= 0; }
    function say(text, kind, ms) { G.hud.notice('🤖 ' + text, kind || 'info', ms || 2200); }
    function dot(c, h) { return Math.cos(TG.wrapAngle(c.heading - h)); }
    function rel(o, from, h) { var fx = Math.sin(h), fz = Math.cos(h), dx = o.x - from.x, dz = o.z - from.z; return { along: dx * fx + dz * fz, lat: dx * -fz + dz * fx }; }
    function sameRoad(c) {
      var pl = G.player, a = city.frameAt(pl.pos.x, pl.pos.z, pl.heading), b = city.frameAt(c.pos.x, c.pos.z, pl.heading);
      if (a.kind !== b.kind || a.kind === 'off') return false;
      return a.kind === 'grid' ? (a.axis === b.axis && a.idx === b.idx) : a.link === b.link;
    }

    this.on = function () { return !!st; };
    this.pilot = function () { return st ? st.pilot : null; };   // 검사용(읽기만)
    this.kind = function () { return st ? st.kind : null; };
    this.state = function () { return st ? { kind: st.kind, phase: st.phase, car: st.car ? st.car.id : null, cases: st.cases, scenes: st.scenes, t: +st.t.toFixed(1), status: st.status } : null; };

    // ---------- 켜고 끄기 ----------
    this.start = function (kind) {
      if (G.state !== 'play' || !G.player) return false;
      if (!MODES_OK[G.mode]) { say('오토는 순찰 근무·오픈 순찰에서 켭니다', 'warn'); return false; }
      if (TG.mode && TG.mode.sim) { say('시뮬레이션 모드에서는 켜지 않습니다', 'warn'); return false; }
      if (G.afoot) { say('승차한 뒤에 켭니다', 'warn'); return false; }
      if (st) { st.kind = kind; st.cool = 1; say(kind === 'scene' ? '사고처리로 바꿉니다' : '순찰·단속으로 바꿉니다'); paintPanel(); return true; }
      if (G.enforcement.state !== 'idle' && G.enforcement.state !== 'release') { say('지금 하던 단속을 마치고 켭니다', 'warn'); return false; }
      var pilot = G.traffic.makePilot(G.player);
      if (!pilot) { say('도로 위에서 켜 주세요', 'warn'); return false; }
      st = { kind: kind, phase: 'patrol', pilot: pilot, car: null, t: 0, pt: 0, cool: 3, scan: 0, stall: 0, hold: 0, cases: 0, scenes: 0, status: '', v: pilot.v, snap: JSON.stringify(G.stats || {}) };
      if (G.emergOn && G.setEmerg) G.setEmerg(false);
      closePanel();   // 달리는 동안은 계기 칸 한 줄만 — 🤖 을 누르면 고르는 칸
      say(kind === 'scene' ? '오토 사고처리 — 현장까지 스스로 갑니다' : '오토 순찰 — 위반을 보면 스스로 단속합니다', 'good', 2800);
      G.hud.hint('핸들·가속·제동을 만지면 바로 수동 · 오토 중에는 점수에 넣지 않는다');
      paintPanel();
      return true;
    };
    this.off = function (why, silent) {
      if (!st) return false;
      var was = st; st = null;
      // 오토가 한 일은 근무 기록에 남기지 않는다
      try { var s0 = JSON.parse(was.snap), s = G.stats; if (s) { for (var k in s) if (!(k in s0)) delete s[k]; for (var k2 in s0) s[k2] = s0[k2]; } } catch (e) {}
      if (G.player) { G.player.resync(); G.player.controls.throttle = 0; G.player.controls.brake = 0; G.player.controls.steer = 0; G.player.signal = was.sig0 || null; }
      hideFx(); closePanel();
      if (G.hud && G.hud.setStops) G.hud.setStops(G.stats.stops);
      if (!silent) { say(why || '오토 해제 — 직접 운전합니다', why ? 'warn' : 'info', why ? 3200 : 1800); }
      paintPanel();
      return true;
    };
    this.toggle = function () { if (st) return self.off(); return self.start('enforce'); };

    function setPhase(p) { st.phase = p; st.pt = 0; }
    function resume() {   // 다시 순찰: 지금 자리에서 길잡이를 새로 만든다
      var p = G.traffic.makePilot(G.player);
      if (!p) { self.off('도로를 벗어나 오토를 풉니다'); return false; }
      p.v = Math.max(0, G.player.vF || 0); st.pilot = p; st.car = null; st.cool = st.kind === 'scene' ? 6 : 8; st.stall = 0; st.hold = 0; setPhase('patrol');
      return true;
    }

    // ---------- 순찰차를 직접 움직인다(길잡이 따라가기 · 접근) ----------
    function pose() { var p = G.player; return { x: p.pos.x, z: p.pos.z, h: p.heading, v: st.v || 0 }; }
    function move(x, z, h, v, dt) { st.v = v; G.player.follow(x, z, h, v, dt); }
    function hold(dt) { var p = G.player; move(p.pos.x, p.pos.z, p.heading, 0, dt); }
    // 앞에 무엇이 있으면 설 수 있는 속도까지만
    function clearSpeed(x, z, h, ignore) {
      var pl = G.player, lim = 99, from = { x: x, z: z }, cars = G.traffic.cars, i;
      for (i = 0; i < cars.length; i++) {
        var c = cars[i]; if (c === ignore) continue;
        var r = rel(c.pos, from, h); if (r.along <= 0 || r.along > 40 || Math.abs(r.lat) > (c.wid + pl.wid) / 2 + 0.25) continue;
        lim = Math.min(lim, Math.sqrt(Math.max(0, 5 * (r.along - (c.len + pl.len) / 2 - 1.2))));
      }
      var peds = G.peds.peds;
      for (i = 0; i < peds.length; i++) {
        var q = rel(peds[i].pos, from, h); if (q.along <= 0 || q.along > 22 || Math.abs(q.lat) > 2.1) continue;
        lim = Math.min(lim, Math.sqrt(Math.max(0, 6 * (q.along - pl.len / 2 - 2))));
      }
      return lim;
    }
    function approach(desired, vt, dt, ignore) {
      var p = pose(), v = p.v;
      if (vt >= 0) vt = Math.min(vt, clearSpeed(p.x, p.z, p.h, ignore));
      if (v < vt) v = Math.min(vt, v + 2.6 * dt); else v = Math.max(vt, v - 6 * dt);
      var maxYaw = Math.min(1.1, Math.abs(v) / 5.5 + 0.02), h = p.h + TG.clamp(TG.wrapAngle(desired - p.h), -maxYaw * dt, maxYaw * dt);
      move(p.x + Math.sin(h) * v * dt, p.z + Math.cos(h) * v * dt, h, v, dt);
    }
    function pilotStep(dt) {
      var c = st.pilot, p = G.player;
      var x0 = c.pos.x, z0 = c.pos.z, h0 = c.heading;
      G.traffic.drivePilot(c, dt);
      // 길잡이 앞 판정이 놓친 것(옆에서 끼어든 차·사람) — 겹치게 되면 그 자리에 선다
      var near = clearSpeed(x0, z0, h0, null);
      if (near < 0.2 && c.v > 0.2) { c.pos.x = x0; c.pos.z = z0; c.heading = h0; c.v = 0; st.hold += dt; } else st.hold = Math.max(0, st.hold - dt);
      move(c.pos.x, c.pos.z, c.heading, c.v, dt);
      p.signal = c.signal || null;
      var sp = stopPoint(c);
      // 신호 줄에 서 있는 시간(앞 70m 안 정지선의 신호가 녹색이 아님)은 「막힘」으로 세지 않는다 — 지우지도 않아, 정말 막힌 것은 녹색마다 쌓인다
      if (c.v >= 0.3) st.stall = 0; else if (!(sp && sp.color !== 'green' && sp.m !== 'R')) st.stall += dt;
      st.status = statusOf(c, sp);
      if (st.stall > 45 || st.hold > 15) self.off('길이 막혀 있습니다 — 직접 빠져나가 주세요');
    }
    function stopPoint(c) {
      for (var k = c.idx; k < c.path.length; k++) {
        var a = c.path[k]; if (!a.stop || !a.node) continue;
        var d = Math.hypot(a.x - c.pos.x, a.z - c.pos.z); if (d > 70) return null;
        var m = a.maneuver, sg = G.signals.moveState(a.node, a.d, (m === 'L' || m === 'U') ? 'L' : 'S');
        return { d: d, m: m, red: sg.s !== 'green' && d < 30 && m !== 'R', color: sg.s };
      }
      return null;
    }
    function pedAhead(c) {
      var fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      return G.peds.nearestAhead(c.pos.x, c.pos.z, fx, fz, 20, 6.5) !== null || (!!G.peds.crossEntryAhead && G.peds.crossEntryAhead(c.pos.x, c.pos.z, fx, fz, 20, 6.5, c.len / 2) !== null);
    }
    function statusOf(c, sp) {
      var kmh = Math.round(c.v * 3.6), lead = c.dbg && c.dbg.lead;
      if (c.v < 0.5) return sp && sp.red ? '🔴 신호 대기' : (lead && lead[0] < 14 ? '앞차 대기' : (pedAhead(c) ? '🚶 보행자 — 다 건널 때까지' : '대기 — 앞을 살핍니다'));
      if (sp && sp.red) return '🔴 신호 — 줄입니다';
      if (sp && sp.d < 45 && (sp.m === 'L' || sp.m === 'R')) return (sp.m === 'L' ? '↰ 좌회전' : '↱ 우회전') + ' 예정 · ' + Math.round(sp.d) + 'm';
      if (lead && lead[0] < 25) return '앞차 따라가기 · ' + kmh + 'km/h';
      return '순찰 · ' + kmh + 'km/h';
    }

    // ---------- 무엇을 할까 ----------
    function aheadIncident() {
      var pl = G.player, best = null, bd = 1e9, cars = G.traffic.cars;
      for (var i = 0; i < cars.length; i++) {
        var c = cars[i]; if (!c.incident || c.incident.handled || c._autoSkip) continue;
        var r = rel(c.pos, pl.pos, pl.heading); if (r.along < 25 || r.along > 150 || Math.abs(r.lat) > 14 || dot(c, pl.heading) < 0.8 || !sameRoad(c)) continue;
        if (r.along < bd) { bd = r.along; best = c; }
      }
      return best;
    }
    function violatorAhead() {
      var pl = G.player, best = null, bd = 1e9, cars = G.traffic.cars;
      for (var i = 0; i < cars.length; i++) {
        var c = cars[i]; if (c._autoDone || c.mode !== 'drive' || c.incident || c.backup) continue;
        var r = rel(c.pos, pl.pos, pl.heading); if (r.along < 6 || r.along > 55 || Math.abs(r.lat) > 12 || dot(c, pl.heading) < 0.85) continue;
        var seen = c.violation && c.violation.seen, sus = !seen && r.along < 30 ? G.enforcement.suspectOf(c) : null;
        if (!seen && !(sus && G.traffic.witness(c))) continue;
        if (!sameRoad(c)) continue;
        if (r.along < bd) { bd = r.along; best = c; }
      }
      return best;
    }
    // 그 자리가 블록 안에서 갖는 여유: 뒤 교차로 끝까지(back) · 앞 정지선까지(toStop)
    function roomOf(x, z, d) {
      var f = TG.DIR_VEC[d], N = city.nodeAhead(x, z, d, 0), M = city.nodeAhead(x, z, (d + 2) % 4, 0);
      if (!N || !M) return null;
      return { toStop: Math.abs((N.x - x) * f[0] + (N.z - z) * f[1]) - city.stopDist(N, d), back: Math.abs((x - M.x) * f[0] + (z - M.z) * f[1]) - city.crossHalf(M, d) };
    }
    function spawnCrash() {
      var pl = G.player, fr = city.frameAt(pl.pos.x, pl.pos.z, pl.heading);
      if (fr.kind !== 'grid') return null;
      var d = TG.headingToDir(pl.heading), f = TG.DIR_VEC[d], r = [-f[1], f[0]], lanes = fr.lanes;
      if (lanes < 2 || Math.abs(TG.wrapAngle(pl.heading - TG.DIR_HEADING[d])) > 0.25) return null;
      var off = city.laneOff(fr.axis, fr.idx, lanes - 1);
      // [블록 안 뒤 여유, 정지선까지, 가장 가까운 거리] — 블록이 긴 지도는 넉넉히, 짧은 지도(놀이용 기본 · 블록 60~70m)는 둘째 조건으로
      var want = [[56, 16, 85], [30, 9, 60]];
      for (var w = 0; w < want.length; w++) for (var D = want[w][2]; D <= 170; D += 4) {
        var x = fr.axis === 'v' ? fr.center + r[0] * off : pl.pos.x + f[0] * D, z = fr.axis === 'h' ? fr.center + r[1] * off : pl.pos.z + f[1] * D;
        var room = roomOf(x, z, d);
        if (!room || room.toStop < want[w][1] || room.back < want[w][0]) continue;
        for (var i = G.traffic.cars.length - 1; i >= 0; i--) { var o = G.traffic.cars[i]; if (!o.incident && Math.hypot(o.pos.x - x, o.pos.z - z) < 16) G.traffic.remove(o); }
        return G.traffic.spawnIncident('crash', { x: x, z: z, heading: TG.DIR_HEADING[d] });
      }
      return null;
    }
    function goScene(c) {
      st.car = c; c._autoSkip = false;
      var rm = city.frameAt(c.pos.x, c.pos.z, c.heading).kind === 'grid' ? roomOf(c.pos.x, c.pos.z, TG.headingToDir(c.heading)) : null;
      st.room = rm ? rm.back : 99;   // 사고 뒤에 설 자리 — 블록이 짧으면 교차로에 걸치지 않게 당겨 선다
      var p = G.traffic.makePilot(G.player, undefined, { straight: true });
      if (!p) { self.off('도로를 벗어나 오토를 풉니다'); return; }
      p.v = st.pilot ? st.pilot.v : 0; st.pilot = p; st.stall = 0; st.go = 0; setPhase('sgo');
      say((c.incident.kind === 'crash' ? '교통사고' : '고장차량') + ' 현장 — 후방으로 접근합니다', 'alert', 2600);
    }
    function patrol(dt) {
      st.cool -= dt; st.scan -= dt;
      if (st.scan > 0) return;
      st.scan = 0.4;
      var inc = aheadIncident();
      if (inc) { goScene(inc); return; }
      if (st.cool > 0) return;
      if (st.kind === 'scene') { var made = spawnCrash(); if (made) goScene(made); return; }
      if (G.enforcement.state !== 'idle') return;
      var v = violatorAhead();
      if (v) {
        st.car = v; setPhase('spot');
        var id = G.enforcement.suspectOf(v);
        say('👁 위반 감지 — ' + (id ? G.enforcement.nameOf(id) : '확인 중'), 'alert', 2000);
      }
    }

    function endCase(why) {
      if (st.car) st.car._autoDone = true;
      if (G.enforcement.state !== 'idle' && G.enforcement.state !== 'release') G.enforcement.cancel(null);
      G.hud.setTarget(null);
      if (st.sirenOn !== undefined && G.player.siren && !st.sirenOn) sirenSet(false);
      st.sirenOn = undefined;
      if (why) say(why, 'warn', 2600);
      resume();
    }
    function sirenSet(on) { var p = G.player; p.setSiren(on); TG.audio.setSiren(on, 'wail'); G.hud.setSiren(on); }
    function openQuiz() {
      var c = st.car;
      if (!inList(c) || c.mode !== 'drive') { endCase(null); return; }
      st.sirenOn = !!G.player.siren; c._autoDone = true;
      var tier = G.response.tierOf(c);
      if (tier === 'C') {   // 이륜차·자전거·PM 단순 위반: 쫓지 않고 영상
        if (!c.violation) { endCase(null); return; }
        st.cases++; G.response.blackbox(c); G.hud.hint('💭 이륜차·자전거·PM 단순 위반은 추격하지 않는다 — 영상 기록'); endCase(null); return;
      }
      if (tier === 'A') G.response.radio(c);
      setPhase('quiz'); st.quiz = { t: 0, answered: false, id: null };
      if (!G.enforcement.quiz({ kind: 'car', car: c })) endCase(null);
    }
    // 객관식이 떠 있는 동안(게임이 멈춰 있다) — 읽을 시간을 두고 답을 누른다
    this.tickPaused = function (dt) {
      if (!st || G.state !== 'play') return;
      if (!G.pauseReasons.ticket || G.pauseReasons.menu) return;
      if (st.phase !== 'quiz') { self.off('직접 단속 — 오토를 풉니다'); return; }
      var q = st.quiz; q.t += dt;
      if (!q.answered && q.t > 2.2) {
        q.answered = true; q.t = 0; q.id = G.enforcement.answer();
        var b = document.querySelector('#ticketOptions .opt[data-id="' + q.id + '"]');
        if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        else { self.off('이 판단은 직접 해 주세요'); }
      } else if (q.answered && q.t > 5.5) {
        st.drunk = q.id === 'drunk';
        setPhase('chase'); st.crumbs = []; st.retreat = false; st.v = Math.max(0, G.player.vF || 0);
        G.hud.closeTicketNow();
        if (G.enforcement.state === 'idle' || G.enforcement.state === 'release') { st.cases++; endCase(null); }   // 위반 없음·주차 채증·영상 단속
      }
    };

    // 정차 유도: 대상이 지나간 자취를 따라가다가, 서면 그 뒤 같은 가로 자리에 선다
    function chase(dt) {
      var c = st.car, pl = G.player;
      if (!inList(c) || G.enforcement.target !== c) { endCase('대상을 놓쳤습니다'); return; }
      if (G.enforcement.state === 'await') { st.v = 0; hold(dt); setPhase('exit'); return; }
      if (st.pt > 100) { endCase('정차가 안 됩니다 — 이번 건은 접습니다'); return; }
      var cf = [Math.sin(c.heading), Math.cos(c.heading)], cr = [-cf[1], cf[0]], back = (c.len + pl.len) / 2 + 2.3;
      var gx = c.pos.x - cf[0] * back, gz = c.pos.z - cf[1] * back, dx = pl.pos.x - gx, dz = pl.pos.z - gz, a = dx * cf[0] + dz * cf[1], e = dx * cr[0] + dz * cr[1];
      var last = st.crumbs[st.crumbs.length - 1];
      if (!last || Math.hypot(c.pos.x - last.x, c.pos.z - last.z) > 1.2) st.crumbs.push({ x: c.pos.x, z: c.pos.z });
      var stopped = c.mode === 'stopped';
      st.goal = { x: gx, z: gz };
      if (!stopped || a < -16) {
        var pf = [Math.sin(pl.heading), Math.cos(pl.heading)];
        while (st.crumbs.length > 1) { var q = st.crumbs[0], qx = q.x - pl.pos.x, qz = q.z - pl.pos.z; if (qx * pf[0] + qz * pf[1] < 4.5) st.crumbs.shift(); else break; }
        var aim = st.crumbs[0] || { x: gx, z: gz };
        if ((aim.x - gx) * cf[0] + (aim.z - gz) * cf[1] > 0 || Math.hypot(aim.x - pl.pos.x, aim.z - pl.pos.z) < 4) aim = { x: gx + cf[0] * 3, z: gz + cf[1] * 3 };
        var gap = Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z) - back, vt = TG.clamp(gap * 0.7 + c.v, 0, 13);
        if (stopped) vt = Math.min(vt, Math.sqrt(Math.max(0, 4.4 * -a)) + 0.8);
        if (city.nearIntersectionZone(pl.pos.x, pl.pos.z)) vt = Math.min(vt, 8);
        approach(Math.atan2(aim.x - pl.pos.x, aim.z - pl.pos.z), vt, dt, null);
        st.status = '🚨 정차 유도 — 뒤따라갑니다 · ' + Math.round(gap) + 'm';
      } else if (st.retreat) {
        approach(c.heading - Math.atan2(e, 5), -1.8, dt, c);
        if (a < -10) st.retreat = false;
        st.status = '자리를 다시 잡습니다';
      } else {
        var vs = a < -0.25 ? Math.min(6, Math.sqrt(3.6 * (-a - 0.25)) + 0.5) : 0;
        approach(c.heading + Math.atan2(e, TG.clamp(-a * 0.55, 2.5, 10)), vs, dt, null);
        if (Math.abs(st.v) < 0.1) st.still = (st.still || 0) + dt; else st.still = 0;
        if (st.still > 5 && (Math.abs(e) > 1.8 || a > 1.2 || a < -8)) { st.still = 0; st.retreat = a > -8; }
        st.status = '대상 뒤에 정차합니다';
      }
    }
    function caseExit(dt) {
      hold(dt); st.status = '🚶 뒤를 살피고 내립니다';
      if (G.enforcement.state !== 'await') { endCase(null); return; }
      st.wait = (st.wait || 0) - dt;
      if (st.pt > 30) { self.off('뒤차가 끊이지 않습니다 — 직접 하차해 주세요'); return; }
      if (st.pt > 0.8 && st.wait <= 0) { st.wait = 1.2; if (!G.rearHazard()) { if (G.exitCar()) { st.foot = true; setPhase('foot'); } } }
    }
    function footTick(dt) {
      if (!G.afoot) { st.foot = false; if (st.phase !== 'merge') setPhase('merge'); return; }
      var mv = G.input.readMove();
      if (Math.hypot(mv.x || 0, mv.y || 0) > 0.35) { self.off('수동 — 걷기를 넘깁니다'); return; }
      if (st.phase === 'foot') {
        st.status = '🚶 위반 사항을 알립니다';
        if (G.enforcement.state !== 'await' && G.enforcement.state !== 'stopped' && G.enforcement.state !== 'yielding') {
          st.cases++;
          if (st.drunk) { self.off('음주 의심 — 측정 절차는 직접 해 주세요'); return; }
          setPhase('back');
        } else if (st.pt > 25) self.off('고지가 끝나지 않았습니다 — 직접 마무리해 주세요');
      } else if (st.phase === 'back') {
        st.status = '🚓 승차합니다';
        if (st.pt > 3.2 && !G.exitScene()) {
          if (G.enterCar()) { st.foot = false; st.v = 0; setPhase('merge'); }
          else self.off('직접 승차해 주세요');
        }
      }
    }
    function merge(dt) {
      hold(dt); G.player.signal = 'L'; st.status = '◀ 뒤를 보고 차로로 들어갑니다';
      if (st.pt > 1.5 && !G.rearHazard()) {
        if (st.sirenOn !== undefined && !st.sirenOn && G.player.siren) sirenSet(false);
        st.sirenOn = undefined;
        if (resume()) G.player.signal = null;
      } else if (st.pt > 40) self.off('뒤차가 끊이지 않습니다 — 직접 출발해 주세요');
    }

    // ---------- 사고·고장 현장 ----------
    function sceneGo(dt) {
      var c = st.car, pl = G.player;
      if (!inList(c) || !c.incident || c.incident.handled) { resume(); return; }
      var r = rel(c.pos, pl.pos, TG.DIR_HEADING[TG.headingToDir(c.heading)]);
      if (st.pilot.v > 0.3) st.go += dt;   // 신호 대기는 시간에 넣지 않는다(정말 막힌 것은 pilotStep 의 stall 이 잡는다)
      if (r.along < 8 || st.go > 45) { c._autoSkip = true; resume(); return; }
      var d = TG.headingToDir(c.heading), fr = city.frameAt(pl.pos.x, pl.pos.z, pl.heading);
      var same = fr.kind !== 'grid' || city.nodeAhead(pl.pos.x, pl.pos.z, d, 0) === city.nodeAhead(c.pos.x, c.pos.z, d, 0);
      if (r.along <= 72 && same && TG.headingToDir(pl.heading) === d && !city.nearIntersectionZone(pl.pos.x, pl.pos.z)) { st.v = st.pilot.v; setPhase('sapp'); return; }
      pilotStep(dt);
      if (st && st.phase === 'sgo') st.status = (st.pilot.v < 0.5 ? st.status : '현장으로') + ' · 현장까지 ' + Math.round(r.along) + 'm';
    }
    function sceneApproach(dt) {
      var c = st.car, pl = G.player;
      if (!inList(c) || !c.incident) { resume(); return; }
      var crash = c.incident.kind === 'crash', th = TG.DIR_HEADING[TG.headingToDir(c.heading)], cf = [Math.sin(th), Math.cos(th)], cr = [-cf[1], cf[0]];
      var back = crash ? TG.clamp(st.room - 3, 18, 37) : (c.len + pl.len) / 2 + 7, side = crash ? -1.1 : 0;
      var gx = c.pos.x - cf[0] * back + cr[0] * side, gz = c.pos.z - cf[1] * back + cr[1] * side;
      var dx = pl.pos.x - gx, dz = pl.pos.z - gz, a = dx * cf[0] + dz * cf[1], e = dx * cr[0] + dz * cr[1];
      st.goal = { x: gx, z: gz };
      var vt = a < -0.3 ? Math.min(9, Math.sqrt(4.4 * (-a - 0.3)) + 0.4) : 0;
      // 사고 현장은 마지막 몇 m 에서 머리를 비스듬히 — 순찰차를 방패로(laws incidentScene.shield)
      approach(crash && a > -7.5 ? th - 0.28 : th + Math.atan2(e, TG.clamp(-a * 0.55, 4, 12)), vt, dt, null);
      st.status = crash ? '🛡 현장 후방에 비스듬히 정차' : '고장차 뒤에 정차';
      if (Math.abs(st.v) < 0.1) st.still = (st.still || 0) + dt; else st.still = 0;
      if ((a > -0.6 && Math.abs(st.v) < 0.1) || st.still > 6) {
        var along = rel(c.pos, pl.pos, th).along;
        if (along > 3 && along < (crash ? 62 : 22)) { st.v = 0; st.still = 0; st.radio = false; st.act = 2.4; setPhase('swork'); }
        else if (st.still > 12) self.off('현장 앞이 막혀 있습니다 — 직접 접근해 주세요');
      }
    }
    function sceneWork(dt) {
      var c = st.car, pl = G.player;
      hold(dt);
      if (!inList(c) || !c.incident) { setPhase('sclear'); return; }
      if (st.sirenOn === undefined) st.sirenOn = !!pl.siren;
      if (!pl.siren) sirenSet(true);
      if (!pl.hazard) G.setHazard(true);
      if (c.incident.handled) { st.scenes++; setPhase('sclear'); return; }
      if (!st.radio && st.pt > 1) { st.radio = true; G.response.radio(c); }
      st.act -= dt;
      if (st.radio && st.pt > 3 && st.act <= 0) {
        st.act = 2.8;
        var nx = G.iscene.next(c);
        if (nx.step !== 'done' && G.sceneCar() === c) G.sceneAct();
        st.status = nx.step === 'cone' ? '🚧 라바콘 ' + nx.closed + '/' + nx.need + ' 차로' : nx.step === 'flare' ? '🔥 불꽃신호기' : '✅ 안전조치 확인';
      }
      if (st.pt > 60) self.off('안전조치가 끝나지 않았습니다 — 직접 마무리해 주세요');
    }
    function sceneClear(dt) {
      var c = st.car;
      hold(dt); st.status = '견인·구급 인계 — 현장 정리';
      if (inList(c) && st.pt < 15) return;
      if (inList(c) && c.incident && c.incident.handled) G.traffic.remove(c);
      if (G.iscene) G.iscene.clear();
      G.setHazard(false);
      setPhase('merge');
    }

    // ---------- 매 걸음 ----------
    this.tick = function (dt) {
      if (!st) return;
      if (G.state !== 'play' || !MODES_OK[G.mode]) { self.off(null, true); return; }
      st.t += dt; st.pt += dt;
      if (st.foot) footTick(dt);
      else if (G.afoot) self.off('직접 하차 — 오토를 풉니다');
      panelT -= dt; if (panelT <= 0 && st) { panelT = 0.25; paintPanel(); }
      drawFx();
    };
    // 차 안: 사람 입력이 없으면 순찰차를 몰고 true(= 평소 운전 물리를 건너뛴다)
    this.drive = function (dt, inp) {
      if (!st) return false;
      if (Math.abs(inp.steer || 0) > 0.35 || (inp.throttle || 0) > 0.3 || (inp.brake || 0) > 0.3 || (inp.reverse || 0) > 0) { self.off('수동 전환'); return false; }
      var ph = st.phase;
      if (ph === 'patrol') { pilotStep(dt); if (st) patrol(dt); }
      else if (ph === 'spot') { pilotStep(dt); if (st && st.pt > 1.4) openQuiz(); }
      else if (ph === 'quiz') { hold(dt); if (G.enforcement.state !== 'quiz') endCase(null); }
      else if (ph === 'chase') chase(dt);
      else if (ph === 'exit') caseExit(dt);
      else if (ph === 'merge') merge(dt);
      else if (ph === 'sgo') sceneGo(dt);
      else if (ph === 'sapp') sceneApproach(dt);
      else if (ph === 'swork') sceneWork(dt);
      else if (ph === 'sclear') sceneClear(dt);
      else hold(dt);
      return true;
    };
    // 사람과 닿았을 때(옆에서 걸어 들어온 경우) — 근무를 끝내지 않고 선다
    this.brake = function () { if (st) { st.v = 0; if (st.pilot) st.pilot.v = 0; G.player.vx = G.player.vz = G.player.vF = 0; } };

    // ---------- 화면: 갈 길(파란 띠) · 대상 고리 · 상태 칸 ----------
    var SEG = 28;
    function ensureFx() {
      if (ribbon) return;
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3));
      var idx = []; for (var i = 0; i < SEG - 1; i++) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      g.setIndex(idx);
      ribbon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2f8cff, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }));
      ribbon.frustumCulled = false; ribbon.renderOrder = 2; G.scene.add(ribbon);
      ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.2, 32), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.renderOrder = 3; G.scene.add(ring);
    }
    function hideFx() { if (ribbon) ribbon.visible = false; if (ring) ring.visible = false; }
    function pathPoints() {
      var pl = G.player, pts = [{ x: pl.pos.x, z: pl.pos.z }], f = [Math.sin(pl.heading), Math.cos(pl.heading)], i;
      if ((st.phase === 'patrol' || st.phase === 'spot' || st.phase === 'sgo') && st.pilot) {
        var c = st.pilot;
        for (i = c.idx; i < c.path.length && pts.length < 40; i++) { var p = c.path[i]; if ((p.x - pl.pos.x) * f[0] + (p.z - pl.pos.z) * f[1] > 1) pts.push(p); }
        if (pts.length < 2) pts.push({ x: pl.pos.x + f[0] * 30, z: pl.pos.z + f[1] * 30 });
      } else if ((st.phase === 'chase' || st.phase === 'sapp') && st.goal) {
        if (st.phase === 'chase') for (i = 0; i < st.crumbs.length; i++) { var q = st.crumbs[i]; if ((q.x - st.goal.x) * f[0] + (q.z - st.goal.z) * f[1] < 0) pts.push(q); }
        pts.push(st.goal);
      } else return null;
      return pts;
    }
    function drawFx() {
      if (!st) { hideFx(); return; }
      ensureFx();
      var pts = st.foot ? null : pathPoints();
      if (!pts) ribbon.visible = false;
      else {
        var arr = ribbon.geometry.attributes.position.array, seg = 0, acc = 0, S0 = 3.2, STEP = 1.5, y = G.player.y + 0.09, lastD = [0, 1];
        for (var n = 0; n < SEG; n++) {
          var s = S0 + n * STEP;
          while (seg < pts.length - 2 && acc + Math.hypot(pts[seg + 1].x - pts[seg].x, pts[seg + 1].z - pts[seg].z) < s) { acc += Math.hypot(pts[seg + 1].x - pts[seg].x, pts[seg + 1].z - pts[seg].z); seg++; }
          var A = pts[seg], B = pts[seg + 1], L = Math.hypot(B.x - A.x, B.z - A.z) || 1, t = TG.clamp((s - acc) / L, 0, 1);
          lastD = [(B.x - A.x) / L, (B.z - A.z) / L];
          var x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t, w = 0.75 * (1 - n / SEG * 0.55), o = n * 6;
          var yy = (A.y !== undefined && B.y !== undefined) ? A.y + (B.y - A.y) * t + 0.12 : y;
          arr[o] = x - lastD[1] * w; arr[o + 1] = yy; arr[o + 2] = z + lastD[0] * w; arr[o + 3] = x + lastD[1] * w; arr[o + 4] = yy; arr[o + 5] = z - lastD[0] * w;
        }
        ribbon.geometry.attributes.position.needsUpdate = true; ribbon.visible = true;
      }
      var tg = st.car && inList(st.car) ? st.car : null;
      ring.visible = !!tg;
      if (tg) { ring.position.set(tg.pos.x, (tg.y || 0) + 0.12, tg.pos.z); var k = 1 + 0.08 * Math.sin(st.t * 7); ring.scale.set(k, k, 1); ring.material.color.setHex(tg.incident ? 0xffa21a : 0xff3b30); }
    }
    function paintPanel() {
      var pn = $('autoPanel'), btn = $('btnAuto');
      document.body.classList.toggle('autoon', !!st);
      if (btn) btn.classList.toggle('active', !!st);
      if (!pn) return;
      var row = $('autoRow'), line = st ? '🤖 ' + st.status : '';
      if (row && row.textContent !== line) row.textContent = line;
      var t = $('autoTitle'), s = $('autoStat');
      if (t) t.textContent = st ? (st.kind === 'scene' ? '🤖 오토 · 사고처리' : '🤖 오토 · 순찰 단속') : '🤖 오토 — 무엇을 맡길까';
      if (s) s.textContent = st ? st.status + (st.cases || st.scenes ? ' · 단속 ' + st.cases + ' · 현장 ' + st.scenes : '') : '핸들·가속·제동을 만지면 수동 · 점수에 안 넣음';
      var bs = pn.querySelectorAll('[data-auto]');
      for (var i = 0; i < bs.length; i++) { var k = bs[i].getAttribute('data-auto'); bs[i].classList.toggle('sel', !!st && st.kind === k); if (k === 'off') bs[i].textContent = st ? '✖ 끄기' : '닫기'; }
    }
    function closePanel() { var pn = $('autoPanel'); if (pn) pn.hidden = true; }
    this.openPanel = function () { var pn = $('autoPanel'); if (!pn) return; pn.hidden = !pn.hidden; paintPanel(); };
    this.bind = function (input) {
      var pn = $('autoPanel'), btn = $('btnAuto');
      if (btn) input.bindTap(btn, function () { if (G.state === 'play' && !G.paused) self.openPanel(); });
      if (pn) [].forEach.call(pn.querySelectorAll('[data-auto]'), function (b) {
        input.bindTap(b, function () {
          var k = b.getAttribute('data-auto');
          if (k === 'off') { if (st) self.off(); closePanel(); return; }
          if (self.start(k)) closePanel(); else paintPanel();
        });
      });
    };
    this.reset = function () { if (st) self.off(null, true); closePanel(); hideFx(); document.body.classList.remove('autoon'); };
  };
})();
