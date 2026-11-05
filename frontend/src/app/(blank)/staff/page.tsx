import { redirect } from 'next/navigation'

import { sessionUser } from '@/lib/session'
import { StaffHome } from '@/features/ed/staff-home'

export default async function StaffPage() {
  const user = await sessionUser()

  if (user.must_change_password) redirect('/doi-mat-khau')

  if (user.role !== 'staff') redirect(`/${user.role}`)

  return <StaffHome name={user.full_name} email={user.email} />
}
