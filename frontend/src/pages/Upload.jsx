import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useData } from "../data.jsx";
import { fmtDate } from "../lib";
import { btnCls, Card, ErrorBox, Field, inputCls } from "../components/ui.jsx";

export default function Upload() {
  const { accounts } = useData();
  const [account, setAccount] = useState("");
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    const form = new FormData();
    form.append("file", file);
    form.append("account", account);
    if (password) form.append("password", password);
    try {
      setResult(await api("/import/", { method: "POST", form }));
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="text-xl font-semibold">Upload a bank statement</h1>
      <p className="text-sm text-slate-500">
        Where to find it: open your bank's app or net banking, go to Accounts, then Statement, pick the dates and download it as PDF or Excel.
        Upload one file per account, and repeat for each bank. Uploading the same file twice is safe: repeats are skipped.
      </p>
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Which account is this statement from?">
              <select className={inputCls} value={account} onChange={(e) => setAccount(e.target.value)} required>
                <option value="">Choose…</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <span className="mt-1 block text-xs text-slate-500">
                Not listed? <Link className="text-emerald-700 underline" to="/accounts">Add the account first</Link>.
              </span>
            </Field>
            <Field label="PDF password (only if the PDF is protected)">
              <input className={inputCls} type="text" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
              <span className="mt-1 block text-xs text-slate-500">Never saved. It is only used to open the file.</span>
            </Field>
          </div>
          <Field label="Statement file (PDF, CSV or Excel .xlsx)">
            <input
              className={inputCls}
              type="file"
              accept=".pdf,.csv,.xlsx,.xlsm,.txt"
              onChange={(e) => setFile(e.target.files[0] || null)}
              required
            />
          </Field>
          <button className={btnCls} disabled={busy || !file || !account}>
            {busy ? "Reading statement…" : "Upload and import"}
          </button>
        </form>
      </Card>

      {error && (
        <ErrorBox>
          {error.message}
          {error.code === "password" && " Fill the password box above and press Upload again."}
        </ErrorBox>
      )}

      {result && (
        <Card title="Import finished">
          <ul className="space-y-1 text-sm">
            <li>Transactions found in the file: <b>{result.found}</b></li>
            <li>New transactions added: <b className="text-emerald-700">{result.imported}</b></li>
            <li>Already in the app (skipped): <b>{result.duplicates}</b></li>
            {result.transfers_marked > 0 && <li>Transfers between your own accounts detected: <b>{result.transfers_marked}</b></li>}
            {result.date_from && <li>Dates covered: {fmtDate(result.date_from)} to {fmtDate(result.date_to)}</li>}
          </ul>
          {result.warnings?.map((w) => (
            <p key={w} className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{w}</p>
          ))}
          <div className="mt-4 flex gap-3 text-sm">
            <Link className={btnCls} to="/">See dashboard</Link>
            <Link className="self-center text-emerald-700 underline" to="/transactions">Review transactions</Link>
          </div>
        </Card>
      )}
    </>
  );
}
