import { useId, useState } from 'react'
import { createDashboard, LAYOUT_PRESETS, PRESET_ROW_HEIGHT, type DashboardSpec, type LayoutCell } from '@dashboard/core'

export type DashboardStartProps = {
  /** 새 대시보드 id. 생략하면 시각 기반 id */
  createId?: () => string
  onCreate: (spec: DashboardSpec) => void
  className?: string
}

const defaultId = () => `d-${Date.now().toString(36)}`

/** 노코드 흐름 ③: 빈 대시보드 또는 기본 레이아웃 8종 중 하나로 시작 */
export function DashboardStart({ createId = defaultId, onCreate, className }: DashboardStartProps) {
  const [title, setTitle] = useState('새 대시보드')
  const titleId = useId()
  const create = (presetId?: string) => onCreate(createDashboard({ id: createId(), title: title.trim() || '새 대시보드', presetId }))

  return (
    <div className={['dbd-root', 'dbd-editor', 'dbd-editor-start', className].filter(Boolean).join(' ')}>
      <h2 className="dbd-editor-heading">새 대시보드</h2>
      <label className="dbd-editor-field" htmlFor={titleId}>
        <span>제목</span>
      </label>
      <input id={titleId} className="dbd-editor-input dbd-editor-start__title" value={title} onChange={(e) => setTitle(e.target.value)} />
      <p className="dbd-editor-hint">레이아웃을 고르면 칸마다 빈 자리가 생깁니다. 빈 자리를 선택하고 템플릿을 고르면 그 자리에 위젯이 들어갑니다.</p>
      <ul className="dbd-editor-start__list">
        <li>
          <button type="button" className="dbd-editor-start__item" onClick={() => create()}>
            <span className="dbd-editor-start__preview" aria-hidden="true" />
            빈 대시보드
          </button>
        </li>
        {LAYOUT_PRESETS.map((p) => (
          <li key={p.id}>
            <button type="button" className="dbd-editor-start__item" onClick={() => create(p.id)}>
              <PresetPreview cells={p.cells} />
              {p.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function PresetPreview({ cells }: { cells: LayoutCell[] }) {
  const rows = Math.max(...cells.map((c) => c.y + c.h)) / PRESET_ROW_HEIGHT
  return (
    <span className="dbd-editor-start__preview" aria-hidden="true" style={{ gridTemplateRows: `repeat(${rows}, 1fr)` }}>
      {cells.map((c, i) => (
        <span
          key={i}
          style={{ gridColumn: `${c.x + 1} / span ${c.w}`, gridRow: `${c.y / PRESET_ROW_HEIGHT + 1} / span ${c.h / PRESET_ROW_HEIGHT}` }}
        />
      ))}
    </span>
  )
}
