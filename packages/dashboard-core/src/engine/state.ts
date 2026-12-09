import type { DashboardSpec, InteractionEvent } from '../spec'

/**
 * 뷰어 런타임 상태. Spec(설계도)과 분리된 "지금 사용자가 고른 값"이다.
 * 저장 대상이 아니며 인스턴스별 store가 들고 있는다.
 */
export type RuntimeState = {
  /** 필터 위젯이 바꾼 값. 없으면 Spec의 FilterSpec.values(기본값)를 쓴다. */
  filterValues: Record<string, unknown[]>
  /** 인터랙션 id → 소스 위젯에서 선택된 값. 비어 있으면 선택 없음. */
  selections: Record<string, unknown[]>
  /** 호스트가 주입한 파라미터(예: orgId). Spec.params를 덮어쓴다. */
  params: Record<string, unknown>
}

export function createRuntimeState(init: Partial<RuntimeState> = {}): RuntimeState {
  return { filterValues: {}, selections: {}, params: {}, ...init }
}

/*
 * 필터를 바꾸면 클릭 선택(selections)은 비운다.
 * 이유: 선택한 항목이 새 필터로 소스 위젯에서 사라지면 다시 클릭해 해제할 방법이 없고,
 * "지역=서울 필터 + 부산 클릭"처럼 서로 모순된 조건이 남아 결과가 비어 버린다.
 */
export function setFilterValue(state: RuntimeState, filterId: string, values: unknown[]): RuntimeState {
  return { ...state, filterValues: { ...state.filterValues, [filterId]: values }, selections: {} }
}

export function resetFilter(state: RuntimeState, filterId: string): RuntimeState {
  const { [filterId]: _removed, ...rest } = state.filterValues
  void _removed
  return { ...state, filterValues: rest, selections: {} }
}

export function clearSelections(state: RuntimeState): RuntimeState {
  return { ...state, selections: {} }
}

export type WidgetEvent = {
  widgetId: string
  event: InteractionEvent
  /** 클릭된 데이터 행(차트 아이템·그리드 행). */
  datum: Record<string, unknown>
}

/**
 * 위젯 이벤트를 받아 연결된 인터랙션의 선택 상태를 갱신한다.
 * 이미 선택된 같은 값을 다시 클릭하면 선택을 해제한다(토글).
 */
export function applyWidgetEvent(spec: DashboardSpec, state: RuntimeState, ev: WidgetEvent): RuntimeState {
  const matched = spec.interactions.filter((it) => it.source.widgetId === ev.widgetId && it.source.event === ev.event)
  if (matched.length === 0) return state

  const selections = { ...state.selections }
  for (const it of matched) {
    const key = it.action.sourceField ?? it.action.field
    if (!(key in ev.datum)) continue
    const value = ev.datum[key]
    const current = selections[it.id]
    const isSame = current?.length === 1 && Object.is(current[0], value)
    if (isSame) delete selections[it.id]
    else selections[it.id] = [value]
  }
  return { ...state, selections }
}
