/* 🚧 라바콘 개수 규칙(v0.10.200) — 사고 현장에서 놓는 개수를 한 곳에서 센다.
   소유자 2026-12-26 「라바콘갯수는 보유량과 차량속도 비례해서 설치」 · 같은 날 「…2대에서 3대가 같이 처리하는 구조임」, 순찰차 한 대에 15개쯤.
     보유량 = 15개 × 와 있는 순찰차 수 · 놓는 개수 = 보유량 × (차 속도 ÷ 80) · 보유량보다 많이 놓지 않는다.
   시안(소유자가 정한 값이 아니다): 나누는 수 80 — 시속 80km 길부터 가진 것을 다 쓰도록 잡았다(v0.10.207 · 2026-12-27, T-Book 영상과 같은 기준. 전에는 100).
   적어도 = T-Book 「최소 6개」 · 「다차로 차단 시 추가 4개 필요」. 교차로 유입 조절(17개)은 소유자가 따로 정한 배치라 이 규칙을 쓰지 않는다. */
(function () {
  var TG = window.TG = window.TG || {};
  var R = TG.ConeRule = { perCar: 15, full: 80, min: 6, more: 4,
    stock: function (cars) { return R.perCar * Math.max(1, cars || 1); },
    count: function (cars, kmh, lanes) { var s = R.stock(cars), n = Math.round(s * kmh / R.full); return Math.min(s, Math.max(n, R.min + R.more * (Math.max(1, lanes || 1) - 1))); },
    // 고속도로: 차로마다 사선 하나 + 막은 차로 옆줄. cap = 사선 하나에 놓는 최대 개수. 돌려주는 값 = [첫 사선, 둘째 사선, …, 옆줄]
    split: function (n, lanes, cap) { var side = Math.max(2, Math.round(n * 0.14)), rest = n - side, out = [], sum = 0, k, a; for (k = 0; k < lanes; k++) { a = Math.min(cap || 99, Math.floor(rest / lanes) + (k < rest % lanes ? 1 : 0)); out.push(a); sum += a; } out.push(n - sum); return out; },
    say: function (cars, kmh) { return '순찰차 ' + cars + '대 ' + R.stock(cars) + '개 · 시속 ' + Math.round(kmh) + 'km'; },
    use: function (o) { if (o && o.perCar) { R.perCar = o.perCar; R.full = o.fullKmh || R.full; } }
  };
})();
