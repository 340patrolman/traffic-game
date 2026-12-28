/* 📍 내 둘레(v0.10.211) — 지금 있는 자리 가까이의 학교·유치원·어린이집·역 출입구·정류장·관공서·가게를 찾아 교통안전 이야기 무대(js/safe-stage.js)에 건넨다.
   소유자 2026-12-28 「교통경찰 게임 홍보 시뮬레이션을 킬때 gps값 부근으로 해서 지형지물 지하철역 건물 관공서 학교 유치원 어린이집 편의점등을 넣어서 현실감 있게 표현해줘」
   자료는 같은 사이트의 데이터 압축지도 파일만 읽는다(바깥 서버 0). 좌표는 이 기기 안에서만 쓰고 저장하지 않는다 — 받는 파일 이름으로 시군구와 지도 칸(2~8km)만 드러난다.
   이름·방향·거리는 자료 그대로, 무대 위의 자리와 건물 모양은 그림이다. */
TG.Near = (function () {
  var KX = 88800, KZ = 111000, IX = null, memo = {};
  // 어린이가 보는 화면이라 술집·숙박·담배·노래방 같은 업종은 넣지 않는다. 번호 = 데이터 압축지도 data/r/stores-index.json 의 업종 차례(소상공인 상가정보)
  var CLS = { 3: '슈퍼마켓', 4: '편의점', 11: '과일가게', 14: '반찬가게', 42: '서점', 43: '문구점', 46: '자전거', 47: '장난감', 51: '약국', 55: '안경', 60: '꽃집', 70: '한식', 74: '국수', 84: '중국집', 87: '돈가스', 99: '빵집', 100: '떡집', 101: '피자', 102: '버거', 103: '샌드위치', 104: '치킨', 105: '분식', 106: '아이스크림', 112: '카페', 113: '부동산', 135: '동물병원', 168: '학원', 169: '태권도', 173: '음악학원', 174: '미술학원', 176: '외국어학원', 191: '의원', 195: '안과', 196: '이비인후과', 200: '치과', 201: '한의원', 204: '독서실', 235: '미용실', 241: '세탁소', 242: '빨래방' };
  var W = { 4: 0.35, 51: 0.6, 43: 0.5, 42: 0.6, 99: 0.7, 112: 0.9, 3: 0.6, 105: 0.8, 169: 0.8, 113: 1.8, 168: 1.6, 235: 1.4 };   // 자주 보는 가게가 앞에 오게(설계값)
  function get(u) { return memo[u] || (memo[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }).catch(function (e) { delete memo[u]; throw e; })); }
  function soft(u) { return get(u).catch(function () { return null; }); }
  function clean(s) { return String(s || '').split(';')[0].replace(/\s*[(（\[].*?[)）\]]\s*/g, ' ').replace(/^\(?주\)?식회사\s*|㈜|주식회사/g, '').replace(/ 코리아$/, '').replace(/\s+/g, ' ').trim(); }
  function find(lat, lon) {   // 가장 가까운 동 → 그 시군구 + 1.2km 안에 동이 있는 이웃 시군구(모두 셋까지)
    var L = IX.gus.map(function (g) { var b = 1e9, n = '', D = g[3]; for (var i = 0; i < D.length; i += 3) { var d = Math.hypot((D[i + 1] / 1000 - lon) * KX, (D[i + 2] / 1000 - lat) * KZ); if (d < b) { b = d; n = D[i]; } } return { gu: g[0], u: '../' + IX.repos[g[1]] + '/r/' + g[0] + '/', name: g[2], dong: n, d: b }; }).sort(function (a, b) { return a.d - b.d; });
    return L[0].d > 25000 ? [] : L.filter(function (g, i) { return i === 0 || (i < 3 && g.d < 1200); });
  }
  function load(lat, lon, o) {
    o = o || {}; var P = function (la, lo) { return { x: (lo - lon) * KX, z: -(la - lat) * KZ }; };
    function near(list, max, f) { var out = []; (list || []).forEach(function (v) { var p = P(v[0], v[1]), d = Math.hypot(p.x, p.z); if (d <= max) { p.d = Math.round(d); if (f(p, v) !== false && p.n) out.push(p); } }); return out.sort(function (a, b) { return a.d - b.d; }); }
    function uniq(L) { var s = {}; return L.filter(function (p) { var k = p.n.replace(/\s/g, ''); if (s[k]) return false; s[k] = 1; return true; }); }
    return get('data/near-gu.json').then(function (j) {
      IX = j; var G = find(lat, lon); if (!G.length) throw new Error('none');
      var tx = Math.floor((lon - 127.01) * KX / 8000), tz = Math.floor(-(lat - 37.49) * KZ / 8000), bx = (lon - 127.0077) * KX + 2438, bz = -(lat - 37.4917) * KZ + 1743, cells = {};
      [-480, 480].forEach(function (a) { [-480, 480].forEach(function (b) { cells[Math.floor((bx + a) / 2000) + '_' + Math.floor((bz + b) / 2000)] = 1; }); });
      return Promise.all([Promise.all(G.map(function (g) { return soft(g.u + 'fac.json'); })), soft(G[0].u + 'stores.json'), soft(G[0].u + 'bstop.json'), soft('../datamap/data/exits-kr.json'), soft('../datamap/data/r/stations.json'), soft('../datamap/data/stations-kr.json'), o.low ? null : soft('../datamap-tiles/t/' + tx + '_' + tz + '.json'), o.low ? null : soft('../datamap/data/maps/bld6/index.json').then(function (i) { return i ? Promise.all(Object.keys(cells).filter(function (c) { return i.tiles[c]; }).map(function (c) { return soft('../datamap/data/maps/bld6/c/' + c + '.json'); })) : null; }), soft('../datamap/data/police.json'), soft('../datamap/data/gov-offices.json')]).then(function (R) {
        var F = { edu: [], cc: [], kg: [], gov: [] }; R[0].forEach(function (f) { if (!f) return; F.edu = F.edu.concat(f.pts.edu || []); F.cc = F.cc.concat(f.pts.cc || []); F.kg = F.kg.concat(f.pts.kg2 && f.pts.kg2.length ? f.pts.kg2 : f.pts.kg || []); F.gov = F.gov.concat(f.pts.gov || []); });
        if (!R[0][0] && !R[1]) throw new Error('fail');
        var N = { gu: G[0].name, dong: G[0].dong }, edu = uniq(near(F.edu, 2000, function (p, v) { p.n = clean(v[2]); p.k = v[3]; }));
        N.school = edu.filter(function (p) { return p.k === '초' && /초등학교$/.test(p.n); })[0] || null; N.edu = edu.filter(function (p) { return p !== N.school && /학교$/.test(p.n); }).slice(0, 3);
        N.kids = uniq(near(F.kg, 1200, function (p, v) { p.n = clean(v[2]); p.k = '유치원'; if (/초등학교/.test(p.n)) return false; }).slice(0, 2).concat(near(F.cc, 1200, function (p, v) { p.n = clean(v[2]); p.k = '어린이집'; }).slice(0, 2))).sort(function (a, b) { return a.d - b.d; });
        // 경찰 관서는 공식 목록(경찰민원24 · 경찰청 지구대·파출소 현황), 시·군·구청은 청사 목록, 나머지(우체국·주민센터·소방…)는 서울·경기만 자료가 있다
        if (R[8]) F.gov = F.gov.filter(function (v) { return v[3] !== '경찰'; }).concat(R[8].stations.map(function (s) { return [s[2], s[3], s[1], '경찰']; }), R[8].pbox.map(function (b) { return [b[3], b[4], b[0] + (b[1] ? '파출소' : '지구대'), '경찰']; }));
        if (R[9]) F.gov = F.gov.concat(R[9].items.map(function (i) { return [i[4], i[3], i[1] + (/[시군구]$/.test(i[1]) ? '청' : ''), '시청·구청']; }));
        var seen = {}; N.gov = uniq(near(F.gov, 2000, function (p, v) { p.n = clean(v[2]).replace(/^서울 ?(?=서초|강남|송파)/, ''); p.k = v[3]; if (p.n.length < 4 || /지하경찰대|취급국/.test(p.n)) return false; })).filter(function (p) { seen[p.k] = (seen[p.k] || 0) + 1; return seen[p.k] <= (p.k === '경찰' ? 2 : 1); }).slice(0, 5);
        var st = near(((R[4] && R[4].items) || []).concat((R[5] && R[5].items) || []).map(function (s) { return [s[3], s[2], s[0], s[1]]; }), 1200, function (p, v) { p.n = v[2]; p.line = /^\d$/.test(v[3]) ? v[3] + '호선' : v[3]; }), ex = near(R[3] && R[3].pts, 1000, function (p, v) { p.n = v[3]; p.no = v[2]; if (!v[2]) return false; })[0];
        N.sub = ex || st[0] || null; if (N.sub) { N.sub.n = N.sub.n.replace(/역$/, '') + '역'; N.sub.lines = uniq(st.filter(function (s) { return s.n.replace(/역$/, '') + '역' === N.sub.n; }).map(function (s) { return { n: s.line }; })).map(function (s) { return s.n; }).slice(0, 3); }
        N.bus = near(R[2] && R[2].pts, 700, function (p, v) { p.n = clean(v[2]); p.no = String(v[3] || '').split(';')[0]; })[0] || null;
        N.shops = []; if (R[1]) { var S = R[1], ox = (S.o[0] - lon) * S.k[0], oz = -(S.o[1] - lat) * S.k[1], used = {}; S.pts.forEach(function (v) { var c = CLS[v[2]]; if (!c) return; var x = ox + v[0], z = oz - v[1], d = Math.hypot(x, z); if (d > 500 || (v[3] && +v[3] > 2)) return; var n = clean(v[4]), k = n.replace(/\s/g, ''); if (n.length < 2 || used[k]) return; used[k] = 1; N.shops.push({ x: x, z: z, d: Math.round(d), n: n, c: c, w: d * (W[v[2]] || 1.1) + 15 }); }); 
          // 같은 자리에 두 번 올라온 같은 업종은 하나로, 같은 업종이 줄지어 나오지 않게 둘째부터 조금씩 뒤로
          var at = {}, cn = {}; N.shops.sort(function (a, b) { return a.w - b.w; }); N.shops = N.shops.filter(function (s) { var k = s.c + Math.round(s.x / 12) + '_' + Math.round(s.z / 12); if (at[k]) return false; at[k] = 1; cn[s.c] = (cn[s.c] || 0) + 1; s.w += (cn[s.c] - 1) * 45; return true; }); N.shops.sort(function (a, b) { return a.w - b.w; }); }
        N.conv = N.shops.filter(function (s) { return s.c === '편의점'; }).sort(function (a, b) { return a.d - b.d; });
        // 둘레 산·숲과 물(OpenStreetMap). 땅 높이 자료는 없어 산의 높이는 그림이다
        N.hills = []; N.water = []; if (R[6]) { var T = R[6], ux = (lon - 127.01) * KX, uz = -(lat - 37.49) * KZ, ring = function (r) { var x = r[0] - ux, z = r[1] - uz, o = [[x, z]]; for (var i = 2; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; o.push([x, z]); } return o; }, area = function (r) { var a = 0, cx = 0, cz = 0; for (var i = 0; i < r.length; i++) { var p = r[i], q = r[(i + 1) % r.length], k = p[0] * q[1] - q[0] * p[1]; a += k; cx += (p[0] + q[0]) * k; cz += (p[1] + q[1]) * k; } return { a: Math.abs(a / 2), x: cx / (3 * a), z: cz / (3 * a) }; };
          T.green.forEach(function (g) { if (!/wood|forest/.test(g[1])) return; var q = area(ring(g[2][0])), d = Math.hypot(q.x, q.z); if (q.a > 25000 && d < 2200) N.hills.push({ x: q.x, z: q.z, d: Math.round(d), r: Math.min(320, Math.sqrt(q.a / Math.PI)), n: g[0] >= 0 ? T.names[g[0]] : '' }); }); N.hills.sort(function (a, b) { return a.d - b.d; }); N.hills = N.hills.slice(0, 8);
          T.water.forEach(function (g) { var r = ring(g[1][0]); if (area(r).a > 800 && r.some(function (p) { return Math.hypot(p[0], p[1]) < 900; })) N.water.push(r); }); }
        N.bld = []; (R[7] || []).forEach(function (c) { (c ? c.buildings : []).forEach(function (b) { var p = b.p.map(function (q) { return [q[0] - bx, q[1] - bz]; }), x = 0, z = 0; p.forEach(function (q) { x += q[0] / p.length; z += q[1] / p.length; }); var d = Math.hypot(x, z); if (d < 480) N.bld.push({ p: p, x: x, z: z, d: d, lv: b.lv }); }); }); N.bld.sort(function (a, b) { return a.d - b.d; });
        return N;
      });
    });
  }
  function where() { return new Promise(function (res, rej) { if (!navigator.geolocation) return rej({ code: 2 }); navigator.geolocation.getCurrentPosition(function (p) { res([p.coords.latitude, p.coords.longitude]); }, rej, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 }); }); }
  return { load: load, where: where };
})();
