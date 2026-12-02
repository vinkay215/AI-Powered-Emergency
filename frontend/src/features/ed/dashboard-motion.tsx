'use client'

import { createContext, useContext, useEffect, useRef } from 'react'
import type { RefObject } from 'react'

import { gsap } from 'gsap'

export const MotionReplayContext = createContext(0)

export function AnimatedNumber({ value, svg = false }: { value: number; svg?: boolean }) {
  const element = useRef<HTMLSpanElement | SVGTSpanElement | null>(null)
  const displayed = useRef(0)
  const replay = useContext(MotionReplayContext)
  const previousReplay = useRef(replay)

  useEffect(() => {
    const node = element.current

    if (!node) return

    if (previousReplay.current !== replay) {
      displayed.current = 0
      previousReplay.current = replay
    }

    const media = gsap.matchMedia()

    media.add({ all: '(min-width: 0px)', reduced: '(prefers-reduced-motion: reduce)' }, context => {
      if (context.conditions?.reduced) {
        displayed.current = value
        node.textContent = String(value)

        return
      }

      const counter = { value: displayed.current }

      const paint = () => {
        displayed.current = counter.value
        node.textContent = String(Math.round(counter.value))
      }

      paint()
      gsap.to(counter, { value, duration: 1.05, ease: 'power2.out', onUpdate: paint, onComplete: () => { node.textContent = String(value) } })
    })

    return () => media.revert()
  }, [value, replay])

  if (svg) return <tspan ref={node => { element.current = node }} aria-hidden='true'>{value}</tspan>

  return <span className='tabular-nums'><span className='sr-only'>{value}</span><span ref={node => { element.current = node }} aria-hidden='true'>{value}</span></span>
}

export function useDashboardMotion(scope: RefObject<HTMLDivElement | null>, view: string, ready: boolean, replay = 0) {
  useEffect(() => {
    if (!ready || !scope.current || !['dashboard', 'queue', 'beds'].includes(view)) return

    const root = scope.current
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const timeline = gsap.timeline({ defaults: { ease: 'power2.out' } })
      const cards = root.querySelectorAll('[data-slot="card"]')

      timeline.from(cards, { y: 14, opacity: 0, duration: 0.5, stagger: 0.055, clearProps: 'transform,opacity' }, 0)
      root.querySelectorAll<SVGCircleElement>('[data-chart-ring]').forEach((ring, index) => {
        const percentage = Number(ring.dataset.chartRing)

        timeline.fromTo(ring, { attr: { 'stroke-dashoffset': percentage } }, { attr: { 'stroke-dashoffset': 0 }, duration: 1.1 }, 0.18 + index * 0.045)
      })
      const arcs = root.querySelectorAll('[data-chart-arc]')

      if (arcs.length) timeline.fromTo(arcs, { attr: { pathLength: 1, 'stroke-dasharray': '0 1' } }, { attr: { pathLength: 1, 'stroke-dasharray': '1 1' }, duration: 1.1, stagger: 0.07 }, 0.2)
      const radar = root.querySelectorAll('[data-chart-radar]')

      if (radar.length) timeline.from(radar, { scale: 0, svgOrigin: '180 155', opacity: 0, duration: 1.1 }, 0.25)
      const tiles = root.querySelectorAll('[data-chart-tile]')

      if (tiles.length) timeline.from(tiles, { scale: 0.9, opacity: 0, transformOrigin: '50% 50%', duration: 0.65, stagger: 0.065, clearProps: 'transform,opacity' }, 0.2)
    }, scope)

    return () => media.revert()
  }, [scope, view, ready, replay])
}
