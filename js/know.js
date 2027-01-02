/* 📒 현장 수첩(v0.10.230) — 한 현장에서 배운 것을 다른 현장에서 다시 쓰게 한다. 소유자 2027-01-02 「게임 시뮬레이션에 재미 흥미 보람 지식 경험을 쌓을수 있게 해줘」.
   지식: 설명을 먼저 읽히지 않는다. 그 순간에 장면을 멈추고 두 가지에서 고른 다음, 그러면 어떻게 되는지와 까닭을 한 줄로 보여 준다.
   경험: 고른 결과가 기기에 남는다(tg_know). 놓친 것은 다음 판에서 먼저 다시 나오고, 배운 것은 **다른 현장에서 다른 말로** 다시 묻는다. 세 번째는 까닭을 묻는다.
   근거: 여기 적은 말은 쉬운 말로 푼 것이고, 원문은 ref 가 가리키는 data/laws.json 문장이다(수첩의 「근거 보기」가 그대로 보여 준다). 법 수치·조문은 이 파일에 적지 않는다.
   진급 점수(tg_rank) · 무사히 보낸 차(tg_heart) · 위반 오답 노트(tg_wrong)와 겹치지 않는다: 이것은 「순서와 자리」만 다룬다. */
TG.Know = (function () {
  var WHERE = { west: '이수교차로 쪽', north: '반포대교 쪽', store: '백화점 앞', terminal: '고속터미널사거리', highway: '고속도로 사고', night: '고속도로 밤 사고', chase: '추격과 검거', cross: '교차로 통과 연습', run: '신속출동 연습', way: '길을 열어라', crash: '출근하기 교통사고', broken: '출근하기 고장차', enf: '출근하기 단속' };
  var LINK = { west: 'real.html', north: 'real.html?site=north', store: 'real.html?site=store', terminal: 'real.html?site=terminal', highway: 'real.html?site=highway', night: 'real.html?site=highway&t=night', chase: 'real.html?site=chase', cross: 'real.html?site=drive&d=cross', run: 'real.html?site=drive&d=run', way: 'run.html', crash: 'index.html?auto=learn', broken: 'index.html?auto=learn', enf: 'index.html?auto=learn' };
  // q: 현장마다 [물음, 맞는 것, 아닌 것, 아닌 것을 고르면 벌어지는 일] · y: 맞힌 뒤 까닭 · w: 세 번째에 묻는 까닭 [맞는 것, 아닌 것]
  var P = [
    { id: 'first', n: '차가 오는 쪽부터 놓기', ref: ['incidentScene.msgs.cone', 'show.rear.steps.0.text.0'], y: '먼저 놓은 라바콘이 뒤차를 늦춰 줘요. 그동안 나는 안전하게 놓아요.', w: ['먼저 놓은 것이 나를 지켜 줘서', '라바콘을 덜 쓰려고'], at: 'cone', q: {
      west: ['라바콘을 어디부터 놓을까요?', '차가 오는 먼 쪽부터', '정지선 바로 앞부터', '앞만 막으면 놓는 동안 뒤가 비어 있어요. 차가 그대로 와요.'],
      north: ['두 줄로 길을 좁힐 거예요. 어디부터 놓을까요?', '차가 오는 쪽 첫 자리부터', '교차로에 가까운 자리부터', '차들이 미리 늦추지 못해요. 바로 옆을 빠르게 지나가요.'],
      store: ['차들이 계속 들어와요. 첫 라바콘은 어디일까요?', '차가 오는 먼 쪽', '백화점 입구 바로 앞', '입구 앞만 막으면 그 앞에서 차들이 엉켜요.'],
      terminal: ['좌회전 차로를 막을 거예요. 어느 쪽부터일까요?', '차가 오는 먼 쪽부터', '사거리에 가까운 쪽부터', '이미 들어온 차는 나갈 데가 없어요. 사거리에 갇혀요.'],
      highway: ['차들이 아주 빨라요. 라바콘을 어디부터 놓을까요?', '맨 뒤, 차가 오는 쪽부터', '사고 차 바로 뒤부터', '내 등 뒤가 비어 있어요. 빠른 차가 그대로 와요.'],
      night: ['밤이라 늦게 보여요. 첫 라바콘은 어디에 놓을까요?', '맨 뒤, 차가 오는 쪽', '사고 차 바로 뒤', '뒤차가 너무 늦게 알아채요.'] } },
    { id: 'room', n: '빠지는 만큼만 들여보내기', ref: ['show.junction.steps.0.text.0', 'show.junction.steps.4.text.0'], y: '교차로 안을 비워 두면 옆길 차들도 지나갈 수 있어요.', w: ['갇힌 차가 옆길까지 막아서', '초록불에는 서야 해서'], at: 'room', q: {
      west: ['내 쪽은 초록불, 건너편은 꽉 찼어요. 어떻게 할까요?', '세워서 기다리게 한다', '초록불이니까 보낸다', '교차로 한가운데에 갇혀요. 옆길 차도 못 가요.'],
      north: ['좌회전 신호가 켜졌는데 나갈 길이 찼어요.', '자리가 날 때까지 세운다', '한 대라도 더 보낸다', '돌다가 가운데에 서요. 반대편까지 막혀요.'],
      store: ['앞 사거리에 차가 꽉 찼어요. 이쪽 차는 어떻게 할까요?', '빠질 때까지 세워 둔다', '얼른 밀어 넣는다', '사거리 안에 차가 쌓여요. 우회전 차도 못 나가요.'],
      terminal: ['건너편이 찼어요. 뒤차가 빵빵거려요.', '그래도 세운다', '빵빵거리니까 보낸다', '한 대가 갇히면 사거리 전체가 서요.'] } },
    { id: 'up', n: '막힌 곳보다 앞에서 먼저 줄이기', ref: ['show.junction.steps.7.text.0'], y: '꽉 찬 다음에 막으면 이미 늦어요. 들어오기 전에 줄여요.', w: ['꽉 찬 뒤에는 늦어서', '앞쪽 길이 더 넓어서'], at: 'drive', q: {
      terminal: ['사거리가 꽉 찼어요. 어디에서 막을까요?', '사거리로 들어오기 전', '차가 엉킨 사거리 한가운데', '가운데에서는 차를 뺄 데가 없어요.'],
      north: ['좌회전 차가 몰려요. 어디를 손볼까요?', '들어오는 차로를 살짝 좁힌다', '교차로 안에 라바콘을 놓는다', '교차로 안에 놓으면 모두가 막혀요.'],
      west: ['꼬리를 무는 차가 많아요. 어디를 막을까요?', '정지선보다 앞에서 미리', '교차로 안에서', '교차로 안에는 라바콘을 놓지 않아요. 지나갈 자리가 없어져요.'] } },
    { id: 'out', n: '사람부터 길 밖으로', ref: ['show.rear.steps.7.text.0'], y: '뒤에서 또 부딪혀도 사람은 무사해요.', w: ['또 부딪혀도 사람은 안 다치게', '차를 빨리 팔 수 있어서'], at: 'scene', q: {
      highway: ['막 도착했어요. 무엇부터 할까요?', '두 운전자를 가드레일 밖으로', '사고 차부터 살핀다', '차를 보는 사이에도 뒤에서 차가 와요. 차 옆이 가장 위험해요.'],
      night: ['깜깜한 길에 두 사람이 서 있어요. 먼저 할 일은?', '가드레일 밖으로 모신다', '어디가 부서졌는지 묻는다', '뒤차에는 서 있는 사람이 거의 안 보여요.'],
      broken: ['차가 고장 나서 섰어요. 운전자는 어디에 있을까요?', '차도 밖으로 나간다', '차 안에서 기다린다', '뒤차가 부딪히면 차 안도 위험해요.'] } },
    { id: 'move', n: '확인했으면 바로 옮기기', ref: ['incidentScene.order.rule', 'show.crash.steps.2.text.0'], y: '길이 열리고, 또 부딪힐 일도 줄어요.', w: ['서 있는 차가 또 사고를 불러서', '사진이 잘 나와서'], at: 'car', q: {
      highway: ['사고 차가 길을 막고 있어요. 언제 옮길까요?', '블랙박스와 사진만 챙기고 바로', '견인차가 올 때까지 그대로', '그대로 두면 뒤차가 또 부딪힐 수 있어요.'],
      night: ['보험사가 올 때까지 두자고 해요. 어떻게 할까요?', '사진을 남기고 바로 옮겨 본다', '보험사를 기다린다', '밤에는 서 있는 차를 못 보고 달려와요.'],
      crash: ['두 차가 살짝 부딪혔어요. 먼저 확인할 것은?', '블랙박스가 있는지', '누구 잘못인지', '잘잘못은 나중에도 가릴 수 있어요. 길 위에 오래 있으면 위험해요.'] } },
    { id: 'cant', n: '못 옮길 때만 라바콘', ref: ['show.crash.steps.3.field', 'incidentScene.order.cant.0'], y: '못 움직이면 그 자리를 막아서 지켜요.', w: ['옮기는 것이 먼저라서', '라바콘이 무거워서'], at: 'stuck', q: {
      highway: ['앞바퀴가 꺾여 안 굴러가요. 이제 어떻게 할까요?', '라바콘으로 뒤를 막는다', '계속 밀어 본다', '미는 동안 사람이 길 위에 서 있어요.'],
      night: ['못 움직이는 차예요. 견인차는 아직 멀어요.', '뒤를 막고 기다린다', '비상등만 켜고 기다린다', '비상등만으로는 빠른 차를 못 늦춰요.'] } },
    { id: 'shield', n: '순찰차를 방패로', ref: ['incidentScene.shield.how', 'incidentScene.shield.dont'], y: '순찰차가 뒤를 막아 주고, 멀리서도 잘 보여요.', w: ['뒤에서 오는 차를 막아 줘서', '빨리 떠나기 편해서'], at: 'drive', q: {
      highway: ['사고 차가 보여요. 순찰차를 어디에 세울까요?', '사고 차 뒤에 비스듬히', '사고 차 앞에 나란히', '뒤가 비어 있어요. 다음 차가 사고 차로 바로 와요.'],
      night: ['어두운 고속도로예요. 순찰차는 어디가 좋을까요?', '사고 차 뒤, 불을 모두 켜고', '가드레일에 바짝 붙여서', '가장자리에 붙으면 뒤차가 못 알아봐요.'],
      crash: ['사고 현장에 다 왔어요. 순찰차는 어디에 세울까요?', '사고 차 뒤에 비스듬히', '사고 차 앞에', '뒤에서 오는 차를 막아 줄 것이 없어요.'] } },
    { id: 'two', n: '한 차로 사고면 두 차로', ref: ['incidentScene.twoLane.rule', 'incidentScene.twoLane.why'], y: '바로 옆까지 비워야 차들이 속도를 줄여요.', w: ['옆 차로 차들도 늦추게 하려고', '라바콘이 남아서'], at: 'lanes', q: {
      highway: ['사고는 한 차로에서 났어요. 몇 차로를 막을까요?', '옆 차로까지 두 차로', '사고 난 차로만', '바로 옆으로 빠른 차가 스쳐 가요.'],
      night: ['4차로를 다 막았어요. 이걸로 충분할까요?', '3차로도 막는다', '4차로면 충분하다', '일하는 사람 바로 옆을 빠르게 지나가요.'] } },
    { id: 'flare', n: '어두우면 불꽃부터', ref: ['incidentScene.flare.when'], y: '불꽃은 아주 멀리서도 보여요. 뒤차가 미리 늦춰요.', w: ['멀리서도 보이게 하려고', '손을 따뜻하게 하려고'], at: 'flare', q: {
      night: ['깜깜해서 라바콘이 잘 안 보여요. 무엇을 더할까요?', '라바콘보다 더 뒤에 불꽃신호기', '라바콘을 더 촘촘히', '어두우면 촘촘해도 늦게 보여요.'] } },
    { id: 'paper', n: '확인은 안전한 곳에서', ref: ['incidentScene.order.rule', 'show.crash.steps.4.note'], y: '이야기에 집중해도 위험하지 않은 자리예요.', w: ['이야기하는 동안에도 안전하게', '글씨가 잘 보여서'], at: 'papers', q: {
      highway: ['면허증과 보험은 어디에서 확인할까요?', '가드레일 밖에서', '사고 차 옆에서 바로', '서류를 보는 동안 뒤차를 못 봐요.'],
      night: ['술을 마셨는지도 확인해야 해요. 어디에서 할까요?', '가드레일 밖에서', '순찰차 불빛 앞에서', '밝아도 찻길 위예요. 뒤차가 와요.'],
      crash: ['길은 열렸어요. 면허증은 언제 확인할까요?', '안전한 곳으로 옮긴 다음', '차를 옮기기 전에', '확인하는 동안 길이 계속 막혀 있어요.'] } },
    { id: 'eye', n: '차를 등지지 않기', ref: ['incidentScene.sim.foot.basics.1', 'incidentScene.msgs.inside'], y: '보고 있으면 피할 시간이 생겨요.', w: ['피할 시간을 벌려고', '햇빛을 피하려고'], at: 'stand', q: {
      west: ['이제 길에 서요. 어느 쪽을 보고 설까요?', '차가 오는 쪽', '건너편 교차로 쪽', '등 뒤에서 오는 차를 볼 수 없어요.'],
      store: ['동료와 둘이 섰어요. 한 사람은 무엇을 할까요?', '오는 차를 계속 본다', '함께 라바콘을 옮긴다', '둘 다 땅을 보면 아무도 차를 못 봐요.'],
      highway: ['견인차를 기다려요. 어디를 보고 있을까요?', '차가 오는 쪽', '견인차가 올 쪽', '위험은 차가 오는 쪽에서 와요.'],
      enf: ['세운 차에 다가가요. 어느 쪽에 설까요?', '보도 쪽 창 옆', '차가 지나가는 쪽', '등 바로 뒤로 차가 지나가요.'] } },
    { id: 'lane', n: '빨간불은 차로마다 확인', ref: ['emergency.stopCheck.rule', 'emergency.article29.p3', 'emergency.msgs.eye'], y: '한 차가 멈춰도 옆 차로 차는 모를 수 있어요.', w: ['가려서 못 본 차가 있어서', '사이렌이 꺼져 있어서'], at: 'result', s: ['way', 'cross', 'run', 'chase'], q: {} },
    { id: 'let', n: '쫓기보다 번호와 방향', ref: ['incidentScene.sim.drive.basics.3', 'incidentScene.sim.drive.cards.0.a'], y: '멀어져도 무전이 먼저 닿아요. 시민이 안 다쳐요.', w: ['쫓다가 시민이 다칠 수 있어서', '순찰차가 느려서'], at: 'result', s: ['chase'], q: {} },
    { id: 'why', n: '왜 세웠는지 먼저 말하기', ref: ['netdemo.enforce.steps.7.tbook.0'], y: '까닭을 알면 운전자도 마음을 놓고 들어요.', w: ['까닭을 알아야 믿고 들어서', '빨리 끝내려고'], at: 'result', s: ['enf'], q: {} }
  ];
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function load() { var k = TG.save.get('know', null) || {}; k.p = k.p || {}; k.v = k.v || {}; return k; }
  function one(k, id) { return k.p[id] = k.p[id] || { lv: 0, due: 0, s: {} }; }
  function visit(site) { var k = load(); k.v[site] = (k.v[site] || 0) + 1; TG.save.set('know', k); return k.v[site]; }
  // 이번 판에서 무엇을 물을까: 놓친 것 → 다른 현장에서 배운 것 → 처음 보는 것 → 까닭 묻기. 많아야 max 개
  function plan(site, max) {
    var k = load(), L = P.filter(function (p) { return p.q[site]; }).map(function (p, i) { var o = k.p[p.id] || { lv: 0, due: 0, s: {} }, other = Object.keys(o.s).some(function (s) { return s !== site; }), w = o.due ? 0 : o.lv && !o.s[site] && other ? 1 : !o.lv ? 2 : o.lv < 3 ? 3 : 6 + Math.random(); return { p: p, w: w + i * 0.01, m: w >= 6 }; }).sort(function (a, b) { return a.w - b.w; });
    return L.filter(function (q, i) { return !q.m || i === 0; }).slice(0, max || 3).map(function (q) { return q.p; });
  }
  function mark(id, site, ok) {   // 결과 하나를 적는다 → { lv, was, from, due }
    var k = load(), o = one(k, id), was = o.lv, from = Object.keys(o.s).filter(function (s) { return s !== site; })[0] || null, r;
    if (ok) { if (!o.due || o.lv === 0) o.lv = Math.min(3, o.lv + 1); r = o.due; o.due = 0; o.s[site] = 1; } else { o.due = 1; r = 0; }
    TG.save.set('know', k); return { id: id, ok: !!ok, lv: o.lv, was: was, from: ok ? from : null, back: !!r };
  }
  // ───── 묻는 칸(두 화면이 함께 쓴다) ─────
  var el = null, now = null;
  function dom() {
    if (el) return el; var s = document.createElement('style'); s.textContent = '#kn{position:fixed;inset:0;z-index:60;display:none;align-items:flex-end;justify-content:center;background:linear-gradient(rgba(6,12,20,.10),rgba(6,12,20,.55));font-family:inherit;-webkit-user-select:none;user-select:none}#kn.on{display:flex}body.knon #hint,body.knon #toast,body.knon #act,body.knon #mind,body.knon #lesson,body.knon #tip,body.knon #notice{visibility:hidden!important}#kn>div{box-sizing:border-box;width:min(94vw,540px);margin:0 0 calc(18px + env(safe-area-inset-bottom));background:#fffdf6;color:#14202e;border-radius:22px;padding:16px 16px 16px;box-shadow:0 10px 40px rgba(0,0,0,.4);animation:kn .22s ease-out}@keyframes kn{from{transform:translateY(26px);opacity:0}}#kn small{display:block;text-align:center;font-size:13.5px;font-weight:800;color:#1d4fb8;margin:0 0 5px}#kn p{text-wrap:balance;margin:0 4px 13px;text-align:center;font-size:20px;font-weight:900;line-height:1.35;word-break:keep-all}#kn .o{display:grid;gap:9px}#kn button{display:block;width:100%;min-height:56px;border:0;border-radius:15px;padding:10px 14px;background:#e6edf8;color:#14202e;font-family:inherit;font-size:17.5px;font-weight:800;line-height:1.3;cursor:pointer;word-break:keep-all;touch-action:manipulation}#kn button.ok{background:#1f9d57;color:#fff}#kn button.no{background:#eceff3;color:#7d8896}#kn .r{margin:12px 2px 0;padding:11px 13px;border-radius:14px;font-size:16.5px;font-weight:800;line-height:1.45;background:#fdeee6;color:#8a3a12;word-break:keep-all}#kn .r.y{background:#e4f6ec;color:#12633a}#kn .r:empty{display:none}#kn button.go{margin-top:11px;background:#ffcf33;min-height:52px}@media (max-height:460px){#kn>div{width:min(88vw,720px);margin-bottom:10px;padding:10px 14px}#kn p{font-size:17px;margin-bottom:9px}#kn .o{grid-template-columns:1fr 1fr}#kn button{min-height:46px;font-size:15.5px}#kn .r{margin-top:8px;padding:8px 12px;font-size:15px}}' +
      ':is(#knx,#lessonCard,#end,#card,div) .knb{background:#eef4ff;color:#14202e;border-radius:16px;padding:13px 15px;margin:0 0 14px;text-align:left;word-break:keep-all}:is(#knx,#lessonCard,#end,#card,div) .knb>b{display:block;font-size:17px;font-weight:900}:is(#knx,#lessonCard,#end,#card,div) .knb>p{margin:9px 0 0;font-size:15px;font-weight:800;line-height:1.4;text-align:left;color:#14202e}:is(#knx,#lessonCard,#end,#card,div) .knb>p i{font-style:normal;color:#1f9d57;margin-right:5px}:is(#knx,#lessonCard,#end,#card,div) .knb>p.n i{color:#c4561a}:is(#knx,#lessonCard,#end,#card,div) .knb>p span{display:block;margin-top:2px;font-size:13.5px;font-weight:700;color:#4b5a6b}:is(#knx,#lessonCard,#end,#card,div) .knb>a{display:block;margin-top:12px;background:#1d4fb8;color:#fff;border-radius:13px;padding:12px 14px;font-size:15.5px;font-weight:800;line-height:1.35;text-decoration:none;text-align:center;text-wrap:balance}:is(#knx,#lessonCard,#end,#card,div) .knb>details{margin-top:11px;font-size:14px;font-weight:700}:is(#knx,#lessonCard,#end,#card,div) .knb summary{cursor:pointer;color:#1d4fb8;font-weight:800;padding:6px 0}:is(#knx,div,section) .knl{list-style:none;margin:6px 0 0;padding:0}:is(#knx,div,section) .knl li{padding:9px 0;border-top:1px solid rgba(20,32,46,.12);font-size:14.5px;line-height:1.4;font-weight:800}:is(#knx,div,section) .knl li.z{opacity:.55}:is(#knx,div,section) .knl li em{float:right;font-style:normal;color:#f2b200;letter-spacing:1px}:is(#knx,div,section) .knl li span{display:block;font-size:13px;font-weight:600;color:#4b5a6b}:is(#knx,div,section) .knl li q{display:block;quotes:none;margin-top:5px;padding:7px 9px;border-radius:9px;background:rgba(29,79,184,.08);font-size:13px;font-weight:600;color:#33445a}:is(#knx,#lessonCard,#end,#card,div) .knb button.kr{margin:8px 0 0;border:0;background:none;color:#1d4fb8;font-family:inherit;font-size:13.5px;font-weight:800;text-decoration:underline;cursor:pointer;padding:8px 0}#lessonCard.end{max-height:88vh;overflow-y:auto;box-sizing:border-box;pointer-events:auto}#lessonCard .knb>p,#card .knb>p,#end .knb>p{opacity:1;padding:0;border:0;max-width:none}'; document.head.appendChild(s);
    el = document.createElement('div'); el.id = 'kn'; el.innerHTML = '<div></div>'; document.body.appendChild(el);
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (n) { el.addEventListener(n, function (e) { e.stopPropagation(); var b = n === 'click' && e.target.closest && e.target.closest('button'); if (b) pick(b.dataset.i); }); });
    window.addEventListener('keydown', function (e) { if (!now) return; e.stopImmediatePropagation(); if (e.key === '1' || e.key === '2') pick(String(+e.key - 1)); else if (now.end && /^(Enter| |e)$/.test(e.key)) pick('go'); if (/^(Enter| |Arrow.*)$/.test(e.key)) e.preventDefault(); }, true);
    return el;
  }
  function ask(id, site, done, fx) {   // fx.good/bad = 그 화면의 소리
    var p = byId(id); if (!p || !p.q[site] || now) return false; var k = load(), o = k.p[id] || { lv: 0, due: 0, s: {} }, from = Object.keys(o.s).filter(function (s) { return s !== site; })[0], Q = p.q[site], deep = o.lv >= 2 && !o.due, q = deep ? '「' + p.n + '」, 왜 그럴까요?' : Q[0], A = deep ? p.w : [Q[1], Q[2]], f = Math.random() < 0.5, tag = o.due ? '지난번에 놓친 것, 이번에는?' : deep ? '이제 까닭까지' : from ? WHERE[from] + '에서 배운 것이 여기서도 통해요' : '먼저 골라 보세요';
    dom(); now = { p: p, site: site, done: done, fx: fx || {}, miss: false, good: f ? 1 : 0, no: deep ? '그 까닭은 아니에요. 다시 골라 봐요.' : Q[3] };
    el.firstChild.innerHTML = '<small>' + tag + '</small><p>' + q + '</p><div class="o">' + (f ? [A[1], A[0]] : A).map(function (t, i) { return '<button data-i="' + i + '">' + t + '</button>'; }).join('') + '</div><div class="r"></div>'; el.classList.add('on'); document.body.classList.add('knon'); return true;   // 묻는 동안 답이 새는 안내는 잠깐 감춘다
  }
  function pick(i) {
    if (!now || i === undefined) return; var n = now, B = el.querySelectorAll('.o button'), r = el.querySelector('.r');
    if (i === 'go') { if (!n.end) return; now = null; el.classList.remove('on'); document.body.classList.remove('knon'); if (n.done) n.done(n.res); return; }
    if (n.end || B[+i].disabled) return; if (+i !== n.good) { n.miss = true; B[+i].className = 'no'; B[+i].disabled = true; r.className = 'r'; r.textContent = n.no; if (n.fx.bad) n.fx.bad(); return; }
    B[+i].className = 'ok'; n.end = true; r.className = 'r y'; r.textContent = n.p.y; n.res = mark(n.p.id, n.site, !n.miss); if (n.fx.good) n.fx.good(!n.miss); var g = document.createElement('button'); g.className = 'go'; g.dataset.i = 'go'; g.textContent = '이어서 하기'; el.firstChild.appendChild(g);
  }
  // ───── 남은 것: 끝 카드 칸 · 다음에 가 볼 곳 · 수첩 ─────
  function dots(lv) { return '●●●'.slice(0, lv) + '○○○'.slice(lv); }
  function next(site) {   // 배운 것을 써 볼 다른 현장: 놓친 것과 덜 익은 것부터, 안 가 본 곳부터
    var k = load(), b = null; P.forEach(function (p) { var o = k.p[p.id]; if (!o || (o.lv >= 3 && !o.due)) return; (p.s || Object.keys(p.q)).forEach(function (s) { if (s === site || LINK[s] === LINK[site] || o.s[s]) return; var v = (o.due ? 0 : o.lv) + (k.v[s] ? 2 : 0); if (!b || v < b.v) b = { v: v, s: s, p: p, due: o.due }; }); }); if (b) return b;
    var f = Object.keys(LINK).filter(function (s) { return s !== site && LINK[s] !== LINK[site] && !k.v[s]; })[0]; return f ? { s: f } : null;
  }
  function href(s) { var q = /[?&]q=(low|mid|high)/.exec(location.search); return LINK[s] + (q && /real|run/.test(LINK[s]) ? (/\?/.test(LINK[s]) ? '&' : '?') + 'q=' + q[1] : ''); }
  function list() {
    var k = load(); return '<ul class="knl">' + P.map(function (p) { var o = k.p[p.id]; return o ? '<li data-k="' + p.id + '"><em>' + dots(o.lv) + '</em>' + p.n + '<span>' + p.y + (Object.keys(o.s).length ? '<br>써 본 곳: ' + Object.keys(o.s).map(function (s) { return WHERE[s]; }).join(', ') : '<br>다음에 다시 만나요') + '</span></li>' : '<li class="z"><em>○○○</em>아직 만나지 않은 것</li>'; }).join('') + '</ul>' + '<button type="button" class="kr">근거 보기</button>';
  }
  function met() { var k = load(); return P.filter(function (p) { return k.p[p.id] && k.p[p.id].lv; }).length; }
  function card(site, got) {
    dom(); var nx = next(site), seen = {}, h = '<b>' + (got.length ? '오늘 익힌 것' : '현장 수첩') + '</b>'; got.forEach(function (g) { if (seen[g.id]) return; seen[g.id] = 1; var p = byId(g.id); h += '<p class="' + (g.ok ? '' : 'n') + '"><i>' + (g.ok ? '✓' : '↺') + '</i>' + p.n + (function (x) { return x ? '<span>' + x + '</span>' : ''; })(!g.ok ? p.y : g.back ? '지난번에 놓친 것을 해냈어요' : g.lv === 3 && g.was < 3 ? '까닭까지 알았어요. 이제 몸에 익었어요' : g.from ? WHERE[g.from] + '에서 배운 것을 여기서도 해냈어요' : '') + '</p>'; });
    if (nx) h += '<a href="' + href(nx.s) + '">다음은 ' + WHERE[nx.s] + (nx.p ? '<br>「' + nx.p.n + '」 ' + (nx.due ? '다시 해 보기' : '써 보기') : ' 가 보기') + '</a>';
    return '<div class="knb">' + h + '<details><summary>내 수첩 ' + met() + ' / ' + P.length + '</summary>' + list() + '</details></div>';
  }
  function at(o, path) { return path.split('.').reduce(function (a, b) { return a === undefined || a === null ? a : a[b]; }, o); }
  document.addEventListener('click', function (e) {   // 근거 보기: 그때만 자료를 받는다(같은 저장소 파일)
    var b = e.target.closest && e.target.closest('button.kr'); if (!b) return; b.disabled = true; fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (j) { b.parentNode.querySelectorAll('li[data-k]').forEach(function (li) { var p = byId(li.dataset.k); p.ref.forEach(function (r) { var t = at(j, r); if (typeof t !== 'string') return; var q = document.createElement('q'); q.textContent = t; li.appendChild(q); }); }); b.remove(); }).catch(function () { b.disabled = false; });
  });
  return { P: P, WHERE: WHERE, LINK: LINK, load: load, visit: visit, plan: plan, mark: mark, ask: ask, open: function () { return !!now; }, pick: pick, card: card, next: next, list: list, met: met, byId: byId, dots: dots, html: function () { dom(); return met() ? '<h2 style="margin-top:22px">현장 수첩</h2><div class="knb"><b>몸에 익힌 것 ' + met() + ' / ' + P.length + '</b>' + list() + '</div>' : ''; } };
})();
