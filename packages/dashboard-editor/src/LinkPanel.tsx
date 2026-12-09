import {
  addInteraction,
  allWidgets,
  interactionEventSchema,
  removeInteraction,
  updateInteraction,
  type DatasetMeta,
  type InteractionSpec,
  type WidgetSpec,
} from '@dashboard/core'
import { useDashboardContext } from '@dashboard/react'
import { useDatasets } from './DataPanel'
import {
  ACTION_LABELS,
  EVENT_LABELS,
  interactionIssues,
  newInteraction,
  setInteractionFields,
  sourceFields,
  widgetLabel,
} from './links'
import { useEditor, useEditorStore } from './store'

/** 연동 탭: 이 위젯 클릭 → 다른 위젯 필터·강조. 이 위젯을 대상으로 하는 연동도 보여준다 */
export function LinkPanel({ widget }: { widget: WidgetSpec }) {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const spec = useEditor((s) => s.spec)
  const datasets = useDatasets()
  const { apply, select } = store.getState()
  const events = registry.get(widget.type)?.events ?? []
  const outgoing = spec.interactions.filter((it) => it.source.widgetId === widget.id)
  const incoming = spec.interactions.filter((it) => it.action.targetWidgetIds.includes(widget.id))
  const widgets = allWidgets(spec)
  const label = (w: WidgetSpec) => widgetLabel(w, registry.get(w.type)?.label)

  return (
    <div className="dbd-editor-links">
      <h3 className="dbd-editor-subheading">이 위젯을 클릭하면</h3>
      {events.length === 0 ? (
        <p className="dbd-editor-hint">이 위젯은 클릭 이벤트를 보내지 않습니다</p>
      ) : !widget.binding ? (
        <p className="dbd-editor-hint">데이터 탭에서 데이터를 먼저 연결하세요</p>
      ) : (
        <>
          {outgoing.length === 0 && <p className="dbd-editor-hint">연동이 없습니다</p>}
          {outgoing.map((it, i) => (
            <InteractionCard
              key={it.id}
              index={i + 1}
              it={it}
              source={widget}
              events={events}
              widgets={widgets}
              metas={datasets.data}
              label={label}
              issues={interactionIssues(spec, it, datasets.data)}
              onChange={(patch) => apply((s) => updateInteraction(s, it.id, patch))}
              onRemove={() => apply((s) => removeInteraction(s, it.id))}
            />
          ))}
          <button type="button" className="dbd-editor-btn" onClick={() => apply((s) => addInteraction(s, newInteraction(s, widget.id, events[0])))}>
            + 연동 추가
          </button>
        </>
      )}

      {incoming.length > 0 && (
        <>
          <h3 className="dbd-editor-subheading">이 위젯을 바꾸는 연동</h3>
          <ul className="dbd-editor-incoming">
            {incoming.map((it) => {
              const src = widgets.find((w) => w.id === it.source.widgetId)
              return (
                <li key={it.id}>
                  <button type="button" className="dbd-editor-link-btn" onClick={() => select(it.source.widgetId)}>
                    {src ? label(src) : it.source.widgetId}
                  </button>{' '}
                  {EVENT_LABELS[it.source.event]} → {it.action.type === 'filter' ? '필터' : '강조'} ({it.action.field})
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

function InteractionCard({
  index,
  it,
  source,
  events,
  widgets,
  metas,
  label,
  issues,
  onChange,
  onRemove,
}: {
  index: number
  it: InteractionSpec
  source: WidgetSpec
  events: InteractionSpec['source']['event'][]
  widgets: WidgetSpec[]
  metas: DatasetMeta[] | undefined
  label: (w: WidgetSpec) => string
  issues: string[]
  onChange: (patch: Partial<Omit<InteractionSpec, 'id'>>) => void
  onRemove: () => void
}) {
  const name = `연동 ${index}`
  const colLabel = (datasetId: string | undefined, col: string) =>
    metas?.find((d) => d.id === datasetId)?.columns.find((c) => c.name === col)?.label || col
  const srcFields = sourceFields(source)
  const sf = it.action.sourceField ?? it.action.field
  const candidates = widgets.filter((w) => w.id !== source.id && w.binding)
  // 대상 컬럼 후보: 고른 대상 위젯 데이터셋들의 컬럼(모든 대상에 있는 컬럼만)
  const targetMetas = [...new Set(it.action.targetWidgetIds.map((id) => widgets.find((w) => w.id === id)?.binding?.datasetId))]
    .map((id) => metas?.find((d) => d.id === id))
    .filter((d): d is DatasetMeta => d !== undefined)
  const targetCols =
    targetMetas.length === 0 ? [] : targetMetas[0].columns.filter((c) => targetMetas.every((d) => d.columns.some((x) => x.name === c.name)))

  return (
    <fieldset className="dbd-editor-fieldset dbd-editor-interaction">
      <legend>
        {name}
        <button type="button" className="dbd-editor-icon-btn" aria-label={`${name} 삭제`} onClick={onRemove}>
          ×
        </button>
      </legend>
      <div className="dbd-editor-row">
        <select
          aria-label={`${name} 이벤트`}
          value={it.source.event}
          onChange={(e) => onChange({ source: { ...it.source, event: interactionEventSchema.parse(e.target.value) } })}
        >
          {events.map((ev) => (
            <option key={ev} value={ev}>
              {EVENT_LABELS[ev]}
            </option>
          ))}
        </select>
        <select
          aria-label={`${name} 동작`}
          value={it.action.type}
          onChange={(e) => onChange({ action: { ...it.action, type: e.target.value === 'highlight' ? 'highlight' : 'filter' } })}
        >
          {(['filter', 'highlight'] as const).map((t) => (
            <option key={t} value={t}>
              {ACTION_LABELS[t]}
            </option>
          ))}
        </select>
      </div>
      <label className="dbd-editor-field">
        <span>보낼 값(이 위젯 컬럼)</span>
        <select value={sf} onChange={(e) => onChange({ action: setInteractionFields(it, e.target.value, it.action.sourceField ? it.action.field : '') })}>
          {!sf && <option value="">컬럼 선택…</option>}
          {sf && !srcFields.includes(sf) && <option value={sf}>{sf} (없음)</option>}
          {srcFields.map((f) => (
            <option key={f} value={f}>
              {colLabel(source.binding?.datasetId, f)}
            </option>
          ))}
        </select>
      </label>
      <label className="dbd-editor-field">
        <span>대상 컬럼</span>
        <select
          value={it.action.sourceField ? it.action.field : ''}
          onChange={(e) => onChange({ action: setInteractionFields(it, sf, e.target.value) })}
        >
          <option value="">보낼 값과 같은 컬럼</option>
          {it.action.sourceField && !targetCols.some((c) => c.name === it.action.field) && (
            <option value={it.action.field}>{it.action.field} (없음)</option>
          )}
          {targetCols
            .filter((c) => c.name !== sf)
            .map((c) => (
              <option key={c.name} value={c.name}>
                {c.label || c.name}
              </option>
            ))}
        </select>
      </label>
      <div className="dbd-editor-field">
        <span>대상 위젯</span>
        {candidates.length === 0 && <p className="dbd-editor-hint">데이터가 연결된 다른 위젯이 없습니다</p>}
        <ul className="dbd-editor-targets">
          {candidates.map((w) => (
            <li key={w.id}>
              <label className="dbd-editor-check">
                <input
                  type="checkbox"
                  checked={it.action.targetWidgetIds.includes(w.id)}
                  onChange={(e) =>
                    onChange({
                      action: {
                        ...it.action,
                        targetWidgetIds: e.target.checked
                          ? [...it.action.targetWidgetIds, w.id]
                          : it.action.targetWidgetIds.filter((x) => x !== w.id),
                      },
                    })
                  }
                />
                {label(w)}
                <span className="dbd-editor-muted">{metas?.find((d) => d.id === w.binding?.datasetId)?.name ?? w.binding?.datasetId}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
      {issues.length > 0 && (
        <ul className="dbd-editor-error dbd-editor-issues" aria-label={`${name} 문제`}>
          {issues.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
    </fieldset>
  )
}
