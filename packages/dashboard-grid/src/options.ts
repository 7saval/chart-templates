import { z } from 'zod'
import { formatSpecSchema, formMeta } from '@dashboard/core'

export const FOOTER_LABELS = { sum: '합계', avg: '평균', min: '최소', max: '최대', count: '건수' }
export const footerAggregationSchema = z.enum(['sum', 'avg', 'min', 'max', 'count']).meta(formMeta({ enumLabels: FOOTER_LABELS }))

/** 컬럼별 표시 설정. 키는 컬럼명(binding.slots.columns의 값) */
export const gridColumnOptionsSchema = z
  .object({
    label: z.string().optional().meta(formMeta({ title: '이름' })),
    /** px. 생략하면 남은 폭을 나눠 쓴다 */
    width: z.number().int().min(40).max(800).optional().meta(formMeta({ title: '폭(px)' })),
    /** 생략 시 숫자는 오른쪽, 나머지는 왼쪽 */
    align: z.enum(['left', 'center', 'right']).optional().meta(formMeta({ title: '정렬', enumLabels: { left: '왼쪽', center: '가운데', right: '오른쪽' } })),
    format: formatSpecSchema.optional().meta(formMeta({ title: '포맷' })),
    /** 하단 합계 행에 보여줄 집계 */
    footer: footerAggregationSchema.optional().meta(formMeta({ title: '하단 집계', enumLabels: FOOTER_LABELS })),
    hidden: z.boolean().optional().meta(formMeta({ title: '숨김' })),
  })
  .strict()

export const gridOptionsSchema = z
  .object({
    columns: z
      .record(z.string(), gridColumnOptionsSchema)
      .optional()
      .meta(
        formMeta({
          title: '컬럼별 설정',
          group: '컬럼',
          widget: 'json',
          description: '{ "amount": { "label": "매출", "footer": "sum", "format": { "preset": "koreanUnit" } } }',
        }),
      ),
    /** scroll: 가상 스크롤(기본), paged: 페이지 나누기 */
    mode: z.enum(['scroll', 'paged']).optional().meta(formMeta({ title: '표시 방식', group: '표시', enumLabels: { scroll: '스크롤', paged: '페이지' } })),
    /** paged 모드 페이지 크기. 기본 50 */
    pageSize: z.number().int().min(5).max(500).optional().meta(formMeta({ title: '페이지 크기', group: '표시', visibleWhen: { mode: ['paged'] } })),
    /** 헤더 클릭 정렬. 기본 true */
    sortable: z.boolean().optional().meta(formMeta({ title: '헤더 클릭 정렬', group: '표시' })),
    rowNumbers: z.boolean().optional().meta(formMeta({ title: '행 번호', group: '모양' })),
    density: z.enum(['compact', 'normal']).optional().meta(formMeta({ title: '행 간격', group: '모양', enumLabels: { compact: '좁게', normal: '보통' } })),
    striped: z.boolean().optional().meta(formMeta({ title: '줄무늬', group: '모양' })),
    /** 합계 행 첫 칸 문구. 기본 '합계' */
    footerLabel: z.string().optional().meta(formMeta({ title: '합계 행 문구', group: '컬럼' })),
  })
  .strict()

export type FooterAggregation = z.infer<typeof footerAggregationSchema>
export type GridColumnOptions = z.infer<typeof gridColumnOptionsSchema>
export type GridOptions = z.infer<typeof gridOptionsSchema>
