import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { addFilter, addWidget, createDashboard, type DatasetMeta, type SlotDef } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { createWidgetRegistry, DashboardProvider, defineWidget } from '@dashboard/react'
import { DashboardEditor, type DashboardEditorHandle } from './index'

afterEach(cleanup)

const SLOTS: SlotDef[] = [{ name: 'category', label: '항목', role: 'dimension', accept: ['string'], min: 1, max: 1 }]
const registry = createWidgetRegistry([
  defineWidget({ type: 'chart', label: '차트', component: () => null, slotsFor: () => SLOTS, events: ['itemClick'] }),
  defineWidget({ type: 'filter', label: '필터', component: () => null }),
])
const meta = (id: string, name: string, cols: string[]): DatasetMeta => ({
  id,
  name,
  type: 'table',
  columns: cols.map((c) => ({ name: c, label: c, dataType: 'string' as const, role: 'dimension' as const })),
})
const adapter = createMemoryDatasetAdapter([
  { meta: meta('sales', '매출', ['region', 'product']), rows: [] },
  { meta: meta('servers', '서버', ['host', 'region']), rows: [] },
])

function setup() {
  let spec = createDashboard({ id: 'd', title: 't' })
  spec = addFilter(spec, { id: 'f1', name: '지역', operator: 'in', values: [], targets: [] })
  spec = addWidget(spec, { id: 'fw', type: 'filter', layout: { x: 0, y: 0, w: 4, h: 1 }, options: { filterId: 'f1', control: 'multiCombo' } })
  spec = addWidget(spec, { id: 'a', type: 'chart', title: '지역별', layout: { x: 0, y: 1, w: 4, h: 4 }, binding: { datasetId: 'sales', slots: { category: ['region'] } }, options: {} })
  spec = addWidget(spec, { id: 'b', type: 'chart', title: '상품별', layout: { x: 4, y: 1, w: 4, h: 4 }, binding: { datasetId: 'sales', slots: { category: ['product'] } }, options: {} })
  const ref = { current: null as DashboardEditorHandle | null }
  render(
    <DashboardProvider adapters={{ dataset: adapter }} widgets={registry}>
      <DashboardEditor initialSpec={spec} templates={[]} ref={(h) => void (ref.current = h)} />
    </DashboardProvider>,
  )
  return { spec: () => ref.current!.getSpec() }
}
const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name: `${name} 선택` }))

describe('필터 탭', () => {
  it('적용 대상 데이터셋 켜기 → 컬럼 추천, 적용 위젯 표시, 새 필터로 바꾸기', async () => {
    const { spec } = setup()
    pick('필터')
    fireEvent.click(screen.getByRole('tab', { name: '필터' }))
    expect(await screen.findByText('적용할 데이터셋을 하나 이상 고르세요')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: /매출/ }))
    expect(spec().filters[0].targets).toEqual([{ datasetId: 'sales', field: 'region' }])
    expect(screen.getByLabelText('적용되는 위젯').textContent).toBe('적용되는 위젯: 지역별, 상품별')
    expect(screen.queryByText('적용할 데이터셋을 하나 이상 고르세요')).toBeNull()

    // 사용 위젯이 없는 데이터셋은 '다른 데이터셋'에 있다
    fireEvent.click(screen.getByRole('checkbox', { name: /서버/ }))
    expect(spec().filters[0].targets[1]).toEqual({ datasetId: 'servers', field: 'region' })

    fireEvent.change(screen.getByRole('combobox', { name: '연결된 필터' }), { target: { value: '__new__' } })
    expect(spec().filters.map((f) => [f.id, f.name, f.targets.length])).toEqual([['f2', '지역 복사', 2]])
  })
})

describe('연동 탭', () => {
  it('연동 추가 → 대상·컬럼 바꾸기, 대상 위젯에서 들어오는 연동 보기', async () => {
    const { spec } = setup()
    pick('지역별')
    fireEvent.click(screen.getByRole('tab', { name: '연동' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 연동 추가' }))
    expect(spec().interactions).toEqual([{ id: 'i1', source: { widgetId: 'a', event: 'itemClick' }, action: { type: 'filter', targetWidgetIds: ['b'], field: 'region' } }])

    fireEvent.change(screen.getByRole('combobox', { name: '연동 1 동작' }), { target: { value: 'highlight' } })
    const targetCol = screen.getByRole('combobox', { name: '대상 컬럼' })
    await within(targetCol).findByRole('option', { name: 'product' })
    fireEvent.change(targetCol, { target: { value: 'product' } })
    expect(spec().interactions[0].action).toEqual({ type: 'highlight', targetWidgetIds: ['b'], field: 'product', sourceField: 'region' })

    fireEvent.click(screen.getByRole('checkbox', { name: /상품별/ }))
    expect(within(screen.getByRole('list', { name: '연동 1 문제' })).getByText('대상 위젯을 하나 이상 고르세요')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: /상품별/ }))

    pick('상품별')
    expect(screen.getByRole('tab', { name: '연동', selected: true })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '지역별' }))
    expect(screen.getByRole('button', { name: '연동 1 삭제' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '연동 1 삭제' }))
    expect(spec().interactions).toEqual([])
  })

  it('필터 위젯에는 연동 탭 대신 필터 탭', () => {
    setup()
    pick('필터')
    expect(screen.queryByRole('tab', { name: '연동' })).toBeNull()
  })
})
