// SEOUL PATROL 서비스워커: 앱 파일을 저장해 두고(설치형·오프라인), 새 버전이 올라오면 바꿔 끼운다.
// 네트워크 요청은 같은 폴더의 자기 파일뿐이다. 서버·외부 통신 없음.
// v0.10.217 가볍게(소유자 2026-12-31 「무거워져서 바로 열리지도 않아 다이어트 필요」):
//  · 판 번호(?v=)가 붙은 파일은 저장해 둔 것을 바로 쓴다 — 전엔 열 때마다 백여 개를 하나하나 새것인지 물었다. 새 판은 번호가 달라져 저절로 새로 받는다.
//  · 설치할 때는 첫 화면에 꼭 드는 것만 받고, 나머지는 게임이 다 열린 뒤에 채운다(js/main.js 가 'fill' 을 보낸다) — 전엔 여는 동안 같은 파일을 한 번 더 받았다.
//  · 잘 안 바뀌는 큰 파일(KEEP)은 번호를 따로 쓴다(?v=k1). 판이 올라도 다시 받지 않는다. **내용을 바꾸면 모든 html 과 여기의 k 번호를 하나 올린다.**
var CACHE = 'tg-v0.10.232';
var V = '?v=' + CACHE.slice(4);   // 저장 목록의 판 번호는 CACHE 에서 뽑는다(전엔 0.9.7 에 멈춰 있었고, 그 뒤로는 slice(5) 라 앞의 0 이 빠져 「?v=.10.216」 — 아무도 안 쓰는 주소로 모든 파일을 한 번 더 받고 있었다)
var CORE = ['./', './index.html', './manifest.json', './css/style.css' + V, './icon-192.png'];
var KEEP = ['./lib/three.min.js?v=k1', './js/people-data.js?v=k1', './js/people-kids.js?v=k1', './js/emblem.js?v=k1'];
var FILES = [
  './data/laws.json', './data/units.js' + V, './js/config.js' + V, './js/rng.js' + V, './js/save.js' + V, './js/simmode.js' + V, './js/perf.js' + V, './js/kid-face.js' + V, './js/face-kr.js' + V, './js/humans.js' + V, './js/textures.js' + V, './js/skid.js' + V, './js/voice-pack.js' + V,
  './js/audio.js' + V, './js/city.js' + V, './js/live-wx.js' + V, './js/real-look.js' + V, './js/real-kit.js' + V, './js/skin.js' + V, './js/night-fx.js' + V, './js/jam-fx.js' + V, './js/world.js' + V, './js/terrain.js' + V, './js/envmap.js' + V, './js/weather.js' + V, './js/signals.js' + V, './js/carbody.js' + V, './js/vehmesh.js' + V,
  './js/patrolcar.js' + V, './js/cockpit.js' + V, './js/vehicle.js' + V, './js/traffic.js' + V, './js/peds.js' + V, './js/gait.js' + V, './js/character.js' + V, './js/vfx.js' + V, './js/response.js' + V, './js/junction.js' + V, './js/chase.js' + V, './js/cone-rule.js' + V,
  './js/incident.js' + V, './js/auto.js' + V, './js/inflow.js' + V, './js/show.js' + V, './js/talk.js' + V, './js/dispatch.js' + V, './js/intro.js' + V, './js/trailer.js' + V, './js/walker.js' + V, './js/qr.js' + V, './promo.html' + V, './js/promo.js' + V,
  './promo5.html' + V, './js/near.js' + V, './js/safe-stage.js' + V, './js/safe-film.js' + V, './js/safe-play.js' + V, './js/safe-stories.js' + V, './js/safe-more.js' + V, './js/safe-learn.js' + V, './js/safe-sound.js' + V, './js/safe-ui.js' + V, './today.html' + V, './patrol.html' + V, './js/today.js' + V, './js/patrol.js' + V, './js/rail.js' + V,
  './js/enforcement.js' + V, './js/study.js' + V, './js/drunkproc.js' + V, './js/kidcourse.js' + V, './js/tot.js' + V, './js/bike.js' + V, './js/career.js' + V, './js/praise.js' + V, './js/classlv.js' + V, './js/cinema.js' + V, './js/vpic.js' + V, './net.html',
  './js/net.js', './js/netmarks.js', './js/netduty.js', './js/netfsd.js', './js/netcop.js', './js/netblink.js', './js/netshow.js', './data/maps/seocho-net.json', './data/maps/seocho-net-buildings.json', './data/maps/seocho-net-marks.json', './data/maps/seocho-net-alleys.json', './data/maps/net-seocho-ic.json',
  './data/maps/net-seocho-ic-buildings.json', './data/maps/net-seocho-ic-marks.json', './data/maps/net-seocho-ic-alleys.json', './data/maps/net-banpo-ic.json', './data/maps/net-banpo-ic-buildings.json', './data/maps/net-banpo-ic-marks.json', './data/maps/net-banpo-ic-alleys.json', './js/inspect.js' + V, './js/crazy.js' + V, './js/heritage.js' + V, './js/here.js' + V, './data/heritage-seocho.json',
  './js/realbuild.js' + V, './js/schooltime.js' + V, './js/pop.js' + V, './js/dongrisk.js' + V, './data/dong-risk-seocho.json', './js/segrisk.js' + V, './data/seg-risk-seocho.json', './js/risk.js' + V, './js/demand.js' + V, './js/replay.js' + V, './js/stopcam.js' + V, './js/stopwork.js' + V,
  './js/firstshift.js' + V, './js/crew.js' + V, './js/campaign.js' + V, './js/metrics.js' + V, './js/story.js' + V, './js/director.js' + V, './js/daily.js' + V, './js/bloom.js' + V, './js/hood.js' + V, './js/placekey.js' + V, './js/nowrisk.js' + V, './js/whatif.js' + V,
  './js/ghost.js' + V, './data/node-activity-seocho.json', './data/taas-time-seocho.json', './data/exposure-risk-seocho.json', './js/dex.js' + V, './js/sharecard.js' + V, './js/signaltod.js' + V, './js/facil.js' + V, './js/warp.js' + V, './js/citydata.js' + V, './js/ontology.js' + V, './data/ontology-seocho.json',
  './js/jampuzzle.js' + V, './data/events-seocho.json', './data/traffic-vol-seocho.json', './data/cameras-seocho.json', './js/layers.js' + V, './js/brt.js' + V, './data/taas.json', './data/signal-tod-seocho.json', './data/maps/index.json', './data/maps/seocho.json', './data/maps/seocho-twin.json', './data/maps/seocho-twin-roads.json',
  './data/maps/seocho-warp-roads.json', './data/maps/seocho-full.json', './data/maps/seocho-full-roads.json', './data/maps/seocho-full-buildings.json', './data/taas-nodes-seocho.json', './data/taas-fatal-seocho.json', './data/taas-vuln-seocho.json', './data/maps/seocho-1to1.json', './data/maps/yangjae-1to1.json', './data/maps/yangjae-1to1-roads.json', './data/maps/yangjae-1to1-buildings.json', './data/maps/sadang-1to1.json',
  './data/maps/sadang-1to1-roads.json', './data/maps/sadang-1to1-buildings.json', './data/maps/seocho-1to1-buildings.json', './data/maps/seoul-districts.json', './data/pop-seocho.json', './data/dong-seocho.json', './data/dong-near.json', './data/intersections-seocho.json', './data/schoolzone-seocho.json', './map2d.html', './data/incidents-seocho.json', './data/schooltime.json',
  './js/hud.js' + V, './js/hudpos.js' + V, './js/minimap.js' + V, './js/input.js' + V, './js/main.js' + V, './js/guide.js' + V, './real.html' + V, './js/real-data.js' + V, './js/real-start.js' + V, './js/real-stage.js' + V, './js/real-flow.js' + V, './js/real-cars.js' + V,
  './js/real-people.js' + V, './js/real-duty.js' + V, './js/real-data-gt.js' + V, './js/real-sites.js' + V, './js/real-starts.js' + V, './js/real-site-duty.js' + V, './js/real-hw-flow.js' + V, './js/real-highway-stage.js' + V, './js/real-highway.js' + V, './js/real-chase.js' + V, './js/drill-phys.js' + V, './js/drill-pit.js' + V, './js/drill-road.js' + V, './js/drill-pad.js' + V, './js/real-drill.js' + V, './js/heart.js' + V, './js/know.js' + V, './js/real-heart.js' + V, './js/real-ui.js' + V, './js/real-mood.js' + V,
  './run.html' + V, './js/run-sim.js' + V, './js/run-stage.js' + V, './js/run-story.js' + V, './js/run-seat.js' + V, './js/run-fleet.js' + V, './js/run-ui.js' + V, './js/today3d.js' + V, './js/patrol3d.js' + V, './icon-512.png'
];
function keepOld(c) {   // 큰 파일은 옛 판 보관함에 있으면 옮겨 담는다
  return Promise.all(KEEP.map(function (u) { return caches.match(u).then(function (r) { return r ? c.put(u, r) : null; }); }));
}
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return keepOld(c).then(function () { return c.addAll(CORE); }); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) { return Promise.all(keys.filter(function (k) { return k.indexOf('tg-v') === 0 && k !== CACHE; })   // v0.10.104 자기 판 저장소(tg-v…)만 지운다 — 같은 도메인의 T-Book(gtw-app-v2)·데이터 압축지도(dm-v…)·바탕 조각(tg-tiles) 저장소를 지우지 않게
    .map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
// 게임이 다 열린 뒤 빠진 파일을 넷씩 채운다(오프라인용). 다 있으면 아무것도 안 받는다
self.addEventListener('message', function (e) {
  if (e.data !== 'fill') return;
  e.waitUntil(caches.open(CACHE).then(function (c) {
    var L = CORE.concat(KEEP, FILES), i = 0;
    function one() { var u = L[i++]; if (!u) return null; return c.match(u).then(function (r) { return r || c.add(u).catch(function () { }); }).then(one); }
    return Promise.all([one(), one(), one(), one()]);
  }));
});
// v0.10.90 데이터 압축지도 바탕 조각(data/base/t/) — 판과 상관없는 보관함 tg-tiles 에 두고 먼저 꺼낸다(주소의 ?b= 가 굽은 때라 내용이 바뀌면 주소도 바뀐다)
var TILES = 'tg-tiles';
function save(key, res) { if (res && res.ok && res.type === 'basic') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(key, copy); }); } return res; }
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var u = new URL(e.request.url); if (u.origin !== self.location.origin) return;
  if (/\.mp4$/.test(u.pathname)) return;   // 예고편 영상(v0.10.204)은 브라우저가 조각으로 받는다 — 보관함에 넣지 않는다(못 받으면 전의 인트로가 나온다)
  if (/^\/datamap[^/]*\//.test(u.pathname)) return;   // 내 동네 자료(v0.10.214 · js/near.js) — 어느 동네를 봤는지 보관함에 남기지 않는다
  if (e.request.cache === 'no-store') return;
  if (u.pathname.indexOf('/data/base/t/') >= 0) {
    e.respondWith(caches.open(TILES).then(function (c) { return c.match(e.request).then(function (hit) { return hit || fetch(e.request).then(function (res) { if (res.ok) c.put(e.request, res.clone()); return res; }); }); }));
    return;
  }
  if (/[?&]v=/.test(u.search) && e.request.mode !== 'navigate') {   // 번호 붙은 파일: 저장해 둔 것 먼저
    e.respondWith(caches.match(e.request).then(function (hit) { return hit || fetch(e.request).then(function (res) { return save(e.request, res); }); }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
    return;
  }
  var page = e.request.mode === 'navigate', key = page ? u.origin + u.pathname : e.request;   // 쪽은 뒤에 붙은 물음표 글과 상관없이 하나로 저장한다
  var net = fetch(e.request, { cache: 'no-cache' }).then(function (res) { return save(key, res); });
  if (/\/data\/.*\.json$/.test(u.pathname)) {   // 자료: 저장해 둔 것을 바로 쓰고, 새것은 뒤에서 받아 다음에 쓴다(새 판이면 보관함이 비어 새로 받는다)
    e.respondWith(caches.open(CACHE).then(function (c) { return c.match(key); }).then(function (hit) { if (hit) { e.waitUntil(net.catch(function () { })); return hit; } return net; }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
    return;
  }
  // 쪽과 그 밖: 새것 먼저. 신호가 약해 4초 안에 못 받으면 저장해 둔 쪽으로 연다
  e.respondWith(new Promise(function (ok, no) {
    var done = false; net.then(function (r) { if (!done) { done = true; ok(r); } }, function (err) { old(err); });
    function old(err) { caches.match(key, { ignoreSearch: true }).then(function (r) { if (done) return; if (r) { done = true; ok(r); } else if (err) { done = true; no(err); } }); }
    if (page) setTimeout(function () { if (!done) old(null); }, 4000);
  }));
});
