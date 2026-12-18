import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api";
import { useData } from "../data.jsx";
import Icon from "./icons.jsx";
import { useDismiss } from "./ui.jsx";

export const SEVERITY_STYLE = {
  danger: "bg-rose-500",
  warning: "bg-amber-500",
  info: "bg-emerald-500",
};

/** The bell in the header: budgets close to their limit and bills that are due. */
export default function AlertsBell() {
  const { version } = useData();
  const { pathname } = useLocation();
  const [alerts, setAlerts] = useState([]);
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  useEffect(() => {
    let cancelled = false;
    api("/alerts/")
      .then((d) => !cancelled && setAlerts(d.alerts))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version, pathname]);

  const serious = alerts.some((a) => a.severity === "danger");

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-emerald-100 hover:text-slate-900"
        aria-label={`Alerts${alerts.length ? `, ${alerts.length} new` : ""}`}
        aria-expanded={open}
        title="Alerts"
      >
        <Icon name="bell" />
        {alerts.length > 0 && (
          <span className={`absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white ${serious ? "bg-rose-500" : "bg-amber-500"}`}>
            {alerts.length}
          </span>
        )}
      </button>
      {open && (
        <div className="glow-card pop absolute right-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] p-2" style={{ animation: "pop 0.18s ease-out both" }}>
          <div className="px-2 pb-1 pt-1 text-xs font-bold uppercase tracking-wider text-slate-500">Alerts</div>
          {alerts.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-slate-500">
              <Icon name="sparkle" size={22} className="mx-auto mb-2 text-emerald-600" />
              All clear. No budget or bill needs attention right now.
            </div>
          ) : (
            <ul className="max-h-80 divide-y divide-slate-200 overflow-y-auto">
              {alerts.map((a) => (
                <li key={`${a.kind}-${a.title}`} className="flex gap-3 px-2 py-2.5">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${SEVERITY_STYLE[a.severity]}`} />
                  <div className="min-w-0 text-sm">
                    <div className="font-semibold text-slate-800">{a.title}</div>
                    <div className="text-xs text-slate-500">{a.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-1 flex justify-between border-t border-slate-200 px-2 pt-2 text-xs">
            <Link to="/budgets" onClick={() => setOpen(false)} className="font-semibold text-emerald-700 hover:underline">Budgets</Link>
            <Link to="/bills" onClick={() => setOpen(false)} className="font-semibold text-emerald-700 hover:underline">Bills</Link>
          </div>
        </div>
      )}
    </div>
  );
}
