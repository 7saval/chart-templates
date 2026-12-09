import { describe, expect, it } from 'vitest'
import type { ColumnMeta } from '@dashboard/core'
import { footerValue, nextSort, pageCount, resolveColumns, sortRows, visibleRange } from './model'

describe('resolveColumns', () => {
  const cols: ColumnMeta[] = [
    { name: 'ts', label: '시각', dataType: 'date', role: 'dimension' },
    { name: 'host', label: '호스트', dataType: 'string', role: 'dimension' },
    { name: 'cpu', label: 'CPU', dataType: 'number', role: 'measure' },
  ]
  it('숫자는 오른쪽 정렬, 옵션 라벨·숨김·포맷', () => {
    const r = resolveColumns(cols, { host: { hidden: true }, cpu: { label: 'CPU(%)', format: { preset: 'percent' }, footer: 'avg' } })
    expect(r.map((c) => [c.name, c.label, c.align, c.footer])).toEqual([
      ['ts', '시각', 'left', undefined],
      ['cpu', 'CPU(%)', 'right', 'avg'],
    ])
    expect(r[1].format(12.34)).toBe('12.3%')
  })
  it('date 기본 포맷: 시각이 있으면 YYYY-MM-DD HH:mm, 날짜만이면 그대로', () => {
    const [ts] = resolveColumns(cols)
    expect(ts.format('2026-12-01')).toBe('2026-12-01')
    expect(ts.format('2026-12-01T09:05:00')).toBe('2026-12-01 09:05')
  })
})

describe('정렬', () => {
  const rows = [{ v: 3, s: '나' }, { v: null, s: '가' }, { v: 10, s: '다10' }, { v: 2, s: '다9' }]
  it('nextSort: asc → desc → 없음', () => {
    expect(nextSort(null, 'v')).toEqual({ field: 'v', order: 'asc' })
    expect(nextSort({ field: 'v', order: 'asc' }, 'v')).toEqual({ field: 'v', order: 'desc' })
    expect(nextSort({ field: 'v', order: 'desc' }, 'v')).toBeNull()
    expect(nextSort({ field: 'v', order: 'desc' }, 's')).toEqual({ field: 's', order: 'asc' })
  })
  it('숫자는 수치 비교, null은 방향과 상관없이 뒤', () => {
    expect(sortRows(rows, { field: 'v', order: 'asc' }).map((r) => r.v)).toEqual([2, 3, 10, null])
    expect(sortRows(rows, { field: 'v', order: 'desc' }).map((r) => r.v)).toEqual([10, 3, 2, null])
  })
  it('문자는 한국어·숫자 자연 정렬', () => {
    expect(sortRows(rows, { field: 's', order: 'asc' }).map((r) => r.s)).toEqual(['가', '나', '다9', '다10'])
  })
  it('정렬 없음이면 원래 배열 그대로', () => {
    expect(sortRows(rows, null)).toBe(rows)
  })
})

describe('합계·페이지·가상 범위', () => {
  const rows = [{ a: 1 }, { a: 2 }, { a: null }, { a: 5 }]
  it('footerValue', () => {
    expect(footerValue(rows, 'a', 'sum')).toBe(8)
    expect(footerValue(rows, 'a', 'avg')).toBeCloseTo(8 / 3)
    expect(footerValue(rows, 'a', 'min')).toBe(1)
    expect(footerValue(rows, 'a', 'max')).toBe(5)
    expect(footerValue(rows, 'a', 'count')).toBe(3)
    expect(footerValue([{ a: null }], 'a', 'sum')).toBeNull()
  })
  it('pageCount', () => {
    expect(pageCount(0, 50)).toBe(1)
    expect(pageCount(101, 50)).toBe(3)
  })
  it('visibleRange: 보이는 행 + overscan', () => {
    expect(visibleRange(0, 340, 34, 10_000, 5)).toEqual({ start: 0, end: 15 })
    expect(visibleRange(34_000, 340, 34, 10_000, 5)).toEqual({ start: 995, end: 1015 })
    expect(visibleRange(339_660, 340, 34, 10_000, 5)).toEqual({ start: 9985, end: 10_000 })
  })
})

import { checkFormSchema, GRID_SLOTS } from '@dashboard/core'
import { gridWidget } from './index'

describe('편집기 메타', () => {
  it('optionsForm 규칙, slotsFor = GRID_SLOTS', () => {
    expect(checkFormSchema(gridWidget.optionsForm!)).toEqual([])
    expect(gridWidget.slotsFor!({})).toBe(GRID_SLOTS)
  })
})
