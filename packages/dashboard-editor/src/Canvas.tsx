import { useMemo } from 'react'
import ReactGridLayout, { type EventCallback, type Layout } from 'react-grid-layout'
import { GridBackground } from 'react-grid-layout/extras'
import { applyLayouts, type WidgetSpec } from '@dashboard/core'
import { DashboardScope, useDashboardContext, WidgetFrame } from '@dashboard/react'
import { addFromTemplate } from './actions'
import { dragging } from './Sidebar'
import { useEditor, useEditorStore } from './store'
import { useElementWidth } from './useElementWidth'
import { useEditorIssues } from './Issues'
import type { EditorIssue } from './validate'

const toLayouts = (l: Layout) => l.map((it) => ({ id: it.i, x: it.x, y: it.y, w: it.w, h: it.h }))

export function Canvas() {
  const store = useEditorStore()
  const spec = useEditor((s) => s.spec)
  const selectedId = useEditor((s) => s.selectedId)
  const slide = spec.slides[0]
  const { cols, rowHeight, gap } = slide.grid
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const issues = useEditorIssues()
  // 위젯별 가장 심한 문제 수준(오류 > 경고)
  const issueLevel = useMemo(() => {
    const m = new Map<string, EditorIssue['level']>()
    for (const i of issues) if (i.widgetId && m.get(i.widgetId) !== 'error') m.set(i.widgetId, i.level)
    return m
  }, [issues])

  const layout = useMemo<Layout>(
    () => slide.widgets.map((w) => ({ i: w.id, x: w.layout.x, y: w.layout.y, w: w.layout.w, h: w.layout.h, minW: 1, minH: 1 })),
    [slide.widgets],
  )
  const rows = slide.widgets.reduce((m, w) => Math.max(m, w.layout.y + w.layout.h), 0) + 4

  // 끌기·크기 조절이 끝났을 때만 기록. 그 사이 자동 정렬 결과는 기록 없이 반영
  const commit: EventCallback = (l) => store.getState().apply((s) => applyLayouts(s, toLayouts(l)))

  return (
    <div
      className="dbd-editor-canvas"
      ref={ref}
      onMouseDown={(e) => {
        if (!(e.target as HTMLElement).closest('.dbd-editor-item')) store.getState().select(null)
      }}
    >
      <DashboardScope spec={spec}>
        <div className="dbd-root dbd-editor-surface" style={{ minHeight: rows * (rowHeight + gap) + gap }}>
          {width > 0 && (
            <>
              <GridBackground
                className="dbd-editor-gridlines"
                width={width}
                cols={cols}
                rowHeight={rowHeight}
                margin={[gap, gap]}
                rows={rows}
                color="var(--dbd-grid-line)"
                borderRadius={4}
              />
              <ReactGridLayout
                width={width}
                layout={layout}
                gridConfig={{ cols, rowHeight, margin: [gap, gap] }}
                dragConfig={{ threshold: 4, cancel: '.dbd-editor-nodrag', enableUserSelectHack: false }}
                resizeConfig={{ handles: ['se', 'e', 's'] }}
                dropConfig={{
                  enabled: true,
                  defaultItem: { w: 4, h: 4 },
                  onDragOver: () => {
                    const size = dragging.template?.defaults.size
                    return dragging.template ? { w: size?.w ?? 4, h: size?.h ?? 4 } : false
                  },
                }}
                onDragStop={commit}
                onResizeStop={commit}
                onLayoutChange={(l) => store.getState().applySilently((s) => applyLayouts(s, toLayouts(l)))}
                onDrop={(_l, item) => {
                  const t = dragging.template
                  dragging.template = null
                  if (!t || !item) return
                  let newId = ''
                  store.getState().apply((s) => {
                    const r = addFromTemplate(s, t, { at: { x: item.x, y: item.y } })
                    newId = r.id
                    return r.spec
                  })
                  store.getState().select(newId)
                }}
              >
                {slide.widgets.map((w) => (
                  <div key={w.id} className="dbd-editor-item" data-selected={w.id === selectedId || undefined}>
                    <WidgetFrame widget={w} fill />
                    <Shield widget={w} selected={w.id === selectedId} issue={issueLevel.get(w.id)} />
                  </div>
                ))}
              </ReactGridLayout>
            </>
          )}
        </div>
      </DashboardScope>
    </div>
  )
}

/** 편집 모드에서 위젯 조작(차트 클릭·필터 입력)을 막고 선택만 받는 덮개 */
function Shield({ widget, selected, issue }: { widget: WidgetSpec; selected: boolean; issue?: EditorIssue['level'] }) {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const def = registry.get(widget.type)
  const needsData = !widget.binding && !!def?.slotsFor?.(widget.options as never)?.some((s) => s.min > 0)
  const label = widget.title || def?.label || widget.type
  return (
    <div
      className="dbd-editor-shield"
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${label} 선택`}
      data-issue={issue}
      title={issue === 'error' ? '문제가 있습니다(툴바의 문제 목록 참고)' : undefined}
      onClick={() => store.getState().select(widget.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          store.getState().select(widget.id)
        }
      }}
    >
      {widget.type === 'empty' && <span className="dbd-editor-shield__hint">빈 칸 · 선택 후 왼쪽에서 템플릿을 고르세요</span>}
      {needsData && <span className="dbd-editor-shield__hint">데이터를 연결하세요</span>}
    </div>
  )
}
