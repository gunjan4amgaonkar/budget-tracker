
import { forwardRef, useId, useState, type DragEvent } from 'react'
import { CloudUpload, Eye, EyeOff, FileSpreadsheet, FileText, FileType, LockKeyhole, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ghostButton, TONE_STYLES } from '../dash/lib'
import { formatBytes, type FileKind, type PickedFile } from './data'

const CHIPS = ['PDF', 'CSV', 'XLSX', 'TXT']

export function Dropzone({ onFile, disabled }: { onFile: (file: File) => void; disabled?: boolean }) {
  const [dragging, setDragging] = useState(false)
  const gradientId = useId()
  const inputId = useId()

  function handleDragLeave(event: DragEvent<HTMLLabelElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file && !disabled) onFile(file)
  }

  return (
    <label
      htmlFor={inputId}
      data-dragging={dragging}
      onDragEnter={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="dropzone group relative flex cursor-pointer flex-col items-center gap-5 rounded-2xl px-6 py-10 text-center md:py-12"
    >
      <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'rgb(var(--glow-1))' }} />
            <stop offset="100%" style={{ stopColor: 'rgb(var(--glow-2))' }} />
          </linearGradient>
        </defs>
        <rect
          x="1"
          y="1"
          rx="15"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="1.5"
          strokeDasharray="9 6"
          className="dz-dash"
          style={{ width: 'calc(100% - 2px)', height: 'calc(100% - 2px)' }}
        />
      </svg>

      <span
        aria-hidden="true"
        className={cn(
          'btn-glow flex size-16 items-center justify-center rounded-2xl bg-linear-to-br from-glow-1 to-glow-2 text-on-brand transition-transform duration-300 group-hover:-translate-y-1.5',
          dragging && '-translate-y-2.5 scale-105',
        )}
      >
        <CloudUpload className="size-8" />
      </span>

      <div className="flex flex-col gap-1.5">
        <p className="text-lg font-semibold text-balance">
          {dragging ? (
            'Let go to add this file'
          ) : (
            <>
              Drop your statement here or{' '}
              <span className="text-brand-ink underline decoration-brand/50 underline-offset-4">browse</span>
            </>
          )}
        </p>
        <p className="text-sm text-muted-foreground">Download it from your bank first, then add it here.</p>
      </div>

      <ul aria-label="Accepted files" className="flex flex-wrap justify-center gap-2">
        {CHIPS.map((chip) => (
          <li key={chip} className="rounded-full bg-hairline px-2.5 py-1 text-xs font-semibold tracking-wide">
            {chip}
          </li>
        ))}
        <li className="rounded-full border border-hairline px-2.5 py-1 text-xs font-medium text-muted-foreground">
          up to 10 MB
        </li>
      </ul>

      <input
        id={inputId}
        type="file"
        disabled={disabled}
        accept=".pdf,.csv,.xlsx,.xlsm,.txt"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ''
        }}
      />
    </label>
  )
}

const KIND_META: Record<FileKind, { icon: typeof FileText; tone: keyof typeof TONE_STYLES; label: string }> = {
  pdf: { icon: FileText, tone: 'danger', label: 'PDF' },
  csv: { icon: FileSpreadsheet, tone: 'good', label: 'CSV' },
  xlsx: { icon: FileSpreadsheet, tone: 'good', label: 'Excel' },
  txt: { icon: FileType, tone: 'info', label: 'Text' },
}

export function FileCard({ file, onRemove, disabled }: { file: PickedFile; onRemove: () => void; disabled?: boolean }) {
  const meta = KIND_META[file.kind]
  const Icon = meta.icon
  return (
    <div className="reveal flex items-center gap-4 rounded-2xl border border-hairline bg-hairline p-4">
      <span
        aria-hidden="true"
        className={cn('flex size-12 shrink-0 items-center justify-center rounded-xl', TONE_STYLES[meta.tone].soft)}
      >
        <Icon className="size-6" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="truncate font-semibold" title={file.name}>
          {file.name}
        </p>
        <p className="text-sm text-muted-foreground">
          {meta.label} · {formatBytes(file.size)}
        </p>
      </div>
      <button type="button" onClick={onRemove} disabled={disabled} className={ghostButton}>
        <X className="size-4" aria-hidden="true" />
        Remove
      </button>
    </div>
  )
}

export const PasswordField = forwardRef<
  HTMLInputElement,
  {
    show: boolean
    value: string
    onChange: (value: string) => void
    invalid?: boolean
    describedBy?: string
    disabled?: boolean
  }
>(function PasswordField({ show, value, onChange, invalid, describedBy, disabled }, ref) {
  const [visible, setVisible] = useState(false)
  const id = useId()

  return (
    <div
      inert={show ? undefined : ''}
      className={cn(
        'grid transition-[grid-template-rows,opacity] duration-500 ease-out',
        show ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="overflow-hidden">
        <div className="flex flex-col gap-2 pt-1">
          <label htmlFor={id} className="text-sm font-semibold">
            PDF password{' '}
            <span className="font-normal text-muted-foreground">(only if the PDF is protected)</span>
          </label>
          <div
            className={cn(
              'flex h-11 items-center gap-2 rounded-xl border bg-surface px-3 transition-colors focus-within:border-brand/60 focus-within:ring-2 focus-within:ring-brand/40',
              invalid ? 'border-danger/60 ring-2 ring-danger/25' : 'border-hairline',
            )}
          >
            <LockKeyhole className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <input
              ref={ref}
              id={id}
              type={visible ? 'text' : 'password'}
              value={value}
              disabled={disabled}
              onChange={(event) => onChange(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid || undefined}
              aria-describedby={describedBy}
              placeholder="Often your name or date of birth"
              className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              aria-label={visible ? 'Hide password' : 'Show password'}
              aria-pressed={visible}
              className="-mr-1.5 flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-brand/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/70"
            >
              {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
})
