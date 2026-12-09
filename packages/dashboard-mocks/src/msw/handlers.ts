import { delay, http, HttpResponse } from 'msw'
import { loadSpec, type QueryRequest } from '@dashboard/core'
import type { MemoryDataset } from '../data/types'
import { executeQuery, QueryError } from '../engine/executeQuery'

export type HandlerOptions = {
  datasets: MemoryDataset[]
  /** 초기 저장 대시보드(원본 JSON) */
  dashboards?: unknown[]
  /** 기본 '/api'. 절대 URL도 가능 */
  baseUrl?: string
  latencyMs?: number
  maxRows?: number
}

/**
 * Dashboard Server REST(9.5)의 MSW 구현. 데이터는 메모리 쿼리 엔진으로 처리한다.
 * 반환 배열을 setupWorker(브라우저)·setupServer(node)에 넘긴다.
 */
export function createHandlers(opts: HandlerOptions) {
  const base = (opts.baseUrl ?? '/api').replace(/\/$/, '')
  const byId = new Map(opts.datasets.map((d) => [d.meta.id, d]))
  const dashboards = new Map<string, unknown>()
  for (const d of opts.dashboards ?? []) {
    const id = (d as { id?: unknown }).id
    if (typeof id === 'string') dashboards.set(id, structuredClone(d))
  }
  const wait = () => (opts.latencyMs ? delay(opts.latencyMs) : Promise.resolve())

  return [
    http.get(`${base}/datasets`, async () => {
      await wait()
      return HttpResponse.json(opts.datasets.map((d) => d.meta))
    }),

    http.post<{ id: string }>(`${base}/datasets/:id/query`, async ({ params, request }) => {
      await wait()
      const ds = byId.get(params.id)
      if (!ds) return error(404, 'dataset_not_found', `데이터셋 없음: ${params.id}`)
      const body = (await request.json().catch(() => null)) as Partial<QueryRequest> | null
      if (!body || typeof body !== 'object') return error(400, 'invalid_request', '요청 본문이 JSON 객체가 아닙니다')
      try {
        const result = executeQuery(
          ds,
          { ...body, params: body.params ?? {}, filters: body.filters ?? [], datasetId: ds.meta.id },
          { maxRows: opts.maxRows },
        )
        return HttpResponse.json({ ...result, cachedAt: new Date().toISOString() })
      } catch (e) {
        if (e instanceof QueryError) return error(400, e.code, e.message)
        throw e
      }
    }),

    http.get(`${base}/dashboards`, async () => {
      await wait()
      return HttpResponse.json(
        [...dashboards.values()].map((d) => {
          const { id, title } = d as { id: string; title?: string }
          return { id, title: title ?? '' }
        }),
      )
    }),

    http.get<{ id: string }>(`${base}/dashboards/:id`, async ({ params }) => {
      await wait()
      const d = dashboards.get(params.id)
      return d ? HttpResponse.json(d) : error(404, 'dashboard_not_found', `대시보드 없음: ${params.id}`)
    }),

    http.put<{ id: string }>(`${base}/dashboards/:id`, async ({ params, request }) => {
      await wait()
      const body = await request.json().catch(() => null)
      const result = loadSpec(body)
      if (!result.ok) return error(400, result.error.code, result.error.message)
      if (result.spec.id !== params.id) return error(400, 'invalid_request', 'URL id와 본문 id가 다릅니다')
      dashboards.set(params.id, result.spec)
      return new HttpResponse(null, { status: 204 })
    }),

    http.delete<{ id: string }>(`${base}/dashboards/:id`, async ({ params }) => {
      await wait()
      if (!dashboards.delete(params.id)) return error(404, 'dashboard_not_found', `대시보드 없음: ${params.id}`)
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}

function error(status: number, code: string, message: string) {
  return HttpResponse.json({ code, message }, { status })
}
