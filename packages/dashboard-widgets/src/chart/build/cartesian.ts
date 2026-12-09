import type { EChartsOption, SeriesOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { categoryFormatter, categorySeries, firstSlot, toPercent, type ChartInput } from '../prepare'
import { baseOption, gridFor, labelOption, markers } from './common'

/** 포인트가 이보다 많으면 large 모드(A.2: 라인 3,000점) */
export const LARGE_THRESHOLD = 3000

/** line · column · bar · area. 카테고리 축 + 값 축 */
export function buildCartesian(o: ChartOptions, input: ChartInput): EChartsOption {
  const variant = variantOf(o)
  const kind = o.kind as 'line' | 'column' | 'bar' | 'area'
  const horizontal = kind === 'bar'
  const percent = variant === 'percent'
  const stacked = variant === 'stacked' || percent

  const prepared = categorySeries(input)
  const series = percent ? toPercent(prepared.series) : prepared.series
  const valueFmt = percent ? { preset: 'percent' as const, decimals: 1 } : o.valueFormat
  const fmt = createFormatter(valueFmt ?? o.valueAxis?.format)
  const catFmt = categoryFormatter(input.data, firstSlot(input.slots, 'category'))
  const large = prepared.categories.length > LARGE_THRESHOLD

  const categoryAxis = {
    type: 'category' as const,
    data: prepared.categories.map(catFmt),
    boundaryGap: kind === 'column' || kind === 'bar',
    name: o.categoryAxis?.title,
    axisLabel: { rotate: o.categoryAxis?.labelRotate ?? 0, hideOverlap: true },
    ...(horizontal && { inverse: true }),
  }
  const valueAxis = {
    type: (o.valueAxis?.log ? 'log' : 'value') as 'log' | 'value',
    name: o.valueAxis?.title,
    min: percent ? 0 : o.valueAxis?.min,
    max: percent ? 100 : o.valueAxis?.max,
    axisLabel: { formatter: (v: number) => fmt(v), hideOverlap: true },
  }

  // ECharts 시리즈 타입은 라벨 위치 등이 리터럴 유니온이라 조립 결과를 마지막에 한 번 단언한다.
  const out = series.map((s, i) => {
    const common = {
      name: s.name,
      data: s.items,
      ...(stacked && { stack: 'total' }),
      label: labelOption(o, kind === 'line' || kind === 'area' ? 'top' : 'inside', valueFmt),
      emphasis: { focus: 'series' as const },
      ...(i === 0 && markers(o, horizontal ? 'xAxis' : 'yAxis')),
    }
    if (kind === 'column' || kind === 'bar') {
      return { ...common, type: 'bar', ...(large && { large: true }) }
    }
    return {
      ...common,
      type: 'line',
      smooth: variant === 'smooth',
      step: variant === 'step' ? 'middle' : undefined,
      showSymbol: !large && prepared.categories.length <= 60,
      connectNulls: false,
      ...(large && { sampling: 'lttb' as const }),
      lineStyle: { type: o.dashed ? 'dashed' : 'solid' },
      ...(kind === 'area' && { areaStyle: { opacity: o.opacity ?? 0.35 } }),
    }
  }) as unknown as SeriesOption[]

  return {
    ...baseOption(o, { legend: series.length > 1, tooltipTrigger: 'axis' }),
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: kind === 'line' || kind === 'area' ? 'cross' : 'shadow' },
      valueFormatter: (v) => fmt(Array.isArray(v) ? v[0] : v),
    },
    grid: gridFor(o, series.length > 1),
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series: out,
    ...(o.dataZoom && {
      dataZoom: [
        { type: 'inside', [horizontal ? 'yAxisIndex' : 'xAxisIndex']: 0 },
        { type: 'slider', [horizontal ? 'yAxisIndex' : 'xAxisIndex']: 0, height: 16, bottom: 4 },
      ],
    }),
  } as EChartsOption
}
