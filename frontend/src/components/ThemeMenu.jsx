import { useState } from "react";
import { ACCENTS, useTheme } from "../theme.jsx";
import Icon from "./icons.jsx";
import { useDismiss } from "./ui.jsx";

/** Light / dark switch and the accent colour picker. */
export default function ThemeMenu() {
  const { mode, setMode, accent, setAccent } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, () => setOpen(false));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-emerald-100 hover:text-slate-900"
        aria-label="Change theme"
        aria-expanded={open}
        title="Theme"
      >
        <Icon name="palette" />
      </button>
      {open && (
        <div className="glow-card pop absolute right-0 top-full z-40 mt-2 w-64 p-4" style={{ animation: "pop 0.18s ease-out both" }}>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Mode</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[["dark", "Dark", "moon"], ["light", "Light", "sun"]].map(([value, label, icon]) => (
              <button
                key={value}
                onClick={() => setMode(value)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  mode === value ? "border-emerald-500 bg-emerald-100 text-slate-900" : "border-slate-300 text-slate-600 hover:border-emerald-400"
                }`}
              >
                <Icon name={icon} size={16} /> {label}
              </button>
            ))}
          </div>
          <div className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">Accent</div>
          <div className="mt-2 flex gap-3">
            {Object.entries(ACCENTS).map(([key, a]) => (
              <button
                key={key}
                onClick={() => setAccent(key)}
                title={a.label}
                aria-label={`${a.label} accent`}
                aria-pressed={accent === key}
                className={`grid h-9 w-9 place-items-center rounded-full text-white transition hover:scale-110 ${accent === key ? "ring-2 ring-offset-2 ring-offset-transparent" : ""}`}
                style={{ background: `linear-gradient(135deg, ${a.hex}, ${a.hex2})`, boxShadow: `0 6px 16px -4px ${a.hex}`, "--tw-ring-color": a.hex }}
              >
                {accent === key && <Icon name="check" size={16} strokeWidth={3} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
