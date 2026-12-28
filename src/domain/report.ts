import type { AppData, DateStr } from './types'
import { addDays, dow, fDur, fL, fNum, monthEnd, monthOf, monthStart, nextMonth, prevMonth } from './dates'
import { allSessions, configOf, createPlan, WEEKS, type WeekInfo } from './program'
import { bodyChange, fatKg, hydroAvg, totals } from './stats'
import { sleepStats } from './sleep'

export interface Report {
  ym: string; complete: boolean; from: DateStr; to: DateStr
  weightStart: number | null; weightEnd: number | null
  t: ReturnType<typeof totals>; prev: ReturnType<typeof totals> | null
  planned: number; done: number; adherence: number | null
  hydro: ReturnType<typeof hydroAvg>; sleep: ReturnType<typeof sleepStats>
  objectives: { label: string; ok: boolean; detail: string }[]
  body: { fatKg: ReturnType<typeof bodyChange>; muscle: ReturnType<typeof bodyChange> }
  good: string[]; improve: string[]
  proposal: { days: number[]; minutes: number; reasons: string[] }
}

export function monthsAvailable(d: AppData, now: DateStr): string[] {
  const first = d.profile?.createdOn ?? now
  const out: string[] = []
  for (let m = monthOf(first); m <= monthOf(now); m = nextMonth(m)) out.unshift(m)
  return out
}

export function buildReport(d: AppData, weeks: WeekInfo[], ym: string, now: DateStr): Report {
  const from = monthStart(ym), end = monthEnd(ym), complete = end < now, to = complete ? end : now
  const t = totals(d, from, to)
  const pm = prevMonth(ym)
  const hasPrev = d.logs.some(l => monthOf(l.date) === pm)
  const prev = hasPrev ? totals(d, monthStart(pm), monthEnd(pm)) : null
  const ss = allSessions(weeks).filter(s => s.date >= from && s.date <= to && !s.suspended && (s.status !== 'planned'))
  const done = ss.filter(s => s.status === 'done').length
  const adherence = ss.length ? done / ss.length : null
  const hydro = hydroAvg(d, weeks, from, to, now), sleep = sleepStats(d, from, to)
  const before = d.weights.filter(w => w.date < from).at(-1), inM = d.weights.filter(w => w.date >= from && w.date <= to)
  const weightStart = before?.kg ?? inM[0]?.kg ?? null
  const weightEnd = inM.at(-1)?.kg ?? null

  const objectives: Report['objectives'] = []
  if (adherence !== null) objectives.push({ label: '80 % des séances réalisées', ok: adherence >= 0.8, detail: `${done} sur ${ss.length}` })
  if (hydro.days) objectives.push({ label: 'Objectif d’eau atteint 2 jours sur 3', ok: hydro.reached / hydro.days >= 0.66, detail: `${hydro.reached} jours sur ${hydro.days} suivis` })
  if (sleep.nights) objectives.push({ label: 'Sommeil suffisant 2 nuits sur 3', ok: sleep.reached / sleep.nights >= 0.66, detail: `${sleep.reached} nuits sur ${sleep.nights} suivies` })
  if (sleep.regularityMin !== null) objectives.push({ label: 'Horaires réguliers (± 45 min)', ok: sleep.regularityMin <= 45, detail: `± ${Math.round(sleep.regularityMin)} min` })

  const good: string[] = [], improve: string[] = []
  if (adherence !== null) {
    if (adherence >= 0.8) good.push(`Régularité solide : ${Math.round(adherence * 100)} % des séances faites.`)
    else if (adherence >= 0.5) improve.push(`${Math.round(adherence * 100)} % des séances faites. Fixe-les à une heure précise dans ta journée.`)
    else improve.push('Moins d’une séance sur deux réalisée : le programme est sans doute trop chargé pour ton emploi du temps.')
  }
  if (prev) {
    if (t.longestRun > prev.longestRun) good.push(`Endurance en hausse : ${fNum(t.longestRun)} min de course sur une séance, contre ${fNum(prev.longestRun)} min le mois précédent.`)
    if (t.volume > prev.volume * 1.05) good.push(`Volume de renforcement en hausse de ${prev.volume ? Math.round((t.volume / prev.volume - 1) * 100) + ' %' : 'zéro à ' + t.volume}.`)
    else if (complete && prev.volume > 0 && t.volume < prev.volume * 0.8) improve.push('Moins de renforcement que le mois précédent : garde au moins une séance par semaine.')
  } else if (t.longestRun > 0) good.push(`Premier repère d’endurance posé : ${fNum(t.longestRun)} min de course sur une séance.`)
  if (weightStart !== null && weightEnd !== null && d.profile && d.profile.goalKg < weightStart && inM.length > 1) {
    const diff = weightEnd - weightStart
    if (diff < -0.3) good.push(`Poids en baisse progressive : ${fNum(diff)} kg.`)
    else if (complete) improve.push('Poids stable ce mois-ci. Regarde aussi ton endurance et ton tour de taille : les progrès ne passent pas que par la balance.')
  }
  const body = { fatKg: bodyChange(d, fatKg, from, to), muscle: bodyChange(d, w => w.muscle, from, to) }
  if (body.fatKg && body.fatKg.n > 1 && body.fatKg.diff <= -0.3) good.push(`Masse grasse en baisse d’environ ${fNum(-body.fatKg.diff)} kg selon ta balance.`)
  if (body.muscle && body.muscle.n > 1) {
    if (body.muscle.diff >= 0.3) good.push(`Masse musculaire en hausse d’environ ${fNum(body.muscle.diff)} kg selon ta balance.`)
    else if (body.muscle.diff <= -1) improve.push(`Masse musculaire en baisse d’environ ${fNum(-body.muscle.diff)} kg selon ta balance : garde le renforcement et des protéines à chaque repas.`)
  }
  if (hydro.days >= 5) (hydro.avgPct! >= 0.9 ? good : improve).push(hydro.avgPct! >= 0.9 ? `Hydratation bien tenue : ${fL(hydro.avgMl!)} par jour en moyenne.` : `${fL(hydro.avgMl!)} d’eau par jour en moyenne : ajoute un verre au réveil et un à chaque repas.`)
  if (sleep.nights >= 5) {
    if (sleep.reached / sleep.nights >= 0.66) good.push(`Sommeil suffisant : ${fDur(sleep.avgMin!)} en moyenne.`)
    else improve.push(`${fDur(sleep.avgMin!)} de sommeil en moyenne : commence ta préparation au coucher un quart d’heure plus tôt.`)
    if (sleep.regularityMin! > 45) improve.push('Horaires de sommeil variables : rapproche surtout l’heure du réveil le week-end.')
  }
  if (hydro.days < 5) improve.push('Peu de jours d’hydratation saisis : le bilan sera plus juste avec un suivi régulier.')
  if (sleep.nights < 5) improve.push('Peu de nuits saisies : renseigne ton sommeil le matin pour affiner les conseils.')

  return { ym, complete, from, to, weightStart, weightEnd, t, prev, planned: ss.length, done, adherence, hydro, sleep, objectives, body, good, improve, proposal: propose(d, adherence, t.rpe, ss.length) }
}

function propose(d: AppData, adherence: number | null, rpe: number | null, n: number): Report['proposal'] {
  const p = d.profile!
  let days = [...p.days], minutes = p.minutes
  const reasons: string[] = []
  if (adherence === null || n < 4) reasons.push('Pas encore assez de séances pour ajuster : on garde le rythme actuel.')
  else if (adherence < 0.5 && days.length > 2) {
    days = days.filter((_, i) => i !== days.length - 1)
    reasons.push(`Un jour de moins par semaine (${days.length} au lieu de ${p.days.length}) : mieux vaut un rythme tenable.`)
  } else if (adherence < 0.5 && minutes > 20) { minutes = Math.max(20, minutes - 10); reasons.push(`Séances raccourcies à ${minutes} min pour les caser plus facilement.`) }
  else if ((rpe ?? 5) >= 7.5) reasons.push('Séances ressenties comme difficiles : même volume, on consolide.')
  else if (adherence >= 0.85 && minutes < 60) { minutes += 5; reasons.push(`Tout est en place : +5 min par séance (${minutes} min).`) }
  else reasons.push('Bon équilibre : même organisation.')
  reasons.push('La difficulté des séances continue d’évoluer chaque semaine selon tes résultats, avec une semaine allégée sur quatre.')
  return { days, minutes, reasons }
}

/** Applique un changement de configuration : à la volée si le cycle continue, sinon nouveau cycle de 12 semaines au niveau atteint. */
export function applyConfig(d: AppData, weeks: WeekInfo[], profile: NonNullable<AppData['profile']>, now: DateStr) {
  const plan = d.plans.at(-1)
  const end = plan ? addDays(plan.startDate, WEEKS * 7 - 1) : now
  if (plan && addDays(now, 7) <= end) {
    const cfg = configOf(profile, now)
    return { ...plan, configs: [...plan.configs.filter(c => c.from !== now), cfg] }
  }
  return nextCycle(weeks, profile, now)
}
export function nextCycle(weeks: WeekInfo[], profile: NonNullable<AppData['profile']>, now: DateStr) {
  const past = weeks.filter(w => w.start <= now && !w.deload).at(-1)
  return past ? createPlan(profile, now, Math.max(0, past.run - 1), Math.max(0, past.strength - 1)) : createPlan(profile, now)
}
export const nextWeekday = (from: DateStr, d: number) => addDays(from, (d - dow(from) + 7) % 7)
