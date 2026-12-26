// 기둥·가로수 밑동이 차도·횡단보도에 서 있는가 — 소유자 2026-12-26 「교통신호등 기둥이 도로 한가운데 위치하는것은 잘못」
//  본 게임 지도는 tools/map-audit.js ②(시설물 — 차도 안)가 잰다. 이 파일은 「실제처럼 근무」 무대(js/real-stage.js)와 유입 조절 무대(js/inflow.js)를 잰다.
//  (브라우저 콘솔에서) 쓰는 법: TG.poleAudit.real(stage) · TG.poleAudit.scene(뿌리, 차도 재질 판정, 보도 재질 판정, 기둥 목록) → 걸린 기둥 목록(빈 배열이면 통과)
TG.poleAudit = {
  real: function (st) {
    var C = { SW: [-400, 400], SE: [400, 400], NE: [400, -400], NW: [-400, -400] }, polys = Object.keys(st.EDGE).map(function (k) { return [C[k]].concat(st.EDGE[k]); }), bad = [];
    function inside(P, x, z) { var c = false, i, j; for (i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
    st.poles.forEach(function (p) { if (p[3] === 'pier') return;   // 고가 기둥은 중앙 황색 안전지대 안에 있다(실제로 거기 선다)
      for (var a = 0; a < 8; a++) { var x = p[0] + Math.cos(a * Math.PI / 4) * p[2], z = p[1] + Math.sin(a * Math.PI / 4) * p[2]; if (!polys.some(function (P) { return inside(P, x, z); })) { bad.push(p); return; } } });
    return bad;
  },
  scene: function (root, isRoad, isWalk, poles) {
    var ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), M = [], bad = []; root.updateMatrixWorld(true);
    root.traverse(function (o) { if (o.isMesh && (isRoad(o) || isWalk(o))) M.push(o); });
    poles.forEach(function (p) { ray.set(new THREE.Vector3(p[0], 3, p[1]), down); var h = ray.intersectObjects(M, false)[0]; if (h && isRoad(h.object)) bad.push(p); });
    return bad;
  }
};
