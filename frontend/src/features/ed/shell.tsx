'use client'

import type { ReactNode } from 'react'
import { useState, useSyncExternalStore } from 'react'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

import {
  Users,
  ClipboardList,
  Brain,
  Shield,
  Activity,
  UserPlus,
  ChevronRight,
  PanelLeft,
  Mail
} from 'lucide-react'

import Header from '@/components/layout/Header'
import { SlidingSidebarMenu } from '@/components/layout/SlidingSidebarMenu'
import { OverviewNavIcon, BedNavIcon } from '@/components/layout/SidebarNavIcons'
import { getSidebarAppearance, getServerSidebarAppearance, subscribeSidebarAppearance } from './sidebar-preferences'
import { workspaceContainer } from '@/configs/layoutConfig'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import {
  Sidebar,
  SidebarHeader,
  SidebarFooter,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar
} from '@/components/ui/sidebar'
import type { SessionUser } from '@/lib/session'
import { staffGroups } from './staff-groups'
import { intakeStages } from './intake-stages'
import { useEdRealtime } from '@/hooks/use-ed-realtime'

const common = [
  ['bang-dieu-khien', 'Tổng quan khoa', OverviewNavIcon],
  ['benh-nhan', 'Bệnh nhân & lượt khám', Users],
  ['hang-doi', 'Hàng đợi ưu tiên', ClipboardList],
  ['giuong', 'Điều phối giường', BedNavIcon]
] as const

export function Shell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const sidebarAppearance = useSyncExternalStore(subscribeSidebarAppearance, getSidebarAppearance, getServerSidebarAppearance)
  const { state, isMobile, toggleSidebar } = useSidebar()
  const collapseLabel = isMobile ? 'Đóng menu' : state === 'expanded' ? 'Thu gọn menu' : 'Mở rộng menu'
  const pathname = usePathname()
  const router = useRouter()
  const routeRole = pathname.split('/')[1]
  const role = ['admin', 'doctor', 'nurse', 'manager'].includes(routeRole) ? routeRole : user.role

  const realtimeStatus = useEdRealtime(async () => {
    window.dispatchEvent(new Event('app:refresh'))
  })

  const navigation = [
    ...common.filter(([url]) => url !== 'giuong' || user.role === 'admin' || user.permissions.includes('bed.assign')),
    ...(user.permissions.includes('intake') || user.role === 'admin' ? [['tiep-nhan', 'Tiếp nhận bệnh nhân', UserPlus] as const] : []),
    ...(role === 'admin' ? [['mo-hinh-ai', 'Model AI', Brain] as const] : []),
    ...(role === 'admin' && user.permissions.includes('email.manage') ? [['quan-ly-email', 'Quản lý Email', Mail] as const] : []),
    ...(['admin', 'manager'].includes(role)
      ? [
          ['nguoi-dung', 'Nhân sự ED', Users] as const,
          ['nhat-ky', 'Nhật ký thao tác', Shield] as const,
          ['canh-bao', 'Cảnh báo ED', Activity] as const
        ]
      : [])
  ]

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' })
    router.replace('/dang-nhap')
    router.refresh()
  }

  return (
    <div data-sidebar-appearance={sidebarAppearance} className='triage-workspace flex min-h-screen w-full min-w-0'>
      <Sidebar collapsible='icon' variant='floating' appearance={sidebarAppearance}>
        <SidebarHeader className='triage-brand-header'>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size='lg' className='h-14 gap-2.5 p-0 bg-transparent! hover:bg-transparent! active:bg-transparent!' render={<Link href={`/${role}`} />}>
                <div className='flex size-12 shrink-0 items-center justify-center rounded-xl border-0 bg-white p-1 shadow-xs transition-colors dark:bg-zinc-800 dark:shadow-none group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-lg group-data-[collapsible=icon]:p-1'>
                  <img
                    src='/images/sidebar/logo-header.png'
                    alt='TriageFlow'
                    className='size-full object-contain'
                  />
                </div>
                <div>
                  <span className='text-[28px] font-bold leading-none tracking-tight'>TriageFlow</span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace {role}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SlidingSidebarMenu>
                {navigation.map(([url, title, Icon]) =>
                  url === 'nguoi-dung' ? (
                    <StaffNavigation key={url} role={role} pathname={pathname} />
                  ) : url === 'tiep-nhan' ? (
                    <IntakeNavigation key={url} role={role} pathname={pathname} canCreate={user.permissions.includes('intake')} />
                  ) : (
                    <SidebarMenuItem key={url}>
                      <SidebarMenuButton
                        tooltip={title}
                        isActive={pathname.includes(url)}
                        render={<Link href={`/${role}/${url}`} />}
                      >
                        <Icon />
                        <span>{title}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                )}
              </SlidingSidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
          {user.role === 'admin' && (
            <SidebarGroup>
              <SidebarGroupLabel>Chuyển workspace</SidebarGroupLabel>
              <SidebarMenu>
                {['nurse', 'doctor', 'manager', 'admin'].map(r => (
                  <SidebarMenuItem key={r}>
                    <SidebarMenuButton render={<Link href={`/${r}`} />}>
                      <Shield />
                      <span>{r}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          )}
        </SidebarContent>
        <SidebarFooter className='px-5 pb-5 pt-3 group-data-[collapsible=icon]:px-4'>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton tooltip={collapseLabel} aria-label={collapseLabel} onClick={toggleSidebar}>
                <PanelLeft />
                <span>{collapseLabel}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className='workspace-surface flex min-h-screen min-w-0 flex-1 flex-col'>
        <Header user={user} onLogout={logout} realtimeStatus={realtimeStatus} />
        {user.role === 'admin' && role !== 'admin' && (
          <div role='status' className='border-b border-primary/20 bg-primary/5 px-5 py-2 text-sm text-foreground'>
            Chế độ chỉ xem trong workspace này. Các thao tác quản trị chỉ có tại workspace Admin.
          </div>
        )}
        <main
          data-slot='workspace-content'
          className={`${workspaceContainer} workspace-surface flex min-h-0 min-w-0 flex-1 flex-col pt-6 pb-4`}
        >
          {children}
        </main>
        <footer className='text-muted-foreground border-t p-4 text-center text-xs'>
          TriageFlow ED · Khoa Cấp cứu
        </footer>
      </SidebarInset>
    </div>
  )
}

function StaffNavigation({ role, pathname }: { role: string; pathname: string }) {
  const basePath = `/${role}/nguoi-dung`
  const active = pathname === basePath || pathname.startsWith(`${basePath}/`)
  const [expanded, setExpanded] = useState<{ path: string; open: boolean } | null>(null)
  const open = expanded?.path === pathname ? expanded.open : active
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar()

  const links = [
    { href: basePath, label: 'Tổng quan nhân sự' },
    ...staffGroups.map(group => ({ href: `${basePath}/${group.slug}`, label: group.label }))
  ]

  return (
    <SidebarMenuItem>
      <Collapsible
        open={open}
        onOpenChange={value => {
          if (!isMobile && state === 'collapsed') {
            setOpen(true)
            setExpanded({ path: pathname, open: true })
          } else {
            setExpanded({ path: pathname, open: value })
          }
        }}
      >
        <CollapsibleTrigger render={<SidebarMenuButton tooltip='Nhân sự ED' isActive={active} />}>
          <Users />
          <span>Nhân sự ED</span>
          <ChevronRight className={`ml-auto transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {links.map(link => (
              <SidebarMenuSubItem key={link.href}>
                <SidebarMenuSubButton
                  render={<Link href={link.href} />}
                  isActive={pathname === link.href}
                  aria-current={pathname === link.href ? 'page' : undefined}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false)
                  }}
                  className='h-9'
                >
                  <span>{link.label}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}

function IntakeNavigation({ role, pathname, canCreate }: { role: string; pathname: string; canCreate: boolean }) {
  const basePath = `/${role}/tiep-nhan`
  const active = pathname === basePath || pathname.startsWith(`${basePath}/`)
  const [expanded, setExpanded] = useState<{ path: string; open: boolean } | null>(null)
  const open = expanded?.path === pathname ? expanded.open : active
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar()

  const links = [
    { href: basePath, label: 'Tất cả lượt' },
    ...(canCreate ? [{ href: `${basePath}/moi`, label: 'Tiếp nhận mới' }] : []),
    ...intakeStages.map(stage => ({ href: `${basePath}/${stage.slug}`, label: stage.label }))
  ]

  return (
    <SidebarMenuItem>
      <Collapsible
        open={open}
        onOpenChange={value => {
          if (!isMobile && state === 'collapsed') {
            setOpen(true)
            setExpanded({ path: pathname, open: true })
          } else {
            setExpanded({ path: pathname, open: value })
          }
        }}
      >
        <CollapsibleTrigger render={<SidebarMenuButton tooltip='Tiếp nhận bệnh nhân' isActive={active} />}>
          <UserPlus />
          <span>Tiếp nhận bệnh nhân</span>
          <ChevronRight className={`ml-auto transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {links.map(link => (
              <SidebarMenuSubItem key={link.href}>
                <SidebarMenuSubButton
                  render={<Link href={link.href} />}
                  isActive={pathname === link.href}
                  aria-current={pathname === link.href ? 'page' : undefined}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false)
                  }}
                  className='h-9'
                >
                  <span>{link.label}</span>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </Collapsible>
    </SidebarMenuItem>
  )
}
