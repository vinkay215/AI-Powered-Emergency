import { redirect } from 'next/navigation'

import ChangePassword from '@/features/ed/change-password'
import { sessionUser } from '@/lib/session'

export default async function ChangePasswordPage() {
  const user = await sessionUser()

  if (!user.must_change_password) redirect(`/${user.role}`)

  return <ChangePassword />
}
