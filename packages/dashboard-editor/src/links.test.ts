import { describe, expect, it } from 'vitest'
import { addFilter, addWidget, createDashboard, type DashboardSpec, type DatasetMeta, type WidgetSpec } from '@dashboard/core'
import {
  datasetUsage,
  filterIssues,
  interactionIssues,
  newInteraction,
  relinkFilterWidget,
  setFilterTarget,
  setInteractionFields,
  suggestFilterField,
  syncFilterOperators,
  widgetsAffectedByFilter,
} from './links'

const L = { x: 0, y: 0, w: 4, h: 4 }
const chart = (id: string, datasetId: string, slots: Record<string, string[]>): WidgetSpec => ({ id, type: 'chart', layout: L, binding: { datasetId, slots }, options: {} })
const sales: DatasetMeta = {
  id: 'sales',
  name: '매출',
  type: 'table',
  columns: [
    { name: 'month', label: '월', dataType: 'date', role: 'dimension' },
    { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
    { name: 'amount', label: '매출액', dataType: 'number', role: 'measure' },
  ],
}

function base(): DashboardSpec {
  let s = createDashboard({ id: 'd', title: 't' })
  s = addFilter(s, { id: 'f1', name: '지역', operator: 'in', values: ['서울'], targets: [{ datasetId: 'sales', field: 'region' }] })
  s = addWidget(s, { id: 'fw', type: 'filter', layout: L, options: { filterId: 'f1', control: 'multiCombo' } })
  s = addWidget(s, chart('a', 'sales', { category: ['region'], value: ['amount'] }))
  s = addWidget(s, chart('b', 'sales', { category: ['month'], value: ['amount'] }))
  s = addWidget(s, chart('c', 'servers', { category: ['host'] }))
  return s
}

describe('필터 편집', () => {
  it('입력 방식이 바뀌면 연산자를 맞추고 값을 비운다', () => {
    let s = base()
    expect(syncFilterOperators(s)).toBe(s)
    s = { ...s, slides: [{ ...s.slides[0], widgets: s.slides[0].widgets.map((w) => (w.id === 'fw' ? { ...w, options: { ...w.options, control: 'dateRange' } } : w)) }] }
    expect(syncFilterOperators(s).filters[0]).toMatchObject({ operator: 'between', values: [] })
  })

  it('새 필터로 바꾸면 대상 복사, 쓰지 않게 된 이전 필터는 지운다', () => {
    const s = relinkFilterWidget(base(), 'fw', null, '지역 복사')
    expect(s.filters).toEqual([{ id: 'f2', name: '지역 복사', operator: 'in', values: [], targets: [{ datasetId: 'sales', field: 'region' }] }])
    expect(s.slides[0].widgets[0].options.filterId).toBe('f2')
    // 다시 같은 필터 고르기는 그대로
    expect(relinkFilterWidget(s, 'fw', 'f2')).toBe(s)
  })

  it('기존 필터에 연결: 다른 위젯이 쓰는 이전 필터는 남긴다', () => {
    let s = addFilter(base(), { id: 'f9', name: '기간', operator: 'between', values: [], targets: [{ datasetId: 'sales', field: 'month' }] })
    s = addWidget(s, { id: 'fw2', type: 'filter', layout: L, options: { filterId: 'f1', control: 'combo' } })
    s = relinkFilterWidget(s, 'fw', 'f9')
    expect(s.filters.map((f) => f.id)).toEqual(['f1', 'f9'])
  })

  it('대상 켜기·컬럼 바꾸기·파라미터·끄기', () => {
    let s = base()
    s = setFilterTarget(s, 'f1', 'servers', { field: 'host' })
    s = setFilterTarget(s, 'f1', 'servers', { asParam: true })
    expect(s.filters[0].targets[1]).toEqual({ datasetId: 'servers', field: 'host', asParam: true })
    s = setFilterTarget(s, 'f1', 'servers', { asParam: false })
    expect(s.filters[0].targets[1]).toEqual({ datasetId: 'servers', field: 'host' })
    s = setFilterTarget(s, 'f1', 'sales', null)
    expect(s.filters[0].targets).toEqual([{ datasetId: 'servers', field: 'host' }])
    expect(setFilterTarget(s, 'f1', 'nope', null)).toBe(s)
  })

  it('데이터셋 사용처·적용 위젯·컬럼 추천·문제', () => {
    const s = base()
    expect([...datasetUsage(s, 'fw')]).toEqual([
      ['sales', ['a', 'b']],
      ['servers', ['c']],
    ])
    expect(widgetsAffectedByFilter(s, s.filters[0]).map((w) => w.id)).toEqual(['a', 'b'])
    expect(suggestFilterField(sales, { name: 'region' })).toBe('region')
    expect(suggestFilterField(sales, { name: 'zz', dataType: 'date' })).toBe('month')
    expect(suggestFilterField(sales, {})).toBe('month')
    expect(filterIssues({ ...s.filters[0], targets: [] }, undefined)).toEqual(['적용할 데이터셋을 하나 이상 고르세요'])
    expect(filterIssues({ ...s.filters[0], targets: [{ datasetId: 'sales', field: 'x' }, { datasetId: 'q', field: 'y' }] }, [sales])).toEqual([
      '매출: 없는 컬럼 x',
      '없는 데이터셋: q',
    ])
  })
})

describe('연동 편집', () => {
  it('새 연동: 같은 데이터셋 위젯을 대상으로, category 컬럼을 보낸다', () => {
    expect(newInteraction(base(), 'a', 'itemClick')).toEqual({
      id: 'i1',
      source: { widgetId: 'a', event: 'itemClick' },
      action: { type: 'filter', targetWidgetIds: ['b'], field: 'region' },
    })
  })

  it('필드: 대상이 소스와 같으면 sourceField 생략', () => {
    const it0 = newInteraction(base(), 'a', 'itemClick')
    expect(setInteractionFields(it0, 'region', 'area')).toMatchObject({ field: 'area', sourceField: 'region' })
    expect(setInteractionFields(it0, 'region', '')).toEqual({ ...it0.action, field: 'region' })
    expect(setInteractionFields(it0, 'region', 'region')).not.toHaveProperty('sourceField')
  })

  it('문제: 대상 없음, 소스에 없는 컬럼, 대상 데이터셋에 없는 컬럼', () => {
    const s = base()
    const it0 = newInteraction(s, 'a', 'itemClick')
    expect(interactionIssues(s, it0, [sales])).toEqual([])
    expect(interactionIssues(s, { ...it0, action: { ...it0.action, targetWidgetIds: [], field: 'month' } }, [sales])).toEqual([
      '대상 위젯을 하나 이상 고르세요',
      '소스 위젯 데이터에 month 컬럼이 없습니다',
    ])
    expect(interactionIssues(s, { ...it0, action: { ...it0.action, field: 'zone', sourceField: 'region' } }, [sales])).toEqual([
      'chart b: 데이터셋에 zone 컬럼이 없습니다',
    ])
  })
})
