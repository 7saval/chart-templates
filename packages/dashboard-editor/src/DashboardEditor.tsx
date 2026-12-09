import { useEffect, useImperativeHandle, useState, type KeyboardEvent, type Ref } from 'react'
import { addWidget, duplicateWidget, removeWidgets, type DashboardSpec, type WidgetSpec, type WidgetTemplate } from '@dashboard/core'
import { useQueryClient } from '@tanstack/react-query'
import { DashboardViewer, QUERY_KEY_PREFIX, useDashboardContext } from '@dashboard/react'
import { useDatasets } from './DataPanel'
import { IssuesPanel } from './Issues'
import { countErrors, validateDashboard, type EditorIssue } from './validate'
import { Canvas } from './Canvas'
import { Inspector } from './Inspector'
import { Sidebar } from './Sidebar'
import { createEditorStore, EditorStoreContext, useEditor, type EditorStore } from './store'
import { Toolbar } from './Toolbar'

export type DashboardEditorHandle = {
  getSpec(): DashboardSpec
  setSpec(spec: DashboardSpec): void
  addWidget(widget: WidgetSpec): void
  undo(): void
  redo(): void
  /** 저장 전 점검과 같은 결과 */
  validate(): EditorIssue[]
  /** 저장되지 않은 변경이 있는지 */
  isDirty(): boolean
  /** 점검 오류가 있거나 저장에 실패하면 false */
  save(): Promise<boolean>
}

export type DashboardEditorProps = {
  initialSpec: DashboardSpec
  templates: readonly WidgetTemplate[]
  /**
   * 저장 버튼·Ctrl+S. 점검(validateDashboard) 오류가 없을 때만 호출한다. 실패하면 throw → 편집기가 오류를 보여준다.
   * 생략하면 Provider의 adapters.storage.save를 쓴다.
   */
  onSave?: (spec: DashboardSpec) => void | Promise<void>
  /**
   * 저장에 성공한 뒤 호출. 화면 이동·알림은 호스트가 정한다(예: 성공 토스트 후 목록으로).
   * onSave와 달리 저장 방법과 상관없이(adapters.storage로 저장해도) 불린다.
   */
  onSaved?: (spec: DashboardSpec) => void
  onChange?: (spec: DashboardSpec) => void
  className?: string
  ref?: Ref<DashboardEditorHandle>
}

export function DashboardEditor({ initialSpec, templates, onSave, onSaved, onChange, className, ref }: DashboardEditorProps) {
  const [store] = useState<EditorStore>(() => createEditorStore(initialSpec))
  useEffect(() => {
    if (!onChange) return
    return store.subscribe((st, prev) => {
      if (st.spec !== prev.spec) onChange(st.spec)
    })
  }, [store, onChange])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { registry, adapters } = useDashboardContext()
  const queryClient = useQueryClient()
  const metas = useDatasets().data

  // 고치기 시작하면 지난 저장 오류 문구는 내린다
  useEffect(() => store.subscribe((st, prev) => st.spec !== prev.spec && setError(null)), [store])

  const validate = () => validateDashboard(store.getState().spec, registry, metas)

  const save = async (): Promise<boolean> => {
    const spec = store.getState().spec
    setError(null)
    const errors = countErrors(validateDashboard(spec, registry, metas))
    if (errors > 0) {
      store.getState().setIssuesOpen(true)
      setError(`저장할 수 없습니다: 문제 ${errors}개를 먼저 고치세요`)
      return false
    }
    const write = onSave ?? (adapters.storage ? (s: DashboardSpec) => adapters.storage!.save(s) : undefined)
    if (!write) {
      setError('저장하지 못했습니다: 저장소(onSave 또는 adapters.storage)가 없습니다')
      return false
    }
    setSaving(true)
    try {
      await write(spec)
      store.getState().markSaved(spec)
      onSaved?.(spec)
      // 저장된 대시보드 목록(SavedDashboards)을 새로 읽게 한다
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEY_PREFIX, 'dashboards'] })
      return true
    } catch (e) {
      setError(`저장하지 못했습니다: ${e instanceof Error ? e.message : String(e)}`)
      return false
    } finally {
      setSaving(false)
    }
  }

  useImperativeHandle(ref, () => ({
    getSpec: () => store.getState().spec,
    setSpec: (spec) => store.getState().reset(spec),
    addWidget: (w) => store.getState().apply((s) => addWidget(s, w)),
    undo: () => store.getState().undo(),
    redo: () => store.getState().redo(),
    validate,
    isDirty: () => store.getState().spec !== store.getState().saved,
    save,
  }))

  const onKeyDown = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement
    const typing = el.closest('input, textarea, select, [contenteditable="true"]')
    const mod = e.ctrlKey || e.metaKey
    const { selectedId, apply, undo, redo, select } = store.getState()
    if (mod && e.key.toLowerCase() === 's') {
      e.preventDefault()
      void save()
      return
    }
    if (typing) return
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    } else if (mod && e.key.toLowerCase() === 'y') {
      e.preventDefault()
      redo()
    } else if (mod && e.key.toLowerCase() === 'd' && selectedId) {
      e.preventDefault()
      apply((s) => duplicateWidget(s, selectedId))
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
      e.preventDefault()
      apply((s) => removeWidgets(s, [selectedId]))
      select(null)
    } else if (e.key === 'Escape') {
      select(null)
    }
  }

  return (
    <EditorStoreContext.Provider value={store}>
      <div className={['dbd-root', 'dbd-editor', className].filter(Boolean).join(' ')} onKeyDown={onKeyDown} tabIndex={-1}>
        <Toolbar onSave={() => void save()} saving={saving} />
        {error && (
          <div className="dbd-editor-error" role="alert">
            {error}
          </div>
        )}
        <IssuesPanel />
        <EditorBody templates={templates} />
      </div>
    </EditorStoreContext.Provider>
  )
}

function EditorBody({ templates }: { templates: readonly WidgetTemplate[] }) {
  const mode = useEditor((s) => s.mode)
  const spec = useEditor((s) => s.spec)
  if (mode === 'preview') {
    return (
      <div className="dbd-editor-preview">
        <DashboardViewer spec={spec} />
      </div>
    )
  }
  return (
    <div className="dbd-editor-body">
      <Sidebar templates={templates} />
      <Canvas />
      <Inspector templates={templates} />
    </div>
  )
}
