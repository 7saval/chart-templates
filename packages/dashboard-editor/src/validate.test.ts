import { describe, expect, it } from 'vitest'
import { addFilter, addInteraction, addWidget, createDashboard, type DatasetMeta, type SlotDef } from '@dashboard/core'
import { createWidgetRegistry, defineWidget } from '@dashboard/react'
import { countErrors, validateDashboard } from './validate'

const SLOTS: SlotDef[] = [{ name: 'category', label: '항목', role: 'dimension', accept: ['string'], min: 1, max: 1 }]
const kindSchema = {
  safeParse: (v: unknown) =>
    (v as { kind?: unknown }).kind === 'bar'
      ? { success: true }
      : { success: false, error: { issues: [{ code: 'invalid_value', values: ['bar'], path: ['kind'], message: 'x' }] } },
}
const registry = createWidgetRegistry([
  defineWidget({ type: 'chart', label: '차트', component: () => null, slotsFor: () => SLOTS, optionsSchema: kindSchema, events: ['itemClick'] }),
  defineWidget({ type: 'filter', label: '필터', component: () => null }),
  defineWidget({ type: 'empty', label: '빈 위젯', component: () => null }),
])
const sales: DatasetMeta = { id: 'sales', name: '매출', type: 'table', columns: [{ name: 'region', label: '지역', dataType: 'string', role: 'dimension' }] }
const L = { x: 0, y: 0, w: 4, h: 4 }

describe('validateDashboard', () => {
  it('빈 대시보드는 문제 없음', () => {
    expect(validateDashboard(createDashboard({ id: 'd', title: 't' }), registry, [sales])).toEqual([])
  })

  it('위젯·필터·연동 문제를 위젯·탭과 함께 알린다', () => {
    let s = createDashboard({ id: 'd', title: 't' })
    s = addFilter(s, { id: 'f1', name: '지역', operator: 'in', values: [], targets: [] })
    s = addFilter(s, { id: 'f2', name: '고아', operator: 'eq', values: [], targets: [{ datasetId: 'sales', field: 'region' }] })
    s = addWidget(s, { id: 'fw', type: 'filter', layout: L, options: { filterId: 'f1' } })
    s = addWidget(s, { id: 'a', type: 'chart', title: '차트A', layout: L, options: { kind: 'pie' } })
    s = addWidget(s, { id: 'b', type: 'chart', title: '차트B', layout: L, binding: { datasetId: 'sales', slots: { category: ['nope'] } }, options: { kind: 'bar' } })
    s = addWidget(s, { id: 'e', type: 'empty', layout: L, options: {} })
    s = addWidget(s, { id: 'x', type: 'mystery', layout: L, options: {} })
    s = addInteraction(s, { id: 'i1', source: { widgetId: 'b', event: 'itemClick' }, action: { type: 'filter', targetWidgetIds: [], field: 'region' } })
    const issues = validateDashboard(s, registry, [sales])
    expect(issues.map((i) => [i.level, i.message, i.widgetId ?? null, i.tab ?? null])).toEqual([
      ['error', "필터 fw: 필터 '지역' 적용할 데이터셋을 하나 이상 고르세요", 'fw', 'filter'],
      ['error', '차트A: 옵션 kind: 허용되지 않는 값입니다(가능: bar)', 'a', 'style'],
      ['error', '차트A: 데이터를 연결하세요', 'a', 'data'],
      ['error', '차트B: 항목: 데이터셋에 없는 컬럼 nope', 'b', 'data'],
      ['warning', '빈 위젯 e: 빈 칸입니다(뷰어에서는 비어 보입니다)', 'e', 'basic'],
      ['error', 'mystery x: 알 수 없는 위젯 종류(mystery)', 'x', 'basic'],
      ['warning', "필터 '고아': 이 필터를 쓰는 필터 위젯이 없습니다", null, null],
      ['error', '차트B 연동: 대상 위젯을 하나 이상 고르세요', 'b', 'link'],
      ['error', '차트B 연동: 소스 위젯 데이터에 region 컬럼이 없습니다', 'b', 'link'],
    ])
    expect(countErrors(issues)).toBe(7)
  })

  it('스키마 구조 문제도 한국어로(위젯 경로는 위젯에 붙인다)', () => {
    let s = createDashboard({ id: 'd', title: 't' })
    s = addWidget(s, { id: 'b', type: 'chart', title: '차트B', layout: { x: 0, y: 0, w: 0, h: 4 }, binding: { datasetId: 'sales', slots: { category: ['region'] } }, options: { kind: 'bar' } })
    expect(validateDashboard(s, registry, [sales]).map((i) => i.message)).toEqual(['차트B: layout.w: 1 이상이어야 합니다'])
  })
})
