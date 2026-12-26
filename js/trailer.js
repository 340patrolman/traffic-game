/* 🎬 예고편(v0.10.201) — 시작 화면의 첫 영상. 소유자(2026-12-26) 「인트로화면 개선 즉 어떤걸 하게 될지 멋있게 보여줘야 하는 영상」.
   media/intro-l.mp4(가로) · intro-p.mp4(세로) = 이 게임의 장면을 이 게임의 3D 로 찍은 것(tools/ 밖에서 렌더). 바깥에서 가져온 영상·그림은 없다. 영상에는 소리가 없고 소리는 전처럼 앱이 만든다.
   화면 방향에 맞는 한 편만 받는다. 데이터 절약을 켰거나 · 못 트는 기기거나 · 느려서 5초 안에 시작하지 못하면 전의 인트로(js/intro.js)로 넘어간다.
   js/intro.js(TG.Intro) 와 같은 모양(start · update · dispose · jump · t)이라 js/main.js 는 둘을 똑같이 다룬다. */
(function () {
  var CUES = [   // at · 번호 · 제목 · 한 줄
    { at: 0.3, kick: '서울의 도로', ttl: '교통경찰의 하루', sub: '' },
    { at: 3.4, kick: '1', ttl: '순찰', sub: '운전은 자동 · 나는 앞을 살핀다' },
    { at: 6.4, kick: '2', ttl: '단속', sub: '도로 오른쪽 끝에 세우고 보도 쪽에서' },
    { at: 9.6, kick: '3', ttl: '사고 처리', sub: '블랙박스 · 사진 · 바로 가차로로' },
    { at: 12.6, title: true },
    { at: 15.2, kick: '4', ttl: '막힌 교차로 풀기', sub: '라바콘으로 미리 막고 손으로 연다' },
    { at: 18.6, kick: '5', ttl: '밤 고속도로', sub: '불꽃신호기 · 라바콘 · 뒤차를 늦춘다' },
    { at: 22.2, kick: '6', ttl: '아이와 함께', sub: '초록불에 멈추고, 보고, 건넌다' },
    { at: 25.4, kick: '이제', ttl: '직접 해 볼까요?', sub: '시범을 보고, 판단은 내가', credit: true }
  ], TOTAL = 28.6;
  TG.Trailer = function (game) {
    var self = this, v = null, cue = -1, bad = false, wait = 0, flash = 0;
    self.t = 0; self.theme = false; self.live = false; self.video = null;
    function $(id) { return document.getElementById(id); }
    self.start = function () {
      var por = window.innerHeight > window.innerWidth, box = $('intro'), V = TG.CONFIG && TG.CONFIG.VERSION || '';
      self.t = 0; cue = -1; bad = false; wait = 0; self.theme = false;
      if (game.hud.introLines) game.hud.introLines([], -1);
      game.hud.showIntro(true); document.body.classList.remove('cine-out'); document.body.classList.add('trailer');
      ['introShot', 'introCredit'].forEach(function (k) { var e = $(k); if (e) e.classList.remove('on'); }); var ti = $('introTitle'); if (ti) { ti.classList.remove('on'); ti.classList.remove('tagon'); }
      var em = $('introEmblem'); if (em && !em.src && TG.tex && TG.tex.emblemPNG) em.src = TG.tex.emblemPNG(function (u) { em.src = u; });
      if (!v) {
        v = document.createElement('video'); v.id = 'introVideo'; v.muted = true; v.defaultMuted = true; v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.preload = 'auto'; v.disablePictureInPicture = true;
        v.addEventListener('error', function () { bad = true; }); v.addEventListener('playing', function () { self.live = true; box.classList.add('live'); });
        v.src = 'media/intro-' + (por ? 'p' : 'l') + '.mp4?v=' + V; box.insertBefore(v, box.firstChild); self.video = v;
      }
      try { v.currentTime = 0; } catch (e) {} var p = v.play(); if (p && p.catch) p.catch(function (e) { if (!e || e.name !== 'AbortError') bad = true; });
      return true;
    };
    function show(i) {
      var c = CUES[i], s = $('introShot'), T = $('introTitle'), F = $('introFlash'), K = $('introCredit');
      if (s) { if (c.title) s.classList.remove('on'); else { s.querySelector('.kick').textContent = c.kick; s.querySelector('.ttl').textContent = c.ttl; s.querySelector('.sub').textContent = c.sub; s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); } }
      if (T) { T.classList.toggle('on', !!c.title); T.classList.toggle('tagon', !!c.title); }
      if (c.title && F) { F.classList.remove('on'); void F.offsetWidth; F.classList.add('on'); flash = 0.9; }
      if (K) K.classList.toggle('on', !!c.credit); document.body.classList.toggle('cine-out', !!c.title);
    }
    // 못 틀면 false 가 아니라 'old' — js/main.js 가 전의 인트로로 바꾼다
    self.update = function (dt) {
      if (!self.live) { wait += dt; if (bad || wait > 5) return 'old'; return true; }
      self.t = v.currentTime; if (v.paused && !v.ended) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      if (!self.theme && TG.audio.running) self.theme = TG.audio.introTheme(self.t);
      var i = -1; for (var k = 0; k < CUES.length; k++) if (self.t >= CUES[k].at) i = k; if (i !== cue && i >= 0) { cue = i; show(i); }
      if (flash > 0) { flash -= dt; var F = $('introFlash'); if (flash <= 0 && F) F.classList.remove('on'); }
      return !(v.ended || self.t > TOTAL);
    };
    self.jump = function (s) { try { v.currentTime = s; } catch (e) {} };
    self.dispose = function () {
      var box = $('intro'); if (v) { try { v.pause(); } catch (e) {} v.removeAttribute('src'); try { v.load(); } catch (e2) {} if (v.parentNode) v.parentNode.removeChild(v); } v = self.video = null; self.live = false;
      if (box) box.classList.remove('live'); document.body.classList.remove('trailer'); document.body.classList.add('cine-out');
      ['introShot', 'introTitle', 'introCredit', 'introFlash'].forEach(function (k) { var e = $(k); if (e) { e.classList.remove('on'); e.classList.remove('tagon'); } });
    };
  };
  // 켤 수 있는 기기인가 — 데이터 절약 · ?intro=old 는 전의 인트로
  TG.Trailer.ok = function () {
    if (/[?&]intro=old/.test(location.search)) return false; var c = navigator.connection; if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return false;
    if (navigator.onLine === false && !(navigator.serviceWorker && navigator.serviceWorker.controller)) return false;
    var v = document.createElement('video'); return !!(v.canPlayType && v.canPlayType('video/mp4; codecs="avc1.4D401F"'));
  };
})();
