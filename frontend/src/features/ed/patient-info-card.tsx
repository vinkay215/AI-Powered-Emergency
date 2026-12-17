'use client'

import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { Activity, ClipboardCheck, Clock3, History, PencilLine, Phone, UserRound, UsersRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { toast } from 'sonner'

import { AppSelect } from '@/components/ui/app-select'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'
import { getStatusLabel, useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { Detail } from './types'
import { dateTime, relativeDateTime } from './types'
import { Panel } from './ui'

type Contact = { name: string; phone: string | null; relationship_type: string }
type PatientProfile = {
  id: string
  patient_code: string
  full_name: string
  age: number
  gender: string
  date_of_birth: string | null
  phone: string | null
  address: string | null
  identity_unknown: boolean
  contacts: Contact[]
}
type ContactIdentity = { name: string; relationship_type: string; national_id: string }
type EditHistory = { id: string; user_name: string; user_role: string | null; changes: Record<string, { before: string | number | boolean | null; after: string | number | boolean | null }>; created_at: string }
type PatientResult = { patientId: string; data: PatientProfile | null; error: boolean }

const PERSON_NAME_REGEX = /^\p{L}+(?:\s+\p{L}+)*$/u

function todayLocalIsoDate() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')

  return `${y}-${m}-${d}`
}

function InfoRow({ icon: Icon, label, children, className }: { icon: LucideIcon; label: string; children: ReactNode; className?: string }) {
  return (
    <div className='flex items-start gap-2.5'>
      <Icon className='mt-0.5 size-4 shrink-0 text-foreground' aria-hidden='true' />
      <div className='flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 leading-relaxed'>
        <dt className='shrink-0 font-medium text-foreground'>{label}:</dt>
        <dd className={cn('min-w-0 break-words text-muted-foreground [overflow-wrap:anywhere]', className)}>{children}</dd>
      </div>
    </div>
  )
}

export function PatientInfoCard({ detail, permissions, refresh }: { detail: Detail; permissions: string[]; refresh: () => Promise<void> }) {
  const locale = useLocale()
  const en = locale === 'en'
  const [result, setResult] = useState<PatientResult | null>(null)
  const [contactIdentities, setContactIdentities] = useState<ContactIdentity[]>([])
  const [revision, setRevision] = useState(0)
  const [editOpen, setEditOpen] = useState(false)
  const [editBusy, setEditBusy] = useState(false)
  const [editError, setEditError] = useState('')
  const [editIdentityUnknown, setEditIdentityUnknown] = useState(false)
  const [editFullName, setEditFullName] = useState('')
  const [editAge, setEditAge] = useState('')
  const [editGender, setEditGender] = useState('unknown')
  const [editDob, setEditDob] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [history, setHistory] = useState<EditHistory[] | null>(null)
  const [historyBusy, setHistoryBusy] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const patientId = detail.patient_id
  const canEdit = permissions.includes('intake')
  const canReadIdentity = permissions.includes('patient.documents.read')

  useEffect(() => {
    let active = true

    api<PatientProfile>(`/api/v1/patients/${encodeURIComponent(patientId)}`).then(data => {
      if (active) setResult({ patientId, data, error: false })
    }).catch(() => {
      if (active) setResult({ patientId, data: null, error: true })
    })

    return () => { active = false }
  }, [patientId, revision])

  useEffect(() => {
    if (!canReadIdentity) return
    let active = true

    api<{ contacts: ContactIdentity[] }>(`/api/v1/patients/${encodeURIComponent(patientId)}/contact-identities`).then(data => {
      if (active) setContactIdentities(data.contacts)
    }).catch(() => {
      if (active) setContactIdentities([])
    })

    return () => { active = false }
  }, [patientId, revision, canReadIdentity])

  const loaded = result?.patientId === patientId
  const profile = loaded ? result.data : null
  const contacts = profile?.contacts ?? []
  const failed = loaded && result.error
  const missingText = en ? 'Not updated' : 'Chưa cập nhật'

  function openEditor() {
    if (!profile) return
    setEditIdentityUnknown(profile.identity_unknown)
    setEditFullName(profile.identity_unknown ? '' : (profile.full_name ?? ''))
    setEditAge(profile.age != null ? String(profile.age) : '')
    setEditGender(profile.gender || 'unknown')
    setEditDob(profile.date_of_birth ?? '')
    setEditPhone(profile.phone ?? '')
    setEditAddress(profile.address ?? '')
    setEditError('')
    setEditOpen(true)
  }

  const todayIso = todayLocalIsoDate()

  async function savePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile) return
    setEditError('')

    const normalizedName = editFullName.normalize('NFC').trim().replace(/\s+/g, ' ')

    if (!editIdentityUnknown) {
      if (normalizedName.length < 2 || !PERSON_NAME_REGEX.test(normalizedName)) {
        setEditError(en
          ? 'Full name must contain letters and spaces only (no numbers or special characters).'
          : 'Họ và tên chỉ được chứa chữ cái và khoảng trắng, không được chứa số hoặc ký tự đặc biệt.')

        return
      }

      if (!editDob) {
        setEditError(en ? 'Please enter date of birth.' : 'Vui lòng nhập ngày sinh bệnh nhân.')

        return
      }

      if (editDob > todayLocalIsoDate()) {
        setEditError(en ? 'Date of birth cannot be in the future.' : 'Ngày sinh không được vượt quá ngày hiện tại.')

        return
      }
    }

    setEditBusy(true)

    const payload = editIdentityUnknown
      ? { identity_unknown: true, age: Number(editAge) }
      : {
          identity_unknown: false,
          full_name: normalizedName,
          age: Number(editAge),
          gender: editGender,
          date_of_birth: editDob || null,
          phone: editPhone.trim() || null,
          address: editAddress.trim() || null
        }

    try {
      const updated = await api<PatientProfile>(`/api/v1/patients/${encodeURIComponent(patientId)}`, { method: 'PUT', body: JSON.stringify(payload) })

      setResult({ patientId, data: updated, error: false })
      setEditOpen(false)
      setRevision(value => value + 1)
      setHistory(null)
      await refresh()
      toast.success(en ? 'Patient record updated' : 'Đã cập nhật hồ sơ bệnh nhân')
    } catch (error) {
      setEditError(error instanceof Error ? error.message : (en ? 'Unable to update patient record.' : 'Không thể cập nhật hồ sơ bệnh nhân.'))
    } finally {
      setEditBusy(false)
    }
  }

  async function toggleHistory() {
    const next = !historyOpen

    setHistoryOpen(next)
    if (!next || history !== null) return
    setHistoryBusy(true)
    setHistoryError('')

    try {
      const entries = await api<EditHistory[]>(`/api/v1/patients/${encodeURIComponent(patientId)}/edit-history`)

      setHistory(entries)
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : (en ? 'Unable to load edit history.' : 'Không tải được lịch sử chỉnh sửa.'))
    } finally {
      setHistoryBusy(false)
    }
  }

  return (
    <Panel className='self-start' contentClassName='space-y-4 p-4 sm:p-4'>
      <section aria-labelledby='patient-information-heading'>
        <div className='mb-2.5 flex items-center justify-between gap-2'>
          <h2 id='patient-information-heading' className='text-[11px] font-medium tracking-wider text-muted-foreground uppercase'>
            {en ? 'Patient Information' : 'Thông tin bệnh nhân'}
          </h2>
          {canEdit && <Button type='button' variant='outline' size='sm' className='h-7 px-2 text-xs' disabled={!profile} onClick={openEditor}><PencilLine className='mr-1.5 size-3.5' />{en ? 'Edit' : 'Chỉnh sửa'}</Button>}
        </div>
        <dl className='space-y-2.5 text-sm'>
          <InfoRow icon={UserRound} label={en ? 'Full name' : 'Họ tên'} className='font-semibold text-primary'>{profile?.full_name ?? detail.patient_name}</InfoRow>
          {profile?.identity_unknown && <InfoRow icon={Activity} label={en ? 'Identity' : 'Định danh'} className='font-medium text-amber-700 dark:text-amber-300'>{en ? 'Unknown patient' : 'Bệnh nhân chưa xác định danh tính'}</InfoRow>}
          <InfoRow icon={ClipboardCheck} label={en ? 'Patient ID' : 'Mã BN'}>{detail.patient_code || missingText}</InfoRow>
          {profile && <InfoRow icon={Activity} label={en ? 'Age / gender' : 'Tuổi / giới tính'}>{profile.age} · {profile.gender === 'M' ? (en ? 'Male' : 'Nam') : profile.gender === 'F' ? (en ? 'Female' : 'Nữ') : profile.gender === 'other' ? (en ? 'Other' : 'Khác') : (en ? 'Unknown' : 'Chưa rõ')}</InfoRow>}
          {profile?.phone && <InfoRow icon={Phone} label={en ? 'Phone' : 'Điện thoại'}>{profile.phone}</InfoRow>}
          <InfoRow icon={Activity} label={en ? 'Status' : 'Trạng thái'} className={cn('font-medium', {
            'text-sky-700 dark:text-sky-300': detail.status === 'intake',
            'text-amber-700 dark:text-amber-300': detail.status === 'awaiting_review',
            'text-emerald-700 dark:text-emerald-300': detail.status === 'in_treatment'
          })}>{getStatusLabel(detail.status, locale)}</InfoRow>
          <InfoRow icon={Clock3} label={en ? 'Arrived' : 'Đến lúc'}>
            <time dateTime={detail.arrival_at} title={dateTime(detail.arrival_at, locale)}>{relativeDateTime(detail.arrival_at, locale)}</time>
          </InfoRow>
        </dl>
      </section>
      <section aria-labelledby='patient-contact-heading'>
        <h2 id='patient-contact-heading' className='mb-2.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase'>
          {en ? 'Emergency Contact' : 'Liên hệ người thân'}
        </h2>
        {!loaded && <p role='status' className='text-xs text-muted-foreground'>{en ? 'Loading contact details…' : 'Đang tải thông tin liên hệ…'}</p>}
        {failed && (
          <div role='alert' className='text-xs text-muted-foreground'>
            <p>{en ? 'Unable to load contact details.' : 'Chưa tải được thông tin liên hệ.'}</p>
            <Button variant='ghost' size='sm' className='mt-1 h-7 px-0 text-xs text-primary' onClick={() => setRevision(value => value + 1)}>
              {en ? 'Retry' : 'Thử lại'}
            </Button>
          </div>
        )}
        {loaded && !failed && (contacts.length ? (
          <div className='space-y-4'>
            {contacts.map((contact, index) => (
              <dl key={`${contact.name}-${index}`} className='space-y-2 text-sm'>
                <InfoRow icon={UserRound} label={en ? 'Name' : 'Họ tên'} className='font-medium text-foreground'>{contact.name || missingText}</InfoRow>
                <InfoRow icon={UsersRound} label={en ? 'Relationship' : 'Quan hệ'}>{contact.relationship_type || missingText}</InfoRow>
                <InfoRow icon={Phone} label={en ? 'Phone' : 'Điện thoại'}>
                  {contact.phone ? <a href={`tel:${contact.phone.replace(/[^+0-9]/g, '')}`} className='font-medium text-primary underline-offset-4 hover:underline'>{contact.phone}</a> : missingText}
                </InfoRow>
                {canReadIdentity && contactIdentities.find(item => item.name === contact.name && item.relationship_type === contact.relationship_type)?.national_id && (
                  <InfoRow icon={ClipboardCheck} label={en ? 'Guardian ID' : 'CCCD người giám hộ'}>
                    {`••••••••${contactIdentities.find(item => item.name === contact.name && item.relationship_type === contact.relationship_type)?.national_id.slice(-4)}`}
                  </InfoRow>
                )}
              </dl>
            ))}
          </div>
        ) : <p className='text-xs leading-relaxed text-muted-foreground'>{en ? 'No emergency contact recorded.' : 'Chưa có thông tin liên hệ người thân.'}</p>)}
      </section>
      <Button type='button' variant='ghost' size='sm' className='w-full justify-start px-0 text-xs text-muted-foreground' onClick={() => void toggleHistory()}>
        <History className='mr-2 size-4' />{historyOpen ? (en ? 'Hide edit history' : 'Ẩn lịch sử chỉnh sửa') : (en ? 'Patient edit history' : 'Lịch sử chỉnh sửa bệnh nhân')}
      </Button>
      {historyOpen && (
        <section className='space-y-3 border-t pt-3' aria-label={en ? 'Patient edit history' : 'Lịch sử chỉnh sửa bệnh nhân'}>
          {historyBusy && <p role='status' className='text-xs text-muted-foreground'>{en ? 'Loading history…' : 'Đang tải lịch sử…'}</p>}
          {historyError && <p role='alert' className='text-xs text-destructive'>{historyError}</p>}
          {history && history.length === 0 && <p className='text-xs text-muted-foreground'>{en ? 'No edits recorded.' : 'Chưa có lịch sử chỉnh sửa.'}</p>}
          {history?.map(item => (
            <article key={item.id} className='space-y-1.5 rounded-md bg-muted/40 p-2.5 text-xs'>
              <p className='font-semibold text-foreground'>{item.user_name} <span className='font-normal text-muted-foreground'>· {item.user_role === 'nurse' ? (en ? 'Nurse' : 'Điều dưỡng') : item.user_role}</span></p>
              <time className='text-muted-foreground' dateTime={item.created_at}>{dateTime(item.created_at, locale)}</time>
              <ul className='space-y-1 pt-1'>
                {Object.entries(item.changes).map(([field, change]) => (
                  <li key={field} className='break-words text-muted-foreground'>
                    <span className='font-medium text-foreground'>{fieldLabel(field, en)}:</span> {displayChange(change.before, en)} → {displayChange(change.after, en)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}
      <Dialog open={editOpen} onOpenChange={open => { if (!editBusy) setEditOpen(open) }}>
        <DialogContent className='max-h-[90dvh] overflow-y-auto sm:max-w-xl'>
          <DialogHeader>
            <DialogTitle>{en ? 'Edit patient record' : 'Chỉnh sửa hồ sơ bệnh nhân'}</DialogTitle>
            <DialogDescription>{en ? 'Changes are saved with the editor and timestamp in the patient history.' : 'Mọi thay đổi sẽ lưu kèm người sửa và thời điểm trong lịch sử bệnh nhân.'}</DialogDescription>
          </DialogHeader>
          {profile && <form onSubmit={savePatient} className='space-y-4'>
            <p className='text-xs text-muted-foreground'>
              {editIdentityUnknown
                ? (en ? 'Fields marked * are required. Estimated age is required for an unidentified patient.' : 'Trường có dấu * là bắt buộc. Bệnh nhân chưa xác định cần có tuổi ước lượng.')
                : (en ? 'Fields marked * are required: Full name, age, gender, and date of birth.' : 'Các trường có dấu * là bắt buộc: Họ và tên, Tuổi, Giới tính và Ngày sinh.')}
            </p>
            <label className='flex items-start gap-2 text-sm font-medium'>
              <input type='checkbox' checked={editIdentityUnknown} onChange={event => setEditIdentityUnknown(event.target.checked)} className='mt-0.5 size-4 accent-amber-700' />
              <span>{en ? 'Patient identity is still unknown' : 'Bệnh nhân vẫn chưa xác định danh tính'}</span>
            </label>
            {!editIdentityUnknown && <div className='space-y-2'><Label htmlFor='patient-edit-name'>{en ? 'Full name' : 'Họ và tên'} <RequiredMark /></Label><Input id='patient-edit-name' name='full_name' className='ed-field' value={editFullName} onChange={event => setEditFullName(event.target.value)} pattern='[\p{L}]+(?:\s+[\p{L}]+)*' title={en ? 'Letters and spaces only (no numbers or special characters)' : 'Chỉ dùng chữ cái và khoảng trắng, không chứa số hoặc ký tự đặc biệt'} required /></div>}
            <div className='space-y-2'><Label htmlFor='patient-edit-age'>{editIdentityUnknown ? (en ? 'Estimated age' : 'Tuổi ước lượng') : (en ? 'Age' : 'Tuổi')} <RequiredMark /></Label><Input id='patient-edit-age' name='age' type='number' min={0} max={130} className='ed-field' value={editAge} onChange={event => setEditAge(event.target.value)} required /></div>
            {!editIdentityUnknown && <>
              <div className='space-y-2'>
                <Label htmlFor='patient-edit-gender'>{en ? 'Gender' : 'Giới tính'} <RequiredMark /></Label>
                <AppSelect
                  id='patient-edit-gender'
                  name='gender'
                  value={editGender}
                  required
                  options={[
                    { value: 'unknown', label: en ? 'Unknown' : 'Chưa rõ' },
                    { value: 'M', label: en ? 'Male' : 'Nam' },
                    { value: 'F', label: en ? 'Female' : 'Nữ' },
                    { value: 'other', label: en ? 'Other' : 'Khác' }
                  ]}
                  onChange={setEditGender}
                />
              </div>
              <div className='space-y-2'><Label htmlFor='patient-edit-dob'>{en ? 'Date of birth' : 'Ngày sinh'} <RequiredMark /></Label><Input id='patient-edit-dob' name='date_of_birth' type='date' max={todayIso} className='ed-field' value={editDob} onChange={event => setEditDob(event.target.value)} required /></div>
              <div className='space-y-2'><Label htmlFor='patient-edit-phone'>{en ? 'Phone' : 'Số điện thoại'}</Label><Input id='patient-edit-phone' name='phone' type='tel' className='ed-field' value={editPhone} onChange={event => setEditPhone(event.target.value)} /></div>
              <div className='space-y-2'><Label htmlFor='patient-edit-address'>{en ? 'Address' : 'Địa chỉ'}</Label><Input id='patient-edit-address' name='address' className='ed-field' value={editAddress} onChange={event => setEditAddress(event.target.value)} /></div>
            </>}
            {editError && <p role='alert' className='text-sm text-destructive'>{editError}</p>}
            <DialogFooter><Button type='button' variant='outline' disabled={editBusy} onClick={() => setEditOpen(false)}>{en ? 'Cancel' : 'Hủy'}</Button><Button type='submit' disabled={editBusy}>{editBusy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save changes' : 'Lưu thay đổi')}</Button></DialogFooter>
          </form>}
        </DialogContent>
      </Dialog>
    </Panel>
  )
}

function fieldLabel(field: string, en: boolean) {
  const labels: Record<string, [string, string]> = {
    full_name: ['Họ tên', 'Full name'],
    age: ['Tuổi', 'Age'],
    gender: ['Giới tính', 'Gender'],
    date_of_birth: ['Ngày sinh', 'Date of birth'],
    phone: ['Điện thoại', 'Phone'],
    address: ['Địa chỉ', 'Address'],
    identity_unknown: ['Trạng thái định danh', 'Identity status']
  }

  return labels[field]?.[en ? 1 : 0] ?? field
}

function displayChange(value: EditHistory['changes'][string]['before'], en: boolean) {
  if (value === null || value === '') return en ? 'Not set' : 'Chưa cập nhật'
  if (typeof value === 'boolean') return value ? (en ? 'Unknown identity' : 'Chưa xác định') : (en ? 'Identified' : 'Đã xác định')

  return String(value)
}

function RequiredMark() {
  return <span aria-label='bắt buộc' className='text-destructive'>*</span>
}
