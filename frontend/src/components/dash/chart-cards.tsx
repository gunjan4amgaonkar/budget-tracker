
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CardHeader, GlassCard } from './glass-card'
import { formatCompactINR, formatINR, useReducedMotion } from './lib'

type TooltipPayload = { name?: string | number; value?: number | string }

function ChartTooltip({
  active,
  payload,
  label,
  formatLabel,
}: {
  active?: boolean
  payload?: TooltipPayload[]
  label?: string | number
  formatLabel?: (label: string | number) => string
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  const heading = formatLabel && label !== undefined ? formatLabel(label) : String(item.name ?? '')
  return (
    <div className="glass rounded-xl bg-surface-strong px-3 py-2 text-sm">
      <p className="text-muted-foreground">{heading}</p>
      <p className="font-bold tabular-nums">{formatINR(Number(item.value ?? 0))}</p>
    </div>
  )
}

export function CategoryDonut({ categories }: { categories: { name: string; amount: number }[] }) {
  const reduced = useReducedMotion()
  const total = categories.reduce((sum, c) => sum + c.amount, 0)

  return (
    <GlassCard aria-labelledby="categories-title" className="flex flex-col gap-5 p-5">
      <CardHeader
        id="categories-title"
        title="Where the money went"
        subtitle={`${categories.length} categories this month`}
      />
      <div className="flex flex-col items-center gap-6 sm:flex-row">
        <div className="relative size-52 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={categories}
                dataKey="amount"
                nameKey="name"
                innerRadius="68%"
                outerRadius="100%"
                paddingAngle={2}
                cornerRadius={6}
                stroke="none"
                isAnimationActive={!reduced}
              >
                {categories.map((category, index) => (
                  <Cell key={category.name} fill={`var(--cat-${(index % 7) + 1})`} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-muted-foreground">Total spent</span>
            <span className="text-lg font-bold tabular-nums">{formatINR(total)}</span>
          </div>
        </div>
        <ul className="flex w-full flex-col gap-2.5">
          {categories.map((category, index) => (
            <li key={category.name} className="flex items-center gap-3 text-sm">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: `var(--cat-${(index % 7) + 1})` }}
              />
              <span className="flex-1 truncate">{category.name}</span>
              <span className="w-10 text-right text-muted-foreground tabular-nums">
                {Math.round((category.amount / total) * 100)}%
              </span>
              <span className="w-20 text-right font-semibold tabular-nums">{formatINR(category.amount)}</span>
            </li>
          ))}
        </ul>
      </div>
    </GlassCard>
  )
}

export function DailyBars({ daily, monthShort }: { daily: number[]; monthShort: string }) {
  const reduced = useReducedMotion()
  const data = daily.map((amount, index) => ({ day: index + 1, amount }))
  const total = daily.reduce((sum, n) => sum + n, 0)
  const peakIndex = daily.indexOf(Math.max(...daily))

  return (
    <GlassCard aria-labelledby="daily-title" className="flex flex-col gap-5 p-5">
      <CardHeader
        id="daily-title"
        title="Spending by day"
        subtitle={`Daily average ${formatINR(total / Math.max(daily.length, 1))} · peak on ${peakIndex + 1} ${monthShort}`}
      />
      <div className="h-56 w-full" role="img" aria-label={`Bar chart of daily spending for ${daily.length} days`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="daily-bar-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: 'rgb(var(--glow-2))' }} />
                <stop offset="100%" style={{ stopColor: 'rgb(var(--glow-1))', stopOpacity: 0.55 }} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--hairline)" />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={formatCompactINR}
              width={52}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: 'rgb(var(--accent-rgb) / 0.08)' }}
              content={<ChartTooltip formatLabel={(day) => `${day} ${monthShort}`} />}
            />
            <Bar
              dataKey="amount"
              name="Spent"
              fill="url(#daily-bar-fill)"
              radius={[6, 6, 0, 0]}
              maxBarSize={22}
              isAnimationActive={!reduced}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </GlassCard>
  )
}
