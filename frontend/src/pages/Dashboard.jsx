import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, download } from "../api";
import { SEVERITY_STYLE } from "../components/AlertsBell.jsx";
import Icon from "../components/icons.jsx";
import { AnimatedNumber, btn2Cls, btnCls, Card, Delta, Empty, EmptyCard, ErrorBox, inputCls, Pill, Skeleton, Stat, spotlight } from "../components/ui.jsx";
import { useData } from "../data.jsx";
import { fmtDate, inr, monthLabel, monthShort, pctChange, shiftMonth, thisMonth } from "../lib";
import { useTheme } from "../theme.jsx";

const KIND_ICON = { bank: "🏦", cash: "💵", wallet: "📱", card: "💳" };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const money = (v) => inr(Math.round(v));

export default function Dashboard() {
  const { accounts, version, loadDemo } = useData();
  const { chart } = useTheme();
  const [month, setMonth] = useState(thisMonth());
  const [account, setAccount] = useState("");
  const [data, setData] = useState(null);
  const [extras, setExtras] = useState({ alerts: [], bills: [], goals: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const jumped = useRef(false);

  // Demo data was added or removed: look again for the latest month that has something to show.
  useEffect(() => {
    jumped.current = false;
    setAccount("");
  }, [version]);

  useEffect(() => {
    let cancelled = false;
    setError("");
    api("/summary/", { params: { month, account } })
      .then((d) => {
        if (cancelled) return;
        // Statements are usually from past months: on first load jump to the latest month that has data.
        if (!jumped.current) {
          jumped.current = true;
          if (d.months.length && !d.months.includes(month)) {
            setMonth(d.months[0]);
            return;
          }
        }
        setData(d);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [month, account, version]);

  // Alerts, bills and goals do not depend on the month, so they load separately and never block the page.
  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([api("/alerts/"), api("/recurring/"), api("/goals/")]).then(([a, b, g]) => {
      if (cancelled) return;
      setExtras({
        alerts: a.status === "fulfilled" ? a.value.alerts : [],
        bills: b.status === "fulfilled" ? b.value.items : [],
        goals: g.status === "fulfilled" ? g.value : [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const tryDemo = async () => {
    setBusy(true);
    setError("");
    try {
      await loadDemo();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const exportMonth = () =>
    download("/export/", { month, account, fmt: "xlsx" }, `budget-report-${month}.xlsx`).catch((e) => setError(e.message));

  const header = (
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{monthLabel(month)}</h1>
        <p className="text-sm text-slate-500">{account ? "One account" : "All accounts together"}</p>
      </div>
      <div className="no-print ml-auto flex flex-wrap items-center gap-2">
        <button className={btn2Cls} aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={`${inputCls} w-auto`} />
        <button className={btn2Cls} aria-label="Next month" disabled={month >= thisMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        <select value={account} onChange={(e) => setAccount(e.target.value)} className={`${inputCls} w-auto`}>
          <option value="">All accounts</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <button className={btn2Cls} onClick={exportMonth} title="Download this month as an Excel file"><Icon name="download" size={16} /> Excel</button>
        <button className={btn2Cls} onClick={() => window.print()} title="Print, or choose Save as PDF"><Icon name="printer" size={16} /> PDF</button>
      </div>
    </div>
  );

  if (!data) {
    return (
      <>
        {header}
        <ErrorBox>{error}</ErrorBox>
        {!error && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
          </div>
        )}
      </>
    );
  }

  // Brand new: no transactions anywhere yet. Show how to get started instead of a screen of zeros.
  if (data.counts.transactions === 0) {
    const steps = [
      { done: accounts.some((a) => a.kind !== "cash"), text: "Add your bank account, wallet or card", to: "/accounts", cta: "Add account" },
      { done: false, text: "Upload a statement (PDF, CSV or Excel) from your bank app", to: "/upload", cta: "Upload" },
      { done: data.counts.budgets > 0, text: "Set a monthly limit for the things you spend on most", to: "/budgets", cta: "Set budgets" },
    ];
    return (
      <>
        <ErrorBox>{error}</ErrorBox>
        <EmptyCard
          icon="📊"
          title="Welcome! Your dashboard is waiting for data"
          actions={
            <>
              <button className={btnCls} onClick={tryDemo} disabled={busy}><Icon name="sparkle" size={16} /> {busy ? "Loading sample data…" : "Try with sample data"}</button>
              <Link className={btn2Cls} to="/upload">Upload my statement</Link>
            </>
          }
        >
          See every chart working in one click with sample data. You can remove it any time, and it never touches your own accounts.
        </EmptyCard>
        <Card title="Getting started">
          <ol className="space-y-3 text-sm">
            {steps.map((s, i) => (
              <li key={s.text} className="flex items-center gap-3">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${s.done ? "btn-primary" : "bg-slate-100 text-slate-500"}`}>
                  {s.done ? "✓" : i + 1}
                </span>
                <span className={`flex-1 ${s.done ? "text-slate-400 line-through" : ""}`}>{s.text}</span>
                {!s.done && <Link className="font-semibold text-emerald-700 underline" to={s.to}>{s.cta}</Link>}
              </li>
            ))}
          </ol>
        </Card>
      </>
    );
  }

  const net = data.income - data.expense;
  const hasData = data.expense > 0 || data.income > 0 || data.transfers_out > 0 || data.transfers_in > 0;
  const totalSpent = data.by_category.reduce((s, c) => s + c.total, 0);
  const prev = data.previous;
  const prevLabel = monthShort(prev.month);
  const spentChange = pctChange(data.expense, prev.expense);
  const incomeChange = pctChange(data.income, prev.income);
  const savingsRate = data.income > 0 ? Math.round((net / data.income) * 100) : null;
  const showAccountCards = !account && accounts.length > 1;
  const tooltip = {
    contentStyle: { background: chart.tooltipBg, border: `1px solid ${chart.tooltipBorder}`, borderRadius: 12, color: chart.tooltipText, fontSize: 13 },
    labelStyle: { color: chart.tooltipText, fontWeight: 700 },
    itemStyle: { color: chart.tooltipText },
  };
  const topAlerts = extras.alerts.slice(0, 3);
  const upcoming = extras.bills.slice(0, 4);
  const goals = extras.goals.slice(0, 3);

  return (
    <>
      {header}
      <ErrorBox>{error}</ErrorBox>

      {topAlerts.length > 0 && (
        <div className="no-print grid gap-2 md:grid-cols-3">
          {topAlerts.map((a) => (
            <div key={`${a.kind}-${a.title}`} onMouseMove={spotlight} className="glow-card flex gap-3 p-3">
              <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_STYLE[a.severity]}`} />
              <div className="min-w-0 text-sm">
                <div className="font-bold text-slate-800">{a.title}</div>
                <div className="text-xs text-slate-500">{a.detail}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Spent" icon="upload" value={<AnimatedNumber value={data.expense} format={money} />} tone="text-rose-600" hint={<Delta change={spentChange} label={prevLabel} goodWhen="down" />} />
        <Stat label="Income" icon="download" value={<AnimatedNumber value={data.income} format={money} />} tone="text-emerald-600" hint={<Delta change={incomeChange} label={prevLabel} goodWhen="up" />} />
        <Stat label="Saved" icon="wallet" value={<AnimatedNumber value={net} format={money} />} tone={net >= 0 ? "text-slate-900" : "text-rose-600"} hint={net >= 0 ? "Income minus spending" : "You spent more than you earned"} />
        <Stat
          spin
          label="Savings rate"
          icon="sparkle"
          value={savingsRate === null ? "—" : <AnimatedNumber value={savingsRate} format={(v) => `${Math.round(v)}%`} />}
          tone={savingsRate === null ? "text-slate-400" : savingsRate >= 20 ? "text-emerald-600" : savingsRate >= 0 ? "text-amber-600" : "text-rose-600"}
          hint={savingsRate === null ? "Needs some income this month" : "Share of income you kept"}
        />
      </div>

      {(data.transfers_out > 0 || data.transfers_in > 0) && (
        <p className="text-xs text-slate-500">
          Money moved between your own accounts is not counted: {inr(data.transfers_out)} out, {inr(data.transfers_in)} in.
        </p>
      )}

      {showAccountCards && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.by_account.map((a) => {
            const kind = accounts.find((x) => x.id === a.id)?.kind;
            const accNet = a.income - a.spent;
            return (
              <button key={a.id} onMouseMove={spotlight} onClick={() => setAccount(String(a.id))} className="glow-card p-4 text-left">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                  <span>{KIND_ICON[kind] || "🏦"}</span>
                  <span className="truncate">{a.name}</span>
                </div>
                <div className="mt-2 flex justify-between text-xs text-slate-500">
                  <span>Spent <b className="text-rose-600">{inr(a.spent)}</b></span>
                  <span>In <b className="text-emerald-600">{inr(a.income)}</b></span>
                </div>
                <div className={`num mt-1 text-sm font-bold ${accNet >= 0 ? "text-slate-800" : "text-rose-600"}`}>
                  {accNet >= 0 ? "+" : "−"}{inr(Math.abs(accNet))} <span className="text-xs font-normal text-slate-400">net</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {account && (
        <button className="no-print self-start text-sm font-semibold text-emerald-700 underline" onClick={() => setAccount("")}>← Show all accounts</button>
      )}

      {!hasData ? (
        <EmptyCard icon="🗓️" title={`Nothing in ${monthLabel(month)}`} actions={
          <>
            {data.months.length > 0 && <button className={btnCls} onClick={() => setMonth(data.months[0])}>Go to {monthLabel(data.months[0])}</button>}
            <Link className={btn2Cls} to="/upload">Upload a statement</Link>
            <Link className={btn2Cls} to="/transactions">Add a cash expense</Link>
          </>
        }>
          This month has no transactions{account ? " in this account" : ""}.
        </EmptyCard>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Where the money went">
              {data.by_category.length === 0 ? (
                <Empty>No spending this month.</Empty>
              ) : (
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                  <div className="h-48 w-48 shrink-0">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={data.by_category} dataKey="total" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={2} stroke="none">
                          {data.by_category.map((c) => (
                            <Cell key={c.name} fill={c.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v) => inr(v)} {...tooltip} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="w-full space-y-1.5 text-sm">
                    {data.by_category.map((c) => (
                      <li key={c.name} className="flex items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color, boxShadow: `0 0 10px ${c.color}88` }} />
                        <span className="flex-1 truncate">{c.name}</span>
                        <span className="text-slate-500">{totalSpent ? Math.round((c.total / totalSpent) * 100) : 0}%</span>
                        <span className="num w-24 text-right font-semibold">{inr(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>

            <Card title="Spending by day">
              <div className="h-56">
                <ResponsiveContainer>
                  <BarChart data={data.daily.map((d) => ({ day: d.date.slice(8), total: d.total }))}>
                    <defs>
                      <linearGradient id="bar-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={chart.accent} />
                        <stop offset="100%" stopColor={chart.accent2} stopOpacity={0.55} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={chart.grid} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" tick={{ fontSize: 12, fill: chart.text }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: chart.text }} width={50} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v) => inr(v)} labelFormatter={(l) => `Day ${l}`} cursor={{ fill: "rgba(148,163,184,0.12)" }} {...tooltip} />
                    <Bar dataKey="total" fill="url(#bar-fill)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Spending calendar">
              <CalendarHeat month={month} daily={data.daily} />
            </Card>

            <Card title="Top places you spent at">
              {data.top_merchants.length === 0 ? (
                <Empty>No spending yet.</Empty>
              ) : (
                <ul className="space-y-3 text-sm">
                  {data.top_merchants.map((m) => (
                    <li key={m.name}>
                      <div className="flex justify-between gap-3">
                        <span className="truncate font-semibold">{m.name}</span>
                        <span className="num shrink-0">{inr(m.total)} <span className="text-xs text-slate-400">· {m.count}×</span></span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full" style={{ width: `${(m.total / data.top_merchants[0].total) * 100}%`, background: `linear-gradient(90deg, ${chart.accent}, ${chart.accent2})` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Coming up" action={<Link to="/bills" className="no-print text-xs font-semibold text-emerald-700 hover:underline">All bills</Link>}>
              {upcoming.length === 0 ? (
                <Empty>No regular bills found yet. They appear once a payment has repeated for two months.</Empty>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {upcoming.map((b) => (
                    <li key={`${b.name}-${b.amount}`} className="flex items-center gap-3 py-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 font-extrabold text-emerald-700">{b.name.slice(0, 1)}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold">{b.name}</div>
                        <div className="text-xs text-slate-500">{fmtDate(b.next_due)}</div>
                      </div>
                      <div className="text-right">
                        <div className="num font-semibold">{inr(b.amount)}</div>
                        <Pill tone={b.status === "overdue" ? "danger" : b.status === "due_soon" ? "warn" : "calm"}>
                          {b.status === "overdue" ? "Missed" : b.days_until <= 0 ? "Today" : `${b.days_until}d`}
                        </Pill>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card title="Savings goals" action={<Link to="/goals" className="no-print text-xs font-semibold text-emerald-700 hover:underline">All goals</Link>}>
              {goals.length === 0 ? (
                <Empty>No goals yet. <Link className="font-semibold text-emerald-700 underline" to="/goals">Create one</Link> and track it here.</Empty>
              ) : (
                <ul className="space-y-4 text-sm">
                  {goals.map((g) => (
                    <li key={g.id}>
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate font-semibold">{g.emoji} {g.name}</span>
                        <span className="num shrink-0 text-xs text-slate-500">{inr(g.saved_amount)} / {inr(g.target_amount)}</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${g.percent}%`, background: `linear-gradient(90deg, ${chart.accent}, ${chart.accent2})` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={`This month vs ${monthLabel(prev.month)}`}>
              <CompareBars
                rows={[
                  { label: "Spent", now: data.expense, before: prev.expense, color: "bg-rose-500" },
                  { label: "Income", now: data.income, before: prev.income, color: "bg-emerald-500" },
                ]}
                nowLabel={monthShort(month)}
                beforeLabel={prevLabel}
              />
            </Card>

            <Card title="Biggest expenses">
              {data.top_expenses.length === 0 ? (
                <Empty>No expenses yet.</Empty>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {data.top_expenses.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <div className="truncate">{t.description || "(no description)"}</div>
                        <div className="text-xs text-slate-500">{fmtDate(t.date)} · {t.account} · {t.category || "Uncategorized"}</div>
                      </div>
                      <div className="num shrink-0 font-semibold">{inr(t.amount)}</div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}

/** One square per day, darker = more spent. Hover (or long-press) a day to see the amount. */
function CalendarHeat({ month, daily }) {
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const offset = (new Date(y, m - 1, 1).getDay() + 6) % 7; // week starts on Monday
  const byDay = Object.fromEntries(daily.map((d) => [Number(d.date.slice(8)), d.total]));
  const max = Math.max(0, ...Object.values(byDay));
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-slate-400">
        {WEEKDAYS.map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          if (day === null) return <div key={`blank-${i}`} />;
          const total = byDay[day] || 0;
          const strength = max ? total / max : 0;
          return (
            <div
              key={day}
              title={`${day} ${monthShort(month)}: ${total ? inr(total) : "nothing spent"}`}
              className={`flex aspect-square items-center justify-center rounded-lg text-xs transition hover:scale-110 ${total ? "font-semibold" : "bg-slate-100 text-slate-400"}`}
              style={total ? {
                background: `linear-gradient(135deg, rgb(var(--glow-1) / ${0.2 + strength * 0.8}), rgb(var(--glow-2) / ${0.15 + strength * 0.6}))`,
                boxShadow: strength > 0.6 ? "0 0 14px -2px rgb(var(--glow-1) / 0.7)" : undefined,
                color: strength > 0.45 ? "#fff" : "rgb(var(--ink))",
              } : undefined}
            >
              {day}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1 text-[11px] text-slate-400">
        Less
        {[0.2, 0.45, 0.7, 1].map((a) => (
          <span key={a} className="h-3 w-3 rounded-sm" style={{ background: `rgb(var(--glow-1) / ${a})` }} />
        ))}
        More
      </div>
    </div>
  );
}

/** Two bars per row (this month and the month before) drawn to the same scale. */
function CompareBars({ rows, nowLabel, beforeLabel }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.before]));
  return (
    <div className="space-y-5 text-sm">
      {rows.map((r) => (
        <div key={r.label}>
          <div className="mb-1 font-semibold text-slate-700">{r.label}</div>
          {[[nowLabel, r.now, r.color], [beforeLabel, r.before, "bg-slate-300"]].map(([label, value, color]) => (
            <div key={label} className="mb-1 flex items-center gap-2">
              <span className="w-9 shrink-0 text-xs text-slate-500">{label}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${color}`} style={{ width: `${(value / max) * 100}%` }} />
              </div>
              <span className="num w-24 shrink-0 text-right text-xs">{inr(value)}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
