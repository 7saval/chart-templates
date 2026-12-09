import type { WidgetProps } from '@dashboard/react'

/**
 * 로딩·오류·빈 데이터 공통 표시. null이면 위젯이 본문을 그리면 된다.
 * isFetching(이전 데이터 유지 중 재조회)은 본문을 가리지 않고 위젯이 흐리게 처리한다.
 */
export function widgetStateView({ status, error, data }: Pick<WidgetProps, 'status' | 'error' | 'data'>) {
  if (status === 'loading') {
    return (
      <div className="dbd-widget-message" role="status">
        불러오는 중…
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="dbd-widget-message dbd-widget-message--error" role="alert">
        데이터를 불러오지 못했습니다{error?.message ? `: ${error.message}` : ''}
      </div>
    )
  }
  if (status === 'success' && data && data.rows.length === 0) {
    return <div className="dbd-widget-message">데이터가 없습니다</div>
  }
  return null
}
