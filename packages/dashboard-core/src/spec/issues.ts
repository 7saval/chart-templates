/**
 * 검증 문제(zod issue 모양)를 한국어 문장으로. 편집기·서버 오류 표시에 쓴다.
 * zod에 직접 의존하지 않고 issue의 공개 필드만 읽는다(zod 4 기준).
 */
export type IssueLike = {
  code?: string
  path?: readonly PropertyKey[]
  message?: string
  expected?: string
  origin?: string
  minimum?: number | bigint
  maximum?: number | bigint
  values?: readonly unknown[]
  keys?: readonly string[]
  format?: string
}

const TYPE_LABELS: Record<string, string> = {
  string: '문자',
  number: '숫자',
  int: '정수',
  boolean: '참/거짓',
  array: '배열',
  object: '객체',
  record: '객체',
  date: '날짜',
}

const typeLabel = (t: string | undefined) => (t ? (TYPE_LABELS[t] ?? t) : '올바른')

/** issue 하나 → 한국어 문장(경로 제외) */
export function issueText(i: IssueLike): string {
  const min = i.minimum === undefined ? undefined : Number(i.minimum)
  const max = i.maximum === undefined ? undefined : Number(i.maximum)
  switch (i.code) {
    case 'invalid_type':
      // zod 4는 입력값을 issue에 싣지 않는다. 빠진 값은 메시지로 구분한다
      return i.message?.endsWith('received undefined') ? '값이 필요합니다' : `${typeLabel(i.expected)} 값이어야 합니다`
    case 'too_small':
      if (i.origin === 'array' || i.origin === 'set') return `최소 ${min}개 필요합니다`
      if (i.origin === 'string') return min === 1 ? '비어 있으면 안 됩니다' : `최소 ${min}글자여야 합니다`
      return `${min} 이상이어야 합니다`
    case 'too_big':
      if (i.origin === 'array' || i.origin === 'set') return `최대 ${max}개까지입니다`
      if (i.origin === 'string') return `최대 ${max}글자까지입니다`
      return `${max} 이하여야 합니다`
    case 'invalid_value':
      return `허용되지 않는 값입니다(가능: ${(i.values ?? []).map(String).join(', ')})`
    case 'unrecognized_keys':
      return `알 수 없는 항목: ${(i.keys ?? []).join(', ')}`
    case 'invalid_union':
      return '형식이 맞지 않습니다'
    case 'invalid_format':
      return i.format === 'datetime' ? '날짜·시각 형식이 아닙니다' : `${i.format ?? ''} 형식이 아닙니다`.trim()
    case 'not_multiple_of':
      return '허용되지 않는 단위의 값입니다'
    default:
      return i.message ?? '올바르지 않습니다'
  }
}

/** 'legend.position: 허용되지 않는 값…' 처럼 경로를 붙인 문장. 경로가 없으면 문장만 */
export function issueMessage(i: IssueLike): string {
  const path = (i.path ?? []).map(String).join('.')
  return path ? `${path}: ${issueText(i)}` : issueText(i)
}
