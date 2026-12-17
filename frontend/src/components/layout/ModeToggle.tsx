'use client'

// Third-party Imports
import { useSyncExternalStore } from 'react'
import type { MouseEvent } from 'react'

import { useTheme } from 'next-themes'
import { MoonStarIcon, SunIcon } from 'lucide-react'

// Component Imports
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

import { useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const subscribeHydration = () => () => {}
const clientSnapshot = () => true
const serverSnapshot = () => false

const ModeToggle = ({ className }: { className?: string }) => {
  const locale = useLocale()
  const { setTheme, resolvedTheme } = useTheme()
  const mounted = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot)

  const isDark = mounted && resolvedTheme === 'dark'

  const tooltipText = isDark
    ? (locale === 'en' ? 'Light mode' : 'Chế độ sáng')
    : (locale === 'en' ? 'Dark mode' : 'Chế độ tối')

  const handleModeChange = (event: MouseEvent<HTMLButtonElement>) => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
    const root = document.documentElement
    const bounds = event.currentTarget.getBoundingClientRect()

    root.style.setProperty('--theme-transition-x', `${bounds.left + bounds.width / 2}px`)
    root.style.setProperty('--theme-transition-y', `${bounds.top + bounds.height / 2}px`)

    if (!('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTheme(nextTheme)

      return
    }

    const transition = document.startViewTransition(() => setTheme(nextTheme))
    const x = bounds.left + bounds.width / 2
    const y = bounds.top + bounds.height / 2
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`]
          },
          {
            duration: 750,
            easing: 'cubic-bezier(.22,1,.36,1)',
            pseudoElement: '::view-transition-new(root)'
          }
        )
      })
      .catch(() => undefined)

    transition.finished.finally(() => {
      root.style.removeProperty('--theme-transition-x')
      root.style.removeProperty('--theme-transition-y')
    })
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant='ghost'
            size='icon'
            className={cn('relative', className)}
            onClick={handleModeChange}
            aria-label={locale === 'en' ? 'Toggle light/dark theme' : 'Chuyển giao diện sáng/tối'}
          />
        }
      >
        <MoonStarIcon className='size-4.5 scale-100 transition-all dark:scale-0' />
        <SunIcon className='absolute size-4.5 scale-0 transition-all dark:scale-100' />
        <span className='sr-only'>Toggle theme</span>
      </TooltipTrigger>
      <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
        {tooltipText}
      </TooltipContent>
    </Tooltip>
  )
}

export default ModeToggle
