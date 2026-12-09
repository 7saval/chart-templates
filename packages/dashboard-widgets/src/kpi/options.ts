import { z } from 'zod'
import type { SlotDef } from '@dashboard/core'
import { formatSpecSchema } from '../format'

/**
 * 스코어카드(KPI). 값 하나를 크게 보여주고, 있으면 목표 달성률·비교 증감·추이를 붙인다.
 * - value(필수): 보여줄 값
 * - target: 목표 값 컬럼. 없으면 options.target(고정값)
 * - secondaryValue: 비교 값(전월·전년 등). 없고 category가 있으면 직전 행 값과 비교
 * - category: 시계열 축. 있으면 마지막 행이 현재 값이고 전체 행으로 추이(스파크라인)를 그린다
 */
export const KPI_SLOTS: SlotDef[] = [
  { name: 'value', label: '값', role: 'measure', accept: ['number'], min: 1, max: 1 },
  { name: 'target', label: '목표', role: 'measure', accept: ['number'], min: 0, max: 1 },
  { name: 'secondaryValue', label: '비교 값', role: 'measure', accept: ['number'], min: 0, max: 1 },
  { name: 'category', label: '추이 기준(시간)', role: 'dimension', accept: ['string', 'date', 'number'], min: 0, max: 1 },
]

export const kpiOptionsSchema = z
  .object({
    /** 생략하면 100만 이상은 '16.2억'처럼 한국 단위로 줄인다 */
    valueFormat: formatSpecSchema.optional(),
    /** 값 옆에 작게 붙는 단위 텍스트 */
    unit: z.string().optional(),
    /** 값 아래 설명 */
    caption: z.string().optional(),
    /** 고정 목표값(target 슬롯이 없을 때) */
    target: z.number().optional(),
    /** 비교 문구. 기본 '이전 대비' */
    compareLabel: z.string().optional(),
    /** false면 감소가 좋은 지표(오류율·비용 등). 기본 true */
    higherIsBetter: z.boolean().optional(),
    /** category가 있을 때 추이 표시. 기본 true */
    trend: z.boolean().optional(),
    align: z.enum(['left', 'center']).optional(),
  })
  .strict()

export type KpiOptions = z.infer<typeof kpiOptionsSchema>
