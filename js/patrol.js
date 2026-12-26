// 🏢 지구대 업무 구경(v0.10.189) — T-Book 「🚨 지역경찰」 화면을 업무별로 눈으로 본다. 소유자(2026-12-15): 「티북앱의 지구대 파트 내용을 시뮬레이션 할 수 있게 연계해줘 업무별로 구경만 해도 될 만큼」.
//  3D 를 켜지 않고 바로 열리는 2D 화면(patrol.html). 손대지 않아도 장면이 저절로 흘러가고(자동 재생) 「이전·다음」으로 넘긴다. 게임 규칙(점수·감점)은 없다.
//  · 글(문장·숫자·조문)은 data/laws.json 의 patrol 칸(= T-Book 지역경찰 화면 원문)만 쓴다. tools/showcheck.py 가 원문 그대로인지 대조한다.
//  · 장면 속 사람·물건·자리·말풍선은 이해를 돕는 그림이다(게임 설계) — 화면 맨 아래에도 그렇게 적는다. 실제 처리 절차는 관서·시기별로 다를 수 있다(T-Book 문장 그대로 표시).
//  · 폭력·시신 같은 장면은 그리지 않는다(막대 그림 · 천으로 가린 모습 · 기호). 그림은 전부 코드로 그린다(에셋 0 · 네트워크는 같은 출처의 laws.json 뿐).
(function () {
  'use strict';
  var W = 360, H = 640;
  var cv = document.getElementById('c'), c = cv.getContext('2d'), SC = 1;
  var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif', EMO = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  function F(sz, wt) { return (wt || 700) + ' ' + sz + 'px ' + FONT; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  var P = null;                       // laws.json 의 patrol
  var S = { phase: 'menu', task: 0, step: 0, t: 0, auto: true, all: false, btns: [], doneT: 0 };
  var T = 0, AC = null;

  // ---------- 장면 그림(게임 설계) ----------
  //  항목: ['off|civ|sus|vic|kid|med', x0,y0, x1,y1, {pose,say,delay}]  사람(걸어서 (x0,y0)→(x1,y1))   pose = stand|walk|up|sit
  //        ['lie', x,y, {cloth}]  누운 사람(천으로 가림 = cloth)   ['E', 이모지, x,y,크기, {x0,y0,delay,pulse}]
  //        ['B', 말, x,y, {delay}] 이름표 말풍선    ['T', x0,y0,x1,y1] 폴리스라인   ['A', x0,y0,x1,y1] 화살표(점선)   ['W', x] 칸막이   ['D', x, open] 문   ['LAD', 단계] 사다리
  var SCN = {
    byeonsa: { bg: 'park', st: [
      [['lie', 240, 296], ['civ', 40, 296, 130, 296, { pose: 'walk' }], ['E', '📞', 150, 244, 30, { delay: 1.4 }], ['B', '쓰러져 있어요!', 110, 226, { delay: 1.6 }]],
      [['lie', 240, 296], ['off', -20, 296, 170, 296, { pose: 'walk' }], ['off', -60, 296, 130, 296, { pose: 'walk' }], ['E', '🚑', 320, 250, 44, { x0: 460, delay: .2 }], ['B', '사람이 먼저', 160, 218, { delay: 1.8 }]],
      [['lie', 240, 296, { cloth: 1 }], ['T', 120, 272, 340, 272], ['off', 90, 296, 90, 296], ['B', '폴리스라인', 230, 226, { delay: .8 }], ['B', '백색 천', 300, 196, { delay: 1.4 }]],
      [['lie', 80, 296], ['E', '🚑', 80, 236, 34], ['B', '아직이면 → 119', 90, 206, { delay: .6 }], ['lie', 270, 296, { cloth: 1 }], ['T', 200, 272, 340, 272], ['B', '확인되면 → 현장보존', 262, 206, { delay: 1 }]],
      [['off', 40, 296, 120, 296, { pose: 'walk' }], ['E', '📝', 190, 262, 34, { delay: 1 }], ['E', '➡️', 235, 262, 24, { delay: 1.4 }], ['E', '🕵️', 290, 262, 38, { delay: 1.8 }], ['B', '발생보고 → 형사팀', 215, 208, { delay: 1.6 }]]] },
    knife: { bg: 'street', st: [
      [['sus', 240, 296], ['E', '🔪', 262, 266, 22], ['civ', 50, 296, 50, 296, { pose: 'up' }], ['E', '📞', 92, 244, 28, { delay: .6 }], ['B', '칼을 들고 있어요', 100, 214, { delay: .8 }]],
      [['sus', 262, 296], ['E', '🔪', 284, 266, 22], ['off', -10, 296, 120, 296, { pose: 'walk' }], ['A', 140, 300, 244, 300], ['B', '거리 확보 · 붙지 않는다', 160, 214, { delay: 1.4 }]],
      [['sus', 280, 296], ['E', '🔪', 302, 266, 22], ['civ', 170, 296, 40, 296, { pose: 'walk' }], ['civ', 210, 296, 90, 296, { pose: 'walk' }], ['off', 190, 296, 200, 296], ['B', '일반인을 먼저 물린다', 140, 214, { delay: 1.2 }]],
      [['sus', 80, 296], ['E', '🎒', 70, 262, 26], ['B', '숨겨서 → 경범죄', 90, 206, { delay: .6 }], ['sus', 270, 296], ['E', '🔪', 294, 262, 26, { pulse: 1 }], ['civ', 220, 296, 220, 296, { pose: 'up' }], ['E', '😨', 222, 222, 22], ['B', '드러내어 → 형법', 262, 206, { delay: 1 }]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['off', -20, 296, 70, 296, { pose: 'walk' }], ['E', '🗂️', 200, 262, 32, { delay: 1 }], ['B', '형사기능과 협의', 220, 214, { delay: 1.2 }], ['E', '✍️', 290, 262, 30, { delay: 1.8 }]]] },
    dv: { bg: 'hall', st: [
      [['D', 270, 0], ['E', '🔊', 300, 214, 26, { pulse: 1 }], ['civ', 40, 296, 130, 296, { pose: 'walk' }], ['E', '📞', 150, 244, 28, { delay: 1.2 }], ['B', '옆집에서 소리가 나요', 110, 214, { delay: 1.4 }]],
      [['D', 270, 1], ['off', -10, 296, 190, 296, { pose: 'walk' }], ['off', -50, 296, 150, 296, { pose: 'walk' }], ['B', '문을 열게 한다', 150, 216, { delay: 1.6 }], ['B', '방해는 과태료', 250, 190, { delay: 2.2 }]],
      [['W', 185], ['sus', 110, 296], ['off', 70, 296], ['vic', 260, 296], ['off', 300, 296], ['B', '따로 듣는다', 185, 190, { delay: .8 }]],
      [['sus', 70, 296], ['vic', 190, 296], ['E', '📸', 130, 238, 34, { pulse: 1 }], ['kid', 300, 296], ['E', '❓', 300, 238, 24, { delay: 1 }], ['B', '아이가 있나?', 290, 206, { delay: 1 }]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['E', '📝', 190, 262, 34, { delay: 1 }], ['E', '➡️', 235, 262, 24, { delay: 1.4 }], ['E', '👩‍👧', 290, 262, 38, { delay: 1.8 }], ['B', '발생보고 → 여청계', 215, 208, { delay: 1.6 }]]] },
    stalk: { bg: 'street', st: [
      [['vic', 70, 296], ['E', '📱', 112, 252, 26], ['E', '💬', 140, 226, 22, { delay: .5 }], ['E', '💬', 170, 214, 22, { delay: 1 }], ['sus', 290, 296, 250, 296, { pose: 'walk' }], ['E', '👀', 252, 246, 22], ['B', '계속 따라와요', 90, 196, { delay: 1 }]],
      [['vic', 60, 296], ['sus', 290, 296], ['off', -10, 296, 175, 296, { pose: 'walk' }], ['E', '✋', 214, 252, 30, { delay: 1.8 }], ['B', '제지 · 중단 통보 · 서면경고', 175, 196, { delay: 1.8 }]],
      [['vic', 60, 296], ['off', 110, 296], ['E', '🏠', 40, 236, 30], ['B', '상담·보호소 안내', 80, 200, { delay: .8 }], ['sus', 290, 296], ['E', '📝', 250, 258, 28, { delay: 1.2 }], ['B', '서면경고 기록', 270, 214, { delay: 1.4 }]],
      [['vic', 60, 296], ['sus', 300, 296], ['A', 90, 280, 276, 280], ['B', '100m 이내 접근금지', 180, 252, { delay: .6 }], ['E', '📵', 180, 214, 28, { delay: 1 }], ['B', '전기통신 접근금지', 180, 184, { delay: 1.2 }]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['E', '📝', 180, 262, 32, { delay: 1 }], ['E', '➡️', 222, 262, 24, { delay: 1.4 }], ['E', '👩‍👧', 270, 262, 36, { delay: 1.8 }], ['E', '🔢', 320, 262, 30, { delay: 2.2 }], ['B', '횟수가 곧 죄질', 300, 214, { delay: 2.2 }]]] },
    child: { bg: 'hall', st: [
      [['D', 270, 0], ['E', '😢', 290, 230, 26, { pulse: 1 }], ['civ', 40, 296, 130, 296, { pose: 'walk' }], ['E', '📞', 150, 244, 28, { delay: 1.2 }], ['B', '아이 우는 소리가 나요', 110, 214, { delay: 1.4 }]],
      [['D', 270, 1], ['off', -10, 296, 180, 296, { pose: 'walk' }], ['E', '🔎', 120, 232, 28, { delay: 1.2 }], ['B', '신고이력 조회', 110, 196, { delay: 1.2 }], ['kid', 300, 296], ['E', '🛡️', 300, 238, 24, { delay: 1.8 }]],
      [['W', 200], ['kid', 80, 296], ['off', 130, 296], ['B', '분리해서 듣는다', 100, 196, { delay: .6 }], ['civ', 270, 296], ['sus', 320, 296]],
      [['kid', 90, 296], ['E', '🔍', 190, 252, 32, { pulse: 1 }], ['B', '다른 사건이어도 학대 정황을 함께', 190, 206, { delay: .8 }], ['off', 270, 296]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['E', '📝', 180, 262, 32, { delay: 1 }], ['E', '➡️', 222, 262, 24, { delay: 1.4 }], ['E', '👩‍👧', 268, 262, 36, { delay: 1.8 }], ['E', '🏛️', 320, 262, 34, { delay: 2.2 }], ['B', '여청계 인계 · 기관 연계', 240, 214, { delay: 2 }]]] },
    meal: { bg: 'shop', st: [
      [['civ', 60, 296, 80, 296, { pose: 'up' }], ['E', '🍚', 200, 262, 34], ['sus', 250, 296], ['B', '밥 먹고 돈을 안 내요', 100, 210, { delay: .8 }]],
      [['sus', 250, 296], ['off', -10, 296, 170, 296, { pose: 'walk' }], ['E', '🪪', 120, 236, 30, { delay: 1.6 }], ['B', '인적사항 먼저', 110, 206, { delay: 1.6 }], ['E', '🔎', 300, 236, 28, { delay: 2.2 }], ['B', '신고이력 확인', 300, 206, { delay: 2.2 }]],
      [['sus', 240, 296], ['E', '🍺', 280, 262, 28], ['E', '🥴', 242, 244, 24, { pulse: 1 }], ['off', 190, 296], ['B', '취했으면 보호조치 요건도', 160, 206, { delay: .8 }]],
      [['sus', 80, 296], ['E', '💳', 108, 262, 26], ['B', '소액 · 연락처 → 통고처분', 100, 206, { delay: .6 }], ['sus', 270, 296], ['E', '🔁', 296, 250, 26, { pulse: 1 }], ['B', '동종 이력 → 사기', 262, 206, { delay: 1 }]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['E', '📝', 190, 262, 32, { delay: 1 }], ['E', '➡️', 232, 262, 24, { delay: 1.4 }], ['E', '⚖️', 280, 262, 34, { delay: 1.8 }], ['B', '거부하면 즉결심판', 240, 214, { delay: 1.8 }]]] },
    phish: { bg: 'room', st: [
      [['civ', 120, 296], ['E', '📱', 160, 252, 40], ['E', '⚠️', 200, 220, 30, { pulse: 1 }], ['B', '링크를 눌렀어요', 130, 210, { delay: .6 }]],
      [['civ', 250, 296], ['off', -10, 296, 160, 296, { pose: 'walk' }], ['E', '📸', 210, 244, 34, { delay: 1.4 }], ['B', '증거 캡처 먼저', 190, 202, { delay: 1.4 }], ['E', '📴', 300, 244, 28, { delay: 2 }], ['B', '통신 차단', 310, 202, { delay: 2 }]],
      [['civ', 230, 296], ['off', 150, 296], ['E', '🙂', 232, 250, 26, { delay: .6 }], ['B', '피해는 없습니다', 190, 206, { delay: .8 }]],
      [['E', '☎️', 80, 262, 36], ['B', '118 신고 + 등록', 90, 214, { delay: .6 }], ['E', '🛡️', 250, 262, 36], ['B', '차단 → 캡처 → 백신', 260, 214, { delay: 1 }]],
      [['off', 60, 296, 130, 296, { pose: 'walk' }], ['E', '✅', 210, 262, 34, { delay: 1 }], ['B', '피해 없으면 안내로 종결', 220, 214, { delay: 1 }], ['E', '📝', 300, 262, 28, { delay: 1.8 }], ['B', '명의도용이면 발생보고', 296, 190, { delay: 2 }]]] },
    force: { bg: 'street', st: [
      [['LAD', 1], ['off', 40, 296, 130, 296, { pose: 'walk' }], ['sus', 230, 296], ['B', '지시에 따른다', 180, 206, { delay: .8 }]],
      [['LAD', 2], ['off', 100, 296, 150, 296, { pose: 'walk' }], ['sus', 230, 296, 230, 296, { pose: 'sit' }], ['B', '움직이지 않는다', 190, 214, { delay: .8 }]],
      [['LAD', 3], ['off', 80, 296, 190, 296, { pose: 'walk' }], ['sus', 190, 296, 270, 296, { pose: 'walk' }], ['B', '뿌리치고 이탈', 200, 214, { delay: .8 }]],
      [['LAD', 4], ['off', 100, 296, 140, 296], ['sus', 220, 296, 215, 296, { pose: 'up' }], ['E', '⚠️', 218, 232, 24, { pulse: 1 }], ['B', '신체적 위해 임박', 180, 206, { delay: .8 }]],
      [['LAD', 5], ['off', 60, 296], ['off', 20, 296], ['sus', 250, 296, 250, 296, { pose: 'up' }], ['E', '🚨', 150, 240, 30, { pulse: 1 }], ['B', '급박하지 않으면 낮은 수준부터', 160, 206, { delay: .8 }]]] },
    wanted: { bg: 'street', st: [
      [['E', '🚗', 270, 270, 52], ['sus', 212, 296], ['off', 40, 296, 140, 296, { pose: 'walk' }], ['E', '📱', 162, 250, 24, { delay: 1.2 }], ['E', '🚨', 170, 222, 28, { delay: 1.6, pulse: 1 }], ['B', '조회했더니 수배', 160, 194, { delay: 1.6 }]],
      [['E', '🚗', 300, 270, 52], ['sus', 240, 296], ['off', 150, 296], ['off', -30, 296, 70, 296, { pose: 'walk' }], ['E', '📻', 172, 244, 24, { delay: .6 }], ['B', '지원부터 부른다', 110, 206, { delay: .8 }]],
      [['E', '🚗', 270, 270, 52], ['sus', 190, 296], ['civ', 326, 296], ['off', 100, 296, 148, 296, { pose: 'walk' }], ['off', 40, 296], ['E', '🔑', 168, 244, 26, { delay: 1.2 }], ['B', '열쇠 · 동승자', 230, 204, { delay: 1.4 }]],
      [['sus', 60, 296], ['E', '🔒', 88, 262, 24], ['B', 'A 지명수배 → 체포', 72, 200, { delay: .6 }], ['sus', 180, 296], ['E', '💳', 208, 262, 24], ['B', 'B 형집행 · 납부', 184, 226, { delay: 1 }], ['civ', 300, 296], ['E', '📱', 322, 262, 24], ['B', 'C 폴리폰으로', 296, 200, { delay: 1.4 }]],
      [['off', 40, 296, 100, 296, { pose: 'walk' }], ['E', '📝', 170, 262, 32, { delay: 1 }], ['E', '➡️', 212, 262, 24, { delay: 1.4 }], ['E', '🕵️', 258, 262, 36, { delay: 1.8 }], ['E', '🏛️', 320, 262, 34, { delay: 2.2 }], ['B', 'A 형사팀 · B 징수계', 250, 208, { delay: 2 }]]] },
    idcard: { bg: 'street', st: [
      [['off', 50, 296, 120, 296, { pose: 'walk' }], ['sus', 232, 296], ['E', '🪪', 184, 250, 32, { x0: 232, delay: .8 }], ['E', '❓', 234, 224, 24, { delay: 1.6 }], ['B', '사진이 본인과 다르다', 200, 194, { delay: 1.8 }]],
      [['off', 130, 296], ['sus', 224, 296], ['E', '🪪', 176, 252, 30], ['B', '귀 · 턱선 · 눈썹', 110, 204, { delay: .8 }], ['B', '생년월일은?', 236, 226, { delay: 1.8 }]],
      [['off', 130, 296], ['sus', 224, 296], ['E', '💬', 172, 232, 26, { delay: .4 }], ['E', '😶', 224, 222, 24, { delay: 1.4 }], ['B', '말이 막히면 의심', 200, 190, { delay: 1.6 }]],
      [['sus', 90, 296], ['E', '🪪', 118, 252, 28], ['B', '면허증 → 형법', 96, 206, { delay: .6 }], ['sus', 270, 296], ['E', '🪪', 242, 252, 28], ['B', '주민증 → 주민등록법', 258, 226, { delay: 1 }]],
      [['off', 60, 296, 120, 296, { pose: 'walk' }], ['E', '📸', 172, 248, 32, { pulse: 1 }], ['E', '🪪', 216, 262, 28], ['E', '➡️', 256, 262, 22, { delay: 1.4 }], ['E', '🕵️', 304, 262, 34, { delay: 1.8 }], ['B', '근거 사진 필수', 180, 206, { delay: .8 }]]] },
    card: { bg: 'room', st: [
      [['civ', 120, 296], ['E', '💳', 168, 244, 30, { pulse: 1 }], ['E', '📱', 82, 250, 30], ['E', '💬', 98, 220, 22, { delay: .8 }], ['B', '결제 문자가 온다', 140, 194, { delay: 1 }]],
      [['civ', 240, 296], ['off', -10, 296, 150, 296, { pose: 'walk' }], ['E', '📸', 194, 246, 32, { delay: 1.4 }], ['E', '⛔', 284, 246, 28, { delay: 2 }], ['B', '내역 캡처', 170, 206, { delay: 1.4 }], ['B', '카드 정지', 290, 206, { delay: 2 }]],
      [['off', 60, 296, 140, 296, { pose: 'walk' }], ['E', '🏪', 262, 262, 56], ['E', '📹', 306, 214, 30, { delay: .8, pulse: 1 }], ['B', 'CCTV 보존 요청', 220, 184, { delay: 1 }]],
      [['E', '👛', 48, 262, 34], ['B', '주우면 횡령', 52, 224, { delay: .4 }], ['E', '🏪', 134, 262, 36], ['B', '가게 → 사기', 134, 196, { delay: .9 }], ['E', '🖥️', 226, 262, 36], ['B', '무인 → 컴퓨터사기', 226, 224, { delay: 1.4 }], ['E', '🏧', 314, 262, 36], ['B', 'ATM → 절도', 308, 196, { delay: 1.9 }]],
      [['off', 40, 296, 110, 296, { pose: 'walk' }], ['E', '📝', 190, 262, 32, { delay: 1 }], ['E', '➡️', 232, 262, 24, { delay: 1.4 }], ['E', '🕵️', 290, 262, 38, { delay: 1.8 }], ['B', '건별로 죄명을 적는다', 230, 208, { delay: 1.6 }]]] },
    taxi: { bg: 'street', st: [
      [['E', '🚕', 222, 268, 62, { g3: { z: -6.7 } }], ['civ', 140, 296], ['sus', 308, 296], ['E', '💢', 168, 226, 24, { delay: .8, pulse: 1 }], ['B', '요금을 안 낸다', 140, 196, { delay: 1 }]],
      [['E', '🚕', 60, 268, 60, { x0: 220, g3: { x: 66, x0: -190, z0: -7.0 } }], ['A', 214, 302, 122, 302, { g3: [18, 116] }], ['off', 340, 296, 180, 296, { pose: 'walk' }], ['sus', 250, 296], ['B', '안전한 곳으로', 80, 210, { delay: 1 }], ['B', '인적사항 먼저', 240, 194, { delay: 1.8 }]],
      [['civ', 90, 296], ['off', 170, 296], ['sus', 262, 296], ['E', '💳', 222, 250, 28, { delay: 1 }], ['B', '요금 결제를 다시 권유', 180, 204, { delay: .8 }]],
      [['civ', 70, 296], ['sus', 290, 296], ['E', '🚕', 180, 270, 54], ['B', '돈이 없다 → 연락처', 90, 196, { delay: .6 }], ['B', '이력 있으면 → 사기', 264, 226, { delay: 1.2 }]],
      [['off', 60, 296, 130, 296, { pose: 'walk' }], ['E', '📝', 196, 262, 32, { delay: 1 }], ['E', '✅', 250, 262, 32, { delay: 1.6 }], ['civ', 310, 296], ['B', '대부분 현장 종결', 220, 208, { delay: 1.8 }]]] }
  };

  // ---------- 그리기 도구 ----------
  function rr(x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function text(t, x, y, sz, col, al, wt) { c.font = F(sz, wt); c.fillStyle = col || '#fff'; c.textAlign = al || 'left'; c.textBaseline = 'middle'; c.fillText(t, x, y); }
  function emo(e, x, y, sz) { c.font = sz + 'px ' + EMO; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(e, x, y); }
  function wrap(t, maxW, font) {
    c.font = font; var out = [], words = t.split(' '), cur = '';
    function push(w) { if (c.measureText(w).width <= maxW) { return w; } var line = ''; for (var i = 0; i < w.length; i++) { if (c.measureText(line + w[i]).width > maxW && line) { out.push(line); line = w[i]; } else line += w[i]; } return line; }
    words.forEach(function (w) { var tryL = cur ? cur + ' ' + w : w; if (c.measureText(tryL).width <= maxW) cur = tryL; else { if (cur) out.push(cur); cur = push(w); } });
    if (cur) out.push(cur); return out;
  }
  function tone(f, d) { try { if (!window.__snd) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.value = .05; o.connect(g); g.connect(AC.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + (d || .08)); o.stop(AC.currentTime + (d || .08) + .02); } catch (e) {} }
  window.__snd = true;

  var ROLE = { off: '#2f6fe0', civ: '#8fa3bf', sus: '#b0563c', vic: '#e6b94a', kid: '#7fd1a0', med: '#f3f3f3' };
  /* v0.10.193 막대 인형 → 소유자가 준 그림을 오린 사람(js/patrol-people.js). 그림을 못 읽으면 아래 옛 그림으로 그린다 */
  var PP = window.TG_PATROL_PEOPLE || null, PIM = null; if (PP) { PIM = new Image(); PIM.src = PP.src; }
  var PCELL = { civ: [10, 11], sus: [12, 13], vic: [14, 15], kid: [16, 16], med: [10, 11] };
  function pcell(i, x, y, flip, k, crop) { var w = PP.w / 2 * k, h = PP.h / 2 * k, cr = crop || 1; c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.imageSmoothingQuality = 'high'; c.drawImage(PIM, i * PP.w, 0, PP.w, PP.h * cr, -w / 2, -h + 1.5 * k, w, h * cr); c.restore(); }
  function personPic(x, y, role, pose, moving, dir, n) {
    var walk = moving || pose === 'walk', k = 1.12, i, b = 0; c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x, y + 1, 13 * k, 3.6, 0, 0, 7); c.fill();
    if (role === 'off') { i = walk ? Math.floor(T * 7 + n * 3) % 8 : (n % 3 === 1 ? 18 : Math.floor(T * .4 + n) % 2 ? 9 : 8); pcell(i, x, y, dir < 0, k); return; }
    i = PCELL[role] || PCELL.civ;
    if (pose === 'sit') { pcell(i[0], x, y + 24, dir < 0, k, .62); c.fillStyle = '#26324a'; rr(x - 15, y - 17, 30, 7, 3); c.fill(); c.fillRect(x - 12, y - 11, 4, 12); c.fillRect(x + 8, y - 11, 4, 12); return; }
    if (walk) b = -Math.abs(Math.sin(T * 6)) * 2.4; if (pose === 'up') b = -Math.abs(Math.sin(T * 5)) * 2; c.save(); c.translate(x, y + b); c.rotate(walk ? Math.sin(T * 6) * .045 : pose === 'up' ? Math.sin(T * 7) * .05 : Math.sin(T * 1.3 + n) * .012); pcell(pose === 'up' ? i[1] : i[0], 0, 0, dir < 0, k); c.restore(); }
  function person(x, y, role, pose, tt, moving, dir, n) {
    if (PIM && PIM.complete && PIM.naturalWidth) { personPic(x, y, role, pose, moving, dir || 1, n || 0); return; }
    var s = role === 'kid' ? .68 : 1, col = ROLE[role] || '#8fa3bf', bob = (moving || pose === 'walk') ? Math.sin(T * 9) * 1.4 : 0;
    c.save(); c.translate(x, y + bob);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, -bob + 1, 13 * s, 3.5 * s, 0, 0, 7); c.fill();
    if (pose === 'sit') { y = 0; c.fillStyle = '#26324a'; rr(-9 * s, -14 * s, 18 * s, 6 * s, 3); c.fill(); c.fillStyle = col; rr(-6 * s, -34 * s, 12 * s, 22 * s, 5 * s); c.fill(); head(0, -42 * s, s, role); c.restore(); return; }
    var sw = pose === 'walk' ? Math.sin(T * 9) * 4 * s : 0;
    c.strokeStyle = '#26324a'; c.lineWidth = 4 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-3 * s, -16 * s); c.lineTo(-3 * s + sw, 0); c.moveTo(3 * s, -16 * s); c.lineTo(3 * s - sw, 0); c.stroke();
    c.fillStyle = col; rr(-6.5 * s, -37 * s, 13 * s, 23 * s, 5 * s); c.fill();
    if (role === 'off') { c.fillStyle = '#9fd0ff'; c.fillRect(-1 * s, -33 * s, 2.5 * s, 6 * s); }
    if (role === 'med') { c.fillStyle = '#e33'; c.fillRect(-1 * s, -32 * s, 3 * s, 8 * s); c.fillRect(-3.5 * s, -29.5 * s, 8 * s, 3 * s); }
    c.strokeStyle = col; c.lineWidth = 3.6 * s;
    c.beginPath();
    if (pose === 'up') { c.moveTo(-6 * s, -34 * s); c.lineTo(-11 * s, -54 * s); c.moveTo(6 * s, -34 * s); c.lineTo(11 * s, -54 * s); }
    else { c.moveTo(-6.5 * s, -34 * s); c.lineTo(-9 * s, -19 * s + (pose === 'walk' ? -sw * .6 : 0)); c.moveTo(6.5 * s, -34 * s); c.lineTo(9 * s, -19 * s + (pose === 'walk' ? sw * .6 : 0)); }
    c.stroke();
    head(0, -45 * s, s, role); c.restore();
  }
  function head(x, y, s, role) {
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x, y, 7 * s, 0, 7); c.fill();
    if (role === 'off') { c.fillStyle = '#16306f'; rr(x - 8 * s, y - 11 * s, 16 * s, 6 * s, 2.5 * s); c.fill(); c.fillRect(x - 9 * s, y - 6 * s, 18 * s, 2.2 * s); }
    else if (role === 'med') { c.fillStyle = '#e33'; rr(x - 7 * s, y - 10 * s, 14 * s, 4 * s, 2); c.fill(); }
    else if (role !== 'kid') { c.fillStyle = role === 'sus' ? '#3a2a22' : '#4b3b2e'; c.beginPath(); c.arc(x, y - 2 * s, 7.2 * s, Math.PI, 0); c.fill(); }
    else { c.fillStyle = '#5a3d2a'; c.beginPath(); c.arc(x, y - 3 * s, 7 * s, Math.PI, 0); c.fill(); }
  }
  function lying(x, y, cloth) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 2, 34, 4, 0, 0, 7); c.fill();
    if (PIM && PIM.complete && PIM.naturalWidth) { if (cloth) { c.beginPath(); c.moveTo(-36, 2); c.quadraticCurveTo(-34, -15, -24, -14); c.quadraticCurveTo(-12, -9, 0, -13); c.quadraticCurveTo(18, -14, 30, -9); c.quadraticCurveTo(37, -7, 37, 2); c.closePath(); c.fillStyle = '#eef1f6'; c.fill(); c.strokeStyle = '#8d97a8'; c.lineWidth = 1.2; c.stroke(); c.beginPath(); c.moveTo(-14, -8); c.quadraticCurveTo(-8, -3, -10, 1); c.moveTo(12, -11); c.quadraticCurveTo(16, -5, 13, 1); c.stroke(); } else { c.translate(35, -9); c.rotate(-Math.PI / 2); pcell(14, 0, 0, false, 1.12); } c.restore(); return; }
    if (cloth) { c.fillStyle = '#f4f4f6'; rr(-34, -14, 68, 14, 6); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.stroke(); }
    else { c.fillStyle = ROLE.vic; rr(-20, -13, 44, 12, 5); c.fill(); c.strokeStyle = '#26324a'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(24, -7); c.lineTo(36, -6); c.stroke(); head(-27, -9, 1, 'vic'); }
    c.restore();
  }

  // ---------- 배경 ----------
  function bgDraw(kind, y0, h) {
    var g = c.createLinearGradient(0, y0, 0, y0 + h), f = y0 + h - 40;
    if (kind === 'park') { g.addColorStop(0, '#0e1a33'); g.addColorStop(1, '#1d3550'); c.fillStyle = g; c.fillRect(0, y0, W, h); c.fillStyle = '#1b2a22'; c.fillRect(0, f - 30, W, 80); c.fillStyle = '#243b4f'; c.fillRect(0, f - 44, W, 14); c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, f - 40, W, 2); c.fillStyle = '#5a4630'; c.fillRect(210, f - 20, 70, 6); c.fillRect(214, f - 14, 5, 16); c.fillRect(270, f - 14, 5, 16); emo('🌙', 50, y0 + 36, 26); glow(320, y0 + 70); }
    else if (kind === 'street') { g.addColorStop(0, '#0e1730'); g.addColorStop(1, '#27324a'); c.fillStyle = g; c.fillRect(0, y0, W, h); c.fillStyle = '#2b3447'; c.fillRect(0, f - 30, W, 80); c.fillStyle = '#353f55'; c.fillRect(0, f - 30, W, 6); c.fillStyle = 'rgba(255,255,255,.35)'; for (var i = 0; i < 9; i++) c.fillRect(i * 44 + 8, f + 36, 24, 3); emo('🌃', 60, y0 + 40, 24); glow(300, y0 + 80); glow(40, y0 + 80); }
    else if (kind === 'hall') { g.addColorStop(0, '#3b4056'); g.addColorStop(1, '#4a4f66'); c.fillStyle = g; c.fillRect(0, y0, W, h); c.fillStyle = '#2c3044'; c.fillRect(0, f - 6, W, 60); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, f - 6, W, 3); c.fillStyle = 'rgba(255,220,140,.12)'; c.fillRect(0, y0, W, 10); }
    else if (kind === 'shop') { g.addColorStop(0, '#3a2c28'); g.addColorStop(1, '#4b3a30'); c.fillStyle = g; c.fillRect(0, y0, W, h); c.fillStyle = '#2b211c'; c.fillRect(0, f - 6, W, 60); c.fillStyle = '#6b4a34'; rr(150, f - 28, 100, 10, 4); c.fill(); c.fillRect(160, f - 18, 6, 22); c.fillRect(234, f - 18, 6, 22); emo('🏮', 40, y0 + 30, 24); emo('🏮', 320, y0 + 30, 24); }
    else { g.addColorStop(0, '#2c3a54'); g.addColorStop(1, '#3b4a66'); c.fillStyle = g; c.fillRect(0, y0, W, h); c.fillStyle = '#26324a'; c.fillRect(0, f - 6, W, 60); c.fillStyle = 'rgba(160,200,255,.18)'; rr(40, y0 + 24, 70, 60, 6); c.fill(); }
  }
  function glow(x, y) { var g = c.createRadialGradient(x, y, 2, x, y, 60); g.addColorStop(0, 'rgba(255,220,150,.45)'); g.addColorStop(1, 'rgba(255,220,150,0)'); c.fillStyle = g; c.fillRect(x - 60, y - 60, 120, 120); }

  // ---------- 사실적인 장면(v0.10.200 · js/patrol3d.js) — 여는 동안과 못 여는 기기에서는 2D 그림 그대로 ----------
  var G3 = null, G3S = 'off', DT = 0, GC = document.getElementById('g');
  function open3d() {
    if (G3S !== 'off' || !window.TG || !TG.Patrol3D || !GC || /[?&]2d=1/.test(location.search)) return; G3S = 'load'; var touch = 'ontouchstart' in window, mem = navigator.deviceMemory || 4, m = /[?&]q=(low|mid|high)/.exec(location.search), q = m ? m[1] : touch ? (mem <= 3 ? 'low' : 'mid') : 'high', o, i = 0;
    function no(e) { if (e && window.console) console.error(e); G3S = 'no'; G3 = null; GC.style.display = 'none'; }
    try { o = new TG.Patrol3D(GC, q); } catch (e) { no(e); return; }
    GC.addEventListener('webglcontextlost', function (e) { e.preventDefault(); no(); });
    (function job() { setTimeout(function () { try { if (i < o.jobs.length) { o.jobs[i++](); job(); return; } o.pr = Math.min(window.devicePixelRatio || 1, q === 'low' ? 1.2 : q === 'mid' ? 1.6 : 2); G3 = o; G3S = 'on'; resize(); } catch (e) { no(e); } }, 20); })();
  }
  function badge(e, x, y, sz) { if (/➡|⚠|🚨|✅|⛔/.test(e)) { emo(e, x, y, sz); return; } var r = sz * .60; c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6 * SC; c.shadowOffsetY = 2 * SC; c.fillStyle = 'rgba(255,255,255,.93)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); emo(e, x, y + sz * .03, sz * .74); }

  // ---------- 장면 ----------
  var SY = 56, SH = 270;   // 무대 y · 높이
  function drawScene(task, si, t) {
    var spec = SCN[task.id]; if (!spec) return;
    if (G3) { try { G3.frame(spec.bg, spec.st[si] || [], task.id + si, t, DT, T); c.clearRect(0, SY, W, SH); } catch (e) { if (window.console) console.error(e); G3 = null; G3S = 'no'; GC.style.display = 'none'; } }
    if (!G3) bgDraw(spec.bg, SY, SH);
    c.save(); c.beginPath(); c.rect(0, SY, W, SH); c.clip(); c.translate(0, SY - 56);
    var items = spec.st[si] || [], i, it, mv = ease(t / 2.2), moving = t < 2.2;
    // 바닥 요소(칸막이·문·폴리스라인)
    items.forEach(function (it) {
      if (G3 && G3.takes(it)) return;
      if (it[0] === 'W') { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(it[1] - 3, 120, 6, 190); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(it[1] - 3, 120, 6, 4); }
      else if (it[0] === 'D') { var x = it[1], open = it[2] ? ease((t - .6) / .6) : 0; c.fillStyle = '#5b4636'; rr(x - 22, 150, 44, 148, 3); c.fill(); if (open > 0) { c.fillStyle = '#12151f'; rr(x - 20, 152, 40, 144, 2); c.fill(); c.fillStyle = '#7a5d46'; c.beginPath(); c.moveTo(x - 20, 152); c.lineTo(x - 20 + 40 * (1 - open * .75), 152 + 8 * open); c.lineTo(x - 20 + 40 * (1 - open * .75), 290 - 8 * open); c.lineTo(x - 20, 296); c.closePath(); c.fill(); } else { c.fillStyle = '#e8c36a'; c.beginPath(); c.arc(x + 14, 228, 3, 0, 7); c.fill(); } }
      else if (it[0] === 'T') { var pa = clamp((t - .2) / .8, 0, 1); c.strokeStyle = '#f2c94c'; c.lineWidth = 5; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(it[1], it[2]); c.lineTo(lerp(it[1], it[3], pa), lerp(it[2], it[4], pa)); c.stroke(); c.setLineDash([]); c.fillStyle = '#7a8296'; c.fillRect(it[1] - 2, it[2] - 22, 4, 26); c.fillRect(it[3] - 2, it[4] - 22, 4, 26); }
      else if (it[0] === 'A') { if (G3 && it[5]) it = ['A', it[5].g3[0], it[2], it[5].g3[1], it[4]]; c.strokeStyle = '#ffd35a'; c.lineWidth = 3; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(it[1], it[2]); c.lineTo(it[3], it[4]); c.stroke(); c.setLineDash([]); [[it[1], it[2], 1], [it[3], it[4], -1]].forEach(function (p) { c.fillStyle = '#ffd35a'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 9 * p[2], p[1] - 6); c.lineTo(p[0] + 9 * p[2], p[1] + 6); c.fill(); }); }
      else if (it[0] === 'LAD') { ladder(it[1], t); }
    });
    // 사람
    items.forEach(function (it, n) {
      if (G3 && G3.takes(it)) return;
      if (ROLE[it[0]]) { var o = it[5] || {}, x1 = it[3] === undefined ? it[1] : it[3], y1 = it[4] === undefined ? it[2] : it[4], x = lerp(it[1], x1, mv), y = lerp(it[2], y1, mv), mvg = moving && (it[1] !== x1 || it[2] !== y1); person(x, y, it[0], o.pose || (mvg ? 'walk' : 'stand'), t, mvg, it[5] && it[5].dir || (x1 !== it[1] ? (x1 > it[1] ? 1 : -1) : it[1] > 200 ? -1 : 1), n); }
      else if (it[0] === 'lie') lying(it[1], it[2], (it[3] || {}).cloth && t > .5);
    });
    // 물건·이모지
    items.forEach(function (it) {
      if (it[0] === 'E' && !(G3 && G3.takes(it))) { var o = it[5] || {}, d = o.delay || 0; if (t < d) return; var a = clamp((t - d) / .35, 0, 1), x = it[2], y = it[3]; if (o.x0 !== undefined) { x = lerp(o.x0, it[2], ease((t - d) / 1.6)); } var sc = it[4] * (o.pulse ? 1 + .08 * Math.sin(T * 6) : 1); c.globalAlpha = a; (G3 ? badge : emo)(it[1], x, y - (1 - a) * 6, sc); c.globalAlpha = 1; }
    });
    // 말풍선(맨 위)
    items.forEach(function (it) {
      if (it[0] === 'B') { var o = it[4] || {}, d = o.delay === undefined ? .6 : o.delay; if (t < d) return; var a = clamp((t - d) / .3, 0, 1); bubble(it[1], it[2] - (PIM ? 14 : 0), it[3], a); }
    });
    c.restore();
  }
  function bubble(t, x, y, a) {
    c.globalAlpha = a; c.font = F(12, 800); var w = c.measureText(t).width + 18, bx = clamp(x - w / 2, 4, W - w - 4);
    c.fillStyle = 'rgba(12,16,28,.9)'; rr(bx, y - 12, w, 24, 8); c.fill(); c.strokeStyle = '#ffd35a'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = 'rgba(12,16,28,.9)'; c.beginPath(); c.moveTo(clamp(x, bx + 10, bx + w - 10) - 5, y + 11); c.lineTo(clamp(x, bx + 10, bx + w - 10), y + 18); c.lineTo(clamp(x, bx + 10, bx + w - 10) + 5, y + 11); c.fill();
    text(t, bx + w / 2, y + 1, 12, '#ffe9a8', 'center', 800); c.globalAlpha = 1;
  }
  var LADC = ['#3fbf7f', '#9bcf4a', '#f0c63c', '#f08a3a', '#e5483f'], LADN = ['순응', '소극적 저항', '적극적 저항', '폭력적 공격', '치명적 공격'];
  function ladder(level, t) {
    if (G3) { c.fillStyle = 'rgba(10,16,28,.62)'; rr(290, 84, 66, 214, 10); c.fill(); }
    for (var k = 0; k < 5; k++) {
      var y = 276 - k * 42, on = k < level, cur = k === level - 1, a = on ? 1 : G3 ? .38 : .22;
      c.globalAlpha = a; c.fillStyle = LADC[k]; rr(296, y - 18, 56, 34, 7); c.fill();
      if (cur) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.stroke(); }
      text(LADN[k].replace(' ', '\n').split('\n')[0], 324, y - 4, 10, '#10141f', 'center', 900); text((k + 1) + '단계', 324, y + 8, 10, '#10141f', 'center', 800); c.globalAlpha = 1;
    }
  }

  // ---------- 글 칸 ----------
  var PY = 334, PH = 224;     // 글 칸
  function stepOf() { var tk = P.tasks[S.task]; return tk.steps[S.step]; }
  function layout(st, sz, maxW) {
    var lh = Math.round(sz * 1.5), out = [], h = 0, font = F(sz, 600), i;
    st.text.forEach(function (t) { var ls = wrap(t, maxW, font); out.push({ k: 't', ls: ls }); h += ls.length * lh + 6; });
    var tfont = F(sz - 1, 700);
    if (st.warn) { var ls = wrap('⚠ ' + st.warn, maxW - 16, tfont); out.push({ k: 'w', ls: ls }); h += ls.length * lh + 14; }
    if (st.note) { var ls2 = wrap(st.note, maxW, F(10, 500)); out.push({ k: 'n', ls: ls2 }); h += ls2.length * 14 + 4; }
    return { items: out, h: h, lh: lh, font: font, tfont: tfont };
  }
  function drawText(st) {
    var maxW = W - 36, L = null, sz;
    for (sz = 16; sz >= 11; sz--) { L = layout(st, sz, maxW); if (L.h <= PH - 38) break; }
    c.fillStyle = 'rgba(255,255,255,.06)'; rr(8, PY - 4, W - 16, PH + 4, 14); c.fill();
    c.fillStyle = '#1f3f7a'; rr(14, PY + 2, c.measureText(st.title).width + 22, 24, 12); c.fill();
    c.font = F(13, 900); var tw = c.measureText(st.title).width; c.fillStyle = '#1f3f7a'; rr(14, PY + 2, tw + 22, 24, 12); c.fill(); text(st.title, 25, PY + 14, 13, '#cfe3ff', 'left', 900);
    var y = PY + 40;
    L.items.forEach(function (it) {
      if (it.k === 't') { it.ls.forEach(function (ln) { text(ln, 18, y, sz, '#eef2f6', 'left', 600); y += L.lh; }); y += 6; }
      else if (it.k === 'w') { var hh = it.ls.length * L.lh + 8; c.fillStyle = 'rgba(255,90,70,.16)'; rr(12, y - L.lh / 2 - 2, W - 24, hh + 4, 8); c.fill(); c.strokeStyle = 'rgba(255,120,100,.6)'; c.lineWidth = 1; c.stroke(); it.ls.forEach(function (ln) { text(ln, 20, y, sz - 1, '#ffb4a6', 'left', 700); y += L.lh; }); y += 12; }
      else { it.ls.forEach(function (ln) { text(ln, 18, y, 10, '#8e9ab0', 'left', 500); y += 14; }); }
    });
  }
  function stepDur(st) { var n = 0; st.text.forEach(function (t) { n += t.length; }); if (st.warn) n += st.warn.length; return clamp(5 + n / 11, 6, 20); }

  // ---------- 화면 ----------
  function btn(id, x, y, w, h, label, col, fn, o) {
    o = o || {}; c.fillStyle = col; rr(x, y, w, h, o.r || 12); c.fill(); if (o.line) { c.strokeStyle = o.line; c.lineWidth = 1.5; c.stroke(); }
    text(label, x + w / 2, y + h / 2 + 1, o.sz || 14, o.fg || '#fff', 'center', 900); S.btns.push({ x: x, y: y, w: w, h: h, fn: fn, id: id });
  }
  function drawMenu() {
    c.fillStyle = '#0f1420'; c.fillRect(0, 0, W, H);
    text('🏢 지구대 업무 구경', W / 2, 34, 22, '#fff', 'center', 900);
    text('T-Book 「지역경찰」을 눈으로 — 저절로 흘러갑니다', W / 2, 60, 12, '#9fb2d0', 'center', 600);
    btn('all', 16, 78, W - 32, 46, '▶ 전부 이어서 보기 (' + P.tasks.length + '가지)', '#2f8cff', function () { S.all = true; startTask(0); }, { sz: 16 });
    var rows = Math.ceil(P.tasks.length / 2), pitch = Math.min(62, Math.floor(372 / rows)), ch = pitch - 6, cw = (W - 30) / 2;
    P.tasks.forEach(function (tk, i) {
      var x = 12 + (i % 2) * (cw + 6), y = 132 + Math.floor(i / 2) * pitch;
      c.fillStyle = 'rgba(255,255,255,.07)'; rr(x, y, cw, ch, 12); c.fill(); S.btns.push({ x: x, y: y, w: cw, h: ch, fn: function () { S.all = false; startTask(i); } });
      emo(tk.ico, x + 23, y + ch / 2, 22);
      var ls = wrap(tk.title, cw - 52, F(12, 800)).slice(0, 2), y0 = y + ch / 2 - (ls.length - 1) * 8;
      ls.forEach(function (l, k) { text(l, x + 44, y0 + k * 16, 12, '#fff', 'left', 800); });
    });
    var ny = 132 + rows * pitch + 10, nl = wrap(P.notice, W - 40, F(10, 500));
    nl.forEach(function (ln, i) { text(ln, W / 2, ny + i * 14, 10, '#8e9ab0', 'center', 500); });
    var wl = wrap(P.scene, W - 40, F(9, 500)); wl.forEach(function (ln, i) { text(ln, W / 2, ny + nl.length * 14 + 4 + i * 12, 9, '#6f7c93', 'center', 500); });
    btn('tb', 16, H - 52, 164, 38, 'T-Book 에서 보기 ↗', 'rgba(255,255,255,.1)', function () { location.href = P.back; }, { sz: 12, line: 'rgba(255,255,255,.25)' });
    btn('game', 188, H - 52, 156, 38, '🚓 게임으로', 'rgba(255,255,255,.1)', function () { location.href = 'index.html'; }, { sz: 12, line: 'rgba(255,255,255,.25)' });
  }
  function drawWatch() {
    var tk = P.tasks[S.task], st = stepOf();
    c.fillStyle = '#0f1420'; c.fillRect(0, 0, W, H);
    drawScene(tk, S.step, S.t);
    // 위 띠
    c.fillStyle = 'rgba(10,14,26,.88)'; c.fillRect(0, 0, W, 56);
    btn('menu', 8, 10, 62, 36, '☰ 목록', 'rgba(255,255,255,.12)', toMenu, { sz: 12 });
    emo(tk.ico, 96, 29, 20); text(tk.title, 114, 29, 14, '#fff', 'left', 900);
    text((S.task + 1) + '/' + P.tasks.length, W - 12, 29, 12, '#9fb2d0', 'right', 700);
    drawText(st);
    // 단계 점
    for (var i = 0; i < tk.steps.length; i++) { c.fillStyle = i === S.step ? '#ffd35a' : i < S.step ? '#5b7fb8' : 'rgba(255,255,255,.2)'; c.beginPath(); c.arc(W / 2 + (i - (tk.steps.length - 1) / 2) * 16, 570, i === S.step ? 4.5 : 3.5, 0, 7); c.fill(); }
    // 자동 진행 막대
    var dur = stepDur(st); if (S.auto) { c.fillStyle = 'rgba(255,211,90,.55)'; c.fillRect(0, 561, W * clamp(S.t / dur, 0, 1), 2); }
    btn('prev', 12, 582, 100, 44, '◀ 이전', 'rgba(255,255,255,.12)', prev, { sz: 14 });
    btn('auto', 124, 582, 112, 44, S.auto ? '⏸ 멈춤' : '▶ 자동', S.auto ? '#2f8cff' : '#3a4a68', function () { S.auto = !S.auto; }, { sz: 14 });
    btn('next', 248, 582, 100, 44, '다음 ▶', 'rgba(255,255,255,.12)', next, { sz: 14 });
  }
  function drawDone() {
    var tk = P.tasks[S.task], nx = P.tasks[S.task + 1];
    c.fillStyle = '#0f1420'; c.fillRect(0, 0, W, H); bgDraw(SCN[tk.id] ? SCN[tk.id].bg : 'room', 0, 330);
    c.fillStyle = 'rgba(10,14,26,.78)'; c.fillRect(0, 0, W, H);
    emo(tk.ico, W / 2, 110, 56); text('다 봤어요', W / 2, 176, 24, '#fff', 'center', 900); text(tk.title, W / 2, 206, 14, '#cfe3ff', 'center', 700);
    var ln = wrap('처리 절차(서류·전산 흐름)는 관서·시기별로 다를 수 있습니다 — T-Book 에서 원문과 근거 조문을 볼 수 있습니다.', W - 60, F(11, 500)); ln.forEach(function (l, i) { text(l, W / 2, 238 + i * 16, 11, '#9fb2d0', 'center', 500); });
    var y = 300;
    if (nx) { btn('n', 24, y, W - 48, 52, '▶ 다음 업무 — ' + nx.ico + ' ' + nx.title, '#2f8cff', function () { startTask(S.task + 1); }, { sz: 14 }); y += 64; if (S.all) text('자동으로 넘어갑니다…', W / 2, y - 4, 10, '#9fb2d0', 'center', 500); y += 8; }
    else { text('🎉 ' + P.tasks.length + '가지를 모두 봤어요', W / 2, y + 10, 15, '#ffd35a', 'center', 900); y += 40; }
    btn('r', 24, y, (W - 56) / 2, 44, '↺ 다시 보기', 'rgba(255,255,255,.12)', function () { startTask(S.task); }, { sz: 13 });
    btn('m', 32 + (W - 56) / 2, y, (W - 56) / 2, 44, '☰ 업무 목록', 'rgba(255,255,255,.12)', toMenu, { sz: 13 }); y += 56;
    btn('tb', 24, y, W - 48, 42, 'T-Book 에서 이 업무 보기 ↗', 'rgba(255,255,255,.1)', function () { location.href = P.back; }, { sz: 13, line: 'rgba(255,255,255,.25)' }); y += 52;
    btn('g', 24, y, W - 48, 42, '🚓 게임으로 (직접 근무해 보기)', 'rgba(255,255,255,.1)', function () { location.href = 'index.html'; }, { sz: 13, line: 'rgba(255,255,255,.25)' });
  }

  // ---------- 흐름 ----------
  function startTask(i) { S.task = i; S.step = 0; S.t = 0; S.phase = 'watch'; S.auto = true; S.doneT = 0; tone(520, .06); }
  function toMenu() { S.phase = 'menu'; S.all = false; tone(360, .06); }
  function next() { var tk = P.tasks[S.task]; if (S.step < tk.steps.length - 1) { S.step++; S.t = 0; } else { S.phase = 'done'; S.doneT = 0; } }
  function prev() { if (S.step > 0) { S.step--; S.t = 0; } else S.t = 0; }
  function update(dt) {
    T += dt;
    if (S.phase === 'watch') { S.t += dt; if (S.auto && S.t > stepDur(stepOf())) next(); }
    else if (S.phase === 'done') { S.doneT += dt; if (S.all && S.task < P.tasks.length - 1 && S.doneT > 4.5) startTask(S.task + 1); }
  }
  function draw() {
    c.setTransform(SC, 0, 0, SC, 0, 0); S.btns = [];
    if (S.phase === 'menu') drawMenu(); else if (S.phase === 'watch') drawWatch(); else drawDone();
  }
  var last = 0;
  function loop(ts) { var dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; DT = dt; if (P) { if (!window.__step) update(dt); draw(); } else { c.setTransform(SC, 0, 0, SC, 0, 0); c.fillStyle = '#0f1420'; c.fillRect(0, 0, W, H); text('자료 읽는 중…', W / 2, H / 2, 16, '#9fc2ff', 'center', 800); } requestAnimationFrame(loop); }

  // ---------- 입력 ----------
  function pos(ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; }
  function tap(x, y) {
    if (!P) return; tone(440, .04);
    for (var i = S.btns.length - 1; i >= 0; i--) { var b = S.btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; } }
  }
  var down = null;
  cv.addEventListener('pointerdown', function (e) { e.preventDefault(); down = pos(e); });
  cv.addEventListener('pointerup', function (e) {
    e.preventDefault(); var p = pos(e); if (!down) return; var dx = p.x - down.x, dy = p.y - down.y; down = null;
    if (S.phase === 'watch' && Math.abs(dx) > 60 && Math.abs(dy) < 50 && p.y < 570) { if (dx < 0) next(); else prev(); tone(480, .05); return; }
    tap(p.x, p.y);
  });
  function resize() { var s = Math.min(innerWidth / W, innerHeight / H), dpr = Math.min(window.devicePixelRatio || 1, 2); if (GC) { GC.style.width = W * s + 'px'; GC.style.height = SH * s + 'px'; GC.style.marginTop = (SY + SH / 2 - H / 2) * s + 'px'; } if (G3) G3.size(Math.round(W * s), Math.round(SH * s), G3.pr); cv.style.width = W * s + 'px'; cv.style.height = H * s + 'px'; cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr); SC = s * dpr; }
  addEventListener('resize', resize); resize();

  function boot() {
    fetch('data/laws.json').then(function (r) { return r.json(); }).then(function (j) {
      P = j.patrol; if (!P) throw 0;
      var q = /[?&]t=(\w+)/.exec(location.search), all = /[?&]all=1/.test(location.search);
      if (q) { for (var i = 0; i < P.tasks.length; i++) if (P.tasks[i].id === q[1]) { S.all = all; startTask(i); var s = /[?&]s=(\d)/.exec(location.search); if (s) S.step = Math.min(+s[1], P.tasks[i].steps.length - 1); if (/[?&]pause=1/.test(location.search)) S.auto = false; } }
      else if (all) { S.all = true; startTask(0); }
      if (document.readyState === 'complete') open3d(); else addEventListener('load', open3d);
    }).catch(function () { var m = document.getElementById('err'); if (m) m.style.display = 'block'; });
    requestAnimationFrame(loop);
  }
  window.PatrolTest = { raw: S, start: startTask, g3: function () { return G3; }, g3s: function () { return G3S; }, tap: tap, step: function (sec) { window.__step = true; var n = Math.round(sec / .02); for (var i = 0; i < n; i++) update(.02); draw(); }, go: function () { window.__step = false; }, state: function () { return { phase: S.phase, task: S.task, step: S.step, t: +S.t.toFixed(2), auto: S.auto, all: S.all, btns: S.btns.map(function (b) { return b.id || '·'; }) }; } };
  boot();
})();
