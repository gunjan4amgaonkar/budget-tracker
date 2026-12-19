
import { cn } from '@/lib/utils'
import { CardHeader, GlassCard, ProgressBar } from './glass-card'
import { formatINR, TONE_STYLES } from './lib'
import type { Bill, Expense, Goal, Tone } from './mock-data'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function heatLevel(amount: number, max: number) {
  if (amount <= 0 || max <= 0) return 0
  return Math.min(4, Math.max(1, Math.ceil((amount / max) * 4)))
}

export function SpendingCalendar({
  daily,
  year,
  monthIndex,
  monthShort,
}: {
  daily: number[]
  year: number
  monthIndex: number
  monthShort: string
}) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1)
  const busiest = Math.max(0, ...daily)

  return (
    <GlassCard aria-labelledby="calendar-title" className="flex flex-col gap-5 p-5">
      <CardHeader id="calendar-title" title="Spending calendar" subtitle="Darker days cost more" />
      <div className="mx-auto flex w-full max-w-md flex-col gap-1.5">
        <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
          {WEEKDAYS.map((day) => (
            <span key={day} className="text-center text-xs font-medium text-muted-foreground">
              {day}
            </span>
          ))}
        </div>
        <ol className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingBlanks }, (_, index) => (
            <li key={`blank-${index}`} aria-hidden="true" />
          ))}
          {days.map((day) => {
            const isFuture = day > daily.length
            const amount = daily[day - 1] ?? 0
            const label = isFuture
              ? `${day} ${monthShort}: upcoming`
              : `${day} ${monthShort}: ${formatINR(amount)}`
            return (
              <li
                key={day}
                title={label}
                aria-label={label}
                className={cn(
                  'flex aspect-square items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-transform hover:scale-110',
                  isFuture ? 'heat-future' : `heat-${heatLevel(amount, busiest)}`,
                )}
              >
                {day}
              </li>
            )
          })}
        </ol>
      </div>
      <div className="mx-auto flex w-full max-w-md items-center justify-end gap-1.5 text-xs text-muted-foreground" aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span key={level} className={cn('size-3.5 rounded', `heat-${level}`)} />
        ))}
        <span>More</span>
      </div>
    </GlassCard>
  )
}

export function TopMerchants({ merchants }: { merchants: { name: string; amount: number; count: number }[] }) {
  const sorted = [...merchants].sort((a, b) => b.amount - a.amount)
  const max = sorted[0]?.amount ?? 1

  return (
    <GlassCard aria-labelledby="merchants-title" className="flex flex-col gap-5 p-5">
      <CardHeader id="merchants-title" title="Top places you spent at" subtitle="By total amount this month" />
      <ul className="flex flex-col gap-4">
        {sorted.map((merchant) => (
          <li key={merchant.name} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-semibold">{merchant.name}</span>
              <span className="flex items-baseline gap-3">
                <span className="text-muted-foreground">{merchant.count} payments</span>
                <span className="w-20 text-right font-semibold tabular-nums">{formatINR(merchant.amount)}</span>
              </span>
            </div>
            <ProgressBar value={(merchant.amount / max) * 100} label={`${merchant.name} share of top spend`} />
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}

function billStatus(dueInDays: number): { label: string; tone: Tone } {
  if (dueInDays < 0) return { label: 'Missed', tone: 'danger' }
  if (dueInDays <= 7) return { label: `${dueInDays}d`, tone: 'warn' }
  return { label: `${dueInDays}d`, tone: 'good' }
}

export function UpcomingBills({ bills }: { bills: Bill[] }) {
  const sorted = [...bills].sort((a, b) => a.dueInDays - b.dueInDays)
  const totalDue = bills.reduce((sum, bill) => sum + bill.amount, 0)

  return (
    <GlassCard aria-labelledby="bills-title" className="flex flex-col gap-5 p-5">
      <CardHeader id="bills-title" title="Coming up" subtitle={`${formatINR(totalDue)} in bills over the next month`} />
      <ul className="flex flex-col gap-1">
        {sorted.map((bill) => {
          const status = billStatus(bill.dueInDays)
          return (
            <li key={bill.id} className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-hairline">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 font-bold text-brand-ink"
              >
                {bill.name.charAt(0)}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold">{bill.name}</span>
                <span className="text-sm text-muted-foreground">
                  {bill.dueInDays < 0 ? 'Was due' : 'Due'} {bill.dueLabel}
                </span>
              </div>
              <span className="text-sm font-semibold tabular-nums">{formatINR(bill.amount)}</span>
              <span
                className={cn(
                  'w-16 rounded-full px-2 py-1 text-center text-xs font-bold',
                  TONE_STYLES[status.tone].soft,
                )}
              >
                {status.label}
                {status.label !== 'Missed' ? <span className="sr-only"> left</span> : null}
              </span>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}

export function SavingsGoals({ goals }: { goals: Goal[] }) {
  return (
    <GlassCard aria-labelledby="goals-title" className="flex flex-col gap-5 p-5">
      <CardHeader id="goals-title" title="Savings goals" subtitle={`${goals.length} goals in progress`} />
      <ul className="flex flex-col gap-5">
        {goals.map((goal) => {
          const percent = (goal.saved / goal.target) * 100
          return (
            <li key={goal.id} className="flex items-center gap-3">
              <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-hairline text-xl">
                {goal.emoji}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-semibold">{goal.name}</span>
                  <span className="font-semibold text-brand-ink tabular-nums">{Math.round(percent)}%</span>
                </div>
                <ProgressBar value={percent} label={`${goal.name} progress`} />
                <span className="text-sm text-muted-foreground tabular-nums">
                  {formatINR(goal.saved)} / {formatINR(goal.target)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}

export function MonthCompare({
  current,
  previous,
  currentLabel,
  previousLabel,
}: {
  current: { spent: number; income: number }
  previous: { spent: number; income: number }
  currentLabel: string
  previousLabel: string
}) {
  const max = Math.max(current.spent, current.income, previous.spent, previous.income, 1)
  const rows = [
    { label: 'Spent', now: current.spent, before: previous.spent, higherIsGood: false },
    { label: 'Income', now: current.income, before: previous.income, higherIsGood: true },
  ]

  return (
    <GlassCard aria-labelledby="compare-title" className="flex flex-col gap-5 p-5">
      <CardHeader
        id="compare-title"
        title="This month vs last month"
        action={
          <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
            <span className="flex items-center gap-1.5">
              <span className="bar-gradient size-2.5 rounded-full" />
              {currentLabel}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-muted-foreground/40" />
              {previousLabel}
            </span>
          </div>
        }
      />
      <div className="flex flex-col gap-6">
        {rows.map((row) => {
          const change = ((row.now - row.before) / Math.max(row.before, 1)) * 100
          const good = change >= 0 === row.higherIsGood
          return (
            <div key={row.label} className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-semibold">{row.label}</span>
                <span className={cn('font-semibold', good ? 'text-good' : 'text-danger')}>
                  {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
                </span>
              </div>
              {[
                { name: currentLabel, value: row.now, className: 'bar-gradient' },
                { name: previousLabel, value: row.before, className: 'bg-muted-foreground/40' },
              ].map((bar) => (
                <div key={bar.name} className="flex items-center gap-3">
                  <span className="w-8 text-xs text-muted-foreground">{bar.name}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-hairline">
                    <div
                      className={cn('h-full rounded-full transition-[width] duration-700', bar.className)}
                      style={{ width: `${(bar.value / max) * 100}%` }}
                    />
                  </div>
                  <span className="w-24 text-right text-sm font-semibold tabular-nums">{formatINR(bar.value)}</span>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </GlassCard>
  )
}

export function BiggestExpenses({ expenses }: { expenses: Expense[] }) {
  return (
    <GlassCard aria-labelledby="expenses-title" className="flex flex-col gap-3 p-5">
      <CardHeader id="expenses-title" title="Biggest expenses" subtitle="Single payments, largest first" />
      <ul className="flex flex-col divide-y divide-hairline">
        {[...expenses]
          .sort((a, b) => b.amount - a.amount)
          .map((expense) => (
            <li key={expense.id} className="flex items-center gap-4 py-3">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-sm font-semibold">{expense.description}</span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>{expense.date}</span>
                  <span aria-hidden="true">·</span>
                  <span>{expense.account}</span>
                  <span className="rounded-md bg-brand/10 px-1.5 py-0.5 text-xs font-medium text-brand-ink">
                    {expense.category}
                  </span>
                </span>
              </div>
              <span className="text-sm font-bold tabular-nums">{formatINR(expense.amount)}</span>
            </li>
          ))}
      </ul>
    </GlassCard>
  )
}
