import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useData } from "../data.jsx";
import Icon from "../components/icons.jsx";
import { AnimatedNumber, btn2Cls, btnCls, EmptyCard, ErrorBox, Pill, Skeleton, Stat, spotlight } from "../components/ui.jsx";
import { fmtDate, inr } from "../lib";

const STATUS = {
  overdue: { tone: "danger", label: (d) => `Missed ${Math.abs(d)} days ago` },
  due_soon: { tone: "warn", label: (d) => (d <= 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due in ${d} days`) },
  upcoming: { tone: "calm", label: (d) => `In ${d} days` },
};

export default function Bills() {
  const { version, loadDemo } = useData();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api("/recurring/")
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [version]);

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

  const items = data?.items ?? [];
  const dueSoon = items.filter((i) => i.status !== "upcoming").length;

  return (
    <>
      <div>
        <h1 className="text-xl font-extrabold">Bills and subscriptions</h1>
        <p className="text-sm text-slate-500">
          Found automatically: the same payee, about the same amount, about the same day every month.
        </p>
      </div>
      <ErrorBox>{error}</ErrorBox>

      {!data && !error && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" />
        </div>
      )}

      {data && items.length === 0 && (
        <EmptyCard
          icon="🔁"
          title="No regular payments found yet"
          actions={
            <>
              <Link className={btnCls} to="/upload">Upload a statement</Link>
              <button className={btn2Cls} onClick={tryDemo} disabled={busy}>{busy ? "Loading…" : "Try with sample data"}</button>
            </>
          }
        >
          Upload at least two months of statements. Rent, subscriptions, recharges and SIPs that repeat each month will show up here.
        </EmptyCard>
      )}

      {data && items.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Every month" icon="repeat" value={<AnimatedNumber value={data.monthly_total} format={inr} />} tone="text-slate-900" hint={`${items.length} regular payments`} spin />
            <Stat label="Per year" icon="calendar" value={<AnimatedNumber value={data.yearly_total} format={inr} />} hint="If nothing changes" />
            <Stat
              label="Needs a look"
              icon="alert"
              value={<AnimatedNumber value={dueSoon} format={(v) => String(Math.round(v))} />}
              tone={dueSoon ? "text-amber-600" : "text-slate-900"}
              hint="Due this week or missed"
            />
            <Stat label="Next up" icon="bell" value={items[0].name} hint={`${fmtDate(items[0].next_due)}, about ${inr(items[0].amount)}`} />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {items.map((b) => {
              const st = STATUS[b.status];
              return (
                <div key={`${b.name}-${b.amount}`} onMouseMove={spotlight} className="glow-card flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-lg font-extrabold text-emerald-700">
                      {b.name.slice(0, 1)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-bold text-slate-900">{b.name}</div>
                      <div className="truncate text-xs text-slate-500">{b.category || "Uncategorized"}{b.account ? ` · ${b.account}` : ""}</div>
                    </div>
                    <div className="text-right">
                      <div className="num text-lg font-extrabold text-slate-900">{inr(b.amount)}</div>
                      <div className="text-xs text-slate-500">per month</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Pill tone={st.tone}>{st.label(b.days_until)}</Pill>
                    <span className="text-slate-500">Next: {fmtDate(b.next_due)}</span>
                    <span className="ml-auto text-slate-400" title={b.confidence === "likely" ? "Seen twice so far" : `Seen ${b.count} months in a row`}>
                      {b.confidence === "likely" ? "Likely" : `Confirmed · ${b.count}×`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="flex items-start gap-2 text-xs text-slate-500">
            <Icon name="sparkle" size={14} className="mt-0.5" />
            Guessed from your history, so check them. Bills whose amount changes every month (like electricity) are not caught, and “Likely” means it has only repeated twice so far.
          </p>
        </>
      )}
    </>
  );
}
