import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  allowedDevOrigins: ['*.trycloudflare.com'],

  // Isolate automated verification from an already-running local dev server.
  distDir:
    process.env.E2E_FRONTEND_MODE === 'development'
      ? '.next-runtime-tests'
      : process.env.E2E_FRONTEND_MODE === 'verification'
        ? '.next-verification'
        : '.next',
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" }
      ]
    }
  ],
  redirects: async () => [
    { source: '/login', destination: '/dang-nhap', permanent: false },
    { source: '/triage', destination: '/nurse', permanent: false },
    { source: '/pages/auth/login', destination: '/dang-nhap', permanent: false }
  ]
}

export default nextConfig
