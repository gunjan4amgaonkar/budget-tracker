import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useData } from "../data.jsx";
import { inr, monthLabel, thisMonth } from "../lib";
import { btn2Cls, Card, ErrorBox, inputCls, Notice } from "../components/ui.jsx";

const NOT_BUDGETED = new Set(["Salary & Income", "Transfer"]);

export default function Budgets() {
  const { categories } = useData();
  const [month, setMonth] = useState(thisMonth());
  const [budgets, setBudgets] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    api("/budgets/status/", { params: { month } })
      .then((d) => {
        setBudgets(d.budgets);
        setDrafts({});
      })
      .catch((e) => setError(e.message));
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const byCategory = Object.fromEntries(budgets.map((b) => [b.category, b]));

  const save = async (category) => {
    setError("");
    setMessage("");
    const existing = byCategory[category.id];
    const raw = drafts[category.id];
    const value = raw === undefined ? (existing ? String(existing.limit) : "") : raw;
    try {
      if (!value || Number(value) <= 0) {
        if (existing) await api(`/budgets/${existing.id}/`, { method: "DELETE" });
      } else if (existing) {
        await api(`/budgets/${existing.id}/`, { method: "PATCH", json: { monthly_limit: value } });
      } else {
        await api("/budgets/", { method: "POST", json: { category: category.id, monthly_limit: value } });
      }
      setMessage(`Saved budget for ${category.name}.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold">Monthly budgets</h1>
          <p className="text-sm text-slate-500">Set a limit per category. Progress below is for {monthLabel(month)}.</p>
        </div>
        <input type="month" className={`${inputCls} ml-auto w-auto`} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <Notice>{message}</Notice>

      <Card className="divide-y divide-slate-100 p-0">
        {categories.filter((c) => !NOT_BUDGETED.has(c.name)).map((c) => {
          const b = byCategory[c.id];
          const pct = b ? Math.min(b.percent, 100) : 0;
          const bar = !b ? "bg-slate-300" : b.percent >= 100 ? "bg-rose-500" : b.percent >= 70 ? "bg-amber-500" : "bg-emerald-500";
          return (
            <div key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: c.color }} />
              <div className="min-w-[10rem] flex-1">
                <div className="text-sm font-medium">{c.name}</div>
                {b ? (
                  <>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {inr(b.spent)} of {inr(b.limit)} ({b.percent}%)
                      {b.percent >= 100 && <span className="font-medium text-rose-600"> · over budget</span>}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-slate-400">No budget set</div>
                )}
              </div>
              <input
                type="number"
                min="0"
                step="100"
                placeholder="₹ limit"
                className={`${inputCls} w-28`}
                value={drafts[c.id] ?? (b ? b.limit : "")}
                onChange={(e) => setDrafts((d) => ({ ...d, [c.id]: e.target.value }))}
              />
              <button className={btn2Cls} onClick={() => save(c)}>Save</button>
            </div>
          );
        })}
      </Card>
      <p className="text-xs text-slate-500">Clear the box and press Save to remove a budget.</p>
    </>
  );
}
