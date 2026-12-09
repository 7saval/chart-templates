import { useEffect, useRef } from 'react'
import type { ECElementEvent, EChartsOption, EChartsType } from 'echarts'
import { echarts } from './register'
import { readTheme, toEChartsTheme } from './theme'

export type EChartProps = {
  option: EChartsOption
  /** 데이터 항목 클릭. ECharts 이벤트를 그대로 넘긴다 */
  onItemClick?: (e: ECElementEvent) => void
  renderer?: 'canvas' | 'svg'
  /** 인스턴스가 필요할 때(PNG 캡처 등) */
  onReady?: (chart: EChartsType) => void
  className?: string
}

/**
 * echarts/core 얇은 래퍼. echarts-for-react를 쓰지 않는 이유: React 19 타입 호환, 정리·리사이즈 직접 제어.
 * - 마운트 시 CSS 변수 토큰으로 테마를 읽어 init
 * - 컨테이너 크기 변화(ResizeObserver)마다 resize
 * - option이 바뀌면 notMerge로 통째 교체(이전 시리즈 잔존 방지)
 */
export function EChart({ option, onItemClick, renderer = 'canvas', onReady, className }: EChartProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<EChartsType | null>(null)
  const clickRef = useRef(onItemClick)
  const readyRef = useRef(onReady)
  useEffect(() => {
    clickRef.current = onItemClick
    readyRef.current = onReady
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const chart = echarts.init(el, toEChartsTheme(readTheme(el)), { renderer })
    chartRef.current = chart
    chart.on('click', (e) => clickRef.current?.(e as ECElementEvent))
    readyRef.current?.(chart)
    const ro = new ResizeObserver(() => chart.resize())
    ro.observe(el)
    return () => {
      ro.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [renderer])

  useEffect(() => {
    chartRef.current?.setOption(option, { notMerge: true })
  }, [option, renderer])

  return <div ref={ref} className={['dbd-echart', className].filter(Boolean).join(' ')} />
}
