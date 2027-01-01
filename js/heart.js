// 💛 무사히 보낸 차와 이름(v0.10.228) — 「실제처럼 근무」와 본 게임 「출근하기」가 함께 쌓는다. 기기 안 tg_heart 하나, 어디로도 보내지 않는다.
//  이름과 대수는 게임 설계값이다. 실제 계급이나 포상이 아니다.
TG.Heart = (function () {
  var N = [[0, '첫걸음'], [40, '든든한 손'], [150, '길의 지킴이'], [400, '동네의 방패'], [1000, '모두의 순찰차']];
  function get() { var q = TG.save.get('heart', null) || {}; return { cars: q.cars || 0, run: q.run || 0, best: q.best || 0, n: q.n || 0 }; }
  function name(c) { var s = N[0][1]; N.forEach(function (k) { if (c >= k[0]) s = k[1]; }); return s; }
  function next(c) { for (var i = 0; i < N.length; i++) if (c < N[i][0]) return N[i]; return null; }
  return { get: get, name: name, next: next, add: function (cars, safe) { var q = get(), a = name(q.cars); q.cars += cars; q.n++; q.run = safe ? q.run + 1 : 0; q.best = Math.max(q.best, q.run); TG.save.set('heart', q); q.name = name(q.cars); q.up = q.name !== a; q.next = next(q.cars); return q; } };
})();
