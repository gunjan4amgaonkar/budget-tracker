import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api";

// Accounts and categories are needed on most pages, so they are loaded once here.
const DataContext = createContext(null);
export const useData = () => useContext(DataContext);

export function DataProvider({ children }) {
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [ready, setReady] = useState(false);

  const reload = useCallback(async () => {
    const [a, c] = await Promise.all([api("/accounts/"), api("/categories/")]);
    setAccounts(a);
    setCategories(c);
    setReady(true);
  }, []);

  useEffect(() => {
    reload().catch(() => setReady(true));
  }, [reload]);

  return <DataContext.Provider value={{ accounts, categories, reload, ready }}>{children}</DataContext.Provider>;
}
