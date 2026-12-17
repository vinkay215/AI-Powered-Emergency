import { notFound, redirect } from 'next/navigation'

import { Workspace } from '@/features/ed/workspace'
import { StaffPanel } from '@/features/ed/staff'
import { IntakeWorklist } from '@/features/ed/intake-worklist'
import type { View } from '@/features/ed/types'
import type { Role } from '@/lib/session'
import { roleUser } from '@/lib/session'

const views: Record<string, View> = {
  'bang-dieu-khien': 'dashboard', 'benh-nhan': 'patients', 'ca-benh': 'patients', 'hang-doi': 'queue',
  'giuong': 'beds', 'ho-tro-ai': 'ai', 'mo-hinh-ai': 'ai',
  'nguoi-dung': 'users', 'nhat-ky': 'audit', 'canh-bao': 'alerts', 'vai-tro': 'roles',
  'hieu-suat': 'dashboard', 'giam-sat': 'dashboard', 'tai-nguyen': 'beds', 'cai-dat': 'roles'
}

export default async function WorkspacePage({
  params,
  searchParams
}: {
  params: Promise<{ role: string; section?: string[] }>
  searchParams: Promise<{ reason?: string }>
}) {
  const { role: requested, section = [] } = await params
  const { reason } = await searchParams

  if (!['admin', 'nurse', 'doctor', 'manager'].includes(requested)) notFound()

  const role = requested as Role
  const user = await roleUser(role)

  if (section[0] === 'tiep-nhan' && section.length === 1) {
    if (!user.permissions.includes('intake') && user.role !== 'admin') redirect(`/${role}?reason=forbidden`)

    return <IntakeWorklist role={role} canCreate={user.permissions.includes('intake')} />
  }

  const detail = ['luot-cap-cuu', 'phan-loai'].includes(section[0])

  if (detail && section.length === 1) {
    redirect(`/${role}/${section[0] === 'phan-loai' ? 'hang-doi' : 'benh-nhan'}`)
  }

  const view = detail ? 'detail' : views[section[0] ?? 'bang-dieu-khien']

  if (!view || (detail && (section.length !== 2 || !section[1])) || (!detail && section.length > 1)) notFound()
  if (view === 'ai' && user.role !== 'admin') redirect(`/${role}?reason=forbidden`)

  if (view === 'beds' && user.role !== 'admin' && user.role !== 'doctor' && !user.permissions.includes('bed.assign')) {
    redirect(`/${role}?reason=forbidden`)
  }

  if (['users', 'audit', 'roles'].includes(view) && !['admin', 'manager'].includes(user.role)) {
    redirect(`/${role}?reason=forbidden`)
  }

  if (view === 'users') return <StaffPanel canWrite={role === 'admin' && user.permissions.includes('users.write')} />

  return (
    <Workspace
      role={role}
      view={view}
      user={user}
      initialCode={detail ? section[1] : undefined}
      accessNotice={reason === 'forbidden' ? 'Bạn không có quyền truy cập chức năng vừa yêu cầu.' : undefined}
    />
  )
}
