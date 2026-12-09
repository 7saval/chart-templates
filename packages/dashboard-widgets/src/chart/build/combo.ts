import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { categoryFormatter, categorySeries, firstSlot, type ChartInput } from '../prepare'
import { baseOption, gridFor, labelOption, markers } from './common'

/**
 * combo: 주축 값(value) + 보조축 값(secondaryValue).
 * - lineColumn: 주축 = 막대, 보조축 = 선
 * - areaLine:   주축 = 영역, 보조축 = 선
 */
export function buildCombo(o: ChartOptions, input: ChartInput): EChartsOption {
  const variant = variantOf(o)
  const primary = categorySeries({ ...input, slots: { category: input.slots.category ?? [], value: input.slots.value ?? [] } })
  const secondary = categorySeries({
    ...input,
    slots: { category: input.slots.category ?? [], value: input.slots.secondaryValue ?? [] },
  })
  const hasSecondary = secondary.series.length > 0
  const f1 = createFormatter(o.valueFormat ?? o.valueAxis?.format)
  const f2 = createFormatter(o.secondaryAxis?.format ?? o.valueFormat)

  const valueAxis = (a: ChartOptions['valueAxis'], fmt: (v: unknown) => string, showSplit: boolean) => ({
    type: a?.log ? 'log' : 'value',
    name: a?.title,
    min: a?.min,
    max: a?.max,
    axisLabel: { formatter: (v: number) => fmt(v) },
    splitLine: { show: showSplit },
  })

  const series = [
    ...primary.series.map((s, i) => ({
      name: s.name,
      data: s.items,
      yAxisIndex: 0,
      label: labelOption(o, variant === 'lineColumn' ? 'inside' : 'top'),
      ...(variant === 'lineColumn'
        ? { type: 'bar' }
        : { type: 'line', areaStyle: { opacity: o.opacity ?? 0.3 }, showSymbol: false }),
      ...(i === 0 && markers(o)),
    })),
    ...secondary.series.map((s) => ({
      name: s.name,
      data: s.items,
      type: 'line',
      yAxisIndex: hasSecondary ? 1 : 0,
      smooth: false,
      label: labelOption(o, 'top', o.secondaryAxis?.format),
      tooltip: { valueFormatter: (v: unknown) => f2(v) },
    })),
  ]

  return {
    ...baseOption(o, { legend: true, tooltipTrigger: 'axis' }),
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v) => f1(v) },
    grid: gridFor(o, true),
    xAxis: {
      type: 'category',
      data: primary.categories.map(categoryFormatter(input.data, firstSlot(input.slots, 'category'))),
      name: o.categoryAxis?.title,
      axisLabel: { rotate: o.categoryAxis?.labelRotate ?? 0, hideOverlap: true },
    },
    yAxis: hasSecondary
      ? [valueAxis(o.valueAxis, f1, true), valueAxis(o.secondaryAxis, f2, false)]
      : [valueAxis(o.valueAxis, f1, true)],
    series,
    ...(o.dataZoom && { dataZoom: [{ type: 'inside' }, { type: 'slider', height: 16, bottom: 4 }] }),
  } as EChartsOption
}
