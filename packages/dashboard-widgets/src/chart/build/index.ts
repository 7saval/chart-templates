import type { EChartsOption } from 'echarts'
import type { ChartKind, ChartOptions } from '../options'
import type { ChartInput } from '../prepare'
import { buildCartesian } from './cartesian'
import { buildPie } from './pie'

type Builder = (o: ChartOptions, input: ChartInput) => EChartsOption

const BUILDERS: Partial<Record<ChartKind, Builder>> = {
  line: buildCartesian,
  column: buildCartesian,
  bar: buildCartesian,
  area: buildCartesian,
  pie: buildPie,
}

export class UnsupportedChartError extends Error {}

/** QueryResult + 슬롯 + 옵션 → ECharts 옵션. 순수 함수(DOM 없음). */
export function buildChartOption(o: ChartOptions, input: ChartInput): EChartsOption {
  const builder = BUILDERS[o.kind]
  if (!builder) throw new UnsupportedChartError(`아직 지원하지 않는 차트 종류: ${o.kind}`)
  return builder(o, input)
}
