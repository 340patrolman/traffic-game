// Web Audio 합성. 오디오 파일 0개. 첫 사용자 입력 뒤에 컨텍스트를 연다.
TG.audio = (function () {
  var ctx = null, master = null, muted = false, ready = false, volume = 0.32;   // 기본 음량: 은은하게(전체 마스터 0.32)
  function setVolume(v) { volume = TG.clamp(v, 0, 1); if (master && !muted) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.05); }
  var engine = null, skid = null, siren = null, sirenOn = false, sirenMode = 'wail', wind = null, road = null, ambient = null;
  // 현장 소리: 바람(속도에 비례한 저역 노이즈) + 도심 웅웅거림(저음 화음) — 모두 합성
  function buildAmbient() {
    var src = ctx.createBufferSource(); src.buffer = noiseBuffer(2.0); src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; f.Q.value = 0.7;
    var g = ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(master); src.start();
    wind = { g: g, f: f };
    // 🛞 노면 소음: 넓은 저역 노이즈(포장) — 비포장에서는 필터를 열어 더 거칠게 들린다
    var rsrc = ctx.createBufferSource(); rsrc.buffer = noiseBuffer(2.0); rsrc.loop = true;
    var rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 220; rf.Q.value = 0.6;
    var rg = ctx.createGain(); rg.gain.value = 0;
    rsrc.connect(rf); rf.connect(rg); rg.connect(master); rsrc.start();
    road = { g: rg, f: rf };
    var g2 = ctx.createGain(); g2.gain.value = 0.012;
    [55, 82.4, 110].forEach(function (fr, i) { var o = ctx.createOscillator(); o.type = i === 1 ? 'triangle' : 'sine'; o.frequency.value = fr; var lf = ctx.createGain(); lf.gain.value = 0.5; o.connect(lf); lf.connect(g2); o.start(); });
    g2.connect(master);
    ambient = { g: g2 };
  }
  // 앰프(차량 확성기)·사람 말: 브라우저 내장 음성(오프라인, 파일 없음). 음성이 없으면 차임만.
  //
  // 소유자(집사람 지적): 「여자 목소리가 너무 기계음이라는데 공을 들여서 사람처럼 말하게 해줘. 자연스럽게 전문 성우처럼.」
  // 오디오 파일 0개 규칙 안에서 할 수 있는 것은 **세 가지**다 —
  //   ① **목소리를 잘 고른다**: 같은 한국어라도 신경망 음성(Google 한국의 · SunHi/InJoon · Natural/Neural)과
  //      옛 포먼트 음성(Heami 등)의 차이가 「기계음」의 절반이다. 화자마다 **다른 목소리**를 쓴다(여성·남성).
  //      전에는 `localService` 에 가점을 줘서 **일부러 로컬 기계음을 골랐다** — 그 가점을 없앴다.
  //   ② **높낮이·속도를 사람 범위로**: 어린이를 pitch 1.45 로 올려 두면 다람쥐 소리가 된다(1.22) ·
  //      경찰관 0.88 → 0.96(너무 낮추면 웅웅거린다) · 문장마다 ±0.02 씩 **흔들어** 같은 톤이 반복되지 않게 한다.
  //   ③ **읽기 좋은 글로 바꿔서 넘긴다**: 「km/h」·「m」·「§」·「+30」 같은 표기는 엔진이 또박또박 읽어 기계처럼 들린다 →
  //      「시속 … 킬로미터」·「미터」·「제…조」로 풀고, 「·」·「—」는 **쉼표**로 바꿔 끊어 읽게 한다(쉼표가 억양을 만든다).
  var VOICE = { officer: { pitch: 0.98, rate: 0.96, sex: 'm' }, kid: { pitch: 1.12, rate: 0.96, sex: 'f' },
                pa: { pitch: 0.97, rate: 0.95, sex: 'm' }, narrator: { pitch: 1.0, rate: 0.94, sex: 'f' } };   // 높이를 1에서 멀리 옮길수록 폰 목소리가 쇳소리가 난다 → 1 가까이(2026-12-26 「tts를 좀 더 부드럽게」)
  var koVoice = null, koFemale = null, koMale = null, lastSaid = '', speaking = null;
  // 이름으로 성별을 가른다(브라우저가 성별을 알려 주지 않는다). 한국어 음성 이름은 대개 이 안에 든다.
  var F_NAMES = /heami|sunhi|선희|여성|female|yuna|유나|nari|x-ism|x-kob|ji-?min|지민|아라|ara|mi-?jin/i;
  var M_NAMES = /injoon|인준|남성|male|minsu|민수|gook|국민|jinho|진호|bongjin|x-koc|x-kod/i;
  function voiceScore(v) {
    // v0.10.23: 온라인(신경망) 목소리를 앞세운다 — 옛 로컬 합성음(SAPI)이 「기계음」의 정체다.
    if (v && v.localService === false) return 20 + voiceScore0(v);
    return voiceScore0(v);
  }
  function voiceScore0(v) {
    var n = v.name || '';
    var s = 1;
    if (/google/i.test(n)) s += 3;                       // Google 한국의 — 가장 사람 같다
    if (/neural|natural|premium|enhanced|online/i.test(n)) s += 3;
    if (/network/i.test(n + ' ' + (v.voiceURI || ''))) s += 2;   // 안드로이드 구글 음성의 고운 쪽
    if (/sunhi|injoon/i.test(n)) s += 2;                 // Microsoft 신경망 한국어
    if (/heami/i.test(n)) s += 0.5;                      // 옛 포먼트 — 있으면 쓰지만 뒤로
    if (/compact|espeak|festival/i.test(n)) s -= 2;
    return s;
  }
  function pickVoices() {
    try {
      if (!window.speechSynthesis) return;
      var vs = window.speechSynthesis.getVoices(), ko = [];
      for (var i = 0; i < vs.length; i++) { var lang = (vs[i].lang || '').toLowerCase(); if (lang.indexOf('ko') === 0) ko.push(vs[i]); }
      ko.sort(function (a, b) { return voiceScore(b) - voiceScore(a); });
      koVoice = ko[0] || null;
      koFemale = null; koMale = null;
      for (var k = 0; k < ko.length; k++) {
        if (!koFemale && F_NAMES.test(ko[k].name)) koFemale = ko[k];
        if (!koMale && M_NAMES.test(ko[k].name)) koMale = ko[k];
      }
      // 성별을 못 가린 목소리만 있으면 첫째·둘째로 나눠 쓴다 — 두 사람이 같은 소리로 말하는 것이 가장 어색하다.
      if (!koFemale) koFemale = ko[0] || null;
      if (!koMale) koMale = (ko.length > 1 && ko[1] !== koFemale) ? ko[1] : (ko[0] || null);
    } catch (e) { }
  }
  if (window.speechSynthesis) { try { window.speechSynthesis.onvoiceschanged = pickVoices; pickVoices(); } catch (e) {} }
  // 읽기 좋은 글로 — 단위·기호·조문은 풀어서, 구분자는 쉼표로(엔진이 쉼표에서 숨을 쉰다)
  // 기기에 있는 한국어 목소리 목록·직접 고르기(소유자 집사람 지적 — 기기마다 자연스러운 목소리가 다르다).
  // 고른 이름은 main 이 설정에 저장하고 다시 켤 때 넣어 준다. null 이면 자동(점수가 가장 높은 것).
  var forced = null;
  function voices() {
    try {
      if (!window.speechSynthesis) return [];
      return window.speechSynthesis.getVoices().filter(function (v) { return (v.lang || '').toLowerCase().indexOf('ko') === 0; })
        .sort(function (a2, b2) { return voiceScore(b2) - voiceScore(a2); })
        .map(function (v) { return { name: v.name, lang: v.lang, local: !!v.localService, sex: F_NAMES.test(v.name) ? 'f' : M_NAMES.test(v.name) ? 'm' : '' }; });
    } catch (e) { return []; }
  }
  function setVoice(name) {
    forced = null;
    if (!name || !window.speechSynthesis) { pickVoices(); return null; }
    var vs = window.speechSynthesis.getVoices();
    for (var i = 0; i < vs.length; i++) if (vs[i].name === name) { forced = vs[i]; break; }
    return forced ? forced.name : null;
  }
  function voiceName() { return forced ? forced.name : (koVoice ? koVoice.name : ''); }
  function sayText(t) {
    t = String(t);
    t = t.replace(/km\/h/gi, ' 킬로미터').replace(/(\d)\s*km/gi, '$1 킬로미터').replace(/(\d)\s*m\b/g, '$1 미터');
    t = t.replace(/시속\s+(\d+)\s*킬로미터/g, '시속 $1킬로미터');
    t = t.replace(/§\s*(\d+)/g, '제$1조').replace(/제(\d+)조의(\d+)/g, '제$1조의 $2');
    t = t.replace(/\s*·\s*/g, ', ').replace(/\s*—\s*/g, ', ').replace(/\s*\/\s*/g, ', ');
    t = t.replace(/[(]\s*[+\-\u2212]\s*\d+\s*[)]/g, ' ');   // 「(+30)」 같은 점수 표기는 읽지 않는다
    t = t.replace(/[\u2460-\u2473]/g, function (c) { return ' 제' + (c.charCodeAt(0) - 0x245F) + '항 '; });   // ①②③ → 제1항(조문을 또박또박 읽지 않게)
    t = t.replace(/[⚠️✅🚨🚧🔥📡📢🪝⭐🛑👀✋🚶🟢🟡🔴💭🕯🚸]/g, ' ');
    // 🗣 v0.10.23 — 기계음의 절반은 「숫자를 글자대로 읽는 것」에서 온다(소유자: 「너무 기계적인 음성을 좀더 자연스럽게」).
    t = t.replace(/\b112\b/g, '일일이').replace(/\b119\b/g, '일일구').replace(/\b182\b/g, '일팔이');   // 무전에서 「백십이」로 읽히던 것
    t = t.replace(/(\d{1,2}):(\d{2})/g, function (m, h, mi) {   // 08:30 → 여덟 시 삼십 분
      var KH = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두',
                '열세', '열네', '열다섯', '열여섯', '열일곱', '열여덟', '열아홉', '스무', '스물한', '스물두', '스물세'];
      var hh = KH[+h] || h;
      return hh + ' 시' + (+mi ? ' ' + (+mi) + '분' : '');
    });
    t = t.replace(/(\d+)\s*~\s*(\d+)/g, '$1에서 $2').replace(/%/g, '퍼센트');
    t = t.replace(/(\d+)\s*조\s*(\d+)\s*항/g, '제$1조 제$2항');
    t = t.replace(/\.{3}|…/g, ', ');                   // 말줄임은 쉼으로 읽는다
    t = t.replace(/\(\s*\)/g, ' ').replace(/\s{2,}/g, ' ').trim();
    if (t && !/[.!?…]$/.test(t)) t += '.';        // 끝에 마침표가 있으면 문장을 닫아 억양이 내려간다
    return t;
  }
  // ── 부드러운 목소리(js/voice-pack.js + data/voice/*.mp3): 미리 구워 둔 이야기 목소리. 없거나 못 받으면 기기 목소리로 읽는다 ──
  var pk = { on: true, id: null, buf: null, src: null, end: 0, g: null };
  function voiceUse(b) { if (b !== undefined) { pk.on = !!b; if (!b) hush(); } return pk.on; }
  function voiceLoad(id) {   // 이야기 하나 몫을 받아 둔다 → 끝나면(못 받아도) 이어진다
    if (!pk.on || !TG.VoicePack || !TG.VoicePack[id] || !ensure() || typeof fetch !== 'function') return Promise.resolve(false); if (pk.id === id && pk.buf) return Promise.resolve(true); pk.id = id; pk.buf = null;
    return fetch('data/voice/' + id + '.mp3?v=' + TG.VERSION).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (a) { return new Promise(function (ok, no) { ctx.decodeAudioData(a, ok, no); }); }).then(function (b) { if (pk.id === id) pk.buf = b; return true; }).catch(function () { return false; });
  }
  // 이 말을 읽는 데 걸리는 시간(초) · 지금 읽는 말이 끝날 때까지 남은 시간 → 이야기 화면이 말이 잘리지 않게 장면 길이를 맞춘다
  function packOf(text, o) { var M = pk.on && pk.buf && TG.VoicePack[pk.id]; return M ? M[((o && o.who) || '') + '|' + text] || M[((o && o.kind) || 'narrator') + '|' + text] : null; }
  function voiceLen(text, o) { if (!ready || muted || !text) return 0; var q = packOf(text, o); return q ? q[1] : koVoice ? 0.4 + String(text).length * 0.135 : 0; }
  function voiceLeft() { return ready ? Math.max(0, pk.end - ctx.currentTime) : 0; }
  function hush() { if (pk.src) { var s = pk.src, g = pk.sg; pk.src = null; try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); s.stop(ctx.currentTime + 0.12); } catch (e) { } } pk.end = 0; speaking = null; try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e2) { } }
  function packSay(text, o) {
    var q = packOf(text, o); if (!q || !ready) return false; var now = ctx.currentTime, at = now + 0.02;
    if (o.queue && pk.end > now) at = pk.end + 0.12; else { hush(); }
    if (!pk.g) { pk.g = ctx.createGain(); pk.g.connect(ctx.destination); } pk.g.gain.setTargetAtTime(muted ? 0 : Math.min(1.5, 0.95 * volume / 0.32), now, 0.02); var s = ctx.createBufferSource(), g = ctx.createGain(), k = o.kind || 'narrator'; s.buffer = pk.buf; s.connect(g); g.connect(pk.g); s.start(at, Math.max(0, q[0] - 0.03), q[1] + 0.09); pk.src = s; pk.sg = g; pk.end = at + q[1]; speaking = k;
    s.onended = function () { if (pk.src === s) { pk.src = null; speaking = null; } }; return true;
  }
  function say(text, opts) {
    opts = opts || {};
    try {
      if (text && packSay(text, opts)) return true;
      if (!window.speechSynthesis || !text) return false;
      var kind = VOICE[opts.kind] || VOICE.officer;
      if (!koVoice) pickVoices();
      var v = forced || (opts.kind === 'kid' || opts.kind === 'narrator' ? (koFemale || koVoice) : (koMale || koVoice));
      var body = sayText(text);
      if (!body) return false;
      if (!opts.queue) window.speechSynthesis.cancel();
      else if (body === lastSaid && window.speechSynthesis.speaking) return false;   // 같은 말이 겹쳐 쌓이지 않게
      // 문장(마침표·느낌표·물음표)마다 한 번씩 보낸다. 전에는 쉼표마다 끊어 보내서 말이 토막토막 끊기고 토막마다 끝 억양이 붙었다(2026-12-26).
      var parts = body.match(/[^.!?…]+[.!?…]*\s*/g) || [body];   // 뒤보기 정규식은 쓰지 않는다(옛 사파리는 그 한 줄로 파일 전체가 깨진다)
      for (var m = parts.length - 1; m > 0; m--) if (parts[m].trim().length < 7 || parts[m - 1].trim().length < 7) { parts[m - 1] += parts[m]; parts.splice(m, 1); }   // 「빨간불.」 처럼 짧은 말은 다음 말과 이어서
      var jitter = 0;
      var first = true;
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var u = new SpeechSynthesisUtterance(parts[i]);
        u.lang = 'ko-KR';
        // 🗣 토막마다 살짝 내려간다 — 사람은 문장 끝으로 갈수록 음이 낮아진다(단조로움이 기계음의 정체다)
        var fall = parts.length > 1 ? (i / (parts.length - 1)) : 0;
        u.rate = (opts.rate || kind.rate) + jitter * 0.5 - fall * 0.01;
        u.pitch = (opts.pitch || kind.pitch) + jitter - fall * 0.02;
        u.volume = muted ? 0 : (opts.volume || 1);
        if (v) u.voice = v;
        if (first) { u.onstart = function () { speaking = opts.kind || 'officer'; }; first = false; }
        if (i === parts.length - 1) { u.onend = function () { speaking = null; }; u.onerror = function () { speaking = null; }; }
        window.speechSynthesis.speak(u);
      }
      lastSaid = body; if (ready) pk.end = Math.max(opts.queue ? pk.end : 0, ctx.currentTime) + 0.4 + body.length * 0.135;
      return true;
    } catch (e) { return false; }   /* 음성 미지원 브라우저 */
  }
  function pa(text) {
    if (!ready) return;
    blip(880, 0.12, 'square', 0.15); setTimeout(function () { blip(1174, 0.16, 'square', 0.15); }, 150);
    say(text, { kind: 'pa' });
  }

  function ensure() {
    if (ready) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      master.connect(ctx.destination);
      buildEngine(); buildSkid(); buildSiren(); buildAmbient();
      ready = true;
    } catch (e) { return false; }
    return true;
  }
  function resume() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function noiseBuffer(sec) {
    var len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    // 잡음은 따로 쓰는 난수로(v0.10.130) — 🧪 시뮬 동안 Math.random 은 씨앗 고정이라, 소리를 처음 만들 때 수만 개를 꺼내 쓰면 그 판(대개 페이지를 연 뒤 앞쪽 몇 판)만 난수 흐름이 밀려 결과가 갈라졌다
    var nr = TG.makeRNG ? TG.makeRNG(len + 7) : Math.random;
    for (var i = 0; i < len; i++) d[i] = nr() * 2 - 1;
    return b;
  }

  // 엔진(v0.9.88 강화 — 소유자: 「사운드이팩트를 더 강화」): 톱니·삼각파 위에 **저음 몸통(sub)** 과 **배기 노이즈**를 얹는다.
  // 파일은 여전히 0개다. 층이 셋이 되면 같은 회전수라도 「무게」가 실린다.
  function buildEngine() {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'triangle';
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 2;
    var g = ctx.createGain(); g.gain.value = 0.0;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
    o1.start(); o2.start();
    var sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 45;   // 저음 몸통(가슴을 치는 쪽)
    var sg = ctx.createGain(); sg.gain.value = 0; sub.connect(sg); sg.connect(master); sub.start();
    var ex = ctx.createBufferSource(); ex.buffer = noiseBuffer(2); ex.loop = true;   // 배기 — 회전수·가속에 따라 거칠어진다
    var ef = ctx.createBiquadFilter(); ef.type = 'bandpass'; ef.frequency.value = 220; ef.Q.value = 0.9;
    var eg = ctx.createGain(); eg.gain.value = 0; ex.connect(ef); ef.connect(eg); eg.connect(master); ex.start();
    engine = { o1: o1, o2: o2, f: f, g: g, sub: sub, sg: sg, ef: ef, eg: eg };
  }
  // 🔥 터보(비스트 모드 전용): 스풀 휘파람 + 바람 노이즈. 켜져 있는 동안만 소리가 난다.
  var turbo = null, beastOn = false;
  function buildTurbo() {
    var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 700;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 7;
    var g = ctx.createGain(); g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(master); o.start();
    var n = ctx.createBufferSource(); n.buffer = noiseBuffer(2); n.loop = true;
    var nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 1100;
    var ng = ctx.createGain(); ng.gain.value = 0;
    n.connect(nf); nf.connect(ng); ng.connect(master); n.start();
    turbo = { o: o, g: g, f: f, ng: ng };
  }
  function buildSkid() {
    // 소리는 js/skid.js 가 숫자로 빚는다. 첫 터치에 버벅이지 않게 조금 뒤에 만든다
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5200; f.Q.value = 0.5;
    var g = ctx.createGain(); g.gain.value = 0; f.connect(g); g.connect(master); skid = { g: g, f: f, src: null };
    if (!TG.skidSound) return; setTimeout(skidBuf, 60); setTimeout(function () { try { var s = ctx.createBufferSource(); s.buffer = wrap(TG.skidSound(24000, 1.7, { loop: true, seed: 19 })); s.loop = true; s.connect(f); s.start(); skid.src = s; } catch (e) { } }, 420);
  }
  function buildSiren() {
    var o = ctx.createOscillator(); o.type = 'square';
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    var g = ctx.createGain(); g.gain.value = 0;
    o.frequency.value = 700;
    o.connect(f); f.connect(g); g.connect(master); o.start();
    siren = { o: o, g: g, phase: 0 };
  }

  // 파워트레인: 'ice'(내연기관: 6단 변속, 회전수에 따른 엔진음·변속 시 회전수 낙차) / 'ev'(전기차: 인버터 고음 휘파람 + 저속 보행자 경고음 AVAS + 회생제동 허밍)
  var powertrain = 'ice', gear = 1, shiftT = 0, rpmSm = 0.2, ev = null;
  var SHIFT_KMH = [0, 18, 36, 58, 82, 112, 200];   // 단수별 상한 속도
  function buildEV() {
    var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 200;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 400;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.2;
    var g = ctx.createGain(); g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start();
    var a1 = ctx.createOscillator(); a1.type = 'sine'; a1.frequency.value = 330;   // AVAS 2음 패드
    var a2 = ctx.createOscillator(); a2.type = 'sine'; a2.frequency.value = 415;
    var ag = ctx.createGain(); ag.gain.value = 0;
    a1.connect(ag); a2.connect(ag); ag.connect(master); a1.start(); a2.start();
    ev = { o: o, o2: o2, f: f, g: g, ag: ag, a1: a1, a2: a2, t: 0 };
  }
  function setPowertrain(kind) { powertrain = kind === 'ev' ? 'ev' : 'ice'; gear = 1; rpmSm = 0.2; }
  // 매 프레임: speedNorm 0..1(최고속 대비), throttle 0..1, skidLevel 0..1, kmh, decel(감속 중이면 true)
  function update(dt, speedNorm, throttle, skidLevel, kmh, decel, roughN) {
    if (!ready) return;
    // Web Audio 는 non-finite 값을 받으면 예외를 던져 그 프레임을 죽인다 — 들어오는 값을 먼저 막는다.
    function fin(v, d) { return (typeof v === 'number' && isFinite(v)) ? v : d; }
    dt = fin(dt, 0.016); speedNorm = TG.clamp(fin(speedNorm, 0), 0, 1); throttle = TG.clamp(fin(throttle, 0), 0, 1);
    skidLevel = TG.clamp(fin(skidLevel, 0), 0, 3); kmh = TG.clamp(fin(kmh, 0), 0, 400);
    var now = ctx.currentTime;
    if (powertrain === 'ice') {
      // 변속: 상한을 넘으면 올리고(회전수 낙차), 아래 단 하한의 70% 아래면 내린다
      if (kmh > SHIFT_KMH[gear] && gear < 6) { gear++; shiftT = 0.18; }
      else if (gear > 1 && kmh < SHIFT_KMH[gear - 1] * 0.7) { gear--; }
      var lo = SHIFT_KMH[gear - 1], hi = SHIFT_KMH[gear];
      var rpmT = 0.18 + 0.72 * TG.clamp((kmh - lo) / Math.max(1, hi - lo), 0, 1);
      if (throttle > 0.1 && kmh < 3) rpmT = 0.45;        // 출발 시 회전수 올림
      if (shiftT > 0) { shiftT -= dt; rpmT *= 0.55; }    // 변속 순간 회전수 낙차
      rpmSm += (rpmT - rpmSm) * Math.min(1, dt * 6);
      var base = 45 + rpmSm * 170;
      engine.o1.frequency.setTargetAtTime(base, now, 0.04);
      engine.o2.frequency.setTargetAtTime(base * 1.5, now, 0.04);
      engine.f.frequency.setTargetAtTime(260 + rpmSm * 1100 + throttle * 500, now, 0.06);
      engine.g.gain.setTargetAtTime((shiftT > 0 ? 0.025 : 0.04) + rpmSm * 0.06 + throttle * 0.035, now, 0.08);
      if (engine.sub) {   // 저음 몸통 — 회전수의 반옥타브, 가속할수록 두꺼워진다
        engine.sub.frequency.setTargetAtTime(base * 0.5, now, 0.05);
        engine.sg.gain.setTargetAtTime(0.012 + rpmSm * 0.05 + throttle * 0.03 + (beastOn ? 0.03 : 0), now, 0.1);
      }
      if (engine.eg) {    // 배기 — 밟으면 거칠게, 놓으면 사그라든다
        engine.ef.frequency.setTargetAtTime(160 + rpmSm * 420 + (beastOn ? 260 : 0), now, 0.08);
        engine.eg.gain.setTargetAtTime(0.006 + throttle * (0.03 + rpmSm * 0.05) + (beastOn ? 0.03 : 0), now, 0.12);
      }
      if (ev) { ev.g.gain.setTargetAtTime(0, now, 0.1); ev.ag.gain.setTargetAtTime(0, now, 0.1); }
    } else {
      if (!ev) buildEV();
      engine.g.gain.setTargetAtTime(0, now, 0.1);
      var whine = 120 + kmh * 16;                        // 인버터 휘파람: 속도에 비례
      ev.o.frequency.setTargetAtTime(whine, now, 0.05); ev.o2.frequency.setTargetAtTime(whine * 2.01, now, 0.05);
      ev.f.frequency.setTargetAtTime(400 + kmh * 30, now, 0.1);
      var load = throttle * 0.8 + (decel ? 0.5 : 0) + speedNorm * 0.3;
      ev.g.gain.setTargetAtTime(kmh > 1 ? 0.008 + load * 0.022 : 0, now, 0.1);
      // AVAS: 25km/h 이하에서 천천히 물결치는 2음 패드(전기차 저속 경고음)
      ev.t += dt;
      var avas = kmh > 0.5 && kmh < 25 ? (0.012 + 0.008 * Math.sin(ev.t * 3)) * (1 - kmh / 25) : 0;
      ev.ag.gain.setTargetAtTime(avas, now, 0.15);
      ev.a1.frequency.setTargetAtTime(330 + kmh * 4, now, 0.2); ev.a2.frequency.setTargetAtTime(415 + kmh * 5, now, 0.2);
    }
    skid.g.gain.setTargetAtTime(skidLevel > 0 ? 0.02 + Math.min(1, skidLevel) * 0.17 : 0, ctx.currentTime, 0.05);
    if (wind) { wind.g.gain.setTargetAtTime(speedNorm * speedNorm * 0.09, ctx.currentTime, 0.2); wind.f.frequency.setTargetAtTime(300 + speedNorm * 900, ctx.currentTime, 0.2); }
    if (road) {   // 🛞 노면 소음 — 속도에 비례(정지하면 0), 비포장은 더 크고 거칠다
      var rough = TG.clamp(roughN || 0, 0, 1), rl = kmh > 1 ? Math.min(1, kmh / 90) : 0;
      road.g.gain.setTargetAtTime(rl * (0.02 + rough * 0.06), ctx.currentTime, 0.12);
      road.f.frequency.setTargetAtTime(180 + rl * 260 + rough * 700, ctx.currentTime, 0.2);
    }
    skid.f.frequency.setTargetAtTime(2600 + Math.min(1, skidLevel) * 3600, ctx.currentTime, 0.1); if (skid.src) skid.src.playbackRate.setTargetAtTime(0.84 + Math.min(1, speedNorm) * 0.16 + Math.min(1, skidLevel) * 0.08, ctx.currentTime, 0.12);
    if (turbo) {   // 🔥 터보 스풀 — 회전수·속도에 따라 휘파람이 올라간다(비스트 모드에서만 들린다)
      turbo.o.frequency.setTargetAtTime(420 + rpmSm * 2400 + kmh * 7, now, 0.08);
      turbo.g.gain.setTargetAtTime(beastOn ? 0.018 + throttle * 0.03 : 0, now, 0.15);
      turbo.ng.gain.setTargetAtTime(beastOn ? 0.012 + speedNorm * 0.05 : 0, now, 0.2);
    }
    if (sirenOn) {
      siren.phase += dt;
      // 웨일(0.7초 상승·하강) / **옐프**(0.18초 빠른 반복 — 실제 순찰차가 교차로·근접에서 바꾸는 소리).
      if (sirenMode === 'yelp') {
        var ty = siren.phase % 0.36, ky = ty < 0.18 ? ty / 0.18 : 1 - (ty - 0.18) / 0.18;
        siren.o.frequency.setTargetAtTime(760 + ky * 640, ctx.currentTime, 0.008);
      } else {
        var t = siren.phase % 1.4;
        var k = t < 0.7 ? t / 0.7 : 1 - (t - 0.7) / 0.7;
        siren.o.frequency.setTargetAtTime(600 + k * 700, ctx.currentTime, 0.02);
      }
    }
  }
  function setSiren(on, mode) {
    sirenOn = on;
    if (mode) sirenMode = mode === 'yelp' ? 'yelp' : 'wail';
    if (!ready) return;
    siren.g.gain.setTargetAtTime(on ? (sirenMode === 'yelp' ? 0.085 : 0.07) : 0, ctx.currentTime, 0.05);
  }
  function sirenTone(mode) { sirenMode = mode === 'yelp' ? 'yelp' : 'wail'; if (ready && sirenOn) siren.g.gain.setTargetAtTime(sirenMode === 'yelp' ? 0.085 : 0.07, ctx.currentTime, 0.05); }
  // 🔥 비스트 모드(v0.9.88) — 터보 스풀이 돌고 배기가 굵어진다. 켤 때 한 방, 끌 때 블로오프.
  function beast(on) {
    if (!ready) return false;
    if (!turbo) buildTurbo();
    beastOn = !!on;
    var t0 = ctx.currentTime;
    if (on) {
      tone(80, t0, 0.02, 0.55, 'sawtooth', 0.26, 320);        // 낮은 곳에서 솟구치는 포효
      tone(320, t0 + 0.02, 0.01, 0.5, 'square', 0.08, 1400);  // 터보 스풀 업
      noiseHit(t0, 0.55, 0.2, 1100, 0.7);
    } else blowOff();
    return beastOn;
  }
  function blowOff() { if (!ready) return; var t0 = ctx.currentTime; noiseHit(t0, 0.2, 0.18, 3200, 1.1); tone(1400, t0, 0.004, 0.14, 'triangle', 0.06, 420); }
  // 옆을 스쳐 지나가는 차 — 다가왔다 멀어지는 도플러(좌/우로 흐른다)
  function passBy(strength, side) {
    if (!ready) return;
    var t0 = ctx.currentTime, v = TG.clamp(strength || 0.5, 0, 1), pan = panner(TG.clamp(side || 0, -1, 1));
    var s = ctx.createBufferSource(); s.buffer = noiseBuf || (noiseBuf = noiseBuffer(1));
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
    f.frequency.setValueAtTime(1500 + v * 900, t0); f.frequency.exponentialRampToValueAtTime(320, t0 + 0.42);
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.06 + v * 0.16, t0 + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
    s.connect(f); f.connect(g); g.connect(pan); pan.connect(master); s.start(t0); s.stop(t0 + 0.5);
  }

  function blip(freq, dur, type, vol) {
    if (!ready) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.value = vol || 0.25;
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur);
  }
  // ---------- 효과음 팩(전부 합성) ----------
  function env(node, t0, a, d, peak) { node.gain.setValueAtTime(0.0001, t0); node.gain.exponentialRampToValueAtTime(peak, t0 + a); node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  function tone(freq, t0, a, d, type, vol, slide) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + a + d); env(g, t0, a, d, vol); o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + a + d + 0.02); }
  function noiseHit(t0, dur, vol, fc, q) { var s = ctx.createBufferSource(); s.buffer = noiseBuf || (noiseBuf = noiseBuffer(1.0)); var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = q || 1; var g = ctx.createGain(); env(g, t0, 0.005, dur, vol); s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + 0.05); }
  var noiseBuf = null, stepL = false;
  // 발소리: 걷기(부드러운 두드림) / 달리기(빠르고 큼). 왼발·오른발 음색을 살짝 다르게
  function footstep(run, surface) { if (!ready) return; stepL = !stepL; var t0 = ctx.currentTime, fc = surface === 'road' ? 900 : 1400; noiseHit(t0, run ? 0.09 : 0.07, run ? 0.16 : 0.09, fc + (stepL ? 0 : 250), 1.2); tone(stepL ? 95 : 110, t0, 0.004, 0.06, 'sine', run ? 0.12 : 0.06); }
  // 방향지시등 릴레이 「딱·딱」
  function tick(on) { if (!ready) return; var t0 = ctx.currentTime; noiseHit(t0, 0.025, on ? 0.12 : 0.08, on ? 2400 : 1600, 3); }
  // 횡단보도 음향신호기: 남북 = 뻐꾸기(두 음), 동서 = 귀뚜라미(짧은 떨림). 실제 한국 신호기 규격을 흉내 낸 합성음
  function crossSignal(kind) {
    if (!ready) return; var t0 = ctx.currentTime;
    if (kind === 'cuckoo') { tone(1046, t0, 0.01, 0.16, 'sine', 0.16); tone(830, t0 + 0.2, 0.01, 0.2, 'sine', 0.15); }
    else { for (var i = 0; i < 6; i++) tone(2400 + (i % 2) * 300, t0 + i * 0.045, 0.004, 0.03, 'square', 0.05); }
  }
  // 별·정답 팡파르(아르페지오) — 별 개수만큼 길어진다
  function jingle(n) { if (!ready) return; var t0 = ctx.currentTime, notes = [523, 659, 784, 1046, 1318]; for (var i = 0; i < Math.min(5, 2 + (n || 1)); i++) { tone(notes[i], t0 + i * 0.09, 0.01, 0.35, 'triangle', 0.16); tone(notes[i] * 2, t0 + i * 0.09, 0.01, 0.18, 'sine', 0.05); } }
  // 점수 팝 · 메뉴 전환 휙 · 경적 · 카메라 셔터(위반 포착)
  function pop() { if (!ready) return; var t0 = ctx.currentTime; tone(880, t0, 0.005, 0.09, 'triangle', 0.14, 1320); }
  function whoosh() { if (!ready) return; noiseHit(ctx.currentTime, 0.22, 0.12, 1200, 0.6); }
  // 🚗💨 **한 번의 급제동 소리** — 「아찔했던 순간」을 보여 줄 때만 쓴다(영아 교실 🎮 해보기).
  // 평소 교실에서는 경적·급제동 소리를 아예 끈다(traffic.quiet) — 아이에게 겁을 주지 않기 위해서다.
  function skidSoft() {
    if (!ready) return;
    var t0 = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noiseBuffer(0.9);
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 1.4;
    var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.8);
    f.frequency.setValueAtTime(1700, t0); f.frequency.exponentialRampToValueAtTime(700, t0 + 0.7);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + 0.85);
  }
  // 🛞 진짜 같은 끼익(js/skid.js). sec = 차가 설 때까지 걸리는 시간 — 소리의 끝(높이가 내려가며 멈춤)이 차가 서는 때와 맞는다
  var skidB = null; function wrap(a) { var b = ctx.createBuffer(1, a.length, 24000); b.getChannelData(0).set(a); return b; }
  function skidBuf() { if (!skidB && TG.skidSound && ctx) try { skidB = wrap(TG.skidSound(24000, 2.4)); } catch (e) { } return skidB; }
  function skidBurst(sec, vol) {
    if (!ready) return; var b = skidBuf(); if (!b) return skidSoft(); sec = TG.clamp(+sec || 1.25, 0.5, 6); var L = Math.min(2.4, sec), t0 = ctx.currentTime + (sec - L), s = ctx.createBufferSource(), g = ctx.createGain(), v = 0.80 * (vol || 1);
    s.buffer = b; s.playbackRate.value = 1; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.05); s.connect(g); g.connect(master); s.start(t0, 2.4 - L); s.stop(t0 + L + 0.6);
  }

  function horn(long) { if (!ready) return; var t0 = ctx.currentTime, d = long ? 0.5 : 0.18; tone(440, t0, 0.02, d, 'sawtooth', 0.09); tone(554, t0, 0.02, d, 'square', 0.06); }
  function shutter() { if (!ready) return; var t0 = ctx.currentTime; noiseHit(t0, 0.03, 0.2, 3000, 2); noiseHit(t0 + 0.05, 0.05, 0.14, 1800, 2); }
  // 비 소리(필터 노이즈 루프) — 날씨가 비일 때만
  var rainNode = null;
  function rain(on) {
    if (!ready) return;
    if (on && !rainNode) { var s = ctx.createBufferSource(); s.buffer = noiseBuffer(3.0); s.loop = true; var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 1800; var g = ctx.createGain(); g.gain.value = 0.0001; s.connect(f); f.connect(g); g.connect(master); s.start(); g.gain.setTargetAtTime(0.07, ctx.currentTime, 1.2); rainNode = { s: s, g: g }; }
    else if (!on && rainNode) { var rn = rainNode; rainNode = null; rn.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.8); setTimeout(function () { try { rn.s.stop(); } catch (e) {} }, 2500); }
  }
  function thump(strength) {
    if (!ready) return;
    var src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.3);
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    var g = ctx.createGain(); g.gain.value = 0.4 * Math.min(1, strength);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    src.connect(f); f.connect(g); g.connect(master); src.start();
    blip(60, 0.25, 'sine', 0.5 * Math.min(1, strength));
  }
  // 무전 스퀄치: 짧은 노이즈 버스트 + 클릭 — 무전(📡)과 앰프(📢)를 소리로도 구분한다
  function squelch() {
    if (!ensure()) return;
    var now = ctx.currentTime, src = ctx.createBufferSource(); src.buffer = noiseBuffer(0.22);
    var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1750; bp.Q.value = 1.6;
    var g2 = ctx.createGain(); g2.gain.setValueAtTime(0.0001, now); g2.gain.exponentialRampToValueAtTime(0.16, now + 0.012); g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    src.connect(bp); bp.connect(g2); g2.connect(master); src.start(now); src.stop(now + 0.2);
    blip(1320, 0.05, 'square', 0.05);
  }
  function ui() { blip(880, 0.06, 'square', 0.08); }
  function bell() { blip(1480, 0.12, 'triangle', 0.09); }   // 철길건널목 경보종
  // ---- 👶 영아 교통안전교실 효과음(4세) ----
  // 파일은 여전히 0개다. 아이들이 좋아하는 소리는 **맑고 짧고 통통 튀는** 소리다 — 무서운 소리는 쓰지 않는다.
  function totIce() {   // 🧊 얼음! — 위에서 아래로 미끄러지며 「얼어붙는」 소리
    if (!ready) return; var t0 = ctx.currentTime;
    tone(1320, t0, 0.005, 0.28, 'triangle', 0.13, 330);
    noiseHit(t0 + 0.02, 0.20, 0.05, 2600, 6);
  }
  function totGo() {    // 🚶 땡! — 통통 튀어 오르는 두 음
    if (!ready) return; var t0 = ctx.currentTime;
    tone(523, t0, 0.005, 0.12, 'triangle', 0.14, 784);
    tone(784, t0 + 0.11, 0.005, 0.16, 'triangle', 0.13, 1046);
  }
  function totDing() {  // ✨ 잘했어요 — 맑은 종 두 번
    if (!ready) return; var t0 = ctx.currentTime;
    tone(1568, t0, 0.004, 0.30, 'sine', 0.11); tone(2093, t0 + 0.10, 0.004, 0.34, 'sine', 0.08);
  }
  function totBoing() { // 😀 장난스런 통통(손 들기·조끼 갈아입기)
    if (!ready) return; var t0 = ctx.currentTime;
    tone(392, t0, 0.005, 0.10, 'triangle', 0.13, 880); tone(880, t0 + 0.09, 0.005, 0.12, 'triangle', 0.10, 523);
  }
  function totClap(n) { // 👏 박수 — 노이즈 짧게 여러 번(사람 박수처럼 살짝 어긋나게)
    if (!ready) return; var t0 = ctx.currentTime, k = n || 8;
    for (var i = 0; i < k; i++) { var t = t0 + i * 0.085 + (i % 3) * 0.012; noiseHit(t, 0.06, 0.09, 1800 + (i % 4) * 260, 1.2); }
  }
  function totFanfare() {   // 🎉 마무리 팡파르(짧게)
    if (!ready) return; var t0 = ctx.currentTime, seq = [523, 659, 784, 1046];
    for (var i = 0; i < seq.length; i++) { tone(seq[i], t0 + i * 0.12, 0.008, 0.28, 'triangle', 0.15); tone(seq[i] * 2, t0 + i * 0.12, 0.008, 0.16, 'sine', 0.05); }
    totClap(10);
  }
  function totCar() {   // 🚗 차가 스르르 멈추는 소리(무섭지 않게 — 경적은 쓰지 않는다)
    if (!ready) return; var t0 = ctx.currentTime;
    noiseHit(t0, 0.5, 0.05, 420, 0.7); tone(180, t0, 0.02, 0.45, 'sine', 0.05, 90);
  }
  function totBelt() {  // 🔒 딸깍 — 안전벨트
    if (!ready) return; var t0 = ctx.currentTime;
    noiseHit(t0, 0.05, 0.10, 3200, 3); tone(1046, t0 + 0.03, 0.004, 0.10, 'square', 0.06);
  }
  function good() { blip(660, 0.12, 'triangle', 0.2); setTimeout(function () { blip(990, 0.18, 'triangle', 0.2); }, 110); }
  function bad() { blip(220, 0.25, 'sawtooth', 0.18); }
  function alert() { blip(1200, 0.1, 'square', 0.12); setTimeout(function () { blip(1200, 0.1, 'square', 0.12); }, 140); }


  // ---------- 인트로 테마 · 타이틀 테마(합성, 오디오 파일 0개) ----------
  // 소유자 요청: 「인트로 화면에서 웅장한 사운드」.
  // 웅장함은 ① 넓은 공간감(리버브) ② 저음 드론 + 팀파니 ③ 금관 모티프 ④ 합창 패드 ⑤ 마지막 대타격에서 나온다.
  // 리버브는 컨볼루션(무거움) 대신 딜레이 3개를 되먹인 콤 필터 홀 — 폰에서도 가볍다.
  var rv = null;
  function reverb() {
    if (rv) return rv;
    var input = ctx.createGain(), out = ctx.createGain(); out.gain.value = 0.42;
    [[0.031, 0.66], [0.047, 0.62], [0.067, 0.58], [0.089, 0.54]].forEach(function (t) {
      var d = ctx.createDelay(1.0); d.delayTime.value = t[0];
      var fb = ctx.createGain(); fb.gain.value = t[1];
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      input.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);
    });
    out.connect(master); rv = input;
    return rv;
  }
  function panner(v) {   // 스테레오 폭(지원하지 않는 브라우저는 그냥 게인)
    if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = v; return p; }
    return ctx.createGain();
  }
  var theme = null;
  // offset: 인트로가 이미 몇 초 지났는지(사용자 터치로 오디오가 늦게 풀리면 그 시점부터 이어서 연주).
  function introTheme(offset) {
    if (!ensure()) return false;
    if (ctx.state !== 'running') return false;
    stopIntro(0); stopTitleTheme(0);
    var now = ctx.currentTime, t0 = now - (offset || 0), nodes = [];
    // 버스: 컴프레서를 거쳐 마스터로(합주가 뭉쳐서 크게 들린다) + 리버브 센드
    var bus = ctx.createGain(); bus.gain.value = 1.0;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3.2; comp.attack.value = 0.006; comp.release.value = 0.22;
    var send = ctx.createGain(); send.gain.value = 0.5;
    bus.connect(comp); comp.connect(master); bus.connect(send); send.connect(reverb());
    theme = { bus: bus, nodes: nodes };
    function T(t) { return Math.max(now, t0 + t); }
    function osc(type, freq, det) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; if (det) o.detune.value = det; nodes.push(o); return o; }
    var N = { D1: 36.71, D2: 73.42, A2: 110, Bb2: 116.54, D3: 146.83, F3: 174.61, Fs3: 185, G3: 196, A3: 220, Bb3: 233.08, C4: 261.63, Cs4: 277.18, D4: 293.66,
              Fs4: 369.99, A4: 440, D5: 587.33, Fs5: 739.99, A5: 880, D6: 1174.66 };
    // 1) 저음 드론(끝까지) — 웅장함의 바닥
    var dg = ctx.createGain(); dg.gain.setValueAtTime(0, T(0)); dg.gain.linearRampToValueAtTime(0.22, T(3)); dg.gain.setValueAtTime(0.22, T(10.3)); dg.gain.linearRampToValueAtTime(0.34, T(10.5)); dg.gain.setValueAtTime(0.34, T(13.2)); dg.gain.linearRampToValueAtTime(0, T(14.4)); dg.connect(bus);
    [N.D1, N.D2].forEach(function (f, i) { var o = osc('sine', f); var g = ctx.createGain(); g.gain.value = i ? 0.5 : 1; o.connect(g); g.connect(dg); o.start(T(0)); o.stop(T(14.6)); });
    // 2) 금관 패드: Dm → Bb → A → D(장조, 타이틀). 톱니 2겹을 좌우로 벌려 폭을 만든다
    var chords = [
      { at: 0.4, to: 4.4, n: [N.D2, N.D3, N.F3, N.A3], v: 0.10 },
      { at: 4.4, to: 8.4, n: [N.Bb2, N.D3, N.F3, N.Bb3], v: 0.13 },
      { at: 8.4, to: 10.4, n: [N.A2, N.Cs4, N.A3, N.G3], v: 0.16 },
      { at: 10.4, to: 14.2, n: [N.D2, N.D3, N.Fs3, N.A3, N.D4], v: 0.26 },
    ];
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(320, T(0)); lp.frequency.linearRampToValueAtTime(900, T(8.4)); lp.frequency.linearRampToValueAtTime(2800, T(10.5)); lp.frequency.setValueAtTime(2800, T(13)); lp.frequency.linearRampToValueAtTime(600, T(14.2));
    lp.connect(bus);
    chords.forEach(function (c) {
      if (t0 + c.to < now) return;
      var g = ctx.createGain(); g.gain.setValueAtTime(0, T(c.at)); g.gain.linearRampToValueAtTime(c.v, T(c.at + 0.9)); g.gain.setValueAtTime(c.v, T(c.to - 0.3)); g.gain.linearRampToValueAtTime(0, T(c.to + 0.15)); g.connect(lp);
      c.n.forEach(function (f) { [-8, 7].forEach(function (d, k) { var o = osc('sawtooth', f, d), p = panner(k ? 0.55 : -0.55); o.connect(p); p.connect(g); o.start(T(c.at)); o.stop(T(c.to + 0.2)); }); });
    });
    // 3) 금관 모티프(호른) — 4음: D–A–D–F♯. 3초에 낮게 한 번, 10.5초에 옥타브 위로 화음까지
    function brass(at, dur, freq, vol, pan) {
      if (t0 + at + dur < now) return;
      var g = ctx.createGain(), f = ctx.createBiquadFilter(), p = panner(pan || 0);
      f.type = 'lowpass'; f.Q.value = 1.6;
      f.frequency.setValueAtTime(500, T(at)); f.frequency.linearRampToValueAtTime(freq * 6 + 900, T(at + 0.09)); f.frequency.linearRampToValueAtTime(freq * 3 + 500, T(at + dur));
      g.gain.setValueAtTime(0.0001, T(at)); g.gain.linearRampToValueAtTime(vol, T(at + 0.07)); g.gain.setValueAtTime(vol, T(at + dur - 0.12)); g.gain.linearRampToValueAtTime(0.0001, T(at + dur + 0.06));
      [0, -6, 6].forEach(function (d, k) { var o = osc(k === 2 ? 'square' : 'sawtooth', freq, d), sg = ctx.createGain(); sg.gain.value = k === 2 ? 0.25 : 0.6; o.connect(sg); sg.connect(f); o.start(T(at)); o.stop(T(at + dur + 0.1)); });
      f.connect(g); g.connect(p); p.connect(bus);
    }
    var MOTIF = [[0, 0.55, N.D3], [0.6, 0.55, N.A3], [1.2, 0.5, N.D4], [1.75, 1.1, N.Fs4]];
    MOTIF.forEach(function (m) { brass(3.0 + m[0], m[1], m[2], 0.075, -0.2); });                       // 낮게 예고
    MOTIF.forEach(function (m) { brass(10.55 + m[0] * 1.05, m[1] * 1.1, m[2] * 2, 0.135, 0); });        // 타이틀에서 본 주제
    MOTIF.forEach(function (m) { brass(10.55 + m[0] * 1.05, m[1] * 1.1, m[2] * 2 * 1.5, 0.055, 0.45); }); // 5도 화음
    brass(12.7, 1.4, N.D5, 0.11, 0.15); brass(12.7, 1.4, N.Fs5, 0.05, -0.35);                           // 마지막 지속음
    // 4) 합창 패드(사인 스택 + 느린 떨림) — 8.4초부터, 대타격에서 활짝
    if (t0 + 14 > now) {
      var chg = ctx.createGain(); chg.gain.setValueAtTime(0, T(8.4)); chg.gain.linearRampToValueAtTime(0.05, T(10.3)); chg.gain.linearRampToValueAtTime(0.14, T(10.7)); chg.gain.setValueAtTime(0.14, T(13.2)); chg.gain.linearRampToValueAtTime(0, T(14.3)); chg.connect(bus);
      var trem = osc('sine', 4.6), tg = ctx.createGain(); tg.gain.value = 0.14; trem.connect(tg); tg.connect(chg.gain); trem.start(T(8.4)); trem.stop(T(14.4));
      [N.D4, N.Fs4, N.A4, N.D5].forEach(function (f, k) { [-5, 5].forEach(function (d, j) { var o = osc('sine', f, d), p = panner(j ? 0.4 : -0.4), g2 = ctx.createGain(); g2.gain.value = 0.5 - k * 0.08; o.connect(g2); g2.connect(p); p.connect(chg); o.start(T(8.4)); o.stop(T(14.4)); }); });
    }
    // 5) 팀파니·타이코(저음 사인 피치 하강 + 짧은 노이즈)
    function drum(at, vol, f) {
      if (t0 + at + 1.2 < now) return;
      var o = osc('sine', f || 110); var g = ctx.createGain();
      o.frequency.setValueAtTime(f || 110, T(at)); o.frequency.exponentialRampToValueAtTime(42, T(at + 0.35));
      g.gain.setValueAtTime(0.0001, T(at)); g.gain.exponentialRampToValueAtTime(vol, T(at + 0.012)); g.gain.exponentialRampToValueAtTime(0.0001, T(at + 1.1));
      o.connect(g); g.connect(bus); o.start(T(at)); o.stop(T(at + 1.2));
      var nb = ctx.createBufferSource(); nb.buffer = noiseBuffer(0.3); var nf = ctx.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 500; var ng = ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.5, T(at)); ng.gain.exponentialRampToValueAtTime(0.0001, T(at + 0.25)); nb.connect(nf); nf.connect(ng); ng.connect(bus); nb.start(T(at)); nodes.push(nb);
    }
    drum(0.6, 0.5); drum(2.6, 0.35);
    drum(4.4, 0.55); drum(5.0, 0.22, 96); drum(6.6, 0.4); drum(7.2, 0.2, 96);   // 타이코 2연타
    drum(8.4, 0.6);
    for (var i = 0; i < 8; i++) drum(9.2 + i * 0.15, 0.22 + i * 0.03, 90);      // 타이틀 직전 롤
    drum(10.4, 1.0, 140); drum(10.4, 0.7, 62); drum(11.4, 0.45); drum(12.4, 0.5, 120); drum(13.2, 0.3);
    // 6) 라이저(대역필터 노이즈, 8.4→10.4 상승) + 심벌(10.4) + 반짝임 아르페지오
    if (t0 + 10.4 > now) {
      var rs = ctx.createBufferSource(); rs.buffer = noiseBuffer(2.2); var rf = ctx.createBiquadFilter(); rf.type = 'bandpass'; rf.Q.value = 3; var rg = ctx.createGain();
      rf.frequency.setValueAtTime(200, T(8.4)); rf.frequency.exponentialRampToValueAtTime(4000, T(10.4));
      rg.gain.setValueAtTime(0.0001, T(8.4)); rg.gain.exponentialRampToValueAtTime(0.28, T(10.35)); rg.gain.setValueAtTime(0, T(10.4));
      rs.connect(rf); rf.connect(rg); rg.connect(bus); rs.start(T(8.4)); rs.stop(T(10.45)); nodes.push(rs);
    }
    if (t0 + 12.5 > now) {
      var cs = ctx.createBufferSource(); cs.buffer = noiseBuffer(2.5); var cf = ctx.createBiquadFilter(); cf.type = 'highpass'; cf.frequency.value = 5000; var cg = ctx.createGain();
      cg.gain.setValueAtTime(0.0001, T(10.4)); cg.gain.exponentialRampToValueAtTime(0.35, T(10.41)); cg.gain.exponentialRampToValueAtTime(0.0001, T(12.6));
      cs.connect(cf); cf.connect(cg); cg.connect(bus); cs.start(T(10.4)); cs.stop(T(12.7)); nodes.push(cs);
      [N.D5, N.Fs5, N.A5, N.D6, N.A5, N.D6].forEach(function (f, k) {
        var at = 10.5 + k * 0.16, o = osc('triangle', f), g = ctx.createGain(), p = panner(k % 2 ? 0.5 : -0.5);
        g.gain.setValueAtTime(0.0001, T(at)); g.gain.exponentialRampToValueAtTime(0.12, T(at + 0.02)); g.gain.exponentialRampToValueAtTime(0.0001, T(at + 1.4));
        o.connect(g); g.connect(p); p.connect(bus); o.start(T(at)); o.stop(T(at + 1.5));
      });
    }
    return true;
  }
  function stopIntro(fade) {
    if (!theme) return;
    var th = theme; theme = null; var f = fade === undefined ? 0.7 : fade, now = ctx.currentTime;
    th.bus.gain.setValueAtTime(th.bus.gain.value, now); th.bus.gain.linearRampToValueAtTime(0, now + f + 0.001);
    setTimeout(function () { th.nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { th.bus.disconnect(); } catch (e) { } }, (f + 0.05) * 1000);
  }
  // 타이틀 화면 테마: 인트로 주제를 조용히 되짚는 16초 루프(드론 + 아르페지오 + 두 마디마다 팀파니 한 번).
  // 타이틀이 무음이면 게임이 꺼진 것처럼 보인다 — 출동을 누르면 멈춘다.
  // ---------- 추격 음악(합성) ----------
  // 소유자 「니드포 스피드 느낌 … 재미를 줄 때는 확실하게」. 추격 중에만 흐르고, 대상과의 거리로 긴장도가 바뀐다.
  // 구성: 저음 펄스(4분) + 16분 하이햇(노이즈) + 두 화음 오스티나토 + 사이렌풍 스탭. 파일 0개.
  var chase = null;
  function chaseTheme() {
    if (!ensure() || ctx.state !== 'running' || chase) return false;
    var bus = ctx.createGain(); bus.gain.value = 0.0001;
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
    var send = ctx.createGain(); send.gain.value = 0.28;
    bus.connect(comp); comp.connect(master); bus.connect(send); send.connect(reverb());
    bus.gain.linearRampToValueAtTime(0.62, ctx.currentTime + 1.2);
    dutyMute(true);   // 🎵 두 곡이 겹치지 않게 — 추격 음악이 도는 동안 근무 스코어는 숨는다
    chase = { bus: bus, nodes: [], timer: null, k: 0, tension: 0 };
    var BPM = 132, beat = 60 / BPM, N = { D1: 36.71, A1: 55, Bb1: 58.27, D2: 73.42, F2: 87.31, A2: 110, Bb2: 116.54, D3: 146.83, F3: 174.61 };
    // 저음 드론(계속) — 긴장도로 밝기가 바뀐다
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.9; lp.connect(bus);
    [N.D1, N.D2].forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = i ? 'sawtooth' : 'sine'; o.frequency.value = f;
      var g = ctx.createGain(); g.gain.value = i ? 0.10 : 0.22; o.connect(g); g.connect(lp); o.start(); chase.nodes.push(o);
    });
    chase.lp = lp;
    var base = ctx.currentTime + 0.05, step = 0;
    var CHORD = [[N.D2, N.F2, N.A2], [N.Bb1, N.D2, N.F2]];
    function tick() {
      if (!chase) return;
      var t = base + step * (beat / 4);                       // 16분음
      if (t < ctx.currentTime) { base = ctx.currentTime; t = base; }
      var s16 = step % 16, bar = Math.floor(step / 16) % 2;
      // 하이햇(16분) — 긴장도가 높으면 더 또렷하게
      var hs = ctx.createBufferSource(); hs.buffer = noiseBuffer(0.06);
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7200;
      var hg = ctx.createGain(); var hv = (s16 % 4 === 0 ? 0.05 : 0.026) * (0.6 + chase.tension * 0.7);
      hg.gain.setValueAtTime(hv, t); hg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      hs.connect(hp); hp.connect(hg); hg.connect(bus); hs.start(t); hs.stop(t + 0.07);
      // 킥(1·3박) + 스네어(2·4박 뒤)
      if (s16 % 8 === 0) {
        var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
        var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
      }
      if (s16 === 4 || s16 === 12) {
        var ns = ctx.createBufferSource(); ns.buffer = noiseBuffer(0.12);
        var nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.frequency.value = 1900; nb.Q.value = 0.8;
        var ng = ctx.createGain(); ng.gain.setValueAtTime(0.16, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        ns.connect(nb); nb.connect(ng); ng.connect(bus); ns.start(t); ns.stop(t + 0.16);
      }
      // 오스티나토: 8분마다 짧은 톱니 화음
      if (s16 % 2 === 0) {
        var ch = CHORD[bar], gg = ctx.createGain();
        gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.05 + chase.tension * 0.05, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        var f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 900 + chase.tension * 2600; f2.Q.value = 1.1;
        gg.connect(f2); f2.connect(bus);
        for (var ci = 0; ci < ch.length; ci++) { var oc = ctx.createOscillator(); oc.type = 'sawtooth'; oc.frequency.value = ch[ci] * 2; oc.detune.value = ci * 4 - 4; oc.connect(gg); oc.start(t); oc.stop(t + 0.2); }
      }
      step++;
      chase.timer = setTimeout(tick, (beat / 4) * 1000);
    }
    tick();
    return true;
  }
  // 긴장도 0~1: 대상과 가까울수록·속도가 높을수록 밝고 크게
  function chaseTension(v) {
    if (!chase) return;
    if (!isFinite(v)) return;                      // NaN 은 Math.min/max 로 걸러지지 않는다 — 넘기면 Web Audio 가 예외를 던진다
    chase.tension = Math.max(0, Math.min(1, v));
    if (chase.lp) chase.lp.frequency.setTargetAtTime(380 + chase.tension * 900, ctx.currentTime, 0.2);
    chase.bus.gain.setTargetAtTime(0.5 + chase.tension * 0.35, ctx.currentTime, 0.3);
  }
  function stopChaseTheme(fade) {
    dutyMute(false);
    if (!chase) return;
    var th = chase; chase = null; var f = fade === undefined ? 1.2 : fade, now = ctx.currentTime;
    if (th.timer) clearTimeout(th.timer);
    th.bus.gain.setValueAtTime(th.bus.gain.value, now); th.bus.gain.linearRampToValueAtTime(0, now + f + 0.001);
    setTimeout(function () { th.nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { th.bus.disconnect(); } catch (e) { } }, (f + 0.05) * 1000);
  }
  // 🎵 근무 스코어(v0.10.17) — 순찰 중 낮게 깔리다가 **일이 생기면 올라오는** 적응형 음악.
  //  ① 드론(늘)  ② 낮은 맥박(1초)  ③ 셰이커(긴장 0.35~)  ④ 두 음 오스티나토(긴장 0.6~)
  //  음량은 **말소리를 덮지 않게** 낮게 잡았다 — 말하는 동안에는 스스로 더 낮춘다(더킹). 전부 합성이고 오디오 파일은 0개다.
  var duty = null;
  function dutyScore() {
    if (!ensure() || ctx.state !== 'running' || duty) return false;
    var now = ctx.currentTime + 0.05, bus = ctx.createGain(); bus.gain.value = 0.0001;
    var send = ctx.createGain(); send.gain.value = 0.4;
    bus.connect(master); bus.connect(send); send.connect(reverb());
    bus.gain.linearRampToValueAtTime(0.26, now + 2.2);
    var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 460; lp.Q.value = 0.8; lp.connect(bus);
    duty = { bus: bus, lp: lp, nodes: [], timer: null, k: 0, tension: 0, duck: 1, muted: false };
    var N = { D1: 36.71, A1: 55, D2: 73.42, F2: 87.31, A2: 110, D3: 146.83 };
    [N.D1, N.D2, N.A1].forEach(function (f, i) {
      var o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f;
      var g = ctx.createGain(); g.gain.value = i === 0 ? 0.26 : i === 1 ? 0.13 : 0.05;
      o.connect(g); g.connect(lp); o.start(now); duty.nodes.push(o);
    });
    var STEP = 1.0, base = now + 0.4;
    function tick() {
      if (!duty) return;
      var t = base + duty.k * STEP; if (t < ctx.currentTime) { base = ctx.currentTime; t = base; }
      var T = duty.tension, k = duty.k;
      var d = ctx.createOscillator(); d.type = 'sine';
      d.frequency.setValueAtTime(92, t); d.frequency.exponentialRampToValueAtTime(46, t + 0.26);
      var dg = ctx.createGain(); dg.gain.setValueAtTime(0.0001, t);
      dg.gain.exponentialRampToValueAtTime(0.05 + T * 0.13, t + 0.014); dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      d.connect(dg); dg.connect(bus); d.start(t); d.stop(t + 0.75);
      if (T > 0.35) {
        [0, 0.5].forEach(function (off) {
          var hs = ctx.createBufferSource(); hs.buffer = noiseBuffer(0.05);
          var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6400;
          var hg = ctx.createGain(); var hv = (off ? 0.012 : 0.02) * (T - 0.2);
          hg.gain.setValueAtTime(hv, t + off); hg.gain.exponentialRampToValueAtTime(0.0001, t + off + 0.05);
          hs.connect(hp); hp.connect(hg); hg.connect(bus); hs.start(t + off); hs.stop(t + off + 0.07);
        });
      }
      if (T > 0.6) {
        var f2 = (k % 2) ? N.D3 : N.A2, o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f2;
        var g2 = ctx.createGain(), p2 = panner(k % 2 ? 0.3 : -0.3);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.exponentialRampToValueAtTime(0.03 + (T - 0.6) * 0.06, t + 0.04);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        o2.connect(g2); g2.connect(p2); p2.connect(bus); o2.start(t); o2.stop(t + 1.0);
      }
      duty.k++;
      duty.timer = setTimeout(tick, STEP * 1000);
    }
    tick();
    return true;
  }
  // 긴장도 0~1 — 사이렌·단속·출동·현장이 겹칠수록 올라간다. 말하는 동안에는 더킹한다.
  function dutyTension(v, ducking) {
    if (!duty || !isFinite(v)) return;
    duty.tension = Math.max(0, Math.min(1, v));
    duty.duck = ducking ? 0.45 : 1;
    if (duty.lp) duty.lp.frequency.setTargetAtTime(420 + duty.tension * 760, ctx.currentTime, 0.4);
    var g = duty.muted ? 0.0001 : (0.20 + duty.tension * 0.30) * duty.duck;
    duty.bus.gain.setTargetAtTime(g, ctx.currentTime, 0.45);
  }
  function dutyMute(on) {   // 추격 음악이 도는 동안에는 근무 스코어를 숨긴다(두 곡이 겹치면 소음이다)
    if (!duty) return;
    duty.muted = !!on;
    duty.bus.gain.setTargetAtTime(on ? 0.0001 : (0.20 + duty.tension * 0.30) * duty.duck, ctx.currentTime, on ? 0.35 : 0.8);
  }
  function stopDutyScore(fade) {
    if (!duty) return;
    var th = duty; duty = null; var f = fade === undefined ? 1.0 : fade, now = ctx.currentTime;
    if (th.timer) clearTimeout(th.timer);
    th.bus.gain.setValueAtTime(th.bus.gain.value, now); th.bus.gain.linearRampToValueAtTime(0, now + f + 0.001);
    setTimeout(function () { th.nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { th.bus.disconnect(); } catch (e) { } }, (f + 0.05) * 1000);
  }
  function dutyDebug() { return duty ? { on: true, g: +duty.bus.gain.value.toFixed(4), t: +duty.tension.toFixed(2), f: Math.round(duty.lp.frequency.value), muted: duty.muted } : null; }
  var titleTh = null;
  function titleTheme() {
    if (!ensure() || ctx.state !== 'running' || titleTh || theme) return false;
    var now = ctx.currentTime + 0.05, nodes = [], bus = ctx.createGain(); bus.gain.value = 0.0001;
    var send = ctx.createGain(); send.gain.value = 0.55;
    bus.connect(master); bus.connect(send); send.connect(reverb());
    bus.gain.linearRampToValueAtTime(0.5, now + 2.5);
    titleTh = { bus: bus, nodes: nodes, timer: null };
    function osc(type, freq, det) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; if (det) o.detune.value = det; nodes.push(o); return o; }
    // 드론 D
    var dg = ctx.createGain(); dg.gain.value = 0.12; dg.connect(bus);
    [36.71, 73.42, 110].forEach(function (f, i) { var o = osc('sine', f), g = ctx.createGain(); g.gain.value = i === 2 ? 0.25 : 0.6; o.connect(g); g.connect(dg); o.start(now); });
    // 아르페지오(D–F♯–A–D)를 0.75초마다, 4마디마다 팀파니. 16초 루프.
    var STEP = 0.75, SEQ = [293.66, 369.99, 440, 587.33, 440, 369.99, 293.66, 220], k = 0, base = now;
    function tick() {
      if (!titleTh) return;
      var t = base + k * STEP;
      if (t < ctx.currentTime) { base = ctx.currentTime; t = base; }
      var f = SEQ[k % SEQ.length], o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      var g = ctx.createGain(), p = panner(k % 2 ? 0.35 : -0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      o.connect(g); g.connect(p); p.connect(bus); o.start(t); o.stop(t + 1.6);
      if (k % 8 === 0) {   // 6초마다 낮은 북 한 번
        var d = ctx.createOscillator(); d.type = 'sine'; d.frequency.setValueAtTime(104, t); d.frequency.exponentialRampToValueAtTime(44, t + 0.3);
        var dgg = ctx.createGain(); dgg.gain.setValueAtTime(0.0001, t); dgg.gain.exponentialRampToValueAtTime(0.32, t + 0.012); dgg.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
        d.connect(dgg); dgg.connect(bus); d.start(t); d.stop(t + 1.1);
      }
      k++;
      titleTh.timer = setTimeout(tick, STEP * 1000);
    }
    tick();
    return true;
  }
  function stopTitleTheme(fade) {
    if (!titleTh) return;
    var th = titleTh; titleTh = null; var f = fade === undefined ? 0.8 : fade, now = ctx.currentTime;
    if (th.timer) clearTimeout(th.timer);
    th.bus.gain.setValueAtTime(th.bus.gain.value, now); th.bus.gain.linearRampToValueAtTime(0, now + f + 0.001);
    setTimeout(function () { th.nodes.forEach(function (n) { try { n.stop(); } catch (e) { } }); try { th.bus.disconnect(); } catch (e) { } }, (f + 0.05) * 1000);
  }
  function setMuted(m) { muted = m; if (pk.g) pk.g.gain.setTargetAtTime(m ? 0 : 0.95, ctx.currentTime, 0.05); if (master) master.gain.setTargetAtTime(m ? 0 : volume, ctx.currentTime, 0.05); }

  function roadDebug() { return road ? { g: +road.g.gain.value.toFixed(4), f: Math.round(road.f.frequency.value) } : null; }   // 🛞 검사·점검용(읽기만)
  return { graph: function () { return ready && ctx ? { ctx: ctx, out: master } : null; }, voiceLoad: voiceLoad, voiceUse: voiceUse, voiceLen: voiceLen, voiceLeft: voiceLeft, hush: hush, sayDebug: sayText, roadDebug: roadDebug, resume: resume, update: update, setSiren: setSiren, sirenTone: sirenTone, beast: beast, blowOff: blowOff, passBy: passBy, setPowertrain: setPowertrain, setVolume: setVolume, thump: thump, ui: ui, squelch: squelch, bell: bell, say: say, good: good,
           sayText: sayText, voices: voices, setVoice: setVoice, voiceName: voiceName, footstep: footstep, tick: tick, crossSignal: crossSignal, jingle: jingle, pop: pop, whoosh: whoosh, totIce: totIce, totGo: totGo, totDing: totDing, totBoing: totBoing, totClap: totClap, totFanfare: totFanfare, totCar: totCar, totBelt: totBelt, horn: horn, skidBurst: skidBurst, skidSoft: skidSoft, shutter: shutter, rain: rain, get speaking() { return speaking; }, bad: bad, alert: alert, pa: pa, introTheme: introTheme, stopIntro: stopIntro, titleTheme: titleTheme, stopTitleTheme: stopTitleTheme, chaseTheme: chaseTheme, chaseTension: chaseTension, stopChaseTheme: stopChaseTheme,
           dutyScore: dutyScore, dutyTension: dutyTension, stopDutyScore: stopDutyScore, dutyDebug: dutyDebug, get running() { return ready && ctx.state === 'running'; },
           setMuted: setMuted, get muted() { return muted; }, get ready() { return ready; } };
})();
