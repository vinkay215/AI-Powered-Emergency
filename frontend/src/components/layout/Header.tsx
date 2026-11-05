'use client'

import { Fragment, useEffect, useState } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, Languages, RefreshCw, Wifi, WifiOff } from 'lucide-react'

import { api } from '@/lib/api'

import ModeToggle from '@/components/layout/ModeToggle'
import { workspaceContainer } from '@/configs/layoutConfig'
import LanguageDropdown from '@/components/shared/LanguageDropdown'
import ProfileDropdown from '@/components/shared/ProfileDropdown'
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
import { cn } from '@/lib/utils'

const labels: Record<string, string> = {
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
  'ca-benh': 'Ca bệnh',
  'hang-doi': 'Hàng đợi',
  giuong: 'Giường ED',
  'ho-tro-ai': 'Hỗ trợ AI',
  'mo-hinh-ai': 'Mô hình AI',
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
}

function formatSegment(seg: string): string {
  if (labels[seg]) return labels[seg]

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
  const pathname = usePathname()
  const segments = pathname.split('/').filter(Boolean)
  const role = ['admin', 'doctor', 'nurse', 'manager'].includes(segments[0]) ? segments[0] : user.role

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
          .catch(() => {})
      }
    }
  }, [segments, patientNames])

  return (
    <header className='bg-background/80 sticky top-0 z-50 h-[67px] w-full shrink-0 pt-[14px] backdrop-blur-md'>
      <div className={workspaceContainer}>
        <div
          data-slot='floating-header'
          className='bg-card border-border flex h-[53px] w-full min-w-0 items-center justify-between rounded-[14px] border px-3 py-2 font-sans shadow-none sm:px-6'
        >
          {/* Left section: Sidebar trigger, separator, breadcrumbs */}
          <div className='flex min-w-0 items-center gap-1 sm:gap-2'>
            <Tooltip>
              <TooltipTrigger render={<span className='inline-flex' />}>
                <SidebarTrigger className='text-foreground hover:bg-muted [&_svg]:text-foreground size-8 rounded-[8px] transition-colors [&_svg]:size-4!' />
              </TooltipTrigger>
              <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
                Thu gọn menu
              </TooltipContent>
            </Tooltip>

            {/* Vertical Separator */}
            <div className='bg-border/80 mx-1.5 h-4 w-px shrink-0 sm:mx-2' />

            {/* Breadcrumb Navigation */}
            <Breadcrumb className='min-w-0'>
              <BreadcrumbList className='flex-nowrap text-sm'>
                {segments.length === 0 ? (
                  <BreadcrumbItem>
                    <BreadcrumbPage className='text-foreground font-medium'>Tổng quan</BreadcrumbPage>
                  </BreadcrumbItem>
                ) : (
                  segments.map((segment, index) => {
                    const last = index === segments.length - 1

                    const isPatientDetail =
                      (segments[1] === 'luot-cap-cuu' || segments[1] === 'phan-loai') && index === 2

                    const decoded = decodeURIComponent(segment)

                    const label = isPatientDetail
                      ? (patientNames[decoded] || patientNames[segment] || 'Bệnh nhân')
                      : segments[index - 1] === 'ho-so'
                        ? 'Thông tin nhân sự'
                        : formatSegment(segment)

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
                            <BreadcrumbPage className='text-foreground max-w-40 truncate font-medium sm:max-w-64'>
                              {label}
                            </BreadcrumbPage>
                          ) : (
                            <BreadcrumbLink
                              href={href}
                              className='text-muted-foreground hover:text-foreground transition-colors'
                            >
                              {label}
                            </BreadcrumbLink>
                          )}
                        </BreadcrumbItem>
                        {!last && <BreadcrumbSeparator />}
                      </Fragment>
                    )
                  })
                )}
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* Right section: Notifications, Mode toggle, Language, Avatar */}
          <div className='flex shrink-0 items-center gap-1.5'>
            <RealtimeHeaderIndicator status={realtimeStatus} networkSpeed={networkSpeed} />
            {/* Notification Bell with red badge */}
            <Tooltip>
              <TooltipTrigger
                render={
                  <Link
                    href={`/${role}/canh-bao`}
                    className='text-foreground hover:bg-muted relative flex size-8 items-center justify-center rounded-[8px] transition-colors'
                    aria-label='Thông báo & Cảnh báo'
                  />
                }
              >
                <Bell className='text-foreground size-4' />
                <span className='ring-card absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-500 ring-2' />
              </TooltipTrigger>
              <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
                Thông báo
              </TooltipContent>
            </Tooltip>

            {/* Dark / Light mode toggle */}
            <ModeToggle className='text-foreground hover:bg-muted size-8 rounded-[8px] transition-colors' />

            {/* Language dropdown */}
            <LanguageDropdown
              align='end'
              trigger={
                <Button
                  variant='ghost'
                  size='icon'
                  aria-label='Chọn ngôn ngữ'
                  className='text-foreground hover:bg-muted size-8 rounded-[8px] transition-colors'
                >
                  <Languages className='text-foreground size-4' />
                </Button>
              }
            />

            <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant='ghost'
                      size='icon'
                      aria-label='Làm mới dữ liệu'
                      className='text-foreground hover:bg-muted size-8 rounded-[8px] transition-colors'
                      onClick={() => window.dispatchEvent(new CustomEvent('app:refresh'))}
                    />
                  }
                >
                  <RefreshCw className='text-foreground size-4' />
                </TooltipTrigger>
                <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
                  Làm mới dữ liệu
                </TooltipContent>
            </Tooltip>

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
  const connected = status === 'connected'
  const Icon = connected ? Wifi : WifiOff

  const label = connected
    ? `Đang kết nối realtime${networkSpeed !== null ? ` · ${networkSpeed} Mbps` : ''}`
    : status === 'offline'
      ? 'Mất kết nối realtime · đang đồng bộ lại'
      : 'Đang kết nối lại realtime'

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role='status'
            aria-label={label}
            className={cn(
              'inline-flex size-8 items-center justify-center rounded-[8px] transition-colors',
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
