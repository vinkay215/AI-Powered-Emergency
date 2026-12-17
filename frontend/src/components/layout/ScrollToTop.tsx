'use client'

// React Imports
import { useEffect, useState } from 'react'

// Third-party Imports
import { ArrowUpIcon } from 'lucide-react'

// Component Imports
import { Button } from '@/components/ui/button'

// Util Imports
import { cn } from '@/lib/utils'

const ScrollToTop = () => {
  // States
  const [showScrollButton, setShowScrollButton] = useState(false)

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    const handleScroll = () => {
      // Show button when scrolled down 320px or more
      setShowScrollButton(window.scrollY > 320)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()

    return () => {
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  return (
    <Button
      size='icon'
      className={cn('fixed right-4 bottom-8 z-50 size-12 cursor-pointer rounded-full bg-black text-white hover:bg-zinc-800 transition-all duration-200', {
        'scale-0': !showScrollButton
      })}
      onClick={scrollToTop}
    >
      <ArrowUpIcon className='size-6' />
      <span className='sr-only'>Scroll to top</span>
    </Button>
  )
}

export default ScrollToTop
