import type { EChartsOption } from 'echarts'
import { createFormatter, type FormatSpec } from '../../format'
import type { ChartOptions } from '../options'

/** 모든 차트에 공통으로 붙는 옵션: 범례·툴팁·애니메이션·색·부제목 */
export function baseOption(o: ChartOptions, opts: { legend: boolean; tooltipTrigger: 'axis' | 'item' }): EChartsOption {
  const legendPos = o.legend?.position ?? 'bottom'
  const showLegend = opts.legend && (o.legend?.show ?? true)
  const option: EChartsOption = {
    animation: o.animation ?? true,
    tooltip: {
      trigger: opts.tooltipTrigger,
      valueFormatter: (v) => createFormatter(o.valueFormat)(Array.isArray(v) ? v[0] : v),
      ...(opts.tooltipTrigger === 'axis' && { axisPointer: { type: 'cross' } }),
    },
    legend: showLegend
      ? {
          type: 'scroll',
          ...(legendPos === 'right'
            ? { orient: 'vertical', right: 0, top: 'middle' }
            : {
                orient: 'horizontal',
                left: 'center',
                // 하단 범례는 dataZoom 슬라이더 위로 올린다(겹침 방지)
                [legendPos]: legendPos === 'bottom' && o.dataZoom ? 26 : 0,
              }),
        }
      : { show: false },
  }
  if (o.subtitle) option.title = { subtext: o.subtitle, left: 'center', top: 0, itemGap: 0 }
  if (o.colors?.length) option.color = o.colors
  return option
}

/** 범례 위치에 맞춰 플롯 영역 여백 */
export function gridFor(o: ChartOptions, hasLegend: boolean) {
  const pos = o.legend?.position ?? 'bottom'
  const show = hasLegend && (o.legend?.show ?? true)
  return {
    containLabel: true,
    left: 8,
    right: show && pos === 'right' ? 110 : 16,
    top: (show && pos === 'top' ? 36 : 16) + (o.subtitle ? 18 : 0),
    bottom: (show && pos === 'bottom' ? 32 : 8) + (o.dataZoom ? 28 : 0),
  }
}

export function labelOption(o: ChartOptions, fallbackPos: string, fmt?: FormatSpec) {
  if (!o.labels?.show) return { show: false }
  const f = createFormatter(o.labels.format ?? fmt ?? o.valueFormat)
  return {
    show: true,
    position: o.labels.position ?? fallbackPos,
    formatter: (p: { value: unknown }) => f(Array.isArray(p.value) ? p.value[p.value.length - 1] : p.value),
  }
}

/** 기준선·구간. 가로 막대(bar)는 값 축이 x라 axis='xAxis' */
export function markers(o: ChartOptions, axis: 'xAxis' | 'yAxis' = 'yAxis') {
  const out: Record<string, unknown> = {}
  if (o.markLines?.length) {
    out.markLine = {
      symbol: 'none',
      silent: true,
      data: o.markLines.map((m) => ({ [axis]: m.value, name: m.label, label: { formatter: m.label ?? '{c}' } })),
    }
  }
  if (o.markAreas?.length) {
    out.markArea = {
      silent: true,
      data: o.markAreas.map((m) => [{ [axis]: m.from, name: m.label }, { [axis]: m.to }]),
    }
  }
  return out
}
