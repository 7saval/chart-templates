/**
 * PNG 캡처(clone-analysis 8.4: MVP 출력은 위젯·대시보드 PNG만).
 * DOM을 SVG foreignObject로 복제해 그린다(modern-screenshot). 계산된 스타일을 인라인으로 옮기므로
 * 호스트 CSS·.dbd-root 조상 없이도 화면과 같게 나오고, ECharts 캔버스는 이미지로 바꿔 넣는다.
 * 라이브러리는 캡처할 때만 불러온다(동적 import).
 *
 * 화면에 보이는 그대로 찍는다. 위젯 안 스크롤 영역(가상 스크롤 표 등)도 지금 스크롤 위치로 나온다.
 * - 복제본에는 스크롤 위치가 없어 라이브러리가 자식을 -스크롤만큼 옮겨(restoreScrollPosition) 맞춘다.
 *   이때 position: sticky 요소(표 머리글·합계 줄)까지 같이 밀려나므로, 그 요소만 스크롤만큼 되돌린다.
 * - 스크롤바는 그리지 않는다(복제본에서 스크롤바가 자리를 차지해 오른쪽 끝이 잘리는 것을 막음).
 */
export type CaptureOptions = {
  /** 픽셀 배율. 기본은 화면 배율(devicePixelRatio), 최소 1 */
  scale?: number
  /** 배경색. 기본은 대시보드 배경 토큰(--dbd-bg) */
  backgroundColor?: string
}

/** 이 속성이 붙은 요소는 캡처에서 뺀다(커스텀 위젯 안의 도구 버튼 등) */
export const CAPTURE_IGNORE_ATTR = 'data-dbd-capture-ignore'

/** 다른 출처 이미지처럼 읽지 못한 이미지 자리(투명 1px) */
/** 캡처 동안 sticky 요소에 붙여 두는 되돌림 양("dx,dy"). 복제본으로 속성이 같이 복사된다 */
const SHIFT_ATTR = 'data-dbd-capture-shift'

/** root 안 sticky 요소마다 (root까지의) 조상 스크롤 합을 적어 둔다. 돌려주는 함수로 지운다 */
function markStickyShift(root: HTMLElement): () => void {
  const marked: Element[] = []
  for (const node of root.querySelectorAll('*')) {
    if (getComputedStyle(node).position !== 'sticky') continue
    let dx = 0
    let dy = 0
    for (let p = node.parentElement; p; p = p.parentElement) {
      dx += p.scrollLeft
      dy += p.scrollTop
      if (p === root) break
    }
    if (dx || dy) {
      node.setAttribute(SHIFT_ATTR, `${dx},${dy}`)
      marked.push(node)
    }
  }
  return () => marked.forEach((n) => n.removeAttribute(SHIFT_ATTR))
}

/** 복제된 노드 하나 손보기(스크롤바 없애기, sticky 되돌리기) */
export function adjustClone(cloned: Node) {
  if (!(cloned instanceof HTMLElement)) return
  const st = cloned.style
  if (/auto|scroll|overlay/.test(`${st.overflowX} ${st.overflowY}`)) st.overflow = 'hidden'
  const shift = cloned.getAttribute(SHIFT_ATTR)
  if (shift) {
    const [dx, dy] = shift.split(',')
    st.translate = `${dx}px ${dy}px`
    cloned.removeAttribute(SHIFT_ATTR)
  }
}

const TRANSPARENT_PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

export async function captureElement(el: HTMLElement, opts: CaptureOptions = {}): Promise<Blob> {
  const { domToBlob } = await import('modern-screenshot')
  const tokenBg = getComputedStyle(el).getPropertyValue('--dbd-bg').trim()
  const unmark = markStickyShift(el)
  try {
    return await domToBlob(el, {
      type: 'image/png',
      scale: opts.scale ?? Math.max(1, globalThis.devicePixelRatio || 1),
      backgroundColor: opts.backgroundColor ?? (tokenBg || '#ffffff'),
      filter: (node) => !(node instanceof Element && node.hasAttribute(CAPTURE_IGNORE_ATTR)),
      fetch: { placeholderImage: TRANSPARENT_PX },
      features: { restoreScrollPosition: true },
      onCloneEachNode: adjustClone,
    })
  } finally {
    unmark()
  }
}

/** Blob을 파일로 내려받게 한다(브라우저) */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.append(a)
  a.click()
  a.remove()
  // 클릭 직후 해제하면 일부 브라우저에서 다운로드가 취소된다
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 파일 이름에 쓸 수 없는 문자를 바꾼다 */
export function pngFileName(name: string) {
  const safe = name.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '')
  return `${safe || 'dashboard'}.png`
}
