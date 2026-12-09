import { updateFilter, widgetsUsingFilter, type DatasetMeta, type FilterSpec, type WidgetSpec } from '@dashboard/core'
import { useDashboardContext } from '@dashboard/react'
import { useDatasets } from './DataPanel'
import {
  datasetUsage,
  filterIssues,
  relinkFilterWidget,
  setFilterTarget,
  suggestFilterField,
  widgetLabel,
  widgetsAffectedByFilter,
} from './links'
import { useEditor, useEditorStore } from './store'
import { TextField } from './TextField'

const NEW = '__new__'
const OPERATOR_LABELS: Record<FilterSpec['operator'], string> = {
  eq: '같음(값 하나)',
  in: '포함(값 여러 개)',
  gte: '이상',
  lte: '이하',
  between: '기간(시작~끝)',
}

/** 필터 탭(필터 위젯 전용): 연결할 필터 고르기(새 필터/기존 필터), 이름, 적용 대상 데이터셋·컬럼 */
export function FilterPanel({ widget }: { widget: WidgetSpec }) {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const spec = useEditor((s) => s.spec)
  const datasets = useDatasets()
  const apply = store.getState().apply
  const filter = spec.filters.find((f) => f.id === widget.options.filterId)
  const sharedBy = filter ? widgetsUsingFilter(spec, filter.id).length : 0

  return (
    <div className="dbd-editor-links">
      <label className="dbd-editor-field">
        <span>연결된 필터</span>
        <select
          value={filter?.id ?? ''}
          onChange={(e) =>
            apply((s) => relinkFilterWidget(s, widget.id, e.target.value === NEW ? null : e.target.value, filter ? `${filter.name} 복사` : '새 필터'))
          }
        >
          {!filter && <option value="">필터 선택…</option>}
          {spec.filters.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name || f.id} ({f.id})
            </option>
          ))}
          <option value={NEW}>+ 새 필터 만들기</option>
        </select>
      </label>
      {sharedBy > 1 && <p className="dbd-editor-hint">필터 위젯 {sharedBy}개가 이 필터를 같이 씁니다(값이 함께 바뀝니다)</p>}

      {filter && (
        <>
          <label className="dbd-editor-field">
            <span>필터 이름</span>
            <TextField className="dbd-editor-input" value={filter.name} onCommit={(v) => apply((s) => updateFilter(s, filter.id, { name: v }))} />
          </label>
          <p className="dbd-editor-hint">조건: {OPERATOR_LABELS[filter.operator]} · 스타일 탭의 입력 방식에 따라 정해집니다</p>
          <FilterTargets
            filter={filter}
            widget={widget}
            metas={datasets.data}
            loading={datasets.isPending}
            usage={datasetUsage(spec, widget.id)}
            onChange={(datasetId, patch) => apply((s) => setFilterTarget(s, filter.id, datasetId, patch))}
          />
          <AffectedWidgets labels={widgetsAffectedByFilter(spec, filter).map((w) => widgetLabel(w, registry.get(w.type)?.label))} />
        </>
      )}
    </div>
  )
}

function FilterTargets({
  filter,
  widget,
  metas,
  loading,
  usage,
  onChange,
}: {
  filter: FilterSpec
  widget: WidgetSpec
  metas: DatasetMeta[] | undefined
  loading: boolean
  usage: Map<string, string[]>
  onChange: (datasetId: string, patch: Parameters<typeof setFilterTarget>[3]) => void
}) {
  if (loading) return <p className="dbd-editor-hint">데이터셋 목록을 불러오는 중…</p>
  const list = metas ?? []
  const used = list.filter((d) => usage.has(d.id) || filter.targets.some((t) => t.datasetId === d.id))
  const others = list.filter((d) => !used.includes(d))
  const issues = filterIssues(filter, metas)
  // 선택지 컬럼(데이터 탭 category) 또는 다른 대상의 컬럼과 같은 이름을 먼저 추천
  const preferred = {
    name: widget.binding?.slots.category?.[0] ?? filter.targets[0]?.field,
    dataType: String(widget.options.control).startsWith('date') ? ('date' as const) : undefined,
  }
  const row = (ds: DatasetMeta) => {
    const t = filter.targets.find((x) => x.datasetId === ds.id)
    const n = usage.get(ds.id)?.length ?? 0
    const name = ds.name || ds.id
    return (
      <li key={ds.id} className="dbd-editor-target" data-on={t ? '' : undefined}>
        <label className="dbd-editor-check">
          <input
            type="checkbox"
            checked={!!t}
            onChange={(e) => onChange(ds.id, e.target.checked ? { field: suggestFilterField(ds, preferred) } : null)}
          />
          {name}
          <span className="dbd-editor-muted">{n > 0 ? `위젯 ${n}개` : '쓰는 위젯 없음'}</span>
        </label>
        {t && (
          <div className="dbd-editor-row">
            <select aria-label={`${name} 필터 컬럼`} value={t.field} onChange={(e) => onChange(ds.id, { field: e.target.value })}>
              {!ds.columns.some((c) => c.name === t.field) && <option value={t.field}>{t.field} (없음)</option>}
              {ds.columns.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label || c.name}
                </option>
              ))}
            </select>
            <label className="dbd-editor-check" title="WHERE 조건 대신 데이터셋 파라미터로 넘깁니다(SQL 데이터셋)">
              <input type="checkbox" checked={!!t.asParam} onChange={(e) => onChange(ds.id, { asParam: e.target.checked })} />
              파라미터
            </label>
          </div>
        )}
      </li>
    )
  }
  return (
    <section className="dbd-editor-field" aria-label="적용 대상">
      <span>적용 대상 데이터셋</span>
      {issues.length > 0 && (
        <ul className="dbd-editor-error dbd-editor-issues" aria-label="필터 문제">
          {issues.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <ul className="dbd-editor-targets">{used.map(row)}</ul>
      {others.length > 0 && (
        <details className="dbd-editor-columns">
          <summary>다른 데이터셋 ({others.length})</summary>
          <ul className="dbd-editor-targets">{others.map(row)}</ul>
        </details>
      )}
    </section>
  )
}

function AffectedWidgets({ labels }: { labels: string[] }) {
  return (
    <p className="dbd-editor-hint" aria-label="적용되는 위젯">
      {labels.length > 0 ? `적용되는 위젯: ${labels.join(', ')}` : '이 필터가 걸리는 위젯이 없습니다'}
    </p>
  )
}
