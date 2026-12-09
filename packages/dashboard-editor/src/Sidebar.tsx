import { useMemo, useState } from 'react'
import type { WidgetTemplate } from '@dashboard/core'
import { addFromTemplate } from './actions'
import { useEditor, useEditorStore } from './store'

const GROUP_LABELS: Record<WidgetTemplate['group'], string> = {
  chart: '차트',
  grid: '그리드',
  media: '멀티미디어',
  filter: '필터',
  etc: '기타',
}

/** 드래그 중인 템플릿. dragover 중에는 dataTransfer 내용을 읽을 수 없어 따로 들고 있는다 */
export const dragging: { template: WidgetTemplate | null } = { template: null }

export function Sidebar({ templates }: { templates: readonly WidgetTemplate[] }) {
  const store = useEditorStore()
  const selected = useEditor((s) => s.selectedId)
  const selectedIsEmpty = useEditor((s) => s.spec.slides[0].widgets.find((w) => w.id === s.selectedId)?.type === 'empty')
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = q ? templates.filter((t) => t.label.toLowerCase().includes(q) || t.id.includes(q)) : templates
    return (Object.keys(GROUP_LABELS) as WidgetTemplate['group'][])
      .map((g) => [g, list.filter((t) => t.group === g)] as const)
      .filter(([, items]) => items.length > 0)
  }, [templates, query])

  const add = (t: WidgetTemplate) => {
    let newId = ''
    store.getState().apply((spec) => {
      const r = addFromTemplate(spec, t, { replaceId: selected })
      newId = r.id
      return r.spec
    })
    store.getState().select(newId)
  }

  return (
    <aside className="dbd-editor-sidebar" aria-label="위젯 추가">
      <h2 className="dbd-editor-heading">위젯 추가</h2>
      <p className="dbd-editor-hint">{selectedIsEmpty ? '선택한 빈 칸을 고른 템플릿으로 바꿉니다' : '클릭하거나 캔버스로 끌어다 놓으세요'}</p>
      <input
        className="dbd-editor-input"
        type="search"
        placeholder="템플릿 검색"
        aria-label="템플릿 검색"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {groups.map(([g, items]) => (
        <section key={g} className="dbd-editor-templates">
          <h3>{GROUP_LABELS[g]}</h3>
          <ul>
            {items.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className="dbd-editor-template"
                  title={t.label}
                  draggable
                  onDragStart={(e) => {
                    dragging.template = t
                    // 일부 브라우저는 데이터가 없으면 드래그를 시작하지 않는다
                    e.dataTransfer.setData('text/plain', t.id)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onDragEnd={() => (dragging.template = null)}
                  onClick={() => add(t)}
                >
                  {/* 썸네일은 템플릿 카탈로그의 정적 SVG(사용자 입력 아님) */}
                  <span className="dbd-editor-template__thumb" aria-hidden="true" dangerouslySetInnerHTML={{ __html: t.thumbnail }} />
                  <span className="dbd-editor-template__label">{t.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </aside>
  )
}
