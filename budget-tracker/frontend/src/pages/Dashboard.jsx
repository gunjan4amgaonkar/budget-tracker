import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { useData } from "../data.jsx";
import { fmtDate, inr, monthLabel, thisMonth } from "../lib";
import { Card, Empty, ErrorBox, Stat, inputCls } from "../components/ui.jsx";

export default function Dashboard() {
  const { accounts } = useData();
  const [month, setMonth] = useState(thisMonth());
  const [account, setAccount] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const jumped = useRef(false);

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
  }, [month, account]);

  const net = data ? data.income - data.expense : 0;
  const hasData = data && (data.expense > 0 || data.income > 0 || data.transfers_out > 0 || data.transfers_in > 0);
  const totalSpent = data ? data.by_category.reduce((s, c) => s + c.total, 0) : 0;

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-xl font-semibold">{monthLabel(month)}</h1>
          <p className="text-sm text-slate-500">{account ? "One account" : "All accounts together"}</p>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={`${inputCls} w-auto`} />
          <select value={account} onChange={(e) => setAccount(e.target.value)} className={`${inputCls} w-auto`}>
            <option value="">All accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </div>

      <ErrorBox>{error}</ErrorBox>

      {data && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Stat label="Spent" value={inr(data.expense)} tone="text-rose-600" />
            <Stat label="Income" value={inr(data.income)} tone="text-emerald-600" />
            <Stat label="Saved" value={inr(net)} tone={net >= 0 ? "text-slate-900" : "text-rose-600"} />
          </div>

          {(data.transfers_out > 0 || data.transfers_in > 0) && (
            <p className="text-xs text-slate-500">
              Money moved between your own accounts is not counted: {inr(data.transfers_out)} out, {inr(data.transfers_in)} in.
            </p>
          )}

          {!hasData ? (
            <Empty>
              Nothing in this month yet. <Link className="text-emerald-700 underline" to="/upload">Upload a bank statement</Link> or add a
              cash expense on the <Link className="text-emerald-700 underline" to="/transactions">Transactions</Link> page.
            </Empty>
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
                            <Pie data={data.by_category} dataKey="total" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={1}>
                              {data.by_category.map((c) => (
                                <Cell key={c.name} fill={c.color} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(v) => inr(v)} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <ul className="w-full space-y-1.5 text-sm">
                        {data.by_category.map((c) => (
                          <li key={c.name} className="flex items-center gap-2">
                            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: c.color }} />
                            <span className="flex-1 truncate">{c.name}</span>
                            <span className="text-slate-500">{totalSpent ? Math.round((c.total / totalSpent) * 100) : 0}%</span>
                            <span className="w-24 text-right font-medium">{inr(c.total)}</span>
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
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} width={50} />
                        <Tooltip formatter={(v) => inr(v)} labelFormatter={(l) => `Day ${l}`} />
                        <Bar dataKey="total" fill="#059669" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card title="By account (tap one to filter)">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr><th className="py-1">Account</th><th className="text-right">Spent</th><th className="text-right">Income</th></tr>
                    </thead>
                    <tbody>
                      {data.by_account.map((a) => (
                        <tr
                          key={a.id}
                          onClick={() => setAccount(String(a.id) === account ? "" : String(a.id))}
                          className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${String(a.id) === account ? "bg-emerald-50" : ""}`}
                        >
                          <td className="py-2">{a.name}</td>
                          <td className="text-right text-rose-600">{inr(a.spent)}</td>
                          <td className="text-right text-emerald-600">{inr(a.income)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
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
                          <div className="shrink-0 font-medium">{inr(t.amount)}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
