import { z } from 'zod'

export const filterOperatorSchema = z.enum(['eq', 'in', 'gte', 'lte', 'between'])

export const filterTargetSchema = z
  .object({
    datasetId: z.string().min(1),
    field: z.string().min(1),
    /** true면 WHERE 조건이 아니라 데이터셋 파라미터로 전달한다. */
    asParam: z.boolean().optional(),
  })
  .strict()

/** 대시보드 전역 필터. 필터 위젯은 options.filterId로 이 항목을 가리킨다. */
export const filterSpecSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    operator: filterOperatorSchema,
    values: z.array(z.unknown()),
    targets: z.array(filterTargetSchema).min(1),
  })
  .strict()

export type FilterOperator = z.infer<typeof filterOperatorSchema>
export type FilterTarget = z.infer<typeof filterTargetSchema>
export type FilterSpec = z.infer<typeof filterSpecSchema>
