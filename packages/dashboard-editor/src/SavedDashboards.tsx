import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { issueMessage, loadSpec, type DashboardSpec } from '@dashboard/core'
import { QUERY_KEY_PREFIX, useDashboardContext } from '@dashboard/react'

type OpenError = { title: string; lines: string[] }

export type SavedDashboardsProps = {
  onOpen: (spec: DashboardSpec) => void
  /** 삭제한 뒤 호출(호스트가 열어 둔 화면·주소를 정리할 때) */
  onRemoved?: (id: string) => void
  /** 강조할 항목(예: 방금 저장한 대시보드) */
  highlightId?: string
}

/**
 * 저장된 대시보드 목록(adapters.storage.list)과 불러오기(load → loadSpec: 마이그레이션·검증), 삭제(storage.remove).
 * storage가 없거나 list를 지원하지 않으면 아무것도 그리지 않는다. remove가 없으면 삭제 버튼을 숨긴다.
 * 삭제는 되돌릴 수 없어 한 번 더 확인을 받는다.
 */
export function SavedDashboards({ onOpen, onRemoved, highlightId }: SavedDashboardsProps) {
  const { adapters } = useDashboardContext()
  const storage = adapters.storage
  const list = useQuery({
    queryKey: [QUERY_KEY_PREFIX, 'dashboards'],
    queryFn: () => storage!.list!(),
    enabled: !!storage?.list,
  })
  const queryClient = useQueryClient()
  const [opening, setOpening] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [error, setError] = useState<OpenError | null>(null)
  if (!storage?.list) return null
  const busy = opening !== null || removing !== null

  const remove = async (id: string, title: string) => {
    setRemoving(id)
    setError(null)
    try {
      await storage.remove!(id)
      onRemoved?.(id)
    } catch (e) {
      setError({ title: `'${title || id}'을(를) 삭제하지 못했습니다: ${e instanceof Error ? e.message : String(e)}`, lines: [] })
    } finally {
      setRemoving(null)
      setConfirming(null)
      // 성공이든 실패든 목록은 서버 기준으로 다시 읽는다(다른 곳에서 이미 지워진 경우 등)
      void queryClient.invalidateQueries({ queryKey: [QUERY_KEY_PREFIX, 'dashboards'] })
    }
  }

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
            <li key={d.id} className="dbd-editor-saved__entry" data-highlight={d.id === highlightId || undefined}>
              {confirming === d.id ? (
                <div className="dbd-editor-saved__confirm" role="group" aria-label={`${d.title || d.id} 삭제 확인`}>
                  <span>
                    '{d.title || d.id}'을(를) 삭제할까요?
                    <br />
                    <span className="dbd-editor-muted">되돌릴 수 없습니다</span>
                  </span>
                  <div className="dbd-editor-actions">
                    <button
                      type="button"
                      className="dbd-editor-btn dbd-editor-btn--danger"
                      disabled={removing !== null}
                      onClick={() => void remove(d.id, d.title)}
                    >
                      {removing === d.id ? '삭제 중…' : '삭제'}
                    </button>
                    <button type="button" className="dbd-editor-btn" disabled={removing !== null} onClick={() => setConfirming(null)} autoFocus>
                      취소
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button type="button" className="dbd-editor-saved__item" disabled={busy} onClick={() => void open(d.id, d.title)}>
                    <span>{d.title || '(제목 없음)'}</span>
                    <span className="dbd-editor-muted">{opening === d.id ? '여는 중…' : d.id}</span>
                  </button>
                  {storage.remove && (
                    <button
                      type="button"
                      className="dbd-editor-icon-btn dbd-editor-saved__remove"
                      aria-label={`${d.title || d.id} 삭제`}
                      title="삭제"
                      disabled={busy}
                      onClick={() => setConfirming(d.id)}
                    >
                      ×
                    </button>
                  )}
                </>
              )}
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
