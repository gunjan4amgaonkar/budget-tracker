import { useState } from "react";
import { api, setTokens } from "../api";
import { btnCls, ErrorBox, Field, inputCls } from "../components/ui.jsx";

export default function Auth({ onDone }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const path = mode === "login" ? "/auth/login/" : "/auth/register/";
      const body = mode === "login" ? { username: form.username, password: form.password } : form;
      const data = await api(path, { method: "POST", json: body });
      setTokens(data.access, data.refresh);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-emerald-700">Budget Tracker</h1>
          <p className="text-sm text-slate-500">
            {mode === "login" ? "Log in to see where your money went." : "Create an account to get started."}
          </p>
        </div>
        <Field label="Username">
          <input className={inputCls} value={form.username} onChange={set("username")} autoComplete="username" required />
        </Field>
        {mode === "register" && (
          <Field label="Email (optional)">
            <input className={inputCls} type="email" value={form.email} onChange={set("email")} autoComplete="email" />
          </Field>
        )}
        <Field label="Password">
          <input
            className={inputCls}
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={mode === "register" ? 8 : undefined}
            required
          />
        </Field>
        <ErrorBox>{error}</ErrorBox>
        <button className={`${btnCls} w-full`} disabled={busy}>
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
        </button>
        <button
          type="button"
          className="w-full text-center text-sm text-slate-500 hover:text-slate-800"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError("");
          }}
        >
          {mode === "login" ? "New here? Create an account" : "Already have an account? Log in"}
        </button>
      </form>
    </div>
  );
}
