import type { AppData, DateStr, Log } from './types'
import { addDays, monday } from './dates'
import type { WeekInfo } from './program'
import { hydroDay } from './hydration'

const between = <T extends { date: DateStr }>(a: T[], from: DateStr, to: DateStr) => a.filter(x => x.date >= from && x.date <= to)
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
const mean = (a: number[]) => (a.length ? sum(a) / a.length : null)

/** Volume de renforcement : répétitions + secondes de gainage ÷ 3, pondéré par la variante. */
export const strengthVolume = (l: Log) => Math.round(sum(l.exercises.map(e => sum(e.sets) * (SECONDS.has(e.id) ? 1 / 3 : 1) * (1 + e.tier * 0.25))))
export const SECONDS = new Set(['planche', 'climbers', 'lateral', 'chaise'])

export interface Totals {
  sessions: number; km: number; kmLogs: number; runMin: number; walkMin: number; strengthMin: number
  longestRun: number; volume: number; rpe: number | null; paceMinKm: number | null
}
export function totals(d: AppData, from: DateStr, to: DateStr): Totals {
  const l = between(d.logs, from, to)
  const paced = l.filter(x => x.km && x.runMin > 0 && x.walkMin === 0)
  const w = l.filter(x => !x.habit)
  return {
    sessions: w.length,
    km: sum(l.map(x => x.km ?? 0)), kmLogs: l.filter(x => x.km).length,
    runMin: sum(l.map(x => x.runMin)), walkMin: sum(l.map(x => x.walkMin)),
    strengthMin: sum(l.filter(x => x.type === 'renfo').map(x => x.minutes)),
    longestRun: Math.max(0, ...l.map(x => x.runMin)),
    volume: sum(l.map(strengthVolume)), rpe: mean(w.map(x => x.rpe)),
    paceMinKm: paced.length ? sum(paced.map(x => x.runMin)) / sum(paced.map(x => x.km!)) : null,
  }
}

export interface HydroAvg { days: number; avgMl: number | null; avgPct: number | null; reached: number }
/** Moyennes sur les seuls jours où une boisson a été saisie (aujourd'hui exclu : journée incomplète). */
export function hydroAvg(d: AppData, weeks: WeekInfo[], from: DateStr, to: DateStr, now: DateStr): HydroAvg {
  const dates = [...new Set(d.drinks.filter(x => x.date >= from && x.date <= to && x.date < now).map(x => x.date))]
  const h = dates.map(x => hydroDay(d, weeks, x, now))
  return { days: h.length, avgMl: mean(h.map(x => x.counted)), avgPct: mean(h.map(x => x.pct)), reached: h.filter(x => x.pct >= 1).length }
}

export const weeksBetween = (from: DateStr, to: DateStr) => {
  const out: { start: DateStr; end: DateStr }[] = []
  for (let s = monday(from); s <= to; s = addDays(s, 7)) out.push({ start: s, end: addDays(s, 6) })
  return out
}

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2
export const bmiLabel = (b: number) => (b < 18.5 ? 'sous le repère 18,5–25' : b < 25 ? 'dans le repère 18,5–25' : b < 30 ? 'au-dessus du repère 18,5–25' : 'au-dessus de 30')
export const minHealthyKg = (cm: number) => Math.ceil(18.5 * (cm / 100) ** 2)

/** Moyenne des pesées sur 7 jours glissants : lisse les variations d'eau. */
export const weightTrend = (d: AppData) => d.weights.map(w => ({
  date: w.date, kg: w.kg, trend: Math.round(mean(d.weights.filter(x => x.date <= w.date && x.date > addDays(w.date, -7)).map(x => x.kg))! * 10) / 10,
}))

/** Première et meilleure séance par exercice. */
export function exerciseProgress(d: AppData, from: DateStr, to: DateStr) {
  const m = new Map<string, { first: { tier: number; best: number }; best: { tier: number; best: number }; n: number }>()
  for (const l of between(d.logs, from, to)) for (const e of l.exercises) {
    if (!e.sets.some(x => x > 0)) continue
    const v = { tier: e.tier, best: Math.max(...e.sets) }
    const c = m.get(e.id)
    if (!c) m.set(e.id, { first: v, best: v, n: 1 })
    else { c.n++; if (v.tier > c.best.tier || (v.tier === c.best.tier && v.best > c.best.best)) c.best = v }
  }
  return [...m].map(([id, v]) => ({ id, ...v }))
}

/** Avancement du jour : chaque élément est validé manuellement. */
export const HABITS: { id: string; label: string }[] = [
  { id: 'legumes', label: 'Légumes à 2 repas' }, { id: 'proteines', label: 'Protéines à chaque repas' }, { id: 'sucre', label: 'Sans boisson sucrée' },
  { id: 'maison', label: 'Un repas fait maison' }, { id: 'faim', label: 'Mangé à ma faim, sans excès' },
]
