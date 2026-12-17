import { ManagerPatientRecords } from '@/features/ed/manager-patient-records'
import { managerOnlyUser } from '@/lib/session'

export default async function Page() {
  await managerOnlyUser()

  return <ManagerPatientRecords />
}
