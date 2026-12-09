import { z } from 'zod'

/** MVP 이벤트. hover·drilldown·navigate는 후속(A.2). */
export const interactionEventSchema = z.enum(['itemClick', 'select', 'rowClick'])

export const interactionSpecSchema = z
  .object({
    id: z.string().min(1),
    source: z.object({ widgetId: z.string().min(1), event: interactionEventSchema }).strict(),
    action: z
      .object({
        type: z.enum(['filter', 'highlight']),
        targetWidgetIds: z.array(z.string().min(1)).min(1),
        /** 대상 위젯 데이터셋에서 필터를 걸 필드 */
        field: z.string().min(1),
        /** 소스 이벤트에서 값을 꺼낼 필드. 생략 시 field와 같다. */
        sourceField: z.string().min(1).optional(),
      })
      .strict(),
  })
  .strict()

export type InteractionEvent = z.infer<typeof interactionEventSchema>
export type InteractionSpec = z.infer<typeof interactionSpecSchema>
