'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

import { usePathname } from 'next/navigation'
import { gsap } from 'gsap'

import { SidebarMenu, useSidebar } from '@/components/ui/sidebar'

export function SlidingSidebarMenu({ children }: { children: ReactNode }) {
  const menu = useRef<HTMLUListElement>(null)
  const indicator = useRef<HTMLLIElement>(null)
  const initialized = useRef(false)
  const pathname = usePathname()
  const { state } = useSidebar()

  useEffect(() => {
    const root = menu.current
    const pill = indicator.current

    if (!root || !pill) return

    const media = gsap.matchMedia()

    media.add({ all: '(min-width: 0px)', reduced: '(prefers-reduced-motion: reduce)' }, context => {
      const move = context.add('move', () => {
        const active = root.querySelector<HTMLElement>('[data-slot="sidebar-menu-button"][data-active]:not([data-active="false"])')

        if (!active) {
          gsap.set(pill, { opacity: 0 })
          initialized.current = false

          return
        }

        const bounds = root.getBoundingClientRect()
        const target = active.getBoundingClientRect()
        const scale = root.offsetWidth ? bounds.width / root.offsetWidth : 1
        const destination = { x: (target.left - bounds.left) / scale, y: (target.top - bounds.top) / scale, width: target.width / scale, height: target.height / scale, opacity: 1 }

        if (!initialized.current || context.conditions?.reduced) {
          gsap.set(pill, destination)
          initialized.current = true
        } else {
          gsap.to(pill, { ...destination, duration: 0.38, ease: 'power3.out', overwrite: true })
        }
      })

      move()
      const resize = new ResizeObserver(() => move())

      resize.observe(root)

      return () => resize.disconnect()
    }, menu)

    return () => {
      // Preserve the current position when a route interrupts the slide.
      const position = { x: gsap.getProperty(pill, 'x'), y: gsap.getProperty(pill, 'y'), width: gsap.getProperty(pill, 'width'), height: gsap.getProperty(pill, 'height'), opacity: gsap.getProperty(pill, 'opacity') }

      media.revert()
      gsap.set(pill, position)
    }
  }, [pathname, state])

  return (
    <SidebarMenu ref={menu} className='sliding-sidebar-menu relative isolate'>
      <li ref={indicator} aria-hidden='true' className='sidebar-active-indicator pointer-events-none absolute top-0 left-0 m-0 list-none rounded-full opacity-0' />
      {children}
    </SidebarMenu>
  )
}

