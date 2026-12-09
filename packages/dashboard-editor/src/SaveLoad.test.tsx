import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { addWidget, createDashboard, type DashboardSpec, type SlotDef, type StorageAdapter } from '@dashboard/core'
import { createMemoryDatasetAdapter, createMemoryStorageAdapter } from '@dashboard/mocks'
import { createWidgetRegistry, DashboardProvider, defineWidget } from '@dashboard/react'
import { DashboardEditor, SavedDashboards } from './index'

afterEach(cleanup)

const SLOTS: SlotDef[] = [{ name: 'category', label: '항목', role: 'dimension', accept: ['string'], min: 1, max: 1 }]
const registry = createWidgetRegistry([defineWidget({ type: 'chart', label: '차트', component: () => null, slotsFor: () => SLOTS })])
const dataset = createMemoryDatasetAdapter([
  { meta: { id: 'sales', name: '매출', type: 'table', columns: [{ name: 'region', label: '지역', dataType: 'string', role: 'dimension' }] }, rows: [] },
])

function draft(): DashboardSpec {
  let s = createDashboard({ id: 'd1', title: '초안' })
  s = addWidget(s, { id: 'a', type: 'chart', title: '지역별', layout: { x: 0, y: 0, w: 4, h: 4 }, options: {} })
  return s
}

describe('저장', () => {
  it('점검 오류가 있으면 막고, 문제를 누르면 위젯·탭으로 이동, 고치면 storage에 저장', async () => {
    const storage = createMemoryStorageAdapter()
    const save = vi.spyOn(storage, 'save')
    const onSaved = vi.fn()
    render(
      <DashboardProvider adapters={{ dataset, storage }} widgets={registry}>
        <DashboardEditor initialSpec={draft()} templates={[]} onSaved={onSaved} />
      </DashboardProvider>,
    )
    fireEvent.change(screen.getByLabelText('대시보드 제목'), { target: { value: '영업' } })
    fireEvent.blur(screen.getByLabelText('대시보드 제목'))
    expect(screen.getByRole('button', { name: '문제 1' })).toBeTruthy()
    expect(document.querySelector('.dbd-editor-shield')!.getAttribute('data-issue')).toBe('error')

    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', '저장할 수 없습니다: 문제 1개를 먼저 고치세요')
    expect(save).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()

    const panel = screen.getByRole('region', { name: '문제 목록' })
    fireEvent.click(within(panel).getByRole('button', { name: '지역별: 데이터를 연결하세요' }))
    expect(screen.getByRole('tab', { name: '데이터', selected: true })).toBeTruthy()
    const select = screen.getByRole('combobox', { name: '데이터셋' })
    await within(select).findByRole('option', { name: '매출' })
    fireEvent.change(select, { target: { value: 'sales' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(within(panel).getByText('문제가 없습니다')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('저장됨'))
    expect(save).toHaveBeenCalledTimes(1)
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onSaved.mock.calls[0][0]).toMatchObject({ id: 'd1', title: '영업' })
    expect(await storage.load('d1')).toMatchObject({ title: '영업', slides: [{ widgets: [{ binding: { datasetId: 'sales' } }] }] })
  })
})

describe('불러오기', () => {
  it('목록에서 고르면 loadSpec으로 검증해 연다. 잘못된 Spec은 이유를 보여준다', async () => {
    const good = draft()
    const broken = { ...createDashboard({ id: 'bad', title: '망가짐' }), slides: [] }
    const raw = new Map<string, unknown>([
      ['d1', good],
      ['bad', broken],
    ])
    const storage: StorageAdapter = {
      load: async (id) => structuredClone(raw.get(id)),
      save: async () => {},
      list: async () => [...raw.values()].map((d) => ({ id: (d as DashboardSpec).id, title: (d as DashboardSpec).title })),
    }
    const onOpen = vi.fn()
    render(
      <DashboardProvider adapters={{ dataset, storage }} widgets={registry}>
        <SavedDashboards onOpen={onOpen} />
      </DashboardProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: /망가짐/ }))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain("'망가짐'을(를) 열 수 없습니다: Spec 검증 실패")
    expect(alert.textContent).toContain('slides: 최소 1개 필요합니다')
    fireEvent.click(screen.getByRole('button', { name: /초안/ }))
    await waitFor(() => expect(onOpen).toHaveBeenCalledWith(good))
    // remove를 구현하지 않은 저장소면 삭제 버튼이 없다
    expect(screen.queryByRole('button', { name: '초안 삭제' })).toBeNull()
  })

  it('삭제: 한 번 더 확인한 뒤 지우고 목록을 다시 읽는다. 실패하면 이유를 보여준다', async () => {
    const storage = createMemoryStorageAdapter([draft(), { ...draft(), id: 'd2', title: '두 번째' }])
    const onRemoved = vi.fn()
    render(
      <DashboardProvider adapters={{ dataset, storage }} widgets={registry}>
        <SavedDashboards onOpen={() => {}} onRemoved={onRemoved} />
      </DashboardProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: '초안 삭제' }))
    const confirm = screen.getByRole('group', { name: '초안 삭제 확인' })
    fireEvent.click(within(confirm).getByRole('button', { name: '취소' }))
    expect(await storage.list!()).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: '초안 삭제' }))
    fireEvent.click(within(screen.getByRole('group', { name: '초안 삭제 확인' })).getByRole('button', { name: '삭제' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /초안/ })).toBeNull())
    expect(onRemoved).toHaveBeenCalledWith('d1')
    expect((await storage.list!()).map((d) => d.id)).toEqual(['d2'])

    // 다른 곳에서 이미 지워진 경우: 실패 이유를 보여주고 목록을 새로 읽는다
    await storage.remove!('d2')
    fireEvent.click(screen.getByRole('button', { name: '두 번째 삭제' }))
    fireEvent.click(within(screen.getByRole('group', { name: '두 번째 삭제 확인' })).getByRole('button', { name: '삭제' }))
    expect((await screen.findByRole('alert')).textContent).toBe("'두 번째'을(를) 삭제하지 못했습니다: 대시보드 없음: d2")
    expect(await screen.findByText('저장된 대시보드가 없습니다')).toBeTruthy()
  })

  it('storage가 없으면 그리지 않는다', () => {
    const { container } = render(
      <DashboardProvider adapters={{ dataset }} widgets={registry}>
        <SavedDashboards onOpen={() => {}} />
      </DashboardProvider>,
    )
    expect(container.innerHTML).toBe('')
  })
})
