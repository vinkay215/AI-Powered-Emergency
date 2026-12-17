import { notFound, redirect } from 'next/navigation'

import { StaffForm } from '@/features/ed/staff-form'
import { roleUser } from '@/lib/session'
import type { Role } from '@/lib/session'

export default async function StaffProfilePage({ params }: { params: Promise<{ role: string; userId: string }> }) {
  const { role, userId } = await params

  if (!['admin', 'manager'].includes(role) || !/^[0-9a-f-]{36}$/i.test(userId)) notFound()
  const user = await roleUser(role as Role)

  if (!user.permissions.includes('users.read')) redirect(`/${user.role}`)

  return <StaffForm basePath={`/${role}/nguoi-dung`} userId={userId} canWrite={role === 'admin' && user.permissions.includes('users.write')} />
}
