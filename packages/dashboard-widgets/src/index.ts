export * from './format'
export { CHART_VARIANTS, CHART_KIND_LABELS, CHART_VARIANT_LABELS, chartKindSchema, chartOptionsSchema, variantOf, type ChartKind, type ChartOptions } from './chart/options'
export { CHART_SLOTS } from './chart/slots'
export { buildChartOption, UnsupportedChartError } from './chart/build'
export { chartWidget } from './chart/ChartWidget'
export { EChart, type EChartProps } from './echarts/EChart'
export { readTheme, toEChartsTheme, DEFAULT_PALETTE, type ChartTheme } from './echarts/theme'
export { widgetStateView } from './common/WidgetState'
export { kpiWidget } from './kpi/KpiWidget'
export { KPI_SLOTS, kpiOptionsSchema, type KpiOptions } from './kpi/options'
export { computeKpi, type KpiModel } from './kpi/compute'
export { filterWidget } from './filter/FilterWidget'
export {
  FILTER_CONTROL_OPERATORS,
  FILTER_CONTROL_LABELS,
  FILTER_SLOTS,
  filterControlSchema,
  filterOptionsSchema,
  type FilterControl,
  type FilterOptions,
} from './filter/options'
export { textWidget, imageWidget, emptyWidget } from './basic/widgets'
export {
  textOptionsSchema,
  imageOptionsSchema,
  emptyOptionsSchema,
  type TextOptions,
  type ImageOptions,
  type EmptyOptions,
} from './basic/options'
export { isSafeImageUrl, isSafeLinkUrl } from './basic/url'

import type { AnyWidgetDefinition } from '@dashboard/react'
import { chartWidget } from './chart/ChartWidget'
import { kpiWidget } from './kpi/KpiWidget'
import { filterWidget } from './filter/FilterWidget'
import { textWidget, imageWidget, emptyWidget } from './basic/widgets'

/** 기본 위젯 세트. createWidgetRegistry(builtinWidgets)로 쓰거나 커스텀 위젯과 섞는다. */
export const builtinWidgets: AnyWidgetDefinition[] = [chartWidget, kpiWidget, filterWidget, textWidget, imageWidget, emptyWidget]
export { BUILTIN_TEMPLATES, TEMPLATE_GROUP_LABELS, getBuiltinTemplate } from './templates/catalog'
