/* 🎮 교통안전 이야기 — 손으로 하는 장면. 이야기 틀(js/safe-film.js)이 clip.play 로 부른다. 가만히 있으면 저절로 보여 준다(행사장 화면에서도 끝까지 흐른다). */
TG.SafePlay = {
  /* 두리번 살피기: 아이 눈높이에서 왼쪽 → 오른쪽 → 왼쪽. 끌거나 ◀ ▶ 단추. 차가 멈춘 것까지 봐야 끝난다 */
  look: function (q) {
    return function (f, C) {
      var yaw = 0, vy = 0, want = null, goal = 0, G = [1, -1, 1], t = 0, idle = 0, found = false, fin = 0, UI = f.UI, H = { cam: {} }, dragging = false, hh = 0;
      f.stage.setSig; UI.hud({ kind: 'look', q: q.q, n: 3, done: 0, dir: G[0], on: function (d) { idle = 0; if (d === 'end') { dragging = false; return; } if (typeof d === 'object') { dragging = true; yaw = Math.max(-q.max, Math.min(q.max, yaw + d.dx)); want = null; } else hh = d; } });
      H.step = function (dt) {
        t += dt; idle += dt; var T = f.T(), a = f.actor(q.who); a.hidd = true; if (T < q.z) f.T(Math.min(q.z, T + dt * q.rate)); if (hh) { yaw = Math.max(-q.max, Math.min(q.max, yaw + hh * dt * 1.9)); idle = 0; }
        if ((f.isAuto && t > 0.7) || idle > 4.5) want = q.pan[Math.min(goal, 2)]; if (want !== null && !dragging && !hh) yaw += (want - yaw) * Math.min(1, dt * (f.isAuto ? 2.6 : 1.8));
        if (goal < 3 && yaw * G[goal] > 0.86) { var c = f.car(q.car), still = c.v < 0.1; if (goal === 2 && !still) { UI.hud({ msg: '차가 아직 움직여요. 조금 더!' }); } else { if (H.t0 === undefined || t - H.t0 > 0.55) { goal++; H.t0 = t; f.snd('totDing'); UI.hud({ done: goal, dir: G[goal] || 0, msg: goal === 3 ? q.carT : '' }); if (goal === 3) found = true; } } }
        if (goal === 3) { fin += dt; if (fin > 1.5 && f.T() >= q.z - 0.01) { a.hidd = false; f.next(); } }
      };
      H.cam = { p: function () { var a = f.actor(q.who); return [a.x + 0.05, a.y + q.eye, a.z]; }, l: function () { var a = f.actor(q.who), h = q.base + yaw; return [a.x + Math.sin(h) * 10, a.y + q.eye - 0.35 + 0.15 * Math.cos(yaw), a.z + Math.cos(h) * 10]; }, f: 62, hand: 0.015 };
      H.yaw = function () { return yaw; }; return H;
    };
  }
};
/* 두 번 틀리면 세 번째는 저절로 도와준다(help) ─ 아무도 안 눌러도 이야기가 끝까지 간다 */
/* 멈춰! 단추: 아이가 연석에 닿기 전에 누른다. 못 누르면 이야기가 그대로 흘러 결과를 보여 준다 */
TG.SafePlay.tap = function (q) {
  return function (f, C) {
    var UI = f.UI, H = {}, hit = false, t = 0, again = f.seen(q.key), help = f.see(q.key) > 2;  UI.hud({ kind: 'tap', q: q.q, n: 0, btn: q.b, on: function (d) { if (d) hit = true; } });
    H.step = function (dt) { t += dt; var T = f.T() + dt * (q.rate || 0.55); f.T(Math.min(q.z, T)); if ((f.isAuto || help) && again && T > q.z - (q.lead || 0.45)) hit = true; if (hit) { UI.press(); f.snd('good'); f.go(q.ok); return; } if (T >= q.z) f.go(q.no); }; return H;
  };
};
/* 브레이크: 누르고 있으면 준다. 정지선 앞에서 바퀴가 0 이 되어야 통과 */
TG.SafePlay.brake = function (q) {
  return function (f, C) {
    var UI = f.UI, H = {}, dn = 0, s = q.s0, v = q.v0, t = 0, still = 0, again = f.seen(q.key), a = 0, help = f.see(q.key) > 2; UI.hud({ kind: 'brake', q: q.q, n: 0, btn: q.b, on: function (d) { dn = d ? 1 : 0; } });
    H.step = function (dt) {
      t += dt; f.T(Math.min(q.z, f.T() + dt)); var left = q.line - s, on = dn, u = false; if (f.isAuto || (help && !dn)) { on = again ? (left < v * v / 5.0 + 0.8 || v < 0.3) : (left < v * v / 6.5 + 1.0 && v > 2.4); UI.press(on ? 1 : 0); }
      if (v === 0 && !on && left > 5 && t > 1) v = 0.05; var want = on ? -(q.dec || 3.6) : v < 2.2 && t > 1 ? (v < q.creep ? 0.9 : 0) : 0; a += (want - a) * Math.min(1, dt * 8); v = Math.max(0, v + a * dt); if (on && v < 0.12) v = 0; s += v * dt; f.drive(q.car, s, v, a); UI.hud({ val: Math.round(v * 3.6), msg: v === 0 ? (left > 5 ? '너무 일찍 멈췄어요. 손을 떼면 조금 더 가요.' : '바퀴가 멈췄어요!') : left < v * v / 7.4 + 2.5 && v > 0.1 ? (on ? '0이 될 때까지!' : '지금 밟아요!') : '' });
      if (v === 0 && left <= 5) { still += dt; if (still > 1.1) { f.hand(q.car, s); f.snd('good'); f.go(q.ok); } } else still = 0; if (s > q.line + 0.9) { f.go(q.no); }
    }; H.cam = q.cam; return H;
  };
};
