'use client'

import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { ArrowLeft, Save, Loader2, UserRound, BriefcaseBusiness, ShieldCheck, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { z } from 'zod'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty
} from '@/components/ui/combobox'
import { api, ApiError } from '@/lib/api'
import { getAccountLabel, getEmploymentLabel, getRoleLabel, useLocale } from '@/lib/i18n'
import type { StaffRecord, StaffCatalog } from './staff-models'
import { initials, accountLabels, employmentLabels } from './staff-models'
import { getStaffAvatarUrl } from '@/lib/avatar'

const defaults = {
  full_name: '',
  date_of_birth: '',
  gender: 'unknown',
  email: '',
  phone: '',
  country: 'Việt Nam',
  address: '',
  department: 'Khoa Cấp cứu',
  professional_role: '',
  specialty: '',
  job_title: '',
  employment_status: 'working',
  start_date: '',
  role: 'staff',
  account_status: 'active',
  avatar_data: ''
}

type FormValues = typeof defaults

const validDate = (value: string) => {
  const parsed = new Date(`${value}T00:00:00Z`)

  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function createRules(en: boolean) {
  return z.object({
    full_name: z
      .string()
      .trim()
      .min(2, en ? 'Enter at least 2 characters for full name.' : 'Nhập họ tên ít nhất 2 ký tự.')
      .max(120)
      .regex(
        /^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+)*$/u,
        en ? 'Full name may only contain letters, spaces, and hyphens.' : 'Họ tên chỉ gồm chữ cái, khoảng trắng và dấu nối.'
      ),
    email: z.string().trim().email(en ? 'Invalid email address.' : 'Email không hợp lệ.'),
    phone: z
      .string()
      .refine(value => !value || /^[0-9]{7,15}$/.test(value), en ? 'Phone number must be 7–15 digits.' : 'Số điện thoại chỉ gồm 7–15 chữ số.'),
    department: z.string().min(1, en ? 'Select a department.' : 'Chọn khoa/phòng ban.'),
    professional_role: z.string().min(1, en ? 'Select a profession.' : 'Chọn nghề nghiệp.'),
    specialty: z.string().min(1, en ? 'Select a specialty.' : 'Chọn chuyên môn.'),
    job_title: z.string().trim().min(1, en ? 'Enter job title.' : 'Nhập chức danh.'),
    date_of_birth: z.string().min(1, en ? 'Select date of birth.' : 'Chọn ngày sinh.'),
    start_date: z.string().min(1, en ? 'Select start date.' : 'Chọn ngày công tác.')
  })
}

function Field({
  id,
  label,
  required,
  error,
  children
}: {
  id: string
  label: string
  required?: boolean
  error?: string
  children: ReactNode
}) {
  return (
    <div className='space-y-2'>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className='text-destructive' aria-hidden='true'>
            *
          </span>
        )}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} className='text-destructive text-xs'>
          {error}
        </p>
      )}
    </div>
  )
}

function Choice({
  id,
  value,
  options,
  onChange,
  disabled
}: {
  id: string
  value: string
  options: { code: string; label: string }[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const en = useLocale() === 'en'

  return (
    <Select
      value={value || null}
      onValueChange={value => onChange(value ?? '')}
      disabled={disabled}
      items={options.map(option => ({ value: option.code, label: option.label }))}
    >
      <SelectTrigger id={id} className='h-11 w-full'>
        <SelectValue placeholder={en ? 'Select…' : 'Chọn…'} />
      </SelectTrigger>
      <SelectContent>
        {options.map(option => (
          <SelectItem key={option.code} value={option.code}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function SearchChoice({
  id,
  value,
  options,
  onChange,
  disabled
}: {
  id: string
  value: string
  options: string[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const en = useLocale() === 'en'

  return (
    <Combobox items={options} value={value || null} onValueChange={value => onChange(value ?? '')} disabled={disabled}>
      <ComboboxInput id={id} placeholder={en ? 'Search and select…' : 'Tìm và chọn…'} className='h-11 w-full' />
      <ComboboxContent>
        <ComboboxEmpty>{en ? 'No matching options.' : 'Không có lựa chọn phù hợp.'}</ComboboxEmpty>
        <ComboboxList>
          {item => (
            <ComboboxItem key={item} value={item}>
              {item}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}

export function StaffForm({
  basePath,
  userId,
  initialProfession,
  canWrite = true
}: {
  basePath: string
  userId?: string
  initialProfession?: string
  canWrite?: boolean
}) {
  const locale = useLocale()
  const en = locale === 'en'
  const router = useRouter()
  const [values, setValues] = useState<FormValues>({ ...defaults, professional_role: initialProfession || '' })
  const [catalog, setCatalog] = useState<StaffCatalog | null>(null)
  const [record, setRecord] = useState<StaffRecord | null>(null)
  const [hasCustomAvatar, setHasCustomAvatar] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true

    Promise.all([
      api<StaffCatalog>('/api/v1/users/catalog'),
      userId ? api<StaffRecord>(`/api/v1/users/${userId}`) : Promise.resolve(null)
    ])
      .then(([catalog, person]) => {
        if (!active) return
        setCatalog(catalog)

        if (person) {
          setRecord(person)
          setHasCustomAvatar(Boolean(person.avatar_present || person.avatar_data))
          setValues(
            Object.fromEntries(
              Object.entries(defaults).map(([key, fallback]) => [
                key,
                person[key as keyof StaffRecord] ?? fallback
              ])
            ) as FormValues
          )
        }
      })
      .catch(error => {
        if (active) setError(error.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [userId])

  function change(key: keyof FormValues, value: string) {
    if (key === 'email') value = value.trim().toLowerCase()
    setValues(current => ({
      ...current,
      [key]: value,
      ...(key === 'professional_role' ? { specialty: '' } : {}),
      ...(key === 'employment_status' && value === 'departed' ? { account_status: 'locked' } : {})
    }))
    setErrors(current => ({ ...current, [key]: '' }))
  }

  function validate(current: FormValues) {
    const result = createRules(en).safeParse(current)
    const validation: Record<string, string> = {}

    if (!result.success) for (const issue of result.error.issues) validation[String(issue.path[0])] = issue.message

    if (catalog) {
      if (!catalog.countries.includes(current.country)) validation.country = en ? 'Select a valid country.' : 'Chọn quốc gia hợp lệ.'
      if (!catalog.departments.includes(current.department)) validation.department = en ? 'Select a valid department.' : 'Chọn khoa/phòng ban hợp lệ.'
      if (!catalog.system_roles.some(item => item.code === current.role)) validation.role = en ? 'Select a valid system role.' : 'Chọn phân quyền hợp lệ.'
      const profession = catalog.professions.find(item => item.code === current.professional_role)

      if (!profession) validation.professional_role = en ? 'Select a valid profession.' : 'Chọn nghề nghiệp hợp lệ.'
      if (!profession?.specialties.includes(current.specialty)) validation.specialty = en ? 'Select a valid specialty.' : 'Chọn chuyên môn phù hợp.'
    }

    const today = new Date().toLocaleDateString('en-CA')

    if (current.date_of_birth && (!validDate(current.date_of_birth) || current.date_of_birth > today))
      validation.date_of_birth = en ? 'Invalid or future date of birth.' : 'Ngày sinh không hợp lệ hoặc trong tương lai.'
    if (current.start_date && (!validDate(current.start_date) || current.start_date > today || current.start_date < current.date_of_birth))
      validation.start_date = en ? 'Invalid start date.' : 'Ngày công tác không hợp lệ.'
    if (current.phone && current.country === 'Việt Nam' && ![9, 10, 11].includes(current.phone.length))
      validation.phone = en ? 'Vietnamese phone number must be 9–11 digits.' : 'Số điện thoại Việt Nam cần 9–11 chữ số.'

    return validation
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving || !canWrite) return
    const validation = validate(values)

    setErrors(validation)

    if (Object.keys(validation).length) {
      setError(en ? 'Please check the highlighted fields.' : 'Vui lòng kiểm tra các trường được đánh dấu.')
      document.getElementById(Object.keys(validation)[0])?.focus()

      return
    }

    setSaving(true)
    setError('')
    const payload = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value || null]))

    if (!hasCustomAvatar) {
      payload.avatar_data = null
    } else if (typeof payload.avatar_data === 'string' && payload.avatar_data.startsWith('/api/')) {
      delete payload.avatar_data
    }

    try {
      await api<StaffRecord>(userId ? `/api/v1/users/${userId}` : '/api/v1/users', {
        method: userId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      })
      toast.success(
        userId
          ? (en ? 'Staff profile updated' : 'Đã cập nhật nhân sự')
          : (en ? 'Staff created and account sent via email' : 'Đã tạo nhân sự và gửi tài khoản qua email')
      )
      router.push(basePath)
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setErrors(current => ({ ...current, email: en ? 'Email is already used by another account.' : 'Email đã được sử dụng cho tài khoản khác.' }))

      const message =
        error instanceof ApiError && error.status === 409
          ? (en ? 'Email already exists or action affects active admin privileges.' : 'Email đã tồn tại hoặc thao tác ảnh hưởng quyền quản trị hiện tại.')
          : error instanceof ApiError && error.status === 503
            ? (en ? 'Unable to send account email. Profile was not created; please verify email settings and try again.' : 'Không gửi được email cấp tài khoản. Hồ sơ chưa được tạo, vui lòng kiểm tra cấu hình email và thử lại.')
          : error instanceof Error
            ? error.message
            : (en ? 'Unable to save profile.' : 'Không lưu được hồ sơ.')

      setError(message)
      toast.error(en ? 'Unable to save staff' : 'Không thể lưu nhân sự', { description: message })
    } finally {
      setSaving(false)
    }
  }

  async function avatar(file?: File) {
    if (!file) return

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 256 * 1024) {
      setError(en ? 'Select a PNG, JPEG, or WebP image up to 256 KB.' : 'Chọn ảnh PNG, JPEG hoặc WebP, tối đa 256 KB.')

      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      change('avatar_data', String(reader.result))
      setHasCustomAvatar(true)
    }

    reader.onerror = () => setError(en ? 'Unable to read image. Please try another image.' : 'Không đọc được ảnh. Vui lòng thử ảnh khác.')
    reader.readAsDataURL(file)
  }

  function removeAvatar() {
    change('avatar_data', '')
    setHasCustomAvatar(false)
  }

  const previewAvatarUrl =
    hasCustomAvatar && values.avatar_data
      ? values.avatar_data
      : hasCustomAvatar && record?.avatar_present && userId
        ? `/api/backend/api/v1/users/${userId}/avatar`
        : getStaffAvatarUrl({
            avatar_present: false,
            avatar_data: null,
            professional_role: values.professional_role,
            role: values.role,
            gender: values.gender
          })

  const profession = catalog?.professions.find(item => item.code === values.professional_role)

  const input = (key: keyof FormValues, label: string, type = 'text', required = false) => (
    <Field id={key} label={label} required={required} error={errors[key]}>
      <Input
        id={key}
        type={type}
        className='h-11'
        value={values[key]}
        onChange={e => change(key, key === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 15) : e.target.value)}
        inputMode={key === 'phone' ? 'numeric' : undefined}
        onBlur={() => setErrors(current => ({ ...current, [key]: validate(values)[key] || '' }))}
        maxLength={key === 'address' ? 500 : key === 'email' ? 255 : key === 'phone' ? 15 : 120}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `${key}-error` : undefined}
        required={required}
      />
    </Field>
  )

  if (loading)
    return (
      <p role='status' className='text-muted-foreground p-8'>
        {en ? 'Loading staff profile…' : 'Đang tải hồ sơ nhân sự…'}
      </p>
    )

  return (
    <div className='mx-auto max-w-6xl space-y-8 pb-8'>
      <header className='flex flex-wrap items-center justify-between gap-4'>
        <div className='space-y-3'>
          <Link href={basePath} className='text-muted-foreground inline-flex items-center gap-2 text-sm'>
            <ArrowLeft className='size-4' />
            {en ? 'Staff Directory' : 'Danh sách nhân sự'}
          </Link>
          <h1 className='text-3xl font-semibold'>
            {!canWrite ? (en ? 'Staff Profile' : 'Hồ sơ nhân sự') : userId ? (en ? 'Edit Staff' : 'Chỉnh sửa nhân sự') : (en ? 'Add Staff' : 'Thêm nhân sự')}
          </h1>
          <p className='text-muted-foreground text-sm'>
            {en
              ? 'Staff details, specialty, and system account privileges are managed separately.'
              : 'Thông tin nhân sự, chuyên môn và tài khoản được quản lý riêng biệt.'}
          </p>
        </div>
        <span className='bg-muted rounded-lg px-3 py-2 text-sm'>
          {record?.employee_code ?? (en ? 'Employee code generated upon saving' : 'Mã nhân viên được tạo khi lưu')}
        </span>
      </header>
      {error && (
        <p role='alert' className='text-destructive bg-destructive/5 rounded-lg p-4 text-sm'>
          {error}
        </p>
      )}
      {catalog && (!userId || record) && (
        <form onSubmit={submit} noValidate className='space-y-8'>
          <fieldset disabled={saving || !canWrite} className='space-y-8 disabled:opacity-80'>
            <section className='bg-card space-y-6 rounded-xl p-5 shadow-xs sm:p-8'>
              <h2 className='flex items-center gap-2 text-lg font-semibold'>
                <UserRound className='text-primary size-5' />
                {en ? 'Personal Information' : 'Thông tin cá nhân'}
              </h2>
              <div className='flex flex-wrap items-center gap-5'>
                <Avatar className='size-20'>
                  {previewAvatarUrl && <AvatarImage src={previewAvatarUrl} alt={values.full_name} />}
                  <AvatarFallback className='bg-primary/10 text-primary text-xl'>
                    {initials(values.full_name) || 'NV'}
                  </AvatarFallback>
                </Avatar>
                <div className='space-y-2'>
                  <Label htmlFor='avatar' className='inline-flex cursor-pointer items-center gap-2'>
                    <Upload className='size-4' />
                    {en ? 'Avatar' : 'Ảnh đại diện'}
                  </Label>
                  <Input
                    id='avatar'
                    type='file'
                    accept='image/png,image/jpeg,image/webp'
                    onChange={e => void avatar(e.target.files?.[0])}
                  />
                  <p className='text-muted-foreground text-xs'>{en ? 'PNG, JPEG, or WebP · Max 256 KB' : 'PNG, JPEG hoặc WebP · Tối đa 256 KB'}</p>
                  {hasCustomAvatar && (
                    <Button type='button' variant='ghost' size='sm' onClick={removeAvatar}>
                      {en ? 'Remove image' : 'Gỡ ảnh'}
                    </Button>
                  )}
                </div>
              </div>
              <div className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
                {input('full_name', en ? 'Full Name' : 'Họ và tên', 'text', true)}
                {input('date_of_birth', en ? 'Date of Birth' : 'Ngày sinh', 'date', true)}
                <Field id='gender' label={en ? 'Gender' : 'Giới tính'}>
                  <Choice
                    id='gender'
                    value={values.gender}
                    options={[
                      { code: 'M', label: en ? 'Male' : 'Nam' },
                      { code: 'F', label: en ? 'Female' : 'Nữ' },
                      { code: 'other', label: en ? 'Other' : 'Khác' },
                      { code: 'unknown', label: en ? 'Prefer not to say' : 'Chưa cung cấp' }
                    ]}
                    onChange={value => change('gender', value)}
                  />
                </Field>
                {input('email', en ? 'Login Email' : 'Email đăng nhập', 'email', true)}
                {input('phone', en ? 'Phone Number' : 'Số điện thoại', 'tel')}
                <Field id='country' label={en ? 'Country' : 'Quốc gia'} error={errors.country}>
                  <SearchChoice
                    id='country'
                    value={values.country}
                    options={catalog.countries}
                    onChange={value => change('country', value)}
                  />
                </Field>
                <div className='sm:col-span-2 lg:col-span-3'>{input('address', en ? 'Address' : 'Địa chỉ')}</div>
              </div>
            </section>
            <section className='bg-card space-y-6 rounded-xl p-5 shadow-xs sm:p-8'>
              <h2 className='flex items-center gap-2 text-lg font-semibold'>
                <BriefcaseBusiness className='text-primary size-5' />
                {en ? 'Work & Specialty' : 'Công tác & chuyên môn'}
              </h2>
              <div className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
                <Field id='professional_role' label={en ? 'Profession' : 'Vai trò nghề nghiệp'} required error={errors.professional_role}>
                  <Choice
                    id='professional_role'
                    value={values.professional_role}
                    options={catalog.professions.map(item => ({
                      code: item.code,
                      label: en ? getRoleLabel(item.code, locale) : item.label
                    }))}
                    onChange={value => change('professional_role', value)}
                  />
                </Field>
                <Field id='specialty' label={en ? 'Specialty' : 'Chuyên môn'} required error={errors.specialty}>
                  <SearchChoice
                    id='specialty'
                    value={values.specialty}
                    options={profession?.specialties ?? []}
                    onChange={value => change('specialty', value)}
                  />
                </Field>
                <Field id='department' label={en ? 'Department' : 'Khoa/phòng ban'} required error={errors.department}>
                  <SearchChoice
                    id='department'
                    value={values.department}
                    options={catalog.departments}
                    onChange={value => change('department', value)}
                  />
                </Field>
                {input('job_title', en ? 'Job Title' : 'Chức danh', 'text', true)}
                {input('start_date', en ? 'Start Date' : 'Ngày bắt đầu công tác', 'date', true)}
                <Field id='employment_status' label={en ? 'Employment Status' : 'Trạng thái làm việc'}>
                  <Choice
                    id='employment_status'
                    value={values.employment_status}
                    options={Object.keys(employmentLabels).map(code => ({ code, label: getEmploymentLabel(code, locale) }))}
                    onChange={value => change('employment_status', value)}
                  />
                </Field>
              </div>
            </section>
            <section className='bg-card space-y-6 rounded-xl p-5 shadow-xs sm:p-8'>
              <div>
                <h2 className='flex items-center gap-2 text-lg font-semibold'>
                  <ShieldCheck className='text-primary size-5' />
                  {en ? 'System Account' : 'Tài khoản hệ thống'}
                </h2>
                <p className='text-muted-foreground mt-2 text-sm'>
                  {en
                    ? 'Clinical profession does not automatically grant access. Staff accounts do not have permission to edit clinical records.'
                    : 'Nghề nghiệp không tự cấp quyền truy cập. Nhóm Nhân viên không có quyền thao tác hồ sơ lâm sàng.'}
                </p>
              </div>
              <div className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3'>
                <Field id='role' label={en ? 'System Role' : 'Phân quyền hệ thống'} required error={errors.role}>
                  <Choice
                    id='role'
                    value={values.role}
                    options={catalog.system_roles.map(item => ({
                      code: item.code,
                      label: en ? getRoleLabel(item.code, locale) : item.label
                    }))}
                    onChange={value => change('role', value)}
                  />
                </Field>
                <Field id='account_status' label={en ? 'Account Status' : 'Trạng thái tài khoản'}>
                  <Choice
                    id='account_status'
                    value={values.account_status}
                    options={Object.keys(accountLabels).map(code => ({ code, label: getAccountLabel(code, locale) }))}
                    onChange={value => change('account_status', value)}
                  />
                </Field>
                {!userId && (
                  <p className='text-muted-foreground self-center text-sm'>
                    {en ? 'A temporary password is generated automatically and emailed to the staff member.' : 'Mật khẩu tạm thời được tạo tự động và gửi đến email nhân sự.'}
                  </p>
                )}
              </div>
            </section>
          </fieldset>
          <div className='flex flex-wrap items-center justify-end gap-3 border-t pt-5'>
            <Button type='button' variant='outline' disabled={saving} onClick={() => router.push(basePath)}>
              {canWrite ? (en ? 'Cancel' : 'Hủy') : (en ? 'Back' : 'Quay lại')}
            </Button>
            {canWrite && (
              <Button type='submit' disabled={saving || !catalog || Boolean(userId && !record)} className='min-w-40'>
                {saving ? <Loader2 className='animate-spin' /> : <Save />}
                {saving ? (en ? 'Saving…' : 'Đang lưu…') : userId ? (en ? 'Save Staff' : 'Lưu nhân sự') : (en ? 'Create Staff' : 'Tạo nhân sự')}
              </Button>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
