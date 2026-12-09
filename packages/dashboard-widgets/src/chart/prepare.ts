import type { ColumnMeta, Highlight, QueryResult } from '@dashboard/core'

export type Row = Record<string, unknown>

/** 빌더 공통 입력 */
export type ChartInput = {
  data: QueryResult
  slots: Record<string, string[]>
  highlights: Highlight[]
}

export const DIMMED_OPACITY = 0.25

export function columnLabel(data: QueryResult, name: string): string {
  return data.columns.find((c: ColumnMeta) => c.name === name)?.label ?? name
}

/**
 * 카테고리 축 라벨 포맷. date 컬럼은 시각이 있으면 'MM-DD HH:mm', 없으면 그대로(YYYY-MM-DD).
 * ISO 문자열을 그대로 쓰면 라벨이 길어 플롯 영역이 눌린다.
 */
export function categoryFormatter(data: QueryResult, field: string | undefined): (v: unknown) => string {
  const col = field ? data.columns.find((c) => c.name === field) : undefined
  if (col?.dataType !== 'date') return (v) => String(v ?? '')
  return (v) => {
    const s = String(v ?? '')
    if (!s.includes('T')) return s
    const d = new Date(s)
    if (Number.isNaN(d.getTime())) return s
    const p = (n: number) => String(n).padStart(2, '0')
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
  }
}

export function slot(slots: Record<string, string[]>, name: string): string[] {
  return slots[name] ?? []
}

export function firstSlot(slots: Record<string, string[]>, name: string): string | undefined {
  return slots[name]?.[0]
}

/** 행 등장 순서를 유지한 고유값 */
export function uniqueValues(rows: Row[], field: string): unknown[] {
  const seen = new Set<string>()
  const out: unknown[] = []
  for (const r of rows) {
    const key = JSON.stringify(r[field] ?? null)
    if (!seen.has(key)) {
      seen.add(key)
      out.push(r[field])
    }
  }
  return out
}

export function toNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v)
  return null
}

/** 강조가 하나라도 있으면 매칭되지 않는 행은 흐리게 */
export function isDimmed(row: Row, highlights: Highlight[]): boolean {
  if (highlights.length === 0) return false
  return !highlights.some((h) => h.values.some((v) => Object.is(row[h.field], v)))
}

/** ECharts 데이터 항목. row는 클릭 시 emit할 원본 행 */
export type Item = { value: number | null; name?: string; row: Row; itemStyle?: { opacity: number } }

export function item(value: number | null, row: Row, highlights: Highlight[], name?: string): Item {
  const it: Item = { value, row }
  if (name !== undefined) it.name = name
  if (isDimmed(row, highlights)) it.itemStyle = { opacity: DIMMED_OPACITY }
  return it
}

export type CategorySeries = { name: string; field: string; items: Item[] }

/**
 * category × (value 여러 개 | series 피벗) → 시리즈 목록.
 * - series 슬롯이 있으면 첫 value를 series 값마다 나눈다(피벗)
 * - 없으면 value 컬럼마다 시리즈 하나
 * 빈 칸(해당 조합 행 없음)은 null.
 */
export function categorySeries(input: ChartInput): { categories: unknown[]; series: CategorySeries[] } {
  const { data, slots, highlights } = input
  const cat = firstSlot(slots, 'category')
  if (!cat) return { categories: [], series: [] }
  const categories = uniqueValues(data.rows, cat)
  const catKey = (v: unknown) => JSON.stringify(v ?? null)
  const seriesField = firstSlot(slots, 'series')
  const valueFields = slot(slots, 'value')

  if (seriesField && valueFields.length > 0) {
    const vf = valueFields[0]
    const names = uniqueValues(data.rows, seriesField)
    const index = new Map<string, Row>()
    for (const r of data.rows) index.set(`${catKey(r[cat])}|${catKey(r[seriesField])}`, r)
    return {
      categories,
      series: names.map((sn) => ({
        name: String(sn),
        field: vf,
        items: categories.map((c) => {
          const r = index.get(`${catKey(c)}|${catKey(sn)}`)
          return r ? item(toNumber(r[vf]), r, highlights) : { value: null, row: { [cat]: c, [seriesField]: sn } }
        }),
      })),
    }
  }

  const byCat = new Map<string, Row>()
  for (const r of data.rows) if (!byCat.has(catKey(r[cat]))) byCat.set(catKey(r[cat]), r)
  return {
    categories,
    series: valueFields.map((vf) => ({
      name: columnLabel(data, vf),
      field: vf,
      items: categories.map((c) => {
        const r = byCat.get(catKey(c))!
        return item(toNumber(r[vf]), r, highlights)
      }),
    })),
  }
}

/** 100% 누적: 같은 category 안에서 시리즈 합이 100이 되게 변환 */
export function toPercent(series: CategorySeries[]): CategorySeries[] {
  const n = series[0]?.items.length ?? 0
  const totals = Array.from({ length: n }, (_, i) => series.reduce((s, se) => s + Math.abs(se.items[i].value ?? 0), 0))
  return series.map((se) => ({
    ...se,
    items: se.items.map((it, i) => ({
      ...it,
      value: it.value === null || totals[i] === 0 ? null : (it.value / totals[i]) * 100,
    })),
  }))
}
