'use client'

import { useState, useSyncExternalStore } from 'react'

import Link from 'next/link'

import { LogOutIcon, LayoutDashboardIcon, ShieldCheckIcon } from 'lucide-react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { SessionUser } from '@/lib/session'
import { getStaffAvatarUrl } from '@/lib/avatar'

const roleNames = { nurse: 'Điều dưỡng', doctor: 'Bác sĩ', manager: 'Quản lý khoa', admin: 'Quản trị viên', staff: 'Nhân viên' }

const subscribeHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

export default function ProfileDropdown({ user, onLogout }: { user: SessionUser; onLogout: () => Promise<void> }) {
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [tooltipOpen, setTooltipOpen] = useState(false)

  const avatarUrl = getStaffAvatarUrl(user)

  const initials = user.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase()

  async function logout() {
    setBusy(true)
    setError('')

    try {
      await onLogout()
    } catch {
      setError('Không thể đăng xuất. Vui lòng thử lại.')
      setBusy(false)
    }
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen)

        if (nextOpen) setTooltipOpen(false)
      }}
    >
      <Tooltip open={tooltipOpen} onOpenChange={nextOpen => setTooltipOpen(open ? false : nextOpen)}>
        <TooltipTrigger render={<span className='inline-flex' />}>
          <DropdownMenuTrigger
            render={
              <Button
                aria-label='Menu tài khoản'
                disabled={!hydrated || busy}
                variant='ghost'
                size='icon'
                className='relative rounded-full hover:bg-transparent'
              />
            }
          >
            <Avatar className='size-8 transition-transform hover:scale-105'>
              {avatarUrl && <AvatarImage src={avatarUrl} alt={user.full_name} />}
              <AvatarFallback className='bg-primary/10 text-primary text-xs font-semibold'>{initials}</AvatarFallback>
            </Avatar>
            <span className='ring-background absolute right-0 bottom-0 block size-2.5 rounded-full bg-emerald-500 ring-2' />
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
          Hồ sơ
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align='end' className='w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel className='flex items-center gap-3 px-3 py-3 font-normal'>
            <Avatar className='size-10'>
              {avatarUrl && <AvatarImage src={avatarUrl} alt={user.full_name} />}
              <AvatarFallback className='bg-primary/10 text-primary font-semibold'>{initials}</AvatarFallback>
            </Avatar>
            <div className='min-w-0'>
              <p className='text-foreground truncate text-sm font-semibold'>{user.full_name}</p>
              <p className='text-muted-foreground truncate text-xs'>{user.email}</p>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem render={<Link href={'/' + user.role} />}>
            <LayoutDashboardIcon />
            <span>Workspace của tôi</span>
          </DropdownMenuItem>
          <DropdownMenuLabel className='flex items-center gap-2 px-2 py-2 font-normal'>
            <ShieldCheckIcon className='size-4' />
            <span>{roleNames[user.role]}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant='destructive' disabled={busy} onClick={() => void logout()}>
            <LogOutIcon />
            <span>{busy ? 'Đang đăng xuất…' : 'Đăng xuất'}</span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        {error && (
          <p role='alert' className='text-destructive px-2 py-2 text-xs'>
            {error}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
