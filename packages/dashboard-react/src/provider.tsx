import { createContext, useContext, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { DashboardAdapters } from '@dashboard/core'
import { createWidgetRegistry, type WidgetRegistry } from './registry'

type DashboardContextValue = {
  adapters: DashboardAdapters
  registry: WidgetRegistry
  locale: string
}

const DashboardContext = createContext<DashboardContextValue | null>(null)

export type DashboardProviderProps = {
  adapters: DashboardAdapters
  widgets?: WidgetRegistry
  locale?: string
  /**
   * 호스트 QueryClient를 공유하려면 넘긴다. 생략하면 Provider 전용 QueryClient를 만든다.
   * 쿼리 키는 'dbd' 접두사라 호스트 키와 겹치지 않는다.
   */
  queryClient?: QueryClient
  children: ReactNode
}

export function DashboardProvider({ adapters, widgets, locale = 'ko', queryClient, children }: DashboardProviderProps) {
  const [ownClient] = useState(
    () => queryClient ?? new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } }),
  )
  const [defaultRegistry] = useState(() => createWidgetRegistry())
  const value: DashboardContextValue = { adapters, registry: widgets ?? defaultRegistry, locale }
  return (
    <QueryClientProvider client={queryClient ?? ownClient}>
      <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>
    </QueryClientProvider>
  )
}

export function useDashboardContext(): DashboardContextValue {
  const ctx = useContext(DashboardContext)
  if (!ctx) throw new Error('DashboardProvider 밖에서 대시보드 컴포넌트를 사용했습니다')
  return ctx
}
