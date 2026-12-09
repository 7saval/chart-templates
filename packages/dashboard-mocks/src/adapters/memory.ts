import type { DashboardSpec, DatasetAdapter, StorageAdapter } from '@dashboard/core'
import type { MemoryDataset } from '../data/types'
import { executeQuery, QueryError } from '../engine/executeQuery'

export type MemoryDatasetAdapterOptions = {
  maxRows?: number
  /** 네트워크 지연 흉내(ms). 로딩 UI 확인용 */
  latencyMs?: number
}

/** 서버 없이 메모리 데이터로 동작하는 레퍼런스 DatasetAdapter. */
export function createMemoryDatasetAdapter(
  datasets: MemoryDataset[],
  opts: MemoryDatasetAdapterOptions = {},
): DatasetAdapter {
  const byId = new Map(datasets.map((d) => [d.meta.id, d]))
  return {
    async listDatasets(signal) {
      await delay(opts.latencyMs, signal)
      return datasets.map((d) => structuredClone(d.meta))
    },
    async query(req, signal) {
      await delay(opts.latencyMs, signal)
      const ds = byId.get(req.datasetId)
      if (!ds) throw new QueryError('dataset_not_found', `데이터셋 없음: ${req.datasetId}`)
      return executeQuery(ds, req, { maxRows: opts.maxRows })
    },
  }
}

/** 메모리 StorageAdapter. 저장 시 깊은 복사해 호출자 객체 변경이 저장본에 새지 않게 한다. */
export function createMemoryStorageAdapter(initial: DashboardSpec[] = []): StorageAdapter {
  const store = new Map(initial.map((s) => [s.id, structuredClone(s)]))
  return {
    async load(id) {
      const s = store.get(id)
      if (!s) throw new Error(`대시보드 없음: ${id}`)
      return structuredClone(s)
    },
    async save(spec) {
      store.set(spec.id, structuredClone(spec))
    },
    async list() {
      return [...store.values()].map((s) => ({ id: s.id, title: s.title }))
    },
    async remove(id) {
      if (!store.delete(id)) throw new Error(`대시보드 없음: ${id}`)
    },
  }
}

function delay(ms: number | undefined, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted()
  if (!ms) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(t)
        reject(signal.reason)
      },
      { once: true },
    )
  })
}
