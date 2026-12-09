import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { addFilter, addWidget, createDashboard, type FormSchema } from '@dashboard/core'
import { createMemoryDatasetAdapter } from '@dashboard/mocks'
import { createWidgetRegistry, DashboardProvider, defineWidget } from '@dashboard/react'
import { DashboardEditor, type DashboardEditorHandle } from './index'

afterEach(cleanup)

const FORMAT: FormSchema = {
  type: 'object',
  widget: 'format',
  required: ['preset'],
  properties: { preset: { type: 'string', enum: ['auto', 'koreanUnit'], enumLabels: { auto: '자동', koreanUnit: '한국 단위' } }, decimals: { type: 'integer', minimum: 0, maximum: 6 } },
}
const form: FormSchema = {
  type: 'object',
  required: ['kind'],
  properties: {
    kind: { type: 'string', enum: ['line', 'pie'], title: '종류', group: '기본', enumLabels: { line: '선', pie: '원' } },
    variant: { type: 'string', title: '모양', group: '기본', optionsBy: { field: 'kind', map: { line: ['basic', 'smooth'], pie: ['pie', 'doughnut'] } }, enumLabels: { smooth: '곡선', doughnut: '도넛' } },
    legend: { type: 'object', title: '범례', group: '범례', required: ['show'], properties: { show: { type: 'boolean', title: '표시' }, position: { type: 'string', title: '위치', enum: ['top', 'bottom'] } } },
    dashed: { type: 'boolean', title: '점선', group: '모양', visibleWhen: { kind: ['line'] } },
    colors: { type: 'array', items: { type: 'string' }, title: '색', group: '모양', widget: 'colors' },
    valueFormat: { ...FORMAT, title: '값 포맷', group: '값' },
    marks: { type: 'array', items: { type: 'number' }, title: '기준선', group: '값', widget: 'json' },
    filterId: { type: 'string', title: '연결된 필터', group: '필터', widget: 'filterRef' },
  },
}
/** marks는 숫자 배열만 허용하는 검증 흉내 */
const optionsSchema = {
  safeParse(v: unknown) {
    const marks = (v as { marks?: unknown }).marks
    if (marks !== undefined && !(Array.isArray(marks) && marks.every((m) => typeof m === 'number'))) {
      return { success: false, error: { issues: [{ path: ['marks'], message: '숫자 배열이어야 합니다' }] } }
    }
    return { success: true }
  },
}
const registry = createWidgetRegistry([defineWidget({ type: 'chart', label: '차트', component: () => null, optionsForm: form, optionsSchema })])

function setup() {
  let spec = createDashboard({ id: 'd', title: 't' })
  spec = addFilter(spec, { id: 'f1', name: '지역', operator: 'in', values: [], targets: [] })
  spec = addWidget(spec, { id: 'a', type: 'chart', layout: { x: 0, y: 0, w: 4, h: 4 }, options: { kind: 'line', variant: 'smooth' } })
  const ref = { current: null as DashboardEditorHandle | null }
  render(
    <DashboardProvider adapters={{ dataset: createMemoryDatasetAdapter([]) }} widgets={registry}>
      <DashboardEditor initialSpec={spec} templates={[]} ref={(h) => void (ref.current = h)} />
    </DashboardProvider>,
  )
  fireEvent.click(document.querySelector('.dbd-editor-shield')!)
  fireEvent.click(screen.getByRole('tab', { name: '스타일' }))
  return { options: () => ref.current!.getSpec().slides[0].widgets[0].options }
}

describe('StylePanel', () => {
  it('enum·optionsBy·visibleWhen: 종류를 바꾸면 맞지 않는 모양을 지우고 점선 필드를 숨긴다', () => {
    const { options } = setup()
    expect(screen.getByLabelText('점선')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('종류'), { target: { value: 'pie' } })
    expect(options()).toEqual({ kind: 'pie' })
    expect(screen.queryByLabelText('점선')).toBeNull()
    fireEvent.change(screen.getByLabelText('모양'), { target: { value: 'doughnut' } })
    expect(options().variant).toBe('doughnut')
    fireEvent.click(screen.getByRole('button', { name: '모양 기본값으로' }))
    expect(options()).toEqual({ kind: 'pie' })
  })

  it('객체 필드: 하위 값만 골라도 필수 값을 채운다', () => {
    const { options } = setup()
    fireEvent.change(screen.getByLabelText('위치'), { target: { value: 'bottom' } })
    expect(options().legend).toEqual({ show: true, position: 'bottom' })
    fireEvent.click(screen.getByLabelText('표시'))
    expect(options().legend).toEqual({ show: false, position: 'bottom' })
  })

  it('포맷·색·필터 연결', () => {
    const { options } = setup()
    fireEvent.change(screen.getByLabelText('값 포맷'), { target: { value: 'koreanUnit' } })
    const dec = screen.getByLabelText('소수 자릿수')
    fireEvent.change(dec, { target: { value: '9' } })
    fireEvent.blur(dec)
    expect(options().valueFormat).toEqual({ preset: 'koreanUnit', decimals: 6 })

    fireEvent.click(screen.getByRole('button', { name: '+ 색' }))
    fireEvent.click(screen.getByRole('button', { name: '+ 색' }))
    fireEvent.change(screen.getByLabelText('색 2'), { target: { value: '#112233' } })
    expect(options().colors).toEqual(['#3b82f6', '#112233'])
    fireEvent.click(screen.getByRole('button', { name: '색 1 삭제' }))
    fireEvent.click(screen.getByRole('button', { name: '색 1 삭제' }))
    expect(options().colors).toBeUndefined()

    fireEvent.change(screen.getByLabelText('연결된 필터'), { target: { value: 'f1' } })
    expect(options().filterId).toBe('f1')
  })

  it('JSON 필드: 잘못된 JSON·검증 실패는 반영하지 않고 입력과 오류를 남긴다', () => {
    const { options } = setup()
    const box = screen.getByLabelText('기준선')
    fireEvent.change(box, { target: { value: '[1,' } })
    fireEvent.blur(box)
    expect(screen.getByRole('alert').textContent).toBe('JSON 형식이 아닙니다')
    fireEvent.change(box, { target: { value: '["a"]' } })
    fireEvent.blur(box)
    expect(screen.getByRole('alert').textContent).toBe('marks: 숫자 배열이어야 합니다')
    expect(options().marks).toBeUndefined()
    expect((box as HTMLTextAreaElement).value).toBe('["a"]')
    fireEvent.change(box, { target: { value: '[10, 20]' } })
    fireEvent.blur(box)
    expect(options().marks).toEqual([10, 20])
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
