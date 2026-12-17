import { StaffPanel } from '@/features/ed/staff'
import { roleUser } from '@/lib/session'

export default async function Page() {
  const user = await roleUser('admin')

  return <StaffPanel canWrite={user.permissions.includes('users.write')} canManageEmail={user.permissions.includes('email.manage')} />
}
