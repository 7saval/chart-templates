import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { columnLabel, slot, toNumber, type ChartInput } from '../prepare'
import { niceMax } from './radar'

/**
 * gauge: 첫 행의 value 컬럼(집계 결과 1행을 기대).
 * - simple: 원형 게이지 1개(첫 값)
 * - half:   반원 게이지 1개
 * - multi:  value 컬럼마다 바늘 하나
 * 범위: options.gauge.min/max, 없으면 0 ~ (값이 100 이하이면 100, 아니면 보기 좋은 최대값)
 */
export function buildGauge(o: ChartOptions, { data, slots }: ChartInput): EChartsOption {
  const variant = variantOf(o)
  const fields = slot(slots, 'value')
  const row = data.rows[0] ?? {}
  const used = variant === 'multi' ? fields : fields.slice(0, 1)
  const values = used.map((f) => toNumber(row[f]))
  const peak = Math.max(0, ...values.map((v) => v ?? 0))
  const min = o.gauge?.min ?? 0
  const max = o.gauge?.max ?? (peak <= 100 ? 100 : niceMax(peak))
  const fmt = createFormatter(o.valueFormat)
  const half = variant === 'half'

  const bands = o.gauge?.bands?.length
    ? o.gauge.bands.map((b) => [Math.min(1, Math.max(0, (b.to - min) / (max - min))), b.color] as [number, string])
    : undefined
  if (bands && bands[bands.length - 1][0] < 1) bands.push([1, bands[bands.length - 1][1]])

  const multi = variant === 'multi' && used.length > 1
  return {
    animation: o.animation ?? true,
    ...(o.colors?.length && { color: o.colors }),
    tooltip: { trigger: 'item', valueFormatter: (v) => fmt(v) },
    series: [
      {
        type: 'gauge',
        min,
        max,
        center: half ? ['50%', '70%'] : ['50%', '55%'],
        radius: half ? '90%' : '88%',
        startAngle: half ? 180 : 225,
        endAngle: half ? 0 : -45,
        progress: { show: !bands && !multi, width: 12, roundCap: true },
        axisLine: { lineStyle: { width: 12, ...(bands && { color: bands }) } },
        pointer: { show: multi || !!bands, width: 4, length: '60%' },
        axisTick: { show: false },
        splitLine: { length: 8, distance: 2 },
        axisLabel: { distance: 16, formatter: (v: number) => fmt(v) },
        anchor: { show: multi || !!bands, size: 10 },
        title: { show: multi, fontSize: 11 },
        detail: {
          valueAnimation: true,
          fontSize: multi ? 13 : 22,
          fontWeight: 'bold',
          offsetCenter: half ? [0, '-10%'] : [0, '35%'],
          formatter: (v: number) => fmt(v),
        },
        data: used.map((f, i) => ({
          name: columnLabel(data, f),
          value: values[i],
          ...(multi && {
            title: { offsetCenter: [`${(i - (used.length - 1) / 2) * 60}%`, '75%'] },
            detail: { offsetCenter: [`${(i - (used.length - 1) / 2) * 60}%`, '92%'] },
          }),
        })),
      },
    ],
  } as EChartsOption
}
