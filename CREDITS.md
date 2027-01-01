# CREDITS — 외부에서 가져온 것

SEOUL PATROL 의 건물·차량·표지·소리는 전부 코드로 만든다. 아래만 예외다(2026-09-17 소유자 결정 「절충 — 사람 모델만, 파일 안에 심기」).
파일로 두지 않고 `js/*.js` 안에 base64 로 심었으므로 게임은 여전히 네트워크 요청 0 · 오프라인 · file:// 실행이다.

## 사람 모델

* **v0.10.193 부터**: 화면의 사람은 이 저장소가 만든 것(`tools/people-bake.py` → `js/people-data.js`)과 소유자가 준 그림(`js/patrol-people.js`)이다. 아래 Kenney 자료는 `tools/showroom.html` 만 쓴다.

* **Characters**: "Animated Characters" by **Kenney** (www.kenney.nl) — **CC0 1.0** (퍼블릭 도메인)
  * 받은 곳: pmndrs/market-assets (github.com/pmndrs/market-assets, commit `c9cfa02`) — `info.json` 의 `license: 1` = CC0
  * 가공: Draco 압축 해제(gltf-transform copy) → 내장 텍스처 제거 → `js/humans-data.js` 에 base64 로 심음
  * 쓰는 메시: `skater-male`
* **한국형 스킨**(`police_summer` 등): 위 Kenney 스킨을 바탕으로 머리색·피부톤·복장을 다시 칠함(교통경찰 하계 근무복 — 소유자 제공 사진 기준).
  1024px JPEG 로 줄여 심음. 스킨은 CC0 원본의 2차 작업물이다.
* 정모·신호봉은 모델에 없어 코드로 만든다(`js/humans.js`).

## 목소리 (교통안전 이야기 여덟 편)

* `data/voice/*.mp3` — 글은 이 저장소 것, 소리는 **컴퓨터가 만든 목소리**. 만든 틀: **Supertonic 3** (Supertone) — 틀 코드 MIT · 목소리 자료 **OpenRAIL-M**.
  * 받은 곳: github.com/k2-fsa/sherpa-onnx 배포판 `tts-models` 의 `sherpa-onnx-supertonic-3-tts-int8-2026-05-11`. 자료 자체는 저장소에 넣지 않고, 만든 소리만 넣는다. 무료이고 우리 컴퓨터 안에서만 돌렸다.
  * 조건: 만든 소리에 권리를 주장하지 않는다(6조) · 기계가 만든 것임을 밝혀야 한다(붙임 A) → 이야기 고르기 화면에 적음 · 남을 흉내 내거나 속이는 데, 해치는 데, 법 집행 판단에 쓰지 않는다 → 교통안전 이야기 읽기에만 쓴다.
  * 특정 사람의 목소리를 흉내 낸 것이 아니라 틀에 들어 있는 기본 목소리다. 아이 목소리는 어른 목소리의 높이를 올린 것이다.
* 끼익·효과음은 전부 코드로 만든다(`js/skid.js` · `js/audio.js`).

## 라이브러리

* **three.js r128** (MIT) — `lib/three.min.js`
* **GLTFLoader.js r128** (MIT, three.js 저장소 `examples/js/loaders/GLTFLoader.js`) — `lib/GLTFLoader.js`

## 이미지

* 경찰 표장(`js/emblem.js`): 소유자가 제공한 실물 마크 — 교통안전 홍보·공익 목적(소유자 확인).

## 자료(지도·통계)

* 교통사고: 도로교통공단 교통사고분석시스템(TAAS) — 출처 표시 의무(게임 안 레이어 패널·인트로에 표기)
* 신호 주기: 경찰청 교차로계획정보(공공데이터포털) — 출처 표시 의무
* 실제 도로 형상: © OpenStreetMap contributors — ODbL
* 행정동 경계: 통계청 통계지리정보서비스(SGIS) 행정동 경계를 가공한 vuski/admdongkor(ver20260701) — 공공누리 제1유형(출처 표시) · `data/dong-seocho.json`(서초구 18개 동) · 교차로·지금 선 자리의 행정동 판정에 쓴다

## 도시 공공데이터(v0.10.44 · 2026-09-28 수집 · 서초구 디지털 트윈 전용)
- **서울특별시 문화행사 정보**(서울 열린데이터광장 culturalEventInfo) — 서초구 + 서초 쪽 한강공원 행사·축제 329건 · 공공누리 제1유형(출처표시)
- **서울특별시 교통량 조사**(서울 열린데이터광장 VolInfo·SpotInfo) — 서초 조사 지점 7곳 시간대별(2026-09-15·16·19·20) · 공공누리 제1유형(출처표시)
- **서울특별시경찰청 「오늘의 주요집회」**(www.smpa.go.kr 집회/시위 게시판 본문) — 관할 서초 2026-07-20~09-28 · 15건(주최자 이름 없음 · 신고 인원은 신고값)
- **전국무인교통단속카메라표준데이터**(공공데이터포털 · 행정안전부 표준데이터 · 서초구분 222대 · 기준일 2026-04-06)
- 자리는 **OpenStreetMap contributors (ODbL)** 도로 중심선으로 고무판 변환해 옮긴다. 정곡빌딩·CU양재역점은 OSM 에 없어 가까운 자리로 둔 **근사**다.

## 데이터 압축지도(map2d.html · v0.10.57) 공공데이터 묶음 `data/pubdata-seocho.json`
- **서울시 생활인구**(행정동 단위 · LOCAL_PEOPLE_DONG · 2026년 7월) — 평일·주말 시간대 평균. KT 통신 자료로 추정한 체류 인구
- **도로교통공단 교통사고정보 개방시스템** — 음주운전 사고다발지 · 사고위험지역(좌표 UTM-K → WGS84 변환) · 출처와 자료 링크 표시 의무
- **서울시 교통카드 승하차**(지하철 역별 · 버스 정류장별 시간대 · 2026년 6월) · 버스정류소 위치
- **서울 열린데이터광장 OpenAPI**(2026-09-28): 병의원·응급실(TbHospitalInfo) · 약국 운영시간(TbPharmacyOperateInfo) · 무더위쉼터(TbGtnHwcwP) · 한파쉼터(TbGtnCwP) · 따릉이 대여소(tbCycleStationInfo) · 공영주차장(GetParkInfo) — 공공누리 1유형(출처 표시)
- **서울 C-ITS 교차로 지도정보**(서울특별시 교통빅데이터플랫폼 · 2026-09-10) — 신호 교차로 번호·이름
- **OpenStreetMap contributors (ODbL)** — 경찰·소방·학교·편의점·은행·주차장·지하철 출입구 등 시설(서초구 경계 안 · 2026-09-28)
- CCTV 위치는 넣지 않았다 — 서울시가 보안 문제로 공개를 끝냈다(2025-12-02)

## 경찰 관서 `data/police-seocho.json`(v0.10.63)
- **경찰청_전국 지구대 파출소 주소 현황_20251231** — 공공데이터포털(data.go.kr/data/15077036) · 경찰청 범죄예방대응국 지역경찰운영과 · 이용허락범위 제한 없음 · 받은 날 2026-09-28. 이름·소속·주소만 있고 좌표가 없다
- 자리는 **OpenStreetMap contributors (ODbL)** 의 같은 도로명주소·같은 이름 경찰 관서로 잡았다(Overpass 2026-09-28). 서초2·서초3·서초·이수·방배1 파출소는 OSM 에 없어 같은 길 건물번호 사이를 이어 잡은 **근사**다
- 경찰서 청사 위치·대표번호 — 경찰민원24(2026-09-09 · T-Book PS_PTS 와 같은 값)

## 데이터 압축지도 층 추가(v0.10.74 · 2026-10-02 · T-Book 교통관리 요청)
- **경찰서 관할(서초·방배)** `data/jur-seocho.json` — 「경찰청과 그 소속기관 직제 시행규칙」 별표2(행정안전부령 제640호, 2026.8.31 시행) +
  통계청 SGIS 행정동 경계(가공 vuski/admdongkor ver20260701 · 공공누리 제1유형 · **CC BY 4.0 — 출처 표시 의무**). T-Book v22.80 관할 판정(13_관할경계)과 같은 원자료.
- **T-GIS 신호 교차로** `data/tgis-seocho.json` — 서울시 T-GIS 교통안전시설물 「교차로(A008_P)」(공공데이터 · 교통운영과). 전기 고객번호·계량기번호는 옮기지 않음.
- **차로별 통행 방향(노면 화살표)·정지선·횡단보도** `data/maps/seocho-full.json`·`seocho-1to1.json` 의 `tgis` 칸 — 서울특별시 교통안전시설물(서울 열린데이터광장 · 교통운영과): 차선 A058_L(OA-15537) · 방향표시 A055_P(OA-15536) · 횡단보도 A004_A(OA-15554) · 교차로 A008_P(OA-15534). 이용허락범위 제한 없음(출처 표시). 굽는 도구 `tools/tgis-bake.py` — 원자료는 저장소에 넣지 않는다. 차선·횡단보도 마지막 기록 2021 · 방향표시 2026-09.
- **길목** `data/spot-seocho.json` — T-Book 길목(tbook-spot v0.2) 자료: 서울시 교통카드 정류장·역별 시간대 하차(2026년 6월) · TAAS 사고다발지(도로교통공단 · 출처 표시 의무).

## 데이터 압축지도 v0.10.76 — 바탕 지도 · 흐름 · 실시간 한 장 · 관할
- **바탕 지도**: © OpenStreetMap contributors — ODbL · 도로 전부(고속~보행·자전거) · 물 · 녹지 · 철도 · 주차장(Overpass 2026-10-04 · `data/base-seocho.json`)
- **서울시 실시간 도시데이터**(서울 열린데이터광장 OA-21285) + **서울시 주요 121장소 영역**(OA-21778) — 인구 혼잡도·12시간 예측 · 실시간 카드 결제(신한카드 표본) · 버스·지하철 누적 승하차 · 도로 소통(TOPIS 링크) · **받은 시각 한 장**(`data/live-seocho.json`, `tools/flow-bake.py live` 로 다시 받는다)
- **서울시 상권분석서비스 추정매출-행정동**(VwsmAdstrdSelngW · 2026년 2분기) — 카드사 결제 자료로 추정한 행정동 매출 · 시간대 6구간 · 요일 · 업종
- **서울시 버스노선별 정류장별 시간대별 승하차 인원**(2026년 6월) · **지하철 호선별 역별 시간대별 승하차 인원**(CardSubwayTime 2026년 6월) — 교통카드 · 승차/하차 따로(`data/flow-seocho.json`)
- **경찰서 관할**: 별표2 + 통계청 SGIS 행정동 경계(CC BY 4.0) · 반포동 다섯 동의 관서는 **소유자 현장 지식(2026-10-04)** 이고 서울시 T-GIS 교차로 관할 칸(NW_PE)과 맞대 확인 · 반포4동은 반포대로 OSM 중심선으로 가름
- 서울 열린데이터광장 자료는 출처 표시 조건(공공누리 제1유형 · 자료별 이용조건을 따름). 인증키는 저장소에 없다(로컬 `07_API키/keys.json` 에서만 읽는다).
- **서울시 상권분석서비스**(OA-15560 영역-상권 · 추정매출·길단위유동인구·직장인구·상주인구·점포·집객시설·상권변화지표 OpenAPI) — `data/trdar-seocho.json`
- **안심귀갓길 안전시설물·서비스(OA-21696·21697) · AED(OA-20327) · 소방용수(OA-21306) · 서초구 불법주정차 단속 CCTV(OA-20493) · 견인차량보관소(OA-20439) · 공중화장실(OA-22586) · 안심택배함(OA-20922) · 치매안심센터(OA-20352)** — 서울 열린데이터광장 · `data/safety-seocho.json`
- **도로교통공단 다발지역 OpenAPI**(opendata.koroad.or.kr frequentzone · 2016~2025) — `data/hot10-seocho.json`
- 교차로 이름: 서울시 T-GIS 교차로 · 서울 C-ITS · © OpenStreetMap contributors(ODbL)

## 실제 도로망 주행(net.html)
- 도로 중심선: 국가교통정보센터(ITS) 표준노드링크
- 도로 면·교통섬·방지턱·노면 표시·신호: 서울특별시(교통안전시설물관리시스템 · 서울 열린데이터광장) — 데이터 압축지도 `data/tgis-lane`·`fac-signal` 에서 뽑음
- 골목·건물: © OpenStreetMap contributors (ODbL)
- 서초IC·반포IC 다리 위치: ITS 표준노드링크 도로 유형 + © OpenStreetMap contributors (ODbL) 다리 선. 다리 높이·경사는 게임 설계값
- 실제 선이 없는 곳의 차선: 데이터 압축지도 `data/lane-approx`(ITS 표준노드링크 차로 수로 그은 근사)

## 실제처럼 근무(real.html)
- 건물 바닥 모양: © OpenStreetMap contributors (ODbL) — `js/real-data.js`(`tools/real-bake.py`). 층수가 없는 건물의 높이와 외벽·상가는 게임 설계값(그림)

## 시작 화면 예고편(media/intro-l.mp4 · intro-p.mp4)
- 이 게임의 3D 장면을 직접 찍어 이어 붙인 것. 바깥에서 가져온 영상·사진·소리 없음
- **지금 날씨**: [Open-Meteo](https://open-meteo.com/) 날씨 자료(CC BY 4.0 — 출처 표시). 첫 화면에서 서초구 좌표로 한 번 받는다. 무료 이용은 비상업용이라 게임을 유료로 바꾸면 이용 조건을 다시 확인한다.
