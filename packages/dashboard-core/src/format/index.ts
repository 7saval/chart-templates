import { z } from 'zod'

/** 편집기 폼 라벨 */
export const FORMAT_PRESET_LABELS: Record<string, string> = {
  auto: '자동',
  integer: '정수',
  decimal: '소수',
  currency: '통화(원)',
  koreanUnit: '한국 단위(만·억)',
  si: 'SI 단위(K·M·G)',
  percent: '퍼센트(값 그대로)',
  ratio: '비율(×100%)',
  date: '날짜',
  datetime: '날짜·시각',
}

/**
 * 숫자·날짜 포맷 프리셋. 차트 축·라벨·툴팁, KPI, 그리드가 함께 쓴다.
 * - koreanUnit: 1.6억, 123.5만 (국내 대시보드 기본)
 * - si: 1.6G, 123.5K
 * - percent: 값이 이미 퍼센트(12.3 → 12.3%)
 * - ratio: 값이 비율(0.123 → 12.3%)
 */
export const formatPresetSchema = z.enum([
  'auto',
  'integer',
  'decimal',
  'currency',
  'koreanUnit',
  'si',
  'percent',
  'ratio',
  'date',
  'datetime',
])
  .meta({ enumLabels: FORMAT_PRESET_LABELS })

export const formatSpecSchema = z
  .object({
    preset: formatPresetSchema,
    /** decimal·단위·퍼센트의 소수 자릿수. 기본 1 (decimal은 2) */
    decimals: z.number().int().min(0).max(6).optional(),
    prefix: z.string().optional(),
    suffix: z.string().optional(),
  })
  .strict()
  // 편집기는 포맷 전용 입력으로 그린다(FormMeta.widget)
  .meta({ widget: 'format' })

export type FormatPreset = z.infer<typeof formatPresetSchema>
export type FormatSpec = z.infer<typeof formatSpecSchema>

const LOCALE = 'ko-KR'
const nfCache = new Map<string, Intl.NumberFormat>()
function nf(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options)
  let f = nfCache.get(key)
  if (!f) nfCache.set(key, (f = new Intl.NumberFormat(LOCALE, options)))
  return f
}

const fixed = (d: number) => nf({ minimumFractionDigits: 0, maximumFractionDigits: d })

const KOREAN_UNITS: [number, string][] = [
  [1e12, '조'],
  [1e8, '억'],
  [1e4, '만'],
]
const SI_UNITS: [number, string][] = [
  [1e12, 'T'],
  [1e9, 'G'],
  [1e6, 'M'],
  [1e3, 'K'],
]

function withUnit(v: number, units: [number, string][], d: number): string {
  const abs = Math.abs(v)
  for (const [base, unit] of units) {
    if (abs >= base) return `${fixed(d).format(v / base)}${unit}`
  }
  return fixed(d).format(v)
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function formatDate(v: unknown, withTime: boolean): string {
  const d = v instanceof Date ? v : new Date(String(v))
  if (Number.isNaN(d.getTime())) return String(v)
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return withTime ? `${date} ${pad(d.getHours())}:${pad(d.getMinutes())}` : date
}

/** null/undefined는 '–'. 숫자가 아닌 값에 숫자 프리셋을 주면 문자열 그대로. */
export function formatValue(value: unknown, spec: FormatSpec | FormatPreset = 'auto'): string {
  const s: FormatSpec = typeof spec === 'string' ? { preset: spec } : spec
  if (value === null || value === undefined || value === '') return '–'
  const body = formatBody(value, s)
  return `${s.prefix ?? ''}${body}${s.suffix ?? ''}`
}

function formatBody(value: unknown, s: FormatSpec): string {
  if (s.preset === 'date') return formatDate(value, false)
  if (s.preset === 'datetime') return formatDate(value, true)
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value)

  const d = s.decimals
  switch (s.preset) {
    case 'auto':
      return fixed(d ?? (Number.isInteger(value) ? 0 : 2)).format(value)
    case 'integer':
      return fixed(0).format(Math.round(value))
    case 'decimal':
      return nf({ minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 }).format(value)
    case 'currency':
      return nf({ style: 'currency', currency: 'KRW', maximumFractionDigits: d ?? 0 }).format(value)
    case 'koreanUnit':
      return withUnit(value, KOREAN_UNITS, d ?? 1)
    case 'si':
      return withUnit(value, SI_UNITS, d ?? 1)
    case 'percent':
      return `${fixed(d ?? 1).format(value)}%`
    case 'ratio':
      return `${fixed(d ?? 1).format(value * 100)}%`
  }
}

/** 차트 축 라벨처럼 반복 호출되는 곳에서 쓰는 포맷 함수 생성 */
export function createFormatter(spec?: FormatSpec | FormatPreset): (v: unknown) => string {
  return (v) => formatValue(v, spec ?? 'auto')
}
