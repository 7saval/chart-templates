import { BUILTIN_TEMPLATES, TEMPLATE_GROUP_LABELS } from '@dashboard/widgets'
import type { WidgetTemplate } from '@dashboard/core'

const groups = Object.entries(TEMPLATE_GROUP_LABELS) as [WidgetTemplate['group'], string][]

/** 템플릿 썸네일 목록. 클릭하면 아래 미리보기 위젯으로 이동한다. */
export function TemplateCatalog() {
  const jump = (id: string) =>
    document.querySelector(`[data-widget-id="t-${CSS.escape(id)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  return (
    <div className="pg-catalog">
      {groups.map(([g, label]) => {
        const items = BUILTIN_TEMPLATES.filter((t) => t.group === g)
        return (
          <section key={g}>
            <h2>
              {label} <span className="pg-muted">{items.length}</span>
            </h2>
            <ul>
              {items.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => jump(t.id)} title={t.id}>
                    {/* 썸네일은 패키지에 들어 있는 정적 SVG 문자열(사용자 입력 아님) */}
                    <span className="pg-catalog__thumb" dangerouslySetInnerHTML={{ __html: t.thumbnail }} />
                    <span>{t.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
