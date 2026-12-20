import { useState } from "react";
import { btn2Cls, btnCls } from "./ui.jsx";

/** Shows a recovery code once, with copy and download buttons. `onDone` is gated behind "I saved it". */
export default function RecoveryCode({ code, username, title, intro, doneLabel = "Continue", onDone, requireTick = true }) {
  const [copied, setCopied] = useState("");
  const [saved, setSaved] = useState(!requireTick);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied("Copied");
    } catch {
      setCopied("Couldn't copy. Select the code and copy it by hand.");
    }
    setTimeout(() => setCopied(""), 2500);
  };

  const download = () => {
    const text = `Budget Tracker recovery code${username ? ` for ${username}` : ""}\n\n${code}\n\nUse it on the "Forgot password?" screen to set a new password. Keep this file private.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "budget-tracker-recovery-code.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        {intro ? <p className="mt-1 text-sm text-muted-foreground">{intro}</p> : null}
      </div>
      <div
        aria-label="Your recovery code"
        className="select-all rounded-xl border border-hairline bg-surface px-4 py-4 text-center font-mono text-xl font-semibold tracking-widest tabular-nums"
      >
        {code}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={copy} className={btn2Cls}>Copy</button>
        <button type="button" onClick={download} className={btn2Cls}>Download .txt</button>
        <span role="status" className="text-sm text-muted-foreground">{copied}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        Anyone with this code and your username can reset your password, so keep it private. After you use it, you get a new code.
      </p>
      {requireTick ? (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-0.5" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>I have saved my recovery code somewhere safe.</span>
        </label>
      ) : null}
      <button type="button" className={`${btnCls} w-full`} disabled={!saved} onClick={onDone}>
        {doneLabel}
      </button>
    </div>
  );
}
