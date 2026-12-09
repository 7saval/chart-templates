import type { QueryResult } from '@dashboard/core'
import { firstSlot, toNumber } from '../chart/prepare'
import type { KpiOptions } from './options'

export type Tone = 'good' | 'bad' | 'flat'

export type KpiModel = {
  value: number | null
  valueLabel: string
  /** 목표와 달성률(value / target). 목표가 없으면 null */
  target: { value: number; ratio: number | null } | null
  /** 비교 값 대비 증감. 비교 값이 없으면 null */
  delta: { compare: number; diff: number; ratio: number | null; tone: Tone } | null
  /** 추이 값(category가 있을 때만) */
  trend: (number | null)[]
}

/** 스코어카드 계산. 화면과 분리해 테스트한다. */
export function computeKpi(data: QueryResult, slots: Record<string, string[]>, o: KpiOptions): KpiModel {
  const vf = firstSlot(slots, 'value') ?? data.columns.find((c) => c.role === 'measure')?.name
  const tf = firstSlot(slots, 'target')
  const cf = firstSlot(slots, 'secondaryValue')
  const hasCategory = !!firstSlot(slots, 'category')
  const rows = data.rows
  const last = hasCategory ? rows[rows.length - 1] : rows[0]
  const prev = hasCategory && rows.length > 1 ? rows[rows.length - 2] : undefined

  const value = vf && last ? toNumber(last[vf]) : null
  const valueLabel = (vf && data.columns.find((c) => c.name === vf)?.label) || vf || ''

  const targetValue = (tf && last ? toNumber(last[tf]) : null) ?? o.target ?? null
  const target =
    targetValue === null ? null : { value: targetValue, ratio: value !== null && targetValue !== 0 ? value / targetValue : null }

  const compare = (cf && last ? toNumber(last[cf]) : null) ?? (prev && vf ? toNumber(prev[vf]) : null)
  let delta: KpiModel['delta'] = null
  if (compare !== null && value !== null) {
    const diff = value - compare
    const better = o.higherIsBetter === false ? diff < 0 : diff > 0
    delta = {
      compare,
      diff,
      ratio: compare !== 0 ? diff / Math.abs(compare) : null,
      tone: diff === 0 ? 'flat' : better ? 'good' : 'bad',
    }
  }

  const trend = hasCategory && o.trend !== false && vf ? rows.map((r) => toNumber(r[vf])) : []
  return { value, valueLabel, target, delta, trend }
}
