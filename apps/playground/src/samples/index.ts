import type { DashboardSpec } from '@dashboard/core'
import { perfDashboard } from './perf'

// 자체 샘플 대시보드(데모·E2E용). 데이터는 @dashboard/mocks의 가상 데이터셋을 쓴다.

const grid = { cols: 12, rowHeight: 36, gap: 12 }

export const salesDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-sales',
  title: '매출 현황',
  slides: [
    {
      id: 's1',
      name: '기본',
      grid,
      widgets: [
        {
          id: 'f-region',
          type: 'filter',
          layout: { x: 0, y: 0, w: 3, h: 1 },
          // 선택지는 데이터셋에서 읽는다(중복 제거용 count 집계)
          binding: { datasetId: 'sales', slots: { category: ['region'] }, aggregation: 'count', sort: [{ field: 'region', order: 'asc' }] },
          options: { filterId: 'region', control: 'multiCombo' },
        },
        {
          id: 'f-product',
          type: 'filter',
          layout: { x: 3, y: 0, w: 3, h: 1 },
          options: { filterId: 'product', control: 'combo', choices: ['노트북', '모니터', '키보드', '마우스'] },
        },
        {
          id: 'f-month',
          type: 'filter',
          layout: { x: 6, y: 0, w: 6, h: 1 },
          options: { filterId: 'month', control: 'dateRange', granularity: 'month' },
        },
        {
          id: 'kpi-amount',
          type: 'kpi',
          title: '월 매출액',
          chrome: 'titlebar',
          layout: { x: 0, y: 1, w: 3, h: 4 },
          // category(월)가 있으면 마지막 월이 현재 값, 직전 월과 비교, 전체가 추이
          binding: { datasetId: 'sales', slots: { value: ['amount'], category: ['month'] }, aggregation: 'sum', sort: [{ field: 'month', order: 'asc' }] },
          options: { unit: '원', compareLabel: '전월 대비' },
        },
        {
          id: 'kpi-qty',
          type: 'kpi',
          title: '총 판매 수량',
          chrome: 'titlebar',
          layout: { x: 3, y: 1, w: 3, h: 4 },
          binding: { datasetId: 'sales', slots: { value: ['qty'] }, aggregation: 'sum' },
          options: { unit: '개', target: 15000 },
        },
        {
          id: 'note-title',
          type: 'text',
          layout: { x: 6, y: 1, w: 6, h: 1 },
          options: { text: '사용 방법', variant: 'title' },
        },
        {
          id: 'note',
          type: 'text',
          layout: { x: 6, y: 2, w: 6, h: 3 },
          options: {
            text: '지역 막대를 클릭하면 상품 도넛·추이 차트·아래 표가 그 지역으로 필터됩니다. 같은 막대를 다시 클릭하면 해제됩니다.\n상품 도넛 조각을 클릭하면 아래 표에서 그 상품 행이 강조됩니다(highlight).\n위 필터를 바꾸면 클릭 선택은 해제됩니다.',
          },
        },
        {
          id: 'bars-region',
          type: 'chart',
          title: '지역별 매출',
          chrome: 'titlebar',
          layout: { x: 0, y: 5, w: 6, h: 6 },
          binding: {
            datasetId: 'sales',
            slots: { category: ['region'], value: ['amount'] },
            aggregation: 'sum',
            sort: [{ field: 'amount', order: 'desc' }],
          },
          options: { kind: 'bar', labels: { show: true, position: 'inside', format: { preset: 'koreanUnit' } }, valueFormat: { preset: 'koreanUnit' } },
        },
        {
          id: 'bars-product',
          type: 'chart',
          title: '상품별 매출',
          chrome: 'titlebar',
          layout: { x: 6, y: 5, w: 6, h: 6 },
          binding: {
            datasetId: 'sales',
            slots: { category: ['product'], value: ['amount'] },
            aggregation: 'sum',
            sort: [{ field: 'amount', order: 'desc' }],
          },
          options: { kind: 'pie', variant: 'doughnut', legend: { show: true, position: 'right' }, valueFormat: { preset: 'koreanUnit' } },
        },
        {
          id: 'line-month',
          type: 'chart',
          title: '월별 상품 매출 추이',
          chrome: 'titlebar',
          layout: { x: 0, y: 11, w: 12, h: 7 },
          binding: {
            datasetId: 'sales',
            slots: { category: ['month'], value: ['amount'], series: ['product'] },
            aggregation: 'sum',
            sort: [{ field: 'month', order: 'asc' }],
          },
          options: { kind: 'area', variant: 'stacked', valueFormat: { preset: 'koreanUnit' }, dataZoom: true },
        },
        {
          id: 'table-month',
          type: 'grid',
          title: '월·상품별 매출',
          chrome: 'titlebar',
          layout: { x: 0, y: 18, w: 12, h: 8 },
          binding: {
            datasetId: 'sales',
            slots: { columns: ['month', 'product', 'qty', 'amount'] },
            aggregation: 'sum',
            sort: [
              { field: 'month', order: 'asc' },
              { field: 'product', order: 'asc' },
            ],
          },
          // 페이지 모드 + 하단 합계
          options: {
            mode: 'paged',
            pageSize: 20,
            rowNumbers: true,
            striped: true,
            columns: {
              qty: { footer: 'sum', format: { preset: 'integer', suffix: '개' } },
              amount: { footer: 'sum', format: { preset: 'currency' } },
            },
          },
        },
      ],
    },
  ],
  filters: [
    { id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: 'sales', field: 'region' }] },
    { id: 'product', name: '상품', operator: 'eq', values: [], targets: [{ datasetId: 'sales', field: 'product' }] },
    { id: 'month', name: '기간', operator: 'between', values: [], targets: [{ datasetId: 'sales', field: 'month' }] },
  ],
  interactions: [
    {
      id: 'region-click',
      source: { widgetId: 'bars-region', event: 'itemClick' },
      action: { type: 'filter', targetWidgetIds: ['bars-product', 'line-month', 'table-month'], field: 'region' },
    },
    {
      id: 'product-click',
      source: { widgetId: 'bars-product', event: 'itemClick' },
      action: { type: 'highlight', targetWidgetIds: ['table-month'], field: 'product' },
    },
  ],
}

export const serverDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-server',
  title: '서버 리소스',
  slides: [
    {
      id: 's1',
      name: '기본',
      grid,
      widgets: [
        {
          id: 'f-host',
          type: 'filter',
          layout: { x: 0, y: 0, w: 4, h: 1 },
          binding: { datasetId: 'server_metrics', slots: { category: ['host'] }, aggregation: 'count' },
          options: { filterId: 'host', control: 'multiCombo' },
        },
        {
          id: 'f-day',
          type: 'filter',
          layout: { x: 4, y: 0, w: 8, h: 1 },
          options: { filterId: 'day', control: 'dateRange' },
        },
        {
          id: 'kpi-cpu',
          type: 'kpi',
          title: '평균 CPU',
          chrome: 'titlebar',
          layout: { x: 0, y: 1, w: 4, h: 4 },
          binding: { datasetId: 'server_metrics', slots: { value: ['cpu'] }, aggregation: 'avg' },
          options: { unit: '%', valueFormat: { preset: 'decimal', decimals: 1 }, caption: '10초마다 갱신' },
          refresh: { intervalSec: 10 },
        },
        {
          id: 'kpi-mem',
          type: 'kpi',
          title: '최대 메모리',
          chrome: 'titlebar',
          layout: { x: 4, y: 1, w: 4, h: 4 },
          binding: { datasetId: 'server_metrics', slots: { value: ['memory'] }, aggregation: 'max' },
          options: { unit: '%', target: 95, caption: '한도 95% 대비' },
        },
        {
          id: 'kpi-req',
          type: 'kpi',
          title: '총 요청 수',
          chrome: 'titlebar',
          layout: { x: 8, y: 1, w: 4, h: 4 },
          binding: { datasetId: 'server_metrics', slots: { value: ['requests'] }, aggregation: 'sum' },
          options: { unit: '건', valueFormat: { preset: 'koreanUnit' } },
        },
        {
          id: 'bars-host',
          type: 'chart',
          title: '호스트별 평균 CPU (클릭 → 표 필터)',
          chrome: 'titlebar',
          layout: { x: 0, y: 5, w: 5, h: 6 },
          binding: {
            datasetId: 'server_metrics',
            slots: { category: ['host'], value: ['cpu'] },
            aggregation: 'avg',
            sort: [{ field: 'cpu', order: 'desc' }],
          },
          options: { kind: 'bar', labels: { show: true, position: 'inside' }, valueFormat: { preset: 'decimal', decimals: 1 } },
        },
        {
          id: 'table-recent',
          type: 'grid',
          title: '측정값 전체 (가상 스크롤)',
          chrome: 'titlebar',
          layout: { x: 5, y: 5, w: 7, h: 10 },
          binding: {
            datasetId: 'server_metrics',
            slots: { columns: ['ts', 'host', 'cpu', 'memory', 'requests'] },
            sort: [{ field: 'cpu', order: 'desc' }],
          },
          options: {
            density: 'compact',
            columns: {
              ts: { width: 140 },
              cpu: { footer: 'avg', format: { preset: 'decimal', decimals: 1 } },
              memory: { footer: 'max', format: { preset: 'decimal', decimals: 1 } },
              requests: { footer: 'sum' },
            },
            footerLabel: '평균·최대·합계',
          },
        },
      ],
    },
  ],
  filters: [
    { id: 'host', name: '호스트', operator: 'in', values: [], targets: [{ datasetId: 'server_metrics', field: 'host' }] },
    { id: 'day', name: '기간', operator: 'between', values: ['2026-12-01', '2026-12-07'], targets: [{ datasetId: 'server_metrics', field: 'ts' }] },
  ],
  interactions: [
    {
      id: 'host-click',
      source: { widgetId: 'bars-host', event: 'itemClick' },
      action: { type: 'filter', targetWidgetIds: ['table-recent'], field: 'host' },
    },
  ],
}

// 편집기 저장 목록 초기값. 성능 실측 대시보드도 편집기에서 열어 볼 수 있게 넣는다
export const samples = [salesDashboard, serverDashboard, perfDashboard]
