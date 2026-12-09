import type { Page } from '@playwright/test'

/** 페이지 안에서 쓰는 측정 도구. addInitScript로 심는다(앱 코드는 건드리지 않음) */
export function installProbe() {
  type Long = { start: number; duration: number }
  const longTasks: Long[] = []
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) longTasks.push({ start: e.startTime, duration: e.duration })
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    /* longtask 미지원 브라우저 */
  }
  const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
  /** 위젯이 조회·재조회 중인가 */
  const busy = () => !!document.querySelector('.dbd-widget [role="status"], .dbd-widget [data-fetching]')
  /** 차트 위젯이 모두 캔버스를 그렸는가 */
  const chartsDrawn = () => {
    const charts = document.querySelectorAll('.dbd-widget[data-widget-type="chart"]')
    return [...charts].every((c) => c.querySelector('canvas'))
  }

  const probe = {
    longTasks,
    /**
     * act()를 실행한 순간부터 위젯 expected개가 모두 조회를 끝내고 그려질 때까지(ms).
     * needBusy: 이미 그려진 화면에서 재조회를 기다릴 때, 조회가 한 번 시작되는 것을 본 뒤에 끝을 잰다
     */
    async settle(act: () => void, expected: number, needBusy = false, timeoutMs = 60_000) {
      const t0 = performance.now()
      act()
      let sawBusy = !needBusy
      let calm = 0
      while (performance.now() - t0 < timeoutMs) {
        await frame()
        const count = document.querySelectorAll('.dbd-widget').length
        const b = busy()
        if (b) sawBusy = true
        const ok = sawBusy && count >= expected && !b && chartsDrawn()
        calm = ok ? calm + 1 : 0
        // 2프레임 연속 조용하면 끝. 마지막 프레임 하나는 빼고 잰다
        if (calm >= 2) {
          const end = performance.now()
          const blocking = longTasks
            .filter((l) => l.start >= t0 && l.start <= end)
            .reduce((s, l) => s + Math.max(0, l.duration - 50), 0)
          const longest = longTasks.filter((l) => l.start >= t0 && l.start <= end).reduce((m, l) => Math.max(m, l.duration), 0)
          const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory
          return { ms: end - t0 - 16.7, blockingMs: blocking, longestTaskMs: longest, heapMB: mem ? mem.usedJSHeapSize / 2 ** 20 : null }
        }
      }
      const alerts = [...document.querySelectorAll('.dbd-widget [role="alert"]')].map((a) => a.closest('.dbd-widget')?.getAttribute('data-widget-id') + ': ' + a.textContent)
      throw new Error(`시간 초과: 위젯 ${document.querySelectorAll('.dbd-widget').length}/${expected}, busy=${busy()}, 오류=${alerts.join(' / ')}`)
    },
    /** el을 끝까지 steps번에 나눠 프레임마다 스크롤하며 프레임 간격을 잰다 */
    async scrollFrames(el: Element, steps: number) {
      const max = el.scrollHeight - el.clientHeight
      const gaps: number[] = []
      let prev = await frame()
      for (let i = 1; i <= steps; i++) {
        el.scrollTop = (max * i) / steps
        const now = await frame()
        gaps.push(now - prev)
        prev = now
      }
      gaps.sort((a, b) => a - b)
      return {
        avgFrameMs: gaps.reduce((s, g) => s + g, 0) / gaps.length,
        p95FrameMs: gaps[Math.floor(gaps.length * 0.95)],
        maxFrameMs: gaps[gaps.length - 1],
        renderedRows: el.querySelectorAll('tbody tr:not(.dbd-table__spacer)').length,
      }
    },
  }
  ;(window as unknown as { __probe: typeof probe }).__probe = probe
}

export type Settle = { ms: number; blockingMs: number; longestTaskMs: number; heapMB: number | null }

/** CPU 느리게(4 = 4배 느림). 저사양 PC 가정 */
export async function throttleCpu(page: Page, rate: number) {
  if (rate <= 1) return
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
}

export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
