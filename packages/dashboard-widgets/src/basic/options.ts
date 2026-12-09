import { z } from 'zod'
import { isSafeImageUrl, isSafeLinkUrl } from './url'

/** 제목·본문 텍스트. HTML은 받지 않는다(XSS). 줄바꿈은 그대로 보여준다. */
export const textOptionsSchema = z
  .object({
    text: z.string(),
    variant: z.enum(['title', 'body']).optional(),
    align: z.enum(['left', 'center', 'right']).optional(),
    /** 세로 정렬. 기본: title은 center, body는 top */
    valign: z.enum(['top', 'center', 'bottom']).optional(),
  })
  .strict()

export const imageOptionsSchema = z
  .object({
    /** 빈 문자열 = 아직 지정 안 함(템플릿 기본값) */
    src: z.string().refine((u) => u === '' || isSafeImageUrl(u), '허용하지 않는 이미지 주소입니다'),
    alt: z.string(),
    /** contain: 비율 유지 전체 보기(기본), cover: 비율 유지 채우기(잘림), fill: 늘이기 */
    fit: z.enum(['contain', 'cover', 'fill']).optional(),
    /** 클릭 시 새 탭으로 열 주소 */
    href: z.string().refine(isSafeLinkUrl, '허용하지 않는 링크 주소입니다').optional(),
  })
  .strict()

/** 빈 위젯: 레이아웃 여백용. 옵션 없음 */
export const emptyOptionsSchema = z.object({}).strict()

export type TextOptions = z.infer<typeof textOptionsSchema>
export type ImageOptions = z.infer<typeof imageOptionsSchema>
export type EmptyOptions = z.infer<typeof emptyOptionsSchema>
