// 단속 근무(net.html) — 실제 도로에서 위반 차를 찾아 → 무엇이 위반인지 고르고 → 세워서 → 고지한다.
//   운전은 자율주행이 하고(핸들을 잡으면 직접 운전), 사람은 판단과 정차 지시를 한다.
//   위반 이름·조문·범칙금·벌점·설명은 data/laws.json 에서만 읽는다. 확인되지 않은 값은 「확인 중」.
//   찾는 거리·정차 위치·속도는 게임 설계값이다.
(function () {
  'use strict';
  var C = TGN.cop = { active: false }, LAWS = null, S = null, ui = null, btn = null, nextId = 100000;
  var RANK = null, CAREER = null;   // 본 게임의 진급 점수(tg_rank)와 오답 노트(tg_wrong · tg_career)를 그대로 쓴다
  var XP_JUDGE = 22, XP_TICKET = 25;   // 본 게임의 「정확한 판단」·「정차 유도 완료」와 같은 값
  function gain(n) { return RANK ? RANK.addXp(n, 'cop') : 0; }
  function rankText() { if (!RANK) return ''; var nx = RANK.next(); return ' · ' + RANK.rank().name + ' ' + RANK.points() + (nx ? '/' + nx.pt : '') + '점'; }
  // 차례로 돌아가며 나온다. mount = 거치대에 둔 길안내(위반 아님 — 「위반 없음」이 정답)
  // 신호위반은 차례가 아니라, 앞의 빨간불에 맨 앞 차가 보일 때 나온다(다른 것 한 건 뒤부터)
  var ORDER = ['phone', 'seatbelt', 'mount', 'animal'];
  var CHOICES = ['phone', 'signal', 'seatbelt', 'animal'];

  function law(id) { var v = LAWS && LAWS.violations; for (var i = 0; v && i < v.length; i++) if (v[i].id === id) return v[i]; return null; }
  function label(id) { if (id === 'none') return '위반 없음'; var v = law(id); return v ? v.short : id; }
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }
  function dist(c) { var P = TGN.player(); return Math.hypot(c.x - P.x, c.z - P.z); }
  function alive(c) { return c && TGN.cars().indexOf(c) >= 0; }

  // ---------------------------------------------------------------- 화면
  function build() {
    if (ui) return;
    var css = document.createElement('style');
    css.textContent =
      '#cop{position:fixed;left:50%;bottom:calc(98px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(440px,94vw);background:rgba(10,16,28,.84);border-radius:14px;padding:9px 12px;font-size:13px;line-height:1.45;display:none;z-index:4;text-align:center}' +
      '#cop .sc{opacity:.7;font-size:11px;margin-top:3px}#cop button,#copm button{font-family:inherit;color:#fff;border:0;border-radius:10px;cursor:pointer}' +
      '#cop button{background:#d7262b;font-size:16px;font-weight:800;padding:10px 22px;margin-top:6px}' +
      '#copm{position:fixed;inset:0;background:rgba(6,10,18,.6);display:none;align-items:center;justify-content:center;z-index:6;padding:10px;box-sizing:border-box}' +
      '#copm .card{background:#131a29;border-radius:16px;padding:12px;width:min(420px,100%);max-height:100%;overflow:auto;font-size:13px;line-height:1.5;box-sizing:border-box}' +
      '#copm h4{margin:2px 0 8px;font-size:16px;text-align:center}#copm .ch{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}' +
      '#copm button{background:rgba(255,255,255,.14);font-size:15px;font-weight:700;padding:12px 6px;min-height:46px}#copm button.go{background:#d7262b;width:100%;margin-top:10px}' +
      '#copm table{width:100%;border-collapse:collapse;margin:6px 0}#copm td{padding:3px 4px;border-top:1px solid rgba(255,255,255,.12);vertical-align:top}#copm td:first-child{opacity:.65;width:62px}' +
      '#copm .ok{color:#4cd27a}#copm .no{color:#ffb25c}#copm .src{opacity:.55;font-size:11px;margin-top:6px}' +
      '.vpic{display:block;width:100%;max-height:44vh;border-radius:10px}.vpic .vp-ring{animation:vpPulse .9s ease-in-out infinite alternate}@keyframes vpPulse{from{opacity:1}to{opacity:.35}}' +
      'body.oncop .tag,body.oncop .cr{display:none}@media (max-width:600px){#cop{bottom:calc(98px + env(safe-area-inset-bottom));font-size:12px}}';
    document.head.appendChild(css);
    ui = document.createElement('div'); ui.id = 'cop'; document.body.appendChild(ui);
    var m = document.createElement('div'); m.id = 'copm'; m.innerHTML = '<div class="card"></div>'; document.body.appendChild(m);
  }
  function status(text, button, fn) {
    var key = text + '|' + (button || '') + '|' + S.judged + '|' + S.tickets + rankText();
    if (S.shown !== key) {
      S.shown = key;
      ui.innerHTML = '<div>' + text + '</div>' + (button ? '<button type="button">' + button + '</button>' : '') + '<div class="sc">판단 ' + S.right + '/' + S.judged + ' · 고지 ' + S.tickets + '건' + rankText() + '</div>';
      if (button) ui.querySelector('button').addEventListener('click', fn);
    }
  }
  function modal(html) {
    var m = document.getElementById('copm');
    if (!html) { m.style.display = 'none'; return null; }
    m.firstChild.innerHTML = html; m.style.display = 'flex'; return m.firstChild;
  }
  function lawTable(id) {
    var v = law(id); if (!v) return '';
    var f = v.fine && v.fine['승용'], fok = v.fine && v.fine.verified && f !== null && f !== undefined;
    var p = v.points && v.points.value, pok = v.points && v.points.verified && p !== null && p !== undefined;
    var art = v.law && v.law.verified ? v.law.act + ' ' + v.law.article : '확인 중';
    return '<table><tr><td>위반</td><td><b>' + v.name + '</b></td></tr><tr><td>조문</td><td>' + art + '</td></tr>' +
      '<tr><td>범칙금</td><td>' + (fok ? '승용 ' + won(f) : '확인 중') + '</td></tr><tr><td>벌점</td><td>' + (pok ? (p ? p + '점' : '벌점 없음') : '확인 중') + '</td></tr></table>' +
      (v.teach ? '<div>' + v.teach + '</div>' : '') + '<div class="src">법령 값은 T-Book 에서 가져온 것입니다. 정본은 T-Book 입니다.</div>';
  }

  // ---------------------------------------------------------------- 대상 고르기
  function ahead(c, from) {
    var P = TGN.player(), fx = Math.sin(P.h), fz = Math.cos(P.h), dx = c.x - P.x, dz = c.z - P.z;
    var al = dx * fx + dz * fz, lat = dx * (-fz) + dz * fx;
    return al > from && al < 75 && Math.abs(lat) < 14 && Math.cos(c.h - P.h) > 0.75 && Math.abs((c.y || 0) - (P.y || 0)) < 1.5;
  }
  function onward(L) { var n = TGN.nodes()[L.t]; return !!(n && n.out.length); }   // 지도 끝에서 사라질 차는 고르지 않는다
  function usable(c) { return c.ph === 'link' && !c.link.alley && !c.link.internal && onward(c.link) && c.link.len - c.s > 12; }
  // 빨간불 앞의 맨 앞 차(정지선에 서 있거나 다가가는 중)
  function redAhead(c) {
    return c.ph === 'link' && !c.link.alley && !c.link.internal && onward(c.link) && !!c.dec && c.dec.sig === 'r' && c.dec.sigD > -0.5 && c.dec.sigD < 55 && (!c.lead || c.lead.gap > 7);
  }
  function pick(type) {
    var best = null, bd = 1e9;
    var red = type === 'signal';
    TGN.cars().forEach(function (c) {
      if (red ? !redAhead(c) || !ahead(c, 3) : !usable(c) || !ahead(c, 9)) return;
      var d = dist(c); if (d < bd) { bd = d; best = c; }
    });
    return best;
  }
  // 한동안 앞에 차가 없으면 앞쪽에 한 대를 보낸다
  function place() {
    var P = TGN.player(), pc = TGN.auto() ? TGN.patrol() : null, info = pc && pc.ph === 'link' ? { L: pc.link, s: pc.s } : TGN.roadAt(P.x, P.z, P.y);
    if (!info || !info.L || info.L.alley || info.L.internal) return null;
    var L = info.L, s = info.s + 40;
    if (s > L.len - 20) { if (!(pc && pc.next && !pc.next.alley && !pc.next.internal && pc.next.len > 45)) return null; L = pc.next; s = 22; }   // 지금 길이 짧으면 다음 길에
    if (!onward(L)) return null;
    var lane = Math.floor(TGN.rnd() * L.lanes);
    return send(L, s, lane, 5, 11);
  }
  function send(L, s, lane, v, room) {
    var a = L.at(s), o = TGN.laneOff(L, lane, s), x = a.x - a.tz * o, z = a.z + a.tx * o;
    if (TGN.cars().some(function (c) { return Math.hypot(c.x - x, c.z - z) < room; })) return null;
    var mesh = TGN.carMesh('sedan', 0x8f959e); TGN.scene().add(mesh);
    var car = { y: L.yAt(s), mesh: mesh, T: mesh.userData.T, link: L, s: s, lane: lane, v: v, x: x, z: z, h: Math.atan2(a.tx, a.tz), conn: null, next: null, nextLane: 0, cs: 0, ph: 'link', cr: 0, loff: o, lcT: 0, id: nextId++ };
    mesh.position.set(x, 0.02 + car.y, z); mesh.rotation.y = car.h;
    TGN.cars().push(car); return car;
  }
  // 🚦 신호 단속 — 빨간불에 걸리는 차를 길에서 못 만나면, 가까운 신호 교차로 앞에 서서 지켜본다
  function stopLine(L) { return (L.stopS !== null && L.stopS !== undefined ? L.stopS : L.len - 6.2) - 2.7; }   // net.js stopOf 와 같은 값
  // 그 교차로를 곧장 지나가는 길 — 보내는 차는 직진시킨다(돌면 신호가 달라지거나 순찰차에 막힌다)
  function straight(L) {
    var n = TGN.nodes()[L.t], out = n ? n.out : [];
    for (var i = 0; i < out.length; i++) { var B = out[i], dot = L.end.tx * B.start.tx + L.end.tz * B.start.tz, cr = L.end.tx * B.start.tz - L.end.tz * B.start.tx; if (!B.alley && dot > 0.7 && Math.abs(cr) < 0.35) return B; }
    return null;
  }
  // 순찰차(맨 오른쪽 차로)와 보내는 차(그 왼쪽 차로)가 서로 막지 않을 만큼 떨어진 길만
  function apart(L, s) { return [s - 18, s, s + 15].every(function (q) { return Math.abs(TGN.laneOff(L, L.lanes - 1, q) - TGN.laneOff(L, L.lanes - 2, q)) >= 2.7; }); }
  function post() {
    var P = TGN.player();
    function far(L) { var a = L.at(L.len); return Math.hypot(a.x - P.x, a.z - P.z); }
    var list = TGN.links().filter(function (L) { var n = TGN.nodes()[L.t]; return n && n.sig && L.endInter && !L.internal && !L.alley && L.lanes >= 2 && stopLine(L) >= 55 && !!straight(L) && TGN.edgeFree(L, stopLine(L) - 30) && apart(L, stopLine(L) - 30); });
    if (!list.length) return false;
    list.sort(function (a, b) { return far(a) - far(b); });
    var L = list[Math.floor(TGN.rnd() * Math.min(4, list.length))], s = stopLine(L) - 30;
    TGN.cars().slice().forEach(function (o) { if (o.link === L && o.ph === 'link' && o.s > s - 30) TGN.removeCar(o); });
    var pc = TGN.makePatrol(L, s, L.lanes - 1); pc.stopS = s; pc.sceneLane = true; pc.edge = true; pc.loff = TGN.edgeOff(L, s, pc.T); TGN.setView('chase');   // sceneLane: 서 있는 동안 갈 방향 차로로 옮겨 가지 않는다
    S.post = L; S.phase = 'post'; S.t = 0;
    return true;
  }
  function take(c, type) {
    S.target = c; S.type = type; S.phase = 'watch'; S.t = 0; S.routeFor = null;
    S.since = type === 'signal' ? 0 : S.since + 1;
    c.lcT = 60;
    if (type === 'signal') { c.runRed = true; c.ranRed = false; } else c.vcap = 5.5;
  }
  function release() {
    var c = S.target;
    if (c) { c.runRed = false; c.ranRed = false; c.vcap = 0; c.stopS = null; c.lcT = 0; c.edge = false; }
    var pc = TGN.patrol(); if (pc) { pc.stopS = null; pc.vcap = 0; pc.sceneLane = false; pc.route = null; pc.edge = false; }
    TGN.dutyLock = false; lights(false); S.marker.visible = false; S.post = null;
    S.target = null; S.phase = 'search'; S.t = 0; S.wait = 5; modal(null);
  }
  function nextType() { if (S.type !== 'signal') S.k = (S.k + 1) % ORDER.length; }

  // ---------------------------------------------------------------- 판단
  function open() {
    if (!S || S.phase !== 'watch') return;
    var t = S.type, correct = t === 'mount' ? 'none' : t;
    var pic = TG.vpic ? TG.vpic.svg(t === 'mount' ? 'none' : t, { veh: 'car', mount: t === 'mount', helmet: true }) : '';
    var pool = CHOICES.filter(function (x) { return x !== correct; }), opts = correct === 'none' ? ['phone'] : [correct];
    if (correct === 'none') pool = pool.filter(function (x) { return x !== 'phone'; });
    while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(TGN.rnd() * pool.length), 1)[0]);
    opts.sort(function () { return TGN.rnd() - 0.5; }); opts.push('none');
    S.phase = 'ask'; S.correct = correct;
    var card = modal('<h4>이 차, 무엇이 문제인가요?</h4>' + pic + '<div class="ch">' + opts.map(function (o) { return '<button type="button" data-a="' + o + '">' + label(o) + '</button>'; }).join('') + '</div>');
    card.querySelectorAll('button[data-a]').forEach(function (b) { b.addEventListener('click', function () { answer(b.getAttribute('data-a')); }); });
  }
  function answer(a) {
    if (!S || S.phase !== 'ask') return;
    var ok = a === S.correct, violation = S.correct !== 'none';
    S.judged++; if (ok) S.right++;
    if (CAREER) CAREER.noteAnswer(S.correct, ok);
    var got = ok && violation ? gain(XP_JUDGE) : 0;
    S.phase = 'result';
    var head = ok ? '<h4 class="ok">맞았습니다' + (got ? ' · 경험치 +' + got : '') + '</h4>' : '<h4 class="no">정답은 「' + label(S.correct) + '」</h4>';
    var body, next;
    if (violation) {
      body = lawTable(S.correct); next = ok ? '🚨 정차시키기' : '다음 차 찾기';
    } else {
      var p = law('phone');
      body = '<div>거치대에 둔 길안내 화면은 위반이 아닙니다.</div>' + (p && p.mountNote ? '<div class="src">' + p.mountNote + '</div>' : '');
      next = '다음 차 찾기';
    }
    var card = modal(head + body + '<button type="button" class="go">' + next + '</button>');
    card.querySelector('.go').addEventListener('click', function () { if (violation && ok) pull(); else { nextType(); release(); } });
  }

  // ---------------------------------------------------------------- 세우기
  function lights(on) {
    var m = TGN.playerMesh(); if (!m) return;
    if (on && !S.bar) {
      S.bar = [[-0.3, 0xff2a1a], [0.3, 0x2a6bff]].map(function (q) { var b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: q[1] })); b.position.set(q[0], 1.5, -0.1); m.add(b); return b; });
    } else if (!on && S.bar) { S.bar.forEach(function (b) { m.remove(b); }); S.bar = null; }
  }
  function pull() {
    modal(null);
    if (!alive(S.target)) { nextType(); release(); return; }
    S.phase = 'pull'; S.t = 0; S.stopSet = false; S.follow = false;
    var c = S.target; c.runRed = false; c.vcap = 6; c.lcT = 999;
    if (!TGN.auto()) TGN.setAuto(true);
    TGN.dutyLock = true; lights(true);
  }
  function atEdge(c) { return Math.abs(TGN.edgeOff(c.link, c.s, c.T) - c.loff) < 0.25; }
  // 순찰차를 선 차 뒤에 붙인다. 뒤에 있지 않으면 바로 뒤로 옮긴다
  function follow() {
    var c = S.target, pc = TGN.patrol();
    if (!(pc && pc.link === c.link && pc.ph === 'link' && pc.s < c.s - 8 && c.s - pc.s < 80)) {
      var s = Math.max(1, c.s - 24);
      TGN.cars().slice().forEach(function (o) { if (o !== c && o.link === c.link && o.s > s - 8 && o.s < c.s) TGN.removeCar(o); });
      pc = TGN.makePatrol(c.link, s, c.lane); pc.loff = TGN.edgeOff(c.link, s, pc.T); TGN.setView('chase');
    }
    pc.lane = c.lane; pc.edge = true; pc.stopS = c.s - 9.5; pc.vcap = 7; pc.sceneLane = true; pc.route = null;
    S.follow = true; S.t = 0;
  }
  function ticket() {
    S.phase = 'ticket';
    var card = modal('<h4>📋 정차 완료 — 고지</h4>' + lawTable(S.correct) + '<button type="button" class="go">고지하고 보내기</button>');
    card.querySelector('.go').addEventListener('click', done);
  }
  function done() { if (!S || S.phase !== 'ticket') return; S.tickets++; gain(XP_TICKET); nextType(); release(); }

  // ---------------------------------------------------------------- 갱신
  C.following = function () { return !!S && S.phase !== 'search'; };   // 대상을 쫓는 동안은 순찰 목적지를 새로 잡지 않는다
  C.paused = function () { return !!S && (S.phase === 'ask' || S.phase === 'result' || S.phase === 'ticket'); };
  C.update = function (dt) {
    if (!S) return;
    S.t += dt; S.clock += dt;
    var c = S.target;
    if (c && !alive(c)) { release(); return; }
    if (c) { c.still = 0; S.marker.position.set(c.x, (c.y || 0) + 3.1 + Math.sin(S.clock * 5) * 0.18, c.z); }
    if (S.bar) { var f = Math.floor(S.clock * 6) % 2; S.bar[0].visible = !f; S.bar[1].visible = !!f; }

    if (S.phase === 'search') {
      status('🚓 위반 차량을 찾는 중…');
      if (S.wait > 0) { S.wait -= dt; return; }
      var red = S.since >= 1 ? pick('signal') : null;
      if (red) { take(red, 'signal'); return; }
      if (S.since >= 3 && TGN.auto() && post()) return;
      var type = ORDER[S.k], found = pick(type);
      if (!found && S.t > 5) found = place();
      if (found) take(found, type);
    } else if (S.phase === 'post') {
      status('🚦 교차로 앞에서 신호를 지켜봅니다');
      var w = TGN.auto() ? TGN.patrol() : null;
      if (!w || S.t > 50) { S.since = 1; release(); return; }
      // 뒤에서(화면 밖) 오는 차가 보낼 차로를 막지 않게 치운다
      TGN.cars().slice().forEach(function (o) { if (o.link === S.post && o.ph === 'link' && o.lane === S.post.lanes - 2 && o.s < w.s - 28) TGN.removeCar(o); });
      if (S.t > 2 && TGN.sigState(S.post, 0) === 'r' && !TGN.cars().some(function (o) { return o.link === S.post && o.ph === 'link' && o.lane === S.post.lanes - 2 && o.s > w.s - 28; })) { var v = send(S.post, w.s - 18, S.post.lanes - 2, 10, 7); if (v) { v.route = [S.post, straight(S.post)]; v.ri = 0; take(v, 'signal'); } }
    } else if (S.phase === 'watch') {
      var d = dist(c), isRed = S.type === 'signal';
      S.marker.visible = !isRed || !!c.ranRed;
      if (isRed && !c.ranRed) { status('🚓 위반 차량을 찾는 중…'); if (S.t > 12 || d > 120) release(); return; }
      if (isRed) { c.vcap = 4.5; var held = TGN.patrol(); if (held && S.post) { held.stopS = null; held.sceneLane = false; held.edge = false; S.post = null; } }
      var near = d < (isRed ? 90 : 38);
      status(near ? (isRed ? '방금 앞차가 지나간 모습을 보셨나요?' : '노란 표시 차량이 수상합니다') : '노란 표시 차량을 따라갑니다 · ' + Math.round(d) + 'm', near ? '🔍 확인하기' : '', open);
      var pc = TGN.auto() ? TGN.patrol() : null;
      if (pc && pc.ph === 'link' && c.ph === 'link' && S.routeFor !== c.link) {   // 자율주행 순찰차가 그 차를 따라간다
        S.routeFor = c.link;
        var r = pc.link === c.link ? null : TGN.planRoute(pc.link, c.link);
        if (r && r.length < 6) { pc.route = r; pc.ri = 0; pc.next = null; pc.conn = null; } else pc.route = null;
      }
      if (d > 170 || S.t > 90) release();
    } else if (S.phase === 'pull') {
      if (!TGN.auto()) TGN.setAuto(true);
      if (!S.stopSet) {
        status('🚨 「앞차, 우측에 정차하세요」');
        // 오른쪽 끝까지 옮길 거리를 셈해 세운다. 길이 모자라면 다음 길에서 — 차로 한가운데나 교차로 안에서는 세우지 않는다
        if (c.ph === 'link' && !c.link.alley && !c.link.internal) {
          var need = Math.max(26, Math.abs(TGN.edgeOff(c.link, c.s, c.T) - c.loff) / 1.7 * Math.min(6, Math.max(c.v, 4)) + 10);
          if (stopLine(c.link) - 12 - c.s > need && TGN.edgeFree(c.link, c.s + need, c.T)) { c.lane = c.link.lanes - 1; c.edge = true; c.stopS = c.s + need; S.stopSet = true; S.t = 0; }
        }
        if (!S.stopSet && S.t > 60) release();
      } else if (!S.follow) {
        status('🚨 우측으로 붙습니다…');
        if (c.v < 0.2 && c.stopS - c.s < 1.2 && atEdge(c)) follow();
        else if (S.t > 30) { if (atEdge(c) && c.ph === 'link') { c.v = 0; c.stopS = c.s; follow(); } else { c.edge = false; c.stopS = null; S.stopSet = false; S.t = 0; } }
      } else {
        status('🚓 뒤에 붙이는 중…');
        var q = TGN.patrol();
        if (q && ((q.v < 0.2 && Math.abs(q.stopS - q.s) < 1.6 && atEdge(q)) || S.t > 14)) ticket();
      }
    }
  };

  // ---------------------------------------------------------------- 켜고 끄기
  C.start = function () {
    if (S) return;
    if (TGN.duty && TGN.duty.active) TGN.duty.stop();
    build();
    var cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0xffd21a, fog: false }));
    cone.rotation.x = Math.PI; cone.visible = false; TGN.scene().add(cone);
    S = { phase: 'search', t: 0, clock: 0, k: 0, since: 0, wait: 1.5, judged: 0, right: 0, tickets: 0, target: null, marker: cone, bar: null, shown: '' };
    C.active = true; ui.style.display = 'block'; document.body.classList.add('oncop');
    if (btn) btn.classList.add('on');
    if (!TGN.auto()) TGN.setAuto(true);
    var pc = TGN.patrol(); if (pc) pc.route = null;
    status('🚓 위반 차량을 찾는 중…');
  };
  C.stop = function () {
    if (!S) return;
    release(); TGN.scene().remove(S.marker);
    S = null; C.active = false; ui.style.display = 'none'; document.body.classList.remove('oncop');
    if (btn) btn.classList.remove('on');
  };
  C.open = open; C.answer = answer;
  C.want = function (type) {   // 확인용
    if (!S) return; if (S.phase !== 'search') release(); S.wait = 0; S.t = 0;
    if (type === 'signal') S.since = 9; else if (ORDER.indexOf(type) >= 0) { S.k = ORDER.indexOf(type); S.since = 0; }
  };
  C.next = function () { var b = document.querySelector('#copm .go'); if (b) b.click(); };
  C.state = function () { return S ? { phase: S.phase, type: S.type, correct: S.correct, d: S.target ? Math.round(dist(S.target)) : null, judged: S.judged, right: S.right, tickets: S.tickets } : null; };
  C.load = function () {
    if (TG.save && TG.Praise && TG.Career) {
      TG.audio = TG.audio || { say: function () {} };   // 이 화면에는 소리 모듈이 없다(진급 때 말하기를 부른다)
      RANK = new TG.Praise({}); CAREER = new TG.Career({});
    }
    btn = document.getElementById('bC');
    if (btn) btn.addEventListener('click', function () { if (C.active) C.stop(); else C.start(); });
    var db = document.getElementById('bD');
    if (db) db.addEventListener('click', function () { if (C.active) C.stop(); }, true);   // 근무 시연을 열면 단속 근무는 닫는다
    return fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (j) { LAWS = j; if (/[?&]cop=1/.test(location.search)) C.start(); });
  };
})();
