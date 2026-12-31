// 결정적 난수(mulberry32)와 작은 수학 도우미. 지도 생성은 항상 같은 씨앗을 쓴다.
TG.makeRNG = function (seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
TG.pick = function (rng, arr) { return arr[Math.floor(rng() * arr.length)]; };
TG.irange = function (rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); };
TG.chance = function (rng, p) { return rng() < p; };
TG.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
TG.lerp = function (a, b, t) { return a + (b - a) * t; };
TG.wrapAngle = function (a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
// 방위 0..3 = 남(+z) 동(+x) 북(-z) 서(-x). heading은 forward=(sin h, cos h).
TG.DIR_HEADING = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
TG.DIR_VEC = [[0, 1], [1, 0], [0, -1], [-1, 0]];
TG.headingToDir = function (h) {
  var fx = Math.sin(h), fz = Math.cos(h);
  if (Math.abs(fx) > Math.abs(fz)) return fx > 0 ? 1 : 3;
  return fz > 0 ? 0 : 2;
};
// 📦 형상 모으는 그릇(v0.10.217) — 값을 자바스크립트 배열에 쌓았다가 마지막에 숫자 배열로 옮기던 것을 처음부터 숫자 배열에 쌓는다.
//  큰 지도는 값이 수백만 개라 옮기는 일과 버리는 일이 여는 시간의 큰 몫이었다. 나오는 형상은 값 하나까지 같다.
TG.Buf = function (T, cap) { this.T = T; this.a = new T(cap || 96); this.length = 0; };
TG.Buf.prototype.room = function (k) { var need = this.length + k; if (need <= this.a.length) return; var b = new this.T(Math.max(need, this.a.length * 2)); b.set(this.a); this.a = b; };
TG.Buf.prototype.push = function (x, y, z) {
  var k = arguments.length, n = this.length; if (n + k > this.a.length) this.room(k); var a = this.a;
  if (k === 3) { a[n] = x; a[n + 1] = y; a[n + 2] = z; } else if (k === 2) { a[n] = x; a[n + 1] = y; } else for (var i = 0; i < k; i++) a[n + i] = arguments[i];
  return (this.length = n + k);
};
TG.Buf.prototype.out = function () { return this.a.slice(0, this.length); };
TG.Buf.attr = function (b, size) { return new THREE.BufferAttribute(b.out(), size); };
TG.Buf.index = function (b) { var a = b.a, n = b.length, big = false; for (var i = 0; i < n; i++) if (a[i] > 65535) { big = true; break; } return new THREE.BufferAttribute(big ? b.out() : new Uint16Array(a.subarray(0, n)), 1); };   // three.js setIndex(배열) 과 같은 기준
// 시설물 자리 기록(점검용) — 기둥·표지·가로수·교각처럼 차가 부딪힐 수 있는 것.
// 그리는 코드와 **같은 변수**로 적는다(점검이 그림과 다른 자리를 보면 소용이 없다).
// y0·y1 = 세로 범위(월드 y). meta = 링크 번호 등 점검이 가를 때 쓰는 값.
TG.FAC = [];
TG.facReg = function (kind, x, z, r, y0, y1, meta) { TG.FAC.push({ kind: kind, x: x, z: z, r: r, y0: y0, y1: y1, meta: meta || null }); };
