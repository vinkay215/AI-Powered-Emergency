import { Workspace } from '@/features/ed/workspace'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('nurse')

  return <Workspace role='nurse' view='dashboard' user={user} />
}
