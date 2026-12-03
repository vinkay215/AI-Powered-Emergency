import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const origin = 'http://localhost:3011'

test.use({ hasTouch: true })

async function login(page: Page, role: 'admin' | 'nurse' = 'admin') {
  await page.goto('/dang-nhap')
  await page.getByLabel('Email', { exact: true }).fill(`${role}@triageflow.local`)
  await page
    .getByLabel('Mật khẩu', { exact: true })
    .fill(role === 'admin' ? 'Admin123!demo' : 'Nurse123!demo')
  await page.getByRole('button', { name: 'Vào workspace' }).click()
  await expect(page).toHaveURL(new RegExp(`/${role}$`))
}

async function createVisit(page: Page, name: string) {
  const reception = await page.request.post('/api/backend/api/v1/emergency-receptions', {
    headers: { Origin: origin },
    data: {
      patient: { full_name: name, age: 46, gender: 'F' },
      chief_complaint: 'Đau ngực và khó thở',
      transport_mode: 'walk-in'
    }
  })

  expect(reception.status()).toBe(201)

  return (await reception.json()).visit as { id: string; visit_code: string }
}

async function addAssessmentAndPrediction(page: Page, visitId: string) {
  const assessment = await page.request.post(`/api/backend/api/v1/visits/${visitId}/triage-assessments`, {
    headers: { Origin: origin },
    data: {
      chief_complaint: 'Đau ngực và khó thở',
      consciousness_level: 'alert',
      vital_signs: [
        {
          heart_rate: 112,
          respiratory_rate: 24,
          systolic_bp: 108,
          diastolic_bp: 70,
          spo2: 94,
          temperature: 37.2,
          pain_score: 7
        }
      ]
    }
  })

  expect(assessment.status()).toBe(201)

  const prediction = await page.request.post(
    `/api/backend/api/v1/triage-assessments/${(await assessment.json()).id}/esi-prediction`,
    { headers: { Origin: origin } }
  )

  expect(prediction.status()).toBe(201)
}

test('all Sprint 5 clinical screens remain usable on desktop, tablet and touch mobile', async ({ page }) => {
  test.setTimeout(180000)
  await login(page)
  const visit = await createVisit(page, `Responsive ${Date.now()}`)

  await addAssessmentAndPrediction(page, visit.id)

  const screens = [
    { path: '/admin/tiep-nhan/moi', marker: () => page.getByRole('heading', { name: 'Tiếp nhận mới' }) },
    {
      path: `/admin/luot-cap-cuu/${visit.visit_code}`,
      marker: () => page.getByRole('heading', { name: 'Kết quả AI & giải thích' })
    },
    { path: '/admin/hang-doi', marker: () => page.getByText('Hàng đợi ED', { exact: true }) },
    { path: '/admin/giuong', marker: () => page.getByText('Sơ đồ giường Khoa Cấp cứu', { exact: true }) },
    { path: '/admin', marker: () => page.getByText('Đang trong ED', { exact: true }) },
    { path: '/admin/nhat-ky', marker: () => page.getByText('Nhật ký thay đổi', { exact: true }) },
    { path: '/admin/mo-hinh-ai', marker: () => page.getByText('AI hỗ trợ phân loại', { exact: true }) }
  ]

  const viewports = [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'tablet', width: 834, height: 1112 },
    { name: 'mobile', width: 390, height: 844 }
  ]

  let theme: { fontFamily: string; color: string; backgroundColor: string } | undefined

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)

    for (const screen of screens) {
      await page.goto(screen.path)
      await expect(screen.marker()).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${screen.path} overflowed at ${viewport.name}`
      ).toBeTruthy()
    }

    await page.goto('/admin')
    await expect(page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true })).toBeVisible()
    await page.route(
      '**/api/backend/api/v1/dashboard/metrics',
      async route => {
        await new Promise(resolve => setTimeout(resolve, 350))
        await route.continue()
      },
      { times: 1 }
    )
    await page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true }).tap()
    await expect(page.getByRole('status').filter({ hasText: 'Đang tải dữ liệu…' })).toBeVisible()
    await expect(page.getByText('Đang trong ED', { exact: true })).toBeVisible()

    const currentTheme = await page.evaluate(() => {
      const style = getComputedStyle(document.body)

      return { fontFamily: style.fontFamily, color: style.color, backgroundColor: style.backgroundColor }
    })

    theme ??= currentTheme
    expect(currentTheme).toEqual(theme)

    await page.goto('/admin/tiep-nhan/moi')
    await page.locator('#full_name').tap()
    await page.locator('#full_name').fill('Kiểm thử cảm ứng')
    await expect(page.locator('#full_name')).toHaveValue('Kiểm thử cảm ứng')
    await page.screenshot({ path: `test-results/sprint5-${viewport.name}.png`, fullPage: true })
  }
})

test('triage feedback covers validation, loading, success, AI timeout and persisted data', async ({ page }) => {
  await login(page)
  const visit = await createVisit(page, `Feedback ${Date.now()}`)

  await page.goto(`/admin/luot-cap-cuu/${visit.visit_code}`)
  await page.locator('#heart_rate').fill('999')
  await expect(page.getByText('Giá trị phải từ 0 đến 350.', { exact: true })).toBeVisible()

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
  await page.route(
    '**/api/backend/api/v1/visits/*/triage-assessments',
    async route => {
      await new Promise(resolve => setTimeout(resolve, 350))
      await route.continue()
    },
    { times: 1 }
  )
  await page.getByRole('button', { name: 'Lưu assessment và sinh hiệu' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đang xử lý…' })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu thay đổi.' })).toBeVisible()

  await page.route(
    '**/api/backend/api/v1/triage-assessments/*/esi-prediction',
    route => route.fulfill({ status: 504, contentType: 'application/json', body: JSON.stringify({ detail: 'AI_TIMEOUT' }) }),
    { times: 1 }
  )
  await page.getByRole('button', { name: 'Yêu cầu gợi ý ESI AI' }).click()
  await expect(page.getByText('AI xử lý quá thời gian cho phép.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Yêu cầu gợi ý ESI AI' })).toBeEnabled()

  const persisted = await page.request.get(`/api/backend/api/v1/visits/by-code/${visit.visit_code}`)

  expect(persisted.status()).toBe(200)
  expect((await persisted.json()).assessments[0].vital_signs[0].heart_rate).toBe(112)
  await page.reload()
  await expect(page.getByRole('cell', { name: '112', exact: true })).toBeVisible()
  await expect(page.getByText('Chưa có kết quả dự đoán AI cho lượt này.', { exact: false })).toBeVisible()
})

test('bed conflict is explained and stale availability is refreshed before retry', async ({ page }) => {
  await login(page)
  const first = await createVisit(page, `Bed first ${Date.now()}`)
  const second = await createVisit(page, `Bed second ${Date.now()}`)

  await page.goto(`/admin/luot-cap-cuu/${first.visit_code}`)
  const select = page.getByLabel('Giường/phòng trống', { exact: true })
  const bedOption = select.locator('option').nth(1)
  const bedId = await bedOption.getAttribute('value')

  expect(bedId).toBeTruthy()
  await select.selectOption(bedId!)
  await page.route(
    '**/api/backend/api/v1/beds/*/assignments',
    async route => {
      const competing = await page.request.post(`/api/backend/api/v1/beds/${bedId}/assignments`, {
        headers: { Origin: origin },
        data: { visit_id: second.id }
      })

      expect(competing.status()).toBe(201)
      await route.continue()
    },
    { times: 1 }
  )
  await page.getByRole('button', { name: 'Gán giường', exact: true }).click()
  await expect(page.getByText('Giường/phòng này không còn trống.', { exact: false })).toBeVisible()
  await expect(select.locator(`option[value="${bedId}"]`)).toHaveCount(0)
})

test('admin AI operations view shows degradation details and recovery', async ({ page }) => {
  await login(page)
  let degraded = true

  await page.route('**/api/backend/api/v1/dashboard/metrics', async route => {
    const response = await route.fetch()
    const body = await response.json()

    body.ai.status = degraded ? 'degraded' : 'ok'
    body.ai.load_error = degraded ? 'AI_TIMEOUT' : null
    await route.fulfill({ response, json: body })
  })
  await page.goto('/admin/mo-hinh-ai')
  await expect(page.getByText('Suy giảm', { exact: true })).toBeVisible()
  await expect(page.getByText('Lỗi AI gần nhất: AI_TIMEOUT.', { exact: false })).toBeVisible()
  await expect(page.getByText('Phiên bản mô hình', { exact: true })).toBeVisible()

  degraded = false
  await page.getByRole('button', { name: 'Làm mới dữ liệu', exact: true }).click()
  await expect(page.getByText('Sẵn sàng', { exact: true })).toBeVisible()
  await expect(page.getByText('Lỗi AI gần nhất:', { exact: false })).toHaveCount(0)
})

test('expired browser session is returned to login', async ({ page, context }) => {
  await login(page)
  await context.clearCookies()
  await context.addCookies([
    {
      name: 'triage_session',
      value: 'expired-or-invalid-session',
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax'
    }
  ])
  await page.goto('/admin').catch(() => undefined)
  await expect(page).toHaveURL(/dang-nhap$/)
})
