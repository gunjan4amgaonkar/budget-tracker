import { NavLink, Outlet } from "react-router-dom";
import { clearTokens } from "../api";

const links = [
  ["/", "Dashboard"],
  ["/transactions", "Transactions"],
  ["/upload", "Upload"],
  ["/budgets", "Budgets"],
  ["/accounts", "Accounts"],
];

export default function Layout({ onLogout }) {
  const logout = () => {
    clearTokens();
    onLogout();
  };
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="text-lg font-bold text-emerald-700">Budget Tracker</div>
          <nav className="flex flex-1 flex-wrap gap-1">
            {links.map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-medium ${
                    isActive ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-100"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <button onClick={logout} className="text-sm text-slate-500 hover:text-slate-800">
            Log out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-4 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
