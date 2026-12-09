import { expect, type Page } from '@playwright/test'

/** sonner 토스트 하나(본문 글자로 찾기) */
export const toastOf = (page: Page, text: string | RegExp) => page.locator('[data-sonner-toast]').filter({ hasText: text })

/** 편집기 탭을 열고 저장 목록이 MSW에서 읽힐 때까지 기다린다 */
export async function openEditorTab(page: Page) {
  await page.goto('/')
  await page.getByRole('tab', { name: '편집기' }).click()
  await expect(savedItem(page, '매출 현황')).toBeVisible()
}

export const savedList = (page: Page) => page.getByRole('region', { name: '저장된 대시보드' })
/** 저장 목록에서 여는 버튼(삭제 버튼 제외) */
export const savedItem = (page: Page, title: string) => savedList(page).locator('.dbd-editor-saved__item').filter({ hasText: title })
export const inspector = (page: Page) => page.getByRole('complementary', { name: '속성' })
export const sidebar = (page: Page) => page.getByRole('complementary', { name: '위젯 추가' })
export const issuesPanel = (page: Page) => page.getByRole('region', { name: '문제 목록' })
export const editorStatus = (page: Page) => page.locator('.dbd-editor-toolbar__status')

/** 제목을 정하고 레이아웃 프리셋으로 새 대시보드를 만든다 */
export async function createFromPreset(page: Page, title: string, preset: string) {
  const start = page.locator('.dbd-editor-start')
  await start.getByLabel('제목').fill(title)
  await start.getByRole('button', { name: preset }).click()
  await expect(page.getByLabel('대시보드 제목')).toHaveValue(title)
}
