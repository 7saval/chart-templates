import { useMemo } from 'react'
import type { ECElementEvent } from 'echarts'
import { toFormSchema } from '@dashboard/core'
import { defineWidget, type WidgetProps } from '@dashboard/react'
import { EChart } from '../echarts/EChart'
import { widgetStateView } from '../common/WidgetState'
import { buildChartOption } from './build'
import { chartOptionsSchema, type ChartOptions } from './options'
import { CHART_SLOTS } from './slots'
import type { Item } from './prepare'

function ChartWidget({ widget, data, status, error, isFetching, highlights, selections, emit }: WidgetProps<ChartOptions>) {
  const slots = widget.binding?.slots
  // 다른 위젯이 보낸 강조와, 이 위젯에서 클릭한 선택을 같은 방식(나머지 흐리게)으로 표시한다
  const marks = useMemo(() => [...highlights, ...selections], [highlights, selections])
  const built = useMemo(() => {
    if (!data || !slots) return null
    try {
      return { option: buildChartOption(widget.options, { data, slots, highlights: marks }) }
    } catch (e) {
      return { error: e as Error }
    }
  }, [widget.options, data, slots, marks])

  const state = widgetStateView({ status, error, data })
  if (state) return state
  if (!built) return null
  if ('error' in built) {
    return (
      <div className="dbd-widget-message dbd-widget-message--error" role="alert">
        {built.error?.message}
      </div>
    )
  }

  const onItemClick = (e: ECElementEvent) => {
    const row = (e.data as Item | undefined)?.row
    if (row) emit('itemClick', row)
  }

  return (
    <div className="dbd-chart" data-fetching={isFetching || undefined}>
      <EChart option={built.option!} onItemClick={onItemClick} />
    </div>
  )
}

export const chartWidget = defineWidget<ChartOptions>({
  type: 'chart',
  label: '차트',
  component: ChartWidget,
  optionsSchema: chartOptionsSchema,
  optionsForm: toFormSchema(chartOptionsSchema),
  slotsFor: (o) => CHART_SLOTS[o.kind] ?? [],
  events: ['itemClick'],
})
