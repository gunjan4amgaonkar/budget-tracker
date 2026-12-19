import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, Sparkles, TriangleAlert, PiggyBank } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '../dash/glass-card'
import { formatINR, ghostButton, primaryButton } from '../dash/lib'
import { BudgetCard, statusOf, type BudgetCategory, type BudgetRow, type BudgetStatus } from './budget-card'
import { BudgetAlerts, BudgetSummary, type Alert } from './summary'

type Filter = 'all' | BudgetStatus

export function BudgetsView({
  month, monthTitle, categories, budgets, loading, error, message, busy,
  onPrev, onNext, onPickMonth, onSave, onSuggest, onRetry,
}: {
  month: string
  monthTitle: string
  categories: BudgetCategory[]
  budgets: BudgetRow[]
  loading: boolean
  error: string
  message: string
  busy: boolean
  onPrev: () => void
  onNext: () => void
  onPickMonth: (value: string) => void
  onSave: (category: BudgetCategory, value: string) => Promise<boolean>
  onSuggest: () => void
  onRetry: () => void
}) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const byCategory = useMemo(() => new Map(budgets.map((b) => [b.category, b])), [budgets])

  const counts = useMemo(() => {
    const c = { all: categories.length, ok: 0, close: 0, over: 0, none: 0 }
    for (const cat of categories) c[statusOf(byCategory.get(cat.id))]++
    return c
  }, [categories, byCategory])

  const visible = categories.filter((cat) => {
    if (filter !== 'all' && statusOf(byCategory.get(cat.id)) !== filter) return false
    return cat.name.toLowerCase().includes(query.trim().toLowerCase())
  })

  const alerts: Alert[] = useMemo(() => {
    const named = new Map(categories.map((c) => [c.id, c.name]))
    const list: Alert[] = budgets
      .filter((b) => b.percent >= 70)
      .sort((a, b) => b.percent - a.percent)
      .slice(0, 3)
      .map((b) => {
        const name = named.get(b.category) ?? 'A category'
        return b.percent >= 100
          ? { id: `o${b.id}`, tone: 'danger', title: `${name} is over budget`, detail: `${formatINR(b.spent)} spent of ${formatINR(b.limit)}, ${Math.round(b.percent - 100)}% over` }
          : { id: `c${b.id}`, tone: 'warn', title: `${name} is close to its limit`, detail: `${formatINR(b.spent)} of ${formatINR(b.limit)} used (${Math.round(b.percent)}%)` }
      })
    if (list.length === 0 && budgets.length > 0) list.push({ id: 'ok', tone: 'good', title: 'All budgets on track', detail: 'Every category is under 70% of its limit' })
    return list
  }, [budgets, categories])

  const tabs: [Filter, string][] = [['all', 'All'], ['ok', 'On track'], ['close', 'Close to limit'], ['over', 'Over budget'], ['none', 'No budget']]

  return (
    <>
      <section aria-label="Month" className="reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">Monthly budgets</h1>
          <p className="text-sm text-muted-foreground">Set a limit per category. Progress is for {monthTitle}.</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={onPrev} className={cn(ghostButton, 'w-9 px-0')} aria-label="Previous month">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <label htmlFor="budget-month" className="sr-only">Pick a month</label>
          <input id="budget-month" type="month" value={month} onChange={(e) => e.target.value && onPickMonth(e.target.value)} className={cn(ghostButton, 'w-40 tabular-nums')} />
          <button type="button" onClick={onNext} className={cn(ghostButton, 'w-9 px-0')} aria-label="Next month">
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" onClick={onRetry} className={ghostButton}>Try again</button>
        </div>
      ) : null}
      {message ? <p role="status" className="rounded-2xl border border-good/30 bg-good/10 px-4 py-3 text-sm text-good">{message}</p> : null}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-56 rounded-2xl" />)}
        </div>
      ) : (
        <>
          <BudgetAlerts alerts={alerts} />
          <BudgetSummary budgets={budgets} month={month} />

          {budgets.length === 0 ? (
            <GlassCard className="flex flex-col items-center gap-4 p-8 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-ink">
                <PiggyBank className="size-7" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold tracking-tight">No budgets yet</h2>
                <p className="max-w-md text-sm text-muted-foreground text-pretty">
                  Type a limit next to a category, or let the app suggest limits from what you spent in {monthTitle}.
                </p>
              </div>
              <button type="button" onClick={onSuggest} disabled={busy} className={primaryButton}>
                <Sparkles className="size-4" aria-hidden="true" />
                Suggest budgets
              </button>
            </GlassCard>
          ) : null}

          <section aria-label="Filters" className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div role="group" aria-label="Filter by status" className="no-scrollbar flex gap-2 overflow-x-auto">
              {tabs.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={cn(
                    'inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70',
                    filter === key ? 'border-brand/60 bg-brand/15 text-brand-ink' : 'border-hairline bg-surface text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                  <span className="tabular-nums text-xs opacity-80">{counts[key]}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="budget-search" className="sr-only">Search categories</label>
              <div className="flex h-9 flex-1 items-center gap-2 rounded-xl border border-hairline bg-surface px-3 focus-within:ring-2 focus-within:ring-brand/60 md:w-56 md:flex-none">
                <Search className="size-4 text-muted-foreground" aria-hidden="true" />
                <input id="budget-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search categories" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
              </div>
              <button type="button" onClick={onSuggest} disabled={busy} className={ghostButton}>
                <Sparkles className="size-4" aria-hidden="true" />
                Suggest budgets
              </button>
            </div>
          </section>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No categories match.</p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visible.map((cat) => (
                <BudgetCard key={cat.id} category={cat} budget={byCategory.get(cat.id)} onSave={onSave} />
              ))}
            </div>
          )}
          <p className="text-xs text-muted-foreground">Clear the box and press Remove to delete a budget.</p>
        </>
      )}
    </>
  )
}
