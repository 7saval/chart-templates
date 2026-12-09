import { describe, expect, it } from 'vitest'
import { dashboardSpecSchema, validateSlotMapping, widgetSpecSchema, type SlotDef } from './index'
import { validDashboard } from '../test/fixtures'

describe('dashboardSpecSchema', () => {
  it('정상 Spec을 통과시킨다', () => {
    const result = dashboardSpecSchema.safeParse(validDashboard())
    expect(result.success).toBe(true)
  })

  it('알 수 없는 최상위 키는 거부한다(strict)', () => {
    const result = dashboardSpecSchema.safeParse({ ...validDashboard(), unknownKey: 1 })
    expect(result.success).toBe(false)
  })

  it('slides가 비어 있으면 거부한다', () => {
    const result = dashboardSpecSchema.safeParse({ ...validDashboard(), slides: [] })
    expect(result.success).toBe(false)
  })

  it('위젯 id가 슬라이드를 넘어 중복되면 거부한다', () => {
    const spec = validDashboard()
    spec.slides.push({ ...spec.slides[0], id: 's2' })
    const result = dashboardSpecSchema.safeParse(spec)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toMatch(/위젯 id 중복/)
  })

  it('인터랙션이 존재하지 않는 위젯을 가리키면 거부한다', () => {
    const spec = validDashboard()
    spec.interactions[0].action.targetWidgetIds = ['ghost']
    const result = dashboardSpecSchema.safeParse(spec)
    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toMatch(/ghost/)
  })

  it('필터 위젯이 존재하지 않는 filterId를 가리키면 거부한다', () => {
    const spec = validDashboard()
    spec.slides[0].widgets.push({
      id: 'f1', type: 'filter', layout: { x: 0, y: 10, w: 3, h: 1 }, options: { filterId: 'nope' },
    })
    const result = dashboardSpecSchema.safeParse(spec)
    expect(result.success).toBe(false)
  })

  it('schemaVersion은 양의 정수여야 한다', () => {
    expect(dashboardSpecSchema.safeParse({ ...validDashboard(), schemaVersion: 1.5 }).success).toBe(false)
  })
})

describe('widgetSpecSchema', () => {
  const base = { id: 'w', type: 'chart', layout: { x: 0, y: 0, w: 4, h: 3 }, options: {} }

  it('알 수 없는 위젯 type도 통과한다(레지스트리가 판단)', () => {
    expect(widgetSpecSchema.safeParse({ ...base, type: 'custom.myWidget' }).success).toBe(true)
  })

  it('폴링 주기는 최소 5초', () => {
    expect(widgetSpecSchema.safeParse({ ...base, refresh: { intervalSec: 4 } }).success).toBe(false)
    expect(widgetSpecSchema.safeParse({ ...base, refresh: { intervalSec: 5 } }).success).toBe(true)
  })

  it('격자 밖 좌표는 거부한다(w는 1 이상, x는 0 이상)', () => {
    expect(widgetSpecSchema.safeParse({ ...base, layout: { x: -1, y: 0, w: 4, h: 3 } }).success).toBe(false)
    expect(widgetSpecSchema.safeParse({ ...base, layout: { x: 0, y: 0, w: 0, h: 3 } }).success).toBe(false)
  })
})

describe('validateSlotMapping', () => {
  const slots = [
    { name: 'category', label: '항목', role: 'dimension', accept: ['string'], min: 1, max: 1 },
    { name: 'value', label: '값', role: 'measure', accept: ['number'], min: 1, max: 3 },
  ] as const satisfies SlotDef[]

  it('정상 매핑은 오류 없음', () => {
    expect(validateSlotMapping([...slots], { category: ['region'], value: ['amount', 'qty'] })).toEqual([])
  })

  it('필수 누락·최대 초과·알 수 없는 슬롯', () => {
    expect(validateSlotMapping([...slots], { value: ['a', 'b', 'c', 'd'], extra: ['x'] })).toEqual([
      '알 수 없는 슬롯: extra',
      '항목: 최소 1개 필요',
      '값: 최대 3개',
    ])
  })
})
