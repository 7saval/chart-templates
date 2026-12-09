import { z } from 'zod'
import type { Aggregation, DashboardSpec, FilterSpec } from '../spec'

// ── 데이터셋 메타 ────────────────────────────────────────────
export const columnMetaSchema = z
  .object({
    name: z.string().min(1),
    label: z.string(),
    dataType: z.enum(['string', 'number', 'date', 'boolean']),
    role: z.enum(['dimension', 'measure']),
    /** 후속 AI 위젯 생성의 컨텍스트로도 쓴다. */
    description: z.string().optional(),
  })
  .strict()

export const datasetMetaSchema = z
  .object({
    id: z.string().min(1),
    name: z.string(),
    type: z.enum(['table', 'sql', 'csv']),
    columns: z.array(columnMetaSchema),
  })
  .strict()

export type ColumnMeta = z.infer<typeof columnMetaSchema>
export type DatasetMeta = z.infer<typeof datasetMetaSchema>

// ── 쿼리 ────────────────────────────────────────────────────
export type QueryRequest = {
  datasetId: string
  params: Record<string, unknown>
  filters: FilterSpec[]
  slots?: Record<string, string[]>
  aggregation?: Aggregation
  sort?: { field: string; order: 'asc' | 'desc' }[]
  limit?: number
}

export type QueryResult = {
  columns: ColumnMeta[]
  rows: Record<string, unknown>[]
  /** 서버 maxRows(10,000)를 넘어 잘렸는지 */
  truncated: boolean
  cachedAt?: string
}

// ── 어댑터 계약 (MVP 확정 3종) ───────────────────────────────
export interface DatasetAdapter {
  listDatasets(signal?: AbortSignal): Promise<DatasetMeta[]>
  query(req: QueryRequest, signal?: AbortSignal): Promise<QueryResult>
  /** 실시간(후속). MVP는 폴링이라 구현하지 않아도 된다. */
  subscribe?(datasetId: string, params: Record<string, unknown>, onData: (result: QueryResult) => void): () => void
}

export interface StorageAdapter {
  load(id: string): Promise<unknown> // 원본 JSON. 검증·마이그레이션은 loadSpec이 한다.
  save(spec: DashboardSpec): Promise<void>
  list?(): Promise<{ id: string; title: string }[]>
  /** 삭제. 없는 id면 reject(호출 쪽 목록이 어긋났음을 알 수 있게). 구현하지 않으면 편집기는 삭제 버튼을 숨긴다 */
  remove?(id: string): Promise<void>
}

export interface AuthAdapter {
  getHeaders(): Promise<Record<string, string>>
  can?(action: 'edit' | 'share' | 'useAi', ctx?: unknown): boolean
}

// ── 타입만 정의(구현은 후속) ──────────────────────────────────
export interface AiAdapter {
  generate(
    req: { task: 'widget' | 'patch' | 'dashboard' | 'explain'; prompt: string; context: unknown; schema: object },
    signal?: AbortSignal,
  ): Promise<unknown>
}

export interface MapAdapter {
  loadGeo(mapId: string): Promise<unknown>
  codeMap?(mapId: string): Promise<Record<string, string>>
}

export interface TelemetryAdapter {
  track(event: string, payload?: unknown): void
}

export type DashboardAdapters = {
  dataset: DatasetAdapter
  storage?: StorageAdapter
  auth?: AuthAdapter
  ai?: AiAdapter
  map?: MapAdapter
  telemetry?: TelemetryAdapter
}
