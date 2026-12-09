import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { checkFormSchema, type FormSchema } from './form'

describe('checkFormSchema', () => {
  it('없는 필드·값을 가리키는 조건을 찾는다', () => {
    const s = z.toJSONSchema(
      z.object({
        kind: z.enum(['a', 'b']).meta({ title: '종류' }),
        x: z.string().meta({ title: 'x', visibleWhen: { kind: ['c'] } }),
        y: z.string().meta({ visibleWhen: { nope: [1] } }),
      }),
    ) as FormSchema
    expect(checkFormSchema(s)).toEqual(['x.visibleWhen: kind에 없는 값 c', 'y.visibleWhen: 없는 필드 nope', 'y: title 없음'])
  })
})
