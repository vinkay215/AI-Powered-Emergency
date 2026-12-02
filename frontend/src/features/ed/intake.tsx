'use client'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Card, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { Message } from './ui'
import type { Patient, Role } from './types'

export function Intake({ patients, role }: { patients: Patient[]; role: Role }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [existing, setExisting] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return

    const setField = (name: string, value: string) => {
      const field = formRef.current?.elements.namedItem(name)

      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return

      const prototype = field instanceof HTMLInputElement
        ? HTMLInputElement.prototype
        : field instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLSelectElement.prototype

      const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set

      setter?.call(field, value)
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.dispatchEvent(new Event('change', { bubbles: true }))
    }

    const fillDemoData = (event: KeyboardEvent) => {
      if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== 'a') return

      event.preventDefault()
      setExisting('')
      setField('full_name', 'Nguyễn Minh Anh')
      setField('age', '42')
      setField('gender', 'M')
      setField('phone', '0901234567')
      setField('address', '25 đường Lê Lợi, Quận 1, TP. Hồ Chí Minh')
      setField('contact_name', 'Nguyễn Thu Hà')
      setField('contact_phone', '0912345678')
      setField('chief_complaint', 'Đau ngực và khó thở tăng dần trong 2 giờ')
      setField('medical_history', 'Tăng huyết áp 5 năm, đang dùng thuốc hằng ngày. Chưa ghi nhận dị ứng thuốc.')
      setField('transport_mode', 'walk-in')
    }

    window.addEventListener('keydown', fillDemoData)

    return () => window.removeEventListener('keydown', fillDemoData)
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const complaint = String(form.get('chief_complaint'))
    const medicalHistory = String(form.get('medical_history') ?? '').trim()
    const contactName = String(form.get('contact_name') ?? '')

    const payload = {
      chief_complaint: complaint,
      medical_history: medicalHistory || null,
      transport_mode: form.get('transport_mode'),
      patient: {
        full_name: form.get('full_name'),
        age: Number(form.get('age')),
        gender: form.get('gender'),
        phone: form.get('phone') || null,
        address: form.get('address') || null,
        contacts: contactName
          ? [{ name: contactName, phone: form.get('contact_phone'), relationship_type: 'Liên hệ khẩn cấp' }]
          : []
      }
    }

    try {
      const result = existing
        ? await api<{ visit_code: string; patient_code?: string }>('/api/v1/visits', {
            method: 'POST',
            body: JSON.stringify({
              patient_id: existing,
              chief_complaint: complaint,
              medical_history: medicalHistory || null,
              transport_mode: form.get('transport_mode')
            })
          })
        : (
            await api<{ visit: { visit_code: string; patient_code?: string } }>('/api/v1/emergency-receptions', {
              method: 'POST',
              body: JSON.stringify(payload)
            })
          ).visit

      toast.success('Đã lưu tiếp nhận bệnh nhân')
      router.push(`/${role}/phan-loai/${result.visit_code}`)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể tiếp nhận')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
      <div className='border-b px-4 py-4 sm:px-6'>
        <h1 className='text-xl font-semibold tracking-tight'>Tiếp nhận mới</h1>
        <CardDescription className='mt-1'>Tạo lượt cấp cứu cho bệnh nhân mới hoặc chọn hồ sơ đã có. Sau khi lưu, nhập sinh hiệu và phân loại.</CardDescription>
      </div>
      <form ref={formRef} onSubmit={submit} className='mx-auto grid w-full max-w-6xl gap-4 p-4 md:grid-cols-2 sm:gap-5 sm:p-6'>
        <div className='space-y-2 md:col-span-2'>
          <Label htmlFor='existing'>Hồ sơ bệnh nhân</Label>
          <select id='existing' className='ed-select ed-field' value={existing} onChange={e => setExisting(e.target.value)}>
            <option value=''>Tạo bệnh nhân mới</option>
            {patients.map(p => (
              <option key={p.id} value={p.id}>
                {p.patient_code} · {p.full_name} · {p.age} tuổi
              </option>
            ))}
          </select>
        </div>
        {!existing && (
          <div className='grid gap-6 md:col-span-2 md:grid-cols-2'>
            <section className='space-y-4'>
              <div className='border-b border-border/60 pb-1'>
                <h2 className='text-sm font-semibold text-teal-700 dark:text-teal-300'>Thông tin bệnh nhân</h2>
              </div>
              <Field
                name='full_name'
                label='Họ và tên'
                placeholder='Nguyễn Văn An'
                pattern='[\p{L}]+(?:[\s-][\p{L}]+)*'
                title='Chỉ dùng chữ cái, khoảng trắng và dấu nối'
                required
              />
              <div className='grid gap-4 sm:grid-cols-2'>
                <Field name='age' label='Tuổi' type='number' min={0} max={130} placeholder='Nhập tuổi' required />
                <div className='space-y-2'>
                  <Label htmlFor='gender'>Giới tính</Label>
                  <select id='gender' name='gender' className='ed-select ed-field text-muted-foreground'>
                    <option value='unknown'>Chọn giới tính</option>
                    <option value='M'>Nam</option>
                    <option value='F'>Nữ</option>
                    <option value='other'>Khác</option>
                  </select>
                </div>
              </div>
              <Field
                name='phone'
                label='Số điện thoại'
                type='tel'
                placeholder='0912 345 678'
                pattern='0[0-9]{9,10}'
                title='Số điện thoại phải bắt đầu bằng 0 và gồm 10–11 chữ số'
                className='max-w-sm'
              />
              <Field name='address' label='Địa chỉ' placeholder='Số nhà, đường, phường/xã, tỉnh/thành phố' />
            </section>
            <section className='space-y-4 md:border-l md:border-border/60 md:pl-6'>
              <div className='border-b border-border/60 pb-1'>
                <h2 className='text-sm font-semibold text-orange-700 dark:text-orange-300'>Người nhà / liên hệ khẩn cấp</h2>
              </div>
              <Field
                name='contact_name'
                label='Họ tên người nhà (tùy chọn)'
                placeholder='Nguyễn Văn Bình'
                pattern='[\p{L}]+(?:[\s-][\p{L}]+)*'
                title='Chỉ dùng chữ cái, khoảng trắng và dấu nối'
              />
              <Field
                name='contact_phone'
                label='Điện thoại người liên hệ'
                type='tel'
                placeholder='0912 345 678'
                pattern='0[0-9]{9,10}'
                title='Số điện thoại phải bắt đầu bằng 0 và gồm 10–11 chữ số'
                className='max-w-sm'
              />
            </section>
          </div>
        )}
        <div className='border-b border-border/60 pb-1 md:col-span-2'>
          <h2 className='text-sm font-semibold text-sky-700 dark:text-sky-300'>Thông tin tiếp nhận</h2>
        </div>
        <div className='space-y-2 md:col-span-2'>
          <Label htmlFor='chief_complaint'>
            Lý do đến khám <span className='text-destructive' aria-hidden='true'>*</span>
          </Label>
          <Textarea className='ed-field' id='chief_complaint' name='chief_complaint' placeholder='Mô tả lý do người bệnh đến khám...' required minLength={2} maxLength={2000} />
        </div>
        <div className='space-y-2 md:col-span-2'>
          <Label htmlFor='medical_history'>Tiền sử bệnh</Label>
          <Textarea
            className='ed-field'
            id='medical_history'
            name='medical_history'
            maxLength={4000}
            placeholder='Bệnh nền, dị ứng, thuốc đang dùng hoặc tiền sử liên quan (nếu có)'
          />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='transport_mode'>Phương thức đến</Label>
          <select id='transport_mode' name='transport_mode' className='ed-select max-w-sm'>
            <option value='walk-in'>Tự đến</option>
            <option value='ambulance'>Xe cấp cứu</option>
            <option value='transfer'>Chuyển từ cơ sở khác</option>
          </select>
        </div>
        <div className='flex items-end'>
          <Button type='submit' disabled={busy} className='h-11'>
            {busy ? 'Đang lưu…' : 'Lưu tiếp nhận → nhập sinh hiệu'}
          </Button>
        </div>
        {error && (
          <div className='md:col-span-2'>
            <Message text={error} error />
          </div>
        )}
      </form>
    </Card>
  )
}

function Field({
  name,
  label,
  required,
  type,
  min,
  max,
  className,
  placeholder,
  pattern,
  title
}: {
  name: string
  label: string
  required?: boolean
  type?: string
  min?: number
  max?: number
  className?: string
  placeholder?: string
  pattern?: string
  title?: string
}) {
  const [validationMessage, setValidationMessage] = useState('')

  function validate(value: string) {
    if (required && !value.trim()) return 'Vui lòng nhập trường này.'

    if (type === 'number' && value) {
      const number = Number(value)

      if (min !== undefined && number < min) return `Giá trị tối thiểu là ${min}.`
      if (max !== undefined && number > max) return `Giá trị tối đa là ${max}.`
    }

    if (pattern && value) {
      try {
        if (!new RegExp(`^(?:${pattern})$`, 'u').test(value.trim())) return title ?? 'Giá trị chưa đúng định dạng.'
      } catch {
        return ''
      }
    }

    return ''
  }

  return (
    <div className='space-y-2'>
      <Label htmlFor={name}>
        {label}
        {required && <span className='text-destructive ml-1' aria-hidden='true'>*</span>}
      </Label>
      <Input
        id={name}
        name={name}
        type={type}
        min={min}
        max={max}
        placeholder={placeholder}
        pattern={pattern}
        title={title}
        required={required}
        maxLength={120}
        aria-invalid={Boolean(validationMessage)}
        onChange={event => setValidationMessage(validate(event.target.value))}
        className={`ed-field h-10 ${validationMessage ? 'border-destructive/70 ring-1 ring-destructive/20' : ''} ${className ?? ''}`}
      />
      {validationMessage && <p className='text-destructive text-xs'>{validationMessage}</p>}
    </div>
  )
}
