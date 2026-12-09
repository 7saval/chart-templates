import { useState, type DragEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  aggregationSchema,
  updateWidget,
  type ColumnMeta,
  type DataBinding,
  type DatasetMeta,
  type SlotDef,
  type WidgetSpec,
} from '@dashboard/core'
import { QUERY_KEY_PREFIX, useDashboardContext } from '@dashboard/react'
import {
  addToSlot,
  AGGREGATION_LABELS,
  checkBinding,
  DATA_TYPE_LABELS,
  fitsSlot,
  moveInSlot,
  removeFromSlot,
  sortableColumns,
  switchDataset,
  type BindingDefaults,
} from './binding'
import { useEditorStore } from './store'
import { TextField } from './TextField'

const COLUMN_MIME = 'application/x-dbd-column'
/** 끄는 중인 컬럼. dragover에서는 dataTransfer 값을 읽을 수 없어 슬롯 적합 여부를 여기서 본다 */
const draggingColumn: { col: ColumnMeta | null } = { col: null }

const ROLE_LABELS = { dimension: '차원', measure: '측정값', any: '아무 컬럼' } as const

/** 데이터셋 목록. 편집기 안 여러 패널이 같은 캐시를 쓴다 */
export function useDatasets() {
  const { adapters } = useDashboardContext()
  return useQuery({
    queryKey: [QUERY_KEY_PREFIX, 'datasets'],
    queryFn: ({ signal }) => adapters.dataset.listDatasets(signal),
    staleTime: 60_000,
  })
}

/** 데이터 탭: 데이터셋 선택 → 슬롯 매핑(끌어 놓기·메뉴) → 집계·정렬·제한 */
export function DataPanel({ widget, defaults }: { widget: WidgetSpec; defaults?: BindingDefaults }) {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const datasets = useDatasets()
  const slots = registry.get(widget.type)?.slotsFor?.(widget.options) ?? []
  const b = widget.binding

  const setBinding = (next: DataBinding | undefined) => {
    if (next === b) return
    store.getState().apply((s) =>
      updateWidget(s, widget.id, (w) => {
        if (next) return { ...w, binding: next }
        const rest = { ...w }
        delete rest.binding
        return rest
      }),
    )
  }

  if (slots.length === 0 && !b) {
    return <p className="dbd-editor-hint">이 위젯은 데이터를 쓰지 않습니다</p>
  }

  const list = datasets.data ?? []
  const ds = b ? list.find((d) => d.id === b.datasetId) : undefined
  const errors = b ? checkBinding(slots, b, ds) : []

  return (
    <div className="dbd-editor-data">
      <label className="dbd-editor-field">
        <span>데이터셋</span>
        <select
          value={b?.datasetId ?? ''}
          disabled={datasets.isPending}
          onChange={(e) => {
            const next = list.find((d) => d.id === e.target.value)
            setBinding(next ? switchDataset(b, next, slots, defaults) : undefined)
          }}
        >
          <option value="">(연결 안 함)</option>
          {b && !ds && !datasets.isPending && <option value={b.datasetId}>{b.datasetId} (없음)</option>}
          {list.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name || d.id}
            </option>
          ))}
        </select>
      </label>
      {datasets.isPending && <p className="dbd-editor-hint">데이터셋 목록을 불러오는 중…</p>}
      {datasets.isError && <p className="dbd-editor-error">데이터셋 목록을 불러오지 못했습니다</p>}
      {b && !ds && datasets.isSuccess && <p className="dbd-editor-error">데이터셋을 찾을 수 없습니다: {b.datasetId}</p>}

      {b && ds && (
        <>
          <section className="dbd-editor-slots" aria-label="슬롯">
            {slots.map((slot) => (
              <SlotBox key={slot.name} slot={slot} binding={b} ds={ds} onChange={setBinding} />
            ))}
          </section>
          {errors.length > 0 && (
            <ul className="dbd-editor-error dbd-editor-issues" aria-label="데이터 연결 문제">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <ColumnList ds={ds} />
          <QueryOptions binding={b} ds={ds} onChange={setBinding} />
        </>
      )}
    </div>
  )
}

function columnLabel(ds: DatasetMeta, name: string): string {
  const c = ds.columns.find((x) => x.name === name)
  return c?.label || name
}

function SlotBox({
  slot,
  binding,
  ds,
  onChange,
}: {
  slot: SlotDef
  binding: DataBinding
  ds: DatasetMeta
  onChange: (b: DataBinding) => void
}) {
  const [over, setOver] = useState<'ok' | 'no' | null>(null)
  const cur = binding.slots[slot.name] ?? []
  const choices = ds.columns.filter((c) => fitsSlot(slot, c) && !cur.includes(c.name))
  const canAdd = cur.length < slot.max || slot.max === 1
  const accept = (e: DragEvent) => {
    if (!e.dataTransfer.types.includes(COLUMN_MIME)) return false
    const c = draggingColumn.col
    return c !== null && fitsSlot(slot, c) && !cur.includes(c.name) && canAdd
  }

  return (
    <div
      className="dbd-editor-slot"
      data-over={over ?? undefined}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes(COLUMN_MIME)) return
        const ok = accept(e)
        setOver(ok ? 'ok' : 'no')
        if (ok) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }
      }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => {
        setOver(null)
        const name = e.dataTransfer.getData(COLUMN_MIME)
        if (!name) return
        e.preventDefault()
        onChange(addToSlot(binding, slot, name))
      }}
    >
      <div className="dbd-editor-slot__head">
        <span className="dbd-editor-slot__label">{slot.label}</span>
        <span className="dbd-editor-muted">
          {slot.min > 0 ? '필수' : '선택'} · {ROLE_LABELS[slot.role]} · {cur.length}/{slot.max}
        </span>
      </div>
      {cur.length > 0 && (
        <ul className="dbd-editor-chips">
          {cur.map((name, i) => {
            const label = columnLabel(ds, name)
            return (
              <li key={name} className="dbd-editor-chip">
                <span className="dbd-editor-chip__text" title={name}>
                  {label}
                </span>
                {cur.length > 1 && (
                  <button
                    type="button"
                    aria-label={`${label} 앞으로`}
                    disabled={i === 0}
                    onClick={() => onChange(moveInSlot(binding, slot.name, i, i - 1))}
                  >
                    ↑
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`${slot.label}에서 ${label} 빼기`}
                  onClick={() => onChange(removeFromSlot(binding, slot.name, name))}
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {canAdd && choices.length > 0 && (
        <select
          className="dbd-editor-slot__add"
          aria-label={`${slot.label}에 컬럼 ${cur.length >= slot.max ? '바꾸기' : '추가'}`}
          value=""
          onChange={(e) => e.target.value && onChange(addToSlot(binding, slot, e.target.value))}
        >
          <option value="">{cur.length >= slot.max ? '바꾸기…' : '+ 컬럼'}</option>
          {choices.map((c) => (
            <option key={c.name} value={c.name}>
              {c.label || c.name}
            </option>
          ))}
        </select>
      )}
      {canAdd && choices.length === 0 && cur.length === 0 && <p className="dbd-editor-hint">넣을 수 있는 컬럼이 없습니다</p>}
    </div>
  )
}

/** 데이터셋 컬럼 목록. 슬롯으로 끌어다 놓는다 */
function ColumnList({ ds }: { ds: DatasetMeta }) {
  return (
    <details className="dbd-editor-columns" open>
      <summary>컬럼 ({ds.columns.length}) · 슬롯으로 끌어 놓기</summary>
      <ul>
        {ds.columns.map((c) => (
          <li
            key={c.name}
            className="dbd-editor-column"
            data-role={c.role}
            draggable
            title={c.description ?? c.name}
            onDragStart={(e) => {
              draggingColumn.col = c
              e.dataTransfer.setData(COLUMN_MIME, c.name)
              e.dataTransfer.effectAllowed = 'copy'
            }}
            onDragEnd={() => (draggingColumn.col = null)}
          >
            <span>{c.label || c.name}</span>
            <span className="dbd-editor-muted">{DATA_TYPE_LABELS[c.dataType]}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

function QueryOptions({
  binding,
  ds,
  onChange,
}: {
  binding: DataBinding
  ds: DatasetMeta
  onChange: (b: DataBinding) => void
}) {
  const sortable = sortableColumns(binding, ds)
  const sort = binding.sort ?? []
  const setSort = (next: NonNullable<DataBinding['sort']>) => {
    const rest = { ...binding }
    delete rest.sort
    onChange(next.length > 0 ? { ...rest, sort: next } : rest)
  }
  const unusedSort = sortable.filter((c) => !sort.some((s) => s.field === c.name))

  return (
    <section className="dbd-editor-query" aria-label="집계·정렬·제한">
      <label className="dbd-editor-field">
        <span>집계</span>
        <select
          value={binding.aggregation ?? ''}
          onChange={(e) => {
            const rest = { ...binding }
            delete rest.aggregation
            const v = aggregationSchema.safeParse(e.target.value)
            onChange(v.success ? { ...rest, aggregation: v.data } : rest)
          }}
        >
          <option value="">집계 안 함(행 그대로)</option>
          {aggregationSchema.options.map((a) => (
            <option key={a} value={a}>
              {AGGREGATION_LABELS[a]}
            </option>
          ))}
        </select>
      </label>

      <div className="dbd-editor-field">
        <span>정렬</span>
        {sort.map((s, i) => (
          <div key={s.field} className="dbd-editor-row">
            <select
              aria-label={`정렬 ${i + 1} 컬럼`}
              value={s.field}
              onChange={(e) => setSort(sort.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)))}
            >
              {[...sortable.filter((c) => c.name === s.field), ...unusedSort].map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label || c.name}
                </option>
              ))}
              {!sortable.some((c) => c.name === s.field) && <option value={s.field}>{s.field} (결과에 없음)</option>}
            </select>
            <select
              aria-label={`정렬 ${i + 1} 방향`}
              value={s.order}
              onChange={(e) =>
                setSort(sort.map((x, j) => (j === i ? { ...x, order: e.target.value === 'desc' ? 'desc' : 'asc' } : x)))
              }
            >
              <option value="asc">오름차순</option>
              <option value="desc">내림차순</option>
            </select>
            <button
              type="button"
              className="dbd-editor-icon-btn"
              aria-label={`정렬 ${i + 1} 삭제`}
              onClick={() => setSort(sort.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
        ))}
        {unusedSort.length > 0 && (
          <button
            type="button"
            className="dbd-editor-btn"
            onClick={() => setSort([...sort, { field: unusedSort[0].name, order: 'asc' }])}
          >
            + 정렬 추가
          </button>
        )}
      </div>

      <label className="dbd-editor-field">
        <span>행 수 제한</span>
        <TextField
          className="dbd-editor-input"
          type="number"
          min={1}
          step={1}
          placeholder="제한 없음"
          value={binding.limit !== undefined ? String(binding.limit) : ''}
          onCommit={(v) => {
            const n = Math.floor(Number(v))
            const rest = { ...binding }
            delete rest.limit
            onChange(v.trim() !== '' && Number.isFinite(n) && n > 0 ? { ...rest, limit: n } : rest)
          }}
        />
      </label>
    </section>
  )
}
