import { describe, expect, it } from 'vitest'
import { formatValue } from './index'

describe('formatValue', () => {
  it.each([
    [1234567, 'auto', '1,234,567'],
    [12.345, 'auto', '12.35'],
    [1234.6, 'integer', '1,235'],
    [3, 'decimal', '3.00'],
    [162167100, 'koreanUnit', '1.6억'],
    [1235000, 'koreanUnit', '123.5만'],
    [3.2e12, 'koreanUnit', '3.2조'],
    [999, 'koreanUnit', '999'],
    [-25000, 'koreanUnit', '-2.5만'],
    [1600000, 'si', '1.6M'],
    [12.34, 'percent', '12.3%'],
    [0.1234, 'ratio', '12.3%'],
  ] as const)('%s / %s → %s', (v, preset, expected) => {
    expect(formatValue(v, preset)).toBe(expected)
  })

  it('통화(원)', () => {
    expect(formatValue(12000, 'currency')).toMatch(/12,000/)
  })

  it('decimals·prefix·suffix', () => {
    expect(formatValue(1234567, { preset: 'koreanUnit', decimals: 2, suffix: '원' })).toBe('123.46만원')
    expect(formatValue(5, { preset: 'integer', prefix: '+' })).toBe('+5')
  })

  it('날짜: ISO 문자열', () => {
    expect(formatValue('2026-03-05', 'date')).toBe('2026-03-05')
    expect(formatValue('2026-03-05T09:07:00', 'datetime')).toBe('2026-03-05 09:07')
  })

  it('빈 값은 –, 숫자 프리셋에 문자열은 그대로', () => {
    expect(formatValue(null)).toBe('–')
    expect(formatValue(undefined, 'koreanUnit')).toBe('–')
    expect(formatValue('서울', 'koreanUnit')).toBe('서울')
    expect(formatValue('잘못된 날짜', 'date')).toBe('잘못된 날짜')
  })
})
