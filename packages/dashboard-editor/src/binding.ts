import {
  suggestSlotMapping,
  validateSlotMapping,
  type Aggregation,
  type ColumnMeta,
  type DataBinding,
  type DatasetMeta,
  type SlotDef,
} from '@dashboard/core'

/** 데이터 탭의 바인딩 편집 규칙(순수 함수). 바뀐 게 없으면 입력을 그대로 돌려준다. */

export const AGGREGATION_LABELS: Record<Aggregation, string> = {
  sum: '합계',
  avg: '평균',
  min: '최소',
  max: '최대',
  count: '개수',
}

export const DATA_TYPE_LABELS: Record<ColumnMeta['dataType'], string> = {
  string: '문자',
  number: '숫자',
  date: '날짜',
  boolean: '참/거짓',
}

/** 컬럼이 슬롯의 역할·타입 조건에 맞는지 */
export function fitsSlot(slot: SlotDef, col: ColumnMeta): boolean {
  return (slot.role === 'any' || slot.role === col.role) && slot.accept.includes(col.dataType)
}

/** 처음 연결할 때 쓸 템플릿 기본값(템플릿이 데이터 없이 추가돼 바인딩에 못 담은 값) */
export type BindingDefaults = { aggregation?: Aggregation; limit?: number }

/**
 * 데이터셋을 고른다(바꾼다). 새 데이터셋에도 있고 조건에 맞는 컬럼은 남기고,
 * 비어 있는 필수 슬롯은 자동 매핑으로 채운다. 그래도 아무 슬롯도 안 채워졌으면(선택 슬롯만 있는 위젯)
 * 첫 슬롯에 맞는 컬럼 하나를 넣는다(쿼리는 컬럼이 하나 이상 필요).
 * 집계·제한은 유지(처음이면 템플릿 기본값), 없는 컬럼 정렬은 버린다.
 */
export function switchDataset(prev: DataBinding | undefined, ds: DatasetMeta, slots: SlotDef[], defaults: BindingDefaults = {}): DataBinding {
  if (prev?.datasetId === ds.id) return prev
  const byName = new Map(ds.columns.map((c) => [c.name, c]))
  const mapping: Record<string, string[]> = {}
  for (const s of slots) {
    const kept = (prev?.slots[s.name] ?? []).filter((n) => {
      const c = byName.get(n)
      return c !== undefined && fitsSlot(s, c)
    })
    if (kept.length > 0) mapping[s.name] = kept
  }
  for (const [name, cols] of Object.entries(suggestSlotMapping(slots, ds.columns))) {
    if (!mapping[name]) mapping[name] = cols
  }
  if (Object.keys(mapping).length === 0) {
    for (const s of slots) {
      const c = ds.columns.find((x) => fitsSlot(s, x))
      if (c) {
        mapping[s.name] = [c.name]
        break
      }
    }
  }
  const sort = prev?.sort?.filter((s) => byName.has(s.field))
  const aggregation = prev ? prev.aggregation : defaults.aggregation
  const limit = prev ? prev.limit : defaults.limit
  return {
    datasetId: ds.id,
    slots: mapping,
    ...(aggregation && { aggregation }),
    ...(sort && sort.length > 0 && { sort }),
    ...(limit !== undefined && { limit }),
  }
}

function withSlot(b: DataBinding, name: string, cols: string[]): DataBinding {
  const slots = { ...b.slots }
  if (cols.length > 0) slots[name] = cols
  else delete slots[name]
  return { ...b, slots }
}

/** 슬롯에 컬럼을 넣는다. 이미 있으면 그대로, 꽉 찼으면 max 1 슬롯만 교체(그 외는 그대로) */
export function addToSlot(b: DataBinding, slot: SlotDef, column: string): DataBinding {
  const cur = b.slots[slot.name] ?? []
  if (cur.includes(column)) return b
  if (cur.length >= slot.max) return slot.max === 1 ? withSlot(b, slot.name, [column]) : b
  return withSlot(b, slot.name, [...cur, column])
}

export function removeFromSlot(b: DataBinding, slotName: string, column: string): DataBinding {
  const cur = b.slots[slotName] ?? []
  if (!cur.includes(column)) return b
  return withSlot(
    b,
    slotName,
    cur.filter((c) => c !== column),
  )
}

/** 슬롯 안 순서 바꾸기(계열 순서 = 범례·색 순서) */
export function moveInSlot(b: DataBinding, slotName: string, from: number, to: number): DataBinding {
  const cur = [...(b.slots[slotName] ?? [])]
  if (from === to || from < 0 || to < 0 || from >= cur.length || to >= cur.length) return b
  const [c] = cur.splice(from, 1)
  cur.splice(to, 0, c)
  return withSlot(b, slotName, cur)
}

/**
 * 바인딩 점검. 슬롯 개수(validateSlotMapping) + 데이터셋에 없는 컬럼 + 역할·타입이 안 맞는 컬럼.
 * 데이터셋 메타를 아직 못 불러왔으면 개수만 본다.
 */
export function checkBinding(slots: SlotDef[], b: DataBinding, ds: DatasetMeta | undefined): string[] {
  const errors = validateSlotMapping(slots, b.slots)
  if (slots.length > 0 && Object.values(b.slots).every((c) => c.length === 0)) errors.push('슬롯에 컬럼을 하나 이상 넣으세요')
  if (!ds) return errors
  const byName = new Map(ds.columns.map((c) => [c.name, c]))
  for (const s of slots) {
    for (const n of b.slots[s.name] ?? []) {
      const c = byName.get(n)
      if (!c) errors.push(`${s.label}: 데이터셋에 없는 컬럼 ${n}`)
      else if (!fitsSlot(s, c)) errors.push(`${s.label}: ${c.label || c.name}은(는) 넣을 수 없는 컬럼`)
    }
  }
  for (const s of b.sort ?? []) {
    if (!byName.has(s.field)) errors.push(`정렬: 데이터셋에 없는 컬럼 ${s.field}`)
  }
  return errors
}

/** 정렬에 쓸 수 있는 컬럼 = 쿼리 결과에 나오는 컬럼(슬롯에 넣은 컬럼). 아무것도 안 넣었으면 전체 */
export function sortableColumns(b: DataBinding, ds: DatasetMeta): ColumnMeta[] {
  const picked = new Set(Object.values(b.slots).flat())
  return picked.size === 0 ? ds.columns : ds.columns.filter((c) => picked.has(c.name))
}
