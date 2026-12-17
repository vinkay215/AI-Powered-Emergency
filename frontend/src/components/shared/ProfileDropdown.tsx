'use client'

import { useState, useSyncExternalStore } from 'react'

import { LogOutIcon, ShieldCheckIcon, SettingsIcon } from 'lucide-react'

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
import { getRoleLabel, useLocale } from '@/lib/i18n'
import { AppearanceSettings } from '@/features/ed/appearance-settings'

const subscribeHydration = () => () => { }
const clientSnapshot = () => true
const serverSnapshot = () => false

export default function ProfileDropdown({ user, onLogout }: { user: SessionUser; onLogout: () => Promise<void> }) {
  const locale = useLocale()
  const en = locale === 'en'
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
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
      setError(en ? 'Unable to sign out. Please try again.' : 'Không thể đăng xuất. Vui lòng thử lại.')
      setBusy(false)
    }
  }

  return (
    <>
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
                  aria-label={en ? 'Account menu' : 'Menu tài khoản'}
                  disabled={!hydrated || busy}
                  variant='ghost'
                  size='icon'
                  className='relative size-10 rounded-full hover:bg-transparent'
                />
              }
            >
              <Avatar className='size-10 transition-transform hover:scale-105'>
                {avatarUrl && <AvatarImage src={avatarUrl} alt={user.full_name} />}
                <AvatarFallback className='bg-primary/10 text-primary text-xs font-semibold'>{initials}</AvatarFallback>
              </Avatar>
              <span className='ring-background absolute right-0 bottom-0 block size-2.5 rounded-full bg-emerald-500 ring-2' />
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
            {en ? 'Profile' : 'Hồ sơ'}
          </TooltipContent>
        </Tooltip>
        <DropdownMenuContent align='end' sideOffset={12} className='w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-border/50 p-2 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.22),0_4px_12px_-4px_rgba(0,0,0,0.08)] ring-0 dark:shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)]'>
          <DropdownMenuGroup>
            <DropdownMenuLabel className='flex items-center gap-3 px-2 py-3 font-normal'>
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
            <DropdownMenuItem className='min-h-10 cursor-pointer gap-3 rounded-xl px-3' onClick={() => { setOpen(false); setSettingsOpen(true) }}>
              <SettingsIcon />
              <span>{en ? 'Settings' : 'Cài đặt'}</span>
            </DropdownMenuItem>
            <DropdownMenuLabel className='flex items-center gap-3 px-3 py-2 text-xs font-normal'>
              <ShieldCheckIcon className='size-4' />
              <span>{getRoleLabel(user.role, locale)}</span>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem className='min-h-10 cursor-pointer gap-3 rounded-xl px-3' variant='destructive' disabled={busy} onClick={() => void logout()}>
              <LogOutIcon />
              <span>{busy ? (en ? 'Signing out…' : 'Đang đăng xuất…') : (en ? 'Sign out' : 'Đăng xuất')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
          {error && (
            <p role='alert' className='text-destructive px-2 py-2 text-xs'>
              {error}
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <AppearanceSettings open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  )
}
