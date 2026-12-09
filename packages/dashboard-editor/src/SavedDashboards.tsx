import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { issueMessage, loadSpec, type DashboardSpec } from '@dashboard/core'
import { QUERY_KEY_PREFIX, useDashboardContext } from '@dashboard/react'

type OpenError = { title: string; lines: string[] }

/**
 * 저장된 대시보드 목록(adapters.storage.list)과 불러오기(load → loadSpec: 마이그레이션·검증).
 * storage가 없거나 list를 지원하지 않으면 아무것도 그리지 않는다.
 */
export function SavedDashboards({ onOpen }: { onOpen: (spec: DashboardSpec) => void }) {
  const { adapters } = useDashboardContext()
  const storage = adapters.storage
  const list = useQuery({
    queryKey: [QUERY_KEY_PREFIX, 'dashboards'],
    queryFn: () => storage!.list!(),
    enabled: !!storage?.list,
  })
  const [opening, setOpening] = useState<string | null>(null)
  const [error, setError] = useState<OpenError | null>(null)
  if (!storage?.list) return null

  const open = async (id: string, title: string) => {
    setOpening(id)
    setError(null)
    try {
      const r = loadSpec(await storage.load(id))
      if (r.ok) onOpen(r.spec)
      else setError({ title: `'${title || id}'을(를) 열 수 없습니다: ${r.error.message}`, lines: (r.error.issues ?? []).slice(0, 8).map(issueMessage) })
    } catch (e) {
      setError({ title: `'${title || id}'을(를) 불러오지 못했습니다: ${e instanceof Error ? e.message : String(e)}`, lines: [] })
    } finally {
      setOpening(null)
    }
  }

  return (
    <section className="dbd-root dbd-editor-saved" aria-label="저장된 대시보드">
      <h2 className="dbd-editor-heading">저장된 대시보드</h2>
      {list.isPending && <p className="dbd-editor-hint">불러오는 중…</p>}
      {list.isError && <p className="dbd-editor-error">목록을 불러오지 못했습니다</p>}
      {list.isSuccess && list.data.length === 0 && <p className="dbd-editor-hint">저장된 대시보드가 없습니다</p>}
      {list.isSuccess && list.data.length > 0 && (
        <ul className="dbd-editor-saved__list">
          {list.data.map((d) => (
            <li key={d.id}>
              <button type="button" className="dbd-editor-saved__item" disabled={opening !== null} onClick={() => void open(d.id, d.title)}>
                <span>{d.title || '(제목 없음)'}</span>
                <span className="dbd-editor-muted">{opening === d.id ? '여는 중…' : d.id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div className="dbd-editor-error" role="alert">
          {error.title}
          {error.lines.length > 0 && (
            <ul>
              {error.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  )
}
