'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { Activity, ClipboardCheck, Clock3, Phone, UserRound, UsersRound } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { Detail } from './types'
import { dateTime, statusLabels } from './types'
import { Panel } from './ui'

type Contact = { name: string; phone: string | null; relationship_type: string }
type PatientContacts = { contacts: Contact[] }
type ContactResult = { patientId: string; data: PatientContacts | null; error: boolean }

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

export function PatientInfoCard({ detail }: { detail: Detail }) {
  const [result, setResult] = useState<ContactResult | null>(null)
  const [revision, setRevision] = useState(0)
  const patientId = detail.patient_id

  useEffect(() => {
    let active = true

    api<PatientContacts>(`/api/v1/patients/${encodeURIComponent(patientId)}`).then(data => {
      if (active) setResult({ patientId, data, error: false })
    }).catch(() => {
      if (active) setResult({ patientId, data: null, error: true })
    })

    return () => { active = false }
  }, [patientId, revision])

  const loaded = result?.patientId === patientId
  const contacts = loaded ? result.data?.contacts ?? [] : []
  const failed = loaded && result.error

  return (
    <Panel className='self-start' contentClassName='space-y-4 p-4 sm:p-4'>
      <section aria-labelledby='patient-information-heading'>
        <h2 id='patient-information-heading' className='mb-2.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase'>Thông tin bệnh nhân</h2>
        <dl className='space-y-2.5 text-sm'>
          <InfoRow icon={UserRound} label='Họ tên' className='font-semibold text-primary'>{detail.patient_name}</InfoRow>
          <InfoRow icon={ClipboardCheck} label='Mã BN'>{detail.patient_code || 'Chưa cập nhật'}</InfoRow>
          <InfoRow icon={Activity} label='Trạng thái' className={cn('font-medium', {
            'text-sky-700 dark:text-sky-300': detail.status === 'intake',
            'text-amber-700 dark:text-amber-300': detail.status === 'awaiting_review',
            'text-emerald-700 dark:text-emerald-300': detail.status === 'in_treatment'
          })}>{statusLabels[detail.status] ?? detail.status}</InfoRow>
          <InfoRow icon={Clock3} label='Đến lúc'><time dateTime={detail.arrival_at}>{dateTime(detail.arrival_at)}</time></InfoRow>
        </dl>
      </section>
      <section aria-labelledby='patient-contact-heading'>
        <h2 id='patient-contact-heading' className='mb-2.5 text-[11px] font-medium tracking-wider text-muted-foreground uppercase'>Liên hệ người thân</h2>
        {!loaded && <p role='status' className='text-xs text-muted-foreground'>Đang tải thông tin liên hệ…</p>}
        {failed && <div role='alert' className='text-xs text-muted-foreground'><p>Chưa tải được thông tin liên hệ.</p><Button variant='ghost' size='sm' className='mt-1 h-7 px-0 text-xs text-primary' onClick={() => setRevision(value => value + 1)}>Thử lại</Button></div>}
        {loaded && !failed && (contacts.length ? (
          <div className='space-y-4'>
            {contacts.map((contact, index) => (
              <dl key={`${contact.name}-${index}`} className='space-y-2 text-sm'>
                <InfoRow icon={UserRound} label='Họ tên' className='font-medium text-foreground'>{contact.name || 'Chưa cập nhật'}</InfoRow>
                <InfoRow icon={UsersRound} label='Quan hệ'>{contact.relationship_type || 'Chưa cập nhật'}</InfoRow>
                <InfoRow icon={Phone} label='Điện thoại'>{contact.phone ? <a href={`tel:${contact.phone.replace(/[^+0-9]/g, '')}`} className='font-medium text-primary underline-offset-4 hover:underline'>{contact.phone}</a> : 'Chưa cập nhật'}</InfoRow>
              </dl>
            ))}
          </div>
        ) : <p className='text-xs leading-relaxed text-muted-foreground'>Chưa có thông tin liên hệ người thân.</p>)}
      </section>
    </Panel>
  )
}
