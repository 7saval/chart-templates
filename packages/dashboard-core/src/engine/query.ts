import type { QueryRequest } from '../adapters'
import type { DashboardSpec, FilterSpec, WidgetSpec } from '../spec'
import type { RuntimeState } from './state'

export function findWidget(spec: DashboardSpec, widgetId: string): WidgetSpec | undefined {
  for (const slide of spec.slides) {
    const w = slide.widgets.find((x) => x.id === widgetId)
    if (w) return w
  }
  return undefined
}

/** 값 개수가 연산자에 맞지 않으면 "필터 없음"으로 본다(빈 다중선택 = 전체). */
function isActive(operator: FilterSpec['operator'], values: unknown[]): boolean {
  if (values.length === 0) return false
  if (operator === 'between') return values.length === 2
  if (operator === 'in') return true
  return values.length === 1
}

/**
 * 위젯 하나의 쿼리 요청을 계산한다. 바인딩이 없으면 null(텍스트·이미지 등).
 *
 * 적용 순서
 * 1. params = Spec.params ← 런타임 params ← asParam 필터 값
 * 2. 전역 필터: 이 위젯 데이터셋을 대상으로 하는 것만, 해당 target으로 좁혀 전달
 * 3. 인터랙션 필터: 이 위젯을 target으로 하는 filter 인터랙션의 선택 값
 *
 * 필터 위젯(type 'filter')은 자기 필터(options.filterId)를 적용하지 않는다.
 * 선택지를 데이터셋에서 읽어올 때, 고른 값 때문에 선택지가 줄어들지 않게 하기 위해서다.
 */
export function buildQueryRequest(spec: DashboardSpec, widgetId: string, state: RuntimeState): QueryRequest | null {
  const widget = findWidget(spec, widgetId)
  const binding = widget?.binding
  if (!binding) return null
  const { datasetId } = binding
  const ownFilterId = widget.type === 'filter' ? widget.options.filterId : undefined

  const params: Record<string, unknown> = { ...spec.params, ...state.params }
  const filters: FilterSpec[] = []

  for (const f of spec.filters) {
    if (f.id === ownFilterId) continue
    const values = state.filterValues[f.id] ?? f.values
    if (!isActive(f.operator, values)) continue
    for (const t of f.targets) {
      if (t.datasetId !== datasetId) continue
      if (t.asParam) {
        params[t.field] = f.operator === 'in' || f.operator === 'between' ? values : values[0]
      } else {
        filters.push({ ...f, values, targets: [t] })
      }
    }
  }

  for (const it of spec.interactions) {
    if (it.action.type !== 'filter' || !it.action.targetWidgetIds.includes(widgetId)) continue
    const values = state.selections[it.id]
    if (!values || values.length === 0) continue
    filters.push({
      id: `interaction:${it.id}`,
      name: it.id,
      operator: values.length > 1 ? 'in' : 'eq',
      values,
      targets: [{ datasetId, field: it.action.field }],
    })
  }

  return {
    datasetId,
    params,
    filters,
    slots: binding.slots,
    ...(binding.aggregation && { aggregation: binding.aggregation }),
    ...(binding.sort && { sort: binding.sort }),
    ...(binding.limit !== undefined && { limit: binding.limit }),
  }
}

export type Highlight = { field: string; values: unknown[] }

/** highlight 인터랙션은 쿼리를 바꾸지 않고, 위젯이 강조할 값만 알려준다. */
export function getHighlights(spec: DashboardSpec, widgetId: string, state: RuntimeState): Highlight[] {
  const out: Highlight[] = []
  for (const it of spec.interactions) {
    if (it.action.type !== 'highlight' || !it.action.targetWidgetIds.includes(widgetId)) continue
    const values = state.selections[it.id]
    if (values && values.length > 0) out.push({ field: it.action.field, values })
  }
  return out
}

/**
 * 이 위젯이 소스인 인터랙션의 현재 선택 값. 소스 위젯이 "무엇이 선택됐는지" 표시하는 데 쓴다.
 * field는 소스 데이터 기준(sourceField ?? field).
 */
export function getSourceSelections(spec: DashboardSpec, widgetId: string, state: RuntimeState): Highlight[] {
  const out: Highlight[] = []
  for (const it of spec.interactions) {
    if (it.source.widgetId !== widgetId) continue
    const values = state.selections[it.id]
    if (values && values.length > 0) out.push({ field: it.action.sourceField ?? it.action.field, values })
  }
  return out
}

/**
 * 키 순서와 무관한 직렬화. TanStack Query 키 등 캐시 키로 쓴다.
 * undefined 속성은 생략한다(JSON과 동일).
 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(',')}}`
}
