import { describe, expect, it } from 'vitest'
import {
  applyWidgetEvent,
  buildQueryRequest,
  createRuntimeState,
  getHighlights,
  getSourceSelections,
  resetFilter,
  setFilterValue,
  stableStringify,
} from './index'
import { validDashboard } from '../test/fixtures'
import type { DashboardSpec } from '../spec'

// fixture: w1(chart, sales) → itemClick → w2(grid, sales) filter on month. 필터 region(in) → sales.region
const spec = validDashboard()

describe('buildQueryRequest', () => {
  it('바인딩이 없는 위젯은 null', () => {
    expect(buildQueryRequest(spec, 'w3', createRuntimeState())).toBeNull()
  })

  it('없는 위젯도 null', () => {
    expect(buildQueryRequest(spec, 'nope', createRuntimeState())).toBeNull()
  })

  it('바인딩을 그대로 옮기고, 빈 필터는 적용하지 않는다', () => {
    const req = buildQueryRequest(spec, 'w1', createRuntimeState())
    expect(req).toEqual({
      datasetId: 'sales',
      params: {},
      filters: [],
      slots: { xField: ['month'], yField: ['amount'] },
      aggregation: 'sum',
    })
  })

  it('런타임 필터 값이 Spec 기본값을 덮어쓴다', () => {
    const state = setFilterValue(createRuntimeState(), 'region', ['서울', '부산'])
    const req = buildQueryRequest(spec, 'w1', state)!
    expect(req.filters).toHaveLength(1)
    expect(req.filters[0]).toMatchObject({ operator: 'in', values: ['서울', '부산'], targets: [{ field: 'region' }] })
  })

  it('resetFilter 후에는 Spec 기본값으로 돌아간다', () => {
    const s = withSpec((d) => (d.filters[0].values = ['대구']))
    const state = resetFilter(setFilterValue(createRuntimeState(), 'region', ['서울']), 'region')
    expect(buildQueryRequest(s, 'w1', state)!.filters[0].values).toEqual(['대구'])
  })

  it('다른 데이터셋을 대상으로 하는 필터는 무시한다', () => {
    const s = withSpec((d) => (d.filters[0].targets = [{ datasetId: 'other', field: 'region' }]))
    const state = setFilterValue(createRuntimeState(), 'region', ['서울'])
    expect(buildQueryRequest(s, 'w1', state)!.filters).toEqual([])
  })

  it('target이 여러 개면 이 위젯 데이터셋 target만 남긴다', () => {
    const s = withSpec((d) =>
      d.filters[0].targets.push({ datasetId: 'other', field: 'area' }),
    )
    const state = setFilterValue(createRuntimeState(), 'region', ['서울'])
    expect(buildQueryRequest(s, 'w1', state)!.filters[0].targets).toEqual([{ datasetId: 'sales', field: 'region' }])
  })

  it('asParam 필터는 params로 들어간다(in은 배열, eq는 단일 값)', () => {
    const s = withSpec((d) => {
      d.filters[0].targets = [{ datasetId: 'sales', field: 'regions', asParam: true }]
      d.filters.push({ id: 'year', name: '연도', operator: 'eq', values: [2026], targets: [{ datasetId: 'sales', field: 'year', asParam: true }] })
    })
    const state = setFilterValue(createRuntimeState(), 'region', ['서울'])
    const req = buildQueryRequest(s, 'w1', state)!
    expect(req.params).toEqual({ regions: ['서울'], year: 2026 })
    expect(req.filters).toEqual([])
  })

  it('params 우선순위: Spec.params < 런타임 params < asParam 필터', () => {
    const s = withSpec((d) => {
      d.params = { orgId: 'spec', year: 2000 }
      d.filters.push({ id: 'year', name: '연도', operator: 'eq', values: [2026], targets: [{ datasetId: 'sales', field: 'year', asParam: true }] })
    })
    const req = buildQueryRequest(s, 'w1', createRuntimeState({ params: { orgId: 'host', year: 1999 } }))!
    expect(req.params).toEqual({ orgId: 'host', year: 2026 })
  })

  it('between은 값이 정확히 2개일 때만 적용한다', () => {
    const s = withSpec((d) => {
      d.filters[0].operator = 'between'
    })
    expect(buildQueryRequest(s, 'w1', setFilterValue(createRuntimeState(), 'region', [1]))!.filters).toEqual([])
    expect(buildQueryRequest(s, 'w1', setFilterValue(createRuntimeState(), 'region', [1, 9]))!.filters).toHaveLength(1)
  })

  it('필터 위젯은 자기 필터를 적용하지 않고, 다른 필터는 적용한다', () => {
    const s = withSpec((d) => {
      d.filters.push({ id: 'product', name: '상품', operator: 'eq', values: [], targets: [{ datasetId: 'sales', field: 'product' }] })
      // 지역 필터 위젯이 선택지를 데이터셋에서 읽는다
      d.slides[0].widgets[2].binding = { datasetId: 'sales', slots: { category: ['region'] }, aggregation: 'count' }
    })
    let state = setFilterValue(createRuntimeState(), 'region', ['서울'])
    state = setFilterValue(state, 'product', ['노트북'])
    const req = buildQueryRequest(s, 'w3', state)!
    expect(req.filters.map((f) => f.id)).toEqual(['product'])
    // 일반 위젯에는 둘 다 걸린다
    expect(buildQueryRequest(s, 'w1', state)!.filters.map((f) => f.id)).toEqual(['region', 'product'])
  })

  it('인터랙션 선택은 target 위젯에만 필터로 걸린다(소스는 영향 없음)', () => {
    const state = applyWidgetEvent(spec, createRuntimeState(), { widgetId: 'w1', event: 'itemClick', datum: { month: '2026-03', amount: 10 } })
    expect(buildQueryRequest(spec, 'w1', state)!.filters).toEqual([])
    expect(buildQueryRequest(spec, 'w2', state)!.filters).toEqual([
      { id: 'interaction:i1', name: 'i1', operator: 'eq', values: ['2026-03'], targets: [{ datasetId: 'sales', field: 'month' }] },
    ])
  })
})

describe('applyWidgetEvent', () => {
  const click = (month: unknown) => ({ widgetId: 'w1', event: 'itemClick' as const, datum: { month } })

  it('같은 값을 다시 클릭하면 선택 해제(토글)', () => {
    const s1 = applyWidgetEvent(spec, createRuntimeState(), click('1월'))
    expect(s1.selections).toEqual({ i1: ['1월'] })
    const s2 = applyWidgetEvent(spec, s1, click('1월'))
    expect(s2.selections).toEqual({})
  })

  it('다른 값을 클릭하면 교체', () => {
    const s = applyWidgetEvent(spec, applyWidgetEvent(spec, createRuntimeState(), click('1월')), click('2월'))
    expect(s.selections).toEqual({ i1: ['2월'] })
  })

  it('연결된 인터랙션이 없으면 같은 객체를 돌려준다', () => {
    const state = createRuntimeState()
    expect(applyWidgetEvent(spec, state, { widgetId: 'w2', event: 'rowClick', datum: {} })).toBe(state)
  })

  it('이벤트 종류가 다르면 무시한다', () => {
    const state = createRuntimeState()
    expect(applyWidgetEvent(spec, state, { widgetId: 'w1', event: 'select', datum: { month: 1 } })).toBe(state)
  })

  it('sourceField가 있으면 그 필드에서 값을 꺼낸다', () => {
    const s = withSpec((d) => (d.interactions[0].action.sourceField = 'label'))
    const state = applyWidgetEvent(s, createRuntimeState(), { widgetId: 'w1', event: 'itemClick', datum: { label: 'A', month: 'B' } })
    expect(state.selections).toEqual({ i1: ['A'] })
  })

  it('datum에 필드가 없으면 선택하지 않는다', () => {
    const state = applyWidgetEvent(spec, createRuntimeState(), { widgetId: 'w1', event: 'itemClick', datum: { other: 1 } })
    expect(state.selections).toEqual({})
  })

  it('필터를 바꾸거나 초기화하면 클릭 선택은 해제된다', () => {
    const selected = applyWidgetEvent(spec, createRuntimeState(), click('1월'))
    expect(setFilterValue(selected, 'region', ['서울']).selections).toEqual({})
    expect(resetFilter(selected, 'region').selections).toEqual({})
  })

  it('원본 state를 변경하지 않는다', () => {
    const state = createRuntimeState()
    applyWidgetEvent(spec, state, click('1월'))
    expect(state.selections).toEqual({})
  })
})

describe('getHighlights', () => {
  it('highlight 인터랙션 선택 값을 돌려주고, 쿼리에는 반영하지 않는다', () => {
    const s = withSpec((d) => (d.interactions[0].action.type = 'highlight'))
    const state = applyWidgetEvent(s, createRuntimeState(), { widgetId: 'w1', event: 'itemClick', datum: { month: '3월' } })
    expect(getHighlights(s, 'w2', state)).toEqual([{ field: 'month', values: ['3월'] }])
    expect(buildQueryRequest(s, 'w2', state)!.filters).toEqual([])
  })
})

describe('getSourceSelections', () => {
  it('소스 위젯에 자기 선택 값을 돌려준다(sourceField 우선)', () => {
    const s = withSpec((d) => (d.interactions[0].action.sourceField = 'label'))
    const state = applyWidgetEvent(s, createRuntimeState(), { widgetId: 'w1', event: 'itemClick', datum: { label: 'A' } })
    expect(getSourceSelections(s, 'w1', state)).toEqual([{ field: 'label', values: ['A'] }])
    expect(getSourceSelections(s, 'w2', state)).toEqual([])
  })
})

describe('stableStringify', () => {
  it('키 순서와 무관하게 같은 문자열', () => {
    expect(stableStringify({ b: 1, a: { d: [1, { y: 2, x: 1 }], c: null } })).toBe(
      stableStringify({ a: { c: null, d: [1, { x: 1, y: 2 }] }, b: 1 }),
    )
  })

  it('undefined 속성은 생략', () => {
    expect(stableStringify({ a: 1, b: undefined })).toBe('{"a":1}')
  })
})

function withSpec(mutate: (d: DashboardSpec) => void): DashboardSpec {
  const d = validDashboard()
  mutate(d)
  return d
}
