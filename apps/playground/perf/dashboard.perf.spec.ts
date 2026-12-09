import { mkdirSync, writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { installProbe, median, throttleCpu, type Settle } from './measure'

/**
 * 성능 실측: 위젯 30개 · 주문 12,000행(clone-analysis 7장 성능 목표).
 * 조건마다 새 페이지로 RUNS번 재고 중앙값을 낸다. 실행: pnpm perf
 */

const RUNS = Number(process.env.PERF_RUNS ?? 5)
const WIDGETS = 30
const SCENARIOS = [
  { name: '지연 0ms · CPU 1x', latency: 0, cpu: 1 },
  { name: '지연 300ms · CPU 1x', latency: 300, cpu: 1 },
  { name: '지연 0ms · CPU 4x 느림', latency: 0, cpu: 4 },
]

type Probe = {
  settle: (act: () => void, expected: number, needBusy?: boolean) => Promise<Settle>
  scrollFrames: (el: Element, steps: number) => Promise<{ avgFrameMs: number; p95FrameMs: number; maxFrameMs: number; renderedRows: number }>
}
declare global {
  interface Window {
    __probe: Probe
  }
}

type Sample = Record<string, number | null>
const results: { scenario: string; metrics: Record<string, number[]> }[] = []

async function open(page: Page, latency: number, cpu: number) {
  await page.addInitScript(installProbe)
  await page.goto(`/?latency=${latency}`)
  await expect(page.getByRole('tab', { name: '성능(30 위젯)' })).toBeVisible()
  await throttleCpu(page, cpu)
}

/** 뷰어: 탭을 누른 순간 → 30개 모두 그림. 이어서 필터 변경 → 다시 그림. 원본 표 스크롤 */
async function viewerRun(page: Page): Promise<Sample> {
  const first = await page.evaluate(
    (n) => window.__probe.settle(() => [...document.querySelectorAll<HTMLElement>('[role="tab"]')].find((t) => t.textContent === '성능(30 위젯)')!.click(), n),
    WIDGETS,
  )
  await expect(page.getByText('최대 행 수를 넘어 일부만 표시합니다')).toBeVisible()

  const filter = await page.evaluate((n) => {
    const select = document.querySelector<HTMLSelectElement>('.dbd-widget[data-widget-id="f-channel"] select')!
    return window.__probe.settle(() => {
      // React가 듣는 change 이벤트로 값 바꾸기
      const online = [...select.options].find((o) => o.text === '온라인')!.value
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, online)
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }, n, true)
  }, WIDGETS)

  await page.locator('[data-widget-id="table-raw"]').scrollIntoViewIfNeeded()
  const scroll = await page.evaluate(() => window.__probe.scrollFrames(document.querySelector('[data-widget-id="table-raw"] .dbd-grid-scroll')!, 120))

  return {
    '뷰어 첫 렌더(ms)': first.ms,
    '뷰어 첫 렌더 차단시간 TBT(ms)': first.blockingMs,
    '뷰어 최장 작업(ms)': first.longestTaskMs,
    '힙 사용량(MB)': first.heapMB,
    '필터 변경 → 다시 그림(ms)': filter.ms,
    '필터 변경 TBT(ms)': filter.blockingMs,
    '원본 표 스크롤 평균 프레임(ms)': scroll.avgFrameMs,
    '원본 표 스크롤 p95 프레임(ms)': scroll.p95FrameMs,
    '원본 표 DOM 행 수': scroll.renderedRows,
  }
}

/** 편집기: 저장 목록에서 열기 → 30개 그림, 위젯 선택 → 속성 패널, 템플릿 추가 → 31번째 칸 */
async function editorRun(page: Page): Promise<Sample> {
  await page.getByRole('tab', { name: '편집기' }).click()
  const item = page.locator('.dbd-editor-saved__item').filter({ hasText: '성능 실측' })
  await expect(item).toBeVisible()
  const opened = await page.evaluate(
    (n) => window.__probe.settle(() => [...document.querySelectorAll<HTMLElement>('.dbd-editor-saved__item')].find((b) => b.textContent!.includes('성능 실측'))!.click(), n),
    WIDGETS,
  )
  const timeUntil = (act: () => void, done: () => boolean) =>
    new Promise<number>((resolve) => {
      const t0 = performance.now()
      act()
      const tick = () => (done() ? resolve(performance.now() - t0) : requestAnimationFrame(tick))
      requestAnimationFrame(tick)
    })
  const select = await page.evaluate(`(${timeUntil.toString()})(
    () => document.querySelector('.dbd-editor-shield[aria-label="일별 금액(365점) 선택"]').click(),
    () => document.querySelector('.dbd-editor-inspector h2')?.textContent.includes('chart-20'),
  )`)
  const add = await page.evaluate(`(${timeUntil.toString()})(
    () => { document.querySelector('.dbd-editor-canvas').dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); [...document.querySelectorAll('.dbd-editor-template')].find((b) => b.title === '세로 막대').click() },
    () => document.querySelectorAll('.dbd-editor-shield').length === ${WIDGETS + 1},
  )`)
  return {
    '편집기 열기 → 30개 그림(ms)': opened.ms,
    '편집기 열기 TBT(ms)': opened.blockingMs,
    '편집기 위젯 선택 → 속성 표시(ms)': select as number,
    '편집기 템플릿 추가 → 반영(ms)': add as number,
  }
}

for (const sc of SCENARIOS) {
  test(sc.name, async ({ browser }) => {
    const metrics: Record<string, number[]> = {}
    const push = (s: Sample) => {
      for (const [k, v] of Object.entries(s)) if (v !== null) (metrics[k] ??= []).push(v)
    }
    for (let i = 0; i < RUNS; i++) {
      // 매번 새 컨텍스트(캐시·MSW 저장소 초기화)
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, timezoneId: 'Asia/Seoul' })
      const page = await ctx.newPage()
      await open(page, sc.latency, sc.cpu)
      push(await viewerRun(page))
      push(await editorRun(page))
      await ctx.close()
    }
    results.push({ scenario: sc.name, metrics })
    console.log(`\n[${sc.name}] (중앙값, ${RUNS}회)`)
    for (const [k, v] of Object.entries(metrics)) console.log(`  ${k}: ${median(v).toFixed(1)}  (최소 ${Math.min(...v).toFixed(1)} · 최대 ${Math.max(...v).toFixed(1)})`)
  })
}

test.afterAll(() => {
  if (results.length === 0) return
  mkdirSync('perf-results', { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  writeFileSync(`perf-results/${stamp}.json`, JSON.stringify({ runs: RUNS, results }, null, 2))
  const keys = Object.keys(results[0].metrics)
  const md = [
    `| 항목 | ${results.map((r) => r.scenario).join(' | ')} |`,
    `| --- | ${results.map(() => '---:').join(' | ')} |`,
    ...keys.map((k) => `| ${k} | ${results.map((r) => (r.metrics[k] ? median(r.metrics[k]).toFixed(0) : '-')).join(' | ')} |`),
  ].join('\n')
  writeFileSync(`perf-results/${stamp}.md`, `중앙값, 조건별 ${RUNS}회\n\n${md}\n`)
  console.log(`\n${md}`)
})
