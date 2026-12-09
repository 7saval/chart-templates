import { describe, expect, it } from 'vitest'
import { dashboardSpecSchema, type DashboardSpec, type WidgetSpec } from '../spec'
import {
  addFilter,
  addInteraction,
  addWidget,
  applyLayouts,
  createDashboard,
  duplicateWidget,
  EditError,
  findFreeSpot,
  LAYOUT_PRESETS,
  nextWidgetId,
  removeFilter,
  removeInteraction,
  removeWidgets,
  replaceWidget,
  updateFilter,
  updateWidget,
  widgetsUsingFilter,
} from './index'

const w = (id: string, x: number, y: number, ww = 4, h = 4, extra: Partial<WidgetSpec> = {}): WidgetSpec => ({
  id,
  type: 'chart',
  layout: { x, y, w: ww, h },
  options: {},
  ...extra,
})

function base(): DashboardSpec {
  let s = createDashboard({ id: 'd', title: 't' })
  s = addWidget(s, w('a', 0, 0))
  s = addWidget(s, w('b', 4, 0))
  s = addWidget(s, w('c', 8, 0))
  s = addInteraction(s, { id: 'i1', source: { widgetId: 'a', event: 'itemClick' }, action: { type: 'filter', targetWidgetIds: ['b', 'c'], field: 'region' } })
  s = addInteraction(s, { id: 'i2', source: { widgetId: 'b', event: 'itemClick' }, action: { type: 'highlight', targetWidgetIds: ['c'], field: 'p' } })
  return s
}

const valid = (s: DashboardSpec) => expect(dashboardSpecSchema.safeParse(s).success).toBe(true)

describe('위젯 연산', () => {
  it('addWidget: id 중복은 EditError, 입력 Spec은 불변', () => {
    const s = base()
    const before = structuredClone(s)
    expect(() => addWidget(s, w('a', 0, 4))).toThrow(EditError)
    addWidget(s, w('d', 0, 4))
    expect(s).toEqual(before)
  })

  it('nextWidgetId: 빈 번호', () => {
    expect(nextWidgetId(base())).toBe('w1')
    expect(nextWidgetId(addWidget(base(), w('w1', 0, 4)))).toBe('w2')
  })

  it('updateWidget: 병합·함수, id 변경 금지, 없는 위젯은 오류', () => {
    const s = updateWidget(base(), 'a', { title: '제목' })
    expect(s.slides[0].widgets[0].title).toBe('제목')
    const same = base()
    expect(updateWidget(same, 'a', (x) => x)).toBe(same)
    expect(() => updateWidget(base(), 'a', (x) => ({ ...x, id: 'z' }))).toThrow(EditError)
    expect(() => updateWidget(base(), 'nope', {})).toThrow(EditError)
  })

  it('removeWidgets: 소스면 인터랙션 삭제, 대상이면 대상에서 제외, 대상이 비면 삭제', () => {
    const s = removeWidgets(base(), ['c'])
    expect(s.interactions).toEqual([expect.objectContaining({ id: 'i1', action: expect.objectContaining({ targetWidgetIds: ['b'] }) })])
    expect(removeWidgets(base(), ['a']).interactions.map((i) => i.id)).toEqual(['i2'])
    valid(s)
    const same = base()
    expect(removeWidgets(same, ['nope'])).toBe(same)
  })

  it('duplicateWidget: 깊은 복사, 빈 자리에 배치, 인터랙션은 복제 안 함', () => {
    const s = duplicateWidget(updateWidget(base(), 'a', { options: { nested: { v: 1 } } }), 'a', 'a2')
    const copy = s.slides[0].widgets.find((x) => x.id === 'a2')!
    expect(copy.layout).toMatchObject({ x: 0, y: 4, w: 4, h: 4 })
    expect(copy.options).toEqual({ nested: { v: 1 } })
    expect(copy.options.nested).not.toBe(s.slides[0].widgets[0].options.nested)
    expect(s.interactions).toHaveLength(2)
    valid(s)
  })

  it('replaceWidget: 위치·크기를 이어받고, 옛 id를 가리키던 인터랙션 정리', () => {
    const s = replaceWidget(base(), 'c', w('n', 0, 0, 2, 2, { type: 'kpi' }))
    const n = s.slides[0].widgets[2]
    expect(n).toMatchObject({ id: 'n', type: 'kpi', layout: { x: 8, y: 0, w: 4, h: 4 } })
    expect(s.interactions.map((i) => [i.id, i.action.targetWidgetIds])).toEqual([['i1', ['b']]])
    valid(s)
  })
})

describe('배치', () => {
  it('findFreeSpot: 빈칸을 먼저 채운다', () => {
    let s = createDashboard({ id: 'd', title: 't' })
    expect(findFreeSpot(s, { w: 6, h: 4 })).toEqual({ x: 0, y: 0 })
    s = addWidget(s, w('a', 0, 0, 4, 4))
    s = addWidget(s, w('b', 8, 0, 4, 4))
    expect(findFreeSpot(s, { w: 4, h: 4 })).toEqual({ x: 4, y: 0 })
    expect(findFreeSpot(s, { w: 6, h: 2 })).toEqual({ x: 0, y: 4 })
    expect(findFreeSpot(s, { w: 20, h: 2 })).toEqual({ x: 0, y: 4 })
  })

  it('applyLayouts: 바뀐 위젯만, 같으면 원본 그대로', () => {
    const s = base()
    expect(applyLayouts(s, [{ id: 'a', x: 0, y: 0, w: 4, h: 4 }])).toBe(s)
    const moved = applyLayouts(s, [{ id: 'a', x: 0, y: 4, w: 6, h: 3 }])
    expect(moved.slides[0].widgets[0].layout).toEqual({ x: 0, y: 4, w: 6, h: 3 })
    expect(moved.slides[0].widgets[1]).toBe(s.slides[0].widgets[1])
  })
})

describe('필터·인터랙션', () => {
  const withFilter = () => {
    let s = addFilter(base(), { id: 'f', name: '지역', operator: 'in', values: [], targets: [{ datasetId: 'sales', field: 'region' }] })
    s = addWidget(s, w('fw', 0, 4, 3, 1, { type: 'filter', options: { filterId: 'f', control: 'multiCombo' } }))
    return s
  }

  it('addFilter 중복 오류, updateFilter 병합', () => {
    const s = withFilter()
    expect(() => addFilter(s, s.filters[0])).toThrow(EditError)
    expect(updateFilter(s, 'f', { name: '권역' }).filters[0]).toMatchObject({ name: '권역', operator: 'in' })
    valid(s)
  })

  it('removeFilter: 그 필터를 쓰는 필터 위젯도 지운다', () => {
    const s = withFilter()
    expect(widgetsUsingFilter(s, 'f')).toEqual(['fw'])
    const r = removeFilter(s, 'f')
    expect(r.filters).toEqual([])
    expect(r.slides[0].widgets.map((x) => x.id)).toEqual(['a', 'b', 'c'])
    valid(r)
  })

  it('addInteraction: 없는 위젯을 가리키면 오류, removeInteraction', () => {
    expect(() =>
      addInteraction(base(), { id: 'x', source: { widgetId: 'zz', event: 'itemClick' }, action: { type: 'filter', targetWidgetIds: ['a'], field: 'f' } }),
    ).toThrow(EditError)
    expect(removeInteraction(base(), 'i1').interactions.map((i) => i.id)).toEqual(['i2'])
  })
})

describe('레이아웃 프리셋', () => {
  it('8종, 모든 칸이 12열 안에 겹치지 않게 들어간다', () => {
    expect(LAYOUT_PRESETS).toHaveLength(8)
    for (const p of LAYOUT_PRESETS) {
      for (const c of p.cells) expect(c.x + c.w, p.id).toBeLessThanOrEqual(12)
      // 줄마다 폭 합 = 12
      for (const y of new Set(p.cells.map((c) => c.y))) {
        expect(p.cells.filter((c) => c.y === y).reduce((a, c) => a + c.w, 0), p.id).toBe(12)
      }
    }
  })

  it('createDashboard: 프리셋 칸마다 빈 위젯, 유효한 Spec', () => {
    const s = createDashboard({ id: 'd', title: '새 대시보드', presetId: '3-2' })
    expect(s.slides[0].widgets.map((x) => [x.type, x.layout.x, x.layout.w])).toEqual([
      ['empty', 0, 4],
      ['empty', 4, 4],
      ['empty', 8, 4],
      ['empty', 0, 6],
      ['empty', 6, 6],
    ])
    valid(s)
    expect(() => createDashboard({ id: 'd', title: 't', presetId: 'nope' })).toThrow()
  })
})
