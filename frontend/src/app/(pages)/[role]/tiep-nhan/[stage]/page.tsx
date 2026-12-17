import { notFound, redirect } from 'next/navigation'

import { IntakeWorklist } from '@/features/ed/intake-worklist'
import { intakeStages } from '@/features/ed/intake-stages'
import { Workspace } from '@/features/ed/workspace'
import type { Role } from '@/lib/session'
import { roleUser } from '@/lib/session'

export default async function IntakeStagePage({ params }: { params: Promise<{ role: string; stage: string }> }) {
  const { role: requested, stage } = await params

  if (!['admin', 'nurse', 'doctor', 'manager'].includes(requested)) notFound()

  const role = requested as Role
  const user = await roleUser(role)

  if (!user.permissions.includes('intake') && user.role !== 'admin') redirect(`/${role}`)

  if (stage === 'moi') {
    if (!user.permissions.includes('intake')) redirect(`/${role}/tiep-nhan`)

    return <Workspace role={role} view='intake' user={user} />
  }

  const selected = intakeStages.find(item => item.slug === stage)

  if (!selected) notFound()

  return <IntakeWorklist role={role} stage={selected} canCreate={user.permissions.includes('intake')} />
}
