import { z } from 'zod'
import type { ColumnMeta } from '../adapters'
import { aggregationSchema, type WidgetLayout, type WidgetSpec } from './widget'

/**
 * 슬롯 = 템플릿이 받는 데이터 자리. binding.slots의 키가 된다.
 * 이름은 역할로 짓는다(같은 이름 = 어느 위젯에서든 같은 뜻). 차트 종류를 바꿀 때 슬롯을 그대로 옮기기 위해서다.
 * MVP 슬롯: category, value, series, secondaryValue, target, x, y, size (+ 그리드 columns)
 * role 'any'는 dimension·measure를 가리지 않는 슬롯(그리드 columns)이다.
 */
export const slotDefSchema = z
  .object({
    name: z.string().min(1),
    /** 편집기에 보이는 라벨 */
    label: z.string(),
    role: z.enum(['dimension', 'measure', 'any']),
    accept: z.array(z.enum(['string', 'number', 'date', 'boolean'])).min(1),
    min: z.number().int().min(0),
    max: z.number().int().min(1),
  })
  .strict()
  .refine((s) => s.min <= s.max, { message: 'min은 max 이하여야 합니다' })

/**
 * 위젯 템플릿 = 위젯을 만드는 프리셋. 편집기에서 고르면 defaults를 펼친 WidgetSpec이 만들어지고,
 * 이후 템플릿이 바뀌어도 저장된 위젯은 바뀌지 않는다(templateId는 출처 기록용).
 */
export const widgetTemplateSchema = z
  .object({
    id: z.string().min(1),
    widgetType: z.string().min(1),
    group: z.enum(['chart', 'grid', 'media', 'filter', 'etc']),
    label: z.string(),
    /** SVG 마크업 문자열 */
    thumbnail: z.string(),
    slots: z.array(slotDefSchema),
    defaults: z
      .object({
        options: z.record(z.string(), z.unknown()),
        aggregation: aggregationSchema.optional(),
        limit: z.number().int().positive().optional(),
        size: z.object({ w: z.number().int().min(1), h: z.number().int().min(1) }).strict().optional(),
      })
      .strict(),
  })
  .strict()

export type SlotDef = z.infer<typeof slotDefSchema>
export type WidgetTemplate = z.infer<typeof widgetTemplateSchema>

/** 슬롯 매핑이 템플릿 슬롯 정의(필수·최대 개수·알 수 없는 슬롯)를 지키는지 검사한다. 오류 메시지 목록을 돌려준다. */
export function validateSlotMapping(slots: SlotDef[], mapping: Record<string, string[]>): string[] {
  const errors: string[] = []
  const known = new Set(slots.map((s) => s.name))
  for (const key of Object.keys(mapping)) {
    if (!known.has(key)) errors.push(`알 수 없는 슬롯: ${key}`)
  }
  for (const s of slots) {
    const n = mapping[s.name]?.length ?? 0
    if (n < s.min) errors.push(`${s.label}: 최소 ${s.min}개 필요`)
    if (n > s.max) errors.push(`${s.label}: 최대 ${s.max}개`)
  }
  return errors
}

export type InstantiateInput = {
  id: string
  /** 격자 좌표. w·h를 생략하면 템플릿 defaults.size(없으면 4×4) */
  position: { x: number; y: number; w?: number; h?: number }
  title?: string
  /** 데이터셋과 슬롯 매핑. 없으면 binding을 만들지 않는다(텍스트·이미지·고정 선택지 필터) */
  datasetId?: string
  slots?: Record<string, string[]>
  /** defaults.options 위에 덮어쓸 옵션(예: 필터 위젯의 filterId) */
  options?: Record<string, unknown>
}

/**
 * 템플릿 → WidgetSpec. defaults를 복사해 펼친다(이후 템플릿이 바뀌어도 위젯은 그대로).
 * 슬롯 매핑 검증은 호출 쪽(validateSlotMapping)에서 한다 — 편집 중에는 덜 채운 상태도 있기 때문이다.
 */
export function instantiateTemplate(t: WidgetTemplate, input: InstantiateInput): WidgetSpec {
  const size = t.defaults.size ?? { w: 4, h: 4 }
  const layout: WidgetLayout = {
    x: input.position.x,
    y: input.position.y,
    w: input.position.w ?? size.w,
    h: input.position.h ?? size.h,
  }
  return {
    id: input.id,
    type: t.widgetType,
    templateId: t.id,
    layout,
    ...(input.title !== undefined && { title: input.title, chrome: 'titlebar' as const }),
    ...(input.datasetId !== undefined && {
      binding: {
        datasetId: input.datasetId,
        slots: structuredClone(input.slots ?? {}),
        ...(t.defaults.aggregation && { aggregation: t.defaults.aggregation }),
        ...(t.defaults.limit !== undefined && { limit: t.defaults.limit }),
      },
    }),
    options: { ...structuredClone(t.defaults.options), ...structuredClone(input.options ?? {}) },
  }
}

/**
 * 데이터셋 컬럼으로 슬롯을 자동 매핑한다(편집기 첫 미리보기·AI 초안용).
 * 필수(min) 개수만 채운다. 역할·타입이 맞는 안 쓴 컬럼을 메타 순서대로 고르고,
 * 모자라면 이미 쓴 컬럼을 다시 쓴다(예: 측정값 2개뿐인 데이터셋의 버블 x·y·size).
 */
export function suggestSlotMapping(slots: SlotDef[], columns: ColumnMeta[]): Record<string, string[]> {
  const used = new Set<string>()
  const out: Record<string, string[]> = {}
  for (const s of slots) {
    if (s.min === 0) continue
    const fits = columns.filter((c) => (s.role === 'any' || c.role === s.role) && s.accept.includes(c.dataType))
    const fresh = fits.filter((c) => !used.has(c.name))
    const picked = [...fresh, ...fits.filter((c) => used.has(c.name))].slice(0, s.min).map((c) => c.name)
    if (picked.length === 0) continue
    picked.forEach((n) => used.add(n))
    out[s.name] = picked
  }
  return out
}
