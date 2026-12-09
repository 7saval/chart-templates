import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { setupServer } from 'msw/node'
import {
  contractDataset,
  describeDatasetAdapterContract,
  describeStorageAdapterContract,
} from './contract'
import { createHandlers } from './msw'
import {
  createMemoryDatasetAdapter,
  createMemoryStorageAdapter,
  createRestDatasetAdapter,
  createRestStorageAdapter,
  RestAdapterError,
} from './index'

// 1) 메모리 레퍼런스 어댑터
describeDatasetAdapterContract('Memory', () => createMemoryDatasetAdapter([contractDataset()]))
describeStorageAdapterContract('Memory', () => createMemoryStorageAdapter())

// 2) REST 어댑터 → MSW(서버 REST 명세 구현). P3 서버도 같은 스위트를 통과해야 한다.
const BASE = 'http://dashboard.test/api'
const server = setupServer(...createHandlers({ datasets: [contractDataset()], baseUrl: BASE }))
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())

describeDatasetAdapterContract('REST + MSW', () => createRestDatasetAdapter({ baseUrl: BASE }))
describeStorageAdapterContract('REST + MSW', () => createRestStorageAdapter({ baseUrl: BASE }))

describe('REST 어댑터 세부', () => {
  it('오류 응답의 status·code를 RestAdapterError로 전달한다', async () => {
    const adapter = createRestDatasetAdapter({ baseUrl: BASE })
    const err = await adapter.query({ datasetId: 'nope', params: {}, filters: [] }).catch((e) => e)
    expect(err).toBeInstanceOf(RestAdapterError)
    expect(err).toMatchObject({ status: 404, code: 'dataset_not_found' })
  })

  it('AuthAdapter 헤더를 요청에 붙인다', async () => {
    let seen: string | null = null
    const adapter = createRestDatasetAdapter({
      baseUrl: BASE,
      auth: { getHeaders: async () => ({ 'X-Test': 'yes' }) },
      fetch: async (input, init) => {
        seen = new Headers(init?.headers).get('X-Test')
        return fetch(input, init)
      },
    })
    await adapter.listDatasets()
    expect(seen).toBe('yes')
  })

  it('검증에 실패한 Spec 저장은 400', async () => {
    const storage = createRestStorageAdapter({ baseUrl: BASE })
    // @ts-expect-error 의도적으로 잘못된 Spec
    const err = await storage.save({ id: 'bad', schemaVersion: 1 }).catch((e) => e)
    expect(err).toMatchObject({ status: 400, code: 'validation_failed' })
  })
})
