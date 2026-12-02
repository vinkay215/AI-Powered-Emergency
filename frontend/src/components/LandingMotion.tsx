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
        gsap.from('.hero-copy > *', {
          y: 24, opacity: 0, duration: 0.85, stagger: 0.12, ease: 'power2.out', clearProps: 'all'
        })
        gsap.from('.preview', {
          y: 35, opacity: 0, duration: 1.1, delay: 0.2, ease: 'power2.out', clearProps: 'all'
        })
        for (const selector of ['.section-heading', '.closing-copy', '.closing-visual', '.footer-main']) {
          gsap.from(selector, {
            y: 30, opacity: 0, duration: 0.85, ease: 'power2.out', clearProps: 'all',
            scrollTrigger: { trigger: selector, start: 'top 90%', once: true }
          })
        }
        gsap.from('.cards .card', {
          y: 36, opacity: 0, stagger: 0.14, duration: 0.8, ease: 'power2.out', clearProps: 'all',
          scrollTrigger: { trigger: '.cards', start: 'top 90%', once: true }
        })
        gsap.to('.float-card', {
          y: -18, ease: 'none',
          scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 1 }
        })
      }, scope)
      return () => context.revert()
    })

    return () => media.revert()
  }, [])

  return null
}
