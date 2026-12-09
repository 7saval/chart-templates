import { useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  /** 포커스를 잃거나 Enter를 누를 때 한 번만 호출(실행취소 기록이 글자마다 쌓이지 않게) */
  onCommit: (value: string) => void
}

/** 입력 중에는 로컬 상태, 확정할 때만 반영하는 입력칸 */
export function TextField({ value, onCommit, ...rest }: Props) {
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null)
  // 외부 값이 바뀌면(실행취소 등) 편집 중이던 초안을 버린다
  const text = draft && draft.base === value ? draft.text : value
  const commit = () => {
    if (draft && draft.base === value && draft.text !== value) onCommit(draft.text)
    setDraft(null)
  }
  return (
    <input
      {...rest}
      value={text}
      onChange={(e) => setDraft({ base: value, text: e.target.value })}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit()
        if (e.key === 'Escape') setDraft(null)
        rest.onKeyDown?.(e)
      }}
    />
  )
}

type AreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string
  /** 포커스를 잃을 때 한 번만 호출. Ctrl+Enter도 확정 */
  onCommit: (value: string) => void
}

/** 여러 줄 입력. TextField와 같은 규칙(확정할 때만 반영) */
export function TextAreaField({ value, onCommit, ...rest }: AreaProps) {
  const [draft, setDraft] = useState<{ base: string; text: string } | null>(null)
  const text = draft && draft.base === value ? draft.text : value
  const commit = () => {
    if (draft && draft.base === value && draft.text !== value) onCommit(draft.text)
    setDraft(null)
  }
  return (
    <textarea
      {...rest}
      value={text}
      onChange={(e) => setDraft({ base: value, text: e.target.value })}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commit()
        if (e.key === 'Escape') setDraft(null)
        rest.onKeyDown?.(e)
      }}
    />
  )
}
