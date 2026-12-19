
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Tone } from './mock-data'

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const compactInr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export const formatINR = (value: number) => inr.format(Math.round(value))
export const formatCompactINR = (value: number) => compactInr.format(value)

export const ghostButton =
  'inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl border border-hairline bg-surface px-3 text-sm font-medium text-foreground transition-colors hover:border-brand/50 hover:bg-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70 disabled:pointer-events-none disabled:opacity-40'

export const iconButton =
  'relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-brand/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70 aria-expanded:bg-brand/10 aria-expanded:text-foreground'

export const primaryButton =
  'btn-glow inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-linear-to-r from-glow-1 to-glow-2 px-5 text-sm font-semibold text-on-brand transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-45 disabled:shadow-none'

export const TONE_STYLES: Record<Tone | 'brand', { dot: string; soft: string }> = {
  danger: { dot: 'bg-danger', soft: 'bg-danger/15 text-danger' },
  warn: { dot: 'bg-warn', soft: 'bg-warn/15 text-warn' },
  info: { dot: 'bg-info', soft: 'bg-info/15 text-info' },
  good: { dot: 'bg-good', soft: 'bg-good/15 text-good' },
  brand: { dot: 'bg-brand', soft: 'bg-brand/15 text-brand-ink' },
}

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

function subscribeReducedMotion(callback: () => void) {
  const media = window.matchMedia(reducedMotionQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(reducedMotionQuery).matches,
    () => false,
  )
}

export function useCountUp(target: number, duration = 1000) {
  const reduced = useReducedMotion()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (reduced) {
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      setValue(target * (1 - Math.pow(1 - progress, 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, duration, reduced])

  return value
}
