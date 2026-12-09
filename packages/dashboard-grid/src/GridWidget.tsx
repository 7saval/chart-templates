import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { defineWidget, widgetStateView, type WidgetProps } from '@dashboard/react'
import { formatValue, GRID_SLOTS, toFormSchema, type QueryResult } from '@dashboard/core'
import { footerValue, matchesAny, nextSort, pageCount, resolveColumns, sortRows, visibleRange, type Row, type SortState } from './model'
import { gridOptionsSchema, type GridOptions } from './options'

const ROW_HEIGHT = { compact: 28, normal: 34 } as const
const DEFAULT_PAGE_SIZE = 50
/** 크기를 아직 모를 때(첫 렌더·테스트 환경) 그릴 높이 */
const FALLBACK_VIEWPORT = 600
const FOOTER_LABEL: Record<string, string> = { sum: '합계', avg: '평균', min: '최소', max: '최대', count: '건수' }

function GridWidget({ widget, data, status, error, isFetching, highlights, selections, emit }: WidgetProps<GridOptions>) {
  const state = widgetStateView({ status, error, data })
  if (state) return state
  if (!data) return null
  return <Grid options={widget.options} data={data} isFetching={isFetching} highlights={highlights} selections={selections} emit={emit} />
}

type GridProps = Pick<WidgetProps<GridOptions>, 'isFetching' | 'highlights' | 'selections' | 'emit'> & {
  options: GridOptions
  data: QueryResult
}

function Grid({ options: o, data, isFetching, highlights, selections, emit }: GridProps) {
  const columns = useMemo(() => resolveColumns(data.columns, o.columns), [data.columns, o.columns])
  const [sort, setSort] = useState<SortState>(null)
  const rows = useMemo(() => sortRows(data.rows, sort), [data.rows, sort])
  const hasFooter = columns.some((c) => c.footer)
  const footer = useMemo(
    () => (hasFooter ? Object.fromEntries(columns.filter((c) => c.footer).map((c) => [c.name, footerValue(data.rows, c.name, c.footer!)])) : {}),
    [hasFooter, columns, data.rows],
  )

  // 페이지: 데이터나 정렬이 바뀌면 첫 페이지로(상태에 기준값을 같이 들고 비교)
  const paged = o.mode === 'paged'
  const pageSize = o.pageSize ?? DEFAULT_PAGE_SIZE
  const pages = pageCount(rows.length, pageSize)
  const [pageState, setPageState] = useState({ rows, page: 0 })
  const page = pageState.rows === rows ? Math.min(pageState.page, pages - 1) : 0
  const setPage = (p: number) => setPageState({ rows, page: Math.max(0, Math.min(pages - 1, p)) })

  // 가상 스크롤
  const rowHeight = ROW_HEIGHT[o.density ?? 'normal']
  const scroller = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)
  useLayoutEffect(() => {
    const el = scroller.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => setViewport(el.clientHeight || FALLBACK_VIEWPORT))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const base = paged ? page * pageSize : 0
  const slice = paged ? rows.slice(base, base + pageSize) : rows
  const { start, end } = paged ? { start: 0, end: slice.length } : visibleRange(scrollTop, viewport, rowHeight, slice.length)
  const visible = slice.slice(start, end)

  const sortable = o.sortable !== false
  const onSort = (field: string) => {
    setSort(nextSort(sort, field))
    if (scroller.current) scroller.current.scrollTop = 0
  }
  const onKey = (e: KeyboardEvent, row: Row) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      emit('rowClick', row)
    }
  }
  const colSpan = columns.length + (o.rowNumbers ? 1 : 0)

  return (
    <div className="dbd-grid-widget" data-fetching={isFetching || undefined} data-density={o.density ?? 'normal'}>
      <div className="dbd-grid-scroll" ref={scroller} onScroll={paged ? undefined : (e) => setScrollTop(e.currentTarget.scrollTop)}>
        <table className="dbd-table" data-striped={o.striped || undefined} aria-rowcount={rows.length + 1} style={{ ['--dbd-row-h' as string]: `${rowHeight}px` }}>
          <colgroup>
            {o.rowNumbers && <col style={{ width: 52 }} />}
            {columns.map((c) => (
              <col key={c.name} style={c.width ? { width: c.width } : undefined} />
            ))}
          </colgroup>
          <thead>
            <tr>
              {o.rowNumbers && <th className="dbd-table__num" aria-label="번호" />}
              {columns.map((c) => {
                const active = sort?.field === c.name ? sort.order : undefined
                return (
                  <th
                    key={c.name}
                    data-align={c.align}
                    aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : undefined}
                  >
                    {sortable ? (
                      <button type="button" className="dbd-table__sort" onClick={() => onSort(c.name)} title={`${c.label} 정렬`}>
                        <span className="dbd-table__label">{c.label}</span>
                        <span className="dbd-table__arrow" aria-hidden="true">
                          {active === 'asc' ? '▲' : active === 'desc' ? '▼' : ''}
                        </span>
                      </button>
                    ) : (
                      <span className="dbd-table__label">{c.label}</span>
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {start > 0 && (
              <tr aria-hidden="true" className="dbd-table__spacer">
                <td colSpan={colSpan} style={{ height: start * rowHeight }} />
              </tr>
            )}
            {visible.map((r, i) => {
              const index = base + start + i
              return (
                <tr
                  key={index}
                  aria-rowindex={index + 2}
                  tabIndex={0}
                  data-odd={index % 2 === 1 || undefined}
                  data-hl={matchesAny(r, highlights) || undefined}
                  data-selected={matchesAny(r, selections) || undefined}
                  onClick={() => emit('rowClick', r)}
                  onKeyDown={(e) => onKey(e, r)}
                >
                  {o.rowNumbers && <td className="dbd-table__num">{index + 1}</td>}
                  {columns.map((c) => {
                    const text = c.format(r[c.name])
                    return (
                      <td key={c.name} data-align={c.align} title={text}>
                        {text}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
            {end < slice.length && (
              <tr aria-hidden="true" className="dbd-table__spacer">
                <td colSpan={colSpan} style={{ height: (slice.length - end) * rowHeight }} />
              </tr>
            )}
          </tbody>
          {hasFooter && (
            <tfoot>
              <tr>
                {o.rowNumbers && <td className="dbd-table__num" />}
                {columns.map((c, i) => {
                  const showLabel = i === 0 && !c.footer
                  return (
                    <td key={c.name} data-align={c.align} title={c.footer ? FOOTER_LABEL[c.footer] : undefined}>
                      {showLabel
                        ? (o.footerLabel ?? '합계')
                        : c.footer
                          ? c.footer === 'count'
                            ? formatValue(footer[c.name], 'integer')
                            : c.format(footer[c.name])
                          : ''}
                    </td>
                  )
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {(paged || data.truncated) && (
        <div className="dbd-grid-bar">
          {data.truncated && <span className="dbd-grid-bar__warn">최대 행 수를 넘어 일부만 표시합니다</span>}
          {paged && (
            <nav className="dbd-pager" aria-label="페이지">
              <span className="dbd-pager__info">
                {rows.length === 0 ? 0 : base + 1}–{Math.min(base + pageSize, rows.length)} / {rows.length.toLocaleString('ko-KR')}
              </span>
              <button type="button" onClick={() => setPage(0)} disabled={page === 0} aria-label="첫 페이지">
                «
              </button>
              <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="이전 페이지">
                ‹
              </button>
              <span className="dbd-pager__page">
                {page + 1} / {pages}
              </span>
              <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="다음 페이지">
                ›
              </button>
              <button type="button" onClick={() => setPage(pages - 1)} disabled={page >= pages - 1} aria-label="마지막 페이지">
                »
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}

export const gridWidget = defineWidget<GridOptions>({
  type: 'grid',
  label: '표',
  component: GridWidget,
  optionsSchema: gridOptionsSchema,
  optionsForm: toFormSchema(gridOptionsSchema),
  slotsFor: () => GRID_SLOTS,
  events: ['rowClick'],
})
