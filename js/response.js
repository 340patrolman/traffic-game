// 경찰 대응 원칙(도로교통법의 목적 = 위험과 장해의 방지·제거). 추격은 목적이 아니라 최후의 수단이다.
//
//  등급 A(중대·적극 대응): 음주운전 의심 · 무면허 · 수배차량(절도·강도). 무전으로 상황을 먼저 전파하고, 경광등·사이렌으로 정차 유도. 추격 허용(부수적 피해 최소화 의무).
//  등급 B(일반 차량 위반): 신호위반·보행자 보호 위반·중앙선·과속 등. 정차 유도해 현장 단속. 도주하거나 정차가 위험하면 블랙박스 영상 + 무전.
//  등급 C(이륜차·자전거·개인형 이동장치의 단순 위반): 추격하지 않는다. 순찰차 블랙박스로 영상 기록 → 통고처분 의뢰, 무전으로 전파해 다른 순찰차가 안전한 곳에서 처리.
//    이유: 이륜차·자전거·PM 은 추격하면 넘어져 사람이 죽거나 다친다. 단순 교통위반의 법익보다 추격의 위험이 크다.
TG.Response = function (game) {
  var self = this, cfg = game.cfg, S = cfg.SCORE;
  var TIER = { drunk: 'A', license: 'A', wanted: 'A', motorcycle: 'C', bicycle: 'C', pm: 'C', pmHelmet: 'C', pmTwo: 'C', bikeCross: 'C' };
  this.state = { videos: 0, radios: 0, handedOver: 0, pursuitWarn: 0, pursuitT: 0, lastRadio: '' };
  var pending = [];   // 무전 전파 뒤 인접 순찰차가 처리하는 대상

  function tierOf(car) {
    if (!car) return 'B';
    if (car.wanted) return 'A';
    var v = car.violation && car.violation.type;
    if (v && TIER[v]) return TIER[v];
    if (car.isMoto || car.isBike || car.isPM) return 'C';
    return 'B';
  }
  this.tierOf = tierOf;
  function kindName(car) { return car.isPM ? '개인형 이동장치' : car.isBike ? '자전거' : car.isMoto ? '이륜차' : car.isBus ? '버스' : car.type === 'truck' ? '화물차' : car.type === 'pickup' ? '화물차(픽업)' : '승용차'; }
  this.kindName = kindName;
  // 지금 화면 앞의 대상(선택한 것 우선, 없으면 전방 70m 안 위반 차량)
  function target(maxDist) {
    var sel = game.selected;
    if (sel && sel.kind === 'car' && sel.car.violation) return sel.car;
    // 추격 중에는 **추격 대상**을 먼저 무전한다 — 가장 가까운 위반 차를 고르면 옆의 킥보드를 무전하고
    // 정작 추격 대상은 전파되지 않았다(v0.9.51 검증 24회 중 1회). 추격 대상이 무전 거리 안에 있을 때만.
    var ch = game.chase && game.chase.car, meC = game.actor ? game.actor() : game.player;
    if (ch && ch.chase && game.traffic.cars.indexOf(ch) >= 0 && Math.hypot(ch.pos.x - meC.pos.x, ch.pos.z - meC.pos.z) < (maxDist || 70)) return ch;
    var me = game.actor ? game.actor() : game.player, pf = me.forward(), best = null, bd = maxDist || 70;
    game.traffic.cars.forEach(function (c) {
      if (!c.violation && !c.wanted && !(c.incident && !c.incident.handled)) return;
      var dx = c.pos.x - me.pos.x, dz = c.pos.z - me.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && dx * pf[0] + dz * pf[1] > -4) { bd = d; best = c; }
    });
    return best;
  }
  // ---------- 고장차량·교통사고 현장 처리 ----------
  // 절차: 경광등 켜고 현장 뒤에 정차 → 📡 무전(상황 전파·견인/구급 요청) → 2초 유지 = 안전조치 완료.
  var inc = { car: null, t: 0, notice: 0 };
  function incidentUpdate(dt) {
    var pl = game.player; if (!pl || game.mode === 'kid' || game.mode === 'walk') { inc.car = null; return; }
    var near = null, bd = 45;
    game.traffic.cars.forEach(function (c) {
      if (!c.incident || c.incident.handled) return;
      var d = Math.hypot(c.pos.x - pl.pos.x, c.pos.z - pl.pos.z) - (c.incident.tried ? 17 : 0) - (game.iscene && game.iscene.reach ? game.iscene.reach(c) : 0);   // 가차로로 11m 앞까지 빠져도 같은 현장이다(v0.10.198)
      if (d < bd) { bd = d; near = c; }
    });
    if (near !== inc.car) { inc.car = near; inc.t = 0; if (near) { inc.notice = 0; } }
    if (!near) { if (pl.setSign && inc.signOn) { pl.setSign(false); inc.signOn = false; } return; }
    // 승강식 전광판: 현장 뒤에 서면 올려서 뒤차에 알린다(사고 처리 중 + 비켜갈 방향 화살표)
    if (pl.setSign && !inc.signOn && Math.hypot(near.pos.x - pl.pos.x, near.pos.z - pl.pos.z) < 30) {
      var side = (near.incident && near.incident.side) || 'left';
      pl.setSign(true, near.incident.kind === 'crash' ? '사고 처리 중' : '고장차량 서행', side === 'right' ? 'right' : 'left');
      inc.signOn = true;
      game.hud.hint('전광판을 올렸다 — 뒤차가 글자와 화살표를 보고 미리 차로를 옮긴다');
    }
    var kindTxt = near.incident.kind === 'crash' ? '교통사고' : '고장차량';
    inc.notice -= dt;
    var behind = false, pf2 = pl.forward(), dx2 = near.pos.x - pl.pos.x, dz2 = near.pos.z - pl.pos.z, along = dx2 * pf2[0] + dz2 * pf2[1];
    // 사고 현장은 **후방 30~50m 방패**가 원칙이라 뒤에 서는 창을 62m 까지 넓힌다(고장차는 종전 22m).
    var hwX = game.iscene && game.iscene.reach ? game.iscene.reach(near) : 0;   // 🛣 고속도로는 100m 뒤 방패까지(v0.10.199)
    var farBack = (near.incident.kind === 'crash' ? 62 : 22) + hwX;
    // 비스듬히(약 15도) 세우면 40m 뒤에서 옆으로 10m 벌어진다 — 사고 현장은 옆 여유를 넓게 본다.
    behind = along > 3 && along < farBack && Math.abs(dx2 * -pf2[1] + dz2 * pf2[0]) < (near.incident.kind === 'crash' ? 16 : 9);
    if (hwX) { var shH = game.iscene.shieldOf(near); behind = !!shH && shH.along > 3 && shH.along < farBack && Math.abs(shH.lat) < 14 && shH.angle < 60; }   // 멀리 비스듬히 서면 차 방향으로 잰 옆 거리가 크게 벌어진다 — 길 방향으로 잰다
    if (inc.notice <= 0 && game.drill && !game.drill.done) inc.notice = 7;   // 🦺 연습 중에는 연습 길잡이가 말한다(v0.10.161)
    if (inc.notice <= 0) {
      inc.notice = 7;
      game.hud.notice('⚠ ' + kindTxt + ' 발견', 'alert', 2600);
      game.hud.hint('경광등을 켜고 현장 뒤에 정차 → 📡 무전으로 견인·구급 요청');
      game.hud.hint('현장 뒤에 서서 뒤차를 막아 준다. 삼각대 안쪽으로 들어가지 않는다');
    }
    // 사고 현장은 **안전조치가 갖춰져야** 끝난다(T-Book 2차사고 철칙: 라바콘 후방 3중 → 순찰차 쉴드 → 본선 체류 최소화).
    // 고장차(broken)는 종전대로 경광등·후방 정차·무전이면 끝난다.
    var crash = near.incident.kind === 'crash', sc = game.iscene || null;
    var safe = !crash || !sc || sc.ready(near);
    var shield = !crash || !sc ? { ok: true } : (sc.shieldOf(near) || { ok: true });
    var towDrill = !!(game.drill && game.drill.kind === 'tow' && !game.drill.done);   // 🦺 견인 연습은 끌어내야 끝난다(뒤에 서서 무전만으로 끝나면 안 된다 · 검수 지적)
    var ok = pl.siren && behind && pl.speedKmh() < 2 && near.radioed && safe && !towDrill;

    inc.t = ok ? inc.t + dt : 0;
    if (inc.t > 2) {
      near.incident.handled = true; inc.car = null; inc.t = 0;
      if (pl.setSign) { pl.setSign(false); inc.signOn = false; }
      game.addScore(S.incident, null); game.stats.incidents = (game.stats.incidents || 0) + 1; if (game.story && game.story.onIncident) game.story.onIncident(near);
      // 순찰차 방패(후방 30~50m · 약 15도)로 섰으면 가점 — T-Book 「순찰차를 방패로」
      if (near.incident.moved) game.stats.movedOut = (game.stats.movedOut || 0) + 1;   // 가차로로 바로 뺀 사고(v0.10.198)
      if (crash && sc && shield && shield.ok) { game.addScore(S.sceneShield || 10, null); game.stats.shields = (game.stats.shields || 0) + 1; }
      game.hud.notice('✅ ' + kindTxt + ' 안전조치 완료 (+' + S.incident + ')', 'good', 2600);
      game.hud.pop('✅ +' + S.incident, 'good'); TG.audio.jingle(3);
      if (game.praise) { game.praise.cheer('help', 45, { feed: '현장 안전조치 🛠', voice: true }); game.praise.medal('scene-safe', '현장을 지켰다', 30); }   // 보람 — 어려운 사람을 돕는 쪽이 제일 크게 쳐 준다
      TG.audio.say(kindTxt + ' 안전조치 완료. 견인 요청했습니다', { kind: 'officer', queue: true });
      // (v0.10.199) 차를 견인해 간 뒤에는 라바콘도 거둔다 — 종전에는 차만 사라지고 라바콘과 서행 구역이 길에 남았다. 고속도로는 줄이 길어 조금 더 둔다.
      setTimeout(function () { if (game.traffic.clearIncidents) game.traffic.clearIncidents(); if (sc && sc.forCar && sc.forCar(near)) sc.clear(); }, hwX ? 16000 : 6000);
    } else if (!towDrill && pl.siren && behind && pl.speedKmh() < 2 && !near.radioed && inc.notice < 5.6) {
      game.hud.hint('📡 무전으로 상황을 전파하고 견인·구급을 요청하세요');
    } else if (crash && sc && shield && !shield.ok && shield.along > 3 && shield.along < 22 && inc.notice < 5.2) {
      var L2 = game.laws && game.laws.incidentScene;
      game.hud.hint((L2 && L2.shield && L2.shield.how) || '현장 후방 30~50m 에 비스듬히 세워 순찰차를 방패로');
    } else if (crash && sc && near.radioed && !safe && inc.notice < 5.6) {
      var nx = sc.next(near);
      if (nx.ico) game.hud.hint(nx.ico + ' ' + (nx.hint || ''));
      else game.hud.hint((nx.step === 'flare' ? '🔥 ' : '🚧 ') + (nx.hint || '') + ' (' + nx.closed + '/' + nx.need + ' 차로)');
    }

  }
  this.target = target;
  function vName(car) {
    if (!car.violation) return car.wanted ? '수배차량' : '위반 없음';
    var n = game.enforcement.nameOf(car.violation.type);
    (car.violation.also || []).forEach(function (a) { n += ' · ' + game.enforcement.nameOf(a); });   // 함께 위반(킥보드 2인 + 헬멧)
    return n;
  }

  // 「이륜차」+「이륜차 보도 통행」처럼 위반 이름이 이미 차종으로 시작하면 차종을 한 번만 말한다(v0.10.216)
  function whoWhat(kn, nm) { var r = String(nm).split(kn + ' ').join(''); if (kn === '개인형 이동장치') r = r.split('PM ').join(''); return r.indexOf(kn) === 0 ? r : kn + ' ' + r; }
  this.whoWhat = whoWhat;

  // ---------- 📹 블랙박스 영상 단속 ----------
  // 정차시키지 않고 영상으로 기록해 통고처분을 의뢰한다. 이륜차·자전거·PM 의 단순 위반은 이것이 정답.
  // 📋 발생보고(KICS) — v0.10.29. 소유자 현장 지시(경찰 내부 게시판 실무 의견 2026-09):
  //  「이륜차가 위반하고 정차를 거부할 시 **발생보고**로 처리하면 됨.」
  //  추격하지 않고 채증한 뒤 도로교통법위반 발생보고를 올리면, 사고조사팀이 운전자를 불러 통고처분하고
  //  사안에 따라 난폭운전(제46조의3)으로 간다. **순찰차 블랙박스로 안전신문고 신고는 안 된다**(현장 의견).
  //  법령 문구는 코드에 없다 — laws.json 의 fieldReport 에서만 읽는다.
  this.pending = null;
  this.canReport = function () { return !!self.pending; };
  this.report = function () {
    if (game.state !== 'play' || game.paused) return false;
    var p = self.pending;
    if (!p) { game.hud.notice('발생보고: 채증한 정차 불응 대상이 없습니다', 'warn', 2200); return false; }
    var F = game.laws && game.laws.fieldReport;
    self.pending = null;
    self.state.reports = (self.state.reports || 0) + 1;
    game.stats.reports = (game.stats.reports || 0) + 1;
    game.addScore(S.video, null);
    var who = whoWhat(p.kind, p.name || '위반');
    game.hud.notice('📋 발생보고 — ' + who + ' · 도로교통법위반 발생보고 올림', 'good', 3200);
    game.hud.hint('💭 사고조사팀이 운전자를 불러 통고처분한다 — 사안에 따라 난폭운전까지 간다' + (F && F.no ? ' · ' + F.no : ''));
    TG.audio.say('상황실, ' + who + ', 정차 불응. 채증 완료, 도로교통법위반 발생보고 올리겠습니다', { kind: 'officer', queue: true });
    if (game.praise) game.praise.cheer('help', '📋 추격하지 않고 정석대로');
    return true;
  };
  this.blackbox = function (only) {
    if (game.state !== 'play' || game.paused) return false;
    var car = only || target(70);
    if (!car) { game.hud.notice('블랙박스: 앞쪽에 기록할 위반 대상이 없습니다', 'warn', 2200); return false; }
    var t = tierOf(car), nm = vName(car), kn = kindName(car);
    game.hud.flash(); TG.audio.shutter();
    if (game.cinema && game.cinema.rec) {
      var d0 = new Date(), hh = function (n) { return ('0' + n).slice(-2); }, plate = (10 + (car.id * 37) % 89) + '가 ' + (1000 + (car.id * 7919) % 9000);
      var fr = game.city && game.city.frameAt ? game.city.frameAt(car.pos.x, car.pos.z) : null;
      game.cinema.rec([d0.getFullYear() + '-' + hh(d0.getMonth() + 1) + '-' + hh(d0.getDate()) + ' ' + hh(d0.getHours()) + ':' + hh(d0.getMinutes()) + ':' + hh(d0.getSeconds()) + (fr && fr.name && fr.kind !== "off" ? " · " + fr.name.replace(/\(.*?\)/, "") : ""),
        kn + ' ' + plate + ' (게임 가상 번호) · ' + nm]);
    }
    if (t === 'A') {   // 중대 위반은 영상만으로 끝내지 않는다
      game.addScore(S.videoLow, null);
      game.hud.notice('📹 영상 기록 — ' + whoWhat(kn, nm), 'alert', 3200);
      game.hud.hint('중대 위반은 영상만으로 끝내지 않는다 — 무전 전파 → 정차 유도');
      car.videoed = true; self.state.videos++;
      return true;
    }
    game.addScore(t === 'C' ? S.video : S.videoLow, null);
    self.state.videos++; car.videoed = true;
    game.stats.videos = (game.stats.videos || 0) + 1;
    if (car.isPM) game.stats.pmVideos = (game.stats.pmVideos || 0) + 1;
    if (car.violation && car.violation.type) { game.stats.videoTypes = game.stats.videoTypes || {}; game.stats.videoTypes[car.violation.type] = (game.stats.videoTypes[car.violation.type] || 0) + 1; }   // 📚 도감   // 📖 10월 장 목표
    if (game.story) game.story.onVideo(car);       // 🔗 사건 사슬: 영상으로 남기는 단계였다면 다음으로
    var lines = ['📹 영상 단속 — ' + whoWhat(kn, nm), '번호판·시각·위치 기록 → 통고처분 의뢰'];
    if (t === 'C') lines.push('추격하지 않고 처리했습니다 (+' + S.video + ')');
    game.hud.notice(lines.join(' · '), 'good', 4200);
    game.hud.pop('📹 +' + (t === 'C' ? S.video : S.videoLow), 'good');
    TG.audio.say(whoWhat(kn, nm) + ', 영상 기록. 통고처분 의뢰합니다', { kind: 'officer', queue: true });
    // 📋 정차 불응으로 달아난 이륜차 등은 **발생보고 대상**으로 남긴다(소유자 현장 지시 2026-09-25)
    if (car.refused) self.pending = { kind: kn, name: nm, type: (car.violation && car.violation.type) || null, at: game.traffic ? game.traffic.time : 0 };
    // 영상으로 처리한 대상은 더 이상 쫓지 않는다(표시 해제)
    car.violation = null; if (car.marker) car.marker.visible = false;
    if (game.selected && game.selected.car === car) game.selectTarget && game.selectTarget(null);
    return true;
  };

  // ---------- 📡 무전 상황 전파 ----------
  // 상황실·인접 순찰차에 알린다. 등급 C 는 몇 초 뒤 다른 순찰차가 안전한 곳에서 처리하고, 등급 A 는 이때부터 추격이 정당해진다.
  this.radio = function (only) {
    if (TG.audio.squelch) TG.audio.squelch();   // 무전 스퀄치 — 앰프(📢)와 소리로 구분된다
    if (game.state !== 'play' || game.paused) return false;
    var car = only || target(120);
    if (!car) {
      game.hud.notice('📡 무전 — 순찰 중 특이사항 없음. 상황실 교신 완료', 'info', 2400);
      TG.audio.say('상황실, 순찰 중 특이사항 없습니다', { kind: 'officer', queue: true });
      return false;
    }
    if (car.incident && !car.incident.handled) {   // 현장: 견인·구급 요청 무전
      car.radioed = true; self.state.radios++; game.stats.radios = (game.stats.radios || 0) + 1; if (game.story) game.story.onRadio(car);
      var it = car.incident.kind === 'crash' ? '교통사고' : '고장차량', wi = placeName(car);
      // **후미 안전조치 순찰차**가 같이 온다(T-Book 「순찰차를 후방 방패로」 · 소유자 「되도록 후미 안전조치 순찰차가 있어야」).
      if (game.iscene && game.iscene.callAfterRadio) game.iscene.callAfterRadio(car);   // 🚑 구급·견인차가 8~14초 뒤 도착
      if (game.iscene && game.iscene.callBackup) { var bk = game.iscene.callBackup(car); if (bk && bk.ok) { game.addScore(S.towBackup || 10, null); game.stats.backups = (game.stats.backups || 0) + 1; } }
      game.addScore(S.radio, null);
      game.hud.notice('📡 무전 — ' + wi + ' ' + it + '. ' + (it === '교통사고' ? '구급차·견인차 요청, 후방 차단합니다' : '견인차 요청, 후방 차단합니다'), 'alert', 4200);
      TG.audio.say('상황실, ' + wi + ' ' + it + '. ' + (it === '교통사고' ? '구급차와 견인차 요청합니다' : '견인차 요청합니다'), { kind: 'officer', queue: true });
      return true;
    }
    var t = tierOf(car), nm = vName(car), kn = kindName(car), where = placeName(car);
    car.radioed = true; self.state.radios++; game.stats.radios = (game.stats.radios || 0) + 1; if (game.story) game.story.onRadio(car);
    var msg = whoWhat(kn, nm) + ', ' + where + '. ' + (t === 'A' ? '중대 위반 — 인접 순찰차 지원 요청, 정차 유도합니다' : '인접 순찰차 확인 요청합니다');
    self.state.lastRadio = msg;
    game.addScore(S.radio, null);
    game.hud.notice('📡 무전 — ' + msg, 'alert', 4200);
    TG.audio.say('상황실, ' + msg, { kind: 'officer', queue: true });
    if (t === 'A') { car.pursuitOk = true; game.hud.hint('무전 전파 완료 — 정차 유도 시작. 부수적 피해를 줄이며 안전하게'); }
    else pending.push({ car: car, t: 6 + Math.random() * 4 });
    return true;
  };
  function placeName(car) {
    var f = game.city.frameAt(car.pos.x, car.pos.z, car.heading);
    return (f.name || '도로').replace(/\(.*\)/, '') + ' 부근';
  }

  // ---------- 추격 감시 ----------
  // 등급 C 를 사이렌 켜고 바짝 붙어 빠르게 쫓으면 경고 → 계속하면 감점(추격 금지 원칙). 등급 A 는 무전 전파 전 추격만 감점.
  this.update = function (dt) {
    incidentUpdate(dt);
    document.body.classList.toggle('can-kics', !!self.pending);
    for (var i = pending.length - 1; i >= 0; i--) {
      var p = pending[i]; p.t -= dt;
      if (p.t <= 0) {
        pending.splice(i, 1);
        if (game.traffic.cars.indexOf(p.car) < 0) continue;
        var kn2 = kindName(p.car), nm2 = vName(p.car);
        p.car.violation = null; if (p.car.marker) p.car.marker.visible = false;
        self.state.handedOver++; game.stats.handedOver = (game.stats.handedOver || 0) + 1;
        game.addScore(S.handover, null);
        game.hud.notice('📡 인접 순찰차 처리 완료 — ' + whoWhat(kn2, nm2) + ' (+' + S.handover + ')', 'good', 3600);
        TG.audio.say('인접 순찰차가 처리했습니다', { kind: 'narrator', queue: true });
      }
    }
    var pl = game.player;
    if (!pl || game.mode === 'kid' || game.mode === 'walk') return;
    var kmh = pl.speedKmh(), near = null, bd = 30, pf = pl.forward();
    game.traffic.cars.forEach(function (c) {
      if (!c.violation && !c.wanted) return;
      var dx = c.pos.x - pl.pos.x, dz = c.pos.z - pl.pos.z, d = Math.hypot(dx, dz);
      if (d < bd && dx * pf[0] + dz * pf[1] > 0) { bd = d; near = c; }
    });
    var st = self.state;
    // 🏍 정차 불응(v0.10.29) — 경광등을 켠 순찰차가 25m 안으로 붙으면 **달아나는 이륜차**가 있다.
    //  추격하지 않는다(등급 C). 채증 → 발생보고가 정석이라고 화면이 먼저 알려 준다.
    if (near && pl.siren && near.refuser && !near.refused && tierOf(near) === 'C' && bd < 25) {
      near.refused = true; near.flee = true; near.fleeT = 0; near.speedK = Math.max(near.speedK || 1, 1.35);
      game.hud.notice('🏍 정차 불응 — 달아납니다. 쫓지 말고 📹 채증 → 📋 발생보고', 'alert', 3200);
      game.hud.hint('💭 승무석에서 휴대전화로 찍는 것이 블랙박스보다 낫다 — 번호만 특정되면 된다');
      if (game.crew) game.crew.say('idle', 2.4, 40);
    }
    if (near && pl.siren && kmh > 38) {
      var t2 = tierOf(near);
      if (t2 === 'C') {
        st.pursuitT += dt;
        if (st.pursuitT > 1.2 && st.pursuitWarn <= 0) {
          st.pursuitWarn = 6;
          game.hud.notice('⚠ ' + kindName(near) + ' 단순 위반은 추격하지 않습니다 — 📹 블랙박스 · 📡 무전으로', 'warn', 4200);
          game.hud.hint('추격하면 넘어져 크게 다칩니다. 영상 기록과 무전 전파가 원칙입니다');
          TG.audio.say('이륜차 추격 금지. 영상 기록하고 무전 전파합니다', { kind: 'officer', queue: true });
        }
        if (st.pursuitT > 5.5) { st.pursuitT = -6; game.penalize('pursuitBan', kindName(near) + ' 단순 위반 추격', '추격 대신 영상·무전으로 처리한다(부수적 피해 최소화)'); }
      } else if (t2 === 'A' && !near.pursuitOk) {
        // 소유자: 「추격 중 무전을 할 수도, 못 할 수도, 안 할 수도 있다. 단 공조로 검거할 때는 무전을 한다.
        //          모든 것을 무전보고하지는 않는다.」 → 무전을 강제하지 않는다. 감점 없이 한 번만 권한다.
        st.pursuitT += dt;
        if (st.pursuitT > 4 && st.pursuitWarn <= 0) { st.pursuitWarn = 20; game.hud.hint('💭 혼자 쫓기 어려우면 📡 무전으로 공조를 부른다 — 앞을 막아 주면 무리한 추격이 필요 없다'); }
      } else st.pursuitT = Math.max(0, st.pursuitT - dt);
    } else st.pursuitT = Math.max(0, st.pursuitT - dt * 2);
    st.pursuitWarn = Math.max(0, st.pursuitWarn - dt);
    // 추격 중 부수적 피해: 보행자 5m 이내를 40km/h 넘게 지나가면 경고(반복하면 감점)
    if (pl.siren && kmh > 40 && game.peds) {
      var risk = false;
      for (var k = 0; k < game.peds.peds.length; k++) { var q = game.peds.peds[k]; if (Math.hypot(q.pos.x - pl.pos.x, q.pos.z - pl.pos.z) < 5) { risk = true; break; } }
      st.riskT = risk ? (st.riskT || 0) + dt : Math.max(0, (st.riskT || 0) - dt);
      if (st.riskT > 0.8) { st.riskT = -4; game.hud.notice('⚠ 보행자 근접 — 긴급 주행도 사람 앞에서는 감속', 'warn', 2600); game.hud.hint('부수적 피해를 줄이는 것이 추격보다 우선한다'); }
    }
  };
  // MDT·HUD 에 보여 줄 대응 지침
  this.adviceFor = function (car) {
    if (car.incident && !car.incident.handled) return (car.incident.kind === 'crash' ? '교통사고' : '고장차량') + ' 현장 · 경광등 + 뒤 정차 + 📡 무전';
    var t = tierOf(car);
    if (t === 'A') return car.pursuitOk ? '중대 위반 · 정차 유도(무전 전파 완료)' : '중대 위반 · 📡 무전 전파 먼저';
    if (t === 'C') return '단순 위반 · 추격 금지 → 📹 영상 · 📡 무전 (위반이지만 안전이 우선)';
    return '일반 위반 · 정차 유도 단속';
  };
};
