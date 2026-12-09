import { describe, expect, it } from 'vitest'
import type { QueryResult } from '@dashboard/core'
import { rangeValues, resolveChoices, summarize, toggleValue, toInputDate } from './choices'

const data: QueryResult = {
  truncated: false,
  columns: [
    { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
    { name: 'n', label: '건수', dataType: 'number', role: 'measure' },
  ],
  rows: [{ region: '서울', n: 3 }, { region: '부산', n: 2 }, { region: '서울', n: 1 }, { region: null, n: 1 }],
}

describe('resolveChoices', () => {
  it('고정 choices가 우선, {value,label} 지원', () => {
    expect(resolveChoices(['A', { value: 1, label: '하나' }], data, { category: ['region'] })).toEqual([
      { value: 'A', label: 'A' },
      { value: 1, label: '하나' },
    ])
  })
  it('바인딩 데이터에서 중복·빈 값 제거', () => {
    expect(resolveChoices(undefined, data, { category: ['region'] }).map((c) => c.value)).toEqual(['서울', '부산'])
  })
  it('목록에 없는 선택값은 뒤에 붙인다', () => {
    expect(resolveChoices(['A'], undefined, undefined, ['Z']).map((c) => c.value)).toEqual(['A', 'Z'])
  })
})

describe('다중 선택', () => {
  const choices = resolveChoices(['서울', '부산', '대구'], undefined, undefined)
  it('summarize', () => {
    expect(summarize([], choices, '전체')).toBe('전체')
    expect(summarize(['부산'], choices, '전체')).toBe('부산')
    expect(summarize(['부산', '대구'], choices, '전체')).toBe('부산 외 1')
  })
  it('toggleValue는 선택지 순서를 따른다', () => {
    expect(toggleValue(['대구'], '서울', choices)).toEqual(['서울', '대구'])
    expect(toggleValue(['서울', '대구'], '서울', choices)).toEqual(['대구'])
  })
})

describe('기간', () => {
  it('rangeValues', () => {
    expect(rangeValues('', '')).toEqual([])
    expect(rangeValues('2026-01-01', '')).toBeNull()
    expect(rangeValues('2026-03-01', '2026-01-01')).toEqual(['2026-01-01', '2026-03-01'])
  })
  it('toInputDate', () => {
    expect(toInputDate('2026-03-15T10:00:00', 'day')).toBe('2026-03-15')
    expect(toInputDate('2026-03-15', 'month')).toBe('2026-03')
    expect(toInputDate(undefined, 'day')).toBe('')
  })
})
