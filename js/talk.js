// 🗣 말 주고받기(v0.10.174 · ?show=talk) — T-Book 현장심리를 대화 연습으로. 소유자(2026-11-28): 「현장심리 칸의 내용들도 재미있게 구성」 · 2026-12-05 「말 주고받기 진행」.
//  길가에 세운 위반 차 옆에서 운전자가 한마디 → 대답을 고른다 → 상대 흥분·내 소모가 움직이고 T-Book 풀이 한 줄 → 맞히면 다음 말·다음 상대. 겪은 상대는 도감(tg_talk)에 남는다.
//  말·대답·풀이는 data/laws.json 의 talk 칸(T-Book 문장 그대로 · 🎮 표시만 게임이 지은 말). 눈금 숫자·몸짓·카메라는 게임 설계값. 점수·감점·사건 감독은 돌지 않는다(보여주기와 같은 상태 'show').
TG.Talk = function (G) {
  var self = this, THREE_ = THREE, city = G.city, scene = G.scene, camera = G.camera, traffic = G.traffic, signals = G.signals;
  var el = null, S = null;
  var SAVE = 'talk';
  var HEAT0 = { calm: 25, rush: 55, beg: 45, angry: 70, proud: 65, film: 60, lost: 65, door: 80 };
  var GEST = { calm: null, rush: 'operate', beg: 'operate', angry: 'wave', proud: 'go', film: 'operate', lost: 'wave', door: 'stop' };

  function data() { return G.laws && G.laws.talk; }
  function record() { return TG.save.get(SAVE, {}) || {}; }
  function mark(id, v) { var r = record(); if ((r[id] || 0) < v) { r[id] = v; TG.save.set(SAVE, r); } }

  // ---------- 자리: 편도 차로가 가장 많은 남북 길의 긴 구간 · 북행 오른쪽 갓길에 세웠다. back = 상류(남쪽)로 m, lat = 중앙선에서 오른쪽 m ----------
  function place() {
    var xs = city.xs, zs = city.zs, bi = 0, bj = 0, best = -1;
    for (var i = 0; i < xs.length; i++) for (var j = 0; j < zs.length - 1; j++) {
      var len = zs[j + 1] - zs[j], sc = city.lanesOf('v', i) * 1000 + Math.min(len, 600);
      if (len >= 330 && sc > best) { best = sc; bi = i; bj = j; }
    }
    if (best < 0) return null;
    return { i: bi, x: xs[bi], z0: zs[bj] + TG.clamp(zs[bj + 1] - zs[bj] - 280, 90, 140), n: city.lanesOf('v', bi), half: city.halfOf('v', bi), node: city.nodes[bi][bj], up: zs[bj + 1], d: 2 };
  }
  function P(back, lat) { return { x: S.L.x + lat, z: S.L.z0 + back }; }
  function lane(k) { return city.laneOff('v', S.L.i, k); }

  var DRV = 59.2, OFC = 60.8, SIDE = 1.0;   // 인도 위 두 사람(back) — 운전자는 자기 차 쪽, 경찰관은 순찰차 쪽
  function stage() {
    var L = S.L, lat = L.half + SIDE, car = L.half - 1.25;   // 연석에 붙여 세웠다
    var m = S.car = new THREE_.Mesh(TG.vehmesh.build('sedan', 0x7d3b46, false), new THREE_.MeshLambertMaterial({ vertexColors: true }));
    var p = P(54.6, car); m.position.set(p.x, 0.05, p.z); m.rotation.y = TG.DIR_HEADING[L.d]; scene.add(m);
    var g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); var bb = g.boundingBox;
    [-1, 1].forEach(function (a) { [-1, 1].forEach(function (c) {
      var b = new THREE_.Mesh(new THREE_.BoxGeometry(0.22, 0.16, 0.14), new THREE_.MeshBasicMaterial({ color: 0xffa51f }));
      var q = P(54.6 + a * ((bb.max.z - bb.min.z) / 2 + 0.02), car + c * ((bb.max.x - bb.min.x) / 2 - 0.2)); b.position.set(q.x, 0.83, q.z); scene.add(b); S.blink.push(b);
    }); });
    var pl = G.player, pp = P(71.8, car); pl.teleport(pp.x, pp.z, TG.DIR_HEADING[L.d]); pl.setSiren(true); pl.hazard = true; pl.mesh.visible = true;
    var d = P(DRV, lat), o = P(OFC, lat);
    S.drv = TG.Character.actor(scene, G.terrain, 'civilian', d.x, d.z, 0); S.drv.face(0);
    S.ofc = TG.Character.actor(scene, G.terrain, 'officer', o.x, o.z, Math.PI); S.ofc.face(Math.PI);
  }
  function updateTraffic(dt) {
    var maxLane = S.L.n - 2; if (maxLane < 1) return;   // 갓길과 그 옆 차로는 비운다(카메라 자리)
    S.spawnT -= dt;
    if (S.spawnT <= 0) {
      S.spawnT = 2.1; var k = S.spawnN % maxLane, p = P(Math.min(250, S.L.up - S.L.z0 - 14), lane(k)), free = true;
      for (var i = 0; i < traffic.cars.length; i++) { var c = traffic.cars[i]; if (Math.abs(c.pos.x - p.x) < 2.4 && Math.abs(c.pos.z - p.z) < 16) free = false; }
      if (free) traffic.spawn({ at: { x: p.x, z: p.z, d: S.L.d, node: S.L.node }, v: 11, cruise: 12.5, straight: true, violator: false, trait: null, laneIdx: k, type: ['sedan', 'hatch', 'suv', 'van'][S.spawnN % 4] });
      S.spawnN++;
    }
    var cs = traffic.cars;
    for (var j = cs.length - 1; j >= 0; j--) if (cs[j].mode === 'drive' && cs[j].pos.z - S.L.z0 < -60) traffic.remove(cs[j]);
  }
  // 몸: 흥분이 높으면 한 걸음 다가서며 손짓, 낮아지면 가라앉는다
  function updatePeople(dt) {
    var c = S.c, heat = S.heat, lat = S.L.half + SIDE;
    var near = TG.clamp((heat - 45) / 55, -0.5, 1) * 0.5, p = P(DRV + near, lat);
    S.drv.pos.x += (p.x - S.drv.pos.x) * Math.min(1, dt * 2); S.drv.pos.z += (p.z - S.drv.pos.z) * Math.min(1, dt * 2);
    if (S.talk > 0) S.talk -= dt;
    var mood = c ? c.mood : 'calm', wild = heat >= 35, beat = (S.t % 3.2) < 2.2;
    S.drv.gesture = c && wild && beat ? GEST[mood] : null;
    S.drv.lookScan = mood === 'lost' && heat > 30; S.drv.smile = !!c && heat <= 20;
    S.drv.update(dt, S.talk > 0); S.ofc.update(dt, S.reply > 0); if (S.reply > 0) S.reply -= dt;
  }
  function updateCamera(dt) {
    var w = window.innerWidth, h = window.innerHeight, portrait = h > w, half = S.L.half;
    var cam = P(portrait ? 67.4 : 66.4, half - 2.0), look = P(57.6, half + (portrait ? 0.65 : 0.45));   // 두 사람 너머로 세운 차가 보이게 길을 비스듬히
    var sheet = el && el.querySelector('.sh-sheet'), sw = sheet ? sheet.offsetWidth : 0, sh = sheet ? sheet.offsetHeight : 0;
    var oy = portrait ? Math.round(sh * 0.5 - 20) : 0, ox = portrait ? 0 : Math.round(sw * 0.5);
    S.oy += (oy - S.oy) * Math.min(1, dt * 5);
    var key = w + 'x' + h + ':' + ox + ',' + Math.round(S.oy), fov = portrait ? 54 : 40;
    if (S.viewKey !== key || camera.fov !== fov) { S.viewKey = key; camera.fov = fov; camera.aspect = w / h; camera.setViewOffset(w, h, ox, Math.round(S.oy), w, h); camera.updateProjectionMatrix(); }
    var hy = G.terrain ? G.terrain.heightAt(look.x, look.z) : 0;
    camera.position.set(cam.x, hy + 2.45 + Math.sin(S.t * 0.7) * 0.015, cam.z); camera.lookAt(look.x, hy + 1.12, look.z);
    if (G.world && G.world.followSun) G.world.followSun(look.x, look.z);
  }

  // ---------- 화면 ----------
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function buildUI() {
    el = document.createElement('div'); el.id = 'showUI'; el.className = 'talk';
    el.innerHTML = '<div class="sh-top"><span class="sh-name"></span><button class="sh-x" aria-label="닫기">✕</button></div><div class="sh-sheet" role="region" aria-label="대화"></div>';
    document.body.appendChild(el);
    el.querySelector('.sh-name').textContent = '🗣 ' + S.D.title + ' · ' + S.D.from;
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-tk]') : null; if (!b) { if (e.target.classList.contains('sh-x')) location.href = location.pathname; return; }
      e.preventDefault(); var a = b.getAttribute('data-tk').split(':');
      if (a[0] === 'dex') dex();
      else if (a[0] === 'case') open(+a[1], 0);
      else if (a[0] === 'pick') pick(+a[1]);
      else if (a[0] === 'again') open(S.ci, S.ti, true);
      else if (a[0] === 'next') next();
    });
    window.addEventListener('keydown', function (e) {
      if (!S || !document.body.classList.contains('showmode')) return;
      var m = /^(Digit|Numpad)([1-4])$/.exec(e.code);
      if (m) { var bs = el.querySelectorAll('.tk-opt'); if (bs[+m[2] - 1] && !bs[+m[2] - 1].disabled) bs[+m[2] - 1].click(); }
      if (!(e.ctrlKey || e.metaKey || e.altKey) && e.code !== 'Tab' && e.code !== 'Enter' && e.code !== 'Space') e.stopImmediatePropagation();
    }, true);
  }
  function sheet(html, cls) { var s = el.querySelector('.sh-sheet'); s.className = 'sh-sheet ' + (cls || ''); s.innerHTML = html; s.scrollTop = 0; return s; }

  function dex() {
    var D = S.D, r = record(), done = 0, star = 0, first = -1;
    D.cases.forEach(function (c, i) { if (r[c.id]) done++; else if (first < 0) first = i; if (r[c.id] === 2 && !c.quiz) star++; });
    S.view = 'dex'; S.c = null; S.heat = 25; S.talk = 0;
    sheet('<h2>📖 상대 도감</h2><p class="tk-sum">만난 상대 <b>' + done + ' / ' + D.cases.length + '</b> · ⭐ 한 번에 푼 상대 <b>' + star + '</b></p>' + (S.D.often ? '<p class="note">📘 ' + esc(S.D.often) + '</p>' : '') +
      '<a class="tk-go" href="#" data-tk="case:' + Math.max(0, first) + '">' + (done === 0 ? '▶ 처음부터 시작' : first < 0 ? '🔁 처음부터 다시' : '▶ 이어서 — ' + esc(D.cases[first].name)) + '</a>' +
      '<div class="tk-grid">' + D.cases.map(function (c, i) {
        var v = r[c.id] || 0;
        return '<button class="tk-card' + (v ? ' met' : '') + '" data-tk="case:' + i + '"><i>' + c.icon + '</i><b>' + esc(c.name) + '</b><span>' + (v === 2 && !c.quiz ? '⭐' : v ? '✓' : '') + '</span></button>';
      }).join('') + '</div>' +
      (first < 0 ? D.close.map(function (t) { return '<p class="tk-tip">📘 ' + esc(t) + '</p>'; }).join('') : '') +
      '<p class="note">📘 = T-Book 문장 그대로 · 🎮 = 게임이 지은 말 · 눈금은 게임 설계값</p>' +
      '<div class="sh-end"><a class="sh-book" href="' + D.back + '">📘 T-Book 현장심리</a><a class="sh-more" href="' + location.pathname + '">게임 첫 화면</a></div>', 'dex');
  }

  function meters() {
    var bar = function (label, v, cls) { return '<div class="tk-m ' + cls + '"><span>' + label + '</span><i><u style="width:' + Math.round(v) + '%"></u></i></div>'; };
    return '<div class="tk-meters">' + bar('🔥 상대 흥분', S.heat, 'heat') + bar('🔋 내 소모', S.tired, 'tired') + '</div>';
  }
  function open(ci, ti, retry) {
    var c = S.D.cases[ci]; if (!c) return dex();
    if (!retry) { if (ti === 0) { S.heat = HEAT0[c.mood] || 50; S.tired = 20; S.missed = false; } S.order = null; }
    S.view = 'turn'; S.ci = ci; S.ti = ti; S.c = c;
    var tn = c.turns[ti];
    if (!S.order) {
      S.order = tn.opts.map(function (_, i) { return i; });
      if (!c.quiz) for (var i = S.order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = S.order[i]; S.order[i] = S.order[j]; S.order[j] = t; }
    }
    S.talk = 2.6;
    sheet('<div class="tk-head"><h2>' + c.icon + ' ' + esc(c.name) + '</h2><button class="tk-dex" data-tk="dex">📖 도감</button></div>' +
      (ti === 0 ? '<p class="note">🎮 ' + esc(c.scene) + '</p>' : '') + (c.quiz ? '' : meters()) +
      '<p class="tk-say"><span>' + (tn.say ? '📘' : '🎮') + ' 운전자</span>“' + esc(tn.say || tn.gsay) + '”</p>' +
      '<div class="tk-ask">' + (c.quiz ? '이 순간 나는?' : '뭐라고 답할까') + '</div>' +
      '<div class="tk-opts">' + S.order.map(function (k, n) { var op = tn.opts[k]; return '<button class="tk-opt" data-tk="pick:' + k + '"><i>' + (n + 1) + '</i><span>' + (c.quiz ? esc(op.t) : op.t ? '“' + esc(op.t) + '”' : (op.gt.charAt(0) === '(' ? esc(op.gt) : '“' + esc(op.gt) + '”') + ' <em>🎮</em>') + '</span></button>'; }).join('') + '</div>' +
      '<div class="tk-res" aria-live="polite"></div>', 'turn');
  }
  // ⚖️ 법의 뼈대 — 말로 외는 것이 아니라 속에 두는 것(누르면 펼친다)
  function bone(c) {
    if (!c.bone) return '';
    return '<details class="tk-bone"><summary>⚖️ 법의 뼈대 — 속에 두는 말</summary><p>📘 ' + esc(c.bone) + '</p>' + (c.field ? '<p class="field">🧭 현장 기준 — ' + esc(c.field) + '</p>' : '') + (c.prec ? '<p>📜 ' + esc(c.prec.cite) + '<br>“' + esc(c.prec.text) + '”</p>' : '') + '</details>';
  }
  function pick(k) {
    if (S.view !== 'turn') return;
    var c = S.c, tn = c.turns[S.ti], op = tn.opts[k]; if (!op) return;
    var why = (op.why ? '📘 ' + esc(op.why) : '') + (op.gwhy ? (op.why ? ' <br>' : '') + '🎮 ' + esc(op.gwhy.replace(/^\s*—\s*/, '')) : '');
    var s = el.querySelector('.sh-sheet'), res = s.querySelector('.tk-res');
    var btns = s.querySelectorAll('.tk-opt');
    S.reply = 1.8; S.talk = 0;
    if (c.quiz) {   // 자가진단: 맞고 틀림이 없다 — 눌러 가며 네 갈래를 다 읽을 수 있다
      for (var q = 0; q < btns.length; q++) btns[q].classList.toggle('on', btns[q].getAttribute('data-tk') === 'pick:' + k);
      mark(c.id, 1);
      res.innerHTML = '<p class="tk-why"><b>' + esc(op.label || '') + '</b> — ' + why + '</p><p class="tk-tip">📘 ' + esc(c.tip) + '</p><div class="tk-nav"><button class="tk-next" data-tk="next">첫 상대 만나기 ▶</button></div>';
    } else {
      for (var b = 0; b < btns.length; b++) { var mine = btns[b].getAttribute('data-tk') === 'pick:' + k; btns[b].disabled = true; if (mine) btns[b].classList.add(op.ok ? 'ok' : 'no'); else btns[b].classList.add('dim'); }
      S.heat = TG.clamp(S.heat + (op.ok ? -30 : 20), 5, 100); S.tired = TG.clamp(S.tired + (op.ok ? 4 : 18), 0, 100);
      var mt = s.querySelector('.tk-meters'); if (mt) { mt.querySelector('.heat u').style.width = S.heat + '%'; mt.querySelector('.tired u').style.width = S.tired + '%'; }
      if (!op.ok) { S.missed = true; TG.haptic(TG.HAPTIC.bad); }
      var last = S.ti === c.turns.length - 1;
      if (op.ok && last) mark(c.id, S.missed ? 1 : 2);
      res.innerHTML = '<p class="tk-why ' + (op.ok ? 'ok' : 'no') + '"><b>' + (op.ok ? '⭕ 가라앉는다' : '❌ 더 커진다') + '</b> ' + why + '</p>' +
        (op.ok && last ? '<p class="tk-tip">📘 ' + esc(c.tip) + '</p>' + (c.warn ? '<p class="tk-warn">📘 ' + esc(c.warn) + '</p>' : '') + bone(c) : '') +
        '<div class="tk-nav">' + (op.ok ? '<button class="tk-next" data-tk="next">' + (!last ? '다음 말 ▶' : S.ci < S.D.cases.length - 1 ? (S.missed ? '' : '⭐ ') + '다음 상대 ▶' : '📖 도감 보기') + '</button>' : '<button class="tk-next again" data-tk="again">↺ 다시 골라 보기</button>') + '</div>';
    }
    // 고른 대답과 풀이가 보이게 내린다
    setTimeout(function () { var nv = res.querySelector('.tk-nav'); if (nv && nv.scrollIntoView) nv.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 40);
  }
  function next() {
    if (!S.c) return dex();
    if (S.ti < S.c.turns.length - 1) return open(S.ci, S.ti + 1);
    if (S.ci < S.D.cases.length - 1) return open(S.ci + 1, 0);
    dex();
  }

  // ---------- 바깥에서 쓰는 것 ----------
  self.start = function () {
    var D = data(), L = place();
    if (!D || !L || !TG.Character || !TG.Character.actor) return false;
    G.cfg.DESPAWN = 700;
    S = { D: D, L: L, t: 0, spawnT: 0, spawnN: 0, blink: [], c: null, heat: 25, tired: 20, talk: 0, reply: 0, oy: 0, view: 'dex' };
    document.body.classList.add('showmode');
    if (G.weather && G.weather.set) G.weather.set('cloudy');
    while (traffic.cars.length) traffic.remove(traffic.cars[0]); if (G.peds) while (G.peds.peds.length) G.peds.remove(G.peds.peds[0]);
    signals.set(L.node, 'v', 'green');
    TG.audio.setMuted(true);
    stage(); buildUI(); dex();
    return true;
  };
  self.state = function () { return S ? { view: S.view, ci: S.ci, ti: S.ti, id: S.c && S.c.id, heat: Math.round(S.heat), tired: Math.round(S.tired), cars: traffic.cars.length, at: [S.L.i, Math.round(S.L.z0)] } : null; };
  self.tick = function (dt) {
    if (!S) return;
    S.t += dt;
    signals.update(dt);
    if ((S.sigT = (S.sigT || 0) + dt) > 8) { S.sigT = 0; signals.set(S.L.node, 'v', 'green'); }
    updateTraffic(dt); traffic.update(dt, 0); traffic.separate();
    G.player.update(Math.min(dt, 0.001)); G.player.sigT = (G.player.sigT || 0) + dt;
    var on = (S.t % 0.8) < 0.45; for (var i = 0; i < S.blink.length; i++) S.blink[i].visible = on;
    updatePeople(dt);
    updateCamera(dt);
    if (G.weather && G.weather.update) G.weather.update(dt, camera.position);
  };
};
