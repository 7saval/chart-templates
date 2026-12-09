# 범용 대시보드 구현 계획

## 0. 문서 범위와 읽는 법

- 기준 문서: `clone-analysis.md`의 7장(결정 사항). 이 문서는 **순서와 작업 단위, 완료 기준**만 고정한다. 구현 상세는 각 단계를 시작할 때 별도로 푼다.
- 각 단계의 "완료 기준"은 체크리스트다. 모두 체크되어야 다음 단계로 넘어간다.
- 후속 백로그(3D·지도·엑셀·AI 등)는 이 문서 범위 밖이다(7장 참고).

## 1. 단계 개요

| 단계 | 내용 | 완료 기준(요약) |
|---|---|---|
| P0 | 레포 개편 | `apps/`·`packages/` 구조로 이동, 기존 Storybook과 빌드 유지 |
| P1 | core + playground(MSW) | Spec 로드 → 검증 → 뷰어 렌더가 MSW만으로 동작 |
| P2 | 위젯·그리드·편집기 | 노코드 흐름 ③~⑧(10.1)을 playground에서 수행 |
| P3 | 서버 MVP | 데이터소스 등록 → 데이터셋 → 쿼리 → 대시보드 저장 |
| P4 | 호스트 연결 | `dl-ops`(서버 모드), `apps/gateway`(호스트 API 모드) |

## 2. P0 — 레포 개편

- `src/`를 `apps/dl-ops`로 이동(`git mv`로 이력 유지), 루트 `pnpm-workspace.yaml`, tsconfig·Storybook 경로 수정
- 개인 레포 커밋 금지 목록(회사 코드·DB 접속정보·샘플 데이터)을 README에 명시
- lint 규칙 신설: `packages` → `apps` import 금지, `server/` ↔ 프론트 import 금지

**완료 기준**
- [x] `pnpm install`, `pnpm --filter dl-ops build`, Storybook 실행이 이동 전과 같이 동작
- [x] `packages` → `apps` import 시 lint가 실패하는 것을 확인
- [x] README에 커밋 금지 목록이 있음

## 3. P1 — core + playground

- `dashboard-core`: Spec 타입(zod), `schemaVersion`·마이그레이터 체인, 필터·인터랙션 엔진
- `dashboard-mocks`: MSW 핸들러, 레퍼런스 어댑터, 어댑터 계약 테스트 스위트
- `dashboard-react`: Provider, `DashboardViewer`, 인스턴스별 store, 위젯 레지스트리
- `apps/playground`: MSW 어댑터로 단독 실행

**완료 기준**
- [x] Spec JSON을 로드해 마이그레이션 → zod 검증 → 뷰어 렌더까지 playground에서 동작(서버 없이)
- [x] 한 페이지에 대시보드 2개를 띄워도 store가 섞이지 않음(인스턴스 격리)
- [x] 계약 테스트 스위트가 MSW 레퍼런스 어댑터를 통과
- [x] `core` 단위 테스트 통과

## 4. P2 — 위젯·그리드·편집기

- `dashboard-widgets`: 차트 12종·템플릿 34종(`clone-analysis.md` A.8 기준), 텍스트, 이미지, 필터
- `dashboard-grid`: 정렬·페이징·가상화·푸터 집계
- `DashboardEditor`: 격자 배치, 템플릿+슬롯 매핑 UI, 옵션 자동 폼, 저장
- 스타일 격리(`dbd-` 접두사, CSS 변수 토큰) — `style-isolation.md`. 컴파일 CSS 배포는 패키지 빌드와 함께 6.1로 옮김
- ~~PNG 캡처~~ — 제거(2026-12-09). B**5에도 없는 형태였다. 출력(위젯·슬라이드 캡처 API → PDF·PPT, 위젯 데이터 다운로드)은 후속으로, B**5 데모 방식을 기준으로 착수할 때 검토한다(`clone-analysis.md` 7장 '출력 재검토 결과')
- Playwright E2E: 편집기 핵심 흐름

**완료 기준**
- [x] 노코드 흐름 ③ 대시보드 시작 ~ ⑧ 저장·재사용(레이아웃 템플릿 저장 제외)을 playground에서 수행 — playground '편집기' 탭, E2E `editor.spec.ts`
  - 된 것: 빈 대시보드·레이아웃 8종으로 시작, 템플릿 → 데이터셋 → 슬롯 매핑·집계/정렬/제한, 격자 이동·리사이즈, 옵션 자동 폼, 필터·위젯 연동 설정, 저장 전 점검·저장·불러오기·삭제, 위젯 복제, 실행취소
  - 후속으로 넘긴 것(2026-12-09 정리): 기존 대시보드 복제(다른 이름으로 저장), 위젯 잠금, 위젯 위 드롭=교체, 잘라내기/붙여넣기, 드릴다운·팝업. 쓰는 사람과 상황이 정해지면 그때 검토한다. z-order·겹침은 7장에서 이미 제외
- [x] playground에 자체 샘플 대시보드 2~3개(데모·E2E용, B**5 예제 복제 아님) — 매출 현황·서버 리소스(필터·연동 포함), 그 밖에 차트 갤러리·기본 위젯·템플릿 34종·성능 탭 (`apps/playground/src/samples`)
- [x] 필터 위젯과 위젯 클릭이 다른 위젯에 반영됨(InteractionSpec) — 매출 현황·서버 리소스 탭, `viewer.test.tsx`(필터 → 재조회·초기화, 클릭 → 대상만 필터·재클릭 해제, highlight)
- [x] 호스트 CSS와 충돌하지 않음을 playground에서 확인 — "호스트 CSS 충돌 시험" 토글, E2E `style-isolation.spec.ts`
- [x] 위젯 30개, 10,000행 성능 목표를 실측해 결과 기록(P2 말) — `perf-p2.md`, `pnpm perf`
- [x] Playwright E2E 통과 (`pnpm test:e2e` — 편집기 생성·점검·저장·불러오기·삭제·실행취소)

## 5. P3 — Dashboard Server MVP (`server/`)

- 5.1 REST 명세 확정(`clone-analysis.md` 9.5 기준): 데이터소스·데이터셋·쿼리·대시보드
- 5.2 프로젝트 골격: Spring Boot, PostgreSQL, Flyway, docker-compose
- 5.3 인증: 쿠키 세션 계약(`/auth/login`·`/auth/refresh`·`/auth/logout`·`/me`, envelope), `owner_id` 소유자 검증
- 5.4 데이터소스: 접속정보 암호화 저장, 연결 테스트, 스키마 조회
- 5.5 데이터셋: 테이블·SQL·CSV 업로드(메타 저장소 테이블로 적재)
- 5.6 쿼리 엔진: 바인드 변수, 필터·집계 pushdown, `maxRows` 10,000, 타임아웃 30초, 캐시, PostgreSQL·MySQL 방언 계층
- 5.7 대시보드 CRUD(최신본만 저장)
- 5.8 서버 통합 테스트(Testcontainers)

**프론트 연결**: `ServerDatasetAdapter`·`ServerStorageAdapter`를 `dashboard-mocks`의 계약 테스트 스위트로 검증한다.

**완료 기준**
- [ ] docker-compose 한 번으로 서버와 메타 DB가 뜸
- [ ] 로그인 계약 4개 엔드포인트와 `/me`가 동작, 401 시 refresh 동작
- [ ] PostgreSQL·MySQL 각각에 데이터소스 등록 → 데이터셋 생성 → 쿼리 성공
- [ ] SQL 인젝션 시도(파라미터 값에 SQL 삽입)가 바인드 변수로 무력화됨
- [ ] 10,000행 초과 시 `truncated` 표시, 30초 초과 시 타임아웃
- [ ] 소유자가 아닌 사용자의 대시보드 수정이 거부됨
- [ ] 서버 어댑터가 계약 테스트 스위트를 통과
- [ ] 쿼리 성능 목표(캐시 적중 시 첫 렌더 2초) 실측 기록(P3 말)

## 6. P4 — 호스트 연결

- 6.1 패키지 빌드와 `pnpm pack`, `exports`·`peerDependencies` 점검, 컴파일 CSS 배포(P2에서 옮김)
- 6.2 `dl-ops`: 서버 모드로 기존 화면에 위젯 이식, 테마 토큰 주입 검증
- 6.3 `apps/gateway`(`frontend-mono`): `HostApiDatasetAdapter` 구현, 기존 axios·인증·MSW 재사용
- 6.4 호스트별 발견 사항을 이 문서에 기록

**완료 기준**
- [ ] 두 호스트 모두 tarball(또는 `link:`)로 설치해 빌드 통과
- [ ] `dl-ops` 기존 화면에 대시보드 위젯이 서버 데이터로 렌더되고 테마 토큰이 적용됨
- [ ] `apps/gateway`의 `HostApiDatasetAdapter`가 계약 테스트 스위트를 통과
- [ ] `apps/gateway` 쪽 변경이 다른 앱(`user`, `pipeline`, `consulting`) 빌드에 영향 없음
- [ ] 발견 사항이 문서에 기록됨

## 7. 횡단 항목

- 테스트: core 단위, 어댑터 계약, 서버 통합, Playwright E2E
- 성능 측정: 위젯 30개·10,000행·첫 렌더 2초 기준 실측 시점은 P2 말과 P3 말
- 문서: 어댑터 구현 가이드, Spec 레퍼런스(P4에서 작성)

## 8. 위험과 열린 질문

- 개인 레포에 회사 코드·데이터가 유입되지 않게 한다(P0 README 규칙).
- `apps/gateway` 인증과 대시보드 서버 인증이 다르다. SSO는 후속이라, P4에서 gateway는 호스트 API 모드로만 연결한다.
- 부록 A 태깅은 A.8에서 전부 끝났다.
- 서버 감사 로그 요구는 미정이다.
- 지도 데이터 출처·라이선스, AI 벤더·비용은 해당 단계 착수 때 결정한다.
- 후속 백로그: `clone-analysis.md` 7장 참고.
