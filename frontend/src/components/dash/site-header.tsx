
import {
  ArrowLeftRight,
  Bell,
  Check,
  LayoutDashboard,
  Landmark,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  PiggyBank,
  Receipt,
  Sun,
  Target,
  Upload,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { iconButton, TONE_STYLES } from './lib'
import type { Alert } from './mock-data'
import { PopoverMenu } from './popover-menu'
import { ACCENTS, useTheme, type Mode } from './theme-provider'

const NAV_ITEMS = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { label: 'Transactions', icon: ArrowLeftRight, to: '/transactions' },
  { label: 'Upload', icon: Upload, to: '/upload' },
  { label: 'Budgets', icon: PiggyBank, to: '/budgets' },
  { label: 'Bills', icon: Receipt, to: '/bills' },
  { label: 'Goals', icon: Target, to: '/goals' },
  { label: 'Accounts', icon: Landmark, to: '/accounts' },
]

const MODES: { id: Mode; label: string; icon: typeof Sun }[] = [
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'light', label: 'Light', icon: Sun },
]

const segmentButton =
  'flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70 aria-checked:bg-surface-strong aria-checked:text-foreground aria-checked:shadow-sm'

function MainNav({ className }: { className?: string }) {
  return (
    <nav aria-label="Main" className={className}>
      <ul className="flex items-center gap-1">
        {NAV_ITEMS.map(({ label, icon: Icon, to }) => (
          <li key={label}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70',
                  isActive ? 'bg-brand/15 text-foreground' : 'text-muted-foreground hover:bg-brand/10 hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('size-4', isActive && 'text-brand-ink')} aria-hidden="true" />
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function MenuLabel({ children }: { children: string }) {
  return <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</p>
}

export function SiteHeader({ alerts, onLogout, onRecovery }: { alerts: Alert[]; onLogout: () => void; onRecovery?: () => void }) {
  const { mode, setMode, accent, setAccent } = useTheme()

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-surface backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
        >
          <span
            aria-hidden="true"
            className="btn-glow flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-glow-1 to-glow-2 text-lg font-bold text-on-brand"
          >
            ₹
          </span>
          <span className="text-base font-bold tracking-tight">Budget Tracker</span>
        </Link>

        <MainNav className="ml-4 hidden xl:block" />

        <div className="ml-auto flex items-center gap-1">
          <PopoverMenu
            label={`Alerts, ${alerts.length} new`}
            trigger={
              <>
                <Bell className="size-5" aria-hidden="true" />
                {alerts.length > 0 ? (
                  <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.65rem] font-bold leading-none text-on-danger">
                    {alerts.length}
                  </span>
                ) : null}
              </>
            }
          >
            <div className="flex flex-col gap-3">
              <MenuLabel>Alerts</MenuLabel>
              <ul className="flex flex-col gap-1">
                {alerts.length === 0 ? <li className="p-2 text-sm text-muted-foreground">All clear. Nothing needs your attention.</li> : null}
                {alerts.map((alert) => (
                  <li key={alert.id} className="flex gap-3 rounded-xl p-2 hover:bg-hairline">
                    <span
                      aria-hidden="true"
                      className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE_STYLES[alert.tone].dot)}
                    />
                    <div className="flex flex-col gap-0.5">
                      <p className="text-sm font-semibold">{alert.title}</p>
                      <p className="text-sm leading-relaxed text-muted-foreground">{alert.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </PopoverMenu>

          <PopoverMenu label="Theme" trigger={<Palette className="size-5" aria-hidden="true" />}>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <MenuLabel>Appearance</MenuLabel>
                <div role="radiogroup" aria-label="Colour mode" className="flex gap-1 rounded-xl bg-hairline p-1">
                  {MODES.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={mode === id}
                      onClick={() => setMode(id)}
                      className={segmentButton}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <MenuLabel>Accent</MenuLabel>
                <div className="flex gap-3">
                  {ACCENTS.map(({ id, label }) => (
                    <button
                      key={id}
                      type="button"
                      data-accent={id}
                      aria-label={`${label} accent`}
                      aria-pressed={accent === id}
                      onClick={() => setAccent(id)}
                      className="flex size-9 items-center justify-center rounded-full bg-linear-to-br from-glow-1 to-glow-2 text-on-brand ring-offset-2 ring-offset-background transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground aria-pressed:ring-2 aria-pressed:ring-foreground"
                    >
                      {accent === id ? <Check className="size-4" aria-hidden="true" /> : null}
                    </button>
                  ))}
                </div>
              </div>

            </div>
          </PopoverMenu>

          {onRecovery ? (
            <button type="button" className={iconButton} aria-label="Recovery code" title="Recovery code" onClick={onRecovery}>
              <KeyRound className="size-5" aria-hidden="true" />
            </button>
          ) : null}

          <button type="button" className={iconButton} aria-label="Log out" onClick={onLogout}>
            <LogOut className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <MainNav className="no-scrollbar overflow-x-auto px-4 pb-2.5 md:px-6 xl:hidden" />
    </header>
  )
}
