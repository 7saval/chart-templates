import { defineConfig, devices } from '@playwright/test'

/**
 * 성능 실측 전용(pnpm perf). 개발 모드는 React 개발 검사 때문에 느리므로 프로덕션 빌드(vite preview)로 잰다.
 * 결과는 perf-results/에 JSON·Markdown으로 남는다(커밋 안 함). 정리본은 _docs/dashboard/perf-p2.md
 */
const PERF_PORT = 5198

export default defineConfig({
  testDir: './perf',
  // 측정끼리 CPU를 나눠 쓰지 않게 하나씩
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 10 * 60_000,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PERF_PORT}`,
    timezoneId: 'Asia/Seoul',
    viewport: { width: 1600, height: 1000 },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1600, height: 1000 } } }],
  webServer: {
    command: `pnpm exec vite build && pnpm exec vite preview --port ${PERF_PORT} --strictPort`,
    port: PERF_PORT,
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
