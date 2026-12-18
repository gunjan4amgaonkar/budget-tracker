import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

// Accounts and categories are needed on most pages, so they are loaded once here.
const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export const DEMO_SUFFIX = " (Demo)";

export function DataProvider({ children }) {
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ready, setReady] = useState(false);
  // Goes up whenever data changes behind a page's back (demo data added or removed), so pages know to load again.
  const [version, setVersion] = useState(0);

  const reload = useCallback(async () => {
    const [a, c] = await Promise.all([api("/accounts/"), api("/categories/")]);
    setAccounts(a);
    setCategories(c);
    setReady(true);
  }, []);

  useEffect(() => {
    reload().catch(() => setReady(true));
  }, [reload]);

  const loadDemo = useCallback(async () => {
    await api("/demo/", { method: "POST" });
    await reload();
    setVersion((v) => v + 1);
  }, [reload]);

  const removeDemo = useCallback(async () => {
    await api("/demo/", { method: "DELETE" });
    await reload();
    setVersion((v) => v + 1);
  }, [reload]);

  const hasDemo = accounts.some((a) => a.name.endsWith(DEMO_SUFFIX));

  return (
    <DataContext.Provider value={{ accounts, categories, reload, ready, version, hasDemo, loadDemo, removeDemo }}>
      {children}
    </DataContext.Provider>
  );
}
