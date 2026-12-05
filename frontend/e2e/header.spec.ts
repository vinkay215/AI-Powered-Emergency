import { test, expect } from '@playwright/test'

test('floating header keeps its gutters and geometry when document scrollbar changes', async ({ page }) => {
  test.setTimeout(90000)
  await page.goto('/dang-nhap')
  await page.getByLabel('Email', { exact: true }).fill('admin@triageflow.local')
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Admin123!demo')
  await page.getByRole('button', { name: 'Vào workspace', exact: true }).click()
  await expect(page).toHaveURL(/admin$/)
  await expect(page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true })).toBeVisible()
  await page.goto('/admin/nguoi-dung/bac-si')
  await expect(page.getByLabel('Tìm nhân sự', { exact: true })).toBeVisible()

  async function geometry() {
    return page.evaluate(() => {
      const header = document.querySelector('[data-slot="floating-header"]')!
      const content = document.querySelector('[data-slot="workspace-content"]')!
      const bounds = header.getBoundingClientRect()
      const contentBounds = content.getBoundingClientRect()
      const padding = getComputedStyle(content)

      return {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        contentLeft: contentBounds.left + parseFloat(padding.paddingLeft),
        contentRight: contentBounds.right - parseFloat(padding.paddingRight),
        padding: parseFloat(padding.paddingLeft),
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        gutter: getComputedStyle(document.documentElement).scrollbarGutter
      }
    })
  }

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 2000 })

    for (let state = 0; state < (width === 1440 ? 2 : 1); state++) {
      if (state) {
        await page.getByRole('button', { name: 'Thu gọn menu', exact: true }).click()
        await expect(page.locator('[data-slot="sidebar"][data-state]')).toHaveAttribute('data-state', 'collapsed')
        await page.locator('[data-slot="sidebar-gap"]').evaluate(async element => {
          await Promise.all(element.getAnimations().map(animation => animation.finished))
        })
      }

      await page.evaluate(() => window.scrollTo(0, 0))
      const before = await geometry()

      expect(before.padding).toBe(width === 1440 ? 24 : 16)
      expect(Math.abs(before.x - before.contentLeft)).toBeLessThan(3)
      expect(Math.abs(before.x + before.width - before.contentRight)).toBeLessThan(3)
      expect(before.gutter).toBe('stable')
      expect(before.overflowX).toBe(false)
      await page.evaluate(() => {
        const spacer = document.createElement('div')

        spacer.id = 'header-scroll-verification'
        spacer.style.height = '5000px'
        document.querySelector('[data-slot="workspace-content"]')!.append(spacer)
      })
      const after = await geometry()

      for (const key of ['x', 'y', 'width', 'height'] as const) expect(after[key]).toBeCloseTo(before[key], 1)
      expect(after.overflowX).toBe(false)
      await page.evaluate(() => document.getElementById('header-scroll-verification')!.remove())
      const restored = await geometry()

      expect(restored.x).toBeCloseTo(before.x, 1)
      expect(restored.width).toBeCloseTo(before.width, 1)
    }
  }
})
