/* 🚨 실제처럼 근무(v0.10.223) — 「긴급출동 운전 연습」: 교차로 통과 · 신속출동 · 피트. 운전을 직접 한다(처음에는 시범 한 번).
   소유자 2027-01-01 「게임 시뮬레이션으로 피트를 연습할수 있게 해줘 코드원 코드 제로신고시 적색등에 안전하게 교차로를 통과하는 방법과 신속출동을 하더라도 안전확보되는것을 확인하며 신속출동」.
   셈과 판정은 js/drill-road.js · js/drill-pit.js(근거는 그 머리글), 이 파일은 그림·안내·단추만 맡는다.
   부서지는 차·다친 모습은 그리지 않는다. 피트는 훈련장에서만 하고, 우리 공개 규정에서 허용하는 글을 찾지 못했다는 것을 시작과 끝에 밝힌다. */
TG.DrillDuty = function (L, ui, kind) {
  var T3 = THREE, X = Math, HP = X.PI / 2, self = this, S = L.scene, cam = L.camera, PIT = kind === 'pit', P = TG.DrillPhys, stage, sim, RC, PP, car1, car2, car3, t = 0, acc = 0, st = 'intro', stT = 0, slow = 1;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; } var wrap = P.wrap; function sm(k) { k = cl(k, 0, 1); return k * k * (3 - 2 * k); }
  var I = this.input = { x: 0, y: 0, gas: 0, brk: 0, yaw: 0, pit: 0, look: 0 }, A = { x: 0, gas: 0, brk: 0, look: 0 }, KEY = 'real_drill_seen_' + kind, demo = !TG.save.get(KEY, 0), n = 0, res = [], btn = null, ask = null, asked = [], quiz = [], ped, crew = [], target = null, timers = [], last = {};
  self.total = 0; self.arm = kind === 'run' ? 'S' : 'W'; self.demo = function () { return demo; };
  stage = self.stage = PIT ? new TG.DrillPad(L) : new TG.RealStage(L, 'drill'); var flow = self.flow = PIT ? { cars: [], sig: { N: 'red', E: 'red', S: 'red', W: 'red', walk: '' }, hold: null } : null;
  if (PIT) sim = new TG.DrillPit(); else { sim = new TG.DrillRoad({ seed: ui.seed || 7, max: X.min(ui.max || 84, 84) }); flow = self.flow = sim.flow; } self.sim = sim;
  var N = kind === 'cross' ? 3 : PIT ? 5 : 1, NAME = { cross: '교차로 통과', run: '신속출동', pit: '피트' }[kind]; self.name = NAME;

  // ───── 단추·표시(이 연습에만 쓰는 것) ─────
  var H = (function () {
    var s = document.createElement('style'); s.textContent = '#looks button{position:fixed;z-index:3;background:rgba(16,32,46,.66);color:#fff;font-weight:800;font-size:16px;padding:0 16px;height:56px;border-radius:16px;border:2px solid rgba(255,255,255,.55);touch-action:none}#looks button.dn{background:#2f7df0;border-color:#fff}#lkL{left:calc(18px + env(safe-area-inset-left))}#lkR{left:calc(150px + env(safe-area-inset-left))}#looks button{width:124px;padding:0}#looks button{bottom:calc(238px + env(safe-area-inset-bottom))}#looks button.hot{box-shadow:0 0 0 4px #ffcf33}body:not([data-mode=drive]) #looks,body:not([data-mode=drive]) #dash{display:none}' +
      '#dash{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center}#dash .chip b{font-size:16px}#lns{gap:4px}#lns i{width:16px;height:16px;border-radius:5px;background:rgba(255,255,255,.28);display:block}#lns i.s1{background:#35d07f}#lns i.s2{background:#ff4a3d}#lns i.s3{background:#ffc531}#lns i.s5{background:#58a6ff}#lns i.s4{background:rgba(255,255,255,.1)}#lns i.md{width:5px;background:none}#whl svg{width:26px;height:26px;display:block}body.rig .sig,body.rig .cnt,body.rig #safe,body.rig #room{display:none!important}body.rig.road .sig{display:flex!important}body.rig.road[data-mode=none] .sig,body.rig.past .sig,body.past #looks{display:none!important}body.rig #bSkip{background:#ffcf33}' +
      'body.rig #act{font-size:17px;padding:18px 20px}body.rig[data-mode=drive] #toast{top:calc(182px + env(safe-area-inset-top))}@media (hover:hover) and (pointer:fine){#looks button{bottom:34px;height:50px}#lkL{left:34px}#lkR{left:auto;right:34px}body.rig[data-mode=drive] #act{bottom:28px;left:50%;right:auto;transform:translateX(-50%)}}@media (max-height:460px) and (hover:none){#looks button{bottom:138px;height:48px;font-size:14px}body.rig[data-mode=drive] #toast{top:132px}}body.rig .card ul.ck li{padding-left:1.4em;text-indent:-1.4em;line-height:1.4;margin-bottom:.3em}body.rig .card ul.ck li:before{text-indent:0}@media (max-width:760px) and (min-height:461px){body.rig #side{flex-direction:row}body.rig #topc{top:calc(58px + env(safe-area-inset-top))}body.rig[data-mode=drive] #toast{top:calc(204px + env(safe-area-inset-top))}}@media (max-width:480px){body.rig[data-mode=drive] #toast{top:calc(238px + env(safe-area-inset-top))}}body.rig #toast{width:max-content;box-sizing:border-box}'; document.head.appendChild(s);
    document.body.classList.add('rig', PIT ? 'pad' : 'road'); function el(h, p) { var d = document.createElement('div'); d.innerHTML = h; d = d.firstChild; (p || document.body).appendChild(d); return d; }
    var d = el('<div id="dash" class="g"><div class="chip" id="spd"><b>0</b> km/h</div></div>', document.querySelector('#topc .chips')), ln = null, wh = null, lk = {};
    if (PIT) wh = el('<div class="chip" id="whl"><svg viewBox="-16 -16 32 32"><g fill="none" stroke="#fff" stroke-width="3"><circle r="13"/><path d="M-13 0H13M0 0V13"/><path d="M0 -13V-8" stroke="#ffcf33" stroke-width="5"/></g></svg><span>핸들 똑바로</span></div>', d);
    else { ln = el('<div class="chip" id="lns" aria-label="차로 확인"></div>', d); var bx = el('<div id="looks" class="g"></div>'); [['lkL', '◀ 왼쪽 보기', -1], ['lkR', '오른쪽 보기 ▶', 1]].forEach(function (q) { var b = el('<button id="' + q[0] + '">' + q[1] + '</button>', bx); lk[q[2]] = b; b.addEventListener('pointerdown', function (e) { I.look = q[2]; try { b.setPointerCapture(e.pointerId); } catch (x) { } e.preventDefault(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (k) { b.addEventListener(k, function () { if (I.look === q[2]) I.look = 0; }); }); }); }
    var side = document.getElementById('side'), sk = document.createElement('button'), ad = null; sk.id = 'bSkip'; sk.textContent = '직접 하기'; sk.style.display = 'none'; side.insertBefore(sk, side.firstChild); sk.addEventListener('click', function () { if (demo) { seen(); demo = false; self.reset(); self.start(); } });
    if (PIT) { ad = document.createElement('button'); ad.id = 'bAid'; side.insertBefore(ad, side.children[1]); ad.addEventListener('click', function () { sim.aid(!sim.aid()); TG.save.set('real_drill_aid', sim.aid()); aidT(); }); } function aidT() { if (ad) { ad.textContent = '속도 도움 ' + (sim.aid() ? '끄기' : '켜기'); } }
    return { d: d, spd: d.querySelector('#spd b'), chip: d.querySelector('#spd'), ln: ln, wh: wh, lk: lk, sk: sk, aidT: aidT, ad: ad };
  })();
  if (PIT) { sim.aid(TG.save.get('real_drill_aid', true) !== false); H.aidT(); }
  function seen() { TG.save.set(KEY, 1); }
  // 글쇠: Q · E 로 왼쪽 · 오른쪽 보기(누르는 동안), 경광등은 Enter
  self.key = function (k, down) { if (k !== 'q' && k !== 'e' || PIT) return false; var s = k === 'q' ? -1 : 1; if (down) I.look = s; else if (I.look === s) I.look = 0; return true; };
  function press() {   // 시범: 어떤 단추를 누르는지 보여 준다
    var q = demo ? A : I; if (H.lk[1]) { H.lk[1].classList.toggle('dn', q.look === 1); H.lk[-1].classList.toggle('dn', q.look === -1); } if (!demo) return; var g = document.getElementById('gas'), b = document.getElementById('brk'), k = document.getElementById('knob'); g.classList.toggle('dn', !!A.gas); b.classList.toggle('dn', !!A.brk); k.style.transform = 'translate(' + (A.x * 52).toFixed(1) + 'px,0)';
  }

  // ───── 바닥 표시 ─────
  function gm(o) { return new T3.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, fog: false, toneMapped: false }, o)); }
  function plane(w, l, m, o) { var g = new T3.PlaneGeometry(w, l); g.rotateX(-HP); var q = new T3.Mesh(g, m); q.renderOrder = o || 5; q.visible = false; S.add(q); return q; }
  var tiles = [], band, path, slot, bay; function marks() {
    band = plane(1, 1, gm({ color: 0x1f6bff, opacity: 1 })); path = plane(1, 1, gm({ color: 0x3f8dff, opacity: 0.3 })); if (!PIT) for (var i = 0; i < 7; i++) tiles.push(plane(1, 1, gm({ color: 0xffffff, opacity: 0.3 })));
    function frame(w, h, txt) { var c = L.canvas(w, h), g = c.getContext('2d'); g.lineWidth = 16; g.strokeStyle = '#fff'; g.setLineDash([58, 30]); g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + (w * 0.42 | 0) + 'px "Noto Sans KR","Malgun Gothic",sans-serif'; if (txt) g.fillText(txt, w / 2, h / 2); return new T3.CanvasTexture(c); }
    if (PIT) slot = plane(2.2, 4.9, gm({ map: frame(256, 560, ''), color: 0x9be7ff })); else if (kind === 'run') { bay = plane(3.3, 9, gm({ map: frame(256, 620, 'P'), color: 0x9be7ff })); bay.position.set(14.85, 0.04, -94); }
  }
  var COL = [0xffffff, 0x35d07f, 0xff4a3d, 0xffc531, 0xffffff, 0x58a6ff];
  function paint() {
    var on = st === 'drive', me = sim.me, s = sim.s, i; band.visible = path.visible = on && !PIT && s.stopD > 1.2 && s.ph !== 'halt';
    if (band.visible) { var bad = s.ahead < s.stopD, f = me.len / 2 + s.stopD, p = P.world(me, f, 0), q = P.world(me, me.len / 2 + s.stopD / 2, 0); band.position.set(p[0], 0.05, p[1]); band.scale.set(3.1, 1, 0.5 + s.stopD * 0.035); band.rotation.y = path.rotation.y = me.h; path.position.set(q[0], 0.045, q[1]); path.scale.set(2.7, 1, s.stopD); band.material.color.setHex(bad ? 0xff3322 : 0x1f6bff); path.material.color.setHex(bad ? 0xff3322 : 0x3f8dff); }
    if (!PIT) { var J = sim.J(), nr = on && sim.front() > J.stop - 42; tiles.forEach(function (m, k) { var l = s.lanes[k]; m.visible = !!l && nr && l.st !== 4 && !l.done; if (!m.visible) return; var e = J.dir === 'E'; m.position.set(e ? l.u : me.x, 0.05, e ? me.z : -l.u); m.scale.set(e ? 3.05 : 3.4, 1, e ? 3.4 : 3.05); m.material.color.setHex(COL[l.st]); m.material.opacity = l.st ? 0.5 : 0.2 + 0.12 * X.sin(t * 5); }); }
    if (slot) { slot.visible = on && /close|ready/.test(s.ph); if (slot.visible) { var z = sim.sus, c = P.world(z, -z.len / 2 + 1.05 - me.len / 2, -s.side * (z.wid / 2 + me.wid / 2 + 0.62)); slot.position.set(c[0], 0.05, c[1]); slot.rotation.y = z.h; slot.material.color.setHex(s.inBox ? 0x7dff9b : s.place ? 0xffe27a : 0x9be7ff); } }
    if (bay) { bay.visible = on && /scene|arrive/.test(s.ph); bay.material.color.setHex(s.park ? 0x7dff9b : 0x9be7ff); }
  }

  // ───── 단추 · 묻기 · 시간 ─────
  function button(s, fn) { if (btn && s && btn.s === s) { btn.fn = fn; return; } btn = s ? { s: s, fn: fn, t: 0 } : null; ui.action(s || ''); }
  this.act = function () { if (btn && !ask) btn.fn(); }; this.hand = function () { }; function setT(ms, fn) { timers.push({ t: ms / 1000, fn: fn }); }
  // 밀기 전에 먼저 정한다: 해도 되는 때인가(미국 교육자료의 조건)
  var QS = [{ q: '달아나는 차가 오토바이예요', no: '오토바이는 밀지 않아요. 사람이 크게 다쳐요' }, { q: '시속 80km로 달아나고 있어요', no: '시속 56km를 넘으면 하지 않아요' }, { q: '사람이 많은 시장 앞이에요', no: '사람과 차가 많은 곳에서는 하지 않아요' }, { q: '순찰차가 나 혼자예요', no: '뒤를 맡을 순찰차가 두 대 더 와야 해요' }, { q: '손님이 탄 버스예요', no: '버스는 밀지 않아요. 타고 있는 사람이 위험해요' }], YES = { q: '빈 직선 길, 시속 50km, 순찰차 세 대, 지휘자 승인까지 받았어요', yes: '미국 교육자료의 조건에 모두 맞아요' };
  function question() {
    if (!quiz.length) { st = 'ready'; begin(0); return; } var q = quiz.shift(); ask = { q: q, t: 0, ok: q.yes ? 0 : 1 }; ui.ask(q.q, [{ t: '밀어도 된다' }, { t: '밀지 않는다' }], pick); }
  function pick(i) { if (!ask || ask.done) return; var ok = i === ask.ok; ask.done = true; ui.askMark(i, ok); if (!ok) { ui.flash(); ui.sound('cone'); } else ui.sound('step'); asked.push(ok); ui.toast(ask.q.yes || ask.q.no); setT(ui.instant ? 0 : 1900, function () { ui.ask(null); ask = null; question(); }); }
  this.pick = PIT ? pick : null;

  // ───── 차례 ─────
  var DEMO = kind === 'cross' ? 1 : 0, STEP = kind === 'cross' ? ['빨간불', '버스에 가린 차', '녹색불'] : PIT ? ['왼쪽에서 시속 40km', '오른쪽에서 시속 40km', '왼쪽에서 시속 54km', '중단 신호', '오른쪽에서 시속 54km'] : ['신고에서 도착까지'];
  function begin(k) {
    n = k; slow = 1; acc = 0; last = {}; if (PIT) sim.begin(k); else { sim.again(); sim.begin(kind, k); flow = self.flow = sim.flow; } st = 'drive'; stT = 0; camK = 0; I.look = A.look = 0; I.yaw = I.pit = 0; button(''); if (PIT) sync(0); ui.mode('drive'); ui.steps(PIT && !demo ? STEP.map(function (s, i) { return i === 3 ? '무전을 들으며' : s; }) : demo ? [STEP[k]] : STEP, demo ? 0 : k, demo); H.sk.style.display = demo ? '' : 'none'; if (H.ad) H.ad.style.display = demo ? 'none' : '';
    if (demo) ui.toast('먼저 시범을 보세요. 누르는 단추가 밝아져요'); else if (k === 0) ui.toast(PIT ? '이제 직접 해 보세요. 핸들은 조금만 움직여도 돼요' : '이제 직접 해 보세요. 파란 선은 지금 멈추면 서는 자리예요');
  }
  this.reset = function () {
    timers.length = 0; ask = null; ui.ask(null); button(''); res = []; asked = []; quiz = []; n = 0; slow = 1; st = 'intro'; stT = 0; t = 0; target = null; self.top = self.fast = false; self.result = null; if (PIT) sim.begin(0); else { sim.again(); sim.begin(kind, demo ? DEMO : 0); flow = self.flow = sim.flow; } camK = 0; sync(0); ui.steps(null); ui.say(''); ui.hint(''); ui.mode('none'); H.sk.style.display = 'none'; if (ped) ped.show(false);
  };
  this.start = function () {
    if (st !== 'intro') return; if (PIT && !demo) { st = 'ask'; stT = 0; ui.mode('none'); document.getElementById('title').classList.remove('on'); var p = QS.slice(), i; quiz = []; for (i = 0; i < 2; i++) quiz.push(p.splice(X.random() * p.length | 0, 1)[0]); quiz.splice(X.random() * 3 | 0, 0, YES); ui.toast('밀기 전에, 밀어도 되는 때인지부터 정해요'); question(); return; }
    begin(demo ? DEMO : 0);
  };
  this.skip = function () { if (st === 'intro') self.start(); }; this.showDemo = function (v) { demo = !!v; };
  function done() {   // 한 번 끝
    st = 'after'; stT = 0; button(''); ui.hint(''); var r = sim.rec, bad = r.list.filter(function (q) { return !q[1]; })[0]; res.push({ n: n, pass: r.pass, list: r.list, rec: r, name: STEP[n] }); ui.toast(r.pass ? (PIT ? '잘했어요. 뒤차들이 맡아요' : kind === 'run' ? '도착했어요' : '안전하게 지나왔어요') : bad[2] || bad[0]); if (!r.pass) ui.flash();
    setT(PIT ? 3600 : 2600, function () { if (demo) return finish(); if (n + 1 < N) ui.fade(function () { begin(n + 1); }); else finish(); });
  }
  function finish() {
    st = 'end'; stT = 0; target = null; ui.hint(''); ui.action(''); ui.steps(null); ui.mode('none'); H.sk.style.display = 'none'; var i, L2 = [], ok, star, msg, note;
    if (demo) { seen(); demo = false; self.result = { demo: true, pass: res.every(function (q) { return q.pass; }) }; ui.end({ list: res[0].list.map(function (q) { return [q[0], q[1]]; }), title: '시범 끝', msg: '이번에는 직접 운전해 볼 차례예요.', again: '직접 하기', note: PIT ? LAW : '' }, 500); return; }
    if (PIT) { ok = res.filter(function (q) { return q.pass; }).length; res.forEach(function (q) { var b = q.list.filter(function (w) { return !w[1]; })[0]; L2.push([q.name + (b ? ' · ' + b[2] : ''), q.pass]); }); var gd = asked.every(Boolean); L2.unshift(['밀어도 되는 때인지 정하기', gd]); star = ok >= 4 && gd ? 3 : ok >= 3 ? 2 : 1; msg = '다섯 번 가운데 ' + ok + '번 성공했어요. ' + (ok >= 4 ? '네 번이면 합격이에요.' : '네 번 성공하면 합격이에요.'); note = LAW + ' 합격 기준은 미국 샌버너디노 보안관실의 80%예요.'; }
    else {
      var by = {}, od = []; res.forEach(function (q) { q.list.forEach(function (w) { if (!by[w[0]]) { by[w[0]] = [w[0], true, '']; od.push(w[0]); } if (!w[1] && by[w[0]][1]) { by[w[0]][1] = false; by[w[0]][2] = (N > 1 ? q.name + ': ' : '') + w[2]; } }); }); L2 = od.map(function (k) { var w = by[k]; return [w[1] ? w[0] : w[0] + ' · ' + w[2], w[1]]; }); var bad = L2.filter(function (w) { return !w[1]; }).length; star = bad === 0 ? 3 : bad <= 2 ? 2 : 1; var sec = res.reduce(function (a, q) { return a + (q.rec.tJ || 0); }, 0) / res.length; msg = bad ? '붉은 줄만 다시 해 보면 별 셋이에요.' : (kind === 'run' ? '신고를 받고 ' + X.round(res[0].rec.time) + '초 만에 도착했어요. 교차로를 확인하는 데 쓴 시간은 ' + X.round(sec) + '초예요.' : '교차로를 확인하며 지나는 데 ' + X.round(sec) + '초 걸렸어요. 그만큼이면 모두 안전해요.'); note = ROAD;
    }
    self.result = { star: star, res: res, asked: asked }; if (star > TG.save.get('real_best_drill_' + kind, 0)) TG.save.set('real_best_drill_' + kind, star); ui.end({ list: L2, star: star, title: NAME + ' 연습 끝', msg: msg, again: '다시 하기', note: note }, 700);
  }
  var LAW = '훈련장 연습이에요. 피트를 허용하는 우리 공개 규정은 찾지 못했어요. 미국 경찰의 공개 교육자료(로스앤젤레스·새크라멘토·샌버너디노)를 따랐어요.', ROAD = '우리 법은 긴급할 때 멈추지 않을 수 있게 하지만, 교통안전에 특히 주의하라고 해요. 확인하는 방법은 미국 로스앤젤레스 경찰과 보안관실 교육자료를 따랐어요. 차로마다 0.8초 보기와 차 대수, 신호는 게임 값이에요.';

  // ───── 안내 글 ─────
  var SAY = { unseen: '보지 않은 차로에 들어갔어요', car: '차가 오는 차로에 들어갔어요', hid: '가려서 안 보이는 차로에 들어갔어요', near: '다른 차와 아주 가까웠어요', brake: '다른 차가 급히 섰어요', hit: '닿았어요', right: '비켜 준 차의 오른쪽으로 지나갔어요', ped: '사람과 아주 가까웠어요' };
  if (!PIT) sim.say = function (k) { if (st !== 'drive' || last[k] && t - last[k] < 4) return; last[k] = t; ui.toast(SAY[k]); ui.flash(); ui.sound(k === 'near' || k === 'brake' ? 'horn' : 'cone'); };
  var NTH = ['첫', '두', '세', '네', '다섯', '여섯', '일곱'];
  function guide() {
    var s = sim.s, h = '', me = sim.me; target = null; if (H.lk[1]) { H.lk[1].classList.remove('hot'); H.lk[-1].classList.remove('hot'); }
    if (PIT) {
      var z = sim.sus, sd = s.side < 0 ? '왼쪽' : '오른쪽', c = P.world(z, -z.len / 2 + 0.45, -s.side * z.wid / 2); if (/close|ready/.test(s.ph)) target = { x: c[0], y: 1.0, z: c[1] };
      if (s.ph === 'call') { h = '무전으로 승인부터 받아요'; button('승인 요청하기', function () { button(''); sim.approve(); ui.sound('radio'); ui.toast('“승인. 2호차와 3호차가 뒤를 맡습니다”'); }); }
      else if (s.ph === 'close') h = s.place && !s.same ? '앞차와 빠르기를 맞춰요' : s.ov < -1.5 ? '앞차 ' + sd + ' 뒤로 다가가요' : s.ov < 0.35 ? '조금만 더 앞으로. 바닥 칸에 맞춰요' : s.ov > 1.75 ? '너무 앞이에요. 조금 물러나요' : s.gap > 1.15 ? '앞차 옆으로 조금 붙어요' : '좋아요. 그대로 나란히';
      else if (s.ph === 'ready') h = '핸들을 앞차 쪽으로 부드럽게 꺾어요'; else if (s.ph === 'push') h = '닿은 채로 부드럽게 밀어요'; else if (s.ph === 'clear') h = '돌기 시작했어요. 핸들을 펴고 앞으로 지나가요'; else if (s.ph === 'stop') { h = '중단! 멈춤을 밟고 물러나요'; if (!last.stop) { last.stop = 1; ui.sound('whistle2'); ui.flash(); ui.toast('무전: “중단, 길에 사람이 들어왔습니다”'); } }
      if (s.ph !== 'call') { if (btn) button(''); } ui.hint(h); return;
    }
    var J = sim.J(), f = sim.front(), d = J.stop - f, q = s.lanes[s.next], red = kind === 'run' || n < 2;
    if (s.ph === 'call') { h = kind === 'run' ? '코드 1, 교통사고예요. 다친 사람이 있어요' : '코드 0 신고예요. 교차로를 지나야 해요'; button('경광등·사이렌 켜기', function () { button(''); sim.siren(); ui.sound('radio'); }); } else if (btn && s.ph !== 'arrive') button('');
    if (s.ph === 'near') {
      if (kind === 'run' && d > 52) { var w = s.who; h = w && w.person ? '사람이 뛰어나왔어요. 멈춰요' : w && w.act === 'freeze' && w.yes && s.ahead < 50 ? '앞차가 놀라서 섰어요. 왼쪽으로 지나가요' : w && s.ahead < s.stopD ? '너무 가까워요. 발을 떼요' : f > -208 && f < -140 ? '버스 앞이 안 보여요. 미리 늦춰요' : f < -285 ? '앞차가 비켜 주면 왼쪽으로 지나가요' : '파란 선 안에 아무것도 없게 달려요'; }
      else if (d > 46) h = red ? '앞은 빨간불이에요. 멈출 준비를 해요' : '녹색불이에요. 그래도 늦추며 살펴요';
      else if (d > 1.2 && red && !sim.rec.atLine && s.kmh > 9) h = '정지선에서 멈출 만큼 늦춰요';
      else if (q) { h = q.st === 2 ? '차가 와요. 서거나 지나갈 때까지 기다려요' : q.st === 3 ? '버스에 가렸어요. 조금씩 나가며 봐요' : q.st === 1 ? NTH[s.next] + ' 번째 차로가 비었어요. 천천히 지나가요' : (q.from < 0 ? '왼쪽' : '오른쪽') + '을 봐요. ' + NTH[s.next] + ' 번째 차로예요'; if (q.st !== 1) H.lk[q.from].classList.add('hot'); }
      else h = '다 확인했어요. 이제 가요';
    } else if (s.ph === 'scene') { h = s.park ? '좋아요. 여기에 세워요' : '사고차 뒤 파란 칸에 세워 뒤차를 막아요'; target = { x: 14.85, y: 1.2, z: -94 }; } else if (s.ph === 'arrive') { h = '도착했어요. 무전으로 알려요'; button('도착 무전하기', function () { button(''); ui.sound('radio'); ui.toast('“현장 도착. 뒤를 막고 다친 사람부터 봅니다”'); sim.arrive(); }); }
    ui.hint(h);
  }
  function dash() {
    var s = sim.s, k = X.round(s.kmh || 0), i; if (!PIT) { var aw = kind === 'run' && /scene|arrive|halt/.test(s.ph) && s.next >= s.lanes.length; if (last.aw !== aw) { last.aw = aw; document.body.classList.toggle('past', aw); } } if (last.k !== k) { last.k = k; H.spd.textContent = k; H.chip.className = 'chip' + (PIT && k > 56 ? ' warn' : ''); }
    if (H.ln) { var J = sim.J(), c = s.lanes.map(function (l) { return l.done ? 4 : l.st; }).join(''), v = sim.front() > J.stop - 60 && s.next < c.length; H.ln.style.display = v ? '' : 'none'; if (c !== last.c) { last.c = c; var o = ''; for (i = 0; i < c.length; i++) o += (i && s.lanes[i].from !== s.lanes[i - 1].from ? '<i class="md"></i>' : '') + '<i class="s' + c[i] + '"></i>'; H.ln.innerHTML = o; } }
    if (H.wh) { var tn = -s.turn, a = X.round(X.abs(tn) * 20) / 20; H.wh.querySelector('g').setAttribute('transform', 'rotate(' + (tn * 360).toFixed(0) + ')'); var tx = a < 0.06 ? '핸들 똑바로' : '핸들 ' + (a < 0.19 ? '조금' : a < 0.31 ? '1/4 바퀴' : a < 0.42 ? '1/3 바퀴' : a < 0.54 ? '1/2 바퀴' : '너무 많이'); if (last.tx !== tx) { last.tx = tx; H.wh.lastChild.textContent = tx; H.wh.className = 'chip' + (a >= 0.54 ? ' warn' : ''); } }
  }

  // ───── 그리는 차에 옮기기 ─────
  function copy(q, m, dt) { var v = P.fwd(m); q.x = m.x; q.z = m.z; q.h = m.h; q.steer = m.steer; q.spin = m.spin || 0; q.v = v; q.brake = m.brake; var k = X.min(1, dt * 5 || 1); q.pitch += (cl(-(m.lock ? -7 : m.ax) * 0.0052, -0.022, 0.034) * (X.abs(v) > 0.1 ? 1 : 0) - q.pitch) * k; q.roll += (cl(-m.w * X.hypot(m.vx, m.vz) * 0.0065, -0.045, 0.045) - q.roll) * k; }
  function sync(dt) {
    copy(car1, sim.me, dt); car1.bar_on = PIT ? true : sim.s.siren; car1.hazard = sim.s.ph === 'arrive' || (kind === 'run' && st === 'after'); if (PIT) { sus.v = P.fwd(sim.sus); copy(sus, sim.sus, dt); sus.brake = sim.sus.brake ? 1 : 0; sus.fx = X.sin(sus.h); sus.fz = X.cos(sus.h); if (!dt || st === 'drive' || st === 'after') follow(dt); }
    if (ped && !PIT) { var p = sim.ped; if (kind === 'run') { ped.show(p.on); ped.x = p.x; ped.z = p.z; ped.h = p.h; ped.v = p.v; ped.y = p.x > 16.95 ? 0.15 : 0; ped.set(p.sc ? 'worry' : 'idle'); } }
  }
  var sus = { type: 'sedan', hue: 0.1, w: { ramp: false }, len: 4.65, wid: 1.82, wb: 2.88, spin: 0, steer: 0, pitch: 0, roll: 0, y: 0, v: 0, ind: 0, brake: 0, fx: 1, fz: 0, _col: new T3.Color(0xc9ced3).convertSRGBToLinear() };
  // 2·3호차: 30~45m 뒤를 따라오다가, 앞차가 서면 앞을 비스듬히 막는다(닿지 않는다)
  function follow(dt) {
    var z = sim.sus, s = sim.s, end = /clear|halt/.test(s.ph) && sim.rec.hit && sim.rec.yaw > 40; [[car2, -33, -1.9, 0.34], [car3, -43, 2.1, -0.34]].forEach(function (e) { var q = e[0]; if (!dt) { q.x = sim.me.x - (q === car2 ? 13 : 23); q.z = e[2]; q.h = HP; q.v = 11; q.st = 0; return; }
      var tx = end ? z.x - 8.2 : X.min(z.x + e[1], sim.me.x - (q === car2 ? 13 : 23)), tz = end ? z.z + e[2] : e[2], d = tx - q.x, tv = end ? X.min(13, X.sqrt(2 * 2.6 * X.max(0, d))) : cl(P.fwd(z) + d * 0.5, 0, 19), a = cl((tv - q.v) * 2.5, -5, 3); if (s.ph === 'stop') { a = -4; } q.v = X.max(0, q.v + a * dt); if (end && d < 0.25) q.v = 0; var w = HP + (end ? e[3] * sm(1 - d / 9) : 0) - cl((tz - q.z) * 0.12, -0.2, 0.2) * (q.v > 0.5 ? 1 : 0) * (end && d < 9 ? 0 : 1); q.steer = cl(wrap(w - q.h) * 1.6, -0.4, 0.4); if (q.v > 0.05) q.h += cl(wrap(w - q.h), -0.9 * dt, 0.9 * dt); q.x += X.sin(q.h) * q.v * dt; q.z += X.cos(q.h) * q.v * dt; q.spin += q.v * dt; q.brake = a < -0.7 || q.v < 0.05; q.bar_on = true; });
  }

  // ───── 여는 차례 ─────
  this.open = function () {
    return [function () { if (PIT) L.bake(200, 120, 0); else L.bake(150, 0, 0); }, function () { RC = new TG.RealCars(L, 96); self.RC = RC; car1 = RC.patrol('ioniq'); if (PIT) { car2 = RC.patrol('sonata'); car3 = RC.patrol('ioniq'); } marks(); },
      function () { PP = new TG.RealPeople(L); self.PP = PP; if (kind === 'run') { ped = PP.make('civilian', { shirt: 0xe0a13a, pants: 0x3a4a63, female: true, ph: 0.1 }); ped.show(false); [[18.9, -113, { shirt: 0x5f7f6a, pants: 0x2b3140, ph: 0.7 }, 'phone'], [19.3, -117.6, { shirt: 0xdfe5ea, pants: 0x23262c, female: true, ph: 0.3 }, 'worry']].forEach(function (e) { var p = PP.make('civilian', e[2]); p.x = e[0] + 1.9; p.z = e[1]; p.y = stage.floorAt(p.x, p.z); p.h = -HP; p.set(e[3]); p.show(true); crew.push(p); }); } if (PIT) { for (var i = 0; i < 31; i++) [-1, 1].forEach(function (s) { PP.cones.push({ x: i * 20, y: 0, z: s * 13.4, h: i * 1.3 }); }); var c = PP.make('officer', { model: 'officer' }); c.x = 20; c.z = 16.5; c.h = X.PI + 0.6; c.set('radio'); c.show(true); crew.push(c); } },
      function () { if (!PIT) sim.warm(); }, function () { self.reset(); }];
  };

  // ───── 카메라 ─────
  var CP = new T3.Vector3(0, 20, 40), CL = new T3.Vector3(), camK = 0, V = new T3.Vector3(), Q = new T3.Vector3(), ly = 0; this.camPos = CP;
  function lerp3(o, v, k) { o.x += (v.x - o.x) * k; o.y += (v.y - o.y) * k; o.z += (v.z - o.z) * k; }
  function camera(dt) {
    var por = cam.aspect < 0.8, fov, k = 1 - X.exp(-dt * 9), m = sim.me, s = sim.s, v = X.abs(P.fwd(m)); if (camK < 0.01) k = 1; camK = X.min(1, camK + dt);
    if (st === 'intro' || st === 'ask') { var u = sm(stT / 9), bx = PIT ? [m.x, m.z] : [m.x, m.z], y0 = m.h; var a = y0 + (PIT ? 2.75 - u * 0.5 : 2.5 - u * 1.5), R = (PIT ? 13 : 15) - 4 * u; V.set(bx[0] - X.sin(a) * R, 5.4 - 2.6 * u, bx[1] - X.cos(a) * R); Q.set(bx[0] + X.sin(y0) * (PIT ? -4 : 3), 0.9, bx[1] + X.cos(y0) * (PIT ? -4 : 3)); if (st === 'ask') { V.set(m.x - 11, 4.2, m.z - 7); Q.set(m.x + 16, 0.6, 0); } CP.copy(V); CL.copy(Q); fov = por ? 66 : 48; }
    else if (self.top) { V.set(m.x - X.sin(m.h) * 16, 34, m.z - X.cos(m.h) * 16); Q.set(m.x + X.sin(m.h) * 12, 0, m.z + X.cos(m.h) * 12); lerp3(CP, V, k * 0.6); lerp3(CL, Q, k * 0.6); fov = por ? 62 : 50; }
    else if (PIT) {
      var z = sim.sus, mid = /push|clear|halt/.test(s.ph) && sim.rec.hit, near = cl(1 - (X.hypot(z.x - m.x, z.z - m.z) - 5) / 14, 0, 1), hh = mid ? HP : m.h * 0.5 + HP * 0.5, y = hh + I.yaw, D = (por ? 10.5 : 8.6) + (mid ? 3.5 : 0), px = mid ? m.x * 0.35 + z.x * 0.65 : m.x, pz = mid ? m.z * 0.35 + z.z * 0.65 : m.z * 0.72 + z.z * 0.28; V.set(px - X.sin(y) * D, (por ? 4.6 : 3.7) + near * 0.5 + (mid ? 1.6 : 0) + I.pit * 3, pz - X.cos(y) * D + s.side * (mid ? 1.2 : 1.0)); Q.set(px + X.sin(y) * 6, 0.5, pz + X.cos(y) * 6 - s.side * 0.3); if (st === 'after' && sim.rec.hit && stT > 0.5) { V.set(z.x + 9.5, por ? 6.6 : 5.2, z.z + s.side * (por ? 6 : 8.5)); Q.set(z.x - 4.5, 0.4, z.z); k = 1 - X.exp(-dt * 2.2); mid = false; } lerp3(CP, V, mid ? 1 - X.exp(-dt * 5) : k); lerp3(CL, Q, mid ? 1 - X.exp(-dt * 6) : k); fov = (por ? 64 : 50) + v * 0.3; }
    else {
      var lk = (demo ? A.look : I.look) * (st === 'drive' ? 1 : 0); ly += (-lk * 1.12 - ly) * (1 - X.exp(-dt * 8)); var al = X.abs(ly) / 1.12, y2 = m.h + ly + I.yaw, D2 = (por ? 9.2 : 7.4) * (1 - al) + (por ? 3.4 : 2.9) * al, jn = s.ph === 'near' && sim.front() > sim.J().stop - 12 ? 1 : 0; lift += (jn - lift) * X.min(1, dt * 2.5); V.set(m.x - X.sin(y2) * D2, 2.7 + (1 - al) * (por ? 2.0 : 1.3) + al * (por ? 0.95 : 0.35) + I.pit * 3, m.z - X.cos(y2) * D2); Q.set(m.x + X.sin(y2) * (8 + al * 10), 1.0, m.z + X.cos(y2) * (8 + al * 10)); k = 1 - X.exp(-dt * (al > 0.03 ? 16 : 11)); if (camK <= dt) k = 1; lerp3(CP, V, k); lerp3(CL, Q, k); fov = (por ? 68 : 54) + v * 0.35 + al * 6;
    }
    if (!I.drag) { I.yaw *= X.exp(-dt * 1.2); I.pit *= X.exp(-dt * 0.8); } cam.position.copy(CP); cam.lookAt(CL); if (X.abs(cam.fov - fov) > 0.02) { cam.fov += (fov - cam.fov) * (st === 'intro' ? 1 : X.min(1, dt * 4)); cam.updateProjectionMatrix(); }
  } var lift = 0;

  // ───── 한 장면 ─────
  this.step = function (dt) {
    t += dt; stT += dt; var i; if (st === 'intro' && stT > 14 && !ui.instant) self.start(); for (i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { var f = timers.splice(i, 1)[0].fn; f(); } }
    var s = sim.s; if (st === 'drive') {
      guide(); if (demo) { sim.auto(A); if (btn) { btn.t += dt; if (btn.t > 1.3) { btn.t = -9; self.act(); } } } press(); slow += ((PIT && /push|clear/.test(s.ph) && sim.rec.yaw > 8 && sim.rec.yaw < 150 ? 0.5 : 1) - slow) * X.min(1, dt * 6); var hb = PIT && sim.rec.hits; if (demo) { acc += dt * slow; while (acc >= 1 / 60 && sim.s.ph !== 'halt') { acc -= 1 / 60; sim.auto(A); sim.step(1 / 60, A); } } else sim.step(dt * slow, I); if (PIT && !hb && sim.rec.hits) ui.sound('cone'); dash(); if (sim.s.ph === 'halt') done();
    } else if (st === 'after') { A.x = A.gas = A.look = 0; A.brk = 1; if (!(sim.rec.hit && !PIT)) sim.step(dt, A); else { flow.step(dt); } if (PIT && sim.rec.hit && sim.rec.past) { } }
    else if (!PIT && st !== 'end') flow.step(dt); else if (!PIT) flow.step(dt);
    if (st !== 'intro' || t < 0.1) sync(dt * slow); paint(); camera(dt); car1.sync(t); if (car2) { car2.sync(t + 0.21); car3.sync(t + 0.37); } PP.update(dt, t, cam); PP.drawCones([], [], t); if (ui.sig && !PIT) ui.sig(flow.sig, flow); if (ui.siren) ui.siren(st === 'drive' && (PIT || s.siren));
    stage.signal(flow.sig, t); stage.cull(cam); L.focus(car1.x + X.sin(car1.h) * 12, car1.z + X.cos(car1.h) * 12); RC.update(PIT ? [sus] : flow.cars.concat(sim.solo), cam); self.target = target;
  };
  this.state = function () { return { st: st, t: t, n: n, ph: sim.s.ph, placed: 0, hearts: 3, car1: car1, car2: car2, car3: car3, me: car1, sus: PIT ? sus : null, ask: ask, btn: btn, demo: demo, res: res, rec: sim.rec, s: sim.s }; }; this.setYaw = function () { };
};
