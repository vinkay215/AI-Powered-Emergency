'use client'

import { useSyncExternalStore } from 'react'

import { Languages } from 'lucide-react'

import ModeToggle from '@/components/layout/ModeToggle'
import LanguageDropdown from '@/components/shared/LanguageDropdown'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { getSidebarAppearance, getServerSidebarAppearance, subscribeSidebarAppearance, setSidebarAppearance } from './sidebar-preferences'

export function AppearanceSettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const sidebarAppearance = useSyncExternalStore(subscribeSidebarAppearance, getSidebarAppearance, getServerSidebarAppearance)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className='max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl'>
                  <DialogHeader>
                    <DialogTitle>Cài đặt giao diện</DialogTitle>
                    <DialogDescription>Tùy chỉnh không gian làm việc theo cách của bạn.</DialogDescription>
                  </DialogHeader>
                  <div className='divide-y divide-border rounded-xl border border-border'>
                    <div className='flex items-center justify-between gap-4 p-3'>
                      <div>
                        <p className='text-sm font-medium'>Sáng / tối</p>
                        <p className='mt-1 text-xs text-muted-foreground'>Chọn giao diện phù hợp với bạn.</p>
                      </div>
                      <ModeToggle className='size-9 shrink-0 rounded-lg border border-border hover:bg-muted' />
                    </div>
                    <div className='flex items-center justify-between gap-4 p-3'>
                      <div>
                        <p className='text-sm font-medium'>Ngôn ngữ</p>
                        <p className='mt-1 text-xs text-muted-foreground'>Tiếng Việt / English</p>
                      </div>
                      <LanguageDropdown
                        align='end'
                        trigger={
                          <Button variant='outline' size='icon' aria-label='Chọn ngôn ngữ' className='size-9 shrink-0 rounded-lg'>
                            <Languages className='size-4' />
                          </Button>
                        }
                      />
                    </div>
                  </div>
                  <fieldset className='min-w-0'>
                    <legend className='mb-3 text-sm font-medium'>Kiểu Sidebar</legend>
                    <div className='grid grid-cols-2 gap-3'>
                      {([
                        { value: 'floating', title: 'Nổi', description: 'Bo góc, có khoảng hở với mép màn hình.' },
                        { value: 'docked', title: 'Dính mép', description: 'Liền với mép trái, trên và dưới màn hình.' }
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
                  <p className='text-xs text-muted-foreground'>Áp dụng ngay và tự động ghi nhớ trên trình duyệt này.</p>
                </DialogContent>
    </Dialog>
  )
}
