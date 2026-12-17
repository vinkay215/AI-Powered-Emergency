'use client'

import { useSyncExternalStore } from 'react'

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useLocale } from '@/lib/i18n'
import { getSidebarAppearance, getServerSidebarAppearance, subscribeSidebarAppearance, setSidebarAppearance } from './sidebar-preferences'

export function AppearanceSettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const locale = useLocale()
  const en = locale === 'en'
  const sidebarAppearance = useSyncExternalStore(subscribeSidebarAppearance, getSidebarAppearance, getServerSidebarAppearance)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl'>
        <DialogHeader>
          <DialogTitle>{en ? 'Appearance Settings' : 'Cài đặt giao diện'}</DialogTitle>
          <DialogDescription>
            {en ? 'Customize your workspace layout.' : 'Tùy chỉnh không gian làm việc theo cách của bạn.'}
          </DialogDescription>
        </DialogHeader>
        <fieldset className='min-w-0'>
          <legend className='mb-3 text-sm font-medium'>{en ? 'Sidebar Style' : 'Kiểu Sidebar'}</legend>
          <div className='grid grid-cols-2 gap-3'>
            {([
              {
                value: 'floating',
                title: en ? 'Floating' : 'Nổi',
                description: en ? 'Rounded corners with spacing from screen edges.' : 'Bo góc, có khoảng hở với mép màn hình.'
              },
              {
                value: 'docked',
                title: en ? 'Docked' : 'Dính mép',
                description: en ? 'Flush against the left, top, and bottom edges.' : 'Liền với mép trái, trên và dưới màn hình.'
              }
            ] as const).map(option => (
              <label key={option.value} className='flex cursor-pointer flex-col gap-2 rounded-xl border border-border p-3 has-checked:border-primary has-checked:bg-primary/5'>
                <div className='flex items-center gap-2'>
                  <input type='radio' name='sidebar-appearance' value={option.value} checked={sidebarAppearance === option.value} onChange={() => setSidebarAppearance(option.value)} className='size-4 accent-primary' />
                  <span className='text-sm font-medium'>{option.title}</span>
                </div>
                <div aria-hidden='true' className='flex h-20 gap-2 overflow-hidden rounded-lg bg-muted'>
                  <div className={option.value === 'floating' ? 'm-2 w-8 rounded-md border border-border bg-card shadow-sm' : 'w-10 border-r border-border bg-card'} />
                  <div className='my-2 mr-2 flex-1 rounded-md bg-background/70' />
                </div>
                <span className='text-xs leading-relaxed text-muted-foreground'>{option.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className='text-xs text-muted-foreground'>
          {en ? 'Applied immediately and saved automatically in this browser.' : 'Áp dụng ngay và tự động ghi nhớ trên trình duyệt này.'}
        </p>
      </DialogContent>
    </Dialog>
  )
}
