/* 🧭 교통안전 이야기 — 나이별 과정. 보고 고르는 이야기 사이에 「위험 찾기」와 「문제 풀기」를 끼워, 짧게 여러 가지로 익힌다.
   새 장면을 짓지 않는다: 이야기의 길·사람·차를 그대로 빌려 그 순간을 세워 두고 묻는다(그래서 무거워지지 않는다).
   가르치는 말은 모두 이야기 열네 편에서 이미 확인한 내용이다. 새 사실·법을 적지 않는다. */
(function () {
  var made = {}, N0 = TG.SafeStories.length, HP = Math.PI / 2;
  function of(id) { if (!made[id]) TG.SafeStories.slice(0, N0).forEach(function (f) { var s = f(); made[s.id] = s; }); return made[id]; }
  function card(from, o, br, T, cam, play) {
    var P = of(from), t = { br: br, a: T, z: T, dur: 2.3, title: { t: o.name, s: o.kind === 'find' ? '위험 찾기' : '문제 풀기' }, cam: cam };
    return Object.assign({}, P, { cls: '', law: '', cue: null, hear: null, cars: P.cars.map(function (c) { return c.id === o.hide ? Object.assign({}, c, { hide: function () { return true; } }) : c; }) }, o, { lines: play.lines.concat(o.rule) }, { clips: { main: [t, { br: br, a: T, play: play, cam: cam }] } });
  }

  // ───────── 위험 찾기: 멈춘 장면에서 눌러 찾는다. 가만히 있으면 반짝여 주고, 더 있으면 저절로 알려 준다 ─────────
  // 자리 = { on: 사람·차 이름, d: [앞으로, 왼쪽으로, 높이] } 또는 { at: [x, y, z] }, r = 반지름(m)
  TG.SafePlay.find = function (q) {
    var go = function (f) {
      var UI = f.UI, H = {}, got = q.spots.map(function () { return 0; }), n = 0, idle = 0, busy = 0, over = 0, au = TG.audio;
      UI.hud({ kind: 'find', q: q.q, n: q.spots.length, done: 0, labels: q.spots.map(function () { return '?'; }) });
      function where(s) { if (s.at) return s.at; if (s.prop) { var P = f.prop(s.prop).position; return [P.x, P.y + 0.1, P.z]; } var o = f.actor(s.on) || f.car(s.on), a = Math.sin(o.h), b = Math.cos(o.h), d = s.d || [0, 0, 0.9]; return [o.x + a * d[0] + b * d[1], (o.y || 0) + d[2], o.z + b * d[0] - a * d[1]]; }
      function hit(i) {
        if (got[i] || over) return; got[i] = ++n; idle = 0; var s = q.spots[i]; f.snd('totDing'); UI.hud({ labels: q.spots.map(function (x, k) { return got[k] ? x.t : '?'; }), flags: got, msg: '' }); UI.sub({ t: s.why }); if (au) { if (au.hush) au.hush(); au.say(s.why, { kind: 'narrator' }); }
        busy = Math.max(2.6, (au && au.voiceLeft ? au.voiceLeft() : 0) + 0.5);
      }
      UI.spots(q.spots.map(function (s) { return s.t; }), hit, function () { if (!over && busy <= 0) { f.snd('totBoing'); UI.hud({ msg: '거기는 괜찮아요. 다시 찾아봐요!' }); idle = Math.max(idle, 3); } });
      H.step = function (dt) {
        idle += dt; busy -= dt; var next = got.indexOf(0), cp = f.cam.position; UI.spotsAt(q.spots.map(function (s, i) { var w = where(s), p = f.project(w[0], w[1], w[2]); p.r = (s.r || 0.8) / Math.max(1, Math.hypot(w[0] - cp.x, w[1] - cp.y, w[2] - cp.z)) / Math.tan(f.cam.fov * Math.PI / 360) / 2; p.got = got[i]; p.hint = i === next && idle > (f.isAuto ? 1.2 : 6) && busy <= 0; return p; }));
        if (busy > 0) return; if (n === q.spots.length) { over = 1; f.next(); return; } if (n && idle > 3.4) UI.sub(null); if (idle > (f.isAuto ? 2.4 : 16)) hit(next);
      };
      H.hit = hit; return H;
    }; go.lines = q.spots.map(function (s) { return s.why; }); return go;
  };

  // ───────── 문제 풀기: 답을 고르면 바로 까닭을 듣는다. 틀린 문제는 끝에 한 번 더 ─────────
  TG.SafePlay.quiz = function (L) {
    var go = function (f) {
      var UI = f.UI, H = {}, au = TG.audio, line = L.map(function (x, i) { return i; }), k = -1, cur = null, st = 0, t = 0, ok = 0, again = {};
      function ask() {
        k++; if (k >= line.length) { st = 9; f.next(); return; } cur = L[line[k]]; st = 1; t = 0; H.cam = cur.cam; UI.sub(null); UI.step(again[line[k]] ? '한 번 더!' : '문제 ' + (k + 1) + ' / ' + L.length);
        UI.pick({ q: cur.q, o: cur.o || [{ i: '⭕', t: '맞아요' }, { i: '❌', t: '아니에요' }] }, answer); if (au) { if (au.hush) au.hush(); au.say(cur.q, { kind: 'narrator' }); }
      }
      function answer(i) {
        if (st !== 1) return; var good = i === cur.a; st = 2; t = 0; UI.pick(null); if (good) ok++; else if (!again[line[k]]) { again[line[k]] = 1; line.push(line[k]); } f.snd(good ? 'good' : 'totBoing'); UI.step(good ? '딩동댕! 맞았어요' : '아하! 이렇게 기억해요'); UI.sub({ t: cur.why }); if (au) { if (au.hush) au.hush(); au.say(cur.why, { kind: 'narrator' }); }
        H.wait = Math.max(2.8, (au && au.voiceLeft ? au.voiceLeft() : 0) + 0.7);
      }
      H.step = function (dt) { t += dt; if (st === 0) ask(); else if (st === 1) { var w = f.isAuto ? 3.0 : 20; if (f.isAuto && au && au.voiceLeft && au.voiceLeft() > 0.05) t = Math.min(t, 2); if (t > w - 0.8) UI.ghost(cur.a); if (t > w) answer(cur.a); } else if (st === 2 && t > H.wait) ask(); };
      H.answer = answer; H.cam = L[0].cam; return H;
    }; go.lines = []; L.forEach(function (q) { go.lines.push(q.q, q.why); }); return go;
  };

  // ───────── 위험 찾기 다섯 ─────────
  var FQ = '조심할 곳 세 군데를 찾아요';
  TG.SafeStories.push(function () {
    return card('three', { id: 'f_cross', kind: 'find', icon: '🔍', name: '나를 지켜 주는 것 찾기', who: '영아', rule: '신호등을 보고, 횡단보도로, 어른과 함께 건너요.', adult: '산책길에 신호등과 횡단보도를 함께 찾아보세요. 아이가 먼저 찾으면 크게 칭찬해 주세요.', talk: '우리 집 앞 신호등은 어디에 있을까?' }, 'main', 7, { p: [-8.7, 2.2, 11.7], l: [3.0, 1.0, 12.0], f: 44 }, TG.SafePlay.find({ q: '나를 지켜 주는 것 세 가지를 찾아요', spots: [
      { at: [4.55, 2.62, 13.35], r: 0.7, t: '신호등', why: '신호등이에요. 빨간불이면 멈추고, 초록불이면 차를 보고 건너요.' }, { at: [0, 0.05, 10.9], r: 1.5, t: '횡단보도', why: '횡단보도예요. 길은 꼭 여기로 건너요.' }, { on: 'cop', d: [0, 0, 1.1], r: 0.8, t: '교통경찰', why: '교통경찰이에요. 도움이 필요하면 말해요.' }] }));
  });
  TG.SafeStories.push(function () {
    return card('bus', { id: 'f_stop', kind: 'find', icon: '🔍', name: '정류장에서 찾기', who: '어린이', rule: '버스 앞뒤는 안 보이는 곳. 버스를 먼저 보내요.', adult: '정류장에 버스가 서 있으면 아이가 앞이나 뒤로 나올 수 있습니다. 천천히 지나가세요.', talk: '우리 동네 정류장에서 안 보이는 곳은 어디일까?' }, 'main', 9.4, { p: [-88.5, 2.9, -1.2], l: [-74.0, 0.7, 0.9], f: 44 }, TG.SafePlay.find({ q: FQ, spots: [
      { at: [-80.3, 0.9, 2.4], r: 1.0, t: '버스 뒤', why: '버스 뒤는 서로 안 보이는 곳이에요. 여기로 건너지 않아요.' }, { on: 'c1', d: [1.6, 0, 0.8], r: 1.3, t: '오는 차', why: '건너편에서 차가 와요. 버스만 보면 놓치기 쉬워요.' }, { on: 'bus', d: [0.5, 1.3, 1.0], r: 1.3, t: '버스 옆', why: '큰 차 바로 옆은 기사님 눈에 잘 안 보여요. 바짝 붙지 않아요.' }] }));
  });
  TG.SafeStories.push(function () {
    return card('back', { id: 'f_gate', kind: 'find', icon: '🔍', name: '학교 문 앞에서 찾기', who: '어린이', rule: '하얀 불, 문기둥 옆, 찻길 쪽. 멈춰서 먼저 봐요.', adult: '드나드는 차가 있는 문 앞에서는 아이가 기둥에 가립니다. 내려서 뒤를 보고 움직이세요.', talk: '학교 문 앞에서 어디를 먼저 볼까?' }, 'main', 5.4, { p: [0.6, 2.5, 28.8], l: [8.6, -0.75, 22.8], f: 50, pt: { p: [-3.4, 3.4, 27.6], l: [8.0, 0.6, 24.4], f: 46 } }, TG.SafePlay.find({ q: FQ, spots: [
      { on: 'van', d: [-2.5, 0, 0.95], r: 0.9, t: '하얀 불', why: '하얀 불이 켜졌어요. 이 차는 곧 뒤로 와요.' }, { at: [7.4, 1.1, 27.2], r: 0.8, t: '문기둥', why: '문기둥 뒤는 안 보여요. 멈춰서 고개를 내밀고 살펴요.' }, { at: [2.7, 0.05, 24.2], r: 1.0, t: '찻길 쪽', why: '찻길 쪽으로는 물러서지 않아요. 차가 다녀요.' }] }));
  });
  TG.SafeStories.push(function () {
    return card('walk', { id: 'f_road', kind: 'find', icon: '🔍', name: '등굣길에서 찾기', who: '청소년', rule: '화면 말고 길을 봐요. 건널 때는 횡단보도까지 가요.', adult: '길가에서 휴대전화를 보는 학생은 차를 못 보고 나올 수 있습니다. 미리 속도를 줄이세요.', talk: '걸을 때 휴대전화는 어디에 두면 좋을까?' }, 'wrong', 7.75, { p: [-76.4, 1.75, -2.9], l: [-66.0, 0.9, -2.0], f: 50, pt: { p: [-84.0, 2.6, -2.2], l: [-69.0, 0.9, -1.3], f: 40 } }, TG.SafePlay.find({ q: FQ, spots: [
      { on: 'jun', d: [0, 0, 0.8], r: 0.7, t: '무단횡단', why: '횡단보도가 아닌 곳으로 뛰어나왔어요. 운전자는 생각도 못 해요.' }, { on: 'c1', d: [1.6, 0, 0.8], r: 1.2, t: '오는 차', why: '차는 바로 멈추지 못해요. 브레이크를 밟아도 앞으로 더 나가요.' }, { on: 'bus', d: [3.4, 1.2, 1.5], r: 1.3, t: '떠나려는 버스', why: '버스만 보고 뛰면 다른 차를 못 봐요. 버스는 또 와요.' }] }));
  });
  TG.SafeStories.push(function () {
    return card('ball', { id: 'f_drive', kind: 'find', hide: 'me', icon: '🔍', name: '운전하며 찾기', who: '운전자', rule: '공이 보이면 아이가 있어요. 세워 둔 차 옆은 천천히.', adult: '세워 둔 차 사이는 아이 키보다 높아 안 보입니다. 바로 멈출 수 있는 속도로 지나가세요.', talk: '주차된 차 옆을 지날 때 몇으로 달릴까?' }, 'wrong', 7.6, { p: [-57.5, 1.8, -0.6], l: [-45.6, 0.8, 2.7], f: 31 }, TG.SafePlay.find({ q: '운전자가 조심할 곳 세 군데를 찾아요', spots: [
      { on: 'kid', d: [0, 0, 0.8], r: 0.7, t: '아이', why: '아이가 차 사이에서 나와요. 키가 작아서 늦게 보여요.' }, { prop: 'ball', r: 0.5, t: '공', why: '공이 굴러 나왔어요. 공 뒤에는 아이가 따라와요.' }, { on: 'o1', d: [2, 0, 0.7], r: 1.5, t: '마주 오는 차', why: '마주 오는 차가 있어서 옆으로 피할 수 없어요. 미리 줄여요.' }] }));
  });

  // ───────── 문제 풀기 넷 ─────────
  function quiz(from, br, T, o, L) { TG.SafeStories.push(function () { return card(from, Object.assign({ kind: 'quiz', icon: '✏️' }, o), br, T, L[0].cam, TG.SafePlay.quiz(L)); }); }
  var A1 = { p: [-2.2, 1.35, 14.2], l: [-5.9, 0.95, 11.6], f: 44 }, A2 = { p: [-2.6, 2.4, 15.6], l: [3.4, 1.4, 8.6], f: 50 };
  quiz('three', 'main', 7, { id: 'q_tot', name: '꼬마 안전 문제', who: '영아', rule: '빨간불은 멈춤, 초록불은 살피고, 손은 꼭!', adult: '틀려도 괜찮습니다. 까닭을 함께 말해 보면 오래 기억합니다.', talk: '방금 푼 문제를 엄마 아빠에게 내 볼까?' }, [
    { q: '초록불이 켜졌어요. 바로 뛰어가도 될까요?', o: [{ i: '🏃', t: '바로 뛰어요' }, { i: '👀', t: '셋 세고 살펴요' }], a: 1, why: '초록불이 켜져도 하나, 둘, 셋! 차가 멈춘 걸 보고 건너요.', cam: A2 },
    { q: '길을 건널 때는 어른 손을 꼭 잡아요.', a: 0, why: '키가 작으면 차에서 잘 안 보여요. 그래서 손을 꼭 잡아요.', cam: A1 },
    { q: '공이 길로 굴러갔어요. 어떻게 할까요?', o: [{ i: '⚽', t: '따라가요' }, { i: '🧑', t: '어른을 불러요' }], a: 1, why: '공은 두고, 나는 멈춰요. 어른에게 도와 달라고 해요.', cam: A2 }]);
  var B1 = { p: [-71.0, 1.5, 9.0], l: [-74.4, 1.0, 3.6], f: 46 }, B2 = { p: [-86.0, 2.6, -3.6], l: [-74, 1.0, 1.6], f: 50 }, B3 = { p: [-63.5, 2.4, 8.6], l: [-74, 1.2, 3.0], f: 46 };
  quiz('bus', 'main', 6.4, { id: 'q_kid', name: '초등 안전 문제', who: '어린이', rule: '안 보이는 곳에서는 멈추고, 물러서고, 기다려요.', adult: '틀린 문제는 집 앞 길에서 함께 확인해 보세요.', talk: '가장 어려웠던 문제는 무엇이었나?' }, [
    { q: '멈춘 버스 뒤로 얼른 건너면 안전해요.', a: 1, why: '버스에 가려서 차가 안 보여요. 버스를 먼저 보내고 횡단보도로 건너요.', cam: B2 },
    { q: '차 뒤에 하얀 불이 켜졌어요. 무슨 뜻일까요?', o: [{ i: '💤', t: '쉬고 있어요' }, { i: '⬅️', t: '뒤로 와요' }], a: 1, why: '하얀 불은 뒤로 온다는 신호예요. 두 걸음 물러서서 기다려요.', cam: B1 },
    { q: '큰 차가 돌 때는 앞바퀴만 보면 돼요.', a: 1, why: '뒷바퀴는 앞바퀴보다 안쪽으로 지나가요. 두 걸음 물러서요.', cam: B3 },
    { q: '잠깐 타는 버스에서도 안전띠를 매요.', a: 0, why: '급하게 멈추면 몸이 앞으로 쏠려요. 잠깐이어도 딸깍!', cam: B1 },
    { q: '공이 찻길로 굴러갔어요. 어떻게 할까요?', o: [{ i: '✋', t: '공은 두고 멈춰요' }, { i: '🏃', t: '빨리 주워 와요' }], a: 0, why: '공은 다시 살 수 있어요. 멈추고 어른에게 도와 달라고 해요.', cam: B2 }]);
  var C1 = { p: [-8.2, 1.6, 8.4], l: [-11.9, 1.1, 5.0], f: 46 }, C2 = { p: [-14.8, 2.0, 8.6], l: [-9.0, 1.0, 0.5], f: 52 }, C3 = { p: [-9.4, 1.5, 2.2], l: [-11.9, 1.15, 5.6], f: 44 };
  quiz('cycle', 'main', 5, { id: 'q_teen', name: '청소년 안전 문제', who: '청소년', rule: '보고, 내리고, 멈추고, 책임져요.', adult: '친구가 권할 때 거절하는 말도 함께 연습해 보세요.', talk: '친구가 같이 타자고 하면 뭐라고 말할까?' }, [
    { q: '휴대전화를 보며 걸어도 소리만 들으면 괜찮아요.', a: 1, why: '화면을 보는 동안은 차도 신호도 못 봐요. 볼 일이 있으면 멈춰 서서 봐요.', cam: C3 },
    { q: '자전거를 타고 가다 횡단보도를 만났어요.', o: [{ i: '🚴', t: '타고 빨리 건너요' }, { i: '🚶', t: '내려서 끌어요' }], a: 1, why: '횡단보도에서는 내려서 끌고 걸어가요. 그래야 보행자로 보호받아요.', cam: C1 },
    { q: '전동킥보드는 친구와 둘이 타도 돼요.', a: 1, why: '하나에 한 명, 안전모 쓰고, 면허가 있어야 타요.', cam: C3 },
    { q: '살짝 부딪혔는데 괜찮다고 하세요. 어떻게 할까요?', o: [{ i: '💨', t: '인사하고 가요' }, { i: '🤝', t: '연락처를 드려요' }], a: 1, why: '멈추고, 살피고, 알리고, 연락처를 드려요. 그냥 가지 않아요.', cam: C1 },
    { q: '버스를 놓칠 것 같아도 횡단보도로 건너요.', a: 0, why: '버스는 또 와요. 횡단보도까지 가서 건너요.', cam: C2 }]);
  var D1 = { p: [-16.5, 1.9, 0.6], l: [-10.8, 1.0, 8.0], f: 50 }, D2 = { p: [-20.5, 1.45, 1.8], l: [-9, 1.1, 2.6], f: 54 }, D3 = { p: [-8.0, 1.5, 12.0], l: [-11.2, 1.05, 8.4], f: 44 };
  quiz('turn', 'main', 5, { id: 'q_adult', name: '어른 안전 문제', who: '운전자', rule: '멈추고, 보고, 그다음에 가요.', adult: '아이는 어른이 운전하고 걷는 모습을 그대로 배웁니다.', talk: '우리 가족 운전 약속을 하나 정해 볼까?' }, [
    { q: '빨간불 우회전, 살살 굴러가면 멈춘 거예요.', a: 1, why: '살살 굴러가는 것은 멈춘 것이 아니에요. 바퀴가 0이 된 다음에 살펴요.', cam: D2 },
    { q: '시속 30km에서 휴대전화를 2초 보면 얼마나 갈까요?', o: [{ i: '📏', t: '5m쯤' }, { i: '🛣️', t: '17m쯤' }], a: 1, why: '17m쯤을 앞을 못 보고 가요. 눈을 감고 달리는 것과 같아요.', cam: D2 },
    { q: '횡단보도를 건너려는 사람이 있으면 먼저 멈춰요.', a: 0, why: '우회전할 때도 같아요. 건너는 사람과 건너려는 사람이 먼저예요.', cam: D1 },
    { q: '밤길에는 어떤 옷이 잘 보일까요?', o: [{ i: '🌑', t: '어두운 옷' }, { i: '✨', t: '반짝이는 띠' }], a: 1, why: '밝은 옷과 반짝이는 띠는 운전자 눈에 먼저 보여요.', cam: D3 },
    { q: '골목에 공이 굴러 나왔어요.', o: [{ i: '🚗', t: '공만 피해 가요' }, { i: '🛑', t: '바로 줄여요' }], a: 1, why: '공 뒤에는 아이가 따라 나올 수 있어요. 바로 속도를 줄여요.', cam: D1 }]);

  // ───────── 나이별 과정: 이야기 → 찾기 → 이야기 → 문제. 순서는 쉬운 것부터 ─────────
  TG.SafeCourse = [
    { k: 'tot', i: '🐻', n: '유아', s: '손잡고 건너기', L: ['tot', 'f_cross', 'three', 'q_tot'] },
    { k: 'kid', i: '🎒', n: '초등학생', s: '걷기·버스·학교 앞', L: ['three', 'ball', 'f_gate', 'bus', 'f_stop', 'back', 'big', 'belt', 'q_kid'] },
    { k: 'teen', i: '🚲', n: '중·고등학생', s: '자전거·킥보드·등굣길', L: ['walk', 'f_road', 'cycle', 'kick', 'after', 'q_teen'] },
    { k: 'adult', i: '🚗', n: '어른', s: '운전·밤길', L: ['turn', 'f_drive', 'phone', 'night', 'q_adult'] }];
})();
