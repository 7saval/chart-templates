import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { DashboardSpec } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { contractDashboard, contractDataset } from '@dashboard/mocks/contract'
import { createWidgetRegistry, DashboardProvider, DashboardViewer, defineWidget, type WidgetProps } from '@dashboard/react'
import { builtinWidgets } from './index'

afterEach(cleanup)

// 필터 결과 확인용: id 목록을 그린다
function Ids({ data }: WidgetProps) {
  return <output data-testid="ids">{data?.rows.map((r) => r.id).join(',')}</output>
}
const registry = createWidgetRegistry([...builtinWidgets.filter((w) => w.type !== 'chart'), defineWidget({ type: 'chart', component: Ids })])

const DS = 'contract_orders'
function spec(extra: DashboardSpec['slides'][0]['widgets'], filters: DashboardSpec['filters']): DashboardSpec {
  const s = contractDashboard()
  s.slides[0].widgets = [
    {
      id: 'ids',
      type: 'chart',
      layout: { x: 0, y: 0, w: 6, h: 4 },
      binding: { datasetId: DS, slots: { c: ['id'] }, sort: [{ field: 'id', order: 'asc' }] },
      options: {},
    },
    ...extra,
  ]
  s.filters = filters
  return s
}

const renderSpec = (s: DashboardSpec) =>
  render(
    <DashboardProvider adapters={{ dataset: createMemoryDatasetAdapter([contractDataset()]) }} widgets={registry}>
      <DashboardViewer spec={s} />
    </DashboardProvider>,
  )

const regionFilter = (operator: 'eq' | 'in') => ({ id: 'region', name: '지역', operator, values: [], targets: [{ datasetId: DS, field: 'region' }] })

describe('기본 위젯', () => {
  it('콤보 필터: 선택지를 데이터셋에서 읽고, 고르면 대상 위젯이 필터된다', async () => {
    renderSpec(
      spec(
        [
          {
            id: 'f',
            type: 'filter',
            layout: { x: 0, y: 4, w: 4, h: 1 },
            binding: { datasetId: DS, slots: { category: ['region'] }, aggregation: 'count', sort: [{ field: 'region', order: 'asc' }] },
            options: { filterId: 'region', control: 'combo' },
          },
        ],
        [regionFilter('eq')],
      ),
    )
    const select = (await screen.findByLabelText('지역', { selector: 'select' })) as HTMLSelectElement
    await waitFor(() => expect(select.options).toHaveLength(4)) // 전체 + 대구·부산·서울
    fireEvent.change(select, { target: { value: '2' } }) // 서울
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('1,2,6'))
    // 자기 필터는 적용되지 않아 선택지가 줄지 않는다
    expect(select.options).toHaveLength(4)
    fireEvent.change(select, { target: { value: '' } })
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4,5,6,7,8'))
  })

  it('다중 콤보: 체크하면 in 필터, 요약 문구', async () => {
    renderSpec(
      spec(
        [{ id: 'f', type: 'filter', layout: { x: 0, y: 4, w: 4, h: 1 }, options: { filterId: 'region', control: 'multiCombo', choices: ['서울', '부산', '대구'] } }],
        [regionFilter('in')],
      ),
    )
    // 목록은 popover(닫힌 상태라 접근성 트리에서 숨김) 안에 있다
    const box = (name: string) => screen.getByRole('checkbox', { name, hidden: true })
    await screen.findByRole('button', { name: '지역: 전체' })
    fireEvent.click(box('부산'))
    fireEvent.click(box('대구'))
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('3,4,5,7,8'))
    expect(screen.getByRole('button', { name: '지역: 부산 외 1' })).toBeTruthy()
    fireEvent.click(box('전체'))
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4,5,6,7,8'))
  })

  it('다중 콤보: 창 크기가 바뀌어도(이벤트 대상이 window) 오류 없이 목록을 닫는다', async () => {
    renderSpec(
      spec(
        [{ id: 'f', type: 'filter', layout: { x: 0, y: 4, w: 4, h: 1 }, options: { filterId: 'region', control: 'multiCombo', choices: ['서울'] } }],
        [regionFilter('in')],
      ),
    )
    await screen.findByRole('button', { name: '지역: 전체' })
    const errors: unknown[] = []
    const onError = (e: ErrorEvent) => {
      errors.push(e.error)
      e.preventDefault()
    }
    window.addEventListener('error', onError)
    try {
      window.dispatchEvent(new Event('resize'))
      document.dispatchEvent(new Event('scroll'))
    } finally {
      window.removeEventListener('error', onError)
    }
    expect(errors).toEqual([])
  })

  it('기간 필터: 양쪽을 다 입력해야 반영, 월 단위', async () => {
    renderSpec(
      spec(
        [{ id: 'f', type: 'filter', layout: { x: 0, y: 4, w: 4, h: 1 }, options: { filterId: 'd', control: 'dateRange', granularity: 'month' } }],
        [{ id: 'd', name: '주문월', operator: 'between', values: [], targets: [{ datasetId: DS, field: 'orderDate' }] }],
      ),
    )
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4,5,6,7,8'))
    fireEvent.change(screen.getByLabelText('주문월 시작'), { target: { value: '2026-02' } })
    // 한쪽만 입력: 그대로
    expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4,5,6,7,8')
    fireEvent.change(screen.getByLabelText('주문월 끝'), { target: { value: '2026-03' } })
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('3,4,5,6,7'))
    fireEvent.click(screen.getByRole('button', { name: '주문월 초기화' }))
    await waitFor(() => expect(screen.getByTestId('ids').textContent).toBe('1,2,3,4,5,6,7,8'))
  })

  it('컨트롤과 맞지 않는 연산자면 안내', async () => {
    renderSpec(
      spec([{ id: 'f', type: 'filter', layout: { x: 0, y: 4, w: 4, h: 1 }, options: { filterId: 'region', control: 'dateRange' } }], [regionFilter('in')]),
    )
    expect(await screen.findByText(/dateRange 컨트롤은 in 연산자 필터에 쓸 수 없습니다/)).toBeTruthy()
  })

  it('스코어카드: 합계·목표 달성률', async () => {
    renderSpec(
      spec(
        [
          {
            id: 'k',
            type: 'kpi',
            layout: { x: 0, y: 4, w: 3, h: 3 },
            binding: { datasetId: DS, slots: { value: ['amount'] }, aggregation: 'sum' },
            options: { unit: '원', target: 4000 },
          },
        ],
        [],
      ),
    )
    expect(await screen.findByText('3,600')).toBeTruthy()
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('90')
    expect(screen.getByText(/목표 4,000 · 90%/)).toBeTruthy()
  })

  it('텍스트는 HTML을 해석하지 않는다, 위험한 이미지 주소는 옵션 오류', () => {
    renderSpec(
      spec(
        [
          { id: 't', type: 'text', layout: { x: 0, y: 4, w: 3, h: 2 }, options: { text: '<b>굵게</b>', variant: 'title' } },
          { id: 'i', type: 'image', layout: { x: 3, y: 4, w: 3, h: 2 }, options: { src: 'javascript:alert(1)', alt: 'x' } },
          { id: 'e', type: 'empty', layout: { x: 6, y: 4, w: 3, h: 2 }, options: {} },
        ],
        [],
      ),
    )
    expect(screen.getByRole('heading', { name: '<b>굵게</b>' })).toBeTruthy()
    expect(document.querySelector('b')).toBeNull()
    expect(screen.getByText('위젯 옵션이 올바르지 않습니다')).toBeTruthy()
    expect(document.querySelector('[data-widget-id="e"] .dbd-widget__body')?.childElementCount).toBe(0)
  })
})
