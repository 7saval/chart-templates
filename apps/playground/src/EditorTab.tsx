import { useState } from 'react'
import type { DashboardSpec } from '@dashboard/core'
import { DashboardEditor, DashboardStart } from '@dashboard/editor'
import { BUILTIN_TEMPLATES } from '@dashboard/widgets'
import { salesDashboard, serverDashboard } from './samples'

// 편집기 확인용. 저장소 연결(StorageAdapter)은 E8에서 붙인다 — 지금은 콘솔에만 남긴다.
export function EditorTab() {
  const [spec, setSpec] = useState<DashboardSpec | null>(null)

  if (!spec) {
    return (
      <div className="pg-editor">
        <div className="pg-editor__open">
          샘플 열기:
          <button type="button" onClick={() => setSpec(salesDashboard)}>
            {salesDashboard.title}
          </button>
          <button type="button" onClick={() => setSpec(serverDashboard)}>
            {serverDashboard.title}
          </button>
        </div>
        <DashboardStart onCreate={setSpec} />
      </div>
    )
  }
  return (
    <div className="pg-editor">
      <div className="pg-editor__open">
        <button type="button" onClick={() => setSpec(null)}>
          ← 처음으로
        </button>
      </div>
      <DashboardEditor
        key={spec.id}
        initialSpec={spec}
        templates={BUILTIN_TEMPLATES}
        onSave={(s) => console.info('[playground] 저장', s)}
      />
    </div>
  )
}
