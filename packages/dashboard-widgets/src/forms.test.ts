import { describe, expect, it } from 'vitest'
import { checkFormSchema } from '@dashboard/core'
import { builtinWidgets, CHART_SLOTS, FILTER_SLOTS, KPI_SLOTS } from './index'

const def = (type: string) => builtinWidgets.find((d) => d.type === type)!

describe('편집기 메타', () => {
  it.each(builtinWidgets.map((d) => [d.type, d] as const))('%s: optionsForm이 편집기 규칙을 지킨다', (_t, d) => {
    expect(d.optionsForm?.type).toBe('object')
    expect(checkFormSchema(d.optionsForm!)).toEqual([])
  })

  it('차트 폼: 종류 라벨, 모양 선택지는 종류별, 포맷은 전용 입력', () => {
    const p = def('chart').optionsForm!.properties!
    expect(p.kind.enumLabels?.line).toBe('꺾은선')
    expect(p.variant.optionsBy?.map.pie).toEqual(['pie', 'doughnut', 'half'])
    expect(p.valueFormat.widget).toBe('format')
    expect(p.valueFormat.properties?.preset.enumLabels?.koreanUnit).toBe('한국 단위(만·억)')
    expect(p.gauge.visibleWhen).toEqual({ kind: ['gauge'] })
  })

  it('slotsFor: 현재 옵션 기준', () => {
    expect(def('chart').slotsFor!({ kind: 'gauge' })).toBe(CHART_SLOTS.gauge)
    expect(def('kpi').slotsFor!({})).toBe(KPI_SLOTS)
    expect(def('filter').slotsFor!({ filterId: 'f', control: 'multiCombo' })).toBe(FILTER_SLOTS)
    expect(def('filter').slotsFor!({ filterId: 'f', control: 'date' })).toEqual([])
    expect(def('text').slotsFor).toBeUndefined()
  })
})
