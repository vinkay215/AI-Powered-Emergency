import { redirect } from 'next/navigation'

import { roleUser } from '@/lib/session'

export default async function Page() {
  await roleUser('doctor')

  redirect('/doctor')
}
