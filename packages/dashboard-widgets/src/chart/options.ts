import { z } from 'zod'
import { formatSpecSchema } from '../format'

/** MVP 차트 12종(A.1). 변형은 variant로 흡수한다. */
export const CHART_VARIANTS = {
  line: ['basic', 'smooth', 'step'],
  column: ['basic', 'stacked', 'percent'],
  bar: ['basic', 'stacked', 'percent'],
  area: ['basic', 'stacked', 'percent'],
  pie: ['pie', 'doughnut', 'half'],
  bubble: ['basic'],
  plot: ['basic'],
  combo: ['lineColumn', 'areaLine'],
  radar: ['polygon', 'circle'],
  gauge: ['simple', 'half', 'multi'],
  treemap: ['basic'],
  pyramid: ['pyramid', 'funnel'],
} as const

export type ChartKind = keyof typeof CHART_VARIANTS
export const chartKindSchema = z.enum(Object.keys(CHART_VARIANTS) as [ChartKind, ...ChartKind[]])

const axisSchema = z
  .object({
    title: z.string().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    log: z.boolean().optional(),
    labelRotate: z.number().min(-90).max(90).optional(),
    format: formatSpecSchema.optional(),
  })
  .strict()

/**
 * 차트 위젯 옵션(WidgetSpec.options). 편집기 자동 폼의 원천이기도 하다.
 * 모든 항목이 선택이고, 빠진 값은 빌더 기본값을 쓴다.
 */
export const chartOptionsSchema = z
  .object({
    kind: chartKindSchema,
    variant: z.string().optional(),
    subtitle: z.string().optional(),
    legend: z
      .object({ show: z.boolean(), position: z.enum(['top', 'bottom', 'right']).optional() })
      .strict()
      .optional(),
    labels: z
      .object({
        show: z.boolean(),
        position: z.enum(['inside', 'outside', 'top']).optional(),
        format: formatSpecSchema.optional(),
      })
      .strict()
      .optional(),
    /** 값 축·툴팁 기본 포맷 */
    valueFormat: formatSpecSchema.optional(),
    valueAxis: axisSchema.optional(),
    categoryAxis: axisSchema.pick({ title: true, labelRotate: true }).optional(),
    /** combo 보조축 */
    secondaryAxis: axisSchema.optional(),
    /** line: 점선 */
    dashed: z.boolean().optional(),
    /** 기준선(markLine) */
    markLines: z.array(z.object({ value: z.number(), label: z.string().optional() }).strict()).optional(),
    /** 구간(markArea) */
    markAreas: z
      .array(z.object({ from: z.number(), to: z.number(), label: z.string().optional() }).strict())
      .optional(),
    /** 시리즈 색 덮어쓰기. 없으면 테마 팔레트 */
    colors: z.array(z.string()).optional(),
    dataZoom: z.boolean().optional(),
    animation: z.boolean().optional(),
    /** radar·area 채우기, bubble 투명도 등 */
    fill: z.boolean().optional(),
    opacity: z.number().min(0).max(1).optional(),
    /** plot: 평균 중심선 / 사분면 */
    centerLines: z.boolean().optional(),
    gauge: z
      .object({
        min: z.number().optional(),
        max: z.number().optional(),
        /** 구간 색: to 이하까지 color */
        bands: z.array(z.object({ to: z.number(), color: z.string() }).strict()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .superRefine((o, ctx) => {
    const allowed: readonly string[] = CHART_VARIANTS[o.kind]
    if (o.variant !== undefined && !allowed.includes(o.variant)) {
      ctx.addIssue({
        code: 'custom',
        path: ['variant'],
        message: `${o.kind}의 variant는 ${allowed.join(', ')} 중 하나여야 합니다`,
      })
    }
  })

export type ChartOptions = z.infer<typeof chartOptionsSchema>

export function variantOf(o: ChartOptions): string {
  return o.variant ?? CHART_VARIANTS[o.kind][0]
}
