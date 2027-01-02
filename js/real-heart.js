/* 💛 보람 층(v0.10.228) — 「실제처럼 근무」 아홉 가지에 같은 방식을 얹는다. 근무마다의 셈과 순서는 그대로 두고 더하기만 한다.
   소유자 2027-01-01 「기존에 있는 시뮬레이션에 너의 방식으로 또하고 재미와 성취 보람을 느낄수 있게 방식으로 만들어줘」.
   재미: 이어서 잘하면 소리가 올라간다 · 위험했던 순간은 그 차의 운전석에서 다시 본다.
   성취: 무사히 지나간 차를 세고, 무사고 근무가 이어지면 이름이 자란다(기기에 tg_heart 하나).
   보람: 누가 기다리는지 먼저 말해 주고, 지나가던 차가 비상등으로 인사하고, 끝에는 그 사람들이 한마디씩 한다. 말하는 사람은 모두 지어낸 사람이다. */
TG.RealHeart = function (L, ui, D, site) {
  var X = Math, self = this, $ = function (i) { return document.getElementById(i); }, cam = L.camera, V = new THREE.Vector3(), ROAD = /cross|run|pit|chase/.test(site), t = 0, n = 0, shown = -1, mode = 'none', hearts0 = 3, placed0 = 0, step0 = 0, combo = 0, comboT = 0, rec = [], recT = 0, rep = null, said = {}, line = [], lineT = 0, thankT = 16, marks = [10, 30, 60, 100, 150, 220, 300], end = null, lastSt = '', fov0 = 0, KN = site !== 'pit' && TG.Know, ks = site === 'highway' && /[?&]t=night/.test(location.search) ? 'night' : site, plan = [], got = [], stT = 0, rm = 9, grn = false;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  var SAY = {
    west: { start: ['버스 승객', '초록불인데도 못 가네. 약속에 늦겠어요.'], place: ['동료', '뒤는 내가 볼게. 차 오는 쪽부터 놓자.'], signal: ['동료', '건너편이 차면 내가 먼저 말해 줄게.'], end: [['버스 승객', '어, 오늘은 한 번에 지나가네!'], ['동료', '수고했어. 오늘도 다 같이 들어가자.']] },
    north: { start: ['좌회전 운전자', '벌써 세 번째 신호예요. 언제 돌 수 있을까요?'], signal: ['동료', '한 줄씩 천천히. 내가 뒤를 볼게.'], end: [['좌회전 운전자', '드디어 돌았다! 고맙습니다.'], ['동료', '수고했어. 오늘도 다 같이 들어가자.']] },
    store: { start: ['횡단보도 앞 아이', '차들이 엉켜서 무서워요.'], signal: ['동료', '직진이랑 우회전만 갈라 놓으면 풀려.'], end: [['횡단보도 앞 아이', '이제 건너도 돼요? 고맙습니다!'], ['동료', '수고했어. 오늘도 다 같이 들어가자.']] },
    terminal: { start: ['택시 기사', '여기만 오면 다들 엉켜서 꼼짝을 못 해요.'], signal: ['동료', '저쪽이 차면 바로 알려 줄게.'], end: [['택시 기사', '오늘은 길이 뚫리네요. 고맙습니다!'], ['동료', '수고했어. 오늘도 다 같이 들어가자.']] },
    highway: { start: ['사고 운전자', '차가 안 움직여요. 뒤에서 차가 계속 와요!'], check: ['사고 운전자', '다리가 떨려요. 어디로 가야 해요?'], place: ['동료', '차 오는 쪽은 내가 볼게. 마음 놓고 놓아.'], papers: ['사고 운전자', '이제야 숨이 쉬어져요. 고맙습니다.'], signal: ['동료', '견인차 올 때까지 조금만 더 버티자.'], end: [['사고 운전자', '덕분에 무사히 집에 가요.'], ['동료', '아무도 안 다쳤다. 그거면 됐어.']] },
    chase: { start: ['동료', '놓쳐도 괜찮아. 아무도 안 다치는 게 먼저야.'], end: [['길 가던 시민', '아무도 안 다쳐서 다행이에요.'], ['동료', '끝까지 무리 안 해 줘서 고마워.']] },
    cross: { start: ['신고한 사람', '빨리 와 주세요. 기다리고 있어요.'], end: [['신고한 사람', '와 주셔서 고맙습니다.'], ['동료', '오는 길에 아무도 안 놀랐어. 잘했어.']] },
    run: { start: ['신고한 사람', '혼자 있어요. 빨리 와 주세요.'], end: [['신고한 사람', '와 주셔서 이제 안 무서워요.'], ['동료', '오는 길에 아무도 안 놀랐어. 잘했어.']] },
    pit: { start: ['교관', '힘이 아니라 자리와 속도예요. 천천히 해 봐요.'], end: [['교관', '잘했어요. 이 연습을 쓸 일이 없기를 바랍시다.']] }
  }[site] || {}, TH = ROAD ? [['비켜 준 운전자', '얼른 가세요. 조심하시고요!'], ['비켜 준 운전자', '누군가 기다리고 있겠지.']] : [['지나가는 운전자', '고생 많으십니다!'], ['화물차 기사', '멀리서부터 보여서 천천히 왔어요.'], ['지나가는 운전자', '덕분에 안전하게 가요.'], ['뒷자리 아이', '엄마, 경찰관이 지켜 주고 있어!'], ['버스 기사', '손님들이 고맙대요.']], th = 0;

  // ───── 화면 ─────
  (function () {
    var s = document.createElement('style'); s.textContent = '#mind{position:fixed;left:50%;bottom:calc(196px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:4;width:max-content;max-width:min(92vw,520px);box-sizing:border-box;display:flex;align-items:center;gap:10px;background:rgba(255,253,246,.96);color:#14202e;border-radius:18px;padding:9px 15px 9px 9px;font-weight:800;font-size:17px;line-height:1.35;opacity:0;pointer-events:none;transition:opacity .25s;box-shadow:0 6px 22px rgba(0,0,0,.28);word-break:keep-all}#mind.on{opacity:1}#mind b{flex:none;max-width:38%;background:#5a6a7c;color:#fff;border-radius:11px;padding:6px 10px;font-size:13.5px;line-height:1.25;text-align:center}#mind b.p{background:#1d4fb8}#mind b.w{background:#c4561a}' +
      'body.rig[data-mode=drive] #mind{bottom:calc(312px + env(safe-area-inset-bottom))}#hpop{position:fixed;left:0;right:0;top:40%;text-align:center;z-index:4;pointer-events:none;font-weight:900;font-size:clamp(26px,7vmin,44px);color:#fff;text-shadow:0 3px 16px rgba(0,0,0,.65);opacity:0}#hpop.on{animation:hp 1.1s ease-out}@keyframes hp{0%{opacity:0;transform:translateY(18px) scale(.8)}15%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:translateY(-26px)}}' +
      '#hrep{position:fixed;inset:0;z-index:5;pointer-events:none;display:none;box-shadow:inset 0 0 0 max(3vw,14px) #0b0d11,inset 0 0 120px rgba(0,0,0,.6);border-radius:0}#hrep.on{display:block}#hrep p{position:absolute;left:0;right:0;top:12%;margin:0;padding:0 24px;text-align:center;color:#fff;font-weight:900;font-size:clamp(21px,5.6vmin,36px);line-height:1.35;text-shadow:0 2px 14px #000;word-break:keep-all}#hrep:after{content:"";position:absolute;left:-10%;right:-10%;bottom:-16vh;height:32vh;border-radius:50% 50% 0 0/40% 40% 0 0;background:linear-gradient(#22262c,#0a0c10 60%)}body.rep .hud,body.rep #toast,body.rep #arr,body.rep #mind{display:none!important}' +
      '#end .card .row{position:sticky;bottom:0;background:#fff;padding:10px 0 12px;margin-bottom:-12px;z-index:1}.card .hv strong{display:inline-block;margin-top:6px;background:#f2b200;color:#2a1f00;border-radius:9px;padding:3px 10px;font-size:15px;font-weight:900}.card .hv{background:#fff7dc;border-radius:16px;padding:13px 15px;margin:0 0 14px;text-align:left}.card .hv b{display:block;font-size:18px;font-weight:900;color:#14202e}.card .hv span{display:block;margin-top:3px;font-size:14px;font-weight:700;color:#7a6220}.card .hv i{display:block;height:7px;border-radius:9px;background:#efe3b8;margin-top:9px;overflow:hidden}.card .hv i u{display:block;height:100%;background:#f2b200;border-radius:9px}.card .hq{margin:0 0 12px;font-size:15px;font-weight:700;line-height:1.45;color:#3a4a5c;text-align:left;word-break:keep-all}.card .hq em{font-style:normal;color:#c4561a;font-weight:900;margin-right:6px}.card .hq em.p{color:#1d4fb8}' +
      '@media (max-height:460px){#mind{bottom:16px;max-width:44vw;font-size:15px}body.rig[data-mode=drive] #mind{bottom:16px}}'; document.head.appendChild(s);
    function el(h) { var d = document.createElement('div'); d.innerHTML = h; d = d.firstChild; document.body.appendChild(d); return d; } el('<div id="mind"><b></b><span></span></div>'); el('<div id="hpop"></div>'); el('<div id="hrep"><p></p></div>'); if (site !== 'pit') { var c = document.createElement('div'); c.className = 'chip g'; c.id = 'hcnt'; c.style.display = 'none'; document.querySelector('#topc .chips').appendChild(c); }
  })();
  function bubble(a) { var e = $('mind'); if (!a) { e.classList.remove('on'); return; } e.firstChild.textContent = a[0]; e.firstChild.className = /동료|교관/.test(a[0]) ? 'p' : 'w'; e.lastChild.textContent = a[1]; e.classList.add('on'); }
  function say(a, sec) { if (a) line.push([a, sec || 3.6]); } function pop(s) { var e = $('hpop'); e.textContent = s; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  function note(k) { var f = 523.25 * X.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][X.min(7, k)] / 12); ui.tone(f, 0, 0.22, 0.05, 'triangle'); } function chord() { [523, 659, 784].forEach(function (f, i) { ui.tone(f, i * 0.09, 0.4, 0.05, 'triangle'); }); }
  function good(s) { combo = t - comboT < 22 ? combo + 1 : 1; comboT = t; note(combo - 1); if (combo > 1 || s) pop((s || '착') + (combo > 1 ? ' ×' + combo : '')); }

  // ───── 📒 현장 수첩(v0.10.230 · js/know.js): 그 순간에 장면을 멈추고 먼저 고르게 한 다음 결과와 까닭을 보여 준다 ─────
  function when(at, s, st) {   // 지금이 그 물음의 순간인가
    return at === 'drive' ? st === 'drive' && stT > 1.3 : at === 'scene' ? st === 'check' && !s.step && stT > 0.4 : at === 'car' ? st === 'check' && s.step === 1 : at === 'stuck' ? st === 'check' && s.step === 4 : at === 'cone' ? /^(trunk|place)$/.test(st) && s.carry > 0 && s.placed < 3 && stT > 0.6 : at === 'flare' ? st === 'flare' && stT > 0.9 : at === 'lanes' || at === 'papers' ? st === 'papers' && stT > 0.9 : at === 'stand' ? st === 'signal' && stT > 1 : at === 'room' ? st === 'signal' && grn && rm < 0.8 && stT > 2 : false;
  }
  function know(s, st) {
    if (!KN || !plan.length || rep || s.act || $('ask').classList.contains('on') || (D.demo && D.demo())) return; for (var i = 0; i < plan.length; i++) if (when(plan[i].at, s, st)) { var p = plan.splice(i, 1)[0]; bubble(null); if (D.input) D.input.x = D.input.y = D.input.gas = D.input.brk = 0; KN.ask(p.id, ks, function (r) { got.push(r); }, { good: function (first) { if (first) good('좋은 판단'); else note(0); }, bad: function () { combo = 0; ui.tone(196, 0, 0.18, 0.05, 'triangle'); } }); return; }
  }
  function learned(r) {   // 직접 해 낸 일에서 얻은 것(추격 · 교차로 통과 · 신속출동)
    if (!KN || !r.list || !r.star) return; if (site === 'chase') { got.push(KN.mark('lane', ks, r.list[0][1])); got.push(KN.mark('let', ks, r.list[1][1])); } else if (site === 'cross' || site === 'run') got.push(KN.mark('lane', ks, r.list.every(function (q) { return q[1]; })));
  }

  // ───── 화면이 부르는 것 사이에 끼어든다(원래 일은 그대로) ─────
  var oMode = ui.mode, oEnd = ui.end, oMark = ui.askMark; ui.mode = function (m) { if (m !== 'none') mode = m; oMode(m); }; if (ui.room) { var oRoom = ui.room, oSig = ui.sig; ui.room = function (r) { rm = r; oRoom(r); }; ui.sig = function (s, f) { grn = (s[D.arm || 'W'] || '')[0] === 'g'; oSig(s, f); }; }
  ui.askMark = function (i, ok) { oMark(i, ok); if (D.demo && D.demo()) return; if (ok) good('좋은 판단'); else combo = 0; };
  ui.end = function (r, wait) {
    var dm = r.list && !r.star; if (dm || (D.demo && D.demo())) return oEnd(r, wait);
    if (KN) { learned(r); KN.visit(ks); } if (r.fail) { TG.Heart.add(n, false); combo = 0; var go = function () { oEnd(r, 0); card(null, true); }; if (!replay(go)) go(); return; }
    var safe = r.safe !== false && !(r.list && r.star < 2), low = ROAD && !safe, q = TG.Heart.add(low ? 0 : n, safe), E = low ? [['동료', '괜찮아. 어디가 위험했는지 알았으니 한 번 더 해 보자.']] : SAY.end || []; q.n0 = n; q.low = low;   // 위험하게 달린 판에는 고맙다는 말도, 무사히 지나간 차도 붙이지 않는다
    end = { t: 0, wait: (wait || 900) / 1000, man: man() }; line.length = 0; lineT = 0; bubble(null); E.forEach(function (a) { say(a, 2.7); }); if (!low) chord(); oEnd(r, ui.instant ? 0 : 1000 * X.max(end.wait, 0.4 + E.length * 2.9)); card(q, safe, E);
  };
  function card(q, safe, E) {
    var c = document.querySelector('#end .card'), p = c.querySelector('p'), h = ''; if (q) { var nx = q.next, lo = 0; h = '<div class="hv"><b>' + (q.low ? '이번에는 위험한 순간이 있었어요' : site === 'pit' ? '오늘도 다친 사람 없이' : '무사히 지나간 차 ' + q.n0 + '대') + '</b>' + (q.up ? '<strong>새 이름 「' + q.name + '」</strong>' : '') + '<span>' + (q.run > 1 ? '무사고 ' + q.run + '번 이어 가는 중' + (site === 'pit' ? '' : ' · ') : safe ? '무사고 근무' + (site === 'pit' ? '' : ' · ') : '') + (site === 'pit' ? '' : '지금까지 ' + q.cars + '대' + (q.up ? '' : ', 「' + q.name + '」') + (nx ? ' · 다음 이름까지 ' + (nx[0] - q.cars) + '대' : '')) + '</span>' + (nx && site !== 'pit' ? '<i><u style="width:' + X.round(q.cars / nx[0] * 100) + '%"></u></i>' : '') + '</div>' + (KN ? KN.card(ks, got) : '') + (E || []).map(function (a) { return '<p class="hq"><em class="' + (/동료|교관/.test(a[0]) ? 'p' : '') + '">' + a[0] + '</em>' + a[1] + '</p>'; }).join(''); } else h = '<p class="hq">괜찮아요. 여기서는 몇 번이고 다시 해 볼 수 있어요.</p>' + (KN ? KN.card(ks, got) : '');
    if (p) p.insertAdjacentHTML('afterend', h);
  }
  function man() { var s = D.state(), m = s.me; return m && m.R && m.g && m.g.visible ? m : null; }

  // ───── 그 차의 운전석에서 다시 보기 ─────
  function record(dt) { recT += dt; if (recT < 0.05) return; recT = 0; var s = D.state(), m = man() || s.car1; if (!m) return; var F = { t: t, m: m, p: [m.x, m.z, m.h], c: [] }; D.flow.cars.forEach(function (c) { if (X.abs(c.x - m.x) < 60 && X.abs(c.z - m.z) < 60) F.c.push([c, c.x, c.z, c.h, c.v]); }); rec.push(F); if (rec.length > 56) rec.shift(); }
  function replay(done) {
    if (ui.instant || rec.length < 16 || rep || ROAD) return false; var F = rec[rec.length - 1], q = null, b = 9; var W0 = rec[X.max(0, rec.length - 15)]; F.c.forEach(function (c) { var d = X.hypot(c[1] - F.p[0], c[2] - F.p[1]) - c[0].len / 2; if (d < b && !(c[0].w && c[0].w.ramp)) { var was = W0.c.filter(function (o) { return o[0] === c[0]; })[0]; if (!was || X.hypot(was[1] - c[1], was[2] - c[2]) < 1.6) return; var dx = W0.p[0] - was[1], dz = W0.p[1] - was[2], s = X.sin(was[3]), k = X.cos(was[3]); if (dx * s + dz * k > c[0].len / 2 + 0.5 && X.abs(dx * k - dz * s) < 7) { b = d; q = c[0]; } } });   // 사람이 그 차 앞쪽에 있던 차만 — 옆이나 뒤에 있던 사람은 그 운전석에서 안 보인다
    if (!q) return false;
    rep = { q: q, t: X.max(rec[0].t, F.t - 2.1), e: F.t, k: 0, done: done, keep: F.c.map(function (o) { return o.slice(); }), m: F.m, p: F.p.slice(), fov: cam.fov }; document.body.classList.add('rep'); $('hrep').classList.add('on'); $('hrep').firstChild.textContent = '이 차에서 보면'; return true;
  }
  function repStep(dt) {
    var r = rep, left = r.e - r.t; if (left > 0) r.t = X.min(r.e, r.t + dt * (left > 0.9 ? 0.85 : 0.42)); else r.k += dt; var i = rec.length - 1; while (i > 1 && rec[i - 1].t > r.t) i--; var a = rec[i - 1], b = rec[i], f = cl((r.t - a.t) / X.max(0.001, b.t - a.t), 0, 1), me = null; b.c.forEach(function (o) { var p = a.c.filter(function (z) { return z[0] === o[0]; })[0] || o, c = o[0]; c.x = p[1] + (o[1] - p[1]) * f; c.z = p[2] + (o[2] - p[2]) * f; c.h = o[3]; if (c === r.q) me = c; });
    r.m.x = a.p[0] + (b.p[0] - a.p[0]) * f; r.m.z = a.p[1] + (b.p[1] - a.p[1]) * f; r.m.h = b.p[2]; if (r.m.sync) r.m.sync(t); if (D.PP) { D.PP.update(0, t, cam); if (r.m.n > 0) D.PP.drawCones([{ x: r.m.x + X.sin(r.m.h) * 0.37, y: (r.m.y || 0) + 0.66, z: r.m.z + X.cos(r.m.h) * 0.37, h: r.m.h, tx: 0.10, n: r.m.n }], [], t); }
    if (me) { var big = /bus/.test(me.type), s = X.sin(me.h), c = X.cos(me.h), e = big ? [3.9, 2.1, 0.55] : [0.30, 1.24, 0.36]; me.hid = true; cam.position.set(me.x + s * e[0] + c * e[2], e[1] + (me.y || 0), me.z + c * e[0] - s * e[2]); var g = X.atan2(r.m.x - cam.position.x, r.m.z - cam.position.z) - me.h; while (g > X.PI) g -= 6.28319; while (g < -X.PI) g += 6.28319; var y = me.h + cl(g * 0.9, -1.0, 1.0); V.set(cam.position.x + X.sin(y) * 10, e[1] - 0.4, cam.position.z + X.cos(y) * 10); cam.up.set(0, 1, 0); cam.lookAt(V); var fv = cam.aspect < 0.9 ? 74 : 54; if (cam.fov !== fv) { cam.fov = fv; cam.updateProjectionMatrix(); } }
    if (left < 0.5 && !r.w) { r.w = 1; $('hrep').firstChild.textContent = '사람이 갑자기 나타났어요'; } L.focus(r.m.x, r.m.z); D.RC.update(D.flow.cars, cam); if (me) me.hid = false;
    if (r.k > 0.9) { r.keep.forEach(function (o) { o[0].x = o[1]; o[0].z = o[2]; o[0].h = o[3]; }); r.m.x = r.p[0]; r.m.z = r.p[1]; r.m.h = r.p[2]; cam.fov = r.fov; cam.updateProjectionMatrix(); document.body.classList.remove('rep'); $('hrep').classList.remove('on'); rep = null; rec = []; if (r.done) r.done(); else say(['동료', '괜찮아? 차가 지나간 다음에 가자.'], 3); }
  }

  // ───── 지나간 차 세기 · 비상등 인사 ─────
  function count() {
    if (site === 'pit') return; var s = D.state(), m = ROAD ? s.car1 : man(); if (!m) return; var fx = X.sin(m.h), fz = X.cos(m.h); D.flow.cars.forEach(function (c) { if (c.w && c.w.ramp) return; var dx = c.x - m.x, dz = c.z - m.z, d = X.hypot(dx, dz); if (ROAD) { var a = dx * fx + dz * fz; if (d < 30 && a > 3) c._hh = 1; else if (c._hh && a < -4) { c._hh = 0; n++; } } else if (d < 34) c._hh = 1; else if (c._hh && d > 48) { c._hh = 0; n++; } });
    if (n !== shown) { shown = n; var e = $('hcnt'); e.style.display = ''; e.innerHTML = '무사히 ' + n + '대'; if (marks.length && n >= marks[0]) { marks.shift(); pop('무사히 지나간 차 ' + n + '대'); chord(); thankT = X.min(thankT, 1.2); } }
  }
  function thank() {
    var m = ROAD ? D.state().car1 : man(), q = null, b = 1e9; if (!m) return false; D.flow.cars.forEach(function (c) { if ((c.w && c.w.ramp) || c.v < 1.5) return; var d = X.hypot(c.x - m.x, c.z - m.z); V.set(c.x, 1, c.z).project(cam); if (d > 6 && d < 34 && d < b && V.z < 1 && X.abs(V.x) < 0.85 && X.abs(V.y) < 0.8) { b = d; q = c; } }); if (!q) return false; q._th = t + 3; var a = TH[th++ % TH.length]; if (/버스/.test(a[0]) !== /bus/.test(q.type)) a = TH[0]; say(a, 3); ui.tone(392, 0, 0.13, 0.035, 'triangle'); ui.tone(392, 0.2, 0.13, 0.035, 'triangle'); return true;
  }
  var fs = D.flow && D.flow.step; if (fs) D.flow.step = function (dt) { var r = fs.call(D.flow, dt); D.flow.cars.forEach(function (c) { if (c._th > t) c.ind = 2; }); return r; };

  // ───── 한 장면: 참을 돌려주면 이번 장면은 여기서 그린다 ─────
  this.hold = function (dt) { if (KN && KN.open()) return true; if (!rep) return false; t += dt; repStep(dt); return true; };
  this.step = function (dt) {
    t += dt; var s = D.state(), st = s.st; stT = st === lastSt ? stT + dt : 0; var dm = D.demo && D.demo(), busy = $('ask').classList.contains('on');
    if ((st === 'intro' && lastSt && lastSt !== 'intro') || (/^(end|fail)$/.test(lastSt) && !/^(end|fail)$/.test(st))) { n = 0; shown = -1; said = {}; line = []; lineT = 0; bubble(null); end = null; combo = 0; rec = []; hearts0 = 3; placed0 = 0; step0 = 0; marks = [10, 30, 60, 100, 150, 220, 300]; if ($('hcnt')) $('hcnt').style.display = 'none'; } lastSt = st;
    if (KN && !said.plan && st !== 'intro' && st !== 'end' && st !== 'fail') { said.plan = 1; plan = KN.plan(ks, 3); got = []; } know(s, st);
    if (st !== 'intro' && !said.start) { said.start = 1; say(SAY.start, 4); } ['check', 'place', 'papers', 'signal'].forEach(function (k) { if (st === k && !said[k]) { said[k] = 1; say(SAY[k], 3.6); } });
    if (s.placed > placed0 && s.act && s.act.k === 'lay') good(); placed0 = s.placed; if (s.step > step0) good('좋아요'); step0 = s.step || 0;
    if (mode !== 'none' && st !== 'intro' && st !== 'end' && st !== 'fail') { if (!dm) count(); record(dt); thankT -= dt; if (thankT <= 0 && !busy && !dm && n > 3) { thankT = thank() ? 34 + X.random() * 14 : 1.5; } }
    if (s.hearts < hearts0) { combo = 0; if (st !== 'fail') replay(null); } hearts0 = s.hearts;
    lineT -= dt; if (lineT <= 0) { if (line.length && !busy) { var q = line.shift(); bubble(q[0]); lineT = q[1]; } else if (lineT < 0 && lineT > -9) { bubble(null); lineT = -99; } }
    if (end && !end.off) { end.t += dt; var m = end.man; if (m && !ROAD) { m.set('salute'); m.look = 0; var k = sm(end.t / 5.5), a = m.h + 0.62 - k * 0.5, R = 3.7 - k * 0.7; cam.position.set(m.x + X.sin(a) * R, (m.y || 0) + 1.5, m.z + X.cos(a) * R); cam.up.set(0, 1, 0); V.set(m.x, (m.y || 0) + (cam.aspect < 0.9 ? 1.05 : 1.25), m.z); cam.lookAt(V); var f = cam.aspect < 0.9 ? 50 : 38; if (X.abs(cam.fov - f) > 0.05) { cam.fov = f; cam.updateProjectionMatrix(); } if (D.PP) D.PP.update(0, t, cam); } }
  };
  this.info = function () { return { n: n, rep: !!rep, combo: combo, line: line.length, rec: rec.length }; };
};
