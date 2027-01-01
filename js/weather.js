// 날씨·시간대: 맑음 · 석양 · 밤 · 비 · 눈. 조명(반구광·태양)·안개·하늘색·노면색·입자(비/눈)·가로등 불빛·전조등을 한 곳에서 바꾼다.
// 노면 그립도 여기서 정한다(비 0.78 · 눈 0.62). 파일 0개 — 입자 점 텍스처도 캔버스로 만든다.
TG.WEATHERS = { clear: 1, sunset: 1, night: 1, rain: 1, rainnight: 1, snow: 1, windy: 1, cloudy: 1, auto: 1, random: 1 };
TG.Weather = function (scene, world, terrain, city, renderer) {
  var self = this;
  this.name = 'clear'; this.grip = 1; this.dark = false;
  var PRESETS = {
    clear:  { label: '맑음',  hemi: [0xd6e6ff, 0x7f7256, 0.75], sun: [0xfff0d2, 1.15, 110], fog: [0xcfe0f3, 220, 1500], sky: [0x3f7fd6, 0xdbe9f6], exposure: 1.02, road: 0xffffff, asphalt: 0.5, ground: 0xffffff, grip: 1.0, particles: null },
    sunset: { label: '석양',  hemi: [0xffcfa8, 0x6b5a48, 0.6],  sun: [0xffb070, 1.0, 38],   fog: [0xf1c7a3, 200, 1400], sky: [0x4a5aa8, 0xffb27a], exposure: 1.0,  road: 0xf2e6da, asphalt: 0.6, ground: 0xf4dcc4, grip: 1.0, particles: null },
    night:  { label: '밤',    hemi: [0x2a3a5c, 0x0e1116, 0.42], sun: [0x9fb4ff, 0.22, 90],  fog: [0x0a0f1c, 110, 900],  sky: [0x04070e, 0x131a2c], exposure: 0.95, road: 0xb8bcc6, asphalt: 0.95, ground: 0x9aa3b8, grip: 1.0, particles: null, dark: true },
    rain:   { label: '비',    hemi: [0x9aa6b5, 0x55534d, 0.62], sun: [0xc0c8d0, 0.45, 100], fog: [0x9fa9b5, 90, 700],   sky: [0x5c6673, 0xaab3bd], exposure: 0.95, road: 0x7d8186, asphalt: 0.9, ground: 0xc7cbcf, grip: 0.78, particles: 'rain' },
    rainnight: { label: '밤비', hemi: [0x26334f, 0x0e1116, 0.42], sun: [0x8fa2dc, 0.16, 90], fog: [0x0c111c, 70, 620], sky: [0x05080f, 0x161b2a], exposure: 0.95, road: 0x8f949e, asphalt: 0.9, ground: 0x8f98ac, grip: 0.78, particles: 'rain', dark: true },
    snow:   { label: '눈',    hemi: [0xe8f0ff, 0xb9c0c8, 0.85], sun: [0xffffff, 0.65, 100], fog: [0xe6ecf2, 100, 800],  sky: [0x9fb0c4, 0xf0f4f8], exposure: 1.0,  road: 0xd9dde2, asphalt: 0.8, ground: 0xf4f7fa, grip: 0.62, particles: 'snow' },
    windy:  { label: '강풍',  hemi: [0xc9d3dc, 0x6e6a60, 0.7],  sun: [0xe8e2d0, 0.8, 90],   fog: [0xb9c2cc, 140, 900],  sky: [0x5f7290, 0xc7ced6], exposure: 0.98, road: 0xf2f2f2, asphalt: 0.52, ground: 0xe6e3da, grip: 0.95, particles: 'dust', wind: 1 },
  };
  PRESETS.cloudy = { label: '흐림', hemi: [0xbfc8d2, 0x66635b, 0.7], sun: [0xd9dbdd, 0.55, 95], fog: [0xb4bcc6, 160, 1000], sky: [0x6f7f92, 0xc3cad2], exposure: 0.97, road: 0xeeeeee, asphalt: 0.55, ground: 0xe3e2dc, grip: 1.0, particles: null };
  this.presets = PRESETS;
  this.wind = 0; this.gust = 0; this.windDir = [1, 0.2];   // 서→동 바람(월드 벡터)
  // 티북(T-Book) 연동: 티북이 「교통경찰GAME」 링크에 붙여 준 현재 날씨(open-meteo 종류)·기온·테마를 게임 프리셋으로 바꾼다.
  // 게임은 네트워크도, 티북의 tb_ 저장소도 읽지 않는다 — URL 쿼리(?w=rain&temp=3&t=dark)만 받는다.
  // (v0.10.47) 오늘 서초의 **실제 해 뜨고 지는 시각**(기기 안 계산 · 네트워크 없음 · 오차 몇 분). 종전 「17~20시 노을 · 20시부터 밤」 고정은
  //  9월 말(해 짐 18:15)엔 19시에도 노을이었고 한여름엔 19시에 이미 밤이었다 — 소유자 「날짜와 시간을 현재에 맞추라」.
  function sunHM(d) {
    var N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), rad = Math.PI / 180, lat = 37.49, lon = 127.01;
    var dec = 23.44 * Math.sin(2 * Math.PI * (284 + N) / 365) * rad, B = 2 * Math.PI * (N - 81) / 364;
    var E = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);   // 균시차(분)
    var cH = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    var H = Math.acos(TG.clamp(cH, -1, 1)) / rad / 15, noon = 12 + (135 - lon) * 4 / 60 - E / 60;   // 한국 표준시(동경 135°)
    return { rise: noon - H, set: noon + H };
  }
  this.sunHM = sunHM;
  function phaseNow(d) {   // 'night' · 'sunset'(해 뜰·질 무렵) · 'day'
    var s = sunHM(d), h = d.getHours() + d.getMinutes() / 60;
    if (h >= s.set + 0.5 || h < s.rise - 0.5) return 'night';
    if ((h >= s.set - 0.75 && h < s.set + 0.5) || (h >= s.rise - 0.5 && h < s.rise + 0.75)) return 'sunset';
    return 'day';
  }
  this.phaseNow = phaseNow;
  this.fromTBook = function (kind, temp, theme) {
    var k = String(kind || '').toLowerCase(), tnum = parseFloat(temp), night = theme === 'dark' || theme === 'night', ph = phaseNow(new Date());
    var precip = /rain|heavy|shower|thunder|drizzle/.test(k), snow = /snow|sleet/.test(k) || (precip && !isNaN(tnum) && tnum <= 0);
    if (snow) return 'snow';
    if (precip) return night || ph === 'night' ? 'rainnight' : 'rain';   // (v0.10.219) 밤에 비가 오면 밤비 — 전에는 밤에도 낮의 비였다
    if (/wind|storm/.test(k)) return 'windy';
    if (night || ph === 'night') return 'night';
    if (/cloud|fog|overcast/.test(k)) return 'cloudy';
    if (ph === 'sunset') return 'sunset';
    return 'clear';
  };
  // 자동: **기기 시계와 오늘의 실제 해 시각**으로 낮·노을·밤만 정한다(네트워크 없음 — 실제 기상 연동은 「네트워크 요청 0」 규칙에 어긋난다).
  //  (v0.10.47) 종전엔 달(月)을 보고 비·눈·바람을 **주사위로** 골랐다 — 맑은 날에 비가 왔다. 실제 비·눈은 티북에서 열 때(?w=) 들어온다.
  //  랜덤: 소유자가 고른 「랜덤」일 때만 여섯 가지 중 하나.
  this.pick = function (mode) {
    var names = ['clear', 'sunset', 'night', 'rain', 'rainnight', 'snow', 'windy'];
    if (mode === 'random') return names[Math.floor(Math.random() * names.length)];
    var ph = phaseNow(TG.LiveWx ? TG.LiveWx.date() : new Date());
    if (TG.LiveWx) return (self.autoPick = TG.LiveWx.pick(ph));   // 🌦 지금 날씨까지(v0.10.222) — 못 받았으면 시계만
    return ph === 'night' ? 'night' : ph === 'sunset' ? 'sunset' : 'clear';
  };
  // 바람이 차에 주는 옆 방향 힘(m/s²): 진행 방향 오른쪽 성분. 돌풍은 시간에 따라 출렁인다.
  this.lateralGust = function (heading) {
    if (!self.wind) return 0;
    var rx = -Math.cos(heading), rz = Math.sin(heading);   // right = (-fz, fx)
    var t = performance.now() / 1000, g = 0.55 + 0.45 * Math.sin(t * 0.9) * Math.sin(t * 0.23 + 1.7);
    self.gust = g;
    return (self.windDir[0] * rx + self.windDir[1] * rz) * self.wind * g * 3.2;
  };
  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function sstep(a, b, x) { var t = TG.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  // 하늘 돔 정점색 다시 칠하기(terrain 과 같은 공식)
  function setSky(zenHex, horHex) {
    var sky = terrain.skyMesh && terrain.skyMesh.geometry; if (!sky) return;
    var spos = sky.attributes.position, col = sky.attributes.color, ZEN = rgb(zenHex), HOR = rgb(horHex);
    for (var i = 0; i < spos.count; i++) { var yy = spos.getY(i) / 2200, t = sstep(-0.05, 0.6, yy); col.setXYZ(i, HOR[0] + (ZEN[0] - HOR[0]) * t, HOR[1] + (ZEN[1] - HOR[1]) * t, HOR[2] + (ZEN[2] - HOR[2]) * t); }
    col.needsUpdate = true;
  }
  // 입자(비·눈): 카메라 주변 상자 안에서 떨어지고 바닥에 닿으면 위로 되돌린다
  var N = 1600, geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), spd = new Float32Array(N), sway = new Float32Array(N);
  for (var i = 0; i < N; i++) { pos[i * 3] = ((TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) - 0.5) * 70; pos[i * 3 + 1] = (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * 40; pos[i * 3 + 2] = ((TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) - 0.5) * 70; spd[i] = 0.7 + (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * 0.6; sway[i] = (TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) * Math.PI * 2; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  function dotTex(kind) {
    var c = document.createElement('canvas'); c.width = 32; c.height = 32; var g = c.getContext('2d'); g.clearRect(0, 0, 32, 32);
    if (kind === 'rain') { var gr = g.createLinearGradient(0, 0, 0, 32); gr.addColorStop(0, 'rgba(210,225,240,0)'); gr.addColorStop(0.5, 'rgba(210,225,240,0.9)'); gr.addColorStop(1, 'rgba(210,225,240,0)'); g.fillStyle = gr; g.fillRect(13, 0, 6, 32); }
    else { var rg = g.createRadialGradient(16, 16, 2, 16, 16, 14); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.6, 'rgba(255,255,255,0.7)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, 32, 32); }
    var t = new THREE.CanvasTexture(c); return t;
  }
  var rainMat = new THREE.PointsMaterial({ size: 1.4, map: dotTex('rain'), transparent: true, depthWrite: false, opacity: 0.55, color: 0xdfe8f2, sizeAttenuation: true });
  var snowMat = new THREE.PointsMaterial({ size: 0.5, map: dotTex('snow'), transparent: true, depthWrite: false, opacity: 0.95, color: 0xffffff, sizeAttenuation: true });
  var dustMat = new THREE.PointsMaterial({ size: 0.35, map: dotTex('snow'), transparent: true, depthWrite: false, opacity: 0.35, color: 0xd8cfb8, sizeAttenuation: true });
  var points = new THREE.Points(geo, rainMat); points.visible = false; points.frustumCulled = false; scene.add(points);
  var kind = null, center = new THREE.Vector3();
  // 가로등 불빛(밤): 램프 머리 위치에 가산 혼합 점
  var lampGeo = new THREE.BufferGeometry(), lp = [];
  (city.lamps || []).forEach(function (l) { lp.push(l.x + Math.sin(l.rot) * 2.3, 6.75, l.z + Math.cos(l.rot) * 2.3); });
  lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  var lampPts = new THREE.Points(lampGeo, new THREE.PointsMaterial({ size: 7, map: dotTex('snow'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd58a, opacity: 0.85 }));
  if (TG.Skin && TG.Skin.on) { lampPts.material.size = 3.4; lampPts.material.opacity = 0.42; lampPts.material.map = TG.tex.flare ? TG.tex.flare() : lampPts.material.map; lampPts.material.color.setRGB(1, 0.72, 0.38); }
  lampPts.visible = false; lampPts.frustumCulled = false; scene.add(lampPts);
  // 전조등(플레이어): 밤에만 켜지는 스포트라이트 + 앞유리 아래 조명 원뿔
  var spot = new THREE.SpotLight(0xfff4d6, 0, 70, 0.55, 0.5, 1.2); spot.visible = false;
  var spotTarget = new THREE.Object3D(); spot.target = spotTarget;
  this.attachPlayer = function (mesh, len) { mesh.add(spot); mesh.add(spotTarget); spot.position.set(0, 0.75, len / 2); spotTarget.position.set(0, -0.6, len / 2 + 22); };
  this.set = function (name) {
    if (TG.LiveWx) { TG.LiveWx.on = name === self.autoPick; self.autoPick = null; }   // 「지금」으로 고른 때만 날씨 세기·해 자리를 실제에 맞춘다
    var P = PRESETS[name] || PRESETS.clear; self.name = PRESETS[name] ? name : 'clear'; self.raining = P.particles === 'rain'; self.grip = P.grip; self.dark = !!P.dark;
    world.hemi.color.setHex(P.hemi[0]); world.hemi.groundColor.setHex(P.hemi[1]); world.hemi.intensity = P.hemi[2];
    world.sun.color.setHex(P.sun[0]); world.sun.intensity = P.sun[1]; world.sunHeight = P.sun[2];
    scene.fog.color.setHex(P.fog[0]); scene.fog.near = P.fog[1]; scene.fog.far = P.fog[2];
    setSky(P.sky[0], P.sky[1]);
    // ✨ 반사 환경 — 그 날씨의 하늘색으로 코드에서 구운다(파일·네트워크 0). 유리·크롬·도장이 이것으로 산다.
    if (TG.EnvMap && TG.EnvMap.ready()) {
      var envTex = TG.EnvMap.get(self.name, P.sky[0], P.sky[1], P.hemi[1]);
      if (envTex) scene.environment = envTex;
    }
    if (renderer) renderer.toneMappingExposure = P.exposure;
    var M = TG.mats || { road: [], ground: [] };
    M.road.forEach(function (m) { m.color.setHex(P.road); if (m.userData.asphalt && P.asphalt) m.color.multiplyScalar(P.asphalt); });   // (v0.10.167) 아스팔트만 어둡게 — 낮에 도로가 하얗게 떠 흰 차선(조명 안 받음)이 묻혔다
    M.ground.forEach(function (m) { m.color.setHex(P.ground); });
    kind = P.particles; points.visible = !!kind; if (kind) points.material = kind === 'rain' ? rainMat : kind === 'dust' ? dustMat : snowMat;
    self.wind = P.wind || 0;
    if (TG.carLampMats) TG.carLampMats.forEach(function (m) { m.visible = !!P.dark || self.raining || self.name === 'snow'; });   // 💡 차 전조등·미등
    TG.nightNow = !!P.dark; TG.wetNow = self.raining || self.name === 'snow';   // ⑱ 밤 무등화 판정이 읽는다(비·눈은 별표8 61호 문언상 제외)
    lampPts.visible = !!P.dark; spot.visible = !!P.dark; spot.intensity = P.dark ? 2.2 : 0;
    if (terrain.waterMat) terrain.waterMat.opacity = P.dark ? 0.95 : 0.88;
    if (terrain.setFlood) terrain.setFlood(self.raining);   // 비: 양재천·한강 둔치 침수, 잠수교 통제
    (M.facade || []).forEach(function (m) { m.emissive.setHex(P.dark ? 0x7a6a44 : 0x000000); m.emissiveMap = P.dark ? m.map : null; m.needsUpdate = true; });   // 밤: 창문 불빛
    if (TG.Skin && TG.Skin.on) { TG.Skin.weather(self.name, P, world, terrain); if (TG.NightFx && self.raining) { points.visible = false; kind = null; } }   // 🖼 사실적인 그림층: 해·하늘·반사·젖은 길·쌓인 눈·창 불빛
  };
  this.update = function (dt, cam) {
    if (!kind) return;
    center.copy(cam);
    var fall = kind === 'rain' ? 26 : kind === 'dust' ? 0.6 : 2.2, drift = kind === 'rain' ? 4 : kind === 'dust' ? 14 * (0.5 + self.gust) : 1.2, t = performance.now() / 1000;
    for (var i = 0; i < N; i++) {
      var ix = i * 3, y = pos[ix + 1] - fall * spd[i] * dt;
      if (y < center.y - 6) { y += 40; pos[ix] = center.x + ((TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) - 0.5) * 70; pos[ix + 2] = center.z + ((TG.mode && TG.mode.nativeRandom ? TG.mode.nativeRandom() : Math.random()) - 0.5) * 70; }
      pos[ix + 1] = y;
      if (kind === 'snow') pos[ix] += Math.sin(t * 1.3 + sway[i]) * drift * dt;
      else if (kind === 'dust') { pos[ix] += self.windDir[0] * drift * dt; pos[ix + 2] += self.windDir[1] * drift * dt; }
      else pos[ix + 2] -= drift * dt;
      var dx = pos[ix] - center.x, dz = pos[ix + 2] - center.z;
      if (dx > 35) pos[ix] -= 70; else if (dx < -35) pos[ix] += 70;
      if (dz > 35) pos[ix + 2] -= 70; else if (dz < -35) pos[ix + 2] += 70;
    }
    geo.attributes.position.needsUpdate = true;
  };
};
