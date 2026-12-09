import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { addWidget, createDashboard, type DashboardSpec, type WidgetTemplate } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { createWidgetRegistry, DashboardProvider, defineWidget, type WidgetProps } from '@dashboard/react'
import { DashboardEditor, type DashboardEditorHandle } from './index'

afterEach(cleanup)

function Text({ widget }: WidgetProps<{ text: string }>) {
  return <p>{widget.options.text}</p>
}
const registry = createWidgetRegistry([
  defineWidget({ type: 'text', label: '텍스트', component: Text }),
  defineWidget({ type: 'empty', label: '빈 위젯', component: () => null }),
  defineWidget({ type: 'filter', label: '필터', component: () => null }),
])

const tpl = (id: string, label: string, widgetType: string, options: Record<string, unknown>, group: WidgetTemplate['group'] = 'etc'): WidgetTemplate => ({
  id,
  widgetType,
  group,
  label,
  thumbnail: '<svg></svg>',
  slots: [],
  defaults: { options, size: { w: 4, h: 2 } },
})
const templates = [tpl('etc.body', '본문 텍스트', 'text', { text: '새 글' }), tpl('filter.multiCombo', '다중 선택', 'filter', { control: 'multiCombo' }, 'filter')]

function setup(spec: DashboardSpec = createDashboard({ id: 'd', title: '테스트' }), onSave = vi.fn()) {
  const ref = { current: null as DashboardEditorHandle | null }
  render(
    <DashboardProvider adapters={{ dataset: createMemoryDatasetAdapter([]) }} widgets={registry}>
      <DashboardEditor initialSpec={spec} templates={templates} onSave={onSave} ref={(h) => void (ref.current = h)} />
    </DashboardProvider>,
  )
  return { ref, onSave }
}
const items = () => document.querySelectorAll('.dbd-editor-item')
const status = () => screen.getByRole('status').textContent

describe('DashboardEditor', () => {
  it('템플릿 클릭 → 위젯 추가·선택, 실행취소·다시실행', () => {
    const { ref } = setup()
    fireEvent.click(screen.getByRole('button', { name: /본문 텍스트/ }))
    expect(items()).toHaveLength(1)
    expect(screen.getByText('새 글')).toBeTruthy()
    expect(within(screen.getByRole('complementary', { name: '속성' })).getByText('w1')).toBeTruthy()
    expect(status()).toBe('저장되지 않은 변경')
    fireEvent.click(screen.getByRole('button', { name: '실행취소' }))
    expect(items()).toHaveLength(0)
    expect(status()).toBe('저장됨')
    fireEvent.click(screen.getByRole('button', { name: '다시실행' }))
    expect(ref.current!.getSpec().slides[0].widgets).toHaveLength(1)
  })

  it('필터 템플릿은 필터(FilterSpec)를 같이 만든다', () => {
    const { ref } = setup()
    fireEvent.click(screen.getByRole('button', { name: /다중 선택/ }))
    const spec = ref.current!.getSpec()
    expect(spec.filters).toEqual([{ id: 'f1', name: '다중 선택', operator: 'in', values: [], targets: [] }])
    expect(spec.slides[0].widgets[0].options).toEqual({ control: 'multiCombo', filterId: 'f1' })
  })

  it('빈 위젯을 선택하고 템플릿을 고르면 그 자리를 교체', () => {
    const { ref } = setup(createDashboard({ id: 'd', title: 't', presetId: '2-2' }))
    expect(screen.getAllByText(/빈 칸/)).toHaveLength(4)
    fireEvent.click(screen.getAllByRole('button', { name: '빈 위젯 선택' })[1])
    fireEvent.click(screen.getByRole('button', { name: /본문 텍스트/ }))
    const ws = ref.current!.getSpec().slides[0].widgets
    expect(ws).toHaveLength(4)
    expect(ws[1]).toMatchObject({ type: 'text', layout: { x: 6, y: 0, w: 6, h: 8 } })
  })

  it('키보드: Delete 삭제, Ctrl+D 복제, Ctrl+Z 실행취소, 입력 중에는 무시', () => {
    let spec = createDashboard({ id: 'd', title: 't' })
    spec = addWidget(spec, { id: 'a', type: 'text', layout: { x: 0, y: 0, w: 4, h: 2 }, options: { text: 'A' } })
    const { ref } = setup(spec)
    const shield = screen.getByRole('button', { name: '텍스트 선택' })
    fireEvent.click(shield)
    fireEvent.keyDown(shield, { key: 'd', ctrlKey: true })
    expect(items()).toHaveLength(2)
    fireEvent.keyDown(shield, { key: 'Delete' })
    expect(ref.current!.getSpec().slides[0].widgets.map((w) => w.id)).toEqual(['w1'])
    fireEvent.keyDown(screen.getByLabelText('대시보드 제목'), { key: 'z', ctrlKey: true })
    expect(items()).toHaveLength(1)
    fireEvent.keyDown(document.querySelector('.dbd-editor')!, { key: 'z', ctrlKey: true })
    expect(items()).toHaveLength(2)
  })

  it('제목은 확정할 때 한 번만 기록', () => {
    const { ref } = setup()
    const input = screen.getByLabelText('대시보드 제목')
    fireEvent.change(input, { target: { value: '새' } })
    fireEvent.change(input, { target: { value: '새 제목' } })
    expect(ref.current!.getSpec().title).toBe('테스트')
    fireEvent.blur(input)
    expect(ref.current!.getSpec().title).toBe('새 제목')
    fireEvent.click(screen.getByRole('button', { name: '실행취소' }))
    expect(ref.current!.getSpec().title).toBe('테스트')
  })

  it('저장: onSave 호출 후 저장됨, 실패하면 오류 표시', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('권한 없음')).mockResolvedValue(undefined)
    setup(undefined, onSave)
    fireEvent.click(screen.getByRole('button', { name: /본문 텍스트/ }))
    fireEvent.click(screen.getByRole('button', { name: '저장' }))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', '저장하지 못했습니다: 권한 없음')
    expect(status()).toBe('저장되지 않은 변경')
    fireEvent.keyDown(document.querySelector('.dbd-editor')!, { key: 's', ctrlKey: true })
    await waitFor(() => expect(status()).toBe('저장됨'))
    expect(onSave).toHaveBeenCalledTimes(2)
    expect(onSave.mock.calls[1][0].slides[0].widgets).toHaveLength(1)
  })

  it('미리보기: 뷰어로 그리고 편집 UI는 숨긴다', () => {
    let spec = createDashboard({ id: 'd', title: 't' })
    spec = addWidget(spec, { id: 'a', type: 'text', layout: { x: 0, y: 0, w: 4, h: 2 }, options: { text: 'A' } })
    setup(spec)
    fireEvent.click(screen.getByRole('radio', { name: '미리보기' }))
    expect(document.querySelector('.dbd-editor-canvas')).toBeNull()
    expect(screen.getByText('A')).toBeTruthy()
  })
})

describe('DashboardStart', () => {
  it('레이아웃을 고르면 칸마다 빈 위젯이 있는 Spec으로 시작', async () => {
    const { DashboardStart } = await import('./index')
    const onCreate = vi.fn()
    render(<DashboardStart createId={() => 'new'} onCreate={onCreate} />)
    fireEvent.change(screen.getByLabelText('제목'), { target: { value: '영업 현황' } })
    fireEvent.click(screen.getByRole('button', { name: '위 1 · 아래 3' }))
    const spec = onCreate.mock.calls[0][0] as DashboardSpec
    expect(spec).toMatchObject({ id: 'new', title: '영업 현황' })
    expect(spec.slides[0].widgets.map((w) => w.type)).toEqual(['empty', 'empty', 'empty', 'empty'])
    fireEvent.click(screen.getByRole('button', { name: '빈 대시보드' }))
    expect((onCreate.mock.calls[1][0] as DashboardSpec).slides[0].widgets).toEqual([])
  })
})
