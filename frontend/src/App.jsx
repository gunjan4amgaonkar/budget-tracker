import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { getTokens } from "./api";
import { DataProvider } from "./data.jsx";
import Layout from "./components/Layout.jsx";
import Auth from "./pages/Auth.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Transactions from "./pages/Transactions.jsx";
import Upload from "./pages/Upload.jsx";
import Budgets from "./pages/Budgets.jsx";
import Accounts from "./pages/Accounts.jsx";
import Bills from "./pages/Bills.jsx";
import Goals from "./pages/Goals.jsx";

export default function App() {
  const [authed, setAuthed] = useState(Boolean(getTokens().access));

  useEffect(() => {
    const onLogout = () => setAuthed(false);
    window.addEventListener("bt-logout", onLogout);
    return () => window.removeEventListener("bt-logout", onLogout);
  }, []);

  if (!authed) return <Auth onDone={() => setAuthed(true)} />;

  return (
    <DataProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout onLogout={() => setAuthed(false)} />}>
            <Route index element={<Dashboard />} />
            <Route path="transactions" element={<Transactions />} />
            <Route path="upload" element={<Upload />} />
            <Route path="budgets" element={<Budgets />} />
            <Route path="bills" element={<Bills />} />
            <Route path="goals" element={<Goals />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
  );
}
