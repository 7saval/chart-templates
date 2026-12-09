import { duplicateWidget, removeWidgets, updateWidget, type WidgetSpec, type WidgetTemplate } from '@dashboard/core'
import { useDashboardContext } from '@dashboard/react'
import { useEditor, useEditorStore, type InspectorTab as TabId } from './store'
import { TextField } from './TextField'
import { DataPanel } from './DataPanel'
import { StylePanel } from './StylePanel'
import { FilterPanel } from './FilterPanel'
import { LinkPanel } from './LinkPanel'

const TAB_LABELS: Record<TabId, string> = { basic: '기본', data: '데이터', style: '스타일', filter: '필터', link: '연동' }

/** 위젯별 탭: 필터 위젯은 '필터', 그 외는 '연동' */
function tabsFor(widget: WidgetSpec): TabId[] {
  return ['basic', 'data', 'style', widget.type === 'filter' ? 'filter' : 'link']
}

/** 오른쪽 속성 패널. 기본·데이터·스타일 + 필터(필터 위젯)/연동 탭 */
export function Inspector({ templates = [] }: { templates?: readonly WidgetTemplate[] }) {
  const picked = useEditor((s) => s.inspectorTab)
  const setTab = useEditorStore().getState().setInspectorTab
  const { registry } = useDashboardContext()
  const widget = useEditor((s) => s.spec.slides[0].widgets.find((w) => w.id === s.selectedId))

  if (!widget) {
    return (
      <aside className="dbd-editor-inspector" aria-label="속성">
        <h2 className="dbd-editor-heading">속성</h2>
        <p className="dbd-editor-hint">캔버스에서 위젯을 선택하세요</p>
      </aside>
    )
  }
  const def = registry.get(widget.type)
  const tabs = tabsFor(widget)
  const tab = tabs.includes(picked) ? picked : 'basic'
  return (
    <aside className="dbd-editor-inspector" aria-label="속성">
      <h2 className="dbd-editor-heading">
        {def?.label ?? widget.type} <span className="dbd-editor-muted">{widget.id}</span>
      </h2>
      <div className="dbd-editor-tabs" role="tablist" aria-label="속성 탭">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`dbd-editor-tab-${t}`}
            aria-selected={tab === t}
            aria-controls="dbd-editor-tabpanel"
            onClick={() => setTab(t)}
          >
            {TAB_LABELS[t]}
          </button>
        ))}
      </div>
      <div className="dbd-editor-tabpanel" role="tabpanel" id="dbd-editor-tabpanel" aria-labelledby={`dbd-editor-tab-${tab}`}>
        {tab === 'data' ? (
          <DataPanel key={widget.id} widget={widget} defaults={templates.find((t) => t.id === widget.templateId)?.defaults} />
        ) : tab === 'style' ? (
          <StylePanel key={widget.id} widget={widget} />
        ) : tab === 'filter' ? (
          <FilterPanel widget={widget} />
        ) : tab === 'link' ? (
          <LinkPanel widget={widget} />
        ) : (
          <BasicPanel widget={widget} />
        )}
      </div>
    </aside>
  )
}

function BasicPanel({ widget }: { widget: WidgetSpec }) {
  const store = useEditorStore()
  const { apply, select } = store.getState()
  return (
    <>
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
    </>
  )
}
