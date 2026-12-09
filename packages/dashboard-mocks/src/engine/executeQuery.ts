import type { ColumnMeta, FilterSpec, QueryRequest, QueryResult } from '@dashboard/core'
import type { MemoryDataset, Row } from '../data/types'

/** 서버 기본값과 같다(7장: 쿼리 결과 10,000행). */
export const DEFAULT_MAX_ROWS = 10_000

export class QueryError extends Error {
  constructor(
    readonly code: 'dataset_not_found' | 'unknown_field' | 'invalid_request',
    message: string,
  ) {
    super(message)
    this.name = 'QueryError'
  }
}

/**
 * 메모리 쿼리 엔진. 서버 쿼리 엔진(9.5)과 같은 의미를 따른다.
 *
 * 1. 필터(WHERE) — 이 데이터셋 target만
 * 2. 선택 컬럼 = slots 값(순서 유지, 중복 제거). slots가 없으면 전체 컬럼
 * 3. aggregation이 있으면 선택 컬럼 중 dimension으로 GROUP BY, measure를 집계
 * 4. sort → limit → maxRows(초과 시 truncated)
 *
 * params는 SQL 바인드 변수용이라 메모리 데이터셋에서는 무시한다.
 */
export function executeQuery(
  dataset: MemoryDataset,
  req: QueryRequest,
  opts: { maxRows?: number } = {},
): QueryResult {
  const maxRows = opts.maxRows ?? DEFAULT_MAX_ROWS
  const colByName = new Map(dataset.meta.columns.map((c) => [c.name, c]))
  const requireField = (name: string): ColumnMeta => {
    const col = colByName.get(name)
    if (!col) throw new QueryError('unknown_field', `알 수 없는 필드: ${name}`)
    return col
  }

  // 1. 필터
  let rows = dataset.rows
  for (const f of req.filters) {
    for (const t of f.targets) {
      if (t.datasetId !== dataset.meta.id || t.asParam) continue
      requireField(t.field)
      rows = rows.filter((r) => matches(r[t.field], f))
    }
  }

  // 2. 선택 컬럼
  const selected: ColumnMeta[] = req.slots
    ? [...new Set(Object.values(req.slots).flat())].map(requireField)
    : dataset.meta.columns
  if (selected.length === 0) throw new QueryError('invalid_request', 'slots에 컬럼이 없습니다')

  // 3. 집계 or 투영
  let out: Row[]
  if (req.aggregation) {
    const dims = selected.filter((c) => c.role === 'dimension')
    const measures = selected.filter((c) => c.role === 'measure')
    const groups = new Map<string, Row[]>()
    for (const r of rows) {
      const key = JSON.stringify(dims.map((d) => r[d.name]))
      const g = groups.get(key)
      if (g) g.push(r)
      else groups.set(key, [r])
    }
    out = [...groups.values()].map((g) => {
      const row: Row = {}
      for (const d of dims) row[d.name] = g[0][d.name]
      for (const m of measures) row[m.name] = aggregate(req.aggregation!, g.map((r) => r[m.name]))
      return row
    })
  } else {
    out = rows.map((r) => Object.fromEntries(selected.map((c) => [c.name, r[c.name]])))
  }

  // 4. 정렬
  if (req.sort?.length) {
    for (const s of req.sort) requireField(s.field)
    out = [...out].sort((a, b) => {
      for (const s of req.sort!) {
        const c = compare(a[s.field], b[s.field])
        if (c !== 0) return s.order === 'asc' ? c : -c
      }
      return 0
    })
  }

  if (req.limit !== undefined) out = out.slice(0, req.limit)
  const truncated = out.length > maxRows
  if (truncated) out = out.slice(0, maxRows)

  return { columns: selected, rows: out, truncated }
}

function matches(value: unknown, f: FilterSpec): boolean {
  const v = f.values
  const cmp = (bound: unknown) => compare(truncateDate(value, bound), bound)
  switch (f.operator) {
    case 'eq':
      return cmp(v[0]) === 0
    case 'in':
      return v.some((x) => cmp(x) === 0)
    case 'gte':
      return cmp(v[0]) >= 0
    case 'lte':
      return cmp(v[0]) <= 0
    case 'between':
      return cmp(v[0]) >= 0 && cmp(v[1]) <= 0
  }
}

const DATE_BOUND = /^\d{4}-\d{2}(-\d{2})?$/
const DATE_VALUE = /^\d{4}-\d{2}/

/**
 * 날짜 필터 값은 그 값의 정밀도로 비교한다(core FilterSpec 규칙).
 * '2026-03'(월)은 2026-03-xx 전체, '2026-03-15'(일)는 그날의 모든 시각과 같다.
 * 그래서 between ['2026-03-01', '2026-03-15']는 15일 23시 데이터도 포함한다.
 */
function truncateDate(value: unknown, bound: unknown): unknown {
  if (typeof value !== 'string' || typeof bound !== 'string') return value
  if (!DATE_BOUND.test(bound) || !DATE_VALUE.test(value)) return value
  return value.slice(0, bound.length)
}

/** 숫자는 수치 비교, 그 외는 문자열 비교(ISO 날짜 포함). null은 가장 작다. */
function compare(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a === null || a === undefined) return -1
  if (b === null || b === undefined) return 1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  const sa = String(a)
  const sb = String(b)
  return sa < sb ? -1 : sa > sb ? 1 : 0
}

function aggregate(fn: NonNullable<QueryRequest['aggregation']>, values: unknown[]): number | null {
  if (fn === 'count') return values.length
  const nums = values.filter((v): v is number => typeof v === 'number')
  if (nums.length === 0) return null
  switch (fn) {
    case 'sum':
      return nums.reduce((s, n) => s + n, 0)
    case 'avg':
      return nums.reduce((s, n) => s + n, 0) / nums.length
    case 'min':
      return Math.min(...nums)
    case 'max':
      return Math.max(...nums)
  }
}
