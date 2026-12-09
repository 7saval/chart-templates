import { describe, expect, it } from 'vitest'
import type { DataBinding, DatasetMeta, SlotDef } from '@dashboard/core'
import { addToSlot, checkBinding, moveInSlot, removeFromSlot, sortableColumns, switchDataset } from './binding'

const slots: SlotDef[] = [
  { name: 'category', label: '카테고리', role: 'dimension', accept: ['string', 'date'], min: 1, max: 1 },
  { name: 'value', label: '값', role: 'measure', accept: ['number'], min: 1, max: 3 },
]
const sales: DatasetMeta = {
  id: 'sales',
  name: '매출',
  type: 'table',
  columns: [
    { name: 'month', label: '월', dataType: 'date', role: 'dimension' },
    { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
    { name: 'amount', label: '매출액', dataType: 'number', role: 'measure' },
    { name: 'cost', label: '비용', dataType: 'number', role: 'measure' },
  ],
}
const servers: DatasetMeta = {
  id: 'servers',
  name: '서버',
  type: 'table',
  columns: [
    { name: 'host', label: '호스트', dataType: 'string', role: 'dimension' },
    { name: 'cost', label: '비용', dataType: 'number', role: 'measure' },
  ],
}

describe('binding', () => {
  it('처음 고르면 필수 슬롯을 자동 매핑', () => {
    expect(switchDataset(undefined, sales, slots)).toEqual({ datasetId: 'sales', slots: { category: ['month'], value: ['amount'] } })
  })

  it('데이터셋을 바꾸면 남는 컬럼은 유지, 빈 필수 슬롯은 채움, 없는 정렬은 버림', () => {
    const prev: DataBinding = {
      datasetId: 'sales',
      slots: { category: ['region'], value: ['amount', 'cost'] },
      aggregation: 'sum',
      sort: [{ field: 'amount', order: 'desc' }, { field: 'cost', order: 'asc' }],
      limit: 10,
    }
    expect(switchDataset(prev, servers, slots)).toEqual({
      datasetId: 'servers',
      slots: { category: ['host'], value: ['cost'] },
      aggregation: 'sum',
      sort: [{ field: 'cost', order: 'asc' }],
      limit: 10,
    })
    expect(switchDataset(prev, sales, slots)).toBe(prev)
  })

  it('처음 연결이면 템플릿 기본값(집계·제한), 선택 슬롯만 있으면 첫 슬롯 하나를 채움', () => {
    const optional: SlotDef[] = [{ name: 'category', label: '선택지 컬럼', role: 'dimension', accept: ['string'], min: 0, max: 1 }]
    expect(switchDataset(undefined, sales, optional, { aggregation: 'count', limit: 50 })).toEqual({
      datasetId: 'sales',
      slots: { category: ['region'] },
      aggregation: 'count',
      limit: 50,
    })
    // 이미 연결된 바인딩을 바꿀 때는 기본값이 아니라 이전 값
    expect(switchDataset({ datasetId: 'servers', slots: {} }, sales, optional, { aggregation: 'count' })).not.toHaveProperty('aggregation')
  })

  it('슬롯에 넣기·빼기·순서', () => {
    let b: DataBinding = { datasetId: 'sales', slots: {} }
    b = addToSlot(b, slots[1], 'amount')
    b = addToSlot(b, slots[1], 'cost')
    expect(addToSlot(b, slots[1], 'cost')).toBe(b)
    expect(b.slots.value).toEqual(['amount', 'cost'])
    expect(moveInSlot(b, 'value', 1, 0).slots.value).toEqual(['cost', 'amount'])
    expect(moveInSlot(b, 'value', 1, 5)).toBe(b)
    // max 1 슬롯이 꽉 찼으면 교체
    b = addToSlot(addToSlot(b, slots[0], 'month'), slots[0], 'region')
    expect(b.slots.category).toEqual(['region'])
    // 빼서 비면 키를 지운다
    expect(removeFromSlot(b, 'category', 'region').slots).toEqual({ value: ['amount', 'cost'] })
    expect(removeFromSlot(b, 'category', 'nope')).toBe(b)
  })

  it('max가 2 이상이고 꽉 찼으면 더 넣지 않는다', () => {
    const s: SlotDef = { ...slots[1], max: 1 + 1 }
    const b: DataBinding = { datasetId: 'sales', slots: { value: ['amount', 'cost'] } }
    expect(addToSlot(b, s, 'x')).toBe(b)
  })

  it('점검: 개수·없는 컬럼·안 맞는 컬럼·없는 정렬', () => {
    const b: DataBinding = {
      datasetId: 'sales',
      slots: { category: ['amount'], value: ['gone'] },
      sort: [{ field: 'zzz', order: 'asc' }],
    }
    expect(checkBinding(slots, b, sales)).toEqual([
      '카테고리: 매출액은(는) 넣을 수 없는 컬럼',
      '값: 데이터셋에 없는 컬럼 gone',
      '정렬: 데이터셋에 없는 컬럼 zzz',
    ])
    expect(checkBinding(slots, { datasetId: 'sales', slots: {} }, undefined)).toEqual([
      '카테고리: 최소 1개 필요',
      '값: 최소 1개 필요',
      '슬롯에 컬럼을 하나 이상 넣으세요',
    ])
  })

  it('정렬 가능한 컬럼 = 슬롯에 넣은 컬럼, 없으면 전체', () => {
    expect(sortableColumns({ datasetId: 'sales', slots: { value: ['cost'] } }, sales).map((c) => c.name)).toEqual(['cost'])
    expect(sortableColumns({ datasetId: 'sales', slots: {} }, sales)).toHaveLength(4)
  })
})
