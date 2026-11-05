'use client'

import type { ReactNode } from 'react'
import { useState } from 'react'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

import {
  LayoutDashboard,
  Users,
  ClipboardList,
  BedDouble,
  Brain,
  Shield,
  Activity,
  UserPlus,
  ChevronRight
} from 'lucide-react'

import Header from '@/components/layout/Header'
import { workspaceContainer } from '@/configs/layoutConfig'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import {
  Sidebar,
  SidebarHeader,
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
  ['bang-dieu-khien', 'Tổng quan khoa', LayoutDashboard],
  ['benh-nhan', 'Bệnh nhân & lượt khám', Users],
  ['hang-doi', 'Hàng đợi ưu tiên', ClipboardList],
  ['giuong', 'Điều phối giường', BedDouble]
] as const

export function Shell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const routeRole = pathname.split('/')[1]
  const role = ['admin', 'doctor', 'nurse', 'manager'].includes(routeRole) ? routeRole : user.role

  const realtimeStatus = useEdRealtime(async () => {
    window.dispatchEvent(new Event('app:refresh'))
  })

  const navigation = [
    ...common,
    ...(user.permissions.includes('intake') ? [['tiep-nhan', 'Tiếp nhận bệnh nhân', UserPlus] as const] : []),
    ...(role === 'admin' ? [['mo-hinh-ai', 'Model AI', Brain] as const] : []),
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
    <div className='flex min-h-screen w-full'>
      <Sidebar collapsible='icon'>
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size='lg' render={<Link href={`/${role}`} />}>
                <div className='flex size-10 shrink-0 items-center justify-center rounded-xl border-0 bg-white p-1.5 shadow-xs transition-colors dark:bg-zinc-800 dark:shadow-none group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:rounded-lg group-data-[collapsible=icon]:p-1'>
                  <img
                    src='/images/sidebar/logo-header.png'
                    alt='TriageFlow'
                    className='size-full object-contain'
                  />
                </div>
                <div>
                  <span className='text-lg font-semibold'>TriageFlow</span>
                  <p className='text-muted-foreground text-xs'>Khoa Cấp cứu · ED</p>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace {role}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {navigation.map(([url, title, Icon]) =>
                  url === 'nguoi-dung' ? (
                    <StaffNavigation key={url} role={role} pathname={pathname} />
                  ) : url === 'tiep-nhan' ? (
                    <IntakeNavigation key={url} role={role} pathname={pathname} />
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
              </SidebarMenu>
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
      </Sidebar>
      <SidebarInset className='flex min-h-screen min-w-0 flex-1 flex-col'>
        <Header user={user} onLogout={logout} realtimeStatus={realtimeStatus} />
        <main
          data-slot='workspace-content'
          className={`${workspaceContainer} flex min-h-0 min-w-0 flex-1 flex-col pt-6 pb-4`}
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

function IntakeNavigation({ role, pathname }: { role: string; pathname: string }) {
  const basePath = `/${role}/tiep-nhan`
  const active = pathname === basePath || pathname.startsWith(`${basePath}/`)
  const [expanded, setExpanded] = useState<{ path: string; open: boolean } | null>(null)
  const open = expanded?.path === pathname ? expanded.open : active
  const { state, isMobile, setOpen, setOpenMobile } = useSidebar()

  const links = [
    { href: basePath, label: 'Tất cả lượt' },
    { href: `${basePath}/moi`, label: 'Tiếp nhận mới' },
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
