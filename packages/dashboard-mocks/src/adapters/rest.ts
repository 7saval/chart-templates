import type { AuthAdapter, DatasetAdapter, DatasetMeta, QueryResult, StorageAdapter } from '@dashboard/core'

/**
 * Dashboard Server REST 명세(clone-analysis.md 9.5)를 호출하는 레퍼런스 어댑터.
 * playground에서는 MSW가 이 요청을 받는다. P3에서 실제 서버로 그대로 붙이는 것이 목표다.
 *
 * 응답 envelope은 P3 REST 명세 확정 때 맞춘다. 지금은 본문을 그대로 쓴다.
 */
export type RestAdapterOptions = {
  /** 예: '/api' 또는 'http://localhost:8080/api' */
  baseUrl: string
  fetch?: typeof fetch
  auth?: AuthAdapter
}

export class RestAdapterError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message)
    this.name = 'RestAdapterError'
  }
}

function createClient({ baseUrl, fetch: f = globalThis.fetch, auth }: RestAdapterOptions) {
  const base = baseUrl.replace(/\/$/, '')
  return async function request<T>(method: string, path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...(await auth?.getHeaders()) }
    if (body !== undefined) headers['Content-Type'] = 'application/json'
    const res = await f(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include', // 쿠키 세션(9.6)
      signal,
    })
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string }
      throw new RestAdapterError(res.status, err.code, err.message ?? `${method} ${path} 실패 (${res.status})`)
    }
    return (res.status === 204 ? undefined : await res.json()) as T
  }
}

export function createRestDatasetAdapter(opts: RestAdapterOptions): DatasetAdapter {
  const request = createClient(opts)
  return {
    listDatasets: (signal) => request<DatasetMeta[]>('GET', '/datasets', undefined, signal),
    query: ({ datasetId, ...body }, signal) =>
      request<QueryResult>('POST', `/datasets/${encodeURIComponent(datasetId)}/query`, body, signal),
  }
}

export function createRestStorageAdapter(opts: RestAdapterOptions): StorageAdapter {
  const request = createClient(opts)
  return {
    load: (id) => request<unknown>('GET', `/dashboards/${encodeURIComponent(id)}`),
    save: (spec) => request<void>('PUT', `/dashboards/${encodeURIComponent(spec.id)}`, spec),
    list: () => request<{ id: string; title: string }[]>('GET', '/dashboards'),
    remove: (id) => request<void>('DELETE', `/dashboards/${encodeURIComponent(id)}`),
  }
}
