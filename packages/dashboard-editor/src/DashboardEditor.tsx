import { useEffect, useImperativeHandle, useState, type KeyboardEvent, type Ref } from 'react'
import { addWidget, duplicateWidget, removeWidgets, type DashboardSpec, type WidgetSpec, type WidgetTemplate } from '@dashboard/core'
import { DashboardViewer } from '@dashboard/react'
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
  save(): Promise<void>
}

export type DashboardEditorProps = {
  initialSpec: DashboardSpec
  templates: readonly WidgetTemplate[]
  /** 저장 버튼·Ctrl+S. 실패하면 throw → 편집기가 오류를 보여준다 */
  onSave?: (spec: DashboardSpec) => void | Promise<void>
  onChange?: (spec: DashboardSpec) => void
  className?: string
  ref?: Ref<DashboardEditorHandle>
}

export function DashboardEditor({ initialSpec, templates, onSave, onChange, className, ref }: DashboardEditorProps) {
  const [store] = useState<EditorStore>(() => createEditorStore(initialSpec))
  useEffect(() => {
    if (!onChange) return
    return store.subscribe((st, prev) => {
      if (st.spec !== prev.spec) onChange(st.spec)
    })
  }, [store, onChange])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const save = async () => {
    const spec = store.getState().spec
    setSaving(true)
    setError(null)
    try {
      await onSave?.(spec)
      store.getState().markSaved(spec)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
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
            저장하지 못했습니다: {error}
          </div>
        )}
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
