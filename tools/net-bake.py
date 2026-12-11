#!/usr/bin/env python3
# 실제 도로망(표준노드링크) 굽기 — 데이터 압축지도(datamap)의 data/nav-seocho.json 에서 한 구역을 뽑아
# 게임의 「실제 도로망」(js/net.js · net.html)이 읽는 data/maps/seocho-net.json 을 만든다.
#
#   py -3.12 -X utf8 tools/net-bake.py                       # 서초역 일대(seocho-net)
#   py -3.12 -X utf8 tools/net-bake.py --area seocho-ic       # 서초IC 일대
#   py -3.12 -X utf8 tools/net-bake.py --area banpo-ic        # 반포IC 일대
#
# 좌표: 원점 = 서초역 사거리(lat0·lon0), x = (lon-lon0)×88800, z = -(lat-lat0)×111000 (미터). seocho-full 과 같은 환산이라
#       건물(seocho-full-buildings.json)은 (2438, 1743) 만 빼면 그대로 얹힌다.
# 원자료: 국가교통정보센터(ITS) 전국 표준노드링크 2026-09-14판 — 링크는 방향이 있다(F→T). 상·하행은 서로 다른 링크·노드다.
# 지어낸 값 없음: 차로 수·제한속도·이름·회전 제한은 원자료 그대로, 0 은 「값 없음」으로 둔다(게임이 설계값으로 메운다고 표시).
import argparse, json, math, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SIBLING = os.path.join(os.path.dirname(ROOT), 'datamap', 'data', 'nav-seocho.json')

ap = argparse.ArgumentParser()
ap.add_argument('--nav', default=SIBLING)
ap.add_argument('--area', default='seocho', choices=['seocho', 'seocho-ic', 'banpo-ic'])
ap.add_argument('--bld', default=os.path.join(ROOT, 'data', 'maps', 'seocho-full-buildings.json'))
a = ap.parse_args()
# 구역: 파일 이름 머리 · 화면 이름 · 가운데 좌표 · 반경 m(상자 한 변의 절반)
AREA_DEF = {'seocho': ('seocho-net', '서초역 일대', 37.4917, 127.0077, 900.0),
            'seocho-ic': ('net-seocho-ic', '서초IC 일대', 37.48591, 127.02516, 700.0),
            'banpo-ic': ('net-banpo-ic', '반포IC 일대', 37.50335, 127.01691, 700.0)}
STEM, TITLE, a.lat, a.lon, a.r = AREA_DEF[a.area]
a.out = os.path.join(ROOT, 'data', 'maps', STEM + '.json')
a.bld_out = os.path.join(ROOT, 'data', 'maps', STEM + '-buildings.json')

KX, KZ = 88800.0, 111000.0
def xz(lon, lat): return ((lon - a.lon) * KX, -(lat - a.lat) * KZ)

nav = json.load(open(a.nav, encoding='utf8'))
NODES, LINKS, TURNS = nav['nodes'], nav['links'], nav['turns']

def decode(g):
    x, y = g[0], g[1]; pts = [(x / 1e5, y / 1e5)]
    for i in range(2, len(g), 2):
        x += g[i]; y += g[i + 1]; pts.append((x / 1e5, y / 1e5))
    return pts

def dp(pts, tol):   # Douglas-Peucker
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        i, j = st.pop(); ax, az = pts[i]; bx, bz = pts[j]; dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz) or 1e-9
        m, mi = -1, -1
        for k in range(i + 1, j):
            d = abs((pts[k][0] - ax) * dz - (pts[k][1] - az) * dx) / L
            if d > m: m, mi = d, k
        if m > tol: keep[mi] = True; st.append((i, mi)); st.append((mi, j))
    return [p for p, k in zip(pts, keep) if k]

R = a.r
sel = []
for l in LINKS:
    pts = [xz(*q) for q in decode(l[9])]
    if any(abs(x) <= R and abs(z) <= R for x, z in pts): sel.append((l, pts))

used = set()
links = []
for l, pts in sel:
    lid, f, t, length, limit, grade, lanes, name, ramp, _g, up, down, rtype = l
    used.add(f); used.add(t)
    sp = dp(pts, 0.35)
    flat = []
    for x, z in sp: flat += [round(x, 1), round(z, 1)]
    links.append([lid, f, t, int(round(length)), int(limit), int(grade), int(lanes), name, int(ramp), rtype, flat])

nodes = {}
for nid in used:
    v = NODES.get(nid)
    if not v: continue
    x, z = xz(v[0], v[1])
    sig = v[7] if len(v) > 7 and isinstance(v[7], dict) else None
    rec = [round(x, 1), round(z, 1), v[2], v[3], v[5]]   # x, z, 유형코드, 이름, 닿는 링크 수(원자료 전체 기준)
    if sig and sig.get('no') is not None: rec.append(sig.get('no'))
    nodes[nid] = rec

# 링크에 쓰인 노드 중 NODES 에 없는 것은 끝점 좌표로 채운다(방어)
for lk in links:
    for k, idx in ((1, 0), (2, -2)):
        if lk[k] not in nodes:
            fl = lk[10]; x, z = (fl[0], fl[1]) if k == 1 else (fl[-2], fl[-1])
            nodes[lk[k]] = [x, z, '', '', 0]

turns = [[n, i, o, t] for n, i, o, t in TURNS if n in nodes]

out = {
    'schema': 'tg-net/1',
    'made': __import__('time').strftime('%Y-%m-%d'),
    'name': TITLE + ' 실제 도로망',
    'origin': {'lat': a.lat, 'lon': a.lon, 'kx': KX, 'kz': KZ, 'note': 'x = (lon-lon0)×88800 · z = -(lat-lat0)×111000 (미터)'},
    'box': R,
    'source': '국가교통정보센터(ITS) 전국 표준노드링크 2026-09-14판 — 데이터 압축지도(datamap) data/nav-seocho.json 에서 뽑음',
    'fields': {
        'nodes': '{노드ID: [x, z, 유형코드(101 교차로·102 도로 시작/끝·103 속성변화점·104 도로시설·106 IC/JC), 이름, 닿는 링크 수, (신호 교차로 번호)]}',
        'links': '[[링크ID, 시작노드, 끝노드, 길이m, 제한속도(0=값 없음), 등급, 차로 수, 길 이름, 연결로(1), 도로 유형(000 일반 001 고가 002 지하차도 003 교량 004 터널), [x,z,x,z,…]]]',
        'turns': '[[노드, 들어오는 링크, 나가는 링크, 코드(001 비보호 002 버스만 003 회전금지 011 유턴 012 피턴 101 좌회전금지 102 직진금지 103 우회전금지)]]',
    },
    'notes': ['링크는 방향이 있다(F→T). 상·하행이 갈린 길은 링크·노드가 따로다 — 중심선이 각 방향 차로 묶음의 가운데다.',
              '차로 수는 링크 전체의 값이다(교차로 앞 전용 차로는 이 자료에 없다).',
              '제한속도 0 은 원자료에 값이 없다 — 게임이 도로 등급으로 설계값을 쓴다.'],
    'nodes': nodes, 'links': links, 'turns': turns,
}
# 신호 현시 — 신호 교차로 번호(no)마다 실제 주기·현시표(data/fac-signal.json) + 들어오는 쪽 → ITS 링크(data/sig-approach-seocho.json)
DATADIR = os.path.join(os.path.dirname(ROOT), 'datamap', 'data')
signals = {}
try:
    fs = json.load(open(os.path.join(DATADIR, 'fac-signal.json'), encoding='utf8'))['spots']
    ap = json.load(open(os.path.join(DATADIR, 'sig-approach-seocho.json'), encoding='utf8'))['spots']
    nos = sorted(set(str(v[5]) for v in nodes.values() if len(v) > 5))
    for no in nos:
        sp = fs.get(no)
        if not sp or not sp.get('seq'): continue
        cyc = (sp.get('cyc') or [None])[0]
        pv = sp.get('pv')
        if not cyc and pv: cyc = pv[1]
        end = max(r[0] + max(x[2] for x in r[2]) for r in sp['seq'])
        if not cyc or cyc < end: cyc = end + 4
        lk = {}
        for code, rows in (ap.get(no, {}).get('in') or {}).items():
            for row in rows:
                for lid_ in row[4]: lk[lid_[0]] = code
        signals[no] = {'nm': sp['nm'], 'cyc': cyc, 'plan': sp.get('plan', ''), 'day': sp.get('day', ''), 'at': sp.get('at', ''),
                       'seq': [[r[0], [[x[0], x[1], x[2]] for x in r[2]]] for r in sp['seq']], 'links': lk}
except Exception as e:
    print('신호 현시 자료를 못 읽음:', e)
out['signals'] = signals

# 높이(입체 교차) — 고속도로가 다른 길 위로 지나는 자리. 어디가 다리인가 = 자료(OSM bridge 표시 · ITS 도로 유형 001 고가·003 교량),
# 얼마나 높은가(다리 위 5.5m)·오르내리는 기울기(5%, 일반도로와 만나는 쪽은 8%까지)는 설계값이다.
def elevations():
    H_UP, SLOPE, SLOPE_G, STEP_ = 5.5, 0.05, 0.08, 5.0
    DXN, DZN = (127.01 - a.lon) * KX, (a.lat - 37.49) * KZ
    bridges = []
    for tx_ in (-1, 0):
        for tz_ in (-1, 0):
            p = os.path.join(DATADIR, 'base', 't', '%d_%d.json' % (tx_, tz_))
            if not os.path.exists(p): continue
            for rec in json.load(open(p, encoding='utf8'))['roads'].get('m', []):
                if not rec[1] & 1: continue
                c = rec[2:]; x, z = c[0], c[1]; pts = [(x + DXN, z + DZN)]
                for i in range(2, len(c), 2): x += c[i]; z += c[i + 1]; pts.append((x + DXN, z + DZN))
                bridges += [(pts[i - 1], pts[i]) for i in range(1, len(pts))]
    def seg_dist(p, A, B):
        dx, dz = B[0] - A[0], B[1] - A[1]; L2 = dx * dx + dz * dz or 1e-9
        t = max(0.0, min(1.0, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dz) / L2))
        return math.hypot(p[0] - A[0] - dx * t, p[1] - A[1] - dz * t), dx / math.sqrt(L2), dz / math.sqrt(L2)
    high = [l for l in links if l[5] == 1 or l[8] == 1]
    low_nodes = set()
    for l in links:
        if not (l[5] == 1 or l[8] == 1): low_nodes.add(l[1]); low_nodes.add(l[2])
    chains, adj, fixed, ground = {}, {}, [], []
    def link_edge(u, v, d):
        adj.setdefault(u, []).append((v, d)); adj.setdefault(v, []).append((u, d))
    for l in high:
        fl = l[10]; pl = [(fl[i], fl[i + 1]) for i in range(0, len(fl), 2)]
        cum = [0.0]
        for i in range(1, len(pl)): cum.append(cum[-1] + math.dist(pl[i - 1], pl[i]))
        total = cum[-1] or 1.0
        n = max(1, int(math.ceil(total / STEP_))); ids = []; j = 0
        for k in range(n + 1):
            s = total * k / n
            while j < len(pl) - 2 and cum[j + 1] < s: j += 1
            seg = (cum[j + 1] - cum[j]) or 1.0; f = max(0.0, min(1.0, (s - cum[j]) / seg))
            q = (pl[j][0] + (pl[j + 1][0] - pl[j][0]) * f, pl[j][1] + (pl[j + 1][1] - pl[j][1]) * f)
            tx, tz = (pl[j + 1][0] - pl[j][0]) / seg, (pl[j + 1][1] - pl[j][1]) / seg
            key = (l[0], k); ids.append(key)
            if k: link_edge(ids[k - 1], key, total / n)
            on = l[9] in ('001', '003') and l[5] == 1
            if not on:
                for A, B in bridges:
                    d, bx, bz = seg_dist(q, A, B)
                    if d < 12 and abs(bx * tx + bz * tz) > 0.9: on = True; break
            if on: fixed.append(key)
        chains[l[0]] = ids
        link_edge(ids[0], ('N', l[1]), 0.0); link_edge(ids[-1], ('N', l[2]), 0.0)
        for nd_ in (l[1], l[2]):
            if nd_ in low_nodes: ground.append(('N', nd_))
    def dijkstra(src):
        import heapq
        dist = {s: 0.0 for s in src}; q = [(0.0, i, s) for i, s in enumerate(src)]; c = len(q); heapq.heapify(q)
        while q:
            d, _, u = heapq.heappop(q)
            if d > dist.get(u, 1e18): continue
            for v, w in adj.get(u, []):
                if d + w < dist.get(v, 1e18): dist[v] = d + w; c += 1; heapq.heappush(q, (d + w, c, v))
        return dist
    if not fixed: return {}
    df, dg = dijkstra(fixed), dijkstra(ground)
    res = {}
    for lid_, ids in chains.items():
        hs = []
        for k in ids:
            h = max(0.0, H_UP - SLOPE * max(0.0, df.get(k, 1e9) - 6.0))
            h = min(h, SLOPE_G * dg.get(k, 1e9))
            hs.append(round(h, 2))
        if max(hs) > 0.05: res[lid_] = hs
    return res

out['elev'] = elevations()
out['fields']['elev'] = '{링크ID: [높이 m …]} — 링크를 같은 간격(약 5m)으로 나눈 점의 높이. 다리 자리는 자료(OSM bridge · ITS 도로 유형), 높이 5.5m·기울기는 설계값'
print('elevated links', len(out['elev']))
out['fields']['signals'] = '{신호 교차로 번호: {nm, cyc 주기 초, plan·day·at 자료 갈래, seq [[녹색 시작 초, [[들어오는 쪽 nt·et·st·wt·ne·…, St 직진·Lt 좌회전, 녹색 초]…]]…], links {ITS 링크 ID: 들어오는 쪽}}} — 값은 계획·받은 시간대의 실측이다(감응·수동 운영 중에는 다르다). 시작 시각 맞춤(옵셋)은 자료에 없어 0 으로 둔다'
os.makedirs(os.path.dirname(a.out), exist_ok=True)
json.dump(out, open(a.out, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
print('links', len(links), 'nodes', len(nodes), 'turns', len(turns), 'size KB', round(os.path.getsize(a.out) / 1024, 1))

# 건물: seocho-full 원점(2438, 1743)을 빼서 같은 원점으로
if os.path.exists(a.bld):
    b = json.load(open(a.bld, encoding='utf8'))
    ox, oz = 2438.0 + (a.lon - 127.0077) * KX, 1743.0 - (a.lat - 37.4917) * KZ     # seocho-full 원점 → 이 지도 원점
    keep = []
    for bd in b['buildings']:
        pp = bd['p']
        cx = sum(p[0] for p in pp) / len(pp) - ox; cz = sum(p[1] for p in pp) / len(pp) - oz
        if abs(cx) > R + 60 or abs(cz) > R + 60: continue
        o = {k: v for k, v in bd.items() if k != 'p'}
        o['p'] = [[round(p[0] - ox, 1), round(p[1] - oz, 1)] for p in pp]
        keep.append(o)
    bo = {'schema': 'tg-buildings/1', 'map': STEM, 'source': b.get('source'), 'note': 'seocho-full-buildings.json 에서 이 구역만 · 원점을 이 지도 가운데로 옮김(x-%.0f, z-%.0f)' % (ox, oz), 'buildings': keep}
    json.dump(bo, open(a.bld_out, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('buildings', len(keep), 'size KB', round(os.path.getsize(a.bld_out) / 1024, 1))

# ---------------------------------------------------------------------------
# 노면 표시 — 서울시 교통안전시설물(T-GIS 공개 자료)에서 뽑은 차선·정지선·횡단보도·노면 화살표 · 데이터 압축지도 data/tgis-lane 칸 파일
#   칸 파일 좌표 = 지도 세계좌표(원점 127.01E·37.49N · 칸 500m · 0.1m 정수 · 선은 차이값) → 이 지도 원점(서초역)으로 옮긴다.
LANE_DIR = os.path.join(os.path.dirname(ROOT), 'datamap', 'data', 'tgis-lane')
MARK_OUT = os.path.join(ROOT, 'data', 'maps', STEM + '-marks.json')
if os.path.isdir(LANE_DIR):
    W_LON0, W_LAT0 = 127.01, 37.49
    DXN = (W_LON0 - a.lon) * KX; DZN = (a.lat - W_LAT0) * KZ       # 세계좌표 → 이 지도: x+DXN · z+DZN
    KEYS = ('l', 'm', 'e', 's', 'b', 'n', 'c', 'z', 'w', 'a', 'p', 'q', 'g', 'x', 'v', 'u')
    marks = {k: [] for k in KEYS}
    idx = json.load(open(os.path.join(LANE_DIR, 'index.json'), encoding='utf8'))
    for fn in os.listdir(LANE_DIR):
        if fn == 'index.json' or not fn.endswith('.json'): continue
        t = json.load(open(os.path.join(LANE_DIR, fn), encoding='utf8'))
        ox, oz = t['o']
        for k in KEYS:
            for rec in t['k'].get(k, []):
                if k == 'a':
                    x = ox + rec[0] / 10 + DXN; z = oz + rec[1] / 10 + DZN
                    if abs(x) <= R and abs(z) <= R: marks['a'].append([round(x, 1), round(z, 1), rec[2], rec[3]])
                    continue
                x = rec[0]; z = rec[1]; pts = [(ox + x / 10 + DXN, oz + z / 10 + DZN)]
                for i in range(2, len(rec), 2):
                    x += rec[i]; z += rec[i + 1]; pts.append((ox + x / 10 + DXN, oz + z / 10 + DZN))
                if not any(abs(px) <= R and abs(pz) <= R for px, pz in pts): continue
                flat = [int(round(pts[0][0] * 10)), int(round(pts[0][1] * 10))]
                px0, pz0 = flat[0], flat[1]
                for px, pz in pts[1:]:
                    ix_, iz_ = int(round(px * 10)), int(round(pz * 10)); flat += [ix_ - px0, iz_ - pz0]; px0, pz0 = ix_, iz_
                marks[k].append(flat)
    # 노면 문자(t) — [x, z, 방향각, 글]
    marks['t'] = []
    for fn in sorted(os.listdir(LANE_DIR)):
        if fn == 'index.json' or not fn.endswith('.json'): continue
        t = json.load(open(os.path.join(LANE_DIR, fn), encoding='utf8'))
        ox, oz = t['o']
        for rec in t['k'].get('t', []):
            x = ox + rec[0] / 10 + DXN; z = oz + rec[1] / 10 + DZN
            if abs(x) <= R and abs(z) <= R: marks['t'].append([round(x, 1), round(z, 1), rec[2], rec[3]])
    # 근사 차선(A 점선 · E 가장자리) — 실제 차선 자료가 차로 수보다 적은 곳을 데이터 압축지도가 채워 그리는 것과 같은 선(data/lane-approx · 근사)
    APX = os.path.join(DATADIR, 'lane-approx')
    marks['A'], marks['E'] = [], []
    def undelta(f):
        x, z = f[0], f[1]; pts = [(x / 10, z / 10)]
        for i in range(2, len(f), 2): x += f[i]; z += f[i + 1]; pts.append((x / 10, z / 10))
        return pts
    def dense(pts, step):
        out_ = [pts[0]]
        for i in range(1, len(pts)):
            n = max(1, int(math.ceil(math.dist(pts[i - 1], pts[i]) / step)))
            for k in range(1, n + 1): out_.append((pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / n, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / n))
        return out_
    real = {}                                   # 실제 선의 점(1m 간격) — 근사 선이 겹치면 실제 선만 남긴다
    for k in ('l', 'm', 'e', 'n', 'b', 'u'):
        for f in marks[k]:
            for q in dense(undelta(f), 1.0): real.setdefault((int(q[0] // 4), int(q[1] // 4)), []).append(q)
    def near_real(q, r=2.7):       # 차로 폭(3m 안팎)보다 가까이 실제 선이 있으면 근사 선은 차로 한가운데에 그어진 것이다
        gx, gz = int(q[0] // 4), int(q[1] // 4)
        return any(math.dist(q, w) < r for ox in (-1, 0, 1) for oz in (-1, 0, 1) for w in real.get((gx + ox, gz + oz), ()))
    for fn in sorted(os.listdir(APX)) if os.path.isdir(APX) else []:
        if fn == 'index.json' or not fn.endswith('.json'): continue
        t = json.load(open(os.path.join(APX, fn), encoding='utf8'))
        ox, oz = t['o']
        for k in ('A', 'E'):
            for rec in t['k'].get(k, []):
                x = rec[0]; z = rec[1]; pts = [(ox + x / 10 + DXN, oz + z / 10 + DZN)]
                for i in range(2, len(rec), 2):
                    x += rec[i]; z += rec[i + 1]; pts.append((ox + x / 10 + DXN, oz + z / 10 + DZN))
                if not any(abs(px) <= R and abs(pz) <= R for px, pz in pts): continue
                run = []
                for q in dense(pts, 2.0) + [None]:
                    if q is not None and not near_real(q): run.append(q); continue
                    if len(run) >= 3:
                        sp = dp(run, 0.15)
                        flat = [int(round(sp[0][0] * 10)), int(round(sp[0][1] * 10))]
                        px0, pz0 = flat[0], flat[1]
                        for px, pz in sp[1:]:
                            ix_, iz_ = int(round(px * 10)), int(round(pz * 10)); flat += [ix_ - px0, iz_ - pz0]; px0, pz0 = ix_, iz_
                        marks[k].append(flat)
                    run = []
    # 면(R 도로 · I 교통섬 · H 과속방지턱) — 데이터 압축지도가 그리는 것과 같은 면. 한 면이 걸친 칸마다 실려 있어 한 번만 담는다.
    seen = set()
    for k in ('R', 'I', 'H'): marks[k] = []
    for fn in sorted(os.listdir(LANE_DIR)):
        if fn == 'index.json' or not fn.endswith('.json'): continue
        t = json.load(open(os.path.join(LANE_DIR, fn), encoding='utf8'))
        ox, oz = t['o']
        for k in ('R', 'I', 'H'):
            for rec in t['k'].get(k, []):
                rings = []
                for rr in rec:
                    x = z = 0; pts = []
                    for i in range(0, len(rr), 2):
                        x += rr[i]; z += rr[i + 1]; pts.append((int(round((ox + x / 10 + DXN) * 10)), int(round((oz + z / 10 + DZN) * 10))))
                    rings.append(pts)
                xs = [q[0] / 10 for q in rings[0]]; zs = [q[1] / 10 for q in rings[0]]
                if min(xs) > R + 40 or max(xs) < -R - 40 or min(zs) > R + 40 or max(zs) < -R - 40: continue
                key = (k, len(rings[0]), rings[0][0], rings[0][len(rings[0]) // 2], rings[0][-1])
                if key in seen: continue
                seen.add(key)
                out_r = []
                for pts in rings:
                    flat = [pts[0][0], pts[0][1]]
                    for i in range(1, len(pts)): flat += [pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]
                    out_r.append(flat)
                marks[k].append(out_r)
    mo = {'schema': 'tg-net-marks/1', 'made': __import__('time').strftime('%Y-%m-%d'),
          'source': idx.get('source', '') + ' — 데이터 압축지도 data/tgis-lane 에서 뽑음',
          'newest': idx.get('newest'), 'unit': 0.1,
          'fields': {'선(l 차선 · m 중앙선 · e 길가장자리 · s 정지선 · b 버스전용 · n 진로변경제한 · p 주차금지 · q 주정차금지 · g 주행유도선 · x 정차금지지대 · v 가변 · w 흰 안전지대 테두리)': '[x0, z0, dx, dz, …] — 첫 점은 이 지도 미터×10 정수, 이어서 앞 점과의 차이값',
                     'c 횡단보도 · z 노란 안전지대': '닫힌 다각형 · 같은 꼴', 'R 도로 면 · I 교통섬 · H 과속방지턱': '[[바깥 고리], [구멍]…] · 고리마다 선과 같은 꼴', 'u': '선 · 같은 꼴', 'a 화살표': '[x m, z m, 방향각(동 0° 반시계 · 도), S 직진 · L 좌 · R 우 · SL · SR · U 유턴 · LU]', 't 노면 문자': '[x m, z m, 방향각, 글]', 'A 근사 차선 · E 근사 가장자리': '선 · 같은 꼴 — 실측이 아니다(노드링크 차로 수로 그은 것)'},
          'note': '데이터 압축지도 ' + str(idx.get('made')) + ' 판과 같은 자료다 — 그 뒤 바뀐 길은 다를 수 있다.' + (' 서초역 반포대로 북행 1차로는 소유자 현장 확인으로 좌회전(데이터 압축지도 FIELD)이다.' if a.area == 'seocho' else ''),
          'marks': marks}
    json.dump(mo, open(MARK_OUT, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    print('marks', {k: len(v) for k, v in marks.items() if v}, 'size KB', round(os.path.getsize(MARK_OUT) / 1024, 1))

# ---------------------------------------------------------------------------
# 골목 — 데이터 압축지도 바탕 지도(OSM · data/base/t 칸)의 주택가 길(r). ITS 표준노드링크에는 골목이 없다.
#   대로와는 「골목이 닿는 쪽 차로 묶음」에만 잇는다(우회전 진입·진출). 막다른 가지는 쳐낸다(차가 갇히지 않게).
BASE_DIR = os.path.join(DATADIR, 'base', 't')
ALLEY_OUT = os.path.join(ROOT, 'data', 'maps', STEM + '-alleys.json')
if os.path.isdir(BASE_DIR):
    DXN = (127.01 - a.lon) * KX; DZN = (a.lat - 37.49) * KZ
    ways, major_v, names_out = [], set(), []
    for tx_ in (-1, 0):
        for tz_ in (-1, 0):
            p = os.path.join(BASE_DIR, '%d_%d.json' % (tx_, tz_))
            if not os.path.exists(p): continue
            d = json.load(open(p, encoding='utf8'))
            for cls, lst in d['roads'].items():
                if cls not in ('r', 'p', 's', 't', 'l'): continue
                for rec in lst:
                    nm, fl, c = rec[0], rec[1], rec[2:]
                    x, z = c[0], c[1]; pts = [(x, z)]
                    for i in range(2, len(c), 2): x += c[i]; z += c[i + 1]; pts.append((x, z))
                    if cls != 'r':
                        major_v.update(pts); continue
                    if fl & 3: continue                      # 다리·지하 구간은 뺀다
                    run = []
                    for q in pts + [None]:
                        if q is not None and abs(q[0] + DXN) <= R - 15 and abs(q[1] + DZN) <= R - 15: run.append(q); continue
                        if len(run) > 1: ways.append((d['names'][nm] if nm >= 0 else '', 1 if fl & 4 else 0, run))
                        run = []
    use = {}
    for _, _, pts in ways:
        for i, q in enumerate(pts): use[q] = use.get(q, 0) + (2 if i in (0, len(pts) - 1) else 1)
    inner = {}
    for _, _, pts in ways:
        for q in pts: inner[q] = inner.get(q, 0) + 1
    segs = []
    for nm, ow, pts in ways:
        st = 0
        for i in range(1, len(pts)):
            if i == len(pts) - 1 or inner[pts[i]] > 1 or pts[i] in major_v:
                segs.append((nm, ow, pts[st:i + 1])); st = i
    # ITS 길 표본(4m) — 겹치는 골목 빼기 · 대로 접속점 찾기
    grid, its = {}, {}
    for lk in links:
        fl = lk[10]; pl = [(fl[i], fl[i + 1]) for i in range(0, len(fl), 2)]
        cum = [0.0]
        for i in range(1, len(pl)): cum.append(cum[-1] + math.dist(pl[i - 1], pl[i]))
        its[lk[0]] = (lk, pl, cum)
        half = max(1, lk[6]) * 1.75
        for i in range(1, len(pl)):
            L_ = cum[i] - cum[i - 1]
            if L_ < 0.01: continue
            tx, tz = (pl[i][0] - pl[i - 1][0]) / L_, (pl[i][1] - pl[i - 1][1]) / L_
            n = max(1, int(L_ / 2))
            for k in range(n + 1):
                f = k / n; x = pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f; z = pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f
                grid.setdefault((int(x // 30), int(z // 30)), []).append((x, z, tx, tz, half, lk[0], cum[i - 1] + L_ * f))
    def near_its(x, z):
        gx, gz = int(x // 30), int(z // 30)
        for ox in (-1, 0, 1):
            for oz in (-1, 0, 1):
                for e in grid.get((gx + ox, gz + oz), ()): yield e
    def inside_its(x, z, pad=0.5):
        return any(math.hypot(e[0] - x, e[1] - z) < e[4] + pad for e in near_its(x, z))
    def walk(pl, step=1.5):
        out_ = [pl[0]]
        for i in range(1, len(pl)):
            d_ = math.dist(pl[i - 1], pl[i]); n = max(1, int(d_ / step))
            for k in range(1, n + 1):
                f = k / n; out_.append((pl[i - 1][0] + (pl[i][0] - pl[i - 1][0]) * f, pl[i - 1][1] + (pl[i][1] - pl[i - 1][1]) * f))
        return out_
    anodes, alinks, joins, nid = {}, [], [], {}
    LONGEST = max((l for l in links if l[6] >= 3), key=lambda l: l[3])[0]
    join_at = {}
    def alley_node(key, pos):
        if key not in nid:
            nid[key] = 'A%d' % len(nid); anodes[nid[key]] = [round(pos[0], 1), round(pos[1], 1)]
        return nid[key]
    def join(end_pts):
        # end_pts: 대로 쪽 끝에서 안쪽으로 가는 점들. 대로 포장 밖으로 나오는 첫 점(골목 어귀)에서 가장 가까운, 골목이 오른쪽에 있는 링크에 붙인다
        k = 0
        while k < len(end_pts) - 1 and inside_its(*end_pts[k]): k += 1
        if k >= len(end_pts) - 6: return None
        m = end_pts[k]; q = end_pts[min(len(end_pts) - 1, k + 8)]
        best = None
        for e in near_its(*m):
            x, z, tx, tz, half, lid_, s = e
            dd = math.hypot(x - m[0], z - m[1])
            if dd > half + 9: continue
            lk, pl, cum = its[lid_]
            if lid_ == LONGEST: continue                           # 근무 시연이 쓰는 가장 긴 대로는 나누지 않는다
            if (q[0] - x) * (-tz) + (q[1] - z) * tx <= 0: continue  # 중앙 건너편 — 좌회전 접속은 만들지 않는다
            if abs((q[0] - m[0]) * tx + (q[1] - m[1]) * tz) > 0.8 * math.dist(q, m) : continue   # 나란한 길은 어귀가 아니다
            if best is None or dd < best[0]: best = (dd, lid_, s, x, z, k)
        return best
    for sn, (nm, ow, tp) in enumerate(segs):
        pl = [(x + DXN, z + DZN) for x, z in tp]
        w = walk(pl)
        if len(w) < 4: continue
        samp = w[::max(1, len(w) // 8)]
        if sum(1 for q in samp if inside_its(q[0], q[1], 1.5)) > len(samp) * 0.6: continue
        ends = []
        head, tail = 0, len(w) - 1
        jn = [None, None]
        for side in (0, 1):
            seq = w if side == 0 else w[::-1]
            if inside_its(*seq[0]) or tp[0 if side == 0 else -1] in major_v:
                j = join(seq)
                if j:
                    jn[side] = j
                    if side == 0: head = j[5]
                    else: tail = len(w) - 1 - j[5]
        if tail - head < 5: continue
        body = w[head:tail + 1]
        ids = []
        for side in (0, 1):
            j = jn[side]
            if j:
                lid_, s = j[1], j[2]
                lk_, pl_, cum_ = its[lid_]
                found = None
                if s < 20 or s > cum_[-1] - 20:                     # 링크 끝 가까이 = 원래 있는 교차로 노드에 붙인다
                    found = lk_[1] if s < 20 else lk_[2]
                    v_ = nodes[found]; anodes[found] = [v_[0], v_[1]]
                for s0, n0 in join_at.get(lid_, []):
                    if not found and abs(s0 - s) < 14: found = n0
                if not found:
                    found = 'J%d' % len(joins); joins.append([lid_, round(s, 1), found]); join_at.setdefault(lid_, []).append((s, found)); anodes[found] = [round(j[3], 1), round(j[4], 1)]
                ids.append(found)
                if side == 0: body = [tuple(anodes[found])] + body
                else: body = body + [tuple(anodes[found])]
            else:
                key = tp[0 if side == 0 else -1]
                ids.append(alley_node(key, pl[0 if side == 0 else -1]))
        if ids[0] == ids[1]: continue
        sp = dp(body, 0.5)
        flat = []
        for x, z in sp: flat += [round(x, 1), round(z, 1)]
        alinks.append(['a%d' % sn, ids[0], ids[1], ow, nm, flat])
    # 통과할 수 있는 골목 표시 — 방향을 따라 되돌아가지 않고 들어오고 나갈 수 있는 것(대로·교차로 접속점은 늘 열려 있다). 나머지(막다른 길)는 그리되 차는 들어가지 않는다
    def is_open(n): return not n.startswith('A')
    alive = {l[0]: l for l in alinks}
    while True:
        outs, inns = {}, {}
        for l in alive.values():
            for f_, t_ in [(l[1], l[2])] + ([] if l[3] else [(l[2], l[1])]):
                outs.setdefault(f_, set()).add(l[0]); inns.setdefault(t_, set()).add(l[0])
        dead = []
        for l in alive.values():
            for f_, t_ in [(l[1], l[2])] + ([] if l[3] else [(l[2], l[1])]):
                if not ((is_open(t_) or any(i != l[0] for i in outs.get(t_, ()))) and (is_open(f_) or any(i != l[0] for i in inns.get(f_, ())))): dead.append(l[0]); break
        if not dead: break
        for i in dead: alive.pop(i, None)
    adj = {}
    for l in alinks: adj.setdefault(l[1], []).append(l); adj.setdefault(l[2], []).append(l)
    seen, stack, keep_ids = set(), [n for n in adj if is_open(n)], set()
    while stack:
        n = stack.pop()
        if n in seen: continue
        seen.add(n)
        for l in adj.get(n, []):
            keep_ids.add(l[0]); stack += [l[1], l[2]]
    alinks = [l + [1 if l[0] in alive else 0] for l in alinks if l[0] in keep_ids]
    usedn = set(x for l in alinks for x in (l[1], l[2]))
    ao = {'schema': 'tg-net-alleys/1', 'made': __import__('time').strftime('%Y-%m-%d'),
          'source': '© OpenStreetMap contributors (ODbL) — 데이터 압축지도 data/base/t 의 주택가 길(highway=residential 계열)',
          'fields': {'nodes': '{ID: [x, z]} — J… 는 대로 접속점', 'links': '[[ID, 시작, 끝, 일방(1), 길 이름, [x,z,…], 통과 가능(1)·막다른 길(0)]]', 'joins': '[[ITS 링크 ID, 시작에서 m, 접속점 ID]]'},
          'note': '폭·제한속도는 자료에 없다(게임 설계값). 대로 접속은 골목이 닿는 쪽 차로 묶음에만 이었다. 막다른 길은 그리되 차가 들어가지 않는다.',
          'nodes': {k: v for k, v in anodes.items() if k in usedn}, 'links': alinks, 'joins': [j for j in joins if j[2] in usedn]}
    json.dump(ao, open(ALLEY_OUT, 'w', encoding='utf8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    tot = sum(sum(math.dist((l[5][i], l[5][i + 1]), (l[5][i + 2], l[5][i + 3])) for i in range(0, len(l[5]) - 2, 2)) for l in alinks)
    print('through', sum(l[6] for l in alinks), 'alleys', len(alinks), 'km', round(tot / 1000, 1), 'joins', len(ao['joins']), 'size KB', round(os.path.getsize(ALLEY_OUT) / 1024, 1))
