
import { Upload } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from './glass-card'
import { ghostButton, primaryButton } from './lib'

function Block({ className }: { className: string }) {
  return <div className={cn('skeleton', className)} />
}

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">Loading your dashboard</span>
      <div className="grid gap-3 md:grid-cols-3" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <GlassCard as="div" key={i} className="flex items-center gap-3 rounded-2xl px-4 py-3">
            <Block className="size-2.5 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Block className="h-3.5 w-2/5" />
              <Block className="h-3 w-4/5" />
            </div>
          </GlassCard>
        ))}
      </div>
      {[0, 1].map((row) => (
        <div key={row} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <GlassCard as="div" key={i} className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between">
                <Block className="h-3.5 w-20" />
                <Block className="size-8" />
              </div>
              <Block className={row === 0 ? 'h-8 w-3/4' : 'h-4 w-full'} />
              <Block className="h-3 w-1/2" />
            </GlassCard>
          ))}
        </div>
      ))}
      <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true">
        {[0, 1].map((i) => (
          <GlassCard as="div" key={i} className="flex flex-col gap-5 p-5">
            <Block className="h-4 w-40" />
            <Block className="h-52 w-full" />
          </GlassCard>
        ))}
      </div>
    </div>
  )
}

const STEPS = [
  { title: 'Add your money', detail: 'Upload a bank or card statement (CSV, Excel or PDF).' },
  { title: 'Set monthly budgets', detail: 'Pick limits for food, shopping and the rest.' },
  { title: 'Create a savings goal', detail: 'A trip, a laptop, an emergency fund.' },
]

export function EmptyState({ onSampleData, onUpload, busy }: { onSampleData: () => void; onUpload: () => void; busy?: boolean }) {
  return (
    <GlassCard aria-labelledby="empty-title" className="reveal mx-auto flex w-full max-w-3xl flex-col items-center gap-8 px-6 py-12 text-center md:px-12">
      <span aria-hidden="true" className="text-6xl">
        🌱
      </span>
      <div className="flex flex-col gap-3">
        <h1 id="empty-title" className="text-3xl font-bold tracking-tight text-balance md:text-4xl">
          Welcome! Your dashboard is waiting for data
        </h1>
        <p className="mx-auto max-w-lg leading-relaxed text-muted-foreground text-pretty">
          Bring in a statement and Budget Tracker sorts every rupee into categories, spots bills and shows where your
          month went.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={onSampleData} disabled={busy} className={cn(primaryButton, 'disabled:opacity-60')}>
          {busy ? 'Loading sample data…' : 'Try with sample data'}
        </button>
        <button type="button" onClick={onUpload} className={cn(ghostButton, 'h-11 px-5')}>
          <Upload className="size-4" aria-hidden="true" />
          Upload my statement
        </button>
      </div>
      <div className="flex w-full flex-col gap-3 border-t border-hairline pt-8 text-left">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Getting started</h2>
        <ol className="grid gap-3 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3 rounded-xl bg-hairline p-4">
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-full border border-brand/50 text-sm font-bold text-brand-ink"
              >
                {index + 1}
              </span>
              <div className="flex flex-col gap-1">
                <span className="text-sm font-semibold">{step.title}</span>
                <span className="text-sm leading-relaxed text-muted-foreground">{step.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </GlassCard>
  )
}
