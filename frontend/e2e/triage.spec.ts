import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

async function login(page: Page, role: string) {
  await page.goto('/dang-nhap')
  await page.getByLabel('Email', { exact: true }).fill(`${role}@triageflow.local`)
  await page.getByLabel('Mật khẩu', { exact: true }).fill(`${role[0].toUpperCase()}${role.slice(1)}123!demo`)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(new RegExp(`/${role}$`))
  await expect(page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true })).toBeVisible()
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Menu tài khoản', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất', exact: true }).click()
}

test('locked account explains why login is denied', async ({ page }) => {
  await page.route('**/api/auth/login', route =>
    route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ detail: 'ACCOUNT_LOCKED' }) })
  )
  await page.goto('/dang-nhap?reason=locked')
  await expect(page.locator('form').getByText('Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.', { exact: true })).toBeVisible()
  await page.goto('/dang-nhap')
  await page.getByLabel('Email', { exact: true }).fill('locked@hospital.example')
  await page.getByLabel('Mật khẩu', { exact: true }).fill('CorrectPassword123!')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.locator('form').getByText('Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.', { exact: true })).toBeVisible()
})

test('anonymous deep links, wrong password, cookie security and role guard', async ({ page, context }) => {
  await page.goto('/doctor/ca-benh')
  const loginPageResponse = await page.request.get('/dang-nhap')

  expect(loginPageResponse.headers()['x-frame-options']).toBe('DENY')
  expect(loginPageResponse.headers()['x-content-type-options']).toBe('nosniff')
  expect(loginPageResponse.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  await expect(page).toHaveURL(/dang-nhap/)
  await page.getByLabel('Email', { exact: true }).fill('nurse@triageflow.local')
  await page.getByLabel('Mật khẩu', { exact: true }).fill('wrong')
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.locator('form').getByText('Email hoặc mật khẩu không đúng.', { exact: true })).toBeVisible()
  await login(page, 'nurse')
  const cookies = await context.cookies()
  const session = cookies.find(c => c.name === 'triage_session')

  expect(session?.httpOnly).toBeTruthy()
  expect(session?.sameSite).toBe('Lax')
  expect(await page.evaluate(() => localStorage.getItem('triage_token'))).toBeNull()

  const csrf = await page.request.post('/api/backend/api/v1/patients', {
    headers: { Origin: 'https://invalid-origin.example' },
    data: { full_name: 'Should never be created', age: 30, gender: 'M' }
  })

  expect(csrf.status()).toBe(403)
  expect((await page.request.get('/api/backend/api/v1/auth/me')).status()).toBe(400)
  await page.goto('/admin/nguoi-dung')
  await expect(page).toHaveURL(/nurse\?reason=forbidden$/)
  await expect(page.getByText('Bạn không có quyền truy cập chức năng vừa yêu cầu.', { exact: true })).toBeVisible()
  await logout(page)
  await expect(page).toHaveURL(/dang-nhap/)
})

test('intake to real model prediction, reload, doctor review, bed and disposition', async ({ page }) => {
  test.setTimeout(120000)
  const failures: string[] = []

  page.on('pageerror', error => failures.push(error.message))
  await login(page, 'nurse')
  await page.goto('/nurse/tiep-nhan/moi')
  await page.locator('#full_name').fill('Playwright Bệnh nhân')
  await page.locator('#age').fill('45')
  await page.getByLabel('Giới tính', { exact: true }).click()
  await page.getByRole('option', { name: 'Nữ', exact: true }).click()
  await page.locator('#chief_complaint').fill('Chest pain and shortness of breath')
  await page.getByRole('button', { name: 'Lưu tiếp nhận → nhập sinh hiệu' }).click()
  await expect(page).toHaveURL(/phan-loai\/ED-/)
  await expect(page.locator('#heart_rate')).toBeVisible()
  const visitCode = page.url().split('/').pop()

  for (const [id, value] of [
    ['heart_rate', '112'],
    ['respiratory_rate', '24'],
    ['systolic_bp', '108'],
    ['diastolic_bp', '70'],
    ['spo2', '94'],
    ['temperature', '37.2'],
    ['pain_score', '7']
  ]) {
    await page.locator(`#${id}`).fill(value)
  }

  await page.getByLabel('Ý thức (AVPU)').click()
  await page.getByRole('option', { name: 'Tỉnh', exact: true }).click()
  await page.getByRole('button', { name: 'Lưu đánh giá' }).click()
  await expect(page.getByText('Đã lưu assessment và sinh hiệu thành công.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Gợi ý ESI bằng AI' })).toBeEnabled()
  await page.getByRole('button', { name: 'Gợi ý ESI bằng AI' }).click()
  await expect(page.getByText('Kết quả AI & giải thích', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Vì sao AI gợi ý ESI/ })).toBeVisible()

  const predictionDetails = page.locator('details').filter({ hasText: 'Xem dữ liệu AI đã dùng khi dự đoán' })

  await expect(predictionDetails).toHaveAttribute('open', '')
  await expect(predictionDetails.getByText('Độ bão hòa oxy (SpO₂)', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Kết quả AI & giải thích', { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/nurse-triage.png', fullPage: true })
  await logout(page)
  await login(page, 'doctor')
  await page.goto('/doctor/benh-nhan')
  await page.getByRole('link', { name: 'Playwright Bệnh nhân' }).click()
  await expect(page).toHaveURL(new RegExp(`/doctor/luot-cap-cuu/${visitCode}$`))
  await expect(page.getByText('VISIT_NOT_FOUND')).toHaveCount(0)
  const finalEsi = page.getByLabel('ESI cuối cùng', { exact: true })

  await expect(finalEsi).toHaveText('Chọn ESI')
  await finalEsi.click()
  await page.getByRole('option', { name: 'ESI 2', exact: true }).click()
  await expect(finalEsi).toHaveText('ESI 2')
  await page.getByLabel('Lý do / ghi nhận đánh giá').fill('Reviewed clinically by doctor')
  await page.getByRole('button', { name: 'Lưu quyết định' }).click()
  await expect(page.getByText('Reviewed clinically by doctor').first()).toBeVisible()
  await expect(page.getByText('Giường & điều phối')).toHaveCount(0)
  await logout(page)
  await login(page, 'nurse')
  await page.goto(`/nurse/luot-cap-cuu/${visitCode}`)
  await page.getByRole('button', { name: 'Gán giường', exact: true }).click()
  const assignDialog = page.getByRole('dialog')

  await assignDialog.getByRole('button', { name: /^Giường G\d+ · Trống$/ }).first().click()
  await assignDialog.getByRole('button', { name: 'Xác nhận gán giường' }).click()
  await expect(page.getByRole('button', { name: 'Giải phóng giường', exact: true })).toBeVisible()
  await page.goto('/nurse/giuong')
  await expect(page.getByRole('button', { name: /Giường G\d+ · Có bệnh nhân · Playwright Bệnh nhân/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Phòng điều trị' })).toBeVisible()
  await expect(page.getByRole('group', { name: /Phòng P01.*Trống/ })).toBeVisible()
  await page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText('Sơ đồ giường Khoa Cấp cứu', { exact: true }) })
    .screenshot({ path: 'test-results/bed-map-redesign.png' })
  await page.screenshot({ path: 'test-results/nurse-beds-occupied.png', fullPage: true })
  await page.getByRole('button', { name: /Giường G\d+ · Có bệnh nhân · Playwright Bệnh nhân/ }).click()
  await expect(page).toHaveURL(new RegExp(visitCode + '$'))
  await page.getByRole('button', { name: 'Hoàn tất & giải phóng giường' }).click()
  const completeDialog = page.getByRole('dialog')

  await completeDialog.locator('input[name="disposition"][value="discharged_home"]').check()
  await completeDialog.getByRole('button', { name: 'Xác nhận hoàn tất' }).click()
  await expect(page.getByText('Xuất viện (về nhà)', { exact: true })).toBeVisible()
  await page.goto('/nurse/giuong')
  await page.screenshot({ path: 'test-results/nurse-beds.png', fullPage: true })
  expect(failures).toEqual([])
})

test('queue and critical alerts update through WebSocket without reloading', async ({ page }) => {
  const patientName = 'Realtime Patient'

  await login(page, 'nurse')
  await page.goto('/nurse/hang-doi')

  const reception = await page.request.post('/api/backend/api/v1/emergency-receptions', {
    headers: { Origin: 'http://localhost:3011' },
    data: {
      patient: { full_name: patientName, age: 52, gender: 'F' },
      chief_complaint: 'Khó thở đột ngột'
    }
  })

  expect(reception.status()).toBe(201)
  const visit = (await reception.json()).visit as { id: string; visit_code: string }

  // The 5-second bound is intentionally shorter than the 15-second polling fallback.
  await expect(page.getByText(patientName, { exact: true })).toBeVisible({ timeout: 5000 })
  await logout(page)

  await login(page, 'doctor')
  await page.goto('/doctor/canh-bao')

  const review = await page.request.post(`/api/backend/api/v1/visits/${visit.id}/clinical-review`, {
    headers: { Origin: 'http://localhost:3011' },
    data: { final_esi: 1, reason: 'Dấu hiệu nguy kịch cần xử trí ngay' }
  })

  expect(review.status()).toBe(201)
  await expect(page.getByText('Cần ưu tiên xử lý', { exact: true }).first()).toBeVisible({
    timeout: 5000
  })
  await expect(page.getByText('ESI 1', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(patientName, { exact: true })).toBeVisible()
})

test('admin management, audit and mobile dashboard', async ({ page }) => {
  test.setTimeout(120000)
  await login(page, 'admin')
  await page.goto('/admin/nguoi-dung')
  await page.getByRole('button', { name: 'Hiển thị dạng danh sách', exact: true }).click()
  await expect(page.locator('table').getByText('nurse@triageflow.local', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Họ và tên', { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: /Bác sĩ.*Xem danh sách/ }).click()
  await expect(page).toHaveURL(/nguoi-dung\/bac-si$/)
  const filterBefore = await page.getByRole('button', { name: /^Bộ lọc:/ }).boundingBox()

  await page.getByRole('button', { name: /^Bộ lọc:/ }).click()
  await page.getByRole('menuitemradio', { name: 'Tạm khóa', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('Không có nhân sự phù hợp.', { exact: true })).toBeVisible()
  expect((await page.getByRole('button', { name: /^Bộ lọc:/ }).boundingBox())!.width).toBe(filterBefore!.width)
  await page.getByRole('button', { name: /^Bộ lọc:/ }).click()
  await page.getByRole('menuitemradio', { name: 'Tất cả', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Thêm bác sĩ', exact: true }).click()
  await expect(page).toHaveURL(/them-moi\?profession=doctor$/)
  await expect(page.getByRole('heading', { name: 'Thêm nhân sự', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo nhân sự', exact: true }).click()
  await expect(page.getByText('Vui lòng kiểm tra các trường được đánh dấu.', { exact: true })).toBeVisible()
  const email = `e2e-${Date.now()}@triageflow.local`

  await page.locator('#full_name').fill('Playwright Nhân sự')
  await page.locator('#date_of_birth').fill('1990-03-10')
  await page.locator('#email').fill(email)
  await page.locator('#job_title').fill('Kỹ thuật viên xét nghiệm')
  await page.locator('#start_date').fill('2020-01-01')
  await page.locator('#specialty').fill('Cấp cứu')
  await page.getByRole('option', { name: 'Cấp cứu', exact: true }).click()
  await page.locator('#professional_role').click()
  await page.getByRole('option', { name: 'Kỹ thuật viên', exact: true }).click()
  await expect(page.locator('#specialty')).toHaveValue('')
  await page.locator('#specialty').fill('Xét nghiệm')
  await page.getByRole('option', { name: 'Xét nghiệm', exact: true }).click()
  await page.locator('#department').fill('Xét nghiệm')
  await page.getByRole('option', { name: 'Xét nghiệm', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  await page.screenshot({ path: 'test-results/staff-create-mobile.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/staff-create-desktop.png', fullPage: true })
  await page.getByRole('button', { name: 'Tạo nhân sự', exact: true }).click()
  await expect(page).toHaveURL(/admin\/nguoi-dung$/, { timeout: 30000 })
  await page.getByLabel('Tìm nhân sự', { exact: true }).fill(email)
  await expect(page.locator('table').getByText(email, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Xem hồ sơ Playwright Nhân sự', exact: true }).click()
  await expect(page).toHaveURL(/ho-so\/[0-9a-f-]+$/)
  await expect(page.locator('#full_name')).toHaveValue('Playwright Nhân sự')
  await expect(page.locator('#specialty')).toHaveValue('Xét nghiệm')
  await page.locator('#phone').fill('0901234567')
  await page.getByRole('button', { name: 'Lưu nhân sự', exact: true }).click()
  await expect(page).toHaveURL(/admin\/nguoi-dung$/, { timeout: 30000 })
  await page.getByLabel('Tìm nhân sự', { exact: true }).fill('0901234567')
  await expect(page.locator('table').getByText(email, { exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/staff-directory.png', fullPage: true })
  await page.goto('/admin/nhat-ky')
  await expect(page.getByRole('cell', { name: 'Tạo tài khoản nhân sự', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin')
  await expect(page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
})
