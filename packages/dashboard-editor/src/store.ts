import { createContext, useContext } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
import { allWidgets, type DashboardSpec } from '@dashboard/core'

/** 실행취소 기록 최대 개수 */
export const HISTORY_LIMIT = 100

export type EditorMode = 'edit' | 'preview'

/** 속성 패널 탭. 필터 위젯은 'filter', 그 외는 'link'가 네 번째 탭 */
export type InspectorTab = 'basic' | 'data' | 'style' | 'filter' | 'link'

export type EditorState = {
  /** 편집 중인 초안 */
  spec: DashboardSpec
  /** 마지막으로 저장(또는 불러온) Spec. spec !== saved면 저장되지 않은 변경 */
  saved: DashboardSpec
  selectedId: string | null
  mode: EditorMode
  past: DashboardSpec[]
  future: DashboardSpec[]
  inspectorTab: InspectorTab
  /** 문제 목록 패널 열림 */
  issuesOpen: boolean

  /** 편집 연산 적용. 바뀌면 실행취소 기록에 쌓는다 */
  apply(op: (spec: DashboardSpec) => DashboardSpec): void
  /**
   * 기록 없이 반영(격자 자동 정렬처럼 직전 조작의 결과일 때).
   * 아직 아무것도 고치지 않은 상태면 저장 기준도 같이 옮겨 "변경 있음"이 되지 않게 한다.
   */
  applySilently(op: (spec: DashboardSpec) => DashboardSpec): void
  undo(): void
  redo(): void
  select(id: string | null): void
  setMode(mode: EditorMode): void
  setInspectorTab(tab: InspectorTab): void
  setIssuesOpen(open: boolean): void
  /** 문제 항목 클릭: 편집 모드로, 위젯 선택, 해당 탭 열기 */
  focus(widgetId: string, tab?: InspectorTab): void
  /** 저장 성공 후 기준점 갱신 */
  markSaved(spec: DashboardSpec): void
  /** 외부에서 Spec 교체(불러오기). 기록·선택 초기화 */
  reset(spec: DashboardSpec): void
}

export type EditorStore = StoreApi<EditorState>

export function createEditorStore(initial: DashboardSpec): EditorStore {
  return createStore<EditorState>((set, get) => {
    /** 선택한 위젯이 사라졌으면 선택 해제 */
    const keepSelection = (spec: DashboardSpec, id: string | null) => (id && allWidgets(spec).some((w) => w.id === id) ? id : null)

    return {
      spec: initial,
      saved: initial,
      selectedId: null,
      mode: 'edit',
      past: [],
      future: [],
      inspectorTab: 'basic',
      issuesOpen: false,

      apply: (op) => {
        const { spec, past, selectedId } = get()
        const next = op(spec)
        if (next === spec) return
        set({
          spec: next,
          past: [...past, spec].slice(-HISTORY_LIMIT),
          future: [],
          selectedId: keepSelection(next, selectedId),
        })
      },
      applySilently: (op) => {
        const { spec, saved, past } = get()
        const next = op(spec)
        if (next === spec) return
        set({ spec: next, ...(spec === saved && past.length === 0 && { saved: next }) })
      },
      undo: () => {
        const { spec, past, future, selectedId } = get()
        const prev = past[past.length - 1]
        if (!prev) return
        set({ spec: prev, past: past.slice(0, -1), future: [spec, ...future], selectedId: keepSelection(prev, selectedId) })
      },
      redo: () => {
        const { spec, past, future, selectedId } = get()
        const next = future[0]
        if (!next) return
        set({ spec: next, past: [...past, spec], future: future.slice(1), selectedId: keepSelection(next, selectedId) })
      },
      select: (id) => set({ selectedId: id }),
      setMode: (mode) => set({ mode, ...(mode === 'preview' && { selectedId: null }) }),
      setInspectorTab: (inspectorTab) => set({ inspectorTab }),
      setIssuesOpen: (issuesOpen) => set({ issuesOpen }),
      focus: (widgetId, tab) => set({ mode: 'edit', selectedId: widgetId, ...(tab && { inspectorTab: tab }) }),
      markSaved: (spec) => set({ saved: spec }),
      reset: (spec) => set({ spec, saved: spec, past: [], future: [], selectedId: null }),
    }
  })
}

export const EditorStoreContext = createContext<EditorStore | null>(null)

export function useEditorStore(): EditorStore {
  const store = useContext(EditorStoreContext)
  if (!store) throw new Error('DashboardEditor 밖에서 편집기 훅을 사용했습니다')
  return store
}

export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useStore(useEditorStore(), selector)
}
