'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

import { AppSelect } from '@/components/ui/app-select'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import vnProvincesData from '@/data/vn-provinces.json'
import { api } from '@/lib/api'
import { useLocale } from '@/lib/i18n'
import { Message } from './ui'
import type { Patient, Role } from './types'

type VnProvince = { name: string; wards: string[] }

const VN_PROVINCES = vnProvincesData as VnProvince[]

const COUNTRIES = [
  { value: 'Việt Nam', labelVi: 'Việt Nam', labelEn: 'Vietnam' },
  { value: 'Hoa Kỳ', labelVi: 'Hoa Kỳ', labelEn: 'United States' },
  { value: 'Hàn Quốc', labelVi: 'Hàn Quốc', labelEn: 'South Korea' },
  { value: 'Nhật Bản', labelVi: 'Nhật Bản', labelEn: 'Japan' },
  { value: 'Trung Quốc', labelVi: 'Trung Quốc', labelEn: 'China' },
  { value: 'Úc', labelVi: 'Úc', labelEn: 'Australia' },
  { value: 'Anh', labelVi: 'Anh', labelEn: 'United Kingdom' },
  { value: 'Pháp', labelVi: 'Pháp', labelEn: 'France' },
  { value: 'Khác', labelVi: 'Quốc gia khác', labelEn: 'Other country' }
] as const

function normalizeVn(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\b(thanh pho|tp\.?|tinh|phuong|xa|dac khu|quan|huyen|thi tran)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function Intake({ patients, role }: { patients: Patient[]; role: Role }) {
  const locale = useLocale()
  const en = locale === 'en'
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [existing, setExisting] = useState('')
  const [unidentifiedPatient, setUnidentifiedPatient] = useState(false)
  const [busy, setBusy] = useState(false)
  const [addressCountry, setAddressCountry] = useState('Việt Nam')
  const [addressProvince, setAddressProvince] = useState('')
  const [addressWard, setAddressWard] = useState('')
  const [addressStreet, setAddressStreet] = useState('')
  const [gender, setGender] = useState('unknown')
  const [transportMode, setTransportMode] = useState('walk-in')
  const [error, setError] = useState('')

  const selectedProvinceObj = useMemo(
    () => (addressCountry === 'Việt Nam' ? VN_PROVINCES.find(p => p.name === addressProvince) ?? null : null),
    [addressCountry, addressProvince]
  )

  const composedAddress = useMemo(() => {
    const parts = [addressStreet.trim(), addressWard.trim(), addressProvince.trim()].filter(Boolean)

    if (!parts.length) return ''
    if (addressCountry && addressCountry !== 'Khác') parts.push(addressCountry)

    return parts.join(', ')
  }, [addressCountry, addressProvince, addressStreet, addressWard])

  function applyRawAddress(raw: string) {
    const cleaned = raw.trim()

    if (!cleaned) return
    const segments = cleaned.split(',').map(s => s.trim()).filter(Boolean)

    const matchedProvince = VN_PROVINCES.find(p => {
      const pNorm = normalizeVn(p.name)

      return segments.some(seg => {
        const sNorm = normalizeVn(seg)

        return sNorm === pNorm || sNorm.endsWith(pNorm) || pNorm.endsWith(sNorm)
      })
    })

    if (!matchedProvince) {
      setAddressCountry('Việt Nam')
      setAddressProvince('')
      setAddressWard('')
      setAddressStreet(cleaned)

      return
    }

    setAddressCountry('Việt Nam')
    setAddressProvince(matchedProvince.name)
    const pNorm = normalizeVn(matchedProvince.name)

    const remaining = segments.filter(seg => {
      const sNorm = normalizeVn(seg)

      return !(sNorm === pNorm || sNorm === 'viet nam' || sNorm === 'vietnam')
    })

    const matchedWard = matchedProvince.wards.find(w => {
      const wNorm = normalizeVn(w)

      return remaining.some(seg => normalizeVn(seg) === wNorm)
    })

    if (matchedWard) {
      setAddressWard(matchedWard)
      const wNorm = normalizeVn(matchedWard)

      setAddressStreet(remaining.filter(seg => normalizeVn(seg) !== wNorm).join(', '))
    } else {
      setAddressWard('')
      setAddressStreet(remaining.join(', '))
    }
  }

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
      setGender('M')
      setField('phone', '0901234567')
      applyRawAddress('25 đường Lê Lợi, Phường Sài Gòn, Thành phố Hồ Chí Minh')
      setField('contact_name', 'Nguyễn Thu Hà')
      setField('contact_phone', '0912345678')
      setField('chief_complaint', 'Đau ngực và khó thở tăng dần trong 2 giờ')
      setField('medical_history', 'Tăng huyết áp 5 năm, đang dùng thuốc hằng ngày. Chưa ghi nhận dị ứng thuốc.')
      setTransportMode('walk-in')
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
    const rawFullName = String(form.get('full_name') ?? '').normalize('NFC').trim().replace(/\s+/g, ' ')
    const rawDob = String(form.get('date_of_birth') ?? '').trim()

    const todayIso = (() => {
      const now = new Date()

      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    })()

    if (!existing && !unidentifiedPatient) {
      if (rawFullName.length < 2 || !/^\p{L}+(?:\s+\p{L}+)*$/u.test(rawFullName)) {
        setError(en
          ? 'Full name must contain letters and spaces only (no numbers or special characters).'
          : 'Họ và tên chỉ được chứa chữ cái và khoảng trắng, không được chứa số hoặc ký tự đặc biệt.')
        setBusy(false)

        return
      }

      if (rawDob && rawDob > todayIso) {
        setError(en ? 'Date of birth cannot be in the future.' : 'Ngày sinh không được vượt quá ngày hiện tại.')
        setBusy(false)

        return
      }
    }

    const payload = {
      chief_complaint: complaint,
      medical_history: medicalHistory || null,
      transport_mode: form.get('transport_mode'),
      patient: {
        full_name: unidentifiedPatient ? 'Chưa xác định danh tính' : form.get('full_name'),
        age: Number(form.get('age')),
        gender: unidentifiedPatient ? 'unknown' : form.get('gender'),
        identity_unknown: unidentifiedPatient,
        phone: unidentifiedPatient ? null : form.get('phone') || null,
        address: unidentifiedPatient ? null : form.get('address') || null,
        date_of_birth: unidentifiedPatient ? null : form.get('date_of_birth') || null,
        identity_documents: null,
        contacts: contactName
          ? [{
            name: contactName,
            phone: form.get('contact_phone'),
            national_id: unidentifiedPatient ? form.get('contact_national_id') : null,
            relationship_type: unidentifiedPatient ? 'Người giám hộ' : 'Liên hệ khẩn cấp'
          }]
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

      toast.success(en ? 'Patient intake saved' : 'Đã lưu tiếp nhận bệnh nhân')
      router.push(`/${role}/phan-loai/${result.visit_code}`)
    } catch (error) {
      setError(error instanceof Error ? error.message : (en ? 'Unable to complete intake' : 'Không thể tiếp nhận'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className='flex h-[calc(100dvh/var(--desktop-ui-scale,1)-105px)] min-h-[420px] flex-col gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
      <div className='shrink-0 border-b border-border/60 bg-muted/10 px-4 py-3.5 sm:px-6'>
        <h1 className='text-xl font-semibold tracking-tight'>{en ? 'New Intake' : 'Tiếp nhận mới'}</h1>
      </div>
      <form ref={formRef} onSubmit={submit} className='flex min-h-0 flex-1 flex-col'>
        <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain'>
          <div className='grid w-full gap-4 p-4 md:grid-cols-2 sm:gap-5 sm:p-6'>
            <div className='space-y-2 md:col-span-2'>
              <Label htmlFor='existing'>{en ? 'Patient Record' : 'Hồ sơ bệnh nhân'}</Label>
              <AppSelect
                id='existing'
                value={existing}
                disabled={unidentifiedPatient}
                searchable
                placeholder={en ? 'Create new patient' : 'Tạo bệnh nhân mới'}
                searchPlaceholder={en ? 'Search patient code or name...' : 'Tìm mã BN hoặc họ tên...'}
                emptyText={en ? 'No matching patient' : 'Không tìm thấy bệnh nhân'}
                options={[
                  { value: '', label: en ? 'Create new patient' : 'Tạo bệnh nhân mới' },
                  ...patients.map(p => ({
                    value: p.id,
                    label: `${p.patient_code} · ${p.full_name} · ${p.age} ${en ? 'yrs' : 'tuổi'}`
                  }))
                ]}
                onChange={setExisting}
              />
            </div>
            {!existing && (
              <div className='space-y-2 rounded-lg border border-amber-300/70 bg-amber-50/70 p-3 md:col-span-2 dark:bg-amber-950/20'>
                <label htmlFor='unidentified_patient' className='flex cursor-pointer items-start gap-2.5 text-sm font-medium'>
                  <input
                    id='unidentified_patient'
                    type='checkbox'
                    checked={unidentifiedPatient}
                    onChange={event => {
                      setUnidentifiedPatient(event.target.checked)
                      if (event.target.checked) setExisting('')
                    }}
                    className='mt-0.5 size-4 shrink-0 accent-amber-700'
                  />
                  <span>{en ? 'Unconscious patient / identity unknown' : 'Bệnh nhân bất tỉnh / chưa xác định danh tính'}</span>
                </label>
                {unidentifiedPatient && <p className='pl-6 text-xs leading-relaxed text-muted-foreground'>{en ? 'The patient will be recorded as “Identity unknown”. Only the guardian’s identity and contact details are recorded below.' : 'Hồ sơ sẽ ghi rõ “Chưa xác định danh tính”. Chỉ nhập thông tin người giám hộ; không dùng tên người giám hộ làm tên bệnh nhân.'}</p>}
              </div>
            )}
            {!existing && (
              <div className='grid gap-6 md:col-span-2 md:grid-cols-2'>
                <section className='space-y-4'>
                  <div className='border-b border-border/60 pb-1'>
                    <h2 className='text-sm font-semibold text-teal-700 dark:text-teal-300'>{en ? 'Patient Information' : 'Thông tin bệnh nhân'}</h2>
                  </div>
                  {unidentifiedPatient && <p className='rounded-md bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'>{en ? 'Patient identity is unknown. The guardian’s information is recorded separately and is not used as the patient identity.' : 'Bệnh nhân chưa xác định danh tính. Thông tin người giám hộ được ghi riêng, không dùng làm thông tin bệnh nhân.'}</p>}
                  <Field
                    key={unidentifiedPatient ? 'unidentified-patient' : 'identified-patient'}
                    name='full_name'
                    label={unidentifiedPatient ? (en ? 'Patient identity' : 'Thông tin nhận diện') : (en ? 'Full name' : 'Họ và tên')}
                    defaultValue={unidentifiedPatient ? 'Chưa xác định danh tính' : undefined}
                    readOnly={unidentifiedPatient}
                    placeholder='Nguyễn Văn An'
                    pattern='[\p{L}]+(?:\s+[\p{L}]+)*'
                    title={en ? 'Letters and spaces only (no numbers or special characters)' : 'Chỉ dùng chữ cái và khoảng trắng, không chứa số hoặc ký tự đặc biệt'}
                    required
                  />
                  <div className='grid gap-4 sm:grid-cols-2'>
                    <Field name='age' label={unidentifiedPatient ? (en ? 'Estimated age' : 'Tuổi ước lượng') : (en ? 'Age' : 'Tuổi')} type='number' min={0} max={130} placeholder={en ? 'Enter age' : 'Nhập tuổi'} required />
                    <div className='space-y-2'>
                      <Label htmlFor='gender'>{en ? 'Gender' : 'Giới tính'}</Label>
                      <AppSelect
                        id='gender'
                        name='gender'
                        value={gender}
                        disabled={unidentifiedPatient}
                        placeholder={en ? 'Select gender' : 'Chọn giới tính'}
                        options={[
                          { value: 'unknown', label: en ? 'Select gender' : 'Chọn giới tính' },
                          { value: 'M', label: en ? 'Male' : 'Nam' },
                          { value: 'F', label: en ? 'Female' : 'Nữ' },
                          { value: 'other', label: en ? 'Other' : 'Khác' }
                        ]}
                        onChange={setGender}
                      />
                    </div>
                  </div>
                  {!unidentifiedPatient && <>
                    <div className='grid gap-4 sm:grid-cols-2'>
                      <Field
                        name='date_of_birth'
                        label={en ? 'Date of birth' : 'Ngày sinh'}
                        type='date'
                        max={`${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`}
                      />
                      <Field
                        name='phone'
                        label={en ? 'Phone number' : 'Số điện thoại'}
                        type='tel'
                        placeholder='0912 345 678'
                        pattern='0[0-9]{9,10}'
                        title={en ? 'Phone must start with 0 and contain 10–11 digits' : 'Số điện thoại phải bắt đầu bằng 0 và gồm 10–11 chữ số'}
                      />
                    </div>
                    <div className='space-y-3 rounded-xl border border-border/70 bg-muted/15 p-3.5'>
                      <div className='flex items-center justify-between gap-2'>
                        <Label className='text-sm font-medium'>{en ? 'Address' : 'Địa chỉ'}</Label>
                        {composedAddress && (
                          <span className='truncate text-xs text-muted-foreground'>{composedAddress}</span>
                        )}
                      </div>
                      <input type='hidden' name='address' value={composedAddress} />
                      <div className='grid gap-3 sm:grid-cols-2'>
                        <div className='space-y-1.5'>
                          <Label htmlFor='address_country' className='text-xs text-muted-foreground'>{en ? 'Country' : 'Quốc gia'}</Label>
                          <AppSelect
                            id='address_country'
                            value={addressCountry}
                            searchable
                            placeholder={en ? 'Select country' : 'Chọn quốc gia'}
                            searchPlaceholder={en ? 'Search country...' : 'Tìm quốc gia...'}
                            emptyText={en ? 'No matching country' : 'Không tìm thấy quốc gia'}
                            options={COUNTRIES.map(c => ({ value: c.value, label: en ? c.labelEn : c.labelVi }))}
                            onChange={val => {
                              setAddressCountry(val)
                              setAddressProvince('')
                              setAddressWard('')
                            }}
                          />
                        </div>
                        <div className='space-y-1.5'>
                          <Label htmlFor='address_province' className='text-xs text-muted-foreground'>
                            {addressCountry === 'Việt Nam'
                              ? (en ? 'Province / City (34 units)' : 'Tỉnh / Thành phố')
                              : (en ? 'State / City' : 'Bang / Thành phố')}
                          </Label>
                          {addressCountry === 'Việt Nam' ? (
                            <AppSelect
                              id='address_province'
                              value={addressProvince}
                              searchable
                              placeholder={en ? 'Select province / city' : 'Chọn tỉnh / thành phố'}
                              searchPlaceholder={en ? 'Search province / city...' : 'Tìm tỉnh / thành phố...'}
                              emptyText={en ? 'No matching province' : 'Không tìm thấy tỉnh / thành phố'}
                              options={VN_PROVINCES.map(p => ({ value: p.name, label: p.name }))}
                              onChange={val => {
                                setAddressProvince(val)
                                setAddressWard('')
                              }}
                            />
                          ) : (
                            <Input
                              id='address_province'
                              className='ed-field'
                              value={addressProvince}
                              onChange={e => setAddressProvince(e.target.value)}
                              placeholder={en ? 'Enter city / state' : 'Nhập bang / thành phố'}
                            />
                          )}
                        </div>
                        <div className='space-y-1.5'>
                          <Label htmlFor='address_ward' className='text-xs text-muted-foreground'>
                            {addressCountry === 'Việt Nam'
                              ? (en ? 'Ward / Commune' : 'Phường / Xã')
                              : (en ? 'District / Area' : 'Khu vực / Quận')}
                          </Label>
                          {addressCountry === 'Việt Nam' && (selectedProvinceObj?.wards.length ?? 0) > 0 ? (
                            <AppSelect
                              id='address_ward'
                              value={addressWard}
                              searchable
                              disabled={!selectedProvinceObj}
                              placeholder={selectedProvinceObj
                                ? (en ? 'Select ward / commune' : 'Chọn phường / xã')
                                : (en ? 'Select province first' : 'Chọn tỉnh / TP trước')}
                              searchPlaceholder={en ? 'Search ward / commune...' : 'Tìm phường / xã...'}
                              emptyText={en ? 'No matching ward' : 'Không tìm thấy phường / xã'}
                              options={(selectedProvinceObj?.wards ?? []).map(w => ({ value: w, label: w }))}
                              onChange={val => setAddressWard(val)}
                            />
                          ) : (
                            <Input
                              id='address_ward'
                              className='ed-field'
                              value={addressWard}
                              onChange={e => setAddressWard(e.target.value)}
                              placeholder={en ? 'Enter district / area' : 'Nhập khu vực'}
                            />
                          )}
                        </div>
                        <div className='space-y-1.5'>
                          <Label htmlFor='address_street' className='text-xs text-muted-foreground'>{en ? 'House number, street' : 'Số nhà, tên đường'}</Label>
                          <Input
                            id='address_street'
                            className='ed-field'
                            value={addressStreet}
                            onChange={e => setAddressStreet(e.target.value)}
                            placeholder={en ? 'e.g. 25 Le Loi St' : 'VD: 25 đường Lê Lợi'}
                          />
                        </div>
                      </div>
                    </div>
                  </>}
                </section>
                <section className='space-y-4 md:border-l md:border-border/60 md:pl-6'>
                  <div className='border-b border-border/60 pb-1'>
                    <h2 className='text-sm font-semibold text-orange-700 dark:text-orange-300'>{en ? 'Emergency Contact' : 'Người nhà / liên hệ khẩn cấp'}</h2>
                  </div>
                  <Field
                    name='contact_name'
                    label={unidentifiedPatient ? (en ? 'Guardian full name' : 'Họ tên người giám hộ') : (en ? 'Contact name (optional)' : 'Họ tên người nhà (tùy chọn)')}
                    placeholder='Nguyễn Văn Bình'
                    pattern='[\p{L}]+(?:[\s-][\p{L}]+)*'
                    title={en ? 'Letters, spaces, and hyphens only' : 'Chỉ dùng chữ cái, khoảng trắng và dấu nối'}
                    required={unidentifiedPatient}
                  />
                  <Field
                    name='contact_phone'
                    label={unidentifiedPatient ? (en ? 'Guardian phone' : 'Số điện thoại người giám hộ') : (en ? 'Contact phone' : 'Điện thoại người liên hệ')}
                    type='tel'
                    placeholder='0912 345 678'
                    pattern='0[0-9]{9,10}'
                    title={en ? 'Phone must start with 0 and contain 10–11 digits' : 'Số điện thoại phải bắt đầu bằng 0 và gồm 10–11 chữ số'}
                    className='max-w-sm'
                    required={unidentifiedPatient}
                  />
                  {unidentifiedPatient && <Field name='contact_national_id' label={en ? 'Guardian national ID' : 'Số CCCD người giám hộ'} placeholder={en ? '9–12 digits' : '9–12 chữ số'} pattern='[0-9]{9,12}' title={en ? 'Enter 9–12 digits' : 'CCCD phải gồm 9–12 chữ số'} maxLength={12} required />}
                </section>
              </div>
            )}
            <div className='border-b border-border/60 pb-1 md:col-span-2'>
              <h2 className='text-sm font-semibold text-sky-700 dark:text-sky-300'>{en ? 'Visit Details' : 'Thông tin tiếp nhận'}</h2>
            </div>
            <div className='space-y-2'>
              <Label htmlFor='chief_complaint'>
                {en ? 'Chief complaint' : 'Lý do đến khám'} <span className='text-destructive' aria-hidden='true'>*</span>
              </Label>
              <Textarea className='ed-field min-h-[88px]' id='chief_complaint' name='chief_complaint' placeholder={en ? 'Describe reason for emergency visit...' : 'Mô tả lý do người bệnh đến khám...'} required minLength={2} maxLength={2000} />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='medical_history'>{en ? 'Medical history' : 'Tiền sử bệnh'}</Label>
              <Textarea
                className='ed-field min-h-[88px]'
                id='medical_history'
                name='medical_history'
                maxLength={4000}
                placeholder={en ? 'Chronic conditions, allergies, current medications (if any)' : 'Bệnh nền, dị ứng, thuốc đang dùng hoặc tiền sử liên quan (nếu có)'}
              />
            </div>
            <div className='space-y-2 md:col-span-2'>
              <Label htmlFor='transport_mode'>{en ? 'Arrival mode' : 'Phương thức đến'}</Label>
              <AppSelect
                id='transport_mode'
                name='transport_mode'
                value={transportMode}
                className='max-w-sm'
                options={[
                  { value: 'walk-in', label: en ? 'Walk-in' : 'Tự đến' },
                  { value: 'ambulance', label: en ? 'Ambulance' : 'Xe cấp cứu' },
                  { value: 'transfer', label: en ? 'Facility transfer' : 'Chuyển từ cơ sở khác' }
                ]}
                onChange={setTransportMode}
              />
            </div>
          </div>
        </div>
        <div className='shrink-0 border-t border-border/60 bg-card px-4 py-3 sm:px-6'>
          <div className='flex w-full flex-wrap items-center justify-between gap-3'>
            <div className='min-w-0 flex-1'>
              {error && <Message text={error} error />}
            </div>
            <Button type='submit' disabled={busy} className='h-10 rounded-xl px-5'>
              {busy ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Save intake → enter vitals' : 'Lưu tiếp nhận → nhập sinh hiệu')}
            </Button>
          </div>
        </div>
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
  title,
  maxLength,
  defaultValue,
  readOnly
}: {
  name: string
  label: string
  required?: boolean
  type?: string
  min?: number
  max?: number | string
  className?: string
  placeholder?: string
  pattern?: string
  title?: string
  maxLength?: number
  defaultValue?: string
  readOnly?: boolean
}) {
  const locale = useLocale()
  const en = locale === 'en'
  const [validationMessage, setValidationMessage] = useState('')

  function validate(value: string) {
    if (required && !value.trim()) return en ? 'This field is required.' : 'Vui lòng nhập trường này.'

    if (type === 'number' && value) {
      const number = Number(value)

      if (min !== undefined && number < min) return en ? `Minimum value is ${min}.` : `Giá trị tối thiểu là ${min}.`
      if (typeof max === 'number' && number > max) return en ? `Maximum value is ${max}.` : `Giá trị tối đa là ${max}.`
    }

    if (type === 'date' && value && typeof max === 'string' && value > max) {
      return en ? 'Date of birth cannot be in the future.' : 'Ngày sinh không được vượt quá ngày hiện tại.'
    }

    if (pattern && value) {
      try {
        if (!new RegExp(`^(?:${pattern})$`, 'u').test(value.trim())) return title ?? (en ? 'Invalid format.' : 'Giá trị chưa đúng định dạng.')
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
        defaultValue={defaultValue}
        readOnly={readOnly}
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
