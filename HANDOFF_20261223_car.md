# HANDOFF 2026-12-23 (2) — 사람을 새로(v0.10.193)
- 이번 결과: 3D 사람 전부 새로(js/people-data.js·js/humans.js) · 지구대 업무 구경 사람은 소유자 그림(js/patrol-people.js).
- 상태: 배포됨(2026-12-25 · PR #17 · 라이브 v0.10.193 · 파일 대조 일치).
- 남은 일: 실제 폰에서 첫 로딩(사람 자료 2.4MB)과 프레임 확인 · 안 쓰는 js/humans-data.js·lib/GLTFLoader.js 를 지울지 결정.
- 먼저 볼 파일: CLAUDE-HISTORY.md v0.10.193 · tools/people-bake.py

# HANDOFF 2026-12-23 — 일반 차량 차체(v0.10.191)
- 이번 결과: 도로 위 승용·해치백·SUV·승합 차체를 새로 짰다(`js/carbody.js`). 트럭 짐칸이 뚫려 보이던 것도 고쳤다. 규칙·물리·단속은 그대로.
- 상태: 배포됨(2026-12-25 · PR #17 · 라이브 v0.10.193 · 파일 대조 일치).
- 남은 일: 실제 폰에서 프레임 확인. 이어서 한다면 순찰차 → 버스·트럭 앞머리 순서.
- 먼저 볼 파일: js/carbody.js · js/vehmesh.js(build·glass) · CLAUDE-HISTORY.md v0.10.191
