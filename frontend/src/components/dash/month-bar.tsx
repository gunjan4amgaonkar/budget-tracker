
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ghostButton } from './lib'
import type { Account } from './mock-data'

export function MonthBar({
  monthLabel,
  monthValue,
  maxMonthValue,
  caption,
  canGoNext,
  accounts,
  accountId,
  onPrev,
  onNext,
  onPickMonth,
  onAccountChange,
  onExportExcel,
  onExportPdf,
}: {
  monthLabel: string
  monthValue: string
  maxMonthValue: string
  caption: string
  canGoNext: boolean
  accounts: Account[]
  accountId: string
  onPrev: () => void
  onNext: () => void
  onPickMonth: (value: string) => void
  onAccountChange: (id: string) => void
  onExportExcel: () => void
  onExportPdf: () => void
}) {
  return (
    <section
      aria-label="Period and filters"
      className="reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{monthLabel}</h1>
        <p className="text-sm text-muted-foreground">{caption}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button type="button" onClick={onPrev} className={cn(ghostButton, 'w-9 px-0')} aria-label="Previous month">
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <label htmlFor="month-picker" className="sr-only">
            Pick a month
          </label>
          <input
            id="month-picker"
            type="month"
            value={monthValue}
            max={maxMonthValue}
            onChange={(event) => event.target.value && onPickMonth(event.target.value)}
            className={cn(ghostButton, 'w-40 tabular-nums')}
          />
          <button
            type="button"
            onClick={onNext}
            disabled={!canGoNext}
            className={cn(ghostButton, 'w-9 px-0')}
            aria-label="Next month"
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>

        <label htmlFor="account-filter" className="sr-only">
          Account
        </label>
        <select
          id="account-filter"
          value={accountId}
          onChange={(event) => onAccountChange(event.target.value)}
          className={cn(ghostButton, 'pr-8')}
        >
          <option value="all">All accounts</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>

        <button type="button" onClick={onExportExcel} className={ghostButton}>
          <FileSpreadsheet className="size-4 text-good" aria-hidden="true" />
          Excel
        </button>
        <button type="button" onClick={onExportPdf} className={ghostButton}>
          <FileText className="size-4 text-danger" aria-hidden="true" />
          PDF
        </button>
      </div>
    </section>
  )
}
