import type { DashboardSpec } from '@dashboard/core'

// 비차트 기본 위젯(필터 4종·스코어카드·텍스트·이미지·빈 위젯) 확인용
const S = 'sales'
const M = 'server_metrics'

export const basicsDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-basics',
  title: '기본 위젯',
  slides: [
    {
      id: 's1',
      name: '기본',
      grid: { cols: 12, rowHeight: 36, gap: 12 },
      widgets: [
        { id: 'title', type: 'text', layout: { x: 0, y: 0, w: 12, h: 1 }, options: { text: '기본 위젯 모음', variant: 'title' } },
        {
          id: 'f-date',
          type: 'filter',
          layout: { x: 0, y: 1, w: 3, h: 1 },
          options: { filterId: 'day', control: 'date' },
        },
        {
          id: 'f-range',
          type: 'filter',
          layout: { x: 3, y: 1, w: 5, h: 1 },
          options: { filterId: 'month', control: 'dateRange', granularity: 'month' },
        },
        {
          id: 'f-combo',
          type: 'filter',
          layout: { x: 8, y: 1, w: 2, h: 1 },
          binding: { datasetId: S, slots: { category: ['product'] }, aggregation: 'count' },
          options: { filterId: 'product', control: 'combo', showLabel: false, allLabel: '모든 상품' },
        },
        {
          id: 'f-multi',
          type: 'filter',
          layout: { x: 10, y: 1, w: 2, h: 1 },
          binding: { datasetId: S, slots: { category: ['region'] }, aggregation: 'count' },
          options: { filterId: 'region', control: 'multiCombo', showLabel: false, allLabel: '모든 지역' },
        },
        {
          id: 'k-trend',
          type: 'kpi',
          title: '월 매출액 (추이·전월 대비)',
          chrome: 'titlebar',
          layout: { x: 0, y: 2, w: 3, h: 4 },
          binding: { datasetId: S, slots: { value: ['amount'], category: ['month'] }, aggregation: 'sum', sort: [{ field: 'month', order: 'asc' }] },
          options: { unit: '원', compareLabel: '전월 대비' },
        },
        {
          id: 'k-target',
          type: 'kpi',
          title: '판매 수량 (목표)',
          chrome: 'titlebar',
          layout: { x: 3, y: 2, w: 3, h: 4 },
          binding: { datasetId: S, slots: { value: ['qty'] }, aggregation: 'sum' },
          options: { unit: '개', target: 15000, align: 'center' },
        },
        {
          id: 'k-lower',
          type: 'kpi',
          title: '평균 CPU (낮을수록 좋음)',
          chrome: 'titlebar',
          layout: { x: 6, y: 2, w: 3, h: 4 },
          binding: { datasetId: M, slots: { value: ['cpu'], category: ['ts'] }, aggregation: 'avg', sort: [{ field: 'ts', order: 'asc' }] },
          options: { unit: '%', valueFormat: { preset: 'decimal', decimals: 1 }, higherIsBetter: false, compareLabel: '1시간 전 대비' },
        },
        {
          id: 'k-plain',
          type: 'kpi',
          title: '요청 수',
          chrome: 'titlebar',
          layout: { x: 9, y: 2, w: 3, h: 4 },
          binding: { datasetId: M, slots: { value: ['requests'] }, aggregation: 'sum' },
          options: { unit: '건', caption: '선택 기간 합계' },
        },
        {
          id: 'body',
          type: 'text',
          title: '본문 텍스트',
          chrome: 'titlebar',
          layout: { x: 0, y: 6, w: 4, h: 5 },
          options: {
            text: '본문 텍스트 위젯입니다. HTML은 해석하지 않고 줄바꿈은 그대로 보여줍니다.\n\n<b>이 태그</b>도 글자 그대로 나옵니다.',
          },
        },
        {
          id: 'img',
          type: 'image',
          title: '이미지 (클릭 → 새 탭)',
          chrome: 'titlebar',
          layout: { x: 4, y: 6, w: 4, h: 5 },
          options: { src: '/sample-image.svg', alt: '샘플 막대 이미지', fit: 'contain', href: '/sample-image.svg' },
        },
        { id: 'empty', type: 'empty', title: '빈 위젯(여백)', chrome: 'titlebar', layout: { x: 8, y: 6, w: 4, h: 5 }, options: {} },
      ],
    },
  ],
  filters: [
    { id: 'day', name: '날짜', operator: 'eq', values: [], targets: [{ datasetId: M, field: 'ts' }] },
    { id: 'month', name: '기간', operator: 'between', values: [], targets: [{ datasetId: S, field: 'month' }] },
    { id: 'product', name: '상품', operator: 'eq', values: [], targets: [{ datasetId: S, field: 'product' }] },
    { id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: S, field: 'region' }] },
  ],
  interactions: [],
}
