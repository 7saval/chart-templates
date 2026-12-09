import { formatValue, type ColumnMeta, type FormatSpec, type Highlight } from '@dashboard/core'
import type { FooterAggregation, GridOptions } from './options'

export type Row = Record<string, unknown>

export type GridColumn = {
  name: string
  label: string
  dataType: ColumnMeta['dataType']
  align: 'left' | 'center' | 'right'
  width?: number
  footer?: FooterAggregation
  format: (v: unknown) => string
}

/** date 컬럼 기본 포맷: 시각이 있으면 'YYYY-MM-DD HH:mm', 날짜만 있으면 그대로 */
function defaultFormat(dataType: ColumnMeta['dataType']): (v: unknown) => string {
  if (dataType === 'number') return (v) => formatValue(v, 'auto')
  if (dataType === 'date') return (v) => (typeof v === 'string' && v.includes('T') ? formatValue(v, 'datetime') : formatValue(v, 'auto'))
  if (dataType === 'boolean') return (v) => (v === true ? '예' : v === false ? '아니오' : '–')
  return (v) => formatValue(v, 'auto')
}

/** 결과 컬럼 + 옵션 → 표시 컬럼(순서는 결과 컬럼 = 슬롯 순서) */
export function resolveColumns(columns: ColumnMeta[], options: GridOptions['columns'] = {}): GridColumn[] {
  return columns
    .filter((c) => !options[c.name]?.hidden)
    .map((c) => {
      const o = options[c.name] ?? {}
      const spec: FormatSpec | undefined = o.format
      return {
        name: c.name,
        label: o.label ?? c.label ?? c.name,
        dataType: c.dataType,
        align: o.align ?? (c.dataType === 'number' ? 'right' : 'left'),
        ...(o.width !== undefined && { width: o.width }),
        ...(o.footer && { footer: o.footer }),
        format: spec ? (v: unknown) => formatValue(v, spec) : defaultFormat(c.dataType),
      }
    })
}

export type SortState = { field: string; order: 'asc' | 'desc' } | null

/** 헤더 클릭: 없음 → 오름차순 → 내림차순 → 없음(서버 정렬 순서) */
export function nextSort(current: SortState, field: string): SortState {
  if (current?.field !== field) return { field, order: 'asc' }
  return current.order === 'asc' ? { field, order: 'desc' } : null
}

const collator = new Intl.Collator('ko-KR', { numeric: true })

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return collator.compare(String(a), String(b))
}

/** 안정 정렬. null·빈 값은 방향과 상관없이 항상 뒤로 */
export function sortRows(rows: Row[], sort: SortState): Row[] {
  if (!sort) return rows
  const dir = sort.order === 'asc' ? 1 : -1
  const empty = (v: unknown) => v === null || v === undefined || v === ''
  return rows
    .map((r, i) => [r, i] as const)
    .sort(([a, ia], [b, ib]) => {
      const va = a[sort.field]
      const vb = b[sort.field]
      if (empty(va) || empty(vb)) return empty(va) === empty(vb) ? ia - ib : empty(va) ? 1 : -1
      return compareValues(va, vb) * dir || ia - ib
    })
    .map(([r]) => r)
}

/** 하단 합계 행 값. 숫자가 아닌 값은 건너뛰고(count 제외), 숫자가 하나도 없으면 null */
export function footerValue(rows: Row[], field: string, agg: FooterAggregation): number | null {
  if (agg === 'count') return rows.filter((r) => r[field] !== null && r[field] !== undefined && r[field] !== '').length
  const nums = rows.map((r) => r[field]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  if (nums.length === 0) return null
  switch (agg) {
    case 'sum':
      return nums.reduce((a, b) => a + b, 0)
    case 'avg':
      return nums.reduce((a, b) => a + b, 0) / nums.length
    case 'min':
      return Math.min(...nums)
    case 'max':
      return Math.max(...nums)
  }
}

export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / size))
}

/** 가상 스크롤에서 그릴 행 범위 [start, end) */
export function visibleRange(scrollTop: number, viewport: number, rowHeight: number, total: number, overscan = 8) {
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan)
  const end = Math.min(total, Math.ceil((scrollTop + viewport) / rowHeight) + overscan)
  return { start, end }
}

export function matchesAny(row: Row, marks: Highlight[]): boolean {
  return marks.some((h) => h.values.includes(row[h.field]))
}
