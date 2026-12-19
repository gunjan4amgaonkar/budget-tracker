// The app's real theme lives in src/theme.jsx; this file only gives the dashboard components the names they expect.
export { useTheme } from '../../theme.jsx'

export type Mode = 'dark' | 'light'
export type Accent = 'emerald' | 'violet' | 'sky' | 'gold'

export const ACCENTS: { id: Accent; label: string }[] = [
  { id: 'emerald', label: 'Emerald' },
  { id: 'violet', label: 'Violet' },
  { id: 'sky', label: 'Sky' },
  { id: 'gold', label: 'Gold' },
]
