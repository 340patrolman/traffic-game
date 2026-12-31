# -*- coding: utf-8 -*-
"""사람 모델 만들기 — 교통경찰 · 지역경찰 · 어린이 · 유아 · 어른 · 어르신 (v0.10.192 · 2026-12-23)

    py -3.12 -X utf8 tools/people-bake.py <나가는 폴더> [종류 ...]      종류마다 <폴더>/<종류>.json
    py -3.12 -X utf8 tools/people-bake.py --game                       게임에 심는 js/people-data.js

몸을 상자·원통으로 쌓지 않고 「거리 함수」(둥근 덩어리를 부드럽게 잇는 식)로 빚은 뒤 표면만 떠낸다.
옷·머리카락·살을 따로 떠내므로 경계가 또렷하고, 겹친 자리의 그늘(가림)을 정점 색에 굽는다.
외부 모델·그림 0 — 모양은 전부 이 파일의 숫자다. 제복은 「경찰복제에 관한 규칙」을 옮긴 게임의 설정(humans.js policeCap 주석)을 따른다.
좌표: m · y 위 · +z 앞 · +x 그 사람의 왼쪽. 쉬는 자세 = 팔을 35° 벌림.
"""
import sys, os, json, base64
import numpy as np

A35 = np.radians(35.0)


# ── 거리 함수 조각 ──
def ell(p, c, r):
    r = np.asarray(r, float); q = (p - np.asarray(c, float)) / r
    k0 = np.sqrt((q * q).sum(-1)); k1 = np.sqrt(((q / r) ** 2).sum(-1))
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)

def cone(p, a, b, ra, rb):
    a = np.asarray(a, float); b = np.asarray(b, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.sqrt(((p - a - t[..., None] * d) ** 2).sum(-1)) - (ra + (rb - ra) * t)

def rbox(p, c, h, r, R=None):
    q = p - np.asarray(c, float)
    if R is not None: q = q @ R
    q = np.abs(q) - (np.asarray(h, float) - r)
    return np.sqrt((np.maximum(q, 0) ** 2).sum(-1)) + np.minimum(q.max(-1), 0) - r

def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def smax(a, b, k): return -smin(-a, -b, k)

def un(k, *ds):
    o = ds[0]
    for d in ds[1:]: o = smin(o, d, k)
    return o

def rotx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rotz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


# ── 표면 떠내기(surface nets) ──
def surface(f, lo, hi, h):
    lo = np.asarray(lo, float); hi = np.asarray(hi, float); n = np.ceil((hi - lo) / h).astype(int) + 1
    ax = [lo[i] + h * np.arange(n[i]) for i in range(3)]
    G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = f(G); S = D < 0
    if not S.any(): raise ValueError('빈 덩어리')
    c = np.stack([S[i:n[0] - 1 + i, j:n[1] - 1 + j, k:n[2] - 1 + k] for i in (0, 1) for j in (0, 1) for k in (0, 1)], -1)
    act = c.any(-1) & ~c.all(-1); idx = -np.ones(act.shape, int); idx[act] = np.arange(act.sum()); cells = np.argwhere(act)
    acc = np.zeros((len(cells), 3)); cnt = np.zeros(len(cells))
    off = np.array([(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)])
    for a in range(8):
        for b in range(a + 1, 8):
            e = off[b] - off[a]
            if np.abs(e).sum() != 1: continue
            pa = cells + off[a]; pb = cells + off[b]; da = D[tuple(pa.T)]; db = D[tuple(pb.T)]; m = (da < 0) != (db < 0)
            t = np.where(m, da / np.where(m, da - db, 1), 0)[:, None]; acc += np.where(m[:, None], pa + t * e, 0); cnt += m
    V = lo + h * acc / cnt[:, None]; Q = []
    for ax_ in range(3):
        o1, o2 = [(1, 2), (2, 0), (0, 1)][ax_]; e = np.zeros(3, int); e[ax_] = 1; sl = [slice(1, -1)] * 3; sl[ax_] = slice(0, -1); sl2 = list(sl); sl2[ax_] = slice(1, None)
        s0 = S[tuple(sl)]; s1 = S[tuple(sl2)]; ed = np.argwhere(s0 != s1)
        if not len(ed): continue
        base = np.array([1, 1, 1]); base[ax_] = 0; g = ed + base; u = np.zeros(3, int); u[o1] = 1; v = np.zeros(3, int); v[o2] = 1
        q = np.stack([idx[tuple((g - u - v).T)], idx[tuple((g - v).T)], idx[tuple(g.T)], idx[tuple((g - u).T)]], 1)
        fl = ~s0[tuple(ed.T)]; q[fl] = q[fl][:, ::-1]; Q.append(q)
    Q = np.concatenate(Q)
    for _ in range(3):  # 참 표면으로 당긴다
        d = f(V); N = grad(f, V); V = V - np.clip(d, -h, h)[:, None] * N
    E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 3]], Q[:, [3, 0]]]); E = np.concatenate([E, E[:, ::-1]]); deg = np.bincount(E[:, 0], minlength=len(V))[:, None]
    for _ in range(4):  # 옷 끝단의 톱니를 편다 — 이웃 가운데로 옮겼다가 다시 표면으로
        m = np.stack([np.bincount(E[:, 0], V[E[:, 1], i], len(V)) for i in range(3)], 1) / deg; V = V + (m - V) * 0.6; V = V - np.clip(f(V), -h, h)[:, None] * grad(f, V) * 0.9
    N = grad(f, V, h * 0.35)
    d1 = np.linalg.norm(V[Q[:, 0]] - V[Q[:, 2]], axis=1); d2 = np.linalg.norm(V[Q[:, 1]] - V[Q[:, 3]], axis=1)
    T = np.where((d1 <= d2)[:, None], np.stack([Q[:, 0], Q[:, 1], Q[:, 2], Q[:, 0], Q[:, 2], Q[:, 3]], 1), np.stack([Q[:, 0], Q[:, 1], Q[:, 3], Q[:, 1], Q[:, 2], Q[:, 3]], 1)).reshape(-1, 3)
    return V, N, T

def grad(f, V, e=1.5e-3):
    g = np.stack([f(V + np.eye(3)[i] * e) - f(V - np.eye(3)[i] * e) for i in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-9)


def clip(V, T, g, f):
    """g(p) < 0 인 쪽만 남긴다. 세모를 자르는 선은 이분법으로 찾아 끝단이 매끈하다. 돌려주는 셋째 값 = 잘린 끝단의 변."""
    d = g(V); d = np.where(np.abs(d) < 1e-7, 1e-7, d); s = d[T] < 0; n = s.sum(1); keep = T[n == 3]; new = {}; nv = []; out = [keep]; edge = []
    mix = [(T[n == 1], s[n == 1], 1), (T[n == 2], s[n == 2], 2)]; pairs = []
    def cross(a, b):
        lo = V[a].copy(); hi = V[b].copy(); lo_, hi_ = lo, hi
        for _ in range(14): m = (lo_ + hi_) / 2; ins = g(m) < 0; lo_ = np.where(ins[:, None], m, lo_); hi_ = np.where(ins[:, None], hi_, m)
        return (lo_ + hi_) / 2
    A = []; rec = []
    for t, q, k in mix:
        if not len(t): continue
        o = np.argmax(q if k == 1 else ~q, 1); i = np.arange(len(t)); a = t[i, o]; b = t[i, (o + 1) % 3]; c = t[i, (o + 2) % 3]; rec.append((k, a, b, c)); A += [np.stack([a, b], 1), np.stack([a, c], 1)]
    if not A: return V, keep, np.zeros((0, 2), int)
    E = np.concatenate(A); ins = d[E[:, 0]] < 0; E = np.where(ins[:, None], E, E[:, ::-1]); U, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel(); P = cross(U[:, 0], U[:, 1]); base = len(V); pos = 0
    for k, a, b, c in rec:
        m = len(a); ab = inv[pos:pos + m] + base; ac = inv[pos + m:pos + 2 * m] + base; pos += 2 * m
        if k == 1: out.append(np.stack([a, ab, ac], 1)); edge.append(np.stack([ab, ac], 1))
        else: out += [np.stack([ab, b, c], 1), np.stack([ab, c, ac], 1)]; edge.append(np.stack([ac, ab], 1))
    V = np.concatenate([V, P]); T = np.concatenate(out); return V, T, np.concatenate(edge)

def compact(V, T, *ex):
    u, i = np.unique(T, return_inverse=True); return (V[u], i.reshape(-1, 3)) + tuple(e[u] for e in ex)

def vnormal(V, T):
    fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); N = np.stack([sum(np.bincount(T[:, k], fn[:, i], len(V)) for k in range(3)) for i in range(3)], 1); return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)

def sheet(P, close=False):
    """점 그물(행 × 열) → 세모. close = 열 방향으로 이어 붙임."""
    m, n = P.shape[:2]; I = np.arange(m * n).reshape(m, n); J = np.concatenate([I, I[:, :1]], 1) if close else I; a, b, c, d = J[:-1, :-1].ravel(), J[:-1, 1:].ravel(), J[1:, 1:].ravel(), J[1:, :-1].ravel(); return P.reshape(-1, 3), np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)])


BONES = ['Hips', 'Spine', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot']
PARENT = [-1, 0, 1, 2, 1, 4, 5, 1, 7, 8, 0, 10, 11, 0, 13, 14]
BI = {b: i for i, b in enumerate(BONES)}
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
rgb = lambda h: np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], float) / 255


class Person:
    """몸 치수 하나로 뼈 자리와 덩어리를 정한다."""
    def __init__(s, H=1.74, head=0.36, sh=0.172, hip=0.082, leg=0.50, fat=1.0, face=1.0, res=1.0, neck=0.045, arm=0.445):
        s.H = H; s.hh = head; s.chin = H - head; s.k = H / 1.74; s.fat = fat; s.res = res
        s.sy = s.chin - neck * s.k - 0.028 * s.k; s.sx = sh; s.hx = hip; s.hy = H * leg; s.ky = s.hy * 0.53; s.ay = 0.085 * s.k
        L = H * arm * 0.62; s.ua = L * 0.52; s.fa = L * 0.48; s.r = s.k * fat
        d = np.array([np.sin(A35), -np.cos(A35), 0]); s.S = np.array([sh, s.sy - 0.022 * s.k, 0]); s.E = s.S + d * s.ua; s.W = s.E + d * s.fa; s.d = d
        s.P = []; s.solid = []; s.dec = []; s.cute = 1.0; s.slim = False
        c = s.hh / 0.36; s.c = c
        s.bones = {'Hips': (0, s.hy + 0.05 * s.k, 0), 'Spine': (0, s.hy + 0.10 * s.k, 0), 'Neck': (0, s.sy + 0.03 * s.k, -0.01), 'Head': (0, s.chin + 0.03 * c, -0.01)}
        for sg, n in ((1, 'Left'), (-1, 'Right')):
            m = np.array([sg, 1, 1]); s.bones.update({n + 'Arm': s.S * m, n + 'ForeArm': s.E * m, n + 'Hand': s.W * m, n + 'UpLeg': (sg * hip, s.hy, 0), n + 'Leg': (sg * hip, s.ky, 0), n + 'Foot': (sg * hip, s.ay, 0)})

    # 부품 더하기
    def seg(s, n): return max(10, int(round(n / (1 + (s.res - 1) * 1.05))))   # 게임용은 둥근 칸 수도 줄인다
    def add(s, name, f, box, col, w, h=0.014, ao=True, cuts=(), rim=0.012, solid=None, pipe=None):
        V, N, T = surface(f, box[0], box[1], h * (min(s.res, 1.55) if name in ('sole', 'lace', 'stud', 'badge', 'buckle', 'patch', 'gear2') else min(s.res, 2.0) if name in ('gear', 'hands', 'pocket', 'flap', 'cuff') else s.res)); R = []
        for g in cuts:
            V, T, e = clip(V, T, g, f); R = [np.concatenate([V[x], V[x[:, :1]][:, :0]], 1) if 0 else x for x in R] + [e]
        if cuts:
            N = grad(f, V); used = np.zeros(len(V), bool); used[T.ravel()] = True; E = np.concatenate(R) if R else np.zeros((0, 2), int)
            # 끝단에 안쪽으로 접힌 단을 붙여 두께를 준다(지금도 끝단인 변만)
            k = lambda a: a[:, 0].astype(np.int64) * len(V) + a[:, 1]; al = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); once = np.setdiff1d(k(al), k(al[:, ::-1])); bd = al[np.isin(k(al), once)]
            if len(bd) and pipe:
                nx = {int(a_): int(b_) for a_, b_ in bd}; seen = set()
                for st in list(nx):
                    if st in seen: continue
                    L = [st]; seen.add(st); c_ = nx.get(st)
                    while c_ is not None and c_ not in seen: L.append(c_); seen.add(c_); c_ = nx.get(c_)
                    if len(L) < 12: continue
                    P = V[L]; Nn = N[L]
                    for _ in range(3): P = (P * 2 + np.roll(P, 1, 0) + np.roll(P, -1, 0)) / 4
                    st_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(np.concatenate([P, P[:1]]), axis=0), axis=1))]); m_ = max(12, int(st_[-1] / (0.016 * min(s.res, 2.2)))); tt = np.linspace(0, st_[-1], m_, endpoint=False); P = np.stack([np.interp(tt, st_, np.append(P[:, i_], P[0, i_])) for i_ in range(3)], 1); Nn = np.stack([np.interp(tt, st_, np.append(Nn[:, i_], Nn[0, i_])) for i_ in range(3)], 1); Nn /= np.linalg.norm(Nn, axis=1)[:, None]
                    tg = np.roll(P, -1, 0) - np.roll(P, 1, 0); tg /= np.linalg.norm(tg, axis=1)[:, None]; bn = np.cross(tg, Nn); ra = pipe[1] * s.k; aa = np.linspace(0, 2 * np.pi, 7)[:-1]; TV, TT = sheet(np.array([P + Nn * np.cos(x_) * ra * 0.8 + bn * np.sin(x_) * ra for x_ in list(aa) + [0.0]]), True); s.put('piping', TV, TT, pipe[0], w)
            if len(bd) and rim:
                u, i = np.unique(bd, return_inverse=True); i = i.reshape(-1, 2); n0 = len(V); m = len(u); A = V[u]; B = A - N[u] * rim * s.k; q = np.concatenate([np.stack([i[:, 1], i[:, 0], i[:, 0] + m], 1), np.stack([i[:, 1], i[:, 0] + m, i[:, 1] + m], 1)]); RV = np.concatenate([A, B]); V = np.concatenate([V, RV]); N = np.concatenate([N, vnormal(RV, q)]); T = np.concatenate([T, q + n0])
            V, T, N = compact(V, T, N); g0 = f; f = lambda p: np.maximum.reduce([g0(p)] + [g(p) for g in cuts])
        s.P.append(dict(name=name, V=V, N=N, T=T, col=col, w=w, ao=ao)); s.solid.append((name, solid or f)); return f
    def put(s, name, V, T, col, w, N=None, solid=None, flip=False):
        T = T[:, ::-1] if flip else T; s.P.append(dict(name=name, V=V, N=vnormal(V, T) if N is None else N, T=T, col=col, w=w, ao=True))
        if solid: s.solid.append((name, solid))
    def lathe(s, name, prof, col, w, at, sx=1.0, sz=1.0, lift=None, n=48, solid=None, R=None):
        n = s.seg(n)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); P = np.array([[(np.sin(t) * r_ * sx, y_ + (lift(t, r_, y_) if lift else 0), np.cos(t) * r_ * sz) for t in a] for r_, y_ in prof]); V, T = sheet(P, True); V = V @ (np.eye(3) if R is None else R.T) + at; s.put(name, V, T, col, w, solid=solid)
    def ring(s, name, f, y, hw, off, col, w, n=72, tilt=0.0):   # 몸을 두르는 띠
        n = s.seg(n)
        a = np.linspace(0, 2 * np.pi, n, endpoint=False); D = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); rows = []
        for yy, o in ((-hw, off - 0.004), (-hw, off), (0, off), (hw, off), (hw, off - 0.004)):
            q = D * 0.4 + [0, y + yy, 0]
            for _ in range(70): q = q - D * np.maximum(f(q), 0)[:, None] * 0.7
            rows.append(q + D * o)
        V, T = sheet(np.array(rows), True); s.put(name, V, T, col, w)
    def strap(s, name, f, xs, hw, y0, col, w, off=0.004, yc=None, n=34, back=True, y1=None):  # 어깨를 넘어가는 띠
        n = s.seg(n); m8 = 8 if s.res < 1.4 else 4
        yc = s.sy - 0.16 * s.k if yc is None else yc
        for x0 in xs:
            rows = []
            for dx, o in ((-hw, off - 0.004), (-hw, off), (0, off), (hw, off), (hw, off - 0.004)):
                L = []
                for sg in ((1, -1) if back else (1,)):
                    ys = np.linspace(y0, yc, m8, endpoint=False); q = np.stack([np.full(m8, x0 + dx), ys, np.full(m8, 0.35 * sg)], 1); D = np.tile([0, 0, sg], (m8, 1)).astype(float); L.append((q, D) if sg > 0 else (q[::-1], D[::-1]))
                ph = np.linspace(0, np.pi if back else np.pi * (y1 or 0.5), n); D = np.stack([0 * ph, np.sin(ph), np.cos(ph)], 1); arc = (np.array([x0 + dx, yc, 0]) + D * 0.35, D); seq = [L[0], arc] + ([L[1]] if back else []); q = np.concatenate([a for a, _ in seq]); D = np.concatenate([b for _, b in seq])
                for _ in range(70): q = q - D * np.maximum(f(q), 0)[:, None] * 0.7
                rows.append(q + D * o)
            V, T = sheet(np.array(rows)); s.put(name, V, T, col, w, flip=True)

    # ── 뼈 무게 ──
    def w_rigid(s, b): return lambda V: [(b, np.ones(len(V)))]
    def w_body(s, V):
        k = s.k; out = {}
        def ad(b, w): out[b] = out.get(b, 0) + w
        rem = np.ones(len(V))
        for sg, n in ((1, 'Left'), (-1, 'Right')):
            q = (V * [sg, 1, 1]) - s.S; t = q @ s.d; perp = np.linalg.norm(q - t[:, None] * s.d, axis=1)
            wa = step(-0.045 * k, 0.075 * k, t) * step(-0.05 * k, 0.03 * k, V[:, 0] * sg - s.sx) * (1 - step(0.090 * k, 0.125 * k, perp)); wf = step(-0.045 * k, 0.045 * k, t - s.ua); wh = step(-0.015 * k, 0.02 * k, t - s.ua - s.fa)
            ad(n + 'Arm', wa * (1 - wf)); ad(n + 'ForeArm', wa * wf * (1 - wh)); ad(n + 'Hand', wa * wf * wh); rem = rem - wa
        up = step(s.hy + 0.02 * k, s.hy + 0.20 * k, V[:, 1]); ad('Spine', rem * up); ad('Hips', rem * (1 - up)); return list(out.items())
    def w_leg(s, V):
        k = s.k; L = step(-0.022 * k, 0.022 * k, V[:, 0]); wl = 1 - step(s.hy - 0.07 * k, s.hy + 0.05 * k, V[:, 1]); kn = 1 - step(s.ky - 0.055 * k, s.ky + 0.055 * k, V[:, 1]); out = [('Hips', 1 - wl)]
        for w, n in ((L, 'Left'), (1 - L, 'Right')): out += [(n + 'UpLeg', wl * w * (1 - kn)), (n + 'Leg', wl * w * kn)]
        return out
    def w_foot(s, V): L = V[:, 0] > 0; return [('LeftLeg', L * 1.0), ('RightLeg', (~L) * 1.0)]
    def w_neck(s, V): t = step(s.sy - 0.01 * s.k, s.chin + 0.02 * s.c, V[:, 1]); return [('Spine', 1 - t), ('Head', t)]

    # ── 머리 ──
    def head_f(s, p, nose=1.0, jaw_=0.0):
        c = s.c; y = s.chin; k = 0.05 * c; q = p.copy(); q[..., 0] = np.abs(q[..., 0]); f = lambda *a: np.array(a) * c
        sk = ell(p, (0, y + 0.212 * c, -0.012 * c), f(0.143, 0.150, 0.150)); jaw = ell(p, (0, y + 0.115 * c, 0.020 * c), f(0.103, 0.110, 0.110))
        ck = ell(q, ((0.060 - 0.010 * jaw_) * c, y + (0.108 + 0.008 * jaw_) * c, 0.062 * c), f(0.054, 0.052, 0.054) * (1 - 0.10 * jaw_) * s.cute); d = un(k, sk, jaw, ck)
        d = smin(d, ell(p, (0, y + 0.028 * c, (0.074 - 0.020 * min(1, jaw_ * 2)) * c), f(0.040, 0.028, 0.034)), 0.035 * c)
        if jaw_:   # 각진 턱: 귀밑 턱 모서리 + 넓은 턱끝
            j = jaw_; ang = ell(q, ((0.066 + 0.004 * j) * c, y + 0.078 * c, 0.012 * c), np.array([0.025 + 0.006 * j, 0.040, 0.054]) * c); chn = ell(p, (0, y + 0.025 * c, 0.068 * c), np.array([0.034 + 0.018 * j, 0.029, 0.036]) * c); bar = cone(q, ((0.067 + 0.004 * j) * c, y + 0.066 * c, 0.014 * c), (0.024 * c, y + 0.027 * c, 0.066 * c), 0.027 * c, 0.023 * c); d = un(0.030 * c, d, bar, ang); d = smin(d, chn, 0.030 * c)
        if s.slim:
            j = jaw_; sk = ell(p, (0, y + 0.214 * c, -0.012 * c), f(0.140, 0.148, 0.150)); mid = ell(p, (0, y + 0.135 * c, 0.018 * c), f(0.100 + 0.004 * j, 0.105, 0.106)); qs = p.copy(); qs[..., 0] = np.sqrt(qs[..., 0] ** 2 + (0.014 * c) ** 2) - 0.004 * c; low = cone(qs, ((0.048 + 0.012 * j) * c, y + 0.082 * c, 0.020 * c), ((0.010 + 0.007 * j) * c, y + 0.021 * c, 0.076 * c), (0.040 + 0.004 * j) * c, 0.0215 * c); d = un(0.045 * c, sk, mid, low)
            d = smin(d, cone(p, (0, y + 0.158 * c, 0.120 * c), (0, y + 0.116 * c, 0.1430 * c), 0.0080 * c, 0.0090 * c), 0.013 * c)
        else: d = smin(d, ell(p, (0, y + 0.128 * c, 0.143 * c), f(0.0175, 0.015, 0.019) * nose), 0.016 * c)
        ear = ell(q, (0.146 * c, y + 0.150 * c, -0.004 * c), f(0.017, 0.036, 0.026)); ear = smax(ear, -ell(q, (0.163 * c, y + 0.152 * c, 0.004 * c), f(0.010, 0.022, 0.014)), 0.006 * c)
        return smin(d, ear, 0.012 * c)
    def head(s, skin, nose=1.0, jaw=0.0, neck=1.0):
        c = s.c; y = s.chin; b = 0.19 * c; s.hf = lambda p: s.head_f(p, nose, jaw); s.add('head', s.hf, ((-b, y - 0.03 * c, -b), (b, y + 0.38 * c, b)), skin, s.w_rigid('Head'), 0.0115 * c)
        r = 0.052 * s.k * (0.9 + 0.1 * s.fat) * neck; nk = lambda p: cone(p, (0, s.sy - 0.03 * s.k, -0.012), (0, y + 0.06 * c, -0.012 * c), r * 1.12, r); s.add('neck', nk, ((-0.1, s.sy - 0.1, -0.1), (0.1, y + 0.10 * c, 0.1)), skin, s.w_neck, 0.014)
    def hair(s, style, col, under=None):
        c = s.c; y = s.chin; b = 0.24 * c
        def shell(p, t): return ell(p, (0, y + 0.214 * c, -0.016 * c), np.array([0.145 + t, 0.152 + t * 1.25, 0.152 + t]) * c)
        tri = lambda a_: np.abs((a_ % 1.0) * 2 - 1) * 2 - 1
        zg = 0.0 if style in ('perm', 'sparse') or s.res > 2.6 else 1.0
        def cut(p, cy, ry, rx=0.150, z=0.185, rz=0.165):
            a_ = np.arctan2(p[..., 0], p[..., 1] - y - cy * c); u_ = (a_ * 1.55 + 0.23) % 1.0; w_ = zg * c * (0.020 if style in ('messy', 'bowl', 'bob', 'tails') else 0.017) * (np.where(u_ < 0.72, u_ / 0.72, (1 - u_) / 0.28) ** 1.3 - 0.45) * np.clip(np.cos(a_) * 1.6 + 0.25, 0.10, 1) ; return ell(p, (0, y + cy * c, z * c), np.array([rx, ry, rz]) * c) + w_
        def q(p): u = p.copy(); u[..., 0] = np.abs(u[..., 0]); return u
        low = lambda yy: (lambda p: (y + yy * c) - p[..., 1] - zg * c * 0.0085 * tri(np.arctan2(p[..., 0], -p[..., 2]) * 1.7 + 0.3) * (style not in ('bowl', 'bob'))); neg = lambda fn, *a: (lambda p: -fn(p, *a)); earc = lambda p: -ell(q(p), (0.170 * c, y + 0.10 * c, 0.028 * c), np.array([0.07, 0.085, 0.052]) * c); cuts = []; f = None
        if style == 'short': f = lambda p: smin(shell(p, 0.012), ell(p, (-0.030 * c, y + 0.338 * c, 0.070 * c), np.array([0.105, 0.036, 0.070]) * c), 0.03 * c); cuts = [low(0.088), neg(cut, 0.110, 0.158), earc]
        elif style == 'bowl': f = lambda p: shell(p, 0.020) + 0.0030 * c * np.sin(p[..., 0] / c * 80) * np.clip(p[..., 2] / (0.1 * c), 0, 1) * np.clip((y + 0.33 * c - p[..., 1]) / (0.06 * c), 0, 1); cuts = [low(0.105), neg(cut, 0.080, 0.150, 0.128, 0.190, 0.155)]
        elif style == 'messy':
            tf_ = [((0.02, .352, -.03), (0.062, .402, -.052), .024, .002), ((-0.02, .352, -.03), (-0.050, .386, -.075), .022, .002), ((.128, .200, -.01), (.176, .148, .012), .036, .002), ((-.128, .200, -.01), (-.176, .148, .012), .036, .002), ((.108, .160, -.075), (.150, .092, -.092), .036, .002), ((-.108, .160, -.075), (-.150, .092, -.092), .036, .002), ((.045, .130, -.125), (.062, .070, -.158), .036, .002), ((-.045, .130, -.125), (-.062, .070, -.158), .036, .002), ((.150, .250, -.02), (.186, .222, -.03), .026, .002), ((-.150, .250, -.02), (-.186, .222, -.03), .026, .002)]; C3 = lambda a_: np.array([a_[0], 0, a_[2]]) * c + [0, y + a_[1] * c, 0]
            f = lambda p: un(0.014 * c, shell(p, 0.018) + 0.0034 * c * tri(np.arctan2(p[..., 0], p[..., 2]) * 2.4 + 0.2) * np.clip((y + 0.34 * c - p[..., 1]) / (0.10 * c), 0, 1), *[cone(p, C3(a_), C3(b_), ra * c, rb * c) for a_, b_, ra, rb in (tf_ if s.res < 2.6 else tf_[:4])]); cuts = [low(0.062), neg(cut, 0.084, 0.150, 0.136, 0.190, 0.155)]
        elif style == 'bob':
            f = lambda p: un(0.03 * c, shell(p, 0.026), ell(q(p), (0.128 * c, y + 0.110 * c, -0.012 * c), np.array([0.046, 0.115, 0.085]) * c), ell(p, (0, y + 0.115 * c, -0.090 * c), np.array([0.142, 0.115, 0.085]) * c)); cuts = [low(0.024), neg(cut, 0.075, 0.156, 0.120, 0.185, 0.150)]
        elif style == 'tails':
            def f(p): u = q(p); t = un(0.03 * c, ell(u, (0.185 * c, y + 0.215 * c, -0.035 * c), np.array([0.044, 0.044, 0.044]) * c), cone(u, (0.200 * c, y + 0.190 * c, -0.038 * c), (0.215 * c, y + 0.065 * c, -0.030 * c), 0.040 * c, 0.016 * c)); return smin(shell(p, 0.014), t, 0.010 * c)
            cuts = [lambda p: np.where(np.abs(p[..., 0]) > 0.158 * c, -1.0, (y + 0.100 * c) - p[..., 1]), neg(cut, 0.090, 0.152, 0.140)]
        elif style == 'tie': f = lambda p: un(0.02 * c, shell(p, 0.013), ell(p, (0, y + 0.115 * c, -0.185 * c), np.array([0.052, 0.050, 0.042]) * c)); cuts = [low(0.068), neg(cut, 0.105, 0.160, 0.140)]
        elif style == 'perm': f = lambda p: shell(p, 0.034) + 0.0150 * c * np.sin(p[..., 0] / c * 45) * np.sin(p[..., 1] / c * 45 + 1) * np.sin(p[..., 2] / c * 45 + 2); cuts = [low(0.070), neg(cut, 0.100, 0.156, 0.124, 0.190, 0.155)]
        else: f = lambda p: shell(p, 0.010); cuts = [low(0.085), neg(cut, 0.170, 0.180, 0.135, 0.165, 0.185), earc]
        if under: g0 = f; f = lambda p: smax(g0(p), p[..., 1] - (y + under * c), 0.03 * c)   # 모자 속은 눌러 둔다
        def shine(V):   # 결을 따라 끊기는 윤기 띠
            a_ = np.arctan2(V[:, 0], V[:, 2]); h_ = (V[:, 1] - y) / c; b_ = np.exp(-((h_ - (0.262 if under else 0.300) - 0.010 * tri(a_ * 3.1)) / 0.013) ** 2) * (tri(a_ * 5.3 + 0.2) > -0.25); st = 0.05 * tri(a_ * 8.0) * (style != 'perm'); return np.clip(rgb(col) * (1 + st)[:, None] + b_[:, None] * (np.array([0.30, 0.25, 0.22]) if col != GRAY else 0.12), 0, 1)
        s.haf = f; s.add('hair', f, ((-b * 1.15, y - 0.02 * c, -b), (b * 1.15, y + 0.42 * c, b)), col, s.w_rigid('Head'), 0.0125 * c, cuts=cuts, rim=0.020 * c / s.k); s.P[-1]['cf'] = shine
        if style == 'tails': s.add('tie', lambda p: ell(q(p), (0.166 * c, y + 0.214 * c, -0.032 * c), np.array([0.014, 0.027, 0.027]) * c), ((-b, y + 0.15 * c, -0.1 * c), (b, y + 0.27 * c, 0.05 * c)), 0xff5d73, s.w_rigid('Head'), 0.010 * c)
    # 얼굴 그림: 얼굴 앞면에 붙이는 얇은 조각들
    def face(s, look='smile', brow=0x2a1c14, iris=0x4a2c1a, lip=0xc8645f, blush=0.55, glasses=False, wrinkle=False, lash=False, es=1.0, eh=1.0, bw=1.0, anime=False):
        c = s.c; y = s.chin; ey = y + (0.158 if s.cute < 1.05 else 0.148) * c; ex = (0.056 if s.cute < 1.05 else 0.062) * c
        def disc(cx, cy, rx, ry, col, lay, grp=None, n=24, rot=0, al=1.0, arc=None, sq=2.0):
            t = np.linspace(0, 2 * np.pi, n, endpoint=False); ct, st = np.cos(t), np.sin(t); X = np.sign(ct) * np.abs(ct) ** (2 / sq) * rx; Y = np.sign(st) * np.abs(st) ** (2 / sq) * ry
            pts = [(0, 0)]; T = []
            for r_ in (0.5, 1.0): pts += list(zip(X * r_, Y * r_))
            for i in range(n): j = (i + 1) % n; T += [(0, 1 + i, 1 + j), (1 + i, 1 + n + i, 1 + n + j), (1 + i, 1 + n + j, 1 + j)]
            P = np.array(pts); R = np.array([[np.cos(rot), -np.sin(rot)], [np.sin(rot), np.cos(rot)]]); P = P @ R.T + [cx, cy]; s.decal(P, np.array(T), col, lay, grp, al)
        def stroke(pts, w, col, lay, grp=None, al=1.0):
            pts = np.array(pts, float); d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]; nn = np.stack([-d[:, 1], d[:, 0]], 1); m = len(pts); tp = np.sin(np.linspace(0.12, np.pi - 0.12, m)) ** 0.5
            P = np.concatenate([pts + nn * (w / 2 * tp)[:, None], pts - nn * (w / 2 * tp)[:, None]]); T = []
            for i in range(m - 1): T += [(i, m + i, m + i + 1), (i, m + i + 1, i + 1)]
            s.decal(P, np.array(T), col, lay, grp, al)
        cur = lambda x0, x1, y0, h, n=11: [(x0 + (x1 - x0) * t, y0 + h * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, n)]
        for sg in (1, -1):
            g = 'eyeL' if sg > 0 else 'eyeR'; x = sg * ex
            if look == 'happy': stroke(cur(x - 0.024 * c, x + 0.024 * c, ey - 0.006 * c, 0.017 * c), 0.0085 * c, 0x2b1c16, 2, g)
            else:
                e, h_ = es * c, es * eh * c; kd = s.cute > 1.05; iw, ih = (0.92, 0.96) if kd else (0.80, 0.92); sc = (0.86, 0.92) if kd else (0.92, 0.84) if anime else (1.0, 1.0); W_, H_ = 0.0245 * e * sc[0], 0.0285 * h_ * sc[1]; dk = lambda q_: int('%02x%02x%02x' % tuple(int(v_ * q_) for v_ in ((iris >> 16) & 255, (iris >> 8) & 255, iris & 255)), 16)
                disc(x, ey, W_, H_, 0xffffff, 1, g, sq=2.3); disc(x - sg * 0.0012 * c, ey - 0.0006 * c, W_ * iw, H_ * ih, dk(0.60), 2, g); disc(x - sg * 0.0012 * c, ey - H_ * 0.30, W_ * iw * 0.80, H_ * 0.58, dk(1.25), 3, g); disc(x - sg * 0.0012 * c, ey + H_ * 0.10, W_ * iw * 0.56, H_ * 0.54, 0x1c100c, 4, g)
                disc(x + W_ * 0.28, ey + H_ * 0.40, W_ * 0.25, H_ * 0.24, 0xffffff, 5, g, 14); disc(x - W_ * 0.26, ey - H_ * 0.38, W_ * 0.12, H_ * 0.12, 0xf6e4d8, 5, g, 10)
                if not anime: stroke([(x + (t - 0.5) * 0.056 * e, ey + 0.0185 * h_ + 0.0125 * (1 - (2 * t - 1) ** 2) * h_) for t in np.linspace(0, 1, 11)], 0.0072 * c, 0x2b1c16, 6, g)
                if anime: stroke([(x + (t - 0.5) * 2.15 * W_ + sg * 0.0012 * c, ey + H_ * (0.56 + 0.52 * (1 - (2 * t - 1) ** 2) - 0.10 * (t if sg > 0 else 1 - t))) for t in np.linspace(0, 1, 11)], 0.0070 * c, 0x2a1a14, 6, g); stroke([(x + (t - 0.5) * 1.5 * W_, ey + H_ * (1.36 + 0.16 * (1 - (2 * t - 1) ** 2))) for t in np.linspace(0, 1, 7)], 0.0022 * c, 0xb07a5c, 5, g); stroke([(x + (t - 0.5) * 1.1 * W_, ey - H_ * 1.03) for t in np.linspace(0, 1, 6)], 0.0024 * c, 0x8a5a44, 5, g)
                if lash: X_ = W_ * 0.98; stroke([(x + sg * X_, ey + H_ * 0.55), (x + sg * (X_ + 0.005 * c), ey + H_ * 0.66), (x + sg * (X_ + 0.0095 * c), ey + H_ * 0.92)], 0.0050 * c, 0x2b1c16, 6, g)
            tl = {'firm': 0.0085, 'calm': 0.0020, 'say': 0.0070, 'worry': -0.010}.get(look, 0) * c; by = ey + ((0.049 if look not in ('firm', 'calm', 'say') else 0.0445) + (0.008 if s.cute > 1.05 else 0)) * c
            stroke([(x + sg * (t - 0.5) * 0.054 * c, by + tl * (t * 2 - 1) + 0.0055 * c * (1 - (2 * t - 1) ** 2)) for t in np.linspace(0, 1, 11)], 0.0098 * c * bw, brow, 2)
            if blush: disc(sg * 0.082 * c, y + 0.104 * c, 0.022 * c, 0.0145 * c, 0xff8f86, 1, None, 20, 0, blush * 0.55)
            if wrinkle: stroke(cur(x - 0.018 * c, x + 0.018 * c, ey - 0.036 * c, -0.005 * c), 0.0035 * c, 0xb98a6c, 1, None, 0.8)
        my = y + 0.080 * c; M_ = 'mouth'
        if look in ('smile', 'happy'):
            n = 13; t = np.linspace(0, 1, n); w = 0.031 * c; top = [(-w + 2 * w * u, my + 0.002 * c - 0.0035 * c * (1 - (2 * u - 1) ** 2)) for u in t]; bot = [(-w + 2 * w * u, my + 0.002 * c - 0.021 * c * (1 - (2 * u - 1) ** 2) ** 0.8) for u in t]
            T = [];
            for i in range(n - 1): T += [(i, n + i, n + i + 1), (i, n + i + 1, i + 1)]
            s.decal(np.array(top + bot), np.array(T), 0x8c2f33, 1, M_); mid = [(a[0], a[1] * 0.62 + b[1] * 0.38) for a, b in zip(top, bot)]; s.decal(np.array(top + mid)[:, :] * [0.88, 1], np.array(T), 0xffffff, 2, M_)
        elif look == 'laugh':
            n = 15; t = np.linspace(0, 1, n); w = 0.036 * c; e_ = 1 - (2 * t - 1) ** 2; tp = my + 0.010 * c - 0.004 * c * e_; bt = my + 0.010 * c - 0.036 * c * e_ ** 0.7; xx = -w + 2 * w * t; T = [q_ for i in range(n - 1) for q_ in ((i, n + i, n + i + 1), (i, n + i + 1, i + 1))]
            pl = lambda a_, b_, m_, cc, ly: s.decal(np.array(list(zip(xx * m_, a_)) + list(zip(xx * m_, b_))), np.array(T), cc, ly, M_); pl(tp, bt, 1, 0x7d2a2c, 1); pl(tp, tp * 0.76 + bt * 0.24, 0.90, 0xffffff, 2); pl(tp * 0.36 + bt * 0.64, bt * 0.97 + tp * 0.03, 0.62, 0xe8837f, 2); stroke(list(zip(xx, tp)), 0.0030 * c, 0x5a2420, 3, M_)
        elif look == 'calm': stroke(cur(-0.027 * c, 0.027 * c, my + 0.003 * c, -0.0075 * c), 0.0052 * c, 0xa8584c, 2, M_); stroke(cur(-0.011 * c, 0.011 * c, my - 0.017 * c, -0.002 * c), 0.0030 * c, 0xdcA88a, 1)
        elif look == 'worry': stroke(cur(-0.020 * c, 0.020 * c, my - 0.008 * c, 0.007 * c), 0.0065 * c, lip, 2, M_)
        elif look == 'say':
            disc(0, my - 0.004 * c, 0.022 * c, 0.0165 * c, 0x7d2a2c, 1, M_, sq=2.4); disc(0, my + 0.0055 * c, 0.0175 * c, 0.0042 * c, 0xffffff, 2, M_, sq=3); disc(0, my - 0.0135 * c, 0.013 * c, 0.005 * c, 0xd9706c, 2, M_)
        elif look == 'open': disc(0, my - 0.004 * c, 0.013 * c, 0.016 * c, 0x8c2f33, 2, M_)
        else: stroke(cur(-0.021 * c, 0.021 * c, my, -0.0045 * c), 0.0062 * c, lip, 2, M_)
        if anime and s.cute > 1.05: stroke([(-0.004 * c, y + 0.1175 * c), (0, y + 0.1160 * c), (0.004 * c, y + 0.1175 * c)], 0.0030 * c, 0xe0a587, 2)
        elif anime:   # 콧날 선 · 콧볼 그늘
            stroke([(0.0085 * c, y + 0.143 * c), (0.0115 * c, y + 0.126 * c), (0.0065 * c, y + 0.1155 * c)], 0.0030 * c, 0xc98a68, 2)
        if wrinkle:
            for sg in (1, -1): stroke([(sg * 0.036 * c, y + 0.112 * c), (sg * 0.046 * c, y + 0.098 * c), (sg * 0.049 * c, y + 0.080 * c)], 0.0030 * c, 0xc08d6e, 1); stroke([(sg * 0.084 * c, y + 0.150 * c), (sg * 0.093 * c, y + 0.1445 * c)], 0.0026 * c, 0xc08d6e, 1); stroke([(sg * 0.083 * c, y + 0.142 * c), (sg * 0.091 * c, y + 0.134 * c)], 0.0024 * c, 0xc08d6e, 1)
        if glasses:
            for sg in (1, -1):
                a = np.linspace(0, 2 * np.pi, 33); ro, ri = 0.037 * c, 0.0325 * c; P = np.concatenate([np.stack([sg * ex + np.cos(a) * r_, ey + np.sin(a) * r_ * 0.92], 1) for r_ in (ro, ri)]); T = []
                for i in range(32): T += [(i, i + 1, 33 + i), (i + 1, 34 + i, 33 + i)]
                s.decal(P, np.array(T), 0x3a3f4a, 9)
            stroke([(-0.02 * c, ey + 0.004 * c), (0, ey + 0.009 * c), (0.02 * c, ey + 0.004 * c)], 0.005 * c, 0x3a3f4a, 9)
    def decal(s, P, T, col, lay, grp=None, al=1.0):
        z = np.full(len(P), 0.30 * s.c); q = np.stack([P[:, 0], P[:, 1], z], 1)
        for _ in range(60): q[:, 2] -= np.maximum(s.hf(q), -0.01) * 0.75
        q0 = q.copy(); N = grad(s.hf, q); q = q + N * (0.0006 + 0.00055 * lay) * s.c; a, b, d = (q[T[:, i]] for i in range(3)); fl = np.cross(b - a, d - a)[:, 2] < 0; T = T.copy(); T[fl] = T[fl][:, ::-1]
        c = rgb(col)
        if al < 1: r = np.clip(np.linalg.norm((P - P[0]) / np.maximum(np.abs(P - P[0]).max(0), 1e-9), axis=1), 0, 1); a_ = (al * (1 - r))[:, None]; C = c * a_ + rgb(s.skin) * (1 - a_)
        else: C = np.tile(c, (len(P), 1))
        s.dec.append(dict(V=q, N=N, T=T, C=C, grp=grp))

    # ── 옷 ──
    def torso(s, t=0.0, low=None):
        k, r = s.k, s.r; sy, hy = s.sy, s.hy; H = sy - hy
        def f(p):
            ch = ell(p, (0, hy + H * 0.70, -0.004 * k), (s.sx * 0.94 + 0.006 * r + t, H * 0.46 + t, 0.104 * r + t)); wa = ell(p, (0, hy + H * 0.34, 0.004 * k), (s.sx * 0.80 * (0.6 + 0.4 * s.fat) + t, H * 0.42 + t, 0.098 * r + t)); hp = ell(p, (0, hy + 0.02 * k, 0), (s.hx * 1.0 + 0.066 * r + t, 0.125 * k + t, 0.106 * r + t))
            qq = p.copy(); qq[..., 0] = np.abs(qq[..., 0]); sh = cone(qq, (0, sy + 0.004 * k, -0.006 * k), (s.sx * 0.86, sy - 0.040 * k, -0.006 * k), 0.060 * r + t, 0.047 * r + t); nb = cone(p, (0, sy - 0.02 * k, -0.01), (0, sy + 0.035 * k, -0.01), 0.075 * r + t, 0.052 * r + t); return un(0.055 * k, ch, wa, hp, sh, nb)
        return f
    def arm(s, r0, r1, r2, t=0.0, end=1.0):
        def f(p):
            q = p.copy(); q[..., 0] = np.abs(q[..., 0]); W = s.S + s.d * (s.ua + s.fa) * end
            if end <= s.ua / (s.ua + s.fa): return cone(q, s.S, W, r0 + t, r1 + t)
            return smin(cone(q, s.S, s.E, r0 + t, r1 + t), cone(q, s.E, W, r1 + t, r2 + t), 0.012 * s.k)
        return f
    def fold(s, p, yl=None, amp=1.0):   # 소매(팔꿈치·손목)와 밑단에 잡히는 주름
        if s.res > 2.6: return 0.0
        k = s.k; q = p.copy(); q[..., 0] = np.abs(q[..., 0]); v = q - s.S; h_ = v @ s.d; pr = np.sqrt(np.maximum((v * v).sum(-1) - h_ * h_, 0)); G = lambda x, m, w: np.exp(-((x - m) / w) ** 2); an = np.arctan2(p[..., 2], q[..., 0] - s.S[0] - h_ * s.d[0]); on = (pr < 0.10 * k) & (h_ > 0.04 * k)
        a_ = on * (G(h_, s.ua, 0.055 * k) * 1.0 + G(h_, (s.ua + s.fa) * 0.92, 0.050 * k) * 0.8 + G(h_, 0.075 * k, 0.035 * k) * 0.5) * np.sin(h_ * 105 / k + 1.3 * np.sin(an + 0.6) + an * 0.5)
        if yl is not None: a_ = a_ + (~on) * G(p[..., 1], yl + 0.045 * k, 0.060 * k) * 0.9 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 5 + p[..., 1] * 62 / k)
        return a_ * 0.0036 * k * amp
    def lfold(s, p, ye):   # 바지 주름(무릎 · 발목)
        if s.res > 2.6: return 0.0
        k = s.k; an = np.arctan2(p[..., 2], np.abs(p[..., 0]) - s.hx); G = lambda m, w: np.exp(-((p[..., 1] - m) / w) ** 2); return 0.0020 * k * (G(s.ky, 0.060 * k) + 0.9 * G(ye + 0.045 * k, 0.050 * k) + 0.5 * G(s.hy - 0.06 * k, 0.03 * k)) * np.sin(p[..., 1] * 88 / k + 1.5 * np.sin(an + 0.8))
    def top(s, col, sleeve=1.0, low=-0.02, t=0.0, name='shirt', flare=0.0, collar=None, puff=0.0, cuffw=0.0):
        k, r = s.k, s.r; tf = s.torso(t + puff); u = t + puff; full = sleeve > 0.99 or sleeve > 0.9; a = s.arm(0.053 * r, 0.044 * r + (0.004 * k if not full else 0), 0.040 * r, u); yl = s.hy + low * k; end = min(sleeve, 0.985); hip = s.hip_f(0.007 * k + u) if low < 0.02 else None
        def q_(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return q
        def cutarm(p):
            v = q_(p) - s.S; h_ = v @ s.d; pr = np.sqrt(np.maximum((v * v).sum(-1) - h_ * h_, 0)); return np.where((pr < 0.13 * k) & (h_ > 0.1 * k), h_ - (s.ua + s.fa) * end, -1.0)
        def bodyf(p):
            d = tf(p); return smin(d, hip(p) - flare * np.clip((s.hy + 0.10 * k - p[..., 1]) / (0.2 * k), 0, 1), 0.03 * k) if hip else d
        s.bodyf = bodyf; f = lambda p: smin(bodyf(p), a(p), 0.032 * k) + s.fold(p, yl if low < 0.02 else None)
        x = s.W[0] + 0.09; s.add(name, f, ((-x, yl - 0.07, -0.24 * r), (x, s.sy + 0.10 * k, 0.24 * r)), col, s.w_body, 0.0165 if s.res > 1.4 else 0.0125, cuts=[lambda p: np.where((np.abs(p[..., 0]) > s.sx + 0.045 * k) & (cutarm(p) > -(s.ua + s.fa)) & (cutarm(p) != -1.0), -1.0, yl - p[..., 1]), lambda p: np.where(p[..., 1] > s.sy - 0.03 * k, 0.064 * r + (u * 0.6) - np.sqrt(p[..., 0] ** 2 + (p[..., 2] - 0.004 * k) ** 2), -1.0), cutarm])
        if collar is not None:
            cy = s.sy + 0.030 * k; g = lambda p: (np.sqrt(p[..., 0] ** 2 + ((p[..., 2] + 0.010)) ** 2) - (0.0735 * r + (cy - p[..., 1]) * 0.30)) * 0.95; tl = lambda p: 0.16 * p[..., 2]
            s.add('collar', g, ((-0.13 * r, s.sy - 0.08 * k, -0.13 * r), (0.13 * r, s.sy + 0.13 * k, 0.13 * r)), collar, s.w_neck_low, 0.0125, cuts=[lambda p: p[..., 1] + tl(p) - (cy + 0.030 * k), lambda p: (cy - 0.026 * k) - p[..., 1] - tl(p), lambda p: np.where(p[..., 2] > 0, (p[..., 1] - s.sy + 0.03 * k) * 0.42 - np.abs(p[..., 0]) + 0.004 * k, -1.0)], rim=0.010)
        return f
    def hip_f(s, t=0.0, wide=1.0):
        k, r = s.k, s.r; L = s.legs_f(0.083 * r, 0.060 * r * wide, 0.056 * r * wide, t, -1.0); return lambda p: smin(ell(p, (0, s.hy + 0.035 * k, 0), (s.hx + 0.070 * r + t, 0.118 * k + t, 0.110 * r + t)), L(p), 0.05 * k)
    def w_neck_low(s, V): return [('Spine', np.ones(len(V)))]
    def arms_skin(s, skin, frm):
        k, r = s.k, s.r; a = s.arm(0.047 * r, 0.038 * r, 0.029 * r)
        x = s.W[0] + 0.07; s.add('arms', a, ((-x, s.W[1] - 0.07, -0.08), (x, s.S[1] + 0.08, 0.08)), skin, s.w_body, 0.0145, cuts=[lambda p: (s.ua + s.fa) * (frm - 0.10) - (np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1) - s.S) @ s.d], rim=0)
    def hands(s, col, big=1.0, cuff=None):
        k = s.k ** 0.7 * big; R = rotz(A35); O = s.W  # 손 좌표: y 위 = 팔 쪽
        def loc(p): q = p.copy(); q[..., 0] = np.abs(q[..., 0]); return (q - O) @ R
        def f(p):
            q = loc(p); pm = ell(q, (0, -0.045 * k, 0.002), (0.024 * k, 0.047 * k, 0.040 * k)); fs = []
            for i, z in enumerate((0.029, 0.0105, -0.0085, -0.026)):
                L = (0.060, 0.068, 0.064, 0.052)[i]; a = np.array((0.002, -0.070, z)) * k; m = a + np.array((-0.006, -L * 0.55, 0.0)) * k; e = m + np.array((-0.017, -L * 0.42, 0)) * k; fs.append(smin(cone(q, a, m, 0.0122 * k, 0.0116 * k), cone(q, m, e, 0.0116 * k, 0.0102 * k), 0.004 * k))
            th = un(0.008 * k, cone(q, np.array((-0.004, -0.028, 0.030)) * k, np.array((-0.012, -0.062, 0.053)) * k, 0.0150 * k, 0.0125 * k), cone(q, np.array((-0.012, -0.062, 0.053)) * k, np.array((-0.020, -0.086, 0.050)) * k, 0.0125 * k, 0.0108 * k))
            d = pm
            for g in fs: d = smin(d, g, 0.0085 * k)
            d = smin(d, th, 0.013 * k); return smin(d, cone(q, (0, 0.03 * k, 0), (0, -0.03 * k, 0), 0.029 * s.r, 0.027 * k), 0.018 * k)
        c0 = O + s.d * 0.07 * k; b = 0.115 * k; F = lambda V: [('LeftHand', (V[:, 0] > 0) * 1.0), ('RightHand', (V[:, 0] <= 0) * 1.0)]
        V, N, T = surface(f, c0 - b, c0 + b, 0.0082 * k * s.res); m = np.array([-1, 1, 1]); s.solid.append(('hands', f))
        s.P.append(dict(name='hands', V=np.concatenate([V, V * m]), N=np.concatenate([N, N * m]), T=np.concatenate([T, T[:, ::-1] + len(V)]), col=col, w=F, ao=True))
        if cuff is not None:
            g = lambda p: np.sqrt(loc(p)[..., 0] ** 2 + loc(p)[..., 2] ** 2) - 0.0455 * s.r; s.add('cuff', g, ((-s.W[0] - 0.09, s.W[1] - 0.10, -0.08), (s.W[0] + 0.09, s.W[1] + 0.14, 0.08)), cuff, s.w_body, 0.0125, cuts=[lambda p: np.abs(p[..., 0]) * 0 + loc(p)[..., 1] - 0.036 * s.k, lambda p: 0.002 * s.k - loc(p)[..., 1]])
    def legs_f(s, r0, r1, r2, t=0.0, yend=None):
        k = s.k; ye = s.ay if yend is None else yend
        def f(p):
            q = p.copy(); q[..., 0] = np.abs(q[..., 0]); h = np.array([s.hx, s.hy - 0.01 * k, 0]); n = np.array([s.hx * 1.02, s.ky, 0.006 * k]); a = np.array([s.hx * 1.02, s.ay - 0.05 * k, -0.006 * k]); d = smin(cone(q, h, n, r0 + t, r1 + t), cone(q, n, a, r1 + t, r2 + t), 0.03 * k); return smax(d, ye - p[..., 1], 0.008 * k)
        return f
    def pants(s, col, end=None, wide=1.0, belt=None):
        k, r = s.k, s.r; ye = (0.050 * k) if end is None else end; L = s.legs_f(0.083 * r, 0.060 * r * wide, 0.056 * r * wide, 0, -1.0); b = s.hx + 0.14 * r
        def f(p):
            hp = ell(p, (0, s.hy + 0.035 * k, 0), (s.hx + 0.070 * r, 0.118 * k, 0.110 * r)); d = smin(hp, L(p), 0.035 * k) + s.lfold(p, ye); return smax(d, -(np.abs(p[..., 0]) - 0.0035 * k + np.clip((p[..., 1] - s.hy + 0.10 * k), 0, 1) * 1.2), 0.012 * k)
        s.add('pants', f, ((-b, ye - 0.05, -0.15 * r), (b, s.hy + 0.18 * k, 0.15 * r)), col, s.w_leg, 0.0165 if s.res > 1.4 else 0.0130, cuts=[lambda p: ye - p[..., 1], lambda p: p[..., 1] - (s.hy + 0.10 * k)])
        if belt is not None:
            hp = lambda p: ell(p, (0, s.hy + 0.075 * k, 0.002), (s.hx + 0.070 * r, 0.34 * k, 0.110 * r)); s.ring('belt', hp, s.hy + 0.082 * k, 0.019 * k, 0.006 * k, belt, s.w_rigid('Hips')); z = 0.116 * r
            s.add('buckle', lambda p: rbox(p, (0, s.hy + 0.082 * k, z), (0.022 * k, 0.016 * k, 0.007), 0.004), ((-0.04, s.hy + 0.04 * k, z - 0.02), (0.04, s.hy + 0.12 * k, z + 0.02)), 0xd9dde3, s.w_rigid('Hips'), 0.0065)
    def legs_skin(s, skin):
        r = s.r; s.add('legs', s.legs_f(0.070 * r, 0.050 * r, 0.037 * r, 0, 0.03 * s.k), ((-s.hx - 0.1 * r, 0.0, -0.1 * r), (s.hx + 0.1 * r, s.hy + 0.05, 0.1 * r)), skin, s.w_leg, 0.0155)
    def socks(s, col, top_=0.16): r = s.r; f = s.legs_f(0.070 * r, 0.050 * r, 0.041 * r, 0.002, 0.03 * s.k); s.add('socks', lambda p: f(p) - 0.003, ((-s.hx - 0.09, 0.0, -0.09), (s.hx + 0.09, (top_ + 0.06) * s.k, 0.09)), col, s.w_leg, 0.013, cuts=[lambda p: p[..., 1] - top_ * s.k])
    def shoes(s, col, sole, big=1.0, kind='shoe'):
        k = s.k * big
        def base(p, t=0.0):
            q = p.copy(); q[..., 0] = np.abs(q[..., 0]) - s.hx * 1.04 - 0.004 * k; toe = ell(q, (0, 0.036 * k, 0.088 * k), (0.047 * k + t, 0.044 * k + t, 0.070 * k + t)); heel = ell(q, (0, 0.040 * k, -0.026 * k), (0.041 * k + t, 0.050 * k + t, 0.052 * k + t)); mid = ell(q, (0, 0.045 * k, 0.028 * k), (0.041 * k + t, 0.046 * k + t, 0.075 * k + t)); return un(0.03 * k, toe, heel, mid), q
        def up(p):
            d, q = base(p); ank = cone(q, (0, 0.05 * k, -0.014 * k), (0, (0.135 if kind == 'boot' else 0.092) * k, -0.010 * k), 0.043 * k, 0.045 * k); d = smin(d, smax(ank, p[..., 1] - (0.128 if kind == 'boot' else 0.084) * k, 0.01 * k), 0.025 * k); return smax(d, 0.017 * k - p[..., 1], 0.003 * k)
        def so(p): d, q = base(p, 0.005 * k); return smax(smax(d, p[..., 1] - 0.022 * k, 0.003 * k), -p[..., 1], 0.003 * k)
        b = ((-s.hx - 0.09 * k, -0.012, -0.11 * k), (s.hx + 0.09 * k, 0.17 * k, 0.19 * k)); s.add('shoes', up, b, col, s.w_foot, 0.0125); s.add('sole', so, (b[0], (b[1][0], 0.045 * k, b[1][2])), sole, s.w_foot, 0.0125)
        if kind == 'sneaker' and s.res < 2.5:
            def lace(p): d, q = base(p, 0.0035 * k); ln = np.minimum.reduce([np.abs(q[..., 2] - z * k) for z in (0.045, 0.062, 0.079)]) - 0.0042 * k; return smax(smax(d, ln, 0.002), smax(np.abs(q[..., 0]) - 0.022 * k, 0.050 * k - p[..., 1], 0.002), 0.002)
            s.add('lace', lace, b, 0xffffff, s.w_foot, 0.0068)
    def skirt(s, col, ln=0.20):
        k, r = s.k, s.r; y1 = s.hy + 0.08 * k; y0 = y1 - ln * 1.35 * k
        def f(p): u = np.clip((y1 - p[..., 1]) / (y1 - y0), 0, 1); a = np.arctan2(p[..., 2], p[..., 0]); R = 0.128 * r + 0.075 * k * u + 0.0065 * k * u * np.sin(a * 14); return (np.sqrt((p[..., 0] / 1.12) ** 2 + (p[..., 2] / 0.96) ** 2) - R) * 0.85
        b = 0.30 * k; s.add('skirt', f, ((-b, y0 - 0.05, -b), (b, y1 + 0.05, b)), col, lambda V: [('Hips', np.ones(len(V)))], 0.0145, cuts=[lambda p: y0 - p[..., 1], lambda p: p[..., 1] - y1], rim=0.02)
    def vest(s, col, silver=0xe9eef2, bands=True, zipc=0x9db52a, t=0.016):
        k = s.k; tf = s.torso(t * k); y0 = s.hy + 0.108 * k; u = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
        hole = lambda p: -cone(u(p), s.S + np.array([0.030, -0.030, 0]) * k, s.S + np.array([0.20, 0.03, 0]) * k, 0.082 * s.r, 0.082 * s.r); yv = s.sy - (0.150 if bands else 0.120) * k; nk = lambda p: np.maximum(np.minimum(((p[..., 1] - yv) * 0.56 - np.sqrt(p[..., 0] ** 2 + (0.004 * k) ** 2)) * 0.87, p[..., 2] + 0.012 * k), -ell(p, (0, s.sy + 0.050 * k, -0.005 * k), np.array([0.082, 0.072, 0.11]) * k)); s.vf = tf; s.vcut = (hole, nk)
        s.add('vest', tf, ((-0.30 * k, y0 - 0.05, -0.24 * s.r), (0.30 * k, s.sy + 0.12 * k, 0.24 * s.r)), col, s.w_vest, 0.0145, cuts=[lambda p: y0 - p[..., 1], hole, nk], rim=0.014, pipe=(0x20242c if bands else 0x10182c if zipc != 0xe8d9b0 else 0x4c4088 if col == 0x6d5fa8 else 0x47523a, 0.0040)); H = s.sy - s.hy
        yt = yv; Z = np.array([[(x * k, y_, 0.35) for x in (-0.0042, 0.0042)] for y_ in np.linspace(y0, yt, 18)])
        q, T = sheet(Z)
        for _ in range(70): q[:, 2] -= np.maximum(tf(q), 0) * 0.7
        q[:, 2] += 0.0022 * k; s.put('zip', q, T, zipc, s.w_vest)
        if bands:
            ys = (s.hy + H * 0.33, s.hy + H * 0.54); hw = 0.0165 * k
            for y_ in ys: s.ring('band', tf, y_, hw, 0.0032 * k, silver, s.w_vest)
            s.strap('band', tf, (s.sx * 0.60, -s.sx * 0.60), 0.0155 * k, ys[1] + hw * 0.6, silver, s.w_vest, off=0.0030 * k)
        elif not bands and zipc == 0xe8d9b0: s.add('pouch', lambda p: rbox(u(p), (0.072 * k, s.hy + H * 0.36, 0.118 * s.r + t * k), (0.036 * k, 0.034 * k, 0.018 * k), 0.010 * k), ((-0.13 * k, s.hy, 0.05), (0.13 * k, s.sy, 0.2 * s.r)), 0x5b4d94 if col == 0x6d5fa8 else 0x4e5a3d, s.w_vest, 0.0115)
    def quilt(s, col, t=0.014, st=0.052):   # 누빔 조끼 줄
        k = s.k; tf = s.torso(t * k); y0 = s.hy + 0.112 * k
        for fr in (1, -1):
            for m in (1, -1):
                for b in np.arange(-0.6, 0.6, st) * k:
                    X = np.linspace(-0.17, 0.17, 30) * k; Y = s.hy + 0.25 * k + b + m * X * 1.15; q = np.stack([X, Y, np.full(30, 0.35 * fr)], 1)
                    for _ in range(60): q[:, 2] -= fr * np.maximum(tf(q), 0) * 0.7
                    ok = (Y > y0) & (np.abs(tf(q)) < 0.02) & (s.vcut[0](q) < -0.006) & (s.vcut[1](q) < -0.006) & (np.abs(X) > (0.006 * k if fr > 0 else -1)); N = grad(tf, q); i = 0
                    while i < 30:
                        if not ok[i]: i += 1; continue
                        j = i
                        while j + 1 < 30 and ok[j + 1] and not (X[j] < 0 < X[j + 1] and fr > 0): j += 1
                        if j - i > 1: w_ = np.array([0.0011, 0.0011, 0]) * k * [-m, 1, 0]; A = q[i:j + 1] + N[i:j + 1] * 0.0012 * k; V, T = sheet(np.array([A - w_, A + w_])); s.put('quilt', V, T, col, s.w_vest, flip=(fr * 1) > 0)
                        i = j + 1
    def pockets(s, col, flap):   # 조끼 주머니 셋(아래 둘 · 가슴 하나)과 덮개
        k = s.k; H = s.sy - s.hy; z = lambda x, y_: s.surf_z(x, y_, 0.016 * k)
        for i, (x, y_, w_, h_) in enumerate(((0.088, 0.395, 0.043, 0.044), (-0.088, 0.395, 0.043, 0.044), (-0.086, 0.715, 0.031, 0.036))):
            X, Y = x * k * s.sx / (0.19 * k), s.hy + H * y_; Z = z(X, Y); R = rotz(0) @ np.array([[np.cos(a_), 0, np.sin(a_)], [0, 1, 0], [-np.sin(a_), 0, np.cos(a_)]]) if (a_ := X * 2.6) is not None else None
            s.add('pocket', lambda p, X=X, Y=Y, Z=Z, w_=w_, h_=h_, R=R: rbox(p, (X, Y, Z), (w_ * k, h_ * k, 0.013 * k), 0.007 * k, R), ((X - 0.09 * k, Y - 0.08 * k, Z - 0.05), (X + 0.09 * k, Y + 0.08 * k, Z + 0.05)), col, s.w_vest, 0.0115)
            s.add('flap', lambda p, X=X, Y=Y, Z=Z, w_=w_, h_=h_, R=R: rbox(p, (X + 0.004 * np.sin(X * 2.6), Y + h_ * 0.62 * k, Z + 0.004 * k), ((w_ + 0.003) * k, h_ * 0.34 * k, 0.0145 * k), 0.006 * k, R), ((X - 0.09 * k, Y - 0.08 * k, Z - 0.05), (X + 0.09 * k, Y + 0.09 * k, Z + 0.05)), flap, s.w_vest, 0.0105)
    def surf_z(s, x, y_, t, sg=1):
        f = s.torso(t); q = np.array([[x, y_, 0.35 * sg]])
        for _ in range(80): q[:, 2] -= sg * np.maximum(f(q), 0) * 0.7
        return float(q[0, 2])
    def gear(s):   # 허리띠에 찬 것: 무전기 · 봉집 · 가죽집(모양만)
        k = s.k; y0 = s.hy + 0.082 * k; X = s.hx + 0.076 * s.r; w = s.w_rigid('Hips')
        s.add('gear', lambda p: un(0.004, rbox(p, (X + 0.012 * k, y0 - 0.030 * k, 0.030 * k), (0.015 * k, 0.050 * k, 0.024 * k), 0.007 * k), rbox(p, (-X - 0.014 * k, y0 - 0.050 * k, 0.004 * k), (0.016 * k, 0.075 * k, 0.026 * k), 0.009 * k), cone(p, (X * 0.86 + 0.018 * k, y0 - 0.085 * k, 0.072 * k), (X * 0.86 + 0.018 * k, y0 + 0.045 * k, 0.072 * k), 0.013 * k, 0.012 * k)), ((-X - 0.06 * k, y0 - 0.16 * k, -0.06 * k), (X + 0.06 * k, y0 + 0.09 * k, 0.12 * k)), 0x1b1d23, w, 0.0100)
        s.add('gear2', lambda p: cone(p, (X + 0.014 * k, y0 + 0.02 * k, 0.040 * k), (X + 0.020 * k, y0 + 0.105 * k, 0.042 * k), 0.0050 * k, 0.0036 * k), ((X - 0.02 * k, y0, 0.02 * k), (X + 0.05 * k, y0 + 0.13 * k, 0.07 * k)), 0x1b1d23, w, 0.0058)
    def patch(s, off=0.0):   # 왼팔 표장(모양만 — 남색 바탕 금빛 날개꼴)
        k = s.k; e1 = np.array([np.cos(A35), np.sin(A35), 0]); o = s.S + s.d * 0.115 * k + e1 * (0.0500 * s.r + off); R = np.stack([e1, s.d, np.array([0, 0, 1.0])], 1)
        for nm, c_, sc, q0 in (('patch', 0x1d2f57, (0.007, 0.036, 0.032), 0.0), ('patch', 0xe9bd45, (0.006, 0.013, 0.024), 0.0032)):
            s.add(nm, lambda p, sc=sc, q0=q0: ell((p - o - e1 * q0 * k) @ R, (0, 0, 0), np.array(sc) * k), (o - 0.055 * k, o + 0.055 * k), c_, s.w_body, 0.0078)
    def crease(s, col):   # 바지 칼주름
        k = s.k; L = s.legs_f(0.083 * s.r, 0.060 * s.r, 0.056 * s.r, 0, -1.0)
        for sg in (1, -1):
            q, T = sheet(np.array([[(sg * s.hx * 1.02 + x * k, y_, 0.3) for x in (-0.0022, 0.0022)] for y_ in np.linspace(0.075 * k, s.hy - 0.07 * k, 22)]))
            for _ in range(80): q[:, 2] -= np.maximum(L(q), 0) * 0.7
            q[:, 2] += 0.0012 * k; s.put('crease', q, T, col, s.w_leg)
    def collarpts(s, col):   # 셔츠 깃 두 장
        k = s.k; tf = s.torso(0.003 * k)
        for sg in (1, -1):
            A, B, C_, D = np.array([0.006, 0.026]), np.array([0.052, 0.050]), np.array([0.070, 0.004]), np.array([0.036, -0.046]); G = []
            for v in np.linspace(0, 1, 7): G.append([((1 - u) * ((1 - v) * A + v * D) + u * ((1 - v) * B + v * C_)) for u in np.linspace(0, 1, 6)])
            G = np.array(G) * k; q = np.concatenate([G[..., :1] * sg, G[..., 1:] + s.sy, np.full(G.shape[:2] + (1,), 0.35)], -1); q, T = sheet(q)
            for _ in range(70): q[:, 2] -= np.maximum(tf(q), 0) * 0.7
            q[:, 2] += 0.0125 * k; s.put('collarpt', q, T, col, s.w_vest, flip=sg > 0)
    def tiestripe(s, col):
        k = s.k; tf = s.torso(0.003 * k)
        for i in range(5):
            y0 = s.sy - (0.055 + 0.030 * i) * k; hw = float(np.interp(y0, [s.sy - 0.215 * k, s.sy - 0.08 * k, s.sy - 0.03 * k], [0.0200, 0.0145, 0.0100])) * k; q, T = sheet(np.array([[(x * hw, y0 + x * 0.008 * k + d_ * k, 0.35) for x in np.linspace(-0.92, 0.92, 5)] for d_ in (-0.0028, 0.0028)]))
            for _ in range(70): q[:, 2] -= np.maximum(tf(q), 0) * 0.7
            q[:, 2] += 0.0092 * k; s.put('tiestripe', q, T, col, s.w_vest)
    def w_vest(s, V): up = step(s.hy + 0.02 * s.k, s.hy + 0.20 * s.k, V[:, 1]); return [('Spine', up), ('Hips', 1 - up)]
    def label(s, y, w, h, back, tag, z=0.0):  # 글자판(UV 있음) — 표면을 따라 휜 판
        f = s.vf if hasattr(s, 'vf') else s.torso(0.004); sg = -1 if back else 1; nx, ny = 12, 5; X, Y = np.meshgrid(np.linspace(-w / 2, w / 2, nx), np.linspace(-h / 2, h / 2, ny)); q = np.stack([X.ravel() + z, Y.ravel() + y, np.full(X.size, 0.4 * sg)], 1)
        for _ in range(80): q[:, 2] -= sg * np.maximum(f(q), 0) * 0.7
        N = grad(f, q); q = q + N * 0.0045; uv = np.stack([(X.ravel() / w + 0.5) if not back else (0.5 - X.ravel() / w), Y.ravel() / h + 0.5], 1); T = []
        for j in range(ny - 1):
            for i in range(nx - 1): a = j * nx + i; T += [(a, a + 1, a + nx + 1), (a, a + nx + 1, a + nx)] if not back else [(a, a + nx + 1, a + 1), (a, a + nx, a + nx + 1)]
        s.dec.append(dict(V=q, N=N, T=np.array(T), uv=uv, grp='label:' + tag, C=np.ones((len(q), 3)), bone='Spine'))

    # ── 모자 · 소품 ──
    def cap_police(s, top_col, band=0x14161b):
        c = s.c; y = s.chin; yb = y + 0.268 * c; T = rotx(-0.10); w = s.w_rigid('Head'); o = np.array([0, yb, -0.010 * c]); L = lambda p: (p - o) @ T
        bnd = lambda p: (lambda q: smax((np.sqrt((q[..., 0] / 1.0) ** 2 + (q[..., 2] / 1.04) ** 2) - 0.158 * c), np.abs(q[..., 1] - 0.018 * c) - 0.024 * c, 0.006 * c))(L(p))
        def crown(p):
            q = L(p); lift = np.clip(q[..., 2] / (0.2 * c), -1, 1) * 0.016 * c; u = np.clip((q[..., 1] - 0.036 * c) / (0.062 * c), 0, 1); rr = np.sqrt((q[..., 0] / 1.02) ** 2 + (q[..., 2] / 1.10) ** 2); return smax((rr - (0.160 + 0.044 * np.sin(u * 1.5)) * c) * 0.8, np.abs(q[..., 1] - 0.070 * c - lift) - 0.036 * c, 0.026 * c)
        def visor(p):
            q = L(p); rr = np.sqrt((q[..., 0] / 1.0) ** 2 + ((q[..., 2] - 0.045 * c) / 0.98) ** 2); drop = 0.004 * c - np.clip(q[..., 2] - 0.09 * c, 0, 1) * 0.42; d = smax(rr - 0.160 * c, np.abs(q[..., 1] - drop) - 0.0052 * c, 0.004 * c); return smax(d, 0.075 * c - q[..., 2], 0.004 * c)
        up = lambda t, r_, y_: np.cos(t) * 0.080 * r_ * np.clip((y_ - 0.034 * c) / (0.03 * c), 0, 1)
        s.lathe('crown', [(r_ * c, y_ * c) for r_, y_ in ((0.158, 0.034), (0.166, 0.044), (0.182, 0.058), (0.197, 0.074), (0.2045, 0.086), (0.2065, 0.094), (0.2035, 0.101), (0.194, 0.1055), (0.165, 0.110), (0.12, 0.1145), (0.06, 0.117), (0.0005, 0.1175))], top_col, w, o, 1.02, 1.10, up, 64, crown, T); s.lathe('piping', [(r_ * c, y_ * c) for r_, y_ in ((0.2035, 0.0895), (0.2085, 0.0915), (0.2095, 0.0945), (0.2085, 0.0975), (0.2025, 0.0995))], 0xe3e7ee, w, o, 1.02, 1.10, up, 64, None, T)
        s.lathe('band', [(r_ * c, y_ * c) for r_, y_ in ((0.150, -0.008), (0.1580, -0.007), (0.1595, -0.003), (0.1600, 0.038), (0.1590, 0.043), (0.150, 0.044))], band, w, o, 1.0, 1.04, None, 64, bnd, T)
        nq = 44; Q = []; tq = []
        for i in range(nq):   # 바둑판 무늬 띠(두 줄)
            for j in range(2):
                if (i + j) % 2: continue
                a0, a1 = 2 * np.pi * i / nq, 2 * np.pi * (i + 1) / nq; y0_, y1_ = (0.0175 + 0.0095 * j) * c, (0.0270 + 0.0095 * j) * c; b_ = len(Q); Q += [(np.sin(a_) * 0.1612 * c, y_, np.cos(a_) * 0.1612 * 1.04 * c) for y_ in (y0_, y1_) for a_ in (a0, a1)]; tq += [(b_, b_ + 1, b_ + 3), (b_, b_ + 3, b_ + 2)]
        s.put('checker', np.array(Q) @ T.T + o, np.array(tq), 0xdfe4ea, w)
        A = np.linspace(-1.22, 1.22, s.seg(41)); ro = lambda a: 0.158 + 0.070 * np.cos(a / 1.22 * np.pi / 2) ** 0.75; rows = []
        for u_, th in ((0, 0.003), (0.35, 0.0045), (0.7, 0.0045), (0.95, 0.0035), (1.0, 0.0), (0.95, -0.0035), (0.6, -0.004), (0, -0.004)):
            rr = [0.156 + (ro(a) - 0.156) * u_ for a in A]; rows.append([(np.sin(a) * r_ * c, (-0.004 + th - (r_ - 0.156) * 0.62) * c, np.cos(a) * r_ * 1.04 * c) for a, r_ in zip(A, rr)])
        V, t_ = sheet(np.array(rows)); s.put('visor', V @ T.T + o, t_, 0x101116, w, solid=visor)
        tb = np.linspace(0, 2 * np.pi, 9 if s.res < 1.4 else 6)[:-1]; V, t_ = sheet(np.array([[(np.sin(a) * (0.1625 + 0.0052 * np.cos(p_)) * c, (0.004 + 0.0062 * np.sin(p_)) * c, np.cos(a) * (0.1625 + 0.0052 * np.cos(p_)) * 1.04 * c) for p_ in tb] for a in np.linspace(-1.28, 1.28, s.seg(41))]), True); s.put('cord', V @ T.T + o, t_, 0xe0b23a, w, flip=True)
        s.add('stud', lambda p: (lambda q: ell(np.concatenate([np.abs(q[..., :1]), q[..., 1:]], -1), (0.1565 * c, 0.004 * c, 0.047 * c), np.array([0.008, 0.009, 0.009]) * c))(L(p)), ((-0.18 * c, yb - 0.03 * c, -0.02 * c), (0.18 * c, yb + 0.04 * c, 0.10 * c)), 0xe9bd45, w, 0.0062 * c)
        def badge(p):  # 앞 표장 — 상세 문양 없이 금색 방패꼴
            q = L(p); u = q - np.array([0, 0.060 * c, 0.196 * c]); u = u * [1, 1, 1]; v = np.concatenate([np.abs(u[..., :1]), u[..., 1:]], -1); f_ = lambda *a_: np.array(a_) * c
            return un(0.005 * c, ell(u, f_(0, -0.004, 0), f_(0.013, 0.019, 0.010)), ell(u, f_(0, 0.018, 0.003), f_(0.007, 0.008, 0.007)), cone(v, f_(0.008, 0.004, 0), f_(0.036, 0.020, -0.004), 0.0085 * c, 0.0050 * c), cone(v, f_(0.008, -0.004, 0), f_(0.029, 0.007, -0.004), 0.0080 * c, 0.0045 * c), cone(v, f_(0.004, -0.018, 0), f_(0.018, -0.020, -0.003), 0.0065 * c, 0.0040 * c))
        s.add('badge', badge, ((-0.07 * c, yb + 0.00 * c, 0.15 * c), (0.07 * c, yb + 0.14 * c, 0.26 * c)), 0xe9bd45, w, 0.0058 * c)
    def cap_ball(s, col, badge=True):  # 지역경찰 근무모(야구모자 꼴)
        c = s.c; y = s.chin; yb = y + 0.245 * c; w = s.w_rigid('Head'); b = 0.25 * c
        dome = lambda p: ell(p, (0, yb - 0.005 * c, -0.014 * c), np.array([0.163, 0.150, 0.170]) * c)
        s.add('dome', dome, ((-b, yb - 0.18 * c, -b), (b, yb + 0.19 * c, b)), col, w, 0.0145 * c, cuts=[lambda p: yb - 0.004 * c - p[..., 1] + 0.12 * p[..., 2]]); A = np.linspace(-1.15, 1.15, s.seg(41)); rows = []
        for u_, th in ((0, 0.004), (0.35, 0.0045), (0.7, 0.0045), (0.95, 0.0035), (1.0, 0.0), (0.95, -0.0035), (0.6, -0.004), (0, -0.004)):
            rr = [0.150 + (0.082 * np.cos(a / 1.15 * np.pi / 2) ** 0.7) * u_ for a in A]; rows.append([(np.sin(a) * r_ * 1.02 * c, (0.020 + th - (r_ - 0.150) * 0.28 - (np.sin(a) * r_) ** 2 * 1.3) * c, np.cos(a) * r_ * 1.05 * c - 0.012 * c) for a, r_ in zip(A, rr)])
        V, t_ = sheet(np.array(rows)); s.put('bill', V + [0, yb, 0], t_, col, w, solid=lambda p: ell(p, (0, yb - 0.004 * c, 0.13 * c), np.array([0.13, 0.012, 0.10]) * c)); s.lathe('button', [(0.0, 0.0), (0.012 * c, 0.001 * c), (0.010 * c, 0.007 * c), (0.0005, 0.009 * c)], col, w, np.array([0, yb + 0.143 * c, -0.014 * c]), n=16)
        if badge: s.add('badge', lambda p: ell(p, (0, yb + 0.062 * c, 0.142 * c), np.array([0.026, 0.019, 0.012]) * c), ((-0.05 * c, yb + 0.03 * c, 0.11 * c), (0.05 * c, yb + 0.10 * c, 0.17 * c)), 0xe9bd45, w, 0.0065 * c)
    def cap_kid(s, col):  # 유치원 노란 모자(챙 둘레)
        c = s.c; y = s.chin; yb = y + 0.250 * c; w = s.w_rigid('Head'); b = 0.27 * c
        o = np.array([0, yb, -0.014 * c]); P = lambda a: [(r_ * c, y_ * c) for r_, y_ in a]; th = np.linspace(0, np.pi / 2, 12)
        s.lathe('dome', P([(0.170 * np.cos(t), -0.004 + 0.152 * np.sin(t)) for t in th[:-1]] + [(0.0005, 0.148)]), col, w, o, 1.0, 1.035, n=56, solid=lambda p: ell(p, (0, yb - 0.010 * c, -0.014 * c), np.array([0.170, 0.158, 0.176]) * c))
        s.lathe('brim', P([(0.160, -0.004), (0.166, -0.006), (0.200, -0.020), (0.222, -0.030), (0.2265, -0.028), (0.226, -0.0235), (0.200, -0.0105), (0.170, 0.003), (0.160, 0.004)]), col, w, o, 1.0, 1.02, n=56, solid=lambda p: ell(p, (0, yb - 0.016 * c, -0.014 * c), np.array([0.224, 0.014, 0.226]) * c)); s.lathe('ribbon', P([(0.166, 0.003), (0.1735, 0.004), (0.1725, 0.018), (0.1690, 0.030), (0.160, 0.031)]), 0x2f6fe0, w, o, 1.0, 1.035, n=56)
    def bag(s, col, col2):
        k = s.k; z = -0.085 * s.r; yc = (s.sy + s.hy) / 2 + 0.05 * k; h = (s.sy - s.hy) * 0.50; body = lambda p: rbox(p, (0, yc, z - 0.066 * k), (0.118 * k, h, 0.062 * k), 0.045 * k); w = s.w_rigid('Spine')
        s.add('bag', body, ((-0.16 * k, yc - h - 0.04, z - 0.16 * k), (0.16 * k, yc + h + 0.04, z + 0.03 * k)), col, w, 0.0145); s.add('pocket', lambda p: rbox(p, (0, yc - h * 0.36, z - 0.128 * k), (0.088 * k, h * 0.42, 0.022 * k), 0.018 * k), ((-0.12 * k, yc - h, z - 0.18 * k), (0.12 * k, yc + 0.02, z - 0.08 * k)), col2, w, 0.0125)
        tf = s.torso(0.008 * k); s.strap('strap', tf, (0.085 * k, -0.085 * k), 0.0150 * k, s.hy + (s.sy - s.hy) * 0.30, col2, s.w_vest, off=0.005 * k)
    def epaulet(s, col, bar=0xe9eef5):
        k = s.k; w = s.w_vest
        tf = s.torso(0.004 * k)
        for sg in (1, -1):
            X = np.linspace(s.sx * 0.62, s.sx * 1.02, 8); Z = np.array([-0.026, -0.026, 0.0, 0.026, 0.026]) * k - 0.006 * k; q = np.array([[(sg * x, s.sy + 0.25, z) for x in X] for z in Z]); q, T = sheet(q)
            for _ in range(70): q[:, 1] -= np.maximum(tf(q), 0) * 0.7
            of = np.repeat(np.array([-0.002, 0.008, 0.009, 0.008, -0.002]) * k, 8); q[:, 1] += of; s.put('epau', q, T, col, w, flip=sg > 0)
    def tie_(s, col):
        k = s.k; tf = s.torso(0.003 * k); ys = np.array([-0.24, -0.215, -0.15, -0.08, -0.018, -0.013, 0.014, 0.030]) * k + s.sy; hw = np.array([0.001, 0.025, 0.023, 0.019, 0.0125, 0.0165, 0.0215, 0.0175]) * k; of = np.array([5, 5, 5, 5, 5, 11, 13, 11]) * 0.001 * k; q = np.array([[(x * h_, y_, 0.35) for x in (-1, -0.8, 0, 0.8, 1)] for y_, h_ in zip(ys, hw)]); q, T = sheet(q)
        for _ in range(70): q[:, 2] -= np.maximum(tf(q), 0) * 0.7
        q[:, 2] += np.repeat(of, 5) + np.tile(np.array([-0.004, 0, 0.002, 0, -0.004]) * k, 8); s.put('necktie', q, T, col, s.w_vest)
    def jacket(s, col, hood=None, long=0.0, band=None, t=0.022, seam=None, zipc=0x3a4152):   # 두꺼운 겉옷(방한복 · 우의)
        k = s.k; pf = 0.006 * k if seam else 0.0; base = s.top
        s.top(col, 1.0, low=-0.05 - long, t=t * k, name='coat', flare=(0.03 if long else 0.012)); tf = s.bodyf; s.vf = tf; H = s.sy - s.hy
        q, T = sheet(np.array([[(x * k, y_, 0.4) for x in (-0.006, 0.006)] for y_ in np.linspace(s.hy - (0.04 + long) * k, s.sy - 0.01 * k, 26)]))
        for _ in range(80): q[:, 2] -= np.maximum(tf(q), 0) * 0.7
        q[:, 2] += 0.0025 * k; s.put('zip', q, T, zipc, s.w_vest)
        if band is not None:
            for y_ in (s.hy + H * 0.24, s.hy + H * 0.48): s.ring('band', tf, y_, 0.0170 * k, 0.0034 * k, band, s.w_vest)
            for v in (0.36, 0.60): s.armband(band, v, t * k + 0.0035 * k)
        if seam:   # 누빔 줄
            for v in (0.10, 0.34, 0.60, 0.74): s.ring('seam', tf, s.hy + H * v, 0.0028 * k, 0.0016 * k, seam, s.w_vest)
        nk = lambda p: (np.sqrt(p[..., 0] ** 2 + (p[..., 2] + 0.006) ** 2) - (0.098 * s.r + (s.sy + 0.03 * k - p[..., 1]) * 0.25)) * 0.95
        s.add('neckup', nk, ((-0.17 * s.r, s.sy - 0.10 * k, -0.17 * s.r), (0.17 * s.r, s.sy + 0.18 * k, 0.17 * s.r)), hood or col, s.w_neck_low, 0.0135, cuts=[lambda p: p[..., 1] + 0.20 * p[..., 2] - (s.sy + 0.072 * k), lambda p: s.sy - 0.035 * k - p[..., 1]], rim=0.02)
    def armband(s, col, v, off):
        k, r = s.k, s.r; L = (s.ua + s.fa) * v; d = s.d; e1 = np.array([np.cos(A35), np.sin(A35), 0]); e2 = np.array([0, 0, 1.0]); R = np.interp(L, [0, s.ua, s.ua + s.fa], [0.053 * r, 0.044 * r, 0.040 * r]) + off; a = np.linspace(0, 2 * np.pi, 28, endpoint=False)
        for sg in (1, -1):
            P = np.array([[(s.S + d * (L + h_ * k) + (e1 * np.cos(t) + e2 * np.sin(t)) * (R + o)) * [sg, 1, 1] for t in a] for h_, o in ((-0.016, -0.004), (-0.016, 0), (0.016, 0), (0.016, -0.004))]); V, T = sheet(P, True); s.put('band', V, T, col, s.w_body, flip=sg < 0)
    def scarf(s, col):
        k, r = s.k, s.r; f = lambda p: un(0.012 * k, *[ell(p, (0, s.sy + (0.030 + 0.034 * i) * k, 0.006 * k), np.array([0.094 - 0.006 * i, 0.028, 0.096 - 0.006 * i]) * r) for i in range(2)]); s.add('scarf', f, ((-0.13 * r, s.sy - 0.03 * k, -0.13 * r), (0.13 * r, s.sy + 0.12 * k, 0.13 * r)), col, s.w_neck_low, 0.0125)
    def earmuff(s, col):
        c = s.c; y = s.chin; q = lambda p: np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1); s.add('muff', lambda p: ell(q(p), (0.158 * c, y + 0.150 * c, -0.002 * c), np.array([0.026, 0.046, 0.044]) * c), ((-0.2 * c, y + 0.09 * c, -0.06 * c), (0.2 * c, y + 0.21 * c, 0.06 * c)), col, s.w_rigid('Head'), 0.0095 * c)
    def capcover(s, col):   # 비 덮개 — 모자 윗부분을 감싼 것
        pass
    def snowcap(s):
        c = s.c; o = np.array([0, s.chin + 0.268 * c, -0.010 * c]); f = lambda p: (lambda q: smax(ell(q, (0, 0.108 * c, 0), np.array([0.176, 0.026, 0.188]) * c) + 0.004 * c * np.sin(q[..., 0] / c * 45) * np.cos(q[..., 2] / c * 38), 0.100 * c - q[..., 1], 0.006 * c))((p - o) @ rotx(-0.10)); s.add('snow', f, ((-0.22 * c, s.H - 0.12 * c, -0.24 * c), (0.22 * c, s.H + 0.10 * c, 0.24 * c)), 0xffffff, s.w_rigid('Head'), 0.0125 * c)
        k = s.k; tf = s.torso(0.024 * k)
        g = lambda p: ell(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1), (s.sx * 0.80, s.sy + 0.046 * k, -0.006 * k), np.array([0.058, 0.016, 0.050]) * k); s.add('snow', g, ((-s.sx - 0.09 * k, s.sy, -0.08 * k), (s.sx + 0.09 * k, s.sy + 0.09 * k, 0.07 * k)), 0xffffff, s.w_neck_low, 0.0105)
    def rib(s, col, low, t):   # 니트 밑단·소매단·목단(한 톤 짙게)
        k = s.k; dk = int(''.join('%02x' % int(((col >> z_) & 255) * 0.86) for z_ in (16, 8, 0)), 16); s.ring('stripe', s.bodyf, s.hy + (low + 0.016) * k, 0.016 * k, 0.0022 * k, dk, s.w_body); s.armband(dk, 0.93, t + 0.0022 * k)
    def trim(s, col, y=None, hw=0.012, off=0.0035, f=None):  # 가로 줄무늬
        k = s.k; tf = f or s.bodyf; s.ring('stripe', tf, y, hw * k, off * k, col, s.w_vest)

    # ── 모으기 ──
    def bake(s):
        PT = []; Vs, Ns, Ts, Cs, Bi, Bw = [], [], [], [], [], []; n = 0; big = [f for nm, f in s.solid if nm not in ('lace', 'cord', 'badge', 'buckle', 'stud')]
        def weights(V, w):
            W = np.zeros((len(V), len(BONES)))
            for b, x in w(V): W[:, BI[b]] += x
            W /= np.maximum(W.sum(1, keepdims=True), 1e-9); o = np.argsort(-W, 1)[:, :3]; g = np.take_along_axis(W, o, 1); g /= g.sum(1, keepdims=True); return o, g
        for q in s.P:
            V, N = q['V'], q['N']; c = q['cf'](V) if 'cf' in q else np.tile(rgb(q['col']), (len(V), 1)); occ = np.zeros(len(V))
            for d_, g in ((0.018, 0.50), (0.045, 0.32), (0.095, 0.24)):   # 그늘: 바깥으로 나가 보고 남의 살·옷이 가까우면 어둡게
                D = np.min(np.stack([f(V + N * d_ * s.k) for f in big]), 0); occ += g * np.clip(1 - D / (d_ * s.k), 0, 1)
            c = c * (1 - np.clip(occ, 0, 0.92)[:, None] * np.array([0.36, 0.40, 0.34])); o, g = weights(V, q['w']); Vs.append(V); Ns.append(N); Ts.append(q['T'] + n); Cs.append(c); Bi.append(o); Bw.append(g); PT.append([q['name'], n, len(V)]); n += len(V)
        dec = {}
        for d in s.dec:
            g = d['grp']
            if g is None:
                V = d['V']; o = np.zeros((len(V), 3), int); o[:, 0] = BI['Head']; w = np.zeros((len(V), 3)); w[:, 0] = 1; Vs.append(V); Ns.append(d['N']); Ts.append(d['T'] + n); Cs.append(d['C']); Bi.append(o); Bw.append(w); n += len(V)
            else:
                e = dec.setdefault(g, dict(V=[], N=[], T=[], C=[], uv=[], n=0, bone=d.get('bone', 'Head'))); e['V'].append(d['V']); e['N'].append(d['N']); e['T'].append(d['T'] + e['n']); e['C'].append(d['C']); e['uv'].append(d.get('uv', np.zeros((len(d['V']), 2)))); e['n'] += len(d['V'])
        b64 = lambda a: base64.b64encode(a.tobytes()).decode(); V = np.concatenate(Vs); N = np.concatenate(Ns); T = np.concatenate(Ts); C = np.concatenate(Cs); O = np.concatenate(Bi); W = np.concatenate(Bw)
        assert len(V) < 65536; q = 2.4 / 32767; w8 = np.round(W * 255).astype(int); w8[:, 0] += 255 - w8.sum(1)
        out = dict(schema='tg-person/1', H=round(s.H, 4), skin=s.skin, parts=PT, cols={q['name']: q['col'] for q in s.P}, top=round(float(V[:, 1].max()), 4), q=q, n=len(V), tris=len(T), bones=[[b, PARENT[i], [round(float(x), 5) for x in s.bones[b]]] for i, b in enumerate(BONES)], headBox=[[round(float(x), 4) for x in v] for v in ((-0.15 * s.c, s.chin, -0.165 * s.c), (0.15 * s.c, s.H, 0.165 * s.c))],
                   pos=b64(np.round(V / q).astype('<i2')), nor=b64(np.round(N * 127).astype('i1')), col=b64(np.round(np.clip(C, 0, 1) * 255).astype('u1')), si=b64(O.astype('u1')), sw=b64(w8.astype('u1')), idx=b64(T.astype('<u2')), groups={})
        for g, e in dec.items():
            V = np.concatenate(e['V']); cen = V.mean(0); out['groups'][g] = dict(bone=e['bone'], c=[round(float(x), 5) for x in cen], pos=b64(np.round((V - cen) / q).astype('<i2')), nor=b64(np.round(np.concatenate(e['N']) * 127).astype('i1')), col=b64(np.round(np.concatenate(e['C']) * 255).astype('u1')), idx=b64(np.concatenate(e['T']).astype('<u2')), uv=b64(np.round(np.concatenate(e['uv']) * 65535).astype('<u2')) if g.startswith('label') else '')
        return out


SKIN, SKIN2, SKIN3 = 0xf9d8bb, 0xfddfc6, 0xf2cdb0
HAIR, GRAY = 0x3b2820, 0xb9bec7

def cop_face(s, look, female, old, hair, brow):
    s.slim = True; s.head(SKIN, 0.62, *((0.55, 1.06) if not female else (0.0, 0.92))); s.hair('tie' if female else 'short', hair, 0.300); s.face(look, lash=female, brow=brow, wrinkle=old, blush=0.0 if not female else 0.3, anime=True, iris=0x5c3524, **(dict(es=1.02, eh=0.92, bw=0.86) if not female else dict(es=1.20, eh=1.04, bw=0.64)))
def cop_body(female, old, res, head=(0.292, 0.284)):
    s = Person(1.78 if not female else 1.68, head[1 if female else 0], sh=0.182 if not female else 0.156, hip=0.088 if not female else 0.084, leg=0.495, res=res, fat=(1.0 if not female else 0.90) * (1.05 if old else 1.0), neck=0.070, arm=0.440); s.skin = SKIN; return s

def officer(res, look='calm', female=False, old=False, hair=HAIR, brow=0x2a1c14, wear='base', kidlike=False):
    if kidlike:   # 꼬마 경찰(명예경찰 차림 어린이)
        s = Person(1.20, 0.385, sh=0.116, hip=0.057, leg=0.42, fat=1.10, res=res, neck=0.026, arm=0.42); s.cute = 1.16; s.skin = SKIN2; s.head(SKIN2, 0.9); s.hair('bob' if female else 'short', hair, 0.300); s.face('smile', lash=female, blush=1.0, es=1.2)
    else: s = cop_body(female, old, res); cop_face(s, look, female, old, hair, brow)
    k = s.k; H = s.sy - s.hy; Y = 0xd6f23a; NV = 0x1d2f57
    if wear in ('cold', 'snow'):   # 두꺼운 형광 방한복 · 목도리 · 귀마개
        s.jacket(Y, hood=NV, band=0xe9eef2, t=0.026, seam=0xb9d328); s.scarf(NV); s.earmuff(NV); s.patch(0.026 * k)
    elif wear == 'rain': s.jacket(0xe4f754, hood=0xe4f754, long=0.20, band=0xe9eef2, t=0.022)
    else:
        if wear == 'hot': s.top(0xf7f9fc, 0.40, low=0.080, collar=0xe3e9f4, t=0.003 * k); s.arms_skin(s.skin, 0.36)
        else: s.top(0xf7f9fc, 1.0, low=0.080, collar=0xe3e9f4)
        s.epaulet(0x1a2136); s.tie_(NV); s.tiestripe(0x8fa3cf); s.collarpts(0xf4f7fc); s.vest(Y, zipc=0x20242c); s.patch()
        if not kidlike: s.pockets(Y, 0xc9e62f)
    s.pants(0x232d4a, belt=0x15171c if wear in ('base', 'hot') else None); s.crease(0x36446b)
    if wear in ('base', 'hot') and not kidlike: s.gear()
    s.shoes(0x17191e, 0x0c0d10, 1.0 if not kidlike else 1.1, kind='boot' if wear in ('snow', 'rain', 'cold') else 'shoe'); s.hands(0xffffff, 1.06, cuff=0xffffff if wear not in ('hot',) else None); s.cap_police(0xfbfcfe if wear != 'rain' else 0xe9f1f8)
    if wear == 'snow': s.snowcap()
    s.label(s.hy + H * 0.735, 0.245 * k * s.sx / (0.186 * k), 0.108 * k * s.sx / (0.186 * k), True, 'back'); s.label(s.hy + H * 0.700, 0.098 * k * s.sx / (0.186 * k), 0.052 * k * s.sx / (0.186 * k), False, 'front', 0.086 * k * s.sx / (0.186 * k)); return s

def patrol(res, look='calm', female=False, old=False, hair=HAIR, brow=0x2a1c14):  # 지역경찰(지구대) — 게임 지구대 화면의 파란 셔츠·남색 모자를 잇는다
    s = cop_body(female, old, res); cop_face(s, look, female, old, hair, brow); k = s.k; H = s.sy - s.hy
    s.top(0x6b93c4, 1.0, low=0.080, collar=0x6b93c4); s.epaulet(0x1a2136); s.vest(0x1c2a4a, bands=False, zipc=0x0d1424); s.pockets(0x22325a, 0x1a2747); s.patch(); s.pants(0x232d4a, belt=0x15171c); s.crease(0x36446b); s.gear(); s.shoes(0x17191e, 0x0c0d10, kind='boot'); s.hands(SKIN, 1.0); s.cap_ball(0x1c2a4a)
    s.label(s.hy + H * 0.735, 0.235 * k, 0.100 * k, True, 'police'); s.label(s.hy + H * 0.700, 0.092 * k, 0.034 * k, False, 'policef', 0.086 * k); return s

def kid(res, girl=False, look='laugh', H=1.24, bagc=(0x3b6fd1, 0xffc93c)):
    s = Person(H, 0.395, sh=0.114, hip=0.057, leg=0.415, fat=1.10, res=res, neck=0.026, arm=0.41); s.cute = 1.16; s.skin = SKIN2; s.head(SKIN2, 0.45); s.hair('tails' if girl else 'messy', 0x4a3022); s.face(look, lash=girl, blush=0.8, es=1.12, iris=0x5a3a2a, anime=True, bw=0.52)
    if girl: s.top(0xffffff, 0.34, low=0.02); s.skirt(0xff6f91, 0.17); s.pants(0xff6f91, end=s.hy - 0.05 * s.k)
    else: s.top(0x3f8cff, 0.36, low=-0.055, t=0.004, flare=0.010); s.trim(0xffffff, s.hy + (s.sy - s.hy) * 0.62, 0.013); s.trim(0xffffff, s.hy + (s.sy - s.hy) * 0.47, 0.008); s.pants(0x2b3550, end=s.ky + 0.045 * s.k, wide=1.25)
    s.arms_skin(SKIN2, 0.34); s.legs_skin(SKIN2); s.socks(0xffffff, 0.20); s.shoes(0xef4056 if not girl else 0xffffff, 0xffffff if not girl else 0xff6f91, 1.12, 'sneaker'); s.hands(SKIN2, 1.08); s.bag(*bagc); return s

def tot(res, girl=False, look='calm'):
    s = Person(1.03, 0.385, sh=0.092, hip=0.052, leg=0.365, fat=1.30, res=res, neck=0.014, arm=0.39); s.cute = 1.26; s.skin = SKIN2; s.head(SKIN2, 0.35); s.hair('bob' if girl else 'bowl', 0x3a271d, 0.305); s.face(look, blush=0.9, lash=girl, es=1.14, iris=0x5a3a2a, anime=True, bw=0.48); s.cap_kid(0xffd23f)
    tc = 0x6fc3ff if not girl else 0xffa3bb; s.top(tc, 0.96, low=-0.05, t=0.006, flare=0.010); s.rib(tc, -0.05, 0.006); s.pants(0xffd23f if not girl else 0xff7fa0, wide=1.10); s.shoes(0xffffff, 0x6fc3ff, 1.18, 'sneaker'); s.hands(SKIN2, 1.0); s.bag(0x7ed08a if not girl else 0xffd23f, 0x4aa85c if not girl else 0xf29f1f); return s

def adult(res, girl=False, look='calm', top=None, pants=0x39404f, hair=HAIR):
    s = Person(1.74 if not girl else 1.63, 0.290 if not girl else 0.282, hip=0.086, leg=0.49, arm=0.44, neck=0.062, sh=0.171 if not girl else 0.146, res=res, fat=1.0 if not girl else 0.88); s.skin = SKIN; s.slim = True; s.head(SKIN, 0.62, 0.45 if not girl else 0.0, 1.0 if not girl else 0.90); s.hair('bob' if girl else 'short', hair); s.face(look, lash=girl, anime=True, iris=0x5c3524, bw=0.8 if not girl else 0.62, es=1.04 if not girl else 1.18, blush=0.2)
    tc = top or (0x3f8f6c if not girl else 0xf2a65a); s.top(tc, 0.97, low=-0.050, t=0.007, flare=0.004); s.rib(tc, -0.050, 0.007); s.pants(pants, wide=1.0); s.shoes(0xf3f4f6, 0xffffff, 1.0, 'sneaker'); s.hands(SKIN, 1.0)
    H = s.sy - s.hy
    for v in ((0.62, 0.50) if not girl else (0.30, 0.42, 0.54, 0.66)): s.trim(0xf6f7f9, s.hy + H * v, 0.011 if not girl else 0.007)
    return s

def elder(res, girl=False, look='happy'):
    s = Person(1.62 if not girl else 1.53, 0.300, sh=0.164 if not girl else 0.148, res=res, fat=1.10 if not girl else 1.14, leg=0.475); s.skin = SKIN3; s.head(SKIN3, 0.8); s.hair('perm' if girl else 'sparse', GRAY); s.face(look, brow=0xb9bcc2, wrinkle=True, glasses=not girl, blush=0.5)
    s.top(0x9a7bbd if girl else 0x8a7a5c, 0.99, low=-0.10, t=0.007, flare=0.016); s.pants(0x5b5f6b if not girl else 0x6b4f7d, wide=1.08); s.shoes(0x5a4636, 0x3a2d22); s.hands(SKIN3, 1.0); s.vest(0x6d5fa8 if girl else 0x5e6b4a, bands=False, zipc=0xe8d9b0, t=0.014)
    if s.res < 1.4: s.quilt(0x564890 if girl else 0x4a563a)
    return s

WEAR = {}
for _w in ('base', 'cold', 'hot', 'rain', 'snow'):
    for _k, _a in (('m', {}), ('f', dict(female=True)), ('mo', dict(old=True, hair=GRAY, brow=0x9a9da4)), ('fo', dict(old=True, female=True, hair=GRAY, brow=0x9a9da4)), ('k', dict(kidlike=True)), ('kf', dict(kidlike=True, female=True))): WEAR['op_%s_%s' % (_k, _w)] = (lambda r, a=_a, w=_w: officer(r, wear=w, **a))
KINDS = dict(WEAR, officer=lambda r: officer(r), officerf=lambda r: officer(r, female=True), officer_firm=lambda r: officer(r, 'firm'), officer_say=lambda r: officer(r, 'say'), officerf_say=lambda r: officer(r, 'say', female=True), patrol=lambda r: patrol(r), patrolf=lambda r: patrol(r, female=True), patrol_firm=lambda r: patrol(r, 'firm'), kid=lambda r: kid(r), kidf=lambda r: kid(r, True, bagc=(0xff8fab, 0xe5557b)), kid_worry=lambda r: kid(r, look='worry'), tot=lambda r: tot(r), totf=lambda r: tot(r, True),
             adult=lambda r: adult(r), adultf=lambda r: adult(r, True), adult_worry=lambda r: adult(r, True, 'worry'), adult_firm=lambda r: adult(r, look='firm', top=0xa8443a), elder=lambda r: elder(r), elderf=lambda r: elder(r, True))

# 게임에 심는 것: 종류 → 성김(클수록 정점이 적다). 멀리 있는 행인(p_*)은 훨씬 성기게
GAME = dict(officer=2.15, officerf=2.15, kid=2.0, kidf=2.0, tot=2.0, totf=2.0, p_m=3.0, p_f=3.0, p_em=3.0, p_ef=3.0, p_k=2.9, p_kf=2.9)
KINDS.update(patrol_say=lambda r: patrol(r, 'say'), kid_smile=lambda r: kid(r, look='happy'), tot_happy=lambda r: tot(r, look='happy'), adult_say=lambda r: adult(r, look='say'), adultf_say=lambda r: adult(r, True, 'say'), p_m=lambda r: adult(r), p_f=lambda r: adult(r, True), p_em=lambda r: elder(r), p_ef=lambda r: elder(r, True), p_k=lambda r: kid(r), p_kf=lambda r: kid(r, True))

def slim(o):  # 게임용: 법선은 브라우저가 다시 잰다
    o = {k: v for k, v in o.items() if k != 'nor'}; o['groups'] = {g: {k: v for k, v in e.items() if k != 'nor' and v != ''} for g, e in o['groups'].items()}; return o

if __name__ == '__main__':
    import concurrent.futures as cf
    game = '--game' in sys.argv; a = [x for x in sys.argv[1:] if not x.startswith('--')]; res = float(os.environ.get('RES', '1.0')); here = os.path.dirname(os.path.abspath(__file__))
    outd = None if game else a[0]; ks = (a if game else a[1:]) or (list(GAME) if game else [k for k in KINDS if not k.startswith(('op_', 'p_'))]); R = {}
    with cf.ThreadPoolExecutor(4) as ex:
        for k, r in zip(ks, ex.map(lambda k: KINDS[k](GAME.get(k, 1.8) if game else res).bake(), ks)): R[k] = slim(r) if game else r; print(k, '정점', r['n'], '세모', r['tris'], '크기', len(json.dumps(R[k])) // 1024, 'KB')
    if game:
        p = os.path.join(here, '..', 'js', 'people-data.js'); KID = ('kid', 'kidf', 'tot', 'totf'); dj = lambda d: json.dumps(d, separators=(',', ':'))   # 교실 사람은 따로(v0.10.217) — 바꾸면 모든 html·sw.js 의 ?v=k 번호를 하나 올린다
        open(p, 'w', encoding='utf-8', newline='\n').write('// 사람 모델 자료 — tools/people-bake.py --game 이 만든다(손으로 고치지 않는다). 외부 모델 0 · 전부 코드로 빚은 모양.\nTG.PEOPLE_DATA = ' + dj({k: v for k, v in R.items() if k not in KID}) + ';\nif (window.TG_PEOPLE_KIDS) for (var tgk in TG_PEOPLE_KIDS) TG.PEOPLE_DATA[tgk] = TG_PEOPLE_KIDS[tgk];   // js/people-kids.js 가 먼저 왔을 때\n')
        open(p.replace('people-data', 'people-kids'), 'w', encoding='utf-8', newline='\n').write('// 어린이·영유아 교실의 사람 모델 자료(v0.10.217) — js/people-data.js 에서 나눴다. 첫 화면에는 안 쓰여 뒤에서 따로 받는다(async). tools/people-bake.py --game 이 만든다(손으로 고치지 않는다).\n(function () { var K = ' + dj({k: v for k, v in R.items() if k in KID}) + ';\n  window.TG_PEOPLE_KIDS = K; if (window.TG && TG.PEOPLE_DATA) for (var k in K) TG.PEOPLE_DATA[k] = K[k];\n})();\n'); import gzip; print(os.path.getsize(p) // 1024, 'KB · 압축', len(gzip.compress(open(p, 'rb').read())) // 1024, 'KB')
    else:
        os.makedirs(outd, exist_ok=True)
        for k, r in R.items(): json.dump(r, open(os.path.join(outd, k + '.json'), 'w'), separators=(',', ':'))
