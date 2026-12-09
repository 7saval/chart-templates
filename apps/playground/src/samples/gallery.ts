import type { Aggregation, DashboardSpec } from '@dashboard/core'

// 차트 12종 확인용 갤러리. 3열 격자(w:4, h:7)에 순서대로 배치한다.
type Def = {
  title: string
  datasetId: string
  slots: Record<string, string[]>
  options: Record<string, unknown>
  aggregation?: Aggregation
  sort?: { field: string; order: 'asc' | 'desc' }[]
}

const S = 'sales'
const M = 'server_metrics'
const asc = (field: string) => [{ field, order: 'asc' as const }]
const krw = { valueFormat: { preset: 'koreanUnit' } }

const defs: Def[] = [
  { title: 'line · smooth', datasetId: S, slots: { category: ['month'], value: ['amount'] }, aggregation: 'sum', sort: asc('month'), options: { kind: 'line', variant: 'smooth', ...krw } },
  { title: 'column · 100%', datasetId: S, slots: { category: ['region'], value: ['amount'], series: ['product'] }, aggregation: 'sum', options: { kind: 'column', variant: 'percent' } },
  { title: 'bar · stacked', datasetId: S, slots: { category: ['product'], value: ['amount'], series: ['region'] }, aggregation: 'sum', options: { kind: 'bar', variant: 'stacked', ...krw } },
  { title: 'area · basic', datasetId: M, slots: { category: ['ts'], value: ['cpu'] }, aggregation: 'avg', sort: asc('ts'), options: { kind: 'area', dataZoom: true, markLines: [{ value: 80, label: '경고 80%' }] } },
  { title: 'pie · half', datasetId: S, slots: { category: ['region'], value: ['amount'] }, aggregation: 'sum', options: { kind: 'pie', variant: 'half', ...krw } },
  { title: 'bubble', datasetId: S, slots: { category: ['region'], x: ['qty'], y: ['amount'], size: ['amount'] }, aggregation: 'sum', options: { kind: 'bubble', ...krw } },
  { title: 'plot · 중심선 (672점)', datasetId: M, slots: { x: ['cpu'], y: ['memory'], series: ['host'] }, options: { kind: 'plot', centerLines: true, opacity: 0.5 } },
  { title: 'combo · 매출(막대)+수량(선)', datasetId: S, slots: { category: ['month'], value: ['amount'], secondaryValue: ['qty'] }, aggregation: 'sum', sort: asc('month'), options: { kind: 'combo', ...krw } },
  { title: 'radar · 지역별 수량', datasetId: S, slots: { category: ['region'], value: ['qty'] }, aggregation: 'sum', options: { kind: 'radar' } },
  { title: 'gauge · 평균 CPU(구간 색)', datasetId: M, slots: { value: ['cpu'] }, aggregation: 'avg', options: { kind: 'gauge', valueFormat: { preset: 'percent' }, gauge: { max: 100, bands: [{ to: 60, color: '#22a06b' }, { to: 80, color: '#f5a623' }, { to: 100, color: '#e5484d' }] } } },
  { title: 'gauge · multi', datasetId: M, slots: { value: ['cpu', 'memory'] }, aggregation: 'avg', options: { kind: 'gauge', variant: 'multi', valueFormat: { preset: 'percent' } } },
  { title: 'gauge · half', datasetId: M, slots: { value: ['memory'] }, aggregation: 'max', options: { kind: 'gauge', variant: 'half', valueFormat: { preset: 'percent' } } },
  { title: 'treemap · 지역 › 상품', datasetId: S, slots: { category: ['region', 'product'], value: ['amount'] }, aggregation: 'sum', options: { kind: 'treemap', ...krw } },
  { title: 'pyramid · funnel', datasetId: S, slots: { category: ['product'], value: ['amount'] }, aggregation: 'sum', options: { kind: 'pyramid', variant: 'funnel', ...krw } },
  { title: 'pyramid', datasetId: S, slots: { category: ['region'], value: ['qty'] }, aggregation: 'sum', options: { kind: 'pyramid', labels: { show: true, position: 'inside' } } },
]

export const galleryDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-gallery',
  title: '차트 갤러리',
  slides: [
    {
      id: 's1',
      name: '기본',
      grid: { cols: 12, rowHeight: 36, gap: 12 },
      widgets: defs.map((d, i) => ({
        id: `g${i + 1}`,
        type: 'chart',
        title: d.title,
        chrome: 'titlebar',
        layout: { x: (i % 3) * 4, y: Math.floor(i / 3) * 7, w: 4, h: 7 },
        binding: {
          datasetId: d.datasetId,
          slots: d.slots,
          ...(d.aggregation && { aggregation: d.aggregation }),
          ...(d.sort && { sort: d.sort }),
        },
        options: d.options,
      })),
    },
  ],
  filters: [],
  interactions: [],
}
