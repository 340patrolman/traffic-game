#!/usr/bin/env python3
"""교통안전 이야기 읽는 목소리 굽기 (2026-12-26 형님 「tts를 좀 더 부드럽게」)
글(tools/voice-lines.json) → 목소리(data/voice/<이야기>.mp3) + 자리표(js/voice-pack.js)
목소리 만드는 틀: Supertonic 3 (Supertone) — 틀 코드 MIT, 목소리 자료 OpenRAIL-M. 돈 들지 않고 이 컴퓨터 안에서만 돈다(서버 0).
  · 만든 소리의 권리는 주장하지 않음(6조) · 「기계가 만든 목소리」라고 밝혀야 함(붙임 A-e) → promo.html 고르기 화면 아래에 적음
  · 남을 흉내 내거나 속이는 데, 법 집행 판단에 쓰지 않음(붙임 A) → 교통안전 이야기 읽기에만 쓴다
쓰는 법: python3 tools/voice-bake.py <모델 폴더> [이야기 목소리 번호=2] [--out 폴더] [--only bus,back]
  모델 = github.com/k2-fsa/sherpa-onnx 의 tts-models 배포판 sherpa-onnx-supertonic-3-tts-int8 (저장소에는 넣지 않는다)
"""
import sys, json, re, os, subprocess, wave, numpy as np
import sherpa_onnx
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SR = 44100
def model(d, th=4):
    m = sherpa_onnx.OfflineTtsSupertonicModelConfig(duration_predictor=d + '/duration_predictor.int8.onnx', text_encoder=d + '/text_encoder.int8.onnx', vector_estimator=d + '/vector_estimator.int8.onnx', vocoder=d + '/vocoder.int8.onnx', tts_json=d + '/tts.json', unicode_indexer=d + '/unicode_indexer.bin', voice_style=d + '/voice.bin')
    return sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(supertonic=m, num_threads=th, provider='cpu')))
# 화자: [목소리 번호, 높이 배수, 빠르기]. 아이는 높이를 올려 만든다(진짜 아이 목소리가 아니다)
CAST = {'narrator': [2, 1.0, 0.96], 'kid': [1, 1.13, 0.98], 'officer': [8, 0.97, 0.98], '토수니': [3, 1.20, 0.94], '민지': [0, 1.17, 0.98], '준호': [8, 1.10, 1.02], '서연': [3, 1.03, 1.0], '아빠': [7, 1.0, 0.96], '선생님': [4, 1.05, 0.97]}
def spoken(t):
    for a, b in [('시속 30km', '시속 삼십 킬로미터'), ('17m', '십칠 미터'), ('2초', '이 초'), ('…', '...'), ('112', '일일이'), ('119', '일일구')]: t = t.replace(a, b)
    return t
def sh(args, x): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-'] + args, input=x.astype('<f4').tobytes(), capture_output=True, check=True).stdout
def say(tts, text, who, takes=3, cast=CAST):
    sid, pit, spd = cast.get(who, cast['narrator']); L = []
    for k in range(takes):
        g = sherpa_onnx.GenerationConfig(); g.sid = sid; g.speed = spd / pit; g.num_steps = 16; g.extra = {'lang': 'ko'}; a = tts.generate(spoken(text), g); x = np.array(a.samples, dtype=np.float32)
        e = np.convolve(np.abs(x), np.ones(441) / 441, 'same'); i = np.where(e > 0.006)[0]; x = x[max(0, i[0] - 1300):min(len(x), i[-1] + 4400)]; L.append(x)
    n = np.array([len(x) for x in L]); x = L[int(np.argmin(np.abs(n - np.median(n))))]   # 셋 가운데 길이가 가운데인 것(말이 늘어지거나 잘린 것을 거른다)
    f = ('asetrate=%d,aresample=%d,' % (int(SR * pit), SR) if pit != 1 else '') + 'highpass=f=70,treble=g=-2.5:f=6500,acompressor=threshold=0.16:ratio=2.2:attack=8:release=140:makeup=1.2'
    y = np.frombuffer(sh(['-af', f, '-ar', str(SR), '-f', 'f32le', '-'], x), dtype='<f4').copy(); m = np.abs(y) > 0.02; y *= 0.105 / np.sqrt((y[m] ** 2).mean()); y = np.tanh(y * 1.05)
    a = int(0.012 * SR); b = int(0.05 * SR); y[:a] *= np.linspace(0, 1, a); y[-b:] *= np.linspace(1, 0, b); return y
if __name__ == '__main__':
    A = [a for i, a in enumerate(sys.argv) if i and not a.startswith('--') and not sys.argv[i - 1].startswith('--')]; tts = model(A[0])
    if len(A) > 1: CAST['narrator'][0] = int(A[1])
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else ROOT + '/data/voice'; os.makedirs(out, exist_ok=True)
    J = json.load(open(HERE + '/voice-lines.json', encoding='utf-8')); M = {}
    only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None   # 몇 편만: 나머지 자리표는 그대로 둔다
    if only: M = json.loads(re.search(r'TG.VoicePack = (.*);', open(ROOT + '/js/voice-pack.js', encoding='utf-8').read())[1])
    for st, L in J.items():
        if only and st not in only: continue
        buf = [np.zeros(int(0.1 * SR), np.float32)]; t = 0.1; T = {}
        for who, text in L:
            y = say(tts, text, who); T[who + '|' + text] = [round(t, 3), round(len(y) / SR, 3)]; buf += [y, np.zeros(int(0.15 * SR), np.float32)]; t += (len(y) + int(0.15 * SR)) / SR
        sh(['-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', '-y', out + '/' + st + '.mp3'], np.concatenate(buf)); M[st] = T; print(st, len(L), round(t, 1), 's', os.path.getsize(out + '/' + st + '.mp3') // 1024, 'KB', flush=True)
    p = (ROOT + '/js/voice-pack.js') if '--out' not in sys.argv else out + '/voice-pack.js'
    open(p, 'w', encoding='utf-8').write('// 자동 생성: tools/voice-bake.py. 이야기 → { 화자|글: [시작 초, 길이 초] }. 소리는 data/voice/<이야기>.mp3\nTG.VoicePack = ' + json.dumps(M, ensure_ascii=False, separators=(',', ':')) + ';\n')
