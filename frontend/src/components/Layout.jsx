import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { clearTokens } from "../api";
import { useData } from "../data.jsx";
import AlertsBell from "./AlertsBell.jsx";
import Icon from "./icons.jsx";
import ThemeMenu from "./ThemeMenu.jsx";

const links = [
  ["/", "Dashboard", "home"],
  ["/transactions", "Transactions", "list"],
  ["/upload", "Upload", "upload"],
  ["/budgets", "Budgets", "pie"],
  ["/bills", "Bills", "repeat"],
  ["/goals", "Goals", "target"],
  ["/accounts", "Accounts", "wallet"],
];

function DemoBanner() {
  const { hasDemo, removeDemo } = useData();
  const [busy, setBusy] = useState(false);
  if (!hasDemo) return null;
  const remove = async () => {
    if (!window.confirm("Remove the sample data? Your own accounts and transactions are not touched.")) return;
    setBusy(true);
    try {
      await removeDemo();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="no-print border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-amber-900">
        <Icon name="sparkle" size={16} />
        <span>You are looking at <b>sample data</b>, not your own money.</span>
        <button onClick={remove} disabled={busy} className="ml-auto font-semibold underline disabled:opacity-50">
          {busy ? "Removing…" : "Remove sample data"}
        </button>
      </div>
    </div>
  );
}

export default function Layout({ onLogout }) {
  const logout = () => {
    clearTokens();
    onLogout();
  };
  return (
    <div className="min-h-screen">
      <header className="app-header no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="logo-mark">₹</span>
            <span className="gradient-text text-lg font-extrabold tracking-tight">Budget Tracker</span>
          </Link>
          <nav className="order-last -mx-1 flex w-full gap-1 overflow-x-auto px-1 pb-1 md:order-none md:mx-0 md:w-auto md:flex-1 md:px-0 md:pb-0">
            {links.map(([to, label, icon]) => (
              <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}>
                <Icon name={icon} size={16} />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <AlertsBell />
            <ThemeMenu />
            <button
              onClick={logout}
              className="grid h-9 w-9 place-items-center rounded-xl text-slate-600 transition hover:bg-emerald-100 hover:text-slate-900"
              aria-label="Log out"
              title="Log out"
            >
              <Icon name="logout" />
            </button>
          </div>
        </div>
      </header>
      <DemoBanner />
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
