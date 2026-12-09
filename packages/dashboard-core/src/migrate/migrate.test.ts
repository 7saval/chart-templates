import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION, loadSpec, runMigrations, type Migrations } from './index'
import { validDashboard } from '../test/fixtures'

describe('loadSpec', () => {
  it('현재 버전 Spec은 그대로 검증해 돌려준다', () => {
    const result = loadSpec(validDashboard())
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.spec.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  })

  it('객체가 아니면 실패한다', () => {
    const result = loadSpec('not json')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('invalid_input')
  })

  it('schemaVersion이 없으면 실패한다', () => {
    const { schemaVersion: _omit, ...rest } = validDashboard()
    void _omit
    const result = loadSpec(rest)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('missing_version')
  })

  it('SDK보다 높은 버전은 거부한다', () => {
    const result = loadSpec({ ...validDashboard(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('version_too_new')
  })

  it('검증 실패는 zod issue를 담아 돌려준다', () => {
    const result = loadSpec({ ...validDashboard(), slides: [] })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.error.code).toBe('validation_failed')
      expect(result.error.issues?.length).toBeGreaterThan(0)
    }
  })
})

describe('runMigrations', () => {
  // 체인 동작을 가짜 마이그레이터로 검증한다(v1→v2→v3).
  const fake: Migrations = {
    1: (s) => ({ ...(s as object), schemaVersion: 2, a: true }),
    2: (s) => ({ ...(s as object), schemaVersion: 3, b: true }),
  }

  it('fromVersion부터 target까지 순서대로 적용한다', () => {
    const out = runMigrations({ schemaVersion: 1 }, 3, fake) as Record<string, unknown>
    expect(out).toEqual({ schemaVersion: 3, a: true, b: true })
  })

  it('이미 target이면 아무것도 하지 않는다', () => {
    const input = { schemaVersion: 3 }
    expect(runMigrations(input, 3, fake)).toBe(input)
  })

  it('중간 마이그레이터가 없으면 에러', () => {
    expect(() => runMigrations({ schemaVersion: 1 }, 3, { 1: fake[1] })).toThrow(/v2/)
  })

  it('마이그레이터가 schemaVersion을 올리지 않으면 에러', () => {
    expect(() => runMigrations({ schemaVersion: 1 }, 2, { 1: (s) => s })).toThrow(/schemaVersion/)
  })
})
