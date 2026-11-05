import { Workspace } from '@/features/ed/workspace'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('doctor')

  return <Workspace role='doctor' view='dashboard' user={user} />
}
