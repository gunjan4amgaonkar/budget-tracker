import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, download } from "../api";
import { CategoryDonut, DailyBars } from "../components/dash/chart-cards";
import { GlassCard } from "../components/dash/glass-card";
import { ghostButton, primaryButton } from "../components/dash/lib";
import { BiggestExpenses, MonthCompare, SavingsGoals, SpendingCalendar, TopMerchants, UpcomingBills } from "../components/dash/list-cards";
import { MonthBar } from "../components/dash/month-bar";
import { DashboardSkeleton, EmptyState } from "../components/dash/states";
import { AccountCards, AlertStrip, StatCards } from "../components/dash/summary-cards";
import { useData } from "../data.jsx";
import { monthLabel, monthShort, shiftMonth, thisMonth } from "../lib";

const KIND_EMOJI = { bank: "🏦", cash: "💵", wallet: "👛", card: "💳" };
const TONE = { danger: "danger", warning: "warn", info: "info" };

/** "2026-12-22" -> "22 Dec" */
function dayLabel(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${new Date(y, m - 1, d).toLocaleString("en-IN", { month: "short" })}`;
}

/** One number per day from the 1st up to today (or the whole month for past months). */
function dailyArray(month, daily) {
  const [y, m] = month.split("-").map(Number);
  const inMonth = new Date(y, m, 0).getDate();
  const length = month === thisMonth() ? new Date().getDate() : month > thisMonth() ? 0 : inMonth;
  const out = Array(length).fill(0);
  for (const d of daily) {
    const index = Number(d.date.slice(8)) - 1;
    if (index >= 0 && index < length) out[index] = d.total;
  }
  return out;
}

/** The donut palette has seven colours: keep the six biggest categories and fold the rest into "Other". */
function topCategories(list) {
  const items = list.map((c) => ({ name: c.name, amount: c.total }));
  if (items.length <= 7) return items;
  const rest = items.slice(6).reduce((sum, c) => sum + c.amount, 0);
  return [...items.slice(0, 6), { name: "Other", amount: rest }];
}

function Row({ index, className = "", children }) {
  return (
    <div className={`reveal ${className}`} style={{ animationDelay: `${index * 70}ms` }}>
      {children}
    </div>
  );
}

export default function Dashboard() {
  const { accounts, version, loadDemo } = useData();
  const navigate = useNavigate();
  const [month, setMonth] = useState(thisMonth());
  const [account, setAccount] = useState("");
  const [data, setData] = useState(null);
  const [allAccounts, setAllAccounts] = useState([]);
  const [extras, setExtras] = useState({ alerts: [], bills: [], goals: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const jumped = useRef(false);

  // Sample data was added or removed: look again for the latest month that has something to show.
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
        // Keep the account cards on screen while one account is selected.
        if (!account) setAllAccounts(d.by_account);
        setData(d);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [month, account, version]);

  // Alerts, bills and goals do not depend on the month, so they load on their own and never block the page.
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

  const exportExcel = () =>
    download("/export/", { month, account, fmt: "xlsx" }, `budget-report-${month}.xlsx`).catch((e) => setError(e.message));

  if (!data) {
    return error ? (
      <GlassCard className="p-5 text-sm text-danger" role="alert">{error}</GlassCard>
    ) : (
      <DashboardSkeleton />
    );
  }

  if (data.counts.transactions === 0) {
    return (
      <>
        {error && <GlassCard className="p-4 text-sm text-danger" role="alert">{error}</GlassCard>}
        <EmptyState busy={busy} onSampleData={tryDemo} onUpload={() => navigate("/upload")} />
      </>
    );
  }

  const prev = data.previous;
  const hasData = data.expense > 0 || data.income > 0 || data.transfers_out > 0 || data.transfers_in > 0;
  const accountList = allAccounts.map((a) => ({
    id: String(a.id),
    emoji: KIND_EMOJI[accounts.find((x) => x.id === a.id)?.kind] || "🏦",
    name: a.name,
    spent: a.spent,
    income: a.income,
  }));
  const alerts = extras.alerts.map((a) => ({ id: `${a.kind}-${a.title}`, tone: TONE[a.severity] || "info", title: a.title, detail: a.detail }));
  const bills = extras.bills.slice(0, 5).map((b) => ({
    id: `${b.name}-${b.amount}`,
    name: b.name,
    dueLabel: dayLabel(b.next_due),
    dueInDays: b.status === "overdue" ? -Math.max(1, Math.abs(b.days_until)) : b.days_until,
    amount: Number(b.amount),
  }));
  const goals = extras.goals.slice(0, 3).map((g) => ({ id: g.id, emoji: g.emoji, name: g.name, saved: Number(g.saved_amount), target: Number(g.target_amount) }));
  const expenses = data.top_expenses.map((t) => ({
    id: t.id,
    description: t.description || "(no description)",
    date: dayLabel(t.date),
    account: t.account,
    category: t.category || "Uncategorized",
    amount: Number(t.amount),
  }));
  const daily = dailyArray(month, data.daily);
  const selected = accounts.find((a) => String(a.id) === account);

  return (
    <>
      <MonthBar
        monthLabel={monthLabel(month)}
        monthValue={month}
        maxMonthValue={thisMonth()}
        caption={selected ? selected.name : "All accounts together"}
        canGoNext={month < thisMonth()}
        accounts={accounts.map((a) => ({ id: String(a.id), name: a.name }))}
        accountId={account || "all"}
        onPrev={() => setMonth(shiftMonth(month, -1))}
        onNext={() => month < thisMonth() && setMonth(shiftMonth(month, 1))}
        onPickMonth={(value) => setMonth(value > thisMonth() ? thisMonth() : value)}
        onAccountChange={(id) => setAccount(id === "all" ? "" : id)}
        onExportExcel={exportExcel}
        onExportPdf={() => window.print()}
      />

      {error && <GlassCard className="p-4 text-sm text-danger" role="alert">{error}</GlassCard>}

      {alerts.length > 0 && (
        <Row index={1}>
          <AlertStrip alerts={alerts} />
        </Row>
      )}
      <Row index={2}>
        <StatCards
          spent={data.expense}
          income={data.income}
          previousSpent={prev.expense}
          previousIncome={prev.income}
          previousLabel={monthShort(prev.month)}
        />
      </Row>
      {(data.transfers_out > 0 || data.transfers_in > 0) && (
        <p className="-mt-3 text-xs text-muted-foreground">
          Money moved between your own accounts is not counted as spending or income.
        </p>
      )}
      {accountList.length > 1 && (
        <Row index={3}>
          <AccountCards accounts={accountList} selectedId={account || "all"} onSelect={(id) => setAccount(id === "all" ? "" : id)} />
        </Row>
      )}

      {!hasData ? (
        <GlassCard className="flex flex-col items-center gap-4 px-6 py-10 text-center">
          <span aria-hidden="true" className="text-5xl">🗓️</span>
          <h2 className="text-xl font-bold tracking-tight">Nothing in {monthLabel(month)}</h2>
          <p className="text-sm text-muted-foreground">This month has no transactions{account ? " in this account" : ""}.</p>
          <div className="flex flex-wrap justify-center gap-3">
            {data.months.length > 0 && (
              <button type="button" className={primaryButton} onClick={() => setMonth(data.months[0])}>
                Go to {monthLabel(data.months[0])}
              </button>
            )}
            <button type="button" className={ghostButton} onClick={() => navigate("/upload")}>Upload a statement</button>
            <button type="button" className={ghostButton} onClick={() => navigate("/transactions")}>Add a cash expense</button>
          </div>
        </GlassCard>
      ) : (
        <>
          <Row index={4} className="grid gap-4 lg:grid-cols-2">
            <CategoryDonut categories={topCategories(data.by_category)} />
            <DailyBars daily={daily} monthShort={monthShort(month)} />
          </Row>
          <Row index={5} className="grid gap-4 lg:grid-cols-2">
            <SpendingCalendar
              daily={daily}
              year={Number(month.slice(0, 4))}
              monthIndex={Number(month.slice(5, 7)) - 1}
              monthShort={monthShort(month)}
            />
            <TopMerchants merchants={data.top_merchants.map((m) => ({ name: m.name, amount: m.total, count: m.count }))} />
          </Row>
          <Row index={6} className="grid gap-4 lg:grid-cols-2">
            <UpcomingBills bills={bills} />
            <SavingsGoals goals={goals} />
          </Row>
          <Row index={7} className="grid gap-4 lg:grid-cols-2">
            <MonthCompare
              current={{ spent: data.expense, income: data.income }}
              previous={{ spent: prev.expense, income: prev.income }}
              currentLabel={monthShort(month)}
              previousLabel={monthShort(prev.month)}
            />
            <BiggestExpenses expenses={expenses} />
          </Row>
        </>
      )}
    </>
  );
}
