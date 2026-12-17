'use client'

import { useEffect } from 'react'

import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function LandingMotion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)

    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const scope = document.querySelector('.landing-exact')

      if (!scope) return

      const context = gsap.context(() => {
        for (const selector of ['.section-heading', '.closing-copy', '.closing-visual', '.footer-main']) {
          if (!scope.querySelector(selector)) continue

          gsap.from(selector, {
            y: 30,
            opacity: 0,
            duration: 0.85,
            ease: 'power2.out',
            clearProps: 'all',
            scrollTrigger: { trigger: selector, start: 'top 90%', once: true }
          })
        }

        if (scope.querySelector('.cards .card')) {
          gsap.from('.cards .card', {
            y: 36,
            opacity: 0,
            stagger: 0.14,
            duration: 0.8,
            ease: 'power2.out',
            clearProps: 'all',
            scrollTrigger: { trigger: '.cards', start: 'top 90%', once: true }
          })
        }
      }, scope)

      return () => context.revert()
    })

    return () => media.revert()
  }, [])

  return null
}
