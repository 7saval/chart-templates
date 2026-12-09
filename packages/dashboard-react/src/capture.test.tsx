import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { contractDashboard, contractDataset } from '@dashboard/mocks/contract'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { adjustClone } from './capture'
import { CAPTURE_IGNORE_ATTR, captureElement, createWidgetRegistry, DashboardProvider, DashboardViewer, defineWidget, pngFileName, type DashboardViewerHandle } from './index'

// jsdom은 그리지 못하므로 캡처 라이브러리는 호출 인자만 확인한다(실제 PNG는 playground E2E)
const domToBlob = vi.fn<(el: unknown, opts?: unknown) => Promise<Blob>>(async () => new Blob(['png'], { type: 'image/png' }))
vi.mock('modern-screenshot', () => ({ domToBlob: (el: unknown, opts?: unknown) => domToBlob(el, opts) }))

afterEach(cleanup)
beforeEach(() => domToBlob.mockClear())

const registry = createWidgetRegistry([defineWidget({ type: 'chart', component: () => <p>위젯</p> })])

function setup(spec: unknown = contractDashboard()) {
  const ref = createRef<DashboardViewerHandle>()
  render(
    <DashboardProvider adapters={{ dataset: createMemoryDatasetAdapter([contractDataset()]) }} widgets={registry}>
      <DashboardViewer ref={ref} spec={spec} />
    </DashboardProvider>,
  )
  return ref
}

describe('PNG 캡처 핸들', () => {
  it('대시보드는 .dbd-root, 위젯은 그 위젯 요소를 PNG로 찍는다. 배경은 --dbd-bg, 무시 표시는 뺀다', async () => {
    const spec = contractDashboard()
    const ref = setup(spec)
    const root = document.querySelector<HTMLElement>('.dbd-root')!
    root.style.setProperty('--dbd-bg', '#123456')

    const blob = await ref.current!.captureDashboard({ scale: 2 })
    expect(blob.type).toBe('image/png')
    const [el, opts] = domToBlob.mock.calls[0] as [HTMLElement, { scale: number; backgroundColor: string; type: string; filter: (n: Node) => boolean }]
    expect(el).toBe(root)
    expect(opts).toMatchObject({ scale: 2, backgroundColor: '#123456', type: 'image/png' })
    const ignored = document.createElement('div')
    ignored.setAttribute(CAPTURE_IGNORE_ATTR, '')
    expect(opts.filter(ignored)).toBe(false)
    expect(opts.filter(document.createElement('div'))).toBe(true)

    const id = spec.slides[0].widgets[0].id
    await ref.current!.captureWidget(id)
    expect(domToBlob.mock.calls[1][0]).toBe(document.querySelector(`.dbd-widget[data-widget-id="${id}"]`))
    expect((domToBlob.mock.calls[1][1] as { scale: number }).scale).toBeGreaterThanOrEqual(1)
  })

  it('없는 위젯·로드 실패한 Spec은 이유와 함께 거부한다', async () => {
    const ref = setup()
    await expect(ref.current!.captureWidget('nope')).rejects.toThrow('위젯 없음: nope')
    cleanup()
    const broken = setup({ schemaVersion: 1 })
    await expect(broken.current!.captureDashboard()).rejects.toThrow('대시보드가 표시되지 않아 캡처할 수 없습니다')
    expect(domToBlob).not.toHaveBeenCalled()
  })

  it('스크롤된 영역의 sticky 요소(표 머리글)는 스크롤만큼 되돌리고, 스크롤바는 그리지 않는다', async () => {
    const root = document.createElement('div')
    root.innerHTML = '<div class="scroller" style="overflow: auto"><table><thead><tr><th style="position: sticky">머리</th></tr></thead></table></div>'
    document.body.append(root)
    const scroller = root.querySelector<HTMLElement>('.scroller')!
    Object.defineProperty(scroller, 'scrollTop', { value: 120 })
    const th = root.querySelector('th')!

    let shiftDuringCapture: string | null = null
    domToBlob.mockImplementationOnce(async (_el, opts) => {
      shiftDuringCapture = th.getAttribute('data-dbd-capture-shift')
      expect((opts as { features: unknown }).features).toEqual({ restoreScrollPosition: true })
      return new Blob()
    })
    await captureElement(root)
    expect(shiftDuringCapture).toBe('0,120')
    // 캡처가 끝나면 원본에서 표시를 지운다
    expect(th.hasAttribute('data-dbd-capture-shift')).toBe(false)

    // 복제본 손보기
    const thClone = th.cloneNode(true) as HTMLElement
    thClone.setAttribute('data-dbd-capture-shift', '0,120')
    adjustClone(thClone)
    expect(thClone.style.translate).toBe('0px 120px')
    expect(thClone.hasAttribute('data-dbd-capture-shift')).toBe(false)
    const scrollerClone = scroller.cloneNode(false) as HTMLElement
    adjustClone(scrollerClone)
    expect(scrollerClone.style.overflow).toBe('hidden')
    root.remove()
  })

  it('파일 이름에서 쓸 수 없는 문자를 바꾼다', () => {
    expect(pngFileName('매출 현황: 2026/12')).toBe('매출_현황_2026_12.png')
    expect(pngFileName(' / ')).toBe('dashboard.png')
  })
})
