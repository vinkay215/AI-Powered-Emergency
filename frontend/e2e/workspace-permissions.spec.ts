import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function login(page: Page, role: 'admin' | 'nurse' | 'doctor') {
  await page.goto('/dang-nhap')
  await page.getByLabel('Email', { exact: true }).fill(`${role}@triageflow.local`)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(`${role[0].toUpperCase()}${role.slice(1)}123!demo`)
  await page.getByRole('button', { name: 'Vào workspace' }).click()
  await expect(page).toHaveURL(new RegExp(`/${role}$`))
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Menu tài khoản', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất', exact: true }).click()
  await expect(page).toHaveURL(/dang-nhap/)
}

test('admin views other workspaces while only nurses control beds', async ({ page }) => {
  await login(page, 'nurse')

  const response = await page.request.post('/api/backend/api/v1/emergency-receptions', {
    headers: { Origin: 'http://localhost:3011' },
    data: {
      patient: { full_name: 'Kiểm thử phân quyền', age: 38, gender: 'F' },
      chief_complaint: 'Đau ngực'
    }
  })

  expect(response.status()).toBe(201)
  const visit = (await response.json()).visit as { visit_code: string }

  await page.goto('/nurse/giuong')
  await expect(page.getByText('Chỉnh trạng thái nhanh')).toBeVisible()
  await page.goto(`/nurse/luot-cap-cuu/${visit.visit_code}`)
  await expect(page.getByText('Giường & điều phối')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gán giường', exact: true })).toBeVisible()

  await logout(page)
  await login(page, 'doctor')
  await page.goto(`/doctor/luot-cap-cuu/${visit.visit_code}`)
  await expect(page.getByText('Giường & điều phối')).toHaveCount(0)
  await page.goto('/doctor/giuong')
  await expect(page.getByText('Sơ đồ giường Khoa Cấp cứu')).toBeVisible()
  await expect(page.getByText('Chỉnh trạng thái nhanh')).toHaveCount(0)

  await logout(page)
  await login(page, 'admin')
  await page.goto('/nurse/tiep-nhan')
  await expect(page.getByText('Chế độ chỉ xem trong workspace này.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tiếp nhận mới' })).toHaveCount(0)
  await page.goto('/nurse/tiep-nhan/moi')
  await expect(page).toHaveURL(/\/nurse\/tiep-nhan$/)
  await page.goto(`/nurse/luot-cap-cuu/${visit.visit_code}`)
  await expect(page.getByText('Giường & điều phối')).toHaveCount(0)
  await expect(page.getByText('Đánh giá & sinh hiệu')).toHaveCount(0)
  await page.goto('/nurse/giuong')
  await expect(page.getByText('Chỉnh trạng thái nhanh')).toHaveCount(0)
  await page.goto('/manager/nguoi-dung')
  await expect(page.getByRole('button', { name: 'Thêm nhân sự' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Xóa / })).toHaveCount(0)
  await page.goto('/admin/nguoi-dung')
  await expect(page.getByRole('button', { name: 'Thêm nhân sự' })).toBeVisible()
})

test('nurse finds an occupied bed, sees ESI and transfers with a recorded reason', async ({ page }) => {
  await login(page, 'nurse')

  const reception = await page.request.post('/api/backend/api/v1/emergency-receptions', {
    headers: { Origin: 'http://localhost:3011' },
    data: { patient: { full_name: 'Nguyễn Thị Thử Giường', age: 42, gender: 'F' }, chief_complaint: 'Khó thở' }
  })

  expect(reception.status()).toBe(201)
  const visit = (await reception.json()).visit as { id: string; visit_code: string }

  await logout(page)
  await login(page, 'doctor')

  const review = await page.request.post(`/api/backend/api/v1/visits/${visit.id}/clinical-review`, {
    headers: { Origin: 'http://localhost:3011' },
    data: { final_esi: 2, reason: 'Cần theo dõi sát' }
  })

  expect(review.status()).toBe(201)

  await logout(page)
  await login(page, 'nurse')
  await page.goto(`/nurse/luot-cap-cuu/${visit.visit_code}`)
  await page.getByRole('button', { name: 'Gán giường', exact: true }).click()
  let dialog = page.getByRole('dialog')

  await dialog.getByRole('button', { name: /^Giường G\d+ · Trống$/ }).first().click()
  await dialog.getByRole('button', { name: 'Xác nhận gán giường' }).click()
  await expect(page.getByRole('button', { name: 'Chuyển giường', exact: true })).toBeVisible()

  await page.goto('/nurse/giuong')
  await page.getByLabel('Tìm bệnh nhân trong giường').fill('nguyen thi thu')
  const results = page.getByRole('status').filter({ hasText: 'Tìm thấy 1 bệnh nhân' })

  await expect(results).toBeVisible()
  await expect(results.getByText('ESI 2')).toBeVisible()
  await expect(page.getByRole('button', { name: /Giường G\d+ · Có bệnh nhân · Nguyễn Thị Thử Giường.*ESI 2/ })).toBeVisible()
  await results.getByRole('button').click()
  await expect(page).toHaveURL(new RegExp(`/nurse/luot-cap-cuu/${visit.visit_code}$`))

  await page.getByRole('button', { name: 'Chuyển giường', exact: true }).click()
  dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Xác nhận chuyển giường' })

  await expect(confirm).toBeDisabled()
  await dialog.getByRole('button', { name: /^Giường G\d+ · Trống$/ }).first().click()
  await expect(confirm).toBeDisabled()
  await dialog.getByLabel(/Lý do chuyển giường/).fill('Chuyển đến khu theo dõi phù hợp')
  await expect(confirm).toBeEnabled()
  await confirm.click()
  await expect(page.getByRole('button', { name: 'Chuyển giường', exact: true })).toBeVisible()
  await page.goto('/nurse/giuong')
  await page.getByLabel('Tìm bệnh nhân trong giường').fill('nguyen thi thu')
  await expect(page.getByRole('status').filter({ hasText: 'Tìm thấy 1 bệnh nhân' })).toBeVisible()
  await expect(page.getByRole('button', { name: /Giường G\d+ · Có bệnh nhân · Nguyễn Thị Thử Giường.*ESI 2/ })).toBeVisible()
})
