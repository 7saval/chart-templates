import { CURRENT_SCHEMA_VERSION } from '../migrate'
import type { DashboardSpec, WidgetSpec } from '../spec'

/**
 * 시작 레이아웃 8종(clone-analysis A.7). 칸 좌표는 12열 격자로 환산했다(3열 → 칸당 4, 1.5칸 → 6).
 * 레이아웃을 고르면 칸마다 빈 위젯(type 'empty')을 자리표시자로 깔고, 편집기에서 템플릿으로 교체한다.
 */
export type LayoutCell = { x: number; y: number; w: number; h: number }
export type LayoutPreset = { id: string; label: string; cells: LayoutCell[] }

/** 프리셋 한 줄의 격자 행 수(rowHeight 36 기준 약 300px) */
export const PRESET_ROW_HEIGHT = 8

/** [위 줄 칸 폭들, 아래 줄 칸 폭들] (12열 기준) */
function twoRows(id: string, label: string, top: number[], bottom: number[]): LayoutPreset {
  const row = (widths: number[], y: number) => {
    let x = 0
    return widths.map((w) => {
      const cell = { x, y, w, h: PRESET_ROW_HEIGHT }
      x += w
      return cell
    })
  }
  return { id, label, cells: [...row(top, 0), ...row(bottom, PRESET_ROW_HEIGHT)] }
}

export const LAYOUT_PRESETS: readonly LayoutPreset[] = [
  twoRows('1-3', '위 1 · 아래 3', [12], [4, 4, 4]),
  twoRows('2-2', '위 2 · 아래 2', [6, 6], [6, 6]),
  twoRows('2-3', '위 2 · 아래 3', [6, 6], [4, 4, 4]),
  twoRows('2-4', '위 2 · 아래 4', [6, 6], [3, 3, 3, 3]),
  twoRows('3-1', '위 3 · 아래 1', [4, 4, 4], [12]),
  twoRows('3-2', '위 3 · 아래 2', [4, 4, 4], [6, 6]),
  twoRows('3-3', '위 3 · 아래 3', [4, 4, 4], [4, 4, 4]),
  twoRows('4-2', '위 4 · 아래 2', [3, 3, 3, 3], [6, 6]),
]

export const DEFAULT_GRID = { cols: 12, rowHeight: 36, gap: 12 } as const

/** 새 대시보드. presetId가 있으면 칸마다 빈 위젯을 깐다 */
export function createDashboard(input: { id: string; title: string; presetId?: string }): DashboardSpec {
  const preset = input.presetId ? LAYOUT_PRESETS.find((p) => p.id === input.presetId) : undefined
  if (input.presetId && !preset) throw new Error(`알 수 없는 레이아웃: ${input.presetId}`)
  const widgets: WidgetSpec[] = (preset?.cells ?? []).map((c, i) => ({
    id: `w${i + 1}`,
    type: 'empty',
    layout: { ...c },
    options: {},
  }))
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: input.id,
    title: input.title,
    slides: [{ id: 's1', name: '기본', grid: { ...DEFAULT_GRID }, widgets }],
    filters: [],
    interactions: [],
  }
}
