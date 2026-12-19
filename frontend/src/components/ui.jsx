import { useEffect, useId, useRef, useState } from "react";
import Icon from "./icons.jsx";

export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200";
export const btnCls =
  "btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50";
export const btn2Cls =
  "btn-ghost inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-50";

/** Makes a card's glow follow the mouse: it only sets two CSS variables, the look lives in index.css. */
export function spotlight(e) {
  const el = e.currentTarget;
  const box = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - box.left}px`);
  el.style.setProperty("--my", `${e.clientY - box.top}px`);
}

export function Card({ title, subtitle, action, children, className = "", spin = false }) {
  const padding = /(^|\s)p-\d/.test(className) ? "" : "p-4";
  return (
    <section onMouseMove={spotlight} className={`glow-card ${padding} ${spin ? "glow-spin" : ""} ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-bold tracking-wide text-slate-700">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone = "text-slate-900", hint, icon, spin = false }) {
  return (
    <div onMouseMove={spotlight} className={`glow-card p-4 ${spin ? "glow-spin" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</div>
        {icon && (
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
            <Icon name={icon} size={15} />
          </span>
        )}
      </div>
      <div className={`num mt-1.5 text-2xl font-extrabold ${tone}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/** Counts up to its value, then glides to each new value. Plain text when the person prefers less motion. */
export function AnimatedNumber({ value, format = (v) => String(v), duration = 800 }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const target = Number(value) || 0;
    const calm = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (calm || duration <= 0) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    const begin = from.current;
    const started = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(1, (now - started) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      from.current = begin + (target - begin) * eased;
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return <>{format(shown)}</>;
}

export function Pill({ tone = "calm", children, className = "" }) {
  return <span className={`pill pill-${tone} ${className}`}>{children}</span>;
}

export function Skeleton({ className = "h-24" }) {
  return <div className={`skeleton ${className}`} />;
}

/** A circular progress meter with something (an emoji, a number) in the middle. */
export function ProgressRing({ percent, size = 96, stroke = 9, children }) {
  const gid = `ring-${useId().replace(/:/g, "")}`;
  const [p, setP] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setP(Math.max(0, Math.min(100, percent))));
    return () => cancelAnimationFrame(frame);
  }, [percent]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "rgb(var(--glow-1))" }} />
            <stop offset="1" style={{ stopColor: "rgb(var(--glow-2))" }} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="ring-track" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          stroke={`url(#${gid})`}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p / 100)}
          style={{ transition: "stroke-dashoffset 0.9s cubic-bezier(0.2, 0.7, 0.2, 1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

export function Empty({ children }) {
  return <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function ErrorBox({ children }) {
  if (!children) return null;
  return <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{children}</div>;
}

export function Notice({ children }) {
  if (!children) return null;
  return <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{children}</div>;
}

export function Field({ label, children }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

/** Small "up 12% from Nov" note. `goodWhen` says whether a rise is good (income) or bad (spending). */
export function Delta({ change, label, goodWhen = "down", unit = "%" }) {
  if (change === null || change === undefined) return <span>No data for {label}</span>;
  if (change === 0) return <span>Same as {label}</span>;
  const up = change > 0;
  const good = (goodWhen === "up") === up;
  return (
    <span>
      <span className={`font-semibold ${good ? "text-emerald-600" : "text-rose-600"}`}>
        {up ? "▲" : "▼"} {Math.abs(change)}{unit}
      </span>{" "}
      vs {label}
    </span>
  );
}

/** A thin gradient progress bar. Screen readers get the percentage through the progressbar role. */
export function ProgressBar({ value, label }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="bar-gradient h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** A friendly big empty state with a title, a line of text and buttons. */
export function EmptyCard({ icon, title, children, actions }) {
  return (
    <div onMouseMove={spotlight} className="glow-card p-8 text-center">
      {icon && <div className="text-4xl">{icon}</div>}
      <h2 className="mt-2 text-base font-bold text-slate-800">{title}</h2>
      <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{children}</div>
      {actions && <div className="mt-4 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}

/** Closes a popover when the mouse clicks outside it or Escape is pressed. */
export function useDismiss(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const click = (e) => ref.current && !ref.current.contains(e.target) && onClose();
    const key = (e) => e.key === "Escape" && onClose();
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", click);
      document.removeEventListener("keydown", key);
    };
  }, [open, onClose]);
  return ref;
}
