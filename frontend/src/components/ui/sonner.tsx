'use client'

import type { SyntheticEvent } from 'react'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, toast, useSonner, type ToasterProps } from 'sonner'
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from 'lucide-react'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()
  const { toasts } = useSonner()

  const dismissNotification = (event: SyntheticEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return
    if (event.target.closest('button, a, input, select, textarea, [role=button]')) return

    const notification = event.target.closest<HTMLElement>('[data-sonner-toast]')
    const list = notification?.closest<HTMLElement>('[data-sonner-toaster]')

    if (!notification || !list || notification.dataset.removed === 'true') return

    const position = `${list.dataset.yPosition}-${list.dataset.xPosition}`
    const notifications = Array.from(list.querySelectorAll<HTMLElement>('[data-sonner-toast]')).filter(item => item.dataset.removed !== 'true')
    const active = toasts.filter(item => !item.delete && item.toasterId === props.id && (item.position ?? props.position ?? 'bottom-right') === position)
    const selected = active[notifications.indexOf(notification)]

    if (!selected || selected.dismissible === false || selected.type === 'loading') return

    selected.onDismiss?.(selected)
    toast.dismiss(selected.id)
  }

  return (
    <div
      onClickCapture={dismissNotification}
      onKeyDownCapture={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          if (event.target instanceof HTMLElement && event.target.matches('[data-sonner-toast]')) {
            event.preventDefault()
            dismissNotification(event)
          }
        }
      }}
    >
    <Sonner
      theme={theme as ToasterProps['theme']}
      className='toaster group'
      expand
      closeButton
      icons={{
        success: <CircleCheckIcon className='size-4' />,
        info: <InfoIcon className='size-4' />,
        warning: <TriangleAlertIcon className='size-4' />,
        error: <OctagonXIcon className='size-4' />,
        loading: <Loader2Icon className='size-4 animate-spin' />
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)'
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: 'cn-toast cursor-pointer pr-9!',
          closeButton:
            'left-auto! right-2.5! top-2.5! translate-x-0! translate-y-0! transform-none! size-6! rounded-md! border-0! bg-transparent! shadow-none! opacity-65 transition-opacity hover:opacity-100 hover:bg-black/5! dark:hover:bg-white/10!'
        }
      }}
      {...props}
    />
    </div>
  )
}

export { Toaster }
