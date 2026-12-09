import { useMemo } from 'react'
import { useDashboardContext } from '@dashboard/react'
import { useDatasets } from './DataPanel'
import { useEditor, useEditorStore } from './store'
import { countErrors, validateDashboard, type EditorIssue } from './validate'

/** 현재 Spec의 점검 결과(편집할 때마다 다시 계산) */
export function useEditorIssues(): EditorIssue[] {
  const { registry } = useDashboardContext()
  const spec = useEditor((s) => s.spec)
  const metas = useDatasets().data
  return useMemo(() => validateDashboard(spec, registry, metas), [spec, registry, metas])
}

/** 툴바의 문제 개수 버튼. 누르면 목록을 연다 */
export function IssuesBadge() {
  const issues = useEditorIssues()
  const open = useEditor((s) => s.issuesOpen)
  const setOpen = useEditorStore().getState().setIssuesOpen
  const errors = countErrors(issues)
  const warnings = issues.length - errors
  return (
    <button
      type="button"
      className="dbd-editor-btn dbd-editor-issues-badge"
      data-level={errors > 0 ? 'error' : warnings > 0 ? 'warning' : 'ok'}
      aria-expanded={open}
      aria-controls="dbd-editor-issues"
      onClick={() => setOpen(!open)}
      title="저장 전 점검"
    >
      {issues.length === 0 ? '문제 없음' : `문제 ${errors}${warnings > 0 ? ` · 경고 ${warnings}` : ''}`}
    </button>
  )
}

const TAB_NAMES = { basic: '기본', data: '데이터', style: '스타일', filter: '필터', link: '연동' } as const

/** 문제 목록. 항목을 누르면 그 위젯을 선택하고 해당 탭을 연다 */
export function IssuesPanel() {
  const issues = useEditorIssues()
  const open = useEditor((s) => s.issuesOpen)
  const store = useEditorStore()
  if (!open) return null
  const { focus, setIssuesOpen } = store.getState()
  return (
    <section id="dbd-editor-issues" className="dbd-editor-issues-panel" aria-label="문제 목록">
      <div className="dbd-editor-issues-panel__head">
        <strong>저장 전 점검</strong>
        <span className="dbd-editor-muted">오류가 있으면 저장할 수 없습니다. 경고는 저장할 수 있습니다</span>
        <button type="button" className="dbd-editor-icon-btn" aria-label="문제 목록 닫기" onClick={() => setIssuesOpen(false)}>
          ×
        </button>
      </div>
      {issues.length === 0 ? (
        <p className="dbd-editor-hint">문제가 없습니다</p>
      ) : (
        <ul>
          {issues.map((i) => (
            <li key={i.message} data-level={i.level}>
              <span className="dbd-editor-issue__level">{i.level === 'error' ? '오류' : '경고'}</span>
              {i.widgetId ? (
                <button type="button" className="dbd-editor-link-btn" onClick={() => focus(i.widgetId!, i.tab)}>
                  {i.message}
                </button>
              ) : (
                <span>{i.message}</span>
              )}
              {i.tab && <span className="dbd-editor-muted">{TAB_NAMES[i.tab]} 탭</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
