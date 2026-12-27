// 👶 영아 교통안전교실(4세) — 어린이집 방문 교육용. 안내 친구는 **곰돌이 「토수니」**.
//
// 소유자 지시(2026-09-12, 세 차례):
//  ① 「4세용으로 어린이 안전교육을 만들어 보자. **얼음땡 놀이** — 빨간불에 서고 초록불에 걷고, 손 들고 걷고,
//     **밝은 색 옷**을 입고, 안전하게 **보호자의 손을 잡고** 걸을 것. 어린이집 20명, 4세. 귀엽고 예쁘고 쉽게.」
//  ② 참고자료(행정안전부 안전배움터 · 도로교통공단 · 어린이집안전공제회 영상 등)의 수칙 — 안전벨트, 걸을 때 스마트폰·장난감 금지.
//  ③ 참고 영상의 **원문 5단계만** 가르친다:
//     ① 우선 멈춘다(초록이어도 바로 건너지 않는다) ② 좌우로 **차가 멈췄는지** 본다 ③ 손 번쩍
//     ④ 초록이어도 차가 오는지 **다시** 확인 ⑤ 차를 보며 **장난 없이** 건넌다.
//     설계 한 줄 — 「**혼자 건너기 엔딩 없음**. 실패는 하트 깎지 않고 「아직이야」 재시도.
//     **어른(토수니) 손 잡기 전에는 건너기 잠금**.」
//     그리고 「곰돌이 토수니로 바꾸자, 저작권은 피해 가야지」 → **영상·그림책의 이름·그림·영상은 쓰지 않는다.**
//     수칙과 흐름만 우리 캐릭터로 다시 만든다(외부 이미지·영상 0개 — 곰돌이도 코드로 그린다).
//
// 하지 않는 것(스펙의 금지항): 점수·타이머·혼자 클리어 · 사고 연출 · 「초록불 = 즉시 출발」 ·
// 영어 UI · 외부 라이브러리 · 작은 단추 · 무서운 소리(경적·급제동·충돌).
TG.Tot = function (game) {
  var self = this;
  var G = game, terrain = game.terrain, scene = game.scene;
  var st = null;

  // 마당 표. sec = 저절로 넘어가는 시간(선생님이 ▶ 로 넘길 수도 있다), btn = 큰 단추에 적히는 말
  var STAGES = [
    { id: 'where', name: '여기는 어디?',      emoji: '🛣', btn: '어디일까?',   sec: 60 },
    { id: 'ice',   name: '얼음땡 놀이',        emoji: '🧊', btn: '얼음! 땡!',    sec: 58 },
    { id: 'hold',  name: '토수니 손 잡기',     emoji: '🐻', btn: '손 잡기',     sec: 34 },
    { id: 'cross', name: '다섯 걸음으로 건너기', emoji: '🚸', btn: '하나 더!',    sec: 96 },
    { id: 'tryme', name: '해보기 — 만약에',  emoji: '🎮', btn: '🤝 손 잡기',   sec: 150 },
    { id: 'alley', name: '골목길',             emoji: '🏘', btn: '어디로 걸을까?', sec: 52 },
    { id: 'belt',  name: '안전벨트 딸깍',      emoji: '🔒', btn: '딸깍!',       sec: 34 },
    { id: 'bright',name: '밝은 옷',           emoji: '🌈', btn: '밝은 옷 입기', sec: 42 },
  ];

  // **원문 5단계**(순서를 바꾸지 않는다). 아이가 따라 외칠 수 있게 짧게.
  // 소유자 제공 자료(2026-09-12)로 낱말을 맞췄다 — 한국도로교통공단 **「서다 · 보다 · 걷다」**
  //  서다: 신호를 기다릴 땐 **한발 뒤로 물러서요** · 보다: 신호가 바뀌면 **좌우를 살펴요** · 걷다: 횡단보도는 **뛰지 않고 천천히 걸어요**.
  // 대구광역시·대구경찰청·도로교통공단·한국교통안전공단 수칙(「초록불이라도 자동차가 완전히 멈추었는지 확인 후 건너기」)도 같이 담았다.
  // 그림·글꼴은 쓰지 않고 **수칙·구호 문구만** 우리 말로 재구성했다.
  var FIVE = [
    { big: '① 서다',        sub: '한 발 뒤로 물러서요 · 3초 동안',        say: '하나! 서다! 한 발 뒤로 물러서서 멈춰요. 셋을 세요', burst: '🛑' },
    { big: '② 보다',        sub: '좌우를 살펴요 — 자동차 · 오토바이 · 자전거', say: '둘! 보다! 오른쪽 왼쪽을 살펴요. 자동차도 오토바이도 자전거도 멈췄는지 봐요', burst: '👀' },
    { big: '③ 손 번쩍',     sub: '운전하는 사람이 나를 봐요',            say: '셋! 손을 번쩍 들어요',                              burst: '✋' },
    { big: '④ 다시 한 번',  sub: '차가 완전히 멈췄나?',                  say: '넷! 초록불이어도 차가 완전히 멈췄는지 다시 봐요',    burst: '🔁' },
    { big: '⑤ 걷다',        sub: '어른 손 잡고 · 뛰지 않고 천천히',       say: '다섯! 걷다! 어른 손을 잡고 뛰지 않고 천천히 걸어서 건너요', burst: '🐻' },
  ];
  // 구호(소유자 제공 자료) — 선생님이 아이들과 같이 외친다.
  var CHANT = '서다 · 보다 · 걷다';
  var CHANT2 = '1단 멈춤 · 2쪽 저쪽 · 3초 동안 · 4고 예방';

  // 🛣 여기는 어디? — 노란 빛기둥으로 **자리를 짚어 가며** 세 길을 가르친다(아이들이 손가락으로 같이 가리킨다).
  var WHERE = [
    { big: '🚶 인도',     sub: '사람이 걷는 길 — 우리는 여기!', say: '여기는 인도예요. 사람이 걷는 길이에요. 우리는 여기로 걸어요', burst: '🚶' },
    { big: '🚗 차도',     sub: '차가 다니는 길 — 들어가면 안 돼요', say: '저기는 차도예요. 차가 다니는 길이에요. 들어가면 안 돼요', burst: '🚗' },
    { big: '🚸 횡단보도', sub: '건널 때만 가는 길',               say: '여기는 횡단보도예요. 길을 건널 때만 가는 길이에요', burst: '🚸' },
  ];
  // 🏘 골목길 — 인도가 없는 좁은 길. **법으로 확인한 것만** 가르친다(도로교통법 제8조, 국가법령정보센터 원문 2026.7.1. 시행).
  //  ② 보도·차도 구분이 없고 중앙선이 있는 길 → 길가장자리(구역)로 통행해야 한다
  //  ③ 중앙선이 없는 길·보행자우선도로 → 도로의 전 부분으로 통행할 수 있다(고의로 차를 막지는 않는다)
  //  ④ 보도에서는 우측통행이 원칙
  // → 4세에게는 「길 한가운데는 위험해요, 가장자리로 걸어요 · 인도에서는 오른쪽으로」로 줄인다.
  var ALLEY = [
    { big: '🚗 길 한가운데',   sub: '차가 오면 위험해요',            say: '길 한가운데로 걸으면 차가 오는 걸 늦게 봐요. 위험해요',      burst: '⚠️', ok: false },
    { big: '🚶 길 가장자리',   sub: '여기로 걸어요',                 say: '골목길에서는 길 가장자리로 걸어요. 차가 지나갈 자리를 비켜 줘요', burst: '🚶', ok: true },
    { big: '➡️ 인도는 오른쪽', sub: '인도에서는 오른쪽으로 걸어요',   say: '넓은 길 인도에서는 오른쪽으로 걸어요',                       burst: '➡️', ok: true },
  ];

  var SAY = {
    open:    '안녕! 나는 곰돌이 토수니예요. 오늘은 길 건너기를 같이 배워요',
    ice:     '빨간불에는 얼음! 초록불에는 땡! 하고 걸어요',
    red:     '빨간불! 얼음! 발을 딱 멈춰요',
    green:   '초록불! 땡! 손 잡고 걸어요',
    iceGood: '얼음도 땡도 잘했어요! 빨간불에는 꼭 멈춰요',
    alley:   '골목길에는 인도가 없어요. 어디로 걸을까요?',
    run:     '혼자 뛰어가면 위험해요. 손 잡고 천천히 걸어요',

    hold:    '길을 건널 때는 어른 손을, 보호자 손을 꼭 잡아요',
    holdOk:  '어른 손을 꼭 잡았어요. 참 잘했어요',
    notYet:  '아직이야. 어른 손을 먼저 잡아요',
    tooFar:  '선생님 곁에서 걸어요. 너무 멀리 가면 안 돼요',
    letGo:   '손을 놓았어요. 혼자 건너면 위험해요',
    miss:    '아찔했어요! 차가 급하게 멈췄어요. 손을 놓고 뛰면 운전하는 사람이 나를 못 봐요',
    safe:    '안전하게 건넜어요. 서다, 보다, 걷다를 지켰어요',
    tryme:   '이제 내가 해볼까요? 화살표로 걸어 보세요. 손을 잡고 천천히 걸어요',
    crossing: '차를 보면서 천천히 걸어요. 다 건널 때까지 멈추지 않아요',
    crossOk: '다 건넜어요! 참 잘했어요',
    back:    '신호를 기다릴 때는 한 발 뒤로 물러나요. 차에서 멀리 떨어져서 기다려요',

    oops:     '빨간불이에요! 얼음! 멈춰요',
    stopGood: '잘 멈췄어요! 빨간불에는 얼음이에요',
    goGood:   '땡! 초록불에 손 잡고 잘 걸어요',
    quizOk:   '맞았어요! 참 잘했어요',
    quizWrong: '다시 볼까요? 천천히 찾아봐요',
    quizAll:  '다 맞혔어요! 최고예요',
    count:   '조금만 더, 셋을 세요. 하나, 둘, 셋',
    phone:   '길을 걸을 때는 스마트폰도 이어폰도 안 돼요. 소리도 들어야 해요',
    play:    '길가에서 공놀이도 몸장난도 안 돼요. 갑자기 도로로 뛰어 나가면 위험해요',
    belt:    '차를 타면 딸깍! 안전벨트를 매요',
    beltOk:  '딸깍! 안전벨트 맸어요. 참 잘했어요',
    dark:    '밤에는 어두운 옷이 잘 안 보여요',
    umbrella: '비 오는 날에는 앞이 잘 보이는 투명 우산을 써요. 우산을 내리면 앞이 안 보여요',
    bright:  '밝은 옷을 입으면 멀리서도 반짝 보여요',
    end:     '참 잘했어요! 다 같이 외쳐요. 서다! 보다! 걷다!',
  };
  var COATS = [
    { name: '노랑', color: 0xffd93d }, { name: '주황', color: 0xff9f45 },
    { name: '연두', color: 0x8ee36a }, { name: '분홍', color: 0xff9ec7 },
  ];
  var BEAR = 0x9a6b44, BEAR_IN = 0xe6cdae;   // 곰 털색 · 귀 안쪽·주둥이·배 색

  function el(id) { return document.getElementById(id); }
  function setCaption(t) { var e = el('totSay'); if (e) { e.textContent = t; e.style.display = t ? 'block' : 'none'; } }
  function say(key, force) {
    var t = SAY[key] || key; if (!st) return;
    if (!force && st.sayCd > 0) return;
    st.sayCd = 2.2; setCaption(t);
    TG.audio.resume(); TG.audio.say(t, { kind: 'kid', queue: !force });
  }
  function setBig(t, sub) {
    var e = el('totBig'); if (!e) return;
    var html = t ? ('<b>' + t + '</b>' + (sub ? '<i>' + sub + '</i>' : '')) : '';
    if (e._h === html) return;                       // 매 프레임 다시 그리면 튀어오르는 애니메이션이 되감긴다
    e._h = html; e.innerHTML = html; e.style.display = t ? 'block' : 'none';
    if (t) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  }
  function setSignal(green, sec) {
    var w = el('totSig'); if (!w) return;
    w.style.display = 'flex'; w.classList.toggle('go', !!green); document.body.classList.add('totsig');   // css 가 큰 글씨를 신호등 아래로 내린다(세로 화면)
    var n = el('totSigNum'); if (n) n.textContent = (sec === null || sec === undefined) ? '' : Math.max(0, Math.ceil(sec));
    var f = el('totSigFace'); if (f) f.textContent = green ? '🚶' : '🧍';
  }
  function hideSignal() { var w = el('totSig'); if (w) w.style.display = 'none'; document.body.classList.remove('totsig'); }
  function setButton(txt, locked) {
    var b = el('btnTot'); if (!b) return;
    b.style.display = txt ? 'flex' : 'none';
    b.querySelector('span').textContent = txt || '';
    b.classList.toggle('locked', !!locked);          // 잠김 — 손을 잡기 전에는 건너기를 누를 수 없다(흐려진다)
  }
  function hearts(n) {                               // 점수가 아니라 **하트**다. 틀려도 **깎지 않는다**(스펙).
    var e = el('totStars'); if (!e) return;
    var s = ''; for (var i = 0; i < 5; i++) s += (i < n ? '💛' : '🤍');
    e.textContent = s; e.style.display = 'block';
  }
  function dots() {
    var e = el('totDots'); if (!e) return;
    var s = '';
    for (var i = 0; i < STAGES.length; i++) s += '<span class="' + (i === st.i ? 'on' : (i < st.i ? 'ok' : '')) + '">' + STAGES[i].emoji + '</span>';
    e.innerHTML = s; e.style.display = 'flex';
  }
  function heart(n) {
    if (!st) return;
    st.hearted = true;   // 🏫 이 마당을 제대로 마쳤다(레벨업 판정 — classlv.js)
    var was = st.hearts;
    st.hearts = Math.max(st.hearts, n); hearts(st.hearts);
    // 🎖 하트가 하나 늘 때마다 칭찬 한마디 + 경험치(영아 교실에도 **등업**은 있다 — 점수·감점은 여전히 없다)
    if (st.hearts > was && G.praise) G.praise.cheer('tot', 22, { voice: false });
  }

  // ---------- 곰돌이 토수니 ----------
  // 남의 그림·영상은 쓰지 않는다(저작권). 사람 리그에 **둥근 귀·주둥이·배 무늬**를 붙여 우리 곰돌이를 만든다.
  function bearify(actor) {
    if (!actor || !actor.rig || !actor.rig.group) return;
    var rig = actor.rig, grp = rig.group, head = rig.parts && rig.parts.head;
    // **머리에 붙이는 것은 머리(목 관절)에 붙인다** — 그룹에 붙이면 발밑에 달린다(실측: 머리 지역좌표는 0,0,0 이고 목 관절이 1.56m 에 있다).
    var hp = head && head.parent ? head.parent : grp;
    var fur = new THREE.MeshLambertMaterial({ color: BEAR }), inr = new THREE.MeshLambertMaterial({ color: BEAR_IN });
    for (var s = -1; s <= 1; s += 2) {               // 둥근 귀 둘
      var ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), fur);
      ear.position.set(s * 0.105, 0.115, -0.01); hp.add(ear);
      var ein = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), inr);
      ein.position.set(s * 0.105, 0.118, 0.03); hp.add(ein);
    }
    var snout = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), inr);   // 주둥이
    snout.position.set(0, -0.025, 0.115); snout.scale.set(1.1, 0.85, 0.85); hp.add(snout);
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), new THREE.MeshLambertMaterial({ color: 0x4a3527 }));
    nose.position.set(0, 0.0, 0.162); hp.add(nose);
    var belly = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.26, 0.26), inr);   // 배 무늬(몸통은 그룹 좌표계)
    belly.position.set(0, 1.22, 0.02); grp.add(belly);
    actor.bear = true;
  }


  // 🎬 교실 무대(개연성) — 소유자: 「상용 게임 정도의 퀄리티와 느낌, 박진감, 개연성 등 모두 표현되게」.
  // ① 아이 혼자가 아니라 **또래 셋**이 같이 서고, ② **선생님(교통경찰관)**이 길 쪽에 서서 수신호를 하고,
  // ③ 얼음땡은 **실제 신호기를 움직여** 화면(신호등·차)과 말이 어긋나지 않게 한다.
  function stageCast() {
    var W = G.walker; if (!W || !TG.Character || !scene) return;
    var f = [Math.sin(st.heading0), Math.cos(st.heading0)], r = [-f[1], f[0]];
    st.mates = [];
    var spots = [[1.0, 1.2], [-0.9, 1.6], [1.3, -0.4]];             // (옆, 앞) — 횡단보도 앞에 나란히 선다(보도 폭 3m 안)          // (옆, 뒤) — 카메라(+r 쪽)를 가리지 않게 **왼쪽·뒤**로만
    for (var i = 0; i < spots.length; i++) {
      var mx = W.pos.x + r[0] * spots[i][0] + f[0] * spots[i][1];
      var mz = W.pos.z + r[1] * spots[i][0] + f[1] * spots[i][1];
      var a = TG.Character.actor(scene, terrain, 'kid', mx, mz, st.heading0);
      if (a) { if (a.rig && a.rig.group) a.rig.group.scale.setScalar(0.82); a.home = { x: mx, z: mz }; st.mates.push(a); }
    }
    // 선생님은 **길 쪽**(카메라 반대편)에 서서 아이들을 본다 — 카메라를 막지 않고, 수신호가 차도 쪽으로 보인다
    st.officer = TG.Character.actor(scene, terrain, 'officer', W.pos.x - r[0] * 1.2 + f[0] * 2.6, W.pos.z - r[1] * 1.2 + f[1] * 2.6, st.heading0 - Math.PI * 0.5);   // 횡단보도 연석에서 차도를 보고 수신호
  }
  function castUpdate(dt, S) {
    var W = G.walker; if (!W) return;
    var crossingNow = self.crossing();
    var walking = crossingNow || !!(S && ((S.id === 'ice' && st.ice && st.ice.green) || (S.id === 'cross' && st.walkGo)));
    for (var i = 0; i < (st.mates || []).length; i++) {
      var m = st.mates[i]; if (!m) continue;
      if (crossingNow) {                                              // 건널 때는 **아이를 따라 함께 건넌다**
        var fc = [Math.sin(st.heading0), Math.cos(st.heading0)], rc = [-fc[1], fc[0]];
        var off = [[-1.2, -1.0], [1.1, -1.4], [-0.2, -2.2]][i] || [0, -1.5];
        m.goTo(W.pos.x + rc[0] * off[0] + fc[0] * off[1], W.pos.z + rc[1] * off[0] + fc[1] * off[1], 1.25);
      } else if (walking) {                                           // 초록불에 제자리 걸음
        st.bob = (st.bob || 0) + dt;
        var fb = [Math.sin(st.heading0), Math.cos(st.heading0)], amt = Math.sin(st.bob * 1.6 + i) * 0.5;
        m.goTo(m.home.x + fb[0] * amt, m.home.z + fb[1] * amt, 0.5);
      } else { m.target = null; m.v = 0; }                            // 얼음! — 또래도 딱 멈춘다
      m.lookAtPos(W.pos); m.smile = true;
      if (st.waveT > 0) m.gesture = 'wave'; else m.gesture = null;
      m.update(dt, false);
    }
    if (st.officer) {
      var o = st.officer;
      o.gesture = (crossingNow || (S && S.id === 'ice' && !(st.ice && st.ice.green))) ? 'stop' : null;   // 건널 때·기다릴 때 정지 수신호
      o.lookAtPos(W.pos); o.smile = true;
      o.update(dt, TG.audio.speaking === 'narrator');
    }
    st.waveT = Math.max(0, (st.waveT || 0) - dt);
  }
  // 실제 신호기를 우리 놀이에 맞춘다 — 「초록불」이라고 말하면 신호등도 초록이고 차도 선다(개연성).
  function syncSignal(walkGreen) {
    var nd = st.node, C = G.city, S2 = G.signals;
    if (!nd || !C || !S2 || !S2.set) return;
    var cross = st.crossAxis || 'h';                                  // 아이가 건너는 도로는 crossSetup 이 정한다
    S2.set(nd, walkGreen ? (cross === 'v' ? 'h' : 'v') : cross, 'green');   // 보행 초록 = **직각 도로 차량 녹색**
  }

  // ---------- 시작 ----------
  self.start = function () {
    var W = G.walker; if (!W) return false;
    document.body.classList.add('totmode');
    st = { i: -1, t: 0, sayCd: 0, hearts: 0, done: false, coat: 0, night: false,
           held: false, five: 0, crossed: false, walkT: 0, belt: false, beltT: 0,
           ice: { on: false, t: 0, green: false, round: 0 }, missCd: 0, missN: 0,
           walkIn: false, manual: false, idleT: 0, focus: 0, kbFocus: false, quiz: null, quizReady: false, msgT: 0 };
    self.state = st;
    st.heading0 = W.heading;                         // **고정 방향** — 카메라·조작이 같은 값을 본다(되먹임으로 아이가 돌지 않게)
    st.home = { x: W.pos.x, z: W.pos.z };
    if (W.markerKeep !== undefined) W.markerKeep = true;
    st.node = G.city && G.city.nearestNode ? G.city.nearestNode(W.pos.x, W.pos.z) : null;   // 인도·차도·횡단보도를 짚을 기준
    st.bear = TG.Character.actor(scene, terrain, 'civilian', W.pos.x - 1.25, W.pos.z + 0.2, W.heading);
    bearify(st.bear);
    if (G.signals && G.signals.setRealOff && st.node) G.signals.setRealOff(st.node, true);   // 교실 동안은 화면이 신호를 잡는다
    crossSetup();
    stageCast();
    var chipBox = el('totWhere');                    // 고르는 칸은 다시 그려지므로 **상자 하나에** 누름을 받는다(교실을 다시 열어도 한 번만 붙인다)
    if (chipBox && !chipBox._totBound) {
      chipBox._totBound = true;
      chipBox.addEventListener('pointerdown', function (e) {
        var sp = e.target && e.target.closest ? e.target.closest('span[data-i]') : null;
        if (!sp || !G.tot || !G.tot.on()) return;
        e.preventDefault(); e.stopPropagation(); TG.audio.resume();
        G.tot.pick(+sp.getAttribute('data-i'));
      });
    }
    hearts(0); say('open', true); next();
    return true;
  };
  self.dispose = function () {
    document.body.classList.remove('totmode'); document.body.classList.remove('toticy'); document.body.classList.remove('totfree'); document.body.classList.remove('totwalkpad');
    var bg = el('totBig'); if (bg) bg.classList.remove('shiver');
    whereHide();
    if (G.walker && G.walker.setUmbrella) G.walker.setUmbrella(false);
    if (st) stopCarsForCross(false);
    if (st && st.node && G.signals && G.signals.restoreReal) G.signals.restoreReal(st.node);   // 실측 현시를 되돌린다
    if (st && st.rainOn && G.weather) G.weather.set('clear');
    if (G.walker && G.walker.setMarker) { G.walker.setMarker(null); G.walker.markerKeep = false; }
    if (st && st.bear && st.bear.dispose) st.bear.dispose();
    if (st) { (st.mates || []).forEach(function (m) { if (m && m.dispose) m.dispose(); }); if (st.officer && st.officer.dispose) st.officer.dispose(); }
    hideSignal(); setCaption(''); setBig(''); setButton('');
    var e = el('totStars'); if (e) e.style.display = 'none';
    var d = el('totDots'); if (d) d.style.display = 'none';
    if (st && st.night && G.weather) G.weather.set('day');
    st = null; self.state = null;
  };
  self.on = function () { return !!st; };
  self.heading = function () { return (st && !st.freeCtl) ? st.heading0 : null; };   // 🎮 해보기는 아이 헤딩을 쓴다(카메라가 따라 돈다)

  function restart() {
    var W = G.walker;
    st.i = -1; st.done = false; st.hearts = 0; st.coat = 0; st.held = false; st.five = 0; st.crossed = false; st.walkT = 0;
    if (st.night && G.weather) { G.weather.set('day'); st.night = false; }
    if (W && st.home) W.teleport(st.home.x, st.home.z, st.heading0);
    setCoat(null); hearts(0); say('open', true); next();
  }
  function next() {
    if (!st) return;
    if (st.i >= 0 && st.i < STAGES.length && st.hearted && G.classLv) G.classLv.award('tot', STAGES[st.i].id, st.oops ? 2 : 3);
    st.hearted = false;
    // 마당을 넘길 때 아이가 **차도 위**이면 선생님이 손을 잡고 인도로 데려온다 — 길 가운데 남겨 두고 화면을 바꾸지 않는다
    var W0 = G.walker, pg0 = crossProgress();
    if (W0 && st.stand && pg0 > 0.8 && pg0 < (st.crossLen || 32) - 0.8) { W0.teleport(st.stand.x, st.stand.z, st.heading0); W0.v = 0; }
    st.i++;
    if (st.i >= STAGES.length) { finish(); return; }
    st.quiz = null; st.quizReady = false; st.kbFocus = false; st.focus = 0; st.msgT = 0; st.oops = false; st.caught = false;
    var S = STAGES[st.i]; st.t = 0; st.sayCd = 0;
    dots();
    setBig(S.emoji + ' ' + S.name, { where: '인도 · 차도 · 횡단보도', ice: '빨간불에 얼음, 초록불에 땡!', hold: '토수니 손을 꼭 잡아요',
      cross: '① 멈춰요 ② 차를 봐요 ③ 손 번쩍 ④ 다시 ⑤ 천천히', belt: '차에 타면 딸깍!', bright: '밝은 옷을 입어요' }[S.id]);
    setButton(S.btn, S.id === 'cross' && !st.held);
    if (S.id === 'where') { st.where = 0; whereShow(0); }
    if (S.id !== 'where') whereHide();
    if (S.id === 'ice') { if (G.walker) G.walker.setMarker(null); st.ice = { on: true, t: 0, green: false, round: 0 }; say('ice', true); TG.audio.totIce(); iceLook(false); syncSignal(false); }
    freeCtlOn(S.id === 'tryme');                       // 🎮 해보기에서만 조작을 아이에게 넘긴다
    if (S.id === 'tryme') { st.held = true; st.safeShown = false; st.tryHint = false; st.missCd = 0; crossSetup(); setButton('✋ 손 놓기', false); }
    if (S.id === 'alley') { iceLook(true); st.alley = 0; alleyShow(0); say('alley', true); }
    if (S.id === 'hold') { iceLook(true); say('hold', true); }
    stopCarsForCross(S.id === 'cross');
    if (S.id === 'cross') syncSignal(true);           // 초록불에서 다섯 걸음을 배운다(수신호로 차도 세운다)
    if (S.id === 'cross') { st.five = 0; st.crossed = false; st.walkT = 0; st.walkGo = false; st.stopT = 0; st.stopCnt = 0; crossSetup(); say(st.held ? FIVE[0].say : 'notYet', true); }
    if (S.id === 'belt') { st.belt = false; st.beltT = 0; say('belt', true); }
    if (S.id === 'bright') { st.night = true; if (G.weather) G.weather.set('night'); setCoat(null); say('dark', true); }
    stageChips(S.id);
  }
  function finish() {
    st.done = true; hideSignal(); setButton('🔁 다시 하기');
    setBig('🎉 참 잘했어요!', CHANT + ' · ' + CHANT2);
    say('end', true); TG.audio.totFanfare(); heart(5);
    if (G.hud && G.hud.burst) G.hud.burst('💛');
  }

  // 밝은 옷 = **야광 조끼**를 덧입힌다(몸통은 정점색 메시라 material.color 로는 색이 안 바뀐다 — 실측)
  function makeVest() {
    var W = G.walker; if (!W || !W.rig || st.vest) return;
    var mv = TG.Humans && TG.Humans.vest(W.rig);                       // 사람 모델이면 가슴 뼈에 붙인다
    if (mv) { mv.group.visible = false; st.vest = mv.group; st.vestBody = mv.body; return; }
    var g = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.30), new THREE.MeshLambertMaterial({ color: 0xffd93d }));
    body.position.set(0, 1.30, 0); g.add(body); st.vestBody = body;
    var bandM = new THREE.MeshBasicMaterial({ color: 0xf2f6ff });
    for (var b = 0; b < 2; b++) {
      var band = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.055, 0.31), bandM);
      band.position.set(0, 1.22 + b * 0.15, 0); g.add(band);
    }
    g.visible = false; W.rig.group.add(g); st.vest = g;
  }
  function setCoat(color) {
    makeVest(); if (!st.vest) return;
    if (color === null) { st.vest.visible = false; st.coatColor = null; return; }
    st.vest.visible = true; if (st.vestBody) st.vestBody.material.color.setHex(color); st.coatColor = color;
  }

  // ---------- 큰 단추 ----------
  self.act = function () {
    if (!st) return false;
    TG.audio.ui(); TG.haptic(TG.HAPTIC.tap);
    var S = STAGES[st.i] || null;
    if (!S) { restart(); return true; }              // 끝난 뒤에 누르면 처음부터 다시
    if (S.id === 'where') { if (st.quiz) quizAnswer(st.quiz.list[st.quiz.q].a); else if (st.quizReady) quizStart('where'); else whereNext(); return true; }
    if (S.id === 'ice') { toggleIce(); return true; }
    if (S.id === 'hold') { holdHands(); return true; }
    if (S.id === 'cross') { fiveStep(); return true; }
    if (S.id === 'tryme') { tryButton(); return true; }
    if (S.id === 'alley') { if (st.quiz) quizAnswer(st.quiz.list[st.quiz.q].a); else if (st.quizReady) quizStart('alley'); else alleyNext(); return true; }
    if (S.id === 'belt') { beltClick(); return true; }
    if (S.id === 'bright') { wearBright(); return true; }
    return false;
  };
  self.next = function () { if (st) { if (st.done) restart(); else next(); } return true; };

  // 노란 빛기둥(walker.setMarker)으로 그 자리를 짚는다 — 코드에 좌표를 적지 않고 **도시 함수**로 구한다.
  // 아이가 선 보도가 어느 도로를 따라 뻗는지 — **가로 거리와 그 도로의 보도선(sideOff)을 견줘** 고른다.
  // 「둘 중 큰 쪽」으로 고르면 8차로 도로 보도(18m)와 4차로 도로(13m) 사이에서 뒤집힌다(실측에서 뒤집혔다).
  // 돌려주는 것은 **교차로에서 멀어지는 쪽** 단위벡터다.
  // 🛣 차도·인도·횡단보도를 **바닥 색과 글자로** 보여 준다.
  // 소유자(2026-09-12): 「차도와 인도 설명이 부실해 — 어디가 자동차가 다니는 차도이고 어디가 보행자가 다니는 인도인지 **위치를 잘 설명해 주지 않았어**.」
  // → 빛기둥 하나로는 「자리」를 못 가르친다. 인도는 **초록 바닥**, 차도는 **빨간 바닥**, 횡단보도는 **노란 바닥**으로 칠하고
  //    그 위에 큰 글자를 띄운다. 지금 가리키는 곳은 진하게, 나머지는 옅게.
  var WHERE_COLOR = [0x3fd06a, 0xff5a5a, 0xffd23d];
  function whereAreas() {
    var W = G.walker, nd = st.node, C = G.city;
    if (!W || !nd || !C) return null;
    var sv = sideDir(), vert = sv[1] !== 0;                                     // 보도가 z 로 뻗으면 남북 도로 옆이다
    var axis = vert ? 'v' : 'h', idx = vert ? nd.i : nd.j;
    var half = C.halfOf ? C.halfOf(axis, idx) : (vert ? C.halfV[nd.i] : C.halfH[nd.j]);
    var outer = C.sideOff(axis, idx), sw = Math.max(3.2, outer + 1.2 - half);         // 보도 폭(연석 ~ 보도 바깥선)
    var L = 26;                                                                  // 길이 26m — 아이 앞뒤로 넉넉히
    var fwd = [Math.sin(st.heading0), Math.cos(st.heading0)];                 // 아이가 보는 쪽(교차로·횡단보도 쪽) — 옆 3/4 카메라가 이 방향을 담는다
    var fsg = vert ? (fwd[1] >= 0 ? 1 : -1) : (fwd[0] >= 0 ? 1 : -1);
    var cAlong = vert ? W.pos.z + fsg * 4 : W.pos.x + fsg * 4;
    var lAlong = vert ? W.pos.z + fsg * 5 : W.pos.x + fsg * 5;                  // 글자는 띠 가운데 근처(옆 3/4 카메라가 다 담는다)
    var side = vert ? ((W.pos.x - nd.x) >= 0 ? 1 : -1) : ((W.pos.z - nd.z) >= 0 ? 1 : -1);
    var roadC = vert ? nd.x : nd.z;                                              // 차도 가운데(도로 중심선)
    var walkC = roadC + side * (half + sw / 2);                                  // 보도 가운데
    // 횡단보도: 아이가 있는 쪽 접근로의 횡단보도 띠
    var d = vert ? (W.pos.z > nd.z ? 0 : 2) : (W.pos.x > nd.x ? 1 : 3);
    var f = TG.DIR_VEC[d], cn = C.crossNear(nd, d), cf = C.crossFar(nd, d);
    var crossMid = (cn + cf) / 2, crossLen = Math.max(3, cf - cn);
    var A = [];
    if (vert) {
      A.push({ x: walkC, z: cAlong, w: sw, l: L, name: '인도', lx: walkC, lz: lAlong });
      A.push({ x: roadC, z: cAlong, w: half * 2, l: L, name: '차도', lx: roadC, lz: lAlong });
      A.push({ x: roadC, z: nd.z + f[1] * crossMid, w: half * 2, l: crossLen, name: '횡단보도' });
    } else {
      A.push({ x: cAlong, z: walkC, w: L, l: sw, name: '인도', lx: lAlong, lz: walkC });
      A.push({ x: cAlong, z: roadC, w: L, l: half * 2, name: '차도', lx: lAlong, lz: roadC });
      A.push({ x: nd.x + f[0] * crossMid, z: roadC, w: crossLen, l: half * 2, name: '횡단보도' });
    }
    return A;
  }
  // 글자는 **3D 가 아니라 화면(HUD) 띠**로 보여 준다 — 3D 글자판은 옆 3/4 카메라에서 화면 밖으로 나가거나
  // 아이 앞을 덮었다(실측 3회). 바닥 색과 **같은 색 칩**을 화면 아래에 두면 폰에서도 늘 읽힌다.
  function whereLegend(k) { chipsRender('where', k); }   // v0.9.85: 손가락으로 누르는 칸이 되었다
  function whereLegendOld(k) {
    var e = el('totWhere'); if (!e) return;
    var s = '';
    for (var i = 0; i < WHERE.length; i++) {
      s += '<span class="w' + i + (i === k ? ' on' : '') + '">' + WHERE[i].big + '</span>';
    }
    e.innerHTML = s; e.style.display = 'flex';
  }
  function whereLegendHide() { var e = el('totWhere'); if (e) e.style.display = 'none'; }
  function whereBuild() {
    if (st.whereGrp || !scene) return;
    var A = whereAreas(); if (!A) return;
    var grp = new THREE.Group(); st.whereItems = [];
    for (var i = 0; i < A.length; i++) {
      var a = A[i];
      var mat = new THREE.MeshBasicMaterial({ color: WHERE_COLOR[i], transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
      var pl = new THREE.Mesh(new THREE.PlaneGeometry(a.w, a.l), mat);
      pl.rotation.x = -Math.PI / 2;
      var y = terrain ? terrain.heightAt(a.x, a.z) : 0;
      pl.position.set(a.x, y + 0.22 + i * 0.02, a.z);   // **연석보다 높게** — 0.08 은 보도 메시 밑으로 들어가 안 보였다(실측)
      grp.add(pl);
      st.whereItems.push({ pl: pl, mat: mat });
    }
    scene.add(grp); st.whereGrp = grp;
  }
  function whereHighlight(k) {
    if (!st.whereItems) return;
    for (var i = 0; i < st.whereItems.length; i++) {
      var it = st.whereItems[i], on = (i === k);
      it.mat.opacity = on ? 0.5 : 0.2;
    }
  }
  function whereHide() {
    whereLegendHide();
    if (!st.whereGrp || !scene) return;
    scene.remove(st.whereGrp);
    st.whereItems = null; st.whereGrp = null;
  }

  // 아이가 선 보도가 어느 쪽으로 뻗는지 — **건널 도로(st.crossAxis)**에서 바로 나온다.
  // 예전에는 「가로 거리와 보도선을 견줘」 골랐는데, 교실 자리가 **모퉁이**(두 보도가 만나는 곳)로 옮겨지면서
  // 0.25m 차이로 축이 뒤집혔다 — 그러면 신호도 반대 축을 켜서 보행 초록이 안 들어온다(실측).
  function sideDir() {
    var W = G.walker, nd = st.node;
    if (!W || !nd) return [0, 1];
    if ((st.crossAxis || 'h') === 'h') return [(W.pos.x - nd.x) >= 0 ? 1 : -1, 0];   // 동서 도로를 건넌다 → 보도는 x 로 뻗는다
    return [0, (W.pos.z - nd.z) >= 0 ? 1 : -1];
  }

  function whereSpot(k) {
    var W = G.walker, nd = st.node, C = G.city;
    if (!W || !nd || !C) return null;
    if (k === 0) {                                                                                 // 인도 = 아이가 선 보도. 발밑을 짚으면 기둥이 카메라를 덮는다 —
      var sv = sideDir();                                                                          // **보도를 따라 6m 앞**(교차로 반대쪽)을 짚는다
      return { x: W.pos.x + sv[0] * 6, z: W.pos.z + sv[1] * 6, name: '인도' };
    }


    if (k === 1) return { x: nd.x, z: W.pos.z, name: '차도' };                                     // 도로 한가운데(옆)
    var d = W.pos.z > nd.z ? 0 : 2;                                                                // 아이가 남쪽이면 남쪽 횡단보도
    var f = TG.DIR_VEC[d], near = C.crossNear(nd, d) + 1.2;
    return { x: nd.x + f[0] * 0, z: nd.z + f[1] * near, name: '횡단보도' };
  }
  function whereShow(k, quiet) {
    var W = G.walker, sp = whereSpot(k), F = WHERE[Math.min(k, 2)];
    whereBuild(); whereHighlight(k); whereLegend(k);
    if (W && sp) W.setMarker(sp);
    if (quiet) return;
    setBig(F.big, F.sub); say(F.say, true);
    TG.audio.totDing();
    if (G.hud && G.hud.burst) G.hud.burst(F.burst);
  }
  function whereNext() {
    st.where = (st.where === undefined ? 0 : st.where) + 1;
    if (st.where > 2) { st.where = 0; heart(1); st.quizReady = true; setButton('❓ 맞혀 볼까요?', false); }   // 세 곳을 다 봤다 — 이제 맞혀 본다
    whereShow(st.where);
  }
  // 🏘 골목길: 단추를 누를 때마다 한가운데 → 가장자리 → 인도 오른쪽을 짚는다. **사고 장면은 없다**(무섭게 하지 않는다).
  function alleySpot(k) {
    var W = G.walker, nd = st.node, C = G.city;
    if (!W || !nd || !C) return null;
    var half = C.halfV ? C.halfV[nd.i] : 10, side = (W.pos.x - nd.x) >= 0 ? 1 : -1;
    if (k === 0) return { x: nd.x, z: W.pos.z, name: '길 한가운데' };                       // 차도 한가운데
    if (k === 1) return { x: nd.x + side * (half - 1.0), z: W.pos.z, name: '길 가장자리' }; // 차도 맨 가장자리
    var sv2 = sideDir();
    return { x: W.pos.x + sv2[0] * 6, z: W.pos.z + sv2[1] * 6, name: '인도 오른쪽' };                             // 아이가 선 보도 위 앞쪽
  }
  function alleyNext() {
    st.alley = (st.alley === undefined ? 0 : st.alley) + 1;
    if (st.alley > 2) { st.alley = 0; heart(3); st.quizReady = true; setButton('❓ 맞혀 볼까요?', false); }
    alleyShow(st.alley);
  }
  function alleyShow(k, quiet) {
    var W = G.walker, sp = alleySpot(k), A = ALLEY[Math.min(k, 2)];
    if (W && sp) W.setMarker(sp);
    if (quiet) return;
    setBig(A.big, A.sub); say(A.say, true);
    if (A.ok) { TG.audio.totDing(); } else { TG.audio.totBoing(); }
    if (G.hud && G.hud.burst) G.hud.burst(A.burst);
  }

  // ---------- 🧊 얼음땡 ----------
  // 소유자(2026-09-12): 「얼음 땡을 더 실감나게 표현해야 할 듯해.」
  // 실감의 정체는 ① 화면이 얼어붙는다(파란 테두리 + ❄) ② 아이도 **토수니도** 딱 멈춘다 ③ 큰 글씨가 떨린다 ④ 소리가 다르다.
  // ⚠ **얼음은 인도에서** 한다 — 횡단보도 위에서 멈추는 것은 위험하고 법(시행규칙 별표2)과도 맞지 않는다.
  //    건너는 중에 빨간불이 되면 「멈춤」이 아니라 「다 건널 때까지 걸어요」다(다섯 걸음 마당이 그것을 가르친다).
  function iceLook(green) {
    document.body.classList.toggle('toticy', !green);
    var b = el('totBig'); if (b) b.classList.toggle('shiver', !green);
  }
  function toggleIce() {
    st.ice.green = !st.ice.green; st.ice.t = 0; st.ice.round++;
    if (st.ice.green) { say('green', true); TG.audio.totGo(); if (G.hud && G.hud.burst) G.hud.burst('🚶'); }
    else { say('red', true); TG.audio.totIce(); if (G.hud && G.hud.burst) { G.hud.burst('🧊'); G.hud.burst('❄️'); } }
    iceLook(st.ice.green); syncSignal(st.ice.green);
    G.punch = st.ice.green ? 0.35 : 0.6;                 // 화각 펀치 — 신호가 바뀌는 순간이 몸에 온다
    if (st.ice.round >= 2) { heart(1); st.waveT = 2.2; }
    if (st.ice.round >= 4) { heart(2); if (st.sayCd <= 0) say('iceGood', true); }
  }

  function holdHands() {
    st.held = true; heart(2);
    var W = G.walker; if (W) W.raiseHand(4);
    say('holdOk', true); TG.audio.totDing(); TG.audio.totClap(5);
    if (G.hud && G.hud.burst) G.hud.burst('🤝');
  }
  // 🚸 **원문 5단계**. 단추를 누를 때마다 한 걸음. **손을 안 잡았으면 잠긴다**(혼자 건너기 엔딩 없음).
  // ---------- 🎮 해보기(만약에) ----------
  // 소유자(2026-09-12): 「**화살표를 움직여서** 동작을 할 수 있게도 하고 걷기·뛰기·손 놓기 등 한 번씩 체험을 해서,
  // 만약 **손 놓고 뛰어갔다면 위험할 수도 있는 상황**을 보여주고, **안전을 확인해서 위험한 경우를 넘겼을 수도**를 보여줘야 함.
  // 게임 같지만 **스토리와 시뮬레이션이 결합**된 것임.」
  //  → 이 마당에서만 조작을 아이(선생님·아이 손가락)에게 넘긴다. 같은 자리에서 **두 갈래**를 보여 준다.
  //    ⓐ 손 놓고 뛰어 들어가면 → 차가 **끼익** 급제동해 멈춰 선다(아찔했다). **사고는 나지 않고 하트도 깎이지 않는다.**
  //    ⓑ 손 잡고 서다·보다 뒤 걸어서 건너면 → 차가 미리 **완전히 멈춰** 있다. 「위험할 수도 있었던 걸 우리가 피했어요.」
  function freeCtlOn(on) {
    st.freeCtl = !!on;
    document.body.classList.toggle('totfree', !!on);
    if (G.input) { G.input.runToggle = false; }
    var rb = el('btnRun');
    if (rb) { rb.classList.remove('on'); var ic = rb.querySelector('.ico'); if (ic) ic.textContent = '🚶'; }
  }
  function tryButton() {                                   // 큰 단추 = 손 잡기 ↔ 손 놓기
    var W = G.walker;
    st.held = !st.held;
    if (st.held) { if (W) W.raiseHand(6); say('holdOk', true); TG.audio.totDing(); if (G.hud && G.hud.burst) G.hud.burst('🤝'); }
    else { say('letGo', true); TG.audio.totBoing(); if (G.hud && G.hud.burst) G.hud.burst('✋'); }
    setButton(st.held ? '✋ 손 놓기' : '🤝 손 잡기', false);
  }
  // 아찔한 순간 — **부딪히지 않는다.** 차는 급제동해서 아이 앞에 선다(2차로 안쪽까지 들어오지 않는다).
  function nearMiss() {
    if (st.missCd > 0) return;
    st.missCd = 7; st.missN = (st.missN || 0) + 1;
    var W = G.walker, TR = G.traffic, nd = st.node;
    var car = null, best = 1e9;
    (TR && TR.cars ? TR.cars : []).forEach(function (c) {
      var d = Math.hypot(c.pos.x - W.pos.x, c.pos.z - W.pos.z);
      var cf = [Math.sin(c.heading), Math.cos(c.heading)];
      if ((W.pos.x - c.pos.x) * cf[0] + (W.pos.z - c.pos.z) * cf[1] < 0) return;   // 멀어지는 차는 뺀다
      if (d < best) { best = d; car = c; }
    });
    if (car) {
      car.v = Math.min(car.v, 3); car.brakeHard = 1.2;
      if (G.vfx) for (var k = -1; k <= 1; k += 2) G.vfx.puff(car.pos.x + k * 0.8, 0.25, car.pos.z, 0, 0.5, 0, 1.6, 1.2);
    }
    TG.audio.skidSoft && TG.audio.skidSoft();   // 영아 교실은 진짜 같은 끼익을 쓰지 않는다(무서운 소리 금지)
    TG.audio.horn && TG.audio.horn(false);
    G.slowmo = 1.1; G.punch = 0.9; G.shake = 0.5;
    if (G.hud) { if (G.hud.vignette) G.hud.vignette(0.55); if (G.hud.burst) G.hud.burst('⚠️', 5); }
    st.vigT = 1.4;   // 붉은 테두리는 1.4초만 — 겁을 주는 것이 아니라 「아찔했다」를 알리는 것이다
    setBig('😨 아찔했어요!', '손을 놓고 뛰면 운전하는 사람이 나를 못 봐요');
    say('miss', true);
    if (G.game && G.game.buzz) G.game.buzz([180, 70, 180]);
    // 아이를 인도로 되돌린다(사고는 나지 않는다) — 하트는 그대로
    if (W && st.stand) { W.teleport(st.stand.x, st.stand.z, st.heading0); W.v = 0; }
    st.held = false; setButton('🤝 손 잡기', false);
  }
  function safePass() {
    if (st.safeShown) return;
    st.safeShown = true;
    setBig('😊 안전하게 건넜어요', '위험할 수도 있었던 걸 우리가 피한 거예요');
    say('safe', true); TG.audio.totFanfare(); TG.audio.totClap(6); heart(5);
    if (G.hud && G.hud.burst) { G.hud.burst('⭐', 5); G.hud.burst('🎉', 3); }
    G.slowmo = 0.8; st.waveT = 3.0;
  }

  // ---------- 🚸 실제 횡단(개연성) ----------
  // 소유자(2026-09-12): 「초록불이 나오면 **땡 하며 횡단보도를 건너야** 하는데 … 현실성을 높이자.」
  // 그래서 얼음땡의 초록불과 다섯 걸음의 ⑤ 는 **정말로 횡단보도를 건넌다**.
  //  ① 앞(heading0)이 곧 횡단 방향이다 — 아이는 횡단보도 띠 가운데 x 에 서 있으므로 앞으로 걸으면 줄무늬 위를 간다.
  //  ② **건너는 동안 보행 초록을 붙잡는다**(syncSignal(true) 을 매 프레임) — 중간에 적색이 되면 아이를 길에 세우게 된다.
  //     시행규칙 별표2 도 「이미 건너는 사람은 신속히 건넌다」다. 절대 길 위에서 얼음하지 않는다.
  //  ③ 다 건너면 하트·박수 → **돌아선다**(다음 초록불에 되돌아 건넌다).
  function crossProgress() {
    var W = G.walker; if (!W || !st.stand || !st.fwd) return 0;
    return (W.pos.x - st.stand.x) * st.fwd[0] + (W.pos.z - st.stand.z) * st.fwd[1];
  }
  //  ⚠ 방향을 heading0 에서 그대로 받아 쓰면 **길 밖으로 「건너는」 일**이 생긴다(v0.9.81 실측):
  //     제자리 왕복(1.6m) 규칙이 아이를 돌려세운 채 다음 마당이 시작되면 횡단 방향이 도로 반대쪽을 향하고,
  //     아이는 28m 를 **인도와 블록 안쪽으로** 걸어갔다(건넌 거리 26.5m 로 검사도 통과했다 — 애들이 웃을 장면이다).
  //     그래서 **건너는 쪽은 기하로 정한다** — 늘 차도 중심을 향해, 건너편 보도까지.
  function crossSetup() {                                  // 지금 선 자리를 기준으로 횡단 방향·길이를 잡는다
    var W = G.walker, nd = st.node, C = G.city;
    st.stand = { x: W.pos.x, z: W.pos.z };
    var f0 = [Math.sin(st.heading0), Math.cos(st.heading0)];
    var vert = Math.abs(f0[0]) > Math.abs(f0[1]);           // 앞이 x 방향이면 남북(v) 도로를 건넌다
    var axis = vert ? 'v' : 'h', idx = vert ? (nd ? nd.i : 0) : (nd ? nd.j : 0);
    var lat = nd ? (vert ? st.stand.x - nd.x : st.stand.z - nd.z) : 16;   // 건너는 축에서 도로 중심까지
    var sgn = lat > 0 ? -1 : 1;                             // **차도를 가로질러** 건너편 보도로
    st.fwd = vert ? [sgn, 0] : [0, sgn];
    st.heading0 = Math.atan2(st.fwd[0], st.fwd[1]);         // 아이·카메라도 건널 쪽을 본다
    if (W && !st.freeCtl) W.heading = st.heading0;
    var back = Math.abs(lat);
    st.crossLen = (C && C.sideOff ? back + C.sideOff(axis, idx) + 1.0 : 32);   // 이 보도 → 건너편 보도
    st.crossAxis = axis;
  }
  function crossDone() {
    heart(5); say('crossOk', true); TG.audio.totFanfare(); TG.audio.totClap(6);
    G.slowmo = 0.9; G.punch = 0.8; st.waveT = 3.2;
    if (G.hud && G.hud.burst) { G.hud.burst('⭐', 6); G.hud.burst('🎉', 4); }
    if (G.vfx && G.walker) G.vfx.puff(G.walker.pos.x, 1.2, G.walker.pos.z, 0, 1.2, 0, 1.1, 1.4);
    st.heading0 = TG.wrapAngle(st.heading0 + Math.PI);      // 돌아선다 — 다음 초록불에 되돌아 건넌다
    crossSetup();
  }

  // 🚗 「초록불이라도 자동차가 **완전히 멈추었는지 확인 후** 건너기」(소유자 제공 어린이 교통안전수칙).
  // 보여 주려면 **멈춰 선 차**가 실제로 있어야 한다 — 경찰 수신호와 같은 장치(traffic.control.hand)로
  // 그 접근로의 차를 정지선 앞에 세운다(수신호는 신호기보다 우선 · 도로교통법 제5조). 급제동도 경적도 없다(traffic.quiet).
  function stopCarsForCross(on) {
    var C = G.city, nd = st.node, TR = G.traffic;
    if (!TR || !nd || !C) return;
    if (!TR.control) TR.control = { closed: [], hand: [] };
    if (!on) { TR.control.hand = []; return; }
    var ds = (st.crossAxis || 'h') === 'v' ? [0, 2] : [1, 3];         // 아이가 건너는 도로를 달리는 두 접근로
    TR.control.hand = [{ node: nd, d: ds[0] }, { node: nd, d: ds[1] }];
    if (!st.stopCar && TR.spawn) {                         // 교통량을 3분의 1로 줄여 두어 마침 아무도 없을 수 있다 — 한 대는 우리가 세운다
      var d0 = ds[0], f = TG.DIR_VEC[d0], sd = C.stopDist ? C.stopDist(nd, d0) : 12;
      st.stopCar = TR.spawn({ at: { x: nd.x - f[0] * (sd + 24), z: nd.z - f[1] * (sd + 24), d: d0, node: nd },
                              v: 5, cruise: 5, straight: true, type: 'sedan', trait: null, violator: false, laneIdx: 0 });
    }
  }

  function fiveStep() {
    var W = G.walker;
    if (!st.held) { say('notYet', true); TG.audio.totBoing(); setButton('손 잡기가 먼저!', true); return; }
    if (st.crossed) { say('crossOk', true); return; }
    if (st.stopT > 0) { say('count', true); TG.audio.totBoing(); return; }   // **3초 동안** 멈춘다 — 다 세기 전에는 다음으로 안 간다(구호 「3초 동안」)
    var step = st.five, F = FIVE[Math.min(step, 4)];
    if (step === 0) {                                   // ① 멈춤 = **한 발 뒤로 물러나** 3초를 센다(소유자 제공 자료 「신호를 기다릴 땐 한 발 뒤로 물러나기」)
      if (W) { W.v = 0; W.moving = false; }
      if (W && !st.backDone && st.node) { var nb = st.node, bx = W.pos.x - nb.x, bz = W.pos.z - nb.z, bl = Math.hypot(bx, bz) || 1;
        W.teleport(W.pos.x + bx / bl * 0.5, W.pos.z + bz / bl * 0.5, W.heading); st.backDone = true; }
      st.stopT = 3; TG.audio.totIce();
    }
    else if (step === 1) { if (W) W.lookScan = true; TG.audio.totCar(); }
    else if (step === 2) { if (W) W.raiseHand(16); TG.audio.totDing(); }
    else if (step === 3) { if (W) W.lookScan = true; TG.audio.totCar(); }
    else { st.walkGo = true; crossSetup(); if (W) W.lookScan = false; TG.audio.totGo(); heart(4); }   // **다 건널 때까지** 걷는다(시간이 아니라 거리)
    say(F.say, true);
    if (G.hud && G.hud.burst) G.hud.burst(F.burst);
    st.five = Math.min(5, step + 1);
    if (st.five >= 3) heart(3);
    setButton(st.five >= 5 ? '건너는 중…' : '하나 더!', false);
  }

  function beltClick() {
    st.belt = true; st.beltT = 3.2; heart(4);
    TG.audio.totBelt(); say('beltOk', true);
    if (G.hud && G.hud.burst) G.hud.burst('🔒');
  }
  function wearBright() {
    if (st.coat >= COATS.length) {                      // 옷을 다 입어 보면 **비 오는 날 · 투명 우산**
      var Wu = G.walker; st.umb = !!(Wu && Wu.setUmbrella && Wu.setUmbrella(true));   // 우산은 walker 가 만든다(어린이 교실과 같은 것)
      if (!st.rainOn && G.weather) { G.weather.set('rain'); st.rainOn = true; }
      setBig('🌂 투명 우산', '비 오는 날에는 앞이 잘 보이는 투명 우산');
      say('umbrella', true); TG.audio.totDing(); heart(5);
      if (G.hud && G.hud.burst) G.hud.burst('🌂');
      return;
    }
    var c = COATS[(st.coat++) % COATS.length];
    setCoat(c.color); heart(5);
    setBig('🌈 ' + c.name + ' 옷', '밝은 옷은 멀리서도 반짝 보여요');
    say('bright', true); TG.audio.totBoing();
  }


  // ---------- 🎮 직접 하기 — 화살표·스마트폰(소유자 2026-09-13) ----------
  // 「영아교실도 **화살표나 스마트폰으로도** 잘 작동되게 해줘. **인터액티브한 교통홍보 활동**이 되게.」
  // 그전에는 키보드가 아예 안 먹었고(큰 단추를 마우스로 누르는 것뿐), 아이는 화면이 걷는 것을 **보기만** 했다.
  //  ① **꾹 누르면 걷기** — 🚶 단추 · ↑ 키 · 스틱 위. 손을 떼면 선다. 얼음땡이 **몸으로** 된다.
  //     빨간불에 누르고 있으면 「얼음!」(야단치지 않는다 · 하트는 안 깎인다), 제때 떼면 「⭐ 잘 멈췄어요」.
  //  ② **고르는 칸을 손가락으로 누른다** — 인도·차도·횡단보도 / 골목길 / 밝은 옷 색. ← → 로 고르고 Space.
  //     세 곳을 다 본 뒤에는 **맞혀 보기**가 열린다. 틀리면 고른 곳을 보여 주고 같은 문제를 다시 낸다.
  //  ③ 10초 동안 아무도 안 누르면 **예전처럼 화면이 이끈다**(프로젝터 앞 선생님 진행은 그대로 된다).
  var QUIZ = {
    where: [
      { q: '❓ 사람이 걷는 곳은?',     say: '사람이 걷는 곳은 어디일까요? 눌러 보세요',   a: 0 },
      { q: '❓ 자동차가 다니는 곳은?', say: '자동차가 다니는 곳은 어디일까요?',           a: 1 },
      { q: '❓ 길을 건너는 곳은?',     say: '길을 건널 때는 어디로 갈까요?',              a: 2 },
    ],
    alley: [
      { q: '❓ 골목길은 어디로 걸을까?', say: '인도가 없는 골목길에서는 어디로 걸을까요?', a: 1 },
      { q: '❓ 인도에서는 어느 쪽?',     say: '넓은 길 인도에서는 어느 쪽으로 걸을까요?', a: 2 },
    ],
  };
  function chipItems(kind) {
    if (kind === 'where') return WHERE.map(function (w, i) { return { label: w.big, cls: 'w' + i }; });
    if (kind === 'alley') return [{ label: '🚗 길 한가운데', cls: 'a0' }, { label: '🚶 길 가장자리', cls: 'a1' }, { label: '➡️ 인도 오른쪽', cls: 'a2' }];
    if (kind === 'bright') return COATS.map(function (c) { return { label: '👕 ' + c.name, cls: 'cc', bg: '#' + ('00000' + c.color.toString(16)).slice(-6) }; });
    return null;
  }
  function chipsRender(kind, onIdx) {
    var e = el('totWhere'); if (!e) return;
    var items = chipItems(kind);
    if (!items) { e.style.display = 'none'; return; }
    var s = '';
    for (var i = 0; i < items.length; i++) {
      var cls = items[i].cls + (i === onIdx ? ' on' : '') + (st.kbFocus && i === st.focus ? ' focus' : '');
      s += '<span class="' + cls + '" data-i="' + i + '"' + (items[i].bg ? ' style="background:' + items[i].bg + '"' : '') + '>' + items[i].label + '</span>';
    }
    e.innerHTML = s; e.style.display = 'flex'; st.chipKind = kind; st.chipOn = onIdx;
  }
  function stageChips(id) {
    if (id === 'alley') chipsRender('alley', st.alley || 0);
    else if (id === 'bright') chipsRender('bright', -1);
  }
  function quizStart(kind) {
    st.quizReady = false;
    st.quiz = { kind: kind, list: QUIZ[kind], q: 0, wait: 0, ok: 0 };
    setButton('정답 보기', false);                                  // 큰 단추 = 선생님이 정답을 보여 준다
    askQuiz();
  }
  function askQuiz() {
    var Q = st.quiz; if (!Q) return;
    var it = Q.list[Q.q];
    if (G.walker && G.walker.setMarker) G.walker.setMarker(null);  // 답을 미리 짚지 않는다
    if (Q.kind === 'where') { whereBuild(); whereHighlight(-1); }
    chipsRender(Q.kind, -1);
    setBig(it.q, (G.input && G.input.isTouch) ? '👆 눌러서 골라요' : '👆 눌러서 골라요 · ← → 고르고 Space');
    say(it.say, true); TG.audio.totDing();
  }
  function quizAnswer(i) {
    var Q = st.quiz; if (!Q || Q.wait > 0) return;
    var it = Q.list[Q.q], ok = i === it.a, T2 = Q.kind === 'where' ? WHERE : ALLEY;
    if (Q.kind === 'where') whereShow(i, true); else { alleyShow(i, true); chipsRender('alley', i); }   // 고른 자리를 **보여 준다** — 틀려도 무엇을 골랐는지 배운다
    if (ok) {
      Q.ok++; heart(Math.min(5, 1 + Q.ok)); TG.audio.totFanfare(); G.slowmo = 0.5;
      if (G.hud && G.hud.burst) { G.hud.burst('⭐', 6); G.hud.burst('⭕', 2); }
      setBig('⭕ 맞았어요!', T2[i].sub); say('quizOk', true);
      Q.q++;
    } else {
      TG.audio.totBoing(); if (G.hud && G.hud.burst) G.hud.burst('🤔', 3);
      setBig('🤔 다시 볼까요?', T2[i].big + ' — ' + T2[i].sub); say('quizWrong', true);   // **하트는 깎지 않는다**(스펙) · 같은 문제를 다시 낸다
    }
    Q.wait = 2.6;
  }
  function quizDone() {
    var Q = st.quiz; st.quiz = null;
    setBig('🎉 다 맞혔어요!', Q.kind === 'where' ? '인도 · 차도 · 횡단보도' : '골목길은 가장자리 · 인도는 오른쪽');
    say('quizAll', true); TG.audio.totFanfare(); TG.audio.totClap(6); heart(Q.kind === 'where' ? 3 : 4);
    if (G.hud && G.hud.burst) G.hud.burst('🎉', 5);
    st.quizReady = true; setButton('❓ 한 번 더', false);
  }
  // 얼음땡을 **직접** 할 때의 말. 야단치지 않는다 — 막 빨간불이 된 1초는 손을 뗄 틈으로 준다.
  function iceFeedback(dt) {
    if (!st.manual) { st.msgT = 0; return false; }
    st.msgT = Math.max(0, (st.msgT || 0) - dt);
    var g = st.ice.green;
    if (!g && st.walkIn) {
      if (st.ice.t < 1.0) { st.caught = true; setBig('🧊 얼음!', '빨간불 — 멈춰요'); return true; }
      if (!st.oops) { st.oops = true; TG.audio.totBoing(); G.punch = 0.45; if (G.hud && G.hud.burst) G.hud.burst('🧊', 4); say('oops', true); }
      setBig('🧊 얼음! 멈춰요', '빨간불이에요 — 걷기를 멈춰요');
      return true;
    }
    if (!g && !st.walkIn && (st.oops || st.caught)) {
      st.oops = false; st.caught = false; st.msgT = 1.8; st.msg = ['⭐ 잘 멈췄어요!', '빨간불에는 얼음'];
      heart(2); TG.audio.totDing(); if (G.hud && G.hud.burst) G.hud.burst('⭐', 4); say('stopGood', true);
    }
    if (g) {
      st.oops = false; st.caught = false;
      if (st.walkIn) {
        st.goT = (st.goT || 0) + dt;
        if (st.goT > 1.2 && !st.goPraised) { st.goPraised = true; st.msgT = 1.8; st.msg = ['🚶 땡! 잘 걸어요', '초록불에 손 잡고 천천히']; heart(2); TG.audio.totDing(); if (G.hud && G.hud.burst) G.hud.burst('🚶', 3); say('goGood', true); }
      }
    } else { st.goT = 0; st.goPraised = false; }
    if (st.msgT > 0 && st.msg) { setBig(st.msg[0], st.msg[1]); return true; }
    return false;
  }
  function walkPadSync() {
    var S = STAGES[st.i] || null;
    var on = !!S && !st.freeCtl && (S.id === 'ice' || (S.id === 'cross' && st.walkGo && !st.crossed));
    if (st.padOn !== on) { st.padOn = on; document.body.classList.toggle('totwalkpad', on); }
  }
  // 꾹 누르면 걷기 — main.js 가 매 프레임 넣는다(↑·W · 🚶 단추 · 패드 십자 위 · 스틱 위)
  self.walkHold = function (on) {
    if (!st) return;
    if (on) { st.manual = true; st.idleT = 0; }
    st.walkIn = !!on;
  };
  // 고르는 칸을 눌렀다(손가락 · Space)
  self.pick = function (i) {
    if (!st) return false;
    var S = STAGES[st.i] || null; if (!S) return false;
    TG.audio.ui(); TG.haptic(TG.HAPTIC.tap);
    st.focus = i;
    if (S.id === 'where') { if (st.quiz) quizAnswer(i); else if (WHERE[i]) { st.where = i; whereShow(i); } return true; }
    if (S.id === 'alley') { if (st.quiz) quizAnswer(i); else if (ALLEY[i]) { st.alley = i; alleyShow(i); chipsRender('alley', i); } return true; }
    if (S.id === 'bright') {
      var c = COATS[i]; if (!c) return false;
      st.coat = Math.max(st.coat, i + 1); setCoat(c.color); heart(5);
      setBig('🌈 ' + c.name + ' 옷', '밝은 옷은 멀리서도 반짝 보여요'); say('bright', true); TG.audio.totDing();
      if (G.hud && G.hud.burst) G.hud.burst('✨', 4);
      chipsRender('bright', i); return true;
    }
    return false;
  };
  // 키보드: Space·Enter = 큰 단추(칸을 고르고 있으면 그 칸) · ← → = 칸 고르기
  self.key = function (name) {
    if (!st) return false;
    var S = STAGES[st.i] || null;
    var kind = S && (S.id === 'where' || S.id === 'alley' || S.id === 'bright') ? S.id : null;
    if (name === 'left' || name === 'right') {
      if (!kind) return false;
      var n = chipItems(kind).length;
      st.focus = st.kbFocus ? (st.focus + (name === 'left' ? -1 : 1) + n) % n : (name === 'left' ? n - 1 : 0);
      st.kbFocus = true; TG.audio.ui();
      chipsRender(kind, st.chipOn === undefined ? -1 : st.chipOn);
      return true;
    }
    if (name === 'act') { if (kind && st.kbFocus) return self.pick(st.focus); return self.act(); }
    return false;
  };
  self.prev = function () { if (!st) return false; if (st.i > 0) { st.i -= 2; st.done = false; next(); } return true; };
  self.jump = function (n) { if (!st || n < 0 || n >= STAGES.length) return false; st.i = n - 1; st.done = false; next(); return true; };

  // ---------- 매 프레임 ----------
  self.update = function (dt) {
    if (!st) return;
    st.t += dt; st.sayCd -= dt;
    if (st.manual && !st.walkIn) { st.idleT += dt; if (st.idleT > 10) st.manual = false; }   // 10초 손을 안 대면 다시 화면이 이끈다
    if (st.quiz && st.quiz.wait > 0) { st.quiz.wait -= dt; if (st.quiz.wait <= 0) { if (st.quiz.q >= st.quiz.list.length) quizDone(); else askQuiz(); } }
    walkPadSync();
    var S = STAGES[st.i] || null, W = G.walker;
    // 아이는 보도 위를 **좁게** 왔다 갔다 한다(집에서 1.6m 넘으면 돌아선다 — 교실 얼음땡은 제자리걸음에 가깝다). **건너는 중에는 돌아서지 않는다.**
    // ⚠ v0.9.77 에서 아이를 횡단보도 앞 1.4m 로 당겨 놓고 왕복 폭을 7m 로 두었더니
    //   앞으로 걷자마자 연석(적색 횡단보도)에 막혀 **제자리에서 꼼짝 못 했다**(소유자 신고 「전혀 움직이지를 않네」).
    //   그래서 ① 자리를 4m 뒤로 물리고 ② 왕복 폭을 1.6m 로 줄이고(화면 구도도 흔들리지 않는다) ③ **막히면 곧바로 돌아선다**(아래 stuck 감지).
    var S0 = STAGES[st.i] || null;
    var crossStage = !!(S0 && (S0.id === 'ice' || S0.id === 'cross')) || !!st.freeCtl;   // 🎮 해보기: 조작이 아이 손에 있으니 방향을 잡아 주지 않는다   // 건널 마당에서는 **앞으로 곧게** 간다(왕복·막힘 반전 없음)
    if (W && st.home && !crossStage) {
      if (!(st.walkT > 0)) {
        var dxh = W.pos.x - st.home.x, dzh = W.pos.z - st.home.z;
        if (Math.hypot(dxh, dzh) > 1.6) {
          var away = dxh * Math.sin(st.heading0) + dzh * Math.cos(st.heading0);
          if (away > 0) st.heading0 = TG.wrapAngle(st.heading0 + Math.PI);
        }
        // 막힘 감지: 걸어야 하는데 0.5초 동안 5cm 도 못 갔으면 돌아선다(연석·시설물에 코를 박고 서 있지 않게)
        if (self.walking()) {
          st.stuckT = (st.stuckT || 0) + dt;
          if (st.stuckT > 0.5) {
            var lp = st.lastPos || { x: W.pos.x, z: W.pos.z };
            if (Math.hypot(W.pos.x - lp.x, W.pos.z - lp.z) < 0.05) st.heading0 = TG.wrapAngle(st.heading0 + Math.PI);
            st.lastPos = { x: W.pos.x, z: W.pos.z }; st.stuckT = 0;
          }
        } else { st.stuckT = 0; st.lastPos = { x: W.pos.x, z: W.pos.z }; }
      }
    }
    if (W && !st.freeCtl) W.heading = st.heading0;                        // 방향 고정(카메라·조작이 같은 값을 본다) — 🎮 해보기에서는 아이가 직접 돈다
    // 곰돌이 토수니: 아이 옆에 붙어 따라 걷는다(손을 잡으면 더 가까이)
    var frozen = !!(S && S.id === 'ice' && st.ice && !st.ice.green);   // 얼음! — 토수니도 같이 멈춘다(실감)
    if (st.bear && W && !frozen) {
      var h0 = st.heading0, f = [Math.sin(h0), Math.cos(h0)], r = [-f[1], f[0]], gap = st.held ? 0.8 : 1.3;
      var bx = W.pos.x - r[0] * gap, bz = W.pos.z - r[1] * gap;
      if (Math.hypot(bx - st.bear.pos.x, bz - st.bear.pos.z) > 0.45) st.bear.goTo(bx, bz, Math.max(1.0, W.v + 0.3));
      st.bear.lookAtPos(W.pos); st.bear.smile = true;
      st.bear.update(dt, TG.audio.speaking === 'kid');
    }
    castUpdate(dt, S);
    if (!S) return;
    if (S.id === 'where') {
      hideSignal();
      if (!st.quiz && st.sayCd <= 0 && st.t > 9) say(WHERE[Math.min(st.where || 0, 2)].say);
    } else if (S.id === 'ice') {
      var prog = crossProgress(), onRoad = prog > 0.8 && prog < st.crossLen - 0.8;   // 횡단보도 위에 있다
      if (onRoad) {                                        // **건너는 중에는 초록을 붙잡는다** — 길 위에서 얼음하지 않는다(별표2)
        syncSignal(true); st.ice.green = true; iceLook(true);
        setSignal(true, null);
        setBig('🚸 손 잡고 건너요', '다 건널 때까지 걸어요 · 뛰지 않아요');
        if (st.sayCd <= 0) say('crossing');
        if (prog >= st.crossLen - 1.0) { st.ice.t = 0; crossDone(); }
      } else {
        st.ice.t += dt;
        var span = st.ice.green ? 9 : 6;
        if (st.ice.t > span) {                             // 선생님이 안 눌러도 저절로 바뀐다(놀이가 끊기지 않게)
          st.ice.t = 0; st.ice.green = !st.ice.green; st.ice.round++;
          say(st.ice.green ? 'green' : 'red', true);
          if (st.ice.green) { TG.audio.totGo(); if (G.hud && G.hud.burst) G.hud.burst('🚶'); }
          else { TG.audio.totIce(); if (G.hud && G.hud.burst) { G.hud.burst('🧊'); G.hud.burst('❄️'); } }
          iceLook(st.ice.green); syncSignal(st.ice.green); G.punch = st.ice.green ? 0.3 : 0.55;
        }
        setSignal(st.ice.green, span - st.ice.t);
        var cnt = st.ice.round > 0 ? ' · ' + st.ice.round + '번' : '';
        if (!iceFeedback(dt)) setBig(st.ice.green ? '🚶 땡! 건너요' : '🧊 얼음! 딱 멈춰요', (st.ice.green ? (st.manual ? '초록불 — 꾹 누르고 걸어요' : '초록불 — 손 잡고 걸어서 · 🚶 꾹 누르면 내가 걸어요') : '빨간불 — 한 발 뒤로 물러서서') + cnt);
        if (W && !st.ice.green) { W.v = 0; W.moving = false; }
        if (st.ice.round >= 2) heart(1);
        if (!st.ice.green && st.ice.round >= 1 && st.sayCd <= 0 && st.ice.t > 2.5) say('back');   // 기다릴 때는 한 발 뒤로(소유자 제공 자료)
      }
    } else if (S.id === 'tryme') {
      // 🎮 해보기: 조작은 아이 손에 있다. 같은 자리에서 두 갈래를 **몸으로** 겪는다.
      setSignal(true, null); syncSignal(true);              // 이 마당은 초록불로 둔다 — 배울 것은 「손 잡고 천천히」다
      st.missCd = Math.max(0, (st.missCd || 0) - dt);
      if (st.vigT > 0) { st.vigT -= dt; if (st.vigT <= 0 && G.hud && G.hud.vignette) G.hud.vignette(0); }
      var pl = W ? TG.walkerPlace(G.city, G.signals, W.pos.x, W.pos.z) : null;
      var onCross = !!(pl && pl.where === 'crosswalk'), onRoad2 = !!(pl && (pl.where === 'road' || pl.where === 'box'));
      var running = !!(W && W.running && W.v > 1.9);
      var nearNode = !!(st.node && W && Math.hypot(W.pos.x - st.node.x, W.pos.z - st.node.z) < 45);
      if (nearNode && (onCross || onRoad2) && (!st.held || running)) nearMiss();          // ⓐ 손 놓고 · 뛰어서 들어갔다 → 아찔한 순간
      else if (onCross && st.held && !running) {                              // ⓑ 손 잡고 걸어서 건넌다
        if (crossProgress() >= (st.crossLen || 32) * 0.55) safePass();
      }
      if (W && st.stand) {                                  // 교실 울타리 — 선생님 눈앞을 벗어나지 않는다
        var dxf = W.pos.x - st.stand.x, dzf = W.pos.z - st.stand.z, df = Math.hypot(dxf, dzf);
        if (df > 14) {
          W.teleport(st.stand.x + dxf / df * 14, st.stand.z + dzf / df * 14, W.heading); W.v = Math.min(W.v, 0.6);
          if (st.farCd === undefined || st.farCd <= 0) { st.farCd = 6; say('tooFar', true); setBig('🧑‍🏫 선생님 곁에서', '너무 멀리 가지 않아요'); }
        }
        st.farCd = (st.farCd || 0) - dt;
      }
      if (!st.tryHint && st.t > 1.0) { st.tryHint = true; say('tryme', true); }
      if (st.missCd <= 0 && !st.safeShown && st.sayCd <= 0 && st.t > 14) say(st.held ? 'crossing' : 'letGo');
      if (st.missCd > 3.2) { /* 아찔한 자막을 그대로 둔다 */ }
      else if (!st.safeShown) setBig(st.held ? '🤝 손 잡고 천천히' : '✋ 손을 놓았어요', st.held ? '화살표로 걸어서 건너요 · 뛰지 않아요' : '혼자 뛰어가면 위험해요 — 다시 손을 잡아요');

    } else if (S.id === 'alley') {
      hideSignal();
      if (!st.quiz && st.sayCd <= 0 && st.t > 10) say(ALLEY[Math.min(st.alley || 0, 2)].say);

    } else if (S.id === 'hold') {
      hideSignal();
      setBig(st.held ? '🤝 손 잡고 걸어요' : '🐻 토수니 손을 잡아요', st.held ? '이제 건널 수 있어요' : '단추를 눌러 손을 잡아요');
      if (!st.held && st.sayCd <= 0 && st.t > 7) say('hold');
    } else if (S.id === 'cross') {
      setSignal(true, null);                          // **초록불이어도** 다섯 걸음을 지킨다 — 이 마당의 요점
      var F2 = FIVE[Math.min(st.five, 4)];
      if (st.stopT > 0) st.stopT -= dt;
      if (!st.held) setBig('🐻 아직이야', '어른 손을 먼저 잡아요');
      else if (st.crossed) setBig('🎉 다 건넜어요', CHANT);
      else if (st.stopT > 0) setBig('🛑 ' + Math.ceil(st.stopT) + '초', '하나 · 둘 · 셋 — 멈춰서 세어요');
      else if (st.walkGo && st.manual && !st.walkIn && !self.crossing()) setBig('🚶 꾹 누르면 건너요', '손 잡고 · 뛰지 않고 천천히');
      else setBig('🚸 ' + F2.big, F2.sub);
      if (st.stopT > 0 && st.stopCnt !== Math.ceil(st.stopT)) { st.stopCnt = Math.ceil(st.stopT); TG.audio.totDing(); }
      if (st.walkGo || self.crossing()) {              // ⑤ 손 잡고 천천히 — **실제로** 횡단보도를 건넌다
        syncSignal(true);                              // 건너는 동안 보행 초록을 붙잡는다(길 위에서 적색이 되면 안 된다)
        if (!st.crossed && crossProgress() >= (st.crossLen || 32) - 1.0) {
          st.crossed = true; st.walkGo = false; setButton('🎉 잘했어요!', false);
          crossDone();
        }
      }
      if (!st.held && st.sayCd <= 0 && st.t > 12) say('run');                       // 혼자 뛰어나가지 않아요(소유자)
      else if (st.sayCd <= 0 && st.t > 26 && !st.crossed) say(st.t > 40 ? 'play' : 'phone');   // 스마트폰·이어폰 · 공놀이·장난

    } else if (S.id === 'belt') {
      hideSignal();
      st.beltT -= dt;
      setBig(st.beltT > 0 ? '🔒 딸깍! 맸어요' : '🔒 안전벨트 매요', '차에 타면 꼭!');
      if (st.sayCd <= 0 && st.t > 8) say('belt');
    } else if (S.id === 'bright') {
      hideSignal();
      if (st.coat === 0) { setBig('🌈 밝은 옷', '밤에는 어두운 옷이 잘 안 보여요'); if (st.t > 7 && st.sayCd <= 0) say('dark'); }
    }
    // 건너는 중(손 잡고 다섯 걸음)에는 시간이 지나도 넘기지 않는다 — 아이가 다 건너는 것을 보여 준다.
    // 그리고 **차도 위에 아이를 세워 둔 채로 마당을 바꾸지 않는다** — 화면이 바뀌면 아이가 길 가운데 남는다.
    //  · 얼음땡·다섯 걸음: 다 건널 때까지 기다린다(초록을 붙잡고 걷는 중이다 — 시행규칙 별표2)
    //  · 그 밖의 마당: 선생님이 손을 잡고 **인도로 데려온 뒤** 넘어간다
    if (st.t > S.sec && !(S.id === 'cross' && st.held && !st.crossed)) {
      var pg = crossProgress(), midRoad = pg > 0.8 && pg < (st.crossLen || 32) - 0.8;
      if (!midRoad || (S.id !== 'ice' && S.id !== 'cross')) next();
    }
  };

  // 걷는 때: 얼음땡의 초록불 · 다섯 걸음의 ⑤(건너는 중). 그 밖에는 제자리.
  self.walking = function () {
    if (!st) return false;
    var S = STAGES[st.i] || null; if (!S) return false;
    var prog = crossProgress(), onRoad = prog > 0.8 && prog < (st.crossLen || 32) - 0.8;
    if (onRoad) return true;                                   // **길 위에서는 멈추지 않는다**(별표2 · 시행규칙)
    if (S.id === 'cross') return st.walkGo === true && (!st.manual || st.walkIn);        // 직접 할 때는 **누르는 동안만** 걷는다(길 위에서는 위에서 이미 계속 걷는다)
    if (S.id === 'ice') return !!(st.ice && st.ice.green) && (!st.manual || st.walkIn);
    return false;
  };
  self.freeControl = function () { return !!(st && st.freeCtl); };   // 🎮 해보기 — 조작이 아이 손에 있다
  self.crossing = function () { if (!st) return false; var p = crossProgress(); return p > 0.8 && p < (st.crossLen || 32) - 0.8; };
  self.stageName = function () { var S = STAGES[st && st.i]; return S ? S.emoji + ' ' + S.name : ''; };
  self.stageCount = STAGES.length;
  self.fiveCount = FIVE.length;
};
