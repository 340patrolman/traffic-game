# 실제처럼 근무(real.html)의 건물 자리: seocho-full-buildings.json(OSM)에서 서울성모병원사거리 둘레만 떼어 교차로 축에 맞춰 돌린다 → js/real-data.js
#  python3 tools/real-bake.py   (사거리 가운데 = 127.00347, 37.5020 · 반포대로 방향이 -z 가 되게 30.2도 돌림)
#  python3 tools/real-bake.py gt   고속터미널사거리(가운데 = 127.00126, 37.50495 · data/ontology-seocho.json ix.terminalUnder · 그 자리 반포대로 방향 22도) → js/real-data-gt.js
import json, math, os, sys
GT = len(sys.argv) > 1 and sys.argv[1] == 'gt'
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
b = json.load(open(os.path.join(R, 'data/maps/seocho-full-buildings.json')))['buildings']
CX, CZ, TH = (1866.1, 272.25, math.radians(-22)) if GT else (2062.4, 599.7, math.radians(-30.2))
FAR = 470 if GT else 700; EX, EZ = (32, 22) if GT else (29, 30)   # 건물이 넘지 않게 할 길가
def rot(p): x, z = p[0] - CX, p[1] - CZ; return (x * math.cos(TH) + z * math.sin(TH), -x * math.sin(TH) + z * math.cos(TH))
def kind(n, lv):
    n = n or ''
    if '동궁' in n or '아파트' in n or (n[:3].isdigit() and n.endswith('동')): return 'apt'
    if '성모병원' in n and '별관' not in n: return 'hosp'
    if any(k in n for k in ('성의', '의과', '간호', '별관', '장례', '응용')): return 'inst'
    if '신세계' in n or '센트럴' in n or '파미에' in n or '터미널' in n: return 'dept'
    if '호텔' in n: return 'hotel'
    if any(k in n for k in ('조달청', '연구원', '효성')) or lv >= 9: return 'office'
    return 'low'
LV = {'hosp': 22, 'inst': 7, 'dept': 6, 'hotel': 32, 'office': 10, 'low': 5, 'apt': 26}
out = []
for q in b:
    P = [rot(p) for p in q['p']]
    if P[0] == P[-1]: P = P[:-1]
    d = min(math.hypot(*p) for p in P)
    if d > FAR: continue
    # 길 위로 넘어온 모서리는 길가 9m 밖으로 민다(실제 길은 조금 굽었는데 여기서는 곧게 편 탓)
    def push(p):
        x, z = p
        if abs(z) < 420 and abs(x) < EX and abs(z) > EZ + 2: x = math.copysign(EX, x if x else 1)
        if abs(x) < 420 and abs(z) < EZ and abs(x) > EX + 3: z = math.copysign(EZ, z if z else 1)
        return (x, z)
    cx, cz = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    if (abs(cx) < 24 or abs(cz) < 24): continue
    P = [push((abs(p[0]) * (1 if cx > 0 else -1) if abs(p[0]) < 29 and (p[0] > 0) != (cx > 0) else p[0], abs(p[1]) * (1 if cz > 0 else -1) if abs(p[1]) < 29 and (p[1] > 0) != (cz > 0) else p[1])) for p in P]
    Q = []
    for p in P:
        if not Q or math.hypot(p[0] - Q[-1][0], p[1] - Q[-1][1]) > 0.8: Q.append(p)
    A = sum(Q[i][0] * Q[(i + 1) % len(Q)][1] - Q[(i + 1) % len(Q)][0] * Q[i][1] for i in range(len(Q))) / 2
    if abs(A) < 60 or len(Q) < 3: continue
    if A < 0: Q = Q[::-1]
    k = kind(q.get('n'), q['lv']); lv = q['lv'] or LV[k]
    if k == 'low' and not q['lv']: lv = 3 + int(abs(A)) % 4
    out.append({'k': k, 'lv': lv, 'r': 1 if q['lv'] else 0, 'n': q.get('n') or '', 'p': [round(v, 1) for p in Q for v in p]})
if GT: out = [q for q in out if q['k'] != 'hosp']
s = '// 건물 자리(tools/real-bake.py 가 만든다 — 손으로 고치지 않는다). 윤곽 = © OpenStreetMap contributors(ODbL) 2026-09-28 수집. r = 1 이면 층수도 OSM 값, 0 이면 설계값.\nTG.RealSite' + ('GT' if GT else '') + ' = ' + json.dumps({'b': out}, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(R, 'js/real-data-gt.js' if GT else 'js/real-data.js'), 'w').write(s); print(len(out), len(s)); 
for q in out:
    if min(math.hypot(q['p'][i], q['p'][i + 1]) for i in range(0, len(q['p']), 2)) < 130: print(q['k'], q['lv'], q['n'], q['p'][:12])
