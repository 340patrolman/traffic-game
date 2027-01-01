// 🤖 오토 모드(v0.10.176) — 소유자 「오토모드도 만들어줘 단속을 하거나 사고처리를 하거나 FSD같이」.
//
// 순찰차가 스스로 달린다. 길은 **보이지 않는 준법 교통 AI(길잡이)** 가 잡는다(traffic.makePilot) — 신호·정지선·보행자·앞차는
// 다른 차와 같은 규칙이다. 단속은 위반 발견 → 객관식 → 정차 유도 → 뒤에 정차 → 하차 고지 → 승차, 사고 처리는
// 후방 정차 → 📡 무전 → 🚧 라바콘(→ 🔥) → 안전조치 완료를 **사람이 누르는 것과 같은 단추·같은 판정**으로 밟는다.
//
// 오토 중에는 점수·감점·경력·오답 노트에 넣지 않는다. 운전 입력(핸들·가속·제동)이 들어오면 바로 사람에게 넘긴다.
// 아직 못 하는 것: 음주 측정 절차·견인(사람에게 넘긴다) · 추격(달아나는 차는 쫓지 않는다).
//
// 🎓 연습 오토(v0.10.177 · practice) — 소유자 「직접 운전할 수도 있지만 오토모드로 주행 중 여러 상황을 처리하는 연습」.
// 운전(순항·정차 유도·후방 정차·합류)만 오토가 하고 **판단과 조치는 사람이 누른다**: 객관식 · 🚶 하차/승차 · 음주 절차 ·
// 🚨 경광등 · ⚠ 비상등 · 📡 무전 · 🚧 라바콘. 상황은 순서표(DECK)대로 앞에 놓고, 정답이 새는 안내는 감춘다.
// 점수·경력은 넣지 않는다. 틀린 판단은 오답 노트에 남긴다.
// 수치(감속·간격·시간)는 모두 게임 설계값이다. 법령 문구는 여기 없다.
(function () {
  var MODES_OK = { patrol: 1, open: 1 };
  var KIND_KO = { learn: '🎬 자동운전 근무', practice: '🎓 상황 연습', enforce: '순찰·단속', scene: '사고처리' };
  // 🎓 연습 상황 순서표(게임 설계값) — decoy 는 거치대 휴대전화(적법): 「위반 없음」을 고르는 연습
  var DECK = [
    { id: 'phone', car: { type: 'sedan', trait: 'phone' } },
    { id: 'crash', scene: 'crash' },
    { id: 'drunk', car: { type: 'sedan', trait: 'drunk' } },
    { id: 'mount', car: { type: 'suv', trait: null, mount: true }, decoy: true },
    { id: 'parking', parked: true },
    { id: 'seatbelt', car: { type: 'sedan', trait: 'nobelt' } },
    { id: 'broken', scene: 'broken' },
    { id: 'pm', car: { type: 'pm', trait: null, pmHelmet: false }, edge: true },
    { id: 'animal', car: { type: 'hatch', trait: 'animal' } },
    { id: 'tint', car: { type: 'sedan', trait: 'tint' } }
  ];
  /* 🎬 자동운전 근무(v0.10.204 · learn) — 소유자(2026-12-26) 「게임 운전도 되도록이면 조작은 자동운전으로 하고 어떻게 단속 사고 조치등을 하는지등을 보여주고 할수 있게 하는게 목적」.
     운전은 모두 오토가 한다. 처음 만나는 일은 **시범**(오토가 끝까지 보여 준다) → **직접**(같은 일을 사람이 판단하고 누른다). 네 가지를 하면 한 근무가 끝난다.
     걸음 이름은 단추와 화면 안내에 쓰는 짧은 말이다(법령 문구는 여기 없다). 운전대를 만지면 전처럼 바로 직접 운전으로 바뀐다. */
  var STEPS = {
    enf: ['위반 확인', '오른쪽 끝에 세우기', '뒤에 서기', '보도 쪽으로 내리기', '위반 알리기', '다시 순찰'],
    crash: ['뒤에 비스듬히 서기', '경광등·비상등', '무전', '블랙박스', '필요하면 사진', '바로 가차로로', '면허증·보험·음주'],
    broken: ['뒤에 서기', '경광등·비상등', '무전', '안전조치'],
    park: ['위반 확인', '사진으로 남기기', '다시 순찰']
  };
  var LESSON = {
    phone: ['운전 중 휴대전화', 'enf'], seatbelt: ['안전띠', 'enf'], tint: ['창유리 확인', 'enf'], animal: ['운전석의 반려동물', 'enf'], mount: ['거치대 휴대전화', 'enf'],
    drunk: ['비틀거리는 차', 'enf'], pm: ['전동킥보드', 'park'], parking: ['주정차', 'park'], crash: ['교통사고', 'crash'], broken: ['고장차', 'broken']
  };
  var SHIFTS = [['phone', 'crash', 'parking', 'drunk'], ['seatbelt', 'broken', 'pm', 'crash'], ['mount', 'animal', 'crash', 'tint']];
  // 💛 일을 마치면 그 일로 마음을 놓은 사람이 한마디 한다(v0.10.229 · 지어낸 사람과 말 · 법 이야기는 넣지 않는다)
  var THANK = {
    phone: ['횡단보도 앞 아이', '이제 앞을 보고 가시네요!'], seatbelt: ['운전자의 딸', '우리 아빠 지켜 주셔서 고맙습니다.'], tint: ['길 건너던 할머니', '이제 서로 눈이 보여서 안심이에요.'], animal: ['운전자', '초코는 뒷자리에 앉힐게요. 고맙습니다.'], mount: ['운전자', '꼼꼼히 봐 주셔서 고맙습니다.'],
    drunk: ['건너편 상인', '그 차가 그냥 갔으면 어쩔 뻔했어요.'], pm: ['킥보드 이용자', '안전모를 꼭 쓸게요.'], parking: ['휠체어를 탄 시민', '이제 길이 보여서 건널 수 있어요.'], crash: ['사고 운전자', '와 주셔서 이제야 숨이 쉬어져요.'], broken: ['고장차 운전자', '뒤에서 지켜 주셔서 안 무서웠어요.']
  };
  var NODEMO = { drunk: 1, mount: 1 };   // 음주 측정은 사람이 하는 절차라 처음부터 직접, 거치대는 「위반 없음」을 스스로 가려내는 판단
  TG.Auto = function (G) {
    var self = this, st = null, ribbon = null, ring = null, panelT = 0;
    var cfg = G.cfg, city = G.city, cued = null;
    function $(id) { return document.getElementById(id); }
    // 지금 판단과 조치를 사람이 하는가 — 연습 오토, 또는 자동운전 근무의 「직접」 차례
    function mine() { return !!st && (st.kind === 'practice' || (st.kind === 'learn' && !st.demo)); }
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
    this.practice = function () { return !!st && (st.kind === 'practice' || st.kind === 'learn'); };   // 근무 시계·사건 감독을 세우는 판
    this.mine = mine;
    // 💛 일하는 동안 옆을 무사히 지나간 차를 센다(순찰차 기준 34m 안에 왔다가 48m 밖으로 · js/real-heart.js 와 같은 거리)
    function safeCount() {
      if (!st || st.kind !== 'learn' || !st.L || !/^(exit|foot|back|swork|sclear)$/.test(st.phase)) return; var p = G.player.pos;
      G.traffic.cars.forEach(function (c) { if (c === st.car || c.incident || c.mode === 'parked' || c.mode === 'stopped') return; var d = Math.hypot(c.pos.x - p.x, c.pos.z - p.z); if (d < 34) c._hh = st.L; else if (c._hh === st.L && d > 48) { c._hh = null; st.L.safe = (st.L.safe || 0) + 1; } });
    }
    // 🖐 시범에서도 「무슨 위반일까요?」는 사람이 먼저 골라 본다(v0.10.229) — 첫 질문까지 1분 47초 걸리던 것. 틀려도 그 단추만 꺼지고, 안 고르면 시범이 대신 고른다
    document.addEventListener('pointerdown', function (e) {
      if (!st || st.kind !== 'learn' || !st.demo || st.phase !== 'quiz' || !st.quiz || st.quiz.answered || !e.isTrusted && !e.byHand) return; var b = e.target && e.target.closest && e.target.closest('#ticketOptions .opt'); if (!b) return; var id = b.getAttribute('data-id');
      var al = st.car && st.car.violation && st.car.violation.also || []; if (id === G.enforcement.answer() || al.indexOf(id) >= 0) { st.quiz.answered = true; st.quiz.hand = true; st.quiz.id = id; st.quiz.t = 0; if (G.hud.pop) G.hud.pop('눈썰미가 좋아요', 'good'); return; }
      e.preventDefault(); e.stopPropagation(); st.quiz.t = Math.min(st.quiz.t, 2.5); b.classList.add('no'); b.disabled = true; if (TG.audio.bad) TG.audio.bad();
    }, true);
    this.lesson = function () { return st && st.L ? { id: st.L.list[st.L.i], i: st.L.i, n: st.L.list.length, demo: !!st.demo, step: st.L.step, done: st.L.done.slice(), wait: !!st.L.card } : null; };
    this.state = function () { return st ? { kind: st.kind, phase: st.phase, car: st.car ? st.car.id : null, want: st.want ? st.want.id : null, cases: st.cases, scenes: st.scenes, right: st.right, total: st.total, deck: st.deck, t: +st.t.toFixed(1), status: st.status, idle: +(st.idle || 0).toFixed(1), head: st.head || null } : null; };

    // ---------- 켜고 끄기 ----------
    this.start = function (kind) {
      if (G.state !== 'play' || !G.player) return false;
      if (!MODES_OK[G.mode]) { say('오토는 순찰 근무·오픈 순찰에서 켭니다', 'warn'); return false; }
      if (TG.mode && TG.mode.sim) { say('시뮬레이션 모드에서는 켜지 않습니다', 'warn'); return false; }
      if (G.afoot) { say('승차한 뒤에 켭니다', 'warn'); return false; }
      if (st) { st.kind = kind; st.cool = 1; st.want = null; say(KIND_KO[kind] + '(으)로 바꿉니다'); if (kind === 'learn') learnStart(); else { st.L = null; st.demo = false; lessonHide(); } if (kind === 'practice') practiceHint(); paintPanel(); return true; }
      if (G.enforcement.state !== 'idle' && G.enforcement.state !== 'release') { say('지금 하던 단속을 마치고 켭니다', 'warn'); return false; }
      var pilot = G.traffic.makePilot(G.player);
      if (!pilot) { say('도로 위에서 켜 주세요', 'warn'); return false; }
      st = { kind: kind, phase: 'patrol', pilot: pilot, car: null, t: 0, pt: 0, cool: 3, scan: 0, stall: 0, hold: 0, cases: 0, scenes: 0, status: '', v: pilot.v, snap: JSON.stringify(G.stats || {}), right: 0, total: 0, deck: (TG.save.get('autodeck', 0) | 0) % DECK.length, want: null, wantT: 0, decoy: false, fail: 0 };
      if (G.emergOn && G.setEmerg) G.setEmerg(false);
      closePanel();   // 달리는 동안은 계기 칸 한 줄만 — 🤖 을 누르면 고르는 칸
      if (kind === 'learn') learnStart();
      else if (kind === 'practice') { say('연습 오토 — 운전은 오토, 판단과 조치는 직접 · 근무 시계는 선다', 'good', 3200); practiceHint(); }
      else {
        say(kind === 'scene' ? '오토 사고처리 — 현장까지 스스로 갑니다' : '오토 순찰 — 위반을 보면 스스로 단속합니다', 'good', 2800);
        G.hud.hint('핸들·가속·제동을 만지면 바로 수동 · 오토 중에는 점수에 넣지 않는다');
      }
      paintPanel();
      return true;
    };
    // ---------- 🎬 자동운전 근무: 시범 → 직접, 네 가지 ----------
    function byId(id) { for (var i = 0; i < DECK.length; i++) if (DECK[i].id === id) return DECK[i]; return DECK[0]; }
    function learnStart() {
      var n = TG.save.get('learnShift', 0) | 0; st.L = { list: SHIFTS[n % SHIFTS.length].slice(), i: 0, done: [], dealt: false, tries: 0, step: 0, card: null, S: null, safe: 0, got: [], kn: {} };
      var wr = G.career && G.career.wrongList ? G.career.wrongList() : [], MISS = { phone: 'phone', seatbelt: 'seatbelt', animal: 'animal', tint: 'tint', parking: 'parking', pmHelmet: 'pm', pm: 'pm', drunk: 'drunk' };   // 📒 지난 근무에서 놓친 위반은 이번 근무 끝에 한 번 더(뺀 일은 없다 · v0.10.230)
      for (var i = 0; i < wr.length; i++) { var m = MISS[wr[i].id]; if (m && st.L.list.indexOf(m) < 0) { st.L.back = st.L.list.length; st.L.list.push(m); break; } }
      if (TG.Know) ['crash', 'broken', 'enf'].forEach(function (s) { st.L.kn[s] = TG.Know.plan(s, 2).map(function (p) { return p.id; }); });
      st.demo = false; st.deck = 0; learnSet(false); G.hud.hint('운전은 자동입니다 · 판단과 조치만 하면 됩니다 · 운전대를 만지면 직접 운전');
    }
    function seen() { return TG.save.get('learnSeen', {}) || {}; }
    function learnSet(again) {   // 이번 일의 차례를 정한다: 처음 보는 갈래면 시범부터
      var L = st.L, id = L.list[L.i], kind = LESSON[id][1]; L.S = byId(id); L.dealt = false; L.step = 0; st.want = null;
      st.demo = again ? true : !NODEMO[id] && !seen()[kind]; L.showed = st.demo;
      card(st.demo ? 'demo' : 'go');
    }
    // 📒 현장 수첩: 직접 차례에 그 순간 한 번 멈추고 먼저 고르게 한다(js/know.js). 이번 근무에서 묻기로 한 것만, 한 번씩
    function know(id, site) {
      var L = st.L, a = L && L.kn && L.kn[site]; if (!a || !TG.Know || !mine() || TG.Know.open()) return; var i = a.indexOf(id); if (i < 0) return; a.splice(i, 1); G.setPaused(true, 'know');
      var ok = TG.Know.ask(id, site, function (r) { L.got.push(r); G.setPaused(false, 'know'); }, { good: function () { if (TG.audio.good) TG.audio.good(); }, bad: function () { if (TG.audio.bad) TG.audio.bad(); } }); if (!ok) G.setPaused(false, 'know');
    }
    this.learned = function (id, ok) { if (TG.Know && st && st.L && mine() && !st.L.got.some(function (g) { return g.id === id; })) st.L.got.push(TG.Know.mark(id, 'enf', ok)); };
    function learnNext() {   // 한 일이 끝나고 다시 순찰을 시작할 때
      var L = st.L; if (!L || !L.dealt) return; L.dealt = false; var got = st.cases > L.c0 || st.scenes > L.s0;
      if (!got) { if (++L.tries < 3) { stageOut(); return; } }   // 놓쳤으면 같은 일을 다시 놓는다
      L.tries = 0;
      if (st.demo) { var s = seen(); s[LESSON[L.list[L.i]][1]] = 1; TG.save.set('learnSeen', s); st.demo = false; L.step = 0; card('mine'); return; }
      L.done.push({ id: L.list[L.i], ok: got && (LESSON[L.list[L.i]][1] === 'crash' || LESSON[L.list[L.i]][1] === 'broken' || st.right > L.r0) }); learnAdvance();
    }
    function learnSkip() { st.L.tries = 0; if (st.demo) { st.demo = false; card('mine'); } else { st.L.done.push({ id: st.L.list[st.L.i], ok: false, skip: true }); learnAdvance(); } }
    function learnAdvance() {
      var L = st.L; if (++L.i >= L.list.length) { L.i = L.list.length - 1; TG.save.set('learnShift', (TG.save.get('learnShift', 0) | 0) + 1); card('end'); return; }
      learnSet(false); L.card.kind = st.demo ? 'demo' : 'go'; L.card.good = L.done[L.done.length - 1];
    }
    function card(kind) { st.L.card = { kind: kind, t: 0 }; if (kind !== 'end') stageOut(); lessonPaint(true); }
    /* 🎬 일마다 무대를 옮긴다: 화면이 잠깐 어두워진 사이 순찰차를 「교차로를 막 지난 긴 길」 로 — 신호와 지도 끝을 기다리지 않고 바로 일이 시작된다.
       놓칠 때마다 다시 달려 찾던 시간(한 가지에 1~2분)을 없앤다. 자리를 못 찾으면 달리던 곳에서 그대로 한다 */
    function stageOut() { var f = $('lessonFade'); st.L.stage = 0.42; if (f) f.classList.add('on'); }
    function stageTick(dt) {
      var L = st.L; if (!L || !(L.stage > 0)) return false; L.stage -= dt; if (L.stage > 0) return true;
      L.stage = 0; if (L.settle) { var w = L.settle; L.settle = 0; if (w === 2) toScene(); else settle(); } else if (st.phase === 'patrol') stageMove(); var f = $('lessonFade'); if (f) f.classList.remove('on'); return false;
    }
    /* 뒤에 서지 못하고 오래 맴돌면(좁은 자리 · 서로 길을 막은 교차로) 화면이 잠깐 어두워진 사이 바른 자리로 옮긴다 — 시범이 헤매지 않게 */
    function settle() {
      var c = st.car, pl = G.player; if (st.phase !== 'chase' || !inList(c)) return;
      var h = c.heading, f = [Math.sin(h), Math.cos(h)], r = [-f[1], f[0]], stop = c.mode === 'stopped', b = stop ? (c.len + pl.len) / 2 + 4.4 : 17, fc = city.frameAt(c.pos.x, c.pos.z, h);
      var x = c.pos.x - f[0] * b, z = c.pos.z - f[1] * b, fr = city.frameAt(x, z, h);
      if (stop && fr.kind === 'grid' && fr.axis === fc.axis && fr.idx === fc.idx && !city.nearIntersectionZone(x, z)) { var e = Math.min(fr.shoulder, city.halfOf(fr.axis, fr.idx) - 1.25) - fr.lateral; x += r[0] * e; z += r[1] * e; }
      for (var i = G.traffic.cars.length - 1; i >= 0; i--) { var o = G.traffic.cars[i]; if (o !== c && !o.incident && Math.hypot(o.pos.x - x, o.pos.z - z) < 7) G.traffic.remove(o); }
      pl.teleport(x, z, h); pl.vF = pl.vx = pl.vz = 0; if (pl.resync) pl.resync();
      st.v = 0; st.crumbs = []; st.retreat = false; st.still = 0; if (G.camSnap) G.camSnap();
    }
    function stuckRoll(ph, dt) {   // 순찰·현장 가는 길에 신호와 사람을 8초 넘게 기다리면 무대를 옮긴다(현장 가는 길은 현장 60m 뒤로)
      var L = st.L; if (L.card || (ph !== 'patrol' && ph !== 'sgo')) { L.rT = L.rN = 0; return false; }
      L.rT = st.pilot && st.pilot.v < 0.4 ? (L.rT || 0) + dt : Math.max(0, (L.rT || 0) - dt * 2);
      if (L.rT > 2.5 && !L.rG && G.signals.set) { var pd = TG.headingToDir(G.player.heading), nd = city.nodeAhead(G.player.pos.x, G.player.pos.z, pd, 0), sp = stopPoint(st.pilot); L.rG = 12; if (nd && sp && sp.color !== 'green') G.signals.set(nd, pd % 2 ? 'h' : 'v', sp.m === 'L' || sp.m === 'U' ? 'left' : 'green'); }   // 긴 빨간불이면 내 쪽을 초록으로
      L.rG = Math.max(0, (L.rG || 0) - dt);
      if (L.rT < 8 || L.rN > 3) return false;
      L.rT = 0; L.rN = (L.rN || 0) + 1; if (ph === 'sgo') L.settle = 2; stageOut(); return true;
    }
    function toScene() {   // 사고·고장 현장 60m 뒤 — 같은 길, 사이에 교차로가 없을 때만
      var c = st.car, pl = G.player; if (st.phase !== 'sgo' || !inList(c)) return;
      var d = TG.headingToDir(c.heading), h = TG.DIR_HEADING[d], f = TG.DIR_VEC[d], r = [-f[1], f[0]], fc = city.frameAt(c.pos.x, c.pos.z, h); if (fc.kind !== 'grid') return;
      for (var b = 62; b >= 34; b -= 4) {
        var x = c.pos.x - f[0] * b, z = c.pos.z - f[1] * b, fr = city.frameAt(x, z, h); if (fr.kind !== 'grid' || fr.axis !== fc.axis || fr.idx !== fc.idx || city.nearIntersectionZone(x, z)) continue;
        var e = city.laneOff(fc.axis, fc.idx, city.lanesOf(fc.axis, fc.idx) - 1) - fr.lateral; x += r[0] * e; z += r[1] * e;
        for (var i = G.traffic.cars.length - 1; i >= 0; i--) { var o = G.traffic.cars[i]; if (o !== c && !o.incident && Math.hypot(o.pos.x - x, o.pos.z - z) < 9) G.traffic.remove(o); }
        pl.teleport(x, z, h); if (pl.resync) pl.resync(); st.v = 6; var p = G.traffic.makePilot(pl, undefined, { straight: true }); if (p) { p.v = 6; st.pilot = p; } st.stall = 0; if (G.camSnap) G.camSnap(); return;
      }
    }
    function stuckCheck(c, dt) {   // 🎬 자동운전 근무에서만
      var L = st.L; if (!L || L.stage > 0) return false;
      if (L.sc !== c) { L.sc = c; L.sT = L.sN = 0; L.sG = -99; }
      if (c.mode === 'stopped') { L.sT = Math.max(L.sT, 0) + dt; } else L.sT = c.v < 0.3 && Math.abs(st.v) < 0.3 ? L.sT + dt * 2 : 0;
      L.sG -= dt;   // 앞 신호를 이 차가 가는 쪽 초록으로 — 빨간불에 나란히 선 채로 1분을 기다리지 않게(처음 한 번 · 서 있으면 9초마다)
      if (c.mode !== 'stopped' && L.sG <= 0 && G.signals.set && (L.sG < -90 || L.sT > 2)) {
        var d = TG.headingToDir(c.heading), n = city.nodeAhead(c.pos.x, c.pos.z, d, 0); L.sG = 9;
        if (n) G.signals.set(n, d % 2 ? 'h' : 'v', c.dbg && /:[LU]/.test(c.dbg.ap || '') ? 'left' : 'green');
      }
      if (L.sT < 11) return false;
      L.sT = 0; L.sN++; if (L.sN > 3) return false;
      L.settle = 1; stageOut(); return true;
    }
    function stageMove() {
      var pl = G.player, list = [], xs = city.xs, zs = city.zs, need = LESSON[st.L.list[st.L.i]][1] === 'enf' ? 2 : 3;
      function add(axis, i, a, b, dir) {   // a = 막 지난 교차로 · b = 앞 교차로(같은 길)
        var N = axis === 'v' ? city.nodes[i] && city.nodes[i][a] : city.nodes[a] && city.nodes[a][i], M = axis === 'v' ? city.nodes[i] && city.nodes[i][b] : city.nodes[b] && city.nodes[b][i]; if (!N || !M) return;
        var n = city.lanesOf(axis, i); if (n < need) return; var len = Math.abs(axis === 'v' ? M.z - N.z : M.x - N.x); if (len < 60) return;
        var f = TG.DIR_VEC[dir], r = [-f[1], f[0]], off = city.laneOff(axis, i, n > 2 ? 1 : 0), go = Math.max(city.crossHalf(N, dir) + 9, st.L.list[st.L.i] === 'parking' ? len - 118 : 0), x = N.x + f[0] * go + (axis === 'v' ? r[0] * off : 0), z = N.z + f[1] * go + (axis === 'h' ? r[1] * off : 0);
        if (!city.nodeAhead(M.x + f[0] * 25, M.z + f[1] * 25, dir, 0) && len < 170) return;   // 한 블록 더 있어야 넉넉하다
        if (city.frameAt(x, z, TG.DIR_HEADING[dir]).school) return;
        list.push({ x: x, z: z, d: dir, N: M, axis: axis, w: Math.min(len, 260) + n * 14 - Math.hypot(x - pl.pos.x, z - pl.pos.z) * 0.12 + (G.traffic.rng ? 0 : Math.random() * 40) });
      }
      for (var i = 0; i < xs.length; i++) for (var j = 0; j + 1 < zs.length; j++) { add('v', i, j, j + 1, 0); add('v', i, j + 1, j, 2); }
      for (var k = 0; k < zs.length; k++) for (var m = 0; m + 1 < xs.length; m++) { add('h', k, m, m + 1, 1); add('h', k, m + 1, m, 3); }
      list = list.filter(function (q) { return !st.L.last || Math.hypot(q.x - st.L.last.x, q.z - st.L.last.z) > 30; }).sort(function (a, b) { return b.w - a.w; });
      for (var t = 0; t < Math.min(6, list.length); t++) {
        var q = list[t], h = TG.DIR_HEADING[q.d], f2 = TG.DIR_VEC[q.d];
        for (var c = G.traffic.cars.length - 1; c >= 0; c--) { var o = G.traffic.cars[c], dx = o.pos.x - q.x, dz = o.pos.z - q.z, al = dx * f2[0] + dz * f2[1], la = Math.abs(-dx * f2[1] + dz * f2[0]); if (o !== G.enforcement.target && !o.incident && al > -24 && al < 62 && la < 13 && dot(o, h) > 0.5) G.traffic.remove(o); }
        pl.teleport(q.x, q.z, h); pl.vF = 8; pl.vx = f2[0] * 8; pl.vz = f2[1] * 8; if (pl.resync) pl.resync(); st.v = 8;
        var p = G.traffic.makePilot(pl, undefined, { straight: true }); if (!p) continue;
        p.v = 8; st.pilot = p; st.stall = st.hold = 0; st.L.last = { x: q.x, z: q.z }; if (G.signals.set) G.signals.set(q.N, q.axis, 'green'); if (G.camSnap) G.camSnap(); return true;
      }
      return false;
    }
    // 지금 몇째 걸음인가
    function lessonStep() {
      var L = st.L, k = LESSON[L.list[L.i]][1], ph = st.phase, c = st.car;
      if (k === 'park') return ph === 'patrol' && !st.want ? 0 : ph === 'spot' || ph === 'patrol' ? 0 : ph === 'quiz' ? 1 : 2;
      if (k === 'enf') return ph === 'patrol' || ph === 'spot' || ph === 'quiz' ? 0 : ph === 'chase' ? (c && c.mode === 'stopped' ? 2 : 1) : ph === 'exit' ? 3 : ph === 'foot' ? 4 : 5;
      if (ph === 'sgo' || ph === 'sapp' || ph === 'patrol') return 0;
      if (ph !== 'swork' || !c || !c.incident) return STEPS[k].length;
      var pl = G.player; if (!pl.siren || !pl.hazard) return 1; if (!c.radioed) return 2; if (k === 'broken') return 3;
      var nx = G.iscene ? G.iscene.next(c) : { step: 'done' }; return nx.step === 'bb' ? 3 : nx.step === 'photo' ? 4 : nx.check ? 6 : nx.step === 'done' ? 7 : 5;
    }
    var lsKey = '';
    function lessonHide() { lsKey = ''; var a = $('lesson'), b = $('lessonCard'); if (a) a.hidden = true; if (b) b.hidden = true; document.body.classList.remove('learning'); var f = $('lessonFade'); if (f) f.classList.remove('on'); }
    function lessonPaint(force) {
      var a = $('lesson'), b = $('lessonCard'); if (!a || !b) return; if (!st || !st.L) { if (!a.hidden || !b.hidden) lessonHide(); return; }
      var L = st.L, id = L.list[L.i], T = LESSON[id], S = STEPS[T[1]], C = L.card, step = L.step = Math.max(L.step, L.dealt ? lessonStep() : 0);
      document.body.classList.add('learning');
      if (C && C.kind !== 'end' && C.t > (C.kind === 'mine' ? 2.6 : C.good ? 4.4 : 3.4)) { L.card = C = null; st.cool = Math.min(st.cool, 0.6); }
      var key = [id, st.demo, step, C && C.kind, L.done.length].join('|'); if (key === lsKey && !force) return; lsKey = key;
      a.hidden = !!C; b.hidden = !C;
      if (!C) {
        a.className = st.demo ? 'demo' : 'mine';
        a.innerHTML = '<div class="ls-t"><i>' + (st.demo ? '시범' : '직접') + '</i><b>' + T[0] + '</b><span>' + (L.i + 1) + ' / ' + L.list.length + '</span></div><ol>' + S.map(function (x, k) { return '<li class="' + (k < step ? 'ok' : k === step ? 'now' : '') + '">' + (k < step ? '✓ ' : '') + x + '</li>'; }).join('') + '</ol>';
        var now = a.querySelector('.now') || a.querySelector('li:last-child'); if (now && now.scrollIntoView) { var ol = a.querySelector('ol'); ol.scrollLeft = now.offsetLeft - ol.clientWidth / 2 + now.offsetWidth / 2; }
        return;
      }
      b.className = C.kind; var good = C.good ? '<p class="gd">' + (C.good.ok ? '👏 잘했어요 · ' : '다음에는 더 잘할 수 있어요 · ') + LESSON[C.good.id][0] + (C.good.ok && THANK[C.good.id] ? '<q><i>' + THANK[C.good.id][0] + '</i>' + THANK[C.good.id][1] + '</q>' : '') + '</p>' : '';
      if (C.kind === 'end') {
        var ok = L.done.filter(function (d) { return d.ok; }).length;
        if (!L.seen && TG.Know) { L.seen = 1; ['crash', 'broken', 'enf'].forEach(function (s) { if (L.done.some(function (d) { return LESSON[d.id][1] === s; })) TG.Know.visit(s); }); } if (!L.sum && TG.Heart) { L.sum = TG.Heart.add(L.safe || 0, ok === L.done.length); L.sum.n0 = L.safe || 0; } var hs = L.sum, lastOk = L.done[L.done.length - 1];
        b.innerHTML = '<small>자동운전 근무 끝</small><b>' + '⭐'.repeat(ok) + '<s>' + '⭐'.repeat(L.done.length - ok) + '</s></b><ul>' + L.done.map(function (d) { return '<li class="' + (d.ok ? 'ok' : '') + '">' + (d.ok ? '✓' : '↺') + ' ' + LESSON[d.id][0] + '</li>'; }).join('') + '</ul>' + (hs ? '<div class="ls-h"><strong>' + (ok ? '오늘 마음을 놓은 사람 ' + ok + '명' : '다음에는 더 많은 사람을 도와요') + (hs.up ? '<u>새 이름 「' + hs.name + '」</u>' : '') + '</strong><span>' + (hs.run > 1 ? '무사고 ' + hs.run + '번 이어 가는 중 · ' : '') + '무사히 지나간 차 ' + hs.n0 + '대 · 지금까지 ' + hs.cars + '대' + (hs.up ? '' : ', 「' + hs.name + '」') + (hs.next ? ' · 다음 이름까지 ' + (hs.next[0] - hs.cars) + '대' : '') + '</span></div>' : '') + (lastOk && lastOk.ok && THANK[lastOk.id] ? '<p><q><i>' + THANK[lastOk.id][0] + '</i>' + THANK[lastOk.id][1] + '</q></p>' : '') + (TG.Know ? TG.Know.card('crash', L.got) : '') + '<div class="ls-b"><button type="button" data-ls="more">▶ 다음 근무</button><button type="button" data-ls="home">처음 화면</button></div>';
        if (TG.audio.jingle) TG.audio.jingle(ok);
      } else b.innerHTML = good + '<small>' + (C.kind === 'demo' ? '먼저 시범을 보세요' : C.kind === 'mine' ? '이제 직접 해 보세요' : L.back === L.i ? '지난번에 놓친 것, 한 번 더' : '직접 해 보세요') + '</small><b>' + T[0] + '</b><p>' + (C.kind === 'demo' ? '운전도 조치도 자동으로 보여 줍니다 · 무슨 위반인지는 먼저 맞혀 보세요' : '운전은 자동 · 판단과 조치는 내가') + '</p>';
    }
    function lessonTap(e) {
      var q = e.target && e.target.getAttribute && e.target.getAttribute('data-ls'); if (!q || !st || !st.L) return; e.preventDefault();
      if (q === 'more') { learnStart(); lsKey = ''; lessonPaint(true); } else if (q === 'home') { self.off(null, true); if (G.toTitle) G.toTitle(); }
    }
    this.demoAgain = function () { if (!st || !st.L || st.phase !== 'patrol' || st.L.card && st.L.card.kind === 'end') return false; learnSet(true); return true; };
    function practiceHint() { G.hud.hint('위반은 답을 고르고 · 서면 🚶 하차 · 현장은 🚨 → 📡 → 🚧 · 핸들·가속을 만지면 수동 · 점수에 안 넣음(틀린 것은 오답 노트)'); }
    this.off = function (why, silent) {
      if (!st) return false;
      var was = st; st = null;
      setCue(null);
      var sum = was.total || was.scenes ? (was.kind === 'practice' || was.kind === 'learn' ? '🎓 판단 ' + was.right + '/' + was.total + ' 맞힘 · 현장 ' + was.scenes + '건' : '') : '';
      // 오토가 한 일은 근무 기록에 남기지 않는다
      try { var s0 = JSON.parse(was.snap), s = G.stats; if (s) { for (var k in s) if (!(k in s0)) delete s[k]; for (var k2 in s0) s[k2] = s0[k2]; } } catch (e) {}
      if (G.player) { G.player.resync(); G.player.controls.throttle = 0; G.player.controls.brake = 0; G.player.controls.steer = 0; G.player.signal = was.sig0 || null; }
      hideFx(); closePanel(); lessonHide();
      if (G.hud && G.hud.setStops) G.hud.setStops(G.stats.stops);
      if (!silent) { say((why || '오토 해제 — 직접 운전합니다') + (sum ? ' · ' + sum : ''), why ? 'warn' : 'info', why || sum ? 3200 : 1800); }
      paintPanel();
      return true;
    };
    this.toggle = function () { if (st) return self.off(); return self.start(TG.save.get('drive', 'auto') === 'self' ? 'practice' : 'learn'); };

    function setPhase(p) { st.phase = p; st.pt = 0; if (st.L && (p === 'sgo' || p === 'swork')) for (var q = G.traffic.cars.length - 1; q >= 0; q--) { var o = G.traffic.cars[q]; if (o.incident && !o.incident.handled && o !== st.car && o !== st.want) G.traffic.remove(o); }   // 근무 중에는 현장이 하나 — 바로 옆에 다른 사고가 나면 그 차를 처리하려다 끝나지 않던 것(v0.10.230)
      if (st.L && mine()) { var k = LESSON[st.L.list[st.L.i]][1]; if (p === 'sgo' && k === 'crash') know('shield', 'crash'); else if (p === 'swork') know(k === 'broken' ? 'out' : 'move', k); else if (p === 'exit' && k === 'enf') know('eye', 'enf'); } }
    function resume() {   // 다시 순찰: 지금 자리에서 길잡이를 새로 만든다
      var p = G.traffic.makePilot(G.player);
      if (!p) { if (startUturn()) return true; self.off('도로를 벗어나 오토를 풉니다'); return false; }
      p.v = Math.max(0, G.player.vF || 0); st.pilot = p; st.car = null; st.want = null; st.cueId = null; st.cool = st.kind === 'scene' ? 6 : st.kind === 'learn' ? 2.5 : mine() ? 4 : 8; st.stall = 0; st.hold = 0; setPhase('patrol'); if (st.kind === 'learn') learnNext();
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
      var c = st.pilot, p = G.player; if (st.L) c.followSec = 3;   // 자동운전 근무의 평소 차간은 앞차와 3초(순찰차 운전 자료 2026-12-26)
      var x0 = c.pos.x, z0 = c.pos.z, h0 = c.heading;
      G.traffic.drivePilot(c, dt);
      // 길잡이 앞 판정이 놓친 것(옆에서 끼어든 차·사람) — 겹치게 되면 그 자리에 선다
      var near = clearSpeed(x0, z0, h0, null);
      if (near < 0.2 && c.v > 0.2) { c.pos.x = x0; c.pos.z = z0; c.heading = h0; c.v = 0; st.hold += dt; } else st.hold = Math.max(0, st.hold - dt);
      move(c.pos.x, c.pos.z, c.heading, c.v, dt);
      p.signal = c.signal || null;
      var sp = stopPoint(c);
      // 신호 줄에 서 있는 시간(앞 70m 안 정지선의 신호가 녹색이 아님)은 「막힘」으로 세지 않는다 — 지우지도 않아, 정말 막힌 것은 녹색마다 쌓인다
      if (c.v >= 0.3) st.stall = 0; else if (!(sp && sp.color !== 'green' && sp.m !== 'R') && !redQueue(c)) st.stall += dt;
      // (v0.10.184) 까닭 없이 서 있는 앞차(소유자 「앞차가 이유없이 길 중간에 서있어서 멈춰지는 경우가 많아」): 줄의 맨 앞 차가 정지선·교차로·횡단보도·정류장도 아닌 길 한가운데 서 있으면 8초 만에 그 차를 치운다
      var qh = c.v < 0.3 && !(sp && sp.color !== 'green' && sp.m !== 'R' && sp.d < 30) ? queueHead(c) : null;
      if (qh && !headExplained(qh) && !pedAhead(c)) st.idle = (st.idle || 0) + dt; else st.idle = 0;
      st.status = statusOf(c, sp); st.head = qh ? { id: qh.id, why: explainWhy(qh) } : null;
      if (st.idle > 8) { st.idle = 0; if (qh && qh !== G.enforcement.target && !qh.incident) { G.traffic.remove(qh); st.stall = Math.min(st.stall, 20); } }
      if (st.stall > 25 || st.hold > 10) unjam(c);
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
    // 앞 줄의 선 차가 제 신호를 기다리는 중인가 — 내 방향은 녹색이어도 같은 차로의 좌회전 대기 줄 뒤라면 막힌 것이 아니다
    function redQueue(c) {
      var cars = G.traffic.cars;
      for (var i = 0; i < cars.length; i++) {
        var o = cars[i]; if (o.mode !== 'drive' || o.v >= 0.3 || !o.path) continue;
        var r = rel(o.pos, c.pos, c.heading); if (r.along <= 0 || r.along > 30 || Math.abs(r.lat) > 2 || dot(o, c.heading) < 0.85) continue;
        var s = stopPoint(o); if (s && s.color !== 'green' && s.m !== 'R') return true;
      }
      return false;
    }
    // (v0.10.184) 앞에 서 있는 줄의 맨 앞 차 — 그 차가 왜 서 있는지(headExplained)로 「정말 막힌 것」과 「이유 없이 선 것」을 가른다
    function stoppedAhead(from, h, maxAlong, maxLat, skip) {
      var cars = G.traffic.cars, best = null, bd = 1e9;
      for (var i = 0; i < cars.length; i++) {
        var o = cars[i]; if (o === skip || o.v >= 0.3) continue;
        var r = rel(o.pos, from, h); if (r.along <= 0.5 || r.along > maxAlong || Math.abs(r.lat) > maxLat || dot(o, h) < 0.85) continue;
        if (r.along < bd) { bd = r.along; best = o; }
      }
      return best;
    }
    function queueHead(c) {
      var cur = stoppedAhead(c.pos, c.heading, 30, 2, c), n = 0;
      while (cur && n++ < 14) { var nx = stoppedAhead(cur.pos, cur.heading, 15, 2.5, cur); if (!nx) break; cur = nx; }
      return cur;
    }
    function explainWhy(o) {   // 서 있는 까닭 — 없으면 ''
      if (o.mode !== 'drive') return 'mode';
      if (o.incident) return 'incident';
      if (o.jamBox) return 'jamBox';
      if (o.dwellKey) return 'dwell';
      if (o.xwWait) return 'xwWait';
      if (o.railPrev !== undefined && o.railPrev > 0) return 'rail';   // 단속·사고·정류장 정차·정류장 횡단보도·철길
      if (city.nearIntersectionZone(o.pos.x, o.pos.z)) return 'zone';
      var s2 = o.path ? stopPoint(o) : null; if (s2 && s2.d < 18) return 'stopline';   // 정지선 바로 앞(신호·좌회전 양보·횡단보도 보행자 어느 쪽이든 까닭이 있다)
      var fx = Math.sin(o.heading), fz = Math.cos(o.heading);
      if (G.peds.nearestAhead(o.pos.x, o.pos.z, fx, fz, 20, 3.5) !== null) return 'ped';
      if (G.peds.crossEntryAhead && G.peds.crossEntryAhead(o.pos.x, o.pos.z, fx, fz, 26, 6.5, o.len / 2) !== null) return 'cross';
      return '';
    }
    function headExplained(o) { return explainWhy(o) !== ''; }
    // 교차로 안에 서 버린 차처럼 길잡이가 비켜 갈 수 없는 것: 오래 막히면 바로 앞의 선 차 한 대를 치운다(사고·단속 대상은 두고)
    function unjam(c) {
      var cars = G.traffic.cars;
      for (var i = cars.length - 1; i >= 0; i--) {
        var o = cars[i]; if (o === st.car || o === G.enforcement.target || o.incident || o.mode === 'incident' || o.v >= 0.3) continue;
        var r = rel(o.pos, c.pos, c.heading); if (r.along <= 0 || r.along > 9 || Math.abs(r.lat) > 3) continue;
        G.traffic.remove(o); st.stall = Math.min(st.stall, 20); st.hold = Math.min(st.hold, 5); return true;
      }
      return false;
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
    function spawnCrash(what) {
      var pl = G.player, fr = city.frameAt(pl.pos.x, pl.pos.z, pl.heading);
      if (fr.kind !== 'grid') return null;
      var d = TG.headingToDir(pl.heading), f = TG.DIR_VEC[d], r = [-f[1], f[0]], lanes = fr.lanes;
      if (lanes < 2 || Math.abs(TG.wrapAngle(pl.heading - TG.DIR_HEADING[d])) > 0.25) return null;
      var broken = what === 'broken', off = broken ? city.shoulderOff(fr.axis, fr.idx) - 0.6 : city.laneOff(fr.axis, fr.idx, lanes - 1);   // 고장차는 갓길
      // [블록 안 뒤 여유, 정지선까지, 가장 가까운 거리] — 블록이 긴 지도는 넉넉히, 짧은 지도(놀이용 기본 · 블록 60~70m)는 둘째 조건으로
      var want = [[56, 16, 85], [30, 9, 60]];
      for (var w = 0; w < want.length; w++) for (var D = want[w][2]; D <= 170; D += 4) {
        var x = fr.axis === 'v' ? fr.center + r[0] * off : pl.pos.x + f[0] * D, z = fr.axis === 'h' ? fr.center + r[1] * off : pl.pos.z + f[1] * D;
        var room = roomOf(x, z, d);
        if (!room || room.toStop < want[w][1] || room.back < want[w][0]) continue;
        for (var i = G.traffic.cars.length - 1; i >= 0; i--) { var o = G.traffic.cars[i]; if (!o.incident && Math.hypot(o.pos.x - x, o.pos.z - z) < 16) G.traffic.remove(o); }
        return G.traffic.spawnIncident(broken ? 'broken' : 'crash', { x: x, z: z, heading: TG.DIR_HEADING[d] });
      }
      return null;
    }
    // 🎓 상황 차를 내 앞 옆 차로(edge 면 맨 우측)에 놓는다 — 내 속도보다 조금 빠르게만 가서 눈에 남는다
    function putCar(S) {
      var pl = G.player, fr = city.frameAt(pl.pos.x, pl.pos.z, pl.heading);
      if (fr.kind !== 'grid') return null;
      var d = TG.headingToDir(pl.heading), f = TG.DIR_VEC[d], r = [-f[1], f[0]];
      if (Math.abs(TG.wrapAngle(pl.heading - TG.DIR_HEADING[d])) > 0.25) return null;
      var n = fr.lanes, mine = city.laneIndexAt ? city.laneIndexAt(fr.axis, fr.idx, fr.lateral) : 0;
      var lane = S.edge ? n - 1 : n > 1 ? (mine === 0 ? 1 : mine - 1) : 0;
      var off = city.laneOff(fr.axis, fr.idx, lane), v = TG.clamp(Math.abs(pl.vF || 0) + 0.3, 3.5, 11), o = S.car;
      for (var D = 28; D <= 58; D += 6) {
        var ax = pl.pos.x + f[0] * D, az = pl.pos.z + f[1] * D;
        if (city.nearIntersectionZone(ax, az)) continue;
        var x = fr.axis === 'v' ? fr.center + r[0] * off : ax, z = fr.axis === 'h' ? fr.center + r[1] * off : az;
        var nd = city.nodeAhead(x, z, (d + 2) % 4, 0); if (!nd || !city.nodeAhead(x, z, d, 0)) continue;
        var c = G.traffic.spawn({ at: { x: x, z: z, d: d, node: nd }, laneIdx: lane, v: v, cruise: v, straight: true, type: o.type, trait: o.trait, violator: false, mount: o.mount, pmHelmet: o.pmHelmet });
        if (c) { c.directed = true; c.traitT = 6; c.drunkSeen = 2.5; c.pmT = 1.5; return c; }
      }
      return null;
    }
    function nextDeck() { st.deck = (st.deck + 1) % DECK.length; st.fail = 0; TG.save.set('autodeck', st.deck); }
    function deal() {
      var S = st.L ? st.L.S : DECK[st.deck], made = null;
      if (S.scene) made = spawnCrash(S.scene);
      else if (S.parked) made = G.traffic.spawnParked({ d: TG.headingToDir(G.player.heading), maxD: 140 });
      else made = putCar(S);
      if (!made) { st.cool = 1.2; if (++st.fail >= (st.L ? 5 : 6)) { if (st.L) { st.fail = 0; if ((st.L.mv = (st.L.mv || 0) + 1) < 6) { stageOut(); } else { st.L.mv = 0; learnSkip(); } } else nextDeck(); } return; }   // 자리가 안 나는 상황은 건너뛴다(자동운전 근무는 다른 길로 다섯 번 옮겨 본 뒤에)
      if (st.L) { st.fail = 0; st.L.dealt = true; st.L.c0 = st.cases; st.L.s0 = st.scenes; st.L.r0 = st.right; } else nextDeck();
      if (S.scene) { goScene(made); return; }
      st.want = made; st.wantT = 0; st.decoy = !!S.decoy;
    }
    // 놓은 상황 차가 판단할 만큼 앞에 보이는가(위반 상황은 위반이 지금 눈에 보여야 한다)
    function wantAhead() {
      var c = st.want; if (!c || !inList(c) || c._autoDone || (c.mode !== 'drive' && c.mode !== 'parked') || st.wantT < 1.2) return null;
      var pl = G.player, r = rel(c.pos, pl.pos, pl.heading);
      if (r.along < 6 || r.along > 46 || Math.abs(r.lat) > 13 || dot(c, pl.heading) < 0.85 || !sameRoad(c)) return null;
      return st.decoy || G.enforcement.suspectOf(c) ? c : null;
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
      if (st.want && st.pilot.v > 0.5) st.wantT += dt;   // 신호 대기는 시간에 넣지 않는다
      if (st.scan > 0) return;
      st.scan = 0.4;
      var prac = mine(), learn = st.kind === 'learn', inc = learn ? null : aheadIncident();
      if (learn && st.L.card) return;
      if (inc) { goScene(inc); return; }
      if (st.cool > 0) return;
      if (st.kind === 'scene') { var made = spawnCrash(); if (made) goScene(made); return; }
      if (G.enforcement.state !== 'idle') return;
      var v = learn ? wantAhead() : (prac && wantAhead()) || violatorAhead();
      if (v) {
        st.car = v; setPhase('spot');
        if (prac || learn) {
          if (v === st.want) {   // 놓은 상황: 지금 눈에 보인 위반을 그대로 정답으로 남긴다 — 객관식이 뜨기 전에 차가 서면 「위반 없음」이 됐다(휴대전화는 주행 중 장면)
            var seen = !st.decoy && !v.violation && G.enforcement.suspectOf(v);
            if (seen) v.violation = { type: seen, t: G.traffic.time, node: null, seen: true };
            st.want = null;
          }
          if (prac) say('👁 앞 차를 살펴보세요 — 위반입니까?', 'alert', 2200); else { var id1 = G.enforcement.suspectOf(v) || (v.violation && v.violation.type); say('👁 위반 발견 — ' + (id1 ? G.enforcement.nameOf(id1) : '확인 중'), 'alert', 2200); }
        }
        else { var id = G.enforcement.suspectOf(v); say('👁 위반 감지 — ' + (id ? G.enforcement.nameOf(id) : '확인 중'), 'alert', 2000); }
        return;
      }
      if (!prac && !learn) return;
      if (st.want) { if (!inList(st.want) || st.want._autoDone || st.wantT > (learn ? 11 : 20)) { if (learn && inList(st.want) && st.want.directed) G.traffic.remove(st.want); st.want = null; st.cool = 1; if (learn) { st.L.dealt = false; stageOut(); } } return; }
      if (st.pilot.v < 1.5) return;   // 서 있는 동안에는 놓지 않는다 — 놓을 자리가 안 나 상황을 건너뛰게 된다
      deal();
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
      var c = st.car, prac = mine();
      if (!inList(c) || !(c.mode === 'drive' || ((prac || st.kind === 'learn') && c.mode === 'parked'))) { endCase(null); return; }
      st.sirenOn = !!G.player.siren; c._autoDone = true;
      if (!prac) {   // 연습은 영상·무전도 사람이 고른다
        var tier = G.response.tierOf(c);
        if (tier === 'C') {   // 이륜차·자전거·PM 단순 위반: 쫓지 않고 영상
          if (!c.violation) { endCase(null); return; }
          st.cases++; G.response.blackbox(c); G.hud.hint('💭 이륜차·자전거·PM 단순 위반은 추격하지 않는다 — 영상 기록'); endCase(null); return;
        }
        if (tier === 'A') G.response.radio(c);
      }
      setPhase('quiz'); st.quiz = { t: 0, answered: false, id: null }; st.q0 = G.stats.correct || 0;
      if (!G.enforcement.quiz({ kind: 'car', car: c })) { endCase(null); return; }
      st.truth = G.enforcement.answer();
    }
    // 🎓 사람이 답한 뒤: 맞혔는지 세고, 정차 유도가 시작됐으면 이어서 몬다
    function quizDone() {
      var E = G.enforcement, es = E.state;
      st.total++; st.cases++; if ((G.stats.correct || 0) > st.q0) st.right++;
      if ((es === 'yielding' || es === 'stopped' || es === 'await') && E.target) {
        st.car = E.target; st.car._autoDone = true; st.drunk = st.truth === 'drunk';
        st.crumbs = []; st.retreat = false; st.still = 0; st.v = Math.max(0, G.player.vF || 0); setPhase('chase'); return;
      }
      endCase(null);
    }
    // 객관식이 떠 있는 동안(게임이 멈춰 있다) — 읽을 시간을 두고 답을 누른다
    this.tickPaused = function (dt) {
      if (!st || G.state !== 'play') return;
      if (!G.pauseReasons.ticket || G.pauseReasons.menu) return;
      if (mine()) {   // 🎓 답은 사람이 고른다 — 사람이 직접 터치해 연 객관식도 받아 이어 몬다
        if (st.phase !== 'quiz') {
          if (st.foot) { self.off('직접 단속 — 오토를 풉니다'); return; }
          setPhase('quiz'); st.car = null; st.sirenOn = !!G.player.siren; st.q0 = G.stats.correct || 0; st.truth = G.enforcement.answer();
        }
        return;
      }
      if (st.phase !== 'quiz') { self.off('직접 단속 — 오토를 풉니다'); return; }
      var q = st.quiz; q.t += dt;
      if (!q.answered && q.t > (st.kind === 'learn' ? 7.5 : 2.2)) {
        q.answered = true; q.t = 0; q.id = G.enforcement.answer();
        var b = document.querySelector('#ticketOptions .opt[data-id="' + q.id + '"]');
        if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        else { self.off('이 판단은 직접 해 주세요'); }
      } else if (q.answered && q.t > 4) { G.hud.closeTicketNow(); autoDone(); }
    };
    // 오토가 답한 뒤 이어 몬다 — 결과 창이 4.5초 뒤 저절로 닫혀 먼저 풀려도 같은 길로(v0.10.204 · 전에는 그때 단속을 놓고 다시 순찰했다)
    function autoDone() {
      var E = G.enforcement, q = st.quiz || {};
      if (q.answered && E.target && (E.state === 'yielding' || E.state === 'stopped' || E.state === 'await')) { st.car = E.target; st.drunk = q.id === 'drunk'; st.crumbs = []; st.retreat = false; st.still = 0; st.v = Math.max(0, G.player.vF || 0); setPhase('chase'); return; }
      st.cases++; endCase(null);   // 위반 없음·주차 채증·영상 단속
    }

    // 정차 유도: 대상이 지나간 자취를 따라가다가, 서면 그 뒤 같은 가로 자리에 선다
    function chase(dt) {
      var c = st.car, pl = G.player;
      if (!inList(c) || G.enforcement.target !== c) { endCase('대상을 놓쳤습니다'); return; }
      if (G.enforcement.state === 'await') { st.v = 0; hold(dt); setPhase('exit'); return; }
      if (st.pt > (st.L ? 60 : 100)) { endCase('정차가 안 됩니다 — 이번 건은 접습니다'); return; }
      var cf = [Math.sin(c.heading), Math.cos(c.heading)], cr = [-cf[1], cf[0]], back = (c.len + pl.len) / 2 + 4.2;   // 순찰차는 대상 뒤 8~10m(차 가운데끼리) — 뒤에서 받혀도 앞차에 닿지 않게(v0.10.204)
      var gx = c.pos.x - cf[0] * back, gz = c.pos.z - cf[1] * back, dx = pl.pos.x - gx, dz = pl.pos.z - gz, a = dx * cf[0] + dz * cf[1], e = dx * cr[0] + dz * cr[1];
      var fe = city.frameAt(pl.pos.x, pl.pos.z, c.heading);   // 순찰차도 제 폭에 맞춰 길 오른쪽 끝(연석 0.3m)에 — 버스 뒤에서 차로 쪽으로 나와 서지 않게(v0.10.197)
      var fc = city.frameAt(c.pos.x, c.pos.z, c.heading);
      if (fe.kind === 'grid' && fe.axis === fc.axis && fe.idx === fc.idx && !city.nearIntersectionZone(pl.pos.x, pl.pos.z) && Math.abs(e) < 6) e = fe.lateral - Math.min(fe.shoulder, city.halfOf(fe.axis, fe.idx) - 1.25);
      var last = st.crumbs[st.crumbs.length - 1];
      if (!last || Math.hypot(c.pos.x - last.x, c.pos.z - last.z) > 1.2) st.crumbs.push({ x: c.pos.x, z: c.pos.z });
      if (stuckCheck(c, dt)) { hold(dt); return; }
      var stopped = c.mode === 'stopped';
      st.goal = { x: gx, z: gz };
      if (!stopped || a < -18) {
        var pf = [Math.sin(pl.heading), Math.cos(pl.heading)];
        while (st.crumbs.length > 1) { var q = st.crumbs[0], qx = q.x - pl.pos.x, qz = q.z - pl.pos.z; if (qx * pf[0] + qz * pf[1] < 4.5) st.crumbs.shift(); else break; }
        var aim = st.crumbs[0] || { x: gx, z: gz };
        if ((aim.x - gx) * cf[0] + (aim.z - gz) * cf[1] > 0 || Math.hypot(aim.x - pl.pos.x, aim.z - pl.pos.z) < 4) aim = { x: gx + cf[0] * 3, z: gz + cf[1] * 3 };
        var gap = Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z) - back, vt = TG.clamp((gap - (stopped ? 0 : 8)) * 0.7 + c.v, 0, 13);   // 대상이 붙는 동안은 8m 더 뒤에서 — 다 선 뒤에 오른쪽 끝으로 나란히 붙을 거리가 남는다(v0.10.204)
        if (stopped) vt = Math.min(vt, Math.sqrt(Math.max(0, 4.4 * -a)) + 0.8);
        if (city.nearIntersectionZone(pl.pos.x, pl.pos.z)) vt = Math.min(vt, 8);
        approach(Math.atan2(aim.x - pl.pos.x, aim.z - pl.pos.z), vt, dt, null);
        st.status = '🚨 정차 유도 — 뒤따라갑니다 · ' + Math.round(gap) + 'm';
      } else if (st.retreat) {
        approach(c.heading - Math.atan2(e, 5), -1.8, dt, c);
        if (a < -10) st.retreat = false;
        st.status = '자리를 다시 잡습니다';
      } else {
        var vs = a < -0.25 ? Math.min(Math.abs(e) > 0.45 ? 2.6 : 6, Math.sqrt(3.6 * (-a - 0.25)) + 0.5) : 0;
        approach(c.heading + (a > -2.2 ? TG.clamp(e * 0.5, -0.12, 0.12) : Math.atan2(e, TG.clamp((-a - 3.2) * 0.5, 1.8, 6))), vs, dt, null);   // 설 자리 3m 앞에서 다 붙이고 마지막은 나란히(v0.10.204 — 전에는 비스듬히 섰다)
        if (Math.abs(st.v) < 0.1) st.still = (st.still || 0) + dt; else st.still = 0;
        if (st.still > 5 && (Math.abs(e) > 0.6 || a > 1.2 || a < -8)) { st.still = 0; st.retreat = a > -8; }
        st.status = '대상 뒤에 정차합니다';
      }
    }
    function caseExit(dt) {
      hold(dt); st.status = mine() ? '👉 뒤를 살피고 🚶 하차' : '🚶 뒤를 살피고 내립니다';
      if (G.enforcement.state !== 'await') { endCase(null); return; }
      if (mine()) return;   // 🎓 하차는 사람이 누른다(tick 이 받는다)
      st.wait = (st.wait || 0) - dt;
      if (st.pt > 30) { self.off('뒤차가 끊이지 않습니다 — 직접 하차해 주세요'); return; }
      if (st.pt > 0.8 && st.wait <= 0) { st.wait = 1.2; if (!G.rearHazard()) { if (G.exitCar()) { st.foot = true; setPhase('foot'); } } }
    }
    function footTick(dt) {
      var sc = st.phase === 'swork' || st.phase === 'sclear';
      if (!G.afoot) { st.foot = false; if (!sc && st.phase !== 'merge') setPhase('merge'); return; }
      if (mine()) {   // 🎓 걷기·승차는 사람이 한다
        if (st.phase === 'foot') {
          st.status = '🚶 운전자에게 다가가 단속합니다'; if (G.stopwork && G.stopwork.active) return;
          var es = G.enforcement.state; if (es !== 'await' && es !== 'stopped' && es !== 'yielding') setPhase('back');
        } else if (st.phase === 'back') st.status = st.drunk ? '👉 음주 절차를 마치고 🚶 승차' : '👉 순찰차에서 🚶 승차';
        else if (st.phase === 'swork') sceneWait();
        else if (st.phase === 'sclear') { st.status = '👉 순찰차에서 🚶 승차'; }
        return;
      }
      var mv = G.input.readMove();
      if (Math.hypot(mv.x || 0, mv.y || 0) > 0.35) { self.off('수동 — 걷기를 넘깁니다'); return; }
      if (st.phase === 'foot') {
        st.status = '🚶 운전자에게 다가가 단속합니다'; if (G.stopwork && G.stopwork.active) { st.pt = 0; if (st.drunk && G.drunkProc && G.drunkProc.isOpen()) { st.cases++; self.off('음주 의심 — 측정 절차는 직접 해 주세요'); } return; }
        if (G.enforcement.state !== 'await' && G.enforcement.state !== 'stopped' && G.enforcement.state !== 'yielding') {
          st.cases++;
          if (st.drunk) { self.off('음주 의심 — 측정 절차는 직접 해 주세요'); return; }
          setPhase('back');
        } else if (st.pt > 25) self.off('고지가 끝나지 않았습니다 — 직접 마무리해 주세요');
      } else if (st.phase === 'back') {
        st.status = '🚓 승차합니다';
        if (st.pt > 0.8 && !G.exitScene()) {
          if (G.enterCar()) { st.foot = false; st.v = 0; setPhase('merge'); }
          else self.off('직접 승차해 주세요');
        }
      }
    }
    function merge(dt) {
      G.player.signal = 'L'; st.status = '◀ 뒤를 보고 차로로 들어갑니다';
      var back = st.pt > 1.5 && st.pt < 20 && !G.rearHazard() ? roadSide() : 0;
      if (back) { var q = pose(), fx = Math.sin(q.h), fz = Math.cos(q.h); move(q.x + (fz * back * 1.5 + fx * 0.8) * dt, q.z + (-fx * back * 1.5 + fz * 0.8) * dt, q.h, 1.2, dt); return; }   // 길 밖에 선 채면 먼저 길 안으로
      hold(dt);
      if (st.pt > 1.5 && !G.rearHazard()) {
        if (st.sirenOn !== undefined && !st.sirenOn && G.player.siren) sirenSet(false);
        st.sirenOn = undefined;
        if (resume() && st.phase !== 'uturn') G.player.signal = null;
      } else if (st.pt > 40) self.off('뒤차가 끊이지 않습니다 — 직접 출발해 주세요');
    }

    // 순찰차가 길 밖이면 길이 있는 쪽(1 = 왼쪽, -1 = 오른쪽), 길 안이면 0 — 갓길 끝에 선 뒤에도 오토가 풀리지 않게
    function roadSide() {
      var p = G.player, h = p.heading, x = p.pos.x, z = p.pos.z;
      if (city.frameAt(x, z, h).kind !== 'off') return 0;
      for (var d = 2; d <= 12; d += 2) {
        if (city.frameAt(x + Math.cos(h) * d, z - Math.sin(h) * d, h).kind !== 'off') return 1;
        if (city.frameAt(x - Math.cos(h) * d, z + Math.sin(h) * d, h).kind !== 'off') return -1;
      }
      return 0;
    }

    // 지도 끝(앞에 교차로가 없는 길)에서 단속을 마치면 반원으로 돌려 나간다 — 종전엔 「도로를 벗어나」 오토가 풀렸다
    function startUturn() {
      var pl = G.player, fr = city.frameAt(pl.pos.x, pl.pos.z, pl.heading); if (fr.kind !== 'grid') return false;
      var d = TG.headingToDir(pl.heading); if (city.nodeAhead(pl.pos.x, pl.pos.z, d, 0) || !city.nodeAhead(pl.pos.x, pl.pos.z, (d + 2) % 4, 0)) return false;
      st.u = { R: Math.max(5, (fr.lateral + city.laneOff(fr.axis, fr.idx, 0)) / 2), h: TG.DIR_HEADING[d], x: pl.pos.x, z: pl.pos.z, a: 0 };
      st.car = null; st.want = null; st.cueId = null; setPhase('uturn'); say('길 끝 — 돌려서 다시 순찰합니다', 'info', 2200); return true;
    }
    function uturn(dt) {
      var u = st.u, fx = Math.sin(u.h), fz = Math.cos(u.h), rx = -fz, rz = fx;
      st.status = '↩ 길 끝 — 돌려 나갑니다'; G.player.signal = 'L';
      if (st.pt < 1 || (u.a < 0.2 && G.rearHazard())) { hold(dt); if (st.pt > 40) self.off('돌릴 틈이 없습니다 — 직접 돌려 주세요'); return; }
      var a = Math.min(Math.PI, u.a + 3 / u.R * dt), c = Math.cos(a) - 1, n = Math.sin(a);
      var x = u.x + (rx * c + fx * n) * u.R, z = u.z + (rz * c + fz * n) * u.R;
      if (clearSpeed(x, z, u.h + a, null) < 0.2) { hold(dt); if (st.pt > 40) self.off('돌릴 틈이 없습니다 — 직접 돌려 주세요'); return; }
      u.a = a; move(x, z, TG.wrapAngle(u.h + a), 3, dt);
      if (a >= Math.PI) { G.player.signal = null; resume(); }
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
      if (st.pilot.v < 0.3 && st.stall > 8 && r.along < 30) { st.v = 0; setPhase('sapp'); return; }   // 현장 차에 막혀 더 못 가면 선 자리에서 지킨다(교차로 바로 너머의 현장)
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
    // 🎓 현장에서 다음에 누를 것 — [강조할 단추, 안내]
    function sceneStep(c) {
      var pl = G.player;
      if (!pl.siren) return ['btnSiren', '👉 🚨 경광등을 켜세요'];
      if (!pl.hazard) return ['btnHaz', '👉 ⚠ 비상등을 켜세요'];
      if (!c.radioed) return ['btnRadio', '👉 📡 무전 — 전파·견인'];
      if (c.incident.kind === 'crash' && G.iscene) {
        var nx = G.iscene.next(c);
        if (nx.step === 'moving') return [null, '↗ 가차로로 옮기는 중'];
        if (nx.step === 'laying') return [null, '🚧 라바콘 놓는 중'];
        if (nx.ico && nx.step !== 'done') return ['btnCone', '👉 ' + nx.ico + ' ' + (nx.step === 'bb' ? '블랙박스 확인' : nx.step === 'photo' ? '사진' : nx.check ? nx.short + ' 확인' : '가차로로 이동')];
        if (nx.step === 'cone') return ['btnCone', '👉 🚧 라바콘 ' + nx.closed + '/' + nx.need + ' 차로'];
        if (nx.step === 'flare') return ['btnCone', '👉 🔥 불꽃신호기'];
      }
      return [null, '✅ 그대로 — 안전조치 확인 중'];
    }
    function sceneWait() {
      var c = st.car;
      if (!inList(c) || !c.incident) { st.cueId = null; setPhase('sclear'); return; }
      if (st.sirenOn === undefined) st.sirenOn = !!G.player.siren;
      if (c.incident.handled) { st.scenes++; st.cueId = null; setPhase('sclear'); return; }
      var s = sceneStep(c); st.cueId = s[0]; st.status = s[1]; if (c.incident.kind === 'crash' && G.iscene && G.iscene.next(c).check) know('paper', 'crash');
    }
    function sceneWork(dt) {
      var c = st.car, pl = G.player;
      hold(dt);
      if (mine()) { sceneWait(); return; }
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
        if (nx.step !== 'done' && nx.step !== 'moving' && nx.step !== 'laying' && G.sceneCar() === c) G.sceneAct();
        st.status = nx.check ? nx.label + ' 확인' : nx.step === 'bb' ? '📹 블랙박스 확인' : nx.step === 'photo' ? '📸 사진 촬영' : nx.step === 'move' || nx.step === 'moving' ? '↗ 가차로로 이동' : nx.step === 'cone' ? '🚧 라바콘 ' + nx.closed + '/' + nx.need + ' 차로' : nx.step === 'flare' ? '🔥 불꽃신호기' : '✅ 안전조치 확인';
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
    this.tick = function (dt) { safeCount();
      if (!st) return;
      if (G.state !== 'play' || !MODES_OK[G.mode]) { self.off(null, true); return; }
      st.t += dt; st.pt += dt;
      if (st.L && st.L.card) st.L.card.t += dt;
      if (st.foot) footTick(dt);
      else if (G.afoot) {
        if (mine() && (st.phase === 'exit' || st.phase === 'swork' || st.phase === 'sclear')) { st.foot = true; if (st.phase === 'exit') setPhase('foot'); }
        else self.off('직접 하차 — 오토를 풉니다');
      }
      panelT -= dt; if (panelT <= 0 && st) { panelT = 0.25; paintPanel(); }
      drawFx();
    };
    // 차 안: 사람 입력이 없으면 순찰차를 몰고 true(= 평소 운전 물리를 건너뛴다)
    this.drive = function (dt, inp) {
      if (!st) return false;
      var ph = st.phase, wait = mine() && (ph === 'quiz' || ph === 'exit' || ph === 'swork' || ph === 'sclear' || ph === 'back');   // 🎓 서서 기다리는 동안의 제동은 수동으로 치지 않는다
      if (Math.abs(inp.steer || 0) > 0.35 || (inp.throttle || 0) > 0.3 || (!wait && ((inp.brake || 0) > 0.3 || (inp.reverse || 0) > 0))) { self.off('수동 전환'); return false; }
      if (st.L && st.L.stage > 0) { hold(dt); stageTick(dt); return true; }
      if (st.L && stuckRoll(ph, dt)) { hold(dt); return true; }
      if (ph === 'patrol') { pilotStep(dt); if (st) patrol(dt); }
      else if (ph === 'spot') { pilotStep(dt); if (st && st.pt > (mine() ? 2.2 : st.kind === 'learn' ? 2.6 : 1.4)) openQuiz(); }
      else if (ph === 'quiz') { hold(dt); if (G.enforcement.state !== 'quiz') { if (mine()) quizDone(); else autoDone(); } }
      else if (ph === 'chase') chase(dt);
      else if (ph === 'exit') caseExit(dt);
      else if (ph === 'merge') merge(dt);
      else if (ph === 'uturn') uturn(dt);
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
      var tg = st.car && inList(st.car) && !(G.stopwork && G.stopwork.active) ? st.car : null;
      ring.visible = !!tg;
      if (tg) { ring.position.set(tg.pos.x, (tg.y || 0) + 0.12, tg.pos.z); var k = 1 + 0.08 * Math.sin(st.t * 7); ring.scale.set(k, k, 1); ring.material.color.setHex(tg.incident ? 0xffa21a : 0xff3b30); }
    }
    // 🎓 지금 눌러야 할 단추를 깜빡인다(장비 상자 안에 있으면 상자를)
    function setCue(id) {
      var el = id ? $(id) : null;
      if (el && el.parentNode && el.parentNode.id === 'toolTray' && !document.body.classList.contains('toolsopen')) el = $('btnTools');
      if (el === cued) return;
      if (cued) cued.classList.remove('autocue');
      cued = el; if (el) el.classList.add('autocue');
    }
    function cueId() {
      if (!st || !mine() || (st.L && st.L.card)) return null;
      if (st.phase === 'exit' || st.phase === 'back' || (st.phase === 'sclear' && st.foot)) return 'btnFoot';
      return st.phase === 'swork' ? st.cueId : null;
    }
    function paintPanel() {
      var pn = $('autoPanel'), btn = $('btnAuto');
      setCue(cueId()); lessonPaint();
      document.body.classList.toggle('autoon', !!st);
      if (btn) btn.classList.toggle('active', !!st);
      if (!pn) return;
      var row = $('autoRow'), line = st ? (st.kind === 'learn' ? (st.demo ? '🎬 시범 · ' : '🚓 ') : mine() ? '🎓 ' : '🤖 ') + st.status : '';
      if (row && row.textContent !== line) row.textContent = line;
      var t = $('autoTitle'), s = $('autoStat');
      if (t) t.textContent = st ? (st.kind === 'learn' ? '🎬 자동운전 근무 · 시범 보고 직접' : mine() ? '🎓 연습 오토 · 판단은 직접' : st.kind === 'scene' ? '🤖 오토 · 사고처리' : '🤖 오토 · 순찰 단속') : '🤖 오토 — 무엇을 할까';
      if (s) s.textContent = st ? st.status + (mine() ? (st.total || st.scenes ? ' · 판단 ' + st.right + '/' + st.total + ' · 현장 ' + st.scenes : '') : st.cases || st.scenes ? ' · 단속 ' + st.cases + ' · 현장 ' + st.scenes : '') : '핸들·가속·제동을 만지면 수동 · 점수에 안 넣음';
      var bs = pn.querySelectorAll('[data-auto]');
      for (var i = 0; i < bs.length; i++) { var k = bs[i].getAttribute('data-auto'); bs[i].classList.toggle('sel', !!st && st.kind === k); if (k === 'off') bs[i].textContent = st ? '✖ 끄기' : '닫기'; }
    }
    function closePanel() { var pn = $('autoPanel'); if (pn) pn.hidden = true; }
    this.openPanel = function () { var pn = $('autoPanel'); if (!pn) return; pn.hidden = !pn.hidden; paintPanel(); };
    this.bind = function (input) {
      var lc = $('lessonCard'); if (lc) lc.addEventListener('pointerdown', lessonTap);
      var pn = $('autoPanel'), btn = $('btnAuto');
      if (btn) input.bindTap(btn, function () { if (G.state === 'play' && !G.paused) self.openPanel(); });
      if (pn) [].forEach.call(pn.querySelectorAll('[data-auto]'), function (b) {
        input.bindTap(b, function () {
          var k = b.getAttribute('data-auto');
          if (k === 'again') { if (st && st.kind === 'learn') { if (!self.demoAgain()) say('지금 하는 일을 마치고 시범을 다시 봅니다', 'info'); } else self.start('learn'); closePanel(); return; }
          if (k === 'off') { if (st) self.off(); closePanel(); return; }
          if (self.start(k)) closePanel(); else paintPanel();
        });
      });
    };
    this.reset = function () { if (st) self.off(null, true); lessonHide(); closePanel(); hideFx(); document.body.classList.remove('autoon'); };
  };
})();
