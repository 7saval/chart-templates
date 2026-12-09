import type { z } from 'zod'
import { dashboardSpecSchema, type DashboardSpec } from '../spec'

/** 이 SDK가 읽고 쓰는 Spec 버전. 스키마를 깨는 변경 시 올리고 migrations에 v(N-1)→vN을 추가한다. */
export const CURRENT_SCHEMA_VERSION = 1

/** key = 출발 버전. v → v+1로 변환하고 schemaVersion도 v+1로 올려야 한다. */
export type Migrations = Record<number, (spec: unknown) => unknown>

/** 실제 마이그레이터 체인. v1이 최초 버전이라 아직 비어 있다. */
export const migrations: Migrations = {}

export function runMigrations(raw: unknown, target: number, chain: Migrations): unknown {
  let current = raw
  let version = readVersion(current)
  if (version === undefined) throw new Error('schemaVersion이 없습니다')

  while (version < target) {
    const step = chain[version]
    if (!step) throw new Error(`v${version} → v${version + 1} 마이그레이터가 없습니다`)
    current = step(current)
    const next = readVersion(current)
    if (next !== version + 1) {
      throw new Error(`v${version} 마이그레이터가 schemaVersion을 ${version + 1}로 올리지 않았습니다`)
    }
    version = next
  }
  return current
}

export type LoadSpecError = {
  code: 'invalid_input' | 'missing_version' | 'version_too_new' | 'migration_failed' | 'validation_failed'
  message: string
  issues?: z.core.$ZodIssue[]
}

export type LoadSpecResult = { ok: true; spec: DashboardSpec } | { ok: false; error: LoadSpecError }

/** raw JSON → 마이그레이션 → zod 검증. 예외를 던지지 않고 결과 객체로 돌려준다. */
export function loadSpec(raw: unknown, chain: Migrations = migrations): LoadSpecResult {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return fail('invalid_input', 'Spec은 JSON 객체여야 합니다')
  }
  const version = readVersion(raw)
  if (version === undefined) return fail('missing_version', 'schemaVersion이 없거나 정수가 아닙니다')
  if (version > CURRENT_SCHEMA_VERSION) {
    return fail(
      'version_too_new',
      `Spec 버전(v${version})이 SDK 지원 버전(v${CURRENT_SCHEMA_VERSION})보다 높습니다. SDK를 업데이트하세요`,
    )
  }

  let migrated: unknown
  try {
    migrated = runMigrations(raw, CURRENT_SCHEMA_VERSION, chain)
  } catch (e) {
    return fail('migration_failed', e instanceof Error ? e.message : String(e))
  }

  const parsed = dashboardSpecSchema.safeParse(migrated)
  if (!parsed.success) {
    return { ok: false, error: { code: 'validation_failed', message: 'Spec 검증 실패', issues: parsed.error.issues } }
  }
  return { ok: true, spec: parsed.data }
}

function readVersion(value: unknown): number | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const v = (value as { schemaVersion?: unknown }).schemaVersion
  return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : undefined
}

function fail(code: LoadSpecError['code'], message: string): LoadSpecResult {
  return { ok: false, error: { code, message } }
}
