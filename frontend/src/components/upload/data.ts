export type FileKind = 'pdf' | 'csv' | 'xlsx' | 'txt'

export type PickedFile = {
  name: string
  size: number
  kind: FileKind
  file?: File
}

export type UploadAccountIcon = 'bank' | 'card' | 'wallet' | 'cash'

export type UploadAccount = { id: string; icon: UploadAccountIcon; name: string; type: string }

export type ImportErrorKind = 'locked' | 'too-big' | 'type' | 'failed'

export const MAX_BYTES = 10 * 1024 * 1024

export const ACCEPTED_KINDS: Record<string, FileKind> = {
  pdf: 'pdf',
  csv: 'csv',
  xlsx: 'xlsx',
  xlsm: 'xlsx',
  txt: 'txt',
}

export const UPLOAD_ACCOUNTS: UploadAccount[] = [
  { id: 'hdfc', icon: 'bank', name: 'HDFC Savings', type: 'Savings account' },
  { id: 'icici', icon: 'card', name: 'ICICI Credit Card', type: 'Credit card' },
  { id: 'paytm', icon: 'wallet', name: 'Paytm Wallet', type: 'Wallet' },
  { id: 'cash', icon: 'cash', name: 'Cash', type: 'Cash in hand' },
]

export const IMPORT_ERRORS: Record<ImportErrorKind, { title: string; message: string }> = {
  locked: {
    title: 'This PDF is password protected',
    message: 'Fill the password box above and press Upload again.',
  },
  'too-big': {
    title: 'This file is bigger than 10 MB',
    message: 'Download a shorter date range from your bank, or split the statement into two files.',
  },
  type: {
    title: 'We can’t read this file type',
    message: 'Use a PDF, CSV, XLSX or TXT statement downloaded from your bank.',
  },
  failed: {
    title: 'We couldn’t import this file',
    message: 'Download the statement again from your bank and try once more.',
  },
}

export type ImportResultData = {
  found: number
  added: number
  skipped: number
  transfers: number
  coveredLabel: string
  window: { startLabel: string; midLabel: string; endLabel: string; days: number; mid: number | null } | null
  covered: { startDay: number; days: number } | null
  warnings: string[]
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function fileKindOf(name: string): FileKind | null {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  return ACCEPTED_KINDS[ext] ?? null
}
