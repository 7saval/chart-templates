import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadSpec, type DashboardSpec, type LoadSpecError, type WidgetEvent } from '@dashboard/core'
import { createDashboardStore, DashboardStoreContext, type DashboardStore } from '../store'
import { WidgetFrame } from './WidgetFrame'

export type DashboardViewerProps = {
  /** 원본 JSON도 받는다. 마이그레이션·검증은 뷰어가 한다. */
  spec: unknown
  /** 호스트 파라미터(예: orgId). 바뀌면 모든 위젯 쿼리에 반영된다. */
  params?: Record<string, unknown>
  onEvent?: (ev: WidgetEvent) => void
  /** Spec 로드 실패 시 표시. 생략하면 기본 오류 박스 */
  renderError?: (error: LoadSpecError) => ReactNode
  className?: string
}

export function DashboardViewer({ spec: raw, params, onEvent, renderError, className }: DashboardViewerProps) {
  const loaded = useMemo(() => loadSpec(raw), [raw])

  if (!loaded.ok) {
    return renderError ? (
      <>{renderError(loaded.error)}</>
    ) : (
      <div className="dbd-root dbd-load-error" role="alert">
        <strong>대시보드를 불러올 수 없습니다</strong>
        <p>{loaded.error.message}</p>
        {loaded.error.issues && (
          <ul>
            {loaded.error.issues.slice(0, 5).map((i, n) => (
              <li key={n}>
                {i.path.join('.') || '(root)'}: {i.message}
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }
  // spec이 바뀌면 인스턴스 상태(필터·선택)를 새로 시작한다.
  return <ViewerInstance key={loaded.spec.id} spec={loaded.spec} params={params} onEvent={onEvent} className={className} />
}

export type DashboardScopeProps = {
  spec: DashboardSpec
  params?: Record<string, unknown>
  onEvent?: (ev: WidgetEvent) => void
  children: ReactNode
}

/**
 * 대시보드 인스턴스 범위: 인스턴스 store(필터·선택·파라미터)를 만들어 하위 WidgetFrame에 제공한다.
 * 뷰어와 편집기 캔버스가 같이 쓴다. spec은 검증된 것이어야 한다.
 */
export function DashboardScope({ spec, params, onEvent, children }: DashboardScopeProps) {
  const [store] = useState<DashboardStore>(() => createDashboardStore(spec, { params }))

  useEffect(() => {
    store.setState({ onEvent })
  }, [store, onEvent])

  // 같은 id의 새 Spec(편집 후 재전달)은 상태를 유지한 채 교체
  useEffect(() => {
    if (store.getState().spec !== spec) store.setState({ spec })
  }, [store, spec])

  const paramsKey = JSON.stringify(params ?? {})
  useEffect(() => {
    store.getState().setParams(JSON.parse(paramsKey))
  }, [store, paramsKey])

  return <DashboardStoreContext.Provider value={store}>{children}</DashboardStoreContext.Provider>
}

function ViewerInstance({
  spec,
  params,
  onEvent,
  className,
}: {
  spec: DashboardSpec
  params?: Record<string, unknown>
  onEvent?: (ev: WidgetEvent) => void
  className?: string
}) {
  const slide = spec.slides[0] // MVP: UI는 1슬라이드(7장)
  return (
    <DashboardScope spec={spec} params={params} onEvent={onEvent}>
      <div className={['dbd-root', className].filter(Boolean).join(' ')} data-dashboard-id={spec.id}>
        <div
          className="dbd-grid"
          style={{
            gridTemplateColumns: `repeat(${slide.grid.cols}, minmax(0, 1fr))`,
            gridAutoRows: `${slide.grid.rowHeight}px`,
            gap: `${slide.grid.gap}px`,
          }}
        >
          {slide.widgets.map((w) => (
            <WidgetFrame key={w.id} widget={w} />
          ))}
        </div>
      </div>
    </DashboardScope>
  )
}
