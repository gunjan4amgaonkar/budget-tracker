
import type { ComponentPropsWithoutRef, PointerEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'

type GlassCardProps = ComponentPropsWithoutRef<'section'> & {
  as?: 'section' | 'article' | 'div' | 'li'
  glowRing?: boolean
}

export function trackPointer(event: PointerEvent<HTMLElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

export function GlassCard({ as = 'section', glowRing, className, ...props }: GlassCardProps) {
  const Component = as as 'section'
  return (
    <Component
      className={cn('glass', glowRing && 'glow-ring', className)}
      onPointerMove={trackPointer}
      {...props}
    />
  )
}

export function CardHeader({
  id,
  title,
  subtitle,
  action,
}: {
  id?: string
  title: string
  subtitle?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id={id} className="text-base font-semibold tracking-tight text-balance">
          {title}
        </h2>
        {subtitle ? <p className="text-sm text-muted-foreground text-pretty">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-1.5 w-full overflow-hidden rounded-full bg-hairline"
    >
      <div className="bar-gradient h-full rounded-full transition-[width] duration-700" style={{ width: `${clamped}%` }} />
    </div>
  )
}
