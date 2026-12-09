import { duplicateWidget, removeWidgets, updateWidget } from '@dashboard/core'
import { useDashboardContext } from '@dashboard/react'
import { useEditor, useEditorStore } from './store'
import { TextField } from './TextField'

/** 오른쪽 속성 패널. E5~E7에서 데이터·스타일·연동 탭이 붙는다 */
export function Inspector() {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const widget = useEditor((s) => s.spec.slides[0].widgets.find((w) => w.id === s.selectedId))
  const { apply, select } = store.getState()

  if (!widget) {
    return (
      <aside className="dbd-editor-inspector" aria-label="속성">
        <h2 className="dbd-editor-heading">속성</h2>
        <p className="dbd-editor-hint">캔버스에서 위젯을 선택하세요</p>
      </aside>
    )
  }
  const def = registry.get(widget.type)
  return (
    <aside className="dbd-editor-inspector" aria-label="속성">
      <h2 className="dbd-editor-heading">
        {def?.label ?? widget.type} <span className="dbd-editor-muted">{widget.id}</span>
      </h2>
      <label className="dbd-editor-field">
        <span>제목</span>
        <TextField
          className="dbd-editor-input"
          value={widget.title ?? ''}
          onCommit={(v) =>
            apply((s) =>
              updateWidget(s, widget.id, (w) => {
                if (v) return { ...w, title: v }
                const rest = { ...w }
                delete rest.title
                return rest
              }),
            )
          }
        />
      </label>
      <label className="dbd-editor-check">
        <input
          type="checkbox"
          checked={widget.chrome === 'titlebar'}
          onChange={(e) => apply((s) => updateWidget(s, widget.id, { chrome: e.target.checked ? 'titlebar' : 'none' }))}
        />
        제목 막대 표시
      </label>
      <div className="dbd-editor-actions">
        <button type="button" className="dbd-editor-btn" onClick={() => apply((s) => duplicateWidget(s, widget.id))}>
          복제
        </button>
        <button
          type="button"
          className="dbd-editor-btn dbd-editor-btn--danger"
          onClick={() => {
            apply((s) => removeWidgets(s, [widget.id]))
            select(null)
          }}
        >
          삭제
        </button>
      </div>
    </aside>
  )
}
