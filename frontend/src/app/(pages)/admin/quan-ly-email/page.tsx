import { redirect } from 'next/navigation'

import { roleUser } from '@/lib/session'
import { EmailManagement } from '@/features/ed/email-management'

export default async function Page() {
  const user = await roleUser('admin')

  if (!user.permissions.includes('email.manage')) redirect('/admin?reason=forbidden')

  return <EmailManagement />
}
