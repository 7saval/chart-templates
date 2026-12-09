import { describe, expect, it } from 'vitest'
import { datasetMetaSchema } from '@dashboard/core'
import { sampleDatasets } from './samples'
import { contractDataset, contractDatasetCsv } from '../contract/fixtures'

describe('샘플 데이터셋', () => {
  it('같은 seed면 항상 같은 데이터(결정적)', () => {
    expect(sampleDatasets()).toEqual(sampleDatasets())
  })

  it.each(sampleDatasets().concat(contractDataset()).map((d) => [d.meta.id, d] as const))(
    '%s: 메타가 core 스키마를 통과하고, 모든 행이 컬럼과 일치한다',
    (_id, ds) => {
      expect(datasetMetaSchema.safeParse(ds.meta).success).toBe(true)
      const names = ds.meta.columns.map((c) => c.name).sort()
      for (const row of ds.rows) expect(Object.keys(row).sort()).toEqual(names)
    },
  )

  it('계약 CSV는 헤더 + 8행', () => {
    const lines = contractDatasetCsv().trim().split('\n')
    expect(lines[0]).toBe('id,region,category,orderDate,amount,qty')
    expect(lines).toHaveLength(9)
  })
})
