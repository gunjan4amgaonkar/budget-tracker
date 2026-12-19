
import { ArrowDownLeft, ArrowUpRight, Percent, PiggyBank, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from './glass-card'
import { formatINR, TONE_STYLES, useCountUp } from './lib'
import type { Account, Alert, Tone } from './mock-data'

export function AlertStrip({ alerts }: { alerts: Alert[] }) {
  return (
    <section aria-label="Alerts" className="grid gap-3 md:grid-cols-3">
      {alerts.slice(0, 3).map((alert) => (
        <GlassCard as="article" key={alert.id} className="flex items-start gap-3 rounded-2xl px-4 py-3">
          <span
            aria-hidden="true"
            className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', TONE_STYLES[alert.tone].dot)}
          />
          <div className="flex min-w-0 flex-col">
            <h2 className="text-sm font-bold">{alert.title}</h2>
            <p className="truncate text-sm text-muted-foreground">{alert.detail}</p>
          </div>
        </GlassCard>
      ))}
    </section>
  )
}

type StatItem = {
  label: string
  icon: LucideIcon
  tone: Tone | 'brand'
  value: number
  previous: number
  kind: 'currency' | 'percent'
  higherIsGood: boolean
  glowRing?: boolean
}

function StatCard({ item, previousLabel }: { item: StatItem; previousLabel: string }) {
  const animated = useCountUp(item.value)
  const format = (n: number) => (item.kind === 'currency' ? formatINR(n) : `${n.toFixed(1)}%`)

  const delta =
    item.kind === 'currency'
      ? ((item.value - item.previous) / Math.abs(item.previous || 1)) * 100
      : item.value - item.previous
  const isUp = delta >= 0
  const isGood = isUp === item.higherIsGood
  const deltaText =
    item.kind === 'currency' ? `${Math.abs(delta).toFixed(0)}%` : `${Math.abs(delta).toFixed(1)} pts`
  const Icon = item.icon

  return (
    <GlassCard as="article" glowRing={item.glowRing} className="flex flex-col gap-4 p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">{item.label}</h2>
        <span className={cn('flex size-8 items-center justify-center rounded-lg', TONE_STYLES[item.tone].soft)}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="text-3xl font-bold tracking-tight tabular-nums">
        <span aria-hidden="true">{format(animated)}</span>
        <span className="sr-only">{format(item.value)}</span>
      </p>
      <p className="text-sm text-muted-foreground">
        <span className={cn('font-semibold', isGood ? 'text-good' : 'text-danger')}>
          {isUp ? '▲' : '▼'} {deltaText}
        </span>{' '}
        vs {previousLabel}
      </p>
    </GlassCard>
  )
}

export function StatCards({
  spent,
  income,
  previousSpent,
  previousIncome,
  previousLabel,
}: {
  spent: number
  income: number
  previousSpent: number
  previousIncome: number
  previousLabel: string
}) {
  const saved = income - spent
  const previousSaved = previousIncome - previousSpent
  const rate = income > 0 ? (saved / income) * 100 : 0
  const previousRate = previousIncome > 0 ? (previousSaved / previousIncome) * 100 : 0

  const items: StatItem[] = [
    { label: 'Spent', icon: ArrowUpRight, tone: 'danger', value: spent, previous: previousSpent, kind: 'currency', higherIsGood: false },
    { label: 'Income', icon: ArrowDownLeft, tone: 'good', value: income, previous: previousIncome, kind: 'currency', higherIsGood: true },
    { label: 'Saved', icon: PiggyBank, tone: 'brand', value: saved, previous: previousSaved, kind: 'currency', higherIsGood: true },
    { label: 'Savings rate', icon: Percent, tone: 'brand', value: rate, previous: previousRate, kind: 'percent', higherIsGood: true, glowRing: true },
  ]

  return (
    <section aria-label="Monthly summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <StatCard key={item.label} item={item} previousLabel={previousLabel} />
      ))}
    </section>
  )
}

export function AccountCards({
  accounts,
  selectedId,
  onSelect,
}: {
  accounts: Account[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <section aria-label="Accounts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {accounts.map((account) => {
        const net = account.income - account.spent
        const selected = selectedId === account.id
        return (
          <GlassCard as="article" key={account.id} className={cn('p-0', selected && 'glow-ring')}>
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onSelect(selected ? 'all' : account.id)}
              className="flex w-full flex-col gap-3 rounded-[inherit] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
            >
              <div className="flex items-center gap-3">
                <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-xl bg-hairline text-xl">
                  {account.emoji}
                </span>
                <h2 className="truncate font-semibold">{account.name}</h2>
              </div>
              <div className="flex items-end justify-between gap-2">
                <p className="text-sm text-muted-foreground tabular-nums">
                  Spent {formatINR(account.spent)} / In {formatINR(account.income)}
                </p>
                <p className={cn('text-sm font-bold tabular-nums', net >= 0 ? 'text-good' : 'text-danger')}>
                  <span className="sr-only">Net </span>
                  {net >= 0 ? '+' : '−'}
                  {formatINR(Math.abs(net))}
                </p>
              </div>
            </button>
          </GlassCard>
        )
      })}
    </section>
  )
}
