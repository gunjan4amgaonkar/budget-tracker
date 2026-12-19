
import { Link } from 'react-router-dom'
import { Banknote, Check, CreditCard, Landmark, Plus, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { trackPointer } from '../dash/glass-card'
import type { UploadAccount, UploadAccountIcon } from './data'

const ACCOUNT_ICONS: Record<UploadAccountIcon, typeof Landmark> = {
  bank: Landmark,
  card: CreditCard,
  wallet: Wallet,
  cash: Banknote,
}

export function AccountPicker({
  accounts,
  value,
  onChange,
  disabled,
}: {
  accounts: UploadAccount[]
  value: string | null
  onChange: (id: string) => void
  disabled?: boolean
}) {
  return (
    <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
      <legend className="mb-4 text-lg font-semibold tracking-tight text-balance">
        Which account is this statement from?
      </legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {accounts.map((account) => {
          const checked = value === account.id
          const Icon = ACCOUNT_ICONS[account.icon]
          return (
            <label
              key={account.id}
              onPointerMove={trackPointer}
              className={cn(
                'glass flex cursor-pointer items-center gap-3 rounded-2xl p-4 transition-transform duration-300 hover:-translate-y-0.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/70 has-[:disabled]:cursor-not-allowed',
                checked && 'glow-ring',
              )}
            >
              <input
                type="radio"
                name="account"
                value={account.id}
                checked={checked}
                onChange={() => onChange(account.id)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors',
                  checked ? 'bg-brand/20 text-brand-ink' : 'bg-hairline text-muted-foreground',
                )}
              >
                <Icon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{account.name}</span>
                <span className="text-sm text-muted-foreground">{account.type}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors',
                  checked
                    ? 'border-transparent bg-linear-to-br from-glow-1 to-glow-2 text-on-brand'
                    : 'border-hairline',
                )}
              >
                {checked ? <Check className="size-3.5" /> : null}
              </span>
            </label>
          )
        })}
      </div>
      <Link
        to="/accounts"
        className="inline-flex items-center gap-1.5 self-start rounded-lg text-sm font-medium text-brand-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
      >
        <Plus className="size-4" aria-hidden="true" />
        Not listed? Add the account first
      </Link>
    </fieldset>
  )
}
