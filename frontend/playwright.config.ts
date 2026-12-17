import path from 'node:path'

import { defineConfig } from '@playwright/test'

const db = path.resolve('..', 'data', `triageflow-e2e-${Date.now()}.db`).replaceAll('\\', '/')

export default defineConfig({
  testDir: './e2e',
  testIgnore: '**/runtime/**',
  timeout: 60000,
  workers: 1,
  use: {
    baseURL: 'http://localhost:3011',
    channel: process.platform === 'win32' ? 'chrome' : undefined,
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: [
    {
      command: process.platform === 'win32' ? '.venv\\Scripts\\python.exe -m app.serve_test' : 'python -m app.serve_test',
      cwd: '../backend',
      url: 'http://127.0.0.1:8011/health',
      timeout: 90000,
      reuseExistingServer: false,
      env: {
        DATABASE_URL: process.env.E2E_DATABASE_URL || `sqlite:///${db}`,
        ENVIRONMENT: 'test',
        SEED_DEMO: 'true',
        CORS_ORIGINS: 'http://localhost:3011'
      }
    },
    {
      command: process.env.PLAYWRIGHT_SKIP_BUILD === '1' ? 'node scripts/start-production.mjs' : 'npm run build && node scripts/start-production.mjs',
      url: 'http://localhost:3011',
      timeout: 180000,
      reuseExistingServer: false,
      env: {
        BACKEND_API_URL: 'http://127.0.0.1:8011',
        APP_ORIGIN: 'http://localhost:3011',
        PORT: '3011',
        E2E_FRONTEND_MODE: 'development',
        NEXT_PUBLIC_REALTIME_URL: 'ws://localhost:8011/api/v1/realtime'
      }
    }
  ]
})
