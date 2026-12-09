/**
 * CSS 변수 토큰(--dbd-*) → ECharts 테마. 호스트가 토큰을 덮어쓰면 차트 색도 따라간다.
 * 토큰이 없으면(호스트가 styles.css를 안 넣은 경우) 기본 팔레트를 쓴다.
 */
export const DEFAULT_PALETTE = ['#2f6fed', '#22a06b', '#f5a623', '#e5484d', '#8e4ec6', '#0fa5b5', '#d6409f', '#6b7280']

export type ChartTheme = {
  palette: string[]
  text: string
  textMuted: string
  axisLine: string
  gridLine: string
  fontFamily: string
}

export function readTheme(el: Element): ChartTheme {
  const cs = getComputedStyle(el)
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  const palette = DEFAULT_PALETTE.map((c, i) => v(`--dbd-series-${i + 1}`, c))
  return {
    palette,
    text: v('--dbd-text', '#1f2329'),
    textMuted: v('--dbd-text-muted', '#6b7280'),
    axisLine: v('--dbd-axis', '#c9ced6'),
    gridLine: v('--dbd-grid-line', '#eef0f3'),
    fontFamily: v('--dbd-font', 'system-ui, sans-serif'),
  }
}

/** echarts.init의 theme 인자로 넘길 객체 */
export function toEChartsTheme(t: ChartTheme): Record<string, unknown> {
  const axis = {
    axisLine: { lineStyle: { color: t.axisLine } },
    axisTick: { lineStyle: { color: t.axisLine } },
    axisLabel: { color: t.textMuted },
    splitLine: { lineStyle: { color: t.gridLine } },
    nameTextStyle: { color: t.textMuted },
  }
  return {
    color: t.palette,
    backgroundColor: 'transparent',
    textStyle: { color: t.text, fontFamily: t.fontFamily },
    title: { subtextStyle: { color: t.textMuted } },
    legend: { textStyle: { color: t.text } },
    categoryAxis: axis,
    valueAxis: axis,
    logAxis: axis,
    timeAxis: axis,
  }
}
