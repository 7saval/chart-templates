import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { firstSlot, item, toNumber, type ChartInput } from '../prepare'
import { baseOption } from './common'

/** pie · doughnut · half(반원) */
export function buildPie(o: ChartOptions, { data, slots, highlights }: ChartInput): EChartsOption {
  const variant = variantOf(o)
  const cat = firstSlot(slots, 'category')
  const val = firstSlot(slots, 'value')
  const fmt = createFormatter(o.labels?.format ?? o.valueFormat)
  const items =
    cat && val ? data.rows.map((r) => item(toNumber(r[val]), r, highlights, String(r[cat] ?? ''))) : []

  const legendRight = o.legend?.position === 'right'
  const center: [string, string] = variant === 'half' ? ['50%', '75%'] : [legendRight ? '40%' : '50%', '48%']
  const labelsOn = o.labels?.show ?? true
  const legendShown = o.legend?.show ?? true

  return {
    ...baseOption(o, { legend: true, tooltipTrigger: 'item' }),
    tooltip: {
      trigger: 'item',
      formatter: (p) => {
        const d = Array.isArray(p) ? p[0] : p
        return `${d.marker}${d.name}<br/><b>${fmt(d.value)}</b> (${(d.percent ?? 0).toFixed(1)}%)`
      },
    },
    series: [
      {
        type: 'pie',
        data: items,
        center,
        radius: variant === 'pie' ? ['0%', '70%'] : variant === 'half' ? ['45%', '95%'] : ['45%', '70%'],
        ...(variant === 'half' && { startAngle: 180, endAngle: 360 }),
        avoidLabelOverlap: true,
        labelLine: { length: 8, length2: 6 },
        labelLayout: { hideOverlap: true },
        label: labelsOn
          ? {
              show: true,
              position: o.labels?.position === 'inside' ? 'inside' : 'outside',
              // 범례가 있으면 이름은 범례에 맡기고 비율만(좁은 위젯에서 라벨 잘림 방지)
              formatter: (p: { name: string; percent?: number }) =>
                legendShown ? `${(p.percent ?? 0).toFixed(1)}%` : `${p.name}\n${(p.percent ?? 0).toFixed(1)}%`,
            }
          : { show: false },
        emphasis: { scale: true },
      },
    ],
  } as EChartsOption
}
