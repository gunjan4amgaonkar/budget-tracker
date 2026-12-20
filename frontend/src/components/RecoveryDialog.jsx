import { useEffect, useState } from "react";
import { api } from "../api";
import RecoveryCode from "./RecoveryCode.jsx";
import { ErrorBox } from "./ui.jsx";

/** Pop-up opened from the key button in the header: shows the signed-in user's current recovery code. */
export default function RecoveryDialog({ onClose }) {
  const [code, setCode] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api("/auth/recovery-code/").then((d) => setCode(d.code)).catch((e) => setError(e.message));
    api("/auth/me/").then((d) => setUsername(d.username)).catch(() => {});
  }, []);

  useEffect(() => {
    const key = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Recovery code" className="glass w-full max-w-md p-6">
        {code ? (
          <RecoveryCode
            code={code}
            username={username}
            title="Your recovery code"
            intro="If you ever forget your password, this code lets you set a new one from the login screen. Save it now."
            doneLabel="Close"
            requireTick={false}
            onDone={onClose}
          />
        ) : (
          <div className="space-y-3">
            <h2 className="text-xl font-extrabold tracking-tight">Your recovery code</h2>
            {error ? <ErrorBox>{error}</ErrorBox> : <p className="text-sm text-muted-foreground">Loading…</p>}
          </div>
        )}
      </div>
    </div>
  );
}
