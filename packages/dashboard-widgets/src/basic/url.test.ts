import { describe, expect, it } from 'vitest'
import { isSafeImageUrl, isSafeLinkUrl } from './url'

describe('URL 허용 규칙', () => {
  it.each(['https://example.com/a.png', 'http://x/y', '/img/a.png', 'img/a.png', './a.png', 'data:image/png;base64,AAAA'])(
    '이미지 허용: %s',
    (u) => expect(isSafeImageUrl(u)).toBe(true),
  )
  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'vbscript:x',
    'data:text/html,<script>',
    'data:image/svg+xml;base64,AAAA',
    '//evil.example/a.png',
    'file:///etc/passwd',
    '',
  ])('이미지 거부: %s', (u) => expect(isSafeImageUrl(u)).toBe(false))

  it('링크는 data URL을 허용하지 않는다', () => {
    expect(isSafeLinkUrl('data:image/png;base64,AAAA')).toBe(false)
    expect(isSafeLinkUrl('https://example.com')).toBe(true)
  })
})
