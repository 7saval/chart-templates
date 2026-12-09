import { z } from 'zod'
import { formMeta, type FilterOperator, type SlotDef } from '@dashboard/core'

export const FILTER_CONTROL_LABELS = { date: '날짜', dateRange: '기간', combo: '단일 선택', multiCombo: '다중 선택' }
export const filterControlSchema = z.enum(['date', 'dateRange', 'combo', 'multiCombo'])
export type FilterControl = z.infer<typeof filterControlSchema>

/** 컨트롤별로 쓸 수 있는 FilterSpec 연산자. 편집기는 필터를 만들 때 이 표를 따른다. */
export const FILTER_CONTROL_OPERATORS: Record<FilterControl, FilterOperator[]> = {
  date: ['eq', 'gte', 'lte'],
  dateRange: ['between'],
  combo: ['eq', 'in'],
  multiCombo: ['in'],
}

/**
 * 선택지를 데이터셋에서 읽을 때의 슬롯(콤보 전용). 바인딩은 aggregation: 'count'로 두면 중복 없는 값이 온다.
 * 필터 위젯은 자기 필터를 적용하지 않으므로(core 규칙) 값을 골라도 선택지는 줄지 않는다.
 */
export const FILTER_SLOTS: SlotDef[] = [
  { name: 'category', label: '선택지 컬럼', role: 'dimension', accept: ['string', 'number', 'date', 'boolean'], min: 0, max: 1 },
]

const choiceValue = z.union([z.string(), z.number(), z.boolean()])
export const filterChoiceSchema = z.union([choiceValue, z.object({ value: choiceValue, label: z.string() }).strict()])

export const filterOptionsSchema = z
  .object({
    filterId: z.string().min(1).meta(formMeta({ title: '연결된 필터', group: '필터', widget: 'filterRef' })),
    control: filterControlSchema.meta(formMeta({ title: '입력 방식', group: '필터', enumLabels: FILTER_CONTROL_LABELS })),
    /** 날짜 컨트롤 단위. month면 'YYYY-MM' 값을 쓴다. 기본 day */
    granularity: z
      .enum(['day', 'month'])
      .optional()
      .meta(formMeta({ title: '날짜 단위', group: '필터', enumLabels: { day: '일', month: '월' }, visibleWhen: { control: ['date', 'dateRange'] } })),
    /** 고정 선택지. 있으면 바인딩 데이터보다 우선 */
    choices: z
      .array(filterChoiceSchema)
      .optional()
      .meta(
        formMeta({
          title: '고정 선택지',
          group: '선택지',
          widget: 'json',
          visibleWhen: { control: ['combo', 'multiCombo'] },
          description: '비우면 데이터 탭의 선택지 컬럼에서 읽는다. 예: ["서울", "부산"]',
        }),
      ),
    /** '선택 없음 = 전체' 항목 이름. 기본 '전체' */
    allLabel: z.string().optional().meta(formMeta({ title: "'전체' 문구", group: '선택지', visibleWhen: { control: ['combo', 'multiCombo'] } })),
    /** false면 필터 이름을 숨긴다 */
    showLabel: z.boolean().optional().meta(formMeta({ title: '필터 이름 표시', group: '모양' })),
  })
  .strict()

export type FilterChoiceInput = z.infer<typeof filterChoiceSchema>
export type FilterOptions = z.infer<typeof filterOptionsSchema>
