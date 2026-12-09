import { z } from 'zod'
import { formMeta } from '@dashboard/core'
import { isSafeImageUrl, isSafeLinkUrl } from './url'

const ALIGN = { left: '왼쪽', center: '가운데', right: '오른쪽' }

/** 제목·본문 텍스트. HTML은 받지 않는다(XSS). 줄바꿈은 그대로 보여준다. */
export const textOptionsSchema = z
  .object({
    text: z.string().meta(formMeta({ title: '내용', widget: 'textarea' })),
    variant: z.enum(['title', 'body']).optional().meta(formMeta({ title: '종류', enumLabels: { title: '제목', body: '본문' } })),
    align: z.enum(['left', 'center', 'right']).optional().meta(formMeta({ title: '가로 정렬', enumLabels: ALIGN })),
    /** 세로 정렬. 기본: title은 center, body는 top */
    valign: z.enum(['top', 'center', 'bottom']).optional().meta(formMeta({ title: '세로 정렬', enumLabels: { top: '위', center: '가운데', bottom: '아래' } })),
  })
  .strict()

export const imageOptionsSchema = z
  .object({
    /** 빈 문자열 = 아직 지정 안 함(템플릿 기본값) */
    src: z
      .string()
      .refine((u) => u === '' || isSafeImageUrl(u), '허용하지 않는 이미지 주소입니다')
      .meta(formMeta({ title: '이미지 주소', description: 'http(s) 주소 또는 상대 경로' })),
    alt: z.string().meta(formMeta({ title: '대체 텍스트', description: '화면 낭독기가 읽는 설명' })),
    /** contain: 비율 유지 전체 보기(기본), cover: 비율 유지 채우기(잘림), fill: 늘이기 */
    fit: z
      .enum(['contain', 'cover', 'fill'])
      .optional()
      .meta(formMeta({ title: '맞춤', enumLabels: { contain: '전체 보기', cover: '채우기(잘림)', fill: '늘이기' } })),
    /** 클릭 시 새 탭으로 열 주소 */
    href: z.string().refine(isSafeLinkUrl, '허용하지 않는 링크 주소입니다').optional().meta(formMeta({ title: '클릭 시 열 주소' })),
  })
  .strict()

/** 빈 위젯: 레이아웃 여백용. 옵션 없음 */
export const emptyOptionsSchema = z.object({}).strict()

export type TextOptions = z.infer<typeof textOptionsSchema>
export type ImageOptions = z.infer<typeof imageOptionsSchema>
export type EmptyOptions = z.infer<typeof emptyOptionsSchema>
