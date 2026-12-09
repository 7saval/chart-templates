/**
 * 이미지·링크 URL 허용 규칙. Spec은 사용자가 편집하고 공유하는 데이터라 스크립트 URL을 막는다.
 * - 허용: http(s), 상대 경로('/a.png', 'img/a.png', './a.png'), 이미지 data URL(SVG 제외)
 * - 거부: javascript:, vbscript:, data:text/html, data:image/svg+xml(스크립트 포함 가능), 기타 스킴, '//host'
 */
export function isSafeImageUrl(url: string): boolean {
  const u = url.trim()
  if (/^data:/i.test(u)) return /^data:image\/(png|jpe?g|gif|webp|avif|bmp);base64,/i.test(u)
  return isSafeLinkUrl(u)
}

export function isSafeLinkUrl(url: string): boolean {
  const u = url.trim()
  if (u === '' || u.startsWith('//')) return false
  // 스킴이 있으면 http(s)만. 제어문자·공백으로 스킴을 숨기는 경우도 스킴으로 본다.
  const compact = [...u].filter((ch) => ch.charCodeAt(0) > 0x20).join('')
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(compact)
  if (scheme) return /^https?$/i.test(scheme[1])
  return true
}
