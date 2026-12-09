import { describe, expect, it } from 'vitest'
import type { QueryResult } from '@dashboard/core'
import { buildChartOption, UnsupportedChartError } from './index'
import { chartOptionsSchema, type ChartOptions } from '../options'
import type { ChartInput } from '../prepare'

// 지역(category) × 상품(series) 매출. 부산·B 조합은 없음(빈 칸)
const data: QueryResult = {
  truncated: false,
  columns: [
    { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
    { name: 'product', label: '상품', dataType: 'string', role: 'dimension' },
    { name: 'amount', label: '매출', dataType: 'number', role: 'measure' },
    { name: 'qty', label: '수량', dataType: 'number', role: 'measure' },
  ],
  rows: [
    { region: '서울', product: 'A', amount: 100, qty: 1 },
    { region: '서울', product: 'B', amount: 300, qty: 3 },
    { region: '부산', product: 'A', amount: 200, qty: 2 },
  ],
}

const input = (slots: Record<string, string[]>, extra: Partial<ChartInput> = {}): ChartInput => ({
  data,
  slots,
  highlights: [],
  ...extra,
})
type AnyOption = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const build = (o: ChartOptions, i: ChartInput) => buildChartOption(o, i) as AnyOption
const values = (s: AnyOption) => s.data.map((d: { value: unknown }) => d.value)

describe('cartesian (line·column·bar·area)', () => {
  it('value 여러 개 → 컬럼마다 시리즈, 시리즈 이름은 컬럼 라벨', () => {
    const rows = [
      { region: '서울', amount: 400, qty: 4 },
      { region: '부산', amount: 200, qty: 2 },
    ]
    const opt = build({ kind: 'column' }, { ...input({ category: ['region'], value: ['amount', 'qty'] }), data: { ...data, rows } })
    expect(opt.xAxis.data).toEqual(['서울', '부산'])
    expect(opt.series.map((s: AnyOption) => s.name)).toEqual(['매출', '수량'])
    expect(values(opt.series[0])).toEqual([400, 200])
    expect(opt.series[0].type).toBe('bar')
  })

  it('series 슬롯 → 피벗, 없는 조합은 null', () => {
    const opt = build({ kind: 'line' }, input({ category: ['region'], value: ['amount'], series: ['product'] }))
    expect(opt.series.map((s: AnyOption) => s.name)).toEqual(['A', 'B'])
    expect(values(opt.series[0])).toEqual([100, 200])
    expect(values(opt.series[1])).toEqual([300, null])
  })

  it('데이터 항목에 원본 행을 담는다(클릭 → emit용)', () => {
    const opt = build({ kind: 'line' }, input({ category: ['region'], value: ['amount'], series: ['product'] }))
    expect(opt.series[1].data[0].row).toEqual({ region: '서울', product: 'B', amount: 300, qty: 3 })
  })

  it('stacked: 같은 stack, percent: 카테고리별 합 100', () => {
    const slots = { category: ['region'], value: ['amount'], series: ['product'] }
    const stacked = build({ kind: 'column', variant: 'stacked' }, input(slots))
    expect(stacked.series.every((s: AnyOption) => s.stack === 'total')).toBe(true)

    const pct = build({ kind: 'column', variant: 'percent' }, input(slots))
    expect(values(pct.series[0])).toEqual([25, 100]) // 서울: 100/(100+300), 부산: 200/200
    expect(values(pct.series[1])).toEqual([75, null])
    expect(pct.yAxis.max).toBe(100)
  })

  it('bar는 가로(값 축이 x, 카테고리 축 뒤집기)', () => {
    const opt = build({ kind: 'bar' }, input({ category: ['region'], value: ['amount'], series: ['product'] }))
    expect(opt.xAxis.type).toBe('value')
    expect(opt.yAxis.type).toBe('category')
    expect(opt.yAxis.inverse).toBe(true)
  })

  it('line variant: smooth / step, area는 areaStyle', () => {
    const slots = { category: ['region'], value: ['amount'] }
    expect(build({ kind: 'line', variant: 'smooth' }, input(slots)).series[0].smooth).toBe(true)
    expect(build({ kind: 'line', variant: 'step' }, input(slots)).series[0].step).toBe('middle')
    expect(build({ kind: 'area' }, input(slots)).series[0].areaStyle).toBeDefined()
    expect(build({ kind: 'line', dashed: true }, input(slots)).series[0].lineStyle.type).toBe('dashed')
  })

  it('강조: 매칭되지 않는 항목은 흐리게', () => {
    const opt = build(
      { kind: 'column' },
      input({ category: ['region'], value: ['amount'], series: ['product'] }, { highlights: [{ field: 'region', values: ['부산'] }] }),
    )
    expect(opt.series[0].data[0].itemStyle).toEqual({ opacity: 0.25 }) // 서울
    expect(opt.series[0].data[1].itemStyle).toBeUndefined() // 부산
  })

  it('범례: 시리즈 1개면 숨김, 여러 개면 표시(옵션으로 끌 수 있음)', () => {
    expect(build({ kind: 'line' }, input({ category: ['region'], value: ['amount'] })).legend.show).toBe(false)
    const multi = { category: ['region'], value: ['amount', 'qty'] }
    expect(build({ kind: 'line' }, input(multi)).legend.show).not.toBe(false)
    expect(build({ kind: 'line', legend: { show: false } }, input(multi)).legend.show).toBe(false)
  })

  it('기준선은 첫 시리즈에만, bar는 xAxis 기준', () => {
    const o: ChartOptions = { kind: 'bar', markLines: [{ value: 150, label: '목표' }] }
    const opt = build(o, input({ category: ['region'], value: ['amount', 'qty'] }))
    expect(opt.series[0].markLine.data[0]).toMatchObject({ xAxis: 150, name: '목표' })
    expect(opt.series[1].markLine).toBeUndefined()
  })

  it('category 슬롯이 비면 빈 차트', () => {
    expect(build({ kind: 'line' }, input({ value: ['amount'] })).series).toEqual([])
  })
})

describe('pie', () => {
  const slots = { category: ['product'], value: ['amount'] }
  const pieData = { ...data, rows: [{ product: 'A', amount: 300 }, { product: 'B', amount: 300 }] }

  it('조각 = 행, 이름 = category', () => {
    const opt = build({ kind: 'pie' }, { ...input(slots), data: pieData })
    expect(opt.series[0].data.map((d: AnyOption) => [d.name, d.value])).toEqual([
      ['A', 300],
      ['B', 300],
    ])
  })

  it('variant: doughnut은 안쪽 반지름, half는 180도', () => {
    expect(build({ kind: 'pie', variant: 'doughnut' }, { ...input(slots), data: pieData }).series[0].radius[0]).toBe('45%')
    const half = build({ kind: 'pie', variant: 'half' }, { ...input(slots), data: pieData }).series[0]
    expect([half.startAngle, half.endAngle]).toEqual([180, 360])
  })
})

describe('chartOptionsSchema', () => {
  it('kind별로 허용된 variant만 통과', () => {
    expect(chartOptionsSchema.safeParse({ kind: 'line', variant: 'smooth' }).success).toBe(true)
    expect(chartOptionsSchema.safeParse({ kind: 'line', variant: 'doughnut' }).success).toBe(false)
  })

  it('알 수 없는 키는 거부', () => {
    expect(chartOptionsSchema.safeParse({ kind: 'line', foo: 1 }).success).toBe(false)
  })
})

describe('buildChartOption', () => {
  it('알 수 없는 kind는 UnsupportedChartError', () => {
    expect(() => buildChartOption({ kind: 'nope' } as never, input({}))).toThrow(UnsupportedChartError)
  })
})

describe('카테고리 라벨', () => {
  it('date 컬럼의 ISO 시각은 MM-DD HH:mm로 줄인다', () => {
    const d: QueryResult = {
      truncated: false,
      columns: [
        { name: 'ts', label: '시각', dataType: 'date', role: 'dimension' },
        { name: 'v', label: '값', dataType: 'number', role: 'measure' },
      ],
      rows: [{ ts: '2026-12-01T09:05:00', v: 1 }],
    }
    const opt = build({ kind: 'line' }, { data: d, slots: { category: ['ts'], value: ['v'] }, highlights: [] })
    expect(opt.xAxis.data).toEqual(['12-01 09:05'])
  })
})
