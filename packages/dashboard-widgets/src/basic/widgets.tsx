import { useState } from 'react'
import { toFormSchema } from '@dashboard/core'
import { defineWidget, type WidgetProps } from '@dashboard/react'
import {
  emptyOptionsSchema,
  imageOptionsSchema,
  textOptionsSchema,
  type EmptyOptions,
  type ImageOptions,
  type TextOptions,
} from './options'
import { isSafeImageUrl, isSafeLinkUrl } from './url'

function TextWidget({ widget }: WidgetProps<TextOptions>) {
  const { text, variant = 'body', align = 'left', valign } = widget.options
  const Tag = variant === 'title' ? 'h2' : 'p'
  return (
    <div className="dbd-text" data-variant={variant} data-align={align} data-valign={valign ?? (variant === 'title' ? 'center' : 'top')}>
      <Tag className="dbd-text__body">{text}</Tag>
    </div>
  )
}

function ImageWidget({ widget }: WidgetProps<ImageOptions>) {
  const { src, alt, fit = 'contain', href } = widget.options
  const [failed, setFailed] = useState<string | null>(null)
  if (src === '') return <div className="dbd-widget-message">이미지 주소를 지정하세요</div>
  // 옵션 검증을 거치지 않고 렌더될 수 있으므로(커스텀 호스트) 한 번 더 막는다
  if (!isSafeImageUrl(src)) return <div className="dbd-widget-message dbd-widget-message--error">허용하지 않는 이미지 주소입니다</div>
  if (failed === src) return <div className="dbd-widget-message">이미지를 불러오지 못했습니다</div>

  const img = <img className="dbd-image__img" src={src} alt={alt} data-fit={fit} onError={() => setFailed(src)} draggable={false} />
  return (
    <div className="dbd-image">
      {href && isSafeLinkUrl(href) ? (
        <a className="dbd-image__link" href={href} target="_blank" rel="noopener noreferrer">
          {img}
        </a>
      ) : (
        img
      )}
    </div>
  )
}

/** 레이아웃 여백용. 아무것도 그리지 않는다 */
function EmptyWidget(): null {
  return null
}

export const textWidget = defineWidget<TextOptions>({
  type: 'text',
  label: '텍스트',
  component: TextWidget,
  optionsSchema: textOptionsSchema,
  optionsForm: toFormSchema(textOptionsSchema),
})
export const imageWidget = defineWidget<ImageOptions>({
  type: 'image',
  label: '이미지',
  component: ImageWidget,
  optionsSchema: imageOptionsSchema,
  optionsForm: toFormSchema(imageOptionsSchema),
})
export const emptyWidget = defineWidget<EmptyOptions>({
  type: 'empty',
  label: '빈 위젯',
  component: EmptyWidget,
  optionsSchema: emptyOptionsSchema,
  optionsForm: toFormSchema(emptyOptionsSchema),
})
