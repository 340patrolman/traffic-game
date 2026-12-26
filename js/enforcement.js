// 단속: 화면의 차량·보행자를 터치 → 「무슨 위반인가?」 객관식(퀴즈) → 정답이면 조치.
//   차량: 경광등 켜고 정차 유도 → 대상이 우측 갓길에 정차 → 플레이어가 그 뒤 갓길에 안전 정차 → 「고지 완료」 보너스 + 법조항(data/laws.json = T-Book 참고값) 표시.
//   보행자(무단횡단·신호위반 보행): 정답이면 계도·통고, 법조항 표시.
// 위반이 없는 대상을 세우면 감점. 법령 수치는 코드에 없다 — laws.json 에서만 읽는다.
TG.Enforcement = function (game) {
  var cfg = game.cfg, city = game.city;
  var self = this;
  this.state = 'idle';     // idle | quiz | yielding | stopped | release
  this.target = null;
  var sirenOffT = 0, warnT = 0, releaseT = 0, ticket = null, notifyT = 0, warnedOnce = false, nearT = 0;   // nearT: 대충 뒤에 선 시간(v0.10.46)   // warnedOnce: 정차 자리 안내를 한 번만 안내문으로(그 뒤는 💭)

  function me() { return game.actor ? game.actor() : game.player; }   // 순찰차, 보행자 모드면 걷는 경찰관
  function onFoot() { return game.mode === 'walk' || game.mode === 'kid' || game.afoot === true; }
  function distToTarget() { var pl = me(), c = self.target; return Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z); }
  function cancel(msg) {
    if (self.target) game.traffic.setYield(self.target, false);
    self.target = null; self.state = 'idle';
    if (msg) game.hud.notice(msg, 'warn');
  }
  // ---------- 법령 표시 ----------
  function lawById(id) { var L = game.laws; if (!L) return null; for (var i = 0; i < L.violations.length; i++) if (L.violations[i].id === id) return L.violations[i]; return null; }
  function fmtFine(law, cls) {
    cls = cls || '승용';
    if (!law || !law.fine) return '확인 중';
    if (law.fine.verified && law.fine[cls] !== null && law.fine[cls] !== undefined) return law.fine[cls].toLocaleString('ko-KR') + '원' + (cls === '보행자' ? '' : '(' + cls + ')');
    if (law.fine.candidate && law.fine.candidate[cls]) return '확인 중 · ' + (law.fine.candidate_source || '참고') + ' 값 ' + law.fine.candidate[cls].toLocaleString('ko-KR') + '원';
    return '확인 중';
  }
  function fmtPoints(law) {
    if (!law || !law.points) return '확인 중';
    if (law.points.verified && law.points.value !== null) return law.points.value + '점';
    if (law.points.candidate) return '확인 중 · ' + (law.points.candidate_source || '참고') + ' 값 ' + law.points.candidate + '점';
    return '확인 중';
  }
  function fmtArticle(law) {
    if (!law || !law.law) return '조문 확인 중';
    if (law.law.article) return law.law.act + ' ' + law.law.article + (law.law.verified ? '' : ' (확인 중)');
    return law.law.act + ' 조문 확인 중';
  }
  function lawLines(id, cls, car) {
    var law = lawById(id), out = [];
    out.push(fmtArticle(law));
    var cv = car && car.violation, measured = false;
    if (id === 'speeding' && law && law.tiers && cv && cv.kmh && cv.limit) {   // ⑬ 측정값 · 제한속도 · 초과량 한 줄(T-Book 「한 줄에 적는다」)
      var over = cv.kmh - cv.limit, list = (cv.school && law.schoolTiers) ? law.schoolTiers : law.tiers, tr = list[list.length - 1];
      for (var ti = 0; ti < list.length; ti++) if (list[ti].upTo === null || over <= list[ti].upTo) { tr = list[ti]; break; }
      measured = true;
      out.push('측정 ' + cv.kmh + 'km/h · 제한 ' + cv.limit + ' · 초과 ' + over + ' → 범칙금 ' + tr.fine.toLocaleString('ko-KR') + '원(승용) · 벌점 ' + (tr.points ? tr.points + '점' : '없음') + (cv.school ? ' · 보호구역 가중' : '') + (tr.note ? ' · ' + tr.note : ''));
    }
    if (id === 'distance' && law && law.fineHw && cv && cv.link) out.push('고속도로·자동차전용도로 — 범칙금 ' + law.fineHw.toLocaleString('ko-KR') + '원(승용 · 별표8 23호)');
    if (measured) { /* 측정 구간 줄이 금액·벌점을 이미 말했다 */ }
    else if (law && law.penalty) out.push('처벌 ' + law.penalty);   // 형사처벌 사안(무면허·음주)은 범칙금 대신 처벌을 보여 준다
    else if (id === 'jaywalk' || id === 'jaywalk-red') out.push('범칙금(보행자) ' + fmtFine(law, '보행자') + ' · 벌점 없음');
    else out.push('범칙금 ' + fmtFine(law, cls) + ' · 벌점 ' + fmtPoints(law));
    if (law && law.teach) out.push(law.teach);
    if (law && law.field) out.push('현장 — ' + law.field);                                        // 티북의 현장 요령
    if (law && law.precedent && law.precedent.indexOf('대법원') === 0) out.push('판례 — ' + law.precedent);
    return out;
  }
  var NAMES = { lane: '지정차로 통행 위반', signal: '신호위반', centerline: '중앙선 침범', pedestrian: '보행자 보호의무 위반', unsafe: '안전운전 의무 위반', buslane: '버스전용차로 위반', buslaneC: '중앙버스전용차로 통행 위반(일반도로)', jaywalk: '무단횡단(횡단보도 밖)', 'jaywalk-red': '보행자 신호위반(횡단보도 위 · 보행 적색)',
                phone: '운전 중 휴대전화 사용', litter: '차 밖으로 물건(꽁초) 던지기', animal: '동물을 안고 운전', nosignal: '방향지시등 없이 차로 변경', solidline: '실선 구간 차로 변경',
                motorcycle: '이륜차 보도 통행', bicycle: '자전거 보도 주행(타고 달림)', overtake: '앞지르기 방법 위반(우측 앞지르기)', railroad: '철길건널목 통과방법 위반', license: '무면허 운전',
                drunk: '음주운전 의심(측정 필요)', sidewalk: '보도 침범(차가 보도로 주행)', passenger: '승객 추락방지의무 위반(문 열고 주행)', cargo: '적재물 추락방지 조치 위반(낙하물)',
                pm: '개인형 이동장치 보도 통행', pmHelmet: 'PM 인명보호장구 미착용', pmTwo: 'PM 2인 이상 탑승',
                bikeCross: '자전거등 횡단보도 통행방법 위반(타고 건넘)', speeding: '속도위반(과속)', distance: '안전거리 미확보', seatbelt: '좌석안전띠 미착용(운전자)', tint: '짙은 선팅(창유리)', nolight: '밤 무등화(등화 불이행)', uturn: '불법 유턴(통행 방해 우려)', parking: '불법 주정차(횡단보도 10m 안)', gridlock: '교차로 통행방법 위반(꼬리물기)', wanted: '수배차량(중대 사건)', none: '위반 없음' };
  this.nameOf = function (id) { return NAMES[id] || id; };
  this.optionsFor = function (car) { return carOptions(car); };   // 검증에서 보기 목록을 직접 본다
  var TRAIT_V = { speeder: 'speeding', tailgate: 'distance', nobelt: 'seatbelt', tint: 'tint', nolight: 'nolight', clpass: 'centerline' };   // 습관 → 위반 이름(v0.10.36)
  function carOptions(car) {
    var onHighway = city.frameAt(car.pos.x, car.pos.z, car.heading).kind === 'link';
    var ids = onHighway ? ((car.isCargo || car.isBus) ? ['lane', 'buslane', 'unsafe', 'centerline'] : ['buslane', 'signal', 'unsafe', 'centerline']) : ['signal', 'pedestrian', 'centerline', 'nosignal'];
    if (car.isMoto) ids = ['motorcycle', 'signal', 'pedestrian', 'unsafe'];
    if (car.isBike) ids = ['bicycle', 'bikeCross', 'signal', 'pedestrian'];
    // 킥보드도 신호를 지켜야 한다 — 보기에 「신호위반」이 없으면 적색을 지나는 킥보드를 세워도 고를 항목이 없었다
    // (소유자 「킥보드 이륜차 오토바이 신호위반도 단속항목에 있어야 한다」).
    if (car.isPM) ids = ['pm', 'signal', 'pmHelmet', 'pmTwo'];
    // **비틀거리는 차는 언제나 「음주운전 의심」을 보기에 둔다.** 눈으로 사행 주행을 보고 세웠는데
    // 고를 항목이 없으면 단속을 할 수가 없다(소유자: 「음주의심차량을 단속하려면 단속항목에 있어야 하는데 없다」).
    var forced = false;
    if (car.mode === 'parked') { ids = ['signal', 'parking', 'pedestrian', 'nosignal']; forced = true; }   // ⑳ 운전자 없는 차 — 달리는 위반은 보기에 넣지 않는다
    if (car.trait === 'drunk' || (car.violation && car.violation.type === 'drunk')) {
      if (ids.indexOf('drunk') < 0) ids[ids.length - 1] = 'drunk';
      forced = true;   // 아래 무작위 보기가 이 자리를 **덮어쓰지 않게** 한다(처음엔 덮어써서 음주가 사라졌다)
    }
    // 이 차량에 기록된 위반이 기본 보기에 없으면(휴대전화·꽁초·동물·실선 등) 하나를 바꿔 넣는다 — 정답이 항상 보기 안에 있게
    var v = car.violation && car.violation.type;
    if (v && ids.indexOf(v) < 0) ids[ids.length - 1] = v;
    else if (!forced && !v && car.trait && ids.indexOf(TRAIT_V[car.trait] || car.trait) < 0 && lawById(TRAIT_V[car.trait] || car.trait)) ids[ids.length - 1] = TRAIT_V[car.trait] || car.trait;   // 습관 차량(아직 기록 전)도 보기에 후보로
    else if (!forced && !v && car.mount && ids.indexOf('phone') < 0) ids[ids.length - 1] = 'phone';   // 거치대 차량 — 「휴대전화」가 보기에 있어야 적법·위반을 가려 볼 수 있다
    else if (!forced && !v) { var extra = ['phone', 'litter', 'animal', 'nosignal', 'drunk', 'overtake', 'sidewalk', 'cargo', 'passenger', 'gridlock', 'speeding', 'distance', 'seatbelt', 'tint'][Math.floor(Math.random() * 14)]; if (ids.indexOf(extra) < 0) ids[ids.length - 1] = extra; }
    var out = ids.map(function (id) { var l = lawById(id); return { id: id, name: l ? l.short : NAMES[id] }; });
    out.push({ id: 'none', name: '위반 없음' });
    return out;
  }
  // 📡 속도위반은 눈으로 보고 단속하지 않는다 — 속도측정 장비를 단 순찰차를 타고 있을 때만(걸어 다닐 때는 아니다)
  function hasRadar() { var m = me(); return !!(m && m.spec && m.spec.speedRadar); }
  this.hasRadar = hasRadar;
  // 👁 지금 눈에 보이는 위반(v0.10.46) — 소유자 「위반 차량이 앞에 보여도 단속도 안 될 때가 있다」.
  //  정답은 **기록된 위반**(car.violation)만 봤다. 기록은 조건이 까다롭다(안전띠 18m·선팅 22m 안에서 1.75초, 휴대전화 8초, 45초 지나면 지움).
  //  그래서 손에 폰을 든 차·비틀거리는 차를 보고 골라도 「정답은 위반 없음」이 나왔다. 이제 **지금 보이는 습관**도 정답으로 받는다.
  //  휴대전화는 **주행 중**만(§49①10 — 정지 중 사용은 예외), 무등화는 밤에만, 과속은 제한 +20 넘게 달릴 때만.
  function evidenceOf(car) {
    var ev = []; if (!car || car.mode === 'incident' || car.incident) return ev;
    var t = car.trait, mv = car.v > 1.5;
    if (t === 'drunk') ev.push('drunk');
    if (t === 'phone' && !car.mount && (mv || (car.traitT || 0) > 8)) ev.push('phone');
    if (t === 'animal') ev.push('animal');
    if (t === 'nobelt' && mv) ev.push('seatbelt');
    if (t === 'tint') ev.push('tint');
    if (t === 'nolight' && TG.nightNow && mv) ev.push('nolight');
    if (t === 'door' && mv) ev.push('passenger');
    if (t === 'tailgate' && car.tgClose) ev.push('distance');
    var f = null;
    if (t === 'speeder' && hasRadar()) { f = city.frameAt(car.pos.x, car.pos.z, car.heading); var kmh = Math.round(car.v * 3.6); if (f.kind !== 'off' && f.limit < 900 && kmh > f.limit + 20) { ev.push('speeding'); car._evSpd = { kmh: kmh, limit: f.limit, school: !!f.school }; } }
    if (car.edgeRider && car.mode === 'drive') ev.push(car.isMoto ? 'motorcycle' : car.isBike ? 'bicycle' : car.isPM ? 'pm' : 'sidewalk');
    if (car.isPM) { if (car.pmTwo) ev.push('pmTwo'); if (car.pmHelmet === false) ev.push('pmHelmet'); }
    if (car.mode === 'parked' && car.illegalPark && !car.parkDone) ev.push('parking');                        // ⑳ 불법 주정차(서 있는 동안 늘 보인다)
    if (car.brtLane && !car.isBus && car.laneIdx === 0 && mv && car.mode === 'drive') ev.push('buslaneC');   // 🚌 중앙버스전용차로 1차로(v0.10.68)
    if (car.uBlock && game.traffic && game.traffic.time - (car.uTurnAt || -99) < 12) ev.push('uturn');        // ⑮ 방금 다른 차 사이로 유턴했다
    if (mv && !city.nearIntersectionZone(car.pos.x, car.pos.z)) { f = f || city.frameAt(car.pos.x, car.pos.z, car.heading); if (f.kind === 'grid' && f.lateral < -0.5) ev.push('centerline'); }
    return ev.filter(function (id) { return !!NAMES[id]; });
  }
  this.evidenceOf = evidenceOf;
  this.suspectOf = function (car) { if (!car) return null; if (car.violation) return car.violation.type; var ev = evidenceOf(car); return ev.length ? ev[0] : null; };
  function pedViolationOf(p) { var recent = p.jayLive || (p.jayDone && p.jayT < 14); if (!recent) return 'none'; return p.jayKind === 'red' ? 'jaywalk-red' : 'jaywalk'; }

  // ---------- 퀴즈(터치한 대상의 위반 고르기) ----------
  this.answer = function () { return ticket ? ticket.answer : null; };   // 검사·자동 재생용(읽기만)
  this.quiz = function (sel) {
    var pl = me();
    if (self.state === 'quiz') return false;
    var e = sel.kind === 'car' ? sel.car : sel.ped;
    // (v0.10.46) 세우던 차를 놓고 **다른 위반 차량**을 고르면 앞의 정차 유도를 접고 새 대상으로 간다(종전: 「먼저 마무리하세요」로 막혀 눈앞 위반 차를 못 잡았다)
    if ((self.state === 'yielding' || self.state === 'stopped' || self.state === 'await') && !scn && sel.kind === 'car' && e !== self.target) { cancel(null); game.hud.setTarget(null); game.hud.notice('앞 대상 정차 유도를 접고 새 대상을 단속합니다', 'info', 1800); }
    if (self.state !== 'idle') { game.hud.notice('정차 유도 중입니다 — 먼저 마무리하세요', 'warn', 1800); return false; }
    var d = Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z), d = Math.hypot(e.pos.x - pl.pos.x, e.pos.z - pl.pos.z), maxD = onFoot() ? 45 : 75;
    if (sel.kind === 'car' && d > maxD) { game.hud.notice('너무 멉니다 — ' + maxD + 'm 이내로 접근하세요', 'warn', 2000); return false; }
    if (sel.kind === 'ped' && d > 40) { game.hud.notice('너무 멉니다 — 보행자 40m 이내로 접근하세요', 'warn', 2000); return false; }
    if (sel.kind === 'car' && e.mode === 'parked' && e.parkDone) { game.hud.notice('이미 채증한 차량입니다', 'warn', 1800); return false; }
    if (sel.kind === 'car' && e.mode !== 'drive' && e.mode !== 'release' && e.mode !== 'parked') { game.hud.notice('이미 정차 중인 차량입니다', 'warn', 1800); return false; }
    if (sel.kind === 'ped' && e.warned) { game.hud.notice('이미 계도한 보행자입니다', 'warn', 1800); return false; }
    var ev = sel.kind === 'car' ? evidenceOf(e) : [];
    var answer = sel.kind === 'car' ? (e.violation ? e.violation.type : (ev[0] || 'none')) : pedViolationOf(e);
    function alsoOf(x) { var a = (sel.kind === 'car' && x && x.violation && x.violation.also) || []; return a.concat(ev.filter(function (id) { return id !== answer && a.indexOf(id) < 0; })); }   // 기록된 함께 위반 + 지금 보이는 위반
    var opts = sel.kind === 'car' ? carOptions(e) : [{ id: 'jaywalk', name: '무단횡단 — 횡단보도가 아닌 곳을 건넘(§10)' }, { id: 'jaywalk-red', name: '보행자 신호위반 — 차량 녹색·보행 적색인데 횡단보도를 건넘(§5)' }, { id: 'none', name: '위반 없음' }];
    if (sel.kind === 'car' && answer !== 'none' && !opts.some(function (o) { return o.id === answer; })) {   // 정답이 늘 보기 안에 있게(음주 보기는 남긴다)
      for (var oi = opts.length - 2; oi >= 0; oi--) if (opts[oi].id !== 'drunk') { var la = lawById(answer); opts[oi] = { id: answer, name: la ? la.short : NAMES[answer] }; break; }
    }
    self.state = 'quiz'; game.setPaused(true, 'ticket');
    ticket = { sel: sel, answer: answer, t: cfg.TICKET_SECONDS, done: false };
    function choose(choice) {
      if (!ticket || ticket.done) return; ticket.done = true;
      var lines = [], delta = 0, kind = 'ok', S = cfg.SCORE, lawId = answer, act = false;
      if (answer === 'none') {
        if (choice === 'none') { delta = 5; lines.push('정답 · 위반 없음 — 잘 봤습니다 (+5)'); lines.push('위반을 직접 목격한 대상만 단속합니다.'); TG.audio.good(); game.stats.correct++; }
        else { delta = S.noViolation; kind = 'warn'; lines.push('위반 없음 — 무작위 단속은 감점 (' + delta + ')'); TG.audio.bad(); }
        var mNote = e.mount && lawById('phone'); if (mNote && mNote.mountNote) lines.push(mNote.mountNote);   // 거치대 차량이면 왜 적법인지(티북 문구)
      } else if (choice === answer || alsoOf(e).indexOf(choice) >= 0) {
        // 함께 위반(예: 킥보드 2인 탑승 + 인명보호장구 미착용)이면 어느 쪽을 골라도 정답이고, 둘 다 알려 준다
        var alsoL = alsoOf(e).concat([answer]).filter(function (x) { return x !== choice; });
        if (choice !== answer) { lawId = choice; answer = choice; }
        if (sel.kind === 'car' && !e.violation) {   // 눈으로 보고 잡은 위반을 기록으로 남긴다(정차 유도·하차 고지·과속 측정 줄이 이 값을 읽는다)
          e.violation = { type: answer, t: game.traffic.time, node: null, seen: true }; if (e.marker) e.marker.visible = true;
          if (answer === 'speeding' && e._evSpd) { e.violation.kmh = e._evSpd.kmh; e.violation.limit = e._evSpd.limit; e.violation.school = e._evSpd.school; }
        }
        delta = S.correct; act = true; lines.push('정답 · ' + NAMES[answer] + (alsoL.length ? ' · 함께 위반: ' + alsoL.map(function (x) { return NAMES[x] || x; }).join(', ') : '') + ' (+' + delta + ')'); lines = lines.concat(lawLines(lawId, e.isBus ? '승합' : '승용', sel.kind === 'car' ? e : null)); TG.audio.good(); game.stats.correct++;
        // 📖 캠페인 장 목표가 위반 종류를 본다(8월 음주 · 9월 고속도로 등)
        game.stats.byType = game.stats.byType || {}; game.stats.byType[answer] = (game.stats.byType[answer] || 0) + 1;
        if (sel.kind === 'car' && e && game.city && game.city.frameAt(e.pos.x, e.pos.z, e.heading).kind === 'link') game.stats.hwStops = (game.stats.hwStops || 0) + 1;
        if (game.praise) game.praise.cheer('quiz', 22, { feed: '정확한 판단 · ' + NAMES[answer] });   // 🎖 재치 있는 한마디 + 경험치(콤보가 쌓인다)
      } else if (choice !== 'none' && choice !== 'timeout' && (choice === 'jaywalk' || choice === 'jaywalk-red') && (answer === 'jaywalk' || answer === 'jaywalk-red')) {
        delta = S.wrongChoice; act = true; kind = 'warn'; lines.push('부분 정답 — 정확히는 「' + NAMES[answer] + '」 (+' + delta + ')'); lines = lines.concat(lawLines(answer)); TG.audio.bad();
      } else {
        kind = 'warn'; lines.push((choice === 'timeout' ? '시간 초과' : '오답') + ' — 정답은 「' + NAMES[answer] + '」'); lines = lines.concat(lawLines(lawId, '승용')); lines.push('다시 관찰하고 단속하세요.'); TG.audio.bad();
        if (game.crew) game.crew.say('wrong', 3.5, 60);
        if (game.praise) game.praise.miss();   // 콤보만 끊는다 — 틀렸다고 벌하지 않는다(오답 노트가 따로 맡는다)
      }
      if (sel.kind === 'car' && !hasRadar() && answer !== 'speeding' && (choice === 'speeding' || e.trait === 'speeder')) { var spL = lawById('speeding'); if (spL && spL.deviceNote) lines.push(spL.deviceNote); }
      game.stats.stops++; if (sel.kind === 'ped') game.stats.warned++;
      // 오답 노트: 틀린 것은 사라지지 않고 모인다. 두 번 더 맞혀야 목록에서 빠진다.
      if (game.career) game.career.noteAnswer(answer, choice === answer);
      game.addScore(delta, null);
      game.hud.ticketResult(lines, kind, function () {
        if (game.inspect) game.inspect.close();   // 📸 장면을 거두고 원래 시점으로
        ticket = null; game.hud.hideTicket(); game.setPaused(false, 'ticket'); self.state = 'idle';
        if (act) {
          if (sel.kind !== 'car') warnPed(e);
          else if (e.mode === 'parked') parkedDone(e);   // ⑳ 운전자 부재 — 세우지 않고 사진 채증으로 끝낸다
          else if (game.response && game.response.tierOf(e) === 'C') game.response.blackbox(e);   // 이륜차·자전거·PM 단순 위반: 추격·정차 유도 없이 영상 단속
          else startPullover(e);
        }
      });
    }
    ticket.onChoice = choose;
    game.hud.showTicket(opts, cfg.TICKET_SECONDS, choose, sel.kind === 'car' ? '이 차량의 위반은?' : '이 보행자의 위반은?');
    if (game.hud.ticketPic && TG.vpic) game.hud.ticketPic(TG.vpic.forSel(sel, answer));   // 🖼 위반 장면 그림(위반 없음이면 평범한 모습)
    if (sel.kind === 'car' && game.inspectShot) game.inspectShot(sel);   // 📸 뒤 화면 = 그 위반이 보이는 장면(안전띠면 운전석 창 · v0.10.51)
    game.hud.setTarget(null);
    return true;
  };
  // ⑳ 불법 주정차 채증(v0.10.61): 운전자가 없으니 정차 유도·고지가 없다. 사진을 남기고 고용주등 과태료로 통지한다(T-Book v23.35).
  function parkedDone(car) {
    car.parkDone = true; car.illegalPark = false; car.violation = null; if (car.marker) car.marker.visible = false;
    if (game.metrics) game.metrics.ev('pulloverDone');
    TG.audio.shutter && TG.audio.shutter();
    var L = lawById('parking'), bonus = 10;
    game.addScore(bonus, null);
    game.hud.notice('📸 사진 채증 · 운전자 부재 — 과태료 통지 (+' + bonus + ')', 'good', 2600);
    if (L && L.absentNote) game.hud.hint(L.absentNote);
    game.stats.parkPhotos = (game.stats.parkPhotos || 0) + 1;
    if (game.story) game.story.onEnforced(car);
    if (game.praise) game.praise.cheer('stop_ok', 20, { feed: '불법 주정차 채증' });
  }
  function warnPed(p) { p.warned = true; if (p.state !== 'jaywalk' && p.state !== 'cross') { p.state = 'warned'; p.waitT = 0; } game.hud.notice('보행자 계도 완료 — 횡단보도로 안내', 'good', 2400); }
  // 정차 유도 시작(정답 뒤 자동). 경광등을 켜고 대상을 우측으로 세운다.
  function startPullover(car) {
    var pl = me();
    if (car.mode !== 'drive' && car.mode !== 'release') return;
    if (!onFoot() && !pl.siren) { pl.setSiren(true); TG.audio.setSiren(true); game.hud.setSiren(true); }
    self.target = car; self.state = 'yielding'; sirenOffT = 0; warnT = 0; notifyT = 0; warnedOnce = false; nearT = 0; if (game.stopcam) game.stopcam.resetSignal();
    game.traffic.setYield(car, true);
    // 📏 v0.10.15 — 전에는 안내문 둘을 연달아 띄워 앞의 것을 스스로 덮었다. 앰프 자막만 남기고 절차는 💭 안내 줄로.
    if (onFoot()) { TG.audio.alert(); TG.audio.pa('앞 차량, 우측 가장자리에 정차하세요. 수신호입니다'); game.hud.notice('📢 앞 차량, 우측 가장자리에 정차하세요', 'info', 2600); game.hud.hint('보도 쪽 창 옆(3m 안)으로 걸어가면 고지 완료'); }
    else { TG.audio.alert(); TG.audio.pa('앞 차량, 우측 가장자리에 정차하십시오'); game.hud.notice('📢 앞 차량, 우측 가장자리에 정차하십시오', 'info', 2600); game.hud.hint('대상 뒤 갓길에 안전하게 서면 고지 완료'); }
    game.hud.setTarget('정차 유도 중');
  }
  // 고지 완료: 플레이어가 대상 뒤 갓길에 안전하게 섰을 때(도보: 운전석 옆에 섰을 때). MDT 면허 조회 — 무면허가 드러나면 추가 조치(+15, 「무면허 운전」 조문)
  // ---------- 단속 하차 장면 ----------
  // 소유자: 「단속시 자연스럽게 하차하고 단속하는 장면을 넣는다.」 · 「일단 단순하게. 첫번째 목적은 위반사항이 뭔지를 알리는 것.」
  // 그래서 장면은 셋뿐이다 — **내린다 → 운전석 약간 뒤 측면으로 간다 → 위반사항을 말한다.**
  // 접근 위치는 T-Book 하차 근무 기본수칙: 「대상 차량은 운전석 약간 뒤 측면에서 접근(정면·진행경로 금지)」.
  var scn = null;
  function sceneStart(car) {
    if (scn || onFoot() || !TG.Character || !game.scene) return false;
    var pl = me(); if (!pl) return false;
    var pf = [Math.sin(pl.heading), Math.cos(pl.heading)], plx = -pf[1], plz = pf[0];
    var sx = pl.pos.x + plx * (pl.wid / 2 + 0.55), sz = pl.pos.z + plz * (pl.wid / 2 + 0.55);   // 보도 쪽(오른쪽) 문 옆
    var cf = [Math.sin(car.heading), Math.cos(car.heading)], clx = -cf[1], clz = cf[0];
    // 보도 쪽 창 옆, **0.8m 뒤**(정면·진행경로에 서지 않는다)
    var tx = car.pos.x - cf[0] * 0.8 + clx * (car.wid / 2 + 0.85), tz = car.pos.z - cf[1] * 0.8 + clz * (car.wid / 2 + 0.85);
    var a = TG.Character.actor(game.scene, game.terrain, 'officer', sx, sz, pl.heading);
    scn = { car: car, a: a, t: 0, phase: 'go', sx: sx, sz: sz, tx: tx, tz: tz };
    a.goTo(tx, tz, 1.35);
    game.hud.setTarget('🚶 하차 — 보도 쪽 창 약간 뒤로 접근합니다');
    game.hud.hint('차 흐름을 등지지 않는다 · 정면·진행경로에 서지 않는다');
    return true;
  }
  function sceneUpdate(dt) {
    if (!scn) return;
    var w = scn; w.t += dt;
    w.a.update(dt, w.phase === 'tell');
    if (w.phase === 'go') {
      w.a.lookAtPos(w.car.pos);
      if (Math.hypot(w.a.pos.x - w.tx, w.a.pos.z - w.tz) < 0.8 || w.t > 8) {
        w.phase = 'tell'; w.t = 0;
        w.a.face(Math.atan2(w.car.pos.x - w.a.pos.x, w.car.pos.z - w.a.pos.z));   // 운전자를 바라본다
        w.a.lookAtPos(w.car.pos);
        // **위반사항을 알린다** — 이것이 이 장면의 첫째 목적이다
        var nm = w.car.violation ? self.nameOf(w.car.violation.type) : '안전 운전 의무';
        game.hud.notice('🚶 「안녕하십니까, 교통경찰입니다. ' + nm + '으로 정차를 요구했습니다. 면허증 제시해 주십시오」', 'alert', 5200);
        TG.audio.say('안녕하십니까 교통경찰입니다. ' + nm + '으로 정차를 요구했습니다. 면허증 제시해 주십시오', { kind: 'officer' });
      }
      return;
    }
    if (w.phase === 'tell') {
      if (w.t > 2.8) { w.phase = 'back'; w.t = 0; w.a.goTo(w.sx, w.sz, 1.35); completePullover(w.car); self.target = null; }
      return;
    }
    if (Math.hypot(w.a.pos.x - w.sx, w.a.pos.z - w.sz) < 1.0 || w.t > 8) { if (w.a.dispose) w.a.dispose(); scn = null; }
  }
  self.sceneOn = function () { return !!scn; };
  // 🗣 운전자 한마디(v0.10.45) — 인기 경찰 역할극(FiveM 경찰 RP)이 사랑받는 까닭이 「세운 운전자의 반응」이다(조사 2026-09).
  //  여기서는 **한 줄만** 보인다(소유자: 단속 장면은 간단하게) — 점수·절차는 그대로. 거친 말·폭력은 없다.
  //  응대 요령은 💭 속말로(사정은 듣되 기준은 같다). 음주 의심은 음주 절차 화면이 따로 있어 말하지 않는다.
  var SAYS = {
    phone: ['내비 보느라 잠깐 만졌어요.', '급한 연락이라… 금방 내려놨어요.'],
    speeding: ['뒤차가 바짝 붙어서 속도를 좀 냈어요.', '제한속도 표지를 못 봤어요.'],
    red: ['노란불이었던 것 같은데요?', '앞차 따라가다 보니 그만…'],
    signal: ['노란불이었던 것 같은데요?', '앞차 따라가다 보니 그만…'],
    seatbelt: ['바로 앞이라 안 맸어요.', '답답해서 잠깐 풀었어요.'],
    tint: ['출고할 때부터 이랬어요.'],
    distance: ['늦을까 봐 조금 붙었네요.'],
    centerline: ['앞차가 너무 느려서요…'],
    _: ['죄송합니다, 몰랐어요.', '한 번만 봐주시면 안 될까요?', '급한 일이 있어서요.', '제가 뭘 잘못했죠?']
  };
  var REPLY = ['💭 사정은 듣되 기준은 같다 — 차분하게 위반 사항과 근거를 알린다', '💭 목소리를 낮추고 규칙이 왜 있는지 한 문장으로 설명한다', '💭 말다툼하지 않는다 — 고지하고 이의 절차를 안내한다'];
  function driverSays(car) {
    if (!car || car._said || (TG.mode && TG.mode.sim)) return;
    var t = car.violation && car.violation.type; if (t === 'drunk') return;
    car._said = true;
    var pool = SAYS[t] || SAYS._, line = pool[(car.id || 0) % pool.length];
    setTimeout(function () { if (game.state !== 'play') return; game.hud.notice('🗣 운전자 — 「' + line + '」', 'info', 2200); if (game.hud.hint) game.hud.hint(REPLY[(car.id || 0) % REPLY.length]); }, 500);
  }
  function completePullover(car) {
    if (game.metrics) game.metrics.ev('pulloverDone');
    var bonus = 10;
    game.addScore(bonus, null);
    game.hud.notice('고지 완료 — ' + (onFoot() ? '운전자에게 위반 고지' : '안전한 위치에 정차') + ' (+' + bonus + ')', 'good', 3200);
    game.hud.hint(onFoot() ? '차도 쪽에 등을 보이지 않는다 — 차 뒤쪽·보도 쪽에서 응대' : '단속 뒤에는 차로로 안전하게 복귀한다');
    TG.audio.good();
    if (game.story) game.story.onEnforced(car);   // 🔗 사건 사슬: 그 차가 사슬의 대상이면 다음 단계로
    if (game.praise) {   // 🎖 한 대 정리 — 첫 단속에는 메달이 붙는다(콜오브듀티식 「처음 해낸 일」)
      game.praise.cheer('stop_ok', 25, { feed: '정차 유도 완료' });
      if ((game.stats.stops || 0) >= 1) game.praise.medal('first-stop', '첫 단속 완료', 20);
      if ((game.stats.stops || 0) >= 5) game.praise.medal('five-stops', '단속 5건 — 현장의 눈', 40);
    }
    if (car.noLicense) {
      car.noLicense = false; game.addScore(15, null); game.stats.correct++;
      var L2 = lawById('license');
      setTimeout(function () { game.hud.notice('MDT 면허 조회: 무면허 운전 확인 — 추가 조치 (+15) · ' + fmtArticle(L2), 'alert', 5200); TG.audio.alert(); }, 1800);
    } else setTimeout(function () { if (game.state === 'play') game.hud.hint('MDT 면허 조회: 이상 없음'); }, 1800);
    var drunkStop = !!(car.violation && car.violation.type === 'drunk');   // (v0.10.176) 아래 setYield(false) 가 violation 을 지운다 — 그 뒤에 읽어 절차 화면이 한 번도 안 열렸다
    game.traffic.setYield(car, false);
    self.state = 'release'; releaseT = 4; game.hud.setTarget(null);
    // 음주 의심으로 세운 차는 여기서 끝나지 않는다 — 감지 → 음용수 → 측정 → 고지 → (불복 시) 채혈까지 밟는다.
    if (drunkStop && game.drunkProc) {
      setTimeout(function () { if (game.state === 'play') game.drunkProc.start(car); }, 900);
    }
  }

  this.update = function (dt) {
    var pl = me();
    if (scn) { sceneUpdate(dt); return; }   // 하차 장면 중에는 다른 판정을 멈춘다
    if (self.state === 'idle' || self.state === 'quiz') return;
    if (self.state === 'yielding' || self.state === 'stopped' || self.state === 'await') {
      if (distToTarget() > 130) { cancel('대상을 놓쳤습니다 — 정차 유도 취소'); game.hud.setTarget(null); return; }
      if (!onFoot() && game.stopcam) game.stopcam.noteSignal(pl.signal);
      if (!onFoot()) { if (!pl.siren) { sirenOffT += dt; if (sirenOffT > 3) { cancel('경광등을 꺼서 정차 유도가 취소되었습니다'); game.hud.setTarget(null); return; } } else sirenOffT = 0; }
      var c2 = self.target;
      if (c2.mode === 'stopped') {
        if (self.state !== 'stopped' && self.state !== 'await') { self.state = 'stopped'; game.hud.setTarget(onFoot() ? '대상 정차 — 보도 쪽 창 옆(3m 안)으로 가세요' : '대상 정차 — 그 뒤 우측 가장자리에 정차하세요'); }
        if (onFoot()) {
          // 소유자 지시(2026-09-16): 「하차하고 단속되는 장면을 간단하게 만들어서 그냥 진행만 되게. 복잡할 필요 없을 듯.」
          // 순찰차에서 내렸으면(afoot) 걸어간 거리를 재지 않는다 — 내리는 순간부터 2초 뒤 고지가 끝난다.
          // 도보 근무(walk·kid)는 종전대로 운전석 옆으로 걸어간다(그쪽은 차가 없고 걷는 것이 근무다).
          if (game.afoot) {
            if (notifyT <= 0) { notifyT = 2.0; game.hud.setTarget('🚶 하차 — 위반사항 고지 중'); game.hud.hintNow('운전자에게 위반사항을 알리고 있습니다'); driverSays(c2); }
            notifyT -= dt;
            if (notifyT <= 0) { notifyT = 0; completePullover(c2); self.target = null; }
            return;
          }
          if (distToTarget() < 3.6 && pl.telemetry.speed < 0.5) {   // (v0.10.197) 차가 지나는 쪽이 아니라 보도 쪽에 서야 고지한다 — 소유자 2026-12-26 「안전을 위해 도로 우측으로」
            var rf = [Math.sin(c2.heading), Math.cos(c2.heading)], sideR = -(pl.pos.x - c2.pos.x) * rf[1] + (pl.pos.z - c2.pos.z) * rf[0];
            if (sideR > 0.3) { completePullover(c2); self.target = null; } else if ((warnT -= dt) <= 0) { warnT = 3; game.hud.hint('차로 쪽은 위험해요 — 보도 쪽 창 옆으로 돌아가 서세요'); }
          }
          return;
        }
        if (pl.telemetry.speed < 0.3) {
          var cf = [Math.sin(c2.heading), Math.cos(c2.heading)], crx = -cf[1], crz = cf[0];
          var dx = pl.pos.x - c2.pos.x, dz = pl.pos.z - c2.pos.z, along = dx * cf[0] + dz * cf[1], lat = dx * crx + dz * crz;
          var frame = city.frameAt(pl.pos.x, pl.pos.z, pl.heading);
          var behind = along <= -cfg.STOP_BEHIND_MIN && along >= -cfg.STOP_BEHIND_MAX && Math.abs(lat) < 3.5;
          var sMin = frame.kind === 'grid' ? Math.min(frame.shoulderMin, city.halfOf(frame.axis, frame.idx) - 1.5) : frame.shoulderMin;   // 좁은 길(한 차로)은 연석에 붙여도 기준에 못 닿아 정차가 끝나지 않았다(v0.10.201)
          var shoulder = frame.lateral >= sMin || (Math.abs(lat) < 1 && city.frameAt(c2.pos.x, c2.pos.z, c2.heading).kind !== frame.kind), lenient = false;   // 길이 이어지는 자리(시내 도로 → 교외 도로)는 폭 기준이 달라 — 대상 바로 뒤에 나란하면 된다
          // (v0.10.46) 소유자 「너무 딱딱하다」 — 3~15m·가장자리 칸을 한 치도 안 봐주면 세워 놓고도 끝나지 않았다.
          //  **대충 뒤(2~25m · 옆 5m 안)에 3초 서 있고 가장자리 쪽으로 붙었으면**(기준 −0.5m · v0.10.197 종전 −1.2m 는 끝 차로 한가운데까지 받아 주었다 — 소유자 2026-12-26 「도로 우측으로 정차하여 단속」) 받아 주고, 바른 자리는 💭 로 알린다.
          if (!(behind && shoulder)) {
            if (along <= -2 && along >= -25 && Math.abs(lat) < 5 && frame.lateral >= sMin - 0.5) { nearT += dt; if (nearT > 3) { behind = shoulder = lenient = true; } } else nearT = 0;
          }
          if (behind && shoulder) {
            if (lenient) setTimeout(function () { if (game.state === 'play') game.hud.hint('💭 다음엔 대상 바로 뒤 3~15m · 우측 가장자리에 붙여 세우면 더 안전합니다'); }, 2600);
            // 소유자 지시(2026-09-12): 단속 **장면**은 보여주지 않는다. 세운 뒤 **하차해서 운전석 옆으로 가면** 고지가 끝난다.
            if (cfg.ENF_SCENE && sceneStart(c2)) return;
            if (cfg.ENF_SCENE) { completePullover(c2); self.target = null; return; }
            if (self.state !== 'await' && game.stopcam) { var sc = game.stopcam.start(c2, pl); if (sc && game.praise) game.praise.cheer('stop_ok', sc.score === 3 ? 15 : 6, { feed: sc.grade }); }
            if (self.state !== 'await') { self.state = 'await'; game.hud.setTarget('✅ 정차 완료 — 🚶 하차하면 고지가 끝납니다'); game.hud.hintNow('🚶 하차 단추를 누르세요(뒤에서 차가 오면 지나간 뒤에 내립니다)'); }
            return;
          }
          warnT -= dt;
          // 📏 v0.10.15 — 이 줄이 안내문 시간의 40% 를 혼자 먹고 있었다(자동 재생 3판 실측 34회 · 74.8초).
          //  **처음 한 번만 안내문**으로 띄우고, 되풀이는 💭 안내 줄로 보낸다(같은 말이 화면 위를 계속 덮으면 앞 도로가 안 보인다).
          if (warnT <= 0) {
            warnT = 4;
            var wmsg = behind ? '안전 확보 안 됨 — 차로 위입니다. 우측 가장자리로' : '대상 차량 바로 뒤(3~15m)에 정차하세요';
            if (!warnedOnce) { warnedOnce = true; game.hud.notice(wmsg, 'warn', 2200); } else game.hud.hint(wmsg);
          }
        }
      }
      return;
    }
    if (self.state === 'release') { releaseT -= dt; if (releaseT <= 0) { self.state = 'idle'; self.target = null; } }
  };
  this.tickTicket = function (dt) {
    if (!ticket || ticket.done) return;
    ticket.t -= dt; game.hud.ticketTimer(ticket.t / cfg.TICKET_SECONDS);
    if (ticket.t <= 0 && ticket.onChoice) ticket.onChoice('timeout');
  };
  this.cancel = cancel;
  this.reset = function () { if (ticket) { ticket = null; game.hud.hideTicket(); } if (scn) { if (scn.a.dispose) scn.a.dispose(); scn = null; } self.state = 'idle'; self.target = null; };
};
