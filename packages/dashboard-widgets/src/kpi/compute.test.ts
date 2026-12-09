import { describe, expect, it } from 'vitest'
import type { QueryResult } from '@dashboard/core'
import { computeKpi } from './compute'

const col = (name: string, role: 'dimension' | 'measure' = 'measure') => ({
  name,
  label: name,
  dataType: role === 'measure' ? ('number' as const) : ('string' as const),
  role,
})

describe('computeKpi', () => {
  it('값만: 첫 행 값, 목표·증감·추이 없음', () => {
    const d: QueryResult = { truncated: false, columns: [col('amount')], rows: [{ amount: 120 }] }
    const m = computeKpi(d, { value: ['amount'] }, {})
    expect(m).toMatchObject({ value: 120, target: null, delta: null, trend: [] })
  })

  it('target 슬롯 → 달성률, secondaryValue → 증감', () => {
    const d: QueryResult = { truncated: false, columns: [col('v'), col('t'), col('p')], rows: [{ v: 80, t: 100, p: 100 }] }
    const m = computeKpi(d, { value: ['v'], target: ['t'], secondaryValue: ['p'] }, {})
    expect(m.target).toEqual({ value: 100, ratio: 0.8 })
    expect(m.delta).toEqual({ compare: 100, diff: -20, ratio: -0.2, tone: 'bad' })
  })

  it('target 슬롯이 없으면 options.target', () => {
    const d: QueryResult = { truncated: false, columns: [col('v')], rows: [{ v: 50 }] }
    expect(computeKpi(d, { value: ['v'] }, { target: 200 }).target).toEqual({ value: 200, ratio: 0.25 })
  })

  it('category가 있으면 마지막 행이 현재 값, 직전 행과 비교, 전체가 추이', () => {
    const d: QueryResult = {
      truncated: false,
      columns: [col('m', 'dimension'), col('v')],
      rows: [
        { m: '01', v: 10 },
        { m: '02', v: 20 },
        { m: '03', v: 15 },
      ],
    }
    const m = computeKpi(d, { value: ['v'], category: ['m'] }, {})
    expect(m.value).toBe(15)
    expect(m.delta).toMatchObject({ compare: 20, diff: -5, tone: 'bad' })
    expect(m.trend).toEqual([10, 20, 15])
    expect(computeKpi(d, { value: ['v'], category: ['m'] }, { trend: false }).trend).toEqual([])
  })

  it('higherIsBetter=false면 감소가 good', () => {
    const d: QueryResult = { truncated: false, columns: [col('v'), col('p')], rows: [{ v: 3, p: 5 }] }
    expect(computeKpi(d, { value: ['v'], secondaryValue: ['p'] }, { higherIsBetter: false }).delta?.tone).toBe('good')
  })

  it('비교 값 0이면 증감률 null, 목표 0이면 달성률 null', () => {
    const d: QueryResult = { truncated: false, columns: [col('v'), col('p')], rows: [{ v: 3, p: 0 }] }
    const m = computeKpi(d, { value: ['v'], secondaryValue: ['p'] }, { target: 0 })
    expect(m.delta?.ratio).toBeNull()
    expect(m.target?.ratio).toBeNull()
  })
})
