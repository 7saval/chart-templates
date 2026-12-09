import {
  addFilter,
  addWidget,
  allWidgets,
  findFreeSpot,
  instantiateTemplate,
  nextId,
  nextWidgetId,
  replaceWidget,
  type DashboardSpec,
  type FilterOperator,
  type WidgetTemplate,
} from '@dashboard/core'

/**
 * 필터 위젯 컨트롤 → 새 필터의 연산자. 필터 위젯(@dashboard/widgets)의 options.control 계약을 따른다.
 * (편집기는 위젯 패키지를 import하지 않으므로 값만 맞춘다)
 */
const FILTER_OPERATOR_BY_CONTROL: Record<string, FilterOperator> = {
  date: 'eq',
  dateRange: 'between',
  combo: 'eq',
  multiCombo: 'in',
}

/** 제목 막대를 기본으로 켜는 위젯(텍스트·필터·빈 위젯은 자체 표시가 있어 끈다) */
const TITLED = new Set(['chart', 'kpi', 'grid', 'image'])

export type AddResult = { spec: DashboardSpec; id: string }

/**
 * 템플릿으로 위젯 추가.
 * - replaceId가 빈 위젯이면 그 자리를 교체한다(레이아웃 프리셋 자리표시자)
 * - at이 있으면 그 위치(드롭), 없으면 첫 빈 자리
 * - 필터 템플릿은 새 필터(FilterSpec)를 같이 만든다. 대상(targets)은 데이터 탭에서 지정한다
 */
export function addFromTemplate(
  spec: DashboardSpec,
  t: WidgetTemplate,
  opts: { replaceId?: string | null; at?: { x: number; y: number } } = {},
): AddResult {
  const id = nextWidgetId(spec)
  const size = t.defaults.size ?? { w: 4, h: 4 }
  let next = spec
  let options: Record<string, unknown> | undefined
  if (t.widgetType === 'filter') {
    const filterId = nextId(
      spec.filters.map((f) => f.id),
      'f',
    )
    const control = String(t.defaults.options.control ?? 'multiCombo')
    next = addFilter(next, {
      id: filterId,
      name: t.label,
      operator: FILTER_OPERATOR_BY_CONTROL[control] ?? 'in',
      values: [],
      targets: [],
    })
    options = { filterId }
  }
  const widget = instantiateTemplate(t, {
    id,
    position: { ...(opts.at ?? findFreeSpot(next, size)), ...size },
    ...(TITLED.has(t.widgetType) && { title: t.label }),
    ...(options && { options }),
  })
  const target = opts.replaceId ? allWidgets(next).find((w) => w.id === opts.replaceId) : undefined
  next = target?.type === 'empty' ? replaceWidget(next, target.id, widget) : addWidget(next, widget)
  return { spec: next, id }
}
