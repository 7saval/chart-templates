import { useMemo } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  buildQueryRequest,
  findWidget,
  getHighlights,
  getSourceSelections,
  MIN_REFRESH_SEC,
  stableStringify,
  type QueryRequest,
} from '@dashboard/core'
import { useDashboardContext } from './provider'
import { useDashboardStore } from './store'

/** 쿼리 키 접두사. 호스트 QueryClient를 공유해도 키가 겹치지 않게 한다. */
export const QUERY_KEY_PREFIX = 'dbd'

export function dashboardQueryKey(req: QueryRequest) {
  // 요청 내용이 같으면 같은 키 → 같은 대시보드 안팎에서 캐시를 공유한다.
  return [QUERY_KEY_PREFIX, 'query', req.datasetId, stableStringify(req)] as const
}

/**
 * 위젯 하나의 데이터. 필터·인터랙션이 바뀌면 요청이 바뀌고(쿼리 키 변경) 자동으로 다시 불러온다.
 * 바인딩이 없는 위젯은 쿼리를 실행하지 않는다.
 */
export function useWidgetData(widgetId: string) {
  const { adapters } = useDashboardContext()
  const spec = useDashboardStore((s) => s.spec)
  const runtime = useDashboardStore((s) => s.runtime)

  // 다른 위젯 때문에 runtime이 바뀌어도, 이 위젯 요청 내용이 같으면 같은 객체를 유지한다.
  const reqKey = useMemo(() => {
    const req = buildQueryRequest(spec, widgetId, runtime)
    return req ? stableStringify(req) : null
  }, [spec, widgetId, runtime])
  const stableReq = useMemo(() => (reqKey ? (JSON.parse(reqKey) as QueryRequest) : null), [reqKey])

  const intervalSec = findWidget(spec, widgetId)?.refresh?.intervalSec
  const query = useQuery({
    queryKey: stableReq ? dashboardQueryKey(stableReq) : [QUERY_KEY_PREFIX, 'none', widgetId],
    queryFn: ({ signal }) => adapters.dataset.query(stableReq!, signal),
    enabled: stableReq !== null,
    placeholderData: keepPreviousData,
    refetchInterval: intervalSec ? Math.max(intervalSec, MIN_REFRESH_SEC) * 1000 : false,
  })

  return { request: stableReq, ...query }
}

export function useHighlights(widgetId: string) {
  const spec = useDashboardStore((s) => s.spec)
  const runtime = useDashboardStore((s) => s.runtime)
  return useMemo(() => getHighlights(spec, widgetId, runtime), [spec, widgetId, runtime])
}

/** 이 위젯이 소스인 인터랙션에서 지금 선택된 값(선택 표시용) */
export function useSourceSelections(widgetId: string) {
  const spec = useDashboardStore((s) => s.spec)
  const runtime = useDashboardStore((s) => s.runtime)
  return useMemo(() => getSourceSelections(spec, widgetId, runtime), [spec, widgetId, runtime])
}

/** 필터 위젯용. Spec 기본값과 런타임 값을 합친 현재 값을 돌려준다. */
export function useFilter(filterId: string) {
  const filter = useDashboardStore((s) => s.spec.filters.find((f) => f.id === filterId))
  const override = useDashboardStore((s) => s.runtime.filterValues[filterId])
  const setFilterValue = useDashboardStore((s) => s.setFilterValue)
  const resetFilter = useDashboardStore((s) => s.resetFilter)
  return {
    filter,
    values: override ?? filter?.values ?? [],
    setValues: (values: unknown[]) => setFilterValue(filterId, values),
    reset: () => resetFilter(filterId),
  }
}
