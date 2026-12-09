import { describe, expect, it } from 'vitest'
import type { QueryResult } from '@dashboard/core'
import { buildChartOption } from './index'
import { niceMax } from './radar'
import type { ChartOptions } from '../options'
import type { ChartInput } from '../prepare'

type AnyOption = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const cols: QueryResult['columns'] = [
  { name: 'name', label: '이름', dataType: 'string', role: 'dimension' },
  { name: 'group', label: '그룹', dataType: 'string', role: 'dimension' },
  { name: 'sub', label: '하위', dataType: 'string', role: 'dimension' },
  { name: 'a', label: '매출', dataType: 'number', role: 'measure' },
  { name: 'b', label: '이익률', dataType: 'number', role: 'measure' },
  { name: 'c', label: '고객수', dataType: 'number', role: 'measure' },
]
const rows = [
  { name: 'P1', group: 'G1', sub: 'S1', a: 100, b: 10, c: 4 },
  { name: 'P2', group: 'G1', sub: 'S2', a: 300, b: 30, c: 16 },
  { name: 'P3', group: 'G2', sub: 'S3', a: 200, b: 20, c: 0 },
]
const run = (o: ChartOptions, slots: Record<string, string[]>, extra: Partial<ChartInput> = {}) =>
  buildChartOption(o, { data: { columns: cols, rows, truncated: false }, slots, highlights: [], ...extra }) as AnyOption

describe('bubble · plot', () => {
  it('bubble: value = [x, y, size], 크기는 sqrt 스케일(최대 48)', () => {
    const opt = run({ kind: 'bubble' }, { x: ['a'], y: ['b'], size: ['c'], category: ['name'] })
    const d = opt.series[0].data
    expect(d[0].value).toEqual([100, 10, 4])
    expect(d[0].name).toBe('P1')
    expect(d[1].size).toBe(48) // 최대값
    expect(d[0].size).toBeCloseTo(8 + Math.sqrt(4 / 16) * 40) // 28
    expect(d[2].size).toBe(8) // 0 → 최소
  })

  it('series 슬롯이 있으면 그룹마다 시리즈', () => {
    const opt = run({ kind: 'plot' }, { x: ['a'], y: ['b'], series: ['group'] })
    expect(opt.series.map((s: AnyOption) => s.name)).toEqual(['G1', 'G2'])
    expect(opt.series[0].data).toHaveLength(2)
  })

  it('plot 중심선: x·y 평균', () => {
    const opt = run({ kind: 'plot', centerLines: true }, { x: ['a'], y: ['b'] })
    expect(opt.series[0].markLine.data).toEqual([{ xAxis: 200 }, { yAxis: 20 }])
  })

  it('x 또는 y가 없으면 빈 차트', () => {
    expect(run({ kind: 'plot' }, { x: ['a'] }).series).toEqual([])
  })
})

describe('combo', () => {
  it('lineColumn: 주축 막대 + 보조축 선, yAxis 2개', () => {
    const opt = run({ kind: 'combo' }, { category: ['name'], value: ['a'], secondaryValue: ['b'] })
    expect(opt.series.map((s: AnyOption) => [s.type, s.yAxisIndex])).toEqual([
      ['bar', 0],
      ['line', 1],
    ])
    expect(opt.yAxis).toHaveLength(2)
  })

  it('areaLine: 주축 영역', () => {
    const opt = run({ kind: 'combo', variant: 'areaLine' }, { category: ['name'], value: ['a'], secondaryValue: ['b'] })
    expect(opt.series[0].type).toBe('line')
    expect(opt.series[0].areaStyle).toBeDefined()
  })

  it('보조축 값이 없으면 축 1개', () => {
    const opt = run({ kind: 'combo' }, { category: ['name'], value: ['a'] })
    expect(opt.yAxis).toHaveLength(1)
  })
})

describe('radar', () => {
  it('category = 지표, value 컬럼마다 다각형, 축 최대는 보기 좋은 값', () => {
    const opt = run({ kind: 'radar' }, { category: ['name'], value: ['a', 'b'] })
    expect(opt.radar.indicator.map((i: AnyOption) => i.name)).toEqual(['P1', 'P2', 'P3'])
    expect(opt.radar.indicator[0].max).toBe(500) // max 300 → 500
    expect(opt.series[0].data.map((d: AnyOption) => d.name)).toEqual(['매출', '이익률'])
    expect(opt.series[0].data[0].value).toEqual([100, 300, 200])
  })

  it('variant circle', () => {
    expect(run({ kind: 'radar', variant: 'circle' }, { category: ['name'], value: ['a'] }).radar.shape).toBe('circle')
  })

  it.each([
    [0, 1],
    [7, 10],
    [300, 500],
    [1200, 2000],
    [100, 100],
  ])('niceMax(%s) = %s', (v, expected) => expect(niceMax(v)).toBe(expected))
})

describe('gauge', () => {
  const one = (o: ChartOptions, value: string[]) =>
    buildChartOption(o, { data: { columns: cols, rows: [rows[1]], truncated: false }, slots: { value }, highlights: [] }) as AnyOption

  it('simple: 첫 값 1개, 값이 100 이하이면 0~100', () => {
    const s = one({ kind: 'gauge' }, ['b', 'c']).series[0]
    expect(s.data.map((d: AnyOption) => d.value)).toEqual([30])
    expect([s.min, s.max]).toEqual([0, 100])
  })

  it('100 초과면 보기 좋은 최대값, 옵션 min/max 우선', () => {
    expect(one({ kind: 'gauge' }, ['a']).series[0].max).toBe(500)
    expect(one({ kind: 'gauge', gauge: { min: 0, max: 1000 } }, ['a']).series[0].max).toBe(1000)
  })

  it('half: 180도', () => {
    const s = one({ kind: 'gauge', variant: 'half' }, ['b']).series[0]
    expect([s.startAngle, s.endAngle]).toEqual([180, 0])
  })

  it('multi: 값마다 바늘', () => {
    const s = one({ kind: 'gauge', variant: 'multi' }, ['b', 'c']).series[0]
    expect(s.data.map((d: AnyOption) => [d.name, d.value])).toEqual([
      ['이익률', 30],
      ['고객수', 16],
    ])
  })

  it('구간 색: 0~1 비율로 변환, 마지막 구간을 1까지 채움', () => {
    const s = one(
      { kind: 'gauge', gauge: { max: 100, bands: [{ to: 60, color: 'green' }, { to: 80, color: 'orange' }] } },
      ['b'],
    ).series[0]
    expect(s.axisLine.lineStyle.color).toEqual([
      [0.6, 'green'],
      [0.8, 'orange'],
      [1, 'orange'],
    ])
  })
})

describe('treemap · pyramid', () => {
  it('treemap 1단: 행마다 노드', () => {
    const opt = run({ kind: 'treemap' }, { category: ['name'], value: ['a'] })
    expect(opt.series[0].data.map((n: AnyOption) => [n.name, n.value])).toEqual([
      ['P1', 100],
      ['P2', 300],
      ['P3', 200],
    ])
    expect(opt.series[0].nodeClick).toBe(false)
  })

  it('treemap 2단: 상위 합계 + children', () => {
    const opt = run({ kind: 'treemap' }, { category: ['group', 'sub'], value: ['a'] })
    const [g1, g2] = opt.series[0].data
    expect([g1.name, g1.value, g1.children.length]).toEqual(['G1', 400, 2])
    expect([g2.name, g2.value]).toEqual(['G2', 200])
    expect(g1.row).toEqual({ group: 'G1' })
  })

  it('pyramid는 ascending, funnel은 descending', () => {
    const slots = { category: ['name'], value: ['a'] }
    expect(run({ kind: 'pyramid' }, slots).series[0].sort).toBe('ascending')
    expect(run({ kind: 'pyramid', variant: 'funnel' }, slots).series[0].sort).toBe('descending')
  })

  it('강조: 매칭 안 되는 노드 흐리게', () => {
    const opt = run({ kind: 'pyramid' }, { category: ['name'], value: ['a'] }, { highlights: [{ field: 'name', values: ['P2'] }] })
    expect(opt.series[0].data.map((d: AnyOption) => d.itemStyle?.opacity ?? 1)).toEqual([0.25, 1, 0.25])
  })
})
