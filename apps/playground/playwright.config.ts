import { defineConfig, devices } from '@playwright/test'

/** E2E 전용 포트. 개발 서버(5174)를 띄워 둔 채로도 겹치지 않게 따로 둔다 */
const E2E_PORT = 5197

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: process.env.CI ? 2 : 1,
  use: {
    baseURL: `http://localhost:${E2E_PORT}`,
    timezoneId: 'Asia/Seoul',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // MSW worker(브라우저 메모리)가 /api/*를 받으므로 서버는 vite만 띄운다. 페이지마다 저장소가 새로 시작된다
    command: `pnpm exec vite --port ${E2E_PORT} --strictPort`,
    port: E2E_PORT,
    reuseExistingServer: !process.env.CI,
  },
})
