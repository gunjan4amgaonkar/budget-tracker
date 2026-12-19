import { ArrowUpRight, Percent, PiggyBank, Target, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '../dash/glass-card'
import { formatINR, TONE_STYLES, useCountUp } from '../dash/lib'
import type { Tone } from '../dash/mock-data'
import type { BudgetRow } from './budget-card'
import { CLOSE_AT } from './budget-card'

export type Alert = { id: string; tone: Tone; title: string; detail: string }

export function BudgetAlerts({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null
  return (
    <section aria-label="Budget alerts" className="grid gap-3 md:grid-cols-3">
      {alerts.map((alert) => (
        <GlassCard as="article" key={alert.id} className="flex items-start gap-3 rounded-2xl px-4 py-3">
          <span aria-hidden="true" className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', TONE_STYLES[alert.tone].dot)} />
          <div className="flex min-w-0 flex-col">
            <h2 className="text-sm font-bold">{alert.title}</h2>
            <p className="truncate text-sm text-muted-foreground">{alert.detail}</p>
          </div>
        </GlassCard>
      ))}
    </section>
  )
}

function Tile({
  label, icon: Icon, tone, value, format, caption, captionTone, glowRing, children,
}: {
  label: string
  icon: LucideIcon
  tone: Tone | 'brand'
  value: number
  format: (n: number) => string
  caption?: string
  captionTone?: string
  glowRing?: boolean
  children?: React.ReactNode
}) {
  const animated = useCountUp(value)
  return (
    <GlassCard as="article" glowRing={glowRing} className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">{label}</h2>
        <span className={cn('flex size-8 items-center justify-center rounded-lg', TONE_STYLES[tone].soft)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight tabular-nums">
        <span aria-hidden="true">{format(animated)}</span>
        <span className="sr-only">{format(value)}</span>
      </p>
      {children}
      {caption ? <p className={cn('text-sm text-muted-foreground', captionTone)}>{caption}</p> : null}
    </GlassCard>
  )
}

export function daysLeftIn(month: string, today = new Date()) {
  const [y, m] = month.split('-').map(Number)
  if (today.getFullYear() !== y || today.getMonth() + 1 !== m) return null
  const days = new Date(y, m, 0).getDate()
  return days - today.getDate() + 1
}

export function BudgetSummary({ budgets, month }: { budgets: BudgetRow[]; month: string }) {
  const budgeted = budgets.reduce((s, b) => s + b.limit, 0)
  const spent = budgets.reduce((s, b) => s + b.spent, 0)
  const left = budgeted - spent
  const used = budgeted > 0 ? (spent / budgeted) * 100 : 0
  const days = daysLeftIn(month)
  const closeCount = budgets.filter((b) => b.percent >= CLOSE_AT && b.percent < 100).length
  const overCount = budgets.filter((b) => b.percent >= 100).length
  const leftCaption =
    left < 0 ? 'Across all budgets' : days ? `${formatINR(left / days)} a day for ${days} ${days === 1 ? 'day' : 'days'}` : 'Month finished'

  return (
    <section aria-label="Budget summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        label="Budgeted" icon={Target} tone="info" value={budgeted} format={formatINR}
        caption={`${budgets.length} ${budgets.length === 1 ? 'category' : 'categories'}`}
      />
      <Tile
        label="Spent" icon={ArrowUpRight} tone="danger" value={spent} format={formatINR}
        caption={closeCount + overCount ? `${closeCount} close, ${overCount} over` : 'Nothing close to a limit'}
      />
      <Tile
        label={left < 0 ? 'Over by' : 'Left to spend'} icon={PiggyBank} tone={left < 0 ? 'danger' : 'good'}
        value={Math.abs(left)} format={formatINR} caption={leftCaption} captionTone={left < 0 ? 'text-danger' : undefined}
      />
      <Tile label="Used" icon={Percent} tone="brand" value={used} format={(n) => `${Math.round(n)}%`} glowRing>
        <div
          role="progressbar" aria-label="Share of total budget used" aria-valuenow={Math.min(100, Math.round(used))}
          aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-hairline"
        >
          <div className="bar-gradient h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, used)}%` }} />
        </div>
      </Tile>
    </section>
  )
}
