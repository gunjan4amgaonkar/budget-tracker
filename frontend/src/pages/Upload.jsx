import { useRef, useState } from "react";
import { LoaderCircle, Upload as UploadIcon } from "lucide-react";
import { api } from "../api";
import { GlassCard } from "../components/dash/glass-card";
import { primaryButton } from "../components/dash/lib";
import { cn } from "@/lib/utils";
import { AccountPicker } from "../components/upload/account-picker";
import { fileKindOf, MAX_BYTES } from "../components/upload/data";
import { Dropzone, FileCard, PasswordField } from "../components/upload/file-drop";
import { HelpCard } from "../components/upload/help-card";
import { ImportResult } from "../components/upload/import-result";
import { Stepper } from "../components/upload/stepper";
import { UploadError } from "../components/upload/upload-error";
import { useData } from "../data.jsx";
import { fmtDate } from "../lib";

const ERROR_ID = "upload-error";
const ICON_BY_KIND = { bank: "bank", card: "card", wallet: "wallet", cash: "cash" };
const TYPE_BY_KIND = { bank: "Bank account", card: "Credit card", wallet: "Wallet", cash: "Cash in hand" };
const DAY = 24 * 60 * 60 * 1000;

const asDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const short = (date) => `${date.getDate()} ${date.toLocaleString("en-IN", { month: "short" })}`;

/** Turns the server's summary into what the result card shows (counts, a covered-dates bar and the warnings). */
function toResult(r) {
  let coveredLabel = "";
  let window = null;
  let covered = null;
  if (r.date_from && r.date_to) {
    const from = asDate(r.date_from);
    const to = asDate(r.date_to);
    coveredLabel = `${fmtDate(r.date_from)} to ${fmtDate(r.date_to)}`;
    const start = new Date(from.getFullYear(), from.getMonth(), 1);
    const end = new Date(to.getFullYear(), to.getMonth() + 1, 0);
    const days = Math.round((end - start) / DAY) + 1;
    const crosses = from.getMonth() !== to.getMonth() || from.getFullYear() !== to.getFullYear();
    const mid = crosses ? new Date(to.getFullYear(), to.getMonth(), 1) : null;
    window = {
      startLabel: short(start),
      midLabel: mid ? short(mid) : "",
      endLabel: short(end),
      days,
      mid: mid ? Math.round((mid - start) / DAY) : null,
    };
    covered = { startDay: Math.round((from - start) / DAY), days: Math.round((to - from) / DAY) + 1 };
  }
  return {
    found: r.found,
    added: r.imported,
    skipped: r.duplicates,
    transfers: r.transfers_marked || 0,
    coveredLabel,
    window,
    covered,
    warnings: r.warnings || [],
  };
}

export default function Upload() {
  const { accounts } = useData();
  const [accountId, setAccountId] = useState(null);
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState("");
  const [phase, setPhase] = useState("idle"); // idle | reading | done
  const [error, setError] = useState(null); // { kind, detail }
  const [result, setResult] = useState(null);
  const passwordRef = useRef(null);

  const list = accounts.map((a) => ({
    id: String(a.id),
    icon: ICON_BY_KIND[a.kind] || "bank",
    name: a.name,
    type: TYPE_BY_KIND[a.kind] || "Account",
  }));
  const account = list.find((a) => a.id === accountId);
  const reading = phase === "reading";
  const ready = Boolean(account && file);
  const currentStep = !account ? 0 : !file ? 1 : 2;

  function pickFile(next) {
    const kind = fileKindOf(next.name);
    if (!kind) return setError({ kind: "type" });
    if (next.size > MAX_BYTES) return setError({ kind: "too-big" });
    setError(null);
    setPassword("");
    setFile({ name: next.name, size: next.size, kind, file: next });
  }

  async function startImport() {
    if (!file || !account) return;
    setError(null);
    setPhase("reading");
    const form = new FormData();
    form.append("file", file.file);
    form.append("account", account.id);
    if (password) form.append("password", password);
    try {
      const summary = await api("/import/", { method: "POST", form });
      setResult(toResult(summary));
      setPhase("done");
    } catch (err) {
      setPhase("idle");
      if (err.code === "password") {
        setError({ kind: "locked" });
        passwordRef.current?.focus();
      } else {
        setError({ kind: "failed", detail: err.message });
      }
    }
  }

  function reset() {
    setFile(null);
    setPassword("");
    setError(null);
    setResult(null);
    setPhase("idle");
  }

  return (
    <>
      <div className="reveal flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">Upload a bank statement</h1>
        <p className="max-w-2xl leading-relaxed text-muted-foreground text-pretty">
          One file per account. Uploading the same file twice is safe: repeats are skipped.
        </p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="reveal flex min-w-0 flex-col" style={{ animationDelay: "80ms" }}>
          {phase === "done" && account && file && result ? (
            <ImportResult result={result} accountName={account.name} fileName={file.name} onReset={reset} />
          ) : (
            <GlassCard aria-label="Upload a statement" className="flex flex-col gap-8 p-5 md:p-7">
              <Stepper current={currentStep} />

              <AccountPicker accounts={list} value={accountId} onChange={setAccountId} disabled={reading} />

              <section aria-labelledby="file-title" className="flex flex-col gap-4">
                <h2 id="file-title" className="text-lg font-semibold tracking-tight">
                  Add the statement file
                </h2>
                {file ? <FileCard file={file} onRemove={reset} disabled={reading} /> : <Dropzone onFile={pickFile} disabled={reading} />}
                <PasswordField
                  ref={passwordRef}
                  show={file?.kind === "pdf"}
                  value={password}
                  onChange={setPassword}
                  invalid={error?.kind === "locked"}
                  describedBy={error?.kind === "locked" ? ERROR_ID : undefined}
                  disabled={reading}
                />
              </section>

              {error ? <UploadError id={ERROR_ID} kind={error.kind} detail={error.detail} onDismiss={() => setError(null)} /> : null}

              <div className="flex flex-col gap-2.5 border-t border-hairline pt-6 sm:w-80">
                <button
                  type="button"
                  onClick={startImport}
                  disabled={!ready || reading}
                  aria-describedby={!ready ? "upload-hint" : undefined}
                  className={cn(primaryButton, "w-full", reading && "disabled:opacity-90")}
                >
                  {reading ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                      Reading your statement…
                    </>
                  ) : (
                    <>
                      <UploadIcon className="size-4" aria-hidden="true" />
                      Upload and import
                    </>
                  )}
                </button>
                <div aria-hidden="true" className={cn("h-1 overflow-hidden rounded-full bg-hairline transition-opacity duration-300", reading ? "opacity-100" : "opacity-0")}>
                  {reading ? <div className="progress-indeterminate bar-gradient h-full rounded-full" /> : null}
                </div>
                {!ready ? (
                  <p id="upload-hint" className="text-sm text-muted-foreground">
                    {!account ? "Choose an account" : "Add a file"} to continue.
                  </p>
                ) : null}
                <p role="status" className="sr-only">
                  {reading ? "Reading your statement" : ""}
                </p>
              </div>
            </GlassCard>
          )}
        </div>

        <aside className="reveal min-w-0" style={{ animationDelay: "160ms" }}>
          <HelpCard />
        </aside>
      </div>
    </>
  );
}
