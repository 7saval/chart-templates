import { useRef, useState } from 'react'
import type { DashboardSpec } from '@dashboard/core'
import { DashboardEditor, DashboardStart, SavedDashboards, type DashboardEditorHandle } from '@dashboard/editor'
import { BUILTIN_TEMPLATES } from '@dashboard/widgets'

/**
 * 편집기 확인용. 저장은 Provider의 adapters.storage(REST → MSW)로 간다.
 * 서버 쪽도 PUT 때 loadSpec으로 다시 검증한다.
 */
export function EditorTab() {
  const [spec, setSpec] = useState<DashboardSpec | null>(null)
  const editor = useRef<DashboardEditorHandle>(null)

  if (!spec) {
    return (
      <div className="pg-editor">
        <div className="pg-editor__start">
          <SavedDashboards onOpen={setSpec} />
          <DashboardStart onCreate={setSpec} />
        </div>
      </div>
    )
  }
  return (
    <div className="pg-editor">
      <div className="pg-editor__open">
        <button
          type="button"
          onClick={() => {
            if (editor.current?.isDirty() && !window.confirm('저장하지 않은 변경이 있습니다. 버리고 나갈까요?')) return
            setSpec(null)
          }}
        >
          ← 처음으로
        </button>
      </div>
      <DashboardEditor key={spec.id} ref={editor} initialSpec={spec} templates={BUILTIN_TEMPLATES} />
    </div>
  )
}
