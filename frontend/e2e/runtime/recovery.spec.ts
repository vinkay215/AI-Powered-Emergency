import { test, expect } from '@playwright/test'

test('backend offline denies workspace, preserves cookie and renders a recoverable theme UI', async ({
  page,
  context
}) => {
  const errors: string[] = []

  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (/Encountered a script tag|hydration|fetch failed/i.test(message.text())) errors.push(message.text())
  })
  await context.addCookies([
    {
      name: 'triage_session',
      value: 'offline-test-session',
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax'
    }
  ])
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/nurse')
  await expect(page).toHaveURL(/ket-noi-backend$/)
  await expect(page.getByText('Chưa kết nối được backend', { exact: true })).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Thử kết nối lại' }).click()
  await expect(page.getByRole('status')).toContainText('Backend vẫn chưa sẵn sàng')
  expect((await context.cookies()).find(cookie => cookie.name === 'triage_session')?.httpOnly).toBeTruthy()
  await page.getByRole('link', { name: 'Về đăng nhập' }).click()
  await expect(page).toHaveURL(/dang-nhap$/)
  await expect(page.locator('html')).toHaveClass(/dark/)
  expect(errors).toEqual([])
})

test('stored theme bootstrap runs before hydration without a client script warning', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))

  // Stall framework JavaScript, not inline SSR bootstrap; test the pre-paint path.
  await page.route('**/_next/static/**', async route => {
    if (new URL(route.request().url()).pathname.endsWith('.js')) await route.abort()
    else await route.continue()
  })
  await page.goto('/dang-nhap', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveClass(/dark/)
})
