import { z } from 'zod'
import { aggregationSchema } from './widget'

/**
 * 슬롯 = 템플릿이 받는 데이터 자리. binding.slots의 키가 된다.
 * 이름은 역할로 짓는다(같은 이름 = 어느 위젯에서든 같은 뜻). 차트 종류를 바꿀 때 슬롯을 그대로 옮기기 위해서다.
 * MVP 슬롯: category, value, series, secondaryValue, target, x, y, size (+ 그리드 columns)
 */
export const slotDefSchema = z
  .object({
    name: z.string().min(1),
    /** 편집기에 보이는 라벨 */
    label: z.string(),
    role: z.enum(['dimension', 'measure']),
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
