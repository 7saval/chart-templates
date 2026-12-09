// SDK 패키지 CSS가 호스트 페이지로 새지 않는지 검사한다(clone-analysis 8.3 스타일 격리).
// - 모든 선택자의 첫 단위(첫 결합자 앞)에 dbd- 클래스가 있어야 한다 → 규칙이 .dbd-* 요소와 그 자손에만 걸린다
// - 사용자 정의 속성은 --dbd-, @keyframes 이름은 dbd- 로 시작
// - @import 금지(외부 CSS는 범위 없이 전역에 걸린다)
// 실행: node scripts/check-css-scope.mjs [파일...]  (기본: packages/*/src/**/*.css)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import postcss from 'postcss'
import selectorParser from 'postcss-selector-parser'

function cssFiles(dir) {
  const out = []
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...cssFiles(p))
    else if (p.endsWith('.css')) out.push(p)
  }
  return out
}

/** 선택자 하나의 첫 단위에 dbd- 클래스가 있는가 */
function scoped(selector) {
  let ok = false
  for (const node of selector.nodes) {
    if (node.type === 'combinator') break
    if (node.type === 'class' && node.value.startsWith('dbd-')) ok = true
  }
  return ok
}

function checkCss(file, css) {
  const problems = []
  const at = (node, msg) => problems.push(`${file}:${node.source?.start?.line ?? '?'} ${msg}`)
  const root = postcss.parse(css, { from: file })
  root.walkAtRules((rule) => {
    if (rule.name === 'import') at(rule, `@import 금지: ${rule.params}`)
    if (/keyframes$/.test(rule.name) && !rule.params.startsWith('dbd-')) at(rule, `@keyframes 이름은 dbd- 로 시작: ${rule.params}`)
  })
  root.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return
    selectorParser((sels) => {
      for (const sel of sels.nodes) if (!scoped(sel)) at(rule, `dbd- 클래스로 시작하지 않는 선택자: ${sel.toString().trim()}`)
    }).processSync(rule.selector)
  })
  root.walkDecls((decl) => {
    if (decl.prop.startsWith('--') && !decl.prop.startsWith('--dbd-')) at(decl, `사용자 정의 속성은 --dbd- 로 시작: ${decl.prop}`)
  })
  return problems
}

const files =
  process.argv.length > 2
    ? process.argv.slice(2)
    : readdirSync('packages')
        .map((p) => join('packages', p, 'src'))
        .filter((src) => statSync(src, { throwIfNoEntry: false })?.isDirectory())
        .flatMap(cssFiles)
const problems = files.flatMap((f) => checkCss(relative(process.cwd(), f), readFileSync(f, 'utf8')))
if (problems.length) {
  console.error(`CSS 범위 검사 실패 (${problems.length}건)\n` + problems.join('\n'))
  process.exit(1)
}
console.log(`CSS 범위 검사 통과: ${files.length}개 파일`)
