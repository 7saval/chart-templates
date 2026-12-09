import { describe, expect, it } from 'vitest'
import type { DatasetAdapter, FilterSpec, QueryRequest } from '@dashboard/core'
import { CONTRACT_DATASET_ID as DS, contractDataset } from './fixtures'

type Setup = () => DatasetAdapter | Promise<DatasetAdapter>

/**
 * DatasetAdapter 계약 테스트 스위트.
 * 백엔드에 contractDataset()이 적재되어 있어야 한다. 호스트 어댑터는 이 스위트를 통과해야 완료다.
 *
 * @example
 * describeDatasetAdapterContract('ServerDatasetAdapter', () => createServerDatasetAdapter(...))
 */
export function describeDatasetAdapterContract(name: string, setup: Setup) {
  const q = async (partial: Partial<QueryRequest>, signal?: AbortSignal) =>
    (await setup()).query({ datasetId: DS, params: {}, filters: [], ...partial }, signal)
  const f = (field: string, operator: FilterSpec['operator'], values: unknown[]): FilterSpec => ({
    id: `f-${field}`,
    name: field,
    operator,
    values,
    targets: [{ datasetId: DS, field }],
  })
  const ids = async (filters: FilterSpec[]) => {
    const res = await q({ filters, slots: { k: ['id'] }, sort: [{ field: 'id', order: 'asc' }] })
    return res.rows.map((r) => r.id)
  }

  describe(`DatasetAdapter 계약: ${name}`, () => {
    describe('listDatasets', () => {
      it('계약 데이터셋과 컬럼 메타를 돌려준다', async () => {
        const list = await (await setup()).listDatasets()
        const meta = list.find((d) => d.id === DS)
        expect(meta, `${DS} 데이터셋이 없음`).toBeDefined()
        const expected = contractDataset().meta.columns.map(({ name, dataType, role }) => ({ name, dataType, role }))
        expect(meta!.columns.map(({ name, dataType, role }) => ({ name, dataType, role }))).toEqual(expected)
      })
    })

    describe('query — 조회', () => {
      it('slots가 없으면 전체 컬럼·전체 행', async () => {
        const res = await q({ sort: [{ field: 'id', order: 'asc' }] })
        expect(res.rows).toEqual(contractDataset().rows)
        expect(res.columns.map((c) => c.name)).toEqual(contractDataset().meta.columns.map((c) => c.name))
        expect(res.truncated).toBe(false)
      })

      it('slots 컬럼만, 슬롯 순서대로 돌려준다', async () => {
        const res = await q({ slots: { x: ['region'], y: ['amount'] }, sort: [{ field: 'amount', order: 'asc' }] })
        expect(res.columns.map((c) => c.name)).toEqual(['region', 'amount'])
        expect(res.rows[0]).toEqual({ region: '서울', amount: 100 })
      })

      it('숫자 컬럼은 number 타입으로 돌려준다', async () => {
        const res = await q({ slots: { y: ['amount', 'qty'] } })
        for (const r of res.rows) {
          expect(typeof r.amount).toBe('number')
          expect(typeof r.qty).toBe('number')
        }
      })
    })

    describe('query — 필터', () => {
      it('eq', async () => expect(await ids([f('region', 'eq', ['서울'])])).toEqual([1, 2, 6]))
      it('in', async () => expect(await ids([f('region', 'in', ['부산', '대구'])])).toEqual([3, 4, 5, 7, 8]))
      it('gte (숫자)', async () => expect(await ids([f('amount', 'gte', [500])])).toEqual([5, 6, 7, 8]))
      it('lte (숫자)', async () => expect(await ids([f('amount', 'lte', [200])])).toEqual([1, 2]))
      it('between (날짜, 양끝 포함)', async () =>
        expect(await ids([f('orderDate', 'between', ['2026-02-03', '2026-03-15'])])).toEqual([3, 4, 5, 6]))
      it('날짜는 값의 정밀도로 비교한다: 월 단위 between', async () =>
        expect(await ids([f('orderDate', 'between', ['2026-02', '2026-03'])])).toEqual([3, 4, 5, 6, 7]))
      it('날짜는 값의 정밀도로 비교한다: 월 단위 eq', async () =>
        expect(await ids([f('orderDate', 'eq', ['2026-01'])])).toEqual([1, 2]))
      it('여러 필터는 AND', async () =>
        expect(await ids([f('region', 'eq', ['서울']), f('amount', 'gte', [200])])).toEqual([2, 6]))
      it('다른 데이터셋 target 필터는 무시', async () => {
        const other: FilterSpec = { ...f('region', 'eq', ['서울']), targets: [{ datasetId: 'other', field: 'region' }] }
        expect(await ids([other])).toHaveLength(8)
      })
      it('값에 넣은 SQL은 값으로만 취급된다(인젝션 무력화)', async () =>
        expect(await ids([f('region', 'eq', ["서울' OR '1'='1"])])).toEqual([]))
    })

    describe('query — 집계·정렬·제한', () => {
      it('sum: 선택한 dimension으로 GROUP BY', async () => {
        const res = await q({
          slots: { x: ['region'], y: ['amount'] },
          aggregation: 'sum',
          sort: [{ field: 'region', order: 'asc' }],
        })
        expect(res.rows).toEqual([
          { region: '대구', amount: 1200 },
          { region: '부산', amount: 1500 },
          { region: '서울', amount: 900 },
        ])
      })

      it.each([
        ['count', { A: 5, B: 3 }],
        ['avg', { A: 460, B: 13 * 100 / 3 }],
        ['min', { A: 100, B: 200 }],
        ['max', { A: 800, B: 700 }],
      ] as const)('%s', async (aggregation, expected) => {
        const res = await q({ slots: { x: ['category'], y: ['amount'] }, aggregation })
        const got = Object.fromEntries(res.rows.map((r) => [r.category, r.amount]))
        expect(got.A).toBeCloseTo(expected.A)
        expect(got.B).toBeCloseTo(expected.B)
      })

      it('필터 후 집계', async () => {
        const res = await q({
          slots: { x: ['category'], y: ['qty'] },
          aggregation: 'sum',
          filters: [f('region', 'eq', ['부산'])],
          sort: [{ field: 'category', order: 'asc' }],
        })
        expect(res.rows).toEqual([
          { category: 'A', qty: 11 },
          { category: 'B', qty: 4 },
        ])
      })

      it('정렬 desc + limit', async () => {
        const res = await q({ slots: { y: ['amount'] }, sort: [{ field: 'amount', order: 'desc' }], limit: 3 })
        expect(res.rows.map((r) => r.amount)).toEqual([800, 700, 600])
        expect(res.truncated).toBe(false)
      })

      it('다중 정렬', async () => {
        const res = await q({
          slots: { k: ['region', 'id'] },
          sort: [
            { field: 'region', order: 'asc' },
            { field: 'id', order: 'desc' },
          ],
        })
        expect(res.rows.map((r) => r.id)).toEqual([7, 5, 8, 4, 3, 6, 2, 1])
      })
    })

    describe('query — 오류', () => {
      it('없는 데이터셋은 reject', async () => {
        const adapter = await setup()
        await expect(adapter.query({ datasetId: 'no_such_dataset', params: {}, filters: [] })).rejects.toThrow()
      })
      it('없는 필드(slots)는 reject', async () => {
        await expect(q({ slots: { x: ['no_such_field'] } })).rejects.toThrow()
      })
      it('필드명에 SQL을 넣으면 reject', async () => {
        await expect(q({ filters: [f('region; DROP TABLE x', 'eq', ['a'])] })).rejects.toThrow()
      })
      it('없는 필드(sort)는 reject', async () => {
        await expect(q({ sort: [{ field: 'nope', order: 'asc' }] })).rejects.toThrow()
      })
      it('이미 abort된 signal이면 reject', async () => {
        const ac = new AbortController()
        ac.abort()
        await expect(q({}, ac.signal)).rejects.toThrow()
      })
    })
  })
}
