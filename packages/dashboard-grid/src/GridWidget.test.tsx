import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { DashboardSpec, DatasetAdapter, QueryResult } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { contractDashboard, contractDataset } from '@dashboard/mocks/contract'
import { createWidgetRegistry, DashboardProvider, DashboardViewer } from '@dashboard/react'
import { gridWidget } from './index'

afterEach(cleanup)
const registry = createWidgetRegistry([gridWidget])
const DS = 'contract_orders'

function spec(options: Record<string, unknown>, slots = ['id', 'region', 'amount']): DashboardSpec {
  const s = contractDashboard()
  s.slides[0].widgets = [
    {
      id: 'g',
      type: 'grid',
      layout: { x: 0, y: 0, w: 12, h: 8 },
      binding: { datasetId: DS, slots: { columns: slots }, sort: [{ field: 'id', order: 'asc' }] },
      options,
    },
  ]
  return s
}

function renderSpec(s: DashboardSpec, adapter: DatasetAdapter = createMemoryDatasetAdapter([contractDataset()]), onEvent = vi.fn()) {
  render(
    <DashboardProvider adapters={{ dataset: adapter }} widgets={registry}>
      <DashboardViewer spec={s} onEvent={onEvent} />
    </DashboardProvider>,
  )
  return onEvent
}

const bodyRows = () => [...document.querySelectorAll('tbody tr:not(.dbd-table__spacer)')]
const firstCells = () => bodyRows().map((tr) => tr.querySelector('td')!.textContent)

describe('grid 위젯', () => {
  it('헤더 클릭 정렬: 오름차순 → 내림차순 → 원래 순서, aria-sort', async () => {
    renderSpec(spec({}))
    await waitFor(() => expect(bodyRows()).toHaveLength(8))
    const header = screen.getByRole('button', { name: /금액|amount/ })
    fireEvent.click(header)
    expect(header.closest('th')!.getAttribute('aria-sort')).toBe('ascending')
    expect(firstCells()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
    fireEvent.click(header)
    expect(firstCells()).toEqual(['8', '7', '6', '5', '4', '3', '2', '1'])
    fireEvent.click(header)
    expect(header.closest('th')!.getAttribute('aria-sort')).toBeNull()
    expect(firstCells()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8'])
  })

  it('하단 합계 행: 전체 행 기준 집계 + 포맷', async () => {
    renderSpec(spec({ columns: { amount: { footer: 'sum', format: { preset: 'integer', suffix: '원' } }, region: { footer: 'count' } } }))
    await waitFor(() => expect(bodyRows()).toHaveLength(8))
    const foot = document.querySelector('tfoot tr') as HTMLElement
    expect([...foot.querySelectorAll('td')].map((td) => td.textContent)).toEqual(['합계', '8', '3,600원'])
  })

  it('페이지 모드: 페이지 이동, 범위 표시', async () => {
    renderSpec(spec({ mode: 'paged', pageSize: 5 }))
    await waitFor(() => expect(bodyRows()).toHaveLength(5))
    const pager = screen.getByRole('navigation', { name: '페이지' })
    expect(pager.textContent).toContain('1–5 / 8')
    fireEvent.click(within(pager).getByRole('button', { name: '다음 페이지' }))
    expect(firstCells()).toEqual(['6', '7', '8'])
    expect(pager.textContent).toContain('6–8 / 8')
    expect((within(pager).getByRole('button', { name: '다음 페이지' }) as HTMLButtonElement).disabled).toBe(true)
    // 정렬하면 첫 페이지로
    fireEvent.click(screen.getByRole('button', { name: /금액|amount/ }))
    expect(pager.textContent).toContain('1–5 / 8')
  })

  it('행 클릭·Enter → rowClick 이벤트', async () => {
    const s = spec({})
    s.interactions = [{ id: 'i', source: { widgetId: 'g', event: 'rowClick' }, action: { type: 'highlight', targetWidgetIds: ['g'], field: 'region' } }]
    const onEvent = renderSpec(s)
    await waitFor(() => expect(bodyRows()).toHaveLength(8))
    fireEvent.click(bodyRows()[0])
    expect(onEvent).toHaveBeenLastCalledWith(expect.objectContaining({ widgetId: 'g', event: 'rowClick', datum: expect.objectContaining({ id: 1 }) }))
    // 선택한 지역(서울: 1,2,6)이 표시된다
    await waitFor(() => expect(bodyRows().filter((tr) => tr.hasAttribute('data-selected'))).toHaveLength(3))
    fireEvent.keyDown(bodyRows()[2], { key: 'Enter' })
    expect(onEvent).toHaveBeenLastCalledWith(expect.objectContaining({ datum: expect.objectContaining({ id: 3 }) }))
  })

  it('10,000행도 보이는 부분만 그린다(가상 스크롤)', async () => {
    const rows = Array.from({ length: 10_000 }, (_, i) => ({ id: i + 1, v: i }))
    const big: QueryResult = {
      truncated: false,
      columns: [
        { name: 'id', label: 'id', dataType: 'number', role: 'dimension' },
        { name: 'v', label: 'v', dataType: 'number', role: 'measure' },
      ],
      rows,
    }
    const adapter: DatasetAdapter = { listDatasets: async () => [], query: async () => big }
    renderSpec(spec({ density: 'compact' }, ['id', 'v']), adapter)
    await waitFor(() => expect(bodyRows().length).toBeGreaterThan(0))
    expect(bodyRows().length).toBeLessThan(60)
    const spacer = document.querySelector('tbody tr.dbd-table__spacer:last-child td') as HTMLElement
    expect(parseInt(spacer.style.height)).toBeGreaterThan(9_000 * 28)
  })

  it('잘린 결과면 안내', async () => {
    const adapter: DatasetAdapter = {
      listDatasets: async () => [],
     
      query: async () => ({ truncated: true, columns: [{ name: 'id', label: 'id', dataType: 'number', role: 'dimension' }], rows: [{ id: 1 }] }),
    }
    renderSpec(spec({}, ['id']), adapter)
    expect(await screen.findByText('최대 행 수를 넘어 일부만 표시합니다')).toBeTruthy()
  })
})
