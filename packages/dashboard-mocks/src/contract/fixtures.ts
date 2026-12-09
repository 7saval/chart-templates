import type { DashboardSpec } from '@dashboard/core'
import type { MemoryDataset } from '../data/types'

/**
 * 계약 테스트 기준 데이터셋. 어댑터를 검증하려면 백엔드에 이 데이터를 그대로 적재해야 한다.
 * (서버: contract_orders 테이블 또는 CSV 업로드 / 호스트 API: 테스트용 엔드포인트)
 * 행을 바꾸면 계약 테스트 기대값도 바뀌므로 함부로 수정하지 않는다.
 */
export const CONTRACT_DATASET_ID = 'contract_orders'

export function contractDataset(): MemoryDataset {
  return {
    meta: {
      id: CONTRACT_DATASET_ID,
      name: '계약 테스트 주문',
      type: 'table',
      columns: [
        { name: 'id', label: 'ID', dataType: 'number', role: 'dimension' },
        { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
        { name: 'category', label: '분류', dataType: 'string', role: 'dimension' },
        { name: 'orderDate', label: '주문일', dataType: 'date', role: 'dimension' },
        { name: 'amount', label: '금액', dataType: 'number', role: 'measure' },
        { name: 'qty', label: '수량', dataType: 'number', role: 'measure' },
      ],
    },
    rows: [
      { id: 1, region: '서울', category: 'A', orderDate: '2026-01-05', amount: 100, qty: 1 },
      { id: 2, region: '서울', category: 'B', orderDate: '2026-01-20', amount: 200, qty: 2 },
      { id: 3, region: '부산', category: 'A', orderDate: '2026-02-03', amount: 300, qty: 3 },
      { id: 4, region: '부산', category: 'B', orderDate: '2026-02-14', amount: 400, qty: 4 },
      { id: 5, region: '대구', category: 'A', orderDate: '2026-03-01', amount: 500, qty: 5 },
      { id: 6, region: '서울', category: 'A', orderDate: '2026-03-15', amount: 600, qty: 6 },
      { id: 7, region: '대구', category: 'B', orderDate: '2026-03-30', amount: 700, qty: 7 },
      { id: 8, region: '부산', category: 'A', orderDate: '2026-04-02', amount: 800, qty: 8 },
    ],
  }
}

/** 서버·DB 적재용 CSV(헤더 포함). */
export function contractDatasetCsv(): string {
  const { meta, rows } = contractDataset()
  const header = meta.columns.map((c) => c.name)
  return [header.join(','), ...rows.map((r) => header.map((h) => String(r[h])).join(','))].join('\n') + '\n'
}

export function contractDashboard(id = 'contract-dashboard'): DashboardSpec {
  return {
    schemaVersion: 1,
    id,
    title: '계약 테스트 대시보드',
    slides: [
      {
        id: 's1',
        name: '기본',
        grid: { cols: 12, rowHeight: 40, gap: 8 },
        widgets: [
          {
            id: 'w1',
            type: 'chart',
            layout: { x: 0, y: 0, w: 6, h: 4 },
            binding: { datasetId: CONTRACT_DATASET_ID, slots: { xField: ['region'], yField: ['amount'] }, aggregation: 'sum' },
            options: {},
          },
        ],
      },
    ],
    filters: [],
    interactions: [],
  }
}
