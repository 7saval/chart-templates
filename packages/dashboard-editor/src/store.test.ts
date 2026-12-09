import { describe, expect, it } from 'vitest'
import { addWidget, createDashboard, removeWidgets, updateWidget, type WidgetSpec } from '@dashboard/core'
import { createEditorStore, HISTORY_LIMIT } from './store'

const w = (id: string): WidgetSpec => ({ id, type: 'text', layout: { x: 0, y: 0, w: 4, h: 2 }, options: { text: id } })
const make = () => createEditorStore(createDashboard({ id: 'd', title: 't' }))

describe('편집기 store', () => {
  it('apply → 실행취소 → 다시실행', () => {
    const s = make()
    const start = s.getState().spec
    s.getState().apply((x) => addWidget(x, w('a')))
    s.getState().apply((x) => updateWidget(x, 'a', { title: 'A' }))
    expect(s.getState().past).toHaveLength(2)
    s.getState().undo()
    expect(s.getState().spec.slides[0].widgets[0].title).toBeUndefined()
    s.getState().undo()
    expect(s.getState().spec).toBe(start)
    s.getState().redo()
    expect(s.getState().spec.slides[0].widgets).toHaveLength(1)
  })

  it('바뀐 것이 없으면 기록하지 않고, 새 편집은 다시실행 기록을 지운다', () => {
    const s = make()
    s.getState().apply((x) => x)
    expect(s.getState().past).toHaveLength(0)
    s.getState().apply((x) => addWidget(x, w('a')))
    s.getState().undo()
    s.getState().apply((x) => addWidget(x, w('b')))
    expect(s.getState().future).toHaveLength(0)
  })

  it('기록은 최대 HISTORY_LIMIT개', () => {
    const s = make()
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) s.getState().apply((x) => addWidget(x, w(`w${i}`)))
    expect(s.getState().past).toHaveLength(HISTORY_LIMIT)
  })

  it('선택한 위젯이 사라지면(삭제·실행취소) 선택 해제', () => {
    const s = make()
    s.getState().apply((x) => addWidget(x, w('a')))
    s.getState().select('a')
    s.getState().apply((x) => removeWidgets(x, ['a']))
    expect(s.getState().selectedId).toBeNull()
    s.getState().undo()
    s.getState().select('a')
    s.getState().undo()
    expect(s.getState().selectedId).toBeNull()
  })

  it('저장되지 않은 변경 판단: spec !== saved, applySilently는 처음 상태면 기준도 옮긴다', () => {
    const s = make()
    s.getState().applySilently((x) => addWidget(x, w('a')))
    expect(s.getState().spec).toBe(s.getState().saved)
    s.getState().apply((x) => updateWidget(x, 'a', { title: 'A' }))
    expect(s.getState().spec).not.toBe(s.getState().saved)
    s.getState().applySilently((x) => updateWidget(x, 'a', { title: 'B' }))
    expect(s.getState().past).toHaveLength(1)
    s.getState().markSaved(s.getState().spec)
    expect(s.getState().spec).toBe(s.getState().saved)
  })
})
