/* 📖 교통안전 이야기 — 글과 장면(js/safe-film.js 가 튼다). 다친 모습은 그리지 않는다: 차는 늘 사람 앞에서 멈춘다.
   법과 숫자는 여기 적지 않고 data/laws.json(원문 대조한 자료)에서 읽는다 — law: 위반 번호·칸 이름. 길·이름·상황은 그림이다. */
TG.SafeStories = [];
(function () {
  var HP = Math.PI / 2, F = null; function P(p) { return TG.SafePath(p); } function V(s, k) { return TG.SafeSpeed(s, k); }

  // ① 초록불, 하나 둘 셋 ─ 우회전 차와 어린이
  TG.SafeStories.push(function () {
    var van = P([[-60, 1.8], [-1.8, 1.8, 6.5], [-1.8, 90]]), ew = P([[-90, 1.8], [90, 1.8]]), we = P([[90, -1.8], [-90, -1.8]]), ns = P([[-1.8, -90], [-1.8, 90]]), sn = P([[1.8, 90], [1.8, -90]]), go = [[8.7, 0], [10.53, 5.5]];
    return { id: 'three', cls: 'kid', icon: '🚦', name: '초록불, 하나 둘 셋', who: '어린이', mood: 'day', az: 116, el: 36, rule: '초록불이 켜져도 하나, 둘, 셋! 차가 멈춘 걸 보고 건너요.', adult: '운전자는 우회전할 때 횡단보도에 사람이 있거나 건너려고 하면 먼저 멈춥니다.', law: 'pedestrian', talk: '오늘 건널목에서 셋까지 세어 볼까?',
      sig: function (T) { return [T < 8.6 ? 'r' : T < 27 ? 'g' : 'y', T < 9.3 ? 'r' : 'g', 29.3 - T]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, -6.1, 19.5], [6.6, -6.1, 11.3], [7.5, -4.9, 10.35, { h: HP }], [9.6, -4.9, 10.35, { h: HP, x: 'thumb' }], [10.4, -4.9, 10.35, { h: HP, x: null }]], wrong: [[11, -4.9, 10.35, { h: HP, act: 'idle' }], [12.35, -4.9, 10.35, { h: HP }], [13.2, -3.15, 10.5, { h: HP, x: 'oh', look: 1.0 }], [40, -3.15, 10.5]], right: [[11, -4.9, 10.35, { h: HP }], [14.9, -4.9, 10.35, { h: HP, x: 'raise', look: 0.7 }], [15.8, -4.9, 10.35, { h: HP, look: 0.4 }], [23.6, 6.0, 10.9, { h: 2.0, x: 'wave', look: 0 }], [40, 6.0, 10.9]] } },
        { id: 'friend', name: '민지', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: [[0, -6.95, 19.9], [6.9, -6.7, 12.4], [8, -4.95, 11.75, { h: HP }]], right: [[11, -4.95, 11.75, { h: HP }], [15.1, -4.95, 11.75, { h: HP, x: 'raise' }], [16.1, -4.95, 11.75, { h: HP }], [23.8, 5.6, 12.2, { h: 2.0, x: 'clap' }], [40, 5.6, 12.2]] } },
        { id: 'cop', name: '교통경찰', kind: 'officer', model: 'officer', tr: { main: [[0, 6.3, 12.6, { h: -HP }], [9.3, 6.3, 12.6, { h: -HP, act: 'idle' }]], right: [[11, 6.3, 12.6, { h: -HP }], [22.5, 6.5, 13.0, { h: 2.0, x: 'thumb' }], [40, 6.5, 13.0]] } },
        { id: 'mom', kind: 'civilian', v: 'm1', model: 'civilian', opt: { female: true, shirt: 0xd98f6a, pants: 0x3a4660 }, tr: { main: [[0, 7.3, 58], [40, 7.3, 10]] } },
        { id: 'man', kind: 'civilian', v: 'm2', model: 'civilian', opt: { shirt: 0x5c7f9e, pants: 0x2b2f38 }, tr: { main: [[0, -9.4, 7.3], [36, -50, 6.9]] } }],
      cars: [
        { id: 'van', type: 'van', col: 0xf2c230, path: van, ind: function (T) { return T > 6 ? 1 : 0; }, mv: { main: { sp: V(42.05, go) }, wrong: { sp: V(42.05, go.concat([[12.67, 5.5], [13.456, 0]])) }, right: { sp: V(42.05, go.concat([[11.63, 5.5], [13.46, 0], [25, 0], [29, 5]])) } } },
        { id: 'c1', type: 'sedan', col: 0xf1f2f3, path: ns, mv: { main: { sp: V(58, [[0, 8]]) } } }, { id: 'c2', type: 'suv', col: 0x22406b, path: sn, mv: { main: { sp: V(66, [[0, 8]]) } } },
        { id: 'c3', type: 'hatch', col: 0xb8332c, path: sn, mv: { main: { sp: V(36, [[0, 8], [3, 8], [6.6, 0]]) } } }, { id: 'c4', type: 'sedan', col: 0x17191c, path: we, mv: { main: { sp: V(72, [[9, 0], [12.5, 7]]) } } }, { id: 'c5', type: 'suv', col: 0xe9eaea, path: ew, mv: { main: { sp: V(64.7, [[14, 0]]) } } }],
      clips: {
        main: [
          { a: 0, z: 3.8, title: { t: '초록불, 하나 둘 셋', s: '학교 앞 횡단보도' }, cam: { p: [[13.5, 8.2, 25], [8.5, 5.2, 20]], l: [[-3, 0.6, 9], [-5.4, 0.9, 13]], f: [40, 36] } },
          { a: 3.8, z: 6.4, sub: { t: '학교 가는 길, 하늘이와 민지가 걸어가요.' }, cam: { on: 'kid', p: [[1.5, 1.0, -3.6], [1.2, 1.05, -2.9]], l: [-0.35, 0.86, 0.3], f: 36 } },
          { a: 6.4, z: 9.1, sub: { t: '빨간불. 노란 발자국에서 멈춰요.' }, cam: { p: [[-8.4, 1.75, 11.9], [-7.6, 1.6, 11.6]], l: [4.5, 1.75, 11.9], f: 38 } },
          { a: 9.1, z: 11, ev: [[0.12, 'cuckoo']], sub: { t: '초록불이다!', who: '하늘이', k: 'kid' }, cam: { p: [[-3.4, 1.7, 12.3], [-2.4, 1.8, 12.5]], l: [4.55, 2.62, 13.35], f: [26, 20] } },
          { a: 11, pick: { q: '초록불이 켜졌어요. 어떻게 할까요?', o: [{ i: '🏃', t: '바로 뛰어가요', go: 'wrong' }, { i: '👀', t: '하나, 둘, 셋 세고 살펴요', ok: 1, go: 'right' }] }, cam: { on: 'kid', p: [[2.1, 1.05, 0.95], [1.8, 1.05, 0.8]], l: [0, 0.86, 0.15], f: 34 } }],
        wrong: [
          { br: 'wrong', a: 11.2, z: 12.6, sub: { t: '내가 먼저 갈래!', who: '하늘이', k: 'kid' }, cam: { p: [[-1.4, 1.0, 12.9], [-1.7, 0.95, 12.6]], l: [[-4.8, 0.85, 10.6], [-4.3, 0.8, 10.5]], f: 40 } },
          { br: 'wrong', a: 12.45, z: 13.5, rate: 0.42, fx: 'slow', s0: 'whoosh', ev: [[0.30, 'skidBurst'], [0.92, 'shake']], cam: { p: [[-7.0, 1.05, 9.7], [-5.9, 0.95, 10.4]], l: [[-3.4, 0.80, 9.3], [-2.7, 0.80, 9.7]], f: 46 }, foc: 'kid' },
          { br: 'wrong', a: 13.5, z: 15.9, sub: { t: '끼익! 차가 바로 앞에서 겨우 멈췄어요.' }, cam: { p: [[-0.9, 0.95, 13.2], [-1.2, 0.95, 12.9]], l: [-2.7, 0.9, 9.9], f: 46 } },
          { br: 'wrong', a: 11.5, z: 12.53, dur: 3.0, fx: 'pov', step: '운전석에서 보면?', sub: { t: '운전하는 사람 눈에는 이렇게 보였어요.' }, cam: { pov: 'van', yaw: -0.62, pit: -0.10, f: 58, ey: 1.5 } },
          { br: 'wrong', a: 12.53, z: 12.53, dur: 4.2, fx: 'pov', step: '운전석에서 보면?', sub: { t: '하늘이가 어디 있을까요? 앞 기둥 뒤에 숨어 있었어요!' }, mark: { on: 'kid', t: '여기!', y: 0.7, at: 0.42 }, tick: function (f, u) { f.cabin.pillar.opacity = 1 - 0.86 * f.sm((u - 0.35) / 0.25); }, cam: { pov: 'van', yaw: -0.62, pit: -0.10, f: 58, ey: 1.5 } },
          { br: 'wrong', a: 12.53, z: 12.53, dur: 4.0, step: '하늘에서 보면?', sub: { t: '빨간 곳은 운전하는 사람이 못 보는 자리예요.' }, wedge: { car: 'van', a0: -0.995, a1: -0.865, far: 12 }, mark: { on: 'kid', t: '하늘이', y: 1.2 }, cam: { p: [[-3.6, 15, 12.2], [-3.6, 12.5, 11.4]], l: [-3.6, 0, 9.6], f: 40, hand: 0 } },
          { br: 'wrong', a: 13.6, pick: { q: '괜찮아요. 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [1.9, 1.0, 2.0], l: [0.1, 0.85, 0], f: 36 } }],
        rew: [{ br: 'wrong', a: 13.6, z: 11, dur: 2.0, fx: 'rew', s0: 'whoosh', cam: { p: [[-1.4, 2.4, 14.6], [-2.4, 1.3, 13]], l: [-4, 0.9, 10], f: 48 } },
          { br: 'wrong', a: 11, pick: { q: '초록불이 켜졌어요. 이번에는?', o: [{ i: '🏃', t: '바로 뛰어가요', go: 'wrong' }, { i: '👀', t: '하나, 둘, 셋 세고 살펴요', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'kid', p: [[2.1, 1.05, 0.95], [1.8, 1.05, 0.8]], l: [0, 0.86, 0.15], f: 34 } }],
        right: [
          { br: 'right', a: 11, z: 11.5, dur: 2.0, sub: { t: '하나, 둘, 셋! 그리고 살펴봐요.', who: '하늘이', k: 'kid' }, cam: { on: 'kid', p: [[1.7, 1.0, -0.8], [1.3, 1.02, -0.6]], l: [0, 0.92, 0.05], f: 34 } },
          { br: 'right', a: 11.5, play: TG.SafePlay.look({ who: 'kid', eye: 1.08, base: HP, z: 14.8, rate: 0.62, max: 1.45, car: 'van', carT: '노란 차가 멈췄어요!', q: '하늘이 눈으로 살펴봐요', pan: [1.18, -1.05, 1.22] }) },
          { br: 'right', a: 14.8, z: 17.2, s0: 'totBoing', sub: { t: '차가 멈췄어요. 손을 번쩍 들고 건너요!', who: '하늘이', k: 'kid' }, cam: { p: [[-1.6, 0.85, 13.0], [-0.6, 0.9, 13.0]], l: [[-4.7, 1.0, 10.8], [-3.6, 1.0, 10.6]], f: 40 } },
          { br: 'right', a: 17.2, z: 19.8, fx: 'pov', step: '운전석에서 보면?', sub: { t: '이번에는 운전하는 사람 눈에도 잘 보여요.' }, mark: { on: 'kid', t: '잘 보여요', y: 0.8, at: 0.1 }, cam: { pov: 'van', yaw: [-0.45, -0.12], pit: -0.08, f: 58, ey: 1.5 } },
          { br: 'right', a: 19.8, z: 21.6, sub: { t: '뛰지 않고, 차를 보면서 끝까지 걸어요.' }, cam: { on: 'kid', p: [[2.8, 1.1, 1.9], [2.4, 1.1, 1.6]], l: [0.1, 0.85, 0.25], f: 50 } },
          { br: 'right', a: 21.6, z: 23.6, sub: { t: '뛰지 않고, 차를 보면서 끝까지 걸어요.', say: null }, cam: { p: [[8.6, 1.9, 9.0], [8.2, 1.7, 9.2]], l: [[2.6, 0.9, 11.2], [4.6, 0.9, 11.4]], f: 44 } },
          { br: 'right', a: 24, z: 27.4, s0: 'jingle', sub: { t: '참 잘했어요! 셋을 세면 차가 보여요.', who: '교통경찰', k: 'officer' }, cam: { p: [[10.6, 1.25, 8.9], [10.0, 1.25, 9.3]], l: [6.0, 1.0, 11.9], f: 40 } }]
      } };
  });

  // ② 공은 두고, 나는 멈춰 ─ 주차된 차 사이
  TG.SafeStories.push(function () {
    var ew = P([[-110, 1.8], [90, 1.8]]), we = P([[110, -1.8], [-90, -1.8]]), bay = P([[-64, 4.72], [-26, 4.72]]), KX = -46, park = function (x) { return { main: { sp: V(x + 64, [[0, 0]]) } }; };
    function ball(T, br) { var u = Math.max(0, T - 5), z; if (u < 2.6) { z = 6.9 - 3.9 * u + 0.46 * u * u; } else z = -0.13; z = Math.max(z, -0.1); return z; }
    return { id: 'ball', cls: 'kid', icon: '⚽', name: '공은 두고, 나는 멈춰!', who: '어린이', mood: 'day', az: 48, el: 56, rule: '공이 굴러가도 나는 멈춰요. 어른에게 도와 달라고 해요.', adult: '길에 공이 나오면 아이가 따라 나올 수 있어요. 바로 속도를 줄이세요. 주차된 차 옆은 천천히.', law: 'unsafe', talk: '공이 길로 굴러가면 뭐라고 외칠까? “멈춰!”',
      sig: function () { return ['g', 'g', 9]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, KX - 1.2, 8.0, { h: 0.6 }], [2.2, KX - 1.2, 8.0, { h: 1.2 }], [4.2, KX + 0.1, 7.7, { h: Math.PI }], [5.4, KX + 0.1, 7.7, { h: Math.PI }], [6.75, KX + 0.05, 5.9], [40, KX + 0.05, 5.9]], wrong: [[6.7, KX + 0.05, 5.95], [7.75, KX, 3.45, { h: Math.PI, x: 'oh', look: 1.0 }], [40, KX, 3.45]], right: [[6.7, KX + 0.05, 5.95, { h: Math.PI, x: 'hold2' }], [8.2, KX + 0.05, 5.95, { h: Math.PI, x: 'raise', look: 0.8 }], [9.6, KX + 0.05, 5.95, { h: Math.PI, x: null }], [10.4, KX - 0.75, 6.6, { h: 2.6, look: 0.4 }], [18.4, KX - 0.75, 6.6, { h: 2.6 }], [18.6, KX - 0.45, 6.6, { h: 1.4, x: 'clap' }], [40, KX - 0.45, 6.6]] } },
        { id: 'dad', kind: 'civilian', v: 'dad', model: 'civilian', opt: { shirt: 0x2f6f8f, pants: 0x33383f }, tr: { main: [[0, KX + 3.2, 8.4, { h: -1.4 }], [40, KX + 3.2, 8.4]], right: [[8.2, KX + 3.2, 8.4, { h: -1.7 }], [9.6, KX + 0.75, 6.7, { h: Math.PI, look: 0.7 }], [11.0, KX + 0.75, 6.7, { h: Math.PI, look: -0.7 }], [11.9, KX + 0.12, 5.4, { look: 0.5 }], [13.3, KX + 0.12, 3.3, { look: -0.5 }], [15.0, KX + 0.4, 0.6, { h: Math.PI, cr: 0.8, look: 0 }], [15.6, KX + 0.4, 0.6, { cr: 0, act: 'carry' }], [17.4, KX + 0.12, 3.3], [18.8, KX + 0.12, 5.4], [19.6, KX + 0.75, 6.4, { h: -1.2 }], [40, KX + 0.75, 6.4]] } },
        { id: 'w1', kind: 'civilian', v: 'm1', model: 'civilian', opt: { female: true, shirt: 0xd98f6a, pants: 0x3a4660 }, tr: { main: [[0, -20, -6.4], [40, -72, -6.4]] } }],
      cars: [{ id: 'me', type: 'suv', col: 0xeceeef, path: ew, mv: { main: { sp: V(1.0, [[0, 8.33]]) }, wrong: { sp: V(1.0, [[0, 8.33], [6.75, 8.33], [7.94, 0]]) }, right: { sp: V(1.0, [[0, 8.33], [5.9, 8.33], [8.0, 0]]) } } },
        { id: 'p1', type: 'sedan', col: 0x22406b, path: bay, park: 1, mv: park(-55) }, { id: 'p2', type: 'suv', col: 0x17191c, path: bay, park: 1, mv: park(-49.1) }, { id: 'p3', type: 'van', col: 0xdfe3e6, path: bay, park: 1, mv: park(-42.6) }, { id: 'p4', type: 'hatch', col: 0x7a1f24, path: bay, park: 1, mv: park(-36.6) }, { id: 'p5', type: 'sedan', col: 0xb9bdc1, path: bay, park: 1, mv: park(-61) },
        { id: 'o1', type: 'sedan', col: 0x8d8370, path: we, mv: { main: { sp: V(76, [[0, 8.33]]) } } }, { id: 'o2', type: 'hatch', col: 0xf2f3f3, path: we, mv: { main: { sp: V(-60, [[0, 8.33]]) } } }],
      setup: function (f) { f.prop('ball'); }, close: function (f) { f.unprop(); },
      each: function (f, T, br) { var b = f.prop('ball'), x = KX - 0.75, y, z, k = f.actor('kid'); if (T < 4.3) { z = 8.35; x = KX - 0.75; y = 0.29 + Math.abs(Math.sin(T * 5)) * 0.75; } else if (T < 5) { var u = (T - 4.3) / 0.7; x = KX - 0.75 + 0.7 * u; z = 8.35 - 1.45 * u; y = 0.29 + 0.6 * (1 - u) * Math.abs(Math.cos(u * 4)); } else { z = ball(T); x = KX - 0.05; y = z > 5.8 ? 0.29 : 0.14; } if (br === 'right' && T > 15.3) { var d = f.actor('dad'); x = d.x + Math.sin(d.h) * 0.42; z = d.z + Math.cos(d.h) * 0.42; y = 1.20; } b.position.set(x, y, z); b.ball.rotation.x = -z * 7; },
      clips: {
        main: [
          { a: 0, z: 3.4, title: { t: '공은 두고, 나는 멈춰!', s: '주차된 차 사이' }, cam: { p: [[KX - 6.5, 2.6, 11.6], [KX - 5.2, 2.0, 11.2]], l: [KX + 0.2, 0.9, 7.0], f: [42, 38] } },
          { a: 3.4, z: 5.4, ev: [[0.45, 'totBoing']], sub: { t: '앗, 공이 굴러가요!', who: '하늘이', k: 'kid' }, cam: { p: [[KX + 2.9, 1.0, 9.6], [KX + 2.4, 0.9, 9.2]], l: [[KX - 0.6, 0.6, 7.8], [KX - 0.3, 0.5, 6.6]], f: 42 } },
          { a: 5.4, play: TG.SafePlay.tap({ key: 'ball', z: 6.75, rate: 0.55, lead: 0.6, q: '하늘이가 뛰어가요!', b: '멈춰!', ok: 'right', no: 'wrong' }), cam: { p: [[KX + 0.5, 1.15, 10.8], [KX + 0.35, 1.05, 9.6]], l: [KX, 0.55, 4.5], f: 44 } }],
        wrong: [
          { br: 'wrong', a: 6.75, z: 7.95, rate: 0.40, fx: 'slow', s0: 'whoosh', ev: [[0.35, 'skidBurst'], [0.95, 'shake']], cam: { p: [[KX + 1.9, 1.0, 1.2], [KX + 1.6, 1.0, 0.9]], l: [[KX - 0.5, 0.8, 4.4], [KX - 1.0, 0.8, 3.0]], f: 56 }, foc: 'kid' },
          { br: 'wrong', a: 7.95, z: 10.2, sub: { t: '끼익! 차가 겨우 멈췄어요.' }, cam: { p: [[KX + 3.4, 1.2, -0.7], [KX + 3.1, 1.15, -0.5]], l: [KX - 1.3, 0.85, 2.6], f: 44 } },
          { br: 'wrong', a: 5.2, z: 7.0, dur: 3.2, fx: 'pov', step: '운전석에서 보면?', sub: { t: '운전하는 사람 눈에는 공만 보여요.' }, cam: { pov: 'me', yaw: [-0.10, -0.24], pit: -0.10, f: 52, ey: 1.45 } },
          { br: 'wrong', a: 7.0, z: 7.0, dur: 4.0, fx: 'pov', step: '운전석에서 보면?', sub: { t: '하늘이는 커다란 차 뒤에 가려져 있었어요!' }, mark: { on: 'kid', t: '하늘이는 여기!', y: 0.6, at: 0.3 }, cam: { pov: 'me', yaw: -0.24, pit: -0.10, f: 52, ey: 1.45 } },
          { br: 'wrong', a: 8.4, pick: { q: '괜찮아요. 다시 해 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [1.5, 1.05, -1.9], l: [0, 0.85, 0.1], f: 40 } }],
        rew: [{ br: 'wrong', a: 8.4, z: 6.75, dur: 1.2, fx: 'rew', s0: 'whoosh', cam: { p: [KX + 2.2, 2.6, 0], l: [KX, 0.7, 5], f: 50 } }, { a: 6.75, z: 5.2, dur: 1.1, fx: 'rew', cam: { p: [KX + 0.5, 1.15, 10.8], l: [KX, 0.55, 4.5], f: 44 } },
          { a: 5.2, play: TG.SafePlay.tap({ key: 'ball', z: 6.75, rate: 0.42, lead: 0.75, q: '이번에는 늦지 않게!', b: '멈춰!', ok: 'right', no: 'wrong' }), cam: { p: [[KX + 0.5, 1.15, 10.8], [KX + 0.35, 1.05, 9.6]], l: [KX, 0.55, 4.5], f: 44 } }],
        right: [
          { br: 'right', a: 6.75, z: 8.2, s0: 'totIce', sub: { t: '공은 두고, 나는 멈춰!', who: '하늘이', k: 'kid' }, cam: { p: [[KX + 0.75, 1.0, 2.6], [KX + 0.6, 1.0, 3.3]], l: [KX + 0.05, 0.85, 6.0], f: 42 } },
          { br: 'right', a: 8.2, z: 10.2, sub: { t: '아빠, 공 좀 꺼내 주세요!', who: '하늘이', k: 'kid' }, cam: { p: [[KX - 2.6, 1.3, 9.6], [KX - 2.2, 1.3, 9.4]], l: [KX + 0.7, 0.95, 6.2], f: 44 } },
          { br: 'right', a: 10.4, z: 14.8, sub: { t: '어른은 차가 멈춘 걸 보고, 왼쪽 오른쪽을 살핀 뒤 가요.' }, cam: { p: [[KX + 5.4, 1.9, -1.9], [KX + 4.4, 1.7, -2.2]], l: [[KX - 0.6, 0.8, 4.2], [KX - 0.6, 0.8, 1.6]], f: 50 } },
          { br: 'right', a: 15.2, z: 18.0, rate: 1, sub: { t: '공은 어른이 꺼내 줘요. 나는 보도에서 기다려요.' }, cam: { p: [[KX + 3.0, 1.35, -1.6], [KX + 2.6, 1.3, -1.4]], l: [[KX + 0.2, 0.95, 2.0], [KX + 0.4, 0.95, 4.6]], f: 46 } },
          { br: 'right', a: 19.6, z: 22.6, s0: 'jingle', sub: { t: '잘 멈췄어! 정말 멋지다.', who: '아빠' }, cam: { p: [[KX + 0.8, 1.2, 10.2], [KX + 0.6, 1.15, 9.8]], l: [KX + 0.15, 0.95, 6.4], f: 40 } }]
      } };
  });

  // ③ 하나에 한 명 ─ 둘이 탄 전동킥보드
  TG.SafeStories.push(function () {
    var ride = P([[-60, 2.95], [90, 2.95]]), ew = P([[-110, 1.7], [90, 1.7]]), we = P([[90, -1.8], [-90, -1.8]]), ns = P([[-1.8, -90], [-1.8, 90]]), two = V(20.15, [[6, 5.5], [9.7, 5.5], [11.53, 0]]), one = V(12.0, [[12, 5.5], [15.3, 5.5], [18.0, 0]]);
    function rider(s, off, lead) { return function (m, T, f) { var r = s(T), w = lead === 2 ? 0 : f.sm((T - 7.4) / 1.4) * (r.v > 0.2 ? 1 : 0), a = ride.at(r.s, 1.0); m.x = a.x + off; m.z = a.z + 0.13 * Math.sin(T * 7) * w; m.h = HP + 0.16 * Math.cos(T * 7) * w; m.v = 0; m.lift = 0.175; m.set('idle'); m.xact = lead ? 'ride' : 'hug'; m.look = 0; m.hidd = false; if (r.v < 0.05 && lead !== 2) { m.xact = lead ? 'ride' : 'oh'; } }; }
    function walkT(K) { return function (m, T, f) { var q = f.walkAt(K, T); m.lift = undefined; m.x = q.x0; m.z = q.z0; m.v = q.v; m.h = q.dir !== null ? q.dir : q.hh; m.set(q.act || 'idle'); m.xact = q.x || null; m.look = q.look || 0; m.crouch = 0; m.hidd = !!q.hide; }; }
    return { id: 'kick', cls: 'bike', icon: '🛴', name: '킥보드는 하나에 한 명', who: '청소년', mood: 'dusk', az: 286, el: 20, rule: '전동킥보드는 하나에 한 명, 안전모 쓰고, 면허 있는 사람만 타요.', adult: '면허는 만 16세가 되어야 딸 수 있어요. 둘이 타면 중심을 잡기 어렵고, 뒤에 탄 사람도 함께 위험합니다.', law: 'pmTwo', talk: '친구가 “같이 타자” 하면 뭐라고 할까?',
      sig: function (T) { return ['r', 'r', 0]; },
      people: [
        { id: 'jun', name: '준호', kind: 'civilian', v: 'teen', model: 'teen', opt: { model: 'teen', shirt: 0x2f5fc4, pants: 0x2b2f38 }, tr: { main: walkT([[0, -24.4, 6.0, { h: 1.2 }], [2.6, -24.4, 6.0, { h: 1.2, x: 'thumb' }], [40, -24.4, 6.0]]), wrong: rider(two, -0.02, 1), right: walkT([[5, -24.4, 6.0, { h: 1.2, x: null }], [6.2, -24.4, 6.0], [13.8, -14.6, 6.1], [15.2, -13.2, 5.4, { h: 2.6, x: 'wave' }], [40, -13.2, 5.4]]) } },
        { id: 'seo', name: '서연', kind: 'civilian', v: 'teenf', model: 'teenf', opt: { model: 'teenf', female: true, shirt: 0xf2d24a, pants: 0x39506b }, tr: { main: walkT([[0, -23.0, 6.35, { h: -1.7 }], [40, -23.0, 6.35]]), wrong: rider(two, -0.40, 0), right: walkT([[5, -23.0, 6.35, { h: -1.7, x: 'wave' }], [6.6, -23.0, 6.35, { x: null }], [14.2, -13.4, 6.7], [15.4, -12.3, 5.9, { h: 2.4, x: 'wave' }], [40, -12.3, 5.9]]) } },
        { id: 'gm', kind: 'civilian', v: 'gm', model: 'seniorf', opt: { model: 'seniorf', female: true, shirt: 0xb46a8c, pants: 0x5a5560 }, tr: { main: [[0, -11.3, 6.4, { h: Math.PI }], [40, -11.3, 6.4]], wrong: [[6, -11.3, 5.6, { h: Math.PI }], [8.4, -11.3, 5.0], [11.2, -11.3, 2.75, { h: Math.PI, x: 'oh', look: 1.1 }], [40, -11.3, 2.75]], right: [[5, -11.3, 5.6, { h: Math.PI }], [9.0, -11.3, 5.0], [20.0, -11.3, -5.6, { h: 0.2, x: 'wave' }], [40, -11.3, -5.6]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -8.4, 6.6, { h: -HP }], [40, -8.4, 6.6]], wrong: [[11.8, -8.4, 6.6, { h: -HP }], [13.6, -11.6, 5.4], [15.6, -14.5, 4.75, { h: 2.9, x: 'thumb' }], [40, -14.5, 4.75]], right: [[13, -8.4, 6.6, { h: -HP }], [17.0, -9.8, 6.2, { h: 2.6, x: 'thumb' }], [40, -9.8, 6.2]] } },
        { id: 'solo', kind: 'civilian', v: 'solo', model: 'civilian', opt: { shirt: 0x3c8a5a, pants: 0x2b2f38 }, tr: { main: function (m) { m.hidd = true; }, right: function (m, T, f) { if (T < 12) { m.hidd = true; return; } rider(one, -0.02, 2)(m, T, f); m.xact = 'ride2'; } } }],
      cars: [{ id: 'c1', type: 'sedan', col: 0xf1f2f3, path: ns, mv: { main: { sp: V(38, [[0, 8]]) } } }, { id: 'c2', type: 'suv', col: 0x6b7076, path: ns, mv: { main: { sp: V(-20, [[0, 8]]) } } }, { id: 'c3', type: 'sedan', col: 0x17191c, path: we, mv: { main: { sp: V(72.4, [[0, 0]]) } } }, { id: 'c4', type: 'bus', path: ns, mv: { main: { sp: V(-80, [[0, 8]]) } } }],
      setup: function (f) { f.prop('kick'); f.prop('kick', 2); f.prop('bar').visible = false; }, close: function (f) { f.unprop(); ['jun', 'seo', 'solo'].forEach(function (k) { var a = f.actor(k); if (a) a.lift = undefined; }); },
      each: function (f, T, br) { var k = f.prop('kick'), k2 = f.prop('kick', 2), j = f.actor('jun'); if (br === 'wrong') { k.position.set(j.x + 0.02, 0, j.z); k.rotation.set(0, j.h, 0.10 * Math.sin(T * 7 + 0.6) * (two(T).v > 0.2 ? f.sm((T - 7.4) / 1.4) : 0)); } else { k.position.set(-23.8, 0.15, 5.2); k.rotation.set(0, 1.35, 0.10); } var s = f.actor('solo'); k2.visible = br === 'right' && T > 12; if (k2.visible) { k2.position.set(s.x, 0, s.z); k2.rotation.y = s.h; } f.helmet(s, true, 0xf4f6f8); },
      clips: {
        main: [
          { a: 0, z: 3.4, title: { t: '킥보드는 하나에 한 명', s: '학원 끝나고 집에 가는 길' }, cam: { p: [[-28.4, 1.5, 9.4], [-27.0, 1.5, 9.2]], l: [[-22.6, 1.1, 5.4], [-23.4, 1.1, 5.6]], f: [44, 40] } },
          { a: 3.4, z: 5.2, sub: { t: '금방인데, 우리 둘이 같이 타고 갈까?', who: '준호', k: 'teen' }, cam: { on: 'jun', p: [[1.9, 1.45, -1.3], [1.6, 1.42, -1.1]], l: [0.1, 1.22, 0.1], f: 34 } },
          { a: 5.2, pick: { q: '서연이는 뭐라고 할까요?', o: [{ i: '🛴', t: '좋아, 뒤에 탈게!', go: 'wrong' }, { i: '🚶', t: '안 돼. 세워 두고 같이 걷자', ok: 1, go: 'right' }] }, cam: { on: 'seo', p: [[-1.25, 1.4, -1.75], [-1.05, 1.38, -1.5]], l: [0.05, 1.2, 0], f: 38 } }],
        wrong: [
          { br: 'wrong', a: 6.2, z: 8.3, sub: { t: '어, 어… 자꾸 흔들려!', who: '서연', k: 'teen' }, cam: { on: 'jun', p: [[3.4, 1.2, -1.9], [3.0, 1.1, -1.5]], l: [-0.2, 0.95, 0], f: 46 } },
          { br: 'wrong', a: 8.3, z: 9.9, sub: { t: '앞에 할머니가 건너고 있어요!' }, cam: { on: 'seo', p: [[-1.9, 1.75, 0.55], [-1.6, 1.65, 0.45]], l: [6, 0.7, -0.2], f: 46 } },
          { br: 'wrong', a: 9.9, z: 11.6, rate: 0.5, fx: 'slow', ev: [[0.1, 'skidBurst'], [0.95, 'shake']], cam: { p: [[-9.4, 0.8, 0.2], [-9.6, 0.85, 0.5]], l: [[-15.6, 0.8, 3.0], [-13.4, 0.85, 2.8]], f: 48 }, foc: 'gm' },
          { br: 'wrong', a: 11.6, z: 13.4, sub: { t: '할머니 바로 앞에서 겨우 멈췄어요.' }, cam: { p: [[-10.2, 1.3, -1.2], [-10.5, 1.3, -0.8]], l: [-12.9, 0.95, 3.1], f: 46 } },
          { br: 'wrong', a: 11.9, z: 11.9, dur: 4.6, step: '하늘에서 보면?', sub: { t: '흔들려서 늦게 멈추는 바람에, 정지선을 이만큼 넘었어요.' }, tick: function (f, u) { var a = f.prop('bar'), k = f.sm(u * 1.8), x1 = f.actor('jun').x + 0.45; a.set(-15.2, 2.45, -15.2 + (x1 + 15.2) * k, 3.45, 0xff3b2a, 0.85); if (u > 0.985) a.visible = false; }, cam: { p: [[-14.2, 9.4, 4.4], [-14.0, 8.4, 4.2]], l: [-13.6, 0, 2.3], f: 42, hand: 0 } },
          { br: 'wrong', a: 15.0, z: 18.2, sub: { t: '하나에 한 명, 안전모 쓰고, 면허가 있어야 타요. 다치지 않아 다행이에요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-11.6, 1.6, 1.0], [-11.9, 1.55, 1.2]], l: [-13.9, 1.1, 3.9], f: 46 } },
          { br: 'wrong', a: 18.2, pick: { q: '괜찮아요. 다시 골라 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'jun', p: [2.2, 1.4, -2.2], l: [-0.1, 1.0, 0.2], f: 42 } }],
        rew: [{ br: 'wrong', a: 11.6, z: 6.2, dur: 2.0, fx: 'rew', s0: 'whoosh', cam: { on: 'jun', p: [3.6, 1.6, -2.6], l: [0, 0.9, 0], f: 50 } },
          { a: 5.2, pick: { q: '서연이는 뭐라고 할까요?', o: [{ i: '🛴', t: '좋아, 뒤에 탈게!', go: 'wrong' }, { i: '🚶', t: '안 돼. 세워 두고 같이 걷자', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'seo', p: [[-1.25, 1.4, -1.75], [-1.05, 1.38, -1.5]], l: [0.05, 1.2, 0], f: 38 } }],
        right: [
          { br: 'right', a: 5.2, z: 7.4, sub: { t: '우린 아직 면허도 없잖아. 떡볶이 먹으면서 걷자!', who: '서연', k: 'teen' }, cam: { on: 'seo', p: [[-1.9, 1.5, -1.6], [-2.3, 1.5, -1.9]], l: [-0.4, 1.15, 0], f: 42 } },
          { br: 'right', a: 7.4, z: 10.6, sub: { t: '걸으니까 이야기도 더 많이 할 수 있어요.' }, cam: { on: 'jun', p: [[4.6, 1.35, -0.5], [4.0, 1.35, -0.3]], l: [0.4, 1.0, 0.3], f: 40 } },
          { br: 'right', a: 14.6, z: 18.6, step: '제대로 타면?', sub: { t: '한 명만, 안전모 쓰고, 정지선 앞에서 멈춰요.' }, cam: { on: 'solo', p: [[3.6, 1.4, -2.4], [2.8, 1.35, -2.2]], l: [0, 0.95, 0.2], f: 44 } },
          { br: 'right', a: 18.6, z: 21.6, s0: 'jingle', sub: { t: '멋진 거절이었어요! 덕분에 모두 안전해요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-9.0, 1.5, 1.4], [-9.3, 1.5, 1.7]], l: [-12.0, 1.1, 5.8], f: 48 } }]
      } };
  });

  // ④ 바퀴가 0 이 될 때까지 ─ 빨간불 우회전
  TG.SafeStories.push(function () {
    var van = P([[-90, 1.8], [-1.8, 1.8, 6.5], [-1.8, 90]]), we = P([[90, -1.8], [-90, -1.8]]), ns = P([[-1.8, -90], [-1.8, 90]]), sn = P([[1.8, 120], [1.8, -90]]), LINE = 71.7;
    return { id: 'turn', icon: '🛑', name: '바퀴가 0이 될 때까지', who: '운전자', mood: 'day', az: 42, el: 54, rule: '빨간불에 우회전할 때는 정지선 앞에서 바퀴가 완전히 멈춘 뒤에!', adult: '살살 굴러가는 것은 멈춘 것이 아닙니다. 멈춘 다음에 오른쪽 사람을 보세요.', law: 'pedestrian', talk: '엄마 아빠 차에서 “바퀴 멈췄어요!” 하고 외쳐 보기',
      sig: function (T, br) { return ['r', 'r', 0]; },
      people: [
        { id: 'gm', kind: 'civilian', v: 'gm', model: 'seniorf', opt: { model: 'seniorf', female: true, shirt: 0xb46a8c, pants: 0x5a5560 }, tr: { main: [[0, -11.6, 9.6, { h: Math.PI }], [5, -11.6, 9.4], [9.6, -11.6, 5.1, { h: Math.PI }], [40, -11.6, 5.1]], wrong: [[10, -11.4, 4.9, { h: Math.PI }], [11.5, -11.3, 3.35, { h: Math.PI, x: 'oh', look: 1.1 }], [40, -11.3, 3.35]], right: [[10, -11.6, 5.0, { h: Math.PI }], [20.6, -11.4, -5.4, { h: -1.9, x: 'wave' }], [40, -11.4, -5.4]] } },
        { id: 'kid', name: '민지', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: [[0, -10.7, 9.8, { h: Math.PI }], [5, -10.7, 9.6], [9.6, -10.7, 5.3, { h: Math.PI }], [40, -10.7, 5.3]], wrong: [[10, -10.7, 5.3, { h: Math.PI }], [40, -10.7, 5.3]], right: [[10, -10.7, 5.2, { h: Math.PI, x: 'raise', look: 0.5 }], [20.6, -10.5, -5.2, { h: -1.9, x: 'wave' }], [40, -10.5, -5.2]] } },
        { id: 'man', kind: 'civilian', v: 'm2', model: 'civilian', opt: { shirt: 0x5c7f9e, pants: 0x2b2f38 }, tr: { main: [[0, 7.0, 34], [40, 7.0, -10]] } }],
      cars: [{ id: 'me', type: 'suv', col: 0x2f6fc4, path: van, ind: function (T) { return T > 4 ? 1 : 0; }, mv: { main: { sp: V(9, [[0, 7]]) }, wrong: { sp: V(72.7, [[10, 3.0], [10.55, 3.0], [11.2, 0]]) }, right: function (T, c) { var o = c.off || LINE - 0.6; return T < 21.4 ? { s: o, v: 0, a: 0 } : V(o, [[21.4, 0], [23.4, 3.4], [40, 3.4]])(T); } } },
        { id: 'c1', type: 'sedan', col: 0xf1f2f3, path: ns, mv: { main: { sp: V(40, [[0, 8]]) } } }, { id: 'c2', type: 'hatch', col: 0xb8332c, path: sn, mv: { main: { sp: V(40, [[0, 8]]) } } }, { id: 'c3', type: 'taxi', path: sn, mv: { main: { sp: V(-14, [[0, 8]]) } } }, { id: 'c5', type: 'sedan', col: 0x17191c, path: we, mv: { main: { sp: V(72.4, [[0, 0]]) } } }],
      clips: {
        main: [
          { a: 0, z: 3.4, title: { t: '바퀴가 0이 될 때까지', s: '빨간불에 우회전' }, cam: { on: 'me', p: [[7.5, 1.9, -4.6], [6.4, 1.5, -3.6]], l: [0, 0.7, 0], f: [44, 40] } },
          { a: 3.4, z: 6.0, sub: { t: '빨간불이에요. 우회전하려면 어떻게 해야 할까요?' }, fx: 'pov', cam: { pov: 'me', yaw: -0.02, pit: -0.06, f: 52, ey: 1.45 } },
          { a: 6.0, play: function (f, C) { return brake(f, C); } }],
        wrong: [
          { br: 'wrong', a: 10, z: 11.25, rate: 0.55, fx: 'slow', ev: [[0.4, 'skidBurst'], [0.92, 'shake']], sub: { t: '안 멈추고 살살 굴러갔더니…' }, cam: { p: [[-8.6, 1.3, 7.2], [-8.4, 1.25, 6.6]], l: [[-13.4, 0.9, 3.6], [-12.6, 0.9, 3.0]], f: 48 }, foc: 'gm' },
          { br: 'wrong', a: 11.25, z: 13.4, sub: { t: '할머니가 깜짝 놀랐어요!' }, cam: { p: [[-8.3, 1.4, 0.4], [-8.6, 1.35, 0.7]], l: [-12.4, 0.95, 3.0], f: 46 } },
          { br: 'wrong', a: 10, z: 11.2, dur: 4.2, fx: 'pov', step: '운전석에서 보면?', sub: { t: '왼쪽에서 오는 차만 보다가, 오른쪽 할머니를 늦게 봤어요.' }, mark: { on: 'gm', t: '여기!', y: 0.9, at: 0.6 }, cam: { pov: 'me', yaw: [0.55, 0.50, -0.50, -0.52], pit: -0.07, f: 56, ey: 1.45 } },
          { br: 'wrong', a: 12, pick: { q: '괜찮아요. 이번에는 0까지 밟아 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'gm', p: [2.4, 1.35, -1.6], l: [-0.5, 1.0, 0], f: 42 } }],
        rew: [{ br: 'wrong', a: 11.5, z: 10, dur: 0.9, fx: 'rew', s0: 'whoosh', cam: { p: [-8.4, 1.4, 7], l: [-12.6, 0.9, 3], f: 48 } }, { a: 9.4, z: 6.0, dur: 1.5, fx: 'rew', cam: { on: 'me', p: [6.6, 1.8, -3.4], l: [0, 0.7, 0], f: 46 } }, { a: 6.0, play: function (f, C) { return brake(f, C); } }],
        right: [
          { br: 'right', a: 10.0, z: 13.2, fx: 'pov', step: '멈추고 보면?', sub: { t: '멈추니까 오른쪽에서 나오는 할머니가 보여요.' }, mark: { on: 'gm', t: '보여요!', y: 0.9, at: 0.05 }, cam: { pov: 'me', yaw: [-0.30, -0.18], pit: -0.07, f: 54, ey: 1.45 } },
          { br: 'right', a: 13.2, z: 17.6, rate: 1.3, sub: { t: '먼저 건너세요. 사람이 다 건널 때까지 기다려요.' }, cam: { p: [[-7.6, 1.5, -3.6], [-7.9, 1.45, -3.0]], l: [[-12.6, 1.0, 2.2], [-12.4, 1.0, 0]], f: 46 } },
          { br: 'right', a: 20.4, z: 22.0, s0: 'totDing', sub: { t: '고맙습니다!', who: '민지', k: 'kid' }, cam: { p: [[-14.2, 1.3, -7.6], [-13.9, 1.25, -7.3]], l: [-10.9, 0.95, -5.0], f: 40 } },
          { br: 'right', a: 22.0, z: 26.2, sub: { t: '아무도 없는 걸 보고, 천천히 돌아요.' }, s0: null, cam: { p: [[1.0, 2.2, -3.6], [2.6, 1.8, 0.4]], l: [[-9, 0.6, 2.2], [-2.6, 0.6, 5.4]], f: 44 } }]
      } };
    function brake(f, C) { return TG.SafePlay.brake({ key: 'turn', car: 'me', s0: 51, v0: 7, line: LINE, z: 9.6, creep: 2.9, dec: 3.7, q: '정지선 앞에서 바퀴를 0으로!', b: '브레이크', ok: 'right', no: 'wrong', cam: { pov: 'me', yaw: -0.03, pit: -0.10, f: 54, ey: 1.45 } })(f, C); }
  });

  // ⑤ 2초 동안 눈을 감으면 ─ 운전 중 휴대전화
  TG.SafeStories.push(function () {
    var ew = P([[-90, 1.8], [90, 1.8]]), we = P([[90, -1.8], [-90, -1.8]]), ns = P([[-1.8, -90], [-1.8, 90]]), v = 30 / 3.6, S0 = 49.8 - v * 6, D2 = v * 2;
    return { id: 'phone', icon: '📱', name: '2초 동안 눈을 감으면', who: '운전자', mood: 'day', az: 42, el: 54, rule: '운전 중 휴대전화 2초는, 눈을 감고 달리는 2초!', adult: '시속 30km로 2초면 약 ' + Math.round(D2) + 'm(30 ÷ 3.6 × 2로 계산)를 앞을 못 보고 갑니다.', law: 'phone', talk: '차에 타면 휴대전화는 어디에 둘까?',
      sig: function (T) { return [T < 5.6 ? 'g' : T < 7.0 ? 'y' : 'r', T < 5 ? 'g' : 'r', 5 - T]; },
      people: [
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, -11.9, 6.6, { h: Math.PI }], [3, -11.9, 5.0, { h: Math.PI }], [40, -11.9, 5.0]], wrong: [[6, -11.9, 5.0, { h: Math.PI }], [7.7, -11.9, 5.0, { x: 'raise' }], [9.35, -11.7, 2.7, { h: Math.PI, x: 'oh', look: 1.1 }], [40, -11.7, 2.7]], right: [[6, -11.9, 5.0, { h: Math.PI }], [8.6, -11.9, 5.0, { x: 'raise', look: 0.7 }], [9.9, -11.9, 5.0, { look: 0.4 }], [17.6, -11.6, -5.2, { h: 0.7, x: 'wave' }], [40, -11.6, -5.2]] } },
        { id: 'fr', kind: 'kid', v: 'f', model: 'kidf', opt: { female: true }, tr: { main: [[0, -10.6, 6.9, { h: Math.PI }], [3, -10.6, 5.2, { h: Math.PI }], [40, -10.6, 5.2]], right: [[6, -10.6, 5.2, { h: Math.PI }], [9.0, -10.6, 5.2, { x: 'raise' }], [10.3, -10.6, 5.2], [18.0, -10.4, -5.2, { h: 0.5, x: 'wave' }], [40, -10.4, -5.2]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -13.9, -5.6, { h: 0.2 }], [40, -13.9, -5.6]], right: [[17, -13.9, -5.6, { h: 0.9, x: 'thumb' }], [40, -13.9, -5.6]] } }],
      cars: [{ id: 'me', type: 'hatch', col: 0xc23a30, path: ew, mv: { main: { sp: V(S0, [[0, v]]) }, wrong: { sp: V(S0, [[0, v], [8.3, v], [9.49, 0]]) }, right: { sp: V(S0, [[0, v], [7.3, v], [9.95, 0], [40, 0]]) } } },
        { id: 'c1', type: 'sedan', col: 0x22406b, path: we, mv: { main: { sp: V(76, [[0, v]]) } } }, { id: 'c2', type: 'suv', col: 0xf1f2f3, path: ns, mv: { main: { sp: V(72.2, [[7.6, 0], [11, 7]]) } } }],
      setup: function (f) { f.prop('bar').visible = false; }, close: function (f) { f.unprop(); f.UI.phone(null); },
      clips: {
        main: [
          { a: 0, z: 3.2, title: { t: '2초 동안 눈을 감으면', s: '퇴근길 자동차 안' }, cam: { on: 'me', p: [[8, 2.0, -4.4], [6.6, 1.6, -3.6]], l: [0, 0.7, 0], f: [44, 40] } },
          { a: 3.2, z: 5.2, fx: 'pov', sub: { t: '초록불. 어린이 보호구역을 시속 30km로 가고 있어요.' }, cam: { pov: 'me', pit: -0.08, f: 52, ey: 1.40 } },
          { a: 5.2, z: 6.0, dur: 1.2, fx: 'pov', s0: 'bell', sub: { t: '띠링! 문자가 왔어요.' }, on: function (f) { f.cabin.phone.visible = true; }, cam: { pov: 'me', yaw: [0, -0.10], pit: [-0.08, -0.26], f: [52, 46], ey: 1.40 } },
          { a: 6.0, slow: 0, pick: { q: '문자가 왔어요. 어떻게 할까요?', o: [{ i: '📱', t: '딱 2초만 볼게', go: 'wrong' }, { i: '🙅', t: '도착해서 볼게', ok: 1, go: 'right' }] }, on: function (f) { f.cabin.phone.visible = true; }, cam: { pov: 'me', yaw: -0.10, pit: -0.26, f: 46, ey: 1.40 } }],
        wrong: [
          { br: 'wrong', a: 6.0, z: 8.0, rate: 0.62, fx: 'slow', on: function (f) { f.UI.phone(['어디쯤이야?', '저녁 뭐 먹을까?', '>거의 다 왔…']); }, tick: function (f, u) { f.UI.step(u < 0.5 ? '1초' : '2초'); }, cam: { pov: 'me', yaw: -0.10, pit: -0.30, f: 44, ey: 1.40 } },
          { br: 'wrong', a: 8.0, z: 9.5, rate: 0.6, fx: 'pov', on: function (f) { f.UI.phone(null); f.UI.step(''); }, ev: [[0.2, 'skidBurst'], [0.95, 'shake']], sub: { t: '앗!' }, cam: { pov: 'me', yaw: [-0.04, -0.12], pit: -0.09, f: 50, ey: 1.40 } },
          { br: 'wrong', a: 9.5, z: 11.4, sub: { t: '정지선을 넘어, 아이 앞에서 겨우 멈췄어요.' }, cam: { p: [[-8.8, 1.2, -0.6], [-9.0, 1.2, -0.2]], l: [-13.0, 0.85, 2.4], f: 46 } },
          { br: 'wrong', a: 6.0, z: 8.0, dur: 4.6, step: '하늘에서 보면?', sub: { t: '파란 띠만큼 앞을 안 보고 달렸어요. 약 ' + Math.round(D2) + 'm!' }, tick: function (f, u) { var b = f.prop('bar'), c = f.car('me'), x0 = -90 + S0 + v * 6 + 2.05; b.set(x0, 0.4, Math.max(x0 + 0.05, c.x + 2.05), 3.2, 0x12c8ff, 0.85); if (u > 0.985) b.visible = false; }, cam: { p: [[-29.5, 21, 9.5], [-28.5, 19, 8]], l: [[-29.5, 0, 1.4], [-28.0, 0, 1.4]], f: 46, hand: 0, pt: { p: [[-28.5, 34, 6], [-28.5, 32, 5]] } } },
          { br: 'wrong', a: 9.8, pick: { q: '괜찮아요. 다시 골라 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'kid', p: [2.0, 1.1, -1.9], l: [-0.2, 0.85, 0], f: 40 } }],
        rew: [{ br: 'wrong', a: 9.5, z: 6.0, dur: 1.9, fx: 'rew', s0: 'whoosh', cam: { on: 'me', p: [6.4, 2.0, -3.6], l: [0, 0.7, 0], f: 48 } }, { a: 6.0, slow: 0, pick: { q: '문자가 왔어요. 이번에는?', o: [{ i: '📱', t: '딱 2초만 볼게', go: 'wrong' }, { i: '🙅', t: '도착해서 볼게', ok: 1, go: 'right' }] }, wait: 2.6, on: function (f) { f.cabin.phone.visible = true; }, cam: { pov: 'me', yaw: -0.10, pit: -0.26, f: 46, ey: 1.40 } }],
        right: [
          { br: 'right', a: 6.0, z: 7.6, fx: 'pov', sub: { t: '지금은 앞을 볼 시간. 문자는 도착해서 볼게요.' }, cam: { pov: 'me', yaw: [-0.10, 0], pit: [-0.24, -0.07], f: [46, 52], ey: 1.40 } },
          { br: 'right', a: 7.6, z: 10.4, fx: 'pov', sub: { t: '빨간불도, 기다리는 아이도 잘 보여요.' }, mark: { on: 'kid', t: '보여요!', y: 0.7, at: 0.25 }, cam: { pov: 'me', yaw: [-0.02, -0.16], pit: -0.07, f: 50, ey: 1.40 } },
          { br: 'right', a: 11.4, z: 14.6, sub: { t: '정지선 앞에 부드럽게 멈췄어요. 아이들이 손을 들고 건너요.' }, cam: { p: [[-7.4, 1.3, -2.6], [-7.8, 1.3, -2.0]], l: [[-13.0, 0.95, 2.6], [-12.6, 0.95, 1.2]], f: 46 } },
          { br: 'right', a: 18.0, z: 21.0, s0: 'jingle', sub: { t: '2초를 아끼지 않으니, 모두가 안전해요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-8.7, 1.45, -1.7], [-9.0, 1.4, -2.0]], l: [-12.5, 1.1, -5.6], f: 44, pt: { p: [[-7.4, 1.6, 1.2], [-7.7, 1.5, 0.8]], l: [-12.0, 1.0, -5.4] } } }]
      } };
  });

  // ⑥ 밤에는 반짝이는 옷 ─ 밤길 보행자
  TG.SafeStories.push(function () {
    var sn = P([[1.8, 140], [1.8, -90]]), ew = P([[-110, 1.8], [110, 1.8]]), v = 30 / 3.6;
    function gran(on) { var K = { main: [[0, -7.0, 14.4, { h: 0.4, hide: !on }], [4, -7.0, 14.4, { h: 0.4 }], [40, -7.0, 14.4]] }; return K; }
    var A = { h: 0.4 }; function dark(sh) { return { main: [[0, -6.6, 13.2, { h: 1.9, hide: !sh }], [40, -6.6, 13.2]], wrong: [[4, -6.6, 11.4, { h: HP, hide: !sh }], [5.9, -4.9, 11.0, { h: HP }], [6.1, -4.9, 11.0], [11.75, 0.25, 11.0, { h: HP, x: 'oh', look: -1.0 }], [40, 0.25, 11.0]], right: [[4, -6.6, 11.4, { h: HP, hide: sh, x: 'wave' }], [5.6, -4.9, 11.0, { h: HP, x: null, look: 0.9 }], [6.5, -4.9, 11.0, { look: -0.9 }], [7.5, -4.9, 11.0, { x: 'raise', look: -0.4 }], [18.0, 5.6, 11.2, { h: 1.9, x: 'wave', look: 0 }], [40, 5.6, 11.2]] }; }
    var bright = dark(false); bright.main = [[0, -6.6, 13.2, { hide: true }], [40, -6.6, 13.2]]; bright.wrong = [[4, -6.6, 13.2, { hide: true }], [40, -6.6, 13.2]]; var dk = dark(true); dk.right = [[4, -6.6, 13.2, { hide: true }], [40, -6.6, 13.2]];
    return { id: 'night', icon: '🌙', name: '밤에는 반짝이는 옷', who: '어르신', mood: 'night', rule: '밤길에는 밝은 옷, 반짝이는 띠. 운전자 눈에 먼저 보여요.', adult: '밤에는 전조등이 닿기 전까지 어두운 옷을 입은 사람이 잘 보이지 않습니다. 횡단보도 앞에서는 미리 속도를 줄이세요.', law: 'pedestrian', talk: '할머니 가방에 반짝이 띠를 달아 드리기',
      sig: function (T) { return ['b', 'b', 0]; },
      people: [{ id: 'gd', kind: 'civilian', v: 'gd', model: 'seniorf', opt: { model: 'seniorf', female: true, shirt: 0x1b1d22, pants: 0x15161a }, tr: dk }, { id: 'gb', kind: 'civilian', v: 'gb', model: 'seniorf', opt: { model: 'seniorf', female: true, shirt: 0xf6ff5a, pants: 0xe9edf0 }, tr: bright },
        { id: 'mom', kind: 'civilian', v: 'mom', model: 'civilian', opt: { female: true, shirt: 0xe9a23b, pants: 0x39465a }, tr: { main: [[0, -7.4, 14.6, { h: 2.2 }], [40, -7.4, 14.6]] } },
        { id: 'kid', name: '하늘이', kind: 'kid', model: 'kid', tr: { main: [[0, -6.3, 14.3, { h: 2.6 }], [2, -6.3, 14.3, { x: 'wave' }], [4, -6.3, 14.3, { x: null }], [40, -6.3, 14.3]], wrong: [[4, -6.3, 14.0, { h: 1.9 }], [40, -6.3, 14.0]], right: [[4, -6.3, 14.0, { h: 2.0, x: 'clap' }], [7, -6.3, 14.0, { x: 'wave' }], [40, -6.3, 14.0]] } }],
      cars: [{ id: 'me', type: 'sedan', col: 0xe9ebec, path: sn, mv: { main: { sp: V(27.2, [[0, v]]) }, wrong: { sp: V(27.2, [[0, v], [11.0, v], [12.19, 0]]) }, right: { sp: V(27.2, [[0, v], [9.2, v], [13.3, 0], [19, 0]]) } } }, { id: 'c1', type: 'taxi', path: ew, mv: { main: { sp: V(66, [[0, 8]]) } } }, { id: 'c2', type: 'sedan', col: 0x22406b, path: ew, mv: { main: { sp: V(-90, [[0, 8]]) } } }],
      setup: function (f) { f.actor('gd').pk = f.actor('gb').pk = 'seniorf'; f.paint(f.actor('gd'), { vest: 0x17181c, piping: 0x0c0d10, pouch: 0x17181c, zip: 0x0c0d10 }); f.paint(f.actor('gb'), { vest: 0xff7a1a, piping: 0xffffff, zip: 0xffffff, pouch: 0xfff04a }, { piping: 3.2, vest: 1.25 }); },
      clips: {
        main: [
          { a: 0, z: 3.4, title: { t: '밤에는 반짝이는 옷', s: '저녁 산책' }, cam: { p: [[-0.6, 2.3, 16.6], [-1.6, 1.8, 15.6]], l: [-6.8, 1.0, 13.7], f: [46, 40] } },
          { a: 3.4, slow: 0, pick: { q: '할머니, 밤 산책에 어떤 옷이 좋을까요?', o: [{ i: '🧥', t: '늘 입던 검은 옷', go: 'wrong' }, { i: '🦺', t: '밝은 옷과 반짝이 띠', ok: 1, go: 'right' }] }, cam: { on: 'gd', p: [[2.7, 1.3, -1.0], [2.3, 1.3, -0.8]], l: [0.35, 0.98, 0], f: 40 } }],
        wrong: [
          { br: 'wrong', a: 6.2, z: 8.4, sub: { t: '신호가 깜빡이는 밤길. 할머니가 건너기 시작했어요.' }, cam: { p: [[-8.6, 1.9, 14.4], [-8.2, 1.8, 14.0]], l: [[-4.4, 0.9, 11], [-2.4, 0.9, 11]], f: 46 } },
          { br: 'wrong', a: 8.4, z: 10.7, fx: 'pov', step: '운전석에서 보면?', sub: { t: '앞에 사람이 있을까요? 잘 안 보여요.' }, cam: { pov: 'me', yaw: 0.02, pit: -0.05, f: 40, ey: 1.30 } },
          { br: 'wrong', a: 10.7, z: 12.25, rate: 0.55, fx: 'pov', ev: [[0.25, 'skidBurst'], [0.95, 'shake']], sub: { t: '앗, 사람이다!' }, cam: { pov: 'me', yaw: 0.05, pit: -0.06, f: 44, ey: 1.30 } },
          { br: 'wrong', a: 12.25, z: 14.4, sub: { t: '검은 옷은 가까이 와서야 보였어요.' }, cam: { p: [[-2.4, 1.3, 7.2], [-2.1, 1.3, 7.5]], l: [1.2, 0.9, 12.4], f: 48 } },
          { br: 'wrong', a: 14.4, pick: { q: '괜찮아요. 옷을 다시 골라 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'gd', p: [-2.2, 1.35, -1.9], l: [0.2, 1.0, 0], f: 42 } }],
        rew: [{ br: 'wrong', a: 12.2, z: 5, dur: 1.9, fx: 'rew', s0: 'whoosh', cam: { p: [-3.4, 2.6, 5.4], l: [-1.4, 0.8, 12], f: 52 } }, { a: 3.4, slow: 0, pick: { q: '할머니, 이번에는 어떤 옷이 좋을까요?', o: [{ i: '🧥', t: '늘 입던 검은 옷', go: 'wrong' }, { i: '🦺', t: '밝은 옷과 반짝이 띠', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'gd', p: [[2.7, 1.3, -1.0], [2.3, 1.3, -0.8]], l: [0.35, 0.98, 0], f: 40 } }],
        right: [
          { br: 'right', a: 4.0, z: 6.0, s0: 'totBoing', sub: { t: '할머니, 반짝반짝해요!', who: '하늘이', k: 'kid' }, cam: { p: [[-5.0, 1.65, 7.6], [-5.2, 1.55, 8.0]], l: [-6.15, 1.0, 13.0], f: 46 } },
          { br: 'right', a: 6.0, z: 8.4, sub: { t: '멈추고, 양쪽을 살피고, 손을 들어요.' }, cam: { p: [[-1.6, 1.25, 8.6], [-1.3, 1.25, 8.9]], l: [-4.7, 1.0, 11.1], f: 42 } },
          { br: 'right', a: 8.4, z: 11.0, fx: 'pov', step: '운전석에서 보면?', sub: { t: '멀리서도 바로 보여요. 미리 천천히!' }, mark: { on: 'gb', t: '잘 보여요', y: 0.9, at: 0.1 }, cam: { pov: 'me', yaw: 0.03, pit: -0.05, f: 40, ey: 1.30 } },
          { br: 'right', a: 13.0, z: 16.0, sub: { t: '차가 넉넉히 멀리서 멈췄어요.' }, cam: { p: [[-1.4, 1.5, 6.8], [-0.4, 1.5, 6.8]], l: [[1.0, 0.95, 12.6], [2.6, 0.95, 12.6]], f: 48 } },
          { br: 'right', a: 18.0, z: 21.0, s0: 'jingle', sub: { t: '밝은 옷 하나로 밤길이 훨씬 안전해졌어요.' }, cam: { p: [[8.6, 1.3, 8.6], [8.2, 1.3, 8.9]], l: [5.6, 1.05, 11.2], f: 40 } }]
      } };
  });

  // ⑦ 횡단보도에서는 내려서 끌기 ─ 자전거
  TG.SafeStories.push(function () {
    var ew = P([[-90, 1.8], [90, 1.8]]), me = P([[-1.8, -90], [-1.8, -1.8, 6.5], [-90, -1.8]]), sn = P([[1.8, 90], [1.8, -90]]), X = -11.2, up = [[6.3, 0], [8.2, 5]], dash = V(0, [[8.7, 0], [9.9, 3.8], [10.75, 3.8], [11.35, 0]]);
    function rideX(T) { return -38 + 3.6 * T; }
    var walkK = { main: [[3.2, X, 5.2, { h: Math.PI }], [40, X, 5.2]], right: [[8.4, X, 5.2, { h: Math.PI, look: 0.7, x: 'push2' }], [9.4, X, 5.2, { look: -0.6 }], [10.0, X, 5.2, { look: 0 }], [18.2, X, -5.5, { h: Math.PI }], [18.9, X, -5.7, { h: 0.5 }], [40, X, -5.7]] };
    return { id: 'cycle', icon: '🚲', name: '횡단보도에서는 내려서 끌기', who: '청소년', mood: 'day', az: 42, el: 50, rule: '횡단보도에서는 자전거에서 내려서 끌고 걸어가요.', adult: '자전거도 차입니다. 내려서 끌고 가면 보행자로 보호받습니다. 우회전할 때는 달려오는 자전거까지 살펴 주세요.', law: 'bikeCross', talk: '내 자전거 브레이크와 안전모 함께 살펴보기', cls: 'bike',
      sig: function (T) { return [T < 4.4 ? 'g' : T < 5.7 ? 'y' : 'r', 'r', 0]; },
      people: [
        { id: 'jun', name: '준호', kind: 'civilian', v: 'teen', model: 'teen', opt: { model: 'teen', shirt: 0x2f5fc4, pants: 0x2b2f38 }, tr: { main: function (m, T, f) { if (T < 3.2) { m.x = rideX(T); m.z = 2.75; m.h = HP; m.v = 0; m.set('idle'); m.xact = 'bars'; m.cyc = T * 5.6; m.look = 0; m.hidd = false; return; } walk(m, T, f, walkK.main); m.xact = 'push2'; }, wrong: function (m, T, f) { var r = dash(T); m.x = X; m.z = 5.2 - r.s; m.h = Math.PI; m.v = 0; m.set('idle'); m.xact = 'bars'; m.cyc = r.s * 1.5 + 0.8; m.look = r.v < 0.1 && T > 11 ? -0.9 : 0; m.hidd = false; }, right: function (m, T, f) { walk(m, T, f, walkK.right); m.xact = 'push2'; } } },
        { id: 'seo', name: '서연', kind: 'civilian', v: 'teenf', model: 'teenf', opt: { model: 'teenf', female: true, shirt: 0xf2d24a, pants: 0x39506b }, tr: { main: [[0, -12.4, 5.5, { h: Math.PI }], [40, -12.4, 5.5]], wrong: [[8.4, -12.4, 5.5, { h: Math.PI }], [11.2, -12.4, 5.5, { x: 'oh' }], [40, -12.4, 5.5]], right: [[8.4, -12.4, 5.5, { h: Math.PI }], [10.3, -12.4, 5.5], [18.6, -12.4, -5.6, { h: 0.6, x: 'wave' }], [40, -12.4, -5.6]] } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, -9.7, -6.5, { h: 0.1 }], [40, -9.7, -6.5]], right: [[17, -9.7, -6.5, { h: 0.1 }], [19, -9.7, -6.5, { h: 0.2, x: 'thumb' }], [40, -9.7, -6.5]] } }],
      cars: [{ id: 'me', type: 'suv', col: 0xe9ebec, path: me, ind: function (T) { return T > 4 ? 1 : 0; }, mv: { main: { sp: V(72.2, up) }, wrong: { sp: V(72.2, up.concat([[10.3, 5], [11.4, 0]])) }, right: { sp: V(72.2, up.concat([[9.9, 5], [11.8, 0], [20.5, 0], [23, 4]])) } } },
        { id: 'c5', type: 'sedan', col: 0x22406b, path: ew, mv: { main: { sp: V(30, [[0, 8], [4.0, 8], [6.6, 0]]) } } }, { id: 'c2', type: 'hatch', col: 0xb8332c, path: sn, mv: { main: { sp: V(72.2, [[6.6, 0], [9, 7]]) } } }],
      setup: function (f) { f.prop('cycle'); }, close: function (f) { f.unprop(); var a = f.actor('jun'); if (a) a.cyc = undefined; f.helmet(f.actor('jun'), false); },
      each: function (f, T, br) { var b = f.prop('cycle'), m = f.actor('jun'), s = Math.sin(m.h), c = Math.cos(m.h), on = br === 'wrong' || T < 3.2; m.pk = 'teen'; f.helmet(m, true, 0xf4f6f8); if (on) { b.put(m.x + s * 0.17, br === 'wrong' && m.z > 3.7 ? 0.15 : 0, m.z + c * 0.17, m.h, br === 'wrong' ? dash(T).s : 3.6 * T); m.lift = b.position.y; b.crank.rotation.x = m.cyc; } else { m.cyc = undefined; m.lift = undefined; b.put(m.x - c * 0.46 + s * 0.12, f.stage.groundY(m.x - c * 0.46, m.z), m.z + s * 0.46 + c * 0.12, m.h, m.z, 0); b.crank.rotation.x = 0.9; } },
      clips: {
        main: [
          { a: 0, z: 3.15, title: { t: '횡단보도에서는 내려서 끌기', s: '자전거 타고 집에 가는 길' }, cam: { on: 'jun', p: [[2.9, 1.2, 3.4], [2.5, 1.15, 2.7]], l: [0, 0.95, 0.1], f: [44, 40] } },
          { a: 3.3, z: 5.8, sub: { t: '길을 건너야 해요. 횡단보도 앞에 멈췄어요.' }, cam: { p: [[-7.6, 1.5, 7.8], [-8.0, 1.45, 7.4]], l: [-11.4, 0.95, 5.0], f: 44 } },
          { a: 5.9, pick: { q: '초록불이에요. 자전거로 어떻게 건널까요?', o: [{ i: '🚴', t: '타고 쌩 건너기', go: 'wrong' }, { i: '🚶', t: '내려서 끌고 걷기', ok: 1, go: 'right' }] }, cam: { on: 'jun', p: [[2.0, 1.5, 1.9], [1.7, 1.45, 1.6]], l: [-0.1, 1.15, 0], f: 38 } }],
        wrong: [
          { br: 'wrong', a: 8.6, z: 10.2, sub: { t: '빨리 가면 되지!', who: '준호', k: 'teen' }, cam: { p: [[-7.6, 1.1, 4.4], [-7.9, 1.05, 2.4]], l: [[-11.2, 0.9, 4.8], [-11.2, 0.9, 1.6]], f: 46 } },
          { br: 'wrong', a: 10.1, z: 11.45, rate: 0.45, fx: 'slow', s0: 'whoosh', ev: [[0.3, 'skidBurst'], [0.93, 'shake']], cam: { p: [[-14.2, 1.1, 0.6], [-13.8, 1.05, 0.2]], l: [[-9.8, 0.9, 0.0], [-9.4, 0.9, -1.5]], f: 52 }, foc: 'jun' },
          { br: 'wrong', a: 11.45, z: 13.4, sub: { t: '자전거도 차도, 겨우 멈췄어요.' }, cam: { p: [[-11.0, 1.6, 2.6], [-11.4, 1.55, 2.4]], l: [-9.3, 0.9, -1.7], f: 48 } },
          { br: 'wrong', a: 9.0, z: 10.75, dur: 4.4, fx: 'pov', step: '운전석에서 보면?', sub: { t: '건너는 사람이 없는 줄 알았는데, 자전거가 쌩 들어왔어요.' }, mark: { on: 'jun', t: '자전거!', y: 0.9, at: 0.55 }, cam: { pov: 'me', yaw: [-0.55, 0.12], pit: -0.07, f: 58, ey: 1.45 } },
          { br: 'wrong', a: 12, pick: { q: '괜찮아요. 다시 건너 봐요!', o: [{ i: '⏪', t: '시간 되감기', ok: 1, go: 'rew' }] }, wait: 2.4, cam: { on: 'jun', p: [-2.2, 1.45, 1.7], l: [0, 1.0, 0], f: 42 } }],
        rew: [{ br: 'wrong', a: 11.4, z: 8.7, dur: 1.8, fx: 'rew', s0: 'whoosh', cam: { p: [-15.2, 2.2, 2.4], l: [-11, 0.9, 1.5], f: 52 } }, { a: 5.9, pick: { q: '초록불이에요. 이번에는 어떻게 건널까요?', o: [{ i: '🚴', t: '타고 쌩 건너기', go: 'wrong' }, { i: '🚶', t: '내려서 끌고 걷기', ok: 1, go: 'right' }] }, wait: 2.6, cam: { on: 'jun', p: [[2.0, 1.5, 1.9], [1.7, 1.45, 1.6]], l: [-0.1, 1.15, 0], f: 38 } }],
        right: [
          { br: 'right', a: 8.4, z: 10.2, sub: { t: '내려서, 왼쪽 오른쪽 살피고!', who: '준호', k: 'teen' }, cam: { p: [[-10.0, 1.4, 1.8], [-10.2, 1.4, 2.2]], l: [-11.4, 1.05, 5.2], f: 42 } },
          { br: 'right', a: 10.2, z: 13.2, sub: { t: '끌고 걸으면 나는 보행자예요.' }, cam: { p: [[-7.4, 1.4, 3.6], [-7.9, 1.35, 1.2]], l: [[-11.6, 0.95, 4.6], [-11.6, 0.95, 1.0]], f: 46 } },
          { br: 'right', a: 12.4, z: 15.4, fx: 'pov', step: '운전석에서 보면?', sub: { t: '걸어오니까 멀리서도 보여요. 차도 미리 멈췄어요.' }, mark: { on: 'jun', t: '잘 보여요', y: 0.9, at: 0.1 }, cam: { pov: 'me', yaw: [0.38, 0.10], pit: -0.07, f: 58, ey: 1.45 } },
          { br: 'right', a: 18.9, z: 22, s0: 'jingle', sub: { t: '좋아요! 내려서 끌기, 최고예요.', who: '교통경찰', k: 'officer' }, cam: { p: [[-10.6, 1.5, -1.6], [-10.7, 1.45, -1.9]], l: [-11.0, 1.05, -6.0], f: 48 } }]
      } };
    function walk(m, T, f, K) { var q = f.walkAt(K, T); m.x = q.x0; m.z = q.z0; m.v = q.v; m.h = q.dir !== null ? q.dir : q.hh; m.set(q.act || 'idle'); m.look = q.look || 0; m.crouch = 0; m.hidd = false; }
  });

  // ⑧ 토수니와 얼음 땡 ─ 영아. 점수·틀림·놀람이 없다. 손을 잡아야 건넌다(js/tot.js 규칙 그대로)
  TG.SafeStories.push(function () {
    var van = P([[-60, 1.8], [-1.8, 1.8, 6.5], [-1.8, 90]]), sn = P([[1.8, 90], [1.8, -90]]), ns = P([[-1.8, -90], [-1.8, 90]]), D = 13.4, E = 25.4;
    function K(z, x0) { return [[0, -6.9, z + 3.9], [3.5, -6.9, z + 0.35], [5.0, x0, z, { h: HP }], [D, x0, z, { h: HP }], [E, x0 + 11.0, z + 0.5, { h: 2.2 }], [60, x0 + 11.0, z + 0.5]]; }
    var BR = K(10.15, -4.95);
    return { id: 'tot', icon: '🧊', name: '토수니와 얼음 땡', who: '영아', mood: 'day', az: 116, el: 40, rule: '빨간불에는 얼음! 초록불이면 차를 보고, 손잡고 건너요.', adult: '어린아이는 키가 작아 차에서 잘 보이지 않습니다. 길에서는 늘 손을 잡아 주세요.', law: '', talk: '오늘 산책길에 “얼음 땡” 놀이 해 볼까?', cls: 'tot', soft: 1,
      sig: function (T) { return [T < 7.4 ? 'r' : 'g', T < 8.2 ? 'r' : 'g', Math.max(1, 30 - T)]; },
      people: [
        { id: 'tot', kind: 'tot', model: 'tot', tr: { main: function (m, T, f) { go(m, T, f, K(11.0, -4.95)); if (T < 5.2) m.h = turnH(T); m.xact = T > 12.6 && T < E ? 'hupL' : T > E + 0.3 ? 'clap' : null; } } },
        { id: 'tea', name: '선생님', kind: 'civilian', v: 'mom', model: 'civilian', opt: { female: true, shirt: 0xe9a23b, pants: 0x39465a }, tr: { main: function (m, T, f) { var h = T < 5.2 ? turnH(T) : HP; go(m, T, f, K(11.0, -4.95)); if (T < 5.2) m.h = h; m.x += -Math.cos(h) * 0.5; m.z += Math.sin(h) * 0.5; m.xact = T > 12.8 && T < E ? 'raise' : T > E + 0.5 ? 'clap' : null; } } },
        { id: 'cop', kind: 'officer', model: 'officer', tr: { main: [[0, 6.5, 13.6, { h: -HP }], [E - 1, 6.5, 13.6, { h: -2.4 }], [E + 0.4, 6.5, 13.6, { h: 2.6, x: 'thumb' }], [60, 6.5, 13.6]] } }],
      cars: [{ id: 'van', type: 'van', col: 0xf2c230, path: van, ind: function (T) { return T > 3 ? 1 : 0; }, mv: { main: { sp: V(42.05, [[4.4, 0], [6.6, 4.4], [7.9, 4.4], [10.3, 0]]) } } }, { id: 'c2', type: 'hatch', col: 0xb8332c, path: sn, mv: { main: { sp: V(40, [[0, 8], [2.2, 8], [5.85, 0]]) } } }, { id: 'c1', type: 'sedan', col: 0xf1f2f3, path: ns, mv: { main: { sp: V(76, [[0, 7.5]]) } } }],
      late: function (f, T) { if (T < E) f.link('tea', 'tot'); },   // 선생님 왼손과 아이 오른손이 실제로 맞닿는다
      setup: function (f) { f.prop('bear'); }, close: function (f) { f.unprop(); },
      each: function (f, T) { var b = f.prop('bear'), q = f.walkAt(BR, T), h = q.dir !== null ? q.dir : q.hh, ice = T > 5.0 && T < 8.4; b.pose(q.x0, f.stage.groundY(q.x0, q.z0), q.z0, h, q.v, ice ? 0 : T, T > E + 0.3 ? 2 : T < 3.6 && T > 1.4 ? 0 : T > 12.6 && T < E ? 1 : 0, T < 5 ? -0.5 * f.sm((T - 1) * 2) : T > 8.6 && T < 10.4 ? 0.9 : 0); },
      clips: {
        main: [
          { a: 0, z: 3.0, title: { t: '토수니와 얼음 땡', s: '손잡고 산책 가는 길' }, cam: { p: [[-1.4, 1.4, 11.2], [-2.0, 1.2, 10.4]], l: [[-5.6, 0.75, 14.6], [-5.2, 0.7, 12.6]], f: [44, 42] } },
          { a: 3.0, z: 5.1, s0: 'totBoing', sub: { t: '안녕! 나는 곰돌이 토수니. 같이 길을 건너 볼까?', who: '토수니', k: 'kid' }, cam: { p: [[-2.6, 0.95, 10.0], [-2.9, 0.92, 9.9]], l: [[-5.1, 0.72, 11.4], [-5.0, 0.72, 10.6]], f: 40 } },
          { a: 5.2, pick: { q: '빨간불이에요! 뭐라고 외칠까요?', o: [{ i: '🧊', t: '얼음!', ok: 1, go: 's1' }] }, wait: 3.0, cam: { p: [[-8.4, 1.5, 11.3], [-8.0, 1.45, 11.2]], l: [2.5, 1.55, 11.4], f: 42 } }],
        s1: [
          { a: 5.3, z: 7.6, s0: 'totIce', sub: { t: '얼음! 빨간불에는 딱 멈춰요.' }, cam: { p: [[-1.5, 1.0, 11.5], [-1.9, 0.97, 11.4]], l: [-5.0, 0.86, 11.05], f: 42 } },
          { a: 7.6, z: 10.5, ev: [[0.25, 'cuckoo']], sub: { t: '초록불! 그래도 먼저 차를 봐요.', who: '토수니', k: 'kid' }, cam: { p: [[-6.9, 1.25, 11.9], [-6.6, 1.2, 11.7]], l: [[-1.5, 1.2, 9.4], [-2.4, 0.9, 7.0]], f: 46 } },
          { a: 10.55, pick: { q: '노란 차가 멈췄나요?', o: [{ i: '👀', t: '네, 멈췄어요!', ok: 1, go: 's2' }] }, wait: 3.0, cam: { p: [[-6.4, 1.2, 11.9], [-6.2, 1.2, 11.8]], l: [-2.6, 0.85, 7.0], f: 46 } }],
        s2: [{ a: 10.7, z: 12.2, s0: 'totDing', sub: { t: '참 잘 봤어요! 손을 더 꼭 잡아요.', who: '토수니', k: 'kid' }, cam: { p: [[-1.6, 1.0, 11.9], [-1.9, 1.0, 11.7]], l: [-5.0, 0.84, 11.05], f: 42 } }, { a: 12.2, pick: { q: '손을 꼭 잡았지요? 그다음은?', o: [{ i: '🙋', t: '손 번쩍!', ok: 1, go: 's3' }] }, wait: 3.0, cam: { p: [[-1.6, 1.0, 11.4], [-1.7, 1.0, 11.4]], l: [-5.0, 0.84, 11.05], f: 42 } }],
        s3: [
          { a: 12.6, z: 14.6, s0: 'totBoing', sub: { t: '손 번쩍! 차를 보면서 걸어요.' }, cam: { p: [[-2.4, 0.9, 11.6], [-1.4, 0.9, 11.8]], l: [[-5.0, 0.8, 11.1], [-4.0, 0.8, 11.1]], f: 44 } },
          { a: 14.6, z: 18.6, sub: { t: '뛰지 않아요. 하나, 둘, 하나, 둘.', who: '토수니', k: 'kid' }, cam: { p: [[2.0, 0.95, 10.4], [4.6, 0.95, 10.6]], l: [[-3.8, 0.8, 11.1], [0.0, 0.8, 11.2]], f: 42 } },
          { a: 18.6, z: 21.4, step: '운전석에서 보면?', fx: 'pov', sub: { t: '손을 들고 천천히 걸으니 잘 보여요.' }, mark: { on: 'tot', t: '잘 보여요', y: 0.8, at: 0.1 }, cam: { pov: 'van', seek: 'tot', yaw: [0.10, 0.36], pit: -0.12, f: 56, ey: 1.5 } },
          { a: 21.4, z: 25.4, sub: { t: '끝까지 손을 꼭 잡아요.' }, cam: { p: [[9.0, 1.3, 9.6], [8.8, 1.2, 10.0]], l: [[2.6, 0.75, 11.4], [5.6, 0.75, 11.4]], f: 42 } },
          { a: 25.7, z: 29.4, s0: 'totFanfare', ev: [[0.2, 'totClap']], sub: { t: '참 잘했어요! 다 같이 박수!', who: '토수니', k: 'kid' }, cam: { p: [[8.6, 1.05, 8.3], [8.3, 1.0, 8.6]], l: [6.1, 0.75, 11.5], f: 44 } }]
      } };
    function turnH(T) { var u = Math.max(0, Math.min(1, (T - 3.1) / 1.0)); u = u * u * (3 - 2 * u); return Math.PI + (HP - Math.PI) * u; }
    function go(m, T, f, K) { var q = f.walkAt(K, T); m.x = q.x0; m.z = q.z0; m.v = q.v; m.h = q.dir !== null ? q.dir : q.hh; m.set('idle'); m.look = T > 8.6 && T < 10.4 ? 0.8 : 0; m.crouch = 0; m.hidd = false; }
  });
})();
