import {
  addFilter,
  allWidgets,
  nextId,
  updateFilter,
  updateWidget,
  widgetsUsingFilter,
  type ColumnMeta,
  type DashboardSpec,
  type DatasetMeta,
  type FilterOperator,
  type FilterSpec,
  type FilterTarget,
  type InteractionEvent,
  type InteractionSpec,
  type WidgetSpec,
} from '@dashboard/core'

/** 필터·연동 탭의 편집 규칙(순수 함수). 바뀐 게 없으면 입력을 그대로 돌려준다. */

/**
 * 필터 위젯 컨트롤 → 필터 연산자. 필터 위젯(@dashboard/widgets)의 options.control 계약을 따른다.
 * (편집기는 위젯 패키지를 import하지 않으므로 값만 맞춘다)
 */
export const FILTER_OPERATOR_BY_CONTROL: Record<string, FilterOperator> = {
  date: 'eq',
  dateRange: 'between',
  combo: 'eq',
  multiCombo: 'in',
}

export const EVENT_LABELS: Record<InteractionEvent, string> = {
  itemClick: '항목 클릭',
  rowClick: '행 클릭',
  select: '선택',
}

export const ACTION_LABELS: Record<InteractionSpec['action']['type'], string> = {
  filter: '필터(좁히기)',
  highlight: '강조만',
}

export function widgetLabel(w: WidgetSpec, typeLabel?: string): string {
  return w.title || `${typeLabel ?? w.type} ${w.id}`
}

// ── 필터 ─────────────────────────────────────────

/**
 * 필터 위젯의 입력 방식(control)과 필터 연산자를 맞춘다. 연산자가 바뀌면 값 모양도 달라지므로 기본값을 비운다.
 * 스타일 탭에서 입력 방식을 바꾼 뒤 호출한다.
 */
export function syncFilterOperators(spec: DashboardSpec): DashboardSpec {
  let next = spec
  for (const w of allWidgets(spec)) {
    if (w.type !== 'filter') continue
    const op = FILTER_OPERATOR_BY_CONTROL[String(w.options.control)]
    const f = next.filters.find((x) => x.id === w.options.filterId)
    if (op && f && f.operator !== op) next = updateFilter(next, f.id, { operator: op, values: [] })
  }
  return next
}

/**
 * 필터 위젯이 가리키는 필터를 바꾼다. filterId가 null이면 새 필터를 만든다(대상은 이전 필터에서 복사).
 * 이전 필터를 쓰는 위젯이 더 없으면 지운다(보이지 않는 필터가 남지 않게).
 */
export function relinkFilterWidget(spec: DashboardSpec, widgetId: string, filterId: string | null, newName = '새 필터'): DashboardSpec {
  const w = allWidgets(spec).find((x) => x.id === widgetId)
  if (!w) return spec
  const oldId = typeof w.options.filterId === 'string' ? w.options.filterId : undefined
  if (filterId !== null && filterId === oldId) return spec
  const old = spec.filters.find((f) => f.id === oldId)
  let next = spec
  let target = filterId
  if (target === null) {
    target = nextId(
      spec.filters.map((f) => f.id),
      'f',
    )
    next = addFilter(next, {
      id: target,
      name: newName,
      operator: FILTER_OPERATOR_BY_CONTROL[String(w.options.control)] ?? 'in',
      values: [],
      targets: old ? structuredClone(old.targets) : [],
    })
  }
  next = updateWidget(next, widgetId, (x) => ({ ...x, options: { ...x.options, filterId: target } }))
  if (oldId && widgetsUsingFilter(next, oldId).length === 0) {
    next = { ...next, filters: next.filters.filter((f) => f.id !== oldId) }
  }
  return next
}

/** 데이터셋별로 그 데이터셋을 쓰는 위젯 id(편집 중인 필터 위젯 자신은 뺀다) */
export function datasetUsage(spec: DashboardSpec, exceptWidgetId?: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const w of allWidgets(spec)) {
    if (!w.binding || w.id === exceptWidgetId) continue
    const list = out.get(w.binding.datasetId) ?? []
    list.push(w.id)
    out.set(w.binding.datasetId, list)
  }
  return out
}

/**
 * 필터를 걸 컬럼 추천. 같은 이름 컬럼 → 같은 타입의 차원 → 첫 차원 순.
 * 날짜 필터면 날짜 컬럼을 먼저 본다.
 */
export function suggestFilterField(ds: DatasetMeta, preferred: { name?: string; dataType?: ColumnMeta['dataType'] }): string | undefined {
  const byName = preferred.name ? ds.columns.find((c) => c.name === preferred.name) : undefined
  if (byName) return byName.name
  const dims = ds.columns.filter((c) => c.role === 'dimension')
  const sameType = preferred.dataType ? dims.find((c) => c.dataType === preferred.dataType) : undefined
  return (sameType ?? dims[0] ?? ds.columns[0])?.name
}

export function setFilterTarget(spec: DashboardSpec, filterId: string, datasetId: string, patch: Partial<Omit<FilterTarget, 'datasetId'>> | null): DashboardSpec {
  const f = spec.filters.find((x) => x.id === filterId)
  if (!f) return spec
  const i = f.targets.findIndex((t) => t.datasetId === datasetId)
  let targets: FilterTarget[]
  if (patch === null) {
    if (i < 0) return spec
    targets = f.targets.filter((_, j) => j !== i)
  } else if (i < 0) {
    if (!patch.field) return spec
    targets = [...f.targets, { datasetId, field: patch.field, ...(patch.asParam && { asParam: true }) }]
  } else {
    const t = { ...f.targets[i], ...patch }
    if (!t.asParam) delete t.asParam
    targets = f.targets.map((x, j) => (j === i ? t : x))
  }
  return updateFilter(spec, filterId, { targets })
}

/** 이 필터가 걸리는 위젯(대상 데이터셋을 쓰는 위젯. 필터 위젯 자신 제외) */
export function widgetsAffectedByFilter(spec: DashboardSpec, f: FilterSpec): WidgetSpec[] {
  const ds = new Set(f.targets.map((t) => t.datasetId))
  return allWidgets(spec).filter((w) => w.binding && ds.has(w.binding.datasetId) && !(w.type === 'filter' && w.options.filterId === f.id))
}

export function filterIssues(f: FilterSpec, metas: DatasetMeta[] | undefined): string[] {
  const out: string[] = []
  if (f.targets.length === 0) out.push('적용할 데이터셋을 하나 이상 고르세요')
  if (!metas) return out
  for (const t of f.targets) {
    const ds = metas.find((d) => d.id === t.datasetId)
    if (!ds) out.push(`없는 데이터셋: ${t.datasetId}`)
    else if (!ds.columns.some((c) => c.name === t.field)) out.push(`${ds.name || ds.id}: 없는 컬럼 ${t.field}`)
  }
  return out
}

// ── 연동(인터랙션) ─────────────────────────────────────────

/** 소스 위젯이 보낼 수 있는 컬럼 = 바인딩 슬롯에 넣은 컬럼(클릭된 행에 들어 있는 값) */
export function sourceFields(w: WidgetSpec): string[] {
  return w.binding ? [...new Set(Object.values(w.binding.slots).flat())] : []
}

/**
 * 새 연동. 대상은 소스와 같은 데이터셋을 쓰는 다른 위젯(없으면 비워 두고 탭에서 고르게 한다),
 * 필드는 소스의 첫 차원 슬롯 컬럼.
 */
export function newInteraction(spec: DashboardSpec, sourceId: string, event: InteractionEvent): InteractionSpec {
  const src = allWidgets(spec).find((w) => w.id === sourceId)
  const field = (src?.binding && (src.binding.slots.category?.[0] ?? sourceFields(src)[0])) || ''
  const targets = allWidgets(spec)
    .filter((w) => w.id !== sourceId && w.binding && w.binding.datasetId === src?.binding?.datasetId && w.type !== 'filter')
    .map((w) => w.id)
  return {
    id: nextId(
      spec.interactions.map((x) => x.id),
      'i',
    ),
    source: { widgetId: sourceId, event },
    action: { type: 'filter', targetWidgetIds: targets, field },
  }
}

/** 연동 필드 변경. 대상 필드가 소스 필드와 같으면 sourceField를 생략한다 */
export function setInteractionFields(it: InteractionSpec, sourceField: string, targetField: string): InteractionSpec['action'] {
  const action = { ...it.action, field: targetField || sourceField }
  delete action.sourceField
  if (sourceField && sourceField !== action.field) action.sourceField = sourceField
  return action
}

export function interactionIssues(spec: DashboardSpec, it: InteractionSpec, metas: DatasetMeta[] | undefined): string[] {
  const out: string[] = []
  const widgets = new Map(allWidgets(spec).map((w) => [w.id, w]))
  if (it.action.targetWidgetIds.length === 0) out.push('대상 위젯을 하나 이상 고르세요')
  if (!it.action.field) out.push('보낼 컬럼을 고르세요')
  const src = widgets.get(it.source.widgetId)
  const sf = it.action.sourceField ?? it.action.field
  if (src && sf && !sourceFields(src).includes(sf)) out.push(`소스 위젯 데이터에 ${sf} 컬럼이 없습니다`)
  for (const id of it.action.targetWidgetIds) {
    const w = widgets.get(id)
    if (!w) {
      out.push(`없는 위젯: ${id}`)
      continue
    }
    if (it.action.type === 'filter') {
      if (!w.binding) out.push(`${widgetLabel(w)}: 데이터가 연결되지 않았습니다`)
      else {
        const ds = metas?.find((d) => d.id === w.binding!.datasetId)
        if (ds && it.action.field && !ds.columns.some((c) => c.name === it.action.field)) {
          out.push(`${widgetLabel(w)}: 데이터셋에 ${it.action.field} 컬럼이 없습니다`)
        }
      }
    }
  }
  return out
}
