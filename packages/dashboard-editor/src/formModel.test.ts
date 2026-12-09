import { describe, expect, it } from 'vitest'
import type { FormSchema } from '@dashboard/core'
import { enumChoices, fieldKind, groupFields, isVisible, issueMessages, parseNumber, pruneOptionsBy, seedObject } from './formModel'

const form: FormSchema = {
  type: 'object',
  required: ['kind'],
  properties: {
    kind: { type: 'string', enum: ['line', 'pie'], title: '종류', group: '기본', enumLabels: { line: '선', pie: '원' } },
    variant: { type: 'string', title: '모양', group: '기본', optionsBy: { field: 'kind', map: { line: ['basic', 'smooth'], pie: ['pie', 'doughnut'] } } },
    legend: {
      type: 'object',
      title: '범례',
      group: '범례',
      required: ['show'],
      properties: { show: { type: 'boolean' }, position: { type: 'string', enum: ['top', 'bottom'] } },
    },
    dashed: { type: 'boolean', title: '점선', visibleWhen: { kind: ['line'] } },
    marks: { type: 'array', items: { type: 'number' }, title: '기준선', widget: 'json' },
    extra: { type: 'array', items: { type: 'number' }, title: '기타' },
    secret: { type: 'string', hidden: true },
  },
}
const p = form.properties!

describe('formModel', () => {
  it('필드 종류: widget 우선, enum·optionsBy, 그릴 수 없으면 json', () => {
    expect(['kind', 'variant', 'legend', 'dashed', 'marks', 'extra'].map((k) => fieldKind(p[k]))).toEqual([
      'enum',
      'enum',
      'object',
      'boolean',
      'json',
      'json',
    ])
    expect(fieldKind({ type: ['integer', 'null'] })).toBe('integer')
  })

  it('visibleWhen·hidden', () => {
    expect(isVisible(p.dashed, { kind: 'line' })).toBe(true)
    expect(isVisible(p.dashed, { kind: 'pie' })).toBe(false)
    expect(isVisible(p.dashed, {})).toBe(false)
    expect(isVisible(p.secret, {})).toBe(false)
  })

  it('enum 선택지: 라벨, optionsBy는 기준 필드 값으로', () => {
    expect(enumChoices(p.kind, {})).toEqual([
      { value: 'line', label: '선' },
      { value: 'pie', label: '원' },
    ])
    expect(enumChoices(p.variant, { kind: 'pie' }).map((c) => c.value)).toEqual(['pie', 'doughnut'])
    expect(enumChoices(p.variant, {})).toEqual([])
  })

  it('group 묶기(순서 유지, 없으면 일반)', () => {
    expect(groupFields(form).map((g) => [g.name, g.fields.map(([n]) => n)])).toEqual([
      ['기본', ['kind', 'variant']],
      ['범례', ['legend']],
      ['일반', ['dashed', 'marks', 'extra', 'secret']],
    ])
  })

  it('기준 필드가 바뀌면 맞지 않는 optionsBy 값을 지운다', () => {
    const v = { kind: 'pie', variant: 'smooth' }
    expect(pruneOptionsBy(form, v)).toEqual({ kind: 'pie' })
    const ok = { kind: 'line', variant: 'smooth' }
    expect(pruneOptionsBy(form, ok)).toBe(ok)
  })

  it('객체 시작값은 필수 하위 필드만 채운다', () => {
    expect(seedObject(p.legend)).toEqual({ show: true })
    expect(seedObject({ type: 'object', required: ['preset'], properties: { preset: { type: 'string', enum: ['auto', 'x'] } } })).toEqual({ preset: 'auto' })
  })

  it('숫자: 빈 칸 undefined, 정수 반올림, 범위 고정', () => {
    expect(parseNumber('', {}, false)).toBeUndefined()
    expect(parseNumber('2.6', {}, true)).toBe(3)
    expect(parseNumber('9', { maximum: 6 }, true)).toBe(6)
    expect(parseNumber('-1', { minimum: 0 }, false)).toBe(0)
  })

  it('검증 오류 문장', () => {
    expect(issueMessages({ issues: [{ path: ['marks', 0], message: '숫자여야 함' }] })).toEqual(['marks.0: 숫자여야 함'])
    expect(issueMessages('x')).toEqual(['옵션이 올바르지 않습니다'])
  })
})
