import { expect, test, type Page } from '@playwright/test'
import { inspector, issuesPanel, savedItem } from './helpers'

/**
 * 스타일 격리: 호스트가 거친 전역 요소 스타일(src/hostile.css)을 걸어도 대시보드 안(.dbd-root)의
 * 계산된 스타일이 하나도 바뀌지 않아야 한다. 같은 화면 상태에서 시험 CSS를 끄고/켜고 비교한다.
 * (반대 방향, SDK CSS가 호스트로 새지 않는지는 scripts/check-css-scope.mjs가 정적으로 검사)
 */

const PROPS = [
  'display', 'box-sizing', 'width', 'height', 'min-width', 'max-width',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-top-style', 'border-top-color', 'border-bottom-width', 'border-left-width', 'border-right-width',
  'border-top-left-radius', 'box-shadow', 'background-color', 'color',
  'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'word-spacing',
  'text-transform', 'text-indent', 'text-align', 'text-decoration-line', 'vertical-align',
  'list-style-type', 'border-collapse', 'border-spacing',
]

type Snapshot = { key: string; styles: string[] }[]

async function snapshot(page: Page): Promise<Snapshot> {
  // ECharts가 새 크기에 맞춰 다시 그릴 시간
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  return page.evaluate((props) => {
    const roots = [...document.querySelectorAll('.dbd-root')].filter((r) => !r.parentElement?.closest('.dbd-root'))
    const els = roots.flatMap((r) => [r, ...r.querySelectorAll('*')]).filter((e) => !e.closest('svg'))
    return els.map((e, i) => {
      const cs = getComputedStyle(e)
      const cls = typeof e.className === 'string' ? e.className.split(' ').filter(Boolean).slice(0, 2).join('.') : ''
      return { key: `#${i} <${e.tagName.toLowerCase()}${cls ? '.' + cls : ''}>`, styles: props.map((p) => cs.getPropertyValue(p)) }
    })
  }, PROPS)
}

async function expectIsolated(page: Page) {
  const clean = await snapshot(page)
  await page.getByLabel('호스트 CSS 충돌 시험').check()
  await expect(page.getByTestId('hostile-css')).toHaveCount(1)
  const hostile = await snapshot(page)
  await page.getByLabel('호스트 CSS 충돌 시험').uncheck()

  expect(hostile.length).toBe(clean.length)
  expect(clean.length).toBeGreaterThan(20)
  const diffs: string[] = []
  clean.forEach((c, i) => {
    PROPS.forEach((p, j) => {
      if (c.styles[j] !== hostile[i].styles[j]) diffs.push(`${c.key} ${p}: ${c.styles[j]} → ${hostile[i].styles[j]}`)
    })
  })
  expect(diffs.slice(0, 40), `바뀐 스타일 ${diffs.length}건`).toEqual([])
}

const settle = (page: Page) => expect(page.locator('.dbd-widget [role="status"]')).toHaveCount(0)

test.beforeEach(async ({ page }) => {
  await page.goto('/?latency=0')
})

for (const tab of ['매출 현황', '기본 위젯']) {
  test(`뷰어(${tab})는 호스트 전역 스타일의 영향을 받지 않는다`, async ({ page }) => {
    await page.getByRole('tab', { name: tab }).click()
    await settle(page)
    await expectIsolated(page)
  })
}

test('편집기 시작 화면·저장 목록', async ({ page }) => {
  await page.getByRole('tab', { name: '편집기' }).click()
  await expect(savedItem(page, '매출 현황')).toBeVisible()
  await expectIsolated(page)
})

test('편집기: 캔버스·속성 탭·문제 목록', async ({ page }) => {
  // 편집기는 호스트 컨테이너 높이를 채운다. 시험 CSS가 호스트 쪽 버튼 줄(← 처음으로)을 키워 남는 높이가 바뀌지 않게 고정한다
  await page.addStyleTag({ content: '.pg-editor__open { height: 44px; box-sizing: border-box; overflow: hidden; }' })
  await page.getByRole('tab', { name: '편집기' }).click()
  await savedItem(page, '매출 현황').click()
  await settle(page)
  await page.getByRole('button', { name: '지역별 매출 선택' }).click()
  await page.getByRole('button', { name: /^문제/ }).click()
  await expect(issuesPanel(page)).toBeVisible()
  for (const t of ['기본', '데이터', '스타일', '연동']) {
    await inspector(page).getByRole('tab', { name: t, exact: true }).click()
    await expectIsolated(page)
  }
})
