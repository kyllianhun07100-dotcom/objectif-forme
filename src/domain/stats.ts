import type { AppData, BodyComp, DateStr, Log, Weight } from './types'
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
  date: w.date, kg: w.kg, trend: Math.round(mean(d.weights.filter(x => x.date <= w.date && x.date > addDays(w.date, -7)).map(x => x.kg))! * 100) / 100,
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

export type BodyKey = keyof BodyComp
/** Dans l'ordre d'affichage des balances courantes, pour recopier de haut en bas. */
export const BODY: { k: BodyKey; label: string; unit: string; min: number; max: number }[] = [
  { k: 'fat', label: 'Graisse corporelle', unit: '%', min: 2, max: 70 },
  { k: 'muscle', label: 'Masse musculaire', unit: 'kg', min: 10, max: 150 },
  { k: 'skeletal', label: 'Muscle squelettique', unit: '%', min: 10, max: 70 },
  { k: 'bone', label: 'Masse osseuse', unit: 'kg', min: 0.5, max: 8 },
  { k: 'protein', label: 'Protéines', unit: '%', min: 5, max: 30 },
  { k: 'water', label: 'Eau corporelle', unit: '%', min: 20, max: 80 },
  { k: 'subcut', label: 'Graisse sous-cutanée', unit: '%', min: 1, max: 65 },
  { k: 'visceral', label: 'Graisse viscérale', unit: 'niv.', min: 0.5, max: 60 },
  { k: 'bodyAge', label: 'Âge corporel', unit: 'ans', min: 10, max: 120 },
  { k: 'bmr', label: 'Métabolisme de base', unit: 'kcal', min: 600, max: 5000 },
]
export function validateBody(w: Weight): string | null {
  for (const b of BODY) { const v = w[b.k]; if (v !== undefined && (v < b.min || v > b.max)) return `${b.label} : valeur attendue entre ${b.min.toLocaleString('fr-FR')} et ${b.max.toLocaleString('fr-FR')} ${b.unit}.` }
  if ((w.muscle ?? 0) + (w.kg * (w.fat ?? 0)) / 100 > w.kg * 1.02) return 'Muscle et graisse dépassent ton poids total : vérifie les valeurs. Le muscle se saisit en kg, la graisse en %.'
  if (w.fat !== undefined && w.subcut !== undefined && w.subcut > w.fat) return 'La graisse sous-cutanée ne peut pas dépasser la graisse corporelle : vérifie les deux valeurs.'
  if ((w.fat ?? 0) + (w.water ?? 0) + (w.protein ?? 0) > 102) return 'Graisse, eau et protéines dépassent 100 % à elles trois : vérifie les valeurs.'
  return null
}
export const fatKg = (w: Weight) => (w.fat === undefined ? undefined : (w.kg * w.fat) / 100)
const part = (k: BodyKey) => (w: Weight) => (w[k] === undefined ? undefined : (w.kg * w[k]!) / 100)
/** Mesures que la balance affiche aussi, mais qui se déduisent exactement des autres : jamais à saisir. */
export const DERIVED: { label: string; unit: string; get: (w: Weight) => number | undefined }[] = [
  { label: 'Masse grasse', unit: 'kg', get: fatKg },
  { label: 'Masse maigre', unit: 'kg', get: w => (w.fat === undefined ? undefined : w.kg - fatKg(w)!) },
  { label: 'Taux musculaire', unit: '%', get: w => (w.muscle === undefined ? undefined : (w.muscle / w.kg) * 100) },
  { label: 'Masse hydrique', unit: 'kg', get: part('water') },
  { label: 'Masse de protéines', unit: 'kg', get: part('protein') },
]
/** Première et dernière valeur saisies d'une mesure sur une période. */
export function bodyChange(d: AppData, get: (w: Weight) => number | undefined, from = '', to = '9999') {
  const v = d.weights.filter(w => w.date >= from && w.date <= to).map(get).filter((x): x is number => x !== undefined)
  return v.length ? { first: v[0], last: v.at(-1)!, n: v.length, diff: v.at(-1)! - v[0] } : null
}
