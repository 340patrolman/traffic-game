# 내 둘레(js/near.js)가 쓰는 찾기표: 어느 시군구 자료를 받을지. 입력 = 데이터 압축지도 권역 저장소들의 manifest.json(행정동 가운데 자리)
# 쓰기: py -3.12 -X utf8 tools/near-bake.py <datamap-data-* 들이 있는 폴더>
import glob, json, os, sys
root = sys.argv[1]; repos, gus, seen = [], [], set()
for p in sorted(glob.glob(os.path.join(root, 'datamap-data-*', 'manifest.json'))):
    repo = os.path.basename(os.path.dirname(p)); repos.append(repo)
    for g in json.load(open(p, encoding='utf-8'))['gus']:
        if g['gu'] in seen: continue
        seen.add(g['gu']); d = []
        for n, lon, lat in g['d']: d += [n, round(lon * 1000), round(lat * 1000)]
        gus.append([g['gu'], len(repos) - 1, g['name'], d])
o = {'schema': 'tg-near/1', 'source': '데이터 압축지도 manifest.json 의 행정동 가운데 자리(통계청 SGIS 행정동 경계 가공) — 천분의 일 도', 'fields': 'gus[코드, repos 번호, 이름, [동, 경도×1000, 위도×1000, …]]', 'repos': repos, 'gus': gus}
open('data/near-gu.json', 'w', encoding='utf-8', newline='\n').write(json.dumps(o, ensure_ascii=False, separators=(',', ':')))
print(len(gus), '시군구', os.path.getsize('data/near-gu.json'), 'B')
