import { useRef, useState } from 'react'
import type { DashboardSpec } from '@dashboard/core'
import { DashboardEditor, DashboardStart, SavedDashboards, type DashboardEditorHandle } from '@dashboard/editor'
import { BUILTIN_TEMPLATES } from '@dashboard/widgets'
import { showSuccessToast } from './toast'

/**
 * 편집기 확인용. 저장은 Provider의 adapters.storage(REST → MSW)로 간다.
 * 저장에 성공하면 성공 토스트(sonner, frontend-mono와 같은 구조)를 띄우고 저장된 대시보드 목록(처음 화면)으로 돌아간다.
 */
export function EditorTab() {
  const [spec, setSpec] = useState<DashboardSpec | null>(null)
  const [lastSaved, setLastSaved] = useState<{ id: string; title: string } | null>(null)
  const editor = useRef<DashboardEditorHandle>(null)

  const open = (s: DashboardSpec) => {
    setLastSaved(null)
    setSpec(s)
  }

  return (
    <div className="pg-editor">
      {spec ? (
        <>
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
          <DashboardEditor
            key={spec.id}
            ref={editor}
            initialSpec={spec}
            templates={BUILTIN_TEMPLATES}
            onSaved={(s) => {
              setLastSaved({ id: s.id, title: s.title })
              // 같은 대시보드를 연달아 저장해도 토스트가 쌓이지 않게 id로 합친다
              showSuccessToast(`'${s.title || s.id}'을(를) 저장했습니다`, { id: `dashboard-saved:${s.id}` })
              setSpec(null)
            }}
          />
        </>
      ) : (
        <div className="pg-editor__start">
          <SavedDashboards onOpen={open} highlightId={lastSaved?.id} />
          <DashboardStart onCreate={open} />
        </div>
      )}
    </div>
  )
}
