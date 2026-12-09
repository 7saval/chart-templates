import { useCallback } from 'react'
import type { InteractionEvent, WidgetSpec } from '@dashboard/core'
import { useHighlights, useSourceSelections, useWidgetData } from '../hooks'
import { useDashboardContext } from '../provider'
import { useDashboardStore } from '../store'
import { WidgetErrorBoundary } from './WidgetErrorBoundary'

/**
 * 위젯 하나(제목 막대 + 본문). 기본은 CSS grid 칸에 배치하고,
 * fill이면 부모 크기를 채운다(편집기 격자 항목 안에서 쓸 때).
 */
export function WidgetFrame({ widget, fill = false }: { widget: WidgetSpec; fill?: boolean }) {
  const { registry } = useDashboardContext()
  const def = registry.get(widget.type)
  const showTitle = widget.chrome === 'titlebar' && widget.title

  return (
    <section
      className="dbd-widget"
      data-widget-id={widget.id}
      data-widget-type={widget.type}
      aria-label={widget.title ?? widget.id}
      data-fill={fill || undefined}
      style={
        fill
          ? undefined
          : {
              gridColumn: `${widget.layout.x + 1} / span ${widget.layout.w}`,
              gridRow: `${widget.layout.y + 1} / span ${widget.layout.h}`,
            }
      }
    >
      {showTitle && <header className="dbd-widget__title">{widget.title}</header>}
      <div className="dbd-widget__body">
        {def ? (
          <WidgetErrorBoundary widgetId={widget.id}>
            <WidgetContent widget={widget} />
          </WidgetErrorBoundary>
        ) : (
          <div className="dbd-widget-message">지원하지 않는 위젯입니다: {widget.type}</div>
        )}
      </div>
    </section>
  )
}

function WidgetContent({ widget }: { widget: WidgetSpec }) {
  const { registry } = useDashboardContext()
  const def = registry.get(widget.type)!
  const dispatch = useDashboardStore((s) => s.dispatch)
  const query = useWidgetData(widget.id)
  const highlights = useHighlights(widget.id)
  const selections = useSourceSelections(widget.id)
  const emit = useCallback(
    (event: InteractionEvent, datum: Record<string, unknown>) => dispatch({ widgetId: widget.id, event, datum }),
    [dispatch, widget.id],
  )

  if (def.optionsSchema) {
    const parsed = def.optionsSchema.safeParse(widget.options)
    if (!parsed.success) {
      return <div className="dbd-widget-message dbd-widget-message--error" role="alert">위젯 옵션이 올바르지 않습니다</div>
    }
  }

  const status = query.request === null ? 'idle' : query.isPending ? 'loading' : query.isError ? 'error' : 'success'
  const Comp = def.component
  return (
    <Comp
      widget={widget}
      data={query.data}
      status={status}
      isFetching={query.isFetching}
      error={query.error ?? undefined}
      highlights={highlights}
      selections={selections}
      emit={emit}
    />
  )
}
