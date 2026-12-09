import { useMemo } from 'react'
import { toFormSchema } from '@dashboard/core'
import { defineWidget, type WidgetProps } from '@dashboard/react'
import { widgetStateView } from '../common/WidgetState'
import { formatValue, type FormatSpec } from '../format'
import { computeKpi } from './compute'
import { KPI_SLOTS, kpiOptionsSchema, type KpiOptions } from './options'

const pct = (r: number) => formatValue(r, { preset: 'ratio', decimals: 1 })

function defaultFormat(v: number | null): FormatSpec {
  return v !== null && Math.abs(v) >= 1_000_000 ? { preset: 'koreanUnit' } : { preset: 'auto' }
}

function Sparkline({ values }: { values: (number | null)[] }) {
  const nums = values.filter((v): v is number => v !== null)
  if (nums.length < 2) return null
  const min = Math.min(...nums)
  const span = Math.max(...nums) - min || 1
  const step = 100 / (values.length - 1)
  const points = values
    .map((v, i) => (v === null ? null : `${(i * step).toFixed(2)},${(28 - ((v - min) / span) * 26).toFixed(2)}`))
    .filter(Boolean)
    .join(' ')
  return (
    <svg className="dbd-kpi__trend" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function KpiWidget({ widget, data, status, error, isFetching }: WidgetProps<KpiOptions>) {
  const o = widget.options
  const model = useMemo(() => (data ? computeKpi(data, widget.binding?.slots ?? {}, o) : null), [data, widget.binding?.slots, o])

  const state = widgetStateView({ status, error, data })
  if (state) return state
  if (!model) return null

  const fmt = o.valueFormat ?? defaultFormat(model.value)
  const full = formatValue(model.value, { preset: 'auto' })
  const { target, delta } = model
  const arrow = delta ? (delta.diff > 0 ? '▲' : delta.diff < 0 ? '▼' : '–') : ''

  return (
    <div className="dbd-kpi" data-align={o.align ?? 'left'} data-fetching={isFetching || undefined}>
      <div className="dbd-kpi__main" title={`${model.valueLabel} ${full}${o.unit ?? ''}`}>
        <span className="dbd-kpi__value">{formatValue(model.value, fmt)}</span>
        {o.unit && <span className="dbd-kpi__unit">{o.unit}</span>}
      </div>
      {o.caption && <div className="dbd-kpi__caption">{o.caption}</div>}
      {delta && (
        <div className="dbd-kpi__delta" data-tone={delta.tone}>
          <span>
            {arrow} {delta.ratio !== null ? pct(Math.abs(delta.ratio)) : formatValue(Math.abs(delta.diff), fmt)}
          </span>
          <span className="dbd-kpi__muted">{o.compareLabel ?? '이전 대비'}</span>
        </div>
      )}
      {target && (
        <div className="dbd-kpi__target">
          <div
            className="dbd-kpi__bar"
            role="progressbar"
            aria-label="목표 달성률"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={target.ratio !== null ? Math.round(target.ratio * 100) : undefined}
          >
            <span
              data-over={(target.ratio ?? 0) >= 1 || undefined}
              style={{ width: `${Math.min(1, Math.max(0, target.ratio ?? 0)) * 100}%` }}
            />
          </div>
          <span className="dbd-kpi__muted">
            목표 {formatValue(target.value, o.valueFormat ?? defaultFormat(target.value))}
            {target.ratio !== null && ` · ${pct(target.ratio)}`}
          </span>
        </div>
      )}
      {model.trend.length > 1 && <Sparkline values={model.trend} />}
    </div>
  )
}

export const kpiWidget = defineWidget<KpiOptions>({
  type: 'kpi',
  label: '스코어카드',
  component: KpiWidget,
  optionsSchema: kpiOptionsSchema,
  optionsForm: toFormSchema(kpiOptionsSchema),
  slotsFor: () => KPI_SLOTS,
})
