import { useLayoutEffect, useRef, useState } from 'react'

/** 요소 폭(px). ResizeObserver가 없거나 아직 0이면 fallback(테스트 환경) */
export function useElementWidth<T extends HTMLElement>(fallback = 1200) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setWidth(el.clientWidth || fallback)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [fallback])
  return [ref, width] as const
}
