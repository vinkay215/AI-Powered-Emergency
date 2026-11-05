import type { ReactNode } from 'react'

import { redirect } from 'next/navigation'

import { Shell } from '@/features/ed/shell'
import { sessionUser } from '@/lib/session'

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const user = await sessionUser()

  if (user.must_change_password) redirect('/doi-mat-khau')

  return <Shell user={user}>{children}</Shell>
}
