import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

/** PNG 파일 헤더(IHDR)에서 크기 읽기 */
function pngSize(buf: Buffer) {
  expect(buf.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

/** 브라우저에서 PNG를 그려 시리즈 1색(#2f6fed) 근처 픽셀 수를 센다 → 차트 캔버스가 들어갔는지 */
function countSeriesPixels(page: Page, buf: Buffer) {
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 0x2f) < 24 && Math.abs(d[i + 1] - 0x6f) < 24 && Math.abs(d[i + 2] - 0xed) < 24) n++
    return n
  }, buf.toString('base64'))
}

/** 색 띠(가로의 절반 이상이 그 색인 줄)의 세로 범위 [처음, 끝]. 없으면 null */
function bands(page: Page, buf: Buffer, colors: Record<string, [number, number, number]>) {
  return page.evaluate(
    async ([b64, colors]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const ctx = c.getContext('2d')!
      ctx.drawImage(img, 0, 0)
      const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height)
      const out: Record<string, [number, number] | null> = {}
      for (const [name, [r, g, b]] of Object.entries(colors)) {
        let first = -1
        let last = -1
        for (let y = 0; y < height; y++) {
          let n = 0
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4
            if (Math.abs(data[i] - r) < 8 && Math.abs(data[i + 1] - g) < 8 && Math.abs(data[i + 2] - b) < 8) n++
          }
          if (n > width / 2) {
            if (first < 0) first = y
            last = y
          }
        }
        out[name] = first < 0 ? null : [first, last]
      }
      return out
    },
    [buf.toString('base64'), colors] as const,
  )
}

async function download(page: Page, button: string) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
  return { name: dl.suggestedFilename(), buf: await readFile((await dl.path())!) }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?latency=0')
  await expect(page.locator('.dbd-widget [role="status"]')).toHaveCount(0)
  await expect(page.locator('[data-widget-id="bars-region"] canvas')).toBeVisible()
  // ECharts 등장 애니메이션이 끝나야 막대가 다 그려진다
  await page.waitForTimeout(1200)
})

test('대시보드 PNG: 파일 이름·크기가 화면과 같고 차트 캔버스 내용이 들어간다', async ({ page }) => {
  const box = (await page.locator('.dbd-root').first().boundingBox())!
  const { name, buf } = await download(page, '대시보드 PNG 저장')
  expect(name).toBe('매출_현황.png')
  const size = pngSize(buf)
  expect(Math.abs(size.width - box.width)).toBeLessThanOrEqual(1)
  expect(Math.abs(size.height - box.height)).toBeLessThanOrEqual(1)
  expect(await countSeriesPixels(page, buf)).toBeGreaterThan(2000)
})

test('위젯 PNG: 고른 위젯만 그 크기로 찍는다', async ({ page }) => {
  await page.getByRole('combobox', { name: '캡처할 위젯' }).selectOption({ label: '지역별 매출' })
  const box = (await page.locator('[data-widget-id="bars-region"]').boundingBox())!
  const { name, buf } = await download(page, '위젯 PNG 저장')
  expect(name).toBe('매출_현황-지역별_매출.png')
  const size = pngSize(buf)
  expect(Math.abs(size.width - box.width)).toBeLessThanOrEqual(1)
  expect(Math.abs(size.height - box.height)).toBeLessThanOrEqual(1)
  expect(await countSeriesPixels(page, buf)).toBeGreaterThan(1000)

  // 차트가 없는 위젯(표)은 시리즈 색 막대가 없다 → 다른 위젯이 섞여 들어가지 않았다
  await page.getByRole('combobox', { name: '캡처할 위젯' }).selectOption({ label: '월·상품별 매출' })
  const table = await download(page, '위젯 PNG 저장')
  expect(await countSeriesPixels(page, table.buf)).toBeLessThan(200)
})

test('스크롤한 가상 스크롤 표도 화면에 보이는 그대로(고정 머리글·합계 포함) 찍힌다', async ({ page }) => {
  await page.getByRole('tab', { name: '서버 리소스' }).click()
  await expect(page.locator('.dbd-widget [role="status"]')).toHaveCount(0)
  const table = page.locator('[data-widget-id="table-recent"]')
  await table.locator('.dbd-grid-scroll').evaluate((e) => (e.scrollTop = 3000))
  await expect(table.locator('tbody tr').nth(3)).toBeVisible()
  // 머리글 파랑, 스크롤된 영역 안 네 번째 보이는 행 빨강, 합계 줄 초록으로 칠해 위치를 비교한다
  await table.evaluate((w) => {
    const paint = (sel: string, color: string) => w.querySelectorAll<HTMLElement>(sel).forEach((e) => (e.style.background = color))
    paint('thead th', 'rgb(0, 0, 255)')
    paint('tfoot td', 'rgb(0, 200, 0)')
    const scroller = w.querySelector('.dbd-grid-scroll')!.getBoundingClientRect()
    const rows = [...w.querySelectorAll<HTMLElement>('tbody tr:not(.dbd-table__spacer)')].filter((r) => r.getBoundingClientRect().top > scroller.top + 40)
    rows[3].querySelectorAll<HTMLElement>('td').forEach((td) => (td.style.background = 'rgb(255, 0, 0)'))
  })
  await page.getByRole('combobox', { name: '캡처할 위젯' }).selectOption({ label: '측정값 전체 (가상 스크롤)' })
  const { buf } = await download(page, '위젯 PNG 저장')
  const screen = await table.screenshot({ animations: 'disabled' })

  const colors = { header: [0, 0, 255], row: [255, 0, 0], footer: [0, 200, 0] } as Record<string, [number, number, number]>
  const [cap, scr] = [await bands(page, buf, colors), await bands(page, screen, colors)]
  for (const k of Object.keys(colors)) {
    expect(scr[k], `화면의 ${k}`).not.toBeNull()
    expect(cap[k], `캡처의 ${k}`).not.toBeNull()
    expect(Math.abs(cap[k]![0] - scr[k]![0]), `${k} 위쪽 위치`).toBeLessThanOrEqual(1)
    expect(Math.abs(cap[k]![1] - scr[k]![1]), `${k} 아래쪽 위치`).toBeLessThanOrEqual(1)
  }
})
