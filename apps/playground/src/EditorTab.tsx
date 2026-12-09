import { DashboardEditor } from '@dashboard/editor'
import { BUILTIN_TEMPLATES } from '@dashboard/widgets'
import { salesDashboard } from './samples'

// 편집기 확인용. 저장소 연결(StorageAdapter)은 E8에서 붙인다 — 지금은 콘솔에만 남긴다.
export function EditorTab() {
  return (
    <div className="pg-editor">
      <DashboardEditor
        initialSpec={salesDashboard}
        templates={BUILTIN_TEMPLATES}
        onSave={(spec) => console.info('[playground] 저장', spec)}
      />
    </div>
  )
}
