'use client'

import { Fragment, useEffect, useState } from 'react'

import { usePathname } from 'next/navigation'
import { Languages, Wifi, WifiOff } from 'lucide-react'

import { api } from '@/lib/api'
import { ReloadIcon } from '@/components/layout/HeaderIcons'
import ModeToggle from '@/components/layout/ModeToggle'
import LanguageDropdown from '@/components/shared/LanguageDropdown'

import { workspaceContainer } from '@/configs/layoutConfig'
import ProfileDropdown from '@/components/shared/ProfileDropdown'
import { NotificationsDrawer } from '@/components/layout/NotificationsDrawer'
import { SidebarTrigger } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import type { SessionUser } from '@/lib/session'
import type { RealtimeStatus } from '@/hooks/use-ed-realtime'
import { useLocale, type Locale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const labelsByLocale: Record<Locale, Record<string, string>> = {
  vi: {
    apps: 'Apps',
    calendar: 'Calendar',
    mail: 'Mail',
    users: 'Users',
    nurse: 'Điều dưỡng',
    doctor: 'Bác sĩ',
    manager: 'Quản lý khoa',
    admin: 'Quản trị',
    triage: 'Phân loại bệnh nhân',
    'bang-dieu-khien': 'Tổng quan',
    'benh-nhan': 'Bệnh nhân',
    'ho-so-benh-nhan': 'Hồ sơ bệnh nhân',
    'giam-sat-nhan-su': 'Giám sát nhân sự',
    'ca-benh': 'Ca bệnh',
    'hang-doi': 'Hàng đợi',
    giuong: 'Giường ED',
    'ho-tro-ai': 'Hỗ trợ AI',
    'mo-hinh-ai': 'Mô hình AI',
    'quan-ly-email': 'Quản lý Email',
    'tiep-nhan': 'Tiếp nhận',
    moi: 'Tiếp nhận mới',
    'dang-tiep-nhan': 'Đang tiếp nhận',
    'cho-danh-gia': 'Chờ đánh giá',
    'dang-dieu-tri': 'Đang điều trị',
    'da-roi-ed': 'Đã rời ED',
    'luot-cap-cuu': 'Lượt cấp cứu',
    'phan-loai': 'Phân loại',
    'nguoi-dung': 'Nhân sự',
    'them-moi': 'Thêm nhân sự',
    'ho-so': 'Hồ sơ',
    'bac-si': 'Bác sĩ',
    'dieu-duong': 'Điều dưỡng',
    'quan-ly': 'Quản lý khoa',
    'quan-tri': 'Quản trị viên',
    'nhat-ky': 'Nhật ký',
    'canh-bao': 'Cảnh báo',
    'cai-dat': 'Cài đặt',
    'khoa-phong': 'Khoa phòng',
    'nhan-luc': 'Nhân lực',
    'bao-cao': 'Báo cáo',
    pages: 'Trang',
    forms: 'Biểu mẫu',
    datatable: 'Bảng dữ liệu',
    dashboard: 'Dashboard'
  },
  en: {
    apps: 'Apps',
    calendar: 'Calendar',
    mail: 'Mail',
    users: 'Users',
    nurse: 'Nurse',
    doctor: 'Doctor',
    manager: 'Department Manager',
    admin: 'Admin',
    triage: 'Patient Triage',
    'bang-dieu-khien': 'Overview',
    'benh-nhan': 'Patients',
    'ho-so-benh-nhan': 'Patient Medical Records',
    'giam-sat-nhan-su': 'Live Staff Monitoring',
    'ca-benh': 'Cases',
    'hang-doi': 'Queue',
    giuong: 'ED Beds',
    'ho-tro-ai': 'AI Assist',
    'mo-hinh-ai': 'AI Models',
    'quan-ly-email': 'Email Management',
    'tiep-nhan': 'Intake',
    moi: 'New Intake',
    'dang-tiep-nhan': 'In Intake',
    'cho-danh-gia': 'Awaiting Review',
    'dang-dieu-tri': 'In Treatment',
    'da-roi-ed': 'Discharged',
    'luot-cap-cuu': 'Visits',
    'phan-loai': 'Triage',
    'nguoi-dung': 'Staff',
    'them-moi': 'Add Staff',
    'ho-so': 'Profile',
    'bac-si': 'Doctors',
    'dieu-duong': 'Nurses',
    'quan-ly': 'Managers',
    'quan-tri': 'Administrators',
    'nhat-ky': 'Audit Log',
    'canh-bao': 'Alerts',
    'cai-dat': 'Settings',
    'khoa-phong': 'Departments',
    'nhan-luc': 'Workforce',
    'bao-cao': 'Reports',
    pages: 'Pages',
    forms: 'Forms',
    datatable: 'Data Table',
    dashboard: 'Dashboard'
  }
}

function formatSegment(seg: string, locale: Locale): string {
  if (labelsByLocale[locale][seg]) return labelsByLocale[locale][seg]

  return seg
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export default function Header({
  user,
  onLogout,
  realtimeStatus
}: {
  user: SessionUser
  onLogout: () => Promise<void>
  realtimeStatus: RealtimeStatus
}) {
  const locale = useLocale()
  const en = locale === 'en'
  const pathname = usePathname()
  const segments = pathname.split('/').filter(Boolean)
  const role = ['admin', 'doctor', 'nurse', 'manager'].includes(segments[0]) ? segments[0] : user.role
  const isOverview = pathname === `/${role}` || pathname === `/${role}/bang-dieu-khien`

  const [patientNames, setPatientNames] = useState<Record<string, string>>({})
  const [networkSpeed, setNetworkSpeed] = useState<number | null>(null)

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { downlink?: number; addEventListener?: (event: string, listener: () => void) => void; removeEventListener?: (event: string, listener: () => void) => void } }).connection
    const updateSpeed = () => setNetworkSpeed(typeof connection?.downlink === 'number' ? connection.downlink : null)

    updateSpeed()
    connection?.addEventListener?.('change', updateSpeed)

    return () => connection?.removeEventListener?.('change', updateSpeed)
  }, [])

  useEffect(() => {
    const handlePatientInfo = (e: Event) => {
      const data = (e as CustomEvent<{ code?: string; patientCode?: string; name?: string }>).detail

      if (data?.name) {
        const patientName = data.name

        setPatientNames(prev => {
          const next = { ...prev }

          if (data.code) next[data.code] = patientName
          if (data.patientCode) next[data.patientCode] = patientName

          return next
        })
      }
    }

    window.addEventListener('ed:patient-info', handlePatientInfo)

    return () => window.removeEventListener('ed:patient-info', handlePatientInfo)
  }, [])

  useEffect(() => {
    const isPatientRoute = (segments[1] === 'luot-cap-cuu' || segments[1] === 'phan-loai') && segments[2]

    if (isPatientRoute) {
      const rawCode = segments[2]
      const code = decodeURIComponent(rawCode)

      if (!patientNames[code] && !patientNames[rawCode]) {
        api<{ patient_name: string; patient_code?: string; visit_code?: string }>(
          `/api/v1/visits/by-code/${encodeURIComponent(code)}`
        )
          .then(data => {
            if (data?.patient_name) {
              setPatientNames(prev => ({
                ...prev,
                [code]: data.patient_name,
                [rawCode]: data.patient_name,
                ...(data.patient_code ? { [data.patient_code]: data.patient_name } : {}),
                ...(data.visit_code ? { [data.visit_code]: data.patient_name } : {})
              }))
            }
          })
          .catch(() => { })
      }
    }
  }, [segments, patientNames])

  return (
    <header
      className='sticky top-0 z-50 h-[67px] w-full shrink-0 pt-[14px]'
    >
      <div
        aria-hidden='true'
        data-slot='header-backdrop'
        className='pointer-events-none absolute inset-x-0 top-0 -bottom-8'
        style={{
          backgroundColor: 'var(--header-backdrop)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          maskImage: 'linear-gradient(to bottom, black 0%, black 25%, rgba(0, 0, 0, 0.65) 50%, rgba(0, 0, 0, 0.2) 75%, rgba(0, 0, 0, 0.05) 90%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 25%, rgba(0, 0, 0, 0.65) 50%, rgba(0, 0, 0, 0.2) 75%, rgba(0, 0, 0, 0.05) 90%, transparent 100%)'
        }}
      />
      <div className={`${workspaceContainer} relative`}>
        <div
          data-slot='floating-header'
          className='flex h-[53px] w-full min-w-0 items-center justify-between gap-3 py-2 font-sans'
        >
          {/* Left section: Mobile menu and breadcrumbs */}
          <div className='flex min-w-0 items-center gap-1 sm:gap-2'>
            <Tooltip>
              <TooltipTrigger render={<span className='inline-flex md:hidden' />}>
                <SidebarTrigger className='text-foreground bg-card hover:bg-muted [&_svg]:text-foreground size-10 rounded-full transition-colors [&_svg]:size-5!' />
              </TooltipTrigger>
              <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
                {en ? 'Open menu' : 'Mở menu'}
              </TooltipContent>
            </Tooltip>

            {/* Breadcrumb Navigation */}
            {isOverview ? (
              <p className='hidden min-w-0 truncate text-[25px] text-foreground sm:block'>
                {en ? 'Welcome,' : 'Xin chào,'} <span className='font-semibold'>{user.full_name}</span>
              </p>
            ) : (
              <Breadcrumb className='hidden min-w-0 sm:block'>
                <BreadcrumbList className='flex-nowrap overflow-hidden text-[25px] leading-tight'>
                  {segments.length === 0 ? (
                    <BreadcrumbItem>
                      <BreadcrumbPage className='text-foreground font-medium'>{en ? 'Overview' : 'Tổng quan'}</BreadcrumbPage>
                    </BreadcrumbItem>
                  ) : (
                    segments.map((segment, index) => {
                      const last = index === segments.length - 1

                      const isPatientDetail =
                        (segments[1] === 'luot-cap-cuu' || segments[1] === 'phan-loai') && index === 2

                      const decoded = decodeURIComponent(segment)

                      const label = isPatientDetail
                        ? (patientNames[decoded] || patientNames[segment] || (en ? 'Patient' : 'Bệnh nhân'))
                        : segments[index - 1] === 'ho-so'
                          ? (en ? 'Staff Profile' : 'Thông tin nhân sự')
                          : formatSegment(segment, locale)

                      const href =
                        segment === 'luot-cap-cuu'
                          ? `/${role}/benh-nhan`
                          : segment === 'phan-loai'
                            ? `/${role}/hang-doi`
                            : segment === 'ho-so'
                              ? `/${role}/nguoi-dung`
                              : '/' + segments.slice(0, index + 1).join('/')

                      return (
                        <Fragment key={index + '-' + segment}>
                          <BreadcrumbItem className='min-w-0'>
                            {last ? (
                              <BreadcrumbPage className='block max-w-36 truncate font-semibold text-foreground sm:max-w-48 lg:max-w-72'>
                                {label}
                              </BreadcrumbPage>
                            ) : (
                              <BreadcrumbLink
                                href={href}
                                className='block max-w-28 truncate text-muted-foreground transition-colors hover:text-foreground sm:max-w-36 lg:max-w-48'
                              >
                                {label}
                              </BreadcrumbLink>
                            )}
                          </BreadcrumbItem>
                          {!last && <BreadcrumbSeparator className='[&>svg]:size-5' />}
                        </Fragment>
                      )
                    })
                  )}
                </BreadcrumbList>
              </Breadcrumb>
            )}
          </div>

          {/* Right section: Notifications, refresh, theme, language, avatar */}
          <div className='flex shrink-0 items-center gap-3'>
            <RealtimeHeaderIndicator status={realtimeStatus} networkSpeed={networkSpeed} />
            <NotificationsDrawer role={role} realtimeStatus={realtimeStatus} />

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant='ghost'
                    size='icon'
                    aria-label={en ? 'Refresh data' : 'Làm mới dữ liệu'}
                    className='text-foreground bg-card hover:bg-muted size-10 rounded-full transition-colors'
                    onClick={() => window.dispatchEvent(new CustomEvent('app:refresh'))}
                  />
                }
              >
                <ReloadIcon className='text-foreground size-5' />
              </TooltipTrigger>
              <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
                {en ? 'Refresh data' : 'Làm mới dữ liệu'}
              </TooltipContent>
            </Tooltip>

            <ModeToggle className='text-foreground bg-card hover:bg-muted size-10 rounded-full transition-colors [&_svg]:size-5!' />

            <LanguageDropdown
              align='end'
              trigger={
                <Button
                  variant='ghost'
                  size='icon'
                  aria-label={en ? 'Select language' : 'Chọn ngôn ngữ'}
                  className='text-foreground bg-card hover:bg-muted size-10 rounded-full transition-colors'
                >
                  <Languages className='text-foreground size-5' />
                </Button>
              }
            />

            {/* Profile avatar with photo and green indicator dot */}
            <div className='ml-1'>
              <ProfileDropdown user={user} onLogout={onLogout} />
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

function RealtimeHeaderIndicator({ status, networkSpeed }: { status: RealtimeStatus; networkSpeed: number | null }) {
  const locale = useLocale()
  const en = locale === 'en'
  const connected = status === 'connected'
  const Icon = connected ? Wifi : WifiOff

  const label = connected
    ? `${en ? 'Realtime connected' : 'Đang kết nối realtime'}${networkSpeed !== null ? ` · ${networkSpeed} Mbps` : ''}`
    : status === 'offline'
      ? (en ? 'Realtime disconnected · syncing' : 'Mất kết nối realtime · đang đồng bộ lại')
      : (en ? 'Reconnecting realtime' : 'Đang kết nối lại realtime')

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role='status'
            aria-label={label}
            className={cn(
              'inline-flex size-10 items-center justify-center rounded-full bg-card transition-colors',
              connected
                ? 'text-muted-foreground hover:bg-muted'
                : 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/30'
            )}
          />
        }
      >
        <Icon className='size-4' />
      </TooltipTrigger>
      <TooltipContent side='bottom' sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}
