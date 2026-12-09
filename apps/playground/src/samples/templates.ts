import { instantiateTemplate, suggestSlotMapping, type DashboardSpec, type WidgetSpec } from '@dashboard/core'
import { salesDataset } from '@dashboard/mocks'
import { BUILTIN_TEMPLATES } from '@dashboard/widgets'

// 템플릿 34종을 sales 데이터셋에 자동 매핑(suggestSlotMapping)해 펼친 미리보기 대시보드.
// 편집기에서 "템플릿 선택 → 데이터셋 선택 → 자동 매핑 미리보기" 흐름과 같은 경로다.

const COLS = 12
const meta = salesDataset().meta

/** 템플릿별 보정: 필터는 filterId·선택지 컬럼, 이미지는 주소 */
const OVERRIDES: Record<string, { slots?: Record<string, string[]>; options?: Record<string, unknown> }> = {
  'filter.date': { options: { filterId: 'f-month', granularity: 'month' } },
  'filter.dateRange': { options: { filterId: 'f-range', granularity: 'month' } },
  'filter.combo': { slots: { category: ['product'] }, options: { filterId: 'f-product' } },
  'filter.multiCombo': { slots: { category: ['region'] }, options: { filterId: 'f-region' } },
  'media.image': { options: { src: '/sample-image.svg', alt: '샘플 이미지' } },
  // 이름(category)이 없으면 전체가 점 하나로 집계된다 — 지역별로 나눠 보여준다
  'chart.bubble': { slots: { category: ['region'], x: ['qty'], y: ['amount'], size: ['amount'] } },
  'chart.plot': { slots: { x: ['qty'], y: ['amount'], series: ['region'] } },
  'chart.combo.lineColumn': { slots: { category: ['month'], value: ['amount'], secondaryValue: ['qty'] } },
  'grid.basic': { slots: { columns: ['month', 'region', 'product', 'qty', 'amount'] } },
}

function build(): WidgetSpec[] {
  const out: WidgetSpec[] = []
  let x = 0
  let y = 0
  let rowH = 0
  for (const t of BUILTIN_TEMPLATES) {
    const size = t.defaults.size ?? { w: 4, h: 4 }
    // 차트는 갤러리처럼 3열로 줄여 보여준다
    const w = t.group === 'chart' ? 4 : size.w
    const h = t.group === 'chart' ? 6 : size.h
    if (x + w > COLS) {
      x = 0
      y += rowH
      rowH = 0
    }
    const o = OVERRIDES[t.id] ?? {}
    const slots = o.slots ?? suggestSlotMapping(t.slots, meta.columns)
    out.push(
      instantiateTemplate(t, {
        id: `t-${t.id}`,
        position: { x, y, w, h },
        // 필터·제목은 위젯 자체가 이름을 보여주므로 제목 막대를 생략
        ...(t.group !== 'filter' && t.id !== 'etc.title' && { title: t.label }),
        ...(t.slots.length > 0 && { datasetId: meta.id, slots }),
        ...(o.options && { options: o.options }),
      }),
    )
    x += w
    rowH = Math.max(rowH, h)
  }
  return out
}

export const templatesDashboard: DashboardSpec = {
  schemaVersion: 1,
  id: 'sample-templates',
  title: '템플릿 34종',
  slides: [{ id: 's1', name: '기본', grid: { cols: COLS, rowHeight: 36, gap: 12 }, widgets: build() }],
  filters: [
    { id: 'f-month', name: '월', operator: 'eq', values: [], targets: [{ datasetId: meta.id, field: 'month' }] },
    { id: 'f-range', name: '기간', operator: 'between', values: [], targets: [{ datasetId: meta.id, field: 'month' }] },
    { id: 'f-product', name: '상품', operator: 'eq', values: [], targets: [{ datasetId: meta.id, field: 'product' }] },
    { id: 'f-region', name: '지역', operator: 'in', values: [], targets: [{ datasetId: meta.id, field: 'region' }] },
  ],
  interactions: [],
}
