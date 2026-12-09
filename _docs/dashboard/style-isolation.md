# 스타일 격리

P2 항목 "스타일 격리(`dbd-` 접두사, CSS 변수 토큰)"의 구현과 보장 범위를 적는다. 방침은 `clone-analysis.md` 8.3(접두사 클래스 + CSS 변수 토큰, Shadow DOM 미사용)을 따른다. 함께 계획돼 있던 PNG 캡처는 2026-12-09 제거했다(`clone-analysis.md` 7장 '출력 재검토 결과').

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

## 2. 남은 것

- **컴파일 CSS 배포**: 지금 패키지는 `src/styles.css`를 그대로 내보낸다. 압축·단일 파일 배포는 패키지 빌드와 함께 P4 6.1(패키지 빌드·`pnpm pack`)에서 한다.
