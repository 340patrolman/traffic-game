# HANDOFF 2027-01-02 — 교통안전 이야기 여섯 편 더
- 이번 결과: 브랜치 `claude/safety-city-gap`(v0.10.231 위). 병합·공개는 소유자 말씀 뒤. 판 번호(config.js · html ?v= · sw CACHE)는 병합 직전에 올린다.
- 먼저 볼 파일: js/safe-more.js(이야기 여섯 · 소품 `TG.SafeProps` · `bigTurn`), js/safe-film.js 의 `prop`(소품을 잇는 한 줄), js/safe-ui.js `lawLine`, data/laws.json `safeStory`.
- 점검: promo.html?auto=1 에서 tools/safe-audit.js → `TG.safeAudit('bus')`. 버스 안 이야기(belt)는 사람이 버스와 함께 달리므로 「찻길 위」「너무 빠름」이 뜨는 것이 맞다.
- 소리: js/safe-sound.js 의 `scene`(바탕·차) · `hit`(한 번 나는 소리). 이야기에는 `cue: { 갈래: [[시각, 이름, 크기, 누구]] }`. 목소리를 몇 편만 다시 구울 때는 tools/voice-bake.py 의 `--only`.
- 미확인: 실제 폰의 빠르기 · 소리 · 글자 자리.
- 나이별 과정: js/safe-learn.js 의 `TG.SafeCourse`(차례) · `card()`(이야기에서 한 순간을 빌림). 찾기 자리를 고칠 때는 가로·세로 두 모양을 다 볼 것(세로는 cam 의 `pt`). 새 말을 더하면 tools/voice-lines.json 과 목소리도.
