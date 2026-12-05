import { IntakeWorklist } from '@/features/ed/intake-worklist'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('nurse')

  return <IntakeWorklist role='nurse' canCreate={user.permissions.includes('intake')} />
}
