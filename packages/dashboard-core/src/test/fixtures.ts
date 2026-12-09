import type { DashboardSpec } from '../spec'

/** 테스트마다 새 객체를 돌려준다(변형해도 다른 테스트에 영향 없음). */
export function validDashboard(): DashboardSpec {
  return {
    schemaVersion: 1,
    id: 'd1',
    title: '매출 대시보드',
    slides: [
      {
        id: 's1',
        name: '기본',
        grid: { cols: 12, rowHeight: 40, gap: 8 },
        widgets: [
          {
            id: 'w1',
            type: 'chart',
            templateId: 'chart.line.basic',
            layout: { x: 0, y: 0, w: 6, h: 4 },
            title: '월별 매출',
            chrome: 'titlebar',
            binding: { datasetId: 'sales', slots: { xField: ['month'], yField: ['amount'] }, aggregation: 'sum' },
            options: { legend: { show: true } },
          },
          {
            id: 'w2',
            type: 'grid',
            layout: { x: 6, y: 0, w: 6, h: 4 },
            binding: { datasetId: 'sales', slots: { columns: ['region', 'amount'] } },
            options: {},
          },
          {
            id: 'w3',
            type: 'filter',
            layout: { x: 0, y: 4, w: 3, h: 1 },
            options: { filterId: 'region' },
          },
        ],
      },
    ],
    filters: [
      { id: 'region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: 'sales', field: 'region' }] },
    ],
    interactions: [
      {
        id: 'i1',
        source: { widgetId: 'w1', event: 'itemClick' },
        action: { type: 'filter', targetWidgetIds: ['w2'], field: 'month' },
      },
    ],
  }
}
