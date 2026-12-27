import type { AppData, Day, Drink, Log, Move, Pain, Plan, Profile, ReportDecision, Settings, Sleep, Weight } from '../domain/types'
import { DEFAULT_SETTINGS } from '../domain/types'

/** Chaque donnée est un enregistrement horodaté : la synchronisation compare enregistrement par enregistrement. */
export interface Shapes {
  profile: Profile; settings: Settings; weights: Weight; drinks: Drink; sleeps: Sleep; days: Day
  logs: Log; plans: Plan; moves: Move; pains: Pain; decisions: ReportDecision
}
export type Col = keyof Shapes
export const COLS: Col[] = ['profile', 'settings', 'weights', 'drinks', 'sleeps', 'days', 'logs', 'plans', 'moves', 'pains', 'decisions']

export interface Rec { col: Col; id: string; data: unknown; at: number; del?: boolean }
export type Recs = Record<string, Rec>
export const keyOf = (col: Col, id: string) => `${col}/${id}`

/** Fusion : l'enregistrement le plus récent gagne ; à égalité, la suppression l'emporte. */
export function mergeRecs(a: Recs, b: Rec[]): { recs: Recs; changed: string[] } {
  let recs = a; const changed: string[] = []
  for (const r of b) {
    if (!isRec(r)) continue
    const k = keyOf(r.col, r.id), c = recs[k]
    if (c && (c.at > r.at || (c.at === r.at && !(r.del && !c.del)))) continue
    if (recs === a) recs = { ...a }
    recs[k] = r; changed.push(k)
  }
  return { recs, changed }
}

export const isRec = (r: unknown): r is Rec => {
  const x = r as Rec
  return !!x && typeof x === 'object' && COLS.includes(x.col) && typeof x.id === 'string' && Number.isFinite(x.at) && (!!x.del || (typeof x.data === 'object' && x.data !== null))
}

const byDate = (a: { date: string }, b: { date: string }) => a.date.localeCompare(b.date)

export function toAppData(recs: Recs): AppData {
  const list = <C extends Col>(c: C) => Object.values(recs).filter(r => r.col === c && !r.del).map(r => r.data as Shapes[C])
  const s = recs['settings/me']?.data as Partial<Settings> | undefined
  return {
    profile: list('profile')[0] ?? null,
    settings: { ...DEFAULT_SETTINGS, ...s, reminders: { ...DEFAULT_SETTINGS.reminders, ...s?.reminders } },
    weights: list('weights').sort(byDate),
    drinks: list('drinks').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    sleeps: list('sleeps').sort(byDate),
    days: Object.fromEntries(list('days').map(d => [d.date, d])),
    logs: list('logs').sort(byDate),
    plans: list('plans').sort((a, b) => a.startDate.localeCompare(b.startDate)),
    moves: Object.fromEntries(list('moves').map(m => [m.id, m])),
    pains: list('pains'),
    decisions: Object.fromEntries(list('decisions').map(x => [x.id, x])),
  }
}
