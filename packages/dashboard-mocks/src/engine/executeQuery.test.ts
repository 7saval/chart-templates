import { describe, expect, it } from 'vitest'
import { executeQuery, QueryError } from './executeQuery'
import { contractDataset, CONTRACT_DATASET_ID as DS } from '../contract/fixtures'

// 필터·집계·정렬 의미는 계약 스위트가 검증한다. 여기서는 메모리 엔진 고유 동작만 본다.
const base = { datasetId: DS, params: {}, filters: [] }

describe('executeQuery', () => {
  it('maxRows를 넘으면 잘라내고 truncated=true', () => {
    const res = executeQuery(contractDataset(), base, { maxRows: 5 })
    expect(res.rows).toHaveLength(5)
    expect(res.truncated).toBe(true)
  })

  it('limit으로 자른 것은 truncated가 아니다', () => {
    const res = executeQuery(contractDataset(), { ...base, limit: 5 }, { maxRows: 5 })
    expect(res.truncated).toBe(false)
  })

  it('asParam target은 WHERE로 쓰지 않는다', () => {
    const res = executeQuery(contractDataset(), {
      ...base,
      filters: [{ id: 'p', name: 'p', operator: 'eq', values: ['x'], targets: [{ datasetId: DS, field: 'region', asParam: true }] }],
    })
    expect(res.rows).toHaveLength(8)
  })

  it('알 수 없는 필드는 QueryError(unknown_field)', () => {
    expect(() => executeQuery(contractDataset(), { ...base, slots: { x: ['nope'] } })).toThrow(QueryError)
  })

  it('측정값이 모두 null이면 sum은 null', () => {
    const ds = contractDataset()
    ds.rows = ds.rows.map((r) => ({ ...r, amount: null }))
    const res = executeQuery(ds, { ...base, slots: { y: ['amount'] }, aggregation: 'sum' })
    expect(res.rows).toEqual([{ amount: null }])
  })

  it('dimension 없이 집계하면 한 행', () => {
    const res = executeQuery(contractDataset(), { ...base, slots: { y: ['amount', 'qty'] }, aggregation: 'sum' })
    expect(res.rows).toEqual([{ amount: 3600, qty: 36 }])
  })

  it('날짜 값(일)은 같은 날의 모든 시각과 같다', () => {
    const ds = contractDataset()
    ds.rows = ds.rows.map((r, i) => ({ ...r, orderDate: `2026-01-0${(i % 3) + 1}T${String(i * 3).padStart(2, '0')}:00:00` }))
    const res = executeQuery(ds, {
      ...base,
      slots: { x: ['id'] },
      filters: [{ id: 'd', name: 'd', operator: 'between', values: ['2026-01-02', '2026-01-02'], targets: [{ datasetId: DS, field: 'orderDate' }] }],
    })
    expect(res.rows.map((r) => r.id)).toEqual([2, 5, 8])
  })
})
