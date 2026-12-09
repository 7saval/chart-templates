# 스타일 격리 · PNG 캡처

P2 항목 "스타일 격리(`dbd-` 접두사, CSS 변수 토큰), PNG 캡처"의 구현과 보장 범위를 적는다. PNG 캡처는 필요성부터 전면 재검토 중이다(2장 머리말). 방침은 `clone-analysis.md` 8.3(접두사 클래스 + CSS 변수 토큰, Shadow DOM 미사용), 8.4(MVP 출력은 위젯·대시보드 PNG)를 따른다.

## 1. 스타일 격리

격리는 두 방향으로 나눠서 본다.

### SDK → 호스트: SDK CSS가 호스트 화면을 바꾸지 않는다

모든 SDK CSS(`packages/*/src/**/*.css`)는 다음 규칙을 지킨다. `pnpm lint`에 포함된 `scripts/check-css-scope.mjs`가 정적으로 검사한다.

| 규칙 | 이유 |
| --- | --- |
| 선택자마다 첫 단위(첫 결합자 앞)에 `dbd-` 클래스가 있다 | 규칙이 `.dbd-*` 요소와 그 자손에만 걸린다. `button`, `:root`, `.foo .dbd-x` 같은 선택자는 실패한다 |
| 사용자 정의 속성은 `--dbd-`, `@keyframes` 이름은 `dbd-`로 시작 | 호스트 변수·애니메이션과 이름이 겹치지 않는다 |
| `@import` 금지 | 외부 CSS는 범위 없이 전역에 걸린다 |

이 검사로 발견해 고친 것이 하나 있다. 편집기가 `react-grid-layout/css/styles.css`를 그대로 `@import`하고 있었다. 그래서 `.react-grid-item` 같은 규칙이 호스트 전체에 걸려, 호스트가 쓰는 react-grid-layout(다른 버전일 수 있음)까지 바꿀 수 있었다. 지금은 필요한 규칙만 `.dbd-editor-surface` 안으로 한정해 다시 썼다.

### 호스트 → SDK: 호스트의 전역 스타일이 대시보드 안으로 스며들지 않는다

`@dashboard/react/styles.css` 맨 앞의 초기화 규칙이 이 일을 한다.

```css
.dbd-root,
.dbd-root :where(*:not(svg, svg *)) { all: revert; }
.dbd-root { font: 400 16px / normal var(--dbd-font); letter-spacing: normal; … }
```

- **원리**:
  - 호스트의 요소 선택자(`*`, `button`, `h2`, `table`, `div` …)는 명시도가 (0,0,1) 이하다. 그래서 위 (0,1,0) 규칙의 `all: revert`에 진다.
  - 결과적으로 대시보드 안 요소는 브라우저 기본값에서 시작하고, 그 위에 SDK의 `dbd-` 클래스 규칙이 얹힌다. SDK 규칙은 명시도가 같고 뒤에 선언되므로 이긴다.
- **상속되는 글자 속성**(글꼴·줄 높이·자간 등)은 호스트 `body`에서 내려오지 않게 `.dbd-root`에서 다시 정한다. 값은 브라우저 기본과 같은 16px/normal이다.
- **테마 토큰**: 사용자 정의 속성은 `all`의 대상이 아니다. 그래서 호스트가 `.dbd-root`나 그 상위에 건 `--dbd-*` 토큰은 그대로 내려온다.
- **svg 내부는 제외**한다. `fill` 같은 presentation 속성까지 초기화되면 템플릿 썸네일 같은 그림이 깨진다.

**불러오는 순서**: SDK CSS 중 `@dashboard/react/styles.css`를 가장 먼저 불러야 한다. 다른 패키지(widgets·grid·editor)의 규칙이 이 초기화보다 뒤에 와야 초기화를 덮을 수 있다.

```ts
import '@dashboard/react/styles.css'
import '@dashboard/widgets/styles.css'
import '@dashboard/grid/styles.css'
import '@dashboard/editor/styles.css'
```

**막지 못하는 것**: 아래는 Shadow DOM을 쓰지 않기로 한 결정의 한계다. 호스트가 대시보드 안쪽까지 겨냥하는 규칙을 둔다면 범위를 좁혀야 한다.
- 호스트가 클래스·속성·ID를 섞어 명시도가 (0,1,0)을 넘는 규칙. 예: `.content button`, `input[type='checkbox']`.
- 명시도가 같은 (0,1,0) 속성 선택자(예: `[type='button']`)가 SDK CSS보다 뒤에 로드되는 경우.
- `!important`.

**비용**: 성능 실측 조건(위젯 30개, CPU 1x)에서 같은 조건으로 A/B 비교했다. 뷰어 첫 렌더는 약 +50ms(7%), 편집기 열기는 약 +45ms 늘었다(`perf-p2.md`).

### 확인 방법

- **playground**: 헤더의 "호스트 CSS 충돌 시험"을 켜면 `apps/playground/src/hostile.css`가 붙는다. 이 파일은 CMS·관리자 템플릿류의 거친 전역 요소 스타일 모음이다(`?hostile=1`로도 켤 수 있음). 켜면 playground 머리글은 바뀌지만 대시보드·편집기는 그대로여야 한다.
- **E2E** `apps/playground/e2e/style-isolation.spec.ts`:
  - 같은 화면 상태에서 시험 CSS를 끈 상태와 켠 상태로 `.dbd-root` 안 모든 요소(svg 내부 제외)의 계산된 스타일 38개를 비교하고, 하나라도 다르면 실패한다.
  - 대상 화면: 뷰어(매출 현황·기본 위젯), 편집기 시작·저장 목록, 편집기 캔버스 + 속성 탭 4개 + 문제 목록.
  - 초기화 규칙을 넣기 전에는 화면마다 481~3,819건이 달랐다.
- **시각 비교**: 초기화를 넣기 전과 후의 playground 화면을 비교했다. 뷰어 5개 탭과 편집기 화면에서 대시보드 영역은 픽셀 하나 바뀌지 않았다. 기존 모습을 유지한다는 뜻이다.

## 2. PNG 캡처

> **전면 재검토 중 (2026-12-09)**
> - 이 기능은 계획서 항목이라 구현했다. 그러나 근거는 "원본 제품에 캡처·PDF가 있다"뿐이었고, 실제로 필요한지는 검토하지 않았다.
> - 아래 내용은 현재 구현 기록이며, 확정 요구사항이 아니다.
> - 유지·제거·후속 여부는 `clone-analysis.md`의 '여전히 열려 있는 항목'에서 정한다. 제거하게 되면 빠지는 것:
>   - `capture.ts`와 뷰어 `ref` 핸들
>   - modern-screenshot 의존성
>   - playground의 저장 막대
>   - E2E `capture.spec.ts`

### API (`@dashboard/react`)

```tsx
const viewer = useRef<DashboardViewerHandle>(null)
<DashboardViewer ref={viewer} spec={spec} />

const blob = await viewer.current!.captureDashboard()          // 대시보드 전체(.dbd-root)
const one = await viewer.current!.captureWidget('bars-region') // 위젯 하나
downloadBlob(blob, pngFileName(spec.title))                    // 파일로 저장(브라우저)
```

| 함수 | 내용 |
| --- | --- |
| `captureDashboard(opts?)`, `captureWidget(id, opts?)` | `Promise<Blob>`(image/png). 없는 위젯 id나 표시되지 않은 대시보드(Spec 로드 실패)면 이유와 함께 거부한다 |
| `captureElement(el, opts?)` | 임의의 요소를 같은 방식으로 찍는다 |
| `opts.scale` | 픽셀 배율. 기본은 `devicePixelRatio`(최소 1) |
| `opts.backgroundColor` | 배경색. 기본은 `--dbd-bg` 토큰 |
| `data-dbd-capture-ignore` 속성(`CAPTURE_IGNORE_ATTR`) | 이 속성이 붙은 요소는 캡처에서 빠진다(커스텀 위젯 안의 도구 버튼 등) |
| `downloadBlob`, `pngFileName` | 저장 도우미. 파일 이름에서 쓸 수 없는 문자는 `_`로 바꾼다 |

### 구현

- 라이브러리는 [modern-screenshot](https://github.com/qq15725/modern-screenshot)(MIT)이다.
  - DOM을 SVG foreignObject로 복제해 그리고, 계산된 스타일을 인라인으로 옮긴다. 그래서 호스트 CSS나 `.dbd-root` 조상이 없어도 화면과 같게 나온다.
  - ECharts 캔버스는 이미지로 바꿔 넣는다.
  - 캡처할 때만 동적 import하므로 뷰어 번들 크기는 늘지 않는다.
- **스크롤 영역**(가상 스크롤 표 등)도 지금 위치 그대로 찍는다.
  - 복제본에는 스크롤 위치가 없어서, 라이브러리가 자식을 스크롤만큼 반대로 옮겨 맞춘다(`restoreScrollPosition`).
  - 이때 `position: sticky` 요소(표 머리글·합계 줄)도 함께 밀려나 사라진다. 그래서 캡처 직전에 sticky 요소마다 조상 스크롤 합을 적어 두고, 복제본에서 그만큼 되돌린다.
  - 처음 위치로 찍는 방식은 가상 스크롤 표가 빈칸으로 나와서 쓰지 않았다.
- **스크롤바**는 그리지 않는다. 복제본에서 스크롤바가 자리를 차지해 표 오른쪽 열이 잘리던 문제를 막는다.

### 한계

- 읽을 수 없는 다른 출처 이미지(CORS 미허용)는 투명하게 비운다(이미지 위젯).
- 아주 큰 대시보드는 브라우저 캔버스 최대 크기를 넘으면 실패하거나 축소될 수 있다. PDF와 여러 장 출력은 후속이다(clone-analysis 8.4).
- 편집기 캔버스 캡처는 제공하지 않는다. 저장한 Spec을 뷰어로 열어 찍는다.

### 확인 방법

- **playground**: 매출·서버·갤러리·기본 위젯·성능 탭 위의 "대시보드 PNG 저장" / "위젯 PNG 저장".
- **단위 테스트** `packages/dashboard-react/src/capture.test.tsx`(라이브러리 모킹): 찍는 요소, 배경 토큰·배율·무시 속성 전달, 거부 사유, sticky 보정과 원본 표시 정리.
- **E2E** `apps/playground/e2e/capture.spec.ts`(실제 PNG):
  - 파일 이름, PNG 서명, 크기(화면 요소와 ±1px).
  - 차트 캔버스 내용이 들어갔는지(시리즈 색 픽셀 수). 표 위젯에는 차트 색이 섞이지 않는지.
  - 스크롤한 가상 스크롤 표에서 머리글·스크롤된 행·합계 줄을 각기 다른 색으로 칠한 뒤, 캡처와 스크린샷의 띠 위치가 같은지(±1px). sticky 보정을 끄면 이 테스트가 실패한다.

## 3. 남은 것

- **컴파일 CSS 배포**: 지금 패키지는 `src/styles.css`를 그대로 내보낸다. 압축·단일 파일 배포는 패키지 빌드와 함께 P4 6.1(패키지 빌드·`pnpm pack`)에서 한다.
