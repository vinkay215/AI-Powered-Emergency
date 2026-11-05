'use client'

import { useState } from 'react'
import type { ReactElement } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

type Props = {
  trigger: ReactElement
  defaultOpen?: boolean
  align?: 'start' | 'center' | 'end'
}

const LanguageDropdown = ({ defaultOpen, align, trigger }: Props) => {
  const [language, setLanguage] = useState('vietnamese')
  const [open, setOpen] = useState(defaultOpen ?? false)
  const [tooltipOpen, setTooltipOpen] = useState(false)

  return (
    <DropdownMenu
      open={open}
      onOpenChange={nextOpen => {
        setOpen(nextOpen)
        if (nextOpen) setTooltipOpen(false)
      }}
    >
      <Tooltip open={tooltipOpen && !open} onOpenChange={nextOpen => setTooltipOpen(open ? false : nextOpen)}>
        <TooltipTrigger render={<span className='inline-flex' />}>
          <DropdownMenuTrigger render={trigger} />
        </TooltipTrigger>
        <TooltipContent side='bottom' sideOffset={10} collisionAvoidance={{ side: 'none' }}>
          Ngôn ngữ
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent className='w-32' align={align || 'end'}>
        <DropdownMenuRadioGroup value={language} onValueChange={setLanguage}>
          <DropdownMenuRadioItem value='vietnamese'>Tiếng Việt</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value='english'>English</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default LanguageDropdown
