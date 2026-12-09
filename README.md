# chart-templates

범용 대시보드 SDK 모노레포. 계획은 `_docs/dashboard/implementation-plan.md`, 요구사항 근거는 `_docs/dashboard/clone-analysis.md` 참고.

## 구조

```
apps/
  dl-ops/            # 기존 DL OPS 화면 (예시 호스트 1, Storybook 포함)
  playground/        # 단독 개발·데모 앱 (MSW로 서버 없이 동작, :5174)
packages/            # dashboard-core / react / mocks / widgets / grid
server/              # (P3) Dashboard Server (Spring Boot, pnpm 워크스페이스 제외)
tools/storydoc-ai/   # Storybook 문서 생성 CLI (npm, 별도 의존성)
```

## 명령어

```bash
pnpm install
pnpm dev                  # apps/dl-ops 개발 서버
pnpm playground           # apps/playground (대시보드 데모)
pnpm test                 # 패키지 단위·계약 테스트
pnpm test:e2e             # playground 편집기 E2E(Playwright, :5197 자동 기동)
pnpm perf                 # 성능 실측(위젯 30·12,000행, 프로덕션 빌드) → _docs/dashboard/perf-p2.md
pnpm build                # 전체 빌드
pnpm lint                 # 앱 lint + packages 경계 규칙
pnpm storybook            # apps/dl-ops Storybook (:6006)
```

## 의존 규칙

- `packages/*`는 `apps/*`를 import할 수 없다 (루트 `eslint.config.js`의 `no-restricted-imports`로 강제).
- `server/`와 프론트 패키지는 서로 import하지 않는다. 계약은 REST 명세뿐이다.
- 외부 접점은 어댑터(Dataset·Storage·Auth)뿐이다.

## 커밋 금지 목록 (개인 레포)

아래는 이 레포에 **절대 커밋하지 않는다.**

- DB 접속정보, 계정/비밀번호, 토큰, `.env` 파일(`.env.example`만 허용)
- 회사 데이터 샘플·덤프·스크린샷 (샘플 데이터는 직접 만든 가상 데이터만)
- B**5 SDK 파일·지도 자산 등 외부 제품의 코드·자산
