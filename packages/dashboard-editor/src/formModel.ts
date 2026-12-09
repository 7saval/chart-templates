import type { FormSchema } from '@dashboard/core'

/**
 * 옵션 자동 폼 규칙(순수 함수). 편집기는 JSON Schema(+FormMeta)만 읽고 zod에 의존하지 않는다.
 * 그릴 수 없는 모양(배열·레코드·anyOf)은 JSON 직접 편집으로 떨어진다.
 */
export type FieldKind =
  | 'string'
  | 'textarea'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'enum'
  | 'object'
  | 'format'
  | 'color'
  | 'colors'
  | 'filterRef'
  | 'json'

export type Values = Record<string, unknown>

function typeOf(p: FormSchema): string | undefined {
  return Array.isArray(p.type) ? p.type.find((t) => t !== 'null') : p.type
}

export function fieldKind(p: FormSchema): FieldKind {
  if (p.widget) return p.widget
  if (p.enum || p.optionsBy) return 'enum'
  switch (typeOf(p)) {
    case 'string':
      return 'string'
    case 'number':
      return 'number'
    case 'integer':
      return 'integer'
    case 'boolean':
      return 'boolean'
    case 'object':
      return p.properties && Object.keys(p.properties).length > 0 ? 'object' : 'json'
    default:
      return 'json'
  }
}

/** visibleWhen은 최상위 형제 필드 값을 본다. 값이 없으면(기본값) 목록에 없는 것으로 본다 */
export function isVisible(p: FormSchema, root: Values): boolean {
  if (p.hidden) return false
  return Object.entries(p.visibleWhen ?? {}).every(([field, allowed]) => allowed.includes(root[field]))
}

export type Choice = { value: string; label: string }

/** enum 선택지. optionsBy가 있으면 기준 필드 값에 맞는 목록(기준 값이 없으면 빈 목록) */
export function enumChoices(p: FormSchema, root: Values): Choice[] {
  let values: readonly unknown[] = p.enum ?? []
  if (p.optionsBy) {
    const key = root[p.optionsBy.field]
    values = typeof key === 'string' ? (p.optionsBy.map[key] ?? []) : []
  }
  return values.map((v) => ({ value: String(v), label: p.enumLabels?.[String(v)] ?? String(v) }))
}

export type FieldGroup = { name: string; fields: [string, FormSchema][] }

/** 최상위 필드를 group별로 묶는다(처음 나온 순서 유지). group이 없으면 '일반' */
export function groupFields(form: FormSchema): FieldGroup[] {
  const groups = new Map<string, FieldGroup>()
  for (const [name, p] of Object.entries(form.properties ?? {})) {
    const g = p.group ?? '일반'
    if (!groups.has(g)) groups.set(g, { name: g, fields: [] })
    groups.get(g)!.fields.push([name, p])
  }
  return [...groups.values()]
}

/** 기준 필드가 바뀌어 optionsBy 목록에서 빠진 값은 지운다(예: 차트 종류를 바꾸면 맞지 않는 모양) */
export function pruneOptionsBy(form: FormSchema, values: Values): Values {
  let out = values
  for (const [name, p] of Object.entries(form.properties ?? {})) {
    if (!p.optionsBy || values[name] === undefined) continue
    if (!enumChoices(p, values).some((c) => c.value === String(values[name]))) {
      if (out === values) out = { ...values }
      delete out[name]
    }
  }
  return out
}

/** 객체 필드를 처음 만들 때 필수 하위 필드를 채운 시작값(예: 범례 위치만 고르면 show: true) */
export function seedObject(p: FormSchema): Values {
  const out: Values = {}
  for (const name of p.required ?? []) {
    const c = p.properties?.[name]
    if (!c) continue
    const k = fieldKind(c)
    if (k === 'boolean') out[name] = true
    else if (k === 'enum') out[name] = c.enum?.[0]
    else if (k === 'number' || k === 'integer') out[name] = c.minimum ?? 0
    else if (k === 'object' || k === 'format') out[name] = seedObject(c)
    else if (k === 'colors') out[name] = []
    else out[name] = ''
  }
  return out
}

/** 객체 값에서 키 하나를 바꾼다. undefined면 키를 지운다 */
export function withKey(obj: Values, key: string, value: unknown): Values {
  const next = { ...obj }
  if (value === undefined) delete next[key]
  else next[key] = value
  return next
}

/** 숫자 입력 확정값. 빈 칸이면 undefined, 정수 필드는 반올림, 범위 밖이면 경계로 */
export function parseNumber(text: string, p: FormSchema, integer: boolean): number | undefined {
  if (text.trim() === '') return undefined
  let n = Number(text)
  if (!Number.isFinite(n)) return undefined
  if (integer) n = Math.round(n)
  if (typeof p.minimum === 'number') n = Math.max(p.minimum, n)
  if (typeof p.maximum === 'number') n = Math.min(p.maximum, n)
  return n
}

/** optionsSchema.safeParse 실패 결과 → 읽을 수 있는 문장 목록(zod issues 모양만 가정) */
export function issueMessages(error: unknown): string[] {
  const issues = (error as { issues?: { path?: PropertyKey[]; message?: string }[] } | undefined)?.issues
  if (!Array.isArray(issues)) return ['옵션이 올바르지 않습니다']
  return issues.map((i) => {
    const path = (i.path ?? []).map(String).join('.')
    return path ? `${path}: ${i.message ?? '올바르지 않음'}` : (i.message ?? '올바르지 않음')
  })
}
