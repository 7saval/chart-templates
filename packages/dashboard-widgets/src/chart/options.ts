import { z } from 'zod'
import { formMeta } from '@dashboard/core'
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

export const CHART_KIND_LABELS: Record<ChartKind, string> = {
  line: '꺾은선',
  column: '세로 막대',
  bar: '가로 막대',
  area: '영역',
  pie: '원형',
  bubble: '버블',
  plot: '산점도',
  combo: '혼합(막대+선)',
  radar: '방사형',
  gauge: '게이지',
  treemap: '트리맵',
  pyramid: '피라미드',
}

export const CHART_VARIANT_LABELS: Record<string, string> = {
  basic: '기본',
  smooth: '곡선',
  step: '계단',
  stacked: '누적',
  percent: '100% 누적',
  pie: '원형',
  doughnut: '도넛',
  half: '반원',
  lineColumn: '막대+선',
  areaLine: '영역+선',
  polygon: '다각형',
  circle: '원형',
  simple: '기본',
  multi: '여러 바늘',
  pyramid: '피라미드',
  funnel: '깔때기',
}

export const chartKindSchema = z
  .enum(Object.keys(CHART_VARIANTS) as [ChartKind, ...ChartKind[]])
  .meta(formMeta({ title: '차트 종류', enumLabels: CHART_KIND_LABELS }))

const CARTESIAN: ChartKind[] = ['line', 'column', 'bar', 'area', 'combo']
const WITH_AXES: ChartKind[] = [...CARTESIAN, 'bubble', 'plot']
const when = (...kinds: ChartKind[]) => ({ kind: kinds })

const axisSchema = z
  .object({
    title: z.string().optional().meta(formMeta({ title: '축 제목' })),
    min: z.number().optional().meta(formMeta({ title: '최솟값' })),
    max: z.number().optional().meta(formMeta({ title: '최댓값' })),
    log: z.boolean().optional().meta(formMeta({ title: '로그 축' })),
    labelRotate: z.number().min(-90).max(90).optional().meta(formMeta({ title: '라벨 회전(도)' })),
    format: formatSpecSchema.optional().meta(formMeta({ title: '라벨 포맷' })),
  })
  .strict()

const POSITION_LABELS = { top: '위', bottom: '아래', right: '오른쪽', inside: '안쪽', outside: '바깥쪽' }

/**
 * 차트 위젯 옵션(WidgetSpec.options). 편집기 자동 폼의 원천이기도 하다(.meta = FormMeta).
 * 모든 항목이 선택이고, 빠진 값은 빌더 기본값을 쓴다.
 */
export const chartOptionsSchema = z
  .object({
    kind: chartKindSchema.meta(formMeta({ title: '차트 종류', group: '기본', enumLabels: CHART_KIND_LABELS })),
    variant: z
      .string()
      .optional()
      .meta(formMeta({ title: '모양', group: '기본', optionsBy: { field: 'kind', map: CHART_VARIANTS }, enumLabels: CHART_VARIANT_LABELS })),
    subtitle: z.string().optional().meta(formMeta({ title: '부제목', group: '기본' })),
    legend: z
      .object({
        show: z.boolean().meta(formMeta({ title: '표시' })),
        position: z.enum(['top', 'bottom', 'right']).optional().meta(formMeta({ title: '위치', enumLabels: POSITION_LABELS })),
      })
      .strict()
      .optional()
      .meta(formMeta({ title: '범례', group: '범례·라벨' })),
    labels: z
      .object({
        show: z.boolean().meta(formMeta({ title: '표시' })),
        position: z.enum(['inside', 'outside', 'top']).optional().meta(formMeta({ title: '위치', enumLabels: POSITION_LABELS })),
        format: formatSpecSchema.optional().meta(formMeta({ title: '포맷' })),
      })
      .strict()
      .optional()
      .meta(formMeta({ title: '값 라벨', group: '범례·라벨' })),
    /** 값 축·툴팁 기본 포맷 */
    valueFormat: formatSpecSchema.optional().meta(formMeta({ title: '값 포맷', group: '값·축' })),
    valueAxis: axisSchema.optional().meta(formMeta({ title: '값 축', group: '값·축', visibleWhen: when(...WITH_AXES) })),
    categoryAxis: axisSchema
      .pick({ title: true, labelRotate: true })
      .optional()
      .meta(formMeta({ title: '항목 축', group: '값·축', visibleWhen: when(...WITH_AXES) })),
    /** combo 보조축 */
    secondaryAxis: axisSchema.optional().meta(formMeta({ title: '보조 축', group: '값·축', visibleWhen: when('combo') })),
    /** line: 점선 */
    dashed: z.boolean().optional().meta(formMeta({ title: '점선', group: '모양', visibleWhen: when('line') })),
    /** 기준선(markLine) */
    markLines: z
      .array(z.object({ value: z.number(), label: z.string().optional() }).strict())
      .optional()
      .meta(formMeta({ title: '기준선', group: '기준선·구간', widget: 'json', visibleWhen: when(...CARTESIAN), description: '[{ "value": 80, "label": "목표" }]' })),
    /** 구간(markArea) */
    markAreas: z
      .array(z.object({ from: z.number(), to: z.number(), label: z.string().optional() }).strict())
      .optional()
      .meta(formMeta({ title: '구간', group: '기준선·구간', widget: 'json', visibleWhen: when(...CARTESIAN), description: '[{ "from": 0, "to": 50, "label": "주의" }]' })),
    /** 시리즈 색 덮어쓰기. 없으면 테마 팔레트 */
    colors: z.array(z.string()).optional().meta(formMeta({ title: '색', group: '모양', widget: 'colors' })),
    dataZoom: z.boolean().optional().meta(formMeta({ title: '확대·이동', group: '모양', visibleWhen: when(...WITH_AXES) })),
    animation: z.boolean().optional().meta(formMeta({ title: '애니메이션', group: '모양' })),
    /** radar·area 채우기, bubble 투명도 등 */
    fill: z.boolean().optional().meta(formMeta({ title: '채우기', group: '모양', visibleWhen: when('radar') })),
    opacity: z.number().min(0).max(1).optional().meta(formMeta({ title: '불투명도(0~1)', group: '모양', visibleWhen: when('bubble', 'plot', 'area', 'radar', 'combo') })),
    /** plot: 평균 중심선 / 사분면 */
    centerLines: z.boolean().optional().meta(formMeta({ title: '평균 중심선', group: '모양', visibleWhen: when('plot', 'bubble') })),
    gauge: z
      .object({
        min: z.number().optional().meta(formMeta({ title: '최솟값' })),
        max: z.number().optional().meta(formMeta({ title: '최댓값' })),
        /** 구간 색: to 이하까지 color */
        bands: z
          .array(z.object({ to: z.number(), color: z.string() }).strict())
          .optional()
          .meta(formMeta({ title: '구간 색', widget: 'json', description: '[{ "to": 60, "color": "#22a06b" }]' })),
      })
      .strict()
      .optional()
      .meta(formMeta({ title: '게이지', group: '게이지', visibleWhen: when('gauge') })),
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
