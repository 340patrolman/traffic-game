// 게임 루프·규칙·카메라·점수·인트로. 여기서 모든 모듈을 잇는다.
(function () {
  var C = TG.CONFIG;
  var G = TG.game = { state: 'boot', score: 0, timeLeft: C.SHIFT_SECONDS, cfg: C, laws: null, stats: null, paused: false, pauseReasons: {} };
  var renderer, scene, camera, canvas, city, world, terrain, signals, traffic, peds, player, input, enforcement, minimap, weather, hud = TG.hud;
  var settings = TG.save.get('settings', { hints: true, stopbar: true, sound: true, car: 'sedan' });
  if (typeof settings.hints !== 'boolean') settings = { hints: true, stopbar: true, sound: true, car: 'sedan' };
  // v2: 소유자 「운전이 너무 예민·어렵다」 → 차선 유지 보조·초보 운전 보조(자동 감속)를 모두에게 켠다(옛 저장값 무시)
  if ((settings.v || 0) < 2) { settings.assist = true; settings.easy = true; settings.v = 2; TG.save.set('settings', settings); }
  if (settings.cam !== 'cockpit') settings.cam = 'chase';
  if (settings.car === 'radar') settings.car = 'sedan';   // v0.10.214 에서 뺀 「속도측정 순찰차」를 골라 두었던 기기 — 같은 쏘나타로
  if (!C.CARS[settings.car] && settings.car !== 'random') settings.car = 'random';
  if ((settings.v || 0) < 3) { settings.car = 'random'; settings.weather = 'auto'; settings.v = 3; TG.save.set('settings', settings); }   // v3: 소유자 「모두 랜덤, 날씨는 현재와」 → 차량 랜덤·날씨 자동(시계·계절, 티북 연동이면 실제 날씨)
  function el(id) { return document.getElementById(id); }
  var rules = {}, camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camInit = false;
  var vfx = null, vfxT = 0, flares = null, response = null;   // 차량 감각 입자·플레어(js/vfx.js) · 대응 원칙(js/response.js)
  var cine = null;   // 인트로 연출(js/intro.js)
  var facil = null;   // 교통시설 관리(js/facil.js): 교차로 녹색 시간 · 무인 단속 장비
  var layers = null;  // 지도 레이어(js/layers.js): 사고 자료를 도로 위에 쌓아 본다
  var DIRN_KO = ['남행', '동행', '북행', '서행'];   // 방위 0..3
  var junction = null, duty = null, chase = null;   // 교차로 근무(하차 근무): junction = 대기·꼬리물기 측정과 채점(js/junction.js), duty = 제어함·상황 상태
  var walker = null, walk = null, rail = null;   // 보행자 모드(walk/kid): walker = 도보 경찰관/어린이, walk = 규칙·목적지 상태. rail = 철길건널목
  var exitScn = null;   // 하차 연출(후방 확인 → 문 열고 → 비켜 서기). 연출 동안에는 조작을 받지 않는다
  function actor() { return walker || player; }   // 화면의 「나」: 보행자 모드면 걷는 경찰관, 아니면 순찰차
  // 도보 상태: 보행 모드·어린이 교실·교차로 근무는 처음부터 도보, 순찰·자유 주행에서는 하차(G.afoot)하면 도보가 된다.
  // 교차로 근무는 **하차 근무**다 — 순찰차로 와서 갓길에 세우고 내린다(소유자: 「하차근무가 좋을지 싶네」).
  // 그래서 duty 는 여기서 뺀다. 내리기 전까지는 「차 안」이고, 내리면 G.afoot 이 켜진다.
  function onFoot() { return G.mode === 'walk' || G.mode === 'kid' || G.mode === 'tot' || G.mode === 'bike' || G.afoot === true; }
  G.actor = actor;
  // 차량 선택 「랜덤」: 근무마다 다른 순찰차
  function carSpec(id) { if (id === 'random' || !C.CARS[id]) { var ks = Object.keys(C.CARS); return C.CARS[ks[Math.floor(Math.random() * ks.length)]]; } return C.CARS[id]; }
  var lastT = 0, penaltyTotal = 0, penaltyCount = {};
  var isStress = /[?&]stress=1/.test(location.search), isTest = /[?&]test=1/.test(location.search), noIntro = /[?&]nointro=1/.test(location.search), noRender = /[?&]norender=1/.test(location.search);
  var intro = { t: 0, lines: [], idx: -1, done: false };
  var BOOT = window.TG_BOOT || { pressed: null, ready: false, cb: null, bar: function () {} };   // 시작 화면(index.html 의 짧은 스크립트)이 먼저 뜨고 먼저 눌린다
  var FALLBACK_PURPOSE = '도로에서 일어나는 교통상의 위험과 장해를 방지하고 제거하여 안전하고 원활한 교통을 확보한다';

  function log(m) { console.log('[TG] ' + m); }

  // ⏱ (v0.10.217) 여는 일을 열한 토막으로 나눈다 — 한 번에 몰아 하면 그동안 화면이 굳어 「눌러서 시작」도 안 눌리고 예고편도 못 튼다.
  //  하는 일과 차례는 전과 같다. 검사(?test=1)는 전처럼 한 번에 한다. 토막 사이에 쓰는 값은 이 파일 위쪽 변수에 둔다(토막 안 var 는 그 토막에서만 산다).
  function init() {
    var STEPS = [
    [4, '화면을 여는 중', function () {
    canvas = document.getElementById('game');
    input = new TG.Input();
    G.input = input;   // 영아 교실(tot.js)·어린이 교실이 터치 기기인지·달리기 토글을 본다 — v0.9.85 까지 안 넘겨 줘서 항상 undefined 였다
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: noRender });
    applyQuality();
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = input.isTouch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 1, 0.5, 2600);

    if (TG.Skin && TG.Skin.on) TG.Skin.open(renderer, scene, camera, settings.hq === true, input.isTouch);   // 🖼 사실적인 그림층
    }],
    [10, '길을 까는 중', function () {
    city = TG.buildCity(C);
    if (TG.warp) TG.warp.setGrid(city.xs, city.zs);   // 고무판 변환의 목표 격자(자료가 없으면 ok=false 로 종전대로)
    // **순서가 중요하다.** world 가 terrain 보다 먼저 만들어지면 `city.exitFor` 가 아직 null 이라
    // 연결로에서 들어오는 접근로에 차량 신호등이 안 세워졌다 — 강남역·고속터미널·이수역·예술의전당·
    // 잠원역·방배로 신반포로 여섯 곳이 사거리인데 신호등이 3개뿐이었다(소유자: 「사거리 신호등이 표현 안된곳도 있고」).
    // world.js 는 terrain 을 전혀 쓰지 않으므로 terrain 을 먼저 만들고 붙인 뒤 world 를 만든다.
    terrain = TG.buildTerrain(scene, city, C);
    city.attachTerrain(terrain);
    }],
    [38, '길을 까는 중', function () {
    world = TG.buildWorld(scene, city, C);
    }],
    [48, '거리를 나누는 중', function () {
    // 🧱 서초구 1:1 전역처럼 큰 지도는 정적 메시를 600m 조각으로 나눈다(카메라가 못 보는 칸·안개 너머 칸을 건너뛴다) — 작은 지도는 그대로
    (function () {
      var span = Math.max(city.xs[city.xs.length - 1] - city.xs[0], city.zs[city.zs.length - 1] - city.zs[0]);
      if (span < 1500 || !TG.tileSplit) return;
      var r = TG.tileSplit(scene, 600, 3000, 700);
      G.tiles = r.meshes; log('큰 지도: 정적 메시 ' + r.split + '개를 조각 ' + r.meshes.length + '개로 나눴다');
    })();
    }],
    [54, '하늘을 그리는 중', function () {
    if (TG.EnvMap && !(TG.Skin && TG.Skin.on)) TG.EnvMap.init(renderer);   // ✨ 반사 환경 — weather.set 이 날씨별로 구워 건다(파일 0)
    weather = new TG.Weather(scene, world, terrain, city, renderer); G.weather = weather;
    if (!TG.WEATHERS[settings.weather]) settings.weather = 'auto';
    // 티북 연동: 티북의 「교통경찰GAME」 링크가 ?w=날씨종류&temp=기온&t=테마 를 붙여 오면 그 값으로 시간대·날씨를 맞춘다(설정보다 우선, 이번 실행만)
    (function () {
      var q = new URLSearchParams(location.search), w = q.get('w'), temp = q.get('temp'), th = q.get('t');
      if (!w && !temp && !th) return;
      var name = weather.fromTBook(w, temp, th);
      G.tbLink = { kind: w || '', temp: temp !== null && temp !== '' && !isNaN(parseFloat(temp)) ? Math.round(parseFloat(temp)) : null, theme: th || '', preset: name };
      log('티북 연동 날씨: ' + JSON.stringify(G.tbLink));
    })();
    weather.set(G.tbLink ? G.tbLink.preset : settings.weather);
    }],
    [62, '차와 사람을 세우는 중', function () {
    vfx = new TG.VFX(scene); G.vfx = vfx;
    signals = new TG.Signals(city, world, C);
    var rngNow = TG.makeRNG((Date.now() & 0xffff) + 1), rng = function () { return rngNow(); };
    // 🧪 시뮬레이션: 근무를 시작할 때마다 교통·행인 난수도 같은 씨앗으로 되돌린다(아래 start)
    G.reseedWorld = function (s) { rngNow = TG.makeRNG(s >>> 0); };
    traffic = new TG.Traffic(scene, city, signals, C, rng); traffic.terrain = terrain;
    rail = new TG.Rail(scene, terrain, terrain.conns[3], 22, C); traffic.rail = rail; G.rail = rail;   // 철길건널목: 서초대로 연장(서초IC 방향) 교외 구간
    peds = new TG.Peds(scene, city, signals, C, rng);
    traffic.peds = peds; peds.traffic = traffic;
    traffic.onEvent = onTrafficEvent; peds.onEvent = onPedEvent;
    traffic.vfx = vfx;   // 도주 차량의 먼지(급가속·급감속) — 먼지만 따라가도 쫓을 수 있다
    G.scene = scene; G.camera = camera;
    G.city = city; G.traffic = traffic; G.peds = peds; G.signals = signals; G.hud = hud; G.world = world; G.terrain = terrain;
    }],
    [68, '신호와 시설을 놓는 중', function () {
    facil = new TG.Facil(G, city, signals, C, scene); G.facil = facil;
    if (TG.Ghost) G.ghost = new TG.Ghost(scene);   // 👻 서킷 고스트(v0.10.139) — 최고 랩을 반투명 순찰차로
    if (TG.WhatIf) G.whatIf = new TG.WhatIf(G);   // 🧪 만약에(v0.10.121) — 같은 판 두 번 · 조건 하나   // 교통시설 관리(신호 녹색 시간 · 무인 단속 장비)
    traffic.onFlag = function (car, type, node) { if (facil && facil.onFlag) facil.onFlag(type, node); };   // 📈 효과 기록(v0.10.62)
    // 🚌 G.brt = 중앙버스전용차로·중앙 정류장(v0.10.68 · 서초구 1:1 · js/brt.js)
    layers = new TG.Layers(G, city, C, scene); G.layers = layers; if (TG.Brt) G.brt = new TG.Brt(G, city, C, scene); if (TG.Hood) G.hood = new TG.Hood(G); if (TG.Dex) G.dex = new TG.Dex(G); if (TG.ShareCard) G.share = new TG.ShareCard(G);   // 🗺 동네 안전 지수(#6) · 📚 도감(#8)
          // 지도 레이어(TAAS 사고 자료 · 어린이보호구역 · 단속 장비 · 시뮬레이션 위험도)

    }],
    [74, '화면을 맞추는 중', function () {
    hud.init(settings);
    hud.showTouch(true);   // 원형 조작판·경광등 버튼은 PC(마우스)에서도 항상 보인다
    document.body.classList.toggle('desktop', !input.isTouch);
    minimap = new TG.Minimap(document.getElementById('minimap'), city, terrain); G.minimap = minimap;
    // 근무 일지 + 오답 노트는 **처음부터** 있어야 한다 — 타이틀 화면에도 누적 기록이 뜬다.
    if (TG.Career) G.career = new TG.Career(G);
    // 🎖 칭찬·콤보·등업도 **처음부터** — 타이틀에 계급이 뜨고, 근무를 넘겨도 경험치는 이어진다
    if (TG.Praise) G.praise = new TG.Praise(G);
    // 🏫 교통안전 교실 레벨업 — 세 교실의 미션을 제대로 마치면 오른다(classlv.js · 검사 모드는 창 없이 기록만)
    if (TG.ClassLv) { G.classLv = new TG.ClassLv(G); G.clvQuiet = isTest; }
    G.hotOff = isTest; G.dailyOff = isTest; if (TG.Daily) G.daily = new TG.Daily(G);   // 📅 오늘의 임무 — 매일 바뀌는 작은 목표 셋(검사 모드는 쌓지 않는다)
    // 👁 두 시점 되돌려 보기 — 「하지 말라는 걸 하면 무슨 일이 벌어지는가」(아이 눈 · 운전자 눈)
    if (TG.Replay) G.replay = new TG.Replay(G);
    if (TG.StopCam) G.stopcam = new TG.StopCam(G);
    if (TG.StopWork) G.stopwork = new TG.StopWork(G);   // 👮 하차 단속(v0.10.214)
    if (TG.Cinema) G.cinema = new TG.Cinema(G);
    if (TG.Inspect) G.inspect = new TG.Inspect(G);
    if (TG.SchoolTime) { G.school = new TG.SchoolTime(G); later(function () { G.school.load('data/schooltime.json'); }); }
    if (TG.Pop) { G.pop = new TG.Pop(G); later(function () { G.pop.load('data/pop-seocho.json'); if (G.pop.loadDong) G.pop.loadDong('data/dong-seocho.json'); }); }
    if (TG.DongRisk && !G.dongRisk) later(function () { G.dongRisk = new TG.DongRisk(); });
    if (TG.SegRisk && !G.segRisk) later(function () { G.segRisk = new TG.SegRisk(); });
    // 👥 동별 인구·연령(행안부) · 📊 동네별 사고율(v0.10.132 — 화면 참고용 · 시뮬 입력 아님)
    if (TG.Risk) { G.risk = new TG.Risk(G); later(function () { G.risk.load('data/incidents-seocho.json'); }); }
    // 🏛 국가유산(역사·흥미) · 📍 이 자리(종합 조회) — v0.10.32
    if (TG.Heritage) {
      G.heritage = new TG.Heritage();
      later(function () { G.heritage.load('data/heritage-seocho.json', function (err, placed, all) {
        if (!err) console.log('[TG] 국가유산 ' + all + '건(이 지도에 찍히는 것 ' + placed + ') · ' + G.heritage.src());
      }); });
    }
    // 🏙 도시 공공데이터(v0.10.44) — 행사·축제·집회·교통량·단속 카메라. 지도 항목에 적힌 것만 읽는다(기본 지도는 없음)
    if (TG.Ontology) { G.onto = new TG.Ontology(G); later(function () { G.onto.load(TG.MAP_ENTRY); }); }   // 🧭 정체 원인 온톨로지(v0.10.70 · 1단계 — 읽기만)
    if (TG.CityData) { G.citydata = new TG.CityData(G); if (minimap) minimap.cd = G.citydata; later(function () { G.citydata.load(TG.MAP_ENTRY, function () { if (G.state === 'title' && G.areaPicker) { var an = document.getElementById('areaName'); if (an) an.textContent = G.areaPicker.label(); if (G.hubMapLabel) G.hubMapLabel(); } }); }); }
    if (TG.JamPuzzle) G.jam = new TG.JamPuzzle(G);   // 🧩 꼬리물기 풀기
    if (TG.Here) G.here = new TG.Here(G);          // 📍 이 자리 — 지도가 품은 자료를 그 자리 기준으로 모아 보인다
    // 🏢 실제 건물 윤곽(1:1 지도 전용) — 지도 항목에 buildings 가 있을 때만
    if (TG.RealBuild) {
      G.realBuild = new TG.RealBuild();
      var bf = (TG.MAP_ENTRY && TG.MAP_ENTRY.buildings) || (TG.MAP && TG.MAP.buildings) || null;
      if (bf && location.protocol.indexOf('http') === 0) {
        fetch(bf).then(function (r) { return r.json(); }).then(function (jb) {
          G.realBuild.build(scene, jb, terrain, city, isTest ? null : function (inf) { built(inf); }); if (isTest) built(G.realBuild.info());
          function built(inf) {
          // 큰 지도: 건물도 600m 조각으로(안개 너머·화면 밖은 건너뛴다)
          var spanB = Math.max(city.xs[city.xs.length - 1] - city.xs[0], city.zs[city.zs.length - 1] - city.zs[0]);
          // 🗺 미니맵에 **실제 주요 장소**(v0.10.43) — 이름 있는 OSM 건물 가운데 공공·큰 시설을 넓은 것부터. 가짜 랜드마크 블록 대신이다.
          if (minimap && minimap.addLabels && G.realBuild.named) {
            var KEY = /법원|검찰|병원|도서관|예술의전당|터미널|구청|경찰서|소방서|대학교|초등학교|중학교|고등학교|주민센터|우체국|체육|운동장|시민의숲|기념관|대법원/;
            var pick = [], seen = {};
            G.realBuild.named().filter(function (b) { return KEY.test(b.name) && b.ar > 800; }).sort(function (a, b) { return b.ar - a.ar; }).forEach(function (b) {
              var nm = String(b.name).replace(/\([^)]*\)/g, '').replace(/\s+(본관|별관|신관|구관|[0-9]+동|[A-Z]동|주차장|강당|체육관)$/, '').trim();
              var parts = nm.split(/\s+/); if (parts.length > 1 && nm.length > 9) nm = parts[parts.length - 1];
              if (nm.length > 9) nm = nm.slice(0, 9);
              if (nm.length < 3 || /^[0-9]/.test(nm) || nm === '도서관' || nm === '주민센터') return;   // 「4별관」·「도서관」 같은 조각 이름은 뺀다
              if (seen[nm]) return; for (var q = 0; q < pick.length; q++) if (Math.hypot(pick[q].x - b.x, pick[q].z - b.z) < 150) return;
              seen[nm] = 1; pick.push({ label: nm, x: b.x, z: b.z });
            });
            G.mapPOI = pick.slice(0, 30); G.mapPOIdrawn = minimap.addLabels(G.mapPOI);
          }
          if (spanB >= 1500 && TG.tileSplit && G.realBuild.group()) { var rt = TG.tileSplit(G.realBuild.group(), 600, 2000, 500); G.tiles = (G.tiles || []).concat(rt.meshes); }
          console.log('[TG] 실제 건물 ' + inf.count + '동(층수 있는 것 ' + inf.withLevels + ' · 차도를 비켜 민 것 ' + inf.moved + '동 최대 ' + inf.maxMove + 'm · 뺀 것 ' + inf.dropped + '동 = 차도 ' + (inf.dropped - inf.wet - inf.steep) + ' · 물 위 ' + inf.wet + ' · 비탈 ' + inf.steep + ') · ' + inf.source);
          }
        }).catch(function (e) { console.warn('[TG] 건물 자료를 못 읽었다', e && e.message); });
      }
    }
    if (TG.Crazy) G.crazy = new TG.Crazy(G);       // 🔥 크레이지(연습 주행)   // 🔍 확대 보기 — 터치한 대상으로 화면이 당겨진다
    if (TG.Demand) G.demand = new TG.Demand(G);      // 🕗 요일·시간대 수요   // 🎬 연출(v0.10.16) — 장 브리핑 · 스탬프 · 락온(보여 주기만 한다)
    if (TG.FirstShift) G.first = new TG.FirstShift(G);
    if (TG.Crew) G.crew = new TG.Crew(G);
    if (TG.Campaign) G.campaign = new TG.Campaign(G);
    if (TG.Metrics) { G.metrics = new TG.Metrics(G); TG.metricsNotice = function (t, ms) { G.metrics.notice(t, ms); }; TG.metricsTap = function (ts) { G.metrics.tap(ts); }; }   // 📏 재미 계측(보기만 한다)   // 📖 서초, 1년   // 📻 사수·동기 무전   // 🚓 첫 출근 — 조작을 판 안에서 하나씩 켠다
    G.firstOff = isTest; G.crewOff = isTest; G.directorOff = isTest; G.demandOff = isTest; if (isTest) G.storyHour = 14;   // 검사는 신고 시각을 오후 2시(시간대 신고가 없는 때)로 고정한다   // 검사는 기본으로 끈다(검사 한 곳에서만 켠다)   // 🎬 정차 캠(안전하게 세운 순간의 손맛)
    // 🔗 사건 사슬 · 👤 아는 얼굴 — 한 근무를 하나의 이야기로 엮는다(순찰 근무에서만 돈다)
    if (TG.Story) G.story = new TG.Story(G);
    // 🔴 내 앞 신호 — 보행자·자전거·PM 이 제 신호가 아닐 때 들어서면 적색등을 크게 보여 주고 완곡하게 말한다(소유자 문구 그대로)
    var saT = 0, saCd = 0;
    G.sigAlert = function (kind) {
      var now = (traffic && isFinite(traffic.time)) ? traffic.time : performance.now() / 1000;   // 게임 시간으로 잰다(배속·시험에서도 같은 간격)
      if (now >= saCd - 7 && now < saCd) return false;
      saCd = now + 6;
      var box = document.getElementById('sigAlert'); if (!box) return false;
      box.className = 'on ' + (kind === 'veh' ? 'veh' : 'ped');
      var t = box.querySelector('.sa-t'), s = box.querySelector('.sa-s');
      if (t) t.textContent = '적색 신호에서는 신호를 기다려야 합니다. 내 앞의 신호에 맞춰서 진행 바랍니다.';
      if (s) s.textContent = kind === 'ped' ? '보행 신호가 초록일 때 건넙니다 · 자전거·킥보드는 내려서 끌고 가야 보행자입니다'
                           : kind === 'ride' ? '🚲 자전거를 탄 채로 빨간불 횡단보도에 들어갔습니다 — 차가 달려오는 자리입니다. 멈추고, 내려서 초록불에 끌고 건넙니다'
                                             : '자전거·킥보드는 차량 신호를 따릅니다 — 녹색일 때 직진·우회전, 적색이면 정지선 앞에서 기다립니다';
      clearTimeout(saT); saT = setTimeout(function () { box.className = ''; }, 3200);
      if (TG.audio.bad) TG.audio.bad();
      buzz(TG.HAPTIC ? TG.HAPTIC.warn : 80);
      if (G.praise) G.praise.miss(true);
      return true;
    };
    minimap.layers = layers;   // 미니맵에도 레이어를 겹쳐 그린다
    TG.audio.setMuted(!settings.sound);
    TG.perf.onChange(function (scale, shadows) {
      world.sun.castShadow = shadows;
      if (TG.Skin && TG.Skin.on) { var pk = scale >= 0.95 ? 1 : 0.66 + 0.34 * (scale - 0.3) / 0.7; if (Math.abs(pk - (G.prK || 1)) > 0.03) { G.prK = pk; applyQuality(); } }   // 🖼 새 그림이 무거운 기기: 화면 점 수부터 줄인다(0.66배까지)
    });
    if (isStress) { C.TRAFFIC_MAX = 40; C.PED_MAX = 40; log('stress 모드: 교통 최대 40, 행인 40'); }

    }],
    [82, '단추를 잇는 중', function () {
    bindUI();
    loadLaws();
    loadSignalTod(); loadLocalPhases();
    resize();
    addEventListener('resize', resize);
    addEventListener('orientationchange', function () { setTimeout(resize, 200); });
    // ⏱ 근무 시계: 게임 중 화면·자판을 누르면 선다(clockWatch). 캡처 단계라 단추가 이벤트를 막아도 잡힌다
    ['pointerdown', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (G.state === 'play' && !G.paused) G.userActed = true; }, true); });
    if (!isTest) document.addEventListener('visibilitychange', function () { if (document.hidden && G.state === 'play') setPaused(true, 'menu'); });
    }],
    [88, '순찰차를 준비하는 중', function () {
    // 인트로용 순찰차(타이틀 배경에서도 경광등을 켜고 서 있다)
    player = new TG.PlayerCar(scene, city, C, carSpec(settings.car)); player.setSiren(true); G.player = player;
    document.querySelectorAll('.carpick').forEach(function (b) { b.classList.toggle('sel', b.getAttribute('data-car') === settings.car); });
    }],
    [97, '마무리하는 중', function () {
    // 판 번호 옆에 지금 지도 이름과 베타 표시 — 어느 지도를 보고 있는지 타이틀에서 바로 알 수 있다
    var vt = document.getElementById('verTag');
    if (vt) vt.textContent = 'v' + TG.VERSION + ' · 지도: ' + (city.mapName || '서울 서초구') + (city.mapBeta ? ' (베타)' : '') + (TG.mode && TG.mode.sim ? ' · 🧪 시뮬레이션' : '');
    document.body.classList.toggle('simmode', !!(TG.mode && TG.mode.sim));
    log('준비 완료 v' + TG.VERSION + ' · 건물 ' + city.buildings.length + ' · 링크 ' + terrain.links.length + ' · 터치 ' + input.isTouch + ' · ' + location.protocol);
    if (isTest) installTestHooks();
    // **시작 화면**(부트 게이트) — 브라우저는 사용자가 누르기 전에는 오디오를 열어 주지 않는다(자동재생 정책).
    // 그래서 인트로를 **터치 뒤에** 시작한다. 그 한 번의 터치가 소리(웅장한 테마)와 진동(햅틱)을 같이 연다.
    // 소유자: 「인트로에서 사운드가 안 나오네. 스마트폰에서도 멋있는 사운드가 나와야 하고 햅틱 반응 및 충돌 진동이 울려야 함.」
    // ⚠ $ 는 bindUI() 안 지역 도우미다 — 여기서 쓰면 ReferenceError 가 나고,
    //    그 밑의 requestAnimationFrame(loop) 가 아예 안 돌아 **?test=1 · ?nointro=1 에서는 게임 루프가 안 돈다**.
    //    검사는 T.step() 으로 손수 감아 돌리므로 이것을 한 판도 잡지 못했다(v0.9.84 브라우저 페인에서 발견).
    if (noIntro || isTest) { var bg0 = document.getElementById('boot'); if (bg0) bg0.style.display = 'none'; showTitle(); if (!isTest && drillParam() && G.startDrill) { hud.showTouch(true); G.startDrill(drillParam()); } if (!isTest && showParam()) G.startShow(showParam()); if (!isTest && autoParam()) G.startAuto(autoParam()); }
    else if (showParam()) { var bg1 = document.getElementById('boot'); if (bg1) bg1.style.display = 'none'; TG.audio.setMuted(true); showTitle(); G.startShow(showParam()); }   // 📽 보여주기는 첫 화면·인트로 없이 바로(소리는 설명 칸의 🔇 를 누를 때)
    else bootGate();

    requestAnimationFrame(loop);
    }]
    ];
    if (isTest) { STEPS.forEach(function (q) { q[2](); }); return; }
    var k = 0; G.bootMs = {}; var t0 = performance.now();
    (function next() {
      var q = STEPS[k++]; if (!q) { G.bootMs.all = Math.round(performance.now() - t0); BOOT.ready = true; runLater(); return; }
      BOOT.bar(q[0], q[1]); setTimeout(function () { var t = performance.now(); q[2](); G.bootMs[k] = Math.round(performance.now() - t); next(); }, k < 2 ? 0 : 12);   // 12ms = 화면이 한 번 그려질 틈
    })();
  }
  // 🧳 첫 화면에 안 쓰는 자료(국가유산 · 행사 · 카메라 · 사고 위험도 · 온톨로지 …)는 다 열린 뒤 하나씩 받는다. 검사는 바로 받는다.
  var laterQ = [], laterOn = false;
  function later(fn) { if (isTest || laterOn) fn(); else laterQ.push(fn); }
  function fillCache() { try { var sw = navigator.serviceWorker; if (!sw) return; var go = function () { sw.ready.then(function (r) { if (r.active) r.active.postMessage('fill'); }); }; setTimeout(go, 6000); sw.addEventListener('controllerchange', function () { setTimeout(go, 6000); }); } catch (e) { } }   // 오프라인용 나머지 파일은 다 열린 뒤에(sw.js)
  function runLater() { laterOn = true; fillCache(); (function step() { var f = laterQ.shift(); if (!f) return; try { f(); } catch (e) { console.warn('[TG] 뒤에 받는 자료', e && e.message); } setTimeout(step, 80); })(); }
  // ⏰ 전용차로 운영 시간(v0.10.146 · 소유자 2026-11-11 「경부고속도로 서울구간 양재-한남은 07시부터 21시까지 · 도로공사구간은 전일제」):
  //  laws.json buslane.hours 의 「게임 지도 구간」 값을 지형에 넘긴다 — 시간 숫자는 코드에 없다. 못 읽으면(file://) 종일 시행(종전 동작).
  function busHoursFrom(j) {
    try {
      var b = (j.violations || []).filter(function (v) { return v.id === 'buslane'; })[0], H = b && b.hours, g = H && H[H.game];
      if (g && terrain && terrain.setBusHours) terrain.setBusHours(g.allDay ? { allDay: true } : { from: g.from, to: g.to });
    } catch (e) { }
  }
  function loadLaws() {
    if (location.protocol.indexOf('http') !== 0) { log('file:// 모드 — data/laws.json 을 읽을 수 없어 범칙금·벌점은 「확인 중」으로 표시됩니다'); return; }
    var tries = 0;
    (function go() {
      fetch('data/laws.json').then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (j) { G.laws = j; busHoursFrom(j); log('laws.json 로딩: ' + j.violations.length + '항목 (' + j.updated + ')'); })
        .catch(function (e) { tries++; if (tries <= 2) { setTimeout(go, 1200 * tries); return; } log('laws.json 로딩 실패: ' + e.message); if (hud && hud.hint) hud.hint('⚠ 법령 자료를 읽지 못했다 — 범칙금·벌점이 「확인 중」으로 보인다(다시 열면 다시 읽는다)'); });
    })();
  }
  // 시간대별 신호계획(경찰청 실측). 자료가 늦게 오므로 도착한 뒤 신호기에 한 번 더 적용한다.
  // 「지금」은 기기 시계다 — 교통근무 중에 그 교차로가 지금 몇 초로 도는지 보려는 것이 목적이다.
  // 실측 현시(로컬 전용 — data/local/, 저장소에 없다). 없으면(배포판 · 파일로 열기) 조용히 일반형으로 돈다.
  function loadLocalPhases() {
    if (!signals.applyReal || typeof fetch !== 'function') return;
    if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { G.realPhases = 0; return; }   // 배포판에는 없는 파일이다(비공개) — 404 를 남기지 않는다
    if ((city.roadNameV && city.roadNameV(2)) !== '반포대로' || city.xs.length !== 5) { G.realPhases = 0; return; }   // 교차로 번호(i,j)로 찾는 자료다 — 서초 5×5 격자가 아니면 엉뚱한 교차로에 붙는다(서초역·양재역 1:1)
    fetch('data/local/phases-seocho.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) { G.realPhaseData = d; G.realPhases = signals.applyReal(d, new Date()); log('실측 현시(로컬): ' + G.realPhases + '곳 적용'); if (facil && facil.refreshPanel) facil.refreshPanel(); })
      .catch(function () { G.realPhases = 0; log('실측 현시(로컬) 없음 — 일반형 현시로 돈다'); });
  }
  function loadSignalTod() {
    if (!TG.SignalTod) return;
    G.signalTod = new TG.SignalTod();
    var path = (TG.MAP_ENTRY && TG.MAP_ENTRY.signalTod) || (TG.MAP && TG.MAP.signalTod) || null;
    G.signalTod.load(path, function (err, n) {
      if (err) { log('시간대별 신호계획 없음: ' + err); return; }
      var applied = signals.applyTod ? signals.applyTod(G.signalTod) : 0;
      log('시간대별 신호계획 로딩: ' + n + '곳 · 지금 시각 적용 ' + applied + '곳');
      if (facil && facil.refreshPanel) facil.refreshPanel();
    });
  }
  // 시야각: 차내 72 / 세로 72 / PC 와이드(가로 1.6배 이상) 64 / 그 외 60
  // 속도에 따라 화각을 넓혀 속도감을 준다 — 추격전 최대 +9도 · 일반 주행 +6도(차내 +4도, v0.10.14)
  function speedFov() {
    if (!player || onFoot() || G.state !== 'play') return 0;
    var k = TG.clamp((player.speedKmh() - 45) / 90, 0, 1);
    // 추격전은 종전대로 최대 +9도. 일반 주행도 속도가 붙으면 화각이 넓어진다(속도감) — 차내 시점은 이미 넓어서 조금만.
    G.fovSpeed = k * (G.mode === 'chase' ? 9 : (settings.cam === 'cockpit' ? 4 : 6));
    return G.fovSpeed;
  }
  function chaseFov() {
    var w = window.innerWidth, h = window.innerHeight;
    // 세로 화면은 가로 시야가 좁아지므로 수직 시야각을 더 키운다
    if (settings.cam === 'cockpit') return h > w ? 98 : TG.clamp(84 - (w / h - 1) * 20, 60, 84);   // v0.10.214 — 98도로 벌려 천장이 화면 셋 중 하나를 덮고 핸들이 멀어 보였다. 사람 눈에 가까운 화각으로
    return h > w ? 88 : (w / h >= 1.6 ? 74 : 70);
  }
  // ---------- 차내 광각(3면 파노라마) ----------
  // 가로 화면·차내 시점에서는 왼쪽·가운데·오른쪽 세 카메라로 나눠 그린다(각 패널의 수직 시야각은 같고, 옆 패널은 가운데 시야각의 절반만큼 더 돌아가 이음새가 이어진다).
  // 총 가로 시야 ≈ 175°: 운전석에서 양옆 창문 밖까지 보인다. 세로 화면·추적 시점은 카메라 하나.
  var camC = new THREE.PerspectiveCamera(80, 1, 0.5, 2600), camL = new THREE.PerspectiveCamera(80, 1, 0.5, 2600), camR = new THREE.PerspectiveCamera(80, 1, 0.5, 2600);
  var pano = { on: false, sw: 0, cw: 0, yaw: 0, total: 0 }, qL = new THREE.Quaternion(), qR = new THREE.Quaternion(), Y_AXIS = new THREE.Vector3(0, 1, 0);
  function panoLayout(w, h) {
    var cw = Math.round(w * 0.54), sw = Math.round((w - cw) / 2), best = null, TARGET = 150 * Math.PI / 180;
    for (var v = 64; v <= 112; v += 1) {
      var t = Math.tan(v * Math.PI / 360), hc = 2 * Math.atan(t * cw / h), hs = 2 * Math.atan(t * sw / h), tot = hc + 2 * hs;
      if (!best || Math.abs(tot - TARGET) < Math.abs(best.tot - TARGET)) best = { v: v, hc: hc, hs: hs, tot: tot };
    }
    return { on: true, cw: cw, sw: sw, v: best.v, yaw: (best.hc + best.hs) / 2, total: best.tot * 180 / Math.PI };
  }
  function panoActive() { return settings.cam === 'cockpit' && settings.pano === true && window.innerWidth > window.innerHeight; }
  // 🧱 안개 너머 조각은 그리지 않는다(v0.10.42) — 안개 끝(맑음 1500m · 밤 900m · 비 700m) 밖은 어차피 안개 색 하나다. 0.25초마다 한 번 잰다
  var tileFogT = 0;
  function tileFog() {
    if (!G.tiles || !G.tiles.length || !camera) return;
    var now = performance.now(); if (now - tileFogT < 250) return; tileFogT = now;
    var far = (scene.fog && scene.fog.far ? scene.fog.far : 1500) + 60, cp = camera.position;
    for (var i = 0; i < G.tiles.length; i++) { var m = G.tiles[i], s = m.geometry.boundingSphere; m.visible = cp.distanceTo(s.center) - s.radius < far; }
  }
  function renderFrame() {
    var w = window.innerWidth, h = window.innerHeight;
    tileFog(); if (TG.Skin && TG.Skin.on) { TG.Skin.frame(camera); if (TG.NightFx) TG.NightFx.frame(camera, G); if (TG.JamFx) TG.JamFx.frame(camera, G); }
    // 🌤 하늘·구름이 카메라를 따라온다(v0.10.52) — 하늘 구(반지름 2.2km)와 구름판이 원점에 묶여 있어 큰 지도(서초구 1:1)에서는 하늘이 검게 비었다
    if (terrain && terrain.skyMesh && camera) {
      terrain.skyMesh.position.set(camera.position.x, 0, camera.position.z);
      if (terrain.cloudMesh) { terrain.cloudMesh.matrixAutoUpdate = true; terrain.cloudMesh.userData.noTile = true; terrain.cloudMesh.position.set(camera.position.x - 300, 0, camera.position.z - 100); }
    }
    if (G.cine && G.cine.live && !G.warming) return;   // 🎬 예고편이 화면을 덮고 있다 — 뒤의 3D 는 그리지 않는다
    if (!(pano.on && G.state === 'play')) { if (G.bloom && G.bloom.on) G.bloom.render(scene, camera); else renderer.render(scene, camera); return; }   // ✨ 고화질이면 빛 번짐
    camC.position.copy(camera.position); camC.quaternion.copy(camera.quaternion);
    camL.position.copy(camera.position); camL.quaternion.copy(camera.quaternion).premultiply(qL);
    camR.position.copy(camera.position); camR.quaternion.copy(camera.quaternion).premultiply(qR);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, pano.sw, h); renderer.setScissor(0, 0, pano.sw, h); renderer.render(scene, camL);
    renderer.setViewport(pano.sw, 0, pano.cw, h); renderer.setScissor(pano.sw, 0, pano.cw, h); renderer.render(scene, camC);
    renderer.setViewport(pano.sw + pano.cw, 0, pano.sw, h); renderer.setScissor(pano.sw + pano.cw, 0, pano.sw, h); renderer.render(scene, camR);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h);
  }
  // 화면 좌표 → (어느 패널의) 카메라와 정규화 좌표. 터치 단속의 레이캐스트에 쓴다.
  function pickCamera(cx, cy) {
    var w = window.innerWidth, h = window.innerHeight, ny = -(cy / h) * 2 + 1;
    if (!(pano.on && G.state === 'play')) return { cam: camera, nx: (cx / w) * 2 - 1, ny: ny };
    if (cx < pano.sw) return { cam: camL, nx: (cx / pano.sw) * 2 - 1, ny: ny };
    if (cx >= pano.sw + pano.cw) return { cam: camR, nx: ((cx - pano.sw - pano.cw) / pano.sw) * 2 - 1, ny: ny };
    return { cam: camC, nx: ((cx - pano.sw) / pano.cw) * 2 - 1, ny: ny };
  }
  // 고화질 옵션: 픽셀 비율과 그림자 맵을 올린다. 폰에서 프레임이 떨어지면 끈다(TG.perf 는 스폰 수만 줄인다).
  function applyQuality() {
    var hq = settings.hq === true, dpr = window.devicePixelRatio || 1;
    if (hq && TG.Bloom) { if (!G.bloom) G.bloom = new TG.Bloom(renderer); G.bloom.on = true; } else if (G.bloom) { G.bloom.on = false; G.bloom.dispose(); }   // ✨ 빛 번짐은 고화질에서만
    renderer.setPixelRatio(Math.min(dpr, hq ? (input.isTouch ? 2 : 3) : (input.isTouch ? 1.5 : 2)) * (G.prK || 1));
    if (world && world.sun && world.sun.shadow) {
      var sz = hq ? 4096 : 2048;
      if (world.sun.shadow.mapSize.x !== sz) {
        world.sun.shadow.mapSize.set(sz, sz);
        if (world.sun.shadow.map) { world.sun.shadow.map.dispose(); world.sun.shadow.map = null; }
      }
    }
  }
  G.applyQuality = applyQuality;
  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = chaseFov();
    camera.near = settings.cam === 'cockpit' ? 0.12 : 0.5;   // 차내: 핸들·손(눈앞 0.35m)이 근접 평면에 잘리지 않게
    camera.updateProjectionMatrix();
    document.body.classList.toggle('portrait', h > w);
    if (panoActive()) {
      var L = panoLayout(w, h); pano = L;
      camC.near = camL.near = camR.near = 0.12;
      camC.aspect = L.cw / h; camC.fov = L.v; camC.updateProjectionMatrix();
      camL.aspect = L.sw / h; camL.fov = L.v; camL.updateProjectionMatrix();
      camR.aspect = L.sw / h; camR.fov = L.v; camR.updateProjectionMatrix();
      qL.setFromAxisAngle(Y_AXIS, L.yaw); qR.setFromAxisAngle(Y_AXIS, -L.yaw);
    } else { pano.on = false; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); }
    hudHeightVar();
  }


  // 계기 칸(#hudbar)의 실제 높이를 css 로 넘긴다 — 글이 두 줄·세 줄로 접히는 높이가 기종마다 달라서,
  // 그 아래에 서는 지도·작은 단추 자리를 픽셀로 못 박으면 좁은 폰에서 겹친다(320px 에서 실측 3px 겹침).
  function hudHeightVar() {
    var bar = document.getElementById('hudbar');
    var hh = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
    if (hh > 0) document.documentElement.style.setProperty('--hudh', hh + 'px');
  }
  G.hudHeightVar = hudHeightVar;
  // 세로 화면 계기 칸의 온디맨드 칸(v0.9.98 · 0.5초마다): 최고 속도 · 남은 시간 1분 전 경고 · 랩 측정 중 자동 노출(끝나면 3초 뒤 접힘)
  function portraitHudTick() {
    var B = document.body;
    if (player && !onFoot()) { var kmh = player.speedKmh(); if (!(G.topKmh >= kmh)) G.topKmh = kmh; var ts = document.getElementById('topSpeed'); if (ts) ts.textContent = Math.round(G.topKmh || 0); }
    B.classList.toggle('timewarn', (G.mode === 'patrol' || G.mode === 'chase' || G.mode === 'duty' || G.mode === 'crazy') && G.timeLeft < 60);
    var on = !!(lap && lap.link && lap.on && player && player.telemetry.speed > 0.5);
    if (on) G.lapOffT = 0; else G.lapOffT = (G.lapOffT || 0) + 0.5;
    B.classList.toggle('lapon', on || G.lapOffT < 3);
  }
  G.kidStageBlock = function () { return kidStageBlock(); };   // 교실 모듈(bike.js)이 같은 무대(서초역 사거리 블록)를 쓴다
  G.endShift = function (why) { endShift(why); };
  // ---------- 시작 화면(부트 게이트) ----------
  // 한 번의 터치로 ① 오디오를 열고 ② 진동을 깨우고 ③ 인트로를 처음부터 소리와 함께 시작한다.
  // 🏫 교실 바로 열기 주소 — ?class=bike|kid|tot (설정 「교실 바로 열기」의 QR·주소가 이것을 쓴다)
  var CLASS_URL = 'https://340patrolman.github.io/traffic-game/', CLASS_KO = { bike: '🚲 청소년 교실(중·고등 · 자전거)', kid: '🧒 어린이 교실(초등 · 보행)', tot: '👶 영아 교실(4세 · 얼음땡)' };
  function classParam() { var m = /[?&]class=(bike|kid|tot)/.exec(location.search); return m ? m[1] : null; }
  G.classUrl = function (k) { return CLASS_URL + '?class=' + k; };
  // 🦺 현장 안전 연습 바로 열기 주소 — ?drill=tow|scene (T-Book 「🎮 게임에서 해보기」 단추가 이것을 쓴다 · v0.10.161)
  var DRILL_KO = { crash: '🚗 사고 차 바로 빼기 연습', tow: '🪝 견인고리·견인줄 연습', scene: '🚧 사고 현장 후방 안전조치 연습', junction: '🚦 교차로 근무', highway: '🛣 고속도로 사고 연습' };
  // (v0.10.170 부터 견인도 같다) 사고 현장(scene)은 **보여주기를 먼저** 연다 — 보여주기 끝의 「직접 해보기」(&play=1)가 종전 연습이다. T-Book 단추(?drill=scene)는 고치지 않아도 된다.
  function drillParam() { var m = /[?&]drill=(tow|scene|crash|junction|highway)/.exec(location.search); if (m && m[1] !== 'highway' && !/[?&]play=1/.test(location.search)) return null; return m ? m[1] : null; }
  function autoParam() { var m = /[?&]auto=(learn|practice|enforce|scene)(&|$)/.exec(location.search); return m ? m[1] : null; }   // 🤖 오토 모드 바로 열기
  // 📽 보여주기 주소 — ?show=crash|rear|winter|tow|junction|inflow|talk(말 주고받기 · js/talk.js) · &play=1 이 없는 ?drill=scene·tow·junction 도 같은 것(T-Book 단추)
  function showParam() { var m = /[?&]show=(crash|rear|winter|tow|junction|inflow|talk)(&|$)/.exec(location.search); if (m) return m[1]; var d = /[?&]drill=(scene|crash|tow|junction)(&|$)/.exec(location.search); return d && !/[?&]play=1/.test(location.search) ? (d[1] === 'scene' ? 'rear' : d[1]) : null; }
  G.startShow = function (topic) {
    var talk = topic === 'talk';
    if (talk ? !TG.Talk : !TG.Show) return false;
    document.body.classList.add('showmode');
    var wait = document.getElementById('showWait');
    if (!wait) { wait = document.createElement('div'); wait.id = 'showWait'; document.body.appendChild(wait); }
    wait.textContent = '📽 보여주기를 준비합니다…';
    var fail = function (why) { wait.innerHTML = '<p></p><a href="' + location.pathname + '">게임 첫 화면으로</a>'; wait.firstChild.textContent = '📽 ' + why; };
    var tries = 0, go = function () {
      if (!G.laws || !G.laws[talk ? 'talk' : 'show']) { if (!G.laws && ++tries < 100) { setTimeout(go, 150); return; } fail('설명 자료를 읽지 못했습니다 — 새로 고침 해 주세요'); return; }
      start(settings.car, 'free');
      if (!G.show) G.show = talk ? new TG.Talk(G) : new TG.Show(G);
      G.state = 'show';
      if (!G.show.start(topic)) { TG.audio.setMuted(!settings.sound); showTitle(); fail('이 지도에서는 보여주기를 열 수 없습니다'); return; }
      wait.parentNode.removeChild(wait);
    };
    go(); return true;
  };
  function goFull() {
    var el0 = document.documentElement;
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return false; }
      var rq = el0.requestFullscreen || el0.webkitRequestFullscreen || el0.webkitRequestFullScreen;
      if (rq) { var p = rq.call(el0); if (p && p.catch) p.catch(function () {}); return true; }
    } catch (e) { }
    return false;
  }
  function bootEmblem() { var em = document.getElementById('bootEmblem'); if (em && !em.src && TG.tex && TG.tex.emblemPNG) TG.tex.emblemPNG(function (u) { em.src = u; }); }
  // 🎬 (v0.10.217) 거리를 짓는 동안 「눌러서 시작」을 먼저 받는다 — 누르면 바로 소리가 열리고 예고편이 나온다. 그 뒤에서 거리를 마저 짓는다.
  //  예고편을 건너뛰면 남은 만큼만 「준비하고 있어요」를 보이고, 다 되면 첫 화면으로 간다. 바로 열기 주소(교실·연습·보여주기 …)는 예고편 없이 기다린다.
  var early = { done: false };
  function directLink() { return !!(classParam() || autoParam() || drillParam() || showParam() || /[?&](whatif|at)=/.test(location.search)); }
  function earlyPress(kind) {
    if (BOOT.ready || G.state !== 'boot' || early.on) return;
    var on = kind === 'on', box = document.getElementById('boot');
    settings.sound = on; TG.save.set('settings', settings); TG.audio.setMuted(!on); if (on) { TG.audio.resume(); buzz(14); }
    if (directLink() || !TG.Trailer || !TG.Trailer.ok()) return;
    try { hud.init(settings); G.hud = hud; cine = new TG.Trailer(G); G.cine = cine; cine.start(); }
    catch (e) { console.warn('[TG] 예고편을 먼저 틀지 못했다', e && e.message); if (cine) { try { cine.dispose(); } catch (e2) { } } cine = null; G.cine = null; hud.showIntro(false); return; }   // 못 틀면 전처럼 다 지은 뒤에
    early.on = true; box.style.display = 'none';
    var sk = document.getElementById('introSkip'), last = performance.now();
    function skip(e) { if (e && e.preventDefault) { e.preventDefault(); e.stopPropagation(); } if (!early.on || G.state !== 'boot') return; stop(); if (e) goFull(); }
    function stop() { early.on = false; early.done = true; TG.audio.stopIntro(0.6); if (cine) { cine.dispose(); cine = null; G.cine = null; } hud.showIntro(false); box.style.display = 'flex'; box.classList.add('wait'); off(); }
    function off() { sk.removeEventListener('pointerdown', skip); }
    early.off = off; sk.addEventListener('pointerdown', skip); sk.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false, once: true });
    (function tick() {
      if (!early.on || G.state !== 'boot') return;
      var n = performance.now(), dt = Math.min(0.05, (n - last) / 1000), al = cine.update(dt); last = n;
      if (al === 'old') { G.trailerBad = true; early.done = false; early.on = false; cine.dispose(); cine = null; G.cine = null; hud.showIntro(false); box.style.display = 'flex'; box.classList.add('wait'); off(); early.done = false; return; }
      if (!al) { stop(); return; }
      requestAnimationFrame(tick);
    })();
  }
  if (BOOT.pressed) setTimeout(function () { earlyPress(BOOT.pressed); }, 0);
  BOOT.cb = earlyPress;
  if (!isTest) setTimeout(bootEmblem, 0);
  function bootGate() {
    var EL = function (id) { return document.getElementById(id); };   // $ 는 init 안 지역 도우미라 여기서는 못 쓴다
    var box = EL('boot'); if (!box) { startIntro(); return; }
    bootEmblem();
    var vr = EL('bootVer'), cl0 = classParam(), at0 = TG.PlaceKey ? TG.PlaceKey.param() : null;
    if (at0) TG.PlaceKey.load();
    var dr0 = cl0 ? null : drillParam();
    if (vr) vr.textContent = (cl0 ? CLASS_KO[cl0] + ' 바로 열기 · ' : '') + (dr0 ? DRILL_KO[dr0] + ' 바로 열기 · ' : '') + (at0 && !cl0 && !dr0 ? '🚓 ' + (at0.nm || '고른 자리') + '에서 근무 · ' : '') + 'v' + TG.VERSION + ' · 지도: ' + (city.mapName || '서울 서초구') + (city.mapBeta ? ' (베타)' : '');
    if (!early.on) box.style.display = 'flex';
    function go(sound) {
      box.style.display = 'none';
      G.bootGated = true;
      if (sound) {
        TG.audio.setMuted(false); settings.sound = true; TG.save.set('settings', settings);
        TG.audio.resume();                                   // 이 호출은 **사용자 제스처 안**이라야 먹는다
        buzz(14);                                            // 진동도 같은 제스처에서 한 번 깨운다
      } else { TG.audio.setMuted(true); settings.sound = false; TG.save.set('settings', settings); }
      var cls9 = classParam(); if (cls9 && G.startClassMode) { hud.showTouch(true); showTitle(); G.startClassMode(cls9); return; }
      var au9 = autoParam(); if (au9) { showTitle(); G.startAuto(au9); return; }
      var dr9 = drillParam(); if (dr9 && G.startDrill) { hud.showTouch(true); showTitle(); G.startDrill(dr9); return; }   // 🦺 ?drill= 로 열면 인트로 없이 그 연습
      var wi9 = G.whatIf && G.whatIf.param(); if (wi9) { hud.showTouch(true); showTitle(); var at8 = TG.PlaceKey ? TG.PlaceKey.param() : null; if (at8) TG.PlaceKey.load(function () { var h8 = TG.PlaceKey.find(at8), from8 = at8.nm || (at8.tgis ? 'INT-' + at8.tgis : '고른 자리'), nt8 = '';
        if (h8 && h8.n) { var to8 = city.nodeName(city.nodes[h8.n.i][h8.n.j]); if (to8 !== from8) nt8 = from8 + '에서 넘어옴 → 게임 교차로 ' + to8 + (h8.by === 'tgis' ? '(같은 T-GIS 교차로코드 ' + h8.n.tgis + ')' : '(' + Math.round(h8.m) + 'm)') + '로 돌림'; }
        else nt8 = from8 + '에서 넘어옴 — 게임의 서초 간선 교차로 25곳 밖' + (h8 && h8.near ? '(가장 가까운 ' + h8.near.name + ' ' + Math.round(h8.m) + 'm)' : '') + ' · 교차로를 골라 주세요';
        G.whatIf.open(h8 && h8.n ? h8.n.i : null, h8 && h8.n ? h8.n.j : null, wi9.v, nt8); }); else G.whatIf.open(null, null, wi9.v); return; }   // 🧪 ?whatif=조건(&at=) — 데이터 압축지도 가설에서
      var at9 = TG.PlaceKey ? TG.PlaceKey.param() : null; if (at9) { hud.showTouch(true); showTitle(); TG.PlaceKey.load(function () { G.startAt(at9); }); return; }   // 🔗 ?at= 로 열면 인트로 없이 그 교차로에서 순찰   // 🏫 ?class= 로 열면 인트로 없이 그 교실(설정의 교실 QR·주소)
      startIntro();
    }
    BOOT.bar(100, ''); box.classList.add('ready');
    if (early.on) {   // 예고편이 나오는 중에 다 지었다 — 하던 예고편을 그대로 이어 간다
      early.off(); early.on = false; G.bootGated = true; G.state = 'intro'; intro.t = 0; intro.done = false;
      hud.hideTitle(); hud.hideEnd(); hud.showHud(false); hud.showTouch(false); warmUp(); return;
    }
    if (early.done) { box.style.display = 'none'; G.bootGated = true; hud.showTouch(true); showTitle(); return; }
    if (BOOT.pressed) { go(BOOT.pressed === 'on'); return; }
    box.classList.remove('wait'); BOOT.cb = function (k) { go(k === 'on'); };
  }
  // ---------- 인트로 ----------
  // 연출은 js/intro.js(TG.Intro) 가 맡는다 — 샷 표·배우·자막·타이틀 등장. 여기서는 상태만 잇는다.
  // 🔥 예고편 뒤에서 첫 화면을 한 번 그려 둔다 — 재질을 처음 쓸 때 걸리는 시간이 「건너뛰기」 뒤에 오지 않게
  function warmUp() { setTimeout(function () { if (G.state !== 'intro' || !G.cine || !G.cine.live || !player) return; try { camera.position.set(player.pos.x + 8.5, player.y + 2.4, player.pos.z); camera.lookAt(player.pos.x, player.y + 0.9, player.pos.z); G.warming = true; renderFrame(); } catch (e) { } G.warming = false; }, 400); }
  function startIntro() {
    if (TG.Intro) {
      G.state = 'intro'; intro.t = 0; intro.done = false;
      hud.hideTitle(); hud.hideEnd(); hud.showHud(false); hud.showTouch(false);   // 타이틀에서 「다시 보기」로 들어올 수도 있다. 인트로 동안 조작판을 숨긴다
      cine = TG.Trailer && !G.trailerBad && TG.Trailer.ok() ? new TG.Trailer(G) : new TG.Intro(G); G.cine = cine; cine.start();   // 🎬 예고편(v0.10.204) — 못 트는 기기는 전의 인트로
      TG.audio.setSiren(false);
      return;
    }
    startIntroLegacy();
  }
  function startIntroLegacy() {
    G.state = 'intro'; intro.t = 0; intro.idx = -1; intro.done = false; intro.theme = false;
    var purpose = (G.laws && G.laws.act && G.laws.act.purpose) ? G.laws.act.purpose : FALLBACK_PURPOSE;
    var cite = (G.laws && G.laws.act) ? (G.laws.act.name + ' ' + G.laws.act.purposeArticle + '(목적)') : '도로교통법 제1조(목적) · 확인 중';
    intro.lines = [
      { at: 0.6, text: '도로에서 일어나는 위험과 장해(障害)를 막고, 없애고,' },
      { at: 2.6, text: '안전하고 원활한 교통을 확보한다.' },
      { at: 4.4, text: cite + ' 원문 인용 — ' + purpose.replace('장해', '장해(障害)'), small: true },
      { at: 5.6, text: '※ 장해(障害): 법령 용어로 「가로막아 해가 되는 것」. 도로교통법 제1조 원문 그대로 씁니다.', small: true },
      { at: 8.0, text: '그 목적을 매일 도로 위에서 실현하는 사람,' },
      { at: 9.8, text: '교통경찰.' },
      { at: 11.6, text: 'SEOUL PATROL', big: true },
      { at: 12.6, text: '서울교통 순찰근무 · 강남 · 서초 · 경부고속도로', small: true },
    ];
    hud.introLines(intro.lines, -1);
    hud.showIntro(true);
    TG.audio.setSiren(false);
  }
  function endIntro() { if (intro.done) return; intro.done = true; TG.audio.stopIntro(1.1); if (cine) { cine.dispose(); cine = null; G.cine = null; } hud.showIntro(false); hud.showTouch(true); showTitle(); }
  // 🚗 타이틀 뒤가 빈 도로로 보이지 않게(그록 검토 「첫 10초가 빈 들판」) — 순찰차 가까운 교차로 접근로에 차를 미리 깐다(인트로 seedCity 와 같은 방식)
  function titleSeed() {
    if (!traffic || !city || !player || traffic.cars.length >= 8) return;
    var node = city.nearestNode(player.pos.x, player.pos.z); if (!node) return;
    var made = 0;
    for (var d = 0; d < 4 && made < 12; d++) {
      var up = city.nodeFrom(node, (d + 2) % 4); if (!up) continue;
      var rd = city.roadOf(node, d), lanes = Math.max(1, city.lanesOf(rd.axis, rd.idx)), f = TG.DIR_VEC[d], r = [-f[1], f[0]];
      for (var k = 0; k < 3 && made < 12; k++) {
        var lane = k % lanes, back = 22 + k * 17, lo = city.laneOff(rd.axis, rd.idx, lane);
        if (traffic.spawn({ at: { x: node.x - f[0] * back + r[0] * lo, z: node.z - f[1] * back + r[1] * lo, d: d, node: up }, v: 7, cruise: 11, violator: false, laneIdx: lane })) made++;
      }
    }
  }
  /* v0.10.187 — 첫 화면 한 줄(소유자 「메뉴 선택이 너무 복잡해 · 누르려 해도 많아」): 계급·임무·퍼즐 상태를 석 줄 문장에서 칩 한 줄로. 숫자는 그대로, 말만 줄였다.
     근무 횟수·정답률(career.line)은 칸에서 빼고 「배우기·도감」의 근무 일지가 그대로 가진다(지운 기능 없음). */
  function titleChips() {
    var c = [];
    try { if (G.praise) c.push('🎖 ' + G.praise.rank().name + ' ' + G.praise.points() + '점'); } catch (e) {}
    try { if (G.daily) c.push('📅 임무 ' + G.daily.count() + '/3'); } catch (e) {}
    try { if (G.jam && G.jam.line) c.push('🧩 퍼즐 ' + (G.jam.line().indexOf('★') >= 0 ? '완료' : '오늘 1판')); } catch (e) {}
    try { if (G.praise && G.praise.restPreview && G.praise.restPreview() > 0) c.push('☕ 경험치 ×1.5'); } catch (e) {}
    return c.join(' · ');
  }
  function showTitle() { if (G.titleView) G.titleView('home'); traffic.parkedCar = null; titleSeed(); document.body.classList.remove('ingame'); document.body.classList.remove('onfoot'); document.body.classList.remove('kidmode'); document.body.classList.remove('dutymode'); document.body.classList.remove('dutyopen'); G.state = 'title'; if (G.classLv) { G.classLv.hideChip(); G.classLv.paintMenu(); } if (G.campaign) G.campaign.paint(); if (G.paintCampPick) G.paintCampPick(); paintLocks(); hud.showTitle(TG.save.get('best', null), titleChips()); camInit = false; }
  function introCamera(t) {
    // 0~5s: 순환고속도로 위를 낮게 난다 → 5~9s: 도시 위로 스윕 → 9~13s: 경광등 켠 순찰차 주위를 돈다
    var ring = terrain.ring, N = ring.N;
    if (t < 5) {
      var i = Math.floor((t / 5) * 60) + Math.floor(N * 0.02), p = ring.P(i), q = ring.P(i + 12);
      camera.position.set(p.x + p.rx * 22, p.y + 26, p.z + p.rz * 22);
      camera.lookAt(q.x, q.y + 3, q.z);
    } else if (t < 9) {
      var u = (t - 5) / 4, ex = TG.lerp(-80, 120, u), ez = TG.lerp(-140, 60, u), ey = TG.lerp(140, 40, u);
      camera.position.set(ex, ey, ez); camera.lookAt(160 + u * 20, 6, 120 + u * 20);
    } else {
      var a = (t - 9) * 0.5 + 2.2, r = 9 - Math.min(3, (t - 9) * 0.6);
      camera.position.set(player.pos.x + Math.cos(a) * r, player.y + 2.6, player.pos.z + Math.sin(a) * r);
      camera.lookAt(player.pos.x, player.y + 1.0, player.pos.z);
    }
  }

  function bindUI() {
    var $ = function (id) { return document.getElementById(id); };
    // 🚓 순찰차 선택 카드(B2) — 이름·설명 + **물리에서 뽑은 숫자**(최고속도·가속·코너 한계) + 출처 표시(✔ 원문 대조 · △ 설계값)
    (function () {
      var box = $('carCards'); if (!box || !TG.UNITS) return;
      TG.UNITS.list.forEach(function (u) {
        var p = u.phys, b = document.createElement('button'); b.className = 'carpick unitcard'; b.setAttribute('data-car', u.id);
        var kmh = function (v) { return Math.round(v * 3.6); };
        var rows = '<i>최고 ' + kmh(p.maxSpeed) + (p.sportMax ? ' / 스포츠 ' + kmh(p.sportMax) : '') + ' km/h</i>' +
          '<i>가속 ' + p.accel.toFixed(1) + ' · 코너 한계 ' + p.latMax.toFixed(1) + ' m/s²</i>';
        var spec = (u.spec || []).map(function (x) { return '<em class="' + (x.verified ? 'ok' : 'dv') + '" title="' + x.source + '">' + (x.verified ? '✔ ' : '△ ') + x.k + ' ' + x.v + '</em>'; }).join('');
        // 🚓 승급 사다리(v0.10.18): 계급이 오르면 열린다. 잠겨 있어도 **두 번 누르면 그냥 탄다**(현장 시연을 막지 않는다).
        var need = TG.UNITS.unlockOf ? TG.UNITS.unlockOf(u.id) : 0, lv = G.praise ? G.praise.level() : 0;
        var rk = G.praise && G.praise.rank ? G.praise.rank(need) : null;
        if (need > lv) { b.classList.add('locked'); b.setAttribute('data-need', need); }
        var realTag = '<em class="rt ' + (u.real ? 'ok' : 'dv') + '">' + (u.real ? '🚓 실제 순찰차로 운용 중인 차종' : '🎮 게임이 상상으로 올린 등급(실제 순찰 운용 아님)') + '</em>';
        b.innerHTML = '<b>' + u.name + (need > lv ? ' 🔒' : '') + '</b><span>' + u.desc + '</span>' + rows + realTag + spec +
          (need > lv ? '<em class="lk">🔒 ' + (rk ? rk.name : '다음 계급') + '부터 — 한 번 더 누르면 그냥 탑니다</em>' : '');
        box.appendChild(b);
      });
    })();
    document.querySelectorAll('.carpick').forEach(function (b) {
      input.bindTap(b, function () {
        // 🔒 잠긴 차: 첫 탭은 안내만, 3초 안에 다시 누르면 그냥 탄다(부드러운 잠금 — 캠페인 잠금과 같은 규칙)
        var need = +(b.getAttribute('data-need') || 0), lv2 = G.praise ? G.praise.level() : 0, now2 = Date.now();
        if (need > lv2 && !(b._lockT && now2 - b._lockT < 3000)) {
          b._lockT = now2;
          var rk2 = G.praise && G.praise.rank ? G.praise.rank(need) : null;
          hud.notice('🔒 ' + (rk2 ? rk2.name : '다음 계급') + ' 계급부터 타는 순찰차입니다 — 한 번 더 누르면 그냥 탑니다', 'info', 2600);
          return;
        }
        settings.car = b.getAttribute('data-car'); TG.save.set('settings', settings);
        document.querySelectorAll('.carpick').forEach(function (x) { x.classList.toggle('sel', x === b); });
        if (G.state === 'title') { scene.remove(player.mesh); player = new TG.PlayerCar(scene, city, C, carSpec(settings.car)); player.setSiren(true); G.player = player; weather.attachPlayer(player.mesh, player.len); }
      });
    });
    // 전체화면(소유자: 「인트로 화면 전체화면으로 표현」). 브라우저는 사용자 조작이 있어야 허용한다 —
    // 인트로 화면을 처음 터치할 때와 「⛶ 전체화면」 단추로 들어간다.
    G.goFull = goFull;
    input.bindTap($('introFull'), goFull);
    var lnkF = $('lnkFull'); if (lnkF) lnkF.addEventListener('click', function (e) { e.preventDefault(); goFull(); });
    $('intro').addEventListener('pointerdown', function () { if (!G.fullTried) { G.fullTried = true; goFull(); } }, true);
    // **소리는 첫 조작에서 풀린다.** 브라우저는 사용자가 누르기 전에는 오디오를 못 열게 막는데(자동재생 정책),
    // 인트로는 아무 조작 없이 시작하므로 웅장한 테마가 나올 수 없었다(소유자 「인트로 화면에서 웅장한 소리가 나지 않아」).
    // 그래서 화면·자판 어디를 눌러도 먼저 오디오를 열어 둔다. 캡처 단계라 다른 처리보다 먼저 돈다.
    document.addEventListener('pointerdown', function () { TG.audio.resume(); }, true);
    window.addEventListener('keydown', function () { TG.audio.resume(); }, true);
    window.addEventListener('resize', function () { resize(); });
    G.startClassMode = function (m) { applyMode(m); start(settings.car); };
    // 🏫 설정 「교실 바로 열기」 — 교실마다 QR · 주소 · 복사(소유자 2026-10-24 「교통안전교실을 QR 과 주소를 설정에서 따로 볼 수 있도록」)
    document.querySelectorAll('.clspick').forEach(function (b) { input.bindTap(b, function () {
      var k = b.getAttribute('data-cls'), u = G.classUrl(k);
      document.querySelectorAll('.clspick').forEach(function (b2) { b2.classList.toggle('sel', b2 === b); });
      $('clsBox').hidden = false; $('clsName').textContent = CLASS_KO[k]; $('clsUrl').textContent = u;
      if (TG.qr) TG.qr.draw($('clsQR'), u, 220);
    }); });
    if ($('clsCopy')) input.bindTap($('clsCopy'), function () { var u = $('clsUrl').textContent; if (!u) return;
      var ok = function () { $('clsCopy').textContent = '✅ 복사됨'; setTimeout(function () { $('clsCopy').textContent = '📋 주소 복사'; }, 1600); };
      try { navigator.clipboard.writeText(u).then(ok, function () { window.prompt('주소', u); }); } catch (e) { window.prompt('주소', u); } });
    if ($('btnClassHub')) input.bindTap($('btnClassHub'), function () { if (G.classLv) G.classLv.hub(); });   // 🎖 교실 성장판(세 교실 레벨 · 남은 미션)
    // 🎬 운전 고르기(v0.10.204) — 소유자 「게임 운전도 되도록이면 조작은 자동운전으로」: 처음 값은 자동. 직접 운전을 고르면 전과 같다(캠페인 지금 장)
    var driveNow = function () { return TG.save.get('drive', 'auto') === 'self' ? 'self' : 'auto'; }, paintDrive = function () { var d = driveNow(); [].forEach.call(document.querySelectorAll('.drpick'), function (b) { b.classList.toggle('sel', b.getAttribute('data-drive') === d); }); var sm = $('btnStart').querySelector('small'); if (d === 'auto' && sm) sm.textContent = '운전은 자동 · 시범 보고 직접 단속과 사고 조치'; else if (G.campaign) G.campaign.paint();
      var bd = $('btnDrive'); if (bd) bd.innerHTML = '<em>' + (d === 'auto' ? '🤖 운전 <b>자동</b>' : '🕹 운전 <b>직접</b>') + '</em>' + '<span>' + (d === 'auto' ? '직접으로' : '자동으로') + ' 바꾸기</span>';
      var cc = $('chapterCard'), to = $(d === 'self' ? 'chapterHome' : 'chapterDuty'); if (cc && to && cc.parentNode !== to) to.appendChild(cc); };   // 이번 장 카드: 직접 운전이면 「출근하기」가 여는 장이라 첫 화면에, 자동이면 「근무 고르기」 맨 위에(v0.10.217)
    G.paintDrive = paintDrive;
    [].forEach.call(document.querySelectorAll('.drpick'), function (b) { input.bindTap(b, function () { TG.save.set('drive', b.getAttribute('data-drive')); paintDrive(); TG.audio.ui && TG.audio.ui(); }); });
    if ($('btnDrive')) input.bindTap($('btnDrive'), function () { TG.save.set('drive', driveNow() === 'auto' ? 'self' : 'auto'); paintDrive(); TG.audio.ui && TG.audio.ui(); });
    paintDrive();
    input.bindTap($('btnStart'), function () { if (driveNow() === 'auto' && !(TG.mode && TG.mode.sim)) { TG.audio.resume(); G.startAuto('learn'); return; } var simOn = !!(TG.mode && TG.mode.sim); applyMode(G.campaign && !simOn ? G.campaign.mode() : 'patrol'); G.chapterNext = !!G.campaign && !simOn; start(settings.car); });   // 출근하기 = 캠페인 지금 장(대개 순찰 근무)   // 🚓 출근하기 = 늘 순찰 근무(다른 근무는 훈련소 서랍에서 한 번에 시작)
    // 타이틀: 인트로 다시 보기(홍보용으로 인트로만 보여 줄 때 쓴다)
    var lnkI = $('lnkIntroAgain');
    if (lnkI) lnkI.addEventListener('click', function (e) { e.preventDefault(); if (G.state === 'title') startIntro(); });
    // 날씨·시간대: 타이틀 버튼 + 일시정지 메뉴 선택
    function applyWeather(name) { settings.weather = name; TG.save.set('settings', settings); weather.set(name === 'auto' || name === 'random' ? weather.pick(name) : name); document.querySelectorAll('.wpick').forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-weather') === name); }); var ow = $('optWeather'); if (ow) ow.value = name; }
    document.querySelectorAll('.wpick').forEach(function (b) { input.bindTap(b, function () { applyWeather(b.getAttribute('data-weather')); }); });
    if ($('optWeather')) $('optWeather').addEventListener('change', function () { applyWeather($('optWeather').value); });
    applyWeather(settings.weather);
    if (TG.LiveWx) TG.LiveWx.load(function () { if (settings.weather === 'auto' && !G.tbLink && G.state === 'title') applyWeather('auto'); });   // 🌦 첫 화면에서 지금 날씨를 받으면 바로 갈아입힌다(근무 중에는 안 바꾼다)
    // 모드: 순찰 근무 / 자유 주행 / 연습 서킷 / 학습(12항목 카드 → 체험)
    function applyMode(name) {
      if (name === 'study') { if (TG.study) TG.study.open(G); return; }
      // 교통시설 관리는 모드가 아니라 설정 화면이다 — 열고 바로 돌아간다
      if (name === 'plan') { openPlan(); return; }
      if (name === 'hood') { if (G.hood) G.hood.open(); return; }
      if (name === 'dex') { if (G.dex) G.dex.open(); return; }
      if (name === 'jam') { if (G.jam) G.jam.open(); return; }     // 🧩 꼬리물기 풀기 — 모드가 아니라 퍼즐 화면(v0.10.45)     // 📚 도감   // 🗺 우리 동네 — 모드가 아니라 보는 화면
      if (settings.mode !== name) TG.audio.whoosh();
      settings.mode = MODES[name] ? name : 'patrol';
      TG.save.set('settings', settings);
      document.querySelectorAll('.mpick').forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-mode') === settings.mode); });
    }
    // 🔒 계급 해금(재미 설계 #7) — **부드러운 잠금**: 처음 누르면 「어느 계급부터」를 알려 주고, 3초 안에 한 번 더 누르면 그냥 해 본다(현장 시연·교실은 막지 않는다)
    function lockedTap(b, m) {
      var need = UNLOCK[m]; if (!need || !G.praise || G.praise.level() >= need) return false;
      var t = performance.now();
      if (b._lockT && t - b._lockT < 3000) { b._lockT = 0; return false; }
      b._lockT = t; hud.notice('🔒 ' + G.praise.rank(need).name + ' 계급부터 열리는 근무입니다 — 한 번 더 누르면 그냥 해 봅니다', 'info', 3000);
      return true;
    }
    // 🗺 첫 화면 지도 고르기(v0.10.40 · 소유자 「처음부터 선택하기가 가능한지」) — 전에는 교통시설 › 지도 안에 숨어 있었다.
    //  지도는 부팅 때 읽으므로 다른 지도를 누르면 판을 새로 연다. 운전 중에는 순환도로 밖 🛰 관문으로도 건너간다.
    // 🧭 갈래 바로가기(v0.10.173 · 소유자 2026-12-05 「최초화면에서 각 항목별로 잘 찾아갈 수 있도록」) — 여섯 칸 중 하나를 누르면 그 갈래만 펼친다.
    //  한 번 더 누르면 접는다. 마지막으로 연 갈래는 기기에 남겨 다음에도 펼쳐 둔다(교실을 자주 여는 선생님용 — 옛 「더보기」 상자 기억 title_more 를 이었다).
    document.querySelectorAll('.autogo').forEach(function (b) { input.bindTap(b, function () { TG.audio.resume(); G.startAuto(b.getAttribute('data-go')); }); });   // 🤖 첫 화면 오토 두 칸
    (function titleHub() {
      var hub = $('tHub'); if (!hub) return;
      // v0.10.217 — 첫 화면(home) → 모두 보기(menu) → 갈래(sec). 한 번에 한 겹만 보인다. 열 때는 늘 첫 화면부터이고, 지난번에 본 갈래는 「모두 보기」에서 테두리로 알려 준다(tg_title_sec).
      var card = $('titleCard'), tiles = hub.querySelectorAll('[data-sec]'), secs = document.querySelectorAll('#tSecs .tsec');
      function mark(k) { tiles.forEach(function (t) { t.classList.toggle('last', t.getAttribute('data-sec') === k); }); }
      function view(v, k) {
        card.setAttribute('data-view', v); card.scrollTop = 0;
        secs.forEach(function (x) { x.hidden = v !== 'sec' || x.getAttribute('data-sec') !== k; });
        if (v === 'sec') { TG.save.set('title_sec', k); mark(k); }
      }
      G.titleView = view;
      tiles.forEach(function (t) { input.bindTap(t, function () { view('sec', t.getAttribute('data-sec')); TG.audio.ui && TG.audio.ui(); }); });
      input.bindTap($('btnAll'), function () { view('menu'); TG.audio.ui && TG.audio.ui(); });
      document.querySelectorAll('#title .tback').forEach(function (b) { input.bindTap(b, function () { view(b.getAttribute('data-to')); TG.audio.ui && TG.audio.ui(); }); });
      var sv = TG.save.get('title_sec', null); if (sv) mark(sv);
      G.hubMapLabel = function () {   // 지도 칸 밑줄 = 지금 지도 · 출발 동네 — 동네 이름을 칠할 때마다 같이 부른다
        var mt = $('tHubMap'), on = document.querySelector('#mapChips .mapchip.on'), an = $('areaName'); if (!mt) return;
        var nm = on && on.firstChild ? String(on.firstChild.textContent).trim().replace(/^\S+\s+/, '') : (city.mapName || '');
        if (nm) mt.textContent = nm + (an && an.textContent ? ' · ' + an.textContent : '');
      };
      setTimeout(G.hubMapLabel, 0);   // 지도 단추·출발 지역을 그린 뒤
    })();
    (function mapChips() {
      var el = $('mapChips'), idx = TG.MAPS; if (!el) return;
      if (!idx || !idx.maps || idx.maps.length < 2) { el.style.display = 'none'; return; }
      var cur = city.mapId || idx.default || 'seocho';
      el.innerHTML = '<div class="mc-t">🗺 지도 <small>운전 중에는 순환도로 밖 🛰 관문으로도 건너갑니다</small></div>' + idx.maps.map(function (m) {
        return '<button class="mapchip' + (m.id === cur ? ' on' : '') + '" data-mapid="' + m.id + '">' + (m.icon || '🗺') + ' ' + (m.short || m.name) +
          '<small>' + (m.main ? '메인 · 실제 크기' : m.kind === 'twin' ? '디지털 트윈' : '놀이·교육') + '</small></button>'; }).join('') +
        // 다섯째 = 🗜 데이터 압축지도(v0.10.57 · 소유자 「단순히 2D 지도라고 하지 말고 데이터 압축지도」 · 「버튼이 4개인데 5개로」) — 게임과 따로 도는 한 쪽(map2d.html)
        '<button class="mapchip m2d" data-href="https://340patrolman.github.io/datamap/">🗜 데이터 압축지도<small>공공데이터 · 2D</small></button>';
      var m2 = el.querySelector('[data-href]'); if (m2) input.bindTap(m2, function () { location.href = m2.getAttribute('data-href'); });
      el.querySelectorAll('[data-mapid]').forEach(function (b) {
        input.bindTap(b, function () { var id = b.getAttribute('data-mapid'); if (id === cur) return;
          TG.save.set('map', id); location.search = '?map=' + encodeURIComponent(id); });
      });
    })();
    // 📍 출발 지역(v0.10.44 · 소유자 「게임의 출발 지역을 선택할 수 있게 해 주고 그 지역을 대략적으로 설명 및 분야별로 … 필요한 경우 아주 자세히」)
    //  교차로마다 한 줄 요약 → 누르면 📍 이 자리 창을 그 자리 기준으로(개요 + 분야별 · 「자세히」) → 「이 지역에서 출발」이면 기기에 남긴다(지도마다 따로).
    (function areaPicker() {
      var btn = $('btnArea'), pick = $('areaPick'), list = $('apList'); if (!btn || !pick) return;
      var KEY = 'startArea_' + (city.mapId || 'seocho');
      function areaPos(i, j) {   // 그 교차로로 **들어가는** 오른쪽 차로(북쪽에서 남쪽으로 · 맨 위 줄이면 남쪽에서 북쪽으로), 70m 앞
        var N = city.nodes[i][j], lo = city.laneOff('v', i, Math.min(1, city.lanesOf('v', i) - 1));
        // 거리는 **블록 길이의 45%** 를 넘지 않게(축약 지도는 블록이 80 단위라 70 이면 옆 교차로 상자에 들어갔다 — 검증)
        var gap = j > 0 ? N.z - city.nodes[i][j - 1].z : city.nodes[i][j + 1].z - N.z, back = Math.min(70, gap * 0.45);
        return j > 0 ? { x: N.x - lo, z: N.z - back, h: 0 } : { x: N.x + lo, z: N.z + back, h: Math.PI };
      }
      G.areaPos = areaPos;
      function label() { var s = TG.save.get(KEY, null); if (!s) return '기본 자리'; var ij = s.split(','), N = city.nodes[+ij[0]] && city.nodes[+ij[0]][+ij[1]]; return N ? city.nodeName(N) : '기본 자리'; }
      function paint() { var el = $('areaName'); if (el) el.textContent = label(); if (G.hubMapLabel) G.hubMapLabel(); }
      function summary(i, j) {
        var N = city.nodes[i][j], parts = [];
        if (G.pop && G.pop.ready && G.pop.ready()) { var dg = G.pop.dongOf(N); if (dg && dg.name) parts.push(dg.name); }
        var st = layers && layers.nodeStat ? layers.nodeStat(i, j) : null; if (st && st.total) parts.push('사고 ' + st.total + '건');
        if (G.citydata && G.citydata.ready()) {
          var p = { x: N.x, z: N.z }, sp = G.citydata.volSpot('v', i, N.x, N.z) || G.citydata.volSpot('h', j, N.x, N.z), v = sp ? G.citydata.volAt(sp, new Date()) : null;
          if (v) parts.push('지금 시간당 ' + v.now.toLocaleString() + '대');
          var ev = G.citydata.eventsNear(N.x, N.z, (TG.MAP && TG.MAP.scale1to1 ? 1200 : 82), new Date(), 0).length; if (ev) parts.push('오늘 행사 ' + ev);
        }
        var sw = (city.subways || []).filter(function (s) { return Math.hypot(s.x - N.x, s.z - N.z) < (TG.MAP && TG.MAP.scale1to1 ? 400 : 30); }).map(function (s) { return s.name; });
        if (sw.length) parts.push('🚇 ' + sw.join('·'));
        return parts.join(' · ') || '자료 없음';
      }
      function openList() {
        var cur = TG.save.get(KEY, null), h = '<button class="ap-row' + (!cur ? ' on' : '') + '" data-ij=""><b>기본 자리</b><span>지도가 정한 처음 자리(' + esc(city.mapName) + ')</span></button>';
        var rows = [];
        for (var i = 0; i < city.nodes.length; i++) for (var j = 0; j < city.nodes[i].length; j++) rows.push({ i: i, j: j, name: city.nodeName(city.nodes[i][j]) });
        rows.sort(function (a, b) { var ra = /역|사거리|병원|전당|터미널|대교/.test(a.name) ? 0 : 1, rb = /역|사거리|병원|전당|터미널|대교/.test(b.name) ? 0 : 1; return ra - rb || (a.name < b.name ? -1 : 1); });
        rows.forEach(function (r) { h += '<button class="ap-row' + (cur === r.i + ',' + r.j ? ' on' : '') + '" data-ij="' + r.i + ',' + r.j + '"><b>' + esc(r.name) + '</b><span>' + esc(summary(r.i, r.j)) + '</span></button>'; });
        list.innerHTML = h; pick.style.display = 'flex';
        list.querySelectorAll('[data-ij]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-ij'); if (!v) { TG.save.set(KEY, null); paint(); pick.style.display = 'none'; hud.notice('📍 출발 지역 — 기본 자리', 'info', 1800); return; } detail(+v.split(',')[0], +v.split(',')[1]); }); });
      }
      function detail(i, j) {
        if (!G.here) return;
        var N = city.nodes[i][j], card = $('hereCard'); pick.style.display = 'none';
        if (card && card.parentNode !== document.body) { G.hereHome = card.parentNode; document.body.appendChild(card); }
        if (card) card.classList.add('ontitle');
        var back = function () { G.here.close(); restore(); openList(); };
        G.here.open({ at: { x: N.x, z: N.z }, name: city.nodeName(N), title: '📍 ' + city.nodeName(N), overview: true, closeLabel: '↩ 목록',
          onClose: function () { restore(); openList(); },
          buttons: [{ label: '🚓 이 지역에서 출발', fn: function () { TG.save.set(KEY, i + ',' + j); paint(); G.here.close(); restore(); hud.notice('📍 출발 지역 — ' + city.nodeName(N) + ' · 다음 근무가 여기서 시작합니다', 'good', 2600); } }, { label: '↩ 목록으로', fn: back }] });
        if (card) card.classList.add('ontitle');
      }
      function restore() { var card = $('hereCard'); if (card) { card.classList.remove('ontitle'); if (G.hereHome && card.parentNode !== G.hereHome) G.hereHome.appendChild(card); } }
      input.bindTap(btn, openList);
      input.bindTap($('apClose'), function () { pick.style.display = 'none'; });
      input.bindTap($('jamClose'), function () { if (G.jam) G.jam.close(); showTitle(); });
      paint();
      G.areaPicker = { open: openList, detail: detail, key: KEY, label: label, set: function (i, j) { TG.save.set(KEY, i + ',' + j); paint(); } };
    })();
    // 🗺 우리 동네 카드의 「🚓 여기서 출근」(v0.10.62) — 출발 지역을 그 교차로로 두고 순찰 근무를 연다
    // 🔗 같은 자리 열쇠(v0.10.119) — 데이터 압축지도 카드의 「🚓 여기서 근무해 보기」(?at=INT-코드 | 위도,경도 · &nm=이름)
    if (TG.NowRisk) TG.NowRisk.load();   // 📊 지금 이 시각 실제 사고(v0.10.120) — 작은 파일 하나
    // 🧪 만약에 실행기(v0.10.121) — whatif.js 가 이 창구로만 세상을 돌린다(그리지 않고 빠르게)
    G.simCore = {
      start: function (mode) { start(G.simBusy ? 'sedan' : settings.car, mode);   // 🧪 시뮬은 늘 쏘나타 순찰차(v0.10.130 — 설정 「무작위」가 씨앗 전 난수로 차종을 골라 길이·폭이 판마다 달랐다)
        if (hud.clearHint) hud.clearHint(); },
      step: function (n, dt) { for (var q = 0; q < n; q++) { if (G.state !== 'play') return false; if (G.paused) { if (G.pauseReasons && G.pauseReasons.ticket) { enforcement.tickTicket(dt); if (G.auto) G.auto.tickPaused(dt); } continue; } if (!G.simBusy) { TG.perf.sample(1000 * dt); TG.perf.update(dt); } update(dt); } return true; },   // 🧪 시뮬 걸음(1/30초)을 「느린 화면」으로 읽어 스폰 배율이 0.3 까지 깎였다(v0.10.127 실측 — 10초 안에 차·사람 30%) — 시뮬 동안 성능 조절은 손대지 않는다
      park: function (i, j) {   // 순찰차는 그 교차로 북쪽(맨 위 줄이면 남쪽) 보도 바깥에 세워 둔다 — 차로를 막지 않게 · 스폰은 이 둘레에서
        var N = city.nodes[i][j], gap = j > 0 ? N.z - city.nodes[i][j - 1].z : city.nodes[i][j + 1].z - N.z, dz = Math.min(45, gap * 0.4) * (j > 0 ? -1 : 1);
        player.teleport(N.x + city.sideOff('v', i) + 3, N.z + dz, 0); player.vx = 0; player.vz = 0; player.resync(); if (player.siren) toggleSiren(); },
      ctx: function () { return { city: city, traffic: traffic, peds: peds, signals: signals, C: C, player: player, weather: weather }; },
      // 기준 시각으로 신호 계획을 맞춘다(경찰청 시간대 계획 · 로컬 실측 현시) — 없으면 지금 시각
      clock: function (date) { var d = date || new Date(); if (G.signalTod && signals.applyTod) signals.applyTod(G.signalTod, d); if (G.realPhaseData && signals.applyReal) signals.applyReal(G.realPhaseData, d); },
      title: function () { showTitle(); }
    };
    document.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-wi-open]') : null; if (!b || !G.whatIf) return; var p = b.getAttribute('data-wi-open').split(','); G.whatIf.open(+p[0], +p[1]); });
    G.startAt = function (k) {
      var P = TG.PlaceKey, grid = city.nodes && city.nodes.length === 5 && city.nodes[0].length === 5, hit = P && P.find(k);
      if (!grid) { hud.notice('🔗 이 지도에는 서초 간선 교차로 25곳이 없습니다 — 🛰 서초구 1:1 지도에서 엽니다', 'warn', 4200); return false; }
      if (!hit || !hit.n) { hud.notice('🔗 ' + (k.nm || '고른 자리') + ' — 게임의 서초 간선 교차로 25곳 밖입니다' + (hit && hit.near ? '(가장 가까운 ' + hit.near.name + ' ' + Math.round(hit.m) + 'm)' : ''), 'warn', 4600); return false; }
      G.startPatrolAt(hit.n.i, hit.n.j);
      var how = hit.by === 'tgis' ? 'T-GIS 교차로코드 ' + hit.n.tgis : '가장 가까운 게임 교차로 · ' + Math.round(hit.m) + 'm';
      setTimeout(function () { if (G.state === 'play') hud.notice('📍 ' + city.nodeName(city.nodes[hit.n.i][hit.n.j]) + '에서 근무 시작 — ' + how, 'info', 3600); }, 900);
      return true;
    };
    G.startPatrolAt = function (i, j) { if (G.areaPicker && G.areaPicker.set) G.areaPicker.set(i, j); applyMode('patrol'); G.chapterNext = false; start(settings.car); };
    document.querySelectorAll('.mpick[data-mode]').forEach(function (b) { input.bindTap(b, function () { var m = b.getAttribute('data-mode'); if (lockedTap(b, m)) return; applyMode(m); if (MODES[m] && G.state === 'title') start(settings.car); }); });   // 서랍 안 근무·교실은 누르면 바로 시작한다(고르고 또 누르지 않게)
    applyMode(settings.mode || 'patrol');
    // 조작 배치: 조이스틱(원형 스틱 + 버튼) / 게임패드(십자키 + △○×□ + L1·R1). 타이틀 버튼 · 일시정지 선택 · 설명 창에서 고른다
    // (v0.10.157) 🚗 핸들·페달이 기본 — 소유자 「비슷한 상용 게임과 사용 방법이 비슷한 게 좋겠다 · 화면 버튼 구성과 위치 전부 네 판단대로」.
    //  모바일 운전 게임은 거의 다 「왼손 조향 · 오른손 페달」이다. 조이스틱을 고른 적이 있어도 한 번은 새 배치로 옮기고(ctl2) 알린다 — 메뉴에서 되돌릴 수 있다.
    function applyCtl(name) {
      settings.ctl = name === 'pad' ? 'pad' : name === 'stick' ? 'stick' : 'pedal'; TG.save.set('settings', settings);
      document.body.classList.toggle('padctl', settings.ctl === 'pad');
      document.body.classList.toggle('pedalctl', settings.ctl === 'pedal'); toolTrayFit(); toolsOpen(false);
      if (TG.hudpos) TG.hudpos.apply();
      document.querySelectorAll('.cpick[data-ctl]').forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-ctl') === settings.ctl); });
      var oc = $('optCtl'); if (oc) oc.value = settings.ctl;
    }
    G.applyCtl = applyCtl;
    document.querySelectorAll('.cpick[data-ctl]').forEach(function (b) { input.bindTap(b, function () { applyCtl(b.getAttribute('data-ctl')); }); });
    if ($('optCtl')) $('optCtl').addEventListener('change', function () { applyCtl($('optCtl').value); });
    // 🧰 장비 상자 — 자주 안 쓰는 단추를 한 단추 안에 접는다. 핸들·페달일 때만 단추들을 상자로 옮기고, 다른 배치로 바꾸면 제자리로 돌려놓는다(DOM 위치째).
    //  「이 자리」도 상자 안 — 아래 가운데는 안내 글 자리가 됐다(위쪽 가운데의 신호등·표지판을 가리지 않으려고 · 소유자 2026-11-21).
    var TRAY = ['btnPA', 'btnCam', 'btnRadio', 'btnEmerg', 'btnSport', 'btnHere'], trayHome = {};
    function toolTrayFit() {
      var tray = $('toolTray'); if (!tray) return;
      var on = document.body.classList.contains('pedalctl') && !document.body.classList.contains('onfoot');
      TRAY.forEach(function (id) {
        var el = $(id); if (!el) return;
        if (!trayHome[id]) trayHome[id] = { p: el.parentNode, n: el.nextSibling };
        var want = on && !(id === 'btnEmerg' && document.body.classList.contains('callon'));
        if (want && el.parentNode !== tray) tray.appendChild(el);
        else if (!want && el.parentNode === tray) trayHome[id].p.insertBefore(el, trayHome[id].n && trayHome[id].n.parentNode === trayHome[id].p ? trayHome[id].n : null);
      });
      tray.setAttribute('data-n', tray.children.length);
    }
    var toolsT = 0;
    function toolsOpen(on) { document.body.classList.toggle('toolsopen', !!on); toolsT = on ? 8 : 0; var b = $('btnTools'); if (b) b.classList.toggle('on', !!on); }
    G.toolsOpen = toolsOpen;
    input.bindTap($('btnTools'), function () { toolsOpen(!document.body.classList.contains('toolsopen')); });
    if ($('toolTray')) $('toolTray').addEventListener('pointerup', function () { setTimeout(function () { toolsOpen(false); }, 160); });   // 하나 고르면 접힌다
    window.addEventListener('resize', function () { G.mmR9 = 0; setTimeout(toolTrayFit, 30); });
    G.toolsTick = function (dt) {
      if (toolsT > 0) { toolsT -= dt; if (toolsT <= 0) toolsOpen(false); }   // 8초 동안 안 쓰면 저절로 접힌다
      var call = !!(G.dispatch && G.dispatch.emergency && G.dispatch.emergency()) || !!G.emergOn;
      document.body.classList.toggle('callon', call);   // 112 긴급 신고 중(또는 긴급 운행 중)에는 🚨 긴급을 상자 밖으로 꺼낸다
      var B9 = document.body.classList, fk = [B9.contains('pedalctl'), B9.contains('onfoot'), call, B9.contains('portrait')].join();
      if (fk !== G.trayKey) { G.trayKey = fk; toolTrayFit(); if (B9.contains('onfoot')) toolsOpen(false); }
      var mm9 = $('minimap'); if (mm9 && mm9.offsetWidth) { var rr9 = Math.round(window.innerWidth - mm9.getBoundingClientRect().left + 8); if ((!G.mmR9 || rr9 > G.mmR9) && rr9 > 40 && rr9 < window.innerWidth / 2) { G.mmR9 = rr9; document.body.style.setProperty('--mmR', rr9 + 'px'); } }   // ☰·시점은 지도 바로 왼쪽(지도 크기가 기기마다 다르다 · 신호 앞에서 지도가 접혀도 단추는 제자리 — 커질 때만 따라간다)   // 내리면(도보) 앰프·단속 등을 제자리로 — 걸으면서도 쓴다
      if (G.ctlMoved && G.state === 'play' && !onFoot() && document.body.classList.contains('pedalctl')) { G.ctlMoved = false; hud.notice('🚗 조작이 바뀌었습니다 — 왼손 ◀ ▶ 핸들 · 오른손 페달 · 🧰 장비 상자. 조이스틱은 메뉴 › 조작에서', 'info', 6000); }
    };
    if (!settings.ctl2) { if (settings.ctl === 'stick') G.ctlMoved = true; if (settings.ctl !== 'pad') settings.ctl = 'pedal'; settings.ctl2 = true; }
    applyCtl(settings.ctl || 'pedal');
    function showCtlHelp(on) { var e = $('ctlHelp'); if (!e) return; e.style.display = on ? 'flex' : 'none'; if (G.state === 'play') setPaused(on, 'help'); }
    G.showCtlHelp = showCtlHelp;
    input.bindTap($('btnCtlHelp'), function () { showCtlHelp(true); }); input.bindTap($('btnCtlHelp2'), function () { showCtlHelp(true); }); input.bindTap($('btnCtlHelpClose'), function () { showCtlHelp(false); });
    input.onGamepad = function (on, id) { hud.notice(on ? '🎮 게임패드 연결: ' + (id || '').slice(0, 28) + ' — 왼쪽 스틱 조향 · RT 가속 · LT 브레이크 · □ 단속 · △ 앰프' : '게임패드 연결 해제', 'info', 4500); log('게임패드 ' + (on ? '연결 ' + id : '해제')); };
    // 시점: 타이틀의 선택 버튼 + 게임 중 「시점」 버튼 / C 키
    function applyView(mode, announce) {
      settings.cam = mode; TG.save.set('settings', settings);
      document.querySelectorAll('.viewpick').forEach(function (x) { x.classList.toggle('sel', x.getAttribute('data-view') === mode); });
      if (player) player.setView(mode);
      resize();
      camInit = false;
      if (announce && G.state === 'play') hud.notice(mode === 'cockpit' ? '차내 시점' : '추적 시점', 'info', 1200);
    }
    G.applyView = applyView;
    document.querySelectorAll('.viewpick').forEach(function (b) { input.bindTap(b, function () { applyView(b.getAttribute('data-view'), false); }); });
    input.bindTap($('btnView'), function () { if (G.state === 'play') applyView(settings.cam === 'cockpit' ? 'chase' : 'cockpit', true); });
    input.onKey('KeyC', function () { if (G.state === 'play') applyView(settings.cam === 'cockpit' ? 'chase' : 'cockpit', true); });
    applyView(settings.cam, false);
    input.bindTap($('introSkip'), endIntro);
    // 인트로 중 화면을 누르면 건너뛴다 — 다만 **소리를 푸는 첫 터치는 건너뛰지 않는다.**
    // 전에는 안내 띠가 「화면을 한 번 터치하면 소리가 납니다」라고 적혀 있는데, 그대로 누르면 인트로가 끝나 버렸다.
    // 그 터치로 오디오가 열렸으면 인트로를 처음으로 되감아 테마의 대타격(12.6초 타이틀)을 화면과 같이 듣게 한다.
    $('intro').addEventListener('pointerdown', function () {
      var was = TG.audio.running;
      TG.audio.resume();
      // 시작 화면을 거쳤으면(v0.9.59) 소리는 이미 그 터치에서 정해졌다 — 되감지 않는다.
      // 「🔇 소리 없이 시작」이면 오디오가 끝내 안 열려서, 전에는 누를 때마다(건너뛰기까지) 인트로가 **처음부터 다시** 돌았다.
      if (!was && !G.bootGated) { if (intro.t > 1.2) startIntro(); return; }   // 소리를 푼 터치 — 건너뛰지 않는다
      if (intro.t > 1.5) endIntro();
    });
    input.bindTap($('btnSiren'), toggleSiren);
    input.bindTap($('btnPause'), function () { if (G.state === 'play') setPaused(!G.pauseReasons.menu, 'menu'); });
    input.bindTap($('btnResume'), function () { setPaused(false, 'menu'); });
    input.bindTap($('btnQuit'), function () { endShift('근무 종료(직접 종료)'); setPaused(false, 'menu'); });
    input.bindTap($('btnRecover'), function () { setPaused(false, 'menu'); recoverToRoad('마지막 도로 위치로 복귀'); });
    // ☰ 메뉴 — 소유자 「메뉴 버튼이 없네 멈춤 버튼이 그 기능을 하고는 있지만」. 여는 창은 같지만 이름이 메뉴다.
    input.bindTap($('btnMenu'), function () { if (G.state === 'play') setPaused(true, 'menu'); });
    // 화면 배치는 **모드가 없다** — 아무 때나 단추·칸을 **길게 눌러** 옮긴다(js/hudpos.js).
    // 소유자: 「화면배치 완료·처음배치로 단추는 작동하지도 않고 저 자체가 필요없어」 → 안내 띠와 그 단추들을 지웠다.
    // 📳 진동 시험 — 폰이 진동을 지원하는지, 설정이 켜져 있는지 손으로 확인한다(아이폰은 Vibration API 가 없다)
    input.bindTap($('btnBuzzTest'), function () {
      var okv = buzz(TG.HAPTIC.tap);
      setTimeout(function () { buzz(TG.HAPTIC.bad); }, 420);
      setTimeout(function () { buzz(TG.HAPTIC.ok); }, 900);
      hud.notice(okv === false ? '📳 진동이 꺼져 있습니다(설정에서 켜세요)' :
        (navigator.vibrate ? '📳 짧게 · 길게 · 두 번 울립니다 — 느껴지지 않으면 폰의 진동·무음 설정을 확인하세요' :
         '📳 이 기기(브라우저)에는 진동 기능이 없습니다 — 아이폰 사파리가 그렇습니다'), 'info', 4200);
    });
    input.bindTap($('btnLayoutReset'), function () { if (TG.hudpos) { TG.hudpos.reset(); hud.notice('화면 배치를 처음으로 되돌렸습니다 — 단추를 길게 누르면 옮길 수 있습니다', 'info', 2600); } });

    input.bindTap($('btnAgain'), function () { hud.hideEnd(); showTitle(); });
    // ▶ 다시 — 방금 한 근무를 그대로 다시(캠페인 장이었으면 지금 장으로). 타이틀을 거치지 않는다
    input.bindTap($('btnShare'), function () { if (G.share) G.share.open(G.stats); });   // 📤 결과 카드(#10)
    input.bindTap($('btnRetry'), function () { hud.hideEnd(); var rm = G.mode; if (G.lastRunChapter && G.campaign) { rm = G.campaign.mode(); G.chapterNext = true; } start(settings.car, rm); });
    var optH = $('optHints'), optS = $('optStopbar'), optA = $('optSound');
    if (optH && optS && optA) { optH.checked = settings.hints; optS.checked = settings.stopbar; optA.checked = settings.sound;
    optH.addEventListener('change', function () { settings.hints = optH.checked; hud.setHints(optH.checked); TG.save.set('settings', settings); });
    optS.addEventListener('change', function () { settings.stopbar = optS.checked; hud.setStopbar(optS.checked); TG.save.set('settings', settings); });
    optA.addEventListener('change', function () { settings.sound = optA.checked; TG.audio.setMuted(!optA.checked); TG.save.set('settings', settings); }); }
    var optAs = $('optAssist'), optP = $('optPano');
    if (optAs) optAs.checked = settings.assist !== false; if (optP) optP.checked = settings.pano === true;
    if (optAs) optAs.addEventListener('change', function () { settings.assist = optAs.checked; if (player) player.assist = optAs.checked; TG.save.set('settings', settings); });
    if (optP) optP.addEventListener('change', function () { settings.pano = optP.checked; TG.save.set('settings', settings); resize(); });
    var optQ = $('optHQ');
    if (optQ) {
      optQ.checked = settings.hq === true;
      optQ.addEventListener('change', function () { settings.hq = optQ.checked; TG.save.set('settings', settings); applyQuality(); resize(); hud.notice(optQ.checked ? '고화질 켬 — 해상도·그림자를 올렸습니다' : '표준 화질', 'info', 2200); });
    }
    var optOl = $('optOld');   // 🖼 (v0.10.197) 사실적인 그림층을 끄고 예전 그림으로
    if (optOl) { optOl.checked = settings.oldLook === true; optOl.addEventListener('change', function () { settings.oldLook = optOl.checked; TG.save.set('settings', settings); location.reload(); }); }
    var optE = $('optEasy');
    if (optE) { optE.checked = settings.easy !== false; optE.addEventListener('change', function () { settings.easy = optE.checked; TG.save.set('settings', settings); }); }
    // 🎵 근무 배경 음악(v0.10.17) — 끄면 그 자리에서 내려간다. 기기에 저장한다.
    var optMu = $('optMusic');
    if (optMu) {
      optMu.checked = settings.music !== false;
      optMu.addEventListener('change', function () {
        settings.music = optMu.checked; TG.save.set('settings', settings);
        if (!optMu.checked) { if (TG.audio.stopDutyScore) TG.audio.stopDutyScore(0.8); }
        else if (G.state === 'play' && SCORE_MODES[G.mode] && settings.sound !== false && TG.audio.dutyScore) TG.audio.dutyScore();
      });
    }
    var optSt = $('optStick');
    if (optSt) {
      optSt.value = settings.stickFix === false ? 'float' : 'fixed'; input.setStickFixed(settings.stickFix !== false);
      optSt.addEventListener('change', function () { settings.stickFix = optSt.value === 'fixed'; TG.save.set('settings', settings); input.setStickFixed(settings.stickFix); });
    }
    if ($('btnStickReset')) input.bindTap($('btnStickReset'), function () { input.resetStickPos(); hud.notice('🕹 조이스틱을 처음 자리로 돌렸습니다', 'info', 1800); });
    var optVb = $('optVibrate');
    if (optVb) { optVb.checked = settings.vibrate !== false; optVb.addEventListener('change', function () { settings.vibrate = optVb.checked; TG.save.set('settings', settings); if (optVb.checked) buzz(40); }); }
    // 배속 단추와 판: 1.0~3.0배 · 0.1 단위와 0.5 단위 · 1배 되돌리기. 키보드 [ ] (Shift 와 함께 0.5) · \ = 1배
    // 세로 화면 한 줄 계기 칸(v0.9.98): 누르면 온디맨드 칸(남은 시간·단속·최고 속도·정지거리·랩)을 펼치고 다시 누르면 접는다
    input.bindTap($('hudbar'), function () { if (document.body.classList.contains('portrait') || document.body.classList.contains('pedalctl')) document.body.classList.toggle('hudmore'); });   // (v0.10.157) 핸들·페달 가로 화면도 계급 막대는 계기 칸을 눌렀을 때만
    // 메뉴 안으로 모은 작은 단추들(시점 · 조작 설명 · 배속)
    // 🗺 지도 보이기(v0.10.47) — 자동(신호 앞에서 접힘) · 늘 펼침 · 아이콘만
    function paintMm() { var m = settings.mm || 'auto'; document.querySelectorAll('.mmpick').forEach(function (b) { b.classList.toggle('sel', b.getAttribute('data-mm') === m); }); }
    document.querySelectorAll('.mmpick').forEach(function (b) { input.bindTap(b, function () { settings.mm = b.getAttribute('data-mm'); TG.save.set('settings', settings); paintMm(); if (minimap) minimap.pinT = 0; mmAuto(0); }); });
    paintMm();
    input.bindTap($('pmView'), function () { setPaused(false, 'menu'); if (G.state === 'play') applyView(settings.cam === 'cockpit' ? 'chase' : 'cockpit', true); });
    input.bindTap($('pmHelp'), function () { setPaused(false, 'menu'); showCtlHelp(); });
    input.bindTap($('btnTutor'), function () {
      // 소유자 「튜토리얼이 필요하고」 — 첫 출근(판 안에서 하나씩 알려 주는 안내)을 언제든 다시 한다
      TG.save.set('firstshift', false);
      applyMode('patrol'); start(settings.car);
    });
    input.bindTap($('pmFirst'), function () { TG.save.set('firstshift', false); setPaused(false, 'menu'); applyMode('patrol'); start(settings.car); });   // 첫 출근을 다시 한다
    input.bindTap($('pmSpeed'), function () { setPaused(false, 'menu'); var ps = $('speedPanel'); if (ps) ps.hidden = false; });
    var bSp = $('btnSpeed'), pSp = $('speedPanel');
    if (bSp && pSp) {
      input.bindTap(bSp, function () { pSp.hidden = !pSp.hidden; });
      // 늦게 · 보통 · 빨리 — 소유자 「어린이 보행교실 안에서 실제 신호값으로 진행하면 너무 많이 기다리게 되므로
      // 진행되는 시간을 늦게 보통 빨리 등으로 속도를 조절할 수 있게 해서 빠른 진행도 되게 하자」.
      var tsSet = pSp.querySelectorAll('[data-tsset]');
      for (var si = 0; si < tsSet.length; si++) (function (b) {
        input.bindTap(b, function () { setTimeScale(parseFloat(b.getAttribute('data-tsset'))); });
      })(tsSet[si]);
      var tsBtns = pSp.querySelectorAll('[data-ts]');

      for (var tbi = 0; tbi < tsBtns.length; tbi++) (function (b) {
        input.bindTap(b, function () { var a = b.getAttribute('data-ts'); setTimeScale(a === 'reset' ? 1 : (G.timeScale || 1) + parseFloat(a)); });
      })(tsBtns[tbi]);
    }
    input.onKey('BracketRight', function () { setTimeScale((G.timeScale || 1) + ((input.held.ShiftLeft || input.held.ShiftRight) ? 0.5 : 0.1)); });
    input.onKey('BracketLeft', function () { setTimeScale((G.timeScale || 1) - ((input.held.ShiftLeft || input.held.ShiftRight) ? 0.5 : 0.1)); });
    input.onKey('Backslash', function () { setTimeScale(1); });
    // 목소리 고르기 — 기기에 있는 한국어 목소리를 보여 주고 고른 것을 기억한다(소유자 집사람 지적: 「여자 목소리가 너무 기계음」).
    // 목록은 브라우저가 늦게 채우므로 voiceschanged 에서 한 번 더 그린다.
    function fillVoices() {
      var sel = $('optVoice'); if (!sel || !TG.audio.voices) return;
      var list = TG.audio.voices(), cur = settings.voice || '';
      sel.innerHTML = '<option value="">자동(가장 자연스러운 것)</option>';
      list.forEach(function (v) {
        var o = document.createElement('option');
        o.value = v.name; o.textContent = v.name.replace(/\s*-\s*Korean.*$/i, '') + (v.sex === 'f' ? ' · 여성' : v.sex === 'm' ? ' · 남성' : '') + (v.local ? '' : ' · 온라인');
        sel.appendChild(o);
      });
      sel.value = cur;
      if (cur) TG.audio.setVoice(cur);
    }
    fillVoices();
    try { if (window.speechSynthesis) window.speechSynthesis.addEventListener('voiceschanged', fillVoices); } catch (e) { }
    if ($('optVoice')) $('optVoice').addEventListener('change', function () {
      settings.voice = $('optVoice').value || ''; TG.save.set('settings', settings);
      TG.audio.setVoice(settings.voice);
      TG.audio.resume(); TG.audio.say('서울교통 순찰근무입니다. 안전 운전 하십시오', { kind: 'officer' });
    });
    input.bindTap($('btnVoiceTest'), function () {
      TG.audio.resume();
      TG.audio.say('서울교통 순찰근무입니다. 안전 운전 하십시오', { kind: 'officer' });
      setTimeout(function () { TG.audio.say('초록불이 켜졌어요. 손을 들고 천천히 건너요', { kind: 'kid', queue: true }); }, 2600);
      hud.notice('🔊 목소리 들어보기 — 경찰관 · 어린이 순서로 말합니다(기기에 목소리가 여럿이면 목록에서 고르세요)', 'info', 4200);
    });
    setTimeScale(settings.speed || 1);
    // 옮길 수 있는 것들 — 소유자가 든 것(미니맵·경광등·단속·앰프·블랙박스·무전)에 방향지시등·작은 단추·하차·손 들기까지 넣었다.
    // 조이스틱(#stickBase)은 넣지 않는다 — 누른 자리로 스스로 옮겨 가는 물건이라 저장한 자리와 싸운다.
    // 화면에 보이는 것은 **모두** 옮길 수 있다(소유자: 「여기서 보이는 모든 버튼들과 화면에서 움직일 수 있게 해줘」).
    // 계기 칸(hudbar)까지 넣는다. 조이스틱(#stickBase)만 뺀다 — 누른 자리로 스스로 옮겨 가는 물건이라 저장한 자리와 싸운다.
    if (TG.hudpos) TG.hudpos.register(['hudbar', 'minimap', 'btnSiren', 'btnEnforce', 'btnPA', 'btnCam', 'btnRadio', 'btnBeast', 'btnLook', 'btnSigL', 'btnSigR', 'btnSport', 'btnEmerg', 'btnHaz',
                        'btnPause', 'btnMenu', 'btnView', 'btnSpeed', 'btnCtlHelp', 'btnFoot', 'btnHand', 'btnRun', 'btnRev', 'btnBox', 'btnCone', 'btnTow', 'btnGate', 'btnTools', 'target', 'kidSteps']);

    // 음량(기본 30% — 은은하게). 마스터 게인에 바로 반영
    if (typeof settings.volume !== 'number') settings.volume = 0.3;
    var optV = $('optVolume'), optVV = $('optVolumeVal');
    if (optV && optVV) { optV.value = Math.round(settings.volume * 100); optVV.textContent = optV.value + '%'; }
    TG.audio.setVolume(settings.volume);
    if (optV) optV.addEventListener('input', function () { settings.volume = optV.value / 100; optVV.textContent = optV.value + '%'; TG.audio.setVolume(settings.volume); TG.save.set('settings', settings); });
    // 앰프(확성기): 버튼·M 키. 누를 때마다 안내 문구를 돌아가며 방송
    var PA_LINES = ['앞 차량, 우측 가장자리에 정차하십시오', '서행하십시오, 전방에 보행자가 있습니다', '무단횡단은 위험합니다, 횡단보도를 이용하십시오', '순찰 중입니다, 안전 운전 부탁드립니다'];
    var paIdx = 0;
    // 앰프는 대상을 가려 방송한다: 가까운 무단횡단 보행자 → 보행자용, 위반 차량(이륜차·자전거는 따로) → 차량용, 없으면 일반 안내를 돌아가며.
    function paTarget() {
      var me = actor(), best = null, bd = 1e9, pf = me.forward();
      peds.peds.forEach(function (p) { var recent = p.jayLive || (p.jayDone && p.jayT < 12); if (!recent || p.warned) return; var d = Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z); if (d < 45 && d < bd) { bd = d; best = { kind: 'ped', ped: p }; } });
      traffic.cars.forEach(function (c) { if (!c.violation && !c.trait) return; var dx = c.pos.x - me.pos.x, dz = c.pos.z - me.pos.z, d = Math.hypot(dx, dz); if (d < 60 && dx * pf[0] + dz * pf[1] > -3 && d < bd) { bd = d; best = { kind: 'car', sub: c.isPM ? 'pm' : c.isMoto ? 'moto' : c.isBike ? 'bike' : 'car', car: c }; } });
      return best;
    }
    function pa() {
      if (G.state !== 'play') return; TG.audio.resume();
      var tgt = paTarget(), line;
      if (tgt && tgt.kind === 'ped') line = tgt.ped.jayKind === 'red' ? '보행자, 정지하세요. 보행 신호를 기다리세요' : '보행자, 정지하세요. 횡단보도로 건너세요';
      else if (tgt && tgt.sub === 'pm') line = '킥보드, 정지하세요. 보도에서 내려 끌고 가세요';
      else if (tgt && tgt.sub === 'bike') line = '자전거, 정지하세요. 내려서 끌고 가세요';
      else if (tgt && tgt.sub === 'moto') line = '이륜차, 정지하세요. 우측 가장자리에 정차하십시오';
      else if (tgt && tgt.kind === 'car') line = (tgt.car.isBus ? '앞 버스' : tgt.car.type === 'truck' ? '앞 화물차' : '앞 차량') + ', 우측 가장자리에 정차하십시오';
      else { line = PA_LINES[paIdx % PA_LINES.length]; paIdx++; }
      TG.audio.alert(); TG.audio.pa(line); hud.notice('📢 앰프 — ' + line, 'info', 2600);
      if (tgt) selectTarget(tgt);
    }
    input.bindTap($('btnPA'), pa);
    input.onKey('KeyM', pa);
    // 📹 블랙박스 영상 단속(B) · 📡 무전 상황 전파(T) — 이륜차·자전거·PM 의 단순 위반은 추격하지 않고 이 둘로 처리한다
    function blackbox() { if (response) response.blackbox(); }
    function radio() { if (response) response.radio(); }
    input.bindTap($('btnCam'), blackbox); input.onKey('KeyB', function () { if (totKeysOn()) { G.tot.prev(); return; } blackbox(); });
    input.bindTap($('btnRadio'), radio); input.onKey('KeyT', radio);
    // 🔥 비스트 모드(추격전) — 원칙대로 따라간 만큼 찬 게이지를 쓴다
    function beastGo() { if (G.state === 'play' && G.chase) G.chase.beastGo(); }
    input.bindTap($('btnBeast'), beastGo); input.onKey('KeyH', beastGo);
    // 🚧 현장 안전조치 — 한 단추로 순서대로: 라바콘 차로 차단(필요한 수만큼) → 야간·악천후면 불꽃신호기 점화.
    // 문구·수치는 laws.json incidentScene(티북 문구)에서 온다.
    function sceneAct() {
      if (G.state !== 'play' || G.paused || !G.iscene) return;
      var car = sceneCar();
      if (!car) { hud.notice('🚧 라바콘: 근처에 사고·고장 현장이 없습니다', 'warn', 2200); return; }
      var nx = G.iscene.next(car), L = (G.laws && G.laws.incidentScene) || null, OM = G.iscene.orderMsg;
      // (v0.10.198) 사고 차는 블랙박스 → 필요하면 사진 → 바로 가차로. 못 움직일 때만 아래 라바콘으로 내려간다
      if (nx.step === 'bb' || nx.step === 'photo' || nx.step === 'move') {
        var oa = G.iscene.orderAct(car);
        if (oa.step === 'bb') {
          hud.notice('📹 ' + OM(oa.bb ? 'bbYes' : 'bbNo'), oa.bb ? 'good' : 'info', 3200);
          TG.audio.say(oa.bb ? '블랙박스 확인했습니다' : '블랙박스가 없습니다. 사진부터 찍겠습니다', { kind: 'officer', queue: true });
        } else if (oa.step === 'photo') {
          if (hud.flash) hud.flash(); if (TG.audio.shutter) TG.audio.shutter();
          hud.notice('📸 ' + OM('photoDone'), 'good', 3000);
        } else if (oa.canMove) {
          hud.notice('↗ ' + OM('moving'), 'good', 3600);
          TG.audio.say('차를 바로 가차로로 옮기겠습니다', { kind: 'officer', queue: true });
        } else {
          var cw = (L && L.order && L.order.cant) || [];
          hud.notice('⛔ ' + (cw[oa.why % (cw.length || 1)] || '') + ' ' + OM('cant'), 'warn', 4600);
          TG.audio.say('차가 움직이지 않습니다. 라바콘으로 막겠습니다', { kind: 'officer', queue: true });
        }
        hud.hint(G.iscene.next(car).hint || ''); addScore(oa.step === 'move' && oa.canMove ? (C.SCORE.sceneMove || 20) : (C.SCORE.sceneOrder || 5), null);
        return;
      }
      if (nx.check) {   // 안전한 곳으로 옮긴 뒤: 운전면허증 → 종합보험 → 음주(v0.10.199)
        var ck = G.iscene.checkAct(car); if (!ck) return;
        hud.notice(nx.ico + ' ' + ck.msg, ck.bad ? 'warn' : 'good', 3400); hud.hint(G.iscene.next(car).hint || ''); addScore(C.SCORE.sceneOrder || 5, null);
        TG.audio.say(ck.step === 'lic' ? '운전면허증 확인하겠습니다' : ck.step === 'ins' ? '종합보험 가입하셨는지 확인하겠습니다' : '음주 여부 확인하겠습니다', { kind: 'officer', queue: true });
        return;
      }
      if (nx.step === 'laying') { hud.notice('🚧 라바콘을 맨 뒤부터 놓는 중입니다', 'info', 2200); return; }
      if (nx.step === 'moving') { hud.notice('↗ ' + OM('moving'), 'info', 2200); return; }
      if (nx.step === 'done' && car.incident.moved) { hud.notice('✅ ' + OM('moved'), 'info', 3200); return; }
      if (nx.step === 'cone') {
        var r = G.iscene.closeLane(car);
        if (!r.ok) { hud.notice(r.why === 'off-grid' ? '🚧 이 자리에서는 차로를 차단할 수 없습니다 — 차로가 하나뿐인 길입니다' : '🚧 더 막을 차로가 없습니다 — 모든 차로를 막을 수는 없습니다', 'warn', 2600); return; }
        hud.notice('🚧 라바콘 ' + r.cones + '개 — ' + r.closed + '/' + r.need + ' 차로 차단(모두 ' + r.total + '개 · 맨 뒤 ' + (r.hw ? r.far : 100) + 'm · ' + TG.ConeRule.say(r.cars, r.kmh) + ')', 'good', 3000);
        hud.hint(nx.hint || ''); TG.audio.ui && TG.audio.ui();
        addScore(C.SCORE.sceneClose || 15, null);
        TG.audio.say('라바콘으로 차로를 차단했습니다', { kind: 'officer', queue: true });
      } else if (nx.step === 'flare') {
        var fr = G.iscene.lightFlares(car);
        if (!fr.ok) { hud.notice('🔥 불꽃신호기: 라바콘을 먼저 설치합니다', 'warn', 2200); return; }
        hud.notice('🔥 불꽃신호기 점화 — 점화 후 200m 가시거리 확보', 'good', 3000);
        hud.hint((L && L.flare && L.flare.when) || ''); addScore(C.SCORE.sceneFlare || 10, null);
        TG.audio.say('불꽃신호기를 점화했습니다', { kind: 'officer', queue: true });
      } else {
        hud.notice('🚧 안전조치 완료 — ' + ((L && L.keepLane && L.keepLane.rule) || '견인차 도착 전까지 차로 폐쇄 보존'), 'info', 3200);
      }
    }
    // 45m 안의 처리 안 된 현장(사고 우선)
    function sceneCar() {
      if (!traffic || !player) return null;
      var best = null, bd = 45;
      traffic.cars.forEach(function (c) {
        if (!c.incident || c.incident.handled) return;
        var d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z) - (c.incident.tried ? 17 : 0) - (G.iscene ? G.iscene.reach(c) : 0);   // 가차로로 빼는 중에도 단추가 남는다(v0.10.198)
        if (d < bd) { bd = d; best = c; }
      });
      return best;
    }
    G.sceneCar = sceneCar; G.sceneAct = sceneAct;
    input.bindTap($('btnCone'), sceneAct); input.onKey('KeyK', sceneAct);
    // 🪝 견인고리·견인줄 — 순찰차를 고장차 **앞**에 대고 연결해 갓길·안전지대까지 끌어낸다.
    // T-Book 「견인차 도착을 기다리며 본선에 세워 두는 것보다, 가능한 경우 순찰차로 즉시 안전한 곳까지 끌어내는 것이 원칙」.
    // 대형차는 **에어(압축공기)를 먼저 묻는다**(소유자 현장 지시 — 티북에 없다).
    function towAct() {
      if (G.state !== 'play' || G.paused || !G.iscene) return;
      var car = sceneCar(), L = (G.laws && G.laws.incidentScene) || null;
      if (!car) { hud.notice('🪝 견인: 근처에 사고·고장 현장이 없습니다', 'warn', 2200); return; }
      var r = G.iscene.towAct(car);
      if (r.ok) {
        var tk9 = G.iscene.towLimit ? G.iscene.towLimit() : null;   // 시행규칙 §20 2호(laws 의 tow.speedKmh) — 자료를 못 읽었으면 숫자를 말하지 않는다
        hud.notice('🪝 견인줄 연결 — ' + (tk9 ? '시속 ' + tk9 + 'km 이내로 ' : '') + '갓길·안전지대까지 천천히', 'good', 3200);
        hud.hint((L && L.tow && L.tow.far) || '');
        TG.audio.say('견인줄을 연결했습니다. 갓길로 이동합니다', { kind: 'officer', queue: true });
        return;
      }
      if (r.why === 'ask') {
        // 운전자에게 물은 답이 바로 온다 — 에어가 빠진 차는 끌지 않는다(바퀴가 잠긴다)
        hud.notice('🪝 에어(압축공기) 확인 — 운전자: 「' + (r.air ? '에어 있습니다' : '에어가 빠졌습니다') + '」', r.air ? 'info' : 'warn', 3600);
        hud.hint((L && L.tow && L.tow.air) || '');
        addScore(C.SCORE.towAsk || 8, null);
        TG.audio.say(r.air ? '에어 있습니다' : '에어가 빠졌습니다', { kind: 'pa', queue: true });
        return;
      }
      if (r.why === 'air') { hud.notice('🪝 에어가 빠진 대형차는 끌지 않습니다 — 바퀴가 잠깁니다. 견인차를 기다립니다', 'bad', 4200); hud.hint((L && L.tow && L.tow.air) || ''); return; }
      if (r.why === 'hooked') {
        hud.notice('🪝 견인고리를 트렁크에서 꺼내 **앞 범퍼 홀**에 돌려 끼웠습니다 — 이제 순찰차를 앞에 대고 다시 누르세요', 'good', 4200);
        hud.hint(r.msg || ''); addScore(C.SCORE.towHook || 6, null);
        TG.audio.say('견인고리를 범퍼에 끼웠습니다', { kind: 'officer', queue: true });
        return;
      }
      if (r.why === 'far') { hud.notice('🪝 고장차 가까이(12m 안)에서 눌러야 트렁크에서 견인고리를 꺼냅니다', 'warn', 2800); return; }
      if (r.why === 'place') { hud.notice('🪝 순찰차를 고장차 **앞** 3~8m 에 같은 방향으로 대고 멈춘 뒤 누르세요', 'warn', 3200); return; }
      if (r.why === 'already') { hud.notice('🪝 이미 연결돼 있습니다 — 천천히 갓길로', 'info', 2000); return; }
      hud.notice('🪝 이 자리에서는 견인할 수 없습니다', 'warn', 2200);
    }
    G.towAct = towAct;
    input.bindTap($('btnTow'), towAct); input.onKey('KeyJ', towAct);
    input.bindTap($('btnTot'), function () { if (G.tot && G.tot.on()) G.tot.act(); });   // 영아 교실: 큰 단추 하나
    input.bindTap($('btnTotNext'), function () { if (G.tot && G.tot.on()) G.tot.next(); });   // 다음 마당(선생님용)
    input.bindTap($('btnGate'), function () { gateTap(); }); input.onKey('KeyG', function () { if (!onFoot()) gateTap(); });   // 관문(G) — 도보에서는 G 가 손 들기다


    // 미니맵 확대·축소: 미니맵 터치(단계 순환) · +/- 키
    input.onKey('Equal', function () { if (minimap) minimap.setZoom(minimap.zoom * 2); });
    input.onKey('Minus', function () { if (minimap) minimap.setZoom(minimap.zoom / 2); });
    // 방향지시등: , / . 키 · 좌우 버튼. 같은 쪽을 다시 누르면 끈다. 회전이 끝나거나 8초가 지나면 자동으로 꺼진다(checkRules).
    function setSignal(side) {
      if (!player || G.state !== 'play') return;
      player.signal = player.signal === side ? null : side; player.sigT = 0; player.sigHead = player.heading; player.sigAge = 0;
      $('btnSigL').classList.toggle('active', player.signal === 'L'); $('btnSigR').classList.toggle('active', player.signal === 'R'); TG.audio.ui();
      document.querySelectorAll('[data-key="Comma"]').forEach(function (e) { e.classList.toggle('active', player.signal === 'L'); }); document.querySelectorAll('[data-key="Period"]').forEach(function (e) { e.classList.toggle('active', player.signal === 'R'); });
    }
    G.setSignal = setSignal; G.paOnce = function () { pa(); };
    input.bindTap($('btnSigL'), function () { setSignal('L'); }); input.bindTap($('btnSigR'), function () { setSignal('R'); });
    input.onKey('Comma', function () { setSignal('L'); }); input.onKey('Period', function () { setSignal('R'); });
    // ⚠ 비상등(v0.10.49 · 소유자 「좌우 방향지시등 가운데 비상버튼 세모」) — 좌우가 함께 깜빡인다. 방향지시등과 따로 켜지고 저절로 꺼지지 않는다.
    //  **방향지시등을 대신하지는 않는다**(비상등을 켜고 차로를 바꿔도 「방향지시등 없이 차로 변경」 — 제38조). 특례가 필요하면 🚨 긴급 운행.
    function setHazard(on) {
      if (!player || G.state !== 'play') return;
      player.hazard = on === undefined ? !player.hazard : !!on; player.sigT = 0;
      var hb = $('btnHaz'); if (hb) hb.classList.toggle('active', !!player.hazard); TG.audio.ui();
    }
    G.setHazard = setHazard;
    // 🤖 오토 모드(v0.10.176 · js/auto.js)
    if (TG.Auto) { G.auto = new TG.Auto(G); G.auto.bind(input); }
    input.bindTap($('btnHaz'), function () { setHazard(); }); input.onKey('Slash', function () { setHazard(); });
    // 🧪 게임 / 시뮬레이션(E1) — 바꾸면 다시 불러온다(시드는 처음부터 걸어야 한다)
    document.querySelectorAll('.simpick').forEach(function (b) {
      b.classList.toggle('sel', (b.getAttribute('data-sim') === '1') === !!(TG.mode && TG.mode.sim));
      input.bindTap(b, function () { var on = b.getAttribute('data-sim') === '1'; if (TG.mode && on !== TG.mode.sim) TG.mode.set(on); });
    });
    // 📖 캠페인 장 고르기 · 처음부터 — 이미 연 장(지금 장까지)만 고른다. 처음부터는 3초 안 두 번 눌러야 한다
    var campSel = $('campPick'), campResetBtn = $('campReset'), campResetT = 0;
    G.paintCampPick = function () {
      if (!campSel || !G.campaign) return;
      var CHs = G.campaign.chapters, top = Math.min(G.campaign.maxIndex(), CHs.length - 1), cur = G.campaign.index();
      campSel.innerHTML = CHs.slice(0, top + 1).map(function (c, k) { return '<option value="' + k + '"' + (k === Math.min(cur, top) ? ' selected' : '') + '>' + c.month + ' 「' + c.title + '」</option>'; }).join('');
    };
    if (campSel) campSel.addEventListener('change', function () { if (G.campaign) { G.campaign.jump(+campSel.value); G.campaign.paint(); } });
    if (campResetBtn) input.bindTap(campResetBtn, function () {
      var now = performance.now();
      if (now - campResetT > 3000) { campResetT = now; campResetBtn.textContent = '한 번 더 누르면 처음부터'; setTimeout(function () { campResetBtn.textContent = '처음부터'; }, 3000); return; }
      campResetT = 0; campResetBtn.textContent = '처음부터'; if (G.campaign) { G.campaign.reset(); G.campaign.paint(); G.paintCampPick(); }
    });
    G.paintCampPick();
    // 👮 내 경찰관(체형 · 선글라스) — tg_avatar. 다음에 내릴 때(걷는 나를 새로 만들 때)부터 입는다
    function paintAvatar() {
      var av = TG.save.get('avatar', null) || { build: 'std', shades: false };
      document.querySelectorAll('.avpick[data-build]').forEach(function (b) { b.classList.toggle('sel', b.getAttribute('data-build') === (av.build || 'std')); });
      document.querySelectorAll('.avpick[data-sex]').forEach(function (b) { b.classList.toggle('sel', (b.getAttribute('data-sex') === 'f') === !!av.female); });
      var sh = $('avShades'); if (sh) sh.classList.toggle('sel', !!av.shades);
    }
    document.querySelectorAll('.avpick[data-build]').forEach(function (b) { input.bindTap(b, function () { var av = TG.save.get('avatar', null) || {}; av.build = b.getAttribute('data-build'); TG.save.set('avatar', av); paintAvatar(); }); });
    input.bindTap($('avShades'), function () { var av = TG.save.get('avatar', null) || {}; av.shades = !av.shades; TG.save.set('avatar', av); paintAvatar(); });
    document.querySelectorAll('.avpick[data-sex]').forEach(function (b) { input.bindTap(b, function () { var av = TG.save.get('avatar', null) || {}; av.female = b.getAttribute('data-sex') === 'f'; TG.save.set('avatar', av); paintAvatar(); }); });
    paintAvatar();
    // 주행 모드: 노멀 / 스포츠(일시정지 메뉴 · N 키)
    var optDr = $('optDrive');
    function applyDrive(m) { settings.drive = m === 'sport' ? 'sport' : 'normal'; var sb = $('btnSport'); if (sb) { sb.classList.toggle('on', m === 'sport'); var st2 = sb.querySelector('.sp-t'); if (st2) st2.textContent = m === 'sport' ? '스포츠' : '노멀'; } TG.save.set('settings', settings); if (optDr) optDr.value = settings.drive; var dm = $('driveMode'); if (dm) { dm.textContent = settings.drive === 'sport' ? 'S' : 'N'; dm.classList.toggle('sport', settings.drive === 'sport'); } }
    if (optDr) optDr.addEventListener('change', function () { applyDrive(optDr.value); });
    input.bindTap($('btnSport'), function () { applyDrive(settings.drive === 'sport' ? 'normal' : 'sport'); hud.notice(settings.drive === 'sport' ? '🏎 스포츠 모드 — 가속·최고속도가 올라갑니다' : '노멀 모드', 'info', 1500); if (TG.audio.whoosh) TG.audio.whoosh(); });
    // 🚨 긴급 운행(v0.10.48 · 소유자 「비상버튼을 만들어줘 — 그거 누르고 이동하면 되니까」) — 경광등·사이렌을 켜고 **긴급 용도**를 밝힌다.
    //  그동안은 도로교통법 제30조 특례(신호·속도·중앙선·안전거리·앞지르기 등)로 감점하지 않는다. 지키는 선은 그대로 — 교차로 서행·교차 차량 정지 확인(제29조) ·
    //  어린이보호구역 속도(§30 에 §12 없음) · 충돌. 긴급한 일이 없는데 오래 켜 두면 끄라고 알린다(특례는 본래의 긴급한 용도일 때만 — 대법 2017도12194).
    function setEmerg(on) {
      if (G.state !== 'play' || !player || onFoot()) return;
      G.emergOn = !!on; G.emergIdle = 0;
      // (v0.10.50 · 소유자 「긴급 단추를 누르면 양옆 방향지시등이 들어와야」) — 긴급 운행이면 비상등도 켠다. 끌 때는 긴급이 켠 비상등만 끈다(손으로 켜 둔 것은 둔다)
      if (on && !player.hazard && G.setHazard) { G.setHazard(true); G.emergHaz = true; }
      if (!on && G.emergHaz && G.setHazard) { G.setHazard(false); G.emergHaz = false; }
      if (on && !player.siren) { player.setSiren(true); TG.audio.resume(); TG.audio.setSiren(true, 'wail'); hud.setSiren(true); }
      if (!on && player.siren && !enforcement.target && !(G.chase && G.chase.car)) { player.setSiren(false); TG.audio.setSiren(false); hud.setSiren(false); }
      var eb = $('btnEmerg'); if (eb) eb.classList.toggle('on', G.emergOn);
      if (on) { hud.notice('🚨 긴급 운행 — 제30조 특례 · 교차로는 서행', 'alert', 2200); hud.hint('💭 신호·속도·중앙선 특례 — 교차 차량이 멈춘 것을 확인하고 들어간다 · 어린이보호구역 속도는 특례 없음'); if (TG.audio.whoosh) TG.audio.whoosh(); }
      else hud.notice('긴급 운행 끝 — 일반 규칙으로', 'info', 1600);
    }
    G.setEmerg = setEmerg;
    input.bindTap($('btnEmerg'), function () { setEmerg(!G.emergOn); });
    input.onKey('KeyU', function () { setEmerg(!G.emergOn); });
    input.onKey('KeyN', function () { if (totKeysOn()) { G.tot.next(); return; } applyDrive(settings.drive === 'sport' ? 'normal' : 'sport'); hud.notice(settings.drive === 'sport' ? '스포츠 모드 — 가속·조향 응답이 빨라집니다' : '노멀 모드', 'info', 1500); });
    applyDrive(settings.drive || 'normal');
    // ---------- 대상 선택(화면 터치/클릭) + 「단속」 ----------
    // 화면의 차량·보행자를 터치하면 선택(빨간 고리 + 이름표). 「단속」(E) 을 누르면 차량은 정차 유도, 보행자는 계도·통고 화면.
    var ray = new THREE.Raycaster(), tapStart = null, dragId = null;
    G.lookYaw = 0; G.lookHold = false;
    canvas.addEventListener('pointerdown', function (e) { tapStart = { x: e.clientX, y: e.clientY, t: performance.now() }; dragId = e.pointerId; });
    // 드래그(가로)로 둘러보기: 차내 시점에서 머리를 돌린다(최대 ±100°). 놓으면 정면으로 돌아온다.
    canvas.addEventListener('pointermove', function (e) {
      if (!tapStart || e.pointerId !== dragId || G.state !== 'play') return;
      var dx = e.clientX - tapStart.x;
      if (Math.abs(dx) > 10) { G.lookHold = true; G.lookYaw = TG.clamp(-dx / window.innerWidth * 2.6, -C.CAM_COCKPIT.lookMax, C.CAM_COCKPIT.lookMax); }
    });
    canvas.addEventListener('pointercancel', function () { tapStart = null; G.lookHold = false; });
    canvas.addEventListener('pointerup', function (e) {
      if (!tapStart || G.state !== 'play' || G.paused) { tapStart = null; G.lookHold = false; return; }
      var moved = Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y); tapStart = null; G.lookHold = false;
      if (moved > 10) return;
      var pk = pickCamera(e.clientX, e.clientY), nx = pk.nx, ny = pk.ny;
      ray.setFromCamera(new THREE.Vector2(nx, ny), pk.cam);
      var objs = traffic.cars.map(function (c) { return c.mesh; }).concat(peds.peds.map(function (p) { return p.mesh; }));
      var hits = ray.intersectObjects(objs, true);
      for (var i = 0; i < hits.length; i++) {
        var o = hits[i].object;
        while (o && !(o.userData && (o.userData.car || o.userData.ped))) o = o.parent;
        if (!o) continue;
        var sel = o.userData.car ? { kind: 'car', car: o.userData.car } : { kind: 'ped', ped: o.userData.ped };
        selectTarget(sel);
        if (G.mode === 'kid') return;   // 어린이 교실: 단속 없음(이름표만)
        // 🔍 v0.10.20 — 터치하면 **먼저 화면이 당겨진다**(잘 보고 판단하라는 소유자 지시).
        //  이미 그 대상을 보고 있었으면 두 번째 터치에서 곧바로 「무슨 위반?」 객관식으로 간다.
        var already = G.inspect && G.inspect.on() && sameSel(G.inspect.target(), sel);
        if (!already && G.inspect && G.inspect.open(sel, selName(sel))) return;
        if (G.inspect) G.inspect.close();
        if (enforcement && enforcement.quiz(sel)) selectTarget(null);   // 「무슨 위반?」 객관식(도보면 정답 뒤 수신호 정차)
        return;
      }
      selectTarget(null);
    });
    // 📍 이 자리 — 조회 창구.
    //  ⚠ 자판을 고를 때 **onKey 뿐 아니라 input.held 도 본다** — KeyH 는 비스트·안내 토글이,
    //     KeyQ·KeyE 는 시점 둘러보기가 이미 쓰고 있었다(v0.10.32 에서 실제로 겹칠 뻔했다). 남은 것이 KeyI 다.
    input.bindTap($('btnHere'), function () { if (G.here) G.here.toggle(); });
    input.onKey('KeyI', function () { if (G.here) G.here.toggle(); });
    input.bindTap($('btnKics'), function () { if (G.response) G.response.report(); });
    input.onKey('KeyY', function () { if (G.response) G.response.report(); });
    input.bindTap($('btnInspectGo'), function () {
      var s = G.inspect && G.inspect.target(); if (!s) return;
      G.inspect.close();
      if (enforcement && enforcement.quiz(s)) selectTarget(null);
    });
    input.bindTap($('btnInspectX'), function () { if (G.inspect) G.inspect.close(); });
    input.bindTap($('btnEnforce'), enforce);
    input.onKey('KeyF', enforce);
    // 손 들기(보행자·어린이 모드): ✋ 버튼 · G 키
    function raiseHand() { if (G.mode === 'duty') { if (G.state === 'play' && duty && walker) dutyHand(); return; }   // 교차로 근무에서는 ✋ 가 꼬리 끊기 수신호다
      if (G.state === 'play' && walker) { walker.raiseHand(4); if (G.mode === 'kid') { hud.notice('✋ 손을 들었어요 — 운전자가 나를 잘 봐요', 'good', 1600); TG.audio.ui(); kidSay('kidOk'); if (G.praise) G.praise.cheer('hand', 10, { feed: '손 들기 ✋' }); } } }
    input.bindTap($('btnHand'), raiseHand); input.onKey('KeyG', raiseHand);
    // 👀 살피기(어린이 교실) — 소유자(2026-09-16) 「자전거에서 살피기 누르니까 재미 있는데 어린이 교실에서도 적용시켜줘 재미가 있어야해」
    function kidLook() {
      if (G.state !== 'play' || !walker || !walk || G.mode !== 'kid') return;
      walk.lookSweep = 1.4; walk.lookAuto = true;
      TG.audio.ui(); hud.burst('👀', 2); kidVoice('look');
      if (G.praise) G.praise.cheer('look', 8, { feed: '좌우 살피기 👀' });
    }
    G.kidLook = kidLook;
    input.bindTap($('btnLook'), kidLook); input.onKey('KeyL', kidLook);
    // 걷기/달리기 토글(보행자·어린이 모드): 스틱을 끝까지 밀어도 걷는다. 달리기는 이 버튼(또는 Shift·패드 A)으로만
    input.bindTap($('btnRun'), function () { input.runToggle = !input.runToggle; var b = $('btnRun'); b.classList.toggle('on', input.runToggle); b.querySelector('.ico').textContent = input.runToggle ? '🏃' : '🚶'; b.querySelector('span:last-child').textContent = input.runToggle ? '달리기' : '걷기'; TG.audio.ui(); if (G.mode === 'kid' && input.runToggle) kidVoice('norun', true); });
    // 교차로 근무: 신호제어기 조작판(제어함 R 키 · 🔧 버튼). 자동/수동 · 방향별 녹색 요청 · 바깥 차로 차단 · 꼬리 끊기
    function toggleBox() { if (G.state === 'play' && G.mode === 'duty' && duty && walker) dutyOpen(!duty.open); }
    input.bindTap($('btnBox'), toggleBox); input.onKey('KeyO', toggleBox);   // v0.10.58: R 은 후진만(전엔 교차로 근무에서 R 이 후진·제어함 둘에 걸렸다) — 제어함은 O(Open)
    input.bindTap($('dutyX'), function () { dutyOpen(false); });
    input.bindTap($('dutyAuto'), function () { if (!duty) return; signals.setManual(duty.node, false); junction.setBoxLamp(false); duty.why = ''; hud.notice('자동 운영으로 전환 — 신호기 프로그램대로 돌아갑니다', 'info', 2400); TG.audio.ui(); dutyPanelDraw(); });
    input.bindTap($('dutyMan'), function () { if (!duty) return; signals.setManual(duty.node, true); junction.setBoxLamp(true); duty.why = ''; hud.notice('🔧 수동 조작으로 전환 — 이 교차로 최소 녹색 ' + Math.max(signals.greenMin(duty.node, 'v'), signals.greenMin(duty.node, 'h')) + '초 (그 안에 보행 ' + Math.round(Math.max(signals.greenInfo(duty.node).pedV, signals.greenInfo(duty.node).pedH)) + '초를 품는다)', 'alert', 3600); TG.audio.ui(); hud.hint('막힌 방향에 녹색을 더 준다. 버튼을 눌러도 최소 시간을 채운 뒤에 바뀐다'); dutyPanelDraw(); });
    input.bindTap($('dutyNS'), function () { if (duty) dutyRequest('v'); });
    input.bindTap($('dutyEW'), function () { if (duty) dutyRequest('h'); });
    input.bindTap($('dutyLane'), function () { if (duty) dutyLane(); });
    input.bindTap($('dutyHand'), function () { if (duty) dutyHand(); });
    // 승강식 전광판(V): 사고·고장 현장에서 뒤차에 알린다. 현장 근처에서는 자동으로 올라간다.
    input.onKey('KeyV', function () {
      if (G.state !== 'play' || !player || !player.setSign) return;
      var on = player.setSign(!player.sign.on);
      hud.notice(on ? '🔺 전광판 올림 — 「' + player.sign.text + '」' : '전광판 내림', on ? 'alert' : 'info', 2400); TG.audio.ui();
    });
    // 하차·승차(X): 순찰 근무 중 내려서 걸어간다
    function footToggle() { if (G.afoot) enterCar(); else exitCar(); }
    input.bindTap($('btnFoot'), footToggle); input.onKey('KeyX', function () { if (G.mode === 'bike' && G.bike && G.state === 'play') { G.bike.mount(); return; } footToggle(); });
    input.onKey('KeyL', toggleSiren);
    input.onKey('KeyH', function () { settings.hints = !settings.hints; hud.setHints(settings.hints); optH.checked = settings.hints; TG.save.set('settings', settings); hud.notice('교육 안내 ' + (settings.hints ? '켬' : '끔'), 'info', 1500); });
    input.onKey('Escape', function () {
      if (G.hood && G.hood.isOpen()) { G.hood.close(); return; }
      if (G.dex && G.dex.isOpen()) { G.dex.close(); return; }
      if (G.share && G.share.isOpen()) { G.share.close(); return; }
      if (G.drunkProc && G.drunkProc.isOpen()) { G.drunkProc.close(); return; }   // 음주 절차 화면이 열려 있으면 그것부터 닫는다
      if (TG.study && TG.study.isOpen()) { TG.study.close(); return; }   // 학습 화면이 열려 있으면 그것부터 닫는다
      if (G.state === 'play') setPaused(!G.pauseReasons.menu, 'menu'); else if (G.state === 'intro') endIntro();
    });
    input.onKey('KeyP', function () { if (G.state === 'play') setPaused(!G.pauseReasons.menu, 'menu'); });
    input.onKey('Enter', function () { if (G.stopwork && G.stopwork.active && G.state === 'play' && !G.paused) G.stopwork.tap(); else if (G.state === 'title') start(settings.car); else if (G.state === 'intro') endIntro(); else if (G.state === 'end') { hud.hideEnd(); showTitle(); } else if (totKeysOn()) G.tot.key('act'); });
    input.onKey('Space', function () { if (G.stopwork && G.stopwork.active && G.state === 'play' && !G.paused) G.stopwork.tap(); else if (G.state === 'intro') endIntro(); else if (totKeysOn()) G.tot.key('act'); else if (bikeKeysOn()) G.bike.look(); else if (G.mode === 'kid' && G.state === 'play') G.kidLook(); });
    function bikeKeysOn() { return G.state === 'play' && !G.paused && G.mode === 'bike' && !!G.bike && G.bike.on(); }
    input.onKey('KeyZ', function () { if (bikeKeysOn()) G.bike.bell(); else if (G.auto && G.state === 'play' && !G.paused) G.auto.toggle(); });
    input.bindTap($('btnBikeLook'), function () { if (bikeKeysOn()) G.bike.look(); });
    input.bindTap($('btnBikeMount'), function () { if (bikeKeysOn()) G.bike.mount(); });
    input.bindTap($('btnBikeBell'), function () { if (bikeKeysOn()) G.bike.bell(); });
    // 👶 영아 교실 — **화살표·키보드로도** 한다(소유자 2026-09-13 「화살표나 스마트폰으로도 잘 작동되게 · 인터액티브한 교통홍보」)
    //  Space·Enter = 큰 단추(칸을 고르고 있으면 그 칸) · ← → = 칸 고르기 · ↑ = 꾹 누르면 걷기(walkUpdate 가 읽는다)
    //  N·PageDown = 다음 마당 · B·PageUp = 이전 마당 · 1~8 = 그 마당으로(선생님·홍보 부스용)
    function totKeysOn() { return G.state === 'play' && !G.paused && G.mode === 'tot' && !!G.tot && G.tot.on(); }
    input.onKey('ArrowLeft', function () { if (totKeysOn()) G.tot.key('left'); });
    input.onKey('ArrowRight', function () { if (totKeysOn()) G.tot.key('right'); });
    input.onKey('PageDown', function () { if (totKeysOn()) G.tot.next(); });
    input.onKey('PageUp', function () { if (totKeysOn()) G.tot.prev(); });
    for (var dk = 1; dk <= 8; dk++) (function (n) { input.onKey('Digit' + n, function () { if (totKeysOn()) G.tot.jump(n - 1); }); })(dk);
    canvas.addEventListener('pointerdown', function () { TG.audio.resume(); });
  }
  // ---------- 선택 대상 ----------
  var selRing = null;
  function ensureRing() {
    if (selRing) return;
    selRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.8, 32), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }));
    selRing.rotation.x = -Math.PI / 2; selRing.renderOrder = 5; selRing.visible = false; scene.add(selRing);
  }
  function selName(sel) {
    if (!sel) return null;
    if (sel.kind === 'car') {
      var c = sel.car, tn = { sedan: '승용차', hatch: '승용차', suv: 'SUV', van: '승합차', truck: '화물차', bus: '버스', moto: '이륜차', bike: '자전거' }[c.type] || '차량';
      var sus = enforcement && enforcement.suspectOf ? enforcement.suspectOf(c) : (c.violation && c.violation.type);
      var vn = sus && enforcement && enforcement.nameOf ? enforcement.nameOf(sus) : null; var v = sus ? ((vn || { signal: '신호위반', pedestrian: '보행자 보호 위반', buslane: '버스전용차로 위반' }[sus] || '위반') + ((vn || '').indexOf('의심') >= 0 ? '' : ' 의심')) : '위반 없음(목격 안 됨)';
      return tn + ' · ' + v;
    }
    var p = sel.ped, recent = p.jayLive || (p.jayDone && p.jayT < 12);
    return '보행자 · ' + (recent ? (p.jayKind === 'red' ? '신호위반 보행 의심' : '무단횡단 의심') : '위반 없음');
  }
  function sameSel(a, b) {
    if (!a || !b || a.kind !== b.kind) return false;
    return a.kind === 'car' ? a.car === b.car : a.ped === b.ped;
  }
  function selectTarget(sel) {
    G.selected = sel; ensureRing();
    var btn = document.getElementById('btnEnforce');
    if (!sel) { selRing.visible = false; if (btn) btn.classList.remove('ready'); if (enforcement && enforcement.state === 'idle') hud.setTarget(null); return; }
    selRing.visible = true; if (btn) btn.classList.add('ready');
    hud.setTarget('선택: ' + selName(sel) + ' — 「단속」(E)');
    TG.audio.ui();
  }
  // 👁 눈앞 위반 알림(v0.10.46) — 소유자 「위반 차량이 앞에 보여도 단속이 안 될 때가 있다」 · 「너무 딱딱하다」.
  //  기록 조건(8초·18m 등)을 채우기 전이라도 **앞 40m 안에서 지금 보이는 위반**(폰 든 손·비틀거림·안전띠·중앙선…)이면
  //  한 번 💭 로 알리고 「단속」 단추를 깜빡인다. 차마다 한 번뿐이고 0.5초에 한 번만 본다.
  var spotNext = 0;
  function spotCue() {
    var now = performance.now(); if (now < spotNext) return; spotNext = now + 500;
    if (!enforcement || !enforcement.evidenceOf || G.mode === 'kid' || G.selected || enforcement.state !== 'idle' || (TG.mode && TG.mode.sim) || G.paused || (G.auto && G.auto.practice())) return;   // 🎓 연습 오토는 답을 미리 말하지 않는다
    var me = actor(), btn = document.getElementById('btnEnforce'); if (!me || !btn || !me.forward) return;
    var pf = me.forward(), hit = null, bd = 40;
    traffic.cars.forEach(function (c) {
      if (c.violation || c._cued || c.mode !== 'drive') return;
      var dx = c.pos.x - me.pos.x, dz = c.pos.z - me.pos.z, d = Math.hypot(dx, dz);
      if (d >= bd || (dx * pf[0] + dz * pf[1]) / (d || 1) < 0.5) return;
      var ev = enforcement.evidenceOf(c); if (ev.length) { bd = d; hit = { c: c, id: ev[0] }; }
    });
    if (!hit) return;
    hit.c._cued = true;
    var hn = enforcement.nameOf(hit.id);
    hud.hint('👁 앞쪽 ' + hn + (hn.indexOf('의심') >= 0 ? '' : ' 의심') + ' — 차를 터치하거나 「단속」(F)');   // 「음주운전 의심(측정 필요) 의심」 겹말 방지
    btn.classList.add('ready'); setTimeout(function () { if (!G.selected) btn.classList.remove('ready'); }, 2600);
  }
  function updateSelection() {
    spotCue();
    var s = G.selected; if (!s || !selRing) return;
    var e = s.kind === 'car' ? s.car : s.ped;
    var alive = s.kind === 'car' ? traffic.cars.indexOf(e) >= 0 : peds.peds.indexOf(e) >= 0, me = actor();
    if (!alive || Math.hypot(e.pos.x - me.pos.x, e.pos.z - me.pos.z) > 90) { selectTarget(null); return; }
    var y = s.kind === 'car' ? e.y : 0.2;
    selRing.visible = !(G.stopwork && G.stopwork.active);   // 말을 나누는 동안에는 바닥의 빨간 고리를 걷는다
    selRing.position.set(e.pos.x, y + 0.08, e.pos.z);
    var sc = s.kind === 'car' ? (e.isBus ? 2.6 : 1.3) : 0.5; selRing.scale.set(sc, sc, 1);
  }
  // 「단속」: 선택 대상이 없으면 앞쪽 45m 안의 위반 의심 차량·보행자를 자동으로 고른다
  function enforce() {
    if (G.state !== 'play' || G.paused || !enforcement) return;
    if (G.mode === 'kid') { walker.raiseHand(4); hud.notice('✋ 손을 들었어요', 'good', 1200); kidSay('kidOk'); return; }
    if (onFoot()) {   // 도보: 선택한(또는 45m 안에서 목격한) 위반 차량 → 퀴즈 → 수신호 정차. 없으면 가까운 무단횡단 보행자 계도(+8)
      var selW = G.selected && G.selected.kind === 'car' ? G.selected : null;
      if (!selW) { var pfW = walker.forward(), bdW = 45; traffic.cars.forEach(function (c) { if (!c.violation && !enforcement.suspectOf(c)) return; var dx = c.pos.x - walker.pos.x, dz = c.pos.z - walker.pos.z, d = Math.hypot(dx, dz); if (d < bdW && dx * pfW[0] + dz * pfW[1] > -2 && (c.mode === 'drive' || c.mode === 'release')) { bdW = d; selW = { kind: 'car', car: c }; } }); }
      if (selW) {
        var susW = enforcement.suspectOf(selW.car), vNameW = susW ? enforcement.nameOf(susW) : null;
        if (vNameW) { hud.notice('🚨 ' + vNameW + ' — 수신호 정차', 'alert', 2600); paSay(addressOf(sel) + ', 정지하세요', true); }
        selectTarget(selW); if (enforcement.quiz(selW)) selectTarget(null);
        return;
      }
      // 무단횡단 보행자도 **단속**한다(소유자: 「도보순찰 모드나 순찰차 근무중에서 보행자 무단횡단도 단속할 수 있어야」).
      // 고른 보행자, 없으면 25m 안에서 방금 무단횡단한 보행자를 객관식(조문·범칙금)으로. 대상이 없을 때만 가까운 계도(+8).
      var selP = G.selected && G.selected.kind === 'ped' ? G.selected : null;
      if (!selP) { var bdP = 25; peds.peds.forEach(function (p) { var recent = p.jayLive || (p.jayDone && p.jayT < 12); if (!recent || p.warned) return; var dP = Math.hypot(p.pos.x - walker.pos.x, p.pos.z - walker.pos.z); if (dP < bdP) { bdP = dP; selP = { kind: 'ped', ped: p }; } }); }
      if (selP) { hud.notice('🚨 위반 확인: 무단횡단 — 보행자, 정지하세요', 'alert', 2400); paSay('보행자, 정지하세요'); selectTarget(selP); if (enforcement.quiz(selP)) selectTarget(null); return; }
      var wp2 = peds.tryWarn(walker);
      if (wp2) { addScore(8, null); G.stats.warned++; hud.setStops(G.stats.warned); hud.notice('무단횡단 보행자 계도 (+8)', 'good', 2600); paSay('보행자, 횡단보도로 건너 주세요'); }
      else hud.notice('대상이 없습니다 — 위반 차량(45m 안)이나 무단횡단 보행자(25m 안)를 찾으세요', 'warn', 2400);
      return;
    }
    var sel = G.selected;
    if (!sel) {
      var pf = player.forward(), best = null, bd = 1e9;
      traffic.cars.forEach(function (c) { if (!c.violation && !enforcement.suspectOf(c)) return; var dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, d = Math.hypot(dx, dz); if (d < 45 && dx * pf[0] + dz * pf[1] > -2 && d < bd) { bd = d; best = { kind: 'car', car: c }; } });
      peds.peds.forEach(function (p) { var recent = p.jayLive || (p.jayDone && p.jayT < 12); if (!recent || p.warned) return; var d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z); if (d < 35 && d < bd) { bd = d; best = { kind: 'ped', ped: p }; } });
      if (!best) { hud.notice('대상이 없습니다 — 화면에서 차량이나 보행자를 터치해 고르세요', 'warn', 2400); return; }
      sel = best; selectTarget(sel);
    }
    // 단속 버튼: 먼저 위반 사실을 알리고(화면·앰프) 단속 절차(객관식)로 들어간다
    var susC = sel.kind === 'car' ? enforcement.suspectOf(sel.car) : null;
    var vName = sel.kind === 'car' ? (susC ? enforcement.nameOf(susC) : null) : (sel.ped && (sel.ped.jayLive || sel.ped.jayDone) ? '무단횡단' : null);
    if (vName) { hud.notice('🚨 ' + vName + ' — 📢 「' + addressOf(sel) + ', 정지하세요」', 'alert', 2800); paSay(addressOf(sel) + ', 정지하세요', true); }
    if (enforcement.quiz(sel)) selectTarget(null);
  }
  function toggleSiren() {
    if (G.state !== 'play' || !player || onFoot()) return;
    player.setSiren(!player.siren); TG.audio.resume(); TG.audio.setSiren(player.siren, 'wail'); hud.setSiren(player.siren);   // 손으로 켤 때는 늘 웨일 — 옐프는 비스트 모드에서만
    if (!player.siren && G.emergOn) { G.emergOn = false; var eb0 = document.getElementById('btnEmerg'); if (eb0) eb0.classList.remove('on'); if (G.emergHaz && G.setHazard) { G.setHazard(false); G.emergHaz = false; } }   // 경광등을 끄면 긴급 운행도 끝
  }

  // v0.10.107 첫 1분 계측(소유자 「재미가 없어」 · 2026-10-08): 출근하면 순찰차가 교차로 50m 앞에 서는데 그 신호가 황색 끝(1.5초 남음)이었다 —
  //  가속만 눌러도 3초 만에 정지선을 넘을 때 적색이 되어 **피할 수 없는 신호위반 −10** 이 첫 피드백이 됐다. 출근하는 순간 앞 교차로(그 하나)를 녹색 처음으로 맞춘다.
  function startGreen() { try { if (!player || !city.nodeAhead) return; var d = TG.headingToDir(player.heading), N = city.nodeAhead(player.pos.x, player.pos.z, d, 0); if (!N) return; var ax = d % 2 === 0 ? 'v' : 'h', st = signals.state(N, ax); if (st && st.s === 'green' && st.remain >= 12) return; signals.set(N, ax, 'green'); } catch (e) {} }
  // 🧒 교실 사람 모델(js/people-kids.js)은 첫 화면 뒤에서 받는다(v0.10.217) — 아직이면 잠깐 기다렸다가 연다(늦어도 8초, 그 뒤에는 전의 모양으로)
  var kidWait = 0;
  function waitKids(carId, m) {
    if (isTest || !/^(kid|tot|bike)$/.test(m) || !TG.PEOPLE_DATA || TG.PEOPLE_DATA.kid || kidWait > 40) { kidWait = 0; return false; }
    if (!kidWait) hud.notice('🧒 교실을 준비하고 있어요', 'info', 2000);
    kidWait++; setTimeout(function () { if (G.state === 'title') start(carId, m); else kidWait = 0; }, 200); return true;
  }
  function start(carId, modeOverride) {
    if (waitKids(carId, modeOverride || settings.mode)) return;
    TG.audio.resume(); if (TG.study) TG.study.close();
    G.drill = G.drillNext || null; G.drillNext = null;   // 🦺 현장 안전 연습(G.startDrill 이 건다) — 그 밖의 시작은 늘 비운다
    if (G.wxDrill) { G.wxDrill = false; if (weather && weather.set) weather.set(settings.weather === 'auto' || settings.weather === 'random' ? weather.pick(settings.weather) : settings.weather); }   // 연습이 밤으로 바꿔 둔 하늘을 되돌린다
    document.body.classList.add('ingame');   // 근무 중에만 조작 단추를 보인다(타이틀·부팅에서는 숨김 · v0.10.58)
    if (G.drunkProc) G.drunkProc.close();
    // 앞 모드의 안내 문구가 그대로 남아 있었다 — 추격전 힌트가 순찰 근무 화면 위에 떠 있었다(화면 점검에서 발견).
    document.body.classList.remove('hudmore'); document.body.classList.remove('mmopen'); document.body.classList.remove('timewarn'); G.topKmh = 0; G.lapOffT = 9;   // 세로 계기 칸은 접은 채로 시작한다
    document.body.classList.remove('fastlines'); document.body.classList.remove('sirenlit'); document.body.classList.remove('startlit'); document.body.classList.remove('beast');   // 속도선·경광등 테두리·비스트는 내리고 시작한다
    if (G.stopwork) G.stopwork.stop(); if (G.stopcam) G.stopcam.stop(); G.hitstop = 0;
    if (G.share) G.share.close();
    if (G.first) G.first.stop();
    if (G.crew) G.crew.reset();
    hud.clearHint(); hud.setTarget(null); setTimeScale(settings.speed || 1); G.revHinted = false; G.revHintT = 0;   // 배속은 **고른 값을 이어서** 쓴다(소유자 지시)
    if (G.cinema) G.cinema.clear();   // 🎬 앞 근무의 연출이 남지 않게
    if (G.inspect) G.inspect.close();
    if (G.praise) { G.praise.reset(); G.praise.showBar(); }   // 🎖 근무를 시작하면 콤보는 0 부터, 계급은 이어서(경험치는 기기에 남는다)
    if (G.story) G.story.resetShift();                        // 🔗 사슬은 아래에서 모드를 정한 뒤에 시작한다

    if (player) scene.remove(player.mesh);
    player = new TG.PlayerCar(scene, city, C, carSpec(carId));
    player.setView(settings.cam); weather.attachPlayer(player.mesh, player.len); if (vfx) flares = vfx.attachFlares(player.mesh, player.wid, player.len, 0.72);
    TG.audio.setPowertrain(player.spec.powertrain || 'ice');
    G.player = player; traffic.player = player; peds.player = player; traffic.parkedCar = null;
    while (traffic.cars.length) traffic.remove(traffic.cars[0]);
    while (peds.peds.length) peds.remove(peds.peds[0]);
    if (TG.mode && TG.mode.sim) {
      // 🧪 같은 씨앗이면 같은 판 — Math.random · 교통·행인 난수 · 신호 시계 · 스폰 시계를 처음으로 되돌린다
      TG.mode.seedRandom(TG.mode.seed); G.reseedWorld(TG.mode.seed + 1);
      if (signals.resetClock) signals.resetClock();
      if (traffic.resetSpawn) traffic.resetSpawn(); if (peds.resetSpawn) peds.resetSpawn();
      G.popT = 0; peds.ageMix = null;   // 👥 동네 연령 구성 2초 시계도 처음부터(v0.10.130 — 근무를 넘어 이어져 같은 씨앗의 행인 나이·걸음이 판마다 달랐다)
      if (rail) { rail.phase = 12; rail.update(0); }   // 철길건널목 주기도 처음부터(트윈 지도에서 건널목 앞 차가 판마다 달랐다)
    }
    if (G.auto) G.auto.reset();
    enforcement = new TG.Enforcement(G); G.enforcement = enforcement;
    if (TG.DrunkProc) G.drunkProc = new TG.DrunkProc(G);   // 음주 적발 절차(감지 → 음용수 → 측정 → 고지 → 채혈)
    if (TG.KidCourse && !G.kidCourse) G.kidCourse = new TG.KidCourse(G);   // 어린이 교실: 걷기·건너기·차 안·자전거·킥보드·서로 조심
    response = new TG.Response(G); G.response = response;   // 대응 원칙: 등급 A 적극 대응 / B 정차 단속 / C 추격 금지(영상·무전)
    if (G.dispatch) G.dispatch.dispose();
    G.iscene = TG.IncidentScene ? new TG.IncidentScene(G) : null;   // 현장 안전조치(라바콘·불꽃신호기·순찰차 방패)
    if (TG.Director) { if (!G.director) G.director = new TG.Director(G); }   // 🎬 사건 감독(A-P2) — 빈 시간이 20초를 넘지 않게
    G.dispatch = TG.Dispatch ? new TG.Dispatch(G) : null;   // 112 긴급출동(코드0·1) 연습 — 순찰 근무에서만 신고가 들어온다
    G.score = 0; G.timeLeft = C.SHIFT_SECONDS; penaltyTotal = 0; penaltyCount = {};
    G.hotT = 75 + Math.random() * 45; G.hotN = 0;   // 🚨 긴급 추적 — 순찰 근무 도중 한 번씩(아래 hotEvent)
    traffic.wantedBoost = 1;   // 🌆 오픈 순찰에서만 올린다(아래) — 판이 바뀌면 되돌린다
    G.userActed = false; G.clockOn = !!(isTest && !G.testClockHold);   // ⏱ 시계는 처음 움직이거나 조작할 때 선다(검사는 기본으로 켠 채 — 시계 검사만 T.clockHold 로 세운다)
    // 모드: patrol(순찰 근무) | free(자유 주행: 시간 제한·감점 없음, 랩 타임) | circuit(연습 서킷: 교통 없음, 코칭·랩 타임)
    G.mode = modeOverride || settings.mode || 'patrol'; if (!MODES[G.mode]) G.mode = 'patrol';
    // **모드가 정해진 뒤에** 켠다 — 앞에서 켜면 G.mode 가 아직 지난 판의 것이라 늘 꺼져 있었다.
    if (G.kidCourse) { if (G.mode === 'kid') G.kidCourse.start(); else G.kidCourse.reset(); }
    if (G.iscene) G.iscene.clear();   // 지난 근무의 라바콘·불꽃신호기를 치운다
    document.body.classList.toggle('autocan', G.mode === 'patrol' || G.mode === 'open');   // 🤖 오토 단추
    C.TRAFFIC_MAX = BASE_TRAFFIC; C.PED_MAX = BASE_PED;
    // 🕗 v0.10.19 — 지금이 몇 요일 몇 시인가로 도시가 달라진다(경찰청 신호 주기 + TAAS 사고 시간대에서 유도한 **대리지표**).
    //  교실은 아이들 화면이라 그대로 두고, 🧪 시뮬레이션은 측정이 흔들리지 않게 뺀다.
    G.demandNow = null;
    if (G.demand && !G.demandOff && SCORE_MODES[G.mode] && !(TG.mode && TG.mode.sim) && !isStress) {
      G.demandNow = G.demand.apply(C, BASE_TRAFFIC, BASE_PED);
      if (G.demandNow) hud.hint('🕗 ' + G.demand.line());
      // 📅 오늘 서초 — 행사·축제·집회(받은 자료 안에서 · v0.10.44)
      if (G.citydata && G.citydata.ready()) {
        var tdE = G.citydata.eventsOn(new Date()), tdF = tdE.filter(function (x) { return G.citydata.isFestival(x.e); }), tdR = G.citydata.ralliesOn(new Date());
        if (tdE.length || tdR.length) setTimeout(function () {
          if (G.state !== 'play') return;
          hud.notice('📅 오늘 서초 — 행사 ' + tdE.length + '건' + (tdF.length ? '(축제 ' + tdF.length + ')' : '') + (tdR.length ? ' · 🪧 집회 ' + tdR.length + '건: ' + tdR[0].r.p.replace(/<.*?>/g, '').trim() + ' ' + tdR[0].r.from + '~' + tdR[0].r.to : ''), 'info', 3400);
        }, 7000);
      }
    }
    lap = { on: false, t: 0, prevI: null, last: null, best: TG.save.get('bestlap_' + G.mode, null), link: null, name: G.mode,
            sec: [null, null, null], secCls: ['', '', ''], scT: 0, sc: 0, trace: [], bestTrace: null,
            bestSec: TG.save.get('bestsec_' + G.mode, [null, null, null]), hold: 0, lights: -1, goT: 0 };
    if (G.ghost) G.ghost.load((G.mode === 'circuit' || G.mode === 'free') && !(TG.mode && TG.mode.sim) ? G.mode : null);   // 👻 기록을 재는 두 모드에서만 · 🧪 시뮬에서는 안 쓴다
    document.body.classList.toggle('laptime', G.mode === 'circuit' || G.mode === 'free'); hudHeightVar();   // 🏁 랩·섹터 패널은 기록을 재는 두 모드에서만
    coach = { cd: 0, lastCorner: -1, apexDone: -1, cin: false, cmin: 0, ckap: 0, coff: false, stars: 0, corners: 0 }; G.coach = coach;   // 🏁 코너 별점(검증과 근무 결과가 본다)
    if (G.tbLink) { weather.set(G.tbLink.preset); hud.hint('티북 연동 · ' + weather.presets[G.tbLink.preset].label + (G.tbLink.temp !== null ? ' · ' + G.tbLink.temp + '°C' : '') + (weather.grip < 1 ? ' — 노면이 미끄럽습니다' : '')); }   // 📏 v0.10.15 — 날씨는 화면에 보인다. 근무 시작 줄과 겹쳐 뜨던 것을 💭 로
    else if (settings.weather === 'auto' || settings.weather === 'random') { var wpick = weather.pick(settings.weather); weather.set(wpick);
      var wNow = new Date(), wS = weather.sunHM ? weather.sunHM(wNow) : null, hm = function (x) { var m = Math.round(x * 60); return Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2); };
      var wClock = settings.weather === 'auto' ? ' · 지금 ' + (wNow.getMonth() + 1) + '월 ' + wNow.getDate() + '일 ' + hm(wNow.getHours() + wNow.getMinutes() / 60) + (wS ? '(해 짐 ' + hm(wS.set) + ')' : '') : '';   // (v0.10.47) 게임 시각 = 지금 실제
      hud.hint('날씨: ' + (settings.weather === 'auto' && TG.LiveWx && TG.LiveWx.now ? '서초구 ' + TG.LiveWx.line() : weather.presets[wpick].label) + wClock + (wpick === 'windy' ? ' — 옆바람에 차가 밀립니다' : wpick === 'rain' || wpick === 'rainnight' || wpick === 'snow' ? ' — 노면이 미끄럽습니다' : '')); }
    if (G.tot) { G.tot.dispose(); G.tot = null; }
    if (G.bike) { G.bike.dispose(); G.bike = null; }
    if (walker) { if (walk && walk.officer) walk.officer.dispose(); walker.dispose(); walker = null; walk = null; peds.walker = null; }
    G.afoot = false; exitScn = null; document.body.classList.remove('afoot');
    if (junction) { junction.dispose(); junction = null; duty = null; G.junction = null; }
    if (chase) { chase.dispose(); chase = null; G.chase = null; }
    document.body.classList.remove('dutyopen');
    peds.noJaywalk = false; traffic.quiet = false;   // 어린이 교실을 나오면 되돌린다(startWalk 가 교실에서 다시 켠다)
    if (G.mode === 'duty') startDuty(); else if (onFoot()) startWalk();
    if (G.mode === 'chase') startChase();
    if (G.mode === 'free') { G.timeLeft = 1e9; lap.link = terrain.ring; }
    // 🌆 오픈 순찰(v0.10.25) — 소유자 「GTA 게임 같은 세상에서 경찰을 하는 것」.
    //  ⚠ **그 게임의 이름·지명·차량명·로고·서체·UI 는 쓰지 않는다**(이 프로젝트의 절대 규칙) — 총기·전투·차량 파괴도 없다.
    //  가져오는 것은 **열린 세상에서 시간 제한 없이 순찰하고, 사건이 끊이지 않는다**는 짜임새뿐이다.
    if (G.mode === 'open') {
      G.timeLeft = 1e9;                                   // 끝내는 것은 사람이다(일시정지 → 근무 종료)
      C.TRAFFIC_MAX = Math.round(BASE_TRAFFIC * 1.35); C.PED_MAX = Math.round(BASE_PED * 1.2);
      traffic.wantedBoost = 3;                            // 수배 차량이 더 자주 — 무전 조회 → 추격으로 이어지는 고리가 이 모드의 재미다
      hud.setTimerText('∞');
      hud.hint('💭 오픈 순찰 — 시간 제한이 없다. 무전 조회로 수배 차량을 찾아내고, 신고가 들어오면 간다.');
    }
    // 🔥 크레이지 — 관문 주행. 교통은 그대로 두고(피하는 재미) 사람·사고 판정은 다른 모드와 같다.
    if (G.crazy) { if (G.mode === 'crazy') G.crazy.start(); else G.crazy.clear(); }
    if (G.enterGate && terrain.gate && !onFoot()) {   // 관문으로 건너온 판: 순환도로 밖 길 끝에서 도시를 보고 선다
      var gp = terrain.gate; G.enterGate = false;
      var gfx = Math.sin(gp.hd), gfz = Math.cos(gp.hd);   // 길 한가운데가 아니라 **오른쪽 차로**에 선다(점검: 중앙선 위에 서 있었다)
      player.teleport(gp.x - gfz * C.LANE_OFF, gp.z + gfx * C.LANE_OFF, gp.hd); player.resync();
      hud.notice('🛰 ' + city.mapName + ' 에 들어왔습니다 — 순환도로 쪽으로 나가면 도시입니다', 'info', 4200);
    }
    G.nowRiskPick = null;
    // 📍 고른 출발 지역(v0.10.44) — 순찰·오픈 순찰·자유 주행에서만(교실·추격·교차로 근무는 제 무대가 있다)
    if (!isTest && !onFoot() && (G.mode === 'patrol' || G.mode === 'open' || G.mode === 'free') && G.areaPos && G.areaPicker) {
      var sa = TG.save.get(G.areaPicker.key, null);
      if (sa) { var sij = sa.split(','), si0 = +sij[0], sj0 = +sij[1];
        if (city.nodes[si0] && city.nodes[si0][sj0]) { var ap = G.areaPos(si0, sj0); player.teleport(ap.x, ap.z, ap.h); player.resync();
          hud.notice('📍 ' + city.nodeName(city.nodes[si0][sj0]) + ' 에서 출발 — 📍 이 자리(I)로 동네 자료를 봅니다', 'info', 3600); } }
      // 📊 고른 출발 지역이 없으면 — 지금 시각(6시간 띠)에 실제 사고가 많았던 교차로 상위 셋 중 하나로(v0.10.120 · 서초 간선 25곳 격자 지도만)
      else if ((G.mode === 'patrol' || G.mode === 'open') && TG.NowRisk && TG.NowRisk.ready() && settings.nowRisk !== false && city.nodes.length === 5 && city.nodes[0].length === 5 && /^seocho(-twin|-full)?$/.test(city.mapId || 'seocho')) {
        var nr = TG.NowRisk.pick();
        if (nr && city.nodes[nr.i] && city.nodes[nr.i][nr.j]) { var np0 = G.areaPos(nr.i, nr.j); player.teleport(np0.x, np0.z, np0.h); player.resync(); G.nowRiskPick = nr;
          hud.notice('📊 지금(' + nr.band + ') 실제 사고가 많았던 곳 — ' + city.nodeName(city.nodes[nr.i][nr.j]) + ' · ' + nr.cnt + '건(' + nr.years + ')', 'info', 4200);
          setTimeout(function () { if (G.state === 'play' && G.nowRiskPick === nr) { var vv = nr.viol.slice(0, 2).map(function (x) { return x[0]; }).join('·'); hud.hint('💭 ' + (vv ? '이 자리에서 많았던 법규위반은 ' + vv + ' — 그 장면부터 본다' : '이 시간대 사고가 몰리는 교차로 — 천천히 둘러본다') + ' (TAAS 2016~2025 · 둘레 150m 근사)'); } }, 4800); }
      }
    }
    if (G.mode === 'circuit') { G.timeLeft = 1e9; C.TRAFFIC_MAX = 0; C.PED_MAX = 0; lap.link = terrain.circuit; var cp0 = terrain.circuit.P(3); player.teleport(cp0.x + cp0.rx * 0.5, cp0.z + cp0.rz * 0.5, Math.atan2(cp0.tx, cp0.tz));
      player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0; player.resync();   // 그리드 스타트 — 출발선에 **서서** 시작한다(앞 근무의 속도를 끌고 들어오지 않게)
      lap.hold = 3.2; lap.lights = -1; document.body.classList.add('startlit'); paintLights(0, false); }   // 🏁 출발 신호등 3·2·1
    G.stats = { score: 0, stops: 0, correct: 0, violatorStops: 0, witnessed: 0, penalty: 0, lesson: '', reason: '', warned: 0 };
    G.emergOn = false; G.emergIdle = 0; G.emergHaz = false; var ebs = document.getElementById('btnEmerg'); if (ebs) ebs.classList.remove('on');
    var hbs = document.getElementById('btnHaz'); if (hbs) hbs.classList.remove('active');   // 비상등도 근무마다 꺼진 채로(차는 새로 만든다)   // 🚨 긴급 운행은 근무마다 꺼진 채로 시작
    traffic.stats.violations = 0; traffic.stats.witnessed = 0;
    rules = { prevDist: null, prevNode: null, speedT: 0, clT: 0, cornerCd: 0, crashCd: 0, gapWarnCd: 0, busHintCd: 0, jayCd: 0, saveT: 0, lastRoad: { x: player.pos.x, z: player.pos.z, h: player.heading } };
    G.pauseReasons = {}; G.paused = false; G.lastCrash = null; G.lead = null; camInit = false;
    TG.audio.stopTitleTheme(0.5);   // 출동 — 타이틀 테마를 끈다
    // 🎵 근무 스코어(v0.10.17) — 순찰·교차로 근무·추격전·자유 주행에만. 교실(영아·어린이·청소년)과 🧪 시뮬레이션은 조용히 둔다.
    if (TG.audio.stopDutyScore) TG.audio.stopDutyScore(0.2);   // 새 근무는 처음부터 — 켜는 것은 아래 scoreTick 이 맡는다(소리가 늦게 열려도 붙잡는다)
    hud.hideTitle(); hud.hideEnd(); hud.showHud(true); hud.setScore(0); hud.setStops(0); hud.setTimer(G.timeLeft); hud.setSiren(false); hud.setTarget(null); hud.setGear('D');
    G.state = 'play'; TG.perf.reset(); hudHeightVar();   // 계기 칸을 띄운 즉시 높이를 잰다 — 안 재면 첫 0.5초 동안 지도·단추가 기본값(97px)으로 서서 겹친다
    if (G.mode === 'duty' || G.mode === 'chase') hud.setSiren(true);   // 하차 근무는 경광등을 켜 둔 채로 내리고, 추격전은 경광등부터 켠다
    if (G.mode === 'free' || G.mode === 'circuit') hud.setTimerText(G.mode === 'circuit' ? '—' : '∞');
    var dmEl = document.getElementById('driveMode'); if (dmEl) dmEl.style.display = onFoot() ? 'none' : '';   // 도보 근무에는 기어가 없다
    var tlEl = document.getElementById('timerLbl');
    if (tlEl) tlEl.textContent = G.mode === 'circuit' ? '랩 타임' : (G.mode === 'free' ? '주행' : G.mode === 'bike' ? '교실' : '남은 시간');   // 서킷·자유 주행은 남은 시간이 없다
    if (onFoot()) { document.getElementById('stopbarWrap').style.display = 'none'; hud.setTimer(G.timeLeft); walkGuide(); }
    else { document.getElementById('stopbarWrap').style.display = settings.stopbar ? '' : 'none'; document.getElementById('section').className = 'section'; }
    document.body.classList.toggle('onfoot', onFoot()); document.body.classList.toggle('kidmode', G.mode === 'kid'); document.body.classList.toggle('bikemode', G.mode === 'bike'); document.body.classList.toggle('dutymode', G.mode === 'duty'); if (G.classLv) G.classLv.paint();
    // 하차 버튼. **교차로 근무(하차 근무)도 포함한다** — v0.9.33 부터 차로 도착해 내려야 근무가 시작되는데
    // 버튼이 안 보여 내릴 수가 없었다(소유자: 「차를 탔으면 하차를 해야 하는데 하차 버튼이 없다」).
    document.body.classList.toggle('can-foot', G.mode === 'patrol' || G.mode === 'free' || G.mode === 'chase' || G.mode === 'duty' || G.mode === 'open' || G.mode === 'crazy');
    footBtnLabel(false);
    // 서킷은 출발 신호등이 화면 가운데를 쓰니 알림은 **출발 뒤에** 넣는다(startLightUpdate)
    if (G.mode === 'patrol' || G.mode === 'open') startGreen();
    if (G.mode !== 'circuit') hud.notice(G.mode === 'bike' ? '🚲 청소년 교실 — 페달(위) · 🛑 브레이크 · 👀 살피기 · 🚶 내리기. 네 장면을 차례로 해요' : G.mode === 'tot' ? ('👶 영아 교통안전교실 — 큰 단추로 진행하고, 🚶 꾹 누르면 아이가 직접 걸어요. 고르는 칸은 손가락으로 눌러요' + (input.isTouch ? '' : ' (⌨ ↑ 걷기 · Space 단추 · ← → 고르기 · N 다음)')) : G.mode === 'chase' ? '추격전 — 경광등을 켜고 50~70m 안전거리로 따라갑니다. 📡 무전으로 공조를 부르면 앞을 막아 12초에 끝나고, 안 부르면 단독으로 20초. 어린이보호구역이나 사람 많은 곳으로 도주하면 추격을 끊는 것이 정답' : G.mode === 'duty' ? '교차로 근무 — 서울성모병원 사거리. 제어함을 열어 자동→수동으로 바꾸고, 막힌 방향에 녹색을 더 줍니다. 안 되면 바깥 차로 차단·꼬리 끊기' : G.mode === 'kid' ? '어린이 보행 교실 — 🛑 서다(한 발 뒤로) · 👀 보다(3초 좌우) · ✋ 손 들기 · 🚶 걷다(뛰지 않기). 초록불이어도 차가 완전히 멈췄는지 보고, 노란 빛기둥까지 가요!' : onFoot() ? '🚶 도보 근무 — 보행 신호(녹색 걷는 사람)에 횡단보도로 건너 목적지(노란 빛기둥)까지. 차에 닿으면 실패. 위반 차량을 터치하면 수신호 단속' : G.mode === 'free' ? '자유 주행 — 시간 제한·감점 없음. IC 로 나가 경부고속도로·올림픽대로를 마음껏 달리세요(랩 타임 기록)' : G.mode === 'circuit' ? '연습 서킷 — 슬로우 인·패스트 아웃. 코너 앞 안내를 따라 달려 보세요(랩 타임 기록)' : '순찰 시작 — 안전 운전이 먼저입니다', 'info', 4000);
    // 지금 시각에 **실제로** 이 구에서 나는 사고를 한 줄 알린다(TAAS byHour — 앱이 만든 숫자가 아니다)
    // 🧭 v0.10.27 — 자료가 들어와 있는 갈래만 「지금 잦은 신고」를 알린다(비어 있으면 조용하다)
    if (G.risk && G.risk.ready() && (G.mode === 'patrol' || G.mode === 'open')) {
      var rkl = G.risk.line(new Date(), G.weather && G.weather.kind ? G.weather.kind() : null);
      if (rkl) setTimeout(function () { if (G.state === 'play') hud.hint(rkl); }, 7000);
    }
    if (layers && layers.hourBrief && (G.mode === 'patrol' || G.mode === 'duty')) {
      var hb = layers.hourBrief();
      if (hb) setTimeout(function () { if (G.state === 'play') { hud.notice('⏰ ' + hb.line + ' (' + hb.years + ')', 'info', 5200); hud.hint('💭 ' + hb.lead + ' — 이 시간대에 무엇을 볼지 정하고 나간다'); } }, 4600);
    }
    // 🔗 순찰 근무는 **하나의 사건 사슬**로 시작한다 — 무전 한 건이 다음 사건을 부른다(6초 뒤: 상황실 브리핑과 겹치지 않게)
    if (G.metrics) G.metrics.begin(G.mode);
    if (G.director) G.director.reset();
    if (G.onto && G.onto.reset) G.onto.reset();   // 🧭 시간표 시계(v0.10.73) — 근무마다 처음부터
    if (G.brt && G.brt.reset) G.brt.reset();
    if (G.hood) G.hood.begin();
    var chapNow = !!G.chapterNext; G.chapterNext = false; G.chapterRun = null; G.lastRunChapter = chapNow;
    if (chapNow && G.campaign) G.campaign.begin();   // 📖 출근하기로 연 판 = 지금 장
    var firstNow = !!(G.first && !onFoot() && !G.drill && G.first.eligible());
    if (firstNow) G.first.start();
    else if (G.crew && !G.chapterRun) G.crew.say('start', 4.5, 0);   // 첫 출근이면 사건 사슬은 첫 단속이 끝난 뒤에 연다(firstshift.js)
    if (G.story && (G.mode === 'patrol' || G.mode === 'open') && !firstNow && !G.drill && !(TG.mode && TG.mode.sim)) setTimeout(function () { if (G.state === 'play' && G.mode === 'patrol' && !(G.first && G.first.on())) G.story.start(); }, 6000);
    log('근무 시작: ' + player.spec.name + ' / ' + G.mode);
    if (G.mode === 'walk') officerSay('도보 순찰 시작합니다. 보행 신호 확인하고 안전하게 건너세요');
  }
  // 🎵 근무 스코어의 긴장도 — **지금 무슨 일이 벌어지는가**로 정한다(값은 게임 설계값이다).
  //  사이렌 0.35 · 정차 유도 0.22 · 코드0·1 출동 0.3 · 사고 현장 0.18 · 빠른 속도 0.15 까지 더한다.
  //  말하는 동안(안내 음성·앰프·무전)에는 음악이 한 걸음 물러선다 — 말이 먼저다.
  var scT = 0;
  function musicOn() { return settings.music !== false && settings.sound !== false && G.state === 'play' && !!SCORE_MODES[G.mode] && !(TG.mode && TG.mode.sim); }
  function scoreTick(dt) {
    scT -= dt; if (scT > 0) return; scT = 0.4;
    if (!TG.audio.dutyTension) return;
    // 소리는 **손가락이 화면을 누른 뒤에야** 열린다(자동재생 정책). 근무를 시작하는 순간에는 아직 안 열려 있을 수 있어
    //  여기서 0.4초마다 다시 붙잡는다 — 한 번 실패하면 그 근무 내내 음악이 없던 것을 이렇게 막는다.
    if (musicOn() && TG.audio.running && TG.audio.dutyDebug && !TG.audio.dutyDebug()) TG.audio.dutyScore();
    var v = 0.06;
    if (player && player.siren) v += 0.35;
    if (enforcement && enforcement.state && enforcement.state !== 'idle') v += 0.22;
    if (G.dispatch && G.dispatch.active && G.dispatch.active.code <= 1) v += 0.3;
    if (player && traffic) {   // 사고·고장 현장이 80m 안에 있으면 음악이 무거워진다
      for (var si = 0; si < traffic.cars.length; si++) {
        var sc2 = traffic.cars[si];
        if (sc2.incident && Math.hypot(sc2.pos.x - player.pos.x, sc2.pos.z - player.pos.z) < 80) { v += 0.18; break; }
      }
    }
    if (player && player.speedKmh() > 70) v += 0.15;
    if (G.story && G.story.on && G.story.on()) v += 0.1;
    TG.audio.dutyTension(v, !!TG.audio.speaking);
  }
  // 🎵 근무 스코어를 트는 모드 — 걷는 근무(walk)는 발소리·말소리가 주인공이라 뺀다
  var SCORE_MODES = { patrol: 1, duty: 1, chase: 1, free: 1 };
  var SCORED = { patrol: 1, walk: 1, duty: 1, chase: 1, open: 1 };   // 점수·감점이 있는 모드(자유 주행·서킷·어린이 교실은 사고 외 감점 없음)
  var UNLOCK = { duty: 1, chase: 2, open: 3 };   // 🌆 오픈 순찰 = 경위(30점) — 소유자 「레벨 계급을 높여야 할 수 있도록」   // 🔒 계급 해금: 교차로 근무 = 경장(10점) · 추격전 = 경사(20점)
  function paintLocks() { document.querySelectorAll('.mpick[data-mode]').forEach(function (b) { var n = UNLOCK[b.getAttribute('data-mode')]; b.classList.toggle('locked', !!(n && G.praise && G.praise.level() < n)); }); }
  var MODES = { patrol: '순찰 근무', free: '자유 주행', circuit: '연습 서킷', duty: '교차로 근무', chase: '추격전', crazy: '크레이지', open: '오픈 순찰', walk: '도보 근무', kid: '어린이 교실', tot: '영아 교실', bike: '청소년 교실' }, BASE_TRAFFIC = C.TRAFFIC_MAX, BASE_PED = C.PED_MAX, lap = null, coach = null;
  // ---------- 보행자 모드 ----------
  // 순찰차는 강남대로 갓길에 세워 두고, 경찰관이 내려 걷는다. 목적지(사거리 모퉁이) 8곳을 차례로. 차량·행인 AI 는 걷는 경찰관을 보행자로 본다.
  // 어린이 교실 무대 블록 — 서초역 사거리를 왼쪽 위 모퉁이로 하는 한 블록.
  // 격자 끝이면 한 칸 당겨 네 모퉁이가 모두 있게 한다(nodes[i+1][j+1] 까지 쓴다).
  function kidStageBlock() {
    var want = null;
    for (var i = 0; i < city.xs.length && !want; i++) for (var j = 0; j < city.zs.length; j++) {
      if (city.nodeName && String(city.nodeName(city.nodes[i][j])).indexOf('서초역') === 0) { want = { i: i, j: j }; break; }
    }
    if (!want) want = { i: city.schoolBlock.i, j: city.schoolBlock.j };
    return { i: Math.min(want.i, city.xs.length - 2), j: Math.min(want.j, city.zs.length - 2) };
  }
  function startWalk() {
    var xs = city.xs, zs = city.zs, rng = TG.makeRNG((Date.now() & 0xffff) + 7);
    player.teleport(xs[2] + city.shoulderOff('v', 2), zs[2] + 48, Math.PI); player.setSiren(false);
    var kid = G.mode === 'kid' || G.mode === 'tot' || G.mode === 'bike';   // 교실 셋 — 무단횡단·경적을 보여 주지 않는다
    // 어린이 앞에서는 **무단횡단도 급제동 경적도 보여주지 않는다**(소유자 2026-09-12:
    // 「어린이 교통안전을 하고 있는데 왠 아저씨가 건너편에서 빨간불에 건너온다 … 그런 모습을 보여주는 것조차 교육적으로 안 좋다」).
    // 인트로와 같은 방식이다(v0.9.39) — 교실을 나가면 되돌린다(순찰 근무에는 무단횡단이 있어야 단속을 배운다).
    peds.noJaywalk = kid; traffic.quiet = kid;
    if (kid) peds.clearJaywalkers && peds.clearJaywalkers();

    walker = new TG.Walker(scene, city, terrain, C, { kid: kid, model: G.mode === 'tot' ? 'tot' : null }); G.walker = walker;
    if (G.mode === 'tot' && walker.rig && walker.rig.group) { walker.rig.group.scale.setScalar(0.8); if (TG.Humans && TG.Humans.fit) TG.Humans.fit(walker.rig, 1.03); }   // 4세 약 1.03m   // 4세는 더 작고 동글동글하게
    traffic.player = walker; peds.player = walker; peds.walker = walker; traffic.parkedCar = player;   // (v0.10.164) 세워 둔 순찰차(앞차 판정 · 좌회전 포켓 막힘 판정)
    G.timeLeft = C.WALK_SECONDS + (kid ? 120 : 0);
    if (G.mode === 'bike') {
      // 🚲 청소년 교실(자전거) — 서초역 사거리 블록. 장면마다 자리를 옮기는 「마당」 방식이다(js/bike.js).
      // 메뉴에서 「청소년 교실」로 들어오면 중·고등학생으로 시작한다(소유자 2026-09-15 「청소년 · 어린이 · 영아 교실로 나눠 거기에 맞게」).
      walk = { dests: [], idx: 0, cross: null, jay: false, crossings: 0, arrived: 0, hintCd: 0, hitCd: 0, stars: 0, stopT: 0, voiceCd: 0, step: -1, bike: true };
      G.timeLeft = 1e9;
      C.TRAFFIC_MAX = Math.max(8, Math.round(BASE_TRAFFIC * 0.5)); C.PED_MAX = Math.max(8, Math.round(BASE_PED * 0.5));
      if (weather) weather.set('clear');
      if (TG.BikeClass) { G.bike = new TG.BikeClass(G); G.bike.start('teen'); }
      return;
    }
    if (G.mode === 'tot') {
      // 영아 교실: 어린이 보행 교실과 같은 무대(서초역 사거리)지만 **목적지도 시간 제한도 없다**.
      // 아이는 보도 위 한 자리에 서고, 화면이 마당을 차례로 넘긴다(선생님이 큰 단추 하나로 진행).
      // 교실은 **횡단보도 앞 보도**에 선다 — 초록불이 되면 아이들이 **실제로 그 횡단보도를 건넌다**
      // (소유자 2026-09-12: 「초록불이 나오면 땡 하며 횡단보도를 건너야 하는데 … 현실성을 높이자」).
      // 자리 = ① 건널 도로(서초대로) 횡단보도 띠의 **가운데 x** ② 그 도로 보도선에서 1m 뒤(한 발 뒤로 물러설 자리)
      // 이 자리는 지하철 출입구(교차로에서 13m 남쪽)에서 **11m 이상** 떨어져 있다 — 사람과 시설물이 겹치지 않는다(소유자 신고 「환풍구와 겹쳐져서」).
      var TB = kidStageBlock(), tn = city.nodes[TB.i][TB.j];
      var cmid = (city.crossNear(tn, 3) + city.crossFar(tn, 3)) / 2;      // 동쪽 횡단보도(서초대로를 건넌다) 띠의 가운데
      var standX = tn.x + cmid, standZ = tn.z + city.sideOff('h', TB.j) + 1.0;
      walker.teleport(standX, standZ, Math.PI);                            // 앞 = -z = 횡단보도 쪽
      walk = { dests: [], idx: 0, cross: null, jay: false, crossings: 0, arrived: 0, hintCd: 0, hitCd: 0, stars: 0, stopT: 0, voiceCd: 0, step: -1, tot: true };
      walk.safe = { x: walker.pos.x, z: walker.pos.z };
      G.timeLeft = 1e9;                                   // 시간 제한 없음 — 교육이 끝나면 선생님이 닫는다
      C.TRAFFIC_MAX = Math.max(6, Math.round(BASE_TRAFFIC * 0.35));   // 차는 적게(무섭지 않게)
      C.PED_MAX = Math.max(6, Math.round(BASE_PED * 0.4));
      if (weather) weather.set('clear');   // 교실은 낮에 한다(어린이집 방문 교육) — 🌈 마당에서만 밤·비로 바뀐다
      if (TG.Tot) { G.tot = new TG.Tot(G); G.tot.start(); }
      return;
    }
    if (kid) {
      // 어린이 보행 교실 무대 = **서초역 사거리**(소유자: 「어린이교통교실의 배경을 서초역으로 해줘」).
      // 자리는 이름으로 찾는다 — 지도 파일이 격자를 바꿔도 서초역을 따라간다. 없으면 학교 블록으로 물러선다.
      var SB = kidStageBlock();
      var nA = city.nodes[SB.i][SB.j], nB = city.nodes[SB.i + 1][SB.j], nC = city.nodes[SB.i][SB.j + 1], nD = city.nodes[SB.i + 1][SB.j + 1];
      // 목적지는 **보도 위**(연석에서 1.6m 안쪽 = 보도 한가운데)다. 어린이는 늘 인도에서 기다린다.
      function corner(n, sx, sz, name) { return { x: n.x + sx * (city.halfV[n.i] + 1.6), z: n.z + sz * (city.halfH[n.j] + 1.6), name: name }; }
      walker.teleport(xs[SB.i] + city.sideOff('v', SB.i), (nA.z + nC.z) / 2 + 10, Math.PI);
      walk = { dests: [corner(nA, 1, 1, '🚇 서초역 2번 출구'), corner(nB, 1, -1, '🛝 놀이터(공원)'), corner(nC, -1, -1, '✏️ 문방구'), corner(nD, 1, 1, '🏠 우리 집')], idx: 0, cross: null, jay: false, crossings: 0, arrived: 0, hintCd: 0, hitCd: 0, stars: 0, stopT: 0, voiceCd: 0, step: -1 };
      walk.safe = { x: walker.pos.x, z: walker.pos.z };   // 처음부터 「돌아갈 인도」를 들고 시작한다(아래 연석 막기가 쓴다)
      walk.officer = TG.Character.actor(scene, terrain, 'officer', walker.pos.x - 1.2, walker.pos.z + 1.4, Math.PI);   // 동행 교통경찰관(안내 목소리의 주인)
      if (weather) weather.set('clear');   // 어린이 교실도 낮에 시작한다 — 한 번 건너면 비가 와서 우산을 배운다
      walker.setUmbrella && walker.setUmbrella(false);
      walker.setMarker(walk.dests[0]); kidVoice('서다, 보다, 걷다. 멈추고, 좌우를 보고, 손을 들고, 걸어서 건너요');
      return;
    }
    walker.teleport(xs[2] + city.sideOff('v', 2), zs[2] + 43, Math.PI);
    // 목적지: 이웃 사거리를 따라 이어지는 모퉁이들(같은 곳 반복 없음)
    var dests = [], ni = 2, nj = 2, used = {};
    for (var k = 0; k < C.WALK_DESTS; k++) {
      var tries = 0, nn;
      do { nn = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]][TG.irange(rng, 0, 7)]; tries++; }
      while (tries < 20 && (ni + nn[0] < 0 || ni + nn[0] >= xs.length || nj + nn[1] < 0 || nj + nn[1] >= zs.length || used[(ni + nn[0]) + ',' + (nj + nn[1])]));
      ni = TG.clamp(ni + nn[0], 0, xs.length - 1); nj = TG.clamp(nj + nn[1], 0, zs.length - 1); used[ni + ',' + nj] = true;
      var node = city.nodes[ni][nj], sx = rng() < 0.5 ? -1 : 1, sz = rng() < 0.5 ? -1 : 1;
      dests.push({ x: node.x + sx * (city.halfV[ni] + 1.6), z: node.z + sz * (city.halfH[nj] + 1.6), name: city.nodeName(node) + ' ' + (sz > 0 ? '남' : '북') + (sx > 0 ? '동' : '서') + ' 모퉁이' });
    }
    walk = { dests: dests, idx: 0, cross: null, jay: false, crossings: 0, arrived: 0, hintCd: 0, hitCd: 0 };
    walker.setMarker(dests[0]);
  }
  // ---------- 하차·승차(순찰 근무 중) ----------
  // 소유자: 「내려서 근무하는 것」. 차를 세우고 내려 걸어가 현장을 보고, 다시 타고 달린다.
  // 안전 규칙을 함께 가르친다: 세운 뒤 경광등을 켜고 내린다. 차도에 서 있으면 경고가 뜬다.
  function footBtnLabel(afoot) {
    var b = el('btnFoot'); if (!b) return;
    b.querySelector('.ico').textContent = afoot ? '🚓' : '🚶';
    b.querySelector('span:last-child').textContent = afoot ? '승차' : '하차';
  }
  // 후방에서 다가오는 차 — 하차 전에 반드시 본다(소유자: 「후방 안전을 확인하며 하차해야 함」).
  // 순찰차 뒤 45m 안, 옆으로 5m 안, 2m/s 넘게 달려 4.5초 안에 문 앞에 닿는 차를 「위험」으로 본다.
  function rearHazard() {
    if (!player || !traffic || !traffic.cars) return null;
    var f = player.forward(), best = null;
    for (var i = 0; i < traffic.cars.length; i++) {
      var c = traffic.cars[i];
      if (!c || !c.pos || !isFinite(c.pos.x)) continue;
      var dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z;
      var along = dx * f[0] + dz * f[1], lat = Math.abs(-dx * f[1] + dz * f[0]);
      if (along > -1 || along < -45 || lat > 5) continue;          // 뒤에 있고, 옆으로 5m 안(같은 차로·옆 차로)
      var v = c.v || 0; if (v < 2) continue;                        // 이미 서 있는 차는 위험이 아니다
      var gap = -along - (player.len * 0.5 + 1.2);
      if (gap / v > 4.5) continue;
      if (!best || gap < best.gap) best = { car: c, gap: Math.max(0, gap), v: v, ttc: gap / v };
    }
    return best;
  }
  G.rearHazard = rearHazard;
  // 하차 연출: ① 뒤를 본다(위험하면 아예 안 내린다) → ② 문을 열고 몸을 내민다 → ③ 옆으로 비켜 선다.
  // 어느 단계에서든 뒤에서 차가 오면 문 앞에 멈춰 기다린다. 연출 동안에는 조작을 받지 않는다.
  function exitSceneMove(dt) {
    var s = exitScn; if (!s || !walker) return { x: 0, y: 0, run: false };
    s.t += dt;
    var f = player.forward(), r = [-f[1], f[0]];
    var hz = rearHazard();
    if (hz && hz.ttc < 3.2) {                                        // 문 앞에서 기다린다 — 문을 더 열지 않는다
      if (s.warnT === undefined || s.t - s.warnT > 2.4) { s.warnT = s.t; hud.notice('🚗 뒤에서 차가 옵니다 — 지나간 뒤에 움직입니다 · ' + Math.round(hz.gap) + 'm', 'warn', 2200); TG.haptic(TG.HAPTIC.warn); }
      s.lookSet = Math.PI * 0.8 * (s.side || 1); walker.moving = false;
      return { x: 0, y: 0, run: false };
    }
    if (s.phase === 'door') {
      s.lookSet = Math.PI * 0.8 * (s.side || 1);                      // 어깨 너머로 뒤를 본다
      if (s.t > 1.0) { s.phase = 'step'; s.t = 0; hud.hint('뒤차가 보이는 자리로 비켜 선다'); }
      return { x: 0, y: 0, run: false };
    }
    // 'step' — 차 옆(문에서 0.9m 바깥, 조금 뒤)으로 걸어 나간다
    var tx = player.pos.x + r[0] * (player.wid * 0.5 + 0.95) - f[0] * 0.5;
    var tz = player.pos.z + r[1] * (player.wid * 0.5 + 0.95) - f[1] * 0.5;
    var ddx = tx - walker.pos.x, ddz = tz - walker.pos.z, dd = Math.hypot(ddx, ddz);
    s.lookSet = Math.PI * 0.8 * (s.side || 1) * Math.max(0, 1 - s.t / 0.9);
    if (dd < 0.25 || s.t > 2.2) { exitScn = null; exitDone(); return { x: 0, y: 0, run: false }; }
    var cy = walk && walk.camYaw !== undefined ? walk.camYaw : walker.heading;
    var cf = [Math.sin(cy), Math.cos(cy)];
    return { x: (-ddx * cf[1] + ddz * cf[0]) / dd, y: (ddx * cf[0] + ddz * cf[1]) / dd, run: false };
  }
  function exitDone() {
    hud.hint('다시 타려면 운전석 옆에서 「승차」 · 차도에 오래 서 있지 않는다');
    if (G.mode === 'duty') dutyAfterExit();   // 교차로 근무는 내리는 순간부터가 근무다
  }
  function exitCar() {
    if (G.state !== 'play' || !player || G.afoot || onFoot()) return false;
    if (player.speedKmh() > 3) { hud.notice('완전히 정차한 뒤 내립니다', 'warn', 2000); return false; }
    var hz0 = rearHazard();
    if (hz0) {   // **후방 안전 확인** — 뒤에서 차가 오면 문을 열지 않는다
      hud.notice('🚗 뒤에서 차가 옵니다 — ' + Math.round(hz0.gap) + 'm · 지나간 뒤에 내립니다', 'warn', 2800);
      hud.hint('💭 문을 열기 전에 뒤를 본다 — 열린 문에 차가 걸리면 그것이 2차 사고다');
      TG.haptic(TG.HAPTIC.warn); TG.audio.ui();
      return false;
    }
    // 교차로 근무는 **그 교차로 가까이**에서 내려야 근무가 된다 — 멀리서 내리면 걸어갈 수 없다
    if (G.mode === 'duty' && duty && Math.hypot(player.pos.x - duty.node.x, player.pos.z - duty.node.z) > 70) {
      hud.notice('교차로에서 멉니다 — 교차로 가까운 갓길까지 이동한 뒤 내립니다', 'warn', 2600); return false;
    }
    var fr = city.frameAt(player.pos.x, player.pos.z, player.heading);
    if (!player.siren) hud.hint('💭 내리기 전에 경광등을 켠다 — 뒤차에 내가 보여야 한다');
    var pf = player.forward(), pr = [-pf[1], pf[0]];
    var dx = player.pos.x + pr[0] * (player.wid * 0.5 + 0.35), dz = player.pos.z + pr[1] * (player.wid * 0.5 + 0.35);   // 문 바로 옆 — 연출이 여기서 걸어 나간다
    walker = new TG.Walker(scene, city, terrain, C, {}); G.walker = walker;
    walker.teleport(dx, dz, player.heading + Math.PI / 2);
    traffic.player = walker; peds.player = walker; peds.walker = walker; traffic.parkedCar = player;   // (v0.10.164) 세워 둔 순찰차(앞차 판정 · 좌회전 포켓 막힘 판정)
    walk = { dests: [], idx: 0, cross: null, jay: false, crossings: 0, arrived: 0, hintCd: 0, hitCd: 0, afoot: true, warnCd: 0 };
    G.afoot = true; camInit = false;
    document.body.classList.add('onfoot'); document.body.classList.add('afoot');
    footBtnLabel(true);
    document.getElementById('stopbarWrap').style.display = 'none';
    exitScn = { t: 0, phase: 'door', side: 1 };   // 운전석은 왼쪽이지만 게임의 하차는 차체 오른쪽(보도 쪽)이다
    hud.notice('👀 후방 확인 — 하차', 'info', 1800);   // 📏 v0.10.15 — 하차 때 안내문이 세 줄 잇따랐다. 한 줄만 남기고 나머지는 💭 안내 줄로
    TG.audio.ui(); officerSay('후방 확인, 하차합니다');
    return true;
  }
  function enterCar() {
    if (!G.afoot || !walker || !player) return false;
    if (exitScn) return false;   // 내리는 중에는 다시 못 탄다
    var d = Math.hypot(walker.pos.x - player.pos.x, walker.pos.z - player.pos.z);
    if (d > 3.2) { hud.notice('순찰차 운전석 옆(3m 안)으로 가서 탑니다 — ' + Math.round(d) + 'm', 'warn', 2200); return false; }
    if (G.stopwork && G.stopwork.active) G.stopwork.stop();   // 말을 나누다 다시 타면 처음부터 다시 한다
    walker.dispose(); walker = null; G.walker = null; walk = null;
    traffic.player = player; peds.player = player; peds.walker = null; traffic.parkedCar = null;
    G.afoot = false; camInit = false;
    document.body.classList.remove('onfoot'); document.body.classList.remove('afoot');
    footBtnLabel(false);
    document.getElementById('stopbarWrap').style.display = settings.stopbar ? '' : 'none';
    document.getElementById('section').className = 'section';
    hud.notice('🚓 승차 — 순찰을 계속합니다', 'info', 2400); TG.audio.ui(); officerSay('승차합니다');
    return true;
  }
  G.exitCar = exitCar; G.enterCar = enterCar; G.exitScene = function () { return exitScn; };
  // 하차 근무 중 규칙: 차량 접촉은 그대로 위험하고, 차도에 서 있으면 경고한다(감점은 없다 — 근무 중이다)
  function afootRules(dt) {
    var p = TG.walkerPlace(city, signals, walker.pos.x, walker.pos.z);
    walk.warnCd -= dt;
    var d = Math.hypot(walker.pos.x - player.pos.x, walker.pos.z - player.pos.z);
    var onRoad = p.where === 'road' || p.where === 'box' || p.where === 'crosswalk';
    walk.onRoad = onRoad;
    if (onRoad && !player.siren && walk.warnCd <= 0) { walk.warnCd = 8; hud.hint('💭 차도에 서 있다 — 경광등을 켜고, 되도록 갓길·보도로'); }
    hud.setSectionText((onRoad ? '⚠ 차도 위' : '🚶 도보 근무') + ' · 순찰차까지 ' + Math.round(d) + 'm' + (player.siren ? ' · 경광등 ON' : ''));
    var se = el('section'); if (se) se.className = 'section walk ' + (onRoad ? 'stop' : '');
    hud.setTarget(d < 3.2 ? '🚓 「승차」 버튼으로 다시 탑니다' : '🚓 순찰차 ' + Math.round(d) + 'm');
    walk.hitCd -= dt;
    for (var k = 0; k < traffic.cars.length; k++) {
      var c = traffic.cars[k]; if ((G.stopwork && G.stopwork.holds(c)) || Math.abs(c.pos.x - walker.pos.x) > 8 || Math.abs(c.pos.z - walker.pos.z) > 8) continue;
      var cc = circlesOf(c, c.len, c.wid), cr = c.wid * 0.55 + walker.radius;
      for (var b = 0; b < cc.length; b++) {
        var ddx = walker.pos.x - cc[b].x, ddz = walker.pos.z - cc[b].z, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= cr * cr) continue;
        if (G.stopwork && G.stopwork.active) { c.v = 0; break; }   // 단속 순서를 밟는 동안에는 게임이 사람을 세운 자리다 — 옆을 지나던 이륜차가 닿으면 그 차가 선다(그 때문에 근무가 끝나 버렸다)
        if (c.v > 0.8) { addScore(C.SCORE.pedestrian, 'pedestrian'); hud.notice('차량에 치임 — 근무 종료. 하차 근무는 내 안전이 먼저다', 'bad', 5000); TG.audio.thump(1); buzz([220, 80, 220]); endShift('하차 중 차량 접촉'); return; }
        var dd2 = Math.sqrt(d2) || 0.01; walker.pos.x += ddx / dd2 * (cr - dd2); walker.pos.z += ddz / dd2 * (cr - dd2); walker.sync();
      }
    }
  }
  // ---------- 추격전 ----------
  // 「추격은 최후의 수단」을 몸으로 익히는 모드. 빨리 달리는 재미는 있지만 이기는 방법은 난폭 운전이 아니다.
  // 무전 전파 → 경광등 → 안전거리 50~70m 를 20초 지키면 대상이 포기한다. 어린이보호구역으로 도주하면 끊는 것이 정답이다.
  function startChase() {
    if (G.crew) G.crew.say('chase', 6, 90);
    if (G.metrics) G.metrics.ev('chase');
    chase = new TG.Chase(G); G.chase = chase;
    G.timeLeft = C.CHASE_SECONDS;
    player.setSiren(true); TG.audio.setSiren(true); hud.setSiren(true);
    chase.spawn();
    if (!chase.car) { hud.notice('대상 차량을 배치할 수 없었습니다 — 잠시 주행하면 다시 시도합니다', 'warn', 3000); chase.retry = 3; }
  }
  // 🚨 긴급 추적(v0.10.36 · 소유자 「너무 교육적 … 재미를 높여줘 · 모든 모드에서 상용게임 이상의 재미」):
  //  순찰 근무 도중 상황실이 **수배·절도·음주 도주차**를 알려 온다 — 추격전 모드의 규칙(무전·경광등·안전거리 · 보호구역이면 중단)을 그대로 쓴다.
  //  끝나도 근무는 계속된다. 맡은 일이 있거나 격자 도로가 아니면 기다린다. 한 근무에 두 번까지. 시각은 게임 설계값이다.
  function hotEvent(dt) {
    if (G.hotOff || G.drill || !(G.mode === 'patrol' || G.mode === 'open') || G.state !== 'play' || chase || (TG.mode && TG.mode.sim)) return;
    if (G.first && G.first.on && G.first.on()) return;
    if ((G.hotN || 0) >= 2) return;
    G.hotT = (G.hotT || 90) - dt; if (G.hotT > 0) return;
    var busyNow = (enforcement && enforcement.state !== 'idle') || G.afoot || (G.dispatch && G.dispatch.active) || (G.stopcam && G.stopcam.active && G.stopcam.active());
    var fr = city.frameAt(player.pos.x, player.pos.z, player.heading);
    if (busyNow || fr.kind !== 'grid' || player.speedKmh() < 8) { G.hotT = 4; return; }
    chase = new TG.Chase(G); G.chase = chase; chase.inPatrol = true;
    chase.spawn();
    if (!chase.car) { chase.dispose(); chase = null; G.chase = null; G.hotT = 6; return; }
    G.hotN = (G.hotN || 0) + 1; G.hotT = 150 + Math.random() * 60;
    if (G.cinema && G.cinema.stamp) G.cinema.stamp('🚨 긴급 추적', chase.kind.name, 'red');
    if (G.crew) G.crew.say('chase', 6, 90);
    if (G.metrics) G.metrics.ev('chase');
    if (TG.haptic) TG.haptic([30, 60, 30]);
  }
  function chaseUpdate(dt) {
    if (!chase) return;
    if (!chase.car && chase.retry > 0) { chase.retry -= dt; if (chase.retry <= 0) { chase.spawn(); chase.retry = chase.car ? 0 : 3; } }
    chase.update(dt);
    chase.panel(camera);                    // 🚨 거리·검거 게이지·화면 밖 화살표(상용 감각)
    // 패널이 이름·사유·거리·검거·칩을 모두 보이므로 **같은 말을 구간 줄과 목표 줄에 또 쓰지 않는다**(v0.9.84).
    // 세 군데가 같은 값을 말하면 화면이 시끄럽고, 좁은 폰에서는 그 줄들이 지도·단추와 겹친다.
    // 구간 줄은 도로 정보(시내 · 제한 50)로 돌려주고, 대상 줄은 대상을 아직 못 찾았을 때만 쓴다.
    var line = chase.line();
    if (line && chase.state !== 'follow') { hud.setSectionText(line); var se = el('section'); if (se) se.className = 'section walk ' + (line.indexOf('⚠') >= 0 ? 'stop' : 'go'); }
    hud.setTarget(chase.state === 'follow' && !chase.car ? '🚨 대상 확인 중' : null);
    if (chase.state === 'stopped' || chase.state === 'break' || chase.state === 'lost') {
      chase.endT = (chase.endT || 0) + dt;
      if (chase.endT > 4 && chase.inPatrol) {   // 🚨 긴급 추적은 근무 도중의 사건이다 — 끝나면 순찰로 돌아간다
        var res = chase.state, nm = chase.kind.name;
        if (res === 'stopped') { if (G.praise) G.praise.medal('hot_catch', '긴급 추적 검거', 60); }
        else if (res === 'break') { if (G.praise) G.praise.medal('hot_break', '추격 중단 판단', 40); }
        chase.dispose(); chase = null; G.chase = null; hud.setTarget(null);
        hud.notice(res === 'stopped' ? '🏆 긴급 추적 — 검거. 순찰을 이어 갑니다' : res === 'break' ? '🛑 추격 중단 — 무전·영상으로 인계했습니다. 순찰을 이어 갑니다' : '📡 대상 놓침 — 무전으로 인계했습니다. 순찰을 이어 갑니다', res === 'stopped' ? 'good' : 'info', 2600);
        player.setSiren(false); TG.audio.setSiren(false); hud.setSiren(false);
        return;
      }
      if (chase.endT > 4) endShift(chase.state === 'stopped' ? '대상 검거 — 원칙대로 따라갔습니다' : chase.state === 'break' ? '추격 중단 — 무전·영상으로 처리' : '대상 놓침 — 무전 전파로 인계');
    }
  }
  // ---------- 교차로 근무(하차 근무) ----------
  // 서울성모병원 사거리(서초경찰서 관내). 병원·터미널 통행이 몰려 교통관리가 특히 중요한 곳이다.
  // 순찰차를 갓길에 경광등을 켜고 세워 두고 내려서(하차 근무), 신호제어기 함체를 열어 자동 → 수동으로 바꾼다.
  //  1단계 신호기 수동 조작 — 정체가 심한 방향에 녹색을 더 준다. 버튼을 눌러도 즉시 바뀌지 않는다.
  //         교차로마다 고유의 최소 녹색 시간이 있고, 보행 신호 최소 시간은 어디서도 줄일 수 없다.
  //         그 시간을 채운 뒤 황색·전적색을 거쳐야 넘어간다 — 그래서 교차로 특성을 알고 미리 눌러야 한다.
  //  2단계 그래도 꼬리물기가 풀리지 않으면 진입이 많은 방향의 바깥 1개 차로를 임시 차단하고,
  //         꼬리 끊기 수신호로 진입을 끊어 교차로 안 공간을 확보한다(경찰관의 수신호는 신호기보다 우선한다 · 제5조).
  function startDuty() {
    var node = city.nodes[2][1];   // 서울성모병원 사거리(반포대로 × 사평대로) — 실제 병원이 이 구간 반포대로변에 있다
    junction = new TG.Junction(G); junction.node = node; G.junction = junction;
    var box = junction.placeBox(node, 1, 1);   // 남동쪽 모퉁이 보도
    // **하차 근무**: 접근로 100m 뒤에서 순찰차로 시작한다. 경광등을 켠 채 갓길까지 서행해 세우고 「하차」로 내린다.
    // 전에는 이미 내려 있는 상태로 시작해 근무의 앞부분이 통째로 없었다.
    player.teleport(node.x + city.laneOff('v', node.i, 0), node.z + city.halfH[node.j] + 100, Math.PI);
    player.setSiren(true); hud.setSiren(true);
    traffic.player = player; peds.player = player; peds.walker = null; traffic.parkedCar = null;
    C.TRAFFIC_MAX = BASE_TRAFFIC + 26;
    G.timeLeft = C.DUTY_SECONDS;
    walk = null; walker = null; G.walker = null;
    duty = { node: node, box: box, open: false, burstT: 6, waves: 0, why: '', uiT: 0, staged: false, hintCd: 0 };
    hud.setTarget('🚓 교차로까지 서행 → 갓길 정차 → 「하차」');
    hud.hint('경광등을 켠 채로 갓길에 세운 뒤 「하차」로 내린다 — 뒤차에 내가 보여야 한다');
    officerSay('서울성모병원 사거리 교통관리 나갑니다. 갓길에 정차하고 하차하겠습니다');
  }
  // 하차 근무에서 내린 뒤: 목표를 제어함으로 바꾸고 근무를 시작한다
  function dutyAfterExit() {
    if (!duty || !walker) return;
    walk.duty = true;
    peds.walker = walker;
    walker.setMarker({ x: duty.box.x, z: duty.box.z });
    hud.setTarget('🔧 신호제어기(제어함)로 — 3m 안에서 「제어함」 버튼');
    // hint 는 앞 안내 뒤 2.5초 동안 막힌다 — 하차 안내에 가려 「제어함으로」가 안 보였다(화면 점검)
    hud.hintNow('제어함을 열어 자동 → 수동으로 바꾼 뒤, 정체가 심한 방향에 녹색을 더 준다');
    officerSay('하차했습니다. 제어함을 열고 수동으로 전환하겠습니다');
  }
  // 조작판 열기·닫기: 제어함 3.2m 안에서만 열린다(순찰차 안에서는 조작할 수 없다 — 그래서 하차 근무다)
  function dutyOpen(on, why) {
    if (!duty || !walker) return false;   // 아직 차 안이다 — 내려야 제어함을 만질 수 있다
    if (on && junction.nearBox(walker.pos.x, walker.pos.z) > 3.2) { hud.notice('제어함에서 멉니다 — 함체 3m 안으로 걸어가세요', 'warn', 2200); return false; }
    duty.open = !!on; document.body.classList.toggle('dutyopen', duty.open);
    if (junction.setPanel) junction.setPanel(duty.open, signals.isManual(duty.node), false);   // 실물 조작문이 위로 젖혀 열린다
    if (on) { TG.audio.ui(); hud.hint('자동 → 수동으로 바꾸면 방향별 녹색을 요청할 수 있다'); dutyPanelDraw(); }
    else if (why) hud.notice(why, 'info', 2000);
    return duty.open;
  }
  // 조작판 갱신(0.25초마다): 방향별 대기 대수·꼬리물기·요청까지 남은 시간과 그 이유
  function dutyPanelDraw() {
    if (!duty || !duty.open) return;
    var node = duty.node, st = junction.stats(node), mi = signals.manualInfo(node), dirs = junction.dirsAvail(node), names = ['남행', '동행', '북행', '서행'];
    el('dutyName').textContent = city.nodeName(node);
    var tag = el('dutyTag'); tag.textContent = mi.manual ? '수동' : '자동'; tag.classList.toggle('man', mi.manual);
    el('dutyAuto').classList.toggle('on', !mi.manual); el('dutyMan').classList.toggle('on', mi.manual);
    var q = '';
    for (var k = 0; k < dirs.length; k++) { var d = dirs[k], e = st.q[d]; q += '<div class="qcell ' + (e.n >= 12 ? 'bad' : e.n >= 7 ? 'warn' : '') + '"><b>' + e.n + '</b>' + names[d] + ' ' + e.len + 'm</div>'; }
    q += '<div class="qcell ' + (st.grid ? 'bad' : '') + '"><b>' + st.grid + '</b>꼬리물기</div>';
    el('dutyQ').innerHTML = q;
    var wv = signals.waitFor(node, 'v'), wh = signals.waitFor(node, 'h');
    // ⏳ 요청한 녹색까지 막대(v0.10.58) — 보행 최소 시간·최소 녹색·황색을 채우는 동안 채워진다
    var pg = el('dutyProg');
    if (pg) {
      var rq = duty.req, done = !rq || !mi.manual || mi.axis === rq.axis;
      if (done) { pg.className = 'dprog'; if (rq && mi.axis === rq.axis) duty.req = null; }
      else { var left = (rq.axis === 'v' ? wv : wh).wait, k = TG.clamp(1 - left / rq.total, 0, 1);
        pg.className = 'dprog on'; pg.querySelector('i').style.width = (k * 100).toFixed(0) + '%';
        pg.querySelector('span').textContent = '⏳ ' + (rq.axis === 'v' ? '남북' : '동서') + ' 녹색까지 ' + Math.ceil(left) + '초 — ' + (rq.why || '보행자 최소 녹색 보장') + ' (보행 신호 시간은 줄일 수 없다)'; }
    }
    el('dutyNS').textContent = '↕ 남북 녹색' + (mi.axis === 'v' ? ' (지금)' : ' ' + Math.ceil(wv.wait) + '초');
    el('dutyEW').textContent = '↔ 동서 녹색' + (mi.axis === 'h' ? ' (지금)' : ' ' + Math.ceil(wh.wait) + '초');
    el('dutyNS').disabled = !mi.manual || mi.axis === 'v'; el('dutyEW').disabled = !mi.manual || mi.axis === 'h';
    el('dutyLane').textContent = junction.closed.length ? '🚧 차단 해제' : '🚧 바깥 차로 차단';
    el('dutyLane').classList.toggle('on', junction.closed.length > 0);
    el('dutyHand').classList.toggle('on', !!junction.hand);
    el('dutyPed').textContent = Math.round(mi.pedMin);
    el('dutyWhy').textContent = duty.why || (!mi.manual ? '자동 운영 중 — 「수동 조작」으로 바꿔야 신호를 조절할 수 있습니다'
      : mi.holding ? '녹색 유지 중 — 다음 방향을 요청하면 최소 시간을 채운 뒤 바뀝니다'
      : '현재 녹색 경과 ' + Math.round(mi.elapsed) + '초 / 이 교차로 최소 ' + Math.round(Math.max(mi.minGreen, mi.pedMin + 2)) + '초');
  }
  // 녹색 요청(1단계). 즉시 바뀌지 않는다 — 남은 시간과 그 이유를 알려 준다.
  function dutyRequest(axis) {
    var r = signals.request(duty.node, axis);
    if (!r.ok) { duty.why = '✖ ' + r.why; hud.notice(r.why, 'warn', 2200); TG.audio.bad(); return; }
    duty.why = '요청 접수 — ' + Math.ceil(r.wait) + '초 뒤 ' + (axis === 'v' ? '남북' : '동서') + ' 녹색 (' + r.why + ')';
    duty.req = { axis: axis, total: Math.max(0.5, r.wait), why: r.why };
    hud.notice('🔧 ' + (axis === 'v' ? '남북' : '동서') + ' 녹색 요청 — ' + Math.ceil(r.wait) + '초 뒤 전환 (' + r.why + ')', 'info', 3000); TG.audio.ui();
    hud.hint('보행 신호 시간은 줄일 수 없다 — 미리 눌러 두는 것이 이 근무의 요령');
  }
  // 2단계: 진입이 많은 방향의 바깥 1개 차로를 라바콘으로 임시 차단
  function dutyLane() {
    if (junction.closed.length) { junction.openLanes(); hud.notice('🚧 차로 차단 해제 — 정상 통행', 'info', 2200); duty.why = ''; TG.audio.ui(); return; }
    var st = junction.stats(duty.node);
    if (Math.hypot(walker.pos.x - duty.node.x, walker.pos.z - duty.node.z) > 30) { hud.notice('라바콘은 현장에 나가서 놓습니다 — 교차로 쪽으로 이동하세요', 'warn', 2400); return; }
    if (!signals.isManual(duty.node)) hud.hint('2단계는 1단계(신호기 수동 조작)로 안 될 때 — 순서를 지킨다');
    var r = junction.closeLane(duty.node, st.worst);
    if (!r.ok) { hud.notice(r.why, 'warn', 2200); return; }
    duty.staged = true;
    hud.notice('🚧 ' + r.name + ' 임시 차단 — 진입량을 줄여 교차로 안 공간을 확보합니다', 'alert', 3600); TG.audio.ui();
  }
  // 2단계: 꼬리 끊기 수신호. 마주 보는(진입해 오는) 접근로를 끊는다 — 수신호는 신호기보다 우선한다(제5조)
  function dutyHand() {
    if (junction.hand) { junction.setHand(null, 0, false); walker.gesture = null; hud.notice('✋ 수신호 해제 — 신호기 표시를 따릅니다', 'info', 2000); return; }
    var f = walker.forward(), dirs = junction.dirsAvail(duty.node), best = null, bs = -9;
    for (var k = 0; k < dirs.length; k++) { var d = dirs[k], v = TG.DIR_VEC[d], s = -(v[0] * f[0] + v[1] * f[1]); if (s > bs) { bs = s; best = d; } }   // 다가오는 차를 마주 본다
    if (best === null) return;
    if (Math.hypot(walker.pos.x - duty.node.x, walker.pos.z - duty.node.z) > 26) { hud.notice('교차로 가까이에서 수신호를 합니다 — 운전자가 보이는 위치로', 'warn', 2400); return; }
    junction.setHand(duty.node, best, true); walker.raiseHand(3);
    duty.staged = true;
    hud.notice('✋ 꼬리 끊기 — ' + junction.dirName(best) + ' 진입 정지 (수신호가 신호기보다 우선 · 제5조)', 'alert', 3600); TG.audio.ui();
    TG.audio.say('정지하세요. 교차로 안이 막혔습니다', { kind: 'officer', queue: true });
  }
  // 교차로 근무 진행: 상황(통행량 몰림) 발생 · 제어함 거리 · 차량 접촉 · 상태 줄
  function dutyRules(dt) {
    var node = duty.node;
    junction.update(dt);
    duty.uiT -= dt; if (duty.uiT <= 0) { duty.uiT = 0.25; dutyPanelDraw(); if (junction.setPanel) junction.setPanel(duty.open, signals.isManual(node), !!signals.manualInfo(node).req); }
    if (junction.boxAnim) junction.boxAnim(dt);
    duty.hintCd -= dt;
    // 통행량이 몰리는 상황을 주기적으로 만든다(병원·터미널 방향 신호 대기 행렬)
    duty.burstT -= dt;
    if (duty.burstT <= 0) {
      var dirs = junction.dirsAvail(node), pick = dirs[Math.floor(Math.random() * dirs.length)], made = junction.burst(node, pick, 10);
      duty.burstT = 20 + Math.random() * 10;
      if (made) { duty.waves++; hud.notice('🚗 ' + junction.dirName(pick) + ' 통행량 증가 — 대기 행렬이 늘어납니다', 'warn', 2800); }
    }
    // 제어함 거리 표시
    var nd = junction.nearBox(walker.pos.x, walker.pos.z), b = el('btnBox');
    if (b) { b.classList.toggle('near', nd < 3.2 && !duty.open); b.classList.toggle('off', nd >= 3.2); }
    if (duty.open && nd > 4.4) dutyOpen(false, '제어함에서 멀어져 조작판을 닫았습니다');
    if (!duty.open) hud.setTarget(nd < 3.2 ? '🔧 「제어함」 버튼으로 조작판을 엽니다' : '🔧 신호제어기까지 ' + Math.round(nd) + 'm');
    else hud.setTarget('🔧 조작판 열림 — ' + city.nodeName(node));
    var st = junction.last;
    if (st && st.grid > 0 && !signals.isManual(node) && duty.hintCd <= 0) { duty.hintCd = 12; hud.hint('1단계 — 제어함을 열어 수동으로 바꾸고, 막힌 방향에 녹색을 더 준다'); }
    else if (st && st.grid > 2 && signals.isManual(node) && !duty.staged && duty.hintCd <= 0) { duty.hintCd = 12; hud.hint('2단계 — 진입이 많은 방향의 바깥 차로를 막고 ✋ 꼬리 끊기로 공간을 확보한다'); }
    hud.setSectionText(junction.line());
    var secEl = el('section'); if (secEl) secEl.className = 'section walk ' + (st && st.grid ? 'stop' : '');
    // 차량 접촉: 도로 위에서 근무하는 만큼 가장 큰 위험이다
    walk.hitCd -= dt;
    for (var k2 = 0; k2 < traffic.cars.length; k2++) {
      var c = traffic.cars[k2]; if (Math.abs(c.pos.x - walker.pos.x) > 8 || Math.abs(c.pos.z - walker.pos.z) > 8) continue;
      var cc = circlesOf(c, c.len, c.wid), cr = c.wid * 0.55 + walker.radius;
      for (var i2 = 0; i2 < cc.length; i2++) {
        var ddx = walker.pos.x - cc[i2].x, ddz = walker.pos.z - cc[i2].z, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= cr * cr) continue;
        if (c.v > 0.8) { addScore(C.SCORE.pedestrian, 'pedestrian'); hud.notice('차량에 치임 — 근무 종료. 도로 위에서는 안전한 수신호 위치를 먼저 확보한다', 'bad', 5000); TG.audio.thump(1); buzz([220, 80, 220]); endShift('차량 접촉 — 교차로 근무는 내 안전이 먼저'); return; }
        var dd2 = Math.sqrt(d2) || 0.01; walker.pos.x += ddx / dd2 * (cr - dd2); walker.pos.z += ddz / dd2 * (cr - dd2); walker.sync();
      }
    }
  }
  // 어린이 교실: 「👀 본다」 단계에서 좌우로 자전거·오토바이가 휙 지나간다.
  // 왜 좌우를 봐야 하는지 말로 하지 않고 보여 준다(소유자 지시). 한 번 건널 때 한 번만.
  function kidZip(node, d) {
    var rd = city.roadOf(node, d), axis = rd.axis, lanes = city.lanesOf(axis, rd.idx);
    var made = 0;
    for (var k = 0; k < 2; k++) {
      var dir = k === 0 ? d : (d + 2) % 4;                     // 양쪽에서 하나씩(좌우를 다 봐야 한다)
      var up = city.nodeFrom(node, (dir + 2) % 4); if (!up) continue;
      var f = TG.DIR_VEC[dir], r = [-f[1], f[0]], lane = lanes - 1;   // 가장 바깥 차로(연석 쪽)
      var back = city.stopDist(node, dir) + 15 + k * 5, lo = city.laneOff(axis, rd.idx, lane);
      var x = node.x - f[0] * back + r[0] * lo, z = node.z - f[1] * back + r[1] * lo;
      var c = traffic.spawn({ at: { x: x, z: z, d: dir, node: up }, v: 8.5, cruise: 9.5, straight: true, violator: false, laneIdx: lane, type: k ? 'moto' : 'bike' });
      if (c) { c.zip = true; c.crossRider = false; c.edgeRider = false; made++; }
    }
    if (made) { walk.zipT = 0; walk.zipDone = false; }
    return made;
  }
  // 지나갈 때 소리와 안내를 한 번 준다
  function kidZipWatch(dt) {
    if (!walk || !walker) return;
    walk.zipCd = (walk.zipCd || 0) - dt;
    if (walk.zipDone !== false) return;
    walk.zipT = (walk.zipT || 0) + dt;
    for (var i = 0; i < traffic.cars.length; i++) {
      var c = traffic.cars[i]; if (!c.zip) continue;
      var d = Math.hypot(c.pos.x - walker.pos.x, c.pos.z - walker.pos.z);
      if (d < 9.5 && c.v > 2.5) {
        walk.zipDone = true; TG.audio.whoosh();
        if (G.kidCourse) G.kidCourse.note(c.isMoto ? 'pm' : 'bike');   // 어린이 교실 ④⑤「자전거·킥보드」
        hud.notice('🚲 지금 ' + (c.isMoto ? '오토바이' : '자전거') + '가 휙 지나갔어요! 그래서 좌우를 보는 거예요', 'warn', 4200);
        kidVoice('왼쪽, 오른쪽을 꼭 봐요. 자전거도 오토바이도 지나가요', true);
        break;
      }
    }
    if (walk.zipT > 12) walk.zipDone = true;
  }
  // 어린이가 건널 때 다른 행인도 함께 건넌다(혼자 건너는 그림은 어색하다 — 소유자 지시)
  function kidCompanions(node, d) {
    if (!peds || !peds.spawn) return 0;
    var rd = city.roadOf(node, d), axis = rd.axis, made = 0;
    for (var k = 0; k < 3; k++) {
      // 아이와 겹치지 않게 인도 위로 벌려 세운다(한 명은 길 건너편에서 마주 건너온다)
      var side = k === 0 ? 1 : -1, along = city.crossFar(node, d) + (k === 0 ? -city.crossHalf(node, d) * 2 - 6 : 7 + k * 5);
      var f = TG.DIR_VEC[d], r = [-f[1], f[0]];
      var px = node.x - f[0] * along + r[0] * side * city.sideOff(axis, rd.idx);
      var pz = node.z - f[1] * along + r[1] * side * city.sideOff(axis, rd.idx);
      var p = peds.spawn({ at: { x: px, z: pz, axis: axis, idx: rd.idx, coord: axis === 'v' ? city.xs[rd.idx] : city.zs[rd.idx], side: side, d: d }, jaywalker: false });
      if (p) { p.companion = true; made++; }
    }
    return made;
  }
  // 어린이 교실: 쉬운 말로 음성 안내(앰프와 같은 speechSynthesis, 없으면 차임). 너무 자주 말하지 않는다
  // 목소리: 어린이 교실의 안내는 따뜻한 선생님(경찰관) 목소리, 아이의 대답은 높은 목소리. 같은 뜻의 말을 여러 개 두고 돌려 쓴다(같은 말 반복 방지).
  var LINES = {
    stop: ['횡단보도예요. 먼저 멈춰요', '잠깐, 여기서 멈추자', '횡단보도 앞에서는 딱 멈추는 거예요'],
    hand: ['손을 번쩍 들어요', '자, 손을 높이 들어 볼까요?', '운전자가 잘 보이게 손을 들어요'],
    look: ['왼쪽, 오른쪽 살펴요', '차가 오는지 좌우를 봐요', '천천히 좌우를 살펴 볼까요?'],   // 어린이 4단계의 두 번째: 멈춘 뒤 좌우를 본다
    wait: ['빨간불. 초록불이 될 때까지 기다려요', '아직 빨간불이에요. 조금만 기다리자', '빨간불엔 기다리는 거예요'],
    go: ['초록불! 좌우를 보고 건너요', '초록불이에요. 왼쪽, 오른쪽 보고 건너요', '지금 건너요. 뛰지 말고 걸어요'],
    red: ['빨간불이에요! 멈춰요. 초록불을 기다려요', '앗, 빨간불! 여기서 멈추자'],
    green: ['초록불! 손을 들고 좌우를 보면서 건너요', '초록불이에요. 손 들고, 살피고, 건너요'],
    road: ['차도는 위험해요! 횡단보도로 가요', '거긴 차가 다니는 길이에요. 횡단보도로 돌아가요'],
    good3: ['참 잘했어요. 별 세 개예요', '멈추고, 보고, 손 들고, 걸었어요. 잘했어요'],   // 소유자: 없는 말을 만들지 않는다 — 실제 쓰는 말투만
    good2: ['잘했어요! 다음엔 한 가지만 더 챙겨요'],
    good1: ['건넜어요. 다음엔 멈추고 손을 들어요'],
    kidOk: ['네!', '알겠어요!', '손 들었어요!', '초록불이다!'],
    norun: ['뛰지 말고 걸어요', '횡단보도에서는 걷는 거예요', '천천히 걸어도 돼요. 뛰지 않아요'],
    blink: ['초록불이 깜빡여요. 지금은 건너지 않아요', '깜빡이면 기다려요. 다음 초록불에 건너요', '급해도 뛰어가지 않아요. 다음 신호를 기다려요'],
    back: ['신호를 기다릴 땐 한 발 뒤로 물러서요', '차에서 한 발 떨어져서 기다리자', '조금만 뒤로 물러서요. 차가 가까워요'],
    phone: ['걸을 때는 스마트폰도 이어폰도 안 돼요', '길에서는 휴대폰을 주머니에 넣어요. 소리도 들어야 해요'],
    play: ['길가에서 공놀이도 장난도 안 돼요', '주차한 차 옆에서 놀면 운전자가 우리를 못 봐요', '갑자기 도로로 뛰어 나가지 않아요'],
    carStop: ['차가 아직 멈추지 않았어요. 기다려요', '차가 완전히 멈췄는지 보고 건너요'],
    umbrella: ['비 오는 날에는 투명 우산을 써요. 우산을 내리면 앞이 안 보여요', '우산을 조금 올려서 앞을 봐요'],
  };
  var lastLine = {};
  function pickLine(key) { var arr = LINES[key] || [key], i = Math.floor(Math.random() * arr.length); if (arr.length > 1 && i === lastLine[key]) i = (i + 1) % arr.length; lastLine[key] = i; return arr[i]; }
  function kidVoice(text, force) { if (!walk) return; if (!force && walk.voiceCd > 0) return; walk.voiceCd = 3.5; TG.audio.resume(); TG.audio.say(pickLine(text), { kind: 'narrator', queue: !force }); }
  function kidSay(key) { if (!walk || !walker || !walker.kid) return; TG.audio.say(pickLine(key), { kind: 'kid', queue: true }); }
  // 말은 세 가지로 구분한다(소유자: 「속으로 말하는 것인지 앰프로 말하는 것인지 구분이 필요해」).
  //   💭 속말 = 근무자 혼잣말·판단(자기만 듣는다)   📢 앰프 = 확성기로 밖에 알린다   📡 무전 = 상황실·인접 순찰차
  // 확성기 호칭: 실제 방송에서 쓰는 말만 쓴다(없는 말을 만들지 않는다)
  function addressOf(sel) {
    if (!sel) return '앞 차량';
    if (sel.kind === 'ped') return '보행자';
    var c = sel.car;
    if (!c) return '앞 차량';
    if (c.isPM) return '킥보드';
    if (c.isBike) return '자전거';
    if (c.isMoto) return '이륜차';
    if (c.isBus) return '앞 버스';
    if (c.type === 'truck') return '앞 화물차';
    return '앞 차량';
  }
  function officerSay(text) { TG.audio.resume(); TG.audio.say(text, { kind: 'officer', queue: true }); hud.hint('💭 ' + text); }
  function paSay(text, quiet) { TG.audio.resume(); TG.audio.alert(); TG.audio.pa(text); if (!quiet) hud.notice('📢 ' + text, 'info', 2200); }   // 📏 v0.10.15 — quiet: 앞 안내문에 이미 같은 말이 들어 있으면 자막을 따로 띄우지 않는다
  G.officerSay = officerSay; G.paSay = paSay;
  // 어린이 교실 단계 표시: 0 멈춰요 · 1 손 들어요 · 2 초록불 기다려요 · 3 건너요 · -1 보도로 걸어요
  // 어린이 횡단 4단계 — 한국도로교통공단 「서다 · 보다 · 걷다」 낱말로: 🛑 서다(한 발 뒤로) → 👀 보다(3초 좌우) → ✋ 손 들기 → 🚶 걷다(뛰지 않기).
  // 자전거·PM 은 이 4단계가 아니다 — 내려서 끌고 걸어야 보행자가 된다(제13조의2 제6항, traffic.js).
  function kidStep(i, label) {
    if (walk.step === i && !label) return; walk.step = i;
    var chips = document.querySelectorAll('#kidSteps .chip'); for (var k = 0; k < chips.length; k++) chips[k].classList.toggle('on', k === i);
    var lbl = document.getElementById('kidNow'); if (lbl) lbl.textContent = label || (i < 0 ? '보도로 걸어요 🚶' : ['🛑 서다 — 한 발 뒤로', '👀 보다 — 좌우를 살펴요', '✋ 손을 들어요', '🚶 걷다 — 뛰지 않고 건너요'][i]);
  }
  function walkGuide() {
    if (G.mode === 'duty' || (walk && walk.afoot)) return;   // 교차로 근무·하차 근무는 목적지 안내를 쓰지 않는다
    if (G.selected) return;   // 선택 이름표가 떠 있으면 안내를 덮지 않는다
    if (!walk) return;
    var d = walk.dests[walk.idx];
    if (!d) { hud.setTarget('🎯 목적지 ' + walk.arrived + '/' + walk.dests.length + ' 모두 도착'); return; }
    var dx = d.x - walker.pos.x, dz = d.z - walker.pos.z, dist = Math.hypot(dx, dz), rel = TG.wrapAngle(Math.atan2(dx, dz) - walker.heading);
    var arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'], ai = ((Math.round(rel / (Math.PI / 4)) % 8) + 8) % 8;
    hud.setTarget('🎯 ' + (walk.idx + 1) + '/' + walk.dests.length + ' ' + arrows[ai] + ' ' + Math.round(dist) + 'm · ' + d.name);
  }
  function lawLine(id, fallback) {
    var v = G.laws && G.laws.violations ? G.laws.violations.filter(function (x) { return x.id === id; })[0] : null;
    return v ? (v.article ? '도로교통법 ' + v.article : '') + (v.verified === false ? ' (확인 중)' : '') : fallback || '';
  }
  // 보행 규칙 + 목적지 + 차량 접촉. 횡단보도는 진입 순간의 보행 신호로 판정한다(녹색에 들어섰으면 끝나기 전에 못 건너도 위반 아님).
  // 🚗 건널 횡단보도로 **아직 달려오는 차**가 있는가(어린이 교실의 「초록불이라도 자동차가 완전히 멈추었는지 확인 후 건너기」).
  // 축·차로를 따지지 않는다 — 횡단보도로 향해 움직이는 차면 그것이 곧 가르칠 거리다.
  function movingCarNear(node, d, m) {
    if (!node || d === null || d === undefined || !traffic) return null;
    var f = TG.DIR_VEC[d], mid = city.crossNear(node, d) + 1.75;
    var cx = node.x + f[0] * mid, cz = node.z + f[1] * mid;
    for (var i = 0; i < traffic.cars.length; i++) {
      var c = traffic.cars[i];
      if (!c || c.v < 0.8) continue;
      var dx = cx - c.pos.x, dz = cz - c.pos.z, dist = Math.hypot(dx, dz);
      if (dist > m) continue;
      var cf = [Math.sin(c.heading), Math.cos(c.heading)];
      if (dx * cf[0] + dz * cf[1] < 0) continue;            // 횡단보도를 이미 지나쳐 멀어지는 차는 뺀다
      return { car: c, dist: dist, v: c.v };
    }
    return null;
  }

  function walkRules(dt) {
    var p = TG.walkerPlace(city, signals, walker.pos.x, walker.pos.z), sec = '', kid = walker.kid;
    walk.hintCd -= dt; walk.voiceCd -= dt;
    // **어린이는 횡단보도를 건너기 전에 늘 인도 위에 있어야 한다**(소유자 지시).
    // 교실은 보여 주는 자리다 — 아이가 차도로 걸어 들어가는 장면 자체가 나오면 안 된다.
    // 그래서 어린이 교실에서만 연석에서 막는다: 갈 수 있는 곳은 ① 보도·도로 밖 ② 보행 녹색인 횡단보도
    // ③ **이미 건너던 횡단보도**(다 건너기 전에 신호가 바뀌어도 갇히면 안 된다).
    // 도보 근무(walk)는 그대로 둔다 — 어른은 무단횡단을 할 수 있고 그것이 위반으로 기록되는 것이 배움이다.
    var totFree = !!(G.mode === 'tot' && G.tot && G.tot.freeControl && G.tot.freeControl());
    if (kid && !totFree) {                                  // 🎮 해보기 마당에서는 막지 않는다 — 그 대신 아찔한 순간을 보여 주고 되돌린다
      walk.curbCd = (walk.curbCd || 0) - dt;
      var crossing = walk.cross && p.node && walk.cross.node === p.node && walk.cross.d === p.d;
      var okHere = p.where === 'sidewalk' || p.where === 'off' || (p.where === 'crosswalk' && (p.walk || crossing));
      if (okHere) walk.safe = { x: walker.pos.x, z: walker.pos.z };
      else if (walk.safe) {
        walker.pos.x = walk.safe.x; walker.pos.z = walk.safe.z; walker.v = 0; walker.sync();
        if (walk.curbCd <= 0) {
          walk.curbCd = 2.6;
          if (p.where === 'crosswalk' && G.sigAlert) G.sigAlert('ped');   // 🔴 적색 횡단보도로 들어서려 했다 — 내 앞 신호를 크게
          hud.notice(p.where === 'crosswalk' ? '🔴 빨간불이에요 — 인도에서 기다려요' : '🚸 차도로 내려가지 않아요 — 인도로 걸어요', 'warn', 2400);
          kidVoice(p.where === 'crosswalk' ? 'red' : 'road', true);
        }
        p = TG.walkerPlace(city, signals, walker.pos.x, walker.pos.z);
      }
    }
    if (p.where === 'crosswalk') {
      if (!walk.cross || walk.cross.node !== p.node || walk.cross.d !== p.d) {
        walk.cross = { node: p.node, d: p.d, legal: p.walk, x0: walker.pos.x, z0: walker.pos.z, stopped: walk.stopT > 1.0, hand: walker.hand > 0, carOk: !(walk.carMoving > 0) };   // carOk = 들어서기 직전에 달려오는 차가 없었다
        var blinkIn = p.walk && !!p.flash;                            // 녹색 점멸에 들어섰다(점멸은 횡단 거리에 비례해 길다 — v0.9.48)
        walk.cross.blink = blinkIn;
        if (kid) {
          if (!p.walk) { kidVoice('red', true); if (G.sigAlert) G.sigAlert('ped'); hud.notice('🔴 빨간불이에요! 초록불을 기다려요', 'bad', 2600); }
          else if (blinkIn) { kidVoice('blink', true); hud.notice('🟡 초록불이 깜빡여요! 지금 들어가면 위험해요 — 다음 초록불을 기다려요', 'warn', 3400); TG.audio.bad(); }
          else { kidVoice('green', true); if (walk.blinkWaited) { walk.blinkWaited = false; addScore(10, null); hud.notice('👏 깜빡일 때 기다렸다가 건넜어요 — 아주 잘했어요 (+10)', 'good', 3000); TG.audio.jingle(2); } }
        }
        else if (!p.walk) { if (G.sigAlert) G.sigAlert('ped'); penalize('walkRed', '신호위반 보행 — 적색 보행 신호에 횡단보도 진입', '보행 신호(녹색 걷는 사람)를 기다린다 · ' + lawLine('jaywalk-red', '도로교통법 제5조')); }
        else if (blinkIn) penalize('walkBlink', '녹색 점멸에 횡단 시작', '녹색 점멸에는 횡단을 시작할 수 없다 — 다음 신호를 기다린다(시행규칙 별표2)');
        else hud.hint('보행 신호 — 좌우를 살피고 횡단보도 안으로 건넌다 (남은 ' + Math.ceil(p.remain) + '초)');
      }
      walk.jay = false; walk.stopT = 0;
      if (kid && G.kidCourse) G.kidCourse.note('road');   // 횡단보도 위는 「보도로 걷기」로 세지 않는다
      // **아직 건너는 중이면 초록불을 붙잡는다.** 다 건너기 전에 꺼지면 뛰라는 말이 된다(소유자 신고).
      if (p.node && signals.holdPed) signals.holdPed(p.node, p.crossAxis);
      sec = (p.walk ? '🟢 보행 신호 ' + Math.ceil(p.remain) + '초' : '🔴 보행 신호 대기 ' + Math.ceil(p.remain) + '초') + ' · ' + (p.crossAxis === 'v' ? city.roadNamesV[p.node.i] : city.hName(p.node.j, walker.pos.x)) + ' 횡단 중';
      if (kid) { kidStep(3);
        // 어린이는 횡단보도 위에서 **끝까지** 손을 든 채로 건넌다(소유자 지시). 보도에서 든 손도 그대로 이어진다.
        walker.hand = Math.max(walker.hand, 1.5); walk.handHeld = true;
        if (walker.running && walker.v > 2.2 && walk.cross) { walk.cross.ran = true; if (walk.voiceCd <= 0) { kidVoice('norun', true); hud.notice('🏃 뛰지 말고 걸어요!', 'warn', 1800); } } }
      if (p.walk && p.remain < 3 && walk.hintCd <= 0) {
        var ex = signals.extendInfo ? signals.extendInfo(p.node) : null;
        // 연장이 걸려 있으면 「뛰라」고 하지 않는다 — 기다려 주고 있다고 알려 준다
        if (ex && ex.used > 0.3) hud.hintNow(kid ? '🟢 다 건널 때까지 기다려 줘요 — 뛰지 말고 걸어요' : '보행 시간 연장 중 — 끝까지 걸어서 건넌다');
        else hud.hintNow(kid ? '초록불이 곧 꺼져요 — 서두르지 말고 걸어요' : '보행 신호 곧 종료 — 서두르되 뛰지 않는다');
        walk.hintCd = 3;
      }
    } else if (p.where === 'road' || p.where === 'box') {
      if (!walk.jay) { walk.jay = true; walk.cross = null; if (kid) { kidVoice('road', true); hud.notice('⚠ 차도는 위험해요! 횡단보도로 건너요', 'bad', 2600); TG.audio.bad(); } else penalize('jaywalk', '무단횡단 — 횡단보도 밖 차도 진입', '차도는 횡단보도로만 건넌다 · ' + lawLine('jaywalk', '도로교통법 제10조')); }
      sec = '⚠ 차도 위 — 횡단보도로'; walk.stopT = 0; if (kid) kidStep(-1);
      if (kid && G.kidCourse) G.kidCourse.note('road');
    } else {
      walk.jay = false;
      if (walk.cross) {
        var moved = Math.hypot(walker.pos.x - walk.cross.x0, walker.pos.z - walk.cross.z0), rd = city.roadOf(walk.cross.node, walk.cross.d), half = city.halfOf(rd.axis, rd.idx);
        if (moved > half * 1.2 && walk.cross.legal) {
          // 👶 영아 교실은 **점수·별이 없다**(소유자 지시) — 칭찬·하트는 tot 모듈의 crossDone 이 맡는다.
          //    v0.9.81 전까지는 아이가 차도를 제대로 건너지 않아 이 갈래가 터지지 않았다 — 진짜로 건너게 되면서 드러났다.
          if (G.mode === 'tot') { walk.cross = null; }
          else if (kid) {
            // 별 3개 = 멈춤 + 초록불 + 걷기(뛰지 않음). 손 들기는 **꼭 해야 하는 것이 아니다**(소유자 지시) — 하면 칭찬과 작은 점수만.
            // 별 = 초록불(이 분기 자체) + 멈춤 + 걷기. 깜빡일 때 들어섰으면 하나 뺀다.
            var st = TG.clamp(1 + (walk.cross.stopped ? 1 : 0) + (walk.cross.ran ? 0 : 1) + (walk.cross.carOk === false ? -1 : 0) - (walk.cross.blink ? 1 : 0), 1, 3);
            walk.stars += st; walk.crossings++; addScore(st * 10, null);
            if (walk.cross.hand) { walk.handCross = (walk.handCross || 0) + 1; addScore(5, null); }
            G.kidCrossQ = st;
            if (G.kidCourse) G.kidCourse.note('crossed');   // 어린이 교실 ②「건널 자리」
            if (G.classLv) G.classLv.award('kid', 'cross', st);   // 🏫 더 잘 건너면 기록이 오른다(⭐3 은 리더 단계 조건)
            // 🎖 칭찬·콤보·등업 — 잘 건널 때마다 재치 있는 한마디와 경험치가 붙는다(소유자: 「게임의 재미」)
            if (G.praise) G.praise.cheer(walk.cross.carOk === false ? 'cross' : 'carstop', 18 + st * 8, { feed: '안전 횡단 ⭐' + st });
            // 👁 차가 아직 오는데 들어섰다면 — **두 시점으로 되돌려 본다**(소유자 2026-09-16 「아이 시점과 운전자 시점으로」).
            // 사고는 나지 않았다. 「그때 서로 어떻게 보였는지」만 보여 준다.
            if (walk.cross.carOk === false && G.replay && walk.carObj && traffic.cars.indexOf(walk.carObj) >= 0) {
              G.replay.blindSpot({ x: walk.cross.x0, y: walker.y || 0, z: walk.cross.z0 }, walk.carObj, {
                eye: 1.0,
                childTtl: '내 눈에는 「멈추겠지」였다',
                childSub: '초록불이어도 차가 완전히 멈췄는지 보고 건너요',
                childSay: '초록불이어도 차가 완전히 멈췄는지 봐야 해요',
                driverTtl: '운전자 눈에는 아이가 갑자기 보인다',
                driverSub: '차는 바로 멈추지 않는다 — 브레이크를 밟아도 한참 더 간다',
                driverSay: '운전자 눈에는 아이가 갑자기 보여요. 차는 바로 멈추지 않아요'
              });
            }
            walk.carObj = null;
            hud.burst('⭐', st * 4); TG.audio.jingle(st); walk.smileT = 4; walk.waveT = 3.5;
            if (st >= 3) { G.slowmo = 0.8; G.punch = 0.7; hud.burst('🎉', 4); if (vfx) vfx.puff(walker.pos.x, 1.2, walker.pos.z, 0, 1.2, 0, 1.1, 1.4); }   // 별 셋 = 오늘의 자랑거리
            hud.notice('⭐'.repeat(st) + ' 잘 건넜어요! (멈춘다 ' + (walk.cross.stopped ? '✓' : '✗') + ' · 본다 ✓ · 손을 든다 ' + (walk.cross.hand ? '✓' : '✗') + ' · 걷는다 ' + (walk.cross.ran ? '✗' : '✓') + ' · 차 멈춤 ' + (walk.cross.carOk === false ? '✗' : '✓') + ') 별 ' + walk.stars + '개', 'good', 3600); TG.audio.good();
            kidVoice(st === 3 ? 'good3' : st === 2 ? 'good2' : 'good1', true);
          } else { addScore(C.SCORE.safeCross, null); walk.crossings++; hud.notice('안전 횡단 (+' + C.SCORE.safeCross + ')', 'good', 2000); TG.audio.good(); }
        }
        walk.cross = null;
      }
      // 가장 가까운 횡단보도(30m 안)의 보행 신호를 미리 보여 준다 — **바라보는 쪽** 횡단보도를 먼저 고른다(모퉁이에서는 두 횡단보도가 같은 거리다)
      var i = city.nearestIdx(city.xs, walker.pos.x), j = city.nearestIdx(city.zs, walker.pos.z), node = city.nodes[i][j], best = null, bd = 30, bs = 1e9;
      var wf = [Math.sin(walker.heading), Math.cos(walker.heading)];
      for (var d = 0; d < 4; d++) {
        var f = TG.DIR_VEC[d], rk = [-f[1], f[0]], dxk = walker.pos.x - node.x, dzk = walker.pos.z - node.z, alk = dxk * f[0] + dzk * f[1], lak = dxk * rk[0] + dzk * rk[1], rdk = city.roadOf(node, d), hk = city.halfOf(rdk.axis, rdk.idx);
        var dd = Math.hypot(alk + city.crossNear(node, d) + 1.75, Math.max(0, Math.abs(lak) - hk));   // 횡단보도 띠(도로 폭 전체)까지의 거리 — 보도 위 사람 기준
        if (dd >= 30) continue;
        var ccx = node.x - f[0] * (city.crossNear(node, d) + 1.75) - walker.pos.x, ccz = node.z - f[1] * (city.crossNear(node, d) + 1.75) - walker.pos.z, cl = Math.hypot(ccx, ccz) || 1;
        var score = dd - 12 * Math.max(0, (ccx * wf[0] + ccz * wf[1]) / cl);
        if (score < bs) { bs = score; best = d; bd = dd; }
      }
      pedSigHud(best !== null ? node : null, best, p);
      poleFade(dt, true);
      if (best !== null) { var ax = city.roadOf(node, best).axis, w = signals.pedWalk(node, ax), rem = signals.pedRemain(node, ax); sec = (w ? (signals.pedFlash(node, ax) ? '🟡 앞 횡단보도 점멸 ' : '🟢 앞 횡단보도 보행 ') + Math.ceil(rem) + '초' : '🔴 앞 횡단보도 대기 ' + Math.ceil(rem) + '초') + ' · ' + (ax === 'v' ? city.roadNamesV[node.i] : city.hName(node.j, walker.pos.x)); }
      else sec = p.where === 'sidewalk' ? '🚶 보도 · ' + city.nodeName(node).replace(' 교차로', '') + ' 부근' : '🚶 도로 밖';
      // 어린이 교실 ①「걸을 자리」: 보도로 걸으면 쌓인다. 차도로 나가면 처음부터.
      if (kid && G.kidCourse) {
        if (p.where === 'sidewalk' && walker.v > 0.3) G.kidCourse.note('sidewalk', dt);
        else if (p.where !== 'sidewalk') G.kidCourse.note('road');
        // ③「차에 탈 때」: 순찰차 6m 안으로 가면 안전띠·유아보호용 장구를 배운다
        if (player && Math.hypot(walker.pos.x - player.pos.x, walker.pos.z - player.pos.z) < 6) G.kidCourse.note('car');
      }
      // 어린이 4단계를 소유자 제공 자료의 낱말로 맞췄다 — 한국도로교통공단 **「서다 · 보다 · 걷다」**
      //   서다 = 신호를 기다릴 땐 **한 발 뒤로 물러서요** · 보다 = 신호가 바뀌면 **좌우를 살펴요**(3초 동안) · 걷다 = **뛰지 않고 천천히**
      // 「멈추고 손 들고」는 어린이 보행 교육이다. 자전거·PM 은 손을 드는 것이 아니라 내려서 끌고 걸어야 보행자가 된다.
      if (kid) {
        var nearX = best !== null && bd < 4.5;
        var crossAxK = nearX ? city.roadOf(node, best).axis : 'v';
        var wk = nearX && signals.pedWalk(node, crossAxK), rem = nearX ? signals.pedRemain(node, crossAxK) : 99;
        if (nearX && walker.v < 0.3) walk.stopT += dt; else if (!nearX) walk.stopT = 0;
        if (!nearX) { kidStep(-1); walk.handHeld = false; walk.lookAuto = false; }
        else if (walk.stopT < 1.0) { kidStep(0, '🛑 서다 — 멈춘다'); if (walker.v > 0.5 && walk.voiceCd <= 0) kidVoice('stop'); }
        else if (walk.stopT < 4.0) {   // 👀 보다: 멈춰 선 채로 **3초 동안** 좌우를 살핀다 — 이때 자전거·오토바이가 지나간다
          kidStep(1, '👀 보다 — ' + Math.max(1, Math.ceil(4.0 - walk.stopT)) + '초');
          if (!walk.lookAuto) { walk.lookAuto = true; walk.lookSweep = 1.4; hud.burst('👀', 2); }   // 단계에 들어서면 고개가 저절로 좌우를 훑는다 — 👀 단추로 다시 볼 수 있다
          if (walk.voiceCd <= 0) kidVoice('look');
          if ((walk.zipCd || 0) <= 0 && !wk) { walk.zipCd = 30; kidZip(node, best); }   // 차량 녹색(보행 적색) 때만 — 적색에 스폰하면 정지선에 서 버린다
          if ((walk.compCd || 0) <= 0) { walk.compCd = 30; kidCompanions(node, best); }
        }
        else if (walker.hand <= 0) { kidStep(2); if (walk.voiceCd <= 0) kidVoice('hand'); }   // ✋ 손을 든다: 운전자가 나를 보게 한다
        else if (wk && signals.pedFlash(node, crossAxK)) {           // 🟡 깜빡이는 초록불 — 지금은 건너지 않는다
          walk.blinkWaited = true; kidStep(2, '🟡 깜빡여요 — 기다린다');
          if (walk.voiceCd <= 0) kidVoice('blink');
          if (walk.hintCd <= 0) { hud.hintNow('초록불이 깜빡이면 건너지 않아요. 다음 초록불을 기다려요'); walk.hintCd = 4; }
        }
        else {
          // 손을 한 번 들었으면 **초록불을 기다리는 동안에도** 계속 든 상태를 유지한다.
          // 전에는 raiseHand(4) 의 4초가 지나면 대기 중에 팔이 내려가 「손을 바로 내리네」로 보였다(소유자 신고).
          walk.handHeld = true;
          walker.hand = Math.max(walker.hand, 1.0);
          if (wk && walk.step !== 3) { G.punch = 0.45; TG.audio.tick(true); }   // 초록불! — 화각 펀치로 신호가 바뀐 것을 알린다
          kidStep(wk ? 3 : 2, wk ? '🚶 걷다 — 걸어서 건넌다' : '🔴 손 들고 초록불을 기다린다');
          if (walk.voiceCd <= 0) kidVoice(wk ? 'go' : 'wait');
          if (wk && walk.step !== 3) kidSay('kidOk');
        }
        // 🛑 서다 = **한 발 뒤로**. 연석(횡단보도 띠)에 1.2m 안으로 붙어 기다리면 뒤로 물러서라고 가르친다(감점 없음).
        // **영아 교실에서는 뜨지 않는다** — 그쪽은 큰 글씨와 음성이 이미 같은 말을 한다(두 안내가 겹치면 읽을 수 없다).
        var kidHint = G.mode === 'kid';
        if (kidHint && nearX && !wk && bd < 1.2 && (walk.backCd || 0) <= 0) {
          walk.backCd = 8; kidVoice('back', true);
          hud.notice('🛑 신호를 기다릴 땐 한 발 뒤로 물러서요 — 차가 가까워요', 'warn', 2800);
        }
        walk.backCd = (walk.backCd || 0) - dt;
        // 🚗 「초록불이라도 **자동차가 완전히 멈추었는지** 확인 후 건너기」 — 아직 움직이는 차가 있으면 알려 준다.
        if (kidHint && nearX && wk && walk.hintCd <= 0) {
          var mv = movingCarNear(node, best, 18);
          if (mv) { walk.hintCd = 3; walk.carMoving = 1.6; walk.carObj = mv; kidVoice('carStop', true); hud.notice('🚗 차가 아직 멈추지 않았어요 — 완전히 멈춘 뒤에 건너요', 'warn', 2800); }
        }
        walk.carMoving = Math.max(0, (walk.carMoving || 0) - dt);
        // 🌂 비 오는 날: 한 번 건너 보면 비가 오고 **투명 우산**을 든다(소유자 제공 자료 — 경기도교육청 등·하굣길).
        if (kidHint && walk.crossings >= 1 && !walk.rainOn) {
          walk.rainOn = true;
          if (weather) weather.set('rain');
          if (walker.setUmbrella) walker.setUmbrella(true);
          kidVoice('umbrella', true);
          hud.notice('🌂 비가 와요 — 투명 우산을 썼어요. 우산을 눈앞까지 내리면 차가 안 보여요. 밝은 색 옷도 멀리서 잘 보여요', 'info', 4600);
        }
        if (walk.rainOn && p.where === 'sidewalk' && walker.v > 0.3 && G.kidCourse) G.kidCourse.note('rain', dt);

        // 걸을 때: 스마트폰·이어폰 금지 · 길가에서 공놀이·장난 금지(소유자 제공 자료의 ❌ 항목)
        if (kidHint && !nearX && p.where === 'sidewalk' && walker.v > 0.3) {
          walk.tipCd = (walk.tipCd || 18) - dt;
          if (walk.tipCd <= 0) { walk.tipCd = 26; kidVoice(((walk.tipN = (walk.tipN || 0) + 1) % 2) ? 'phone' : 'play', true); }
        }
      }
    }
    var secEl = document.getElementById('section'); if (secEl) { secEl.className = 'section walk ' + (sec.charAt(0) === '🟢' ? 'go' : sec.charAt(0) === '🔴' || sec.charAt(0) === '⚠' ? 'stop' : ''); }
    walk.onRoad = p.where === 'crosswalk' || p.where === 'road' || p.where === 'box';
    walk.greenAxis = p.where === 'crosswalk' ? (p.walk ? p.crossAxis : null) : (sec.charAt(0) === '🟢' && typeof best === 'number' && node ? city.roadOf(node, best).axis : null);
    // 어린이 교실은 지금 무엇을 배우는 중인지 늘 보여 준다 — 횡단보도 하나만 배우는 게 아니다
    if (kid && G.kidCourse && G.kidCourse.isOn()) sec += '  |  ' + G.kidCourse.hudLine();
    hud.setSectionText(sec);
    // 목적지
    var dst = walk.dests[walk.idx];
    if (dst && Math.hypot(dst.x - walker.pos.x, dst.z - walker.pos.z) < 3.5) {
      walk.arrived++; walk.idx++; addScore(C.SCORE.arrive, null); TG.audio.good();
      var nx = walk.dests[walk.idx]; walker.setMarker(nx || null);
      hud.notice('목적지 도착 (+' + C.SCORE.arrive + ')' + (nx ? ' — 다음: ' + nx.name : ' — 모든 목적지 완료!'), 'good', 3200);
      if (kid) kidVoice(nx ? '도착! 다음은 ' + nx.name.replace(/^\S+\s/, '') + '(으)로 가요' : '모두 도착했어요! 오늘의 별 ' + walk.stars + '개', true);
      if (!nx) endShift(kid ? '⭐ 별 ' + walk.stars + '개 — 목적지 ' + walk.dests.length + '곳 모두 도착' : '목적지 ' + walk.dests.length + '곳 모두 도착');
    }
    walkGuide();
    // 차량 접촉: 움직이는 차에 닿으면 실패, 선 차는 밀어낸다
    walk.hitCd -= dt;
    for (var k = 0; k < traffic.cars.length; k++) {
      var c = traffic.cars[k]; if (Math.abs(c.pos.x - walker.pos.x) > 8 || Math.abs(c.pos.z - walker.pos.z) > 8) continue;
      var cc = circlesOf(c, c.len, c.wid), cr = c.wid * 0.55 + walker.radius;
      for (var b = 0; b < cc.length; b++) {
        var ddx = walker.pos.x - cc[b].x, ddz = walker.pos.z - cc[b].z, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= cr * cr) continue;
        if (c.v > 0.8) { if (kid) { addScore(-10, 'pedestrian'); hud.notice('앗! 차에 부딪혔어요 — 차도는 위험해요. 다시 해 봐요', 'bad', 5000); TG.audio.thump(1); buzz([220, 80, 220]); endShift('차에 부딪혔어요 — 횡단보도에서 멈추고, 손 들고, 초록불에 건너요'); return; } addScore(C.SCORE.pedestrian, 'pedestrian'); hud.notice('차량에 치임 — 도보 근무 종료', 'bad', 5000); TG.audio.thump(1); buzz([220, 80, 220]); endShift('차량 접촉 — 사람은 차와 부딪히면 끝'); return; }
        var dd2 = Math.sqrt(d2) || 0.01; walker.pos.x += ddx / dd2 * (cr - dd2); walker.pos.z += ddz / dd2 * (cr - dd2); walker.sync();
      }
    }
  }
  function walkCamera(dt, look) {
    // 👶 영아 교실: 아이 **어깨 뒤 3/4**에서 본다 — 얼굴과 손을 보여 줘야 하고(어린이집 20명이 화면을 본다),
    // **차도·횡단보도도 같은 화면에 들어야** 한다(소유자 2026-09-12: 「어디가 차도이고 어디가 인도인지 위치를 잘 설명해 주지 않았어」).
    // 뒤에서 보면 뒤통수만, 앞에서 보면 길이 안 보인다 — 그래서 옆이다.
    if (G.mode === 'tot' && walker) {
      var w2 = walker, h2 = (G.tot && G.tot.heading && G.tot.heading() !== null) ? G.tot.heading() : w2.heading;
      var f2 = [Math.sin(h2), Math.cos(h2)], r2 = [-f2[1], f2[0]];
      var tx2 = w2.pos.x - f2[0] * 3.6 - r2[0] * 1.9, tz2 = w2.pos.z - f2[1] * 3.6 - r2[1] * 1.9, ty2 = w2.y + 2.5;
      var lx2 = w2.pos.x + f2[0] * 4.0 + r2[0] * 0.4, lz2 = w2.pos.z + f2[1] * 4.0 + r2[1] * 0.4, ly2 = w2.y + 1.0;
      if (!camInit) { camPos.set(tx2, ty2, tz2); camLook.set(lx2, ly2, lz2); camInit = true; }
      var k2 = 1 - Math.exp(-4 * dt);
      camPos.x += (tx2 - camPos.x) * k2; camPos.y += (ty2 - camPos.y) * k2; camPos.z += (tz2 - camPos.z) * k2;
      camLook.x += (lx2 - camLook.x) * k2; camLook.y += (ly2 - camLook.y) * k2; camLook.z += (lz2 - camLook.z) * k2;
      w2.mesh.visible = true;
      camera.position.copy(camPos); camera.lookAt(camLook); camFx(dt);
      world.followSun(w2.pos.x, w2.pos.z);
      return h2;   // **조작 기준도 고정 방향** — 카메라 방향을 돌려주면 아이가 제자리에서 빙글빙글 돈다(실측)
    }
    // 3인칭 카메라 방향은 캐릭터 헤딩을 천천히 따른다(MMORPG 식). 스틱을 살짝 옆으로 밀면 캐릭터만 살짝 휘고 시야는 급히 돌지 않는다.
    var w = walker, cy = walk.cyaw === undefined ? w.heading : walk.cyaw, dcy = TG.wrapAngle(w.heading - cy);
    cy += dcy * Math.min(1, dt * (w.moving ? (Math.abs(dcy) > 1.4 ? 3.0 : 1.3) : 0.5)); walk.cyaw = cy;
    var yaw = (settings.cam === 'cockpit' ? w.heading : cy) + (G.lookYaw || 0);
    if (settings.cam === 'cockpit') {
      w.mesh.visible = false;
      var eh = w.eyeHeight ? w.eyeHeight() : 1.62, eye = new THREE.Vector3(w.pos.x, w.y + eh, w.pos.z), ahead = new THREE.Vector3(w.pos.x + Math.sin(yaw) * 10, w.y + eh - 0.6, w.pos.z + Math.cos(yaw) * 10);
      if (!camInit) { camPos.copy(eye); camLook.copy(ahead); camInit = true; }
      var kc = 1 - Math.exp(-30 * dt); camPos.lerp(eye, kc); camLook.lerp(ahead, kc);
    } else {
      w.mesh.visible = true;
      var portrait = document.body.classList.contains('portrait'), back = 3.6 + (portrait ? 1.2 : 0), up = 2.1 + (portrait ? 0.8 : 0);
      var tx = w.pos.x - Math.sin(yaw) * back, tz = w.pos.z - Math.cos(yaw) * back, ty = w.y + up;
      var lx = w.pos.x + Math.sin(yaw) * 2.5, lz = w.pos.z + Math.cos(yaw) * 2.5, ly = w.y + 1.3;
      if (!camInit) { camPos.set(tx, ty, tz); camLook.set(lx, ly, lz); camInit = true; }
      var k = 1 - Math.exp(-5 * dt); camPos.x += (tx - camPos.x) * k; camPos.y += (ty - camPos.y) * k; camPos.z += (tz - camPos.z) * k;
      camLook.x += (lx - camLook.x) * k * 1.4; camLook.y += (ly - camLook.y) * k; camLook.z += (lz - camLook.z) * k * 1.4;
      var gy = terrain.heightAt(camPos.x, camPos.z, player.y) + 0.9; if (camPos.y < gy) camPos.y = gy;
    }
    camera.position.copy(camPos); camera.lookAt(camLook); camFx(dt);
    world.followSun(w.pos.x, w.pos.z);
    return Math.atan2(camLook.x - camPos.x, camLook.z - camPos.z);
  }
  function walkUpdate(dt) {
    var mv = input.readMove(); if (G.testMove) mv = G.testMove;
    // 영아 교실: 보통은 화면이 이끌지만, 🎮 해보기 마당에서는 **조작을 아이에게 넘긴다**(소유자: 「화살표를 움직여서 동작을」).
    if (G.mode === 'tot') {
      // 꾹 누르면 걷기 — ↑·W 키 · 화면 「🚶」 단추 · 패드 십자 위 · 스틱 위. 손을 떼면 선다(얼음땡을 몸으로 한다 · v0.9.85)
      var totWalk = !!(input.held.ArrowUp || input.held.KeyW || input.btn.totwalk || (input.gp && input.gp.held && input.gp.held.ArrowUp) || (input.stick.active && input.stick.y > 0.35));
      if (G.tot) { if (G.tot.walkHold) G.tot.walkHold(totWalk); G.tot.update(dt); }
      if (!(G.tot && G.tot.freeControl && G.tot.freeControl())) mv = totMove(dt);
    }
    if (G.mode === 'bike' && G.bike) mv = G.bike.update(dt, mv);   // 🚲 페달·브레이크·핸들은 walker 가, 장면 규칙은 bike.js 가 맡는다
    if (exitScn) mv = exitSceneMove(dt);   // 하차 연출 중에는 조작을 받지 않는다
    else if (G.stopwork && G.stopwork.active) mv = G.stopwork.move(dt, mv, walk.camYaw !== undefined ? walk.camYaw : walker.heading);
    var lk = (input.held.KeyQ ? 1 : 0) - (input.held.KeyE ? 1 : 0) - (mv.look || 0);
    if (lk !== 0) G.lookYaw = TG.clamp(G.lookYaw + lk * 2.4 * dt, -2.6, 2.6); else if (!G.lookHold) G.lookYaw += (0 - G.lookYaw) * Math.min(1, dt * 3);
    if (walker.jumped) { walker.jumped = false; camInit = false; walk.camYaw = walker.heading; walk.cyaw = walker.heading; G.lookYaw = 0; }   // 순간이동 뒤에는 카메라·이동 기준을 바로 맞춘다
    var camYaw = walk.camYaw !== undefined ? walk.camYaw : walker.heading;
    // 몸짓·시선: 수신호 정차 중엔 왼팔을 들어 「정지」, 풀어 줄 땐 「가세요」 손짓. 어린이는 횡단보도에서 좌우를 살핀다. 시선은 선택 대상이나 정차 대상 쪽
    var es = enforcement.state;
    walker.gesture = (es === 'yielding' || es === 'stopped') ? 'stop' : es === 'release' ? 'go' : null;
    var lookAt = enforcement.target || (G.selected && G.selected.kind === 'car' ? G.selected.car : null);
    walker.look = lookAt ? TG.wrapAngle(Math.atan2(lookAt.pos.x - walker.pos.x, lookAt.pos.z - walker.pos.z) - walker.heading) * 0.9 : 0;
    if (exitScn) walker.look = exitScn.lookSet || 0;   // 하차 연출: 어깨 너머로 뒤를 본다(연출이 이긴다)
    if (G.mode === 'duty' && junction && junction.hand) walker.gesture = 'stop';   // 꼬리 끊기 수신호는 계속 유지한다
    else if (G.mode === 'duty' && duty && duty.open && junction.nearBox(walker.pos.x, walker.pos.z) < 3.2) walker.gesture = 'operate';   // 제어함 앞에서는 조작 자세
    walker.lookScan = !!(walk && walker.kid && (walk.step === 2 || walk.step === 3));
    if ((walk.lookSweep || 0) > 0) {                                  // 👀 살피기 — 고개와 화면이 왼쪽 → 오른쪽을 훑는다(자전거 교실과 같은 연출)
      walk.lookSweep -= dt;
      var lph = 1 - walk.lookSweep / 1.4;
      G.lookYaw = Math.sin(lph * Math.PI * 2) * 1.15; G.lookHold = true; walker.look = G.lookYaw * 0.8; walker.lookScan = true;
      if (walk.lookSweep <= 0) { walk.lookSweep = 0; G.lookHold = false; walker.look = 0; walker.lookScan = false; }
    }
    if (G.stopwork && G.stopwork.active) G.stopwork.pose(walker);
    walker.smile = walk.smileT > 0; walk.smileT = Math.max(0, (walk.smileT || 0) - dt);
    walker.update(dt, mv, camYaw);
    // 발소리(걸음 위상 반 바퀴마다) · 횡단보도 음향신호기(앞 횡단보도가 보행 녹색이면 뻐꾸기/귀뚜라미)
    var phk = Math.floor(walker.rig.ph / Math.PI); if (walk.stepK === undefined) walk.stepK = phk; if (phk !== walk.stepK && walker.v > 0.2) { walk.stepK = phk; TG.audio.footstep(walker.v > 2.4, walk.onRoad ? 'road' : 'walk'); }
    walk.sigT = (walk.sigT || 0) - dt; if (walk.sigT <= 0 && walk.greenAxis) { walk.sigT = 0.95; TG.audio.crossSignal(walk.greenAxis === 'v' ? 'cuckoo' : 'cricket'); }
    // 어린이 교실 동행 경찰관: 아이 왼쪽 뒤를 따라 걷고, 아이가 건널 땐 차도 쪽에 서서 「정지」 수신호, 잘 건너면 손 흔들며 웃는다
    if (walk.officer) {
      var of = walk.officer, kf = walker.forward(), kr = [-kf[1], kf[0]], hx = walker.pos.x - kf[0] * 1.3 - kr[0] * 1.1, hz = walker.pos.z - kf[1] * 1.3 - kr[1] * 1.1;
      if (walk.step === 3 && walk.cross) { of.gesture = 'stop'; of.target = null; of.face(walker.heading + (walk.cross.d === 0 || walk.cross.d === 2 ? 0 : 0)); }
      else if (walk.waveT > 0) { walk.waveT -= dt; of.gesture = 'wave'; of.smile = true; of.target = null; of.face(Math.atan2(walker.pos.x - of.pos.x, walker.pos.z - of.pos.z)); }
      else { of.gesture = null; of.smile = false; if (Math.hypot(hx - of.pos.x, hz - of.pos.z) > 1.6) of.goTo(hx, hz, walker.v > 2.4 ? 3.4 : 1.55); else if (!of.target) of.face(walker.heading); }
      of.lookAtPos(walker.pos); of.update(dt, TG.audio.speaking === 'narrator' || TG.audio.speaking === 'officer');
    }
    weather.update(dt, camera.position); TG.audio.rain(!!weather.raining); if (vfx) vfx.update(dt);
    signals.update(dt); if (rail) rail.update(dt);
    traffic.update(dt, TG.perf.budget(C.TRAFFIC_MAX)); traffic.separate();
    peds.update(dt, TG.perf.budget(C.PED_MAX));
    if (facil) facil.update(dt, traffic, player, onCamCatch);   // 무인 교통단속 장비
    if (G.mode === 'duty' && duty && walker) dutyRules(dt); else if (walk && walk.afoot) afootRules(dt); else if (G.mode !== 'bike') walkRules(dt);   // 자전거 교실은 보행 규칙(무단횡단 감점 등)을 쓰지 않는다
    if (G.mode === 'kid') kidZipWatch(dt);
    if (G.state !== 'play') return;
    walk.camYaw = walkCamera(dt);
    enforcement.update(dt);   // 도보 수신호 정차 유도(운전석 옆에 서면 고지 완료)
    if (G.stopwork) G.stopwork.update(dt);
    hud.tick(dt); updateSelection();
    hud.setSpeed(walker.speedKmh(), 0, 999); hud.setGear('D');
    minimap.draw(walker, traffic.cars, null, walk.dests[walk.idx] || null);
    TG.audio.update(dt, 0, 0, 0, 0, false);
    if (G.timeLeft > 1e8) hud.setTimerText(G.mode === 'bike' ? '—' : '∞'); else { if (G.clockOn && !(G.auto && G.auto.practice())) G.timeLeft -= dt; hud.setTimer(Math.max(0, G.timeLeft)); }   // 시간 제한이 없는 모드(교실·자유 주행·서킷)는 숫자를 세지 않는다 — 하차하면 「16666666:30」이 찍혔다
    if (G.timeLeft <= 0) endShift(G.mode === 'duty' ? '근무 종료 — 소통 양호 ' + junction.score.cleared + '회' : (walk && walk.afoot) ? '근무 시간 종료' : '체험 시간 종료 — 목적지 ' + walk.arrived + '/' + walk.dests.length);
  }
  // 🚸 보행 신호 표시(소유자 2026-09-17: 「신호등이 기둥에 가려 건너도 되는지 판단할 수 없다」) — 신호를 보고 판단하는 것이 교실의 목표라 **늘 화면에 둔다**
  // 🚸 가리는 기둥 흐리게(소유자 제안 C · 「사거리 보행자 신호등이 보행자 진행방향에서는 다 잘 보여야」) —
  //  걸을 때 0.2초마다, 70m 안 교차로마다 **나를 향한 보행등 전부**에 카메라에서 빛을 쏜다. 그 교차로의 기둥·팔·함체(world.sigPoles, 교차로마다 한 메시 · 재질 따로)가
  //  하나라도 가리면 그 교차로 기둥을 25% 로 흐린다. depthWrite 를 꺼야 흐린 기둥 뒤의 신호등이 사라지지 않는다. 걷지 않으면 되돌린다.
  //  (v0.10.11 은 「건너려는 횡단보도 건너편 끝」 한 판만 봐서 다른 방향 보행등은 여전히 가려졌다 — 소유자 재신고)
  var fadeRay = null, fadeT = 0, faded = {}, fadeDir = new THREE.Vector3();
  function poleSet(key, on) {
    var m = world && world.sigPoles && world.sigPoles[key]; if (!m) return;
    m.material.transparent = on; m.material.opacity = on ? 0.25 : 1; m.material.depthWrite = !on; m.material.needsUpdate = true;
  }
  function poleFade(dt, active) {
    fadeT -= dt; if (fadeT > 0) return; fadeT = 0.2;
    var want = {};
    if (active && camera && world && world.sigPoles && G.state === 'play') {
      if (!fadeRay) fadeRay = new THREE.Raycaster();
      var cp = camera.position, hs = world.heads, near = {};
      for (var ni = 0; ni < city.xs.length; ni++) for (var nj = 0; nj < city.zs.length; nj++) {
        var Nn = city.nodes[ni][nj];
        if (Math.hypot(Nn.x - cp.x, Nn.z - cp.z) < 70 && world.sigPoles[ni + ',' + nj]) near[ni + ',' + nj] = world.sigPoles[ni + ',' + nj];
      }
      for (var hk = 0; hk < hs.length; hk++) {
        var h = hs[hk]; if (h.kind !== 'ped') continue;
        var key = h.node.i + ',' + h.node.j, pm = near[key]; if (!pm || want[key]) continue;
        var hp = h.mesh.position, dx = hp.x - cp.x, dz = hp.z - cp.z, dl = Math.hypot(dx, hp.y - cp.y, dz);
        if (dl < 1.5 || dl > 70) continue;
        var ry = h.mesh.rotation.y; if (Math.sin(ry) * -dx + Math.cos(ry) * -dz <= 0) continue;   // 나를 향한 판만(등진 판은 제 함체에 늘 가린다)
        fadeDir.set(dx / dl, (hp.y - cp.y) / dl, dz / dl);
        fadeRay.set(cp, fadeDir); fadeRay.far = dl - 0.35;
        if (fadeRay.intersectObject(pm, false).length) want[key] = true;
      }
    }
    Object.keys(faded).forEach(function (k) { if (!want[k]) { poleSet(k, false); delete faded[k]; } });
    Object.keys(want).forEach(function (k) { if (!faded[k]) { poleSet(k, true); faded[k] = true; } });
  }
  G.poleFaded = function () { var ks = Object.keys(faded); return ks.length ? ks.sort().join('|') : null; };
  G.poleFadeNow = function () { fadeT = 0; poleFade(0, onFoot()); };   // 검사용: 지금 카메라로 다시 본다
  function pedSigHud(node, d, p) {
    var el = document.getElementById('pedSig'); if (!el) return;
    if (!node || d === null || G.mode === 'tot') { if (!el.hidden) el.hidden = true; G.pedSigState = null; return; }
    var ax = city.roadOf(node, d).axis, w = signals.pedWalk(node, ax), rem = Math.max(0, Math.ceil(signals.pedRemain(node, ax))), fl = w && signals.pedFlash(node, ax);
    var onX = p && p.where === 'crosswalk', st, txt;
    if (!w) { st = 'red'; txt = onX ? '마저 건너요' : '기다려요'; }
    else if (onX) { st = 'green'; txt = '끝까지 건너요'; }
    else if (fl || rem <= 3) { st = 'warn'; txt = '지금 건너지 마세요'; }
    else { st = 'green'; txt = '건너요'; }
    el.hidden = false;
    var key = st + '|' + rem + '|' + txt;
    if (el._k === key) return; el._k = key;
    el.className = 'pedsig ' + st;
    el.querySelector('.ps-txt').textContent = txt;
    el.querySelector('.ps-sec').textContent = rem + '초';
    G.pedSigState = { node: node.i + ',' + node.j, d: d, axis: ax, st: st, rem: rem, txt: txt };
  }
  function fmtLap(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }
  // 랩 타임: 링크 인덱스 0 을 진행 방향으로 지나면 한 바퀴. 최고 기록은 tg_bestlap_<mode>.
  // ---------- 🏁 랩 · 섹터 · 델타 (연습 서킷 · 자유 주행) ----------
  // 소유자(2026-09-12): 「추격전과 연습 서킷을 제대로 해보자.」
  // 랩 시계 한 줄로는 **지금 빠른지**를 알 수 없다. 상용 레이싱이 두는 셋을 그대로 둔다 —
  //  ① 섹터 셋(각 섹터 최고 기록은 기기에 남는다)  ② 최고 랩과의 **실시간 델타**(같은 자리에서의 차이)  ③ 출발 신호등.
  // 델타는 최고 랩의 **자리별 시각**(bestTrace)을 남겨 두고 지금 시각에서 뺀 값이다 — 자리로 맞추므로 길이가 달라도 흔들리지 않는다.
  function lapEl(cls) { var p = el('lapPanel'); return p ? p.querySelector(cls) : null; }
  function fmtDelta(d) { return (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2); }
  function lapPaint(dv) {
    var c = lapEl('.lp-cur'); if (c) c.textContent = lap.on ? fmtLap(lap.t) : '0:00.00';
    var dl = lapEl('.lp-delta');
    if (dl) { if (dv === null || dv === undefined) { dl.textContent = ''; dl.className = 'lp-delta'; } else { dl.textContent = fmtDelta(dv); dl.className = 'lp-delta ' + (dv > 0 ? 'up' : 'dn'); } }
    var ss = el('lapPanel') ? el('lapPanel').querySelectorAll('.lp-s') : [];
    for (var k = 0; k < ss.length; k++) {
      var t = lap.sec[k];
      ss[k].textContent = 'S' + (k + 1) + ' ' + (t ? t.toFixed(2) : '—');
      ss[k].className = 'lp-s ' + (t ? (lap.secCls[k] || '') : '');
    }
    var b = lapEl('.lp-best'); if (b) b.textContent = lap.best ? '최고 ' + fmtLap(lap.best) : '최고 —';
    var ls = lapEl('.lp-last'); if (ls) ls.textContent = lap.last ? '직전 ' + fmtLap(lap.last) : '';
  }
  function sectorClose(k) {                        // k 섹터를 끝냈다 — 최고 섹터와 맞대 본다
    var t = lap.t - (lap.scT || 0); lap.scT = lap.t;
    if (t < 1) return;
    lap.sec[k] = t;
    var b = lap.bestSec[k];
    lap.secCls[k] = (!b || t < b) ? 'best' : (t <= b * 1.02 ? 'dn' : 'up');
    if (!b || t < b) { lap.bestSec[k] = t; TG.save.set('bestsec_' + lap.name, lap.bestSec); }
  }
  function lapUpdate(dt) {
    var L = lap.link; if (!L) return;
    var q = terrain.nearest(player.pos.x, player.pos.z, false);
    if (!q || q.link !== L) { if (lap.on) hud.setTimerText('—'); lap.on = false; lap.prevI = null; lapPaint(null); if (G.ghost) G.ghost.play(null); return; }
    if (lap.on) { lap.t += dt; if (G.ghost) G.ghost.rec(lap.t, player); }
    var i = q.i, N = L.N;
    if (lap.on && lap.trace && lap.trace[i] === undefined) lap.trace[i] = lap.t;    // 이번 랩의 자리별 시각
    var dv = (lap.on && lap.bestTrace && lap.bestTrace[i] !== undefined) ? lap.t - lap.bestTrace[i] : null;
    var sc = Math.min(2, Math.floor(i * 3 / N));
    if (lap.on && sc !== lap.sc) { if (sc === lap.sc + 1) sectorClose(lap.sc); lap.sc = sc; }
    else if (!lap.on) lap.sc = sc;
    if (lap.prevI !== null && lap.prevI > N - 10 && i < 10) {
      if (lap.on && lap.t > 15) {
        sectorClose(2);
        lap.last = lap.t; var isBest = !lap.best || lap.t < lap.best;
        if (isBest) { lap.best = lap.t; TG.save.set('bestlap_' + lap.name, lap.best); lap.bestTrace = lap.trace; }
        if (G.ghost && G.ghost.finish(lap.t, isBest)) hud.hint('💭 👻 이번 랩이 고스트가 됐다 — 다음 랩부터 반투명 순찰차가 이 길을 달린다');
        hud.notice('🏁 랩 ' + fmtLap(lap.t) + (isBest ? ' — 최고 기록!' : ' · 최고 ' + fmtLap(lap.best) + ' (' + fmtDelta(lap.t - lap.best) + ')'), 'good', 4000);
        TG.audio.good(); if (isBest) { hud.pop('🏆 최고 기록', 'good'); TG.audio.jingle(4); G.punch = 0.7; }
      } else if (!lap.on) hud.notice('랩 타임 시작 — 섹터 셋과 최고 기록 델타가 왼쪽에 나옵니다', 'info', 2600);
      lap.t = 0; lap.on = true; lap.scT = 0; lap.sc = 0; lap.trace = []; lap.sec = [null, null, null]; lap.secCls = ['', '', ''];
      if (G.ghost) G.ghost.begin();
      dv = null;
    }
    lap.prevI = i;
    if (G.ghost) G.ghost.play(lap.on ? lap.t : null);
    hud.setTimerText(lap.on ? fmtLap(lap.t) : '—');   // 자세한 것은 랩 패널이 보인다 — 시간 칸은 값만(칸 이름이 이미 「랩 타임」이다)
    lapPaint(dv);
  }
  // 🏁 출발 신호등 — 적색 다섯이 하나씩 켜지고 **한꺼번에 꺼지면** 출발이다. 그동안 차는 출발선에 붙잡혀 있다.
  function paintLights(n, go) {
    var box = el('startLights'); if (!box) return;
    var ls = box.querySelectorAll('i');
    for (var k = 0; k < ls.length; k++) ls[k].className = go ? 'go' : (k < n ? 'on' : '');
    var tx = box.querySelector('b'); if (tx) tx.textContent = go ? '출발!' : (n > 0 ? '…' : '준비');
  }
  function startLightUpdate(dt) {
    if (!lap) return;
    if (lap.hold > 0) {
      lap.hold -= dt;
      var n = TG.clamp(Math.ceil((3.2 - lap.hold) / 0.55), 0, 5);
      if (n !== lap.lights) { lap.lights = n; paintLights(n, false); if (n > 0) TG.audio.ui(); }
      if (lap.hold <= 0) {
        lap.hold = 0; paintLights(0, true); TG.audio.jingle(2); G.punch = 0.5;
        hud.notice('🏁 출발! — 슬로우 인 · 패스트 아웃. 코너 앞 **제동 표지**(파란 바닥 띠)를 보고 줄이세요', 'good', 3400);
        lap.goT = 1.3;
      }
    } else if (lap.goT > 0) { lap.goT -= dt; if (lap.goT <= 0) document.body.classList.remove('startlit'); }
  }
  // 코칭(연습 서킷): 앞 45m 안의 최대 곡률로 권장 진입 속도(√(횡가속 한계·0.9 / κ))를 구해 제동 시점을 알려 준다.
  // 정점에서 가속(패스트 아웃), 언더스티어·오버스티어(카운터 스티어) 안내.
  function coachUpdate(dt) {
    var L = terrain.circuit, T = player.telemetry, s = player.spec; coach.cd -= dt;
    var q = terrain.nearest(player.pos.x, player.pos.z, false); if (!q || q.link !== L) return;
    var i = q.i, kmax = 0, ki = i;
    for (var k = 1; k <= 15; k++) { var p = L.P(i + k); if (p.kappa > kmax) { kmax = p.kappa; ki = ((i + k) % L.N + L.N) % L.N; } }
    var here = L.P(i).kappa;
    if (T.oversteer && coach.cd <= 0) { hud.hint('뒤가 미끄러진다 — 미끄러지는 쪽으로 핸들을 살짝(카운터 스티어), 가속은 부드럽게'); coach.cd = 3; return; }
    if (T.understeer && coach.cd <= 0) { hud.hint('언더스티어 — 핸들을 더 꺾지 말고 속도를 줄여 앞바퀴 그립을 되찾는다'); coach.cd = 3; return; }
    if (kmax > 0.018 && ki !== coach.lastCorner) {
      var vRec = Math.sqrt(s.latMax * 0.9 / kmax), dist = ((ki - i) % L.N + L.N) % L.N * 3;
      if (T.speed > vRec * 1.08 && dist < T.stopDist + 12 && coach.cd <= 0) { hud.hint('제동! 이 코너 권장 ' + Math.round(vRec * 3.6) + 'km/h — 직선에서 줄이고 천천히 진입(슬로우 인)'); coach.cd = 4; coach.lastCorner = ki; }
    }
    if (here > 0.018 && coach.apexDone !== i && T.speed < Math.sqrt(s.latMax * 0.9 / here) * 1.05 && coach.cd <= 0 && player.controls.throttle < 0.3) { hud.hint('정점(에이펙스) — 핸들을 풀면서 가속(패스트 아웃)'); coach.apexDone = i; coach.cd = 4; }
    // 🏁 코너 판정(별점) — 진입 최저 속도가 **권장 속도에 얼마나 붙었나** · 코스를 벗어나지 않았나.
    // 서킷은 점수·감점이 없는 모드다(소유자 결정) — 별과 한 줄 조언만 준다. 상용 레이싱의 코너 채점과 같은 구실이다.
    var offTrack = Math.abs(q.lateral || 0) > (q.p ? q.p.half : 7.5) - 0.4;
    if (here > 0.014) {
      if (!coach.cin) { coach.cin = true; coach.cmin = 1e9; coach.ckap = 0; coach.coff = false; }
      coach.cmin = Math.min(coach.cmin, T.speed); coach.ckap = Math.max(coach.ckap, here);
      if (offTrack) coach.coff = true;
    } else if (coach.cin && here < 0.009) {
      coach.cin = false;
      var vR = Math.sqrt(s.latMax * 0.9 / Math.max(0.004, coach.ckap)), rr = coach.cmin / vR;
      var star = coach.coff ? 1 : (rr >= 0.9 && rr <= 1.08) ? 3 : (rr >= 0.74 && rr <= 1.2) ? 2 : 1;
      coach.stars = (coach.stars || 0) + star; coach.corners = (coach.corners || 0) + 1;
      hud.pop('⭐'.repeat(star) + ' 코너', star >= 3 ? 'good' : star === 2 ? '' : 'bad');
      if (star >= 3) { TG.audio.ui(); G.punch = Math.max(G.punch || 0, 0.25); }
      else if (coach.cd <= 0) {
        hud.hint(coach.coff ? '코스를 벗어났다 — 한 템포 먼저 줄이고 연석 안쪽으로 돈다'
          : rr < 0.9 ? '너무 줄였다 — 이 코너는 ' + Math.round(vR * 3.6) + 'km/h 까지 붙일 수 있다(패스트 아웃)'
          : '너무 빨랐다 — 권장 ' + Math.round(vR * 3.6) + 'km/h, 직선에서 줄이고 슬로우 인');
        coach.cd = 2.5;
      }
    }
  }
  // ---------- 🦺 현장 안전 연습 바로 열기(v0.10.161) — ?drill=tow | ?drill=scene ----------
  // T-Book 「🪝 견인고리·견인줄」 카드의 「🎮 게임에서 해보기」 단추가 ?drill=tow 로 연다(단추는 있었는데 게임이 주소를 받지 않아 첫 화면만 떴다).
  //  tow   = 본선 바깥 차로에 선 고장차를 견인고리·견인줄로 갓길까지(T-Book 현장 네 걸음)
  //  scene = 밤 · 한 개 차로를 차지한 사고 → 순찰차 방패 · 무전 · 라바콘 **2개 차로** · 불꽃신호기
  // 길잡이 글은 laws.json incidentScene(T-Book 문구)에서 읽는다. 연습 동안에는 사건 감독·112 신고·사건 사슬·다른 현장·첫 출근 길잡이를 쉬게 한다.
  // 🤖 첫 화면 단추·주소(?auto=enforce|scene) — 순찰 근무를 열고 오토를 켠다
  G.camSnap = function () { camInit = false; };   // 순찰차를 다른 길로 옮긴 직후 — 카메라가 날아가지 않게
  G.toTitle = function () { if (player) player.setSiren(false); TG.audio.setSiren(false); if (TG.audio.stopDutyScore) TG.audio.stopDutyScore(0.6); G.setHazard && G.setHazard(false); hud.hideEnd(); showTitle(); };
  G.startAuto = function (kind) {
    hud.showTouch(true); start(kind === 'learn' && settings.car === 'random' ? (Math.random() < 0.5 ? 'sedan' : 'suv') : settings.car, 'patrol');   // 🎬 자동운전 근무는 새 순찰차 두 대(쏘나타 · 아이오닉 5) 가운데 하나로
    if (G.dispatch) G.dispatch.nextT = 1e9;
    if (G.first) G.first.stop();
    var n = 0, go = function () { if (G.state !== 'play' || !G.auto || G.auto.on()) return; if (G.paused && ++n < 100) { setTimeout(go, 300); return; } G.auto.start(kind); };
    setTimeout(go, 700); return true;
  };
  G.startDrill = function (kind) {
    if (kind === 'junction') { start(settings.car, 'duty'); return true; }   // 🚦 교차로 근무(서울성모병원 사거리) — 보여주기 끝의 「교차로 근무 해 보기」
    if (kind === 'highway') {   // 🛣 고속도로 — 옮길 수 없는 사고 차를 라바콘으로 막는다(v0.10.199)
      var hs = G.story && G.story.hwSpot && G.story.hwSpot({ ic: 'S', dir: 'any', ahead: 6, kind: 'crash', label: '' });
      if (!hs) { start(settings.car, 'patrol'); hud.notice('🦺 이 지도에는 고속도로가 없습니다 — 순찰로 시작합니다', 'warn', 4200); return false; }
      G.drillNext = { kind: 'highway', t: 2.5, key: '', done: false, car: null };
      start(settings.car, 'patrol'); if (G.dispatch) G.dispatch.nextT = 1e9;
      var hc = traffic.spawnIncident('crash', { x: hs.x, z: hs.z, heading: hs.heading, canMove: false, bb: false }), hf = hc && G.iscene.hwOf(hc), hp = hf && hf.at(215, hf.offs[hf.lanes - 1]);
      if (hp) { player.teleport(hp.x, hp.z, hp.heading); camInit = false; }
      if (G.drill) G.drill.car = hc;
      hud.notice('🦺 연습 — 고속도로에서 두 대가 부딪혀 움직이지 못합니다. 순찰차로 막고 라바콘을 놓습니다', 'info', 5200);
      return !!hc;
    }
    kind = kind === 'scene' || kind === 'crash' ? kind : 'tow';
    if (city.xs.length < 5 || city.zs.length < 5 || Math.abs(city.zs[3] - city.zs[2]) > 200) { start(settings.car, 'patrol'); hud.notice('🦺 이 연습은 기본 지도(5×5)에서 열립니다 — 지금 지도에서는 순찰로 시작합니다', 'warn', 4200); return false; }
    G.drillNext = { kind: kind, t: 2.5, key: '', done: false, car: null };
    start(settings.car, 'patrol');
    if (G.dispatch) G.dispatch.nextT = 1e9;
    var xs = city.xs, zs = city.zs, vi = 2, ln = city.lanesOf('v', vi);   // 반포대로 축(편도 4차로) 북행 · 맨 바깥 차로에 현장
    if (kind === 'scene' && weather && weather.set) { weather.set('night'); G.wxDrill = true; }   // 야간 사고 처리 — 불꽃신호기까지 해 본다
    var car = traffic.spawnIncident(kind === 'tow' ? 'broken' : 'crash', { x: xs[vi] + city.laneOff('v', vi, ln - 1), z: zs[2] + (kind === 'tow' ? 48 : kind === 'crash' ? 36 : 26), heading: Math.PI, canMove: kind === 'crash', bb: kind !== 'crash' });   // 견인은 블록 가운데(끌어내는 동안 정지선을 넘지 않게)
    if (car && kind === 'tow') car.airLost = false;   // 연습은 끌 수 있는 차로(대형차면 에어를 묻는 걸음은 그대로 밟는다)
    player.teleport(xs[vi] + city.laneOff('v', vi, Math.max(0, ln - 2)), zs[3] + 44, Math.PI); camInit = false;
    if (G.drill) G.drill.car = car;
    hud.notice(kind === 'crash' ? '🦺 연습 — 앞에 난 사고: 블랙박스를 확인하고 바로 가차로로 뺍니다' : kind === 'tow' ? '🦺 연습 — 앞에 선 고장차를 견인고리·견인줄로 갓길까지 끌어냅니다' : '🦺 연습 — 밤 사고 현장: 뒤차의 속도를 줄이고 현장을 지킵니다', 'info', 5200);
    return !!car;
  };
  function drillTick(dt) {
    var D = G.drill; if (!D || D.done || !G.iscene || !player) return;
    var car = D.car, L = (G.laws && G.laws.incidentScene) || {}, key = '', text = '';
    if (!car || !car.incident || traffic.cars.indexOf(car) < 0) { D.done = true; return; }
    if (car.incident.handled) {
      D.done = true;
      hud.notice(D.kind === 'highway' ? '🦺 연습 끝 — 고속도로 두 차로를 막고 뒤차를 미리 옆 차로로 보냈습니다' : D.kind === 'crash' ? '🦺 연습 끝 — 사고 차를 가차로로 빼고 차로를 열었습니다' : D.kind === 'tow' ? '🦺 연습 끝 — 견인고리·견인줄로 차로를 비웠습니다' : '🦺 연습 끝 — 뒤차의 속도를 줄이고 현장을 지켰습니다', 'good', 5200);
      if (hud.hintNow) hud.hintNow('그대로 순찰을 이어 가도 되고, ⏸ 메뉴에서 나가도 됩니다');
      return;
    }
    if (D.kind === 'tow') {
      var st = G.iscene.towState(), mine = st && st.car === car ? st : null, S4 = (L.tow && L.tow.steps) || [], big = G.iscene.bigOf(car);
      var n = mine && mine.connected ? 4 : mine && mine.hooked ? 3 : (big && !(mine && mine.asked)) ? 1 : 2;
      key = 'tow' + n; text = '🪝 ' + n + '/4 · ' + (S4[n - 1] || '') + (n === 4 ? '' : ' — 🪝 견인(J)');
    } else {
      var sh = G.iscene.shieldOf(car) || {}, nx = G.iscene.next(car), M = L.msgs || {}, T2 = L.twoLane || {};
      var behind = sh.along > 3 && sh.along < (sh.hw ? 128 : car.incident.tried ? 62 : 45) && Math.abs(sh.lat) < 16 && sh.stopped;   // 🚧 단추·완료 판정이 먹는 45m 안
      if (!player.siren) { key = 'siren'; text = '🚨 경광등을 켠다 — 그다음 현장 뒤에 선다'; }
      else if (!behind) { key = 'shield'; text = '🚓 ' + (sh.hw && L.cones && L.cones.highway && L.cones.highway.shieldHint || M.shield || '현장 뒤에 선다'); }
      else if (!car.radioed) { key = 'radio'; text = '📡 무전으로 상황을 전파하고 견인·구급을 요청한다'; }
      else if (nx.ico && nx.step !== 'done') { key = nx.step; text = nx.ico + ' ' + (nx.hint || '') + (nx.step === 'moving' ? '' : ' (🚧 K)'); }   // 블랙박스 → 사진 → 가차로
      else if (nx.step === 'done' && car.incident.moved) { key = 'moved'; text = '✅ ' + (nx.hint || ''); }
      else if (nx.step === 'cone') { key = 'cone' + nx.closed; text = '🚧 ' + (nx.closed ? (T2.rule || '') + ' — ' + (T2.why || '') : (nx.hint || M.cone || '')) + ' (' + nx.closed + '/' + nx.need + ' 차로 · 🚧 K)'; }
      else if (nx.step === 'flare') { key = 'flare'; text = '🔥 ' + (M.flare || '') + ' (🚧 단추가 🔥 로 바뀐다)'; }
      else { key = 'hold'; text = '✅ ' + (M.keep || ''); }
    }
    D.t -= dt;
    if (key !== D.key || D.t <= 0) { D.key = key; D.t = 6; if (hud.hintNow) hud.hintNow(text); else hud.hint(text); }   // 밀린 안내 뒤에 줄 서지 않고 바로 보인다
  }
  // 학습 모드 「체험하기」: 순찰 근무로 시작한 뒤 해당 상황을 만든다
  var BRT_MODES = ['patrol', 'open', 'free', 'chase', 'duty', 'walk', 'crazy'];
  G.startScenario = function (id) {
    // 🎞 실제 사망사고 재현(v0.10.69 · 양재역 1:1 · 지도 항목 brt.reenact) — 격자 크기와 무관하게 먼저 받는다
    if (/^(yj|mj)20\d\d$/.test(id)) {
      start(settings.car, 'patrol');
      if (!(G.brt && G.brt.reenact && G.brt.reenact(id))) hud.notice('🎞 이 재현은 「양재역 정밀 구역 (1:1)」 지도에서 열립니다 — 첫 화면 🗺 지도에서 고른 뒤 다시 누르세요', 'warn', 5200);
      return;
    }
    // (v0.10.38) 체험 장면은 **기본 지도(5×5 · 간격 80) 좌표**로 짜여 있다 — 3×3 인 1:1 정밀 지도에서는 교차로가 없어 장면이 깨졌다(지도 점검에서 찾음).
    //  그 지도에서는 장면을 억지로 만들지 않고 알린 뒤 순찰로 시작한다.
    if (city.xs.length < 5 || city.zs.length < 5) { start(settings.car, 'patrol'); hud.notice('🗺 이 체험 장면은 기본 지도(5×5)에서 열립니다 — 지금 지도에서는 순찰로 시작합니다', 'warn', 4200); return; }
    start(settings.car, 'patrol'); var xs = city.xs, zs = city.zs, N22 = city.nodes[2][2];
    if (id === 'signal') { player.teleport(xs[2] + 2, zs[2] + 48, Math.PI); signals.set(N22, 'h', 'red'); traffic.spawn({ at: { x: xs[2] - 70, z: zs[2] - 2, d: 1, node: N22 }, v: 9, violator: true, straight: true }); hud.notice('체험 · 신호위반: 왼쪽에서 적색에 정지선을 넘는 차가 온다 — 터치해서 단속', 'info', 6000); }
    else if (id === 'pedestrian') { player.teleport(xs[2] + 2, zs[2] + 60, Math.PI); signals.set(N22, 'v', 'red'); for (var k = 0; k < 3; k++) peds.spawn({ at: { x: xs[2] - 9 + k * 2, z: zs[2] - 12, axis: 'h', coord: zs[2], side: -1, d: 1 }, jaywalker: false }); traffic.spawn({ at: { x: xs[2] - 2, z: zs[2] - 60, d: 0, node: N22 }, v: 10, violator: false, straight: true, pedViolator: true }); hud.notice('체험 · 보행자 보호: 횡단보도에 보행자가 있는데 통과하는 차를 터치해서 단속. 순찰차도 정지선 앞에서 멈춘다', 'info', 6000); }
    else if (id === 'centerline') { var cE = terrain.connE, p10 = cE.P(10); player.teleport(p10.x + p10.rx * 2, p10.z + p10.rz * 2, Math.atan2(p10.tx, p10.tz)); traffic.spawn({ atLink: { link: cE, i: 40, dirA: false }, lane: 0, v: 12, type: 'sedan', stayRing: true }); hud.notice('체험 · 중앙선: 왕복 2차로 교외 길, 황색 중앙선을 넘으면 감점 — 마주 오는 차에 주의', 'info', 6000); }
    else if (id === 'speed') { var R = terrain.ring, rp = R.P(30); player.teleport(rp.x + rp.rx * 5.5, rp.z + rp.rz * 5.5, Math.atan2(rp.tx, rp.tz)); player.vx = rp.tx * 22; player.vz = rp.tz * 22; player.resync(); hud.notice('체험 · 과속: 경부고속도로 제한 100 — 120km/h 이상은 12대 중과실(20km/h 초과)', 'info', 6000); }
    else if (id === 'school') { var sRo = city.schoolRoad(); player.teleport(xs[sRo.idx] + 2, zs[sRo.j1] + 40, Math.PI); hud.notice('체험 · 어린이보호구역: 앞 학교 블록 주변은 30km/h. 무신호 횡단보도 앞 일시정지', 'info', 6000); }
    else if (id === 'overtake') { player.teleport(xs[2] + 2, zs[3] + 20, Math.PI); var N23 = city.nodes[2][3]; traffic.spawn({ at: { x: xs[2] + 2, z: zs[2] + 44, d: 2, node: N23 }, v: 4, cruise: 4, straight: true, violator: false, laneIdx: 0, trait: null }); var ot = traffic.spawn({ at: { x: xs[2] + 2, z: zs[2] + 62, d: 2, node: N23 }, v: 10, cruise: 11, straight: true, violator: false, laneIdx: 0, trait: 'overtake' }); if (ot) ot.lcCd = 0; hud.notice('체험 · 앞지르기 위반: 앞의 빠른 차가 느린 차를 우측(바깥 차로)으로 추월한다 — 앞지르기는 좌측으로(§21)', 'info', 6000); }
    else if (id === 'railroad') { var LW = terrain.conns[3], p6 = LW.P(6); player.teleport(p6.x + p6.rx * 2, p6.z + p6.rz * 2, Math.atan2(p6.tx, p6.tz)); rail.forceClose(); var rc = traffic.spawn({ atLink: { link: LW, i: 11, dirA: true }, lane: 0, v: 11, type: 'sedan', violator: true, stayRing: true }); if (rc) rc.railRun = true; hud.notice('체험 · 철길건널목: 앞 건널목 차단기가 내려온다 — 정지선 앞에 선다. 앞차는 그대로 통과(위반)', 'info', 6000); }
    else if (id === 'license') { player.teleport(xs[2] + 2, zs[2] + 48, Math.PI); signals.set(N22, 'h', 'red'); var lc = traffic.spawn({ at: { x: xs[2] - 70, z: zs[2] - 2, d: 1, node: N22 }, v: 9, violator: true, straight: true, noLicense: true }); hud.notice('체험 · 무면허: 왼쪽에서 신호위반으로 들어오는 차를 세우면 MDT 면허 조회에서 무면허가 드러난다', 'info', 6000); }
    else if (id === 'drunk') { player.teleport(xs[2] + 2, zs[3] + 30, Math.PI); traffic.spawn({ at: { x: xs[2] + 2, z: zs[2] + 60, d: 2, node: city.nodes[2][3] }, v: 8, cruise: 8, straight: true, violator: false, laneIdx: 0, trait: 'drunk' }); hud.notice('체험 · 음주운전 의심: 앞차가 차로 안에서 비틀거리고 속도가 들쭉날쭉 — 5초 관찰 후 「음주운전 의심」 정차·측정', 'info', 6000); }
    else if (id === 'sidewalk') { player.teleport(xs[2] + 2, zs[3] + 30, Math.PI); var sw = traffic.spawn({ at: { x: xs[2] + 5.5, z: zs[2] + 60, d: 2, node: city.nodes[2][3] }, v: 7, cruise: 7, straight: true, violator: false, laneIdx: 1, trait: 'sidewalk' }); if (sw) sw.swT = 0; hud.notice('체험 · 보도 침범: 앞차가 보도로 올라가 달린다 — 보행자 사고 위험(§13①)', 'info', 6000); }
    else if (id === 'passenger') { player.teleport(xs[2] + 2, zs[3] + 30, Math.PI); traffic.spawn({ at: { x: xs[2] + 5.5, z: zs[2] + 62, d: 2, node: city.nodes[2][3] }, v: 7, cruise: 8, straight: true, violator: false, laneIdx: 1, type: 'bus', trait: 'door' }); hud.notice('체험 · 승객 추락방지: 앞 버스가 문을 연 채 달린다(문가에 승객) — 3초 목격이면 위반 기록(§39③)', 'info', 6000); }
    // 어린이보호구역 시연(소유자: 「말로만 하지 말고 게임 움직임으로 자연스럽게 시연해 줘」):
    // 학교 블록(1,2) 앞 보호구역 진입로에 세우고, 횡단보도에 어린이 셋을 보낸다. 제한 30 이 HUD 에 뜨고 차들이 선다.
    // 🚏 중앙버스정류장 체험(v0.10.68 · 소유자 「사고가 잦았던 곳 — 버스 이용객 · 횡단보도 인파 · 버스와 인파」):
    //  노선이 많은 정류장에 버스가 몰려 서고, 버스를 쫓아 차도로 뛰어드는 사람이 나온다. 정류장 앞은 속도를 줄이고 2차로에서 한 번 더 본다.
    //  T-Book 「서울 중앙버스전용차로 정류장 402곳 · 8년」: 위험을 가른 것은 이용객 수가 아니라 실제로 서는 노선 수(광역·직행좌석), 위험은 정류장으로 가는 동선.
    else if (id === 'brtstop') {
      var BR = G.brt && G.brt.on ? G.brt : null, BS = null;
      if (BR) { BR.stations.forEach(function (S) { if (!BS || S.wide > BS.wide) BS = S; }); }
      if (!BS) { hud.notice('🚏 이 체험은 서초구 1:1 지도에서 열립니다(중앙버스전용차로 자료가 그 지도에만 있다)', 'warn', 4200); }
      else {
        while (traffic.cars.length) traffic.remove(traffic.cars[0]);
        var sgS = (BS.d === 0 || BS.d === 1) ? 1 : -1, fS = TG.DIR_VEC[BS.d], rS = [-fS[1], fS[0]], lat2 = city.laneOff(BS.axis, BS.idx, 2), up = BS.s - sgS * 120;
        var baseS = BS.axis === 'v' ? city.xs[BS.idx] : city.zs[BS.idx];
        if (BS.axis === 'v') player.teleport(baseS + rS[0] * lat2, up, TG.DIR_HEADING[BS.d]); else player.teleport(up, baseS + rS[1] * lat2, TG.DIR_HEADING[BS.d]);
        player.vx = fS[0] * 11; player.vz = fS[1] * 11; player.resync();
        [BS.len / 2 - 8, BS.len / 2 + 7, BS.len / 2 + 22].forEach(function (o) { var cb = BR.spawnBus(BS.axis, BS.idx, BS.d, BS.s + sgS * (BS.len / 2 - 3) - sgS * o, 0); if (cb) cb.v = 0; });
        BR.later(3.2, function () { BR.rush(BS, { along: BS.s - sgS * (BS.len / 2 + 6), far: false, speed: 2.7 }); });
        BR.later(5.0, function () { BR.rush(BS, { along: BS.s - sgS * (BS.len / 2 + 14), far: true, speed: 2.9 }); });
        hud.notice('체험 · 🚏 ' + BS.name + ' 중앙 정류장 — 서는 노선 ' + BS.routes + '(경기·광역·인천 ' + BS.wide + ') · 버스가 몰려 서면 사람이 뛰어든다', 'info', 6000);
        officerSay('정류장 앞은 속도를 줄이고 2차로에서 한 번 더 본다 — 사고는 타고 내릴 때가 아니라 정류장으로 가는 길에서 난다');
      }
    }
    else if (id === 'schoolzone') {
      var szRo = city.schoolRoad(), szN = city.nodes[szRo.idx][szRo.j1], szD = 0, szF = TG.DIR_VEC[szD], szR = [-szF[1], szF[0]];   // 방배로를 남행 — 학교 블록 옆 보호구역 안
      var szRd = city.roadOf(szN, szD), szLo = city.laneOff(szRd.axis, szRd.idx, 0);
      var szBack = city.stopDist(szN, szD) + 40;   // 보호구역 안에서 출발해야 HUD 가 제한 30 으로 보인다
      player.teleport(szN.x - szF[0] * szBack + szR[0] * szLo, szN.z - szF[1] * szBack + szR[1] * szLo, TG.DIR_HEADING[szD]);
      player.vx = szF[0] * 11; player.vz = szF[1] * 11; player.resync();
      signals.set(szN, szRd.axis === 'v' ? 'h' : 'v', 'green');   // 보행 녹색이 되도록 직각 방향 차량 녹색
      var szSide = city.sideOff(szRd.axis, szRd.idx);
      for (var sk = 0; sk < 3; sk++) {                            // 어린이 셋이 횡단보도로 걸어 나온다
        var sp = peds.spawn({ at: { x: szN.x + szR[0] * szSide, z: szN.z - szF[1] * (city.crossFar(szN, szD) + 2 + sk * 2.2) + szR[1] * szSide,
                                    axis: szRd.axis, idx: szRd.idx, coord: szRd.axis === 'v' ? city.xs[szRd.idx] : city.zs[szRd.idx], side: 1, d: (szD + 1) % 4 }, jaywalker: false });
        if (sp) { sp.speed = 1.05; sp.scale = 0.72; if (sp.mesh) sp.mesh.scale.set(0.72, 0.72, 0.72); }
      }
      traffic.spawn({ at: { x: szN.x - szF[0] * (szBack - 22) + szR[0] * szLo, z: szN.z - szF[1] * (szBack - 22) + szR[1] * szLo, d: szD, node: szN }, v: 8, cruise: 9, straight: true, violator: false, laneIdx: 0 });
      hud.notice('체험 · 어린이보호구역: 제한 30 — 순찰차도 특례가 없습니다(§30 1호에 §12 가 없다). 횡단보도 앞에서 멈추고 어린이가 다 건널 때까지 기다린다', 'info', 7000);
    }
    // 자전거·킥보드 횡단보도 시연: 한 사람은 내려서 끌고(정상), 한 사람은 타고 건넌다(위반) — 나란히 보여 준다
    else if (id === 'bikecross') {
      var bkN = city.nodes[2][2], bkD = 2, bkF = TG.DIR_VEC[bkD], bkR = [-bkF[1], bkF[0]];
      var bkRd = city.roadOf(bkN, bkD), bkLo = city.laneOff(bkRd.axis, bkRd.idx, 0);
      player.teleport(bkN.x - bkF[0] * 46 + bkR[0] * bkLo, bkN.z - bkF[1] * 46 + bkR[1] * bkLo, TG.DIR_HEADING[bkD]);
      signals.set(bkN, bkRd.axis === 'v' ? 'h' : 'v', 'green');
      var bkSide = city.sideOff(bkRd.axis, bkRd.idx), bkAt = city.crossFar(bkN, bkD) + 6;
      // 시연 장면이므로 주변의 다른 이륜차·자전거·킥보드와 교차로 근처 차량을 먼저 치운다.
      // 그래야 「끌고 건너는 사람」과 「타고 건너는 사람」 둘만 나란히 보인다(소유자 지시).
      for (var bq = traffic.cars.length - 1; bq >= 0; bq--) {
        var bcq = traffic.cars[bq];
        if (bcq.isBike || bcq.isPM || bcq.isMoto || Math.hypot(bcq.pos.x - bkN.x, bcq.pos.z - bkN.z) < 34) traffic.remove(bcq);
      }
      // 두 사람을 **양쪽 보도**에서 같은 횡단보도로 보낸다(스폰 최소 간격 12m 때문에 나란히는 못 놓는다).
      // bi=0 자전거는 내려서 끌고 건너고(정상), bi=1 킥보드는 타고 건넌다(위반) — 나란히 비교된다.
      for (var bi = 0; bi < 2; bi++) {
        var bSd = bi ? -1 : 1;
        var bx = bkN.x - bkF[0] * bkAt + bkR[0] * bSd * bkSide, bz = bkN.z - bkF[1] * bkAt + bkR[1] * bSd * bkSide;
        var bc = traffic.spawn({ at: { x: bx, z: bz, d: bi ? (bkD + 3) % 4 : (bkD + 1) % 4, node: bkN }, v: 2.4, cruise: 3.2, straight: true, violator: false, laneIdx: 0, type: bi ? 'pm' : 'bike' });
        // edgeRider 가 켜져 있어야 traffic.js 의 「횡단보도 앞에서 내려 끈다」 규칙이 돈다.
        // edgeT 를 음수로 밀어 두면 시연 중에 보도 주행 위반이 먼저 뜨지 않는다 — 배울 것은 횡단보도 승차 통행 하나다.
        if (bc) { bc.crossRider = bi === 1; bc.edgeRider = true; bc.edgeT = -30; bc.zip = false; bc.pmHelmet = true; bc.demoRider = true; }
      }
      hud.notice('체험 · 횡단보도: 자전거·킥보드는 내려서 끌고 건너야 보행자다(§13조의2⑥). 타고 건너는 쪽을 터치해 단속 — 추격은 금지, 영상·무전으로', 'info', 7000);
    }
    // 운전 중 휴대전화 시연(소유자: 「거치대를 사용한다면 별문제가 없지만 스마트폰을 들고 문자나 카톡을 보거나 만진 경우에도 해당하니 그런 장면을 보여주며」):
    // 앞에 두 차 — 가까운 2차로 차는 손에 휴대전화(말풍선 화면 · 고개 숙임), 더 앞의 1차로 차는 거치대에 지도 화면(적법).
    // 운전석은 왼쪽이라 **1차로로 올라가며 2차로 차의 왼쪽 창**을 보게 배치한다(휴대전화 차를 1차로에 두면 그 왼쪽은 중앙선이다).
    else if (id === 'phone') {
      var phN = city.nodes[2][3]; player.teleport(xs[2] + 2, zs[3] + 30, Math.PI);
      traffic.spawn({ at: { x: xs[2] + 5.5, z: zs[2] + 72, d: 2, node: phN }, v: 7, cruise: 7.5, straight: true, violator: false, laneIdx: 1, type: 'sedan', trait: 'phone', mount: false });
      traffic.spawn({ at: { x: xs[2] + 2, z: zs[2] + 56, d: 2, node: phN }, v: 7, cruise: 7.5, straight: true, violator: false, laneIdx: 0, type: 'suv', trait: null, mount: true });
      hud.notice('체험 · 운전 중 휴대전화: 2차로 차는 손에 들고 화면을 본다(§49①10) · 더 앞 1차로 차는 거치대에 지도(적법). 1차로로 올라가 왼쪽(운전석) 창을 보고 골라 단속', 'info', 8000);
    }
    else if (id === 'cargo') { player.teleport(xs[2] + 2, zs[3] + 34, Math.PI); var tk = traffic.spawn({ at: { x: xs[2] + 2, z: zs[2] + 62, d: 2, node: city.nodes[2][3] }, v: 8, cruise: 9, straight: true, violator: false, laneIdx: 0, type: 'truck', trait: 'cargo' }); if (tk) tk.cargoT = 2; hud.notice('체험 · 적재물 추락방지: 앞 트럭 짐칸 상자가 떨어진다 — 낙하물은 도로 위 장애물(§39④). 거리를 둔다', 'info', 6000); }
    camInit = false;
  };
  // 교통시설 관리 화면(심시티 요소): 교차로 신호 녹색 시간 · 무인 단속 장비 설치
  // (v0.10.62) 한 장으로 길게 늘어져 있던 것을 **탭 넷**으로 — 🚦 교차로(진단·조언·효과 기록·녹색·장비) · 📋 신호 근무표 · 🧭 지도 층 · 🗺 지도
  var planEl = null, planTab = 'node';
  var PLAN_TABS = [['node', '🚦 교차로', 'planHost'], ['tod', '📋 신호 근무표', 'todHost'], ['layer', '🧭 지도 층', 'layerHost'], ['map', '🗺 지도', 'mapHost']];
  function planShow(t) {
    planTab = t;
    PLAN_TABS.forEach(function (x) { var h = planEl.querySelector('#' + x[2]), b = planEl.querySelector('[data-ptab="' + x[0] + '"]'); if (h) h.style.display = x[0] === t ? '' : 'none'; if (b) b.classList.toggle('sel', x[0] === t); });
    if (t === 'map') renderMapPanel(planEl.querySelector('#mapHost'));
    if (t === 'tod' && facil.openTod) facil.openTod(planEl.querySelector('#todHost'));
    if (t === 'layer' && layers) layers.openPanel(planEl.querySelector('#layerHost'));
    if (t === 'node') facil.refreshPanel();
    var sc = planEl.querySelector('.plan-card'); if (sc) sc.scrollTop = 0;
  }
  function openPlan(nodeSel) {
    if (!planEl) {
      planEl = document.createElement('div'); planEl.id = 'plan'; planEl.className = 'overlay plan';
      var inner = document.createElement('div'); inner.className = 'card wide plan-card';
      inner.innerHTML = '<div class="badge">🏗 교통시설 관리 — 진단 · 신호 · 무인 단속 · 효과 기록</div><h2>교통시설</h2>' +
        '<div class="dim small">교차로마다 실제 사고로 진단하고, 신호 녹색 시간과 무인 단속 장비를 바꿔 본 뒤 근무하며 효과를 견줍니다. 설정·기록은 기기에만(tg_facil · tg_facilobs).</div>' +
        '<div class="pl-tabs">' + PLAN_TABS.map(function (x) { return '<button class="pl-tab" data-ptab="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div id="planHost"></div><div id="todHost"></div><div id="layerHost"></div><div id="mapHost"></div>';
      var bx = document.createElement('button'); bx.className = 'primary'; bx.textContent = '닫기';
      bx.addEventListener('click', closePlan); inner.appendChild(bx);
      planEl.appendChild(inner); document.body.appendChild(planEl);
      planEl.querySelectorAll('[data-ptab]').forEach(function (b) { b.addEventListener('click', function () { planShow(b.getAttribute('data-ptab')); }); });
    }
    planEl.style.display = 'flex';
    if (facil.obsFlush) facil.obsFlush();
    facil.openPanel(planEl.querySelector('#planHost'), nodeSel && nodeSel.i !== undefined ? nodeSel : null);
    planShow(nodeSel && nodeSel.i !== undefined ? 'node' : planTab);
    setPaused(true, 'plan');
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
  // 지도 선택. 지도를 바꾸면 도로망·이름·랜드마크·사고 자료가 통째로 바뀌므로 다시 불러온다.
  function renderMapPanel(el) {
    if (!el) return;
    var idx = TG.MAPS, cur = city.mapId;
    var h = '<h4>🗺 지도 — ' + esc(city.mapName) + (city.mapBeta ? ' <span class="pl-beta">베타</span>' : '') + '</h4>';
    if (!idx || !idx.maps) {
      h += '<div class="pl-min">지도 목록(data/maps/index.json)을 읽지 못했습니다 — 코드 안 기본 지도로 돌고 있습니다.</div>';
      el.innerHTML = h; return;
    }
    if (idx.tracks) h += '<div class="pl-min">' + esc(idx.tracks) + '</div>';   // 두 갈래를 분리한다(소유자 결정)
    h += '<div class="pl-cams">';
    idx.maps.forEach(function (m) {
      var tag = m.kind === 'twin' ? '🛰 디지털 트윈' : '🎮 놀이·교육';
      h += '<div class="pl-cam"><span>' + esc(m.name) + ' <span class="pl-beta">' + tag + '</span></span>' +
           '<button class="pl-tog' + (m.id === cur ? ' on' : '') + '" data-map="' + esc(m.id) + '"' + (m.id === cur ? ' disabled' : '') + '>' +
           (m.id === cur ? '사용 중' : '이 지도로') + '</button>' +
           '<span class="pl-min">' + esc(m.note || '') + '</span></div>';
    });
    h += '</div>';
    // 트윈을 쓰고 있으면 **무엇이 실측이고 무엇이 아직 아닌지**를 화면에 그대로 보인다 — 시뮬레이션은 그 경계가 분명해야 한다
    var rl = TG.MAP && TG.MAP.realness;
    if (rl) { h += '<h4>🛰 이 지도의 값</h4>';
      ['실측', '설계값', '미구현'].forEach(function (k) { if (!rl[k]) return;
        h += '<div class="pl-min"><b>' + k + '</b> — ' + esc(rl[k].join(' · ')) + '</div>'; }); }
    h += '<div class="pl-min">새 지역을 넣는 방법 · ' + esc(idx.howtoAddMap || '') + '</div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-map]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.disabled) return;
        TG.save.set('map', b.getAttribute('data-map'));
        location.search = '?map=' + encodeURIComponent(b.getAttribute('data-map'));
      });
    });
  }
  function closePlan() { if (planEl) planEl.style.display = 'none'; setPaused(false, 'plan'); }
  G.openPlan = openPlan; G.closePlan = closePlan;
  // 무인 단속 장비가 잡았을 때. 순찰차가 걸리면 경찰이 먼저 지켜야 하므로 감점이다.
  function onCamCatch(e) {
    if (e.player) {
      // (v0.10.47) 경광등·사이렌 켜고 단속·출동 중이면 긴급자동차 특례(제30조 제1호 속도 · 제4호 신호) — 감점하지 않는다. 어린이보호구역 속도는 특례가 없다.
      var schCam = e.kind === 'speed' && city.inSchoolZone && city.inSchoolZone(player.pos.x, player.pos.z);
      if (G.emergExempt && !schCam) { hud.hint('📷 ' + e.name + ' — 긴급 공무 중(경광등·사이렌) · 긴급자동차 특례(제30조) · 감점 없음'); return; }
      // 감점 키는 config.SCORE 에 있는 이름이어야 한다(없는 키를 주면 점수가 NaN 이 된다)
      penalize(e.kind === 'speed' ? 'speeding' : 'redLight', '📷 무인 단속에 걸렸습니다 — ' + e.name + ' ' + e.why, G.emergNeedSiren ? '🚨 단속 추적 중이면 경광등·사이렌을 켠다 — 켜야 긴급자동차 특례(도로교통법 제30조)' : '경찰이 먼저 지킨다');
      TG.audio.bad(); hud.flash();
      return;
    }
    if (layers) layers.mark(e.node, e.kind === 'speed' ? 'brake' : 'red');
    G.stats.camCaught = (G.stats.camCaught || 0) + 1;
    addScore(10, null);
    hud.notice('📷 무인 단속 — ' + e.name + ' ' + DIRN_KO[e.dir] + ' · ' + e.why, 'info', 2600);
    hud.flash();
  }
  function setPaused(on, reason) {
    G.pauseReasons[reason] = on;
    var any = false; for (var k in G.pauseReasons) if (G.pauseReasons[k]) any = true;
    G.paused = any;
    if (reason === 'menu') { hud.showPause(on); document.body.classList.toggle('menu-paused', !!on); }
    if (any) TG.audio.setSiren(false); else if (player && player.siren) TG.audio.setSiren(true);
  }
  G.setPaused = setPaused;
  // ⏱ 근무 시계 — **처음 움직이거나 조작하기 전에는 시계가 서 있고 점수도 변하지 않는다**(2026-09-17 소유자 지시 「시작 전 감점 차단」).
  // 세워 둔 순찰차를 뒤차가 들이받아 달리기도 전에 −40 이 찍혔다. 걷기(0.3m/s) · 가속·후진·조향 · 화면·자판 누름 중 하나면 시계가 선다.
  function clockWatch() {
    if (G.clockOn || G.state !== 'play') return;
    var mv = onFoot() && walker && walker.v > 0.3;   // 차는 속도로 보지 않는다 — 뒤차에 밀려도 속도가 붙는다
    var ct = !onFoot() && player && player.controls && (player.controls.throttle > 0.05 || player.controls.reverse > 0 || Math.abs(player.controls.steer) > 0.15);
    if (mv || ct || G.userActed) G.clockOn = true;
  }
  G.clockWatch = clockWatch;
  function addScore(delta, reason) {
    if (G.auto && G.auto.on()) { if (G.stats) hud.setStops(G.stats.stops); return; }   // 단속 건수는 단말과 같게(v0.10.214) · 🤖 오토 중에는 점수에 넣지 않는다(가점·감점 모두)
    if (!G.clockOn) return;   // 시계가 서 있으면 점수는 그대로다(가점·감점 모두)
    // 점수가 오르내릴 때 손끝에도 알린다 — 화면을 안 보고 있어도 「됐다 / 아니다」가 전해진다(소유자: 햅틱 반응).
    if (isFinite(delta) && delta !== 0) buzz(delta > 0 ? (delta >= 25 ? TG.HAPTIC.ok : TG.HAPTIC.star) : (delta <= -20 ? TG.HAPTIC.bad : TG.HAPTIC.warn));
    if (!isFinite(delta)) return;   // 없는 감점 키를 주면 점수가 NaN 이 되어 HUD·결과 카드가 통째로 깨진다
    G.score += delta; hud.setScore(G.score); hud.setStops(G.stats.stops);
    if (delta) { hud.pop((delta > 0 ? '+' : '') + delta, delta > 0 ? 'good' : 'bad'); if (delta > 0) TG.audio.pop(); }
    if (delta < 0 && reason) { penaltyTotal += delta; penaltyCount[reason] = (penaltyCount[reason] || 0) + 1; }
  }
  G.addScore = addScore; G.selectTarget = function (s) { selectTarget(s); };
  function penalize(key, text, teach) {
    if (G.auto && G.auto.on()) return;
    if (!SCORED[G.mode] && key !== 'crash' && key !== 'pedestrian') { if (teach) hud.hint(teach); return; }   // 자유 주행·서킷: 사고 외 감점 없음(안내만)
    if (G.first && G.first.on && G.first.on() && key !== 'crash' && key !== 'pedestrian') { hud.notice(text + ' — 첫 출근은 감점 없이 알려만 준다', 'info', 2600); if (teach) hud.hint(teach); return; }   // (v0.10.150) 첫 출근 길잡이 동안은 사고 외 감점 없음 — 「첫 판은 실패할 수 없다」(firstshift.js) · 길잡이대로 가속하자마자 과속 −15 로 시작했다(812×375 실측)
    addScore(C.SCORE[key], key); hud.notice(text + ' (' + C.SCORE[key] + ')', 'bad', 2600);
    if (G.crew && (key === 'crash' || key === 'speeding')) G.crew.say(key, 2.8, 40);   // 사수가 짧게 짚는다 if (teach) hud.hint(teach); TG.audio.bad();
    if (G.praise) G.praise.miss();   // 콤보만 끊는다 — 감점은 위에서 이미 했고, 여기서 더 벌하지 않는다
  }
  G.penalize = penalize;
  // 📖 캠페인 장이 판을 차리는 창구(2막·3막) — 장이 코드 안쪽을 직접 만지지 않게 한곳에 둔다
  G.chapterKit = {
    incidentSoon: function (sec) { rules.incT = sec; },                                  // 사고·고장 현장을 곧 낸다(7월 장마)
    weather: function (name) { if (weather && weather.set) weather.set(name); },          // 장의 날씨(비·눈)
    dispatchSoon: function (sec) { if (G.dispatch) G.dispatch.nextT = sec; },             // 112 신고를 곧 넣는다(11월 수능)
    onRing: function () {                                                                  // 순환 고속도로 바깥 차로에서 시작(9월 추석)
      var R = terrain && terrain.ring; if (!R || !player) return false;
      var P = R.P(60); player.teleport(P.x + P.rx * 5.5, P.z + P.rz * 5.5, Math.atan2(P.tx, P.tz)); camInit = false; rules.lastRoad = { x: player.pos.x, z: player.pos.z, h: player.heading };
      return true;
    }
  };
  function onTrafficEvent(kind, car) {
    if (kind === 'incident') {   // 상황실 신고 → 현장으로
      if (G.crew && !(G.drill && G.drill.kind === 'tow')) G.crew.say('incident', 5, 60);   // 견인 연습에서는 「뒤에 방패」 무전이 길잡이(앞에 댄다)와 어긋난다
      if (G.metrics) G.metrics.ev('incident');
      hud.notice('📻 상황실 — 전방 도로에 ' + (car.incident.kind === 'crash' ? '교통사고' : '고장차량') + ' 신고. 확인 바랍니다', 'alert', 4600);
      TG.audio.alert(); TG.audio.say('순찰차, 전방 도로 ' + (car.incident.kind === 'crash' ? '교통사고' : '고장차량') + ' 확인 바랍니다', { kind: 'narrator', queue: true });
      return;
    }
    if (kind === 'witness') {
      if (G.mode === 'kid') return;
      if (G.stopwork && (G.stopwork.active || G.stopwork.cited(car))) return;   // 운전자와 말하는 동안 · 방금 통고서를 받은 차에는 알림을 띄우지 않는다
      // 위험도(T5): 이 자리에서 **무엇이 실제로 일어났는지**를 교차로에 쌓는다 — 신호위반은 red, 횡단보도 보행자 보호 위반은 near.
      if (layers && car.violation && car.violation.node) layers.mark(car.violation.node, car.violation.type === 'pedestrian' ? 'near' : car.violation.type === 'signal' ? 'red' : 'brake');
      var name = { buslane: '버스전용차로 위반', pedestrian: '보행자 보호의무 위반(횡단보도)', signal: '신호위반' }[car.violation.type] || (enforcement && enforcement.nameOf ? enforcement.nameOf(car.violation.type) : car.violation.type);
      (car.violation.also || []).forEach(function (a) { name += ' + ' + (enforcement && enforcement.nameOf ? enforcement.nameOf(a) : a); });   // 함께 위반(킥보드 2인 탑승 + 인명보호장구 미착용)
      if (G.auto && G.auto.mine()) name = '살펴보세요';   // 🎓 연습 오토: 어떤 위반인지는 사람이 판단한다
      hud.notice('위반 의심: ' + name, 'alert', 3200); hud.flash(); TG.audio.shutter(); G.punch = 1; if (G.cinema) G.cinema.lockOn(car, name); if (G.metrics) G.metrics.ev('violationSeen');   // 위반 포착: 카메라 셔터·플래시·줌 펀치 TG.audio.alert(); if (G.stats) G.stats.witnessed++;
    }
  }
  function onPedEvent(kind, p) {
    if (kind === 'jaywalk' && player && G.state === 'play') {
      var d = Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z);
      if (d < 60 && rules.jayCd <= 0) { rules.jayCd = 8; if (!rules.jaySaid) { rules.jaySaid = true; hud.notice('무단횡단 보행자 — 감속', 'warn', 2200); } else hud.hint('무단횡단 보행자 — 경광등 켜고 옆에 서면 계도'); }
    }
  }
  function endShift(reason) {
    if (G.state !== 'play') return;
    if (G.stopwork) G.stopwork.stop();
    if (G.auto) G.auto.off(null, true);
    if (G.first) G.first.stop();
    if (G.metrics && G.state === 'play') G.stats.metrics = G.metrics.end(reason);
    if (G.crew && G.state === 'play') G.crew.now('end');
    if (G.praise && G.praise.markEnd) G.praise.markEnd();   // ☕ 휴식 보너스 시계(v0.10.45)
    G.state = 'end'; player.setSiren(false); TG.audio.setSiren(false); TG.audio.stopTitleTheme(0.4);
    if (TG.audio.stopDutyScore) TG.audio.stopDutyScore(1.2);   // 🎵 근무 스코어도 함께 내린다
    var lessons = { redLight: '신호는 경찰이 먼저 지킨다', speeding: '제한속도 준수 — 정지거리는 속도의 제곱', centerline: '중앙선은 넘지 않는다', crash: '앞차와 2초 이상 — 1초 미만이면 급제동 시 추돌',
                    cornerFail: '코너 진입 전에 속도를 줄인다', pedestrian: onFoot() ? '차도에서는 사람이 진다 — 보행 신호와 횡단보도가 지켜 준다' : '횡단보도 앞에서는 언제나 멈출 준비', water: '도로를 벗어나지 않는다',
                    jaywalk: '차도는 횡단보도로만 건넌다(제10조)', walkRed: '보행 신호(녹색)를 기다렸다가 건넌다(제5조)', junctionJam: '꼬리물기는 진입을 끊어 공간을 먼저 확보한다' };
    var worst = null, wc = 0; for (var k in penaltyCount) if (penaltyCount[k] > wc) { wc = penaltyCount[k]; worst = k; }
    var lesson = worst ? lessons[worst] : (onFoot() ? (walk && walk.crossings ? '보행 신호에 횡단보도로 — 오늘처럼' : '보행 신호를 기다려 횡단보도로 건넌다') : G.stats.stops ? '위반을 직접 목격한 차량만 세운다' : '경광등을 켜고 위반 차량 뒤에 붙으면 우측으로 정차한다');
    if (G.mode === 'kid' && walk) lesson = '⭐ 별 ' + walk.stars + '개 · 🛑 멈춘다 · 👀 본다 · ✋ 손을 든다 · 🚶 걷는다';
    if (onFoot() && walk) G.stats.stops = walk.arrived;
    if (G.mode === 'chase' && chase) { G.stats.chase = chase.log;
      lesson = chase.log.result === 'break' ? '사람이 다칠 위험이 크면 추격을 끊는다 — 무전과 영상이 남는다'
        : chase.log.result === 'caught' ? '무전 전파 + 경광등 + 안전거리 — 이것이 추격의 정석'
        : '무전으로 전파해 두면 놓쳐도 다른 순찰차가 처리한다'; }
    if (G.mode === 'duty' && junction) { G.stats.stops = junction.score.cleared; G.stats.junction = junction.score.cleared;
      lesson = worst ? lesson : '1단계 신호기 수동 조작 → 안 되면 2단계 바깥 차로 차단·꼬리 끊기'; }
    G.stats.score = G.score; G.stats.penalty = penaltyTotal; G.stats.lesson = lesson; G.stats.reason = reason || '';
    var best = TG.save.get('best', null);
    if (!best || G.score > best.score) { best = { score: G.score, stops: G.stats.stops, date: new Date().toISOString().slice(0, 10) }; TG.save.set('best', best); }
    TG.save.set('last', { score: G.score, stops: G.stats.stops, correct: G.stats.correct, penalty: penaltyTotal, date: new Date().toISOString().slice(0, 10) });
    // 별(1~5)·배지: 점수·정답률·감점·계도·별로 계산. 어린이 교실은 딴 별 그대로
    var st = G.stats, kidMode = G.mode === 'kid', badges = [];
    if (kidMode && G.kidCourse && G.kidCourse.isOn()) G.kidCourse.badges().forEach(function (b) { badges.push(b); });
    if (kidMode) { st.stars = Math.max(1, Math.min(5, Math.round((walk ? walk.stars : 0) / 2.4))); if (walk && walk.stars >= 12) badges.push({ text: '🏅 횡단보도 박사', gold: true }); if (walk && (walk.handCross || 0) >= 2) badges.push({ text: '✋ 손 들고 건넜어요' }); if (walk && walk.arrived >= walk.dests.length) badges.push({ text: '🏠 무사히 집까지' }); if (!penaltyCount.pedestrian) badges.push({ text: '🛡 안전 보행' }); }
    else {
      var acc = st.stops ? st.correct / st.stops : 0;
      st.stars = Math.max(1, Math.min(5, Math.round(1 + G.score / 60 + acc * 1.5 + (penaltyTotal >= -10 ? 0.5 : 0))));
      if (!penaltyCount.crash && !penaltyCount.pedestrian && G.mode !== 'walk') badges.push({ text: '🛡 무사고', gold: true });
      if (st.correct >= 5) badges.push({ text: '🚨 단속왕 ' + st.correct + '건', gold: st.correct >= 8 });
      if (acc >= 0.8 && st.stops >= 3) badges.push({ text: '🎯 정확한 판단 ' + Math.round(acc * 100) + '%' });
      if ((st.warned || 0) >= 2) badges.push({ text: '🚸 보행자 지킴이' });
      if ((st.incidents || 0) >= 1) badges.push({ text: '🛠 현장 안전조치', gold: (st.incidents || 0) >= 2 });
      if ((st.dispatchOnTime || 0) >= 1 && !(st.emergFast || 0) && !(st.emergConflict || 0)) badges.push({ text: '🚨 안전한 긴급출동', gold: (st.dispatchOnTime || 0) >= 2 });
      if ((st.videos || 0) >= 2 && !penaltyCount.pursuitBan) badges.push({ text: '📹 원칙대로 대응', gold: true });
      if ((st.radios || 0) >= 3) badges.push({ text: '📡 상황 전파' });
      if (st.chase && st.chase.result === 'break') badges.push({ text: '🛑 중단 판단', gold: true });
      if (st.chase && st.chase.result === 'caught' && !penaltyCount.chaseReckless) badges.push({ text: '🚨 안전한 추격', gold: true });
      if (st.chase && st.chase.safeAwards >= 2) badges.push({ text: '📏 안전거리 ' + st.chase.safeAwards + '회' });
      if ((st.beastUses || 0) >= 1) badges.push({ text: '🔥 비스트 ' + st.beastUses + '회', gold: !penaltyCount.chaseReckless && !penaltyCount.chaseClose });
      if (st.chase && (st.chase.topKmh || 0) > 60) badges.push({ text: '🏁 최고 ' + Math.round(st.chase.topKmh) + 'km/h' + ((st.chase.misses || 0) ? ' · 아슬아슬 ' + st.chase.misses + '회' : '') });
      if ((st.junction || 0) >= 3) badges.push({ text: '🚦 소통 확보 ' + st.junction + '회', gold: (st.junction || 0) >= 5 });
      if (!penaltyCount.redLight && !penaltyCount.speeding && G.mode === 'patrol') badges.push({ text: '🚦 신호·속도 준수' });
      if (walk && walk.crossings >= 4) badges.push({ text: '🚶 모범 보행 ' + walk.crossings + '회' });
      // 🏁 연습 서킷·자유 주행: 기록과 코너 별점을 근무 결과에도 남긴다(점수는 아니다 — 기록만 보여 준다)
      if ((G.mode === 'circuit' || G.mode === 'free') && lap && lap.best) badges.push({ text: '🏁 최고 랩 ' + fmtLap(lap.best) });
      if (G.mode === 'circuit' && coach && (coach.corners || 0) >= 3) badges.push({ text: '⭐ 코너 ' + coach.stars + '별 / ' + coach.corners + '곳', gold: coach.stars >= coach.corners * 2.5 });
    }
    if (G.mode === 'bike' && G.bike && G.bike.badges) G.bike.badges().forEach(function (b) { badges.push(b); });
    // 🔥 크레이지: 관문 수·최고 속도는 배지로, **무시한 신호는 숨기지 않고 그대로** 적는다(연습 모드라고 없던 일이 되지 않는다)
    if (G.mode === 'crazy' && G.crazy && G.crazy.log()) {
      var cz = G.crazy.log();
      badges.push({ text: '🔥 관문 ' + cz.gates + '개', gold: cz.gates >= 8 });
      badges.push({ text: '🏁 최고 ' + Math.round(cz.topKmh) + 'km/h' });
      if (cz.redRun > 0) badges.push({ text: '⚠ 무시한 신호 ' + cz.redRun + '회 — 실제 근무라면 그때마다 감점이다' });
      if (!cz.redRun && cz.gates > 0) badges.push({ text: '🚦 신호를 지키고도 해냈다', gold: true });
    }
    st.badges = badges;
    // ⭐ 근무 별 세 개(재미 설계 #4) — 못 딴 별이 다음 판의 이유가 된다. 경찰 근무(순찰·추격·교차로·도보)에만.
    if (G.mode === 'patrol' || G.mode === 'chase' || G.mode === 'duty' || G.mode === 'walk' || G.mode === 'open') {
      var jobs = (st.stops || 0) + (st.warned || 0) + (st.incidents || 0) + (st.dispatchOnTime || 0) + (st.videos || 0) + (st.junction || 0) + (st.chase && (st.chase.result === 'caught' || st.chase.result === 'break') ? 1 : 0);
      var safe = !penaltyCount.crash && !penaltyCount.pedestrian && penaltyTotal >= -10;
      var story0 = G.story && G.story.summary ? G.story.summary() : null;
      var bonus = (st.perfectStops || 0) > 0 || (st.incidents || 0) > 0 || !!(story0 && (story0.ok || (story0.changed && story0.changed.length))) || !!(st.chase && st.chase.result === 'break');
      st.goals = [
        { t: '맡은 일 처리', ok: jobs > 0, hint: '위반 차량 한 대라도 세워 고지하기' },
        { t: '안전 운전', ok: safe, hint: '사고 없이 · 감점 −10 안쪽' },
        { t: '보너스', ok: bonus, hint: '🏅 완벽한 정차 · 현장 안전조치 · 작전 완료 중 하나' }
      ];
      st.goalStars = st.goals.filter(function (g) { return g.ok; }).length;
      if (G.story && G.story.teaser) st.teaser = G.story.teaser();
    }
    // 🗺 동네 안전 지수 — 이번 근무에 지킨 교차로(결과 카드에 가장 많이 오른 곳)
    if (G.hood) st.hood = G.hood.commit();
    if (G.dex) st.dexNew = G.dex.commit(st);   // 📚 도감 — 처음 채운 칸
    // 📖 캠페인 장 판정 — 목표를 채우면 다음 장이 열리고, 떡밥은 다음 장의 무전으로 바뀐다
    if (G.campaign && G.chapterRun) {
      st.chapter = G.campaign.finish(st, penaltyCount, { penaltyTotal: penaltyTotal, story: G.story && G.story.summary ? G.story.summary() : null, facesFixed: G.story && G.story.faces ? G.story.faces.fixedCount() : 0 });
      if (st.chapter) st.teaser = st.chapter.next;
    }
    // 오답 노트·근무 일지를 결과 카드에 얹는다. finishShift 를 먼저 불러 오늘 판까지 센 값을 보인다.
    if (G.career) {
      var cs = G.career.finishShift({ score: G.score, stops: G.stats.stops, mode: G.mode });
      var wl = G.career.wrongList();
      st.review = wl.length ? wl.slice(0, 3).map(function (w) { return (enforcement && enforcement.nameOf ? enforcement.nameOf(w.id) : w.id) + '(' + w.left + '번 더)'; }).join(' · ') +
        (wl.length > 3 ? ' 외 ' + (wl.length - 3) + '개' : '') + ' — 학습 화면에서 다시 보세요' : '';
      st.career = G.career.line();
    }
    // 🎖 계급·콤보(v0.9.89) — 오늘 얻은 경험치와 다음 계급까지 남은 값
    if (G.praise) {
      var ps = G.praise.summary();
      st.rank = ps.rank; st.rankNext = ps.next; st.rankPct = ps.pct; st.rankXp = ps.xp; st.rankUps = ps.rankUps;
      st.rankPts = ps.points; st.rankImg = ps.img; st.rankGain = Math.floor(ps.total / G.praise.XP_PER_POINT) - Math.floor((ps.total - ps.xp) / G.praise.XP_PER_POINT);
      st.rankLeft = ps.next ? Math.max(0, ps.next.pt - ps.points) : 0; st.bestCombo = ps.combo;
      G.praise.hide();
    }
    // 🔗 사건 사슬 · 👤 아는 얼굴 — 오늘의 작전과, 내가 바꾼 얼굴
    if (G.story && G.story.summary) { st.story = G.story.summary(); G.story.stop(); }
    if (G.daily) st.daily = G.daily.finish();
    if (G.nowRiskPick && TG.NowRisk) { st.nowRisk = TG.NowRisk.line(G.nowRiskPick); st.nowRiskFatal = TG.NowRisk.fatalLine(G.nowRiskPick); }   // 📊 이 근무 자리의 실제 사고   // 📅 오늘의 임무 — 결과 카드에 진행 막대
    if (st.stars >= 4) TG.audio.jingle(st.stars); hud.showEnd(G.stats); hud.setTarget(null);
    endMapLink();
    log('근무 종료: ' + G.score + '점, 단속 ' + G.stats.stops + '건' + (reason ? ' (' + reason + ')' : ''));
  }
  G.endShift = endShift;

  // 📍 지금 어디쯤인가(v0.10.36): 격자 = 가까운 교차로(역) 부근 · 아니면 다음 교차로 방향 / 고속도로 = 가까운 IC 부근. 0.5초마다 한 번 계산
  var whereCache = { t: -1, s: '' };
  function shortNode(nm) { return String(nm || '').replace(/\s*(사거리|교차로|삼거리|오거리)$/, ''); }
  function whereText(frame) {
    var now = traffic ? traffic.time : 0;
    if (now - whereCache.t < 0.5 && now >= whereCache.t) return whereCache.s;
    whereCache.t = now;
    var px = player.pos.x, pz = player.pos.z, s = '';
    if (frame.kind === 'grid') {
      var n = city.nearestNode(px, pz), dn = n ? Math.hypot(n.x - px, n.z - pz) : 1e9;
      if (n && dn < 45) s = shortNode(city.nodeName(n)) + ' 부근';
      else {
        var ah = city.nodeAhead(px, pz, TG.headingToDir(player.heading), 2);
        if (ah) s = shortNode(city.nodeName(ah)) + ' 방향 ' + Math.round(Math.hypot(ah.x - px, ah.z - pz)) + 'm';
        else if (n) s = shortNode(city.nodeName(n)) + ' 부근';
      }
    } else if (frame.kind === 'link' && terrain && terrain.conns) {
      var best = null, bd = 1e9;
      terrain.conns.forEach(function (c) {
        if (!c || !c.pts || !c.pts.length || !c.icName) return;
        var e = c.pts[c.pts.length - 1], dd = Math.hypot(e.x - px, e.z - pz);
        if (dd < bd) { bd = dd; best = c; }
      });
      if (best && bd < 420) s = best.icName + ' 부근';
    }
    whereCache.s = s;
    return s;
  }
  // ---------- 규칙 ----------
  function checkRules(dt, frame) {
    var T = player.telemetry, kmh = player.speedKmh();
    // 긴급자동차 특례는 「본래의 긴급한 용도 + 경광등·사이렌 + 교통안전 주의의무」가 모두 있을 때다(티북 · laws.json emergency).
    // 긴급 용도 = 112 코드0·1 출동 · 단속 대상 추적. 적색은 **서행**하며 지날 수 있고, 속도 특례는 어린이보호구역에 없다(v0.9.53).
    // (v0.10.47) 소유자 「단속을 위해 경찰차가 위반을 해도 되는데 자동으로 점수가 깎인다」 — 눈앞 위반(👁 알림을 띄운 차 · c._cued)을 쫓는 것도 단속 용도로 본다.
    var chasing = !!enforcement.target || traffic.cars.some(function (c) { return !!c.violation || !!c._cued; });
    if (G.emergOn && !player.siren) { G.emergOn = false; var ebx = document.getElementById('btnEmerg'); if (ebx) ebx.classList.remove('on'); if (G.emergHaz && G.setHazard) { G.setHazard(false); G.emergHaz = false; } }   // 경광등이 꺼졌으면(정차 유도 끝 등) 긴급 운행도 끝
    var exempt = player.siren && ((G.dispatch && G.dispatch.emergency()) || chasing || !!G.emergOn);
    if (G.emergOn && !(G.dispatch && G.dispatch.emergency()) && !chasing) { G.emergIdle = (G.emergIdle || 0) + dt; if (G.emergIdle > 60) { G.emergIdle = -60; hud.hint('💭 긴급한 일이 끝났으면 🚨 긴급 운행을 끈다 — 특례는 본래의 긴급한 용도일 때만(대법 2017도12194)'); } } else G.emergIdle = 0;
    G.emergExempt = exempt; G.emergNeedSiren = !player.siren && chasing;   // 무인 카메라 감점도 같은 판정을 쓴다
    var sirenTip = '🚨 단속 추적 중이면 경광등·사이렌을 켠다 — 켜야 긴급자동차 특례(도로교통법 제30조)';
    var schoolNow = city.inSchoolZone ? city.inSchoolZone(player.pos.x, player.pos.z) : false;
    hud.setSection(frame.name, frame.kind === 'off' ? '—' : frame.limit, whereText(frame));
    // 1) 신호위반(격자에서만)
    traffic.control.emerg = null;
    if (frame.kind === 'grid') {
      var d = TG.headingToDir(player.heading), f = TG.DIR_VEC[d];
      var node = city.nodeAhead(player.pos.x, player.pos.z, d, -16);
      // 🚨 긴급 출동(사이렌 + 코드0·1 · 추격) — 앞 교차로 70m 안이면 다른 차가 교차로를 피하여 멈춘다(제29조 제4항).
      //  적색이면 **교차 차량이 멈춘 것을 확인하고** 서행 진입하도록 안내한다(소유자 현장 지시).
      var emRun = player.siren && ((G.dispatch && G.dispatch.emergency()) || !!(G.chase && G.chase.car) || !!G.emergOn);
      if (emRun && node) {
        var dAhead = (node.x - player.pos.x) * f[0] + (node.z - player.pos.z) * f[1];
        if (dAhead > -6 && dAhead < 70) {
          traffic.control.emerg = { node: node, d: d };
          var stE = signals.moveState(node, d, 'S');
          rules.emHintCd = (rules.emHintCd || 0) - dt;
          var dLine = dAhead - city.stopDist(node, d);   // 정지선까지
          if (stE.s === 'red' && dLine < 40 && dLine > 1 && rules.emHintCd <= 0 && G.dispatch) {
            rules.emHintCd = 1.6;
            var moving = G.dispatch.crossConflict(node, d);
            G.emergCheck = moving ? 'wait' : 'clear';
            hud.hintNow(moving ? (G.dispatch.msg('wait') || '🛑 교차 차량 정지 확인') : (G.dispatch.msg('clear') || '✅ 교차 차량 정지') + '(' + C.EMERG_CROSS_KMH + 'km/h 이하)');
          }
        }
      }
      if (node && Math.abs(frame.lateral) < frame.half) {
        var dist = (node.x - player.pos.x) * f[0] + (node.z - player.pos.z) * f[1] - city.stopDist(node, d);
        // 황색 없이 바로 적색이 되면(신호 시각이 건너뛰었다 — 수동 전환·편집·자료 적용) 그 교차로에서는 신호위반으로 보지 않는다(교통 AI 와 같은 규칙)
        var stSeen = signals.moveState(node, d, (player.signal === 'L' && signals.hasLeftFor(node, d)) ? 'L' : 'S');
        if (rules.sigNode === node && rules.sigS === 'green' && stSeen.s === 'red') rules.noFlagNode = node;
        rules.sigNode = node; rules.sigS = stSeen.s;
        if (rules.prevNode === node && rules.prevDist > 0 && dist <= 0 && player.vF > 1.5) {
          // 좌회전 깜빡이를 켜고 보호 좌회전 교차로를 지나면 좌회전 화살표로 판정한다(v0.9.49)
          var st = signals.moveState(node, d, (player.signal === 'L' && signals.hasLeftFor(node, d)) ? 'L' : 'S');
          if (st.s === 'red' && st.elapsed > 0.6 && !exempt && rules.noFlagNode !== node) {
            var code2 = G.dispatch && G.dispatch.active && G.dispatch.active.code === 2 && player.siren;   // 코드2 에 사이렌을 켜도 일반 규칙이다
            if (G.mode === 'crazy' && G.crazy) G.crazy.onRedRun();
            penalize('redLight', '신호위반 — 경찰이 먼저 지킨다', (code2 && G.dispatch.msg('code2')) || (G.emergNeedSiren ? sirenTip : '적색 신호에서는 정지선 앞에 멈춘다')); if (layers) layers.mark(node, 'red');
          }
          else if (st.s === 'red' && exempt && rules.noFlagNode !== node) {
            // 긴급자동차도 교차로는 서행하고, 진행 방향에 보행자·교차 진행 차량이 있으면 멈춘다 — 사이렌을 켰다고 비켜 주리라 믿지 않는다
            var dsp = G.dispatch, conflict = dsp ? dsp.crossConflict(node, d) : false;
            if (conflict) { G.stats.emergConflict = (G.stats.emergConflict || 0) + 1; penalize('emergConflict', '🚨 교차하는 차·보행자가 있는데 적색 교차로에 진입', (dsp && dsp.msg('conflict')) || '교차하는 차·보행자가 있으면 멈춘다'); }
            else if (kmh > C.EMERG_CROSS_KMH) { G.stats.emergFast = (G.stats.emergFast || 0) + 1; penalize('emergFast', '🚨 적색 교차로를 ' + Math.round(kmh) + 'km/h 로 통과', (dsp && dsp.msg('fast')) || '긴급 출동도 교차로는 서행'); }
            else { G.stats.emergSlow = (G.stats.emergSlow || 0) + 1; hud.hint((dsp && dsp.msg('eye')) || '긴급 출동: 교차로는 서행하며 좌우를 확인한다'); }
          }
        }
        rules.prevNode = node; rules.prevDist = dist;
      } else rules.prevNode = null;
    } else rules.prevNode = null;
    // 1-2) 사고다발지(TAAS 레이어): 자료가 있고 레이어를 켰을 때만 알려 준다
    if (layers) {
      var hot = layers.hotAt(player.pos.x, player.pos.z);
      if (hot && rules.hotCd <= 0) {
        rules.hotCd = 14;
        var ht = hot.it;
        var det = (ht.total != null ? ht.total + '건' : '건수 확인 중');
        if (ht.death) det += ' · 사망 ' + ht.death;
        if (ht.serious) det += ' · 중상 ' + ht.serious;
        // 교차로별 집계에는 사고경위(법규위반)가 있다 — 그것을 보여 주는 것이 홍보에 쓸모 있다
        if (ht.violations && ht.violations.length) det += ' · ' + ht.violations.slice(0, 2).map(function (v) { return v[0] + ' ' + v[1]; }).join(' · ');
        // 사망사고 한 건은 건수로 세지 않는다 — 그날의 조건을 그대로 읽어 준다
        if (ht.caseLine) hud.hint('🕯 ' + hot.layer.name + ' — ' + (ht.year || '') + ' · ' + ht.name + ' · ' + ht.caseLine + ' · 위치 근사 · 감속');
        else hud.hint((ht.example ? '⚠ (예시) ' : '⚠ ') + hot.layer.name + ' — ' + (ht.name || '') +
          (ht.year ? ' (' + ht.year + ')' : '') + ' · ' + det +
          (ht.verified ? '' : ' (확인 중)') + (ht.approx ? ' · 위치 근사' : '') + ' · 감속');
      }
      rules.hotCd = Math.max(0, (rules.hotCd || 0) - dt);
    }
    // 2) 과속(구간 제한속도)
    // 속도 특례는 어린이보호구역에 없다 — 긴급 출동이어도 보호구역 제한속도는 그대로다(v0.9.53 · 티북)
    if (frame.kind !== 'off' && kmh > frame.limit + C.SPEED_TOLERANCE_KMH && (!exempt || schoolNow)) {
      rules.speedT += dt;
      if (rules.speedT > 2) { penalize('speeding', '과속(' + frame.name + ' 제한 ' + frame.limit + ') — 경찰이 먼저 지킨다', (exempt && schoolNow && G.dispatch && G.dispatch.msg('school')) || (G.emergNeedSiren ? sirenTip : ('이 속도의 정지거리 ' + Math.round(T.stopDist) + 'm'))); rules.speedT = -10; }
    } else rules.speedT = Math.max(Math.min(rules.speedT, 0), rules.speedT - dt);
    // 3) 중앙선 침범
    var nearNode = frame.kind === 'grid' && city.distToNearestNode(player.pos.x, player.pos.z) < 13;
    // 긴급자동차 특례 제30조 제6호(중앙선 침범 — 경찰용 자동차 포함 · 법령 원문 2026.7.1 시행) — 종전엔 경광등 추적 중에도 감점했다(v0.10.47)
    if (frame.kind !== 'off' && frame.onRoad && !nearNode && !frame.oneWay && frame.lateral < -0.45 && player.vF > 1) {
      rules.clT += dt;
      if (rules.clT > 1.0 && exempt) { rules.clT = -6; hud.hint('🚨 긴급자동차 특례(제30조 제6호) — 중앙선을 넘을 때는 마주 오는 차를 보고 서행(제29조 제3항 주의의무)'); }
      else if (rules.clT > 1.0) { penalize('centerline', '중앙선 침범 — 경찰이 먼저 지킨다', G.emergNeedSiren ? sirenTip : '노란 중앙선 오른쪽으로 달린다'); rules.clT = -6; }
    } else rules.clT = Math.max(Math.min(rules.clT, 0), rules.clT - dt);
    // 4) 코너 한계
    rules.cornerCd -= dt;
    hud.vignette(T.ratio > 0.8 ? (T.ratio - 0.8) * 2.5 : 0);
    if (T.ratio > 0.8 && rules.cornerCd <= -4 && player.vF > 5 && !(G.auto && G.auto.on())) { hud.hint('코너 한계 ' + Math.round(T.ratio * 100) + '% — 속도를 줄이면 그립이 돌아온다'); rules.cornerCd = -3; }
    var offLane = frame.kind !== 'off' && (frame.lateral < -0.6 || frame.lateral > frame.half + 0.3 || player.lastImpact > 2);
    if (T.understeer && offLane && rules.cornerCd <= 0) {
      var safe = Math.sqrt(T.limit / Math.max(1e-4, Math.abs(T.kappa))) * 3.6;
      penalize('cornerFail', '코너 이탈', '이 코너의 안전 속도는 ' + Math.round(Math.min(safe, 150)) + 'km/h였다'); rules.cornerCd = 6;
    }
    // 5) 안전거리
    var lead = leadForPlayer();
    if (lead && T.speed > 2.5 && lead.sec < 6) {
      hud.setGap(lead.sec); rules.gapWarnCd -= dt;
      if (lead.sec < 1 && rules.gapWarnCd <= 0) { hud.hint('앞차와 1초 미만 — 급제동 시 추돌한다'); rules.gapWarnCd = 4; }
      else if (lead.sec < 2 && rules.gapWarnCd <= 0) { hud.hint('앞차와 2초 이상 띄우자'); rules.gapWarnCd = 5; }
    } else hud.setGap(null);
    G.lead = lead;
    // 6) 버스전용차로(플레이어): 안내만
    rules.busHintCd -= dt;
    if (frame.kind === 'grid' && frame.brtLane && !player.siren && kmh > 10 && rules.busHintCd <= 0) { hud.hint('🚌 중앙버스전용차로 — 청색 실선 안 1차로는 버스만(제15조 제3항) · 순찰차도 긴급한 용도가 아니면 2차로로'); rules.busHintCd = 15; }
    if (frame.kind === 'link' && frame.busLane && !player.siren && kmh > 10 && rules.busHintCd <= 0) { hud.hint('1차로는 버스전용차로 — 순찰차도 긴급 상황이 아니면 2차로로'); rules.busHintCd = 15; }
    // (v0.10.146) 운영 시간 밖(경부고속도로 서울 구간 07~21시 밖) — 청색 실선은 그려져 있지만 지금은 전용차로가 아니다(한 번만 알린다 · 1분 간격)
    if (frame.kind === 'link' && frame.busLaneOff && kmh > 10 && rules.busHintCd <= 0) { var bh9 = terrain.busHours && terrain.busHours(); hud.hint('💭 지금은 버스전용차로 운영 시간' + (bh9 && bh9.from != null ? '(' + bh9.from + '~' + bh9.to + '시)' : '') + ' 밖 — 1차로를 달려도 된다'); rules.busHintCd = 60; }
    // 7) 물에 빠짐 → 마지막 도로 위치로
    rules.saveT -= dt;
    if (frame.onRoad && T.speed < 25 && rules.saveT <= 0) { rules.saveT = 0.5; rules.lastRoad = { x: player.pos.x, z: player.pos.z, h: player.heading }; }
    // 8-1) 방향지시등: 회전이 끝나면(헤딩 55° 이상 변화) 또는 8초 뒤 자동 해제. HUD 화살표 깜빡임
    if (player.signal) {
      player.sigAge = (player.sigAge || 0) + dt;
      var turned = Math.abs(TG.wrapAngle(player.heading - (player.sigHead || player.heading))) > 0.96;
      if ((turned && player.sigAge > 1.5) || player.sigAge > 8) { player.signal = null; var bL = document.getElementById('btnSigL'), bR = document.getElementById('btnSigR'); if (bL) bL.classList.remove('active'); if (bR) bR.classList.remove('active'); }
    }
    var sigOnHud = (player.signal || player.hazard) && ((player.sigT * 1.6) % 1) < 0.5, eL = document.getElementById('sigL'), eR = document.getElementById('sigR');
    if (!!sigOnHud !== !!rules.sigWas) { rules.sigWas = !!sigOnHud; if (player.signal || player.hazard) TG.audio.tick(!!sigOnHud); }   // 릴레이 「딱·딱」
    if (eL) eL.classList.toggle('on', !!(sigOnHud && player.signal === 'L')); if (eR) eR.classList.toggle('on', !!(sigOnHud && player.signal === 'R'));
    // 8-2) 플레이어 차로 변경 판정(4차로 격자): 차로 인덱스가 바뀌면 방향지시등 없음 → 감점, 정지선 30m 안(실선) → 감점. 경광등 추격 중은 특례
    if (frame.kind === 'grid' && frame.lanes >= 2 && T.speed > 3) {
      var latJ = frame.lateral > 3.75 ? Math.max(3.8, frame.lateral - (frame.jog || 0)) : frame.lateral;   // 🚧 승강장 구간에서 차선째 비킨 것은 차로 변경이 아니다(v0.10.141)
      var laneNow = city.laneIndexAt(frame.axis, frame.idx, latJ), roadKey = frame.axis + frame.idx;
      if (frame.pkC) {   // 🛣 (v0.10.164) 좌회전 포켓 구간: 차선이 벌어진 만큼 따라간 것은 차로 변경이 아니다 — 포켓(0)과 접근 차로 1 은 원래 1차로, 그다음은 한 칸씩
        laneNow = Math.max(0, player.pkLane(frame) - 1);
        if (!rules.pkHold) rules.laneIdx = laneNow;   // 구간에 드는 첫 프레임(막혔다 풀린 것 포함)도 셈을 다시 잡는다
        rules.pkHold = true;
      } else if (rules.pkHold) { rules.pkHold = false; rules.laneIdx = laneNow; player.pkLock = null; }   // 포켓 구간을 막 벗어남(정지선 너머) — 다시 그은 차로 자리에서 셈을 다시 잡는다(차로 변경이 아니다 · 독립 검수)
      if (rules.laneKey === roadKey && rules.laneIdx !== undefined && laneNow !== rules.laneIdx && !player.siren) {
        // 실선 구간 = 진행 방향 앞 교차로의 정지선까지 30m 안(뒤쪽 교차로는 무관)
        var dLc = TG.headingToDir(player.heading), nLc = city.nodeAhead(player.pos.x, player.pos.z, dLc, 0), fLc = TG.DIR_VEC[dLc];
        var dNode = nLc ? (nLc.x - player.pos.x) * fLc[0] + (nLc.z - player.pos.z) * fLc[1] - city.stopDist(nLc, dLc) : 99;
        // 일반도로 실선 구간 진로변경은 잘 단속하지 않는다(소유자 현장 지시) — 감점하지 않고 안내만 한다
        if (dNode >= 0 && dNode < 30) { if (!rules.solidHintT || rules.solidHintT < traffic.time) { rules.solidHintT = traffic.time + 20; hud.hint('💭 교차로 앞 실선 — 되도록 미리 차로를 정해 둔다'); } }
        else if (!player.signal) penalize('nosignal', '방향지시등 없이 차로 변경', '차로를 바꾸기 3초 전에 방향지시등(, 또는 .)');
        else hud.hint('차로 변경 — 방향지시등 확인');
      }
      rules.laneKey = roadKey; rules.laneIdx = laneNow;
    } else if (frame.kind !== 'grid') { rules.laneKey = null; }
    // 8-3) 감속 시점 안내: 앞 교차로 신호가 적·황이고 정지거리가 남은 거리에 가까워지면 「지금 감속」. 굽은 길은 곡률로 권장 속도.
    rules.brakeCd = (rules.brakeCd || 0) - dt;
    if (rules.brakeCd <= 0 && T.speed > 6 && player.controls.brake < 0.2 && !player.siren) {
      if (frame.kind === 'grid') {
        var dAh = TG.headingToDir(player.heading), nAh = city.nodeAhead(player.pos.x, player.pos.z, dAh, 0);
        if (nAh) {
          var fA = TG.DIR_VEC[dAh], distN = (nAh.x - player.pos.x) * fA[0] + (nAh.z - player.pos.z) * fA[1] - city.stopDist(nAh, dAh), stS = signals.state(nAh, (dAh === 0 || dAh === 2) ? 'v' : 'h');
          if (distN > 0 && (stS.s === 'red' || (stS.s === 'yellow' && distN > 12)) && distN < T.stopDist + (player.easy ? 24 : 14)) { hud.hintNow('지금 감속 — 정지선 ' + Math.round(distN) + 'm · 정지거리 ' + Math.round(T.stopDist) + 'm' + (player.easy ? ' (보조 제동)' : '')); rules.brakeCd = 5; if (player.easy) player.autoBrake = 0.7; }
          else if (distN > 0 && stS.s === 'green' && stS.remain < 3 && distN < T.stopDist + 20 && distN > T.stopDist) { hud.hintNow('곧 황색 — 정지선 ' + Math.round(distN) + 'm, 지금이면 안전하게 설 수 있다'); rules.brakeCd = 6; }
        }
      } else if (frame.kind === 'link' && frame.link) {
        var Lk = frame.link, ii = frame.i, kmax = 0, ki = 0;
        for (var kk = 1; kk <= 18; kk++) { var pk = Lk.P(ii + (frame.dirA ? kk : -kk)); if (pk.kappa > kmax) { kmax = pk.kappa; ki = kk; } }
        if (kmax > 0.016) { var vRec2 = Math.sqrt(player.spec.latMax * 0.9 / kmax), dCurve = ki * 3; if (T.speed > vRec2 * 1.1 && dCurve < T.stopDist + 15) { hud.hintNow('감속 시점 — 앞 코너 권장 ' + Math.round(vRec2 * 3.6) + 'km/h (' + Math.round(dCurve) + 'm 앞)' + (player.easy ? ' (보조 제동)' : '')); rules.brakeCd = 8; if (player.easy) player.autoBrake = 0.45; } }
      }
    }
    // 구덩이·경사에 빠져 못 나오거나(가속해도 3초 이상 제자리) 도로 밖 낮은 곳에 2.5초 이상 있으면 마지막 도로로 복귀
    var pushing = (player.controls.throttle > 0.3 || player.controls.reverse > 0) && T.speed < 0.4;
    rules.stuckT = pushing ? (rules.stuckT || 0) + dt : 0;
    var pit = !frame.onRoad && (player.y < -0.6 || Math.abs(T.slope) > 0.42);
    rules.pitT = pit ? (rules.pitT || 0) + dt : 0;
    var B = city.bounds, outside = player.pos.x < B.x0 || player.pos.x > B.x1 || player.pos.z < B.z0 || player.pos.z > B.z1;
    if (rules.stuckT > 3 || rules.pitT > 2.5 || outside) { rules.stuckT = 0; rules.pitT = 0; recoverToRoad(outside ? '지도 밖 — 마지막 도로 위치로 복귀' : '도로 밖에 빠졌습니다 — 마지막 도로 위치로 복귀'); }
    // 물 빠짐 복귀는 **어느 도로 포장 위도 아닐 때만**. frame.onRoad 만 보면 다리 위에서 차로를 살짝 벗어나도
    // 물로 판정해 뒤로 순간이동시키고, 다시 달리면 또 되돌리는 무한 반복이 된다(한강을 넓히자 드러났다).
    // 다리 상판 위(또는 가장자리 3m 안)에서는 물 복귀를 하지 않는다 — 한강을 넓히자 다리가 길어져,
    // 차로를 살짝 벗어난 순간마다 뒤로 순간이동시키고 다시 달리면 또 되돌리는 반복이 생겼다.
    var qDeck = terrain.nearest(player.pos.x, player.pos.z, true);
    var onDeck = !!(qDeck && qDeck.p.bridge && qDeck.dist <= qDeck.p.half + 3);
    if (terrain.isWater(player.pos.x, player.pos.z) && !frame.onRoad && !city.onRoadAny(player.pos.x, player.pos.z) && !onDeck) {
      addScore(-5, 'water'); hud.notice('도로 이탈(물) — 마지막 도로 위치로 복귀 (-5)', 'bad', 3000); TG.audio.bad();
      player.teleport(rules.lastRoad.x, rules.lastRoad.z, rules.lastRoad.h); camInit = false;
    }
    // 8-4) 고장차량·교통사고 현장: 순찰 근무에서 70~110초마다 하나(처리 중이면 새로 만들지 않는다)
    rules.incT = (rules.incT === undefined ? 25 : rules.incT) - dt;
    if (rules.incT <= 0 && !G.drill && (G.mode === 'patrol' || G.mode === 'open')) {
      rules.incT = 70 + Math.random() * 40;
      var hasInc = traffic.cars.some(function (c) { return c.incident && !c.incident.handled; });
      if (!hasInc && T.speed > 4) traffic.spawnIncident(Math.random() < 0.4 ? 'crash' : 'broken');
    }
    // 9) 철길건널목(§24): 차단기가 내려온 건널목을 지나면 감점. 열려 있어도 일시정지 안내
    rules.railCd = (rules.railCd || 0) - dt;
    if (rail) {
      var rdR = rail.distFor(player.pos.x, player.pos.z, player.heading);
      if (rdR) {
        if (rdR.closed && rules.railPrev !== undefined && rules.railPrev > 0 && rdR.dist <= 0 && !exempt) penalize('railroad', '철길건널목 통과방법 위반 — 차단기가 내려온 건널목 통과', '건널목: 정지선 앞 일시정지 → 좌우 확인 → 통과');
        else if (rdR.closed && rdR.dist > 7 && rdR.dist < T.stopDist + 22 && rules.railCd <= 0 && T.speed > 2) { hud.hintNow('건널목 차단기 — 정지선 ' + Math.round(rdR.dist - 7) + 'm 앞에 정지'); if (player.easy) player.autoBrake = 0.6; rules.railCd = 2.5; }
        else if (!rdR.closed && rdR.dist > 0 && rdR.dist < 45 && rules.railCd <= 0) { hud.hint('철길건널목 — 정지선 앞 일시정지 후 좌우 확인(§24)'); rules.railCd = 20; }
        rules.railPrev = rdR.dist;
      } else rules.railPrev = undefined;
    }
    // 10) 침수 통제(비): 양재천 산책로·잠수교
    rules.floodCd = (rules.floodCd || 0) - dt;
    if (terrain.flood && rules.floodCd <= 0) {
      if (frame.kind === 'link' && terrain.jamsu.link && frame.link === terrain.jamsu.link && frame.link.P(frame.i).bridge) { hud.notice('잠수교 통제 중(수위 상승) — ' + ((frame.link.name || '').split(' · ')[1] || '상판') + ' 상판으로 통행', 'warn', 3200); rules.floodCd = 30; }
      else if (terrain.nearStream(player.pos.x, player.pos.z) && (frame.kind !== 'link' || !frame.onRoad)) { hud.notice('양재천 침수 — 하천변 산책로 통제 중, 다리로 건너세요', 'warn', 3200); rules.floodCd = 20; }
    }
    // 8) 무단횡단 보행자 계도
    rules.jayCd -= dt;
    if (player.siren && T.speed < 0.5) { var wp = peds.tryWarn(player); if (wp) { addScore(8, null); G.stats.warned++; hud.notice('무단횡단 보행자 계도 (+8)', 'good', 2600); hud.hint('횡단보도로 건너도록 안내했다'); TG.audio.good(); } }
  }
  function leadForPlayer() {
    var pf = player.forward(), rx = -pf[1], rz = pf[0], best = null;
    for (var i = 0; i < traffic.cars.length; i++) {
      var c = traffic.cars[i], dx = c.pos.x - player.pos.x, dz = c.pos.z - player.pos.z, along = dx * pf[0] + dz * pf[1], lat = dx * rx + dz * rz;
      if (along <= 0 || along > 90 || Math.abs(lat) > 2.2) continue;
      var cf = [Math.sin(c.heading), Math.cos(c.heading)]; if (cf[0] * pf[0] + cf[1] * pf[1] < 0.5 && c.v > 1) continue;
      var gap = along - (player.len / 2 + c.len / 2);
      if (!best || gap < best.gap) best = { car: c, gap: gap, sec: gap / Math.max(player.telemetry.speed, 0.1) };
    }
    return best;
  }

  // ---------- 충돌 ----------
  function circlesOf(e, len, wid) { var f = [Math.sin(e.heading), Math.cos(e.heading)], off = len / 2 - wid * 0.55; return [{ x: e.pos.x + f[0] * off, z: e.pos.z + f[1] * off }, { x: e.pos.x - f[0] * off, z: e.pos.z - f[1] * off }]; }
  function collisions(dt) {
    rules.crashCd -= dt;
    var pr = player.wid * 0.55;
    for (var i = 0; i < traffic.cars.length; i++) {
      var c = traffic.cars[i];
      if (Math.abs(c.pos.x - player.pos.x) > 12 || Math.abs(c.pos.z - player.pos.z) > 12) continue;
      var pc = circlesOf(player, player.len, player.wid), cc = circlesOf(c, c.len, c.wid), cr = c.wid * 0.55, rr = pr + cr;
      if (c.isBus) { cc.push({ x: c.pos.x, z: c.pos.z }); }
      for (var a = 0; a < 2; a++) for (var b = 0; b < cc.length; b++) {
        var dx = cc[b].x - pc[a].x, dz = cc[b].z - pc[a].z, d2 = dx * dx + dz * dz;
        if (!(d2 < rr * rr) || !(d2 >= 1e-6)) continue;   // NaN 이면 두 조건 모두 거짓 → 건너뛴다(전에는 통과해 플레이어 좌표를 NaN 으로 만들었다)
        var d = Math.sqrt(d2), nx = dx / d, nz = dz / d, ov = rr - d;
        player.pos.x -= nx * ov * 0.6; player.pos.z -= nz * ov * 0.6; c.pos.x += nx * ov * 0.4; c.pos.z += nz * ov * 0.4;
        var cf = [Math.sin(c.heading), Math.cos(c.heading)], closing = (player.vx - cf[0] * c.v) * nx + (player.vz - cf[1] * c.v) * nz;
        if (closing > 0) {
          player.vx -= nx * closing * 0.8; player.vz -= nz * closing * 0.8; player.resync(); c.v = Math.max(0, c.v - closing * 0.3);
          var myPart = player.vx * nx + player.vz * nz;   // 내 차가 그쪽으로 다가간 몫 — 세워 둔 차를 뒤차가 들이받으면 내 사고가 아니다
          if (closing > 2.5 && rules.crashCd <= 0 && myPart < 0.8) { rules.crashCd = 1.5; TG.audio.thump(closing / 10); }
          else if (closing > 2.5 && rules.crashCd <= 0) {
            rules.crashCd = 1.5; TG.audio.thump(closing / 10);
            var teach = (G.lead && G.lead.car === c && G.lead.sec < 1.2) ? '1초 미만 간격에서는 사람의 반응 시간(약 1초) 안에 못 멈춘다' : '차량 접촉 — 속도를 줄이고 간격을 둔다';
            penalize('crash', '차량 접촉', teach); if (chase) chase.onCollateral(); G.lastCrash = { car: c.id, closing: closing, t: performance.now() }; G.shake = Math.min(1.2, closing / 8); buzz(Math.round(60 + Math.min(1, closing / 10) * 160));
          }
        }
      }
    }
    if (player.lastImpact > 3 && rules.crashCd <= 0) { rules.crashCd = 1.5; TG.audio.thump(player.lastImpact / 12); penalize('crash', '구조물 충돌', null); }
    for (var k = 0; k < peds.peds.length; k++) {
      var p = peds.peds[k];
      if (Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < player.radius + 0.5 && player.telemetry.speed > 1.0) {
        if (G.auto && G.auto.on()) { G.auto.brake(); continue; }   // 🤖 오토: 닿으면 선다
        addScore(C.SCORE.pedestrian, 'pedestrian'); hud.notice(p.jayLive ? '보행자 사고 — 신호위반 보행자라도 사람을 치면 근무 종료' : '보행자 사고 — 근무 종료', 'bad', 5000); TG.audio.thump(1);
        endShift('보행자 사고 — 사람을 치면 즉시 임무 실패'); return;
      }
    }
  }

  // ---------- 카메라 ----------
  function updateCamera(dt) {
    var f = player.forward(), sp = player.telemetry.speed, portrait = document.body.classList.contains('portrait');
    if (settings.cam === 'cockpit') {
      // 운전석 눈 위치에서 전방. 차체 피치·롤을 살짝만 따라가고(멀미 방지) 요는 즉시 따른다.
      var E = player.layout.eye, yaw = G.lookYaw || 0;
      // 둘러보기: 눈을 중심으로 머리를 yaw 만큼 돌린 방향(차체 로컬)으로 14m 앞을 본다
      var ld = C.CAM_COCKPIT.lookDown + (portrait ? C.CAM_PORTRAIT_TILT * 0.55 : 0);   // 세로 화면은 조금 더 숙여 소실점을 위로(v0.9.98)
      var aim = yaw - (portrait ? 0.02 : 0.055) * Math.max(0, 1 - Math.abs(yaw) * 2);   // 앞을 볼 때는 가운데 화면 쪽으로 아주 조금 돌아본다
      var eye = player.eyeWorld({ x: E.x + Math.sin(yaw) * 0.05, y: E.y + 0.012, z: E.z - 0.055 }), ahead = player.eyeWorld({ x: E.x + Math.sin(aim) * 14, y: E.y + 0.012 - 14 * Math.tan(ld), z: E.z + Math.cos(aim) * 14 });
      if (!camInit) { camPos.copy(eye); camLook.copy(ahead); camInit = true; }
      var kc = 1 - Math.exp(-30 * dt);
      camPos.lerp(eye, kc); camLook.lerp(ahead, kc);
      camera.position.copy(camPos); camera.lookAt(camLook); camFx(dt);
      world.followSun(player.pos.x, player.pos.z);
      return;
    }
    // PC 와이드(가로 1.6배 이상): 조금 더 뒤·위에서 넓게 본다
    var wide = window.innerWidth / window.innerHeight >= 1.6;
    var back = C.CAM_BACK + 1.0 + sp * C.CAM_BACK_PER_MS + (portrait ? 1.8 : 0) + (wide ? 1.4 : 0), up = C.CAM_UP + 0.4 + sp * 0.02 + (portrait ? 1.4 : 0) + (wide ? 0.5 : 0);
    var tx = player.pos.x - f[0] * back, tz = player.pos.z - f[1] * back, ty = player.y + up;
    // 세로 화면: 전방 도로의 소실점을 화면 위에서 35~45% 에 둔다(v0.9.98) — 바라보는 점을 낮춰 아래 조작 칸 위로 길이 넓게 보이게
    var lx = player.pos.x + f[0] * 7, lz = player.pos.z + f[1] * 7, ly = player.y + 1.0 - (portrait ? C.CAM_PORTRAIT_DROP : 0);
    if (!camInit) { camPos.set(tx, ty, tz); camLook.set(lx, ly, lz); camInit = true; }
    var k = 1 - Math.exp(-C.CAM_LERP * dt);
    camPos.x += (tx - camPos.x) * k; camPos.y += (ty - camPos.y) * k; camPos.z += (tz - camPos.z) * k;
    camLook.x += (lx - camLook.x) * k * 1.4; camLook.y += (ly - camLook.y) * k; camLook.z += (lz - camLook.z) * k * 1.4;
    // 카메라가 지형 밑으로 들어가지 않게
    var gy = terrain.heightAt(camPos.x, camPos.z, walker ? walker.y : player.y) + 1.2; if (camPos.y < gy) camPos.y = gy;
    camera.position.copy(camPos); camera.lookAt(camLook); camFx(dt);
    world.followSun(player.pos.x, player.pos.z);
  }

  // 카메라 감각: 충돌 흔들림(G.shake) · 위반 포착 줌 펀치(G.punch)
  // 📸 객관식이 떠 있는 동안 뒤 화면을 그 위반 장면으로(v0.10.51) — 게임이 멈춰 있어 카메라를 한 번만 옮겨 둔다
  G.inspectShot = function (s) { if (G.inspect && G.inspect.show(s)) { G.inspect.apply(camera); return true; } return false; };
  function camFx(dt) {
    if (G.replay && G.replay.apply(camera)) return;   // 되돌려 보기가 카메라를 잡는다(흔들림·화각 펀치 없이 그대로 보여 준다)
    if (G.stopcam && G.stopcam.apply(camera)) return;   // 🎬 정차 캠 컷
    if (G.stopwork && G.stopwork.apply(camera)) return;   // 👮 하차 단속 — 세운 차와 운전자를 보여 준다
    if (G.iscene && G.iscene.apply(camera)) return;   // 📷 사고 처리 순서를 밟는 동안 현장 화면(v0.10.198)
    if (G.inspect && G.inspect.apply(camera)) return;   // 🔍 확대 보기 — 대상으로 당긴 화면
    // 🚨 속도선·경광등 테두리 — 도보·교실에서는 안 쓴다(아이들 앞은 무대다)
    var fastV = (player && !onFoot() && G.state === 'play') ? TG.clamp((player.speedKmh() - 78) / 70, 0, 1) : 0;
    if (Math.abs(fastV - (G.fastV || 0)) > 0.03) { G.fastV = fastV; document.documentElement.style.setProperty('--fast', (fastV * 0.9).toFixed(2)); }
    document.body.classList.toggle('fastlines', fastV > 0.02);
    document.body.classList.toggle('sirenlit', !!(player && player.siren) && !onFoot() && G.state === 'play');
    G.shake = Math.max(0, (G.shake || 0) - dt * 3); G.punch = Math.max(0, (G.punch || 0) - dt * 1.6);
    if (G.shake > 0) { camera.position.x += (Math.random() - 0.5) * G.shake * 0.5; camera.position.y += (Math.random() - 0.5) * G.shake * 0.3; camera.position.z += (Math.random() - 0.5) * G.shake * 0.5; }
    // 🛞 노면 진동 — 속도가 붙으면 화면이 아주 조금 떨린다(포장 0.035 · 비포장 0.16). 충돌 흔들림(G.shake)과 달리 **늘 작게**.
    //  멀미를 만들지 않도록 상한을 낮게 잡았다(포장 최대 3.5cm) — 이 값은 게임 설계값이다.
    if (player && !onFoot() && G.state === 'play' && !G.paused) {
      var T2 = player.telemetry, vib = TG.clamp((player.speedKmh() - 25) / 120, 0, 1);
      var amp = vib * (T2 && T2.offroad ? 0.16 : 0.035) * (settings.cam === 'cockpit' ? 1.3 : 1);
      G.vibAmp = amp;   // 검사가 읽는 진단값
      if (amp > 0.002) {
        G.vibT = (G.vibT || 0) + dt * (9 + vib * 22);
        camera.position.y += Math.sin(G.vibT * 6.3) * amp;
        camera.position.x += Math.sin(G.vibT * 4.1 + 1.7) * amp * 0.6;
      }
    } else G.vibAmp = 0;
    if (G.cinema) G.cinema.update(dt, camera);   // 🎯 락온 브래킷은 카메라가 정해진 뒤에 붙인다
    var target = chaseFov() + speedFov() - 9 * G.punch;   // 속도가 붙으면 화각이 넓어진다(속도감) — 추격전은 최대 +9도, 그 밖은 +6도(차내 +4도)
    if (Math.abs(camera.fov - target) > 0.05) { camera.fov = target; camera.updateProjectionMatrix(); }
  }
  function recoverToRoad(msg) {
    if (!player || !rules) return;
    hud.notice(msg || '마지막 도로 위치로 복귀', 'info', 3000); TG.audio.ui();
    player.teleport(rules.lastRoad.x, rules.lastRoad.z, rules.lastRoad.h); player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0; player.resync(); camInit = false;
  }
  function update(dt) {
    // 👁 되돌려 보기 동안에는 세상이 멈춘다 — 여기서 걸러야 `TG.test.step` 으로 돌릴 때도 같은 길을 간다
    if (G.replay && G.replay.active()) { G.replay.update(dt); return; }
    clockWatch();
    if (G.stopcam) G.stopcam.update(dt);
    if (G.first) G.first.update(dt);
    if (G.crew) G.crew.update(dt);
    if (G.metrics) G.metrics.update();
    if (G.hood) G.hood.update(dt);
    if (G.dex && G.dex.update && !(G.auto && G.auto.on())) G.dex.update(dt);   // 🏢 장소 도감(v0.10.62)
    // 👥 v0.10.26 — 이 동네의 실제 연령 구성대로 행인이 만들어진다(행안부 동별 자료 · 교차로마다 가까운 동, 근사)
    if (G.pop && G.pop.ready() && !onFoot()) {
      G.popT = (G.popT || 0) - dt;
      if (G.popT <= 0) {
        G.popT = 2;
        var pn = city.nearestNode(player.pos.x, player.pos.z);
        var ph = G.pop.dongHere ? G.pop.dongHere(player.pos.x, player.pos.z) : null;   // 지금 선 자리의 동(v0.10.54) — 없으면 교차로 값
        var pd = ph && ph.dong ? ph.dong : (pn ? G.pop.dongOf(pn) : null);
        peds.ageMix = pd ? G.pop.mix(pd) : null;
        G.popDong = pd ? pd.name : '';
      }
    }
    if (G.inspect) G.inspect.update(dt);
    if (G.crazy) G.crazy.update(dt);
    scoreTick(dt);
    if (G.auto) G.auto.tick(dt);   // 🤖 오토 모드(js/auto.js)
    if (G.state !== 'play') return;
    if (onFoot() && walker) { walkUpdate(dt); return; }
    var psH = document.getElementById('pedSig'); if (psH && !psH.hidden) psH.hidden = true;   // 차 안에서는 보행 신호 표시를 거둔다
    if (G.pedSigState) G.pedSigState = null;
    if (G.poleFaded()) poleFade(1, false);   // 차에 타면 흐린 기둥을 되돌린다
    var inp = input.read();
    player.controls.steer = inp.steer; player.controls.throttle = inp.throttle; player.controls.brake = inp.brake; player.controls.reverse = inp.reverse; player.controls.brakeRev = inp.brakeRev;
    if (G.testOverride) { for (var k in G.testOverride) player.controls[k] = G.testOverride[k]; if (G.testOverride.brakeRev === undefined) player.controls.brakeRev = true; }   // 검사 입력은 자판처럼 본다
    // ⏪ 서서 스틱을 살짝만 당기고 있으면(제동만) 후진하는 법을 한 번 알려 준다
    if (player.controls.brake > 0 && !player.controls.brakeRev && Math.abs(player.vF || 0) < 0.05) { G.revHintT = (G.revHintT || 0) + dt; if (G.revHintT > 1.4 && !G.revHinted) { G.revHinted = true; hud.hintNow('💭 뒤로 가려면 — 스틱을 아래로 끝까지 당긴 채 잠깐(0.6초)'); } } else G.revHintT = 0;
    startLightUpdate(dt);                                  // 🏁 출발 신호등이 켜지는 동안에는 차를 출발선에 붙잡아 둔다
    // ⚠ 여기서 **제동을 물면 안 된다** — 이 게임은 정지 중 제동을 0.08초 누르면 **후진**으로 간다(실측 뒤로 16km/h).
    //    그래서 입력을 모두 0 으로 두고 **출발선에 붙잡아** 둔다.
    if (lap && lap.hold > 0) {
      player.controls.throttle = 0; player.controls.brake = 0; player.controls.reverse = 0; player.controls.steer = 0;
      player.vx = 0; player.vz = 0; player.vF = 0; player.vL = 0; player.stopT = 0;
    }
    var simOn = !!(TG.mode && TG.mode.sim);   // 🧪 시뮬레이션: 운전 보조 끔
    player.assist = !simOn && settings.assist !== false; player.easy = !simOn && settings.easy !== false; player.surfaceFactor = weather.grip; player.windLat = weather.lateralGust(player.heading); player.driveMode = settings.drive || 'normal';
    player.autoBrake = Math.max(0, (player.autoBrake || 0) - dt * 0.4);   // 초보 보조 자동 감속은 안내가 뜰 때 걸리고 서서히 풀린다
    weather.update(dt, camera.position); TG.audio.rain(!!weather.raining); if (vfx) vfx.update(dt);
    if (settings.cam === 'cockpit') { var fr0 = city.frameAt(player.pos.x, player.pos.z, player.heading), sus = 0; for (var si = 0; si < traffic.cars.length; si++) if (traffic.cars[si].violation && traffic.cars[si].violation.seen) sus++; player.mdtInfo = { score: G.score, stops: G.stats.stops, suspects: sus, advice: (function () { var tg = response && response.target(70); return tg ? response.adviceFor(tg) : ''; })(), target: enforcement.state === 'idle' ? '' : enforcement.state === 'yielding' ? '정차 유도 중' : enforcement.state === 'stopped' ? '대상 정차' : enforcement.state === 'release' ? '고지 완료' : '', limit: fr0.limit, section: fr0.name, gap: G.lead ? Math.round(G.lead.gap) + 'm · ' + G.lead.sec.toFixed(1) + 's' : '', time: hud.fmtTime ? hud.fmtTime(G.timeLeft) : '' }; }
    if (!(G.auto && G.auto.drive(dt, inp))) player.update(dt);
    // **도로 밑으로 빠지는 것을 잡아 둔다**(소유자 신고: 「달리다 차가 도로 밑으로 들어가 소리만 나고 안 보인다」).
    // v0.9.57 에서 정적 훑기로는 재현되지 않았다 — 링크 차로 4,076점(지형이 노면보다 높은 곳 최대 0.09m) ·
    // 힌트 연쇄로 걸은 높이 튐 0곳 · 도시 격자 차로에서 노면보다 낮은 지형 0곳.
    // 그래서 **일어나는 순간을 붙잡는다**: 노면보다 0.6m 아래로 0.4초 이상 잠기면 자리·시각을 G.sinkDiag 에 적고
    // 마지막 도로 자리로 되돌린다. 다시 신고가 오면 이 기록으로 재현한다.
    (function () {
      var surf = terrain.heightAt(player.pos.x, player.pos.z, player.y);
      if (player.y < surf - 0.6) {
        G.sinkT = (G.sinkT || 0) + dt;
        if (G.sinkT > 0.4) {
          G.sinkDiag = { x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1), y: +player.y.toFixed(2), surf: +surf.toFixed(2),
                         ground: +terrain.groundAt(player.pos.x, player.pos.z).toFixed(2), kmh: Math.round(player.speedKmh()),
                         frame: city.frameAt(player.pos.x, player.pos.z, player.heading).name, t: Math.round(G.timeLeft), at: Date.now() };
          G.sinkCount = (G.sinkCount || 0) + 1; G.sinkT = 0;
          log('[sink] 도로 밑으로 빠짐 — ' + JSON.stringify(G.sinkDiag));
          recoverToRoad('도로 밑으로 빠져 마지막 도로 자리로 복귀했습니다');
        }
      } else G.sinkT = 0;
    })();
    // 차량 감각: 급가속 배기(내연기관) · 타이어 연기(미끄러짐) · 밤 전조등 플레어

    if (vfx) {
      var Tq = player.telemetry, pf2 = player.forward(), pr2 = [-pf2[1], pf2[0]];
      vfxT = (vfxT || 0) - dt;
      if (vfxT <= 0 && player.spec.powertrain !== 'ev' && player.controls.throttle > 0.7 && Tq.speed < 9 && Tq.speed > 0.3) { vfxT = 0.06; vfx.puff(player.pos.x - pf2[0] * (player.len / 2) + pr2[0] * 0.55, player.y + 0.3, player.pos.z - pf2[1] * (player.len / 2) + pr2[1] * 0.55, -pf2[0] * 1.5 + (Math.random() - 0.5), 0.4, -pf2[1] * 1.5 + (Math.random() - 0.5), 0.9, 1); }
      if (vfxT <= 0 && Tq.skid > 0.35 && Tq.speed > 4) { vfxT = 0.05; for (var wsd = -1; wsd <= 1; wsd += 2) vfx.puff(player.pos.x - pf2[0] * (player.len * 0.3) + pr2[0] * wsd * player.wid * 0.45, player.y + 0.15, player.pos.z - pf2[1] * (player.len * 0.3) + pr2[1] * wsd * player.wid * 0.45, (Math.random() - 0.5) * 1.2, 0.8, (Math.random() - 0.5) * 1.2, 1.2 + Tq.skid, 1.6); }
      if (flares) for (var fl2 = 0; fl2 < flares.length; fl2++) flares[fl2].visible = !!weather.dark && settings.cam !== 'cockpit';
    }
    signals.update(dt); if (rail) rail.update(dt);
    traffic.update(dt, TG.perf.budget(C.TRAFFIC_MAX));
    traffic.separate();
    peds.update(dt, TG.perf.budget(C.PED_MAX));
    if (facil) facil.update(dt, traffic, player, onCamCatch);   // 무인 교통단속 장비
    collisions(dt);
    if (G.state !== 'play') return;
    enforcement.update(dt); if (response) response.update(dt); if (G.dispatch) G.dispatch.update(dt); if (G.story) G.story.update(dt); if (G.director && !G.drill && !(G.auto && G.auto.practice())) G.director.update(dt); if (G.onto && G.onto.tick) { G.onto.tick(dt); if (G.onto.queueTick) G.onto.queueTick(dt); } if (G.daily && !(G.auto && G.auto.on())) G.daily.tick(dt); if (!(G.auto && G.auto.on())) hotEvent(dt);
    if (G.brt && G.brt.on && BRT_MODES.indexOf(G.mode) >= 0) G.brt.update(dt, onFoot() && G.walker ? G.walker : player);   // 🚌 버스·승강장 사람(교실에서는 돌리지 않는다)
    if (G.iscene) {
      G.iscene.update(dt);
      if (G.drill) drillTick(dt);
      var tw = G.iscene.towUpdate(dt);
      if (tw && tw.cut) { var tk8 = G.iscene.towLimit ? G.iscene.towLimit() : null; hud.notice('🪝 견인줄이 끊어졌습니다 — ' + (tk8 ? '시속 ' + tk8 + 'km 이내로 ' : '') + '천천히 끌어야 합니다', 'bad', 3200); TG.audio.bad(); }
      else if (tw && tw.towing && tw.safe) {
        var tcar = G.iscene.towState().car, L3 = (G.laws && G.laws.incidentScene) || null;
        G.iscene.towDone();
        addScore(C.SCORE.towDone || 25, null); G.stats.tows = (G.stats.tows || 0) + 1;
        if (tcar && tcar.incident) { tcar.incident.handled = true; tcar.incident.towed = true; }
        hud.notice('✅ 안전지대까지 끌어냈습니다 (+' + (C.SCORE.towDone || 25) + ') — ' + ((L3 && L3.tow && L3.tow.far) || ''), 'good', 5200);
        hud.pop('🪝 +' + (C.SCORE.towDone || 25), 'good'); TG.audio.jingle(3);
        if (G.praise) { G.praise.cheer('help', 50, { feed: '고장차 견인 🪝', voice: true }); G.praise.medal('tow-help', '끌어내 주었다', 30); }
        TG.audio.say('차량을 안전지대로 이동했습니다', { kind: 'officer', queue: true });
        setTimeout(function () { if (traffic.clearIncidents) traffic.clearIncidents(); }, 5000);
      }

      var gn = gateNear(), go = gn ? gateOther() : null;
      document.body.classList.toggle('gate-near', !!gn);
      if (!gn) { var gpk = document.getElementById('gatePick'); if (gpk && gpk.classList.contains('on')) gpk.classList.remove('on'); }
      if (gn && go) { var gos = gateOthers(), gb = document.getElementById('btnGate');
        if (gb) { var gt = gb.querySelector('span:last-child'); if (gt) gt.textContent = gos.length > 1 ? '지도 고르기' : (go.short || (go.kind === 'twin' ? '트윈으로' : '기본 지도로')); }
        if (!G.gateHintT || G.gateHintT < 0) { G.gateHintT = 6; hud.hint('🛰 관문 — 멈추고 🛰 를 누르면 ' + gos.map(function (m) { return m.short || m.name; }).join(' · ') + ' 로 건너갑니다'); } }
      G.gateHintT = (G.gateHintT || 0) - dt;
      // 순환도로 위에서 관문이 가까워지면 한 번 알린다(표지와 같은 말 · 250m 안)
      if (!gn && terrain.gate && !onFoot() && G.frame && G.frame.link === terrain.ring) {
        var gdd = Math.hypot(player.pos.x - terrain.gate.ring[0], player.pos.z - terrain.gate.ring[1]);
        if (gdd < 250 && gdd > 60 && !(G.gateAnnT > 0)) { G.gateAnnT = 40; hud.hint('🛰 관문 ' + Math.round(gdd / 10) * 10 + 'm — 바깥 차로에서 우측으로 나가면 다른 지도로 건너갑니다'); }
      }
      G.gateAnnT = (G.gateAnnT || 0) - dt;
      var scar = G.sceneCar ? G.sceneCar() : null, cb = document.getElementById('btnCone');
      document.body.classList.toggle('scene-near', !!scar);
      var tb = document.getElementById('btnTow');
      if (tb) { var ts = G.iscene.towState(); tb.classList.toggle('on', !!(ts && ts.connected)); }
      if (cb && scar) { var nx2 = G.iscene.next(scar); cb.classList.toggle('done', nx2.step === 'done'); var ic2 = cb.querySelector('.ico'), tx2 = cb.querySelector('span:last-child');
        if (nx2.ico) { if (ic2) ic2.textContent = nx2.ico; if (tx2) tx2.textContent = nx2.short; }
        else if (ic2) ic2.textContent = nx2.step === 'flare' ? '🔥' : '🚧';
        if (tx2 && !nx2.ico) tx2.textContent = nx2.step === 'flare' ? '불꽃' : nx2.step === 'done' ? '완료' : '라바콘 ' + nx2.closed + '/' + nx2.need; }
    }

    var frame = city.frameAt(player.pos.x, player.pos.z, player.heading); G.frame = frame;
    riskWatch(dt);   // 위험도(T5): 급제동·보행자 근접을 가까운 교차로에 쌓는다
    checkRules(dt, frame);
    sigChip(frame);
    // 하차 근무: 아직 차 안이어도 그 교차로는 돌아가고 있다 — 대기 행렬·꼬리물기를 계속 센다.
    if (G.mode === 'duty' && duty && junction && !walker) {
      junction.update(dt);
      if (junction.boxAnim) junction.boxAnim(dt);
      duty.uiT -= dt;
      if (duty.uiT <= 0) {
        duty.uiT = 0.5;
        var dst = junction.stats(duty.node);
        hud.setSectionText('🔧 ' + city.nodeName(duty.node) + ' — 갓길에 세우고 「하차」 · 대기 ' +
          [0, 1, 2, 3].reduce(function (a, d) { return a + (dst.q[d] ? dst.q[d].n : 0); }, 0) + '대' + (dst.grid ? ' · 꼬리물기 ' + dst.grid : ''));
      }
    }
    if (chase) chaseUpdate(dt);   // 구간 이름 뒤에 갱신해야 추격 줄이 화면에 남는다(전에는 덮어써서 안 보였다)
    updateCamera(dt);
    hud.tick(dt);
    updateSelection();
    // 둘러보기: Q(왼쪽)/E(오른쪽) 누르는 동안, 또는 드래그 중. 놓으면 정면으로 복귀
    var lk = (input.held.KeyQ ? 1 : 0) - (input.held.KeyE ? 1 : 0);
    if (lk !== 0) G.lookYaw = TG.clamp(G.lookYaw + lk * 3.0 * dt, -C.CAM_COCKPIT.lookMax, C.CAM_COCKPIT.lookMax);
    else if (!G.lookHold) G.lookYaw += (0 - G.lookYaw) * Math.min(1, dt * 6);
    var T = player.telemetry;
    hud.setSpeed(player.speedKmh(), T.stopDist, frame.kind === 'off' ? 999 : frame.limit);
    hud.setGear(player.gear);
    minimap.draw(player, traffic.cars, enforcement.target, G.dispatch && G.dispatch.dest ? G.dispatch.dest : null);
    TG.audio.update(dt, TG.clamp(T.speed / player.spec.maxSpeed, 0, 1), player.controls.throttle, T.skid, player.speedKmh(), player.controls.brake > 0 || (player.controls.throttle === 0 && T.speed > 3), T.offroad ? 1 : 0);
    if (G.mode === 'patrol' || G.mode === 'chase' || G.mode === 'crazy') { if (G.clockOn && !(G.auto && G.auto.practice())) G.timeLeft -= dt; hud.setTimer(Math.max(0, G.timeLeft)); if (G.timeLeft <= 0) endShift(G.mode === 'chase' ? '추격전 시간 종료' : G.mode === 'crazy' ? '🔥 시간 종료' : '근무 시간 종료'); }
    else { lapUpdate(dt); if (G.mode === 'circuit') coachUpdate(dt); }
  }

  // 영아 교실의 걸음: **얼음땡**을 그대로 따른다 — 초록불이면 천천히 앞으로, 빨간불이면 선다.
  // 조작은 큰 단추 하나뿐이라(4세·20명 앞) 스틱 입력은 받지 않는다.
  function totMove(dt) {
    var go = !!(G.tot && G.tot.walking && G.tot.walking());
    var crossing = !!(G.tot && G.tot.crossing && G.tot.crossing());   // 횡단보도 위 — 32m 를 건너야 하니 제 속도로 걷는다
    if (walker) walker.gesture = null;
    return { x: 0, y: go ? (crossing ? 0.92 : 0.5) : 0, run: false };
  }
  // 위험도 쌓기(T5). **이 기기에서 달린 결과**다 — 급제동과 보행자 근접을 가까운 교차로(70m 안)에 적는다.
  // 가중·문턱은 게임 설계값이다(법령·통계값이 아니다): 급제동 = 미끄러짐 0.35 넘거나 제동 중 4m/s² 넘게 줄어든 순간.
  var riskT = { brake: 0, near: 0 };
  function riskWatch(dt) {
    if (!layers || !player || onFoot()) return;
    riskT.brake -= dt; riskT.near -= dt;
    var d = TG.headingToDir(player.heading), nd = city.nodeAhead(player.pos.x, player.pos.z, d, 0) || null;
    if (!nd) { var ni = city.nearestNode ? city.nearestNode(player.pos.x, player.pos.z) : null; nd = ni || null; }
    if (nd && Math.hypot(nd.x - player.pos.x, nd.z - player.pos.z) > 70) nd = null;
    var T2 = player.telemetry, sp = T2.speed || 0;
    if (nd && riskT.brake <= 0) {
      var dec = (riskT.prevSp === undefined ? 0 : (riskT.prevSp - sp) / Math.max(0.001, dt));
      if (sp > 4 && (T2.skid > 0.35 || (player.controls.brake > 0.6 && dec > 4))) { riskT.brake = 5; layers.mark(nd, 'brake'); }
    }
    riskT.prevSp = sp;
    if (nd && riskT.near <= 0 && sp > 5.5 && peds && peds.peds) {
      for (var i = 0; i < peds.peds.length; i++) {
        var p = peds.peds[i]; if (!p || !p.pos) continue;
        if (Math.hypot(p.pos.x - player.pos.x, p.pos.z - player.pos.z) < 2.6) { riskT.near = 4; layers.mark(nd, 'near'); break; }
      }
    }
  }
  // ---- 배속(소유자: 「횡단보도에서 기다리는 시간이 너무 길 수 있어서 … 1부터 3배속으로, 0.1 단위와 0.5 단위로」) ----
  // 한 번에 큰 dt 를 넣으면 주행 물리가 튄다 — 0.034초 이하 조각으로 나눠 update 를 여러 번 돈다.
  // 눌림(pressed) 입력은 첫 조각에서만 받고 지운다(한 번 누른 것이 두 번 처리되지 않게).
  function playStep(dt) {
    // 👁 되돌려 보기 동안에는 **세상이 멈춘다** — 카메라만 움직이고 조작은 받지 않는다(아이가 볼 것은 시야뿐이다)
    if (G.replay && G.replay.active()) { update(dt); input.clearPressed(); return; }   // 배속과 무관하게 한 번만(update 안에서 되돌려 보기가 돈다)
    var k = G.timeScale || 1;
    if (k <= 1.0001) update(dt);
    else {
      var total = dt * k, n = Math.max(1, Math.ceil(total / 0.034)), sub = total / n;
      for (var i = 0; i < n; i++) {
        if (G.state !== 'play' || G.paused) break;
        update(sub);
        if (i === 0) input.clearPressed();
      }
    }
    var sw = document.getElementById('sigWait');   // 이번 프레임에 신호 칩을 안 불렀으면(도보·고속도로) 감춘다
    if (sw && !G.sigTick && !sw.hidden) { sw.hidden = true; sw._t = ''; }
    if (!G.sigTick) G.sigAhead = null;
    G.sigTick = false;
    mmAuto(dt);
  }
  function setTimeScale(v) {
    // 0.5~2.0 배(소유자 2026-09-16: 「0.5부터 2.0까지」). **고른 값은 기억한다** — 근무를 새로 시작해도 1배로 돌아가지 않는다.
    v = Math.round(TG.clamp(+v || 1, 0.5, 2) * 20) / 20;   // 0.05 자리로 반올림 — [ ] 의 0.1 단위와 빠른 설정의 0.75 를 둘 다 담는다
    G.timeScale = v;
    var ts = (Math.abs(v * 10 - Math.round(v * 10)) < 1e-6) ? v.toFixed(1) : v.toFixed(2);   // 0.75 를 「0.8」로 보이면 안 된다
    var b = document.getElementById('btnSpeed'); if (b) { b.textContent = '▶ ' + ts + '×'; b.classList.toggle('fast', v > 1); }
    var sv = document.getElementById('speedVal'); if (sv) sv.textContent = ts + '×';
    if (settings.speed !== v) { settings.speed = v; TG.save.set('settings', settings); }
    return v;
  }
  // 진동(소유자: 「게임중 부딛히면 진동도 오고」). 안드로이드 크롬만 된다 — 아이폰 사파리에는 진동 API 가 없어 조용히 넘어간다.
  function buzz(p) {
    if (settings.vibrate === false) return false;
    G.buzzN = (G.buzzN || 0) + 1;
    try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {}
    return true;
  }
  // 🚦 앞 신호 남은 시간(소유자: 「티맵은 신호대기 시간을 보여주는데」). 게임은 모든 신호를 알고 있으니 정확하다.
  // 앞 교차로 정지선까지 180m 안이면 그 접근로의 차량 신호 색과 남은 초를 띄운다. 수동 조작 중이면 초 대신 「수동」.
  function sigChip(frame) {
    var elc = document.getElementById('sigWait'); if (!elc || !player) return;
    G.sigTick = true;
    var txt = '', cls = 'sigwait';
    if (frame && frame.kind === 'grid' && !onFoot()) {
      var d = TG.headingToDir(player.heading), nd = city.nodeAhead(player.pos.x, player.pos.z, d, 0);
      if (nd) {
        var f = TG.DIR_VEC[d], dist = (nd.x - player.pos.x) * f[0] + (nd.z - player.pos.z) * f[1] - city.stopDist(nd, d);
        if (dist > -2 && dist < 180) {
          var st = signals.moveState(nd, d, 'S'), man = signals.isManual && signals.isManual(nd);
          var lt = signals.hasLeftFor && signals.hasLeftFor(nd, d) ? signals.moveState(nd, d, 'L') : null, leftOn = !!(lt && st.s === 'red' && lt.s !== 'red' && !man);
          // 보호 좌회전 현시 동안은 「⬅ 좌회전 녹색 N초 · 직진 적색」 — 직진 차가 화살표를 보고 출발하지 않게(v0.9.49)
          if (leftOn) txt = '⬅ 좌회전 ' + (lt.s === 'green' ? '녹색 ' : '황색 ') + Math.max(0, Math.ceil(lt.remain)) + '초 · 직진 적색 · ' + Math.max(0, Math.round(dist)) + 'm';
          else txt = (st.s === 'green' ? '🟢 녹색 ' : st.s === 'yellow' ? '🟡 황색 ' : '🔴 적색 ') + (man ? '수동 조작 중' : Math.max(0, Math.ceil(st.remain)) + '초') + ' · ' + Math.max(0, Math.round(dist)) + 'm';
          cls = 'sigwait ' + (leftOn ? lt.s : st.s);
          G.sigAhead = { dist: dist, s: leftOn ? lt.s : st.s };   // 지도 자동 접기가 읽는다(v0.10.47)
        }
      }
    }
    if (elc._t !== txt) { elc._t = txt; elc.textContent = txt; elc.className = cls; elc.hidden = !txt; }
  }
  // 🗺 지도 자동 접기(v0.10.47) — 소유자 「지도가 너무 많은 부분을 가린다 · 신호등도 가린다 · 5초에 한 번씩 보여주는 건 어떨까」.
  //  시계로 깜빡이면 5초마다 눈을 끌고 신호를 절반은 여전히 가린다 → **신호가 중요한 때만** 접는다:
  //  앞 정지선 60m 안이거나 신호 앞 90m 안에 서 있을 때 48px 아이콘으로 접고, 지나면 다시 편다. 아이콘을 누르면 10초 펼친다(pinT).
  //  세로 화면은 원래 아이콘이다 — 누르고 펼친 지도가 10초가 지나 신호 앞에 들어서면 스스로 닫는다. 「늘 펼침」은 예전 그대로.
  function mmAuto(dt) {
    var B = document.body, m = settings.mm || 'auto', sa = G.sigAhead, pin = minimap && minimap.pinT > performance.now();
    var sp = player && !onFoot() ? player.speedKmh() : 0;
    var zone = !!sa && (sa.dist < 60 || (sa.dist < 90 && sp < 5));   // sigAhead 는 차에 탔을 때만 채워진다(sigChip)
    var fold = m === 'on' || B.classList.contains('totmode') ? false : m === 'tap' ? !pin : (!pin && zone);
    if (B.classList.contains('mmfold') !== fold) B.classList.toggle('mmfold', fold);
    if (B.classList.contains('portrait') && B.classList.contains('mmopen') && m !== 'on' && !pin && (m === 'tap' || zone)) { B.classList.remove('mmopen'); if (minimap) minimap.zoom = 1; }
    G.mmFold = fold;
  }
  G.mmAuto = mmAuto;
  G.playStep = playStep; G.setTimeScale = setTimeScale; G.buzz = buzz;
  function loop(now) {
    requestAnimationFrame(loop);
    if (G.testFreeze) { lastT = now; return; }   // 검증용 정지(스크린샷을 한 프레임에 고정한다)
    if (G.simBusy) { lastT = now; return; }   // 🧪 시뮬이 화면 밖에서 세상을 돌리는 동안 평소 루프는 손대지 않는다(끼어들면 같은 씨앗도 판마다 달라졌다 · v0.10.126)
    var raw = now - lastT; lastT = now;
    var dt = Math.min(0.05, raw / 1000);
    if (G.hitstop > 0) { G.hitstop -= dt; dt *= 0.03; }   // 히트스톱 — 세운 순간 세상이 멈칫
    if (TG.mode && TG.mode.sim) { G.slowmo = 0; G.hitstop = 0; }   // 🧪 시뮬레이션: 시간을 늦추지 않는다
    if (G.slowmo > 0) { G.slowmo = Math.max(0, G.slowmo - dt); dt *= 0.35; }   // 검거 순간 슬로모션
    if (G.state === 'play') {
      if (!G.paused) { TG.perf.sample(raw); TG.perf.update(dt); playStep(dt); }
      else if (G.pauseReasons.ticket) { enforcement.tickTicket(dt); if (G.auto) G.auto.tickPaused(dt); }
      G.hudhT = (G.hudhT || 0) + dt;
      if (G.hudhT > 0.5) { G.hudhT = 0; hudHeightVar(); portraitHudTick(); if (G.toolsTick) G.toolsTick(0.5); }   // 구간 이름이 길어지면 계기 칸이 한 줄 늘어난다
    } else if (G.state === 'intro') {
      var isnd = document.getElementById('introSound'); if (isnd) isnd.style.display = (TG.audio.running || G.bootGated) ? 'none' : 'block';   // 시작 화면에서 소리를 이미 골랐으면 「터치하면 소리」 안내를 띄우지 않는다(누르면 건너뛴다)
      signals.update(dt); if (rail) rail.update(dt); traffic.player = player; peds.player = player;
      traffic.update(dt, 16); traffic.separate(); peds.update(dt, 12);
      if (cine) {
        var alive = cine.update(dt); intro.t = cine.t;
        player.update(0.0001);
        if (alive === 'old') { G.trailerBad = true; cine.dispose(); startIntro(); }   // 영상이 안 열린다 → 전의 인트로
        else if (!alive) endIntro();
      } else {
        intro.t += dt;
        if (!intro.theme && TG.audio.running) intro.theme = TG.audio.introTheme(intro.t);
        var idx = -1; for (var i = 0; i < intro.lines.length; i++) if (intro.t >= intro.lines[i].at) idx = i;
        if (idx !== intro.idx) { intro.idx = idx; hud.introLines(intro.lines, idx); }
        introCamera(intro.t);
        player.update(0.0001);
        if (intro.t > 15) endIntro();
      }
    } else if (G.state === 'show') {
      G.show.tick(dt);   // 📽 보여주기: 신호·교통·장면만(점수·감점·사건 감독은 돌지 않는다)
    } else if (G.state === 'title' || G.state === 'end') {
      var t = now / 1000 * 0.25;
      if (G.state === 'title') {   // 타이틀이 무음이면 게임이 꺼진 것처럼 보인다 — 소리가 풀리면 조용한 테마를 돌린다
        if (settings.sound && TG.audio.running) TG.audio.titleTheme();
        var isnd2 = document.getElementById('introSound'); if (isnd2) isnd2.style.display = TG.audio.running ? 'none' : 'block';
      }
      if (G.state === 'title') { var tb = Math.sin(t * 1.7) * 0.6; camera.position.set(player.pos.x + Math.cos(t) * (8.5 + tb), player.y + 2.4 + Math.sin(t * 0.8) * 0.7, player.pos.z + Math.sin(t) * (8.5 + tb)); camera.lookAt(player.pos.x, player.y + 0.9, player.pos.z); player.update(0.0001); if (flares) for (var fl3 = 0; fl3 < flares.length; fl3++) flares[fl3].visible = !!weather.dark; if (vfx) vfx.update(dt); }
      else if (walker && onFoot()) walkCamera(dt);
      else if (player) updateCamera(dt);
      signals.update(dt); if (rail) rail.update(dt);
      if (G.state === 'title') { traffic.update(dt, 10); traffic.separate(); peds.update(dt, 8); }
    }
    input.clearPressed();
    if (player && settings.cam === 'cockpit' && G.state === 'play' && !G.paused) player.updateMirrors(renderer, scene);
    if (!noRender) renderFrame();
  }

  function installTestHooks() {
    TG.test = {
      start: function (car) { start(car || 'sedan'); },
      drill: function (k) { return G.startDrill(k); },
      show: function (k) { return G.startShow(k || 'rear'); },
      state: function () {
        var fr = player ? city.frameAt(player.pos.x, player.pos.z, player.heading) : null;
        return { state: G.state, paused: G.paused, score: G.score, stops: G.stats ? G.stats.stops : 0, cars: traffic.cars.length, peds: peds.peds.length,
                 enforcement: enforcement ? enforcement.state : null, perfScale: TG.perf.scale, shadows: TG.perf.shadows, laws: !!G.laws,
                 player: player ? { x: player.pos.x, z: player.pos.z, y: player.y, h: player.heading, kmh: player.speedKmh(), ratio: player.telemetry.ratio, siren: player.siren, offroad: player.telemetry.offroad, gear: player.gear, slope: player.telemetry.slope } : null,
                 frame: fr ? { kind: fr.kind, name: fr.name, lateral: fr.lateral, limit: fr.limit, onRoad: fr.onRoad, busLane: !!fr.busLane } : null,
                 lead: G.lead ? { gap: G.lead.gap, sec: G.lead.sec, carId: G.lead.car.id, carV: G.lead.car.v } : null, lastCrash: G.lastCrash || null,
                 target: enforcement && enforcement.target ? { id: enforcement.target.id, mode: enforcement.target.mode, violation: enforcement.target.violation, x: enforcement.target.pos.x, z: enforcement.target.pos.z, h: enforcement.target.heading } : null };
      },
      enforce: function () { enforce(); },
      setPlayer: function (x, z, heading, speed) { player.teleport(x, z, heading); var f = player.forward(); player.vx = f[0] * speed; player.vz = f[1] * speed; player.resync(); camInit = false; },
      spawnLead: function (gap, speed, cruise) {
        var d = TG.headingToDir(player.heading), f = TG.DIR_VEC[d], r = [-f[1], f[0]], frame = city.laneFrame(player.pos.x, player.pos.z, player.heading);
        var N2 = city.nodeAhead(player.pos.x + f[0] * gap, player.pos.z + f[1] * gap, d, 0), N = city.nodeFrom(N2, (d + 2) % 4) || N2, x, z;
        var lo = city.laneOff(frame.axis, frame.idx, frame.lateral > 4 ? 1 : 0);
        if (frame.axis === 'v') { x = frame.center + r[0] * lo; z = player.pos.z + f[1] * gap; } else { z = frame.center + r[1] * lo; x = player.pos.x + f[0] * gap; }
        var car = traffic.spawn({ at: { x: x, z: z, d: d, node: N }, v: speed, cruise: cruise || speed, violator: false, straight: true, laneIdx: frame.lateral > 4 ? 1 : 0 });
        return car ? car.id : null;
      },
      carById: function (id) { for (var i = 0; i < traffic.cars.length; i++) if (traffic.cars[i].id === id) return traffic.cars[i]; return null; },
      brakeCar: function (id) { var c = this.carById(id); if (c) { c.cruise = 0; c.speedK = 0; } },
      clearTraffic: function () { while (traffic.cars.length) traffic.remove(traffic.cars[0]); },
      clearPeds: function () { while (peds.peds.length) peds.remove(peds.peds[0]); },
      spawnCarAt: function (x, z, d, node, v, violator, straight, pedViolator) { var c = traffic.spawn({ at: { x: x, z: z, d: d, node: node }, v: v, violator: !!violator, straight: straight !== false, pedViolator: !!pedViolator }); return c ? c.id : null; },
      spawnOnLink: function (linkId, i, dirA, lane, v, type) { var L = null; for (var k = 0; k < terrain.links.length; k++) if (terrain.links[k].id === linkId) L = terrain.links[k]; var c = traffic.spawn({ atLink: { link: L, i: i, dirA: dirA }, lane: lane, v: v, type: type, stayRing: true }); return c ? c.id : null; },
      spawnPedAt: function (x, z, axis, coord, side, d, jay) { return !!peds.spawn({ at: { x: x, z: z, axis: axis, coord: coord, side: side, d: d }, jaywalker: !!jay }); },
      setSignal: function (i, j, axis, s) { signals.set(city.nodes[i][j], axis, s); },
      signal: function (i, j, axis) { return signals.state(city.nodes[i][j], axis); },
      override: function (o) { G.testOverride = o; },
      clockHold: function (on) { G.testClockHold = !!on; }, clockOn: function () { return !!G.clockOn; },
      siren: function (on) { if (player.siren !== on) toggleSiren(); },
      dispatch: function (code, i, j) { return G.dispatch ? G.dispatch.call(code, i !== undefined ? city.nodes[i][j] : undefined) : null; },
      setSpawning: function (on) { C.TRAFFIC_MAX = on ? 18 : 0; C.PED_MAX = on ? 22 : 0; },
      simulateSlow: function (ms) { TG.perf.simulateSlow(ms); },
      ticketChoose: function (id) { var b = document.querySelector('#ticketOptions .opt[data-id="' + id + '"]'); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b; },
      ticketClose: function () { hud.closeTicketNow(); },
      node: function (i, j) { return city.nodes[i][j]; },
      link: function (id) { for (var k = 0; k < terrain.links.length; k++) if (terrain.links[k].id === id) return terrain.links[k]; return null; },
      step: function (sec) {
        var n = Math.round(sec * 60);
        for (var i = 0; i < n; i++) {
          if (G.state !== 'play') break;
          if (!G.paused) { TG.perf.sample(1000 / 60); TG.perf.update(1 / 60); update(1 / 60); }
          else if (G.pauseReasons.ticket) { enforcement.tickTicket(1 / 60); if (G.auto) G.auto.tickPaused(1 / 60); }
        }
        return G.state;
      },
      render: function () { renderFrame(); return true; },
      freeze: function (on) { G.testFreeze = !!on; return !!on; },
      info: function () { var r = renderer.info.render; return { calls: r.calls, triangles: r.triangles, frameMs: TG.perf.frameMs }; },
      intro: startIntro, endIntro: endIntro, introCamera: function (t) { if (cine) { cine.jump(t); cine.update(0.0001); } else introCamera(t); renderer.render(scene, camera); },
      introJump: function (t) { if (cine) cine.jump(t); }, cine: function () { return cine; },
      camAt: function (x, y, z, lx, ly, lz) { camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); renderer.render(scene, camera); },
      hintText: function () { return document.getElementById('hint').textContent; },
      noticeText: function () { return document.getElementById('notice').textContent; },
      city: city, traffic: traffic, peds: peds, signals: signals, game: G, input: input, terrain: terrain, camera: camera, pano: function () { return pano; }, settings: settings, resize: resize,
      startMode: function (car, mode) { start(car || 'sedan', mode); }, lap: function () { return lap; }, coach: function () { return coach; }, scenario: function (id) { G.startScenario(id); },
      walker: function () { return walker; }, walk: function () { return walk; }, move: function (m) { G.testMove = m; }, place: function () { return walker ? TG.walkerPlace(city, signals, walker.pos.x, walker.pos.z) : null; },
      sectionText: function () { return document.getElementById('section').textContent; }, targetText: function () { return document.getElementById('target').textContent; },
    };
    log('테스트 훅 설치: TG.test.*');
  }

  // ---------- 관문: 두 지도를 잇는 **유일한 길** ----------
  // 소유자 결정(2026-09-12): 「지금 지도와 게임과는 분리하여 선택하거나 순환도로 넘어 이어지는 길로만 되도록 하고」.
  // 순환도로 밖으로 나가는 길(terrain.gate) 끝에 서서 거의 멈추면 「🛰 건너가기」가 나온다.
  // 건너가면 **판을 새로 연다**(지도는 부팅 때 읽는다) — 그래서 근무는 거기서 끝나고 새 지도에서 다시 시작한다.
  function gateOthers() {   // 건너갈 수 있는 지도 전부(v0.10.40 — 기본·트윈·1:1 셋이 되었다)
    var cur = (city.mapId || 'seocho');
    return ((TG.MAPS && TG.MAPS.maps) || []).filter(function (m) { return m.id !== cur; });
  }
  function gateOther() { return gateOthers()[0] || null; }
  function gateNear() {
    if (!terrain || !terrain.gate || !player || onFoot() || G.state !== 'play') return null;
    var g = terrain.gate, d = Math.hypot(player.pos.x - g.x, player.pos.z - g.z);
    return d < 26 ? { d: d, slow: player.speedKmh() < 18 } : null;
  }
  function gateCross(dry, id) {   // dry: 주소만 돌려준다(검증용 — 실제로 판을 새로 열지 않는다) · id: 고른 지도(없으면 첫째)
    var near = gateNear(); if (!near) { if (!dry) hud.notice('관문은 순환도로 밖으로 나가는 길 끝에 있습니다', 'warn', 2600); return false; }
    if (!near.slow) { if (!dry) hud.notice('관문 앞에서는 속도를 줄입니다', 'warn', 2200); return false; }
    var list = gateOthers(), other = null;
    for (var gi = 0; gi < list.length; gi++) if (!id || list[gi].id === id) { other = list[gi]; break; }
    if (!other) { if (!dry) hud.notice('건너갈 지도가 목록에 없습니다', 'warn', 2600); return false; }
    var url = '?map=' + encodeURIComponent(other.id) + '&enter=gate';
    if (dry) return url;
    TG.save.set('map', other.id);
    hud.notice('🛰 ' + other.name + ' 지도로 건너갑니다 — 새 지도에서 근무를 다시 시작합니다', 'info', 3000);
    TG.haptic(TG.HAPTIC.big); TG.audio.whoosh();
    setTimeout(function () { location.search = url; }, 700);
    return true;
  }
  G.gateNear = gateNear; G.gateCross = gateCross; G.gateOther = gateOther; G.gateOthers = gateOthers;
  // 관문 단추: 갈 곳이 둘 이상이면 고르는 판(#gatePick)을 연다. G 키도 같다.
  function gateTap() {
    var list = gateOthers(), gp = document.getElementById('gatePick');
    var gn0 = gateNear();
    if (list.length < 2 || !gp || !gn0 || !gn0.slow) { if (gp) gp.classList.remove('on'); gateCross(); return; }   // 관문 앞에서 멈췄을 때만 고른다
    if (gp.classList.contains('on')) { gp.classList.remove('on'); return; }
    gp.innerHTML = '<b>🛰 어느 지도로?</b>' + list.map(function (m) {
      return '<button data-gmap="' + m.id + '">' + (m.icon || '🗺') + ' ' + (m.short || m.name) + '</button>'; }).join('');
    gp.classList.add('on');
    gp.querySelectorAll('[data-gmap]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); gp.classList.remove('on'); gateCross(false, b.getAttribute('data-gmap')); });
    });
  }
  G.gateTap = gateTap;

  // 지도 선택: ?map=<id> · 저장된 설정 · 목록의 기본값 순. data/maps/<id>.json 을 **init 전에** 읽어 TG.MAP 에 담는다.
  // 파일을 못 읽으면(file:// 등) 코드 안 기본값 = 첫 지도 「서울 서초구(베타)」 로 그대로 시작한다.
  // 🔗 결과 카드 「🗜 이 자리 실제 자료」 — 근무를 끝낸 자리에서 가장 가까운 교차로를 데이터 압축지도로(같은 자리 열쇠 · 서초 간선 25곳 지도만)
  function endMapLink() {
    var a = document.getElementById('endMap'); if (!a) return; a.style.display = 'none';
    var P = TG.PlaceKey, grid = city.nodes && city.nodes.length === 5 && city.nodes[0].length === 5 && /^seocho(-twin|-full)?$/.test(city.mapId || 'seocho');
    if (!P || !grid) return;
    var me = onFoot() && G.walker ? G.walker.pos : player.pos, n = city.nearestNode(me.x, me.z); if (!n) return;
    P.load(function () { var u = P.mapUrl(n.i, n.j); if (!u) return; a.href = u; a.textContent = '🗜 ' + city.nodeName(n) + ' — 실제 자료(데이터 압축지도)';
      var ln = TG.NowRisk ? TG.NowRisk.nodeLine(n.i, n.j) : '';
      if (ln) { var sm = document.createElement('small'); sm.textContent = ln + ' (TAAS · 둘레 150m 근사 · 공식 위험도 아님)'; a.appendChild(sm); }
      a.style.display = 'block'; });
    // ↑ 지도로 넘기기 전에 그 자리 실제 사고를 한 줄로 먼저(v0.10.137 · 외부 검토 제안 「갑자기 전문가용 지도가 열린다」)
  }
  G.endMapLink = endMapLink;
  function bootMap(done) {
    if (location.protocol.indexOf('http') !== 0) { log('file:// — 지도 파일을 읽지 않고 기본 지도(서초구)로 시작합니다'); done(); return; }
    var shw = showParam(), qs = new URLSearchParams(location.search), want = qs.get('map') || (isTest ? 'seocho' : shw ? (shw === 'junction' ? 'seocho-full' : shw === 'inflow' ? 'seocho' : 'seocho-1to1') : drillParam() ? 'seocho' : TG.save.get('map', null));   // 검사는 지도를 안 적으면 늘 기본 지도(검사 좌표가 그 지도 기준이다)
    // (v0.10.64 · 소유자 「1:1 지도가 메인이지만 선택할 수 있게」) 예전 판에서 기본 지도가 저장된 기기는 **한 번만** 메인(1:1)으로 옮긴다 — 그 뒤 고른 것은 그대로 기억한다
    if (!isTest && !drillParam() && !shw && !qs.get('map') && want === 'seocho' && !TG.save.get('mapMain', null)) { want = null; TG.save.set('map', null); }
    if (!isTest && !drillParam() && !shw) TG.save.set('mapMain', 1);
    if (!isTest && !drillParam() && !qs.get('map') && TG.PlaceKey && TG.PlaceKey.param()) want = 'seocho-full';   // 🔗 ?at= (지도 「여기서 근무해 보기」) — 지도를 안 적었으면 메인 지도에서
    if (qs.get('enter') === 'gate') G.enterGate = true;   // 관문으로 건너온 판 — 시작 자리를 관문 앞으로
    fetch('data/maps/index.json').then(function (r) { return r.json(); }).then(function (idx) {
      TG.MAPS = idx;
      var pick = null;
      // 옛 이름으로 저장해 둔 기기가 있다(seocho-real → seocho-twin). alias 를 같이 본다.
      (idx.maps || []).forEach(function (m) { if (m.id === want || (m.alias || []).indexOf(want) >= 0) pick = m; });
      if (pick && want && pick.id !== want) TG.save.set('map', pick.id);
      if (!pick) (idx.maps || []).forEach(function (m) { if (m.id === (idx['default'] || 'seocho')) pick = m; });
      if (!pick) throw new Error('지도 목록이 비어 있습니다');
      TG.MAP_ENTRY = pick;
      return fetch(pick.file).then(function (r) { return r.json(); }).then(function (m) {
        TG.MAP = m; log('지도: ' + m.name + (m.beta ? ' (베타)' : ''));
        // 🛰 고무판 변환(v0.10.41): 실제 도로 중심선을 읽어 두면 실제 자리(사고·국가유산·역)가 **맞는 블록·모퉁이**에 떨어진다
        if (pick.warp && TG.warp) return fetch(pick.warp).then(function (r) { return r.json(); })
          .then(function (rj) { if (TG.warp.init(rj, m)) log('고무판 변환: 실제 도로 중심선 ' + Object.keys(rj.roads || {}).length + '개'); })
          .catch(function (e) { log('고무판 변환 자료를 못 읽었습니다 — 아핀변환만 씁니다: ' + e.message); });
      });
    }).catch(function (e) { log('지도 파일 로딩 실패 — 기본 지도로 시작합니다: ' + e.message); }).then(done, done);
  }
  // 이름을 start 로 두면 **게임 시작 함수 start(carId, mode) 를 덮어쓴다** — 같은 스코프의 함수 선언은 뒤가 이긴다.
  // 그러면 T.start('sedan') 이 부팅 함수를 부르게 되어 단속·조작이 통째로 죽는다(v0.9.24 에서 실제로 겪었다).
  function bootInit() { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init(); }
  bootMap(bootInit);
})();
