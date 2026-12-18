import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, download } from "../api";
import Icon from "../components/icons.jsx";
import { useData } from "../data.jsx";
import { fmtDate, inr } from "../lib";
import { btn2Cls, btnCls, Card, Empty, EmptyCard, ErrorBox, Field, inputCls, Notice } from "../components/ui.jsx";

const EMPTY_FORM = { account: "", date: new Date().toISOString().slice(0, 10), description: "", amount: "", type: "expense", category: "" };

export default function Transactions() {
  const { accounts, categories, version, loadDemo } = useData();
  const [filters, setFilters] = useState({ month: "", account: "", category: "", type: "", search: "", min_amount: "", max_amount: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ results: [], count: 0, next: null, previous: null });
  const [similar, setSimilar] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const transferCategory = categories.find((c) => c.name === "Transfer");

  const load = useCallback(() => {
    api("/transactions/", { params: { ...filters, page } })
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, [filters, page, version]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (key, value) => {
    setPage(1);
    setFilters((f) => ({ ...f, [key]: value }));
  };

  const patch = async (t, body) => {
    setMessage("");
    try {
      const r = await api(`/transactions/${t.id}/`, { method: "PATCH", json: body });
      if (r.applied_count) setMessage(`Also updated ${r.applied_count} similar transaction(s) and remembered this for next time.`);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const remove = async (t) => {
    if (!window.confirm("Delete this transaction?")) return;
    try {
      await api(`/transactions/${t.id}/`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api("/transactions/", {
        method: "POST",
        json: { ...form, account: Number(form.account), category: form.category ? Number(form.category) : null },
      });
      setForm({ ...EMPTY_FORM, account: form.account });
      setAdding(false);
      setMessage("Transaction added.");
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const f = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  // The file holds every transaction that matches the filters, not just the page on screen.
  const exportFile = (fmt) => {
    const name = `transactions-${filters.month || "all"}.${fmt}`;
    download("/export/", { ...filters, fmt }, name).catch((e) => setError(e.message));
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-xl font-extrabold">Transactions</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          <button className={btn2Cls} onClick={() => exportFile("csv")} title="Download what is shown (all pages) as CSV"><Icon name="download" size={16} /> CSV</button>
          <button className={btn2Cls} onClick={() => exportFile("xlsx")} title="Download what is shown (all pages) as an Excel file"><Icon name="download" size={16} /> Excel</button>
          <button className={btnCls} onClick={() => setAdding((v) => !v)}>
            <Icon name={adding ? "minus" : "plus"} size={16} /> {adding ? "Close" : "Add cash / manual"}
          </button>
        </div>
      </div>

      {adding && (
        <Card title="Add a transaction">
          <form onSubmit={add} className="grid gap-3 sm:grid-cols-3">
            <Field label="Account">
              <select className={inputCls} value={form.account} onChange={f("account")} required>
                <option value="">Choose…</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="Date"><input className={inputCls} type="date" value={form.date} onChange={f("date")} required /></Field>
            <Field label="Amount (₹)"><input className={inputCls} type="number" min="0.01" step="0.01" value={form.amount} onChange={f("amount")} required /></Field>
            <Field label="Description"><input className={inputCls} value={form.description} onChange={f("description")} placeholder="e.g. Tea with friends" /></Field>
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={f("type")}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </Field>
            <Field label="Category (auto if empty)">
              <select className={inputCls} value={form.category} onChange={f("category")}>
                <option value="">Auto</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <div className="sm:col-span-3"><button className={btnCls}>Save transaction</button></div>
          </form>
        </Card>
      )}

      <Card>
        <div className="grid gap-2 sm:grid-cols-5">
          <input className={inputCls} type="month" value={filters.month} onChange={(e) => setFilter("month", e.target.value)} />
          <select className={inputCls} value={filters.account} onChange={(e) => setFilter("account", e.target.value)}>
            <option value="">All accounts</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className={inputCls} value={filters.category} onChange={(e) => setFilter("category", e.target.value)}>
            <option value="">All categories</option>
            <option value="none">Uncategorized</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={inputCls} value={filters.type} onChange={(e) => setFilter("type", e.target.value)}>
            <option value="">All types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
            <option value="transfer">Transfers</option>
          </select>
          <input className={inputCls} placeholder="Search description…" value={filters.search} onChange={(e) => setFilter("search", e.target.value)} />
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-5">
          <input className={inputCls} type="number" min="0" placeholder="Min amount ₹" value={filters.min_amount} onChange={(e) => setFilter("min_amount", e.target.value)} />
          <input className={inputCls} type="number" min="0" placeholder="Max amount ₹" value={filters.max_amount} onChange={(e) => setFilter("max_amount", e.target.value)} />
          {Object.values(filters).some(Boolean) && (
            <button className={btn2Cls} onClick={() => { setPage(1); setFilters({ month: "", account: "", category: "", type: "", search: "", min_amount: "", max_amount: "" }); }}>
              Clear filters
            </button>
          )}
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={similar} onChange={(e) => setSimilar(e.target.checked)} />
          When I change a category, apply it to similar transactions too (e.g. every SWIGGY payment)
        </label>
      </Card>

      <ErrorBox>{error}</ErrorBox>
      <Notice>{message}</Notice>

      {data.results.length === 0 && !Object.values(filters).some(Boolean) ? (
        <EmptyCard
          icon="🧾"
          title="No transactions yet"
          actions={
            <>
              <Link className={btnCls} to="/upload">Upload a statement</Link>
              <button className={btn2Cls} onClick={() => loadDemo().catch((e) => setError(e.message))}>Try sample data</button>
              <button className={btn2Cls} onClick={() => setAdding(true)}>Add a cash expense</button>
            </>
          }
        >
          Upload a bank statement and every payment shows up here, sorted and categorised automatically.
        </EmptyCard>
      ) : data.results.length === 0 ? (
        <Empty>No transactions match these filters. Try a different month, account or search word.</Empty>
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Description</th>
                <th className="px-3 py-2">Account</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2 text-right">Amount</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {data.results.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-3 py-2">{fmtDate(t.date)}</td>
                  <td className="max-w-xs px-3 py-2">
                    <div className="truncate" title={t.description}>{t.description || "(no description)"}</div>
                    {t.type === "transfer" && (
                      <div className="text-xs text-slate-500">
                        Transfer between your accounts (not counted){" "}
                        <button
                          className="text-emerald-700 underline"
                          onClick={() => patch(t, { type: t.direction === "credit" ? "income" : "expense" })}
                        >
                          not a transfer
                        </button>
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">{t.account_name}</td>
                  <td className="px-3 py-2">
                    <select
                      className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs"
                      value={t.category ?? ""}
                      onChange={(e) =>
                        patch(t, { category: e.target.value ? Number(e.target.value) : null, apply_to_similar: similar })
                      }
                    >
                      <option value="">Uncategorized</option>
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </td>
                  <td className={`whitespace-nowrap px-3 py-2 text-right font-medium ${
                    t.type === "transfer" ? "text-slate-400" : t.direction === "credit" ? "text-emerald-600" : "text-rose-600"
                  }`}>
                    {t.direction === "credit" ? "+" : "−"}{inr(t.amount)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {t.type !== "transfer" && transferCategory && (
                      <button
                        className="mr-2 text-xs text-slate-400 hover:text-slate-700"
                        title="Mark as money moved between my own accounts"
                        onClick={() => patch(t, { type: "transfer", category: transferCategory.id })}
                      >
                        transfer?
                      </button>
                    )}
                    <button className="text-slate-400 hover:text-rose-600" title="Delete" onClick={() => remove(t)}>✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>{data.count} transaction(s)</span>
        <div className="flex gap-2">
          <button className={btn2Cls} disabled={!data.previous} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button className={btn2Cls} disabled={!data.next} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </div>
    </>
  );
}
