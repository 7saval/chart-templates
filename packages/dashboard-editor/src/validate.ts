import { allWidgets, dashboardSpecSchema, issueMessage, type DashboardSpec, type DatasetMeta, type WidgetSpec } from '@dashboard/core'
import type { WidgetRegistry } from '@dashboard/react'
import { checkBinding } from './binding'
import { filterIssues, interactionIssues, widgetLabel } from './links'
import type { InspectorTab } from './store'

/** 저장 전 점검 결과. error는 저장을 막고 warning은 알리기만 한다 */
export type EditorIssue = {
  level: 'error' | 'warning'
  message: string
  /** 클릭하면 이 위젯을 선택하고 tab을 연다 */
  widgetId?: string
  tab?: InspectorTab
}

/**
 * 대시보드 전체 점검.
 * 1. 위젯별: 알 수 없는 종류, 옵션(optionsSchema), 데이터 연결(슬롯·컬럼), 필터 연결·대상
 * 2. 연동: 대상·컬럼
 * 3. Spec 스키마(dashboardSpecSchema): 위에서 못 잡은 구조 문제. 같은 내용을 두 번 알리지 않게 위에서 다룬 경로는 건너뛴다
 * metas(데이터셋 목록)가 없으면 컬럼 존재 여부는 보지 않는다.
 */
export function validateDashboard(spec: DashboardSpec, registry: WidgetRegistry, metas?: DatasetMeta[]): EditorIssue[] {
  const out: EditorIssue[] = []
  const widgets = allWidgets(spec)
  const label = (w: WidgetSpec) => widgetLabel(w, registry.get(w.type)?.label)
  const reportedFilters = new Set<string>()

  for (const w of widgets) {
    const def = registry.get(w.type)
    const name = label(w)
    const err = (message: string, tab: InspectorTab) => out.push({ level: 'error', message: `${name}: ${message}`, widgetId: w.id, tab })
    if (!def) {
      err(`알 수 없는 위젯 종류(${w.type})`, 'basic')
      continue
    }
    if (w.type === 'empty') {
      out.push({ level: 'warning', message: `${name}: 빈 칸입니다(뷰어에서는 비어 보입니다)`, widgetId: w.id, tab: 'basic' })
      continue
    }

    const parsed = def.optionsSchema?.safeParse(w.options)
    if (parsed && !parsed.success) {
      const issues = (parsed.error as { issues?: Parameters<typeof issueMessage>[0][] } | undefined)?.issues ?? []
      for (const i of issues) {
        // 필터 위젯의 filterId는 아래 필터 점검이 알린다
        if (w.type === 'filter' && i.path?.[0] === 'filterId') continue
        err(`옵션 ${issueMessage(i)}`, 'style')
      }
      if (issues.length === 0) err('옵션이 올바르지 않습니다', 'style')
    }

    const slots = def.slotsFor?.(w.options) ?? []
    if (w.binding) {
      const ds = metas?.find((d) => d.id === w.binding!.datasetId)
      if (metas && !ds) err(`없는 데이터셋(${w.binding.datasetId})`, 'data')
      for (const m of checkBinding(slots, w.binding, ds)) err(m, 'data')
    } else if (slots.some((s) => s.min > 0)) {
      err('데이터를 연결하세요', 'data')
    }

    if (w.type === 'filter') {
      const f = spec.filters.find((x) => x.id === w.options.filterId)
      if (!f) err('연결된 필터가 없습니다', 'filter')
      else if (!reportedFilters.has(f.id)) {
        reportedFilters.add(f.id)
        for (const m of filterIssues(f, metas)) err(`필터 '${f.name || f.id}' ${m}`, 'filter')
      }
    }
  }

  const usedFilters = new Set(widgets.filter((w) => w.type === 'filter').map((w) => w.options.filterId))
  for (const f of spec.filters) {
    if (!usedFilters.has(f.id)) {
      // 필터 위젯 없이 Spec에만 있는 필터(호스트가 코드로 값을 넣는 경우)도 대상은 있어야 한다
      for (const m of filterIssues(f, metas)) out.push({ level: 'error', message: `필터 '${f.name || f.id}': ${m}` })
      out.push({ level: 'warning', message: `필터 '${f.name || f.id}': 이 필터를 쓰는 필터 위젯이 없습니다` })
    }
  }

  for (const it of spec.interactions) {
    const src = widgets.find((w) => w.id === it.source.widgetId)
    const prefix = src ? `${label(src)} 연동` : `연동 ${it.id}`
    for (const m of interactionIssues(spec, it, metas)) {
      out.push({ level: 'error', message: `${prefix}: ${m}`, ...(src && { widgetId: src.id, tab: 'link' as const }) })
    }
  }

  const parsed = dashboardSpecSchema.safeParse(spec)
  if (!parsed.success) {
    for (const i of parsed.error.issues) {
      const p = i.path
      if (p[0] === 'filters' && p[2] === 'targets') continue
      if (p[0] === 'interactions' && (p[2] === 'action' || p.length === 2)) continue
      if (p[0] === 'slides' && p[2] === 'widgets' && typeof p[1] === 'number' && typeof p[3] === 'number') {
        const w = spec.slides[p[1]]?.widgets[p[3]]
        if (p[4] === 'options' || p[4] === 'binding') continue
        if (w) {
          out.push({ level: 'error', message: `${label(w)}: ${issueMessage({ ...i, path: p.slice(4) })}`, widgetId: w.id, tab: 'basic' })
          continue
        }
      }
      out.push({ level: 'error', message: issueMessage(i) })
    }
  }

  // 같은 문장은 한 번만
  const seen = new Set<string>()
  return out.filter((x) => (seen.has(x.message) ? false : (seen.add(x.message), true)))
}

export const countErrors = (issues: EditorIssue[]) => issues.filter((i) => i.level === 'error').length
