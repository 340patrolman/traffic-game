/* 🌦 지금 날씨(v0.10.222) — 서초구의 지금 날씨·시각·계절을 화면이 그대로 따른다.
   소유자(2027-01-01): 「현재날씨 기후에 맞춰서 매우 리얼하게 하는 걸로」. 전에는 시계만 보고 낮·노을·밤을 골랐다(「네트워크 요청 0」 규칙 — 이 한 가지만 예외).
   ① 날씨: Open-Meteo(누구나 쓰는 날씨 자료, 열쇠 없음)에 서초구 좌표만 보내 한 번 받는다. 사용자에 관한 것은 아무것도 보내지 않는다. 30분 동안 기기에 적어 둔다.
      못 받으면(오프라인 · file:// · 3초 넘김) 조용히 시계와 계절만 따른다.
   ② 해: 오늘 날짜와 시각의 실제 해 방향·높이를 기기 안에서 셈한다(네트워크 없음). 한낮에도 낮게 뜨는 겨울 해까지 그대로 · 너무 어두워지지 않게 낮에는 24도 아래로 내리지 않는다.
   ③ 계절: 12월~3월 중순은 잎 진 나무와 누런 잔디, 봄은 연둣빛, 여름은 짙은 초록, 가을은 단풍. 기온 8도 아래면 배기구 김이 짙다.
   시험: ?wx=갈래,기온,구름%,강수mm,가시거리m,바람m/s,쌓인눈cm (갈래 clear·cloudy·rain·snow·fog) · ?at=2027-07-01T14:00 · ?season=winter */
TG.LiveWx = (function () {
  var F = { now: null, on: false, src: '' }, KEY = 'tg_wx', LAT = 37.49, LON = 127.01, R = Math.PI / 180, Q = function (k) { var m = new RegExp('[?&]' + k + '=([^&]*)').exec(location.search); return m ? decodeURIComponent(m[1]) : null; };
  F.date = function () { var a = Q('at'), d = a ? new Date(a) : new Date(); return isNaN(d) ? new Date() : d; };
  // 해의 방향(북 0 · 동 90 · 남 180 · 서 270)과 높이(도). 서울 좌표 · 한국 시각
  F.sun = function (d) {
    d = d || F.date(); var N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), h = d.getHours() + d.getMinutes() / 60, dec = 23.44 * Math.sin(2 * Math.PI * (284 + N) / 365) * R, B = 2 * Math.PI * (N - 81) / 364, E = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    var H = (h - 12 - (135 - LON) * 4 / 60 + E / 60) * 15 * R, la = LAT * R, se = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H), el = Math.asin(se), az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / R + 180; return { az: (az + 360) % 360, el: el / R };
  };
  F.season = function (d) { var q = Q('season'); if (q) return q; d = d || F.date(); var m = (d.getMonth() + 1) * 100 + d.getDate(); return m >= 1125 || m < 318 ? 'winter' : m < 510 ? 'spring' : m < 1015 ? 'summer' : 'autumn'; };
  TG.season = F.season();
  function kind(c) { return c >= 95 || (c >= 80 && c <= 82) || (c >= 51 && c <= 67) ? 'rain' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c === 45 || c === 48 ? 'fog' : c === 3 ? 'cloudy' : 'clear'; }
  function norm(j) { var c = j.current, hr = new Date().getHours(), sd = j.hourly && j.hourly.snow_depth ? j.hourly.snow_depth[hr] || 0 : 0; return { k: kind(c.weather_code), t: c.temperature_2m, cloud: c.cloud_cover, mm: Math.max(c.precipitation || 0, (c.snowfall || 0)), vis: c.visibility === undefined || c.visibility === null ? 20000 : c.visibility, wind: (c.wind_speed_10m || 0) / 3.6, snow: sd * 100, at: Date.now() }; }
  /* 받기: 적어 둔 것이 30분 안이면 그것, 아니면 새로. cb 는 새 값을 받았을 때 한 번만 */
  F.load = function (cb) {
    var q = Q('wx'), a; if (q) { a = q.split(','); F.now = { k: a[0], t: a[1] === undefined ? 10 : +a[1], cloud: a[2] === undefined ? 40 : +a[2], mm: +a[3] || 0, vis: a[4] === undefined ? 20000 : +a[4], wind: +a[5] || 2, snow: +a[6] || 0, at: Date.now() }; F.src = '시험'; return; }
    if (Q('test') || Q('at')) return;
    try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && Date.now() - s.at < 18e5) { F.now = s; F.src = '받음'; return; } } catch (e) { }
    if (!/^http/.test(location.protocol) || !window.fetch) return; var done = false, tm = setTimeout(function () { done = true; }, 3000);
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + LAT + '&longitude=' + LON + '&current=temperature_2m,precipitation,snowfall,weather_code,cloud_cover,visibility,wind_speed_10m&hourly=snow_depth&forecast_days=1&timezone=Asia%2FSeoul', { credentials: 'omit', referrerPolicy: 'no-referrer' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (!j || !j.current) return; clearTimeout(tm); F.now = norm(j); F.src = '받음'; try { localStorage.setItem(KEY, JSON.stringify(F.now)); } catch (e) { } if (!done && cb) cb(F.now); }).catch(function () { });
  };
  /* 지금에 맞는 날씨 이름(js/weather.js) — ph: 'day' 'sunset' 'night' */
  F.pick = function (ph) { var w = F.now, nt = ph === 'night'; if (!w) return nt ? 'night' : ph === 'sunset' ? 'sunset' : 'clear'; if (w.k === 'snow') return 'snow'; if (w.k === 'rain') return nt ? 'rainnight' : 'rain'; if (nt) return 'night'; if (w.k === 'fog') return 'cloudy'; if (w.cloud > 88 || w.k === 'cloudy' && w.cloud > 75) return 'cloudy'; if (ph === 'sunset') return 'sunset'; return w.wind > 9 ? 'windy' : 'clear'; };
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a.map(function (v, i) { return v + (b[i] - v) * k; }); }
  /* 그림 값 w 를 지금 날씨의 세기에 맞춘다(사본을 돌려준다). W = 그 화면의 날씨 값 모음 */
  F.tune = function (name, w0, W) {
    var w = Object.assign({}, w0), s = F.sun(), q = F.now, day = /^(clear|day|cloudy|windy)$/.test(name);
    if (day) { w.az = s.az; var lo = cl((38 - s.el) / 24, 0, 1); w.el = cl(s.el, 0, 62) + 11 * lo; if (w.el < 24) w.el = 24; w.sun = mix(w.sun, [1.0, 0.80, 0.55], lo * 0.5); w.ex *= 1 + 0.34 * lo; w.si *= 1 - 0.24 * lo; w.ground = mix(w.ground, [0.26, 0.25, 0.235], lo); }   // 낮은 해는 빛이 더 노랗다. 건물 그늘이 길을 다 덮어 어두워지지 않게 높이를 조금 올리고 그늘을 밝힌다(설계값)
    else if (/^(sunset|dusk)$/.test(name)) { w.az = s.az; w.el = cl(s.el, 5.5, 13); }
    if (!q) return w;
    if (name === 'snow' && s.el < -5 && W && W.night) { w = Object.assign({}, W.night, { snow: 0.9, flakes: 1, cloud: 1.8, fog: [50, 520], rain: 0, wet: 0, damp: 0.1 }); }
    var c = cl(q.cloud / 100, 0, 1); if (/^(clear|day|sunset|dusk|night)$/.test(name)) { w.cloud = (w0.cloud || 1) * (0.45 + 0.95 * c); if (day) { w.si *= 1 - 0.42 * c * c; w.ex *= 1 + 0.08 * c; } if (w.flare && c > 0.7) w.flare = null; }
    if (w.rain || name === 'rain' || name === 'rainnight') w.rainK = cl(0.35 + 0.55 * Math.sqrt(Math.max(0.05, q.mm)), 0.4, 1.9);
    if (q.vis < 9000 && !w.snow) { var v = cl((9000 - q.vis) / 8500, 0, 1); w.fog = [w.fog[0] * (1 - 0.8 * v), w.fog[1] + (Math.max(130, q.vis * 0.9) - w.fog[1]) * v * v]; }
    if (q.k === 'fog') { w.fog = [10, cl(q.vis * 0.8, 120, 420)]; w.damp = 0.2; }
    if (q.snow >= 1 && !w.snow) w.snow = cl(0.12 + q.snow * 0.05, 0, 0.6); return w;
  };
  F.cold = function () { var t = F.now ? F.now.t : { winter: 0, spring: 12, summer: 27, autumn: 13 }[TG.season]; return cl((14 - t) / 14, 0.12, 1.25); };   // 배기 김의 짙기
  F.line = function () { var w = F.now, S = { winter: '겨울', spring: '봄', summer: '여름', autumn: '가을' }[TG.season] || ''; if (!w) return S; return { clear: w.cloud > 60 ? '구름 많음' : '맑음', cloudy: '흐림', rain: '비', snow: '눈', fog: '안개' }[w.k] + ' ' + Math.round(w.t) + '도 · ' + S; };
  return F;
})();
