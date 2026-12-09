import { expect, test } from '@playwright/test'
import { createFromPreset, editorStatus, inspector, issuesPanel, openEditorTab, savedItem, savedList, sidebar, toastOf } from './helpers'

test.beforeEach(async ({ page }) => {
  await openEditorTab(page)
})

test('레이아웃으로 시작 → 빈 칸에 템플릿 → 점검 오류로 저장 막힘 → 데이터 연결 → 저장 → 토스트와 함께 목록으로 → 다시 열기', async ({ page }) => {
  await createFromPreset(page, 'E2E 영업', '위 1 · 아래 3')
  const shields = page.locator('.dbd-editor-shield')
  await expect(shields).toHaveCount(4)

  // 빈 칸을 고르고 템플릿을 누르면 그 자리가 바뀐다
  await shields.first().click()
  await expect(sidebar(page).getByText('선택한 빈 칸을 고른 템플릿으로 바꿉니다')).toBeVisible()
  await sidebar(page).getByRole('button', { name: '세로 막대', exact: true }).click()
  await expect(shields).toHaveCount(4)
  await expect(shields.first()).toHaveAttribute('data-issue', 'error')

  // 오류가 있으면 저장하지 않고 문제 목록을 보여준다
  await page.getByRole('button', { name: '저장', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText(/저장할 수 없습니다: 문제 1개를 먼저 고치세요/)
  await expect(editorStatus(page)).toHaveText('저장되지 않은 변경')

  // 문제를 누르면 그 위젯의 데이터 탭으로 간다
  await issuesPanel(page).getByRole('button', { name: /데이터를 연결하세요/ }).click()
  await expect(inspector(page).getByRole('tab', { name: '데이터' })).toHaveAttribute('aria-selected', 'true')
  await inspector(page).getByRole('combobox', { name: '데이터셋' }).selectOption({ label: '월별 매출' })
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.locator('.dbd-editor-issues-badge')).toHaveText(/^문제 0/)

  await page.getByRole('button', { name: '저장', exact: true }).click()
  await expect(toastOf(page, "'E2E 영업'을(를) 저장했습니다")).toBeVisible()
  const entry = savedList(page).locator('[data-highlight]')
  await expect(entry).toHaveCount(1)
  await expect(entry).toContainText('E2E 영업')

  // 다시 열면 저장한 그대로(저장된 상태)
  await savedItem(page, 'E2E 영업').click()
  await expect(page.getByLabel('대시보드 제목')).toHaveValue('E2E 영업')
  await expect(editorStatus(page)).toHaveText('저장됨')
  await expect(page.locator('.dbd-editor-shield').first()).not.toHaveAttribute('data-issue', 'error')
})

test('실행취소·다시실행, 저장하지 않은 변경은 나갈 때 확인한다', async ({ page }) => {
  await savedItem(page, '매출 현황').click()
  const title = page.getByLabel('대시보드 제목')
  await expect(title).toHaveValue('매출 현황')
  await expect(editorStatus(page)).toHaveText('저장됨')

  const undo = page.getByRole('button', { name: '실행취소' })
  const redo = page.getByRole('button', { name: '다시실행' })
  await expect(undo).toBeDisabled()

  await title.fill('매출 현황 수정')
  await title.press('Enter')
  await expect(editorStatus(page)).toHaveText('저장되지 않은 변경')
  await undo.click()
  await expect(title).toHaveValue('매출 현황')
  await expect(editorStatus(page)).toHaveText('저장됨')
  await redo.click()
  await expect(title).toHaveValue('매출 현황 수정')

  // 확인 창에서 취소하면 머무르고, 수락하면 처음 화면으로
  page.once('dialog', (d) => d.dismiss())
  await page.getByRole('button', { name: '← 처음으로' }).click()
  await expect(title).toHaveValue('매출 현황 수정')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: '← 처음으로' }).click()
  await expect(savedList(page)).toBeVisible()
})

test('저장된 대시보드 삭제는 한 번 더 확인한다', async ({ page }) => {
  const list = savedList(page)
  await list.getByRole('button', { name: '서버 리소스 삭제' }).click()
  await list.getByRole('group', { name: '서버 리소스 삭제 확인' }).getByRole('button', { name: '취소' }).click()
  await expect(savedItem(page, '서버 리소스')).toBeVisible()

  await list.getByRole('button', { name: '서버 리소스 삭제' }).click()
  await list.getByRole('group', { name: '서버 리소스 삭제 확인' }).getByRole('button', { name: '삭제' }).click()
  await expect(savedItem(page, '서버 리소스')).toHaveCount(0)
  await expect(savedItem(page, '매출 현황')).toBeVisible()
})
