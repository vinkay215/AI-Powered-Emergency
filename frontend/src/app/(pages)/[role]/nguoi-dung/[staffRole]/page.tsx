import { notFound, redirect } from 'next/navigation'

import { StaffPanel } from '@/features/ed/staff'
import { staffGroups } from '@/features/ed/staff-groups'
import { roleUser } from '@/lib/session'
import type { Role } from '@/lib/session'

export default async function StaffRolePage({ params }: { params: Promise<{ role: string; staffRole: string }> }) {
  const { role, staffRole } = await params

  if (!['admin', 'manager'].includes(role)) notFound()
  const user = await roleUser(role as Role)

  if (!user.permissions.includes('users.read')) redirect(`/${user.role}`)
  const group = staffGroups.find(item => item.slug === staffRole)

  if (!group) notFound()

  return <StaffPanel key={staffRole} canWrite={role === 'admin' && user.permissions.includes('users.write')} staffRole={group.role} />
}
