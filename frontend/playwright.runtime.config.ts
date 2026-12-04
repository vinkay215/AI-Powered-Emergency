import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e/runtime',
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3021',
    channel: process.platform === 'win32' ? 'chrome' : undefined,
    trace: 'retain-on-failure'
  },
  webServer: {
    command: 'pnpm exec next dev --port 3021',
    url: 'http://localhost:3021',
    timeout: 90000,
    reuseExistingServer: false,
    env: {
      E2E_FRONTEND_MODE: 'development',
      BACKEND_API_URL: 'http://127.0.0.1:65534',
      APP_ORIGIN: 'http://localhost:3021'
    }
  }
})
