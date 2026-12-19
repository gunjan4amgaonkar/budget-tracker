import { useEffect, useRef, useState, type ComponentType } from 'react'
import {
  Car, Check, CircleAlert, Clapperboard, Flame, GraduationCap, HeartPulse, House, LoaderCircle, Plane, Repeat,
  ShoppingBag, ShoppingCart, Tag, UtensilsCrossed, X, Zap,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '../dash/glass-card'
import { formatINR, ghostButton, primaryButton } from '../dash/lib'

export type BudgetCategory = { id: number; name: string; color: string }
export type BudgetRow = { id: number; category: number; limit: number; spent: number; percent: number }
export type BudgetStatus = 'ok' | 'close' | 'over' | 'none'

export const CLOSE_AT = 70

export function statusOf(budget?: BudgetRow): BudgetStatus {
  if (!budget) return 'none'
  if (budget.percent >= 100) return 'over'
  if (budget.percent >= CLOSE_AT) return 'close'
  return 'ok'
}

const ICONS: [RegExp, ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>][] = [
  [/food|dining|restaurant|grocer/i, UtensilsCrossed],
  [/shop/i, ShoppingBag],
  [/bill|utilit|electric|recharge/i, Zap],
  [/transport|fuel|travel|cab|auto/i, Car],
  [/health|medic|pharm/i, HeartPulse],
  [/entertain|movie|fun/i, Clapperboard],
  [/rent|home|house/i, House],
  [/trip|flight|holiday/i, Plane],
  [/educat|school|course/i, GraduationCap],
  [/mart|supermarket/i, ShoppingCart],
  [/subscri|emi|loan/i, Repeat],
]

function iconFor(name: string) {
  for (const [pattern, Icon] of ICONS) if (pattern.test(name)) return Icon
  return Tag
}

const CHIP: Record<BudgetStatus, { label: string; cls: string; Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }> | null }> = {
  ok: { label: 'On track', cls: 'bg-good/15 text-good', Icon: Check },
  close: { label: 'Close to limit', cls: 'bg-warn/15 text-warn', Icon: CircleAlert },
  over: { label: 'Over budget', cls: 'bg-danger/15 text-danger', Icon: Flame },
  none: { label: 'No budget', cls: 'border border-dashed border-hairline text-muted-foreground', Icon: null },
}

export function StatusChip({ status }: { status: BudgetStatus }) {
  const { label, cls, Icon } = CHIP[status]
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', cls)}>
      {Icon ? <Icon className="size-3.5" aria-hidden="true" /> : null}
      {label}
    </span>
  )
}

function Bar({ budget, status, label }: { budget?: BudgetRow; status: BudgetStatus; label: string }) {
  if (!budget) {
    return <div aria-hidden="true" className="h-2 w-full rounded-full border border-dashed border-hairline" />
  }
  const pct = budget.percent
  const main = pct > 100 ? (100 / pct) * 100 : Math.min(100, pct)
  const fill = status === 'over' ? 'bg-danger' : status === 'close' ? 'bg-warn' : 'bar-gradient'
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(100, Math.round(pct))}
      aria-valuemin={0}
      aria-valuemax={100}
      className="flex h-2 w-full overflow-hidden rounded-full bg-hairline"
    >
      <div className={cn('h-full rounded-full transition-[width] duration-700', fill)} style={{ width: `${main}%` }} />
      {pct > 100 ? <div className="h-full flex-1 bg-danger/35" /> : null}
    </div>
  )
}

export function BudgetCard({
  category,
  budget,
  onSave,
}: {
  category: BudgetCategory
  budget?: BudgetRow
  onSave: (category: BudgetCategory, value: string) => Promise<boolean>
}) {
  const status = statusOf(budget)
  const Icon = iconFor(category.name)
  const initial = budget ? String(budget.limit) : ''
  const [draft, setDraft] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const timer = useRef<number>()
  useEffect(() => setDraft(initial), [initial])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const changed = draft.trim() !== initial
  const inputId = `limit-${category.id}`

  async function save() {
    if (!changed || saving) return
    setSaving(true)
    const ok = await onSave(category, draft.trim())
    setSaving(false)
    if (ok) {
      setSaved(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setSaved(false), 1800)
    }
  }

  const left = budget ? budget.limit - budget.spent : 0
  return (
    <GlassCard
      as="article"
      aria-label={`${category.name} budget`}
      className={cn('flex flex-col gap-4 p-5', status === 'over' && 'border-danger/50', status === 'none' && 'border-dashed')}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${category.color}26`, color: category.color }}
          >
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
          <h3 className="truncate text-base font-semibold tracking-tight">{category.name}</h3>
        </div>
        <StatusChip status={status} />
      </div>

      {budget ? (
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-bold tabular-nums">
            {formatINR(budget.spent)} <span className="text-sm font-medium text-muted-foreground">of {formatINR(budget.limit)}</span>
          </p>
          <p className={cn('text-base font-bold tabular-nums', status === 'over' && 'text-danger')}>{Math.round(budget.percent)}%</p>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Bar budget={budget} status={status} label={`${category.name} budget used`} />
        <p className={cn('text-sm', status === 'over' ? 'font-medium text-danger' : 'text-muted-foreground')}>
          {!budget ? 'No budget set' : left >= 0 ? `${formatINR(left)} left` : `Over by ${formatINR(-left)}`}
        </p>
      </div>

      <form
        className="flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Monthly limit for {category.name}
        </label>
        <div className="flex h-10 min-w-0 flex-1 items-center gap-1.5 rounded-xl border border-hairline bg-surface px-3 focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/40">
          <span aria-hidden="true" className="text-sm text-muted-foreground">₹</span>
          <input
            id={inputId}
            type="number"
            min="0"
            step="100"
            inputMode="numeric"
            placeholder="Limit"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-sm tabular-nums outline-none placeholder:text-muted-foreground"
          />
          {draft ? (
            <button
              type="button"
              aria-label={`Clear limit for ${category.name}`}
              onClick={() => setDraft('')}
              className="rounded-md p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {saved && !changed ? (
          <span role="status" className="inline-flex h-10 items-center gap-1 px-2 text-sm font-medium text-good">
            <Check className="size-4" aria-hidden="true" />
            Saved
          </span>
        ) : (
          <button
            type="submit"
            disabled={!changed || saving}
            className={cn(budget ? ghostButton : primaryButton, 'h-10 px-4')}
          >
            {saving ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
            {budget ? (draft.trim() ? 'Save' : 'Remove') : 'Set budget'}
          </button>
        )}
      </form>
    </GlassCard>
  )
}
