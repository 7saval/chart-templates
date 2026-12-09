import type { DashboardSpec, WidgetSpec } from '@dashboard/core'

/**
 * 성능 실측용 대시보드: 위젯 30개(필터 3 · KPI 4 · 차트 20 · 표 2 · 텍스트 1), 데이터는 주문 내역 12,000행.
 * 원본 행을 그대로 받는 위젯(산점도·원본 표)은 maxRows 10,000에서 잘린다(truncated).
 * 측정 방법·결과는 _docs/dashboard/perf-p2.md.
 */

const DS = 'orders'
const money = { valueFormat: { preset: 'koreanUnit' } }

type ChartDef = { title: string; slots: Record<string, string[]>; options: Record<string, unknown>; aggregation?: 'sum' | 'avg' | null; sortBy?: string }

const CHARTS: ChartDef[] = [
  { title: '월별 금액', slots: { category: ['month'], value: ['amount'] }, options: { kind: 'line', ...money }, sortBy: 'month' },
  { title: '월별 상품 금액', slots: { category: ['month'], value: ['amount'], series: ['product'] }, options: { kind: 'line', variant: 'smooth', ...money }, sortBy: 'month' },
  { title: '지역별 금액', slots: { category: ['region'], value: ['amount'] }, options: { kind: 'column', ...money } },
  { title: '지역·채널 금액', slots: { category: ['region'], value: ['amount'], series: ['channel'] }, options: { kind: 'column', variant: 'stacked', ...money } },
  { title: '지역·상품 비율', slots: { category: ['region'], value: ['qty'], series: ['product'] }, options: { kind: 'column', variant: 'percent' } },
  { title: '상품별 수량', slots: { category: ['product'], value: ['qty'] }, options: { kind: 'bar' } },
  { title: '상품·채널 수량', slots: { category: ['product'], value: ['qty'], series: ['channel'] }, options: { kind: 'bar', variant: 'stacked' } },
  { title: '월별 수량', slots: { category: ['month'], value: ['qty'] }, options: { kind: 'area' }, sortBy: 'month' },
  { title: '월별 지역 금액', slots: { category: ['month'], value: ['amount'], series: ['region'] }, options: { kind: 'area', variant: 'stacked', ...money }, sortBy: 'month' },
  { title: '상품 비중', slots: { category: ['product'], value: ['amount'] }, options: { kind: 'pie', ...money } },
  { title: '채널 비중', slots: { category: ['channel'], value: ['amount'] }, options: { kind: 'pie', variant: 'doughnut', ...money } },
  { title: '지역 수량 비중', slots: { category: ['region'], value: ['qty'] }, options: { kind: 'pie', variant: 'half' } },
  { title: '상품별 수량·금액', slots: { x: ['qty'], y: ['amount'], size: ['qty'], category: ['product'] }, options: { kind: 'bubble' } },
  // 원본 행 그대로(집계 안 함) → 10,000점에서 잘림
  { title: '주문별 수량·금액(원본)', slots: { x: ['qty'], y: ['amount'] }, options: { kind: 'plot' }, aggregation: null },
  { title: '월별 금액+수량', slots: { category: ['month'], value: ['amount'], secondaryValue: ['qty'] }, options: { kind: 'combo' }, sortBy: 'month' },
  { title: '상품 지표', slots: { category: ['product'], value: ['amount', 'qty'] }, options: { kind: 'radar' } },
  { title: '평균 주문 수량', slots: { value: ['qty'] }, options: { kind: 'gauge', gauge: { max: 20 } }, aggregation: 'avg' },
  { title: '지역>상품 금액', slots: { category: ['region', 'product'], value: ['amount'] }, options: { kind: 'treemap', ...money } },
  { title: '채널 금액', slots: { category: ['channel'], value: ['amount'] }, options: { kind: 'pyramid', ...money } },
  { title: '일별 금액(365점)', slots: { category: ['date'], value: ['amount'] }, options: { kind: 'line', dataZoom: true, ...money }, sortBy: 'date' },
]

function chartWidget(c: ChartDef, i: number): WidgetSpec {
  const aggregation = c.aggregation === undefined ? 'sum' : c.aggregation
  return {
    id: `chart-${i + 1}`,
    type: 'chart',
    title: c.title,
    chrome: 'titlebar',
    layout: { x: (i % 3) * 4, y: 5 + Math.floor(i / 3) * 6, w: 4, h: 6 },
    binding: {
      datasetId: DS,
      slots: c.slots,
      ...(aggregation && { aggregation }),
      ...(c.sortBy && { sort: [{ field: c.sortBy, order: 'asc' as const }] }),
    },
    options: c.options,
  }
}

const KPIS: { title: string; field: string; aggregation: 'sum' | 'avg' | 'max'; unit: string }[] = [
  { title: '총 금액', field: 'amount', aggregation: 'sum', unit: '원' },
  { title: '총 수량', field: 'qty', aggregation: 'sum', unit: '개' },
  { title: '평균 주문 금액', field: 'amount', aggregation: 'avg', unit: '원' },
  { title: '최대 주문 수량', field: 'qty', aggregation: 'max', unit: '개' },
]

const chartsBottom = 5 + Math.ceil(CHARTS.length / 3) * 6

export const perfDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-perf',
  title: '성능 실측(위젯 30 · 12,000행)',
  slides: [
    {
      id: 's1',
      name: '기본',
      grid: { cols: 12, rowHeight: 36, gap: 12 },
      widgets: [
        {
          id: 'f-region',
          type: 'filter',
          layout: { x: 0, y: 0, w: 4, h: 1 },
          binding: { datasetId: DS, slots: { category: ['region'] }, aggregation: 'count', sort: [{ field: 'region', order: 'asc' }] },
          options: { filterId: 'region', control: 'multiCombo' },
        },
        {
          id: 'f-channel',
          type: 'filter',
          layout: { x: 4, y: 0, w: 3, h: 1 },
          binding: { datasetId: DS, slots: { category: ['channel'] }, aggregation: 'count', sort: [{ field: 'channel', order: 'asc' }] },
          options: { filterId: 'channel', control: 'combo' },
        },
        {
          id: 'f-date',
          type: 'filter',
          layout: { x: 7, y: 0, w: 5, h: 1 },
          options: { filterId: 'date', control: 'dateRange' },
        },
        ...KPIS.map(
          (k, i): WidgetSpec => ({
            id: `kpi-${i + 1}`,
            type: 'kpi',
            title: k.title,
            chrome: 'titlebar',
            layout: { x: i * 3, y: 1, w: 3, h: 4 },
            binding: { datasetId: DS, slots: { value: [k.field] }, aggregation: k.aggregation },
            options: { unit: k.unit, valueFormat: { preset: k.unit === '원' ? 'koreanUnit' : 'integer' } },
          }),
        ),
        ...CHARTS.map(chartWidget),
        {
          id: 'note',
          type: 'text',
          layout: { x: 8, y: chartsBottom - 6, w: 4, h: 6 },
          options: {
            text: '성능 실측용입니다. 위젯 30개가 주문 내역 12,000행을 각각 조회합니다.\n산점도와 아래 원본 표는 집계하지 않아 최대 10,000행에서 잘립니다.',
          },
        },
        {
          id: 'table-raw',
          type: 'grid',
          title: '주문 원본(가상 스크롤, 10,000행에서 잘림)',
          chrome: 'titlebar',
          layout: { x: 0, y: chartsBottom, w: 12, h: 10 },
          binding: { datasetId: DS, slots: { columns: ['order_id', 'date', 'region', 'channel', 'product', 'qty', 'amount'] } },
          options: {
            density: 'compact',
            rowNumbers: true,
            columns: { qty: { footer: 'sum' }, amount: { footer: 'sum', format: { preset: 'currency' } } },
          },
        },
        {
          id: 'table-month',
          type: 'grid',
          title: '월·지역별 합계',
          chrome: 'titlebar',
          layout: { x: 0, y: chartsBottom + 10, w: 12, h: 8 },
          binding: {
            datasetId: DS,
            slots: { columns: ['month', 'region', 'qty', 'amount'] },
            aggregation: 'sum',
            sort: [
              { field: 'month', order: 'asc' },
              { field: 'region', order: 'asc' },
            ],
          },
          options: { mode: 'paged', pageSize: 15, columns: { amount: { format: { preset: 'currency' } } } },
        },
      ],
    },
  ],
  filters: [
    { id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: DS, field: 'region' }] },
    { id: 'channel', name: '채널', operator: 'eq', values: [], targets: [{ datasetId: DS, field: 'channel' }] },
    { id: 'date', name: '기간', operator: 'between', values: [], targets: [{ datasetId: DS, field: 'date' }] },
  ],
  interactions: [],
}
