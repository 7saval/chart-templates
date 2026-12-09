import { describe, expect, it } from 'vitest'
import type { ColumnMeta } from '../adapters'
import { instantiateTemplate, suggestSlotMapping, widgetSpecSchema, type WidgetTemplate } from './index'

const tpl: WidgetTemplate = {
  id: 'chart.column.basic',
  widgetType: 'chart',
  group: 'chart',
  label: '세로 막대',
  thumbnail: '<svg/>',
  slots: [
    { name: 'category', label: '항목', role: 'dimension', accept: ['string', 'date'], min: 1, max: 1 },
    { name: 'value', label: '값', role: 'measure', accept: ['number'], min: 1, max: 5 },
    { name: 'series', label: '시리즈', role: 'dimension', accept: ['string'], min: 0, max: 1 },
  ],
  defaults: { options: { kind: 'column', labels: { show: true } }, aggregation: 'sum', size: { w: 6, h: 7 } },
}

const cols: ColumnMeta[] = [
  { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
  { name: 'qty', label: '수량', dataType: 'number', role: 'measure' },
  { name: 'amount', label: '금액', dataType: 'number', role: 'measure' },
]

describe('instantiateTemplate', () => {
  it('defaults를 펼친 유효한 WidgetSpec', () => {
    const w = instantiateTemplate(tpl, { id: 'w1', position: { x: 0, y: 2 }, title: '지역별', datasetId: 'sales', slots: { category: ['region'], value: ['amount'] } })
    expect(widgetSpecSchema.safeParse(w).success).toBe(true)
    expect(w).toMatchObject({
      type: 'chart',
      templateId: 'chart.column.basic',
      layout: { x: 0, y: 2, w: 6, h: 7 },
      chrome: 'titlebar',
      binding: { datasetId: 'sales', aggregation: 'sum' },
    })
  })

  it('옵션은 복사본이다(템플릿을 바꿔도 위젯은 그대로), 덮어쓰기 가능', () => {
    const w = instantiateTemplate(tpl, { id: 'w1', position: { x: 0, y: 0 }, options: { variant: 'stacked' } })
    ;(tpl.defaults.options.labels as { show: boolean }).show = false
    expect(w.options).toEqual({ kind: 'column', labels: { show: true }, variant: 'stacked' })
    expect(w.binding).toBeUndefined()
  })
})

describe('suggestSlotMapping', () => {
  it('필수 슬롯만 역할·타입이 맞는 컬럼으로 채운다', () => {
    expect(suggestSlotMapping(tpl.slots, cols)).toEqual({ category: ['region'], value: ['qty'] })
  })
  it('측정값이 모자라면 다시 쓴다', () => {
    const m = (name: string) => ({ name, label: name, role: 'measure' as const, accept: ['number' as const], min: 1, max: 1 })
    expect(suggestSlotMapping([m('x'), m('y'), m('size')], cols)).toEqual({ x: ['qty'], y: ['amount'], size: ['qty'] })
  })
  it("role 'any'는 차원·측정값 모두", () => {
    expect(suggestSlotMapping([{ name: 'columns', label: '컬럼', role: 'any', accept: ['string', 'number'], min: 3, max: 50 }], cols)).toEqual({
      columns: ['region', 'qty', 'amount'],
    })
  })
})
