// 나머지 자리의 「막기 전」을 여러 바퀴 돌려 js/real-starts.js 를 만든다: node tools/real-warm-site.js  (js/real-flow.js · js/real-sites.js 를 고치면 다시 돌린다)
const fs = require('fs'), R = __dirname + '/../js/'; global.window = global; global.TG = {}; ['rng', 'real-flow', 'real-sites'].forEach(f => eval(fs.readFileSync(R + f + '.js', 'utf8')));
let txt = '// tools/real-warm-site.js 가 만든다(손으로 고치지 않는다). 자리마다 막기 전 퇴근길의 차 자리와 「막기 전」 평균(신호 한 바퀴마다 센 값).\n';
for (const site of Object.keys(TG.RealSites)) {
  const D = TG.RealSites[site].duty; let stuck = 0, rows = D.rows.map(() => 0), n = 0, keep = null; const line = [];
  for (const seed of [7, 3, 11, 19, 23, 31]) {
    const f = new TG.RealFlow({ seed, max: 84, site }), sum = () => D.rows.map(r => Object.keys(f.stat.by).reduce((a, k) => a + (r.re.test(k) ? f.stat.by[k] : 0), 0)); let last = '', o = null, cyc = 0;
    for (let q = 0; q < f.cycle * 9; q += 1 / 15) { f.step(1 / 15); const s = f.sig[D.mark]; if (/^green/.test(s) && !/^green/.test(last)) { const m = sum(); if (cyc >= 4 && o) { const k = f.cars.filter(c => D.stuck(c)).length; stuck += k; m.forEach((v, i) => rows[i] += v - o[i]); n++; line.push(k + '/' + m.map((v, i) => v - o[i]).join('/')); } o = m; cyc++; } last = s;
      if (seed === 7 && !keep && q > f.cycle * 5 && cyc >= 5 && f.cars.filter(c => !c.sh).length > 40 && f.clock % f.cycle > (D.at || 40) && f.clock % f.cycle < (D.at || 40) + 0.2) keep = { clock: +f.clock.toFixed(2), cars: f.cars.filter(c => !c.sh).map(c => [c.k, c.type, +c.s.toFixed(2), +c.v.toFixed(2), +c.hue.toFixed(3)]) }; }
  }
  txt += 'TG.RealSites.' + site + '.start = ' + JSON.stringify({ clock: keep.clock, stuck: +(stuck / n).toFixed(1), rows: rows.map(v => +(v / n).toFixed(1)), cars: keep.cars }) + ';\n'; console.log(site, '바퀴', n, '갇힘', (stuck / n).toFixed(2), D.rows.map((r, i) => r.name + ' ' + (rows[i] / n).toFixed(1)).join(' · '), '차', keep.cars.length, line.join(' '));
}
fs.writeFileSync(R + 'real-starts.js', txt);
