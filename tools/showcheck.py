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
# 🗣 말 주고받기(talk) — say·tip·warn·close 와 대답의 t·why 가 원문 그대로인지(gsay·gt·gwhy·scene·label 은 게임이 지은 말)
talk = json.load(open(os.path.join(here, '..', 'data', 'laws.json'), encoding='utf-8')).get('talk')
if talk:
    items = [('close', 'close', t) for t in talk.get('close', [])]
    if talk.get('often'):
        items.append(('dex', 'often', talk['often']))
    for c in talk['cases']:
        items += [(c['id'], k, c[k]) for k in ('tip', 'warn') if c.get(k)]
        for tn in c['turns']:
            if tn.get('say'):
                items.append((c['id'], 'say', tn['say']))
            for op in tn['opts']:
                items += [(c['id'], k, op[k]) for k in ('t', 'why') if op.get(k)]
    # 🔒 티북에서 잠근 칸(psych_content·spicy_content·staff_content)의 문장은 공개 게임에 싣지 않는다 — 잠금 칸과 스크립트를 걷어 낸 화면 글에 있어야 한다
    page = tb
    for lock in ('spicy_content', 'psych_content', 'staff_content'):
        a0, depth, a1 = page.find('<div id="%s"' % lock), 0, 0
        for m in re.finditer(r'<(/?)div\b[^>]*>', page[a0:] if a0 >= 0 else ''):
            depth += -1 if m.group(1) else 1
            if depth == 0:
                a1 = a0 + m.end()
                break
        if a0 < 0 or not a1:
            print('talk: 잠금 칸(%s)을 못 찾았다 — 티북 구조가 바뀌었는지 본다' % lock); bad += 1
        else:
            page = page[:a0] + ' ' + page[a1:]
    shown = re.sub(r'<script[\s\S]*?</script>|<!--[\s\S]*?-->', ' ', page)
    opened = norm(html.unescape(re.sub(r'<[^>]+>', '', shown)))
    items += [(c['id'], 'bone', c['bone']) for c in talk['cases'] if c.get('bone')]
    shut = [m for m in items if norm(m[2]) not in opened]
    print('talk: 열린 화면 글에 없는(잠금·스크립트) 문장 %d' % len(shut))
    for m in shut:
        print('   %s %s | %s' % m)
    bad += len(shut)
    miss = [m for m in items if norm(m[2]) not in body]
    print('talk: 문장 %d · T-Book 에 없는 것 %d' % (len(items), len(miss)))
    for m in miss:
        print('   %s %s | %s' % m)
    bad += len(miss)
# 👀 실제 도로 보여주기(netdemo) — tbook·warn·say(g 표시 없는 말)가 잠금 칸 밖의 화면 글에 그대로 있는지. h·scene·note·g 는 게임이 지은 말
nd = json.load(open(os.path.join(here, '..', 'data', 'laws.json'), encoding='utf-8')).get('netdemo')
if nd:
    page = tb
    for lock in ('spicy_content', 'psych_content', 'staff_content'):
        a0, depth, a1 = page.find('<div id="%s"' % lock), 0, 0
        for m in re.finditer(r'<(/?)div\b[^>]*>', page[a0:] if a0 >= 0 else ''):
            depth += -1 if m.group(1) else 1
            if depth == 0:
                a1 = a0 + m.end()
                break
        if a0 < 0 or not a1:
            print('netdemo: 잠금 칸(%s)을 못 찾았다' % lock); bad += 1
        else:
            page = page[:a0] + ' ' + page[a1:]
    shown = norm(html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<script[\s\S]*?</script>|<!--[\s\S]*?-->', ' ', page))))
    total, miss = 0, []
    for key in ('enforce', 'defend', 'emergency'):
        for st in nd[key]['steps']:
            lines = list(st.get('tbook', [])) + ([st['warn']] if st.get('warn') else []) + [x['t'] for x in st.get('say', []) if not x.get('g')]
            for t in lines:
                total += 1
                if norm(t) not in shown:
                    miss.append((key, st['id'], t))
    print('netdemo: 문장 %d · T-Book 화면 글에 없는 것 %d' % (total, len(miss)))
    for m in miss:
        print('   %s %s | %s' % m)
    bad += len(miss)
# 🏢 지구대 업무 구경(patrol) — 업무마다 steps[].text·warn·note 와 notice 가 T-Book 「지역경찰」 화면(page-police_gen) 원문 그대로인지.
#   title·scene·이름표는 게임이 지은 말이라 대조하지 않는다. 장면 속 사람·물건은 그림(게임 설계).
pt = json.load(open(os.path.join(here, '..', 'data', 'laws.json'), encoding='utf-8')).get('patrol')
if pt:
    i0 = tb.find('id="page-police_gen"')
    j0 = tb.find('<div class="page', i0 + 50) if i0 >= 0 else -1
    if i0 < 0 or j0 < 0:
        print('patrol: T-Book 에서 지역경찰 화면(page-police_gen)을 못 찾았다 — 구조가 바뀌었는지 본다'); bad += 1
    else:
        pg = norm(html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>', ' ', tb[i0:j0]))))
        total, miss = 0, []
        lines = [('notice', 'notice', pt['notice'])]
        for tk in pt['tasks']:
            for st in tk['steps']:
                for key in ('text', 'warn', 'note'):
                    x = st.get(key)
                    for t in (x if isinstance(x, list) else [x] if x else []):
                        lines.append((tk['id'] + '/' + st['id'], key, t))
        for who, key, t in lines:
            total += 1
            if norm(t) not in pg:
                miss.append((who, key, t))
        print('patrol: 문장 %d · 지역경찰 화면에 없는 것 %d' % (total, len(miss)))
        for m in miss:
            print('   %s %s | %s' % m)
        bad += len(miss)
sys.exit(1 if bad else 0)
