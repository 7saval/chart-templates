import type { DashboardSpec } from '@dashboard/core'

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
          layout: { x: 0, y: 0, w: 12, h: 1 },
          options: { filterId: 'region', choices: ['서울', '부산', '대구', '인천', '광주'] },
        },
        {
          id: 'kpi-amount',
          type: 'kpi',
          title: '총 매출액',
          chrome: 'titlebar',
          layout: { x: 0, y: 1, w: 3, h: 3 },
          binding: { datasetId: 'sales', slots: { value: ['amount'] }, aggregation: 'sum' },
          options: { unit: '원' },
        },
        {
          id: 'kpi-qty',
          type: 'kpi',
          title: '총 판매 수량',
          chrome: 'titlebar',
          layout: { x: 3, y: 1, w: 3, h: 3 },
          binding: { datasetId: 'sales', slots: { value: ['qty'] }, aggregation: 'sum' },
          options: { unit: '개' },
        },
        {
          id: 'note',
          type: 'text',
          layout: { x: 6, y: 1, w: 6, h: 3 },
          options: {
            text: '지역 막대를 클릭하면 상품 도넛·추이 차트·아래 표가 그 지역으로 필터됩니다. 같은 막대를 다시 클릭하면 해제됩니다. 상품 도넛 조각을 클릭하면 아래 표에서 그 상품 행이 강조됩니다(highlight). 지역 필터를 바꾸면 클릭 선택은 해제됩니다.',
          },
        },
        {
          id: 'bars-region',
          type: 'chart',
          title: '지역별 매출',
          chrome: 'titlebar',
          layout: { x: 0, y: 4, w: 6, h: 6 },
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
          layout: { x: 6, y: 4, w: 6, h: 6 },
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
          layout: { x: 0, y: 10, w: 12, h: 7 },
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
          type: 'table',
          title: '월·상품별 매출',
          chrome: 'titlebar',
          layout: { x: 0, y: 17, w: 12, h: 8 },
          binding: {
            datasetId: 'sales',
            slots: { columns: ['month', 'product', 'qty', 'amount'] },
            aggregation: 'sum',
            sort: [
              { field: 'month', order: 'asc' },
              { field: 'product', order: 'asc' },
            ],
          },
          options: {},
        },
      ],
    },
  ],
  filters: [
    { id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: 'sales', field: 'region' }] },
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
          layout: { x: 0, y: 0, w: 12, h: 1 },
          options: { filterId: 'host', choices: ['web-01', 'web-02', 'db-01', 'batch-01'] },
        },
        {
          id: 'kpi-cpu',
          type: 'kpi',
          title: '평균 CPU',
          chrome: 'titlebar',
          layout: { x: 0, y: 1, w: 4, h: 3 },
          binding: { datasetId: 'server_metrics', slots: { value: ['cpu'] }, aggregation: 'avg' },
          options: { unit: '%' },
          refresh: { intervalSec: 10 },
        },
        {
          id: 'kpi-mem',
          type: 'kpi',
          title: '최대 메모리',
          chrome: 'titlebar',
          layout: { x: 4, y: 1, w: 4, h: 3 },
          binding: { datasetId: 'server_metrics', slots: { value: ['memory'] }, aggregation: 'max' },
          options: { unit: '%' },
        },
        {
          id: 'kpi-req',
          type: 'kpi',
          title: '총 요청 수',
          chrome: 'titlebar',
          layout: { x: 8, y: 1, w: 4, h: 3 },
          binding: { datasetId: 'server_metrics', slots: { value: ['requests'] }, aggregation: 'sum' },
          options: {},
        },
        {
          id: 'bars-host',
          type: 'bars',
          title: '호스트별 평균 CPU (클릭 → 표 필터)',
          chrome: 'titlebar',
          layout: { x: 0, y: 4, w: 5, h: 6 },
          binding: {
            datasetId: 'server_metrics',
            slots: { category: ['host'], value: ['cpu'] },
            aggregation: 'avg',
            sort: [{ field: 'cpu', order: 'desc' }],
          },
          options: {},
        },
        {
          id: 'table-recent',
          type: 'table',
          title: 'CPU 상위 20건',
          chrome: 'titlebar',
          layout: { x: 5, y: 4, w: 7, h: 10 },
          binding: {
            datasetId: 'server_metrics',
            slots: { columns: ['ts', 'host', 'cpu', 'memory'] },
            sort: [{ field: 'cpu', order: 'desc' }],
            limit: 20,
          },
          options: {},
        },
      ],
    },
  ],
  filters: [
    { id: 'host', name: '호스트', operator: 'in', values: [], targets: [{ datasetId: 'server_metrics', field: 'host' }] },
  ],
  interactions: [
    {
      id: 'host-click',
      source: { widgetId: 'bars-host', event: 'itemClick' },
      action: { type: 'filter', targetWidgetIds: ['table-recent'], field: 'host' },
    },
  ],
}

export const samples = [salesDashboard, serverDashboard]
