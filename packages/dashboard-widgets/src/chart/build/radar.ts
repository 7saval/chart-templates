import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { columnLabel, firstSlot, slot, toNumber, type ChartInput } from '../prepare'
import { baseOption } from './common'

/**
 * radar: category = 지표(축), value 컬럼마다 다각형 하나.
 * 축 최대값은 모든 값의 최대(옵션 valueAxis.max로 고정 가능).
 * 다각형은 여러 행을 묶은 것이라 클릭 시 emit할 행이 없다(인터랙션 소스로 쓰지 않음).
 */
export function buildRadar(o: ChartOptions, { data, slots }: ChartInput): EChartsOption {
  const cat = firstSlot(slots, 'category')
  const valueFields = slot(slots, 'value')
  if (!cat || valueFields.length === 0) return { series: [] }

  const indicators = data.rows.map((r) => String(r[cat] ?? ''))
  const all = data.rows.flatMap((r) => valueFields.map((f) => toNumber(r[f]) ?? 0))
  const max = o.valueAxis?.max ?? niceMax(Math.max(0, ...all))
  const fill = o.fill ?? true
  const fmt = createFormatter(o.valueFormat)

  return {
    ...baseOption(o, { legend: valueFields.length > 1, tooltipTrigger: 'item' }),
    tooltip: { trigger: 'item', valueFormatter: (v) => fmt(v) },
    radar: {
      shape: variantOf(o) === 'circle' ? 'circle' : 'polygon',
      indicator: indicators.map((name) => ({ name, max, min: o.valueAxis?.min ?? 0 })),
      radius: '65%',
      center: ['50%', '52%'],
      axisName: { color: undefined },
    },
    series: [
      {
        type: 'radar',
        data: valueFields.map((f) => ({
          name: columnLabel(data, f),
          value: data.rows.map((r) => toNumber(r[f]) ?? 0),
          ...(fill && { areaStyle: { opacity: o.opacity ?? 0.25 } }),
        })),
        emphasis: { lineStyle: { width: 3 } },
      },
    ],
  } as EChartsOption
}

/** 1, 2, 5 × 10^n 중 v 이상인 가장 작은 값 */
export function niceMax(v: number): number {
  if (v <= 0) return 1
  const exp = Math.floor(Math.log10(v))
  const base = 10 ** exp
  for (const m of [1, 2, 2.5, 5, 10]) if (m * base >= v) return m * base
  return 10 * base
}
