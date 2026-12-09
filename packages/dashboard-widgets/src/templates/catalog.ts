import type { Aggregation, SlotDef, WidgetTemplate } from '@dashboard/core'
import { CHART_SLOTS } from '../chart/slots'
import type { ChartKind } from '../chart/options'
import { KPI_SLOTS } from '../kpi/options'
import { FILTER_SLOTS, type FilterControl } from '../filter/options'
import * as T from './thumbnails'

/**
 * 기본 위젯 템플릿 34종(clone-analysis A.6 필수 목록).
 * 차트 24 · 그리드 1 · 이미지 1 · 필터 4 · 기타 4.
 * 이름은 자체 명칭이다. 템플릿은 위젯 생성 프리셋일 뿐이라, 고른 뒤에는 옵션으로 자유롭게 바꿀 수 있다.
 */

const CHART_SIZE = { w: 6, h: 7 }

function chart(
  id: string,
  label: string,
  kind: ChartKind,
  thumbnail: string,
  options: Record<string, unknown> = {},
  /** null = 집계하지 않음(행 그대로) */
  aggregation: Aggregation | null = 'sum',
): WidgetTemplate {
  return {
    id: `chart.${id}`,
    widgetType: 'chart',
    group: 'chart',
    label,
    thumbnail,
    slots: CHART_SLOTS[kind],
    defaults: { options: { kind, ...options }, ...(aggregation && { aggregation }), size: CHART_SIZE },
  }
}

const CHART_TEMPLATES: WidgetTemplate[] = [
  chart('line.straight', '꺾은선', 'line', T.lineThumb('straight')),
  chart('line.smooth', '곡선', 'line', T.lineThumb('smooth'), { variant: 'smooth' }),
  chart('line.step', '계단선', 'line', T.lineThumb('step'), { variant: 'step' }),
  chart('column.basic', '세로 막대', 'column', T.barThumb('basic', false)),
  chart('column.stacked', '누적 세로 막대', 'column', T.barThumb('stacked', false), { variant: 'stacked' }),
  chart('column.percent', '100% 누적 세로 막대', 'column', T.barThumb('percent', false), { variant: 'percent' }),
  chart('bar.basic', '가로 막대', 'bar', T.barThumb('basic', true)),
  chart('bar.stacked', '누적 가로 막대', 'bar', T.barThumb('stacked', true), { variant: 'stacked' }),
  chart('bar.percent', '100% 누적 가로 막대', 'bar', T.barThumb('percent', true), { variant: 'percent' }),
  chart('area.basic', '영역', 'area', T.areaThumb('basic')),
  chart('area.stacked', '누적 영역', 'area', T.areaThumb('stacked'), { variant: 'stacked' }),
  chart('area.percent', '100% 누적 영역', 'area', T.areaThumb('percent'), { variant: 'percent' }),
  chart('pie.pie', '원형', 'pie', T.pieThumb('pie')),
  chart('pie.doughnut', '도넛', 'pie', T.pieThumb('doughnut'), { variant: 'doughnut' }),
  chart('pie.half', '반원형', 'pie', T.pieThumb('half'), { variant: 'half' }),
  chart('bubble', '버블', 'bubble', T.scatterThumb(true)),
  // 산점도는 행 하나가 점 하나 — 집계하지 않는다
  chart('plot', '산점도', 'plot', T.scatterThumb(false), {}, null),
  chart('combo.lineColumn', '막대+선 혼합', 'combo', T.comboThumb()),
  chart('radar.polygon', '방사형(다각형)', 'radar', T.radarThumb('polygon')),
  chart('radar.circle', '방사형(원형)', 'radar', T.radarThumb('circle'), { variant: 'circle' }),
  chart('gauge.simple', '게이지', 'gauge', T.gaugeThumb('simple'), {}, 'avg'),
  chart('gauge.half', '반원 게이지', 'gauge', T.gaugeThumb('half'), { variant: 'half' }, 'avg'),
  chart('treemap', '트리맵', 'treemap', T.treemapThumb()),
  chart('pyramid', '피라미드', 'pyramid', T.pyramidThumb()),
]

const GRID_SLOTS: SlotDef[] = [
  { name: 'columns', label: '표시 컬럼', role: 'any', accept: ['string', 'number', 'date', 'boolean'], min: 1, max: 50 },
]

const GRID_TEMPLATES: WidgetTemplate[] = [
  {
    id: 'grid.basic',
    widgetType: 'grid',
    group: 'grid',
    label: '표',
    thumbnail: T.gridThumb(),
    slots: GRID_SLOTS,
    defaults: { options: {}, size: { w: 12, h: 8 } },
  },
]

const MEDIA_TEMPLATES: WidgetTemplate[] = [
  {
    id: 'media.image',
    widgetType: 'image',
    group: 'media',
    label: '이미지',
    thumbnail: T.imageThumb(),
    slots: [],
    defaults: { options: { src: '', alt: '', fit: 'contain' }, size: { w: 4, h: 5 } },
  },
]

/** 필터 템플릿의 filterId는 편집기가 필터를 만들 때 채운다(instantiateTemplate의 options) */
function filter(control: FilterControl, label: string, size: { w: number; h: number }, extra: Record<string, unknown> = {}): WidgetTemplate {
  const combo = control === 'combo' || control === 'multiCombo'
  return {
    id: `filter.${control}`,
    widgetType: 'filter',
    group: 'filter',
    label,
    thumbnail: T.filterThumb(control),
    // 콤보만 데이터셋에서 선택지를 읽는다. count 집계 = 중복 없는 값
    slots: combo ? FILTER_SLOTS : [],
    defaults: { options: { control, ...extra }, ...(combo && { aggregation: 'count' as const }), size },
  }
}

const FILTER_TEMPLATES: WidgetTemplate[] = [
  filter('date', '날짜', { w: 3, h: 1 }),
  filter('dateRange', '기간', { w: 5, h: 1 }),
  filter('combo', '단일 선택', { w: 3, h: 1 }),
  filter('multiCombo', '다중 선택', { w: 3, h: 1 }),
]

const ETC_TEMPLATES: WidgetTemplate[] = [
  {
    id: 'etc.title',
    widgetType: 'text',
    group: 'etc',
    label: '제목 텍스트',
    thumbnail: T.textThumb('title'),
    slots: [],
    defaults: { options: { text: '제목', variant: 'title' }, size: { w: 12, h: 1 } },
  },
  {
    id: 'etc.body',
    widgetType: 'text',
    group: 'etc',
    label: '본문 텍스트',
    thumbnail: T.textThumb('body'),
    slots: [],
    defaults: { options: { text: '내용을 입력하세요', variant: 'body' }, size: { w: 4, h: 3 } },
  },
  {
    id: 'etc.scorecard',
    widgetType: 'kpi',
    group: 'etc',
    label: '스코어카드',
    thumbnail: T.scorecardThumb(),
    slots: KPI_SLOTS,
    defaults: { options: {}, aggregation: 'sum', size: { w: 3, h: 4 } },
  },
  {
    id: 'etc.empty',
    widgetType: 'empty',
    group: 'etc',
    label: '빈 위젯',
    thumbnail: T.emptyThumb(),
    slots: [],
    defaults: { options: {}, size: { w: 3, h: 3 } },
  },
]

export const BUILTIN_TEMPLATES: readonly WidgetTemplate[] = [
  ...CHART_TEMPLATES,
  ...GRID_TEMPLATES,
  ...MEDIA_TEMPLATES,
  ...FILTER_TEMPLATES,
  ...ETC_TEMPLATES,
]

export const TEMPLATE_GROUP_LABELS: Record<WidgetTemplate['group'], string> = {
  chart: '차트',
  grid: '그리드',
  media: '멀티미디어',
  filter: '필터',
  etc: '기타',
}

const byId = new Map(BUILTIN_TEMPLATES.map((t) => [t.id, t]))
export function getBuiltinTemplate(id: string): WidgetTemplate | undefined {
  return byId.get(id)
}
