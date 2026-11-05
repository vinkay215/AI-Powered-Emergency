import Login from '@/features/ed/login'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reason?: string }> }) {
  const { reason } = await searchParams

  return <Login accountLocked={reason === 'locked'} />
}
