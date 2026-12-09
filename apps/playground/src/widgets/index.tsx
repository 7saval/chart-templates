import { createWidgetRegistry, defineWidget, type WidgetProps } from '@dashboard/react'
import { builtinWidgets } from '@dashboard/widgets'

// 임시 위젯(bars, table). 표는 P2의 dashboard-grid로 교체한다. 나머지는 @dashboard/widgets 기본 위젯.

const nf = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 })
const fmt = (v: unknown) => (typeof v === 'number' ? nf.format(v) : String(v ?? '–'))
const dtf = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' })
const fmtCell = (v: unknown, dataType: string) =>
  dataType === 'date' && typeof v === 'string' && v.includes('T') ? dtf.format(new Date(v)) : fmt(v)

function Status({ status, error }: Pick<WidgetProps, 'status' | 'error'>) {
  if (status === 'loading') return <div className="pg-muted">불러오는 중…</div>
  if (status === 'error') return <div className="pg-error">오류: {error?.message}</div>
  return null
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

export const registry = createWidgetRegistry([
  ...builtinWidgets,
  defineWidget({ type: 'bars', component: BarsWidget, label: '막대' }),
  defineWidget({ type: 'table', component: TableWidget, label: '표' }),
  // 'grid' 템플릿용 임시 등록. dashboard-grid가 나오면 교체한다
  defineWidget({ type: 'grid', component: TableWidget, label: '그리드(임시)' }),
])
