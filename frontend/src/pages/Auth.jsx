import { useState } from "react";
import { api, setTokens } from "../api";
import Icon from "../components/icons.jsx";
import ChatWidget from "../components/assistant/ChatWidget.jsx";
import RecoveryCode from "../components/RecoveryCode.jsx";
import ThemeMenu from "../components/ThemeMenu.jsx";
import { btnCls, ErrorBox, Field, inputCls, spotlight } from "../components/ui.jsx";

const HIGHLIGHTS = [
  ["upload", "Drop in a bank statement", "PDF, CSV or Excel from any bank. Every payment is sorted for you."],
  ["wallet", "All your accounts in one place", "See which account the money really left from."],
  ["repeat", "Bills, budgets and goals", "Catches subscriptions, warns before you overspend, tracks what you save for."],
];

export default function Auth({ onDone, initialMode = "login" }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ username: "", email: "", password: "", code: "", new_password: "" });
  const [reveal, setReveal] = useState(null); // { code, username, title, intro } after sign-up or a reset
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "forgot") {
        const data = await api("/auth/forgot/", {
          method: "POST",
          json: { username: form.username, code: form.code, new_password: form.new_password },
        });
        setTokens(data.access, data.refresh);
        setReveal({
          code: data.recovery_code,
          username: data.user.username,
          title: "Password changed",
          intro: "You are logged in. Your old recovery code was used up, so here is a new one. Save it for next time.",
        });
        return;
      }
      const path = mode === "login" ? "/auth/login/" : "/auth/register/";
      const body = mode === "login" ? { username: form.username, password: form.password } : { username: form.username, email: form.email, password: form.password };
      const data = await api(path, { method: "POST", json: body });
      setTokens(data.access, data.refresh);
      if (mode === "register" && data.recovery_code) {
        setReveal({
          code: data.recovery_code,
          username: data.user.username,
          title: "Save your recovery code",
          intro: "There is no email reset, so this code is the only way to get back in if you forget your password.",
        });
        return;
      }
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-10">
      <div className="absolute right-4 top-4"><ThemeMenu /></div>
      <div className="grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
        <div className="hidden lg:block">
          <div className="flex items-center gap-3">
            <span className="logo-mark !h-11 !w-11 text-xl">₹</span>
            <span className="text-xl font-extrabold tracking-tight text-slate-800">Budget Tracker</span>
          </div>
          <h1 className="mt-8 text-5xl font-extrabold leading-[1.05] tracking-tight text-slate-900">
            Know where
            <br />
            every rupee <span className="gradient-text">went.</span>
          </h1>
          <p className="mt-4 max-w-md text-slate-500">
            Your bank apps only show their own account. Budget Tracker puts them all in one place, with the charts and alerts to match.
          </p>
          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(([icon, title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Icon name={icon} />
                </span>
                <div>
                  <div className="font-bold text-slate-800">{title}</div>
                  <div className="text-sm text-slate-500">{text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {reveal ? (
          <div className="glow-card glow-spin mx-auto w-full max-w-sm p-6">
            <RecoveryCode {...reveal} doneLabel="Continue to the app" onDone={onDone} />
          </div>
        ) : (
        <form onSubmit={submit} onMouseMove={spotlight} className="glow-card glow-spin mx-auto w-full max-w-sm space-y-4 p-6">
          <div>
            <div className="flex items-center gap-2.5 lg:hidden">
              <span className="logo-mark">₹</span>
              <span className="gradient-text text-lg font-extrabold">Budget Tracker</span>
            </div>
            <h2 className="mt-3 text-xl font-extrabold text-slate-900 lg:mt-0">
              {mode === "login" ? "Welcome back" : mode === "forgot" ? "Reset your password" : "Create your account"}
            </h2>
            <p className="text-sm text-slate-500">
              {mode === "login"
                ? "Log in to see where your money went."
                : mode === "forgot"
                  ? "Enter the recovery code you saved when you signed up."
                  : "It takes ten seconds. No bank login needed."}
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
          {mode === "forgot" ? (
            <>
              <Field label="Recovery code">
                <input
                  className={`${inputCls} font-mono uppercase tracking-wider`}
                  value={form.code}
                  onChange={set("code")}
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                />
              </Field>
              <Field label="New password">
                <input className={inputCls} type="password" value={form.new_password} onChange={set("new_password")} autoComplete="new-password" minLength={8} required />
              </Field>
              <p className="text-xs text-slate-500">
                No recovery code? There is no other way to reset a password, so you would need to create a new account.
              </p>
            </>
          ) : (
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
              {mode === "login" ? (
                <button
                  type="button"
                  className="mt-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
                  onClick={() => {
                    setMode("forgot");
                    setError("");
                  }}
                >
                  Forgot password?
                </button>
              ) : null}
            </Field>
          )}
          <ErrorBox>{error}</ErrorBox>
          <button className={`${btnCls} w-full`} disabled={busy}>
            {busy ? "Please wait…" : mode === "login" ? "Log in" : mode === "forgot" ? "Reset password" : "Sign up"}
          </button>
          <button
            type="button"
            className="w-full text-center text-sm text-slate-500 hover:text-slate-800"
            onClick={() => {
              setMode(mode === "register" ? "login" : mode === "forgot" ? "login" : "register");
              setError("");
            }}
          >
            {mode === "login" ? "New here? Create an account" : mode === "forgot" ? "Back to log in" : "Already have an account? Log in"}
          </button>
        </form>
        )}
      </div>
      <ChatWidget guest />
    </div>
  );
}
