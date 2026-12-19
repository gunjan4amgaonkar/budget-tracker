import { FileWarning, FileX, LockKeyhole, TriangleAlert, X } from 'lucide-react'
import { IMPORT_ERRORS, type ImportErrorKind } from './data'

const ICONS: Record<ImportErrorKind, typeof FileX> = {
  locked: LockKeyhole,
  'too-big': FileWarning,
  type: FileX,
  failed: TriangleAlert,
}

export function UploadError({ id, kind, detail, onDismiss }: { id?: string; kind: ImportErrorKind; detail?: string; onDismiss: () => void }) {
  const Icon = ICONS[kind]
  const { title, message: fallback } = IMPORT_ERRORS[kind]
  const message = detail || fallback
  return (
    <div id={id} role="alert" className="reveal flex items-start gap-3 rounded-2xl border border-danger/30 bg-danger/10 p-4">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger/15 text-danger"
      >
        <Icon className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="font-semibold text-danger">{title}.</p>
        <p className="text-sm leading-relaxed text-foreground/85 text-pretty">{message}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss message"
        className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-danger/15 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/60"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  )
}
