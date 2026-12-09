import { z } from 'zod'
import { formatSpecSchema } from '@dashboard/core'

export const footerAggregationSchema = z.enum(['sum', 'avg', 'min', 'max', 'count'])

/** 컬럼별 표시 설정. 키는 컬럼명(binding.slots.columns의 값) */
export const gridColumnOptionsSchema = z
  .object({
    label: z.string().optional(),
    /** px. 생략하면 남은 폭을 나눠 쓴다 */
    width: z.number().int().min(40).max(800).optional(),
    /** 생략 시 숫자는 오른쪽, 나머지는 왼쪽 */
    align: z.enum(['left', 'center', 'right']).optional(),
    format: formatSpecSchema.optional(),
    /** 하단 합계 행에 보여줄 집계 */
    footer: footerAggregationSchema.optional(),
    hidden: z.boolean().optional(),
  })
  .strict()

export const gridOptionsSchema = z
  .object({
    columns: z.record(z.string(), gridColumnOptionsSchema).optional(),
    /** scroll: 가상 스크롤(기본), paged: 페이지 나누기 */
    mode: z.enum(['scroll', 'paged']).optional(),
    /** paged 모드 페이지 크기. 기본 50 */
    pageSize: z.number().int().min(5).max(500).optional(),
    /** 헤더 클릭 정렬. 기본 true */
    sortable: z.boolean().optional(),
    rowNumbers: z.boolean().optional(),
    density: z.enum(['compact', 'normal']).optional(),
    striped: z.boolean().optional(),
    /** 합계 행 첫 칸 문구. 기본 '합계' */
    footerLabel: z.string().optional(),
  })
  .strict()

export type FooterAggregation = z.infer<typeof footerAggregationSchema>
export type GridColumnOptions = z.infer<typeof gridColumnOptionsSchema>
export type GridOptions = z.infer<typeof gridOptionsSchema>
