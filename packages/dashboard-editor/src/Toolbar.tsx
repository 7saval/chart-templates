import { useEditor, useEditorStore } from './store'
import { TextField } from './TextField'
import { IssuesBadge } from './Issues'

export function Toolbar({ onSave, saving }: { onSave: () => void; saving: boolean }) {
  const store = useEditorStore()
  const title = useEditor((s) => s.spec.title)
  const canUndo = useEditor((s) => s.past.length > 0)
  const canRedo = useEditor((s) => s.future.length > 0)
  const dirty = useEditor((s) => s.spec !== s.saved)
  const mode = useEditor((s) => s.mode)
  const { apply, undo, redo, setMode } = store.getState()

  return (
    <header className="dbd-editor-toolbar">
      <TextField
        className="dbd-editor-input dbd-editor-toolbar__title"
        aria-label="대시보드 제목"
        value={title}
        onCommit={(v) => apply((s) => ({ ...s, title: v }))}
      />
      <div className="dbd-editor-toolbar__group">
        <button type="button" className="dbd-editor-btn" onClick={undo} disabled={!canUndo} title="실행취소 (Ctrl+Z)">
          실행취소
        </button>
        <button type="button" className="dbd-editor-btn" onClick={redo} disabled={!canRedo} title="다시실행 (Ctrl+Y)">
          다시실행
        </button>
      </div>
      <div className="dbd-editor-segment" role="radiogroup" aria-label="모드">
        {(['edit', 'preview'] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}>
            {m === 'edit' ? '편집' : '미리보기'}
          </button>
        ))}
      </div>
      <IssuesBadge />
      <span className="dbd-editor-toolbar__status" role="status">
        {saving ? '저장 중…' : dirty ? '저장되지 않은 변경' : '저장됨'}
      </span>
      <button type="button" className="dbd-editor-btn dbd-editor-btn--primary" onClick={onSave} disabled={saving || !dirty} title="저장 (Ctrl+S)">
        저장
      </button>
    </header>
  )
}
