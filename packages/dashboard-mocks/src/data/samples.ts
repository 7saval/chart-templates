import { seededRandom, type MemoryDataset, type Row } from './types'

// 모두 직접 만든 가상 데이터다. 회사·실서비스 데이터를 넣지 않는다(README 커밋 금지 목록).

const REGIONS = ['서울', '부산', '대구', '인천', '광주']
const PRODUCTS = ['노트북', '모니터', '키보드', '마우스']

/** 월별 지역·상품 매출 — 라인·컬럼·파이·그리드 데모용. 12개월 × 5지역 × 4상품 = 240행 */
export function salesDataset(): MemoryDataset {
  const rand = seededRandom(42)
  const rows: Row[] = []
  for (let m = 1; m <= 12; m++) {
    const month = `2026-${String(m).padStart(2, '0')}`
    for (const region of REGIONS) {
      for (const product of PRODUCTS) {
        const qty = 10 + Math.floor(rand() * 90)
        rows.push({ month, region, product, qty, amount: qty * (50 + Math.floor(rand() * 150)) * 1000 })
      }
    }
  }
  return {
    meta: {
      id: 'sales',
      name: '월별 매출',
      type: 'table',
      columns: [
        { name: 'month', label: '월', dataType: 'string', role: 'dimension' },
        { name: 'region', label: '지역', dataType: 'string', role: 'dimension' },
        { name: 'product', label: '상품', dataType: 'string', role: 'dimension' },
        { name: 'qty', label: '수량', dataType: 'number', role: 'measure' },
        { name: 'amount', label: '매출액', dataType: 'number', role: 'measure', description: '원 단위' },
      ],
    },
    rows,
  }
}

/** 서버 리소스 시계열 — 게이지·영역·대용량 데모용. 4호스트 × 7일 × 24시간 = 672행 */
export function serverMetricsDataset(): MemoryDataset {
  const rand = seededRandom(7)
  const hosts = ['web-01', 'web-02', 'db-01', 'batch-01']
  const rows: Row[] = []
  const start = Date.UTC(2026, 11, 1)
  for (let h = 0; h < 24 * 7; h++) {
    const ts = new Date(start + h * 3_600_000).toISOString()
    for (const host of hosts) {
      const base = host.startsWith('db') ? 60 : host.startsWith('batch') ? 30 : 45
      rows.push({
        ts,
        host,
        cpu: Math.round(Math.min(100, base + rand() * 35) * 10) / 10,
        memory: Math.round(Math.min(100, base + 10 + rand() * 25) * 10) / 10,
        requests: Math.floor(rand() * 5000),
      })
    }
  }
  return {
    meta: {
      id: 'server_metrics',
      name: '서버 리소스',
      type: 'table',
      columns: [
        { name: 'ts', label: '시각', dataType: 'date', role: 'dimension' },
        { name: 'host', label: '호스트', dataType: 'string', role: 'dimension' },
        { name: 'cpu', label: 'CPU(%)', dataType: 'number', role: 'measure' },
        { name: 'memory', label: '메모리(%)', dataType: 'number', role: 'measure' },
        { name: 'requests', label: '요청 수', dataType: 'number', role: 'measure' },
      ],
    },
    rows,
  }
}

/** playground 기본 데이터셋 묶음 */
export function sampleDatasets(): MemoryDataset[] {
  return [salesDataset(), serverMetricsDataset()]
}
