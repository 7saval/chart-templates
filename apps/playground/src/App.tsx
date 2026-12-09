import { useMemo, useState } from 'react'
import type { WidgetEvent } from '@dashboard/core'
import { DashboardProvider, DashboardViewer } from '@dashboard/react'
import { createRestDatasetAdapter, createRestStorageAdapter } from '@dashboard/mocks'
import { registry } from './widgets'
import { salesDashboard, serverDashboard } from './samples'
import { galleryDashboard } from './samples/gallery'
import { basicsDashboard } from './samples/basics'
import { templatesDashboard } from './samples/templates'
import { perfDashboard } from './samples/perf'
import { TemplateCatalog } from './TemplateCatalog'
import { EditorTab } from './EditorTab'
import { CapturedViewer } from './CapturedViewer'
import { ToastProvider } from './toast'
import hostileCss from './hostile.css?inline'

type Tab = 'sales' | 'server' | 'gallery' | 'basics' | 'templates' | 'perf' | 'editor' | 'both' | 'json'

const TABS: { id: Tab; label: string }[] = [
  { id: 'sales', label: '매출 현황' },
  { id: 'server', label: '서버 리소스' },
  { id: 'gallery', label: '차트 갤러리' },
  { id: 'basics', label: '기본 위젯' },
  { id: 'templates', label: '템플릿 34종' },
  { id: 'perf', label: '성능(30 위젯)' },
  { id: 'editor', label: '편집기' },
  { id: 'both', label: '두 대시보드 동시(격리 확인)' },
  { id: 'json', label: 'Spec JSON 편집' },
]

// REST 어댑터 → 브라우저 MSW worker(/api/*). 서버 없이 서버 모드와 같은 경로로 동작한다.
// 저장소도 MSW 메모리라 새로고침하면 처음 샘플 상태로 돌아간다.
const adapters = {
  dataset: createRestDatasetAdapter({ baseUrl: '/api' }),
  storage: createRestStorageAdapter({ baseUrl: '/api' }),
}

export function App() {
  const [tab, setTab] = useState<Tab>('sales')
  const [lastEvent, setLastEvent] = useState<WidgetEvent | null>(null)
  // 호스트 CSS 충돌 시험: 거친 전역 요소 스타일을 붙여도 대시보드 안은 그대로여야 한다(?hostile=1로도 켬)
  const [hostile, setHostile] = useState(() => new URLSearchParams(location.search).has('hostile'))

  return (
    <DashboardProvider adapters={adapters} widgets={registry}>
      <ToastProvider />
      {hostile && <style data-testid="hostile-css">{hostileCss}</style>}
      <div className="pg-app">
        <header className="pg-header">
          <h1>Dashboard Playground</h1>
          <nav className="pg-tabs" role="tablist">
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
          <label className="pg-hostile" title="CMS·관리자 템플릿류의 전역 요소 스타일(src/hostile.css)을 페이지에 붙입니다">
            <input type="checkbox" checked={hostile} onChange={(e) => setHostile(e.target.checked)} />
            호스트 CSS 충돌 시험
          </label>
        </header>

        <main className="pg-main">
          {tab === 'sales' && <CapturedViewer spec={salesDashboard} onEvent={setLastEvent} />}
          {tab === 'server' && <CapturedViewer spec={serverDashboard} onEvent={setLastEvent} />}
          {tab === 'gallery' && <CapturedViewer spec={galleryDashboard} onEvent={setLastEvent} />}
          {tab === 'basics' && <CapturedViewer spec={basicsDashboard} onEvent={setLastEvent} />}
          {tab === 'templates' && (
            <>
              <TemplateCatalog />
              <DashboardViewer spec={templatesDashboard} onEvent={setLastEvent} />
            </>
          )}
          {tab === 'perf' && <CapturedViewer spec={perfDashboard} onEvent={setLastEvent} />}
          {tab === 'both' && (
            <div className="pg-both">
              <section>
                <h2>A</h2>
                <DashboardViewer spec={salesDashboard} onEvent={setLastEvent} />
              </section>
              <section>
                <h2>B (같은 Spec, 별도 인스턴스)</h2>
                <DashboardViewer spec={salesDashboard} onEvent={setLastEvent} />
              </section>
            </div>
          )}
          {tab === 'editor' && <EditorTab />}
          {tab === 'json' && <JsonEditor />}
        </main>

        <footer className="pg-footer">
          마지막 이벤트: {lastEvent ? `${lastEvent.widgetId} · ${lastEvent.event} · ${JSON.stringify(lastEvent.datum)}` : '없음'}
        </footer>
      </div>
    </DashboardProvider>
  )
}

/** Spec JSON을 고쳐 적용 → 마이그레이션·zod 검증 → 렌더(실패 시 오류 표시). */
function JsonEditor() {
  const [text, setText] = useState(() => JSON.stringify(salesDashboard, null, 2))
  const [applied, setApplied] = useState(text)
  const parsed = useMemo(() => {
    try {
      return { ok: true as const, value: JSON.parse(applied) as unknown }
    } catch (e) {
      return { ok: false as const, message: (e as Error).message }
    }
  }, [applied])

  return (
    <div className="pg-json">
      <div className="pg-json__editor">
        <textarea value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />
        <div className="pg-json__actions">
          <button onClick={() => setApplied(text)}>적용</button>
          <button onClick={() => setText(JSON.stringify(salesDashboard, null, 2))}>매출 샘플</button>
          <button onClick={() => setText(JSON.stringify(serverDashboard, null, 2))}>서버 샘플</button>
        </div>
      </div>
      <div className="pg-json__preview">
        {parsed.ok ? <DashboardViewer spec={parsed.value} /> : <p className="pg-error">JSON 문법 오류: {parsed.message}</p>}
      </div>
    </div>
  )
}
