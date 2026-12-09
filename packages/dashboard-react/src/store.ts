import { createContext, useContext } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
import {
  applyWidgetEvent,
  clearSelections,
  createRuntimeState,
  resetFilter,
  setFilterValue,
  type DashboardSpec,
  type RuntimeState,
  type WidgetEvent,
} from '@dashboard/core'

export type DashboardState = {
  spec: DashboardSpec
  runtime: RuntimeState
  /** 호스트 onEvent. 뷰어가 최신 콜백으로 갱신한다. */
  onEvent?: (ev: WidgetEvent) => void
  setParams(params: Record<string, unknown>): void
  setFilterValue(filterId: string, values: unknown[]): void
  resetFilter(filterId: string): void
  /** 모든 클릭 선택 해제 */
  clearSelections(): void
  /** 위젯 이벤트 → 인터랙션 선택 갱신 → 호스트 onEvent 통지 */
  dispatch(ev: WidgetEvent): void
}

export type DashboardStore = StoreApi<DashboardState>

/**
 * 대시보드 인스턴스마다 새 store를 만든다(전역 store 금지 — 8.2 인스턴스 격리).
 */
export function createDashboardStore(
  spec: DashboardSpec,
  opts: { params?: Record<string, unknown> } = {},
): DashboardStore {
  return createStore<DashboardState>((set, get) => ({
    spec,
    runtime: createRuntimeState({ params: opts.params ?? {} }),
    setParams: (params) => set((s) => ({ runtime: { ...s.runtime, params } })),
    setFilterValue: (id, values) => set((s) => ({ runtime: setFilterValue(s.runtime, id, values) })),
    resetFilter: (id) => set((s) => ({ runtime: resetFilter(s.runtime, id) })),
    clearSelections: () => set((s) => ({ runtime: clearSelections(s.runtime) })),
    dispatch: (ev) => {
      const next = applyWidgetEvent(get().spec, get().runtime, ev)
      if (next !== get().runtime) set({ runtime: next })
      get().onEvent?.(ev)
    },
  }))
}

export const DashboardStoreContext = createContext<DashboardStore | null>(null)

export function useDashboardStore<T>(selector: (s: DashboardState) => T): T {
  const store = useContext(DashboardStoreContext)
  if (!store) throw new Error('DashboardViewer 밖에서 대시보드 훅을 사용했습니다')
  return useStore(store, selector)
}
