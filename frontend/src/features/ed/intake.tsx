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
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrNote, setOcrNote] = useState('')
  const [ocrWarnings, setOcrWarnings] = useState<string[]>([])
  const [identityData, setIdentityData] = useState<Record<string, string>>({})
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

    if (!existing && (identityData.national_id || identityData.insurance_id)) {
      try {
        const duplicate = await api<{ duplicate_exists: boolean }>('/api/v1/patients/identity-duplicate-check', {
          method: 'POST', body: JSON.stringify({ national_id: identityData.national_id || null, insurance_id: identityData.insurance_id || null })
        })
        if (duplicate.duplicate_exists) {
          setError('CCCD hoặc thẻ BHYT đã được đăng ký trong hệ thống. Hãy tìm hồ sơ bệnh nhân hiện có.')
          setBusy(false)
          return
        }
      } catch (error) {
        setError(error instanceof Error ? error.message : 'Không thể kiểm tra trùng hồ sơ')
        setBusy(false)
        return
      }
    }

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
        date_of_birth: form.get('date_of_birth') || null,
        identity_documents: Object.keys(identityData).length ? identityData : null,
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

  async function runOcr() {
    const form = formRef.current
    if (!form) return
    const files = ['id_front', 'id_back', 'health_insurance'].map(name => [name, (form.elements.namedItem(name) as HTMLInputElement | null)?.files?.[0] ?? null] as const)
    if (!files.some(([, file]) => file)) { setOcrNote('Chọn ít nhất một ảnh giấy tờ để nhận dạng.'); return }
    setOcrBusy(true); setOcrNote(''); setOcrWarnings([])
    const data = new FormData()
    for (const [name, file] of files) if (file) data.append(name, file)
    try {
      const result = await api<{ identity: Record<string, string>; insurance: Record<string, string>; warnings: string[]; low_confidence_fields: string[] }>('/api/v1/patients/identity-ocr', { method: 'POST', body: data, signal: AbortSignal.timeout(120_000) })
      const merged = { ...result.identity, ...result.insurance }
      setIdentityData(merged)
      const setField = (name: string, value: string) => {
        const field = formRef.current?.elements.namedItem(name)
        if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement)) return
        const setter = Object.getOwnPropertyDescriptor(field instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLSelectElement.prototype, 'value')?.set
        setter?.call(field, value); field.dispatchEvent(new Event('input', { bubbles: true })); field.dispatchEvent(new Event('change', { bubbles: true }))
      }
      for (const [key, field] of Object.entries({ full_name: 'full_name', date_of_birth: 'date_of_birth', gender: 'gender', national_id: 'national_id', address: 'address', insurance_id: 'insurance_id' })) if (merged[key]) setField(field, merged[key])
      if (merged.date_of_birth) {
        const born = new Date(`${merged.date_of_birth}T00:00:00`); const now = new Date()
        setField('age', String(Math.max(0, now.getFullYear() - born.getFullYear() - (now < new Date(now.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0))))
      }
      setOcrWarnings([...result.warnings, ...(result.low_confidence_fields.length ? [`Độ tin cậy thấp ở: ${result.low_confidence_fields.join(', ')}. Vui lòng đối chiếu ảnh.`] : [])])
      setOcrNote('Nhận dạng xong. Hãy kiểm tra và xác nhận từng trường trước khi lưu.')
    } catch (error) { setOcrNote(error instanceof Error ? error.message : 'Nhận dạng giấy tờ thất bại.') }
    finally { setOcrBusy(false) }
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
            <section className='space-y-3 rounded-lg border border-border/70 p-4 md:col-span-2'>
              <h2 className='text-sm font-semibold'>Đọc CCCD / BHYT (OCR nội bộ)</h2>
              <p className='text-xs text-muted-foreground'>Ảnh được xử lý trên máy chủ của hệ thống, không gửi sang dịch vụ OCR bên ngoài. Kiểm tra lại thông tin nhận dạng trước khi lưu.</p>
              <div className='grid gap-3 sm:grid-cols-3'>
                <label className='text-xs'>CCCD mặt trước<input className='mt-1 block w-full text-xs' type='file' name='id_front' accept='image/jpeg,image/png,image/webp' /></label>
                <label className='text-xs'>CCCD mặt sau<input className='mt-1 block w-full text-xs' type='file' name='id_back' accept='image/jpeg,image/png,image/webp' /></label>
                <label className='text-xs'>Thẻ BHYT<input className='mt-1 block w-full text-xs' type='file' name='health_insurance' accept='image/jpeg,image/png,image/webp' /></label>
                <Button type='button' onClick={runOcr} disabled={ocrBusy} className='sm:col-span-3'>{ocrBusy ? 'Đang nhận dạng…' : 'Nhận dạng giấy tờ'}</Button>
              </div>
              {ocrNote && <p role='status' className='text-sm'>{ocrNote}</p>}
              {ocrWarnings.map(warning => <p key={warning} className='text-sm text-amber-700'>{warning}</p>)}
              {Object.keys(identityData).length > 0 && <p className='text-xs text-muted-foreground'>Đã trích xuất mã định danh và thông tin thẻ để lưu mã hóa; hệ thống không lưu ảnh gốc.</p>}
            </section>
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
              <Field name='date_of_birth' label='Ngày sinh' type='date' />
              <Field name='national_id' label='Số CCCD' maxLength={12} />
              <Field name='insurance_id' label='Mã thẻ BHYT' maxLength={20} />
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
  ,maxLength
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
  maxLength?: number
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
        maxLength={maxLength ?? 120}
        aria-invalid={Boolean(validationMessage)}
        onChange={event => setValidationMessage(validate(event.target.value))}
        className={`ed-field h-10 ${validationMessage ? 'border-destructive/70 ring-1 ring-destructive/20' : ''} ${className ?? ''}`}
      />
      {validationMessage && <p className='text-destructive text-xs'>{validationMessage}</p>}
    </div>
  )
}
