import { z } from 'zod'
import type { SlotDef } from './template'

/**
 * 편집기 자동 폼 메타. 위젯 패키지가 옵션 zod 스키마에 `.meta(formMeta({...}))`로 붙이고,
 * `z.toJSONSchema`로 만든 JSON Schema를 WidgetDefinition.optionsForm으로 넘긴다.
 * 편집기는 JSON Schema만 읽는다(zod에 의존하지 않음). 메타 키는 JSON Schema에 그대로 실린다.
 */
export type FormMeta = {
  title?: string
  description?: string
  /** 폼 섹션 이름(최상위 필드에만) */
  group?: string
  /**
   * 기본 입력 대신 쓸 전용 입력.
   * format: 포맷 프리셋 / color: 색 하나 / colors: 색 목록 / textarea: 여러 줄 /
   * json: JSON 직접 편집(복잡한 배열) / filterRef: 대시보드 필터 연결
   */
  widget?: 'format' | 'color' | 'colors' | 'textarea' | 'json' | 'filterRef'
  /** enum 값 → 화면 라벨 */
  enumLabels?: Record<string, string>
  /** 최상위 형제 필드 값이 목록 중 하나일 때만 보인다. 예: { kind: ['gauge'] } */
  visibleWhen?: Record<string, readonly unknown[]>
  /** 선택지가 다른 필드 값에 따라 바뀐다. 예: variant는 kind별 목록 */
  optionsBy?: { field: string; map: Record<string, readonly string[]> }
  /** 폼에서 숨김(다른 UI가 다루는 필드) */
  hidden?: boolean
}

/** 타입 검사용 항등 함수: schema.meta(formMeta({ title: '범례' })) */
export function formMeta(m: FormMeta): FormMeta {
  return m
}

/** 편집기가 읽는 JSON Schema(필요한 부분만 타입으로 둔다) */
export type FormSchema = FormMeta & {
  type?: string | string[]
  enum?: unknown[]
  properties?: Record<string, FormSchema>
  required?: string[]
  items?: FormSchema
  anyOf?: FormSchema[]
  minimum?: number
  maximum?: number
  default?: unknown
  [key: string]: unknown
}

/** 옵션 zod 스키마 → 편집기 폼 스키마. 검증 전용 로직(refine)은 빠지고 메타는 남는다. */
export function toFormSchema(schema: z.ZodType): FormSchema {
  return z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as FormSchema
}

/**
 * optionsForm이 편집기 규칙을 지키는지 검사한다(위젯 패키지 테스트용).
 * 최상위 필드: title 필수, visibleWhen·optionsBy가 실제 필드·enum 값을 가리키는지.
 */
export function checkFormSchema(form: FormSchema): string[] {
  const errors: string[] = []
  const props = form.properties ?? {}
  for (const [name, p] of Object.entries(props)) {
    for (const [field, values] of Object.entries(p.visibleWhen ?? {})) {
      const target = props[field]
      if (!target) errors.push(`${name}.visibleWhen: 없는 필드 ${field}`)
      else if (target.enum) for (const v of values) if (!target.enum.includes(v)) errors.push(`${name}.visibleWhen: ${field}에 없는 값 ${String(v)}`)
    }
    if (p.optionsBy && !props[p.optionsBy.field]) errors.push(`${name}.optionsBy: 없는 필드 ${p.optionsBy.field}`)
    if (!p.title && !p.hidden) errors.push(`${name}: title 없음`)
  }
  return errors
}

/** 그리드 위젯 슬롯. grid 위젯과 템플릿 카탈로그가 같이 쓴다. */
export const GRID_SLOTS: SlotDef[] = [
  { name: 'columns', label: '표시 컬럼', role: 'any', accept: ['string', 'number', 'date', 'boolean'], min: 1, max: 50 },
]
