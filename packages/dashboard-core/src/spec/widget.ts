import { z } from 'zod'

/** 격자 단위 좌표(react-grid-layout). px가 아니다. */
export const widgetLayoutSchema = z
  .object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    w: z.number().int().min(1),
    h: z.number().int().min(1),
    minW: z.number().int().min(1).optional(),
    minH: z.number().int().min(1).optional(),
  })
  .strict()

export const aggregationSchema = z.enum(['sum', 'avg', 'min', 'max', 'count'])

export const dataBindingSchema = z
  .object({
    datasetId: z.string().min(1),
    /** 템플릿 슬롯 이름 → 컬럼명 목록. 예: { xField: ['month'], yField: ['sales', 'cost'] } */
    slots: z.record(z.string(), z.array(z.string().min(1))),
    aggregation: aggregationSchema.optional(),
    sort: z
      .array(z.object({ field: z.string().min(1), order: z.enum(['asc', 'desc']) }).strict())
      .optional(),
    limit: z.number().int().positive().optional(),
  })
  .strict()

/** 폴링 최소 주기(초). 7장 결정. */
export const MIN_REFRESH_SEC = 5

export const widgetSpecSchema = z
  .object({
    id: z.string().min(1),
    /** 위젯 레지스트리 키. core는 값을 제한하지 않는다(커스텀 위젯 허용). */
    type: z.string().min(1),
    templateId: z.string().min(1).optional(),
    layout: widgetLayoutSchema,
    title: z.string().optional(),
    chrome: z.enum(['none', 'titlebar']).optional(),
    binding: dataBindingSchema.optional(),
    /** 위젯 타입별 optionsSchema로 레지스트리가 2차 검증한다. */
    options: z.record(z.string(), z.unknown()),
    refresh: z.object({ intervalSec: z.number().int().min(MIN_REFRESH_SEC) }).strict().optional(),
  })
  .strict()

export type WidgetLayout = z.infer<typeof widgetLayoutSchema>
export type Aggregation = z.infer<typeof aggregationSchema>
export type DataBinding = z.infer<typeof dataBindingSchema>
export type WidgetSpec = z.infer<typeof widgetSpecSchema>
