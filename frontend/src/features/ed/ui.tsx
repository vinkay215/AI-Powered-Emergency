import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

import { useLocale } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const colors = [
  'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300'
]

export function EsiBadge({ value, className }: { value?: number | null; className?: string }) {
  const locale = useLocale()

  return (
    <Badge variant='outline' className={cn('border-0 font-semibold', value ? colors[value - 1] : '', className)}>
      {value ? `ESI ${value}` : locale === 'en' ? 'Unassessed' : 'Chưa phân loại'}
    </Badge>
  )
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
  contentClassName,
  headerClassName
}: {
  title?: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  contentClassName?: string
  headerClassName?: string
}) {
  return (
    <Card className={cn('gap-0 overflow-hidden rounded-[14px] border border-border/80 bg-card py-0 shadow-none ring-0', className)}>
      {(title || description || action) && (
        <div
          className={cn(
            'border-b border-border/60 bg-muted/20 px-5 py-4 sm:px-6',
            action && 'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
            headerClassName
          )}
        >
          <div className='min-w-0'>
            {title && <h2 className='text-base font-semibold tracking-tight text-foreground'>{title}</h2>}
            {description && <p className='mt-1 text-xs leading-relaxed text-muted-foreground'>{description}</p>}
          </div>
          {action && <div className='shrink-0'>{action}</div>}
        </div>
      )}
      <div className={cn('p-5 sm:p-6', contentClassName)}>{children}</div>
    </Card>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className='text-muted-foreground py-8 text-center text-sm'>{children}</p>
}

export function Message({ text, error = false }: { text: string; error?: boolean }) {
  return (
    <p
      role={error ? 'alert' : 'status'}
      className={`rounded-lg border p-3 text-sm ${error ? 'border-destructive/40 text-destructive' : 'border-primary/30 text-primary'}`}
    >
      {text}
    </p>
  )
}
