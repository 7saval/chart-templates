import { describe, expect, it } from 'vitest'
import { instantiateTemplate, suggestSlotMapping, validateSlotMapping, widgetTemplateSchema, type ColumnMeta } from '@dashboard/core'
import { builtinWidgets } from '../index'
import { BUILTIN_TEMPLATES, getBuiltinTemplate } from './catalog'

const cols: ColumnMeta[] = [
  { name: 'month', label: '월', dataType: 'string', role: 'dimension' },
  { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
  { name: 'qty', label: '수량', dataType: 'number', role: 'measure' },
  { name: 'amount', label: '금액', dataType: 'number', role: 'measure' },
]

describe('기본 템플릿 카탈로그', () => {
  it('34종: 차트 24 · 그리드 1 · 미디어 1 · 필터 4 · 기타 4', () => {
    const count = (g: string) => BUILTIN_TEMPLATES.filter((t) => t.group === g).length
    expect(BUILTIN_TEMPLATES).toHaveLength(34)
    expect([count('chart'), count('grid'), count('media'), count('filter'), count('etc')]).toEqual([24, 1, 1, 4, 4])
  })

  it('id가 겹치지 않고 모두 스키마를 통과한다', () => {
    expect(new Set(BUILTIN_TEMPLATES.map((t) => t.id)).size).toBe(34)
    for (const t of BUILTIN_TEMPLATES) expect(widgetTemplateSchema.safeParse(t).success, t.id).toBe(true)
    expect(getBuiltinTemplate('chart.pie.half')?.label).toBe('반원형')
  })

  it('집계 기본값: 산점도는 집계하지 않고, 콤보 필터는 count(중복 제거)', () => {
    expect(getBuiltinTemplate('chart.plot')?.defaults.aggregation).toBeUndefined()
    expect(getBuiltinTemplate('chart.line.straight')?.defaults.aggregation).toBe('sum')
    expect(getBuiltinTemplate('filter.multiCombo')?.defaults.aggregation).toBe('count')
    expect(getBuiltinTemplate('filter.date')?.defaults.aggregation).toBeUndefined()
  })

  it('썸네일은 자체 SVG(스크립트·외부 참조 없음)', () => {
    for (const t of BUILTIN_TEMPLATES) {
      expect(t.thumbnail.startsWith('<svg'), t.id).toBe(true)
      expect(t.thumbnail).not.toMatch(/<script|href=|on\w+=|NaN/i)
    }
  })

  // 템플릿으로 만든 위젯이 바로 렌더 가능한지: 위젯 옵션 스키마 + 자동 매핑 슬롯 검증
  it.each(BUILTIN_TEMPLATES.map((t) => [t.id, t] as const))('%s → 유효한 위젯', (_id, t) => {
    const slots = suggestSlotMapping(t.slots, cols)
    expect(validateSlotMapping(t.slots, slots)).toEqual([])
    const extra = t.widgetType === 'filter' ? { filterId: 'f1' } : {}
    const w = instantiateTemplate(t, { id: 'w', position: { x: 0, y: 0 }, datasetId: t.slots.length ? 'sales' : undefined, slots, options: extra })
    const def = builtinWidgets.find((d) => d.type === w.type)
    if (t.widgetType === 'grid') return // 그리드 위젯은 dashboard-grid에서 등록
    expect(def, w.type).toBeDefined()
    expect(def!.optionsSchema!.safeParse(w.options).success, JSON.stringify(w.options)).toBe(true)
  })
})
