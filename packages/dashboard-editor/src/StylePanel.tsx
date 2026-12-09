import { updateWidget, type WidgetSpec } from '@dashboard/core'
import { useDashboardContext } from '@dashboard/react'
import { syncFilterOperators } from './links'
import { issueMessages, type Values } from './formModel'
import { OptionsForm } from './OptionsForm'
import { useEditor, useEditorStore } from './store'

/** 스타일 탭: 위젯 optionsForm으로 자동 폼을 그린다. 옵션 검증(optionsSchema) 문제는 위에 모아 보여준다 */
export function StylePanel({ widget }: { widget: WidgetSpec }) {
  const store = useEditorStore()
  const { registry } = useDashboardContext()
  const filters = useEditor((s) => s.spec.filters)
  const def = registry.get(widget.type)
  const form = def?.optionsForm

  if (!form?.properties) return <p className="dbd-editor-hint">이 위젯은 설정할 옵션이 없습니다</p>

  const validate = (options: Values): string[] => {
    const r = def?.optionsSchema?.safeParse(options)
    return r && !r.success ? issueMessages(r.error) : []
  }
  const issues = validate(widget.options)

  return (
    <>
      {issues.length > 0 && (
        <ul className="dbd-editor-error dbd-editor-issues" aria-label="옵션 문제">
          {issues.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      )}
      <OptionsForm
        form={form}
        value={widget.options}
        context={{ filters }}
        onChange={(next, strict) => {
          if (strict) {
            const errors = validate(next)
            if (errors.length > 0) return errors[0]
          }
          // 필터 위젯 입력 방식이 바뀌면 필터 연산자도 맞춘다
          store.getState().apply((s) => syncFilterOperators(updateWidget(s, widget.id, { options: next })))
          return null
        }}
      />
    </>
  )
}
