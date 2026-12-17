'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { Check, ChevronDown, Search, X } from 'lucide-react'

import { cn } from '@/lib/utils'

export type AppSelectOption = {
  value: string
  label: string
  disabled?: boolean
}

function normalizeSearchText(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

export function AppSelect({
  id,
  name,
  ariaLabel,
  value,
  defaultValue = '',
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  searchable = false,
  disabled = false,
  required = false,
  className,
  triggerClassName,
  onChange
}: {
  id?: string
  name?: string
  ariaLabel?: string
  value?: string
  defaultValue?: string
  options: AppSelectOption[]
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
  searchable?: boolean
  disabled?: boolean
  required?: boolean
  className?: string
  triggerClassName?: string
  onChange?: (value: string) => void
}) {
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const currentValue = isControlled ? value : internalValue

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  const selectedLabel = useMemo(
    () => options.find(opt => opt.value === currentValue)?.label ?? '',
    [options, currentValue]
  )

  const filtered = useMemo(() => {
    if (!searchable) return options
    const q = normalizeSearchText(query)

    if (!q) return options

    return options.filter(opt => normalizeSearchText(opt.label).includes(q))
  }, [options, query, searchable])

  useEffect(() => {
    if (!open) return
    const timer = searchable ? window.setTimeout(() => searchInputRef.current?.focus(), 0) : null

    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setQuery('')
      }
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)

    return () => {
      if (timer !== null) window.clearTimeout(timer)
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, searchable])

  function selectValue(next: string) {
    if (!isControlled) setInternalValue(next)
    onChange?.(next)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      {name && (
        <input
          type='text'
          name={name}
          value={currentValue}
          required={required}
          tabIndex={-1}
          aria-hidden='true'
          onChange={() => {}}
          className='pointer-events-none absolute inset-0 h-full w-full opacity-0'
        />
      )}
      <button
        id={id}
        type='button'
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup='listbox'
        onClick={() => {
          if (disabled) return
          setOpen(prev => {
            if (prev) setQuery('')

            return !prev
          })
        }}
        className={cn(
          'ed-field flex h-10 w-full items-center justify-between gap-2 rounded-[10px] border border-input bg-background px-3 text-left text-sm transition-colors',
          'hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40',
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          !selectedLabel && 'text-muted-foreground',
          triggerClassName
        )}
      >
        <span className='truncate'>{selectedLabel || placeholder || ''}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && !disabled && (
        <div
          role='listbox'
          className='absolute left-0 top-full z-50 mt-1.5 w-full min-w-[160px] overflow-hidden rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-lg'
        >
          {searchable && (
            <div className='flex items-center gap-2 border-b border-border/60 px-2.5 py-2'>
              <Search className='size-3.5 shrink-0 text-muted-foreground' />
              <input
                ref={searchInputRef}
                type='text'
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={searchPlaceholder ?? 'Tìm kiếm...'}
                className='h-6 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground'
              />
              {query && (
                <button
                  type='button'
                  onClick={() => setQuery('')}
                  className='text-muted-foreground hover:text-foreground'
                  aria-label='Clear search'
                >
                  <X className='size-3.5' />
                </button>
              )}
            </div>
          )}
          <div className='max-h-[216px] overflow-y-auto overscroll-contain p-1'>
            {filtered.length === 0 ? (
              <p className='px-3 py-4 text-center text-xs text-muted-foreground'>{emptyText ?? 'Không có kết quả'}</p>
            ) : (
              filtered.map(opt => {
                const isSelected = opt.value === currentValue

                return (
                  <button
                    key={opt.value}
                    type='button'
                    role='option'
                    disabled={opt.disabled}
                    aria-selected={isSelected}
                    onClick={() => {
                      if (opt.disabled) return
                      selectValue(opt.value)
                    }}
                    className={cn(
                      'flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm transition-colors',
                      opt.disabled
                        ? 'cursor-not-allowed opacity-45'
                        : isSelected
                          ? 'bg-accent font-medium text-accent-foreground'
                          : 'hover:bg-accent/60'
                    )}
                  >
                    <span className='truncate'>{opt.label}</span>
                    {isSelected && <Check className='size-4 shrink-0 text-primary' />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
