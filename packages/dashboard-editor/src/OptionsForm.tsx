import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { FormSchema } from '@dashboard/core'
import {
  enumChoices,
  fieldKind,
  groupFields,
  isVisible,
  parseNumber,
  pruneOptionsBy,
  seedObject,
  withKey,
  type Values,
} from './formModel'
import { TextAreaField, TextField } from './TextField'

/**
 * 값 변경. strict면(JSON 직접 편집) 호출 쪽이 옵션 전체를 검증하고, 실패하면 오류 문장을 돌려주며 반영하지 않는다.
 * 그 외 입력은 UI가 값 모양을 지키므로 바로 반영한다.
 */
export type FieldChange = (value: unknown, strict?: boolean) => string | null

export type OptionsFormContext = {
  /** filterRef 필드 선택지 */
  filters: { id: string; name: string }[]
}

type Props = {
  form: FormSchema
  value: Values
  /** 바뀐 옵션 전체. strict면 검증 실패 시 오류 문장을 돌려준다 */
  onChange: (next: Values, strict: boolean) => string | null
  context: OptionsFormContext
}

/** FormSchema(JSON Schema + FormMeta)로 그리는 옵션 폼. group별 접는 섹션, visibleWhen·optionsBy 반영 */
export function OptionsForm({ form, value, onChange, context }: Props) {
  const required = new Set(form.required ?? [])
  const groups = groupFields(form)
    .map((g) => ({ ...g, fields: g.fields.filter(([, p]) => isVisible(p, value)) }))
    .filter((g) => g.fields.length > 0)
  if (groups.length === 0) return <p className="dbd-editor-hint">설정할 옵션이 없습니다</p>

  return (
    <div className="dbd-editor-form">
      {groups.map((g) => (
        <details key={g.name} className="dbd-editor-group" open>
          <summary>{g.name}</summary>
          {g.fields.map(([name, p]) => (
            <Field
              key={name}
              name={name}
              schema={p}
              value={value[name]}
              root={value}
              required={required.has(name)}
              context={context}
              onChange={(v, strict) => onChange(pruneOptionsBy(form, withKey(value, name, v)), strict ?? false)}
            />
          ))}
        </details>
      ))}
    </div>
  )
}

type FieldProps = {
  name: string
  schema: FormSchema
  value: unknown
  /** 최상위 옵션 값(optionsBy 기준 필드를 읽는다) */
  root: Values
  required: boolean
  context: OptionsFormContext
  onChange: FieldChange
}

const isObj = (v: unknown): v is Values => typeof v === 'object' && v !== null && !Array.isArray(v)

function Field(props: FieldProps) {
  const { name, schema, value, required, onChange } = props
  const id = useId()
  const kind = fieldKind(schema)
  const label = schema.title ?? name
  const reset =
    !required && value !== undefined ? (
      <button type="button" className="dbd-editor-icon-btn" aria-label={`${label} 기본값으로`} title="기본값으로" onClick={() => onChange(undefined)}>
        ↺
      </button>
    ) : null

  if (kind === 'boolean') {
    return (
      <div className="dbd-editor-field-row">
        <label className="dbd-editor-check">
          <Checkbox value={value} onChange={(v) => onChange(v)} />
          {label}
        </label>
        {reset}
      </div>
    )
  }

  if (kind === 'object') {
    const obj = isObj(value) ? value : undefined
    const childRequired = new Set(schema.required ?? [])
    return (
      <fieldset className="dbd-editor-fieldset">
        <legend>
          {label}
          {reset}
        </legend>
        {Object.entries(schema.properties ?? {})
          .filter(([, c]) => !c.hidden)
          .map(([k, c]) => (
            <Field
              key={k}
              name={k}
              schema={c}
              value={obj?.[k]}
              root={props.root}
              required={childRequired.has(k)}
              context={props.context}
              onChange={(v, strict) => {
                const next = withKey(obj ?? seedObject(schema), k, v)
                return onChange(Object.keys(next).length > 0 ? next : undefined, strict)
              }}
            />
          ))}
      </fieldset>
    )
  }

  return (
    <div className="dbd-editor-field">
      <div className="dbd-editor-field__head">
        <label htmlFor={id}>{label}</label>
        {reset}
      </div>
      <Control {...props} id={id} kind={kind} label={label} />
      {schema.description && kind !== 'json' && <p className="dbd-editor-hint">{schema.description}</p>}
    </div>
  )
}

function Control({
  id,
  kind,
  label,
  schema,
  value,
  root,
  required,
  context,
  onChange,
}: FieldProps & { id: string; kind: ReturnType<typeof fieldKind>; label: string }): ReactNode {
  switch (kind) {
    case 'string':
    case 'textarea': {
      const commit = (t: string) => onChange(t === '' && !required ? undefined : t)
      const text = typeof value === 'string' ? value : ''
      return kind === 'textarea' ? (
        <TextAreaField id={id} value={text} rows={4} onCommit={commit} />
      ) : (
        <TextField id={id} className="dbd-editor-input" value={text} onCommit={commit} />
      )
    }
    case 'number':
    case 'integer':
      return (
        <TextField
          id={id}
          className="dbd-editor-input"
          type="number"
          min={schema.minimum}
          max={schema.maximum}
          step={kind === 'integer' ? 1 : 'any'}
          placeholder="기본값"
          value={typeof value === 'number' ? String(value) : ''}
          onCommit={(t) => onChange(parseNumber(t, schema, kind === 'integer'))}
        />
      )
    case 'enum': {
      const choices = enumChoices(schema, root)
      const cur = value === undefined ? '' : String(value)
      return (
        <select id={id} value={cur} onChange={(e) => onChange(e.target.value === '' ? undefined : fromChoice(schema, e.target.value))}>
          {(!required || cur === '') && <option value="">{required ? '선택…' : '(기본)'}</option>}
          {cur !== '' && !choices.some((c) => c.value === cur) && <option value={cur}>{cur} (맞지 않음)</option>}
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      )
    }
    case 'filterRef': {
      const cur = typeof value === 'string' ? value : ''
      return (
        <select id={id} value={cur} onChange={(e) => onChange(e.target.value || undefined)}>
          {cur === '' && <option value="">필터 선택…</option>}
          {cur !== '' && !context.filters.some((f) => f.id === cur) && <option value={cur}>{cur} (없음)</option>}
          {context.filters.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name || f.id}
            </option>
          ))}
        </select>
      )
    }
    case 'color':
      return (
        <input
          id={id}
          type="color"
          className="dbd-editor-color"
          value={toHex(value)}
          title={typeof value === 'string' ? value : '기본값'}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'colors':
      return <ColorsField id={id} label={label} value={value} onChange={onChange} />
    case 'format':
      return <FormatField id={id} schema={schema} value={value} onChange={onChange} />
    default:
      return <JsonField id={id} value={value} required={required} placeholder={schema.description} onChange={onChange} />
  }
}

/** enum 값의 원래 타입 복원(숫자 enum 대비) */
function fromChoice(p: FormSchema, v: string): unknown {
  return p.enum?.find((e) => String(e) === v) ?? v
}

/** 값이 없으면 indeterminate(위젯 기본값 사용 중)로 보인다 */
function Checkbox({ value, onChange }: { value: unknown; onChange: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = value === undefined
  }, [value])
  return <input ref={ref} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
}

const HEX = /^#[0-9a-f]{6}$/i
function toHex(v: unknown): string {
  if (typeof v !== 'string') return '#000000'
  if (HEX.test(v)) return v
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(v)
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}` : '#000000'
}

const NEW_COLORS = ['#3b82f6', '#22a06b', '#f59e0b', '#e5484d', '#8b5cf6', '#06b6d4']

function ColorsField({ id, label, value, onChange }: { id: string; label: string; value: unknown; onChange: FieldChange }) {
  const list = Array.isArray(value) ? value.map(String) : []
  return (
    <div className="dbd-editor-colors" id={id}>
      {list.map((c, i) => (
        <span key={i} className="dbd-editor-colors__item">
          <input
            type="color"
            className="dbd-editor-color"
            aria-label={`${label} ${i + 1}`}
            value={toHex(c)}
            title={c}
            onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value : x)))}
          />
          <button
            type="button"
            className="dbd-editor-icon-btn"
            aria-label={`${label} ${i + 1} 삭제`}
            onClick={() => {
              const next = list.filter((_, j) => j !== i)
              onChange(next.length > 0 ? next : undefined)
            }}
          >
            ×
          </button>
        </span>
      ))}
      <button type="button" className="dbd-editor-btn" onClick={() => onChange([...list, NEW_COLORS[list.length % NEW_COLORS.length]])}>
        + 색
      </button>
    </div>
  )
}

/** 포맷 프리셋 + 소수 자릿수·앞뒤 글자. 프리셋을 고르지 않으면 위젯 기본 포맷 */
function FormatField({ id, schema, value, onChange }: { id: string; schema: FormSchema; value: unknown; onChange: FieldChange }) {
  const v = isObj(value) ? value : undefined
  const presetSchema = schema.properties?.preset ?? {}
  const decimals = schema.properties?.decimals ?? {}
  const set = (k: string, x: unknown) => onChange(withKey(v ?? { preset: 'auto' }, k, x))
  return (
    <div className="dbd-editor-format">
      <select id={id} value={typeof v?.preset === 'string' ? v.preset : ''} onChange={(e) => onChange(e.target.value ? { ...v, preset: e.target.value } : undefined)}>
        <option value="">(기본)</option>
        {enumChoices(presetSchema, {}).map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </select>
      {v && (
        <div className="dbd-editor-format__more">
          <label>
            <span>소수 자릿수</span>
            <TextField
              className="dbd-editor-input"
              type="number"
              min={decimals.minimum}
              max={decimals.maximum}
              step={1}
              placeholder="자동"
              value={typeof v.decimals === 'number' ? String(v.decimals) : ''}
              onCommit={(t) => set('decimals', parseNumber(t, decimals, true))}
            />
          </label>
          <label>
            <span>앞 글자</span>
            <TextField className="dbd-editor-input" value={typeof v.prefix === 'string' ? v.prefix : ''} onCommit={(t) => set('prefix', t || undefined)} />
          </label>
          <label>
            <span>뒤 글자</span>
            <TextField className="dbd-editor-input" value={typeof v.suffix === 'string' ? v.suffix : ''} onCommit={(t) => set('suffix', t || undefined)} />
          </label>
        </div>
      )}
    </div>
  )
}

/** 복잡한 값(배열·레코드)은 JSON으로 직접 편집. 잘못된 JSON·옵션 검증 실패는 반영하지 않고 입력을 남긴다 */
function JsonField({
  id,
  value,
  required,
  placeholder,
  onChange,
}: {
  id: string
  value: unknown
  required: boolean
  placeholder?: string
  onChange: FieldChange
}) {
  const pretty = value === undefined ? '' : JSON.stringify(value, null, 2)
  const [draft, setDraft] = useState<{ base: string; text: string; error: string | null } | null>(null)
  const live = draft && draft.base === pretty ? draft : null
  const commit = () => {
    if (!live || live.text === pretty) return setDraft(null)
    let parsed: unknown
    if (live.text.trim() === '') {
      if (required) return setDraft({ ...live, error: '값이 필요합니다' })
      parsed = undefined
    } else {
      try {
        parsed = JSON.parse(live.text)
      } catch {
        return setDraft({ ...live, error: 'JSON 형식이 아닙니다' })
      }
    }
    const error = onChange(parsed, true)
    setDraft(error ? { ...live, error } : null)
  }
  return (
    <>
      <textarea
        id={id}
        className="dbd-editor-json"
        spellCheck={false}
        rows={Math.min(12, Math.max(3, (live?.text ?? pretty).split('\n').length))}
        placeholder={placeholder}
        aria-invalid={live?.error ? true : undefined}
        value={live?.text ?? pretty}
        onChange={(e) => setDraft({ base: pretty, text: e.target.value, error: null })}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commit()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
      {live?.error && (
        <p className="dbd-editor-field-error" role="alert">
          {live.error}
        </p>
      )}
    </>
  )
}
