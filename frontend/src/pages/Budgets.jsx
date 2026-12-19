import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useData } from "../data.jsx";
import { monthLabel, shiftMonth, thisMonth } from "../lib";
import { BudgetsView } from "../components/budgets/budgets-view";

const NOT_BUDGETED = new Set(["Salary & Income", "Transfer"]);

export default function Budgets() {
  const { categories, version } = useData();
  const [month, setMonth] = useState(thisMonth());
  const [budgets, setBudgets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    setError("");
    return api("/budgets/status/", { params: { month } })
      .then((d) => setBudgets(d.budgets))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [month, version]);

  useEffect(() => {
    load();
  }, [load]);

  const list = categories.filter((c) => !NOT_BUDGETED.has(c.name));
  const byCategory = Object.fromEntries(budgets.map((b) => [b.category, b]));

  // Resolves true when saved, so the card can show its "Saved" tick.
  const save = async (category, value) => {
    setError("");
    setMessage("");
    const existing = byCategory[category.id];
    try {
      if (!value || Number(value) <= 0) {
        if (existing) await api(`/budgets/${existing.id}/`, { method: "DELETE" });
      } else if (existing) {
        await api(`/budgets/${existing.id}/`, { method: "PATCH", json: { monthly_limit: value } });
      } else {
        await api("/budgets/", { method: "POST", json: { category: category.id, monthly_limit: value } });
      }
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  // A limit a little above what they spent in this month, rounded up to the next ₹100.
  const suggest = async () => {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const summary = await api("/summary/", { params: { month } });
      const byName = Object.fromEntries(categories.map((c) => [c.name, c]));
      let made = 0;
      for (const row of summary.by_category) {
        const category = byName[row.name];
        if (!category || NOT_BUDGETED.has(row.name) || byCategory[category.id]) continue;
        const limit = Math.ceil((row.total * 1.1) / 100) * 100;
        await api("/budgets/", { method: "POST", json: { category: category.id, monthly_limit: String(limit) } });
        made++;
      }
      setMessage(made ? `Added ${made} suggested budgets. Change any of them below.` : `No spending found in ${monthLabel(month)} to base budgets on.`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <BudgetsView
      month={month}
      monthTitle={monthLabel(month)}
      categories={list}
      budgets={budgets}
      loading={loading}
      error={error}
      message={message}
      busy={busy}
      onPrev={() => setMonth(shiftMonth(month, -1))}
      onNext={() => setMonth(shiftMonth(month, 1))}
      onPickMonth={setMonth}
      onSave={save}
      onSuggest={suggest}
      onRetry={load}
    />
  );
}
