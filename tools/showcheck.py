"""보여주기 설명 글 대조 — data/laws.json 의 show 칸(text·warn·note)이 T-Book 에 글자 그대로 있는지.
usage: py -3.12 -X utf8 tools/showcheck.py <T-Book index.html>      (끝 코드 1 = 어긋남 → 글을 T-Book 최신 판에 맞춘다)
공백·글머리표만 무시한다. `scene`(장면에 대한 게임의 말)·`field`(소유자 현장 기준 — 티북에 넣기 전)·이름표(labels)·제목은 대조하지 않는다."""
import sys, os, re, io, json, html

if len(sys.argv) < 2:
    print(__doc__); sys.exit(2)
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
tb = open(sys.argv[1], encoding='utf-8').read()
here = os.path.dirname(os.path.abspath(__file__))
show = json.load(open(os.path.join(here, '..', 'data', 'laws.json'), encoding='utf-8'))['show']
norm = lambda s: re.sub(r'[\s•▶]+', '', s)
body = norm(tb) + '\n' + norm(html.unescape(re.sub(r'<[^>]+>', '', tb)))
bad = 0
for topic, v in show.items():
    if not isinstance(v, dict):
        continue
    total, miss = 0, []
    for st in v['steps']:
        for key in ('text', 'warn', 'note'):
            x = st.get(key)
            for t in (x if isinstance(x, list) else [x] if x else []):
                total += 1
                if norm(t) not in body:
                    miss.append((st['id'], key, t))
    print('%s: 문장 %d · T-Book 에 없는 것 %d' % (topic, total, len(miss)))
    for m in miss:
        print('   %s %s | %s' % m)
    bad += len(miss)
    for st in v['steps']:
        if st.get('field'):
            print('   (현장 기준 · 티북에 아직 없을 수 있음) %s | %s' % (st['id'], st['field']))
sys.exit(1 if bad else 0)
