import { useRef, useState } from 'react'
import type { DashboardSpec, WidgetEvent } from '@dashboard/core'
import { DashboardViewer, downloadBlob, pngFileName, type DashboardViewerHandle } from '@dashboard/react'
import { showErrorToast } from './toast'

/** 뷰어 + PNG 저장 막대(대시보드 전체 / 위젯 하나). 뷰어 핸들의 captureDashboard·captureWidget 사용 예 */
export function CapturedViewer({ spec, onEvent }: { spec: DashboardSpec; onEvent?: (ev: WidgetEvent) => void }) {
  const viewer = useRef<DashboardViewerHandle>(null)
  const widgets = spec.slides[0].widgets
  const [widgetId, setWidgetId] = useState(widgets[0]?.id ?? '')
  const [busy, setBusy] = useState(false)

  const save = async (what: 'dashboard' | 'widget') => {
    if (!viewer.current) return
    setBusy(true)
    try {
      if (what === 'dashboard') {
        downloadBlob(await viewer.current.captureDashboard(), pngFileName(spec.title || spec.id))
      } else {
        const w = widgets.find((x) => x.id === widgetId)
        downloadBlob(await viewer.current.captureWidget(widgetId), pngFileName(`${spec.title}-${w?.title || widgetId}`))
      }
    } catch (e) {
      showErrorToast('PNG로 저장하지 못했습니다', { description: (e as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pg-captured">
      <div className="pg-capture-bar" role="toolbar" aria-label="PNG 저장">
        <button type="button" disabled={busy} onClick={() => void save('dashboard')}>
          대시보드 PNG 저장
        </button>
        <select aria-label="캡처할 위젯" value={widgetId} onChange={(e) => setWidgetId(e.target.value)}>
          {widgets.map((w) => (
            <option key={w.id} value={w.id}>
              {w.title || w.id}
            </option>
          ))}
        </select>
        <button type="button" disabled={busy || !widgetId} onClick={() => void save('widget')}>
          위젯 PNG 저장
        </button>
        {busy && <span role="status">캡처 중…</span>}
      </div>
      <DashboardViewer ref={viewer} spec={spec} onEvent={onEvent} />
    </div>
  )
}
