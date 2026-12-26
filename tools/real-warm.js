// 막기 전 퇴근길을 여섯 바퀴쯤 미리 돌려 js/real-start.js 를 만든다: node tools/real-warm.js  (js/real-flow.js 를 고치면 다시 돌린다)
//  · 시작할 때 이미 밀려 있는 차들의 자리  · 「막기 전」 숫자 = 여러 씨앗 × 여러 바퀴의 평균(신호 한 바퀴마다 센 값)
const fs = require('fs'), R = __dirname + '/../js/'; global.window = global; global.TG = {}; eval(fs.readFileSync(R + 'rng.js', 'utf8')); eval(fs.readFileSync(R + 'real-flow.js', 'utf8'));
let box = 0, out = 0, west = 0, n = 0, keep = null; const line = [];
for (const seed of (process.argv[2] ? [+process.argv[2]] : [7, 3, 11, 19, 23, 31])) {
  const f = new TG.RealFlow({ seed, max: 84 }); let last = '', o = null, w0 = 0, cyc = 0; for (let q = 0; q < 84 * 9; q += 1 / 15) {
    f.step(1 / 15); const s = f.sig.N; if (s === 'green' && last !== 'green') { let a = 0; f.cars.forEach(c => { if (c.w.arm === 'W' && c.w.turn === 's' && Math.abs(c.x) < 19.5 && c.v < 1.5) a++; }); const m = f.stat.out.N + f.stat.out.S; if (cyc >= 4 && o !== null) { box += a; out += m - o; west += f.stat.out.W - w0; n++; line.push(a + '/' + (m - o)); } o = m; w0 = f.stat.out.W; cyc++; } last = s;
    if (seed === 7 && !keep && q > 84 * 5 && f.clock % 84 > 39.9 && f.clock % 84 < 40.1) keep = { clock: +f.clock.toFixed(2), cars: f.cars.filter(c => !c.sh).map(c => [c.k, c.type, +c.s.toFixed(2), +c.v.toFixed(2), +c.hue.toFixed(3)]) };
  }
}
fs.writeFileSync(R + 'real-start.js', '// tools/real-warm.js 가 만든다(손으로 고치지 않는다). 막기 전 퇴근길의 차 자리와 「막기 전」 평균.\nTG.RealSite.start = ' + JSON.stringify({ clock: keep.clock, box: +(box / n).toFixed(1), out: +(out / n).toFixed(1), west: +(west / n).toFixed(1), cars: keep.cars }) + ';\n'); console.log('바퀴', n, '갇힘', (box / n).toFixed(2), '남북', (out / n).toFixed(1), '이수 쪽', (west / n).toFixed(1), '차', keep.cars.length, line.join(' '));
