export { DashboardEditor, type DashboardEditorHandle, type DashboardEditorProps } from './DashboardEditor'
export { DashboardStart, type DashboardStartProps } from './DashboardStart'
export { createEditorStore, HISTORY_LIMIT, type EditorState, type EditorStore } from './store'
export { addFromTemplate } from './actions'
export { SavedDashboards, type SavedDashboardsProps } from './SavedDashboards'
export { validateDashboard, countErrors, type EditorIssue } from './validate'
export type { InspectorTab } from './store'
// 스타일: import '@dashboard/editor/styles.css' (react-grid-layout 기본 스타일을 편집기 캔버스 안으로 한정해 포함)
