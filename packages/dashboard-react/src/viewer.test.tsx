import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { DashboardSpec, DatasetAdapter } from '@dashboard/core'
import { contractDashboard, contractDataset } from '@dashboard/mocks/contract'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import {
  createWidgetRegistry,
  DashboardProvider,
  DashboardViewer,
  defineWidget,
  useFilter,
  type WidgetProps,
} from './index'

afterEach(cleanup)

// ── 테스트용 위젯: 데이터를 표로 그리고, 행 클릭 시 itemClick ───────────
function TableWidget({ widget, data, status, emit, highlights }: WidgetProps) {
  if (status === 'loading') return <p>로딩</p>
  if (status === 'error') return <p>오류</p>
  const hl = new Set(highlights.flatMap((h) => h.values))
  return (
    <ul data-testid={`rows-${widget.id}`}>
      {data?.rows.map((r, i) => (
        <li key={i} data-hl={Object.values(r).some((v) => hl.has(v)) || undefined} onClick={() => emit('itemClick', r)}>
          {Object.values(r).join('|')}
        </li>
      ))}
    </ul>
  )
}

function FilterWidget({ widget }: WidgetProps<{ filterId: string }>) {
  const { values, setValues, reset } = useFilter(widget.options.filterId)
  return (
    <div>
      <span data-testid={`filter-${widget.id}`}>{values.join(',')}</span>
      <button onClick={() => setValues(['서울'])}>서울만</button>
      <button onClick={reset}>초기화</button>
    </div>
  )
}

function Boom(): never {
  throw new Error('폭발')
}

const registry = createWidgetRegistry([
  defineWidget({ type: 'chart', component: TableWidget }),
  defineWidget({ type: 'grid', component: TableWidget }),
  defineWidget<{ filterId: string }>({ type: 'filter', component: FilterWidget }),
  defineWidget({ type: 'boom', component: Boom }),
])

/** w1: 지역별 합계(클릭 소스) / w2: 주문 id 목록(인터랙션·필터 대상) / wf: 지역 필터 */
function spec(id = 'd1'): DashboardSpec {
  const s = contractDashboard(id)
  s.filters = [{ id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: 'contract_orders', field: 'region' }] }]
  s.slides[0].widgets.push(
    {
      id: 'w2',
      type: 'grid',
      layout: { x: 6, y: 0, w: 6, h: 4 },
      binding: { datasetId: 'contract_orders', slots: { c: ['id'] }, sort: [{ field: 'id', order: 'asc' }] },
      options: {},
    },
    { id: 'wf', type: 'filter', layout: { x: 0, y: 4, w: 3, h: 1 }, options: { filterId: 'region' } },
  )
  s.slides[0].widgets[0].binding!.sort = [{ field: 'region', order: 'asc' }]
  s.interactions = [
    { id: 'i1', source: { widgetId: 'w1', event: 'itemClick' }, action: { type: 'filter', targetWidgetIds: ['w2'], field: 'region' } },
  ]
  return s
}

function renderViewer(ui: React.ReactNode, adapter: DatasetAdapter = createMemoryDatasetAdapter([contractDataset()])) {
  return render(
    <DashboardProvider adapters={{ dataset: adapter }} widgets={registry}>
      {ui}
    </DashboardProvider>,
  )
}

const rowsOf = (root: HTMLElement, widgetId: string) =>
  within(root).getByTestId(`rows-${widgetId}`).querySelectorAll('li')

describe('DashboardViewer', () => {
  it('Spec을 로드해 위젯별로 데이터를 그린다', async () => {
    renderViewer(<DashboardViewer spec={spec()} />)
    await waitFor(() => expect(screen.getByTestId('rows-w1').textContent).toContain('대구|1200'))
    expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8)
  })

  it('잘못된 Spec은 오류를 보여주고 위젯을 그리지 않는다', () => {
    renderViewer(<DashboardViewer spec={{ schemaVersion: 1, id: 'x' }} />)
    expect(screen.getByRole('alert').textContent).toContain('대시보드를 불러올 수 없습니다')
  })

  it('등록되지 않은 위젯 type은 대체 문구', async () => {
    const s = spec()
    s.slides[0].widgets.push({ id: 'u', type: 'unknown.widget', layout: { x: 0, y: 5, w: 2, h: 2 }, options: {} })
    renderViewer(<DashboardViewer spec={s} />)
    expect(screen.getByText(/지원하지 않는 위젯입니다: unknown.widget/)).toBeTruthy()
  })

  it('위젯 하나가 예외를 던져도 나머지는 그려진다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const s = spec()
    s.slides[0].widgets.push({ id: 'b', type: 'boom', layout: { x: 0, y: 5, w: 2, h: 2 }, options: {} })
    renderViewer(<DashboardViewer spec={s} />)
    expect(screen.getByText(/위젯을 표시할 수 없습니다: 폭발/)).toBeTruthy()
    await waitFor(() => expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8))
    vi.restoreAllMocks()
  })

  it('필터 위젯 값 변경 → 대상 위젯 재조회, 초기화 → 원복', async () => {
    renderViewer(<DashboardViewer spec={spec()} />)
    await waitFor(() => expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8))
    fireEvent.click(screen.getByText('서울만'))
    await waitFor(() => expect(screen.getByTestId('rows-w2').textContent).toBe('126'))
    fireEvent.click(screen.getByText('초기화'))
    await waitFor(() => expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8))
  })

  it('위젯 클릭(InteractionSpec) → 대상 위젯만 필터, 다시 클릭하면 해제', async () => {
    const onEvent = vi.fn()
    renderViewer(<DashboardViewer spec={spec()} onEvent={onEvent} />)
    await waitFor(() => expect(screen.getByTestId('rows-w1').querySelectorAll('li')).toHaveLength(3))
    const busan = () => [...screen.getByTestId('rows-w1').querySelectorAll('li')].find((li) => li.textContent?.startsWith('부산'))!

    fireEvent.click(busan())
    await waitFor(() => expect(screen.getByTestId('rows-w2').textContent).toBe('348'))
    expect(screen.getByTestId('rows-w1').querySelectorAll('li')).toHaveLength(3) // 소스는 그대로
    expect(onEvent).toHaveBeenCalledWith({ widgetId: 'w1', event: 'itemClick', datum: { region: '부산', amount: 1500 } })

    fireEvent.click(busan())
    await waitFor(() => expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8))
  })

  it('highlight 인터랙션은 쿼리를 바꾸지 않고 강조만 전달한다', async () => {
    const s = spec()
    s.interactions[0].action.type = 'highlight'
    s.interactions[0].action.field = 'region'
    s.slides[0].widgets[1].binding!.slots = { c: ['id', 'region'] }
    renderViewer(<DashboardViewer spec={s} />)
    await waitFor(() => expect(screen.getByTestId('rows-w1').querySelectorAll('li')).toHaveLength(3))
    fireEvent.click(screen.getByTestId('rows-w1').querySelectorAll('li')[2]) // 서울
    await waitFor(() => expect(screen.getByTestId('rows-w2').querySelectorAll('li[data-hl]')).toHaveLength(3))
    expect(screen.getByTestId('rows-w2').querySelectorAll('li')).toHaveLength(8)
  })

  it('params 변경이 쿼리 요청에 반영된다', async () => {
    const base = createMemoryDatasetAdapter([contractDataset()])
    const query = vi.fn(base.query)
    const adapter: DatasetAdapter = { ...base, query }
    const { rerender } = renderViewer(<DashboardViewer spec={spec()} params={{ orgId: 'a' }} />, adapter)
    await waitFor(() => expect(query).toHaveBeenCalled())
    expect(query.mock.calls.every(([req]) => req.params.orgId === 'a')).toBe(true)

    query.mockClear()
    rerender(
      <DashboardProvider adapters={{ dataset: adapter }} widgets={registry}>
        <DashboardViewer spec={spec()} params={{ orgId: 'b' }} />
      </DashboardProvider>,
    )
    await waitFor(() => expect(query.mock.calls.some(([req]) => req.params.orgId === 'b')).toBe(true))
  })
})

describe('인스턴스 격리 (P1 완료 기준)', () => {
  it('한 페이지의 대시보드 2개는 필터·선택 상태를 공유하지 않는다', async () => {
    renderViewer(
      <>
        <div data-testid="A">
          <DashboardViewer spec={spec('dA')} />
        </div>
        <div data-testid="B">
          <DashboardViewer spec={spec('dB')} />
        </div>
      </>,
    )
    const A = screen.getByTestId('A')
    const B = screen.getByTestId('B')
    await waitFor(() => {
      expect(rowsOf(A, 'w2')).toHaveLength(8)
      expect(rowsOf(B, 'w2')).toHaveLength(8)
    })

    // A에서 필터
    fireEvent.click(within(A).getByText('서울만'))
    await waitFor(() => expect(within(A).getByTestId('rows-w2').textContent).toBe('126'))
    expect(rowsOf(B, 'w2')).toHaveLength(8)
    expect(within(B).getByTestId('filter-wf').textContent).toBe('')

    // B에서 클릭 인터랙션
    const daegu = [...rowsOf(B, 'w1')].find((li) => li.textContent?.startsWith('대구'))!
    fireEvent.click(daegu)
    await waitFor(() => expect(within(B).getByTestId('rows-w2').textContent).toBe('57'))
    expect(within(A).getByTestId('rows-w2').textContent).toBe('126')
  })

  it('같은 Spec id를 두 번 띄워도 상태가 분리된다', async () => {
    renderViewer(
      <>
        <div data-testid="A">
          <DashboardViewer spec={spec('same')} />
        </div>
        <div data-testid="B">
          <DashboardViewer spec={spec('same')} />
        </div>
      </>,
    )
    const A = screen.getByTestId('A')
    const B = screen.getByTestId('B')
    await waitFor(() => expect(rowsOf(B, 'w2')).toHaveLength(8))
    await act(async () => fireEvent.click(within(A).getByText('서울만')))
    await waitFor(() => expect(within(A).getByTestId('rows-w2').textContent).toBe('126'))
    expect(rowsOf(B, 'w2')).toHaveLength(8)
  })
})
