import { z } from 'zod'
import { filterSpecSchema } from './filter'
import { interactionSpecSchema } from './interaction'
import { widgetSpecSchema } from './widget'

export const slideSpecSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    /** MVP는 cols 12 고정. 레이아웃 프리셋의 소수 좌표 환산을 위해 필드로 둔다. */
    grid: z
      .object({
        cols: z.number().int().positive(),
        rowHeight: z.number().positive(),
        gap: z.number().min(0),
      })
      .strict(),
    widgets: z.array(widgetSpecSchema),
  })
  .strict()

const dashboardSpecBase = z
  .object({
    schemaVersion: z.number().int().positive(),
    id: z.string().min(1),
    title: z.string(),
    /** UI는 1슬라이드지만 Spec은 배열(7장). */
    slides: z.array(slideSpecSchema).min(1),
    filters: z.array(filterSpecSchema),
    interactions: z.array(interactionSpecSchema),
    /** 모든 데이터셋에 공통으로 붙는 기본 파라미터 */
    params: z.record(z.string(), z.unknown()).optional(),
    theme: z.object({ tokens: z.record(z.string(), z.string()).optional() }).strict().optional(),
    /** 서버가 채운다. 뷰어는 읽지 않는다. */
    meta: z
      .object({
        createdAt: z.iso.datetime().optional(),
        updatedAt: z.iso.datetime().optional(),
        ownerId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

/** 참조 무결성: 위젯 id 유일, 인터랙션·필터 위젯이 실제 대상을 가리키는지. */
export const dashboardSpecSchema = dashboardSpecBase.superRefine((spec, ctx) => {
  const widgetIds = new Set<string>()
  spec.slides.forEach((slide, si) =>
    slide.widgets.forEach((w, wi) => {
      if (widgetIds.has(w.id)) {
        ctx.addIssue({ code: 'custom', message: `위젯 id 중복: ${w.id}`, path: ['slides', si, 'widgets', wi, 'id'] })
      }
      widgetIds.add(w.id)
    }),
  )

  const filterIds = new Set(spec.filters.map((f) => f.id))
  if (filterIds.size !== spec.filters.length) {
    ctx.addIssue({ code: 'custom', message: '필터 id 중복', path: ['filters'] })
  }

  spec.interactions.forEach((it, ii) => {
    const refs = [it.source.widgetId, ...it.action.targetWidgetIds]
    for (const ref of refs) {
      if (!widgetIds.has(ref)) {
        ctx.addIssue({ code: 'custom', message: `인터랙션이 없는 위젯을 가리킴: ${ref}`, path: ['interactions', ii] })
      }
    }
  })

  spec.slides.forEach((slide, si) =>
    slide.widgets.forEach((w, wi) => {
      if (w.type !== 'filter') return
      const filterId = w.options.filterId
      if (typeof filterId !== 'string' || !filterIds.has(filterId)) {
        ctx.addIssue({
          code: 'custom',
          message: `필터 위젯이 없는 필터를 가리킴: ${String(filterId)}`,
          path: ['slides', si, 'widgets', wi, 'options', 'filterId'],
        })
      }
    }),
  )
})

export type SlideSpec = z.infer<typeof slideSpecSchema>
export type DashboardSpec = z.infer<typeof dashboardSpecSchema>
