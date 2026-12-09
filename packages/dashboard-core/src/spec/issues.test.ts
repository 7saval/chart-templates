import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { issueMessage } from './issues'

describe('issueMessage', () => {
  it('zod 4 issue → 한국어', () => {
    const s = z
      .object({ a: z.array(z.string()).min(1), b: z.number().max(3), c: z.enum(['x', 'y']), d: z.string().min(1), e: z.union([z.string(), z.number()]), n: z.number() })
      .strict()
    const msgs = s.safeParse({ a: [], b: 9, c: 'q', d: '', e: true, f: 1 }).error!.issues.map(issueMessage)
    expect(msgs).toEqual([
      'a: 최소 1개 필요합니다',
      'b: 3 이하여야 합니다',
      'c: 허용되지 않는 값입니다(가능: x, y)',
      'd: 비어 있으면 안 됩니다',
      'e: 형식이 맞지 않습니다',
      'n: 값이 필요합니다',
      '알 수 없는 항목: f',
    ])
    expect(issueMessage(s.safeParse({ a: 'x', b: 1, c: 'x', d: 'd', e: 1, n: 1 }).error!.issues[0])).toBe('a: 배열 값이어야 합니다')
    expect(issueMessage({ code: 'custom', path: [], message: '위젯 id 중복: w1' })).toBe('위젯 id 중복: w1')
  })
})
