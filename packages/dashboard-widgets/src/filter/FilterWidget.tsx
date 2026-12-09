import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { toFormSchema } from '@dashboard/core'
import { defineWidget, useFilter, type WidgetProps } from '@dashboard/react'
import { rangeValues, resolveChoices, summarize, toggleValue, toInputDate, type Choice } from './choices'
import { FILTER_CONTROL_OPERATORS, FILTER_SLOTS, filterOptionsSchema, type FilterOptions } from './options'

type ControlProps = {
  o: FilterOptions
  values: unknown[]
  setValues: (v: unknown[]) => void
  choices: Choice[]
  loading: boolean
  label: string
}

function FilterWidget({ widget, data, status }: WidgetProps<FilterOptions>) {
  const o = widget.options
  const { filter, values, setValues } = useFilter(o.filterId)
  const choices = useMemo(
    () => resolveChoices(o.choices, data, widget.binding?.slots, values),
    [o.choices, data, widget.binding?.slots, values],
  )

  if (!filter) return <div className="dbd-widget-message dbd-widget-message--error">필터를 찾을 수 없습니다: {o.filterId}</div>
  if (!FILTER_CONTROL_OPERATORS[o.control].includes(filter.operator)) {
    return (
      <div className="dbd-widget-message dbd-widget-message--error">
        {o.control} 컨트롤은 {filter.operator} 연산자 필터에 쓸 수 없습니다
      </div>
    )
  }

  const props: ControlProps = { o, values, setValues, choices, loading: status === 'loading', label: filter.name }
  return (
    <div className="dbd-filter" role="group" aria-label={filter.name}>
      {o.showLabel !== false && <span className="dbd-filter__label">{filter.name}</span>}
      {o.control === 'combo' && <ComboControl {...props} />}
      {o.control === 'multiCombo' && <MultiComboControl {...props} />}
      {o.control === 'date' && <DateControl {...props} />}
      {o.control === 'dateRange' && <DateRangeControl {...props} />}
      {status === 'error' && <span className="dbd-filter__error">선택지를 불러오지 못했습니다</span>}
    </div>
  )
}

function ComboControl({ o, values, setValues, choices, loading, label }: ControlProps) {
  const index = choices.findIndex((c) => c.value === values[0])
  return (
    <select
      className="dbd-input dbd-select"
      aria-label={label}
      value={index < 0 ? '' : String(index)}
      disabled={loading && choices.length === 0}
      onChange={(e) => setValues(e.target.value === '' ? [] : [choices[Number(e.target.value)].value])}
    >
      <option value="">{loading && choices.length === 0 ? '불러오는 중…' : (o.allLabel ?? '전체')}</option>
      {choices.map((c, i) => (
        <option key={i} value={String(i)}>
          {c.label}
        </option>
      ))}
    </select>
  )
}

const SEARCH_THRESHOLD = 8

function MultiComboControl({ o, values, setValues, choices, loading, label }: ControlProps) {
  const id = useId()
  const btn = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const allLabel = o.allLabel ?? '전체'

  // popover는 top layer에 떠서 위젯 overflow에 잘리지 않는다. 열릴 때 버튼 아래로 위치만 맞춘다.
  useEffect(() => {
    const el = pop.current
    if (!el) return
    const place = (e: Event) => {
      if ((e as ToggleEvent).newState !== 'open' || !btn.current) return
      const r = btn.current.getBoundingClientRect()
      el.style.top = `${r.bottom + 4}px`
      el.style.left = `${Math.min(r.left, window.innerWidth - 240)}px`
      el.style.minWidth = `${r.width}px`
    }
    // 목록 밖 스크롤·창 크기 변경이면 닫는다. resize의 대상은 window(Node 아님)라 contains에 그대로 넘기면 안 된다
    const close = (e: Event) => {
      const inside = e.target instanceof Node && el.contains(e.target)
      if (!inside && el.matches(':popover-open')) el.hidePopover()
    }
    el.addEventListener('beforetoggle', place)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      el.removeEventListener('beforetoggle', place)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [])

  const q = query.trim().toLowerCase()
  const visible = q ? choices.filter((c) => c.label.toLowerCase().includes(q)) : choices

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="dbd-input dbd-select dbd-multi__button"
        popoverTarget={id}
        aria-label={`${label}: ${summarize(values, choices, allLabel)}`}
        disabled={loading && choices.length === 0}
      >
        {loading && choices.length === 0 ? '불러오는 중…' : summarize(values, choices, allLabel)}
      </button>
      <div ref={pop} id={id} popover="auto" className="dbd-popover dbd-multi">
        {choices.length > SEARCH_THRESHOLD && (
          <input
            className="dbd-input dbd-multi__search"
            type="search"
            placeholder="검색"
            aria-label={`${label} 검색`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        )}
        <div role="group" aria-label={label} className="dbd-multi__list">
          <label className="dbd-multi__item dbd-multi__item--all">
            <input type="checkbox" checked={values.length === 0} onChange={() => setValues([])} />
            {allLabel}
          </label>
          {visible.map((c, i) => (
            <label key={i} className="dbd-multi__item">
              <input
                type="checkbox"
                checked={values.includes(c.value)}
                onChange={() => setValues(toggleValue(values, c.value, choices))}
              />
              {c.label}
            </label>
          ))}
          {visible.length === 0 && <div className="dbd-multi__empty">일치하는 항목이 없습니다</div>}
        </div>
      </div>
    </>
  )
}

function ClearButton({ onClick, disabled, label }: { onClick: () => void; disabled: boolean; label: string }) {
  return (
    <button type="button" className="dbd-filter__clear" onClick={onClick} disabled={disabled} aria-label={`${label} 초기화`} title="초기화">
      ×
    </button>
  )
}

function DateControl({ o, values, setValues, label }: ControlProps) {
  const g = o.granularity ?? 'day'
  const v = toInputDate(values[0], g)
  return (
    <>
      <input
        className="dbd-input"
        type={g === 'month' ? 'month' : 'date'}
        aria-label={label}
        value={v}
        onChange={(e) => setValues(e.target.value ? [e.target.value] : [])}
      />
      <ClearButton onClick={() => setValues([])} disabled={!v} label={label} />
    </>
  )
}

function DateRangeControl({ o, values, setValues, label }: ControlProps) {
  const g = o.granularity ?? 'day'
  const type = g === 'month' ? 'month' : 'date'
  // 한쪽만 입력한 상태는 필터에 반영하지 않고 여기서만 들고 있는다
  const [draft, setDraft] = useState<[string, string] | null>(null)
  const [from, to] = draft ?? [toInputDate(values[0], g), toInputDate(values[1], g)]

  const change = (next: [string, string]) => {
    const v = rangeValues(next[0], next[1])
    if (v === null) setDraft(next)
    else {
      setDraft(null)
      setValues(v)
    }
  }

  return (
    <>
      <input className="dbd-input" type={type} aria-label={`${label} 시작`} value={from} max={to || undefined} onChange={(e) => change([e.target.value, to])} />
      <span className="dbd-filter__sep">~</span>
      <input className="dbd-input" type={type} aria-label={`${label} 끝`} value={to} min={from || undefined} onChange={(e) => change([from, e.target.value])} />
      <ClearButton
        onClick={() => {
          setDraft(null)
          setValues([])
        }}
        disabled={!from && !to}
        label={label}
      />
    </>
  )
}

export const filterWidget = defineWidget<FilterOptions>({
  type: 'filter',
  label: '필터',
  component: FilterWidget,
  optionsSchema: filterOptionsSchema,
  optionsForm: toFormSchema(filterOptionsSchema),
  // 선택지를 데이터셋에서 읽는 콤보만 슬롯이 있다
  slotsFor: (o) => (o.control === 'combo' || o.control === 'multiCombo' ? FILTER_SLOTS : []),
})
