import { createContext, useContext, useEffect, useMemo, useState } from "react";

// Accent colours. `hex` and `hex2` are the two ends of the glow gradient (the same pair as --glow-1 / --glow-2 in index.css).
export const ACCENTS = {
  emerald: { label: "Emerald", hex: "#10b981", hex2: "#06b6d4" },
  violet: { label: "Violet", hex: "#8b5cf6", hex2: "#ec4899" },
  sky: { label: "Sky", hex: "#0ea5e9", hex2: "#6366f1" },
  gold: { label: "Gold", hex: "#f59e0b", hex2: "#f43f5e" },
};

const MODE_KEY = "bt_mode";
const ACCENT_KEY = "bt_accent";
const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function read(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => read(MODE_KEY, ["dark", "light"], "dark"));
  const [accent, setAccent] = useState(() => read(ACCENT_KEY, Object.keys(ACCENTS), "emerald"));

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", mode === "dark");
    root.setAttribute("data-accent", accent);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mode === "dark" ? "#060913" : "#eef2f9");
    try {
      localStorage.setItem(MODE_KEY, mode);
      localStorage.setItem(ACCENT_KEY, accent);
    } catch {
      /* the choice just won't be remembered */
    }
  }, [mode, accent]);

  // Charts draw with real colours (not CSS classes), so they get their own set that follows the theme.
  const chart = useMemo(
    () => ({
      text: mode === "dark" ? "#94a3c0" : "#64748b",
      grid: mode === "dark" ? "#1f2b45" : "#e2e8f0",
      tooltipBg: mode === "dark" ? "#0f1628" : "#ffffff",
      tooltipText: mode === "dark" ? "#e2e8f5" : "#0f172a",
      tooltipBorder: mode === "dark" ? "rgba(148,163,220,0.25)" : "rgba(15,23,42,0.12)",
      accent: ACCENTS[accent].hex,
      accent2: ACCENTS[accent].hex2,
    }),
    [mode, accent],
  );

  const value = useMemo(
    () => ({ mode, accent, chart, setMode, setAccent, toggleMode: () => setMode((m) => (m === "dark" ? "light" : "dark")) }),
    [mode, accent, chart],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
