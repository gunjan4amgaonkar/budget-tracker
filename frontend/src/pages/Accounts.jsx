import { useState } from "react";
import { api } from "../api";
import { useData } from "../data.jsx";
import { btnCls, Card, ErrorBox, Field, inputCls } from "../components/ui.jsx";

const KINDS = { bank: "Bank account", cash: "Cash", wallet: "Wallet / UPI app", card: "Credit card" };

export default function Accounts() {
  const { accounts, reload } = useData();
  const [form, setForm] = useState({ name: "", bank: "", kind: "bank" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api("/accounts/", { method: "POST", json: form });
      setForm({ name: "", bank: "", kind: "bank" });
      await reload();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (a) => {
    if (!window.confirm(`Delete "${a.name}" and ALL its transactions? This cannot be undone.`)) return;
    setError("");
    try {
      await api(`/accounts/${a.id}/`, { method: "DELETE" });
      await reload();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <h1 className="text-xl font-semibold">Accounts</h1>
      <p className="text-sm text-slate-500">
        Add each bank account, wallet or card you use. Every transaction belongs to one account, so you can always see how much was spent from which.
      </p>

      <Card title="Add an account">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-4">
          <Field label="Name">
            <input className={inputCls} value={form.name} onChange={set("name")} placeholder="e.g. SBI Savings" required />
          </Field>
          <Field label="Bank (optional)">
            <input className={inputCls} value={form.bank} onChange={set("bank")} placeholder="e.g. State Bank of India" />
          </Field>
          <Field label="Type">
            <select className={inputCls} value={form.kind} onChange={set("kind")}>
              {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <div className="self-end"><button className={btnCls}>Add account</button></div>
        </form>
      </Card>

      <ErrorBox>{error}</ErrorBox>

      {accounts.every((a) => a.kind === "cash" || a.name.endsWith(" (Demo)")) && (
        <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Tip: add your real bank account above, then upload its statement from the Upload page.
        </p>
      )}

      <Card title="Your accounts" className="divide-y divide-slate-100 p-0">
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center gap-3 px-4 py-3 text-sm">
            <div className="flex-1">
              <div className="font-medium">{a.name}{a.name.endsWith(" (Demo)") && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">sample</span>}</div>
              <div className="text-xs text-slate-500">{KINDS[a.kind]}{a.bank ? ` · ${a.bank}` : ""}</div>
            </div>
            <button className="text-xs text-slate-400 hover:text-rose-600" onClick={() => remove(a)}>Delete</button>
          </div>
        ))}
      </Card>
    </>
  );
}
