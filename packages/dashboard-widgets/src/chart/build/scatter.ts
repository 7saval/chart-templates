import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import type { ChartOptions } from '../options'
import { columnLabel, firstSlot, isDimmed, toNumber, DIMMED_OPACITY, type ChartInput, type Row } from '../prepare'
import { baseOption, gridFor } from './common'
import { LARGE_THRESHOLD } from './cartesian'

const MIN_BUBBLE = 8
const MAX_BUBBLE = 48

/** bubble(x·y·size) · plot(x·y). series 슬롯이 있으면 그룹마다 시리즈 */
export function buildScatter(o: ChartOptions, { data, slots, highlights }: ChartInput): EChartsOption {
  const isBubble = o.kind === 'bubble'
  const xf = firstSlot(slots, 'x')
  const yf = firstSlot(slots, 'y')
  const sf = isBubble ? firstSlot(slots, 'size') : undefined
  const nameField = firstSlot(slots, 'category')
  const groupField = firstSlot(slots, 'series')
  if (!xf || !yf) return { series: [] }

  const rows = data.rows.filter((r) => toNumber(r[xf]) !== null && toNumber(r[yf]) !== null)
  const maxSize = sf ? Math.max(0, ...rows.map((r) => Math.abs(toNumber(r[sf]) ?? 0))) : 0
  // 면적이 값에 비례하도록 sqrt 스케일
  const sizeOf = (r: Row) => {
    if (!sf || maxSize === 0) return 10
    const v = Math.abs(toNumber(r[sf]) ?? 0)
    return MIN_BUBBLE + Math.sqrt(v / maxSize) * (MAX_BUBBLE - MIN_BUBBLE)
  }

  const groups = new Map<string, Row[]>()
  for (const r of rows) {
    const key = groupField ? String(r[groupField] ?? '') : '__all'
    const g = groups.get(key)
    if (g) g.push(r)
    else groups.set(key, [r])
  }

  const large = rows.length > LARGE_THRESHOLD
  const opacity = o.opacity ?? (isBubble ? 0.7 : 0.85)
  const series = [...groups.entries()].map(([key, rs], i) => ({
    type: 'scatter' as const,
    name: groupField ? key : columnLabel(data, yf),
    ...(large && { large: true }),
    symbolSize: isBubble ? (_: unknown, p: { data: { size: number } }) => p.data.size : 10,
    itemStyle: { opacity },
    data: rs.map((r) => ({
      value: [toNumber(r[xf]), toNumber(r[yf]), ...(sf ? [toNumber(r[sf])] : [])],
      name: nameField ? String(r[nameField] ?? '') : undefined,
      size: sizeOf(r),
      row: r,
      ...(isDimmed(r, highlights) && { itemStyle: { opacity: DIMMED_OPACITY } }),
    })),
    ...(i === 0 && o.centerLines && centerLines(rows, xf, yf)),
  }))

  const fx = createFormatter('auto')
  const fy = createFormatter(o.valueFormat ?? o.valueAxis?.format)
  const tooltipFmt = (p: { data: { name?: string; value: (number | null)[] }; marker: string; seriesName: string }) => {
    const [x, y, size] = p.data.value
    const lines = [
      `${p.marker}<b>${p.data.name ?? p.seriesName}</b>`,
      `${columnLabel(data, xf)}: ${fx(x)}`,
      `${columnLabel(data, yf)}: ${fy(y)}`,
    ]
    if (sf) lines.push(`${columnLabel(data, sf)}: ${fy(size)}`)
    return lines.join('<br/>')
  }

  return {
    ...baseOption(o, { legend: groups.size > 1, tooltipTrigger: 'item' }),
    tooltip: { trigger: 'item', formatter: tooltipFmt as never },
    // 축 이름 자리: 위(y 이름) 14px, 아래(x 이름) 20px를 더 비운다
    grid: (() => {
      const g = gridFor(o, groups.size > 1)
      return { ...g, top: g.top + 14, bottom: g.bottom + 20 }
    })(),
    xAxis: {
      type: 'value',
      scale: true,
      name: o.categoryAxis?.title ?? columnLabel(data, xf),
      nameLocation: 'middle',
      nameGap: 24,
      axisLabel: { hideOverlap: true },
    },
    yAxis: {
      type: o.valueAxis?.log ? 'log' : 'value',
      scale: true,
      name: o.valueAxis?.title ?? columnLabel(data, yf),
      min: o.valueAxis?.min,
      max: o.valueAxis?.max,
      nameTextStyle: { align: 'left' },
      axisLabel: { formatter: (v: number) => fy(v), hideOverlap: true },
    },
    series,
    ...(o.dataZoom && { dataZoom: [{ type: 'inside', xAxisIndex: 0 }, { type: 'inside', yAxisIndex: 0 }] }),
  } as EChartsOption
}

/** plot '중심선': x·y 평균 위치의 교차선(사분면 구분) */
function centerLines(rows: Row[], xf: string, yf: string) {
  const avg = (f: string) => rows.reduce((s, r) => s + (toNumber(r[f]) ?? 0), 0) / Math.max(rows.length, 1)
  return {
    markLine: {
      silent: true,
      symbol: 'none',
      lineStyle: { type: 'dashed' as const },
      label: { show: false },
      data: [{ xAxis: avg(xf) }, { yAxis: avg(yf) }],
    },
  }
}
