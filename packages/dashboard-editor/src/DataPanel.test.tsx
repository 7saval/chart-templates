import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { addWidget, createDashboard, type DatasetMeta, type SlotDef } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { createWidgetRegistry, DashboardProvider, defineWidget } from '@dashboard/react'
import { DashboardEditor, type DashboardEditorHandle } from './index'

afterEach(cleanup)

const SLOTS: SlotDef[] = [
  { name: 'category', label: '카테고리', role: 'dimension', accept: ['string'], min: 1, max: 1 },
  { name: 'value', label: '값', role: 'measure', accept: ['number'], min: 1, max: 3 },
]
const registry = createWidgetRegistry([
  defineWidget({ type: 'bar', label: '막대', component: () => null, slotsFor: () => SLOTS }),
  defineWidget({ type: 'text', label: '텍스트', component: () => null }),
])
const meta: DatasetMeta = {
  id: 'sales',
  name: '매출',
  type: 'table',
  columns: [
    { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
    { name: 'amount', label: '매출액', dataType: 'number', role: 'measure' },
    { name: 'cost', label: '비용', dataType: 'number', role: 'measure' },
  ],
}

function setup(type = 'bar') {
  let spec = createDashboard({ id: 'd', title: 't' })
  spec = addWidget(spec, { id: 'a', type, layout: { x: 0, y: 0, w: 4, h: 4 }, options: {} })
  const ref = { current: null as DashboardEditorHandle | null }
  render(
    <DashboardProvider adapters={{ dataset: createMemoryDatasetAdapter([{ meta, rows: [] }]) }} widgets={registry}>
      <DashboardEditor initialSpec={spec} templates={[]} ref={(h) => void (ref.current = h)} />
    </DashboardProvider>,
  )
  fireEvent.click(document.querySelector('.dbd-editor-shield')!)
  fireEvent.click(screen.getByRole('tab', { name: '데이터' }))
  return { binding: () => ref.current!.getSpec().slides[0].widgets[0].binding }
}

describe('DataPanel', () => {
  it('데이터셋 선택 → 자동 매핑, 메뉴로 추가·빼기, 집계·제한', async () => {
    const { binding } = setup()
    const panel = screen.getByRole('tabpanel')
    const select = await within(panel).findByRole('combobox', { name: '데이터셋' })
    await within(select).findByRole('option', { name: '매출' })
    fireEvent.change(select, { target: { value: 'sales' } })
    expect(binding()).toEqual({ datasetId: 'sales', slots: { category: ['region'], value: ['amount'] } })

    fireEvent.change(screen.getByRole('combobox', { name: '값에 컬럼 추가' }), { target: { value: 'cost' } })
    expect(binding()!.slots.value).toEqual(['amount', 'cost'])
    fireEvent.click(screen.getByRole('button', { name: '값에서 매출액 빼기' }))
    expect(binding()!.slots.value).toEqual(['cost'])

    fireEvent.change(screen.getByRole('combobox', { name: '집계' }), { target: { value: 'sum' } })
    fireEvent.click(screen.getByRole('button', { name: '+ 정렬 추가' }))
    const limit = screen.getByRole('spinbutton', { name: '행 수 제한' })
    fireEvent.change(limit, { target: { value: '5' } })
    fireEvent.blur(limit)
    expect(binding()).toMatchObject({ aggregation: 'sum', sort: [{ field: 'region', order: 'asc' }], limit: 5 })

    fireEvent.click(screen.getByRole('button', { name: '값에서 비용 빼기' }))
    expect(screen.getByRole('list', { name: '데이터 연결 문제' }).textContent).toContain('값: 최소 1개 필요')

    fireEvent.change(select, { target: { value: '' } })
    expect(binding()).toBeUndefined()
  })

  it('데이터를 쓰지 않는 위젯', () => {
    setup('text')
    expect(screen.getByText('이 위젯은 데이터를 쓰지 않습니다')).toBeTruthy()
  })
})
