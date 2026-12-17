'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  Plus,
  LayoutGrid,
  List,
  ChevronDown,
  MoreVertical,
  Search,
  Eye,
  Pencil,
  Trash2,
  LockKeyhole,
  LockKeyholeOpen,
  KeyRound,
  Stethoscope,
  UserPlus,
  UserCheck,
  UserCog,
  ArrowUpRight,
  Mail,
  Send
} from 'lucide-react'
import { toast } from 'sonner'
import { ResponsiveContainer, Tooltip, Treemap } from 'recharts'

import { cn } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuGroup,
  DropdownMenuItem
} from '@/components/ui/dropdown-menu'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import { api, ApiError } from '@/lib/api'
import { getAccountLabel, getRoleLabel, useLocale, type Locale } from '@/lib/i18n'
import type { Role } from './types'
import type { StaffCatalog, StaffDirectory, StaffRecord } from './staff-models'
import { accountLabels, initials } from './staff-models'
import { staffGroups } from './staff-groups'
import { getStaffAvatarUrl } from '@/lib/avatar'

type StaffDisplay = 'grid' | 'list'

const staffDisplayKey = 'triageflow:staff-display'
const staffDisplayEvent = 'staff:display-change'
let staffDisplayMemory: StaffDisplay = 'grid'

function getStaffDisplay(): StaffDisplay {
  try {
    return window.localStorage.getItem(staffDisplayKey) === 'list' ? 'list' : 'grid'
  } catch {
    return staffDisplayMemory
  }
}

function subscribeStaffDisplay(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === staffDisplayKey) onChange()
  }

  window.addEventListener(staffDisplayEvent, onChange)
  window.addEventListener('storage', onStorage)

  return () => {
    window.removeEventListener(staffDisplayEvent, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

function setStaffDisplay(display: StaffDisplay) {
  staffDisplayMemory = display

  try {
    window.localStorage.setItem(staffDisplayKey, display)
  } catch {
    // The current page still works if browser storage is unavailable.
  }

  window.dispatchEvent(new Event(staffDisplayEvent))
}

const staffStatsCards = [
  {
    role: 'doctor' as const,
    slug: 'bac-si',
    icon: Stethoscope,
    badgeBg: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
    subtitle: { vi: 'Tài khoản bác sĩ', en: 'ED Physicians' }
  },
  {
    role: 'nurse' as const,
    slug: 'dieu-duong',
    icon: UserPlus,
    badgeBg: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
    subtitle: { vi: 'Đội ngũ điều dưỡng', en: 'Nursing Team' }
  },
  {
    role: 'manager' as const,
    slug: 'quan-ly',
    icon: UserCheck,
    badgeBg: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
    subtitle: { vi: 'Quản lý hoạt động khoa', en: 'Department Managers' }
  },
  {
    role: 'admin' as const,
    slug: 'quan-tri',
    icon: UserCog,
    badgeBg: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
    subtitle: { vi: 'Quản trị hệ thống', en: 'System Admins' }
  }
]

function FilterMenu({
  label,
  value,
  choices,
  onChange,
  width = 'w-36'
}: {
  label: string
  value: string
  choices: { code: string; label: string }[]
  onChange: (value: string) => void
  width?: string
}) {
  const en = useLocale() === 'en'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='outline'
            className={`relative h-11 shrink-0 justify-between ${width}`}
            aria-label={`${label}: ${choices.find(item => item.code === value)?.label ?? (en ? 'All' : 'Tất cả')}`}
          />
        }
      >
        {label}
        {value !== 'all' && value !== 'asc' && (
          <span aria-hidden='true' className='bg-primary absolute right-9 size-1.5 rounded-full' />
        )}
        <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='start' className='min-w-48'>
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {choices.map(item => (
            <DropdownMenuRadioItem key={item.code} value={item.code}>
              {item.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function StaffDistributionChart({ counts }: { counts: Record<string, number> }) {
  const locale = useLocale()
  const en = locale === 'en'

  const staffGroupsForChart = [
    { role: 'doctor', label: getRoleLabel('doctor', locale), color: '#087f79' },
    { role: 'nurse', label: getRoleLabel('nurse', locale), color: '#2b8d88' },
    { role: 'manager', label: getRoleLabel('manager', locale), color: '#4d9d99' },
    { role: 'admin', label: getRoleLabel('admin', locale), color: '#70adaa' }
  ]

  const data = staffGroupsForChart.map(group => ({
    name: group.label,
    value: counts[group.role] ?? 0,
    fill: group.color
  }))

  const renderTreemapCell = (props: {
    x?: number
    y?: number
    width?: number
    height?: number
    name?: string
    value?: number
    fill?: string
    payload?: { name?: string; value?: number; fill?: string }
  }) => {
    const { x = 0, y = 0, width = 0, height = 0, name, value: rawValue, fill, payload } = props
    const label = name ?? payload?.name ?? ''
    const value = rawValue ?? payload?.value ?? 0
    const cellFill = fill ?? payload?.fill ?? '#087f79'

    return (
      <g>
        <rect x={x} y={y} width={width} height={height} fill={cellFill} stroke='var(--background)' />
        {width > 55 && height > 24 && (
          <text
            x={x + 8}
            y={y + 19}
            fill='white'
            fontFamily='Arial, sans-serif'
            fontSize={12}
            fontWeight={700}
            style={{ paintOrder: 'stroke', stroke: 'rgba(0, 0, 0, 0.08)', strokeWidth: 0.5 }}
          >
            {label}
          </text>
        )}
        {width > 55 && height > 40 && (
          <text
            x={x + 8}
            y={y + 36}
            fill='white'
            fontFamily='Arial, sans-serif'
            fontSize={12}
            fontWeight={700}
          >
            {value}
          </text>
        )}
      </g>
    )
  }

  return (
    <div className='h-28 w-full overflow-hidden rounded-2xl xl:h-full'>
      <ResponsiveContainer width='100%' height='100%' initialDimension={{ width: 600, height: 96 }}>
        <Treemap
          data={data}
          dataKey='value'
          stroke='var(--background)'
          aspectRatio={1.8}
          animationDuration={500}
          animationEasing='linear'
          content={renderTreemapCell}
        >
          <Tooltip
            formatter={(value, _name, item) => [`${value} ${en ? 'staff' : 'nhân sự'}`, item?.payload?.name ?? (en ? 'Group' : 'Nhóm')]}
            contentStyle={{ borderRadius: 8, border: '1px solid var(--border)' }}
          />
        </Treemap>
      </ResponsiveContainer>
    </div>
  )
}

function formatStartDate(value: string | null, locale: Locale = 'vi'): string {
  if (!value) return '—'

  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date)
}

export function StaffPanel({ canWrite, canManageEmail = false, staffRole }: { canWrite: boolean; canManageEmail?: boolean; staffRole?: Role }) {
  const locale = useLocale()
  const en = locale === 'en'
  const pathname = usePathname()
  const basePath = `/${pathname.split('/')[1]}/nguoi-dung`
  const group = staffGroups.find(item => item.role === staffRole)
  const [catalog, setCatalog] = useState<StaffCatalog | null>(null)
  const [directory, setDirectory] = useState<StaffDirectory | null>(null)
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [department, setDepartment] = useState('all')
  const [profession, setProfession] = useState('all')
  const [sort, setSort] = useState('asc')
  const [page, setPage] = useState(0)
  const display = useSyncExternalStore(subscribeStaffDisplay, getStaffDisplay, () => 'grid')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [resetTarget, setResetTarget] = useState<StaffRecord | null>(null)
  const [emailTarget, setEmailTarget] = useState<StaffRecord | null>(null)
  const [emailHistory, setEmailHistory] = useState<{ campaign_id: string; subject: string; created_at: string; status: string }[]>([])
  const [emailPreview, setEmailPreview] = useState<{ id: string; subject: string; html_body: string } | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const limit = 20

  useEffect(() => {
    const controller = new AbortController()

    api<StaffCatalog>('/api/v1/users/catalog', { signal: controller.signal })
      .then(setCatalog)
      .catch(error => {
        if (!controller.signal.aborted) setError(error.message)
      })

    return () => controller.abort()
  }, [])

  useEffect(() => {
    const refresh = () => {
      setLoading(true)
      setRevision(value => value + 1)
    }

    window.addEventListener('app:refresh', refresh)

    return () => window.removeEventListener('app:refresh', refresh)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(query.trim())
      setPage(0)
    }, 300)

    return () => window.clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ q: search, sort, limit: String(limit), offset: String(page * limit) })

    if (staffRole) params.set('group', staffRole)
    if (status !== 'all') params.set('status', status)
    if (department !== 'all') params.set('department', department)
    if (profession !== 'all') params.set('profession', profession)
    api<StaffDirectory>(`/api/v1/users/directory?${params}`, { signal: controller.signal })
      .then(data => {
        setDirectory(data)
        setError('')
        setLoading(false)
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setError(error.message)
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [search, sort, page, staffRole, status, department, profession, revision])

  function filter(setter: (value: string) => void, value: string) {
    setLoading(true)
    setPage(0)
    setter(value)
  }

  async function toggle(person: StaffRecord) {
    if (busy) return
    setBusy(true)

    try {
      await api(`/api/v1/users/${person.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ account_status: person.is_active ? 'locked' : 'active' })
      })
      toast.success(person.is_active ? (en ? 'Account locked' : 'Đã tạm khóa tài khoản') : (en ? 'Account activated' : 'Đã kích hoạt tài khoản'))
      setLoading(true)
      setRevision(value => value + 1)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to update account' : 'Không cập nhật được tài khoản'))
    } finally {
      setBusy(false)
    }
  }

  async function remove(person: StaffRecord) {
    if (!window.confirm(en ? `Delete staff member ${person.full_name}?` : `Xóa nhân sự ${person.full_name}?`)) return

    setBusy(true)

    try {
      await api(`/api/v1/users/${person.id}`, { method: 'DELETE' })
      toast.success(en ? 'Staff member deleted' : 'Đã xóa nhân sự')
      setRevision(value => value + 1)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to delete staff member' : 'Không thể xóa nhân sự'))
    } finally {
      setBusy(false)
    }
  }

  async function resetPassword() {
    if (!resetTarget || busy) return
    setBusy(true)

    try {
      await api(`/api/v1/users/${resetTarget.id}/reset-password`, { method: 'POST' })
      toast.success(en ? 'Temporary password sent to staff email' : 'Đã gửi mật khẩu tạm thời đến email nhân sự')
      setResetTarget(null)
    } catch (error) {
      toast.error(
        error instanceof ApiError && error.status === 503
          ? (en ? 'Unable to send email. Current password remains unchanged.' : 'Không gửi được email. Mật khẩu hiện tại vẫn được giữ nguyên.')
          : error instanceof Error
            ? error.message
            : (en ? 'Unable to reset password' : 'Không thể cấp lại mật khẩu')
      )
    } finally {
      setBusy(false)
    }
  }

  async function openEmailHistory(person: StaffRecord) {
    setEmailTarget(person)
    setEmailPreview(null)

    try {
      setEmailHistory(await api(`/api/v1/users/${person.id}/email-deliveries`))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : (en ? 'Unable to load email history' : 'Không tải được lịch sử email'))
      setEmailTarget(null)
    }
  }

  async function previewEmail(campaignId: string) {
    try {
      const campaign = await api<{ id: string; subject: string; html_body: string }>(`/api/v1/email-campaigns/${campaignId}`)

      setEmailPreview(campaign)
    } catch (error) { toast.error(error instanceof Error ? error.message : (en ? 'Unable to load email content' : 'Không tải được nội dung email')) }
  }

  async function resendEmail() {
    if (!emailTarget || !emailPreview || busy) return
    if (!window.confirm(en ? `Resend "${emailPreview.subject}" to ${emailTarget.email}?` : `Gửi lại “${emailPreview.subject}” đến ${emailTarget.email}?`)) return
    setBusy(true)

    try {
      const response = await fetch(`/api/backend/api/v1/users/${emailTarget.id}/email-deliveries/${emailPreview.id}/resend`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store'
      })

      if (!response.ok) throw new Error(en ? 'Unable to resend email. Please try again.' : 'Không gửi lại được email. Vui lòng thử lại.')
      toast.success(en ? `Queued individual resend to ${emailTarget.email}` : `Đã xếp email gửi riêng đến ${emailTarget.email}`)
      setEmailTarget(null)
    } catch (error) { toast.error(error instanceof Error ? error.message : (en ? 'Unable to resend email' : 'Không gửi lại được email')) }
    finally { setBusy(false) }
  }

  const professionName = (person: StaffRecord) => {
    const raw = catalog?.professions.find(item => item.code === person.professional_role)?.label

    if (en && person.professional_role) return getRoleLabel(person.professional_role, locale)

    return raw ?? (en ? 'Not specified' : 'Chưa bổ sung')
  }

  const roleName = (person: StaffRecord) =>
    en
      ? getRoleLabel(person.role, locale)
      : (catalog?.system_roles.find(item => item.code === person.role)?.label ?? getRoleLabel(person.role, locale))

  const profileUrl = (person: StaffRecord) => `${basePath}/ho-so/${person.id}`
  const newUrl = `${basePath}/them-moi${staffRole === 'doctor' || staffRole === 'nurse' ? `?profession=${staffRole}` : ''}`
  const people = directory?.items ?? []

  const portrait = (person: StaffRecord, large = false) => {
    const avatarUrl = getStaffAvatarUrl(person)

    return (
      <Avatar className={large ? 'size-16' : 'size-10'}>
        {avatarUrl && <AvatarImage src={avatarUrl} alt={person.full_name} />}
        <AvatarFallback className='bg-primary/10 text-primary' aria-hidden='true'>
          {initials(person.full_name)}
        </AvatarFallback>
      </Avatar>
    )
  }

  const accountBadge = (person: StaffRecord) => {
    const isActive = person.is_active && person.account_status === 'active'

    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium',
          isActive
            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
            : 'bg-muted text-muted-foreground'
        )}
      >
        <span
          className={cn(
            'size-1.5 rounded-full',
            isActive ? 'bg-emerald-500' : 'bg-muted-foreground/50'
          )}
        />
        {getAccountLabel(person.account_status, locale)}
      </span>
    )
  }

  const actions = (person: StaffRecord) => (
    <div className='flex items-center justify-center gap-1'>
      <Button
        variant='ghost'
        size='icon'
        className='whitespace-nowrap'
        nativeButton={false}
        render={<Link href={profileUrl(person)} />}
        aria-label={en ? `View profile for ${person.full_name}` : `Xem hồ sơ ${person.full_name}`}
      >
        <Eye />
      </Button>
      {canWrite && <Button
        variant='ghost'
        size='icon'
        aria-label={en ? `Delete ${person.full_name}` : `Xóa ${person.full_name}`}
        disabled={busy}
        onClick={() => void remove(person)}
      >
        <Trash2 />
      </Button>}
      {(canWrite || canManageEmail) && <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant='ghost' size='icon' aria-label={en ? `Actions for ${person.email}` : `Thao tác ${person.email}`} disabled={busy} />}
        >
          <MoreVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-52'>
          <DropdownMenuGroup>
            {canWrite && <DropdownMenuItem render={<Link href={profileUrl(person)} />}>
              <Pencil />
              {en ? 'Edit' : 'Chỉnh sửa'}
            </DropdownMenuItem>}
            {canWrite && <DropdownMenuItem disabled={busy} onClick={() => void toggle(person)}>
              {person.is_active ? <LockKeyhole /> : <LockKeyholeOpen />}
              {person.is_active ? (en ? 'Lock Account' : 'Tạm khóa') : (en ? 'Activate' : 'Kích hoạt')}
            </DropdownMenuItem>}
            {canWrite && <DropdownMenuItem disabled={busy} onClick={() => setResetTarget(person)}><KeyRound /> {en ? 'Reset Password' : 'Cấp lại mật khẩu'}</DropdownMenuItem>}
            {canManageEmail && <DropdownMenuItem disabled={busy} onClick={() => void openEmailHistory(person)}><Mail /> {en ? 'Resend Email' : 'Gửi lại email'}</DropdownMenuItem>}
            {canWrite && <DropdownMenuItem variant='destructive' disabled={busy} onClick={() => void remove(person)}>
              <Trash2 />
              {en ? 'Delete' : 'Xóa'}
            </DropdownMenuItem>}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>}
    </div>
  )

  return (
    <div className='flex min-h-0 flex-1 flex-col gap-6'>
      {!group && (
        <div className='grid items-stretch gap-4 xl:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]'>
          <StaffDistributionChart counts={directory?.counts ?? {}} />
          <div className='grid grid-cols-2 gap-3 sm:grid-cols-4'>
            {staffStatsCards.map(({ role, slug, icon: Icon, badgeBg, subtitle }) => {
              const roleLabel = getRoleLabel(role, locale)

              return (
                <div
                  key={role}
                  className='flex flex-col justify-between rounded-2xl border border-border/60 bg-card p-3 transition-colors hover:border-primary/40 hover:bg-card/90'
                >
                  <Link
                    href={`${basePath}/${slug}`}
                    className='group flex h-full flex-col justify-between outline-none'
                  >
                    <div className='flex items-center justify-between gap-1'>
                      <span className='truncate text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground sm:text-sm'>
                        {roleLabel}
                      </span>
                      <div
                        className={cn(
                          'flex size-8 shrink-0 items-center justify-center rounded-lg',
                          badgeBg
                        )}
                      >
                        <Icon className='size-4' strokeWidth={1.8} />
                      </div>
                    </div>
                    <div className='mt-1.5 flex flex-wrap items-baseline gap-1.5'>
                      <span className='text-xl font-bold tracking-tight text-foreground sm:text-2xl'>
                        {directory?.counts[role] ?? 0}
                      </span>
                    </div>
                    <span className='mt-0.5 truncate text-[11px] text-muted-foreground'>
                      {subtitle[locale]}
                    </span>
                    <span className='sr-only'>{en ? `View ${roleLabel} list` : `Xem danh sách ${roleLabel}`}</span>
                  </Link>
                </div>
              )
            })}
          </div>
        </div>
      )}
      <div className='grid items-center gap-3 xl:grid-cols-[auto_minmax(0,1fr)_auto]'>
        <div className='flex flex-wrap items-center gap-3'>
          <FilterMenu
            label={en ? 'Filter' : 'Bộ lọc'}
            value={status}
            choices={[
              { code: 'all', label: en ? 'All' : 'Tất cả' },
              ...Object.keys(accountLabels).map(code => ({ code, label: getAccountLabel(code, locale) }))
            ]}
            onChange={value => filter(setStatus, value)}
            width='w-32'
          />
          <FilterMenu
            label={en ? 'Sort by' : 'Sắp xếp theo'}
            value={sort}
            choices={[
              { code: 'asc', label: en ? 'Name A–Z' : 'Tên A–Z' },
              { code: 'desc', label: en ? 'Name Z–A' : 'Tên Z–A' }
            ]}
            onChange={value => filter(setSort, value)}
            width='w-44'
          />
          <div
            role='group'
            aria-label={en ? 'Staff view layout' : 'Kiểu hiển thị nhân sự'}
            className='order-first flex h-11 shrink-0 gap-1 rounded-lg border p-1'
          >
            <Button
              variant={display === 'grid' ? 'secondary' : 'ghost'}
              size='icon'
              className='size-9'
              aria-label={en ? 'Grid view' : 'Hiển thị dạng lưới'}
              aria-pressed={display === 'grid'}
              onClick={() => setStaffDisplay('grid')}
            >
              <LayoutGrid />
            </Button>
            <Button
              variant={display === 'list' ? 'secondary' : 'ghost'}
              size='icon'
              className='size-9'
              aria-label={en ? 'List view' : 'Hiển thị dạng danh sách'}
              aria-pressed={display === 'list'}
              onClick={() => setStaffDisplay('list')}
            >
              <List />
            </Button>
          </div>
          <FilterMenu
            label={en ? 'Department' : 'Khoa/phòng'}
            value={department}
            choices={[
              { code: 'all', label: en ? 'All departments' : 'Tất cả khoa/phòng' },
              ...(catalog?.departments ?? []).map(value => ({ code: value, label: value }))
            ]}
            onChange={value => filter(setDepartment, value)}
            width='w-40'
          />
          {!['doctor', 'nurse'].includes(staffRole ?? '') && (
            <FilterMenu
              label={en ? 'Profession' : 'Nghề nghiệp'}
              value={profession}
              choices={[
                { code: 'all', label: en ? 'All professions' : 'Tất cả nghề nghiệp' },
                ...(catalog?.professions ?? []).map(item => ({
                  code: item.code,
                  label: en ? getRoleLabel(item.code, locale) : item.label
                }))
              ]}
              onChange={value => filter(setProfession, value)}
              width='w-40'
            />
          )}
        </div>
        {canWrite && (
          <Button className='h-11' nativeButton={false} render={<Link href={newUrl} />}>
            <Plus />
            {staffRole === 'doctor'
              ? (en ? 'Add Doctor' : 'Thêm bác sĩ')
              : staffRole === 'nurse'
                ? (en ? 'Add Nurse' : 'Thêm điều dưỡng')
                : (en ? 'Add Staff' : 'Thêm nhân sự')}
          </Button>
        )}
      </div>
      <p role='status' className='text-muted-foreground -mt-1 text-sm'>
        {loading ? (en ? 'Loading staff…' : 'Đang tải nhân sự…') : `${directory?.total ?? 0} ${en ? 'staff members' : 'nhân sự'}`}
      </p>
      <div className='relative min-w-0'>
        <Label htmlFor='staff-search' className='sr-only'>
          {en ? 'Search staff' : 'Tìm nhân sự'}
        </Label>
        <Search className='text-muted-foreground absolute top-3.5 left-3 size-4' />
        <Input
          id='staff-search'
          className='h-11 pl-9 focus-visible:border-primary focus-visible:ring-0'
          placeholder={en ? 'Search by name, email, staff code, phone…' : 'Tìm tên, email, mã nhân viên, số điện thoại…'}
          value={query}
          onChange={e => {
            if (e.target.value.trim() !== search) setLoading(true)
            setQuery(e.target.value)
          }}
        />
      </div>
      {error && (
        <p role='alert' className='bg-destructive/5 text-destructive rounded-lg p-4'>
          {error}
        </p>
      )}
      {loading ? (
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {[1, 2, 3].map(key => (
            <Skeleton key={key} className='h-48 rounded-xl' />
          ))}
        </div>
      ) : display === 'grid' ? (
        <section aria-label={en ? 'Staff directory' : 'Danh sách nhân sự'} className='grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'>
          {people.map(person => (
            <div
              key={person.id}
              className='group flex flex-col rounded-[25px] border border-zinc-200/70 bg-white p-4.5 shadow-xs transition-all duration-200 hover:border-zinc-300 hover:shadow-md sm:p-5 dark:border-zinc-800 dark:bg-zinc-950'
            >
              {/* Header: Avatar, tên, email & nút 3 chấm */}
              <div className='flex items-center justify-between gap-2'>
                <div className='flex items-center gap-3 min-w-0'>
                  {portrait(person, false)}
                  <div className='min-w-0'>
                    <h2 className='text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-100 truncate' title={person.full_name}>
                      {person.full_name}
                    </h2>
                    <p className='mt-0.5 truncate text-xs text-zinc-400 dark:text-zinc-500' title={person.email || undefined}>
                      {person.email?.trim() || (en ? 'Not updated' : 'Chưa cập nhật')}
                    </p>
                  </div>
                </div>
                {canWrite ? <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant='ghost'
                        size='icon'
                        className='size-8 shrink-0 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        aria-label={en ? `Actions for ${person.full_name}` : `Thao tác ${person.full_name}`}
                        disabled={busy}
                      />
                    }
                  >
                    <MoreVertical className='size-4' />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align='end' className='w-48 rounded-xl'>
                    <DropdownMenuGroup>
                      <DropdownMenuItem render={<Link href={profileUrl(person)} />}>
                        <Eye className='size-4' />
                        {en ? 'View Profile' : 'Xem hồ sơ'}
                      </DropdownMenuItem>
                      <DropdownMenuItem render={<Link href={profileUrl(person)} />}>
                        <Pencil className='size-4' />
                        {en ? 'Edit' : 'Chỉnh sửa'}
                      </DropdownMenuItem>
                      <DropdownMenuItem disabled={busy} onClick={() => void toggle(person)}>
                        {person.is_active ? <LockKeyhole className='size-4' /> : <LockKeyholeOpen className='size-4' />}
                        {person.is_active ? (en ? 'Lock Account' : 'Tạm khóa') : (en ? 'Activate' : 'Kích hoạt')}
                      </DropdownMenuItem>
                      {canWrite && <DropdownMenuItem disabled={busy} onClick={() => setResetTarget(person)}><KeyRound className='size-4' /> {en ? 'Reset Password' : 'Cấp lại mật khẩu'}</DropdownMenuItem>}
                      <DropdownMenuItem
                        variant='destructive'
                        disabled={busy}
                        onClick={() => void remove(person)}
                      >
                        <Trash2 className='size-4' />
                        {en ? 'Delete Staff' : 'Xóa nhân sự'}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu> : <Button variant='ghost' size='icon' nativeButton={false} render={<Link href={profileUrl(person)} />} aria-label={en ? `View profile for ${person.full_name}` : `Xem hồ sơ ${person.full_name}`}><Eye className='size-4' /></Button>}
              </div>

              {/* Pill Badges (Tags phong cách Design, Brand, Product) */}
              <div className='mt-4 flex flex-wrap items-center gap-1.5'>
                {(person.account_status === 'locked' || !person.is_active) && (
                  <span className='inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300'>
                    <LockKeyhole className='size-3.5' />
                    {en ? 'Locked' : 'Đã khóa'}
                  </span>
                )}
                <span className='inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'>
                  {professionName(person)}
                </span>
                {person.specialty && (
                  <span className='inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'>
                    {person.specialty}
                  </span>
                )}
                <span className='inline-flex items-center rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'>
                  {person.department ?? (en ? 'Emergency Department' : 'Khoa Cấp cứu')}
                </span>
              </div>

              <div className='mt-auto flex flex-wrap items-center justify-between gap-2 pt-4'>
                <span className='text-xs text-zinc-500 dark:text-zinc-400'>
                  {en ? 'Joined ' : 'Vào làm '}{formatStartDate(person.start_date, locale) === '—' ? (en ? 'Not updated' : 'Chưa cập nhật') : formatStartDate(person.start_date, locale)}
                </span>
                <Button
                  variant='outline'
                  size='sm'
                  nativeButton={false}
                  render={<Link href={profileUrl(person)} aria-label={en ? `View profile for ${person.full_name}` : `Xem hồ sơ ${person.full_name}`} />}
                  className='rounded-full px-4'
                >
                  {en ? 'View' : 'Xem'} <ArrowUpRight className='size-4' />
                </Button>
              </div>
            </div>
          ))}
        </section>
      ) : (
        <section aria-label={en ? 'Staff directory' : 'Danh sách nhân sự'}>
          <Card className='gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0'>
            <Table className='min-w-180 [&_td]:px-4 [&_th]:px-4'>
              <TableHeader className='bg-muted/25'>
                <TableRow>
                  <TableHead className='h-14 font-semibold'>{en ? 'Staff' : 'Nhân sự'}</TableHead>
                  <TableHead className='font-semibold'>{en ? 'Profession' : 'Nghề nghiệp'}</TableHead>
                  <TableHead className='font-semibold'>{en ? 'Start Date' : 'Ngày vào làm'}</TableHead>
                  <TableHead className='font-semibold'>{en ? 'Access Role' : 'Quyền truy cập'}</TableHead>
                  <TableHead className='font-semibold'>{en ? 'Status' : 'Trạng thái'}</TableHead>
                  <TableHead className='text-center font-semibold'>{en ? 'Actions' : 'Thao tác'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {people.map(person => {
                  return (
                    <TableRow key={person.id} className='transition-colors hover:bg-muted/20 [&>td]:py-5'>
                      <TableCell>
                        <div className='flex items-center gap-3'>
                          {portrait(person)}
                          <div>
                            <span className='font-medium'>{person.full_name}</span>
                            <p className='text-muted-foreground mt-0.5 text-xs'>{person.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p>{professionName(person)}</p>
                        <p className='text-muted-foreground mt-1 text-xs'>{person.specialty ?? (en ? 'Not specified' : 'Chưa bổ sung')}</p>
                      </TableCell>
                      <TableCell>
                        {formatStartDate(person.start_date, locale)}
                      </TableCell>
                      <TableCell>{roleName(person)}</TableCell>
                      <TableCell>{accountBadge(person)}</TableCell>
                      <TableCell>{actions(person)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}
      {!loading && !error && people.length === 0 && (
        <div className='text-muted-foreground bg-muted/30 rounded-xl p-10 text-center'>{en ? 'No matching staff found.' : 'Không có nhân sự phù hợp.'}</div>
      )}
      <div className='mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4'>
        <span className='text-muted-foreground text-sm'>
          {en ? `Page ${page + 1} of ${Math.max(1, Math.ceil((directory?.total ?? 0) / limit))}` : `Trang ${page + 1} / ${Math.max(1, Math.ceil((directory?.total ?? 0) / limit))}`}
        </span>
        <div className='flex gap-2'>
          <Button
            variant='outline'
            disabled={loading || page === 0}
            onClick={() => {
              setLoading(true)
              setPage(page - 1)
            }}
          >
            {en ? 'Previous' : 'Trước'}
          </Button>
          <Button
            variant='outline'
            disabled={loading || (page + 1) * limit >= (directory?.total ?? 0)}
            onClick={() => {
              setLoading(true)
              setPage(page + 1)
            }}
          >
            {en ? 'Next' : 'Tiếp'}
          </Button>
        </div>
      </div>
      <Dialog open={Boolean(resetTarget)} onOpenChange={open => { if (!open && !busy) setResetTarget(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{en ? 'Reset Password' : 'Cấp lại mật khẩu'}</DialogTitle>
            <DialogDescription>
              {en
                ? `Generate a new temporary password for ${resetTarget?.full_name}. All existing sessions will be signed out and the staff member must change their password on next login. The password will be sent to ${resetTarget?.email}.`
                : `Tạo mật khẩu tạm thời mới cho ${resetTarget?.full_name}. Mọi phiên đăng nhập cũ sẽ hết hiệu lực và nhân sự phải đổi mật khẩu khi đăng nhập lại. Mật khẩu sẽ gửi đến ${resetTarget?.email}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type='button' variant='outline' disabled={busy} onClick={() => setResetTarget(null)}>{en ? 'Cancel' : 'Hủy'}</Button>
            <Button type='button' disabled={busy} onClick={() => void resetPassword()}>{busy ? (en ? 'Sending…' : 'Đang gửi…') : (en ? 'Confirm Reset' : 'Xác nhận cấp lại')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(emailTarget)} onOpenChange={open => { if (!open && !busy) { setEmailTarget(null); setEmailPreview(null) } }}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader><DialogTitle>{en ? 'Resend Email' : 'Gửi lại email'}</DialogTitle><DialogDescription>{en ? `The email will be sent individually to ${emailTarget?.email}. Select a sent email to preview before confirming.` : `Email sẽ được gửi riêng đến ${emailTarget?.email}. Chọn email đã gửi để xem trước nội dung trước khi xác nhận.`}</DialogDescription></DialogHeader>
          {!emailPreview ? <div className='max-h-72 space-y-2 overflow-auto'>{emailHistory.map(item => <button key={item.campaign_id} onClick={() => void previewEmail(item.campaign_id)} className='flex w-full items-center justify-between rounded-lg border p-3 text-left hover:bg-muted'><span><span className='block text-sm font-medium'>{item.subject}</span><span className='text-xs text-muted-foreground'>{new Date(item.created_at).toLocaleString(en ? 'en-GB' : 'vi-VN')} · {item.status}</span></span><Mail className='size-4 text-primary' /></button>)}{!emailHistory.length && <p className='rounded-lg border p-4 text-sm text-muted-foreground'>{en ? 'No campaign emails have been sent to this user.' : 'Chưa có email chiến dịch nào được gửi đến người dùng này.'}</p>}</div> : <div><div className='mb-2 flex items-center justify-between rounded-lg border p-3'><span className='font-medium'>{emailPreview.subject}</span><Button variant='ghost' size='sm' onClick={() => setEmailPreview(null)}>{en ? 'Change email' : 'Đổi email'}</Button></div><iframe title={en ? 'Preview email to resend' : 'Xem trước email sẽ gửi lại'} sandbox='' srcDoc={emailPreview.html_body} className='h-64 w-full rounded-lg border bg-white' /></div>}
          <DialogFooter><Button type='button' variant='outline' disabled={busy} onClick={() => { setEmailTarget(null); setEmailPreview(null) }}>{en ? 'Close' : 'Đóng'}</Button>{emailPreview && <Button type='button' disabled={busy} onClick={() => void resendEmail()}><Send className='mr-2 size-4' />{busy ? (en ? 'Queuing…' : 'Đang xếp hàng…') : (en ? 'Confirm Resend' : 'Xác nhận gửi lại')}</Button>}</DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
