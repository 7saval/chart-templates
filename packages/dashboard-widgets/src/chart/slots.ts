import type { SlotDef } from '@dashboard/core'
import type { ChartKind } from './options'

const category: SlotDef = { name: 'category', label: '항목', role: 'dimension', accept: ['string', 'date', 'number'], min: 1, max: 1 }
const values = (max: number, label = '값'): SlotDef => ({ name: 'value', label, role: 'measure', accept: ['number'], min: 1, max })
const series: SlotDef = { name: 'series', label: '시리즈 분할', role: 'dimension', accept: ['string', 'date'], min: 0, max: 1 }
const measure = (name: string, label: string, min = 1): SlotDef => ({ name, label, role: 'measure', accept: ['number'], min, max: 1 })

/** 차트 종류별 슬롯 정의. 템플릿·편집기·빌더가 같은 정의를 쓴다. */
export const CHART_SLOTS: Record<ChartKind, SlotDef[]> = {
  line: [category, values(5), series],
  column: [category, values(5), series],
  bar: [category, values(5), series],
  area: [category, values(5), series],
  pie: [category, values(1)],
  bubble: [measure('x', '가로축 값'), measure('y', '세로축 값'), measure('size', '크기'), { ...category, label: '이름', min: 0 }, series],
  plot: [measure('x', '가로축 값'), measure('y', '세로축 값'), { ...category, label: '이름', min: 0 }, series],
  combo: [category, values(3, '주축 값'), { ...measure('secondaryValue', '보조축 값', 0), max: 3 }],
  radar: [{ ...category, label: '지표' }, values(5, '값')],
  gauge: [values(3)],
  treemap: [{ ...category, label: '항목(상위→하위)', max: 2 }, values(1)],
  pyramid: [category, values(1)],
}
