import { cpSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))

if (existsSync(join(root, '.env.local'))) {
  process.loadEnvFile(join(root, '.env.local'))
}

const buildDirectory = process.env.E2E_FRONTEND_MODE === 'development'
  ? '.next-runtime-tests'
  : process.env.E2E_FRONTEND_MODE === 'verification' ? '.next-verification' : '.next'

const standalone = join(root, buildDirectory, 'standalone')

if (!existsSync(join(standalone, 'server.js'))) {
  throw new Error('Run pnpm build before pnpm start')
}

cpSync(join(root, buildDirectory, 'static'), join(standalone, buildDirectory, 'static'), { recursive: true })
cpSync(join(root, 'public'), join(standalone, 'public'), { recursive: true })
process.env.HOSTNAME ??= '127.0.0.1'
process.env.PORT ??= '3000'
await import(pathToFileURL(join(standalone, 'server.js')).href)
