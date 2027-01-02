// 학습 모드: 「교통사고 12대 중과실」 카드 + 「자전거·킥보드 안전」 카드 + 「체험하기」(게임 속 해당 상황으로 이동).
// 법령 문구·조문은 data/laws.json(study12 · rideSafe)에서만 읽는다 — 코드에는 숫자가 없다. verified:false 항목은 「확인 중」 표시.
// 자전거·킥보드 카드는 초등 / 중고등 / 공통으로 나눠 보여 준다(소유자: 「초등학생과 중고등학생을 위해서 만들자」).
TG.study = (function () {
  var el = null, isOpen = false;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function render(G) {
    if (!el) { el = document.createElement('div'); el.id = 'study'; el.className = 'overlay study'; document.body.appendChild(el); }
    var S = G.laws && G.laws.study12;
    // 닫기 단추가 카드 **맨 아래**에만 있어서, 카드가 길어지면 빠져나올 방법이 없었다
    // (소유자: 「교통사고 12대 중과실로 들어가면 빠져 나올 방법이 없어 갖혀버리게 되고」).
    // 위쪽에 붙어 따라다니는 닫기 줄을 둔다. Esc 와 바깥 클릭으로도 닫힌다.
    var html = '<div class="card wide"><div class="study-top"><span class="badge">학습 · 12대 중과실 · 어린이보호구역 · 안전띠 · 자전거·킥보드</span>' +
      '<button id="btnStudyX" class="study-x" aria-label="닫기">✕ 닫기</button></div><h2>' + esc(S ? S.title : '교통사고 12대 중과실') + '</h2>';
    html += '<div class="dim small">' + esc(S ? S.source : '법령 데이터(laws.json)를 읽지 못했습니다 — 파일로 열면 브라우저가 fetch 를 막습니다. 정적 서버나 GitHub Pages 로 여세요.') + '</div>';
    html += '<div class="cards">';
    (S ? S.items : []).forEach(function (it, i) {
      html += '<div class="sitem"><div class="num">' + (i + 1) + '</div><div class="body"><b>' + esc(it.name) + '</b>' +
        '<div class="law">' + esc(it.law) + (it.verified ? '' : ' <span class="chk">확인 중</span>') + '</div>' +
        '<div class="sit">' + esc(it.situation) + '</div><div class="tip">' + esc(it.tip) + '</div>' +
        (it.scene ? '<button class="ghost small" data-scene="' + esc(it.scene) + '">🚓 게임에서 체험하기</button>' : '') + '</div></div>';
    });
    html += '</div>';
    // ② 어린이보호구역 · ③ 자전거·킥보드 — 학년별로 묶어서. 항목에 scene 이 있으면 「게임에서 시연」 버튼이 붙는다.
    [G.laws && G.laws.schoolZone, G.laws && G.laws.carSafe, G.laws && G.laws.busStopSafe, G.laws && G.laws.rideSafe].forEach(function (R) {
    if (R && R.items && R.items.length) {
      html += '<h2 style="margin-top:22px">' + esc(R.title) + '</h2>';
      html += '<div class="dim small">' + esc(R.source) + '</div>';
      var groups = [['초등', '🧒 초등학생'], ['중고등', '🎒 중·고등학생'], ['공통', '🚸 공통']];
      groups.forEach(function (g) {
        var list = R.items.filter(function (it) { return it.age === g[0]; });
        if (!list.length) return;
        html += '<div class="badge" style="margin:14px 0 6px">' + esc(g[1]) + '</div><div class="cards">';
        list.forEach(function (it, k) {
          html += '<div class="sitem"><div class="num">' + (k + 1) + '</div><div class="body"><b>' + esc(it.name) + '</b>' +
            '<div class="law">' + esc(it.law) + (it.verified ? '' : ' <span class="chk">확인 중</span>') + '</div>' +
            '<div class="sit">' + esc(it.situation) + '</div><div class="tip">' + esc(it.tip) + '</div>' +
            (it.scene ? '<button class="ghost small" data-scene="' + esc(it.scene) + '">🚓 게임에서 시연</button>' : '') +
            '</div></div>';
        });
        html += '</div>';
      });
    }
    });
    // 👶 영아 교통안전교실 진행 방법 — 어린이집에 가는 직원이 **폰으로 보면서** 진행할 수 있게.
    // 대본은 laws.json totClass 에서만 읽는다(화면에 글을 박아 넣지 않는다).
    var TOT = G.laws && G.laws.totClass;
    if (TOT) {
      html += '<h2 style="margin-top:22px">' + esc(TOT.title) + '</h2>';
      html += '<div class="dim small">' + esc(TOT.note) + '</div>';
      if (TOT.copyright) html += '<div class="dim small">' + esc(TOT.copyright) + '</div>';
      if (TOT.sourceNote) html += '<div class="dim small">' + esc(TOT.sourceNote) + '</div>';
      if (TOT.rules) { html += '<div class="badge" style="margin:14px 0 6px">이 교실의 규칙</div>';
        html += '<div class="sitem"><div class="num">🚫</div><div class="body"><div class="sit">' +
          TOT.rules.map(function (t) { return '• ' + esc(t); }).join('<br>') + '</div></div></div>'; }
      html += '<div class="badge" style="margin:14px 0 6px">시작 전</div>';
      html += '<div class="sitem"><div class="num">✔</div><div class="body"><div class="sit">' +
        (TOT.before || []).map(function (t) { return '• ' + esc(t); }).join('<br>') + '</div></div></div>';
      html += '<div class="cards">';
      (TOT.steps || []).forEach(function (p, k) {
        html += '<div class="sitem"><div class="num">' + (k + 1) + '</div><div class="body"><b>' + esc(p.n) + '</b>' +
          '<div class="sit">🗣 “' + esc(p.say) + '”</div>' +
          '<div class="sit">🙌 ' + esc(p.do) + '</div>' +
          (p.tip ? '<div class="tip">' + esc(p.tip) + '</div>' : '') + '</div></div>';
      });
      html += '</div>';
      html += '<div class="sitem"><div class="num">🎉</div><div class="body"><b>마무리</b><div class="sit">' + esc(TOT.end) + '</div>' +
        '<div class="tip">' + esc(TOT.caution) + '</div></div></div>';
    }
    // 🦺 안전 근무 시뮬레이션 — 소유자가 준 T-Book 카드 그대로(「이런 상황과 멘트도 넣자」).
    // 상황과 정답 멘트는 laws.json incidentScene.sim 에서만 읽는다. 게임 안에서 실제로 해 보는 것은 🚧 라바콘·불꽃신호기·순찰차 방패다.
    var SIM = G.laws && G.laws.incidentScene && G.laws.incidentScene.sim;
    if (SIM) {
      html += '<h2 style="margin-top:22px">' + esc(SIM.title) + '</h2>';
      html += '<div class="dim small">' + esc(SIM.note) + '</div>';
      [SIM.drive, SIM.foot].forEach(function (grp) {
        if (!grp) return;
        html += '<div class="badge" style="margin:14px 0 6px">' + esc(grp.name) + '</div>';
        html += '<div class="sitem"><div class="num">✔</div><div class="body"><b>기본 수칙</b><div class="sit">' +
          (grp.basics || []).map(function (t) { return '• ' + esc(t); }).join('<br>') + '</div></div></div>';
        html += '<div class="cards">';
        (grp.cards || []).forEach(function (c, k) {
          html += '<div class="sitem"><div class="num">' + (k + 1) + '</div><div class="body"><b>' + esc(c.q) + '</b>' +
            '<div class="sit">정답 · ' + esc(c.a) + '</div>' +
            ((c.more && c.more.length) ? '<div class="tip">' + c.more.map(esc).join(' · ') + '</div>' : '') +
            '</div></div>';
        });
        html += '</div>';
      });
      var IS = G.laws.incidentScene;
      html += '<div class="sitem"><div class="num">🚧</div><div class="body"><b>게임에서 하는 일</b>' +
        '<div class="law">' + esc(IS.creed || '') + '</div>' +
        '<div class="sit">사고 현장 45m 안에서 🚧 단추(K)를 누르면 라바콘으로 차로를 차단한다 — ' + esc((IS.cones && IS.cones.layout) || '') +
        ' · ' + esc((IS.cones && IS.cones.extent) || '') + '. ' + esc((IS.cones && IS.cones.rule && IS.cones.rule.text + ' ' + IS.cones.rule.how) || '') + ' ' + esc((IS.twoLane && IS.twoLane.rule) || '') + ' — ' + esc((IS.twoLane && IS.twoLane.why) || '') + '(' + esc((IS.cones && IS.cones.multi) || '') + ' · 게임에서는 편도 3차로 이상이면 두 개 차로).' +
        ' 야간·악천후에는 🔥 불꽃신호기까지 점화해야 안전조치가 끝난다 — ' + esc((IS.flare && IS.flare.when) || '') + '</div>' +
        '<div class="tip">' + esc((IS.shield && IS.shield.how) || '') + '</div>' +
        '<div class="tip">' + esc((IS.keepLane && IS.keepLane.rule) || '') + ' · ' + esc((IS.keepLane && IS.keepLane.why) || '') + '</div>' +
        '</div></div>';
    }
    if (G.career && G.career.html) html += G.career.html();   // 근무 일지 · 다시 볼 것(오답 노트)
    if (TG.Know) html += TG.Know.html();   // 📒 현장 수첩(실제처럼 근무와 함께 쌓인다)
    if (G.kidCourse && G.kidCourse.html) html += G.kidCourse.html();
    html += '<div class="dim small">이 게임은 법령의 정본이 아닙니다. 범칙금·벌점·조문은 T-Book 과 법령 원문으로 확인하세요.</div><button id="btnStudyClose" class="primary">닫기</button></div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-scene]').forEach(function (b) { b.addEventListener('click', function () { close(); if (G.startScenario) G.startScenario(b.getAttribute('data-scene')); }); });
    document.getElementById('btnStudyClose').addEventListener('click', close);
    document.getElementById('btnStudyX').addEventListener('click', close);
    el.addEventListener('click', function (e) { if (e.target === el) close(); });   // 카드 바깥을 누르면 닫힌다
  }
  function open(G) { render(G); el.style.display = 'flex'; isOpen = true; }
  function close() { if (el) el.style.display = 'none'; isOpen = false; }
  return { open: open, close: close, isOpen: function () { return isOpen; } };
})();
