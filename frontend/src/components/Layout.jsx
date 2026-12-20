import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { api, clearTokens } from "../api";
import { useData } from "../data.jsx";
import { SiteHeader } from "./dash/site-header";
import Icon from "./icons.jsx";
import ChatWidget from "./assistant/ChatWidget.jsx";
import RecoveryDialog from "./RecoveryDialog.jsx";

const TONE = { danger: "danger", warning: "warn", info: "info" };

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
    <div className="no-print border-b border-hairline bg-warn/10">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2 text-sm text-warn md:px-6">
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
  const { version } = useData();
  const { pathname } = useLocation();
  const [alerts, setAlerts] = useState([]);
  const [showRecovery, setShowRecovery] = useState(false);

  // The bell refreshes after every change (version) and whenever you open another page.
  useEffect(() => {
    let cancelled = false;
    api("/alerts/")
      .then((d) => !cancelled && setAlerts(d.alerts.map((a) => ({ id: `${a.kind}-${a.title}`, tone: TONE[a.severity] || "info", title: a.title, detail: a.detail }))))
      .catch(() => !cancelled && setAlerts([]));
    return () => {
      cancelled = true;
    };
  }, [version, pathname]);

  const logout = () => {
    clearTokens();
    onLogout();
  };

  return (
    <>
      <SiteHeader alerts={alerts} onLogout={logout} onRecovery={() => setShowRecovery(true)} />
      <DemoBanner />
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 md:py-8">
        <Outlet />
      </main>
      <ChatWidget pathname={pathname} />
      {showRecovery ? <RecoveryDialog onClose={() => setShowRecovery(false)} /> : null}
    </>
  );
}
