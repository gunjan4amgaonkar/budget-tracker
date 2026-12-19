import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { ThemeProvider } from "./theme.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ThemeProvider>
      <div className="relative isolate min-h-dvh overflow-x-clip">
        <div aria-hidden="true" className="aurora" />
        <div aria-hidden="true" className="ledger-grid" />
        <div className="relative z-10">
          <App />
        </div>
      </div>
    </ThemeProvider>
  </React.StrictMode>
);
