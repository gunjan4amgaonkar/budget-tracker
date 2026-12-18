import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useData } from "../data.jsx";
import Icon from "../components/icons.jsx";
import { btn2Cls, btnCls, Card, EmptyCard, ErrorBox, Field, inputCls, Pill, ProgressRing, spotlight } from "../components/ui.jsx";
import { fmtDate, inr } from "../lib";

const EMOJIS = ["🎯", "💻", "📱", "🏍️", "✈️", "🏖️", "🎓", "🏠", "🛟", "🎁", "💍", "📚"];
const BLANK = { name: "", emoji: "🎯", target_amount: "", saved_amount: "", deadline: "" };

function GoalCard({ goal, onChange, onError }) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);

  const move = async (sign) => {
    const value = Number(amount);
    if (!value || value <= 0) return;
    const next = Math.max(0, Number(goal.saved_amount) + sign * value);
    setBusy(true);
    try {
      await api(`/goals/${goal.id}/`, { method: "PATCH", json: { saved_amount: next.toFixed(2) } });
      setAmount("");
      onChange();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the goal "${goal.name}"?`)) return;
    try {
      await api(`/goals/${goal.id}/`, { method: "DELETE" });
      onChange();
    } catch (e) {
      onError(e.message);
    }
  };

  let note = "No deadline set";
  if (goal.done) note = "Goal reached";
  else if (goal.overdue) note = `Deadline passed on ${fmtDate(goal.deadline)}`;
  else if (goal.deadline && goal.monthly_needed) note = `Save ${inr(goal.monthly_needed)} a month to finish by ${fmtDate(goal.deadline)}`;
  else if (goal.deadline) note = `Due ${fmtDate(goal.deadline)}`;

  return (
    <div onMouseMove={spotlight} className={`glow-card flex flex-col gap-4 p-4 ${goal.done ? "glow-spin" : ""}`}>
      <div className="flex items-center gap-4">
        <ProgressRing percent={goal.percent} size={92}>
          <span className="text-2xl">{goal.emoji || "🎯"}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate font-extrabold text-slate-900">{goal.name}</h3>
            <button onClick={remove} className="text-slate-400 hover:text-rose-600" aria-label={`Delete ${goal.name}`} title="Delete goal">
              <Icon name="trash" size={16} />
            </button>
          </div>
          <div className="num mt-0.5 text-sm text-slate-600">
            <b className="text-slate-900">{inr(goal.saved_amount)}</b> of {inr(goal.target_amount)}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Pill tone={goal.done ? "info" : goal.overdue ? "danger" : "calm"}>{goal.done ? "🎉 Reached" : `${goal.percent}%`}</Pill>
            <span className="text-xs text-slate-500">{note}</span>
          </div>
        </div>
      </div>
      {!goal.done && (
        <div className="flex gap-2">
          <input
            className={`${inputCls} min-w-0`}
            type="number"
            min="1"
            step="100"
            placeholder="Amount ₹"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && move(1)}
          />
          <button className={btnCls} disabled={busy || !amount} onClick={() => move(1)}><Icon name="plus" size={16} /> Add</button>
          <button className={btn2Cls} disabled={busy || !amount} onClick={() => move(-1)} title="Take money out"><Icon name="minus" size={16} /></button>
        </div>
      )}
    </div>
  );
}

export default function Goals() {
  const { version, loadDemo } = useData();
  const [goals, setGoals] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const load = useCallback(() => {
    api("/goals/")
      .then((d) => {
        setGoals(d);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    load();
  }, [load, version]);

  const create = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await api("/goals/", {
        method: "POST",
        json: {
          name: form.name,
          emoji: form.emoji,
          target_amount: form.target_amount,
          saved_amount: form.saved_amount || "0",
          deadline: form.deadline || null,
        },
      });
      setForm(BLANK);
      setAdding(false);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const tryDemo = async () => {
    setBusy(true);
    try {
      await loadDemo();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const totalSaved = (goals ?? []).reduce((s, g) => s + Number(g.saved_amount), 0);
  const totalTarget = (goals ?? []).reduce((s, g) => s + Number(g.target_amount), 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Savings goals</h1>
          <p className="text-sm text-slate-500">
            {goals?.length ? `${inr(totalSaved)} saved of ${inr(totalTarget)} across ${goals.length} goal${goals.length > 1 ? "s" : ""}.` : "Save up for something and watch the ring fill."}
          </p>
        </div>
        <button className={`${btnCls} ml-auto`} onClick={() => setAdding((v) => !v)}>
          <Icon name={adding ? "minus" : "plus"} size={16} /> {adding ? "Close" : "New goal"}
        </button>
      </div>
      <ErrorBox>{error}</ErrorBox>

      {adding && (
        <Card title="New goal">
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-4">
              <span className="mb-1 block text-sm font-semibold text-slate-600">Pick an icon</span>
              <div className="flex flex-wrap gap-2">
                {EMOJIS.map((e) => (
                  <button
                    type="button"
                    key={e}
                    onClick={() => setForm((f) => ({ ...f, emoji: e }))}
                    className={`grid h-10 w-10 place-items-center rounded-xl border text-xl transition hover:scale-110 ${form.emoji === e ? "border-emerald-500 bg-emerald-100" : "border-slate-300"}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2"><Field label="What are you saving for?"><input className={inputCls} value={form.name} onChange={set("name")} placeholder="e.g. New laptop" required maxLength={80} /></Field></div>
            <Field label="Target (₹)"><input className={inputCls} type="number" min="1" step="100" value={form.target_amount} onChange={set("target_amount")} required /></Field>
            <Field label="Already saved (₹)"><input className={inputCls} type="number" min="0" step="100" value={form.saved_amount} onChange={set("saved_amount")} placeholder="0" /></Field>
            <Field label="Finish by (optional)"><input className={inputCls} type="date" value={form.deadline} onChange={set("deadline")} /></Field>
            <div className="self-end sm:col-span-3"><button className={btnCls}>Create goal</button></div>
          </form>
        </Card>
      )}

      {goals && goals.length === 0 && !adding && (
        <EmptyCard
          icon="🎯"
          title="No goals yet"
          actions={
            <>
              <button className={btnCls} onClick={() => setAdding(true)}>Create my first goal</button>
              <button className={btn2Cls} onClick={tryDemo} disabled={busy}>{busy ? "Loading…" : "Try with sample data"}</button>
            </>
          }
        >
          A laptop, a trip, an emergency fund. Add the target and a date, and the app works out how much to put aside each month.
        </EmptyCard>
      )}

      {goals && goals.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {goals.map((g) => <GoalCard key={g.id} goal={g} onChange={load} onError={setError} />)}
        </div>
      )}
    </>
  );
}
