/**
 * 템플릿 썸네일(SVG 문자열). 모두 코드로 그린 자체 도형이다(외부 제품 이미지 사용 금지).
 * viewBox 96×64, 색은 기본 팔레트(--dbd-series-*)와 같은 값. 편집기는 신뢰된 정적 문자열로 인라인 렌더한다.
 */

const C = ['#2f6fed', '#22a06b', '#f5a623', '#e5484d', '#8e4ec6']
const AXIS = '#c9ced6'
const MUTED = '#9aa3af'
const W = 96
const H = 64

const r1 = (n: number) => Math.round(n * 10) / 10
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${body}</svg>`
const axes = `<path d="M12 8V54H88" fill="none" stroke="${AXIS}" stroke-width="1"/>`
const rect = (x: number, y: number, w: number, h: number, fill: string, extra = '') =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${fill}"${extra}/>`
const poly = (pts: [number, number][]) => pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')

// ── 카테시안 ─────────────────────────
const SERIES_A = [0.45, 0.7, 0.55, 0.85, 0.65]
const SERIES_B = [0.25, 0.35, 0.3, 0.45, 0.4]
const SERIES_C = [0.15, 0.2, 0.25, 0.15, 0.2]

/** 0..1 값 → 플롯 영역 좌표(x 14..86, y 52..10) */
const px = (i: number, n: number) => 18 + (i * 64) / (n - 1)
const py = (v: number) => 52 - v * 42

function linePath(vals: number[], mode: 'straight' | 'smooth' | 'step'): string {
  const pts = vals.map((v, i) => [px(i, vals.length), py(v)] as [number, number])
  if (mode === 'straight') return `M${poly(pts).replace(/ /g, 'L')}`
  if (mode === 'step') {
    let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`
    for (let i = 1; i < pts.length; i++) {
      const mx = (pts[i - 1][0] + pts[i][0]) / 2
      d += `H${r1(mx)}V${r1(pts[i][1])}`
    }
    return `${d}H${r1(pts[pts.length - 1][0])}`
  }
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += `C${r1(cx)},${r1(y0)} ${r1(cx)},${r1(y1)} ${r1(x1)},${r1(y1)}`
  }
  return d
}

export function lineThumb(mode: 'straight' | 'smooth' | 'step'): string {
  const a = linePath(SERIES_A, mode)
  const b = linePath(SERIES_B, mode)
  return svg(
    `${axes}<path d="${a}" fill="none" stroke="${C[0]}" stroke-width="2"/><path d="${b}" fill="none" stroke="${C[1]}" stroke-width="2"/>`,
  )
}

export function areaThumb(mode: 'basic' | 'stacked' | 'percent'): string {
  const n = SERIES_A.length
  const band = (lo: number[], hi: number[], color: string, opacity: number) => {
    const top = hi.map((v, i) => [px(i, n), py(v)] as [number, number])
    const bottom = lo.map((v, i) => [px(i, n), py(v)] as [number, number]).reverse()
    return `<polygon points="${poly([...top, ...bottom])}" fill="${color}" fill-opacity="${opacity}"/>`
  }
  const zero = SERIES_A.map(() => 0)
  if (mode === 'basic') return svg(`${axes}${band(zero, SERIES_A, C[0], 0.35)}${band(zero, SERIES_B, C[1], 0.45)}`)
  const sums = SERIES_A.map((_, i) => SERIES_A[i] * 0.5 + SERIES_B[i] * 0.6 + SERIES_C[i])
  const k = (i: number) => (mode === 'percent' ? 1 / sums[i] : 1)
  const l1 = SERIES_C.map((v, i) => v * k(i))
  const l2 = SERIES_B.map((v, i) => l1[i] + v * 0.6 * k(i))
  const l3 = SERIES_A.map((v, i) => l2[i] + v * 0.5 * k(i))
  return svg(`${axes}${band(zero, l1, C[2], 0.8)}${band(l1, l2, C[1], 0.8)}${band(l2, l3, C[0], 0.8)}`)
}

export function barThumb(mode: 'basic' | 'stacked' | 'percent', horizontal: boolean): string {
  const groups = [
    [0.55, 0.3, 0.15],
    [0.8, 0.35, 0.2],
    [0.45, 0.25, 0.2],
    [0.65, 0.4, 0.15],
  ]
  let body = ''
  const slot = 72 / groups.length
  groups.forEach((g, i) => {
    const start = 14 + i * slot
    if (mode === 'basic') {
      const bw = (slot - 6) / 2
      ;[g[0], g[1]].forEach((v, j) => {
        const len = v * 42
        const off = start + 3 + j * bw
        body += horizontal ? rect(12, 10 + (off - 14) * (44 / 72), len * 1.7, bw * 0.6, C[j]) : rect(off, 54 - len, bw, len, C[j])
      })
      return
    }
    const total = g.reduce((a, b) => a + b, 0)
    let acc = 0
    g.forEach((v, j) => {
      const share = mode === 'percent' ? v / total : v * 0.85
      const len = share * 42
      body += horizontal
        ? rect(12 + acc * 1.7, 10 + (start + 3 - 14) * (44 / 72), len * 1.7, (slot - 6) * 0.6, C[j])
        : rect(start + 3, 54 - acc - len, slot - 6, len, C[j])
      acc += len
    })
  })
  return svg(`${axes}${body}`)
}

export function comboThumb(): string {
  const bars = SERIES_A.map((v, i) => rect(px(i, 5) - 5, py(v * 0.8), 10, v * 0.8 * 42, C[0])).join('')
  const line = linePath([0.3, 0.5, 0.75, 0.6, 0.9], 'straight')
  return svg(`${axes}${bars}<path d="${line}" fill="none" stroke="${C[3]}" stroke-width="2"/>`)
}

export function scatterThumb(bubble: boolean): string {
  const pts: [number, number, number, number][] = [
    [24, 40, 6, 0], [34, 30, 4, 0], [46, 36, 8, 1], [56, 22, 5, 1], [66, 28, 7, 0], [76, 16, 4, 1], [30, 46, 3, 1], [62, 42, 5, 0],
  ]
  const body = pts
    .map(([x, y, r, c]) => `<circle cx="${x}" cy="${y}" r="${bubble ? r : 2.5}" fill="${C[c]}" fill-opacity="${bubble ? 0.55 : 0.9}"/>`)
    .join('')
  return svg(`${axes}${body}`)
}

// ── 원형 ─────────────────────────
function arc(cx: number, cy: number, r: number, inner: number, a0: number, a1: number, fill: string): string {
  const p = (a: number, rr: number) => `${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`
  const large = a1 - a0 > Math.PI ? 1 : 0
  const outer = `M${p(a0, r)}A${r},${r} 0 ${large} 1 ${p(a1, r)}`
  const d = inner > 0 ? `${outer}L${p(a1, inner)}A${inner},${inner} 0 ${large} 0 ${p(a0, inner)}Z` : `${outer}L${cx},${cy}Z`
  return `<path d="${d}" fill="${fill}"/>`
}

export function pieThumb(mode: 'pie' | 'doughnut' | 'half'): string {
  const shares = [0.38, 0.27, 0.2, 0.15]
  const half = mode === 'half'
  const cx = 48
  const cy = half ? 50 : 32
  const r = half ? 36 : 26
  const inner = mode === 'pie' ? 0 : r * 0.55
  const span = half ? Math.PI : Math.PI * 2
  let a = half ? Math.PI : -Math.PI / 2
  return svg(
    shares
      .map((s, i) => {
        const a0 = a
        a += s * span
        return arc(cx, cy, r, inner, a0, a, C[i])
      })
      .join(''),
  )
}

export function gaugeThumb(mode: 'simple' | 'half'): string {
  const half = mode === 'half'
  const cx = 48
  const cy = half ? 52 : 36
  const r = half ? 36 : 26
  const start = half ? Math.PI : Math.PI * 0.75
  const end = half ? Math.PI * 2 : Math.PI * 2.25
  const value = start + (end - start) * 0.68
  const needle = `<line x1="${cx}" y1="${cy}" x2="${r1(cx + (r - 8) * Math.cos(value))}" y2="${r1(cy + (r - 8) * Math.sin(value))}" stroke="#1f2329" stroke-width="2" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="3" fill="#1f2329"/>`
  return svg(`${arc(cx, cy, r, r - 7, start, end, '#e3e6eb')}${arc(cx, cy, r, r - 7, start, value, C[0])}${needle}`)
}

export function radarThumb(mode: 'polygon' | 'circle'): string {
  const cx = 48
  const cy = 33
  const n = 5
  const at = (i: number, rr: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]
  }
  const rings = [10, 18, 26]
    .map((rr) =>
      mode === 'circle'
        ? `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="none" stroke="${AXIS}"/>`
        : `<polygon points="${poly(Array.from({ length: n }, (_, i) => at(i, rr)))}" fill="none" stroke="${AXIS}"/>`,
    )
    .join('')
  const data = (vals: number[], color: string) =>
    `<polygon points="${poly(vals.map((v, i) => at(i, 26 * v)))}" fill="${color}" fill-opacity="0.3" stroke="${color}" stroke-width="1.5"/>`
  return svg(`${rings}${data([0.9, 0.6, 0.75, 0.5, 0.8], C[0])}${data([0.5, 0.8, 0.4, 0.7, 0.45], C[1])}`)
}

export function treemapThumb(): string {
  return svg(
    rect(8, 8, 46, 48, C[0]) +
      rect(55, 8, 33, 26, C[1]) +
      rect(55, 35, 18, 21, C[2]) +
      rect(74, 35, 14, 21, C[3]) +
      `<path d="M8 32H54M31 32V56" stroke="#fff" stroke-width="1"/>`,
  )
}

export function pyramidThumb(): string {
  const rows = 4
  let body = ''
  for (let i = 0; i < rows; i++) {
    const y0 = 8 + i * 12
    const y1 = y0 + 11
    const half0 = 4 + i * 10
    const half1 = 4 + (i + 1) * 10
    body += `<polygon points="${poly([[48 - half0, y0], [48 + half0, y0], [48 + half1, y1], [48 - half1, y1]])}" fill="${C[i]}"/>`
  }
  return svg(body)
}

// ── 그리드·미디어·필터·기타 ─────────────────────────
export function gridThumb(): string {
  let body = rect(8, 8, 80, 10, '#e6eeff')
  for (let i = 0; i < 4; i++) body += `<path d="M8 ${r1(18 + (i + 1) * 9)}H88" stroke="#e3e6eb"/>`
  body += `<rect x="8" y="8" width="80" height="46" fill="none" stroke="${AXIS}"/><path d="M36 8V54M62 8V54" stroke="#e3e6eb"/>`
  return svg(body)
}

export function imageThumb(): string {
  return svg(
    `<rect x="12" y="8" width="72" height="48" rx="4" fill="#eef0f3" stroke="${AXIS}"/><circle cx="32" cy="24" r="6" fill="${C[2]}"/><polygon points="16,52 40,30 54,44 64,36 80,52" fill="${C[1]}"/>`,
  )
}

const field = (x: number, w: number, extra = '') =>
  `<rect x="${x}" y="22" width="${w}" height="20" rx="4" fill="#fff" stroke="${AXIS}"/>${extra}`
const caret = (x: number) => `<path d="M${x - 4} 30l4 4 4-4" fill="none" stroke="${MUTED}" stroke-width="1.5"/>`
const calendar = (x: number) =>
  `<rect x="${x}" y="27" width="10" height="10" rx="1.5" fill="none" stroke="${C[0]}" stroke-width="1.5"/><path d="M${x} 30.5H${x + 10}" stroke="${C[0]}" stroke-width="1.5"/>`
const textBar = (x: number, w: number) => rect(x, 30, w, 4, MUTED, ' rx="2"')

export function filterThumb(control: 'date' | 'dateRange' | 'combo' | 'multiCombo'): string {
  switch (control) {
    case 'date':
      return svg(field(14, 68, textBar(20, 34) + calendar(64)))
    case 'dateRange':
      return svg(field(6, 38, textBar(11, 16) + calendar(30)) + `<path d="M45 32h6" stroke="${MUTED}" stroke-width="1.5"/>` + field(52, 38, textBar(57, 16) + calendar(76)))
    case 'combo':
      return svg(field(14, 68, textBar(20, 36) + caret(74)))
    case 'multiCombo':
      return svg(
        field(14, 68, textBar(20, 30) + caret(74)) +
          `<rect x="14" y="44" width="68" height="16" rx="3" fill="#fff" stroke="${AXIS}"/><rect x="19" y="48" width="7" height="7" rx="1.5" fill="${C[0]}"/>${rect(30, 50, 24, 3, MUTED, ' rx="1.5"')}`,
      )
  }
}

export function textThumb(variant: 'title' | 'body'): string {
  if (variant === 'title') return svg(`${rect(12, 22, 56, 10, '#1f2329', ' rx="2"')}${rect(12, 38, 36, 5, MUTED, ' rx="2"')}`)
  return svg([14, 24, 34, 44].map((y, i) => rect(12, y, i === 3 ? 44 : 72, 4, MUTED, ' rx="2"')).join(''))
}

export function scorecardThumb(): string {
  const spark = linePath([0.2, 0.35, 0.3, 0.5, 0.45, 0.7].map((v) => v * 0.35), 'straight')
  return svg(
    `${rect(12, 10, 44, 16, '#1f2329', ' rx="2"')}${rect(60, 18, 10, 8, MUTED, ' rx="1.5"')}<path d="M12 36l4-5 4 5z" fill="${C[1]}"/>${rect(24, 32, 22, 4, C[1], ' rx="2"')}<g transform="translate(-6 6)"><path d="${spark}" fill="none" stroke="${C[0]}" stroke-width="1.5"/></g>`,
  )
}

export function emptyThumb(): string {
  return svg(`<rect x="10" y="8" width="76" height="48" rx="4" fill="none" stroke="${AXIS}" stroke-dasharray="4 3"/>`)
}
