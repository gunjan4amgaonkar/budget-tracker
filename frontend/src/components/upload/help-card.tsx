import { CreditCard, Globe, Repeat, ShieldCheck, Smartphone, Tags } from 'lucide-react'
import { CardHeader, GlassCard } from '../dash/glass-card'

const TIPS = [
  {
    icon: Smartphone,
    title: 'Bank app',
    detail: 'Open Accounts, then Statements. Pick the dates and download as PDF or Excel.',
  },
  {
    icon: Globe,
    title: 'Net banking',
    detail: 'Log in on the bank website, find “Account statement” and export the last 1 to 3 months.',
  },
  {
    icon: CreditCard,
    title: 'Credit card portal',
    detail: 'Download the monthly bill PDF. It is often locked with a password, usually part of your name and birth date.',
  },
]

const HOW = [
  { icon: Tags, text: 'Every row is read and sorted into a category like Food or Rent.' },
  { icon: Repeat, text: 'Money moved between your own accounts is matched, so it never counts as spending.' },
  { icon: ShieldCheck, text: 'Your PDF password is only used to open the file. It is never saved.' },
]

export function HelpCard() {
  return (
    <GlassCard aria-labelledby="help-title" className="flex flex-col gap-6 p-5 md:p-6">
      <CardHeader id="help-title" title="Where do I get a statement?" subtitle="Most banks let you download one in a minute." />
      <ul className="flex flex-col gap-4">
        {TIPS.map(({ icon: Icon, title, detail }) => (
          <li key={title} className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-ink"
            >
              <Icon className="size-4" />
            </span>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-sm leading-relaxed text-muted-foreground text-pretty">{detail}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3 border-t border-hairline pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">How importing works</h3>
        <ul className="flex flex-col gap-3">
          {HOW.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-2.5 text-sm leading-relaxed">
              <Icon className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
              <span className="text-pretty">{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </GlassCard>
  )
}
