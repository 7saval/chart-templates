# B**5 기능 분석 — 범용 대시보드 SDK 구현 입력자료

> 목적: B**5(국내 업체 제품) 대시보드 솔루션의 **기능을 클린룸 방식으로 재구현**해, 도메인·프로젝트에 무관하게 붙였다 뗄 수 있는 **범용 대시보드 SDK**를 만들기 위한 요구사항 근거 자료.
> 제품 정의(우리 제품 기준 — B**5의 표방 가치와 구분, B**5 쪽은 1.0 참고): 최우선 가치는 **범용성** — 어느 백엔드 환경이든 **DB만 연결하면 대시보드를 그릴 수 있어야** 한다(9장 Dashboard Server). 이미 API가 있는 프로젝트는 서버 없이 호스트 API 어댑터로도 붙일 수 있다.
> 목표 기능 범위: B**5가 제공하는 **차트·그리드·맵·위젯 템플릿·레이아웃 전 종류**(부록 A 카탈로그)와 **고객 데이터셋 연결 → 노코드 차트 생성 → 레이아웃 배치·커스터마이즈** 흐름 전체(10장). 단, 구현 우선순위·단계는 grill-me에서 결정.
> 예시 호스트는 `dl-ops` 기존 화면과 `frontend-mono`의 `apps/gateway` 2곳이며, 대시보드는 특정 호스트(PPS26 포함)에 의존하지 않는다(8장). 레포는 `chart-templates` 모노레포로 **확정**(7장, 8.3).
> 원칙: B**5 코드·SDK 파일·지도 자산은 사용하지 않는다. 공개 데모/문서에서 관찰한 **동작과 공개 API 형태**만 참고하고, 구현은 자체 스택으로 새로 작성한다.
> 분석일: 2026-12-08 / 대상: demo.b**5.net SDK v21.0(2025/02/10), API 문서 v25.0, 사용설명서 v21.0(62p), www.b**5.net/ai

## 0. 우리 스택 (기존 프론트엔드 스택 그대로 유지)
React + TypeScript, axios, TanStack Query, Zustand, MSW, Playwright. 레포는 `chart-templates`(개인 계정, MVP 기간)를 `apps/` + `packages/` 모노레포로 개편해 사용한다(8.3 확정).
예시 호스트: `dl-ops` 기존 DL OPS 화면(서버 모드), `frontend-mono`의 `apps/gateway`(호스트 API 어댑터 모드). 대시보드 프론트엔드는 특정 백엔드를 전제하지 않고 어댑터로 연결하며, "DB만 연결" 모드를 위해 자체 Dashboard Server(Spring Boot)를 같은 레포 `server/`에 둔다(9장).
대체 라이브러리 후보: react-grid-layout(배치), ECharts(차트·지도), TanStack Table(그리드), html2canvas+jspdf(PDF), SheetJS(엑셀).

---

## 1. Dashboard

### 1.0 B**5가 내세우는 장점 (www.b**5.net/about "B**5를 이루는 9가지")
1. **배경**: 1999년부터 Flash→Flex→HTML5, 100% 자체·국산 기술, 서버·DB를 아는 개발진.
2. **HTML5 국제 표준**: ActiveX·플러그인 없이 모든 OS·브라우저, 어떤 표준 웹앱에도 바로 붙음.
3. **손쉬운 제작(No-code)**: 파워포인트 다루듯 드래그&드롭, 스타일(배경·글자·시리즈 색·범례) GUI 수정, 빈 슬라이드 + 8가지 기본 레이아웃, 레이아웃·대시보드 재활용. "인건비 최소 50% 절감", "일반 공무원이 1시간 내 구성(범정부 데이터분석시스템 교육)".
4. **풍부한 위젯**: 차트 대분류 38종·세부 200여 종(전부 자체 개발), 엑셀형 입력 그리드(차트 연동), 맵차트(국내 유일 표방), 텍스트·이미지·사운드·동영상·도형(화살표·리본), 외부 API·사용자 정의 위젯·필터·팝업, 위젯 간 연동.
5. **데이터 연동**: XML·String·Array·JSON·HTML table·CSV, 엑셀/CSV/JSON 파일 업로드, Web API·IoT·CCTV, **JDBC 지원 DB를 GUI에서 직접 연결**, **현업이 만드는 데이터셋 7방식(테이블·SQL·파일·조인·혼합·필터·집계)**.
6. **빅데이터 최적화**: Polling + Push(옵션) 수집, 관제·모니터링 현장 검증, 대용량 지역 데이터(지도 위 3D 육각 기둥).
7. **맞춤형 옵션**: 자원별 권한(대시보드·데이터 연결·데이터셋 × 조회/수정/삭제/관리), 개인화·공유, **SSO(SAML 2.0, OAuth 2.0, URL 인증, Custom)**, 알람(이메일·문자·앱 푸시), 타이머, 조건 표시·예약.
8. **분석 연결**: R·Hadoop·Spark·Flink 등 기존 분석 솔루션 결과 연동(옵션).
9. **AI 연동**: 5장 참고(마케팅 수준, 공개 API 미확인).
- 영업 측면 강점: GS인증 1등급(2019, 2022 Server), 나라장터·조달청 디지털서비스몰 등록, 공공 레퍼런스.
- 요약: B**5의 핵심 가치는 **"웹 표준으로 어디든 붙고, 개발자 없이 현업이 GUI로 만든다(차트 종류 + 노코드 + 데이터 연동)"** 이다. "DB만 연결"은 그중 데이터 연동 축(서버 제품)에 해당.

### 1.1 구조
- Dashboard ⊃ Slide[] ⊃ Widget[]. 슬라이드 = 페이지(네비게이터, 슬라이드쇼).
- 위젯은 절대좌표(x, y, width, height) + 격자 스냅(간격 ≤30px). 레이아웃 타입: headerless / window(타이틀바+최대화).
- 위젯 타입(v21): Clock, Text, Chart, Grid, MapChart, IFrame, Html, Video, Youtube, Image, ImageMasking, Sound, Control.
  v25 API 추가: Carousel, ComboBoxFilter, DateFilter, Figure, ScoreCard, PopUp, MenuBar.

### 1.2 편집기(노코드) — 관찰된 UI
- 설정 사이드바 3탭: **위젯**(보관함 / 만들기), **슬라이드**(목록 / 레이아웃), **대시보드**(편집모드, 네비게이터, 격자선·간격, 배경색, 경계 색·스타일(없음/실선/도트/이중선)·굵기).
- 위젯 추가: 리스트 클릭→슬라이드 클릭/드래그, 더블클릭=즉시 추가, **기존 위젯 위에 드롭=교체**.
- 선택 시: 8방향 리사이즈 핸들 + 툴바(잠금, 삭제, z-order 4종(맨앞/앞/뒤/맨뒤), 마스터 설정, 고정해제).
- 슬라이드 레이아웃 프리셋(빈, 1+3, 2+2, 2+3 …)을 새 슬라이드 또는 현재 슬라이드에 적용. Ctrl+X / Ctrl+V로 위젯을 빈 레이아웃 칸에 이동.
- 위젯 상세 패널: 라벨, X/Y/W/H, 타이틀바, 경계선(굵기·색) + **위젯 종류별 옵션**(차트: 제목/부제/범례 표시·위치/배경/투명도/패딩/글자크기).
- 저장: `getData()` → JSON. 레이아웃 템플릿만 별도 저장(`getTemplateData()`). 데모는 localStorage 저장.
- 기타: 회전(deg), 애니메이션, 마스터 위젯, PDF 저장, 슬라이드/위젯 캡처.

### 1.3 저장 JSON (관찰된 키)
- Dashboard: gap, enabled, gridlines, showSlideNavigator, showSideBarBtn, widgetPool, slides, masters, bindingSources, css, js, background*, border*, width/height/min/max, userData, showMenuBar
- Slide: id, slideName, background*, hidden, guideLines, widgets
- Widget: id, x, y, width, height, layoutType, type, title, label, icon, lock, deg, animation, background*, contentUrl, contentHtml, sampleData, sortOption, componentOptions, options{border*, borderRadius*, resizable, allowDrop, shadow}

### 1.4 노코드 위젯 생성 — 템플릿 카탈로그 (핵심)
- 템플릿 75종. 그룹: 차트 / 피라미드 / 트리맵 / 그리드(피벗 포함) / 맵차트 / 멀티미디어 / 필터(날짜, 콤보박스).
- 템플릿 하나 = `{label, type, thumbnail, sampleDataUrl, componentOptions:{componentLayoutId, componentLayoutType, componentLayoutJson, isAggregation, dataLimit, dataFields[]}}`
- **dataFields = 데이터 매핑 슬롯**: `{label:"수평축 필드", fieldName:"xField", category:"dimension"|"measure", maximum, columns:[{name,label,dataType}]}`
  - 슬롯 종류(24): group, column, xField, yField, nameField, field, radiusField, categoryField, textField, weightField, xFieldOpp, yFieldOpp, valueField, areaDataCode, rangeLegendDataField, areaCodeField, labelField, latDataField, lngDataField, titleField, bodyTextField, dataField, filterField, value
- 포맷터 프리셋: 정수, 소수 1~3자리, 날짜(YYYY-MM-DD 등), 통화, 단위(K/M/G).

### 1.5 데이터 계층 (v25 API 문서, 데모 미사용)
- DataService(상위) / RemoteDataService(param, defaultParameter, interval 폴링) / PushDataService(topic 기반 실시간).
- `dashboard.requestDataset(datasetId, param, ok, fail)` — 데이터셋 ID(UUID)는 서버 등록형으로 추정.
- `dashboard.addWidgetByTemplate(templateId, bindingSourceId, {dimensions:[{name}], measures:[{name}]})`
- `dashboard.setDefaultParameter(param)` — 모든 데이터소스 공통 파라미터.
- `dashboard.setDatasourceFilter(name, {values, operator: eq|in|gte|lte|between, datasources:[{id, field, type:'param'?}]})` — 한 필터를 여러 데이터소스에 적용. removeDatasourceFilter(s).
- Widget: getBindingSourceObject, getDataSource(원본), getDataProvider(가공), setTransformSourceHandler(topic,payload), setAggregateCompleteHandler, addFilterHandler(key,fn), layoutMetaData.
- 데이터셋 등록/관리 UI는 SDK 밖(Enterprise 서버로 추정). 매뉴얼 v21은 "JS 배열 전달"만 공식 명시.

### 1.6 위젯 간 연동
- `B**5.dashboard.createEvent(type)` → `evt.detail` → `slide.dispatchEvent` / `slide.addEventListener` / componentRemove 시 해제. 코드 기반(노코드 아님).
- 차트/그리드 이벤트는 레이아웃 속성에 문자열로 바인딩(`itemClickJsFunction="@widget.handler"`).
- 위젯 생명주기: componentReady, componentRemove, contentReady, contentRemove, active, deactive, maximize, resize, close.

---

## 2. Chart (예제 211 + 기능 172)
- 종류(36그룹): Line, Column(2D/3D/Cylinder, Stacked, 100%), Bar, Area, Pie, Bubble, Plot, Combination, From-To, Radar, Target vs Actual, History, RealTime(+Premium), Scroll, Event, Equalizer, BrokenAxis, Lollipop, Image, ImageMatrix, Wing, WindRose, Candlestick, TreeMap, Bump, WordCloud, Matrix, Pyramid, Histogram, Vector, ErrorBar, BoxPlot, Slide, Motion, Gauge(13).
- 정의: XML 레이아웃(`<B**5><Options><Caption/><Legend/></Options><Line2DChart><horizontalAxis><CategoryAxis categoryField/></horizontalAxis><series><Line2DSeries yField displayName/></series></Line2DChart></B**5>`) + 데이터(json/xml/csv/array, URL 또는 직접).
- 데이터 연동 15방식: 문자열/URL 레이아웃, XML·JSON·CSV URL, chartVars 주입, **HTML 테이블에서 추출**, 레이아웃만 바꿔 다른 차트로, 동적 레이아웃 생성.
- 실시간: `<RealTimeChart dataDisplayType="time" timePeriod interval>` + `<HttpServiceRepeater url interval method/>` (폴링).
- 인스턴스 API: setData/addData/setDataURLEx/getChartData/getCSVData, setLayout/getLayoutXML, setTheme/addTheme, setDataDrillDown(URL)/getDrillDownDepth, setSelectedIndex(ices)/getSelectedChartItem(s)/setRollOverIndex, saveAsImage/getSnapshot, show/hideDataEditor, setSlideData/sliderPlay, setContextMenuItems/setChartMenu, updateCrossRange, accessibilityPattern, redraw/resize.
- 기능 그룹: 축(19), 축라벨(19), 수치표시(16), 시리즈 디자인(13), 선/범위/배경(13), 추세선(6), 툴팁(7), 이펙트(9), 범례(9), 제목/메모(5), 확대/축소(8), 이벤트(9: 클릭 URL·다른 차트 생성·드릴다운·범례 클릭·완료 콜백), **데이터 에디터**(차트 하단 편집 표), 이미지 변환(로컬/서버), 대용량(3,000점), 여러 차트(십자선 동기화), 웹접근성(패턴, 스크린리더).

## 3. MapChart (데모 118)
- 구성 3요소: 레이아웃 XML + **SVG 지도**(전국 읍면동 2.1MB, path 3,376) + **MapDataBase XML**(코드 계층·라벨·위치 보정) + 데이터(`areaCodeField`, 기본 `code`).
- 코드 체계: B**5 자체 코드(서울=90000, 강남구=90100, 개포1동=90101). 행정표준코드 아님 → 매핑 필요.
- 지도: 한국(시도, 권역, 동 단위 전국, 구청, 남북한, 북한 구군), 세계(대륙, 32개국), 디자인맵, 평면도(비행기 좌석, 빌딩, 극장).
- 시리즈: Map(색칠), Plot, Bubble, Panel, Image, Route(경로+이동 이미지), Spark(지역 위 미니 컬럼/파이), Div(GIF).
- 드릴다운(세계→국가→주, 시도→시군구→동, 깊이별 다른 시리즈, 상위 복귀 이벤트), GIS 위경도 마커(latDataField/lngDataField), DataColorFill·패턴·범위 범례, 각종 JsFunction(fill/localFill/stroke/label/dataTip/title), 줌·이동·네비게이터, 2개 맵 연동.
- 대체 전략: 공개 행정경계 GeoJSON(행정표준코드) + ECharts registerMap. **지도 자산이 진입장벽**.

## 4. Grid (데모 154)
- 데이터: JSON/XML/CSV/TSV, Lazy loading, 페이징, Live Scrolling(대용량), SQL CONNECT BY 계층 변환.
- 편집: 셀 편집, 콤보·텍스트에어리어·자동완성 에디터, **Excel 키보드 모드**, Undo/Redo, 검증, 추가·수정·삭제 상태 컬럼, 변경분만 저장, 계층형 편집, 행 이동, 일괄 변경.
- 렌더러: HTML·링크·이미지·아이콘, 체크박스 헤더, 셀 내 SparkLine/Column/WinLoss.
- 엑셀: import(옵션·파싱함수·append·CSV), export(제목/꼬리말, 컬럼 지정, 비동기, 진행바, 서버 업로드, 읽기암호, 멀티시트).
- 분석: 그룹핑(합산, 그룹 패널), 자동 셀 병합 + 소계/합계, 푸터 집계, 필터·검색, **피벗**(다차원, 피벗 질의).
- 선택: 행/셀 단일·다중, 복사/붙여넣기, 체크박스/라디오. 기타: 정렬, 컬럼 이동·고정·숨김, 틀고정, 우클릭 메뉴, 다국어, 웹접근성, 그리드 2개 연동.

## 5. AI (www.b**5.net/ai) — 주장 vs 확인
| 주장 | 확인 결과 |
|---|---|
| 프롬프트로 위젯·차트 생성, 차트 유형 변경 | "ChatGPT에 프롬프트를 입력해 B**5에서 구현" — 외부 LLM이 설정 생성한 사례로 보임 |
| 통계 변환·예측 데이터 | SDK API 없음. 계산은 AI 측 |
| 편집모드 AI 프롬프트 창, 위젯·필터·상호작용 자동 구성 | 영상만. v21 런타임 객체·v25 API 문서에 AI 관련 API 0건 |
| 뷰어 AI 질의(위젯/대시보드 분석) | 캡처만. 공개 API·데모 없음 |
| 벤더 중립(Claude/ChatGPT/Gemini) | "웹 API 지원 시 연결" 수준. 연동 SDK 없음 |
결론: 실체는 "선언형 JSON 설정이라 LLM이 생성하기 쉬운 구조". 내장 AI 모듈은 공개 자료로 미확인.

---

## 6. SDK 기능 설계 방향 (초안 — grill-me로 검증할 대상)
> 이 장의 "백엔드"는 호스트가 제공하는 어댑터 뒤의 구현을 뜻한다. 서버 모드에서는 이 레포의 `server/`(Spring Boot, 9장)가, 호스트 API 모드에서는 호스트 백엔드가 그 역할을 한다.

### 6.1 설계 원칙
1. 모든 것을 선언형 JSON(Spec)으로: DashboardSpec / SlideSpec / WidgetSpec / InteractionSpec / FilterSpec. zod 스키마 = 타입 + 검증 + JSON Schema(AI 출력 검증).
2. 위젯 내용은 외부 HTML(contentUrl)이 아니라 **레지스트리 기반 React 컴포넌트**.
3. 위젯 간 연동은 코드가 아닌 **선언형 InteractionSpec**(예: A 클릭 → B 필터) — B**5 대비 차별점.
4. 숫자는 결정적 엔진이 계산, AI는 Spec만 생성.

### 6.2 초안 타입
```ts
type FieldSlot = { fieldName: string; label: string; category: 'dimension' | 'measure';
  maximum: number; accept: ('string' | 'numeric' | 'date')[] };
type WidgetTemplate = { id: string; group: string; chartType: string; thumbnail: string;
  slots: FieldSlot[]; defaultOptions: unknown; aggregation?: boolean; dataLimit?: number };
type WidgetSpec = { id: string; type: string; templateId?: string; x: number; y: number; w: number; h: number;
  layout: 'headerless' | 'window'; title?: string; lock?: boolean; z?: number;
  binding?: { datasetId: string; slots: Record<string, string[]>; aggregation?: string; transform?: unknown };
  options: Record<string, unknown> };
type FilterSpec = { name: string; values: string[]; operator: 'eq' | 'in' | 'gte' | 'lte' | 'between';
  targets: { datasetId: string; field: string; asParam?: boolean }[] };
type InteractionSpec = { source: { widgetId: string; event: 'itemClick' | 'select' | 'hover' };
  action: { type: 'filter' | 'highlight' | 'drilldown' | 'navigate'; targetWidgetIds: string[]; field: string } };
type DatasetMeta = { id: string; name: string; type: 'rest' | 'sql' | 'push'; params?: unknown;
  columns: { name: string; label: string; dataType: string; role: 'dimension' | 'measure'; description?: string }[] };
```

### 6.3 기능 매핑
| B**5 | 우리 SDK |
|---|---|
| 슬라이드 배치·스냅·리사이즈·z-order·잠금 | react-grid-layout(+ 자유배치 모드 검토) |
| 보관함/만들기(템플릿+슬롯) | 템플릿 레지스트리 + 슬롯 드래그 매핑 UI |
| 위젯 상세 패널 | 템플릿별 옵션 스키마 → 자동 폼 |
| RemoteDataService/폴링 | TanStack Query(refetchInterval) |
| PushDataService | WebSocket/SSE |
| setDefaultParameter / setDatasourceFilter | Zustand 전역 파라미터·필터 → 쿼리 키 반영 |
| createEvent/dispatchEvent | InteractionSpec 이벤트 버스 |
| 차트 XML | ECharts option (템플릿이 매핑) |
| 지도 SVG+코드DB | 행정표준코드 GeoJSON + registerMap, 드릴다운 스택 |
| 그리드 | TanStack Table + 가상화, 엑셀(SheetJS), 피벗·병합·소계 |
| PDF/이미지 | html2canvas + jspdf |
| (AI) 마케팅 | 실제 기능: 위젯 생성·차트 변경·스타일·통계 변환·예측·질의응답·자동 구성 |

### 6.4 AI 단계
- P1: 프롬프트→WidgetSpec, 차트 유형·스타일 변경(JSON Patch). 컨텍스트 = DatasetMeta + 템플릿 슬롯.
- P2: 통계 변환(transform spec만 생성, 계산은 엔진), 예측(백엔드 통계모델, 점선/신뢰구간 표시), 위젯/대시보드 Q&A(집계 결과만 전송, 근거 수치 표시, AI 고지).
- P3: 대시보드 자동 구성(레이아웃+필터+InteractionSpec).
- 아키텍처: SDK → **AiAdapter(호스트 제공)** → 호스트 백엔드(키 보관, 감사 로그, rate limit, 데이터셋별 AI 허용·PII 마스킹; 서버 모드는 `server/`의 /api/ai/*, 후속 단계) → LLM Provider → 구조화 출력 → SDK에서 zod 검증 → diff 미리보기 → 적용/Undo. SDK는 LLM 키나 벤더 SDK를 직접 들고 있지 않는다. AiAdapter 미제공 시 AI UI 자동 비활성.
- 테스트: MSW로 LLM 응답 목킹, 프롬프트 회귀 세트 20~30개, Playwright로 편집기 E2E.

## 7. 결정 사항 (grill-me 2026-12-08)

> 아래 표가 구현 범위의 기준이다. "후속"은 MVP 이후 백로그. 구현 순서·패키지별 작업은 `implementation-plan.md`에 둔다.

| 항목 | 결정 |
|---|---|
| 레포 | `chart-templates`(개인 계정, MVP 기간)를 `apps/` + `packages/` 모노레포로 개편. 서버는 같은 레포 `server/`(워크스페이스 제외) — 8.3 |
| 호스트 | `dl-ops` 기존 화면(서버 모드, 패키지·테마 검증), `frontend-mono` `apps/gateway`(`HostApiDatasetAdapter`, 기존 인증·axios 재사용) |
| 설치 경로 | `pnpm pack` tarball 또는 `link:`. Verdaccio·외부 고객사 배포·난독화는 후속 |
| 개발 순서 | core + playground(MSW) → 서버 MVP → 호스트 2곳. 호스트 API 어댑터는 계약 테스트 통과가 완료 기준 |
| 연결 모드 | ① 서버 경유 우선, ② 호스트 API 어댑터는 gateway 시험 때. 한 대시보드 내 혼용은 제외 |
| 위젯 범위 | ECharts 기본 시리즈 차트 12종(A.8), 템플릿 34종, 기본 그리드(정렬·페이징·가상화·푸터 집계), 텍스트·이미지·필터. 위젯 레지스트리(`registerWidget`)는 처음부터 개방 |
| 데이터셋 | 테이블·SQL·CSV 업로드 3방식 |
| 서버 | PostgreSQL·MySQL 지원, 메타 저장소 PostgreSQL, 다중 테넌트 제외 |
| 인증 | `frontend-mono` 쿠키 세션 계약을 서버가 구현(`frontend-mono` 코드는 가져와 써도 됨, SDK에는 넣지 않음). 권한은 `owner_id` 소유자만 수정 |
| 배포 형태 | React 패키지(뷰어·편집기 엔트리 분리)만. `mount()`·Web Component·UMD 제외 |
| 의존성 | `react`·`react-dom`·`@tanstack/react-query` peer, `zustand`·`echarts` 내부 |
| 스타일 | 접두사(`dbd-`) 클래스 + CSS 변수 토큰, 컴파일된 CSS 배포, Shadow DOM 미사용 |
| 배치 | 격자(react-grid-layout)만. Spec은 `slides[]`, UI는 1슬라이드. 겹침·z-order 제외 |
| 어댑터 | Dataset·Storage·Auth 확정, Ai·Map·Telemetry는 타입만. 레퍼런스는 MSW·서버용, 계약 테스트 스위트 제공 |
| Spec 버전 | 정수 `schemaVersion` + 마이그레이터 체인 + zod 검증. SDK `0.x`, 저장은 최신본만 |
| 실시간 | 폴링만(위젯별 주기, 최소 5초). `DatasetAdapter.subscribe?`는 계약만 |
| AI | MVP 제외. `AiAdapter` 타입과 컬럼 메타(`role`·`description`)만 계약에 남김 |
| 성능 목표(측정 기준) | 위젯 30개 이하, 쿼리 결과 10,000행(`truncated` 표시), 타임아웃 30초, 캐시 적중 시 첫 렌더 2초, 동시 사용자 약 10명 |
| 접근성·다국어·출력 | 한국어 기본(i18n 키 구조), 키보드·기본 ARIA. 출력(캡처·PDF·PPT)은 MVP 제외 — B**5 데모 방식을 따르되 그 기능을 만들 때 검토(아래 '출력 재검토 결과') |
| 데이터셋 레지스트리 | `server/`가 레퍼런스 백엔드로 제공(9.5). 호스트별 구현은 `HostApiDatasetAdapter`로 |

### 후속 백로그 (MVP 제외)
3D·특수 차트(부록 A), 지도, 엑셀 입출력·피벗, 출력(위젯·슬라이드 캡처 API, PDF·PPT, 위젯 데이터 다운로드), 자유 배치·멀티 슬라이드 UI, 편집 보조(대시보드 복제·위젯 잠금·드롭 교체·잘라내기/붙여넣기), 드릴다운·팝업, 데이터셋 고급 방식(조인·혼합·집계 빌더·xlsx·Web API·IoT), RBAC·SSO·알람·타이머·조건 표시, SSE·WebSocket, AI 전체, 버전 이력·공유 링크·템플릿 공유, 영어, 두 연결 모드 혼용, Verdaccio·외부 배포.

### 여전히 열려 있는 항목
- ✅ **출력 재검토 결과** (2026-12-09): PNG 캡처는 **제거**. 출력은 B**5 데모 방식을 따르되, 그 기능을 만들 때 다시 검토한다(후속).
  - **왜 들어갔나**: 45행("PDF 저장, 슬라이드/위젯 캡처")과 A.8 "이미지 변환 → 로컬 저장(PNG)"이 근거였다.
    - A.8의 필수 기준이 "ECharts 기본·기본 DOM으로 되는가"였다. 쓸모가 아니라 구현 난이도로 필수가 됐다.
    - 7장 결정은 PDF·엑셀을 후속으로 미루는 범위 축소였고, 남은 PNG가 필요한지는 묻지 않았다.
  - **B**5 데모 확인** (demo SDK, 2026-12-09)
    - **대시보드 API**: `captureWidget(id, cb)`, `captureSlideAt(index, cb)`, `saveAsImages(cb)`. 모두 파일을 만들지 않고 **canvas를 돌려주는 개발자용 API**다.
    - **쓰임새**: 대시보드 기능 메뉴의 출력 항목은 "PDF 저장" 하나뿐이다. 예제는 `saveAsImages()`로 받은 위젯별 canvas와 좌표(x·y·슬라이드)를 jsPDF(대시보드 크기 PDF 1장)와 pptxgen(슬라이드마다 PPT 1장)으로 조립한다. 화면 설명은 "html2canvas, jsPDF, pptxgen을 이용해 구현한 샘플"이다. 즉 **목적은 보고서 문서(PDF·PPT) 내보내기**이고, 조립은 호스트 몫이다.
    - **기본 대시보드 UI**: 이미지·PDF 저장 버튼이 없다. 위젯 메뉴에 있는 내보내기는 **"위젯 데이터 다운로드"**(데이터)다.
    - **차트 제품**: "로컬로 이미지 저장"(PNG/PDF, 서버 JSP 경유), "서버로 이미지 전송"(base64 → 서버 파일), "차트 데이터 CSV 저장".
  - **호스트 확인**: dl-ops에는 내보내기가 없다. frontend-mono consulting 보고서는 PDF만 있고, 방식은 브라우저 인쇄(`window.print()`)다. PNG 캡처를 쓰는 곳은 없다.
  - **결론**
    - P2에서 만든 PNG 저장 기능(뷰어 `captureDashboard`/`captureWidget`, modern-screenshot)은 B**5에도 없는 형태라 제거했다. 구현 기록은 커밋 `520383e`에 있다.
    - 출력 기능을 착수할 때 B**5 형태(위젯·슬라이드 캡처 API → PDF·PPT 조립, 화면 내장은 데이터 다운로드)를 기준으로 목적·사용자부터 검토한다.
    - 참고로 `520383e`의 구현에서 얻은 것이 있다: 가상 스크롤·sticky 보정, 복제본 스크롤바 문제.
- 성능 목표 수치의 실측 검증, 서버 감사 로그 요구
- 지도 도입 시점의 데이터 출처·라이선스·코드 체계
- AI 착수 시 벤더·비용·외부 전송 허용 범위

---

## 8. SDK 패키징·통합 설계 (B**5식 "어디든 붙이는" 구조)

### 8.1 B**5의 통합 방식 (참고)
- `<script>`로 B**5.js + 라이선스 JS + CSS를 넣고, `B**5.dashboard.create(id, holderDivId, readyHandler, w, h, options)`로 div에 마운트. 전역 설정(`setAssetsPath`, `setServerUrl`, `setLocaleChain`, `setDefaultThemes`, `setMapDatas`). 서버 스크립트 언어·WAS에 비의존.
- 장점: 어떤 웹 프로젝트에도 붙음. 단점: 전역 객체, 문자열 함수명 이벤트, 외부 HTML 조각, 타입 없음.
- 우리 목표: **붙이는 범용성은 유지**하고, 타입 안정성·트리셰이킹·명시적 의존성 주입으로 개선한다.

### 8.2 원칙
1. **호스트 무지(Host-agnostic)**: SDK는 호스트(PPS26 포함)의 API·라우터·인증·전역 스토어를 직접 참조하지 않는다. 외부와의 접점은 모두 어댑터.
2. **Spec 중심**: 입력과 출력은 DashboardSpec(JSON). 저장 위치와 방법은 호스트가 결정한다.
3. **인스턴스 격리**: 한 페이지에 대시보드 여러 개를 띄울 수 있어야 한다 → Zustand는 전역 store가 아닌 인스턴스별 store(createStore + Context), QueryClient도 주입받거나 인스턴스 스코프.
4. **스타일 격리**: 호스트 CSS와 충돌하지 않게(B**5 매뉴얼 9.4의 "웹문서와 충돌" 주의사항 해결). 테마는 CSS 변수 토큰으로 주입.
5. **점진 탑재**: 뷰어만 / 편집기 포함 / AI 포함을 패키지·엔트리 단위로 선택(번들 크기 관리). 지도 자산은 lazy load.

### 8.3 레포 전략 — 확정 (grill-me 2026-12-08)
- **결정**: `chart-templates` 레포(개인 계정, MVP 기간)를 `apps/` + `packages/` 모노레포로 개편해 제품을 둔다. 서버는 같은 레포 `server/`(pnpm 워크스페이스 제외). 기존 `src/`(DL OPS 화면)는 `apps/chart-templates`로 옮겨 예시 호스트 1로 쓴다. 회사 코드·DB 접속정보·회사 데이터 샘플은 이 레포에 커밋하지 않는다.
- **검토한 안**: A안(호스트 앱이 있는 기존 모노레포 `frontend-mono`에 포함) vs B안(독립 레포). `apps/gateway`는 서비스화하지 않고 `@apig/*` 분리 대상이라 제품 위치로는 부적합 → 외부 호스트 2로만 쓴다. B안을 채택하되, 호스트 연결은 워크스페이스가 아니라 패키지 설치(8.3.1)로 한다.
- **호스트**: ① `dl-ops` 기존 화면(서버 모드, 패키지·테마 검증) ② `frontend-mono`의 `apps/gateway`(호스트 API 어댑터 모드, 기존 인증·axios 재사용). PPS26은 예시 후보에서 제외.
- **개발 순서**: core + playground(MSW) → 서버 MVP(+ ServerDatasetAdapter) → 호스트 2곳 연결.

**지켜야 할 공통 규칙**
1. 라이브러리 코드(`packages`)는 앱·호스트 코드를 import하지 않는다 — ESLint `no-restricted-imports` / dependency-cruiser로 강제.
2. 공유 패키지 의존은 "범용 패키지"(디자인 토큰 등)로 한정하고 목록을 명시한다.
3. 독립 실행 가능한 playground 앱(MSW 어댑터)을 항상 유지한다 — 호스트 없이도 개발·데모·E2E 가능.
4. 외부 접점은 어댑터뿐(8.5).
5. `server/`와 프론트 패키지는 서로 import하지 않는다(계약은 9.5 REST 명세뿐).

### 8.3.1 패키지 구조 (확정 — `chart-templates` 모노레포)
```
apps/
  dl-ops/              # 기존 DL OPS 화면(src/ 이동) — 예시 호스트 1 (서버 모드, 패키지·테마 검증)
  playground/          # 단독 개발·데모(Vite 앱, MSW 어댑터) — 필수
packages/
  dashboard-core/      # Spec 스키마(zod), 타입, 마이그레이터, 레이아웃·필터·인터랙션 엔진, 집계/변환 엔진 (React 무관)
  dashboard-react/     # <DashboardViewer/>, <DashboardEditor/> 엔트리 분리, Provider, hooks, 위젯 레지스트리
  dashboard-widgets/   # MVP 기본 위젯(ECharts 차트 12~15종·텍스트·이미지·필터)
  dashboard-grid/      # TanStack Table 기반 그리드(정렬·페이징·가상화·푸터 집계. 엑셀·피벗은 후속)
  dashboard-mocks/     # MSW 핸들러 + 레퍼런스 어댑터 + 어댑터 계약 테스트 스위트
  # 후속: dashboard-map(지도), dashboard-ai(AI 패널), dashboard-element(Web Component/mount())
server/                # Dashboard Server(Spring Boot) — pnpm 워크스페이스 제외, 프론트와 서로 import 금지
```
- 외부 호스트 2: `frontend-mono`의 `apps/gateway`(이 레포 밖). `HostApiDatasetAdapter`로 기존 axios·인증·MSW를 재사용해 시험 연결한다.
- 설치 경로: 두 호스트 모두 `pnpm pack` tarball 또는 `link:`로 설치한다(`exports`·`peerDependencies`를 갖춰 나중에 퍼블리시만 하면 되는 형태). Verdaccio·iframe 임베드·외부 고객사 배포는 후속.
- iframe 연결(후속) 시 결정 필요: 인증 전달(postMessage / 단기 토큰 / 동일 도메인 쿠키), 높이 자동 조절, 호스트↔대시보드 이벤트(postMessage 프로토콜), 테마 전달.

### 8.4 공개 API 초안
```tsx
// React 호스트
<DashboardProvider adapters={{ dataset, storage, auth, ai, map, telemetry }} theme={tokens} locale="ko">
  <DashboardEditor dashboardId="d1" templates={templates} onSave={...} />
  {/* 또는 */}
  <DashboardViewer spec={spec} params={{ orgId }} onEvent={...} />
</DashboardProvider>

// 비React 호스트 (후속 — MVP는 React 패키지만 지원, mount()/Web Component/UMD 제외)
const inst = mountDashboard(el, { spec, mode: 'view', adapters, theme });
inst.setParams({ from, to }); inst.on('widget:itemClick', h); inst.getSpec(); inst.destroy();
```
명령형 핸들(ref)도 제공: getSpec/setSpec, addWidget, setFilter, undo/redo — B**5 Dashboard API의 타입 안전 버전. (캡처 API·PDF/PPT 출력은 후속, 7장 '출력 재검토 결과')

### 8.5 어댑터 계약 (호스트가 구현)
> MVP 확정은 `DatasetAdapter`·`StorageAdapter`·`AuthAdapter` 3개. `AiAdapter`·`MapAdapter`·`TelemetryAdapter`는 **타입만 정의**하고 구현은 후속(AiAdapter 미제공 시 AI UI 자동 비활성). 레퍼런스 구현은 `dashboard-mocks`(MSW)와 서버용 어댑터 두 가지, 호스트 검증용 계약 테스트 스위트를 함께 제공한다.
```ts
interface DatasetAdapter {
  listDatasets(): Promise<DatasetMeta[]>;
  query(req: { datasetId: string; params: Record<string, unknown>; filters: FilterSpec[];
    slots?: Record<string, string[]>; aggregation?: string; limit?: number }, signal?: AbortSignal): Promise<{ rows: unknown[]; columns: DatasetMeta['columns'] }>;
  subscribe?(datasetId: string, params: unknown, onData: (rows: unknown[]) => void): () => void; // push/실시간
}
interface StorageAdapter { load(id: string): Promise<DashboardSpec>; save(spec: DashboardSpec): Promise<void>;
  list?(): Promise<{ id: string; title: string }[]>; listTemplates?(): Promise<WidgetTemplate[]> }
interface AuthAdapter { getHeaders(): Promise<Record<string, string>>; can?(action: 'edit' | 'share' | 'useAi', ctx?: unknown): boolean }
interface AiAdapter { generate(req: { task: 'widget' | 'patch' | 'dashboard' | 'explain'; prompt: string; context: unknown; schema: object }, signal?: AbortSignal): Promise<unknown> }
interface MapAdapter { loadGeo(mapId: string): Promise<GeoJSON>; codeMap?(mapId: string): Promise<Record<string, string>> }
interface TelemetryAdapter { track(event: string, payload?: unknown): void }
```
- axios는 SDK 내부 고정이 아니라 어댑터 구현 쪽에서 사용(호스트의 axios 인스턴스·인터셉터 재사용).
- 위젯 확장: `registerWidget({ type, component, optionsSchema, slots, thumbnail })` — 호스트가 도메인 전용 위젯을 추가할 수 있다(B**5의 Html/커스텀 위젯 역할).

### 8.6 품질·운영
- 번들: ESM + d.ts, sideEffects 관리로 트리셰이킹, ECharts는 필요한 차트만 등록, 지도·엑셀·피벗·AI는 동적 import.
- 호환: peerDependencies = `react`, `react-dom`, `@tanstack/react-query`. `zustand`·`echarts`는 내부 의존성(인스턴스별 store로 격리). 범위는 `^19`, `^5` 계열로 시작.
- 테스트: core 단위 테스트, 어댑터 계약 테스트(호스트 구현 검증용 공통 테스트 스위트 제공), MSW 기반 playground, Playwright E2E(편집기), 시각 회귀(선택).
- 문서: 통합 가이드(어댑터 구현 예제), Spec 레퍼런스, 위젯 개발 가이드, 마이그레이션 가이드.
- 버전: SDK semver + DashboardSpec `schemaVersion` + 자동 마이그레이터(저장된 대시보드 호환).

---

## 9. Dashboard Server — "DB만 연결하면 그려지는" 범용성의 핵심

### 9.1 B**5 참고
- B**5 대시보드(2015~)는 프론트 전용 SDK. 매뉴얼: "모든 WAS에서 작동하며 서버 스크립트 언어에 의존적이지 않음", 데이터는 고객 백엔드가 JSON으로 전달.
- 회사 연혁상 **B**5 Server(2021~, GUI Enterprise, 2022 GS인증 1등급)**, **B**5 Studio(2024~, "데이터 준비부터 분석까지")**로 서버 제품을 별도 확장. v25 API의 `requestDataset(datasetId)`, `bindingSources`, 디멘전/메저 바인딩이 이 서버와 연결되는 것으로 추정.
- 소개 페이지(1.0)에서 확인된 서버 측 기능: JDBC DB GUI 직접 연결, 데이터셋 7방식(테이블·SQL·파일·조인·혼합·필터·집계), 파일 업로드(Excel·CSV·JSON), Web API·IoT 연결, 자원별 권한, SSO(SAML/OAuth/URL/Custom), Push 수집, 알람·타이머·조건 표시. (화면·API 상세는 비공개 — 동작만 참고)
- 시사점: "어디든 붙는 프론트"만으로는 "DB만 연결"이 불가능 → 서버 제품이 필요했음.

### 9.2 왜 필요한가
브라우저는 DB에 직접 접속할 수 없다(드라이버 없음, 접속정보 노출 불가). DB 연결·데이터셋 정의·안전한 쿼리 실행·권한을 맡을 서버가 있어야 "백엔드 환경 무관"이 성립한다.

### 9.3 연결 모드 (둘 다 같은 DatasetAdapter 인터페이스)
```
[대시보드 앱/SDK] ── DatasetAdapter ─┬─ ① ServerDatasetAdapter → Dashboard Server → 고객 DB   ("DB만 연결" 모드)
                                     └─ ② HostApiDatasetAdapter → 호스트 백엔드 API          (기존 API 재사용 모드)
```
- ①: 호스트 백엔드가 Java/Node/Python 무엇이든 무관 — Docker 이미지 하나 + DB 접속정보.
- ②: 서버를 띄우기 어렵거나 DB 직접 접근이 허용되지 않는 환경용. 프론트 코드는 동일.
- 같은 대시보드 안에서 두 모드 데이터셋 혼용은 **MVP 제외**. MVP 순서는 ① 서버 경유 먼저, ② 호스트 API 어댑터는 `apps/gateway` 시험 연결 때 구현(계약 테스트 통과가 완료 기준).

### 9.4 서버 책임
1. **데이터소스 관리**: DB 접속정보 등록(암호화 저장), 연결 테스트, 커넥션 풀, 드라이버 관리.
2. **데이터셋 정의**: B**5와 같은 7방식 — 테이블 / SQL / 파일(Excel·CSV 업로드) / 조인(같은 DB 여러 테이블) / 혼합(서로 다른 DB·소스 결합) / 필터 / 집계 → 컬럼 메타(타입, 라벨, 설명, role: dimension/measure). 노코드 슬롯 매핑과 AI(NLQ)의 기반. (MVP는 테이블·SQL·파일, 조인·혼합은 후속 — 9.7)
3. **쿼리 실행**: 파라미터 바인딩(SQL 인젝션 방지 — 사용자 입력은 항상 바인드 변수), 필터·집계 pushdown(DB에서 GROUP BY), 행 수 제한, 타임아웃, 결과 캐시.
4. **권한**: 데이터소스/데이터셋/대시보드 접근 권한(역할 기반), (후순위) 행 단위 보안.
5. **대시보드 Spec 저장**: CRUD, 공유, 버전 이력, 템플릿.
6. **갱신**: 폴링 지원(캐시 TTL), (후순위) SSE/WebSocket 푸시.
7. **AI 프록시**(6.4): LLM 키 보관, 감사 로그, rate limit, 데이터셋별 AI 허용·PII 마스킹.

### 9.5 API 초안
```
# 데이터소스
GET    /api/datasources
POST   /api/datasources                 {name, type: postgres|mysql (MVP; oracle 등은 후속), host, port, database, username, password(암호화 저장), options}
POST   /api/datasources/{id}/test
GET    /api/datasources/{id}/schema     # 테이블·컬럼 목록 (데이터셋 만들기 UI용)

# 데이터셋
GET    /api/datasets
POST   /api/datasets                    {datasourceId, name, sql | table, params:[{name,type,default}], columns:[{name,label,dataType,role,description}]}
POST   /api/datasets/{id}/preview       {params, limit}
POST   /api/datasets/{id}/query         {params, filters:[FilterSpec], slots:{xField:[..], yField:[..]}, aggregation, sort, limit}
                                        → {columns, rows, truncated, cachedAt}

# 대시보드
GET/POST/PUT/DELETE /api/dashboards[/{id}]      # DashboardSpec(JSON) + schemaVersion
GET    /api/dashboards/{id}/versions

# AI (선택)
POST   /api/ai/generate                 {task, prompt, context, schema}
```
- 쿼리 엔진: 데이터셋 SQL을 서브쿼리로 감싸 `SELECT dims, AGG(measures) FROM (dataset_sql) WHERE filters GROUP BY dims LIMIT n` 형태로 생성 — DB 방언 처리 필요(LIMIT/ROWNUM/TOP 등).

### 9.6 기술 선택 (초안)
- **Spring Boot(Java/JDBC) 권장**: JDBC로 국내 공공·SI 환경 DB(Oracle·Tibero·MSSQL·MySQL/MariaDB·PostgreSQL·Altibase·Cubrid 등)까지 확장 가능. MVP 지원은 PostgreSQL·MySQL. (대안: Node — 국산 DB 드라이버 지원이 약함)
- 메타 저장소: **PostgreSQL 확정**(Flyway로 스키마 관리, H2 미사용) — 고객 DB와 분리.
- 배포: 독립 Docker 이미지 + docker-compose(서버 + 메타 PostgreSQL). 위치는 이 레포의 `server/`.
- 인증: **`frontend-mono` 쿠키 세션 계약**(`/auth/login`·`/auth/refresh`·`/auth/logout`·`/me`, ApiEnvelope, 401 시 refresh)을 서버가 구현한다. 인증 코드는 `frontend-mono` 것을 가져와 써도 된다(앱 레벨 레퍼런스에만 두고 SDK 패키지에는 넣지 않음). 외부 IdP·SSO 위임은 후속.

### 9.7 MVP 범위 (확정 — 7장)
| 포함 (MVP) | 이후 단계 |
|---|---|
| 읽기 전용 조회 | 쓰기·쓰기백 |
| 데이터셋 3방식: 테이블·SQL·CSV 업로드(CSV는 메타 저장소 테이블로 적재해 쿼리 엔진 재사용) | xlsx 업로드, 조인·혼합·GUI 필터/집계 빌더, Web API·IoT, 데이터 준비/ETL(B**5 Studio 영역) |
| 고객 DB: PostgreSQL, MySQL | Oracle·Tibero·MSSQL 등 확장 |
| 인증: 쿠키 세션 로그인 계약(`/auth/login`·`/auth/refresh`·`/auth/logout`·`/me`, envelope) | 외부 IdP·호스트 토큰 위임(SSO) |
| 권한: 로그인 사용자 전원 동일, 대시보드는 `owner_id` 소유자만 수정 | 역할 기반 권한(자원×행위), 행 단위 보안 |
| 폴링 + 서버 캐시(위젯별 주기, 최소 5초, 캐시 TTL 연동) | SSE/WebSocket 푸시 |
| 대시보드 Spec CRUD(최신본만 저장) | 버전 이력·비교·복원, 공유 링크, 템플릿 공유 |
| — | AI 프록시(6.4 P1부터 연동) |

### 9.8 결정 이력·잔여 항목 (7장과 연동)
- ✅ 서버 직접 개발(MVP는 단독), 코드 위치는 `server/`(같은 레포, pnpm 워크스페이스 제외) — 백엔드 팀 이관 시 폴더만 분리
- ✅ 지원 DB는 PostgreSQL·MySQL, 방언 계층은 인터페이스로 분리(Oracle·Tibero 등은 후속, 드라이버 라이선스는 그때 검토)
- ✅ 메타 저장소는 PostgreSQL(H2 미사용), 다중 테넌트는 MVP 제외
- ✅ 인증은 쿠키 세션 로그인 계약 구현, 외부 IdP·SSO·RBAC는 후속
- 잔여: 감사 로그 요구, 성능 목표(7장 표) 실측 검증과 캐시 정책 상세

---

## 10. 노코드 End-to-End 기능 명세 — "고객 데이터셋 → 차트 → 레이아웃 → 커스터마이즈"

> 목표: 개발자 없이 현업 사용자가 브라우저에서 아래 흐름 전체를 수행. B**5의 노코드 흐름(1.0-3, 1.2, 1.4)과 데이터셋 7방식(1.0-5)을 합친 것.

### 10.1 사용자 흐름
| 단계 | 사용자 행동 | 필요한 기능 | B**5 근거 |
|---|---|---|---|
| ① 데이터 연결 | DB 접속정보 입력·테스트, 또는 파일 업로드, 또는 Web API 등록 | 데이터소스 관리 UI + 서버(9장) | 1.0-5 |
| ② 데이터셋 만들기 | 테이블 선택 / SQL 작성 / 파일 / 조인 / 혼합 / 필터 / 집계 중 선택 → 미리보기 → 컬럼 라벨·타입·디멘전/메저 지정 | 데이터셋 빌더 UI | 1.0-5 |
| ③ 대시보드 시작 | 빈 슬라이드 / 기본 레이아웃 8종 / 저장된 레이아웃 / 기존 대시보드 복제 | 레이아웃 프리셋·템플릿 저장소 | 1.2, A.7, create_dashboard 4방식 |
| ④ 위젯 만들기 | 템플릿 선택(부록 A.6) → 데이터셋 선택 → 컬럼을 슬롯(x/y/name/value…)에 드래그 → 집계·정렬·데이터 제한 → 즉시 미리보기 | 템플릿 레지스트리 + 슬롯 매핑 UI | 1.4, A.6 슬롯 표 |
| ⑤ 배치 | 슬라이드/레이아웃 칸으로 드래그, 이동·리사이즈·스냅, z-order, 잠금, 기존 위젯 위 드롭=교체, 잘라내기/붙여넣기 | 편집 캔버스 | 1.2 |
| ⑥ 커스터마이즈 | 위젯 상세 패널: 라벨·위치·크기·타이틀바·경계 + 종류별 스타일(제목·부제·범례·색·축·수치표시·포맷터·툴팁·이펙트) | 옵션 스키마 기반 자동 폼 | 1.2, A.2 |
| ⑦ 상호작용 | 필터 위젯(날짜·기간·콤보·멀티콤보) 연결, 위젯 클릭→다른 위젯 필터/드릴다운, 팝업 | InteractionSpec·FilterSpec 노코드 설정 UI (B**5는 코드 기반 → 차별점) | 1.5, 1.6 |
| ⑧ 저장·재사용 | 대시보드 저장, 레이아웃만 템플릿으로 저장, 위젯은 데이터·스타일만 바꿔 재활용 | Storage + 템플릿 | 1.2 |
| ⑨ 배포·운영 | 뷰 모드, 권한·공유, 임베드(iframe/SDK), 갱신 주기, PDF/이미지/엑셀 출력, (옵션) 알람·타이머 | 9장·8장 | 1.0-7 |

### 10.2 "전 종류 제공" 커버리지 정책 (부록 A 태깅 확정 — A.8)
- 카탈로그 기준선: 부록 A(차트 예제 211 / 템플릿 97 / 그리드 154 / 맵 118 / 레이아웃 8).
- 렌더러 매핑 원칙: ECharts 기본 시리즈로 표현 가능한 것은 ECharts, 3D 계열(Column/Bar/Pie/Cylinder 3D)은 echarts-gl 또는 2.5D 커스텀 렌더러, 특수형(Wing, Image/ImageMatrix, Equalizer, Bump, WindRose, Vector, Matrix 등)은 커스텀 시리즈(ECharts `custom` series) 또는 자체 컴포넌트.
- 결정 필요: (a) 1차 릴리스에 포함할 종류, (b) 3D를 진짜 3D로 할지 스타일만 흉내낼지, (c) 카탈로그 항목별 "필수/후속/제외" 태깅 — 부록 A 각 항목에 태그를 달아 백로그로 전환.
- 지도: 한국(시도·시군구·읍면동)·세계를 공개 GeoJSON으로 확보 가능 범위부터, 평면도형(좌석·빌딩) 지도는 사용자 SVG 업로드 기능으로 대체 검토.

### 10.3 B**5 대비 우리가 추가로 노코드화할 부분
- 위젯 간 연동(InteractionSpec) — B**5는 createEvent 코드 작성 필요.
- 데이터셋 컬럼 메타(설명·역할) 기반 AI 위젯 생성(6.4).
- 레이아웃 반응형(브레이크포인트) — B**5 매뉴얼 9.1 "퍼센트 사이즈 미지원".

---

## 부록 A. B**5 공개 카탈로그 (2026-12-08, demo.b**5.net v21.0 기준 — 기능 목록 기준선)

### A.1 Chart — 차트 종류 (데모 예제 211개 / 사이트 표기: 대분류 38종·세부 200여 종)
- **Line**(12): Line Segment, Line Curve, Line Step, Line ItemRenderer, Line BaseLine, Line for Null Data, Dashed Line Segment, Dashed Line Curve, Dashed Line Step, Line + Dashed Line, Line + Dashed Line Multi, Line + Series DisplayName
- **Column**(16): Column, Column 3D, Multi Series, Multi Series 3D, Stacked, Stacked(연결선), 2D 100%, Stacked 3D, Stacked 3D(연결선), 3D 100%, Multi Series Stacked, Column 폭 제어, Column Multi 폭 제어, Cylinder 3D, Cylinder Multi Series 3D, Cylinder Stacked 3D
- **Bar**(15): Bar, Bar Negative, Bar 3D, Multi Series, Multi Series 3D, Stacked, Stacked(연결선), 2D 100%, Stacked 3D, 3D 100%, Multi Series Stacked, Bar 폭 제어, Bar Multi 폭 제어, Cylinder 3D, Cylinder Stacked 3D
- **Area**(4): Area, Stacked, Multi Series, Area Baseline
- **Pie**(8): Pie, Pie 3D, Stacked 3D, Pie with Wedge, Doughnut, Doughnut 3D, Half Pie, Dual Pie Chart
- **Bubble**(3): Bubble, Multi Series, Bubble Transparency
- **Plot**(3): Plot, Plot - 중심선, Plot - 사분면
- **Combination**(5): Area + Line, 2D + Line, 3D + Line, 2D Multi + Line, 2D Multi + Area + Line
- **From - To**(6): Steps, From - To (Bar), From - To (Column), From - To (Area), From - To (Area Multi), WaterFall
- **Radar**(5): Polygon - Fill, Polygon - No Fill, Polygon - Fill 2, Circle - Fill, Circle - No Fill
- **Target vs Actual**(6): Cylinder 3D, Bar Cylinder 3D, Linear 2D, Linear 2D Color, Linear 2D Overlaid, Dash Dot
- **History**(4): Column, Line, Column + Line, Column 3D + Line
- **RealTime**(2): 데이터 갯수 기준, 시간 기준
- **Scroll**(11): Column, Column 3D, Column Multi, Column Stacked, Bar Multi, Bar Multi Inverted, Line Multi, Area, Area Multi, Combination, Scroll Lazy Data
- **Event**(6): 특정 데이터에 차트 생성, 특정 데이터에 경고 표시, 특정 데이터에 경고 표시 2, 특정 데이터에 문자 표시, 특정 데이터에 이미지 표시, 특정 데이터에 이미지 표시2
- **Equalizer**(3): Static Equalizer, Dynamic Equalizer, Equalizer 폭 제어
- **BrokenAxis**(5): 2D Column, 2D Bar, 3D Column, 3D Bar, 2D Line Broken Axis
- **Lollipop**(2): Lollipop, Lollipop Multi
- **Image**(8): 정배율-단일이미지(1)(2), 차등배율-단일이미지(1)(2), 정배율-반복이미지(1)(2), 차등배율-복수이미지(1)(2)
- **ImageMatrix**(3): ImageMatrix, ImageMatrix Multi, ImageMatrix Dual
- **Wing**(10): Bar 2D Wing, Bar 2D Wing Multi, Bar 2D Wing Stacked, Bar 2D Wing 연결선 잇기, Bar 2D Wing 100%, Column 2D Wing, Column 2D Wing Multi, Column 2D Wing Stacked, Column 2D Wing 연결선 잇기, Column 2D Wing 100%
- **WindRose**(3): WindRose, WindRose Stacked, WindRose Transparency
- **Candlestick**(9): Candlestick Chart, Candlestick Chart Reverse, Candlestick Symbol (1), Candlestick Symbol (2), CandleLine Symbol, CandleLine Baseline, CandleArea Symbol, CandleArea Baseline, Candle Lazy Data
- **TreeMap**(5): TreeMap, TreeMap Range, TreeMap Drilldown, TreeMap Industry, TreeMap Dynamic
- **Bump**(3): Bump Segment, Bump Curve, Bump ItemRenderer
- **WordCloud**(4): Word Cloud Eng, Word Cloud Kor, Word Cloud Data Change, Greetings around the World
- **Matrix**(5): Matrix 기본형, Matrix Fill, Matrix Plot, Matrix Image, Matrix 렌더러 종류
- **Pyramid**(5): Pyramid, Funnel 1, Funnel 2, Pyramid & Funnel, OverlayBubble
- **Histogram**(4): Histogram 2D, 도수분포다각형 출력, 상대도수 출력, Histogram 3D
- **Vector**(3): Vector Wind, Vector Sea, Vector Level
- **ErrorBar**(6): Column, Line, Area, Bar, Plot, Combination ErrorBar
- **BoxPlot**(2): BoxPlot, BoxPlot Multi
- **Slide**(2): 기본 슬라이드, 효과를 추가한 슬라이드
- **Motion**(7): Bubble Motion, Bubble Motion Trails, Bubble Motion Multi, Column Motion, Column Motion Trails, Column Motion Multi, Line Motion
- **RealTime-Premium**(3): 다른 주기의 실시간 데이터 표현, 전일과 금일의 실시간 비교, 서로 다른 주기의 실시간 통합 비교
- **Gauge**(13): SimpleGauge, Half SimpleGauge, Multi SimpleGauge, Circular Orange, Circular Rainbow, Circular Gradient, Circular Dual, Half-Circular Rainbow1, Half-Circular Rainbow2, Half-Circular Notice, Half-Circular Gradient, Horizontal Gauge, Vertical Gauge
- 사이트에만 표기(데모 메뉴 별도 그룹 없음): Pictorial, OverlayBar, SimpleGauge, OverlayBubble

### A.2 Chart — 기능 데모 (172개)
- **데이터 생성 및 연동방식**(15): String 레이아웃 배열 데이터, URL 레이아웃 배열 데이터, String 레이아웃 XML URL 데이터, String 레이아웃 JSON URL 데이터, URL 레이아웃 XML URL 데이터, chartVars 변수로 삽입, CSV URL 데이터로 생성, 테이블 데이터로 생성(Horizontal/Vertical), 다른 차트로 데이터 표현, 데이터·레이아웃 변경, 레이아웃 동적 생성, create함수에 onLoadCallFunction 등록, setOnLoadCallFunction으로 등록, B**5.chart.call 함수로 실행
- **JQuery 연동**(1)
- **축 설정**(19): Y축 눈금수, 축 제목(대표문자/가로 출력/스타일), 축 꾸미기, 축 기본선, 축 위치 바꾸기, Y축 삭제, Invert Y축, Category/Linear/DateTime/Log 축 조합(4종), 듀얼 축, 듀얼축-트리플 시리즈, 트리플 축, 축 CSS, 라인·영역 수치 잘림, 최소·최대값 적용
- **선/범위/배경**(13): 축 상하한선, 다수의 선, 화살표 선, 축 범위, 다수 범위, 특정 부분 범위, 참조 축 지정 범위·선, 마우스 이동 십자가, 차트 배경(가로/세로), 배경 이미지, 배경 로고, 외형 CSS, HTML 바탕 위 투명 차트
- **축 라벨 설정**(19): 폰트 크기, 천단위 콤마, 통화(원/달러), 날짜 형식(2종), X/Y 라벨 사용자 정의, 라벨 회전, 한글·영문 세로/기울임, 지그재그, 겹침 방지, 그룹핑 라벨, X/Y 라벨 자동 개행
- **시리즈 수치표시**(16): 컬럼 외부/내부/상중하, 바 좌중우, 라인 상단/하단, 플롯 겹침 라벨 자르기, 파이 내부/외부/혼합, 레이더, 소수점, underline, 세로 출력, 사용자 정의(일반/파이)
- **시리즈 디자인**(13): 컬럼 단일/복수 색, 멀티 시리즈 색, 라인/영역/레이더 색, 조건별 색(Column/Line/Area/Bubble/파이), 조건별 테두리 색, 조건별 아이템 렌더러
- **추세선 표시**(6): 선형, 이동평균, 다항식, 거듭제곱, 지수, 로그
- **데이터팁(툴팁)**(7): 색상, 축 기준, 마우스 기준, 소수점, 사용자 정의(일반/파이), 축 데이터팁
- **이펙트**(9): SeriesInterpolate(+Reverse, Bounce), SeriesZoom(Chart/Series), SeriesSlide, Slide/Zoom Hide Effect, SeriesClip
- **범례**(9): 하단, 오른쪽, 마우스오버 액션, 범례 해제 출력, 클릭 강조, 스크롤, SubLegend 선택/해제, SubLegend ItemRenderer, 범례 툴팁
- **제목/메모 추가**(5): 제목·부제목, 제목 CSS, 기본 메모, 메모 테두리, 메모 폰트/색/크기
- **확대/축소**(8): Line(y축 고정/가변), Column, Bar, Area, Bubble, Plot, Combination
- **이벤트**(9): 오버 툴팁, 클릭 시 파이 액션, 클릭 아이템 정보, 클릭 URL 이동, 클릭 시 다른 차트 생성, 출력 완료 콜백, 드릴다운(Column/Pie), 범례 클릭 함수
- **데이터 에디터**(3): 기본형, 색상 변경, Huge 데이터 에디터
- **차트 이미지 변환**(2): 로컬 저장, 서버 전송
- **대용량 데이터**(3): 라인 3,000개, 플롯 3,000개, 스크롤 1,000개
- **여러차트 사용**(3): 서로 다른 차트·데이터, 같은 차트 다른 데이터, 십자선 동기화
- **웹 접근성 기능**(7): 라인/컬럼/영역/파이/게이지 패턴, 수치값별 패턴, 컬럼 스크린리더
- **기타 기능**(5): 버튼 리사이즈, 프리로더 표시/숨김, 데이터 없음 처리, 차트 데이터 CSV 저장, 컨텍스트 메뉴 비활성

### A.3 Grid — 기능 데모 (154개)
- **외형/데이터 설정**(7): Layout과 Data 설정, Layout URL/String 동적 설정, Data 문자열(JSON·XML·CSV·TSV), Data URL(JSON·XML·CSV·TSV), Lazy loading, 데이터·필드 데이터 제어, XML 데이터 제어
- **속성 제어**(6): DataGrid 전체 속성, DataGridColumn 속성, JS 함수로 속성 주입, 헤더/셀 데이터팁 사용자 정의, 라벨 변경, 헤더라벨 변경
- **스타일 제어**(5): 그리드 스타일, 스타일명 지정, 행/셀 속성(스타일·배경색·잠금·포맷·높이), 사용자 정의 스타일, 구버전 스타일
- **이벤트 제어**(3): GridRoot, DataGrid, 기타
- **조회 관련**(12+): 정렬, 컬럼 이동(잠금), 틀고정, 컬럼 숨기기, Context Menu, 페이징(setDataURLEx / PagingCollection), Live Scrolling, 스크롤팁, Formatter(숫자·날짜·퍼센트·숫자마스크·통화)
- **편집**(26): JS 연동 편집(XML/Object), 팝업 연동, 셀 편집, 입력 길이 제한, 편집 컴포넌트, ComboBox/DynamicComboBox/편집가능 ComboBox, 필드에 ComboBox, TextArea, 자동완성 TextInput, CheckBox 기본값, Excel 키보드 모드, 계층형 편집, Undo, Redo, 편집 가능 여부, 편집내용 검사, 편집종료/변경 이벤트, 편집 후 서버 저장, Editor 속성/Instance 제어, 편집오류 처리, 추가·수정·삭제 표시 컬럼, 수정가능 아이콘
- **렌더러**(15): Html+Link+HtmlHeader, 함수 Html, Image 컬럼, ItemRendererDataProvider, Icon 일괄/선택/사용자 정의, Index No., CheckBoxItem/Header, 편집가능 Html, ComboBoxItem/Header, TextAreaItem, SparkLine, SparkColumn, SparkWinLoss
- **엑셀**(14): import(기본·옵션·parseFunction·append·CSV), export(기본·제목/꼬릿말·컬럼 지정·비동기·진행바·upload·CSV·multi·읽기암호)
- **선택 제어**(11): 한행/여러행/한셀/여러셀, 마우스 선택, Copy, Paste, Paste ParseFunction, CheckBox 선택/Radio, CheckBox 선택 설정, CheckBox enabled, CheckBox 연동, 셀렉터 이벤트, 선택행 삭제
- **계층 및 그룹핑**(7): 계층형 XML/JSON, 그룹핑(합산/셀 속성), 그룹핑 판넬, 사용자 정의 그룹핑, SQL connect by 계층 변환
- **셀 병합 및 합산**(5): 필드 자동 병합+소계+합계, 합산 라벨, 합산 레코드 제어, 사용자 정의 병합/합산
- **푸터**(4): 속성, labelJsFunction, 스타일, 사용자 정의 합산
- **필터링 및 검색**(5): 필터링, 컬럼 필터링, 컬럼 필터 함수, 검색, 컬럼 검색
- **피벗**(3): PivotDataGrid, 다차원 Pivot, Pivot 질의
- **기타**(6): 다국어, 웹접근성, 다수 컬럼, 그리드 위 메시지, 로딩 표시, 진행바
- **조회 기능**(9): 체크정보 푸터, 정렬상태 로드, 중복 필터링, Icon 사용자 정의, 별점 아이콘, 높이 자동조정, 두 그리드 연동 필터링, 우클릭 메뉴(아이콘·열 숨기기·행고정), 숨김상태 엑셀 다운로드
- **입력/수정/삭제 기능**(7): 키보드 수정, 추가된 행만 수정, 레이어팝업 수정, 체크박스 선택 복사·삭제, 일괄 변경, 행 위/아래 이동, 두 그리드 연동 수정
- **데이터 처리**(6): 개별 행·열 병합, 전체 로드 후 페이징, 페이징 중 필터링, SQL connect by 변환, 대용량 + Live Scrolling, 합산 레코드 변경
- **외부 연동**(3): jQuery 탭, jQuery resizable, jQuery 레이어 팝업

### A.4 MapChart — 기능 데모 (118개)
- **속성/스타일**(7): 전체 속성, 맵시리즈 스타일, 라벨 투명도, 라벨 콜아웃, 시리즈 Enabled, 데이터팁 변경, 데이터 기반 속성/스타일
- **Series**(14): Multi Plot, Plot(CallOut), Panel, Panel(hide header), Panel(패널종류), Panel(CallOut), Bubble, Bubble(ball), Image, Image(LabelCallOut), Route, Spark(Column), Spark(Pie), Div(애니메이션 GIF)
- **DrillDown**(4): 세계국가, 미국, 대한민국 전도, 북한
- **Effect**(3): Interpolate, Slide, Zoom
- **컬러**(8): SolidColor, RollOver, Selection, SelectionMarking, Pattern, DataColorFill, RollOverHighlight, RollOverFilter
- **범례**(5): 하단(오버 강조), 오른쪽(클릭 On/Off), 범위 범례, 데이터영역 범례(아이템/지역)
- **사용자 정의 설정**(19): 데이터팁, Div 데이터팁, 맵 클릭, 아이템 클릭, 상위맵 이동 이벤트, 아이템클릭 DrillDown, 특정지역 선택, 지역색 변경, 아이템색 변경, 패널타이틀, 라벨, 줄바꿈, 아이템라벨 줄바꿈, 패턴, Stroke, 하위맵 크기, Route 이미지 이동, 뎁스별 다른 시리즈, 외부함수로 아이템 선택
- **여러 맵 연동**(3): 두 맵 연동, 팝업 맵 연동, 인덱스 맵
- **GIS 데이터 연동**(4): GIS 지역위치, 좌표 입력, 시군구, 지역별 GIS 좌표
- **데이터 연동 및 동적 변경**(3): 개별 Series 데이터, 데이터 동적 변경, 레이아웃 동적 변경
- **축소확대**(3): 축소·확대, 맵 이동, 맵 네비게이터
- **지도종류(한국)**(6): 시·도, 권역별, 동지도(전국), 구청등록지역, 남·북한, 북한 구·군
- **지도종류(세계)**(32): 6대륙, 7대륙, 중동분리 7대륙, 세계의 국가, 미국, 미국상세, 일본, 일본(도·부·현), 중국, 캐나다, 영국, 말레이시아, 태국, 베트남, 브라질, 아르헨티나, 이란, 인도네시아, 멕시코, 싱가포르, 호주, 프랑스, 독일, 인도, 이탈리아, 뉴질랜드, 남아프리카공화국, 러시아, 사우디아라비아, 스페인, 대만, 터키
- **지도종류(디자인)**(3): 대한민국, 서울, 세계
- **지도종류(기타)**(4): 비행기(소형), 비행기(대형), 빌딩, 극장

### A.5 Dashboard — 예제·기능 데모
- **대시보드 예제**(10): Dashboard style #1~#10 (#8 IT, #9 에너지 절감, #10 채권·채무(AR/AP) 업종 프리셋). 사이트 예제: 센터 운영 현황, 도시 통합 상황판, 공장 안전관리, 통합 관리 지표
- **대시보드 만들어 보기**(1), **기타**(3): 데이터 분석, 대시보드 임베드(iframe), 위젯 임베드(iframe)
- **대시보드 기능**(13): 수정, 저장, 슬라이드 크기, 슬라이드 추가/삭제/이동/인덱스 이동, 사이드바 위젯 리스트, 네비게이터 표시, 사이드바 버튼 표시, 격자선 표시, 격자선 간격, PDF 저장
- **슬라이드 기능**(4): 위젯 추가, 위젯 삭제, 사용자 정의 레이아웃, 새로고침
- **위젯 기능**(6): 레이아웃 종류, 위치 변경, 크기 변경, 최소 크기, 위젯 간 이벤트 연동, 새로고침
- **위젯 생성하기**(14): Chart, Grid, MapChart, HTML, iframe, Video, Youtube, Image, ImageMasking, Sound, Control, D3 연동(2), 멀티 라인 차트

### A.6 위젯 만들기 템플릿 카탈로그 (97종, widgettemplates.js)
- **차트**: 커스텀 차트; 라인[직선, 직선(점선), 곡선, 곡선(점선), 계단, 계단(점선)]; 컬럼[박스형 2D, 박스형 2D stacked, 박스형 2D 100%, 반원형 2D, 큐브형 3D, 큐브형 3D stacked, 큐브형 3D 100%, 실린더 3D]; 바[박스형 2D, 박스형 2D stacked, 박스형 2D 100%, 반원형 2D, 큐브형 3D, 큐브형 3D stacked, 큐브형 3D 100%, 실린더 3D]; 영역[기본, 스택, 멀티]; 파이[파이 2D, 파이 3D, 도넛 2D, 도넛 3D, 하프 파이 2D]; 버블[기본, 투명]; 플롯[기본, 중심선]; 콤비네이션[라인+컬럼, 라인+컬럼 3D]; 레이더[다각형 Fill, 다각형 No Fill, 다각형 Fill2, 원형 Fill, 원형 No Fill]; 목표 대비 실적[실린더 컬럼, 실린더 바, Linear 2D, Linear 2D Color]; 히스토리[Column, Line, Column+Line, Column3D+Line]; 이퀄라이저[Static]; 롤리팝; 이미지[단일이미지]; 이미지 매트릭스; 범프[Segment]; 윈드로즈; 워드클라우드; 피라미드[Pyramid, Pyramid2, OverlayBubble]; 트리맵[기본]; 윙[Bar 2D Wing, Column 2D Wing]; 게이지[Simple, Half Simple]
- **그리드**: 커스텀 그리드, style1, style2, style3, 피벗
- **맵차트**: 커스텀 맵차트, 대한민국 시·도, 대한민국 읍·면·동, 대한민국 드릴다운, 세계의 국가, 버블시리즈, 플롯시리즈, 패널시리즈, 스파크시리즈-컬럼, 스파크시리즈-파이
- **멀티미디어**: 이미지, 오디오, 비디오, 유튜브, 아이프레임, HTML
- **필터**: 날짜, 날짜-기간, 콤보박스, 콤보박스-멀티
- **기타**: 제목 텍스트, 본문 텍스트, 도형-원형, 도형-사각형, 스코어 카드, 화살표, 빈 위젯

**타입별 데이터 슬롯** (D=dimension, M=measure, 숫자=최대 필드 수)
| 타입 | 슬롯 | 타입 | 슬롯 |
|---|---|---|---|
| custom | group(D100) column(M100) | radar | categoryField(D1) field(M100) |
| line / column / column3d / area | xField(D1) yField(M100) | target(3d/1/2) | xField(D1) yField(M1) yField(M1) |
| bar / bar3d | yField(D1) xField(M100) | history | xField(D1) yField(M100) yField(M1) |
| pie / pie3d / halfpie | nameField(D1) field(M1) | equalizer / lollipop / bump | xField(D1) yField(M100) |
| bubble | xField(M1) yField(M1) radiusField(M100) | image | xField(D1) yField(M1) |
| plot | xField(M1) yField(M100) | imageMatrix | field(M1) |
| combi1 / combi2 | xField(D1) yField(M100) yField(M100) | windrose | categoryField(D1) field(M100) |
| wordcloud | textField(D1) weightField(M1) | pyramid / treemap | nameField(D1) weightField(M1) |
| overlaybubble | nameField(D1) field(M1) | wingB | yField(D1) xFieldOpp(M100) xField(M100) |
| wingC | yField(D1) yField(M100) yFieldOpp(M100) | gauge | valueField(M1) |
| grid1 / html | group(D100) column(M100) | map1 | areaDataCode(D1) rangeLegendDataField(M1) |
| panel | areaCodeField(D1) titleField(D1) bodyTextField(M1) lat/lngDataField(D1) | spark / spark2 | areaCodeField(D1) labelField(D1) dataField(M100) lat/lngDataField(D1) |
| comboBoxFilter | filterField(D1) labelField(D1) | | |

### A.7 슬라이드 기본 레이아웃 (slidelayouts.js, 8종 + 빈 슬라이드) — cols×rows 그리드, 칸 = x/y/w/h
- 2단(1+3): 3×2, 칸 4 — 0/0/3/1 · 0/1/1/1 · 1/1/1/1 · 2/1/1/1
- 2단(2+2): 2×2, 칸 4 — 0/0/1/1 · 1/0/1/1 · 0/1/1/1 · 1/1/1/1
- 2단(2+3): 6×2, 칸 5 — 0/0/3/1 · 3/0/3/1 · 0/1/2/1 · 2/1/2/1 · 4/1/2/1
- 2단(2+4): 4×2, 칸 6 — 0/0/2/1 · 2/0/2/1 · 0/1/1/1 · 1/1/1/1 · 2/1/1/1 · 3/1/1/1
- 2단(3+1): 3×2, 칸 4 — 0/0/1/1 · 1/0/1/1 · 2/0/1/1 · 0/1/3/1
- 2단(3+2): 3×2, 칸 5 — 0/0/1/1 · 1/0/1/1 · 2/0/1/1 · 0/1/1.5/1 · 1.5/1/1.5/1
- 2단(3+3): 3×2, 칸 6 — 상하 각 3칸 균등
- 2단(4+2): 4×2, 칸 6 — 0/0/1/1 · 1/0/1/1 · 2/0/1/1 · 3/0/1/1 · 0/1/2/1 · 2/1/2/1

### A.8 MVP 태깅 결과 — A.1~A.7 전체 (2026-12-08 확정)
> 기준: **필수**=MVP(ECharts 기본 시리즈·기본 DOM으로 구현 가능), **후속**=확장 모듈·커스텀 시리즈 필요 또는 7장에서 이미 후속으로 정한 영역, **제외**=대시보드 일반 기능과 중복·보안 위험·특수 용도.

**A.1 차트 — 필수 12종** (변형은 옵션으로 흡수: 점선=라인 옵션, 누적·100%=컬럼·바 옵션, 도넛·하프=파이 옵션)
| 그룹 | MVP에 넣는 변형 |
|---|---|
| Line | 직선, 곡선, 계단, 점선(옵션) |
| Column | 기본, 멀티, 누적, 100% |
| Bar | 기본, 음수 포함, 멀티, 누적, 100% |
| Area | 기본, 멀티, 누적 |
| Pie | 기본, Doughnut, Half Pie |
| Bubble | 기본, 멀티, 투명도 |
| Plot | 기본, 중심선, 사분면 |
| Combination | Line+Column, Area+Line |
| Radar | 다각형 Fill/No Fill, 원형 Fill/No Fill |
| Gauge | Simple, Half Simple, Multi |
| TreeMap | 기본(드릴다운은 후속) |
| Pyramid | Pyramid, Funnel |

- **후속**: 3D 계열(Column·Bar·Pie의 3D·Cylinder), 특수 차트(Wing, WindRose, Bump, Matrix, Lollipop, WordCloud, ErrorBar, Motion), 기능성 변형(Target vs Actual, History, RealTime(+Premium), Scroll, Event, BrokenAxis), 그 외(Dual Pie, Pie Wedge, Candlestick, Histogram, BoxPlot, From-To). **후속 1순위**(ECharts 기본으로 쉬움): Candlestick, Histogram, BoxPlot, WaterFall.
- **제외**: Equalizer(음향 이펙트 성격), Vector(풍향 등 특수 용도), Image·ImageMatrix·Pictorial(이미지 반복 장식), Slide(대시보드 슬라이드 기능과 중복).

**A.6 위젯 템플릿 — 필수 34종**
| 그룹 | 필수 | 후속 | 제외 |
|---|---|---|---|
| 차트 | 라인 3(직선·곡선·계단), 컬럼 3(박스형 2D·stacked·100%), 바 3, 영역 3, 파이 3(파이 2D·도넛 2D·하프), 버블 1, 플롯 1, 콤비네이션 1(라인+컬럼), 레이더 2, 게이지 2, 트리맵 1, 피라미드 1 = 24 | 점선 템플릿 3(라인 옵션으로 흡수), 반원형·3D·실린더 컬럼/바, 3D 파이·도넛, 콤비 3D, 목표 대비 실적, 히스토리, 롤리팝, 윙, 윈드로즈, 워드클라우드, 범프, 플롯 중심선, 커스텀 차트 | 이퀄라이저, 이미지, 이미지 매트릭스 |
| 그리드 | style1 = 1 | style2·3, 피벗, 커스텀 그리드 | — |
| 맵차트 | — | 10개 전부(지도가 후속) | — |
| 멀티미디어 | 이미지 = 1 | 비디오, 유튜브, 아이프레임 | 오디오, HTML(XSS 위험, 커스텀 위젯은 `registerWidget`으로 대체) |
| 필터 | 날짜, 날짜-기간, 콤보박스, 콤보박스-멀티 = 4 | — | — |
| 기타 | 제목 텍스트, 본문 텍스트, 스코어 카드, 빈 위젯 = 4 | 도형 3종(원형·사각형·화살표) | — |

**A.2 차트 기능 (20그룹)**
| 그룹 | 필수 | 후속 | 제외 |
|---|---|---|---|
| 데이터 생성·연동(15), JQuery(1) | — | — | **전부 제외**: B**5 SDK 전용 방식. `DatasetAdapter`와 슬롯 매핑으로 대체 |
| 축 설정(19) | 눈금·제목·위치·Invert, Category/Linear/Time/Log 조합, 듀얼 축, 최소·최대값 | 트리플 축, 축 CSS | — |
| 선/범위/배경(13) | 축 상하한선·다수의 선(markLine), 범위(markArea), 배경색, 마우스 십자가 | 화살표 선, 배경 이미지·로고, 외형 CSS | HTML 바탕 투명(투명 배경 옵션으로 흡수) |
| 축 라벨(19) | 폰트 크기, 천단위, 통화, 날짜 형식, 사용자 정의, 회전, 겹침 방지, 자동 개행 | 한글·영문 세로/기울임, 지그재그, 그룹핑 라벨 | — |
| 수치표시(16) | 위치(내/외/상중하), 소수점, 사용자 정의 포맷 | 겹침 라벨 자르기, underline, 세로 출력 | — |
| 시리즈 디자인(13) | 단일/복수/멀티 시리즈 색, 조건별 색 | 조건별 테두리, 조건별 아이템 렌더러 | — |
| 추세선(6) | — | 전부(선형·이동평균 등) | — |
| 툴팁(7) | 색상, 축/마우스 기준, 소수점, 사용자 정의 | 축 데이터팁 | — |
| 이펙트(9) | 기본 애니메이션 on/off만 | — | 나머지(Interpolate·Zoom·Slide·Clip) |
| 범례(9) | 하단/오른쪽, 클릭 on/off, 스크롤 | SubLegend, 범례 툴팁, 해제 출력 | — |
| 제목/메모(5) | 제목·부제목 | 메모 | — |
| 확대/축소(8) | `dataZoom` 옵션(라인·컬럼·바·영역·플롯·콤비) | — | — |
| 이벤트(9) | 오버 툴팁, 클릭 정보, 클릭→다른 위젯 필터(InteractionSpec), 범례 클릭 | 클릭 URL 이동, 드릴다운 | 출력 완료 콜백(코드 기반) |
| 데이터 에디터(3) | — | 전부 | — |
| 이미지 변환(2) | — | 로컬 저장(출력 기능과 함께 검토) | 서버 전송 |
| 대용량(3) | 라인·플롯 3,000점(`large` 모드) | 스크롤 1,000개 | — |
| 여러 차트(3) | 서로 다른 차트·데이터, 같은 차트 다른 데이터 | 십자선 동기화 | — |
| 웹 접근성(7) | — | 전부(패턴·스크린리더). MVP 접근성은 키보드·기본 ARIA만 | — |
| 기타(5) | 리사이즈, 로딩 표시, 데이터 없음 처리 | CSV 저장 | 컨텍스트 메뉴 비활성 |

**A.3 그리드 기능 (19그룹)**
| 그룹 | 필수 | 후속 | 제외 |
|---|---|---|---|
| 외형/데이터(7) | JSON 데이터 주입 | — | XML·TSV·URL·Layout 동적 설정(어댑터로 대체) |
| 속성 제어(6) | 컬럼 속성(라벨·너비·정렬), 라벨 변경 | 헤더/셀 데이터팁 | JS 함수 주입(옵션 스키마로 대체) |
| 스타일(5) | 기본 스타일 1종(style1) | 행/셀 조건 스타일 | 구버전 스타일 |
| 이벤트(3) | 행 클릭 → InteractionSpec | — | 코드 기반 이벤트 |
| 조회 관련(12+) | 정렬, 컬럼 숨기기, 페이징, 가상화, Formatter(숫자·날짜·퍼센트·통화) | 컬럼 이동·틀고정, Context Menu, 스크롤팁 | — |
| 편집(26), 입력/수정/삭제(7) | — | **전부 후속**(쓰기·쓰기백과 함께, 7장 읽기 전용) | — |
| 렌더러(15) | Index No. | 링크·이미지·아이콘·체크박스·Spark 계열 | Html 렌더러(XSS 위험) |
| 엑셀(14) | — | 전부 | — |
| 선택 제어(11) | 한 행 선택 | 다중 선택, Copy/Paste, CheckBox, 삭제 | — |
| 계층·그룹핑(7), 셀 병합·합산(5) | — | 전부 | — |
| 푸터(4) | 푸터 집계(합계·평균 등) | 사용자 정의 합산 | — |
| 필터링·검색(5) | 컬럼 필터, 검색 | 필터 함수 | — |
| 피벗(3) | — | 전부 | — |
| 기타(6) | 로딩 표시, 빈 상태 메시지, 다국어(i18n 키) | 웹 접근성 | 진행바 |
| 조회 기능(9) | — | 전부 | — |
| 데이터 처리(6) | 전체 로드 후 페이징, 페이징 중 필터링 | 개별 행·열 병합, connect by 변환(서버 영역) | Live Scrolling(가상화로 대체) |
| 외부 연동(3) | — | — | 전부(jQuery) |

**A.4 맵 (13그룹) — 전부 후속** (지도가 후속이라 MVP에 없음. 도입 순서만 정함)
- **후속 1순위**: 지도종류(한국) 중 시·도·시군구(행정표준코드 GeoJSON), 세계 국가, Map 시리즈(색칠), 범위 범례, DrillDown
- **후속 2순위**: Plot·Bubble·Panel·Image 시리즈, GIS 위·경도 마커, 효과, 사용자 정의 설정, 축소·확대·네비게이터
- **제외**: Route·Div(애니메이션 GIF) 시리즈, 구청등록지역(B**5 코드 체계 의존), 북한 구·군, 인덱스 맵, 세계 개별 국가 상세(미국·일본 등 30여 개, 용량·라이선스 부담), 디자인맵, 평면도(비행기·빌딩·극장 — 사용자 SVG 업로드로 대체 검토)

**A.7 레이아웃 (8종 + 빈 슬라이드) — 전부 필수**: 데이터 프리셋이라 구현 비용이 낮다. 소수 좌표(3+2의 1.5칸)는 12열 격자로 환산한다. 반응형 브레이크포인트는 후속.

**A.5 대시보드 예제·기능**
| 그룹 | 필수 | 후속 | 제외 |
|---|---|---|---|
| 대시보드 예제(10 + 사이트 예제 4) | — | 대시보드 템플릿 갤러리(우리가 만든 샘플을 템플릿으로 제공) | 업종 프리셋(IT·에너지·AR/AP)과 사이트 예제 4개(B**5 콘텐츠) |
| 대시보드 만들어 보기(1) | 편집기 자체(P2) | — | — |
| 기타(3) | — | 대시보드·위젯 iframe 임베드, "데이터 분석" 예제 | — |
| 대시보드 기능(13) | 편집/뷰 모드 전환, 저장, 사이드바 위젯 리스트(보관함), 격자선 표시 | 슬라이드 크기·추가·삭제·이동·인덱스 이동·네비게이터(멀티 슬라이드 UI), 사이드바 버튼 표시 옵션, PDF 저장 | 격자선 간격(12열 고정) |
| 슬라이드 기능(4) | 위젯 추가, 위젯 삭제, 새로고침(수동 refetch) | 사용자 정의 레이아웃 저장(템플릿 저장·공유는 7장에서 후속) | — |
| 위젯 기능(6) | 위치 변경, 크기 변경, 최소 크기, 타이틀바 옵션(headerless), 위젯 간 이벤트 연동(InteractionSpec), 위젯 새로고침 | window 레이아웃(최대화) | — |
| 위젯 생성하기(14) | Chart, Grid, Image, 멀티 라인 차트(= Line 멀티 시리즈) | MapChart, iframe, Video, Youtube, Control | HTML, ImageMasking, Sound, D3 연동 2개(`registerWidget`으로 대체) |

- MVP 데모·E2E용으로 B**5 예제를 복제하지 않고 playground에 **자체 샘플 대시보드 2~3개**를 둔다(`dl-ops` 기존 화면과 겹치지 않게).
