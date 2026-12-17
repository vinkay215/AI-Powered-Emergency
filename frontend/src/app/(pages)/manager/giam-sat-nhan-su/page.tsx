import { ManagerStaffMonitoring } from '@/features/ed/manager-staff-monitoring'
import { managerOnlyUser } from '@/lib/session'

export default async function Page() {
  await managerOnlyUser()

  return <ManagerStaffMonitoring />
}
