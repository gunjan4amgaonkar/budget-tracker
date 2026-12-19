import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const STEPS = ['Choose account', 'Add file', 'Review']

export function Stepper({ current }: { current: number }) {
  return (
    <ol aria-label="Upload steps" className="flex items-center gap-2">
      {STEPS.map((label, index) => {
        const done = index < current
        const active = index === current
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className="flex flex-1 items-center gap-2 last:flex-none"
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold transition-all duration-500',
                active && 'btn-glow bg-linear-to-br from-glow-1 to-glow-2 text-on-brand',
                done && 'bg-brand/15 text-brand-ink',
                !active && !done && 'border border-hairline text-muted-foreground',
              )}
            >
              {done ? <Check className="size-4" /> : index + 1}
            </span>
            <span
              className={cn(
                'whitespace-nowrap text-sm font-medium',
                active ? 'text-foreground' : 'sr-only text-muted-foreground sm:not-sr-only',
              )}
            >
              {label}
              {done ? <span className="sr-only"> (done)</span> : null}
            </span>
            {index < STEPS.length - 1 ? (
              <span aria-hidden="true" className="relative h-px min-w-4 flex-1 overflow-hidden bg-hairline">
                <span
                  className={cn(
                    'bar-gradient absolute inset-y-0 left-0 transition-[width] duration-700',
                    done ? 'w-full' : 'w-0',
                  )}
                />
              </span>
            ) : null}
          </li>
        )
      })}
    </ol>
  )
}
