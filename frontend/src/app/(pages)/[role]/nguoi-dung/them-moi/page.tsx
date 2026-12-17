import { notFound, redirect } from 'next/navigation'

import { StaffForm } from '@/features/ed/staff-form'
import { roleUser } from '@/lib/session'
import type { Role } from '@/lib/session'

export default async function NewStaffPage({ params, searchParams }: { params: Promise<{ role: string }>; searchParams: Promise<{ profession?: string }> }) {
  const { role } = await params

  if (!['admin', 'manager'].includes(role)) notFound()
  const user = await roleUser(role as Role)

  if (role !== 'admin' || !user.permissions.includes('users.write')) redirect(`/${role}/nguoi-dung`)
  const { profession } = await searchParams

  return <StaffForm basePath={`/${role}/nguoi-dung`} initialProfession={profession} />
}
