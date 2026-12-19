
import { Link } from 'react-router-dom'
import { ArrowRight, Check, RotateCcw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { GlassCard } from '../dash/glass-card'
import { ghostButton, primaryButton, useCountUp } from '../dash/lib'
import type { ImportResultData } from './data'
import { Stepper } from './stepper'

type Result = ImportResultData

function StatTile({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  const shown = useCountUp(value, highlight ? 1200 : 900)
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 rounded-2xl p-4',
        highlight ? 'glass glow-ring col-span-2 sm:col-span-1' : 'border border-hairline bg-hairline',
      )}
    >
      <dt className="text-sm leading-snug text-muted-foreground text-pretty">{label}</dt>
      <dd
        className={cn(
          'font-bold tabular-nums tracking-tight',
          highlight ? 'text-4xl text-good md:text-5xl' : 'text-2xl md:text-3xl',
        )}
      >
        {Math.round(shown)}
      </dd>
    </div>
  )
}

function DateRange({ result }: { result: Result }) {
  const { window, covered } = result
  if (!result.coveredLabel) return null
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="text-muted-foreground">Dates covered: </span>
        <span className="font-semibold">{result.coveredLabel}</span>
      </p>
      {window && covered ? (
      <div aria-hidden="true" className="flex flex-col gap-1.5">
        <div className="relative h-2 overflow-hidden rounded-full bg-hairline">
          <div
            className="bar-gradient absolute inset-y-0 rounded-full"
            style={{
              left: `${(covered.startDay / window.days) * 100}%`,
              width: `${(covered.days / window.days) * 100}%`,
            }}
          />
          {window.mid !== null ? (
            <div className="absolute inset-y-0 w-px bg-background/70" style={{ left: `${(window.mid / window.days) * 100}%` }} />
          ) : null}
        </div>
        <div className="relative h-4 text-xs text-muted-foreground">
          <span className="absolute left-0">{window.startLabel}</span>
          {window.mid !== null ? (
            <span className="absolute -translate-x-1/2" style={{ left: `${(window.mid / window.days) * 100}%` }}>
              {window.midLabel}
            </span>
          ) : null}
          <span className="absolute right-0">{window.endLabel}</span>
        </div>
      </div>
      ) : null}
    </div>
  )
}

export function ImportResult({
  result,
  accountName,
  fileName,
  onReset,
}: {
  result: Result
  accountName: string
  fileName: string
  onReset: () => void
}) {
  return (
    <GlassCard aria-labelledby="import-done" className="reveal flex flex-col gap-8 p-5 md:p-7">
      <Stepper current={3} />

      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="success-halo flex size-14 shrink-0 items-center justify-center rounded-full bg-good/15 text-good"
        >
          <Check className="size-7" strokeWidth={2.5} />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2
            id="import-done"
            tabIndex={-1}
            ref={(el) => el?.focus()}
            className="text-2xl font-bold tracking-tight outline-none"
          >
            Import complete
          </h2>
          <p className="truncate text-sm text-muted-foreground">
            {accountName} · {fileName}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Found in file" value={result.found} />
        <StatTile label="New transactions added" value={result.added} highlight />
        <StatTile label="Already in the app (skipped)" value={result.skipped} />
        <StatTile label="Transfers between your accounts detected" value={result.transfers} />
      </dl>

      <DateRange result={result} />

      {result.warnings.length > 0 ? (
        <section aria-labelledby="import-warnings" className="flex flex-col gap-3 rounded-2xl border border-warn/30 bg-warn/10 p-4">
          <h3 id="import-warnings" className="flex items-center gap-2 text-sm font-semibold text-warn">
            <TriangleAlert className="size-4" aria-hidden="true" />
            {result.warnings.length} {result.warnings.length === 1 ? 'thing' : 'things'} to check
          </h3>
          <ul className="flex flex-col gap-2">
            {result.warnings.map((warning) => (
              <li key={warning} className="flex gap-2.5 text-sm leading-relaxed">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-warn" />
                {warning}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/transactions" className={primaryButton}>
          View transactions
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        <button type="button" onClick={onReset} className={cn(ghostButton, 'h-11 px-5')}>
          <RotateCcw className="size-4" aria-hidden="true" />
          Upload another file
        </button>
      </div>
    </GlassCard>
  )
}
