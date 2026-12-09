import type { DatasetMeta } from '@dashboard/core'

export type Row = Record<string, unknown>

/** 메모리 데이터셋 = 메타 + 행. 레퍼런스 어댑터와 MSW 핸들러가 같은 구조를 쓴다. */
export type MemoryDataset = { meta: DatasetMeta; rows: Row[] }

/** 결정적 의사난수(mulberry32). 같은 seed면 같은 샘플 데이터가 나온다. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
