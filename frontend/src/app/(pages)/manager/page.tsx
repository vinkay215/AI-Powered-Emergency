import { redirect } from 'next/navigation'

import { Workspace } from '@/features/ed/workspace'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('manager')

  if (user.role === 'manager') redirect('/manager/giam-sat-nhan-su')

  return <Workspace role='manager' view='dashboard' user={user} />
}
