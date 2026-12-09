import type { EChartsOption } from 'echarts'
import { createFormatter } from '../../format'
import { variantOf, type ChartOptions } from '../options'
import { firstSlot, isDimmed, slot, toNumber, DIMMED_OPACITY, type ChartInput, type Row } from '../prepare'
import { baseOption } from './common'

type TreeNode = { name: string; value: number; row: Row; children?: TreeNode[]; itemStyle?: { opacity: number } }

/**
 * treemap: category 1~2단(상위 → 하위), value.
 * 드릴다운은 후속(A.1)이라 노드 클릭 시 확대하지 않고 itemClick만 낸다.
 */
export function buildTreemap(o: ChartOptions, { data, slots, highlights }: ChartInput): EChartsOption {
  const levels = slot(slots, 'category')
  const vf = firstSlot(slots, 'value')
  if (levels.length === 0 || !vf) return { series: [] }
  const fmt = createFormatter(o.valueFormat)

  const dim = (r: Row) => (isDimmed(r, highlights) ? { itemStyle: { opacity: DIMMED_OPACITY } } : {})
  let nodes: TreeNode[]
  if (levels.length === 1) {
    nodes = data.rows.map((r) => ({ name: String(r[levels[0]] ?? ''), value: toNumber(r[vf]) ?? 0, row: r, ...dim(r) }))
  } else {
    const [top, sub] = levels
    const groups = new Map<string, TreeNode>()
    for (const r of data.rows) {
      const key = String(r[top] ?? '')
      let g = groups.get(key)
      if (!g) groups.set(key, (g = { name: key, value: 0, row: { [top]: r[top] }, children: [] }))
      const v = toNumber(r[vf]) ?? 0
      g.value += v
      g.children!.push({ name: String(r[sub] ?? ''), value: v, row: r, ...dim(r) })
    }
    nodes = [...groups.values()].map((g) => ({ ...g, ...dim(g.row) }))
  }

  return {
    ...baseOption(o, { legend: false, tooltipTrigger: 'item' }),
    tooltip: {
      trigger: 'item',
      formatter: (p) => {
        const d = Array.isArray(p) ? p[0] : p
        const path = (d as { treePathInfo?: { name: string }[] }).treePathInfo?.slice(1).map((x) => x.name).join(' › ')
        return `${path || d.name}<br/><b>${fmt(d.value)}</b>`
      },
    },
    series: [
      {
        type: 'treemap',
        data: nodes,
        roam: false,
        nodeClick: false,
        breadcrumb: { show: false },
        top: o.subtitle ? 24 : 4,
        left: 4,
        right: 4,
        bottom: 4,
        label: { show: true, formatter: '{b}' },
        upperLabel: { show: levels.length > 1, height: 18 },
        levels: [
          { itemStyle: { borderWidth: 0, gapWidth: 2 } },
          { colorSaturation: [0.35, 0.6], itemStyle: { gapWidth: 1, borderColorSaturation: 0.6 } },
        ],
      },
    ],
  } as EChartsOption
}

/** pyramid(위가 좁음) · funnel(위가 넓음) */
export function buildPyramid(o: ChartOptions, { data, slots, highlights }: ChartInput): EChartsOption {
  const cat = firstSlot(slots, 'category')
  const vf = firstSlot(slots, 'value')
  if (!cat || !vf) return { series: [] }
  const fmt = createFormatter(o.labels?.format ?? o.valueFormat)
  const pyramid = variantOf(o) === 'pyramid'
  const legendRight = o.legend?.position === 'right'

  return {
    ...baseOption(o, { legend: true, tooltipTrigger: 'item' }),
    tooltip: { trigger: 'item', valueFormatter: (v) => fmt(v) },
    series: [
      {
        type: 'funnel',
        sort: pyramid ? 'ascending' : 'descending',
        left: '10%',
        right: legendRight ? '28%' : '10%',
        top: o.subtitle ? 28 : 12,
        bottom: (o.legend?.show ?? true) && !legendRight ? 36 : 12,
        gap: 2,
        minSize: '0%',
        label: {
          show: o.labels?.show ?? true,
          position: o.labels?.position === 'outside' ? 'right' : 'inside',
          formatter: (p: { name: string; value: unknown }) => `${p.name} ${fmt(p.value)}`,
        },
        data: data.rows.map((r) => ({
          name: String(r[cat] ?? ''),
          value: toNumber(r[vf]),
          row: r,
          ...(isDimmed(r, highlights) && { itemStyle: { opacity: DIMMED_OPACITY } }),
        })),
      },
    ],
  } as EChartsOption
}
