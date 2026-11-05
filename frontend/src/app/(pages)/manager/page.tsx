import { Workspace } from '@/features/ed/workspace'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('manager')

  return <Workspace role='manager' view='dashboard' user={user} />
}
