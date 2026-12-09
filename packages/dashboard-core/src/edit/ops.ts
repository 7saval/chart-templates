import type { DashboardSpec, FilterSpec, InteractionSpec, SlideSpec, WidgetLayout, WidgetSpec } from '../spec'

/**
 * Spec 편집 연산. 모두 순수 함수(입력 불변, 새 Spec 반환)이고, 바뀐 것이 없으면 입력을 그대로 돌려준다
 * (편집기 실행취소 기록이 빈 변경으로 쌓이지 않게).
 * 편집기 UI·명령형 handle·AI 패치가 같은 연산을 쓴다.
 * MVP는 슬라이드 1개 UI라 slideId를 생략하면 첫 슬라이드를 대상으로 한다.
 */

export class EditError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'EditError'
  }
}

export function allWidgets(spec: DashboardSpec): WidgetSpec[] {
  return spec.slides.flatMap((s) => s.widgets)
}

function slideIndex(spec: DashboardSpec, slideId?: string): number {
  if (slideId === undefined) return 0
  const i = spec.slides.findIndex((s) => s.id === slideId)
  if (i < 0) throw new EditError(`슬라이드가 없습니다: ${slideId}`)
  return i
}

function mapSlides(spec: DashboardSpec, fn: (s: SlideSpec, i: number) => SlideSpec): DashboardSpec {
  let changed = false
  const slides = spec.slides.map((s, i) => {
    const next = fn(s, i)
    if (next !== s) changed = true
    return next
  })
  return changed ? { ...spec, slides } : spec
}

/** prefix + 숫자로 아직 안 쓴 id를 만든다(w1, w2, …) */
export function nextId(taken: Iterable<string>, prefix: string): string {
  const set = new Set(taken)
  let n = 1
  while (set.has(`${prefix}${n}`)) n++
  return `${prefix}${n}`
}

export function nextWidgetId(spec: DashboardSpec, prefix = 'w'): string {
  return nextId(
    allWidgets(spec).map((w) => w.id),
    prefix,
  )
}

// ── 배치 ─────────────────────────────────────────

const overlaps = (a: Pick<WidgetLayout, 'x' | 'y' | 'w' | 'h'>, b: Pick<WidgetLayout, 'x' | 'y' | 'w' | 'h'>) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** w×h가 들어갈 첫 빈 자리(위→아래, 왼→오른). 위젯 사이 빈칸도 채운다. */
export function findFreeSpot(spec: DashboardSpec, size: { w: number; h: number }, slideId?: string): { x: number; y: number } {
  const slide = spec.slides[slideIndex(spec, slideId)]
  const cols = slide.grid.cols
  const w = Math.min(size.w, cols)
  const taken = slide.widgets.map((x) => x.layout)
  const bottom = taken.reduce((m, l) => Math.max(m, l.y + l.h), 0)
  for (let y = 0; y <= bottom; y++) {
    for (let x = 0; x + w <= cols; x++) {
      const cand = { x, y, w, h: size.h }
      if (!taken.some((l) => overlaps(cand, l))) return { x, y }
    }
  }
  return { x: 0, y: bottom }
}

/** 격자 드래그·리사이즈 결과 반영. 좌표가 같으면 그대로 */
export function applyLayouts(spec: DashboardSpec, layouts: ({ id: string } & Pick<WidgetLayout, 'x' | 'y' | 'w' | 'h'>)[]): DashboardSpec {
  const byId = new Map(layouts.map((l) => [l.id, l]))
  return mapSlides(spec, (slide) => {
    let changed = false
    const widgets = slide.widgets.map((w) => {
      const l = byId.get(w.id)
      if (!l || (l.x === w.layout.x && l.y === w.layout.y && l.w === w.layout.w && l.h === w.layout.h)) return w
      changed = true
      return { ...w, layout: { ...w.layout, x: l.x, y: l.y, w: l.w, h: l.h } }
    })
    return changed ? { ...slide, widgets } : slide
  })
}

// ── 위젯 ─────────────────────────────────────────

export function addWidget(spec: DashboardSpec, widget: WidgetSpec, slideId?: string): DashboardSpec {
  if (allWidgets(spec).some((w) => w.id === widget.id)) throw new EditError(`위젯 id 중복: ${widget.id}`)
  const si = slideIndex(spec, slideId)
  return mapSlides(spec, (s, i) => (i === si ? { ...s, widgets: [...s.widgets, widget] } : s))
}

/**
 * 위젯 수정. patch 객체(얕은 병합) 또는 updater 함수. id는 바꿀 수 없다.
 */
export function updateWidget(
  spec: DashboardSpec,
  id: string,
  patch: Partial<Omit<WidgetSpec, 'id'>> | ((w: WidgetSpec) => WidgetSpec),
): DashboardSpec {
  let found = false
  const next = mapSlides(spec, (s) => {
    const i = s.widgets.findIndex((w) => w.id === id)
    if (i < 0) return s
    found = true
    const cur = s.widgets[i]
    const upd = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch }
    if (upd.id !== id) throw new EditError('위젯 id는 바꿀 수 없습니다')
    if (upd === cur) return s
    const widgets = [...s.widgets]
    widgets[i] = upd
    return { ...s, widgets }
  })
  if (!found) throw new EditError(`위젯이 없습니다: ${id}`)
  return next
}

/** 지운 위젯을 가리키는 인터랙션 정리: 소스면 삭제, 대상이면 대상에서 제외, 대상이 비면 삭제 */
function pruneInteractions(interactions: InteractionSpec[], gone: Set<string>): InteractionSpec[] {
  let changed = false
  const out = interactions.flatMap((it) => {
    if (gone.has(it.source.widgetId)) {
      changed = true
      return []
    }
    const targets = it.action.targetWidgetIds.filter((t) => !gone.has(t))
    if (targets.length === it.action.targetWidgetIds.length) return [it]
    changed = true
    return targets.length === 0 ? [] : [{ ...it, action: { ...it.action, targetWidgetIds: targets } }]
  })
  return changed ? out : interactions
}

/** 위젯 삭제 + 그 위젯을 가리키는 인터랙션 정리 */
export function removeWidgets(spec: DashboardSpec, ids: string[]): DashboardSpec {
  const gone = new Set(ids)
  if (!allWidgets(spec).some((w) => gone.has(w.id))) return spec
  const slides = spec.slides.map((s) => (s.widgets.some((w) => gone.has(w.id)) ? { ...s, widgets: s.widgets.filter((w) => !gone.has(w.id)) } : s))
  return { ...spec, slides, interactions: pruneInteractions(spec.interactions, gone) }
}

/** 복제: 새 id, 원본 바로 아래 빈 자리. 인터랙션은 복제하지 않는다 */
export function duplicateWidget(spec: DashboardSpec, id: string, newId = nextWidgetId(spec)): DashboardSpec {
  const src = allWidgets(spec).find((w) => w.id === id)
  if (!src) throw new EditError(`위젯이 없습니다: ${id}`)
  const si = spec.slides.findIndex((s) => s.widgets.includes(src))
  const spot = findFreeSpot(spec, src.layout, spec.slides[si].id)
  const copy: WidgetSpec = { ...structuredClone(src), id: newId, layout: { ...src.layout, ...spot } }
  return addWidget(spec, copy, spec.slides[si].id)
}

/**
 * 자리 교체: 새 위젯이 기존 위젯의 위치·크기를 이어받는다(빈 위젯 자리표시자 → 템플릿 위젯).
 * 기존 위젯을 가리키던 인터랙션은 정리된다.
 */
export function replaceWidget(spec: DashboardSpec, oldId: string, widget: WidgetSpec): DashboardSpec {
  const old = allWidgets(spec).find((w) => w.id === oldId)
  if (!old) throw new EditError(`위젯이 없습니다: ${oldId}`)
  if (widget.id !== oldId && allWidgets(spec).some((w) => w.id === widget.id)) throw new EditError(`위젯 id 중복: ${widget.id}`)
  const placed: WidgetSpec = { ...widget, layout: { ...widget.layout, x: old.layout.x, y: old.layout.y, w: old.layout.w, h: old.layout.h } }
  const cleaned = widget.id === oldId ? spec : { ...spec, interactions: pruneInteractions(spec.interactions, new Set([oldId])) }
  return mapSlides(cleaned, (s) => {
    const i = s.widgets.findIndex((w) => w.id === oldId)
    if (i < 0) return s
    const widgets = [...s.widgets]
    widgets[i] = placed
    return { ...s, widgets }
  })
}

// ── 필터 ─────────────────────────────────────────

export function addFilter(spec: DashboardSpec, filter: FilterSpec): DashboardSpec {
  if (spec.filters.some((f) => f.id === filter.id)) throw new EditError(`필터 id 중복: ${filter.id}`)
  return { ...spec, filters: [...spec.filters, filter] }
}

export function updateFilter(spec: DashboardSpec, id: string, patch: Partial<Omit<FilterSpec, 'id'>>): DashboardSpec {
  const i = spec.filters.findIndex((f) => f.id === id)
  if (i < 0) throw new EditError(`필터가 없습니다: ${id}`)
  const filters = [...spec.filters]
  filters[i] = { ...filters[i], ...patch }
  return { ...spec, filters }
}

/** 이 필터를 쓰는 필터 위젯 id(삭제 확인용) */
export function widgetsUsingFilter(spec: DashboardSpec, filterId: string): string[] {
  return allWidgets(spec)
    .filter((w) => w.type === 'filter' && w.options.filterId === filterId)
    .map((w) => w.id)
}

/**
 * 필터 삭제. 이 필터를 쓰는 필터 위젯도 함께 지운다(남겨 두면 Spec 검증 실패).
 * 편집기는 widgetsUsingFilter로 먼저 확인을 받는다.
 */
export function removeFilter(spec: DashboardSpec, id: string): DashboardSpec {
  if (!spec.filters.some((f) => f.id === id)) return spec
  const withoutWidgets = removeWidgets(spec, widgetsUsingFilter(spec, id))
  return { ...withoutWidgets, filters: withoutWidgets.filters.filter((f) => f.id !== id) }
}

// ── 인터랙션 ─────────────────────────────────────────

export function addInteraction(spec: DashboardSpec, it: InteractionSpec): DashboardSpec {
  if (spec.interactions.some((x) => x.id === it.id)) throw new EditError(`인터랙션 id 중복: ${it.id}`)
  const ids = new Set(allWidgets(spec).map((w) => w.id))
  for (const ref of [it.source.widgetId, ...it.action.targetWidgetIds]) {
    if (!ids.has(ref)) throw new EditError(`없는 위젯: ${ref}`)
  }
  return { ...spec, interactions: [...spec.interactions, it] }
}

export function updateInteraction(spec: DashboardSpec, id: string, patch: Partial<Omit<InteractionSpec, 'id'>>): DashboardSpec {
  const i = spec.interactions.findIndex((x) => x.id === id)
  if (i < 0) throw new EditError(`인터랙션이 없습니다: ${id}`)
  const interactions = [...spec.interactions]
  interactions[i] = { ...interactions[i], ...patch }
  return { ...spec, interactions }
}

export function removeInteraction(spec: DashboardSpec, id: string): DashboardSpec {
  return spec.interactions.some((x) => x.id === id) ? { ...spec, interactions: spec.interactions.filter((x) => x.id !== id) } : spec
}

/** 이 위젯이 소스인 인터랙션 */
export function interactionsFrom(spec: DashboardSpec, widgetId: string): InteractionSpec[] {
  return spec.interactions.filter((it) => it.source.widgetId === widgetId)
}
