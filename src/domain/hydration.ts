import type { AppData, DateStr, DrinkKind } from './types'
import { sessionsOn, type WeekInfo } from './program'
import { age } from './sleep'

export const DRINK_LABEL: Record<DrinkKind, string> = { eau: 'Eau', 'the-cafe': 'Thé / café', lait: 'Lait', 'jus-soda': 'Jus / soda', alcool: 'Alcool', autre: 'Autre' }
/** Plafond de prudence de l'objectif automatique. */
export const HYDRO_CAP = 3500
export const HYDRO_ALERT = 4000

export const weightAt = (d: AppData, date: DateStr) => d.weights.filter(w => w.date <= date).at(-1)?.kg ?? d.profile?.startKg ?? 70

export interface HydroGoal { goal: number; auto: number; parts: { label: string; ml: number }[]; source: 'auto' | 'jour' | 'reglage' | 'medical' }

/** Estimation prudente de l'eau à boire : repère général, pas une prescription. */
export function hydroGoal(d: AppData, weeks: WeekInfo[], date: DateStr): HydroGoal {
  const kg = weightAt(d, date), a = age(d, date)
  const perKg = a >= 55 ? 27 : 30
  const base = Math.max(1500, Math.min(2500, Math.round((kg * perKg) / 50) * 50))
  const parts = [{ label: `Base : ${perKg} ml par kg (entre 1,5 et 2,5 L)`, ml: base }]
  // Activité : ce qui est réalisé + ce qui reste prévu aujourd'hui.
  let hard = 0, soft = 0
  const add = (type: string, min: number) => { if (type === 'marche' || type === 'recup') soft += min; else hard += min }
  d.logs.filter(l => l.date === date).forEach(l => add(l.type, l.minutes))
  sessionsOn(weeks, date).filter(s => s.status === 'planned' && !s.suspended).forEach(s => add(s.type, s.minutes))
  const sport = Math.min(1000, Math.round((hard * 8 + soft * 4) / 50) * 50)
  if (sport) parts.push({ label: `Activité du jour : ${Math.round(hard + soft)} min`, ml: sport })
  const t = d.days[date]?.tempC
  const heat = t === undefined ? 0 : t >= 30 ? 500 : t >= 25 ? 250 : 0
  if (heat) parts.push({ label: `Chaleur : ${Math.round(t!)} °C`, ml: heat })
  const sum = parts.reduce((x, p) => x + p.ml, 0)
  const auto = Math.min(HYDRO_CAP, sum)
  if (auto < sum) parts.push({ label: 'Plafond de prudence (3,5 L)', ml: auto - sum })

  const limit = d.profile?.fluidLimitMl
  if (limit) return { goal: limit, auto: limit, parts: [{ label: 'Limite fixée par ton médecin (toutes boissons)', ml: limit }], source: 'medical' }
  const manual = d.days[date]?.hydroManual
  if (manual) return { goal: manual, auto, parts, source: 'jour' }
  if (d.settings.hydroGoalMl) return { goal: d.settings.hydroGoalMl, auto, parts, source: 'reglage' }
  return { goal: auto, auto, parts, source: 'auto' }
}

export interface HydroDay { water: number; others: number; total: number; counted: number; goal: number; pct: number; left: number }
export function hydroDay(d: AppData, weeks: WeekInfo[], date: DateStr, now: DateStr): HydroDay {
  let water = 0, others = 0, soft = 0
  for (const x of d.drinks) if (x.date === date) { if (x.kind === 'eau') water += x.ml; else { others += x.ml; if (x.kind !== 'alcool') soft += x.ml } }
  const goal = date < now && d.days[date]?.hydroGoal ? d.days[date].hydroGoal! : hydroGoal(d, weeks, date).goal
  const counted = d.profile?.fluidLimitMl ? water + others : water + (d.settings.countOthers ? soft : 0)
  return { water, others, total: water + others, counted, goal, pct: goal ? counted / goal : 0, left: Math.max(0, goal - counted) }
}

export function hydroWarning(d: AppData, h: HydroDay, date: DateStr): string | null {
  const limit = d.profile?.fluidLimitMl
  if (limit && h.total > limit) return 'Tu as dépassé la limite fixée par ton médecin. Contacte-le en cas de doute.'
  if (h.total >= HYDRO_ALERT) return 'Plus de 4 L aujourd’hui : inutile de boire davantage, sauf avis médical. Trop d’eau en peu de temps peut être dangereux.'
  const mins = d.drinks.filter(x => x.date === date).map(x => ({ t: Number(x.time.slice(0, 2)) * 60 + Number(x.time.slice(3)), ml: x.ml }))
  if (mins.some(a => mins.filter(b => b.t >= a.t && b.t <= a.t + 60).reduce((s, b) => s + b.ml, 0) > 1200)) return 'Plus de 1,2 L en une heure : répartis plutôt par petites quantités.'
  return null
}
