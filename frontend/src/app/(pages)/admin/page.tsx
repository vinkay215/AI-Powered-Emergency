import { Workspace } from '@/features/ed/workspace'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('admin')

  return <Workspace role='admin' view='dashboard' user={user} />
}
