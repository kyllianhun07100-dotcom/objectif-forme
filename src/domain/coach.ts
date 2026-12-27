import type { AppData, DateStr } from './types'
import { addDays, fDur } from './dates'
import { activePains, buildContent, isSuspended, type Session, type WeekInfo } from './program'
import { lastSleeps, sleepRange, age, sleptMin } from './sleep'

export type Readiness = { state: 'ok' | 'leger' | 'repos'; reasons: string[]; known: boolean }

/** Forme du jour, uniquement d'après ce que l'utilisateur a saisi. */
export function readiness(d: AppData, date: DateStr): Readiness {
  const reasons: string[] = []
  let lvl = 0
  const hit = (l: number, r: string) => { lvl = Math.max(lvl, l); reasons.push(r) }
  const need = d.settings.needOverrideMin ?? sleepRange(age(d, date)).ref
  const s = d.sleeps.find(x => x.date === date)
  const day = d.days[date]
  if (s) {
    const m = sleptMin(s)
    if (m < 300) hit(2, `Nuit très courte (${fDur(m)})`)
    else if (m < need - 90) hit(1, `Nuit courte (${fDur(m)})`)
    if (s.quality <= 2 && s.fatigue >= 4) hit(1, 'Sommeil peu réparateur')
  }
  const l3 = lastSleeps(d, date, 3)
  if (l3.length === 3 && l3.reduce((a, x) => a + sleptMin(x), 0) / 3 < need - 60) hit(1, 'Trois nuits en dessous de tes besoins')
  if (day?.fatigue === 5) hit(2, 'Fatigue très élevée')
  else if (day?.fatigue === 4) hit(1, 'Fatigue élevée')
  if (d.logs.some(l => l.date === addDays(date, -1) && l.rpe >= 9)) hit(1, 'Séance très dure hier')
  return { state: lvl === 2 ? 'repos' : lvl === 1 ? 'leger' : 'ok', reasons, known: !!(s || day?.fatigue) }
}

/** Version allégée ou de récupération d'une séance selon la forme du jour. */
export function adaptSession(s: Session, r: Readiness): Session {
  if (r.state === 'ok' || s.type === 'recup' || s.status !== 'planned') return s
  if (r.state === 'repos') return { ...s, run: undefined, exercises: undefined, ...buildContent({ ...s.ctx, type: 'recup' }), notes: [...s.notes, 'Remplacée par de la récupération.'] }
  const c = { ...s.ctx, stage: Math.max(0, s.ctx.stage - 2), minutes: Math.max(20, Math.round(s.ctx.minutes * 0.8)) }
  const n = buildContent(c)
  const out: Session = { ...s, ...n, notes: [...s.notes, 'Version allégée.'] }
  if (n.run && n.run.walk && n.run.reps > 3) out.run = { ...n.run, reps: n.run.reps - 1 }
  if (n.run && !n.run.walk) out.run = { ...n.run, run: Math.round(n.run.run * 0.8) }
  if (out.run && n.run) {
    const tot = (x: { run: number; walk: number; reps: number }) => x.reps * (x.run + x.walk)
    out.minutes = Math.round(n.minutes - tot(n.run) + tot(out.run))
    out.goal = 'Allure très douce, marche dès que tu en ressens le besoin.'
  }
  if (n.exercises) out.exercises = n.exercises.map(e => ({ ...e, sets: Math.max(1, e.sets - 1) }))
  return out
}

export interface Tip { tone: 'info' | 'warn' | 'good'; text: string }
export function coachTips(d: AppData, weeks: WeekInfo[], date: DateStr): Tip[] {
  const tips: Tip[] = []
  const pains = activePains(d, date)
  if (pains.some(p => p.area === 'poitrine')) tips.push({ tone: 'warn', text: 'Douleur thoracique ou malaise signalé : programme suspendu. Si les symptômes sont présents, appelle le 15 ou le 112 maintenant. Reprends seulement après un avis médical.' })
  else if (isSuspended(d, date)) tips.push({ tone: 'warn', text: 'Douleur forte signalée : séances suspendues. Consulte un professionnel de santé avant de reprendre.' })
  else if (pains.length) tips.push({ tone: 'warn', text: 'Les exercices qui sollicitent la zone douloureuse sont retirés. Si la douleur dure plus d’une semaine, consulte.' })
  const w = weightAlert(d, date)
  if (w) tips.push({ tone: 'warn', text: w })
  const prev = weeks.filter(x => x.verdict && x.end >= addDays(date, -7)).at(-1)
  if (prev?.verdict) tips.push({ tone: prev.verdict.delta > 0 ? 'good' : 'info', text: `Semaine passée : ${prev.verdict.reason}` })
  const l7 = lastSleeps(d, date, 7)
  const need = d.settings.needOverrideMin ?? sleepRange(age(d, date)).ref
  if (l7.length >= 4) {
    const m = l7.reduce((a, s) => a + sleptMin(s), 0) / l7.length
    if (m < need - 45) tips.push({ tone: 'info', text: `Tu dors ${fDur(m)} en moyenne cette semaine. Dormir plus aidera autant tes progrès qu’une séance de plus.` })
  }
  return tips
}

/** Alerte si la perte dépasse 1 % du poids par semaine sur au moins deux semaines. */
export function weightAlert(d: AppData, date: DateStr): string | null {
  const w = d.weights.filter(x => x.date > addDays(date, -29) && x.date <= date)
  if (w.length < 3) return null
  const a = w[0], b = w.at(-1)!
  const days = (Date.parse(b.date) - Date.parse(a.date)) / 864e5
  if (days < 13) return null
  return (a.kg - b.kg) / a.kg / (days / 7) > 0.01 ? 'Tu perds plus de 1 % de ton poids par semaine. C’est rapide : mange suffisamment et parles-en à un professionnel de santé.' : null
}
