import { createWidgetRegistry, defineWidget, useFilter, type WidgetProps } from '@dashboard/react'
import { chartWidget } from '@dashboard/widgets'

// P1 확인용 임시 위젯. 실제 차트·그리드 위젯은 P2의 dashboard-widgets / dashboard-grid에서 만든다.

const nf = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 })
const fmt = (v: unknown) => (typeof v === 'number' ? nf.format(v) : String(v ?? '–'))
const dtf = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' })
const fmtCell = (v: unknown, dataType: string) =>
  dataType === 'date' && typeof v === 'string' && v.includes('T') ? dtf.format(new Date(v)) : fmt(v)
/** KPI용: 100만 이상은 '16.2억'처럼 줄인다. 원래 값은 title로 보여준다. */
const fmtKpi = (v: unknown) => (typeof v === 'number' && Math.abs(v) >= 1_000_000 ? compact.format(v) : fmt(v))

function Status({ status, error }: Pick<WidgetProps, 'status' | 'error'>) {
  if (status === 'loading') return <div className="pg-muted">불러오는 중…</div>
  if (status === 'error') return <div className="pg-error">오류: {error?.message}</div>
  return null
}

/** 숫자 하나. options.unit, options.measure(생략 시 첫 measure 컬럼) */
function KpiWidget({ data, status, error, isFetching, widget }: WidgetProps<{ unit?: string; measure?: string }>) {
  if (status !== 'success') return <Status status={status} error={error} />
  const col = widget.options.measure ?? data?.columns.find((c) => c.role === 'measure')?.name
  const value = col ? data?.rows[0]?.[col] : undefined
  return (
    <div className="pg-kpi" data-fetching={isFetching || undefined}>
      <span className="pg-kpi__value" title={fmt(value)}>
        {fmtKpi(value)}
      </span>
      {widget.options.unit && <span className="pg-kpi__unit">{widget.options.unit}</span>}
    </div>
  )
}

/** 가로 막대(CSS). 첫 dimension = 라벨, 첫 measure = 값. 막대 클릭 → itemClick */
function BarsWidget({ data, status, error, isFetching, highlights, emit }: WidgetProps) {
  if (status !== 'success' || !data) return <Status status={status} error={error} />
  const dim = data.columns.find((c) => c.role === 'dimension')?.name
  const mea = data.columns.find((c) => c.role === 'measure')?.name
  if (!dim || !mea) return <div className="pg-muted">dimension·measure 슬롯이 필요합니다</div>
  const max = Math.max(1, ...data.rows.map((r) => Number(r[mea]) || 0))
  const hl = new Set(highlights.flatMap((h) => h.values))
  return (
    <ul className="pg-bars" data-fetching={isFetching || undefined}>
      {data.rows.map((r) => (
        <li key={String(r[dim])}>
          <button
            type="button"
            className="pg-bar"
            data-hl={hl.has(r[dim]) || undefined}
            onClick={() => emit('itemClick', r)}
            title="클릭하면 연결된 위젯을 필터링합니다"
          >
            <span className="pg-bar__label">{String(r[dim])}</span>
            <span className="pg-bar__track">
              <span className="pg-bar__fill" style={{ width: `${((Number(r[mea]) || 0) / max) * 100}%` }} />
            </span>
            <span className="pg-bar__value">{fmt(r[mea])}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** 단순 표. 행 클릭 → rowClick */
function TableWidget({ data, status, error, isFetching, emit, highlights }: WidgetProps) {
  if (status !== 'success' || !data) return <Status status={status} error={error} />
  const isHl = (r: Record<string, unknown>) => highlights.some((h) => h.values.includes(r[h.field]))
  return (
    <div className="pg-table-wrap" data-fetching={isFetching || undefined}>
      <table className="pg-table">
        <thead>
          <tr>
            {data.columns.map((c) => (
              <th key={c.name} data-num={c.dataType === 'number' || undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r, i) => (
            <tr key={i} data-hl={isHl(r) || undefined} onClick={() => emit('rowClick', r)}>
              {data.columns.map((c) => (
                <td key={c.name} data-num={c.dataType === 'number' || undefined}>
                  {fmtCell(r[c.name], c.dataType)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {data.truncated && <p className="pg-muted">결과가 잘렸습니다(최대 행 수 초과)</p>}
    </div>
  )
}

/** 다중 선택 칩. 선택이 없으면 전체 */
function FilterWidget({ widget }: WidgetProps<{ filterId: string; choices: string[] }>) {
  const { filter, values, setValues, reset } = useFilter(widget.options.filterId)
  const toggle = (v: string) => setValues(values.includes(v) ? values.filter((x) => x !== v) : [...values, v])
  return (
    <div className="pg-filter">
      <span className="pg-filter__name">{filter?.name}</span>
      {widget.options.choices.map((c) => (
        <button key={c} type="button" className="pg-chip" aria-pressed={values.includes(c)} onClick={() => toggle(c)}>
          {c}
        </button>
      ))}
      <button type="button" className="pg-chip pg-chip--ghost" onClick={reset} disabled={values.length === 0}>
        전체
      </button>
    </div>
  )
}

function TextWidget({ widget }: WidgetProps<{ text: string }>) {
  return <p className="pg-text">{widget.options.text}</p>
}

export const registry = createWidgetRegistry([
  chartWidget,
  defineWidget({ type: 'kpi', component: KpiWidget, label: '숫자' }),
  defineWidget({ type: 'bars', component: BarsWidget, label: '막대' }),
  defineWidget({ type: 'table', component: TableWidget, label: '표' }),
  defineWidget({ type: 'filter', component: FilterWidget, label: '필터' }),
  defineWidget({ type: 'text', component: TextWidget, label: '텍스트' }),
])
