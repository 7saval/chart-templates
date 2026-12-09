import type { QueryResult } from '@dashboard/core'
import { firstSlot } from '../chart/prepare'
import type { FilterChoiceInput } from './options'

export type Choice = { value: unknown; label: string }

const norm = (c: FilterChoiceInput): Choice => (typeof c === 'object' ? { value: c.value, label: c.label } : { value: c, label: String(c) })

/**
 * 선택지 목록. 고정 choices가 있으면 그것, 없으면 바인딩 데이터의 category 컬럼(없으면 첫 컬럼) 값.
 * 현재 선택값이 목록에 없으면(데이터 로딩 전·데이터에서 사라진 값) 뒤에 붙여 보이게 한다.
 */
export function resolveChoices(
  choices: FilterChoiceInput[] | undefined,
  data: QueryResult | undefined,
  slots: Record<string, string[]> | undefined,
  selected: unknown[] = [],
): Choice[] {
  const out: Choice[] = []
  const seen = new Set<unknown>()
  const push = (c: Choice) => {
    if (c.value === null || c.value === undefined || c.value === '' || seen.has(c.value)) return
    seen.add(c.value)
    out.push(c)
  }
  if (choices?.length) choices.map(norm).forEach(push)
  else if (data) {
    const field = (slots && firstSlot(slots, 'category')) ?? data.columns[0]?.name
    if (field) for (const r of data.rows) push({ value: r[field], label: String(r[field]) })
  }
  for (const v of selected) push({ value: v, label: String(v) })
  return out
}

/** 다중 선택 요약 문구: 없음 → 전체, 1개 → 그 이름, 여러 개 → 'A 외 2' */
export function summarize(values: unknown[], choices: Choice[], allLabel: string): string {
  if (values.length === 0) return allLabel
  const label = (v: unknown) => choices.find((c) => c.value === v)?.label ?? String(v)
  return values.length === 1 ? label(values[0]) : `${label(values[0])} 외 ${values.length - 1}`
}

/** 다중 선택 토글. 결과는 선택지 순서를 따른다. */
export function toggleValue(values: unknown[], v: unknown, choices: Choice[]): unknown[] {
  const set = new Set(values)
  if (set.has(v)) set.delete(v)
  else set.add(v)
  const ordered = choices.map((c) => c.value).filter((x) => set.has(x))
  // 선택지에 없는 값(외부에서 넣은 값)은 뒤에 유지
  return [...ordered, ...[...set].filter((x) => !ordered.includes(x))]
}

/**
 * 기간 입력 → 필터 값. 둘 다 비면 [](전체), 하나만 있으면 null(아직 확정 아님), 둘 다 있으면 정렬된 [from, to].
 */
export function rangeValues(from: string, to: string): string[] | null {
  if (!from && !to) return []
  if (!from || !to) return null
  return from <= to ? [from, to] : [to, from]
}

/** 저장된 날짜 값을 입력 컨트롤 형식으로(월 단위면 'YYYY-MM') */
export function toInputDate(v: unknown, granularity: 'day' | 'month'): string {
  if (typeof v !== 'string') return ''
  return v.slice(0, granularity === 'month' ? 7 : 10)
}
