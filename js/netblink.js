// 방향지시등(net.html) — 돌기 전·차로를 바꾸기 전에 켜고, 그 행위가 끝날 때까지 켠다(도로교통법 제38조 제1항 · 시행령 별표2: 30m 전, 고속도로 100m 전).
//   자율주행 순찰차는 차로를 바꿀 때 먼저 켜고 나서 옮긴다. 다른 차도 가까이 있는 것은 켜는 모습이 보인다.
//   c.sig 에 'L' | 'R' | 'H'(비상등)를 넣으면 그대로 켠다. 등 크기·깜빡이는 빠르기는 그림을 위한 설계값이다.
(function () {
  'use strict';
  var B = TGN.blink = {};
  var clock = 0, geo = null, onMat = null, hud = null, shown = '';
  function lead(L) { return L.limit >= 90 ? 110 : 40; }   // 법의 30m(고속도로 100m)보다 조금 먼저

  // 지금 이 차가 켜야 할 쪽: 'L' · 'R' · 'H' · null
  B.of = function (c) {
    if (!c) return null;
    if (c.sig) return c.sig;
    var L = c.link; if (!L) return null;
    if (c.ph === 'link') {
      var d = TGN.laneOff(L, c.lane, c.s) + (c.nudge || 0) - c.loff;
      if (d > 0.45) return 'R';
      if (d < -0.45) return 'L';
    }
    if (c.next) {
      var uturn = c.cdot < -0.85;
      if ((uturn || Math.abs(c.cr || 0) > 0.35) && (c.ph === 'conn' || L.len - c.s < lead(L))) return uturn || c.cr < 0 ? 'L' : 'R';
    }
    return null;
  };
  // 자율주행 순찰차의 차로 바꾸기: 켜고 30m(느릴 때는 4초) 간 뒤에 옮긴다. true 면 아직 옮기지 않는다
  B.hold = function (c, target, dt) {
    var d = Math.abs(target - c.loff);
    if (d < 0.45) { c.holdLane = null; return false; }
    if (!c.holdLane) { if (d < 1.4) return false; c.holdLane = { m: 0, t: 0 }; }
    var h = c.holdLane; h.m += c.v * dt; h.t += dt;
    var quick = !!c.sceneLane && !c.fullSignal;   // 현장에 세울 때는 짧게
    return !(h.m >= (quick ? 8 : 30) || h.t >= (quick ? 1.2 : 4) || c.link.len - c.s < 35);
  };

  function lamps(mesh) {
    var u = mesh.userData;
    if (u.blink) return u.blink;
    if (!geo) { geo = new THREE.BoxGeometry(0.3, 0.17, 0.12); onMat = new THREE.MeshBasicMaterial({ color: 0xffa000, fog: false }); }
    var T = u.T || { w: 1.85, l: 4.7 }, set = { L: [], R: [] };
    // 차의 오른쪽은 모형 좌표의 −x
    [['L', 1], ['R', -1]].forEach(function (side) {
      [-1, 1].forEach(function (end) {
        var m = new THREE.Mesh(geo, onMat); m.position.set(side[1] * (T.w / 2 - 0.12), 0.8, end * (T.l / 2 + 0.03)); m.visible = false; mesh.add(m); set[side[0]].push(m);
      });
    });
    return (u.blink = set);
  }
  function light(mesh, sig, on) {
    if (!sig && !mesh.userData.blink) return;
    var s = lamps(mesh), l = on && (sig === 'L' || sig === 'H'), r = on && (sig === 'R' || sig === 'H');
    s.L[0].visible = s.L[1].visible = l; s.R[0].visible = s.R[1].visible = r;
  }
  function dash(sig, on) {
    if (!hud) {
      var box = document.querySelector('.hud'); if (!box) return;
      var css = document.createElement('style');
      css.textContent = '#blk{display:flex;justify-content:space-between;font-size:22px;font-weight:900;line-height:1;margin-top:4px}#blk i{font-style:normal;color:rgba(255,255,255,.18)}#blk i.on{color:#37e06b;text-shadow:0 0 8px #37e06b}';
      document.head.appendChild(css);
      hud = document.createElement('div'); hud.id = 'blk'; hud.innerHTML = '<i>◀</i><i>▶</i>'; box.appendChild(hud);
    }
    var key = (sig || '') + (on ? 1 : 0); if (key === shown) return; shown = key;
    hud.children[0].className = on && (sig === 'L' || sig === 'H') ? 'on' : '';
    hud.children[1].className = on && (sig === 'R' || sig === 'H') ? 'on' : '';
  }
  B.update = function (dt) {
    clock += dt;
    var on = Math.floor(clock * 3) % 2 === 0, P = TGN.player(), cars = TGN.cars();
    for (var i = 0; i < cars.length; i++) {
      var c = cars[i], near = Math.abs(c.x - P.x) < 90 && Math.abs(c.z - P.z) < 90;
      light(c.mesh, near ? B.of(c) : null, on);
    }
    var pc = TGN.auto() ? TGN.patrol() : null, mine = pc ? B.of(pc) : null;
    light(TGN.playerMesh(), mine, on);
    dash(mine, on);
  };
})();
