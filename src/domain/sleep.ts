import type { AppData, DateStr, Sleep, TimeStr } from './types'
import { addDays, dow, instant, toMin, toTime } from './dates'
import { sessionsOn, type WeekInfo } from './program'

export const age = (d: AppData, date: DateStr) => (d.profile ? Number(date.slice(0, 4)) - d.profile.birthYear : 30)

/** Repères de durée par âge (minutes). */
export const sleepRange = (a: number) => (a < 18 ? { min: 480, max: 600, ref: 540 } : a >= 65 ? { min: 420, max: 480, ref: 450 } : { min: 420, max: 540, ref: 480 })

/** Une heure de coucher postérieure à l'heure de réveil appartient à la veille. */
const at = (s: Pick<Sleep, 'date' | 'wake'>, t: TimeStr) => instant(toMin(t) > toMin(s.wake) ? addDays(s.date, -1) : s.date, t)
export const sleptMin = (s: Pick<Sleep, 'date' | 'wake' | 'asleep'>) => Math.round((instant(s.date, s.wake) - at(s, s.asleep)) / 6e4)
export const latencyMin = (s: Sleep) => Math.round((at(s, s.asleep) - at(s, s.bed)) / 6e4)
/** Minutes par rapport à minuit du jour de réveil (négatif = veille), pour pouvoir moyenner des horaires autour de minuit. */
export const relMin = (t: TimeStr, wake: TimeStr) => (toMin(t) > toMin(wake) ? toMin(t) - 1440 : toMin(t))

export function validateSleep(s: Sleep): string | null {
  if (![s.bed, s.asleep, s.wake].every(t => /^\d\d:\d\d$/.test(t))) return 'Renseigne les trois horaires.'
  const lat = latencyMin(s), dur = sleptMin(s)
  if (lat < 0) return 'L’endormissement doit être après le coucher.'
  if (lat > 360) return 'Plus de 6 h entre coucher et endormissement : vérifie les horaires.'
  if (dur <= 0 || dur > 16 * 60) return 'La durée obtenue n’est pas plausible : vérifie les horaires.'
  return null
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
export const lastSleeps = (d: AppData, before: DateStr, n: number) =>
  d.sleeps.filter(s => s.date <= before && s.date > addDays(before, -n))

export interface SleepPlan {
  date: DateStr; wake: TimeStr; bed: TimeStr; prep: TimeStr; bedRel: number
  needMin: number; latency: number; reasons: string[]
  gradual?: { bed: TimeStr; text: string }
}

/** Plan de la nuit qui se termine le matin `date`. */
export function sleepPlan(d: AppData, weeks: WeekInfo[], date: DateStr): SleepPlan {
  const r = sleepRange(age(d, date))
  const reasons: string[] = []
  const eve = addDays(date, -1)
  let need = d.settings.needOverrideMin ?? r.ref
  if (d.settings.needOverrideMin) reasons.push('Durée de base choisie dans tes réglages.')
  else {
    reasons.push(`Repère pour ton âge : ${r.min / 60} à ${r.max / 60} h.`)
    const good = d.sleeps.filter(s => s.date < date && s.quality >= 4 && s.fatigue <= 2).slice(-21)
    if (good.length >= 5) {
      const own = Math.max(r.min, Math.min(r.max, mean(good.map(sleptMin))))
      need = Math.round((need + own) / 2)
      reasons.push('Ajustée à tes nuits les plus réparatrices.')
    }
  }
  const base = need
  if ([eve, date].some(x => sessionsOn(weeks, x).some(s => s.type === 'longue' || s.type === 'course') || d.logs.some(l => l.date === x && l.rpe >= 8))) {
    need += 15; reasons.push('+15 min : séance exigeante la veille ou le lendemain.')
  }
  const recent = lastSleeps(d, eve, 3)
  if (recent.length >= 2 && mean(recent.map(sleptMin)) < base - 45) { need += 15; reasons.push('+15 min : tes dernières nuits ont été courtes.') }
  if ((d.days[eve]?.fatigue ?? 0) >= 4) { need += 15; reasons.push('+15 min : fatigue ressentie élevée.') }
  need = Math.min(need, Math.max(base, r.max))
  need = Math.round(need / 5) * 5

  const lat = lastSleeps(d, eve, 14)
  const latency = lat.length >= 3 ? Math.round(Math.max(5, Math.min(45, mean(lat.map(latencyMin)))) / 5) * 5 : 15
  const wake = d.settings.wake[dow(date)]
  const bedRel = toMin(wake) - need - latency
  const prevWake = toMin(d.settings.wake[dow(eve)])
  if (toMin(wake) <= prevWake - 30) reasons.push('Réveil plus tôt que la veille : coucher avancé d’autant.')

  const plan: SleepPlan = { date, wake, bed: toTime(bedRel), prep: toTime(bedRel - d.settings.prepMin), bedRel, needMin: need, latency, reasons }
  if (recent.length >= 2) {
    const usual = mean(recent.map(s => relMin(s.bed, s.wake)))
    if (usual > bedRel + 45) {
      const step = Math.round((usual - 30) / 5) * 5
      if (step > bedRel) plan.gradual = { bed: toTime(step), text: `Tu te couches en moyenne vers ${toTime(usual)} ces derniers jours. Avance de 30 min par soir plutôt que d’un coup : vise ${toTime(step)} ce soir.` }
    }
  }
  return plan
}

export interface SleepStats { nights: number; avgMin: number | null; reached: number; regularityMin: number | null; quality: number | null; fatigue: number | null }
export function sleepStats(d: AppData, from: DateStr, to: DateStr): SleepStats {
  const s = d.sleeps.filter(x => x.date >= from && x.date <= to)
  if (!s.length) return { nights: 0, avgMin: null, reached: 0, regularityMin: null, quality: null, fatigue: null }
  const dev = (a: number[]) => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))) }
  return {
    nights: s.length,
    avgMin: mean(s.map(sleptMin)),
    reached: s.filter(x => sleptMin(x) >= x.targetMin - 15).length,
    regularityMin: s.length >= 3 ? (dev(s.map(x => relMin(x.bed, x.wake))) + dev(s.map(x => toMin(x.wake)))) / 2 : null,
    quality: mean(s.map(x => x.quality)),
    fatigue: mean(s.map(x => x.fatigue)),
  }
}
